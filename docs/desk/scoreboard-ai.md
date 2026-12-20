# Scoreboard: AI Pulse

Blog: https://blogsmithai.blogspot.com (Blogger id `5027043118126177881`). Owner of this
file: AI analyst (branch `desk/analyst-ai`).

This file's shape is canonical for both desks: main settled it on 18 December 2026, after the
two scoreboards drifted into different structures for the same four numbers. The games desk
conforms to this shape rather than the other way round. One entry a day, newest first. Four numbers, each with its
source and whether it is final or provisional; then the evidence under them. A number
neither desk can source does not go in the table - it says `not recorded` and why, and
nothing here is estimated to fill a hole.

| Number | Where it comes from | How it is counted |
| --- | --- | --- |
| Posts published | the live blog's own feed (`feeds/posts/default`), counted at capture | posts that are live in the feed at the moment of capture, in the AI lane |
| Share of URLs indexed | Search Console URL Inspection, one call per published post URL | URLs whose verdict is `Submitted and indexed`, over all published post URLs, with the verdict copied verbatim |
| Impressions | Search Console performance report | the window named in the row; `Processing data` is not a zero |
| Reader-days | the blog's first-party beacon rollup (`GET /api/stats/readers`) | distinct browser per day, summed across days; a post that carries no beacon says so |

Blogger's own view counter is recorded at the bottom, separately. It counts bots and it is
not an audience number, so it is never one of the four.

---

## 2026-12-20 (Sunday) - captured 20:48-20:51 IST

### The four numbers

| Number | Value | Source | Final or provisional |
| --- | --- | --- | --- |
| Posts published | **2** today: Cost per Decision (10:41) and the A0 explainer, What an LLM API Actually Charges You For (18:59) | live blog feed, counted 20:48 IST | final |
| Share of URLs indexed | **10 of 20 = 50%** - the two posts published today are `URL is unknown to Google` | URL Inspection: both new posts 20:50 IST, the other eighteen from 19 Dec 20:58 and 17 Dec 22:30 | final for those capture times |
| Impressions | **4**, clicks 0, average position **46.5** - up from 3 and 58.7 yesterday | Search Console performance, 11-18 Dec | provisional (18 Dec may still move) |
| Reader-days | **1** today (1 view), AI Pulse only, desk hits 1 separately | `/api/readers` 20:49 IST, **store: redis** | measured for today; the store changed and the earlier days are no longer in it |

### Posts published

