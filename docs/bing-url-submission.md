# Bing URL submission for a .blogspot.com blog

How Blogsmith asks Bing to crawl a post the moment it publishes, why IndexNow is not
an option on a `blogspot.com` subdomain, and exactly what the code does.

Verified against Microsoft's and IndexNow's own documentation on 13 December 2026.
Sources are linked inline and listed at the end.

## 1. The four questions

### Can the Bing URL Submission API be used after verifying the site by importing it from Search Console?

Yes. The API key belongs to the Bing Webmaster Tools account, not to a verification
method, and the only site requirement is that the property is added and verified in
that account. Microsoft's API access guide says to "add and verify the site that you
want to get information for through the APIs" before generating a key
([Getting Access](https://learn.microsoft.com/en-us/bingwebmaster/getting-access)),
and the key itself is per user: "the API key is generated for a user and not a site
and hence a user can use the same API key for all their verified sites".

Import from Search Console is a first-class verification path, not a shortcut that
leaves the site half-added: "you can select the sites that you want to add to Bing
Webmaster Tools and click Import. On successful completion, the selected sites will
be added and get automatically verified in Bing Webmaster Tools"
([Add and Verify site](https://www2.bing.com/webmasters/help/add-and-verify-site-12184f8b)).

So for this blog the whole verification step is: Bing Webmaster Tools → Add site →
Import from Google Search Console → pick `blogsmithai.blogspot.com`. No meta tag, no
XML file, no DNS record. (Bing re-checks the Search Console link periodically and
imports new sitemaps with it.)

### Can IndexNow's `keyLocation` point at a Blogger page?

No, and the reason is structural rather than a detail of what Blogger will serve.

IndexNow needs a UTF-8 text file hosted on the same host as the URLs
([IndexNow documentation](https://www.indexnow.org/documentation)). Option 2 lets you
put that file somewhere other than the root and name it in `keyLocation`, but the
location then limits what you may submit: "the location of a key file determines the
set of URLs that can be included with this key. A key file located at
`http://example.com/catalog/key12457EDd.txt` can include any URLs starting with
`http://example.com/catalog/` but cannot include URLs starting with
`http://example.com/help/`."

Blogger post URLs are `https://blogsmithai.blogspot.com/YYYY/MM/slug.html`. The only
paths Blogger lets you create are `/YYYY/MM/slug.html` (posts) and `/p/slug.html`
(pages), and both are rendered HTML. Checked live on this blog:

- `GET /robots.txt` → 200, `text/plain` (the one text file Blogger will serve, and its
  content is fixed to robots directives)
- `GET /thisdoesnotexist.txt` → 404, `text/html`
- there is no upload or static-file route for arbitrary paths

A page at `/p/indexnow-key.html` would (a) return HTML rather than a text file and
(b) as a `keyLocation` under `/p/`, would only authorize URLs starting with `/p/`,
which is where no post lives. A root-level key file would authorize everything, and
Blogger cannot serve one. IndexNow is therefore closed to a `blogspot.com` host, and
the URL Submission API is the only working route.

Two things would open IndexNow later, both worth doing for other reasons: moving to a
custom domain (then a key file at the root is trivial, and Cloudflare's built-in
IndexNow integration does it for free), or keeping the API route as the fallback.

### What is the daily quota?

Microsoft's URL Submission help page states, for the API:

- "The API allows submission of up to 10,000 URLs per domain per day, with quotas
  resetting daily at midnight UTC."
- "Supports batch submission to submit multiple URLs in a single request (up to 500
  URLs per batch)."
- The same page answers "Why is the Submit URL quota for my site lower than expected?"
  with "The Submit URL quota is set based on multiple parameters and may be revised
  over time", and notes the quota "applies at the domain level (not subdomains)".
  ([URL submission](https://www2.bing.com/webmasters/help/url-submission-62f2860b))

Two consequences for the pipeline. 10,000/day is a ceiling, not a guarantee, and the
domain-level wording is ambiguous for a shared domain like `blogspot.com`, so the code
never assumes a number: it reads the live allowance from `GetUrlSubmissionQuota`,
which returns the *remaining* quota (`{ DailyQuota, MonthlyQuota }`), and caps each
run by it. If it comes back 0, the run is skipped and recorded, not attempted.

Also worth knowing: the API still answers with the account API key in the query string
and JSON bodies, but the SOAP and POX endpoints were retired on 31 August 2026 -
`https://ssl.bing.com/webmaster/api.svc/json/<Method>` is the supported surface, with
the same methods, key and quotas
([SOAP/POX API Deprecation](https://www2.bing.com/webmasters/help/soap-pox-api-deprecation-s0appox01),
[Supported API Protocols](https://learn.microsoft.com/en-us/bingwebmaster/api-protocols)).
Microsoft also labels IndexNow "Strongly Recommended" and says the URL Submission API
"may be deprecated in the future". It is supported today; the client is isolated in
`server/bing/client.js` so a future switch to IndexNow (after a custom domain) changes
one file.

For contrast, the reason this matters at all: Google has no equivalent for a blog post.
Google's Indexing API "can only be used to crawl pages with either `JobPosting` or
`BroadcastEvent` embedded in a `VideoObject`"
([Indexing API quickstart](https://developers.google.com/search/apis/indexing-api/v3/quickstart)).

### What has to change in the publishing pipeline?

1. **A Bing client** (`server/bing/client.js`): `GetUserSites`,
   `GetUrlSubmissionQuota`, `SubmitUrlBatch`, `SubmitUrl`, `SubmitSitemap` over the
   JSON/REST surface, unwrapping `{"d": ...}` and turning `{ErrorCode, Message}` into
   a typed error.
2. **A policy layer** (`server/bing/provider.js`): which URLs are allowed (same host,
   and same branch if the property is a branch), dedupe, a debounce window, the live
   quota cap, batches of 500, and one row per attempt in `bing_submissions`.
3. **A publish hook** in `performPublish`: after Blogger returns the live URL, submit
   it to Bing, in the same tolerant block as the Search Console step - a Bing failure
   is reported in the response and never fails the publish.
4. **A sweep** for what the hook cannot catch: scheduled posts that went live on their
   own, failed submissions, and posts edited after they were submitted. `GET
   /api/bing/status` reports the count; `POST /api/bing/submit` (or
   `node scripts/bing-sweep.js` on a schedule) sends them.
5. **Configuration**: `BING_API_KEY`, optional `BING_SITE_URL`, `BING_SUBMIT=off` to
   disable, `BING_DEBOUNCE_MINUTES`.
6. **A dashboard surface** so the operator can see the verified property, the quota
   left today, what is waiting, and the last submissions.

## 2. One-time setup (operator, ~5 minutes)

1. Sign in at <https://www.bing.com/webmasters> with the Google account that owns the
   Search Console property for the blog.
2. **Add site** → **Import from Google Search Console** → select
   `blogsmithai.blogspot.com` → **Import**. The property arrives verified; sitemaps
   come with it.
3. **Settings → API Access → API Key → Generate**. (One key per account, valid for
   every verified site. Treat it as a secret.)
4. Set `BING_API_KEY=<key>` in the deployment environment and redeploy. Leave
   `BING_SITE_URL` unset unless the stored blog URL differs from the verified property.
5. In the app: the blog card shows `Bing: verified - N of today's quota left`. Open
   **Bing indexing → Recheck quota** to confirm, then **Submit sitemap** once.

If step 2 is skipped, the API answers but every submission is rejected; the app shows
`Bing Webmaster Tools has no property for <host>` with that instruction.

## 3. What happens on each publish

```
Blogger posts.insert → live URL
  ├─ Search Console: sitemap resubmit + URL inspection (existing)
  ├─ Bing: SubmitUrlBatch([postUrl])         ← new
  │     GetUserSites → verified site URL     (cached in bing_sites)
  │     GetUrlSubmissionQuota → remaining
  │     drop off-site / duplicate / debounced URLs
  │     cap by remaining, split into 500s
  │     one bing_submissions row per URL
  └─ hub page sync + related links (existing)
```

Failure modes and what the pipeline does:

| Situation | Behaviour |
| --- | --- |
| `BING_API_KEY` unset | `bing.skipped = "not_configured"`, publish unaffected |
| Site not in Bing Webmaster Tools | `bing.error` explains the Search Console import step |
| Property not verified | `bing.skipped = "site_not_verified"` |
| Quota exhausted | nothing sent, rows recorded as `skipped/quota_exhausted` |
| Bing returns 400/429/5xx | batch recorded as `error` with the message; sweep retries later |
| Post published on a schedule | not submitted at schedule time (URL does not exist yet); the sweep picks it up once it is live |
| Post edited after publish | `pendingUrls` re-flags it because `post_updated_at` is older than the post's `updated_at` |

A successful submission is **not** a promise of indexing: Bing still decides. The API
answers `{"d":null}` for an accepted batch, and the submission history in Bing
Webmaster Tools is the record of what Bing received.

## 4. Files touched

| File | Change |
| --- | --- |
| `server/bing/client.js` | new - JSON/REST client for the Bing Webmaster API |
| `server/bing/provider.js` | new - URL policy, quota cap, batching, bookkeeping, publish hook |
| `server/config.js` | `bing` block + `config.bingConfigured` |
| `server/db.js` | `bing_submissions` (one row per attempt) and `bing_sites` (property + last quota) |
| `server/routes/api.js` | publish hook; `GET /api/bing/status`, `POST /api/bing/verify`, `POST /api/bing/submit`, `POST /api/bing/sitemap`; `bingConfigured` on `/api/me` |
| `client/app.js` | Bing status line on each blog card + **Bing indexing** panel; publish toast notes the Bing result |
| `scripts/bing-sweep.js` | new - cron-able sweep of published posts Bing has not accepted |
| `tests/bing.test.js` | 13 tests: client, policy, quota, batching, debounce, publish hook, pending queue |
| `.env.example`, `README.md`, `docs/MODULES.md` | configuration + docs |

## 5. Limits and honest caveats

- **One engine.** This nudges Bing (and, through the network, Yahoo). Google still
  discovers posts through the sitemap, the hub page and internal links; there is no
  API that changes that.
- **A shared domain.** Bing says the quota is set "at the domain level (not
  subdomains)". On `blogspot.com` that wording is ambiguous, which is exactly why the
  code trusts `GetUrlSubmissionQuota` over the documented 10,000.
- **A legacy-but-supported API.** Microsoft recommends IndexNow and says the URL
  Submission API "may be deprecated in the future". The client is one file; if the
  blog moves to a custom domain, add IndexNow behind the same provider interface and
  keep this as the fallback.
- **Not tested against the live API in this change.** Every test stubs the network.
  The first real call happens after `BING_API_KEY` is set; `GET /api/bing/status` and
  the panel's **Recheck quota** are the fastest way to confirm the key and property
  are right before a publish depends on them.

## Sources

- Bing Webmaster Tools - URL submission (quota, 500/batch, midnight UTC reset, API key, OAuth):
  <https://www2.bing.com/webmasters/help/url-submission-62f2860b>
- Bing Webmaster Tools - Add and Verify site (import from Search Console verifies automatically):
  <https://www2.bing.com/webmasters/help/add-and-verify-site-12184f8b>
- Microsoft Learn - Getting Access to the Bing Webmaster Tools API (API key per user, site must be verified):
  <https://learn.microsoft.com/en-us/bingwebmaster/getting-access>
- Microsoft Learn - Supported API Protocols:
  <https://learn.microsoft.com/en-us/bingwebmaster/api-protocols>
- Bing Webmaster Tools - SOAP/POX API deprecation (JSON/REST is the supported surface, same methods and key):
  <https://www2.bing.com/webmasters/help/soap-pox-api-deprecation-s0appox01>
- Bing Webmaster blog - cURL examples for SubmitUrl, SubmitUrlBatch, GetUrlSubmissionQuota:
  <https://blogs.bing.com/webmaster/2019/11/Accessing-Bing-webmaster-tools-api-using-cURL/>
- IndexNow - Documentation (key file on the same host, `keyLocation` prefix scoping):
  <https://www.indexnow.org/documentation>
- IndexNow - FAQ (key file rules, 10,000 URLs per POST, 429 handling):
  <https://www.indexnow.org/faq>
- Bing Webmaster Tools - How to add IndexNow:
  <https://www2.bing.com/indexnow/getstarted>
- Google - Indexing API quickstart (JobPosting / BroadcastEvent only):
  <https://developers.google.com/search/apis/indexing-api/v3/quickstart>
