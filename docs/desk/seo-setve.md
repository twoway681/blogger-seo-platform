# The Setve Guides SEO desk: target queries, titles, and the links each post owes

Owner: SEO editor (branch `desk/seo-setve`). Written 17 December 2026, updated 18 December.
This is the standing file for **Setve Guides**, not the AI desk: the AI desk's equivalent is
`docs/desk/seo.md` and its numbers are about `blogsmithai.blogspot.com`. Every figure below
is about `setveguides.blogspot.com` (Blogger id `4543694613019531946`).

The morning pass updates this file in place and records the change at the bottom. I do not
publish and I do not change a published URL.

## 0. The three checks, and where each number comes from

1. **The title.** 30 to 60 characters *and* inside Google's 580px desktop result line at
   Arial 20px. The pixel budget is the harder of the two: a 59-character title of wide
   letters can fill the line, and a 62-character title can fit the pixels while breaking the
   character rule. Both are measured, never estimated, with `server/seo/serp.js`.
2. **The target query.** It must be a phrase people actually type, and it must appear in the
   title, the first paragraph and at least one H2 or H3 (`server/seo/analyzer.js` checks all
   three). Demand evidence here is **Google autocomplete**, read from Google's suggest
   endpoint (US, English) on the date given. It is a demand *signal*, not a volume figure,
   and no volume claim is made anywhere in this file. Search Console still has nothing to
   read: 0 of the three URLs live on 16 December were indexed, and there is no performance
   data yet.
3. **The internal links.** Every gaming news post carries one in-body link to the guide that
   explains its subject, and every guide links to the news posts that illustrate it
   (`docs/gaming-lane.md`). Only a link before the `Sources` heading counts. The injected
   "Related reading" block, the lane line and the Gaming hub page do not count.

Measure the whole blog with:

```
node scripts/desk/seo-setve.mjs            # every live post against its target query
node scripts/desk/seo-setve.mjs --json     # machine-readable
node scripts/desk/seo-setve.mjs "A title" "a query"
```

It exits 1 when a live post overflows the result line, breaks the 30-60 rule, misses a
keyword placement, or carries no in-body link to another post. The target query per live post
lives in the `TARGETS` table at the top of that script; when §2 below changes a query, change
it there in the same commit.

## 1. Live posts, measured 18 December 10:15 IST

Six posts. Four were published on 16 December Pacific time, the Path of Exile 2 post at 19:21
IST on 17 December, and the GTA 6 page at 09:02 IST today. Read from the blog's Atom feed;
the 09:00 IST slot shows as the previous evening on the page, per
`docs/blogger-api-gotchas.md`.

| Post | ch | px | Title | Query in title / lede / H2 | In-body post links | Verdict |
| --- | --- | --- | --- | --- | --- | --- |
| GTA 6: Release Date, Platforms, Editions and What Is Confirmed | 62 | 578 | fits px, **over 60 ch** | yes / **no** / **no** | 1 (Squadron 42) | **three placement failures, §3.1** |
| Path of Exile 2 Player Count: Why It Is Fourth on Steam | 55 | 494 | fits | yes / yes / yes | **0** | **fails the link rule, §4** |
| Squadron 42 release date: 30 June 2027, PC and VR at launch | 59 | 560 | fits | yes / yes / yes | 1 (Metroid page) | passes; the 17 Dec link fix landed |
| Metroid Ravenous: Release Date, Special Edition and amiibo | 58 | 541 | fits | yes / **no** / yes | 2 (Squadron 42, stutter guide) | retitle landed; **the short-answer block dropped the keyword from the lede** |
| The Oblivion Remastered performance fix is a community mod | 58 | 554 | fits | yes / yes / yes | 1 (stutter guide) | passes |
| Why does my game stutter when the fps counter says 60? | 54 | 515 | fits | yes / yes / yes | 1 (Oblivion post) | passes |

Three of six now fail a check, and none of the three is a writing problem: one is a title a
few characters too long, one is a missing link, and one is a side effect of the short-answer
block added to the Metroid page on 18 December. All three fixes are one line each.

What each was measured against: GTA 6 `gta 6 release date`; Path of Exile 2 `path of exile 2
player count`; Squadron 42 `squadron 42 release date`; Metroid Ravenous `metroid ravenous
release date`; Oblivion `oblivion remastered performance fix`; the stutter guide `why does my
game stutter`, the typed head. The plan's original target for that guide, "why does my game
stutter when it shows 60 fps", is not a phrase the endpoint returns; the head is, and the
live title carries it.

