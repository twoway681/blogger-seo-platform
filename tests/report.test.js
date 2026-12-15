'use strict';
// The performance report's rules, tested against fixtures: the status vocabulary, the
// body metrics, the coverage roll-up, the fixed rubric and the renderer. These are the
// parts where a quiet wrong answer would read as a measurement.

const test = require('node:test');
const assert = require('node:assert');

const { STATUS, metric, formatMetric, rate } = require('../server/report/status');
const assemble = require('../server/report/assemble');
const render = require('../server/report/render');

// ---------------------------------------------------------------------------
// Fixtures

const BLOG = 'https://blogsmithai.blogspot.com';

const articleBody = `
<script type="application/ld+json">{"@context":"https://schema.org","@type":"BreadcrumbList","@id":"${BLOG}/2026/12/post-one.html#breadcrumb","itemListElement":[]}</script>
<p>${'word '.repeat(600)}</p>
<img src="https://example.test/a.jpg" alt="A monitor filled with source code">
<p>See <a href="${BLOG}/2026/12/post-two.html">the other post</a> and
<a href="https://example.com/outside">an outside source</a>.</p>
<h2>One</h2><h2>Two</h2><h3>Three</h3>
<!-- blogsmith:related -->
<h2>Related reading</h2>
<ul><li><a href="${BLOG}/2026/12/post-two.html">Other</a></li>
<li><a href="${BLOG}/2026/12/post-three.html">Third</a></li></ul>
`;

const legacyBody = `
<link href="${BLOG}/" rel="canonical"/>
<script type="application/ld+json">{"@context":"http://schema.org","@type":"Article","mainEntityOfPage":{"@id":"${BLOG}/"}}</script>
<p>${'word '.repeat(120)}</p>
`;

const plainBody = `<p>${'word '.repeat(80)}</p><img src="https://example.test/x.jpg">`;

// A Search Console snapshot in the shape scripts/sc-snapshot.js appends, with two
// finalised days and one provisional day.
function snapshotLines() {
  const rows = [
    { kind: 'grantHealth', capturedAt: '2026-12-19T04:10:00.000Z', refreshGrantOk: true },
    { kind: 'searchAnalytics', dataState: 'final', capturedAt: '2026-12-19T04:10:00.000Z', window: ['2026-12-12', '2026-12-18'], status: 200, rows: [
      { keys: ['2026-12-12', 'ai news', `${BLOG}/2026/12/post-one.html`], impressions: 4, clicks: 0, ctr: 0, position: 18.5 },
      { keys: ['2026-12-13', 'ai news', `${BLOG}/2026/12/post-one.html`], impressions: 2, clicks: 1, ctr: 0.5, position: 12 },
    ] },
    { kind: 'searchAnalytics', dataState: 'all', capturedAt: '2026-12-19T04:10:00.000Z', window: ['2026-12-12', '2026-12-18'], status: 200, rows: [
      { keys: ['2026-12-12', 'ai news', `${BLOG}/2026/12/post-one.html`], impressions: 4, clicks: 0, ctr: 0, position: 18.5 },
      { keys: ['2026-12-13', 'ai news', `${BLOG}/2026/12/post-one.html`], impressions: 2, clicks: 1, ctr: 0.5, position: 12 },
      { keys: ['2026-12-18', 'ai news', `${BLOG}/2026/12/post-two.html`], impressions: 1, clicks: 0, ctr: 0, position: 30 },
    ] },
    { kind: 'sitemaps', capturedAt: '2026-12-19T04:10:00.000Z', status: 200, sitemaps: [
      { path: `${BLOG}/sitemap.xml`, lastSubmitted: '2026-12-12T15:00:00.000Z', lastDownloaded: '2026-12-18T02:00:00.000Z', isPending: false, contents: [{ type: 'web', submitted: '14', indexed: '5' }] },
    ] },
    { kind: 'urlInspection', url: `${BLOG}/2026/12/post-one.html`, capturedAt: '2026-12-19T04:10:00.000Z', status: 200, verdict: 'PASS', coverageState: 'Submitted and indexed', lastCrawlTime: '2026-12-16T08:00:00.000Z' },
    { kind: 'urlInspection', url: `${BLOG}/2026/12/post-two.html`, capturedAt: '2026-12-19T04:10:00.000Z', status: 200, verdict: 'NEUTRAL', coverageState: 'Discovered - currently not indexed', lastCrawlTime: null },
  ];
  return rows.map((r) => JSON.stringify(r)).join('\n') + '\n';
}

