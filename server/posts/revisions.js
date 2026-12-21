'use strict';
// The body behind a revision.
//
// Blogger keeps no history: an in-place update replaces the page, and the body that was live a
// second earlier is gone. docs/platform/evergreen-updates.md says the original is kept, so every
// update writes the body it is about to replace - and the body it sends - to the object store,
// keyed by its SHA-256. The digest is the identity: the revision log records the hash, and
// anyone can hash a page and fetch exactly the body that produced it.
//
// Keys: post-revisions/<userId>/<postKey>/<sha256>.html
// postKey is the draft id, or the Blogger post id for a page the app has no draft for.

const objects = require('../storage/objects');

const PREFIX = 'post-revisions';
const HASH_RE = /^[0-9a-f]{64}$/;

function digest(text) {
  return require('crypto').createHash('sha256').update(String(text), 'utf8').digest('hex');
}

function assertHash(hash) {
  const h = String(hash || '');
  if (!HASH_RE.test(h)) throw new Error('a revision body is stored under its SHA-256, hex encoded');
  return h;
}

function keyFor(userId, postKey, hash) {
  return `${PREFIX}/${objects.assertKey(String(userId))}/${objects.assertKey(String(postKey))}/${assertHash(hash)}.html`;
}

// Store a body. Same hash, same key, so writing the same body twice is a no-op rewrite.
async function put({ userId, postKey, html }) {
  const body = String(html == null ? '' : html);
  const hash = digest(body);
  const key = keyFor(userId, postKey, hash);
  await objects.driver().put(key, body, { contentType: 'text/html; charset=utf-8' });
  return { hash, key, bytes: Buffer.byteLength(body, 'utf8') };
}

// Read a body back by its digest. Null when the store has never seen it.
async function get({ userId, postKey, hash }) {
  const key = keyFor(userId, postKey, hash);
  const body = await objects.driver().get(key);
  return body == null ? null : { hash: assertHash(hash), key, html: body, bytes: Buffer.byteLength(body, 'utf8') };
}

module.exports = { put, get, digest, keyFor, PREFIX, HASH_RE };
