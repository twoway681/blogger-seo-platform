'use strict';
// The social / Discover image contract for a published post.
//
// Blogger builds og:image and the post's featured image from the FIRST image in the
// body, and serves it through its resizing proxy as ...=w1200-h630-p-k-no-nu. That
// proxy carries "-no" (no upscale), so what a scraper receives is the smaller of
// 1200x630 and the source image. Measured on the live blog on 14 December 2026:
// every post shipped a 960px Wikimedia thumbnail and every og:image came back
// 960x630 - reachable, but 240px short of what Open Graph and Google Discover ask for.
//
// Google's Discover guidance (developers.google.com/search/docs/appearance/
// google-discover) asks for images at least 1200px wide, more than 300,000 total
// pixels, ideally 16:9, and for the page to allow large previews
// (max-image-preview:large, which the theme templates now ship).
//
// This module reads the composed post HTML and answers one question: will the image
// Blogger picks be big enough? When it will not, it asks the image pipeline to
// rebuild that hero at a wider source, and reports what happened either way so the
// publish result carries the fact instead of shipping a small card silently.

const remote = require('./remote');

const SOCIAL = {
  width: 1200,
  height: 630,
  minSourceWidth: 1200,
  minSourcePixels: 300000,
  aspect: 16 / 9,
};

function firstImageTag(html) {
  const m = String(html || '').match(/<img\b[^>]*>/i);
  if (!m) return null;
  const tag = m[0];
  const attr = (name) => {
    const mm = tag.match(new RegExp(name + '\\s*=\\s*("([^"]*)"|\'([^\']*)\'|([^\\s">]+))', 'i'));
    return mm ? (mm[2] != null ? mm[2] : mm[3] != null ? mm[3] : mm[4]) : null;
  };
  return {
    tag,
    src: attr('src'),
    width: Number(attr('width')) || null,
    height: Number(attr('height')) || null,
    alt: attr('alt') || '',
  };
}

// Wikimedia thumbnails carry their width in the path (.../1280px-Name.jpg), and that
// is the width a scraper downloads. Anything else has to be measured or declared.
function widthFromSrc(src) {
  const m = String(src || '').match(/\/(\d+)px-[^/?#]+$/);
  return m ? Number(m[1]) : null;
}

function checkSocialImage(html) {
  const img = firstImageTag(html);
  if (!img || !img.src) {
    return { ok: false, src: null, sourceWidth: null, reasons: ['no-image'] };
  }
  const sourceWidth = widthFromSrc(img.src) || img.width || null;
  const reasons = [];
  if (!sourceWidth) reasons.push('source-width-unknown');
  else if (sourceWidth < SOCIAL.minSourceWidth) reasons.push('source-under-1200');
  if (img.width && img.height && img.width * img.height < SOCIAL.minSourcePixels) reasons.push('under-300k-pixels');
  return {
    ok: reasons.length === 0,
    src: img.src,
    sourceWidth,
    declaredWidth: img.width,
    declaredHeight: img.height,
    alt: img.alt,
    reasons,
  };
}

/**
 * ensureSocialImage(html) -> { html, report }
 * report.action: 'none' (already big enough) | 'raised' (rebuilt wider) |
 *                'blocked' (nothing the pipeline can do - reported, not silent)
 */
async function ensureSocialImage(html) {
  const source = String(html || '');
  const before = checkSocialImage(source);
  if (before.ok) return { html: source, report: { ...before, action: 'none' } };
  if (before.reasons.includes('no-image')) {
    return {
      html: source,
      report: { ...before, action: 'blocked', note: 'post has no image, so Blogger has nothing to use for og:image' },
    };
  }
  const raised = await remote.raiseHeroWidth(source, { minWidth: SOCIAL.minSourceWidth });
  if (!raised.changed) {
    return {
      html: source,
      report: { ...before, action: 'blocked', note: raised.reason || 'no wider variant of this image is available' },
    };
  }
  const after = checkSocialImage(raised.html);
  return {
    html: raised.html,
    report: {
      ...after,
      action: after.ok ? 'raised' : 'blocked',
      previousSrc: before.src,
      previousWidth: before.sourceWidth,
      note: after.ok ? null : 'rebuilt wider but still under 1200px',
    },
  };
}

module.exports = { SOCIAL, checkSocialImage, ensureSocialImage, firstImageTag, widthFromSrc };
