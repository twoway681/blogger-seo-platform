'use strict';
// Rewrite the images in published posts to responsive sources, and measure what a
// phone actually downloads before and after.
//
//   node scripts/optimize-post-images.js              measure the live blog (no credentials)
//   node scripts/optimize-post-images.js --apply      rewrite every post through the Blogger API
//   node scripts/optimize-post-images.js --apply --only nipah    one post (URL substring)
//
// --apply needs the same credentials the publisher uses: GOOGLE_CLIENT_ID and
// GOOGLE_CLIENT_SECRET in /downloads/blogsmith-env.txt (or the environment) and the
// refresh token in RT or ./.rt. Without --apply nothing is written.
const fs = require('fs');
const path = require('path');
const { optimizeHtmlImages, parseWikimedia, variantUrl } = require('../server/images/remote');

const ROOT = path.join(__dirname, '..');
const SITE = process.env.BLOG_SITE || 'https://blogsmithai.blogspot.com/';
const BLOG_ID = process.env.BLOG_ID || '5027043118126177881';
const API = 'https://www.googleapis.com/blogger/v3';
const UA = 'blogsmith-image-pipeline/1.0 (+https://blogsmithai.blogspot.com)';

// Phone: 360px viewport, DPR 2, 293px of usable width -> needs ~586px of image.
// Desktop: 640px reading column at DPR 1.
const NEEDS = [
  // The phone <source> only offers the two smallest widths, so a 2x phone takes the
  // largest of those rather than jumping to the desktop file.
  { label: 'phone 2x', px: 586, candidates: (widths) => widths.filter((w) => w <= 500) },
  { label: 'desktop 1x', px: 640, candidates: (widths) => widths.filter((w) => w >= 500) },
];

function arg(name, fallback = null) {
  const hit = process.argv.find((a) => a === `--${name}` || a.startsWith(`--${name}=`));
  if (!hit) return fallback;
  const [, value] = hit.split('=');
  return value === undefined ? true : value;
}

function envValue(key) {
  const p = '/downloads/blogsmith-env.txt';
  if (!fs.existsSync(p)) return '';
  const m = fs.readFileSync(p, 'utf8').match(new RegExp('^' + key + '=(.*)$', 'm'));
  return m ? m[1].trim() : '';
}

function refreshToken() {
  if (process.env.RT) return process.env.RT;
  const p = path.join(ROOT, '.rt');
  if (fs.existsSync(p)) return fs.readFileSync(p, 'utf8').trim();
  return '';
}

async function accessToken() {
  const rt = refreshToken();
  if (!rt) throw new Error('no refresh token: set RT or write it to .rt');
  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: process.env.GOOGLE_CLIENT_ID || envValue('GOOGLE_CLIENT_ID'),
      client_secret: process.env.GOOGLE_CLIENT_SECRET || envValue('GOOGLE_CLIENT_SECRET'),
      refresh_token: rt,
      grant_type: 'refresh_token',
    }),
  });
  const json = await res.json();
  if (!json.access_token) throw new Error('token refresh failed: ' + JSON.stringify(json).slice(0, 200));
  return json.access_token;
}

async function bytesAt(url) {
  try {
    const res = await fetch(url, { method: 'HEAD', headers: { 'user-agent': UA } });
    if (!res.ok) return null;
    const len = Number(res.headers.get('content-length'));
    return Number.isFinite(len) && len > 0 ? len : null;
  } catch { return null; }
}

function pickWidth(candidates, needed) {
  const fits = candidates.filter((w) => w >= needed);
  return fits.length ? fits[0] : candidates[candidates.length - 1];
}

async function measure(beforeSrc, widths) {
  const parsed = parseWikimedia(beforeSrc);
  if (!parsed) return null;
  const out = { before: await bytesAt(beforeSrc), after: {} };
  for (const need of NEEDS) {
    const w = pickWidth(need.candidates(widths), need.px);
    out.after[need.label] = { width: w, bytes: await bytesAt(variantUrl(parsed, w, '.webp')) };
  }
  return out;
}

const kb = (n) => (n == null ? '?' : `${(n / 1024).toFixed(1)} KB`);

