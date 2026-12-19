# The search description: where it lives and how it gets set

A post's search description is the sentence Google shows under the headline. On these blogs it is
**not** written by the publish call, and a theme cannot synthesise one. This file is the procedure
that puts it on the page.

## Why the app cannot do it

- The Blogger API v3 has no field for it. `metaDescription` and `searchDescription` are accepted by
  the request and silently dropped, which was measured on 17 December (commit 99ca995).
- A theme cannot build one from the post body: `data:post.snippet` and `data:view.description` are
  both empty in the head, measured with probe tags on a live Setve post on 19 December. The only text
  the head can see is the post title, and a title repeated as a description is the thin result Gsh
  ruled out.
- So the description reaches the page one way: Blogger's own **Search description** control on the
  post, filled after the post is live.

## The blog setting that has to be on

Blogger -> Settings -> **Meta tags** -> **Enable search description**. With it off, the per-post
control does not exist at all; that was the state of Setve Guides until 19 December, which is why
the editor's Post settings showed only Labels, Permalink, Location, Options. AI Pulse had it on
already. Check it on any new blog before promising anyone a description.

Leave the blog-level "Search description" box empty. It is one sentence for the whole blog, and a
generic description on every page is worse than none.

## The procedure, after a post is live

1. Read the description the desk wrote for the post. It is in the app's record as `metaDescription`.
2. Open the post in Blogger's editor: `https://www.blogger.com/blog/post/edit/<blogId>/<postId>`.
3. Post settings -> **Search description** -> paste the description -> **Update**.
   - The field takes **150 characters**. Longer text is cut, so trim at a clause boundary and keep
     the desk's own words. Record the trimmed string in the report.
4. Save and wait for Blogger's "Saved" confirmation.
5. **Prove it on the served page**, not in the editor: fetch the post URL and count
   `<meta name="description">` tags. Exactly one, carrying the description. Zero means it did not
   land; two means a theme is emitting its own as well (Setve had that until 19 December).

## Where this runs

The publish wakes carry it as a step, so no desk has to remember it: the post is published, then the
description is set from the app record, then the served page is checked. If the description is
missing from the app record, that is a question for main, not something to invent on the spot.

## Theme edits: take a snapshot first

Before any theme edit, take a snapshot of the live theme, and never edit a theme that has no
snapshot. The snapshot token is a day-scoped HMAC of `theme:<blogId>:<IST day>` with the app's
`SESSION_SECRET`, so it can be minted without the browser:

```
python3 - <<'PY'
import hmac, hashlib, re, datetime, zoneinfo
env = open('/tmp/bsp/.env').read()
sec = re.search(r'^SESSION_SECRET=(.*)$', env, re.M).group(1).strip().strip('"').strip("'")
day = datetime.datetime.now(zoneinfo.ZoneInfo('Asia/Kolkata')).strftime('%Y-%m-%d')
print(hmac.new(sec.encode(), f"theme:{BLOG_ID}:{day}".encode(), hashlib.sha256).hexdigest()[:32])
PY
```

Then, from the Blogger theme editor, POST the editor's own XML to the app:

```
await fetch('https://blogsmith-app.vercel.app/api/theme-snapshot?blog=<blogId>&token=<token>',
  { method: 'POST', mode: 'no-cors', headers: { 'Content-Type': 'text/plain' },
    body: document.querySelector('.CodeMirror').CodeMirror.getValue() });
```

Confirm with `GET /api/theme-snapshot/<blogId>` (session cookie) that a new snapshot exists with
today's timestamp and a byte count equal to the editor's length. The 19 December Setve snapshot is
`theme-snapshots/4543694613019531946/2026-12-19T03-48-31-197Z.xml`, 190916 bytes.
