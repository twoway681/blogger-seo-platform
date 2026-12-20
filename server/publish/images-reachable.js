'use strict';
// Image reachability.
//
// On 20 December the newest post on Setve shipped with a broken hero: its chart lived on a
// storage account that had been suspended, every size variant returned 403, and the lead on
// the blog's home page was a grey broken-image box. Nothing in the pipeline looked at the
// URL. The gate already weighs figures and captions; an image that 403s is the same class of
// failure - the page looks finished and is not - so it is checked here, against the body that
// is about to be handed to Blogger.
//
// Every image URL in the body is fetched, including each candidate in a srcset, because the
// browser picks one of those and any of them can be the broken one. data: URLs and relative
// URLs are skipped: they cannot be fetched from here, and a relative image is already a
// different rule's problem.

const DEFAULT_TIMEOUT_MS = 8000;
const DEFAULT_LIMIT = 20;
const DEFAULT_CONCURRENCY = 4;

function collectImageUrls(html, limit = DEFAULT_LIMIT) {
  const out = [];
  const push = (value) => {
    const url = String(value || '').trim();
    if (!url) return;
    if (/^data:/i.test(url)) return;
    if (!/^https?:\/\//i.test(url)) return;
    if (!out.includes(url)) out.push(url);
  };
  const addSrcset = (value) => {
    for (const part of String(value || '').split(',')) {
      const candidate = part.trim().split(/\s+/)[0];
      push(candidate);
    }
  };
  const body = String(html || '');
  const imgRe = /<img\b[^>]*>/gi;
  let m;
  while ((m = imgRe.exec(body))) {
    const tag = m[0];
    const src = /\bsrc\s*=\s*["']([^"']+)["']/i.exec(tag);
    if (src) push(src[1]);
    const srcset = /\bsrcset\s*=\s*["']([^"']+)["']/i.exec(tag);
    if (srcset) addSrcset(srcset[1]);
  }
  const sourceRe = /<source\b[^>]*>/gi;
  while ((m = sourceRe.exec(body))) {
    const srcset = /\bsrcset\s*=\s*["']([^"']+)["']/i.exec(m[0]);
    if (srcset) addSrcset(srcset[1]);
  }
  return out.slice(0, limit);
}

async function probe(url, fetchImpl, timeoutMs) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetchImpl(url, {
      method: 'GET',
      redirect: 'follow',
      signal: controller.signal,
      headers: { accept: 'image/*,*/*;q=0.8' },
    });
    // The status is the whole question; the bytes are not needed and a 5 MB chart should not
    // be downloaded to answer it.
    try { if (res && res.body && typeof res.body.cancel === 'function') await res.body.cancel(); } catch { /* nothing to release */ }
    return { ok: res && res.status === 200, detail: `HTTP ${res && res.status}` };
  } catch (err) {
    const aborted = err && (err.name === 'AbortError' || /aborted/i.test(String(err.message || '')));
    return {
      ok: false,
      detail: aborted ? `no response within ${Math.round(timeoutMs / 1000)}s` : `a network error (${(err && err.message) || err})`,
    };
  } finally {
    clearTimeout(timer);
  }
}

async function checkImagesReachable(html, {
  fetchImpl = globalThis.fetch,
  timeoutMs = DEFAULT_TIMEOUT_MS,
  limit = DEFAULT_LIMIT,
  concurrency = DEFAULT_CONCURRENCY,
} = {}) {
  const urls = collectImageUrls(html, limit);
  if (!urls.length) return { ok: true, failures: [], checked: 0, urls };
  if (typeof fetchImpl !== 'function') return { ok: true, failures: [], checked: 0, urls, skipped: 'no fetch available' };
  const failures = [];
  let next = 0;
  const worker = async () => {
    for (;;) {
      const index = next;
      next += 1;
      if (index >= urls.length) return;
      const url = urls[index];
      const res = await probe(url, fetchImpl, timeoutMs);
      if (!res.ok) {
        failures.push({
          rule: 'image-unreachable',
          message: `The image at ${url} returned ${res.detail} instead of 200. A reader would see a broken picture: repoint it at a URL that loads before publishing.`,
        });
      }
    }
  };
  const workers = [];
  for (let i = 0; i < Math.min(concurrency, urls.length); i += 1) workers.push(worker());
  await Promise.all(workers);
  failures.sort((a, b) => a.message.localeCompare(b.message));
  return { ok: failures.length === 0, failures, checked: urls.length, urls };
}

module.exports = { checkImagesReachable, collectImageUrls, DEFAULT_LIMIT };
