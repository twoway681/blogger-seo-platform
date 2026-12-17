'use strict';
// shape-8 is "the piece links another piece on its own blog". The runner hard-coded
// setveguides.blogspot.com, so every AI Pulse draft blocked on its own lane link - the
// rule was right, the blog it recognised was one of two. These two cases pin both
// directions: the wrong blog still blocks, the right one passes.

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

test('a Setve draft is still blocked when the only lane link is on AI Pulse', () => {
  const out = checkDraft(draft({ blog: 'https://setveguides.blogspot.com', link: 'https://blogsmithai.blogspot.com/2026/12/an-earlier-piece.html' }));
  const ids = (out.findings || []).map((f) => f.rule);
  assert.ok(ids.includes('shape-8'), `shape-8 passed a link to the other blog: ${JSON.stringify(out.findings)}`);
});
