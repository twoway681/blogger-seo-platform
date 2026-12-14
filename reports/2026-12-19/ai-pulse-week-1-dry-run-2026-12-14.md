# AI Pulse: first week publishing through Blogsmith

**Dry run, data through 14 Dec 2026 22:29 IST**

Window: **2026-12-12 to 2026-12-18** (IST). This run ends at 14 Dec 2026 22:29 IST; days after that are not in it.

> **This is a dry run.** It exercises the whole pipeline with the data available today so the 19 December run is a rerun, not a first attempt. Every figure below carries a status saying how much it is worth; anything this build could not reach says so instead of showing a zero.

Blog: https://blogsmithai.blogspot.com ("AI Pulse"). App: https://blogsmith-app.vercel.app. Repo commit: `c41475b` (report: dry run of the 19 December report over 14 December data, 14 Dec 2026 22:29 IST).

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

**The week was too early to answer the question. Publishing worked (8 posts, zero recorded failures), but Search Console's reporting window does not yet cover the week, and this build could not read Search Console at all, and a new property can take up to a week before it reports. The report is a baseline; the question gets a real answer on 22 December 2026.**

1. **What ran:** 8 posts live through Blogsmith in the window, against a 2-per-day plan (the week is not finished); failure count needs the publish ledger.
2. **What Google did:** sitemap fetch state not available to this build; index state needs Search Console URL Inspection; impressions not available to this build.
3. **What that means:** verdict code `NOT_YET_MEASURABLE`, from the rubric below, chosen by the pattern and not by the writer.
4. **What is not knowable yet:** final Search Console data ends before the window; impressions get a real reading on 22 December.

## 2. What we published

*Source: the public Blogger feed (no API token in this build), with body metrics computed from the feed content. Publish times from the blog's own record, converted to IST with the Pacific time in brackets.*

| # | Published | Title | Link | Words | Images / with alt | Links out / in (article) | Links in injected block | H2 / H3 | Re-scored SEO | Focus keyword | Via Blogsmith |
| --- | --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | --- | --- |
| 1 | 14 Dec 2026 20:07 IST (12/14 06:37 PT) | OpenAI's Four-Rung Price Ladder: Why GPT-6.1 Terra Is the Rung That Matters | https://blogsmithai.blogspot.com/2026/12/openais-four-rung-price-ladder-why-gpt.html | 852 | 1 / 1 | 0 / 0 | 3 | 7 / 0 | — | — | blogsmith (BreadcrumbList marker) |
| 2 | 14 Dec 2026 10:12 IST (12/13 20:42 PT) | A 70.1% Vulnerability Patcher at One Twenty-Fifth the Price: What Fireworks' Forge-cyber-1 Actually Shows | https://blogsmithai.blogspot.com/2026/12/a-701-vulnerability-patcher-at-one.html | 1014 | 1 / 1 | 0 / 0 | 3 | 7 / 0 | — | — | blogsmith (BreadcrumbList marker) |
| 3 | 13 Dec 2026 20:07 IST (12/13 06:37 PT) | The Cheapest Model Is the One You Do Not Call: What LangChain's 42% Cut Shows | https://blogsmithai.blogspot.com/2026/12/the-cheapest-model-is-one-you-do-not.html | 945 | 1 / 1 | 0 / 0 | 3 | 7 / 0 | — | — | blogsmith (BreadcrumbList marker) |
| 4 | 13 Dec 2026 14:22 IST (12/13 00:52 PT) | Nipah in Telangana: Seven Confirmed Cases, Five Deaths, and One Unproven Route | https://blogsmithai.blogspot.com/2026/12/nipah-in-telangana-seven-confirmed.html | 1129 | 1 / 1 | 0 / 0 | 2 | 7 / 0 | — | — | blogsmith (BreadcrumbList marker) |
| 5 | 13 Dec 2026 10:11 IST (12/12 20:41 PT) | GPT-6.3 Astra: A Critical Cyber Rating, and the 272K Price Cliff | https://blogsmithai.blogspot.com/2026/12/gpt-63-astra-90-chrome-exploit-rate-is.html | 1056 | 1 / 1 | 0 / 0 | 3 | 7 / 0 | — | — | blogsmith (BreadcrumbList marker) |
| 6 | 12 Dec 2026 21:10 IST (12/12 07:40 PT) | Two AI moves that matter this week: a state shutdown order and agents that run inside AWS | https://blogsmithai.blogspot.com/2026/12/two-ai-moves-that-matter-this-week.html | 341 | 1 / 1 | 0 / 0 | 2 | 4 / 0 | — | — | blogsmith (BreadcrumbList marker) |
| 7 | 12 Dec 2026 20:43 IST (12/12 07:13 PT) | Claude Agents Now Run Inside AWS: What Claude Managed Agents on Bedrock Changes | https://blogsmithai.blogspot.com/2026/12/claude-agents-now-run-inside-aws-what.html | 432 | 1 / 1 | 0 / 0 | 2 | 6 / 0 | — | — | blogsmith (BreadcrumbList marker) |
| 8 | 12 Dec 2026 20:40 IST (12/12 07:10 PT) | California Orders an AI Emergency Shutoff: What Newsom's Executive Order Actually Does | https://blogsmithai.blogspot.com/2026/12/california-orders-ai-emergency-shutoff.html | 467 | 1 / 1 | 0 / 0 | 2 | 5 / 0 | — | — | blogsmith (BreadcrumbList marker) |

