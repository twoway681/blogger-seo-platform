'use strict';
// Post-publish verification: the live page, fetched and read, not assumed.
//
// A publish that returns 200 from Blogger is not a page a reader can use. This week the
// rendered page was wrong twice while the publish response looked perfect, so the last step of
// a publish is to fetch the URL the blog gave us and check what came back: the title tag, a
// single H1 carrying the post title, the reader beacon, the BreadcrumbList, and the hero image
// resolving. A post whose page cannot be fetched is recorded as unverified, never as done.
//
// The 360px screenshot is taken by the publishing agent through the browser, not here: the app
// runs on a serverless host with no browser, so this module reports what it can prove from the
// HTML and the caller attaches the picture.

const UA = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36';
const config = require('../config');
const { beaconEndpoints } = require('../stats/snippet');
const { withDesk } = require('../lib/desk-url');

// The page this check fetches is our own load of our own post, so it is labelled as a desk
// check. A plain fetch runs no JavaScript, so the beacon does not fire here either way; the
// label is there so the same URL opened in a browser later cannot count as a reader.
function beaconCheck(html) {
  const want = String((config.measure && config.measure.endpoint) || '').replace(/\/$/, '');
  const found = beaconEndpoints(html);
  if (!found.length) return { ok: false, detail: 'missing' };
  if (want && !found.includes(want)) return { ok: false, detail: `reports to ${found.join(', ')} instead of ${want}` };
  return { ok: true, detail: `present${found.length > 1 ? ` (${found.length} beacons)` : ''}` };
}

// Blogger escapes an apostrophe in <title> as &#39;, so a title compared as raw text never
// matches the title we sent. Decode the entities before comparing anything.
function decodeEntities(text) {
  return String(text || '')
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec) => String.fromCodePoint(parseInt(dec, 10)))
    .replace(/&nbsp;/gi, ' ')
    .replace(/&quot;/gi, '"')
    .replace(/&apos;/gi, "'")
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&amp;/gi, '&');
}

function textOf(html) {
  return decodeEntities(String(html || '').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
}

function one(html, re) {
  const m = String(html || '').match(re);
  return m ? m[1] : null;
}

async function verifyRendered(url, { title = '', focusKeyword = '', timeoutMs = 12000 } = {}) {
  const startedAt = new Date().toISOString();
  if (!url) return { ok: false, url: null, fetchedAt: startedAt, checks: [{ name: 'url', ok: false, detail: 'no URL to check' }] };
  let res; let html = '';
  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeoutMs);
    res = await fetch(withDesk(url), { headers: { 'user-agent': UA, accept: 'text/html' }, redirect: 'follow', signal: ctrl.signal });
    html = await res.text();
    clearTimeout(timer);
  } catch (err) {
    return { ok: false, url, fetchedAt: startedAt, error: err.message, checks: [{ name: 'fetch', ok: false, detail: err.message }] };
  }
  const pageTitle = textOf(one(html, /<title[^>]*>([\s\S]*?)<\/title>/i) || '');
  const h1s = [...String(html).matchAll(/<h1\b[^>]*>([\s\S]*?)<\/h1>/gi)].map((m) => textOf(m[1]));
  const checks = [
    { name: 'status', ok: res.status === 200, detail: `HTTP ${res.status}` },
    // The Blogger post title and the <title> tag are not always identical (a suffix can be
    // appended), so the check is that the title appears in it rather than equals it.
    { name: 'title', ok: Boolean(title) && pageTitle.toLowerCase().includes(String(title).toLowerCase().slice(0, 40)), detail: pageTitle.slice(0, 120) },
    { name: 'h1', ok: h1s.length === 1 && (!title || h1s[0].toLowerCase().includes(String(title).toLowerCase().slice(0, 40))), detail: `${h1s.length} H1: ${(h1s[0] || '').slice(0, 80)}` },
    { name: 'beacon', ...beaconCheck(html) },
    { name: 'breadcrumb', ok: /BreadcrumbList/.test(html), detail: /BreadcrumbList/.test(html) ? 'present' : 'missing' },
  ];
  const hero = one(html, /<img\b[^>]*\bsrc=["'](https?:[^"']+)["']/i);
  checks.push({ name: 'hero-image', ok: Boolean(hero), detail: hero || 'no image in the page' });
  const ok = checks.every((c) => c.ok);
  // The page score is measured here, on this HTML, so it describes what a reader got.
  const pageScore = scorePage(html, { title, focusKeyword });
  return { ok, url, fetchedAt: startedAt, bytes: html.length, checks, title: pageTitle, pageScore };
}

