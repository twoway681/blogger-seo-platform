#!/usr/bin/env node
'use strict';
// The six publish checks plus the live SEO score, for one published page.
//
//   node scripts/desk/check-live.mjs <url> [title]
//
// Runs the same verifyRendered() the publish path runs, so "it passes" here means the
// same six checks that gate a publish: status, canonical, title, one H1, the reader
// beacon and the BreadcrumbList, plus a hero image. Then prints the served
// <meta name=description> and the live score, because a description typed in the
// editor is only real once the page serves it.

import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { verifyRendered } = require('../../server/publish/verify.js');

const [url, title = ''] = process.argv.slice(2);
if (!url) {
  console.error('usage: node scripts/desk/check-live.mjs <url> [title]');
  process.exit(2);
}

const res = await verifyRendered(url, { title });
console.log(`url    ${res.url}`);
console.log(`ok     ${res.ok}`);
for (const c of res.checks) console.log(`  ${c.ok ? 'pass' : 'FAIL'}  ${c.name.padEnd(11)} ${String(c.detail).slice(0, 90)}`);

const html = await (await fetch(url, { headers: { 'user-agent': 'Mozilla/5.0 (desk check)' } })).text();
const desc = html.match(/<meta[^>]*name=['"]description['"][^>]*>/i);
const content = desc ? (desc[0].match(/content=['"]([^'"]*)['"]/i) || [])[1] : null;
console.log(`meta   ${content ? `${content.length} chars: ${content}` : 'NO meta description'}`);
if (res.pageScore) {
  const failed = res.pageScore.checks.filter((c) => !c.ok).map((c) => c.id);
  console.log(`score  ${res.pageScore.score}${failed.length ? ` (failing: ${failed.join(', ')})` : ''}`);
}
