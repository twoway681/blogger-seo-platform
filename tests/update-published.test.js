'use strict';
// Updating a published post in place. The contract is docs/platform/evergreen-updates.md:
// the URL never changes, the claim gate runs on the new body, every update leaves a revision
// with a digest of the body that was sent, and the page stays one item in the ledger.
//
// A re-stamp of the publish date is the case worth pinning hardest: the date tells a reader
// the page's facts are current, so a note that only says "typo" must not carry one.

const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');

process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'bsp-update-'));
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

const IMG = 'https://source.example/press/hero.png';
const PASSAGE = 'The release notes state the model serves 1,250 tokens per second on a single H100.';
const SOURCE = { url: 'https://source.example/vendor', title: 'Vendor page', text: PASSAGE };

const body = (extra = '') => '<p>The model serves 1,250 tokens per second on a single H100.</p>'
  + `<figure><img src="${IMG}" alt="The vendor's throughput chart"></figure>`
  + '<h2>Throughput</h2><p>The figure comes from the release notes.</p>'
  + '<h2>What it means</h2><p>A single card, not a cluster.</p>'
  + extra
  + '<p>Sources: <a href="https://source.example/vendor">Vendor page</a>.</p>';

// A published draft: the record carries the Blogger id and URL the route needs.
async function published(title = 'Evergreen guide', html = body()) {
  const created = await (await call('POST', '/api/posts', { body: { blogId: 'blog-upd', title } })).json();
  await call('PUT', `/api/posts/${created.id}`, { body: { html, sources: [SOURCE] } });
  const pub = await (await call('POST', `/api/posts/${created.id}/publish`, { body: { mode: 'publish', imageSource: { url: IMG, credit: 'Vendor', licence: 'press kit' } } })).json();
  assert.ok(pub.result && pub.result.url, 'the fixture published');
  return { id: created.id, url: pub.result.url };
}

test('an update keeps the URL and records a revision with its digest', async () => {
  const { id, url } = await published('Evergreen guide');
  const res = await call('POST', `/api/posts/${id}/update-published`, {
    body: { html: body('<p>Updated: the figure holds at 1,250 tokens per second.</p>'), note: 'Added the follow-up measurement from the same release notes.' },
  });
  const out = await res.json();
  assert.equal(res.status, 200, JSON.stringify(out));
  assert.equal(out.url, url, 'the URL does not change');
  assert.equal(out.urlChanged, false);
  assert.equal(out.revision.bodyChanged, true);
  assert.match(out.revision.bodyHash, /^[0-9a-f]{64}$/, 'the revision carries a SHA-256 of the body sent');
  assert.ok(out.revision.by, 'and the principal the server recorded');
  assert.equal(out.revision.note, 'Added the follow-up measurement from the same release notes.');

  const stored = await (await call('GET', `/api/posts/${id}`)).json();
  assert.equal(stored.revisions.length, 1, 'the draft record holds the revision');
  assert.equal(stored.revisions[0].bodyHash, out.revision.bodyHash);
});

test('the ledger keeps one page and counts its revisions', async () => {
  const { id } = await published('Second evergreen guide');
  await call('POST', `/api/posts/${id}/update-published`, { body: { html: body('<p>Second pass.</p>'), note: 'Added the second pass.' } });
  const report = await (await call('GET', '/api/publish-log?format=report')).json();
  const rows = report.posts.filter((p) => p.id && p.revisionCount > 0);
  assert.ok(rows.length >= 1, 'the report carries the revised page');
  const row = rows.find((p) => p.revisionCount === 1);
  assert.ok(row, 'one revision counted on that page');
  assert.ok(row.lastRevisedAt, 'with the time of the last revision');
  assert.equal(row.revisions.length, 1, 'and the revision itself');
});

test('an update with no note is refused', async () => {
  const { id } = await published('No note guide');
  const res = await call('POST', `/api/posts/${id}/update-published`, { body: { html: body('<p>Something changed.</p>') } });
  assert.equal(res.status, 400);
  assert.equal((await res.json()).error, 'note_required');
});

test('a re-stamp of the publish date cannot ride on a cosmetic note', async () => {
  const { id } = await published('Restamp guide');
  const res = await call('POST', `/api/posts/${id}/update-published`, {
    body: { publishedAt: '2026-12-17T09:00:00.000Z', note: 'typo' },
  });
  assert.equal(res.status, 400);
  assert.equal((await res.json()).error, 'restamp_needs_fact');
});

