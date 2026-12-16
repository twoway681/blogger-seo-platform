'use strict';
// Topic hubs: one page per lane, rebuilt on publish, plus the link from each post
// back to its hub. The builder is pure, so most of this is exact-output testing;
// the last block drives the real publish route to prove the wiring.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');

const hubs = require('../server/links/hubs');

const lane = hubs.LANES.find((l) => l.key === 'ai');

const posts = [
  {
    title: 'Claude Agents Now Run Inside AWS',
    url: 'https://b.example/2026/12/claude-agents.html',
    published: '2026-12-12T10:00:00.000Z',
    labels: ['AI'],
    content: '<p>The short answer Amazon Bedrock now offers Claude Managed Agents, a managed service that runs the agent harness for you. It is in public preview.</p>',
  },
  {
    title: 'California Orders an AI Emergency Shutoff',
    url: 'https://b.example/2026/12/california-shutoff.html',
    published: '2026-12-11T10:00:00.000Z',
    labels: ['AI'],
    content: '<p>Governor Newsom signed an executive order telling state agencies to prepare an emergency shut-off for dangerous AI systems.</p>',
  },
  {
    title: 'The Cheapest Model Is the One You Do Not Call',
    url: 'https://b.example/2026/12/cheapest-model.html',
    published: '2026-12-13T10:00:00.000Z',
    labels: ['AI', 'AI engineering'],
    content: '<p>A LangChain router sends each request to the cheapest model that can handle it, which cuts spend on long agent runs.</p>',
  },
  {
    title: 'GPT-6.3 Astra: A Critical Cyber Rating and the 272K Price Cliff',
    url: 'https://b.example/2026/12/gpt-63-astra.html',
    published: '2026-12-09T10:00:00.000Z',
    labels: ['AI'],
    content: '<p>The new model carries a critical cyber rating and a price cliff above 272K input tokens.</p>',
  },
  {
    title: 'Nipah in Telangana: Seven Confirmed Cases',
    url: 'https://b.example/2026/12/nipah.html',
    published: '2026-12-10T10:00:00.000Z',
    labels: ['Health', 'India'],
    content: '<p>Seven Nipah cases were confirmed in Telangana, with five deaths.</p>',
  },
];

test('the lane is the Blogger label, matched without case or spacing surprises', () => {
  assert.equal(hubs.laneForLabels(['AI']).key, 'ai');
  assert.equal(hubs.laneForLabels(['ai']).key, 'ai');
  assert.equal(hubs.laneForLabels('AI, Security').key, 'ai');
  assert.equal(hubs.laneForLabels(['Health', 'India']), null);
  assert.equal(hubs.laneForLabels([]), null);
  assert.equal(hubs.laneForLabels(undefined), null);
});

test('an existing hub page is found by its title, not by a guessed URL', () => {
  assert.equal(hubs.laneForPageTitle('AI hub').key, 'ai');
  assert.equal(hubs.laneForPageTitle(' ai  HUB ').key, 'ai');
  assert.equal(hubs.laneForPageTitle('All posts'), null);
});

test('lane posts are filtered by label, newest first, with a readable summary', () => {
  const picked = hubs.pickLanePosts(posts, lane);
  assert.deepEqual(picked.map((p) => p.url), [
    'https://b.example/2026/12/cheapest-model.html',
    'https://b.example/2026/12/claude-agents.html',
    'https://b.example/2026/12/california-shutoff.html',
    'https://b.example/2026/12/gpt-63-astra.html',
  ], 'the Health post is not in the AI lane');
  assert.ok(picked[1].summary.startsWith('Amazon Bedrock now offers'), 'the "short answer" label is not part of the summary');
  assert.ok(!/<|>/.test(picked[1].summary), 'summary is plain text');
});

test('the summary comes from the first real paragraph, not the JSON-LD or stray text', () => {
  const body = '<script type="application/ld+json">{"@type":"BreadcrumbList","name":"AI Pulse"}</script>'
    + '<p>Two stories this week matter more than the noise, and neither one is a new model release.</p>'
    + '<p>Second paragraph.</p>';
  const summary = hubs.summarize(body);
  assert.ok(summary.startsWith('Two stories this week'), summary);
  assert.ok(!summary.includes('BreadcrumbList'));
  assert.ok(!summary.includes('<'));
});

