#!/usr/bin/env node
// The day-7 performance report: one pass, idempotent, writes files.
//
//   node scripts/weekly-report.mjs --dry-run                      # data through today
//   node scripts/weekly-report.mjs                                # the closed week (13-19 Dec)
//   node scripts/weekly-report.mjs --out reports/2026-12-19
//
// Sources, in the order they are tried, per metric:
//   1. the live blog (feed, sitemap, sitemap-pages, each post page)  - no credentials
//   2. the Blogger API + Search Console API, when a Google token is configured
//      (--token, or GOOGLE_ACCESS_TOKEN, or a refresh token: GOOGLE_REFRESH_TOKEN
//      with GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET)
//   3. the daily Search Console snapshot JSONL written by scripts/sc-snapshot.js
//      (--snapshot-file, default data/sc-snapshots.jsonl)
//   4. the publish ledger (--ledger-json from scripts/publish-ledger.js, or
//      --ledger-csv in the schema from docs/performance-report.md)
//   5. git log for what changed each day, and optionally the test suite
//
// Anything a source cannot answer is reported as a status, never as 0. See
// docs/performance-report.md.
//
// The send is deliberately not in this script. The report is a document; delivery is
// a separate, authorized step.

import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const assemble = require('../server/report/assemble.js');
const render = require('../server/report/render.js');
const { STATUS, metric } = require('../server/report/status.js');
const { analyzePost } = require('../server/seo/analyzer.js');

const ROOT = path.join(path.dirname(new URL(import.meta.url).pathname), '..');

// ---------------------------------------------------------------------------
// Arguments

const argv = process.argv.slice(2);
function flag(name) { return argv.includes(`--${name}`); }
function value(name, fallback = null) {
  const i = argv.indexOf(`--${name}`);
  return i >= 0 && argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[i + 1] : fallback;
}

const DRY = flag('dry-run');
const BLOG = (value('blog', 'https://blogsmithai.blogspot.com')).replace(/\/$/, '');
// The plan the owner was given covers 13-19 December: 14 AI posts at two a day. The
// three posts published on 12 December were the launch, so they sit outside the window
// and are reported as a baseline rather than counted toward the 14.
const SINCE = value('since', '2026-12-13');
const UNTIL = value('until', '2026-12-19');
const LAUNCH_SINCE = value('launch-since', '2026-12-12');
const OUT_DIR = value('out', path.join(ROOT, 'reports', '2026-12-19'));
const SNAPSHOT_FILE = value('snapshot-file', path.join(ROOT, 'data', 'sc-snapshots.jsonl'));
const LEDGER_CSV = value('ledger-csv');
const LEDGER_JSON = value('ledger-json');
// The first-party reader counter's rollup, written by scripts/stats-rollup.mjs.
// It is a file rather than a live read for the same reason the ledger is: this script
// must be able to build the report from a laptop that has no Blob token.
const READERS_JSON = value('readers-json');
// The app's own record of every publish attempt: focus keyword, the score it had at
// publish time, and the status. This is the source the per-post table is built from;
// the ledger is only an extra.
const PUBLISH_DB = value('publish-db', process.env.PUBLISH_DB || (process.env.DATA_DIR ? path.join(process.env.DATA_DIR, 'app.db') : ''));
const REPO = value('repo', ROOT);
const RUN_TESTS = flag('tests');
const JSON_OUT = flag('json');

const GENERATED_AT = new Date().toISOString();
const TODAY_IST = assemble.istDay(GENERATED_AT);
// A dry run stops at today: the report must not claim days that have not happened.
const EFFECTIVE_UNTIL = DRY && TODAY_IST < UNTIL ? TODAY_IST : UNTIL;
const WINDOW = {
  since: SINCE,
  until: UNTIL,
  effectiveUntil: EFFECTIVE_UNTIL,
  complete: EFFECTIVE_UNTIL === UNTIL,
  launchSince: LAUNCH_SINCE,
};

const sources = [];
function noteSource(id, kind, available, detail) {
  sources.push({ id, kind, available, detail });
}

// ---------------------------------------------------------------------------
// Small fetch helper: follows redirects (Blogger 302s to the same URL), times out,
// and never throws for a single bad page.

async function get(url, { json = false, headers = {}, timeout = 20000 } = {}) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeout);
  try {
    const res = await fetch(url, { headers: { 'User-Agent': 'blogsmith-report/1.0', ...headers }, signal: ctrl.signal, redirect: 'follow' });
    const text = await res.text();
    if (!res.ok) return { ok: false, status: res.status, text };
    if (json) {
      try { return { ok: true, status: res.status, json: JSON.parse(text), text }; } catch (err) { return { ok: false, status: res.status, text, error: 'unparsable JSON' }; }
    }
    return { ok: true, status: res.status, text, finalUrl: res.url };
  } catch (err) {
    return { ok: false, error: err.message };
  } finally {
    clearTimeout(timer);
  }
}

// ---------------------------------------------------------------------------
// 1. The live blog: what exists, when, and what the pages say about themselves.

function sitemapLocs(xml) {
  return [...String(xml || '').matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1].trim());
}

