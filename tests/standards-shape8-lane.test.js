'use strict';
// shape-8 is "the piece links another piece on the lane". The runner hard-coded
// setveguides.blogspot.com, so every AI Pulse draft blocked on its own lane link. The
// rule now accepts a post link on either blog, and the desk's register is the authority
// on which blogs count - so these cases pin that: both blogs pass, anything else does
// not.

const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');

const { checkDraft } = require('../scripts/desk/standards-check.cjs');

function draft({ blog, link }) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bsp-shape8-'));
  const md = path.join(dir, 'draft.md');
  const body = Array.from({ length: 90 }, (_, i) => `Paragraph ${i} about the subject in hand.`).join('\n\n');
  fs.writeFileSync(md, `---
title: A piece about a model release
blog: ${blog}
labels: AI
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

test('a Setve draft passes on an AI Pulse lane link: either blog counts', () => {
  const out = checkDraft(draft({ blog: 'https://setveguides.blogspot.com', link: 'https://blogsmithai.blogspot.com/2026/12/an-earlier-piece.html' }));
  const ids = (out.findings || []).map((f) => f.rule);
  assert.ok(!ids.includes('shape-8'), `shape-8 blocked a lane link on the other blog: ${JSON.stringify(out.findings)}`);
});

test('a link off the blogs is not a lane link', () => {
  const out = checkDraft(draft({ blog: 'https://setveguides.blogspot.com', link: 'https://newsroom.example/2026/12/a-story.html' }));
  const ids = (out.findings || []).map((f) => f.rule);
  assert.ok(ids.includes('shape-8'), `shape-8 passed a link that is not a post on either blog: ${JSON.stringify(out.findings)}`);
});
