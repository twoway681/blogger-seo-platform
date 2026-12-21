'use strict';
// A publish request has to end with a live post. On 21 December a Setve piece was saved as a
// Blogger draft, and the four publish attempts after it each PATCHed that draft: the record
// said published, the URL on it was the blog's home page, and the blog had nothing. The record
// side was fixed that evening; this file pins the write side.
//
// Three rules, one test each:
//   - a publish never leaves a draft: if Blogger holds the piece as a draft, it is published;
//   - a draft save never writes to a page that is already on the blog;
//   - a dry run never writes, whatever the caller calls it.

const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');

process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'bsp-write-'));
process.env.PROVIDER = 'fake';
process.env.PUBLISH_MODE = 'dry_run';

const { createApp } = require('../server/index');
const fake = require('../server/blogger/fakeProvider');
const { bloggerPostState, heldAsDraft } = require('../server/routes/api');

let base; let server; let cookie;

async function call(method, p, { body } = {}) {
  const headers = cookie ? { Cookie: cookie } : {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const res = await fetch(`${base}${p}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body), redirect: 'manual' });
  const setCookies = typeof res.headers.getSetCookie === 'function' ? res.headers.getSetCookie() : [];
  if (setCookies.length) {
    const kept = new Map((cookie ? cookie.split('; ') : []).map((c) => [c.split('=')[0], c]));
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

const IMG = 'https://source.example/press/hero.png';
const PASSAGE = 'The release notes state the model serves 1,250 tokens per second on a single H100.';
const SOURCE = { url: 'https://source.example/vendor', title: 'Vendor page', text: PASSAGE };
const BODY = '<p>The model serves 1,250 tokens per second on a single H100.</p>'
  + `<figure><img src="${IMG}" alt="The vendor's throughput chart"></figure>`
  + '<h2>Throughput</h2><p>The figure comes from the release notes.</p>'
  + '<h2>What it means</h2><p>A single card, not a cluster.</p>'
  + '<p>Sources: <a href="https://source.example/vendor">Vendor page</a>.</p>';
const IMAGE_SOURCE = { url: IMG, credit: 'Vendor press kit' };

async function newDraft(title) {
  const created = await call('POST', '/api/posts', { body: { blogId: 'fake-blog-1', title } });
  const post = await created.json();
  const saved = await call('PUT', `/api/posts/${post.id}`, {
    body: { html: BODY, metaDescription: 'What a single H100 serves, from the release notes.', focusKeyword: 'throughput', labels: ['AI'] },
  });
  assert.equal(saved.status, 200);
  return post.id;
}

const publish = (id, extra = {}) => call('POST', `/api/posts/${id}/publish`, {
  body: { mode: 'publish', sources: [SOURCE], imageSource: IMAGE_SOURCE, ...extra },
});

test('what Blogger is holding: status first, then the url', () => {
  assert.equal(bloggerPostState({ status: 'DRAFT', url: 'https://b.blogspot.com/' }), 'draft');
  assert.equal(bloggerPostState({ status: 'LIVE', url: 'https://b.blogspot.com/2026/12/x.html' }), 'live');
  assert.equal(bloggerPostState({ status: 'SCHEDULED' }), 'scheduled');
  // No status on the resource: the url is the signal, and the blog home is not a post.
  assert.equal(bloggerPostState({ url: 'https://b.blogspot.com/' }), 'draft');
  assert.equal(bloggerPostState({ url: 'https://b.blogspot.com/2026/12/x.html' }), 'live');
  assert.equal(bloggerPostState({}), 'unknown');
  assert.equal(bloggerPostState(null), 'unknown');
});

test('a save draft records a draft with no URL, never the blog home', async () => {
  const id = await newDraft('A draft, saved on the blog as a draft');
  const res = await call('POST', `/api/posts/${id}/publish`, { body: { mode: 'draft', sources: [SOURCE], imageSource: IMAGE_SOURCE } });
  const out = await res.json();
  assert.equal(res.status, 200);
  assert.equal(out.status, 'draft');
  const rec = await (await call('GET', `/api/posts/${id}`)).json();
  assert.equal(rec.status, 'draft');
  assert.equal(rec.publishedUrl, null, 'a draft has no URL, so the record must not carry one');
  assert.ok(rec.bloggerPostId, 'the Blogger draft id is kept, so publishing can find it');
});

test('publishing a piece Blogger holds as a draft publishes it and returns its permalink', async () => {
  const id = await newDraft('Saved as a draft, then published');
  const draft = await (await call('POST', `/api/posts/${id}/publish`, { body: { mode: 'draft', sources: [SOURCE], imageSource: IMAGE_SOURCE } })).json();
  assert.equal(draft.status, 'draft');
  const before = fake._posts.get(String(draft.result.id));
  assert.equal(before.status, 'DRAFT');

  const res = await publish(id);
  const out = await res.json();
  assert.equal(res.status, 200, JSON.stringify(out));
  assert.equal(out.status, 'published');
  assert.equal(out.publishedFromDraft, true, 'the publish had to publish a draft, and says so');
  assert.match(out.result.url, /\/\d{4}\/\d{2}\/.+\.html$/, 'a public post URL, not the blog home');
  assert.equal(fake._posts.get(String(draft.result.id)).status, 'LIVE');

  const rec = await (await call('GET', `/api/posts/${id}`)).json();
  assert.equal(rec.status, 'published');
  assert.equal(rec.publishedUrl, out.result.url);
});

test('a fresh publish inserts a live post, and never asks for a draft', async () => {
  const id = await newDraft('Published straight from the editor');
  const out = await (await publish(id)).json();
  assert.equal(out.status, 'published');
  assert.equal(out.publishedFromDraft, undefined);
  assert.match(out.result.url, /\/\d{4}\/\d{2}\/.+\.html$/);
  assert.equal(fake._posts.get(String(out.result.id)).status, 'LIVE');
});

test('saving a draft of a published piece does not touch the page', async () => {
  const id = await newDraft('Live, then edited');
  const live = await (await publish(id)).json();
  assert.equal(live.status, 'published');
  const before = fake._posts.get(String(live.result.id));
  const beforeBody = before.content;

  // The writer keeps working on the local draft after it is live.
  await call('PUT', `/api/posts/${id}`, { body: { html: BODY + '<p>An addition that is not on the blog yet.</p>' } });
  const res = await call('POST', `/api/posts/${id}/publish`, { body: { mode: 'draft', sources: [SOURCE], imageSource: IMAGE_SOURCE } });
  const out = await res.json();
  assert.equal(res.status, 200);
  assert.equal(out.savedLocally, true);
  assert.equal(fake._posts.get(String(live.result.id)).content, beforeBody, 'the live page was not rewritten');

  const rec = await (await call('GET', `/api/posts/${id}`)).json();
  assert.equal(rec.status, 'published', 'a draft save does not demote a live page');
  assert.equal(rec.publishedUrl, live.result.url);
});

test('a dry run sends nothing, and a mode nobody defined is refused', async () => {
  const id = await newDraft('Dry run, and an unknown mode');
  const countBefore = fake._posts.size;
  const dry = await (await call('POST', `/api/posts/${id}/publish`, { body: { mode: 'dry_run', sources: [SOURCE], imageSource: IMAGE_SOURCE } })).json();
  assert.equal(dry.dryRun, true);
  assert.equal(dry.status, 'live_dry_run');
  assert.equal(fake._posts.size, countBefore, 'a dry run must not create a post');

  const bogus = await call('POST', `/api/posts/${id}/publish`, { body: { mode: 'publishish' } });
  assert.equal(bogus.status, 400);
  assert.equal((await bogus.json()).error, 'invalid_mode');
  assert.equal(fake._posts.size, countBefore, 'a refused mode must not publish either');
});

test('a held-as-draft result is still recognised by the old URL rule', () => {
  // The 18 December rows and their test depend on this shape staying true.
  assert.equal(heldAsDraft({ id: '1', url: 'https://setveguides.blogspot.com/' }), true);
  assert.equal(heldAsDraft({ id: '1', url: 'https://setveguides.blogspot.com/2026/12/x.html' }), false);
});

test('a post imported from Blogger keeps a draft record, so the desks can see it', async () => {
  // The AI Pulse Mistral piece was live with a ledger row and no draft record: it was published
  // through Blogger's own editor, and the ledger sync only wrote a row. The record is kept now.
  const ledger = require('../server/ledger');
  const drafts = require('../server/posts/repo');
  const item = {
    id: '1054212147329473092',
    title: 'Mistral 5 Nano and Flash: 95B and 422B, Priced per Token',
    url: 'https://blogsmithai.blogspot.com/2026/12/mistral-5-nano-and-flash-95b-and-422b.html',
    published: '2026-12-21T14:20:40.000Z',
    content: '<p>A live piece published outside the app.</p>',
    labels: ['AI'],
  };
  const userId = 'user_sync_check';
  const kept = await ledger.keepDraftRecord({ userId, blogId: '5027043118126177881', item, bloggerPostId: item.id, url: item.url });
  assert.ok(kept && kept.id, 'a record was created');
  assert.equal(kept.status, 'published');
  assert.equal(kept.bloggerPostId, item.id);
  assert.equal(kept.publishedUrl, item.url);
  assert.match(kept.html, /published outside the app/);

  const again = await ledger.keepDraftRecord({ userId, blogId: '5027043118126177881', item, bloggerPostId: item.id, url: item.url });
  assert.equal(again, null, 'a second sync does not make a second record');
  const rows = await drafts.listForBlog(userId, '5027043118126177881');
  assert.equal(rows.length, 1);
});