async function collectBlog() {
  const feed = [];
  for (let start = 1; start <= 451; start += 150) {
    const r = await get(`${BLOG}/feeds/posts/default?alt=json&max-results=150&start-index=${start}`, { json: true });
    if (!r.ok || !r.json || !r.json.feed || !r.json.feed.entry) break;
    feed.push(...r.json.feed.entry);
    if (r.json.feed.entry.length < 150) break;
  }
  const pagesFeed = await get(`${BLOG}/feeds/pages/default?alt=json&max-results=150`, { json: true });
  const pages = pagesFeed.ok && pagesFeed.json && pagesFeed.json.feed && pagesFeed.json.feed.entry ? pagesFeed.json.feed.entry : [];

  const sitemap = await get(`${BLOG}/sitemap.xml`);
  const pagesSitemap = await get(`${BLOG}/sitemap-pages.xml`);
  noteSource('blog-feed', 'public HTTP', feed.length > 0, `${feed.length} posts and ${pages.length} pages from the Blogger feed`);
  noteSource('blog-sitemap', 'public HTTP', sitemap.ok, sitemap.ok ? `${sitemapLocs(sitemap.text).length} URLs in sitemap.xml` : `sitemap.xml fetch failed (${sitemap.error || sitemap.status})`);

  const blogHost = new URL(BLOG).host.replace(/^www\./, '');
  const blogName = (feed[0] && feed[0].title && feed[0].title.$t) ? undefined : undefined;

  const posts = [];
  const launch = [];
  for (const entry of feed) {
    const published = entry.published && entry.published.$t;
    const url = (entry.link || []).find((l) => l.rel === 'alternate');
    if (!published || !url) continue;
    const day = assemble.istDay(published);
    // The launch baseline: published after the blog opened and before the plan window.
    // Kept as its own list so the blog-wide total can include them without the plan
    // count ever picking them up.
    if (day && LAUNCH_SINCE && day >= LAUNCH_SINCE && day < SINCE) {
      launch.push({
        title: (entry.title && entry.title.$t) || '',
        url: url.href,
        published,
        labels: (entry.category || []).map((c) => c.term),
        content: (entry.content && entry.content.$t) || (entry.summary && entry.summary.$t) || '',
      });
      continue;
    }
    if (!assemble.inWindow(published, WINDOW.since, WINDOW.effectiveUntil)) continue;
    const content = (entry.content && entry.content.$t) || (entry.summary && entry.summary.$t) || '';
    const title = (entry.title && entry.title.$t) || '';
    const labels = (entry.category || []).map((c) => c.term);
    const metrics = assemble.bodyMetrics(content, url.href, blogHost);
    posts.push({
      id: entry.id && entry.id.$t,
      title,
      url: url.href,
      published,
      updated: entry.updated && entry.updated.$t,
      labels,
      ...metrics,
      content,
      internalLinksIn: 0,
      seoScore: null,
      focusKeyword: null,
      seoNote: 'not computed',
      page: null,
    });
  }

  // Internal links in: the reverse of the out-links across the window's posts.
  for (const p of posts) {
    for (const target of p.internalLinkTargets) {
      const hit = posts.find((q) => q.url.replace(/[#?].*$/, '') === target.replace(/[#?].*$/, ''));
      if (hit) hit.internalLinksIn += 1;
    }
  }

  // Each post page, for the page-level checks (canonical, og:image). These are the
  // facts URL Inspection would corroborate when Search Console is available.
  for (const p of posts) {
    let r = await get(p.url);
    // Blogger answers a burst of requests with a 429 interstitial. Retry, and if it
    // still refuses, record the page as unverified: an unchecked page is not a page
    // with a missing canonical.
    for (let attempt = 0; attempt < 2 && (r.error || (r.finalUrl && r.finalUrl.includes('/sorry/')) || r.status === 429); attempt += 1) {
      await new Promise((res) => setTimeout(res, 2500 * (attempt + 1)));
      r = await get(p.url);
    }
    await new Promise((res) => setTimeout(res, 1200));
    if (r.error || !r.ok || (r.finalUrl && r.finalUrl.includes('/sorry/'))) {
      p.page = { unverified: r.error || (r.status === 429 ? 'HTTP 429 (rate limited by Blogger)' : `HTTP ${r.status}`) };
      continue;
    }
    const canonicals = [...r.text.matchAll(/<link\b[^>]*rel=['"]canonical['"][^>]*>/gi)].map((m) => {
      const h = m[0].match(/href\s*=\s*['"]([^'"]*)['"]/i);
      return h ? h[1] : '';
    });
    const og = r.text.match(/<meta\b[^>]*property=['"]og:image['"][^>]*>/i);
    p.page = {
      httpStatus: r.status || null,
      canonicalCount: canonicals.length,
      canonical: canonicals[0] || null,
      canonicalIsSelf: canonicals.length === 1 && canonicals[0].replace(/\/$/, '') === p.url.replace(/\/$/, ''),
      ogImage: Boolean(og),
    };
  }

  const urls = sitemap.ok ? sitemapLocs(sitemap.text) : null;
  const postUrls = posts.map((p) => p.url);
  return {
    feedCount: feed.length,
    posts,
    launch,
    pages: pages.map((e) => ({
      title: (e.title && e.title.$t) || '',
      url: ((e.link || []).find((l) => l.rel === 'alternate') || {}).href || '',
      published: e.published && e.published.$t,
    })),
    blogName,
    sitemap: {
      urls,
      pagesSitemap: pagesSitemap.ok ? { urls: sitemapLocs(pagesSitemap.text) } : null,
      missingFromSitemap: urls ? postUrls.filter((u) => !urls.includes(u)) : null,
      rows: null,
      fetchedByGoogle: undefined,
    },
  };
}

// ---------------------------------------------------------------------------
// 2. Google: Blogger API and Search Console, when a token is available.

async function accessToken() {
  if (value('token')) return value('token');
  if (process.env.GOOGLE_ACCESS_TOKEN) return process.env.GOOGLE_ACCESS_TOKEN;
  const rt = process.env.GOOGLE_REFRESH_TOKEN;
  const id = process.env.GOOGLE_CLIENT_ID;
  const secret = process.env.GOOGLE_CLIENT_SECRET;
  if (!rt || !id || !secret) return null;
  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ client_id: id, client_secret: secret, refresh_token: rt, grant_type: 'refresh_token' }),
  });
  const j = await res.json().catch(() => ({}));
  if (!j.access_token) {
    noteSource('google-token', 'OAuth', false, `refresh failed: ${(j.error_description || j.error || 'no access_token')}`);
    return null;
  }
  return j.access_token;
}

async function googleGet(token, url) {
  const r = await get(url, { headers: { Authorization: `Bearer ${token}` }, json: true });
  if (!r.ok) throw new Error(r.error || `HTTP ${r.status}${r.text ? ': ' + String(r.text).slice(0, 200) : ''}`);
  return r.json;
}

async function googlePost(token, url, body) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 30000);
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: ctrl.signal,
    });
    const text = await res.text();
    let json = null;
    try { json = JSON.parse(text); } catch (err) { /* keep text */ }
    return { ok: res.ok, status: res.status, json, text };
  } finally {
    clearTimeout(timer);
  }
}

