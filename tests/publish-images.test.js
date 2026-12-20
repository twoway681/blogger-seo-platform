'use strict';
// The newest post on Setve shipped with a hero chart on a suspended storage account: every
// size variant 403'd, the lead on the home page was a broken-image box, and nothing looked at
// the URL before the page went out. These tests pin the check that now does.

const test = require('node:test');
const assert = require('node:assert');
const { checkImagesReachable, collectImageUrls } = require('../server/publish/images-reachable');

const BODY = `<p>Text.</p>
<img src="https://cdn.example/hero-800w.webp" srcset="https://cdn.example/hero-480w.webp 480w, https://cdn.example/hero-1600w.webp 1600w" alt="A chart" />
<figure><img src="https://cdn.example/second.png" alt="Another" /></figure>
<img src="data:image/png;base64,AAAA" alt="inline" />
<img src="/relative/path.png" alt="relative" />`;

test('every image URL in the body is collected, including each srcset candidate, once', () => {
  const urls = collectImageUrls(BODY);
  assert.deepEqual(urls, [
    'https://cdn.example/hero-800w.webp',
    'https://cdn.example/hero-480w.webp',
    'https://cdn.example/hero-1600w.webp',
    'https://cdn.example/second.png',
  ]);
});

test('a body whose images all return 200 passes, and the check says how many it looked at', async () => {
  const seen = [];
  const res = await checkImagesReachable(BODY, {
    fetchImpl: async (url) => { seen.push(url); return { status: 200, body: { cancel: async () => {} } }; },
  });
  assert.equal(res.ok, true);
  assert.deepEqual(res.failures, []);
  assert.equal(res.checked, 4);
  assert.equal(seen.length, 4, 'every URL was actually fetched');
});

test('an image that 403s blocks the publish and names the URL and the status', async () => {
  const res = await checkImagesReachable(BODY, {
    fetchImpl: async (url) => ({
      status: url.includes('hero-480w') ? 403 : 200,
      body: { cancel: async () => {} },
    }),
  });
  assert.equal(res.ok, false);
  assert.equal(res.failures.length, 1);
  assert.equal(res.failures[0].rule, 'image-unreachable');
  assert.match(res.failures[0].message, /hero-480w\.webp/);
  assert.match(res.failures[0].message, /HTTP 403/);
});

test('a network failure is a failure, not a pass', async () => {
  const res = await checkImagesReachable('<img src="https://gone.example/x.png" alt="x" />', {
    fetchImpl: async () => { throw new Error('getaddrinfo ENOTFOUND gone.example'); },
  });
  assert.equal(res.ok, false);
  assert.match(res.failures[0].message, /network error/);
});

test('an image that never answers is reported as a timeout rather than hanging the publish', async () => {
  const res = await checkImagesReachable('<img src="https://slow.example/x.png" alt="x" />', {
    timeoutMs: 40,
    fetchImpl: (url, { signal }) => new Promise((resolve, reject) => {
      signal.addEventListener('abort', () => {
        const err = new Error('This operation was aborted');
        err.name = 'AbortError';
        reject(err);
      });
    }),
  });
  assert.equal(res.ok, false);
  assert.match(res.failures[0].message, /no response within/);
});

test('a body with no images has nothing to check and passes', async () => {
  const res = await checkImagesReachable('<p>No pictures here.</p>', { fetchImpl: async () => { throw new Error('should not be called'); } });
  assert.equal(res.ok, true);
  assert.equal(res.checked, 0);
});
