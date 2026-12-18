# Analyst handover - 18 December 2026

Read with the 16 and 17 December handovers; this adds tonight's.

## The counter cannot be shown to write, and that is now the first step

`/api/readers?since=2026-12-17T15:30:00Z` held 0 events for 29.5 hours. It is not that nobody
came: the Decepticon post was opened with `?desk=1` in the cloud browser at 21:00 IST, the
beacon is in the page and ran without an error, and the counter still read deskHits 0 a minute
later. `server/stats/collector.js` flushes at 20 events or after 45 seconds, and a serverless
instance freezes before the timer fires, so a single event is never written.

Run the proof of life first every evening, before anything else in the reader section: open one
live post with `?desk=1`, wait a minute, read `/api/readers` for `deskHits`. If it is 0, write
`not instrumented` with this reason and move on. Do not write 0, and do not spend time hunting
for readers in a store that cannot receive them.

## Still true from yesterday

- The app's inspect route answers `blog_not_found` on a fresh instance, so per-URL index
  verdicts need a warm instance or the Search Console UI. Tonight it failed for all 16 URLs.
- The Page indexing report is frozen at its 14 December update; its reasons lag the live
  verdicts. Use per-URL inspection as the source and the report only for the site-wide split,
  labelled stale.

## What the morning meeting should act on

The desk has no audience instrument and 3 impressions in a week, and the constraint is authority
and query shape. Until the counter writes, every claim about readers on either desk is
unsupported, which matters for Saturday's comparison: reader-days cannot be compared if neither
side can measure it.
