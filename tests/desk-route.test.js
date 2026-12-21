'use strict';
// The desks had no route into the pipeline: no publish action at all, so a piece either went
// through a browser (skipping the gate, the ledger, the beacon and the schema) or did not go out.
// These pin the two things that must be true before a desk can be handed the token: the routes
// refuse a request with no valid token, and the token is the app's own session.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');

process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'bsp-desk-'));
process.env.PROVIDER = 'fake';
process.env.PUBLISH_MODE = 'dry_run';

const { createApp } = require('../server/index');

let base; let server; let cookie;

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
});
test.after(() => server && server.close());

test('the desk routes refuse a request with no token or a made-up one', async () => {
  const none = await call('POST', '/api/desk/stage', { body: { blogId: 'fake-blog-1', html: '<p>x</p>' }, headers: { Cookie: '' } });
  assert.equal(none.status, 401);
  const bad = await call('POST', '/api/desk/publish', { body: { id: 'x' }, headers: { Authorization: 'Bearer not-a-real-token', Cookie: '' } });
  assert.equal(bad.status, 401);
  const body = await bad.json();
  assert.equal(body.error, 'not_authenticated');
});

test('an authenticated session can mint the token a desk holds', async () => {
  const res = await call('GET', '/api/desk/token');
  assert.equal(res.status, 200);
  const data = await res.json();
  assert.ok(data.token && data.token.length > 20, 'a token comes back');
  assert.ok(data.user && data.user.id, 'it names the user it acts for');
  assert.match(data.note, /Bearer/);
});
