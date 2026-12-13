'use strict';
// The publish ledger is the app's own record of what it published. These tests pin
// the fields a metrics report needs (URL, publish time, SEO score, focus keyword,
// sitemap resubmission, index status), the honest flags around them (dry run,
// provider, backfilled time), and the durable mirror behaviour.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');

process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'bsp-ledger-'));
process.env.PROVIDER = 'fake';
process.env.PUBLISH_MODE = 'dry_run';
delete process.env.BLOB_READ_WRITE_TOKEN;
delete process.env.LEDGER_BLOB_READ_WRITE_TOKEN;

const db = require('../server/db');
const ledger = require('../server/ledger');
const blobStore = require('../server/ledger/blobStore');
const provider = require('../server/blogger/provider');
const drafts = require('../server/posts/repo');
const { createApp } = require('../server/index');

let base; let server; let cookie;

async function call(method, p, { body } = {}) {
  const headers = cookie ? { Cookie: cookie } : {};
  let payload;
  if (body !== undefined) { headers['Content-Type'] = 'application/json'; payload = JSON.stringify(body); }
  const res = await fetch(`${base}${p}`, { method, headers, body: payload, redirect: 'manual' });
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
const json = (res) => res.json();

const FIELDS = {
  title: 'Mobile Photography Tips: 10 Beginner Tricks for Sharp Photos',
  html: `<p>Mobile photography tips for beginners start here.</p>
    <h2>Mobile photography tips: lighting</h2><p>${'Natural light matters most for clean sharp photos. '.repeat(40)}</p>`,
  metaDescription: 'Learn mobile photography tips covering lighting, composition and simple editing tricks that make beginner photos look professional fast.',
  focusKeyword: 'mobile photography tips',
  labels: ['Photography'],
};

test.before(async () => {
  const app = createApp();
  await new Promise((resolve) => { server = app.listen(0, resolve); });
  base = `http://127.0.0.1:${server.address().port}`;
  // Sign in through the offline flow so the API routes accept the session.
  const start = await call('GET', '/auth/google');
  const cb = new URL(start.headers.get('location'));
  const cbRes = await call('GET', cb.pathname + cb.search);
  cookie = ((cbRes.headers.getSetCookie && cbRes.headers.getSetCookie()) || []).map((s) => s.split(';')[0]).filter((s) => s.startsWith('sid=')).join('; ') || cookie;
});
test.after(() => {
  blobStore.__reset();
  server && server.close();
});

async function newDraft(blogId) {
  const post = await json(await call('POST', '/api/posts', { body: { blogId, title: '' } }));
  await json(await call('PUT', `/api/posts/${post.id}`, { body: FIELDS }));
  return post;
}

test('a publish writes a ledger row with every field the day-7 report needs', async () => {
  const blogs = await json(await call('GET', '/api/blogs'));
  const blogId = blogs.items[0].id;
  const post = await newDraft(blogId);

  const pub = await json(await call('POST', `/api/posts/${post.id}/publish`, { body: { mode: 'publish' } }));
  assert.equal(pub.status, 'published');
  assert.ok(pub.publishLogId, 'publish response carries the ledger id');

  const row = await json(await call('GET', `/api/publish-log/${pub.publishLogId}`));
  assert.equal(row.url, pub.result.url);
  assert.equal(row.title, FIELDS.title);
  assert.equal(row.focusKeyword, 'mobile photography tips');
  assert.equal(row.seoScore, pub.seo.score);
  assert.ok(row.seo && Array.isArray(row.seo.checks), 'full analysis kept on the row');
  assert.ok(row.publishedAt, 'publish time recorded');
  assert.ok(row.sitemapResubmittedAt, 'sitemap resubmission recorded');
  assert.equal(row.sitemapOk, 1);
  assert.ok(row.sitemapUrl.endsWith('/sitemap.xml'));
  assert.ok(row.coverageState, 'Google index status observed at publish');
  assert.ok(row.indexingInspectedAt);
  assert.equal(row.indexingRequested, false, 'the app never requests indexing');
  assert.match(row.indexingRequestedNote, /read-only/);
  assert.equal(row.dryRun, false);
  assert.equal(row.provider, 'fake');
  assert.equal(row.live, false, 'the fake provider is never a live publish');
  assert.equal(row.source, 'publish');
  assert.equal(row.durable, 'local_only');
  assert.equal(row.blogId, String(blogId));
  assert.equal(row.postId, post.id);
});

test('publishing from the editor without a stored draft still writes a row', async () => {
  const blogs = await json(await call('GET', '/api/blogs'));
  const blogId = blogs.items[0].id;
  const res = await json(await call('POST', '/api/publish-now', { body: { blogId, ...FIELDS, mode: 'publish' } }));
  assert.ok(res.publishLogId);
  const row = await json(await call('GET', `/api/publish-log/${res.publishLogId}`));
  assert.equal(row.postId, null, 'no local draft id for an editor publish');
  assert.equal(row.url, res.result.url);
  assert.ok(row.seoScore > 0);
});

test('a failed publish is recorded with the error and no URL', async () => {
  const blogs = await json(await call('GET', '/api/blogs'));
  const blogId = blogs.items[0].id;
  const original = provider.insertPost;
  provider.insertPost = async () => { throw new Error('Blogger API said no'); };
  let res;
  try {
    res = await call('POST', '/api/publish-now', { body: { blogId, ...FIELDS, mode: 'publish' } });
  } finally {
    provider.insertPost = original;
  }
  assert.equal(res.status, 502);
  const rows = await json(await call('GET', '/api/publish-log?status=failed'));
  assert.equal(rows.count, 1);
  assert.equal(rows.rows[0].error, 'Blogger API said no');
  assert.equal(rows.rows[0].url, null);
  assert.equal(rows.rows[0].live, false);
});

test('the log lists, exports CSV and summarises without re-deriving anything', async () => {
  const list = await json(await call('GET', '/api/publish-log'));
  assert.ok(list.count >= 2);
  assert.equal(list.durableMirror, 'off');
  assert.ok(list.rows.every((r) => 'publishedAt' in r && 'seoScore' in r && 'coverageState' in r));
  assert.ok(!('seoJson' in list.rows[0]), 'list rows stay light');

  const csvRes = await call('GET', '/api/publish-log?format=csv');
  assert.match(csvRes.headers.get('content-type'), /text\/csv/);
  const csv = await csvRes.text();
  const [head] = csv.split('\n');
  assert.equal(head, 'id,published_at,title,url,focus_keyword,seo_score,status,mode,dry_run,provider,sitemap_resubmitted_at,sitemap_ok,indexing_requested,coverage_state,indexing_inspected_at,source,durable');
  assert.ok(csv.includes('https://my-demo-blog.blogspot.com/'), 'rows carry the published URL');
  assert.ok(csv.includes('mobile photography tips'), 'rows carry the focus keyword');

  const summary = await json(await call('GET', '/api/publish-log/summary'));
  assert.ok(summary.rows >= 2);
  assert.equal(summary.livePublishes, 0, 'fake-provider publishes are not live');
  assert.equal(summary.failed, 1);
  assert.ok(summary.byDay.length >= 1, 'per-day counts');
  assert.equal(summary.byDay.reduce((a, d) => a + d.rows, 0), summary.rows - summary.failed);
  assert.ok(typeof summary.averageSeoScore === 'number');

  const filtered = await json(await call('GET', '/api/publish-log?status=published'));
  assert.ok(filtered.rows.every((r) => r.status === 'published'));
});

test('a manual Search Console indexing request can be recorded on the row', async () => {
  const list = await json(await call('GET', '/api/publish-log?status=published'));
  const id = list.rows[0].id;
  const updated = await json(await call('POST', `/api/publish-log/${id}/indexing-requested`, {
    body: { requested: true, note: 'requested in the Search Console UI by the publishing agent' },
  }));
  assert.equal(updated.indexingRequested, true);
  assert.match(updated.indexingRequestedNote, /Search Console UI/);
  assert.ok(updated.indexingInspectedAt);
  const missing = await call('POST', '/api/publish-log/pub_nope/indexing-requested', { body: {} });
  assert.equal(missing.status, 404);
});

test('already-published posts are backfilled once, flagged as estimated', async () => {
  const userId = db.prepare('SELECT id FROM users LIMIT 1').get().id;
  // A post published before the ledger existed: it lives in the drafts store.
  await drafts.save({
    id: 'legacy-1', userId, blogId: 'fake-blog-1', title: 'An older post', html: '<p>x</p>',
    metaDescription: '', focusKeyword: 'legacy keyword', labels: '[]', status: 'published',
    publishedUrl: 'https://my-demo-blog.blogspot.com/2026/12/older.html',
    seoJson: '{"score":81,"checks":[]}',
    createdAt: '2026-12-10T09:00:00.000Z', updatedAt: '2026-12-10T09:00:00.000Z',
  });
  await ledger.backfill();
  await ledger.backfill(); // idempotent
  const rows = db.prepare("SELECT * FROM publishes WHERE post_id = 'legacy-1'").all();
  assert.equal(rows.length, 1);
  assert.equal(rows[0].source, 'backfill');
  assert.equal(rows[0].published_at_estimated, 1);
  assert.equal(rows[0].seo_score, 81);
  assert.equal(rows[0].url, 'https://my-demo-blog.blogspot.com/2026/12/older.html');
});

test('with a Blob store configured each row is mirrored, and reads merge both sides', async () => {
  const calls = [];
  const objects = new Map();
  blobStore.__setClient(() => ({
    put: async (pathname, body, options) => {
      calls.push({ pathname, body, options });
      objects.set(pathname, body);
      return { pathname, url: `https://blob.example/${pathname}` };
    },
    list: async () => ({ blobs: [...objects.keys()].map((p) => ({ pathname: p, url: `https://blob.example/${p}` })), hasMore: false }),
    get: async (url) => ({ statusCode: 200, stream: new Response(objects.get(url.replace('https://blob.example/', ''))).body }),
  }));
  process.env.BLOB_READ_WRITE_TOKEN = 'vercel_blob_rw_test';
  try {
    const blogs = await json(await call('GET', '/api/blogs'));
    const pub = await json(await call('POST', '/api/publish-now', { body: { blogId: blogs.items[0].id, ...FIELDS, mode: 'publish' } }));

    assert.equal(calls.length, 1, 'one object per publish, never a shared document');
    assert.match(calls[0].pathname, /^publish-ledger\/\d{4}-\d{2}-\d{2}\/pub_[a-z0-9]+\.json$/);
    assert.equal(calls[0].options.access, 'private');
    assert.equal(calls[0].options.addRandomSuffix, false);
    assert.equal(calls[0].options.allowOverwrite, true);
    assert.equal(calls[0].options.contentType, 'application/json');
    const mirrored = JSON.parse(calls[0].body);
    assert.equal(mirrored.url, pub.result.url);
    assert.equal(mirrored.focusKeyword, 'mobile photography tips');
    assert.equal(typeof mirrored.seoScore, 'number');

    const row = await json(await call('GET', `/api/publish-log/${pub.publishLogId}`));
    assert.equal(row.durable, 'blob');

    // A row another instance wrote exists only on the durable side: reads merge it in.
    const remoteOnly = { ...mirrored, id: 'pub_remote0001', url: 'https://my-demo-blog.blogspot.com/2026/12/from-another-instance.html', title: 'From another instance', publishedAt: new Date().toISOString() };
    objects.set('publish-ledger/2026-12-13/pub_remote0001.json', JSON.stringify(remoteOnly));

    const merged = await json(await call('GET', '/api/publish-log?source=auto'));
    assert.ok(merged.rows.find((r) => r.id === 'pub_remote0001'), 'durable-only row is visible');
    assert.equal(merged.durableMirror, 'on');

    const localOnly = await json(await call('GET', '/api/publish-log?source=local'));
    assert.ok(!localOnly.rows.find((r) => r.id === 'pub_remote0001'), 'local source stays local');
  } finally {
    delete process.env.BLOB_READ_WRITE_TOKEN;
    blobStore.__reset();
  }
});

test('a ledger write failure never breaks the publish itself', async () => {
  const blogs = await json(await call('GET', '/api/blogs'));
  const original = ledger.recordPublish;
  ledger.recordPublish = async () => { throw new Error('disk on fire'); };
  try {
    const res = await call('POST', '/api/publish-now', { body: { blogId: blogs.items[0].id, ...FIELDS, mode: 'publish' } });
    assert.equal(res.status, 200, 'publish still succeeds');
    const body = await res.json();
    assert.equal(body.ok, true);
    assert.equal(body.publishLogId, null);
  } finally {
    ledger.recordPublish = original;
  }
});
