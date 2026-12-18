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
