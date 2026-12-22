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
const measure = require('../stats/snippet');
const provider = require('../blogger/provider');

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
  ['slot', 'slot'],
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
  ['image_source_json', 'imageSourceJson'],
  ['error', 'error'],
  ['source', 'source'],
  ['durable', 'durable'],
  ['presence', 'presence'],
  ['presence_checked_at', 'presenceCheckedAt'],
  ['withdrawn_at', 'withdrawnAt'],
  ['test_payload', 'testPayload'],
  ['verified', 'verified'],
  ['verified_at', 'verifiedAt'],
  ['verify_json', 'verifyJson'],
  ['render_screenshot', 'renderScreenshot'],
  ['revision_count', 'revisionCount'],
  ['last_revised_at', 'lastRevisedAt'],
  ['revisions_json', 'revisionsJson'],
  ['live_seo_score', 'liveSeoScore'],
  ['live_seo_json', 'liveSeoJson'],
  ['sources_json', 'sourcesJson'],
  ['created_at', 'createdAt'],
];

// sources_json is left out of the list query: it carries pasted source text, and the log
// is a list, not a document. getPublish still reads it whole.
const LIST_COLUMNS = FIELDS.filter(([, key]) => !['seoJson', 'relatedLinksJson', 'sourcesJson'].includes(key)).map(([col]) => col).join(', ');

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
  out.testPayload = Boolean(record.test_payload);
  out.verified = Boolean(record.verified);
  out.revisionCount = Number(record.revision_count || 0);
  out.lastRevisedAt = record.last_revised_at || null;
  out.revisions = [];
  if (record.revisions_json) {
    try { out.revisions = JSON.parse(record.revisions_json) || []; } catch (err) { out.revisions = []; }
  }
  if (record.verify_json) {
    try { out.verification = JSON.parse(record.verify_json); } catch (err) { out.verification = null; }
  }
  out.sources = [];
  if (record.sources_json) {
    try { out.sources = JSON.parse(record.sources_json) || []; } catch (err) { out.sources = []; }
  }
  if (record.seo_json) {
    try { out.seo = JSON.parse(record.seo_json); } catch (err) { out.seo = null; }
  }
  return decorate(out);
}

// `live` is the field a report should trust, and it takes three separate things to be
// true: the real provider was used and nothing was held back as a dry run, the post
// went out, and the last check found it still on the blog. The presence half is what
// keeps the ledger from claiming a post that has since been deleted; a row nobody has
// checked yet is `presenceUnverified` rather than live, and the report says so instead
// of either counting it or writing it off.
function decorate(row) {
  // The column records what was explicit at write time; the title pattern is applied
  // here too so a payload sent before the column existed is treated the same way. A
  // row that has already been counted as a post is the one thing this must not miss.
  row.testPayload = Boolean(row.testPayload) || TEST_TITLE.test(String(row.title || '').trim());
  row.live = row.provider === 'google' && !row.dryRun && !row.testPayload
    && ['published', 'scheduled'].includes(row.status)
    && row.presence === 'present';
  row.withdrawn = row.presence === 'withdrawn';
  row.presenceUnverified = !row.testPayload && !row.presence
    && ['published', 'scheduled'].includes(row.status);
  return row;
}

// Columns SQLite declares NOT NULL with a default. A row built without one of these
// must get 0 rather than null, or the insert fails on the constraint - which is how a
// backfill row would have stopped the whole backfill without saying so.
const NOT_NULL_FLAGS = new Set(['dry_run', 'indexing_requested', 'published_at_estimated', 'test_payload', 'verified', 'revision_count']);

function rowValues(row, cols = FIELDS) {
  return cols.map(([col, key]) => {
    const v = row[key];
    if (typeof v === 'boolean') return v ? 1 : 0;
    if (v === undefined || v === null) return NOT_NULL_FLAGS.has(col) ? 0 : null;
    return v;
  });
}

function insert(row) {
  const cols = FIELDS.map(([col]) => col);
  db.prepare(`INSERT INTO publishes (${cols.join(', ')}) VALUES (${cols.map(() => '?').join(', ')})`).run(...rowValues(row));
}

