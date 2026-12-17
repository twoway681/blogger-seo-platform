'use strict';
// The last step of a publish is reading the live page. These tests use a local server so the
// fetch is real: the point is that a page which is not the post fails, not that the code runs.
const test = require('node:test');
const assert = require('node:assert');
const http = require('node:http');
const { verifyRendered } = require('../server/publish/verify');

const TITLE = 'Gemini on by Default: FTC\u2019s $1 Billion Google Settlement';
const GOOD = `<html><head><title>${TITLE} - AI Pulse</title></head><body>
<h1 class="post-title">${TITLE}</h1>
<img src="https://example.com/hero.webp" alt="x">
<script>/* /api/measure */</script>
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
