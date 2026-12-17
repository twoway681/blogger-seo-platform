'use strict';
// Regression tests for the standards runner. The rule that matters here is that the
// checker never punishes correct writing: an apostrophe inside alt text, a caption
// credited "Photo by" instead of "Photo:", a long freshness sentence.

const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');

const { checkDraft } = require('../scripts/desk/standards-check.cjs');

let n = 0;
function draft({ body, meta = {}, sources = null }) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'desk-'));
  const file = path.join(dir, `d${n++}.html`);
  const front = Object.entries({ title: 'A title long enough to pass the title rule', labels: 'Gaming', ...meta })
    .map(([k, v]) => `${k}: ${v}`).join('\n');
  fs.writeFileSync(file, `---\n${front}\n---\n${body}`);
  if (sources) fs.writeFileSync(file.replace(/\.html$/, '.sources.json'), JSON.stringify(sources));
  return file;
}

const rules = (r) => r.findings.map((f) => f.rule);
const has = (r, rule) => rules(r).includes(rule);

const PAD = Array.from({ length: 6 }, (_, i) =>
  `<h2>What the listing says about item ${i + 1}</h2><p>${'The store listing states the release date and the platform in the same sentence. '.repeat(6)}</p>`).join('');

const SOURCES = [{
  url: 'https://example.com/listing',
  title: 'Store listing',
  text: 'Releases 1/28/27. Version Nintendo Switch 2. The listing carries the platform and the date together. '.repeat(3),
}];

function piece({ img = '', caption = '', extra = '', meta = {} } = {}) {
  return draft({
    meta: { subject: 'Metroid Ravenous', image_subject: 'Metroid Ravenous key art', ...meta },
    body: `<p>${'The Metroid Ravenous release date is 28 January 2027 and the store listing confirms the platform. '.repeat(3)}</p>`
      + img + caption + PAD + extra
      + '<p>Checked 17 December 2026 against the store listing.</p>'
      + '<h2>Sources</h2><p><a href="https://example.com/listing">Store listing</a></p>'
      + '<p>See our <a href="https://setveguides.blogspot.com/2026/12/x.html">guide</a>.</p>',
    sources: SOURCES,
  });
}

test('an apostrophe inside alt text does not truncate it', () => {
  const f = piece({
    img: '<figure><img src="https://example.com/chart.png" alt="Oracle\'s funding bridge chart showing capex against free cash flow"></figure>',
    caption: '<p>Chart: our own, from the filing. Photo by J. Halicki, CC BY-SA 4.0, via Wikimedia Commons.</p>',
  });
  const r = checkDraft(f);
  assert.ok(!has(r, 'img-2'), `img-2 fired on a good alt: ${JSON.stringify(r.findings.filter((x) => x.rule === 'img-2'))}`);
});

test('a genuinely short alt still blocks', () => {
  const f = piece({
    img: '<figure><img src="https://example.com/c.png" alt="Oracle\'s"></figure>',
    caption: '<p>Photo: J. Halicki, CC BY-SA 4.0, via Wikimedia Commons.</p>',
  });
  assert.ok(has(checkDraft(f), 'img-2'));
});

test('a > inside a quoted attribute does not end the tag', () => {
  const f = piece({
    img: '<figure><img src="https://example.com/c.png" alt="A chart where capex > opex across the period"></figure>',
    caption: '<p>Photo: J. Halicki, CC BY-SA 4.0, via Wikimedia Commons.</p>',
  });
  assert.ok(!has(checkDraft(f), 'img-2'));
});

test('a caption credited "Photo by" with no colon counts as credited', () => {
  const f = piece({
    img: '<figure><img src="https://example.com/k.jpg" alt="Key art of Metroid Ravenous showing Samus in the Metroid Suit"></figure>',
    caption: '<p>Key art for Metroid Ravenous. Photo by J. Halicki, CC BY-SA 4.0, via <a href="https://commons.wikimedia.org/wiki/File:x.jpg">Wikimedia Commons</a>.</p>',
  });
  assert.ok(!has(checkDraft(f), 'img-3'));
});

test('publisher art credited with a link and no licence passes (7.4)', () => {
  const f = piece({
    img: '<figure><img src="https://www.oracle.com/a/pr/img/q2fy27-1.gif" alt="The funding bridge chart from the Oracle Q2 FY2027 earnings release"></figure>',
    caption: '<p>Image: Oracle, the funding bridge from its <a href="https://www.oracle.com/news/announcement/q2fy27/">Q2 FY2027 earnings release</a>.</p>',
  });
  assert.ok(!has(checkDraft(f), 'img-3'));
});

