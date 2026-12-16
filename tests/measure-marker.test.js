'use strict';
// Blogger strips HTML comments from a published body while keeping the script. The
// beacon's marker comment is therefore gone from every hand-edited post, and
// hasSnippet() - which looked only for the comment - would append a second beacon on
// the next publish, double-counting the page. Detect it by the endpoint URL, which
// Blogger leaves alone.

const test = require('node:test');
const assert = require('node:assert');
const { MARKER, measureSnippet, hasSnippet } = require('../server/stats/snippet');

const ENDPOINT = 'https://blogsmith-app.vercel.app/api/measure';

test('a fresh snippet carries the marker and the endpoint', () => {
  const s = measureSnippet({ endpoint: ENDPOINT });
  assert.ok(s.includes(MARKER));
  assert.ok(s.includes(ENDPOINT));
});

test('a body that still has the marker is instrumented', () => {
  assert.equal(hasSnippet(`<p>text</p>${measureSnippet({ endpoint: ENDPOINT })}`), true);
});

test('a body whose comment Blogger stripped is still instrumented', () => {
  const stripped = measureSnippet({ endpoint: ENDPOINT }).replace(MARKER, '');
  assert.ok(!stripped.includes(MARKER), 'the comment is gone, as Blogger leaves it');
  assert.equal(hasSnippet(`<p>text</p>${stripped}`), true, 'the endpoint URL is the test');
});

test('a body with no beacon at all is not instrumented', () => {
  assert.equal(hasSnippet('<p>text with no beacon</p>'), false);
  assert.equal(hasSnippet(''), false);
});

test('an endpoint is required: no endpoint, no snippet', () => {
  assert.equal(measureSnippet({ endpoint: '' }), '');
  assert.equal(measureSnippet({}), '');
});
