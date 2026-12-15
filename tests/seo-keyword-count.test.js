'use strict';
// A multi-word focus keyword used to count as zero occurrences, because the needle was
// built with a whitespace escape and then run through the regex escaper, which escaped
// the backslash it had just inserted. Most posts have a two- or three-word keyword, so
// most posts were scored with a false "0 exact-match occurrences" warning.

const test = require('node:test');
const assert = require('node:assert');
const { analyzePost, countKeywordOccurrences } = require('../server/seo/analyzer');

test('a multi-word focus keyword is counted, not silently zero', () => {
  assert.strictEqual(countKeywordOccurrences('The OpenAI pricing page. OpenAI pricing again.', 'OpenAI pricing'), 2);
  assert.strictEqual(countKeywordOccurrences('A 272K price cliff, then the 272K price cliff.', '272K price cliff'), 2);
  assert.strictEqual(countKeywordOccurrences('OpenAI pricing elsewhere.', 'pricing openai'), 0, 'order still matters');
  assert.strictEqual(countKeywordOccurrences('nothing here', 'OpenAI pricing'), 0);
  assert.strictEqual(countKeywordOccurrences('xOpenAI pricingx', 'OpenAI pricing'), 0, 'word boundaries still hold');
  assert.strictEqual(countKeywordOccurrences('OpenAI   pricing with a double space', 'OpenAI pricing'), 1);
});

test('the density check reports the real count for a multi-word keyword', () => {
  const html = '<p>Mobile photography tips matter. '
    + 'A sentence about phones and light. '.repeat(40)
    + '</p><h2>Mobile photography tips for beginners</h2><p>More text about the same subject here.</p>';
  const r = analyzePost({
    title: 'Mobile photography tips for 2026',
    html,
    focusKeyword: 'mobile photography tips',
    siteUrl: 'https://myblog.blogspot.com',
  });
  const density = r.checks.find((c) => c.id === 'kw-density');
  assert.ok(!/0 exact-match/.test(density.detail), `expected a non-zero count, got: ${density.detail}`);
  assert.match(density.detail, /2 exact-match occurrences/);
});
