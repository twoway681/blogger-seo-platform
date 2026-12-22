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
  // The byline is the publication's name, and the publish path adds it to every body.
  assert.match(String(pub.result.content), /<p class="bs-byline"><em>By (?:<a [^>]*rel="author"[^>]*>)?My Demo Blog/,
    'the published body carries the publication byline, linking the author page');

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
  assert.equal(head, 'id,published_at,title,url,focus_keyword,seo_score,status,mode,dry_run,provider,sitemap_resubmitted_at,sitemap_ok,indexing_requested,coverage_state,indexing_inspected_at,source,durable,presence,presence_checked_at,withdrawn_at,test_payload');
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

    // The row is written when the publish starts and again when it finishes, so the object is
    // written twice; what must hold is that both writes are the same object at the same
    // pathname - one object per publish, never a read-modify-write of a shared document. The
    // last write is the one a reader gets, so that is the row the rest of this test reads.
    const pathnames = new Set(calls.map((c) => c.pathname));
    assert.equal(pathnames.size, 1, 'one object per publish, never a shared document');
    assert.equal(JSON.parse(calls[0].body).status, 'attempted', 'the row is written when the publish starts');
    const final = calls[calls.length - 1];
    assert.match(final.pathname, /^publish-ledger\/\d{4}-\d{2}-\d{2}\/pub_[a-z0-9]+\.json$/);
    assert.equal(final.options.access, 'private');
    assert.equal(final.options.addRandomSuffix, false);
    assert.equal(final.options.allowOverwrite, true);
    assert.equal(final.options.contentType, 'application/json');
    const mirrored = JSON.parse(final.body);
    assert.equal(mirrored.status, 'published', 'the finished row is what the durable copy holds');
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

test('the report shape carries the six facts a metrics report needs', async () => {
  const report = await json(await call('GET', '/api/publish-log?format=report'));
  assert.equal(report.schemaVersion, 'publish-ledger/1');
  assert.ok(report.generatedAt, 'a report says when it was generated');
  assert.ok(report.period && 'since' in report.period && 'until' in report.period);
  assert.equal(typeof report.totals.rows, 'number');
  assert.ok(report.totals.bySource, 'totals say how the rows got here');

  const posted = report.posts.find((p) => p.source === 'publish' && p.url);
  assert.ok(posted, 'a row written by the publish flow is in the report');
  assert.ok(posted.publishedAt, 'publish time');
  assert.equal(typeof posted.seoScore, 'number', 'SEO score');
  assert.equal(posted.focusKeyword, 'mobile photography tips', 'focus keyword');
  assert.equal(posted.sitemap.ok, true, 'sitemap resubmitted');
  assert.ok(posted.sitemap.resubmittedAt);
  assert.equal(posted.indexing.requested, false, 'indexing requested is recorded, not assumed');
  assert.match(posted.indexing.note, /read-only/);
  assert.equal(posted.live, false, 'the fake provider is never a live publish');
  assert.ok(!('seoJson' in posted), 'the report does not dump the raw analysis');

  const scoped = await json(await call('GET', '/api/publish-log?format=report&since=2026-12-01&until=2026-12-31T23:59:59Z'));
  assert.equal(scoped.period.since, '2026-12-01');
  assert.equal(scoped.period.until, '2026-12-31T23:59:59Z');
});

test('syncing from Blogger copies the posts the ledger does not know, once', async () => {
  const blogs = await json(await call('GET', '/api/blogs'));
  const blogId = String(blogs.items[0].id);
  const first = await json(await call('POST', '/api/publish-log/sync', { body: {} }));
  assert.ok(first.scanned > 0, 'it read the blog through the provider');
  assert.ok(first.added > 0, 'it copied the posts the ledger had no row for');
  assert.equal(first.rows.length, first.added);

  const rows = await json(await call('GET', `/api/publish-log?blogId=${blogId}`));
  const synced = rows.rows.filter((r) => r.source === 'blogger_sync');
  assert.ok(synced.length >= 1);
  const row = synced[0];
  assert.ok(row.url, 'a synced row carries the post URL');
  assert.ok(row.publishedAt, 'and the publish time Blogger reports');
  assert.equal(row.publishedAtEstimated, false, 'Blogger observed that time, it is not estimated');
  assert.equal(row.seoScore, null, 'a score the app never computed stays null');
  assert.equal(row.focusKeyword, '', 'so does a keyword it never saw');
  assert.equal(row.sitemapOk, null, 'the sitemap step was never observed');
  assert.match(row.indexingRequestedNote, /copied it from Blogger/);
  // `live` follows the provider: a synced row from the real Blogger API is a live
  // publish; the offline fake provider is never counted as one.
  assert.equal(row.live, row.provider === 'google');

  const again = await json(await call('POST', '/api/publish-log/sync', { body: {} }));
  assert.equal(again.added, 0, 'a second sync adds nothing');
});

