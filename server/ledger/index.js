'use strict';
// The publish ledger: one durable row per publish attempt.
//
// Before this existed, the only record of what Blogsmith had published lived in the
// messages of whichever agent did the publishing, so every metrics report had to
// scrape them. Now the publish flow writes the row itself: URL, publish time, SEO
// score, focus keyword, sitemap resubmission and the index status Google reported,
// plus the facts needed to read those honestly (dry run or live, provider, whether
// the row was backfilled from an older post).
//
// Reads: listPublishes() / getPublish() for the API and scripts/publish-ledger.js.
// Writes: recordPublish() from the publish flow, recordSynced() when the ledger is
// brought up to date from Blogger, markIndexingRequested() for a Search Console
// request made by hand. toReport() is the shape the metrics report consumes.
// Storage: SQLite (this instance) and, when a Blob token is configured, one JSON
// object per row on Vercel Blob so the record survives a cold start.

const crypto = require('crypto');
const db = require('../db');
const config = require('../config');
const blobStore = require('./blobStore');
const draftsRepo = require('../posts/repo');

// One place mapping database columns to the field names the API and Blob objects use.
const FIELDS = [
  ['id', 'id'],
  ['user_id', 'userId'],
  ['blog_id', 'blogId'],
  ['post_id', 'postId'],
  ['blogger_post_id', 'bloggerPostId'],
  ['url', 'url'],
  ['title', 'title'],
  ['focus_keyword', 'focusKeyword'],
  ['seo_score', 'seoScore'],
  ['seo_json', 'seoJson'],
  ['mode', 'mode'],
  ['status', 'status'],
  ['dry_run', 'dryRun'],
  ['provider', 'provider'],
  ['scheduled_at', 'scheduledAt'],
  ['published_at', 'publishedAt'],
  ['published_at_estimated', 'publishedAtEstimated'],
  ['blogger_published_at', 'bloggerPublishedAt'],
  ['sitemap_url', 'sitemapUrl'],
  ['sitemap_resubmitted_at', 'sitemapResubmittedAt'],
  ['sitemap_ok', 'sitemapOk'],
  ['sitemap_error', 'sitemapError'],
  ['indexing_requested', 'indexingRequested'],
  ['indexing_requested_note', 'indexingRequestedNote'],
  ['indexing_inspected_at', 'indexingInspectedAt'],
  ['coverage_state', 'coverageState'],
  ['indexing_verdict', 'indexingVerdict'],
  ['related_links_json', 'relatedLinksJson'],
  ['error', 'error'],
  ['source', 'source'],
  ['durable', 'durable'],
  ['created_at', 'createdAt'],
];

const LIST_COLUMNS = FIELDS.filter(([, key]) => !['seoJson', 'relatedLinksJson'].includes(key)).map(([col]) => col).join(', ');

function newId() {
  // Time prefix keeps ids and Blob pathnames in publish order.
  return `pub_${Date.now().toString(36)}${crypto.randomBytes(5).toString('hex')}`;
}

function toRow(record) {
  const row = {};
  for (const [, key] of FIELDS) row[key] = record[key] === undefined ? null : record[key];
  return row;
}

function fromDb(record) {
  if (!record) return null;
  const out = {};
  for (const [col, key] of FIELDS) out[key] = record[col];
  out.dryRun = Boolean(record.dry_run);
  out.indexingRequested = Boolean(record.indexing_requested);
  out.publishedAtEstimated = Boolean(record.published_at_estimated);
  if (record.seo_json) {
    try { out.seo = JSON.parse(record.seo_json); } catch (err) { out.seo = null; }
  }
  return decorate(out);
}

// `live` is the field a report should trust: a row only counts as a real publish
// when the real provider was used, nothing was held back as a dry run, and the post
// actually went out.
function decorate(row) {
  row.live = row.provider === 'google' && !row.dryRun && ['published', 'scheduled'].includes(row.status);
  return row;
}

function insert(row) {
  const cols = FIELDS.map(([col]) => col);
  const values = FIELDS.map(([col, key]) => {
    const v = row[key];
    if (typeof v === 'boolean') return v ? 1 : 0;
    return v === undefined ? null : v;
  });
  db.prepare(`INSERT INTO publishes (${cols.join(', ')}) VALUES (${cols.map(() => '?').join(', ')})`).run(...values);
}

function setDurable(id, durable) {
  try { db.prepare('UPDATE publishes SET durable = ? WHERE id = ?').run(String(durable).slice(0, 300), id); } catch (err) { /* best effort */ }
}

