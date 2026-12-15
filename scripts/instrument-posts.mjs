#!/usr/bin/env node
// Put the reader beacon into posts that were published before it existed.
//
//   node scripts/instrument-posts.mjs                       # dry run: list what lacks it
//   node scripts/instrument-posts.mjs --apply                # patch those posts on Blogger
//   node scripts/instrument-posts.mjs --blog https://blogsmithai.blogspot.com
//
// New posts get the beacon from the publish path itself (server/seo/compose.js), so
// this script exists only for the posts that went out before it. It is a write to the
// live blog: it patches each post's body with the same snippet, once, and skips any
// post that already carries the marker. Default is a dry run that prints what it would
// change and touches nothing.
//
// The other way to cover older posts, and the only way to cover the blog's home page
// and its Blogger pages, is to paste the same snippet into the theme once, before
// </body>, in the Blogger UI. Blogger's API has no theme endpoint, so that step cannot
// be done from here.
//
// Auth: --token, or GOOGLE_ACCESS_TOKEN, or GOOGLE_REFRESH_TOKEN with
// GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET. Scope needed: blogger (read/write).

import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
require('dotenv').config();
const { measureSnippet, hasSnippet } = require('../server/stats/snippet.js');

const argv = process.argv.slice(2);
function flag(name) { return argv.includes(`--${name}`); }
function value(name, fallback = null) {
  const i = argv.indexOf(`--${name}`);
  return i >= 0 && argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[i + 1] : fallback;
}

const APPLY = flag('apply');
const BLOG = value('blog', 'https://blogsmithai.blogspot.com').replace(/\/$/, '');
const ENDPOINT = value('endpoint', process.env.MEASURE_ENDPOINT || 'https://blogsmith-app.vercel.app/api/measure');

async function accessToken() {
  const direct = value('token', process.env.GOOGLE_ACCESS_TOKEN || null);
  if (direct) return direct;
  const rt = process.env.GOOGLE_REFRESH_TOKEN;
  const id = process.env.GOOGLE_CLIENT_ID;
  const secret = process.env.GOOGLE_CLIENT_SECRET;
  if (!rt || !id || !secret) return null;
  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ client_id: id, client_secret: secret, refresh_token: rt, grant_type: 'refresh_token' }),
  });
  const json = await res.json().catch(() => ({}));
  if (!json.access_token) throw new Error(`refresh failed: ${json.error_description || json.error || 'no access_token'}`);
  return json.access_token;
}

async function api(token, method, url, body) {
  const res = await fetch(url, {
    method,
    headers: { Authorization: `Bearer ${token}`, ...(body ? { 'Content-Type': 'application/json' } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let json = null;
  try { json = JSON.parse(text); } catch (err) { /* keep text */ }
  if (!res.ok) throw new Error(`HTTP ${res.status}: ${String(text).slice(0, 300)}`);
  return json;
}

(async () => {
  const snippet = measureSnippet({ endpoint: ENDPOINT });
  if (!snippet) throw new Error(`MEASURE_ENDPOINT is not an absolute URL: ${ENDPOINT}`);
  const token = await accessToken();
  if (!token) throw new Error('no Google token: pass --token, or set GOOGLE_ACCESS_TOKEN, or GOOGLE_REFRESH_TOKEN with client id and secret');

  const blog = await api(token, 'GET', `https://www.googleapis.com/blogger/v3/blogs/byurl?url=${encodeURIComponent(BLOG)}`);
  const blogId = blog.id;
  console.log(`blog: ${blog.name} (${blogId}) ${blog.url}`);

  const posts = [];
  let pageToken = null;
  do {
    const q = `https://www.googleapis.com/blogger/v3/blogs/${blogId}/posts?maxResults=100&status=live&fetchBody=true${pageToken ? `&pageToken=${encodeURIComponent(pageToken)}` : ''}`;
    const page = await api(token, 'GET', q);
    posts.push(...((page && page.items) || []));
    pageToken = page && page.nextPageToken;
  } while (pageToken);

  const missing = posts.filter((p) => !hasSnippet(p.content));
  const carried = posts.length - missing.length;
  console.log(`posts: ${posts.length} live, ${carried} already carry the beacon, ${missing.length} do not`);
  for (const p of missing) console.log(`  - ${p.title}  ${p.url}`);

  if (!missing.length) {
    console.log('\nnothing to do');
    return;
  }
  if (!APPLY) {
    console.log('\ndry run: nothing was changed. Re-run with --apply to patch these posts.');
    console.log('this rewrites each post body through the Blogger API; the post keeps its URL, labels and publish date.');
    return;
  }

  const results = [];
  for (const p of missing) {
    try {
      const content = `${p.content}\n${snippet}`;
      await api(token, 'PATCH', `https://www.googleapis.com/blogger/v3/blogs/${blogId}/posts/${p.id}`, { id: p.id, title: p.title, content });
      results.push({ id: p.id, url: p.url, ok: true });
      console.log(`patched ${p.url}`);
    } catch (err) {
      results.push({ id: p.id, url: p.url, ok: false, error: err.message });
      console.log(`FAILED ${p.url}: ${err.message}`);
    }
  }
  const failed = results.filter((r) => !r.ok);
  fs.mkdirSync(path.join(process.cwd(), 'data'), { recursive: true });
  fs.writeFileSync(path.join(process.cwd(), 'data', 'instrument-posts.json'), JSON.stringify({ at: new Date().toISOString(), blog: BLOG, endpoint: ENDPOINT, results }, null, 2) + '\n');
  console.log(`\npatched ${results.length - failed.length}, failed ${failed.length}; wrote data/instrument-posts.json`);
  if (failed.length) process.exitCode = 1;
})().catch((err) => {
  console.error('instrument-posts failed:', err.message);
  process.exit(1);
});
