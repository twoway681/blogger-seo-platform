# Scoreboard: AI Pulse

Blog: https://blogsmithai.blogspot.com (Blogger id `5027043118126177881`). Owner of this
file: desk analyst (branch `desk/analyst`).

One entry a day, newest first. The four numbers in the first table are the ones the two
desks are compared on every Saturday: **posts published, share of URLs indexed,
impressions, reader-days**. Everything under them is the evidence for those four and the
per-post detail the comparison will need.

Every figure carries its source and its status. A figure this run could not read says
`not recorded` and why; nothing here is estimated to fill a hole. The statuses are the
ones `docs/performance-report.md` defines and they mean the same thing here:

| Status | Meaning |
| --- | --- |
| `measured` | the source returned this value for a period it already covers |
| `measured zero` | the source covers the period and returned 0 |
| `partial (fresh)` | provisional: the source is still filling in that period |
| `no data yet` | the period is not inside the source's reporting window |
| `not instrumented` | no source exists for this metric |
| `no source` | a source should hold this and this run could not reach it |
| `manual read` | read from a screen by an agent, with the time recorded |

Sources, in the order they are read each evening:

1. **Blogger Stats** - the blog's own pageview counter, per day and per post. UI only; read
   signed in at `blogger.com/blog/stats/week/<blogId>`. Not bot-filtered.
2. **Google Search Console** - impressions, clicks, position, per page and per query, plus
   sitemap discovery and index state. Read in the UI; the app's Search Console routes need
   a session this desk does not have.
3. **The first-party reader counter** - `GET /api/stats/readers` on
   https://blogsmith-app.vercel.app, signed in. Beacon only: no JavaScript, no count.
4. **The live blog** - `sitemap.xml`, `sitemap-pages.xml`, the posts feed: what exists and
   when it went up. No credentials.
5. **The publish ledger** - `GET /api/publish-log?format=report&blogId=...`: publish time,
   SEO score at publish, and Google's index verdict at publish.

---

## 2026-12-16 (Wednesday) - captured 22:40-23:10 IST

### The four numbers

| Number | Today | Week to date | Source | Status |
| --- | --- | --- | --- | --- |
| Posts published (AI lane) | 2 | 8 of 8 due | live blog feed + publish ledger | `measured` |
| Share of URLs indexed | see below | see below | Search Console | `no data yet` |
| Impressions (Google Search) | 0 | 3 | Search Console, 10-16 Dec | `partial (fresh)` |
| Reader-days (first-party) | 1 | 3 | `/api/stats/readers` | `measured`, and see the caveat |

Impressions are `partial (fresh)` because Search Console's own last update was 3.5 hours
before the read and its data ends on 15 December: 14 Dec has 2 impressions, 15 Dec has 1,
16 Dec shows 0 and is not yet reported. Clicks: 0, `measured`. Average position 58.7 over
the 7 days, which is a position for 3 impressions, not a trend.

**Share of URLs indexed is not recorded tonight.** The Search Console Page indexing report
says "Processing data, please check again in a day or so" for both the indexed and the
not-indexed panels, so it holds no count. The per-URL route is URL Inspection, which is
read one URL at a time; tonight's run is recorded under Index state below. The number to
carry into Saturday is therefore unknown as of today, not zero.

### Posts published today