test('a sync never duplicates a post the publish flow already recorded', async () => {
  const blogs = await json(await call('GET', '/api/blogs'));
  const pub = await json(await call('POST', '/api/publish-now', { body: { blogId: blogs.items[0].id, ...FIELDS, mode: 'publish' } }));
  const original = provider.listPosts;
  provider.listPosts = async () => ({
    items: [{ id: 'fake-post-1001', url: pub.result.url, title: FIELDS.title, published: '2026-12-14T00:00:00.000Z' }],
  });
  try {
    const r = await json(await call('POST', '/api/publish-log/sync', { body: {} }));
    assert.equal(r.added, 0, 'the ledger row written at publish time wins');
    const rows = await json(await call('GET', '/api/publish-log?status=published'));
    assert.equal(rows.rows.filter((x) => x.url === pub.result.url && x.source === 'blogger_sync').length, 0,
      'no copied row was added for the URL the flow already recorded');
  } finally {
    provider.listPosts = original;
  }
});

// A publish must never fail because the ledger did, and the ledger must never fail
// quietly: the response says the row is missing, and the log reports it until a later
// write succeeds.
test('a ledger write that fails is reported in the response and in the log', async () => {
  const blogs = await json(await call('GET', '/api/blogs'));
  const blogId = blogs.items[0].id;
  const original = ledger.recordPublish;
  ledger.recordPublish = async () => { throw new Error('blob store refused the write'); };
  let res;
  try {
    res = await json(await call('POST', '/api/publish-now', { body: { blogId, ...FIELDS, mode: 'publish' } }));
  } finally {
    ledger.recordPublish = original;
  }
  assert.equal(res.publishLogId, null, 'no row was written, so there is no id to claim');
  assert.deepEqual(res.ledger, { recorded: false, error: 'blob store refused the write' });
  assert.ok(res.result && res.result.url, 'the post still published');

  const log = await json(await call('GET', '/api/publish-log'));
  assert.equal(log.ledgerHealth.ok, false);
  assert.equal(log.ledgerHealth.lastError, 'blob store refused the write');
  assert.ok(log.ledgerHealth.failures >= 1);
  assert.ok(log.ledgerHealth.lastErrorAt, 'the failure is dated');

  const good = await json(await call('POST', '/api/publish-now', { body: { blogId, ...FIELDS, mode: 'publish' } }));
  assert.deepEqual(good.ledger, { recorded: true, error: null });
  const after = await json(await call('GET', '/api/publish-log'));
  assert.equal(after.ledgerHealth.ok, true, 'a later write clears the failure');
  assert.equal(after.ledgerHealth.lastError, null);
});

// --- The ledger against the blog as it is now ---------------------------------
// A row used to mean "this was published". That is not the same as "this is on the
// blog": a post gets deleted, and a report that counts the row keeps claiming a page
// that returns 404. These tests pin the reconciliation.

function insertPublishedRow({ id, blogId, bloggerPostId, url, providerName = 'google', status = 'published', testPayload = 0 }) {
  const userId = db.prepare('SELECT id FROM users LIMIT 1').get().id;
  const now = new Date().toISOString();
  db.prepare(`INSERT INTO publishes
    (id, user_id, blog_id, blogger_post_id, url, title, focus_keyword, mode, status, dry_run,
     provider, published_at, source, presence, presence_checked_at, test_payload, created_at)
    VALUES (?, ?, ?, ?, ?, ?, '', 'publish', ?, 0, ?, ?, 'publish', 'present', ?, ?, ?)`)
    .run(id, userId, blogId, bloggerPostId, url, 'A row for the reconciliation test', status, providerName, now, now, testPayload, now);
  return id;
}

