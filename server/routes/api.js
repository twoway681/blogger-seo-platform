'use strict';
const express = require('express');
const multer = require('multer');
const db = require('../db');
const drafts = require('../posts/repo');
const config = require('../config');
const provider = require('../blogger/provider');
const { requireAuth, saveTokens, currentUser, ensureUserRow } = require('./auth');
const session = require('../lib/session');
const { analyzePost } = require('../seo/analyzer');
const { lintHtml } = require('../seo/lint');
const stock = require('../images/stock');
const { generateLlmsTxt } = require('../aeo/llmstxt');
const { suggestQa } = require('../aeo/qa');
const { composePostPayload } = require('../seo/compose');
const { withByline, authorPageUrl } = require('../seo/byline');
const { runPublishGate } = require('../publish/gate');
const { sameImage, syncImageSource } = require('../publish/image-identity');
const { checkImagesReachable } = require('../publish/images-reachable');
const { verifyRendered } = require('../publish/verify');
const { ensureSocialImage } = require('../images/social');
const { buildBreadcrumbSchema } = require('../seo/schema');
const { checkClaims } = require('../claims/check');

// Every block is written down. A rule that keeps firing on a pattern we got wrong then
// shows up as a pattern instead of a rumour, and a silent run of clean checks says
// nothing either way. One JSON line per blocked check, best effort, never fatal.
function logClaimBlock({ where, title, result, sourceCount }) {
  try {
    const blocking = (result.violations || []).filter((v) => v.severity === 'block');
    if (!blocking.length) return;
    const line = JSON.stringify({
      at: new Date().toISOString(),
      where,
      title: String(title || '').slice(0, 120),
      sources: sourceCount,
      rules: blocking.map((v) => ({ id: v.id, claim: String(v.claim || '').slice(0, 80) })),
    });
    fs.appendFileSync(path.join(config.paths.data, 'claim-blocks.jsonl'), line + '\n');
  } catch (err) {
    console.warn('[claims] could not log a block:', err.message);
  }
}

const { processImage } = require('../images/pipeline');
const { optimizeHtmlImages } = require('../images/remote');
const { suggestKeywords, suggestQuestions, researchKeywords } = require('../keywords/provider');
const sc = require('../searchconsole/provider');
const scSnapshot = require('../searchconsole/snapshot');
const objects = require('../storage/objects');
const measure = require('../stats/snippet');
const canary = require('../stats/canary');
const bing = require('../bing/provider');
const { suggestInternalLinks, pickRelatedPosts, relatedBlock, hasRelatedBlock, RELATED_MARKER } = require('../links/suggest');
const hubs = require('../links/hubs');
const laneLinks = require('../links/lane-links');
const { findOrphans } = require('../links/orphans');
const money = require('../monetize/kit');
const { buildShareKit } = require('../distribution/sharekit');
const ledger = require('../ledger');
const revisions = require('../posts/revisions');
const stats = require('../stats');
const fs = require('fs');
const path = require('path');

const router = express.Router();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 15 * 1024 * 1024 } });

// Drafts live in object storage (server/posts/repo.js), not SQLite: a serverless
// instance's disk is per-instance, so a draft saved on one instance has to be
// readable by whichever instance serves the next request.
async function getPost(req, res) {
  const post = await drafts.get(req.user.id, req.params.id);
  if (!post) res.status(404).json({ error: 'post_not_found' });
  return post;
}

// Sources are stored as JSON: [{ url, title, text }]. text is the pasted passage
// a figure or threshold must come from; without it only the link can be checked.
function parseSources(raw) {
  if (Array.isArray(raw)) return raw;
  if (!raw) return [];
  try { const v = JSON.parse(raw); return Array.isArray(v) ? v : []; } catch { return []; }
}

// The claim gate counts a source as carrying text only past 40 characters (server/claims/check.js,
// `hasText`). A shorter one is a link wearing a title: the gate cannot check a figure, a threshold
// or a causal join against it. The desk stage route holds sources to the same bar, because a piece
// staged with links alone used to publish cleanly and then have its first correction refused - the
// update re-runs the gate against the stored record, and there is nothing there to check it with.
const SOURCE_TEXT_MIN = 40;
function sourceText(s) {
  return typeof s === 'string' ? '' : String((s && s.text) || '').trim();
}
function sourceLabel(s) {
  if (typeof s === 'string') return s;
  return String((s && (s.url || s.title)) || 'untitled source');
}
function sourcesWithoutText(list) {
  return (Array.isArray(list) ? list : []).filter((s) => sourceText(s).length <= SOURCE_TEXT_MIN);
}
function sourceCounts(list) {
  const all = Array.isArray(list) ? list : [];
  const withoutText = sourcesWithoutText(all).length;
  return { total: all.length, withText: all.length - withoutText, withoutText };
}

// A blocked claim check is a refusal, not a server error: 409 with the findings so
// the editor can show exactly which claim failed and why.
function publishError(res, err) {
  if (err && err.code === 'claims_blocked') {
    return res.status(409).json({ error: 'claims_blocked', message: err.message, blocking: true, check: err.check });
  }
  // A hold the author can clear - a stock image, for instance - is the app's answer, not a
  // gateway failure: 409 with its own code, so a client can show the message and offer the
  // way through instead of retrying a publish that will fail the same way.
  if (err && err.status === 409 && err.code) {
    return res.status(409).json({ error: err.code, message: err.message, check: err.check || null });
  }
  return res.status(502).json({ error: 'publish_failed', message: err.message });
}

function blogUrlFor(userId, blogId) {
  const b = db.prepare('SELECT url FROM blogs WHERE id = ? AND user_id = ?').get(blogId, userId);
  return b ? b.url : '';
}

// --- Reader counter -----------------------------------------------------
// Public and unauthenticated on purpose: this is the endpoint the beacon in a
// published post body calls, and a reader of the blog has no session here. It takes
// no input beyond the post path, stores no identifier beyond a daily hash, and
// answers 204 whatever happens, so a failure never shows up as a broken image or a
// console error on the blog. Bots are recorded as such and kept out of the reader
// numbers rather than dropped silently (see server/stats/rollup.js).
async function measureHandler(req, res) {
  res.set('Cache-Control', 'no-store');
  try {
    const q = { ...(req.query || {}), ...((req.body && typeof req.body === 'object') ? req.body : {}) };
    const event = stats.buildEvent({
      path: q.p,
      referrer: q.r,
      host: q.h,
      country: req.get('x-vercel-ip-country') || '',
      ua: req.get('user-agent') || '',
      ip: req.ip || req.socket.remoteAddress || '',
      desk: String(q.d || '') === '1',
    });
    if (event) await stats.record(event);
  } catch (err) {
    console.warn('[measure] beacon could not be recorded:', err.message);
  }
  res.status(204).end();
}
router.get('/measure', measureHandler);
router.post('/measure', measureHandler);

// --- The daily canary ---------------------------------------------------
// One synthetic desk hit, written and then read back from the store. The beacon answers 204
// whatever happens, which is right for a reader and useless as an alarm: on 20 December the
// store refused every write and the reader count just read low. This route is the alarm. It
// is called by the Vercel cron in vercel.json, and by hand when a number looks wrong.
//   GET /api/measure/canary -> { ok, id, day, stored, readBack: { found, canaries } }
// A store that cannot write, or cannot read its own write back, answers 503 with ok:false.
function canaryAllowed(req) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return true;
  return req.get('authorization') === `Bearer ${secret}`;
}
async function canaryHandler(req, res) {
  res.set('Cache-Control', 'no-store');
  if (!canaryAllowed(req)) return res.status(401).json({ ok: false, error: 'canary_needs_the_cron_secret' });
  try {
    const out = await canary.run();
    return res.status(out.ok ? 200 : 503).json(out);
  } catch (err) {
    return res.status(503).json({ ok: false, error: err.message });
  }
}
router.get('/measure/canary', canaryHandler);
router.post('/measure/canary', canaryHandler);

// What the counter has seen, for the app and for a report run. Reads the Blob store
// the beacon writes to.
// GET /api/readers - the reader count, per blog and per day. The same handler as
// /stats/readers, under the name a person would try first; both are authenticated, because
// a reader count is the one number a competitor would most like to have.
router.get('/readers', requireAuth, readersHandler);

router.get('/stats/readers', requireAuth, readersHandler);

async function readersHandler(req, res) {
  const { since = null, until = null, sinceAt = null, untilAt = null } = req.query || {};
  try {
    const out = await stats.rollup({ since, until, sinceAt, untilAt });
    res.json({ ...out, store: stats.status() });
  } catch (err) {
    res.status(502).json({ error: 'stats_unavailable', message: err.message });
  }
}

router.get('/me', requireAuth, (req, res) => {
  res.json({
    user: { email: req.user.email, name: req.user.name, picture: req.user.picture },
    provider: config.effectiveProvider,
    googleConfigured: config.googleConfigured,
    publishMode: config.publishMode,
    livePublishingEnabled: config.livePublishingEnabled,
    imageStorage: config.imageStorage,
    bingConfigured: config.bingConfigured,
  });
});

// --- Blogs -------------------------------------------------------------
router.get('/blogs', requireAuth, async (req, res) => {
  try {
    const data = await provider.listBlogs(req.user, saveTokens(req.user.id));
    const items = data.items || [];
    const upsert = db.prepare(`INSERT INTO blogs (id, user_id, name, url, provider, raw_json, synced_at)
      VALUES (?, ?, ?, ?, ?, ?, datetime('now'))
      ON CONFLICT(id) DO UPDATE SET name=excluded.name, url=excluded.url, raw_json=excluded.raw_json, synced_at=excluded.synced_at`);
    for (const b of items) upsert.run(String(b.id), req.user.id, b.name || '', b.url || '', config.effectiveProvider, JSON.stringify(b));
    // Blueprint Phase 2 onboarding: auto-run Search Console setup for newly seen blogs.
    for (const b of items) {
      const seen = db.prepare('SELECT blog_id FROM search_console WHERE blog_id = ?').get(String(b.id));
      if (!seen && b.url) await runScSetup(req.user, String(b.id), b.url).catch(() => {});
    }
    res.json({ items });
  } catch (err) {
    res.status(502).json({ error: 'blogger_api_error', message: err.message });
  }
});

// Staging a desk piece. The desk writes each piece as files in the repo; the app is what
// publishes it, and until now the only way to move the body across was a person copying it into
// the editor - which is how a body once got pasted into the wrong draft. The files travel with
// the deployment (vercel.json includes docs/**), so the route reads them from there. Scoped to
// the drafts directory, two extensions and a plain slug, so a request cannot walk out of it.
const DESK_DRAFTS = path.join(config.paths.root, 'docs', 'desk', 'drafts');

router.get('/desk/draft', requireAuth, async (req, res) => {
  const name = String(req.query.name || '').trim();
  if (!/^[a-z0-9][a-z0-9-]{2,80}$/.test(name)) {
    return res.status(400).json({ error: 'bad_name', message: 'A draft name is a plain slug, e.g. llm-api-explainer-2026-12-20.' });
  }
  const kind = String(req.query.file || 'html');
  const ext = kind === 'sources' ? '.sources.json' : '.html';
  const file = path.join(DESK_DRAFTS, name + ext);
  if (!file.startsWith(DESK_DRAFTS + path.sep)) return res.status(400).json({ error: 'bad_path' });
  try {
    const body = await require('fs/promises').readFile(file, 'utf8');
    if (ext === '.html') return res.json({ name, html: body, bytes: body.length });
    return res.json({ name, sources: JSON.parse(body) });
  } catch (err) {
    return res.status(404).json({ error: 'not_found', message: `No ${ext} for "${name}" in this deployment's desk drafts.` });
  }
});

router.get('/blogs/:blogId/posts', requireAuth, async (req, res) => {
  try {
    const data = await provider.listPosts(req.user, req.params.blogId, saveTokens(req.user.id));
    res.json(data);
  } catch (err) {
    res.status(502).json({ error: 'blogger_api_error', message: err.message });
  }
});


// --- The desks' way in ---------------------------------------------------
// Until this existed the only route into the pipeline was a browser: a desk could stage a piece
// and then had no publish action at all, so its posts either went through Blogger's own editor -
// skipping the gate, the ledger, the reader beacon and the structured data - or did not happen.
// The credential is the session the app already issues: `GET /api/desk/token` hands it over from
// an authenticated browser session, and the desk sends it as a bearer token. Nothing new is
// invented, and rotating SESSION_SECRET revokes every desk at once.
function deskUser(req) {
  const header = String(req.get('authorization') || '');
  const token = header.toLowerCase().startsWith('bearer ') ? header.slice(7).trim() : String(req.get('x-desk-token') || '').trim();
  if (!token) return null;
  const d = session.readDeskToken(token);
  if (!d) return null;
  // A desk token names its blog and nothing else. The user is rebuilt from the token alone, so
  // an instance that never saw a login can still publish, and no other route reads these tokens.
  const user = {
    id: d.uid,
    email: d.email || '',
    google_refresh_token: d.refreshToken || null,
    provider: config.effectiveProvider,
  };
  ensureUserRow(user);
  return { user, blogId: String(d.blogId), exp: d.exp };
}

function requireDesk(req, res, next) {
  const desk = deskUser(req);
  if (!desk) {
    return res.status(401).json({
      error: 'not_authenticated',
      message: 'Send a desk token as `Authorization: Bearer <token>`. Mint one with POST /api/desk/token from an authenticated session.',
    });
  }
  req.user = desk.user;
  req.desk = desk;
  next();
}

// Mint a desk token: scoped to one blog, for stage and publish only, revocable by rotating
// SESSION_SECRET. The expiry is printed because a desk that finds out by failing at 09:00 has
// found out too late.
router.post('/desk/token', requireAuth, (req, res) => {
  const blogId = String((req.body && req.body.blogId) || '').trim();
  if (!blogId) return res.status(400).json({ error: 'blogId_required', message: 'A desk token is scoped to one blog; say which.' });
  const known = db.prepare('SELECT id, url FROM blogs WHERE id = ? AND user_id = ?').get(blogId, req.user.id);
  if (!known) return res.status(404).json({ error: 'blog_not_found' });
  if (!req.user.google_refresh_token) {
    return res.status(409).json({ error: 'no_google_token', message: 'This session carries no Google token, so a desk token minted from it could not publish. Reconnect Google, then mint again.' });
  }
  const token = session.createDeskToken(req.user, req.user.google_refresh_token, blogId);
  const exp = new Date(Date.now() + session.DESK_TTL_MS).toISOString();
  res.json({
    token,
    blogId,
    scope: ['stage', 'publish', 'update'],
    expiresAt: exp,
    note: `Bearer token for blog ${blogId}, stage, publish and update only. Treat it like a password: it can publish to that blog until ${exp}. Rotating SESSION_SECRET revokes every desk token at once.`,
  });
});

// Stage a piece: the desk's own body, sources, image and credit, held as a draft in the app.
router.post('/desk/stage', requireDesk, async (req, res) => {
  const b = req.body || {};
  if (!b.blogId) return res.status(400).json({ error: 'blogId_required' });
  if (String(b.blogId) !== req.desk.blogId) {
    return res.status(403).json({ error: 'out_of_scope', message: `This token is for blog ${req.desk.blogId} only.` });
  }
  if (!String(b.html || '').trim()) return res.status(400).json({ error: 'html_required' });
  // Refuse before the draft row exists, so a refused stage leaves nothing half-staged.
  const sources = parseSources(b.sources);
  const textless = sourcesWithoutText(sources);
  if (textless.length) {
    const counts = sourceCounts(sources);
    return res.status(400).json({
      error: 'source_text_required',
      message: `${counts.withoutText} of ${counts.total} source(s) carry no text: ${textless.map(sourceLabel).join(', ')}. Stage the passage each source supports - more than ${SOURCE_TEXT_MIN} characters of the source's own wording - not just its link. The claim gate checks every figure, threshold and causal join against that text, so a piece staged with links alone publishes and then has its first correction refused: the stored record has nothing to check the figure against.`,
      sources: counts,
      missing: textless.map((s) => ({ url: typeof s === 'string' ? s : String((s && s.url) || ''), title: typeof s === 'string' ? '' : String((s && s.title) || ''), textChars: sourceText(s).length })),
    });
  }
  const post = await drafts.create(req.user.id, { blogId: String(b.blogId), title: String(b.title || '') });
  const patch = {
    html: String(b.html),
    metaDescription: String(b.metaDescription || ''),
    focusKeyword: String(b.focusKeyword || ''),
    labels: JSON.stringify(parseLabels(b.labels)),
    sources,
  };
  if (b.imageSource && typeof b.imageSource === 'object') {
    patch.imageSource = {
      url: String(b.imageSource.url || '').trim(),
      credit: String(b.imageSource.credit || '').trim(),
      licence: String(b.imageSource.licence || '').trim(),
      logoReason: String(b.imageSource.logoReason || '').trim(),
    };
  }
  // The staged body is the page: record the hero it actually carries, not the url the desk typed
  // from an earlier upload of the same picture.
  if (patch.imageSource) patch.imageSource = syncImageSource(patch.imageSource, patch.html);
  const saved = await drafts.update(req.user.id, post.id, patch);
  // The counts come back on every stage, so a caller that builds its own sources can see what the
  // gate will have to work with instead of finding out at the first correction.
  res.status(201).json({ id: saved.id, status: saved.status, blogId: saved.blogId, title: saved.title, sources: sourceCounts(sources) });
});

// Publish a staged piece through the same path the app uses: gate, ledger, beacon, schema,
// sitemap, index observation. `mode: "dry_run"` runs the gate and sends nothing.
router.post('/desk/publish', requireDesk, async (req, res) => {
  const b = req.body || {};
  const post = await drafts.get(req.user.id, String(b.id || ''));
  if (!post) return res.status(404).json({ error: 'post_not_found', message: 'Stage the piece first (POST /api/desk/stage), then publish its id.' });
  if (String(post.blogId) !== req.desk.blogId) {
    return res.status(403).json({ error: 'out_of_scope', message: `This token is for blog ${req.desk.blogId} only; that draft belongs to ${post.blogId}.` });
  }
  if (b.blogId && String(b.blogId) !== String(post.blogId)) {
    return res.status(409).json({ error: 'wrong_blog', message: `That draft belongs to blog ${post.blogId}, not ${b.blogId}.` });
  }
  const wantsDryRun = b.mode === 'dry_run';
  const mode = 'publish';
  try {
    const out = await performPublish(req.user, post, mode, undefined, {
      sources: b.sources !== undefined ? parseSources(b.sources) : undefined,
      claimReview: b.claimReview || null,
      imageSource: (b.imageSource && typeof b.imageSource === 'object') ? b.imageSource : undefined,
      // A dry run sends nothing: performPublish builds the payload and runs every rule.
      dryRun: wantsDryRun,
    });
    res.json({
      ok: true, mode: wantsDryRun ? 'dry_run' : mode, dryRun: Boolean(out.dryRun),
      status: out.status, url: (out.result && out.result.url) || null,
      gate: out.result && out.result.gate ? out.result.gate : undefined,
      heldAsDraft: out.heldAsDraft || undefined, heldAsDraftMessage: out.heldAsDraftMessage,
      seo: out.seo ? { score: out.seo.score } : null,
      claims: out.claims ? { blocking: out.claims.blocking, blockingCount: out.claims.blockingCount } : null,
      verification: out.verification || null, publishLogId: out.publishLogId || null,
    });
  } catch (err) {
    const status = err.status || 500;
    res.status(status).json({ error: err.code || 'publish_failed', message: err.message, check: err.check || null });
  }
});

// Update a live page in place, without a browser. An evergreen page keeps its URL and is
// revised, and until this route existed the only way to correct one was Blogger's own editor,
// which skips the gate, the ledger, the beacon and the schema. Name the page by its draft id or
// its live URL; the token's blog decides what it may touch.
router.post('/desk/update', requireDesk, async (req, res) => {
  const b = req.body || {};
  let post = null;
  if (b.id) post = await drafts.get(req.user.id, String(b.id));
  else if (b.url) post = await livePostByUrl(req, String(b.url));
  if (!post) {
    return res.status(404).json({
      error: 'post_not_found',
      message: 'Name the page by its draft id, or by its live URL as the publish log records it.',
    });
  }
  if (String(post.blogId) !== req.desk.blogId) {
    return res.status(403).json({
      error: 'out_of_scope',
      message: `This token is for blog ${req.desk.blogId} only; that page belongs to ${post.blogId}.`,
    });
  }
  return applyInPlaceUpdate(req, post, b, res);
});