test('long summaries are cut on a word boundary, not mid-word', () => {
  const long = `<p>${'word '.repeat(80)}</p>`;
  const out = hubs.summarize(long, 60);
  assert.ok(out.length <= 61, `length ${out.length}`);
  assert.ok(out.endsWith('\u2026'));
  assert.ok(!out.includes('  '));
});

test('the newest posts lead the page, the rest sit under their theme', () => {
  const groups = hubs.groupPosts(hubs.pickLanePosts(posts, lane), lane, { latestCount: 1 });
  assert.equal(groups[0].name, 'Latest');
  assert.deepEqual(groups[0].posts.map((p) => p.url), ['https://b.example/2026/12/cheapest-model.html']);
  const safety = groups.find((g) => g.name === 'Safety, security and policy');
  assert.ok(safety, 'the shutoff order lands in safety');
  assert.deepEqual(safety.posts.map((p) => p.url), [
    'https://b.example/2026/12/california-shutoff.html',
    'https://b.example/2026/12/gpt-63-astra.html',
  ]);
  const agents = groups.find((g) => g.name === 'Agents and tooling');
  assert.ok(agents, 'the Bedrock story lands in agents');
  assert.deepEqual(agents.posts.map((p) => p.url), ['https://b.example/2026/12/claude-agents.html']);
});

test('a post matching no theme is still listed, never dropped', () => {
  const odd = [{
    title: 'What a model release does to a newsroom',
    url: 'https://b.example/2026/12/newsroom.html',
    published: '2026-12-09T10:00:00.000Z',
    labels: ['AI'],
    content: '<p>Editors are rewriting their desks around a tool nobody asked for.</p>',
  }];
  const groups = hubs.groupPosts(odd, lane, { latestCount: 0 });
  assert.equal(groups.length, 1);
  assert.equal(groups[0].name, 'More in the lane');
  assert.equal(groups[0].posts[0].url, 'https://b.example/2026/12/newsroom.html');
});

test('the intro names the blog it belongs to', () => {
  const html = hubs.buildHubHtml({ lane, posts: hubs.pickLanePosts(posts, lane), blogUrl: 'https://b.example/', blogName: 'AI Pulse' });
  assert.ok(html.includes('AI Pulse writes about AI models'));
  assert.ok(!html.includes('{blog}'));
});

test('the hub page links every post, names its sections, and carries an ItemList', () => {
  const lanePosts = hubs.pickLanePosts(posts, lane);
  const html = hubs.buildHubHtml({ lane, posts: lanePosts, blogUrl: 'https://b.example/', updatedAt: '2026-12-14T10:00:00.000Z' });
  for (const post of lanePosts) assert.ok(html.includes(`href="${post.url}"`), `missing ${post.url}`);
  assert.ok(!html.includes('nipah'), 'a Health story is never on the AI hub');
  assert.ok(html.includes('<h2>Safety, security and policy</h2>'));
  assert.ok(!html.includes('All stories by date'), 'no second chronological list: every story appears once');
  for (const post of lanePosts) {
    const occurrences = html.split(`href="${post.url}"`).length - 1;
    assert.equal(occurrences, 1, `${post.url} is listed ${occurrences} times on the hub`);
  }
  assert.ok(html.includes('Updated Dec 14, 2026'));
  assert.ok(html.includes('/p/all-posts.html'), 'links the full archive');
  const schema = JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
  assert.equal(schema['@type'], 'CollectionPage');
  assert.equal(schema.mainEntity['@type'], 'ItemList');
  assert.equal(schema.mainEntity.numberOfItems, lanePosts.length);
  assert.deepEqual(schema.mainEntity.itemListElement.map((i) => i.url), lanePosts.map((p) => p.url));
});

test('the hub page has no fixed pixel width, so it can read at 360px', () => {
  const html = hubs.buildHubHtml({ lane, posts: hubs.pickLanePosts(posts, lane), blogUrl: 'https://b.example/' });
  assert.ok(!/width\s*:\s*\d/.test(html), 'no fixed widths');
  assert.ok(!/<table/i.test(html), 'no table layout');
  assert.ok(!/<div/i.test(html), 'no block wrappers the theme has to style');
  assert.ok(!/<style/i.test(html), 'Blogger strips style blocks; inline only');
});

