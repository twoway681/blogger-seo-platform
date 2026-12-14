# Structured data on the live blog (audit 2026-12-14)

Audited: `https://blogsmithai.blogspot.com` — the eight live posts, the hub
(`/p/all-posts.html`), About and Contact. Node types checked: Article family
(`Article` / `NewsArticle` / `BlogPosting`), `BreadcrumbList`, `FAQPage`.

Sources used to judge "what Google accepts" (read 2026-12-14):

- Article: <https://developers.google.com/search/docs/appearance/structured-data/article>
  — supported types are `Article`, `NewsArticle`, `BlogPosting`; the properties Google
  lists are `headline`, `image`, `datePublished`, `dateModified`, `author` (+ `author.name`,
  `author.url`) and `publisher`. There are no required properties in the current doc, so a
  missing `publisher` is not an eligibility error — but naming the wrong publisher is
  still wrong data.
- Breadcrumb: <https://developers.google.com/search/docs/appearance/structured-data/breadcrumb>
  — at least two `ListItem`s; `position`, `name` and `item` are required, except that the
  last item may omit `item`.
- Rich result gallery: <https://developers.google.com/search/docs/appearance/structured-data/search-gallery>
  — lists Education Q&A and Q&A Pages, and **no FAQ entry**. The old
  `/structured-data/faqpage` page now redirects to the docs index. `FAQPage` is valid
  schema.org but is not a supported Google rich result.

Reproduce the whole audit with `node scripts/schema-audit.js --blog https://blogsmithai.blogspot.com`
(or `--dir <folder of saved HTML> --base <blog URL>` offline). It exits 1 on any error.

## What each URL emitted at audit time

| URL | JSON-LD nodes | Errors |
| --- | --- | --- |
| `/2026/12/a-701-vulnerability-patcher-at-one.html` | BlogPosting, BreadcrumbList | publisher `Blogger`; breadcrumb position 1 `item` is `/` |
| `/2026/12/california-orders-ai-emergency-shutoff.html` | BlogPosting, BreadcrumbList | publisher `Blogger` |
| `/2026/12/claude-agents-now-run-inside-aws-what.html` | BlogPosting, BreadcrumbList | publisher `Blogger`; description carries `&#39;` |
| `/2026/12/gpt-63-astra-90-chrome-exploit-rate-is.html` | BlogPosting, BreadcrumbList | publisher `Blogger` |
| `/2026/12/nipah-in-telangana-seven-confirmed.html` | BlogPosting, BreadcrumbList | publisher `Blogger`; description carries `&#39;` |
| `/2026/12/openais-four-rung-price-ladder-why-gpt.html` | BlogPosting, BreadcrumbList | publisher `Blogger`; breadcrumb position 1 `item` is `/`; description carries `&#39;` |
| `/2026/12/the-cheapest-model-is-one-you-do-not.html` | BlogPosting, BreadcrumbList | publisher `Blogger` |
| `/2026/12/two-ai-moves-that-matter-this-week.html` | BlogPosting, BreadcrumbList | publisher `Blogger`; description carries `&#39;` |
| `/p/all-posts.html` | BlogPosting | BlogPosting on a static page; image is the Blogger default banner; publisher `Blogger`; description carries `&#39;` |
| `/p/about.html` | BlogPosting | BlogPosting on a static page; image is the Blogger default banner; publisher `Blogger` |
| `/p/contact.html` | BlogPosting | BlogPosting on a static page; image is the Blogger default banner; publisher `Blogger` |

Totals: 19 errors, 27 warnings. **No duplicates anywhere** — one BlogPosting and at most
one BreadcrumbList per page, `mainEntityOfPage` matches the canonical on all eleven, and
the 13 December cleanup did remove the competing Article node and the body canonical.
**No `FAQPage` anywhere**, which is correct: no page shows a Q&A block (the posts use
question-form H2 headings and prose answers, not a Q&A component), and FAQ is not a rich
result even when marked up.

## Pipeline defects (fixed on this branch)

1. **Relative breadcrumb home URL.** `buildBreadcrumbSchema` fell back to
   `blogUrl || ''` and `blogName || 'Home'`. `addBreadcrumb` reads both from the
   `blogs` SQLite table, and that file is per-instance on Vercel, so the lookup came
   back empty for the two newest posts: their breadcrumb shipped as
   `{"name":"Home","item":"/"}` while the other six carried
   `{"name":"AI Pulse","item":"https://blogsmithai.blogspot.com/"}`. The crumb now
   resolves the home URL against the published post URL (origin fallback), so `item` is
   always absolute and the name is consistent; if no absolute URL can be built the crumb
   is skipped instead of half-built.