// --- Local drafts ------------------------------------------------------
router.get('/posts', requireAuth, async (req, res) => {
  const rows = await drafts.list(req.user.id);
  res.json({ items: rows.map(drafts.toApi) });
});

router.post('/posts', requireAuth, async (req, res) => {
  const { blogId, title = '' } = req.body || {};
  if (!blogId) return res.status(400).json({ error: 'blogId required' });
  const post = await drafts.create(req.user.id, { blogId: String(blogId), title });
  res.status(201).json(drafts.toApi(post));
});

router.get('/posts/:id', requireAuth, async (req, res) => {
  const post = await getPost(req, res);
  if (post) res.json(drafts.toApi(post));
});

router.put('/posts/:id', requireAuth, async (req, res) => {
  const post = await getPost(req, res);
  if (!post) return;
  const { title, html, metaDescription, focusKeyword, labels, sources } = req.body || {};
  // Only the fields actually sent are written (the old COALESCE update behaviour).
  const patch = {};
  if (title != null) patch.title = title;
  if (html != null) patch.html = html;
  if (metaDescription != null) patch.metaDescription = metaDescription;
  if (focusKeyword != null) patch.focusKeyword = focusKeyword;
  if (labels) patch.labels = JSON.stringify(labels);
  // The cited sources live with the draft, because the pre-publish check reads
  // them from the record at publish time.
  if (Array.isArray(sources)) patch.sources = sources;
  // The image credit is part of the record for the same reason: the publish gate refuses a
  // hero with no recorded credit. It was writable on the record but not accepted here, so the
  // editor typed a credit, the app saved, and the field read back empty on reopen.
  if (req.body && req.body.imageSource && typeof req.body.imageSource === 'object') {
    const src = req.body.imageSource;
    patch.imageSource = {
      url: String(src.url || '').trim(),
      credit: String(src.credit || '').trim(),
      licence: String(src.licence || '').trim(),
      // The gate's wordmark rule asks a person to say why the mark is the subject. The field
      // existed on the record but was dropped here, so the editor typed a reason, saved, and
      // the publish was still refused for having none.
      logoReason: String(src.logoReason || '').trim(),
    };
  }
  // The record describes the page it saves. The image pipeline re-encodes the hero on every
  // publish, so a record left holding the upload's name for it disagrees with the body that holds
  // the newest name - the same photograph, two file names - and the publish gate read that as a
  // wrong credit. Set the url from the hero in the body being saved, and leave it alone only when
  // it names a different picture, which is a mismatch a person has to settle.
  if (patch.html != null || patch.imageSource !== undefined) {
    const synced = syncImageSource(
      patch.imageSource !== undefined ? patch.imageSource : post.imageSource,
      patch.html != null ? patch.html : post.html,
    );
    if (synced) patch.imageSource = synced;
  }
  // Reconciling a draft against a post that already exists: a piece published outside the
  // app's own publish button must not leave its record reading 'draft', or the next click
  // publishes it a second time on a live URL. Only forward, and only with a real post id.
  if (req.body && req.body.status === 'published') {
    const bloggerPostId = String(req.body.bloggerPostId || '').trim();
    const publishedUrl = String(req.body.publishedUrl || '').trim();
    if (!bloggerPostId || !publishedUrl) {
      return res.status(400).json({ error: 'reconcile_needs_post', message: 'Marking a draft published needs the Blogger post id and the URL it is served at.' });
    }
    patch.status = 'published';
    patch.bloggerPostId = bloggerPostId;
    patch.publishedUrl = publishedUrl;
  }
  // Moving a draft to another blog. A draft's blog is fixed when it is created, from that
  // blog's own New post button, and nothing could change it afterwards - so a draft staged on
  // the wrong blog's card could only be thrown away and retyped, and the mistake was only
  // visible in the post list after the fact. Only a draft that has never been published may
  // move, and only to a blog this account actually holds.
  if (req.body && req.body.blogId != null && String(req.body.blogId) !== String(post.blogId)) {
    const wanted = String(req.body.blogId).trim();
    if (!wanted) {
      return res.status(400).json({ error: 'blog_required', message: 'Pick a blog to move this draft to.' });
    }
    if (post.status === 'published' || post.bloggerPostId) {
      return res.status(409).json({ error: 'already_published', message: 'This post is already on a blog. A published post cannot be moved between blogs; write a new draft on the right one.' });
    }
    let blogs = [];
    try {
      const data = await provider.listBlogs(req.user, saveTokens(req.user.id));
      blogs = (data && data.items) || [];
    } catch (err) {
      return res.status(502).json({ error: 'blogger_api_error', message: `Could not read the connected blogs, so the draft was left where it is: ${err.message}` });
    }
    if (!blogs.some((b) => String(b.id) === wanted)) {
      return res.status(400).json({ error: 'unknown_blog', message: 'That blog is not connected to this account.' });
    }
    patch.blogId = wanted;
  }
  const next = await drafts.update(req.user.id, post.id, patch);
  res.json(drafts.toApi(next || post));
});

router.delete('/posts/:id', requireAuth, async (req, res) => {
  const post = await getPost(req, res);
  if (!post) return;
  await drafts.remove(req.user.id, post.id);
  res.json({ ok: true });
});

// --- SEO analysis (live editor sidebar + server-side snapshot) ---------
// Bound text inputs before regex-heavy analysis (polynomial-ReDoS surface).
const MAX_ANALYZE_CHARS = 300000;
const clip = (v) => (typeof v === 'string' && v.length > MAX_ANALYZE_CHARS ? v.slice(0, MAX_ANALYZE_CHARS) : v);

router.post('/seo/analyze', requireAuth, (req, res) => {
  let { title, html, metaDescription, focusKeyword, blogId } = req.body || {};
  title = clip(title); html = clip(html); metaDescription = clip(metaDescription); focusKeyword = clip(focusKeyword);
  const siteUrl = blogId ? blogUrlFor(req.user.id, String(blogId)) : '';
  res.json(analyzePost({ title, html, metaDescription, focusKeyword, siteUrl }));
});

// --- AEO: llms.txt + Q&A suggestions (visible content; no retired FAQ schema) --
router.get('/blogs/:blogId/llms.txt', requireAuth, async (req, res) => {
  const blog = db.prepare('SELECT * FROM blogs WHERE id = ? AND user_id = ?').get(req.params.blogId, req.user.id);
  if (!blog) return res.status(404).json({ error: 'blog_not_found' });
  const rows = await drafts.listForBlog(req.user.id, req.params.blogId);
  const posts = rows.map((p) => ({
    title: p.title, html: p.html, meta_description: p.metaDescription, status: p.status, published_url: p.publishedUrl,
  }));
  res.type('text/plain').send(generateLlmsTxt({ blog, posts }));
});

router.post('/qa/suggest', requireAuth, (req, res) => {
  let { title, html, focusKeyword } = req.body || {};
  title = clip(title); html = clip(html); focusKeyword = clip(focusKeyword);
  res.json({ suggestions: suggestQa({ title, html, focusKeyword }) });
});

// --- Writing quality lint (research build-now: local readability/grammar) ------
router.post('/seo/lint', requireAuth, (req, res) => {
  let { title, html } = req.body || {};
  title = clip(title); html = clip(html);
  res.json(lintHtml({ title, html }));
});

// --- Pre-publish claim check ------------------------------------------------
// The same check the publish pipeline enforces, exposed for the editor panel.
router.post('/claims/check', requireAuth, (req, res) => {
  let { title, html, sources, claimReview } = req.body || {};
  title = clip(title); html = clip(html);
  const parsedSources = parseSources(sources);
  const result = checkClaims({ title, html, sources: parsedSources, acknowledgement: claimReview || null });
  logClaimBlock({ where: 'claims-check', title, result, sourceCount: parsedSources.length });
  res.json(result);
});

// --- Stock photo picker (research build-now: stock images + auto alt text) ----
router.get('/stock/search', requireAuth, async (req, res) => {
  try {
    const q = String(req.query.q || '').trim();
    if (!q) return res.json({ provider: stock.provider().name, configured: stock.provider().configured, results: [] });
    const data = await stock.searchPhotos(q);
    res.json(data);
  } catch (err) {
    res.status(502).json({ error: 'stock_provider_error', message: err.message });
  }
});

// Rehost an image the body already points at. Several live heroes sit on other people's CDNs at
// full size - 1.3 MB of PNG for a chart that reads at 800px - and the only way to make them
// lighter used to be to download the file by hand and upload it again. This fetches the URL the
// page already uses, runs it through the same compression pipeline as an upload, and returns the
// variants that now live in the repo.
const REHOST_MAX_BYTES = Number(process.env.REHOST_MAX_BYTES || 15 * 1024 * 1024);
router.post('/images/rehost', requireAuth, async (req, res) => {
  const url = String((req.body && req.body.url) || '').trim();
  if (!/^https?:\/\//i.test(url)) return res.status(400).json({ error: 'bad_url', message: 'A rehost needs an http(s) URL.' });
  let buffer; let contentType = '';
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 20000);
    const r = await fetch(url, { redirect: 'follow', signal: controller.signal, headers: { accept: 'image/*,*/*;q=0.8' } });
    clearTimeout(timer);
    if (r.status !== 200) return res.status(502).json({ error: 'source_unreachable', message: `The source image returned HTTP ${r.status}, so nothing was fetched.` });
    contentType = String(r.headers.get('content-type') || '');
    const len = Number(r.headers.get('content-length') || 0);
    if (len && len > REHOST_MAX_BYTES) return res.status(413).json({ error: 'source_too_large', message: `The source image is ${Math.round(len / 1024)} KB, over the ${Math.round(REHOST_MAX_BYTES / 1024)} KB cap.` });
    buffer = Buffer.from(await r.arrayBuffer());
  } catch (err) {
    return res.status(502).json({ error: 'source_fetch_failed', message: `Could not fetch the source image: ${err.message}` });
  }
  if (!buffer || buffer.length > REHOST_MAX_BYTES) return res.status(413).json({ error: 'source_too_large', message: 'The source image is larger than the cap.' });
  if (!/^image\//i.test(contentType)) return res.status(400).json({ error: 'not_an_image', message: `That URL served ${contentType || 'no content type'}, not an image.` });
  try {
    const name = url.split('/').pop().split('?')[0] || 'image';
    const result = await processImage({ buffer, originalName: name, alt: String((req.body && req.body.alt) || ''), userId: req.user.id });
    return res.status(201).json({ source: url, bytesIn: buffer.length, variants: result.variants, html: result.html });
  } catch (err) {
    return res.status(500).json({ error: 'rehost_failed', message: err.message });
  }
});

// Insert the chosen photo: download (or generate, in demo mode) and run it through
// the same compression pipeline as manual uploads, with the auto alt text applied.
router.post('/stock/insert', requireAuth, async (req, res) => {
  try {
    const { photo, alt } = req.body || {};
    if (!photo || !photo.provider) return res.status(400).json({ error: 'photo result required' });
    const fetched = await stock.fetchPhoto(photo);
    const finalAlt = String(alt || fetched.alt || '');
    const result = await processImage({ buffer: fetched.buffer, originalName: fetched.originalName, alt: finalAlt, userId: req.user.id });
    db.prepare('INSERT INTO images (id, user_id, original_name, mime_in, bytes_in, alt, variants_json) VALUES (?, ?, ?, ?, ?, ?, ?)')
      .run(result.id, req.user.id, fetched.originalName, 'image/stock', result.bytesIn, finalAlt, JSON.stringify(result.variants));
    res.status(201).json({ id: result.id, alt: finalAlt, credit: fetched.credit || '', bytesIn: result.bytesIn, variants: result.variants, html: result.html });
  } catch (err) {
    res.status(500).json({ error: 'stock_insert_error', message: err.message });
  }
});

// --- Image pipeline ----------------------------------------------------
// A free Blob allowance is a ceiling, not a suggestion: once it is reached the store pauses and
// every image on every page stops loading. So the app refuses new uploads well short of it, with a
// message a person can act on, rather than uploading until the whole blog loses its pictures.
const IMAGE_BUDGET_BYTES = Number(process.env.IMAGE_BUDGET_BYTES || 300 * 1024 * 1024);
function storedImageBytes(userId) {
  const rows = db.prepare('SELECT bytes_in, variants_json FROM images WHERE user_id = ?').all(String(userId));
  let total = 0;
  for (const row of rows) {
    total += Number(row.bytes_in) || 0;
    try {
      for (const v of JSON.parse(row.variants_json || '[]')) total += Number(v.bytes) || 0;
    } catch (err) { /* an unreadable row still counts its original */ }
  }
  return total;
}

router.post('/images', requireAuth, upload.single('image'), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: 'image file required' });
    if (!/^image\//.test(req.file.mimetype)) return res.status(400).json({ error: 'not an image' });
    if (config.imageStorage === 'blob') {
      const used = storedImageBytes(req.user.id);
      if (used + req.file.size > IMAGE_BUDGET_BYTES) {
        const mb = (n) => `${(n / 1048576).toFixed(0)} MB`;
        return res.status(507).json({
          error: 'image_budget_reached',
          message: `Image storage is at ${mb(used)} of a ${mb(IMAGE_BUDGET_BYTES)} ceiling. The free allowance is a hard stop, not a bill, so the app refuses new images rather than uploading into a paused store. Delete an old image or raise IMAGE_BUDGET_BYTES.`,
          usedBytes: used,
          budgetBytes: IMAGE_BUDGET_BYTES,
        });
      }
    }
    const filenameAlt = path.basename(req.file.originalname || 'image', path.extname(req.file.originalname || '')).replace(/[-_]+/g, ' ').trim() || 'image';
    const alt = String((req.body && req.body.alt) || '').trim() || filenameAlt;
    const result = await processImage({ buffer: req.file.buffer, originalName: req.file.originalname, alt, userId: req.user.id });
    db.prepare('INSERT INTO images (id, user_id, original_name, mime_in, bytes_in, alt, variants_json) VALUES (?, ?, ?, ?, ?, ?, ?)')
      .run(result.id, req.user.id, req.file.originalname, req.file.mimetype, result.bytesIn, alt, JSON.stringify(result.variants));
    res.status(201).json({ id: result.id, alt, bytesIn: result.bytesIn, variants: result.variants, html: result.html });
  } catch (err) {
    res.status(500).json({ error: 'image_pipeline_error', message: err.message });
  }
});

// --- Publish / draft / schedule ---------------------------------------
// mode: 'publish' (now) | 'draft' (Blogger draft) | 'schedule' (future timestamp)
// Core publish flow, shared by the single-post route and batch publish.
// Throws on failure; the caller maps errors to HTTP.
// Crawl paths: every new post gets a "Related reading" block pointing at two or
// three earlier posts in its own lane (Blogger label) or, failing that, on the
// same topic, so Google has somewhere to go from a brand new URL. A health story
// must not end up linking to AI stories just because they were the newest posts:
// when nothing in-lane exists the block becomes "More from the blog", names the
// lane that came up empty and says the links are from other topics. Skips posts
// that already carry the block.
function escapeHtml(value) {
  return String(value == null ? '' : value)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function parsePostLabels(value) {
  if (Array.isArray(value)) return value;
  if (typeof value !== 'string' || !value.trim()) return [];
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed : [];
  } catch { return []; }
}

// The link from a post back to its lane hub. The hub page has to exist before the
// post is composed, so its URL comes from the pages list; when it does not exist yet
// the publish flow creates it afterwards and writes the line onto the post then (see
// finalizePost), which keeps a first-ever publish from shipping a guessed URL.
async function withLaneHub(user, post, html, labels, saveTokens) {
  const lane = hubs.laneForLabels(labels);
  if (!lane) return { html, info: { lane: null, status: 'no_lane' } };
  try {
    const pages = await provider.listPages(user, post.blogId, saveTokens);
    const page = (pages.items || []).find((pg) => {
      const match = hubs.laneForPageTitle(pg.title);
      return match && match.key === lane.key;
    });
    if (!page || !page.url) {
      return { html, info: { lane: lane.key, pageTitle: lane.pageTitle, url: null, status: page ? 'page_without_url' : 'page_missing' } };
    }
    const linked = hubs.withHubLine(html, lane, page.url);
    return {
      html: linked.html,
      info: { lane: lane.key, pageTitle: lane.pageTitle, url: page.url, status: linked.added ? 'linked' : 'already_linked' },
    };
  } catch (err) {
    return { html, info: { lane: lane.key, pageTitle: lane.pageTitle, url: null, status: 'error', error: err.message } };
  }
}

async function withRelatedLinks(user, post, saveTokens) {
  const html = String(post.html || '');
  const labels = parsePostLabels(post.labels);
  const dbg = { htmlLen: html.length, blogId: post.blogId, publishedUrl: post.publishedUrl || null, labels };
  // Only the block we inject counts, not the words appearing in a sentence. A post
  // that already carries the related block still gets its hub line, so posts written
  // before the hubs existed pick one up on their next publish.
  if (!html || hasRelatedBlock(html)) {
    const hub = await withLaneHub(user, post, html, labels, saveTokens);
    return { html: hub.html, added: [], lane: null, hub: hub.info, dbg: { ...dbg, skip: 'html' } };
  }
  try {
    const list = await provider.listPosts(user, post.blogId, saveTokens);
    dbg.items = (list && list.items ? list.items.length : -1);
    const earlier = (list.items || [])
      .filter((p) => p.url && p.url !== post.publishedUrl)
      .map((p) => ({ title: p.title || '', url: p.url, labels: p.labels || [], published: p.published || '' }));
    dbg.earlier = earlier.length;
    const picked = pickRelatedPosts({ html, posts: earlier, labels });
    dbg.lane = picked.lane;
    dbg.inLane = picked.inLaneCount;
    dbg.picks = picked.picks.map((p) => p.url);
    let nextHtml = html;
    if (picked.picks.length) nextHtml = `${html}\n${relatedBlock(picked)}`;
    const hub = await withLaneHub(user, post, nextHtml, labels, saveTokens);
    return {
      html: hub.html,
      added: picked.picks.map((p) => p.url),
      lane: picked.picks.length ? picked.lane : null,
      hub: hub.info,
      dbg: { ...dbg, ...(picked.picks.length ? {} : { skip: 'no-picks' }) },
    };
  } catch (err) {
    return { html, added: [], lane: null, hub: null, error: err.message, dbg };
  }
}

// Every publish attempt goes through here and is written to the durable publish
// ledger, including the ones that fail. A ledger problem must never break a
// publish, so the record call is best effort and reports its own errors.
// Rebuild every declared lane hub from the live post list. A hub is a Blogger static
// page: found by title, created the first time, rewritten on every publish in that lane
// so the newest story is on it and its dateModified moves. Best effort - a hub problem
// is reported in the publish response, never fatal.
async function syncLaneHubs(user, blogId, saveTokens, { blogUrl = '', blogName = '', extraPost = null } = {}) {
  const results = [];
  let posts = [];
  let existingPages = [];
  try {
    const list = await provider.listPosts(user, blogId, saveTokens);
    posts = (list.items || []).filter((p) => p.url);
    // The post being published may not be in the list yet: Blogger's post list can
    // lag a few seconds behind the insert, and the hub then goes out one story short
    // until the next publish in the lane. Merge it in explicitly.
    if (extraPost && extraPost.url && !posts.some((p) => p.url === extraPost.url)) {
      posts = [extraPost, ...posts];
    }
    const pages = await provider.listPages(user, blogId, saveTokens);
    existingPages = pages.items || [];
  } catch (err) {
    return [{ status: 'error', error: err.message }];
  }
  for (const lane of hubs.LANES) {
    const lanePosts = hubs.pickLanePosts(posts, lane);
    if (!lanePosts.length) {
      results.push({ lane: lane.key, pageTitle: lane.pageTitle, status: 'empty', posts: 0 });
      continue;
    }
    const payload = hubs.hubPagePayload({ lane, posts: lanePosts, blogUrl, blogName, updatedAt: new Date().toISOString() });
    const existing = existingPages.find((pg) => {
      const match = hubs.laneForPageTitle(pg.title);
      return match && match.key === lane.key;
    });
    try {
      if (existing && existing.id) {
        const updated = await provider.updatePage(user, blogId, existing.id, payload, saveTokens);
        results.push({
          lane: lane.key, pageTitle: lane.pageTitle, status: 'updated', pageId: existing.id,
          url: (updated && updated.url) || existing.url || null, posts: lanePosts.length,
        });
      } else {
        const created = await provider.insertPage(user, blogId, payload, saveTokens);
        results.push({
          lane: lane.key, pageTitle: lane.pageTitle, status: 'created',
          pageId: (created && created.id) || null, url: (created && created.url) || null, posts: lanePosts.length,
        });
      }
    } catch (err) {
      results.push({ lane: lane.key, pageTitle: lane.pageTitle, status: 'error', error: err.message, posts: lanePosts.length });
    }
  }
  return results;
}