test('a Commons file still needs its licence', () => {
  const f = piece({
    img: '<figure><img src="https://upload.wikimedia.org/wikipedia/commons/thumb/a.jpg" alt="A photograph of the studio building from the street"></figure>',
    caption: '<p>Image: J. Halicki, via <a href="https://commons.wikimedia.org/wiki/File:a.jpg">Wikimedia Commons</a>.</p>',
  });
  assert.ok(has(checkDraft(f), 'img-3'));
});

test('a long freshness sentence still counts', () => {
  const f = piece({
    img: '<figure><img src="https://example.com/k.jpg" alt="Key art of Metroid Ravenous showing Samus in the Metroid Suit"></figure>',
    caption: '<p>Key art. Photo: J. Halicki, CC BY-SA 4.0, via Wikimedia Commons.</p>',
    extra: '<p>Last checked against Valve, NVIDIA, AMD and Microsoft documentation, plus both store listings and the press notice, on 16 December 2026.</p>',
  });
  assert.ok(!has(checkDraft(f), 'shape-6'));
});

test('a descriptive heading with a bullet list is not an instruction', () => {
  const f = piece({
    img: '<figure><img src="https://example.com/k.jpg" alt="Key art of Metroid Ravenous showing Samus in the Metroid Suit"></figure>',
    caption: '<p>Key art. Photo: J. Halicki, CC BY-SA 4.0, via Wikimedia Commons.</p>',
    extra: '<h2>What the settings do</h2><ul><li>Lumen changes the bounce lighting.</li><li>FSR changes the upscaler.</li></ul>',
  });
  assert.ok(!has(checkDraft(f), 'claim-2'));
});

test('a "What to try" section with no provenance still blocks', () => {
  const f = piece({
    img: '<figure><img src="https://example.com/k.jpg" alt="Key art of Metroid Ravenous showing Samus in the Metroid Suit"></figure>',
    caption: '<p>Key art. Photo: J. Halicki, CC BY-SA 4.0, via Wikimedia Commons.</p>',
    extra: '<h2>What to try</h2><ol><li>Cap the frame rate.</li><li>Lower the textures.</li></ol>',
  });
  assert.ok(has(checkDraft(f), 'claim-2'));
});

test('the same section with a provenance line passes', () => {
  const f = piece({
    img: '<figure><img src="https://example.com/k.jpg" alt="Key art of Metroid Ravenous showing Samus in the Metroid Suit"></figure>',
    caption: '<p>Key art. Photo: J. Halicki, CC BY-SA 4.0, via Wikimedia Commons.</p>',
    extra: '<h2>What to try</h2><p>None of this was tested on our own hardware; it follows Valve and NVIDIA documentation.</p><ol><li>Cap the frame rate.</li></ol>',
  });
  assert.ok(!has(checkDraft(f), 'claim-2'));
});

test('a caption claiming our capture on someone else\'s file blocks', () => {
  const f = piece({
    img: '<figure><img src="https://example.com/nintendo.jpg" alt="Key art of Metroid Ravenous showing Samus in the Metroid Suit"></figure>',
    caption: '<p>Our screenshot of Metroid Ravenous, taken 17 December 2026.</p>',
  });
  assert.ok(has(checkDraft(f), 'img-8'));
});

test('a caption claiming our capture on our own file passes', () => {
  const f = piece({
    img: '<figure><img src="https://lh3.googleusercontent.com/abc.png" alt="Key art of Metroid Ravenous showing Samus in the Metroid Suit"></figure>',
    caption: '<p>Our screenshot of Metroid Ravenous, taken 17 December 2026.</p>',
  });
  assert.ok(!has(checkDraft(f), 'img-8'));
});

test('first person singular is flagged, and a piece in we and our is not', () => {
  const mine = piece({
    img: '<figure><img src="https://example.com/k.jpg" alt="Key art of Metroid Ravenous showing Samus in the Metroid Suit"></figure>',
    caption: '<p>Key art. Photo: J. Halicki, CC BY-SA 4.0, via <a href="https://commons.wikimedia.org/wiki/File:x.jpg">Wikimedia Commons</a>.</p>',
    extra: '<p>I read the listing at 08:00 and I found no other account of it.</p>',
  });
  assert.ok(has(checkDraft(mine), 'voice-1'));
  const ours = piece({
    img: '<figure><img src="https://example.com/k.jpg" alt="Key art of Metroid Ravenous showing Samus in the Metroid Suit"></figure>',
    caption: '<p>Key art. Photo: J. Halicki, CC BY-SA 4.0, via <a href="https://commons.wikimedia.org/wiki/File:x.jpg">Wikimedia Commons</a>.</p>',
    extra: '<p>We read the listing at 08:00 and found no other account of it.</p>',
  });
  assert.ok(!has(checkDraft(ours), 'voice-1'));
});

