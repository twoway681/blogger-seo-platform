# Guides handover - 17 December 2026

Guides reporter, branch `desk/guides-reporter`. Nothing published. One draft ready for the
editor, one target chosen for the next guide, and one rule change that needs the standards
editor to confirm or revert.

## 1. What is in this branch

| File | What it is |
|---|---|
| `docs/desk/drafts/shader-compilation-stutter.md` | Guide 2 from `docs/gaming-guide-plan.md`, drafted and gated. 1,622 words, one image, claim gate clear with pasted source text, no flags. |
| `docs/desk/drafts/shader-compilation-stutter.sources.json` | Six sources with the passages pasted, every figure quoted from the passage it sits in. |
| `docs/gaming-guide-plan.md` | New section: Guide 3, chosen today, with the competition as it looked. |
| `scripts/desk/standards-check.cjs` | `img-3` amended: a publisher credit with a source and a link now passes, and the licence word is required only for Wikimedia/Commons files. |
| `tests/standards-check-image.test.js` | Pins both halves of that rule plus the uncaptioned case. |
| `docs/desk/standards.md` | The `img-3` row updated, and the change recorded in section 7.4 rather than made quietly. |
| `scripts/desk/standards-check.cjs` (second fix) | The no-argument run treated `docs/desk/drafts/README.md` as a draft and exited 1 on a clean tree. The folder's README is now skipped, so the morning run's exit code means something again. |
| `package.json`, `README.md` | A `pretest` guard, so a checkout without `node_modules` says so in one sentence instead of failing seventeen test files with `MODULE_NOT_FOUND`. The README's duplicated test line and its stale "73 tests" count are gone. |

## 2. The guide, and what it does that the live pages do not

Target query: `what is shader compilation stutter`. The SERP on 17 December is developer
documentation (Epic's tech blog, Godot, Microsoft Learn, Unity, Khronos), two explainers
from 2023 (TechSpot, Game World Observer), Wikipedia, and one recent competitor: How-To
Geek, 20 November 2026. Every one of them explains the mechanism. None of them answers a
player's next three questions in one place:

1. **Why my PC and not my console.** Epic's engineers state it directly: consoles have one
   GPU to target, shaders are compiled and shipped with the game, and there are no pipeline
   hitches on those platforms. That is the whole answer to the most common form of the
   question and none of the top ten carries it.
2. **What the compiling shaders screen is for, and what skipping it costs.** Epic describes
   precaching during the level load, and notes that a warm driver cache can still produce
   micro-stutters the first time a material is drawn.
3. **What a player can do, with the vendor page for each step.** Valve's 2017 client note
   on Shader Pre-Caching, NVIDIA's support article (driver default 16GB, and the cache is
   cleared on a driver update), and Microsoft's Advanced Shader Delivery requirements.
   The instruction section opens by saying none of it was tested on our hardware, so
   `claim-2` is satisfied in the piece rather than in a note.

Numbers used, all quoted: Fortnite compiles about 30,000 PSOs for a match and uses about
10,000 (Epic); Fortnite loads around 20-30 seconds slower with an empty driver cache (Epic);
NVIDIA's cache default is 16GB (NVIDIA); CoD: Modern Warfare 4 compiles at first launch in
"just a few seconds" against "several minutes" without ASD (Microsoft, their own words about
a typical PC, attributed in the sentence). No derived figure anywhere.

Image: the Call of Duty launcher from Microsoft's Advanced Shader Delivery post, full size
(1271x715, so it clears the 1200px width Discover wants), showing the `Precompiled shaders
installed` panel. It is the thing the piece describes, from the post the facts come from,
and the caption names Microsoft, the game, Activision as its publisher, and links the post.
Checked by opening the file, not by reading the caption.

## 3. A decision for the editor, before this publishes

The live stutter guide already carries an H2 called "Shader compilation stutter, and what
changed in 2026", about 200 words, plus a shader step inside its "What to try" list. Guide 2
is the deep page on that subject, so leaving both as they are gives the blog two pages
competing for one query, which is the thing `docs/topic-hubs.md` exists to avoid.

What I would do, in the Blogger editor, when the new guide goes up:

- Cut the live guide's shader H2 to one sentence and a link to the new page, the same way
  the Oblivion post points at the stutter guide.
- Move the two shader subjects off the stutter guide's row in `data/lane-guides.json` so a
  news post about shader compilation links the page that is about shader compilation:

```json
{ "key": "shader-compilation-stutter", "lane": "gaming",
  "title": "What is shader compilation stutter, and why it hits PC",
  "url": "<the live URL, added at publish>",
  "publishedAt": "<publish time>",
  "subjects": ["shader compilation", "shader", "compiling shaders", "shader cache"] }
```

and drop `"shader compilation"` and `"shader"` from the `stutter-60fps` row in the same
change. I did not edit the registry: the rule in `docs/gaming-lane.md` is that a row appears
the moment a guide publishes, with its live URL, and I do not have one.

Main's decision of 17 December, recorded here so the row is written once: `"performance"` is
deliberately absent from the new guide's subjects, because a release-date post matched the
frame-time guide on that word and the match was editorially meaningless. The same word is
still on the `stutter-60fps` row today, which is why the Squadron 42 release post satisfied
its lane link by pointing at a frame-time guide. Taking it off that row too is the other
half of the fix, and it is the editor's call, not mine.

## 4. The `img-3` change, and why it is in this branch

The runner demanded a licence word in every image caption. Publisher art cannot honestly
carry one, and the owner's decision of 16 December (`standards.md` 2.1) removed the
permission-and-licence gate for exactly that reason: credit the rights holder, link the page,
two hard limits, and no piece waits on asset terms. Left as it was, the rule pushes a writer
towards a Wikimedia photo of a graphics card to satisfy the script, which is the failure the
image rule was written to stop.

The change is narrow: a caption now passes when it names the rights holder and where the
image came from, with a link; a Wikimedia/Commons file still needs its licence in the
caption; nothing else about the image rule moved (`img-1`, `img-5`, `img-7` untouched). The
standards editor should confirm it or revert it. It is recorded in `standards.md` 7.4 and
pinned in `tests/standards-check-image.test.js`, so a revert is a one-line change in one
place, not an argument with a draft.

## 5. Guide 3: chosen, and now drafted (see 6c)

`which graphics settings cost the most fps`. The competition is in the plan file. The short
version: the top ten is affiliate pages and tool landing pages, two of them substantial and
2026-dated, and neither attaches a rig to its percentages. The honest version of this page is
a table of quoted measurements (game, GPU, resolution, setting, delta, source) built from
NVIDIA's own graphics guides, TechSpot's optimisation guides and GamersNexus, with the
engine-dependence stated. That is a two-session page, not a morning one, and the claim gate
will block it the moment a percentage arrives without the test that produced it.

## 6. The test suite: why it was red, and what it is now

A clean checkout of this repo has no `node_modules`, and the suite was run before `npm
install` had ever been done in this box. Seventeen test files failed with
`MODULE_NOT_FOUND` for `express`, `sharp`, `dotenv` and `@vercel/blob`. That is a missing
install, not a broken test and not an environment variable.

After `npm install`, on `main` plus this branch: **299 pass, 0 fail, exit 0**, including the
three new tests for the `img-3` rule. So the suite is green and the red run was the
checkout.

Two changes so the next person does not spend the same twenty minutes:

- `npm test` now runs a `pretest` guard that stops with one sentence when `node_modules` is
  absent. Without it, a missing install is indistinguishable from seventeen broken tests,
  and a desk that sees that twice starts ignoring the red.
- The README told readers to expect 73 tests, in a sentence that appeared twice. It now says
  what the suite covers and that a fresh checkout needs `npm install` first.

Anyone reading a red run on this desk: `npm install`, then `npm test`. If it is still red
after that, it is real.

## 6b. Parked, 18 December 2026, 07:45 IST

The shader guide did **not** publish in the 18 December 09:00 slot. Main relayed two owner
instructions from the early hours: "write new posts not updating", and test first, guide
second. The 09:00 slot is a GTA 6 post built on Circana's 17 December report, and 19:00 is
Silksong.

What I changed so nothing can pick it up by accident: the draft's `slot:` line is now `none`
(it read `2026-12-18T09:00+05:30`, and that line is what the queue reads), and a `parked:`
line above the title records the date, the reason and what the piece is waiting for.

The piece is finished otherwise: runner exit 0, claim gate clear with six pasted sources, no
flags, 1,644 words, both SEO H2s, analyzer 95. Every fact was re-read against its vendor page
on the morning of 18 December and still holds.