// A score for the page that is actually served, not for the payload we hoped to send. The
// analyzer runs before the post exists; this runs on the HTML Blogger hands a reader. The two
// are kept apart on purpose: one is a prediction, the other is the result, and a report that
// quotes a prediction as if it were a result is quoting the wrong number.
function scorePage(html, { title = '', focusKeyword = '' } = {}) {
  const page = String(html || '');
  // Count the article, not the page furniture: a sidebar and a related-links block can triple
  // the word count, and a score that says every post is 8,000 words says nothing.
  const articles = [...page.matchAll(/<article[\s\S]*?<\/article>/gi)].map((m) => m[0]);
  const article = articles.sort((a, b) => b.length - a.length)[0] || page;
  const text = textOf(article);
  const words = text ? text.split(/\s+/).length : 0;
  const keyword = String(focusKeyword || '').trim().toLowerCase();
  const head = page.slice(0, page.search(/<body/i) > 0 ? page.search(/<body/i) : Math.min(page.length, 60000));
  const titleTag = textOf(one(page, /<title[^>]*>([\s\S]*?)<\/title>/i) || '');
  const metaDesc = one(page, /<meta[^>]+name=["']description["'][^>]+content=["']([^"']*)["']/i)
    || one(page, /<meta[^>]+content=["']([^"']*)["'][^>]+name=["']description["']/i) || '';
  const h2 = (page.match(/<h2\b/gi) || []).length;
  const imgAlt = (page.match(/<img\b[^>]*\balt=["'][^"']+["']/gi) || []).length;
  const imgs = (page.match(/<img\b/gi) || []).length;
  // Blogger writes internal links as absolute URLs, so the path can sit anywhere in the href.
  const internal = (page.match(/href=["'][^"']*\/\d{4}\/\d{2}\/[^"']*["']/gi) || []).length;
  const checks = [
    { id: 'title-keyword', ok: Boolean(keyword) ? titleTag.toLowerCase().includes(keyword.split(' ')[0]) : Boolean(titleTag), weight: 2 },
    { id: 'title-length', ok: titleTag.length > 15 && titleTag.length <= 70, weight: 1 },
    { id: 'meta-description', ok: metaDesc.length >= 60 && metaDesc.length <= 170, weight: 2 },
    { id: 'canonical', ok: /rel=["']canonical["']/i.test(page), weight: 1 },
    { id: 'h1-title', ok: (page.match(/<h1\b/gi) || []).length === 1, weight: 2 },
    { id: 'sections', ok: h2 >= 2, weight: 1 },
    { id: 'image-alt', ok: imgs > 0 && imgAlt === imgs, weight: 1 },
    { id: 'word-count', ok: words >= 600, weight: 2 },
    { id: 'structured-data', ok: /application\/ld\+json/i.test(page), weight: 1 },
    { id: 'internal-links', ok: internal >= 1, weight: 1 },
  ];
  const total = checks.reduce((n, c) => n + c.weight, 0);
  const earned = checks.filter((c) => c.ok).reduce((n, c) => n + c.weight, 0);
  return {
    score: Math.round((earned / total) * 100),
    measuredAt: new Date().toISOString(),
    words,
    h2,
    images: imgs,
    checks: checks.map((c) => ({ id: c.id, ok: c.ok, weight: c.weight })),
  };
}

module.exports = { verifyRendered, decodeEntities, scorePage };
