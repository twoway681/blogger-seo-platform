'use strict';
// A draft's blog is fixed at creation, from that blog's own New post button. On 20 December a
// games piece was staged on the news blog's card and the only remedy was to retype it. The
// record's blog can now be changed, but only while the draft has never been published, and
// only to a blog the connected account actually holds - a move that silently lands a post on
// the wrong audience is worse than the trap it replaces.

const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');

process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'bsp-move-'));
process.env.PROVIDER = 'fake';
process.env.PUBLISH_MODE = 'dry_run';
// The repo's .env points the draft store at a Blob store that is suspended; these tests run
// against the local file store so a storage outage cannot be mistaken for a move bug.
process.env.DRAFTS_STORAGE = 'local';
process.env.IMAGE_STORAGE = 'local';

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
const SOURCE = { url: 'https://source.example/vendor', title: 'Vendor page', text: 'The release notes state the model serves 1,250 tokens per second.' };
const BODY = '<p>The model serves 1,250 tokens per second on a single H100.</p>'
  + `<figure><img src="${IMG}" alt="The vendor's throughput chart"></figure>`
  + '<h2>Throughput</h2><p>From the release notes.</p>'
  + '<p>Sources: <a href="https://source.example/vendor">Vendor page</a>.</p>';

async function draftOn(blogId, title = 'Staged on the wrong blog') {
  const created = await (await call('POST', '/api/posts', { body: { blogId, title } })).json();
  await call('PUT', `/api/posts/${created.id}`, { body: { html: BODY, sources: [SOURCE] } });
  return created.id;
}

test('a draft that has never been published can move to another blog on the account, and the move sticks', async () => {
  const id = await draftOn('fake-blog-1');
  const res = await call('PUT', `/api/posts/${id}`, { body: { blogId: 'fake-blog-2' } });
  assert.equal(res.status, 200, 'the move is accepted');
  const moved = await res.json();
  assert.equal(String(moved.blogId), 'fake-blog-2');

  const reread = await (await call('GET', `/api/posts/${id}`)).json();
  assert.equal(String(reread.blogId), 'fake-blog-2', 'the stored record carries the new blog, not just the response');
  assert.equal(reread.html.length, BODY.length, 'moving a draft does not touch its body');
});

test('a published post cannot be moved to another blog', async () => {
  const id = await draftOn('fake-blog-1', 'Already live');
  const pub = await (await call('POST', `/api/posts/${id}/publish`, { body: { mode: 'publish', imageSource: { url: IMG, credit: 'Vendor' } } })).json();
  assert.ok(pub.result && pub.result.url, 'fixture published');

  const res = await call('PUT', `/api/posts/${id}`, { body: { blogId: 'fake-blog-2' } });
  assert.equal(res.status, 409);
  const err = await res.json();
  assert.equal(err.error, 'already_published');
  const reread = await (await call('GET', `/api/posts/${id}`)).json();
  assert.equal(String(reread.blogId), 'fake-blog-1', 'a refused move leaves the record where it was');
});

test('a blog that is not on this account is refused, and the draft stays put', async () => {
  const id = await draftOn('fake-blog-1');
  const res = await call('PUT', `/api/posts/${id}`, { body: { blogId: 'blog-that-is-not-connected' } });
  assert.equal(res.status, 400);
  const err = await res.json();
  assert.equal(err.error, 'unknown_blog');
  const reread = await (await call('GET', `/api/posts/${id}`)).json();
  assert.equal(String(reread.blogId), 'fake-blog-1');
});
