# Topic hubs and automatic internal links

A hub is one Blogger **static page** per lane (a Blogger label), rebuilt from the live
post list every time a post in that lane publishes, plus a link from that post back to
it. Lanes are declared in `server/links/hubs.js`; the AI lane ships configured.

## Why a page and not `/search/label/AI`

The label archive is a bare reverse-chronological list rendered by the theme. It carries
no summary, no grouping, no description of the topic and no structured data, so it gives
a search engine or an AI answer nothing to quote. A hub page is ours: an answer-first
intro, the stories grouped by theme with a one-line summary each, a chronological list,
and a `CollectionPage` + `ItemList` JSON-LD block. It lives at a stable `/p/` URL that
every post in the lane links to, which is what makes the cluster crawlable.

## What happens on publish

1. **Before the payload is composed** (`withLaneHub` in `server/routes/api.js`): the
   post's labels are matched to a lane. If the lane's hub page already exists, its URL
   is read from `pages.list` and a "Filed in the AI lane" line is appended after the
   related-reading block. The URL is never guessed: if the page is not there, nothing is
   added at this step.
2. **After Blogger returns the post URL** (`syncLaneHubs`): every lane is rebuilt from
   `posts.list` (so posts published outside the app are on it too) and written with
   `pages.update`, or `pages.insert` the first time. A post whose hub line was skipped in
   step 1 gets it in the same PATCH that adds the breadcrumb, so a lane's very first
   publish still ends up linked.
3. **Discovery**: a new page is not in `sitemap.xml` - Blogger lists pages separately.
   When a hub page is created, `sitemap-pages.xml` is submitted to Search Console and the
   hub URL goes to Bing's URL Submission API, both best effort.

Failures are reported in the publish response (`hubs`, `hubLine`, `pagesSitemap`) and
never fail the publish: the post is already live by then.

## Editing the lanes

```js
// server/links/hubs.js
{ key: 'ai', label: 'AI', pageTitle: 'AI hub', laneName: 'AI lane',
  intro: '{blog} writes about ...',
  sections: [{ key: 'safety', name: 'Safety, security and policy',
               labels: ['security'], terms: ['vulnerab', 'cyber', 'shutoff'] }, ...] }
```

- `label` is the Blogger label that defines the lane; matching ignores case and spacing.
- `pageTitle` is how the page is found again (`pages.list` by title), so renaming it
  orphans the old page.
- A post lands in the first section whose label or terms match it; the newest three go
  under "Latest" first. Anything unmatched lands in "More in the lane", so no post is
  dropped. The chronological list then covers the whole lane.
- The page body uses inline styles only and one column: Blogger strips `<style>` blocks,
  and the theme owns the column width, so the page has to read at 360px on its own.

## API

- `GET /api/blogs/:blogId/hubs` - each lane with its posts, page URL and generated HTML.
  Reads only.
- `POST /api/blogs/:blogId/hubs/sync` - rebuild the pages now. Refuses in `dry_run`.
