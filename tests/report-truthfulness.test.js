'use strict';
// The report must not argue with itself. Three ways it did on 15 December, pinned here:
//
// 1. the verdict said this build "could not read Search Console at all" while section 4
//    quoted numbers from a capture;
// 2. the sitemap row said 0 indexed while the per-URL roll-up said 2, with no word about
//    which number to trust;
// 3. every post showed no focus keyword because the build had no ledger, even though the
//    app's own publish records held both the keyword and the score at publish time.

const test = require('node:test');
const assert = require('node:assert');
const assemble = require('../server/report/assemble.js');
const render = require('../server/report/render.js');

const BLOG = 'https://blogsmithai.blogspot.com';

const SIGNALS_OK = [
  { id: 'S1', name: 'Pipeline', pass: true, evidence: '' },
  { id: 'S2', name: 'Discovery', pass: null, evidence: '' },
  { id: 'S3', name: 'Indexation', pass: null, evidence: '' },
  { id: 'S4', name: 'Search visibility', pass: null, evidence: '' },
  { id: 'S5', name: 'Audience', pass: null, evidence: '' },
  { id: 'S6', name: 'Quality floor', pass: null, evidence: '' },
];

const FACTS = {
  postsLive: 6, postsPlanned: 14, postsPlannedToDate: 6, daysObserved: 3, daysTotal: 7,
  windowComplete: false, indexed: 2, knownToGoogle: 5, finalThrough: null, failures: 1,
};

