'use strict';
const test = require('node:test');
const assert = require('node:assert');
const sharp = require('sharp');
const { SOCIAL, checkSocialImage, ensureSocialImage, firstImageTag, widthFromSrc } = require('../server/images/social');

const HERO_960 = '<picture><source srcset="https://upload.wikimedia.org/wikipedia/commons/thumb/e/ee/Chip.jpg/500px-Chip.jpg 500w">'
  + '<img src="https://upload.wikimedia.org/wikipedia/commons/thumb/e/ee/Chip.jpg/960px-Chip.jpg" width="960" height="768" alt="A chip"></picture>';

const HERO_1280 = HERO_960.replace(/960px/g, '1280px').replace('width="960"', 'width="1280"');

async function stubFetch() {
  const original = global.fetch;
  const img = await sharp({ create: { width: 330, height: 220, channels: 3, background: '#333' } }).webp().toBuffer();
  const calls = [];
  global.fetch = async (url, init = {}) => {
    const u = String(url);
    calls.push(u);
    if (u.includes('/w/api.php')) {
      return {
        ok: true,
        status: 200,
        headers: new Map(),
        json: async () => ({ query: { pages: { 1: { imageinfo: [{ width: 2000, height: 1600 }] } } } }),
      };
    }
    if (init.method === 'HEAD') return { ok: true, status: 200, headers: new Map([['content-length', '1000']]) };
    return { ok: true, status: 200, headers: new Map(), arrayBuffer: async () => img };
  };
  return { calls, restore: () => { global.fetch = original; } };
}

test('a 960px hero is the defect that shipped a 960x630 card', () => {
  const report = checkSocialImage(HERO_960);
  assert.equal(report.ok, false);
  assert.deepEqual(report.reasons, ['source-under-1200']);
  assert.equal(report.sourceWidth, 960);
  assert.equal(report.alt, 'A chip');
});

test('a 1280px hero passes', () => {
  const report = checkSocialImage(HERO_1280);
  assert.equal(report.ok, true);
  assert.equal(report.sourceWidth, 1280);
});

test('no image at all is reported, not thrown', () => {
  assert.deepEqual(checkSocialImage('<p>text only</p>').reasons, ['no-image']);
  assert.equal(firstImageTag('<p>text only</p>'), null);
});

test('widthFromSrc reads the width out of a Wikimedia thumbnail path', () => {
  assert.equal(widthFromSrc('https://upload.wikimedia.org/wikipedia/commons/thumb/e/ee/Chip.jpg/1280px-Chip.jpg'), 1280);
  assert.equal(widthFromSrc('https://example.com/photo.jpg'), null);
});

test('ensureSocialImage rebuilds a 960px hero at 1280px', async () => {
  const stub = await stubFetch();
  try {
    const out = await ensureSocialImage(HERO_960);
    assert.equal(out.report.action, 'raised');
    assert.equal(out.report.ok, true);
    assert.match(out.html, /<img src="https:\/\/upload\.wikimedia\.org\/wikipedia\/commons\/thumb\/e\/ee\/Chip\.jpg\/1280px-Chip\.jpg"/, 'the source is the 1280px file');
    assert.match(out.html, /width="1280"/);
    assert.ok(stub.calls.some((u) => /1280px-Chip\.jpg$/.test(u)), 'the wider variant was probed');
  } finally {
    stub.restore();
  }
});

test('ensureSocialImage leaves an already-wide hero alone', async () => {
  const stub = await stubFetch();
  try {
    const out = await ensureSocialImage(HERO_1280);
    assert.equal(out.report.action, 'none');
    assert.equal(out.html, HERO_1280);
    assert.equal(stub.calls.length, 0, 'no network work when nothing needs fixing');
  } finally {
    stub.restore();
  }
});

test('a hero on a host the pipeline cannot resize is reported as blocked', async () => {
  const html = '<p><img src="https://cdn.example.com/hero.jpg" width="800" height="450" alt="x"></p>';
  const out = await ensureSocialImage(html);
  assert.equal(out.report.action, 'blocked');
  assert.equal(out.report.ok, false);
  assert.equal(out.html, html);
});

test('the social contract matches the sizes Google asks for', () => {
  assert.equal(SOCIAL.width, 1200);
  assert.equal(SOCIAL.height, 630);
  assert.ok(SOCIAL.width * SOCIAL.height > SOCIAL.minSourcePixels, 'the card clears Discover\'s 300,000 pixel floor');
});