// Older installs published before the ledger existed. One idempotent pass copies
// what the drafts still know into a ledger row, flagged so a report never mistakes
// an estimated time for an observed one. Drafts live in the object store (a
// serverless instance's SQLite file is per-instance), so this reads them through
// the repository rather than joining a table that no longer exists.
async function backfill() {
  try {
    const users = db.prepare('SELECT id FROM users').all();
    let added = 0;
    for (const user of users) {
      let posts = [];
      try {
        posts = await draftsRepo.list(user.id);
      } catch (err) {
        console.warn('[ledger] backfill could not read drafts:', err.message);
        continue;
      }
      for (const post of posts) {
        if (!['published', 'live_dry_run'].includes(post.status)) continue;
        if (!post.publishedUrl) continue;
        const seen = db.prepare('SELECT 1 FROM publishes WHERE post_id = ?').get(post.id);
        if (seen) continue;
        let score = null;
        try {
          const parsed = post.seoJson ? JSON.parse(post.seoJson) : null;
          score = parsed && typeof parsed.score === 'number' ? parsed.score : null;
        } catch (err) { score = null; }
        insert(toRow({
          id: `pub_bf_${post.id}`,
          userId: post.userId,
          blogId: post.blogId,
          postId: post.id,
          bloggerPostId: post.bloggerPostId,
          url: post.publishedUrl,
          title: post.title,
          focusKeyword: post.focusKeyword,
          seoScore: score,
          seoJson: post.seoJson,
          mode: 'publish',
          status: post.status,
          dryRun: post.status === 'live_dry_run',
          provider: 'unknown',
          publishedAt: post.updatedAt,
          publishedAtEstimated: true,
          indexingRequested: 0,
          source: 'backfill',
          durable: 'local_only',
          createdAt: new Date().toISOString(),
        }));
        added += 1;
      }
    }
    if (added) console.log(`[ledger] backfilled ${added} already-published post(s) from the drafts store`);
  } catch (err) {
    console.warn('[ledger] backfill skipped:', err.message);
  }
}

function withTimeout(promise, ms) {
  let timer;
  return Promise.race([
    promise,
    new Promise((_, reject) => { timer = setTimeout(() => reject(new Error(`timed out after ${ms}ms`)), ms); }),
  ]).finally(() => clearTimeout(timer));
}

// The app never asks Google to index a blog post: the Indexing API covers only
// JobPosting and livestream pages, and URL Inspection is read-only. A request made
// by hand in the Search Console UI is recorded through markIndexingRequested().
const NO_INDEXING_REQUEST = 'not requested by the app: it only reads index status (URL Inspection is read-only, and the Indexing API does not cover blog posts)';

// Turn what the publish flow observed into one ledger row. The flow passes the
// provider result, the SEO analysis and the sitemap/inspection outcomes; the field
// mapping lives here so the schema has one owner.
async function recordPublish(entry) {
  const { post = {}, result = null, analysis = null, indexing = null, sitemap = null, relatedLinks = null } = entry;
  const coverage = indexing && indexing.coverageState ? indexing.coverageState : null;
  const row = toRow({
    id: entry.id || newId(),
    userId: entry.userId,
    blogId: entry.blogId,
    postId: entry.postId || null,
    bloggerPostId: result && result.id ? String(result.id) : null,
    url: (result && result.url) || null,
    title: post.title || '',
    focusKeyword: post.focusKeyword || '',
    seoScore: analysis && typeof analysis.score === 'number' ? analysis.score : null,
    seoJson: analysis ? JSON.stringify(analysis) : null,
    mode: entry.mode,
    status: entry.status,
    dryRun: Boolean(entry.dryRun),
    provider: entry.provider || config.effectiveProvider,
    scheduledAt: entry.scheduledAt || null,
    publishedAt: entry.publishedAt || null,
    publishedAtEstimated: Boolean(entry.publishedAtEstimated),
    bloggerPublishedAt: (result && result.published) || null,
    sitemapUrl: sitemap ? sitemap.url : null,
    sitemapResubmittedAt: sitemap && sitemap.ok ? sitemap.resubmittedAt : null,
    sitemapOk: sitemap ? (sitemap.ok ? 1 : 0) : null,
    sitemapError: sitemap && sitemap.error ? sitemap.error : null,
    indexingRequested: 0,
    indexingRequestedNote: NO_INDEXING_REQUEST,
    indexingInspectedAt: indexing && indexing.inspectedAt ? indexing.inspectedAt : null,
    coverageState: coverage,
    indexingVerdict: indexing && indexing.verdict ? indexing.verdict : null,
    relatedLinksJson: relatedLinks && relatedLinks.length ? JSON.stringify(relatedLinks) : null,
    error: entry.error || null,
    source: entry.source || 'publish',
    createdAt: entry.startedAt || new Date().toISOString(),
  });
  decorate(row);
  insert(row);
  await mirror(row);
  return row;
}

