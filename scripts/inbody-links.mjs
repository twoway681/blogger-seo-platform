#!/usr/bin/env node
'use strict';
// Contextual in-body links for published posts.
//
// The plan the blog was given asks for one in-body link from each news post to the post
// that covers its mechanism. The related-reading block the publisher injects sits at the
// end of every post and does not do that job: a link inside the argument is what makes
// nine posts a graph instead of nine pages side by side.
//
//   node scripts/inbody-links.mjs --list <post-url>          # numbered paragraphs, to author a plan
//   node scripts/inbody-links.mjs --plan /tmp/inbody.json    # dry run: show every insertion
//   node scripts/inbody-links.mjs --plan /tmp/inbody.json --apply
//
// Plan format: a JSON array of
//   { "url": "<post url>", "add": [ { "afterParagraph": 2, "html": "<p>...</p>" } ] }
// `afterParagraph` is 1-based over the <p> elements of the stored content, counted the
// same way this script prints them with --list. Every insertion is verified before it is
// written: the post must exist, the paragraph must exist, the inserted HTML must contain
// at least one link to a different post on this blog, and the post must not already
// contain that link inside its body.
//
// Writes go through the Blogger API (posts.patch), which needs the app's Google grant.

import fs from 'node:fs';
import path from 'node:path';

const BLOG = (process.env.BLOG || 'https://blogsmithai.blogspot.com').replace(/\/$/, '');
const argv = process.argv.slice(2);
const flag = (n) => argv.includes(`--${n}`);
const value = (n) => { const i = argv.indexOf(`--${n}`); return i >= 0 ? argv[i + 1] : null; };

const ENV_PATH = process.env.BLOGSMITH_ENV || '/downloads/blogsmith-env.txt';
function envValue(key) {
  if (process.env[key]) return process.env[key];
  if (!fs.existsSync(ENV_PATH)) return '';
  const m = fs.readFileSync(ENV_PATH, 'utf8').match(new RegExp(`^${key}=(.*)$`, 'm'));
  return m ? m[1].trim() : '';
}
function refreshToken() {
  if (process.env.RT) return process.env.RT;
  for (const p of [path.join(process.cwd(), '.rt'), '/tmp/bsp/.rt']) {
    if (fs.existsSync(p)) return fs.readFileSync(p, 'utf8').trim();
  }
  throw new Error('no refresh token: set RT or write it to .rt');
}
async function accessToken() {
  const r = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: envValue('GOOGLE_CLIENT_ID'),
      client_secret: envValue('GOOGLE_CLIENT_SECRET'),
      refresh_token: refreshToken(),
      grant_type: 'refresh_token',
    }),
  });
  const j = await r.json();
  if (!j.access_token) throw new Error(`token refresh failed: ${j.error || r.status} ${j.error_description || ''}`);
  return j.access_token;
}

async function fetchPosts() {
  const out = [];
  for (let start = 1; start <= 451; start += 150) {
    const r = await fetch(`${BLOG}/feeds/posts/default?alt=json&max-results=150&start-index=${start}`);
    if (!r.ok) throw new Error(`feed HTTP ${r.status}`);
    const j = await r.json();
    const entries = (j.feed && j.feed.entry) || [];
    out.push(...entries);
    if (entries.length < 150) break;
  }
  return out.map((e) => ({
    id: (e.id && e.id.$t) || null,
    title: (e.title && e.title.$t) || '',
    url: ((e.link || []).find((l) => l.rel === 'alternate') || {}).href || '',
    labels: (e.category || []).map((c) => c.term),
    content: (e.content && e.content.$t) || '',
  }));
}

const paragraphs = (html) => [...String(html).matchAll(/<p\b[^>]*>[\s\S]*?<\/p>/g)].map((m) => ({ start: m.index, end: m.index + m[0].length, html: m[0] }));
const linkTargets = (html) => [...String(html).matchAll(/<a\b[^>]*href=["']([^"']+)["']/gi)].map((m) => m[1]);
const text = (html) => String(html).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();

function bodyOf(content) {
  // The related-reading block and the JSON-LD are scaffolding: count links the same way
  // the report does, so the number this script prints is the number the report measures.
  const cut = String(content).indexOf('<!-- blogsmith:related -->');
  return cut >= 0 ? String(content).slice(0, cut) : String(content);
}

async function listMode(url) {
  const posts = await fetchPosts();
  const post = posts.find((p) => p.url === url);
  if (!post) { console.error(`no post at ${url}`); process.exit(1); }
  console.log(`# ${post.title}\n${post.url}\n`);
  const body = bodyOf(post.content);
  paragraphs(body).forEach((p, i) => console.log(`${i + 1}. ${text(p.html).slice(0, 220)}`));
  console.log(`\nIn-body links now: ${linkTargets(body).filter((h) => h.startsWith(BLOG)).length}`);
}

