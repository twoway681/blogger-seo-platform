'use strict';
// Reader measurement. The blog has no analytics of its own, so the platform counts
// post views itself: a small inline beacon in the published body posts one request to
// /api/measure, the event lands on Blob in batches, and rollup() turns those into the
// numbers the day-7 report quotes. These tests pin the three things that would make
// the number a lie if they broke: the beacon is in the body exactly once, the event
// carries no identifier beyond a daily hash, and a bot is never counted as a reader.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');

process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'bsp-measure-'));
process.env.PROVIDER = 'fake';
process.env.PUBLISH_MODE = 'dry_run';
delete process.env.BLOB_READ_WRITE_TOKEN;
delete process.env.LEDGER_BLOB_READ_WRITE_TOKEN;
delete process.env.DRAFTS_BLOB_READ_WRITE_TOKEN;
process.env.MEASURE_BLOB_READ_WRITE_TOKEN = 'vercel_blob_rw_test';
process.env.MEASURE_BLOB_ACCESS = 'private';
process.env.MEASURE_HASH_SALT = 'test-salt';
process.env.MEASURE_ENDPOINT = 'https://app.example/api/measure';

const stats = require('../server/stats');
const blob = require('../server/stats/blob');
const { composePostPayload } = require('../server/seo/compose');
const { createApp } = require('../server/index');

const objects = new Map();
let server; let base;

const PHONE_UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1';
const DESKTOP_UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';
const BOT_UA = 'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)';

test.before(async () => {
  blob.__setClient(() => ({
    put: async (pathname, body, options) => {
      objects.set(pathname, { body, options });
      return { pathname, url: `https://blob.example/${pathname}` };
    },
    list: async () => ({ blobs: [...objects.keys()].map((p) => ({ pathname: p, url: `https://blob.example/${p}` })), hasMore: false }),
    get: async (url) => {
      const key = url.replace('https://blob.example/', '');
      if (!objects.has(key)) return { statusCode: 404 };
      return { statusCode: 200, stream: new Response(objects.get(key).body).body };
    },
  }));
  const app = createApp();
  await new Promise((resolve) => { server = app.listen(0, resolve); });
  base = `http://127.0.0.1:${server.address().port}`;
});

test.after(() => {
  stats.__reset();
  server && server.close();
});

function beacon({ path: postPath = '/2026/12/a-post.html', referrer = '', ua = DESKTOP_UA, host = 'blogsmithai.blogspot.com', method = 'POST' } = {}) {
  const qs = new URLSearchParams({ v: '1', h: host, p: postPath, r: referrer });
  return fetch(`${base}/api/measure?${qs.toString()}`, { method, headers: { 'user-agent': ua } });
}

function batches() {
  return [...objects.values()].map((o) => JSON.parse(o.body));
}

// --- the snippet -----------------------------------------------------------

test('a published post carries the beacon exactly once, after the sanitizer', () => {
  const composed = composePostPayload({
    blogId: '1',
    blogUrl: 'https://x.blogspot.com',
    title: 'A post',
    html: '<p>Body text.</p><script>alert(1)</script>',
    canonicalUrl: 'https://x.blogspot.com/2026/12/a-post.html',
    measureEndpoint: 'https://app.example/api/measure',
  });
  const content = composed.payload.content;
  assert.equal(composed.measured, true);
  assert.equal((content.match(/blogsmith:measure/g) || []).length, 1, 'one beacon per body');
  assert.ok(!/alert\(1\)/.test(content), 'the editor script is still stripped');
  assert.ok(content.indexOf('blogsmith:measure') > content.indexOf('Body text'), 'the beacon goes last');
  assert.match(content, /desk=1/, 'the beacon carries the desk flag so the desk\'s own checks are not readers');

  // Re-publishing a body that already carries it must not add a second one.
  const again = composePostPayload({
    blogId: '1', blogUrl: 'https://x.blogspot.com', title: 'A post', html: content,
    canonicalUrl: 'https://x.blogspot.com/2026/12/a-post.html', measureEndpoint: 'https://app.example/api/measure',
  });
  assert.equal((again.payload.content.match(/blogsmith:measure/g) || []).length, 1);

  // MEASURE=off (no endpoint) leaves the body alone.
  const off = composePostPayload({
    blogId: '1', blogUrl: 'https://x.blogspot.com', title: 'A post', html: '<p>Body text.</p>',
    canonicalUrl: 'https://x.blogspot.com/2026/12/a-post.html',
  });
  assert.equal(off.measured, false);
  assert.ok(!/blogsmith:measure/.test(off.payload.content));
});

