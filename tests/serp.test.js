'use strict';
const test = require('node:test');
const assert = require('node:assert');
const {
  TITLE_BUDGET_PX, DESC_BUDGET_PX, textPx, truncateToPx, planTitle, buildDescription,
  serpPreview, containsQuery, titleCase, trimDangling, visibleLede, fitToBudget,
} = require('../server/seo/serp');

// The eight titles that were live on blogsmithai.blogspot.com on 14 December 2026.
const LIVE = [
  "California Orders an AI Emergency Shutoff: What Newsom's Executive Order Actually Does",
  'Two AI moves that matter this week: a state shutdown order and agents that run inside AWS',
  "A 70.1% Vulnerability Patcher at One Twenty-Fifth the Price: What Fireworks' Forge-cyber-1 Actually Shows",
  "The Cheapest Model Is the One You Do Not Call: What LangChain's 42% Cut Shows",
  'Nipah in Telangana: Seven Confirmed Cases, Five Deaths, and One Unproven Route',
  "OpenAI's Four-Rung Price Ladder: Why GPT-6.1 Terra Is the Rung That Matters",
  'GPT-6.3 Astra: A Critical Cyber Rating, and the 272K Price Cliff',
  'Claude Agents Now Run Inside AWS: What Claude Managed Agents on Bedrock Changes',
];

test('pixels, not characters, decide what Google shows', () => {
  // 64 characters that fit, and 64 characters that do not: the letters differ.
  assert.ok(textPx('GPT-6.3 Astra: A Critical Cyber Rating, and the 272K Price Cliff') <= TITLE_BUDGET_PX);
  assert.ok(textPx('A 70.1% Vulnerability Patcher at One Twenty-Fifth the Price: What Fireworks') > TITLE_BUDGET_PX);
  // A wide string measures wider than a narrow one of the same length.
  assert.ok(textPx('WWWWWWWWWWWWWWWWWWWW') > textPx('iiiiiiiiiiiiiiiiiiii'));
});

test('truncateToPx cuts on a word boundary and says what it dropped', () => {
  const full = "A 70.1% Vulnerability Patcher at One Twenty-Fifth the Price: What Fireworks' Forge-cyber-1 Actually Shows";
  const { shown, cut } = truncateToPx(full);
  assert.ok(shown.length > 0 && shown.length < full.length);
  assert.ok(textPx(shown) <= TITLE_BUDGET_PX);
  assert.ok(full.startsWith(shown));
  assert.ok(full.endsWith(cut));
  assert.ok(!shown.endsWith(' '));
  assert.ok(!/[\s,;:.!?]$/.test(shown), 'the shown line does not end on punctuation');
  // Nothing to cut when the title fits.
  assert.deepEqual(truncateToPx('Short title'), { shown: 'Short title', cut: '' });
});

test('seven of the eight live titles overflowed the result budget', () => {
  const over = LIVE.filter((t) => textPx(t) > TITLE_BUDGET_PX);
  assert.equal(over.length, 7);
  assert.ok(LIVE.includes('GPT-6.3 Astra: A Critical Cyber Rating, and the 272K Price Cliff'));
  assert.equal(textPx('GPT-6.3 Astra: A Critical Cyber Rating, and the 272K Price Cliff') > TITLE_BUDGET_PX, false);
});

test('the cut on the live titles lands on the subject, not the decoration', () => {
  const forge = "A 70.1% Vulnerability Patcher at One Twenty-Fifth the Price: What Fireworks' Forge-cyber-1 Actually Shows";
  const { shown } = truncateToPx(forge);
  assert.ok(!shown.toLowerCase().includes('forge-cyber-1'), 'the product name is past the cut');
  const langchain = "The Cheapest Model Is the One You Do Not Call: What LangChain's 42% Cut Shows";
  assert.ok(!truncateToPx(langchain).shown.toLowerCase().includes('langchain'));
});

test('a title that fits and carries the query is left alone', () => {
  const title = 'GPT-6.3 Astra: A Critical Cyber Rating, and the 272K Price Cliff';
  const plan = planTitle({ title, focusKeyword: 'gpt 6.3 astra' });
  assert.equal(plan.action, 'keep');
  assert.equal(plan.seoTitle, title);
  assert.equal(plan.fits, true);
  assert.equal(plan.cut, '');
});

