'use strict';
// The share kit is text for a person to paste, so the tests check the things a
// person would notice: every title fits its surface, the summary is two whole
// sentences from the post, the canonical link is real or honestly missing, and
// no route that bans self-links is ever recommended.

const test = require('node:test');
const assert = require('node:assert');
const { buildShareKit, splitSentences } = require('../server/distribution/sharekit');
const { matchCommunities, ROUTES } = require('../server/distribution/communities');

const POLICY_POST = `
<script type="application/ld+json">{"@type":"BreadcrumbList"}</script>
<p>On 11 December 2026, Governor Gavin Newsom signed an executive order that tells California state agencies to prepare an emergency shutoff for dangerous AI systems. It does not create new law by itself.</p>
<h2>What does the order actually require?</h2>
<p>The order directs agencies to define RSI metrics, build shutdown capability and retire breakable encryption.</p>
<h2>Why it matters</h2>
<p>What changes today is preparation, because the enforcement machinery usually takes years to build.</p>
`;

const PRICE_POST = `
<p>OpenAI's price table now reads like a ladder with four rungs. GPT-6.1 Terra sits at <strong>$1.00 per million input tokens and $5.00 per million output tokens</strong>, with a 1,050,000 token context window.</p>
<h2>The ladder, read as arithmetic</h2>
<p>Above it, GPT-6.2 Sol is listed at $2.00 and $10.00.</p>
<h2>What to watch next</h2>
<p>Watch the discount tiers, because they decide the real bill.</p>
`;

const HEALTH_POST = `
<p>Telangana has seven laboratory-confirmed Nipah cases and five deaths as of 12 December, according to the state health department's bulletins. Two of the cases were reported in Hyderabad.</p>
<h2>What do the official figures say?</h2>
<p>The department publishes a daily bulletin.</p>
`;

test('a kit carries three titles, each inside its own surface limit', () => {
  const kit = buildShareKit({ title: "OpenAI's Four-Rung Price Ladder: Why GPT-6.1 Terra Is the Rung That Matters", html: PRICE_POST });
  assert.equal(kit.titles.length, 3);
  assert.deepEqual(kit.titles.map((t) => t.style), ['signal', 'hook', 'search']);
  for (const t of kit.titles) {
    assert.ok(t.chars <= t.limit, `${t.style} is ${t.chars} chars, limit ${t.limit}`);
    assert.equal(t.fits, true);
    assert.ok(t.text.length > 10);
  }
  // The signal title carries the figure the writer bolded, not a paraphrase of it.
  assert.match(kit.titles[0].text, /\$1\.00 per million input tokens/);
});

test('the hook comes from the post\'s own question heading when it has one', () => {
  const kit = buildShareKit({ title: 'California Orders an AI Emergency Shutoff', html: POLICY_POST });
  assert.equal(kit.titles[1].text, 'What does the order actually require?');
});

test('the summary is two sentences lifted from the post, not invented', () => {
  const kit = buildShareKit({ title: 'California Orders an AI Emergency Shutoff', html: POLICY_POST });
  assert.equal(kit.summary.sentences.length, 2);
  assert.match(kit.summary.sentences[0], /Governor Gavin Newsom signed an executive order/);
  assert.match(kit.summary.text, /^On 11 December 2026/);
  assert.ok(kit.summary.words <= 70);
});

test('a duplicated excerpt at the top of a post does not leak into the summary', () => {
  const html = `Two stories matter this week: California's emergency AI shut-offTwo stories matter this week: California's emergency AI shut-off order, and AWS running Anthropic agents inside customer accounts.
  <h2>The short answer</h2><p>Two stories this week matter more than the noise. California told its agencies to prepare an emergency shut-off for a dangerous AI model, and AWS began running Anthropic agents inside customer accounts.</p>`;
  const kit = buildShareKit({ title: 'Two AI moves that matter this week', html });
  assert.ok(!/shut-offTwo stories/.test(kit.summary.text), 'the repeated fragment is gone');
  assert.match(kit.summary.text, /^Two stories this week matter more than the noise\./);
});

