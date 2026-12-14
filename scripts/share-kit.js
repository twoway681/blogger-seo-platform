#!/usr/bin/env node
'use strict';
// Print share kits for published posts.
//
//   node scripts/share-kit.js --feed https://blogsmithai.blogspot.com
//   node scripts/share-kit.js --feed https://blogsmithai.blogspot.com --json > kits.json
//   node scripts/share-kit.js --file feed.json          (a saved Blogger feed)
//
// Reads the public Blogger feed, so it works without the app, without a session
// and without touching the drafts store. Prints markdown by default.

const fs = require('fs');
const { buildShareKit } = require('../server/distribution/sharekit');

function parseArgs(argv) {
  const out = { feed: '', file: '', json: false, limit: 0 };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--feed') out.feed = argv[++i];
    else if (a === '--file') out.file = argv[++i];
    else if (a === '--limit') out.limit = Number(argv[++i]) || 0;
    else if (a === '--json') out.json = true;
    else if (a === '--help' || a === '-h') out.help = true;
  }
  return out;
}

function feedUrl(input) {
  const base = String(input || '').replace(/\/$/, '');
  if (/\/feeds\/posts\/default/.test(base)) return base;
  return `${base}/feeds/posts/default?alt=json&max-results=150`;
}

function postsFromFeed(json) {
  const entries = (json && json.feed && json.feed.entry) || [];
  return entries.map((e) => ({
    title: (e.title && e.title.$t) || '',
    html: (e.content && e.content.$t) || '',
    publishedUrl: ((e.link || []).find((l) => l.rel === 'alternate') || {}).href || '',
    blogName: (json.feed.title && json.feed.title.$t) || '',
    blogUrl: (((json.feed.link || []).find((l) => l.rel === 'alternate') || {}).href || '').replace(/\/$/, ''),
    labels: (e.category || []).map((c) => c.term),
  }));
}

async function load(opts) {
  if (opts.file) return JSON.parse(fs.readFileSync(opts.file, 'utf8'));
  if (!opts.feed) throw new Error('pass --feed <blog url> or --file <saved feed json>');
  const res = await fetch(feedUrl(opts.feed), { headers: { 'User-Agent': 'blogsmith-share-kit/1.0' } });
  if (!res.ok) throw new Error(`feed returned ${res.status}`);
  return res.json();
}

function renderKit(post, kit) {
  const lines = [];
  lines.push(`## ${post.title}`);
  lines.push('');
  lines.push(`Canonical: ${kit.canonical.url || '(not published - publish first)'}`);
  lines.push('');
  lines.push('**Titles**');
  for (const t of kit.titles) {
    lines.push(`- \`${t.style}\` (${t.chars}/${t.limit}) ${t.text}`);
  }
  lines.push('');
  lines.push('**Summary**');
  lines.push('');
  lines.push(`> ${kit.summary.text}`);
  lines.push('');
  lines.push('**Communities**');
  for (const c of kit.communities) {
    lines.push(`- **${c.name}** (${c.verdict}) - ${c.how}`);
    lines.push(`  ${c.requirements[0]}`);
    lines.push(`  Rules read ${c.verifiedAt}: ${c.sources[0]}`);
  }
  lines.push('');
  const failed = kit.checks.filter((c) => !c.ok);
  lines.push(`Checks: ${kit.checks.length - failed.length}/${kit.checks.length} pass${failed.length ? ` - ${failed.map((f) => f.label).join('; ')}` : ''}`);
  lines.push('');
  return lines.join('\n');
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.help) {
    console.log('usage: node scripts/share-kit.js --feed <blog url> [--json] [--limit N]');
    return;
  }
  const json = await load(opts);
  let posts = postsFromFeed(json);
  if (opts.limit) posts = posts.slice(0, opts.limit);
  if (!posts.length) {
    console.error('no posts in that feed');
    process.exit(1);
  }

  const kits = posts.map((post) => ({
    title: post.title,
    url: post.publishedUrl,
    kit: buildShareKit(post),
  }));

  if (opts.json) {
    process.stdout.write(`${JSON.stringify(kits, null, 2)}\n`);
    return;
  }

  console.log(`# Share kits - ${kits.length} post(s)\n`);
  for (let i = 0; i < kits.length; i++) {
    console.log(renderKit(posts[i], kits[i].kit));
  }
  const routeCount = {};
  for (const k of kits) for (const c of k.kit.communities) routeCount[c.name] = (routeCount[c.name] || 0) + 1;
  console.log('## Routes across these posts');
  const sorted = Object.entries(routeCount).sort((a, b) => b[1] - a[1]);
  for (const [name, n] of sorted) console.log(`- ${name}: ${n}`);
  const heavy = sorted.filter(([, n]) => n > kits.length / 2);
  if (heavy.length) {
    console.log('');
    console.log('Pacing: do not post every one of these to the same community. The 1-in-10 rule counts your');
    console.log('whole activity in a sub, and a new account whose only activity is self-links gets filtered.');
  }
}

main().catch((err) => { console.error(err.message); process.exit(1); });
