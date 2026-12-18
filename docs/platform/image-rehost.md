# Fetch, resize, re-host: the missing image step

Platform queue note, 18 December 2026, from the AI Pulse desk. Two things that look
separate are the same missing function, so they should be built together.

## What is missing

Nothing in the app fetches a remote image, resizes it and stores it. The publish path
takes an image URL and optimises the *hotlink* (`server/images/remote.js`): it picks
responsive sources from the image's own host and refuses to plan a hero below 1200px
wide. The storage driver that could hold a resized copy already exists
(`server/images/storage.js` writes to Vercel Blob, public, content-hashed key, long
cache) and is already used by `POST /api/images` for editor uploads.

So the pieces exist; the verb joining them does not.

## Why it matters, with the measurements

A publisher who serves exactly one size keeps a megabyte hero on a phone.

Measured 18 December 2026 on the live AI Pulse posts, HEAD request with a blogspot
referrer, at a 325px display slot:

| Image | Weight | Smaller variant available |
|---|---|---|
| Gemini key art (Google) | 946 KB | no - every smaller width returns an XML error |
| GPT-6.3 Astra art (cdn.openai.com) | 570 KB | no - width parameters ignored |
| DeepSeek benchmark table | 280 KB | no |
| California order graphic (WordPress) | 1175 KB -> 452 KB | yes, one size down |
| Fireworks title art (Sanity) | 363 KB -> 20 KB | yes, WebP at w=900 |
| OpenAI Skydive screenshot (Contentful) | 239 KB -> 9 KB | yes, WebP at w=800 |

Three of the twelve had a lighter variant and were swapped by hand. The other three could
not be: their hosts serve one size. Hero weight across the twelve fell from about 4.1 MB
to about 2.8 MB, and the remaining 1.8 MB of it is those three files.

## The two gaps it closes

1. **The image picker.** It defaults to Commons/stock because it can only plan sources on
   hosts that publish fixed thumbnail widths. With a fetch-resize-store step it can take
   a press-kit URL from any host, store a copy we control, and serve that - which is what
   the desk's image rule now requires (`docs/desk/ai-pulse-image-rule.md`).
2. **Hotlink fragility.** All twelve heroes point at newsroom CDNs. A media library
   reorganisation breaks a hero and leaves a caption pointing at a dead page. A stored
   copy removes that failure mode entirely.

## Shape of the fix

One function, used in two places:

`fetchAndStore(url, { maxWidth }) -> { url, bytes, width, height }` - fetch with a
timeout and a size cap, run it through the existing compression pipeline, `put()` it in
image storage, return the public URL. Then:

- the publish path calls it for the hero, so the post body carries our URL, not the CDN's;
- the picker calls it for whatever URL the editor supplies, so a press-kit image is
  accepted from any host;
- `scripts/` gets a one-shot mode to re-host the images already on live posts, which is
  the only way the three heavy heroes above get smaller.

Keep the source URL in the caption link and in the post's `sources`, so the credit still
points at the publisher even though the bytes are ours.
