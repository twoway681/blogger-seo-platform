'use strict';
// The byline is the publication's name, never a person, and it is on every post. The
// publish path calls withByline; these are its rules, kept as a unit because a publish in
// this suite bumps the fake provider's id counter and other files depend on those ids.
const test = require('node:test');
const assert = require('node:assert');
const { withByline, bylineHtml } = require('../server/seo/byline');

const MARKER = '<!-- blogsmith:related -->';

test('the byline is the publication name, with a full stop', () => {
  assert.equal(bylineHtml('AI Pulse'), '<p><em>By AI Pulse.</em></p>');
  assert.equal(bylineHtml("Setve's Guides"), '<p><em>By Setve&#39;s Guides.</em></p>', 'escaped, not broken');
});

test('no publication name means no byline rather than a dash or a person', () => {
  assert.equal(bylineHtml(''), '');
  assert.equal(bylineHtml('   '), '');
  const out = withByline('<p>Body.</p>', '');
  assert.equal(out.added, false);
  assert.equal(out.html, '<p>Body.</p>');
});

test('the byline is added before the Related-reading block, not after it', () => {
  const out = withByline(`<p>Body.</p>\n${MARKER}\n<h2>Related reading</h2>`, 'AI Pulse');
  assert.equal(out.added, true);
  assert.ok(out.html.indexOf('<em>By AI Pulse.') < out.html.indexOf(MARKER), 'byline first');
});

test('a body with no related block gets the byline at the end', () => {
  const out = withByline('<p>Body.</p>', 'AI Pulse');
  assert.equal(out.html, '<p>Body.</p>\n<p><em>By AI Pulse.</em></p>');
});

test('a body that already carries a byline is not given a second one', () => {
  const body = '<p>Body.</p>\n<p><em>By AI Pulse.</em></p>';
  const out = withByline(body, 'AI Pulse');
  assert.equal(out.added, false);
  assert.equal(out.html, body);
  assert.equal((out.html.match(/<em>By /g) || []).length, 1);
});
