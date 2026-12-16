# Platform queue

Order is set by the user-facing impact, not by interest. Each item that lands becomes that
day's row in `change-log.md`.

1. **Ledger durability.** A publish must be able to prove it was a publish. The row is
   written at publish time into the durable store, not only the instance's SQLite, and
   `/api/publish-log` reads that store as the source of truth. The sync must enumerate the
   signed-in account's blogs from the Blogger API, not from the instance's `blogs` table.
   Evidence: 16 December, 12 ledger rows all AI Pulse, `publish-log/sync` scanning exactly
   AI Pulse's 14 posts and adding none, two Setve Guides publishes invisible.

2. **Update a published post in place.** `docs/platform/evergreen-updates.md` is the
   contract: same URL, claim gate on the new body, a revision per update with a SHA-256
   body digest and a required note, and a `publishedAt` change that must name the fact that
   changed. Ledger keeps one row per page with its revisions. Acceptance case:
   `setveguides.blogspot.com/2026/12/metroid-ravenous-release-date-platforms.html`.

3. **Save draft must stop publishing.** "Save draft" currently creates a Blogger draft, and
   the editor autosaves about a second after typing, so working drafts leave remote objects
   in the user's account. Decide: a real local draft, or an explicit draft-to-Blogger action.

4. **Stray Blogger draft cleanup.** Clear the drafts already created, but never delete one
   that holds content the local draft does not.

5. **Image source.** The picker defaults to Wikimedia stock, which is how twelve posts got
   images that are not of their subject. A post carries a press-kit or official-media URL
   chosen per post, with the source recorded and the credit generated from it; stock stays
   possible but is never the default, and an image with no recorded source fails the same
   way a missing source does.

6. **Release the browser lease as soon as a theme change is verified** - before the report,
   not after. Another desk has been blocked on the signed-in browser while a lease sat
   through a reporting step.
