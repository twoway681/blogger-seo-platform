'use strict';
// A free Blob allowance is a hard stop, not a bill: past it the store pauses and every image on
// every page stops loading. The app refuses uploads well short of the ceiling instead.

const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');

process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'bsp-budget-'));
process.env.PROVIDER = 'fake';
process.env.PUBLISH_MODE = 'dry_run';
process.env.IMAGE_STORAGE = 'blob';
process.env.IMAGE_BUDGET_BYTES = '10'; // ten bytes: the first upload is already too much

const { createApp } = require('../server/index');

let base; let server; let cookie;
async function call(method, p, { body, form } = {}) {
  const headers = cookie ? { Cookie: cookie } : {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const res = await fetch(`${base}${p}`, { method, headers, body: form || (body === undefined ? undefined : JSON.stringify(body)), redirect: 'manual' });
  const setCookies = typeof res.headers.getSetCookie === 'function' ? res.headers.getSetCookie() : [];
  if (setCookies.length) {
    const kept = new Map((cookie ? cookie.split('; ').map((c) => [c.split('=')[0], c]) : []));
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

test('an upload past the image ceiling is refused with a message, not uploaded', async () => {
  // A tiny valid PNG (70 bytes), over the ten-byte budget set above.
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
  const form = new FormData();
  form.append('image', new Blob([png], { type: 'image/png' }), 'tiny.png');
  const res = await call('POST', '/api/images', { form });
  assert.equal(res.status, 507);
  const body = await res.json();
  assert.equal(body.error, 'image_budget_reached');
  assert.match(body.message, /ceiling/);
  assert.equal(body.budgetBytes, 10);
});