// The same row, rewritten. Used when the attempt row written before a publish is the row the
// outcome belongs on: one attempt is one row, whatever happened to the request.
function updateRow(row) {
  const cols = FIELDS.filter(([col]) => col !== 'id');
  db.prepare(`UPDATE publishes SET ${cols.map(([col]) => `${col} = ?`).join(', ')} WHERE id = ?`)
    .run(...rowValues(row, cols), row.id);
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

// A payload that exists to prove the pipeline works must never be counted as a
// published post. The explicit flag is the way to say so; the title pattern is the
// fallback for payloads sent by hand through the API with no flag, one of which
// ("Test lane audit payload") sat in the log for a day and would have gone into a
// report as a publish.
const TEST_TITLE = /^(test\b|test payload|test post|smoke test|test lane)/i;

function isTestPayload(post = {}, entry = {}) {
  if (entry.test === true || (post && post.test === true)) return true;
  return TEST_TITLE.test(String((post && post.title) || '').trim());
}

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
    slot: entry.slot || null,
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
    // Where the hero image came from, as recorded at publish. The credit can come from the
    // editor's own field rather than a separate imageSource record, and either way the row
    // has to carry what the page went out with.
    imageSourceJson: entry.imageSource ? JSON.stringify(entry.imageSource) : null,
    error: entry.error || null,
    source: entry.source || 'publish',
    // Blogger handed back a post id and URL, so the post was on the blog at this
    // moment. That is the first presence check, dated; the sync re-checks it later.
    presence: result && result.id && entry.status === 'published' ? 'present' : null,
    presenceCheckedAt: result && result.id && entry.status === 'published'
      ? (entry.publishedAt || new Date().toISOString()) : null,
    testPayload: isTestPayload(post, entry) ? 1 : 0,
    // What the live page looked like when the publish finished. `verified` is 0 for a page
    // that could not be read, which is not the same as a page that failed.
    verified: entry.verification && entry.verification.ok ? 1 : 0,
    verifiedAt: entry.verification ? entry.verification.fetchedAt || null : null,
    verifyJson: entry.verification ? JSON.stringify(entry.verification) : null,
    // Measured on the page that was served, after the publish. The analyzer's score in
    // seo_score is a prediction made before the page existed; this one is the result.
    liveSeoScore: entry.verification && entry.verification.pageScore ? entry.verification.pageScore.score : null,
    liveSeoJson: entry.verification && entry.verification.pageScore ? JSON.stringify(entry.verification.pageScore) : null,
    renderScreenshot: entry.renderScreenshot || null,
    createdAt: entry.startedAt || new Date().toISOString(),
  });
  decorate(row);
  // A row written ahead of the publish (status 'attempted') is finished here rather than
  // duplicated, so the ledger holds one row per attempt.
  const ahead = db.prepare('SELECT id, slot FROM publishes WHERE id = ?').get(row.id);
  if (ahead) {
    // The finishing entry carries no slot; the attempt row written before the publish does.
    // Keeping it is what makes a completed row still say which slot it belonged to.
    if (!row.slot && ahead.slot) row.slot = ahead.slot;
    updateRow(row);
  } else insert(row);
  await mirror(row);
  return row;
}

// A publish that dies mid-request leaves nothing behind: the instance is gone before it can
// write a row, and the dashboard then shows an absence where an attempt happened. So the attempt
// is written first - blog, slot, start time - and the same row is finished when the request
// completes. A row that still reads 'attempted' is a request that started and never finished,
// which is a fact somebody can reconcile in the morning; silence is not.
// Each blog publishes at its own slots, so a label without the blog is wrong: a Setve publish at
// 19:25 is inside twenty minutes of AI Pulse's 19:30 and was labelled with it. The blog decides
// which slots exist for that row.
const SLOTS_BY_BLOG = {
  4543694613019531946: [[540, '09:00'], [1140, '19:00']], // Setve Guides
  5027043118126177881: [[570, '09:30'], [1170, '19:30']], // AI Pulse
};
const SLOTS_UNKNOWN_BLOG = [[540, '09:00'], [570, '09:30'], [1140, '19:00'], [1170, '19:30']];

function slotFor(at = new Date(), blogId = null) {
  // A click within twenty minutes of one of that blog's slots is that slot; anything else is a
  // manual publish and says so.
  const ist = new Date(at.getTime() + 5.5 * 3600 * 1000);
  const minutes = ist.getUTCHours() * 60 + ist.getUTCMinutes();
  const slots = SLOTS_BY_BLOG[String(blogId)] || SLOTS_UNKNOWN_BLOG;
  let best = null;
  for (const [m, label] of slots) {
    const gap = Math.abs(minutes - m);
    if (gap <= 20 && (!best || gap < best.gap)) best = { gap, label };
  }
  return best ? best.label : 'manual';
}