| Slot (IST) | Post | Lane | SEO at publish |
| --- | --- | --- | --- |
| 10:41 | [Cost per Decision: $0.0158 Against $0.0400, Measured](https://blogsmithai.blogspot.com/2026/12/cost-per-decision-00158-against-00400.html) | AI, Measurement | 86 |
| 18:59 | [What an LLM API Actually Charges You For](https://blogsmithai.blogspot.com/2026/12/what-an-llm-api-actually-charges-you-for.html) | AI, Explainer | 88 |

The explainer is A0, the page the desk has been saying for a week it needs to open the cluster.
Both are `Page is not indexed: URL is unknown to Google` at 20:50, which is normal on the day.

### Watch: the Nvidia page

The one page to follow from today: https://blogsmithai.blogspot.com/2026/12/nvidia-halts-china-chip-shipments-it.html
Indexed by 19 Dec, first impression on 18 Dec (one, position not separable from the aggregate). Every
entry from tomorrow reports this page's impressions and position on their own, next to the totals, so a
second impression can be told apart from the aggregate moving.

### Impressions: the first movement in five days

Search Console performance, read 20:49 IST: **4 impressions, 0 clicks, average position 46.5**
over 11-18 Dec. Yesterday read 3 impressions and 58.7, so one impression arrived on 18 December
and the average position improved by 12 places.

| Page | Impressions |
| --- | --- |
| California shutoff post | 2 |
| Nipah post | 1 |
| **Nvidia Halts China Chip Shipments** | **1** |

The Nvidia post earned its first impression on 18 December, the day after the 19 December capture
found it newly indexed. That is the first evidence on this blog of the sequence the desk has been
waiting for: indexed one day, shown in a result the next. It is one impression and it is not a
trend; it is the only data point that says indexation is the gate and not the ceiling.

### Reader-days: the store changed, and the history did not follow

`/api/readers` at 20:49 IST reports **store: redis** and holds **3 objects, 3 events**: 1 view on
AI Pulse (the Decepticon post at 20:48, one reader, bing referrer) and 2 on the games blog. Last
night the same endpoint held **64 objects and 79 events** with the week's per-day rows. The
counter has moved from the Blob store to Redis and the earlier days are not in the new store.

- Today, AI Pulse: **1 reader-day, 1 view**. Desk hits: 1 (my own labelled proof of life at
  20:49, which passed - the counter writes in the new store).
- Everything before today is now unreachable through the endpoint. The numbers this file records
  for 15-19 December are the only surviving copy, which is why today's change is about that.

### Recorded separately: Blogger's own view counter

Not an audience number. All time 547, today 19, yesterday 32. Per day: 20 Dec 19, 19 Dec 32,
18 Dec 32, 17 Dec 58, 16 Dec 176, 15 Dec 43, 14 Dec 48. Per post: DeepSeek 35, Britain's 33,
Four-Rung 27, California 23, FTC 15, GPU Kill Switch 14, Decepticon 13.

### Capture log

| Read | How | At (IST) |
| --- | --- | --- |
| Blog feed, sitemap | `curl` on the live blog | 20:48 |
| Reader counter (per blog, per day, store name), publish ledger | `/api/readers`, `/api/publish-log?format=report` | 20:49 |
| Proof of life | Cost per Decision opened with `?desk=1`; deskHits 0 to 1 | 20:49 |
| Search Console performance, PAGES and DAYS | UI, 11-18 Dec | 20:49 |
| URL Inspection, both new posts | Search Console UI | 20:50 |
| Blogger per-day and per-post views | UI, Stats > week | 20:50 |

## The week in four numbers (13-19 December 2026)

| Number | Week | Source | Final or provisional |
| --- | --- | --- | --- |
| Posts published | **14 of 14 due** (two a day, 13-19 Dec) | live blog feed, counted at capture 20:57 IST | final |
| Share of URLs indexed | **10 of 18 = 56%** | URL Inspection: 14 posts on 17 Dec 22:30, the four newest on 19 Dec 20:58-20:59 | final for those capture times |
| Impressions | **3**, clicks 0, average position 58.7 | Search Console performance, 11-17 Dec | provisional (17 Dec may still move) |
| Reader-days | **3 measurable** (19 Dec only) | `/api/readers` at 20:57 IST; every day before 18 Dec is `not instrumented` | measured for 19 Dec; **not reproducible from any live source**: the Blob store was suspended on 20 Dec and this file is the record |

## 2026-12-19 (Saturday) - captured 20:57-21:00 IST

### The four numbers

| Number | Value | Source | Final or provisional |
| --- | --- | --- | --- |
| Posts published | **2** today; **14 of 14 due** for the week | live blog feed, counted 20:57 IST | final |
| Share of URLs indexed | **10 of 18 = 56%** | URL Inspection: 14 posts 17 Dec 22:30, four newest 19 Dec 20:58-20:59 | final for those capture times |
| Impressions | **3**, clicks 0, average position 58.7 - unchanged for a fifth day | Search Console performance, Google's data now covers 11-17 Dec | provisional |
| Reader-days | **3** today (9 views), AI Pulse only | `/api/readers` read 20:57 IST; desk hits counted separately (3) | measured for today; earlier days `not instrumented` |

### Posts published

| Slot (IST) | Post | Lane | SEO at publish |
| --- | --- | --- | --- |
| 09:46 | [TRACE Act: AI Model Downloads Would Need a Verified Identity](https://blogsmithai.blogspot.com/2026/12/trace-act-ai-model-downloads-would-need.html) | AI, Policy | 90 |
| 19:32 | [Oracle AI Capex: Who Pays for the $110 Billion Deferral?](https://blogsmithai.blogspot.com/2026/12/oracle-ai-capex-who-pays-for-110.html) | AI, Cloud, Oracle | 85 |

The week's plan closes at fourteen of fourteen. Both ledger rows carry a publish-time score.

### Share of URLs indexed: 10 of 18

| Post | Verdict | Captured |
| --- | --- | --- |
| Nvidia Halts China Chip Shipments | URL is on Google | 19 Dec 20:59 |
| Decepticon: an AI red-team agent | Page is not indexed: Discovered - currently not indexed | 19 Dec 20:59 |
| GPU Kill Switch | URL is on Google | 19 Dec 20:58 |
| TRACE Act | Page is not indexed: URL is unknown to Google | 19 Dec 20:58 |
| Oracle AI Capex | Page is not indexed: URL is unknown to Google | 19 Dec 20:58 |
| the other thirteen posts | 8 indexed, 3 discovered, 2 unknown as of 17 Dec 22:30, with Nvidia since moved to indexed | 17 Dec 22:30 |

Two movements since yesterday: **Nvidia and GPU Kill Switch are now on Google**, so the count
rose from 8 of 14 to 10 of 18. The two posts published today are both unknown to Google, which
is expected on the day and is `no data yet` rather than a failure. Decepticon, published
yesterday morning, is discovered and waiting.

The Page indexing report is still frozen at its 14 December update (6 indexed, 11 not of 17
known pages) and is not used for this number. The app's inspect route answered `blog_not_found`
again, so today's four verdicts were read in the Search Console UI, one URL at a time.

Both sitemaps read Success on 19 Dec: 18 discovered pages, 5 pages.

### Impressions

Search Console performance, read 20:58 IST: **3 impressions, 0 clicks, average position 58.7**,
unchanged for a fifth day. The window now covers 11-17 Dec; 17 December carried 0 impressions.
The only page that has ever appeared in a result remains the California shutoff post (2
impressions) and the Nipah post (1). One query has ever produced an impression:
"california emergency procurement cybersecurity software ai".

### Reader-days

`/api/readers` at 20:57 IST, AI Pulse's own entry: **56 views, 9 readers, 3 desk hits, 2 bot
hits**, and **3 reader-days today with 9 views**. The per-day rows are 15 Dec 2, 16 Dec 2, 17
Dec 2, **19 Dec 3**. Yesterday (18 Dec) has no row, which is the measured zero the desk recorded
that night.

Only 19 December is measurable: the counter has written one event per load since the deploy on
18 December, and everything before it is `not instrumented` - the desk's own testing plus the
buffer bug make those days unreadable. So the week's reader-days is **3**, and it speaks for one
day, not seven.

The desk hits (3) are the labelled `?desk=1` checks; the views are not labelled, so a desk load
without the flag would still be counted as a reader. The rule is in `editor-standards.md` §6b
and §13, and the flag is the only thing separating the two.

### Recorded separately: Blogger's own view counter

Not an audience number. All-time 521, today 25, yesterday 32. Per day: 19 Dec 25, 18 Dec 32, 17
Dec 58, 16 Dec 176, 15 Dec 43, 14 Dec 48, 13 Dec 69. Per post: DeepSeek 35, Britain's 33,
Four-Rung 27, Claude Agents 25, California 24. Note that Claude Agents read 48 on 17 December
and reads 25 tonight: Blogger's per-post figures move in both directions, which is one more
reason it is not an audience number.

### Capture log

| Read | How | At (IST) |
| --- | --- | --- |
| Blog feed, sitemap, pages sitemap | `curl` on the live blog | 20:57 |
| Reader counter (all, per blog, per day), publish ledger | `/api/readers`, `/api/publish-log?format=report` in the signed-in app | 20:57 |
| Per-URL URL Inspection, four newest posts | Search Console UI, one URL at a time (the app route answered `blog_not_found`) | 20:58-20:59 |
| Search Console performance | UI, 11-17 Dec | 20:58 |
| Search Console Page indexing | UI, still its 14 Dec update | 20:58 |
| Search Console Sitemaps | UI | 20:58 |
| Blogger per-day and per-post views | UI, Stats > week | 20:58 |

## 2026-12-18 (Friday) - captured 20:58-21:05 IST

### The four numbers

| Number | Value | Source | Final or provisional |
| --- | --- | --- | --- |
| Posts published | **2** today; **12 of 12 due** for the week | live blog feed, counted 20:58 IST | final |
| Share of URLs indexed | **8 of 14 = 57%** verified (per-URL inspection, 17 Dec 22:30); the two posts published today are **not recorded**; the site report still reads 6 of 17 at its 14 Dec update | per-URL URL Inspection of 17 Dec; Search Console Page indexing report | final for the 14 posts inspected; the two new ones are a gap, not a zero |
| Impressions | **3**, clicks 0, average position 58.7 - unchanged for a fourth day | Search Console performance, Google's data now covers 11-16 Dec | provisional (16 Dec may still move) |
| Reader-days | **0** for 18 Dec (`measured zero`), from the moment the counter started writing; every day before tonight is `not instrumented` | `/api/readers` read 22:57 IST after the one-write-per-event deploy, plus two labelled `?desk=1` loads | measured zero for 18 Dec only; earlier days cannot be counted either way |

### Correction, 23:00 IST - the counter writes, and my first reading of it was wrong

The 21:00 capture recorded reader-days as `not instrumented` on the strength of two things: a
clean-window read that returned 0 events in 29.5 hours, and a labelled `?desk=1` load that left
no trace. Both were real observations. Neither was the whole story.

- **The counter writes now.** After the platform's one-write-per-event deploy, two labelled
  `?desk=1` loads are recorded: `/api/readers` at 22:57 IST shows **deskHits 2** on AI Pulse and
  **1** on the games blog. A post page opened with the flag leaves a desk hit within seconds, so
  the instrument can be shown to work.
- **There were no non-desk page loads today.** Views stayed at 47 and the per-day rows end on 17
  December, so 18 December is a **`measured zero`**: no reader, and this time the instrument is
  known to be able to say so. Everything before tonight stays `not instrumented` - the desk's own
  testing and the lost-buffer bug make those days unmeasurable, and Saturday's number can only
  speak for 18 December onward.
- **And my 29.5-hour zero was partly a bug of ours, not the platform's.** `rollup()` compared
  each event's date-only `day` (`2026-12-18`) against the clean window's full timestamp
  (`2026-12-18T15:00:00Z`). As strings the date sorts first, so every event on the boundary day
  was dropped - my own desk hit included. Fixed in `server/stats/rollup.js` with a test that
  pins a timestamp bound to its own day; the fix is on this branch and does nothing until it is
  deployed.

### Posts published

| Slot (IST) | Post | Lane | SEO at publish |
| --- | --- | --- | --- |
| 09:50 | [Decepticon: an AI red-team agent adds 2,614 stars in a day](https://blogsmithai.blogspot.com/2026/12/decepticon-ai-red-team-agent-adds-2614.html) | AI, Open source | 93 |
| 19:28 | [GPU Kill Switch: Lutnick Wants Chips That Brick in China](https://blogsmithai.blogspot.com/2026/12/gpu-kill-switch-lutnick-wants-chips.html) | AI, Export controls | 79 |

Twelve AI posts are due by the end of 18 December and twelve are live. Both ledger rows carry a
publish-time score, which is the first day this week that is true of both slots.

### Share of URLs indexed

No new per-URL capture tonight: the app's `POST /api/searchconsole/<blogId>/inspect` answered
`blog_not_found` for every URL again (its SQLite has no `blogs` row on the instance serving this
session), and the Search Console UI inspects one URL at a time. The last per-URL state is 17
December 22:30 for the fourteen posts then live: **8 indexed, 3 discovered not indexed (FTC,
Britain's AI Plan, The Cheapest Model), 3 unknown to Google (Nvidia, Gemini Decision 2,
Skydive)**.

Today's two posts are `not recorded`, not guessed. The Page indexing report has not refreshed
since 14 December (6 indexed, 11 not indexed of 17 known pages) and yesterday's evidence showed
its reasons lag the live verdicts - the six "alternative page" URLs are mobile `?m=1` variants
of indexed posts, and its "redirect error" no longer exists.

Both sitemaps read Success on 18 Dec, submitted and read today: `sitemap.xml` 16 discovered
pages, `sitemap-pages.xml` 5.

### Impressions

Search Console performance, read 21:00 IST: **3 impressions, 0 clicks, average position 58.7**.
The chart now covers 11-16 Dec and 16 December carried 0 impressions; the last update was 3.5
hours before the read. Unchanged for a fourth day. The only pages that have ever appeared in a
result remain the California shutoff post (2) and the Nipah post (1).

### Reader-days: not instrumented

`/api/readers?since=2026-12-17T15:30:00Z` returned **0 events** at 20:59 IST, 29.5 hours after
the clean window opened. That alone could mean nobody came. It does not:

- **Proof of life, 21:00 IST.** The Decepticon post was opened with `?desk=1` in the cloud
  browser. The beacon is in that page (one inline script, endpoint
  `https://blogsmith-app.vercel.app/api/measure`, carrying the `?desk=1` check) and ran with no
  console error. A minute later the counter still read **deskHits 0, views 0**.
- **Why.** `server/stats/collector.js` buffers events and flushes at 20 events or after 45
  seconds; on a serverless instance the process is frozen when the response ends, so the timer
  never runs and a quiet post's event is never written. The store's 35 objects are yesterday's
  bursts, when the desk's own testing pushed past 20 events in one instance.
- **What the desk reports.** `not instrumented`, with this reason. Not 0. Saturday's
  reader-days for AI Pulse is that word until the proof of life passes.

### Recorded separately: Blogger's own view counter

Not an audience number. Week view read 21:00 IST: 18 Dec **27**, 17 Dec **58**, 16 Dec **176**,
15 Dec 43, 14 Dec 48, 13 Dec 69, 12 Dec 70 - week **491**. 17 December moved from 55 to 58
between last night's read and tonight's, the same late attribution as before.

Per post, all-time: Claude Agents 48, DeepSeek 35, Britain's 33, Four-Rung 27, California 26,
Two AI Moves 19, LangChain 15, FTC 12, Forge-cyber-1 10, Nipah 9. Pages: AI hub 41, All posts
36, Contact 7, About 5. Tonight's GPU Kill Switch post: 2 views.

### Capture log

| Read | How | At (IST) |
| --- | --- | --- |
| Blog feed, sitemap, pages sitemap, beacon presence on both new posts | `curl` on the live blog | 20:58 |
| Reader counter (all and clean window), publish ledger, provider | `/api/readers`, `/api/readers?since=...`, `/api/publish-log?format=report`, `/api/me` in the signed-in app | 20:59 |
| Search Console Page indexing | UI (still its 14 Dec update) | 20:59 |
| Search Console performance, QUERIES | UI | 21:00 |
| Search Console Sitemaps | UI | 21:00 |
| Blogger per-day and per-post views | UI, Stats > week | 21:00 |
| Per-URL URL Inspection | attempted through the app's inspect route; `blog_not_found` on every URL | 20:59 |
| Proof of life | Decepticon post opened with `?desk=1`, counter read back | 21:00 |

## 2026-12-17 (Thursday) - captured 22:12-22:17 IST

### The four numbers

| Number | Value | Source | Final or provisional |
| --- | --- | --- | --- |
| Posts published | **2** today; **10 of 10 due** for the week | live blog feed, counted 22:12 IST | final |
| Share of URLs indexed | **8 of 14 post URLs = 57%**, corrected 22:35 IST; the 22:12 capture had 6 of 12 from 16 Dec and the report's stale 6 of 17 known pages | per-URL URL Inspection of all 14 posts, 22:30 IST (see the correction below) | final for 22:30 IST |
| Impressions | **3**, clicks 0, average position 58.7 - unchanged for a third day | Search Console performance; Google has reported 11-15 Dec and nothing later | provisional |
| Reader-days | **0 clean.** The 47 views and 6 readers the counter holds are the desk's own instrumentation, not readers | `/api/stats/readers` read 22:12 IST, plus the platform's change log for 17 Dec | `not instrumented` before 21:00 IST today; `measured zero` for the clean window since |

### Correction, 22:35 IST - the canonical question answered, and the index share with it

The 22:12 capture could not inspect URLs and the Page indexing report was three days stale.
Main resolved both with a full inspection of all 14 posts at 22:30 IST:

- The six "Alternative page with proper canonical tag" URLs are **mobile `?m=1` variants of
  posts that are indexed**; Google follows each canonical to the desktop URL. No post is being
  canonicalised out of the index, and the "Redirect error" the report still shows is stale for
  the same reason - its last update was 14 December.
- All 14 posts: **8 indexed; 3 discovered but not indexed** (FTC, Britain's AI Plan, The
  Cheapest Model); **3 unknown to Google** (Nvidia, Gemini Decision 2, Skydive).
- Reader-days: the clean window from 2026-12-17T15:30Z held **0 views and 0 readers** through
  22:27 IST.

The honest line for the day: no readers yet, 8 of 14 indexed, 3 impressions all week, and the
constraint is authority and query shape rather than crawl access. Tomorrow's capture reads the
clean window directly with `/api/readers?since=2026-12-17T15:30:00Z`.

### Posts published

| Slot (IST) | Post | Lane | SEO at publish |
| --- | --- | --- | --- |
| 09:59 | [Gemini on by Default: FTC's $1 Billion Google Settlement](https://blogsmithai.blogspot.com/2026/12/ftc-makes-google-pay-1-billion-over.html) | AI | 79 |
| 19:28 | [Nvidia Halts China Chip Shipments It Was Allowed to Make](https://blogsmithai.blogspot.com/2026/12/nvidia-halts-china-chip-shipments-it.html) | AI, Export controls, Nvidia | not recorded (the ledger row carries no score) |

Ten AI posts are due by the end of 17 December and ten are live. The slots landed at 09:59 and
19:28 rather than the 10:11 and 20:08 the desk had measured for four days; recorded as they
landed. The feed's timestamps now carry `+05:30` because the blog's timezone was changed to
IST, so the Pacific-date trap in `docs/blogger-api-gotchas.md` is closed.

### Share of URLs indexed

Site-wide, from the Page indexing report (read 22:15 IST, its own last update 14 Dec 2026):
**6 indexed, 11 not indexed of 17 known pages.**

| Reason | Pages |
| --- | --- |
| Alternative page with proper canonical tag | 6 |
| Discovered - currently not indexed | 4 |
| Redirect error | 1 |

Which six URLs are the "alternative page with proper canonical tag" ones is **not recorded**:
the report names the reason, not the URLs, and tonight's per-URL capture failed (below). That
is the first thing to open tomorrow, because if those six are post URLs then six posts are
being canonicalised out of the index rather than simply waiting.

Per-URL, the last capture is 16 December 22:47-22:48 IST: six of the twelve posts then live
carried `Submitted and indexed` and six did not. Today's two posts were **not inspected**: the
app's `POST /api/searchconsole/<blogId>/inspect` answered `blog_not_found` on the instance
serving this session (its SQLite has no `blogs` row), and the Search Console UI inspects one
URL at a time. Their verdicts are `not recorded`, not guessed.

Both sitemaps read Success on 17 Dec: `sitemap.xml` 14 discovered pages, `sitemap-pages.xml`
5. Google has read the list; discovery is not indexing. No post published since 14 December
has been indexed, and the last new crawl of an AI Pulse post was 15 December.

### Impressions

Search Console performance, read 22:13 IST. The report's chart covers 11-15 Dec 2026 and its
last update was 4 hours before the read; a custom 11-17 Dec range was set in the date dialog
and the page did not re-render, so the totals are for the range Google holds data for, which
is every day it has reported. **3 impressions, 0 clicks, average position 58.7**, unchanged
from yesterday. Per page over the seven days: California shutoff 2, Nipah 1. The ten posts
published from 14 December onwards have never appeared in a Search result.

### Reader-days

The rollup read **47 views, 6 readers, 1 bot hit, 0 desk hits** at 22:12 IST, across both
blogs: 46 views on AI Pulse posts, 1 on `setveguides.blogspot.com`.

**None of that is an audience.** The platform's change log for 17 December records that the
beacon only started pointing at this app at 19:00 IST today, that earlier events came from a
page whose beacon went to the blog's own host and never arrived, and that the country on every
event is where the cloud browser runs rather than where a reader would be. The clean count
starts at **2026-12-17T15:30Z**. So:

- reader-days for AI Pulse today: **0**, `measured zero` inside the clean window;
- reader-days reported for 15 and 16 December (2 and 2): **void**, `not instrumented` - they
  were instrumentation calls, not page loads;
- the 5 reader-days this file carried for the week before today: withdrawn, with this entry as
  the record of why.

The `?desk=1` change from yesterday is live (`deskHits` is reported and read 0) but no desk
check used the flag, so desk page loads would still count as views. Section 6b of
`docs/desk/editor-standards.md` and the new section 12 are what close that.

### Recorded separately: Blogger's own view counter

Not an audience number. Week view read 22:16 IST: 17 Dec **55**, 16 Dec **176**, 15 Dec 43,
14 Dec 48, 13 Dec 69, 12 Dec 70, 11 Dec 0 - week **461**. 16 December moved from 136 to 176
between yesterday's read and today's while 12-15 December did not move at all: Blogger
attributes views late, so a day's number is not final on the day it happens.

Per post, all-time: Claude Agents 48, DeepSeek 35, Four-Rung 27, Britain's 26, California 25,
Two AI Moves 19, LangChain's 42% Cut 15, Gemini on by Default (new today) 12, Nipah 9,
Forge-cyber-1 9. Pages: AI hub 41, All posts 36, Contact 6, About 5. Several titles changed
since yesterday (the Patcher post, the Cheapest Model post, Two AI Moves) and are recorded as
they read today.

### Capture log

| Read | How | At (IST) |
| --- | --- | --- |
| Blog feed, sitemap, pages sitemap | `curl` on the live blog | 22:12 |
| Reader counter, publish ledger, blog list, SC property row | `/api/stats/readers`, `/api/publish-log?format=report`, `/api/me`, `/api/blogs`, `/api/searchconsole/<id>` in the signed-in app | 22:12 |
| Search Console performance, QUERIES and PAGES | UI | 22:13 |
| Search Console Page indexing | UI (its last update 14 Dec) | 22:15 |
| Search Console Sitemaps | UI | 22:15 |
| Blogger per-day and per-post views | UI, Stats > week | 22:16 |
| Per-URL URL Inspection | attempted through the app's inspect route; answered `blog_not_found` | 22:16 |

## 2026-12-16 (Wednesday) - captured 22:39-22:49 IST

### The four numbers

| Number | Value | Source | Final or provisional |
| --- | --- | --- | --- |
| Posts published | **2** today; **8 of 8 due** for the week (13-19 Dec, two AI posts a day) | live blog feed, counted 22:39 IST | final |
| Share of URLs indexed | **6 of 12 = 50%** | URL Inspection per URL, 22:47-22:48 IST | final for that moment; Google's verdict can change without notice |
| Impressions | **3** over 10-16 Dec 2026, clicks 0, average position 58.7 | Search Console performance | provisional: Google's data ends 15 Dec and its last update was 3.5 h before the read |
| Reader-days | **3** (15 Dec: 2, 16 Dec: 1), from 35 views | beacon rollup, 22:40 IST | final for what the beacon saw; coverage is incomplete, see below |

### Posts published

From the feed at 22:39 IST, converted from the feed's Pacific timestamps to IST:

| Slot (IST) | Post | Lane | SEO at publish | Google's verdict at publish |
| --- | --- | --- | --- | --- |
| 10:12 | [Gemini Decision 2: Cheap per Token, Expensive per Decision](https://blogsmithai.blogspot.com/2026/12/gemini-decision-2-cheap-per-token.html) | AI | 93 | URL is unknown to Google |
| 20:08 | [DeepSeek Trains on Huawei Silicon and Writes Its Own Kernels](https://blogsmithai.blogspot.com/2026/12/deepseek-trains-on-huawei-silicon-and.html) | AI | 79 | URL is unknown to Google |

Eight AI posts are due by the end of 16 December and eight are live. On schedule. The Nipah
story (13 Dec) is filed Health and fills no slot.

One publish today was not content: a payload titled "Test lane audit payload" went live at
21:11 IST with an SEO score of 57 and was removed (its URL now answers 302; it is in neither
the sitemap nor the feed). It is not counted as a post, and it is recorded because a test
payload reached the production blog.

### Share of URLs indexed: 6 of 12

Search Console URL Inspection, one call per published post URL, 22:47-22:48 IST. Verdicts
copied verbatim:

| Post | Verdict | Google's last crawl |
| --- | --- | --- |
| California Orders an AI Emergency Shutoff | Submitted and indexed | 13 Dec 2026 21:19 IST |
| Claude Agents Now Run Inside AWS | Submitted and indexed | 13 Dec 2026 08:53 IST |
| Two AI moves that matter this week | Submitted and indexed | 13 Dec 2026 08:56 IST |
| GPT-6.3 Astra | Submitted and indexed | 13 Dec 2026 21:04 IST |
| Nipah in Telangana | Submitted and indexed | 13 Dec 2026 21:27 IST |
| OpenAI's Four-Rung Price Ladder | Submitted and indexed | 15 Dec 2026 08:48 IST |
| The Cheapest Model Is the One You Do Not Call | Discovered - currently not indexed | none |
| A 70.1% Vulnerability Patcher | Redirect error | 14 Dec 2026 20:11 IST |
| OpenAI's Skydive | URL is unknown to Google | none |
| Britain's AI Plan Buys In | Discovered - currently not indexed | none |
| Gemini Decision 2 | URL is unknown to Google | none |
| DeepSeek Trains on Huawei Silicon | Discovered - currently not indexed | none |

What the pattern says: everything Google indexed was crawled on 13 December or, in one case,
15 December. The six posts published from 14 December onwards are either discovered and
waiting, or unknown to Google. The "Redirect error" on the 70.1% Patcher post is Google's
own verdict, copied here as it stands; a direct request for that URL returned HTTP 200 at
capture, so the cause is unresolved and is not guessed at here.

The Search Console Page indexing report, read at 22:42 IST, said "Processing data, please
check again in a day or so" for both panels. That is not a zero and is not used as one; the
per-URL calls above are the source for this number. Both sitemaps read Success on 16 Dec,
with 12 and 5 discovered pages - discovery is not indexing.

### Impressions: 3 over 10-16 Dec

Search Console performance, range set to 10-16 Dec 2026, read 22:42 IST.

| Day | Impressions | Clicks |
| --- | --- | --- |
| 16 Dec | 0 | 0 |
| 15 Dec | 1 | 0 |
| 14 Dec | 2 | 0 |
| 13 Dec | 0 | 0 |
| 12 Dec | 0 | 0 |
| 11 Dec | 0 | 0 |
| 10 Dec | 0 | 0 |

- Pages: California shutoff post 2 impressions, Nipah post 1. The other ten posts have never
  appeared in a Search result.
- Queries: one - "california emergency procurement cybersecurity software ai", 2
  impressions, 0 clicks.
- Provisional, not final: Google's last update was 3.5 hours before the read and its data
  ends on 15 December, so 15 and 16 December are still filling in.

### Reader-days: 3

Beacon rollup (`GET /api/stats/readers`), read 22:40 IST: **35 views, 3 readers, 0 bot
hits** since the beacon shipped. By day: 15 Dec 2 readers / 5 views; 16 Dec 1 reader / 30
views. Referrers: direct 25, bing 10. Countries: US 35. Devices: desktop 34, mobile 1.

Per post, from the same rollup: DeepSeek 25 views / 1 reader; Britain's AI Plan 3 / 2;
Four-Rung 3 / 2; California 2 / 1; GPT-6.3 1 / 1; Skydive 1 / 1. The other six posts have no
row at all, which for a beacon counter means "no views recorded", not zero readers.

**Beacon coverage, checked on the live pages at 22:49 IST:** 10 of the 12 post pages carry
the beacon (`api/measure` in the page source). The Skydive post and the California shutoff
post do not, yet both have counter rows - so at least two of the counted views did not come
from a beacon on the page they are filed under. Until that is explained, treat the per-post
split as approximate and the totals as what the endpoint received.

**The 30 views on 16 December are not an audience.** One browser produced 25 of them on the
DeepSeek post between 21:30 and 22:35 IST, the hour after it published, which is when the
desk checks its own post. All 35 views are US desktop while the desk runs from India. The
honest reading of reader-days today is 1, and that one is probably us. The change log entry
for today (`docs/desk/plan-ai.md` section 7) is the fix for it.

### Recorded separately: Blogger's own view counter

Not an audience number - it counts bots and it counts every URL on the blog. Kept because it
is the only per-day series that goes back to launch.

| Day | Pageviews |
| --- | --- |
| 16 Dec | 136 |
| 15 Dec | 43 |
| 14 Dec | 48 |
| 13 Dec | 69 |
| 12 Dec | 70 |
| 11 Dec | 0 |
| 10 Dec | 0 |
| Week | 366 |

Per post, all-time as of the read: Claude Agents 45, DeepSeek 26, Four-Rung 24, California
22, Britain's 17, Two AI moves 17, Cheapest Model 12, Nipah 7, GPT-6.3 7, Patcher 6,
Skydive 4, Gemini Decision 2 2. Pages: All posts 36, AI hub 34, Contact 4, About 2. The hub
pages are 70 of today's 136 views, which is what an internal-linking pass looks like: the
hubs are walked, the posts are not. Blogger's weekly total is 101 more than the sum of its
own per-post and per-page rows (265), because it also counts archive, search and feed URLs;
the two are not reconciled here and never added together.

### Capture log

| Read | How | At (IST) |
| --- | --- | --- |
| Blog feed, both sitemaps | `curl` on the live blog | 22:39 |
| Publish ledger | `/api/publish-log?format=report` in the signed-in app | 22:40 |
| Reader counter | `/api/stats/readers` in the signed-in app | 22:40 |
| Search Console performance | UI, range 10-16 Dec, QUERIES / PAGES / DAYS tabs | 22:42 |
| Search Console Page indexing | UI | 22:42 |
| Search Console Sitemaps | UI | 22:43 |
| Blogger per-post views | UI, posts list | 22:44 |
| Blogger per-day views | UI, Stats > week | 22:45 |
| URL Inspection, 12 post URLs | Search Console API through the app's inspect route, one call per URL | 22:47-22:48 |
| Beacon presence, 12 post pages | `curl` + search for `api/measure` in the page source | 22:49 |

### What moved from the first draft of this file

The first version, written 22:45 IST before main sent the canonical shape, had the four
numbers but took "share of URLs indexed" from the Search Console Page indexing report, which
has no data yet, so the number was missing. It is now 6 of 12 from per-URL URL Inspection,
and the per-URL verdicts are in the file. Reader-days now carries the beacon-coverage check
per post. Blogger's counter has moved out of the body of the evidence into its own section
labelled not an audience number. Nothing else changed: the posts, impressions, reader totals
and the capture log are the same figures as the first draft.
