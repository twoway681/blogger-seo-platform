'use strict';
// The byline on every post names the publication, and links to the page that says what
// that author is. A named byline that is not a real person is a lie about who wrote the
// piece, and the Blogger profile name belongs to whoever signed the blog up rather than
// to the publication, so the name in the byline is the publication's own.
//
// What changed on 22 December 2026: the line used to be plain text, which left a reader
// with no way to find out who or what was making the claim - Google's own attribution
// guidance asks for exactly that background. The name is now a link to the author page
// (byline.html -> /p/author.html), and the line says in plain words that the publication
// is AI-written, so the reader does not have to click to learn it.
//
// It goes at the end of the body, immediately before the Related-reading block, because
// that is where the posts published before this was automated carry it. A blog whose byline
// moves around reads as careless, and three posts on AI Pulse plus all four on Setve Guides
// had none at all while the rest had one.

const AUTHOR_PAGE_PATH = '/p/author.html';

// The line this module used to write, and still accepts: "By <publication>." in a bare
// paragraph. Existing posts carry it, so it is read as "this post has a byline" - and an
// in-place update replaces it with the linked line rather than adding a second one.
const LEGACY_BYLINE_RE = /<p>\s*<em>\s*By\s+[^<]{1,60}<\/em>\s*<\/p>/i;
// The current line: a paragraph marked bs-byline whose name is a link to the author page.
const LINKED_BYLINE_RE = /<p[^>]*class="bs-byline"[^>]*>\s*<em>\s*By\s+<a\b[^>]*>[^<]{1,60}<\/a>/i;
const BYLINE_RE = new RegExp(`${LEGACY_BYLINE_RE.source}|${LINKED_BYLINE_RE.source}`, 'i');

function escapeHtml(value) {
  return String(value == null ? '' : value)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

// The author page a byline links to, on the blog the post is published to. Empty when the
// blog URL is unknown: a link that goes nowhere is worse than a byline without one.
function authorPageUrl(blogUrl) {
  const base = String(blogUrl || '').trim().replace(/\/+$/, '');
  if (!/^https?:\/\//i.test(base)) return '';
  return `${base}${AUTHOR_PAGE_PATH}`;
}

function bylineHtml(blogName, { authorUrl = '' } = {}) {
  const name = String(blogName || '').trim();
  if (!name) return '';
  const url = String(authorUrl || '').trim();
  const who = /^https?:\/\//i.test(url)
    ? `<a href="${escapeHtml(url)}" rel="author">${escapeHtml(name)}</a>`
    : escapeHtml(name);
  return `<p class="bs-byline"><em>By ${who}, an AI-written publication.</em></p>`;
}

// `relatedMarker` is passed in so this module does not depend on the links module.
function withByline(html, blogName, { relatedMarker = '<!-- blogsmith:related -->', authorUrl = '' } = {}) {
  const body = String(html || '');
  const line = bylineHtml(blogName, { authorUrl });
  if (!line) return { html: body, added: false, upgraded: false, changed: false, reason: 'no publication name' };
  if (LINKED_BYLINE_RE.test(body)) return { html: body, added: false, upgraded: false, changed: false, reason: 'already carries one' };
  // An unlinked byline from before this change becomes the linked one in place. The
  // surrounding body is left exactly as it is: only the byline paragraph changes, and it
  // changes by gaining a link and the disclosure, not by being moved or rewritten.
  if (LEGACY_BYLINE_RE.test(body)) {
    return { html: body.replace(LEGACY_BYLINE_RE, line), added: false, upgraded: true, changed: true, reason: 'linked in place' };
  }
  const cut = body.indexOf(relatedMarker);
  if (cut >= 0) return { html: `${body.slice(0, cut)}${line}\n${body.slice(cut)}`, added: true, upgraded: false, changed: true };
  return { html: `${body}\n${line}`, added: true, upgraded: false, changed: true };
}

module.exports = { bylineHtml, withByline, authorPageUrl, BYLINE_RE, LEGACY_BYLINE_RE, LINKED_BYLINE_RE, AUTHOR_PAGE_PATH };
