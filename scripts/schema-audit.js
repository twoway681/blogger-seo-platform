#!/usr/bin/env node
'use strict';
// Structured-data audit for a live Blogger blog: Article/BlogPosting, BreadcrumbList
// and FAQPage, checked against what Google's rich results actually accept.
//
// Sources read 2026-12-14:
//   Article     https://developers.google.com/search/docs/appearance/structured-data/article
//   Breadcrumb  https://developers.google.com/search/docs/appearance/structured-data/breadcrumb
//   Gallery     https://developers.google.com/search/docs/appearance/structured-data/search-gallery
//   The gallery has no FAQ entry (only Education Q&A and Q&A Pages), and the old
//   /structured-data/faqpage page now redirects to the docs index, so FAQPage is
//   valid schema.org but not a supported rich result. It is reported, never demanded.
//
// Usage
//   node scripts/schema-audit.js --blog https://blogsmithai.blogspot.com
//   node scripts/schema-audit.js --dir /tmp/live --base https://blogsmithai.blogspot.com/
//   node scripts/schema-audit.js https://example.com/post.html [--json]
//
// Exit code 1 when any page has an error-level finding.

const fs = require('fs');
const path = require('path');

const ARTICLE_TYPES = new Set(['Article', 'NewsArticle', 'BlogPosting']);
const ENTITY_RE = /&(#\d+|#x[0-9a-fA-F]+|[a-zA-Z][a-zA-Z0-9]{1,9});/;
const BLOGGER_PLACEHOLDER = /blogger\.googleusercontent\.com\/img\/b\/U2hvZWJveA\//;

function extractJsonLd(html) {
  const nodes = [];
  const re = /<script[^>]*type\s*=\s*['"]application\/ld\+json['"][^>]*>([\s\S]*?)<\/script>/gi;
  let m;
  while ((m = re.exec(html))) {
    const raw = m[1].trim();
    if (!raw) continue;
    let parsed;
    try {
      parsed = JSON.parse(raw);
    } catch (err) {
      nodes.push({ __error: `unparseable JSON-LD (${err.message})` });
      continue;
    }
    const push = (n) => {
      if (!n || typeof n !== 'object') return;
      if (Array.isArray(n['@graph'])) n['@graph'].forEach(push);
      else nodes.push(n);
    };
    if (Array.isArray(parsed)) parsed.forEach(push);
    else push(parsed);
  }
  return nodes;
}

function typesOf(node) {
  const t = node['@type'];
  return Array.isArray(t) ? t : t ? [t] : [];
}

function canonicalOf(html) {
  const m = /<link[^>]*rel\s*=\s*['"]canonical['"][^>]*>/i.exec(html);
  if (!m) return null;
  const h = /href\s*=\s*['"]([^'"]+)['"]/i.exec(m[0]);
  return h ? h[1] : null;
}

function isoDate(value) {
  if (typeof value !== 'string' || !value.trim()) return { ok: false };
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return { ok: false };
  return { ok: true, hasZone: /(?:Z|[+-]\d{2}:?\d{2})$/i.test(value.trim()) };
}

function isAbsoluteHttp(value) {
  try {
    const u = new URL(String(value || ''));
    return u.protocol === 'http:' || u.protocol === 'https:';
  } catch {
    return false;
  }
}

function imageUrls(image) {
  if (!image) return [];
  const list = Array.isArray(image) ? image : [image];
  return list.map((i) => (typeof i === 'string' ? i : i && i.url)).filter(Boolean);
}

function textFields(node) {
  const out = [];
  for (const key of ['headline', 'description', 'name']) {
    if (typeof node[key] === 'string') out.push([key, node[key]]);
  }
  return out;
}

// Pure: audit one page. Returns { url, types, issues: [{severity, code, detail}] }.
function auditPage({ url, html }) {
  const issues = [];
  const add = (severity, code, detail) => issues.push({ severity, code, detail });
  const nodes = extractJsonLd(html);
  const canonical = canonicalOf(html);
  const isStaticPage = /\/p\/[^/]*\.html$/i.test(String(url || ''));
  const isPostUrl = /\/\d{4}\/\d{2}\//.test(String(url || ''));

  for (const n of nodes) {
    if (n.__error) add('error', 'unparseable', n.__error);
  }

  // Duplicates: more than one node of the same type on a single page.
  const seen = new Map();
  for (const n of nodes) {
    for (const t of typesOf(n)) seen.set(t, (seen.get(t) || 0) + 1);
  }
  for (const [t, count] of seen) {
    if (count > 1 && (ARTICLE_TYPES.has(t) || t === 'BreadcrumbList' || t === 'FAQPage')) {
      add('error', 'duplicate', `${count} ${t} nodes on one page; Google reads the first and the rest are noise`);
    }
  }

  const articles = nodes.filter((n) => typesOf(n).some((t) => ARTICLE_TYPES.has(t)));
  const crumbs = nodes.filter((n) => typesOf(n).includes('BreadcrumbList'));
  const faqs = nodes.filter((n) => typesOf(n).includes('FAQPage'));

  if (!articles.length) {
    add('warning', 'no-article', 'no Article/BlogPosting node: a theme that does not emit one leaves the page with no article markup');
  }

  for (const a of articles) {
    const label = typesOf(a).find((t) => ARTICLE_TYPES.has(t));
    if (isStaticPage) {
      add('error', 'article-on-static-page', `${label} on a static page: /p/ pages are About/Contact/listing pages, not articles`);
    }
    if (!a.headline || !String(a.headline).trim()) add('error', 'headline', 'headline is missing');
    else if (String(a.headline).length > 110) add('warning', 'headline-long', `headline is ${String(a.headline).length} chars; Google truncates long titles`);

    const imgs = imageUrls(a.image);
    if (!imgs.length) add('error', 'image', 'image is missing (Article image is a recommended property and drives the Discover thumbnail)');
    for (const img of imgs) {
      if (!isAbsoluteHttp(img)) add('error', 'image-url', `image is not an absolute http(s) URL: ${img}`);
      if (BLOGGER_PLACEHOLDER.test(img)) add('error', 'image-placeholder', 'image is the Blogger default banner, not a picture of this content');
    }
    const first = Array.isArray(a.image) ? a.image[0] : a.image;
    if (first && typeof first === 'object' && first.width && first.height && first.width * first.height < 50000) {
      add('warning', 'image-small', `image is ${first.width}x${first.height}; Google asks for at least 50K pixels`);
    }

    const pub = isoDate(a.datePublished);
    if (!pub.ok) add('error', 'date-published', 'datePublished is missing or not ISO 8601');
    else if (!pub.hasZone) add('warning', 'date-zone', 'datePublished has no timezone offset; Googlebot time is assumed');
    if (a.dateModified) {
      const mod = isoDate(a.dateModified);
      if (!mod.ok) add('error', 'date-modified', 'dateModified is not ISO 8601');
      else if (!mod.hasZone) add('warning', 'date-zone', 'dateModified has no timezone offset');
    }

    const author = Array.isArray(a.author) ? a.author[0] : a.author;
    if (!author || !author.name) add('error', 'author', 'author.name is missing');
    else {
      if (!author.url && !author.sameAs) add('warning', 'author-url', 'author has no url/sameAs; Google recommends one to disambiguate authors');
      if (author['@type'] === 'Person' && !author.url && /blog|pulse|news|daily|desk/i.test(String(author.name))) {
        add('warning', 'author-brand', `author is a Person named "${author.name}", which reads like the publication, not a person`);
      }
    }

    const publisher = a.publisher;
    if (!publisher || !publisher.name) add('error', 'publisher', 'publisher.name is missing');
    else if (/^blogger$/i.test(String(publisher.name))) {
      add('error', 'publisher-blogger', 'publisher is "Blogger" (Google\'s logo and name): the page names the platform as its publisher');
    }

    for (const [key, value] of textFields(a)) {
      if (ENTITY_RE.test(value)) add('warning', 'html-entity', `${key} contains an HTML entity: ${value.slice(0, 90)}`);
    }

    const mep = a.mainEntityOfPage;
    const mepId = typeof mep === 'string' ? mep : mep && mep['@id'];
    if (canonical && mepId && mepId !== canonical) {
      add('error', 'main-entity', `mainEntityOfPage ${mepId} does not match the canonical ${canonical}`);
    }
  }

  for (const b of crumbs) {
    const items = Array.isArray(b.itemListElement) ? b.itemListElement : [];
    if (items.length < 2) add('error', 'crumb-length', 'BreadcrumbList needs at least two ListItems');
    items.forEach((item, i) => {
      const last = i === items.length - 1;
      if (!item || !item.name) add('error', 'crumb-name', `position ${i + 1} has no name`);
      if (item.position !== i + 1) add('error', 'crumb-position', `position ${item.position} sits at index ${i + 1}`);
      if (item.item == null) {
        if (!last) add('error', 'crumb-item', `position ${i + 1} has no item; only the last entry may omit it`);
      } else if (!isAbsoluteHttp(item.item)) {
        add(last ? 'warning' : 'error', 'crumb-relative', `position ${i + 1} item is not an absolute URL: ${item.item}`);
      }
    });
    const last = items[items.length - 1];
    if (canonical && last && last.item && last.item !== canonical) {
      add('warning', 'crumb-last', `last crumb ${last.item} is not the canonical ${canonical}`);
    }
  }

  for (const f of faqs) {
    const qs = Array.isArray(f.mainEntity) ? f.mainEntity : f.mainEntity ? [f.mainEntity] : [];
    if (!qs.length) add('warning', 'faq-empty', 'FAQPage has no mainEntity questions');
    add('warning', 'faq-retired', 'FAQPage is not a supported Google rich result; keep it only where the page shows a real Q&A block');
  }

  if (isPostUrl && !crumbs.length) {
    add('warning', 'no-breadcrumb', 'post page has no BreadcrumbList');
  }

  return {
    url,
    types: nodes.flatMap(typesOf),
    issues,
    errors: issues.filter((i) => i.severity === 'error').length,
    warnings: issues.filter((i) => i.severity === 'warning').length,
  };
}

async function fetchText(url) {
  const res = await fetch(url, {
    headers: { 'user-agent': 'Mozilla/5.0 (compatible; BlogsmithSchemaAudit/1.0)' },
    redirect: 'follow',
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.text();
}

function sitemapUrls(xml) {
  return [...String(xml).matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/gi)].map((m) => m[1]);
}

function dirUrls(dir, base) {
  return fs.readdirSync(dir)
    .filter((f) => f.endsWith('.html'))
    .sort()
    .map((f) => ({
      file: path.join(dir, f),
      url: String(base || '').replace(/\/?$/, '/') + f.replace(/\.html$/, '.html').replace(/_/g, '/'),
    }));
}

async function collect(target) {
  if (target.dir) {
    return dirUrls(target.dir, target.base).map(({ file, url }) => ({ url, html: fs.readFileSync(file, 'utf8') }));
  }
  if (target.blog) {
    const base = target.blog.replace(/\/?$/, '/');
    const urls = [];
    for (const name of ['sitemap.xml', 'sitemap-pages.xml']) {
      try {
        urls.push(...sitemapUrls(await fetchText(base + name)));
      } catch (err) {
        console.error(`[schema-audit] ${base + name}: ${err.message}`);
      }
    }
    const unique = [...new Set(urls)];
    const out = [];
    for (const url of unique) {
      try {
        out.push({ url, html: await fetchText(url) });
      } catch (err) {
        out.push({ url, html: '', fetchError: err.message });
      }
    }
    return out;
  }
  const out = [];
  for (const url of target.urls) {
    try {
      out.push({ url, html: await fetchText(url) });
    } catch (err) {
      out.push({ url, html: '', fetchError: err.message });
    }
  }
  return out;
}

async function main(argv) {
  const opts = { urls: [], json: argv.includes('--json') };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--blog') opts.blog = argv[++i];
    else if (a === '--dir') opts.dir = argv[++i];
    else if (a === '--base') opts.base = argv[++i];
    else if (!a.startsWith('--')) opts.urls.push(a);
  }
  if (!opts.blog && !opts.dir && !opts.urls.length) {
    console.error('usage: node scripts/schema-audit.js --blog https://blog.blogspot.com | --dir DIR --base URL | URL...');
    return 2;
  }
  const pages = await collect(opts);
  const reports = pages.map((p) => (p.fetchError
    ? { url: p.url, types: [], issues: [{ severity: 'error', code: 'fetch', detail: p.fetchError }], errors: 1, warnings: 0 }
    : auditPage(p)));

  if (opts.json) {
    console.log(JSON.stringify(reports, null, 2));
  } else {
    for (const r of reports) {
      console.log(`\n${r.url}`);
      console.log(`  nodes: ${r.types.join(', ') || '(none)'}   errors: ${r.errors}  warnings: ${r.warnings}`);
      for (const i of r.issues) console.log(`  [${i.severity}] ${i.code}: ${i.detail}`);
    }
    const errs = reports.reduce((n, r) => n + r.errors, 0);
    const warns = reports.reduce((n, r) => n + r.warnings, 0);
    console.log(`\n${reports.length} pages, ${errs} errors, ${warns} warnings`);
  }
  return reports.some((r) => r.errors) ? 1 : 0;
}

module.exports = { auditPage, extractJsonLd, canonicalOf, imageUrls };

if (require.main === module) {
  main(process.argv.slice(2)).then((code) => process.exit(code)).catch((err) => {
    console.error(err.stack || err.message);
    process.exit(2);
  });
}
