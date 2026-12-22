'use strict';
// The editor's body, as a writer hands it over.
//
// Two live failures on 21 December, both pinned here:
//   - a 13,000-character body filled into the contenteditable arrived as text, with
//     "<p><strong>Oracle..." showing as characters, because a bulk fill inserts text;
//   - a typed file name came back with en dashes (results\u20132026\u201312\u201320) from a
//     smart-dash keyboard or another editor's paste, which breaks the address.
// The editor's HTML view sends the body through setContent, which parses it, and the
// text is repaired where a smart dash breaks something. Nothing may cut a body short.

const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const { repairSmartDashes, prepareBodyHtml } = require('../server/lib/editor-text.js');

const EN = '\u2013';
const EM = '\u2014';

test('a smart dash in an address becomes a hyphen', () => {
  const html = `<p><a href="https://example.test/results${EN}2026${EN}12${EN}20.json">the file</a></p>`
    + `<p><img src="https://example.test/assets/steam${EM}chart.png" alt="chart"></p>`;
  const out = repairSmartDashes(html);
  assert.ok(out.includes('results-2026-12-20.json'), 'href keeps the file name a link');
  assert.ok(out.includes('steam-chart.png'), 'src keeps the file name reachable');
  assert.ok(!out.includes(EN) && !out.includes(EM));
});

test('a smart dash in code becomes a hyphen, and prose en dashes are left alone', () => {
  const html = `<p>Between 3${EN}5 users, the median is fine.</p>`
    + `<p><code>node scripts/desk/served-check.mjs --expect-file results${EN}2026${EN}12${EN}20.json</code></p>`;
  const out = repairSmartDashes(html);
  assert.ok(out.includes(`3${EN}5 users`), 'a range in prose is a real en dash');
  assert.ok(out.includes('results-2026-12-20.json'), 'a command a reader copies is repaired');
});

test('a long body goes in whole - no truncation', () => {
  const paras = [];
  for (let i = 1; i <= 120; i++) {
    paras.push(`<p>Paragraph ${i}: a sentence long enough that the whole body passes twelve thousand characters before it ends.</p>`);
  }
  const html = paras.join('');
  assert.ok(html.length > 12000, `the fixture is long (${html.length})`);
  const out = prepareBodyHtml(html);
  assert.equal(out.length, html.length, 'every character is kept');
  assert.ok(out.endsWith(paras[paras.length - 1]), 'the last paragraph survives');
});

test('the editor has an HTML view that parses the body instead of typing it', () => {
  const src = fs.readFileSync(path.join(__dirname, '..', 'client', 'app.js'), 'utf8');
  assert.match(src, /function toggleHtmlView\(\)/, 'the view exists');
  assert.match(src, /\['HTML', toggleHtmlView/, 'the toolbar offers it');
  assert.match(src, /setContent\(html, false\)/, 'Apply replaces the document through the editor');
  assert.match(src, /const html = prepareBodyHtml\(ta\.value\)/, 'the pasted body is prepared, not cut');
});

test('the credit field selects its line on focus, so a fill replaces instead of appending', () => {
  const src = fs.readFileSync(path.join(__dirname, '..', 'client', 'app.js'), 'utf8');
  assert.match(src, /creditField\.addEventListener\('focus', \(\) => creditField\.select\(\)\)/,
    'a keystroke fill starts from the existing line selected, not at its end');
});
