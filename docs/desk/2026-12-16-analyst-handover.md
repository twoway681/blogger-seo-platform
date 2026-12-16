# Analyst handover - Setve Guides desk, 16 December 2026

Read this before the next evening capture. It says what was measured, from where, what the
desk still cannot measure, and what the next person has to do differently.

## What exists now

| File | What it is |
| --- | --- |
| `docs/desk/scoreboard-setve.md` | The evening scoreboard: the shape of the four Saturday numbers, the running week table, and 16 December's capture with sources and statuses. |
| `docs/desk/plan-setve.md` | The plan file and its change log, one row a day. |
| `scripts/desk/capture.cjs` | The evening capture. Public sources only; prints the scoreboard block; exits 1 on an uninstrumented post. |
| `docs/desk/gsc-2026-12-16.json` | The hand-read Search Console figures the capture was given. This is the only place those numbers exist - nothing on the desk holds a Search Console token. |

```bash
node scripts/desk/capture.cjs --day 2026-12-16 --gsc docs/desk/gsc-2026-12-16.json
node scripts/desk/capture.cjs --instrument-from 2026-12-17      # the blocking check
```

## What the 16 December capture found

- **3 posts published**, all between 22:01 and 22:34 IST: the stutter guide, the Oblivion
  news post, the Metroid Ravenous evergreen page. Feed, sitemap and post list agree.
- **0 of 3 URLs indexed.** URL Inspection at 22:43-22:44 IST: the stutter guide is
  "Discovered - currently not indexed" (via `sitemap.xml`, never crawled); the other two are
  "URL is unknown to Google". Both sitemaps read `Success` on the same day, so the sitemap is
  not the problem - the blog is four hours old.
- **Impressions: `no data yet`.** Search Console Performance and Page indexing both say
  "Processing data, please check again in a day or so". Not a zero, and not a gap in the
  desk's work.
- **Reader-days: `not instrumented`.** No live page carries `<!--blogsmith:measure-->`, so no
  post can report a reader-day. This is the one finding with a permanent cost: the counter
  only counts a post that carries the beacon when it is read, and nothing can reconstruct
  16 December later.
- **Blogger's own counter: 37 views all time, 37 today, 0 yesterday.** Per-post counters add
  to 8 (3 / 2 / 3). Recorded, never compared.

## The one thing the next person must do

**Get the beacon onto the three live posts, or accept reader-days as a hole for 16 December.**
`node scripts/instrument-posts.mjs --apply` patches every live post through the Blogger API
and skips any that already carry the beacon; it is a write to the live blog and needs the
owner's go-ahead, which has been reported up. The deployed app answers 204 on
`https://blogsmith-app.vercel.app/api/measure` (an unknown `/api` path answers 200 with the
app shell), so the counter's route exists; what did not happen is the publish path putting
the snippet in the body.

From 17 December the capture exits 1 if a new post has no beacon, so this cannot go quiet
again.

## How the numbers were read (so they can be re-read the same way)

- **Feed and sitemap**: public, no credentials, `capture.cjs`. Blogger answers 429 to a burst
  of page requests, so the script spaces page fetches 1.6s apart and waits out one 429.
- **Search Console**: signed in as the blog's Google account in a browser, property
  `https://setveguides.blogspot.com/`. Performance with the 7-day range, Page indexing,
  Sitemaps, then URL Inspection per post URL from the "Inspect any URL" box. The inspector's
  deep link 404s; the box is the way in.
- **Blogger Stats**: `https://www.blogger.com/blog/stats/week/4543694613019531946` (the old
  `/blog/stats/<id>` path is a 404). Per-post all-time counters are on the Posts list, and
  each row's number links to `statspost/all_time/...`.

## Open

- The AI desk's scoreboard (`docs/desk/scoreboard-ai.md`) did not exist when this was
  written, so the shape in section 1 of `scoreboard-setve.md` is the reference the AI desk
  should match. If the AI desk has already fixed a different shape, reconcile it in one place
  and tell both desks, because a Saturday comparison of two differently-measured numbers is
  worth nothing.
- The hub page and `all-posts` page are not counted as post URLs in the index share. If the
  Saturday report wants pages in it, that is a definition change and it goes in section 1
  first.
- Search Console should be re-read tomorrow: the first finalised day is the first real
  impression number this blog will have.
