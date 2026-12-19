# Setve Guides: the look, 17 December 2026

Owner: design editor, branch `desk/design`. Blog: https://setveguides.blogspot.com
(Contempo/Indie stock theme, blog id `4543694613019531946`).

**State: live and verified, 18 December 2026.** The blocks are in
`reports/theme/setve-blocks-20261217.css` and they are in the theme (the old `bs-*`
blocks copied from AI Pulse are gone; they are saved at
`reports/theme/setve-blocks-20261216.css` if the old look has to come back).

Checked on the live pages in the signed-in browser at 360x740 and 1280x900: header 52px,
lead headline 25px on a phone, `.post-title` 29px over `h2` 20px on a post, body
`system-ui` 17px, grid areas live, no horizontal overflow at either width. Screenshots
of the live pages: `reports/renders/design-setve-2026-12-17/` is the local harness; the
live captures are the ones the run on 18 December took through the browser.

### The trap that bit this theme once: escaped quotes

When the blocks were first pasted, six of the eight arrived in the theme with `"`
stored as `&quot;` (they had gone through a path that HTML-escaped them). Blogger stores
that way and **decodes on output**, so the live CSS was fine - `content:""` and
`grid-template-areas:"title thumb"` both computed correctly on the live page. Do not
"fix" `&quot;` in the theme editor without checking the live page first: what matters is
whether the served page carries the raw quote, and it does. What would break it is a
double escape (`&amp;quot;`), which is worth grepping for after any paste.

Screenshots, all from the live pages rendered locally with the new blocks swapped in
(`reports/renders/design-setve-2026-12-17/`):

| | before | after |
| --- | --- | --- |
| home 360 | `before-home-360.png` | `after-home-360.png` |
| home 1280 | `before-home-1280.png` | `after-home-1280.png` |
| post 360 | `before-post-360.png` | `after-post-360.png` |
| post 1280 | `before-post-1280.png` | `after-post-1280.png` |

## What the blog looked like (measured at 360x740, live pages)

It was AI Pulse's look copied onto a different blog: Georgia body copy, a black band
with a floating wordmark, no navigation, and the stock theme's furniture underneath.

| # | Defect | Measured | Why it read as a template |
| --- | --- | --- | --- |
| 1 | Section heads beat the headline | `h2` 26.16px, `.post-title` 22.4px | The page says every section is more important than the story |
| 2 | Headline wrapped narrower than its body | title `w=280`, body `w=328` | A 24px share icon stole the headline's width |
| 3 | Stray hyphen before the date | `post-timestamp` text was `- December 16, 2026` | An empty byline slot rendered its separator |
| 4 | No navigation at all | `PageList` `display:none` on phones, `.tabs` 0x0 | Four posts and five pages, no way between them |
| 5 | Excerpt cut mid-word | "…carries the platform and th Metroid Ravenous key art. Image: Nintendo. from the" | Blogger's snippet flattens the image caption into the text and cuts at N characters |
| 6 | Material blue, no underline | links `#2196f3`, `text-decoration:none` | Stock-theme default, indistinguishable from body text |
| 7 | Grey pill chips for labels | `.post-labels a` `background:#f7f7f7` | Reads as a widget, not as editorial furniture |
| 8 | Popular Posts as a grey panel | `#eee` panel, 3 thumbnails, no heading | On a four-post blog it repeats the home page |
| 9 | Header jumped between page types | home 94px, post 53px (prior measurement) | The wordmark moved 41px between page types |
| 10 | Desktop was 760px in 1280px | `.centered` `max-width:760px` | Nothing to read on the right of a laptop screen |
| 11 | Footer credited stock photos | "Theme images by Michael Elkan" | Credits photos the blog does not use |

## What it looks like now

A gaming desk, not a magazine column: a near-black masthead with one accent colour
(vermilion `#c81e0f`), heavy sans headlines on a tight scale, square accent marks for
meta and list items, hairlines instead of cards, and a two-column home page on a
laptop. Body copy is `system-ui` 17px/1.62 on a phone and 18px/1.66 on a desktop, in a
720px reading column.

