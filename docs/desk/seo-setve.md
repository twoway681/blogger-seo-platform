# The Setve Guides SEO desk: target queries, titles, and the links each post owes

Owner: SEO editor (branch `desk/seo-setve`). Written 17 December 2026, updated 19 December.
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
   title, the first paragraph and at least one H2 or H3. Two checks, not one, because the
   analyzer and this desk's measuring tool disagree on how to match:
   - `server/seo/analyzer.js`, which scores a post at publish, tests the **exact phrase**:
     `text.toLowerCase().includes(keyword)`. A keyword in the title is a **fail** when absent;
     in the first paragraph or a heading it is a warn.
   - `serp.containsQuery` (used by `scripts/desk/seo-measure.mjs` and this desk's script)
     also passes when every content word is present, in any order.

   The exact phrase is the stricter and the one that matters at publish, so the script now
   prints both. **A colon splits the exact phrase**, which matters because this desk's house
   title style is `Brand: Payload`: "GTA 6: Release Date, Platforms…" does not contain the
   phrase "gta 6 release date". §3.4 is the fix.

   Demand evidence is **Google autocomplete**, read from Google's suggest endpoint (US,
   English) on the date given. It is a demand *signal*, not a volume figure, and no volume
   claim is made anywhere in this file. Search Console still has nothing to read: 0 of the
   three URLs live on 16 December were indexed, and there is no performance data yet.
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

It exits 1 when a live post overflows the result line, breaks the 30-60 rule, misses the
exact query phrase in title, lede or an H2, or carries no in-body link to another post. The
target query per live post lives in the `TARGETS` table at the top of that script; when §2
changes a query, change it there in the same commit.

## 1. Live posts, measured 19 December 10:15 IST

Eight posts. Four from 16 December, then one a slot since: Path of Exile 2 (17 Dec 19:21),
GTA 6 (18 Dec 09:02), Silksong Sea of Sorrow (18 Dec 19:29), Marathon (19 Dec 09:05). Read
from the blog's Atom feed; the 09:00 IST slot shows as the previous evening on the page, per
`docs/blogger-api-gotchas.md`.

| Post | ch | px | Query, exact phrase: title / lede / H2 | In-body post links | Verdict |
| --- | --- | --- | --- | --- | --- |
| Marathon Free Starter Edition: What Bungie Has Said | 51 | 476 | yes / **no** / **no** | 1 (Silksong) | **keyword not in the lede or a heading** |
| Hollow Knight Silksong: Sea of Sorrow Is Free - What It Adds | 60 | 541 | yes / yes / yes | 2 (PoE2, GTA 6) | passes |
| GTA 6: Release Date, Platforms, Editions and the PC Question | 60 | 559 | **no** / yes / yes | 1 (Squadron 42) | **the colon splits the phrase, §3.4** |
| Path of Exile 2 Player Count: Why It Is Fourth on Steam | 55 | 494 | yes / yes / yes | 1 (stutter guide, stand-in) | passes |
| Squadron 42 release date: 30 June 2027, PC and VR at launch | 59 | 560 | yes / yes / yes | 1 (Metroid page) | passes |
| Metroid Ravenous: Release Date, Special Edition and amiibo | 58 | 541 | **no** / yes / yes | 2 (Squadron 42, stutter guide) | **the colon splits the phrase, §3.4** |
| The Oblivion Remastered performance fix is a community mod | 58 | 554 | yes / yes / yes | 1 (stutter guide) | passes |
| Why does my game stutter when the fps counter says 60? | 54 | 515 | yes / **no** / **no** | 1 (Oblivion post) | **keyword choice, §3.5** |

Every title fits the result line and the 30-60 rule. Four posts fail a placement or link
check, and all four are one-line fixes.

What each was measured against: Marathon `marathon free starter edition`; Silksong `sea of
sorrow`; GTA 6 `gta 6 release date`; Path of Exile 2 `path of exile 2 player count`; Squadron
42 `squadron 42 release date`; Metroid `metroid ravenous release date`; Oblivion `oblivion
remastered performance fix`; the stutter guide `why does my game stutter`.

What moved since yesterday, and by whom: the GTA 6 title, lede and H2 are as proposed, the
Path of Exile 2 post now links the stutter guide on "how the game runs on a given machine"
with the stand-in stated, and the Metroid lede carries the exact phrase again. All three of
yesterday's fixes landed and I re-measured them on the live feed.

## 2. Target query per planned post, with the typed variants behind it

Autocomplete read 19 December 2026, US/English, unless the row says otherwise. "Typed
variants" are what the endpoint returned for the stem; the target query is the phrase the
post is written against.

