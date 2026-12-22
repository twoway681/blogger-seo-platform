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
  assert.deepEqual(data.scope, ['stage', 'publish', 'update']);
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

// --- Updating a live page without a browser --------------------------------
// An evergreen page keeps its URL and is revised. Until the desk route existed, a correction
// meant Blogger's own editor, which skips the gate, the ledger, the beacon and the schema.

const IMG = 'https://source.example/press/hero.png';
const PAGE_BODY = (extra = '') => '<p>A guide that keeps its URL.</p>'
  + `<figure><img src="${IMG}" alt="The publisher's art"></figure>`
  + '<h2>What it is</h2><p>A game page.</p><h2>When</h2><p>Soon.</p>'
  + extra
  + '<p>Source: <a href="https://source.example/page">Publisher</a>.</p>';

async function publishedOn(blogId, title) {
  const created = await (await call('POST', '/api/posts', { body: { blogId, title } })).json();
  await call('PUT', `/api/posts/${created.id}`, { body: { html: PAGE_BODY(), sources: [{ url: 'https://source.example/page', title: 'Publisher', text: 'The publisher says the page ships in spring.' }] } });
  const pub = await (await call('POST', `/api/posts/${created.id}/publish`, { body: { mode: 'publish', imageSource: { url: IMG, credit: 'Publisher', licence: 'press kit' } } })).json();
  assert.ok(pub.result && pub.result.url, `the fixture published (${JSON.stringify(pub).slice(0, 300)})`);
  return { id: created.id, url: pub.result.url };
}

test('a desk updates its own live page in place, through the same gate and log', async () => {
  assert.ok(deskToken, 'needs a minted token');
  const { id, url } = await publishedOn('fake-blog-1', 'Desk evergreen');
  const res = await call('POST', '/api/desk/update', {
    body: { id, html: PAGE_BODY('<p>Updated: the page now names a release window.</p>'), note: 'Added the release window from the publisher page.' },
    headers: { Authorization: `Bearer ${deskToken}`, Cookie: '' },
  });
  const out = await res.json();
  assert.equal(res.status, 200, JSON.stringify(out));
  assert.equal(out.updatedInPlace, true);
  assert.equal(out.url, url, 'the URL does not change');
  assert.equal(out.revision.by, 'demo.creator@gmail.com', 'the desk token names who changed it');
  assert.match(out.revision.beforeHash, /^[0-9a-f]{64}$/, 'and the body it replaced is kept');

  const log = await (await call('GET', `/api/posts/${id}/revisions`)).json();
  assert.equal(log.count, 1);
});

test('a desk update is refused for a page on the other blog', async () => {
  assert.ok(deskToken, 'needs a minted token');
  const { id } = await publishedOn('fake-blog-2', 'Other blog evergreen');
  const res = await call('POST', '/api/desk/update', {
    body: { id, html: PAGE_BODY('<p>Should not land.</p>'), note: 'Trying the other blog.' },
    headers: { Authorization: `Bearer ${deskToken}`, Cookie: '' },
  });
  assert.equal(res.status, 403);
  assert.equal((await res.json()).error, 'out_of_scope');
});

test('a desk update with no note is refused', async () => {
  assert.ok(deskToken, 'needs a minted token');
  const { id } = await publishedOn('fake-blog-1', 'Desk no note');
  const res = await call('POST', '/api/desk/update', {
    body: { id, html: PAGE_BODY('<p>No note.</p>') },
    headers: { Authorization: `Bearer ${deskToken}`, Cookie: '' },
  });
  assert.equal(res.status, 400);
  assert.equal((await res.json()).error, 'note_required');
});

test('a session is not a desk token on the update route', async () => {
  const sid = String(cookie || '').split('; ').find((c) => c.startsWith('sid='));
  assert.ok(sid, 'the test session exists');
  const res = await call('POST', '/api/desk/update', {
    body: { id: 'anything', note: 'x' },
    headers: { Authorization: `Bearer ${sid.slice(4)}`, Cookie: '' },
  });
  assert.equal(res.status, 401);
});

// --- Sources at stage time -------------------------------------------------
// A piece staged with links only published cleanly and then had its first correction refused:
// the update re-runs the claim gate against the stored record, and a link cannot check a figure.
// The stage route now holds every source to the gate's own bar for "carries text" (more than 40
// characters of the source's wording), and says at stage time how many carry it.
const { checkClaims } = require('../server/claims/check');

const PASSAGE = 'The release notes state the model serves 1,250 tokens per second on a single H100 '
  + 'because the card does the work alone, and a corrected note on 21 December gives 1,300 tokens per second with batching.';
const VENDOR = { url: 'https://source.example/vendor', title: 'Release notes' };
const HERO = 'https://source.example/press/hero.png';
const deskHeaders = () => ({ Authorization: `Bearer ${deskToken}`, Cookie: '' });

