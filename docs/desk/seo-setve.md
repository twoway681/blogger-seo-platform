# The Setve Guides SEO desk: target queries, titles, and the links each post owes

Owner: SEO editor (branch `desk/seo-setve`). Written 17 December 2026, 10:20 IST. This is the
standing file for **Setve Guides**, not the AI desk: the AI desk's equivalent is
`docs/desk/seo.md` and its numbers are about `blogsmithai.blogspot.com`. Every figure below
is about `setveguides.blogspot.com` (Blogger id `4543694613019531946`).

The morning pass updates this file in place and records the change at the bottom. I do not
publish and I do not change a published URL.

## 0. The three checks, and where each number comes from

1. **The title.** 30 to 60 characters *and* inside Google's 580px desktop result line at
   Arial 20px. The pixel budget is the harder of the two: a 59-character title of wide
   letters can fill the line, and a 63-character title can fit the pixels while breaking the
   character rule. Both are measured, never estimated, with `server/seo/serp.js`.
2. **The target query.** It must be a phrase people actually type, and it must appear in the
   title, the first paragraph and at least one H2 or H3 (`server/seo/analyzer.js` checks all
   three). Demand evidence here is **Google autocomplete**, read from Google's suggest
   endpoint (US, English) on 17 December 2026. It is a demand *signal*, not a volume figure,
   and no volume claim is made anywhere in this file. Search Console has nothing to read
   yet: the 16 December capture read 0 of the 3 URLs then live as indexed, and no
   performance data at all.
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

It exits 1 when a live post overflows the result line, breaks the 30-60 rule, or carries no
in-body link to another post. The target query per live post lives in the `TARGETS` table at
the top of that script; when §2 below changes a query, change it there in the same commit.

## 1. Live posts, measured 17 December 10:15 IST

Four posts, all published 16 December Pacific time (the 09:00 IST slot shows as the previous
evening on the page, per `docs/blogger-api-gotchas.md`). Read from the blog's Atom feed.

| Post | ch | px | Title | Query in title / lede / H2 | In-body post links | Verdict |
| --- | --- | --- | --- | --- | --- | --- |
| Squadron 42 release date: 30 June 2027, PC and VR at launch | 59 | 560 | fits | yes / yes / yes | **0** | **fails the link rule** |
| Metroid Ravenous release date, platforms and editions | 53 | 485 | fits | yes / yes / yes | 1 (stutter guide) | passes, but see §4 |
| The Oblivion Remastered performance fix is a community mod | 58 | 554 | fits | yes / yes / yes | 1 (stutter guide) | passes |
| Why does my game stutter when the fps counter says 60? | 54 | 515 | fits | yes / yes / yes | 1 (Oblivion post) | passes |

No Setve title overflows the result line and none breaks the 30-60 rule. That is the one
place this blog is healthier than the AI blog, where seven of thirteen titles overflow.

What each was measured against: Squadron 42 `squadron 42 release date`; Metroid Ravenous
`metroid ravenous release date`; Oblivion `oblivion remastered performance fix`; the stutter
guide `why does my game stutter`, which is the typed head. The plan's original target for
that guide, "why does my game stutter when it shows 60 fps", is not a phrase the endpoint
returns; the head is, and the live title carries it.

**The 09:00 post today, Squadron 42, has no in-body link to another post at all.** Its only
own-blog links are the hub page (a page, not a post) and the injected "Related reading" block
(Metroid page, stutter guide), which sits after `Sources` and does not count. On a four-post
blog that makes it the one post nothing points at from inside a body.

Also observed: the Oblivion post and the stutter guide carry **no "Related reading" block**
while the Metroid page and the Squadron 42 post do. Both of the former were hand-edited on
16 December, so the edit may have dropped it. Not mine to fix; the platform owner should
know, because it removes the only automatic link those posts get.

## 2. Target query per planned post, with the typed variants behind it

Autocomplete read 17 December 2026, US/English. "Typed variants" are what the endpoint
returned for the stem in the left column; the target query is the phrase I would write the
post against.

