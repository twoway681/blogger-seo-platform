'use strict';
// The beacon a published post carries: about 700 bytes of inline script, no
// external file, no cookie of its own, no account. It reports the post path, the blog
// host and the referring host to this app; see server/stats/collector.js for what is stored.
//
// The marker comment is how the publish path knows a body already carries the
// snippet, so re-publishing a post cannot count it twice.
//
// Two snippets exist and they share one guard:
//   measureSnippet() - appended to a post body by the publish path and by
//                      scripts/instrument-posts.mjs.
//   themeSnippet()   - pasted once into the Blogger theme, just before </body>, which is
//                      the only way to cover a post edited in Blogger's own editor and the
//                      blog's pages. Blogger's API has no theme endpoint, so that paste is
//                      a person's job (docs/platform/reader-instrumentation.md).
// Whichever runs first sets window.__bsMeasure and the other stands down, so a page that
// carries both cannot count one reader twice. The theme snippet also refuses to fire when
// the document already holds a beacon script - that is what keeps a body written before the
// guard existed from being counted twice by the theme.

const MARKER = '<!--blogsmith:measure-->';
const THEME_MARKER = '<!--blogsmith:measure-theme-->';

// The send. `d=1` marks a load as ours (the desk checking its own post) rather than a
// reader's. Two ways to be ours: the page was opened with ?desk=1, or it was opened in a
// browser carrying the desk cookie `bs_desk=1` (docs/platform/reader-instrumentation.md).
// The cookie is the structural half: set once in the desk's browser, every check after that
// is labelled without anyone remembering a query string.
function beaconSend(endpoint) {
  const target = JSON.stringify(endpoint);
  return `var c=document.querySelector('link[rel=canonical]'),u=(c&&c.href)||location.href,h='',k=(/[?&]desk=1(&|$)/.test(location.search)||/(^|;\\s*)bs_desk=1(;|$)/.test(document.cookie))?'&d=1':'';try{h=document.referrer?new URL(document.referrer).hostname:''}catch(e){}var q=${target}+'?v=1&h='+encodeURIComponent(location.hostname)+'&p='+encodeURIComponent(new URL(u).pathname)+'&r='+encodeURIComponent(h)+k;if(navigator.sendBeacon){navigator.sendBeacon(q)}else{(new Image).src=q}`;
}

function endpointUrl(endpoint) {
  const url = String(endpoint || '').trim();
  return /^https?:\/\//i.test(url) ? url : '';
}

function measureSnippet({ endpoint } = {}) {
  const url = endpointUrl(endpoint);
  if (!url) return '';
  return `${MARKER}<script>!function(){try{if(window.__bsMeasure)return;window.__bsMeasure=1;${beaconSend(url)}}catch(e){}}();</script>`;
}

// The theme copy. Wrapped in CDATA because it lives in Blogger's XML template, where a bare
// `<` or `&` in the script would stop the theme saving.
function themeSnippet({ endpoint } = {}) {
  const url = endpointUrl(endpoint);
  if (!url) return '';
  const guard = "if(window.__bsMeasure)return;var me=document.currentScript,all=document.scripts,i=0,n=all.length;for(;i<n;i++){var s=all[i];if(s!==me&&s.textContent&&s.textContent.indexOf('/api/measure')>-1)return}window.__bsMeasure=1;";
  return `${THEME_MARKER}<script>//<![CDATA[\n!function(){try{${guard}${beaconSend(url)}}catch(e){}}();\n//]]></script>`;
}

// Blogger strips HTML comments from a published body while keeping the script, so the
// marker comment alone cannot be the test: a body republished through Blogger's editor
// came back carrying the beacon but no comment, and hasSnippet() then appended a second
// one and the page counted twice. The snippet's own endpoint URL survives Blogger, so
// either signal means the body is already instrumented.
const ENDPOINT_RE = /\/api\/measure/;

function hasSnippet(html) {
  const s = String(html || '');
  return s.includes(MARKER) || ENDPOINT_RE.test(s);
}

// Which endpoint a body's beacon reports to. A post can carry a beacon and still measure
// nothing: the FTC post's pointed at the blog itself (`blogsmithai.blogspot.com/api/measure`),
// which is a 404 on every reader, and presence alone said "instrumented". The URL is what
// decides whether the hit can arrive.
const ENDPOINT_IN_HTML = /https?:\/\/[^"'\s)]*\/api\/measure/g;

function beaconEndpoints(html) {
  const s = String(html || '');
  return [...new Set((s.match(ENDPOINT_IN_HTML) || []).map((u) => u.replace(/[?&#].*$/, '')))];
}

function pointsAt(html, endpoint) {
  const want = endpointUrl(endpoint);
  if (!want) return false;
  return beaconEndpoints(html).includes(want.replace(/\/$/, ''));
}

module.exports = { MARKER, THEME_MARKER, ENDPOINT_RE, measureSnippet, themeSnippet, hasSnippet, beaconEndpoints, pointsAt };