// The sync only withdraws on a listing that could hold every post, and only the real
// provider can attest to that; the stub stands in for the real one here.
function stubBlogger({ blogs, posts }) {
  const originals = { listBlogs: provider.listBlogs, listPosts: provider.listPosts, isGoogle: provider.isGoogle };
  provider.isGoogle = () => true;
  provider.listBlogs = async () => ({ items: blogs });
  provider.listPosts = async (user, blogId) => posts(blogId);
  return () => {
    provider.listBlogs = originals.listBlogs;
    provider.listPosts = originals.listPosts;
    provider.isGoogle = originals.isGoogle;
  };
}

test('a post deleted from the blog flips its row to withdrawn, and the published count drops by one', async () => {
  const blogId = 'blog-recon-1';
  insertPublishedRow({ id: 'pub_recon_a', blogId, bloggerPostId: 'post-a', url: 'https://recon.example/a' });
  insertPublishedRow({ id: 'pub_recon_b', blogId, bloggerPostId: 'post-b', url: 'https://recon.example/b' });

  const before = await json(await call('GET', '/api/publish-log/summary'));
  const liveBefore = before.livePublishes;
  const withdrawnBefore = before.withdrawn;
  assert.ok(liveBefore >= 2, 'two rows whose post exists are counted live');

  // Blogger now lists only post a. post b was deleted.
  const restore = stubBlogger({
    blogs: [{ id: blogId, name: 'Recon', url: 'https://recon.example' }],
    posts: () => ({ items: [{ id: 'post-a', url: 'https://recon.example/a', title: 'A', published: '2026-12-16T04:00:00.000Z' }] }),
  });
  let sync;
  try {
    sync = await json(await call('POST', '/api/publish-log/sync', { body: {} }));
  } finally { restore(); }

  assert.equal(sync.withdrawn, 1, 'exactly the row whose post is gone is withdrawn');
  assert.ok(sync.reconciled[0].complete, 'the listing was complete, so absence means deleted');

  const after = await json(await call('GET', '/api/publish-log/summary'));
  assert.equal(after.livePublishes, liveBefore - 1, 'the published count drops by exactly one');
  assert.equal(after.withdrawn, withdrawnBefore + 1, 'and the withdrawn count carries it instead');

  // Kept, not deleted: the record of what went out and came back down is the point.
  const rows = await json(await call('GET', '/api/publish-log?limit=2000'));
  const gone = rows.rows.find((r) => r.id === 'pub_recon_b');
  assert.ok(gone, 'the withdrawn row is still in the log');
  assert.equal(gone.presence, 'withdrawn');
  assert.ok(gone.withdrawnAt, 'the date the post left the blog is recorded');
  assert.equal(gone.live, false);
  const kept = rows.rows.find((r) => r.id === 'pub_recon_a');
  assert.equal(kept.presence, 'present', 'the post that is still there stays present');
  assert.equal(kept.live, true);

  // Idempotent, and the withdrawal date does not move on a later sync.
  const restore2 = stubBlogger({
    blogs: [{ id: blogId, name: 'Recon', url: 'https://recon.example' }],
    posts: () => ({ items: [{ id: 'post-a', url: 'https://recon.example/a', title: 'A' }] }),
  });
  let again;
  try {
    again = await json(await call('POST', '/api/publish-log/sync', { body: {} }));
  } finally { restore2(); }
  assert.equal(again.withdrawn, 0, 'a second sync withdraws nothing new');
  const stillGone = (await json(await call('GET', '/api/publish-log?limit=2000'))).rows.find((r) => r.id === 'pub_recon_b');
  assert.equal(stillGone.withdrawnAt, gone.withdrawnAt, 'the withdrawal date is the first one, not the latest check');
});

