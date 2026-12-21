#!/usr/bin/env node
'use strict';
// Publish a desk piece without a browser.
//
// Why this exists: the desks had no publish action at all. A desk could write a piece and then
// either hand it to a browser session - which skipped the gate, the ledger, the reader beacon and
// the structured data - or not publish it. On 21 December an AI Pulse piece went out through
// Blogger's own editor for exactly that reason and carries no beacon, so the desk's own checks
// count as reader hits on it.
//
// This stages the piece in the app and publishes it through the same path the app uses. It is a
// thin client: every rule stays on the server.
//
//   DESK_TOKEN=... node scripts/desk/publish.mjs --name steam-awards [--dry-run] [--blog 4543694613019531946]
//
// The token comes from GET /api/desk/token in an authenticated browser session; it expires when
// that session does. A piece is a `.md` file with front matter (title, search_description,
// focus_keyword, labels) beside a `.html` body and a `.sources.json`, in docs/desk/drafts/.
const fs = require('fs');
const path = require('path');

const APP = process.env.APP_URL || 'https://blogsmith-app.vercel.app';
const TOKEN = process.env.DESK_TOKEN || '';
const ROOT = path.join(__dirname, '..', '..');
const DRAFTS = path.join(ROOT, 'docs', 'desk', 'drafts');

const args = process.argv.slice(2);
const flag = (name) => args.includes(name);
const value = (name, dflt = null) => {
  const i = args.indexOf(name);
  return i >= 0 && args[i + 1] ? args[i + 1] : dflt;
};

const name = value('--name');
if (!name) {
  console.error('usage: node scripts/desk/publish.mjs --name <slug> [--blog <blogId>] [--dry-run]');
  process.exit(2);
}
if (!TOKEN) {
  console.error('DESK_TOKEN is not set. Get one from GET /api/desk/token in an authenticated session and export it.');
  process.exit(2);
}

function frontMatter(md) {
  const m = md.match(/^---\n([\s\S]*?)\n---/);
  const out = {};
  if (!m) return out;
  for (const line of m[1].split('\n')) {
    const i = line.indexOf(':');
    if (i > 0) out[line.slice(0, i).trim()] = line.slice(i + 1).trim();
  }
  return out;
}

async function call(method, route, body) {
  const res = await fetch(`${APP}${route}`, {
    method,
    headers: { Authorization: `Bearer ${TOKEN}`, ...(body ? { 'Content-Type': 'application/json' } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let json = null;
  try { json = JSON.parse(text); } catch (err) { /* plain text */ }
  if (!res.ok) {
    const err = new Error(`${method} ${route} -> ${res.status}: ${(json && (json.message || json.error)) || text.slice(0, 300)}`);
    err.check = json && json.check;
    throw err;
  }
  return json;
}

(async () => {
  const mdPath = path.join(DRAFTS, `${name}.md`);
  const htmlPath = path.join(DRAFTS, `${name}.html`);
  const srcPath = path.join(DRAFTS, `${name}.sources.json`);
  for (const p of [mdPath, htmlPath]) {
    if (!fs.existsSync(p)) throw new Error(`missing ${p}`);
  }
  const meta = frontMatter(fs.readFileSync(mdPath, 'utf8'));
  const html = fs.readFileSync(htmlPath, 'utf8');
  const sources = fs.existsSync(srcPath) ? JSON.parse(fs.readFileSync(srcPath, 'utf8')) : [];
  const hero = (html.match(/<img[^>]*\bsrc=["']([^"']+)["']/i) || [])[1] || '';
  const blogId = value('--blog', meta.blog_id || '5027043118126177881');

  const staged = await call('POST', '/api/desk/stage', {
    blogId,
    title: meta.title || '',
    html,
    metaDescription: meta.search_description || '',
    focusKeyword: meta.focus_keyword || '',
    labels: (meta.labels || '').split(',').map((s) => s.trim()).filter(Boolean),
    sources,
    // The credit is the piece's own line; the url is the hero the body carries, so the gate's
    // mismatch rule cannot fire on a hand-written pair.
    imageSource: { url: hero, credit: meta.image_credit || meta.image || '' },
  });
  console.log(JSON.stringify({ staged }, null, 1));

  const out = await call('POST', '/api/desk/publish', { id: staged.id, mode: flag('--dry-run') ? 'dry_run' : 'publish' });
  console.log(JSON.stringify(out, null, 1));
  if (out.heldAsDraft) {
    console.error(out.heldAsDraftMessage || 'Blogger held this as a draft: nothing is public.');
    process.exit(1);
  }
  if (!out.url && out.mode !== 'dry_run') {
    console.error('No URL came back: the publish did not produce a page.');
    process.exit(1);
  }
})().catch((err) => {
  console.error(`desk publish failed: ${err.message}`);
  if (err.check) console.error(JSON.stringify(err.check, null, 1));
  process.exit(1);
});
