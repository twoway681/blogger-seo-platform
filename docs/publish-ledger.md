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
| `live` | Derived, and the field a report should count: `provider === 'google' && !dryRun && !testPayload && status is published or scheduled && presence === 'present'`. A demo-mode publish is not a live publish, a test payload is never one, and a post that has since left the blog stops counting. |
| `presence` | What the last check found on the blog: `present`, `withdrawn`, or `null` for a row nothing has checked. Set at publish time (Blogger handed back the post) and refreshed by every sync. |
| `presenceCheckedAt` | When `presence` was last established. A report that needs a fresh answer reads this before trusting `present`. |
| `withdrawnAt` | When a check first found the post gone. It does not move on later checks. |
| `testPayload` | `true` on a payload that exists to prove the pipeline works. Kept in the record, excluded from every count. |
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
| `LEDGER_BLOB_READ_WRITE_TOKEN` | Optional: a store of its own for the ledger. Wins over the two below. |
| `BLOB_READ_WRITE_TOKEN` | Token from the project's shared Blob store. Enables the mirror. |
| `DRAFTS_BLOB_READ_WRITE_TOKEN` | Used when the two above are absent, so a deployment that keeps drafts in their own private store still mirrors the ledger. |
| `LEDGER_BLOB_ACCESS` | `private` (default) or `public`. Match the store's access level. |

Access mode resolution: `LEDGER_BLOB_ACCESS` when set; otherwise the access of the
store whose token is in use (`DRAFTS_BLOB_ACCESS` for the drafts store, `BLOB_ACCESS`
for the shared one), defaulting to `private`. A mismatch is rejected by the store and
shows up as `durable: "error: ..."` on the row, so an access misconfiguration can never
look like a durable row.

Without a token the ledger is local only and each row's `durable` field says
`local_only`, so a report can state where its numbers came from. A mirror failure
never fails the publish: the row is written locally, the failure is logged, and
`durable` records the error.

## Reading it

HTTP (signed-in session, same as every other `/api` route):

```
GET /api/publish-log?since=2026-12-12&until=2026-12-19&status=published&limit=200
GET /api/publish-log?format=csv          # the same rows as a table
GET /api/publish-log?format=report       # the report shape below
GET /api/publish-log/:id                 # one row with the full SEO analysis
GET /api/publish-log/summary             # counts for a period
POST /api/publish-log/sync               # copy the blog's existing posts into the ledger
```

`source=auto` (default) merges the local table with the durable Blob copy;
`source=local` and `source=durable` read one side only. The response's
`durableMirror` field says whether the merge was possible.

Script, for a report run on the machine that has the data directory:

```
node scripts/publish-ledger.js --report --since 2026-12-12 --until 2026-12-19T23:59:59Z
node scripts/publish-ledger.js --csv --since 2026-12-12 --until 2026-12-19T23:59:59Z
node scripts/publish-ledger.js --summary
node scripts/publish-ledger.js --blob        # read the durable copy instead (needs the token)
```

## The report shape

`?format=report` and `--report` print the same document. It is stable on purpose: a
report generator reads these names and never has to re-derive a number.

```json
{
  "schemaVersion": "publish-ledger/1",
  "generatedAt": "2026-12-19T04:30:00.000Z",
  "period": { "since": "2026-12-12", "until": "2026-12-19T23:59:59Z" },
  "totals": {
    "rows": 14, "livePublishes": 11, "withdrawn": 1, "presenceUnverified": 0,
    "testPayloads": 1, "scheduled": 0, "dryRuns": 0, "failed": 1,
    "sitemapResubmitted": 12, "indexingRequested": 0,
    "indexStatusKnown": 12, "submittedAndIndexed": 3, "notIndexed": 9,
    "averageSeoScore": 86.4,
    "bySource": { "publish": 12, "backfill": 0, "bloggerSync": 2 },
    "byDay": [{ "day": "2026-12-12", "rows": 2, "live": 2, "withdrawn": 0, "dryRuns": 0, "averageSeoScore": 88 }],
    "durableMirror": "on"
  },
  "posts": [
    {
      "id": "pub_...", "url": "https://blog.example/2026/12/x.html", "title": "...",
      "focusKeyword": "...", "seoScore": 88,
      "publishedAt": "2026-12-12T04:41:00.000Z", "publishedAtEstimated": false,
      "sitemap": { "url": "...", "resubmittedAt": "...", "ok": true, "error": null },
      "indexing": { "requested": false, "note": "...", "inspectedAt": "...", "coverageState": "Discovered - currently not indexed", "verdict": null },
      "status": "published", "mode": "publish", "live": true,
      "presence": "present", "presenceCheckedAt": "2026-12-17T05:00:00.000Z", "withdrawnAt": null,
      "testPayload": false,
      "provider": "google",
      "dryRun": false, "source": "publish", "durable": "blob", "error": null
    }
  ]
}
```

