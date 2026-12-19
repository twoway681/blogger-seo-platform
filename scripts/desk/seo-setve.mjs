#!/usr/bin/env node
'use strict';
// The SEO pass over the Setve Guides blog, measured the way a Google result renders it.
//
//   node scripts/desk/seo-setve.mjs             # every live post, against its target query
//   node scripts/desk/seo-setve.mjs --json      # the same, machine-readable
//   node scripts/desk/seo-setve.mjs "A title" "a query"   # one title against one query
//
// Three checks, the same three the morning pass runs (docs/desk/seo-setve.md):
//
//   1. The title: 30 to 60 characters AND inside Google's 580px desktop result line.
//      Measured with server/seo/serp.js, so the pixel figure is the one the publish
//      path records. Blogger keeps the permalink separate from the title, so a rewrite
//      never moves a live URL.
//   2. The focus query: in the title, in the first paragraph, and in at least one H2.
//   3. The internal link: at least one in-body link to another POST on this blog,
//      before the Sources heading. The injected "Related reading" block, the hub line
//      and the Gaming hub page link do not count (docs/gaming-lane.md, shape-8).
//
// The target query per post is the table below, kept in step with docs/desk/seo-setve.md
// §2. A post with no query in the table is measured on title width alone.
//
// Exit code 1 when a live post overflows the result line, breaks the 30-60 rule, or
// carries no in-body link to another post. That is the signal the morning run reads.

import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const serp = require('../../server/seo/serp.js');

const BLOG = 'https://setveguides.blogspot.com';
const FEED = `${BLOG}/feeds/posts/default?alt=json&max-results=60`;

// Target query per live post, keyed by the post's slug. Sources and the date each was
// read are in docs/desk/seo-setve.md; this is only what the check needs.
const TARGETS = {
  'marathon-free-starter-edition-what': 'marathon free starter edition',
  'hollow-knight-silksong-sea-of-sorrow-is': 'sea of sorrow',
  'gta-6-release-date-platforms-editions': 'gta 6 release date',
  'path-of-exile-2-player-count-why-it-is': 'path of exile 2 player count',
  'squadron-42-release-date-30-june-2027': 'squadron 42 release date',
  'metroid-ravenous-release-date-platforms': 'metroid ravenous release date',
  'the-oblivion-remastered-performance-fix': 'oblivion remastered performance fix',
  'why-does-my-game-stutter-when-fps': 'why does my game stutter',
};

function strip(html) {
  return String(html || '')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&#39;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/\s+/g, ' ')
    .trim();
}

function firstParagraph(html) {
  const re = /<p\b[^>]*>([\s\S]*?)<\/p>/gi;
  let m;
  while ((m = re.exec(String(html || ''))) !== null) {
    const text = strip(m[1]);
    if (text.length >= 40) return text;
  }
  return '';
}

function headings(html) {
  return [...String(html || '').matchAll(/<h2\b[^>]*>([\s\S]*?)<\/h2>/gi)].map((m) => strip(m[1]));
}

// Everything before the Sources heading. The injected Related reading block and the
// lane line come after it, and neither counts as an in-body link.
function bodyBeforeSources(html) {
  const s = String(html || '');
  const candidates = [s.search(/>\s*Sources\s*</i), s.search(/>\s*Related reading\s*</i)].filter((i) => i > 0);
  return candidates.length ? s.slice(0, Math.min(...candidates)) : s;
}

function inBodyPostLinks(html) {
  const region = bodyBeforeSources(html);
  const out = [];
  for (const m of region.matchAll(/<a\b[^>]*href="(https:\/\/setveguides\.blogspot\.com\/\d{4}\/\d{2}\/[^"]+)"[^>]*>([\s\S]{0,120}?)<\/a>/gi)) {
    out.push({ url: m[1], anchor: strip(m[2]) });
  }
  return out;
}

