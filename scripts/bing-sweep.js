'use strict';
// Bing sweep: submit every published post whose current version Bing has not
// accepted yet. Covers what the publish hook cannot: scheduled posts that went
// live on their own, submissions that failed while Bing or the network was down,
// and posts edited after their last submission.
//
// Usage: node scripts/bing-sweep.js [blogId]
// Needs BING_API_KEY in the environment (and BING_SITE_URL if the blog URL stored
// in the database is not the one verified in Bing Webmaster Tools).
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');

// Same optional env file the Search Console snapshot script reads, so a scheduled
// run on the deployment box has the key without exporting it by hand.
function loadEnvFile() {
  const p = process.env.BING_ENV_FILE || '/downloads/blogsmith-env.txt';
  if (!fs.existsSync(p)) return;
  for (const line of fs.readFileSync(p, 'utf8').split('\n')) {
    const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].trim();
  }
}
loadEnvFile();

const config = require(path.join(ROOT, 'server', 'config'));
const db = require(path.join(ROOT, 'server', 'db'));
const bing = require(path.join(ROOT, 'server', 'bing', 'provider'));

async function main() {
  const onlyBlog = process.argv[2] || null;
  if (!bing.configured()) {
    console.error('BING_API_KEY is not set - nothing to do.');
    process.exitCode = 1;
    return;
  }
  const blogs = db.prepare(`SELECT id, user_id AS userId, name, url FROM blogs${onlyBlog ? ' WHERE id = ?' : ''}`)
    .all(...(onlyBlog ? [onlyBlog] : []));
  if (!blogs.length) {
    console.log('No blogs in the database.');
    return;
  }
  let total = 0;
  for (const blog of blogs) {
    const pending = await bing.pendingUrls({ userId: blog.userId, blogId: blog.id });
    if (!pending.length) {
      console.log(`${blog.name || blog.id}: nothing pending`);
      continue;
    }
    const out = await bing.submitUrls({
      userId: blog.userId,
      blogId: blog.id,
      blogUrl: blog.url,
      urls: pending.map((r) => r.url),
      reason: 'sweep',
    });
    total += (out.submitted || []).length;
    const line = `${blog.name || blog.id}: submitted ${(out.submitted || []).length}/${pending.length}`;
    console.log(out.ok ? line : `${line} - ${out.skipped || (out.errors && out.errors[0] && out.errors[0].message) || 'see bing_submissions'}`);
    if (out.quota) console.log(`  quota left today: ${out.quota.dailyRemaining}`);
  }
  console.log(`done - ${total} URL(s) submitted`);
}

main().catch((err) => {
  console.error('bing sweep failed:', err.message);
  process.exitCode = 1;
});
