'use strict';
// The durable ledger mirror answered "Failed to fetch blob: 400 Bad Request" on every
// read, so /api/publish-log reported count 0 with durableMirror "on": a full week of
// publishes that looked like nothing had ever been recorded. A 400 rather than a 401
// said it was the request, not the permission: the read used the store's declared access
// mode, and a public object asked for with private access is refused.

const test = require('node:test');
const assert = require('node:assert');
const path = require('node:path');
const blobStore = require('../server/ledger/blobStore.js');

function fakeClient({ publicHost = true, refuse = new Set() } = {}) {
  const objects = new Map();
  const calls = [];
  const host = publicHost ? 'https://store.public.blob.vercel-storage.com' : 'https://store.private.blob.vercel-storage.com';
  return {
    calls,
    objects,
    client: () => ({
      put: async (pathname, body, options) => {
        calls.push({ op: 'put', pathname, options });
        if (refuse.has(`put:${options.access}`)) throw new Error(`Vercel Blob: 400 Bad Request (${options.access})`);
        objects.set(pathname, body);
        return { pathname, url: `${host}/${pathname}` };
      },
      list: async () => ({ blobs: [...objects.keys()].map((p) => ({ pathname: p, url: `${host}/${p}` })), hasMore: false }),
      get: async (url, options) => {
        calls.push({ op: 'get', url, options });
        if (refuse.has(`get:${options.access}`)) throw new Error('Vercel Blob: Failed to fetch blob: 400 Bad Request');
        const key = url.replace(`${host}/`, '');
        const body = objects.get(key);
        return body === undefined ? { statusCode: 404 } : { statusCode: 200, stream: new Response(body).body };
      },
    }),
  };
}

test('a public store is read as public, even when the default access mode says private', async () => {
  delete process.env.LEDGER_BLOB_ACCESS;
  delete process.env.BLOB_ACCESS;
  delete process.env.DRAFTS_BLOB_READ_WRITE_TOKEN;
  process.env.BLOB_READ_WRITE_TOKEN = 'vercel_blob_rw_test';
  const fake = fakeClient({ publicHost: true });
  blobStore.__setClient(fake.client);
  try {
    await blobStore.put({ id: 'pub_1', url: 'https://x/1', publishedAt: '2026-12-15T10:00:00Z' });
    const rows = await blobStore.listRows({});
    assert.equal(rows.length, 1, 'the row is read back');
    assert.equal(rows[0].id, 'pub_1');
    const get = fake.calls.find((c) => c.op === 'get');
    assert.equal(get.options.access, 'public', 'the blob URL decides the access mode');
  } finally {
    blobStore.__reset();
    delete process.env.BLOB_READ_WRITE_TOKEN;
  }
});

test('a refused access mode falls back to the other instead of hiding every row', async () => {
  process.env.BLOB_READ_WRITE_TOKEN = 'vercel_blob_rw_test';
  const fake = fakeClient({ publicHost: false, refuse: new Set(['get:private', 'put:private']) });
  blobStore.__setClient(fake.client);
  try {
    await blobStore.put({ id: 'pub_2', url: 'https://x/2', publishedAt: '2026-12-15T11:00:00Z' });
    const rows = await blobStore.listRows({});
    assert.equal(rows.length, 1, 'the second mode read it');
    const gets = fake.calls.filter((c) => c.op === 'get');
    assert.deepStrictEqual(gets.map((g) => g.options.access), ['private', 'public'], 'tried the declared mode, then the other');
  } finally {
    blobStore.__reset();
    delete process.env.BLOB_READ_WRITE_TOKEN;
  }
});

test('when nothing can be read the error surfaces rather than becoming a zero', async () => {
  process.env.BLOB_READ_WRITE_TOKEN = 'vercel_blob_rw_test';
  const fake = fakeClient({ refuse: new Set(['get:private', 'get:public']) });
  blobStore.__setClient(fake.client);
  try {
    await blobStore.put({ id: 'pub_3', url: 'https://x/3', publishedAt: '2026-12-15T12:00:00Z' });
    await assert.rejects(() => blobStore.listRows({}), /400 Bad Request/);
  } finally {
    blobStore.__reset();
    delete process.env.BLOB_READ_WRITE_TOKEN;
  }
});
