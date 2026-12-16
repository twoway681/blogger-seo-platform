# The Setve Guides desk: the plan file

Owner: desk analyst (branch `desk/analyst`), written 16 December 2026, 22:50 IST. This file
is the desk's plan and its change log. The editorial plan is not here: it is
`docs/desk/calendar.md` (dated work), `docs/desk/publishing-cadence.md` (the two-a-day cap
and the slots), `docs/desk/standards.md` (the bar and the block log),
`docs/desk/editor-standards.md` (the same bar for writers), `docs/desk/evergreen-pages.md`
(one page per game) and `docs/desk/trend-scan.md` (the morning scan).

The numbers this file's rows are judged against live in `docs/desk/scoreboard-setve.md`.

## How an evening runs

1. **Capture.** `node scripts/desk/capture.cjs --day <today> --gsc docs/desk/gsc-<today>.json`
   reads the feed, the sitemap and every live page, and prints the scoreboard block. The
   Search Console figures are read by hand in a signed-in browser and written into the
   `--gsc` file first, because nothing on this desk holds a Search Console token.
2. **Write the row** into `docs/desk/scoreboard-setve.md` section 3, with sources and
   final/provisional on every figure.
3. **Find the one number that underperformed**, and write one row below. A row is never
   edited after the fact; a change that turns out wrong is reverted by a later row that says
   so. If the numbers support no change, the row says "no change today" and names the number
   that says so. A week of those is a verdict on the desk.
4. **Report** the row and the four numbers to the main agent.

A row is not a status report and not a plan. It has to leave a file different: a script, a
rule, a template, a slot, a sourcing change, with the reason in the same row and a test for
the next day.

## Change log

| Date | What underperformed, with the number | The one change | Why it follows | What tomorrow tests |
| --- | --- | --- | --- | --- |
| 2026-12-16 | **Reader-days: 0 of the 3 posts published tonight can produce one.** All three live pages return no reader beacon (checked 22:40 IST, re-checked by the capture at 22:45). Impressions: 0 measurable - Search Console says "Processing data". Share of URLs indexed: 0 of 3. | The evening capture is now `scripts/desk/capture.cjs`: it reads the feed, the sitemap and each live page, prints the scoreboard block, and **exits 1 naming any post published on or after 17 December that carries no beacon**. The reader-day cell in the scoreboard is computed from that check instead of assumed. | Reader-days is one of the four Saturday numbers and it cannot exist without the beacon. Three of three posts missing it is 100% of the day's output unmeasurable, and the desk only found it by grepping live HTML by hand - nothing in the process was asking the question. | Tomorrow's capture either passes the instrument check on a new post, or exits 1 and names it before the evening report is written. A pass means reader-days can be read from the app's rollup for that post; a fail means the app, not the copy, is still dropping the beacon. |

## Standing notes for the analyst

- **Blogger's pageview counter is not an audience number.** It counts the desk's own visits
  and does not filter robots. It is recorded in the scoreboard and never enters the
  comparison.
- **Search Console is read in a signed-in browser, one URL Inspection per post URL, and the
  verdict is copied verbatim.** The property shows "Processing data" for a new blog; that is
  `no data yet`, not a zero.
- **A `0` in the scoreboard is only ever `measured zero`.** Anything else says which status
  applies and why.
