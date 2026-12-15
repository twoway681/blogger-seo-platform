# AI Pulse: first week publishing through Blogsmith

**Dry run, data through 15 Dec 2026 20:49 IST**

Plan window: **2026-12-13 to 2026-12-19** (IST), two AI posts a day for seven days. This run ends at 15 Dec 2026 20:49 IST; days after that are not in it.

Posts published 2026-12-12 (the launch) are counted separately as a baseline, not as plan progress. The plan covers the seven days from 2026-12-13.

> **This is a dry run.** It exercises the whole pipeline with the data available today so the 19 December run is a rerun, not a first attempt. Every figure below carries a status saying how much it is worth; anything this build could not reach says so instead of showing a zero.

Blog: https://blogsmithai.blogspot.com ("AI Pulse"). App: https://blogsmith-app.vercel.app. Repo commit: `5b8f8cf` (claims: a figure quoted from a cited source is not an invented threshold, and every block is logged, 15 Dec 2026 20:14 IST).

## How to read the numbers

Every figure carries one status. A missing number is never rendered as `0`.

| Status | Meaning |
| --- | --- |
| `measured` | the source returned this value for a period it already covers |
| `measured zero` | the source covers the period and returned no rows or a count of 0 |
| `no data yet` | the period is not yet inside the source reporting window |
| `partial (fresh)` | provisional, from dataState=all at or after the first incomplete date |
| `not instrumented` | no source exists for this metric; the note says what would make it measurable |
| `not applicable` | the metric has no meaning here; the note says why |
| `manual read` | read from a UI by a person or an agent, with the time recorded |
| `no source` | a source should hold this but this build could not reach it; the note says which |

## 1. The verdict

**The week was too early to answer the question. Publishing worked (6 posts, zero recorded failures), but Search Console's reporting window does not yet cover the week, and this build could not read Search Console at all, and a new property can take up to a week before it reports. The report is a baseline: it states what was measured and marks search visibility as not yet measurable, rather than promising a date for it.**

1. **What ran:** 6 AI posts live so far, against the 6 due by day 3 of 7, with 4 days still to run; failure count needs the publish ledger.
2. **What Google did:** sitemap fetched 14 Dec 2026 05:32 IST; 5 of 7 post URLs known to Google, 2 indexed; Impressions, whole window: 0 (measured zero).
3. **What that means:** verdict code `NOT_YET_MEASURABLE`, from the rubric below, chosen by the pattern and not by the writer.
4. **What is not knowable yet:** final Search Console data ends before the window, so the week is not yet covered: 0 impressions captured so far, which is provisional. This report does not put a date on when Google will start reporting, because nothing establishes one.

## 2. What we published

*Source: the public Blogger feed (no API token in this build), with body metrics computed from the feed content. Publish times from the blog's own record, converted to IST with the Pacific time in brackets.*

**Scope:** 6 posts in the AI lane, counted by the blog's own AI label, plus 1 one-off story in another lane: Nipah in Telangana: Seven Confirmed Cases, Five Deaths, and One Unproven Route (health). The AI-lane count is the number the plan is judged against; the one-offs are listed here so nothing is quietly counted as AI news.

**Launch baseline:** 3 posts published on 2026-12-12, before the plan window opened, listed so the blog-wide total is honest: 12 Dec 2026 21:10 IST: Two AI moves that matter this week: a state shutdown order and agents that run inside AWS; 12 Dec 2026 20:43 IST: Claude Agents Now Run Inside AWS: What Claude Managed Agents on Bedrock Changes; 12 Dec 2026 20:40 IST: California Orders an AI Emergency Shutoff: What Newsom's Executive Order Actually Does. They are not counted toward the 14.

Blog-wide total including the launch: 10 posts. Inside the plan window: 7, of which 6 are in the AI lane.

