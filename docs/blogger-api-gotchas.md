# Blogger API gotchas we hit in production

Facts confirmed against the live blog `blogsmithai.blogspot.com` (id `5027043118126177881`)
on 14 December 2026. Each one cost time, so it is written down here rather than
rediscovered.

## The per-post search description cannot be written through the API

`posts.insert` and `posts.update` (and `PATCH`) accept `metaDescription` and
`searchDescription` in the JSON body and return **200 OK**, then silently ignore
both. The post comes back without them, and the published page keeps rendering
the blog-level description as its fallback.

- Do not add a "set the description after publishing" step to the publish path.
  It cannot work.
- The post resource also does not expose the stored search description on read:
  `kind,id,blog,published,updated,url,selfLink,title,author,replies,labels,etag`
  is the whole list.
- The description lives only in the Blogger editor's post settings. Writing it
  from an automated session is unreliable: typing into the field updates both the
  visible and the hidden textarea, `Update` reports "Changes saved", and the
  published page still shows nothing for posts that were created without one.

What this means for the platform: `composePostPayload` uses `metaDescription` for
the Article JSON-LD only. It is not sent to Blogger, because sending it does
nothing. Whether a post ends up with its own `<meta name="description">` depends
on Blogger's own behaviour, which is why the report spec treats a missing
description as a known, dated gap rather than a regression.

## Other things worth remembering

- **Templates are UI-only.** The Blogger API cannot read or write theme
  templates, so any theme change goes through the Blogger UI (Theme > More
  actions > Edit HTML). That editor is CodeMirror; the markup is 170 KB.
- **No post data inside `<head>`.** On this theme `data:posts` is empty in the
  head, so a template cannot build a per-post `<meta name="description">` there.
  Tested with `data:posts.first.title`, which rendered empty. A snippet-based
  fallback is therefore not possible.
- **`blogs.update` (PUT) does work** for the blog's own name and description.
  That is how the tagline was set.
- **Republishing does not re-render a description that Blogger does not have.**
  A `PATCH` with identical content returns 200 and leaves the page as it was.
- **Post dates render in the blog's own timezone, which is Pacific.** The feed and
  the API report publish times with a `-08:00` offset, and the post page prints the
  date in that zone, so a post published 13 December 10:11 IST shows as
  "December 12, 2026" to a reader. The report gives both times per post (IST first,
  Pacific in brackets) for exactly this reason. Changing the blog's timezone to IST
  re-dates every existing post, so it is a change for after the week-one report and
  not during it: do it in Settings > Language and formatting > Time zone, then check
  the dates on the post pages, the hub and the sitemap.