function audit(entry) {
  const title = entry.title.$t;
  const url = (entry.link || []).find((l) => l.rel === 'alternate').href;
  const slug = url.split('/').pop().replace(/\.html$/, '');
  const html = entry.content ? entry.content.$t : '';
  const query = TARGETS[slug] || '';
  const plan = serp.planTitle({ title, focusKeyword: query });
  const lede = firstParagraph(html);
  const hs = headings(html).filter((h) => !/^sources$/i.test(h));
  const links = inBodyPostLinks(html);
  return {
    title,
    url,
    slug,
    labels: (entry.category || []).map((c) => c.term).join(', '),
    published: entry.published.$t,
    query,
    chars: title.length,
    px: plan.fullPx,
    fitsPx: plan.fits,
    fitsChars: title.length >= 30 && title.length <= 60,
    queryInTitle: query ? serp.containsQuery(title, query) : null,
    queryInLede: query ? serp.containsQuery(lede, query) : null,
    queryInH2: query ? hs.some((h) => serp.containsQuery(h, query) === true) : null,
    // analyzer.js checks the exact phrase, not the tokens: a lede that says "Marathon's free
    // Starter Edition" does not carry "marathon free starter edition" and scores as missing.
    exactTitle: query ? title.toLowerCase().includes(query.toLowerCase()) : null,
    exactLede: query ? lede.toLowerCase().includes(query.toLowerCase()) : null,
    exactH2: query ? hs.some((h) => h.toLowerCase().includes(query.toLowerCase())) : null,
    cut: plan.cut,
    suggest: plan.action !== 'keep' ? plan.seoTitle : '',
    inBodyLinks: links,
    html,
  };
}

async function live() {
  const res = await fetch(FEED, { headers: { 'user-agent': 'Mozilla/5.0 (desk seo check)' } });
  const text = await res.text();
  let feed;
  try {
    feed = JSON.parse(text);
  } catch {
    throw new Error(`the live feed did not return JSON (HTTP ${res.status}, Blogger bot check?); retry in a minute`);
  }
  return (feed.feed.entry || []).map(audit);
}

const args = process.argv.slice(2);

if (args.length >= 1 && !args[0].startsWith('--')) {
  const plan = serp.planTitle({ title: args[0], focusKeyword: args[1] || '' });
  console.log(`${args[0].length} ch, ${plan.fullPx} px, ${plan.fits ? 'fits' : 'CUT'}`);
  if (plan.cut) console.log(`Google drops: "${plan.cut}"`);
  if (args[1]) console.log(`query in visible title: ${plan.keywordInShown}`);
  if (plan.action !== 'keep') console.log(`suggest (${plan.action}, ${plan.chars} ch, ${plan.px} px): "${plan.seoTitle}"`);
} else {
  const rows = await live();
  if (args.includes('--json')) {
    console.log(JSON.stringify(rows.map(({ html, ...rest }) => rest), null, 2));
  } else {
    let bad = 0;
    for (const r of rows) {
      const title = `${r.chars}ch ${r.px}px ${r.fitsPx ? 'fits' : 'CUT '} ${r.fitsChars ? 'ok  ' : 'FAIL'}`;
      const kw = r.query
        ? `title:${r.queryInTitle ? 'y' : 'N'} lede:${r.queryInLede ? 'y' : 'N'} h2:${r.queryInH2 ? 'y' : 'N'}`
        : 'no target query';
      const exact = r.query
        ? `exact phrase  title:${r.exactTitle ? 'y' : 'n'} lede:${r.exactLede ? 'y' : 'n'} h2:${r.exactH2 ? 'y' : 'n'}`
        : '';
      console.log(`\n${r.slug}`);
      console.log(`  title  ${title} | ${r.title}`);
      if (r.cut) console.log(`         Google drops: "${r.cut}"`);
      if (r.suggest) console.log(`         suggest: "${r.suggest}"`);
      console.log(`  query  ${r.query || '-'}  (tokens ${kw})`);
      if (exact) console.log(`         ${exact}`);
      console.log(`  links  ${r.inBodyLinks.length} in-body post link(s) before Sources`);
      for (const l of r.inBodyLinks) console.log(`         -> ${l.url.split('/').pop()}  "${l.anchor}"`);
      const fails = [];
      if (!r.fitsPx) fails.push('title overflows 580px');
      if (!r.fitsChars) fails.push('title outside 30-60 chars');
      if (r.query && r.queryInTitle === false) fails.push('query not in title');
      if (r.query && r.queryInLede === false) fails.push('query not in lede');
      if (r.query && r.queryInH2 === false) fails.push('query in no H2');
      if (r.inBodyLinks.length === 0) fails.push('no in-body link to another post');
      if (r.query && r.exactLede === false) fails.push('exact query phrase not in lede (analyzer.js)');
      if (r.query && r.exactH2 === false) fails.push('exact query phrase in no H2 (analyzer.js)');
      if (r.query && r.exactTitle === false) fails.push('exact query phrase not in title');
      if (fails.length) {
        bad += 1;
        console.log(`  FAIL   ${fails.join('; ')}`);
      } else {
        console.log('  ok');
      }
    }
    console.log(`\n${bad} of ${rows.length} live post(s) flagged.`);
    if (bad) process.exitCode = 1;
  }
}
