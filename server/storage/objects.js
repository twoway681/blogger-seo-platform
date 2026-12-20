'use strict';
// Object storage for user content that must outlive a single server instance.
//
// Why: on a serverless host every instance has its own disk. A draft written on
// instance A is invisible to instance B, and /tmp is wiped between deploys. Drafts
// and uploaded images therefore go to a shared object store. Vercel Blob is the
// driver when a store is connected; the local disk driver keeps dev and tests
// working offline. Adding S3/R2 later is one more driver with the same four
// methods (put / get / delete / list).
//
// Interface:
//   put(key, body, { contentType }) -> { key, url? }
//   get(key)                        -> string | null
//   delete(key)                     -> void (idempotent)
//   list(prefix)                    -> [{ key, uploadedAt: Date }]

const fs = require('fs');
const path = require('path');
const config = require('../config');

const KEY_RE = /^[A-Za-z0-9][A-Za-z0-9._/-]*$/;

function assertKey(key) {
  if (typeof key !== 'string' || !KEY_RE.test(key) || key.includes('..') || key.startsWith('/')) {
    throw new Error(`invalid object key: ${JSON.stringify(key)}`);
  }
  return key;
}

function storeError(err, op, key) {
  const name = (err && err.name) || '';
  const hint = name === 'BlobAccessError'
    ? ' The Blob store refused this access mode: set BLOB_ACCESS to match the store (public or private).'
    : '';
  const wrapped = new Error(`object store ${op} failed for "${key}": ${(err && err.message) || err}.${hint}`);
  wrapped.status = 502;
  wrapped.code = 'object_store_error';
  wrapped.cause = err;
  return wrapped;
}

// --- Local disk (dev, tests, and any single-machine deployment) --------------
const local = {
  name: 'local',
  async put(key, body, { contentType } = {}) { // eslint-disable-line no-unused-vars
    const dest = path.join(config.paths.objects, assertKey(key));
    await fs.promises.mkdir(path.dirname(dest), { recursive: true });
    await fs.promises.writeFile(dest, body);
    return { key };
  },
  async get(key) {
    try {
      return await fs.promises.readFile(path.join(config.paths.objects, assertKey(key)), 'utf8');
    } catch (err) {
      if (err.code === 'ENOENT') return null;
      throw err;
    }
  },
  async delete(key) {
    await fs.promises.rm(path.join(config.paths.objects, assertKey(key)), { force: true });
  },
  async list(prefix) {
    const root = config.paths.objects;
    const out = [];
    async function walk(dir) {
      let entries;
      try { entries = await fs.promises.readdir(dir, { withFileTypes: true }); } catch { return; }
      for (const entry of entries) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) { await walk(full); continue; }
        const key = path.relative(root, full).split(path.sep).join('/');
        if (!key.startsWith(prefix)) continue;
        const stat = await fs.promises.stat(full);
        out.push({ key, uploadedAt: stat.mtime });
      }
    }
    await walk(root);
    return out;
  },
};

// --- Vercel Blob -------------------------------------------------------------
// Loaded lazily so the app still boots (and tests still run) without the SDK.
let sdk = null;
function blobSdk() {
  if (!sdk) sdk = require('@vercel/blob');
  return sdk;
}
const token = () => config.draftsBlob.token || undefined;

// A store has one access mode, and a wrong guess fails every write. Try the
// configured mode first, then the other one once, and remember what the store
// accepted for the life of the process. This is what lets a deployment work
// whichever way the store was created, without a second round of configuration.
let resolvedAccess = null;
function accessOrder() {
  if (resolvedAccess) return [resolvedAccess];
  return config.draftsBlob.access === 'public' ? ['public', 'private'] : ['private', 'public'];
}
function noteAccess(access) {
  if (resolvedAccess) return;
  resolvedAccess = access;
  if (access !== config.draftsBlob.access) {
    console.warn(`[storage] the drafts Blob store only accepts access "${access}" (DRAFTS_BLOB_ACCESS is "${config.draftsBlob.access}"); using "${access}" - set BLOB_ACCESS=${access} to skip this probe.`);
  }
}

