# Gaming guides: the evergreen half

Plan written 16 December 2026. Target choice, the competition as observed on the day, an
outline per guide, and the internal links that tie each guide to the news posts.

## How these targets were chosen

Two things had to be true: a beginner actually types the question, and the answer can be
better than the page that currently holds the top spot. Head terms were rejected on the
evidence, not on taste:

- "how to check if my PC can run a game" (searched 16 Dec): ranks 1-10 are Digital
  Trends, PCGameCheck, Digital Citizen, SystemRequirementsLab, iBuyPower, How-To Geek,
  Computer Hope, PC Build Advisor, IObit, GPU Mag. Ten established pages, several of them
  the tool the query is really about. A new subdomain does not enter that.
- "how to show fps counter in games" (searched 16 Dec): ranks 1-10 are GamingPCBuilder,
  PCMag, Tom's Hardware, How-To Geek (three pages), Digital Trends, iTechGuides,
  GearCheckr, Position Is Everything. Same wall.

So the targets are beginner questions one step narrower, where the top results are a mix
of big sites and thin ones, and where the honest answer needs a table and a diagnostic
order rather than a definition:

- "why does my game stutter when it shows 60 fps" (searched 16 Dec): PC Gamer, PCWorld,
  How-To Geek, Super User, Skeldrift, PlayStation Universe, SmoothFPS, ASUS ROG. Real
  competition, but two of the eight are thin affiliate pages and none of them gives a
  beginner an order of checks.
- "what is shader compilation stutter" (searched 16 Dec): Unreal Engine docs, TechSpot,
  How-To Geek, Godot docs, Wikipedia, Game World Observer, Microsoft's DirectX blog,
  a personal blog. The technical pages are for developers; the beginner explanation is
  thin.

Week one's realistic goal is indexing and a coherent internal structure, not ranking. Any
claim about position comes from Search Console, not from this plan.

## Guide 1: why a game can show 60 fps and still feel rough

Target query: "why does my game stutter when it shows 60 fps". Secondary: "what are 1%
lows", "frame time vs fps".

Outline:
1. The 60 fps counter is an average. One number cannot show a bad frame.
2. Frame time in milliseconds, and what 16.7 ms means. A table: 30/60/120/144 fps in ms.
3. 1% lows and 0.1% lows, and why a stutter hides inside a good average.
4. The order of checks for a beginner: in-game frame time graph, then Steam's overlay,
   then the driver overlay, then the display's refresh setting. Each with what to look at.
5. What the graph looks like when the cause is shader compilation, versus a CPU limit,
   versus a display setting.
6. What to do about each, shortest fix first.

Internal links: to the shader-compilation guide, and to any news post about a performance
patch. Sources at the end: Steam's overlay documentation, the GPU vendors' own overlay
pages, and a primary source for the millisecond arithmetic (it is arithmetic; show it).

## Guide 2: shader compilation stutter

Target query: "shader compilation stutter". Secondary: "why does a game stutter the first
time I play it", "compiling shaders meaning". The "what is" form this plan was written with
is not a phrase anyone types: Google's suggest endpoint returns no "what is" variant for the
stem (read 17 December 2026, `docs/desk/seo-setve.md` §2). The title and lede carry the head
phrase, so only this line changed.

Outline:
1. What a shader is, in one paragraph, and when the GPU needs it compiled.
2. Why the compile lands on the frame you are playing, and why it happens once per effect.
3. Why it got worse: pipeline state objects, engine changes, and the pre-compilation
   step studios now ship.
4. What a "compiling shaders" screen is actually doing, and why skipping it costs you.
5. What a player can do: let the pre-compile finish, driver shader caches, and what the
   in-game options do.
6. What to watch in patch notes.

Internal links: to Guide 1, and to the news posts that show a studio fixing it.

## The link rule between halves

Every gaming news post carries one in-body link to the guide that explains its subject;
every guide links to the news posts that illustrate it. The publish path records the
check on every post (`lane-internal-link`), and a guide's live URL goes into
`data/lane-guides.json` the moment it publishes so the next news post can find it.

## Order of work

Guide 1 first: it is the one a beginner searches after a patch makes their game feel
worse, and it is the one the news half will need most often. Guide 2 second, because it
is the explanation every "studio fixes stutter" story leans on. Neither ships until its
sources are fetched and the gate passes.

## Guide 3: which graphics settings affect performance

Chosen 17 December 2026 by the guides reporter, after Guides 1 and 2. The competition was
read before the outline was written, which is the order this plan asks for.

