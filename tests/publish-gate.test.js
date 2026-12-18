'use strict';
// The publish gate is where the desk's rules stop being advice. Every rule here has already
// failed once on the live blog: a stock photo on three posts, a headline claiming a payment the
// body called pending, a missing byline, a missing beacon.
const test = require('node:test');
const assert = require('node:assert');
const { runPublishGate, checkImage, checkHeadline, checkStructure } = require('../server/publish/gate');

const GOOD_IMG = 'https://storage.googleapis.com/gweb-uniblog-publish-prod/images/settings.webp';
const body = (img = GOOD_IMG) => `<p>Lede.</p><figure><img src="${img}" alt="The admin panel"></figure>`
  + '<h2>One</h2><p>Text.</p><h2>Two</h2><p>Text.</p>';
const composed = () => body() + '<p><em>By AI Pulse.</em></p><script>/* /api/measure */</script>';
const SRC = { url: GOOD_IMG, credit: 'Google', licence: 'press image' };

test('a complete publish passes every rule', () => {
  const out = runPublishGate({ title: 'FTC sets a search rule for schools', html: body(), content: composed(), imageSource: SRC });
  assert.equal(out.ok, true, JSON.stringify(out.failures));
});

test('no image is a refusal, not a default', () => {
  const out = runPublishGate({
    title: 'A title with no picture at all',
    html: '<p>Lede.</p><h2>One</h2><p>x</p><h2>Two</h2><p>y</p>',
    content: composed(), imageSource: SRC,
  });
  assert.equal(out.ok, false);
  assert.ok(out.failures.some((f) => f.rule === 'image-missing'));
});

test('an image with no recorded source is a refusal', () => {
  assert.equal(checkImage({ html: body() })[0].rule, 'image-source-missing');
});

test('a source that does not match the hero image is a refusal', () => {
  const f = checkImage({ html: body(), imageSource: { url: 'https://example.com/other.jpg', credit: 'X' } });
  assert.equal(f[0].rule, 'image-source-mismatch');
});

test('a stock photograph needs a named reason', () => {
  const stockImg = 'https://upload.wikimedia.org/wikipedia/commons/thumb/9/91/X.jpg/960px-X.jpg';
  const blocked = checkImage({ html: body(stockImg), imageSource: { url: stockImg, credit: 'One Laptop per Child' } });
  assert.ok(blocked.some((f) => f.rule === 'image-stock'));
  const allowed = checkImage({ html: body(stockImg), imageSource: { url: stockImg, credit: 'One Laptop per Child' }, stockReason: 'the classroom is the subject of the piece' });
  assert.equal(allowed.length, 0);
});

test('a headline that claims a completed action over a pending body is refused', () => {
  const f = checkHeadline({ title: 'FTC Makes Google Pay $1 Billion', html: '<p>The proposed order requires a payment once the judge signs it.</p>' });
  assert.equal(f.length, 1);
  assert.equal(f[0].rule, 'headline-claim');
});

test('a question title asserts nothing', () => {
  assert.equal(checkHeadline({ title: 'Who Pays for a $90 Billion Build?', html: '<p>No borrowings were outstanding.</p>' }).length, 0);
});

test('structure: beacon, byline, no H1, two H2s', () => {
  const noByline = checkStructure({ title: 'T', content: '<h2>a</h2><h2>b</h2><script>/api/measure</script>' });
  assert.ok(noByline.some((f) => f.rule === 'structure-byline'));
  const h1 = checkStructure({ title: 'T', content: '<h1>T</h1><h2>a</h2><h2>b</h2><p><em>By AI Pulse.</em></p><script>/api/measure</script>' });
  assert.ok(h1.some((f) => f.rule === 'structure-h1'));
  const noBeacon = checkStructure({ title: 'T', content: '<h2>a</h2><h2>b</h2><p><em>By AI Pulse.</em></p>' });
  assert.ok(noBeacon.some((f) => f.rule === 'structure-beacon'));
  const measureOff = checkStructure({ title: 'T', content: '<h2>a</h2><h2>b</h2><p><em>By AI Pulse.</em></p>', measurementOn: false });
  assert.equal(measureOff.length, 0, 'with measurement off the beacon is not required');
});

test('assertPublishGate: a failure is advisory off the live path and a 409 on it', () => {
  const api = require('../server/routes/api');
  const gate = { ok: false, failures: [{ rule: 'image-missing', message: 'No image in the body.' }] };
  assert.deepEqual(api.assertPublishGate(gate, { blocks: false }).map((f) => f.rule), ['image-missing']);
  let err = null;
  try { api.assertPublishGate(gate, { blocks: true }); } catch (e) { err = e; }
  assert.equal(err.status, 409, 'a live publish is refused');
  assert.equal(err.code, 'publish_gate_blocked');
  assert.match(err.message, /image-missing|No image in the body/);
  assert.deepEqual(err.check.failures, gate.failures, 'the response carries which rule failed');
  assert.deepEqual(api.assertPublishGate({ ok: true, failures: [] }, { blocks: true }), []);
});

test('a logo or wordmark is not a subject image', () => {
  const { runPublishGate } = require('../server/publish/gate');
  const html = '<p>Body</p><img src="https://cdn.example.com/nvidia-logo.png" alt="NVIDIA logo">';
  const blocked = runPublishGate({
    title: 'A title', html, content: html, measurementOn: true,
    imageSource: { url: 'https://cdn.example.com/nvidia-logo.png', credit: 'NVIDIA' },
  });
  assert.ok(blocked.failures.some((f) => f.rule === 'image-wordmark'), 'the wordmark is refused');
  const allowed = runPublishGate({
    title: 'A title', html, content: html, measurementOn: true,
    imageSource: { url: 'https://cdn.example.com/nvidia-logo.png', credit: 'NVIDIA', logoReason: 'the mark is the subject of this piece' },
  });
  assert.ok(!allowed.failures.some((f) => f.rule === 'image-wordmark'), 'a stated reason clears it');
});
