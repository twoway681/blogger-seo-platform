# Platform change log

One row per day. The change comes from what actually went wrong that day - a failed
publish, an editor step that cost a desk agent time, a route that forgot a row - not from
a roadmap. Each row says what changed, what problem it solves, and the evidence that the
problem was real.

A row is never edited after the fact. A change that turns out wrong is reverted by a later
row that says so. If nothing real came up, the row says "no change today" and what was
looked at; a week of those is a verdict on the platform, not a quiet week.

## 2026-12-16 - the Sources modal never read back the passages it saved

**Changed.** `postSources()` in `client/app.js` returns the sources array as an array and
still parses a legacy JSON string. `POST /api/posts/:id/publish` treats an empty sources
array as "none loaded" rather than "clear them", falling back to the sources stored on the
draft record. Four tests added in `tests/claims-sources-persist.test.js`.

**Problem.** The Setve Guides editor pasted four quoted passages into the Sources modal,
saved repeatedly, and watched the panel stay at "Sources (0)". The publish check then ran
with links only and blocked a post that had properly quoted sources.

**Evidence it was real.** Reproduced in the live app with fetch logging: the PUT answered
200 and a follow-up GET showed the 130-character passage stored on the record, while the
button still read "Sources (0)" and the modal reopened on "No sources yet". Root cause:
`postSources()` ran `JSON.parse(state.post.sources)` on a value the API already returns as
an array; `JSON.parse` on an array stringifies it to "[object Object]" and throws, so the
helper always returned `[]`. Publishing then sent `sources: []`, which the route took as an
explicit override, so the claim gate ran on links alone.

**Verified.** Full suite 290/290. Deployed to production, `/healthz` ok, and the same draft
then showed "Sources (1)" with the saved passage in the modal. The test source was cleared
off the desk's draft afterwards so it was left as the desk had it.

**Found, not fixed, same day.** The publish ledger has no row for either Setve Guides
publish: `/api/publish-log` returns 12 rows, all AI Pulse, and `POST /publish-log/sync`
scans 14 posts (exactly AI Pulse's count) and adds none. The sync walks the `blogs` table in
the instance's own SQLite, so a blog that instance has never served is invisible to it, and
a publish row written on another instance is not readable. Next row covers the fix.
