'use strict';
// Drafts live in object storage (Vercel Blob in production), not in the SQLite
// file. On a serverless host the SQLite database is per-instance and lives on a
// disk that is wiped between deploys, so a draft written on one instance used to
// be invisible to the next request. Everything that is reconstructible - users,
// sessions, blog metadata, Search Console rows, image metadata - stays in SQLite;
// the user's own writing does not.
//
// One JSON object per draft: drafts/<userId>/<postId>.json. Listing reads the
// objects under the user's prefix, so there is no shared index to clobber when
// two instances write at the same time.

const objects = require('../storage/objects');
const { newId } = require('../lib/ids');

const PREFIX = 'drafts';
const CONCURRENCY = 8;

// Fields the API may write. Everything else on a record is managed here.
const WRITABLE = ['blogId', 'bloggerPostId', 'title', 'html', 'metaDescription',
  'focusKeyword', 'labels', 'status', 'scheduledAt', 'publishedUrl', 'seoJson', 'lastPayloadJson',
  // Claim check: the sources the writer cited, and the last check's findings.
  'sources', 'claimsJson',
  // In-place updates: the publish date a re-stamp set, and the revision log.
  'publishedAt', 'revisions',
  // Where the hero image came from, and who to credit. The publish gate refuses an image
  // with no recorded source, so the record has to be able to carry one.
  'imageSource',
  // The reader beacon the ledger sync appended to an imported body, so the record says
  // where the beacon came from rather than looking like the writer's own markup.
  'beacon'];

const nowIso = () => new Date().toISOString();

function keyFor(userId, postId) {
  return `${PREFIX}/${objects.assertKey(userId)}/${objects.assertKey(postId)}.json`;
}

// SQLite stored datetime('now') as "2026-12-13 16:00:00" (UTC). Normalise any
// such value that arrives from an older store into ISO so date math is uniform.
function toIso(value) {
  if (!value) return null;
  const s = String(value);
  if (/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(s)) return `${s.replace(' ', 'T')}.000Z`;
  return s;
}

function normalize(record) {
  const rec = { ...record };
  rec.id = String(rec.id);
  rec.userId = String(rec.userId);
  rec.blogId = rec.blogId == null ? '' : String(rec.blogId);
  rec.bloggerPostId = rec.bloggerPostId == null ? null : String(rec.bloggerPostId);
  rec.title = rec.title == null ? '' : String(rec.title).trim();
  rec.html = rec.html == null ? '' : String(rec.html);
  rec.metaDescription = rec.metaDescription == null ? '' : String(rec.metaDescription);
  rec.focusKeyword = rec.focusKeyword == null ? '' : String(rec.focusKeyword);
  rec.labels = rec.labels == null ? '[]' : String(rec.labels);
  rec.status = rec.status || 'draft';
  rec.scheduledAt = toIso(rec.scheduledAt);
  rec.publishedUrl = rec.publishedUrl == null ? null : String(rec.publishedUrl);
  rec.seoJson = rec.seoJson == null ? null : String(rec.seoJson);
  rec.lastPayloadJson = rec.lastPayloadJson == null ? null : String(rec.lastPayloadJson);
  // Sources arrive as an array (from the editor) or a JSON string (from storage).
  if (Array.isArray(rec.sources)) rec.sources = rec.sources;
  else {
    try { rec.sources = rec.sources ? JSON.parse(rec.sources) : []; } catch { rec.sources = []; }
  }
  if (!Array.isArray(rec.sources)) rec.sources = [];
  rec.claimsJson = rec.claimsJson == null ? null : String(rec.claimsJson);
  rec.publishedAt = toIso(rec.publishedAt);
  if (typeof rec.imageSource === 'string') {
    try { rec.imageSource = rec.imageSource ? JSON.parse(rec.imageSource) : null; } catch { rec.imageSource = null; }
  }
  if (typeof rec.beacon === 'string') {
    try { rec.beacon = rec.beacon ? JSON.parse(rec.beacon) : null; } catch { rec.beacon = null; }
  }
  if (!rec.beacon || typeof rec.beacon !== 'object') rec.beacon = null;
  if (rec.imageSource && typeof rec.imageSource === 'object') {
    rec.imageSource = {
      url: rec.imageSource.url ? String(rec.imageSource.url) : '',
      credit: rec.imageSource.credit ? String(rec.imageSource.credit) : '',
      licence: rec.imageSource.licence ? String(rec.imageSource.licence) : '',
      // The gate's wordmark rule reads this, so a record that drops it on the way through
      // storage refuses every hero that looks like a mark, however good the reason was.
      logoReason: rec.imageSource.logoReason ? String(rec.imageSource.logoReason) : '',
    };
  } else rec.imageSource = null;
  if (Array.isArray(rec.revisions)) rec.revisions = rec.revisions;
  else {
    try { rec.revisions = rec.revisions ? JSON.parse(rec.revisions) : []; } catch { rec.revisions = []; }
  }
  if (!Array.isArray(rec.revisions)) rec.revisions = [];
  rec.createdAt = toIso(rec.createdAt) || nowIso();
  rec.updatedAt = toIso(rec.updatedAt) || rec.createdAt;
  return rec;
}