test('an unpublished post has no canonical URL and says so instead of inventing one', () => {
  const kit = buildShareKit({ title: 'Draft post', html: POLICY_POST, blogUrl: 'https://example.blogspot.com' });
  assert.equal(kit.canonical.url, null);
  assert.equal(kit.canonical.isPreview, true);
  assert.match(kit.canonical.note, /Publish first/);
  assert.equal(kit.checks.find((c) => /Canonical/.test(c.label)).ok, false);
});

test('a published post carries the live URL', () => {
  const url = 'https://example.blogspot.com/2026/12/a-post.html';
  const kit = buildShareKit({ title: 'A post', html: POLICY_POST, publishedUrl: url });
  assert.equal(kit.canonical.url, url);
  assert.equal(kit.canonical.isPreview, false);
  assert.equal(kit.checks.find((c) => /Canonical/.test(c.label)).ok, true);
});

test('the kit returns two or three communities and never one that bans self-links', () => {
  for (const html of [POLICY_POST, PRICE_POST, HEALTH_POST]) {
    const kit = buildShareKit({ title: 'A post about AI', html });
    assert.ok(kit.communities.length >= 2 && kit.communities.length <= 3, `got ${kit.communities.length}`);
    const ids = kit.communities.map((c) => c.id);
    for (const banned of ['reddit-technology', 'reddit-technews', 'reddit-blogging', 'reddit-singularity', 'reddit-machinelearning', 'lobsters']) {
      assert.ok(!ids.includes(banned), `${banned} must never be recommended`);
    }
    for (const c of kit.communities) {
      assert.ok(c.how && c.why && c.requirements.length, `${c.name} carries how, why and rules`);
      assert.ok(c.verifiedAt, `${c.name} carries the date its rules were read`);
      assert.ok(c.sources.length, `${c.name} carries its source`);
    }
  }
});

test('an India health story reaches the India community, a pricing story does not', () => {
  const health = buildShareKit({ title: 'Nipah in Telangana: Seven Confirmed Cases', html: HEALTH_POST });
  assert.ok(health.communities.some((c) => c.id === 'reddit-indiatech'));
  const price = buildShareKit({ title: 'OpenAI price ladder', html: PRICE_POST });
  assert.ok(!price.communities.some((c) => c.id === 'reddit-indiatech'));
});

test('the two large AI subs that allow a summary plus link are reachable from a new account', () => {
  const kit = buildShareKit({ title: 'OpenAI price ladder', html: PRICE_POST });
  const ids = kit.communities.map((c) => c.id);
  assert.ok(ids.includes('reddit-artificialinteligence'));
  const sub = ROUTES.find((r) => r.id === 'reddit-artificialinteligence');
  assert.equal(sub.verdict, 'best');
  assert.equal(sub.mode, 'text-with-link');
  assert.match(sub.requirements[0], /2-3 sentence summary/);
});

test('the kit warns about pacing, because per-post advice alone invites a ban', () => {
  const kit = buildShareKit({ title: 'A post', html: POLICY_POST });
  assert.ok(kit.pacing.length >= 2);
  assert.match(kit.pacing.join(' '), /1-in-10/);
});

test('no route in the dataset claims a posting API or a stored credential', () => {
  for (const r of ROUTES) {
    assert.ok(['text-with-link', 'link', 'tip', 'feed', 'none'].includes(r.mode), `${r.id} has a known mode`);
    assert.ok(r.sources.length, `${r.id} cites where its rules were read`);
    assert.match(r.verifiedAt, /^\d{4}-\d{2}-\d{2}$/);
    assert.ok(!/token|api key|password/i.test(JSON.stringify(r.requirements)), `${r.id} mentions no credential`);
  }
});

test('sentence splitting keeps decimals and money amounts whole', () => {
  const out = splitSentences('Terra costs $1.00 per million tokens. Sol costs $2.00. It is 42% cheaper.');
  assert.equal(out.length, 3);
  assert.equal(out[0], 'Terra costs $1.00 per million tokens.');
});