Counts computed from the rows: 8 posts, 6236 words total, median 899 words, 8 images, 0 internal links out.

No re-scored SEO figure: no focus keyword was recorded for any post in this build, so a re-score would measure the missing keyword rather than quality.
Internal links in the article bodies: 0. The injected related-reading block adds 20 more; the graph the writer controls is the first number.

**Pages** (separate from posts, different endpoint and sitemap): Contact (https://blogsmithai.blogspot.com/p/contact.html); About (https://blogsmithai.blogspot.com/p/about.html); All posts (https://blogsmithai.blogspot.com/p/all-posts.html).

## 3. How Google found it

### Sitemap

Sitemap status from Search Console is not in this build (no Search Console sitemap data in this build). What the sitemap itself lists was read directly from the blog:

- sitemap.xml URLs: 8 (measured)
- sitemap-pages.xml URLs: 3 (measured)
- Post URLs missing from sitemap.xml: 0 (measured)

### Index state per URL

URL Inspection data is not in this build (no URL Inspection snapshot or API call in this build). Without it the report cannot say whether Google indexed anything, and it will not guess.

What can be said from the pages themselves, read live:

| URL | rel=canonical tags | Canonical is the post URL | og:image | JSON-LD types |
| --- | ---: | --- | --- | --- |
| https://blogsmithai.blogspot.com/2026/12/openais-four-rung-price-ladder-why-gpt.html | 1 | yes | present | BreadcrumbList |
| https://blogsmithai.blogspot.com/2026/12/a-701-vulnerability-patcher-at-one.html | 1 | yes | present | BreadcrumbList |
| https://blogsmithai.blogspot.com/2026/12/the-cheapest-model-is-one-you-do-not.html | 1 | yes | present | BreadcrumbList |
| https://blogsmithai.blogspot.com/2026/12/nipah-in-telangana-seven-confirmed.html | 1 | yes | present | BreadcrumbList |
| https://blogsmithai.blogspot.com/2026/12/gpt-63-astra-90-chrome-exploit-rate-is.html | 1 | yes | present | BreadcrumbList |
| https://blogsmithai.blogspot.com/2026/12/two-ai-moves-that-matter-this-week.html | 1 | yes | present | BreadcrumbList |
| https://blogsmithai.blogspot.com/2026/12/claude-agents-now-run-inside-aws-what.html | 1 | yes | present | BreadcrumbList |
| https://blogsmithai.blogspot.com/2026/12/california-orders-ai-emergency-shutoff.html | 1 | yes | present | BreadcrumbList |

## 4. What search showed

Search Console performance data is not in this build (no snapshot file and no Search Console token in this environment). Impressions and clicks therefore show as `no source`, not as 0.

The 19 December run reads them from `data/sc-snapshots.jsonl` (written daily by `scripts/sc-snapshot.js`) or straight from the Search Console API with the app token, and labels 17-18 December `partial (fresh)` from `dataState: all`.

## 5. Who read it

Blogger pageview totals are not in this build (no Blogger API token in this environment). The API needs the blog's OAuth grant; the per-post and per-day numbers exist only in the Stats UI and come from the daily capture ledger.

GA4 is not installed on the blog, so sessions, referrers, countries and devices are `not instrumented` for the week.

## 6. What Blogsmith's own pipeline did

The publish ledger is not in this build (no ledger source in this build). SEO score at publish, focus keyword, click-to-live time and failures are therefore `no source` for this run. The live blog gives the publish times and the post bodies; it does not give what the app knew when it published.

Posts per day against the 2-a-day plan:

| Day (IST) | Posts | Plan | Met |
| --- | ---: | ---: | --- |
| 2026-12-12 | 3 | 2 | yes |
| 2026-12-13 | 3 | 2 | yes |
| 2026-12-14 | 2 | 2 | yes |

- Posts published: 8 (measured)
- Mean re-scored SEO: — (no source)
- Internal links per post (minimum): 0 (measured)
- Images with alt text: 8 of 8 (measured)

## 7. What changed in the platform, day by day

*Source: `git log` on the repo at `c41475b`, grouped by IST day.*

**2026-12-12** (5 commits)

- `09a5201` mobile: 360px layout pass for app shell, editor and dashboard; publish: related-reading internal links + hub page sync
- `73ff6d7` publish: fix related-reading guard so it only matches the injected block, not the phrase in body text; add debug fields
- `8d2e6af` seo: stop emitting body canonical and duplicate Article JSON-LD; emit BreadcrumbList only (Blogger supplies BlogPosting)
- `233b7a6` tests: assert breadcrumb-only JSON-LD shape
- `a4d71a5` scripts: daily append-only Search Console snapshot (searchAnalytics dataState all+final, sitemaps, URL inspection)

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

**2026-12-14** (7 commits)

- `1c4503f` drafts get their own private Blob store; images keep the public one
- `99ca995` docs: Blogger API ignores metaDescription and searchDescription on post writes
- `9ca256c` Bing URL submission: verified property, live quota, per-publish submit and sweep
- `b566a7d` Bing submission reads drafts from object storage, not the retired posts table
- `8aa0bfd` Pre-publish claim check, ported to the object-store drafts
- `6984ff1` report: build the day-7 performance report end to end
- `c41475b` report: dry run of the 19 December report over 14 December data

## 8. What is still broken

*Each row names what was read. A row marked `no source` was not checked, which is different from checked and clean.*

| Check | State | Evidence |
| --- | --- | --- |
| Duplicate canonical tags on a post page | ok | 0 of 8 pages carry more than one rel=canonical |
| og:image on every post page | ok | 0 of 8 pages have no og:image |
| Every post has an image, and every image has alt text | ok | 0 post(s) with no image, 0 post(s) with an image missing alt text, of 8 |
| At least 2 internal links per post | broken | 8 of 8 posts link to fewer than 2 other posts |
| No orphan posts (every post is linked from another) | broken | 3 of 8 posts are linked from neither another article nor the injected related block; 8 are not linked from any article body |
| Every post URL is in sitemap.xml | ok | 0 post URL(s) missing from the sitemap; 8 URL(s) listed |
| Pages are in a submitted sitemap | ok | 3 page URL(s) listed in sitemap-pages.xml; Google-side submission status needs Search Console |
| The publish ledger is recording publishes | not checked | no ledger source available to this build (no SQLite copy, no Blob token, no ledger.csv) |
| Search Console index state readable for every post URL | not checked | no URL Inspection snapshot available to this build |
| Test suite passes at the commit the report describes | ok | 156 passing, 0 failing at c41475b |

2 check(s) failing, 2 not checkable in this build.

## 9. The rubric, applied

Thresholds were fixed before the data arrived so the conclusion cannot drift toward whatever the numbers turned out to be.

| Signal | Result | Evidence |
| --- | --- | --- |
| S1 Pipeline | pass | 8 live posts against a 6-post plan to date (the week is still open); 8 of 8 carry a Blogsmith marker |
| S2 Discovery | not judgeable yet | Search Console sitemap status not available to this build |
| S3 Indexation | not judgeable yet | URL Inspection data not available to this build |
| S4 Search visibility | not judgeable yet | Search Console performance data not available for a covered day |
| S5 Audience | not judgeable yet | no GA4 tag on the blog; no referrer report exists for the week |
| S6 Quality floor | not judgeable yet | no focus keyword was recorded for any post in this build, so a re-score would measure the missing keyword rather than quality |

Verdict code: `NOT_YET_MEASURABLE`.

## 10. What happens next

- **22 December 2026:** Search Console final data now covers 12-19 December. First honest read on impressions and clicks, and on whether indexing moved.
- **26 December 2026:** day 14. Indexation should be settled and queries start to appear.
- **9 January 2027:** day 28. Enough data for a per-post comparison, which is the first point at which "which kind of post works" is answerable.

## 11. Method and limits

- Blogger counts pageviews of all kinds; Search Console counts Google Search impressions and clicks after its own filtering; GA4 counts JavaScript sessions. They will never match, and this report never adds them together.
- Search Console performance data lags two to three days and a newly created property can take up to a week to report at all, so a seven-day-old blog is at the edge of having any search data.
- Blogger's pageview counter is not documented as filtering robots or the author's own visits, so treat it as an upper bound.
- Sample size is one week, one blog, no control group. A first week cannot separate Blogsmith's effect from the blog simply being new.
- Sources used in this build:
  - `blog-feed` (public HTTP): available — 8 posts and 3 pages from the Blogger feed
  - `blog-sitemap` (public HTTP): available — 8 URLs in sitemap.xml
  - `google-api` (Blogger API v3 + Search Console API): NOT AVAILABLE — no Google token in this environment (--token, GOOGLE_ACCESS_TOKEN, or GOOGLE_REFRESH_TOKEN + client id/secret)
  - `sc-snapshot` (file): NOT AVAILABLE — no snapshot file at /downloads/repo/data/sc-snapshots.jsonl
  - `ledger` (publish ledger): NOT AVAILABLE — no ledger source passed (--ledger-json from scripts/publish-ledger.js, or --ledger-csv); the app's SQLite and Blob copies are not in this environment
  - `tests` (test suite): available — 156 passing, 0 failing at c41475b
  - `git-log` (git): available — 22 commits in the window