test('titles and summaries are escaped, so a quote cannot break the page', () => {
  const nasty = [{
    title: 'Why "quoted" <script>alert(1)</script> titles break things',
    url: 'https://b.example/2026/12/nasty.html',
    published: '2026-12-14T10:00:00.000Z',
    labels: ['AI'],
    content: '<p>An &amp; ampersand, a <strong>bold</strong> word and a "quote".</p>',
  }];
  const html = hubs.buildHubHtml({ lane, posts: hubs.pickLanePosts(nasty, lane), blogUrl: 'https://b.example/' });
  assert.ok(!html.includes('<script>alert(1)</script>'));
  assert.ok(html.includes('&quot;quoted&quot;'));
  assert.ok(html.includes('An &amp; ampersand'));
});

test('the hub link is added once and never stacked on a re-publish', () => {
  const url = 'https://b.example/p/ai-hub.html';
  const first = hubs.withHubLine('<p>Body.</p>', lane, url);
  assert.equal(first.added, true);
  assert.ok(first.html.includes(hubs.HUB_MARKER));
  assert.ok(first.html.includes(`href="${url}"`));
  const second = hubs.withHubLine(first.html, lane, url);
  assert.equal(second.added, false);
  assert.equal(second.html, first.html);
  assert.equal(hubs.withHubLine('<p>Body.</p>', null, url).added, false, 'no lane, no link');
  assert.equal(hubs.withHubLine('<p>Body.</p>', lane, null).added, false, 'no URL, no guessed link');
});

// --- The publish route, with a controllable provider -------------------------
process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'bsp-hubs-'));
process.env.PROVIDER = 'fake';
process.env.PUBLISH_MODE = 'dry_run';

const provider = require('../server/blogger/provider');
const { createApp } = require('../server/index');

const store = {
  posts: [],
  pages: [],
  updates: [],
};

provider.listPosts = async () => ({ items: store.posts });
provider.listPages = async () => ({ items: store.pages });
provider.insertPage = async (user, blogId, payload) => {
  const page = { id: `pg-${store.pages.length + 1}`, title: payload.title, content: payload.content, url: `https://b.example/p/${(payload.title || 'page').toLowerCase().replace(/[^a-z0-9]+/g, '-')}.html` };
  store.pages.push(page);
  return { ...page };
};
provider.updatePage = async (user, blogId, id, payload) => {
  const page = store.pages.find((p) => p.id === id);
  page.title = payload.title;
  page.content = payload.content;
  return { ...page };
};
// Real Blogger includes the new post in the next posts.list call; the store does too.
let published = 0;
provider.insertPost = async (user, blogId, payload) => {
  published += 1;
  const post = {
    id: `post-${published}`,
    kind: 'blogger#post',
    title: payload.title,
    content: payload.content,
    labels: payload.labels,
    status: 'LIVE',
    published: new Date().toISOString(),
    url: `https://b.example/2026/12/new-ai-story-${published}.html`,
  };
  store.posts = [post, ...store.posts];
  return post;
};
provider.updatePost = async (user, blogId, id, payload) => {
  store.updates.push(payload.content);
  return { id };
};

let base;
let server;
let cookie;

async function call(method, p, body) {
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
  await call('GET', '/api/blogs');
});
test.after(() => server && server.close());

test('publishing the first AI post creates the hub and links the post back to it', async () => {
  const res = await call('POST', '/api/publish-now', {
    blogId: 'fake-blog-1',
    title: 'A new AI story about agent pricing',
    html: '<p>An agent ran a long task on the cheapest model that could finish it, and the bill stayed small.</p>',
    metaDescription: 'An agent routed to the cheapest capable model keeps a long task cheap.',
    focusKeyword: 'agent pricing',
    labels: ['AI'],
    mode: 'publish',
  });
  const body = await res.json();
  assert.equal(res.status, 200, JSON.stringify(body));
  const created = body.hubs.find((h) => h.lane === 'ai');
  assert.equal(created.status, 'created', 'the hub page did not exist before this publish');
  assert.equal(created.url, 'https://b.example/p/ai-hub.html');
  const aiHub = store.pages.find((pg) => pg.title === 'AI hub');
  assert.ok(aiHub, 'an AI hub page was created');
  assert.ok(aiHub.content.includes('A new AI story about agent pricing'), 'the new post is on the hub');
  // The hub did not exist when the post was composed, so the link lands on the post
  // in the post-publish update rather than in the payload.
  assert.equal(body.hubLine.status, 'page_missing');
  assert.equal(body.hubLine.added, true);
  const lastUpdate = store.updates[store.updates.length - 1];
  assert.ok(lastUpdate.includes(hubs.HUB_MARKER), 'hub line written after the post existed');
  assert.ok(lastUpdate.includes('https://b.example/p/ai-hub.html'));
  assert.ok(lastUpdate.includes('"@type":"BreadcrumbList"'), 'breadcrumb still written in the same update');
});

