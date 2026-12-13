'use strict';
// The Vercel Blob driver, exercised against a stub of the SDK so the call shape
// (access mode, deterministic pathnames, overwrite, pagination) is pinned without
// a live store or a token.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');

process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'bsp-blob-'));
process.env.BLOB_READ_WRITE_TOKEN = 'vercel_blob_rw_teststore_0000';
process.env.PROVIDER = 'fake';
process.env.PUBLISH_MODE = 'dry_run';
delete process.env.IMAGE_STORAGE;
delete process.env.DRAFTS_STORAGE;
delete process.env.BLOB_ACCESS;

// --- stub @vercel/blob -------------------------------------------------------
const store = new Map();
const calls = { put: [], get: [], del: [], list: [] };
const PAGE = 2; // small pages so pagination is actually exercised
const fakeSdk = {
  async put(pathname, body, options) {
    calls.put.push({ pathname, options, body });
    store.set(pathname, Buffer.isBuffer(body) ? Buffer.from(body) : String(body));
    return { pathname, url: `https://blob.test/${pathname}`, downloadUrl: `https://blob.test/${pathname}?download=1`, contentType: options.contentType };
  },
  async get(pathname, options) {
    calls.get.push({ pathname, options });
    if (!store.has(pathname)) return null;
    const bytes = Buffer.from(store.get(pathname));
    return {
      statusCode: 200,
      stream: new ReadableStream({ start(c) { c.enqueue(new Uint8Array(bytes)); c.close(); } }),
      headers: new Headers(),
      blob: { pathname, url: `https://blob.test/${pathname}`, size: bytes.length, contentType: 'application/octet-stream' },
    };
  },
  async del(pathname, options) {
    calls.del.push({ pathname, options });
    store.delete(pathname);
  },
  async list({ prefix = '', cursor } = {}) {
    calls.list.push({ prefix, cursor });
    const all = [...store.keys()].filter((k) => k.startsWith(prefix)).sort();
    const start = cursor ? Number(cursor) : 0;
    const page = all.slice(start, start + PAGE);
    const next = start + PAGE < all.length ? String(start + PAGE) : undefined;
    return {
      blobs: page.map((p) => ({ pathname: p, url: `https://blob.test/${p}`, downloadUrl: '', size: 1, uploadedAt: new Date(), etag: 'etag' })),
      cursor: next,
      hasMore: Boolean(next),
    };
  },
};
const sdkPath = require.resolve('@vercel/blob');
require.cache[sdkPath] = { id: sdkPath, filename: sdkPath, loaded: true, exports: fakeSdk };

const config = require('../server/config');
const drafts = require('../server/posts/repo');
const { processImage } = require('../server/images/pipeline');
const sharp = require('sharp');

test('a connected store switches drafts and images to Blob', () => {
  assert.equal(config.blobConfigured, true);
  assert.equal(config.objectStore, 'blob');
  assert.equal(config.imageStorage, 'blob');
  assert.equal(config.blob.access, 'public');
});

test('a draft is written as one JSON object under the user prefix', async () => {
  const created = await drafts.create('user_abc', { blogId: 'fake-blog-1', title: 'Blob draft' });
  const key = `drafts/user_abc/${created.id}.json`;
  assert.ok(store.has(key), `expected ${key}`);

  const put = calls.put.find((c) => c.pathname === key);
  assert.equal(put.options.access, 'public');
  assert.equal(put.options.token, 'vercel_blob_rw_teststore_0000');
  assert.equal(put.options.contentType, 'application/json');
  assert.equal(put.options.addRandomSuffix, false, 'deterministic pathname');
  assert.equal(put.options.allowOverwrite, true, 'a rewrite must overwrite, not fail');

  const loaded = await drafts.get('user_abc', created.id);
  assert.equal(loaded.title, 'Blob draft');
  const read = calls.get.find((c) => c.pathname === key);
  assert.equal(read.options.access, 'public');
  assert.equal(read.options.useCache, false, 'a just-saved draft is never read from the CDN');
});

test('updates overwrite the same object and listing pages through the store', async () => {
  const created = await drafts.create('user_pages', { blogId: 'fake-blog-1', title: 'One' });
  await drafts.update('user_pages', created.id, { title: 'One (edited)' });
  for (const title of ['Two', 'Three', 'Four']) {
    await drafts.create('user_pages', { blogId: 'fake-blog-1', title });
  }
  const list = await drafts.list('user_pages');
  assert.equal(list.length, 4, 'every page of results is collected');
  assert.ok(list.some((p) => p.title === 'One (edited)'));
  assert.ok(calls.list.length >= 2, 'the list call paginated');
  assert.ok(calls.list.every((c) => c.prefix === 'drafts/user_pages/'));

  await drafts.remove('user_pages', created.id);
  assert.ok(!store.has(`drafts/user_pages/${created.id}.json`));
  assert.equal((await drafts.list('user_pages')).length, 3);
});

