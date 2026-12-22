#!/usr/bin/env node
'use strict';
// Setve Guides evening capture.
//
// Reads the blog's public surface (Atom feed, sitemap.xml, and each live post page) and
// prints the block the scoreboard needs. Figures that live behind a sign-in - Search
// Console impressions and index state, Blogger's own pageview counter, the app's
// reader-day rollup - are passed in as a JSON file the analyst filled by hand, so this
// script never invents one.
//
//   node scripts/desk/capture.cjs                       # today (IST), markdown to stdout
//   node scripts/desk/capture.cjs --day 2026-12-16
//   node scripts/desk/capture.cjs --gsc docs/desk/gsc-2026-12-16.json
//   node scripts/desk/capture.cjs --instrument-from 2026-12-17
//
// Exit codes: 0 ok, 1 a post published on/after --instrument-from carries no reader
// beacon (so its reader-days can never be measured), 2 the blog could not be read.

const BLOG = process.env.SETVE_BLOG || 'https://setveguides.blogspot.com';
const MARKER = '<!--blogsmith:measure-->';
// Where the beacon has to report for a hit to arrive. Presence is not enough: the FTC post
// carried a beacon pointing at the blog itself, so it looked instrumented and measured nothing.
const APP_ENDPOINT = (process.env.MEASURE_ENDPOINT || 'https://blogsmith-app.vercel.app/api/measure').replace(/\/$/, '');
// Every page this script opens is one of our own checks, not a reader: withDesk() labels it.
const { withDesk } = require('../../server/lib/desk-url');

function arg(name, fallback) {
  const i = process.argv.indexOf(`--${name}`);
  return i > -1 && process.argv[i + 1] ? process.argv[i + 1] : fallback;
}

const now = new Date();
const DAY = arg('day', new Date(now.getTime() + 5.5 * 3600e3).toISOString().slice(0, 10));
const INSTRUMENT_FROM = arg('instrument-from', '2026-12-17');
const GSC_FILE = arg('gsc', '');

function istParts(iso) {
  const d = new Date(iso);
  const ist = new Date(d.getTime() + 5.5 * 3600e3);
  const pt = new Date(d.getTime() - 8 * 3600e3);
  const hh = String(ist.getUTCHours()).padStart(2, '0');
  const mm = String(ist.getUTCMinutes()).padStart(2, '0');
  return {
    day: ist.toISOString().slice(0, 10),
    ist: `${ist.toISOString().slice(0, 10)} ${hh}:${mm} IST`,
    pt: `${pt.getUTCMonth() + 1}/${pt.getUTCDate()} ${String(pt.getUTCHours()).padStart(2, '0')}:${String(pt.getUTCMinutes()).padStart(2, '0')} PT`,
  };
}

function textOf(html) {
  return String(html || '')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&#39;/g, "'")
    .replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/\s+/g, ' ').trim();
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Blogger answers 429 to a burst of page requests (docs/crawl-surface.md), so page
// fetches are spaced and a 429 is waited out once before the capture gives up.
async function get(url, asText = true, attempt = 0) {
  const res = await fetch(url, { headers: { 'user-agent': 'setve-desk-capture/1 (+analyst)' } });
  if (res.status === 429 && attempt < 2) {
    await sleep(6000 * (attempt + 1));
    return get(url, asText, attempt + 1);
  }
  if (!res.ok) throw new Error(`${res.status} ${url}`);
  return asText ? res.text() : res.json();
}

