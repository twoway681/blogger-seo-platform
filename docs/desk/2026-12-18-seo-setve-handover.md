# SEO handover - Setve Guides desk, 18 December 2026

Read with `docs/desk/seo-setve.md`, the standing file. This note is what changed since the
17 December pass, what is now failing, and the exact edits each failure needs.

## The one-line version

The 17 December proposals landed: Squadron 42 now links the Metroid page, the Metroid page
links back, and the Metroid page carries the new title. Three checks now fail, all on posts
published since, and each fix is one line: **GTA 6's title is 62 characters and carries its
keyword in neither the lede nor a heading, Path of Exile 2 has no in-body link, and the
Metroid page's new short-answer block dropped the keyword from its lede.**

## State of play, 10:15 IST (six live posts, feed read live)

| Post | What the check says |
| --- | --- |
| GTA 6: Release Date, Platforms, Editions and What Is Confirmed (09:02 IST today) | 62 ch / 578px: fits the pixel line, breaks the 30-60 rule. Keyword `gta 6 release date` is in the title and in neither the lede nor an H2. One in-body link (Squadron 42) - fine. |
| Path of Exile 2 Player Count: Why It Is Fourth on Steam (17 Dec 19:21) | 55 / 494, keyword in title, lede and an H2. **No in-body link to another post.** |
| Squadron 42 release date: 30 June 2027, PC and VR at launch | passes; the 17 Dec link to the Metroid page is in the body |
| Metroid Ravenous: Release Date, Special Edition and amiibo | retitle landed (58 / 541). **The new "short answer" first block says "Metroid Ravenous releases 28 January 2027", so the exact phrase "Metroid Ravenous release date" is no longer in the opening paragraph.** Two in-body links, both directions now closed. |
| The Oblivion Remastered performance fix is a community mod | passes |
| Why does my game stutter when the fps counter says 60? | passes |

## The three edits, written to be pasted

All three are one line each, none moves a URL, and none is mine to apply (queue item 22: the
slot's owner edits, an agent outside the slot reports and waits).

1. **GTA 6 title:** `GTA 6: Release Date, Platforms, Editions and the PC Question` (60 ch,
   559px). Fallback: `GTA 6: Release Date, Platforms and Editions, Confirmed` (54 ch, 505px).
2. **GTA 6 lede, first sentence:** "Grand Theft Auto VI is out. It released on 19 November
   2026…" becomes "GTA 6 is out. The GTA 6 release date was 19 November 2026 for PlayStation 5
   and Xbox Series X|S, and Rockstar has announced no other platform." No new claim; both facts
   are in the body and sourced there. And **one H2:** `What is confirmed, and by whom` becomes
   `GTA 6 release date: what is confirmed, and by whom`.
3. **Metroid page, first block:** "Metroid Ravenous releases 28 January 2027" becomes "The
   Metroid Ravenous release date is 28 January 2027". Same sentence, one clause, keyword back
   in the lede.
4. **Path of Exile 2:** in "What the numbers do not tell you", hang a link on "how the game
   runs on a given machine" and point it at the stutter guide. It is a stand-in, and the note
   should say so: the subject is a player count and no page explains how those are counted
   (§7 of the standing file).

## What the queries say today (autocomplete, 18 December, US/English)

- **GTA 6 is a five-query page.** "release date and time", "release date pc", "release date
  and price", "editions comparison / difference / price", "platforms pc / switch 2" are all
  typed, and the body answers every one of them without naming any of them in a heading. The
  PC question is the biggest of them and the competition is entirely speculation (IGN, VGC,
  Hypebeast, ScreenRant): a page whose answer is "none announced, and here is what would
  settle it" is the only honest one in that set.
- **Path of Exile 2's typed variants are all "player count" shapes** ("all platforms", "ps5",
  "vs diablo 4", "today", "right now", "steamdb"). The post answers the Steam count and
  explains the gap to Grinding Gear's 958,000; it does not answer "vs diablo 4", and that is
  a second post if the numbers stay interesting.
- **Metroid's top variant is still "special edition"**, which the new title now carries, and
  "metroid ravenous amiibo release date" is typed separately. The amiibo section is the place
  to answer it if the date is knowable.

## Parked, and why it matters to the link rule

The shader guide has no slot: it competes with the live stutter guide for one query. Nothing
in this pass changes that. When it does publish, two things go with it in the same change:
the live stutter guide's "Shader compilation stutter, and what changed in 2026" H2 becomes one
sentence and a link, and the lane-guides row moves the shader subjects onto the new guide.

## Tonight's slot

No draft in the repo for 19:00 as of 10:15 IST, so no query or title to measure. The standing
file says the row is written before the title is set, not after.

## What I could not check

- **The Google SERP itself.** The competition section is our search tool's result set, read
  today, and says so. No signed-in SERP read.
- **Search Console.** Still no performance data; autocomplete is a demand signal, and no
  volume figure is claimed anywhere.
- **Index state.** The 16 December capture read 0 of 3; today's URL Inspection is the
  analyst's evening capture.
- **Whether the desk can make live edits at all.** The update route exists
  (`provider.updatePost`); the credentials do not sit with the desk (queue item 21).

## Where the branch is

`desk/seo-setve`, rebased on `origin/main` (3f0af73). This box cannot push (queue item 21), so
the commit goes to `/downloads` as a `git format-patch` file for the platform agent to apply.
