'use strict';
// A test run owns its environment, so `.env` is loaded for the app and never for the suite.
// A `.env` sitting beside the checkout carries whatever the deployment carries - real Blob
// tokens, PROVIDER=google, PUBLISH_MODE=live - and dotenv would put all of it into every test
// process before a test file can set its own. With a Blob token present `objectStore` resolves
// to `blob`, so the storage tests talk to a real store instead of the local one they assert
// against; while that store is suspended (20 December onward) that was 51 failures that had
// nothing to do with the change under test, on top of one stale assertion. A suite that is
// always red is a suite nobody reads, so the line is drawn here: `node --test` marks every
// test file's process with NODE_TEST_CONTEXT, a file run by hand is recognised by its own
// path, and BLOGSMITH_TEST forces it either way.
function runningUnderTest() {
  if (process.env.NODE_TEST_CONTEXT || process.env.BLOGSMITH_TEST) return true;
  const main = (require.main && require.main.filename) || '';
  return /[\\/]tests[\\/]/.test(main) || /\.test\.js$/.test(main);
}

if (!runningUnderTest()) require('dotenv').config();

const path = require('path');
const ROOT = path.join(__dirname, '..');

const config = {
  port: parseInt(process.env.PORT || '3000', 10),
  baseUrl: (process.env.BASE_URL || 'http://localhost:3000').replace(/\/$/, ''),
  sessionSecret: process.env.SESSION_SECRET || null,
  provider: (process.env.PROVIDER || 'fake').toLowerCase(),
  publishMode: (process.env.PUBLISH_MODE || 'dry_run').toLowerCase(), // 'dry_run' | 'live'
  // The publish path fetches an image from whatever host the body points at and stores a
  // responsive copy (server/routes/api.js, rehostForPublish). A test run has no network, and a
  // body carrying https://source.example/... made four test files sit out the route's own
  // 20-second abort: the suite went from 45 seconds to 155, which no longer fits in one command,
  // and a suite that has to be run in halves gets half-read. So rehosting is off by default under
  // test and on everywhere else; REHOST_IMAGES=on|off overrides either way, and a test that wants
  // the path passes its own callback to optimizeHtmlImages.
  rehostImages: process.env.REHOST_IMAGES
    ? process.env.REHOST_IMAGES.toLowerCase() !== 'off'
    : !runningUnderTest(),
  // 'auto' -> Vercel Blob when a store is connected, local disk otherwise.
  imageStorage: (process.env.IMAGE_STORAGE || 'auto').toLowerCase(),
  draftsStorage: (process.env.DRAFTS_STORAGE || 'auto').toLowerCase(),
  blob: {
    token: process.env.BLOB_READ_WRITE_TOKEN || '',
    // Public stores accept access 'public'; a private store needs 'private' here.
    access: (process.env.BLOB_ACCESS || 'public').toLowerCase(),
  },
  // Bing URL Submission API. The API key comes from Bing Webmaster Tools >
  // Settings > API Access (one key per account, usable on every verified site).
  // No key file is needed on the blog, which is why this works on .blogspot.com.
  bing: {
    apiKey: process.env.BING_API_KEY || '',
    siteUrl: process.env.BING_SITE_URL || '',
    baseUrl: process.env.BING_API_BASE || 'https://ssl.bing.com/webmaster/api.svc/json',
    submit: (process.env.BING_SUBMIT || 'on').toLowerCase() !== 'off',
    debounceMinutes: parseInt(process.env.BING_DEBOUNCE_MINUTES || '30', 10),
    fetchImpl: null, // injectable for tests
  },
  google: {
    clientId: process.env.GOOGLE_CLIENT_ID || '',
    clientSecret: process.env.GOOGLE_CLIENT_SECRET || '',
    // Blogger API v3 (write) + Search Console read-only, per blueprint Phase 1.
    scopes: [
      'openid',
      'email',
      'profile',
      'https://www.googleapis.com/auth/blogger',
      'https://www.googleapis.com/auth/webmasters', // read/write: sitemap submission + property setup
    ],
    redirectUri: `${(process.env.BASE_URL || 'http://localhost:3000').replace(/\/$/, '')}/auth/google/callback`,
  },
  paths: {
    root: ROOT,
    data: process.env.DATA_DIR || path.join(ROOT, 'data'),
    uploads: path.join(ROOT, 'public', 'uploads'),
    publicDir: path.join(ROOT, 'public'),
  },
};
// Local-disk fallback for the object store (drafts), used when no Blob store is
// connected - dev, tests, and single-machine deployments.
config.paths.objects = path.join(config.paths.data, 'objects');

// A Blob store is connected when its read-write token is present. Vercel sets
// BLOB_READ_WRITE_TOKEN when the store is linked to the project; a project that
// uses OIDC instead supplies a store id plus a runtime OIDC token, which the SDK
// picks up on its own when no token is passed.
// Drafts live in their own store, and it is private: a draft is never public
// content, so a public blob URL that anyone can read is the wrong home for it.
// Images keep the public store because published posts embed those URLs.
config.draftsBlob = {
  token: process.env.DRAFTS_BLOB_READ_WRITE_TOKEN || config.blob.token,
  access: (process.env.DRAFTS_BLOB_ACCESS || (process.env.DRAFTS_BLOB_READ_WRITE_TOKEN ? 'private' : config.blob.access)).toLowerCase(),
};