What "test first" means for it is an open question, and it is the one thing I cannot settle
from this desk: the draft carries no measurement of our own, only vendor documentation and
Epic's and Microsoft's figures. A frame-time capture of a first-run shader compile would be
the measurement it wants, and it needs a Windows PC with a game that compiles on first launch.
If the desk has no rig, then either a named outlet's capture becomes the anchor and the piece
says so in one line, or the guide waits until someone can run it. That is main's and the
owner's call, not a wording problem.

## 6c. 18 December, second pass: Guide 3 drafted, and the rule that decided it

Main's ruling on the owner's "test first, guide second": **a reference table can be built from
named outlets, a causal claim needs our own measurement.** That is what let one piece go and
held the other.

- **Guide 3 is drafted**: `docs/desk/drafts/which-graphics-settings-affect-performance.md`, with
  its sources sidecar. Runner exit 0, claim gate clear with four pasted sources, no flags,
  1,556 words, SEO analyzer 98. Every row in the table names the outlet, the card, the
  resolution and the date, and the piece says in its second paragraph that none of the tests is
  ours. Four TechSpot articles: Forza Horizon 6 (20 May 2026), Crimson Desert (22 March 2026),
  Cyberpunk 2.0 (3 October 2023), and the 36-game ray tracing investigation (30 October 2024).
- **The shader guide stays parked** under the same ruling: its claim is causal, and a vendor
  document is not the measurement that claim needs.

Three things about the new draft that a person should look at before it runs:

1. **The table is in two places.** The markdown in the draft is the source of record, because
   the runner reads markdown and the claim gate reads sentences. The version to paste is
   `docs/desk/tables/which-graphics-settings-affect-performance.table.html`: two columns,
   inline styles only, no fixed widths and no nowrap, so it reflows instead of collapsing.
   It is deliberately in `docs/desk/tables/` and not in `drafts/`, because the runner treats
   every `.html` in `drafts/` as a draft and would have blocked it.
2. **Nobody has read it at 360px.** The styles are written for a phone and the markup has no
   width traps, but a phone render is the one check this box cannot do. Whoever publishes it
   reads it at 360px before calling it done, per main's instruction.
3. **The image is the weakest part.** It is Cyberpunk 2077 from the Steam listing: publisher
   art, credited and linked, one of the games measured, and the caption now says plainly that
   it is the game and not a settings screen. I looked for a settings-menu screenshot that
   could be used honestly - a Wikimedia Commons file with a reuse licence, or a publisher
   press asset showing a settings screen - and found neither. So the caption is honest about
   what it is, and two queue items go with it: **capture our own settings menu**, and the
   shader test. Both need the same machine.

## 6d. 19 December: the capture procedure, and where the settings guide actually was

Two things this morning, before any writing.

**The settings guide was not on main.** Only the park commit had landed; the piece itself
existed in my branch alone, and a branch is not a record. I rebuilt it on current main
(49a4755) as one clean commit and re-sent it. The handover also had no 6b or 6c on main, so
this file was the only place the park and the settings work were explained, and it was in the
branch too. Anyone reading main yesterday would have found two drafts with `slot: none` and
nothing saying why.

**`docs/desk/capture-procedure.md`** is what today's writing is: the two measurements the desk
owes, written so somebody with a Windows PC can take them without asking what we want.
Capture one is a graphics settings menu for the settings guide, replacing the Steam art.
Capture two is a first-run shader compile against a warm-cache run, on the same scene, which is
the evidence the shader guide's causal claim needs. Both name what to record - game, patch, GPU,
driver, resolution, preset, date - and both say that a failed capture, recorded, is worth more
than a claimed one nobody can repeat.

It is a procedure, not a result. Neither piece moves until someone runs it.

## 7. What I could not check

- **The rendered page.** Nothing is published, so standards 4.1 (read it live), 4.7
  (`og:image`) and the byline/header checks are still the known blog-template gaps from
  16 December. The draft passes the script; the page is still unverified by definition.
- **Google autocomplete.** The endpoint returned nothing from this desk, so the target-3
  pick rests on the SERP composition and the question being in the beat, not on a demand
  number. If someone can read autocomplete, that is the cheapest way to confirm it.
- **Whether Steam's current client still calls the setting Shader Pre-Caching.** Valve's own
  note is from 2017, so the draft quotes that note and does not claim a menu path.
