'use strict';
// One photograph, two file names.
//
// The image pipeline stores what it makes as <slug>-<content hash>-<width>w.webp and runs again on
// each publish, so the hero a piece was uploaded with comes back re-encoded under a second hash.
// The record kept the upload's name and the saved body carried the newest one, and the publish gate
// - comparing the two as strings - refused a piece whose picture had not changed at all. It blocked
// the first Setve Guides piece of 22 December with exactly that pair of names.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');

process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'bsp-imgvariant-'));
process.env.PROVIDER = 'fake';
process.env.PUBLISH_MODE = 'dry_run';

const { runPublishGate, checkImage } = require('../server/publish/gate');
const { sameImage, syncImageSource, imageIdentity } = require('../server/publish/image-identity');
const { createApp } = require('../server/index');

const UPLOAD = 'https://store.public.blob.vercel-storage.com/poe2-four-mornings-7c8987ba4f36ca20-1000w.webp';
const REOPTIMIZED = 'https://store.public.blob.vercel-storage.com/poe2-four-mornings-7c8987ba4f36ca20-1000w-910bb446133fdd1e-1000w.webp';
const OTHER = 'https://cdn.publisher.example/other-game-hero.jpg';
const CREDIT = 'Grinding Gear Games, from the Path of Exile 2 press kit';
const DESCRIPTION = 'Path of Exile 2 four-mornings: what the new league changes for players who only have an hour a night and a slow connection.';

const piece = (hero) => `<p>Lede paragraph.</p>`
  + `<figure><img src="${hero}" alt="A camp at dawn">`
  + `<figcaption>Path of Exile 2. Image: <a href="https://www.pathofexile.com/">Grinding Gear Games</a></figcaption></figure>`
  + '<h2>One</h2><p>Text.</p><h2>Two</h2><p>Text.</p>'
  + '<p><em>By Setve Guides.</em></p><script>/* /api/measure */</script>';

test('the same picture under two variants is one image, and a different picture is not', () => {
  assert.equal(sameImage(UPLOAD, REOPTIMIZED), true);
  assert.equal(imageIdentity(REOPTIMIZED).stem, 'poe2-four-mornings');
  assert.equal(sameImage(UPLOAD, OTHER), false);
  // A rehosted copy lives on our storage under the source file's own name.
  assert.equal(sameImage('https://cdn.publisher.example/poe2-four-mornings.jpg', REOPTIMIZED), true);
  // Two unrelated files that happen to share a short name are not one picture.
  assert.equal(sameImage('https://a.example/hero.jpg', 'https://b.example/hero-0123456789abcdef-1000w.webp'), false);
});

test('the gate accepts a re-optimized variant of the recorded hero', () => {
  const gate = runPublishGate({ title: 'A league for short evenings', html: piece(REOPTIMIZED), content: piece(REOPTIMIZED), imageSource: { url: UPLOAD, credit: CREDIT }, description: DESCRIPTION });
  assert.equal(gate.ok, true, JSON.stringify(gate.failures));
  // A different picture under the old credit is still a refusal.
  const wrong = checkImage({ html: piece(OTHER), imageSource: { url: UPLOAD, credit: CREDIT } });
  assert.equal(wrong[0].rule, 'image-source-mismatch');
});

test('a save records the hero the body carries, and leaves a genuinely different one alone', () => {
  const synced = syncImageSource({ url: UPLOAD, credit: CREDIT }, piece(REOPTIMIZED));
  assert.equal(synced.url, REOPTIMIZED);
  assert.equal(synced.credit, CREDIT, 'the credit is the person\'s, not the pipeline\'s');
  const kept = syncImageSource({ url: UPLOAD, credit: CREDIT }, piece(OTHER));
  assert.equal(kept.url, UPLOAD, 'a mismatch survives the save so the gate can name it');
});

let base; let server; let cookie;
async function call(method, p, { body } = {}) {
  const headers = cookie ? { Cookie: cookie } : {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const res = await fetch(`${base}${p}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body), redirect: 'manual' });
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
  await call('GET', cb.pathname + cb.search);
});
test.after(() => server && server.close());

test('saving the same piece twice still passes the gate the second time, with the hero re-optimized in between', async () => {
  const created = await (await call('POST', '/api/posts', { body: { blogId: 'blog-variant', title: 'A league for short evenings' } })).json();

  // First save: the hero the upload produced, and the record that describes it.
  const first = await call('PUT', `/api/posts/${created.id}`, {
    body: { html: piece(UPLOAD), metaDescription: DESCRIPTION, imageSource: { url: UPLOAD, credit: CREDIT } },
  });
  assert.equal(first.status, 200);
  let record = await (await call('GET', `/api/posts/${created.id}`)).json();
  assert.equal(record.imageSource.url, UPLOAD);

  // The publish path re-encodes the hero, so the body now names the newest variant while the
  // editor still sends the upload's url. This is the second save that used to be refused.
  const second = await call('PUT', `/api/posts/${created.id}`, {
    body: { html: piece(REOPTIMIZED), metaDescription: DESCRIPTION, imageSource: { url: UPLOAD, credit: CREDIT } },
  });
  assert.equal(second.status, 200);
  record = await (await call('GET', `/api/posts/${created.id}`)).json();
  assert.equal(record.imageSource.url, REOPTIMIZED, 'the record follows the page it saved');

  const gate = runPublishGate({
    title: record.title,
    html: record.html,
    content: record.html,
    imageSource: record.imageSource,
    description: record.metaDescription,
  });
  assert.equal(gate.ok, true, JSON.stringify(gate.failures));
});

test('a third save whose body shows a different picture still fails the gate', async () => {
  const created = await (await call('POST', '/api/posts', { body: { blogId: 'blog-variant', title: 'A league for short evenings' } })).json();
  await call('PUT', `/api/posts/${created.id}`, {
    body: { html: piece(UPLOAD), metaDescription: DESCRIPTION, imageSource: { url: UPLOAD, credit: CREDIT } },
  });
  await call('PUT', `/api/posts/${created.id}`, {
    body: { html: piece(OTHER), metaDescription: DESCRIPTION, imageSource: { url: UPLOAD, credit: CREDIT } },
  });
  const record = await (await call('GET', `/api/posts/${created.id}`)).json();
  assert.equal(record.imageSource.url, UPLOAD, 'the save did not paper over a real mismatch');
  const gate = runPublishGate({
    title: record.title,
    html: record.html,
    content: record.html,
    imageSource: record.imageSource,
    description: record.metaDescription,
  });
  assert.ok(gate.failures.some((f) => f.rule === 'image-source-mismatch'), JSON.stringify(gate.failures));
});