What moved since yesterday, and by whom: the Squadron 42 post now links the Metroid page and
the Metroid page links back (both editor edits on live posts, no URL moved), and the Metroid
page carries the proposed title. Both link directions the desk owed are now closed.

Two things did not move. The Oblivion post and the stutter guide still carry no "Related
reading" block while the other four posts do; both were hand-edited on 16 December, so the
edit may have dropped it. Not mine to fix, and the platform owner should know, because it
removes the only automatic link those posts get.

## 2. Target query per planned post, with the typed variants behind it

Autocomplete read 18 December 2026, US/English, unless the row says otherwise. "Typed
variants" are what the endpoint returned for the stem; the target query is the phrase the
post is written against.

| Slot | Post | Target query | What people type | Title (ch / px) |
| --- | --- | --- | --- | --- |
| 18 Dec 09:00 (live) | GTA 6 release date, platforms, editions | `gta 6 release date` | gta 6 release date and time, release date pc, release date and price, release date ps5, release date delayed, release date disc; plus "gta 6 pc release date", "gta 6 price", "gta 6 editions comparison / difference / price", "gta 6 platforms pc / switch 2" | live: 62 / 578 (**fails 30-60**). Proposed: GTA 6: Release Date, Platforms, Editions and the PC Question (60 / 559) |
| 17 Dec 19:00 (live) | Path of Exile 2 on Steam | `path of exile 2 player count` | player count all platforms, ps5, vs diablo 4, today, right now, steamdb, current player count, live player count | live and as proposed: Path of Exile 2 Player Count: Why It Is Fourth on Steam (55 / 494) |
| 17 Dec 09:00 (live) | Squadron 42 release date | `squadron 42 release date` | release date, release date ps5, release date xbox, release date 2027, release date steam, release date console, plus the bare stem's "squadron 42 ps5" and "squadron 42 price" | keep the live title (59 / 560); it carries the query at the front |
| parked, no slot (draft) | Shader compilation stutter guide | `shader compilation stutter` | shader compilation stutter, shader compilation stutter fix, shader compilation stutter reddit, shader compilation lag, compiling shaders meaning, shader compilation stutter killer | keep "What is shader compilation stutter, and why it hits PC" (54 / 472); two H2s change, §3.2 |
| next guide | Which graphics settings cost the most frames | `which graphics settings affect performance` | which graphics settings affect performance, which graphics settings affect performance the most, which graphics settings are cpu intensive, which graphics settings are gpu intensive, which graphics settings affect cpu | Which Graphics Settings Affect Performance Most? Start Here (59 / 552) |
| next page | Forza Horizon 6 on PS5 | `forza horizon 6 ps5 release date` | ps5 release date, ps5 price, ps5 physical copy, ps5 disc, ps5 file size, ps5 pro, ps5 premium edition | Forza Horizon 6 PS5: Release Date, Price, Disc and File Size (60 / 546), only if the page answers disc and file size; otherwise Forza Horizon 6 on PS5: Release Date, Price and Editions (56 / 518) |
| third page | Vampire Survivors: Final Update | `vampire survivors final update` | vampire survivors final update, vampire survivors terraria, vampire survivors update, vampire survivors final dlc | Vampire Survivors Final Update: Terraria, February 2027 (55 / 505) |
| live, retitle | Metroid Ravenous page | `metroid ravenous release date` | metroid ravenous special edition, release date, direct, amiibo, special edition preorder, preorder bonus, switch 1, switch 2 | landed 18 Dec: Metroid Ravenous: Release Date, Special Edition and amiibo (58 / 541) |

**Today's 19:00 slot has no draft in the repo as of 10:15 IST**, so it has no row. When it
lands, the query comes from autocomplete that morning and the row is written before the
title is set, not after.

Three query findings that change what gets written, not just how it is titled:

- **The shader guide's target was `what is shader compilation stutter`. Nobody types "what
  is".** The endpoint returns no "what is" variant for the stem; it returns "shader
  compilation stutter", "…stutter fix", "…lag", "compiling shaders meaning". The draft's
  title and lede already carry the head phrase, so only the plan's wording was wrong.
- **Guide 3's target was `which graphics settings cost the most fps`, which is the wording
  of an article, not of a search.** The typed forms are "which graphics settings affect
  performance", "…affect performance the most", and the CPU/GPU variants. The title has to
  carry "affect performance", and the page wants H2s for the CPU-intensive and GPU-intensive
  splits, because those are separate typed questions.
- **GTA 6 is a five-query page, not one.** The page is built on the release date, but the
  demand around it is "pc release date", "price", "editions comparison" and "platforms pc /
  switch 2". The body already answers all four (there is no PC version; two editions, listed
  at 79.99 and 99.99 USD on 17 December by two storefronts; two consoles and Xbox Cloud).
  None of it is in a heading, which is the cheapest traffic on the page going unclaimed.

