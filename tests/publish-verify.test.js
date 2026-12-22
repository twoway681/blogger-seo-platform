'use strict';
// The last step of a publish is reading the live page. These tests use a local server so the
// fetch is real: the point is that a page which is not the post fails, not that the code runs.
const test = require('node:test');
const assert = require('node:assert');
const http = require('node:http');
// The beacon check now reads the URL the beacon reports to, not just the word "measure": a
// beacon pointing at the blog itself is how the FTC post looked instrumented and measured
// nothing. So the fixture carries a real endpoint and the app is told which one to expect.
process.env.MEASURE_ENDPOINT = 'https://app.example/api/measure';
const { verifyRendered } = require('../server/publish/verify');

const TITLE = 'Gemini on by Default: FTC\u2019s $1 Billion Google Settlement';
const GOOD = `<html><head><title>${TITLE} - AI Pulse</title></head><body>
<h1 class="post-title">${TITLE}</h1>
<img src="https://example.com/hero.webp" alt="x">
<script>navigator.sendBeacon('https://app.example/api/measure?v=1&h=blogsmithai.blogspot.com&p=%2F2026%2F12%2Fpost.html')</script>
<script type="application/ld+json">{"@type":"BreadcrumbList"}</script></body></html>`;

function serve(handler) {
  return new Promise((resolve) => {
    const server = http.createServer(handler);
    server.listen(0, () => resolve({ server, url: `http://127.0.0.1:${server.address().port}/post.html` }));
  });
}

test('a complete live page verifies', async () => {
  const { server, url } = await serve((req, res) => { res.writeHead(200, { 'content-type': 'text/html' }); res.end(GOOD); });
  try {
    const out = await verifyRendered(url, { title: TITLE });
    assert.equal(out.ok, true, JSON.stringify(out.checks));
    assert.ok(out.checks.find((c) => c.name === 'beacon').ok);
    assert.ok(out.checks.find((c) => c.name === 'breadcrumb').ok);
  } finally { server.close(); }
});

test('a page missing the beacon does not verify', async () => {
  const { server, url } = await serve((req, res) => { res.writeHead(200, { 'content-type': 'text/html' }); res.end(GOOD.replace(/\/api\/measure/, 'nothing')); });
  try {
    const out = await verifyRendered(url, { title: TITLE });
    assert.equal(out.ok, false);
    assert.equal(out.checks.find((c) => c.name === 'beacon').ok, false);
  } finally { server.close(); }
});

test('a page whose H1 is not the post title does not verify', async () => {
  const { server, url } = await serve((req, res) => { res.writeHead(200, { 'content-type': 'text/html' }); res.end(GOOD.replace(`<h1 class="post-title">${TITLE}</h1>`, '<h1>Something else entirely</h1>')); });
  try {
    const out = await verifyRendered(url, { title: TITLE });
    assert.equal(out.ok, false);
    assert.equal(out.checks.find((c) => c.name === 'h1').ok, false);
  } finally { server.close(); }
});

test('a page that cannot be fetched is unverified, not done', async () => {
  const out = await verifyRendered('http://127.0.0.1:9/never', { title: TITLE, timeoutMs: 1500 });
  assert.equal(out.ok, false);
  assert.ok(out.error || out.checks[0].ok === false);
});

test('a title Blogger escaped still matches the title we sent', () => {
  const { decodeEntities } = require('../server/publish/verify');
  assert.equal(decodeEntities('FTC&#39;s $1 Billion'), "FTC's $1 Billion");
  assert.equal(decodeEntities('R&amp;D &#x2014; Q&amp;A'), 'R&D — Q&A');
});

test('the page score measures the page that was served, not the payload', () => {
  const { scorePage } = require('../server/publish/verify');
  const good = '<html><head><title>Nvidia Halts China Chip Shipments It Was Allowed to Make</title>'
    + '<meta name="description" content="' + 'x'.repeat(90) + '"><link rel="canonical" href="https://b.example/p.html">'
    + '<script type="application/ld+json">{}</script></head><body><h1>Nvidia Halts China Chip Shipments It Was Allowed to Make</h1>'
    + '<h2>One</h2><h2>Two</h2><img src="a.png" alt="a card"><a href="/2026/12/other.html">other</a>'
    + '<p>' + 'word '.repeat(700) + '</p></body></html>';
  const s = scorePage(good, { focusKeyword: 'nvidia china chip shipments' });
  assert.equal(s.score, 100, JSON.stringify(s.checks.filter((c) => !c.ok)));
  assert.ok(s.words >= 600, 'it counts the words it actually saw');

  const thin = scorePage('<html><head><title>Short</title></head><body><p>two words</p></body></html>', {});
  assert.ok(thin.score < 40, `a thin page should score low, got ${thin.score}`);
  assert.ok(thin.checks.some((c) => !c.ok));
});