test('an overflowing title is rewritten inside the budget, with the query visible', () => {
  for (const { title, query } of [
    { title: LIVE[2], query: 'forge-cyber-1' },
    { title: LIVE[4], query: 'nipah telangana' },
    { title: LIVE[7], query: 'claude managed agents' },
    { title: LIVE[0], query: 'newsom ai executive order' },
    { title: LIVE[5], query: 'gpt 6.1 terra pricing' },
  ]) {
    const plan = planTitle({ title, focusKeyword: query });
    assert.ok(textPx(plan.seoTitle) <= TITLE_BUDGET_PX, `${plan.seoTitle} is ${textPx(plan.seoTitle)}px`);
    assert.ok(plan.seoTitle.length >= 40, `${plan.seoTitle} is too thin to click`);
    assert.equal(plan.keywordInPlan, true, `${query} missing from ${plan.seoTitle}`);
    assert.notEqual(plan.action, 'keep');
    assert.ok(plan.notes.some((n) => n.includes('Google cuts')), 'the cost of the original is reported');
  }
});

test('a query that is nowhere in the title is put in front of it', () => {
  const plan = planTitle({
    title: 'Two AI moves that matter this week: a state shutdown order and agents that run inside AWS',
    focusKeyword: 'claude managed agents',
  });
  assert.equal(plan.action, 'query-led');
  assert.ok(plan.seoTitle.toLowerCase().startsWith('claude managed agents:'));
  assert.ok(textPx(plan.seoTitle) <= TITLE_BUDGET_PX);
});

test('containsQuery matches words, not fragments, and ignores a missing query', () => {
  assert.equal(containsQuery('Claude Managed Agents on Bedrock', 'claude managed agents'), true);
  assert.equal(containsQuery('The AI story', 'ai'), true);
  assert.equal(containsQuery('The said story', 'ai'), false);
  assert.equal(containsQuery('anything', ''), null);
});

test('titleCase keeps acronyms in capitals', () => {
  assert.equal(titleCase('newsom ai executive order'), 'Newsom AI Executive Order');
  assert.equal(titleCase('gpt 6.1 terra pricing'), 'GPT 6.1 Terra Pricing');
  assert.equal(titleCase('claude managed agents'), 'Claude Managed Agents');
});

test('trimDangling does not leave a cut title ending on a joining word', () => {
  assert.equal(trimDangling('Two AI moves this week: a state shutdown order and'), 'Two AI moves this week: a state shutdown order');
  assert.equal(trimDangling("California Orders a Shutoff: What Newsom's"), 'California Orders a Shutoff: What Newsom\'s');
});

test('the description is built from the post opening, sized for the snippet', () => {
  const html = `<p>Telangana has seven laboratory-confirmed Nipah cases and five deaths as of 12 December, according to the state health department's own bulletins. That is the number to hold on to.</p><h2>What is open</h2><p>Route unknown.</p>`;
  const d = buildDescription({ html, title: 'Nipah in Telangana', focusKeyword: 'nipah telangana' });
  assert.ok(d.chars >= 120 && d.chars <= 158, `got ${d.chars} chars`);
  assert.ok(d.px > 0);
  assert.equal(d.source, 'lede');
  assert.equal(d.inBody, true);
  assert.equal(d.containsQuery, true);
  assert.ok(html.includes(d.description.slice(0, 60)), 'the description is text a reader can actually see');
});

test('the description prefers a sentence end when a full one fits', () => {
  const html = '<p>' + 'Alpha beta gamma delta. '.repeat(12) + '</p>';
  const d = buildDescription({ html });
  assert.equal(d.boundary, 'sentence');
  assert.ok(d.endsCleanly);
});

test('a lede with no usable cut is reported as an unfinished snippet', () => {
  const html = '<p>' + 'word '.repeat(80) + '</p>';
  const d = buildDescription({ html });
  assert.ok(d.chars > 0);
  assert.equal(d.endsCleanly, false);
  assert.equal(d.short, false);
});

test('visibleLede skips a stub paragraph', () => {
  const html = '<p>Short.</p><p>' + 'This is the real opening sentence of the post, long enough to be a lede. '.repeat(2) + '</p>';
  assert.ok(visibleLede(html).startsWith('This is the real opening'));
});

test('fitToBudget never exceeds the character budget', () => {
  const text = 'The quick brown fox jumps over the lazy dog, and then it does the whole thing again. '.repeat(6);
  const fit = fitToBudget(text);
  assert.ok(fit.chars <= 158);
  assert.ok(fit.text.length > 0);
});

test('serpPreview shows both lines as a result renders them', () => {
  const preview = serpPreview({
    title: LIVE[2],
    description: 'Fireworks says a model it trained on top of an open base can patch real vulnerabilities at a fraction of what the frontier charges.',
    focusKeyword: 'forge-cyber-1',
  });
  assert.ok(textPx(preview.title) <= TITLE_BUDGET_PX);
  assert.equal(preview.keywordInTitle, true);
  assert.ok(preview.descriptionCut === '');
  assert.ok(preview.plan.notes.length >= 1);
});

test('planTitle says something useful about an empty title', () => {
  const plan = planTitle({ title: '   ' });
  assert.equal(plan.action, 'none');
  assert.equal(plan.seoTitle, '');
  assert.equal(plan.notes.length, 1);
});
