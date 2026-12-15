'use strict';
// The pre-publish claim check, tested against the three failure modes that got a
// real post wrong: a derived price ratio, a threshold with the wrong trigger, and
// two findings welded into a causal claim no source makes.
//
// The fixtures mirror the incident: the LangChain routing post (42%, $1.94 to
// $1.13), a Blogger policy page, and OpenAI's long-context pricing page.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');

process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'bsp-claims-'));
process.env.PROVIDER = 'fake';
process.env.PUBLISH_MODE = 'dry_run';

const { checkClaims } = require('../server/claims/check');
const { parsePost } = require('../server/claims/extract');
const { createApp } = require('../server/index');

const LANGCHAIN = {
  url: 'https://www.langchain.com/blog/second-frontier-of-intelligence',
  title: 'What It Actually Takes to Build on the Second Frontier of Intelligence',
  text: 'Using LangSmith, we cut its average cost per thread by 42% without a measurable drop in quality. '
    + 'The average cost per thread went from $1.94 to $1.13. Robin is our internal general-purpose agent. '
    + 'About 70% of routed threads went to GPT-6.1 Sol, and about 30% to Opus 5.5.',
};

const BLOGGER = {
  url: 'https://support.google.com/blogger/answer/12345',
  title: 'Blogger content policies',
  text: 'Blogger removes blogs that contain spam or malware. A blog that adds no original value may be removed under the spam policy.',
};

const OPENAI = {
  url: 'https://openai.com/api/pricing/',
  title: 'OpenAI API pricing',
  text: 'Prompts longer than 272,000 tokens are billed at the long-context rate. That rate applies to the whole request.',
};

const ids = (result) => result.violations.map((v) => v.id);
const blocks = (result) => result.violations.filter((v) => v.severity === 'block');

// ---------------------------------------------------------------------------
// Extraction
// ---------------------------------------------------------------------------

test('extraction keeps sentence-level citations and the declared source list', () => {
  const post = parsePost('<p>LangChain cut cost by 42% <a href="https://www.langchain.com/blog/second-frontier-of-intelligence">LangChain</a>.</p>'
    + '<h2>Sources</h2><ul><li><a href="https://openai.com/api/pricing/">OpenAI pricing</a></li></ul>');
  assert.equal(post.sentences[0].citations.length, 1);
  assert.equal(post.sourcesBlock, 1, 'the Sources heading is found, so the list itself is not checked as prose');
  assert.equal(post.sentences[0].citations[0].href, 'https://www.langchain.com/blog/second-frontier-of-intelligence');
  assert.deepEqual(post.declaredSources.map((s) => s.url), ['https://openai.com/api/pricing/']);
});

// ---------------------------------------------------------------------------
// Failure mode 1: a computed figure where a quoted one was needed
// ---------------------------------------------------------------------------

test('failure mode 1: a derived price ratio is blocked, the vendor figure passes', () => {
  const derived = checkClaims({
    html: '<p>Robin\'s routing cut the average thread to 58 percent of its old cost.</p>',
    sources: [LANGCHAIN],
  });
  assert.ok(ids(derived).includes('numeric-derived'), 'derived ratio is caught');
  assert.ok(derived.blocking, 'a derived figure blocks publishing');
  const v = derived.violations.find((x) => x.id === 'numeric-derived');
  assert.match(v.detail, /quoted from a cited source/);
  assert.equal(v.claim, '58 percent');

  const quoted = checkClaims({
    html: '<p>The average cost per thread went from $1.94 to $1.13, and LangChain reports a 42% cut.</p>',
    sources: [LANGCHAIN],
  });
  assert.ok(!quoted.blocking, 'figures the source states are allowed');
  assert.ok(quoted.passes.some((p) => p.id === 'numeric-quoted'));
});

test('failure mode 1: a figure absent from every source is blocked', () => {
  const result = checkClaims({
    html: '<p>The router now handles 12,000 requests a day.</p>',
    sources: [LANGCHAIN],
  });
  assert.ok(ids(result).includes('numeric-not-in-source'));
  assert.ok(result.blocking);
});

test('failure mode 1: without source text the figure is loudly flagged, not silently passed', () => {
  const result = checkClaims({
    html: '<p>The router handles 12,000 requests a day <a href="https://www.langchain.com/blog/second-frontier-of-intelligence">LangChain</a>.</p>',
    sources: [{ url: LANGCHAIN.url, title: LANGCHAIN.title }],
  });
  assert.ok(ids(result).includes('numeric-unverified'));
  assert.equal(result.blocking, false, 'a missing source text is a flag, not a block');
  assert.equal(result.sourceMode, 'links');
  assert.ok(result.flagCount >= 1);
});

// ---------------------------------------------------------------------------
// Failure mode 2: a threshold with the wrong trigger
// ---------------------------------------------------------------------------

