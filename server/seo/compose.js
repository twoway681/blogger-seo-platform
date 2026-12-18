'use strict';
// Compose the final Blogger API v3 post payload:
// sanitized semantic HTML + responsive <img> normalization + JSON-LD Article schema
// + canonical tag. Pure functions so tests can assert the exact payload.

const { buildArticleSchema, buildBreadcrumbSchema, schemaScriptTag } = require('./schema');
const { measureSnippet, hasSnippet, MARKER, ENDPOINT_RE } = require('../stats/snippet');

// Minimal HTML sanitizer for editor output: keep a semantic allowlist, strip scripts,
// event handlers and javascript: URLs. The editor (TipTap) already outputs clean HTML;
// this is the server-side guarantee.
const ALLOWED_TAGS = new Set(['p', 'h2', 'h3', 'h4', 'blockquote', 'ul', 'ol', 'li', 'a', 'img', 'strong', 'em', 'b', 'i', 'u', 's', 'code', 'pre', 'br', 'hr', 'figure', 'figcaption', 'table', 'thead', 'tbody', 'tr', 'th', 'td', 'span', 'picture', 'source']);

// <source> carries the responsive WebP candidates built by server/images/remote.js.
// Only these four attributes survive, and only an image MIME type is accepted.
const SOURCE_ATTRS = new Set(['media', 'type', 'srcset', 'sizes']);

function sanitizeSourceTags(html) {
  return html.replace(/<source\b[^>]*>/gi, (tag) => {
    const attrs = [];
    const re = /([a-zA-Z-]+)\s*=\s*("([^"]*)"|'([^']*)')/g;
    let m;
    while ((m = re.exec(tag))) {
      const name = m[1].toLowerCase();
      const value = m[3] != null ? m[3] : m[4];
      if (!SOURCE_ATTRS.has(name)) continue;
      if (/javascript:/i.test(value)) continue;
      if (name === 'type' && !/^image\//i.test(value)) continue;
      attrs.push(`${name}="${value.replace(/"/g, '&quot;')}"`);
    }
    return `<source ${attrs.join(' ')}>`;
  });
}

