'use strict';
// A post published in Blogger's own editor reaches the ledger only through the sync, which
// copies it from Blogger and keeps a draft record so the desks' index and the editor can see
// it. That record is also where the reader beacon belongs, and the beacon has to end up on the
// page: a post that never went through the publish path is otherwise never measured, and its
// own desk checks counted as reader hits.
//
// What must hold: an imported post with no beacon gets exactly one, from the same
// measureSnippet() the publish path uses, written to the blog; a post that already carries one
// gains none and is not written to at all; the body's own words are never touched; and a write
// that cannot be confirmed is recorded as not live rather than claimed as done.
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
const provider = require('../server/blogger/provider');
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

function ledgerRow(bloggerPostId) {
  return db.prepare('SELECT * FROM publishes WHERE blogger_post_id = ?').get(bloggerPostId) || null;
}

// The real Blogger path, without the network: isGoogle() true, and the two calls the write
// makes answered by the test. The account row carries an unexpired access token so no refresh
// is attempted.
function withGoogleProvider({ update, read }) {
  const original = { isGoogle: provider.isGoogle, updatePost: provider.updatePost, getPost: provider.getPost };
  const calls = { update: [], read: [] };
  db.prepare('UPDATE users SET google_refresh_token = ?, google_access_token = ?, google_access_token_expires_at = ? WHERE id = ?')
    .run('refresh-token', 'access-token', Date.now() + 3600_000, USER_ID);
  provider.isGoogle = () => true;
  provider.updatePost = async (user, blogId, postId, payload) => { calls.update.push({ blogId, postId, payload }); return update(payload); };
  provider.getPost = async (user, blogId, postId) => { calls.read.push(postId); return read(postId); };
  return {
    calls,
    restore() {
      provider.isGoogle = original.isGoogle;
      provider.updatePost = original.updatePost;
      provider.getPost = original.getPost;
    },
  };
}

test('an imported post with no beacon gets exactly one, and the blog is written to', async () => {
  const snippet = measureSnippet({ endpoint: config.measure.endpoint });
  const stub = withGoogleProvider({
    update: (payload) => ({ id: payload.id }),
    // The page as Blogger would serve it after the write.
    read: () => ({ id: 'post-live-1', content: `${BODY}\n${snippet}` }),
  });
  try {
    const added = await ledger.recordSynced({
      userId: USER_ID,
      blogId: BLOG_ID,
      items: [{
        id: 'post-live-1',
        url: 'https://blogsmithai.blogspot.com/2026/12/live-1.html',
        title: 'Imported without a beacon',
        content: BODY,
        published: '2026-12-22T04:00:00Z',
        labels: ['AI'],
      }],
      existing: [],
    });
    assert.equal(added.length, 1, 'the sync still writes its ledger row');

    assert.equal(stub.calls.update.length, 1, 'the page is written once');
    const write = stub.calls.update[0];
    assert.equal(write.postId, 'post-live-1');
    assert.equal(write.payload.title, 'Imported without a beacon', 'the title goes back as it was');
    assert.equal(write.payload.content, `${BODY}\n${snippet}`, 'the body plus exactly one snippet');
    assert.ok(write.payload.content.startsWith(BODY), 'the words come first and are untouched');
    assert.equal(stub.calls.read.length, 1, 'and the page is read back before anything is claimed');

    const record = await importedRecord('post-live-1');
    assert.ok(record, 'the sync keeps a draft record for the imported post');
    assert.equal(record.html, `${BODY}\n${snippet}`, 'exactly one snippet, and only appended');
    assert.equal(record.html.split('/api/measure').length - 1, 1, 'exactly one beacon reports a view');
    assert.equal(hasSnippet(record.html), true);
    assert.equal(record.beacon.addedBy, 'blogger_sync');
    assert.equal(record.beacon.endpoint, config.measure.endpoint);
    assert.equal(record.beacon.live, true, 'the re-read showed the beacon, so the record says live');
    assert.ok(record.beacon.verifiedAt);
  } finally {
    stub.restore();
  }
});

test('a post that already carries the beacon gains none and is not written to', async () => {
  const snippet = measureSnippet({ endpoint: config.measure.endpoint });
  const already = `${BODY}\n${snippet}`;
  const stub = withGoogleProvider({
    update: () => { throw new Error('the sync must not write to a post that is already instrumented'); },
    read: () => { throw new Error('and must not read it back either'); },
  });
  try {
    await ledger.recordSynced({
      userId: USER_ID,
      blogId: BLOG_ID,
      items: [{
        id: 'post-live-2',
        url: 'https://blogsmithai.blogspot.com/2026/12/live-2.html',
        title: 'Imported with a beacon',
        content: already,
        published: '2026-12-22T05:00:00Z',
        labels: [],
      }],
      existing: [],
    });
    assert.equal(stub.calls.update.length, 0, 'nothing is sent to Blogger');
    assert.equal(stub.calls.read.length, 0);

    const record = await importedRecord('post-live-2');
    assert.equal(record.html, already, 'the body is stored exactly as Blogger served it');
    assert.equal(record.html.split('/api/measure').length - 1, 1, 'still one beacon, not two');
    assert.equal(record.beacon, null, 'nothing claims the sync added a beacon it did not add');
  } finally {
    stub.restore();
  }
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

test('a write the page does not show back is recorded as not live, and the row still stands', async () => {
  const stub = withGoogleProvider({
    update: (payload) => ({ id: payload.id }),
    // Blogger answered, but the page comes back as it was: the write did not land.
    read: () => ({ id: 'post-live-3', content: BODY }),
  });
  try {
    const added = await ledger.recordSynced({
      userId: USER_ID,
      blogId: BLOG_ID,
      items: [{
        id: 'post-live-3',
        url: 'https://blogsmithai.blogspot.com/2026/12/live-3.html',
        title: 'The write that did not land',
        content: BODY,
        published: '2026-12-22T07:00:00Z',
        labels: [],
      }],
      existing: [],
    });
    assert.equal(added.length, 1, 'the ledger row is written whatever the page did');
    assert.ok(ledgerRow('post-live-3'), 'and it is in the log');

    const record = await importedRecord('post-live-3');
    assert.ok(record, 'the record is still kept');
    assert.equal(record.beacon.live, false, 'the record does not claim a beacon the page does not show');
    assert.match(record.beacon.error, /without a beacon/);
  } finally {
    stub.restore();
  }
});

test('a write Blogger refuses is recorded, and never blocks the ledger row', async () => {
  const stub = withGoogleProvider({
    update: () => { throw new Error('HTTP 403: the token has no write scope'); },
    read: () => { throw new Error('nothing to read back'); },
  });
  try {
    const added = await ledger.recordSynced({
      userId: USER_ID,
      blogId: BLOG_ID,
      items: [{
        id: 'post-live-4',
        url: 'https://blogsmithai.blogspot.com/2026/12/live-4.html',
        title: 'The write Blogger refused',
        content: BODY,
        published: '2026-12-22T08:00:00Z',
        labels: [],
      }],
      existing: [],
    });
    assert.equal(added.length, 1);
    assert.ok(ledgerRow('post-live-4'));

    const record = await importedRecord('post-live-4');
    assert.ok(record);
    assert.equal(record.beacon.live, false);
    assert.match(record.beacon.error, /403|refused/i);
  } finally {
    stub.restore();
  }
});
