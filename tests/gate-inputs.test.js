'use strict';
// "View payload" showed only the Blogger payload, which never carries an image credit - it is the
// post Blogger receives. A desk read that, saw no credit, and concluded the field never left the
// form. The gate's own inputs are now shown beside it, and this pins what they are.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');

process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'bsp-gateinputs-'));
process.env.PROVIDER = 'fake';
process.env.PUBLISH_MODE = 'dry_run';

const { gateInputsFor } = require('../server/routes/api');

const HERO = 'https://raw.githubusercontent.com/twoway681/blogger-seo-platform/main/docs/desk/assets/x-1000w.webp';

test('the gate inputs name the hero, the credit, the description and the sources', () => {
  const gate = gateInputsFor({
    html: `<figure><img src="${HERO}" alt="a chart"><figcaption>Image: ours</figcaption></figure><p>Body.</p>`,
    metaDescription: 'A description long enough to pass the gate and say something useful about the piece.',
    imageSource: { url: HERO, credit: 'Setve Guides, 21 December 2026' },
    sources: [{ url: 'https://example.test/a', title: 'A', text: 'text' }, { url: 'https://example.test/b', title: 'B', text: '' }],
    focusKeyword: 'steam awards 2026',
    labels: '["Gaming","News"]',
  });
  assert.equal(gate.hero, HERO);
  assert.equal(gate.imageSource.url, HERO);
  assert.equal(gate.imageSource.credit, 'Setve Guides, 21 December 2026');
  assert.equal(gate.descriptionChars, 84);
  assert.equal(gate.sources, 2);
  assert.equal(gate.sourcesWithText, 1);
  assert.equal(gate.focusKeyword, 'steam awards 2026');
});

test('a body with no image says so, and a credit with no stored url is filled from the body', () => {
  const noImage = gateInputsFor({ html: '<p>No picture here.</p>', sources: [] });
  assert.equal(noImage.hero, null);
  assert.equal(noImage.imageSource, null);

  const filled = gateInputsFor({
    html: `<p><img src="${HERO}" alt="x"></p>`,
    imageSource: { url: '', credit: 'Setve Guides' },
  });
  assert.equal(filled.imageSource.url, HERO, 'the url comes from the body when the record has none');
  assert.equal(filled.imageSource.credit, 'Setve Guides');
});