config.blobConfigured = Boolean(config.blob.token
  || (process.env.BLOB_STORE_ID && process.env.VERCEL_OIDC_TOKEN));

// First-party reader measurement. The blog has no analytics of its own, so a
// published post body carries a small inline beacon that reports one view to this
// app, and the counts live in the Blob store (server/stats). MEASURE=off stops the
// beacon being added to new posts; counts already stored stay readable.
//
// The endpoint has to be the app's PUBLIC address: the beacon runs on blogspot.com,
// so a localhost URL in a published post is a beacon that can never arrive. BASE_URL
// is the same variable the OAuth redirect uses; on Vercel, fall back to the
// deployment's own production URL before falling back to localhost.
function measureEndpoint() {
  if (process.env.MEASURE_ENDPOINT) return process.env.MEASURE_ENDPOINT;
  const explicit = process.env.BASE_URL;
  if (explicit) return `${explicit.replace(/\/$/, '')}/api/measure`;
  const vercelHost = process.env.VERCEL_PROJECT_PRODUCTION_URL || process.env.VERCEL_URL;
  if (vercelHost) return `https://${vercelHost.replace(/^https?:\/\//, '').replace(/\/$/, '')}/api/measure`;
  return `${config.baseUrl}/api/measure`;
}

config.measure = {
  enabled: (process.env.MEASURE || 'on').toLowerCase() !== 'off',
  endpoint: measureEndpoint(),
};
if (config.measure.enabled && process.env.VERCEL && /localhost|127\.0\.0\.1/.test(config.measure.endpoint)) {
  console.warn('[measure] the reader beacon points at localhost, so a published post cannot report a view. Set BASE_URL (or MEASURE_ENDPOINT) to the app\'s public address.');
}

// Resolve the 'auto' drivers once so every caller (routes, pipeline, boot log)
// sees the same answer.
function resolveDriver(pref, blobName) {
  if (pref === 'blob') return blobName;
  if (pref === 'local') return 'local';
  return config.blobConfigured ? blobName : 'local';
}
// Redis (Upstash's free tier) is preferred when it is configured, because a Blob
// account that exceeds its allowance is suspended wholesale - every store at once - and
// that took publishing down on 20 December. With no Redis configured this resolves
// exactly as before: blob if a store is connected, local otherwise.
const redisConfigured = Boolean(process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN);
config.objectStore = (config.draftsStorage === 'auto' && redisConfigured)
  ? 'redis'
  : resolveDriver(config.draftsStorage, 'blob');
const repoImagesConfigured = Boolean(process.env.GITHUB_IMAGES_REPO && process.env.GITHUB_IMAGES_TOKEN);
config.imageStorage = (config.imageStorage === 'auto' && repoImagesConfigured)
  ? 'repo'
  : resolveDriver(config.imageStorage, 'blob');

// Say which storage drivers resolved, once, at boot. Without this line a deployment that
// silently fell back to instance disk looks identical to a healthy one until someone's
// draft disappears, and "did it resolve to redis?" cannot be answered from the logs.
if (process.env.NODE_ENV !== 'test') {
  console.log(`[storage] object store: ${config.objectStore}; images: ${config.imageStorage}`);
}

// Fall back to the offline fake provider whenever Google credentials are absent.
config.googleConfigured = Boolean(config.google.clientId && config.google.clientSecret);
config.bingConfigured = Boolean(config.bing.apiKey);
config.effectiveProvider = config.provider === 'google' && config.googleConfigured ? 'google' : 'fake';
// Live publishing requires BOTH the real provider and an explicit opt-in.
config.livePublishingEnabled = config.effectiveProvider === 'google' && config.publishMode === 'live';

// Without an explicit SESSION_SECRET, generate a random one per boot so the app
// never runs on a publicly-known secret (sessions are invalidated on restart -
// acceptable for the self-hosted MVP; set SESSION_SECRET in .env to persist them).
if (!config.sessionSecret) {
  config.sessionSecret = require('crypto').randomBytes(32).toString('hex');
  console.warn('[security] SESSION_SECRET not set - using a random per-boot secret. Set it in .env to keep sessions across restarts.');
}

// The dangerous default on a serverless host: no store connected at all, so
// drafts and images go to a disk that disappears with the instance.
if (process.env.VERCEL && !config.blobConfigured) {
  console.warn('[storage] No Blob store connected on Vercel - drafts and uploaded images are being written to instance disk and will vanish. Link a Blob store to the project (sets BLOB_READ_WRITE_TOKEN).');
}

// Loud warning for the one combination that silently loses user work on a
// serverless host: a Blob store is connected but a driver was pinned to disk.
if (config.blobConfigured && (config.objectStore === 'local' || config.imageStorage === 'local')) {
  console.warn(`[storage] Blob store connected but ${[config.objectStore === 'local' ? 'drafts' : null, config.imageStorage === 'local' ? 'images' : null].filter(Boolean).join(' and ')} are pinned to local disk (DRAFTS_STORAGE / IMAGE_STORAGE). On a serverless host that content disappears between instances.`);
}
module.exports = config;
