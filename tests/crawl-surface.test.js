'use strict';
// The crawler and feed-reader surface checks. Fixtures are small and hand-written
// so each rule is provable in isolation; the live run is scripts/crawl-audit.js.
const test = require('node:test');
const assert = require('node:assert');

const surface = require('../server/crawl/surface');

const ROBOTS_GOOD = [
  'User-agent: Mediapartners-Google',
  'Disallow:',
  '',
  'User-agent: *',
  'Disallow: /search',
  'Allow: /search?updated-max=',
  'Disallow: /share-widget',
  'Allow: /',
  '',
  'Sitemap: https://b.example/sitemap.xml',
  'Sitemap: https://b.example/sitemap-pages.xml',
].join('\n');

const atomFeed = (entries) => [
  '<?xml version="1.0" encoding="UTF-8"?>',
  '<feed xmlns="http://www.w3.org/2005/Atom" xmlns:openSearch="http://a9.com/-/spec/opensearchrss/1.0/">',
  '<id>tag:blogger.com,1999:blog-1</id>',
  '<title>AI Pulse</title>',
  `<openSearch:totalResults>${entries.length}</openSearch:totalResults>`,
  ...entries,
  '</feed>',
].join('');

const atomEntry = (n, opts) => {
  const o = opts || {};
  const content = o.content != null ? o.content : `<p>${'word '.repeat(120)}</p>`;
  return [
    '<entry>',
    `<id>tag:blogger.com,1999:blog-1.post-${o.id || n}</id>`,
    '<published>2026-12-15T06:37:57.000-08:00</published>',
    `<title>Post ${n}</title>`,
    `<content type="html">${content.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')}</content>`,
    `<link rel="alternate" type="text/html" href="https://b.example/2026/12/post-${n}.html"/>`,
    '<author><name>AI Pulse</name></author>',
    '</entry>',
  ].join('');
};

test('robots: longest matching path wins, so an Allow line can unblock pagination', () => {
  const parsed = surface.parseRobots(ROBOTS_GOOD);
  const blocked = surface.ruleFor(parsed, '/search?q=nipah', 'Googlebot');
  assert.equal(blocked.allowed, false);
  assert.equal(blocked.rule.path, '/search');

  const pager = surface.ruleFor(parsed, '/search?updated-max=2026-12-12T20:41:00-08:00&max-results=7', 'Googlebot');
  assert.equal(pager.allowed, true);
  assert.equal(pager.rule.path, '/search?updated-max=');

  assert.equal(surface.ruleFor(parsed, '/2026/12/post.html', 'Googlebot').allowed, true);
  assert.equal(surface.ruleFor(parsed, '/feeds/posts/default', 'Googlebot').allowed, true);
});

test('robots: an empty Disallow does not block everything', () => {
  const parsed = surface.parseRobots('User-agent: *\nDisallow:\n');
  assert.equal(surface.ruleFor(parsed, '/anything', 'Googlebot').allowed, true);
});

test('robots: wildcard and end anchor match the way Google documents', () => {
  const parsed = surface.parseRobots('User-agent: *\nDisallow: /*?print=1$\n');
  assert.equal(surface.ruleFor(parsed, '/post.html?print=1', 'Googlebot').allowed, false);
  assert.equal(surface.ruleFor(parsed, '/post.html?print=1&x=2', 'Googlebot').allowed, true);
});

test('robots: only the most specific matching group applies', () => {
  const text = ['User-agent: Googlebot', 'Disallow: /private', '', 'User-agent: *', 'Disallow: /'].join('\n');
  const parsed = surface.parseRobots(text);
  assert.equal(surface.ruleFor(parsed, '/private/x', 'Googlebot').allowed, false);
  assert.equal(surface.ruleFor(parsed, '/public', 'Googlebot').allowed, true);
  assert.equal(surface.ruleFor(parsed, '/public', 'bingbot').allowed, false);
});

test('auditRobots: reports the pagination trap and an undeclared pages sitemap', () => {
  const broken = surface.auditRobots('User-agent: *\nDisallow: /search\nSitemap: https://b.example/sitemap.xml\n', {
    requiredSitemaps: ['https://b.example/sitemap.xml', 'https://b.example/sitemap-pages.xml'],
  });
  const byId = Object.fromEntries(broken.findings.map((f) => [f.id, f]));
  assert.equal(byId['robots-allows-pagination'].level, 'error');
  assert.equal(byId['robots-sitemap-sitemap-pages.xml'].level, 'error');
  assert.equal(byId['robots-sitemap-sitemap.xml'].level, 'ok');
  assert.equal(byId['robots-allows-feed'].level, 'ok');

  const fixed = surface.auditRobots(ROBOTS_GOOD, {
    requiredSitemaps: ['https://b.example/sitemap.xml', 'https://b.example/sitemap-pages.xml'],
  });
  assert.equal(fixed.findings.filter((f) => f.level === 'error').length, 0);
});

