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

// The guarantee is one post, not one call: a second publish of a draft that is already on
// the blog now UPDATES that post. It used to return the stored result and send nothing,
// which is how "Publish now" reported success while the live page kept the old paragraph.
test('a second publish of the same draft updates the post instead of creating another', async () => {
  const id = await draft();
  const first = await (await call('POST', `/api/posts/${id}/publish`, { body: { mode: 'publish' } })).json();
  const second = await (await call('POST', `/api/posts/${id}/publish`, { body: { mode: 'publish' } })).json();
  assert.ok(first.result && first.result.url, `first publish returned no url: ${JSON.stringify(first).slice(0, 200)}`);
  assert.equal(second.result.url, first.result.url, 'the second publish returned a different url');
  assert.equal(String(second.result.id), String(first.result.id), 'and a different post id');
  assert.equal(second.updatedInPlace, true, 'the second publish did not take the update path');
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
  assert.match(fn, /Publishing/, 'no visible progress');
  // A slow publish and a dead one look the same without a clock, and on 19 December a
  // gate refusal left this button reading "Publishing..." while the desk gave up on it.
  assert.match(fn, /setInterval/, 'the button does not show how long it has been running');
  assert.match(fn, /publishFailed\(err\)/, 'a thrown refusal ends in silence instead of a message');
});

test('a publish that never answers, or is refused, ends in a visible message', () => {
  const src = fs.readFileSync(path.join(__dirname, '..', 'client', 'app.js'), 'utf8');
  assert.match(src, /const PUBLISH_TIMEOUT_MS = \d+;/, 'the publish call has no deadline');
  const helper = src.slice(src.indexOf('async function apiWithTimeout'), src.indexOf('async function apiWithTimeout') + 1200);
  assert.match(helper, /AbortController/, 'no abort signal, so a dead request spins for ever');
  assert.match(helper, /err\.name === 'AbortError'/, 'a timeout is not turned into a message');
  const failed = src.slice(src.indexOf('function publishFailed(err)'), src.indexOf('function publishFailed(err)') + 900);
  assert.match(failed, /Not published/, 'the failure modal does not say the piece was not published');
  assert.match(failed, /esc\(message\)/, 'the server sentence is not shown');
  // The primary call and the fallback both carry the deadline.
  assert.equal((src.match(/apiWithTimeout\(/g) || []).length >= 3, true, 'the publish calls do not use the deadline');
});

// A native confirm() is auto-dismissed in an automated browser: it returns false and the
// publish silently does nothing, with no request on the server and no change to the draft.
// That is how the 09:00 setveguides slot missed twice on 19 December. A confirmation a desk
// can actually give is a real button in the page.
test('the publish confirmation is an in-page dialog, never a native one', () => {
  const src = fs.readFileSync(path.join(__dirname, '..', 'client', 'app.js'), 'utf8');
  const code = src.replace(/^\s*\/\/.*$/gm, '');
  const native = code.match(/(^|[^a-zA-Z])confirm\(/g) || [];
  assert.equal(native.length, 0, `a native confirm() is still in the client: ${native.join(', ')}`);
  assert.match(code, /function askConfirm\(/, 'there is no in-page confirmation');
  const fn = code.slice(code.indexOf('async function publishOnce'), code.indexOf('async function showPayload'));
  assert.match(fn, /await askConfirm\(confirmText\(mode\)/, 'the publish path does not ask in the page');
  assert.match(fn, /await askConfirm\(`\$\{err\.data\.message\}/, 'the replace-live-page confirmation is still native');
});

// A refused publish creates no post, so this adds nothing to the fake provider's id
// sequence - which is why the integration case lives here rather than in its own file.
test('a stock hero image is reported by the gate, and blocks once the publish reaches a blog', async () => {
  const created = await (await call('POST', '/api/posts', { body: { blogId: 'blog-idem', title: 'Stock hero' } })).json();
  const html = '<p>The order requires a search option without chatbot modes.</p>'
    + '<figure><img src="https://upload.wikimedia.org/wikipedia/commons/thumb/9/91/X.jpg/960px-X.jpg" alt="A classroom"></figure>'
    + '<p>Sources: <a href="https://source.example/vendor">Vendor page</a>.</p>';
  await call('PUT', `/api/posts/${created.id}`, { body: { html, sources: [{ url: 'https://source.example/vendor', title: 'Vendor page', text: PASSAGE }] } });
  const res = await call('POST', `/api/posts/${created.id}/publish`, { body: { mode: 'publish' } });
  // The fake provider puts nothing in front of a reader, so the gate reports rather than blocks.
  assert.equal(res.status, 200);
  const body = await res.json();
  const rules = (body.gateWarnings || []).map((f) => f.rule);
  assert.ok(rules.includes('image-stock'), `the stock hero is named (got ${JSON.stringify(rules)})`);
  assert.ok(rules.includes('image-source-missing'), 'and the missing source record');
  const stock = (body.gateWarnings || []).find((f) => f.rule === 'image-stock');
  assert.match(stock.message, /upload\.wikimedia\.org/, 'the message names the image host');
});

// A revoked Google token reached the page as "Failed to load: token refresh failed:
// invalid_grant". On 19 December that raw string was the entire app - publishing, the post
// list and the ledger all fail on the same refresh - and it named no action.
test('a revoked Google token offers a reconnect, not a raw error string', () => {
  const src = fs.readFileSync(path.join(__dirname, '..', 'client', 'app.js'), 'utf8');
  assert.match(src, /function needsReconnect\(/, 'no check for a revoked token');
  assert.match(src, /invalid_grant/, 'the revoked-token case is not recognised');
  assert.match(src, /function renderReconnect\(/, 'no reconnect screen');
  const fn = src.slice(src.indexOf('function renderReconnect'), src.indexOf('function renderReconnect') + 1200);
  assert.match(fn, /\/auth\/google/, 'the reconnect screen does not link the sign-in route');
  assert.match(fn, /nothing is published by reconnecting/, 'the screen does not say reconnecting publishes nothing');
  const boot = src.slice(src.indexOf('async function init()'), src.indexOf('async function init()') + 600);
  assert.match(boot, /needsReconnect\(e\)/, 'boot does not route a revoked token to the reconnect screen');
});
