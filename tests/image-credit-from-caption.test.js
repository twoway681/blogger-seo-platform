'use strict';
// The image rule is blocking: no image goes out uncredited. On 18 December the games editor
// lost a slot to it twice - the draft's credit field was empty, so the app refused, correctly,
// and the writer had already typed the credit under the picture.
//
// The rule now falls back to a credit the caption carries, and only when that credit is
// labelled "Image:" / "Photo:" / "Photograph:" / "Credit:". A caption that merely names a
// company is not a credit, and the gate must still refuse those.

const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');

process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'bsp-credit-'));
process.env.PROVIDER = 'fake';

const { creditFromCaption, resolveImageSource } = require('../server/routes/api');

const HERO = '<img src="https://example.com/hero.jpg" alt="A thing" />';

test('a credit in the paragraph after the hero is used', () => {
  const html = `<p>${HERO}<br /><em>Image: Team Cherry, from the <a href="https://store.steampowered.com/">Steam store page</a></em></p>`;
  const credit = creditFromCaption(html);
  assert.ok(credit, 'the labelled caption is a credit');
  assert.match(credit, /^Image: Team Cherry, from the/);
});

test('a credit in a figcaption is used', () => {
  const html = `<figure>${HERO}<figcaption>Photo: Nintendo, from its store listing.</figcaption></figure>`;
  assert.match(creditFromCaption(html), /^Photo: Nintendo/);
});

test('a caption that only names a company is not a credit', () => {
  const html = `<p>${HERO}</p><p>NVIDIA, from its technical blog.</p>`;
  assert.equal(creditFromCaption(html), null);
});

test('the field wins over the caption, and says so', () => {
  const html = `<p>${HERO}<br /><em>Image: Someone Else</em></p>`;
  const out = resolveImageSource({ requested: { credit: 'Typed by the editor' }, html });
  assert.equal(out.credit, 'Typed by the editor');
  assert.equal(out.from, 'field');
});

test('an empty field falls back to the caption and records where it came from', () => {
  const html = `<p>${HERO}<br /><em>Image: Team Cherry, from the Steam store page</em></p>`;
  const out = resolveImageSource({ requested: { credit: '' }, html });
  assert.match(out.credit, /^Image: Team Cherry/);
  assert.equal(out.from, 'caption');
  assert.equal(out.url, 'https://example.com/hero.jpg', 'the hero url is taken from the body');
});

test('no credit anywhere still refuses', () => {
  const html = `<p>${HERO}</p>`;
  assert.equal(resolveImageSource({ requested: { credit: '' }, html }), null);
});

test('a second picture cannot lend its credit to the first', () => {
  const html = `<p>${HERO}</p><p>Body text.</p><p><img src="https://example.com/second.jpg" /><br /><em>Image: Wrong Source</em></p>`;
  assert.equal(creditFromCaption(html), null);
});
