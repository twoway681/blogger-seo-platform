# AI Pulse design handover, 16 December 2026

Written by the design editor at the end of the run that fixed the twelve images. The
theme work is **not done**: nothing below has been applied to the live theme. This file
is the measured defect list, the drafted CSS, and the method, so the next run can do it
as one verified pass instead of rediscovering it.

Blog: https://blogsmithai.blogspot.com (id `5027043118126177881`), Blogger theme "Indie"
with the `bs-*` style blocks already in it (`bs-masthead`, `bs-list`, `bs-flat`,
`bs-medium`, `bs-perf`, `bs-heading-hierarchy`, `bs-noheader`, `bs-contact`).

## How to measure (the method that produced these numbers)

Cloud browser, viewport 360x740 with an Android UA, then `execute-js` for geometry and
computed styles. A post: `.../2026/12/gemini-decision-2-cheap-per-token.html?m=1`. The
home page: `/?m=1`. `?m=1` is the same template, so one measurement covers both.

## Measured defects at 360px

| # | Where | Measured | Why it reads wrong |
|---|---|---|---|
| 1 | Post title | `.post-title` rect `x=0 w=360`; the body has `padding: 0 17.6px` | The headline starts flush against the screen edge while the text under it is inset. Looks like a broken page, not a design. |
| 2 | Post title vs section heads | title `22.4px`, `h2` in the body `25.3px` | The page says the section heading is more important than the headline. Worst of the five. |
| 3 | Caption | `figcaption` `17.44px / 30px` line-height, same as body copy | A caption that is body-sized reads as more article. It also makes the hero block about 150px tall on a 5-line caption. |
| 4 | Date line | `#6b7280` at `12.48px` on `#eee` = **4.05:1** | Under 4.5:1 for small text. Same on the home list. |
| 5 | Home list | `.post-outer` inset `8px`; title box `296px` wide while its own excerpt is `344px` | 8px side margins at 360 and a title that wraps 48px narrower than the text below it. |

Also measured, lower priority: the home header is 94px tall against 53px on a post (the
wordmark jumps 41px between page types; there is an empty ~40px row under it on the
home page); the divider between home items is `1px solid #808080`, heavy on `#eee`; the
footer still prints "Powered by Blogger / Theme images by Michael Elkan", the last of
which credits stock theme photos this blog no longer uses.

Not a defect, so left alone: the masthead reads "blogsmith", not "AI Pulse". That was an
owner request (`bs-noheader`, `bs-masthead`), and the blog name still exists in the
document head, the feed and the JSON-LD. Raise it with the owner, do not "fix" it.

## The drafted blocks (not applied)

Additive, one per problem, each removable on its own. Paste after the last `bs-` block's
`</style>`, before `<meta content='max-image-preview:large' name='robots'/>`.

```html
<style id='bs-title-inset'>
/* the headline sat flush at x=0 while the body is inset 17.6px; give the title the
   same side padding as the text under it, and put it back above the h2s */
body.item-view .post-title {
  padding-left: 1.1rem !important;
  padding-right: 1.1rem !important;
  max-width: calc(100% - 2.2rem) !important;
}
body.item-view .blog-posts .post-outer .post .post-title,
body.item-view .blog-posts .post-outer .post h1.post-title {
  font-size: 1.62rem !important;   /* 25.9px, above the 25.3px h2 */
  line-height: 1.2 !important;
}
</style>
```

```html
<style id='bs-caption'>
/* a caption is not body copy: 13.5px, tighter leading, muted, and a rule that keeps it
   close to the picture it belongs to */
body.item-view .post-body.entry-content figcaption {
  font-size: 0.845rem !important;
  line-height: 1.45 !important;
  color: #4a4f57 !important;
  margin-top: 0.55em !important;
  font-style: normal !important;
}
body.item-view .post-body.entry-content figcaption a { color: #166b4c !important; }
</style>
```

```html
<style id='bs-contrast'>
/* date lines were 4.05:1 on #eee at 12.5px, under the 4.5 the size requires */
body .byline.post-timestamp,
body .post-timestamp,
body .post-header .byline {
  color: #565c66 !important;
}
</style>
```

```html
<style id='bs-home-inset'>
/* the home list was inset 8px and its titles wrapped 48px narrower than their own
   excerpts; match the reading column's 1.1rem and let the title use the full width */
body:not(.item-view) .blog-posts { padding: 0 1.1rem !important; }
body:not(.item-view) .post-title,
body:not(.item-view) .post-title a {
  max-width: 100% !important;
  width: 100% !important;
}
body:not(.item-view) .blog-posts .post-outer-container + .post-outer-container {
  border-top: 1px solid #d5d8dc !important;   /* was #808080 */
}
</style>
```

