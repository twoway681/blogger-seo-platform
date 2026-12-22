'use strict';
// A post published in Blogger's own editor reaches the ledger only through the sync, which
// copies it from Blogger and keeps a draft record so the desks' index and the editor can see
// it. That record is also where the reader beacon belongs: the post never went through the
// publish path, so without the beacon its own desk checks counted as reader hits and the fix
// was a person appending the snippet by hand.
//
// What must hold: an imported post with no beacon gets exactly one, from the same
// measureSnippet() the publish path uses; a post that already carries one gains none; and
// the body's own words are never touched.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');

process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'bsp-sync-beacon-'));
process.env.PROVIDER = 'fake';
delete process.env.BLOB_READ_WRITE_TOKEN;
delete process.env.LEDGER_BLOB_READ_WRITE_TOKEN;
delete process.env.MEASURE_BLOB_READ_WRITE_TOKEN;

const db = require('../server/db');
const config = require('../server/config');
const ledger = require('../server/ledger');
const drafts = require('../server/posts/repo');
const { measureSnippet, hasSnippet } = require('../server/stats/snippet');

const USER_ID = 'user_sync_beacon';
const BLOG_ID = 'blog-sync-beacon';
const BODY = [
  '<p>Calibration is the part of the write-up nobody checks.</p>',
  '<h2>What 0.90 actually meant</h2>',
  '<p>Every error sat below 0.90, and the table says so in the writer\'s own words.</p>',
].join('\n');

test.before(() => {
  db.prepare("INSERT OR REPLACE INTO users (id, email, name, provider) VALUES (?, ?, ?, 'fake')")
    .run(USER_ID, 'sync-beacon@example.test', 'Sync Beacon');
});

async function importedRecord(bloggerPostId) {
  const rows = await drafts.listForBlog(USER_ID, BLOG_ID);
  return (rows || []).find((r) => String(r.bloggerPostId) === bloggerPostId) || null;
}

test('an imported post with no beacon gets exactly one, appended after its words', async () => {
  const added = await ledger.recordSynced({
    userId: USER_ID,
    blogId: BLOG_ID,
    items: [{
      id: 'post-no-beacon',
      url: 'https://blogsmithai.blogspot.com/2026/12/no-beacon.html',
      title: 'Imported without a beacon',
      content: BODY,
      published: '2026-12-22T04:00:00Z',
      labels: ['AI'],
    }],
    existing: [],
  });
  assert.equal(added.length, 1, 'the sync still writes its ledger row');

  const record = await importedRecord('post-no-beacon');
  assert.ok(record, 'the sync keeps a draft record for the imported post');

  const snippet = measureSnippet({ endpoint: config.measure.endpoint });
  assert.ok(snippet, 'the configured endpoint produces the same snippet the publish path emits');
  assert.equal(record.html, `${BODY}\n${snippet}`, 'exactly one snippet, and only appended');
  assert.ok(record.html.startsWith(BODY), 'the body\'s own words come first and are untouched');
  assert.equal(record.html.split('/api/measure').length - 1, 1, 'exactly one beacon reports a view');
  assert.equal(hasSnippet(record.html), true);

  assert.ok(record.beacon, 'the record says where the beacon came from');
  assert.equal(record.beacon.addedBy, 'blogger_sync');
  assert.equal(record.beacon.endpoint, config.measure.endpoint);
  assert.ok(Date.parse(record.beacon.at), 'and when');
});

test('an imported post that already carries the beacon gains none, and its body is not rewritten', async () => {
  const snippet = measureSnippet({ endpoint: config.measure.endpoint });
  const already = `${BODY}\n${snippet}`;
  await ledger.recordSynced({
    userId: USER_ID,
    blogId: BLOG_ID,
    items: [{
      id: 'post-with-beacon',
      url: 'https://blogsmithai.blogspot.com/2026/12/with-beacon.html',
      title: 'Imported with a beacon',
      content: already,
      published: '2026-12-22T05:00:00Z',
      labels: [],
    }],
    existing: [],
  });

  const record = await importedRecord('post-with-beacon');
  assert.ok(record);
  assert.equal(record.html, already, 'the body is stored exactly as Blogger served it');
  assert.equal(record.html.split('/api/measure').length - 1, 1, 'still one beacon, not two');
  assert.equal(record.beacon, null, 'nothing claims the sync added a beacon it did not add');
});

test('a post whose beacon was stripped of its comment is still read as instrumented', async () => {
  // Blogger strips HTML comments while keeping the script, so presence of the marker alone
  // cannot be the test. A body that carries only the script must not gain a second beacon.
  const stripped = `${BODY}\n${measureSnippet({ endpoint: config.measure.endpoint }).replace('<!--blogsmith:measure-->', '')}`;
  await ledger.recordSynced({
    userId: USER_ID,
    blogId: BLOG_ID,
    items: [{
      id: 'post-stripped-marker',
      url: 'https://blogsmithai.blogspot.com/2026/12/stripped-marker.html',
      title: 'Imported with the comment stripped',
      content: stripped,
      published: '2026-12-22T06:00:00Z',
      labels: [],
    }],
    existing: [],
  });

  const record = await importedRecord('post-stripped-marker');
  assert.ok(record);
  assert.equal(record.html, stripped);
  assert.equal(record.html.split('/api/measure').length - 1, 1);
  assert.equal(record.beacon, null);
});
