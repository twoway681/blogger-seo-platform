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
