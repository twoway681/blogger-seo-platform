'use strict';
// What makes two image URLs the same picture.
//
// The image pipeline stores every file it makes as <slug>-<content hash>-<width>w.webp, and it
// runs again on each publish: a hero that was uploaded once comes back re-encoded under a second
// hash, so the same photograph has two names - the record keeps the upload's, the saved body
// carries the newest one. Compared as strings those two are different files, and the publish gate
// refused a piece whose picture had not changed at all. So the gate compares identity - the file
// the pipeline started from - rather than the variant it happens to have produced.

// The suffixes the pipeline (and the hosts it rehosts from) add to one source file's name.
const WIDTH_SUFFIX = /-\d+w$/i;            // -1000w, our own responsive variant
const SIZE_SUFFIX = /-\d+x\d+$/i;          // -1024x768, WordPress and friends
const SCALED_SUFFIX = /-scaled$/i;         // WordPress's -scaled original
const HASH_SUFFIX = /-[0-9a-f]{12,64}$/i;  // -910bb446133fdd1e, our content hash
const THUMB_PREFIX = /^\d+px-/i;           // Wikimedia's 960px-File.jpg
const EXTENSION = /\.[a-z0-9]{1,5}$/i;

// The shortest stem that may be matched across two different hosts. Two sites both serving
// "hero.jpg" are two pictures; "poe2-four-mornings" is a name only this source file has.
const MIN_CROSS_HOST_STEM = 6;

function fileNameOf(url) {
  let parsed;
  try { parsed = new URL(String(url || '').trim(), 'https://example.invalid'); } catch { return null; }
  const last = parsed.pathname.split('/').filter(Boolean).pop() || '';
  if (!last) return null;
  let name = last;
  try { name = decodeURIComponent(last); } catch { /* keep the encoded name */ }
  return { host: parsed.hostname.toLowerCase(), name };
}

/**
 * imageIdentity(url) -> { host, stem, variant } | null
 * stem is the source file's own name with every variant suffix stripped; variant says whether
 * the name carried one, which is what marks it as a file this pipeline made.
 */
function imageIdentity(url) {
  const file = fileNameOf(url);
  if (!file) return null;
  let stem = file.name.replace(EXTENSION, '');
  let variant = false;
  for (;;) {
    const before = stem;
    const next = stem.replace(WIDTH_SUFFIX, '').replace(SIZE_SUFFIX, '').replace(SCALED_SUFFIX, '').replace(HASH_SUFFIX, '');
    if (next !== before) variant = true;
    stem = next;
    if (stem === before) break;
  }
  stem = stem.replace(THUMB_PREFIX, '');
  if (!stem) return null;
  return { host: file.host, stem: stem.toLowerCase(), variant };
}

/**
 * sameImage(a, b) -> boolean
 * True when both URLs name one source picture: the same stored file under two variants (one
 * host, one stem), or a rehosted copy of it (two hosts, one stem, and at least one side named by
 * the pipeline). A record whose url is a different picture is still a mismatch, which is the
 * whole point of the rule.
 */
function sameImage(a, b) {
  const x = String(a || '').trim();
  const y = String(b || '').trim();
  if (!x || !y) return false;
  if (x === y) return true;
  const left = imageIdentity(x);
  const right = imageIdentity(y);
  if (!left || !right) return false;
  if (left.stem !== right.stem) return false;
  if (left.host === right.host) return true;
  if (left.stem.length < MIN_CROSS_HOST_STEM) return false;
  return left.variant || right.variant;
}

function heroInBody(html) {
  const m = String(html || '').match(/<img\b[^>]*\bsrc=["']([^"']+)["']/i);
  return m ? m[1] : null;
}

/**
 * syncImageSource(imageSource, html) -> imageSource
 * A save records the page it saves. When the body carries a hero, the record's url becomes that
 * hero - if the recorded url names the same picture (the stale-variant case), or if it names
 * none. A recorded url that names a different picture is left alone, so the gate can still say
 * the credit belongs to something the page does not show.
 */
function syncImageSource(imageSource, html) {
  if (!imageSource || typeof imageSource !== 'object') return imageSource;
  const hero = heroInBody(html);
  if (!hero) return imageSource;
  const url = String(imageSource.url || '').trim();
  if (!url || sameImage(url, hero)) return { ...imageSource, url: hero };
  return imageSource;
}

module.exports = { imageIdentity, sameImage, heroInBody, syncImageSource, MIN_CROSS_HOST_STEM };
