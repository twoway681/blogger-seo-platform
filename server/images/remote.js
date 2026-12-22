'use strict';
// Remote image optimization for Blogger post bodies.
//
// Why this exists: Blogger's API v3 has no image-upload endpoint, so a post that
// uses a photo hosted elsewhere keeps a hotlink to that host. Neither Blogger-native
// route fixes a hotlink:
//   - Blogger's CDN (blogger.googleusercontent.com) only serves files uploaded
//     through the web editor. There is no API path to upload one, so the pipeline
//     cannot put a new photo there automatically.
//   - Blogger's resizing proxy (lh3.googleusercontent.com/blogger_img_proxy/...)
//     does resize to any width and does return WebP when asked, but its token is
//     minted by Blogger per image and is not derivable outside a rendered page.
// What is left, and what this module does, is serve responsive sources from the
// image's own host. Wikimedia is the practical case: it publishes a fixed set of
// standard thumbnail widths (330, 500, 960, 1280...), rejects any other width for
// hotlinks, and returns WebP for any of them when the thumbnail path ends in .webp.
//
// Output shape (hero image; the phone source is scoped so a phone never downloads
// the desktop file):
//   <picture>
//     <source media="(max-width: 44.99rem)" type="image/webp"
//             srcset=".../330px-x.jpg.webp 330w, .../500px-x.jpg.webp 500w" sizes="calc(100vw - 67px)">
//     <source type="image/webp"
//             srcset=".../500px-x.jpg.webp 500w, .../960px-x.jpg.webp 960w" sizes="640px">
//     <img src=".../960px-x.jpg" srcset=".../500px-x.jpg 500w, .../960px-x.jpg 960w"
//          sizes="(min-width: 45rem) 640px, calc(100vw - 67px)" width="960" height="768"
//          alt="..." loading="eager" fetchpriority="high" decoding="async">
//   </picture>

const sharp = require('sharp');

// Layout facts of the reading theme, measured on the live post at 360px.
// The reading column is 40rem on desktop. On a phone the column is 100vw - 67px:
// 32px of body margin plus 1.1rem (35.2px) of post-body padding each side.
// It was 147px while Blogger's stock `figure { margin: 0 40px }` still applied: those
// 80px of side margin held the hero at 213px wide inside a 293px column, and claiming
// the narrower slot kept the browser off the 960px file. The theme edit in
// docs/blog-theme-performance.md drops the figure margins below 45rem, so the slot is
// the column again and this hint has to say so. Ship the two together: this constant
// with the old theme would ask for a source wider than the slot, without it.
const SLOT_PHONE = 'calc(100vw - 67px)';
const SLOT_DESKTOP = '640px';
const MOBILE_QUERY = '(max-width: 44.99rem)';
const SIZES = `(min-width: 45rem) ${SLOT_DESKTOP}, ${SLOT_PHONE}`;

// Wikimedia's standard hotlink widths (mediawiki.org/wiki/Common_thumbnail_sizes).
// Anything else is answered with HTTP 400, which is why "just ask for 586px" fails.
const WIDTHS = [330, 500, 960];

// Blogger builds og:image and the post's featured image from the first image in the
// body, and its resizing proxy carries "-no" (no upscale): a 960px hero renders as a
// 960x630 card. Measured on the live blog on 14 December 2026. So the hero is planned
// at a source wide enough for the 1200x630 card, using the larger standard thumbs.
const SOCIAL_MIN_SOURCE = 1200;
const HERO_WIDTHS = [1280, 1600];

const BLOGGER_HOSTS = /(^|\.)(blogger\.googleusercontent\.com|googleusercontent\.com|bp\.blogspot\.com|blogspot\.com)$/i;
// Hosts that already serve our own assets: this repo's files, and GitHub's CDN in front of them.
const OUR_ASSET_HOSTS = /^(raw|objects|media)\.githubusercontent\.com$/i;
const UA = 'blogsmith-image-pipeline/1.0 (+https://blogsmithai.blogspot.com)';

function esc(s) {
  return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function parseAttrs(tag) {
  const attrs = {};
  const body = tag.replace(/^<img\b/i, '').replace(/\/?>$/, '');
  const re = /([a-zA-Z_:][-a-zA-Z0-9_:.]*)\s*=\s*("([^"]*)"|'([^']*)'|([^\s"'>]+))/g;
  let m;
  while ((m = re.exec(body))) attrs[m[1].toLowerCase()] = m[3] != null ? m[3] : m[4] != null ? m[4] : m[5];
  return attrs;
}