2. **A bad breadcrumb could never heal.** `addBreadcrumb` returned early whenever any
   `BreadcrumbList` was already present, so re-publishing a post kept the old markup.
   It now replaces the existing JSON-LD breadcrumb block and reports
   `added` / `replaced` / `skipped` instead of a bare boolean.
3. **No regression guard.** Added `scripts/schema-audit.js` (audits a live blog or saved
   HTML, exits non-zero on errors) and `tests/schema.test.js`.

Nothing in this patch changes what the live URLs emit until each post is published again
(Blogger API v3 only exposes `posts.update`, and the two broken crumbs need that call to
be replaced). The two affected URLs heal on their next publish; the other six are already
correct.

## Theme defects (open — needs a theme edit in Blogger)

The live theme is Contempo-derived and is **not in this repo** (only `templates/` is, and
those four themes emit no JSON-LD at all). Blogger API v3 has no theme resource — its
resource types are Blogs, Comments, Pages, Posts, Users, BlogUserInfos, PageViews and
PostUserInfos — so this can only be changed in Blogger: Theme → Edit HTML.

The theme's own `<script type='application/ld+json'>` block (inside the `Blog1` post
includable) is the source of the remaining errors:

- `publisher` is `{"@type":"Organization","name":"Blogger"}` with Blogger's own logo, so
  every page names the platform as its publisher.
- It renders on static pages too, so About, Contact and the hub are typed as
  `BlogPosting` with the Blogger default banner (1200×348) as the article image.
- `author` is `{"@type":"Person","name":"AI Pulse"}` with no `url`.

Keep the theme's existing `data:` references and change only the shape:

```json
"publisher": {
  "@type": "Organization",
  "name": "AI Pulse",
  "url": "https://blogsmithai.blogspot.com/",
  "logo": { "@type": "ImageObject", "url": "<a 600x60-or-smaller logo you own>", "width": 600, "height": 60 }
},
"author": { "@type": "Organization", "name": "AI Pulse", "url": "https://blogsmithai.blogspot.com/p/about.html" }
```

and wrap the block so static pages get a page type instead of an article:

```xml
<b:if cond='data:blog.pageType == &quot;item&quot;'>
  <!-- the BlogPosting block, with the publisher/author above -->
<b:else/>
  <script type='application/ld+json'>{"@context":"https://schema.org","@type":"WebPage","name":"<data:blog.pageName/>","url":"<data:blog.url/>","isPartOf":{"@type":"WebSite","name":"AI Pulse","url":"<data:blog.homepageUrl/>"}}</script>
</b:if>
```

Using `Organization` for `author` is deliberate: Google accepts `Person` or
`Organization`, and the blog has no named human author. If a real byline is added later,
switch to `Person` with a `url` to an author page.

`description` in that block is built from the HTML-escaped post snippet, which is why four
posts and the hub carry a literal `&#39;` inside the JSON-LD string. Pass it through the
theme's JSON-escaped form (as the `headline` already is) so text fields are plain.

## Content defect (open — live post edit)

`/2026/12/two-ai-moves-that-matter-this-week.html` opens with the same sentence four
times, interleaved: the first paragraph reads
"Two stories matter this week: California's emergency AI shut-offTwo stories matter this
week: … order, and AWS running Anthropic agents inside customer accounts. order, and AWS
running Anthropic agents inside customer accounts." then repeats the full sentence twice
more. That is visible on the page and is also what Blogger put in the JSON-LD
`description`. It needs a post edit, not a schema fix.

## Not verified

- Google's Rich Results Test / Search Console validation for these URLs. The audit above
  applies the documented rules to the served HTML; it is not Google's own verdict.
- Whether the theme edit above uploads cleanly: the `data:` references must be checked
  against the theme's current block (I could not read the theme XML, since it is not in
  this repo and the API cannot fetch it).
- Whether Google shows a breadcrumb rich result for the blog at all; the markup is
  eligible but breadcrumbs are usually taken from the URL path for `*.blogspot.com`.
