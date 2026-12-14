'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { buildBreadcrumbSchema, absoluteUrl } = require('../server/seo/schema');
const { composePostPayload } = require('../server/seo/compose');
const { auditPage } = require('../scripts/schema-audit');

const POST_URL = 'https://blogsmithai.blogspot.com/2026/12/a-post.html';

test('breadcrumb home is always an absolute URL, even when the blog row is missing', () => {
  const missing = buildBreadcrumbSchema({ blogName: '', blogUrl: '', title: 'A post', canonicalUrl: POST_URL });
  assert.equal(missing.itemListElement[0].item, 'https://blogsmithai.blogspot.com/');
  assert.equal(missing.itemListElement[0].name, 'Home');
  assert.equal(missing.itemListElement[1].item, POST_URL);

  const relative = buildBreadcrumbSchema({ blogName: 'AI Pulse', blogUrl: '/', title: 'A post', canonicalUrl: POST_URL });
  assert.equal(relative.itemListElement[0].item, 'https://blogsmithai.blogspot.com/');
  assert.equal(relative.itemListElement[0].name, 'AI Pulse');

  const noSlash = buildBreadcrumbSchema({ blogName: 'AI Pulse', blogUrl: 'https://blogsmithai.blogspot.com', title: 'A post', canonicalUrl: POST_URL });
  assert.equal(noSlash.itemListElement[0].item, 'https://blogsmithai.blogspot.com/');
});

test('breadcrumb is not emitted without an absolute page URL', () => {
  assert.equal(buildBreadcrumbSchema({ title: 't', canonicalUrl: '' }), null);
  assert.equal(buildBreadcrumbSchema({ title: 't', canonicalUrl: '/' }), null);
  assert.equal(buildBreadcrumbSchema({ title: 't', canonicalUrl: 'javascript:alert(1)' }), null);
  assert.equal(absoluteUrl('/'), null);
  assert.equal(absoluteUrl('/', POST_URL), 'https://blogsmithai.blogspot.com/');
});

test('composed payload carries an absolute breadcrumb when the blog URL is relative', () => {
  const { payload, schema } = composePostPayload({
    blogId: 'b', blogUrl: '/', blogName: '', title: 'Test post', html: '<p>Body.</p>',
    canonicalUrl: POST_URL,
  });
  assert.ok(payload.content.includes('"@type":"BreadcrumbList"'));
  assert.equal(schema.itemListElement[0].item, 'https://blogsmithai.blogspot.com/');
});

function postHtml(overrides = {}) {
  const node = {
    '@context': 'https://schema.org',
    '@type': 'BlogPosting',
    mainEntityOfPage: { '@type': 'WebPage', '@id': POST_URL },
    headline: 'A post',
    description: 'Plain text description.',
    datePublished: '2026-12-13T00:52:00-08:00',
    dateModified: '2026-12-13T09:05:37-08:00',
    image: { '@type': 'ImageObject', url: 'https://cdn.example.com/hero.jpg', width: 1200, height: 630 },
    author: { '@type': 'Person', name: 'Jane Doe', url: 'https://blogsmithai.blogspot.com/p/about.html' },
    publisher: { '@type': 'Organization', name: 'AI Pulse' },
    ...overrides,
  };
  const crumb = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'AI Pulse', item: 'https://blogsmithai.blogspot.com/' },
      { '@type': 'ListItem', position: 2, name: 'A post', item: POST_URL },
    ],
  };
  return `<html><head><link href='${POST_URL}' rel='canonical'/></head><body>
    <script type='application/ld+json'>${JSON.stringify(node)}</script>
    <script type="application/ld+json">${JSON.stringify(crumb)}</script>
  </body></html>`;
}

test('audit passes a clean post page', () => {
  const r = auditPage({ url: POST_URL, html: postHtml() });
  assert.deepEqual(r.issues.filter((i) => i.severity === 'error'), []);
  assert.equal(r.errors, 0);
});

test('audit flags the defects the live blog shipped', () => {
  const relativeCrumb = auditPage({
    url: POST_URL,
    html: postHtml().replace('"item":"https://blogsmithai.blogspot.com/"', '"item":"/"'),
  });
  assert.ok(relativeCrumb.issues.some((i) => i.code === 'crumb-relative'), 'relative breadcrumb item is reported');

  const staticPage = auditPage({ url: 'https://blogsmithai.blogspot.com/p/about.html', html: postHtml() });
  assert.ok(staticPage.issues.some((i) => i.code === 'article-on-static-page'), 'BlogPosting on /p/ page is reported');

  const bloggerPublisher = auditPage({ url: POST_URL, html: postHtml({ publisher: { '@type': 'Organization', name: 'Blogger' } }) });
  assert.ok(bloggerPublisher.issues.some((i) => i.code === 'publisher-blogger'), 'publisher Blogger is reported');

  const entity = auditPage({ url: POST_URL, html: postHtml({ description: 'California&#39;s order' }) });
  assert.ok(entity.issues.some((i) => i.code === 'html-entity'), 'HTML entity in a text field is reported');

  const mismatched = auditPage({ url: POST_URL, html: postHtml({ mainEntityOfPage: { '@type': 'WebPage', '@id': 'https://blogsmithai.blogspot.com/' } }) });
  assert.ok(mismatched.issues.some((i) => i.code === 'main-entity'), 'mainEntityOfPage pointing elsewhere is reported');
});

test('audit reports duplicate nodes and treats FAQPage as a warning only', () => {
  const dup = auditPage({ url: POST_URL, html: postHtml().replace('</body>', postHtml().match(/<script type='application\/ld\+json'>[\s\S]*?<\/script>/)[0] + '</body>') });
  assert.ok(dup.issues.some((i) => i.code === 'duplicate'), 'two BlogPosting nodes are reported');

  const faq = `<script type="application/ld+json">${JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: [{ '@type': 'Question', name: 'Q?', acceptedAnswer: { '@type': 'Answer', text: 'A.' } }],
  })}</script>`;
  const withFaq = auditPage({ url: POST_URL, html: postHtml().replace('</body>', faq + '</body>') });
  assert.ok(withFaq.issues.some((i) => i.code === 'faq-retired' && i.severity === 'warning'));
  assert.equal(withFaq.errors, 0, 'FAQPage never counts as an error');
});