| Slot | Post | Target query | What people type | Proposed title (ch / px) |
| --- | --- | --- | --- | --- |
| 17 Dec 09:00 (live) | Squadron 42 release date | `squadron 42 release date` | release date, release date ps5, release date xbox, release date 2027, release date steam, release date console, plus the bare stem's "squadron 42 ps5" and "squadron 42 price" | keep the live title (59 / 560); it carries the query at the front |
| 17 Dec 19:00 (to be written) | Path of Exile 2 on Steam | `path of exile 2 player count` | path of exile 2 steam charts, path of exile 2 steam player count, path of exile 2 steam numbers, path of exile 2 1.0 stuttering | Path of Exile 2 Player Count: Why It Is Fourth on Steam (55 / 494). With the number, if the writer's source carries it: Path of Exile 2 Player Count: 569,104 and Fourth on Steam (57 / 527) |
| parked 18 Dec, no slot (draft) | Shader compilation stutter guide | `shader compilation stutter` | shader compilation stutter, shader compilation stutter fix, shader compilation stutter reddit, shader compilation lag, compiling shaders meaning, shader compilation stutter killer | keep "What is shader compilation stutter, and why it hits PC" (54 / 472); two H2s change, §3 |
| next guide | Which graphics settings cost the most frames | `which graphics settings affect performance` | which graphics settings affect performance, which graphics settings affect performance the most, which graphics settings are cpu intensive, which graphics settings are gpu intensive, which graphics settings affect cpu | Which Graphics Settings Affect Performance Most? Start Here (59 / 552) |
| next page | Forza Horizon 6 on PS5 | `forza horizon 6 ps5 release date` | ps5 release date, ps5 price, ps5 physical copy, ps5 disc, ps5 file size, ps5 pro, ps5 premium edition | Forza Horizon 6 PS5: Release Date, Price, Disc and File Size (60 / 546), only if the page answers disc and file size; otherwise Forza Horizon 6 on PS5: Release Date, Price and Editions (56 / 518) |
| third page | Vampire Survivors: Final Update | `vampire survivors final update` | vampire survivors final update, vampire survivors terraria, vampire survivors update, vampire survivors final dlc | Vampire Survivors Final Update: Terraria, February 2027 (55 / 505) |
| live, retitle | Metroid Ravenous page | `metroid ravenous release date` | metroid ravenous special edition, release date, direct, amiibo, special edition preorder, preorder bonus, switch 1, switch 2 | Metroid Ravenous: Release Date, Special Edition and amiibo (58 / 541). URL unchanged |

Three query findings that change what gets written, not just how it is titled:

- **The shader guide's target was `what is shader compilation stutter`. Nobody types "what
  is".** The endpoint returns no "what is" variant for the stem; it returns "shader
  compilation stutter", "…stutter fix", "…lag", "compiling shaders meaning". The draft's
  title and lede already carry the head phrase, so only the plan's wording was wrong. The
  title stays.
- **Guide 3's target was `which graphics settings cost the most fps`, which is the wording
  of an article, not of a search.** The typed forms are "which graphics settings affect
  performance", "…affect performance the most", and the CPU/GPU variants. The title has to
  carry "affect performance", and the page wants H2s for the CPU-intensive and GPU-intensive
  splits, because those are separate typed questions.
- **The Path of Exile 2 piece should be written against `path of exile 2 player count`, not
  against the chart itself.** The people searching want a number ("steam player count",
  "steam numbers", "steam charts"), and the top results are live trackers (§5). A dated
  figure with the week-on-week comparison is the one thing a tracker cannot give them, and
  it is what the 09:00 scan already has.

Two more, on the live pages:

- **The Metroid page's title carries "release date" but not "special edition",** which is the
  single most-typed variant for the game. The page already tracks the Special Edition's
  contents, so the retitle above costs nothing but a title field. It is the editor's call;
  the URL does not move.
- **The Squadron 42 post answers two typed questions under headings that do not name them.**
  "What the announcement did not settle" answers "is Squadron 42 coming to PS5" (no console
  version announced) and "squadron 42 price" (unannounced, no figure on the Steam listing).
  Renaming that one H2 to `Is Squadron 42 coming to PS5, and what will it cost?` puts both
  phrases in a heading the body already answers.

## 3. Titles: what is measured, and the one proposal that fails a rule

Every title above was measured with `serp.js`, not estimated. Two results worth keeping:

