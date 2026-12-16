'use strict';
// The beacon a published post carries: about 600 bytes of inline script, no
// external file, no cookie, no account. It reports the post path, the blog host and
// the referring host to this app; see server/stats/collector.js for what is stored.
//
// The marker comment is how the publish path knows a body already carries the
// snippet, so re-publishing a post cannot count it twice.

const MARKER = '<!--blogsmith:measure-->';

function measureSnippet({ endpoint } = {}) {
  const url = String(endpoint || '').trim();
  if (!/^https?:\/\//i.test(url)) return '';
  const target = JSON.stringify(url);
  // A page opened with ?desk=1 is the desk checking its own post, not a reader. The
  // flag travels with the beacon so the counter can keep those loads out of the
  // reader numbers; see docs/read-measurement.md.
  return `${MARKER}<script>!function(){try{var c=document.querySelector('link[rel=canonical]'),u=(c&&c.href)||location.href,h='',k=/[?&]desk=1(&|$)/.test(location.search)?'&d=1':'';try{h=document.referrer?new URL(document.referrer).hostname:''}catch(e){}var q=${target}+'?v=1&h='+encodeURIComponent(location.hostname)+'&p='+encodeURIComponent(new URL(u).pathname)+'&r='+encodeURIComponent(h)+k;if(navigator.sendBeacon){navigator.sendBeacon(q)}else{(new Image).src=q}}catch(e){}}();</script>`;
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

module.exports = { MARKER, ENDPOINT_RE, measureSnippet, hasSnippet };
