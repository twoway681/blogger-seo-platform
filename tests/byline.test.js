'use strict';
// The byline names the publication, links to the author page, and says in plain words that
// the publication is AI-written. It is on every post. The publish path calls withByline;
// these are its rules, kept as a unit because a publish in this suite bumps the fake
// provider's id counter and other files depend on those ids.
const test = require('node:test');
const assert = require('node:assert');
const { withByline, bylineHtml, authorPageUrl } = require('../server/seo/byline');

const MARKER = '<!-- blogsmith:related -->';
const BLOG = 'https://blogsmithai.blogspot.com';
const AUTHOR = 'https://blogsmithai.blogspot.com/p/author.html';

test('the byline names the publication, links the author page, and says it is AI-written', () => {
  assert.equal(
    bylineHtml('AI Pulse', { authorUrl: AUTHOR }),
    `<p class="bs-byline"><em>By <a href="${AUTHOR}" rel="author">AI Pulse</a>, an AI-written publication.</em></p>`,
  );
  assert.equal(
    bylineHtml("Setve's Guides", { authorUrl: 'https://setveguides.blogspot.com/p/author.html' }),
    '<p class="bs-byline"><em>By <a href="https://setveguides.blogspot.com/p/author.html" rel="author">Setve&#39;s Guides</a>, an AI-written publication.</em></p>',
    'escaped, not broken',
  );
});

test('an unknown blog url gives a byline without a link rather than a link to nowhere', () => {
  assert.equal(bylineHtml('AI Pulse'), '<p class="bs-byline"><em>By AI Pulse, an AI-written publication.</em></p>');
  assert.equal(bylineHtml('AI Pulse', { authorUrl: '/p/author.html' }), '<p class="bs-byline"><em>By AI Pulse, an AI-written publication.</em></p>');
});

test('the author page url is built on the blog, with or without a trailing slash', () => {
  assert.equal(authorPageUrl(BLOG), AUTHOR);
  assert.equal(authorPageUrl(`${BLOG}/`), AUTHOR);
  assert.equal(authorPageUrl(''), '');
  assert.equal(authorPageUrl('blogsmithai.blogspot.com'), '', 'a bare host is not a url a reader can follow');
});

test('no publication name means no byline rather than a dash or a person', () => {
  assert.equal(bylineHtml(''), '');
  assert.equal(bylineHtml('   '), '');
  const out = withByline('<p>Body.</p>', '');
  assert.equal(out.added, false);
  assert.equal(out.changed, false);
  assert.equal(out.html, '<p>Body.</p>');
});

test('the byline is added before the Related-reading block, not after it', () => {
  const out = withByline(`<p>Body.</p>\n${MARKER}\n<h2>Related reading</h2>`, 'AI Pulse', { authorUrl: AUTHOR });
  assert.equal(out.added, true);
  assert.ok(out.html.indexOf('rel="author"') < out.html.indexOf(MARKER), 'byline first');
});

test('a body with no related block gets the byline at the end', () => {
  const out = withByline('<p>Body.</p>', 'AI Pulse', { authorUrl: AUTHOR });
  assert.equal(out.html, `<p>Body.</p>\n${bylineHtml('AI Pulse', { authorUrl: AUTHOR })}`);
});

test('a byline that already links the author page is left exactly as it is', () => {
  const body = `<p>Body.</p>\n${bylineHtml('AI Pulse', { authorUrl: AUTHOR })}`;
  const out = withByline(body, 'AI Pulse', { authorUrl: AUTHOR });
  assert.equal(out.added, false);
  assert.equal(out.upgraded, false);
  assert.equal(out.changed, false);
  assert.equal(out.html, body);
  assert.equal((out.html.match(/<em>By /g) || []).length, 1);
});

test('a plain byline from before the author page is linked in place, not duplicated', () => {
  const body = '<p>Body sentence one.</p>\n<p><em>By AI Pulse.</em></p>\n<h2>Related reading</h2>';
  const out = withByline(body, 'AI Pulse', { authorUrl: AUTHOR });
  assert.equal(out.added, false);
  assert.equal(out.upgraded, true);
  assert.equal(out.changed, true);
  assert.equal((out.html.match(/<em>By /g) || []).length, 1, 'one byline, not two');
  assert.match(out.html, new RegExp(`<a href="${AUTHOR}" rel="author">AI Pulse</a>`));
  // Everything around the byline paragraph is byte-identical: the upgrade is the link and
  // the disclosure, never a rewrite of the piece.
  assert.equal(out.html.replace(bylineHtml('AI Pulse', { authorUrl: AUTHOR }), ''), '<p>Body sentence one.</p>\n\n<h2>Related reading</h2>');
});