test('xmlProblems: catches the faults that make a reader reject a feed', () => {
  assert.deepEqual(surface.xmlProblems('<a><b/></a>'), []);
  assert.deepEqual(surface.xmlProblems('<?xml version="1.0"?><a><!-- c --><![CDATA[<x>]]></a>'), []);
  assert.equal(surface.xmlProblems('<a><b></a>').length, 2);
  assert.equal(surface.xmlProblems('<a><b>').length, 1);
  assert.equal(surface.xmlProblems('<a>AT&T</a>').length, 1);
  assert.equal(surface.xmlProblems('<a>&amp;</a>').length, 0);
  assert.equal(surface.xmlProblems('<a/><b/>').length, 1);
  assert.equal(surface.xmlProblems('').length, 1);
});

test('auditFeed: a full-content feed with matching entry count is clean', () => {
  const xml = atomFeed([atomEntry(1), atomEntry(2)]);
  const result = surface.auditFeed(xml, { label: 'atom', expectEntries: 2 });
  assert.equal(result.findings.filter((f) => f.level === 'error').length, 0);
  const byId = Object.fromEntries(result.findings.map((f) => [f.id, f]));
  assert.equal(byId['atom-entry-count'].level, 'ok');
  assert.equal(byId['atom-full-content'].level, 'ok');
  assert.equal(result.summary.entries.length, 2);
  assert.equal(result.summary.totalResults, 2);
});

test('auditFeed: entry-count drift against the sitemap is a warning, not silence', () => {
  const xml = atomFeed([atomEntry(1)]);
  const result = surface.auditFeed(xml, { label: 'atom', expectEntries: 3 });
  const count = result.findings.find((f) => f.id === 'atom-entry-count');
  assert.equal(count.level, 'warn');
  assert.match(count.detail, /sitemap\.xml lists 3/);
});

test('auditFeed: summary-only entries and relative content URLs are reported', () => {
  const short = atomFeed([atomEntry(1, { content: '<p>short</p>' })]);
  const thin = surface.auditFeed(short, { label: 'atom' });
  assert.equal(thin.findings.find((f) => f.id === 'atom-full-content').level, 'warn');

  const withRelative = atomFeed([atomEntry(1, { content: `<p>${'word '.repeat(120)}<img src="/pic.jpg"/></p>` })]);
  const rel = surface.auditFeed(withRelative, { label: 'atom' });
  const finding = rel.findings.find((f) => f.id === 'atom-absolute-urls');
  assert.equal(finding.level, 'error');
  assert.match(finding.detail, /relative URL/);
});

test('auditFeed: an empty feed description is reported, an item description is not the feed\'s', () => {
  const blank = atomFeed([atomEntry(1)]).replace('<title>AI Pulse</title>', '<title>AI Pulse</title><subtitle></subtitle>');
  const result = surface.auditFeed(blank, { label: 'atom' });
  assert.equal(result.findings.find((f) => f.id === 'atom-subtitle').level, 'warn');

  const rss = [
    '<?xml version="1.0"?><rss version="2.0"><channel><title>AI Pulse</title><description></description>',
    `<item><title>One</title><link>https://b.example/1.html</link><description>${'word '.repeat(200)}</description></item>`,
    '</channel></rss>',
  ].join('');
  assert.equal(surface.auditFeed(rss, { label: 'rss' }).summary.subtitle, '');

  const described = rss.replace('<description></description>', '<description>AI news that changes what builders do</description>');
  assert.equal(surface.auditFeed(described, { label: 'rss' }).summary.subtitle, 'AI news that changes what builders do');
});

test('auditFeed: duplicate entries are an error', () => {
  const xml = atomFeed([atomEntry(1, { id: 'same' }), atomEntry(2, { id: 'same' })]);
  const result = surface.auditFeed(xml, { label: 'atom' });
  assert.equal(result.findings.find((f) => f.id === 'atom-unique-entries').level, 'error');
});

test('auditFeed: RSS items are read from item/description', () => {
  const xml = [
    '<?xml version="1.0"?><rss version="2.0"><channel><title>AI Pulse</title>',
    '<item><title>One</title><link>https://b.example/1.html</link><guid>g1</guid>',
    `<description>${'word '.repeat(200)}</description></item>`,
    '</channel></rss>',
  ].join('');
  const result = surface.auditFeed(xml, { label: 'rss', expectEntries: 1 });
  assert.equal(result.summary.kind, 'rss');
  assert.equal(result.summary.entries.length, 1);
  assert.equal(result.findings.find((f) => f.id === 'rss-full-content').level, 'ok');
});

