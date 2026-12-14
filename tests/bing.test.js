'use strict';
// Bing URL submission: the API client, the policy that decides what gets sent,
// and the publish hook. Every network call is stubbed - no real submissions here.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');

process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'bsp-bing-'));
process.env.PROVIDER = 'fake';
process.env.PUBLISH_MODE = 'dry_run';

const config = require('../server/config');
const db = require('../server/db');
const client = require('../server/bing/client');
const bing = require('../server/bing/provider');

const SITE = 'https://blogsmithai.blogspot.com/';

config.bing.apiKey = 'test-api-key';
config.bing.siteUrl = '';
config.bing.debounceMinutes = 30;

function jsonResponse(status, obj) {
  return new Response(JSON.stringify(obj), { status, headers: { 'Content-Type': 'application/json; charset=utf-8' } });
}

// Stub the whole Bing surface: sites, quota, submissions, sitemaps.
function stubBing({ sites = [{ Url: SITE, IsVerified: true }], quota = { DailyQuota: 100, MonthlyQuota: 1000 }, failSubmit = null } = {}) {
  const calls = [];
  const fetchImpl = async (url, init = {}) => {
    const parsed = new URL(url);
    const method = parsed.pathname.split('/').pop();
    calls.push({ method, apikey: parsed.searchParams.get('apikey'), siteUrl: parsed.searchParams.get('siteUrl'), httpMethod: init.method || 'GET', body: init.body ? JSON.parse(init.body) : null });
    if (method === 'GetUserSites') return jsonResponse(200, { d: sites });
    if (method === 'GetUrlSubmissionQuota') return jsonResponse(200, { d: quota });
    if (method === 'SubmitUrlBatch') return failSubmit ? jsonResponse(failSubmit.status || 400, { ErrorCode: failSubmit.code || 3, Message: failSubmit.message || 'InvalidApiKey' }) : jsonResponse(200, { d: null });
    if (method === 'SubmitSitemap') return jsonResponse(200, { d: null });
    return jsonResponse(404, { ErrorCode: 404, Message: 'unknown method' });
  };
  config.bing.fetchImpl = fetchImpl;
  return calls;
}

function seedBlog(id = 'blog-1', url = 'https://blogsmithai.blogspot.com') {
  db.prepare(`INSERT INTO users (id, email, provider) VALUES ('u-bing', 'b@example.com', 'fake')
    ON CONFLICT(id) DO NOTHING`).run();
  db.prepare(`INSERT INTO blogs (id, user_id, name, url, provider) VALUES (?, 'u-bing', 'Blogsmith', ?, 'fake')
    ON CONFLICT(id) DO NOTHING`).run(id, url);
  return { id, url };
}

// Drafts live in object storage now (server/posts/repo.js), so a seeded post is a
// stored record rather than a SQLite row.
async function seedPost({ id, url, updatedAt }) {
  const drafts = require('../server/posts/repo');
  await drafts.save({
    id, userId: 'u-bing', blogId: 'blog-1', title: 'A post', html: '<p>hi</p>',
    metaDescription: '', focusKeyword: '', labels: '[]', status: 'published',
    publishedUrl: url, updatedAt: updatedAt || new Date().toISOString(),
    createdAt: updatedAt || new Date().toISOString(),
  });
}

test('client sends the API key as a query param and unwraps {"d": ...}', async () => {
  const calls = stubBing();
  const out = await client.submitUrlBatch(SITE, ['https://blogsmithai.blogspot.com/2026/12/a.html'], { apiKey: 'k1', fetchImpl: config.bing.fetchImpl });
  assert.equal(out, null, 'SubmitUrlBatch answers {"d":null}');
  assert.equal(calls[0].method, 'SubmitUrlBatch');
  assert.equal(calls[0].httpMethod, 'POST');
  assert.equal(calls[0].apikey, 'k1');
  assert.deepEqual(calls[0].body, { siteUrl: SITE, urlList: ['https://blogsmithai.blogspot.com/2026/12/a.html'] });
});

test('client surfaces Bing error messages instead of failing silently', async () => {
  stubBing({ failSubmit: { status: 400, message: 'InvalidApiKey' } });
  await assert.rejects(
    () => client.submitUrlBatch(SITE, ['https://blogsmithai.blogspot.com/a.html'], { apiKey: 'bad', fetchImpl: config.bing.fetchImpl }),
    (err) => err instanceof client.BingApiError && err.status === 400 && /InvalidApiKey/.test(err.message),
  );
});

