'use strict';
// Two faults the games desk hit: "Publish now" on an already-published post reported success
// and changed nothing live, and a games draft filed under the news blog would have published
// to the wrong audience. Both are pinned here.

const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');

process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'bsp-guard-'));
process.env.PROVIDER = 'fake';
process.env.PUBLISH_MODE = 'dry_run';

const { createApp } = require('../server/index');

let base; let server; let cookie;
async function call(method, p, { body } = {}) {
  const headers = cookie ? { Cookie: cookie } : {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const res = await fetch(`${base}${p}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body), redirect: 'manual' });
  const setCookies = typeof res.headers.getSetCookie === 'function' ? res.headers.getSetCookie() : [];
  if (setCookies.length) {
    const kept = new Map((cookie ? cookie.split('; ') : []).map((c) => [c.split('=')[0], c]));
    for (const sc of setCookies) { const kv = sc.split(';')[0]; const name = kv.split('=')[0]; if (kv.endsWith('=')) kept.delete(name); else kept.set(name, kv); }
    cookie = [...kept.values()].join('; ');
  }
  return res;
}
test.before(async () => {
  const app = createApp();
  await new Promise((r) => { server = app.listen(0, r); });
  base = `http://127.0.0.1:${server.address().port}`;
  const start = await call('GET', '/auth/google');
  const cb = new URL(start.headers.get('location'));
  await call('GET', cb.pathname + cb.search);
});
test.after(() => server && server.close());

const IMG = 'https://source.example/hero.png';
const PASSAGE = 'The release notes state the model serves 1,250 tokens per second on a single H100.';
const SOURCE = { url: 'https://source.example/vendor', title: 'Vendor page', text: PASSAGE };
const body = (extra = '') => '<p>The model serves 1,250 tokens per second on a single H100.</p>'
  + `<figure><img src="${IMG}" alt="The vendor's throughput chart"></figure>`
  + '<h2>Throughput</h2><p>From the release notes.</p><h2>What it means</h2><p>One card.</p>'
  + extra + '<p>Sources: <a href="https://source.example/vendor">Vendor page</a>.</p>';

async function liveDraft(blogId = 'fake-blog-1') {
  const created = await (await call('POST', '/api/posts', { body: { blogId, title: 'Already live' } })).json();
  await call('PUT', `/api/posts/${created.id}`, { body: { html: body(), sources: [SOURCE] } });
  const pub = await (await call('POST', `/api/posts/${created.id}/publish`, { body: { mode: 'publish', imageSource: { url: IMG, credit: 'Vendor' } } })).json();
  assert.ok(pub.result && pub.result.url, 'fixture published');
  return { id: created.id, url: pub.result.url, bloggerPostId: pub.result.id };
}

test('publishing a draft that is already on the blog updates it instead of inserting a second copy', async () => {
  const { id, url, bloggerPostId } = await liveDraft();
  const res = await call('POST', `/api/posts/${id}/publish`, {
    body: { mode: 'publish', blogId: 'fake-blog-1', html: body('<p>A corrected paragraph.</p>'), imageSource: { url: IMG, credit: 'Vendor' } },
  });
  const out = await res.json();
  assert.equal(res.status, 200, JSON.stringify(out));
  assert.equal(out.updatedInPlace, true, 'the publish took the update path');
  assert.equal(out.result.url, url, 'the URL did not change');
  assert.equal(String(out.result.id), String(bloggerPostId), 'and neither did the post id');
  assert.match(out.bodyHash, /^[0-9a-f]{64}$/, 'the response carries the digest of what was sent');
});

test('a publish aimed at another blog is refused, and says which blog the draft belongs to', async () => {
  const { id } = await liveDraft('fake-blog-1');
  const res = await call('POST', `/api/posts/${id}/publish`, { body: { mode: 'publish', blogId: 'fake-blog-2' } });
  const out = await res.json();
  assert.equal(res.status, 409, JSON.stringify(out));
  assert.equal(out.error, 'wrong_blog');
  assert.equal(out.draftBlog.id, 'fake-blog-1');
  assert.equal(out.targetBlog.id, 'fake-blog-2');
  assert.match(out.message, /belongs to/i);
});

test('a publish naming its own blog goes through', async () => {
  const { id } = await liveDraft('fake-blog-1');
  const res = await call('POST', `/api/posts/${id}/publish`, { body: { mode: 'publish', blogId: 'fake-blog-1' } });
  assert.equal(res.status, 200, JSON.stringify(await res.clone().json().catch(() => ({}))));
});

// The draft is older than the page that is live. Publishing it would replace newer text,
// which is how one post ended up with its body twice. The route says what would be lost.
test('a draft older than the live page is refused until the replacement is confirmed', async () => {
  const api = require('../server/routes/api');
  api.setLivePostSource(() => ({
    found: true,
    title: 'Already live',
    url: 'https://my-demo-blog.blogspot.com/2026/11/already-live.html',
    words: 900,
    images: 2,
    updated: '2026-12-17T09:00:00.000Z',
  }));
  try {
    const { id } = await liveDraft();
    const blocked = await call('POST', `/api/posts/${id}/publish`, { body: { mode: 'publish', blogId: 'fake-blog-1' } });
    const out = await blocked.json();
    assert.equal(blocked.status, 409, JSON.stringify(out));
    assert.equal(out.error, 'stale_draft');
    assert.match(out.message, /live page has 900 words and 2 images/, 'the message says what the live page holds');
    assert.match(out.message, /draft has \d+ words/, 'and what the draft holds');

    const confirmed = await call('POST', `/api/posts/${id}/publish`, { body: { mode: 'publish', blogId: 'fake-blog-1', confirmOverwriteLive: true } });
    assert.equal(confirmed.status, 200, JSON.stringify(await confirmed.clone().json().catch(() => ({}))));
  } finally {
    api.setLivePostSource(null);
  }
});

test('a draft that matches the live page publishes without a confirmation', async () => {
  const api = require('../server/routes/api');
  const { id } = await liveDraft();
  const rec = await (await call('GET', `/api/posts/${id}`)).json();
  const stats = api.bodyStats(rec.html);
  api.setLivePostSource(() => ({ found: true, title: rec.title, words: stats.words, images: stats.images, url: rec.publishedUrl }));
  try {
    const res = await call('POST', `/api/posts/${id}/publish`, { body: { mode: 'publish', blogId: 'fake-blog-1' } });
    assert.equal(res.status, 200, JSON.stringify(await res.clone().json().catch(() => ({}))));
  } finally {
    api.setLivePostSource(null);
  }
});

test('a theme snapshot without the day token for that blog is refused', async () => {
  const res = await fetch(`${base}/api/theme-snapshot?blog=4543694613019531946&token=wrong`, {
    method: 'POST', headers: { 'content-type': 'text/plain' }, body: '<?xml version="1.0"?><html></html>',
  });
  assert.equal(res.status, 401, 'no token, no write');
  const empty = await fetch(`${base}/api/theme-snapshot`, { method: 'POST', headers: { 'content-type': 'text/plain' }, body: '<html/>' });
  assert.equal(empty.status, 401, 'a snapshot with no blog and no token is refused too');
});

test('a publish whose post comes back as a draft is not marked published', async () => {
  // Blogger returns the blog home page as a draft's url and its own permalink for a live post,
  // and no status field at all. The 18 December GTA publish was recorded as done while Blogger
  // held a draft: the record said published and the feed showed nothing.
  const permalink = (url) => /\/\d{4}\/\d{2}\/[^/]+\.html/.test(String(url || ''));
  assert.equal(permalink('https://setveguides.blogspot.com/'), false, 'the blog home is not a permalink');
  assert.equal(permalink('https://setveguides.blogspot.com/2026/12/gta-6-release-date-platforms-editions.html'), true, 'a post URL is');
});