- The first Path of Exile 2 candidate I wrote, "Path of Exile 2 Player Count: Fourth on
  Steam, Six Days After 1.0", is 65 characters and 581px: **it overflows the 580px line by
  one pixel and breaks the 60-character rule.** Both rules earn their place there, and the
  rewrite the tool then suggests ("…Fourth on Steam, Six Days After") drops the year and
  reads worse than writing a shorter title by hand. The 55-character version above is the
  one to use.
- `serp.js`'s own rewrite for the live stutter guide, when asked to lead with the long query
  `why does my game stutter when it shows 60 fps`, produces "Why does my game stutter when It
  Shows 60 fps: Why does my". Do not paste that suggestion: the generator doubles the query
  when the authored title already contains it. The live title is fine as it stands with the
  typed head `why does my game stutter` as its query.

Nothing in this section is applied. Titles on live posts are the editor's to change, and a
change is one field with no URL move.

## 4. Internal links: what each post owes, and the exact fix

Checked against the live feed on 17 December 10:15 IST, counting only links before `Sources`.

| Post | Owes | State | The change |
| --- | --- | --- | --- |
| Squadron 42 (news, live) | one in-body link to a post on this blog | **none** | Add one sentence in "What to watch next": "The Metroid Ravenous release date page is the other date we track in place, and it is the model: the date, the platform and the editions live on one page that gets re-stamped when a fact moves." Link the phrase "Metroid Ravenous release date page". |
| Metroid Ravenous page (guide, live) | one in-body link to the news post that illustrates it | only a guide→guide link (stutter guide) | Add to "What this page will track": "The Squadron 42 release date is the other date we tracked this week: a dated announcement with the price still unannounced, which is the same state this page is in." Link "Squadron 42 release date". |
| Oblivion Remastered (news, live) | the guide that explains its subject | done: stutter guide, in body | none |
| Stutter guide (guide, live) | the news post that illustrates it | done: Oblivion, in body | none |
| Shader guide (draft, parked 18 Dec - no slot) | a news post that illustrates it | draft links the stutter guide (a guide, not news) | At publish, add one in-body link to the Oblivion post on the sentence about frame times after a district loads. If the 19:00 Path of Exile 2 piece mentions launch stutter, that post too. |
| Shader guide, and the live stutter guide | one page per query | both would carry "shader compilation stutter" | The guides handover's condition stands: when the shader guide publishes, the live stutter guide's "Shader compilation stutter, and what changed in 2026" H2 becomes one sentence and a link to the new page, and `data/lane-guides.json` moves `shader compilation` / `shader` off the `stutter-60fps` row onto the new guide's row. |
| Path of Exile 2 (19:00, unwritten) | a mechanism link if it discusses performance | n/a | If the piece covers the 1.0 launch stutter (typed: "path of exile 2 1.0 stuttering"), link the stutter guide on that sentence. If it is purely a chart story, there is no guide to link, and that is a queue gap (§7), not a link to invent. |

The Squadron 42 → Metroid link satisfies the shape rule (an in-body link to another post on
this blog) but not the mechanism rule: the Metroid page explains a different game's release,
not Squadron 42's. There is no guide for dated release announcements, so the honest state is
"shape passes, mechanism gap open" until one exists.

## 5. The competition, as observed on 17 December 2026

Read through our own search tool on 17 December, in the order it returned them. **This is not
a signed-in Google SERP read**, so treat the order as indicative and not as a rank. Nothing
here is a claim about our own position; that comes from Search Console when it has data.

