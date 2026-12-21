# Updating a published post in place

Requirement, 16 December 2026: the games desk runs evergreen pages - one page per big
game, updated in place, keeping its URL, re-stamped when the facts change. The app
published new posts only, so every evergreen update was a hand edit in Blogger and the
ledger held only the original publish. This note is the contract for the route that closes
that gap.

**Built, 21 December 2026.** The route, the revision store and the desk route are in
`server/routes/api.js`; the bodies are kept by `server/posts/revisions.js`; the editor has
"Update live post" and "Revision history" on any published draft; `tests/update-published.test.js`
and `tests/desk-route.test.js` hold the contract below. What was added on top of the original
contract is under "The original is kept" and "Desk access".

## Route

`POST /api/posts/:id/update-published`

Body: `{ title?, html?, labels?, publishedAt?, sources?, claimReview?, note }` - only the
fields sent are changed. `note` is required: an update with no stated reason is how a page
quietly drifts, so a request without it is a 400. Requires the draft record to carry a `bloggerPostId` and a
`publishedUrl`; a record without them is a 409, not a silent publish.

It updates the existing Blogger post by id (`provider.updatePost`), so the URL does not
change. It never creates a post.

## Claim gate

The same `checkClaims` runs on the new body before anything is sent to Blogger, with the
sources from the draft record. A blocked update is a 409 carrying the findings, exactly
like a blocked publish - an update that changes a figure has to clear the gate on that
figure. A dry run (`mode: 'dry_run'`) reports without sending.

## Revisions

Each successful update appends a revision to the draft record:

```
revisions: [
  { at, by, titleChanged, bodyChanged, labelsChanged, publishedAtChanged,
    bodyHash, seoScore, claims: { blocking, blockingCount }, note }
]
```

`bodyHash` is a SHA-256 digest of the body as it was sent to Blogger, hex encoded. The
body itself is never copied into the revision log: the digest is enough to prove a
revision against what was live (hash the live post's body and compare) without keeping
content in a log.

`by` is the calling principal recorded by the server, never a value the client supplies.
`note` is required on every revision, and when `publishedAtChanged` is true the note must
say what substantive fact changed - not "typo", not "cleanup". A re-stamp is a claim to
the reader that the page's facts are current, and that date is the page's credibility; a
re-stamp with a cosmetic note is an algorithm play. The route rejects a publishedAt change
whose note does not name a fact change (a short list of cosmetic-only phrases is refused).
The revision list is the audit trail: what changed, when, and which desk agent did it.
The body itself is not copied into the revision - the draft record already holds the
current body, and the ledger row holds the payload that was sent.

## The original is kept

Blogger keeps no history: an update replaces the page and the body that was live a second
earlier is gone. So both bodies of a revision go into the object store before the write, keyed
by their SHA-256 (`post-revisions/<userId>/<postKey>/<sha256>.html`, where `postKey` is the
draft id or the Blogger post id for a page the app has no draft for):

- `beforeHash` - the body the update replaced, which is the page as a reader was seeing it;
- `afterHash` - the body that was sent, equal to the revision's `bodyHash`.

If the store cannot take them the update is refused (502 `revision_not_kept`) and nothing is
sent, because sending it would destroy the only copy of the page.

Two read routes make the kept bodies usable:

- `GET /api/posts/:id/revisions` - the merged log (draft record and ledger row), with `original`,
  the digest of the body the page was published with.
- `GET /api/posts/:id/revision-body?hash=<sha256>` - the stored body, with `verified` saying the
  stored text still hashes to its key.

A restore is an ordinary update: send `restoreHash` instead of `html` and the stored body is
composed, gated and sent like any other change, leaving its own revision with `restoredFrom`
set. There is no separate rollback path to get wrong.

## Desk access

`POST /api/desk/update` takes the same body as the editor's route, plus either `id` (a draft id)
or `url` (the live URL as the publish log records it), and a desk token. A desk token is scoped
to one blog, and a page on another blog is refused with 403 `out_of_scope`. `scope` on a minted
token is now `["stage", "publish", "update"]`.

## Ledger

The page stays one item with its revisions, not N publishes:

- The publish row keeps its identity (`postId` + `bloggerPostId`), and is stamped
  `revisionCount` and `lastRevisedAt` on each update.
- A `revisions` array is attached to the row (same fields as above) rather than written
  as separate publish rows, so `/api/publish-log?format=report` counts one page.
- If the update changes the SEO score, the row's score is the latest one; the history
  lives in the revisions.

## Acceptance test

1. Update a live post's body through the app.
2. The URL is unchanged.
3. The revision is recorded with its timestamp and principal.
4. The page still validates its structured data afterwards.
5. `/api/publish-log?format=report` still shows the page once, with a revision count of 1.
6. The revision's `bodyHash` matches a fresh SHA-256 of the body that is live on Blogger.
7. An update with no note is refused with 400; a `publishedAt` change whose note says only
   "typo" or similar is refused with 400.
8. A figure that is not in any source blocks the update with 409.

## Depends on

The ledger durability fix: the row and its revisions must live in the durable store, or a
revision written on one instance is invisible to the next request. See the publish-log
diagnosis of 16 December: the sync walks the instance's own `blogs` table, so a blog that
instance has never served is invisible to it.
