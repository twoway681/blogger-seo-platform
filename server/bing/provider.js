'use strict';
// Bing submission policy: the one place that decides what gets sent to Bing, how
// much of the daily allowance it uses, and what gets recorded.
//
// Why this exists at all: Google offers no way to ask for a blog post to be
// indexed (the Indexing API covers only JobPosting and livestream pages), while
// Bing publishes a real URL Submission API. IndexNow - Microsoft's preferred path -
// needs a UTF-8 key file on the same host, which a .blogspot.com blog cannot serve,
// so the URL Submission API is the only route open to a Blogger blog.
//
// Docs: https://www2.bing.com/webmasters/help/url-submission-62f2860b
//       https://learn.microsoft.com/en-us/bingwebmaster/getting-access

const config = require('../config');
const db = require('../db');
const drafts = require('../posts/repo');
const client = require('./client');

const MAX_BATCH = 500; // documented batch ceiling for SubmitUrlBatch

function apiOptions() {
  return {
    apiKey: config.bing.apiKey,
    baseUrl: config.bing.baseUrl,
    fetchImpl: config.bing.fetchImpl || undefined,
  };
}

function configured() {
  return Boolean(config.bing.apiKey);
}

function enabled() {
  return configured() && config.bing.submit !== false;
}

// --- URL normalisation ------------------------------------------------------
// Bing wants exact, absolute URLs. Fragments never identify a page, so drop them.
function normalizeUrl(raw) {
  try {
    const u = new URL(String(raw));
    if (!/^https?:$/.test(u.protocol)) return null;
    u.hash = '';
    return u.toString();
  } catch {
    return null;
  }
}

function normalizeSite(raw) {
  const u = normalizeUrl(raw);
  if (!u) return '';
  const parsed = new URL(u);
  if (!parsed.pathname.endsWith('/')) parsed.pathname += '/';
  parsed.search = '';
  return parsed.toString();
}

function hostOf(raw) {
  try { return new URL(String(raw)).host.toLowerCase(); } catch { return ''; }
}

// A submission is only valid for the site it was submitted against: same host, and
// same path branch when the property is a branch rather than a whole host.
function belongsToSite(url, siteUrl) {
  try {
    const target = new URL(url);
    const site = new URL(siteUrl);
    if (target.host.toLowerCase() !== site.host.toLowerCase()) return false;
    const prefix = site.pathname.endsWith('/') ? site.pathname : `${site.pathname}/`;
    return target.pathname.startsWith(prefix);
  } catch {
    return false;
  }
}

// --- Bookkeeping ------------------------------------------------------------
function saveSite({ userId, blogId, siteUrl, verified, error = null }) {
  db.prepare(`INSERT INTO bing_sites (blog_id, user_id, site_url, verified, last_error, updated_at)
    VALUES (?, ?, ?, ?, ?, datetime('now'))
    ON CONFLICT(blog_id) DO UPDATE SET site_url=excluded.site_url, verified=excluded.verified,
      last_error=excluded.last_error, updated_at=excluded.updated_at`)
    .run(blogId, userId, siteUrl, verified ? 1 : 0, error);
}

function saveQuota(siteUrl, quota) {
  const daily = quota && Number.isFinite(quota.DailyQuota) ? quota.DailyQuota : null;
  const monthly = quota && Number.isFinite(quota.MonthlyQuota) ? quota.MonthlyQuota : null;
  db.prepare(`UPDATE bing_sites SET daily_remaining=?, monthly_remaining=?, quota_checked_at=datetime('now')
    WHERE site_url=?`).run(daily, monthly, siteUrl);
  return { dailyRemaining: daily, monthlyRemaining: monthly, checkedAt: new Date().toISOString() };
}

function siteRow(blogId, userId) {
  return db.prepare('SELECT blog_id AS blogId, site_url AS siteUrl, verified, daily_remaining AS dailyRemaining, monthly_remaining AS monthlyRemaining, quota_checked_at AS quotaCheckedAt, last_error AS lastError, updated_at AS updatedAt FROM bing_sites WHERE blog_id = ? AND user_id = ?')
    .get(blogId, userId) || null;
}

