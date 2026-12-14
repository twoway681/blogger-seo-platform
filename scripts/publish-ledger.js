'use strict';
// Read the publish ledger: what Blogsmith published, when, with which SEO score and
// keyword, whether the sitemap was resubmitted, and what Google reported about the
// index. This replaces scraping the publishing agent's messages for those facts.
//
// Usage:
//   node scripts/publish-ledger.js                     JSON, newest first
//   node scripts/publish-ledger.js --csv               the same rows as a table
//   node scripts/publish-ledger.js --report            the documented report shape
//   node scripts/publish-ledger.js --summary           counts for the day-7 report
//   node scripts/publish-ledger.js --blob              read the durable Blob mirror
//   node scripts/publish-ledger.js --since 2026-12-12 --until 2026-12-18T23:59:59Z
//   node scripts/publish-ledger.js --status published --limit 50
//
// --report prints the stable shape a metrics report consumes (docs/publish-ledger.md):
// schemaVersion, period, totals, and one entry per post with url, publishedAt,
// seoScore, focusKeyword, sitemap and indexing. Values the app never observed are
// null, never a guess.
//
// Without --blob it reads the local SQLite ledger (DATA_DIR, default ./data). With
// --blob it reads the durable copy, which is the one that survives a cold start on a
// serverless host; it needs BLOB_READ_WRITE_TOKEN in the environment.

// Loading the app prints a dotenv banner and a security notice. This script's whole
// output is meant to be piped into a report, so silence module-load chatter on
// stdout while the app modules are required.
function quietLoad(fn) {
  const write = process.stdout.write.bind(process.stdout);
  process.stdout.write = () => true;
  try { return fn(); } finally { process.stdout.write = write; }
}

const args = process.argv.slice(2);
function flag(name) { return args.includes(`--${name}`); }
function value(name, fallback = null) {
  const i = args.indexOf(`--${name}`);
  return i >= 0 && args[i + 1] && !args[i + 1].startsWith('--') ? args[i + 1] : fallback;
}

const filters = {
  since: value('since'),
  until: value('until'),
  status: value('status'),
  blogId: value('blog'),
  limit: Number(value('limit', 500)),
};

(async () => {
  let rows;
  if (flag('blob')) {
    const blobStore = quietLoad(() => require('../server/ledger/blobStore'));
    if (!blobStore.enabled()) {
      console.error('No Blob token: set BLOB_READ_WRITE_TOKEN (or LEDGER_BLOB_READ_WRITE_TOKEN) to read the durable ledger.');
      process.exit(1);
    }
    rows = await blobStore.listRows({ limit: filters.limit });
    rows = rows.filter((r) => {
      if (filters.status && r.status !== filters.status) return false;
      if (filters.blogId && String(r.blogId) !== String(filters.blogId)) return false;
      const when = r.publishedAt || r.createdAt || '';
      if (filters.since && when < filters.since) return false;
      if (filters.until && when > filters.until) return false;
      return true;
    });
  } else {
    const ledger = quietLoad(() => require('../server/ledger'));
    rows = await ledger.listPublishes({ ...filters, userId: value('user'), source: 'local' });
  }

  const ledgerModule = quietLoad(() => require('../server/ledger'));
  if (flag('report')) {
    console.log(JSON.stringify(ledgerModule.toReport(rows, { since: filters.since, until: filters.until }), null, 2));
  } else if (flag('summary')) {
    console.log(JSON.stringify(ledgerModule.summarise(rows), null, 2));
  } else if (flag('csv')) {
    console.log(ledgerModule.toCsv(rows));
  } else {
    console.log(JSON.stringify({ count: rows.length, rows }, null, 2));
  }
})().catch((err) => {
  console.error('publish-ledger failed:', err.message);
  process.exit(1);
});
