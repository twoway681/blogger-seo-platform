'use strict';
// A publish that dies mid-request used to leave nothing behind: the serverless instance is
// gone before it can write a row, and the morning shows an absence where an attempt happened.
// So the attempt is written first - which blog, which slot, when - and the same row is finished
// with the outcome. These tests pin both halves: the attempt row survives on its own, and a
// completed publish still holds exactly one row.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');

process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'bsp-attempt-'));
process.env.PROVIDER = 'fake';
process.env.PUBLISH_MODE = 'dry_run';
delete process.env.BLOB_READ_WRITE_TOKEN;
delete process.env.LEDGER_BLOB_READ_WRITE_TOKEN;

const ledger = require('../server/ledger');

const USER = 'user-attempt-test';

test('the attempt row exists before the publish runs, and says where it belonged', async () => {
  const row = await ledger.startAttempt({
    userId: USER,
    blogId: '5027043118126177881',
    postId: null,
    post: { title: 'An attempt that never finished' },
    mode: 'publish',
  });
  assert.ok(row && row.id, 'an attempt row comes back with an id');
  assert.equal(row.status, 'attempted');
  assert.equal(row.blogId, '5027043118126177881');
  assert.ok(row.slot, 'the row names the slot the attempt belonged to');
  assert.ok(row.createdAt, 'the row carries its start time');
  assert.equal(row.url, null, 'nothing claims a URL the publish never produced');

  const rows = await ledger.listPublishes({ userId: USER, limit: 10 });
  assert.equal(rows.length, 1);
  assert.equal(rows[0].status, 'attempted', 'a dead request reads as attempted, not as absent');
});

test('finishing the attempt keeps one row and records the outcome', async () => {
  const row = await ledger.startAttempt({
    userId: USER,
    blogId: '4543694613019531946',
    postId: null,
    post: { title: 'An attempt that finished' },
    mode: 'publish',
  });
  const finished = await ledger.finishAttempt(USER, row.id, {
    status: 'published',
    url: 'https://setveguides.blogspot.com/2026/12/an-attempt-that-finished.html',
    publishedAt: new Date().toISOString(),
  });
  assert.equal(finished.status, 'published');
  assert.match(finished.url, /an-attempt-that-finished/);
  assert.equal(finished.slot, row.slot, 'finishing the row does not lose the slot it started with');

  const rows = await ledger.listPublishes({ userId: USER, limit: 10 });
  const mine = rows.filter((r) => r.id === row.id);
  assert.equal(mine.length, 1, 'one attempt is one row');
});

test('a publish that finishes through recordPublish rewrites the attempt row instead of adding one', async () => {
  const attempt = await ledger.startAttempt({
    userId: USER,
    blogId: '5027043118126177881',
    postId: null,
    post: { title: 'Recorded twice?' },
    mode: 'publish',
  });
  const before = (await ledger.listPublishes({ userId: USER, limit: 50 })).length;
  const recorded = await ledger.recordPublish({
    id: attempt.id,
    userId: USER,
    blogId: '5027043118126177881',
    postId: null,
    post: { title: 'Recorded twice?' },
    mode: 'publish',
    status: 'published',
    provider: 'fake',
    result: { id: '1234', url: 'https://blogsmithai.blogspot.com/2026/12/recorded-twice.html' },
  });
  assert.equal(recorded.id, attempt.id);
  const rows = await ledger.listPublishes({ userId: USER, limit: 50 });
  assert.equal(rows.length, before, 'no second row for the same attempt');
  assert.equal(rows.find((r) => r.id === attempt.id).status, 'published');
});

test('the slot label follows the clock, and an off-slot publish says manual', () => {
  const at = (iso) => new Date(iso);
  // 09:00 and 19:30 IST, the two slots the desk publishes to.
  assert.equal(ledger.slotFor(at('2026-12-21T03:29:00Z')), '09:00'); // 08:59 IST
  assert.equal(ledger.slotFor(at('2026-12-21T04:01:00Z')), '09:30'); // 09:31 IST
  assert.equal(ledger.slotFor(at('2026-12-21T13:31:00Z')), '19:00'); // 19:01 IST
  assert.equal(ledger.slotFor(at('2026-12-21T07:00:00Z')), 'manual'); // 12:30 IST
});

test('finishing an attempt keeps the slot the attempt row was written with', async () => {
  // Found on the first live publish after the change: the finish step rewrote the row from an
  // entry that carries no slot, so a completed publish lost the label its attempt had set.
  const attempt = await ledger.startAttempt({
    userId: USER,
    blogId: '5027043118126177881',
    postId: null,
    post: { title: 'Slot kept' },
    mode: 'publish',
    startedAt: '2026-12-21T04:00:00Z', // 09:30 IST
  });
  assert.equal(attempt.slot, '09:30');
  const recorded = await ledger.recordPublish({
    id: attempt.id,
    userId: USER,
    blogId: '5027043118126177881',
    postId: null,
    post: { title: 'Slot kept' },
    mode: 'publish',
    status: 'published',
    provider: 'fake',
    result: { id: '99', url: 'https://blogsmithai.blogspot.com/2026/12/slot-kept.html' },
  });
  assert.equal(recorded.slot, '09:30', 'the finished row still names its slot');
});
