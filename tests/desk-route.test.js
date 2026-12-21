'use strict';
// The desks had no route into the pipeline: no publish action at all, so a piece either went
// through a browser (skipping the gate, the ledger, the beacon and the schema) or did not go out.
// A desk token is scoped to one blog and to stage and publish, and these tests are the scope: a
// credential that can do more than its name says is worse than a browser session.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');

process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'bsp-desk-'));
process.env.PROVIDER = 'fake';
process.env.PUBLISH_MODE = 'dry_run';

const { createApp } = require('../server/index');

let base; let server; let cookie; let deskToken = null; let mintedStatus = 0; let mintError = null;

async function call(method, p, { body, headers = {} } = {}) {
  const h = { ...(cookie ? { Cookie: cookie } : {}), ...headers };
  if (body !== undefined) h['Content-Type'] = 'application/json';
  const res = await fetch(`${base}${p}`, { method, headers: h, body: body === undefined ? undefined : JSON.stringify(body), redirect: 'manual' });
  const setCookies = typeof res.headers.getSetCookie === 'function' ? res.headers.getSetCookie() : [];
  if (setCookies.length) {
    const kept = new Map((cookie ? cookie.split('; ') : []).map((c) => [c.split('=')[0], c]));
    for (const sc of setCookies) {
      const kv = sc.split(';')[0];
      const nm = kv.split('=')[0];
      if (kv.endsWith('=')) kept.delete(nm); else kept.set(nm, kv);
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
  // /api/blogs is what records the account's blogs on this instance, so the mint has a blog to
  // scope to. The fake OAuth flow supplies the refresh token the token carries.
  await call('GET', '/api/blogs');
  const minted = await call('POST', '/api/desk/token', { body: { blogId: 'fake-blog-1' } });
  mintedStatus = minted.status;
  const mintedBody = await minted.json();
  if (minted.status === 200) deskToken = mintedBody.token;
  else mintError = mintedBody;
});
test.after(() => server && server.close());

test('minting needs a blog, and prints the expiry it will have', async () => {
  const none = await call('POST', '/api/desk/token', { body: {} });
  assert.equal(none.status, 400);
  assert.equal((await none.json()).error, 'blogId_required');
  const unknown = await call('POST', '/api/desk/token', { body: { blogId: 'not-a-blog' } });
  assert.equal(unknown.status, 404);
  assert.ok(deskToken, `a token was minted in setup (status ${mintedStatus}: ${JSON.stringify(mintError)})`);
  const again = await call('POST', '/api/desk/token', { body: { blogId: 'fake-blog-1' } });
  const data = await again.json();
  assert.equal(data.blogId, 'fake-blog-1');
  assert.deepEqual(data.scope, ['stage', 'publish']);
  const days = (Date.parse(data.expiresAt) - Date.now()) / 86400000;
  assert.ok(days > 29 && days < 31, `about thirty days, got ${days}`);
  assert.match(data.note, /password/i);
});

test('the desk routes refuse a request with no token or a made-up one', async () => {
  const none = await call('POST', '/api/desk/stage', { body: { blogId: 'fake-blog-1', html: '<p>x</p>' }, headers: { Cookie: '' } });
  assert.equal(none.status, 401);
  const bad = await call('POST', '/api/desk/publish', { body: { id: 'x' }, headers: { Authorization: 'Bearer not-a-real-token', Cookie: '' } });
  assert.equal(bad.status, 401);
  assert.equal((await bad.json()).error, 'not_authenticated');
});

test('a desk token is refused on every route except stage and publish', async () => {
  assert.ok(deskToken, 'needs a minted token');
  // As a bearer on an ordinary API route: not a session, so refused.
  const posts = await call('GET', '/api/posts', { headers: { Authorization: `Bearer ${deskToken}`, Cookie: '' } });
  assert.equal(posts.status, 401);
  // Presented as the session cookie: the purpose claim means it is not a session.
  const asCookie = await call('GET', '/api/posts', { headers: { Cookie: `sid=${deskToken}` } });
  assert.equal(asCookie.status, 401);
  // And the settings-shaped routes stay shut.
  const blogs = await call('GET', '/api/blogs', { headers: { Authorization: `Bearer ${deskToken}`, Cookie: '' } });
  assert.equal(blogs.status, 401);
});

test('a session token is not accepted where a desk token is expected', async () => {
  const sid = String(cookie || '').split('; ').find((c) => c.startsWith('sid='));
  assert.ok(sid, 'the test session exists');
  const res = await call('POST', '/api/desk/stage', {
    body: { blogId: 'fake-blog-1', html: '<p>x</p>' },
    headers: { Authorization: `Bearer ${sid.slice(4)}`, Cookie: '' },
  });
  assert.equal(res.status, 401);
});

test('a desk token is refused for the other blog', async () => {
  assert.ok(deskToken, 'needs a minted token');
  const res = await call('POST', '/api/desk/stage', {
    body: { blogId: 'another-blog', html: '<p>x</p>' },
    headers: { Authorization: `Bearer ${deskToken}`, Cookie: '' },
  });
  assert.equal(res.status, 403);
  assert.equal((await res.json()).error, 'out_of_scope');
});
