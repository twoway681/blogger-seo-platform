# Storage runbook: moving the app off Vercel Blob

Written 20 December 2026, the morning the Blob account went over its allowance and Vercel
suspended all three stores at once. Publishing stopped, the Google refresh token became
unreadable because it lives in the same store, and a live post was left with a dead chart.

The code is in place. What follows is the part that needs a database to exist.

## What is already built

- `server/storage/objects.js` has a `redis` driver: the same `put / get / delete / list` the
  interface already had, spoken to Upstash over its REST API.
- `server/images/storage.js` has a `repo` driver: an image is committed to the repository and
  served from its raw URL.
- `server/config.js` resolves `redis` when both Upstash variables are set, and `repo` when both
  GitHub variables are set. With neither, it resolves exactly as it did before.
- The app logs one line at boot: `[storage] object store: <driver>; images: <driver>`.

## Variables, and what each one does

| Variable | Needed for | Notes |
| --- | --- | --- |
| `UPSTASH_REDIS_REST_URL` | drafts, ledger, theme snapshots | From the Upstash database's REST API tab |
| `UPSTASH_REDIS_REST_TOKEN` | same | Secret. Never in the repo, never in a message |
| `GITHUB_IMAGES_REPO` | images | `twoway681/blogger-seo-platform` |
| `GITHUB_IMAGES_TOKEN` | images | Needs `contents:write`. A fine-grained token scoped to this repo is enough |
| `GITHUB_IMAGES_BRANCH` | images | Defaults to `main` |
| `GITHUB_IMAGES_PATH` | images | Defaults to `docs/desk/assets/uploads` |

`DRAFTS_STORAGE` and `IMAGE_STORAGE` stay at `auto`. Pinning either to `local` on Vercel means
the instance's own disk, which is thrown away between requests.

## Steps

1. Sign in to Upstash with GitHub (the account is `twoway681`). GitHub will ask for a device
   verification code by email to the account's inbox; the code expires in about an hour.
2. Create a Redis database: free tier, region `iad1` (the app's functions run there).
3. Open the database's REST API section, copy the `UPSTASH_REDIS_REST_URL` and
   `UPSTASH_REDIS_REST_TOKEN`.
4. Set both in Vercel production, plus the four GitHub image variables.
5. Redeploy: `npx vercel deploy --prod --yes`.
6. Read the boot log for `[storage] object store: redis; images: repo`. If it says `blob` or
   `local`, a variable is missing and the app is not using the new stores.
7. Reconnect Google once (the refresh token was in the suspended store). The app shows the
   Reconnect card; one click on `Reconnect Google Blogger`, then approve Blogger and Search
   Console.
8. Publish something small through the gate and confirm a ledger row appears in the new store.

## Owed when the suspended stores return

The old drafts, the publish ledger and the theme snapshots are inside the suspended Blob
stores. They cannot be read until the allowance resets or the plan changes. The moment they
are readable, run a one-off import of the ledger rows into Redis - it is the source for the
weekly reports - and write the date it was done here. **This is owed, not optional.**

## What this does not fix

- The Google OAuth client is still in Testing status, so refresh tokens expire every seven
  days until the app is published. That is separate from storage.
- Images written through the app now land in the repository, which means every uploaded image
  is a commit. That is acceptable at this volume and would not be at a larger one.

## Publishing a piece: the steps that are part of publishing, not memory

Verified on the 20 December Decision Tax publish (blogsmith-mxtdjmnys era deployment,
published 10:41 IST), which is where each line comes from.

1. **Body.** Paste the desk's HTML into the editor. The editor's schema has no figure node,
   so a `<figure><figcaption>` arrives as a bare `<img>` plus a separate paragraph. Until the
   schema is fixed, check the published page for `<figure>`; if it is missing, the caption is
   floating and the piece is not done.
2. **Search description.** Blogger's API cannot write it. The app's field does not reach the
   live page, and `og:description` falls back to the blog's own blurb. Set it by hand in
   Blogger: the post -> Post settings -> Search description (150 character cap). Read the
   published page's `<meta name="description">` afterwards; if it shows the blog blurb, the
   step did not take.
3. **Image.** Every image is served from the repository, never a third-party CDN and never a
   suspended store. Fetch the URL back and check for 200 before publishing.
4. **After publishing.** Read the ledger row and the draft back from Upstash
   (`publish-ledger/<day>/`, `drafts/`), then read the published page itself for the figure,
   the description and the sources. The ledger row proves the row; it proves nothing about
   the page.

A publish that fails a gate for a reason other than the desk's own measured figures is not
published "anyway": the refusal is reported with the reason it gave.

### Never edit a published post's body in Blogger's own editor

The Blogger post editor shows the body in a textarea, and that textarea is not the
document the editor saves. Writing to it and clicking Update produced the article three
times on a live page (146 KB, three tables, three bylines) on 20 December, while the
editor itself looked correct. The fix was to republish the single body from Blogsmith,
which is the path that owns the post.

Post settings is different: Search description there does save, and it is the only way to
set it, because the Blogger API cannot write that field. So the publishing checklist step
is: Blogger -> the post -> Post settings -> Search description, and touch nothing else.

Whatever you do, read the published page afterwards and count the elements. A save that
returns 200 and an editor that looks right are not evidence.
