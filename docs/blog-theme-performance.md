# The blog's own theme: what a reader waits for on a phone

Measured 15 December 2026 on the live post
`/2026/12/britains-ai-plan-buys-in-and-guardrails.html`, in a server-side Chrome at
360x740 with an Android user agent, from a cold browser profile (no cache, no cookies).
The app has had a performance pass; the Blogger theme has not, and this is what it costs.

Blogger redirects a phone to `?m=1`. That is the same template with the same CSS blocks,
so one measurement covers both.

## Method, and its limit

Byte counts, request counts and origins are measured: `PerformanceResourceTiming` for
what the browser fetched, `curl` for the third-party bundles whose `transferSize` the
browser withholds without a `Timing-Allow-Origin` header. Paint, DOMContentLoaded and load
are measured. CLS is measured from buffered `layout-shift` entries.

**Not measured: a throttled connection.** The cloud browser exposes no network
throttling control, so any "on 4G" number here is arithmetic from measured bytes and
request counts, and is labelled as such. The cold-start timings are real but include the
browser's own cold DNS and TLS to Google, which is slower than a reader's warm phone.

## What the reader waits for, before any change

Cold visit, 360px, mobile UA:

| | bytes | requests |
| --- | --- | --- |
| HTML (28.8KB gzip; 130.7KB decoded, 73KB of it inline CSS) | 28,805 | 1 |
| Web fonts (Roboto 400 latin 37.8KB, Roboto 300 italic latin 18.7KB) | 56,496 | 2 |
| JavaScript (`widgets.js` 53.1KB, `indie_compiled.js` 49.8KB, `comment_from_post_iframe.js` 6.5KB) | 109,438 | 3 |
| Images (hero 330px webp 27.9KB + three 72px Popular Posts thumbs 15.4KB) | 43,362 | 4 |
| Sprite, favicon | 3,256 | 2 |
| **Total** | **241,357 (236KB)** | **14** |

Six origins: `blogsmithai.blogspot.com`, `www.blogger.com`, `resources.blogblog.com`,
`fonts.gstatic.com`, `upload.wikimedia.org`, `lh3.googleusercontent.com`. Every new origin
costs a DNS lookup and a TLS handshake before its first byte.

Fonts plus JavaScript are 166KB, 70% of the page. The article itself is a few KB of text.

Measured timeline, cold profile (unthrottled): TTFB 3.63s, first paint 3.94s,
DOMContentLoaded 5.94s, load 11.71s. Warm: TTFB 0.29s, first paint 0.38s, load 0.49s.
The 3.6s TTFB is cold DNS and TLS plus Blogger's `?m=1` redirect, not a reader's network.
The load event at 11.7s was the three below-fold thumbnails (7.1-7.8s) and the favicon.

On Slow 4G (1.6 Mbit/s, 150ms RTT) the same bytes are roughly: text visible at about 1.0s
(HTML and inline CSS only, nothing render-blocking), the chrome reflowing at about 1.6s
when the two Roboto files land, controls live at about 2.2s when the 109KB of JavaScript
lands, and below-fold thumbnails after that. That column is arithmetic, not a throttled run.

### The fonts are the worst value on the page

The theme declares 33 `@font-face` rules (17KB of inline CSS) across Damion, Playfair
Display 900 and Roboto. On a post page:

- Playfair Display and Damion are used by **no element** on either the post or the home
  page, so they never download. They are 17KB of declarations doing nothing.
- Roboto 400 and Roboto 700 are used by 184 elements: navigation, dates, share buttons,
  the sidebar, the footer. On Android the system UI font *is* Roboto, so the reader sees
  the same letterforms whether or not the file downloads.
- Roboto 300 italic downloads on every cold visit and is used by **no element**: 18.7KB
  for nothing.

### Image against slot

The hero renders 213x131 CSS px inside a 293px reading column: Blogger's stock
`figure { margin: 0 40px }` spends 80px of a 360px screen on side margin. The `sizes`
hint in `server/images/remote.js` was set to `calc(100vw - 147px)` to match that, so the
file chosen is correct for the slot: 330px webp (27.9KB) at DPR 1, the 500px webp at the
DPR 2 of a Galaxy A20s. Nothing is oversized; the image is simply too small for the column.

### Layout shift

CLS is 0.00 with no `layout-shift` entries: the hero carries `width`/`height` and a
`width:100%;height:auto` style, so its box is reserved before it loads. The font swap
changes glyph widths inside blocks but moves no block, so it does not register.

## The change, and what it buys

One added `<style>` block in the theme, and one constant in the image pipeline.

| item | before | after |
| --- | --- | --- |
| Web fonts on a post page | 56.5KB, 2 requests, 1 origin | 0 |
| Elements resolving to Roboto / Playfair / Damion | 184 | 0 |
| Total transfer, cold | 236KB / 14 requests / 6 origins | 180KB / 12 requests / 5 origins |
| Hero width at 360px | 213px in a 293px column | 293px, flush with the text |
| CLS | 0.00 | 0.00 |

