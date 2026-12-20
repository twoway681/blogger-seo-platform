'use strict';
// Durable mirror for the publish ledger, on Vercel Blob.
//
// Why this exists: the app's SQLite file is per instance on a serverless host, so a
// row written by the instance that served the publish is gone on the next cold start.
// Each ledger row is therefore also written to Blob as its own JSON object under
// publish-ledger/<day>/<id>.json - one object per publish, never a read-modify-write
// of a shared document, so two instances publishing at once cannot lose a row.
//
// Enabled only when a read-write token is present (BLOB_READ_WRITE_TOKEN, or
// LEDGER_BLOB_READ_WRITE_TOKEN to use a different store from the one drafts use).
// Without a token the ledger stays local and says so in the row's `durable` field.

const config = require('../config');
const objects = require('../storage/objects');

const PREFIX = 'publish-ledger/';

let injected = null; // test hook: () => { put, list, get }
let loaded = null;
let loadError = null;

// The ledger borrows whichever store the app already has: its own token if one is
// set, then the shared/images store, then the drafts store. A deployment that keeps
// drafts in their own private store (DRAFTS_BLOB_READ_WRITE_TOKEN only) used to get a
// ledger that silently stayed local, which is exactly how a week of publishes ended
// up with no record anyone could read.
function token() {
  return process.env.LEDGER_BLOB_READ_WRITE_TOKEN
    || process.env.BLOB_READ_WRITE_TOKEN
    || process.env.DRAFTS_BLOB_READ_WRITE_TOKEN
    || '';
}

function usingDraftsStore() {
  return !process.env.LEDGER_BLOB_READ_WRITE_TOKEN
    && !process.env.BLOB_READ_WRITE_TOKEN
    && Boolean(process.env.DRAFTS_BLOB_READ_WRITE_TOKEN);
}

// The access mode has to match the store that owns the token: writing 'private'
// objects to a public store (or the reverse) is rejected, and the row would then be
// recorded as a mirror error rather than a durable row.
function access() {
  const explicit = process.env.LEDGER_BLOB_ACCESS;
  if (explicit) return String(explicit).toLowerCase() === 'public' ? 'public' : 'private';
  if (usingDraftsStore()) {
    return (process.env.DRAFTS_BLOB_ACCESS || 'private').toLowerCase() === 'public' ? 'public' : 'private';
  }
  return (process.env.BLOB_ACCESS || 'private').toLowerCase() === 'public' ? 'public' : 'private';
}

// The declared mode is a guess about the store; the blob's own URL is evidence. A
// public object lives on a *.public.blob.vercel-storage.com host and a private one on
// *.private..., so reading with the wrong mode is what produced the "Failed to fetch
// blob: 400 Bad Request" that made a full ledger look empty.
function accessFor(url) {
  const declared = access();
  const s = String(url || '');
  const implied = /\.public\.blob\.vercel-storage\.com/.test(s) ? 'public'
    : /\.private\.blob\.vercel-storage\.com/.test(s) ? 'private'
      : declared;
  return [implied, implied === 'private' ? 'public' : 'private'];
}

// A throwaway data directory means a test or a scratch instance, and such an instance must
// never write to the durable store: 155 rows from test runs landed in the store the metrics
// report reads, and a report that counts them is worse than no report at all. An injected
// client (the tests that do exercise mirroring) is always honoured.
function isThrowawayDataDir() {
  // On a serverless host the data directory is always ephemeral - that is the whole reason the
  // durable store exists - so it is never "throwaway" there. Reading it that way disabled the
  // mirror in production this afternoon and a published post's row was never written.
  if (process.env.VERCEL) return false;
  const dir = String((config.paths && config.paths.data) || '');
  return /^\/tmp\//.test(dir) || /^\/var\/folders\//.test(dir) || /\/(bsp|sess)-/.test(dir);
}

// The ledger rides on the app's object store when that store is Redis. It used to talk
// to Vercel Blob directly, which meant that moving drafts off Blob left the ledger
// writing to a store that had been suspended - a publish that went out and left no row
// behind. Redis is the shared store this app has actually been moved to; a Blob-configured
// deployment keeps the original path below, unchanged, so nothing that worked before
// changes behaviour because of this.
function sharedStore() {
  if (injected) return null;
  const driver = objects.driver();
  return driver && driver.name === 'redis' ? driver : null;
}

function enabled() {
  if (injected) return true;
  if (isThrowawayDataDir()) return false;
  if (sharedStore()) return true;
  return Boolean(token());
}