/**
 * parseWikimedia(src) -> { dir, file } | null
 * dir is always the /thumb/ directory form, file the bare filename.
 */
function parseWikimedia(src) {
  let u;
  try { u = new URL(String(src)); } catch { return null; }
  if (!/(^|\.)wikimedia\.org$/i.test(u.hostname)) return null;
  if (u.pathname.includes('/math/') || /\.svg$/i.test(u.pathname)) return null;
  const parts = u.pathname.split('/').filter(Boolean); // wikipedia, commons, [thumb,] h1, h2, file..., [<w>px-file]
  if (parts.length < 5) return null;
  const [project, repo] = parts;
  const isThumb = parts[2] === 'thumb';
  let file = parts[parts.length - 1];
  if (isThumb) {
    const m = file.match(/^(?:lossy-)?(?:page\d+-)?\d+px-(.+)$/);
    if (!m) return null;
    file = m[1].replace(/\.webp$/i, '');
  }
  const hashDirs = isThumb ? parts.slice(3, 5) : parts.slice(2, 4);
  if (hashDirs.length < 2) return null;
  return { dir: `/${project}/${repo}/thumb/${hashDirs.join('/')}`, file };
}

function variantUrl(parsed, width, ext) {
  return `https://upload.wikimedia.org${parsed.dir}/${parsed.file}/${width}px-${parsed.file}${ext}`;
}

// --- probing ---------------------------------------------------------------
// One MediaWiki imageinfo call per image gives the original pixel size: that is
// both the source of the width/height attributes and the upper bound on the
// widths the host will serve (a width above the original is answered with 400).
// If the API is unreachable, fall back to HEAD probes plus a small GET for size.
const probeCache = new Map();

async function get(url, init = {}) {
  // Wikimedia answers 429 to a burst and 403 to a request with no User-Agent, so
  // send one and back off before giving up.
  let last = null;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    // Every outbound call on the publish path needs a deadline. Node's fetch has none, so a
    // stalled connection hangs the whole publish - which is what left the button counting to 122
    // seconds on 21 December with no post and no error.
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 10000);
    // eslint-disable-next-line no-await-in-loop
    const res = await fetch(url, { ...init, headers: { 'user-agent': UA, ...(init.headers || {}) }, signal: controller.signal })
      .finally(() => clearTimeout(timer));
    if (res.status !== 429 && res.status < 500) return res;
    last = res;
    // eslint-disable-next-line no-await-in-loop
    if (attempt < 2) await new Promise((r) => setTimeout(r, 700 * (attempt + 1)));
  }
  return last;
}

function fileTitle(parsed) {
  let name = parsed.file;
  try { name = decodeURIComponent(name); } catch { /* keep as-is */ }
  return `File:${name.replace(/_/g, ' ')}`;
}

async function imageInfo(parsed) {
  const key = `info:${parsed.dir}/${parsed.file}`;
  if (probeCache.has(key)) return probeCache.get(key);
  let info = null;
  try {
    const url = 'https://commons.wikimedia.org/w/api.php?action=query&format=json&prop=imageinfo&iiprop=size'
      + `&titles=${encodeURIComponent(fileTitle(parsed))}`;
    const res = await get(url);
    if (res && res.ok) {
      const json = await res.json();
      const pages = (json.query && json.query.pages) || {};
      const page = Object.values(pages)[0];
      const ii = page && page.imageinfo && page.imageinfo[0];
      if (ii && ii.width && ii.height) info = { width: ii.width, height: ii.height };
    }
  } catch { info = null; }
  probeCache.set(key, info);
  return info;
}

async function headOk(url) {
  if (probeCache.has(url)) return probeCache.get(url);
  let ok = false;
  try {
    const res = await get(url, { method: 'HEAD' });
    ok = Boolean(res && res.ok);
  } catch { ok = false; }
  probeCache.set(url, ok);
  return ok;
}

async function dimensions(url) {
  const key = `dims:${url}`;
  if (probeCache.has(key)) return probeCache.get(key);
  let dims = null;
  try {
    const res = await get(url);
    if (res && res.ok) {
      const buf = Buffer.from(await res.arrayBuffer());
      const meta = await sharp(buf).metadata();
      if (meta.width && meta.height) dims = { width: meta.width, height: meta.height };
    }
  } catch { dims = null; }
  probeCache.set(key, dims);
  return dims;
}