test('a re-stamp whose note names the fact is accepted', async () => {
  const { id } = await published('Factual restamp guide');
  const res = await call('POST', `/api/posts/${id}/update-published`, {
    body: { publishedAt: '2026-12-17T09:00:00.000Z', note: 'The release date moved from 12 March to 19 March, confirmed on the vendor page.' },
  });
  const out = await res.json();
  assert.equal(res.status, 200, JSON.stringify(out));
  assert.equal(out.revision.publishedAtChanged, true);
});

test('a draft the app never published cannot be updated in place', async () => {
  const created = await (await call('POST', '/api/posts', { body: { blogId: 'blog-upd', title: 'Never published' } })).json();
  const res = await call('POST', `/api/posts/${created.id}/update-published`, {
    body: { html: body('<p>Body.</p>'), note: 'Trying anyway.' },
  });
  assert.equal(res.status, 409);
  assert.equal((await res.json()).error, 'not_published_by_this_app');
});

test('an update that changes a figure with no source is blocked', async () => {
  const { id } = await published('Claim guide');
  const res = await call('POST', `/api/posts/${id}/update-published`, {
    body: { html: body('<p>Updated: the model now serves 3,400 tokens per second.</p>'), note: 'Updated the throughput figure.' },
  });
  assert.equal(res.status, 409);
  const out = await res.json();
  assert.equal(out.error, 'claims_blocked');
  assert.ok(out.check && out.check.blockingCount >= 1, 'the finding comes back with the refusal');
});

test('an update that strips the structure is reported by the gate', async () => {
  const { id } = await published('Gate guide');
  // No <h2> at all: the structure rule names it on a body change.
  const res = await call('POST', `/api/posts/${id}/update-published`, {
    body: { html: '<p>Just a paragraph, no sections.</p>', note: 'Trimmed the body.' },
  });
  const out = await res.json();
  // With the fake provider nothing reaches a reader, so the gate reports rather than blocks.
  assert.equal(res.status, 200, JSON.stringify(out));
  const rules = (out.gateWarnings || []).map((f) => f.rule);
  assert.ok(rules.includes('structure-h2'), `the missing sections are named (got ${JSON.stringify(rules)})`);
});

test('a dry run reports the revision without touching the page', async () => {
  const { id, url } = await published('Dry run guide');
  const res = await call('POST', `/api/posts/${id}/update-published`, {
    body: { html: body('<p>Dry.</p>'), note: 'Checking the path.', mode: 'dry_run' },
  });
  const out = await res.json();
  assert.equal(res.status, 200, JSON.stringify(out));
  assert.equal(out.dryRun, true);
  assert.equal(out.ledger, null, 'a dry run writes no revision');
  assert.equal(out.url, url);
  const stored = await (await call('GET', `/api/posts/${id}`)).json();
  assert.equal((stored.revisions || []).length, 0, 'and the record is untouched');
});

test('a dry run reports the gate failures instead of being refused', async () => {
  const { id } = await published('Dry gate guide');
  const res = await call('POST', `/api/posts/${id}/update-published`, {
    body: { html: '<p>No image, no sections.</p>', note: 'Dry run against a bad body.', mode: 'dry_run' },
  });
  const out = await res.json();
  assert.equal(res.status, 200, JSON.stringify(out));
  assert.equal(out.dryRun, true);
  const rules = (out.gateWarnings || []).map((f) => f.rule);
  assert.ok(rules.includes('image-missing'), `the missing image is reported (got ${JSON.stringify(rules)})`);
  assert.ok(rules.includes('structure-h2'), 'and the missing sections');
});

// --- The original is kept ---------------------------------------------------
// Blogger keeps no history, so an update that replaces a page destroys the body it replaced
// unless we keep it. These hold the object store side: both bodies of a revision are stored
// under their SHA-256, the log names them, and a stored body can be put back.

const crypto = require('crypto');
const sha256 = (text) => crypto.createHash('sha256').update(String(text), 'utf8').digest('hex');

// A provider that cannot read a post back (returns null). Used where the case under test is the
// draft record's own body, so a live read cannot quietly change what "before" means.
async function withoutLiveRead(fn) {
  const provider = require('../server/blogger/provider');
  const real = provider.getPost;
  provider.getPost = async () => null;
  try { return await fn(); } finally { provider.getPost = real; }
}

