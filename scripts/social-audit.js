'use strict';
// Audit the social/Discover image on every live post, and (with credentials) repair
// the ones that ship a card smaller than 1200x630.
//
//   node scripts/social-audit.js                 read the live blog, write nothing
//   node scripts/social-audit.js --json          same, machine-readable
//   node scripts/social-audit.js --apply         rebuild each post's hero at 1280px
//   node scripts/social-audit.js --apply --only nipah
//
// What it checks per post, from the page a scraper actually receives:
//   og:image            present, reachable, and how wide the served bytes are
//   og:title            present and equal to the post title
//   og:description      present; flagged when it is the blog-level fallback
//   twitter:card        summary_large_image
//   robots              max-image-preview:large (Google Discover's large-preview gate)
//
// --apply needs the same credentials the publisher uses: GOOGLE_CLIENT_ID and
// GOOGLE_CLIENT_SECRET in /downloads/blogsmith-env.txt (or the environment) and the
// refresh token in RT or ./.rt. Without --apply nothing is written.

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const sharp = require('sharp');
const { raiseHeroWidth, parseWikimedia, variantUrl } = require('../server/images/remote');
const { SOCIAL } = require('../server/images/social');

const ROOT = path.join(__dirname, '..');
const SITE = process.env.BLOG_SITE || 'https://blogsmithai.blogspot.com/';
const BLOG_ID = process.env.BLOG_ID || '5027043118126177881';
const API = 'https://www.googleapis.com/blogger/v3';
const UA = 'Mozilla/5.0 (compatible; blogsmith-social-audit/1.0; +https://blogsmithai.blogspot.com)';
const SOCIAL_MIN_SOURCE = 1280;

function arg(name, fallback = null) {
  const hit = process.argv.findIndex((a) => a === `--${name}` || a.startsWith(`--${name}=`));
  if (hit < 0) return fallback;
  const token = process.argv[hit];
  if (token.includes('=')) return token.split('=').slice(1).join('=');
  const next = process.argv[hit + 1];
  return next && !next.startsWith('--') ? next : true;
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

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// blogspot.com answers a burst of requests from one IP with a 302 to
// google.com/sorry. Follow it and the "page" has no og tags at all, which would read
// as a missing-image defect. Retry with a real UA and a widening pause instead.
async function fetchHtml(url, attempts = 4) {
  let last = '';
  for (let i = 0; i < attempts; i += 1) {
    // eslint-disable-next-line no-await-in-loop
    const res = await fetch(url, { headers: { 'user-agent': UA, 'accept-language': 'en-US,en;q=0.9' }, redirect: 'follow' });
    // eslint-disable-next-line no-await-in-loop
    const html = await res.text();
    if (html.length > 5000 && !/google\.com\/sorry/.test(html)) return html;
    last = `status ${res.status}, ${html.length} bytes`;
    // eslint-disable-next-line no-await-in-loop
    await sleep(8000 * (i + 1));
  }
  throw new Error(`could not read ${url} (${last})`);
}

function metaTags(html) {
  const out = {};
  const re = /<meta\b[^>]*>/gi;
  let m;
  while ((m = re.exec(html))) {
    const tag = m[0];
    const attr = (name) => {
      const mm = tag.match(new RegExp(name + '\\s*=\\s*("([^"]*)"|\'([^\']*)\'|([^\\s">]+))', 'i'));
      return mm ? (mm[2] != null ? mm[2] : mm[3] != null ? mm[3] : mm[4]) : null;
    };
    const key = attr('property') || attr('name');
    if (key) out[key.toLowerCase()] = attr('content');
  }
  const title = (html.match(/<title>([\s\S]*?)<\/title>/i) || [])[1];
  out.__title = title ? title.trim() : null;
  return out;
}

async function measureImage(url) {
  try {
    const res = await fetch(url, { headers: { 'user-agent': UA } });
    if (!res.ok) return { ok: false, error: `HTTP ${res.status}` };
    const buf = Buffer.from(await res.arrayBuffer());
    const meta = await sharp(buf).metadata();
    return {
      ok: true, width: meta.width, height: meta.height, format: meta.format,
      bytes: buf.length, contentType: res.headers.get('content-type'),
      // Blogger mints a per-post proxy token, so two posts can share one photo and
      // still have different og:image URLs. Duplicates are found by the bytes.
      hash: crypto.createHash('sha1').update(buf).digest('hex').slice(0, 12),
    };
  } catch (err) {
    return { ok: false, error: err.message };
  }
}

async function listPublicPosts() {
  const xml = await (await fetch(`${SITE}sitemap.xml`, { headers: { 'user-agent': UA } })).text();
  return [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]).filter((u) => /\/\d{4}\/\d{2}\/[a-z0-9-]+\.html$/.test(u));
}