// Copy a row into the durable store. Never throws: a mirror problem is recorded on
// the row (and logged) so the publish itself carries on.
async function mirror(row) {
  if (!blobStore.enabled()) {
    setDurable(row.id, 'local_only');
    row.durable = 'local_only';
    return row;
  }
  try {
    await withTimeout(blobStore.put(row), 5000);
    setDurable(row.id, 'blob');
    row.durable = 'blob';
  } catch (err) {
    setDurable(row.id, `error: ${err.message}`.slice(0, 300));
    row.durable = `error: ${err.message}`;
    console.warn('[ledger] durable mirror failed:', err.message);
  }
  return row;
}

// Bring the ledger up to date from the blog itself.
//
// A post published by another instance - or before the ledger existed - leaves no
// row here, so a report that reads only this record would claim nothing was
// published all week. Blogger knows every post and when it went out, so this copies
// what Blogger reports into a ledger row and leaves everything the app can only
// observe at publish time (SEO score, focus keyword, sitemap submission, index
// status) explicitly unrecorded rather than guessed. Idempotent: a post the ledger
// already knows, by Blogger id or URL, is skipped.
const SYNCED_NOTE = 'not recorded: this post was published outside this instance, so the ledger copied it from Blogger and never observed its sitemap submission or index status';

async function recordSynced({ userId, blogId, items = [], existing = [] } = {}) {
  const knownIds = new Set();
  const knownUrls = new Set();
  for (const row of existing) {
    if (!row) continue;
    // Blogger post ids are unique per blog; the pair is what identifies a post.
    if (row.bloggerPostId) knownIds.add(`${row.blogId}:${row.bloggerPostId}`);
    if (row.url) knownUrls.add(String(row.url));
  }
  const added = [];
  for (const item of items) {
    if (!item) continue;
    const bloggerPostId = item.id ? String(item.id) : '';
    const url = item.url ? String(item.url) : '';
    if (!bloggerPostId && !url) continue;
    if (bloggerPostId && knownIds.has(`${blogId}:${bloggerPostId}`)) continue;
    if (url && knownUrls.has(url)) continue;
    // The id is deterministic so a repeated sync cannot double-write a row, and it
    // carries the blog id because two blogs can report the same post id.
    const stem = bloggerPostId || crypto.createHash('sha1').update(url).digest('hex').slice(0, 16);
    const blogPart = String(blogId).replace(/[^A-Za-z0-9_-]/g, '');
    const row = toRow({
      id: `pub_sync_${blogPart}_${stem.replace(/[^A-Za-z0-9_-]/g, '')}`.slice(0, 120),
      userId,
      blogId: String(blogId),
      postId: null,
      bloggerPostId: bloggerPostId || null,
      url: url || null,
      title: item.title || '',
      focusKeyword: '',
      seoScore: null,
      seoJson: null,
      mode: 'publish',
      status: 'published',
      dryRun: false,
      provider: config.effectiveProvider,
      scheduledAt: null,
      // Blogger's own publish timestamp: observed by Blogger, not estimated by us.
      publishedAt: item.published ? new Date(item.published).toISOString() : null,
      publishedAtEstimated: false,
      bloggerPublishedAt: item.published || null,
      sitemapUrl: null,
      sitemapResubmittedAt: null,
      sitemapOk: null,
      sitemapError: null,
      indexingRequested: 0,
      indexingRequestedNote: SYNCED_NOTE,
      indexingInspectedAt: null,
      coverageState: null,
      indexingVerdict: null,
      relatedLinksJson: null,
      error: null,
      source: 'blogger_sync',
      createdAt: new Date().toISOString(),
    });
    decorate(row);
    try {
      insert(row);
    } catch (err) {
      // Same deterministic id already present: keep the row that is there.
      console.warn('[ledger] sync skipped a row:', err.message);
      continue;
    }
    if (bloggerPostId) knownIds.add(`${blogId}:${bloggerPostId}`);
    if (url) knownUrls.add(url);
    added.push(row);
    await mirror(row);
  }
  return added;
}

function matches(row, filters) {
  if (filters.userId && row.userId !== filters.userId) return false;
  if (filters.blogId && String(row.blogId) !== String(filters.blogId)) return false;
  if (filters.status && row.status !== filters.status) return false;
  const when = row.publishedAt || row.createdAt || '';
  if (filters.since && when < filters.since) return false;
  if (filters.until && when > filters.until) return false;
  return true;
}

