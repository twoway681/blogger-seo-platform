# Reader instrumentation: what has to be true for the number to mean something

Written 21 December 2026, after the audit that found 16 of 33 live posts could not record a
reader at all. `docs/read-measurement.md` says why the counter exists and what it stores. This
document is the contract for whether a given page is actually counted, and the five things that
keep it honest.

## 1. A page is instrumented only when its beacon reports to the app

Presence of the word `measure` in a page is not instrumented. The FTC post carried a beacon that
posted to `blogsmithai.blogspot.com/api/measure` - the blog, not the app - so every reader's hit
was a 404, and every check that only looked for "a beacon" called the post covered.

The test is the URL: `https://blogsmith-app.vercel.app/api/measure`.

```
node scripts/instrument-posts.mjs                        # dry run, both kinds of gap listed
node scripts/instrument-posts.mjs --apply                # append missing, repoint wrong
node scripts/instrument-posts.mjs --blog https://setveguides.blogspot.com --apply
```

A missing beacon is appended. A mispointed one is repointed in place, so a post never ends up
with two beacons. The script needs a Google token with the `blogger` scope; the app's own
refresh token is not reachable from a shell, so when no token is at hand the same edit can be
made in Blogger's post editor in HTML view (append the snippet, or replace the URL).

## 2. The theme carries the same snippet, once

The body beacon only exists in posts the platform published after the snippet shipped. A post
edited in Blogger's own editor, a page, and the home page are covered only by the theme.

```
node scripts/instrument-posts.mjs --theme > /tmp/theme-snippet.html
```

Paste the file into the blog's theme immediately before `</body>` (Blogger: Theme > Customise >
Edit HTML), then save. Do it once per blog. The snippet is wrapped in CDATA because a theme is
XML; a bare `&` or `<` in a script stops the theme saving.

**Why body and theme cannot double count.** Both snippets share one guard, `window.__bsMeasure`:
whichever runs first sends the hit and sets the flag, and the other stands down. The theme copy
also scans the document for another beacon script and refuses to fire when it finds one, which
covers every post published before the guard existed - those bodies carry an unguarded beacon and
would otherwise be counted a second time by the theme.

## 3. Our own checks are labelled, not guessed at

The desk's check of a post it just published is a real browser on the real page, and until now it
landed as a reader. The flag is `d=1` in the beacon, and there are two ways to set it:

- **The desk browser carries the cookie.** Set once per browser profile, on each blog's domain:

  ```js
  document.cookie = 'bs_desk=1; path=/; max-age=31536000; samesite=lax';
  ```

  Every page opened in that browser afterwards is a desk hit, with nobody remembering a query
  string. This is the structural half, and the one that survives a person in a hurry.
- **The URL carries `?desk=1`.** `server/lib/desk-url.js` exports `withDesk(url)`; every script
  that opens a blog page for a check goes through it rather than composing a blog URL by hand
  (`scripts/desk/capture.cjs`, `server/publish/verify.js`).

A desk hit is stored and counted separately (`deskHits`), never as a reader.

## 4. The canary, so a broken store is not a zero

`GET /api/measure/canary` writes one synthetic desk hit - a path that can never be a real post,
`/0000/00/canary.html` - and then reads it back from the store. `ok: true` means the store took
the write and returned it. A store that cannot write, or cannot read its own write, answers 503
with `ok: false` and the reason.

Vercel runs it daily (`vercel.json`, `0 3 * * *` = 08:30 IST) with `CRON_SECRET` when that
variable is set. A canary event is never a view, a reader or a post: `rollup()` counts it as
`canaryHits` and nothing else. A day with `canaryHits: 0` is a day to distrust the rest of the
numbers, not a day with no readers.

## 5. What is written off

**15-19 December 2026 is permanently uninstrumented.** The Blob store was suspended on 20
December and the counts written to it between those dates cannot be read back, so nothing from
that window can be recovered. The counter read 4 views and 2 readers all-time after the move to
Redis; the Saturday report's 56 views and 69 reader-days came from the suspended store and are
not reproducible. Every number before 20 December 2026 is a quote from a store that no longer
answers, and should be reported as such rather than as a baseline.

## Coverage measured on the live blogs, 21 December 2026

Read from each blog's own feed (`feeds/posts/default?alt=json`), whose `content` field is the
stored post body, then each edited post's page fetched back and read.

| Blog | Live posts | Exactly one beacon, reporting to the app |
| --- | ---: | ---: |
| AI Pulse (`blogsmithai.blogspot.com`) | 22 | 22 |
| Setve Guides (`setveguides.blogspot.com`) | 12 | 12 |
| **Total** | **34** | **34** |

How it got there, on the evening of 21 December: the FTC post's beacon was repointed from the
blog to the app; the 7 posts published on or after 15 December and the 8 older ones from 12-14
December were each opened in Blogger's HTML view, given the same 632-byte snippet the publish
path emits, and saved. Every save was checked three ways on the live page - exactly one beacon,
reporting to `https://blogsmith-app.vercel.app/api/measure`; the publish date unchanged; the H1
and body unchanged - and no post's words were touched.

The theme snippet is therefore belt-and-braces rather than the only cover: it is still worth
pasting, because a post written in Blogger's own editor later would otherwise ship unmeasured
until someone noticed. Until it is in, `scripts/desk/capture.cjs` is what catches that.
