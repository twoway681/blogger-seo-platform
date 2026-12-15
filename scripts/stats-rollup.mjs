#!/usr/bin/env node
'use strict';
// Roll the reader counter's stored batches into the numbers the day-7 report quotes.
//
//   node scripts/stats-rollup.mjs
//   node scripts/stats-rollup.mjs --since 2026-12-13 --until 2026-12-19
//   node scripts/stats-rollup.mjs --json data/read-stats.json
//   node scripts/weekly-report.mjs --dry-run --readers-json data/read-stats.json
//
// Reads Vercel Blob, so it needs the store's token in the environment:
// MEASURE_BLOB_READ_WRITE_TOKEN, or the project's BLOB_READ_WRITE_TOKEN, or the
// drafts store's token. Without a token it says so and writes an `available: false`
// rollup rather than a table of zeros.
//
// Why a script and not a dashboard read: the report has to be reproducible from a
// laptop a week later, and the batches are plain JSON objects. Nothing here mutates
// anything; it lists and reads.

import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
require('dotenv').config();
const { rollup } = require('../server/stats/rollup.js');
const blob = require('../server/stats/blob.js');

const argv = process.argv.slice(2);
function flag(name) { return argv.includes(`--${name}`); }
function value(name, fallback = null) {
  const i = argv.indexOf(`--${name}`);
  return i >= 0 && argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[i + 1] : fallback;
}

const SINCE = value('since');
const UNTIL = value('until');
const JSON_OUT = value('json');
const JSON_STDOUT = flag('json-stdout');

function pad(s, n) { return String(s).padEnd(n).slice(0, n); }
function num(s, n) { return String(s).padStart(n); }

(async () => {
  const out = await rollup({ since: SINCE, until: UNTIL });

  if (JSON_OUT) {
    fs.mkdirSync(path.dirname(path.resolve(JSON_OUT)), { recursive: true });
    fs.writeFileSync(JSON_OUT, JSON.stringify(out, null, 2) + '\n');
  }
  if (JSON_STDOUT) {
    console.log(JSON.stringify(out, null, 2));
    return;
  }

  console.log("Reader counter (Blogsmith's own beacon, no third party)");
  console.log(`store:  ${blob.PREFIX} - ${out.objects} batch(es), ${out.events} event(s)`);
  console.log(`window: ${SINCE || 'everything stored'} .. ${UNTIL || 'now'}`);
  if (!out.available) {
    console.log(`\nNot available: ${out.note}`);
    if (JSON_OUT) console.log(`wrote ${JSON_OUT} with available=false so the report can say so`);
    return;
  }
  console.log(`\nviews: ${out.totals.views}   readers (distinct browser per day, summed): ${out.totals.readers}   bot/preview hits excluded: ${out.totals.botHits}`);
  const top = (counts, n = 3) => Object.entries(counts || {}).sort((a, b) => b[1] - a[1]).slice(0, n).map(([k, v]) => `${k} ${v}`).join(', ') || 'none';
  console.log(`referrers: ${top(out.totals.referrers)}`);
  console.log(`countries: ${top(out.totals.countries)}`);
  console.log(`devices:   ${top(out.totals.devices)}`);

  if (out.days.length) {
    console.log(`\n${pad('Day', 12)}${num('Views', 7)}${num('Readers', 9)}`);
    for (const d of out.days) console.log(`${pad(d.day, 12)}${num(d.views, 7)}${num(d.readers, 9)}`);
  }
  if (out.posts.length) {
    console.log(`\n${pad('Post path', 46)}${num('Views', 7)}${num('Readers', 9)}  last view (UTC)`);
    for (const p of out.posts) console.log(`${pad(p.path, 46)}${num(p.views, 7)}${num(p.readers, 9)}  ${p.lastAt}`);
  } else {
    console.log('\nNo counted views yet. A post published before the beacon shipped cannot appear here at all.');
  }
  if (JSON_OUT) console.log(`\nwrote ${JSON_OUT}`);
})().catch((err) => {
  console.error('stats-rollup failed:', err.message);
  process.exit(1);
});