async function startAttempt({ userId, blogId, postId = null, post = {}, mode = 'publish', provider = null, startedAt = null } = {}) {
  const at = startedAt ? new Date(startedAt) : new Date();
  return recordPublish({
    userId,
    blogId,
    postId,
    post,
    mode,
    provider,
    status: 'attempted',
    // Only a publish or a scheduled publish belongs to a slot; a draft save is not one, and
    // labelling it would put editorial saves in the slot record.
    slot: mode === 'publish' || mode === 'schedule' ? slotFor(at, blogId) : null,
    startedAt: at.toISOString(),
    source: 'publish',
  });
}

// Finishing an attempt: the same row, now with its outcome. If this never runs, the row keeps
// reading 'attempted' and the report can count it as a request that did not finish.
async function finishAttempt(userId, id, entry = {}) {
  const existing = db.prepare('SELECT * FROM publishes WHERE id = ? AND user_id = ?').get(String(id), userId);
  if (!existing) return null;
  const row = toRow({ ...fromDb(existing), ...entry, id: existing.id, userId, createdAt: existing.created_at });
  decorate(row);
  updateRow(row);
  const updated = getPublish(userId, id);
  if (blobStore.enabled()) {
    withTimeout(blobStore.put(updated), 5000).catch((err) => console.warn('[ledger] durable mirror failed:', err.message));
  }
  return updated;
}