async function collectGoogle(token, blogHost) {
  const out = { posts: null, pages: null, pageviews: null, coverage: null, sitemap: null, search: null, blogId: null, siteUrl: null };
  if (!token) {
    noteSource('google-api', 'Blogger API v3 + Search Console API', false, 'no Google token in this environment (--token, GOOGLE_ACCESS_TOKEN, or GOOGLE_REFRESH_TOKEN + client id/secret)');
    return out;
  }

  // M0: the blog and the Search Console property.
  let blogs = null;
  try {
    blogs = await googleGet(token, 'https://www.googleapis.com/blogger/v3/users/self/blogs');
  } catch (err) {
    noteSource('google-blogger', 'Blogger API v3', false, `blogs list failed: ${err.message}`);
  }
  const blog = blogs && blogs.items ? blogs.items.find((b) => String(b.url).replace(/\/$/, '') === BLOG) : null;
  if (blog) {
    out.blogId = blog.id;
    out.blogName = blog.name;
    noteSource('google-blogger', 'Blogger API v3', true, `blog ${blog.id}, ${blog.posts && blog.posts.totalItems} posts, ${blog.pages && blog.pages.totalItems} pages`);

    // M1: the authoritative post inventory, including bodies and publish times.
    try {
      const list = await googleGet(token, `https://www.googleapis.com/blogger/v3/blogs/${blog.id}/posts?status=live&fetchBodies=true&maxResults=100&orderBy=published`);
      out.posts = (list.items || []).map((p) => ({ id: p.id, title: p.title, url: p.url, published: p.published, updated: p.updated, content: p.content, labels: p.labels || [] }));
    } catch (err) {
      noteSource('google-blogger-posts', 'Blogger API v3', false, `posts.list failed: ${err.message}`);
    }
    try {
      const pages = await googleGet(token, `https://www.googleapis.com/blogger/v3/blogs/${blog.id}/pages?fetchBodies=false&maxResults=100`);
      out.pages = (pages.items || []).map((p) => ({ id: p.id, title: p.title, url: p.url, published: p.published }));
    } catch (err) { /* pages are a nice-to-have */ }

    // M5: total pageviews. Totals only: no per-day, no per-post in the API.
    try {
      const pv = {};
      for (const range of ['all', '7DAYS', '30DAYS']) {
        const r = await googleGet(token, `https://www.googleapis.com/blogger/v3/blogs/${blog.id}/pageviews?range=${range}`);
        pv[range] = Number(((r.counts || [])[0] || {}).count);
      }
      out.pageviews = pv;
    } catch (err) {
      noteSource('google-pageviews', 'Blogger API v3', false, `pageviews.get failed: ${err.message}`);
    }
  } else if (blogs) {
    noteSource('google-blogger', 'Blogger API v3', false, `blog ${BLOG} is not in the token's blog list`);
  }

  // Search Console: the property the token can read.
  let siteUrl = null;
  try {
    const sites = await googleGet(token, 'https://www.googleapis.com/webmasters/v3/sites');
    const entries = sites.siteEntry || [];
    const match = entries.find((s) => s.siteUrl.replace(/\/$/, '') === BLOG) || entries.find((s) => s.siteUrl.startsWith('sc-domain:'));
    siteUrl = match ? match.siteUrl : null;
    out.siteUrl = siteUrl;
    noteSource('google-searchconsole', 'Search Console API', Boolean(siteUrl), siteUrl ? `property ${siteUrl}` : 'no matching Search Console property for this token');
  } catch (err) {
    noteSource('google-searchconsole', 'Search Console API', false, `sites list failed: ${err.message}`);
  }
  if (!siteUrl) return out;

  const enc = encodeURIComponent(siteUrl);
  const win = { startDate: WINDOW.since, endDate: WINDOW.effectiveUntil };

  // M7: index state per URL.
  const urls = (out.posts || []).map((p) => p.url).filter((u) => assemble.inWindow((out.posts || []).find((p) => p.url === u).published, WINDOW.since, WINDOW.effectiveUntil));
  const coverageRows = [];
  for (const url of urls) {
    const r = await googlePost(token, 'https://searchconsole.googleapis.com/v1/urlInspection/index:inspect', { inspectionUrl: url, siteUrl, languageCode: 'en-US' });
    const st = (r.json && r.json.inspectionResult && r.json.inspectionResult.indexStatusResult) || {};
    const rr = (r.json && r.json.inspectionResult && r.json.inspectionResult.richResultsResult) || {};
    coverageRows.push({
      url,
      capturedAt: GENERATED_AT,
      coverageState: st.coverageState || null,
      verdict: st.verdict || null,
      lastCrawlTime: st.lastCrawlTime || null,
      pageFetchState: st.pageFetchState || null,
      googleCanonical: st.googleCanonical || null,
      userCanonical: st.userCanonical || null,
      richResults: rr.verdict || null,
      error: r.ok ? null : (r.json && r.json.error ? r.json.error.message : `HTTP ${r.status}`),
    });
    await new Promise((res) => setTimeout(res, 120)); // stay well under 600/min
  }
  if (coverageRows.length) {
    out.coverage = coverageRows;
    noteSource('google-inspection', 'Search Console URL Inspection', true, `${coverageRows.length} URLs inspected`);
  }

  // M8: sitemaps.
  try {
    const sm = await googleGet(token, `https://www.googleapis.com/webmasters/v3/sites/${enc}/sitemaps`);
    out.sitemap = (sm.sitemap || []).map((s) => ({
      path: s.path,
      lastSubmitted: s.lastSubmitted,
      lastDownloaded: s.lastDownloaded,
      isPending: s.isPending,
      submitted: s.contents && s.contents[0] ? Number(s.contents[0].submitted) : undefined,
      indexed: s.contents && s.contents[0] && s.contents[0].indexed !== undefined ? Number(s.contents[0].indexed) : undefined,
    }));
    noteSource('google-sitemaps', 'Search Console sitemaps', true, `${out.sitemap.length} sitemaps`);
  } catch (err) {
    noteSource('google-sitemaps', 'Search Console sitemaps', false, `sitemaps list failed: ${err.message}`);
  }

  // M9: search performance, all the shapes the report needs.
  const queries = {
    dailyAll: { ...win, dimensions: ['date'], type: 'web', dataState: 'all', rowLimit: 100 },
    dailyFinal: { ...win, dimensions: ['date'], type: 'web', dataState: 'final', rowLimit: 100 },
    byPage: { ...win, dimensions: ['page'], type: 'web', dataState: 'all', rowLimit: 500 },
    byQuery: { ...win, dimensions: ['query'], type: 'web', dataState: 'all', rowLimit: 100 },
    byCountryDevice: { ...win, dimensions: ['country', 'device'], type: 'web', dataState: 'all', rowLimit: 100 },
    discover: { ...win, dimensions: ['date'], type: 'discover', dataState: 'all', rowLimit: 100 },
    generativeAi: { ...win, dimensions: ['date'], type: 'web', scope: 'generativeAi', dataState: 'all', rowLimit: 100 },
    news: { ...win, dimensions: ['date'], type: 'news', dataState: 'all', rowLimit: 100 },
  };
  const results = {};
  for (const [key, body] of Object.entries(queries)) {
    const r = await googlePost(token, `https://www.googleapis.com/webmasters/v3/sites/${enc}/searchAnalytics/query`, body);
    results[key] = {
      ok: r.ok,
      status: r.status,
      rows: (r.json && r.json.rows) || [],
      firstIncompleteDate: r.json && r.json.metadata ? r.json.metadata.first_incomplete_date : null,
      error: r.ok ? null : (r.json && r.json.error ? r.json.error.message : `HTTP ${r.status}`),
    };
  }
  out.search = results;
  noteSource('google-searchanalytics', 'Search Console Search Analytics', results.dailyAll.ok, results.dailyAll.ok ? `${results.dailyAll.rows.length} daily rows (dataState=all)` : `query failed: ${results.dailyAll.error}`);
  return out;
}

// ---------------------------------------------------------------------------
// 3. The daily Search Console snapshot (scripts/sc-snapshot.js output).