| Slot | Post | Target query | What people type | Title (ch / px) |
| --- | --- | --- | --- | --- |
| 19 Dec 09:00 (live) | Marathon free Starter Edition | `marathon free starter edition` | marathon free to play, marathon free starter edition, marathon free weekend, marathon free edition, marathon free to play december; from the bare "marathon bungie" stem: player count, update, release date | live: Marathon Free Starter Edition: What Bungie Has Said (51 / 476). The title is right; the lede and one H2 need the phrase, §3.2 |
| 18 Dec 19:00 (live) | Silksong: Sea of Sorrow | `sea of sorrow` | sea of sorrow release date, bosses, walkthrough, map, patch notes, secret boss; silksong sea of sorrow + the same; silksong update sea of sorrow | live: Hollow Knight Silksong: Sea of Sorrow Is Free - What It Adds (60 / 541) |
| 18 Dec 09:00 (live) | GTA 6 release date, platforms, editions | `gta 6 release date` | gta 6 release date and time, release date pc, release date and price, release date ps5, release date disc; gta 6 pc release date, gta 6 price, gta 6 editions comparison / price, gta 6 platforms pc / switch 2 | re-case to put the phrase before the colon: GTA 6 release date: Platforms, Editions and the PC Question (59 / 543), §3.4 |
| 17 Dec 19:00 (live) | Path of Exile 2 on Steam | `path of exile 2 player count` | player count all platforms, ps5, vs diablo 4, today, right now, steamdb, current player count, live player count | Path of Exile 2 Player Count: Why It Is Fourth on Steam (55 / 494) |
| 17 Dec 09:00 (live) | Squadron 42 release date | `squadron 42 release date` | release date, release date ps5, release date xbox, release date 2027, release date steam, release date console, plus the bare stem's "squadron 42 ps5" and "squadron 42 price" | keep the live title (59 / 560); it carries the query at the front |
| parked, no slot (draft) | Shader compilation stutter guide | `shader compilation stutter` | shader compilation stutter, shader compilation stutter fix, shader compilation stutter reddit, shader compilation lag, compiling shaders meaning, shader compilation stutter killer | keep "What is shader compilation stutter, and why it hits PC" (54 / 472); two H2s change, §3.5 |
| next guide | Which graphics settings cost the most frames | `which graphics settings affect performance` | which graphics settings affect performance, which graphics settings affect performance the most, which graphics settings are cpu intensive, which graphics settings are gpu intensive, which graphics settings affect cpu | Which Graphics Settings Affect Performance Most? Start Here (59 / 552) |
| next page | Forza Horizon 6 on PS5 | `forza horizon 6 ps5 release date` | ps5 release date, ps5 price, ps5 physical copy, ps5 disc, ps5 file size, ps5 pro, ps5 premium edition | Forza Horizon 6 PS5: Release Date, Price, Disc and File Size (60 / 546), only if the page answers disc and file size; otherwise Forza Horizon 6 on PS5: Release Date, Price and Editions (56 / 518) |
| third page | Vampire Survivors: Final Update | `vampire survivors final update` | vampire survivors final update, vampire survivors terraria, vampire survivors update, vampire survivors final dlc | Vampire Survivors Final Update: Terraria, February 2027 (55 / 505) |
| live | Metroid Ravenous page | `metroid ravenous release date` | metroid ravenous special edition, release date, direct, amiibo, special edition preorder, preorder bonus, switch 1, switch 2 | re-case: Metroid Ravenous release date: Special Edition and amiibo (57 / 525), §3.4 |

**Today's 19:00 slot has no draft in the repo as of 10:15 IST**, so it has no row. When it
lands, the query comes from autocomplete that morning and the row is written before the
title is set, not after.

Four query findings that change what gets written, not just how it is titled:

- **The shader guide's target was `what is shader compilation stutter`. Nobody types "what
  is".** The endpoint returns no "what is" variant for the stem; it returns "shader
  compilation stutter", "…stutter fix", "…lag", "compiling shaders meaning". The draft's
  title and lede already carry the head phrase, so only the plan's wording was wrong.
- **Guide 3's target was `which graphics settings cost the most fps`, which is the wording
  of an article, not of a search.** The typed forms are "which graphics settings affect
  performance", "…affect performance the most", and the CPU/GPU variants.
- **GTA 6 is a five-query page, not one**, and Marathon is a disambiguation problem: "marathon
  starter edition" returns running plans and starter kits, and only "marathon free …" returns
  the game. Both titles already handle it (GTA 6 by naming the console editions, Marathon by
  naming Bungie); the headings are where the remaining demand sits.
- **Silksong's demand is walkthrough-shaped** ("bosses", "walkthrough", "map", "memory
  lockets", "bell puzzle"), not news-shaped. The post answers the news questions ("is it
  free", "what is in it", "what the patch changed") and should not chase the walkthrough
  queries; those belong to a different page and probably to someone else.

## 3. The fixes, measured