test('image variants upload to Blob and the post HTML points at the CDN', async () => {
  const png = await sharp({ create: { width: 1000, height: 600, channels: 3, background: { r: 20, g: 90, b: 140 } } }).png().toBuffer();
  const result = await processImage({ buffer: png, originalName: 'Hero Shot.png', alt: 'Hero', userId: 'user_img' });

  assert.equal(result.variants.length, 3, '480/800/1000w for a 1000px source');
  for (const variant of result.variants) {
    assert.match(variant.url, /^https:\/\/blob\.test\/images\/hero-shot-[0-9a-f]{16}-\d+w\.webp$/);
    const put = calls.put.find((c) => c.pathname === `images/hero-shot-${variant.url.match(/-([0-9a-f]{16})-/)[1]}-${variant.width}w.webp`);
    assert.ok(put, 'variant uploaded under images/');
    assert.equal(put.options.contentType, 'image/webp');
    assert.equal(put.options.access, 'public', 'published images have to load for readers');
  }
  assert.ok(result.html.includes('https://blob.test/images/'), 'srcset uses CDN URLs');
  assert.ok(!result.html.includes('/uploads/'), 'no local disk URLs in the post');
});

test('a store that refuses the access mode names the setting to fix', async () => {
  const original = fakeSdk.put;
  fakeSdk.put = async () => { const err = new Error('Access denied'); err.name = 'BlobAccessError'; throw err; };
  await assert.rejects(() => drafts.create('user_denied', { blogId: 'fake-blog-1' }), (err) => {
    assert.equal(err.status, 502);
    assert.equal(err.code, 'object_store_error');
    assert.match(err.message, /BLOB_ACCESS/);
    return true;
  });
  fakeSdk.put = original;
});

test('the whole HTTP flow works with drafts and images on the Blob driver', async () => {
  const { createApp } = require('../server/index');
  const app = createApp();
  const server = await new Promise((resolve) => { const s = app.listen(0, () => resolve(s)); });
  const base = `http://127.0.0.1:${server.address().port}`;
  let cookie = '';
  const call = async (method, p, { body, form } = {}) => {
    const headers = cookie ? { Cookie: cookie } : {};
    let payload;
    if (form) payload = form;
    else if (body !== undefined) { headers['Content-Type'] = 'application/json'; payload = JSON.stringify(body); }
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
  };
  try {
    const start = await call('GET', '/auth/google');
    const cb = new URL(start.headers.get('location'));
    await call('GET', cb.pathname + cb.search);
    await call('GET', '/api/blogs');

    const post = await (await call('POST', '/api/posts', { body: { blogId: 'fake-blog-1', title: 'Blob end to end' } })).json();
    await call('PUT', `/api/posts/${post.id}`, { body: { html: '<p>Written to Blob.</p>' } });

    const png = await sharp({ create: { width: 1200, height: 800, channels: 3, background: { r: 30, g: 110, b: 60 } } }).png().toBuffer();
    const form = new FormData();
    form.append('image', new Blob([png], { type: 'image/png' }), 'field-notes.png');
    form.append('alt', 'Field notes');
    const img = await (await call('POST', '/api/images', { form })).json();
    assert.ok(img.html.includes('https://blob.test/images/'), 'image served from the store');
    assert.ok(!img.html.includes('/uploads/'), 'nothing points at local disk');

    const publish = await (await call('POST', `/api/posts/${post.id}/publish`, { body: { mode: 'publish' } })).json();
    assert.equal(publish.ok, true);
    assert.equal(publish.status, 'published');

    const listed = await (await call('GET', '/api/posts')).json();
    const row = listed.items.find((p) => p.id === post.id);
    assert.equal(row.status, 'published');
    assert.equal(row.publishedUrl, publish.result.url);

    const payload = await (await call('GET', `/api/posts/${post.id}/payload`)).json();
    assert.equal(payload.payload.title, 'Blob end to end', 'the stored payload is still auditable');
    assert.equal(payload.result.url, publish.result.url);
  } finally {
    server.close();
  }
});

test('a store that only accepts one access mode is detected, not fatal', async () => {
  const objects = require('../server/storage/objects');
  const original = fakeSdk.put;
  objects.__resetAccess();
  fakeSdk.put = async (pathname, body, options) => {
    if (options.access === 'public') { const err = new Error('Access denied'); err.name = 'BlobAccessError'; throw err; }
    store.set(pathname, String(body));
    return { pathname, url: `https://blob.test/${pathname}`, downloadUrl: '', contentType: options.contentType };
  };
  try {
    const created = await drafts.create('user_private', { blogId: 'fake-blog-1', title: 'Private store' });
    assert.ok(store.has(`drafts/user_private/${created.id}.json`), 'write went through on the other mode');
    assert.equal(objects.resolvedAccess(), 'private');
    assert.equal((await drafts.get('user_private', created.id)).title, 'Private store');
  } finally {
    fakeSdk.put = original;
    objects.__resetAccess();
  }
});