// The field set the API has always returned for a post (no lastPayloadJson: it
// is large and served by GET /posts/:id/payload).
function toApi(record) {
  const r = normalize(record);
  return {
    id: r.id,
    blogId: r.blogId,
    bloggerPostId: r.bloggerPostId,
    title: r.title,
    html: r.html,
    metaDescription: r.metaDescription,
    focusKeyword: r.focusKeyword,
    labels: r.labels,
    status: r.status,
    scheduledAt: r.scheduledAt,
    publishedUrl: r.publishedUrl,
    seoJson: r.seoJson,
    sources: r.sources,
    claimsJson: r.claimsJson,
    publishedAt: r.publishedAt || null,
    imageSource: r.imageSource,
    beacon: r.beacon,
    revisions: r.revisions,
    createdAt: r.createdAt,
    updatedAt: r.updatedAt,
  };
}

async function write(record) {
  const body = JSON.stringify(record);
  await objects.driver().put(keyFor(record.userId, record.id), body, {
    contentType: 'application/json',
    // Short CDN lifetime: drafts change often and are always read from origin.
    cacheControlMaxAge: 60,
  });
  return record;
}

async function get(userId, postId) {
  if (!postId) return null;
  const raw = await objects.driver().get(keyFor(userId, postId));
  if (raw == null) return null;
  let parsed;
  try { parsed = JSON.parse(raw); } catch { return null; }
  if (!parsed || String(parsed.id) !== String(postId)) return null;
  // Belt and braces: a key that does not belong to this user never resolves.
  if (String(parsed.userId) !== String(userId)) return null;
  return normalize(parsed);
}

async function list(userId) {
  const store = objects.driver();
  const prefix = `${PREFIX}/${objects.assertKey(userId)}/`;
  const entries = await store.list(prefix);
  const records = [];
  for (let i = 0; i < entries.length; i += CONCURRENCY) {
    const batch = entries.slice(i, i + CONCURRENCY);
    const loaded = await Promise.all(batch.map(async (entry) => {
      const raw = await store.get(entry.key);
      if (raw == null) return null;
      try { return JSON.parse(raw); } catch { return null; }
    }));
    for (const rec of loaded) {
      if (rec && rec.id && String(rec.userId) === String(userId)) records.push(normalize(rec));
    }
  }
  return records.sort((a, b) => {
    const byDate = String(b.updatedAt).localeCompare(String(a.updatedAt));
    return byDate !== 0 ? byDate : String(b.id).localeCompare(String(a.id));
  });
}

async function listForBlog(userId, blogId) {
  const wanted = String(blogId);
  return (await list(userId)).filter((p) => p.blogId === wanted);
}

async function create(userId, { blogId, title = '' } = {}) {
  if (!blogId) throw new Error('blogId required');
  const ts = nowIso();
  const record = {
    id: newId('post'),
    userId: String(userId),
    blogId: String(blogId),
    bloggerPostId: null,
    title: title == null ? '' : String(title),
    html: '',
    metaDescription: '',
    focusKeyword: '',
    labels: '[]',
    status: 'draft',
    scheduledAt: null,
    publishedUrl: null,
    seoJson: null,
    lastPayloadJson: null,
    createdAt: ts,
    updatedAt: ts,
  };
  return write(record);
}

// patch: only the fields present are changed (matches the old COALESCE update).
async function update(userId, postId, patch = {}) {
  const current = await get(userId, postId);
  if (!current) return null;
  const next = { ...current };
  for (const field of WRITABLE) {
    if (patch[field] !== undefined) next[field] = patch[field];
  }
  next.updatedAt = nowIso();
  return write(normalize(next));
}

// Write a complete record exactly as given (no merge, no timestamp bump). Used by
// the legacy migration and by tests that need to control updatedAt.
async function save(record) {
  return write(normalize(record));
}

async function remove(userId, postId) {
  await objects.driver().delete(keyFor(userId, postId));
}

module.exports = { get, list, listForBlog, create, update, save, remove, toApi, keyFor, normalize };
