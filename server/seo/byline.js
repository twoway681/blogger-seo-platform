'use strict';
// The byline on every post is the publication's name, never a person: a named byline that
// is not a real person is a lie about who wrote the piece, and the Blogger profile name
// belongs to whoever signed the blog up rather than to the publication.
//
// It goes at the end of the body, immediately before the Related-reading block, because
// that is where the posts published before this was automated carry it. A blog whose byline
// moves around reads as careless, and three posts on AI Pulse plus all four on Setve Guides
// had none at all while the rest had one.
const BYLINE_RE = /<p>\s*<em>\s*By\s+[^<]{1,60}<\/em>\s*<\/p>/i;

function escapeHtml(value) {
  return String(value == null ? '' : value)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function bylineHtml(blogName) {
  const name = String(blogName || '').trim();
  if (!name) return '';
  return `<p><em>By ${escapeHtml(name)}.</em></p>`;
}

// `relatedMarker` is passed in so this module does not depend on the links module.
function withByline(html, blogName, { relatedMarker = '<!-- blogsmith:related -->' } = {}) {
  const body = String(html || '');
  const line = bylineHtml(blogName);
  if (!line) return { html: body, added: false, reason: 'no publication name' };
  if (BYLINE_RE.test(body)) return { html: body, added: false, reason: 'already carries one' };
  const cut = body.indexOf(relatedMarker);
  if (cut >= 0) return { html: `${body.slice(0, cut)}${line}\n${body.slice(cut)}`, added: true };
  return { html: `${body}\n${line}`, added: true };
}

module.exports = { bylineHtml, withByline, BYLINE_RE };