test('the next AI publish links its hub in the payload and refreshes the page', async () => {
  store.posts = [
    { title: 'A new AI story about agent pricing', url: 'https://b.example/2026/12/new-ai-story.html', published: '2026-12-14T09:00:00.000Z', labels: ['AI'], content: '<p>An agent ran a long task on the cheapest model that could finish it.</p>' },
  ];
  store.updates.length = 0;
  const res = await call('POST', '/api/publish-now', {
    blogId: 'fake-blog-1',
    title: 'Another AI story about model pricing',
    html: '<p>A second story about model pricing and the tokens a long task burns.</p>',
    metaDescription: 'A second story about model pricing.',
    focusKeyword: 'model pricing',
    labels: ['AI'],
    mode: 'publish',
  });
  const body = await res.json();
  assert.equal(res.status, 200, JSON.stringify(body));
  const synced = body.hubs.find((h) => h.lane === 'ai');
  assert.equal(synced.status, 'updated');
  assert.equal(synced.posts, 2, 'both AI posts are on the hub after this publish');
  assert.equal(body.hubLine.status, 'linked', 'the existing hub URL goes into the composed payload');
  const lastUpdate = store.updates[store.updates.length - 1] || '';
  assert.equal(lastUpdate.split(hubs.HUB_MARKER).length - 1, 1, 'the hub line is on the post exactly once');
  assert.equal(body.hubLine.added, false, 'nothing left to add after the payload');
});

test('a post outside every lane gets no hub link', async () => {
  store.updates.length = 0;
  const res = await call('POST', '/api/publish-now', {
    blogId: 'fake-blog-1',
    title: 'Nipah in Telangana: seven confirmed cases',
    html: '<p>Seven Nipah cases were confirmed in Telangana this week, five of them fatal.</p>',
    metaDescription: 'Seven Nipah cases in Telangana, five fatal.',
    focusKeyword: 'nipah telangana',
    labels: ['Health'],
    mode: 'publish',
  });
  const body = await res.json();
  assert.equal(res.status, 200, JSON.stringify(body));
  assert.equal(body.hubLine.status, 'no_lane');
  assert.equal(store.updates.length, 1, 'only the breadcrumb update');
  assert.ok(!store.updates[0].includes(hubs.HUB_MARKER));
});

// The hub must not lose stories because a label did not stick. A post that carries
// the lane line the publish path writes into its body belongs to the lane even when
// its labels are empty - that is what happened on the blog: eight AI posts with no
// label, and a hub that listed one story.
test('a post with no label but the lane line still counts', () => {
  const lane = hubs.LANES[0];
  const withLine = {
    title: 'An old AI story',
    url: 'https://b.example/2026/12/old-ai-story.html',
    published: '2026-12-12T09:30:00+05:30',
    labels: [],
    content: '<p>Body.</p><!-- blogsmith:hub --><p>Filed in the AI lane. The AI hub collects every AI story on this blog.</p>',
  };
  const noLine = {
    title: 'A post about gardening',
    url: 'https://b.example/2026/12/gardening.html',
    published: '2026-12-12T09:30:00+05:30',
    labels: [],
    content: '<p>Tomatoes.</p>',
  };
  const picked = hubs.pickLanePosts([withLine, noLine], lane);
  assert.deepEqual(picked.map((p) => p.url), ['https://b.example/2026/12/old-ai-story.html']);
});

// A fresh instance has no blogs row. The hub routes used to answer blog_not_found
// there, which is the same "works only because one box has a row" bug as the ledger.
test('the hub sync route creates the blog row instead of failing on a fresh instance', async () => {
  const { DatabaseSync } = require('node:sqlite');
  const db = new DatabaseSync(process.env.DATA_DIR + '/app.db');
  db.prepare('DELETE FROM blogs WHERE id = ?').run('fake-blog-1');
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM blogs WHERE id = ?').get('fake-blog-1').n, 0);
  const res = await call('POST', '/api/blogs/fake-blog-1/hubs/sync');
  const body = await res.json();
  assert.equal(res.status, 200, JSON.stringify(body).slice(0, 200));
  assert.ok(body.hubs && body.hubs.length, 'a hub result came back');
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM blogs WHERE id = ?').get('fake-blog-1').n, 1, 'the row was created');
});
