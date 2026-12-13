'use strict';
const test = require('node:test');
const assert = require('node:assert');
const sharp = require('sharp');
const remote = require('../server/images/remote');

const THUMB = 'https://thumb.wikimedia.org/wikipedia/commons/thumb/e/ee/Chip.jpg/960px-Chip.jpg';
const ORIGINAL = 'https://upload.wikimedia.org/wikipedia/commons/e/ee/Chip.jpg';

async function stubFetch({ missing = [] } = {}) {
  const original = global.fetch;
  const img = await sharp({ create: { width: 330, height: 220, channels: 3, background: '#333' } }).webp().toBuffer();
  global.fetch = async (url, init = {}) => {
    const u = String(url);
    if (u.includes('/w/api.php')) {
      const info = { width: 2000, height: 1600 };
      return {
        ok: true,
        status: 200,
        headers: new Map(),
        json: async () => ({ query: { pages: { 1: { imageinfo: [info] } } } }),
      };
    }
    if (missing.some((m) => u.includes(`/${m}px-`))) return { ok: false, status: 404, headers: new Map() };
    if (init.method === 'HEAD') return { ok: true, status: 200, headers: new Map([['content-length', '1000']]) };
    return { ok: true, status: 200, headers: new Map(), arrayBuffer: async () => img };
  };
  return () => { global.fetch = original; };
}

test('parseWikimedia normalizes thumbnail and original URLs to the same thumbnail dir', () => {
  assert.deepStrictEqual(remote.parseWikimedia(THUMB), { dir: '/wikipedia/commons/thumb/e/ee', file: 'Chip.jpg' });
  assert.deepStrictEqual(remote.parseWikimedia(ORIGINAL), { dir: '/wikipedia/commons/thumb/e/ee', file: 'Chip.jpg' });
  assert.strictEqual(remote.parseWikimedia('https://example.com/photo.jpg'), null);
  assert.strictEqual(remote.parseWikimedia('https://upload.wikimedia.org/wikipedia/commons/e/ee/Diagram.svg'), null);
});

test('variant URLs use a standard width and can ask for WebP', () => {
  const p = remote.parseWikimedia(THUMB);
  assert.strictEqual(remote.variantUrl(p, 500, ''), 'https://upload.wikimedia.org/wikipedia/commons/thumb/e/ee/Chip.jpg/500px-Chip.jpg');
  assert.strictEqual(remote.variantUrl(p, 500, '.webp'), 'https://upload.wikimedia.org/wikipedia/commons/thumb/e/ee/Chip.jpg/500px-Chip.jpg.webp');
});

test('a Wikimedia hero becomes a phone-first picture with real dimensions', async () => {
  const restore = await stubFetch();
  remote.clearProbeCache();
  try {
    const out = await remote.optimizeImgTag(
      '<img src="' + THUMB + '" alt="A chip" width="960" height="640" loading="eager" fetchpriority="high">',
      { hero: true }
    );
    assert.ok(out, 'expected a rewrite');
    assert.match(out.html, /^<picture>/);
    assert.match(out.html, /media="\(max-width: 44\.99rem\)"/);
    assert.match(out.html, /330px-Chip\.jpg\.webp 330w/);
    assert.match(out.html, /960px-Chip\.jpg\.webp 960w/);
    // 2000x1600 original: the 960 candidate is 960x768, not the 960x640 the tag claimed
    assert.match(out.html, /width="960" height="768"/);
    assert.match(out.html, /loading="eager" fetchpriority="high"/);
    assert.match(out.html, /alt="A chip"/);
    assert.deepStrictEqual(out.info.widths, [330, 500, 960]);
  } finally { restore(); }
});

test('body images below the hero load lazily', async () => {
  const restore = await stubFetch();
  remote.clearProbeCache();
  try {
    const out = await remote.optimizeImgTag('<img src="' + THUMB + '" alt="x">', { hero: false });
    assert.match(out.html, /loading="lazy"/);
    assert.doesNotMatch(out.html, /fetchpriority/);
  } finally { restore(); }
});

test('images already responsive, Blogger-hosted, or on another host are left alone', async () => {
  const restore = await stubFetch();
  remote.clearProbeCache();
  try {
    assert.strictEqual(await remote.optimizeImgTag('<img src="' + THUMB + '" srcset="a.jpg 1x">'), null);
    assert.strictEqual(await remote.optimizeImgTag('<img src="https://blogger.googleusercontent.com/img/b/x/s1600/y.jpg">'), null);
    assert.strictEqual(await remote.optimizeImgTag('<img src="https://cdn.example.com/y.jpg">'), null);
  } finally { restore(); }
});

test('widths above the original are never offered', async () => {
  const restore = await stubFetch();
  remote.clearProbeCache();
  try {
    const out = await remote.optimizeImgTag('<img src="' + THUMB + '" alt="x">');
    assert.deepStrictEqual(out.info.widths, [330, 500, 960]);
    // a 700px-wide original has no 960 candidate
    global.fetch = (orig => async (url, init = {}) => {
      if (String(url).includes('/w/api.php')) {
        return { ok: true, status: 200, headers: new Map(), json: async () => ({ query: { pages: { 1: { imageinfo: [{ width: 700, height: 400 }] } } } }) };
      }
      return orig(url, init);
    })(global.fetch);
    remote.clearProbeCache();
    const small = await remote.optimizeImgTag('<img src="' + THUMB + '" alt="x">');
    assert.deepStrictEqual(small.info.widths, [330, 500]);
    assert.doesNotMatch(small.html, /960px-Chip/);
  } finally { restore(); }
});

test('optimizeHtmlImages is idempotent and keeps the surrounding markup', async () => {
  const restore = await stubFetch();
  remote.clearProbeCache();
  try {
    const html = '<p>Intro</p>\n<figure><img src="' + THUMB + '" alt="x"><figcaption>Credit</figcaption></figure>\n<p>Body</p>';
    const once = await remote.optimizeHtmlImages(html);
    assert.strictEqual(once.images.length, 1);
    const twice = await remote.optimizeHtmlImages(once.html);
    assert.strictEqual(twice.images.length, 0);
    assert.strictEqual((twice.html.match(/<picture>/g) || []).length, 1);
    assert.match(once.html, /<figcaption>Credit<\/figcaption>/);
    assert.match(once.html, /<p>Body<\/p>/);
  } finally { restore(); }
});
