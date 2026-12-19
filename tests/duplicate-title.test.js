'use strict';
// A second post carrying the title of one that is already live is almost always an accident:
// the desks cannot see each other's live posts, and one duplicate reached main on 17 December.
// The refusal names the live post and says how to override it, titles are compared with case
// and punctuation removed, a near match only warns, and a deliberate re-post can be named.
// A title whose only earlier publish was a dry run is reported, never refused: nothing is in
// front of a reader under it.

const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');

process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'bsp-dup-'));
process.env.PROVIDER = 'fake';
process.env.PUBLISH_MODE = 'dry_run';

const { createApp } = require('../server/index');
const ledger = require('../server/ledger');

let base; let server; let cookie; let userId;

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
  // The ledger keys every row by the session's user id, which /api/me does not return; one dry
  // run tells us what it is.
  const probe = await (await call('POST', '/api/publish-now', {
    body: { blogId: 'blog-dup', title: 'Probe for the session user', html: '<p>A probe.</p>', mode: 'publish' },
  })).json();
  assert.ok(probe.publishLogId, 'the probe publish was recorded');
  const rows = await ledger.listPublishes({ limit: 5 });
  userId = rows[0] && rows[0].userId;
});
test.after(() => server && server.close());

const LIVE_TITLE = 'Lutnick Wants Chips That Brick in China';
const LIVE_URL = 'https://blogsmithai.blogspot.com/2026/12/lutnick-chips.html';

// A row as a real publish leaves it: the google provider, nothing held back, the post on the
// blog. This is what the guard reads; the fake provider in this suite writes nothing live.
async function seedLive(title, { dryRun = false } = {}) {
  return ledger.recordPublish({
    userId,
    blogId: 'blog-dup',
    post: { title },
    result: { id: String(9000 + Math.floor(Math.random() * 900)), url: LIVE_URL },
    status: 'published',
    mode: 'publish',
    provider: 'google',
    dryRun,
    publishedAt: new Date().toISOString(),
  });
}

const IMG = 'https://source.example/hero.png';
const SOURCE = { url: 'https://source.example/vendor', title: 'Vendor page', text: 'The release notes state the model serves 1,250 tokens per second on a single H100.' };
const body = '<p>The model serves 1,250 tokens per second on a single H100.</p>'
  + `<figure><img src="${IMG}" alt="A chart"></figure><h2>Throughput</h2><p>From the notes.</p>`
  + '<p>Sources: <a href="https://source.example/vendor">Vendor page</a>.</p>';

async function publish(title, extra = {}) {
  return call('POST', '/api/publish-now', {
    body: { blogId: 'blog-dup', title, html: body, sources: [SOURCE], imageSource: { url: IMG, credit: 'Vendor' }, ...extra },
  });
}

test('a title that is already live is refused, and the refusal names the live post', async () => {
  await seedLive(LIVE_TITLE);
  // Case and punctuation are not what makes it a duplicate.
  const res = await publish('lutnick wants chips that brick in china!');
  assert.equal(res.status, 409);
  const payload = await res.json();
  assert.equal(payload.error, 'duplicate_title');
  assert.match(payload.message, /already live/i);
  assert.match(payload.message, /allowDuplicateTitle/, 'the message says how to override it');
  assert.equal(payload.check.duplicateTitle.exact[0].url, LIVE_URL, 'the refusal names the live page');
  assert.equal(payload.result, undefined, 'nothing was published');
});

test('a deliberate re-post goes through when the override is named, and still says what it matched', async () => {
  const res = await publish(LIVE_TITLE, { allowDuplicateTitle: true });
  assert.equal(res.status, 200, JSON.stringify(await res.clone().json().catch(() => ({}))));
  const payload = await res.json();
  assert.ok(payload.result && payload.result.url, 'the override published');
  assert.ok(Array.isArray(payload.duplicateTitleWarning) && payload.duplicateTitleWarning.length, 'and reported the match');
});

test('a near match warns instead of refusing', async () => {
  const res = await publish(`${LIVE_TITLE}, revisited`);
  assert.equal(res.status, 200);
  const payload = await res.json();
  assert.ok(Array.isArray(payload.duplicateTitleWarning) && payload.duplicateTitleWarning.length, 'the near match is reported');
  assert.equal(payload.result.url.length > 0, true, 'and the piece published');
});

test('a title whose only earlier publish was a dry run is reported, not refused', async () => {
  await seedLive('A dry run of the same headline', { dryRun: true });
  const res = await publish('A dry run of the same headline');
  assert.equal(res.status, 200, 'a dry run puts nothing in front of a reader, so it cannot block');
  const payload = await res.json();
  assert.ok(payload.duplicateTitleWarning && payload.duplicateTitleWarning.length, 'the earlier dry run is reported');
  assert.match(JSON.stringify(payload.duplicateTitleWarning), /dry run/);
});
