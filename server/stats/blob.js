'use strict';
// Durable store for the first-party reader counter, on Vercel Blob.
//
// Why Blob and not SQLite: the app's SQLite file is per instance on a serverless
// host, so a count written by the instance that served the beacon is gone on the
// next cold start. Each flush of the in-memory buffer becomes its own JSON object
// under read-stats/v1/<day>/<stamp>.json: one object per batch, never a
// read-modify-write of a shared document, so two instances counting at the same
// time cannot lose each other's numbers.
//
// Store resolution follows server/ledger/blobStore.js: its own token if one is
// set, then the ledger's, then the shared/images store, then the drafts store.
// Reader counts are the owner's data, so the access mode starts at private and
// falls back to whatever the connected store actually accepts.

const PREFIX = 'read-stats/v1/';

// The Blob account this store was built on was suspended on 20 December, and every write has
// failed since: reader counts sat in a per-instance buffer that the host freezes, so the
// numbers were lost rather than delayed. The store now follows the platform's object store
// the way the ledger does - Redis when it is configured - and keeps Blob only as the
// fallback for installs that still use it.
const objects = require('../storage/objects');
const config = require('../config');

let injected = null;
let loaded = null;
let loadError = null;
let resolvedAccess = null;

// Store resolution: its own token if one is set, then the ledger's, then the drafts
// store, then the shared/images store.
//
// The drafts store comes BEFORE the images store on purpose. This deployment has a
// public images store, so a reader count written there would be a public object, and
// who read what is the owner's data. The drafts store is private and its token is
// already on the deployment, which means the right store is chosen without anyone
// having to copy a secret between variables.
function token() {
  return process.env.MEASURE_BLOB_READ_WRITE_TOKEN
    || process.env.LEDGER_BLOB_READ_WRITE_TOKEN
    || process.env.DRAFTS_BLOB_READ_WRITE_TOKEN
    || process.env.BLOB_READ_WRITE_TOKEN
    || '';
}

function usingDraftsStore() {
  return !process.env.MEASURE_BLOB_READ_WRITE_TOKEN
    && !process.env.LEDGER_BLOB_READ_WRITE_TOKEN
    && Boolean(process.env.DRAFTS_BLOB_READ_WRITE_TOKEN);
}

function accessOrder() {
  if (resolvedAccess) return [resolvedAccess];
  const explicit = process.env.MEASURE_BLOB_ACCESS;
  if (explicit) return [String(explicit).toLowerCase() === 'public' ? 'public' : 'private'];
  if (usingDraftsStore()) {
    return [(process.env.DRAFTS_BLOB_ACCESS || 'private').toLowerCase() === 'public' ? 'public' : 'private'];
  }
  // This deployment's shared store holds public images. A private object in a
  // public-only store is refused, so try the declared mode first, then the other.
  const declared = (process.env.BLOB_ACCESS || 'private').toLowerCase() === 'public' ? 'public' : 'private';
  return declared === 'private' ? ['private', 'public'] : ['public', 'private'];
}

function isThrowawayDataDir() {
  // Same rule as the ledger: on a serverless host the data directory is always ephemeral,
  // so it never means "this is a test". Reading it that way is what silently disabled the
  // ledger mirror in production.
  if (process.env.VERCEL) return false;
  const dir = String((config.paths && config.paths.data) || '');
  return /^\/tmp\//.test(dir) || /^\/var\/folders\//.test(dir) || /\/(bsp|sess)-/.test(dir);
}

function sharedStore() {
  if (injected) return null; // a test that injected a client gets that client, never the network
  if (isThrowawayDataDir()) return null;
  const driver = objects.driver();
  return driver && driver.name === 'redis' ? driver : null;
}

function enabled() {
  if (injected) return true;
  if (sharedStore()) return true;
  return Boolean(token());
}

// Which store the counts actually land in, so status never claims Blob when the numbers
// live somewhere else.
function storeName() {
  const shared = sharedStore();
  if (shared) return shared.name;
  if (enabled()) return 'blob';
  return 'none';
}

function client() {
  if (injected) return injected();
  if (loaded) return loaded;
  if (loadError) throw loadError;
  try {
    loaded = require('@vercel/blob');
  } catch (err) {
    loadError = new Error('@vercel/blob is not installed, so reader counts cannot be stored. Run npm install.');
    throw loadError;
  }
  return loaded;
}

function stamp() {
  return `${new Date().toISOString().replace(/[:.]/g, '-')}-${Math.random().toString(36).slice(2, 8)}`;
}

// One write per flush. The pathname is unique, so nothing is ever overwritten and
// two instances cannot collide.
async function putBatch(day, payload) {
  const pathname = `${PREFIX}${day}/${stamp()}.json`;
  const body = JSON.stringify(payload);
  const shared = sharedStore();
  if (shared) {
    await shared.put(pathname, body, { contentType: 'application/json' });
    return { pathname, url: null, access: 'private' };
  }
  let lastError = null;
  for (const access of accessOrder()) {
    try {
      const res = await client().put(pathname, body, {
        access,
        addRandomSuffix: false,
        allowOverwrite: true,
        contentType: 'application/json',
        token: token() || undefined,
      });
      if (!resolvedAccess) resolvedAccess = access;
      return { pathname, url: (res && res.url) || null, access };
    } catch (err) {
      lastError = err;
    }
  }
  throw lastError || new Error('the Blob store refused the write');
}

async function listAll({ maxPages = 20, pageSize = 1000 } = {}) {
  const shared = sharedStore();
  if (shared) {
    const rows = await shared.list(PREFIX);
    return rows.map((r) => ({ pathname: r.key, url: null, uploadedAt: r.uploadedAt }));
  }
  const out = [];
  let cursor;
  for (let page = 0; page < maxPages; page += 1) {
    const listed = await client().list({ prefix: PREFIX, limit: pageSize, cursor, token: token() || undefined });
    const blobs = (listed && listed.blobs) || [];
    out.push(...blobs);
    if (!listed || !listed.hasMore || !listed.cursor) break;
    cursor = listed.cursor;
  }
  return out;
}

// Six at a time: a week of batches is tens of small objects, and one unreadable
// object must not hide the rest.
async function readAll(blobs, { limit = 4000 } = {}) {
  const queue = blobs.slice(0, limit);
  const out = [];
  const shared = sharedStore();
  if (shared) {
    for (const row of queue) {
      try {
        const text = await shared.get(row.pathname);
        if (text) out.push(JSON.parse(text));
      } catch (err) { /* one unreadable object must not hide the rest */ }
    }
    return out;
  }
  const workers = [];
  for (let i = 0; i < 6; i += 1) {
    workers.push((async () => {
      for (;;) {
        const blob = queue.shift();
        if (!blob) return;
        try {
          const res = await client().get(blob.url || blob.pathname, {
            access: resolvedAccess || accessOrder()[0],
            token: token() || undefined,
            useCache: false,
          });
          if (!res || res.statusCode !== 200 || !res.stream) continue;
          const text = await new Response(res.stream).text();
          try { out.push(JSON.parse(text)); } catch (err) { /* skip an unreadable object */ }
        } catch (err) { /* one bad object must not hide the rest */ }
      }
    })());
  }
  await Promise.all(workers);
  return out;
}

module.exports = {
  PREFIX, enabled, storeName, putBatch, listAll, readAll, accessOrder, token,
  __setClient: (fn) => { injected = fn; resolvedAccess = null; },
  __reset: () => { injected = null; resolvedAccess = null; },
};
