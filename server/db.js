'use strict';
// Storage: node:sqlite (built into Node 22) so the MVP runs with zero external services.
// Production equivalent per blueprint: PostgreSQL via Supabase or Neon (both free tier).
const fs = require('fs');
const path = require('path');
const { DatabaseSync } = require('node:sqlite');
const config = require('./config');

fs.mkdirSync(config.paths.data, { recursive: true });
const db = new DatabaseSync(path.join(config.paths.data, 'app.db'));

db.exec(`
PRAGMA journal_mode = WAL;
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  email TEXT UNIQUE,
  name TEXT,
  picture TEXT,
  google_refresh_token TEXT,
  google_access_token TEXT,
  google_access_token_expires_at INTEGER,
  provider TEXT NOT NULL DEFAULT 'fake',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS sessions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  expires_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS oauth_states (
  state TEXT PRIMARY KEY,
  created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS blogs (
  id TEXT PRIMARY KEY,          -- provider blog id
  user_id TEXT NOT NULL REFERENCES users(id),
  name TEXT,
  url TEXT,
  provider TEXT NOT NULL,
  raw_json TEXT,
  synced_at TEXT NOT NULL DEFAULT (datetime('now'))
);
-- Local drafts used to live here (posts table). They now live in object
-- storage - Vercel Blob in production - because this SQLite file is per-instance
-- on a serverless host. See server/posts/repo.js.
CREATE TABLE IF NOT EXISTS search_console (
  blog_id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id),
  site_url TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'unverified',   -- unverified | verified | error
  permission_level TEXT,
  sitemap_url TEXT,
  sitemap_submitted_at TEXT,
  error TEXT,
  details_json TEXT,
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS indexing (
  url TEXT PRIMARY KEY,
  blog_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  coverage_state TEXT,
  last_crawl_time TEXT,
  sitemap_hint_at TEXT,
  result_json TEXT,
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS monetization_pages (
  blog_id TEXT NOT NULL,
  user_id TEXT NOT NULL REFERENCES users(id),
  kind TEXT NOT NULL,            -- privacy | about | disclosure
  title TEXT NOT NULL,
  status TEXT NOT NULL,          -- published | live_dry_run
  page_url TEXT,
  payload_json TEXT,             -- exact Blogger pages.insert payload
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (blog_id, kind)
);
-- Bing URL Submission API: one row per attempt, plus the verified property and
-- last known quota per blog. post_updated_at is the post version that was
-- submitted, so an edit after a submission makes the post pending again.
CREATE TABLE IF NOT EXISTS bing_submissions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  url TEXT NOT NULL,
  blog_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  site_url TEXT NOT NULL,
  reason TEXT,                  -- publish | sweep | manual | sitemap
  status TEXT NOT NULL,         -- submitted | skipped | error
  http_status INTEGER,
  batch_id TEXT,
  message TEXT,
  post_updated_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS bing_submissions_url ON bing_submissions (url, created_at);
CREATE TABLE IF NOT EXISTS bing_sites (
  blog_id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  site_url TEXT NOT NULL,
  verified INTEGER NOT NULL DEFAULT 0,
  daily_remaining INTEGER,
  monthly_remaining INTEGER,
  quota_checked_at TEXT,
  last_error TEXT,
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS images (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id),
  original_name TEXT,
  mime_in TEXT,
  bytes_in INTEGER,
  alt TEXT NOT NULL DEFAULT '',
  variants_json TEXT NOT NULL,  -- [{width, url, bytes, format}]
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
-- Durable record of every publish attempt: what went out, when, with which SEO
-- score and keyword, whether the sitemap was resubmitted, and what Google's index
-- status was at the time. Written by server/ledger, read by the reporting script.
CREATE TABLE IF NOT EXISTS publishes (
  id TEXT PRIMARY KEY,                    -- ledger id (pub_...), also the Blob pathname stem
  user_id TEXT NOT NULL,
  blog_id TEXT NOT NULL,
  post_id TEXT,                           -- local draft id; null for editor publish-now
  blogger_post_id TEXT,
  url TEXT,
  title TEXT NOT NULL DEFAULT '',
  focus_keyword TEXT NOT NULL DEFAULT '',
  seo_score INTEGER,
  seo_json TEXT,                          -- full SEO analysis at publish time
  mode TEXT NOT NULL,                     -- publish | draft | schedule
  status TEXT NOT NULL,                   -- published | scheduled | draft | live_dry_run | failed
  dry_run INTEGER NOT NULL DEFAULT 0,     -- 1 when nothing was sent to Blogger
  provider TEXT NOT NULL,                 -- fake | google
  scheduled_at TEXT,
  -- Which publishing slot this attempt belongs to ('09:00 setve', '19:30 ai-pulse', 'manual').
  -- Written before the publish starts, so a request that dies still says where it belonged.
  slot TEXT,
  published_at TEXT,                      -- ISO instant the publish completed (null for drafts/dry runs)
  published_at_estimated INTEGER NOT NULL DEFAULT 0,
  blogger_published_at TEXT,              -- provider-reported publish time, when it gives one
  sitemap_url TEXT,
  sitemap_resubmitted_at TEXT,
  sitemap_ok INTEGER,                     -- 1 resubmitted, 0 failed, NULL not attempted
  sitemap_error TEXT,
  indexing_requested INTEGER NOT NULL DEFAULT 0,
  indexing_requested_note TEXT,
  indexing_inspected_at TEXT,             -- when the app read Google's index status
  coverage_state TEXT,                    -- e.g. 'Submitted and indexed', 'Discovered - currently not indexed'
  indexing_verdict TEXT,
  related_links_json TEXT,                -- internal links injected at publish
  error TEXT,                             -- failure message when status = failed
  source TEXT NOT NULL DEFAULT 'publish', -- publish | backfill | blogger_sync
  durable TEXT,                           -- blob | local_only | error: ...
  -- Whether the post is on the blog right now. NULL until something checks, which is
  -- not the same as 'gone': a report says unverified rather than counting it or
  -- writing it off. 'withdrawn' is kept, never deleted, because the record of what
  -- went out and came back down is worth more than a tidy table.
  presence TEXT,                          -- present | withdrawn
  presence_checked_at TEXT,               -- when presence was last established
  withdrawn_at TEXT,                      -- when a check first found the post gone
  test_payload INTEGER NOT NULL DEFAULT 0, -- 1 when the payload was a test, which never counts
  -- The publish gate and the live page: a publish is not done until the rendered page has been
  -- read, so the row carries what the check found and when.
  verified INTEGER NOT NULL DEFAULT 0,
  verified_at TEXT,
  verify_json TEXT,
  render_screenshot TEXT,                 -- where the 360px screenshot of the live page is kept
  -- An in-place update is a revision of one page, never a second publish: the row keeps its
  -- identity and carries how many times the page has been revised, and when it last was.
  revision_count INTEGER NOT NULL DEFAULT 0,
  last_revised_at TEXT,
  revisions_json TEXT,
  -- The SEO score measured on the page that was served, next to the analyzer's prediction.
  live_seo_score INTEGER,
  live_seo_json TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS publishes_published_at ON publishes (published_at DESC);
CREATE INDEX IF NOT EXISTS publishes_blog ON publishes (blog_id, published_at DESC);
`);