### 3.1 What is already right

Every live title fits both rules, and three of the four posts published since 17 December
carry the exact query phrase in title, lede and an H2. The two problems below are the
house-style colon and one keyword choice, not writing.

### 3.2 Marathon: the phrase is in the title and nowhere else

The title carries `Marathon Free Starter Edition` exactly. The lede says "Marathon's free
Starter Edition is real", and no H2 carries the phrase, so the analyzer scores the lede and
the heading as misses. Two one-line edits:

- **Lede:** "Marathon's free Starter Edition is real, and Bungie has dated it…" becomes "The
  Marathon Free Starter Edition is real, and Bungie has dated it…". Bungie's own announcement
  is titled "Marathon Free Starter Edition Announcement", so the capitalised product name is
  theirs, not ours.
- **H2:** `What the free edition gives you, in Bungie's words` becomes `What the Marathon Free
  Starter Edition gives you, in Bungie's words`.

### 3.3 Silksong: nothing to change

`sea of sorrow` is the typed head, and it is in the title, the lede and an H2 exactly. The
two in-body links are real readers' links (the player-count post for the Steam numbers, the
GTA 6 page for the release-tracking form). The one thing it lacks is a guide, §4.

### 3.4 The colon, which is a house-style problem and not a one-post problem

The analyzer tests `includes()` on the exact phrase. This desk's titles are `Brand: Payload`,
so a keyword that spans the colon never matches the title, and keyword-in-title is a **fail**
at publish, not a warn. Two live posts are affected and both have a measured fix that keeps
the title's shape and its payload:

| Post | Now (exact phrase absent) | Re-case (exact phrase present) |
| --- | --- | --- |
| GTA 6 | GTA 6: Release Date, Platforms, Editions and the PC Question (60 / 559) | GTA 6 release date: Platforms, Editions and the PC Question (59 / 543) |
| Metroid | Metroid Ravenous: Release Date, Special Edition and amiibo (58 / 541) | Metroid Ravenous release date: Special Edition and amiibo (57 / 525) |

The rule for new posts: **put the query before the colon, or set the focus keyword to the part
before it.** "GTA 6: Release Date…" with the keyword `gta 6` also passes, and that is the
right choice when the head term is the target and the modifier is decoration.

### 3.5 The stutter guide's keyword

Measured against `why does my game stutter`, the phrase is in the title and in neither the
lede nor an H2 ("A game stutter at a solid 60 fps…"). Measured against `game stutter`, it is
in all three: title, lede, and the H2 "How do you tell a game stutter from a low frame rate?".
So the fix is the keyword field, not the copy: set it to `game stutter`, which is also the
phrase the analyzer counts for density. `why does my game stutter` stays the title's job.

### 3.6 The shader guide's H2s, when it publishes