function readSnapshots(file) {
  if (!file || !fs.existsSync(file)) return null;
  const rows = [];
  for (const line of fs.readFileSync(file, 'utf8').split('\n')) {
    if (!line.trim()) continue;
    try { rows.push(JSON.parse(line)); } catch (err) { /* skip a torn line */ }
  }
  if (!rows.length) return null;
  // Latest capture of each kind wins; the snapshot is append-only.
  const latest = (predicate) => rows.filter(predicate).sort((a, b) => String(b.capturedAt).localeCompare(String(a.capturedAt)))[0] || null;
  const latestAll = latest((r) => r.kind === 'searchAnalytics' && r.dataState === 'all');
  const latestFinal = latest((r) => r.kind === 'searchAnalytics' && r.dataState === 'final');
  const latestSitemaps = latest((r) => r.kind === 'sitemaps');
  const grant = latest((r) => r.kind === 'grantHealth');
  const inspections = new Map();
  for (const r of rows.filter((x) => x.kind === 'urlInspection').sort((a, b) => String(a.capturedAt).localeCompare(String(b.capturedAt)))) {
    inspections.set(r.url, r);
  }
  return { latestAll, latestFinal, latestSitemaps, grant, inspections: [...inspections.values()], count: rows.length };
}

// Search rows from the snapshot carry dimensions ['date','query','page'] together,
// so the daily, per-page and per-query views are all derived from the same rows.
function searchFromSnapshot(snap) {
  if (!snap || (!snap.latestAll && !snap.latestFinal)) return null;
  const rowsAll = snap.latestAll ? snap.latestAll.rows : [];
  const rowsFinal = snap.latestFinal ? snap.latestFinal.rows : [];
  const byDate = (rows) => {
    const map = new Map();
    for (const r of rows) {
      const date = r.keys && r.keys[0];
      if (!date) continue;
      const cur = map.get(date) || { impressions: 0, clicks: 0, positionWeighted: 0 };
      cur.impressions += r.impressions || 0;
      cur.clicks += r.clicks || 0;
      cur.positionWeighted += (r.position || 0) * (r.impressions || 0);
      map.set(date, cur);
    }
    return map;
  };
  const all = byDate(rowsAll);
  const final = byDate(rowsFinal);
  const provisional = [...all.keys()].filter((d) => !final.has(d));
  return {
    rowsAll, rowsFinal, all, final, provisional,
    capturedAt: snap.latestAll ? snap.latestAll.capturedAt : snap.latestFinal.capturedAt,
    window: snap.latestAll ? snap.latestAll.window : snap.latestFinal.window,
    grant: snap.grant,
  };
}

// ---------------------------------------------------------------------------
// 4. The publish ledger.

function readLedger() {
  if (LEDGER_JSON && fs.existsSync(LEDGER_JSON)) {
    try {
      const j = JSON.parse(fs.readFileSync(LEDGER_JSON, 'utf8'));
      const rows = Array.isArray(j) ? j : j.rows || [];
      noteSource('ledger-json', 'file', true, `${rows.length} ledger rows from ${LEDGER_JSON}`);
      return { available: true, rows, format: 'json' };
    } catch (err) {
      noteSource('ledger-json', 'file', false, `unreadable: ${err.message}`);
    }
  }
  if (LEDGER_CSV && fs.existsSync(LEDGER_CSV)) {
    const text = fs.readFileSync(LEDGER_CSV, 'utf8').trim();
    const lines = text.split('\n');
    const head = lines.shift().split(',').map((h) => h.trim());
    const rows = lines.filter(Boolean).map((line) => {
      const cells = [];
      let cur = '';
      let quoted = false;
      for (const ch of line) {
        if (ch === '"') { quoted = !quoted; continue; }
        if (ch === ',' && !quoted) { cells.push(cur); cur = ''; continue; }
        cur += ch;
      }
      cells.push(cur);
      return Object.fromEntries(head.map((h, i) => [h, (cells[i] || '').trim()]));
    });
    noteSource('ledger-csv', 'file', true, `${rows.length} ledger rows from ${LEDGER_CSV}`);
    return { available: true, rows, format: 'csv' };
  }
  noteSource('ledger', 'publish ledger', false, 'no ledger source passed (--ledger-json from scripts/publish-ledger.js, or --ledger-csv); the app\'s SQLite and Blob copies are not in this environment');
  return { available: false, rows: [] };
}

// ---------------------------------------------------------------------------
// 5. Platform history and the test suite.

function collectChanges() {
  try {
    const out = execFileSync('git', ['-C', REPO, 'log', `--since=${SINCE}T00:00:00+05:30`, `--until=${EFFECTIVE_UNTIL}T23:59:59+05:30`, '--pretty=format:%h|%ad|%s', '--date=iso'], { encoding: 'utf8' });
    noteSource('git-log', 'git', true, `${out.split('\n').filter(Boolean).length} commits in the window`);
    return out;
  } catch (err) {
    noteSource('git-log', 'git', false, `git log failed: ${err.message}`);
    return '';
  }
}

function collectCommit() {
  try {
    const sha = execFileSync('git', ['-C', REPO, 'rev-parse', '--short', 'HEAD'], { encoding: 'utf8' }).trim();
    const line = execFileSync('git', ['-C', REPO, 'log', '-1', '--pretty=%ad|%s', '--date=iso'], { encoding: 'utf8' }).trim();
    const [date, ...rest] = line.split('|');
    return { sha, date, subject: rest.join('|') };
  } catch (err) {
    return { sha: 'unknown', date: GENERATED_AT, subject: 'git unavailable' };
  }
}

