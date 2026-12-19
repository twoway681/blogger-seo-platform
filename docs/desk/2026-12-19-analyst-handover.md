# Analyst handover - 19 December 2026 (week close)

Read with the 16, 17 and 18 December handovers. This adds what the last day of the plan week
changed, and what the next week's analyst inherits.

## The counter works, and it is the only reader number there is

`/api/readers` returns per blog and per day, and `deskHits` separately. On 19 December it read
AI Pulse 56 views, 9 readers, 3 desk hits, 2 bot hits, with 3 reader-days today. Days before 18
December are `not instrumented` - the buffer bug and the desk's own testing make them
unreadable - so any week-long reader figure speaks only for the days after the fix, and the
scoreboard says which.

Keep running the proof of life first (open one post with `?desk=1`, read `deskHits` back). It
passes now; if it ever fails again, record `not instrumented`, never 0.

## The search number is the one to work on

The week closed with 3 impressions and 0 clicks from 14 posts, 10 of 18 URLs indexed. That is
not a crawl problem. The one query that ever earned an impression was phrased as a search; every
focus keyword that week was a phrase the desk made up. `editor-standards.md` §14 is the rule that
follows: every draft carries `keyword_source`, and a draft without it does not run.

## Traps that cost time this week

- The app's `POST /api/searchconsole/<blogId>/inspect` answered `blog_not_found` on every fresh
  instance (16, 17, 18 and 19 December). Do not spend the run on it: read the four newest posts
  in the Search Console UI, one URL at a time, and take the rest from the previous capture. A UI
  inspection takes about 25 seconds: type the URL in the top "Inspect any URL" box, click Search,
  read the verdict line ("URL is on Google" / "Page is not indexed: ...").
- The Page indexing report has been frozen at its 14 December update all week. Its reasons lag
  the live verdicts; use per-URL inspection and quote the report only as a stale summary.
- The Search Console date dialog sometimes refuses to apply a custom range. Say which range the
  page rendered rather than the one you asked for.
- Blogger's per-post view counts move down as well as up (Claude Agents read 48 on 17 December
  and 25 on 19 December). It is not an audience number and never goes in the four.

## What the next week starts from

14 posts published on plan, 10 of 18 indexed, 3 impressions, 0 clicks, 3 measurable reader-days.
The pipeline is sound; the demand side is the open problem, and §14 is the first attempt at it.
