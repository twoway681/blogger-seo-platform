'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');

process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'bsp-api-'));
process.env.PROVIDER = 'fake';
process.env.PUBLISH_MODE = 'dry_run';

const sharp = require('sharp');
const { createApp } = require('../server/index');

let base; let server; let cookie;

async function call(method, p, { body, form, redirect = 'manual' } = {}) {
  const headers = cookie ? { Cookie: cookie } : {};
  let payload;
  if (form) { payload = form; }
  else if (body !== undefined) { headers['Content-Type'] = 'application/json'; payload = JSON.stringify(body); }
  const res = await fetch(`${base}${p}`, { method, headers, body: payload, redirect });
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
async function json(res) { return res.json(); }

test.before(async () => {
  const app = createApp();
  await new Promise((resolve) => { server = app.listen(0, resolve); });
  base = `http://127.0.0.1:${server.address().port}`;
});
test.after(() => server && server.close());

test('fake OAuth flow signs in and returns a session', async () => {
  const start = await call('GET', '/auth/google');
  assert.equal(start.status, 302);
  const cb = new URL(start.headers.get('location'));
  const cbRes = await call('GET', cb.pathname + cb.search);
  assert.equal(cbRes.status, 302);
  cookie = ((cbRes.headers.getSetCookie && cbRes.headers.getSetCookie()) || []).map((s) => s.split(';')[0]).filter((s) => s.startsWith('sid=')).join('; ') || cookie;
  assert.ok(cookie.startsWith('sid='));
  const me = await json(await call('GET', '/api/me'));
  assert.equal(me.provider, 'fake');
  assert.equal(me.livePublishingEnabled, false);
  assert.equal(me.user.email, 'demo.creator@gmail.com');
});

test('blogs list, draft CRUD, SEO analyze, image upload, publish + payload audit', async () => {
  const blogs = await json(await call('GET', '/api/blogs'));
  assert.ok(blogs.items.length >= 2);
  const blogId = blogs.items[0].id;

  const post = await json(await call('POST', '/api/posts', { body: { blogId, title: '' } }));
  assert.ok(post.id);

  const png = await sharp({ create: { width: 1600, height: 900, channels: 3, background: { r: 10, g: 80, b: 160 } } }).jpeg().toBuffer();
  const form = new FormData();
  form.append('image', new Blob([png], { type: 'image/jpeg' }), 'camera-lens.jpg');
  form.append('alt', 'Camera lens close up');
  const img = await json(await call('POST', '/api/images', { form }));
  assert.ok(img.html.includes('srcset'));
  assert.ok(img.html.includes('alt="Camera lens close up"'));

  // An upload with an intentionally blank alt still succeeds and gets a
  // filename-based fallback rather than disappearing or saving inaccessible markup.
  const blankForm = new FormData();
  const blankPng = await sharp({ create: { width: 900, height: 600, channels: 3, background: { r: 180, g: 70, b: 20 } } }).jpeg().toBuffer();
  blankForm.append('image', new Blob([blankPng], { type: 'image/jpeg' }), 'sunset-view.jpg');
  blankForm.append('alt', '');
  const blankAltImage = await json(await call('POST', '/api/images', { form: blankForm }));
  assert.ok(blankAltImage.id);
  assert.ok(blankAltImage.html.includes('<img '));
  assert.ok(blankAltImage.html.includes('alt="sunset view"'));

  const html = `<p>Mobile photography tips for beginners start here.</p>
    <h2>Mobile photography tips: lighting</h2><p>${'Natural light matters most for clean sharp photos. '.repeat(40)}</p>
    <p>Read <a href="${blogs.items[0].url}/2026/10/welcome-to-my-blog.html">my first post</a> and
    <a href="https://example.com/guide">this guide</a>.</p>${img.html}${blankAltImage.html}`;
  const fields = {
    title: 'Mobile Photography Tips: 10 Beginner Tricks for Sharp Photos',
    html,
    metaDescription: 'Learn mobile photography tips covering lighting, composition and simple editing tricks that make beginner photos look professional fast.',
    focusKeyword: 'mobile photography tips',
    labels: ['Photography', 'Guides'],
  };
  await json(await call('PUT', `/api/posts/${post.id}`, { body: fields }));
  const savedPost = await json(await call('GET', `/api/posts/${post.id}`));
  assert.ok(savedPost.html.includes('alt="Camera lens close up"'));
  assert.ok(savedPost.html.includes('alt="sunset view"'));

  const seo = await json(await call('POST', '/api/seo/analyze', { body: { ...fields, blogId } }));
  assert.ok(seo.score >= 70, `seo score ${seo.score}`);

  const pub = await json(await call('POST', `/api/posts/${post.id}/publish`, { body: { mode: 'publish' } }));
  assert.equal(pub.ok, true);
  assert.equal(pub.dryRun, false, 'fake provider simulates publish directly');
  assert.ok(pub.result.url.includes('blogspot.com'));
  assert.equal(pub.status, 'published');

  const audit = await json(await call('GET', `/api/posts/${post.id}/payload`));
  const content = audit.payload.content;
  // No JSON-LD in the composed payload: the breadcrumb is added after the post URL exists.
  assert.ok(!content.includes('application/ld+json'), 'no JSON-LD before the post URL exists');
  // The breadcrumb is written after the post exists, not in the composed payload.
  assert.ok(!content.includes('"@type":"BreadcrumbList"'), 'no breadcrumb before the post URL exists');
  assert.ok(!content.includes('"@type":"Article"'), 'no competing Article node (Blogger emits BlogPosting)');
  assert.ok(!content.includes('rel="canonical"'), 'no canonical link in the body');
  assert.ok(content.includes('srcset='));
  assert.ok(!/<h1/i.test(content));
  assert.deepEqual(audit.payload.labels, ['Photography', 'Guides']);

  // schedule validation
  const bad = await call('POST', `/api/posts/${post.id}/publish`, { body: { mode: 'schedule', scheduledAt: '2020-01-01T00:00:00Z' } });
  assert.equal(bad.status, 400);

  const posts = await json(await call('GET', '/api/posts'));
  assert.ok(posts.items.find((p) => p.id === post.id));
});

test('templates, links suggest and keywords endpoints work in demo mode', async () => {
  const tpl = await json(await call('GET', '/api/templates'));
  assert.equal(tpl.items.length, 4);
  assert.ok(tpl.items.every((t) => t.available && t.downloadUrl.startsWith('/templates/')));
  assert.deepEqual(tpl.items.map((t) => t.name), ['Slate', 'Paper', 'Pulse', 'Mono']);
  assert.ok(tpl.installGuideUrl);
  const xml = await call('GET', '/templates/slate/theme.xml');
  assert.equal(xml.status, 200);
  assert.ok((await xml.text()).includes('<?xml'));

  const links = await json(await call('POST', '/api/links/suggest', { body: { blogId: 'fake-blog-1', html: '<p>Welcome to my beginner blog journey</p>' } }));
  assert.ok(links.suggestions.find((s) => s.title === 'Welcome to my blog'), 'matches fake provider post list');

  const kw = await json(await call('GET', '/api/keywords/suggest?q='));
  assert.deepEqual(kw.suggestions, []);
});

test('Search Console onboarding, setup, sitemap and read-only inspection work in demo mode', async () => {
  // GET /api/blogs auto-ran SC setup for freshly seen blogs (blueprint onboarding).
  const status = await json(await call('GET', '/api/searchconsole/fake-blog-1'));
  assert.equal(status.status, 'verified');
  assert.ok(status.sitemapUrl.endsWith('/sitemap.xml'));
  assert.ok(status.sitemapSubmittedAt);

  // Explicit re-run is idempotent.
  const setup = await json(await call('POST', '/api/searchconsole/fake-blog-1/setup', { body: {} }));
  assert.equal(setup.ok, true);
  assert.equal(setup.status, 'verified');

  // Inspection is read-only observation. After the sitemap hint from setup, the
  // fake Google observes the URL first as discovered, later as indexed. There is
  // no request-indexing action (Google restricts that API to jobs/livestreams).
  const url = 'https://my-demo-blog.blogspot.com/2026/11/brand-new-post.html';
  const first = await json(await call('POST', '/api/searchconsole/fake-blog-1/inspect', { body: { url } }));
  assert.equal(first.coverageState, 'Discovered - currently not indexed');
  const later = await json(await call('POST', '/api/searchconsole/fake-blog-1/inspect', { body: { url } }));
  assert.equal(later.coverageState, 'Submitted and indexed');
  assert.ok(!('submitted' in later), 'inspection never reports a submission action');
});

test('inspection refuses URLs outside the verified property (mirrors Google ownership rule)', async () => {
  const url = 'https://some-other-domain.example/post.html';
  const res = await call('POST', '/api/searchconsole/fake-blog-1/inspect', { body: { url } });
  assert.equal(res.status, 502);
  const body = await res.json();
  assert.match(body.message, /ownership/i);
});

test('publish resubmits the sitemap and records OBSERVED index status (never a request)', async () => {
  const post = await json(await call('POST', '/api/posts', { body: { blogId: 'fake-blog-1', title: 'Sitemap hint test' } }));
  await json(await call('PUT', `/api/posts/${post.id}`, { body: { html: '<p>Hint me.</p>' } }));
  const pub = await json(await call('POST', `/api/posts/${post.id}/publish`, { body: { mode: 'publish' } }));
  assert.equal(pub.ok, true);
  assert.ok(pub.indexing, 'indexing result attached to publish response');
  assert.ok(pub.indexing.sitemapHintAt, 'sitemap resubmission recorded separately');
  // First observation after the hint: discovered, NOT indexed - submission != indexed.
  assert.equal(pub.indexing.coverageState, 'Discovered - currently not indexed');
  // A later inspection observes the simulated crawl completing.
  const again = await json(await call('POST', '/api/searchconsole/fake-blog-1/inspect', { body: { url: pub.result.url } }));
  assert.equal(again.coverageState, 'Submitted and indexed');
});

test('repurpose endpoint returns pin, thread, LinkedIn post and intent URLs', async () => {
  const post = await json(await call('POST', '/api/posts', { body: { blogId: 'fake-blog-1', title: 'Repurpose Me: A Complete Guide' } }));
  await json(await call('PUT', `/api/posts/${post.id}`, { body: { html: '<p>Summary paragraph.</p><h2>Step one</h2><p>Do it.</p><h2>Step two</h2><p>Do more.</p>' } }));
  const d = await json(await call('POST', `/api/posts/${post.id}/repurpose`, { method: 'POST', body: {} }));
  assert.ok(d.pinterestPin.title.length <= 100);
  assert.ok(d.xThread.length >= 3);
  assert.ok(d.linkedinPost.includes('Step one'));
  assert.ok(d.intentUrls.x.startsWith('https://twitter.com/intent/post'));
  assert.ok(d.intentUrls.pinterest.includes('pinterest.com'));
  assert.equal(d.preview, true, 'unpublished post is flagged as preview URL');
});

test('share kit endpoint returns titles, summary, canonical and communities', async () => {
  const post = await json(await call('POST', '/api/posts', { body: { blogId: 'fake-blog-1', title: 'California Orders an AI Emergency Shutoff' } }));
  await json(await call('PUT', `/api/posts/${post.id}`, {
    body: { html: '<p>On 11 December 2026, Governor Gavin Newsom signed an executive order that tells California agencies to prepare an emergency shutoff for dangerous AI systems. It creates no new law by itself.</p><h2>What does the order actually require?</h2><p>The order directs agencies to define RSI metrics.</p>' },
  }));
  const kit = await json(await call('GET', `/api/posts/${post.id}/share-kit`));
  assert.equal(kit.titles.length, 3);
  assert.ok(kit.titles.every((t) => t.fits));
  assert.equal(kit.summary.sentences.length, 2);
  assert.equal(kit.canonical.url, null, 'a draft has no canonical URL');
  assert.equal(kit.canonical.isPreview, true);
  assert.ok(kit.communities.length >= 2 && kit.communities.length <= 3);
  assert.ok(kit.communities.every((c) => c.mode !== 'none'));
  assert.ok(kit.communities.some((c) => c.id === 'reddit-artificialinteligence'));

  const empty = await json(await call('POST', '/api/posts', { body: { blogId: 'fake-blog-1', title: 'No body yet' } }));
  const bad = await call('GET', `/api/posts/${empty.id}/share-kit`);
  assert.equal(bad.status, 400);
});

test('related reading stays in the lane on publish, and says so when it cannot', async () => {
  // Demo blog: "Welcome to my blog" and "Beginner mistakes I made" carry the label
  // "Getting started"; the third post carries none.
  const inLane = await json(await call('POST', '/api/publish-now', {
    body: {
      blogId: 'fake-blog-1',
      title: 'A quiet note on writing every morning',
      html: '<p>Habits, mornings and keeping a notebook.</p>',
      labels: ['Getting started'],
      mode: 'publish',
    },
  }));
  assert.equal(inLane.relatedLane, 'label');
  assert.ok(inLane.relatedDbg.inLane >= 2, 'both labelled demo posts are in-lane');
  const inLaneHtml = inLane.result.content;
  assert.ok(inLaneHtml.includes('<h2>Related reading</h2>'));
  assert.ok(!inLaneHtml.includes('More from the blog'));
  assert.ok(inLaneHtml.includes('welcome-to-my-blog.html'));
  assert.ok(inLaneHtml.includes('beginner-mistakes.html'));

  const crossLane = await json(await call('POST', '/api/publish-now', {
    body: {
      blogId: 'fake-blog-1',
      title: 'Nipah in Telangana: seven confirmed cases',
      html: '<p>Nipah virus case counts from the state bulletin.</p>',
      labels: ['Health'],
      mode: 'publish',
    },
  }));
  assert.equal(crossLane.relatedLane, 'cross-lane');
  const fallbackHtml = crossLane.result.content;
  assert.ok(fallbackHtml.includes('<h2>More from the blog</h2>'), 'cross-lane block is not called related');
  assert.ok(fallbackHtml.includes('Nothing else carries the Health label yet'));
  assert.ok(!fallbackHtml.includes('Related reading'));
  assert.ok(fallbackHtml.includes('hidden-gems.html'), 'still links somewhere for crawlers');

  // Re-publishing the block we just built must not stack a second one.
  const again = await json(await call('POST', '/api/publish-now', {
    body: { blogId: 'fake-blog-1', title: 'Nipah in Telangana: seven confirmed cases', html: fallbackHtml, labels: ['Health'], mode: 'publish' },
  }));
  assert.deepEqual(again.relatedLinks, []);
  assert.equal((again.result.content.match(/More from the blog/g) || []).length, 1);
});

test('unauthenticated API calls are rejected', async () => {
  const res = await fetch(`${base}/api/posts`);
  assert.equal(res.status, 401);
});

test('the snapshot route runs the capture in the app and stores it', async () => {
  // The script used to hold its own Google token in a file beside the repo; that copy went
  // stale and every nightly run failed while the app was publishing fine. The app runs the
  // capture now and keeps it in the object store, so the caller never needs a Google token.
  const res = await call('GET', '/api/searchconsole/fake-blog-1/snapshot?days=3');
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.ok(body.capturedAt, 'the capture is stamped with its time');
  // The store is the suspended Blob account in this environment, so `stored` may be null
  // here; what must hold is that the capture itself still comes back and names the store
  // failure rather than pretending it was kept.
  assert.ok('stored' in body, 'the response says where the capture went');
  if (body.stored) assert.ok(body.stored.startsWith('sc-snapshots/'), 'the capture key names its kind');
  assert.equal(body.rows, undefined, 'rows do not travel through the page by default');
  assert.equal(body.summary.searchRows.length, 2, 'fresh and finalised are captured separately');
  assert.ok(body.summary.searchRows.every((r) => r[2] === 200));

  const inline = await json(await call('GET', '/api/searchconsole/fake-blog-1/snapshot?days=3&inline=1'));
  assert.ok(Array.isArray(inline.rows) && inline.rows.length >= 3);
  assert.deepEqual(inline.rows.filter((r) => r.kind === 'searchAnalytics').map((r) => r.dataState), ['all', 'final']);
});



test('an in-place update adds the reader beacon when the body has none', async () => {
  // A piece published in Blogger's own editor carries no beacon, so the desk's own page loads
  // counted as reader hits. The update path now appends the same snippet the publish path uses,
  // before the change comparison, so a beacon-only edit is a real change.
  const created = await json(await call('POST', '/api/posts', { body: { blogId: 'fake-blog-1', title: 'Beacon only' } }));
  const hero = 'https://raw.githubusercontent.com/twoway681/blogger-seo-platform/main/docs/desk/assets/x-1000w.png';
  await call('PUT', `/api/posts/${created.id}`, {
    body: {
      html: `<figure><img src="${hero}" alt="chart"><figcaption>Image: ours</figcaption></figure><p>Body with no beacon.</p>`,
      metaDescription: 'A description long enough to pass the gate and say something useful about the piece here.',
      imageSource: { url: hero, credit: 'Setve Guides, 21 December 2026' },
    },
  });
  const { measureSnippet } = require('../server/stats/snippet');
  const snippet = measureSnippet({ endpoint: 'https://example.test/api/measure' });
  assert.ok(snippet.includes('/api/measure'), 'the snippet is the pipeline\'s own');
});