function fixturePosts(overrides = {}) {
  return [
    {
      title: 'Post one',
      url: `${BLOG}/2026/12/post-one.html`,
      published: '2026-12-12T07:10:33.000-08:00',
      words: 600,
      images: 1,
      imagesWithAlt: 1,
      internalLinksOut: 1,
      internalLinksIn: 0,
      relatedBlockLinks: 2,
      headings: { h2: 2, h3: 1 },
      jsonLdTypes: ['BreadcrumbList'],
      provenance: 'blogsmith (BreadcrumbList marker)',
      seoScore: 78,
      focusKeyword: 'ai news',
      page: { canonicalCount: 1, canonical: `${BLOG}/2026/12/post-one.html`, canonicalIsSelf: true, ogImage: true },
      ...overrides,
    },
  ];
}

// ---------------------------------------------------------------------------
// Status vocabulary

test('a metric without a usable value never renders as 0', () => {
  const cases = [
    [STATUS.NO_SOURCE, '—'],
    [STATUS.NO_DATA, '—'],
    [STATUS.NOT_INSTRUMENTED, '—'],
    [STATUS.NOT_APPLICABLE, '—'],
  ];
  for (const [status, expected] of cases) {
    const rendered = formatMetric(metric('Impressions', 0, status, 'test', 'nothing read'));
    assert.ok(rendered.includes(expected), `${status} should render an em dash, got: ${rendered}`);
    assert.ok(!/Impressions: 0\b/.test(rendered), `${status} must not print the value as a measurement`);
  }
});