// An in-place update. The page keeps its ledger row - one page, one row - and the row
// gains a revision: what changed, when, by whom, the digest of the body that was sent, and
// the note. The body itself is not copied here; the draft record holds it and the digest
// proves the revision against what is live.
// sources: the evidence the update was checked against. Kept on the row so the next edit of
// the same page is checked against it rather than against nothing.
async function recordRevision({ userId, post = {}, bloggerPostId = null, url = null, revision = {}, seoScore = null, verification = null, sources = null } = {}) {
  const existing = db.prepare(
    `SELECT * FROM publishes WHERE user_id = ? AND (post_id = ? OR (blogger_post_id = ? AND blogger_post_id IS NOT NULL))
     ORDER BY created_at DESC LIMIT 1`
  ).get(String(userId), String(post.id || ''), String(bloggerPostId || ''));

  let revisions = [];
  if (existing && existing.revisions_json) {
    try { revisions = JSON.parse(existing.revisions_json) || []; } catch (err) { revisions = []; }
  }
  revisions.push(revision);
  const at = revision.at || new Date().toISOString();
  const verifiedFlag = verification && verification.ok ? 1 : (existing ? existing.verified : 0);
  const verifiedAt = verification && verification.fetchedAt ? verification.fetchedAt : (existing ? existing.verified_at : null);
  const verifyJson = verification ? JSON.stringify(verification) : (existing ? existing.verify_json : null);

  if (existing) {
    db.prepare(`UPDATE publishes SET revision_count = ?, last_revised_at = ?, revisions_json = ?,
      seo_score = COALESCE(?, seo_score), verified = ?, verified_at = ?, verify_json = ?,
      sources_json = COALESCE(?, sources_json),
      presence = COALESCE(presence, 'present'), presence_checked_at = COALESCE(presence_checked_at, ?)
      WHERE id = ?`).run(revisions.length, at, JSON.stringify(revisions),
      typeof seoScore === 'number' ? seoScore : null, verifiedFlag, verifiedAt, verifyJson,
      Array.isArray(sources) && sources.length ? JSON.stringify(sources) : null, at, existing.id);
    const row = fromDb(db.prepare('SELECT * FROM publishes WHERE id = ?').get(existing.id));
    decorate(row);
    await mirror(row);
    return row;
  }

  // A page this ledger never had a row for (published before the ledger, or from another
  // instance): give it one now, so the report still counts the page once and its revisions
  // are visible from here on.
  const row = toRow({
    id: newId(),
    userId,
    blogId: post.blogId || null,
    postId: post.id || null,
    bloggerPostId: bloggerPostId ? String(bloggerPostId) : null,
    url: url || post.publishedUrl || null,
    title: post.title || '',
    focusKeyword: post.focusKeyword || '',
    seoScore: typeof seoScore === 'number' ? seoScore : null,
    // A row created here is a revision of a page that already exists: the publish that
    // created the page happened elsewhere (another instance, or before the ledger), and
    // calling this one a publish made one page count as two.
    mode: 'revision',
    status: 'published',
    dryRun: false,
    provider: config.effectiveProvider,
    publishedAt: post.publishedAt || null,
    publishedAtEstimated: true,
    presence: 'present',
    presenceCheckedAt: at,
    verified: verifiedFlag,
    verifiedAt,
    verifyJson,
    revisionCount: revisions.length,
    lastRevisedAt: at,
    revisionsJson: JSON.stringify(revisions),
    sourcesJson: Array.isArray(sources) && sources.length ? JSON.stringify(sources) : null,
    source: 'update',
    createdAt: at,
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
    // Say where the row lives before writing it, so the stored copy carries that
    // answer too: a row that only learns its store after it is written is a row that
    // says nothing about itself when it is read back later.
    row.durable = blobStore.storeName();
    await withTimeout(blobStore.put(row), 5000);
    setDurable(row.id, row.durable);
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

// A post published through Blogger's own editor gets a ledger row from the sync and nothing
// else: no draft record, so the desks' index and the editor cannot see it. On 21 December the
// AI Pulse Mistral piece was live with a row and absent from the drafts store for exactly this
// reason. The record is kept here, from the post Blogger serves.
// A beacon in this record measures nothing: the hit comes from the page. So the import writes
// it to the blog as well, and reads the page back before the record claims it landed.
//
// The write is a PATCH of the title and the body only, which is what scripts/instrument-posts.mjs
// does: Blogger leaves the labels and the publish date as it has them. The body sent is the one
// Blogger served with the snippet after it, so the post's own words are not rewritten.
//
// Nothing here may stop the ledger row or the draft record being written: a page that cannot be
// written is a fact about the page, not a reason to lose the record of the post.
async function instrumentImportedPost({ userId, blogId, bloggerPostId, title, url, html }) {
  const beacon = { addedBy: 'blogger_sync', at: new Date().toISOString(), endpoint: config.measure.endpoint, live: false };
  const name = title || bloggerPostId;
  if (!provider.isGoogle()) {
    beacon.note = 'the demo provider writes to a simulated blog, so nothing was sent to a live page';
    return beacon;
  }
  let user = null;
  try { user = db.prepare('SELECT * FROM users WHERE id = ?').get(userId); } catch (err) { user = null; }
  if (!user || !user.google_refresh_token) {
    beacon.error = 'this account has no Google refresh token, so the post was not written';
    console.warn(`[ledger] could not put the reader beacon on "${name}" ${url || ''}: ${beacon.error}`.trim());
    return beacon;
  }
  const saveTokens = (accessToken, expiresAt) => {
    try { db.prepare('UPDATE users SET google_access_token = ?, google_access_token_expires_at = ? WHERE id = ?').run(accessToken, expiresAt, userId); } catch (err) { /* the write below still stands */ }
  };
  try {
    await provider.updatePost(user, blogId, bloggerPostId, { id: bloggerPostId, title: title || '', content: html }, saveTokens);
  } catch (err) {
    beacon.error = `Blogger refused the write: ${err.message}`.slice(0, 300);
    console.warn(`[ledger] could not put the reader beacon on "${name}" ${url || ''}: ${err.message}`.trim());
    return beacon;
  }
  // The page, not the response, decides whether this worked.
  try {
    const live = await provider.getPost(user, blogId, bloggerPostId, saveTokens);
    const content = (live && live.content) || '';
    const count = (content.match(/\/api\/measure/g) || []).length;
    if (count === 1 && measure.pointsAt(content, config.measure.endpoint)) {
      beacon.live = true;
      beacon.verifiedAt = new Date().toISOString();
      console.log(`[ledger] sync put the reader beacon on "${name}" ${url || ''}`.trim());
    } else {
      beacon.error = count === 0
        ? 'the page came back without a beacon'
        : `${count} beacons on the page, expected exactly one`;
      console.warn(`[ledger] the beacon write to "${name}" did not show on the page: ${beacon.error}`);
    }
  } catch (err) {
    beacon.error = `the page could not be read back: ${err.message}`.slice(0, 300);
    console.warn(`[ledger] the beacon write to "${name}" could not be verified: ${err.message}`);
  }
  return beacon;
}

async function keepDraftRecord({ userId, blogId, item, bloggerPostId, url }) {
  if (!userId || !bloggerPostId) return null;
  let rows = [];
  try { rows = await draftsRepo.listForBlog(userId, String(blogId)); } catch (err) { return null; }
  if ((rows || []).some((r) => String(r.bloggerPostId || '') === String(bloggerPostId))) return null;
  // The post was written in Blogger's own editor, so it never went through the publish path
  // and carries no reader beacon: its own desk checks then counted as reader hits, and the
  // only fix was someone appending the snippet by hand. The import appends the same snippet
  // the publish path emits (server/stats/snippet.js), and the marker guard means a post that
  // already carries one gains nothing. The body's own words are never touched: the snippet
  // goes after them, on its own line.
  const body = item.content == null ? '' : String(item.content);
  let html = body;
  let beacon = null;
  if (config.measure.enabled && !measure.hasSnippet(body)) {
    const snippet = measure.measureSnippet({ endpoint: config.measure.endpoint });
    if (snippet) {
      html = `${body}\n${snippet}`;
      beacon = await instrumentImportedPost({ userId, blogId, bloggerPostId, title: item.title || '', url, html });
    }
  }
  const created = await draftsRepo.create(userId, { blogId: String(blogId), title: item.title || '' });
  return draftsRepo.update(userId, created.id, {
    html,
    beacon,
    status: 'published',
    bloggerPostId: String(bloggerPostId),
    publishedUrl: url || null,
    publishedAt: item.published ? new Date(item.published).toISOString() : null,
    labels: JSON.stringify(Array.isArray(item.labels) ? item.labels : []),
  });
}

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
      // Blogger listed it a moment ago, so it is on the blog.
      presence: 'present',
      presenceCheckedAt: new Date().toISOString(),
      testPayload: isTestPayload({ title: item.title || '' }) ? 1 : 0,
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
    // The row is not the whole record: without a draft record the piece is invisible to the
    // desks' index and to the editor, which is how a live post came to have no record at all.
    try { await keepDraftRecord({ userId, blogId, item, bloggerPostId, url }); }
    catch (err) { console.warn('[ledger] could not keep a draft record for a synced post:', err.message); }
  }
  return added;
}

// Set what the last check found. Presence is the one field a later observation is
// allowed to change: everything else on the row is what the publish saw at the time.
// A withdrawn row keeps its first withdrawal date, and a post that comes back keeps
// the row it already has rather than a second one.
// `row` is the merged row from the read path. A row another instance published exists
// only in the durable mirror here, so a presence check run on this instance has to be
// written back there or the check would be lost on the next cold start.
// Awaiting the durable write matters here: a presence check that is reported as done
// before its object is written is a check the next cold start never sees, and the sync
// response would claim a reconciliation that the store does not hold.
async function setPresence(userId, id, presence, { at = null, row = null } = {}) {
  const now = at || new Date().toISOString();
  const next = presence === 'present' ? 'present' : 'withdrawn';
  const local = db.prepare('SELECT id, withdrawn_at FROM publishes WHERE id = ? AND user_id = ?').get(String(id), userId);
  if (local) {
    const withdrawnAt = next === 'withdrawn' ? (local.withdrawn_at || now) : null;
    db.prepare('UPDATE publishes SET presence = ?, presence_checked_at = ?, withdrawn_at = ? WHERE id = ?')
      .run(next, now, withdrawnAt, String(id));
    const updated = getPublish(userId, id);
    if (updated && blobStore.enabled()) await mirrorPresence(updated);
    return updated;
  }
  if (!row || !blobStore.enabled()) return null;
  const withdrawnAt = next === 'withdrawn' ? (row.withdrawnAt || now) : null;
  const updated = { ...row, presence: next, presenceCheckedAt: now, withdrawnAt };
  await mirrorPresence(updated);
  return updated;
}

async function mirrorPresence(row) {
  try {
    row.durable = blobStore.storeName();
    await withTimeout(blobStore.put(row), 5000);
  } catch (err) {
    row.durable = `error: ${err.message}`.slice(0, 300);
    console.warn('[ledger] durable mirror failed:', err.message);
  }
  return row;
}

// Reconcile one blog's rows against the posts Blogger just listed.
//
// `complete` is false when the listing may be truncated (Blogger pages its posts),
// and then absence proves nothing: a post on page two is not a deleted post, so the
// rows are reported unknown instead of withdrawn. Only rows the ledger says went out
// are reconciled; a failed row never had a post to find.
async function reconcileBlog({ userId, blogId, items = [], complete = true, at = null, rows = null } = {}) {
  const seenIds = new Set();
  const seenUrls = new Set();
  for (const item of items) {
    if (!item) continue;
    if (item.id) seenIds.add(String(item.id));
    if (item.url) seenUrls.add(String(item.url));
  }
  // Reconcile against the merged rows when the caller has them: on a serverless host a
  // row published by another instance is not in this instance's SQLite, and a
  // reconciliation that only walked the local table would never see it.
  const candidates = rows || db.prepare(`SELECT id, blogger_post_id, url, presence FROM publishes
    WHERE user_id = ? AND blog_id = ? AND status = 'published' AND test_payload = 0`).all(userId, String(blogId));
  const out = { checked: 0, present: [], withdrawn: [], unknown: [], durableErrors: [] };
  for (const row of candidates) {
    if (!row) continue;
    if (String(row.blogId || row.blog_id) !== String(blogId)) continue;
    if (row.status !== 'published') continue;
    if (row.testPayload || row.test_payload) continue;
    const bloggerPostId = row.bloggerPostId || row.blogger_post_id;
    const rowUrl = row.url;
    out.checked += 1;
    const found = (bloggerPostId && seenIds.has(String(bloggerPostId)))
      || (rowUrl && seenUrls.has(String(rowUrl)));
    if (found) {
      const saved = await setPresence(userId, row.id, 'present', { at, row });
      if (saved && String(saved.durable || '').startsWith('error:')) out.durableErrors.push({ id: row.id, error: saved.durable });
      if (row.presence !== 'present') out.present.push(row.id);
      continue;
    }
    if (!complete) { out.unknown.push(row.id); continue; }
    const saved = await setPresence(userId, row.id, 'withdrawn', { at, row });
    if (saved && String(saved.durable || '').startsWith('error:')) out.durableErrors.push({ id: row.id, error: saved.durable });
    if (row.presence !== 'withdrawn') out.withdrawn.push(row.id);
  }
  return out;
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
  // A durable-only row comes back as stored JSON, so the derived fields are recomputed
  // here: a stored `live` would be whatever was true when the row was written, and the
  // whole point of presence is that the answer can change after the fact.
  const merged = local.concat(remote
    .filter((r) => r && r.id && !seen.has(r.id) && matches(r, filters))
    .map((r) => decorate({ ...r, testPayload: Boolean(r.testPayload) })));
  merged.sort((a, b) => String(b.publishedAt || b.createdAt || '').localeCompare(String(a.publishedAt || a.createdAt || '')));
  const out = merged.slice(0, limit);
  if (remoteError) Object.defineProperty(out, 'remoteError', { value: remoteError, enumerable: false });
  return out;
}

function getPublish(userId, id) {
  return fromDb(db.prepare('SELECT * FROM publishes WHERE id = ? AND user_id = ?').get(String(id), userId));
}

// A publish lands on whichever serverless instance served the request, and that instance's
// local table is gone by the next request. The row survives only in the durable mirror, so a
// read by id has to look there too: reading the local table alone is how the editor was told
// "publish_log_not_found" for a row it could see in the list. The durable rows come back
// through listPublishes so their derived fields are recomputed the same way.
async function findPublish(userId, id) {
  const local = getPublish(userId, id);
  if (local) return local;
  if (!blobStore.enabled()) return null;
  try {
    const rows = await listPublishes({ userId, limit: 1000, source: 'durable' });
    return rows.find((r) => String(r.id) === String(id)) || null;
  } catch (err) {
    console.warn('[ledger] the durable lookup failed:', err.message);
    return null;
  }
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
  ['presence', 'presence'], ['presenceCheckedAt', 'presence_checked_at'],
  ['withdrawnAt', 'withdrawn_at'], ['testPayload', 'test_payload'],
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
  // A test payload is in the record so the attempt is not lost, and out of every
  // count in it: it is not a published post and a report that includes one is wrong.
  const counted = rows.filter((r) => !r.testPayload);
  const live = counted.filter((r) => r.live);
  const dry = counted.filter((r) => r.dryRun || r.status === 'live_dry_run');
  const failed = counted.filter((r) => r.status === 'failed');
  const indexed = counted.filter((r) => /submitted and indexed/i.test(r.coverageState || ''));
  const notIndexed = counted.filter((r) => r.coverageState && !/submitted and indexed/i.test(r.coverageState));
  // Per day: how many attempts the app recorded, how many of those were real
  // publishes, and the average SEO score. Failed attempts are counted in `failed`
  // above, not folded into a day.
  const byDay = {};
  for (const r of counted) {
    if (r.status === 'failed') continue;
    const day = String(r.publishedAt || r.createdAt || '').slice(0, 10);
    if (!day) continue;
    byDay[day] = byDay[day] || { day, rows: 0, live: 0, withdrawn: 0, dryRuns: 0, scores: [] };
    byDay[day].rows += 1;
    if (r.live) byDay[day].live += 1;
    if (r.withdrawn) byDay[day].withdrawn += 1;
    if (r.dryRun || r.status === 'live_dry_run') byDay[day].dryRuns += 1;
    if (typeof r.seoScore === 'number') byDay[day].scores.push(r.seoScore);
  }
  return {
    rows: counted.length,
    // Test payloads, kept in the record and out of every number above and below.
    testPayloads: rows.length - counted.length,
    livePublishes: live.length,
    // Posts that were published and are no longer on the blog. The row stays; the
    // count does not include them.
    withdrawn: counted.filter((r) => r.withdrawn).length,
    // Rows that went out but have not been checked against the blog since, so a
    // report can say "not verified" rather than counting them as live.
    presenceUnverified: counted.filter((r) => r.presenceUnverified).length,
    scheduled: counted.filter((r) => r.status === 'scheduled').length,
    dryRuns: dry.length,
    failed: failed.length,
    sitemapResubmitted: counted.filter((r) => r.sitemapOk === 1).length,
    indexingRequested: counted.filter((r) => r.indexingRequested).length,
    indexStatusKnown: counted.filter((r) => r.coverageState).length,
    submittedAndIndexed: indexed.length,
    notIndexed: notIndexed.length,
    // How the row got here, so a report never presents a copied row as an observed
    // publish: `publish` rows were written by the flow as the post went out.
    bySource: {
      publish: counted.filter((r) => (r.source || 'publish') === 'publish').length,
      backfill: counted.filter((r) => r.source === 'backfill').length,
      bloggerSync: counted.filter((r) => r.source === 'blogger_sync').length,
    },
    averageSeoScore: (() => {
      const scores = counted.map((r) => r.seoScore).filter((s) => typeof s === 'number');
      if (!scores.length) return null;
      return Math.round((scores.reduce((a, b) => a + b, 0) / scores.length) * 10) / 10;
    })(),
    byDay: Object.values(byDay).map((d) => ({
      day: d.day,
      rows: d.rows,
      live: d.live,
      withdrawn: d.withdrawn,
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
      // Two numbers, labelled: the analyzer's before the page existed, and the one measured
      // on the page itself. A report quotes the second and may show the first beside it.
      seoScorePredicted: typeof r.seoScore === 'number' ? r.seoScore : null,
      seoScoreLive: typeof r.liveSeoScore === 'number' ? r.liveSeoScore : null,
      seoMeasuredAt: r.verification && r.verification.pageScore ? r.verification.pageScore.measuredAt : null,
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
      // What the last check found on the blog, and when. `withdrawn` means the post
      // was published and has since been deleted or reverted; the row stays.
      revisionCount: Number(r.revisionCount || 0),
      lastRevisedAt: r.lastRevisedAt || null,
      revisions: Array.isArray(r.revisions) ? r.revisions : [],
      verified: Boolean(r.verified),
      verifiedAt: r.verifiedAt || null,
      verification: r.verification || null,
      renderScreenshot: r.renderScreenshot || null,
      presence: r.presence || null,
      presenceCheckedAt: r.presenceCheckedAt || null,
      withdrawnAt: r.withdrawnAt || null,
      testPayload: Boolean(r.testPayload),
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
  recordPublish, startAttempt, finishAttempt, slotFor, recordRevision, recordSynced, keepDraftRecord, listPublishes, getPublish, findPublish, markIndexingRequested, toCsv, toReport, summarise, backfill, newId,
  setPresence, reconcileBlog, isTestPayload,
  REPORT_SCHEMA,
  mirrorEnabled: () => blobStore.enabled(),
  mirrorStore: () => blobStore.storeName(),
  providerName: () => config.effectiveProvider,
};
