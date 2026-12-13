# Publish ledger

Every publish the app performs writes one row to a durable record: URL, publish time,
SEO score, focus keyword, whether the sitemap was resubmitted, and what Google said
about the index. A metrics report reads that record instead of reconstructing it from
anyone's messages.

Code: `server/ledger/` (record + read), table `publishes` in `server/db.js`, routes
under `/api/publish-log`, reader `scripts/publish-ledger.js`.

## Why it is a separate record

The draft record holds the draft the editor is working on (`drafts/<userId>/<postId>.json`
in the object store). It is not a publish log: it is overwritten on every edit, it only
exists for posts created inside the app (the editor's publish-now path has no draft
record), and a dry run and a live publish look almost the same in it. The ledger is append-only: one row per attempt, including the
attempts that failed, and it keeps the SEO analysis and the index status as they were
at that moment.

## What a row says

| Field | Meaning |
| --- | --- |
| `id` | Ledger id (`pub_...`). Also the Blob pathname stem. |
| `url` | The URL Blogger returned for the post. `null` when the publish failed. |
| `publishedAt` | When the publish completed, app clock, ISO 8601. `null` for drafts and dry runs. |
| `publishedAtEstimated` | `true` on backfilled rows: the time came from the post's last-updated column, not from the publish itself. |
| `title`, `focusKeyword` | What the post was published as. |
| `seoScore`, `seo` | Score 0-100 and the full analysis (every check and its detail) at publish time. |
| `mode` | `publish`, `draft` or `schedule`. |
| `status` | `published`, `scheduled`, `draft`, `live_dry_run` or `failed`. |
| `dryRun` | `true` when the payload was built but nothing was sent to Blogger. |
| `provider` | `google` for the real Blogger API, `fake` for the offline demo provider. |
| `live` | Derived, and the field a report should count: `provider === 'google' && !dryRun && status is published or scheduled`. A demo-mode publish is not a live publish. |
| `scheduledAt` | The requested future publish time, for `mode = schedule`. |
| `bloggerPublishedAt` | The publish time the provider reported, when it reports one. |
| `sitemapUrl`, `sitemapResubmittedAt`, `sitemapOk`, `sitemapError` | The sitemap resubmission that follows a publish. `sitemapOk` is `1` submitted, `0` failed, `null` not attempted (no Search Console property for the blog). |
| `indexingRequested` | Whether someone asked Google to index this URL. See below. |
| `indexingInspectedAt`, `coverageState`, `indexingVerdict` | Google's index status as observed right after the publish, e.g. `Submitted and indexed`, `Discovered - currently not indexed`. An observation at that moment, not a live status. |
| `relatedLinksJson` | Internal links injected into the post at publish. |
| `error` | Failure message when `status = failed`. |
| `source` | `publish` for rows the flow wrote, `backfill` for rows copied from older posts. |
| `durable` | Where the row landed beyond this instance: `blob`, `local_only`, or `error: ...`. |

## Indexing is observed, not requested

The app never asks Google to index a blog post. The Indexing API covers only
JobPosting and livestream pages, and URL Inspection is read-only, so a publish can
record what Google says and nothing more. A request made by hand in the Search
Console UI is recorded on the row:

```
POST /api/publish-log/:id/indexing-requested
{ "requested": true, "note": "submitted in the Search Console UI" }
```

Until that is called, a row says `indexingRequested: false` with a note explaining
that the app only reads index status. A report that counts "indexing requested"
should read this field, not assume it.

## Durability

Two copies, because the app runs on a serverless host where the filesystem is per
instance:

1. **SQLite** (`data/app.db`, table `publishes`). Authoritative for the instance that
   served the publish, and the whole record on an install with a persistent disk.
Backfill reads published drafts through the draft repository, not a `posts` table:
drafts moved to the object store (see README, "Where drafts and images live").

2. **Vercel Blob**, when a read-write token is present: one JSON object per row at
   `publish-ledger/<YYYY-MM-DD>/<id>.json`. One object per publish means no
   read-modify-write of a shared document, so two instances publishing at once cannot
   lose a row.

Env:

| Variable | Purpose |
| --- | --- |
| `BLOB_READ_WRITE_TOKEN` | Token from the project's Blob store connection. Enables the mirror. |
| `LEDGER_BLOB_READ_WRITE_TOKEN` | Optional: a different store from the one drafts use. Wins over the above. |
| `LEDGER_BLOB_ACCESS` | `private` (default) or `public`. Match the store's access level. |

Without a token the ledger is local only and each row's `durable` field says
`local_only`, so a report can state where its numbers came from. A mirror failure
never fails the publish: the row is written locally, the failure is logged, and
`durable` records the error.

## Reading it

HTTP (signed-in session, same as every other `/api` route):

```
GET /api/publish-log?since=2026-12-12&until=2026-12-19&status=published&limit=200
GET /api/publish-log?format=csv          # the same rows as a table
GET /api/publish-log/:id                 # one row with the full SEO analysis
GET /api/publish-log/summary             # counts for a period
```

`source=auto` (default) merges the local table with the durable Blob copy;
`source=local` and `source=durable` read one side only. The response's
`durableMirror` field says whether the merge was possible.

Script, for a report run on the machine that has the data directory:

```
node scripts/publish-ledger.js --csv --since 2026-12-12 --until 2026-12-19T23:59:59Z
node scripts/publish-ledger.js --summary
node scripts/publish-ledger.js --blob        # read the durable copy instead (needs the token)
```

The summary reports `rows`, `livePublishes`, `dryRuns`, `failed`, `sitemapResubmitted`,
`indexingRequested`, `indexStatusKnown`, `submittedAndIndexed`, `notIndexed`,
`averageSeoScore`, and per-day counts.

## Backfill

On first start after this shipped, one idempotent pass copies every post that is
already published (`posts.status in ('published','live_dry_run')` with a URL) into a
ledger row flagged `source = 'backfill'` and `publishedAtEstimated = true`. Those rows
carry the URL, title, keyword and score, but the publish time is the post row's last
update, so a report must not present it as an observed publish time.

## Limits worth knowing

- One row per attempt. Publishing the same post twice writes two rows; both are real.
- Coverage state is a snapshot from publish time. Later index changes live in the
  daily Search Console snapshot (`scripts/sc-snapshot.js`), not here.
- A sitemap resubmission is a discovery hint. `sitemapOk = 1` means Google accepted
  the submission, not that the URL is indexed.