async function main() {
  const feed = await get(`${BLOG}/feeds/posts/default?alt=json&max-results=200`, false);
  const entries = (feed.feed.entry || []).map((e) => {
    const url = (e.link.find((l) => l.rel === 'alternate') || {}).href;
    const html = (e.content || {}).$t || '';
    return {
      title: e.title.$t,
      url,
      published: e.published.$t,
      updated: e.updated.$t,
      labels: (e.category || []).map((c) => c.term),
      html,
      words: textOf(html).split(' ').filter(Boolean).length,
      images: (html.match(/<img\b[^>]*>/gi) || []),
    };
  });

  const sitemap = await get(`${BLOG}/sitemap.xml`);
  const sitemapUrls = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);

  for (const p of entries) {
    await sleep(1600);
    const page = await get(withDesk(p.url));
    const endpoints = [...new Set((page.match(/https?:\/\/[^"'\s)]*\/api\/measure/g) || []).map((u) => u.replace(/[?&#].*$/, '')))];
    p.beacon = page.includes(MARKER) || endpoints.length > 0;
    p.beaconEndpoints = endpoints;
    p.beaconOk = endpoints.includes(APP_ENDPOINT);
    p.canonicals = (page.match(/rel=["']canonical["']/gi) || []).length;
    const og = page.match(/property=["']og:image["']\s+content=["']([^"']*)/i);
    p.ogImage = og ? og[1] : '';
    p.internalLinks = [...new Set([...p.html.matchAll(/href="(https:\/\/setveguides\.blogspot\.com[^"]*)"/g)].map((m) => m[1]))];
    p.alts = p.images.map((i) => (i.match(/alt="([^"]*)"/i) || [, ''])[1]);
  }

  const today = entries.filter((p) => istParts(p.published).day === DAY);
  // Two ways a post cannot report a reader-day: no beacon at all, or a beacon that reports
  // somewhere other than the app. Both fail this check.
  const uninstrumented = entries.filter((p) => !p.beaconOk && istParts(p.published).day >= INSTRUMENT_FROM);

  const gsc = GSC_FILE ? JSON.parse(await (await import('node:fs/promises')).readFile(GSC_FILE, 'utf8')) : null;
  const indexMap = (gsc && gsc.index) || {};
  const indexedCount = sitemapUrls.filter((u) => /submitted and indexed|^indexed/i.test(indexMap[u] || '')).length;
  const share = sitemapUrls.length ? `${indexedCount}/${sitemapUrls.length}` : 'no source';
  const impressions = gsc ? (gsc.impressions === null || gsc.impressions === undefined ? `no data yet` : gsc.impressions) : 'no source';
  const clicks = gsc ? (gsc.clicks === null || gsc.clicks === undefined ? `no data yet` : gsc.clicks) : 'no source';
  const instrumented = entries.filter((p) => p.beacon).length;

  const out = [];
  out.push(`<!-- generated by scripts/desk/capture.cjs at ${new Date().toISOString()} -->`);
  out.push(`### ${DAY} - capture`);
  out.push('');
  out.push('| # | Published (IST) | Title | URL | Labels | Words | Images / with alt | In-body links to our own pages | Reader beacon |');
  out.push('| --- | --- | --- | --- | --- | ---: | --- | ---: | --- |');
  entries
    .slice()
    .sort((a, b) => new Date(b.published) - new Date(a.published))
    .forEach((p, i) => {
      const t = istParts(p.published);
      out.push(`| ${i + 1} | ${t.ist} (${t.pt}) | ${p.title} | ${p.url} | ${p.labels.join(', ')} | ${p.words} | ${p.images.length} / ${p.alts.filter(Boolean).length} | ${p.internalLinks.length} | ${p.beaconOk ? 'present' : (p.beacon ? `wrong endpoint (${p.beaconEndpoints.join(', ')})` : 'absent')} |`);
    });
  out.push('');
  out.push(`**Posts published ${DAY}:** ${today.length} (feed, measured). **Live posts total:** ${entries.length}. **Post URLs in sitemap.xml:** ${sitemapUrls.length}${sitemapUrls.length !== entries.length ? ' (mismatch with the feed - investigate)' : ''}.`);
  out.push('');
  const correct = entries.filter((p) => p.beaconOk).length;
  out.push(`**Reader counter:** ${correct} of ${entries.length} live posts carry a beacon that reports to the app; ${entries.length - correct} cannot report a reader-day at all.`);
  out.push('');
  out.push('| Saturday number | Value | Status | Source |');
  out.push('| --- | --- | --- | --- |');
  out.push(`| Posts published | ${today.length} | measured (final once the day closes) | Atom feed, ${BLOG} |`);
  out.push(`| Share of URLs indexed | ${share} | ${gsc && gsc.index ? 'manual read, live at read time' : 'no source - pass --gsc'} | Search Console URL Inspection per post URL |`);
  out.push(`| Impressions | ${impressions} | ${gsc ? gsc.performance_status || 'manual read' : 'no source - pass --gsc'} | Search Console Performance |`);
  out.push(`| Clicks | ${clicks} | ${gsc ? gsc.performance_status || 'manual read' : 'no source - pass --gsc'} | Search Console Performance |`);
  out.push(`| Reader-days | ${instrumented ? 'no source - read the app rollup' : 'not instrumented'} | ${instrumented ? 'no source' : 'no source exists for these posts'} | first-party beacon, server/stats/rollup.js |`);
  if (gsc && gsc.notes) {
    out.push('');
    out.push(`Notes from the Search Console read (${gsc.read_at}): ${gsc.notes}`);
  }
  console.log(out.join('\n'));

  if (uninstrumented.length) {
    console.error(`\nINSTRUMENT FAIL: ${uninstrumented.length} post(s) published on/after ${INSTRUMENT_FROM} cannot report a reader-day:`);
    for (const p of uninstrumented) console.error(`  ${p.url}${p.beacon ? ` (beacon reports to ${p.beaconEndpoints.join(', ') || 'nothing'})` : ' (no beacon)'}`);
    process.exit(1);
  }
}

main().catch((e) => {
  console.error(`capture failed: ${e.message}`);
  process.exit(2);
});
