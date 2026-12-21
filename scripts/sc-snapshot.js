'use strict';
// Daily Search Console snapshot - writer only.
//
// This script no longer holds a Google token. It used to refresh one from `.rt`, a file
// beside the repo, and that copy went stale on 12 December: every run after it reported
// `invalid_grant` while the app itself was publishing normally. A token copied out of the
// app drifts from the app, so the app now makes the calls (GET
// /api/searchconsole/<blogId>/snapshot) and this script appends what comes back.
//
// Two ways in, both with the app's own session:
//   node scripts/sc-snapshot.js [days] [endDate]
//     -> asks the app directly; needs a session cookie in SID or /tmp/cookie-real.txt
//   node scripts/sc-snapshot.js --from /tmp/sc-snapshot.json [days]
//     -> appends a response captured from the browser (same JSON body)
//
// Append-only JSON Lines, one row per fact, each stamped with its capture time.
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const OUT = process.env.SC_SNAPSHOT_FILE || path.join(ROOT, 'data', 'sc-snapshots.jsonl');
const APP = process.env.APP_URL || 'https://blogsmith-app.vercel.app';
const BLOG_ID = process.env.SC_BLOG_ID || '5027043118126177881';

const args = process.argv.slice(2);
const fromIdx = args.indexOf('--from');
const from = fromIdx >= 0 ? args[fromIdx + 1] : null;
const positional = args.filter((a, i) => !a.startsWith('--') && !(fromIdx >= 0 && i === fromIdx + 1));
const DAYS = Number(positional[0] || 3);
const END = positional[1] || null;

function sessionCookie() {
  if (process.env.SID) return process.env.SID;
  const p = '/tmp/cookie-real.txt';
  if (fs.existsSync(p)) return fs.readFileSync(p, 'utf8').trim();
  return '';
}

async function fetchFromApp() {
  const cookie = sessionCookie();
  if (!cookie) {
    throw new Error('no session: set SID, or write the app session cookie to /tmp/cookie-real.txt, or capture the route in the browser and pass --from <file>');
  }
  const url = `${APP}/api/searchconsole/${BLOG_ID}/snapshot?days=${DAYS}${END ? `&end=${END}` : ''}`;
  const res = await fetch(url, { headers: { Cookie: cookie.startsWith('sid=') ? cookie : `sid=${cookie}` } });
  const text = await res.text();
  if (!res.ok) throw new Error(`GET ${url} returned ${res.status}: ${text.slice(0, 300)}`);
  try {
    return JSON.parse(text);
  } catch (err) {
    throw new Error(`GET ${url} did not return JSON: ${text.slice(0, 200)}`);
  }
}

(async () => {
  const body = from ? JSON.parse(fs.readFileSync(from, 'utf8')) : await fetchFromApp();
  const rows = Array.isArray(body.rows) ? body.rows : null;
  if (!rows) throw new Error('the response has no rows array; nothing was appended');
  // A capture with no search rows is a failed capture, not a quiet day: say so instead of
  // writing a file that looks like a snapshot.
  const analytics = rows.filter((r) => r.kind === 'searchAnalytics');
  const usable = analytics.some((r) => r.status === 200 && Array.isArray(r.rows));
  if (!usable) {
    const err = analytics.map((r) => r.error).filter(Boolean).join('; ') || 'no search analytics rows';
    throw new Error(`the snapshot has no usable search rows: ${err}`);
  }
  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  fs.appendFileSync(OUT, rows.map((r) => JSON.stringify(r)).join('\n') + '\n');
  const sitemaps = rows.find((r) => r.kind === 'sitemaps');
  console.log(JSON.stringify({
    file: OUT,
    appended: rows.length,
    capturedAt: body.capturedAt || rows[0].capturedAt,
    searchRows: analytics.map((r) => [r.dataState, (r.rows || []).length]),
    sitemaps: sitemaps ? (sitemaps.sitemaps || []).length : 0,
    inspected: rows.filter((r) => r.kind === 'urlInspection').length,
  }));
})().catch((err) => {
  console.error('snapshot failed:', err.message);
  process.exit(1);
});
