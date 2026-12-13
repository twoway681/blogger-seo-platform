'use strict';
// One-time migration: copy drafts from the old local SQLite `posts` table into
// the object store (Vercel Blob when configured) and drop the table.
//
//   node scripts/migrate-posts-to-blob.js            # migrate + drop the table
//   node scripts/migrate-posts-to-blob.js --dry-run  # show what would move
//
// Safe to run twice: records keep their original ids, so a second run simply
// rewrites the same objects with the same content.

const path = require('path');
const config = require('../server/config');
const db = require('../server/db');
const drafts = require('../server/posts/repo');

const dryRun = process.argv.includes('--dry-run');

async function main() {
  const legacy = db.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'posts'").get();
  if (!legacy) {
    console.log(`No legacy posts table in ${path.join(config.paths.data, 'app.db')} - nothing to migrate.`);
    return;
  }
  const rows = db.prepare(`SELECT id, user_id, blog_id, blogger_post_id, title, html, meta_description,
    focus_keyword, labels, status, scheduled_at, published_url, seo_json, last_payload_json, created_at, updated_at
    FROM posts`).all();
  console.log(`Found ${rows.length} draft(s) in the legacy table; object store driver: ${config.objectStore}.`);
  for (const row of rows) {
    const record = {
      id: row.id,
      userId: row.user_id,
      blogId: row.blog_id,
      bloggerPostId: row.blogger_post_id,
      title: row.title,
      html: row.html,
      metaDescription: row.meta_description,
      focusKeyword: row.focus_keyword,
      labels: row.labels,
      status: row.status,
      scheduledAt: row.scheduled_at,
      publishedUrl: row.published_url,
      seoJson: row.seo_json,
      lastPayloadJson: row.last_payload_json,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
    if (dryRun) {
      console.log(`  would copy ${row.id} (${row.title || 'untitled'}) -> ${drafts.keyFor(row.user_id, row.id)}`);
      continue;
    }
    await drafts.save(record);
    console.log(`  copied ${row.id} (${row.title || 'untitled'})`);
  }
  if (dryRun) return console.log('Dry run - nothing written, table left in place.');
  db.exec('DROP TABLE posts');
  console.log('Dropped the legacy posts table. Drafts now live in the object store.');
}

main().catch((err) => { console.error(err); process.exitCode = 1; });
