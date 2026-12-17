# SEO handover - Setve Guides desk, 17 December 2026

Read this with `docs/desk/seo-setve.md`, which is the standing file. This note is what the
first Setve SEO pass found, what it proposes, and what it could not do. The AI desk's
equivalent is `docs/desk/seo.md` and its handover; nothing here is about that blog.

## The one-line version

All four live Setve titles fit Google's result line and the 30-60 rule, so the title problem
this blog does not have. The problems are query wording in the plan and one missing link:
**the 09:00 post today, Squadron 42, has no in-body link to any other post**, and two of the
plan's target queries are phrases nobody types.

## What is in this branch

| File | What it is |
| --- | --- |
| `docs/desk/seo-setve.md` | The standing file: live posts measured, target query per planned post with the typed variants behind it, the links each post owes, and the competition as observed today. |
| `scripts/desk/seo-setve.mjs` | The measuring and audit tool for this blog. `node scripts/desk/seo-setve.mjs` measures every live post against its target query, lists the in-body links, and exits 1 when a post overflows the line, breaks 30-60, or has no in-body post link. `"A title" "a query"` measures one pair. |
| `docs/desk/2026-12-17-seo-setve-handover.md` | This note. |

I did not touch `docs/desk/change-log/2026-12-17.md`, because it is the day's shared file and
seven other agents are writing to it. The finding below is worth a line in it if the editor
wants one.

## Proposals waiting on the editor (nothing applied)

1. **Squadron 42, live since 09:09 IST: add one in-body link.** It has none. The exact
   sentence and anchor are in `seo-setve.md` §4, pointing at the Metroid Ravenous page as the
   desk's other date tracker. It fixes the shape rule; the mechanism gap stays open because
   no guide covers release-date announcements (§7).
2. **Metroid Ravenous page: add the return link** to the Squadron 42 post, in "What this page
   will track". That is the guide→news half of the same rule, and today it has only a
   guide→guide link.
3. **Squadron 42: rename one H2** to `Is Squadron 42 coming to PS5, and what will it cost?`
   The body already answers both, under "What the announcement did not settle", and both are
   typed queries ("squadron 42 ps5", "squadron 42 price").
4. **19:00 today, Path of Exile 2:** write it against `path of exile 2 player count`, not
   against the chart. Measured titles in §2. The live trackers own the query (§5), so the
   post's value is a dated figure with the week-on-week comparison.
5. **18 Dec 09:00, shader guide:** keep the title. Two H2s change so the keyword appears in a
   heading (it currently appears in the title, the lede and nowhere else):
   `How to tell it apart from the other stutters` becomes `Shader compilation stutter or
   something else? How to tell`, and `What the compiling shaders screen is doing` becomes
   `What the compiling shaders screen does`. The guides handover's condition also stands: at
   publish, the live stutter guide's shader H2 becomes one sentence and a link to the new
   page, and the lane-guides row moves the shader subjects.
6. **Guide 3: change the target query** from "which graphics settings cost the most fps" to
   `which graphics settings affect performance`, which is what autocomplete returns, and add
   H2s for the CPU-intensive and GPU-intensive splits (separate typed questions). Measured
   title in §2.
7. **Metroid page title:** `Metroid Ravenous: Release Date, Special Edition and amiibo`
   (58 ch, 541px) carries the game's most-typed variant, which the current title misses. URL
   unchanged; the editor's call.

## What the next pass should do

- Re-run `node scripts/desk/seo-setve.mjs` after the editor's edits land; the Squadron 42
  failure should turn `ok`.
- Measure the 19:00 Path of Exile 2 post when it exists, against `path of exile 2 player
  count`, and check it carries the query in title, lede and an H2.
- Take the shader guide's H2 change and its news-post link into the publish check on 18
  December, together with the stutter guide's H2 cut.
- When A0-class explainers do not exist on this blog, do not invent a mechanism link: record
  the gap in §7 and let the editor decide the slot.

## What this pass could not check

- **The Google SERP itself.** §5 of the standing file is our search tool's result set, read
  today, and says so. No signed-in SERP read.
- **Search Console query data.** The property has none yet; autocomplete is a demand signal
  and no volume figure is claimed anywhere.
- **Drafts staged only in the Blogsmith app.** This pass reads the repo and the live feed.
- **The 19:00 piece**, which does not exist yet: its query and title are proposals for the
  writer, not measurements of a draft.
- **Today's index state.** The 16 December capture read 0 of 3 indexed; URL Inspection today
  is the analyst's evening capture, not this pass.

## Where the branch is

`desk/seo-setve`, committed. If the push fails from this box, the files go to main with the
report, as the 17 December standards and SEO handovers did.