function runTests() {
  if (!RUN_TESTS) {
    noteSource('tests', 'test suite', false, 'not run (pass --tests to run npm test and record the result)');
    return null;
  }
  try {
    const out = execFileSync('npm', ['test', '--silent'], { cwd: REPO, encoding: 'utf8', timeout: 600000, maxBuffer: 40 * 1024 * 1024 });
    const pass = (out.match(/# pass (\d+)/) || [])[1];
    const fail = (out.match(/# fail (\d+)/) || [])[1];
    const sha = collectCommit().sha;
    noteSource('tests', 'test suite', true, `${pass} passing, ${fail} failing at ${sha}`);
    return { passed: Number(pass || 0), failed: Number(fail || 0), commit: sha };
  } catch (err) {
    const out = `${err.stdout || ''}${err.stderr || ''}`;
    const pass = (out.match(/# pass (\d+)/) || [])[1];
    const fail = (out.match(/# fail (\d+)/) || [])[1];
    noteSource('tests', 'test suite', true, `${pass || '?'} passing, ${fail || '?'} failing (npm test exited ${err.status})`);
    return { passed: Number(pass || 0), failed: Number(fail === undefined ? 1 : fail), commit: collectCommit().sha };
  }
}

// ---------------------------------------------------------------------------
// Assemble the per-post rows: the blog gives the body and the page, the ledger gives
// what the app knew at publish time, the analyzer gives a re-score.

function mergePosts(blogPosts, googlePosts, ledger, records) {
  const byUrl = new Map();
  for (const p of googlePosts || []) {
    if (!assemble.inWindow(p.published, WINDOW.since, WINDOW.effectiveUntil)) continue;
    const m = assemble.bodyMetrics(p.content || '', p.url, new URL(BLOG).host);
    byUrl.set(p.url, {
      id: p.id, title: p.title, url: p.url, published: p.published, updated: p.updated,
      labels: p.labels || [], ...m, internalLinksIn: 0, seoScore: null, focusKeyword: null, page: null,
      inventorySource: 'Blogger API posts.list',
    });
  }
  const rows = byUrl.size ? [...byUrl.values()] : blogPosts;
  const merged = blogPosts.map((bp) => {
    const g = rows.find((r) => r.url === bp.url);
    return g ? { ...bp, ...g, page: bp.page } : bp;
  });
  const finalRows = merged.length ? merged : rows;

  // Internal links in, over the final set.
  for (const p of finalRows) { p.internalLinksIn = 0; p.relatedLinksIn = 0; }
  for (const p of finalRows) {
    for (const target of p.internalLinkTargets || []) {
      const hit = finalRows.find((q) => q.url.replace(/[#?].*$/, '') === target.replace(/[#?].*$/, ''));
      if (hit) hit.internalLinksIn += 1;
    }
    for (const target of p.relatedLinkTargets || []) {
      const hit = finalRows.find((q) => q.url.replace(/[#?].*$/, '') === target.replace(/[#?].*$/, ''));
      if (hit) hit.relatedLinksIn += 1;
    }
  }

  // The app's publish records: focus keyword, the score at publish time, the status.
  // Preferred over the ledger for the per-post table because it is the app's own record
  // of the attempt rather than a second, later export.
  if (records && records.available) {
    for (const p of finalRows) {
      const row = records.rows.find((r) => r.url && r.url === p.url);
      if (!row) continue;
      p.focusKeyword = row.focus_keyword || null;
      p.seoScoreAtPublish = row.seo_score === null || row.seo_score === undefined ? null : Number(row.seo_score);
      p.publishedAtRecord = row.published_at || null;
      p.recordStatus = row.status || null;
      p.recordSource = 'publish records';
      if (row.coverage_state) p.recordedCoverageState = row.coverage_state;
      if (row.indexing_requested !== null && row.indexing_requested !== undefined) p.indexingRequested = Boolean(row.indexing_requested);
    }
  }

  // Ledger: focus keyword, publish-time score, click time.
  if (ledger && ledger.available) {
    for (const p of finalRows) {
      const row = ledger.rows.find((r) => r.url === p.url) || ledger.rows.find((r) => r.blogger_post_id && String(r.blogger_post_id) === String(p.id));
      if (!row) continue;
      if (!p.recordSource) p.focusKeyword = row.focus_keyword || row.focusKeyword || null;
      if (p.seoScoreAtPublish === undefined) p.seoScoreAtPublish = row.seo_score_at_publish !== undefined ? Number(row.seo_score_at_publish) : (row.seoScore === undefined ? null : Number(row.seoScore));
      p.publishClickedAt = row.publish_clicked_at || null;
      p.ledgerStatus = row.status || null;
    }
  }

  // Re-score with the app's own analyzer. Without a recorded focus keyword the
  // keyword checks cannot pass, so the score is reported as not comparable rather
  // than being averaged into a quality figure it does not measure.
  for (const p of finalRows) {
    const html = (googlePosts || []).find((g) => g.url === p.url)?.content || p.content || '';
    if (!p.focusKeyword) {
      // The analyzer's keyword checks fail without a keyword, so a score computed
      // now would measure the missing record, not the post. Report it as absent.
      p.seoScore = null;
      p.seoNote = 'no focus keyword recorded for this post, so a re-score would measure the missing record rather than the post';
      continue;
    }
    try {
      const analysis = analyzePost({ title: p.title, html, focusKeyword: p.focusKeyword, siteUrl: BLOG });
      if (!analysis) continue;
      p.seoScore = analysis.score;
      p.seoNote = 'scored with the recorded focus keyword';
    } catch (err) {
      p.seoNote = `analyzer failed: ${err.message}`;
    }
  }
  return finalRows;
}

// ---------------------------------------------------------------------------
// The publish records: the app's own table of every attempt, success or failure.

function readPublishRecords(file) {
  if (!file) return { available: false, rows: [], note: 'no publish-record database given (--publish-db, or PUBLISH_DB)' };
  if (!fs.existsSync(file)) return { available: false, rows: [], note: `no publish-record database at ${file}` };
  try {
    const { DatabaseSync } = require('node:sqlite');
    const db = new DatabaseSync(file, { readOnly: true });
    const rows = db.prepare('select url, title, focus_keyword, seo_score, status, dry_run, published_at, blogger_published_at, coverage_state, indexing_requested, related_links_json, error, created_at from publishes order by created_at').all();
    db.close();
    return { available: true, rows, note: `${rows.length} publish record(s) from ${file}` };
  } catch (err) {
    return { available: false, rows: [], note: `could not read ${file}: ${err.message}` };
  }
}

// ---------------------------------------------------------------------------
// Main

(async () => {
  const blog = await collectBlog();
  const token = await accessToken();
  const g = await collectGoogle(token, new URL(BLOG).host);
  const snap = readSnapshots(SNAPSHOT_FILE);
  if (snap) noteSource('sc-snapshot', 'file', true, `${snap.count} snapshot rows from ${SNAPSHOT_FILE}`);
  else noteSource('sc-snapshot', 'file', false, `no snapshot file at ${SNAPSHOT_FILE}`);

  const ledger = readLedger();
  const records = readPublishRecords(PUBLISH_DB);
  if (records.available) noteSource('publish-records', 'SQLite publishes table', true, records.note);
  else noteSource('publish-records', 'SQLite publishes table', false, records.note);
  const posts = mergePosts(blog.posts, g.posts, ledger, records);

  // ---- sitemap block
  let sitemap;
  if (g.sitemap) {
    sitemap = { rows: g.sitemap, urls: blog.sitemap.urls, pagesSitemap: blog.sitemap.pagesSitemap, missingFromSitemap: blog.sitemap.missingFromSitemap };
    const main = g.sitemap.find((s) => /sitemap\.xml$/.test(s.path));
    sitemap.fetchedByGoogle = main ? Boolean(main.lastDownloaded) : false;
    sitemap.lastDownloaded = main && main.lastDownloaded ? assemble.fmtIst(main.lastDownloaded) : null;
  } else if (snap && snap.latestSitemaps) {
    const rows = (snap.latestSitemaps.sitemaps || []).map((s) => ({
      path: s.path,
      lastSubmitted: s.lastSubmitted,
      lastDownloaded: s.lastDownloaded,
      isPending: s.isPending,
      submitted: s.contents && s.contents[0] ? Number(s.contents[0].submitted) : undefined,
      indexed: s.contents && s.contents[0] && s.contents[0].indexed !== undefined ? Number(s.contents[0].indexed) : undefined,
    }));
    const main = rows.find((s) => /sitemap\.xml$/.test(s.path));
    sitemap = {
      rows,
      urls: blog.sitemap.urls,
      pagesSitemap: blog.sitemap.pagesSitemap,
      missingFromSitemap: blog.sitemap.missingFromSitemap,
      fetchedByGoogle: main ? Boolean(main.lastDownloaded) : false,
      lastDownloaded: main && main.lastDownloaded ? assemble.fmtIst(main.lastDownloaded) : null,
    };
    noteSource('google-sitemaps', 'Search Console sitemaps (snapshot)', true, `${rows.length} sitemaps from the snapshot read ${assemble.fmtIst(snap.latestSitemaps.capturedAt)}`);
  } else {
    sitemap = {
      rows: null,
      urls: blog.sitemap.urls,
      pagesSitemap: blog.sitemap.pagesSitemap,
      missingFromSitemap: blog.sitemap.missingFromSitemap,
      note: 'no Search Console sitemap data in this build',
    };
  }

  // ---- coverage block
  const coverageRows = g.coverage || (snap ? snap.inspections : null);
  const coverage = { rows: [], rollup: [], indexed: null, known: null, total: posts.length, inspected: 0, knownRatio: 0, coverageLine: '' };
  if (coverageRows && coverageRows.length) {
    const inWin = coverageRows.filter((r) => posts.some((p) => p.url === r.url));
    coverage.rows = inWin.map((r) => ({
      url: r.url,
      liveStatus: (() => {
        const post = posts.find((p) => p.url === r.url);
        if (!post || !post.page) return null;
        if (post.page.unverified) return `not checked (${post.page.unverified})`;
        return post.page.httpStatus ? `HTTP ${post.page.httpStatus}` : 'fetched, status not recorded';
      })(),
      coverageState: r.coverageState,
      verdict: r.verdict,
      lastCrawlTime: r.lastCrawlTime,
      googleCanonical: r.googleCanonical,
      userCanonical: r.userCanonical,
      richResults: r.richResults,
      capturedAt: r.capturedAt,
    }));
    coverage.rollup = assemble.rollupCoverage(coverage.rows);
    coverage.indexed = coverage.rows.filter((r) => /submitted and indexed/i.test(r.coverageState || '')).length;
    coverage.known = coverage.rows.filter((r) => r.coverageState && !/unknown to google/i.test(r.coverageState)).length;
    coverage.inspected = coverage.rows.length;
    coverage.knownRatio = coverage.rows.length ? coverage.known / coverage.rows.length : 0;
    coverage.coverageLine = `URL Inspection read ${assemble.fmtIst(coverage.rows[0].capturedAt)}; ${coverage.rows.length} post URL(s). States are Google's own words.`;
  } else {
    coverage.note = 'no URL Inspection snapshot or API call in this build';
  }

  // ---- search block
  const search = { available: false, note: '', daily: [], headline: [], extra: [], finalThrough: null, dailyTotals: null };
  const snapSearch = searchFromSnapshot(snap);
  if (g.search && g.search.dailyAll && g.search.dailyAll.ok) {
    const all = g.search.dailyAll.rows;
    const final = g.search.dailyFinal.rows;
    const firstIncomplete = g.search.dailyAll.firstIncompleteDate;
    const map = (rows) => new Map(rows.map((r) => [r.keys[0], r]));
    const allMap = map(all);
    const finalMap = map(final);
    const dates = [...new Set([...allMap.keys(), ...finalMap.keys()])].sort();
    search.available = true;
    search.source = 'api';
    search.capturedAt = GENERATED_AT;
    search.window = [WINDOW.since, WINDOW.effectiveUntil];
    search.daily = dates.map((d) => {
      const r = allMap.get(d) || finalMap.get(d) || { impressions: 0, clicks: 0, ctr: 0, position: 0 };
      const provisional = firstIncomplete ? d >= firstIncomplete : !finalMap.has(d);
      return {
        date: d,
        impressions: r.impressions || 0,
        clicks: r.clicks || 0,
        ctr: r.impressions ? `${Math.round((r.clicks / r.impressions) * 1000) / 10}%` : '—',
        position: r.position ? Math.round(r.position * 10) / 10 : '—',
        status: provisional ? STATUS.PARTIAL : STATUS.MEASURED,
      };
    });
    search.finalThrough = final.length ? final[final.length - 1].keys[0] : null;
    const imp = all.reduce((a, r) => a + (r.impressions || 0), 0);
    const clk = all.reduce((a, r) => a + (r.clicks || 0), 0);
    search.dailyTotals = {
      impressions: metric('Impressions, whole window', imp, imp === 0 && !all.length ? STATUS.MEASURED_ZERO : STATUS.MEASURED, 'Search Console searchAnalytics dataState=all'),
      clicks: metric('Clicks, whole window', clk, clk === 0 && !all.length ? STATUS.MEASURED_ZERO : STATUS.MEASURED, 'Search Console searchAnalytics dataState=all'),
    };
    search.headline = [search.dailyTotals.impressions, search.dailyTotals.clicks];
    search.coverageLine = `Search Console dataState=all, captured ${assemble.fmtIst(GENERATED_AT)}; final data ends ${search.finalThrough || 'before the window'}. Days at or after ${firstIncomplete || 'the first incomplete date'} are provisional.`;
    search.extra = [
      { title: 'By page', sentence: g.search.byPage.rows.length ? `${g.search.byPage.rows.length} page(s) with impressions: ${g.search.byPage.rows.map((r) => `${r.keys[0]} ${r.impressions}/${r.clicks}`).join('; ')}` : 'No page rows returned.' },
      { title: 'By query', sentence: g.search.byQuery.rows.length ? g.search.byQuery.rows.slice(0, 25).map((r) => `${r.keys[0]} (${r.impressions} impressions)`).join('; ') : 'No query rows returned.' },
      { title: 'Discover', sentence: g.search.discover.rows.length ? `${g.search.discover.rows.reduce((a, r) => a + r.impressions, 0)} impressions` : 'No Discover rows returned for the window.' },
      { title: 'Generative AI surfaces', sentence: g.search.generativeAi.ok ? (g.search.generativeAi.rows.length ? `${g.search.generativeAi.rows.reduce((a, r) => a + r.impressions, 0)} impressions` : 'No rows returned.') : `Query failed: ${g.search.generativeAi.error}` },
      { title: 'News tab', sentence: g.search.news.ok ? (g.search.news.rows.length ? `${g.search.news.rows.reduce((a, r) => a + r.impressions, 0)} impressions` : 'No rows returned.') : `Query failed: ${g.search.news.error}` },
    ];
    noteSource('google-searchanalytics', 'Search Console Search Analytics', true, `${all.length} daily rows, final through ${search.finalThrough || 'none'}`);
  } else if (snapSearch) {
    const dates = [...snapSearch.all.keys()].sort();
    search.available = true;
    search.source = 'snapshot';
    search.capturedAt = snapSearch.capturedAt;
    search.window = snapSearch.window || null;
    search.daily = dates.map((d) => {
      const r = snapSearch.all.get(d);
      const provisional = snapSearch.provisional.includes(d);
      return {
        date: d,
        impressions: r.impressions,
        clicks: r.clicks,
        ctr: r.impressions ? `${Math.round((r.clicks / r.impressions) * 1000) / 10}%` : '—',
        position: r.impressions ? Math.round((r.positionWeighted / r.impressions) * 10) / 10 : '—',
        status: provisional ? STATUS.PARTIAL : STATUS.MEASURED,
      };
    });
    const finalDates = [...snapSearch.final.keys()].sort();
    search.finalThrough = finalDates.length ? finalDates[finalDates.length - 1] : null;
    const imp = dates.reduce((a, d) => a + snapSearch.all.get(d).impressions, 0);
    const clk = dates.reduce((a, d) => a + snapSearch.all.get(d).clicks, 0);
    // The capture covers its own span, which may be shorter than the plan window. Label it
    // with that span: calling a three-day capture "the whole window" is how a report ends
    // up overstating what it measured.
    const span = snapSearch.window && snapSearch.window[0] ? `${snapSearch.window[0]} to ${snapSearch.window[1]}` : 'the capture';
    search.dailyTotals = {
      impressions: metric(`Impressions, ${span}`, imp, dates.length ? STATUS.MEASURED : STATUS.MEASURED_ZERO, `Search Console snapshot read ${assemble.fmtIst(snapSearch.capturedAt)}`),
      clicks: metric(`Clicks, ${span}`, clk, dates.length ? STATUS.MEASURED : STATUS.MEASURED_ZERO, `Search Console snapshot read ${assemble.fmtIst(snapSearch.capturedAt)}`),
    };
    search.headline = [search.dailyTotals.impressions, search.dailyTotals.clicks];
    search.coverageLine = `From the daily snapshot captured ${assemble.fmtIst(snapSearch.capturedAt)} (dataState=all, with dataState=final as the cross-check). Final data ends ${search.finalThrough || 'before the window'}; dates ${snapSearch.provisional.join(', ') || 'none'} are provisional.`;
    search.extra = [
      { title: 'By page', sentence: 'The snapshot stores date, query and page on the same rows; the per-page view is in the raw rows of the snapshot file.' },
      { title: 'Discover, generative AI surfaces, News', sentence: 'Not captured by scripts/sc-snapshot.js, which queries web search only. The 19 December run adds these with the API (spec M9f-M9h).' },
    ];
    if (snapSearch.grant && snapSearch.grant.refreshGrantOk === false) {
      search.extra.push({ title: 'Grant health', sentence: `The snapshot recorded a failed OAuth refresh at ${assemble.fmtIst(snapSearch.grant.capturedAt)}: the app's Google grant had lapsed when it ran.` });
    }
    noteSource('sc-snapshot', 'file', true, `${dates.length} days of search data`);
  } else {
    search.note = 'no snapshot file and no Search Console token in this environment';
  }

  // ---- pageviews block
  const pageviews = { available: false, note: '', metrics: [] };
  if (g.pageviews) {
    const { all, '7DAYS': d7, '30DAYS': d30 } = g.pageviews;
    pageviews.available = true;
    pageviews.metrics = [
      metric('Pageviews, all time', all, Number.isFinite(all) ? STATUS.MEASURED : STATUS.NO_DATA, 'Blogger API pageviews.get range=all', 'all time is the week: the blog was created 12 Dec'),
      metric('Pageviews, last 7 days', d7, Number.isFinite(d7) ? STATUS.MEASURED : STATUS.NO_DATA, 'Blogger API pageviews.get range=7DAYS'),
      metric('Pageviews, last 30 days', d30, Number.isFinite(d30) ? STATUS.MEASURED : STATUS.NO_DATA, 'Blogger API pageviews.get range=30DAYS'),
    ];
    if (Number.isFinite(all) && Number.isFinite(d7) && all < d7) {
      pageviews.metrics.push(metric('Pageview counts consistent', 'no', STATUS.MEASURED, 'comparison', 'all-time is less than 7-day: Blogger is recalculating, so neither is quoted as the week total'));
    }
    noteSource('google-pageviews', 'Blogger API v3', true, 'all-time, 7-day and 30-day totals');
  } else {
    pageviews.note = 'no Blogger API token in this environment';
  }

  // ---- ledger block
  let ledgerBlock;
  if (ledger.available) {
    const inWin = ledger.rows.filter((r) => assemble.inWindow(r.publishedAt || r.published_at || r.createdAt || '', WINDOW.since, WINDOW.effectiveUntil));
    const live = inWin.filter((r) => r.live === true || (r.provider === 'google' && !(r.dryRun === true || r.dry_run === 'true') && ['published', 'scheduled'].includes(r.status)));
    const failed = inWin.filter((r) => r.status === 'failed');
    const scores = inWin.map((r) => (r.seoScore !== undefined ? r.seoScore : r.seo_score_at_publish)).filter((s) => s !== null && s !== undefined && s !== '').map(Number);
    ledgerBlock = {
      available: true,
      rows: inWin,
      failed: failed.length,
      metrics: [
        metric('Ledger rows, window', inWin.length, STATUS.MEASURED, ledger.format === 'csv' ? 'ledger.csv' : 'publish ledger JSON'),
        metric('Live publishes', live.length, STATUS.MEASURED, 'ledger rows where provider=google, not a dry run, status published or scheduled'),
        metric('Failed publishes', failed.length, STATUS.MEASURED, 'ledger rows with status=failed'),
        metric('Mean SEO score at publish', scores.length ? Math.round((scores.reduce((a, b) => a + b, 0) / scores.length) * 10) / 10 : null, scores.length ? STATUS.MEASURED : STATUS.NO_DATA, 'ledger', scores.length ? '' : 'no scored rows in the window'),
      ],
    };
  } else {
    ledgerBlock = { available: false, rows: [], failed: 0, metrics: [], note: 'no ledger source in this build' };
  }

  // Publish records, scoped to the window: every attempt, so a failure is a counted fact
  // rather than a claim.
  let publishesBlock;
  if (records.available) {
    const inWin = records.rows.filter((r) => {
      const when = r.published_at || r.created_at || '';
      return assemble.inWindow(when, WINDOW.since, WINDOW.effectiveUntil);
    });
    const isDry = (r) => r.dry_run === 1 || r.dry_run === true || r.dry_run === '1';
    publishesBlock = {
      available: true,
      total: inWin.length,
      published: inWin.filter((r) => r.status === 'published' && !isDry(r)).length,
      failed: inWin.filter((r) => r.status === 'failed').length,
      rows: inWin,
      note: records.note,
    };
  } else {
    publishesBlock = { available: false, total: 0, published: 0, failed: 0, rows: [], note: records.note };
  }

  const commit = collectCommit();
  const tests = runTests();

  // ---- SEO block: only comparable when the focus keyword is known
  const scored = posts.filter((p) => p.seoScore !== null && p.seoScore !== undefined && p.focusKeyword);
  const seo = {
    mean: scored.length ? Math.round((scored.reduce((a, p) => a + p.seoScore, 0) / scored.length) * 10) / 10 : null,
    min: scored.length ? Math.min(...scored.map((p) => p.seoScore)) : null,
    max: scored.length ? Math.max(...scored.map((p) => p.seoScore)) : null,
    scored: scored.length,
    note: scored.length ? '' : 'no focus keyword was recorded for any post in this build, so a re-score would measure the missing keyword rather than quality',
  };

  // ---- The first-party reader counter. Blogger's API has no per-post or per-day
  // pageviews, so this is the only source in the report that can say a named post was
  // opened at all. It is quoted as its own block and never added to Blogger's totals:
  // the two count different things (docs/read-measurement.md).
  const readers = { available: false, note: '', metrics: [], perPost: [], coverageLine: '' };
  const topOf = (counts, n = 3) => Object.entries(counts || {})
    .sort((a, b) => b[1] - a[1]).slice(0, n).map(([k, v]) => `${k} ${v}`).join(', ') || 'none recorded';
  if (READERS_JSON) {
    try {
      const raw = JSON.parse(fs.readFileSync(READERS_JSON, 'utf8'));
      const totals = raw.totals || {};
      const byPath = new Map((raw.posts || []).map((p) => [p.path, p]));
      const readsAt = raw.generatedAt ? assemble.fmtIst(raw.generatedAt) : assemble.fmtIst(GENERATED_AT);
      readers.available = true;
      readers.metrics = [
        metric('Views counted by Blogsmith\'s own counter', totals.views || 0, totals.views ? STATUS.MEASURED : STATUS.MEASURED_ZERO, `read-stats rollup read ${readsAt}`, totals.views ? '' : 'the counter is reachable and the window returned no views'),
        metric('Readers (distinct browser per day, summed)', totals.readers || 0, totals.readers ? STATUS.MEASURED : STATUS.MEASURED_ZERO, 'same rollup', 'a browser, not a person: two devices count twice, and a reader returning on a second day counts again'),
        metric('Bot and preview hits excluded', totals.botHits || 0, STATUS.MEASURED, 'user-agent match at the beacon', 'kept out of every number above rather than dropped silently'),
        metric('Posts with at least one counted view', byPath.size, byPath.size ? STATUS.MEASURED : STATUS.MEASURED_ZERO, 'read-stats rollup', 'a post with no views cannot be told apart from a post without the beacon, so the per-post table prints a dash rather than a 0 for it'),
        metric('Views on posts published before the counter shipped', null, STATUS.NOT_INSTRUMENTED, '', 'the beacon only rides post bodies published after it, so 12-15 December posts have no reader number unless they are updated or the snippet is added to the theme once'),
        metric('Where readers came from', topOf(totals.referrers), totals.views ? STATUS.MEASURED : STATUS.NO_DATA, 'referring host the beacon recorded', totals.views ? '' : 'no views to attribute'),
        metric('Countries', topOf(totals.countries), totals.views ? STATUS.MEASURED : STATUS.NO_DATA, 'geo header on the beacon request', totals.views ? '' : 'no views to attribute'),
        metric('Device class', topOf(totals.devices), totals.views ? STATUS.MEASURED : STATUS.NO_DATA, 'user-agent at the beacon', totals.views ? '' : 'no views to attribute'),
      ];
      readers.coverageLine = `Blogsmith's own counter, rolled up ${readsAt} from ${raw.objects || 0} stored batch(es). It exists only from the moment the beacon shipped inside a post body, so a post published before that has no reader number and is not shown as 0.`;
      readers.perPost = posts.map((p) => {
        let path = '';
        try { path = new URL(p.url).pathname; } catch (err) { path = p.url; }
        const row = byPath.get(path);
        return {
          title: p.title,
          path,
          views: row && row.views ? row.views : null,
          readers: row && row.readers ? row.readers : null,
          status: row && row.views ? STATUS.MEASURED : STATUS.NOT_INSTRUMENTED,
          lastAt: row ? row.lastAt : null,
        };
      });
      noteSource('read-stats', 'Blogsmith reader counter (Blob)', true, `${raw.events || 0} events in ${raw.objects || 0} batches`);
    } catch (err) {
      readers.note = `unreadable readers file ${READERS_JSON}: ${err.message}`;
      noteSource('read-stats', 'Blogsmith reader counter (Blob)', false, readers.note);
    }
  } else {
    readers.note = 'no --readers-json passed (run scripts/stats-rollup.mjs --json to produce it) and no Blob token to read the counter live';
    noteSource('read-stats', 'Blogsmith reader counter (Blob)', false, readers.note);
  }

  const model = assemble.buildModel({
    generatedAt: GENERATED_AT,
    window: WINDOW,
    mode: DRY ? 'dry-run' : 'report',
    blog: { url: BLOG, name: g.blogName || blog.blogName || 'AI Pulse', blogId: g.blogId || null, siteUrl: g.siteUrl || null },
    posts,
    readers,
    launch: blog.launch || [],
    publishes: publishesBlock,
    pages: (g.pages || blog.pages).filter((p) => !p.published || assemble.inWindow(p.published, '2000-01-01', WINDOW.effectiveUntil)),
    sitemap,
    pageviews,
    search,
    coverage,
    ledger: ledgerBlock,
    changes: assemble.changesByDay(collectChanges(), WINDOW.since, WINDOW.effectiveUntil),
    tests,
    seo,
    sources,
    commit,
  });
  model.postsSource = g.posts ? 'Blogger API posts.list (authoritative) with the body metrics computed from its content' : 'the public Blogger feed (no API token in this build), with body metrics computed from the feed content';
  model.ga4Installed = false;

  fs.mkdirSync(OUT_DIR, { recursive: true });
  const stamp = DRY ? `dry-run-${TODAY_IST}` : 'final';
  const mdPath = path.join(OUT_DIR, `ai-pulse-week-1-${stamp}.md`);
  const csvPath = path.join(OUT_DIR, `ai-pulse-week-1-${stamp}.csv`);
  const jsonPath = path.join(OUT_DIR, `ai-pulse-week-1-${stamp}.json`);
  const md = render.renderMarkdown(model);
  fs.writeFileSync(mdPath, md + '\n');
  fs.writeFileSync(csvPath, render.renderCsv(model) + '\n');
  fs.writeFileSync(jsonPath, JSON.stringify({ model, checks: model.checks }, null, 2) + '\n');

  if (JSON_OUT) {
    console.log(JSON.stringify({ markdown: mdPath, csv: csvPath, json: jsonPath, posts: posts.length, verdict: model.verdict.code, signals: model.signals.map((s) => [s.id, s.pass]) }, null, 2));
  } else {
    console.log(`report: ${mdPath}`);
    console.log(`csv:    ${csvPath}`);
    console.log(`json:   ${jsonPath}`);
    console.log(`posts:  ${posts.length} (window ${WINDOW.since}..${WINDOW.effectiveUntil}${WINDOW.complete ? ', complete' : ', dry run'})`);
    console.log(`verdict: ${model.verdict.code}`);
    for (const s of model.signals) console.log(`  ${s.id} ${s.name}: ${s.pass === null ? 'not judgeable' : s.pass ? 'pass' : 'fail'}`);
    const missing = sources.filter((s) => !s.available).map((s) => s.id);
    console.log(`sources unavailable: ${missing.join(', ') || 'none'}`);
  }
})().catch((err) => {
  console.error('weekly-report failed:', err.message);
  console.error(err.stack);
  process.exit(1);
});
