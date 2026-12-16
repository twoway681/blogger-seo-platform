# Measuring readers on a .blogspot.com blog

The week's report is asked to say how the posts performed. Blogger gives it totals and
Google Search Console gives it impressions and clicks, but neither can say that a
particular post was opened by anyone. This document is the survey of the routes that
could, what each one costs, what was built, and what is still missing.

Short version: **the blog now counts its own views.** A 400-byte inline script in each
published post body posts one request to the app, the app stores the event on Vercel
Blob, and `scripts/stats-rollup.mjs` turns the stored batches into per-post and per-day
numbers the report can quote. No account, no third-party script, nothing to install on
the blog. It cannot count the week that has already happened: the counter starts the
day a post carrying it goes live.

## What Blogger itself exposes

| Route | What it gives | Why it is not enough |
| --- | --- | --- |
| Blogger API v3 `blogs/{blogId}/pageviews` | Pageviews for `all`, `7DAYS`, `30DAYS` | Three fixed totals. No per-post, no per-day, no referrer, no country. ([reference](https://developers.google.com/blogger/docs/3.0/reference/pageViews/get)) |
| The rest of the Blogger API v3 | Blogs, Posts, Pages, Comments, Users, PageViews | There is no per-post statistics resource at all. ([reference](https://developers.google.com/blogger/docs/3.0/reference)) |
| The Stats page in Blogger's UI | Per-post and per-day views, traffic sources, countries | UI only, no API, and it shows a rolling window, so a week can only be captured by reading it every day. It needs a signed-in browser. |
| The blog's own feed (`feeds/posts/default?alt=json`) | Posts, labels, comment counts | No view counts. |

The app already reads the API totals and files them as `measured` / `no data yet` in
the report. That is why section 5 could say "Blogger pageviews: N" and still could not
name a single post.

## The third-party options, and what each one needs

Sizes below were measured on 15 December 2026 by fetching each script and reading the
transferred (gzip) and raw byte counts; they are the loader's size, not the whole
request cost.

| Option | Account needed | Script | What it reports | Verdict |
| --- | --- | --- | --- | --- |
| Cloudflare Web Analytics | A Cloudflare account (free), the hostname added in the dashboard, snippet pasted into the theme | 10,260 B gzip / 31,853 B raw, from `static.cloudflareinsights.com` | Page views, paths, referrers, countries, Core Web Vitals. Cookie-free. Works for a hostname that is not proxied through Cloudflare. ([docs](https://developers.cloudflare.com/web-analytics/get-started/)) | Good product, but it is an account the blog owner has to create and a third-party script on every page. Not "nothing to set up". |
| GoatCounter | A GoatCounter account (free for reasonable public use), or self-hosting (a server plus a database) | 3,652 B gzip / 9,213 B raw, from `gc.zgo.at` | Paths, referrers, countries, browsers. Cookie-free, no personal data. ([site](https://www.goatcounter.com/)) | The best of the third parties on size and privacy, still an account or a server. |
| counter.dev | An account (email or GitHub sign-in) | 435 B gzip / 1,112 B raw | Path counts | Tiny, but an account, and it is somebody else's service holding the blog's numbers. |
| Google Analytics 4 | No new account (the blog's Google account), but a GA4 property and a consent decision | `gtag.js` measured at 159,591 B gzip / 451,839 B raw | Everything: sessions, per-page, referrers, countries, devices, engagement | The heaviest thing on the page by two orders of magnitude, cookie-based, and the one option the user's own report spec already marked `not instrumented`. |
| Blogger's built-in Stats | Already there, needs a signed-in browser | none | Totals, plus a rolling per-post window in the UI | Nothing to add, nothing automatable. |

None of them is "no account, no heavy script". That combination only exists if the app
that already publishes the posts also counts the reads.

## What was built

A first-party counter, in the app that publishes the posts.

- **The beacon** (`server/stats/snippet.js`): 400 bytes of inline script appended to
  the post body by the publish path, after the sanitizer that strips every script the
  editor produced. It reads the canonical URL's path and the referring host and posts
  them to the app with `navigator.sendBeacon`, falling back to an image request. It is
  marked with `<!--blogsmith:measure-->` so re-publishing cannot add a second copy.
- **The endpoint** (`GET|POST /api/measure`): public and unauthenticated, because a
  reader of the blog has no session here. It answers 204 whatever happens, so a
  failure never shows as a broken image or a console error on the blog. Its own rate
  limit (40 requests a minute per address) sits under the app's general one.
- **What an event holds** (`server/stats/collector.js`): the post path, the blog host,
  the referring host, the country Vercel resolved for the request, a device class, and
  a 12-hex-character HMAC of `day|ip|user-agent` as a stand-in for "the same browser on
  the same day". No cookie, no stored IP, no stored user agent, no full referrer URL.
  Anything whose user agent looks like a crawler, a preview or a script is stored with
  `b: 1` and kept out of the reader numbers rather than dropped silently.
- **Storage** (`server/stats/blob.js`): one JSON object per flush under
  `read-stats/v1/<day>/<stamp>.json`, never a read-modify-write of a shared document,
  so two instances counting at once cannot lose each other's numbers. Same store
  resolution as the publish ledger: `MEASURE_BLOB_READ_WRITE_TOKEN`, then the ledger's,
  then the drafts store, then the shared/images store. The drafts store comes first
  because this deployment's images store is public, and who read what is the owner's
  data.
- **Reads** (`server/stats/rollup.js`, `GET /api/stats/readers`,
  `scripts/stats-rollup.mjs`): views, reader-days, per-post rows, per-day rows, and the
  country / referrer / device split.
- **The report** (`scripts/weekly-report.mjs --readers-json`, `server/report/`): a new
  block in section 5 with its own statuses, never added to Blogger's totals.

Checked against the live blog on 15 December 2026, from outside: the home page and a
post page load with no analytics script of any kind (no `gtag`, no
`cloudflareinsights`, no GoatCounter), so there was nothing to reuse; the post page
emits `<link rel='canonical'>` with its own URL, which is what the beacon reads (and
where a theme emits none, it falls back to the page's own path); and the platform's
own injected `<script type="application/ld+json">` breadcrumb is present in a
published post body, so Blogger keeps a script that arrives through the API. The last
one is strong evidence, not proof for a plain script: the first post published with
the beacon is what confirms it.

Cost, against the limits that apply: Vercel Blob on Hobby includes 1 GB of storage,
10,000 simple operations and 2,000 advanced operations a month, and a write is an
advanced operation ([pricing](https://vercel.com/docs/vercel-blob/usage-and-pricing)).
The collector therefore flushes at most once per 20 events or 45 seconds, so 2,000
writes is roughly 40,000 counted views a month before anything is charged, and each
batch is about a kilobyte. The price of that batching is the honest caveat below: a
handful of views can be lost if an instance is frozen with a batch still in memory.

## Configuration

| Variable | Default | What it does |
| --- | --- | --- |
| `MEASURE` | `on` | `off` stops new posts carrying the beacon. Counts already stored stay readable. |
| `MEASURE_ENDPOINT` | `BASE_URL` + `/api/measure`; on Vercel, the deployment's own production URL | Where the beacon posts. It must be the app's public address: a beacon pointing at localhost can never arrive. |
| `MEASURE_BLOB_READ_WRITE_TOKEN` | the ledger's token, then the drafts store's, then the images store's | Which Blob store holds the counts. The drafts store is private and is the right home for them, so it is tried before the public images store; its token is already on the deployment and is marked sensitive, so it cannot be copied into another variable - the store is chosen in code instead. |
| `MEASURE_BLOB_ACCESS` | `private`, falling back to whatever the store accepts | The store has one access mode; the writer tries the declared one and then the other. |
| `MEASURE_HASH_SALT` | `SESSION_SECRET` | Salt for the daily reader hash. Set it: without either variable the secret changes per instance and the same reader can count twice. Views are unaffected. |

## Desk traffic is not reader traffic

The beacon counts every browser load, and the desk's own checks are browser loads: on 16
December one browser opened the DeepSeek post 25 times in the hour after it published, and
that single browser was 30 of the 35 views the counter held. A page opened with `?desk=1`
in the query string now sends `d=1` with the beacon; the collector stores that event with
`k: 1` and `rollup()` counts it as `totals.deskHits` instead of a view or a reader-day. The
event is kept, not dropped, so a run of desk hits is still visible as itself.

The convention is in `docs/desk/editor-standards.md` section 6b: any desk check of a live
post uses the flag. Nothing else needs to change - a reader never sees the parameter, and a
post carrying the snippet published before this change still counts desk loads the old way
until it is republished or the theme is patched.

## What is still missing

- **Nothing from before the beacon.** A post published without the snippet has no
  reader number, and the report shows `not instrumented` for it rather than `0`. This
  covers every post from 12 to 15 December, and the rest of the week's posts only if
  they are published after this ships.
- **No JavaScript, no count.** A reader with JavaScript off, or reading in a feed
  reader, is invisible. Blogger's own counter counts some of those and some bots; the
  two numbers will not match and are never added together.
- **A browser, not a person.** One reader on two devices counts twice; a reader who
  returns on a second day counts again. Reader-days are the honest unit, which is why
  the report says "distinct browser per day, summed" rather than "visitors".
- **Unique counting depends on a stable salt.** The daily hash uses
  `MEASURE_HASH_SALT`, falling back to `SESSION_SECRET`. If neither is set on Vercel,
  the secret changes per instance and the same reader can count twice. Views are
  unaffected.
- **Post pages only.** The beacon rides post bodies, so the blog's home page, the
  "All posts" hub and the lane hub pages are not counted. Their URLs do not match the
  post path pattern, so a beacon that somehow reached them would be ignored.
- **A lost batch is a lost batch.** Up to 19 buffered views can disappear if an
  instance is frozen and recycled without another request. The number is a floor, not
  an audit.
- **Bots are filtered by user agent**, which is a guess, not a proof.

## The one action left

Merging and deploying this code makes `/api/measure` exist, and every post published
afterwards carries the beacon automatically. The posts that are already live do not,
and getting them counted takes one of two things:

1. **Paste the snippet once into the Blogger theme**, before `</body>`, in the Blogger
   UI. This is the widest coverage: home page, posts, pages, everything, immediately,
   including the twelve posts already published. Blogger's API has no theme endpoint,
   so this cannot be done from here.
2. **Run `node scripts/instrument-posts.mjs --apply`**, which patches each live post's
   body through the Blogger API and skips anything that already carries the beacon. It
   is a write to the live blog, so it is a dry run by default and needs the owner's
   go-ahead before `--apply`.

If neither happens, the honest answer for the week of 13-19 December stays what it is
today: the report can say what Google showed and how many posts went out, and it cannot
say who read them.