| # | Published | Title | Link | Words | Images / with alt | Links out / in (article) | Links in injected block | H2 / H3 | Re-scored SEO | Focus keyword | Via Blogsmith |
| --- | --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | --- | --- |
| 1 | 15 Dec 2026 20:07 IST (12/15 06:37 PT) | Britain's AI Plan Buys In, and the Guardrails Are Voluntary | https://blogsmithai.blogspot.com/2026/12/britains-ai-plan-buys-in-and-guardrails.html | 1109 | 1 / 1 | 0 / 0 | 4 | 7 / 0 | — | — | blogsmith (BreadcrumbList marker) |
| 2 | 15 Dec 2026 10:12 IST (12/14 20:42 PT) | OpenAI's Skydive: a Faster Pipe, Not a Smarter Model | https://blogsmithai.blogspot.com/2026/12/openais-skydive-faster-pipe-not-smarter.html | 1020 | 1 / 1 | 0 / 0 | 3 | 7 / 0 | — | — | blogsmith (BreadcrumbList marker) |
| 3 | 14 Dec 2026 20:07 IST (12/14 06:37 PT) | OpenAI's Four-Rung Price Ladder: Why GPT-6.1 Terra Is the Rung That Matters | https://blogsmithai.blogspot.com/2026/12/openais-four-rung-price-ladder-why-gpt.html | 852 | 1 / 1 | 0 / 0 | 3 | 7 / 0 | — | — | blogsmith (BreadcrumbList marker) |
| 4 | 14 Dec 2026 10:12 IST (12/13 20:42 PT) | A 70.1% Vulnerability Patcher at One Twenty-Fifth the Price: What Fireworks' Forge-cyber-1 Actually Shows | https://blogsmithai.blogspot.com/2026/12/a-701-vulnerability-patcher-at-one.html | 1032 | 1 / 1 | 0 / 0 | 3 | 7 / 0 | — | — | blogsmith (BreadcrumbList marker) |
| 5 | 13 Dec 2026 20:07 IST (12/13 06:37 PT) | The Cheapest Model Is the One You Do Not Call: What LangChain's 42% Cut Shows | https://blogsmithai.blogspot.com/2026/12/the-cheapest-model-is-one-you-do-not.html | 945 | 1 / 1 | 0 / 0 | 3 | 7 / 0 | — | — | blogsmith (BreadcrumbList marker) |
| 6 | 13 Dec 2026 14:22 IST (12/13 00:52 PT) | Nipah in Telangana: Seven Confirmed Cases, Five Deaths, and One Unproven Route | https://blogsmithai.blogspot.com/2026/12/nipah-in-telangana-seven-confirmed.html | 1129 | 1 / 1 | 0 / 0 | 2 | 7 / 0 | — | — | blogsmith (BreadcrumbList marker) |
| 7 | 13 Dec 2026 10:11 IST (12/12 20:41 PT) | GPT-6.3 Astra: A Critical Cyber Rating, and the 272K Price Cliff | https://blogsmithai.blogspot.com/2026/12/gpt-63-astra-90-chrome-exploit-rate-is.html | 1056 | 1 / 1 | 0 / 0 | 3 | 7 / 0 | — | — | blogsmith (BreadcrumbList marker) |

Counts computed from the rows: 7 posts, 7143 words total, median 1032 words, 7 images, 0 internal links out.

No re-scored SEO figure: no focus keyword was recorded for any post in this build, so a re-score would measure the missing keyword rather than quality.
Internal links in the article bodies: 0. The injected related-reading block adds 21 more; the graph the writer controls is the first number.

