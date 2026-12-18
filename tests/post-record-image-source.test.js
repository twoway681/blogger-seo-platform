'use strict';
// Two things the draft record must hold, both found on 18 December from the games editor's
// four retries: the image credit it typed (which saved and read back empty), and the fact that
// a piece published outside the app's own button is published.

const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');

process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'bsp-record-'));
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
    const kept = new Map((cookie ? cookie.split('; ').map((c) => [c.split('=')[0], c]) : []));
    for (const sc of setCookies) {
      const kv = sc.split(';')[0];
      const name = kv.split('=')[0];
      if (kv.endsWith('=')) kept.delete(name); else kept.set(name, kv);
    }
    cookie = [...kept.values()].join('; ');
  }
  return res;
}

test.before(async () => {
  const app = createApp();
  await new Promise((resolve) => { server = app.listen(0, resolve); });
  base = `http://127.0.0.1:${server.address().port}`;
  const start = await call('GET', '/auth/google');
  const cb = new URL(start.headers.get('location'));
  await call('GET', cb.pathname + cb.search);
});
test.after(() => server && server.close());

async function draft(title = 'A piece') {
  const created = await (await call('POST', '/api/posts', { body: { blogId: 'blog-rec', title } })).json();
  return created.id;
}

test('the image credit survives a save and comes back on reopen', async () => {
  const id = await draft();
  await call('PUT', `/api/posts/${id}`, {
    body: { imageSource: { url: 'https://example.com/hero.jpg', credit: 'Image: Team Cherry, from the Steam store page', licence: '' } },
  });
  const back = await (await call('GET', `/api/posts/${id}`)).json();
  assert.equal(back.imageSource.credit, 'Image: Team Cherry, from the Steam store page');
  assert.equal(back.imageSource.url, 'https://example.com/hero.jpg');
});

test('marking a draft published needs the post id and the URL', async () => {
  const id = await draft();
  const res = await call('PUT', `/api/posts/${id}`, { body: { status: 'published' } });
  assert.equal(res.status, 400);
  const back = await (await call('GET', `/api/posts/${id}`)).json();
  assert.equal(back.status, 'draft', 'a refused reconcile leaves the record alone');
});

test('a reconcile records the post it went out as', async () => {
  const id = await draft();
  await call('PUT', `/api/posts/${id}`, {
    body: { status: 'published', bloggerPostId: '1234567890', publishedUrl: 'https://example.blogspot.com/2026/12/a-piece.html' },
  });
  const back = await (await call('GET', `/api/posts/${id}`)).json();
  assert.equal(back.status, 'published');
  assert.equal(String(back.bloggerPostId), '1234567890');
  assert.equal(back.publishedUrl, 'https://example.blogspot.com/2026/12/a-piece.html');
});