Two more, on the live pages:

- **The Metroid page's title now carries "special edition"**, the game's most-typed variant,
  which the old title missed. The URL did not move. Its H2 for the Direct already carries
  "Metroid Ravenous Direct", another typed phrase.
- **The Squadron 42 post answers two typed questions under a heading that does not name
  them.** "What the announcement did not settle" answers "is Squadron 42 coming to PS5" (no
  console version announced) and "squadron 42 price" (unannounced, no figure on the Steam
  listing). Renaming that H2 to `Is Squadron 42 coming to PS5, and what will it cost?` puts
  both phrases in a heading the body already answers.

## 3. Titles: what is measured, and the three proposals

Every title above was measured with `serp.js`, not estimated. Three results worth keeping:

### 3.1 GTA 6: 62 characters, 578px, and it fits the line

The live title is inside the pixel budget by two pixels and outside the character rule by
two characters. Neither number can be estimated, which is why both are measured: at 62
characters of this letter mix Google shows the whole title, and the desk's own 30-60 rule
still fails it. The proposal keeps every word of the live title's payload except the last
clause and adds the typed question:

- `GTA 6: Release Date, Platforms, Editions and the PC Question` - 60 characters, 559px.
- Fallback if the editor would rather not promise the PC angle:
  `GTA 6: Release Date, Platforms and Editions, Confirmed` - 54 characters, 505px.

Two body lines go with it, because the analyzer checks the lede and an H2 as well, and the
page currently fails both:

- **Lede, first sentence:** "Grand Theft Auto VI is out. It released on 19 November 2026…"
  becomes "GTA 6 is out. The GTA 6 release date was 19 November 2026 for PlayStation 5 and
  Xbox Series X|S, and Rockstar has announced no other platform." No new claim: both facts
  are already in the body and sourced there.
- **H2:** `What is confirmed, and by whom` becomes `GTA 6 release date: what is confirmed, and
  by whom`. The section already opens with the date.

### 3.2 The shader guide's H2s

The draft carries the keyword in the title and the lede and in no heading. Two one-line
renames fix it without touching the prose: `How to tell it apart from the other stutters`
becomes `Shader compilation stutter or something else? How to tell`, and `What the compiling
shaders screen is doing` becomes `What the compiling shaders screen does` (the typed variant
there is "compiling shaders meaning"). The guide is parked, so this waits with it.

### 3.3 The one candidate that fails a rule

