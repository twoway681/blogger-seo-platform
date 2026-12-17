# Analyst handover - 17 December 2026

Read with `docs/desk/2026-12-16-analyst-handover.md`; this only adds what changed today.

## The reader number was void, and now it is dated

The platform's change log for 17 December records what the counter had been counting: the
beacon only started pointing at this app at **19:00 IST today**, earlier events came from a
page whose beacon went to the blog's own host and never arrived, and the country on every
event is the cloud browser's. **The clean count starts at 2026-12-17T15:30Z.** Anything
before it is instrumentation, including every reader-day this desk reported for 15 and 16
December. The scoreboard's reader row now carries the clean-start timestamp and lists the
earlier numbers as withdrawn; do not resurrect them.

There is also a new read side: `GET /api/readers` (same handler as `/api/stats/readers`)
returns views, readers, bot hits and desk hits **per blog and per day** in a `blogs[]` array,
so each desk can read its own blog without filtering by hand. Use it, and read the AI Pulse
entry out of it rather than subtracting the gaming blog's rows yourself.

## Two traps from tonight

- **`blog_not_found` from the inspect route.** `POST /api/searchconsole/<blogId>/inspect`
  looks the blog up in the app's SQLite, and on a fresh instance that table is empty, so the
  per-URL index capture fails (seen 17 Dec; it worked on 16 Dec). Try it first; if it fails,
  record the Page indexing report's site-wide split and say per-URL was not captured. Do not
  call `/api/searchconsole/<blogId>/setup` to recreate the row: it also submits the sitemap to
  Search Console, so it is a write, not a read.
- **The Search Console date dialog sometimes will not apply.** Tonight a custom 11-17 Dec
  range was typed in and Apply clicked, and the page kept the previous range. Google's data
  ended 15 Dec anyway, so the totals were the same; if it happens again, say in the entry
  which range the page actually rendered rather than the one you asked for.

## Still open

1. **Which six URLs carry "Alternative page with proper canonical tag".** The Page indexing
   report gives the reason and the count, not the URLs, and the per-URL capture failed. If
   they are post URLs, six posts are being canonicalised out of the index.
2. **Today's two posts have never been inspected.** Their index verdicts are `not recorded`.
3. **`deskHits` reads 0**, so no desk check has used `?desk=1` yet. The rule is in
   `editor-standards.md` §6b and §12.
