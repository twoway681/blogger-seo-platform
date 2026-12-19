'use strict';
// The search description is the one field the Blogger API cannot write, so a post published
// without one has none until somebody types it into Blogger's control afterwards. Three of this
// week's posts went out that way. The field is required before the post leaves.

const test = require('node:test');
const assert = require('node:assert');
const { checkDescription } = require('../server/publish/gate');

test('a missing search description fails the gate and names why', () => {
  const failures = checkDescription({ description: '' });
  assert.equal(failures.length, 1);
  assert.equal(failures[0].rule, 'description-missing');
  assert.match(failures[0].message, /Blogger API cannot set it/);
});

test('a description under 70 characters is refused, and one over 150 is refused', () => {
  const short = checkDescription({ description: 'Too short a description for a search result.' });
  assert.equal(short[0].rule, 'description-short');
  // 150 is Blogger's own field limit: a longer sentence is truncated when it is typed in.
  const long = checkDescription({ description: 'x'.repeat(151) });
  assert.equal(long[0].rule, 'description-long');
});

test('a description between 70 and 150 characters passes', () => {
  const text = 'Commerce Secretary Howard Lutnick is drafting a GPU kill switch rule: location checks and a remote off switch in AI chips bound for China.';
  assert.ok(text.length >= 70 && text.length <= 160, `fixture is ${text.length} characters`);
  assert.deepEqual(checkDescription({ description: text }), []);
});
