#!/usr/bin/env node
/* The app's drafts, written where a desk can read them.
 *
 *   APP_SID=<session cookie> node scripts/desk/drafts-index.mjs
 *   node scripts/desk/drafts-index.mjs            (falls back to /tmp/cookie-real.txt)
 *
 * The desk boxes have no session for GET /api/posts and no store token, so every desk wrote a
 * draft blind and one duplicate reached main on 17 December because of it. This publishes the
 * list into the repository instead: a desk reads a file it already has, and nothing gains the
 * ability to write or publish.
 *
 * What it carries: id, title, status, blog, the Blogger post id once there is one, the URL once
 * published, when it was last saved, and how big the body is. No body, no sources, no tokens.
 */
import fs from 'node:fs';
import path from 'node:path';

const OUT = process.argv[2] || path.join('docs', 'desk', 'drafts-index.json');
const APP = process.env.APP_URL || 'https://blogsmith-app.vercel.app';
const SID = process.env.APP_SID || (fs.existsSync('/tmp/cookie-real.txt') ? fs.readFileSync('/tmp/cookie-real.txt', 'utf8').trim() : '');

if (!SID) {
  console.error('No session cookie. Set APP_SID, or put the session id in /tmp/cookie-real.txt.');
  process.exit(2);
}

const res = await fetch(`${APP}/api/posts`, { headers: { Cookie: `sid=${SID}` } });
if (!res.ok) {
  console.error(`GET /api/posts returned ${res.status}. The session has probably expired; take a fresh one.`);
  process.exit(1);
}
const data = await res.json();
const drafts = (data.items || []).map((p) => ({
  id: p.id,
  title: p.title || '',
  status: p.status || 'draft',
  blogId: p.blogId || '',
  bloggerPostId: p.bloggerPostId || null,
  publishedUrl: p.publishedUrl || null,
  updatedAt: p.updatedAt || null,
  bodyChars: (p.html || '').length,
  sources: Array.isArray(p.sources) ? p.sources.length : 0,
}));
drafts.sort((a, b) => String(b.updatedAt || '').localeCompare(String(a.updatedAt || '')));

const out = {
  generatedAt: new Date().toISOString(),
  note: 'The app\'s drafts, as stored. Read this before creating a draft, so a piece that already exists is edited rather than duplicated. It is a snapshot: check generatedAt, and ask the platform agent to refresh it if it is older than the piece you are about to write.',
  count: drafts.length,
  drafts,
};
fs.writeFileSync(OUT, `${JSON.stringify(out, null, 2)}\n`);
console.log(`wrote ${OUT}: ${drafts.length} draft(s), generated ${out.generatedAt}`);
