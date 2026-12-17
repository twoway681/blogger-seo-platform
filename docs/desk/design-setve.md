# Setve Guides: the look, 17 December 2026

Owner: design editor, branch `desk/design`. Blog: https://setveguides.blogspot.com
(Contempo/Indie stock theme, blog id `4543694613019531946`).

**State: built and measured locally, not yet applied to the live theme.** The blocks
are in `reports/theme/setve-blocks-20261217.css`. The live theme still carries the
`bs-*` blocks copied from AI Pulse (saved at `reports/theme/setve-blocks-20261216.css`).
Applying is one paste pass; the procedure and the rollback are at the bottom.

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
| `sv-type` | body copy, h2/h3, links, lists, quotes, images, captions | Georgia and Material blue come back |
| `sv-home` | lead story, compact rows, clamped excerpts | the card list with READ MORE comes back |
| `sv-post` | headline, date line, labels line, comments frame | the 22.4px headline and pill chips come back |
| `sv-widgets` | hides Popular Posts, restyles the pager | the grey panel comes back |
| `sv-wide` | the >=900px layout: two-column home, 42px headline | the phone layout runs at every width |

## What is still open

1. **The page links are one item.** The Pages widget holds only `Home`. Gaming hub,
   All posts, About, Contact and Privacy exist as pages but are not in the widget, so
   the nav row is hidden rather than shipped with one item. Add them in Layout > Pages
   and the styled row appears (`.tabs` styling is already in `sv-chrome`). This is the
   user decision from 16 December, "each blog's hub is in the nav".
2. **The excerpt still carries a caption.** Clamping to 3 lines (2 on a laptop) hides
   the cut-off tail on these posts, but the caption text is in Blogger's snippet
   itself. The real fix is the theme's snippet includable, which is markup, not CSS.
3. **A post is split mid-sentence around its hero image.** On
   `metroid-ravenous-release-date-platforms.html` the source has `…carries the platform
   and th` / [image + caption] / `e date together: "Releases 1/28/27"…`. That is in the
   post body, so it needs the editor, not the theme. Worth a content fix.
4. **The h1 is still the theme's markup.** The post title renders as `h3.post-title`;
   CSS cannot promote a heading. Queue item 2 in `docs/platform/queue.md`.

## Applying it to the live theme

The Blogger API cannot write a theme; this is the UI. Same procedure the AI Pulse pass
used, and the reason it is written down is that a half-applied theme is worse than the
old one.

1. Blogger > Theme > Edit HTML. Read the whole CodeMirror value
   (`document.querySelector('.CodeMirror').CodeMirror.getValue()`), save it as
   `reports/theme/setve-theme-<date>-before.xml`. Chunk the read at ~25KB and check the
   chunk count against the string length before trusting the file.
2. In that same editor: delete the seven `bs-*` blocks (they are saved verbatim in
   `reports/theme/setve-blocks-20261216.css`) and paste the eight `sv-*` blocks in the
   order above, at the same place: after the last `bs-` block, before
   `<meta content='max-image-preview:large' name='robots'/>`.
3. Keep the `a.bs-wordmark` anchor in the blog-name block. `sv-chrome` styles it; it is
   the only markup the design depends on.
4. Save, then load the home page and a post at 360 and at 1280 and compare with the
   `after-*` screenshots. Re-run the measurements below.
5. Release the browser lease as soon as the check passes, before writing the report.

Rollback: re-apply `reports/theme/setve-blocks-20261216.css` in place of the `sv-*`
blocks, or restore the saved XML.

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
