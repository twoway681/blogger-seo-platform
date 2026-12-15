#!/usr/bin/env node
'use strict';
// Audit everything a crawler or a feed reader touches on a live Blogger blog:
// robots.txt, the Atom and RSS feeds, sitemap.xml, sitemap-pages.xml, the favicon
// and touch icons, the error page, and the pagination links.
//
//   node scripts/crawl-audit.mjs                                  # the AI Pulse blog
//   node scripts/crawl-audit.mjs --blog https://example.blogspot.com
//   node scripts/crawl-audit.mjs --json                           # machine-readable
//   node scripts/crawl-audit.mjs --dir /tmp/live --base https://blogsmithai.blogspot.com
//   node scripts/crawl-audit.mjs --no-status                      # skip the per-URL status pass
//
// Exit code 1 when any finding is an error, 2 when the blog could not be read.
//
// One trap this script exists to encode: asking Blogger for a dozen URLs in a row
// makes it answer 302 to google.com/sorry, a bot check, not a redirect on the
// page. Read as a redirect it looks like three broken sitemap URLs. Any response
// whose Location is a google.com/sorry URL is retried once, then reported as
// "throttled" and left unverified rather than counted as broken.

const {
  auditSurface,
  icoSizes,
  sitemapSummary,
} = require('../server/crawl/surface');

const DEFAULT_BLOG = 'https://blogsmithai.blogspot.com';
const UA = 'Mozilla/5.0 (compatible; blogsmith-crawl-audit/1.0; +https://blogsmithai.blogspot.com)';

function parseArgs(argv) {
  const opts = {
    blog: DEFAULT_BLOG, dir: '', base: '', json: false, status: true, delay: 1500, timeout: 25000, help: false,
  };
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (a === '--blog') opts.blog = argv[++i];
    else if (a === '--dir') opts.dir = argv[++i];
    else if (a === '--base') opts.base = argv[++i];
    else if (a === '--json') opts.json = true;
    else if (a === '--no-status') opts.status = false;
    else if (a === '--delay') opts.delay = Number(argv[++i]) || 0;
    else if (a === '--timeout') opts.timeout = Number(argv[++i]) || 25000;
    else if (a === '--help' || a === '-h') opts.help = true;
  }
  return opts;
}

const sleep = (ms) => new Promise((resolve) => { setTimeout(resolve, ms); });

function isBotCheck(res, body) {
  const location = res.headers.get('location') || '';
  if (/google\.com\/sorry/.test(location)) return true;
  return res.status === 429 || /unusual traffic|our systems have detected/i.test(String(body || '').slice(0, 2000));
}

async function get(url, opts) {
  const attempt = async () => {
    const res = await fetch(url, { headers: { 'User-Agent': UA }, redirect: 'manual', signal: AbortSignal.timeout(opts.timeout) });
    let body = '';
    if (res.status >= 200 && res.status < 400) body = await res.text();
    return { status: res.status, headers: res.headers, body };
  };
  let out = await attempt();
  if (isBotCheck(out, out.body)) {
    await sleep(6000);
    out = await attempt();
    if (isBotCheck(out, out.body)) return { ...out, throttled: true, status: null };
  }
  return out;
}

async function readLocal(dir, name) {
  const fs = require('fs');
  const path = require('path');
  try {
    return fs.readFileSync(path.join(dir, name), 'utf8');
  } catch {
    return null;
  }
}

