'use strict';
// JSON-LD structured data builders (schema.org Article / BlogPosting).

const { buildDescription } = require('./serp');

function stripHtml(html) {
  return String(html || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
}

function firstImageUrl(html) {
  const m = String(html || '').match(/<img\b[^>]*\bsrc\s*=\s*["']([^"']+)["']/i);
  return m ? m[1] : null;
}

// The author node. A publication byline is an Organization, a named person is a Person; the
// page that explains the byline is `url`, and `description` is one sentence of background so
// the reader can judge the claim without leaving the page.
function authorNode({ name, url, description, type } = {}) {
  const node = { '@type': type || 'Person', name: String(name || '').trim() || 'Blog author' };
  if (/^https?:\/\//i.test(String(url || '').trim())) node.url = String(url).trim();
  const about = String(description || '').trim();
  if (about) node.description = about;
  return node;
}

/**
 * buildArticleSchema({ title, html, metaDescription, canonicalUrl, authorName, authorUrl, authorDescription, blogName, datePublished, dateModified })
 *
 * `authorUrl` is the author page: Google's article documentation lists `author.url` beside
 * `author.name`, and the attribution guidance asks that a reader be able to find out who is
 * making the claim. Without the url the name is a label with nowhere to go.
 */
function buildArticleSchema({ title, html, metaDescription, canonicalUrl, authorName, authorUrl, authorDescription, blogName, datePublished, dateModified }) {
  // A description cut at 160 characters mid-word reads as broken to anything that
  // quotes it, and a missing one is worse: it leaves the schema with no summary at
  // all. Fall back to the same generated description the editor shows.
  const description = (metaDescription || buildDescription({ html, title }).description || stripHtml(html).slice(0, 160)).trim();
  const image = firstImageUrl(html);
  const schema = {
    '@context': 'https://schema.org',
    '@type': 'Article',
    mainEntityOfPage: { '@type': 'WebPage', '@id': canonicalUrl },
    headline: String(title || '').slice(0, 110),
    description,
    author: authorNode({ name: authorName, url: authorUrl, description: authorDescription }),
    publisher: { '@type': 'Organization', name: blogName || authorName || 'Blog' },
    datePublished,
    dateModified: dateModified || datePublished,
    wordCount: stripHtml(html).split(/\s+/).filter(Boolean).length,
  };
  if (image) schema.image = [image];
  return schema;
}

function schemaScriptTag(schema) {
  // Escape "</script>" inside JSON so the tag can never break out of itself.
  const json = JSON.stringify(schema, null, 0).replace(/</g, '\\u003c');
  return `<script type="application/ld+json">${json}</script>`;
}

// Absolute http(s) URL, or null. A relative value is resolved against `base` when one
// is given, so a stored blog URL of "/" still yields the site root instead of shipping a
// relative breadcrumb item.
function absoluteUrl(value, base) {
  const raw = String(value == null ? '' : value).trim();
  if (!raw) return null;
  let url;
  try {
    url = base ? new URL(raw, base) : new URL(raw);
  } catch {
    return null;
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return null;
  return url.toString();
}

function siteRoot(pageUrl) {
  try {
    return new URL(pageUrl).origin + '/';
  } catch {
    return null;
  }
}

// Blogger's own BlogPosting covers the article on a stock (Contempo-family) theme, so
// the platform ships no competing Article node there. It adds the one thing that markup
// leaves out: a BreadcrumbList tied to the same post URL. On a theme that emits no
// BlogPosting at all (the four templates in templates/) this is the only JSON-LD the
// page carries - see docs/structured-data.md.
//
// Google requires at least two ListItems, each with `position` and `name`, and `item`
// on every entry except the last. Returns null when no absolute home URL can be built,
// because a half-built breadcrumb is worse than none.
function buildBreadcrumbSchema({ blogName, blogUrl, title, canonicalUrl }) {
  const page = absoluteUrl(canonicalUrl);
  if (!page) return null;
  const home = absoluteUrl(blogUrl, page) || siteRoot(page);
  if (!home) return null;
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    '@id': `${page}#breadcrumb`,
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: String(blogName || '').trim() || 'Home', item: home },
      { '@type': 'ListItem', position: 2, name: String(title || '').slice(0, 110), item: page },
    ],
  };
}

module.exports = { buildArticleSchema, buildBreadcrumbSchema, schemaScriptTag, absoluteUrl, authorNode };
