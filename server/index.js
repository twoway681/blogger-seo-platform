'use strict';
const path = require('path');
const express = require('express');
const cookieParser = require('cookie-parser');
const config = require('./config');
const auth = require('./routes/auth');
const api = require('./routes/api');
const hearing = require('./routes/hearing');

function createApp() {
  logStorageOnce();
  const app = express();
  app.disable('x-powered-by');

  // Baseline security headers on every response. CSP allows inline script/style
  // because the client renders rows with inline handlers; object/embed are off.
  app.use((req, res, next) => {
    res.set({
      'X-Content-Type-Options': 'nosniff',
      'X-Frame-Options': 'DENY',
      'Referrer-Policy': 'strict-origin-when-cross-origin',
      'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
      'Content-Security-Policy': "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com data:; img-src 'self' data: https:; connect-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'none'",
    });
    next();
  });

  // Small fixed-window in-memory rate limiter - no external service needed.
  // Buckets: auth (OAuth start/callback) and general API. Single-process MVP
  // scope; a multi-instance deployment would move this to the edge (Cloudflare).
  const buckets = new Map(); // key -> { count, resetAt }
  function rateLimit({ windowMs, max, keyFn }) {
    return (req, res, next) => {
      const now = Date.now();
      const key = keyFn(req);
      let b = buckets.get(key);
      if (!b || now > b.resetAt) { b = { count: 0, resetAt: now + windowMs }; buckets.set(key, b); }
      b.count += 1;
      if (buckets.size > 10000) { for (const [k, v] of buckets) if (now > v.resetAt) buckets.delete(k); }
      if (b.count > max) {
        res.set('Retry-After', String(Math.ceil((b.resetAt - now) / 1000)));
        return res.status(429).json({ error: 'rate_limited', retryAfterSeconds: Math.ceil((b.resetAt - now) / 1000) });
      }
      next();
    };
  }
  const ip = (req) => req.ip || req.socket.remoteAddress || 'unknown';
  app.use('/auth', rateLimit({ windowMs: 10 * 60 * 1000, max: 60, keyFn: (req) => `auth:${ip(req)}` }));
  app.use('/api', rateLimit({ windowMs: 60 * 1000, max: 240, keyFn: (req) => `api:${ip(req)}` }));
  // The reader beacon is the one public endpoint on the app, so it gets its own
  // tighter bucket: one browser sends one request per post it opens, and a flood
  // from one address is a scraper or a loop, not readers.
  app.use('/api/measure', rateLimit({ windowMs: 60 * 1000, max: 40, keyFn: (req) => `measure:${ip(req)}` }));

  app.use(express.json({ limit: '2mb' }));
  app.use(cookieParser());

  app.use('/api', (req, res, next) => { res.set('Cache-Control', 'no-store'); next(); });
  app.use('/auth', auth.router);
  app.use('/api', api);
  // Public directory page, mounted outside /api so it keeps its own cache headers.
  app.use('/hearing', hearing);

  // Static: editor app (client/) and, when images are stored on disk, the
  // uploads directory. With Blob storage the pipeline returns Blob CDN URLs, so
  // there is nothing local to serve.
  app.use(express.static(path.join(config.paths.root, 'client')));
  if (config.imageStorage === 'local') {
    app.use('/uploads', express.static(config.paths.uploads, { maxAge: '30d', immutable: true }));
  }
  app.use('/templates', express.static(path.join(config.paths.root, 'templates')));

  app.get('/healthz', (req, res) => res.json({ ok: true, provider: config.effectiveProvider, publishMode: config.publishMode }));

  // SPA fallback (Express 5 has no '*' route; middleware catches remaining GETs)
  app.use((req, res, next) => {
    if (req.method !== 'GET') return next();
    res.sendFile(path.join(config.paths.root, 'client', 'index.html'));
  });

  // JSON error handler (multer errors etc.)
  // eslint-disable-next-line no-unused-vars
  app.use((err, req, res, next) => {
    res.status(err.status || 500).json({ error: err.code || 'server_error', message: err.message });
  });
  return app;
}

// On a serverless host this module is required, not run, so the boot line below
// never printed. Log the resolved storage drivers once per instance instead, which
// is what a deploy log needs to show the access mode the store accepted.
let storageLogged = false;
function logStorageOnce() {
  if (storageLogged) return;
  storageLogged = true;
  // Print the driver that actually resolved, never a path: redis was printing as the
  // local disk directory and repo as "local disk", which is a log that lies about
  // where the data lives.
  const d = config.objectStore === 'blob' ? `blob (access: ${config.draftsBlob.access}, token: ${config.draftsBlob.token === config.blob.token ? 'shared' : 'drafts'})` : config.objectStore;
  const i = config.imageStorage === 'blob' ? `blob (access: ${config.blob.access})` : config.imageStorage;
  console.log(`Storage: drafts -> ${d} | images -> ${i}`);
}

if (require.main === module) {
  const app = createApp();
  app.listen(config.port, () => {
    console.log(`Blogger SEO platform listening on ${config.baseUrl}`);
    console.log(`Provider: ${config.effectiveProvider} | publish mode: ${config.publishMode} | live publishing: ${config.livePublishingEnabled ? 'ON' : 'OFF (dry run)'}`);
    console.log(`Storage: drafts -> ${config.objectStore}${config.objectStore === 'blob' ? ` (access: ${config.blob.access})` : ` (${config.paths.objects})`} | images -> ${config.imageStorage}`);
  });
}

module.exports = { createApp };