```html
<style id='bs-header-h'>
/* one header height on every view: the home header was 94px against 53px on a post,
   so the wordmark jumped 41px between page types. 56px holds the 30px wordmark. */
body .centered-top-container { min-height: 56px !important; height: 56px !important; }
body .centered-top-container .centered-top { min-height: 56px !important; height: 56px !important; }
body .centered-top-container .blog-name.container { min-height: 56px !important; height: 56px !important; }
body:not(.item-view) .centered-top-container .section,
body:not(.item-view) .centered-top-container nav { display: none !important; }
</style>
```

```html
<style id='bs-footer-credit'>
/* the stock theme's photo credit, for photos this blog does not use; "Powered by
   Blogger" stays */
.footer .image-attribution { display: none !important; }
</style>
```

## Before touching the theme

1. **Back up.** Blogger > Theme > Edit HTML, read the whole CodeMirror value
   (`document.querySelector('.CodeMirror').CodeMirror.getValue()`), and save it as
   `reports/theme/ai-pulse-theme-<date>.xml`. It is about 170KB; read it in chunks of
   ~25KB through `execute-js` and concatenate. Verify the chunk count against the value's
   length before trusting the file.
2. Paste one block at a time, save, and reload the live post before pasting the next.
   A block that breaks the theme must be identifiable and removable on its own.
3. Never swap the template. The last template swap emptied a blog on this desk.
4. Verify visually: screenshot a post and the home page at 360x740 after the change, and
   re-run the numbers in the table above. Both, not just the numbers.

## Why the images on the twelve posts are still hotlinked

`server/images/storage.js` can already write an image into storage we control (Vercel
Blob, public, content-hashed key, long cache) and `POST /api/images` uses it for editor
uploads. What is missing is a step that fetches a remote URL and puts it there: the
publish path only ever optimises the hotlink (`server/images/remote.js`). Until that
exists, a press CDN that reorganises its media library breaks a hero on our pages.

## Applied 17 December 2026 - all seven blocks are live

Backup of the theme before any edit: `reports/theme/ai-pulse-theme-backup-20261217.xml`
(182,589 bytes, read from the Blogger HTML editor in eight chunks, verified against the
editor's own length, and confirmed to contain none of the new block ids).

Applied in three saves, each verified on the live blog before the next:

1. `bs-title-inset`, `bs-caption`, `bs-contrast` (post pages)
2. `bs-home-inset`, `bs-header-h` (home)
3. `bs-footer-credit`, plus one block that was not in the first draft, `bs-perf-site`

`bs-perf-site` extends the existing no-webfont rule from post pages to every view. The
home page was still fetching Roboto 400 (and declaring the unused 300 italic); on Android
the system UI font is Roboto, so this is byte-negative and visually identical on the phone
that matters. Measured on the live home page at 360px: font requests 1 -> 0.

### Before and after, measured at 360px on the live pages

| Defect | Before | After |
|---|---|---|
| Post title | flush at `x=0`, 22.4px | `padding-left 17.6px`, 25.92px (above the 25.29px h2) |
| Caption | 17.44px / 30px, body-sized | 13.52px / 19.6px |
| Date line | `#6b7280` = 4.05:1 on `#eee` | `#565c66` = about 6.3:1 |
| Home list | 8px inset, titles 296px vs 344px excerpts | 17.6px padding inside the shell, titles full width |
| Header height | 94px home / 53px post | 56px on both |
| Item divider | `1px #808080` | `1px #d5d8dc` |
| Footer credit | "Theme images by Michael Elkan" shown | hidden; "Powered by Blogger" kept |
| Font requests, home page | 1 (Roboto 400) | 0 |

No horizontal overflow at 360 on the post, the home page or the About page
(`scrollWidth` 360 on all three). Screenshots: `reports/design/`.

Not done, still open: the theme's own `bs-medium` title rule is still overridden by an
earlier `!important` rule, which is why the title needed its own block rather than one
line in `bs-medium`; consolidating the blocks is a cleanup for a quiet day, not a fix.

## Settled 17 December: the footer rule for both blogs

Owner decision, relayed by main after the two blogs were found to disagree: **keep
"Powered by Blogger", drop the theme-photo credit** ("Theme images by Michael Elkan").
The platform attribution is honest and costs nothing; the theme-photo line credits stock
photography the Indie theme no longer shows on either blog, so it is a false credit on a
page that otherwise looks custom.

AI Pulse already does this (`bs-footer-credit` hides `.footer .image-attribution` only).
The games blog still printed both lines when checked at 14:47 IST on 17 December; the
games desk applies its own half. Do not re-add the theme credit here, and do not remove
"Powered by Blogger".
