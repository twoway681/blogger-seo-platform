'use strict';
// The publish path must not choose a stock photograph for the author. Three posts reached the
// live blog with one, the worst being a classroom in Kigali illustrating a US regulator's order
// about American children: the licence was fine, the caption was honest, and the picture was
// still wrong.
const test = require('node:test');
const assert = require('node:assert');
const { stockImageGuard, heroImageSrc, isStockUrl } = require('../server/images/stock-guard');

const commons = '<p>Body.</p><figure><img src="https://upload.wikimedia.org/wikipedia/commons/thumb/9/91/X.jpg/960px-X.jpg" alt="A classroom"></figure>';
const own = '<p>Body.</p><figure><img src="https://storage.googleapis.com/gweb-uniblog-publish-prod/images/settings.webp" alt="The admin panel"></figure>';

test('a Wikimedia Commons hero image holds the publish', () => {
  const out = stockImageGuard(commons);
  assert.equal(out.blocked, true);
  assert.match(out.src, /upload\.wikimedia\.org/);
});

test('the same image publishes when the caller says the choice was deliberate', () => {
  assert.equal(stockImageGuard(commons, { allowStockImage: true }).blocked, false);
});

test('an image of the actual subject is not touched', () => {
  assert.equal(stockImageGuard(own).blocked, false);
});

test('a body with no image is not blocked by this rule', () => {
  const out = stockImageGuard('<p>Body with no picture.</p>');
  assert.equal(out.blocked, false);
  assert.equal(out.reason, 'no image in the body');
});

test('only the hero image decides it, and only Wikimedia counts as stock', () => {
  const late = '<p>Body.</p><img src="https://example.com/a.png" alt="first">' + '<img src="https://upload.wikimedia.org/x.jpg" alt="second">';
  assert.equal(stockImageGuard(late).blocked, false, 'the first image is not stock');
  assert.equal(isStockUrl('https://commons.wikimedia.org/wiki/File:X.jpg'), true);
  assert.equal(isStockUrl('https://notwikimedia.org.example.com/x.jpg'), false, 'a lookalike host is not stock');
  assert.equal(heroImageSrc('<p>no image</p>'), null);
});