test('a truncated listing withdraws nothing: a post on page two is not a deleted post', async () => {
  const blogId = 'blog-recon-trunc';
  insertPublishedRow({ id: 'pub_recon_t', blogId, bloggerPostId: 'post-t', url: 'https://recon.example/t' });
  // Blogger pages its posts. A full page, or a next-page token, proves the listing is
  // partial, and then the absence of a row's post proves nothing.
  const restore = stubBlogger({
    blogs: [{ id: blogId, name: 'Recon', url: 'https://recon.example' }],
    posts: () => ({ items: Array.from({ length: 150 }, (_, i) => ({ id: `other-${i}`, url: `https://recon.example/other-${i}` })), nextPageToken: 'page2' }),
  });
  let sync;
  try {
    sync = await json(await call('POST', '/api/publish-log/sync', { body: {} }));
  } finally { restore(); }
  assert.equal(sync.withdrawn, 0, 'nothing was withdrawn from a partial listing');
  assert.ok(sync.truncated.length >= 1, 'the response says the listing was partial');
  assert.ok(sync.unknown >= 1, 'the unchecked rows are reported as unknown');
  const row = (await json(await call('GET', '/api/publish-log?limit=2000'))).rows.find((r) => r.id === 'pub_recon_t');
  assert.equal(row.presence, 'present', 'the row keeps what the last complete check saw');
  assert.equal(row.live, true);
});

test('a row that lives only in the durable mirror is reconciled too', async () => {
  // On a serverless host the instance that runs the sync is usually not the one that
  // served the publish. If reconciliation only walked the local table, a deleted post
  // would stay live forever on every instance that never published it.
  const objects = new Map();
  const path = 'publish-ledger/2026-12-16/pub_durable_only.json';
  blobStore.__setClient(() => ({
    put: async (pathname, body) => { objects.set(pathname, body); return { pathname, url: `https://blob.example/${pathname}` }; },
    list: async () => ({ blobs: [...objects.keys()].map((p) => ({ pathname: p, url: `https://blob.example/${p}` })), hasMore: false }),
    get: async (url) => ({ statusCode: 200, stream: new Response(objects.get(url.replace('https://blob.example/', ''))).body }),
  }));
  process.env.BLOB_READ_WRITE_TOKEN = 'vercel_blob_rw_test';
  const userId = db.prepare('SELECT id FROM users LIMIT 1').get().id;
  objects.set(path, JSON.stringify({
    id: 'pub_durable_only', userId, blogId: 'blog-durable-1', bloggerPostId: 'gone-1',
    url: 'https://durable.example/gone', title: 'Published by another instance',
    status: 'published', mode: 'publish', provider: 'google', dryRun: false,
    publishedAt: '2026-12-16T05:00:00.000Z', createdAt: '2026-12-16T05:00:00.000Z',
    presence: 'present', presenceCheckedAt: '2026-12-16T05:00:00.000Z', testPayload: false,
  }));
  const restore = stubBlogger({
    blogs: [{ id: 'blog-durable-1', name: 'Durable', url: 'https://durable.example' }],
    posts: () => ({ items: [] }),
  });
  let sync;
  try {
    sync = await json(await call('POST', '/api/publish-log/sync', { body: {} }));
    assert.equal(sync.withdrawn, 1, 'the durable-only row was withdrawn');
    const written = JSON.parse(objects.get(path));
    assert.equal(written.presence, 'withdrawn', 'and the durable copy is the one that changed');
    assert.ok(written.withdrawnAt, 'with the date it was found gone');
    const merged = await json(await call('GET', '/api/publish-log?source=auto'));
    const row = merged.rows.find((r) => r.id === 'pub_durable_only');
    assert.equal(row.presence, 'withdrawn');
    assert.equal(row.live, false);
    assert.equal(sync.durableErrors, 0, 'and the write was awaited, so the answer is on the durable copy already');
  } finally {
    restore();
    delete process.env.BLOB_READ_WRITE_TOKEN;
    blobStore.__reset();
  }
});

test('the sync asks Blogger which blogs exist instead of trusting this instance', async () => {
  const restore = stubBlogger({
    blogs: [{ id: 'blog-not-in-sqlite', name: 'Second blog', url: 'https://second.example' }],
    posts: () => ({ items: [{ id: 'far-post-1', url: 'https://second.example/2026/12/far.html', title: 'Far post', published: '2026-12-15T00:00:00.000Z' }] }),
  });
  let sync;
  try {
    sync = await json(await call('POST', '/api/publish-log/sync', { body: {} }));
  } finally { restore(); }
  assert.equal(sync.blogSource, 'blogger_api');
  assert.deepEqual(sync.blogs.map((b) => b.id), ['blog-not-in-sqlite'], 'the blog Blogger reported is the one that was read');
  assert.equal(sync.added, 1, 'its post was copied even though this instance never saw the blog');
  const row = (await json(await call('GET', '/api/publish-log?limit=2000'))).rows.find((r) => r.blogId === 'blog-not-in-sqlite');
  assert.ok(row, 'the row names the blog it came from');
  assert.equal(row.presence, 'present', 'a post Blogger just listed is on the blog');
});