test('URL policy keeps only same-site URLs and drops fragments', () => {
  assert.equal(bing.belongsToSite('https://blogsmithai.blogspot.com/2026/12/a.html', SITE), true);
  assert.equal(bing.belongsToSite('https://example.com/a.html', SITE), false);
  assert.equal(bing.belongsToSite('https://blogsmithai.blogspot.com.evil.test/a.html', SITE), false);
  assert.equal(bing.normalizeUrl('https://blogsmithai.blogspot.com/a.html#comments'), 'https://blogsmithai.blogspot.com/a.html');
  assert.equal(bing.normalizeUrl('not a url'), null);
  // A branch property only accepts URLs under that branch.
  assert.equal(bing.belongsToSite('https://example.com/blog/post', 'https://example.com/blog/'), true);
  assert.equal(bing.belongsToSite('https://example.com/other/post', 'https://example.com/blog/'), false);
});

test('resolveSite matches the blog host to the verified property', async () => {
  stubBing();
  const blog = seedBlog();
  const site = await bing.resolveSite({ userId: 'u-bing', blogId: blog.id, blogUrl: blog.url });
  assert.equal(site.siteUrl, SITE);
  assert.equal(site.verified, true);
  const row = bing.siteRow(blog.id, 'u-bing');
  assert.equal(row.verified, 1);
});

test('resolveSite refuses a host that is not in Bing Webmaster Tools', async () => {
  stubBing({ sites: [{ Url: 'https://other.example.com/', IsVerified: true }] });
  const blog = seedBlog();
  await assert.rejects(
    () => bing.resolveSite({ userId: 'u-bing', blogId: blog.id, blogUrl: blog.url }),
    /Import from Google Search Console/,
  );
});

test('submitUrls dedupes, drops off-site URLs and records every attempt', async () => {
  const calls = stubBing();
  const blog = seedBlog();
  const urls = [
    'https://blogsmithai.blogspot.com/2026/12/one.html',
    'https://blogsmithai.blogspot.com/2026/12/one.html#comments',
    'https://someone-else.example.com/2026/12/two.html',
    'garbage',
  ];
  const out = await bing.submitUrls({ userId: 'u-bing', blogId: blog.id, blogUrl: blog.url, urls, reason: 'manual' });
  assert.deepEqual(out.submitted, ['https://blogsmithai.blogspot.com/2026/12/one.html']);
  assert.deepEqual(out.dropped.map((d) => d.reason).sort(), ['invalid', 'off_site']);
  const batchCalls = calls.filter((c) => c.method === 'SubmitUrlBatch');
  assert.equal(batchCalls.length, 1);
  assert.deepEqual(batchCalls[0].body.urlList, ['https://blogsmithai.blogspot.com/2026/12/one.html']);
  const recent = bing.recentSubmissions(blog.id, 'u-bing', 5);
  assert.equal(recent[0].status, 'submitted');
});

test('a URL already submitted inside the debounce window is not sent twice', async () => {
  stubBing();
  const blog = seedBlog();
  const url = 'https://blogsmithai.blogspot.com/2026/12/debounce.html';
  const first = await bing.submitUrls({ userId: 'u-bing', blogId: blog.id, blogUrl: blog.url, urls: [url], reason: 'publish' });
  assert.deepEqual(first.submitted, [url]);
  const second = await bing.submitUrls({ userId: 'u-bing', blogId: blog.id, blogUrl: blog.url, urls: [url], reason: 'sweep' });
  assert.deepEqual(second.submitted, []);
  assert.equal(second.dropped[0].reason, 'debounced');
  const forced = await bing.submitUrls({ userId: 'u-bing', blogId: blog.id, blogUrl: blog.url, urls: [url], reason: 'manual', force: true });
  assert.deepEqual(forced.submitted, [url]);
});

test('submissions are capped by the live quota and split into batches of 500', async () => {
  const calls = stubBing({ quota: { DailyQuota: 501, MonthlyQuota: 20000 } });
  const blog = seedBlog();
  const urls = Array.from({ length: 520 }, (_, i) => `https://blogsmithai.blogspot.com/2026/12/p${i}.html`);
  const out = await bing.submitUrls({ userId: 'u-bing', blogId: blog.id, blogUrl: blog.url, urls, reason: 'sweep' });
  assert.equal(out.submitted.length, 501);
  assert.equal(out.dropped.filter((d) => d.reason === 'over_quota').length, 19);
  const batches = calls.filter((c) => c.method === 'SubmitUrlBatch');
  assert.deepEqual(batches.map((c) => c.body.urlList.length), [500, 1]);
  assert.equal(out.quota.dailyRemaining, 501);
});