test('staging refuses a source that carries no text, and names the ones to fix', async () => {
  assert.ok(deskToken, 'needs a minted token');
  const res = await call('POST', '/api/desk/stage', {
    headers: deskHeaders(),
    body: {
      blogId: 'fake-blog-1', title: 'Links only', html: '<p>x</p>',
      sources: [VENDOR, { url: 'https://source.example/other', title: 'Other', text: 'too short to check anything' }],
    },
  });
  assert.equal(res.status, 400);
  const body = await res.json();
  assert.equal(body.error, 'source_text_required');
  assert.deepEqual(body.sources, { total: 2, withText: 0, withoutText: 2 }, 'the counts say nothing carried text');
  assert.equal(body.missing.length, 2);
  assert.equal(body.missing[0].url, VENDOR.url);
  assert.match(body.message, /source\.example\/vendor/, 'the refusal names the source to fix');
  assert.match(body.message, /first correction/, 'and says what it costs: the first correction is refused');
});

test('staging a piece with no sources at all is still allowed, and says so', async () => {
  const res = await call('POST', '/api/desk/stage', {
    headers: deskHeaders(),
    body: { blogId: 'fake-blog-1', title: 'No sources', html: '<p>x</p>' },
  });
  assert.equal(res.status, 201);
  assert.deepEqual((await res.json()).sources, { total: 0, withText: 0, withoutText: 0 });
});

test('staging reports how many of its sources carry text', async () => {
  const res = await call('POST', '/api/desk/stage', {
    headers: deskHeaders(),
    body: {
      blogId: 'fake-blog-1', title: 'With passages', html: '<p>x</p>',
      sources: [{ ...VENDOR, text: PASSAGE }, { url: 'https://source.example/two', title: 'Two', text: PASSAGE }],
    },
  });
  assert.equal(res.status, 201);
  const body = await res.json();
  assert.deepEqual(body.sources, { total: 2, withText: 2, withoutText: 0 });
});

test('a link alone leaves the figure unverifiable; the passage clears it', () => {
  // This is the failure the stage rule exists to prevent, at the level of the gate itself.
  const html = '<p>The model serves 1,250 tokens per second on a single H100 '
    + '<a href="https://source.example/vendor">(release notes)</a>, because the card does the work alone.</p>'
    + '<p>Sources: <a href="https://source.example/vendor">Release notes</a>.</p>';
  const linksOnly = checkClaims({ title: 'Throughput', html, sources: [VENDOR] });
  assert.equal(linksOnly.sourceMode, 'links');
  assert.ok(linksOnly.blockingCount > 0, `a correction is refused on links alone: ${JSON.stringify(linksOnly.violations)}`);
  const block = linksOnly.violations.find((v) => v.severity === 'block');
  assert.equal(block.id, 'causal-join-unsourced', JSON.stringify(block));
  assert.match(block.detail, /no source text was supplied/i, 'the gate says what is missing: the source text');

  const withPassage = checkClaims({ title: 'Throughput', html, sources: [{ ...VENDOR, text: PASSAGE }] });
  assert.equal(withPassage.sourceMode, 'text');
  assert.equal(withPassage.blockingCount, 0, JSON.stringify(withPassage.violations));
});

test('a staged piece carrying its passages can still be corrected after it publishes', async () => {
  const html = (figure) => `<p>The model serves ${figure} tokens per second on a single H100 `
    + '<a href="https://source.example/vendor">(release notes)</a>.</p>'
    + `<figure><img src="${HERO}" alt="Throughput chart"></figure>`
    + '<p>Sources: <a href="https://source.example/vendor">Release notes</a>.</p>';
  const staged = await call('POST', '/api/desk/stage', {
    headers: deskHeaders(),
    body: {
      blogId: 'fake-blog-1', title: 'Throughput note', html: html('1,250'),
      sources: [{ ...VENDOR, text: PASSAGE }],
      imageSource: { url: HERO, credit: 'Vendor, 21 December 2026' },
    },
  });
  const stagedBody = await staged.json();
  assert.equal(staged.status, 201, JSON.stringify(stagedBody));

  const pub = await call('POST', '/api/desk/publish', { headers: deskHeaders(), body: { id: stagedBody.id, mode: 'publish' } });
  const pubBody = await pub.json();
  assert.equal(pub.status, 200, JSON.stringify(pubBody));
  assert.ok(pubBody.url, 'the piece published');

  // The correction runs on a session, against the record the stage wrote.
  const upd = await call('POST', `/api/posts/${stagedBody.id}/update-published`, {
    body: { html: html('1,300'), note: 'Corrected the throughput to the figure the notes give with batching.' },
  });
  const updBody = await upd.json();
  assert.equal(upd.status, 200, JSON.stringify(updBody));
  assert.equal(updBody.url, pubBody.url, 'the URL does not change');
});