async function listPublicPosts() {
  const res = await fetch(`${SITE}sitemap.xml`, { headers: { 'user-agent': UA } });
  const xml = await res.text();
  const locs = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  return locs.filter((u) => /\/\d{4}\/\d{2}\/[a-z0-9-]+\.html$/.test(u));
}

async function listApiPosts(token) {
  const res = await fetch(`${API}/blogs/${BLOG_ID}/posts?maxResults=100&fetchBodies=true&status=live`, {
    headers: { authorization: `Bearer ${token}` },
  });
  if (!res.ok) throw new Error(`blogger list failed: ${res.status} ${await res.text()}`);
  const json = await res.json();
  return json.items || [];
}

async function updatePost(token, post, content) {
  const res = await fetch(`${API}/blogs/${BLOG_ID}/posts/${post.id}`, {
    method: 'PUT',
    headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
    body: JSON.stringify({ id: post.id, title: post.title, content }),
  });
  if (!res.ok) throw new Error(`update ${post.id} failed: ${res.status} ${await res.text()}`);
  return res.json();
}

async function main() {
  const apply = Boolean(arg('apply'));
  const only = arg('only');
  const rows = [];

  if (apply) {
    const token = await accessToken();
    const posts = (await listApiPosts(token)).filter((p) => !only || (p.url || '').includes(only));
    for (const post of posts) {
      const before = String(post.content || '');
      const already = /<picture>/i.test(before);
      const out = await optimizeHtmlImages(before);
      const heroSrc = (before.match(/<img[^>]+src="(https:\/\/[^"]*wikimedia\.org[^"]*)"/i) || [])[1] || '';
      const measured = out.images.length && heroSrc ? await measure(heroSrc, out.images[0].widths) : null;
      rows.push({ title: post.title, url: post.url, changed: out.images.length, already, measured });
      if (out.images.length && !already) {
        await updatePost(token, post, out.html);
        process.stderr.write(`updated ${post.url}\n`);
      }
    }
  } else {
    const urls = (await listPublicPosts()).filter((u) => !only || u.includes(only));
    for (const url of urls) {
      const res = await fetch(url, { headers: { 'user-agent': UA } });
      const html = await res.text();
      const out = await optimizeHtmlImages(html);
      const heroSrc = (html.match(/<img[^>]+src="(https:\/\/[^"]*wikimedia\.org[^"]*)"/i) || [])[1] || '';
      const measured = out.images.length && heroSrc ? await measure(heroSrc, out.images[0].widths) : null;
      rows.push({ title: url.split('/').pop(), url, changed: out.images.length, htmlBytes: Buffer.byteLength(html), measured });
    }
  }

  console.log('| post | image now | phone 2x after | desktop 1x after | saving (phone) |');
  console.log('| --- | --- | --- | --- | --- |');
  for (const r of rows) {
    const m = r.measured;
    const phone = m && m.after['phone 2x'];
    const desk = m && m.after['desktop 1x'];
    const saving = m && m.before && phone && phone.bytes ? `${(100 - (phone.bytes / m.before) * 100).toFixed(0)}%` : '-';
    console.log(`| ${r.title} | ${m ? kb(m.before) : 'no wikimedia image'} | ${phone ? `${kb(phone.bytes)} (${phone.width}w webp)` : '-'} | ${desk ? `${kb(desk.bytes)} (${desk.width}w webp)` : '-'} | ${saving} |`);
  }
  const total = rows.reduce((a, r) => a + ((r.measured && r.measured.before) || 0), 0);
  const totalAfter = rows.reduce((a, r) => a + ((r.measured && r.measured.after['phone 2x'].bytes) || 0), 0);
  console.log(`\ntotal hero weight: ${kb(total)} -> ${kb(totalAfter)} on a 2x phone (${total ? ((100 - (totalAfter / total) * 100)).toFixed(0) : 0}% less)`);
  if (!apply) console.log('\ndry run: nothing was written. add --apply with credentials to rewrite the posts.');
}

main().catch((err) => { console.error(err.message); process.exit(1); });
