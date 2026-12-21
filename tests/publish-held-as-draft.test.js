'use strict';
// A publish is not a publish because the button said so. On 21 December a Setve piece went into
// Blogger as a DRAFT, the app's record read `published` with the blog's home page as its URL, and
// the blog had nothing - so nobody looked again until the slot had gone. The outcome now comes
// from what Blogger returned.
const test = require('node:test');
const assert = require('node:assert');

const { heldAsDraft } = require('../server/routes/api');

test('a post id with the blog home as its url is a draft, not a publish', () => {
  assert.equal(heldAsDraft({ id: '3167692414486340411', url: 'https://setveguides.blogspot.com/' }), true);
  assert.equal(heldAsDraft({ id: '1', url: 'https://blogsmithai.blogspot.com/' }), true);
});

test('no url at all is a draft', () => {
  assert.equal(heldAsDraft({ id: '1' }), true);
  assert.equal(heldAsDraft(null), true);
});

test('a real post url is a publish', () => {
  assert.equal(heldAsDraft({ id: '1', url: 'https://setveguides.blogspot.com/2026/12/steam-awards.html' }), false);
  assert.equal(heldAsDraft({ id: '2', url: 'https://blogsmithai.blogspot.com/2026/12/decision-model-latency-118-ms-whatever.html?m=1' }), false);
});