test('an update keeps the body it replaced, and the log names both sides', async () => withoutLiveRead(async () => {
  const { id } = await published('Kept guide');
  const before = await (await call('GET', `/api/posts/${id}`)).json();
  const res = await call('POST', `/api/posts/${id}/update-published`, {
    body: { html: body('<p>Second pass on the same page.</p>'), note: 'Added the second pass.' },
  });
  const out = await res.json();
  assert.equal(res.status, 200, JSON.stringify(out));

  const log = await (await call('GET', `/api/posts/${id}/revisions`)).json();
  assert.equal(log.count, 1, 'one revision');
  assert.equal(log.original, sha256(before.html), 'the original body is named by its digest');
  assert.equal(log.revisions[0].beforeHash, sha256(before.html));
  assert.equal(log.revisions[0].afterHash, out.revision.bodyHash);
  assert.ok(log.revisions[0].kept && log.revisions[0].kept.before.key, 'the stored keys are on the revision');

  const stored = await (await call('GET', `/api/posts/${id}/revision-body?hash=${sha256(before.html)}`)).json();
  assert.equal(stored.verified, true, 'the store returns a body that matches its digest');
  assert.equal(stored.html, before.html, 'and it is the page as it stood before the update');
  assert.equal(out.revision.beforeSource, 'draft', 'with no live read available, the record says so');
}));

test('a stored body can be put back, and the restore is its own revision', async () => {
  const { id } = await published('Restore guide');
  const before = await (await call('GET', `/api/posts/${id}`)).json();
  await call('POST', `/api/posts/${id}/update-published`, {
    body: { html: body('<p>An edit that will be undone.</p>'), note: 'An edit that will be undone.' },
  });
  const log = await (await call('GET', `/api/posts/${id}/revisions`)).json();
  const res = await call('POST', `/api/posts/${id}/update-published`, {
    body: { restoreHash: log.original, note: 'Put the page back to the text it was published with.' },
  });
  const out = await res.json();
  assert.equal(res.status, 200, JSON.stringify(out));
  assert.equal(out.restoredFrom, log.original);
  const after = await (await call('GET', `/api/posts/${id}`)).json();
  assert.ok(after.html.includes('1,250 tokens per second'), 'the original text is back');
  assert.ok(!after.html.includes('An edit that will be undone'), 'and the edit is gone');
  assert.equal(after.revisions.length, 2, 'the restore left a revision of its own');
  assert.equal(after.revisions[1].restoredFrom, log.original);
});

test('a restore from a digest this page never had is refused', async () => {
  const { id } = await published('Unknown digest guide');
  const res = await call('POST', `/api/posts/${id}/update-published`, {
    body: { restoreHash: 'a'.repeat(64), note: 'Restore something that is not there.' },
  });
  assert.equal(res.status, 404);
  assert.equal((await res.json()).error, 'revision_body_not_found');
});

test('the body an update sends carries one beacon and one JSON-LD block', async () => withoutLiveRead(async () => {
  const { id } = await published('Instrumented guide');
  await call('POST', `/api/posts/${id}/update-published`, {
    body: { html: body('<p>One more paragraph.</p>'), note: 'One more paragraph.' },
  });
  // The payload view reads the record's lastPayloadJson, which the update now writes: the body
  // an update actually sent, not the one the first publish sent.
  const payload = await (await call('GET', `/api/posts/${id}/payload`)).json();
  const content = String(payload.content || '');
  const beacons = content.split('/api/measure').length - 1;
  const schema = content.split('BreadcrumbList').length - 1;
  assert.equal(beacons, 1, `exactly one reader beacon in the body (got ${beacons})`);
  assert.equal(schema, 1, `exactly one JSON-LD block in the body (got ${schema})`);
  assert.equal(payload.published, undefined, 'an update that is not a re-stamp sends no new publish date');
}));

test('the body kept is the one that was live, not the local draft', async () => {
  // A draft record holds the editor's version, which can already carry edits that were never
  // sent. What a reader was served is the page the update replaces, so that is what is kept.
  const provider = require('../server/blogger/provider');
  const real = provider.getPost;
  const LIVE = '<p>The page as it stands on the blog.</p><h2>Section</h2><p>Live text.</p>';
  const { id } = await published('Live body guide');
  provider.getPost = async () => ({ content: LIVE, published: null, url: null });
  try {
    const res = await call('POST', `/api/posts/${id}/update-published`, {
      body: { html: body('<p>Changed after the live read.</p>'), note: 'A change made against the live page.' },
    });
    const out = await res.json();
    assert.equal(res.status, 200, JSON.stringify(out));
    assert.equal(out.revision.beforeHash, sha256(LIVE), 'the kept body is the live one');
    assert.equal(out.revision.beforeSource, 'live');
    const stored = await (await call('GET', `/api/posts/${id}/revision-body?hash=${sha256(LIVE)}`)).json();
    assert.equal(stored.html, LIVE);
  } finally {
    provider.getPost = real;
  }
});
