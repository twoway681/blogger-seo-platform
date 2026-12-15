# The crawler and feed-reader surface

Everything a search crawler or a reader's feed reader touches on a Blogger blog:
`robots.txt`, the Atom and RSS feeds, `sitemap.xml`, `sitemap-pages.xml`, the
favicon and touch icons, the error page, and the pagination links. None of it is
written by the publish path, which is exactly why it rots: nothing in the app
fails when a `Disallow` line cuts the crawler off from every post after the first
page.

`scripts/crawl-audit.js` checks all of it against the live blog.

```
node scripts/crawl-audit.js                       # https://blogsmithai.blogspot.com
node scripts/crawl-audit.js --blog https://example.blogspot.com
node scripts/crawl-audit.js --json                # machine-readable
node scripts/crawl-audit.js --no-status           # skip the per-URL status pass
```

Exit code 1 when any finding is an error. The checks themselves are in
`server/crawl/surface.js` and are pure, so `tests/crawl-surface.test.js` proves
each rule against a hand-written fixture instead of the network.

## Two traps the script encodes

**Blogger's bot check looks like a redirect.** Ask for a dozen URLs in a row and
Blogger answers `302` to `google.com/sorry`. Read as a redirect, that is three
sitemap URLs that "redirect instead of resolving" and a broken crawl surface.
Any response whose `Location` is a `google.com/sorry` URL is retried once, then
reported as *unverified*, never as broken.

**The paginated home page is a `/search` URL.** Blogger serves page 2 onward from
`/search?updated-max=...&max-results=7`. Every stock theme links to it as "older
posts". A `Disallow: /search` line, which Blogger's own default `robots.txt`
ships, therefore blocks the only path from the home page to the older posts.
The sitemap still lists them, so nothing 404s and nothing looks wrong in the
dashboard; the posts simply stop getting internal links.

## What the rules are, and where they come from

- **robots.txt matching.** Google picks the single group whose `user-agent` is the
  most specific match and ignores every other group. Inside that group the longest
  matching path wins, and the least restrictive rule wins a tie. Order does not
  matter. Read from
  <https://developers.google.com/search/docs/crawling-indexing/robots/robots_txt>
  on 2026-12-15.
- **Favicons.** Square, at least 8x8px, and Google recommends larger than 48x48px;
  the href may point at another host. Read from
  <https://developers.google.com/search/docs/appearance/favicon-in-search>
  (updated 2026-10-27) on 2026-12-15. The older "multiple of 48px" wording is gone,
  so the check reports a small icon as below the recommendation rather than
  ineligible.
- **Feeds.** A reader renders entry content on its own domain, so every `src` and
  `href` inside it has to be absolute; an entry with no content shows as a
  headline; the entry count should match what `sitemap.xml` lists or a reader and
  a crawler see different blogs.

## Found on 2026-12-15 (live run: 3 errors, 8 warnings, 34 ok)

### Errors

1. **`robots.txt` blocks the pagination, so the crawler stops at the home page.**
   `Disallow: /search` covers `/search?updated-max=...`, which is where the
   "More posts" link on the home page points. Reported twice, because it is one
   cause with two symptoms: `robots-allows-pagination` reads the rule, and
   `pagination-crawlable` reads the link the theme actually emits.

   What it costs today is smaller than it looks, and worth stating precisely:
   `/p/all-posts.html` lists all ten posts, is linked from the home page, and is
   not blocked, so the three posts past page one are still one hop from the home
   page. The pagination route itself is a dead end, and the blog is one edit away
   from losing its only other path. Fix: the `robots.txt` text below.
2. **`sitemap-pages.xml` is not declared in `robots.txt`.** Blogger does serve it
   (`https://blogsmithai.blogspot.com/sitemap-pages.xml`, four page URLs: the AI
   hub, About, Contact, All posts), and `sitemap.xml` lists posts only, so this is
   the one sitemap that carries the pages. The publish path submits it to Search
   Console when a hub page is *created*; after that nothing points at it. Fix: the
   second `Sitemap:` line below, plus the resubmission change in
   `server/routes/api.js` so an updated hub resubmits too.

### Warnings

- **The feed carries no description** (both feeds). The blog's own Description
  setting is empty, so Atom `<subtitle>` and RSS `<description>` are blank in every
  reader. The theme hardcodes a meta description instead, which the feed never
  reads.
- **The favicon is Blogger's default orange B, 16x16 and 32x32.** Eligible, but
  under Google's size recommendation, and it is not the brand. No
  `apple-touch-icon`, so an iOS home-screen bookmark gets a page screenshot.
- **Page 2 has no link back to page 1.** The theme renders only the "older posts"
  link, so a reader who lands on a paginated page can only leave through the logo.
- **No `rel=next`/`rel=prev` in the head.** Google dropped them as an indexing
  signal, so this is the weakest finding: the real defect is that the pagination
  URL is blocked. It is listed because the only place to add them is the theme, and
  the pagination URL is not available to the `<head>` in this theme
  (`data:olderPageUrl` is widget-scoped), so it cannot be fixed from code.
