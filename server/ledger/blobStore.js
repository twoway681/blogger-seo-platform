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

function enabled() {
  return Boolean(injected || token());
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
  const res = await client().put(pathnameFor(row), body, {
    access: access(),
    addRandomSuffix: false,
    allowOverwrite: true,
    contentType: 'application/json',
    token: token() || undefined,
  });
  return { pathname: res && res.pathname, url: res && res.url };
}

async function readAll(blobs, limit) {
  const out = [];
  const queue = blobs.slice(0, limit);
  const workers = [];
  const width = 6;
  for (let i = 0; i < width; i += 1) {
    workers.push((async () => {
      for (;;) {
        const blob = queue.shift();
        if (!blob) return;
        const res = await client().get(blob.url || blob.pathname, { access: access(), token: token() || undefined, useCache: false });
        if (!res || res.statusCode !== 200 || !res.stream) continue;
        const text = await new Response(res.stream).text();
        try { out.push(JSON.parse(text)); } catch (err) { /* skip an unreadable object, keep the rest */ }
      }
    })());
  }
  await Promise.all(workers);
  return out;
}

// Every ledger row the store holds, newest first. Small by design: two publishes a
// day for a week is fourteen objects.
async function listRows({ limit = 500 } = {}) {
  const listed = await client().list({ prefix: PREFIX, limit: Math.min(Math.max(limit, 1), 1000), token: token() || undefined });
  const blobs = (listed && listed.blobs) || [];
  const rows = await readAll(blobs, limit);
  return rows.sort((a, b) => String(b.publishedAt || b.createdAt || '').localeCompare(String(a.publishedAt || a.createdAt || '')));
}

module.exports = { PREFIX, enabled, put, listRows, pathnameFor, access, token, __setClient: (fn) => { injected = fn; }, __reset: () => { injected = null; } };