function record({ userId, blogId, siteUrl, url, reason, status, httpStatus, batchId, message, postUpdatedAt }) {
  db.prepare(`INSERT INTO bing_submissions (url, blog_id, user_id, site_url, reason, status, http_status, batch_id, message, post_updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
    .run(url, blogId, userId, siteUrl, reason || null, status, httpStatus || null, batchId || null, message || null, postUpdatedAt || null);
}

function recentlySubmitted(url) {
  const row = db.prepare(`SELECT created_at AS createdAt FROM bing_submissions
    WHERE url = ? AND status = 'submitted' ORDER BY created_at DESC LIMIT 1`).get(url);
  if (!row) return false;
  const at = Date.parse(`${String(row.createdAt).replace(' ', 'T')}Z`);
  if (!Number.isFinite(at)) return false;
  return Date.now() - at < config.bing.debounceMinutes * 60_000;
}

function recentSubmissions(blogId, userId, limit = 10) {
  return db.prepare(`SELECT url, status, http_status AS httpStatus, reason, message, created_at AS createdAt
    FROM bing_submissions WHERE blog_id = ? AND user_id = ? ORDER BY id DESC LIMIT ?`)
    .all(blogId, userId, limit);
}

// --- Site resolution --------------------------------------------------------
// The siteUrl Bing accepts is the one on the verified property, not whatever we
// guess from the blog. Ask for the account's sites and match on host.
async function resolveSite({ userId, blogId, blogUrl }) {
  if (!configured()) throw new Error('BING_API_KEY is not set - add it to the environment to submit to Bing.');
  const candidate = normalizeSite(config.bing.siteUrl || blogUrl || '');
  if (!candidate) throw new Error('No blog URL to match against Bing Webmaster Tools.');
  const sites = await client.getUserSites(apiOptions());
  const match = (sites || []).find((s) => hostOf(s && s.Url) === hostOf(candidate));
  if (!match) {
    saveSite({ userId, blogId, siteUrl: candidate, verified: false, error: 'not_in_bing_webmaster_tools' });
    throw new Error(`Bing Webmaster Tools has no property for ${hostOf(candidate)}. Add it there first - "Import from Google Search Console" verifies it in one step.`);
  }
  const siteUrl = normalizeSite(match.Url) || candidate;
  const verified = Boolean(match.IsVerified);
  saveSite({ userId, blogId, siteUrl, verified, error: verified ? null : 'not_verified' });
  return { siteUrl, verified };
}

async function getQuota({ userId, blogId, siteUrl, blogUrl }) {
  const site = siteUrl || (await resolveSite({ userId, blogId, blogUrl })).siteUrl;
  const quota = await client.getUrlSubmissionQuota(site, apiOptions());
  return { siteUrl: site, ...saveQuota(site, quota) };
}

// --- Submission -------------------------------------------------------------
// Never throws for expected conditions (no key, unverified site, empty quota):
// callers are publishing pipelines that must not fail because Bing is unhappy.
async function submitUrls({ userId, blogId, blogUrl, siteUrl, urls, reason = 'manual', force = false, postUpdatedAt = null }) {
  if (!enabled()) {
    return { ok: false, skipped: 'not_configured', submitted: [], dropped: [], note: 'BING_API_KEY is not set.' };
  }
  let site = siteUrl || '';
  if (!site) {
    const resolved = await resolveSite({ userId, blogId, blogUrl });
    if (!resolved.verified) {
      return { ok: false, skipped: 'site_not_verified', siteUrl: resolved.siteUrl, submitted: [], dropped: [] };
    }
    site = resolved.siteUrl;
  }

  const seen = new Set();
  const accepted = [];
  const dropped = [];
  for (const raw of urls || []) {
    const url = normalizeUrl(raw);
    if (!url) { dropped.push({ url: String(raw), reason: 'invalid' }); continue; }
    if (!belongsToSite(url, site)) { dropped.push({ url, reason: 'off_site' }); continue; }
    if (seen.has(url)) continue;
    seen.add(url);
    if (!force && recentlySubmitted(url)) { dropped.push({ url, reason: 'debounced' }); continue; }
    accepted.push(url);
  }
  if (!accepted.length) return { ok: true, siteUrl: site, submitted: [], dropped };

  let quota = null;
  let quotaError = null;
  try { quota = await getQuota({ userId, blogId, siteUrl: site }); } catch (err) { quotaError = err.message; }

  let queue = accepted;
  if (quota && Number.isFinite(quota.dailyRemaining)) {
    if (quota.dailyRemaining <= 0) {
      for (const url of accepted) record({ userId, blogId, siteUrl: site, url, reason, status: 'skipped', message: 'quota_exhausted', postUpdatedAt });
      return { ok: false, siteUrl: site, submitted: [], dropped, quota, skipped: 'quota_exhausted' };
    }
    if (accepted.length > quota.dailyRemaining) {
      const keep = accepted.slice(0, quota.dailyRemaining);
      for (const url of accepted.slice(quota.dailyRemaining)) {
        dropped.push({ url, reason: 'over_quota' });
        record({ userId, blogId, siteUrl: site, url, reason, status: 'skipped', message: 'over_quota', postUpdatedAt });
      }
      queue = keep;
    }
  }

  const submitted = [];
  const errors = [];
  for (let i = 0; i < queue.length; i += MAX_BATCH) {
    const chunk = queue.slice(i, i + MAX_BATCH);
    const batchId = `bing_${Date.now().toString(36)}_${i / MAX_BATCH + 1}`;
    try {
      await client.submitUrlBatch(site, chunk, apiOptions());
      for (const url of chunk) record({ userId, blogId, siteUrl: site, url, reason, status: 'submitted', httpStatus: 200, batchId, postUpdatedAt });
      submitted.push(...chunk);
    } catch (err) {
      for (const url of chunk) record({ userId, blogId, siteUrl: site, url, reason, status: 'error', httpStatus: err.status, batchId, message: err.message, postUpdatedAt });
      errors.push({ urls: chunk, status: err.status || 0, message: err.message });
    }
  }
  return { ok: !errors.length, siteUrl: site, submitted, dropped, errors, quota, quotaError };
}

// Called from the publish flow. Returns a small summary for the API response and
// never throws - a Bing outage must not fail a publish that already succeeded.
async function afterPublish({ userId, blogId, blogUrl, url, postUpdatedAt }) {
  if (!enabled()) return { skipped: 'not_configured' };
  try {
    const site = await resolveSite({ userId, blogId, blogUrl });
    if (!site.verified) return { skipped: 'site_not_verified', siteUrl: site.siteUrl };
    const res = await submitUrls({ userId, blogId, siteUrl: site.siteUrl, urls: [url], reason: 'publish', postUpdatedAt });
    return {
      siteUrl: site.siteUrl,
      submitted: res.submitted,
      dropped: res.dropped,
      quota: res.quota || null,
      error: res.errors && res.errors.length ? res.errors[0].message : null,
      skipped: res.skipped || null,
    };
  } catch (err) {
    return { error: err.message };
  }
}

// Published posts whose current version has never been accepted by Bing: new posts
// after a failed submit, scheduled posts that went live on their own, and posts
// edited since the last submission. This is what makes the pipeline self-healing.
// Drafts live in object storage now, so the candidate list comes from the posts
// repo rather than SQL.
async function pendingUrls({ userId, blogId }) {
  const posts = await drafts.listForBlog(userId, blogId);
  const candidates = posts
    .filter((p) => p.publishedUrl && (p.status === 'published' || p.status === 'live_dry_run'))
    .map((p) => ({ url: p.publishedUrl, updatedAt: p.updatedAt }));
  if (!candidates.length) return [];
  const accepted = db.prepare(`SELECT url, post_updated_at AS postUpdatedAt FROM bing_submissions
    WHERE user_id = ? AND blog_id = ? AND status = 'submitted' AND post_updated_at IS NOT NULL`).all(userId, blogId);
  const newest = new Map();
  for (const row of accepted) {
    const prev = newest.get(row.url);
    if (!prev || String(row.postUpdatedAt) > String(prev)) newest.set(row.url, row.postUpdatedAt);
  }
  // Timestamps arrive in two shapes (SQLite 'YYYY-MM-DD HH:MM:SS' from older rows and
  // ISO from the object store), so compare them as instants, not strings.
  const at = (v) => {
    if (!v) return 0;
    const ms = Date.parse(String(v).includes('T') ? v : String(v).replace(' ', 'T') + 'Z');
    return Number.isFinite(ms) ? ms : 0;
  };
  return candidates
    .filter((c) => {
      const seen = newest.get(c.url);
      return !seen || at(c.updatedAt) > at(seen);
    })
    .sort((a, b) => String(a.updatedAt).localeCompare(String(b.updatedAt)));
}

async function submitSitemap({ userId, blogId, blogUrl, siteUrl, sitemapUrl }) {
  if (!enabled()) return { ok: false, skipped: 'not_configured' };
  const site = siteUrl || (await resolveSite({ userId, blogId, blogUrl })).siteUrl;
  const feed = sitemapUrl || `${site}sitemap.xml`;
  await client.submitSitemap(site, feed, apiOptions());
  return { ok: true, siteUrl: site, sitemapUrl: feed };
}

module.exports = {
  MAX_BATCH,
  configured,
  enabled,
  normalizeUrl,
  normalizeSite,
  belongsToSite,
  resolveSite,
  getQuota,
  submitUrls,
  submitSitemap,
  afterPublish,
  pendingUrls,
  recentSubmissions,
  siteRow,
};
