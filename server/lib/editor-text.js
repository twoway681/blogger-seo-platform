'use strict';
// What a writer's body needs before the editor holds it.
//
// Two failures this prevents, both seen in a live editor session:
//   1. A body filled as text arrives with its tags showing ("<p><strong>Oracle..."
//      typed as characters), because a bulk fill into a contenteditable inserts
//      text, not markup. The editor's HTML view sends it through setContent
//      instead, which parses it.
//   2. A smart-dash keyboard, or a paste from another editor, turns a typed file
//      name into en dashes: results-2026-12-20 becomes results\u20132026\u201312\u201320.
//      Inside an address or a code sample that dash breaks the link or the file
//      name, so it is repaired where it matters. A prose en dash ("3\u20135 users")
//      is correct and is left alone.
//
// Nothing here cuts a body short: length in equals length out, apart from trimming.

const SMART_DASH = /[\u2013\u2014]/g;

function repairToken(value) {
  return String(value).replace(SMART_DASH, '-');
}

function repairSmartDashes(html) {
  let out = String(html == null ? '' : html);
  // Addresses: href and src values only.
  out = out.replace(/\b(href|src)\s*=\s*("[^"]*"|'[^']*')/gi, (match, name, quoted) => {
    const quote = quoted[0];
    return `${name}=${quote}${repairToken(quoted.slice(1, -1))}${quote}`;
  });
  // Code samples: a command, a file name or a URL the reader will copy.
  out = out.replace(/(<code\b[^>]*>)([\s\S]*?)(<\/code>)/gi, (m, open, body, close) => open + repairToken(body) + close);
  out = out.replace(/(<pre\b[^>]*>)([\s\S]*?)(<\/pre>)/gi, (m, open, body, close) => open + repairToken(body) + close);
  return out;
}

function prepareBodyHtml(html) {
  return repairSmartDashes(String(html == null ? '' : html)).trim();
}

module.exports = { repairSmartDashes, prepareBodyHtml };
