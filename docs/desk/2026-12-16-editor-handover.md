# Editor handover - Setve Guides desk, 16 December 2026

Read this before touching the Setve Guides blog. It is what the first publishing session
learned, including the parts that went wrong.

Blog: https://setveguides.blogspot.com (Blogger id `4543694613019531946`), title "Setve
Guides", same Google account as AI Pulse. Publishing goes through the Blogsmith app at
https://blogsmith-app.vercel.app (provider `google`, `PUBLISH_MODE=live`); both blogs are
already connected there and the session is signed in.

## What is live

| Post | URL | Lane labels | Published |
|---|---|---|---|
| Guide: "Why does my game stutter when the fps counter says 60?" | https://setveguides.blogspot.com/2026/12/why-does-my-game-stutter-when-fps.html | Gaming, Guide, Hardware | 16 Dec 2026, 22:01 IST (08:31 PST on the page) |

That publish created the lane hub page https://setveguides.blogspot.com/p/gaming-hub.html
and submitted `sitemap-pages.xml` to Search Console. The publish-time SEO score and every
other fact about the run are on the ledger row for that URL (dashboard, "Publish ledger");
do not quote a local analyzer number as the publish score.

`data/lane-guides.json` now carries this guide, so a gaming news post about stutter, frame
time or shader compilation gets a pass from the lane link check instead of "no gaming guide
is registered yet".

## What published second

| Post | URL | Lane labels | Published |
|---|---|---|---|
| News: "The Oblivion Remastered performance fix is a community mod" | https://setveguides.blogspot.com/2026/12/the-oblivion-remastered-performance-fix.html | Gaming, Hardware | 16 Dec 2026, 22:13 IST |

It went out with the claim gate clear: sources entered in the editor (Digital Foundry and
the mod's Nexus page carried text), 13 figures matched against their passages, zero
blocks, zero flags. Its own publish check records `News-to-guide link: pass - Links to the
guide "Why does my game stutter when the fps counter says 60?"`, which is also the proof
that the deployed app reads `data/lane-guides.json` with one guide in it.

The guide now carries the return link. It was added in the Blogger editor (Compose view,
caret at the end of the "usually work landing inside one frame" paragraph, the sentence
pasted, then the phrase linked through the editor's own link dialog) and verified on the
live page: the news URL is in the body, and the BreadcrumbList JSON-LD and the hub line
both survived the edit. Nothing else in the post changed.

The stray Blogger draft that the app's "Save draft" button created has been discarded, so
the blog holds two published posts and no drafts.

## The Sources modal, and why it cost a session

The editor read the saved sources with `JSON.parse` on a value the API already returns as
an array, which threw, so the counter and the modal always showed nothing; at publish the
client then sent an empty array, which the publish route read as "clear the sources", so
the gate ran with links only. The app owner fixed both halves on 16 December. If the panel
ever shows `Sources (0)` again after you have saved sources, do not publish: that is this
bug back, and the fix is in the app, never in a "publish anyway" note.

## The ledger row for the guide is missing

The guide published and the draft record carries the publish-time analysis (95/100), but
no `publishes` row exists for it. Two reads of `/api/publish-log?format=report` from
different instances disagreed: one returned six publish rows including two `setveguides`
draft rows, the other returned twelve rows (`publish` 4, `bloggerSync` 8) and none from
this blog. Running **Sync from Blogger** twice from the dashboard did not add the guide,
because the sync walks the `blogs` table on whichever instance serves the request. Until
the row exists, the weekly report cannot count this post as a live publish.

## Still owed

1. The ledger rows (below). Both posts are live and scored on their draft records, and
   neither has a `publishes` row.
2. Bing is not connected on this blog (no `BING_API_KEY`), so a publish only gets the
   Search Console sitemap hint. Left alone deliberately - no key, no integration, and it is
   not the editor's problem to invent a route.
3. The morning trend scan (`docs/desk/trend-scan.md`) is now the first step of the day.

## Method notes

Every figure in the published guide comes from a page read on 16 December 2026 and cited in
its Sources block: Valve's Steam overlay documentation, NVIDIA's overlay support page, AMD's
metrics documentation and Microsoft's DirectX blog on Advanced Shader Delivery. The images
are Wikimedia Commons files with the photographer, licence and source named in the caption
(a public-domain card photo on the news draft, a CC BY-SA 4.0 photo by Jacek Halicki on the
guide).

## Late night, 16 December: the image pass and the audit fixes

**The rule changed twice.** First to "publisher art needs a licence" (which took Nintendo's
key art off the Metroid page at 22:58), then the owner overruled it: publisher art is normal
editorial use, credit and link always, two hard limits (never crop out a publisher's mark,
never pass someone else's screenshot off as our own capture), and a removal request means the
image comes off the same day and our card goes in. `docs/desk/image-rule.md` holds the current
version. No more permission research.

**Three live pages fixed, each verified in the published feed afterwards:**

| Page | What changed |
| --- | --- |
| Metroid Ravenous | Nintendo's store-listing key art back, placed after the lede (the page was image-first before), captioned and linked, alt describing the picture. Sources turned into an H2 with a dated list. Four inline links that sat on quoted store text now sit on the attribution instead, so the quotes read as quotes. |
| Oblivion Remastered | The 2010 Radeon out, Bethesda's own Steam store screenshot in, credited and linked to the listing. Caption rewritten with no causal claim and "most PCs" gone. Freshness line added: the numbers are Digital Foundry's, not our testing. |
| Stutter guide | NVIDIA's own FrameView frame-time image replaces the RTX 2080, credited and linked. "A graphics card is one half of the picture." deleted. The "Last checked" line now says the steps come from vendor documentation and not from our own testing. |

**A defect found while doing it: the stutter guide's body was published three times.** The
whole article - all seven H2 sections, the sources block, the hub line and the BreadcrumbList
script - appeared three times end to end in the stored body (33,695 characters for an article
that should be 9,872). It is one copy now. The other two pages were single copies, so it looks
specific to how that post was published rather than the pipeline in general, but the platform
agent should know: it is the kind of thing that would also break an excerpt and inflate a
read time.

**Still open:** the gaming hub lists each story twice, under Latest and again under All stories
by date. Not touched - it is a Blogger page rather than a post, and the duplication looks
generated, so it needs whoever owns the hub builder rather than a hand edit.