// Lightweight migrations for databases created before a column existed.
try { db.exec('ALTER TABLE indexing ADD COLUMN sitemap_hint_at TEXT'); } catch { /* column already present */ }
for (const [col, decl] of [
  ['sitemap_error', 'TEXT'],
  ['indexing_requested_note', 'TEXT'],
  ['durable', 'TEXT'],
  ['published_at_estimated', 'INTEGER NOT NULL DEFAULT 0'],
  ['presence', 'TEXT'],
  ['presence_checked_at', 'TEXT'],
  ['withdrawn_at', 'TEXT'],
  ['test_payload', 'INTEGER NOT NULL DEFAULT 0'],
  ['verified', 'INTEGER NOT NULL DEFAULT 0'],
  ['verified_at', 'TEXT'],
  ['verify_json', 'TEXT'],
  ['render_screenshot', 'TEXT'],
  ['revision_count', 'INTEGER NOT NULL DEFAULT 0'],
  ['last_revised_at', 'TEXT'],
  ['revisions_json', 'TEXT'],
  ['live_seo_score', 'INTEGER'],
  ['live_seo_json', 'TEXT'],
  ['image_source_json', 'TEXT'],
  // Which slot an attempt belonged to. The row is written before the publish starts, so a
  // request that dies still says where it belonged.
  ['slot', 'TEXT'],
  // The sources an editor supplied for a page, kept with the page so a later edit is checked
  // against the same evidence instead of against nothing.
  ['sources_json', 'TEXT'],
]) {
  try { db.exec(`ALTER TABLE publishes ADD COLUMN ${col} ${decl}`); } catch { /* column already present */ }
}

// A database from before the move still has an unused `posts` table. It is left
// untouched here (no boot-time data shuffling on a serverless host); run
// scripts/migrate-posts-to-blob.js to copy those rows into the store and drop it.
module.exports = db;
