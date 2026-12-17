'use strict';
// The games editor clicked "Publish now" twice, 24 seconds apart, because the first
// click showed nothing, and got two live posts of the same article. A UI fix alone
// leaves the race open to a retry, a double tap or a flaky network, so the route is
// idempotent too: a repeat within the window returns the first result, and two
// concurrent requests share one publish.

const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');

process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'bsp-idem-'));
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

const BODY = '<p>The model serves 1,250 tokens per second on a single H100.</p>'
  + '<p>Sources: <a href="https://source.example/vendor">Vendor page</a>.</p>';
const PASSAGE = 'The vendor page states the model serves 1,250 tokens per second on a single H100.';

async function draft() {
  const created = await (await call('POST', '/api/posts', { body: { blogId: 'blog-idem', title: 'Publish twice' } })).json();
  await call('PUT', `/api/posts/${created.id}`, { body: { html: BODY, sources: [{ url: 'https://source.example/vendor', title: 'Vendor page', text: PASSAGE }] } });
  return created.id;
}

test('a second publish of the same draft returns the first result', async () => {
  const id = await draft();
  const first = await (await call('POST', `/api/posts/${id}/publish`, { body: { mode: 'publish' } })).json();
  const second = await (await call('POST', `/api/posts/${id}/publish`, { body: { mode: 'publish' } })).json();
  assert.ok(first.result && first.result.url, `first publish returned no url: ${JSON.stringify(first).slice(0, 200)}`);
  assert.equal(second.idempotent, true, 'the second publish was not recognised as a repeat');
  assert.equal(second.result.url, first.result.url, 'the second publish returned a different url');
});

test('two concurrent publishes of the same draft produce one post', async () => {
  const id = await draft();
  const [a, b] = await Promise.all([
    call('POST', `/api/posts/${id}/publish`, { body: { mode: 'publish' } }).then((r) => r.json()),
    call('POST', `/api/posts/${id}/publish`, { body: { mode: 'publish' } }).then((r) => r.json()),
  ]);
  const urls = new Set([a.result && a.result.url, b.result && b.result.url].filter(Boolean));
  assert.equal(urls.size, 1, `two different posts were created: ${[...urls].join(', ')}`);
  assert.ok(a.idempotent || b.idempotent, 'neither response was marked as the repeat');
});

test('the editor disables the button while a publish is in flight', () => {
  const src = fs.readFileSync(path.join(__dirname, '..', 'client', 'app.js'), 'utf8');
  const fn = src.slice(src.indexOf('async function publish(mode, when, claimReview)'), src.indexOf('async function publishOnce'));
  assert.match(fn, /state\.publishing/, 'no re-entry guard');
  assert.match(fn, /disabled = true/, 'the button is not disabled on submit');
  assert.match(fn, /Publishing\.\.\./, 'no visible progress');
});