| Query | Top of the result set | What it means for us |
| --- | --- | --- |
| `squadron 42 release date` | Games Press (the publisher's own release), Gematsu, EW (the cast), Polygon, Destructoid, Steam listing, pogwire, RSI support | The date itself is covered by everyone within hours. Our edge is the part the announcement did not settle: PS5/console and price. Say both in the first paragraph. |
| `path of exile 2 player count` | steamcharts.com, steamdb.info, Polygon (1.0 launch), tracker.gg, steamdata.gg, mmo-population, sensortower, gamedata.live | The live trackers own this query and we cannot beat them at it. The post should be the dated reading and the reason, not a chart. |
| `path of exile 2 steam charts` | steamcharts.com, steamdb.com, steamdata.gg, steamdb.info, coilr.org, tracker.gg, steampeaks | Same wall. Confirms the tracker decision above. |
| `shader compilation stutter` | Unreal Engine tech blog, Godot docs, Epic dev docs, TechSpot, Unity manual, Microsoft's DirectX dev blog, coretechtips, a personal blog | Every page explains the mechanism for developers or for one engine. None gives a player the order of checks plus the console-vs-PC answer. That is the gap the guide is written into. |
| `which graphics settings affect performance` | PC Gamer (options explained), MSI, itechguides, gameplayhd, theframecoach, hgmssp, earlygame, FPSmith | The same mix the guides reporter found on 17 December: two real studies, the rest affiliate and app landing pages. The measured-table approach is the differentiator, and the claim gate blocks anything less. |
| `why does my game stutter when it shows 60 fps` | PCWorld (frame time), PC Gamer (microstutter), How-To Geek, Super User, Skeldrift, SmoothFPS, Digital Citizen, Mr.Clu | Eight real pages, two thin. The live guide's angle (the order of checks, with vendor documentation named) is still unoccupied in this set. |
| `forza horizon 6 ps5 release date` | Forza Support FAQ, PlayStation store, forza.net news, VGC, GameSpot, Independent, Thurrott, KitGuru | Official pages plus trades. The page has to be the one place with date, price, disc and file size together, or it has no reason to exist. |
| `vampire survivors final update` | Steam page, Gematsu, the wiki, The Verge, PC Gamer, Worthplaying, GamesRadar, Nintendo Everything | Announced everywhere already. Our page's job is the durable tracker (date window, platforms, price, contents), not the announcement. |
| `metroid ravenous release date` | Nintendo's product page, Nintendo UK, Nintendo's YouTube, the Direct news post, VGC, IGN, Engadget, Gematsu | Nintendo owns the query. The page competes on the tracked facts Nintendo does not put in one place: Special Edition contents, amiibo, and what the Direct changes. |

## 6. What I could not check

- **The Google SERP itself.** No signed-in SERP read this pass; §5 is our search tool's
  result set and says so. If someone can read the live SERP, the two that matter most are
  `shader compilation stutter` and `which graphics settings affect performance`.
- **Search Console query data.** The property has no performance data yet (16 December:
  "Processing data"; 0 of the 3 URLs then live were indexed). Autocomplete is a demand
  signal and no volume figure is claimed anywhere in this file.
- **Drafts that exist only in the Blogsmith app.** This pass reads the repo and the live feed.
  The 09:00 Squadron 42 post is live and measured; the 19:00 piece is not written yet, so its
  title is a proposal for the writer.
- **Whether the two link fixes above can be made in the app.** There is no update-in-place
  route yet (platform queue item 2), so they are Blogger-editor edits, the same way the
  stutter guide's return link was added on 16 December.
- **Today's index state.** The 16 December capture read 0 of 3; I did not re-read URL
  Inspection today, and that read is the analyst's evening capture, not this pass.

## 7. Gaps the queries point at (the editor's call, not mine)

Two subjects the desk writes about have no page explaining the mechanism, so the posts about
them have nothing to link:

- **Dated release announcements.** The desk now has two (Metroid, Squadron 42) and no page on
  what a date announcement does and does not settle. A guide along those lines would give
  every future release post a mechanism link.
- **Player counts and charts.** The 19:00 piece is about a Steam chart, and the typed queries
  ("steam charts", "player count", "steam numbers") are asking how those numbers are counted:
  concurrent against peak, players against owners, and why a chart rank is not a player
  figure. That is a guide-shaped question and the desk has nothing on it.

Neither is mine to add: the guide queue is the editor's, and a new guide is a slot.

## Change log

| Date | Change |
| --- | --- |
| 17 Dec 2026, 10:20 IST | File created. Four live posts measured; all fit the result line. Squadron 42 flagged with no in-body post link. Target queries set for the 19:00 piece, the shader guide, guide 3 and the three evergreen pages, from autocomplete read today. Two query corrections recorded (shader guide, guide 3). `scripts/desk/seo-setve.mjs` added as the measuring and audit tool. |
