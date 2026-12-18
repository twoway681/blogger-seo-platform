'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { composePostPayload, sanitizeHtml } = require('../server/seo/compose');

test('payload matches Blogger API v3 shape with breadcrumb JSON-LD and no body canonical', () => {
  const { payload, canonicalUrl, schema } = composePostPayload({
    blogId: 'fake-blog-1', blogUrl: 'https://my-demo-blog.blogspot.com',
    title: 'Test Post', html: '<p>Body text.</p><img src="https://cdn.example.com/a.webp" alt="alt text">',
    metaDescription: 'A meta description.', labels: ['Guides', ' Beginners ', ''],
    authorName: 'Demo Creator', blogName: 'My Demo Blog',
  });
  assert.equal(payload.kind, 'blogger#post');
  assert.equal(payload.blog.id, 'fake-blog-1');
  assert.equal(payload.title, 'Test Post');
  assert.deepEqual(payload.labels, ['Guides', 'Beginners']);
  assert.ok(!payload.content.includes('application/ld+json'), 'no breadcrumb before the post URL exists');
  assert.ok(!payload.content.includes('rel="canonical"'), 'no canonical link in the body');
  assert.equal(schema, null);
  assert.equal(canonicalUrl, 'https://my-demo-blog.blogspot.com');
  const published = composePostPayload({
    blogId: 'fake-blog-1', blogUrl: 'https://my-demo-blog.blogspot.com', title: 'Test Post',
    html: '<p>Body text.</p>', metaDescription: 'd',
    canonicalUrl: 'https://my-demo-blog.blogspot.com/2026/12/test-post.html',
  });
  assert.ok(published.payload.content.includes('"@type":"BreadcrumbList"'), 'breadcrumb once the post URL is known');
  assert.equal(published.schema.itemListElement[1].item, 'https://my-demo-blog.blogspot.com/2026/12/test-post.html');
});

test('draft and schedule modes set Blogger fields', () => {
  const draft = composePostPayload({ blogId: 'b', title: 't', html: '<p>x</p>', isDraft: true }).payload;
  assert.equal(draft.isDraft, true);
  const when = new Date(Date.now() + 86400000).toISOString();
  const sched = composePostPayload({ blogId: 'b', title: 't', html: '<p>x</p>', scheduledAtIso: when }).payload;
  assert.equal(sched.published, when);
  assert.ok(!sched.isDraft);
});

test('sanitizer strips scripts, handlers, js: URLs and demotes H1', () => {
  const dirty = '<h1 onclick="evil()">Title</h1><p onmouseover="x()">ok</p><script>alert(1)</script><a href="javascript:steal()">bad</a><iframe src="x"></iframe>';
  const clean = sanitizeHtml(dirty);
  assert.ok(!/<script/i.test(clean));
  assert.ok(!/on\w+\s*=/i.test(clean));
  assert.ok(!/javascript:/i.test(clean));
  assert.ok(!/<iframe/i.test(clean));
  assert.ok(!/<h1/i.test(clean));
  assert.ok(/<h2/.test(clean), 'h1 demoted to h2');
});

test('images are normalized to lazy + responsive', () => {
  const { finalHtml } = composePostPayload({ blogId: 'b', title: 't', html: '<img src="x.webp" alt="a">' });
  const img = finalHtml.match(/<img[^>]*>/)[0];
  assert.ok(/loading="lazy"/.test(img));
  assert.ok(/decoding="async"/.test(img));
  assert.ok(/max-width:100%/.test(img));
});

// --- the publish date on a live page ---------------------------------------

test('a payload for an existing post carries its publish date back to Blogger', () => {
  const { composePostPayload } = require('../server/seo/compose');
  const when = '2026-12-16T17:03:58.000Z';
  const out = composePostPayload({
    blogId: '1', blogUrl: 'https://example.blogspot.com', title: 'A title', html: '<p>Body.</p>',
    authorName: 'Desk', publishedIso: when,
  });
  assert.equal(out.payload.published, when, 'the original date is sent, so the write cannot re-date the page');
});

test('a payload with no publish date sends none, and a scheduled one wins', () => {
  const { composePostPayload } = require('../server/seo/compose');
  const base = { blogId: '1', blogUrl: 'https://example.blogspot.com', title: 'A title', html: '<p>Body.</p>', authorName: 'Desk' };
  assert.equal(composePostPayload(base).payload.published, undefined, 'a new post is dated by Blogger at insert');
  const sched = composePostPayload({ ...base, publishedIso: '2026-12-16T17:03:58.000Z', scheduledAtIso: '2026-12-20T04:30:00.000Z' });
  assert.equal(sched.payload.published, '2026-12-20T04:30:00.000Z', 'a scheduled post keeps its scheduled time');
});

test('a body whose beacon script was stripped gets the snippet back, not an orphan marker', () => {
  const { composePostPayload } = require('../server/seo/compose');
  // What an update reads back from Blogger: the marker comment survived, the script did not,
  // because sanitizeHtml strips scripts before the payload is built.
  const body = '<p>Body.</p><!--blogsmith:measure--><script>var x=1</script>';
  const out = composePostPayload({
    blogId: '1', blogUrl: 'https://example.blogspot.com', title: 'A title', html: body,
    authorName: 'Desk', measureEndpoint: 'https://app.example/api/measure',
  });
  assert.ok(/api\/measure/.test(out.payload.content), 'the beacon is back in the payload');
  assert.equal((out.payload.content.match(/<script/g) || []).length, 1, 'and only one copy of it');
  assert.ok(out.measured, 'the payload reports itself as instrumented');
});

// The caption is the writer's sentence, and the word that makes it a credit is part of it.
// On 18 December a served page read "NVIDIA, from its Fleet Intelligence technical blog",
// which a reader cannot tell from a description. The label is preserved on the way out; this
// pins that, so a future sanitiser change cannot quietly drop it.
test('a caption keeps the label that makes it a credit', () => {
  const { composePostPayload } = require('../server/seo/compose');
  const html = '<p>Body.</p><figure><img src="https://example.com/a.jpg" alt="A" />'
    + '<figcaption>Image: Team Cherry, from the Steam store page.</figcaption></figure>';
  const out = composePostPayload({ blogId: 'b', blogUrl: 'https://example.blogspot.com', title: 'T', html });
  assert.match(out.payload.content, /Image: Team Cherry, from the Steam store page\./);
});