test('a snapshot is named as a snapshot, and never as "could not read Search Console"', () => {
  const snap = assemble.pickVerdict(SIGNALS_OK, {
    ...FACTS,
    searchSource: 'snapshot',
    searchCapturedAt: '2026-12-14T21:44:00+05:30',
    searchWindow: ['2026-12-11', '2026-12-13'],
  });
  assert.doesNotMatch(snap.sentence, /could not read Search Console at all/);
  assert.match(snap.sentence, /a capture taken 14 Dec 2026 21:44 IST/);
  assert.match(snap.sentence, /not the live API/);
  assert.match(snap.sentence, /2026-12-11 to 2026-12-13/);
  // The failure count is a counted fact, not a slogan.
  assert.match(snap.sentence, /1 recorded publish failure/);

  const api = assemble.pickVerdict(SIGNALS_OK, { ...FACTS, searchSource: 'api', finalThrough: '2026-12-16' });
  assert.match(api.sentence, /the live Search Console API's final data ends 2026-12-16/);
  assert.doesNotMatch(api.sentence, /could not read Search Console at all/);

  const none = assemble.pickVerdict(SIGNALS_OK, { ...FACTS, searchSource: null });
  assert.match(none.sentence, /could not read Search Console at all/, 'only said when it is true');
});

test('an unknown failure count is never called "zero recorded failures"', () => {
  const v = assemble.pickVerdict(SIGNALS_OK, { ...FACTS, failures: null, searchSource: 'api', finalThrough: '2026-12-16' });
  assert.doesNotMatch(v.sentence, /zero recorded failures/);
  assert.match(v.sentence, /the failure count needs a publish-record source/);
  assert.strictEqual(assemble.failurePhrase({ failures: 0 }), 'zero recorded failures');
});

function model(overrides = {}) {
  const post = {
    title: 'An AI story', url: `${BLOG}/2026/12/one.html`, labels: ['AI'],
    published: '2026-12-14T10:12:00+05:30', content: '<p>x</p>', words: 900,
    images: 1, imagesWithAlt: 1, internalLinksOut: 0, internalLinksIn: 0,
    headings: { h2: 4, h3: 1 }, provenance: 'blogsmith (BreadcrumbList marker)',
    seoScore: 71, focusKeyword: 'OpenAI pricing', seoScoreAtPublish: 76,
    page: { httpStatus: 200, canonicalCount: 1, canonicalIsSelf: true, ogImage: true },
  };
  return assemble.buildModel({
    generatedAt: '2026-12-15T20:30:00+05:30',
    window: { since: '2026-12-13', until: '2026-12-19', effectiveUntil: '2026-12-15', complete: false, launchSince: '2026-12-12' },
    mode: 'dry-run',
    blog: { url: BLOG, name: 'AI Pulse' },
    posts: [post],
    launch: [],
    publishes: { available: true, total: 2, published: 1, failed: 1, rows: [{ seo_score: 76, status: 'published' }], note: '2 records' },
    pages: [],
    sitemap: {
      rows: [{ path: `${BLOG}/sitemap.xml`, submitted: 6, indexed: 0, lastDownloaded: '2026-12-14T00:02:25.601Z', isPending: false }],
      urls: [], pagesSitemap: { urls: [] }, missingFromSitemap: [], fetchedByGoogle: true, lastDownloaded: '14 Dec 2026 05:32 IST',
    },
    pageviews: { available: false, note: "no token", metrics: [] },
    search: {
      available: true, source: 'snapshot', capturedAt: '2026-12-14T21:44:00+05:30', window: ['2026-12-11', '2026-12-13'],
      daily: [], finalThrough: null,
      dailyTotals: {
        impressions: { label: 'Impressions, 2026-12-11 to 2026-12-13', value: 0, status: 'measured zero', source: 'snapshot' },
        clicks: { label: 'Clicks, 2026-12-11 to 2026-12-13', value: 0, status: 'measured zero', source: 'snapshot' },
      },
      coverageLine: 'from the snapshot',
      headline: [],
    },
    coverage: {
      rows: [{
        url: `${BLOG}/2026/12/one.html`, coverageState: 'Redirect error', verdict: 'NEUTRAL',
        lastCrawlTime: '2026-12-14T14:39:47Z', liveStatus: 'HTTP 200', capturedAt: '2026-12-14T21:44:00+05:30',
      }],
      rollup: [{ state: 'Redirect error', count: 1 }], indexed: 1, known: 1, total: 1, inspected: 1, knownRatio: 1,
      coverageLine: 'URL Inspection read 14 Dec 2026 21:44 IST; 1 post URL(s).',
    },
    ledger: { available: false, rows: [], failed: 0, metrics: [], note: "none" }, changes: [], tests: null, seo: { mean: 71, min: 71, max: 71, scored: 1, note: '' },
    sources: [], commit: { sha: 'abc1234', date: '2026-12-15T10:00:00.000Z', subject: 'test' },
    ...overrides,
  });
}

test('the document reconciles the sitemap count with the per-URL inspection instead of printing both', () => {
  const md = render.renderMarkdown(model());
  assert.match(md, /The two index numbers do not come from the same place/);
  assert.match(md, /Where they disagree, the inspection wins/);
});

test('every coverage state gets an interpretation, and a redirect error says what to compare', () => {
  const md = render.renderMarkdown(model());
  assert.match(md, /\| What it means \|/);
  assert.match(md, /the crawl followed a redirect it could not resolve at that moment; compare with what the URL serves now/);
  assert.match(md, /\| Serves now \|/);
  assert.match(md, /HTTP 200/);
  assert.strictEqual(assemble.coverageNote('Discovered - currently not indexed'), 'Google knows the URL and has not fetched it yet; on a week-old site that is a queue, not a verdict');
  assert.match(assemble.coverageNote('Some new state'), /not interpreted/);
});

test('score at publish and the re-score are shown as two different measurements', () => {
  const md = render.renderMarkdown(model());
  assert.match(md, /\| Score at publish \| Re-scored now \|/);
  assert.match(md, /They are different measurements and are never averaged together/);
  assert.match(md, /1 recorded publish failure across 2 attempts/);
});

test('a capture shorter than the plan window is not labelled "whole window"', () => {
  const md = render.renderMarkdown(model());
  assert.match(md, /Impressions, 2026-12-11 to 2026-12-13: 0 \(measured zero\)/);
  assert.doesNotMatch(md, /Impressions, whole window/);
  assert.match(md, /This run read a capture taken 14 Dec 2026 21:44 IST covering 2026-12-11 to 2026-12-13, not the live API/);
});
