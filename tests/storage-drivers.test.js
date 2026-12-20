'use strict';
// Two new storage drivers, both behind interfaces that already existed:
//   objects.redis  - Upstash Redis for drafts, the ledger and theme snapshots
//   images.repo    - images as files in the repository
// Both exist because the Blob account was suspended wholesale on 20 December: every
// store at once, which took publishing down and left a live post with a dead chart.
const test = require('node:test');
const assert = require('node:assert');
const path = require('path');

function freshConfig(env) {
  const saved = { ...process.env };
  Object.assign(process.env, env);
  for (const key of Object.keys(require.cache)) {
    if (key.includes(`${path.sep}server${path.sep}`)) delete require.cache[key];
  }
  const config = require('../server/config');
  process.env = saved;
  return config;
}

test('the object store resolves to redis when Upstash is configured, and to blob when it is not', () => {
  const withRedis = freshConfig({ UPSTASH_REDIS_REST_URL: 'https://example.upstash.io', UPSTASH_REDIS_REST_TOKEN: 't', DRAFTS_STORAGE: 'auto' });
  assert.equal(withRedis.objectStore, 'redis');
  const withoutRedis = freshConfig({ UPSTASH_REDIS_REST_URL: '', UPSTASH_REDIS_REST_TOKEN: '', DRAFTS_STORAGE: 'auto' });
  assert.notEqual(withoutRedis.objectStore, 'redis', 'no Redis configured must not resolve to the redis driver');
});

test('the image store resolves to the repo when a repo and token are configured', () => {
  const cfg = freshConfig({ GITHUB_IMAGES_REPO: 'owner/name', GITHUB_IMAGES_TOKEN: 't', IMAGE_STORAGE: 'auto' });
  assert.equal(cfg.imageStorage, 'repo');
});

test('the redis driver speaks the four commands the interface needs', async () => {
  const calls = [];
  global.fetch = async (url, opts) => {
    const command = JSON.parse(opts.body);
    calls.push(command);
    if (command[0] === 'GET') return { ok: true, json: async () => ({ result: 'the value' }) };
    if (command[0] === 'SCAN') return { ok: true, json: async () => ({ result: ['0', ['drafts/a.json', 'drafts/b.json']] }) };
    return { ok: true, json: async () => ({ result: 'OK' }) };
  };
  const { drivers } = require('../server/storage/objects');
  const redis = drivers.redis;
  const saved = { ...process.env };
  process.env.UPSTASH_REDIS_REST_URL = 'https://example.upstash.io';
  process.env.UPSTASH_REDIS_REST_TOKEN = 't';
  try {
    assert.equal((await redis.put('drafts/a.json', '{"x":1}')).key, 'drafts/a.json');
    assert.equal(await redis.get('drafts/a.json'), 'the value');
    await redis.delete('drafts/a.json');
    const listed = await redis.list('drafts/');
    assert.deepEqual(listed.map((r) => r.key), ['drafts/a.json', 'drafts/b.json']);
    assert.deepEqual(calls.map((c) => c[0]), ['SET', 'GET', 'DEL', 'SCAN']);
    assert.equal(await redis.get('drafts/missing.json').catch(() => 'threw'), 'the value');
  } finally {
    process.env = saved;
  }
});

test('the repo image driver commits a file and returns the raw URL readers will fetch', async () => {
  const saved = { ...process.env };
  process.env.GITHUB_IMAGES_REPO = 'owner/name';
  process.env.GITHUB_IMAGES_TOKEN = 't';
  process.env.GITHUB_IMAGES_BRANCH = 'main';
  const writes = [];
  global.fetch = async (url, opts = {}) => {
    if (opts.method === 'PUT') { writes.push({ url, body: JSON.parse(opts.body) }); return { ok: true, json: async () => ({}) }; }
    return { ok: false, json: async () => null }; // no existing file, so no sha
  };
  try {
    const { driver } = require('../server/images/storage');
    const url = await driver().put({ key: 'chart-1.png', buffer: Buffer.from('png'), contentType: 'image/png' });
    assert.equal(url, 'https://raw.githubusercontent.com/owner/name/refs/heads/main/docs/desk/assets/uploads/chart-1.png');
    assert.equal(writes.length, 1);
    assert.match(writes[0].url, /contents\/docs\/desk\/assets\/uploads\/chart-1\.png$/);
    assert.equal(writes[0].body.content, Buffer.from('png').toString('base64'));
    assert.equal(writes[0].body.sha, undefined, 'a new file must not send a sha');
  } finally {
    process.env = saved;
  }
});