The first Path of Exile 2 candidate I wrote, "Path of Exile 2 Player Count: Fourth on Steam,
Six Days After 1.0", is 65 characters and 581px: it overflows the 580px line by one pixel and
breaks the 60-character rule. The rewrite the tool then suggests ("…Fourth on Steam, Six Days
After") drops the year and reads worse than writing a shorter title by hand. The published
title is the 55-character version.

Nothing in this section is applied by me. Titles on live posts are the editor's to change,
and a change is one field with no URL move.

## 4. Internal links: what each post owes, and the exact fix

Checked against the live feed on 18 December 10:15 IST, counting only links before `Sources`.

| Post | Owes | State | The change |
| --- | --- | --- | --- |
| Squadron 42 (news, live) | one in-body link to a post on this blog | **done 17 Dec**: Metroid page | none |
| Metroid Ravenous page (guide, live) | one in-body link to the news post that illustrates it | **done 17 Dec**: Squadron 42, plus the stutter guide | none |
| GTA 6 page (news, live today) | one in-body link to a post on this blog | done: Squadron 42, in "Open questions" | none |
| Path of Exile 2 (news, live) | a link to the piece that explains its subject | **none** | The subject is a player count, and no page explains how those are counted, so the only honest link is a stand-in: in "What the numbers do not tell you", hang the guide on "how the game runs on a given machine" and link the stutter guide. Say in the note that it is a stand-in. |
| Oblivion Remastered (news, live) | the guide that explains its subject | done: stutter guide, in body | none |
| Stutter guide (guide, live) | the news post that illustrates it | done: Oblivion, in body | none |
| Shader guide (draft, parked - no slot) | a news post that illustrates it | draft links the stutter guide (a guide, not news) | At publish, add one in-body link to the Oblivion post on the sentence about frame times after a district loads. If a Path of Exile 2 or GTA 6 piece discusses launch stutter, that post too. |
| Shader guide, and the live stutter guide | one page per query | both would carry "shader compilation stutter" | The guides handover's condition stands: when the shader guide publishes, the live stutter guide's "Shader compilation stutter, and what changed in 2026" H2 becomes one sentence and a link to the new page, and `data/lane-guides.json` moves `shader compilation` / `shader` off the `stutter-60fps` row onto the new guide's row. |

The Path of Exile 2 stand-in satisfies the shape rule and not the mechanism rule: a reader
who follows it lands on a page about diagnosing stutter, which is adjacent to "how the game
runs on a given machine" and not the same question. The mechanism gap closes when the
player-count guide in §7 exists.

## 5. The competition, as observed on 18 December 2026

Read through our own search tool on 18 December, in the order it returned them. **This is not
a signed-in Google SERP read**, so treat the order as indicative and not as a rank. Nothing
here is a claim about our own position; that comes from Search Console when it has data. The
17 December reads for the queries below are unchanged and still stand.

| Query | Top of the result set | What it means for us |
| --- | --- | --- |
| `gta 6 release date` | Rockstar's own "Out Now" page, the Rockstar Store, PlayStation support, Rockstar's launch announcement, Xbox's store page, USA Today's launch live blog, Red Bull ("release date, platforms, editions and PC news"), Take-Two's investor release | The publisher and the platform holders own the head. Red Bull already runs almost our exact title, which is an argument for the PC clause in §3.1 rather than a fifth synonym for "release date". |
| `gta 6 pc release date` | IGN, VGC ("is it coming to PC"), Hypebeast, Sportskeeda, PCMag, ScreenRant, VGC again (a report that a PC build arrives before the end of March 2027), Easymode Hub | Every result is speculation or a report. A page whose answer is "none announced, and here is what would settle it" is the only honest one in the set, and it is one H2 away from competing for it. |
| `path of exile 2 player count` | steamcharts.com, tracker.gg, Polygon (1.0 launch), steamdata.gg, steamstatistics, sensortower, mmo-population, gamedata.live | Unchanged from 17 December: the live trackers own the query. The post is the dated reading and the reason, not a chart. |

## 6. What I could not check

- **The Google SERP itself.** No signed-in SERP read this pass; §5 is our search tool's
  result set and says so. If someone can read the live SERP, the two that matter most are
  `gta 6 pc release date` and `path of exile 2 player count`.
- **Search Console query data.** The property has no performance data yet. Autocomplete is a
  demand signal and no volume figure is claimed anywhere in this file.
- **Today's index state.** The 16 December capture read 0 of 3; the 17 December capture and
  today's URL Inspection are the analyst's evening work, not this pass.
- **Tonight's 19:00 piece.** No draft in the repo at 10:15 IST, so no query or title to
  measure.
- **Whether the live-post edits can be made from the desk.** The platform's update route
  exists now (`provider.updatePost`), but the desk does not hold the credentials (queue item
  21), so the three edits in §3.1 and §4 are written to be pasted by whoever does.

## 7. Gaps the queries point at (the editor's call, not mine)

Two subjects the desk writes about have no page explaining the mechanism, so the posts about
them have nothing to link:

- **Player counts and charts.** Two posts now lean on Steam charts (Path of Exile 2, and the
  GTA 6 page's Circana numbers), and the typed queries ("steam charts", "player count",
  "steam numbers") are asking how those numbers are counted: concurrent against peak, players
  against owners, Steam against all platforms. The Path of Exile 2 post answers it in prose
  inside one section; it belongs on a page of its own.
- **Dated release announcements.** The desk now has three (Metroid, Squadron 42, GTA 6) and
  no page on what a date announcement does and does not settle. A guide along those lines
  would give every future release post a mechanism link.

Neither is mine to add: the guide queue is the editor's, and a new guide is a slot.

## Change log

| Date | Change |
| --- | --- |
| 17 Dec 2026, 10:20 IST | File created. Four live posts measured; all fit the result line. Squadron 42 flagged with no in-body post link. Target queries set for the 19:00 piece, the shader guide, guide 3 and the three evergreen pages, from autocomplete read that day. Two query corrections recorded (shader guide, guide 3). `scripts/desk/seo-setve.mjs` added as the measuring and audit tool. |
| 18 Dec 2026, 10:15 IST | Six live posts measured. The two 17 December link fixes and the Metroid retitle landed; both link directions closed. Three failures opened: GTA 6's title (62 ch, and the keyword is in neither the lede nor an H2), Path of Exile 2's missing in-body link, and the Metroid page's lede, which the new short-answer block left without the keyword. GTA 6 and Path of Exile 2 added to the script's target queries and to §2, with today's autocomplete. Shader guide recorded as parked with no slot. |