test('an exhausted quota submits nothing and says so', async () => {
  stubBing({ quota: { DailyQuota: 0, MonthlyQuota: 0 } });
  const blog = seedBlog();
  const out = await bing.submitUrls({ userId: 'u-bing', blogId: blog.id, blogUrl: blog.url, urls: ['https://blogsmithai.blogspot.com/2026/12/q.html'] });
  assert.equal(out.ok, false);
  assert.equal(out.skipped, 'quota_exhausted');
  assert.deepEqual(out.submitted, []);
});

test('a failed batch is recorded as an error, not thrown at the publisher', async () => {
  stubBing({ failSubmit: { status: 400, message: 'InvalidApiKey' } });
  const blog = seedBlog();
  const out = await bing.submitUrls({ userId: 'u-bing', blogId: blog.id, blogUrl: blog.url, urls: ['https://blogsmithai.blogspot.com/2026/12/fail.html'] });
  assert.equal(out.ok, false);
  assert.equal(out.errors[0].message.includes('InvalidApiKey'), true);
  const recent = bing.recentSubmissions(blog.id, 'u-bing', 1);
  assert.equal(recent[0].status, 'error');
});

test('afterPublish returns a summary and never throws', async () => {
  stubBing();
  const blog = seedBlog();
  const ok = await bing.afterPublish({ userId: 'u-bing', blogId: blog.id, blogUrl: blog.url, url: 'https://blogsmithai.blogspot.com/2026/12/hook.html' });
  assert.deepEqual(ok.submitted, ['https://blogsmithai.blogspot.com/2026/12/hook.html']);

  stubBing({ sites: [{ Url: 'https://elsewhere.example.com/', IsVerified: true }] });
  const bad = await bing.afterPublish({ userId: 'u-bing', blogId: blog.id, blogUrl: blog.url, url: 'https://blogsmithai.blogspot.com/2026/12/hook2.html' });
  assert.match(bad.error, /Bing Webmaster Tools has no property/);

  config.bing.fetchImpl = async () => { throw new Error('network down'); };
  const down = await bing.afterPublish({ userId: 'u-bing', blogId: blog.id, blogUrl: blog.url, url: 'https://blogsmithai.blogspot.com/2026/12/hook3.html' });
  assert.match(down.error, /network down/);
});

test('pendingUrls tracks unpublished-to-Bing posts and re-flags edited ones', async () => {
  stubBing();
  const blog = seedBlog();
  await seedPost({ id: 'post-a', url: 'https://blogsmithai.blogspot.com/2026/12/a.html', updatedAt: '2026-12-13 10:00:00' });
  let pending = (await bing.pendingUrls({ userId: 'u-bing', blogId: blog.id })).map((r) => r.url);
  assert.deepEqual(pending, ['https://blogsmithai.blogspot.com/2026/12/a.html']);

  const out = await bing.submitUrls({
    userId: 'u-bing', blogId: blog.id, blogUrl: blog.url,
    urls: pending, reason: 'sweep', postUpdatedAt: '2026-12-13 10:00:00',
  });
  assert.equal(out.submitted.length, 1);
  assert.deepEqual(await bing.pendingUrls({ userId: 'u-bing', blogId: blog.id }), []);

  // An edit after the submission puts the post back in the queue.
  await seedPost({ id: 'post-a', url: 'https://blogsmithai.blogspot.com/2026/12/a.html', updatedAt: '2026-12-13T12:00:00.000Z' });
  assert.equal((await bing.pendingUrls({ userId: 'u-bing', blogId: blog.id })).length, 1);
});

test('nothing is submitted when the API key is missing', async () => {
  const saved = config.bing.apiKey;
  config.bing.apiKey = '';
  const blog = seedBlog();
  const out = await bing.afterPublish({ userId: 'u-bing', blogId: blog.id, blogUrl: blog.url, url: 'https://blogsmithai.blogspot.com/2026/12/nokey.html' });
  assert.equal(out.skipped, 'not_configured');
  config.bing.apiKey = saved;
});
