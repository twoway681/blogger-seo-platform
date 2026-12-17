# Desk change log

One line per change to a live surface, with the number that moved. The handover explains
why; this file is what tomorrow's comparison reads.

## 2026-12-17 - AI Pulse theme (blogsmithai.blogspot.com)

Seven additive CSS blocks, applied in three saves, each verified on the rendered pages at
360px. Pre-edit theme: `reports/theme/ai-pulse-theme-backup-20261217.xml`.

| Measure (360px, live pages) | Before | After |
|---|---|---|
| Post title | flush at x=0, 22.4px | 17.6px inset, 25.92px |
| Section heading (h2) | 25.29px | 25.29px (unchanged) |
| Title vs h2 | title smaller | title larger |
| Figcaption | 17.44px / 30px | 13.52px / 19.6px |
| Date line contrast on #eee | 4.05:1 | about 6.3:1 |
| Home list inset | 8px | 17.6px inside the shell |
| Home list title width | 296px (excerpt 344px) | full width |
| Header height | 94px home / 53px post | 56px both |
| Item divider | #808080 | #d5d8dc |
| Font requests, home page | 1 | 0 |
| Horizontal overflow, post/home/About | none | none |

Blocks: `bs-title-inset`, `bs-caption`, `bs-contrast`, `bs-home-inset`, `bs-header-h`,
`bs-footer-credit`, `bs-perf-site`.

## 2026-12-16 - AI Pulse images (twelve live posts)

Every post's stock Commons image replaced with the subject's own press or product asset,
credited and linked in the caption. Twelve of twelve; no Wikimedia image left on the blog;
no two posts share an image. Detail and per-post sources: `docs/desk/ai-pulse-image-rule.md`.

## 2026-12-17 14:50 - setveguides theme: the sv blocks applied

Seven `bs-*` blocks out, eight `sv-*` blocks in, one save. Post title 22.4px -> 29px at 360
(42px at 1280), body Georgia -> system-ui 17px/27.54, header 94px home / 53px post -> 52px
both, home 1280 -> two columns. Footer: "Powered by Blogger" kept, "Theme images by Michael
Elkan" gone. No horizontal overflow at 360 or 1280. Theme 144,236 -> 189,427 chars.
