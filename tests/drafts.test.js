'use strict';
// Drafts are user content: they must outlive the instance that saved them. These
// tests pin the contract - drafts live in the object store, an empty SQLite file
// does not lose them, and every read path goes through the repository.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');

process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'bsp-drafts-'));
process.env.PROVIDER = 'fake';
process.env.PUBLISH_MODE = 'dry_run';
delete process.env.BLOB_READ_WRITE_TOKEN;
delete process.env.IMAGE_STORAGE;
delete process.env.DRAFTS_STORAGE;

const { createApp } = require('../server/index');
const config = require('../server/config');
const db = require('../server/db');
const drafts = require('../server/posts/repo');

let base; let server; let cookie;
async function call(method, p, { body, redirect = 'manual' } = {}) {
  const headers = cookie ? { Cookie: cookie } : {};
  let payload;
  if (body !== undefined) { headers['Content-Type'] = 'application/json'; payload = JSON.stringify(body); }
  const res = await fetch(`${base}${p}`, { method, headers, body: payload, redirect });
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
const userId = () => db.prepare('SELECT id FROM users LIMIT 1').get().id;

test.before(async () => {
  const app = createApp();
  await new Promise((resolve) => { server = app.listen(0, resolve); });
  base = `http://127.0.0.1:${server.address().port}`;
  const start = await call('GET', '/auth/google');
  const cb = new URL(start.headers.get('location'));
  await call('GET', cb.pathname + cb.search);
  await call('GET', '/api/blogs');
});
test.after(() => server && server.close());

test('with no Blob store connected, drafts fall back to the local object store', () => {
  assert.equal(config.blobConfigured, false);
  assert.equal(config.objectStore, 'local');
  assert.equal(config.paths.objects, path.join(process.env.DATA_DIR, 'objects'));
});

test('a saved draft is an object in the store, not a row in SQLite', async () => {
  const post = await json(await call('POST', '/api/posts', { body: { blogId: 'fake-blog-1', title: 'Where do I live?' } }));
  await call('PUT', `/api/posts/${post.id}`, { body: { html: '<p>Stored outside the database.</p>' } });

  const file = path.join(config.paths.objects, 'drafts', userId(), `${post.id}.json`);
  assert.ok(fs.existsSync(file), `expected draft object at ${file}`);
  const stored = JSON.parse(fs.readFileSync(file, 'utf8'));
  assert.equal(stored.title, 'Where do I live?');
  assert.equal(stored.userId, userId());

  const legacy = db.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'posts'").get();
  assert.equal(legacy, undefined, 'the posts table is gone from the SQLite schema');
});

test('a draft survives an instance whose SQLite rows are gone', async () => {
  const post = await json(await call('POST', '/api/posts', { body: { blogId: 'fake-blog-1', title: 'Survives a cold instance' } }));
  await call('PUT', `/api/posts/${post.id}`, { body: { html: '<p>Written on instance A.</p>', labels: ['Trails'] } });

  // What a different instance looks like: the same durable store, an empty database.
  db.exec('DELETE FROM sessions; DELETE FROM indexing; DELETE FROM search_console; DELETE FROM blogs; DELETE FROM users;');

  const again = await json(await call('GET', `/api/posts/${post.id}`));
  assert.equal(again.title, 'Survives a cold instance');
  assert.ok(again.html.includes('Written on instance A.'));
  assert.equal(again.labels, JSON.stringify(['Trails']));

  const list = await json(await call('GET', '/api/posts'));
  assert.ok(list.items.find((p) => p.id === post.id), 'draft is still listed');
});

test('draft CRUD round-trips through the repository', async () => {
  const created = await drafts.create(userId(), { blogId: 'fake-blog-1', title: 'Repo draft' });
  assert.match(created.id, /^post_[0-9a-f]{24}$/);
  assert.equal(created.status, 'draft');
  assert.equal(created.labels, '[]');

  const updated = await drafts.update(userId(), created.id, { html: '<p>Body</p>', metaDescription: 'Desc' });
  assert.equal(updated.html, '<p>Body</p>');
  assert.equal(updated.title, 'Repo draft', 'fields not in the patch are untouched');
  assert.ok(Date.parse(updated.updatedAt) >= Date.parse(created.updatedAt));

  assert.equal(await drafts.get(userId(), 'post_missing'), null);
  await drafts.remove(userId(), created.id);
  assert.equal(await drafts.get(userId(), created.id), null);
  assert.equal(await drafts.get(userId(), null), null);
});

test('drafts are scoped to their owner', async () => {
  const created = await drafts.create(userId(), { blogId: 'fake-blog-1', title: 'Private draft' });
  assert.equal(await drafts.get('user_someone_else', created.id), null);
  assert.deepEqual(await drafts.list('user_someone_else'), []);
  // And the key layout keeps one user's drafts under their own prefix.
  assert.ok(drafts.keyFor(userId(), created.id).startsWith(`drafts/${userId()}/`));
});

test('the list is newest-first and skips a corrupt object', async () => {
  const older = await drafts.create(userId(), { blogId: 'fake-blog-1', title: 'Older' });
  await drafts.save({ ...older, updatedAt: new Date(Date.now() - 3600_000).toISOString() });
  const newer = await drafts.create(userId(), { blogId: 'fake-blog-1', title: 'Newer' });
  await drafts.save({ ...newer, updatedAt: new Date().toISOString() });

  const list = await drafts.list(userId());
  const titles = list.map((p) => p.title);
  assert.ok(titles.indexOf('Newer') < titles.indexOf('Older'), 'newest first');

  fs.writeFileSync(path.join(config.paths.objects, 'drafts', userId(), 'post_corrupt.json'), '{not json');
  const still = await drafts.list(userId());
  assert.equal(still.length, list.length, 'a corrupt object does not break the list');
  assert.ok(still.every((p) => p.id !== 'post_corrupt'));
});

test('publishing writes the result back to the stored draft', async () => {
  const post = await json(await call('POST', '/api/posts', { body: { blogId: 'fake-blog-1', title: 'Publish me' } }));
  await call('PUT', `/api/posts/${post.id}`, { body: { html: '<p>Body for publishing.</p>' } });
  const pub = await json(await call('POST', `/api/posts/${post.id}/publish`, { body: { mode: 'publish' } }));
  assert.equal(pub.ok, true);

  const stored = await drafts.get(userId(), post.id);
  assert.equal(stored.status, 'published');
  assert.equal(stored.publishedUrl, pub.result.url);
  assert.equal(stored.bloggerPostId, pub.result.id);
  assert.ok(JSON.parse(stored.seoJson).score >= 0, 'SEO snapshot stored');
  const payload = JSON.parse(stored.lastPayloadJson);
  assert.equal(payload.payload.title, 'Publish me', 'exact payload kept for audit');
  assert.ok(payload.payload.content.includes('Body for publishing.'));
  assert.equal(payload.result.url, pub.result.url);
});

test('publish-now still works without a stored draft', async () => {
  const res = await json(await call('POST', '/api/publish-now', {
    body: { blogId: 'fake-blog-1', title: 'No draft row', html: '<p>Straight from the editor.</p>' },
  }));
  assert.equal(res.ok, true);
  assert.equal(res.status, 'published');
});

test('a store failure after publishing never reads as a failed publish', async () => {
  const objects = require('../server/storage/objects');
  const realDriver = objects.driver;
  const post = await json(await call('POST', '/api/posts', { body: { blogId: 'fake-blog-1', title: 'Store hiccup' } }));
  await call('PUT', `/api/posts/${post.id}`, { body: { html: '<p>Body survives a store outage.</p>' } });

  // Reads keep working; the write-back after publishing fails.
  objects.driver = () => ({
    name: 'broken',
    async put() { throw new Error('store unavailable'); },
    get: (...args) => realDriver().get(...args),
    delete: (...args) => realDriver().delete(...args),
    list: (...args) => realDriver().list(...args),
  });
  try {
    const pub = await json(await call('POST', `/api/posts/${post.id}/publish`, { body: { mode: 'publish' } }));
    assert.equal(pub.ok, true, 'the post did publish');
    assert.equal(pub.status, 'published');
    assert.ok(pub.result.url);
    assert.match(pub.draftSaveError, /store unavailable/);
  } finally {
    objects.driver = realDriver;
  }
});
