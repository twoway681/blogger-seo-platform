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
  return `${MARKER}<script>!function(){try{var c=document.querySelector('link[rel=canonical]'),u=(c&&c.href)||location.href,h='';try{h=document.referrer?new URL(document.referrer).hostname:''}catch(e){}var q=${target}+'?v=1&h='+encodeURIComponent(location.hostname)+'&p='+encodeURIComponent(new URL(u).pathname)+'&r='+encodeURIComponent(h);if(navigator.sendBeacon){navigator.sendBeacon(q)}else{(new Image).src=q}}catch(e){}}();</script>`;
}

function hasSnippet(html) {
  return String(html || '').includes(MARKER);
}

module.exports = { MARKER, measureSnippet, hasSnippet };