// Which store a row actually lands in: 'redis', 'blob' or 'local'. Reported to the
// dashboard so the page never claims Blob when the rows live somewhere else.
function storeName() {
  const shared = sharedStore();
  if (shared) return shared.name;
  if (enabled()) return 'blob';
  return 'local';
}

function client() {
  if (injected) return injected();
  if (loaded) return loaded;
  if (loadError) throw loadError;
  try {
    // Lazy: the dependency is optional for local/demo installs.
    loaded = require('@vercel/blob');
  } catch (err) {
    loadError = new Error('@vercel/blob is not installed, so the ledger cannot mirror to Blob. Run npm install.');
    throw loadError;
  }
  return loaded;
}

function dayOf(row) {
  const iso = row.publishedAt || row.scheduledAt || row.createdAt || new Date().toISOString();
  const d = new Date(iso);
  return (Number.isNaN(d.getTime()) ? new Date() : d).toISOString().slice(0, 10);
}

function pathnameFor(row) {
  return `${PREFIX}${dayOf(row)}/${row.id}.json`;
}

async function put(row) {
  const body = JSON.stringify(row);
  const shared = sharedStore();
  if (shared) {
    const key = pathnameFor(row);
    await shared.put(key, body, { contentType: 'application/json' });
    return { pathname: key };
  }
  // Same lesson as the read path: the declared mode is a guess. Try it, then the other
  // one, so a public store never swallows a row because the default said private.
  const modes = access() === 'private' ? ['private', 'public'] : ['public', 'private'];
  let lastErr = null;
  for (const mode of modes) {
    try {
      const res = await client().put(pathnameFor(row), body, {
        access: mode,
        addRandomSuffix: false,
        allowOverwrite: true,
        contentType: 'application/json',
        token: token() || undefined,
      });
      return { pathname: res && res.pathname, url: res && res.url };
    } catch (err) {
      lastErr = err;
    }
  }
  throw lastErr || new Error('Vercel Blob: put failed');
}

async function readOne(blob) {
  const target = blob.url || blob.pathname;
  let lastErr = null;
  for (const mode of accessFor(blob.url)) {
    try {
      const res = await client().get(target, { access: mode, token: token() || undefined, useCache: false });
      if (res && res.statusCode === 200 && res.stream) return await new Response(res.stream).text();
      lastErr = new Error(`Vercel Blob: read returned ${res ? res.statusCode : 'no response'} for ${target}`);
    } catch (err) {
      lastErr = err;
    }
  }
  throw lastErr || new Error(`Vercel Blob: could not read ${target}`);
}

async function readAll(blobs, limit) {
  const out = [];
  const queue = blobs.slice(0, limit);
  const workers = [];
  const width = 6;
  let firstError = null;
  for (let i = 0; i < width; i += 1) {
    workers.push((async () => {
      for (;;) {
        const blob = queue.shift();
        if (!blob) return;
        try {
          const text = await readOne(blob);
          try { out.push(JSON.parse(text)); } catch (err) { /* skip an unreadable object, keep the rest */ }
        } catch (err) {
          // One unreadable object must not hide the rest, but a reader has to know it
          // happened: the caller turns this into remoteError rather than a silent zero.
          if (!firstError) firstError = err;
        }
      }
    })());
  }
  await Promise.all(workers);
  if (!out.length && firstError) throw firstError;
  return out;
}

// Every ledger row the store holds, newest first. Small by design: two publishes a
// day for a week is fourteen objects.
async function listRows({ limit = 500 } = {}) {
  const shared = sharedStore();
  if (shared) {
    const entries = await shared.list(PREFIX);
    const keys = entries.slice(0, limit).map((e) => e.key);
    const rows = [];
    let firstError = null;
    for (const key of keys) {
      try {
        const text = await shared.get(key);
        if (text) rows.push(JSON.parse(text));
      } catch (err) {
        // One unreadable row must not hide the rest, but the caller has to hear it.
        if (!firstError) firstError = err;
      }
    }
    if (!rows.length && firstError) throw firstError;
    return rows.sort((a, b) => String(b.publishedAt || b.createdAt || '').localeCompare(String(a.publishedAt || a.createdAt || '')));
  }
  const listed = await client().list({ prefix: PREFIX, limit: Math.min(Math.max(limit, 1), 1000), token: token() || undefined });
  const blobs = (listed && listed.blobs) || [];
  const rows = await readAll(blobs, limit);
  return rows.sort((a, b) => String(b.publishedAt || b.createdAt || '').localeCompare(String(a.publishedAt || a.createdAt || '')));
}

module.exports = { PREFIX, enabled, storeName, put, listRows, pathnameFor, access, accessFor, token, __setClient: (fn) => { injected = fn; }, __reset: () => { injected = null; } };
