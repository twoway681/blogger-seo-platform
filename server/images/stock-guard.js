'use strict';
// A stock photograph is not an image of the subject. Three posts reached the live blog
// carrying one: a graphics card that was not the card in the story, a stock schoolroom for a
// pricing piece, and a classroom in Kigali illustrating a US regulator's order about American
// children. The last is indefensible in a way a licence check cannot catch - the licence was
// fine and the caption was honest - so the publish path stops choosing for the author.
//
// A body whose hero image is a Wikimedia Commons hotlink does not publish unless the caller
// says it meant it. `allowStockImage: true` is that statement; without it the publish is held
// with an error naming the image.
//
// This is separate from server/images/stock.js, which is the stock picker itself (Unsplash,
// Pexels, or the local dry-run provider). This file only decides whether a body's image is
// one of those hotlinked stock photographs.
const STOCK_IMAGE_HOSTS = /(^|\.)(upload\.)?wikimedia\.org$/i;

function heroImageSrc(html) {
  const m = String(html || '').match(/<img\b[^>]*\bsrc=["']([^"']+)["']/i);
  return m ? m[1] : null;
}

function isStockUrl(src) {
  let host = '';
  try { host = new URL(String(src), 'https://example.invalid').hostname; } catch { host = ''; }
  return Boolean(host) && STOCK_IMAGE_HOSTS.test(host);
}

function stockImageGuard(html, { allowStockImage = false } = {}) {
  const src = heroImageSrc(html);
  if (!src) return { blocked: false, src: null, reason: 'no image in the body' };
  if (!isStockUrl(src)) return { blocked: false, src, reason: 'not a stock host' };
  if (allowStockImage) return { blocked: false, src, reason: 'stock image, acknowledged by the caller' };
  return { blocked: true, src, reason: 'stock image' };
}

module.exports = { stockImageGuard, heroImageSrc, isStockUrl, STOCK_IMAGE_HOSTS };
