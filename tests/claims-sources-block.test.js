'use strict';
// The claim gate scans a post body up to its sources block and stops there: the sources
// list is citations, not claims. It only recognised a block that was nothing but the
// word "Sources". The live AWS post writes it as a paragraph - "Sources: <link> and
// <link>." - so the scan ran on into the related-reading block that the publisher
// appends, and blocked on the "42%" inside a link title. That is a false positive
// waiting on the next re-publish.

const test = require('node:test');
const assert = require('node:assert');
const { parsePost } = require('../server/claims/extract');
const { checkClaims } = require('../server/claims/check');

const BLOG = 'https://blogsmithai.blogspot.com';

const bodyWithSourcesParagraph = `
<p>LangChain cut its average thread cost, and the change was routing rather than a better model.</p>
<h2>What is the catch?</h2>
<p>It is a preview, so expect the API and limits to move.</p>
<p>Sources: <a href="https://aws.amazon.com/blogs/machine-learning/introducing-claude-managed-agents-for-amazon-bedrock-preview/">AWS Machine Learning Blog, 11 December 2026</a> and <a href="https://aws.amazon.com/about-aws/whats-new/2026/12/claude-managed-agents-amazon-bedrock-preview/">AWS What's New</a>.</p>
<!-- blogsmith:related -->
<h2>Related reading</h2>
<ul><li><a href="${BLOG}/2026/12/the-cheapest-model-is-one-you-do-not.html">The Cheapest Model Is the One You Do Not Call: What LangChain's 42% Cut Shows</a></li></ul>
`;

test('a "Sources:" paragraph ends the scan, so the related block is not read as claims', () => {
  const parsed = parsePost(bodyWithSourcesParagraph);
  assert.ok(parsed.sourcesBlock >= 0, 'the Sources: paragraph is recognised as the sources block');
  const sourcesLine = parsed.blocks[parsed.sourcesBlock];
  assert.match(sourcesLine, /^Sources:/);
  // The related-reading heading comes after the sources block, so it must not be a
  // sentence the gate looks at.
  assert.ok(!parsed.sentences.some((s) => /Related reading/i.test(s.plain)), 'nothing after the sources block is scanned');
  assert.strictEqual(parsed.declaredSources.length, 2, 'both citations are still recorded');
});

test('re-publishing that body does not block on the 42% inside a related link title', () => {
  const r = checkClaims({
    title: 'Claude Agents Now Run Inside AWS',
    html: bodyWithSourcesParagraph,
    sources: [],
    acknowledgement: null,
  });
  // The only number anywhere in this body is the 42% in the related block's link title.
  // It is another post's headline, not a claim here, so nothing may block on it.
  const claims = (r.violations || []).map((v) => `${v.id} ${v.claim}`);
  assert.ok(!claims.some((c) => /42%/.test(c)), `blocked on the related link title: ${claims.join('; ')}`);
  assert.strictEqual(r.blockingCount, 0, `blocked on: ${claims.join('; ')}`);
});

test('a body paragraph that merely starts with the word is not a sources block', () => {
  const html = '<p>Sources: the vendor page and its pricing table show the same figure, and the second table disagrees.</p>'
    + '<p>The price doubles above the threshold.</p>';
  const parsed = parsePost(html);
  assert.strictEqual(parsed.sourcesBlock, -1, 'prose that starts with the word stays in the scan');
});

test('a bare "Sources" heading still ends the scan, with or without a colon', () => {
  for (const heading of ['Sources', 'Sources:', 'References:', 'Works cited']) {
    const parsed = parsePost(`<p>A claim with 42 percent in it.</p><h2>${heading}</h2><ul><li><a href="https://x.example/a">A</a></li></ul>`);
    assert.ok(parsed.sourcesBlock >= 0, `${heading} is a sources block`);
  }
});
