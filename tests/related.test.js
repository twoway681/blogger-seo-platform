'use strict';
// Related-reading picker: a new post must link to posts in its own lane (Blogger
// label) or on the same topic, and only fall back across lanes when nothing
// in-lane exists - flagged, so the block can say so instead of pretending.
const test = require('node:test');
const assert = require('node:assert');
const { pickRelatedPosts } = require('../server/links/suggest');

const posts = [
  { title: 'Claude agents now run inside AWS', url: 'https://b.example/2026/12/claude-agents.html', labels: ['AI'], published: '2026-12-12T10:00:00.000Z' },
  { title: 'California orders an AI emergency shutoff', url: 'https://b.example/2026/12/california-shutoff.html', labels: ['AI'], published: '2026-12-11T10:00:00.000Z' },
  { title: 'Nipah in Telangana: seven confirmed cases', url: 'https://b.example/2026/12/nipah.html', labels: ['Health', 'India'], published: '2026-12-10T10:00:00.000Z' },
];

test('a labelled draft links to its own lane, never to newer posts from another lane', () => {
  const out = pickRelatedPosts({
    html: '<p>Nipah cases in Telangana rose again this week.</p>',
    posts,
    labels: ['Health'],
  });
  assert.equal(out.lane, 'label');
  assert.deepEqual(out.picks.map((p) => p.url), ['https://b.example/2026/12/nipah.html']);
  assert.ok(!out.picks.some((p) => p.url.includes('claude-agents')), 'no AI story in a health post');
});

test('a same-lane post wins over a cross-lane post that shares more words', () => {
  const out = pickRelatedPosts({
    html: '<p>Nipah virus surveillance, outbreak response and lab testing in Telangana.</p>',
    posts,
    labels: ['Health'],
  });
  assert.equal(out.lane, 'label');
  assert.deepEqual(out.picks.map((p) => p.url), ['https://b.example/2026/12/nipah.html']);
});

test('one in-lane match is topped up with the newest same-lane posts', () => {
  const out = pickRelatedPosts({
    html: '<p>The California emergency shutoff order explained.</p>',
    posts,
    labels: ['AI'],
  });
  assert.equal(out.lane, 'label');
  assert.deepEqual(out.picks.map((p) => p.url), [
    'https://b.example/2026/12/california-shutoff.html',
    'https://b.example/2026/12/claude-agents.html',
  ]);
});

test('nothing in-lane and nothing topical: fallback is flagged cross-lane', () => {
  const out = pickRelatedPosts({
    html: '<p>Weekly stock market wrap for retail investors.</p>',
    posts,
    labels: ['Finance'],
  });
  assert.equal(out.lane, 'cross-lane');
  assert.equal(out.inLaneCount, 0);
  assert.equal(out.picks.length, 2, 'two newest posts, as before');
  assert.deepEqual(out.picks.map((p) => p.url), [
    'https://b.example/2026/12/claude-agents.html',
    'https://b.example/2026/12/california-shutoff.html',
  ]);
  assert.deepEqual(out.labels, ['Finance'], 'lane named for the block note');
});

test('a topical match with no shared label is in-lane by topic, not a fallback', () => {
  const out = pickRelatedPosts({
    html: '<p>What Claude agents running inside AWS means for teams.</p>',
    posts,
    labels: [],
  });
  assert.equal(out.lane, 'topic');
  assert.deepEqual(out.picks.map((p) => p.url), ['https://b.example/2026/12/claude-agents.html']);
});

test('labels match case- and space-insensitively', () => {
  const out = pickRelatedPosts({ html: '<p>Quiet note.</p>', posts, labels: ['  health '] });
  assert.equal(out.lane, 'label');
  assert.deepEqual(out.picks.map((p) => p.url), ['https://b.example/2026/12/nipah.html']);
});

test('urls already linked in the body are never repeated by a fallback', () => {
  const out = pickRelatedPosts({
    html: '<p>Weekly wrap.</p><p><a href="https://b.example/2026/12/claude-agents.html">earlier</a></p>',
    posts,
    labels: ['Finance'],
  });
  assert.equal(out.lane, 'cross-lane');
  assert.deepEqual(out.picks.map((p) => p.url), [
    'https://b.example/2026/12/california-shutoff.html',
    'https://b.example/2026/12/nipah.html',
  ]);
});

test('no candidates means no block', () => {
  const out = pickRelatedPosts({ html: '<p>Anything.</p>', posts: [], labels: ['AI'] });
  assert.deepEqual(out.picks, []);
  assert.equal(out.lane, 'none');
});

// --- the injected block itself ----------------------------------------------
const { relatedBlock, hasRelatedBlock, crossLaneNote } = require('../server/links/suggest');

test('an in-lane block is "Related reading" with no disclaimer', () => {
  const html = relatedBlock({
    picks: [{ title: 'Nipah in Telangana', url: 'https://b.example/2026/12/nipah.html' }],
    lane: 'label',
    labels: ['Health'],
  });
  assert.ok(html.includes('<h2>Related reading</h2>'));
  assert.ok(!html.includes('More from the blog'));
  assert.ok(html.includes('href="https://b.example/2026/12/nipah.html"'));
});

test('a labelled draft with no in-lane neighbour does not borrow an unrelated lane on two shared words', () => {
  const html = '<p>Telangana reported seven confirmed Nipah cases. The state health department said the state was monitoring contacts and that no state had reported spread.</p>';
  const posts = [
    { title: 'Two AI moves that matter this week: a state shutdown order and agents that run inside AWS', url: 'https://b.example/2026/12/two-ai-moves.html', labels: ['AI'], published: '2026-12-12T10:00:00Z' },
  ];
  const picked = pickRelatedPosts({ html, posts, labels: ['Health'] });
  assert.equal(picked.lane, 'cross-lane');
  assert.equal(picked.picks.length, 1);
});

test('a cross-lane block says the lane was empty', () => {
  const html = relatedBlock({
    picks: [{ title: 'Claude agents now run inside AWS', url: 'https://b.example/2026/12/claude-agents.html' }],
    lane: 'cross-lane',
    labels: ['Health', 'India'],
  });
  assert.ok(html.includes('<h2>More from the blog</h2>'));
  assert.ok(!html.includes('Related reading'));
  assert.ok(html.includes('Nothing else carries the Health or India label yet, so these are the newest posts from other topics.'));
});

test('the note names the lane, or says there is no label', () => {
  assert.equal(crossLaneNote(['Health']), 'Nothing else carries the Health label yet, so these are the newest posts from other topics.');
  assert.match(crossLaneNote([]), /no topic label yet/);
});

test('titles and urls from the blog are escaped in the block', () => {
  const html = relatedBlock({
    picks: [{ title: 'R&D "biggest" <year>', url: 'https://b.example/x.html?a=1&b="2"' }],
    lane: 'label',
  });
  assert.ok(!html.includes('<year>'));
  assert.ok(html.includes('R&amp;D &quot;biggest&quot; &lt;year&gt;'));
  assert.ok(html.includes('a=1&amp;b=&quot;2&quot;'));
});

test('an existing block is detected, old heading or new', () => {
  assert.ok(hasRelatedBlock('<p>x</p><h2>Related reading</h2><ul></ul>'));
  assert.ok(hasRelatedBlock('<p>x</p><h2>More from the blog</h2><ul></ul>'));
  assert.ok(hasRelatedBlock('<!-- blogsmith:related --><p>x</p>'));
  assert.ok(!hasRelatedBlock('<p>We published a related reading list last year.</p>'));
});