const vercelBlob = {
  name: 'blob',
  async put(key, body, { contentType = 'application/octet-stream', cacheControlMaxAge } = {}) {
    const pathname = assertKey(key);
    let lastError = null;
    for (const access of accessOrder()) {
      try {
        const result = await blobSdk().put(pathname, body, {
          access,
          token: token(),
          contentType,
          // Keys are deterministic (draft ids, content-hashed image names), so a
          // rewrite of the same key must overwrite rather than fail.
          addRandomSuffix: false,
          allowOverwrite: true,
          ...(cacheControlMaxAge ? { cacheControlMaxAge } : {}),
        });
        noteAccess(access);
        return { key: result.pathname, url: result.url };
      } catch (err) {
        lastError = err;
        if ((err && err.name) !== 'BlobAccessError') break;
      }
    }
    throw storeError(lastError, 'put', pathname);
  },
  async get(key) {
    const pathname = assertKey(key);
    try {
      // useCache: false - a draft rewritten a moment ago must never come back
      // from the CDN as the previous version.
      const result = await blobSdk().get(pathname, { access: resolvedAccess || config.draftsBlob.access, token: token(), useCache: false });
      if (!result || result.statusCode !== 200 || !result.stream) return null;
      return await new Response(result.stream).text();
    } catch (err) {
      if ((err && err.name) === 'BlobNotFoundError') return null;
      throw storeError(err, 'get', pathname);
    }
  },
  async delete(key) {
    const pathname = assertKey(key);
    try {
      await blobSdk().del(pathname, { token: token() });
    } catch (err) {
      if ((err && err.name) === 'BlobNotFoundError') return;
      throw storeError(err, 'delete', pathname);
    }
  },
  async list(prefix) {
    const out = [];
    let cursor;
    try {
      do {
        const page = await blobSdk().list({ prefix, cursor, token: token(), limit: 1000 });
        for (const blob of page.blobs) out.push({ key: blob.pathname, uploadedAt: blob.uploadedAt });
        cursor = page.hasMore ? page.cursor : undefined;
      } while (cursor);
    } catch (err) {
      throw storeError(err, 'list', prefix);
    }
    return out;
  },
};

// --- Upstash Redis ----------------------------------------------------------
// Vercel Blob is billed by usage and an account that exceeds its allowance has every
// store suspended at once, which is what took publishing down on 20 December. Upstash's
// free tier needs no card (their own docs, "Add a Payment Method": "Upstash does not
// require a credit card for Free databases") and speaks HTTP, so it works from a
// serverless function with no connection pool.
//
// Same four methods as every other driver. Text only: images do not belong here, they
// go through server/images/storage.js, which needs a public URL that Redis cannot give.
function redisConfig() {
  return {
    url: (process.env.UPSTASH_REDIS_REST_URL || '').replace(/\/$/, ''),
    token: process.env.UPSTASH_REDIS_REST_TOKEN || '',
  };
}

async function redisCommand(command) {
  const { url, token } = redisConfig();
  if (!url || !token) throw storeError(new Error('UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN are not both set'), 'connect', 'redis');
  const res = await fetch(url, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(command),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || data.error) throw storeError(new Error(data.error || `HTTP ${res.status}`), command[0].toLowerCase(), String(command[1] || ''));
  return data.result;
}

const redis = {
  name: 'redis',
  async put(key, body) {
    const k = assertKey(key);
    const value = typeof body === 'string' ? body : String(body);
    await redisCommand(['SET', k, value]);
    return { key: k };
  },
  async get(key) {
    const k = assertKey(key);
    const value = await redisCommand(['GET', k]);
    return value == null ? null : String(value);
  },
  async delete(key) {
    const k = assertKey(key);
    await redisCommand(['DEL', k]);
  },
  async list(prefix) {
    const out = [];
    let cursor = '0';
    do {
      const page = await redisCommand(['SCAN', cursor, 'MATCH', `${prefix}*`, 'COUNT', '500']);
      cursor = String(page[0]);
      for (const key of page[1] || []) out.push({ key, uploadedAt: new Date(0) });
    } while (cursor !== '0');
    return out;
  },
};

function driver() {
  if (config.objectStore === 'blob') return vercelBlob;
  if (config.objectStore === 'redis') return redis;
  return local;
}

module.exports = { driver, drivers: { local, vercelBlob, redis }, assertKey, resolvedAccess: () => resolvedAccess, __resetAccess: () => { resolvedAccess = null; } };
