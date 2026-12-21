'use strict';
// The suite owns its environment. A `.env` beside the checkout is the app's, and on this
// machine it carries a Blob token for a store Vercel suspended on 20 December: loaded into a
// test process, it points every storage test at that store and 51 of them fail for a reason
// that has nothing to do with the change under test. So the rule is pinned here in both
// directions: a test run ignores `.env`, and the app still reads it.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');

const CONFIG = path.join(__dirname, '..', 'server', 'config.js');
const MARK = '@@config@@';

function reading(stdout) {
  const at = String(stdout).lastIndexOf(MARK);
  assert.ok(at >= 0, `no reading in the output: ${stdout}`);
  return JSON.parse(String(stdout).slice(at + MARK.length));
}

function dotEnvDir(contents = 'BLOB_READ_WRITE_TOKEN=vercel_blob_rw_from_dotenv\nPROVIDER=google\nPUBLISH_MODE=live\n') {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bsp-env-'));
  fs.writeFileSync(path.join(dir, '.env'), contents);
  return dir;
}

function cleanEnv() {
  const env = { ...process.env };
  for (const key of ['NODE_TEST_CONTEXT', 'BLOGSMITH_TEST', 'BLOB_READ_WRITE_TOKEN', 'DRAFTS_BLOB_READ_WRITE_TOKEN', 'PROVIDER', 'PUBLISH_MODE']) delete env[key];
  return env;
}

test('a test run ignores the .env beside the checkout', () => {
  const dir = dotEnvDir();
  const script = `const c = require(${JSON.stringify(CONFIG)});`
    + `process.stdout.write(${JSON.stringify(MARK)} + JSON.stringify({ token: c.blob.token, provider: c.provider, publishMode: c.publishMode }));`;
  const env = cleanEnv();
  env.NODE_TEST_CONTEXT = 'child-v8';
  const res = spawnSync(process.execPath, ['-e', script], { cwd: dir, env, encoding: 'utf8' });
  assert.equal(res.status, 0, `config failed to load: ${res.stderr}`);
  assert.deepEqual(reading(res.stdout), { token: '', provider: 'fake', publishMode: 'dry_run' });
});

test('a test file started by hand is recognised as a test too', () => {
  const dir = dotEnvDir();
  const probe = path.join(dir, 'probe.test.js');
  fs.writeFileSync(probe, `const c = require(${JSON.stringify(CONFIG)}); process.stdout.write(${JSON.stringify(MARK)} + JSON.stringify({ token: c.blob.token }));`);
  const res = spawnSync(process.execPath, [probe], { cwd: dir, env: cleanEnv(), encoding: 'utf8' });
  assert.equal(res.status, 0, `probe failed: ${res.stderr}`);
  assert.deepEqual(reading(res.stdout), { token: '' }, 'a .env beside a test file must not reach it');
});

test('the app itself still reads .env', () => {
  const dir = dotEnvDir();
  const script = `const c = require(${JSON.stringify(CONFIG)});`
    + `process.stdout.write(${JSON.stringify(MARK)} + JSON.stringify({ token: c.blob.token, provider: c.provider, publishMode: c.publishMode }));`;
  const res = spawnSync(process.execPath, ['-e', script], { cwd: dir, env: cleanEnv(), encoding: 'utf8' });
  assert.equal(res.status, 0, `config failed to load: ${res.stderr}`);
  assert.deepEqual(reading(res.stdout), { token: 'vercel_blob_rw_from_dotenv', provider: 'google', publishMode: 'live' });
});
