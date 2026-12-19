#!/usr/bin/env node
'use strict';
// The SEO pass over a draft, measured the way a Google result renders it.
//
//   node scripts/desk/seo-measure.mjs                    # every draft in docs/desk/drafts
//   node scripts/desk/seo-measure.mjs --live             # every post in the live feed
//   node scripts/desk/seo-measure.mjs "A title" "a query" # one title against one query
//
// Reads server/seo/serp.js, so the numbers here are the numbers the publish path
// records: Arial 20px against Google's 580px result line for a title, and a
// 120-158 character snippet cut from the post's own opening for the description.
// The shape rule in docs/desk/editor-standards.md §3 is 30 to 60 characters; the
// pixel budget is the harder of the two, because a 60-character title of wide
// letters overflows and a 62-character one of narrow letters does not.
//
// Drafts are markdown here, not HTML, so the lede is read out of the first
// paragraph with markdown links reduced to their text before it is measured.

import { readFileSync, readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import path from 'node:path';

const require = createRequire(import.meta.url);
const serp = require('../../server/seo/serp.js');

const ROOT = process.cwd();
const DRAFTS = path.join(ROOT, 'docs/desk/drafts');

function frontMatter(file) {
  const text = readFileSync(file, 'utf8');
  const m = text.match(/^---\n([\s\S]*?)\n---/);
  if (!m) return { fm: {}, body: text };
  const out = {};
  for (const line of m[1].split('\n')) {
    const at = line.indexOf(':');
    if (at < 1) continue;
    out[line.slice(0, at).trim()] = line.slice(at + 1).trim();
  }
  return { fm: out, body: text.slice(m[0].length) };
}

function plain(md) {
  return md
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/<[^>]+>/g, ' ')
    .replace(/[*_`]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function paragraphs(body) {
  return body.split(/\n\s*\n/).map((p) => p.trim()).filter((p) => p && !p.startsWith('!['));
}

function headings(body) {
  return body.split('\n').filter((l) => /^##\s+/.test(l)).map((l) => l.replace(/^##\s+/, '').trim());
}

function titleLine(label, title, query) {
  const plan = serp.planTitle({ title, focusKeyword: query });
  const ok = plan.fits && title.length >= 30 && title.length <= 60;
  const kw = plan.keywordInShown === null ? '-' : (plan.keywordInShown ? 'query visible' : 'QUERY HIDDEN');
  console.log(
    `  title  ${String(title.length).padStart(3)} ch  ${String(plan.fullPx).padStart(6)} px  ` +
    `${plan.fits ? 'fits' : 'CUT '} ${ok ? 'ok  ' : 'FAIL'} ${kw}`
  );
  if (plan.cut) console.log(`         dropped: "${plan.cut}"`);
  if (plan.action !== 'keep') {
    console.log(`         suggest (${plan.action}, ${plan.seoTitle.length} ch, ${plan.px} px): "${plan.seoTitle}"`);
  }
  return plan;
}

function descriptionLine(lede, query) {
  const fitted = serp.fitToBudget(lede, { maxChars: serp.DESC_MAX, minChars: serp.DESC_MIN });
  const inQ = serp.containsQuery(fitted.text, query);
  console.log(
    `  desc   ${String(fitted.chars).padStart(3)} ch  ${String(serp.textPx(fitted.text, serp.DESC_FONT_PX)).padStart(6)} px  ` +
    `${fitted.chars >= serp.DESC_MIN ? 'ok  ' : 'SHORT'} ${inQ === null ? '-' : (inQ ? 'query in snippet' : 'query not in snippet')}`
  );
  console.log(`         "${fitted.text}"`);
}

function live() {
  const raw = execFileSync('curl', [
    '-sL', '-A', 'Mozilla/5.0 (desk seo check)',
    'https://blogsmithai.blogspot.com/feeds/posts/default?alt=json&max-results=40',
  ], { encoding: 'utf8' });
  let feed;
  try {
    feed = JSON.parse(raw);
  } catch {
    throw new Error('the live feed did not return JSON (Blogger bot check?); retry in a minute');
  }
  for (const e of feed.feed.entry || []) {
    const t = e.title.$t;
    const plan = serp.planTitle({ title: t, focusKeyword: '' });
    console.log(
      `${String(t.length).padStart(3)}ch ${String(plan.fullPx).padStart(6)}px ${plan.fits ? 'fits' : 'CUT '} | ${t}`
    );
    if (plan.cut) console.log(`            dropped: "${plan.cut}"`);
  }
}

const args = process.argv.slice(2);

if (args[0] === '--live') {
  live();
} else if (args.length && !args[0].startsWith('--')) {
  titleLine('given', args[0], args[1] || '');
} else {
  let flagged = 0;
  for (const f of readdirSync(DRAFTS).filter((x) => x.endsWith('.md') && x !== 'README.md').sort()) {
    const { fm, body } = frontMatter(path.join(DRAFTS, f));
    if (!fm.title) continue;
    const query = fm.focus_keyword || '';
    console.log(`\n${f.replace(/\.md$/, '')}   slot: ${fm.slot || '-'}`);
    const plan = titleLine('draft', fm.title, query);
    const paras = paragraphs(body);
    const lede = plain(paras[0] || '');
    const ledeWords = lede.split(' ').filter(Boolean).length;
    descriptionLine(lede, query);
    const inLede = serp.containsQuery(lede, query);
    const hs = headings(body);
    const inH2 = hs.some((h) => serp.containsQuery(h, query) === true);
    console.log(`  lede   ${ledeWords} words; query ${inLede ? 'in lede' : 'NOT in lede'}; query ${inH2 ? 'in an H2' : 'NOT in any H2'}`);
    if (fm.search_description !== undefined) {
      const sd = fm.search_description;
      const sdKw = serp.containsQuery(sd, query);
      console.log(`  meta   ${String(sd.length).padStart(3)} ch  ${sd.length >= 70 && sd.length <= 160 ? 'ok  ' : 'FAIL'} ${sdKw === null ? '-' : (sdKw ? 'query in description' : 'query not in description')}`);
    }
    if (!plan.fits || fm.title.length < 30 || fm.title.length > 60 || plan.keywordInShown === false || inLede === false || !inH2) {
      flagged += 1;
    }
  }
  console.log(`\n${flagged} draft(s) flagged on title width, title query, lede or H2.`);
}