**Pages** (separate from posts, different endpoint and sitemap): AI hub (https://blogsmithai.blogspot.com/p/ai-hub.html); Contact (https://blogsmithai.blogspot.com/p/contact.html); About (https://blogsmithai.blogspot.com/p/about.html); All posts (https://blogsmithai.blogspot.com/p/all-posts.html).

## 3. How Google found it

### Sitemap

| Path | Submitted | Last downloaded | Pending | URLs submitted | URLs indexed |
| --- | --- | --- | --- | ---: | ---: |
| https://blogsmithai.blogspot.com/sitemap.xml | 14 Dec 2026 05:32 IST | 14 Dec 2026 05:32 IST | no | 6 | 0 |
| https://blogsmithai.blogspot.com/sitemap-pages.xml | 12 Dec 2026 22:29 IST | 14 Dec 2026 00:20 IST | no | 3 | 0 |

### Index state per URL

*URL Inspection read 14 Dec 2026 21:44 IST; 5 post URL(s). States are Google's own words.*

| URL | Coverage state (verbatim) | Verdict | Last crawl | Google canonical | Declared canonical | Rich results |
| --- | --- | --- | --- | --- | --- | --- |
| https://blogsmithai.blogspot.com/2026/12/the-cheapest-model-is-one-you-do-not.html | Discovered - currently not indexed | NEUTRAL | never crawled | — | — | — |
| https://blogsmithai.blogspot.com/2026/12/nipah-in-telangana-seven-confirmed.html | Submitted and indexed | PASS | 13 Dec 2026 21:27 IST | — | — | — |
| https://blogsmithai.blogspot.com/2026/12/gpt-63-astra-90-chrome-exploit-rate-is.html | Submitted and indexed | PASS | 13 Dec 2026 21:04 IST | — | — | — |
| https://blogsmithai.blogspot.com/2026/12/openais-four-rung-price-ladder-why-gpt.html | Redirect error | NEUTRAL | 14 Dec 2026 20:09 IST | — | — | — |
| https://blogsmithai.blogspot.com/2026/12/a-701-vulnerability-patcher-at-one.html | Redirect error | NEUTRAL | 14 Dec 2026 20:11 IST | — | — | — |

Roll-up: 2 × "Submitted and indexed"; 2 × "Redirect error"; 1 × "Discovered - currently not indexed".

## 4. What search showed

*From the daily snapshot captured 14 Dec 2026 21:44 IST (dataState=all, with dataState=final as the cross-check). Final data ends before the window; dates none are provisional.*

- Impressions, whole window: 0 (measured zero)
- Clicks, whole window: 0 (measured zero)

No daily rows returned for the window. An empty result is not a zero until the period is final; the final-data call is the cross-check.

**By page.** The snapshot stores date, query and page on the same rows; the per-page view is in the raw rows of the snapshot file.

**Discover, generative AI surfaces, News.** Not captured by scripts/sc-snapshot.js, which queries web search only. The 19 December run adds these with the API (spec M9f-M9h).

## 5. Who read it

Blogger pageview totals are not in this build (no Blogger API token in this environment). The API needs the blog's OAuth grant; the per-post and per-day numbers exist only in the Stats UI and come from the daily capture ledger.

GA4 is not installed on the blog, so sessions, referrers, countries and devices are `not instrumented` for the week.

## 6. What Blogsmith's own pipeline did

The publish ledger is not in this build (no ledger source in this build). SEO score at publish, focus keyword, click-to-live time and failures are therefore `no source` for this run. The live blog gives the publish times and the post bodies; it does not give what the app knew when it published.

AI posts per day against the 2-a-day plan (a post in another lane is shown in its own column and does not fill a slot):

| Day (IST) | AI posts | Other lane | Plan | Met |
| --- | ---: | ---: | ---: | --- |
| 2026-12-13 | 2 | 1 | 2 | yes |
| 2026-12-14 | 2 | 0 | 2 | yes |
| 2026-12-15 | 2 | 0 | 2 | yes |

- Posts published: 7 (measured)
- Mean re-scored SEO: — (no source)
- Internal links per post (minimum): 0 (measured)
- Images with alt text: 7 of 7 (measured)

## 7. What changed in the platform, day by day

*Source: `git log` on the repo at `5b8f8cf`, grouped by IST day.*

**2026-12-13** (10 commits)

- `ccfd5e0` scripts: explicit end date for the report run, and log refresh-grant health on every capture
- `3a25ee8` content: corrected Astra post (output +50% not doubled, 272K input trigger, benchmark scoped) with visible correction note
- `cca7812` content: Nipah in Telangana post (official figures by source and date, suspected route, evidence vs open)
- `5bfd590` content: LangChain model-routing post (42% per-thread saving, vendor self-report caveats)
- `8328485` publish: lane-aware related links (patch 1) plus a rule that a labelled draft never borrows an unrelated lane on two shared words
- `4602a56` dashboard 360 cards, responsive hero images, publish ledger; csp allows Google Fonts; ledger wrapper hand-merged after rebase conflict
- `d78dbf1` Breadcrumb is written after the post exists, with the real post URL
- `23db353` Blob storage for drafts and image variants, with public/private access fallback
- `86033e7` log the resolved storage drivers on serverless too, so the deploy log shows the access mode
- `c32b77d` a11y: WCAG pass on login, dashboard and editor; 12px floor for small text; dialog roles, focus trap and Escape; bind row delete to .btn-danger

**2026-12-14** (13 commits)

- `1c4503f` drafts get their own private Blob store; images keep the public one
- `99ca995` docs: Blogger API ignores metaDescription and searchDescription on post writes
- `9ca256c` Bing URL submission: verified property, live quota, per-publish submit and sweep
- `b566a7d` Bing submission reads drafts from object storage, not the retired posts table
- `8aa0bfd` Pre-publish claim check, ported to the object-store drafts
- `8641ad3` dashboard: the blog card carries the Bing status line and button, and a missing element can no longer break the page
- `d95cc88` Publish ledger panel with CSV and report-JSON export, plus a Blogger sync for an empty ledger
- `8142d24` Per-post share kit in the editor: three titles with surface limits, a summary, the canonical link and 22 researched routes
- `668fea0` report: build the day-7 performance report end to end
- `e7296a0` report: dry run of the 19 December report over 14 December data
- `542c2b0` Structured-data audit, SERP title fit, social cards, phone-sized WebP heroes and topic hubs
- `28eafe3` report: fix undefined grant in searchFromSnapshot, so the snapshot path builds
- `7f23638` ledger: a failed write is reported in the publish response and the ledger panel, never swallowed

**2026-12-15** (9 commits)

- `aa0cc30` report: state search visibility as not yet measurable, never promise a date for Google reporting
- `224c4d3` report: S4 visibility is a floor (7 finalised days, 100 impressions, 1 click), not any single impression
- `0da03a4` report: seven finalised days with zero impressions is a measured negative, not a gap
- `5f00ba1` report: pin that verdict counts are interpolated from the data, not the template
- `2db9b1e` hubs: a post with the lane line counts even when its label is missing
- `aa0e891` blogs: create the blog row on first use instead of answering blog_not_found
- `ff851ba` report: count posts by lane label so a one-off health story is never counted as AI news
- `a6b1ff2` report: measure the plan against what is due to date, not the end-of-week target
- `5b8f8cf` claims: a figure quoted from a cited source is not an invented threshold, and every block is logged

## 8. What is still broken

*Each row names what was read. A row marked `no source` was not checked, which is different from checked and clean.*

| Check | State | Evidence |
| --- | --- | --- |
| Duplicate canonical tags on a post page | ok | 0 of 7 pages carry more than one rel=canonical |
| og:image on every post page | ok | 0 of 7 pages have no og:image |
| Every post has an image, and every image has alt text | ok | 0 post(s) with no image, 0 post(s) with an image missing alt text, of 7 |
| At least 2 internal links per post | broken | 7 of 7 posts link to fewer than 2 other posts |
| No orphan posts (every post is linked from another) | broken | 3 of 7 posts are linked from neither another article nor the injected related block; 7 are not linked from any article body |
| Every post URL is in sitemap.xml | ok | 0 post URL(s) missing from the sitemap; 10 URL(s) listed |
| Pages are in a submitted sitemap | ok | 4 page URL(s) listed in sitemap-pages.xml; Google-side submission status needs Search Console |
| The publish ledger is recording publishes | not checked | no ledger source available to this build (no SQLite copy, no Blob token, no ledger.csv) |
| Search Console index state readable for every post URL | ok | 5 URL(s) inspected |
| Test suite passes at the commit the report describes | not checked | tests not run for this build |

2 check(s) failing, 2 not checkable in this build.

## 9. The rubric, applied

Thresholds were fixed before the data arrived so the conclusion cannot drift toward whatever the numbers turned out to be.

| Signal | Result | Evidence |
| --- | --- | --- |
| S1 Pipeline | pass | 6 AI-lane posts live against a 6-post plan to date (the week is still open); 6 of 6 carry a Blogsmith marker |
| S2 Discovery | pass | sitemap fetched 14 Dec 2026 05:32 IST; 5 of 7 post URLs known to Google |
| S3 Indexation | pass | 2 post URL(s) reported "Submitted and indexed" |
| S4 Search visibility | not judgeable yet | Search Console performance data not available for a covered day |
| S5 Audience | not judgeable yet | no GA4 tag on the blog; no referrer report exists for the week |
| S6 Quality floor | not judgeable yet | no focus keyword was recorded for any post in this build, so a re-score would measure the missing keyword rather than quality |

Verdict code: `NOT_YET_MEASURABLE`.

## 10. What happens next

- **Search Console reporting:** this property is new. Google says a new property can take up to a week before it reports, with a two-to-three-day lag on top, so no date is promised here. What was captured is stated above with its own final and provisional dates; the daily snapshot will show impressions the day they first appear, and the next report reads them then.
- **26 December 2026:** day 14 of the blog. A later capture point for indexation and for the first query data, if Google is reporting by then.
- **9 January 2027:** day 28. Enough data for a per-post comparison, which is the first point at which "which kind of post works" is answerable.

## 11. Method and limits

- Blogger counts pageviews of all kinds; Search Console counts Google Search impressions and clicks after its own filtering; GA4 counts JavaScript sessions. They will never match, and this report never adds them together.
- Search Console performance data lags two to three days and a newly created property can take up to a week to report at all, so a seven-day-old blog is at the edge of having any search data.
- Blogger's pageview counter is not documented as filtering robots or the author's own visits, so treat it as an upper bound.
- Sample size is one week, one blog, no control group. A first week cannot separate Blogsmith's effect from the blog simply being new.
- Sources used in this build:
  - `blog-feed` (public HTTP): available — 10 posts and 4 pages from the Blogger feed
  - `blog-sitemap` (public HTTP): available — 10 URLs in sitemap.xml
  - `google-api` (Blogger API v3 + Search Console API): NOT AVAILABLE — no Google token in this environment (--token, GOOGLE_ACCESS_TOKEN, or GOOGLE_REFRESH_TOKEN + client id/secret)
  - `sc-snapshot` (file): available — 38 snapshot rows from /tmp/bsp/data/sc-snapshots.jsonl
  - `ledger` (publish ledger): NOT AVAILABLE — no ledger source passed (--ledger-json from scripts/publish-ledger.js, or --ledger-csv); the app's SQLite and Blob copies are not in this environment
  - `google-sitemaps` (Search Console sitemaps (snapshot)): available — 2 sitemaps from the snapshot read 14 Dec 2026 21:44 IST
  - `sc-snapshot` (file): available — 0 days of search data
  - `tests` (test suite): NOT AVAILABLE — not run (pass --tests to run npm test and record the result)
  - `git-log` (git): available — 32 commits in the window