test('auditSitemap: counts, same-origin and per-URL status', () => {
  const xml = [
    '<?xml version="1.0"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    '<url><loc>https://b.example/1.html</loc><lastmod>2026-12-15T00:00:00Z</lastmod></url>',
    '<url><loc>https://other.example/2.html</loc><lastmod>2026-12-15T00:00:00Z</lastmod></url>',
    '</urlset>',
  ].join('');
  const result = surface.auditSitemap(xml, {
    label: 'sitemap',
    base: 'https://b.example',
    statuses: [{ url: 'https://b.example/1.html', status: 200 }, { url: 'https://b.example/3.html', status: 404 }],
  });
  const byId = Object.fromEntries(result.findings.map((f) => [f.id, f]));
  assert.equal(result.summary.urls.length, 2);
  assert.equal(byId['sitemap-same-origin'].level, 'error');
  assert.equal(byId['sitemap-status'].level, 'error');
  assert.match(byId['sitemap-status'].evidence, /404/);
});

test('auditSitemap: a throttled status pass is unverified, not broken', () => {
  const xml = '<urlset><url><loc>https://b.example/1.html</loc><lastmod>x</lastmod></url></urlset>';
  const result = surface.auditSitemap(xml, {
    label: 'sitemap',
    base: 'https://b.example',
    statuses: [{ url: 'https://b.example/1.html', status: undefined, throttled: true }],
  });
  const status = result.findings.find((f) => f.id === 'sitemap-status');
  assert.equal(status.level, 'warn');
  assert.match(status.detail, /could not be checked/);
});

test('icoSizes: reads the directory of a real ICO layout', () => {
  const buf = Buffer.alloc(6 + 16 * 2);
  buf.writeUInt16LE(1, 2);
  buf.writeUInt16LE(2, 4);
  buf[6] = 32; buf[7] = 32; buf.writeUInt16LE(8, 12);
  buf[22] = 16; buf[23] = 16; buf.writeUInt16LE(8, 28);
  assert.deepEqual(surface.icoSizes(buf).map((s) => `${s.width}x${s.height}`), ['32x32', '16x16']);
  assert.deepEqual(surface.icoSizes(Buffer.from('not an icon')), []);
});

test('auditIcons: Google needs a square icon, and recommends larger than 48px', () => {
  const head = '<head><link href="https://b.example/favicon.ico" rel="icon" type="image/x-icon"/></head>';
  const small = surface.auditIcons(head, { icoSizes: [{ width: 32, height: 32 }, { width: 16, height: 16 }] });
  assert.equal(small.findings.find((f) => f.id === 'icons-google-eligible').level, 'warn');
  assert.equal(small.findings.find((f) => f.id === 'icons-apple-touch').level, 'warn');

  const none = surface.auditIcons('<head></head>', { icoSizes: [] });
  assert.equal(none.findings.find((f) => f.id === 'icons-present').level, 'error');

  const fixed = surface.auditIcons(
    '<head><link rel="icon" type="image/png" sizes="192x192" href="https://b.example/icon-192.png"/>'
    + '<link rel="apple-touch-icon" sizes="180x180" href="https://b.example/apple-touch-icon.png"/></head>',
    { icoSizes: [] },
  );
  assert.equal(fixed.findings.filter((f) => f.level === 'error').length, 0);
  assert.equal(fixed.findings.find((f) => f.id === 'icons-google-eligible').level, 'ok');
  assert.equal(fixed.findings.find((f) => f.id === 'icons-apple-touch').level, 'ok');
});

test('auditErrorPage: a soft 200 is an error, a stranded reader is a warning', () => {
  const soft = surface.auditErrorPage(200, '<html><body>Not found</body></html>', { homeUrl: 'https://b.example' });
  assert.equal(soft.findings.find((f) => f.id === 'error-real-404').level, 'error');

  const real = surface.auditErrorPage(404, '<html><body>Sorry, not found</body></html>', { homeUrl: 'https://b.example' });
  assert.equal(real.findings.find((f) => f.id === 'error-real-404').level, 'ok');
  assert.equal(real.findings.find((f) => f.id === 'error-way-back').level, 'warn');

  const friendly = surface.auditErrorPage(404, '<html><body><a href="https://b.example/">Home</a></body></html>', { homeUrl: 'https://b.example' });
  assert.equal(friendly.findings.find((f) => f.id === 'error-way-back').level, 'ok');
});

