'use strict';
// The search description has a ceiling that is not a style choice: Blogger's own Search
// description control accepts 150 characters and refuses the field outright beyond that, so
// a description that passes a wider rule has nowhere to be typed. And a word typed twice is
// a defect a reader sees, which nothing checked until "exported AI AI GPUs" went live on
// 18 December.
const test = require('node:test');
const assert = require('node:assert');
const { analyzePost, repeatedWord, META_MAX } = require('../server/seo/analyzer');

const body = `<p>${'A sentence about the rule and what it would do to a chip that reaches China. '.repeat(12)}</p>`;
const byId = (r) => Object.fromEntries(r.checks.map((c) => [c.id, c.status]));

test('a description of 151 characters fails, because Blogger refuses it', () => {
  const long = 'x'.repeat(META_MAX + 1);
  const r = analyzePost({ title: 'GPU Kill Switch: Lutnick Wants Chips That Brick in China', html: body, metaDescription: long, focusKeyword: '' });
  assert.equal(byId(r)['meta-length'], 'fail');
});

test('a description at the ceiling passes', () => {
  const exact = 'y'.repeat(META_MAX);
  const r = analyzePost({ title: 'GPU Kill Switch: Lutnick Wants Chips That Brick in China', html: body, metaDescription: exact, focusKeyword: '' });
  assert.equal(byId(r)['meta-length'], 'pass');
});

test('a word typed twice in the description fails', () => {
  const r = analyzePost({
    title: 'GPU Kill Switch: Lutnick Wants Chips That Brick in China',
    html: body,
    metaDescription: 'The rule would put a kill switch in exported AI AI GPUs bound for China this year.',
    focusKeyword: '',
  });
  assert.equal(byId(r)['dup-word'], 'fail');
});

test('a word typed twice in the title fails', () => {
  const r = analyzePost({ title: 'GPU Kill Switch: the the Chips That Brick in China', html: body, metaDescription: '', focusKeyword: '' });
  assert.equal(byId(r)['dup-word'], 'fail');
});

test('a clean title and description pass, and legitimate doublings are left alone', () => {
  const clean = analyzePost({
    title: 'GPU Kill Switch: Lutnick Wants Chips That Brick in China',
    html: body,
    metaDescription: 'Commerce Secretary Howard Lutnick is drafting a GPU kill switch rule: location checks and a remote off switch in AI chips bound for China.',
    focusKeyword: 'GPU kill switch',
  });
  assert.equal(byId(clean)['dup-word'], 'pass');
  const doubling = analyzePost({
    title: 'GPU Kill Switch: Lutnick Wants Chips That Brick in China',
    html: body,
    metaDescription: 'The department had had a rule in draft since the autumn, and the GPU kill switch wording was never published in full.',
    focusKeyword: '',
  });
  assert.equal(byId(doubling)['dup-word'], 'pass');
});

test('repeatedWord finds the pair and the word', () => {
  assert.deepEqual(repeatedWord('exported AI AI GPUs'), { word: 'ai', at: 'AI AI' });
  assert.equal(repeatedWord('a clean sentence here'), null);
});