test('a test payload is kept in the log and counted nowhere', async () => {
  const blogs = await json(await call('GET', '/api/blogs'));
  const before = await json(await call('GET', '/api/publish-log/summary'));
  const res = await json(await call('POST', '/api/publish-now', {
    body: { blogId: blogs.items[0].id, ...FIELDS, title: 'Test lane audit payload', mode: 'publish', test: true },
  }));
  assert.ok(res.publishLogId, 'the attempt is in the record');
  const row = await json(await call('GET', `/api/publish-log/${res.publishLogId}`));
  assert.equal(row.testPayload, true, 'marked as a test at write time');
  assert.equal(row.live, false, 'a test is never a live publish');

  const after = await json(await call('GET', '/api/publish-log/summary'));
  assert.equal(after.testPayloads, before.testPayloads + 1, 'it is counted as a test payload');
  assert.equal(after.rows, before.rows, 'and not as a row in any other number');
  assert.equal(after.livePublishes, before.livePublishes);
  assert.equal(after.byDay.reduce((a, d) => a + d.rows, 0), before.byDay.reduce((a, d) => a + d.rows, 0),
    'the day it was sent on did not gain a row');

  // A payload that says test only in its title is caught the same way.
  const titled = await json(await call('POST', '/api/publish-now', {
    body: { blogId: blogs.items[0].id, ...FIELDS, title: 'Test payload for the lane audit', mode: 'publish' },
  }));
  const titledRow = await json(await call('GET', `/api/publish-log/${titled.publishLogId}`));
  assert.equal(titledRow.testPayload, true, 'the title fallback covers payloads sent by hand with no flag');
});

test('a payload titled as a test is out of the counts even when its row predates the flag', async () => {
  // The row that sat in the log on 16 December had no flag: the column did not exist.
  // The title test has to catch it too, or the report counts a test as a post.
  const before = await json(await call('GET', '/api/publish-log/summary'));
  const blogId = 'blog-legacy-test';
  insertPublishedRow({ id: 'pub_legacy_test', blogId, bloggerPostId: 'legacy-test', url: 'https://recon.example/test', testPayload: 0 });
  db.prepare("UPDATE publishes SET title = 'Test lane audit payload' WHERE id = 'pub_legacy_test'").run();
  const row = (await json(await call('GET', '/api/publish-log?limit=2000'))).rows.find((r) => r.id === 'pub_legacy_test');
  assert.equal(row.testPayload, true, 'the title alone is enough');
  assert.equal(row.live, false);
  const after = await json(await call('GET', '/api/publish-log/summary'));
  assert.equal(after.testPayloads, before.testPayloads + 1);
});

test('a publish records its own presence check, dated', async () => {
  const blogs = await json(await call('GET', '/api/blogs'));
  const res = await json(await call('POST', '/api/publish-now', { body: { blogId: blogs.items[0].id, ...FIELDS, mode: 'publish' } }));
  const row = await json(await call('GET', `/api/publish-log/${res.publishLogId}`));
  assert.equal(row.presence, 'present', 'Blogger handed back the post, so it was on the blog at that moment');
  assert.ok(row.presenceCheckedAt, 'and the check is dated');
  assert.equal(row.live, false, 'the fake provider still does not make it a live publish');
});

test('the durable mirror is not disabled by a temporary data directory on a serverless host', () => {
  const store = require('../server/ledger/blobStore');
  const original = process.env.VERCEL;
  process.env.DATA_DIR = '/tmp/bsp-guard-check';
  delete require.cache[require.resolve('../server/config')];
  try {
    process.env.VERCEL = '1';
    assert.equal(store.enabled(), Boolean(store.token && store.token()), 'a serverless host always mirrors when it has a token');
  } finally {
    if (original === undefined) delete process.env.VERCEL; else process.env.VERCEL = original;
  }
});