test('auditPagination: the older link, the newer link, and whether robots allows it', () => {
  const home = '<html><body><a class="blog-pager-older-link" href="https://b.example/search?updated-max=2026-12-12&amp;max-results=7">More posts</a></body></html>';
  const page2 = '<html><body><a class="blog-pager-newer-link" href="https://b.example/">Newer</a></body></html>';
  const blocked = surface.auditPagination({ homeHtml: home, secondHtml: page2, robotsText: 'User-agent: *\nDisallow: /search\n' });
  const byId = Object.fromEntries(blocked.findings.map((f) => [f.id, f]));
  assert.equal(byId['pagination-older-link'].level, 'ok');
  assert.equal(byId['pagination-newer-link'].level, 'ok');
  assert.equal(byId['pagination-crawlable'].level, 'error');
  assert.equal(byId['pagination-head-rel'].level, 'warn');

  const noNewer = surface.auditPagination({ homeHtml: home, secondHtml: '<html><body>nothing</body></html>', robotsText: ROBOTS_GOOD });
  assert.equal(noNewer.findings.find((f) => f.id === 'pagination-newer-link').level, 'warn');
  assert.equal(noNewer.findings.find((f) => f.id === 'pagination-crawlable').level, 'ok');
});

test('auditAutodiscovery: both feed types, absolute', () => {
  const good = surface.auditAutodiscovery(
    '<head><link rel="alternate" type="application/atom+xml" href="https://b.example/feeds/posts/default"/>'
    + '<link rel="alternate" type="application/rss+xml" href="https://b.example/feeds/posts/default?alt=rss"/></head>',
  );
  assert.equal(good.findings.filter((f) => f.level !== 'ok').length, 0);

  const missing = surface.auditAutodiscovery('<head></head>');
  assert.equal(missing.findings.find((f) => f.id === 'autodiscovery-atom').level, 'warn');

  const relative = surface.auditAutodiscovery('<head><link rel="alternate" type="application/atom+xml" href="/feeds/posts/default"/></head>');
  assert.equal(relative.findings.find((f) => f.id === 'autodiscovery-atom').level, 'error');
});

test('auditSurface: rolls every part up into one set of counts', () => {
  const result = surface.auditSurface({
    base: 'https://b.example',
    robots: ROBOTS_GOOD,
    robotsOptions: { requiredSitemaps: ['https://b.example/sitemap.xml', 'https://b.example/sitemap-pages.xml'] },
    feedAtom: atomFeed([atomEntry(1)]),
    feedRss: null,
    sitemap: '<urlset><url><loc>https://b.example/1.html</loc><lastmod>x</lastmod></url></urlset>',
    homeHtml: '<head><link rel="icon" type="image/png" sizes="192x192" href="https://b.example/icon-192.png"/>'
      + '<link rel="apple-touch-icon" sizes="180x180" href="https://b.example/apple-touch-icon.png"/>'
      + '<link rel="alternate" type="application/atom+xml" href="https://b.example/feeds/posts/default"/>'
      + '<link rel="alternate" type="application/rss+xml" href="https://b.example/feeds/posts/default?alt=rss"/></head>'
      + '<body><a class="blog-pager-older-link" href="https://b.example/search?updated-max=1">More</a></body>',
    errorPage: { status: 404, html: '<a href="https://b.example/">Home</a>' },
    icoSizes: [{ width: 192, height: 192 }],
    expectEntries: 1,
  });
  assert.equal(result.counts.error, 0);
  assert.ok(result.counts.ok > 10);
  assert.ok(result.findings.some((f) => f.id === 'atom-entry-count'));
  assert.ok(result.findings.some((f) => f.id === 'icons-google-eligible'));
});

test('an empty robots.txt fetch is unverified, not a failure', () => {
  // The audit reported "robots.txt is empty, so nothing is declared" as an error this
  // morning against a robots.txt that is correct and carries the Allow line and both
  // sitemap lines. An empty body means the fetch did not deliver, not that the file is
  // empty - and an unparsed file also made every rule below pass for the wrong reason.
  const { auditRobots } = require('../server/crawl/surface');
  const r = auditRobots('', { requiredSitemaps: ['https://blog.example/sitemap.xml'] });
  const ids = r.findings.map((f) => f.id);
  assert.ok(ids.includes('robots-present'));
  const present = r.findings.find((f) => f.id === 'robots-present');
  assert.equal(present.level, 'unverified', 'an empty body must not be reported as a failure');
  for (const id of ['robots-allows-site', 'robots-allows-feed', 'robots-allows-pagination']) {
    const f = r.findings.find((x) => x.id === id);
    assert.ok(f, `${id} is missing from the unverified report`);
    assert.equal(f.level, 'unverified', `${id} reported ${f.level} with no robots.txt to read`);
  }
  assert.equal(r.unverified, true);
});