function queryLocal(filters, limit) {
  const where = [];
  const params = [];
  if (filters.userId) { where.push('user_id = ?'); params.push(filters.userId); }
  if (filters.blogId) { where.push('blog_id = ?'); params.push(String(filters.blogId)); }
  if (filters.status) { where.push('status = ?'); params.push(filters.status); }
  if (filters.since) { where.push("COALESCE(published_at, created_at) >= ?"); params.push(filters.since); }
  if (filters.until) { where.push("COALESCE(published_at, created_at) <= ?"); params.push(filters.until); }
  const clause = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const rows = db.prepare(`SELECT ${LIST_COLUMNS} FROM publishes ${clause}
    ORDER BY COALESCE(published_at, created_at) DESC LIMIT ?`).all(...params, limit);
  return rows.map(fromDb);
}

// Local rows plus anything the durable mirror holds that this instance never saw.
// `source`: 'auto' (default: merge when Blob is configured), 'local', 'durable'.
async function listPublishes(filters = {}) {
  const limit = Math.min(Math.max(Number(filters.limit) || 500, 1), 2000);
  const source = filters.source || 'auto';
  const local = source === 'durable' ? [] : queryLocal(filters, limit);
  const wantRemote = source === 'durable' || (source === 'auto' && blobStore.enabled());
  if (!wantRemote) return local.slice(0, limit);

  let remote = [];
  let remoteError = null;
  try {
    remote = await blobStore.listRows({ limit: Math.min(limit, 1000) });
  } catch (err) {
    remoteError = err.message;
  }
  const seen = new Set(local.map((r) => r.id));
  const merged = local.concat(remote.filter((r) => r && r.id && !seen.has(r.id) && matches(r, filters)));
  merged.sort((a, b) => String(b.publishedAt || b.createdAt || '').localeCompare(String(a.publishedAt || a.createdAt || '')));
  const out = merged.slice(0, limit);
  if (remoteError) Object.defineProperty(out, 'remoteError', { value: remoteError, enumerable: false });
  return out;
}

function getPublish(userId, id) {
  return fromDb(db.prepare('SELECT * FROM publishes WHERE id = ? AND user_id = ?').get(String(id), userId));
}

// Manual indexing requests happen in the Search Console UI, outside the app. The
// publish flow can only record that it read the index status, so a person or agent
// marks the request here and the report can state it truthfully.
function markIndexingRequested(userId, id, { requested = true, note = '', at = null } = {}) {
  const row = db.prepare('SELECT id FROM publishes WHERE id = ? AND user_id = ?').get(String(id), userId);
  if (!row) return null;
  db.prepare(`UPDATE publishes SET indexing_requested = ?, indexing_requested_note = ?,
    indexing_inspected_at = COALESCE(?, indexing_inspected_at) WHERE id = ?`)
    .run(requested ? 1 : 0, note || null, at || (requested ? new Date().toISOString() : null), String(id));
  const updated = getPublish(userId, id);
  if (blobStore.enabled()) {
    withTimeout(blobStore.put(updated), 5000).catch((err) => console.warn('[ledger] durable mirror failed:', err.message));
  }
  return updated;
}

const CSV_FIELDS = [
  ['id', 'id'], ['publishedAt', 'published_at'], ['title', 'title'], ['url', 'url'],
  ['focusKeyword', 'focus_keyword'], ['seoScore', 'seo_score'], ['status', 'status'],
  ['mode', 'mode'], ['dryRun', 'dry_run'], ['provider', 'provider'],
  ['sitemapResubmittedAt', 'sitemap_resubmitted_at'], ['sitemapOk', 'sitemap_ok'],
  ['indexingRequested', 'indexing_requested'], ['coverageState', 'coverage_state'],
  ['indexingInspectedAt', 'indexing_inspected_at'], ['source', 'source'], ['durable', 'durable'],
];