function laneDraft({ labels, internal, bodyLinks }) {
  return draft({
    meta: { labels, internal_link: internal, subject: 'X', image_subject: 'X art' },
    body: '<p>' + 'The store listing states the release date and the platform in the same sentence. '.repeat(6) + '</p>'
      + '<figure><img src="https://example.com/k.jpg" alt="Key art showing the character in a blue suit against a dark background"></figure>'
      + '<p>Key art. Photo: J. Halicki, CC BY-SA 4.0, via <a href="https://commons.wikimedia.org/wiki/File:x.jpg">Wikimedia Commons</a>.</p>'
      + PAD
      + '<p>Checked 17 December 2026 against the store listing.</p><h2>Sources</h2><p><a href="https://example.com/listing">Listing</a></p>'
      + bodyLinks,
    sources: SOURCES,
  });
}

test('a lane link on the other blog does not count, and blocks', () => {
  const f = laneDraft({
    labels: 'AI',
    internal: 'https://blogsmithai.blogspot.com/2026/12/claude-agents.html',
    bodyLinks: '<p>See <a href="https://setveguides.blogspot.com/2026/12/why-does-my-game-stutter-when-fps.html">our guide</a>.</p>',
  });
  const r = checkDraft(f);
  assert.ok(has(r, 'shape-8'), 'expected shape-8');
  assert.match(r.findings.find((x) => x.rule === 'shape-8').message, /another blog/);
});

test('a lane link on the same blog passes', () => {
  const f = laneDraft({
    labels: 'AI',
    internal: 'https://blogsmithai.blogspot.com/2026/12/claude-agents.html',
    bodyLinks: '<p>See <a href="https://blogsmithai.blogspot.com/2026/12/claude-agents.html">our post</a>.</p>',
  });
  assert.ok(!has(checkDraft(f), 'shape-8'));
});

// A headline can assert more than the body does. Both headlines that did this on 17
// December passed every other rule: the title rules measure length, and the claim gate
// reads the body. The rule flags and never blocks, because a rule that blocks on "makes"
// will one day stop a correct headline.
test('a headline that says a party acted, over a body that says it has not, is flagged', () => {
  const f = draft({
    meta: { title: 'FTC Makes Google Pay $1 Billion Over Gemini Defaults', subject: 'the FTC order', image_subject: 'a classroom' },
    body: '<p>The FTC filed a complaint and a proposed order, and nothing binds Google until the judge signs it.</p>'
      + '<h2>What the order requires</h2><p>The proposed order requires a search option without chatbot modes.</p>'
      + '<p>Checked 17 December 2026 against the FTC release.</p><h2>Sources</h2><p><a href="https://example.com/a">FTC</a></p>',
    sources: SOURCES,
  });
  const r = checkDraft(f);
  assert.ok(has(r, 'head-2'), 'the mismatch is flagged');
  const finding = r.findings.find((x) => x.rule === 'head-2');
  assert.equal(finding.severity, 'FLAG', 'a flag, never a block');
  assert.match(finding.message, /Makes/);
  assert.match(finding.message, /proposed/);
});

test('a headline whose body agrees the thing happened is not flagged', () => {
  const f = draft({
    meta: { title: 'Google Makes Gemini Off by Default for Schools', subject: 'Google schools', image_subject: 'a classroom' },
    body: '<p>Google said on 16 December that Gemini is off by default for schools, and administrators can turn the features back on in their own settings.</p>'
      + '<h2>What schools can choose</h2><p>Administrators choose a Search experience for each group they define.</p>'
      + '<p>Checked 17 December 2026 against Google\'s post.</p><h2>Sources</h2><p><a href="https://example.com/a">Google</a></p>',
    sources: SOURCES,
  });
  assert.ok(!has(checkDraft(f), 'head-2'), 'the body agrees, so there is nothing to flag');
});

test('a question title is not flagged for asserting something', () => {
  const f = draft({
    meta: { title: 'Oracle AI Capex: Who Pays for a $90 Billion Build?', subject: 'Oracle capex', image_subject: 'a chart' },
    body: '<p>The facility is committed and undrawn: no borrowings were outstanding at 30 November, so nobody has paid for it yet.</p>'
      + '<h2>Who pays</h2><p>The release sets out three mechanisms.</p>'
      + '<p>Checked 17 December 2026 against the 10-Q.</p><h2>Sources</h2><p><a href="https://example.com/a">10-Q</a></p>',
    sources: SOURCES,
  });
  assert.ok(!has(checkDraft(f), 'head-2'), 'a question asks, it does not assert');
});