- **The error page strands the reader.** A missing URL returns a real 404 (good),
  and the body is the bare "Sorry, the page you were looking for in this blog does
  not exist." with no link home and no search box. It also carries no `noindex`,
  which only matters if the 404 status ever changes.

### Verified fine, no action

- Atom and RSS both parse, 10 entries each, matching the 10 post URLs in
  `sitemap.xml` and `openSearch:totalResults=10`. Full content, not summaries.
  Every URL inside entry content is absolute. No duplicate entries.
- `sitemap.xml`: 10 post URLs, all 200, all with `lastmod`, all on the blog's host.
  `sitemap-pages.xml`: 4 page URLs, all 200.
- Autodiscovery (`application/atom+xml` and `application/rss+xml`) is present in
  the head of the home page, a post, and a static page.
- A missing URL returns a real `404`, not a soft 200.
- The feed answers `If-Modified-Since` with `304`, so readers poll cheaply.
- Mobile: a mobile user agent is `302`-ed to `?m=1`, and that page canonicalises to
  the clean URL, so nothing splits. Desktop `HEAD /` returns `204` with no body;
  that is Blogger's own behaviour and `GET` is fine.

## The fixes, in the order worth doing them

Two of these are Blogger settings, not code. The Blogger API cannot read or write
theme templates (`docs/blogger-api-gotchas.md`), so the theme edits below are
handed over as exact text rather than applied.

### 1. robots.txt — Settings > Crawlers and indexing > custom robots.txt

Replace the whole file with this. Both `Sitemap:` lines are needed: `sitemap.xml`
carries posts, `sitemap-pages.xml` carries the pages, and nothing else lists the
pages. `Allow: /search?updated-max=` is longer than `Disallow: /search`, so the
pagination is crawlable while `/search?q=` and `/search/label/` stay blocked.

```
User-agent: Mediapartners-Google
Disallow: 

User-agent: *
Allow: /search?updated-max=
Disallow: /search
Disallow: /share-widget
Allow: /

Sitemap: https://blogsmithai.blogspot.com/sitemap.xml
Sitemap: https://blogsmithai.blogspot.com/sitemap-pages.xml
```

Re-run the audit after saving: `robots-allows-pagination` and both
`robots-sitemap-*` findings should turn ok.

### 2. Icons and noindex — Theme > More actions > Edit HTML

Paste this immediately before `</head>`. It adds the icon sizes the theme does
not declare (the existing 32x32 `rel=icon` line stays; browsers pick the best one)
and keeps search results and the error page out of the index. The PNGs live in
`client/icons/` in this repo and are served at `/icons/...` once the app is
deployed; the favicon href may point at another host, which Google's docs allow.

```html
<!-- blogsmith: icons + robots -->
<link href='https://blogsmith-app.vercel.app/icons/icon-48.png' rel='icon' sizes='48x48' type='image/png'/>
<link href='https://blogsmith-app.vercel.app/icons/icon-96.png' rel='icon' sizes='96x96' type='image/png'/>
<link href='https://blogsmith-app.vercel.app/icons/icon-192.png' rel='icon' sizes='192x192' type='image/png'/>
<link href='https://blogsmith-app.vercel.app/icons/apple-touch-icon.png' rel='apple-touch-icon' sizes='180x180'/>
<b:if cond='data:blog.pageType == &quot;index&quot;'>
  <b:if cond='data:blog.searchQuery'>
    <meta content='noindex,follow' name='robots'/>
  </b:if>
  <b:if cond='data:blog.searchLabel'>
    <meta content='noindex,follow' name='robots'/>
  </b:if>
</b:if>
<b:if cond='data:blog.pageType == &quot;error_page&quot;'>
  <meta content='noindex' name='robots'/>
</b:if>
```

### 3. Favicon — Settings > Favicon

Upload `client/favicon.ico` from this repo (16x16, 32x32 and 48x48 of the
Blogsmith mark). That replaces Blogger's orange B everywhere the browser asks for
`/favicon.ico`; the PNG links above cover the larger sizes.

### 4. Blog description — Settings > Basic > Description

Set it to the line the theme already uses as its meta description, so the feed and
the search result agree:

> AI Pulse covers the AI news that changes what builders do: model releases and
> prices, safety ratings, and the policy behind them.

### 5. Optional: a way back from page 2, and from the error page

Both are edits inside the Blog widget rather than insertions before `</head>`, so
preview them before saving.

- Newer posts: find `<b:if cond='data:olderPageUrl'>` in the Blog widget's pager
  and add the sibling above it. The class names match the theme's existing pager
  styling.
  ```html
  <b:if cond='data:newerPageUrl'>
    <a class='blog-pager-newer-link flat-button ripple' expr:href='data:newerPageUrl' expr:title='data:newerPageTitle'><data:newerPageTitle/></a>
  </b:if>
  ```
- Error page: after `<div class='status-msg-body'>`, add
  ```html
  <b:if cond='data:blog.pageType == &quot;error_page&quot;'>
    <p><a expr:href='data:blog.homepageUrl'>Back to all posts</a></p>
  </b:if>
  ```

## Re-checking

Run the audit after any theme or `robots.txt` change. It is also safe to run from
the weekly report: it reads only public URLs, needs no credentials, and takes about
30 seconds at the default 1.5s spacing between requests.
