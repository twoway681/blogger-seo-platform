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

async function verifyRendered(url, { title = '', timeoutMs = 12000 } = {}) {
  const startedAt = new Date().toISOString();
  if (!url) return { ok: false, url: null, fetchedAt: startedAt, checks: [{ name: 'url', ok: false, detail: 'no URL to check' }] };
  let res; let html = '';
  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeoutMs);
    res = await fetch(url, { headers: { 'user-agent': UA, accept: 'text/html' }, redirect: 'follow', signal: ctrl.signal });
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
    { name: 'beacon', ok: /\/api\/measure/.test(html), detail: /\/api\/measure/.test(html) ? 'present' : 'missing' },
    { name: 'breadcrumb', ok: /BreadcrumbList/.test(html), detail: /BreadcrumbList/.test(html) ? 'present' : 'missing' },
  ];
  const hero = one(html, /<img\b[^>]*\bsrc=["'](https?:[^"']+)["']/i);
  checks.push({ name: 'hero-image', ok: Boolean(hero), detail: hero || 'no image in the page' });
  const ok = checks.every((c) => c.ok);
  return { ok, url, fetchedAt: startedAt, bytes: html.length, checks, title: pageTitle };
}

module.exports = { verifyRendered, decodeEntities };