async function main(argv) {
  const opts = parseArgs(argv);
  if (opts.help) {
    console.log('usage: node scripts/crawl-audit.mjs [--blog URL] [--dir DIR --base URL] [--json] [--no-status] [--delay MS]');
    return 0;
  }
  const base = (opts.dir ? (opts.base || DEFAULT_BLOG) : opts.blog).replace(/\/$/, '');
  const blog = opts.dir ? '' : base;

  const read = async (name, path) => {
    if (opts.dir) return readLocal(opts.dir, name);
    const res = await get(`${blog}${path}`, opts);
    if (res.throttled) return { __throttled: true };
    return res.body;
  };

  const robots = await read('robots.txt', '/robots.txt');
  await sleep(opts.delay);
  const sitemap = await read('sitemap.xml', '/sitemap.xml');
  await sleep(opts.delay);
  const pagesSitemap = await read('sitemap-pages.xml', '/sitemap-pages.xml');
  await sleep(opts.delay);
  const feedAtom = await read('atom.xml', '/feeds/posts/default');
  await sleep(opts.delay);
  const feedRss = await read('rss.xml', '/feeds/posts/default?alt=rss');
  await sleep(opts.delay);
  const homeHtml = await read('home.html', '/');
  await sleep(opts.delay);

  const text = (value) => (typeof value === 'string' ? value : null);
  const robotsText = text(robots);

  // The second page of posts: the URL the home page's "older posts" link points at.
  let secondHtml = null;
  let paginationPath = null;
  if (homeHtml) {
    const m = /href=("|')([^"']*updated-max=[^"']*)\1/.exec(homeHtml);
    if (m) {
      paginationPath = m[2].replace(/&amp;/g, '&');
      const url = /^https?:/i.test(paginationPath) ? paginationPath : `${base}${paginationPath}`;
      if (opts.dir) secondHtml = await readLocal(opts.dir, 'page2.html');
      else {
        await sleep(opts.delay);
        const res = await get(url, opts);
        secondHtml = res.throttled ? null : res.body;
      }
    }
  }

  let errorPage = null;
  if (opts.dir) {
    const html = await readLocal(opts.dir, '404.html');
    if (html) errorPage = { status: 404, html };
  } else {
    await sleep(opts.delay);
    const res = await get(`${base}/crawl-audit-does-not-exist-${Date.now()}.html`, opts);
    if (!res.throttled) errorPage = { status: res.status, html: res.body };
  }

  let ico = [];
  if (!opts.dir) {
    await sleep(opts.delay);
    try {
      const res = await fetch(`${base}/favicon.ico`, { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(opts.timeout) });
      if (res.ok) ico = icoSizes(Buffer.from(await res.arrayBuffer()));
    } catch {
      ico = [];
    }
  }

  // How many posts does the sitemap claim? The feed is expected to agree.
  let expectEntries;
  if (sitemap) {
    const summary = sitemapSummary(sitemap);
    if (summary.kind === 'urlset') expectEntries = summary.urls.length;
    else if (summary.kind === 'sitemapindex') expectEntries = undefined;
  }

  // Per-URL status pass, deliberately slow: this is the check that trips Blogger's
  // bot check when it is run quickly.
  const statusesFor = async (xml) => {
    if (!xml || !opts.status) return undefined;
    const summary = sitemapSummary(xml);
    const list = summary.kind === 'urlset' ? summary.urls : summary.children;
    const out = [];
    for (const item of list) {
      if (!item.loc) continue;
      await sleep(opts.delay);
      const res = await get(item.loc, opts);
      out.push({ url: item.loc, status: res.throttled ? undefined : res.status, throttled: Boolean(res.throttled) });
    }
    return out;
  };

  const sitemapStatuses = await statusesFor(sitemap);
  const pagesStatuses = await statusesFor(pagesSitemap);

  const result = auditSurface({
    base,
    robots: robotsText,
    robotsOptions: {
      requiredSitemaps: [`${base}/sitemap.xml`, `${base}/sitemap-pages.xml`],
    },
    feedAtom: text(feedAtom),
    feedRss: text(feedRss),
    sitemap: text(sitemap),
    pagesSitemap: text(pagesSitemap),
    sitemapStatuses,
    pagesStatuses,
    homeHtml: text(homeHtml),
    secondHtml: text(secondHtml),
    errorPage,
    icoSizes: ico,
    expectEntries,
  });

  const throttled = [robots, sitemap, pagesSitemap, feedAtom, feedRss, homeHtml]
    .some((value) => value && value.__throttled);

  if (opts.json) {
    console.log(JSON.stringify({
      base,
      checkedAt: new Date().toISOString(),
      paginationPath,
      expectEntries,
      counts: result.counts,
      findings: result.findings,
      throttled,
    }, null, 2));
  } else {
    console.log(`crawl surface: ${base}`);
    console.log(`checked ${new Date().toISOString()}${opts.dir ? ' (from saved files)' : ''}`);
    if (paginationPath) console.log(`pagination: ${paginationPath}`);
    if (typeof expectEntries === 'number') console.log(`sitemap.xml lists ${expectEntries} post URL(s)`);
    if (throttled) console.log('note: part of the crawl hit the host\'s bot check; those checks are reported as unverified');
    console.log('');
    for (const f of result.findings) {
      const mark = f.level === 'error' ? 'ERROR' : f.level === 'warn' ? 'WARN ' : 'ok   ';
      console.log(`  ${mark} ${f.id}: ${f.detail}`);
      if (f.evidence) console.log(`        ${String(f.evidence).slice(0, 300)}`);
    }
    console.log('');
    console.log(`${result.counts.error} error(s), ${result.counts.warn} warning(s), ${result.counts.ok} ok`);
  }
  return result.counts.error ? 1 : 0;
}

module.exports = { main, parseArgs, get };

if (require.main === module) {
  main(process.argv.slice(2)).then((code) => process.exit(code)).catch((err) => {
    console.error(err.stack || err.message);
    process.exit(2);
  });
}
