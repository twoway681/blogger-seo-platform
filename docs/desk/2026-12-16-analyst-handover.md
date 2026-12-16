# Analyst handover - AI Pulse scoreboard, 16 December 2026

Written by the desk analyst (branch `desk/analyst`) at the end of the first evening run.
Read this before you capture the next day's numbers, and before you trust any figure that
says "readers".

## What is in the repo from this run

| File | What changed |
| --- | --- |
| `docs/desk/scoreboard-ai.md` | New. The daily capture: the four Saturday numbers, then the evidence under them. 16 December is the first row. |
| `docs/desk/plan-ai.md` | New section 7, the change log, with one row for 16 December. |
| `server/stats/snippet.js`, `collector.js`, `rollup.js`, `server/routes/api.js` | A post opened with `?desk=1` is stored as a desk hit (`k: 1`) and counted in `totals.deskHits`, never as a view or a reader-day. |
| `tests/measure.test.js` | Two assertions: the beacon carries the flag, and a desk hit is not a view or a reader-day. `node --test tests/measure.test.js` passes 9/9. |
| `docs/desk/editor-standards.md` | New section 6b: check a live post with `?desk=1`. |
| `docs/read-measurement.md` | New section "Desk traffic is not reader traffic", explaining the flag and its limits. |

**The code change is not live yet.** The Vercel deployment serves `main`. Until this branch
is merged and deployed, the flag has no effect in production and the reader numbers keep
counting the desk. Merging is not the analyst's call: it is in the report to main.

## How to capture a day (about 25 minutes)

1. **The blog** (no credentials): `curl -s https://blogsmithai.blogspot.com/sitemap.xml`,
   `sitemap-pages.xml`, and `feeds/posts/default?alt=json&max-results=25`. Feed dates carry
   `-08:00`; convert to IST before you call a post "today's".
2. **The app** (signed in in the cloud browser, config-a): `GET /api/me` first and check
   `provider: "google"` and `publishMode: "live"`. Then `/api/stats/readers`,
   `/api/publish-log?format=report&blogId=5027043118126177881`, and
   `/api/searchconsole/5027043118126177881` for the property row. Run these from an
   **app page**, not from a Search Console page: a relative `fetch` runs on whatever origin
   the tab is on, and you get the SPA's HTML back instead of JSON.
3. **Search Console** (UI): the performance page keeps whatever range was last set, so set
   it explicitly through More > Date range > Custom (start/end text boxes, then Apply). On
   16 December it was stuck on 11-14 Dec and reported 2 impressions; the real 10-16 Dec
   window was 3. Read the QUERIES, PAGES and DAYS tabs, not just the headline cards.
4. **Blogger Stats** (UI): `blogger.com/blog/stats/week/<blogId>` for the daily series, and
   the posts list for per-post all-time views. `blogger.com/blog/stats/<blogId>` without the
   window segment is a 404.

## What the numbers will and will not tell you

- **The Page indexing report has no count.** It said "Processing data, please check again in
  a day or so" on 16 December, so the "share of URLs indexed" number could not be read from
  it. URL Inspection is the per-URL route and it is one URL at a time; an attempt to batch it
  through the app's `POST /api/searchconsole/<blogId>/inspect` from the browser did not
  return inside four minutes for 16 URLs and was abandoned rather than left running. Do it in
  the UI for the day's new posts, or wait for the Pages report to populate.
- **Blogger's total is not the sum of its own rows.** 366 for 10-16 December against 265 from
  the per-post and per-page lists, because Blogger also counts archive, search and feed URLs
  and counts bots. Never add the two sources together.
- **The counter counts browsers, and it was counting ours.** 30 of 35 views on 16 December
  came from one browser, 25 of them on a post in the hour after it published. All 35 are US
  desktop; the desk is in India. Until the flag ships, read the counter as "loads", not
  "readers", and say so in the scoreboard.

## Still open

1. **The Pages report** - check it tomorrow; the first real "share of URLs indexed" figure
   depends on it.
2. **The test payload that went live** at 21:11 IST on 16 December ("Test lane audit
   payload", SEO 57, since removed, URL now 302). It is not in the sitemap or the feed, but it
   was published to the production blog by something on this desk. Worth knowing who.
3. **Blogger strips the beacon's marker comment.** `<!--blogsmith:measure-->` is gone from
   every live post page (checked on all 12 at 22:49 IST) while the script itself is there on
   10 of them. `hasSnippet()` looks for that comment to stop a second beacon being added, so
   a body that comes back through the Blogger editor and is republished will get a second
   beacon and double-count. Worth fixing before the week-one report.
4. **Two posts count views but carry no beacon.** The Skydive and California posts have no
   `api/measure` in their live source, yet the rollup holds 1 and 2 views for them. Either
   the beacon was removed by a later edit or those events came in some other way; until it
   is explained, the per-post split is approximate.
5. **A 70.1% Vulnerability Patcher carries Google's verdict "Redirect error"** with a crawl
   on 14 December, while a direct request for the URL returns 200. Someone who can look at
   the post in Blogger should see whether it redirects (slug change, custom redirect).
6. **`/api/searchconsole/<blogId>/performance` returns no items.** It builds its rows from
   the drafts table on whichever instance answers, and this instance's drafts store is empty,
   so the app's own Search Console view has nothing to show. The Search Console UI is the
   only working route for per-post impressions until the drafts/ledger rows are durable.