test('failure mode 2: a threshold with no trigger is blocked', () => {
  const result = checkClaims({
    html: '<p>Google deindexes any blog with fewer than 500 words.</p>',
    sources: [BLOGGER],
  });
  assert.ok(ids(result).includes('threshold-no-trigger'));
  assert.ok(result.blocking);
  const v = result.violations.find((x) => x.id === 'threshold-no-trigger');
  assert.match(v.detail, /what triggers it/);
});

test('failure mode 2: the source trigger passes, an invented threshold is blocked', () => {
  const source = {
    url: 'https://example.com/rate-limits',
    title: 'Rate limits',
    text: 'Requests are rejected when the payload exceeds 1,000 tokens.',
  };
  const result = checkClaims({
    html: '<p>Requests are rejected when the payload exceeds 1,000 tokens.</p>',
    sources: [source],
  });
  assert.ok(!result.blocking, `unexpected blocks: ${blocks(result).map((v) => v.id).join(', ')}`);
  assert.ok(result.passes.some((p) => p.id === 'threshold-attributed'));

  const invented = checkClaims({
    html: '<p>Blogger removes blogs when a post gets fewer than 500 readers.</p>',
    sources: [BLOGGER],
  });
  assert.ok(ids(invented).includes('threshold-unsourced'), 'a threshold the source does not contain is caught');
  assert.ok(invented.blocking);
});

test('failure mode 2: the same number with a different trigger is a mismatch', () => {
  const source = {
    url: 'https://example.com/rate-limits',
    title: 'Rate limits',
    text: 'Requests are rejected when the payload exceeds 1,000 tokens.',
  };
  const result = checkClaims({
    html: '<p>Requests are rejected when the response takes more than 1,000 tokens.</p>',
    sources: [source],
  });
  assert.ok(ids(result).includes('threshold-trigger-mismatch'), `got ${ids(result).join(', ')}`);
  const v = result.violations.find((x) => x.id === 'threshold-trigger-mismatch');
  assert.ok(v.evidence[0].quote.includes('payload'), 'the source wording is shown next to the claim');
});

// ---------------------------------------------------------------------------
// Failure mode 3: two findings welded into a causal claim
// ---------------------------------------------------------------------------

test('failure mode 3: a causal claim the source does not make is blocked', () => {
  const source = {
    url: LANGCHAIN.url,
    title: LANGCHAIN.title,
    text: 'We cut the average cost per thread by 42%. Most requests now go to a cheaper model called Jev.',
  };
  const result = checkClaims({
    html: '<p>Costs fell 42 percent because most requests now go to a cheaper model.</p>',
    sources: [source],
  });
  assert.ok(ids(result).includes('causal-join-no-source'), `got ${ids(result).join(', ')}`);
  assert.ok(result.blocking);
});

test('failure mode 3: the same claim passes when a source states the join', () => {
  const source = {
    url: LANGCHAIN.url,
    title: LANGCHAIN.title,
    text: 'We cut the average cost per thread by 42% because the router sends most requests to a cheaper model.',
  };
  const result = checkClaims({
    html: '<p>Costs fell 42 percent because most requests now go to a cheaper model.</p>',
    sources: [source],
  });
  assert.ok(!result.blocking, `unexpected blocks: ${blocks(result).map((v) => v.id).join(', ')}`);
  assert.ok(result.passes.some((p) => p.id === 'causal-join-sourced'));
});

test('failure mode 3: a sentence citing two sources to make one causal point is blocked', () => {
  const result = checkClaims({
    html: '<p>LangChain\'s routing cut its bill <a href="https://www.langchain.com/blog/second-frontier-of-intelligence">LangChain</a> because OpenAI repriced long context <a href="https://openai.com/api/pricing/">OpenAI</a>.</p>',
    sources: [LANGCHAIN, OPENAI],
  });
  assert.ok(ids(result).includes('causal-join-cross-source'), `got ${ids(result).join(', ')}`);
  assert.ok(result.blocking);
});

// ---------------------------------------------------------------------------
// The deliberate override
// ---------------------------------------------------------------------------

test('a blocking check can be overridden only with a recorded reason', () => {
  const html = '<p>Robin\'s routing cut the average thread to 58 percent of its old cost.</p>';
  const short = checkClaims({ html, sources: [LANGCHAIN], acknowledgement: { acknowledged: true, note: 'ok' } });
  assert.ok(short.blocking, 'a token reason does not clear the block');
  assert.ok(short.acknowledgementError);

  const ack = checkClaims({
    html, sources: [LANGCHAIN],
    acknowledgement: { acknowledged: true, note: 'Vendor confirmed 58 percent in a call; source text is behind a login.' },
  });
  assert.equal(ack.blocking, false);
  assert.ok(ack.ok);
  assert.ok(ack.acknowledgement.note.includes('Vendor confirmed'));
  assert.ok(ack.violations.find((v) => v.id === 'numeric-derived').acknowledged, 'the overridden claim stays on the record');
});

// ---------------------------------------------------------------------------
// The pipeline: publishing refuses, then accepts the override
// ---------------------------------------------------------------------------

let base; let server; let cookie;

