'use strict';
// Daily Search Console snapshot. Search Console revises data for a few days after a
// query, so a fresh pull and a finalised pull are different facts. This appends both,
// with the capture time and the data state, so the week-one report can say which is which.
// Append-only JSON Lines. Usage: node scripts/sc-snapshot.js [days]
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const OUT = process.env.SC_SNAPSHOT_FILE || path.join(ROOT, 'data', 'sc-snapshots.jsonl');
const SITE = process.env.SC_SITE || 'https://blogsmithai.blogspot.com/';
const SITEMAP = SITE + 'sitemap.xml';
const DAYS = Number(process.argv[2] || 3);
// Optional explicit end date (YYYY-MM-DD). The daily run leaves it unset and stops at
// yesterday, which is the newest day Search Console has data for. The 19 December
// report run passes the 19th so the capture reaches the day of the report.
const END = process.argv[3] || null;

function envValue(key) {
  const p = '/downloads/blogsmith-env.txt';
  if (!fs.existsSync(p)) return '';
  const m = fs.readFileSync(p, 'utf8').match(new RegExp('^' + key + '=(.*)$', 'm'));
  return m ? m[1].trim() : '';
}

function refreshToken() {
  if (process.env.RT) return process.env.RT;
  const p = path.join(ROOT, '.rt');
  if (fs.existsSync(p)) return fs.readFileSync(p, 'utf8').trim();
  throw new Error('no refresh token: set RT or write it to .rt');
}

async function accessToken() {
  const r = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: envValue('GOOGLE_CLIENT_ID'),
      client_secret: envValue('GOOGLE_CLIENT_SECRET'),
      refresh_token: refreshToken(),
      grant_type: 'refresh_token',
    }),
  });
  const j = await r.json();
  if (!j.access_token) throw new Error('token refresh failed: ' + JSON.stringify(j).slice(0, 200));
  return j.access_token;
}

function isoDay(offset) {
  const d = new Date(Date.now() - offset * 86400000);
  return d.toISOString().slice(0, 10);
}

function windowBounds() {
  if (END) {
    const end = new Date(END + 'T00:00:00Z');
    const start = new Date(end.getTime() - (DAYS - 1) * 86400000);
    return [start.toISOString().slice(0, 10), END];
  }
  return [isoDay(DAYS), isoDay(1)];
}

async function post(token, url, body) {
  const r = await fetch(url, {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const text = await r.text();
  try { return { status: r.status, json: JSON.parse(text) }; } catch (e) { return { status: r.status, text: text.slice(0, 300) }; }
}

async function get(token, url) {
  const r = await fetch(url, { headers: { Authorization: 'Bearer ' + token } });
  const text = await r.text();
  try { return { status: r.status, json: JSON.parse(text) }; } catch (e) { return { status: r.status, text: text.slice(0, 300) }; }
}

(async () => {
  const capturedAt = new Date().toISOString();
  const token = await accessToken();
  const grantOk = Boolean(token);
  const rows = [];
  rows.push({ kind: 'grantHealth', capturedAt, refreshGrantOk: grantOk });
  const enc = encodeURIComponent(SITE);

  // 1. Search analytics, both data states for the same window.
  for (const state of ['all', 'final']) {
    const [startDate, endDate] = windowBounds();
    const res = await post(token, `https://www.googleapis.com/webmasters/v3/sites/${enc}/searchAnalytics/query`, {
      startDate, endDate, dimensions: ['date', 'query', 'page'], dataState: state, rowLimit: 250,
    });
    rows.push({ kind: 'searchAnalytics', dataState: state, capturedAt, window: [startDate, endDate], status: res.status, rows: (res.json && res.json.rows) || [], error: res.json && res.json.error ? res.json.error.message : undefined });
  }

  // 2. Sitemaps.
  const sm = await get(token, `https://www.googleapis.com/webmasters/v3/sites/${enc}/sitemaps`);
  rows.push({ kind: 'sitemaps', capturedAt, status: sm.status, sitemaps: (sm.json && sm.json.sitemap) || [], error: sm.json && sm.json.error ? sm.json.error.message : undefined });

  // 3. URL inspection for every URL in the sitemap. The sitemap list gives sitemap
  // URLs, not post URLs, so read the sitemap itself and take the <loc> entries.
  const urls = [];
  try {
    const xml = await (await fetch(SITEMAP)).text();
    for (const m of xml.matchAll(/<loc>([^<]+)<\/loc>/g)) {
      const u = m[1].trim();
      if (/\/\d{4}\/\d{2}\//.test(u)) urls.push(u);
    }
  } catch (e) { /* sitemap unreadable: record none */ }
  for (const url of urls) {
    const res = await post(token, 'https://searchconsole.googleapis.com/v1/urlInspection/index:inspect', { inspectionUrl: url, siteUrl: SITE });
    const st = (res.json && res.json.inspectionResult && res.json.inspectionResult.indexStatusResult) || {};
    rows.push({ kind: 'urlInspection', url, capturedAt, status: res.status, verdict: st.verdict, coverageState: st.coverageState, lastCrawlTime: st.lastCrawlTime, error: res.json && res.json.error ? res.json.error.message : undefined });
  }

  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  fs.appendFileSync(OUT, rows.map((r) => JSON.stringify(r)).join('\n') + '\n');
  console.log(JSON.stringify({ file: OUT, appended: rows.length, searchRows: rows.filter((r) => r.kind === 'searchAnalytics').map((r) => [r.dataState, r.rows.length]), sitemaps: rows.find((r) => r.kind === 'sitemaps').sitemaps.length, inspected: urls.length }));
})().catch((err) => { console.error('snapshot failed:', err.message); process.exit(1); });