No web font is loaded. The theme already ships Roboto (Android's own UI font) and the
old Georgia body was fighting it; one system sans removes the 56KB of font files the
performance pass measured and the serif/sans clash with it.

## The blocks (additive, one concern each, removable on its own)

Paste in this order. Each `<style>` block is independent.

| Block | What it owns | Delete it and… |
| --- | --- | --- |
| `sv-tokens` | palette, type scale, widths | everything else loses its variables; delete last |
| `sv-shell` | page shell, hides sidebar/ads/attribution, reading column | the stock sidebar and footer come back |
| `sv-chrome` | the masthead bar, wordmark, search, page links | the centred stock wordmark band comes back |
| `sv-nav` | one-row masthead, scrolling page links, fade on the last link | Blogger's menu button and the wrapped three-row header come back |
| `sv-type` | body copy, h2/h3, links, lists, quotes, images, captions | Georgia and Material blue come back |
| `sv-home` | lead story, compact rows, clamped excerpts | the card list with READ MORE comes back |
| `sv-post` | headline, date line, labels line, comments frame | the 22.4px headline and pill chips come back |
| `sv-widgets` | hides Popular Posts, restyles the pager | the grey panel comes back |
| `sv-wide` | the >=900px layout: two-column home, 42px headline | the phone layout runs at every width |

## 19 December: the nav row, and a header that had grown to three rows

The Pages gadget was filled in (Home, Gaming hub, All posts, About, Contact, Privacy) and
the `:has()` rule in `sv-chrome` turned the nav row on. It worked, and the header then
measured **164px** on a phone: Blogger's own menu button, the wordmark and the search were
each taking their own line, with the links row on a fourth.

`sv-nav` fixes it with four rules and nothing else: the wordmark block gets `flex:1 1 0`
so the button and the wordmark share a line, the menu button is hidden (the links row now
carries every page it offered), the links row scrolls, and its last link fades under a
mask instead of being cut mid-word.

| 360x740 | before | after |
| --- | --- | --- |
| header height | 164px | 96px |
| rows | menu / wordmark / search / links | wordmark + search / links |
| wordmark x | 60 | 18 |
| links row width | 246px | 288px |

At 1280 the header is one row: wordmark left, six links and the search right, 51px tall.

One more line went in with it: the theme renders a back arrow above the wordmark on post
pages, which added a third line to the header. The wordmark is the way home, so the arrow
is hidden: `body .centered-top .return_link{ display:none }`.
Verified on the live pages at both widths (`nav-home-360.png`, `nav-home-1280.png`), and on
a post page at 360 (`nav-post-360.png`: header 96px, title 29px, image 324px wide,
caption 12.5px left-aligned, no horizontal overflow).

Still open on the header: the fade cuts "AB" of About at 360. It is the scroll affordance,
not a clip, but a shorter set of links on a phone (Home, Gaming hub, All posts) would let
the row end on a whole word.

## What is still open

1. **The page links are one item.** Fixed 19 December: the gadget holds all six and the
   nav row shows. The note stays for the record: with a single item the row stays hidden,
   which is what `sv-chrome`'s `:has(.tabs li:nth-child(2))` rule is for.
2. **The excerpt still carries a caption.** Clamping to 3 lines (2 on a laptop) hides
   the cut-off tail on these posts, but the caption text is in Blogger's snippet
   itself. The real fix is the theme's snippet includable, which is markup, not CSS.
3. **A post was split mid-sentence around its hero image.** On
   `metroid-ravenous-release-date-platforms.html` the source had `…carries the platform
   and th` / [image + caption] / `e date together: "Releases 1/28/27"…`. The editor fixed
   it on 18 December (the page now reads "carries the platform and the date together") and
   added a "The short answer:" standfirst, so the lede is no longer one bold block. Worth
   a standards rule: an image goes after a paragraph break, never inside one.
4. **The h1 is still the theme's markup.** The post title renders as `h3.post-title`;
   CSS cannot promote a heading. Queue item 2 in `docs/platform/queue.md`.
5. **The mobile header carries Blogger's own menu button.** On a phone the bar reads
   [menu] [wordmark] … [search]. The button is the only route to the pages, so it stays
   even though `sv-chrome` would rather have the wordmark at the left edge. When the Pages
   widget gets the hub and the footer pages, the nav row in `sv-chrome` takes over and the
   menu button can be hidden.

## How it was applied (for the next change)

The Blogger API cannot write a theme; this is the UI, and the route in is not guessable:
`blogger.com/blog/theme/...` and `.../themes/<id>/edit` both 404. The working path is
Theme (`blogger.com/blog/themes/<blogId>`) > **More actions** > *Edit the source code for
your current theme*, which opens `blogger.com/blog/themes/edit/<blogId>`.

1. Read the editor value in the page (`document.querySelector('.CodeMirror').CodeMirror`)
   and keep it in a window variable as the undo copy before touching anything.
2. Do the edit in the page and write it back with `CodeMirror.setValue()`. Pasting 28KB
   through the UI is what produced the escaped quotes; a script that sets the value from
   a file keeps the quotes intact. The blocks go immediately before `</head>`, after the
   `b:skin` CSS, so they win the cascade.
3. Click **Save** (top right). Blogger re-serialises the theme, which is why the stored
   copy shows `&quot;` - see the note above.
4. Verify on the live pages, not the editor: 360x740 and 1280x900, home and a post. The
   sandbox's own `curl` gets a reCAPTCHA from Blogger, so the browser is the only way to
   see the served HTML.
5. Release the browser lease as soon as the check passes, before writing the report.

Rollback: re-apply `reports/theme/setve-blocks-20261216.css` in place of the `sv-*`
blocks, or restore the theme from Blogger's own Restore menu.

### One change that is not mine

`sv-shell` as it sits in the theme shows the footer again (`#footer` with the Blogger
attribution, muted, 12.5px) instead of hiding it. Whoever applied the blocks made that
call; it is kept, because hiding "Powered by Blogger" was my choice, not the blog's.
The stock photo credit ("Theme images by Michael Elkan") stays hidden.

## The numbers to re-check after applying (360x740)

| | before | target |
| --- | --- | --- |
| `.post-title` font-size | 22.4px | 29px (title > h2 20px) |
| `.post-title` width | 280px | 324px (full column) |
| `.post-body p` | Georgia 17.44px/30 | system-ui 17px/27.54 |
| header height | 62px | 52px, one row |
| home rows | card + excerpt | lead + 92px-thumbnail rows |
| horizontal overflow | none | none |

At 1280: `.post-title` 42px, body 18px/1.66, home is `1.6fr / 1fr` with the lead's
right rule at the column break.

## Method

Live HTML captured with `curl` at a mobile user agent, the `bs-*` blocks stripped and
the `sv-*` blocks injected by a script, then rendered in headless Chrome at 360x740
(DPR 2, Android UA) and 1280x900, with geometry and computed styles read back from the
DOM. The numbers in the table above are from that harness, not from a screenshot.

## 19 December - the phone row ends on a whole word, and the pages it leaves out go to the foot

The masthead row was 164px tall on a phone because the page links wrapped onto a second
line and then a third: six links, none of them shortened, in a 324px column. Three
changes, all in `sv-nav`:

1. **The row shows three links at 360px** - Home, Gaming hub, All posts. Each one is a
   whole word, no truncation and no fade. Measured at 360x740: the links row is 288px
   wide and 18px tall, one line, and the header drops from 164px to 96px. `:has()` on
   the link href hides About, Contact and Privacy below 600px; the hrefs are Blogger's
   own `/p/<slug>.html` paths, so this keeps working without touching the gadget.
2. **The menu button is gone at every width.** It opened a drawer holding the same links
   the row already shows, so on a phone it was the only way to see a link that was
   already on screen, and it sat where the search belongs. `display:none` on
   `.hamburger-menu`; the theme's back arrow (`.return_link`) is hidden the same way,
   because the wordmark is the way home.
3. **About, Contact and Privacy are printed at the foot of every page below 600px.**
   A second Pages gadget (`PageList2`) sits in Blogger's "Sidebar (top)" section - the
   footer section refuses new gadgets in Layout, and the sidebar is otherwise hidden, so
   that section is a free slot. `sv-footnav` rules at the end of `sv-nav` un-hide it on
   phones only: a hairline, then Home / About / Privacy / Contact centred in 10.5px
   uppercase, 284x34 at y=1654 on the 360px home page and at the foot of a 6561px post
   page. Above 600px the strip does not render at all and the row carries all six links.

Verified on the live blog at 360x740 and 1280x900, home and post: header 96px on a phone
and 51px on a desktop, six links on the desktop row, three on the phone, the strip only
below 600px, and `document.scrollWidth` equal to the viewport at both widths (no
horizontal overflow). Screenshots: `reports/renders/design-setve-2026-12-17/nav2-*.png`.

What was tried and rejected: letting the row fade at the right edge with the last link
half-visible (a reader reads that as a bug, not as an affordance); shortening the labels
("Gaming" for "Gaming hub") on the phone only, which made the same link two different
names in two places; and putting the whole set in the hamburger drawer, which hid three
pages behind a control instead of showing them.

Still open, and not mine: the post page's only `h1` is the blog name (hidden by
clip-path) while the story's title is an `h3.post-title`. That is queued on the platform
side ahead of the AI Pulse port.