function clearProbeCache() { probeCache.clear(); }

/**
 * plan(parsed, { minWidth }) -> { widths, dims } | null
 * minWidth asks for a source at least that wide (the social-card hero). The API's
 * width is the file's original, so a larger standard thumb is probed for real
 * rather than assumed: Wikimedia answers 400 for a width above the original.
 */
async function plan(parsed, { minWidth = 0 } = {}) {
  const info = await imageInfo(parsed);
  const wanted = minWidth ? HERO_WIDTHS.filter((w) => w >= minWidth) : [];
  if (info) {
    const widths = WIDTHS.filter((w) => w < info.width);
    if (wanted.length && (widths[widths.length - 1] || 0) < minWidth) {
      for (const w of wanted) {
        // eslint-disable-next-line no-await-in-loop
        if (await headOk(variantUrl(parsed, w, ''))) { widths.push(w); break; }
      }
    }
    if (widths.length < 2) return null;
    return { widths, dims: info };
  }
  const widths = [];
  for (const w of [...WIDTHS, ...wanted]) {
    // eslint-disable-next-line no-await-in-loop
    if (await headOk(variantUrl(parsed, w, ''))) widths.push(w);
  }
  if (widths.length < 2) return null;
  return { widths, dims: await dimensions(variantUrl(parsed, widths[0], '.webp')) };
}

/**
 * buildPicture(parsed, widths, { alt, hero, style, dims, originalSrc }) -> { html, info }
 */
function buildPicture(parsed, widths, { alt = '', hero = false, style = '', dims = null, originalSrc = '' } = {}) {
  const jpg = (w) => variantUrl(parsed, w, '');
  const webp = (w) => variantUrl(parsed, w, '.webp');
  const phoneWidths = widths.filter((w) => w <= 500);
  const desktopWidths = widths.filter((w) => w >= 500);
  const largest = widths[widths.length - 1];
  const ratio = dims ? dims.height / dims.width : null;
  const boxH = ratio ? Math.round(largest * ratio) : null;

  const loadAttrs = hero ? 'loading="eager" fetchpriority="high" decoding="async"' : 'loading="lazy" decoding="async"';
  const dimAttrs = boxH ? ` width="${largest}" height="${boxH}"` : '';
  const styleAttr = ` style="${esc(style || 'width:100%;height:auto;border-radius:4px')}"`;

  const html = [
    '<picture>',
    `<source media="${MOBILE_QUERY}" type="image/webp" srcset="${phoneWidths.map((w) => `${webp(w)} ${w}w`).join(', ')}" sizes="${SLOT_PHONE}">`,
    `<source type="image/webp" srcset="${desktopWidths.map((w) => `${webp(w)} ${w}w`).join(', ')}" sizes="${SLOT_DESKTOP}">`,
    `<img src="${jpg(largest)}" srcset="${desktopWidths.map((w) => `${jpg(w)} ${w}w`).join(', ')}" sizes="${SIZES}"${dimAttrs} alt="${esc(alt)}" ${loadAttrs}${styleAttr}>`,
    '</picture>',
  ].join('');

  return { html, info: { src: originalSrc, widths, hero } };
}

/**
 * optimizeImgTag(tag, { hero }) -> { html, info } | null
 * Returns null when the tag is left exactly as it is (already responsive, hosted by
 * Blogger, or a host we have no resize story for).
 */
function heroLoadAttrs(html) {
  return String(html)
    .replace(/\sloading="lazy"/i, ' loading="eager" fetchpriority="high"')
    .replace(/\sfetchpriority="auto"/i, '');
}