// The breadcrumb can only be written once Blogger has given the post its URL, so it
// is added here rather than in composePostPayload. Without this, a first publish
// shipped a BreadcrumbList whose post entry pointed at the blog root. The hub link
// rides the same PATCH: it is needed here only when the hub page did not exist yet
// when the post was composed (a lane's very first publish).
async function finalizePost(user, post, result, saveTokens, { lane = null, hubUrl = null } = {}) {
  const out = { breadcrumb: false, hubLine: false };
  try {
    const url = result && result.url;
    if (!url || !/\/\d{4}\/\d{2}\//.test(url) || !result.id) return out;
    let content = String(result.content || '');
    const blog = db.prepare('SELECT name, url FROM blogs WHERE id = ? AND user_id = ?').get(post.blogId, user.id);
    const stripped = content.replace(/<script type="application\/ld\+json">[\s\S]*?BreadcrumbList[\s\S]*?<\/script>/i, '');
    if (!/BreadcrumbList/.test(stripped)) {
      const crumbs = buildBreadcrumbSchema({
        // The blog row is a nicety: on a serverless host this SQLite file is
        // per-instance, so a missing row must not decide the markup.
        blogName: (blog && blog.name) || (result.blog && result.blog.name) || '',
        blogUrl: (blog && blog.url) || (result.blog && result.blog.url) || '',
        title: result.title || post.title,
        canonicalUrl: url,
      });
      if (!crumbs) return out;
      content = `<script type="application/ld+json">${JSON.stringify(crumbs)}</script>` + content;
      out.breadcrumb = true;
    }
    if (lane && hubUrl) {
      const linked = hubs.withHubLine(content, lane, hubUrl);
      if (linked.added) {
        content = linked.html;
        out.hubLine = true;
      }
    }
    if (!out.breadcrumb && !out.hubLine) return out;

    await provider.updatePost(user, post.blogId, result.id, {
      id: result.id, title: result.title || post.title, content,
    }, () => saveTokens(user.id));
    return out;
  } catch (err) {
    console.error('[finalize] could not update the published post:', err.message);
    return out;
  }
}


// A second post with the title of one that is already live is almost always an accident - a
// draft written blind, a retry that thought it failed, a piece copied forward. One duplicate
// reached main on 17 December that way. Titles are compared with case and punctuation removed,
// so "GPU Kill Switch: Lutnick..." and "gpu kill switch - lutnick..." are the same piece.
// A near match is a warning, not a refusal: a follow-up piece legitimately shares most of its
// words with the piece it follows. The refusal can be overridden by name, because a re-post
// after a correction is a real thing and must not be blocked by its own history.
function normalizeTitle(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/[\u2018\u2019\u201c\u201d]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function titleSimilarity(a, b) {
  const wa = new Set(normalizeTitle(a).split(' ').filter((w) => w.length > 2));
  const wb = new Set(normalizeTitle(b).split(' ').filter((w) => w.length > 2));
  if (!wa.size || !wb.size) return 0;
  let shared = 0;
  for (const w of wa) if (wb.has(w)) shared += 1;
  return shared / Math.min(wa.size, wb.size);
}

// A duplicate only matters when the earlier piece actually went to a real blog: a dry run or
// the fake provider leaves nothing in front of a reader, so it is reported rather than refused.
function isRealPublish(row) {
  return Boolean(row) && !row.testPayload && !row.withdrawn
    && ['published', 'scheduled'].includes(String(row.status || ''))
    && row.dryRun !== true
    && Boolean(row.provider) && String(row.provider) !== 'fake';
}

async function findDuplicateTitle({ userId, title, bloggerPostId = null }) {
  const target = normalizeTitle(title);
  if (!target) return { exact: [], near: [], dryRun: [] };
  let rows = [];
  try {
    rows = await ledger.listPublishes({ userId, limit: 2000 });
  } catch (err) {
    console.warn(`[duplicate-title] could not read the ledger: ${err.message}`);
    return { exact: [], near: [], dryRun: [] };
  }
  const exact = [];
  const dryRun = [];
  const near = [];
  for (const row of rows || []) {
    if (!row || !row.title) continue;
    if (row.testPayload || row.withdrawn) continue;
    if (bloggerPostId && String(row.bloggerPostId || '') === String(bloggerPostId)) continue;
    if (!['published', 'scheduled'].includes(String(row.status || ''))) continue;
    if (normalizeTitle(row.title) === target) {
      const hit = { id: row.id, title: row.title, url: row.url || null, status: row.status, publishedAt: row.publishedAt || null };
      if (isRealPublish(row)) exact.push(hit); else dryRun.push(hit);
      continue;
    }
    const score = titleSimilarity(title, row.title);
    if (score >= 0.8) near.push({ title: row.title, url: row.url || null, score: Number(score.toFixed(2)) });
  }
  near.sort((a, b) => b.score - a.score);
  return { exact, near: near.slice(0, 3), dryRun };
}

async function performPublish(user, post, mode, scheduledAt, opts = {}) {
  // The route may pass the sources and an acknowledgement directly (publish-now
  // has no stored draft); otherwise they come from the draft record.
  if (opts.sources !== undefined) post = { ...post, sources: opts.sources };
  if (opts.claimReview !== undefined) post = { ...post, claimReview: opts.claimReview };
  const startedAt = new Date().toISOString();
  // `test` marks a payload that exists to prove the pipeline works. The ledger keeps
  // the row and leaves it out of every count (server/ledger isTestPayload).
  const base = {
    userId: user.id, blogId: String(post.blogId), postId: post.id || null, mode, startedAt, test: opts.test === true,
    // Kept with the page so a later edit is checked against the same evidence.
    sourcesJson: JSON.stringify(Array.isArray(post.sources) ? post.sources : []),
  };
  // The duplicate check runs before the ledger row and before anything is sent, so a refused
  // publish leaves no trace of a failure that never happened. It only applies to a piece that
  // will be a new post: an in-place update of the same page is not a duplicate of itself. The
  // override lets a deliberate re-post through, and still reports what it matched.
  let duplicate = { exact: [], near: [], dryRun: [] };
  if (mode === 'publish' && opts.test !== true && !post.bloggerPostId) {
    duplicate = await findDuplicateTitle({ userId: user.id, title: post.title, bloggerPostId: post.bloggerPostId });
    if (duplicate.exact.length && !opts.allowDuplicateTitle) {
      const hit = duplicate.exact[0];
      const err = new Error(`A post with this title is already live: "${hit.title}"${hit.url ? ` (${hit.url})` : ''}. If this is a deliberate re-post, say so with allowDuplicateTitle.`);
      err.code = 'duplicate_title';
      err.status = 409;
      err.check = { duplicateTitle: duplicate };
      throw err;
    }
  }
  const duplicateWarning = [
    // Named explicitly when the override was used: the piece went out, and the page it shares a
    // title with is still the thing a reader may find first.
    ...(opts.allowDuplicateTitle ? duplicate.exact.map((r) => ({ ...r, score: 1, note: 'a live post already carries this title; the re-post was allowed by name' })) : []),
    ...duplicate.near,
    ...duplicate.dryRun.map((r) => ({ ...r, score: 1, note: 'the earlier publish of this title was a dry run, so nothing is live under it' })),
  ];
  // The attempt is written before anything is sent, so a request that dies mid-publish leaves a
  // row saying it started - which blog, which slot, when - instead of leaving nothing. The row
  // is finished by the outcome below; one that still reads 'attempted' is a publish that did not
  // finish. It is written after the duplicate check so a refused publish still leaves no trace,
  // and a ledger failure here never stops the publish.
  try {
    const attempt = await ledger.startAttempt({
      userId: user.id,
      blogId: String(post.blogId),
      postId: post.id || null,
      post,
      mode,
      provider: config.effectiveProvider,
      startedAt,
    });
    if (attempt && attempt.id) base.id = attempt.id;
  } catch (err) {
    console.warn(`[publish] the attempt row could not be written: ${err.message}`);
  }
  try {
    const out = await runPublish(user, post, mode, scheduledAt, opts);
    // A re-publish of a page that was already on the blog is a revision of that page, not a
    // second publish: the ledger keeps one row per page and counts its revisions.
    if (out.updatedInPlace && post.bloggerPostId) {
      let row = null; let error = null;
      try {
        row = await ledger.recordRevision({
          userId: user.id,
          post,
          bloggerPostId: post.bloggerPostId,
          url: out.result && out.result.url,
          sources: Array.isArray(post.sources) ? post.sources : [],
          revision: {
            at: new Date().toISOString(),
            by: user.email || String(user.id),
            titleChanged: false,
            bodyChanged: true,
            labelsChanged: false,
            publishedAtChanged: false,
            bodyHash: out.bodyHash || null,
            seoScore: out.seo && typeof out.seo.score === 'number' ? out.seo.score : null,
            claims: { blocking: Boolean(out.claims && out.claims.blocking), blockingCount: (out.claims && out.claims.blockingCount) || 0 },
            note: 'Re-published through Publish now, which updates the existing post in place.',
            dryRun: false,
          },
          seoScore: out.seo && typeof out.seo.score === 'number' ? out.seo.score : null,
          verification: out.verification || null,
        });
      } catch (err) {
        error = err.message;
        console.warn(`[publish] the revision could not be written to the ledger: ${err.message}`);
      }
      return {
        ...out,
        publishLogId: row ? row.id : null,
        ledger: { recorded: Boolean(row), error, revisionCount: row ? row.revisionCount : null },
      };
    }

    const recorded = await recordSafely({
      ...base,
      verification: out.verification || null,
      status: out.status,
      dryRun: Boolean(out.dryRun),
      provider: config.effectiveProvider,
      post,
      result: out.result,
      analysis: out.seo,
      indexing: out.indexing,
      sitemap: out.sitemap,
      relatedLinks: out.relatedLinks,
      imageSource: out.imageSource || null,
      scheduledAt: scheduledAt ? new Date(scheduledAt).toISOString() : null,
      publishedAt: out.status === 'published' ? startedAt : null,
    });
    return {
      ...out,
      // A near match is reported, never refused: a follow-up piece shares words with the piece
      // it follows, and only the author knows which it is.
      duplicateTitleWarning: duplicateWarning.length ? duplicateWarning : null,
      publishLogId: recorded.row ? recorded.row.id : null,
      // The publish itself succeeded; say plainly when its ledger row did not.
      ledger: { recorded: Boolean(recorded.row), error: recorded.error },
    };
  } catch (err) {
    const recorded = await recordSafely({ ...base, status: 'failed', dryRun: false, provider: config.effectiveProvider, post, error: err.message });
    err.ledger = { recorded: Boolean(recorded.row), error: recorded.error };
    throw err;
  }
}

// A ledger write must never break a publish - the post is already live on Blogger by
// the time we record it. It must also never disappear quietly: every failure is kept
// here and surfaced in the publish response and in the ledger panel, because a ledger
// that is silently missing rows is worse than one that says it is broken.
const ledgerHealth = { ok: true, lastError: null, lastErrorAt: null, failures: 0 };

function noteLedgerFailure(err) {
  const message = String((err && err.message) || err || 'unknown error').slice(0, 300);
  ledgerHealth.ok = false;
  ledgerHealth.lastError = message;
  ledgerHealth.lastErrorAt = new Date().toISOString();
  ledgerHealth.failures += 1;
  console.error('[ledger] could not record publish:', message);
}

function noteLedgerSuccess() {
  ledgerHealth.ok = true;
  ledgerHealth.lastError = null;
  ledgerHealth.lastErrorAt = null;
}

// Returns { row, error }: exactly one of the two is set.
async function recordSafely(entry) {
  try {
    const row = await ledger.recordPublish(entry);
    noteLedgerSuccess();
    return { row: row || null, error: null };
  } catch (err) {
    noteLedgerFailure(err);
    return { row: null, error: ledgerHealth.lastError };
  }
}

// The gate's verdict, applied. Split out so both branches are testable without a blog.
function assertPublishGate(gate, { blocks = false } = {}) {
  if (!gate || gate.ok) return [];
  const failures = gate.failures || [];
  if (!blocks) return failures;
  const named = failures.map((f) => `${f.rule}: ${f.message}`).join(' ');
  const err = new Error(`This post is held by the publish gate: ${named || 'a rule failed without naming itself, which is a bug in the gate - check the deploy.'}`);
  err.code = 'publish_gate_blocked';
  err.status = 409;
  err.check = gate;
  throw err;
}

// Fetch, resize and store an image the body already points at. server/images/remote.js
// can only plan responsive sources on hosts that publish fixed thumbnail widths, so every
// other hero shipped as one fixed-size file; this is the verb that closes that gap, using
// the same compression pipeline and the same store as an editor upload.
function rehostForPublish(user) {
  return async (url, { alt = '', hero = false } = {}) => {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 20000);
      const r = await fetch(url, { redirect: 'follow', signal: controller.signal, headers: { accept: 'image/*,*/*;q=0.8' } });
      clearTimeout(timer);
      if (r.status !== 200) return null;
      const type = String(r.headers.get('content-type') || '');
      if (!/^image\//i.test(type)) return null;
      const buffer = Buffer.from(await r.arrayBuffer());
      if (!buffer.length || buffer.length > REHOST_MAX_BYTES) return null;
      const name = url.split('/').pop().split('?')[0] || 'image';
      const result = await processImage({ buffer, originalName: name, alt, userId: user.id, hero });
      return { html: result.html, variants: result.variants };
    } catch (err) {
      // A hero that cannot be rehosted is left exactly as it is; the publish still runs.
      console.warn(`[images] rehost skipped for ${url}: ${err.message}`);
      return null;
    }
  };
}

async function runPublish(user, post, mode, scheduledAt, opts = {}) {
  // Pre-publish claim check. Runs on everything that becomes public; a draft is
  // only reported on, so the writer can still save work in progress. Sources come
  // from the draft record, which lives in object storage.
  const claimSources = Array.isArray(post.sources) ? post.sources : [];
  const claims = checkClaims({
    title: post.title, html: post.html, sources: claimSources, acknowledgement: post.claimReview || null,
  });
  logClaimBlock({ where: mode === 'draft' ? 'publish-draft' : 'publish', title: post.title, result: claims, sourceCount: claimSources.length });
  if (mode !== 'draft' && claims.blocking) {
    const err = new Error(`Publishing blocked: ${claims.blockingCount} claim(s) failed the pre-publish check.`);
    err.code = 'claims_blocked';
    err.status = 409;
    err.check = claims;
    throw err;
  }
  const related = mode === 'publish' ? await withRelatedLinks(user, post, () => saveTokens(user.id)) : { html: post.html, added: [], lane: null };
  if (related.added.length) post = { ...post, html: related.html };
  // Right-size every remote photo before the payload is composed. Blogger's API has
  // no image upload, so a hotlinked photo keeps its own host; this is where a 960px
  // JPEG that fills a 293px phone slot becomes a phone-sized WebP with a desktop
  // source behind it.
  const optimized = await optimizeHtmlImages(post.html, { rehost: config.rehostImages ? rehostForPublish(user) : null });
  if (optimized.images.length) post = { ...post, html: optimized.html };
  // Blogger turns the FIRST image of the body into og:image and the featured image,
  // and its proxy will not upscale, so a 960px hero ships a 960x630 card. Raise the
  // hero to a 1200px source and carry the outcome into the publish result either way.
  const social = await ensureSocialImage(post.html);
  if (social.html !== post.html) post = { ...post, html: social.html };
  if (!social.report.ok) {
    console.warn(`[social] og:image will be under 1200px: ${social.report.reasons.join(', ')} (${social.report.src || 'no image'})`);
  }

  const analysis = analyzePost({
    title: post.title, html: post.html, metaDescription: post.metaDescription,
    focusKeyword: post.focusKeyword, siteUrl: blogUrlFor(user.id, post.blogId),
  });

  // The lane's two halves have to link to each other or neither compounds: a news
  // post owes the guide that explains its subject a link, and a guide owes the news
  // posts that illustrate it one. Recorded on every publish, pass or warn, so the
  // gap is visible in the publish record instead of living in someone's memory.
  const laneLink = laneLinks.audit({
    title: post.title,
    labels: post.labels,
    html: post.html,
  });
  analysis.checks.push({
    id: 'lane-internal-link',
    label: 'News-to-guide link',
    status: laneLink.status === 'pass' ? 'pass' : 'warn',
    detail: laneLink.detail,
  });
  analysis.laneLink = { status: laneLink.status, kind: laneLink.kind, guide: laneLink.guide ? laneLink.guide.url : null, detail: laneLink.detail };

  // The publication's name, for the byline and the Article schema. The instance's blogs
  // table is per instance on a serverless host, so when it has no row the blog's own name
  // comes from Blogger rather than leaving the post without a byline.
  let blogName = (db.prepare('SELECT name FROM blogs WHERE id = ? AND user_id = ?').get(post.blogId, user.id) || {}).name || '';
  if (!blogName) {
    try {
      const list = await provider.listBlogs(user, saveTokens(user.id));
      const match = ((list && list.items) || []).find((b) => String(b.id) === String(post.blogId));
      blogName = (match && match.name) || '';
    } catch (err) {
      console.warn('[byline] could not read the blog name:', err.message);
    }
  }
  // The byline names the publication and links to its author page, which is the page that
  // says what that author is. The blog URL comes from the same row the canonical is built
  // from, so a byline link and a canonical can never point at different blogs.
  const blogUrl = blogUrlFor(user.id, post.blogId);
  const bylined = withByline(post.html, blogName, { authorUrl: authorPageUrl(blogUrl) });
  if (bylined.changed) post = { ...post, html: bylined.html };
  else if (bylined.reason === 'no publication name') console.warn('[byline] no publication name for blog ' + post.blogId + ', so the post ships without a byline');
  else if (bylined.upgraded) console.log('[byline] linked the existing byline on blog ' + post.blogId);

  const { payload, canonicalUrl, measured: readerInstrumented } = composePostPayload({
    blogId: post.blogId,
    blogUrl,
    title: post.title,
    html: post.html,
    metaDescription: post.metaDescription,
    labels: JSON.parse(post.labels || '[]'),
    authorName: user.name,
    blogName,
    canonicalUrl: post.publishedUrl,
    isDraft: mode === 'draft',
    scheduledAtIso: mode === 'schedule' ? new Date(scheduledAt).toISOString() : undefined,
    measureEndpoint: config.measure.enabled ? config.measure.endpoint : null,
  });

  // The publish gate. Every rule the desk wrote down is checked here, against the body
  // Blogger is about to be given, and a failure stops the publish with the rule named.
  const resolvedImageSource = resolveImageSource({
    requested: opts.imageSource || null,
    stored: post.imageSource || null,
    html: post.html,
  });
  const gate = runPublishGate({
    title: post.title,
    html: post.html,
    content: payload.content,
    imageSource: resolvedImageSource,
    stockReason: opts.stockReason || (opts.allowStockImage ? 'the caller declared the image choice deliberate' : ''),
    description: post.metaDescription,
    measurementOn: config.measure.enabled,
  });
  // An image that does not load is the same class of failure as a missing credit: the page
  // looks finished and is not. The URLs are fetched here, against the body Blogger is about to
  // receive, because the composed payload is where the final srcset lives.
  // Only with the real provider: the fake one never reaches a reader, and a test that cannot
  // reach the network must not fail on a fixture URL.
  if (mode !== 'draft' && provider.isGoogle()) {
    const reach = await checkImagesReachable(payload.content || post.html);
    if (reach.failures.length) {
      gate.failures.push(...reach.failures);
      gate.ok = false;
    }
  }
  // A publish that will reach a real blog is gated: nothing reader-facing goes out with a
  // failed rule. With the fake provider nothing reaches a reader, so the same failures come
  // back as warnings instead of stopping the call.
  const gateWarnings = assertPublishGate(gate, { blocks: provider.isGoogle() && config.livePublishingEnabled });

  // Safety gate: with the real provider, only actually call Blogger when PUBLISH_MODE=live.
  // A caller can also ask for a dry run of its own (`opts.dryRun`), which is what a desk uses to
  // find out whether the gate would pass. It builds the payload and runs every rule, and sends
  // nothing - a "dry run" that writes is worse than no dry run, because it is trusted.
  const dryRun = (provider.isGoogle() && !config.livePublishingEnabled) || opts.dryRun === true;

  let result;
  if (dryRun) {
    result = {
      dryRun: true,
      reason: opts.dryRun === true
        ? 'A dry run was requested: payload built and every gate rule run, nothing sent to Blogger.'
        : 'PUBLISH_MODE is not "live" - payload built and validated, nothing sent to Blogger.',
      payload,
      gate: { ok: gate.ok, failures: gate.failures },
    };
  } else if (mode === 'schedule') {
    // Blogger's documented scheduling path: insert as draft, then publish that
    // draft with publishDate in the future (posts.publish?publishDate=...).
    const scheduledIso = new Date(scheduledAt).toISOString();
    const draft = await provider.insertPost(user, post.blogId, { ...payload, isDraft: true }, saveTokens(user.id));
    result = await provider.publishPost(user, post.blogId, draft.id, scheduledIso, saveTokens(user.id));
  } else if (mode === 'draft' && post.bloggerPostId) {
    // "Save draft" is not a publish, and it is not an edit of the blog either. A piece that
    // is already on the blog - live, or held there as a draft - is saved here and the blog
    // is left exactly as it is. Before this, saving a draft of a live page PATCHed the live
    // page, so a button that says "save" was rewriting what readers see.
    result = { id: String(post.bloggerPostId), url: post.publishedUrl || null, savedLocally: true };
  } else if (post.bloggerPostId) {
    // This piece is already on the blog. Publishing it again has to mean updating that
    // post: inserting would put a second copy of the piece live, which is exactly how one
    // morning produced two.
    // The publish date stays too: a write that omits it makes Blogger stamp the post with
    // the time of the write, and a live page that re-dates on every touch tells Google it is
    // new every time. Read what the post carries and send it back.
    let before = null;
    let gone = false;
    try {
      before = await provider.getPost(user, post.blogId, post.bloggerPostId, saveTokens(user.id));
    } catch (err) {
      // "Not found" is not a failed read, it is an answer: the record points at a post the blog
      // no longer has. A piece can never be published through a dead id, so this is the one case
      // where the publish becomes an insert.
      gone = /not found|notFound|404/i.test(err.message || '');
      if (!gone) console.warn(`[publish] could not read the post before re-publishing it: ${err.message}`);
      else console.warn(`[publish] post ${post.bloggerPostId} is not on the blog any more, so this publish inserts a new post: ${err.message}`);
    }
    if (gone) {
      if (post.id) { try { await drafts.update(user.id, post.id, { bloggerPostId: null, publishedUrl: null }); } catch (e) { /* the write below still stands */ } }
      result = await provider.insertPost(user, post.blogId, payload, saveTokens(user.id));
      result = { ...(result || {}), replacedMissingPostId: String(post.bloggerPostId) };
    }
    if (!gone && !payload.published && before && before.published) payload.published = new Date(before.published).toISOString();
    const stateBefore = gone ? 'unknown' : bloggerPostState(before);
    if (!gone) try {
      result = await provider.updatePost(user, post.blogId, post.bloggerPostId, payload, saveTokens(user.id));
      result = { ...(result || {}), id: post.bloggerPostId, updatedInPlace: true };
    } catch (err) {
      // The record points at a post the blog no longer has - deleted in Blogger by hand, or a
      // draft someone cleared. Updating it can only fail forever, and a piece that cannot be
      // published because of a dead id is a piece the desk loses. The id is dropped and the
      // publish becomes an insert, which is what the caller asked for in the first place.
      if (!/not found|notFound|404/i.test(err.message || '')) throw err;
      console.warn(`[publish] post ${post.bloggerPostId} is not on the blog any more, so this publish inserts a new post: ${err.message}`);
      const stale = post.bloggerPostId;
      if (post.id) { try { await drafts.update(user.id, post.id, { bloggerPostId: null, publishedUrl: null }); } catch (e) { /* the write below still stands */ } }
      result = await provider.insertPost(user, post.blogId, payload, saveTokens(user.id));
      result = { ...(result || {}), replacedMissingPostId: String(stale) };
    }
    // A PATCH updates a post; it does not publish one. When Blogger holds the piece as a
    // draft, the write above leaves it a draft, and the only write that turns it into a page
    // is posts.publish. On 21 December a piece that had been saved as a draft was published
    // four times and stayed a draft every time, because every one of those attempts was a
    // PATCH. The record said published; the blog had nothing.
    if (stateBefore === 'draft' || stateBefore === 'scheduled') {
      result = await publishHeldDraft(user, post.blogId, result, saveTokens);
    }
  } else {
    result = await provider.insertPost(user, post.blogId, payload, saveTokens(user.id));
  }

  // A write to Blogger is not a publish. On 18 December a post was reported published and given a
  // ledger row while Blogger held it as a draft, waiting on a "Publish post?" confirmation - the
  // record said done and the feed showed nothing. So the post is read back and its status checked
  // before anything is marked: a draft means the publish has not happened.
  let liveCheck = null;
  let publishedFromDraft = Boolean(result && result.publishedFromDraft);
  if (!dryRun && mode === 'publish' && result && result.id) {
    try {
      let live = await provider.getPost(user, post.blogId, result.id, saveTokens(user.id));
      // A write that came back a draft is not a publish, and the fix is the write, not a
      // message about it: a post Blogger holds as a draft is published here, then read again.
      // The status field is read first and the URL second - Blogger's resource does carry
      // status on a write response (the 21 December one said DRAFT), and a draft's URL is the
      // blog's home page, which is the tell the 18 December publish was recorded on.
      if (bloggerPostState(live) === 'draft' || bloggerPostState(live) === 'scheduled') {
        result = await publishHeldDraft(user, post.blogId, result, saveTokens);
        publishedFromDraft = true;
        live = await provider.getPost(user, post.blogId, result.id, saveTokens(user.id));
      }
      if (live) {
        const url = String(live.url || '');
        const permalink = /\/\d{4}\/\d{2}\/[^/]+\.html/.test(url);
        const state = permalink ? 'LIVE' : (String(live.status || '').toUpperCase() === 'SCHEDULED' ? 'SCHEDULED' : (url ? 'DRAFT' : 'unknown'));
        liveCheck = { id: String(result.id), status: state, url: url || null, publishedFromDraft };
        if (state !== 'LIVE') {
          const err = new Error(state === 'SCHEDULED'
            ? 'Blogger holds this post as scheduled, not live. The publish has not happened.'
            : `Blogger holds this post as ${state || 'not live'}, not published. The publish has not happened - the post is on the blog as a draft and needs publishing there.`);
          err.code = 'not_live_after_publish';
          err.status = 502;
          err.live = liveCheck;
          throw err;
        }
        // The permalink Blogger actually serves, not the one the record expected: the record
        // held the blog's home page for a month-old publish.
        result = { ...(result || {}), url };
      } else {
        // Nothing to read back (the demo provider, or an instance that cannot see the post).
        // A check that cannot happen is not proof either way, and it must not read as one.
        liveCheck = { id: String(result.id), status: 'unverified', url: (result && result.url) || null };
      }
    } catch (err) {
      if (err.code === 'not_live_after_publish') throw err;
      // A read that fails is not proof either way. Say so rather than claiming a publish.
      console.warn(`[publish] could not read the post back to confirm it is live: ${err.message}`);
      liveCheck = { id: String(result.id), status: 'unverified', url: result.url || null, error: err.message };
    }
  }

  // A publish is not a publish because the button said so. Blogger can hold a write as a
  // draft, and it answers with the blog's home page as the url; the record then read
  // 'published' with the blog root as its URL, which is worse than a failure because it stops
  // anyone looking. So the outcome is decided from what came back, not from what was asked.
  // Decided from what came back, not from the mode the caller used: a caller asking for a
  // publish and getting a draft back must not have that recorded as a publish.
  const bloggerHeldAsDraft = !dryRun && mode !== 'draft' && heldAsDraft(result);
  // A draft save that never touched the blog leaves a live record live: "saved" is not a
  // reason to demote a page that is still published.
  const savedLocally = Boolean(result && result.savedLocally);
  const newStatus = dryRun ? 'live_dry_run'
    : mode === 'draft' ? (savedLocally && post.status === 'published' ? 'published' : 'draft')
      : mode === 'schedule' ? 'scheduled'
        : bloggerHeldAsDraft ? 'draft' : 'published';
  // /publish-now publishes a post that has no stored draft (post.id is null);
  // every stored draft gets its publish result written back to the store.
  // A store hiccup here must not read as a failed publish - the post is already
  // live on Blogger, and an error would invite the user to publish it twice.
  let draftSaveError = null;
  if (post.id) {
    const patch = {
      status: newStatus,
      scheduledAt: mode === 'schedule' ? new Date(scheduledAt).toISOString() : null,
      seoJson: JSON.stringify(analysis),
      // The credit the page actually went out with, resolved from the editor's field when there
      // was no separate imageSource record. Recorded here so the draft and the ledger agree.
      imageSource: resolvedImageSource,
      // The body that credit was resolved against. When the publish path rehosts a hero it
      // rewrites the img in the body it is about to send; recording the new URL in imageSource
      // while the stored body kept the old one leaves a pair the gate refuses on the next
      // attempt, naming image-source-mismatch. They are written together or not at all.
      ...(optimized.images.length ? { html: post.html } : {}),
      // Keep the check's findings with the draft so the editor can show them later.
      claimsJson: JSON.stringify(claims),
      lastPayloadJson: JSON.stringify({
        payload, canonicalUrl, result, social: social.report, relatedLinks: related.added, relatedLane: related.lane || null,
      }),
    };
    // Keep the ids already recorded when a re-publish returns no new ones.
    if (result.id) patch.bloggerPostId = result.id;
    // The URL the post is actually served at. A write that Blogger held as a draft came back
    // with the blog's home page as its url, and the record then claimed a publish at a page that
    // was never the post.
    // A draft is never given a URL. Blogger answers a draft insert with the blog's home page,
    // and that value on the record is what made the next publish take the "already on the
    // blog, update it" path and never publish anything.
    if (savedLocally) patch.publishedUrl = post.publishedUrl || null;
    else if (mode === 'draft') patch.publishedUrl = null;
    else if (liveCheck && liveCheck.url && liveCheck.status === 'LIVE') patch.publishedUrl = liveCheck.url;
    else if (bloggerHeldAsDraft) patch.publishedUrl = null;
    else if (result.url && !bloggerHeldAsDraft) patch.publishedUrl = result.url;
    try {
      await drafts.update(user.id, post.id, patch);
    } catch (err) {
      draftSaveError = err.message;
      console.warn(`[publish] post ${post.id} published but the draft record could not be updated: ${err.message}`);
    }
  }


  // On publish, do the two things Google actually supports for blog posts:
  // resubmit the sitemap (a discovery hint only - sitemaps never guarantee
  // crawling or indexing) and inspect the live URL to record Google's OBSERVED
  // index status. No indexing request is made: the Indexing API is restricted
  // to JobPosting and livestream BroadcastEvent pages. Tolerant: never fails
  // the publish itself.
  let indexing = null;
  let sitemap = null;
  let hub = null;
  let hubsSynced = [];
  let pagesSitemap = null;
  let breadcrumb = false;
  let hubLineAdded = false;
  let bingSubmission = null;
  const postUrl = result && result.url;
  if (postUrl && mode === 'publish') {
    const blog = db.prepare('SELECT name, url FROM blogs WHERE id = ? AND user_id = ?').get(post.blogId, user.id);
    const scRow = db.prepare('SELECT site_url FROM search_console WHERE blog_id = ? AND user_id = ?').get(post.blogId, user.id);
    const siteUrl = scRow ? scRow.site_url : (blog && blog.url ? blog.url.replace(/\/$/, '') + '/' : '');
    // Sitemap resubmission and index inspection are recorded separately: one can
    // fail without the other, and the ledger has to say which.
    const sitemapUrl = siteUrl ? `${siteUrl}sitemap.xml` : null;
    if (sitemapUrl) {
      try {
        const sent = await sc.submitSitemap(user, siteUrl, sitemapUrl, saveTokens(user.id));
        sitemap = { url: sitemapUrl, resubmittedAt: (sent && sent.lastSubmitted) || new Date().toISOString(), ok: true };
      } catch (err) {
        sitemap = { url: sitemapUrl, ok: false, error: err.message };
      }
    }
    if (siteUrl) {
      try {
        const insp = await sc.inspectUrl(user, siteUrl, postUrl, saveTokens(user.id));
        const st = ((insp.inspectionResult || {}).indexStatusResult || {});
        const inspectedAt = new Date().toISOString();
        db.prepare(`INSERT INTO indexing (url, blog_id, user_id, coverage_state, last_crawl_time, sitemap_hint_at, result_json, updated_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, datetime('now'))
          ON CONFLICT(url) DO UPDATE SET coverage_state=excluded.coverage_state, last_crawl_time=excluded.last_crawl_time,
            sitemap_hint_at=excluded.sitemap_hint_at, result_json=excluded.result_json, updated_at=excluded.updated_at`)
          .run(postUrl, post.blogId, user.id, st.coverageState || null, st.lastCrawlTime || null,
            (sitemap && sitemap.resubmittedAt) || null, JSON.stringify(insp));
        indexing = {
          url: postUrl, inspectedAt, coverageState: st.coverageState || 'unknown',
          verdict: st.verdict || null, lastCrawlTime: st.lastCrawlTime || null,
          sitemapHintAt: (sitemap && sitemap.resubmittedAt) || null,
        };
      } catch (err) {
        indexing = { url: postUrl, error: err.message };
      }
    }
    // One hub per blog: the lane hub below is the single maintained page (the
    // separate "All posts" page duplicated it and drifted out of date).
    // Topic hubs: rebuild the lane's page from the live post list, then make sure the
    // post itself links back to it. A page that did not exist when the post was
    // composed gets its link in this same PATCH as the breadcrumb.
    hubsSynced = await syncLaneHubs(user, post.blogId, saveTokens(user.id), {
      blogUrl: blogUrlFor(user.id, post.blogId), blogName: (blog && blog.name) || '',
      extraPost: {
        url: postUrl,
        title: (result && result.title) || post.title || '',
        labels: (() => { try { return parsePostLabels(post.labels); } catch (err) { return []; } })(),
        published: (result && result.published) || new Date().toISOString(),
        content: (result && result.content) || post.html || '',
      },
    });
    const laneHub = hubsSynced.find((h) => h.lane && related.hub && h.lane === related.hub.lane);
    const hubUrl = (related.hub && related.hub.url) || (laneHub && laneHub.url) || null;
    const lane = related.hub && related.hub.lane ? hubs.LANES.find((l) => l.key === related.hub.lane) || null : null;
    const finalized = await finalizePost(user, post, result, saveTokens, { lane, hubUrl });
    breadcrumb = finalized.breadcrumb;
    hubLineAdded = finalized.hubLine;
    // A page is not in sitemap.xml; Blogger lists pages separately. The hub page is
    // rebuilt on every publish in its lane, so its lastmod moves even when the page
    // itself was created days ago. Resubmitting only on creation left Search Console
    // reading the first version it ever fetched, which is why an update counts here
    // too. The pages sitemap is also the only place a hub is listed, so it has to be
    // declared in robots.txt as well - see docs/crawl-surface.md.
    const touchedHubs = hubsSynced.filter((h) => (h.status === 'created' || h.status === 'updated') && h.url);
    if (touchedHubs.length && siteUrl) {
      const pagesSitemapUrl = `${siteUrl}sitemap-pages.xml`;
      try {
        const sent = await sc.submitSitemap(user, siteUrl, pagesSitemapUrl, saveTokens(user.id));
        pagesSitemap = { url: pagesSitemapUrl, resubmittedAt: (sent && sent.lastSubmitted) || new Date().toISOString(), ok: true };
      } catch (err) {
        pagesSitemap = { url: pagesSitemapUrl, ok: false, error: err.message };
      }
      // Bing gets the new hub URL too, best effort, same as a new post.
      try {
        await bing.afterPublish({
          userId: user.id, blogId: post.blogId, blogUrl: blogUrlFor(user.id, post.blogId),
          url: touchedHubs[0].url, postUpdatedAt: new Date().toISOString(),
        });
      } catch (err) {
        console.warn('[hubs] bing submit for the new hub failed:', err.message);
      }
    }
  }

  // Bing is the one search engine that accepts a "this URL is new" call for a
  // Blogger post. Same tolerance as the Search Console step: a Bing problem is
  // reported, never fatal. Scheduled posts are picked up by the sweep later.
  if (postUrl && mode === 'publish') {
    // Drafts live in object storage, not SQLite, so the version marker comes from
    // the post record itself rather than a `posts` table that no longer exists.
    bingSubmission = await bing.afterPublish({
      userId: user.id,
      blogId: post.blogId,
      blogUrl: blogUrlFor(user.id, post.blogId),
      url: postUrl,
      postUpdatedAt: post.updatedAt || null,
    });
  }

  // Read the live page. A publish that returns 200 from Blogger is not yet a page a reader
  // can use, and this week the rendered page was wrong while the response looked perfect.
  let verification = null;
  if (postUrl && mode === 'publish' && !dryRun) {
    verification = await verifyRendered(postUrl, { title: post.title, focusKeyword: post.focusKeyword });
    if (!verification.ok) {
      const failed = (verification.checks || []).filter((c) => !c.ok).map((c) => `${c.name}: ${c.detail}`).join('; ');
      console.warn(`[verify] the live page did not verify: ${failed || verification.error}`);
      // Sent, but unreadable: that is an unproven publish, not a successful one. The
      // caller is told to look before publishing again, and a retry is safe now that a
      // re-publish of this draft updates the post instead of inserting a second copy.
      const unreadable = (verification.checks || []).some((c) => c.name === 'fetch' || (c.name === 'status' && !c.ok));
      // Only a publish that reached a real blog has something to prove. With the fake
      // provider the URL is a fixture and nothing is live, so the check stays advisory.
      if (unreadable && provider.isGoogle() && config.livePublishingEnabled) {
        const err = new Error(`The post was sent to Blogger but the live page could not be read back (${verification.error || failed}), so this publish is unproven. Open ${postUrl} before publishing again.`);
        err.code = 'publish_unverified';
        err.status = 502;
        err.check = verification;
        throw err;
      }
    }
  }

  return {
    ok: true, mode, dryRun, status: newStatus, result, canonicalUrl, seo: analysis, indexing, sitemap, hub,
    // Say it out loud when Blogger held the write as a draft. A caller that reads only
    // `ok: true` would otherwise tell the editor the piece is live when it is not.
    heldAsDraft: bloggerHeldAsDraft || undefined,
    // A draft save on a piece that is already on the blog writes nothing to the blog.
    savedLocally: savedLocally || undefined,
    savedLocallyMessage: savedLocally
      ? 'Saved here. The blog was not changed: saving a draft never edits a page that is on the blog.'
      : undefined,
    // A publish that had to publish a Blogger draft to get there. Said out loud because it
    // is the case that used to end as a record saying published over an empty blog.
    publishedFromDraft: publishedFromDraft || undefined,
    heldAsDraftMessage: bloggerHeldAsDraft
      ? 'Blogger kept this as a draft, so nothing is public yet. It is in the post list as a draft; publish it from there, and the record here now reads draft rather than published.'
      : undefined,
    updatedInPlace: Boolean(result && result.updatedInPlace),
    bodyHash: sha256(payload.content),
    verification,
    gateWarnings,
    social: social.report,
    hubs: hubsSynced, pagesSitemap, hubLine: { status: related.hub ? related.hub.status : 'no_lane', url: related.hub ? related.hub.url : null, added: hubLineAdded },
    bing: bingSubmission, claims,
    // Whether this post's body carries the reader beacon. Reported at publish time
    // because a post without it can never show a reader number, and the report has
    // to say that rather than print a zero.
    measure: { instrumented: Boolean(readerInstrumented), endpoint: config.measure.enabled ? config.measure.endpoint : null },
    liveCheck,
    relatedLinks: related.added, relatedLane: related.lane || null, breadcrumb,
    // The credit resolved for this publish, so the ledger row can carry what the page went out with.
    imageSource: resolvedImageSource,
    relatedError: related.error, relatedDbg: related.dbg,
    ...(draftSaveError ? { draftSaveError } : {}),
  };

}

// Batch publish: several drafts through the same audited flow, one by one.
router.post('/posts/batch/publish', requireAuth, async (req, res) => {
  const ids = Array.isArray(req.body && req.body.ids) ? req.body.ids.slice(0, 20) : [];
  if (!ids.length) return res.status(400).json({ error: 'ids required' });
  const results = [];
  for (const id of ids) {
    const post = await drafts.get(req.user.id, String(id));
    if (!post) { results.push({ id, ok: false, error: 'not_found' }); continue; }
    try {
      const r = await performPublish(req.user, post, 'publish');
      results.push({ id, ok: true, status: r.status, url: r.result && r.result.url, claims: r.claims });
    } catch (err) {
      results.push({ id, ok: false, error: err.code || err.message, message: err.message, check: err.check || null });
    }
  }
  res.json({ ok: results.every((r) => r.ok), results });
});


// Publish straight from the editor with no stored draft. On a serverless host the
// draft row may live on another instance, so publishing must not depend on it: the
// client sends the post it is looking at, and this runs the same audited pipeline.
router.post('/publish-now', requireAuth, async (req, res) => {
  const {
    blogId, title = '', html = '', metaDescription = '', focusKeyword = '', labels = [], mode = 'publish',
    sources = [], claimReview = null, test = false, allowStockImage = false, allowDuplicateTitle = false,
  } = req.body || {};
  if (!blogId) return res.status(400).json({ error: 'blogId required' });
  if (!String(title).trim() || !String(html).trim()) return res.status(400).json({ error: 'title_and_body_required' });
  if (!['publish', 'draft', 'dry_run'].includes(mode)) return res.status(400).json({ error: 'invalid_mode' });
  const post = {
    id: null,
    blogId: String(blogId),
    // Trimmed here as well as in the payload: a title with a stray space is served that way,
    // and in a feed reader it reads as carelessness.
    title: String(title).trim(),
    html,
    metaDescription,
    focusKeyword,
    labels: JSON.stringify(Array.isArray(labels) ? labels : []),
    publishedUrl: null,
    status: 'draft',
  };
  try {
    res.json(await performPublish(req.user, post, mode === 'dry_run' ? 'publish' : mode, undefined, { sources: parseSources(sources), claimReview, test: test === true, allowStockImage: allowStockImage === true, allowDuplicateTitle: allowDuplicateTitle === true, imageSource: req.body && req.body.imageSource, stockReason: req.body && req.body.stockReason, dryRun: mode === 'dry_run' }));
  } catch (err) {
    publishError(res, err);
  }
});

// A publish takes seconds. A second click, a double tap or a retry on a flaky network
// must not create a second post: the route is idempotent for a short window, and two
// concurrent requests for the same draft share one publish.
const PUBLISH_WINDOW_MS = 120000;
const inFlightPublishes = new Map(); // `${userId}:${postId}` -> Promise<result>

function storedPublishResult(post) {
  let payload = null;
  try { payload = post.lastPayloadJson ? JSON.parse(post.lastPayloadJson) : null; } catch { payload = null; }
  if (!payload || !payload.result) return null;
  return payload.result;
}

function recentlyPublished(post) {
  if (!post || post.status !== 'published' || !post.publishedUrl) return false;
  const at = Date.parse(post.updatedAt || '');
  if (!Number.isFinite(at)) return false;
  return Date.now() - at < PUBLISH_WINDOW_MS;
}

router.post('/posts/:id/publish', requireAuth, async (req, res) => {
  const post = await getPost(req, res);
  if (!post) return;
  const { mode: requestedMode = 'publish', scheduledAt, sources, claimReview = null, test = false, allowStockImage = false, blogId: targetBlogId } = req.body || {};
  // Only these four mean anything. Before this, any other value - a caller's "dry_run", a
  // typo, an old client - fell past every branch and did the most dangerous thing available:
  // it published. On 21 December a dry run sent a real write to Blogger for exactly this.
  const MODES = ['publish', 'draft', 'schedule', 'dry_run'];
  if (!MODES.includes(requestedMode)) {
    return res.status(400).json({ error: 'invalid_mode', message: `mode must be one of ${MODES.join(', ')}.` });
  }
  const dryRunRequested = requestedMode === 'dry_run';
  const mode = dryRunRequested ? 'publish' : requestedMode;
  // Which blog this is meant for. A draft filed under the wrong blog is a wrong-audience
  // error that cannot be undone once it is live and indexed, so the caller states the blog
  // it thinks it is publishing to and a mismatch refuses.
  if (targetBlogId !== undefined && targetBlogId !== null && String(targetBlogId) !== String(post.blogId)) {
    const names = await blogNames(req.user, [String(targetBlogId), String(post.blogId)]);
    return res.status(409).json({
      error: 'wrong_blog',
      message: `This draft belongs to ${names[String(post.blogId)] || post.blogId}, not ${names[String(targetBlogId)] || targetBlogId}. Publishing it to the other blog would put it in front of the wrong readers.`,
      draftBlog: { id: post.blogId, name: names[String(post.blogId)] || null },
      targetBlog: { id: String(targetBlogId), name: names[String(targetBlogId)] || null },
    });
  }
  // A draft that is already on the blog may be older than the page it would replace.
  if (mode === 'publish' && post.bloggerPostId && !(req.body && req.body.confirmOverwriteLive === true)) {
    const live = await livePostState(req.user, post, saveTokens(req.user.id));
    const diff = staleDraftDifference(post, live);
    if (diff) {
      return res.status(409).json({
        error: 'stale_draft',
        message: `This draft is older than the page that is live, and publishing will replace it: ${diff.summary}. Open the live page and copy across anything the draft is missing, or send confirmOverwriteLive: true to replace it anyway.`,
        live: diff.live,
        draft: diff.draft,
        url: post.publishedUrl,
      });
    }
  }
  if (mode === 'schedule' && !scheduledAt) return res.status(400).json({ error: 'scheduledAt required for schedule mode' });
  if (mode === 'schedule' && !(new Date(scheduledAt) > new Date())) return res.status(400).json({ error: 'scheduledAt must be in the future' });
  // An empty array from the client means "I have none loaded", not "clear them":
  // the editor's copy can be stale or unparsed, and letting it through made the
  // claim gate run on links alone while the draft record still held the passages.
  // The record's own sources are the fallback, and PUT /posts/:id is how sources
  // are actually cleared.
  const sentSources = sources !== undefined ? parseSources(sources) : undefined;
  const sourceOverride = sentSources && sentSources.length ? sentSources : undefined;

  // Already published a moment ago: return that result rather than publishing twice. Only
  // for a draft that has no Blogger id yet - once it has one, a publish updates that post,
  // and short-circuiting here is how "Publish now" reported success while the live page kept
  // the old paragraph.
  if (mode === 'publish' && recentlyPublished(post) && !post.bloggerPostId) {
    const stored = storedPublishResult(post);
    return res.json({
      ok: true, mode, dryRun: false, status: post.status, idempotent: true,
      result: stored || { url: post.publishedUrl }, canonicalUrl: post.publishedUrl,
    });
  }
  // Two requests at once for the same draft share one publish.
  const key = `${req.user.id}:${post.id}`;
  if (inFlightPublishes.has(key)) {
    try {
      const shared = await inFlightPublishes.get(key);
      return res.json({ ...shared, idempotent: true });
    } catch (err) {
      return publishError(res, err);
    }
  }
  const work = performPublish(req.user, post, mode, scheduledAt, {
    sources: sourceOverride, claimReview, test: test === true, allowStockImage: allowStockImage === true,
    allowDuplicateTitle: Boolean(req.body && req.body.allowDuplicateTitle === true),
    imageSource: (req.body && req.body.imageSource) || null, stockReason: (req.body && req.body.stockReason) || '',
    // A dry run sends nothing. It is the caller asking what would happen, and the answer
    // must never be a write.
    dryRun: dryRunRequested,
  });
  inFlightPublishes.set(key, work);
  try {
    const out = await work;
    res.json(out);
  } catch (err) {
    publishError(res, err);
  } finally {
    inFlightPublishes.delete(key);
  }
});

// --- Is this draft older than the page that is live? ----------------------
// A draft keeps its own copy of the body. When the page has moved on since that copy was
// taken - an image added in Blogger, a paragraph fixed there - publishing the draft
// replaces the live page with the older text. That is how one post ended up with its body
// twice and an image in the middle of a sentence. So the publish path reads what Blogger
// serves and says what the replacement would cost, instead of doing it quietly.
function bodyStats(html) {
  const text = String(html || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
  return { words: text ? text.split(' ').length : 0, images: (String(html || '').match(/<img\b/gi) || []).length };
}

let livePostSource = null; // test hook: (user, post) => live post or null

function setLivePostSource(fn) { livePostSource = fn; }

async function livePostState(user, post, saveTokens) {
  if (livePostSource) return livePostSource(user, post);
  try {
    const list = await provider.listPosts(user, post.blogId, saveTokens);
    const live = ((list && list.items) || []).find((p) => String(p.id) === String(post.bloggerPostId));
    if (!live) return { found: false };
    const stats = bodyStats(live.content);
    return {
      found: true,
      title: live.title || '',
      url: live.url || post.publishedUrl || null,
      words: stats.words,
      images: stats.images,
      updated: live.updated || null,
      hash: sha256(String(live.content || '')),
    };
  } catch (err) {
    return { found: false, error: err.message };
  }
}

// What publishing this draft would replace. Null when the two agree.
function staleDraftDifference(post, live) {
  if (!live || !live.found) return null;
  const draft = bodyStats(post.html);
  const titleDiffers = String(post.title || '') !== String(live.title || '');
  const bodyDiffers = draft.words !== live.words || draft.images !== live.images;
  if (!titleDiffers && !bodyDiffers) return null;
  return {
    live: { title: live.title, words: live.words, images: live.images, updated: live.updated, url: live.url },
    draft: { title: post.title, words: draft.words, images: draft.images },
    titleDiffers,
    bodyDiffers,
    summary: `the live page has ${live.words} words and ${live.images} image${live.images === 1 ? '' : 's'}, the draft has ${draft.words} words and ${draft.images} image${draft.images === 1 ? '' : 's'}${titleDiffers ? `; the live title is "${live.title}" and the draft's is "${post.title}"` : ''}`,
  };
}

// The blog's name for a message a person will read. Falls back to the id so the sentence
// never has a hole in it.
async function blogNames(user, ids = []) {
  const out = {};
  const missing = [];
  for (const id of ids) {
    if (!id) continue;
    let name = null;
    try {
      const row = db.prepare('SELECT name FROM blogs WHERE id = ? AND user_id = ?').get(String(id), user.id);
      name = (row && row.name) || null;
    } catch (err) { name = null; }
    if (name) out[String(id)] = name; else missing.push(String(id));
  }
  // The blogs table is per instance on a serverless host, so a cold instance has no row to
  // read a name from. The blog's own name comes from Blogger instead, which keeps the
  // sentence a person reads free of bare ids.
  if (missing.length) {
    try {
      const list = await provider.listBlogs(user, saveTokens(user.id));
      for (const b of (list && list.items) || []) {
        if (missing.includes(String(b.id))) out[String(b.id)] = b.name || null;
      }
    } catch (err) {
      console.warn('[wrong-blog] could not read blog names:', err.message);
    }
  }
  return out;
}

// --- Update a published post in place ------------------------------------
// The contract is docs/platform/evergreen-updates.md. An evergreen page keeps its URL and is
// revised, so this route updates the Blogger post by id and never creates one. Every update
// leaves a revision: what changed, when, by whom, a SHA-256 digest of the body that was sent,
// and the note saying why. A re-stamp of the publish date is a claim to the reader that the
// facts are current, so a cosmetic note cannot carry one.
const COSMETIC_NOTE = /\b(typo|typos|clean ?up|wording|format(ting)?|whitespace|minor edit|small edit|cosmetic|no change|nothing changed)\b/i;

function parseLabels(raw) {
  if (Array.isArray(raw)) return raw.map((l) => String(l).trim()).filter(Boolean);
  try {
    const v = JSON.parse(raw || '[]');
    return Array.isArray(v) ? v.map((l) => String(l).trim()).filter(Boolean) : [];
  } catch (err) { return []; }
}

const sha256 = (text) => require('crypto').createHash('sha256').update(String(text), 'utf8').digest('hex');

// The credit a post actually carries, wherever it was given. The rule is that no image goes out
// uncredited - not that a particular field was used - so a post whose picture arrived as pasted
// HTML still passes when the editor's credit field holds the credit, and the resolved source is
// written into the ledger so the record says what the page went out with.
// A credit the caption itself carries. Both desks write the credit under the hero as
// "Image: Team Cherry, from the Steam store page", sometimes in a figcaption and sometimes in
// the paragraph after the picture, so the check reads the block the hero sits in rather than a
// particular tag. It only fires on that label: a caption that merely names a company is not a
// credit, and the gate must still refuse an uncredited image.
const CREDIT_LABEL = /(?:Image|Photo|Photograph|Credit)\s*:\s*([^<]{3,200})/i;

function creditFromCaption(html) {
  const source = String(html || '');
  const hero = source.match(/<img[^>]*\bsrc=["'][^"']+["']/i);
  if (!hero) return null;
  const from = hero.index;
  const rest = source.slice(from);
  // Stop at the end of the block the hero sits in, so a second picture's caption cannot
  // supply this one's credit.
  const endMatch = rest.match(/<\/(p|figure|figcaption|div)>/i);
  const block = endMatch ? rest.slice(0, endMatch.index) : rest.slice(0, 1200);
  const text = block.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
  const m = text.match(CREDIT_LABEL);
  if (!m) return null;
  let credit = m[0].trim();
  const stop = credit.search(/\.\s/);
  if (stop > 0) credit = credit.slice(0, stop + 1);
  credit = credit.trim().slice(0, 200);
  return credit.length >= 8 ? credit : null;
}

// Blogger's answer when it holds a write as a draft: a post id with the blog's home page as
// its url, or no url at all. Neither is a page the reader can open.
// What Blogger is holding this post as. The status field is the direct answer and the URL is
// the fallback: a draft comes back with the blog's home page (or nothing), a live post with
// its own permalink. Both are read because the API has answered with each of them.
function bloggerPostState(post) {
  if (!post) return 'unknown';
  const status = String(post.status || '').toUpperCase();
  if (status === 'DRAFT') return 'draft';
  if (status === 'SCHEDULED') return 'scheduled';
  if (status === 'LIVE') return 'live';
  const url = String(post.url || '').trim();
  if (!url) return 'unknown';
  return /\/\d{4}\/\d{2}\/[^/]+\.html/.test(url) ? 'live' : 'draft';
}

// The write that turns a draft into a page. A publish request that ends with a draft on the
// blog is a publish that did not happen, so this is called wherever a write leaves one.
async function publishHeldDraft(user, blogId, result, saveTokens) {
  if (!result || !result.id) return result;
  const published = await provider.publishPost(user, blogId, result.id, null, saveTokens(user.id));
  return { ...(result || {}), ...(published || {}), id: String(result.id), publishedFromDraft: true };
}

function heldAsDraft(result) {
  if (!result) return true;
  const url = String(result.url || '').trim();
  if (!url) return true;
  return /^https?:\/\/[^/]+\/?$/.test(url);
}

// The url the record should carry for a body: the body's own hero when the supplied or stored url
// names the same picture (the pipeline re-encodes the hero on every publish, so the record's
// variant goes stale), and the supplied url untouched when it names a different picture, which is
// a real mismatch the gate has to be able to report.
function resolvedUrlFor({ supplied = '', kept = '', hero = '' } = {}) {
  const url = String(supplied || '').trim() || String(kept || '').trim() || String(hero || '').trim();
  if (hero && url && sameImage(url, hero)) return hero;
  return url;
}

function resolveImageSource({ requested = null, stored = null, html = '' } = {}) {
  const req = requested || {};
  const kept = stored || {};
  const credit = String(req.credit || kept.credit || '').trim();
  const hero = (String(html || '').match(/<img[^>]*\bsrc=["']([^"']+)["']/i) || [])[1] || '';
  if (!credit) {
    // The field is empty: fall back to the credit the caption carries, and say so, so the
    // ledger row records where the credit came from rather than implying a writer typed it.
    const derived = creditFromCaption(html);
    if (!derived) return null;
    return { url: resolvedUrlFor({ supplied: req.url, kept: kept.url, hero }), credit: derived, licence: '', from: 'caption' };
  }
  const url = resolvedUrlFor({ supplied: req.url, kept: kept.url, hero });
  return { url, credit, licence: String(req.licence || kept.licence || '').trim(), from: 'field' };
}

// The ledger row for a page, from this instance or the durable mirror. An instance that never
// served the publish has no local copy, and that is the normal case for a post the reconciler
// recorded.
async function ledgerRowFor(req, id) {
  let row = ledger.getPublish(req.user.id, id);
  if (!row) {
    try {
      const rows = await ledger.listPublishes({ limit: 2000 });
      row = (rows || []).find((r) => String(r.id) === String(id)) || null;
    } catch (err) {
      console.warn(`[update] could not read the durable ledger for ${id}: ${err.message}`);
    }
  }
  return row || null;
}

// The URL a row is found by, however it was typed: scheme, www, trailing slash and query do
// not decide which page a desk means.
function normalizePublishUrl(value) {
  return String(value || '').trim()
    .replace(/^https?:\/\//i, '').replace(/^www\./i, '').replace(/[#?].*$/, '').replace(/\/+$/, '')
    .toLowerCase();
}

async function livePostByUrl(req, url) {
  const want = normalizePublishUrl(url);
  if (!want) return null;
  let rows = [];
  try { rows = await ledger.listPublishes({ limit: 2000 }); } catch (err) {
    console.warn(`[update] could not read the durable ledger for ${url}: ${err.message}`);
  }
  // listPublishes is already scoped to the signed-in owner, so a match here is this account's row.
  const found = (rows || []).find((r) => r && r.url && normalizePublishUrl(r.url) === want) || null;
  return found ? livePostFromRow(req, found) : null;
}

// A live post the ledger knows but this instance has no draft for - every AI Pulse post, since
// that blog's posts reach us through the reconciler. The body comes from Blogger itself, so an
// update is composed against what is actually served rather than against nothing.
async function livePostFromRow(req, row) {
  if (!row || !row.bloggerPostId || !row.url) return null;
  let content = '';
  let published = row.publishedAt || null;
  try {
    const live = await provider.getPost(req.user, row.blogId, row.bloggerPostId, saveTokens(req.user.id));
    if (live) {
      content = String(live.content || '');
      published = live.published || published;
    }
  } catch (err) {
    console.warn(`[update] could not read the live post ${row.bloggerPostId}: ${err.message}`);
    return null;
  }
  if (!content) return null;
  return {
    id: null,
    userId: req.user.id,
    blogId: row.blogId,
    bloggerPostId: String(row.bloggerPostId),
    publishedUrl: row.url,
    title: row.title || '',
    html: content,
    metaDescription: '',
    focusKeyword: row.focusKeyword || '',
    labels: '[]',
    // The evidence this page was last checked against. Without it an update is checked
    // against nothing, and every figure already on the page comes back unverifiable.
    sources: Array.isArray(row.sources) ? row.sources : [],
    revisions: [],
    publishedAt: published,
    liveOnly: true,
  };
}

async function livePostForUpdate(req) {
  const row = await ledgerRowFor(req, req.params.id);
  return row ? livePostFromRow(req, row) : null;
}

router.post('/posts/:id/update-published', requireAuth, async (req, res) => {
  const post = (await drafts.get(req.user.id, req.params.id)) || (await livePostForUpdate(req));
  if (!post) return res.status(404).json({ error: 'post_not_found' });
  return applyInPlaceUpdate(req, post, req.body || {}, res);
});

// The update itself, shared by the editor's route and the desk route: one path, one gate, one
// revision log, whether a person at a browser or a desk agent asked for it.
async function applyInPlaceUpdate(req, post, input, res) {
  const note = String(input.note || '').trim();
  if (!note) {
    return res.status(400).json({
      error: 'note_required',
      message: 'An in-place update needs a note saying what changed. A page that changes without a stated reason is how a page quietly drifts.',
    });
  }
  if (!post.bloggerPostId || !post.publishedUrl) {
    return res.status(409).json({
      error: 'not_published_by_this_app',
      message: 'This draft carries no Blogger post id and no published URL, so there is nothing to update in place. Publish it, or edit the live post in Blogger.',
    });
  }

  const dryRun = input.mode === 'dry_run';
  // The page a revision body is stored under: the draft id, or the Blogger post id for a page
  // this app has no draft record for.
  const postKey = String(post.id || post.bloggerPostId);
  // A restore is an update like any other: the body comes from the revision store instead of
  // the request, the same gate runs on it, and it leaves its own revision. Keeping the original
  // is only worth something if putting it back is an ordinary action.
  let restore = null;
  if (input.restoreHash) {
    try {
      restore = await revisions.get({ userId: req.user.id, postKey, hash: String(input.restoreHash) });
    } catch (err) {
      return res.status(400).json({ error: 'restore_hash_invalid', message: err.message });
    }
    if (!restore) {
      return res.status(404).json({ error: 'revision_body_not_found', message: 'No stored body has that digest for this page.' });
    }
  }
  const title = input.title !== undefined ? String(input.title) : post.title;
  // An in-place update is still a publish: the page must carry the reader beacon, and a piece
  // that reached the blog through Blogger's own editor carries none, so its own desk checks
  // counted as reader hits. The beacon is appended here, from the same snippet the publish path
  // uses, before the change comparison - so an update whose only change is the beacon is a real
  // change rather than "nothing changed".
  let html = restore ? restore.html : (input.html !== undefined ? String(input.html) : post.html);
  if (config.measure.enabled && !measure.hasSnippet(html)) {
    const snippet = measure.measureSnippet({ endpoint: config.measure.endpoint });
    if (snippet) html = `${html}\n${snippet}`;
  }
  // The publication's name and URL, for the byline the body carries: the name is the
  // publication's and the link goes to the author page that says what that author is.
  let blogName = (db.prepare('SELECT name FROM blogs WHERE id = ? AND user_id = ?').get(post.blogId, req.user.id) || {}).name || '';
  if (!blogName) {
    try {
      const list = await provider.listBlogs(req.user, saveTokens(req.user.id));
      const match = ((list && list.items) || []).find((b) => String(b.id) === String(post.blogId));
      blogName = (match && match.name) || '';
    } catch (err) {
      console.warn('[byline] could not read the blog name:', err.message);
    }
  }
  // An in-place update links a byline the post already carries and adds one only where the
  // post has none; no other sentence in the body is touched. It runs before the change
  // comparison below, so an update whose only change is the byline link counts as a real
  // change instead of being refused as "nothing changed".
  const updateBlogUrl = blogUrlFor(req.user.id, post.blogId);
  const bylined = withByline(html, blogName, { authorUrl: authorPageUrl(updateBlogUrl) });
  if (bylined.changed) html = bylined.html;
  const bodyForBlogger = html;

  const metaDescription = input.metaDescription !== undefined ? String(input.metaDescription) : post.metaDescription;
  const labels = input.labels !== undefined ? parseLabels(input.labels) : parseLabels(post.labels);
  const publishedAt = input.publishedAt !== undefined && input.publishedAt !== null ? String(input.publishedAt) : null;
  if (publishedAt && Number.isNaN(Date.parse(publishedAt))) return res.status(400).json({ error: 'publishedAt_invalid' });

  const titleChanged = title !== post.title;
  const bodyChanged = html !== post.html;
  const labelsChanged = JSON.stringify(labels) !== JSON.stringify(parseLabels(post.labels));
  const publishedAtChanged = Boolean(publishedAt) && publishedAt !== (post.publishedAt || null);
  if (!titleChanged && !bodyChanged && !labelsChanged && !publishedAtChanged) {
    return res.status(400).json({ error: 'nothing_changed', message: 'Nothing in this request differs from the stored draft.' });
  }
  if (publishedAtChanged && COSMETIC_NOTE.test(note)) {
    return res.status(400).json({
      error: 'restamp_needs_fact',
      message: `A new publish date tells the reader the page's facts are current, so the note has to name the fact that changed. "${note}" names a cosmetic change.`,
    });
  }

  // The same claim gate the publish path runs: an update that changes a figure has to clear
  // the check on that figure.
  const sources = input.sources !== undefined ? parseSources(input.sources) : (Array.isArray(post.sources) ? post.sources : []);
  const claimReview = input.claimReview !== undefined ? input.claimReview : (post.claimReview || null);
  const claims = checkClaims({ title, html, sources, acknowledgement: claimReview });
  logClaimBlock({ where: 'update-published', title, result: claims, sourceCount: sources.length });
  if (claims.blocking && !dryRun) {
    const noSources = !sources.length
      ? ' This page has no stored sources, so the figures already on it cannot be checked: supply the sources for the sentences this edit touches.'
      : '';
    const err = new Error(`Update blocked: ${claims.blockingCount} claim(s) failed the pre-publish check.${noSources}`);
    err.code = 'claims_blocked';
    err.status = 409;
    err.check = claims;
    return publishError(res, err);
  }

  const analysis = analyzePost({
    title, html: bodyForBlogger, metaDescription,
    focusKeyword: post.focusKeyword, siteUrl: updateBlogUrl,
  });
  // The publish date the post actually carries on the blog. Blogger resets `published` to
  // the moment of the write when the field is absent, so every update reads the live value
  // first and sends it back: the date on the page is the one it was published with, not the
  // one this update happens to run at.
  let livePublishedAt = post.publishedAt || null;
  let liveUrl = null;
  // The body a reader is actually being served. The draft record holds the editor's version,
  // which may already carry changes that were never sent; the page a reader sees is the one
  // this update replaces, so that is the body worth keeping. Found on a real post: the first
  // update of a live page stored the edited draft as the "before" body, and the version on
  // the blog - the only copy of what readers had - was not kept at all.
  let liveHtml = null;
  // Any provider that can read a post back is asked. One that cannot returns null, and the
  // draft record is used, with `beforeSource: 'draft'` saying so.
  if (post.bloggerPostId) {
    try {
      const live = await provider.getPost(req.user, post.blogId, post.bloggerPostId, saveTokens(req.user.id));
      if (live && live.published) livePublishedAt = live.published;
      if (live && live.url) liveUrl = live.url;
      if (live && live.content) liveHtml = String(live.content);
    } catch (err) {
      console.warn(`[update] could not read the live post, falling back to the stored record: ${err.message}`);
    }
  }

  const { payload, measured: readerInstrumented } = composePostPayload({
    blogId: post.blogId,
    blogUrl: updateBlogUrl,
    title,
    html: bodyForBlogger,
    metaDescription,
    labels,
    authorName: req.user.name,
    // The canonical has to be the page the post is actually served at. A record whose publishedUrl
    // is the blog home made compose skip the breadcrumb entirely, so the page went out with no
    // BreadcrumbList - which is how the GTA post lost its structured data.
    canonicalUrl: /\/\d{4}\/\d{2}\//.test(String(post.publishedUrl || '')) ? post.publishedUrl : (liveUrl || post.publishedUrl),
    publishedIso: publishedAt || livePublishedAt || undefined,
    measureEndpoint: config.measure.enabled ? config.measure.endpoint : null,
  });
  if (publishedAtChanged) payload.published = new Date(publishedAt).toISOString();

  // The gate. A body change is held to every rule; a metadata-only update (a re-stamp, a
  // label) is held to the structural ones, because the image's source was recorded when the
  // page was published and is not being touched now.
  // Same rule as the publish path: the field first, then a labelled credit in the caption.
  const resolvedUpdateImage = resolveImageSource({
    requested: input.imageSource || null,
    stored: post.imageSource || null,
    html: bodyForBlogger,
  });
  const gate = runPublishGate({
    title,
    html: bodyForBlogger,
    content: payload.content,
    imageSource: resolvedUpdateImage,
    stockReason: input.stockReason || '',
    description: input.metaDescription !== undefined ? input.metaDescription : post.metaDescription,
    measurementOn: config.measure.enabled,
  });
  // Same reachability rule as the publish path, and only when the body actually changed: an
  // update that touches the title must not be refused because an image was slow that minute.
  if (bodyChanged && provider.isGoogle()) {
    const reach = await checkImagesReachable(payload.content || bodyForBlogger);
    if (reach.failures.length) {
      gate.failures.push(...reach.failures);
      gate.ok = false;
    }
  }
  const failures = bodyChanged ? gate.failures : gate.failures.filter((f) => f.rule.startsWith('structure') || f.rule === 'headline-claim');
  // A dry run reports the failures; it never sends anything, so it must not be refused.
  if (failures.length && !dryRun && provider.isGoogle() && config.livePublishingEnabled) {
    return publishError(res, Object.assign(
      new Error(`This update is held by the publish gate: ${failures.map((f) => f.message).join(' ')}`),
      { code: 'publish_gate_blocked', status: 409, check: { ok: false, failures } },
    ));
  }

  // The original is kept. Blogger keeps no history, so the body this update is about to replace
  // goes into the object store under its SHA-256 before anything is sent, and the body that goes
  // out is stored beside it. If the store cannot take it the update is refused: sending it would
  // destroy the only copy of the page as it stands.
  let kept = null;
  const beforeHtml = liveHtml != null ? liveHtml : String(post.html || '');
  const beforeSource = liveHtml != null ? 'live' : 'draft';
  if (!dryRun) {
    try {
      const before = await revisions.put({ userId: req.user.id, postKey, html: beforeHtml });
      const after = await revisions.put({ userId: req.user.id, postKey, html: String(payload.content || '') });
      kept = { before, after };
    } catch (err) {
      console.warn(`[update] the page as it stands could not be stored, so the update was not sent: ${err.message}`);
      return res.status(502).json({
        error: 'revision_not_kept',
        message: `The update was not sent: the page as it stands could not be stored (${err.message}), and sending it would replace the only copy. Nothing changed on the blog.`,
      });
    }
  }

  let verification = null;
  let publishedAtCheck = null;
  // The page this revision is verified at and recorded against. A row for a post published
  // outside this app can carry the blog home as its url, and checking that reads the wrong
  // page: the update is then reported as unverified ("0 H1, missing beacon") when it landed.
  // Same rule as the canonical above - the stored post URL if it is one, else the URL
  // Blogger gave us for this post.
  let postUrlForVerify = /\/\d{4}\/\d{2}\//.test(String(post.publishedUrl || ''))
    ? post.publishedUrl
    : (liveUrl || post.publishedUrl);
  if (!dryRun) {
    await provider.updatePost(req.user, post.blogId, post.bloggerPostId, payload, saveTokens(req.user.id));
    // The assertion, the same shape as the body check: read the post back and prove the
    // publish date is still the one it had. A date that moved is put back, and the response
    // says so rather than leaving the page looking freshly published.
    if (provider.isGoogle() && livePublishedAt) {
      try {
        const after = await provider.getPost(req.user, post.blogId, post.bloggerPostId, saveTokens(req.user.id));
        const nowPublished = after && after.published ? after.published : null;
        const moved = Boolean(nowPublished) && Date.parse(nowPublished) !== Date.parse(livePublishedAt);
        publishedAtCheck = { before: livePublishedAt, after: nowPublished, moved, restored: false };
        if (moved && !publishedAtChanged) {
          await provider.updatePost(req.user, post.blogId, post.bloggerPostId, { published: new Date(livePublishedAt).toISOString() }, saveTokens(req.user.id));
          const again = await provider.getPost(req.user, post.blogId, post.bloggerPostId, saveTokens(req.user.id));
          publishedAtCheck.restored = Boolean(again && again.published && Date.parse(again.published) === Date.parse(livePublishedAt));
          publishedAtCheck.after = (again && again.published) || nowPublished;
          console.warn(`[update] the publish date moved on the write and was put back: ${livePublishedAt} -> ${nowPublished}`);
        }
      } catch (err) {
        console.warn(`[update] could not confirm the publish date after the update: ${err.message}`);
        publishedAtCheck = { before: livePublishedAt, after: null, moved: null, error: err.message };
      }
    }
    if (liveUrl) postUrlForVerify = /\/\d{4}\/\d{2}\//.test(String(post.publishedUrl || ''))
      ? post.publishedUrl
      : liveUrl;
    verification = await verifyRendered(postUrlForVerify, { title, focusKeyword: post.focusKeyword });
    if (!verification.ok) {
      const failed = (verification.checks || []).filter((c) => !c.ok).map((c) => `${c.name}: ${c.detail}`).join('; ');
      console.warn(`[update] the live page did not verify after the update: ${failed || verification.error}`);
    }
  }

  const revision = {
    at: new Date().toISOString(),
    by: req.user.email || String(req.user.id),
    titleChanged,
    bodyChanged,
    labelsChanged,
    publishedAtChanged,
    // What the write told Blogger about the publish date, and what the read-back found.
    // A date that moved, or one this route put back, is in the export the report reads.
    publishDate: {
      sent: payload.published || null,
      before: publishedAtCheck ? publishedAtCheck.before : livePublishedAt || null,
      after: publishedAtCheck ? publishedAtCheck.after : null,
      moved: publishedAtCheck ? publishedAtCheck.moved : null,
      restored: publishedAtCheck ? Boolean(publishedAtCheck.restored) : null,
    },
    bodyHash: sha256(payload.content),
    // The two bodies this revision connects: what the page said before the write and what it
    // says after. Both are in the object store, so a revision can be read back or restored.
    beforeHash: kept ? kept.before.hash : null,
    afterHash: kept ? kept.after.hash : null,
    kept: kept ? {
      before: { hash: kept.before.hash, bytes: kept.before.bytes, key: kept.before.key },
      after: { hash: kept.after.hash, bytes: kept.after.bytes, key: kept.after.key },
    } : null,
    restoredFrom: restore ? restore.hash : null,
    // Where the kept body came from: the live page, or the draft record when the blog could
    // not be read. A "draft" one is not what a reader saw, and the log says so.
    beforeSource,
    seoScore: typeof analysis.score === 'number' ? analysis.score : null,
    claims: { blocking: Boolean(claims.blocking), blockingCount: claims.blockingCount || 0 },
    note,
    dryRun,
  };

  let draftSaveError = null;
  let ledgerRow = null;
  if (!dryRun) {
    const revisions = (Array.isArray(post.revisions) ? post.revisions : []).concat([revision]);
    try {
      if (post.id) await drafts.update(req.user.id, post.id, {
        title,
        html,
        labels: JSON.stringify(labels),
        metaDescription,
        // The record follows the page it now serves, hero included.
        imageSource: resolvedUpdateImage || post.imageSource || null,
        publishedAt: publishedAt || post.publishedAt || null,
        revisions,
        seoJson: JSON.stringify(analysis),
        claimsJson: JSON.stringify(claims),
        // What was actually sent, so the payload view shows the update rather than the last
        // publish, and a reader of the record can see the JSON-LD and the beacon that went out.
        lastPayloadJson: JSON.stringify(payload),
      });
    } catch (err) {
      draftSaveError = err.message;
      console.warn(`[update] post ${post.id} was updated on the blog but the draft record could not be saved: ${err.message}`);
    }
    try {
      ledgerRow = await ledger.recordRevision({
        userId: req.user.id,
        post: { ...post, title, publishedAt: publishedAt || post.publishedAt || null },
        bloggerPostId: post.bloggerPostId,
        url: postUrlForVerify,
        sources,
        revision,
        seoScore: typeof analysis.score === 'number' ? analysis.score : null,
        verification,
      });
    } catch (err) {
      console.warn(`[update] the revision could not be written to the ledger: ${err.message}`);
    }
  }

  return res.json({
    ok: true,
    updatedInPlace: true,
    dryRun,
    url: post.publishedUrl,
    urlChanged: false,
    revision,
    verification,
    publishedAtCheck,
    seo: analysis,
    claims,
    gateWarnings: failures,
    measure: { instrumented: Boolean(readerInstrumented), endpoint: config.measure.enabled ? config.measure.endpoint : null },
    ledger: ledgerRow ? { id: ledgerRow.id, revisionCount: ledgerRow.revisionCount, lastRevisedAt: ledgerRow.lastRevisedAt } : null,
    // The two bodies this revision connects, by digest: the page before the write and after it.
    kept: kept ? { before: kept.before.hash, after: kept.after.hash } : null,
    restoredFrom: restore ? restore.hash : null,
    draftSaveError,
  });
}

// The revision log for a page, with the digest of the body it replaced. The draft record and the
// ledger row each hold the revisions written by the instance that served the update, so the list
// is merged by time: a revision is never lost because a different instance wrote the other copy.
router.get('/posts/:id/revisions', requireAuth, async (req, res) => {
  const post = (await drafts.get(req.user.id, req.params.id)) || (await livePostForUpdate(req));
  if (!post) return res.status(404).json({ error: 'post_not_found' });
  const row = await ledgerRowFor(req, req.params.id);
  const fromDraft = Array.isArray(post.revisions) ? post.revisions : [];
  const fromLedger = row && Array.isArray(row.revisions) ? row.revisions : [];
  const byAt = new Map();
  for (const r of [...fromLedger, ...fromDraft]) if (r && r.at) byAt.set(r.at, r);
  const list = [...byAt.values()].sort((a, b) => String(a.at).localeCompare(String(b.at)));
  res.json({
    postId: post.id,
    bloggerPostId: post.bloggerPostId,
    url: post.publishedUrl,
    count: list.length,
    // The body the first revision replaced is the page as it was published.
    original: list.length ? (list[0].beforeHash || null) : null,
    revisions: list,
  });
});

// The body behind a revision, by digest. A page can be hashed and compared with the hash a
// revision recorded, so this is also how "is the live page still what we sent" is answered
// without trusting the record.
router.get('/posts/:id/revision-body', requireAuth, async (req, res) => {
  const post = (await drafts.get(req.user.id, req.params.id)) || (await livePostForUpdate(req));
  if (!post) return res.status(404).json({ error: 'post_not_found' });
  const hash = String(req.query.hash || '');
  if (!revisions.HASH_RE.test(hash)) {
    return res.status(400).json({ error: 'hash_invalid', message: 'A revision body is named by its SHA-256, hex encoded.' });
  }
  const postKey = String(post.id || post.bloggerPostId);
  let body = null;
  try {
    body = await revisions.get({ userId: req.user.id, postKey, hash });
  } catch (err) {
    return res.status(502).json({ error: 'object_store_error', message: err.message });
  }
  if (!body) return res.status(404).json({ error: 'revision_body_not_found', message: 'No stored body has that digest for this page.' });
  res.json({
    hash: body.hash,
    bytes: body.bytes,
    key: body.key,
    // The store is content-addressed, so this should always be true; it is checked rather than
    // assumed because a body that does not match its hash is not evidence of anything.
    verified: revisions.digest(body.html) === body.hash,
    html: body.html,
  });
});

// --- Theme snapshots -----------------------------------------------------
// The one file that cannot be replaced if a theme upload goes wrong is the theme itself, and
// nothing in the desk's tooling can pull it out of the browser. So the theme editor pushes its
// own XML here before an edit, and the snapshot lands in the durable store where a rollback can
// reach it. The push comes from the page, so it cannot carry the session cookie: it carries a
// short-lived token instead, scoped to one blog and one day.

const THEME_SNAPSHOT_PREFIX = 'theme-snapshots/';

function themeSnapshotToken(blogId, day) {
  return require('crypto').createHmac('sha256', String(config.sessionSecret || ''))
    .update(`theme:${blogId}:${day}`).digest('hex').slice(0, 32);
}

function istDay(at = new Date()) {
  return new Date(at.getTime() + 5.5 * 3600 * 1000).toISOString().slice(0, 10);
}

router.post('/theme-snapshot', async (req, res) => {
  const blogId = String(req.query.blog || '');
  const token = String(req.query.token || '');
  const day = istDay();
  const want = themeSnapshotToken(blogId, day);
  const okToken = blogId && token.length === want.length
    && require('crypto').timingSafeEqual(Buffer.from(token), Buffer.from(want));
  if (!okToken) return res.status(401).json({ error: 'bad_token', message: 'A theme snapshot needs the day\'s token for this blog.' });

  let body = '';
  try { body = await readRawBody(req, 4 * 1024 * 1024); } catch (err) { return res.status(413).json({ error: 'too_large', message: err.message }); }
  if (!body || body.length < 200) return res.status(400).json({ error: 'empty_snapshot', message: 'The snapshot body is empty.' });
  if (!/^<\?xml|^<!DOCTYPE|^<html/i.test(body.trim())) return res.status(400).json({ error: 'not_xml', message: 'The snapshot does not look like a Blogger theme.' });

  try {
    const { put } = require('@vercel/blob');
    const pathname = `${THEME_SNAPSHOT_PREFIX}${blogId}/${new Date().toISOString().replace(/[:.]/g, '-')}.xml`;
    const out = await put(pathname, body, {
      access: 'public', addRandomSuffix: false, allowOverwrite: false,
      contentType: 'application/xml', token: require('../ledger/blobStore').token() || undefined,
    });
    return res.json({ ok: true, pathname: out.pathname, url: out.url, bytes: body.length, sha256: sha256(body), blogId });
  } catch (err) {
    return res.status(502).json({ error: 'snapshot_failed', message: err.message });
  }
});

function readRawBody(req, limit) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (c) => {
      size += c.length;
      if (size > limit) { reject(new Error(`the snapshot is larger than ${Math.round(limit / 1024)} KB`)); req.destroy(); return; }
      chunks.push(c);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

// The newest snapshot for a blog, so a rollback has something to read.
router.get('/theme-snapshot/:blogId', requireAuth, async (req, res) => {
  const blogId = String(req.params.blogId || '');
  try {
    const { list } = require('@vercel/blob');
    const { blobs } = await list({ prefix: `${THEME_SNAPSHOT_PREFIX}${blogId}/`, token: require('../ledger/blobStore').token() || undefined });
    const sorted = blobs.slice().sort((a, b) => String(b.uploadedAt).localeCompare(String(a.uploadedAt)));
    if (req.query.download) {
      if (!sorted.length) return res.status(404).json({ error: 'no_snapshot' });
      const xml = await (await fetch(sorted[0].url)).text();
      res.setHeader('content-type', 'application/xml');
      res.setHeader('content-disposition', `attachment; filename="theme-${blogId}-${sorted[0].uploadedAt}.xml"`);
      return res.send(xml);
    }
    return res.json({ blogId, count: sorted.length, snapshots: sorted.map((b) => ({ pathname: b.pathname, bytes: b.size, uploadedAt: b.uploadedAt, url: b.url })) });
  } catch (err) {
    return res.status(502).json({ error: 'list_failed', message: err.message });
  }
});

// --- Publish ledger ------------------------------------------------------
// What the app actually published, written at publish time (server/ledger). This is
// what the day-7 metrics report reads: URL, publish time, SEO score, focus keyword,
// sitemap resubmission and the index status Google reported, without scraping any
// agent's messages. `?format=csv` gives the same rows as a table.
router.get('/publish-log', requireAuth, async (req, res) => {
  const { since, until, blogId, status, format, source, limit } = req.query || {};
  try {
    const rows = await ledger.listPublishes({
      userId: req.user.id,
      since: since || null,
      until: until || null,
      blogId: blogId || null,
      status: status || null,
      source: ['local', 'durable', 'auto'].includes(String(source)) ? String(source) : 'auto',
      limit,
    });
    const remoteError = rows.remoteError || null;
    const fmt = String(format || '').toLowerCase();
    if (fmt === 'csv') {
      res.set('Content-Type', 'text/csv; charset=utf-8');
      res.set('Content-Disposition', 'attachment; filename="publish-log.csv"');
      return res.send(ledger.toCsv(rows));
    }
    // The documented shape a metrics report consumes (docs/publish-ledger.md).
    if (fmt === 'report') {
      return res.json(ledger.toReport(rows, { since: since || null, until: until || null }));
    }
    res.json({
      count: rows.length,
      durableMirror: ledger.mirrorEnabled() ? 'on' : 'off',
      durableStore: ledger.mirrorStore(),
      remoteError,
      ledgerHealth: { ...ledgerHealth },
      rows,
    });
  } catch (err) {
    res.status(500).json({ error: 'publish_log_failed', message: err.message });
  }
});

// Copy the posts Blogger already has into the ledger, and reconcile the rows it
// already holds against the blog as it is now. Read-only against Blogger, idempotent,
// and it never overwrites a row the publish flow wrote.
//
// Two things it must get right, both learned the hard way:
//
// 1. Which blogs. Asking this instance's own SQLite table found one blog on a host
//    whose database is per-instance, so a second blog's posts were invisible and the
//    ledger looked complete while missing half the week. Blogger is asked first; the
//    local table is only a fallback, and the response says which one answered.
// 2. Whether a row is still a post. A row whose post has been deleted stays in the
//    record as withdrawn rather than disappearing, and a listing that may be
//    truncated (Blogger pages its posts) withdraws nothing: a post on page two is not
//    a deleted post.
const POSTS_PAGE_SIZE = 150;

router.post('/publish-log/sync', requireAuth, async (req, res) => {
  try {
    const errors = [];
    let blogSource = 'blogger_api';
    let blogs = [];
    try {
      const list = await provider.listBlogs(req.user, saveTokens(req.user.id));
      blogs = ((list && list.items) || [])
        .filter((b) => b && b.id)
        .map((b) => ({ id: String(b.id), name: b.name || '', url: b.url || '' }));
    } catch (err) {
      errors.push({ blogId: null, error: `Blogger did not list the blogs: ${err.message}` });
    }
    if (!blogs.length) {
      blogSource = 'instance_sqlite';
      blogs = db.prepare('SELECT id, name, url FROM blogs WHERE user_id = ?').all(req.user.id)
        .map((b) => ({ id: String(b.id), name: b.name || '', url: b.url || '' }));
      errors.push({
        blogId: null,
        error: 'Blogger returned no blog, so the sync fell back to the blogs this instance happens to know: a blog it has never seen is missing from this run.',
      });
    }
    if (!blogs.length) {
      return res.status(400).json({ error: 'no_blogs', message: 'No blog is connected yet - open the dashboard once so the app can read your Blogger blogs.' });
    }

    // Only a listing that could contain every post can attest that a post is gone.
    // The offline demo provider returns a fixed set of three posts per blog and does
    // not include the posts its own publish call hands back, so in demo mode absence
    // proves nothing and the rows are reported unknown rather than withdrawn.
    const providerAttests = provider.isGoogle();
    const existing = await ledger.listPublishes({ userId: req.user.id, limit: 2000 });
    const added = [];
    const reconciled = [];
    const truncated = [];
    let scanned = 0;
    for (const blog of blogs) {
      let list;
      try {
        list = await provider.listPosts(req.user, blog.id, saveTokens(req.user.id));
      } catch (err) {
        errors.push({ blogId: blog.id, error: err.message });
        continue;
      }
      const items = (list && list.items) || [];
      scanned += items.length;
      const rows = await ledger.recordSynced({
        userId: req.user.id,
        blogId: blog.id,
        items,
        existing: existing.concat(added),
      });
      added.push(...rows);
      // A listing with a next page, or one that came back exactly full, may be
      // incomplete: report it and reconcile nothing on this blog rather than
      // withdrawing a post that is simply on page two.
      const complete = providerAttests && !(list && list.nextPageToken) && items.length < POSTS_PAGE_SIZE;
      const result = await ledger.reconcileBlog({
        userId: req.user.id,
        blogId: blog.id,
        items,
        complete,
        // The merged rows, not this instance's table: a row another instance wrote
        // lives only in the durable mirror here.
        rows: existing.concat(added),
      });
      reconciled.push({ blogId: blog.id, complete, attests: providerAttests, ...result });
      if (!complete) truncated.push({ blogId: blog.id, listed: items.length, attests: providerAttests });
    }
    res.json({
      ok: errors.length === 0,
      blogSource,
      providerAttests,
      blogs: blogs.map((b) => ({ id: b.id, name: b.name, url: b.url })),
      scanned,
      added: added.length,
      // Rows whose post is gone from the blog: kept, marked withdrawn, out of the count.
      withdrawn: reconciled.reduce((n, r) => n + r.withdrawn.length, 0),
      present: reconciled.reduce((n, r) => n + r.present.length, 0),
      unknown: reconciled.reduce((n, r) => n + r.unknown.length, 0),
      // A presence check that could not be written to the durable copy is not done:
      // the next instance would read the old answer.
      durableErrors: reconciled.reduce((n, r) => n + r.durableErrors.length, 0),
      truncated,
      reconciled,
      errors,
      rows: added.map((r) => ({ id: r.id, url: r.url, title: r.title, publishedAt: r.publishedAt, durable: r.durable })),
    });
  } catch (err) {
    res.status(502).json({ error: 'publish_log_sync_failed', message: err.message });
  }
});

router.get('/publish-log/summary', requireAuth, async (req, res) => {
  try {
    const rows = await ledger.listPublishes({ userId: req.user.id, since: req.query.since || null, until: req.query.until || null, limit: 2000 });
    res.json(ledger.summarise(rows));
  } catch (err) {
    res.status(500).json({ error: 'publish_log_failed', message: err.message });
  }
});

router.get('/publish-log/:id', requireAuth, async (req, res) => {
  const row = await ledger.findPublish(req.user.id, req.params.id);
  if (!row) return res.status(404).json({ error: 'publish_log_not_found' });
  res.json(row);
});

// Record that a person or agent asked Google to index a published URL in the Search
// Console UI. The app cannot do this itself, so the ledger states it only when told.
router.post('/publish-log/:id/indexing-requested', requireAuth, async (req, res) => {
  const { requested = true, note = '', at = null } = req.body || {};
  // The row may live only in the durable mirror, so it is written back through that path
  // rather than reported missing.
  const known = await ledger.findPublish(req.user.id, req.params.id);
  if (!known) return res.status(404).json({ error: 'publish_log_not_found' });
  const row = ledger.markIndexingRequested(req.user.id, req.params.id, { requested: Boolean(requested), note: String(note || ''), at });
  if (!row) {
    return res.status(202).json({
      ...known,
      indexingRequested: Boolean(requested),
      indexingRequestedNote: String(note || ''),
      durableOnly: true,
      note: 'This row is served from the durable mirror; the request is recorded in reports/indexing-requests.jsonl.',
    });
  }
  res.json(row);
});

// Content refresh queue: live posts whose freshness window has decayed.
// (2026 studies put AI-citation half-life at roughly a month; 28 days is the flag.)
const REFRESH_AFTER_DAYS = 28;
router.get('/refresh-queue', requireAuth, async (req, res) => {
  const cutoff = Date.now() - REFRESH_AFTER_DAYS * 86400_000;
  const stale = (await drafts.list(req.user.id))
    .filter((p) => (p.status === 'published' || p.status === 'live_dry_run') && Date.parse(p.updatedAt) < cutoff)
    .sort((a, b) => String(a.updatedAt).localeCompare(String(b.updatedAt)));
  res.json({
    refreshAfterDays: REFRESH_AFTER_DAYS,
    items: stale.map((p) => ({
      id: p.id,
      blogId: p.blogId,
      title: p.title,
      publishedUrl: p.publishedUrl,
      updatedAt: p.updatedAt,
      daysSinceUpdate: Math.floor((Date.now() - Date.parse(p.updatedAt)) / 86400_000),
    })),
  });
});

// --- Template library (Phase 2 drop-in: XML files + manifest.json) ----------
router.get('/templates', requireAuth, (req, res) => {
  const dir = path.join(config.paths.root, 'templates');
  let manifest = [];
  try { manifest = JSON.parse(fs.readFileSync(path.join(dir, 'manifest.json'), 'utf8')); } catch { /* empty library */ }
  const items = (Array.isArray(manifest) ? manifest : []).map((t) => ({
    ...t,
    downloadUrl: `/templates/${encodeURIComponent(t.file)}`,
    available: fs.existsSync(path.join(dir, t.file)),
  }));
  res.json({ items, installGuideUrl: '/templates/INSTALL.md' });
});

// --- Keyword ideas (Phase 3 seam: server/keywords/provider.js) ---------------
router.get('/keywords/suggest', requireAuth, async (req, res) => {
  try {
    const seed = String(req.query.q || '').trim();
    if (!seed) return res.json({ seed, suggestions: [] });
    const suggestions = await suggestKeywords(seed);
    res.json({ seed, suggestions: suggestions.slice(0, 30) });
  } catch (err) {
    res.status(502).json({ error: 'keyword_provider_error', message: err.message });
  }
});

// Question mining: the exact questions people type into Google (and ask AI
// engines) around a seed - the one AEO tactic the 2026 studies consistently
// support. Each question is matched against the user's posts so gaps are visible.
router.get('/keywords/questions', requireAuth, async (req, res) => {
  try {
    const seed = String(req.query.q || '').trim();
    if (!seed) return res.json({ seed, questions: [] });
    const questions = await suggestQuestions(seed);
    const posts = (await drafts.list(req.user.id)).filter((p) => p.title);
    const covered = (q) => {
      for (const p of posts) {
        const kw = (p.focusKeyword || '').trim().toLowerCase();
        if (kw && kw.length >= 4 && q.includes(kw)) return p.title;
        const t = (p.title || '').toLowerCase();
        if (t && t.length >= 8 && q.includes(t)) return p.title;
      }
      return null;
    };
    res.json({ seed, questions: questions.slice(0, 25).map((x) => ({ ...x, coveredBy: covered(x.question) })) });
  } catch (err) {
    res.status(502).json({ error: 'keyword_provider_error', message: err.message });
  }
});

// Deep keyword research: scored long-tail opportunities (slower, wide fan-out).
router.get('/keywords/research', requireAuth, async (req, res) => {
  try {
    const seed = String(req.query.q || '').trim();
    if (!seed) return res.json({ seed, results: [] });
    const results = await researchKeywords(seed);
    res.json({ seed, results: results.slice(0, 50) });
  } catch (err) {
    res.status(502).json({ error: 'keyword_provider_error', message: err.message });
  }
});

// --- Internal link suggestions (Phase 2 seam: Blogger post-list API) ---------
router.post('/links/suggest', requireAuth, async (req, res) => {
  try {
    const { blogId, html } = req.body || {};
    if (!blogId) return res.status(400).json({ error: 'blogId required' });
    const data = await provider.listPosts(req.user, String(blogId), saveTokens(req.user.id));
    const posts = (data.items || []).map((p) => ({ title: p.title || '', url: p.url || '' }));
    res.json({ suggestions: suggestInternalLinks({ html: html || '', posts }) });
  } catch (err) {
    res.status(502).json({ error: 'blogger_api_error', message: err.message });
  }
});

// --- Search Console (Phase 2): verification, sitemap submission, URL inspection ---
async function runScSetup(user, blogId, siteUrl) {
  const cleanSite = siteUrl.replace(/\/$/, '') + '/';
  try {
    const site = await sc.addSite(user, cleanSite, saveTokens(user.id));
    const sitemapUrl = `${cleanSite}sitemap.xml`;
    const sitemap = await sc.submitSitemap(user, cleanSite, sitemapUrl, saveTokens(user.id));
    db.prepare(`INSERT INTO search_console (blog_id, user_id, site_url, status, permission_level, sitemap_url, sitemap_submitted_at, details_json, updated_at)
      VALUES (?, ?, ?, 'verified', ?, ?, datetime('now'), ?, datetime('now'))
      ON CONFLICT(blog_id) DO UPDATE SET status='verified', permission_level=excluded.permission_level,
        sitemap_url=excluded.sitemap_url, sitemap_submitted_at=excluded.sitemap_submitted_at,
        error=NULL, details_json=excluded.details_json, updated_at=excluded.updated_at`)
      .run(blogId, user.id, cleanSite, site.permissionLevel || 'siteOwner', sitemapUrl, JSON.stringify({ site, sitemap }));
    return db.prepare('SELECT * FROM search_console WHERE blog_id = ?').get(blogId);
  } catch (err) {
    db.prepare(`INSERT INTO search_console (blog_id, user_id, site_url, status, error, updated_at)
      VALUES (?, ?, ?, 'error', ?, datetime('now'))
      ON CONFLICT(blog_id) DO UPDATE SET status='error', error=excluded.error, updated_at=excluded.updated_at`)
      .run(blogId, user.id, cleanSite, err.message);
    throw err;
  }
}

router.get('/searchconsole/:blogId', requireAuth, (req, res) => {
  const row = db.prepare('SELECT blog_id AS blogId, site_url AS siteUrl, status, sitemap_url AS sitemapUrl, sitemap_submitted_at AS sitemapSubmittedAt, error, updated_at AS updatedAt FROM search_console WHERE blog_id = ? AND user_id = ?')
    .get(req.params.blogId, req.user.id);
  res.json(row || { blogId: req.params.blogId, status: 'unverified' });
});

router.post('/searchconsole/:blogId/setup', requireAuth, async (req, res) => {
  const blog = db.prepare('SELECT url FROM blogs WHERE id = ? AND user_id = ?').get(req.params.blogId, req.user.id);
  if (!blog) return res.status(404).json({ error: 'blog_not_found' });
  try {
    const row = await runScSetup(req.user, req.params.blogId, blog.url);
    res.json({ ok: true, status: row.status, siteUrl: row.site_url, sitemapUrl: row.sitemap_url, sitemapSubmittedAt: row.sitemap_submitted_at });
  } catch (err) {
    res.status(502).json({ error: 'sc_setup_failed', message: err.message });
  }
});

// URL inspection: read-only observation of Google's index status for a URL.
// (Submission nudges happen through sitemap resubmission, never through this endpoint.)
router.post('/searchconsole/:blogId/inspect', requireAuth, async (req, res) => {
  const { url } = req.body || {};
  if (!url) return res.status(400).json({ error: 'url required' });
  const scRow = db.prepare('SELECT site_url FROM search_console WHERE blog_id = ? AND user_id = ?').get(req.params.blogId, req.user.id);
  const blog = db.prepare('SELECT url FROM blogs WHERE id = ? AND user_id = ?').get(req.params.blogId, req.user.id);
  const siteUrl = scRow ? scRow.site_url : blog ? blog.url.replace(/\/$/, '') + '/' : null;
  if (!siteUrl) return res.status(404).json({ error: 'blog_not_found' });
  try {
    const result = await sc.inspectUrl(req.user, siteUrl, url, saveTokens(req.user.id));
    const status = ((result.inspectionResult || {}).indexStatusResult || {});
    db.prepare(`INSERT INTO indexing (url, blog_id, user_id, coverage_state, last_crawl_time, result_json, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, datetime('now'))
      ON CONFLICT(url) DO UPDATE SET coverage_state=excluded.coverage_state, last_crawl_time=excluded.last_crawl_time,
        result_json=excluded.result_json, updated_at=excluded.updated_at`)
      .run(url, req.params.blogId, req.user.id, status.coverageState || null, status.lastCrawlTime || null, JSON.stringify(result));
    res.json({ url, coverageState: status.coverageState || 'unknown', result });
  } catch (err) {
    res.status(502).json({ error: 'inspection_failed', message: err.message });
  }
});

// The daily Search Console snapshot, run here because the app holds the token. The
// script that used to run it read a refresh token from a file beside the repo; that file
// went stale on 12 December and every night after it reported `invalid_grant` while the
// app was publishing normally. Nothing is written by this route: it returns the rows and
// the caller appends them, so a failed capture cannot leave a half-written record.
router.get('/searchconsole/:blogId/snapshot', requireAuth, async (req, res) => {
  const scRow = db.prepare('SELECT site_url FROM search_console WHERE blog_id = ? AND user_id = ?').get(req.params.blogId, req.user.id);
  const blog = db.prepare('SELECT url FROM blogs WHERE id = ? AND user_id = ?').get(req.params.blogId, req.user.id);
  const siteUrl = scRow ? scRow.site_url : blog ? blog.url.replace(/\/$/, '') + '/' : null;
  if (!siteUrl) return res.status(404).json({ error: 'blog_not_found' });
  const days = Math.min(Math.max(Number(req.query.days || 3), 1), 90);
  const end = req.query.end ? String(req.query.end) : null;
  if (end && !/^\d{4}-\d{2}-\d{2}$/.test(end)) return res.status(400).json({ error: 'bad_end', message: 'end is YYYY-MM-DD' });
  try {
    const out = await scSnapshot.runSnapshot(req.user, siteUrl, { days, end, saveTokens: saveTokens(req.user.id) });
    // The capture is kept in the object store, one key per run, and the caller gets a
    // summary: a 250-row analytics payload has no business travelling through a page.
    const key = `sc-snapshots/${out.capturedAt.replace(/[:.]/g, '-')}.jsonl`;
    const body = out.rows.map((r) => JSON.stringify(r)).join('\n') + '\n';
    let stored = null;
    try {
      await objects.driver().put(key, body, { contentType: 'application/x-ndjson' });
      stored = key;
    } catch (err) {
      console.warn('[snapshot] the capture could not be stored:', err.message);
    }
    const analytics = out.rows.filter((r) => r.kind === 'searchAnalytics');
    res.json({
      siteUrl,
      capturedAt: out.capturedAt,
      window: out.window,
      stored,
      rows: req.query.inline === '1' ? out.rows : undefined,
      summary: {
        rows: out.rows.length,
        searchRows: analytics.map((r) => [r.dataState, (r.rows || []).length, r.status]),
        sitemaps: (out.rows.find((r) => r.kind === 'sitemaps') || {}).sitemaps ? (out.rows.find((r) => r.kind === 'sitemaps').sitemaps || []).length : 0,
        inspected: out.rows.filter((r) => r.kind === 'urlInspection').length,
        errors: out.rows.filter((r) => r.error).map((r) => r.error),
      },
    });
  } catch (err) {
    res.status(502).json({ error: 'snapshot_failed', message: err.message });
  }
});

// Search Analytics: observed clicks/impressions per page over the last 28 days,
// matched back to local posts by published URL. Read-only reporting; in demo
// mode the fake provider returns stable simulated numbers.
router.get('/searchconsole/:blogId/performance', requireAuth, async (req, res) => {
  const scRow = db.prepare('SELECT site_url FROM search_console WHERE blog_id = ? AND user_id = ?').get(req.params.blogId, req.user.id);
  const blog = db.prepare('SELECT url FROM blogs WHERE id = ? AND user_id = ?').get(req.params.blogId, req.user.id);
  const siteUrl = scRow ? scRow.site_url : blog ? blog.url.replace(/\/$/, '') + '/' : null;
  if (!siteUrl) return res.status(404).json({ error: 'blog_not_found' });
  const posts = (await drafts.listForBlog(req.user.id, req.params.blogId))
    .filter((p) => p.publishedUrl && (p.status === 'published' || p.status === 'live_dry_run'))
    .map((p) => ({ id: p.id, title: p.title, publishedUrl: p.publishedUrl }));
  try {
    const end = new Date(); const start = new Date(Date.now() - 28 * 86400_000);
    const iso = (d) => d.toISOString().slice(0, 10);
    const data = await sc.queryPerformance(req.user, siteUrl, saveTokens(req.user.id), {
      startDate: iso(start), endDate: iso(end), urls: posts.map((p) => p.publishedUrl),
    });
    const byUrl = new Map();
    for (const row of data.rows || []) {
      const url = (row.keys || [])[0];
      if (url) byUrl.set(url, row);
    }
    const items = posts.map((p) => {
      const r = byUrl.get(p.publishedUrl) || { clicks: 0, impressions: 0, ctr: 0, position: null };
      return {
        postId: p.id, title: p.title || 'Untitled', url: p.publishedUrl,
        clicks: r.clicks, impressions: r.impressions,
        ctr: Math.round((r.ctr || 0) * 1000) / 10,
        position: r.position == null ? null : Math.round(r.position * 10) / 10,
      };
    }).sort((a, b) => b.clicks - a.clicks);
    res.json({ blogId: req.params.blogId, rangeDays: 28, items });
  } catch (err) {
    res.status(502).json({ error: 'performance_failed', message: err.message });
  }
});

// --- Bing URL submission ------------------------------------------------------
// Google offers no way to ask for a blog post to be indexed. Bing does, and its URL
// Submission API needs no key file on the site - the only route open to a
// .blogspot.com blog, because IndexNow needs a text file Blogger cannot serve.
// Quota is read live from GetUrlSubmissionQuota (10,000 URLs per domain per day,
// reset at midnight UTC) instead of being assumed.
function blogForBing(blogId, userId) {
  return db.prepare('SELECT id, name, url FROM blogs WHERE id = ? AND user_id = ?').get(String(blogId || ''), userId) || null;
}

router.get('/bing/status', requireAuth, async (req, res) => {
  const blog = blogForBing(req.query.blogId, req.user.id);
  if (!blog) return res.status(404).json({ error: 'blog_not_found' });
  const site = bing.siteRow(blog.id, req.user.id);
  let quota = site && site.quotaCheckedAt
    ? { dailyRemaining: site.dailyRemaining, monthlyRemaining: site.monthlyRemaining, checkedAt: site.quotaCheckedAt }
    : null;
  let siteError = site ? site.lastError : null;
  if (bing.configured() && String(req.query.refresh || '') === '1') {
    try {
      quota = await bing.getQuota({ userId: req.user.id, blogId: blog.id, siteUrl: site ? site.siteUrl : null, blogUrl: blog.url });
      siteError = null;
    } catch (err) { siteError = err.message; }
  }
  res.json({
    configured: bing.configured(),
    enabled: bing.enabled(),
    blogId: blog.id,
    siteUrl: site ? site.siteUrl : bing.normalizeSite(blog.url),
    verified: Boolean(site && site.verified),
    error: siteError,
    quota,
    pending: (await bing.pendingUrls({ userId: req.user.id, blogId: blog.id })).length,
    recent: bing.recentSubmissions(blog.id, req.user.id, 10),
  });
});

// Check the property in Bing Webmaster Tools and read the current quota.
router.post('/bing/verify', requireAuth, async (req, res) => {
  const blog = blogForBing((req.body || {}).blogId, req.user.id);
  if (!blog) return res.status(404).json({ error: 'blog_not_found' });
  if (!bing.configured()) return res.status(400).json({ error: 'not_configured', message: 'BING_API_KEY is not set in the environment.' });
  try {
    const site = await bing.resolveSite({ userId: req.user.id, blogId: blog.id, blogUrl: blog.url });
    let quota = null;
    try { quota = await bing.getQuota({ userId: req.user.id, blogId: blog.id, siteUrl: site.siteUrl }); }
    catch (err) { quota = { error: err.message }; }
    res.json({ ok: true, ...site, quota });
  } catch (err) {
    res.status(502).json({ error: 'bing_site_error', message: err.message });
  }
});

// Submit explicit URLs, or every published post whose current version Bing has not
// accepted yet (new posts, scheduled posts that went live, posts edited since).
router.post('/bing/submit', requireAuth, async (req, res) => {
  const body = req.body || {};
  const blog = blogForBing(body.blogId, req.user.id);
  if (!blog) return res.status(404).json({ error: 'blog_not_found' });
  if (!bing.configured()) return res.status(400).json({ error: 'not_configured', message: 'BING_API_KEY is not set in the environment.' });
  const explicit = Array.isArray(body.urls) ? body.urls.filter((u) => typeof u === 'string' && u).slice(0, 2000) : [];
  const pending = (await bing.pendingUrls({ userId: req.user.id, blogId: blog.id })).map((r) => r.url);
  const urls = explicit.length ? explicit : pending;
  if (!urls.length) return res.json({ ok: true, submitted: [], dropped: [], note: 'Every published post on this blog is already submitted to Bing.' });
  const site = bing.siteRow(blog.id, req.user.id);
  try {
    const out = await bing.submitUrls({
      userId: req.user.id,
      blogId: blog.id,
      blogUrl: blog.url,
      siteUrl: site && site.verified ? site.siteUrl : undefined,
      urls,
      reason: explicit.length ? 'manual' : 'sweep',
      force: Boolean(body.force),
    });
    res.json(out);
  } catch (err) {
    res.status(502).json({ error: 'bing_submit_failed', message: err.message });
  }
});

router.post('/bing/sitemap', requireAuth, async (req, res) => {
  const blog = blogForBing((req.body || {}).blogId, req.user.id);
  if (!blog) return res.status(404).json({ error: 'blog_not_found' });
  if (!bing.configured()) return res.status(400).json({ error: 'not_configured', message: 'BING_API_KEY is not set in the environment.' });
  try {
    const out = await bing.submitSitemap({ userId: req.user.id, blogId: blog.id, blogUrl: blog.url, sitemapUrl: (req.body || {}).sitemapUrl });
    res.json(out);
  } catch (err) {
    res.status(502).json({ error: 'bing_sitemap_failed', message: err.message });
  }
});

// --- Social repurposing (Phase 3 seam: blogger-growth-modules) ----------------
let repurposePromise = null;
function loadRepurpose() {
  if (!repurposePromise) repurposePromise = import('../../blogger-growth-modules/src/repurpose.mjs');
  return repurposePromise;
}

router.post('/posts/:id/repurpose', requireAuth, async (req, res) => {
  const post = await getPost(req, res);
  if (!post) return;
  if (!post.html || !post.title) return res.status(400).json({ error: 'post needs a title and body first' });
  const url = post.publishedUrl || `${(blogUrlFor(req.user.id, post.blogId) || 'https://yourblog.blogspot.com').replace(/\/$/, '')}/2026/11/preview-slug.html`;
  const { repurposePost } = await loadRepurpose();
  const firstImg = (post.html.match(/<img\b[^>]*\bsrc\s*=\s*["']([^"']+)["']/i) || [])[1];
  const out = repurposePost({ title: post.title, url, html: post.html, imageUrl: firstImg });
  res.json({ url, preview: !post.publishedUrl, ...out });
});

// Share kit: three title variants, a two-sentence summary, the canonical link and
// the communities that fit this post. Text only - every route in the kit is a
// manual act the user performs, never a post this server makes.
router.get('/posts/:id/share-kit', requireAuth, async (req, res) => {
  const post = await getPost(req, res);
  if (!post) return;
  if (!post.title || !post.html) return res.status(400).json({ error: 'post_needs_title_and_body' });
  const blog = db.prepare('SELECT name, url FROM blogs WHERE id = ? AND user_id = ?').get(post.blogId, req.user.id) || {};
  const kit = buildShareKit({
    title: post.title,
    html: post.html,
    metaDescription: post.metaDescription,
    focusKeyword: post.focusKeyword,
    labels: post.labels,
    publishedUrl: post.publishedUrl || '',
    blogUrl: blog.url || '',
    blogName: blog.name || '',
  });
  res.json(kit);
});

// Inspect the exact payload that would be / was sent to Blogger (review + audit).
// What the publish gate will be given for this post, in one object. The Blogger payload never
// carries an image credit - it is the post Blogger receives - so a desk that read only that
// concluded its credit never left the form. This is the other half, and a refusal names one of
// these fields.
function gateInputsFor(post = {}) {
  const resolved = resolveImageSource({ stored: post.imageSource || null, html: post.html });
  const sources = Array.isArray(post.sources) ? post.sources : [];
  return {
    hero: (String(post.html || '').match(/<img[^>]*\bsrc=["']([^"']+)["']/i) || [])[1] || null,
    imageSource: resolved,
    description: post.metaDescription || '',
    descriptionChars: String(post.metaDescription || '').length,
    sources: sources.length,
    sourcesWithText: sources.filter((x) => x && String(x.text || '').trim()).length,
    focusKeyword: post.focusKeyword || '',
    labels: post.labels || '[]',
  };
}

router.get('/posts/:id/payload', requireAuth, async (req, res) => {
  const post = await drafts.get(req.user.id, req.params.id);
  if (!post) return res.status(404).json({ error: 'post_not_found' });
  const last = post.lastPayloadJson ? JSON.parse(post.lastPayloadJson) : null;
  // What the gate is given, next to what Blogger is given. The Blogger payload never carries
  // imageSource or a credit - it is the post Blogger receives - and a desk reading only that
  // concluded its credit never left the form. Two panels, one place.
  res.json({ ...(last || {}), gate: gateInputsFor(post) });
});

// --- Monetization readiness kit (AdSense checklist + legal page generator) ----
// Assemble everything known about a blog's published content: live posts from
// the provider plus local drafts that were published/dry-run published.
async function publishedContentFor(user, blogId) {
  let providerPosts = [];
  try {
    const data = await provider.listPosts(user, blogId, saveTokens(user.id));
    providerPosts = (data.items || []).map((p) => ({ title: p.title || '', url: p.url || '', content: p.content || '', status: 'published' }));
  } catch { /* provider unreachable - local rows still count */ }
  const local = (await drafts.listForBlog(user.id, String(blogId)))
    .filter((p) => p.status === 'published' || p.status === 'live_dry_run')
    .map((p) => ({ title: p.title, url: p.publishedUrl || '', content: p.html || '', status: p.status }));
  const seen = new Set(providerPosts.map((p) => p.url));
  return providerPosts.concat(local.filter((p) => !p.url || !seen.has(p.url)));
}

router.get('/blogs/:blogId/monetization', requireAuth, async (req, res) => {
  const blog = db.prepare('SELECT name, url FROM blogs WHERE id = ? AND user_id = ?').get(req.params.blogId, req.user.id);
  if (!blog) return res.status(404).json({ error: 'blog_not_found' });
  const posts = await publishedContentFor(req.user, req.params.blogId);
  // A legal page counts as present when Blogsmith published it or it already
  // exists on the live blog (provider pages.list, matched by title).
  const generated = db.prepare('SELECT kind, status, page_url AS pageUrl FROM monetization_pages WHERE blog_id = ? AND user_id = ?')
    .all(req.params.blogId, req.user.id);
  const pages = { privacy: false, about: false, disclosure: false };
  for (const g of generated) pages[g.kind] = true;
  try {
    const live = await provider.listPages(req.user, req.params.blogId, saveTokens(req.user.id));
    for (const p of live.items || []) {
      const t = String(p.title || '').toLowerCase();
      if (t.includes('privacy')) pages.privacy = true;
      if (t.includes('about')) pages.about = true;
      if (t.includes('disclosure')) pages.disclosure = true;
    }
  } catch { /* pages check best-effort */ }
  const checklist = money.adsenseChecklist({ blog, posts, pages });
  const affiliateLinks = posts.reduce((n, p) => n + money.findAffiliateLinks(p.content || '').length, 0);
  res.json({ checklist, pages, generated, affiliateLinks });
});

// Generate a legal page (privacy | about | disclosure) and publish it as a
// Blogger static page. Same honesty rule as posts: the real Blogger API is only
// called when PUBLISH_MODE=live; otherwise the exact payload is stored.
router.post('/blogs/:blogId/monetization/page', requireAuth, async (req, res) => {
  const { kind } = req.body || {};
  if (!money.PAGE_KINDS.includes(kind)) return res.status(400).json({ error: `kind must be one of: ${money.PAGE_KINDS.join(', ')}` });
  const blog = db.prepare('SELECT name, url FROM blogs WHERE id = ? AND user_id = ?').get(req.params.blogId, req.user.id);
  if (!blog) return res.status(404).json({ error: 'blog_not_found' });
  const page = money.generatePage(kind, {
    blogName: blog.name, blogUrl: blog.url, ownerName: req.user.name, email: req.user.email,
  });
  const payload = { kind: 'blogger#page', title: page.title, content: page.html };
  const willCallLive = provider.isGoogle() && config.livePublishingEnabled;
  try {
    let result;
    if (willCallLive) {
      result = await provider.insertPage(req.user, req.params.blogId, payload, saveTokens(req.user.id));
    } else if (provider.isGoogle()) {
      result = { dryRun: true, reason: 'PUBLISH_MODE is not "live" - payload built, nothing sent to Blogger.' };
    } else {
      result = await provider.insertPage(req.user, req.params.blogId, payload, saveTokens(req.user.id)); // demo provider
    }
    const status = willCallLive || !provider.isGoogle() ? 'published' : 'live_dry_run';
    db.prepare(`INSERT INTO monetization_pages (blog_id, user_id, kind, title, status, page_url, payload_json)
      VALUES (?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(blog_id, kind) DO UPDATE SET title=excluded.title, status=excluded.status,
        page_url=excluded.page_url, payload_json=excluded.payload_json, created_at=excluded.created_at`)
      .run(req.params.blogId, req.user.id, kind, page.title, status, result.url || null, JSON.stringify(payload));
    res.json({ ok: true, kind, title: page.title, status, url: result.url || null, dryRun: Boolean(result.dryRun), html: page.html });
  } catch (err) {
    res.status(502).json({ error: 'page_publish_failed', message: err.message });
  }
});

// The FTC disclosure snippet the editor inserts at the top of a post.
router.get('/monetize/disclosure-snippet', requireAuth, (req, res) => {
  res.json({ html: money.disclosureBlock() });
});

// --- Orphan-post detection ---------------------------------------------------
router.get('/blogs/:blogId/orphans', requireAuth, async (req, res) => {
  const blog = db.prepare('SELECT name, url FROM blogs WHERE id = ? AND user_id = ?').get(req.params.blogId, req.user.id);
  if (!blog) return res.status(404).json({ error: 'blog_not_found' });
  const posts = await publishedContentFor(req.user, req.params.blogId);
  const withUrls = posts.filter((p) => p.url);
  const graph = findOrphans({ posts: withUrls });
  res.json({
    total: graph.total,
    orphanCount: graph.orphans.length,
    orphans: graph.orphans,
    linked: graph.linked,
    noBody: withUrls.filter((p) => !p.content).map((p) => ({ title: p.title, url: p.url })),
  });
});

// --- Topic hubs ---------------------------------------------------------------

// A blog row is bookkeeping the app should own. A fresh instance that has never
// loaded the dashboard has no row for the blog, and every route that needs the blog's
// name or URL then answers blog_not_found - a button that only works because one box
// happens to have a row. Create the row on first use instead of assuming it exists.
async function ensureBlogRow(user, blogId, saveTokens) {
  const id = String(blogId);
  const existing = db.prepare('SELECT id, name, url FROM blogs WHERE id = ? AND user_id = ?').get(id, user.id);
  if (existing) return existing;
  let name = null;
  let url = null;
  try {
    const list = await provider.listBlogs(user, saveTokens);
    const hit = (list.items || []).find((b) => String(b.id) === id);
    if (hit) { name = hit.name || null; url = hit.url || null; }
  } catch (err) {
    console.warn('[blogs] could not read the blog list to fill a missing row:', err.message);
  }
  if (!url) url = `https://www.blogger.com/blog/posts/${id}`;
  db.prepare('INSERT OR IGNORE INTO blogs (id, user_id, name, url, provider, raw_json) VALUES (?,?,?,?,?,?)')
    .run(id, user.id, name, url, provider.isGoogle() ? 'google' : 'fake', '{}');
  return db.prepare('SELECT id, name, url FROM blogs WHERE id = ? AND user_id = ?').get(id, user.id);
}

// GET previews what each lane hub would look like from the live post list (no writes);
// POST rebuilds them now, for the dashboard button and for repairing a page by hand.
router.get('/blogs/:blogId/hubs', requireAuth, async (req, res) => {
  try {
    const blog = await ensureBlogRow(req.user, req.params.blogId, saveTokens(req.user.id));
    const list = await provider.listPosts(req.user, req.params.blogId, saveTokens(req.user.id));
    const pages = await provider.listPages(req.user, req.params.blogId, saveTokens(req.user.id));
    const posts = (list.items || []).filter((p) => p.url);
    const items = hubs.LANES.map((lane) => {
      const lanePosts = hubs.pickLanePosts(posts, lane);
      const page = (pages.items || []).find((pg) => {
        const match = hubs.laneForPageTitle(pg.title);
        return match && match.key === lane.key;
      });
      return {
        lane: lane.key,
        label: lane.label,
        pageTitle: lane.pageTitle,
        pageUrl: (page && page.url) || null,
        pageId: (page && page.id) || null,
        posts: lanePosts.map((p) => ({ title: p.title, url: p.url, published: p.published, summary: p.summary })),
        html: hubs.buildHubHtml({ lane, posts: lanePosts, blogUrl: blog.url, blogName: blog.name }),
      };
    });
    res.json({ blogId: req.params.blogId, lanes: items });
  } catch (err) {
    res.status(502).json({ error: 'hubs_read_failed', message: err.message });
  }
});

router.post('/blogs/:blogId/hubs/sync', requireAuth, async (req, res) => {
  const blog = await ensureBlogRow(req.user, req.params.blogId, saveTokens(req.user.id));
  const willCallLive = provider.isGoogle() && !config.livePublishingEnabled;
  if (willCallLive) {
    return res.status(409).json({ error: 'publish_mode_dry_run', message: 'PUBLISH_MODE is not "live" - hubs are built, not written.' });
  }
  const results = await syncLaneHubs(req.user, req.params.blogId, saveTokens(req.user.id), { blogUrl: blog.url, blogName: blog.name });
  const failed = results.filter((r) => r.status === 'error');
  res.status(failed.length ? 502 : 200).json({ ok: !failed.length, blogId: req.params.blogId, hubs: results });
});

module.exports = router;
module.exports.assertPublishGate = assertPublishGate;
module.exports.setLivePostSource = setLivePostSource;
module.exports.heldAsDraft = heldAsDraft;
module.exports.gateInputsFor = gateInputsFor;
module.exports.staleDraftDifference = staleDraftDifference;
module.exports.bodyStats = bodyStats;
module.exports.runPublish = runPublish;
module.exports.creditFromCaption = creditFromCaption;
module.exports.resolveImageSource = resolveImageSource;
module.exports.bloggerPostState = bloggerPostState;
module.exports.publishHeldDraft = publishHeldDraft;
