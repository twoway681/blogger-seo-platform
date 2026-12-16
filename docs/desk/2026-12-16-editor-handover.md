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

## What is drafted and blocked

A second post is written, sourced and saved as a draft, and **not published on purpose**:

- Title: "The Oblivion Remastered performance fix is a community mod"
- Sources: Digital Foundry (15 Dec 2026), the mod's Nexus Mods page, its GitHub releases.
- It already carries the in-body link to the live guide.

It is blocked by the claim gate on one figure (Digital Foundry's own "+35%"), and the gate
cannot see the passage that proves the figure is quoted because **the editor's Sources
modal does not persist pasted passage text**. Four sources were entered and saved; the
panel stayed at "Sources (0)" and the publish check ran with links only. The defect is
with the app owner.

Do not publish this draft with a "publish anyway" reason. The desk rule is that the gate
passes before a post goes out, and an override recorded on a broken input teaches the
desk that the gate is negotiable. Wait for the fix, then publish it normally: with the
source text in place the same post passes with zero blocks and zero flags (verified by
running the repo's own `checkClaims` against the exact Digital Foundry passage).

## Driving the editor (what actually works)

- **New post** on the dashboard creates a draft immediately. An abandoned "New post" leaves
  an empty `(untitled)` draft behind, and an empty draft is one careless click away from a
  blank post on a live blog. Delete them (the row's Delete button; the native confirm is
  dismissed by default, so override `window.confirm` first).
- The post body is a TipTap/ProseMirror editor. A plain text fill into it lands as literal
  markup, so the HTML has to be inserted as HTML: focus the ProseMirror element, select all,
  delete, and insert the body with `document.execCommand('insertHTML', false, html)`.
  Inserting a paste event with only `text/html` on the clipboard also works and leaves no
  empty blocks; minify the body first (`><` between tags) or ProseMirror creates an empty
  heading for every whitespace gap.
- Insert into a **fresh** draft. If the document's first block is already a heading, the
  pasted first paragraph inherits that heading.
- The editor has no table node. A table in the body arrives as text mush; use a list.
- `<figure>` and `<figcaption>` are not in the schema: the image survives, the caption
  becomes a paragraph. That is fine for the credit line, which has to sit after the lede.
- Clicking **Publish now** raises a native confirm dialog and the browser dismisses native
  dialogs by default, so the publish silently does nothing. Override `window.confirm` to
  return true in the page before clicking, or the click is a no-op.
- The editor **autosaves** the local draft about a second after you stop typing, so the
  body and fields survive closing the tab. **Save draft** is not a save: it publishes the
  post to Blogger as a draft (`isDraft`), which puts a real draft post in the account and a
  `status: draft` row in the ledger. Do not press it to keep your work.
- The Sources modal saves through the draft record (`PUT /api/posts/:id`), so the draft has
  to exist before the gate can read the passages.
- Labels: `Gaming` puts a post in the gaming lane, `Guide` marks the evergreen half, and
  `Hardware` lands it in the hub's "Hardware and performance" section. Both posts above use
  Gaming + Hardware; the guide adds Guide.

## The ledger row for the guide is missing

The guide published and the draft record carries the publish-time analysis (95/100), but
no `publishes` row exists for it. Two reads of `/api/publish-log?format=report` from
different instances disagreed: one returned six publish rows including two `setveguides`
draft rows, the other returned twelve rows (`publish` 4, `bloggerSync` 8) and none from
this blog. Running **Sync from Blogger** twice from the dashboard did not add the guide,
because the sync walks the `blogs` table on whichever instance serves the request. Until
the row exists, the weekly report cannot count this post as a live publish.

## Still owed

1. Clear the stray Blogger draft that the news post left behind (title "The Oblivion
   Remastered performance fix is a community mod", status `draft` in the ledger) before or
   when the real one publishes, so the account does not hold two copies.
2. When the news post publishes, add the guide link to it (it is already in the draft body,
   so this happens by itself) and add the news link to the guide. The guide currently ends
   that section with a plain sentence instead of a link, because the news post did not exist
   when it went out. One edit in the Blogger editor, HTML view, keeps everything else intact.
3. The guide's own lane check recorded a warning for the same reason; the edit above clears
   it on the next publish, and the warning stays on the original ledger row as history.
4. Bing is not connected on this blog (no `BING_API_KEY`), so a publish only gets the Search
   Console sitemap hint. Left alone deliberately.

## Method notes

Every figure in the published guide comes from a page read on 16 December 2026 and cited in
its Sources block: Valve's Steam overlay documentation, NVIDIA's overlay support page, AMD's
metrics documentation and Microsoft's DirectX blog on Advanced Shader Delivery. The images
are Wikimedia Commons files with the photographer, licence and source named in the caption
(a public-domain card photo on the news draft, a CC BY-SA 4.0 photo by Jacek Halicki on the
guide).