async function call(method, p, { body } = {}) {
  const headers = cookie ? { Cookie: cookie } : {};
  let payload;
  if (body !== undefined) { headers['Content-Type'] = 'application/json'; payload = JSON.stringify(body); }
  const res = await fetch(`${base}${p}`, { method, headers, body: payload, redirect: 'manual' });
  const setCookies = typeof res.headers.getSetCookie === 'function' ? res.headers.getSetCookie() : [];
  if (setCookies.length) {
    const kept = new Map((cookie ? cookie.split('; ').map((c) => [c.split('=')[0], c]) : []));
    for (const sc of setCookies) {
      const kv = sc.split(';')[0];
      const name = kv.split('=')[0];
      if (kv.endsWith('=')) kept.delete(name); else kept.set(name, kv);
    }
    cookie = [...kept.values()].join('; ');
  }
  return res;
}

test.before(async () => {
  const app = createApp();
  await new Promise((resolve) => { server = app.listen(0, resolve); });
  base = `http://127.0.0.1:${server.address().port}`;
  const start = await call('GET', '/auth/google');
  const cb = new URL(start.headers.get('location'));
  const cbRes = await call('GET', cb.pathname + cb.search);
  cookie = ((cbRes.headers.getSetCookie && cbRes.headers.getSetCookie()) || [])
    .map((s) => s.split(';')[0]).filter((s) => s.startsWith('sid=')).join('; ') || cookie;
});
test.after(() => server && server.close());

test('publishing is refused while a claim is blocked, and the check comes back with it', async () => {
  const blogs = await (await call('GET', '/api/blogs')).json();
  const blogId = blogs.items[0].id;
  const body = {
    blogId,
    title: 'What LangChain\'s 42% Cut Shows',
    html: '<p>Robin\'s routing cut the average thread to 58 percent of its old cost.</p>',
    mode: 'publish',
    sources: [LANGCHAIN],
  };
  const blocked = await call('POST', '/api/publish-now', { body });
  assert.equal(blocked.status, 409);
  const data = await blocked.json();
  assert.equal(data.error, 'claims_blocked');
  assert.ok(data.check.violations.some((v) => v.id === 'numeric-derived'));

  const cleared = await call('POST', '/api/publish-now', {
    body: { ...body, claimReview: { acknowledged: true, note: 'Vendor confirmed the 58 percent ratio directly; source is behind a login.' } },
  });
  assert.equal(cleared.status, 200);
  const done = await cleared.json();
  assert.equal(done.claims.acknowledged, true);
  assert.equal(done.claims.blockingCount, 1, 'the overridden claim is still recorded');
});

test('the check endpoint serves the editor panel', async () => {
  const res = await call('POST', '/api/claims/check', {
    body: { title: 'A post', html: '<p>The average cost per thread went from $1.94 to $1.13.</p>', sources: [LANGCHAIN] },
  });
  assert.equal(res.status, 200);
  const data = await res.json();
  assert.equal(data.blocking, false);
  assert.equal(data.stats.numericQuoted, 2);
});

// A figure quoted verbatim from a cited source is not a manufactured threshold. The
// gate blocked three drafts of a money story over quoted amounts, which teaches the
// writer to reword true numbers instead of checking them.
test('a money figure quoted from the source passes even with no trigger wording', () => {
  const source = {
    url: 'https://www.gov.uk/example',
    title: 'AI Hardware Plan',
    text: 'This builds on the £1.1 billion AI Hardware Plan, which has delivered more than £300 million of investment in six months.',
  };
  const result = checkClaims({
    html: '<p>The vehicle is the AI Hardware Plan: a programme the release sizes at <strong>£1.1 billion</strong>, and which it says has delivered investment of more than <strong>£300 million</strong> in its first six months.</p>',
    sources: [source],
  });
  assert.ok(!result.blocking, `unexpected blocks: ${blocks(result).map((v) => v.id).join(', ')}`);
  assert.ok(!ids(result).includes('threshold-no-trigger'), 'a quoted amount is not an invented threshold');
});

test('a money figure the source never states is still blocked', () => {
  const source = {
    url: 'https://www.gov.uk/example',
    title: 'AI Hardware Plan',
    text: 'This builds on the £1.1 billion AI Hardware Plan, which has delivered more than £300 million of investment in six months.',
  };
  const result = checkClaims({
    html: '<p>The programme is capped at £4.7 billion in total.</p>',
    sources: [source],
  });
  assert.ok(result.blocking, 'a figure absent from every source is not waved through');
});

test('a derived ratio is still blocked even when both source figures are quoted', () => {
  const source = {
    url: 'https://example.com/pricing',
    title: 'Pricing',
    text: 'Output costs $40 per million tokens on the old model and $60 per million tokens on the new one.',
  };
  const result = checkClaims({
    html: '<p>Output went from $40 to $60 per million tokens, a 50 percent rise.</p>',
    sources: [source],
  });
  assert.ok(result.blocking, 'arithmetic the writer did is still caught');
  assert.ok(ids(result).some((id) => id.startsWith('numeric')), `got ${ids(result).join(', ')}`);
});