Rules a report can rely on:

- `posts[].live` is the only field to count as a real publish.
- `posts[].testPayload: true` rows are in the record and in no count. `totals.rows`
  and every other total exclude them; `totals.testPayloads` says how many there are.
- `presence: "withdrawn"` means the post was published and is no longer on the blog.
  The row stays: what went out and came back down is worth keeping. It is out of
  `livePublishes` and in `withdrawn`.
- `presence: null` on a published row means nobody has checked it against the blog
  since it went out. Count it as `presenceUnverified`, not as live and not as
  withdrawn: the app has no evidence either way.
- `null` means the app never observed that fact. Do not render it as `0`, `false` or an
  empty string, and do not fill it from anywhere else.
- `source` says where the row came from: `publish` (written as the post went out),
  `backfill` (copied from the draft store, time estimated), `blogger_sync` (copied from
  Blogger, time observed by Blogger but no publish-time facts).
- `publishedAtEstimated: true` means the time is the draft's last edit, not a publish.

## Syncing from Blogger

A post published by another instance, or before the ledger existed, leaves no row.
`POST /api/publish-log/sync` lists the blog's posts through the Blogger API and copies
the ones the ledger does not know, so the record covers the whole period instead of
only the publishes this instance happened to serve. Idempotent (a post already known
by Blogger id or URL is skipped), read-only against Blogger, and it never rewrites the
publish-time facts of a row the flow wrote. Copied rows say `source: "blogger_sync"`
and carry `seoScore: null`, an empty focus keyword, `sitemap.ok: null` and an
`indexing.note` explaining that the app never observed those facts. The dashboard's
ledger panel runs it with one button.

The same call reconciles the rows it already holds, which is what makes `live` mean
"on the blog" rather than "was published":

- **Which blogs.** Blogger's own blog list is asked first. The instance's SQLite
  `blogs` table is only a fallback, because that database is per instance on the
  serverless host: it knew one blog and the ledger looked complete while the other
  blog's posts were invisible. The response's `blogSource` says which answered
  (`blogger_api` or `instance_sqlite`), and the fallback always carries an error
  saying a blog this instance never saw is missing from the run.
- **A post that is gone.** Its row is marked `withdrawn` with a date and stays in the
  record. Nothing is deleted, and the count drops by one.
- **A listing that might be partial.** Blogger pages its posts, so a full page or a
  next-page token means the listing could not contain every post. Then absence proves
  nothing: the rows are reported `unknown` and nothing is withdrawn. A post on page
  two is not a deleted post.
- **A provider that cannot attest.** The offline demo provider returns a fixed set of
  posts and does not include the posts its own publish call hands back, so in demo
  mode `providerAttests` is false and no row is withdrawn.

The response reports `added`, `present` (rows confirmed on the blog), `withdrawn`,
`unknown`, `truncated` and `reconciled` per blog.

The summary reports `rows`, `testPayloads`, `livePublishes`, `withdrawn`,
`presenceUnverified`, `scheduled`, `dryRuns`, `failed`, `sitemapResubmitted`,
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
- A test payload (`test: true` on the publish call, or a title starting "Test",
  "Test payload", "Test post", "Smoke test" or "Test lane") is recorded with
  `testPayload: true` and counted nowhere. The flag is the reliable way to mark one;
  the title pattern is there for payloads sent by hand with no flag.
- `live` is only as fresh as `presenceCheckedAt`. The report run before Saturday's
  numbers calls the sync first, so the count it prints is the count on the blog.
- Coverage state is a snapshot from publish time. Later index changes live in the
  daily Search Console snapshot (`scripts/sc-snapshot.js`), not here.
- A sitemap resubmission is a discovery hint. `sitemapOk = 1` means Google accepted
  the submission, not that the URL is indexed.

## Rendered-page captures

`publishes.verified`, `verified_at` and `verify_json` come from `server/publish/verify.js`, which
fetches the live URL after a publish and records the six checks (status, title, one H1, beacon,
BreadcrumbList, hero image). A fetch that fails leaves `verified = 0`: unverified, not done.

`publishes.render_screenshot` points at a 360px capture of the live page. The app cannot take one
itself (serverless host, no browser), so the publishing agent captures it through the browser and
records the path. Existing captures live under `reports/renders/` with an entry in
`reports/renders/index.json` (publish id, URL, viewport, sha256), the first being the FTC post
`pub_mxr28gjrfe7bd3a06b`.
