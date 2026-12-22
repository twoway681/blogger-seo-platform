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
    // 2000x1600 original. The hero now ships at the widest standard thumb Blogger's
    // no-upscale og:image proxy can turn into a 1200x630 card, so the 960 candidate is
    // no longer the source: 1280 wide means 1280x1024 at this image's 4:5 ratio.
    assert.match(out.html, /1280px-Chip\.jpg\.webp 1280w/);
    assert.match(out.html, /src="https:\/\/upload\.wikimedia\.org\/wikipedia\/commons\/thumb\/e\/ee\/Chip\.jpg\/1280px-Chip\.jpg"/);
    assert.match(out.html, /width="1280" height="1024"/);
    assert.match(out.html, /loading="eager" fetchpriority="high"/);
    assert.match(out.html, /alt="A chip"/);
    assert.deepStrictEqual(out.info.widths, [330, 500, 960, 1280]);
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

test('images already WebP-responsive, Blogger-hosted, or on another host are left alone', async () => {
  const restore = await stubFetch();
  remote.clearProbeCache();
  try {
    assert.strictEqual(await remote.optimizeImgTag('<img src="' + THUMB + '" srcset="a.jpg.webp 500w">'), null);
    assert.strictEqual(await remote.optimizeImgTag('<img src="https://blogger.googleusercontent.com/img/b/x/s1600/y.jpg">'), null);
    assert.strictEqual(await remote.optimizeImgTag('<img src="https://cdn.example.com/y.jpg">'), null);
  } finally { restore(); }
});

// A plain-JPEG srcset (what the drafts shipped before this module ran) has no WebP and
// no phone-sized candidate, so it is rebuilt rather than trusted. Measured on the live
// post at 360px: the old markup made the phone fetch the 960px JPEG (159KB); the
// rebuilt picture picks the 500px WebP (46KB).
test('a JPEG-only srcset on a Wikimedia image is rebuilt into a WebP picture', async () => {
  const restore = await stubFetch();
  remote.clearProbeCache();
  try {
    const out = await remote.optimizeImgTag('<img src="' + THUMB + '" srcset="' + THUMB.replace('/960px-', '/500px-') + ' 500w, ' + THUMB + ' 960w" sizes="(min-width: 45rem) 640px, calc(100vw - 67px)" alt="x">');
    assert.ok(out, 'expected the tag to be rebuilt');
    assert.match(out.html, /<picture>/);
    assert.match(out.html, /type="image\/webp"/);
    assert.match(out.html, /sizes="calc\(100vw - 67px\)"/);
    assert.match(out.html, /330px-Chip\.jpg\.webp 330w/);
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

// A host with no fixed thumbnail widths (anything but Wikimedia) used to be left exactly as it
// was, so a hero from a publisher's CDN shipped as one fixed file. The publish path now passes a
// callback that fetches, compresses and stores it; these two pin the branch without a network.
test('an image on a host with no resize story goes through the rehost callback', async () => {
  const calls = [];
  const rehost = async (url, opts) => {
    calls.push([url, opts]);
    return { html: '<img src="/stored/hero-768.webp" srcset="/stored/hero-480.webp 480w" alt="x" loading="lazy" decoding="async">' };
  };
  const out = await remote.optimizeHtmlImages('<p>Intro</p><img src="https://publisher.example/hero.jpg" alt="x">', { rehost });
  assert.strictEqual(calls.length, 1, 'the callback is asked once');
  assert.strictEqual(calls[0][0], 'https://publisher.example/hero.jpg');
  assert.strictEqual(calls[0][1].hero, true, 'the first image is the hero');
  assert.match(out.html, /stored\/hero-768\.webp/);
  assert.match(out.html, /loading="eager" fetchpriority="high"/, 'a rehosted hero loads first');
  assert.doesNotMatch(out.html, /publisher\.example/, 'the foreign URL is replaced, not kept');
});

test('with no rehost callback a foreign host is left exactly as it was', async () => {
  const html = '<p>Intro</p><img src="https://publisher.example/hero.jpg" alt="x">';
  const out = await remote.optimizeHtmlImages(html);
  assert.strictEqual(out.images.length, 0);
  assert.strictEqual(out.html, html);
});

// The incident this pins: patch 4 rehosted an image that was already ours - a desk upload served
// from raw.githubusercontent.com - stored a second copy under a name built from the first name
// (poe2-...-1000w-<hash>-1000w.webp), and the record's imageSource then pointed at a URL the body
// did not use, which the publish gate refused as image-source-mismatch. Nothing on our own asset
// hosts is rehosted now, whatever callback is supplied.
test('an image we already serve is never rehosted, even when a callback is given', async () => {
  let called = 0;
  const rehost = async () => { called += 1; return { html: '<img src="/stored/other.webp">' }; };
  const own = 'https://raw.githubusercontent.com/twoway681/blogger-seo-platform/refs/heads/main/docs/desk/assets/uploads/poe2-four-mornings-7c8987ba4f36ca20-1000w.webp';
  const html = `<p>Intro</p><img src="${own}" alt="x" width="1000">`;
  const out = await remote.optimizeHtmlImages(html, { rehost });
  assert.equal(called, 0, 'our own host is not fetched');
  assert.equal(out.images.length, 0);
  assert.match(out.html, /poe2-four-mornings-7c8987ba4f36ca20-1000w\.webp/, 'the URL is untouched');
  assert.doesNotMatch(out.html, /-1000w-[0-9a-f]{16}-1000w/, 'no doubled-suffix copy is produced');
});

test('the doubled-suffix URL a rehost once produced is not something the body carries', async () => {
  // The body is the source of truth for the hero, and after a rehost it carries the stored
  // variant. That is why the publish path writes the body and the imageSource in one step.
  const rehost = async () => ({ html: '<img src="https://store.example/poe2-abc-1000w.webp" loading="lazy">' });
  const out = await remote.optimizeHtmlImages('<img src="https://publisher.example/x.jpg" alt="x">', { rehost });
  const heroInBody = (out.html.match(/<img[^>]*src="([^"]+)"/) || [])[1];
  assert.strictEqual(heroInBody, 'https://store.example/poe2-abc-1000w.webp');
  assert.match(out.html, /fetchpriority="high"/, 'the rehosted hero is marked as the hero');
});