// --- the endpoint ----------------------------------------------------------

test('the beacon needs no session, and stores no identifier but a daily hash', async () => {
  stats.__reset();
  objects.clear();

  const res = await beacon({ referrer: 'https://news.ycombinator.com/item?id=1', ua: PHONE_UA });
  assert.equal(res.status, 204, 'a reader of the blog has no session here');
  await stats.flush();

  assert.equal(objects.size, 1, 'one batch object per flush, never a shared document');
  const [batch] = batches();
  const [event] = batch.events;
  assert.equal(event.p, '/2026/12/a-post.html');
  assert.equal(event.h, 'blogsmithai.blogspot.com');
  assert.equal(event.r, 'news.ycombinator.com', 'the referrer is reduced to its host');
  assert.equal(event.d, 'mobile');
  assert.equal(event.u.length, 12, 'a truncated daily hash stands in for a cookie');
  assert.ok(!event.b, 'a browser is not a bot');
  assert.ok(!JSON.stringify(batch).includes('iPhone'), 'no user agent is stored');
  assert.ok(!JSON.stringify(batch).includes('id=1'), 'no full referrer URL is stored');
  const put = [...objects.values()][0];
  assert.match(put.options.contentType, /json/);
  assert.equal(put.options.access, 'private', "a reader's view count is the owner's data, not public content");
});

test('a request for something that is not a post page is ignored', async () => {
  stats.__reset();
  objects.clear();
  const res = await beacon({ path: '/' });
  assert.equal(res.status, 204);
  await stats.flush();
  assert.equal(objects.size, 0, 'the snippet only exists in post bodies');
});

test('a crawler is kept, labelled, and never counted as a reader', async () => {
  stats.__reset();
  objects.clear();
  await beacon({ ua: BOT_UA });
  await stats.flush();
  const [event] = batches()[0].events;
  assert.equal(event.b, 1);

  const out = await stats.rollup();
  assert.equal(out.totals.views, 0, 'a bot hit is not a view');
  assert.equal(out.totals.botHits, 1, 'and it is not silently dropped either');
});

test('a page the desk opens with ?desk=1 is a desk hit, never a reader', async () => {
  stats.__reset();
  objects.clear();
  const res = await fetch(`${base}/api/measure?v=1&h=blogsmithai.blogspot.com&p=/2026/12/a-post.html&r=&d=1`, {
    method: 'POST', headers: { 'user-agent': DESKTOP_UA },
  });
  assert.equal(res.status, 204);
  await stats.flush();
  const [event] = batches()[0].events;
  assert.equal(event.k, 1, 'the load is kept and labelled rather than dropped');
  assert.ok(!event.b, 'it is a real browser, not a crawler');

  const out = await stats.rollup();
  assert.equal(out.totals.views, 0, 'the desk checking its own post is not a view');
  assert.equal(out.totals.readers, 0, 'and not a reader-day');
  assert.equal(out.totals.deskHits, 1, 'and it is counted separately');
});

test('a GET works too: the fallback beacon is an image request', async () => {
  stats.__reset();
  objects.clear();
  const res = await beacon({ method: 'GET' });
  assert.equal(res.status, 204);
  await stats.flush();
  assert.equal(batches()[0].events.length, 1);
});

// --- the rollup ------------------------------------------------------------