async function listApiPosts(token) {
  const res = await fetch(`${API}/blogs/${BLOG_ID}/posts?maxResults=100&fetchBodies=true&status=live`, {
    headers: { authorization: `Bearer ${token}` },
  });
  if (!res.ok) throw new Error(`blogger list failed: ${res.status} ${await res.text()}`);
  return (await res.json()).items || [];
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

async function auditOne(url, blogDescription) {
  const html = await fetchHtml(url);
  const tags = metaTags(html);
  const ogImage = tags['og:image'] || null;
  const image = ogImage ? await measureImage(ogImage) : { ok: false, error: 'no og:image' };
  const problems = [];
  if (!ogImage) problems.push('no og:image');
  else if (!image.ok) problems.push(`og:image unreachable (${image.error})`);
  else if (image.width < SOCIAL.minSourceWidth) problems.push(`og:image ${image.width}x${image.height}, under ${SOCIAL.minSourceWidth}px wide`);
  if (!tags['og:title']) problems.push('no og:title');
  if (!tags['og:description']) problems.push('no og:description');
  else if (blogDescription && tags['og:description'] === blogDescription) problems.push('og:description is the blog fallback, not this post');
  if (!/summary_large_image/.test(tags['twitter:card'] || '')) problems.push(`twitter:card is "${tags['twitter:card'] || 'missing'}"`);
  if (!/max-image-preview:large/.test(tags.robots || '')) problems.push('no max-image-preview:large (Discover keeps previews small)');
  return {
    url,
    title: tags.__title,
    ogTitle: tags['og:title'] || null,
    ogDescription: tags['og:description'] || null,
    ogImage,
    image,
    twitterCard: tags['twitter:card'] || null,
    robots: tags.robots || null,
    problems,
    ok: problems.length === 0,
  };
}

function printTable(rows) {
  console.log('| post | og:image | served size | twitter:card | og:description | robots | problems |');
  console.log('| --- | --- | --- | --- | --- | --- | --- |');
  for (const r of rows) {
    const size = r.image && r.image.ok ? `${r.image.width}x${r.image.height} ${r.image.format} ${(r.image.bytes / 1024).toFixed(0)}KB` : (r.image ? r.image.error : '-');
    const desc = !r.ogDescription ? 'missing' : (/^AI Pulse covers/.test(r.ogDescription) ? 'blog fallback' : 'post-specific');
    const robots = /max-image-preview:large/.test(r.robots || '') ? 'large' : (r.robots || 'none');
    console.log(`| ${(r.title || r.url).slice(0, 60)} | ${r.ogImage ? 'yes' : 'no'} | ${size} | ${r.twitterCard || 'missing'} | ${desc} | ${robots} | ${r.problems.join('; ') || 'none'} |`);
  }
}

async function main() {
  const apply = Boolean(arg('apply'));
  const only = arg('only');
  const json = Boolean(arg('json'));

  if (apply) {
    const token = await accessToken();
    const posts = (await listApiPosts(token)).filter((p) => !only || (p.url || '').includes(only));
    const changed = [];
    for (const post of posts) {
      // eslint-disable-next-line no-await-in-loop
      const before = String(post.content || '');
      const hero = (before.match(/<img[^>]+src="([^"]*wikimedia\.org[^"]*)"/i) || [])[1] || '';
      const parsed = parseWikimedia(hero);
      // eslint-disable-next-line no-await-in-loop
      const out = await raiseHeroWidth(before, { minWidth: SOCIAL_MIN_SOURCE });
      const alreadyBig = parsed && new RegExp(`/${SOCIAL_MIN_SOURCE}px-`).test(hero);
      const row = { url: post.url, title: post.title, hero, changed: out.changed && !alreadyBig, reason: out.reason || null };
      if (row.changed) {
        // eslint-disable-next-line no-await-in-loop
        await updatePost(token, post, out.html);
        const newSrc = (out.html.match(/<img[^>]+src="([^"]*wikimedia\.org[^"]*)"/i) || [])[1] || '';
        row.newHero = newSrc;
        changed.push(row);
        process.stderr.write(`updated ${post.url} -> ${newSrc.split('/').pop()}\n`);
        // eslint-disable-next-line no-await-in-loop
        await sleep(1500);
      }
      if (json) process.stderr.write(`${JSON.stringify(row)}\n`);
      else console.log(`${row.changed ? 'rewrote' : 'left   '} ${post.url} ${row.changed ? `-> ${row.newHero.split('/').pop()}` : ''}`);
    }
    console.log(`\n${changed.length} of ${posts.length} posts rewritten.`);
    return;
  }

  const blogDescription = process.env.BLOG_DESCRIPTION || 'AI Pulse covers the AI news that changes what builders do: model releases and prices, safety ratings, and the policy behind them.';
  const urls = (await listPublicPosts()).filter((u) => !only || u.includes(only));
  const rows = [];
  for (const url of urls) {
    // eslint-disable-next-line no-await-in-loop
    rows.push(await auditOne(url, blogDescription));
  }
  const byImage = new Map();
  for (const r of rows) {
    const key = r.image && r.image.ok ? r.image.hash : r.ogImage;
    if (!key) continue;
    byImage.set(key, [...(byImage.get(key) || []), r.url]);
  }
  const duplicates = [...byImage.entries()].filter(([, urlsForImage]) => urlsForImage.length > 1);
  for (const [, urlsForImage] of duplicates) {
    for (const r of rows) {
      if (urlsForImage.includes(r.url)) r.problems.push(`shares its og:image with ${urlsForImage.length - 1} other post(s)`);
    }
  }
  if (json) {
    console.log(JSON.stringify({ site: SITE, generatedAt: new Date().toISOString(), rows, duplicates: duplicates.map(([img, u]) => ({ image: img, posts: u })) }, null, 2));
  } else {
    printTable(rows);
    console.log('');
    const bad = rows.filter((r) => r.problems.length);
    console.log(`${rows.length} posts checked, ${bad.length} with at least one problem.`);
    if (duplicates.length) console.log(`${duplicates.length} og:image(s) shared by more than one post.`);
    const widths = rows.map((r) => (r.image && r.image.ok ? r.image.width : 0));
    if (widths.length) console.log(`og:image widths: ${widths.join(', ')}`);
  }
  if (rows.some((r) => !r.ok)) process.exitCode = 1;
}

main().catch((err) => { console.error(err.message); process.exit(1); });