The font change is byte-negative and, on the phone that matters, invisible: Android's
system font is Roboto. On desktop it becomes Segoe UI or SF, a small typographic change.

The figure change costs no bytes: the phone `srcset` tops out at 500px, and a 293px slot
at DPR 2 asks for 586px, which resolves to the same 500px file the 213px slot already got.

## Theme edit

In Blogger: **Theme > Edit HTML**. Find the block that ends
`</style><meta content='max-image-preview:large' name='robots'/>` (the last of the
`bs-` blocks, `bs-heading-hierarchy`) and paste this immediately after its `</style>`,
before that `meta`:

```html
<style id='bs-perf'>
/* bs-perf: no webfont on a post page. Android's own UI font is Roboto, so the chrome
   looks the same and 56.5KB of woff2 stops downloading; the reading column keeps its
   serif. Playfair Display and Damion were declared but used by no element. */
body.item-view, body.item-view *:not(code):not(pre):not(kbd):not(samp) {
  font-family: system-ui, -apple-system, "Segoe UI", "Noto Sans", Arial, sans-serif !important;
}
body.item-view .post-body.entry-content,
body.item-view .post-body.entry-content *:not(code):not(pre):not(kbd):not(samp) {
  font-family: Georgia, "Iowan Old Style", "Times New Roman", serif !important;
}
body.item-view h1.post-title, body.item-view .post-title {
  font-family: Georgia, "Iowan Old Style", "Times New Roman", serif !important;
}
body.item-view code, body.item-view pre, body.item-view kbd, body.item-view samp {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace !important;
}
/* a figure gets the whole reading column on a phone: Blogger's 40px side margins were
   holding the hero at 213px inside a 293px column */
@media (max-width: 44.99rem) {
  body.item-view .post-body.entry-content figure {
    margin-left: 0 !important;
    margin-right: 0 !important;
  }
}
</style>
```

Scoped to `body.item-view` on purpose: the home page keeps its Roboto, so nothing about
the home page changes. Extending the font rule to the whole site is a one-word edit
(`body.item-view` to `body`) and saves the same 56.5KB on the home page too; it also
changes the home page's type on a desktop.

`server/images/remote.js` moves `SLOT_PHONE` from `calc(100vw - 147px)` to
`calc(100vw - 67px)` to match. **Ship the two together.** The constant with the old theme
asks for a source wider than the slot; the theme with the old constant leaves the hero at
213px.

## What is still on the page, and why it was left

| item | cost | why it stays |
| --- | --- | --- |
| `widgets.js` | 53.1KB gzip, sync | Blogger's widget runtime: the share button, search, Popular Posts, the contact form. Removing it removes all four. |
| `indie_compiled.js` | 49.8KB gzip, async | The theme's own runtime (menu, search, share popover). Blogger-generated from the theme; not safely removable without replacing the theme. |
| `comment_from_post_iframe.js` | 6.5KB gzip, sync, mid-body | Blogger injects it with the comment form. It blocks the parser for the last third of the HTML. Deferring it breaks the inline call that follows it, and it is not in the template we can edit. |
| Popular Posts thumbnails | 15.4KB, 3 requests, below the fold | They arrive eagerly because the widget markup carries no `loading="lazy"`. The widget setting **Layout > Popular Posts > image thumbnail off** removes them; keeping the images means keeping the bytes. |
| `@font-face` declarations | 17KB of inline CSS | Generated by Blogger from the theme's font settings. They cost nothing once no element matches them, and only a theme font change removes them. |

The largest remaining win is not a tweak: this repo already ships four themes
(`templates/slate`, `paper`, `pulse`, `mono`) with zero JavaScript, zero external requests
and system fonts. Installing one drops all 109KB of Blogger JavaScript and the font
declarations with it. That is a redesign decision, not a performance patch.

## Also seen, not fixed here

The post page's header wordmark is white on `#eee`: `bs-heading-hierarchy` sets
`body.item-view .Header p.blog-title { color: #ffffff }` and the header background is
light, so "AI Pulse" is nearly invisible at 360px. One line fixes it
(`color: #14161a`), but it is a design change, not a performance one, so it is reported
rather than shipped in this patch.

## What could not be verified

- A real throttled run on a real device. The 4G column above is arithmetic.
- How the theme edit renders in Chrome on a real Galaxy A20s (the measurement browser is
  desktop Chrome in a 360px viewport with a mobile user agent, DPR 1).
- Whether Blogger's own font settings can be switched to system fonts instead, which
  would also remove the 17KB of `@font-face` declarations. The theme XML is not in this
  repo and was not read.
