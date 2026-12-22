'use strict';
// Reader instrumentation, 21 December.
//
// Four things went wrong with the counter and this file pins each fix:
//   1. a post with no beacon at all, and a post whose beacon pointed at the blog instead of
//      the app, so "instrumented" was true and no hit could ever arrive;
//   2. the body and the theme both carrying a beacon, which would count one reader twice;
//   3. our own browser checks landing as readers, because the desk flag was opt-in;
//   4. a store that stopped writing and showed up as zero readers instead of an alarm.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');

process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'bsp-reader-'));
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
const { rollup } = require('../server/stats/rollup');
const canary = require('../server/stats/canary');
const { MARKER, THEME_MARKER, measureSnippet, themeSnippet, hasSnippet, beaconEndpoints } = require('../server/stats/snippet');
const { withDesk, isDeskUrl } = require('../server/lib/desk-url');

const ENDPOINT = 'https://app.example/api/measure';

const objects = new Map();
let failing = false;

function installStore() {
  blob.__setClient(() => ({
    put: async (pathname, body) => {
      if (failing) throw new Error('This store does not exist');
      objects.set(pathname, { body });
      return { pathname, url: `https://blob.example/${pathname}` };
    },
    list: async () => ({ blobs: [...objects.keys()].map((p) => ({ pathname: p, url: `https://blob.example/${p}` })), hasMore: false }),
    get: async (url) => {
      const key = url.replace('https://blob.example/', '');
      if (!objects.has(key)) return { statusCode: 404 };
      return { statusCode: 200, stream: new Response(objects.get(key).body).body };
    },
  }));
}

test.before(() => { installStore(); });
test.afterEach(() => { failing = false; objects.clear(); stats.__reset(); });

test('the body beacon stands down when the page has already measured', () => {
  const s = measureSnippet({ endpoint: ENDPOINT });
  assert.match(s, /window\.__bsMeasure/, 'the shared flag is what makes body + theme one beacon');
  assert.match(s, /if\(window\.__bsMeasure\)return;window\.__bsMeasure=1;/);
  assert.ok(s.startsWith(MARKER));
  assert.equal(measureSnippet({ endpoint: 'not-a-url' }), '');
});

test('the theme beacon refuses to fire over a beacon already in the page', () => {
  const t = themeSnippet({ endpoint: ENDPOINT });
  assert.ok(t.includes(THEME_MARKER));
  assert.match(t, /<script>\/\/<!\[CDATA\[/, 'a theme is XML: the script needs CDATA or the theme will not save');
  assert.match(t, /document\.currentScript/);
  assert.match(t, /indexOf\('\/api\/measure'\)>-1/, 'the scan for another beacon is what protects bodies written before the guard');
  assert.match(t, /window\.__bsMeasure=1/);
  assert.equal(themeSnippet({ endpoint: '' }), '');
});

test('both snippets send the same desk flag, from the URL or from the desk cookie', () => {
  for (const s of [measureSnippet({ endpoint: ENDPOINT }), themeSnippet({ endpoint: ENDPOINT })]) {
    assert.match(s, /\[\?&\]desk=1/, 'the ?desk=1 route still works');
    assert.match(s, /bs_desk=1/, 'the cookie is the structural half: every load in the desk browser is labelled');
  }
});

test('a beacon pointing somewhere else is not instrumented', () => {
  const wrong = `<p>body</p><script>navigator.sendBeacon('https://blogsmithai.blogspot.com/api/measure?v=1')</script>`;
  assert.equal(hasSnippet(wrong), true, 'presence alone still says yes');
  assert.deepEqual(beaconEndpoints(wrong), ['https://blogsmithai.blogspot.com/api/measure']);
  assert.deepEqual(beaconEndpoints(measureSnippet({ endpoint: ENDPOINT })), [ENDPOINT]);
  assert.deepEqual(beaconEndpoints('<p>no beacon</p>'), []);
});

test('withDesk labels a check once and leaves the URL alone otherwise', () => {
  assert.equal(withDesk('https://blogsmithai.blogspot.com/2026/12/a.html'), 'https://blogsmithai.blogspot.com/2026/12/a.html?desk=1');
  assert.equal(withDesk(withDesk('https://blogsmithai.blogspot.com/2026/12/a.html')), 'https://blogsmithai.blogspot.com/2026/12/a.html?desk=1');
  assert.equal(withDesk('https://x.test/a?p=2'), 'https://x.test/a?p=2&desk=1');
  assert.equal(isDeskUrl('https://x.test/a?desk=1'), true);
  assert.equal(isDeskUrl('https://x.test/a'), false);
});

test('the canary writes one desk hit and reads it back from the store', async () => {
  const out = await canary.run();
  assert.equal(out.ok, true, out.error);
  assert.equal(out.stored, true);
  assert.equal(out.readBack.found, true);
  assert.ok(out.readBack.canaries >= 1);
});

test('the canary fails loudly when the store refuses the write', async () => {
  failing = true;
  const out = await canary.run();
  assert.equal(out.ok, false);
  assert.equal(out.stored, false);
  assert.ok(out.error, 'a failed canary has to say why');
});

test('a canary is never a reader', async () => {
  const out = await canary.run();
  assert.equal(out.ok, true);
  const day = out.day;
  const r = await rollup({ since: day, until: day });
  assert.equal(r.totals.views, 0, 'the canary path is not a post and the event is labelled');
  assert.equal(r.totals.readers, 0);
  assert.equal(r.totals.canaryHits, 1);
  assert.deepEqual(r.posts, []);
});
