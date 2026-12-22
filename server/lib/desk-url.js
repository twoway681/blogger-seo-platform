'use strict';
// Marking a load as ours.
//
// The reader beacon cannot tell a person from our own browser: the desk's check of a post it
// just published is a real Chrome on the real page, and until now it landed as a reader. The
// fix is a flag the page carries, and there are two ways to carry it:
//
//   ?desk=1        in the URL. withDesk() adds it, and every scripted check uses withDesk()
//                  rather than composing a blog URL by hand.
//   bs_desk=1      as a first-party cookie on the blog's domain, set once in the desk's
//                  browser (docs/platform/reader-instrumentation.md). Every page opened in
//                  that browser is then labelled without anyone remembering a query string.
//
// The beacon reads both (server/stats/snippet.js) and sends d=1; the collector stores the hit
// as a desk hit, and rollup() keeps desk hits out of every reader number.

function withDesk(url) {
  const raw = String(url || '').trim();
  if (!raw) return raw;
  try {
    const u = new URL(raw);
    if (!u.searchParams.has('desk')) u.searchParams.set('desk', '1');
    return u.toString();
  } catch (err) {
    // A relative or malformed URL is returned untouched rather than mangled.
    return raw;
  }
}

function isDeskUrl(url) {
  try {
    return new URL(String(url)).searchParams.get('desk') === '1';
  } catch (err) {
    return /[?&]desk=1(&|$)/.test(String(url || ''));
  }
}

// The cookie a browser check can carry instead of the query string.
const DESK_COOKIE = 'bs_desk';

module.exports = { withDesk, isDeskUrl, DESK_COOKIE };
