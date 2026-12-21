'use strict';
// The snapshot runs inside the app now, because the app is the thing that holds a live
// Google token. The script that used to run it kept its own copy in a file, that file went
// stale on 12 December, and the snapshot failed silently every night afterwards. These
// tests pin the row shapes the report reads, and that one dead call is recorded rather than
// costing the whole capture.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');

process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'bsp-scsnap-'));
process.env.PROVIDER = 'fake';
process.env.PUBLISH_MODE = 'dry_run';

const { runSnapshot, windowBounds } = require('../server/searchconsole/snapshot');

const USER = { id: 'user-scsnap', email: 'snapshot@example.test' };
const SITE = 'https://blogsmithai.blogspot.com/';
const SITEMAP = 'data:application/xml,' + encodeURIComponent(
  '<urlset><url><loc>https://blogsmithai.blogspot.com/2026/12/a-post.html</loc></url>'
  + '<url><loc>https://blogsmithai.blogspot.com/2026/12/b-post.html</loc></url>'
  + '<url><loc>https://blogsmithai.blogspot.com/p/about.html</loc></url></urlset>');

test('the window ends yesterday by default and honours an explicit end date', () => {
  const [start, end] = windowBounds({ days: 3 });
  const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
  assert.equal(end, yesterday, 'the daily run stops at the newest day with data');
  assert.ok(start < end);
  const [s2, e2] = windowBounds({ days: 3, end: '2026-12-19' });
  assert.equal(e2, '2026-12-19');
  assert.equal(s2, '2026-12-17');
});

test('a capture holds both data states, the sitemaps, and an inspection per post URL', async () => {
  const out = await runSnapshot(USER, SITE, { days: 3, sitemapUrl: SITEMAP });
  const kinds = out.rows.map((r) => r.kind);
  assert.equal(kinds.filter((k) => k === 'searchAnalytics').length, 2, 'fresh and finalised are separate rows');
  assert.deepEqual(out.rows.filter((r) => r.kind === 'searchAnalytics').map((r) => r.dataState), ['all', 'final']);
  assert.equal(kinds.filter((k) => k === 'sitemaps').length, 1);
  // The sitemap's page URL is not a post URL, so it is not inspected.
  const inspected = out.rows.filter((r) => r.kind === 'urlInspection');
  assert.equal(inspected.length, 2);
  assert.ok(inspected.every((r) => /\/\d{4}\/\d{2}\//.test(r.url)));
  assert.ok(out.capturedAt, 'every row carries the capture time');
  assert.ok(out.rows.every((r) => r.capturedAt === out.capturedAt));
});

test('a dead call is recorded as a row, not thrown', async () => {
  const out = await runSnapshot(USER, SITE, { days: 3, sitemapUrl: SITEMAP });
  const row = out.rows.find((r) => r.kind === 'sitemaps');
  assert.equal(typeof row.status, 'number');
  assert.ok(Array.isArray(row.sitemaps));
});
