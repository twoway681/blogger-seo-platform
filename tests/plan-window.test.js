'use strict';
// The plan window: 13-19 December, with the 12 December launch shown separately.
//
// The plan Gsh was given covers 13-19 December at two AI posts a day. The three posts
// published on 12 December were the launch, so they belong in the blog-wide total and
// never in the plan count. A one-off story in another lane is published work but not a
// slot filled, and a day that got one AI post says one AI post.

const test = require('node:test');
const assert = require('node:assert');
const assemble = require('../server/report/assemble.js');
const render = require('../server/report/render.js');

const BLOG = 'https://blogsmithai.blogspot.com';

function aiPost(day, i) {
  return {
    title: `AI story ${day}-${i}`,
    url: `https://b/${day}/${i}`,
    labels: ['AI'],
    published: `${day}T${i ? '20:07' : '10:12'}:00+05:30`,
    content: '<p>x</p>',
    words: 900,
    images: 1,
    imagesWithAlt: 1,
    internalLinksOut: 2,
    internalLinksIn: 0,
    headings: { h2: 4, h3: 2 },
    provenance: 'blogsmith (BreadcrumbList marker)',
  };
}

function healthPost() {
  return {
    title: 'Nipah in Telangana',
    url: 'https://b/nipah',
    labels: ['Health'],
    published: '2026-12-13T14:22:00+05:30',
    content: '<p>y</p>',
    words: 900,
    images: 1,
    imagesWithAlt: 1,
    internalLinksOut: 2,
    internalLinksIn: 0,
    headings: { h2: 4, h3: 2 },
    provenance: 'blogsmith (BreadcrumbList marker)',
  };
}

function planModel(overrides = {}) {
  return assemble.buildModel({
    generatedAt: '2026-12-15T20:30:00+05:30',
    window: { since: '2026-12-13', until: '2026-12-19', effectiveUntil: '2026-12-15', complete: false, launchSince: '2026-12-12' },
    mode: 'dry-run',
    blog: { url: BLOG, name: 'AI Pulse' },
    posts: [
      ...['2026-12-13', '2026-12-14', '2026-12-15'].flatMap((d) => [aiPost(d, 0), aiPost(d, 1)]),
      healthPost(),
    ],
    launch: [
      { title: 'Launch one', url: 'https://b/l1', published: '2026-12-12T20:40:00+05:30', labels: ['AI'] },
      { title: 'Launch two', url: 'https://b/l2', published: '2026-12-12T20:43:00+05:30', labels: ['AI'] },
      { title: 'Launch three', url: 'https://b/l3', published: '2026-12-12T21:10:00+05:30', labels: ['AI'] },
    ],
    pages: [], sitemap: null, pageviews: null, search: null,
    coverage: { indexed: null, known: 0, total: 0, knownRatio: 0 },
    ledger: null, changes: [], tests: null, seo: null, sources: [],
    commit: { sha: 'abc1234', date: '2026-12-15T10:00:00.000Z', subject: 'test' },
    ...overrides,
  });
}

test('the plan is measured on AI posts inside 13-19, never on the 12 December launch', () => {
  const model = planModel();
  assert.equal(model.lanes.aiCount, 6, 'six AI posts in the window');
  assert.equal(model.lanes.otherCount, 1, 'the health one-off is not an AI post');
  assert.equal(model.launchCount, 3, 'the launch is counted on its own line');
  assert.equal(model.blogWideTotal, 10, 'the blog-wide total still includes the launch');
  assert.doesNotMatch(model.verdict.sentence, /of 14/, 'mid-week is not judged against the end-of-week target');
  assert.doesNotMatch(model.verdict.sentence, /\b10\b/, 'the blog-wide total including the launch is never the plan count');

  // The day the health story landed: three posts in all, two of them AI. The plan row
  // reads two AI posts and shows the one-off in its own column.
  const day13 = model.cadence.find((d) => d.day === '2026-12-13');
  assert.deepStrictEqual([day13.posts, day13.other, day13.met], [2, 1, true]);
  assert.equal(model.cadence.length, 3, 'three days observed: 13, 14, 15 December');

  const md = render.renderMarkdown(model);
  assert.match(md, /Plan window: \*\*2026-12-13 to 2026-12-19\*\*/);
  assert.match(md, /\*\*Launch baseline:\*\* 3 posts published on 2026-12-12/);
  assert.match(md, /Blog-wide total including the launch: 10 posts/);
  assert.match(md, /6 AI posts live so far, against the 6 due by day 3 of 7/);
});

test('a post that lost its label still counts as AI when its body carries the lane line', () => {
  assert.strictEqual(assemble.laneOf({ labels: [], content: '<p>Filed in the AI lane. The hub collects them.</p>' }), 'ai');
  assert.strictEqual(assemble.laneOf({ labels: [], content: '<p>no lane line here</p>' }), 'unlabelled');
  assert.strictEqual(assemble.laneOf({ labels: ['Health'], content: '<p>Filed in the AI lane.</p>' }), 'health', 'an explicit other label wins');
});

test('a closed window is measured against the full 14, and the launch stays out of it', () => {
  const model = planModel({
    window: { since: '2026-12-13', until: '2026-12-19', effectiveUntil: '2026-12-19', complete: true, launchSince: '2026-12-12' },
    generatedAt: '2026-12-19T20:30:00+05:30',
  });
  assert.match(model.verdict.sentence, /6 of 14 planned AI posts|6 AI posts/);
  const md = render.renderMarkdown(model);
  assert.match(md, /6 AI posts live through Blogsmith in the window, of 14 planned/);
});