test('the rollup adds up views, reader-days and per-post rows across batches', async () => {
  stats.__reset();
  objects.clear();
  const mk = (day, p, ip, ua = DESKTOP_UA, c = 'IN', r = '') => stats.buildEvent({
    path: p, referrer: r, ip, ua, country: c, host: 'blogsmithai.blogspot.com', at: new Date(`${day}T10:00:00Z`),
  });

  await blob.putBatch('2026-12-14', {
    v: 1,
    day: '2026-12-14',
    events: [
      mk('2026-12-14', '/2026/12/a.html', '1.1.1.1'),
      mk('2026-12-14', '/2026/12/a.html', '1.1.1.1'),          // same browser, same day: one reader
      mk('2026-12-14', '/2026/12/b.html', '2.2.2.2', BOT_UA),  // a crawler
    ],
  });
  await blob.putBatch('2026-12-15', {
    v: 1,
    day: '2026-12-15',
    events: [mk('2026-12-15', '/2026/12/a.html', '3.3.3.3', PHONE_UA, 'US', 'https://x.com/someone/status/1')],
  });

  const out = await stats.rollup();
  assert.equal(out.available, true);
  assert.equal(out.totals.views, 3);
  assert.equal(out.totals.botHits, 1);
  assert.equal(out.totals.readers, 2, 'one reader-day on each of two days');
  assert.equal(out.totals.countries.IN, 2);
  assert.equal(out.totals.countries.US, 1);
  assert.equal(out.totals.referrers.direct, 2);
  assert.equal(out.totals.referrers['x.com'], 1);

  const postA = out.posts.find((p) => p.path === '/2026/12/a.html');
  assert.equal(postA.views, 3);
  assert.equal(postA.readers, 2);
  assert.equal(out.posts.find((p) => p.path === '/2026/12/b.html'), undefined, 'a post only a crawler opened has no row');

  assert.deepEqual(out.days.map((d) => [d.day, d.views, d.readers]), [['2026-12-14', 2, 1], ['2026-12-15', 1, 1]]);

  // A window cuts the batches it covers and nothing else.
  const windowed = await stats.rollup({ since: '2026-12-15', until: '2026-12-15' });
  assert.equal(windowed.totals.views, 1);
});

test('a window given as a timestamp still includes its own day', async () => {
  stats.__reset();
  objects.clear();
  const mk = (day, p) => stats.buildEvent({
    path: p, referrer: '', ip: '8.8.8.8', ua: DESKTOP_UA, country: 'IN', host: 'blogsmithai.blogspot.com', at: new Date(`${day}T16:00:00Z`),
  });
  await blob.putBatch('2026-12-17', { v: 1, day: '2026-12-17', events: [mk('2026-12-17', '/2026/12/a.html')] });
  await blob.putBatch('2026-12-18', { v: 1, day: '2026-12-18', events: [mk('2026-12-18', '/2026/12/b.html')] });

  // The clean-window read passes a full instant. '2026-12-18' < '2026-12-18T15:00:00Z' as
  // strings, so an uncut bound dropped the whole boundary day.
  const out = await stats.rollup({ since: '2026-12-18T15:00:00Z' });
  assert.equal(out.totals.views, 1, 'the boundary day is inside the window');
  assert.equal(out.days.length, 1);
  assert.equal(out.days[0].day, '2026-12-18');

  const before = await stats.rollup({ until: '2026-12-17T23:00:00Z' });
  assert.equal(before.totals.views, 1, 'and a timestamp upper bound includes its own day too');
  assert.equal(before.days[0].day, '2026-12-17');
});

test('with no store the rollup says so instead of reporting zeros', async () => {
  const saved = process.env.MEASURE_BLOB_READ_WRITE_TOKEN;
  delete process.env.MEASURE_BLOB_READ_WRITE_TOKEN;
  blob.__reset();
  try {
    const out = await stats.rollup();
    assert.equal(out.available, false);
    assert.match(out.note, /no Blob store/);
  } finally {
    process.env.MEASURE_BLOB_READ_WRITE_TOKEN = saved;
    blob.__setClient(() => ({
      put: async (pathname, body, options) => { objects.set(pathname, { body, options }); return { pathname, url: `https://blob.example/${pathname}` }; },
      list: async () => ({ blobs: [...objects.keys()].map((p) => ({ pathname: p, url: `https://blob.example/${p}` })), hasMore: false }),
      get: async (url) => ({ statusCode: 200, stream: new Response(objects.get(url.replace('https://blob.example/', '')).body).body }),
    }));
  }
});

// --- the report ------------------------------------------------------------