The draft carries `shader compilation stutter` in the title and the lede and in no heading.
Two one-line renames fix it: `How to tell it apart from the other stutters` becomes `Shader
compilation stutter or something else? How to tell`, and `What the compiling shaders screen is
doing` becomes `What the compiling shaders screen does` (the typed variant there is "compiling
shaders meaning"). The guide is parked, so this waits with it.

Nothing in this section is applied by me. Titles and bodies on live posts are the editor's to
change, and a change is one field with no URL move.

## 4. Internal links: what each post owes, and the exact fix

Checked against the live feed on 19 December 10:15 IST, counting only links before `Sources`.

| Post | Owes | State | The change |
| --- | --- | --- | --- |
| Squadron 42 (news, live) | a link to a post on this blog | done: Metroid page | none |
| Metroid page (guide, live) | a link to the news post that illustrates it | done: Squadron 42, plus the stutter guide | none |
| GTA 6 page (live) | a link to a post on this blog | done: Squadron 42 | none |
| Path of Exile 2 (news, live) | the piece that explains its subject | stand-in: stutter guide, labelled as a stand-in | none until the player-count guide exists |
| Oblivion Remastered (news, live) | the guide that explains its subject | done: stutter guide | none |
| Stutter guide (guide, live) | the news post that illustrates it | done: Oblivion | none |
| **Marathon (news, live today)** | **the guide that explains its subject** | **none: its only link is to the Silksong post** | No guide covers "what free means" (free weekend, free-to-play, free starter edition, free expansion). The honest link is the guide in §7; until it exists, the post carries a news-to-news link and the gap is recorded, not papered over. |
| **Silksong (news, live)** | **the guide that explains its subject** | **none: links PoE2 and GTA 6, both news** | Same gap: a free expansion is the same "what free means" subject as Marathon. One guide closes both. |
| Shader guide (draft, parked) | a news post that illustrates it | draft links the stutter guide (a guide, not news) | At publish, add one in-body link to the Oblivion post on the sentence about frame times after a district loads. |
| Shader guide and the live stutter guide | one page per query | both would carry "shader compilation stutter" | When the shader guide publishes, the live guide's shader H2 becomes one sentence and a link, and `data/lane-guides.json` moves the shader subjects onto the new row. |

**The structural finding of the day: two of eight live posts link no guide at all**, and both
are the two newest. The desk has published five news posts in four days and has one guide and
two evergreen pages, so news-to-news links are standing in for mechanism links. That is the
lane rule passing on shape and failing on purpose.

## 5. The competition, as observed on 19 December 2026

Read through our own search tool on 19 December, in the order it returned them. **This is not
a signed-in Google SERP read**, so treat the order as indicative and not as a rank. Nothing
here is a claim about our own position; that comes from Search Console when it has data. The
17 and 18 December reads for the other queries are unchanged and still stand.

| Query | Top of the result set | What it means for us |
| --- | --- | --- |
| `marathon free starter edition` | Bungie's own announcement, Dot Esports, Twisted Voxel, Kotaku, Pixel Herald, a Kuliz "open play week" page, Steam news, PlayStation Universe | The publisher's page and the trades own it. Our edge has to be the two questions they leave: what "free" keeps and what it does not, and what happens to the copy you already own. The post's "What Bungie has not said" section is the differentiator. |
| `sea of sorrow` | Team Cherry's own "Now Available" post, Wikipedia, The Verge's review, Game8's walkthrough, Polygon's "how to start", the wiki, Neoseeker, Nintendo Life's review | Walkthrough and review intent, and we are neither. The post's "is it free, what is in it, what the patch changed" angle is the only part of the set nobody covers in one place, and it is what the title says. Do not chase "bosses" or "map". |

## 6. What I could not check

- **The Google SERP itself.** No signed-in SERP read this pass; §5 is our search tool's
  result set and says so.
- **Search Console query data.** The property has no performance data yet. Autocomplete is a
  demand signal and no volume figure is claimed anywhere in this file.
- **Today's index state.** The 16 December capture read 0 of 3; every capture since is the
  analyst's, not this pass.
- **Tonight's 19:00 piece.** No draft in the repo at 10:15 IST, so no query or title to
  measure.
- **The focus keyword stored on live posts.** I do not have the ledger's publish records here,
  so §2's queries are the desk's chosen targets for each page, and §3.4 and §3.5 are what the
  analyzer would score if those were the keywords. If a post's stored keyword differs, the
  re-case still holds and the keyword advice may not.

## 7. Gaps the queries point at (the editor's call, not mine)

Three subjects the desk writes about have no page explaining the mechanism, so the posts about
them have nothing to link:

- **What "free" means.** Three posts in four days turn on it: Path of Exile 2's free-to-play
  launch, Silksong's free expansion, Marathon's free Starter Edition. The typed variants are
  there ("marathon free to play", "marathon free weekend", "silksong dlc release date"), and
  the distinction (free weekend, free-to-play, free starter edition, free expansion, free
  upgrade) is the one thing every one of those posts has to explain in a paragraph. One guide
  closes the link gap on two live posts today and on the next one the desk writes.
- **Player counts and charts.** Two posts lean on Steam charts (Path of Exile 2, Silksong) and
  one on Circana's dollar figures (GTA 6). The typed queries ("steam charts", "player count",
  "steam numbers") ask how those numbers are counted: concurrent against peak, players against
  owners, Steam against all platforms.
- **Dated release announcements.** The desk now has three (Metroid, Squadron 42, GTA 6) and no
  page on what a date announcement does and does not settle.

None of these is mine to add: the guide queue is the editor's, and a new guide is a slot.

## Change log

| Date | Change |
| --- | --- |
| 17 Dec 2026, 10:20 IST | File created. Four live posts measured; all fit the result line. Squadron 42 flagged with no in-body post link. Target queries set for the 19:00 piece, the shader guide, guide 3 and the three evergreen pages, from autocomplete read that day. Two query corrections recorded (shader guide, guide 3). `scripts/desk/seo-setve.mjs` added as the measuring and audit tool. |
| 18 Dec 2026, 10:15 IST | Six live posts measured. The two 17 December link fixes and the Metroid retitle landed; both link directions closed. Three failures opened: GTA 6's title (62 ch, keyword in neither lede nor an H2), Path of Exile 2's missing in-body link, the Metroid lede without the keyword. All three fixed by the editor on 18 December. |
| 19 Dec 2026, 10:15 IST | Eight live posts. The script now prints the exact-phrase check the publish analyzer runs beside the token check, which surfaced the colon problem in §3.4 and the stutter guide's keyword in §3.5. Two new posts measured (Marathon, Silksong) and added to the script's targets. New finding: two of eight posts link no guide, and the guide that would close both is "what free means" (§7). |
