# The day-7 performance report

The report the user asked for on 12 December ("after a week send me a mail about the
performance of the blogs we posted through blogsmith a detailed report"), covering the
first week of publishing on `blogsmithai.blogspot.com` through Blogsmith.

This document is the build and run guide. The report itself is generated, not written:
`scripts/weekly-report.mjs` assembles it from sources, `server/report/` turns the
sources into a document, and every figure carries a status saying how much it is worth.

```
node scripts/weekly-report.mjs --dry-run --tests        # data through today
node scripts/weekly-report.mjs --tests                  # the closed week, 13-19 Dec
node scripts/weekly-report.mjs --out reports/2026-12-19 --ledger-json /tmp/ledger.json
```

Outputs, in `--out` (default `reports/2026-12-19/`): the Markdown document, a per-post
CSV, and a JSON dump of the model with every metric's status and source.

## The plan window, and what the plan is measured on

The plan Gsh was given covers **13-19 December, 2026** (IST): two AI posts a day, 14 in
all. Two rules follow, and both are in the code rather than in the prose:

- **The 12 December launch is a baseline, not day one.** The three posts published on
  12 December are listed on their own line and appear in the blog-wide total; they are
  never counted toward the 14. `--since` defaults to `2026-12-13` and `--launch-since`
  to `2026-12-12`.
- **The numerator is AI-lane posts.** A one-off story in another lane (the Nipah piece
  on 13 December is filed Health) is published work and is listed, but it does not fill
  a plan slot. The lane comes from the blog's own label, with the hub's `Filed in the
  AI lane` line as a fallback so a lost label cannot quietly move a post out of the
  count.

Mid-week the plan is measured against what is due to date, never the end-of-week
target: on day 3 of 7 the plan owes 6, and the sentence says so with the days still to
run. The per-day table counts AI posts, with other lanes in their own column, so a day
that got one AI post and one health story reads as one AI post rather than a filled slot.

## Why the statuses exist

A report about a seven-day-old blog will mostly be reporting absence. Rendered
carelessly, absence looks like a measurement: "Impressions: 0" reads as "nobody saw
it", when the truth may be "Google has not finished reporting". So no number appears
in the document without a status, and only some statuses may print a value.

| Status | Meaning | Renders as |
| --- | --- | --- |
| `measured` | the source returned this value for a period it already covers | the number |
| `measured zero` | the source covers the period and returned no rows or 0 | `0` plus a footnote |
| `no data yet` | the period is not inside the source's reporting window | `—` plus why |
| `partial (fresh)` | provisional, from `dataState: "all"` at or after the first incomplete date | `~` plus the number |
| `not instrumented` | no source exists for this metric (GA4 was never installed) | `—` plus what would make it measurable |
| `not applicable` | the metric has no meaning here (CTR with no impressions) | `—` plus why |
| `manual read` | read from a UI by a person or agent, with the time recorded | the number plus the time |
| `no source` | a source should hold this and this build could not reach it | `—` plus which source |

`no source` is the one status this implementation adds to the original spec. The spec
distinguished "no source exists" (`not instrumented`) from "not reported yet" (`no data
yet`), but not "the source exists and this run could not reach it", which is the normal
state of a build without a Google token. Collapsing that into either of the others
would misreport it, so it gets its own word.

Rules the renderer enforces:

1. Never print `0` for anything that is not `measured zero`.
2. Every table has a coverage line above it: which dates the source has finalised, which
   are provisional, what is missing.
3. A rate with a zero denominator is `—`, not `0%`.
4. Counts under 20 keep the raw number beside the percentage.
5. No growth language: there is no prior period. "First-week baseline" and "day over
   day", never "up 300%".
6. No totals across sources. Pageviews, impressions and sessions never get added.
7. An empty section becomes a sentence, not an empty table.
8. Anything read by hand names the reader and the time.

## Sources, and what each one can answer

| Source | What only it can tell you | How the script reaches it |
| --- | --- | --- |
| The live blog (feed, `sitemap.xml`, `sitemap-pages.xml`, each post page) | What exists, its URL and publish time, the body (words, images, alt text, internal links, JSON-LD), the page's canonical tags and `og:image` | always, no credentials |
| Blogger API v3 `posts.list` / `pages.list` | The authoritative inventory, with bodies and publish times | `--token` or `GOOGLE_ACCESS_TOKEN`, or `GOOGLE_REFRESH_TOKEN` + `GOOGLE_CLIENT_ID` + `GOOGLE_CLIENT_SECRET` |
| Blogger API v3 `pageviews.get` | Total pageviews for all time, 7 days, 30 days. Totals only: no per-day, no per-post | same token |
| Search Console URL Inspection | Per-URL `coverageState`, `lastCrawlTime`, Google's canonical vs declared, rich-result verdict | same token |
| Search Console Sitemaps | Whether Google fetched the sitemap, submitted vs indexed counts | same token |
| Search Console Search Analytics | Impressions, clicks, CTR, position by day / page / query / country+device, plus Discover, generative-AI and News scopes | same token, or the daily snapshot file |
| `data/sc-snapshots.jsonl` | The same Search Console data captured daily by `scripts/sc-snapshot.js` (append-only, both data states, sitemaps, URL Inspection per URL, grant health) | `--snapshot-file` (default `data/sc-snapshots.jsonl`) |
| The publish ledger | SEO score at publish, focus keyword, click-to-live time, failures, dry runs | `--ledger-json` (output of `scripts/publish-ledger.js`) or `--ledger-csv` (schema below) |
| `git log` | What changed in the platform each day | always |
| The test suite | Whether the platform is green at the commit the report describes | `--tests` runs `npm test` and records pass/fail counts |

### Not sourceable, and why

- **GA4 sessions, time on page, returning visitors.** No `G-` tag on the blog, and the
  app's OAuth scopes are `blogger` and `webmasters`. These stay `not instrumented`.
- **Per-post and per-day pageviews from Blogger.** Blogger's API exposes three fixed
  ranges as totals. The per-post and per-day numbers exist only in the Stats UI, which
  shows a rolling window, so they can only come from a daily capture ledger. The script
  does not scrape the UI; a figure read there belongs in the ledger as a `manual read`
  with its time.
- **Readers before the counter shipped.** The first-party counter only counts a post
  that carries its beacon, so a post published before it exists has no reader number.
  That is `not instrumented`, not `0`. `docs/read-measurement.md` has the route survey,
  the sizes measured, and the two ways to cover older posts.
- **The app's own SQLite and Blob ledger from a Vercel instance.** Vercel's filesystem
  is per-instance, which is why the ledger mirrors to Blob and why this script takes a
  ledger file rather than reaching into a database it cannot see.
- **Search Console Page indexing totals and Crawl stats.** UI only.

### Ledger CSV schema

`--ledger-csv` accepts the shape the spec named:

```
post_id,blogger_post_id,title,url,focus_keyword,seo_score_at_publish,word_count,images,internal_links_out,publish_clicked_at,published_at,published_via,status,error
```

Rows are matched to posts by URL, falling back to `blogger_post_id`. A post with no
ledger row keeps `focus_keyword` and the publish-time score empty, and the report says
so rather than filling them in.

## What the document contains

1. The verdict: what ran, what Google did, what it means, what is not knowable yet.
2. What we published: one row per post with publish time in IST and Pacific, words,
   images and alt coverage, internal links in and out, headings, re-scored SEO, focus
   keyword, provenance.
3. How Google found it: sitemap status, index state per URL with `coverageState`
   verbatim, the roll-up by state, and the canonical check.
4. What search showed: daily, by page, by query, Discover, generative-AI surfaces, News,
   each with a coverage line.
5. Who read it: Blogger totals, with the caveat that the counter is not robot-filtered.
6. What Blogsmith's pipeline did: posts per day against the plan, publish-time score,
   schema coverage, internal link graph, images and alt text.
7. What changed in the platform, day by day, from `git log`.
8. What is still broken: a fixed checklist, each row naming the evidence, with
   `not checked` kept distinct from `checked and clean`.
9. The rubric applied, with the verdict code it produced.
10. What happens next: the next capture milestones, and the day Search Console first reports
    impressions for this property, which is observed when it happens rather than predicted.
11. Method and limits, including which sources this build could and could not reach.

### The verdict is picked by the pattern, not the writer

Six signals with thresholds fixed before the data arrives: S1 pipeline (posts live
against the plan, all attributable, zero failures), S2 discovery (sitemap fetched and
≥90% of URLs known to Google), S3 indexation (at least one "Submitted and indexed"),
S4 search visibility (see the floor below), S5 audience (at least one pageview that is not the author's own), S6 quality
floor (mean re-scored SEO ≥ 70, Article rich result pass, ≥2 internal links, ≥1 image
with alt). `pickVerdict()` maps the pass/fail/null pattern onto one of four sentences,
so the conclusion cannot drift toward whatever the numbers turn out to be. A signal that
cannot be judged is `null`, and any unjudgeable signal among S2, S3, S6 produces the
"not yet measurable" verdict rather than a guess.

On an unfinished window, S1 is judged against the plan **to date** (2 posts a day), so a
dry run on day 3 with 8 posts reports "on schedule so far", not a pipeline failure.

**The S4 floor, and why it is a floor.** Search visibility passes only when all three
hold: a full week (7) of *finalised* Search Console days inside the window, at least
**100 impressions** over that week, and at least **1 click**. Anything less is reported
as *not yet measurable*, never as a pass. The reason is that one impression on
provisional data is indistinguishable from a bot, a self-crawl, or our own URL
inspection, and a criterion that a single hit satisfies tells the reader the blog has an
audience it does not have. 100 impressions over a week is about 14 a day: below that,
one crawl moves the number and the reading says nothing about whether people find the
blog. A click is required as well, because impressions with no clicks are not an
audience. The rule lives in `S4_RULE` in `server/report/assemble.js` so it is a stated
constant, and the evidence line always prints the counts and which clause was not met.
A **complete finalised week that returns exactly zero impressions is a measured negative
result, not an absence of data**: the signal fails, and the report says in plain words
that nobody found the blog in the week that was measured, naming the reporting lag once
in the same paragraph and not using it to soften the finding. "Not yet measurable" is
reserved for the case where the data does not exist - fewer than seven finalised days,
or a capture that is still provisional. Between zero and the floor (a real but trivial
number of impressions) the signal stays not judgeable, because that number cannot carry
a verdict either way.

## Body metrics: what is counted, and what is not

Computed from the post body with the injected JSON-LD and the `<!-- blogsmith:related -->`
block removed first. Those blocks are scaffolding: counting them inflates every word and
link figure and makes the internal link graph look healthy when the writer added nothing.
The document reports article links and related-block links separately for that reason.

Provenance (was this post published through Blogsmith?) is inferred from what the app
injects into the body, because it does not stamp the post:

- **Article JSON-LD + a canonical link in the body** — the marker until 13 December,
  which also caused the duplicate-canonical defect.
- **BreadcrumbList JSON-LD with an `#breadcrumb` @id, no body canonical** — the marker
  from 13 December, after the canonical fix (`8d2e6af`).

A post carrying neither is `unknown`, never guessed. Worth knowing for the 19 December
run: every post currently on the blog carries the BreadcrumbList marker, so the marker
now says "this blog's posts", not "this post came through the app".

## The re-score is only comparable when the focus keyword is known

`server/seo/analyzer.js` scores a post against a focus keyword; without one, its keyword
checks fail and the score drops by roughly the weight of those checks. A re-score without
a recorded keyword would therefore measure a missing record, not a post. The script
computes a re-score only for posts with a recorded focus keyword (from the ledger) and
reports `no source` for the mean otherwise. Do not "fix" this by scoring anyway.

## Running it on 19 December

1. `node scripts/sc-snapshot.js 8 2026-12-19` on the machine with the app token, so the
   snapshot covers the whole week. Read `grantHealth`: the Google grant made on 12
   December expires around 19 December 20:40 IST.
2. `node scripts/publish-ledger.js --json > /tmp/ledger.json` (or `--blob`) for the
   publish-time record.
3. `node scripts/weekly-report.mjs --ledger-json /tmp/ledger.json --tests --out reports/2026-12-19`
   with the Google env vars set, so Blogger and Search Console are read live.
4. Check the output before anything is sent:
   - post count in the report equals `posts.totalItems` and the sitemap URL count;
   - every metric has a status, and no cell is `NaN`, `undefined`, `Infinity` or empty;
   - dates are IST with the Pacific date where the source uses it;
   - the verdict code matches the signal pattern in section 9;
   - the document reads correctly at 360px wide once rendered.
5. Delivery is a separate step and needs its own authority. This script does not send.

## Dry run

`reports/2026-12-19/` holds the dry run: the whole pipeline over the data available on
14 December, three days into the week. It reads the live blog and `git log`, and reports
the missing Search Console, pageview and ledger figures as `no source` rather than as
zeros. The Search Console and ledger paths are covered by `tests/report.test.js` against
fixtures (provisional-day labelling, per-state roll-up, status rendering, verdict
selection), so the 19 December run is a rerun with credentials, not a first attempt.