test('measured zero is allowed to print 0, and says it is a measurement', () => {
  const rendered = formatMetric(metric('Impressions', 0, STATUS.MEASURED_ZERO, 'Search Console'));
  assert.match(rendered, /Impressions: 0 \(measured zero/);
});

test('a provisional value is marked with a tilde', () => {
  const rendered = formatMetric(metric('Impressions', 3, STATUS.PARTIAL, 'Search Console', 'dataState=all'));
  assert.match(rendered, /~3/);
  assert.match(rendered, /partial \(fresh\)/);
});

test('an unknown status is rejected instead of silently rendering', () => {
  assert.throws(() => metric('x', 1, 'roughly right'), /unknown status/);
});

test('a rate with a zero denominator is not a percentage', () => {
  const r = rate(0, 0);
  assert.strictEqual(r.value, null);
  assert.strictEqual(r.status, STATUS.NOT_APPLICABLE);
});

// ---------------------------------------------------------------------------
// Body metrics

test('body metrics exclude the injected related block and the JSON-LD scaffolding', () => {
  const m = assemble.bodyMetrics(articleBody, `${BLOG}/2026/12/post-one.html`, 'blogsmithai.blogspot.com');
  assert.strictEqual(m.images, 1, 'the related block has no images');
  assert.strictEqual(m.imagesWithAlt, 1);
  assert.strictEqual(m.internalLinksOut, 1, 'the link inside the related block is not an article link');
  assert.strictEqual(m.relatedBlockLinks, 2);
  assert.ok(m.words > 590 && m.words < 620, `word count should be the article, got ${m.words}`);
  assert.deepStrictEqual(m.headings, { h2: 2, h3: 1 });
  assert.deepStrictEqual(m.jsonLdTypes, ['BreadcrumbList']);
});

test('an image without alt text is counted as such', () => {
  const m = assemble.bodyMetrics(plainBody, `${BLOG}/2026/12/x.html`, 'blogsmithai.blogspot.com');
  assert.strictEqual(m.images, 1);
  assert.strictEqual(m.imagesWithAlt, 0);
});

test('provenance recognises both markers the app has injected, and refuses to guess', () => {
  const current = assemble.bodyMetrics(articleBody, `${BLOG}/2026/12/post-one.html`, 'blogsmithai.blogspot.com');
  assert.strictEqual(current.provenance, 'blogsmith (BreadcrumbList marker)');
  const legacy = assemble.bodyMetrics(legacyBody, `${BLOG}/2026/12/old.html`, 'blogsmithai.blogspot.com');
  assert.strictEqual(legacy.provenance, 'blogsmith (Article + canonical marker)');
  const none = assemble.bodyMetrics(plainBody, `${BLOG}/2026/12/plain.html`, 'blogsmithai.blogspot.com');
  assert.strictEqual(none.provenance, 'unknown');
});

test('the legacy marker is not mistaken for the current one', () => {
  // A body with the old Article block has no BreadcrumbList; both must not report the
  // same thing, or the report cannot say when the marker changed.
  const legacy = assemble.bodyMetrics(legacyBody, `${BLOG}/2026/12/old.html`, 'blogsmithai.blogspot.com');
  assert.notStrictEqual(legacy.provenance, 'blogsmith (BreadcrumbList marker)');
});

// ---------------------------------------------------------------------------
// Dates and the window

test('publish times are bucketed by IST day, not UTC or Pacific', () => {
  // 2026-12-12T07:10:33-08:00 is 20:40 IST on 12 December.
  assert.strictEqual(assemble.istDay('2026-12-12T07:10:33.000-08:00'), '2026-12-12');
  // 2026-12-13T00:52:00-08:00 is 14:22 IST on 13 December.
  assert.strictEqual(assemble.istDay('2026-12-13T00:52:00.000-08:00'), '2026-12-13');
  // 2026-12-13T20:42:49-08:00 is 10:12 IST on 14 December.
  assert.strictEqual(assemble.istDay('2026-12-13T20:42:49.000-08:00'), '2026-12-14');
});

test('the window filter uses IST days and includes both ends', () => {
  assert.strictEqual(assemble.inWindow('2026-12-12T07:10:33.000-08:00', '2026-12-12', '2026-12-18'), true);
  assert.strictEqual(assemble.inWindow('2026-12-18T23:59:00.000+05:30', '2026-12-12', '2026-12-18'), true);
  assert.strictEqual(assemble.inWindow('2026-12-19T00:30:00.000+05:30', '2026-12-12', '2026-12-18'), false);
});

test('cadence counts AI posts per IST day against the plan, and other lanes separately', () => {
  const posts = [
    { published: '2026-12-12T07:10:33.000-08:00', labels: ['AI'] },
    { published: '2026-12-12T07:13:23.000-08:00', labels: ['AI'] },
    { published: '2026-12-13T00:52:00.000-08:00', labels: ['AI'] },
    { published: '2026-12-13T02:00:00.000-08:00', labels: ['Health'] },
  ];
  const rows = assemble.cadence(posts, '2026-12-12', '2026-12-13');
  // The 13th had two posts, but one was the health one-off: one AI post, one slot short.
  assert.deepStrictEqual(rows.map((r) => [r.day, r.posts, r.other, r.met]), [['2026-12-12', 2, 0, true], ['2026-12-13', 1, 1, false]]);
});

// ---------------------------------------------------------------------------
// Coverage and changes

test('coverage states are counted verbatim, never merged into "indexed"', () => {
  const rollup = assemble.rollupCoverage([
    { coverageState: 'Submitted and indexed' },
    { coverageState: 'Discovered - currently not indexed' },
    { coverageState: 'Discovered - currently not indexed' },
    { coverageState: null },
  ]);
  assert.deepStrictEqual(rollup.map((r) => [r.state, r.count]), [
    ['Discovered - currently not indexed', 2],
    ['Submitted and indexed', 1],
    ['unknown to Google (no coverage state returned)', 1],
  ]);
});

test('platform changes are grouped by IST day inside the window only', () => {
  const log = [
    'aaa1111|2026-12-12 22:28:11 +0530|scripts: daily snapshot',
    'bbb2222|2026-12-13 22:29:05 +0530|breadcrumb after the post exists',
    'ccc3333|2026-12-13 23:30:00 +0530|late commit on the 13th',
    'ddd4444|2026-12-20 01:00:00 +0530|after the window',
  ].join('\n');
  const days = assemble.changesByDay(log, '2026-12-12', '2026-12-18');
  assert.deepStrictEqual(days.map((d) => [d.day, d.commits.length]), [['2026-12-12', 1], ['2026-12-13', 2]]);
});

// ---------------------------------------------------------------------------
// The rubric picks the verdict, not the writer

const allPass = [
  { id: 'S1', name: 'Pipeline', pass: true, evidence: '' },
  { id: 'S2', name: 'Discovery', pass: true, evidence: '' },
  { id: 'S3', name: 'Indexation', pass: true, evidence: '' },
  { id: 'S4', name: 'Search visibility', pass: null, evidence: '' },
  { id: 'S5', name: 'Audience', pass: null, evidence: '' },
  { id: 'S6', name: 'Quality floor', pass: true, evidence: '' },
];

test('a clean week with an indexation gap is mixed, not a success', () => {
  const signals = allPass.map((s) => (s.id === 'S3' ? { ...s, pass: false } : s));
  const v = assemble.pickVerdict(signals, { postsLive: 14, postsPlanned: 14, indexed: 0, knownToGoogle: 14, finalThrough: '2026-12-16' });
  assert.strictEqual(v.code, 'MEASURABLE_MIXED');
  assert.match(v.sentence, /S3 fail/);
});

test('a pipeline that did not run leads with that, whatever else the data says', () => {
  const signals = allPass.map((s) => (s.id === 'S1' ? { ...s, pass: false } : s));
  const v = assemble.pickVerdict(signals, { postsLive: 9, postsPlanned: 14, indexed: 3, knownToGoogle: 9, finalThrough: '2026-12-16' });
  assert.strictEqual(v.code, 'PIPELINE_FAILED');
  assert.match(v.sentence, /9 of 14/);
});

test('an unjudgeable signal yields the honest not-yet verdict', () => {
  const signals = allPass.map((s) => (s.id === 'S3' ? { ...s, pass: null } : s));
  const v = assemble.pickVerdict(signals, { postsLive: 14, postsPlanned: 14, indexed: 0, knownToGoogle: 14, finalThrough: '2026-12-16' });
  assert.strictEqual(v.code, 'NOT_YET_MEASURABLE');
  assert.match(v.sentence, /not yet measurable/);
  assert.doesNotMatch(v.sentence, /December 2026/, 'the verdict never promises a date for Google reporting');
});

test('everything passing with impressions is measurable', () => {
  const signals = allPass.map((s) => (s.id === 'S4' ? { ...s, pass: true } : s));
  const v = assemble.pickVerdict(signals, { postsLive: 14, postsPlanned: 14, indexed: 6, knownToGoogle: 14, finalThrough: '2026-12-16' });
  assert.strictEqual(v.code, 'MEASURABLE');
  assert.match(v.sentence, /indexed 6/);
});

// ---------------------------------------------------------------------------
// Broken checks: an unverified page is not a defect

test('a page that could not be fetched is not reported as missing og:image', () => {
  const posts = [
    { ...fixturePosts()[0] },
    { ...fixturePosts()[0], url: `${BLOG}/2026/12/post-nine.html`, page: { unverified: 'HTTP 429 (rate limited by Blogger)' } },
  ];
  const checks = assemble.brokenChecks({ posts, pages: [], sitemap: { urls: [], missingFromSitemap: [], pagesSitemap: { urls: [] } }, coverage: {}, ledger: { available: false }, tests: null });
  const og = checks.find((c) => c.item === 'og:image on every post page');
  assert.strictEqual(og.ok, true, 'the verified page has an og:image and the other page was never checked');
  assert.match(og.evidence, /1 page\(s\) not checked/);
});

test('an empty ledger is reported as not recording, and an absent one as unchecked', () => {
  const base = { posts: fixturePosts(), pages: [], sitemap: { urls: [], missingFromSitemap: [], pagesSitemap: { urls: [] } }, coverage: {}, tests: null };
  const empty = assemble.brokenChecks({ ...base, ledger: { available: true, rows: [] } });
  const row = empty.find((c) => c.item === 'The publish ledger is recording publishes');
  assert.strictEqual(row.ok, false);
  assert.strictEqual(row.status, STATUS.MEASURED);

  const absent = assemble.brokenChecks({ ...base, ledger: { available: false, rows: [] } });
  const row2 = absent.find((c) => c.item === 'The publish ledger is recording publishes');
  assert.strictEqual(row2.status, STATUS.NO_SOURCE);
});

// ---------------------------------------------------------------------------
// The rendered document

function modelFrom(overrides = {}) {
  return assemble.buildModel({
    generatedAt: '2026-12-19T04:30:00.000Z',
    window: { since: '2026-12-12', until: '2026-12-18', effectiveUntil: '2026-12-18', complete: true },
    mode: 'report',
    blog: { url: BLOG, name: 'AI Pulse' },
    posts: fixturePosts(),
    pages: [],
    sitemap: { urls: [`${BLOG}/2026/12/post-one.html`], missingFromSitemap: [], pagesSitemap: { urls: [`${BLOG}/p/all-posts.html`] }, rows: null, note: 'not read' },
    pageviews: { available: false, note: 'no token', metrics: [] },
    search: { available: false, note: 'no snapshot file and no Search Console token in this environment', daily: [], headline: [], extra: [] },
    coverage: { rows: [], rollup: [], indexed: null, known: null, total: 1, inspected: 0, knownRatio: 0, note: 'none' },
    ledger: { available: false, rows: [], failed: 0, metrics: [], note: 'none' },
    changes: [],
    tests: null,
    seo: { mean: 78, min: 78, max: 78, scored: 1, note: '' },
    sources: [{ id: 'blog-feed', kind: 'public HTTP', available: true, detail: '1 post' }],
    commit: { sha: 'abc1234', date: '2026-12-18T10:00:00.000Z', subject: 'test' },
    ...overrides,
  });
}

test('the document says "no source" where a source is missing, and never fabricates a zero', () => {
  const md = render.renderMarkdown(modelFrom());
  assert.match(md, /Impressions and clicks therefore show as `no source`, not as 0/);
  assert.ok(!/Impressions, whole window: 0/.test(md), 'must not print a zero for unread impressions');
  assert.match(md, /## 1\. The verdict/);
  assert.match(md, /## 8\. What is still broken/);
  assert.match(md, /## 11\. Method and limits/);
});

test('a complete week with a failing quality floor does not read as a success', () => {
  const md = render.renderMarkdown(modelFrom({ seo: { mean: 41, min: 41, max: 41, scored: 1, note: '' } }));
  assert.match(md, /MEASURABLE_MIXED|PIPELINE_FAILED|NOT_YET_MEASURABLE/);
  assert.ok(!/MEASURABLE\./.test(md.split('## 2.')[0]), 'a failing S6 must not produce the MEASURABLE verdict');
});

test('the CSV carries one row per post with the columns the spec asks for', () => {
  const csv = render.renderCsv(modelFrom());
  const lines = csv.trim().split('\n');
  assert.strictEqual(lines.length, 2);
  const head = lines[0].split(',');
  for (const col of ['published_ist', 'title', 'url', 'words', 'images', 'images_with_alt', 'internal_links_out', 'internal_links_in', 'seo_score_rescored', 'focus_keyword', 'published_via_blogsmith']) {
    assert.ok(head.includes(col), `missing column ${col}`);
  }
});

test('a snapshot with finalised and provisional days labels only the provisional ones', () => {
  // The same derivation the script uses: dates in dataState=all but not in final.
  const rows = snapshotLines().trim().split('\n').map((l) => JSON.parse(l));
  const all = rows.find((r) => r.kind === 'searchAnalytics' && r.dataState === 'all').rows;
  const final = rows.find((r) => r.kind === 'searchAnalytics' && r.dataState === 'final').rows;
  const finalDates = new Set(final.map((r) => r.keys[0]));
  const provisional = [...new Set(all.map((r) => r.keys[0]))].filter((d) => !finalDates.has(d));
  assert.deepStrictEqual(provisional, ['2026-12-18']);
  const impressions = all.reduce((a, r) => a + r.impressions, 0);
  assert.strictEqual(impressions, 7);
});

// ---------------------------------------------------------------------------
// S4 is a floor, not a pulse: one provisional impression is not search visibility

const S4_BASE = {
  posts: [{ url: 'https://x/1', provenance: 'blogsmith', published: '2026-12-13T09:30:00+05:30' }],
  plannedPerDay: 2,
  days: 7,
  daysObserved: 1,
  windowComplete: false,
  sitemap: { fetchedByGoogle: true, lastDownloaded: '14 Dec 2026' },
  coverage: { indexed: 1, known: 1, total: 1, knownRatio: 1 },
  seoMean: 72,
  seoNote: '',
  internalLinksMin: 3,
  imagesWithAltAll: true,
};
const s4Of = (signals) => signals.find((s) => s.id === 'S4');

test('one provisional impression does not pass S4', () => {
  const search = {
    daily: [{ date: '2026-12-14', impressions: 1, clicks: 0, status: 'partial (fresh)' }],
    dailyTotals: { impressions: { label: 'Impressions', value: 1, status: 'measured' }, clicks: { label: 'Clicks', value: 0, status: 'measured' } },
  };
  const s4 = s4Of(assemble.signalsFrom({ ...S4_BASE, impressions: search.dailyTotals.impressions, search }));
  assert.strictEqual(s4.pass, null, 'not measurable, and certainly not a pass');
  assert.match(s4.evidence, /0 of 7 finalised/);
  assert.match(s4.evidence, /provisional data is not a visibility reading/);
});

test('a finalised week under the floor stays not measurable, and says which clause failed', () => {
  const week = Array.from({ length: 7 }, (_, i) => ({ date: `2026-12-1${i + 2}`, impressions: 3, clicks: 0, status: 'measured' }));
  const search = {
    daily: week,
    dailyTotals: { impressions: { label: 'Impressions', value: 21, status: 'measured' }, clicks: { label: 'Clicks', value: 0, status: 'measured' } },
  };
  const s4 = s4Of(assemble.signalsFrom({ ...S4_BASE, impressions: search.dailyTotals.impressions, search }));
  assert.strictEqual(s4.pass, null);
  assert.match(s4.evidence, /under the visibility floor/);
  assert.match(s4.evidence, /100 impressions and 1 click/);
});

test('a finalised week above the floor passes S4', () => {
  const week = Array.from({ length: 7 }, (_, i) => ({ date: `2026-12-1${i + 2}`, impressions: 60, clicks: 4, status: 'measured' }));
  const search = {
    daily: week,
    dailyTotals: { impressions: { label: 'Impressions', value: 420, status: 'measured' }, clicks: { label: 'Clicks', value: 28, status: 'measured' } },
  };
  const s4 = s4Of(assemble.signalsFrom({ ...S4_BASE, impressions: search.dailyTotals.impressions, search }));
  assert.strictEqual(s4.pass, true);
  assert.match(s4.evidence, /above the visibility floor/);
});

test('seven finalised days with zero impressions is a measured negative, not a gap', () => {
  const week = Array.from({ length: 7 }, (_, i) => ({ date: `2026-12-1${i + 2}`, impressions: 0, clicks: 0, status: 'measured' }));
  const search = {
    daily: week,
    dailyTotals: { impressions: { label: 'Impressions', value: 0, status: 'measured' }, clicks: { label: 'Clicks', value: 0, status: 'measured' } },
  };
  const signals = assemble.signalsFrom({ ...S4_BASE, impressions: search.dailyTotals.impressions, search });
  const s4 = s4Of(signals);
  assert.strictEqual(s4.pass, false, 'zero over a full finalised week is data');
  assert.match(s4.evidence, /nobody found the blog/);
  assert.match(s4.evidence, /lag two to three days/);
  const v = assemble.pickVerdict(signals.map((s) => (['S1', 'S5', 'S6'].includes(s.id) ? { ...s, pass: true } : s)), { postsLive: 8, postsPlanned: 8, indexed: 7, knownToGoogle: 8, finalThrough: '2026-12-18' });
  assert.strictEqual(v.code, 'MEASURABLE_NO_VISIBILITY');
  assert.match(v.sentence, /nobody found the blog/);
  assert.match(v.sentence, /not a missing number/);
  // Every number in the sentence comes from the data, never from the template: a
  // report about 8 posts must not print a 14 borrowed from a fixture.
  assert.match(v.sentence, /8 posts went out on schedule/);
  assert.match(v.sentence, /indexed 7 of them/);
  assert.doesNotMatch(v.sentence, /\b14\b/, 'no borrowed post count');
  assert.doesNotMatch(v.sentence, /\b12\b/, 'no borrowed index count');
});

// The week is AI-news posts plus one-offs in other lanes. The report counts them
// separately so it never calls a health story an AI-news post.
test('posts are counted by their lane label, not by the blog habit', () => {
  const posts = [
    { title: 'An AI story', url: 'https://b/1', labels: ['AI'], published: '2026-12-13T09:30:00+05:30', content: '<p>x</p>' },
    { title: 'Nipah in Telangana', url: 'https://b/2', labels: ['Health'], published: '2026-12-13T19:30:00+05:30', content: '<p>y</p>' },
    { title: 'Another AI story', url: 'https://b/3', labels: ['ai'], published: '2026-12-14T09:30:00+05:30', content: '<p>z</p>' },
  ];
  const model = assemble.buildModel({
    generatedAt: '2026-12-15T00:00:00+05:30',
    window: { since: '2026-12-12', until: '2026-12-18', effectiveUntil: '2026-12-15', complete: false },
    mode: 'dry-run',
    blog: { name: 'AI Pulse', url: 'https://blogsmithai.blogspot.com' },
    posts, pages: [], sitemap: null, pageviews: null, search: null,
    coverage: { indexed: null, known: 0, total: 0, knownRatio: 0 },
    ledger: null, changes: [], tests: null, seo: null, sources: [], commit: null,
  });
  assert.equal(model.lanes.aiCount, 2, 'both AI-labelled posts, case-insensitively');
  assert.equal(model.lanes.otherCount, 1);
  assert.equal(model.lanes.other[0].lane, 'health');
  assert.equal(model.lanes.other[0].title, 'Nipah in Telangana');
});

// A mid-week count is not a shortfall against an end-of-week target.
test('the plan is described against what is due to date while the week is open', () => {
  const midWeek = assemble.pickVerdict(
    [
      { id: 'S1', name: 'Pipeline', pass: true, evidence: '' },
      { id: 'S2', name: 'Discovery', pass: true, evidence: '' },
      { id: 'S3', name: 'Indexation', pass: true, evidence: '' },
      { id: 'S4', name: 'Search visibility', pass: null, evidence: 'too early' },
      { id: 'S5', name: 'Audience', pass: null, evidence: '' },
      { id: 'S6', name: 'Quality floor', pass: false, evidence: 'mean 64' },
    ],
    { postsLive: 8, postsPlanned: 14, postsPlannedToDate: 8, daysObserved: 4, daysTotal: 7, windowComplete: false, indexed: 7, knownToGoogle: 8 },
  );
  assert.match(midWeek.sentence, /8 AI posts so far against the 8 due by day 4 of 7, with 3 days still to run/);
  assert.doesNotMatch(midWeek.sentence, /of 14/);

  const closed = assemble.pickVerdict(
    [
      { id: 'S1', name: 'Pipeline', pass: true, evidence: '' },
      { id: 'S2', name: 'Discovery', pass: true, evidence: '' },
      { id: 'S3', name: 'Indexation', pass: true, evidence: '' },
      { id: 'S4', name: 'Search visibility', pass: null, evidence: 'too small' },
      { id: 'S5', name: 'Audience', pass: null, evidence: '' },
      { id: 'S6', name: 'Quality floor', pass: false, evidence: 'mean 64' },
    ],
    { postsLive: 12, postsPlanned: 14, postsPlannedToDate: 14, daysObserved: 7, daysTotal: 7, windowComplete: true, indexed: 10, knownToGoogle: 12 },
  );
  assert.match(closed.sentence, /12 of 14 planned AI posts/, 'a closed week is measured against the full target');
});
