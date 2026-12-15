# Module drop-in contracts

The core app owns the OAuth flow, editor, SEO checklist, image pipeline, publish
composer, demo mode and routes. Standalone work streams plug in through these seams -
follow the contract and no core files need to change.

## 1. Template library (Phase 2)

Drop Blogger XML themes into `templates/` and add each to `templates/manifest.json`
(see `templates/README.md` for the entry shape). The app lists them at
`GET /api/templates`, serves downloads at `/templates/<file>`, and renders install
steps from `templates/INSTALL.md` in the dashboard. Templates must be:
single-file `.xml`, free of external render-blocking JS, mobile-responsive, and must
not inject footer/spam links (that's one of the failure modes this platform fixes).

## 2. Keyword providers (Phase 3)

`server/keywords/provider.js` owns two paths:
- `suggestKeywords(seed) -> [{ keyword, source }]` - fast autocomplete ideas for the editor panel.
- `researchKeywords(seed) -> [{ keyword, source, score, reasons }]` - deep, scored research,
  implemented by `blogger-growth-modules/src/keywordFinder.mjs` (wide fan-out + low-competition
  heuristics + Trends momentum). `score` is an OPPORTUNITY score, 0-100, higher = better target
  for a low-authority domain; `reasons` explains it.
Routes: `GET /api/keywords/suggest?q=` and `GET /api/keywords/research?q=`. The editor renders
both; clicking a result sets the focus keyword. Free data sources only (autocomplete endpoints,
Trends trending-RSS, public datasets); anything needing a paid API key belongs in the README's
paid-services table instead. The growth modules folder stays self-contained (own tests, ESM,
no dependencies) - `repurposePost(post)` there is the post-publish social hook.

## 3. Internal links & distribution (Phase 2/3)

`POST /api/links/suggest { blogId, html }` returns ranked older posts to link to,
powered by `server/links/suggest.js` over the Blogger post-list API
(`provider.listPosts`). Social distribution modules (Pinterest/X/LinkedIn
repurposing) take a published post's URL + content from the draft store after
publish, and must stay stubbed behind config flags until the user approves
connecting each social account. No live posting without explicit approval, same
rule as `PUBLISH_MODE`.

The per-post share kit (`server/distribution/`, `docs/share-kit.md`) is the other
half of that seam: it produces titles, a two-sentence summary, the canonical link
and the communities that fit a post, and posts nothing. Community rules live in
`server/distribution/communities.js` with a source URL and a verified date each;
re-read them before trusting an entry.

## 4. Claim check sources (pre-publish gate)

`server/claims/` owns the pre-publish claim check (`check.js`) and the extraction it
runs on (`extract.js`). It is wired into `performPublish`, so anything that publishes
or schedules a post is covered; a draft is checked but not blocked.

To give the check something to verify against, pass `sources` with the post:

```json
{ "url": "https://vendor.example/pricing", "title": "Pricing",
  "text": "The average cost per thread went from $1.94 to $1.13." }
```

`text` is what makes a figure verifiable; `url` and `title` are how a finding names
the source. `PUT /api/posts/:id` stores the list in `posts.sources`, any publish
request may carry its own, and a "Sources" section at the end of the post supplies
links without text. `POST /api/claims/check` runs the same check for a preview.

## 4. Bing submission (shipped)

`server/bing/provider.js` is the only place that talks to Bing, and it owns three
things other modules should not duplicate: the verified property (`resolveSite`,
matched by host from `GetUserSites`), the live quota (`getQuota`, from
`GetUrlSubmissionQuota` - never a hard-coded 10,000), and the record of every attempt
(`bing_submissions`). `afterPublish({ userId, blogId, blogUrl, url })` returns a
summary and never throws, so publishing pipelines can call it inline.

Contract for anything that publishes a URL: call `afterPublish` after the live URL
exists, then trust `pendingUrls({ userId, blogId })` to catch what was missed (a
scheduled post going live, a failed call, a post edited after submission).
`POST /api/bing/submit` and `scripts/bing-sweep.js` both drive it. IndexNow is
deliberately absent: it needs a key file at the blog host's root, which a
`blogspot.com` subdomain cannot serve - see `docs/bing-url-submission.md`.

## 5. Reader counter (shipped)

`server/stats/` owns the only measurement of whether a post was opened. Blogger's API
returns three fixed pageview totals and nothing per post or per day, so the publish
path appends a 478-byte inline beacon to the post body (`snippet.js`, after the
sanitizer), the public `GET|POST /api/measure` route turns a hit into an event
(`collector.js`), and the events are written to Blob in batches (`blob.js`) that
`rollup.js` aggregates for the report and for `GET /api/stats/readers`.

Contract for anything that publishes a post: `composePostPayload` takes
`measureEndpoint` and adds the beacon once, keyed by the `<!--blogsmith:measure-->`
marker, so a re-publish cannot double-count. A post without the marker can never show
a reader number, which is why the report prints a dash rather than a 0 for it.
`scripts/instrument-posts.mjs` covers posts published before the beacon existed (dry
run by default), and `scripts/stats-rollup.mjs` produces the file
`scripts/weekly-report.mjs --readers-json` consumes. `docs/read-measurement.md` has the
survey of the alternatives with their measured script sizes, and the limits.

## See also

- [blogger-api-gotchas.md](blogger-api-gotchas.md) - API behaviour that silently does nothing, checked against the live blog.

## SERP planning (`server/seo/serp.js`)

Pure functions, no I/O, one job: show what a result will actually render, and produce
both lines. `planTitle({ title, focusKeyword })` measures the title in pixels against
Google's 580px result line, reports exactly what falls off the end, and returns the
least destructive rewrite that fits and still carries the query. `buildDescription({ html,
focusKeyword })` reads the post's own opening and cuts it to a 120-158 character snippet
that exists on the page - the only description Blogger lets you control, since
`posts.insert`/`update` ignore `metaDescription` (see the gotchas doc).
`analyzePost` runs both and returns a `serp` block beside the checks, so the editor
sidebar and the publish ledger record what the result line looked like at publish time.

