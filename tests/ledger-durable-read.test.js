'use strict';
// A publish lands on whichever serverless instance served it, and the next request usually
// hits a different one. The row then exists only in the durable mirror, so reading it by id
// from the local table said "publish_log_not_found" for a row the list was showing. The
// editor lost half an hour to that on 19 December.

const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');

process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'bsp-durable-'));
process.env.BLOB_READ_WRITE_TOKEN = 'vercel_blob_rw_test';

const blobStore = require('../server/ledger/blobStore.js');
const ledger = require('../server/ledger');

function fakeClient() {
  const objects = new Map();
  const host = 'https://store.public.blob.vercel-storage.com';
  return {
    client: () => ({
      put: async (pathname, body) => { objects.set(pathname, body); return { pathname, url: `${host}/${pathname}` }; },
      list: async () => ({ blobs: [...objects.keys()].map((p) => ({ pathname: p, url: `${host}/${p}` })), hasMore: false }),
      get: async (url) => {
        const body = objects.get(url.replace(`${host}/`, ''));
        return body === undefined ? { statusCode: 404 } : { statusCode: 200, stream: new Response(body).body };
      },
    }),
  };
}

test('a row that exists only in the durable mirror is found by its id', async () => {
  const fake = fakeClient();
  blobStore.__setClient(fake.client);
  try {
    const id = 'pub_durable_only_1';
    await blobStore.put({
      id, userId: 'user-1', blogId: 'blog-1', title: 'A durable-only row', status: 'published',
      provider: 'google', dryRun: false, mode: 'publish', url: 'https://example.blogspot.com/x.html',
      createdAt: '2026-12-19T03:35:10.649Z', publishedAt: '2026-12-19T03:35:10.649Z',
    });
    assert.equal(ledger.getPublish('user-1', id), null, 'the local table does not have it');
    const found = await ledger.findPublish('user-1', id);
    assert.ok(found, 'the durable lookup found it');
    assert.equal(found.id, id);
    assert.equal(found.title, 'A durable-only row');
    assert.equal(await ledger.findPublish('user-1', 'pub_missing'), null, 'a genuinely missing row is still null');
  } finally {
    blobStore.__reset();
    delete process.env.BLOB_READ_WRITE_TOKEN;
  }
});
