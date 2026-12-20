'use strict';
// Image CDN storage abstraction. Drivers:
//   - blob  : Vercel Blob (the shared store used in production; a serverless
//             instance's own disk is thrown away, so variants must live here)
//   - local : disk served at /uploads (dev, tests, single-machine installs)
//   - r2    : stub for Cloudflare R2 / S3-compatible storage
// Each driver implements put({ key, buffer, contentType }) -> public URL.
//
// Images are public by nature: they are embedded in published blog posts, so the
// URL has to load for readers and for Blogger/Google. A private Blob store cannot
// host them - BLOB_ACCESS=public (the default) is what this needs.

const fs = require('fs');
const path = require('path');
const config = require('../config');

const local = {
  name: 'local',
  async put({ key, buffer }) {
    const dest = path.join(config.paths.uploads, key);
    await fs.promises.mkdir(path.dirname(dest), { recursive: true });
    await fs.promises.writeFile(dest, buffer);
    return `${config.baseUrl}/uploads/${key}`;
  },
};

let blobSdk = null;
// Same access probe as the object store: a store has one access mode, so a wrong
// guess would fail every upload. Remember what it accepted.
let resolvedAccess = null;
function accessOrder() {
  if (resolvedAccess) return [resolvedAccess];
  return config.blob.access === 'public' ? ['public', 'private'] : ['private', 'public'];
}

const blob = {
  name: 'blob',
  async put({ key, buffer, contentType = 'application/octet-stream' }) {
    if (!blobSdk) blobSdk = require('@vercel/blob');
    const pathname = `images/${key}`;
    let lastError = null;
    for (const access of accessOrder()) {
      try {
      const result = await blobSdk.put(pathname, buffer, {
        access,
        token: config.blob.token || undefined,
        contentType,
        // The key is content-hashed, so re-uploading the same bytes overwrites
        // its own variants instead of failing or piling up duplicates.
        addRandomSuffix: false,
        allowOverwrite: true,
        // Variants are immutable once written (the name carries the content hash),
        // so they can be cached hard at the edge.
        cacheControlMaxAge: 60 * 60 * 24 * 365,
      });
      if (!resolvedAccess) {
        resolvedAccess = access;
        if (access !== config.blob.access) {
          console.warn(`[storage] the Blob store only accepts access "${access}" for images (BLOB_ACCESS is "${config.blob.access}").`);
        }
        if (access === 'private') {
          console.warn('[storage] image variants are stored privately, so the URLs embedded in published posts will not load for readers. Use a public store for images.');
        }
      }
      return result.url;
      } catch (err) {
        lastError = err;
        if ((err && err.name) !== 'BlobAccessError') break;
      }
    }
    const hint = (lastError && lastError.name) === 'BlobAccessError'
      ? ' The Blob store refused both access modes: image variants need a public store (BLOB_ACCESS=public).'
      : '';
    const wrapped = new Error(`image upload to Blob failed for "${pathname}": ${(lastError && lastError.message) || lastError}.${hint}`);
    wrapped.status = 502;
    wrapped.code = 'image_storage_error';
    wrapped.cause = lastError;
    throw wrapped;
  },
};

// Stub kept deliberately small: wiring R2 later means adding @aws-sdk/client-s3 and env
// vars R2_ACCOUNT_ID / R2_ACCESS_KEY_ID / R2_SECRET_ACCESS_KEY / R2_BUCKET / R2_PUBLIC_BASE_URL,
// then implementing put() with PutObjectCommand. See README "Connecting paid services".
const r2 = {
  name: 'r2',
  async put() {
    throw new Error('R2 driver not configured - set IMAGE_STORAGE=blob (Vercel Blob) or IMAGE_STORAGE=local, or add R2 credentials (see README).');
  },
};

// --- Repo ------------------------------------------------------------------
// Images are static files that are written once and then referenced from a post, so the
// repository is a good home for them: no quota to exceed, no card, and the URL is the
// same raw.githubusercontent.com path the desk already uses for its charts. This exists
// because the Blob account was suspended wholesale on 20 December and every image it
// hosted went dead on live posts.
//
// Needs GITHUB_IMAGES_REPO (owner/name), GITHUB_IMAGES_TOKEN (contents:write) and
// optionally GITHUB_IMAGES_BRANCH (main) and GITHUB_IMAGES_PATH
// (docs/desk/assets/uploads).
function repoConfig() {
  return {
    repo: process.env.GITHUB_IMAGES_REPO || '',
    token: process.env.GITHUB_IMAGES_TOKEN || '',
    branch: process.env.GITHUB_IMAGES_BRANCH || 'main',
    dir: (process.env.GITHUB_IMAGES_PATH || 'docs/desk/assets/uploads').replace(/^\/+|\/+$/g, ''),
  };
}

const repo = {
  name: 'repo',
  async put({ key, buffer, contentType = 'application/octet-stream' }) {
    const { repo: name, token, branch, dir } = repoConfig();
    if (!name || !token) throw new Error('GITHUB_IMAGES_REPO and GITHUB_IMAGES_TOKEN are not both set');
    const path = `${dir}/${String(key).replace(/^\/+/, '')}`;
    const api = `https://api.github.com/repos/${name}/contents/${path}`;
    const headers = { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json', 'Content-Type': 'application/json' };
    // An existing file needs its blob sha in the update, or GitHub refuses the write.
    let sha = null;
    const existing = await fetch(`${api}?ref=${encodeURIComponent(branch)}`, { headers });
    if (existing.ok) { const found = await existing.json().catch(() => null); sha = found && found.sha ? found.sha : null; }
    const body = JSON.stringify({
      message: `images: ${path}`,
      content: Buffer.from(buffer).toString('base64'),
      branch,
      ...(sha ? { sha } : {}),
    });
    const res = await fetch(api, { method: 'PUT', headers, body });
    if (!res.ok) {
      const text = await res.text().catch(() => '');
      throw new Error(`repo image write failed for "${path}": HTTP ${res.status} ${text.slice(0, 160)}`);
    }
    return `https://raw.githubusercontent.com/${name}/refs/heads/${branch}/${path}`;
  },
};

function driver() {
  switch (config.imageStorage) {
    case 'blob': return blob;
    case 'repo': return repo;
    case 'r2': return r2;
    case 'local':
    default: return local;
  }
}

module.exports = { driver };