async function optimizeImgTag(tag, { hero = false, rehost = null } = {}) {
  const a = parseAttrs(tag);
  const src = a.src || '';
  if (!src || !/^https?:\/\//i.test(src)) return null;
  // Already carries a WebP source set: leave it alone. A srcset of plain JPEG widths
  // (what the drafts shipped before this module ran) is not enough on a phone: it has
  // no phone-sized candidate and no WebP, so it is rebuilt below.
  if (a.srcset && /\.webp\b/i.test(a.srcset)) return null;
  let host;
  try { host = new URL(src).hostname; } catch { return null; }
  if (BLOGGER_HOSTS.test(host)) return null;
  // A host we already serve: the desk's own uploads live in this repository and are served by
  // raw.githubusercontent.com. Rehosting one of those stores a second copy of a file that was
  // already ours, under a name built from the first name (poe2-...-1000w-<hash>-1000w.webp),
  // and the record's imageSource then points at a URL the body does not use - which the publish
  // gate refuses as image-source-mismatch. There is nothing to gain here, so it is left alone.
  if (OUR_ASSET_HOSTS.test(host)) return null;
  const parsed = parseWikimedia(src);
  if (!parsed) {
    // Every other host serves one fixed size, so a hero from a publisher's CDN is a
    // megabyte on a phone. The rehost callback (wired in the publish path) fetches the
    // URL, runs it through the same compression pipeline as an upload and returns a
    // stored responsive <img>; nothing is fetched when the caller does not supply one.
    if (typeof rehost !== 'function') return null;
    const stored = await rehost(src, { alt: a.alt || '', hero });
    if (!stored || !stored.html) return null;
    return { html: hero ? heroLoadAttrs(stored.html) : stored.html, info: { src, rehosted: true, hero } };
  }

  // The hero is the image Blogger turns into og:image, so it has to reach 1200px.
  const planned = await plan(parsed, { minWidth: hero ? SOCIAL_MIN_SOURCE : 0 });
  if (!planned) return null;
  return buildPicture(parsed, planned.widths, {
    alt: a.alt || '', hero, style: a.style || '', dims: planned.dims, originalSrc: src,
  });
}

/**
 * optimizeHtmlImages(html) -> { html, images }
 * Idempotent: <picture> blocks are left alone, so re-running on an optimized post
 * changes nothing.
 */
async function optimizeHtmlImages(html, { rehost = null } = {}) {
  const source = String(html || '');
  const blocks = source.split(/(<picture\b[\s\S]*?<\/picture>)/i);
  const images = [];
  for (let i = 0; i < blocks.length; i += 1) {
    if (/^<picture\b/i.test(blocks[i])) continue;
    const chunks = blocks[i].split(/(<img\b[^>]*>)/i);
    for (let j = 0; j < chunks.length; j += 1) {
      if (!/^<img\b/i.test(chunks[j])) continue;
      // eslint-disable-next-line no-await-in-loop
      const out = await optimizeImgTag(chunks[j], { hero: images.length === 0, rehost });
      if (!out) continue;
      chunks[j] = out.html;
      images.push(out.info);
    }
    blocks[i] = chunks.join('');
  }
  return { html: blocks.join(''), images };
}

/**
 * raiseHeroWidth(html, { minWidth }) -> { html, info, changed, reason }
 * Rebuilds the FIRST image of a post at a source at least minWidth wide, even when
 * it already carries a srcset (optimizeHtmlImages leaves optimized posts alone, so
 * it cannot lift a hero that shipped too small). Used by the publish path and by
 * scripts/social-audit.js when repairing an already-published post.
 */
async function raiseHeroWidth(html, { minWidth = SOCIAL_MIN_SOURCE } = {}) {
  const source = String(html || '');
  const block = source.match(/<picture\b[\s\S]*?<\/picture>/i) || source.match(/<img\b[^>]*>/i);
  if (!block) return { html: source, info: null, changed: false, reason: 'no-image' };
  const tag = block[0].match(/<img\b[^>]*>/i);
  if (!tag) return { html: source, info: null, changed: false, reason: 'no-image' };
  const attrs = parseAttrs(tag[0]);
  const parsed = parseWikimedia(attrs.src || '');
  if (!parsed) return { html: source, info: null, changed: false, reason: 'host-not-supported' };
  const planned = await plan(parsed, { minWidth });
  if (!planned) return { html: source, info: null, changed: false, reason: 'no-wider-variant' };
  const out = buildPicture(parsed, planned.widths, {
    alt: attrs.alt || '', hero: true, style: attrs.style || '', dims: planned.dims, originalSrc: attrs.src,
  });
  return { html: source.replace(block[0], out.html), info: out.info, changed: true };
}

module.exports = {
  optimizeHtmlImages,
  optimizeImgTag,
  heroLoadAttrs,
  raiseHeroWidth,
  SOCIAL_MIN_SOURCE,
  parseWikimedia,
  variantUrl,
  parseAttrs,
  clearProbeCache,
  WIDTHS,
  SIZES,
  SLOT_PHONE,
  SLOT_DESKTOP,
  MOBILE_QUERY,
};