Target query: "which graphics settings affect performance". Secondary: "which graphics
settings affect performance the most", "which graphics settings are cpu intensive", "which
graphics settings are gpu intensive". The query this plan was written with, "which graphics
settings cost the most fps", is the wording of an article rather than of a search: the
suggest endpoint returns the "affect performance" forms and the CPU/GPU splits, not that one
(read 17 December 2026, `docs/desk/seo-setve.md` §2).

Measured title, by `server/seo/serp.js` and not by eye: "Which Graphics Settings Affect
Performance Most? Start Here" (59 characters, 552px of the 580px line).

### The competition, as observed on 17 December 2026

Read for `which graphics settings affect performance` on 17 December 2026, in the order our
search tool returned them: MSI, PC Gamer (options explained), itechguides, gameplayhd,
hgmssp, EarlyGame, theframecouch, GamerSpecs, FPSmith, a YouTube video, How-To Geek,
binaryfork. That is a harder set than the old wording ("which graphics settings cost the most
fps") returned, which was eight affiliate and app-landing pages; the typed phrasing pulls in
PC Gamer, MSI and How-To Geek as well.

The structure of the gap is the same either way. PC Gamer explains what the options do, MSI
ranks a handful on its own hardware, How-To Geek explains the menu. None of them is a table
where every figure carries the card, the resolution and the preset it was measured at.

Two of them are worth reading before writing, because they set the bar:

- **FPSmith**, "Which graphics settings cost the most FPS? We calculated it for 43 games",
  20 October 2026. A real study shape: 43 story games, 1080p, an RTX 4060 with a Ryzen 5
  7600, the gap between maximum settings and the best-looking settings that hold 60 fps, and
  a table of which single setting gave the biggest gain (global illumination 18 games,
  volumetrics 12, textures 6, reflections 2, shadows 2). The numbers come from its own
  calculator and no per-game test is cited, so a reader cannot check one.
- **GameplayHD**, "Which Graphics Settings Hurt Performance the Most? (2026)", 5 October
  2026, 13 minutes of reading, a ranked table with ray tracing, shadows and anti-aliasing at
  the top. It says plainly that its percentages are "typical averages across modern PC games,
  not lab measurements from your exact setup", which is honest and also means no figure on
  the page has a test behind it.

What neither does, and what this page has to do to be worth writing: attach the conditions to
every figure. A percentage with no GPU, resolution and preset beside it is the same fault the
claim gate blocks in our own copy, and it is the reason the answer to this question is
usually wrong for the reader's machine.

### Outline

1. The one-line answer: it depends on the engine, and the order is stable enough to be
   useful. Name the three that lead in most tests, with the test named.
2. A table of quoted measurements: game, GPU, resolution, preset, setting, measured delta,
   source. Six to ten rows, each from a named test, nothing averaged by us.
3. Two H2s for the splits people type as separate questions: which settings are CPU
   intensive (draw distance, crowd density, simulation) and which are GPU intensive
   (shadows, volumetrics, ray tracing). Each needs its own quoted measurements, not a
   generalisation.
4. Why the order moves: rasterisation against ray tracing, and VRAM pressure at 8GB.
5. The settings that cost almost nothing and are worth leaving up.
6. How to find your own answer in fifteen minutes with an overlay and one setting at a time,
   with the provenance line (`claim-2`) naming the vendor documentation for the overlay.

### Sources this needs before a word is written

- NVIDIA's own graphics and performance guides, which state per-setting cost for a named
  game and card.
- TechSpot's optimisation guides (the Cyberpunk 2077 one is the model).
- GamersNexus game benchmarks, for the settings that hit the CPU.
- One AMD-side source, so the page is not written entirely from NVIDIA's numbers.

### Status, 18 December 2026

Drafted: `docs/desk/drafts/which-graphics-settings-affect-performance.md`. Runner exit 0,
claim gate clear with four pasted sources, 1,556 words, SEO analyzer 98. The table carries
fourteen rows across four TechSpot articles (Forza Horizon 6, Crimson Desert, Cyberpunk 2.0,
and the 36-game ray tracing investigation), each row naming the outlet, the card, the
resolution and the date.

The rule that allowed it, from main on 18 December: a reference table can be built from named
outlets, a causal claim needs our own measurement. That is also why the shader guide is
parked: its claim is causal.

### Why it is not a morning page

Every percentage has to arrive with the test that produced it, so the research is six to ten
per-game sources read for one number each, not one article read for a ranking. The claim gate
blocks the alternative, and a page that fails it would be the fourth blocked piece this week.
