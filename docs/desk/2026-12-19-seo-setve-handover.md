# SEO handover - Setve Guides desk, 19 December 2026

Read with `docs/desk/seo-setve.md`, the standing file. This note is what changed since the
18 December pass, what the two new posts need, and the one rule this pass found that the desk
should adopt before the next post is titled.

## The one-line version

Eight live posts, every title inside both width rules, and all three of yesterday's fixes
landed. Two new problems, both cheap: **the house `Brand: Payload` title style breaks the
publish analyzer's exact-phrase check** (two live posts affected, one-word re-cases in §3.4),
and **the two newest posts link no guide at all**, because the desk has published five news
posts in four days and still has one guide.

## State of play, 10:15 IST (eight live posts, feed read live)

| Post | What the check says |
| --- | --- |
| Marathon Free Starter Edition: What Bungie Has Said (today 09:05) | 51 / 476. Title carries the exact query; the lede ("Marathon's free Starter Edition") and every H2 miss it. Two one-line edits, §3.2. Links the Silksong post only - no guide. |
| Hollow Knight Silksong: Sea of Sorrow Is Free - What It Adds (18 Dec 19:29) | 60 / 541. `sea of sorrow` exact in title, lede and an H2. Two in-body links, both news. No guide. |
| GTA 6: Release Date, Platforms, Editions and the PC Question (18 Dec 09:02) | 60 / 559. Title, lede and H2 are as proposed yesterday. The colon splits the exact phrase, so keyword-in-title fails at publish; one-word re-case, §3.4. |
| Path of Exile 2 Player Count (17 Dec 19:21) | 55 / 494. The stand-in link landed and says it is a stand-in. Passes. |
| Squadron 42 release date | 59 / 560. Passes. |
| Metroid Ravenous: Release Date, Special Edition and amiibo | 58 / 541. Lede fixed. Colon splits the phrase; one-word re-case, §3.4. |
| Oblivion Remastered performance fix | 58 / 554. Passes. |
| Why does my game stutter when the fps counter says 60? | 54 / 515. Passes on tokens, fails the exact phrase in the lede and every H2; the fix is the keyword field, not the copy, §3.5. |

## The rule worth adopting before the next title

`server/seo/analyzer.js` tests `text.includes(keyword)` on the exact phrase, and keyword-in-
title is a **fail**, not a warn. This desk's titles are `Brand: Payload`, so a keyword that
spans the colon never matches. Two live posts lose that point today, and both have a measured
re-case that keeps the payload:

- `GTA 6 release date: Platforms, Editions and the PC Question` - 59 ch, 543px.
- `Metroid Ravenous release date: Special Edition and amiibo` - 57 ch, 525px.

For new posts: put the query before the colon, or set the focus keyword to the part before it
(`gta 6`), and the modifier in the payload stays decoration.

## The two new posts' queries (autocomplete, 19 December, US/English)

- **Marathon is a disambiguation problem.** "marathon starter edition" returns running plans
  and starter kits; only "marathon free …" returns the game ("free to play", "free starter
  edition", "free weekend", "free edition"). The title handles it by naming Bungie. The lede
  and the "What the free edition gives you" H2 should carry the full phrase.
- **Silksong's demand is walkthrough-shaped**: "sea of sorrow" autocompletes to bosses,
  walkthrough, map, memory lockets, bell puzzle, secret boss. The post is right not to chase
  those; "is it free, what is in it, what the patch changed" is the part of the set nobody
  covers in one place, and the competition read agrees (Team Cherry's own post, a Wikipedia
  page, The Verge's review, walkthroughs from Game8, Polygon, Neoseeker and Nintendo Life).

## The structural finding

Two of eight posts link no guide: Marathon (links Silksong) and Silksong (links PoE2 and the
GTA 6 page). Both are news-to-news links. The guide that would close both, and the next post
the desk writes, is **"what free means"**: free weekend, free-to-play, free starter edition,
free expansion, free upgrade. Three posts in four days turn on that distinction, and every one
of them has to explain it in a paragraph. It is the strongest queue candidate the queries have
produced; §7 has the evidence and it is the editor's call.

The other two gaps stand: how player counts and chart ranks are counted, and what a dated
release announcement does and does not settle.

## What I could not check

- **The Google SERP itself.** The competition section is our search tool's result set, read
  today, and says so.
- **Search Console.** Still no performance data; autocomplete is a demand signal, no volume
  figure is claimed anywhere.
- **The focus keyword stored on live posts.** I do not hold the ledger's publish records, so
  §2's queries are the desk's chosen targets and §3.4/§3.5 are what the analyzer would score
  against them. The re-cases hold either way.
- **Tonight's 19:00 piece.** No draft in the repo at 10:15 IST.

## Where the branch is

`desk/seo-setve`, on `origin/main` (32b0e2c). This box cannot push (queue item 21), so the
commit goes to `/downloads` as a `git format-patch` file for the platform agent to apply.
