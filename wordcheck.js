const fs = require('fs');
const { DatabaseSync } = require('node:sqlite');
const { analyzePost } = require('/tmp/bsp/server/seo/analyzer.js');

(async () => {
  const tok = fs.readFileSync('/tmp/at.txt', 'utf8').trim();
  const res = await fetch('https://www.googleapis.com/blogger/v3/blogs/5027043118126177881/posts?maxResults=20&fields=items(id,title,url,labels,published,content)', {
    headers: { Authorization: `Bearer ${tok}` },
  });
  const items = (await res.json()).items || [];
  const db = new DatabaseSync('/tmp/data/app.db');
  const rows = db.prepare("SELECT title, seo_json FROM publishes WHERE status='published'").all();
  const byTitle = new Map();
  for (const r of rows) {
    try { byTitle.set(r.title, JSON.parse(r.seo_json || '{}').stats || null); } catch {}
  }
  console.log('analyzer-now | ledger-at-publish | delta | title');
  for (const p of items) {
    const a = analyzePost({ title: p.title, html: p.content, metaDescription: '', focusKeyword: '', siteUrl: 'https://blogsmithai.blogspot.com/' });
    const now = a.stats ? a.stats.wordCount : null;
    const then = byTitle.get(p.title);
    const before = then ? then.wordCount : null;
    const delta = before === null ? '' : String(now - before);
    console.log(String(now).padStart(6), '|', String(before).padStart(6), '|', delta.padStart(6), '|', p.title.slice(0, 52));
  }
})();
