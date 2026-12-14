# Social images and Google Discover

What every post has to ship, what Blogger actually does, and what this platform now
guarantees. All measurements below are from the live blog on 14 December 2026.

## The contract

| Tag | Value | Who produces it |
| --- | --- | --- |
| `og:image` | 1200x630, reachable | Blogger, from the **first image in the post body** |
| `og:title` | the post title | Blogger |
| `og:description` | the post's own search description | Blogger, blog description as fallback |
| `twitter:card` | `summary_large_image` | Blogger |
| `robots` | `max-image-preview:large` | the theme (`templates/*/theme.xml`) |

## What Blogger does with the first image

Blogger derives `og:image` and the post's featured image from the first `<img>` in the
post body, and serves it through `lh3.googleusercontent.com/blogger_img_proxy/...`
with the suffix `=w1200-h630-p-k-no-nu`. The `no` is **no upscale**: the proxy returns
the smaller of 1200x630 and the source image.

Measured, eight posts, all with a 960px Wikimedia hero: every `og:image` came back
**960x630**. Reachable, correct format, 240px narrower than the 1200 the size implies.

There is no API for Blogger's image host, so the pipeline cannot upload a new file
there (`server/images/remote.js` explains why). What it can do is control the source
width of the hero it ships, and 1280px is a standard Wikimedia thumbnail width that
exists for every photo in use. With a 1280px source the proxy has enough pixels to
produce the full 1200x630 card.

## What changed in the pipeline

1. `server/images/remote.js`: a hero image is now planned at a source of at least
   1200px (`SOCIAL_MIN_SOURCE`), probing the 1280 and 1600 standard widths when the
   smaller thumbs would not reach it. Body images below the hero keep the small sizes.
2. `server/images/social.js` (new): reads the composed post HTML and answers whether
   the image Blogger will pick is big enough. `ensureSocialImage()` rebuilds the hero
   wider when it is not, and returns a report (`action: none | raised | blocked`).
3. `server/routes/api.js`: every publish runs `ensureSocialImage` after image
   optimization, puts the raised hero in the payload, and returns the report on the
   publish result (also stored in the draft's `lastPayloadJson`). A hero that cannot be
   fixed is logged and reported, never shipped silently.
4. `templates/*/theme.xml`: `<meta content='max-image-preview:large' name='robots'/>`
   in the head. Blogger's stock head carries no robots meta, so pages default to
   `max-image-preview:standard`.
5. `scripts/social-audit.js`: measures the live blog per post (tags, image size,
   reachability, duplicate images), and with `--apply` and credentials rewrites the
   hero of published posts to the 1280px source.

## Google Discover

From Google's own guidance (fetched 14 December 2026):

- Content is eligible once it is indexed and meets Discover's content policies. "No
  special tags or structured data are required."
- Images: at least 1200px wide, more than 300,000 total pixels, 16:9 preferred, and
  the page must allow large previews: "Enabled by the `max-image-preview:large`
  setting, or by using AMP".
- `og:image` or schema.org markup tells Google which image to use; avoid generic
  images such as a site logo, and avoid text-heavy images.

Sources:
- https://developers.google.com/search/docs/appearance/google-discover
- https://developers.google.com/search/docs/appearance/publication-dates

Where the eight posts stood against that on 14 December 2026: images 960px wide (short
of 1200), no `max-image-preview:large` (so previews stayed small), and two pairs of
posts sharing one photo. Titles, dates and the Article JSON-LD were in place.

## Known gaps this does not close

- **`og:description`.** `posts.insert` and `posts.update` accept `metaDescription` and
  silently ignore it (see `docs/blogger-api-gotchas.md`), so a post published through
  the API keeps the blog-level description as its `og:description`. Fixing it means
  typing the description into the Blogger editor's Search Description field per post.
- **Duplicate images.** The stock picker can hand the same photo to two posts. The
  audit reports it; choosing a different photo stays an editorial decision.
