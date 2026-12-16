'use strict';
// The Sources modal said "Sources (0)" and the modal opened on "No sources yet"
// however many times the editor saved. The API stored the passages correctly; the
// editor never read them back, because postSources() ran JSON.parse on a value the
// API returns as an array (JSON.parse(array) stringifies to "[object Object]" and
// throws, so it always returned []). Publishing then sent sources: [] which the
// route treated as an explicit override, so the claim gate ran on links alone and
// blocked a post whose passages were sitting in the draft record.
//
// These tests pin the two halves: the stored passages survive the round trip and
// reach the publish check even when the client sends no sources, and the client
// helper reads an array as an array.

const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');

process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'bsp-src-'));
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

const PASSAGE = 'The vendor page states the model serves 1,250 tokens per second on a single H100, and the price is $0.35 per million input tokens.';
const BODY = '<p>The model serves 1,250 tokens per second on a single H100.</p>'
  + '<p>Sources: <a href="https://source.example/vendor">Vendor page</a>.</p>';

test('a saved passage survives the round trip to the draft record', async () => {
  const created = await (await call('POST', '/api/posts', { body: { blogId: 'blog-src-1', title: 'Sources round trip' } })).json();
  const sources = [{ url: 'https://source.example/vendor', title: 'Vendor page', text: PASSAGE }];
  const put = await call('PUT', `/api/posts/${created.id}`, { body: { sources } });
  assert.equal(put.status, 200);
  const got = await (await call('GET', `/api/posts/${created.id}`)).json();
  assert.equal(got.sources.length, 1, 'the source is still on the record');
  assert.equal(got.sources[0].text, PASSAGE, 'the pasted passage is still on the record');
});

test('publishing with an empty sources array uses the passages stored with the draft', async () => {
  const created = await (await call('POST', '/api/posts', { body: { blogId: 'blog-src-1', title: 'Publishes on stored sources' } })).json();
  await call('PUT', `/api/posts/${created.id}`, { body: { sources: [{ url: 'https://source.example/vendor', title: 'Vendor page', text: PASSAGE }] } });
  const published = await call('POST', `/api/posts/${created.id}/publish`, { body: { mode: 'publish', sources: [] } });
  const out = await published.json();
  assert.equal(published.status, 200, `publish answered ${published.status}: ${JSON.stringify(out).slice(0, 300)}`);
  assert.equal(out.claims.stats.sourcesWithText, 1, 'the stored passage reached the claim check');
  assert.equal(out.claims.sourceMode, 'text', 'the check ran on text, not on links alone');
  assert.equal(out.claims.blocking, false, 'a quoted figure is not blocked when its passage is stored');
});

test('a figure that is not in the stored passage still blocks', async () => {
  const created = await (await call('POST', '/api/posts', { body: { blogId: 'blog-src-1', title: 'Blocks on an unsupported figure' } })).json();
  await call('PUT', `/api/posts/${created.id}`, {
    body: {
      html: '<p>The model serves 9,999 tokens per second on a single H100.</p><p>Sources: <a href="https://source.example/vendor">Vendor page</a>.</p>',
      sources: [{ url: 'https://source.example/vendor', title: 'Vendor page', text: PASSAGE }],
    },
  });
  const published = await call('POST', `/api/posts/${created.id}/publish`, { body: { mode: 'publish', sources: [] } });
  const out = await published.json();
  assert.equal(published.status, 409, 'the unsupported figure is refused');
  assert.ok(out.check && out.check.blocking, 'the refusal carries the blocking findings');
});

test('the editor reads an array of sources as an array', () => {
  const src = fs.readFileSync(path.join(__dirname, '..', 'client', 'app.js'), 'utf8');
  const fn = src.slice(src.indexOf('function postSources()'), src.indexOf('async function claims()'));
  assert.match(fn, /Array\.isArray\(raw\)/, 'postSources returns an array before it ever calls JSON.parse');
  assert.match(fn, /JSON\.parse\(raw\)/, 'a legacy JSON string is still parsed');
});
