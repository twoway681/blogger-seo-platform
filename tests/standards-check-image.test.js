'use strict';
// The image caption rule (img-3), pinned against the two cases that made it ambiguous.
//
// docs/desk/standards.md 2.1: publisher art is credited and linked, and the desk does not
// run a permission-and-licence gate on it. A Wikimedia file still carries its licence,
// because there the licence is part of the credit. The runner used to demand a licence
// word from every caption, which blocked a correct publisher credit and would have pushed
// writers towards stock photos to satisfy the script.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');

const { checkDraft } = require('../scripts/desk/standards-check.cjs');

function draftWith({ imageUrl, caption }) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bsp-img3-'));
  const md = path.join(dir, 'draft.md');
  fs.writeFileSync(md, `---
title: What is shader compilation stutter, and why it hits PC
labels: Gaming, Guide
subject: what shader compilation stutter is and why PC games get it
image_subject: the launcher showing the precompiled shaders message from the vendor post
---

**Shader compilation stutter is a hitch that happens when a game needs a shader it has not
built for the graphics card yet, and the frame waits while the driver builds it.** The
average holds up and one frame took far longer than the rest.

![A launcher screen with a panel in the bottom left reading precompiled shaders installed](${imageUrl})

${caption}

## What a shader is

Body text. See [the guide](https://setveguides.blogspot.com/2026/12/why-does-my-game-stutter-when-fps.html).

**Checked 17 December 2026.**

## Sources

- Vendor, *Page*, 17 December 2026: [link](https://example.com/page)
`);
  fs.writeFileSync(md.replace(/\.md$/, '.sources.json'), JSON.stringify([
    { url: 'https://example.com/page', title: 'Vendor, Page, 17 December 2026', text: 'Body text. Checked 17 December 2026.' },
  ]));
  return checkDraft(md);
}

const rules = (r) => r.findings.map((f) => f.rule);

test('publisher art passes with a credit that names the source and a link', () => {
  const r = draftWith({
    imageUrl: 'https://devblogs.microsoft.com/directx/wp-content/uploads/sites/42/2026/10/cod1-1024x576.webp',
    caption: 'Image: Microsoft, from the [DirectX Developer Blog post on Advanced Shader Delivery](https://devblogs.microsoft.com/directx/advanced-shader-delivery-is-available-now-across-hardware/).',
  });
  assert.ok(!rules(r).includes('img-3'), `img-3 fired on a publisher credit: ${JSON.stringify(r.findings.filter((f) => f.rule === 'img-3'))}`);
});

test('a Wikimedia file still needs its licence in the caption', () => {
  const r = draftWith({
    imageUrl: 'https://upload.wikimedia.org/wikipedia/commons/thumb/a/ab/Card.jpg/800px-Card.jpg',
    caption: 'Image: Jacek Halicki, from Wikimedia Commons.',
  });
  assert.ok(rules(r).includes('img-3'), 'a Commons caption without a licence should still block');
});

test('a caption that names nobody still blocks', () => {
  const r = draftWith({
    imageUrl: 'https://example.com/shot.png',
    caption: 'A graphics card. This game is limited by the processor.',
  });
  assert.ok(rules(r).includes('img-3'), 'an uncaptioned image should still block');
});