| Slot (IST) | Post | Lane | SEO at publish | Google's index verdict at publish |
| --- | --- | --- | --- | --- |
| 10:12 | [Gemini Decision 2: Cheap per Token, Expensive per Decision](https://blogsmithai.blogspot.com/2026/12/gemini-decision-2-cheap-per-token.html) | AI | 93 | URL is unknown to Google |
| 20:08 | [DeepSeek Trains on Huawei Silicon and Writes Its Own Kernels](https://blogsmithai.blogspot.com/2026/12/deepseek-trains-on-huawei-silicon-and.html) | AI | 79 | URL is unknown to Google |

Plan to date: 13-19 December, two AI posts a day, so 8 are due by the end of 16 December
and 8 are live. On schedule. The Nipah story (13 Dec) is Health and fills no slot.

One publish today was not content: a payload titled "Test lane audit payload" went live at
21:11 IST with an SEO score of 57 and was removed afterwards (its URL answers 302, and it
is not in the sitemap or the feed). It is not counted as a post. It is recorded here
because a test payload reached the production blog.

### What Google showed (Search Console, 10-16 Dec 2026)

| Day | Impressions | Clicks |
| --- | --- | --- |
| 16 Dec | 0 | 0 |
| 15 Dec | 1 | 0 |
| 14 Dec | 2 | 0 |
| 13 Dec | 0 | 0 |
| 12 Dec | 0 | 0 |
| 11 Dec | 0 | 0 |
| 10 Dec | 0 | 0 |

- Pages with any impression, all 7 days: the California shutoff post, 2 impressions; the
  Nipah post, 1 impression. Ten of the twelve posts have never appeared in a Search result.
- Queries: one, "california emergency procurement cybersecurity software ai", 2
  impressions, 0 clicks.
- Sitemaps: `sitemap.xml` submitted and last read 16 Dec, status Success, 12 discovered
  pages; `sitemap-pages.xml` Success, 5 discovered pages. So Google has read the list and
  has chosen to serve almost none of it.
- Source and status: read in the Search Console UI at 22:42 IST with the range set to
  10-16 Dec 2026. `partial (fresh)` - 15 and 16 December are inside Google's lag.

### Who read it

Blogger's own counter (not bot-filtered), week view read at 22:45 IST:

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

The first-party counter (`/api/stats/readers`, read 22:40 IST): **35 views, 3 readers, 0
bot hits** since the beacon shipped. By day: 15 Dec 2 readers / 5 views; 16 Dec 1 reader /
30 views. By post: DeepSeek 25 views / 1 reader; Britain's AI Plan 3 / 2; Four-Rung 3 / 2;
California 2 / 1; GPT-6.3 1 / 1; Skydive 1 / 1. Referrers: direct 25, bing 10. Countries:
US 35. Devices: desktop 34, mobile 1.

**The reader number is not yet a reader number.** One browser produced 30 of the 35 views
today, 25 of them on the DeepSeek post between 16:00 and 17:05 UTC - inside the hour after
it published, which is when the desk checks its own post. All 35 views are US desktop
while the desk runs from India, so the US/desktop skew is the cloud browser, not an
audience. Read the honest way: no post has a verified outside reader yet, and the
Saturday "reader-days" figure for today is 1 reader who is probably us.

Blogger and the counter do not reconcile and are never added together: Blogger's 366 for
the week is 101 more than the sum of its own per-post and per-page figures below (265),
because Blogger also counts archive, search and feed URLs and counts bots.

### Per-post detail

Blogger per-post figures are all-time as of the read (the posts list links every row to
`statspost/all_time/...`). Counter figures are since the beacon shipped. SC impressions
are the 10-16 Dec window.

| Post | Published (IST) | Blogger views | Counter views / readers | SC impressions | Index state |
| --- | --- | --- | --- | --- | --- |
| California Orders an AI Emergency Shutoff | 12 Dec 20:40 | 22 | 2 / 1 | 2 | see Index state |
| Claude Agents Now Run Inside AWS | 12 Dec 20:43 | 45 | - | 0 | see Index state |
| Two AI moves that matter this week | 12 Dec 21:10 | 17 | - | 0 | see Index state |
| GPT-6.3 Astra | 13 Dec 10:11 | 7 | 1 / 1 | 0 | see Index state |
| Nipah in Telangana (Health) | 13 Dec 14:22 | 7 | - | 1 | see Index state |
| The Cheapest Model Is the One You Do Not Call | 13 Dec 20:07 | 12 | - | 0 | see Index state |
| A 70.1% Vulnerability Patcher | 14 Dec 10:12 | 6 | - | 0 | see Index state |
| OpenAI's Four-Rung Price Ladder | 14 Dec 20:07 | 24 | 3 / 2 | 0 | see Index state |
| OpenAI's Skydive | 15 Dec 10:12 | 4 | 1 / 1 | 0 | see Index state |
| Britain's AI Plan Buys In | 15 Dec 20:07 | 17 | 3 / 2 | 0 | see Index state |
| Gemini Decision 2 | 16 Dec 10:12 | 2 | - | 0 | see Index state |
| DeepSeek Trains on Huawei Silicon | 16 Dec 20:08 | 26 | 25 / 1 | 0 | see Index state |

Pages: All posts 36, AI hub 34, Contact 4, About 2 (Blogger, all-time). The hub pages carry
70 of today's 136 views, which is what an internal-linking pass looks like from the
outside: the hubs are being walked, the posts are not.

### Index state

Recorded here from the two sources that answer it, with what each can say:

- **Search Console Page indexing report**: "Processing data, please check again in a day or
  so". No count. `no data yet`.
- **Search Console Sitemaps**: both sitemaps Success, 12 + 5 discovered pages, last read 16
  Dec. Discovery is not indexing. `measured`.
- **Publish ledger** (Google's verdict at the moment each post went live): the four posts
  from 15-16 December carry `URL is unknown to Google`; the eight older rows carry no
  inspection at all. The ledger summary counts 6 rows with a known index status and
  `submittedAndIndexed: 0`, `notIndexed: 6`. `manual read`, at publish time, stale by
  design.

### Capture log

| Read | How | At (IST) | Status |
| --- | --- | --- | --- |
| Blog feed, both sitemaps | `curl` on the live blog | 22:39 | `measured` |
| Publish ledger | `/api/publish-log?format=report` in the signed-in app | 22:40 | `measured` |
| Reader counter | `/api/stats/readers` in the signed-in app | 22:40 | `measured` |
| Search Console performance | UI, range set to 10-16 Dec, QUERIES / PAGES / DAYS tabs | 22:42 | `partial (fresh)` |
| Search Console Page indexing | UI | 22:42 | `no data yet` |
| Search Console Sitemaps | UI | 22:43 | `measured` |
| Blogger per-post views | UI, posts list | 22:44 | `manual read` |
| Blogger per-day views | UI, Stats > week | 22:45 | `manual read` |

Nothing in this file was estimated. Where a source was silent the row says so.
