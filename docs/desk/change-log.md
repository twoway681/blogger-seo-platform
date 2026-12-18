# Desk change log

One line per change to a live surface, with the number that moved. The handover explains
why; this file is what tomorrow's comparison reads.

## 2026-12-18 - AI Pulse hero image weight

Three heroes swapped to the lightest variant their own CDN serves, keeping the same
image and the same caption link. Measured with a HEAD request carrying a blogspot
referrer, which is how a reader's browser fetches them.

| Post | Before | After | Change |
|---|---|---|---|
| OpenAI Skydive | 239 KB png (w=1200) | 9 KB webp (w=800) | -230 KB |
| Fireworks Forge-cyber-1 | 363 KB png (w=1400) | 20 KB webp (w=900) | -343 KB |
| California shutoff order | 1175 KB png (1280px) | 452 KB png (768x432) | -723 KB |

Hero weight across the twelve posts: about 4.1 MB -> about 2.8 MB. Verified on the live
pages at 360px: each still renders at 325px wide with its natural size intact.

Still heavy, with no smaller variant offered by the source CDN: Gemini key art 946 KB,
GPT-6.3 Astra art 570 KB, DeepSeek benchmark table 280 KB. A resized copy needs the
re-host step (`server/images/storage.js` can already store one; nothing fetches and
resizes a remote URL yet), which is the same gap the image picker has.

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
