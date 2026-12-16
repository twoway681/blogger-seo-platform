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

Target query: "what is shader compilation stutter". Secondary: "why does a game stutter
the first time I play it".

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