test('the report quotes the counter, and names what it cannot see', () => {
  const render = require('../server/report/render');
  const saved = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'reports', '2026-12-19', 'ai-pulse-week-1-dry-run-2026-12-15.json'), 'utf8'));
  const model = saved.model;

  const without = render.renderMarkdown(model);
  assert.match(without, /## 5\. Who read it/);
  assert.match(without, /no source/);

  model.readers = {
    available: true,
    coverageLine: 'Blogsmith\'s own counter, rolled up 15 December 2026, 10:00 pm IST from 2 stored batches.',
    metrics: [
      { label: 'Views counted by Blogsmith\'s own counter', value: 3, status: 'measured', source: 'read-stats', note: '' },
      { label: 'Views on posts published before the counter shipped', value: null, status: 'not instrumented', source: '', note: 'the beacon only rides post bodies published after it' },
    ],
    perPost: [{ title: 'A post', path: '/2026/12/a.html', views: 3, readers: 2, lastAt: '2026-12-15T10:00:00.000Z' }],
  };
  const withReaders = render.renderMarkdown(model);
  assert.match(withReaders, /Views counted by Blogsmith's own counter: 3 \(measured\)/);
  assert.match(withReaders, /not instrumented/);
  assert.match(withReaders, /A post/);
  assert.match(withReaders, /What the counter cannot see/);
});

test('the rollup splits the same numbers per blog, per day', async () => {
  stats.__reset();
  objects.clear();
  const mk = (day, host, p, ip, ua = DESKTOP_UA) => stats.buildEvent({
    path: p, referrer: '', ip, ua, country: 'IN', host, at: new Date(`${day}T10:00:00Z`),
  });

  await blob.putBatch('2026-12-14', {
    v: 1,
    day: '2026-12-14',
    events: [
      mk('2026-12-14', 'blogsmithai.blogspot.com', '/2026/12/a.html', '1.1.1.1'),
      mk('2026-12-14', 'blogsmithai.blogspot.com', '/2026/12/a.html', '2.2.2.2'),
      mk('2026-12-14', 'setveguides.blogspot.com', '/2026/12/m.html', '3.3.3.3'),
      mk('2026-12-14', 'setveguides.blogspot.com', '/2026/12/m.html', '3.3.3.3'),
      mk('2026-12-14', 'setveguides.blogspot.com', '/2026/12/m.html', '9.9.9.9', BOT_UA),
    ],
  });

  const out = await stats.rollup();
  assert.equal(out.totals.views, 4);
  const ai = out.blogs.find((b) => b.host === 'blogsmithai.blogspot.com');
  const setve = out.blogs.find((b) => b.host === 'setveguides.blogspot.com');
  assert.ok(ai && setve, 'both blogs are in the response');
  assert.equal(ai.views, 2);
  assert.equal(ai.readers, 2, 'two different browsers on the AI blog');
  assert.equal(setve.views, 2);
  assert.equal(setve.readers, 1, 'the same browser twice is one reader on that blog');
  assert.equal(setve.botHits, 1, 'and the crawler is counted as a bot on that blog, not as a reader');
  assert.deepEqual(setve.days, [{ day: '2026-12-14', views: 2, readers: 1 }], 'per day, inside the blog');
});

// A serverless instance is frozen the moment the response ends. The collector used to buffer a
// reader event and flush it at 20 events or after 45 seconds, so a quiet reader was never
// written: the timer could not fire and the buffer died with the instance. One event, one write.
test('a single event is written before the response, not buffered for a timer', async () => {
  const { record, status, __reset } = require('../server/stats/collector');
  const written = [];
  const blob = require('../server/stats/blob');
  blob.__setClient(() => ({
    put: async (pathname, body) => { written.push(JSON.parse(body)); return { url: 'https://example.com/' + pathname }; },
    list: async () => ({ blobs: [], cursor: undefined }),
  }));
  __reset();
  const event = { v: 1, at: new Date().toISOString(), day: new Date().toISOString().slice(0, 10), p: '/2026/12/a-post.html', h: 'example.blogspot.com' };
  const out = await record(event);
  assert.equal(out.written, 1, 'the event was written, not left in a buffer');
  assert.equal(written.length, 1, 'exactly one write reached the store');
  assert.equal(written[0].events.length, 1);
  assert.equal(status().buffered, 0, 'nothing is left waiting for a timer that will never run');
});