function sanitizeHtml(html) {
  let out = String(html || '');
  // H1 demotion first: post title is the H1 on Blogger; body H1s become H2s.
  out = out.replace(/<(\/?)h1\b/gi, '<$1h2');
  // Drop script/style/iframe/object/embed blocks entirely.
  out = out.replace(/<(script|style|iframe|object|embed|form|link|meta)\b[\s\S]*?<\/\1>/gi, '');
  out = out.replace(/<(script|style|iframe|object|embed|form|link|meta)\b[^>]*\/?>/gi, '');
  // Remove on* event handler attributes.
  out = out.replace(/\s+on[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '');
  // Neutralize javascript: URLs.
  out = out.replace(/(href|src)\s*=\s*(["']?)\s*javascript:[^"'>\s]*\2/gi, '$1="#"');
  // Drop tags outside the allowlist but keep their text content.
  out = out.replace(/<\/?([a-zA-Z][a-zA-Z0-9]*)\b[^>]*>/g, (match, tag) => {
    return ALLOWED_TAGS.has(tag.toLowerCase()) ? match : '';
  });
  out = sanitizeSourceTags(out);
  return out.trim();
}

// Ensure every <img> is responsive + lazy. Images inserted via the uploader already
// carry srcset; this normalizes anything pasted from elsewhere.
function normalizeImages(html) {
  return String(html || '').replace(/<img\b[^>]*>/gi, (tag) => {
    let t = tag;
    // Already responsive (server/images/remote.js did the work): leave it alone.
    if (/\bsrcset\s*=/i.test(t)) return t;
    if (!/\bloading\s*=/i.test(t)) t = t.replace(/\/?>$/, ' loading="lazy"$&');
    if (!/\bdecoding\s*=/i.test(t)) t = t.replace(/\/?>$/, ' decoding="async"$&');
    if (!/\bstyle\s*=/i.test(t)) t = t.replace(/\/?>$/, ' style="max-width:100%;height:auto;"$&');
    return t;
  });
}

function resolveCanonical({ blogUrl, publishedUrl }) {
  if (publishedUrl) return publishedUrl;
  // Placeholder canonical for drafts: the real Blogger URL replaces it on publish.
  return blogUrl || '';
}

/**
 * composePostPayload({
 *   blogId, blogUrl, title, html, metaDescription, labels,
 *   authorName, blogName, canonicalUrl, publishedIso, isDraft, scheduledAtIso,
 *   measureEndpoint
 * })
 * -> { payload, finalHtml, canonicalUrl, schema, measured }
 */
function composePostPayload({ blogId, blogUrl, title, html, metaDescription, labels = [], authorName, blogName, canonicalUrl, publishedIso, isDraft = false, scheduledAtIso, measureEndpoint = null } = {}) {
  const now = new Date().toISOString();
  const canonical = resolveCanonical({ blogUrl, publishedUrl: canonicalUrl });
  let cleanHtml = normalizeImages(sanitizeHtml(html));
  // sanitizeHtml strips scripts but keeps comments, so a body that already carried the beacon
  // arrives here as a bare marker. hasSnippet() reads either signal as "already instrumented",
  // so the orphan marker would stop the snippet being re-added and the post would ship
  // unmeasured. Drop the marker when the script it belongs to is gone.
  if (!ENDPOINT_RE.test(cleanHtml)) cleanHtml = cleanHtml.split(MARKER).join('');

  const schema = buildArticleSchema({
    title, html: cleanHtml, metaDescription, canonicalUrl: canonical, authorName, blogName,
    datePublished: publishedIso || scheduledAtIso || now, dateModified: now,
  });

  // NO canonical link in the body. Blogger emits the correct self-canonical in <head>;
  // a second one in the body pointing anywhere else is the most dangerous tag a post can
  // carry, so the platform stopped emitting it entirely.
  // One JSON-LD node only: a BreadcrumbList. Blogger's own BlogPosting already describes
  // the article, with the post URL as mainEntityOfPage and the image attached.
  // The breadcrumb needs the real post URL. On a first publish that URL only exists
  // after Blogger creates the post, so it is added right after the insert instead of
  // being guessed here as the blog root (which shipped a breadcrumb pointing at "/").
  const isPostUrl = /\/\d{4}\/\d{2}\//.test(String(canonical || ''));
  const crumbs = isPostUrl ? buildBreadcrumbSchema({ blogName, blogUrl, title, canonicalUrl: canonical }) : null;
  let finalHtml = crumbs ? `${schemaScriptTag(crumbs)}\n${cleanHtml}` : cleanHtml;

  // Reader counter. It goes on last, after sanitizeHtml, which strips every script
  // the editor produced: this one is the platform's, not the writer's, and it is the
  // only way a .blogspot.com blog with no analytics can say who read a post. The
  // marker keeps a re-publish from adding a second copy.
  const measured = Boolean(measureEndpoint) && !hasSnippet(finalHtml);
  if (measured) finalHtml = `${finalHtml}\n${measureSnippet({ endpoint: measureEndpoint })}`;

  const payload = {
    kind: 'blogger#post',
    blog: { id: String(blogId || '') },
    title: String(title || '').trim(),
    content: finalHtml,
  };
  if (Array.isArray(labels) && labels.length) payload.labels = labels.map((l) => String(l).trim()).filter(Boolean);
  if (isDraft) payload.isDraft = true;
  if (scheduledAtIso) payload.published = scheduledAtIso; // Blogger schedules future-dated posts.
  // A post that already carries a publish date keeps it. Blogger resets `published` to the
  // moment of the write when the field is absent, so an update that leaves it out re-dates a
  // live page and tells Google the piece is new. Sending the original back is what holds it.
  else if (publishedIso) payload.published = new Date(publishedIso).toISOString();

  return { payload, finalHtml, canonicalUrl: canonical, schema: crumbs, measured: measured || hasSnippet(finalHtml) };
}

function escapeAttr(s) {
  return String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

module.exports = { composePostPayload, sanitizeHtml, normalizeImages };
