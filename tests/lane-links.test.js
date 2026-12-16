'use strict';
const test = require('node:test');
const assert = require('node:assert');
const laneLinks = require('../server/links/lane-links');

const guide = {
  key: 'frame-rate',
  lane: 'gaming',
  title: 'Frame rate, explained',
  url: 'https://blogsmithai.blogspot.com/p/frame-rate-explained.html',
  subjects: ['frame rate', 'frame pacing', 'fps'],
};

test('lane is read from the post labels', () => {
  assert.equal(laneLinks.laneOf(['Gaming', 'Releases']), 'gaming');
  assert.equal(laneLinks.laneOf('["AI","pricing"]'), 'ai');
  assert.equal(laneLinks.laneOf(['Health']), '');
});

test('a guide post is recognised by its label', () => {
  assert.equal(laneLinks.isGuide(['Gaming', 'Guide']), true);
  assert.equal(laneLinks.isGuide(['Gaming']), false);
});

test('news post with no registered guide warns instead of passing silently', () => {
  const out = laneLinks.audit({ title: 'Studio patches frame pacing', labels: ['Gaming'], html: '<p>x</p>', guides: [] });
  assert.equal(out.status, 'warn');
  assert.match(out.detail, /No gaming guide is registered/);
});

test('news post that links to the matching guide passes', () => {
  const html = `<p>See <a href="${guide.url}">the guide</a>.</p>`;
  const out = laneLinks.audit({ title: 'Studio patches frame pacing', labels: ['Gaming', 'Releases'], html, guides: [guide] });
  assert.equal(out.status, 'pass');
  assert.equal(out.guide.url, guide.url);
});

test('news post that ignores the matching guide warns', () => {
  const out = laneLinks.audit({ title: 'Studio patches frame pacing', labels: ['Gaming'], html: '<p>no links</p>', guides: [guide] });
  assert.equal(out.status, 'warn');
  assert.match(out.detail, /does not link to it/);
});

test('news post on a subject no guide covers warns', () => {
  const out = laneLinks.audit({ title: 'Nintendo raises console price', labels: ['Gaming'], html: '<p>x</p>', guides: [guide] });
  assert.equal(out.status, 'warn');
  assert.match(out.detail, /No registered gaming guide covers this subject/);
});

test('a guide must link to at least one news post', () => {
  const linked = laneLinks.audit({
    title: 'Frame rate, explained', labels: ['Gaming', 'Guide'],
    html: '<p><a href="https://blogsmithai.blogspot.com/2026/12/a-patch.html">news</a></p>', guides: [guide],
  });
  assert.equal(linked.status, 'pass');
  const bare = laneLinks.audit({ title: 'Frame rate, explained', labels: ['Gaming', 'Guide'], html: '<p>no links</p>', guides: [guide] });
  assert.equal(bare.status, 'warn');
});

test('a post outside every lane is not judged by the rule', () => {
  const out = laneLinks.audit({ title: 'Nipah', labels: ['Health'], html: '<p>x</p>', guides: [guide] });
  assert.equal(out.status, 'pass');
  assert.equal(out.kind, 'news');
});

test('the shipped registry parses and only keeps rows with a live URL', () => {
  const rows = laneLinks.loadRegistry();
  assert.ok(Array.isArray(rows));
  for (const row of rows) assert.ok(row.url && row.lane);
});
