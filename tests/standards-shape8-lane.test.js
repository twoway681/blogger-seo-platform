'use strict';
// shape-8 is "the piece links another piece on its own blog". The runner hard-coded
// setveguides.blogspot.com, so every AI Pulse draft blocked on its own lane link. The
// rule is same-blog: the mechanism a lane link points at lives on the blog the piece is
// published on, so a cross-blog link is an ordinary link and does not satisfy it.

const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');

const { checkDraft } = require('../scripts/desk/standards-check.cjs');

function draft({ blog, link, labels = 'AI' }) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bsp-shape8-'));
  const md = path.join(dir, 'draft.md');
  const body = Array.from({ length: 90 }, (_, i) => `Paragraph ${i} about the subject in hand.`).join('\n\n');
  fs.writeFileSync(md, `---
title: A piece about a model release
blog: ${blog}
labels: ${labels}
subject: a model release
image_subject: the vendor's own launch graphic
---
A lede that stands alone and says what happened today in one sentence of plain fact, no more.

${body}

Checked 17 December 2026 against the vendor page and its pricing table.

## Sources
- [Vendor page](https://vendor.example/pricing)
- [Earlier piece on this blog](${link})
`);
  return md;
}

test('an AI Pulse draft is satisfied by an AI Pulse lane link', () => {
  const out = checkDraft(draft({ blog: 'https://blogsmithai.blogspot.com', link: 'https://blogsmithai.blogspot.com/2026/12/an-earlier-piece.html' }));
  const ids = (out.findings || []).map((f) => f.rule);
  assert.ok(!ids.includes('shape-8'), `shape-8 blocked an AI Pulse draft: ${JSON.stringify(out.findings)}`);
});

test('a Setve draft is blocked when its only lane link is on AI Pulse', () => {
  const out = checkDraft(draft({ blog: 'https://setveguides.blogspot.com', labels: 'Gaming', link: 'https://blogsmithai.blogspot.com/2026/12/an-earlier-piece.html' }));
  const ids = (out.findings || []).map((f) => f.rule);
  assert.ok(ids.includes('shape-8'), `shape-8 passed a cross-blog link as a lane link: ${JSON.stringify(out.findings)}`);
});

test('a Setve draft passes on a Setve lane link', () => {
  const out = checkDraft(draft({ blog: 'https://setveguides.blogspot.com', labels: 'Gaming', link: 'https://setveguides.blogspot.com/2026/12/an-earlier-piece.html' }));
  const ids = (out.findings || []).map((f) => f.rule);
  assert.ok(!ids.includes('shape-8'), `shape-8 blocked a same-blog lane link: ${JSON.stringify(out.findings)}`);
});

test('a link off the blogs is not a lane link', () => {
  const out = checkDraft(draft({ blog: 'https://setveguides.blogspot.com', link: 'https://newsroom.example/2026/12/a-story.html' }));
  const ids = (out.findings || []).map((f) => f.rule);
  assert.ok(ids.includes('shape-8'), `shape-8 passed a link that is not a post on either blog: ${JSON.stringify(out.findings)}`);
});

test('the explicit blog field wins over the lane label', () => {
  // An AI-labelled draft that says it is for Setve: the header is the authority, so a
  // Setve lane link satisfies shape-8 and an AI Pulse link does not.
  const pass = checkDraft(draft({ blog: 'https://setveguides.blogspot.com', labels: 'AI', link: 'https://setveguides.blogspot.com/2026/12/an-earlier-piece.html' }));
  assert.ok(!(pass.findings || []).map((f) => f.rule).includes('shape-8'), 'the explicit blog field was ignored');
  const block = checkDraft(draft({ blog: 'https://setveguides.blogspot.com', labels: 'AI', link: 'https://blogsmithai.blogspot.com/2026/12/an-earlier-piece.html' }));
  assert.ok((block.findings || []).map((f) => f.rule).includes('shape-8'), 'the label beat the explicit field');
});