async function main() {
  if (flag('list')) return listMode(value('list'));

  const planPath = value('plan');
  if (!planPath) { console.error('usage: --list <url>, or --plan <file> [--apply]'); process.exit(1); }
  const plan = JSON.parse(fs.readFileSync(planPath, 'utf8'));
  const posts = await fetchPosts();
  const problems = [];
  const work = [];

  for (const item of plan) {
    const post = posts.find((p) => p.url === item.url);
    if (!post) { problems.push(`no post at ${item.url}`); continue; }
    const bodyBefore = bodyOf(post.content);
    const before = linkTargets(bodyBefore).filter((h) => h.startsWith(BLOG)).length;
    // Paragraph numbers always refer to the post as it is published now, never to a body
    // this script has already edited. Insertions are applied from the bottom up so an
    // earlier one cannot move the anchor a later one names.
    const ps = paragraphs(post.content);
    const inserts = [];
    for (const add of item.add) {
      if (!add.html || !/<a\b/i.test(add.html)) { problems.push(`${post.url}: an insertion with no link`); continue; }
      const targets = linkTargets(add.html).filter((h) => h.startsWith(BLOG) && !h.startsWith(post.url));
      if (!targets.length) { problems.push(`${post.url}: the insertion links only to itself or off-blog`); continue; }
      // A link has to point at a post that actually exists. A slug typed from memory is
      // the easiest way to publish a 404, and the feed is the authoritative list.
      const missing = targets.filter((t) => !posts.some((p) => p.url === t));
      if (missing.length) { problems.push(`${post.url}: links to ${missing.join(', ')}, which is not a published post on this blog`); continue; }
      const already = targets.filter((t) => bodyBefore.includes(t));
      if (already.length) { problems.push(`${post.url}: already links to ${already.join(', ')} in the body`); continue; }
      const anchor = ps[add.afterParagraph - 1];
      if (!anchor) { problems.push(`${post.url}: no paragraph ${add.afterParagraph} (the body has ${ps.length})`); continue; }
      inserts.push({ anchor, add, targets });
    }
    let content = post.content;
    for (const ins of [...inserts].sort((a, b) => b.anchor.end - a.anchor.end)) {
      content = content.slice(0, ins.anchor.end) + ins.add.html + content.slice(ins.anchor.end);
    }
    for (const ins of inserts) {
      work.push({ post, paragraph: ins.add.afterParagraph, anchorText: text(ins.anchor.html).slice(0, 160), html: ins.add.html, targets: ins.targets });
    }
    const after = linkTargets(bodyOf(content)).filter((h) => h.startsWith(BLOG)).length;
    if (work.some((w) => w.post.url === post.url)) {
      console.log(`\n## ${post.title}\n${post.url}\n  in-body links: ${before} -> ${after}`);
      for (const w of work.filter((x) => x.post.url === post.url)) {
        console.log(`  after paragraph ${w.paragraph} ("${w.anchorText}..."):`);
        console.log(`  + ${w.html}`);
        console.log(`  links to: ${w.targets.join(', ')}`);
      }
    }
    item._content = content;
  }

  if (problems.length) {
    console.log('\nPROBLEMS (nothing written for those):');
    for (const p of problems) console.log(`  - ${p}`);
  }

  const ready = plan.filter((i) => i._content);
  console.log(`\n${work.length} insertion(s) across ${ready.length} post(s).`);

  if (!flag('apply')) {
    console.log('Dry run: nothing written. Pass --apply to write through the Blogger API.');
    return;
  }
  if (problems.length) {
    console.error('Refusing to apply while the plan has problems.');
    process.exit(2);
  }

  const token = await accessToken();
  const blogs = await (await fetch('https://www.googleapis.com/blogger/v3/users/self/blogs', { headers: { Authorization: `Bearer ${token}` } })).json();
  const blog = (blogs.items || []).find((b) => String(b.url).replace(/\/$/, '') === BLOG);
  if (!blog) { console.error(`the token cannot see ${BLOG}`); process.exit(3); }

  for (const item of ready) {
    const post = posts.find((p) => p.url === item.url);
    const id = String(post.id).split('post-').pop();
    const r = await fetch(`https://www.googleapis.com/blogger/v3/blogs/${blog.id}/posts/${id}`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ content: item._content }),
    });
    const j = await r.json();
    if (!r.ok) { console.error(`FAILED ${item.url}: ${r.status} ${JSON.stringify(j.error || j)}`); process.exit(4); }
    console.log(`wrote ${item.url} (updated ${j.updated})`);
  }
  console.log('\nDone. Re-read the live pages before believing the write: the API answer is not the rendered page.');
}

main().catch((err) => { console.error(err.message); process.exit(1); });