function csvCell(value) {
  if (value === null || value === undefined) return '';
  const s = typeof value === 'boolean' ? (value ? 'true' : 'false') : String(value);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

function toCsv(rows) {
  const head = CSV_FIELDS.map(([, name]) => name).join(',');
  const body = rows.map((r) => CSV_FIELDS.map(([key]) => csvCell(r[key])).join(','));
  return [head, ...body].join('\n');
}

// Numbers a week-one report needs, computed the same way every time so a report
// never has to re-derive them.
function summarise(rows) {
  const live = rows.filter((r) => r.live);
  const dry = rows.filter((r) => r.dryRun || r.status === 'live_dry_run');
  const failed = rows.filter((r) => r.status === 'failed');
  const indexed = rows.filter((r) => /submitted and indexed/i.test(r.coverageState || ''));
  const notIndexed = rows.filter((r) => r.coverageState && !/submitted and indexed/i.test(r.coverageState));
  // Per day: how many attempts the app recorded, how many of those were real
  // publishes, and the average SEO score. Failed attempts are counted in `failed`
  // above, not folded into a day.
  const byDay = {};
  for (const r of rows) {
    if (r.status === 'failed') continue;
    const day = String(r.publishedAt || r.createdAt || '').slice(0, 10);
    if (!day) continue;
    byDay[day] = byDay[day] || { day, rows: 0, live: 0, dryRuns: 0, scores: [] };
    byDay[day].rows += 1;
    if (r.live) byDay[day].live += 1;
    if (r.dryRun || r.status === 'live_dry_run') byDay[day].dryRuns += 1;
    if (typeof r.seoScore === 'number') byDay[day].scores.push(r.seoScore);
  }
  return {
    rows: rows.length,
    livePublishes: live.length,
    dryRuns: dry.length,
    failed: failed.length,
    sitemapResubmitted: rows.filter((r) => r.sitemapOk === 1).length,
    indexingRequested: rows.filter((r) => r.indexingRequested).length,
    indexStatusKnown: rows.filter((r) => r.coverageState).length,
    submittedAndIndexed: indexed.length,
    notIndexed: notIndexed.length,
    // How the row got here, so a report never presents a copied row as an observed
    // publish: `publish` rows were written by the flow as the post went out.
    bySource: {
      publish: rows.filter((r) => (r.source || 'publish') === 'publish').length,
      backfill: rows.filter((r) => r.source === 'backfill').length,
      bloggerSync: rows.filter((r) => r.source === 'blogger_sync').length,
    },
    averageSeoScore: (() => {
      const scores = rows.map((r) => r.seoScore).filter((s) => typeof s === 'number');
      if (!scores.length) return null;
      return Math.round((scores.reduce((a, b) => a + b, 0) / scores.length) * 10) / 10;
    })(),
    byDay: Object.values(byDay).map((d) => ({
      day: d.day,
      rows: d.rows,
      live: d.live,
      dryRuns: d.dryRuns,
      averageSeoScore: d.scores.length ? Math.round((d.scores.reduce((a, b) => a + b, 0) / d.scores.length) * 10) / 10 : null,
    })).sort((a, b) => a.day.localeCompare(b.day)),
    durableMirror: blobStore.enabled() ? 'on' : 'off',
  };
}

// The shape a metrics report reads. Stable on purpose: a report generator can depend
// on these names without re-deriving anything from the app's internal row, and every
// value the app could not observe is null rather than a guess.
const REPORT_SCHEMA = 'publish-ledger/1';

function toReport(rows = [], { since = null, until = null, generatedAt = null } = {}) {
  return {
    schemaVersion: REPORT_SCHEMA,
    generatedAt: generatedAt || new Date().toISOString(),
    period: { since, until },
    totals: summarise(rows),
    posts: rows.map((r) => ({
      id: r.id,
      url: r.url || null,
      title: r.title || '',
      focusKeyword: r.focusKeyword || null,
      seoScore: typeof r.seoScore === 'number' ? r.seoScore : null,
      publishedAt: r.publishedAt || null,
      publishedAtEstimated: Boolean(r.publishedAtEstimated),
      sitemap: {
        url: r.sitemapUrl || null,
        resubmittedAt: r.sitemapResubmittedAt || null,
        ok: r.sitemapOk === 1 ? true : r.sitemapOk === 0 ? false : null,
        error: r.sitemapError || null,
      },
      indexing: {
        requested: Boolean(r.indexingRequested),
        note: r.indexingRequestedNote || null,
        inspectedAt: r.indexingInspectedAt || null,
        coverageState: r.coverageState || null,
        verdict: r.indexingVerdict || null,
      },
      status: r.status,
      mode: r.mode,
      live: Boolean(r.live),
      provider: r.provider,
      dryRun: Boolean(r.dryRun),
      source: r.source || 'publish',
      durable: r.durable || null,
      error: r.error || null,
    })),
  };
}

// Called once at load: cheap, idempotent, and it makes the ledger useful for the
// posts that were published before it existed. Async now that drafts come from the
// object store; a failure there must not stop the app from booting.
backfill().catch((err) => console.warn('[ledger] backfill failed:', err.message));

module.exports = {
  recordPublish, recordSynced, listPublishes, getPublish, markIndexingRequested, toCsv, toReport, summarise, backfill, newId,
  REPORT_SCHEMA,
  mirrorEnabled: () => blobStore.enabled(),
  providerName: () => config.effectiveProvider,
};
