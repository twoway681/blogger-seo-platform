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

## 2026-12-17 - a repeated "Publish now" wrote two live posts

**Changed.** `POST /api/posts/:id/publish` is idempotent for 120 seconds: a second call
for a draft published a moment ago returns the first publish's result and URL with
`idempotent: true` instead of publishing again, and two concurrent calls for the same
draft share one in-flight publish. The button disables itself, reads "Publishing...", and
shows the live URL when it lands. Tests in `tests/publish-idempotency.test.js`.

**Problem.** The app's "Publish now" gave no visible confirmation. The games editor
clicked it twice, 24 seconds apart, and got two live posts of the same article, with one
ledger row each.

**Evidence it was real.** The two posts and their two rows are in the record; the second
was discarded by the editor and its URL now 404s, which is also what left a ledger row
claiming a post that is not on the blog (next row).

**Verified.** Suite 323/323 at the time, deployed, `/healthz` 200, and the served bundle
carries "Publishing...".

## 2026-12-17 - the ledger counted a post that had been deleted

**Changed.** The publish ledger reconciles against the blog instead of trusting its own
rows. A row's `presence` is what the last check found (`present`, `withdrawn`, or nothing
checked yet) with the date it was checked; `live` now requires `present`, so a deleted
post stops counting while its row stays, marked withdrawn. A `testPayload` row is kept and
counted nowhere. `POST /api/publish-log/sync` asks Blogger for the blog list instead of
reading this instance's SQLite table, and refuses to withdraw anything from a listing that
may be partial (a full page or a next-page token). A presence check is written to the
durable copy before the sync reports it, and the sync reconciles the merged rows rather
than this instance's table. Seven tests in `tests/ledger.test.js`; suite 330/330.

**Problem.** A row meant "this was published", not "this is on the blog". The duplicate
the games editor discarded was still in the ledger as a live publish, so the week-one
report would have claimed a post that returns 404. The same sync also could not see a
second blog at all, because it enumerated blogs from the instance's own database on a host
where that database is per instance. And the test payload sent on 16 December sat in the
log as if it were a post.

**Evidence it was real.** `pub_mxr0gjhicf12daedf1` carried the URL
`squadron-42-release-date-30-june-2027_01394899850.html`, which no longer exists on the
blog. `/api/publish-log/sync` reported `scanned: 14, added: 0` - AI Pulse's count - with a
second blog connected.

**Verified.** Suite 330/330. Deployed, `/healthz` 200, the front page 200, and the served
bundle carries "withdrawn". Then the live reconciliation against both blogs through the
Blogger API and the real durable ledger: setveguides listed 4 posts, 5 rows checked, 4
present and 1 withdrawn; AI Pulse listed 12, all 12 present. Under the old rule 17 rows
counted as live (9 publish rows plus 8 copied ones); after the run, 16 are live, 1 is
withdrawn, none are unverified, and the test payload is out of the counts. The one that
moved is `pub_mxr0gjhicf12daedf1`, and it is still in the log with the date it was found
gone. The test-payload row is excluded by its flag, not by deletion.

## 2026-12-17 - the Related-reading block was never stripped, and two posts never had one

**Changed.** Nothing in the platform. This row is here because the obvious reading of the
symptom was wrong, and the wrong reading would have produced a fix for a fault that does not
exist. What changed is the two posts: they now carry the block, added with the publish
path's own picker.

**Problem.** The Oblivion post and the stutter guide on Setve Guides had no "Related
reading" block while the Metroid page and Squadron 42 did. Both were hand-edited on 16
December, so the natural conclusion was that a hand edit strips the block.

**Evidence it was not that.** The block is written into the body before the payload is
composed, so it is part of what Blogger stores. The ledger records what was injected, and
those two rows carry `relatedLinks: null`: the publish never added one. They were the first
two posts on the blog, published at 10:27 and 10:29 on 16 December, and the picker needs
earlier posts in the lane to point at. Metroid, one minute later, has one link; Squadron 42
has two. Tested in the other direction too: the FTC post carried its block before a title
edit today and still carried it after, through the same `provider.updatePost` path.

**Verified.** All four Setve Guides posts now carry a block, checked in the stored content.
No code changed, so the suite is unchanged at 330/330.

## 2026-12-17 - a headline that asserts more than its body

**Changed.** A new flag in the desk's standards runner (`head-2`): the title contains a
completed-action verb (makes, pays, funds, ships, signs, settles and the rest) while the
body's own text carries a hedge (proposed, would, awaits, pending, undrawn, not yet, has
not, subject to, unless, alleged). It names both words so a person can judge it in ten
seconds. A title that ends in a question is exempt: it asks rather than asserts. Three tests
in `tests/desk-standards.test.js`, one that flags, one where the body agrees and must not
flag, one for the question. Suite 333/333.

**Problem.** Two headlines in one morning claimed more than the pieces under them. "FTC
Makes Google Pay $1 Billion" sat over a lede saying nothing binds Google until the judge
signs, and "Semafor Says Nvidia Funds the Build" over a 10-Q saying no borrowings were
outstanding. Both passed every check: the title rules measure length and keyword
visibility, and the claim gate reads the body. Nothing read the two against each other.

**Why a flag and not a block.** A rule that blocks on the word "makes" will eventually stop
a correct headline, and a desk that has been stopped by a wrong rule learns to write around
the checker. A flag costs a person ten seconds and keeps the rule honest.

**Where it lives.** The desk's checker, because the desk needs it today and that file is
where a rule like this gets tested first. The app's publish path should carry the same check
when the publish flow starts generating or accepting headlines; it does not yet.

**Verified.** Suite 333/333. On the live drafts it flags the FTC title and nothing else; the
Oracle title does not flag because it is a question.

## 2026-12-17 - the rules move out of the documents and into the publish path

**Change.** A new `server/publish/gate.js` runs between the composed payload and the call that
puts a post on the blog. It checks three groups and refuses with the rule named: the image (a
hero present, with a recorded source and a credit, and not a stock picker's photograph unless
someone sends a reason), the headline against the body (the same logic the desk's checker
flags), and the structure (reader beacon, publication byline, no body H1, two H2s).
`server/publish/verify.js` then fetches the live page and records what a reader gets: title,
byline, beacon, BreadcrumbList. The ledger carries the verdict in four new columns - verified,
verified_at, verify_json, and a place for the 360px screenshot.

**Why.** Because a rule that lives in a document is enforced by whoever remembers to read the
document, and this week that failed twice in one morning: a stock photograph of a Rwandan
classroom stood in for a story about an American regulator, and a headline claimed a settlement
the body said had not been signed. Both rules were already written down. Neither was in the one
place nobody can skip. The change log is the record of that move: the rules stop being
instructions to a desk and become conditions of publishing.

**What it does not do.** The BreadcrumbList is written after Blogger returns the URL, so it is
checked on the rendered page rather than before the call - a post that fails only that check is
already live and is recorded unverified, which is the honest state. The gate cannot judge whether
an image is the *right* subject; it can only insist that a person chose it and said where it came
from. A publish that reaches a real blog is refused on any failure; with the fake provider the
same failures come back as `gateWarnings`, which is how the tests exercise them.

**Verified.** Suite 357/357. Deployed; `/healthz` returns `{"ok":true,"provider":"google",
"publishMode":"live"}` and the FTC post still serves 200.

## 2026-12-17 - a published post can be updated without becoming a second post

**Change.** `POST /api/posts/:id/update-published` updates the Blogger post by id, so the URL
never changes and no post is created. The claim gate runs on the new body before anything is
sent. The publish gate holds a body change to every rule and a metadata-only change (a re-stamp,
a label) to the structural ones. Every update leaves a revision on the draft record and on the
ledger row: what changed, when, the principal the server recorded, a SHA-256 digest of the body
that was sent, the SEO score, the claim result, and the note. The ledger keeps one row per page
with `revisionCount` and `lastRevisedAt`, so the report counts the page once. A note is required
on every update, and a new publish date cannot ride on a cosmetic note - the date tells a reader
the facts are current, so the note has to name the fact that changed.

**Why.** The games desk runs evergreen pages: one page per big game, revised as facts move. The
app could only publish new posts, so every revision was a hand edit in Blogger and the ledger
held only the original publish - the page's own history was outside the record that reports on
it. A page updated in place is one page, not N publishes.

**What it does not do.** It does not delete, unpublish, or change the URL. It cannot prove the
body it sent is what Blogger now serves beyond the digest it stores (the live page is fetched and
checked, but the stored hash is of what was sent). And a page whose image predates the source
rule is not re-asked for its image source unless the body changes.

**Verified.** Suite 367/367, including nine cases for this route: URL unchanged, revision with
its digest, one ledger row with a revision count, missing note refused, cosmetic re-stamp refused,
factual re-stamp accepted, an unpublished draft refused, an unsourced figure blocked, a dry run
writing nothing.

## 2026-12-17 - the ledger a report reads cannot be written by a test

**Change.** The durable ledger mirror refuses to write when the instance's data directory is a
throwaway one (`/tmp/...`), and it says so on the row (`durable: local_only`). A test that
injects its own client still mirrors, so the mirroring behaviour keeps its test.

**Why.** The metrics report was reading 155 rows and calling none of them live. Every one was a
row a test run had written into the same Blob store the report reads: the tests had the store's
token in the environment, published through the fake provider, and mirrored. A report that
counts them is worse than no report, because it looks like data.

**What was cleaned.** 155 fake-provider rows deleted from the store; 6 of them were named after
test blogs, the other 149 carried ordinary-looking titles, which is what made them dangerous.
The 21 real rows were untouched. The deleted rows are listed, with ids and titles, in
`reports/ledger-junk-deleted-2026-12-17.json`. After the clean the report reads 20 rows, 17 live,
average SEO 88.6.

**Verified.** Suite 367/367 with the guard in place; the store holds 21 objects and no fake-provider
row; the report on the live app reads the real rows and no others.

## 2026-12-17 - the gate's first real catch, and the beacon switched on

**The catch.** The first attempt to update the Metroid page in place was refused by the publish
gate: "No image in the body." The stored draft record carried no image, because that blog's
images were put in directly in Blogger, so the update would have replaced the live body with one
that had lost its picture. Nothing was published; the update was rebuilt from the live body
instead. That is the whole reason the rules moved out of the documents: a person checking the
edit would have seen a correct price line, and the picture would have been gone.

**The beacon.** `MEASURE` was set to `off` in the deployment, so the compose path added no reader
beacon to anything published through the app, and the gate's beacon rule quietly had nothing to
check. It is `on` now, the endpoint resolves to the app's public address, and the update route
reports `measure: { instrumented, endpoint }` so a dry run can prove a body carries the beacon
before anything is published.

## 2026-12-17 - both blogs now render dates in the time the posts were actually published

**Change.** The blog timezone on both blogs is `(GMT+05:30) India Standard Time - Kolkata`, set in
Blogger's Settings > Formatting. It was Pacific time on both, which is why a post published at
11:52 IST on 17 December displayed as "December 16, 2026".

**Why.** The date under a headline is the page's first claim about being current. A reader in
India seeing yesterday's date on this morning's post is being told the piece is a day older than
it is, and every post in the 09:30 IST slot was showing the previous day.

**What moved.** Seven of seventeen posts now show the next calendar day, because they were
published in the IST morning (around 09:30) which is the previous evening in Pacific time: the
FTC settlement piece, Gemini Decision 2, Skydive, Forge-cyber-1 and Astra on AI Pulse; Metroid
Ravenous and Squadron 42 on Setve Guides. Ten did not move. None moved backwards: moving a blog
east can only advance the local date of an instant, so no post can appear to have been published
earlier than it was.

**Verified.** Every post on both blogs was fetched after the change and its rendered date compared
with the same instant in Asia/Kolkata: 17 of 17 match. The Metroid page, published 11:52 IST today,
now reads 17 December 2026.

## 2026-12-17 - "Publish now" stops claiming what it did not do, and a draft cannot go to the wrong blog

**Two faults, one afternoon.** The games desk published an already-published draft and the app
reported success while the live page kept the old paragraph and the old modified time. And a
games draft was filed under the AI news blog, one press away from putting a Path of Exile piece in
front of the wrong readers.

**Why the button lied.** `runPublish` always inserted a post. This morning that produced two live
copies, so the fix then was an idempotency window: a repeat within two minutes returned the first
result. That window was the second fault. Once a draft had been published, a re-publish inside the
window returned the stored result and sent nothing to Blogger, so the app updated its own record
and the page never changed. The window now applies only to a draft that has no Blogger id yet.

**What a re-publish does now.** If the draft carries a Blogger post id and a published URL, the
publish path updates that post in place - same URL, same id - and the ledger records a revision
on the same row rather than a second publish. The response says `updatedInPlace: true` and carries
the SHA-256 of the body it sent.

**Read back before reporting.** A publish that reaches a real blog is now unproven until the live
page has been fetched: if the page cannot be read (a fetch failure or a non-200), the call returns
502 `publish_unverified` with what the check found, instead of `ok: true`. A retry is safe, because
a re-publish of that draft updates rather than inserts.

**Wrong blog.** `POST /posts/:id/publish` accepts the blog the caller believes it is publishing to
and refuses a mismatch with 409 `wrong_blog`, naming both blogs and the one the draft belongs to.
The editor sends its draft's blog with every publish, shows the blog name on each row in bold with
the id behind it, and prints "to <blog>" beside the Publish button.

**Verified.** Suite 371/371, including four new cases: the update path on a live draft, the
refusal on a mismatch, a matching publish going through, and the second-publish guarantee restated
as one post rather than one call.

## 2026-12-17 - a draft that is older than the live page has to say so before it replaces it

**Change.** Publishing a draft that already carries a Blogger post id now reads what Blogger
serves and compares it with the draft body: word count, image count, title. If they differ the
publish is refused with 409 `stale_draft`, the message names what the live page holds and what the
draft holds, and the only way through is `confirmOverwriteLive: true`. The editor turns that into
a confirmation dialog that shows the same sentence. A draft with no Blogger id is unaffected.

**Why.** A draft keeps its own copy of the body, and the live page moves on without it: images are
added in Blogger, paragraphs are fixed there. Publishing the older copy replaces the newer page.
That is how one post ended up with its body twice and an image in the middle of a sentence.

**Also recorded here, because it is one story and not two.** This morning "Publish now" published
twice, and this afternoon it published nothing and still reported success. Both came from the same
idempotency window: the first fix for the double publish made any repeat inside two minutes return
the stored result, which is a lie once the draft has changed. The window now applies only to a
draft with no Blogger id, and a re-publish of a live draft takes the update path.

**Verified.** Suite 373/373, five of them on this route: the update path on a live draft, the
wrong-blog refusal, a matching publish going through, a stale draft refused and then accepted with
confirmation, and a draft that matches the live page publishing with no confirmation.

## 2026-12-17 - a refusal the desk could not read, and the missing field behind it

**What the desk saw.** "Publishing blocked: 0 claim(s) failed the check", on a piece with four
sourced claims that could not publish. It missed the 19:00 slot.

**What was actually happening.** The publish gate refused it, correctly: the hero image had no
recorded source. The editor sent every 409 into the claim panel, and that panel builds its heading
from a `violations` list that a gate refusal does not carry - so it counted zero of a list it could
not find and hid the rule that had failed. The server's message had named the rule all along.

**The field behind it.** The gate has required a recorded image source since this morning, and the
editor had no way to supply one. Every publish from the editor would have been refused the same
way. The editor now has an "Image credit and source" field, the hero URL is taken from the body at
publish time, and the draft record stores both.

**What changed.** A gate refusal is its own panel: one line per failed rule, rule id and message.
Only `claims_blocked` opens the claim panel; `wrong_blog` and anything else show the server's
sentence. A gate refusal always names its rule, even if the list is empty.

**Verified.** Suite 373/373. The Path of Exile 2 piece published through the app at 19:21 IST:
https://setveguides.blogspot.com/2026/12/path-of-exile-2-player-count-why-it-is.html, verified 200
with title, beacon, breadcrumb and hero image. Its `h1` check fails, which is the Setve theme's
includable, not the piece.

## 2026-12-17 - the post title is the page's H1, and the blog name stops being one

**Change.** On setveguides, the theme's `postTitle` includable now emits an `<h1>` on a post page
and keeps the `<h3>` in lists, and the Header widget's `title` includable no longer renders the
blog name at all - the visible wordmark is the separate `a.bs-wordmark` anchor beside it, so
nothing on screen changes. The blog name was already visually hidden by CSS, but it was still an
`<h1>` in the document, which is why every post page on that blog had two.

**Why it mattered.** `verify.js` requires exactly one H1 carrying the post title. On Setve it
found the blog name instead, so every page there came back unverified - a permanent `h1=false` that
taught the desk the check was noise. A check that is always red is worse than no check.

**AI Pulse.** Checked the same way: its `postTitle` already emits an `<h1>` and its live post page
has exactly one, carrying the title. No change made.

**Verified on the rendered pages, all six checks:** the Path of Exile 2 piece passes status, title,
h1, beacon, breadcrumb and hero image; so does the AI Pulse FTC piece. The Metroid page now passes
`h1` and still fails `beacon` - it was published before the beacon was switched on, and is the last
page on either blog without one.

## 2026-12-17 - the ledger stops quoting a prediction as a result

**Change.** The publish path now measures the page it just served: `verify.js` scores the HTML
Blogger returns (title, meta description, canonical, one H1, sections, image alt, word count,
structured data, internal links) and the ledger stores it as `live_seo_score`, with the check
detail in `live_seo_json`. The analyzer's score stays where it was, in `seo_score`, and the report
labels the two: `seoScoreLive` and `seoScorePredicted`, with `seoMeasuredAt`.

**Why.** I gave two different answers in one day, which is how this got found. The ledger was
storing the analyzer's number - computed before the post existed - and calling it the post's SEO
score. That is a prediction, not a result, and a week-one report that quotes it is quoting a guess.

**Also.** Titles are trimmed on the way in, at the route and in the draft record, so a stray
leading or trailing space cannot reach a live page or a feed. (The Nvidia title turned out to be
clean: the space was in my own message to main, not in the post.)

**Verified.** Suite 374/374, including a case that scores a complete served page at 100 and a thin
one below 40.

## 2026-12-17 - the durable mirror was switched off in production for three hours

**What happened.** This afternoon I stopped tests writing to the ledger by refusing the mirror when
the data directory is throwaway. On Vercel the data directory is *always* throwaway - that is why
the durable store exists - so the guard turned the mirror off in production. The report endpoint
started returning zero rows, and the Nvidia post published at 19:28 never got a durable row.

**The fix.** The guard is skipped when the process is on a serverless host (`VERCEL` is set). A test
instance still cannot write the store; a deployment always does.

**What was lost, and how it comes back.** The rows written in that window are local-only and gone
with the instance. `POST /api/publish-log/sync` reconciles from the blog itself and writes a row for
any post the ledger does not know, with an estimated publish time and presence `present` - so the
post is in the report, flagged as reconciled rather than observed.

**Verified.** Suite 375/375; after the deploy the report reads the durable rows again and the Nvidia
post has a row.

## 2026-12-17 - the reader counter gets a read side a person can find

**Change.** `GET /api/readers` (and the older `/api/stats/readers`) returns the count per blog and
per day: views, readers (a reader is one browser on one day), bot hits and desk hits, with a
`blogs[]` array carrying each blog's own days. Both paths are authenticated.

**Why.** The beacon has been sending since this morning and nothing read it. The endpoint existed
but under a name nobody would try, so the honest answer to "did we get readers" was a shrug.

**What the count is, and is not.** The store holds 48 events from three days. Almost all of them
are our own checks: the beacon only started pointing at this app at 19:00 today, so every earlier
event came from a page whose beacon pointed at the blog's own host and never arrived. The country
on every event is US, which is where the cloud browser runs, not where the readers are. The clean
count starts at 2026-12-17T15:30Z; anything before it is instrumentation testing itself.

**Verified.** Suite 376/376, including a case that splits two blogs on the same day and counts a
browser twice as one reader on one blog and not at all as a bot on the other.

## 2026-12-17 - correction: the early reader events were ours, not lost

The row above says the beacon only started pointing at this app at 19:00 today. That is wrong.
The store holds events from 15 December: 47 views over three days, and the beacon snippet has
pointed at this app since the Contempo theme snapshots of 16 December.

What is true is worse for the number and better for the plumbing. Every one of the 47 views came
from a US address, which is where the cloud browser runs, and the volumes sit exactly where our
own publish checks and page loads sit. A desk hit is only counted when a page is opened with
`?desk=1` (server/stats/collector.js), and nothing has ever done that, so every load the desk has
made of its own posts has been counted as a reader. `deskHits: 0` is not evidence of a clean
count; it is evidence the flag was never used.

So the counter is measuring us. Going forward the desk opens a post it is checking with
`?desk=1`, and a reader count is only quoted from a day where the desk's own visits are visible
in `deskHits` rather than missing from it.

## 2026-12-17 - an update can no longer re-date a live page

**The fault.** The Metroid page went live on 16 December at 22:33:58 IST and carried a publish
date of 17 December 11:52. The 11:52 change was a price update, and it went out as a write that
did not name a publish date. Blogger stamps `published` with the moment of the write when the
field is absent, so the page was re-dated by an edit. The ledger row for it says `mode: publish`,
which is how a content update came to look like a third publish that morning.

**The fix.** `composePostPayload` now sends `published` when it is given one, and both write paths
that touch an existing post - the in-place update and a re-publish of a live draft - read the
date the post actually carries from Blogger first and send it back. After the write the update
route reads the post again and compares: if the date moved and nobody asked it to, the route puts
the original back and reports `publishedAtCheck` with `moved` and `restored` in the response. The
date is now asserted the same way the body is.

**Why it matters.** An evergreen page that re-dates on every edit looks like new content to
Google on every edit, which is the opposite of what updating in place is for, and it makes the
day's publish count wrong.

**Verified.** Suite 378/378, including a case that a payload for an existing post carries its own
publish date back and that a scheduled post keeps its scheduled time.

## 2026-12-17 - a revision is recorded as a revision, and every write says what it did to the date

**Change.** The in-place update route now writes the publish-date facts into the revision record:
what date the write sent to Blogger, what the page carried before, what it carried after, whether
it moved, and whether this route put it back. The 11:52 row for the Metroid page
(`pub_mxr69aixa6909cdc98`) is corrected in the durable ledger from `mode: publish` to
`mode: revision`, with a note naming the fact that changed (Nintendo's $59.99 US price), and its
`publishedAt` restored to the 16 December publish time. The 16 December row
(`pub_mxqdr6c05aee104338`) is the only publish for that page.

**Why.** The row was wrong, not the rule that counts publishes from rows: a price update recorded
as a publish made the games desk look like it published three pieces today when it published two.
A date that moves is now visible in the export the report is built from instead of being inferable
only from a timestamp.

**Kept.** The row was corrected, not deleted. The original wrong value is kept on it as
`publishedAtWasRestamped`, so the correction is auditable.

## 2026-12-17 - a theme snapshot that can be re-uploaded, because nothing else can read the theme

**Checked first.** Our codebase has no theme upload path at all: every theme change so far went
through Blogger's own editor, and the Blogger API v3 has no template resource - it cannot read a
theme and it cannot write one. So there was nothing to extend, and reading the theme had to be
built.

**Change.** `POST /api/theme-snapshot?blog=<blogId>&token=<day token>` stores the theme XML the
editor pushes, at `theme-snapshots/<blogId>/<timestamp>.xml` in the durable store.
`GET /api/theme-snapshot/<blogId>` lists them and `?download` returns the newest as a file. The
push comes from a page on another origin, so it cannot carry the session cookie: it carries an
HMAC of the blog id and the current IST day instead, scoped to that blog and expiring with the
day, and the read side needs the session as usual.

**Why.** A theme upload is the one operation that has taken widgets off a blog. A backup that
lives only in a browser download is not a backup this desk can use, and the last attempt to take
one could not get the file back to the machine that would need it.

**Verified.** Suite 379/379, including that a snapshot with a wrong token, or with no blog and no
token, is refused.

## 2026-12-17 - a text box that was not the field, and four pages that showed it

**What went wrong.** Setting a post's search description through the Blogger editor put the
sentence into the post body instead, twice, on the Metroid page and on the FTC page. The editor
shows two text boxes once the settings panel is open, the body's is about 1000px wide and the
description's is about 216px, and a fill aimed at "the visible textarea" took the wide one. The
screenshots and the reported "it saved" were both wrong: what looked like a saved description was
`og:description` falling back to the body's first paragraph, which by then was the sentence.

**The repair.** Both bodies were restored from their stored content and re-verified (six publish
checks, publish date unchanged). An audit of all nineteen live posts followed: text before the
first script block, a repeated opening paragraph, and any of the five description sentences inside
a body. It found the two pages above plus two 12 December AI Pulse pages carrying a stray ~290
character lede before the body - not from tonight, and removed the same way.

**The change.** `docs/desk/search-descriptions.md` now carries the order that works: open the
settings panel, confirm the panel shows "Search description" before typing, fill the narrow box,
then prove it in the served HTML. The Setve theme also gained the description meta tag it never
had, conditional on `data:blog.metaDescription`, so the field has something to render into.

**The lesson worth keeping.** A field is not set until the served page shows it. The editor's own
state is not evidence, and neither is a screenshot of a text box with text in it.

## 2026-12-17 - the six "alternative canonical" pages are our own mobile copies

**Checked.** The Page indexing report lists six URLs under "Alternative page with proper canonical
tag", which reads like six posts being pushed out of the index. They are not posts: all six are
`?m=1` mobile variants of desktop URLs that are indexed, each crawled 13-15 December. All 14 AI
Pulse posts were inspected through the URL Inspection API: none carries that state, and every
indexed post's googleCanonical is itself. The result of the run is kept at
`reports/sc-canonical-check-2026-12-17.json`.

**Why it matters anyway.** The report's "6 indexed of 17 known pages" counts URL forms, not posts.
Read properly it is 8 posts indexed, 3 discovered but not indexed, 3 unknown to Google - and the
report's own data was three days stale, which is why it still showed a redirect error that today's
inspection has cleared.

**No change to the platform.** Recorded so the next person reading that report does not chase a
canonical fault that does not exist.

## 2026-12-18 - one beacon per page, and the update path stops eating the one that was there

**Two faults, one cause.** AI Pulse served two reader beacons on every post: the body's, which
understands `?desk=1`, and an older copy sitting in the theme, which does not. Every AI Pulse read
was counted twice and the desk flag could never reach the theme's copy. Separately, the update path
was about to strip the beacon altogether: `sanitizeHtml` removes scripts but keeps comments, so a
body read back from Blogger arrived as a bare `<!--blogsmith:measure-->` marker, `hasSnippet()` read
the marker as "already instrumented", and the snippet was never re-added. A post updated through the
route would have shipped unmeasured.

**Changes.** Compose drops an orphan marker when the script it belongs to is gone, so the snippet is
re-added (pinned by a test). The AI Pulse theme lost its 472-byte beacon block, nothing else:
snapshot at `theme-snapshots/5027043118126177881/2026-12-18T01-32-14-117Z.xml`, copy at
`/downloads/ai-pulse-theme-backup-20261218.xml`, editor 185,985 -> 185,513 bytes.

**Verified live.** Post page: one occurrence of `/api/measure`, carrying the desk flag. Home: 200,
header and posts, no beacon. Hub and all-posts pages: 200, 19 and 27 entries. 360px render checked.

**What the numbers mean now.** Reads recorded before this change on AI Pulse are double-counted.
Report them as such; do not halve them and present the result as clean.

## 2026-12-18 - a logo is not an image of the subject

**Change.** The publish gate refuses a hero that looks like a wordmark: the file name, the credit or
the alt text matching `logo`, `wordmark`, `brandmark`, `brand-mark` or `lockup` produces
`image-wordmark`, and it blocks the way a missing image blocks. A page that genuinely needs the mark
passes `imageSource.logoReason` saying why the mark is the subject.

**Why.** The Nvidia post shipped with `01-nvidia-logo-vert-500x200-2c50-d.png`, alt text "Nvidia's
corporate mark on a white background", as its hero. It passed every check we had, because a logo is
an image with a credit. It tells the reader nothing about four halted chips, and it makes a finished
page look machine-assembled. The same failure as the stock photograph of a call-centre headset on
the Skydive post, wearing a different file name.

**Also.** That post's hero is now NVIDIA's own product image of the RTX PRO 5000 Blackwell, from the
card's product page, captioned and linked. datePublished unchanged at 2026-12-17T19:28, live score
100, one beacon, one breadcrumb.

**Verified.** Suite 381/381, including that the wordmark is refused and that a stated reason clears it.

## 2026-12-18 - the image rule reads the credit, not the field name

**What went wrong.** A post whose picture arrived as pasted HTML had no `imageSource` record, so the
gate refused it as uncredited even though the editor's IMAGE CREDIT field was filled in correctly.
The rule was written to make sure nothing goes out uncredited; it had become a test of which field
was used.

**Change.** The publish path resolves the credit from the request or the draft's own
`imageSource.credit`, fills the url from the body's hero image when none was supplied, and passes
that to the gate. The resolved source is written onto the draft and into a new
`image_source_json` column on the ledger row. It still refuses when no credit exists anywhere, and
a supplied url that disagrees with the body's hero is still a named mismatch.

**Why it matters now.** The games desk had a finished draft waiting on the 09:00 slot that would
have failed for a credit it had already given.

**Verified.** Suite 382/382, including a publish of a pasted-HTML draft carrying only a credit.

## 2026-12-18 - a write to Blogger is not a publish

**What went wrong.** The 09:02 GTA 6 publish was reported complete and its draft record was marked
`status: published`, while Blogger held the post as a draft waiting on a "Publish post?"
confirmation. The feed showed nothing; the editor finished it by hand in Blogger's own editor. The
record's `publishedUrl` was the blog's home page, which is the tell: a draft comes back with the
blog home, a live post with its own permalink.

**Change.** After the write, the publish path reads the post back and requires a permalink. Anything
else fails with `not_live_after_publish`, and nothing is marked and no published row is written. The
draft's `publishedUrl` now comes from that read-back rather than from the write's response. Blogger's
post resource carries no status field, so the URL is the signal - checked against both a live post
and the draft that caused this.

**Verified end to end.** A throwaway draft was published through the route with the test flag:
`liveCheck {status: "LIVE", url: .../test-publish-confirmation-check.html}`, status published. The
post was then deleted (204, read-back 404, URL 404) and its draft record removed. Suite 383/383.

**Audited.** Both blogs hold 20 live posts and zero drafts, and the 09:02 attempt left a
`status: failed` row, not a false published one. No ledger row needed correcting.

## 2026-12-18 - the morning slot's wake was told the answer before it looked

**What went wrong.** The 09:30 AI Pulse slot published nothing and the blog sat at 14 posts until a
human asked why. The cron fired on time. Its prompt said: "Today's 17 December post is published
already: <FTC url> - if that is the newest post, do NOT publish another; just verify it." That
sentence was true on the 17th and false on the 18th, and the wake followed it: it found the FTC
post as the newest, verified it, and left the slot empty.

**Change.** The prompt now refuses to carry a date's worth of state. It reads the blog, publishes
only if no post carries today's date, and if a publish is refused it names the refusing rule in the
first line of its report.

**The lesson.** A scheduled prompt that states today's condition is a stale fact with a schedule
attached. The wake should be told what to check, never what the check will find.

## 2026-12-18 - an update is checked against the page, and against the sources it had

**What went wrong.** Two things, both found while applying the games desk's three one-line fixes.
The update route verified its own write by fetching the ledger row's URL, and the GTA 6 row carries
the blog home there, so a correct page came back as "0 H1, missing beacon, missing BreadcrumbList".
A check that reports failure for a page that is right trains everyone to ignore it. Separately, an
update supplied no sources for a post it reads only from the ledger, so the claim gate refused the
Metroid page over its own pre-existing $59.99: the figure was the vendor's, but there was no passage
to check it against.

**Changed.** `verifyRendered` now reads the page the post is actually served at - the stored post
URL when it is one, otherwise the URL Blogger returns for that post - and the revision records that
URL. The sources an update is checked against are kept on the ledger row (`sources_json`, added to
the schema migration), carried into the next update of the same page, and written at publish time.
A body edit to a page with no stored sources now says so in the refusal, instead of returning a
generic blocked-claims message. The gate itself is unchanged: no narrowing to "only the sentences
that changed", because a figure nobody checked is how a wrong number reaches a reader.

**Verified.** Metroid Ravenous was the live case: the gate refused, Nintendo's own pages supplied
"Regular Price: $59.99" and the Direct sentence with "roughly 15 minutes", both figures then cleared
as quoted, and the page went out with its date and permalink intact. All three desk fixes are on the
served pages; the desk's check flags 0 of 6. Suite 383/383.

## 2026-12-18 - the retry that could never succeed

**What went wrong.** The games editor's Publish now did nothing twice on the Silksong piece. The
draft record shows why the app refused: `imageSource` is null on it, and the publish gate blocks a
body whose hero image has no recorded credit - "The hero image has no recorded credit. Send
imageSource: { url, credit }". The refusal is correct. What made it look like nothing happened is
the retry: when the saved draft cannot be used, the client posts straight to `/api/publish-now`, and
that fallback built its payload without the image source at all, so the retry was refused for the
same reason by a path the editor never asked for.

**Changed.** The fallback payload carries `imageSource: editorImageSource()`, the same field the
primary path sends. Two source-level tests pin both payloads, because the client has no DOM harness
and this field's absence is invisible until a real publish is refused.

**Not fixed, and named so it is not mistaken for fixed.** A draft saved with an empty image-credit
field will still be refused, correctly. The editor's route is to fill the credit, or for the app to
derive it from the figure caption the body already carries; that second option is a design decision,
not a bug fix.

## 2026-12-18 - the credit the caption already carries

**Decided by the owner, 19:32.** The image rule stays blocking, but a writer should not have to type
the same credit twice. When the credit field is empty, the app now reads the block the hero image
sits in - a figcaption, or the paragraph after the picture, which is where both desks actually put
it - and uses the credit only when it is labelled `Image:`, `Photo:`, `Photograph:` or `Credit:`. A
caption that merely names a company is not a credit. No labelled credit anywhere still refuses,
exactly as before.

**Recorded.** The resolved source carries `from: "caption"` or `from: "field"`, and the ledger row's
`image_source_json` keeps it, so the record says where a credit came from rather than implying the
writer typed it. The same resolution now runs on the update path, which previously took the stored
value or nothing.

**Verified.** Seven tests: paragraph credit, figcaption credit, a bare company name refused, the
field winning over the caption, an empty field falling back with `from: "caption"`, no credit
anywhere still refused, and a second picture not lending its credit to the first. Suite 392/392.

**What this does not do.** It does not credit an image whose caption carries no label. Both of
tonight's posts are in that state in their served HTML - the kill-switch caption reads "NVIDIA, from
its Fleet Intelligence technical blog" with no "Image:" in front - so the rule fires on the drafts
as the editors write them, not on what the compose step left on the page.

## 2026-12-18 - the caption keeps the word that makes it a credit

**Decision, owner, 19:35.** A served caption read "NVIDIA, from its Fleet Intelligence technical
blog". That is a description, not a credit: the word that tells a reader who the picture belongs to
was gone. Compose keeps the caption exactly as the writer wrote it, on every post from here.

**Checked before changing anything.** Compose was not the thing dropping it. The Silksong body went
out tonight with "Image: Team Cherry, from the Steam store page" intact from the editor's HTML to
the served page; the kill-switch draft's own HTML had no label in its figcaption, because the label
was lost when the markdown was turned into HTML before the draft reached the app. So the code
already preserves it, and one live page was missing it.

**Changed.** A test pins the behaviour - a figcaption labelled "Image: ..." survives compose - so a
future sanitiser change cannot drop it silently. The kill-switch page's caption was corrected in
place through the update route: it now reads "Image: NVIDIA, from its Fleet Intelligence technical
blog", verified on the served page with the beacon, the breadcrumb, the single H1 and the 19:28
publish date all unchanged. Suite 393/393.

## 2026-12-18 - the credit field emptied itself, and a published piece still read "draft"

**What went wrong.** Two record-keeping faults, both visible from the games editor's four retries.
The image credit was in the record's writable fields and in the client's save payload, but
`PUT /api/posts/:id` never accepted it, so a writer typed a credit, the app said it saved, and the
field read back empty with the placeholder showing - the same blank that made the publish gate
refuse. And a piece published outside the app's own button kept its record at `status: draft`, so
the record sat one click away from publishing a second copy on a live URL.

**Changed.** The PUT route accepts `imageSource` (url, credit, licence) and stores it on the record.
It also accepts a reconcile - `status: "published"` with `bloggerPostId` and `publishedUrl` - and
refuses that with a 400 when either is missing, so a stray save cannot mark a draft published with
no post behind it.

**Verified.** Three tests: the credit survives a save and comes back on reopen, a reconcile without a
post id is refused and leaves the record alone, and a full reconcile records the post it went out as.
Suite 396/396.

## 2026-12-18 - the reader counter writes every event, because a frozen instance cannot flush

**What went wrong.** The counter buffered a beacon event and flushed at 20 events or after 45
seconds. On a serverless host the instance is frozen the moment the response ends, so the timer
never fires and a quiet reader is dropped without an error. The analyst proved it rather than
inferred it: a labelled `?desk=1` load of a post at 21:00 left no trace in `/api/readers` a minute
later. The 35 objects in the store are one day's bursts, when our own testing pushed past 20 events
on a single instance; every quiet reader since was lost. Batching saved writes at the cost of the
only thing the counter exists for.

**Changed.** `record()` writes the event before the response ends - one Blob object per event, which
is what the store already did per batch. The failure path still keeps a bounded buffer for a retry.
The flush constants are gone with the timer.

**Verified.** A test asserts one event produces exactly one write, that nothing is left buffered for
a timer, and that the stored batch holds the event. Suite 397/397. The live proof - a labelled
`?desk=1` load appearing in `deskHits` - is the check that matters and is reported separately.

**What this does not fix.** Anything read before this deploy was not counted. The week's report must
say the reader number is unmeasurable before tonight rather than zero.

## 2026-12-19 - a window that starts at a moment, not a day

**Why.** The reader counter's write fix landed at 21:02 IST on 18 December and the rollup fix later
that night. The rollup cuts its bounds down to a date, which is right for a day-level read and
useless for "from the moment the counter started writing": the day that moment falls on also holds
every event before it. Without an exact window the honest answer is "unmeasurable", when the stored
events each carry an ISO timestamp that can answer it.

**Changed.** `rollup()` accepts `sinceAt` and `untilAt` as ISO instants and filters on each event's
own `at`. `/api/readers` passes both through. Day bounds behave as before.

**Verified live, not by unit test.** The suite runs with `.env` moved aside, so the Blob store is
disabled inside it and a rollup test cannot reach the read path without stubbing the whole store
client; the stub I wrote proved the harness, not the filter, so I removed it rather than keep a test
that passes for the wrong reason. The behaviour is proved on the deployed endpoint instead, by
reading a window that starts at the deploy and counting what is in it. Suite 398/398.

## 2026-12-19 - a title that is already live refuses, and says which page

**Why.** On 17 December a second copy of a piece reached a live blog because a desk could not see
what was already published: the drafts list only knows drafts. Two pages under one headline split
whatever search attention the piece earns and give a reader a choice between two versions of the
same story, and the mistake is invisible from the editor that made it.

**Changed.** `performPublish` checks the ledger for the title before anything is sent, and only for a
piece that will be a new post - an in-place update of the same page is not a duplicate of itself.
Titles are compared with case, punctuation and curly quotes removed, so a re-typed headline still
matches. An exact match on a real publish refuses with 409 `duplicate_title`, names the live post and
its URL, and says how to override. `allowDuplicateTitle: true` on `/publish-now` or
`/posts/:id/publish` is the override, and the response still reports what it matched. A near match
(sharing most of its significant words) is returned as `duplicateTitleWarning` and publishes: a
follow-up piece shares words with the piece it follows, and only the author knows which it is. A
title whose only earlier publish was a dry run, or came from the fake provider, warns rather than
refuses, because nothing is in front of a reader under it. The refusal is thrown before the ledger
row, so a refused publish leaves no failed row behind.

**Verified.** Suite 402/402 with four new tests: an exact match under different case and punctuation
is refused and names the live URL; the same publish with the override goes through and reports the
match; a near match warns and publishes; a dry-run match warns and publishes. Live proof on the
deployed app is reported separately.

**What this does not fix.** It compares titles, not bodies: the same article under two different
headlines still publishes twice. And the ledger is the only source, so a post published outside the
platform is invisible to the check.

## 2026-12-19 - the publish confirmation is a button, not a browser dialog

**Why.** The 09:00 setveguides slot missed twice with nothing in the record and no request on the
server. The editor asked for confirmation with `window.confirm`, and an automated browser
auto-dismisses that dialog, so `confirm()` returned false and the publish returned before its first
network call. The draft's timestamp did not move because `save()` skips a clean record, which made a
client-side abort look like a server that was not receiving. A native dialog is also the one step in
the flow that leaves no trace when it says no.

**Changed.** `askConfirm()` builds the confirmation in the page with the existing modal, and resolves
on a real click of a real button. The publish confirmation, the replace-the-live-page confirmation,
the draft delete and the "record this indexing request" confirmation all use it. The button names the
action ("Publish now", "Save draft", "Replace the page", "Delete draft", "Record it") instead of a
generic OK. `prompt()` for a link URL is unchanged: it collects a value, and no publish depends on it.

**Verified.** Suite 403/403, with a test that fails if a native `confirm(` returns to the client and
that pins the in-page confirmation on both publish paths. Bundle rebuilt. The served bundle carrying
`askConfirm` is checked on the deployed app and reported separately.

**What this does not fix.** It cannot make an automated browser answer a dialog it was never asked.
Any future step that needs an answer has to be in the page for the same reason.

## 2026-12-19 - a ledger row is readable by its id wherever it is stored

**Why.** The Marathon row was in the publish log and 404'd on its own read. A publish lands on
whichever serverless instance served it, and that instance's SQLite table is gone by the next
request, so the row survives only in the durable mirror. `GET /api/publish-log/:id` read the local
table alone, which is the same shape as the indexing-request 404 earlier in the week. A row that
exists in the list and not on its own read costs the editor a hunt every time.

**Changed.** `ledger.findPublish(userId, id)` reads the local table, then falls back to the durable
rows through `listPublishes({ source: 'durable' })` so the derived fields are recomputed the same way
the list does it. `GET /api/publish-log/:id` uses it. The indexing-request route checks for the row
the same way and, when only the durable copy exists, answers 202 with the row and says the request is
recorded in `reports/indexing-requests.jsonl` rather than writing a row it cannot update.

**Verified.** Suite 404/404, with a test that plants a row in a fake Blob store only, proves the
local read misses it, and proves the id lookup finds it while a genuinely missing id still returns
null. The live check on the deployed app is reported separately.

**What this does not fix.** The durable lookup lists up to 1000 rows to find one, which is fine for a
miss and would not be fine for every read. If misses become common, the mirror needs a direct
per-id path.

## 2026-12-19 - the image budget is a refusal, not an invoice

**Why.** Images are meant to live in Vercel Blob, and `IMAGE_STORAGE` is pinned to `local` in
production, so `POST /api/images` wrote to the function's own read-only disk and every upload failed
with EROFS. That is why the desk's Image button only offered a local file picker that went nowhere,
and why two screenshots today went into the repository instead. Turning the pin off fixes the upload,
and a free allowance is a hard stop: past it the store pauses and every image on every page stops
loading, mid-week, with no warning.

**Changed.** `POST /api/images` counts the bytes already stored for the user (originals plus every
variant) and refuses a new upload once the total would pass `IMAGE_BUDGET_BYTES`, default 300MB
against a 1GB free allowance. The refusal is a 507 with the used and permitted totals in the message,
so the ceiling is visible instead of being hit blind. The check runs only when images are on the Blob
driver; a local install has no allowance to protect.

**Verified.** Suite 405/405 with a test that sets a ten-byte budget and proves the upload is refused
with `image_budget_reached` before anything is written. A manual upload against the real store with
the driver set to blob returned 201 and a public Blob URL for both variants, which is the proof that
the unpin works.

**What this does not fix.** The ceiling is per user and counts only images the app uploaded. A Blob
store shared with the ledger mirror and the theme snapshots has other bytes in it, so the app's own
ceiling is deliberately well below the allowance rather than exactly at it.

## 2026-12-19 - Setve's described posts stop carrying two meta descriptions

**Why.** The Marathon post was published with its search description set through Blogger's own
control, and the served page carried two identical `meta name="description"` tags. The theme had a
line at the end of `<head>` that emitted `data:blog.metaDescription`, and on a post page that variable
holds the post's own search description, which Blogger's `all-head-content` had already emitted. AI
Pulse's theme never had the line, which is why only Setve doubled.

**Changed.** That line now runs only on non-post views, where it is the blog-level description and
does not collide. Post pages add nothing: their description comes from `all-head-content` when the
post has one. The comment left in its place says why the branch is empty, so the next editor does not
put it back.

**Verified live.** After the theme save ("Update successful"): Marathon post 1 description tag,
Path of Exile 2 post (no description) 0, Setve home 0, no probe tags left, and both posts still
render (8 and 6 H2s). A theme snapshot was taken first and is in the snapshot store at
`theme-snapshots/4543694613019531946/2026-12-19T03-48-31-197Z.xml`, 190916 bytes.

**What this does not fix, and it was measured rather than assumed.** A theme cannot synthesise a
description from the post body: probe tags on a live post page showed `data:post.snippet` and
`data:view.description` both empty in the head, with only the title available. So a post published
without a description still needs one set through the editor's Search description field, which is now
a step in both publish wakes and is written up in `docs/desk/search-description.md`.

## 2026-12-19 - a post cannot go live without a search description

**Why.** Three of this week's posts reached the live blog with no search description. The Blogger
API cannot write the field, so the only route is Blogger's own control after the post is live, and a
post published without one sits with the blog's generic description or none until somebody notices.
That is a manual repair for a field the desk already knows when it publishes.

**Changed.** The publish gate has a `checkDescription` rule. A missing description fails with
`description-missing`; under 70 characters fails with `description-short`; over 150 fails with
`description-long`. 150 rather than the analyzer's 160 because Blogger's Search description field
takes 150 and silently truncates past it - measured today when a 153-character sentence would not
type in. The rule reads the same field the app already carries on a draft, so a desk that writes the
sentence publishes; one that leaves it blank is told which rule stopped it.

**Verified.** Suite 408/408, with tests for the missing, short and long cases and for a sentence in
range. The rule is a warning rather than a refusal under the fake provider, like every other gate
rule, so the test suite can still publish.

**What this does not fix.** It checks the field on the draft, not the tag on the page. A post that
passes can still serve without a description until the post-publish step in the wakes types it in.
The gate makes the sentence exist; the step is what puts it in front of Google.

## 2026-12-19 - the blogs can now tell a reader from a crawler

**Why.** The desk has been quoting Blogger's own stats and Search Console, and neither answers the
question the owner actually asked: how many of these visits are people. Blogger counts every fetch it
serves; Search Console counts impressions in Google's index. Neither separates a reader from a bot,
and both are somebody else's number. A property we own can be filtered, compared against the other
signals, and read without asking a third party.

**Changed.** Two Google Analytics 4 properties on the same Google account, one per blog: AI Pulse
`G-RRPRG78596` and Setve Guides `G-N2FQFVJJR4`. Each blog's theme carries the Google tag as the first
thing inside `<head>`, added through Blogger's theme editor because the Blogger API cannot write a
template. Reporting time zone and currency are Asia/Kolkata and INR on both, changed in Admin and read
back after a reload; the wizard prefilled United Kingdom and British Pound from the account locale.

**Verified on the served pages, not the editor.** A theme snapshot was taken before each edit and is
in the snapshot store: `theme-snapshots/5027043118126177881/2026-12-19T06-04-35-854Z.xml` (186072
bytes) and `theme-snapshots/4543694613019531946/2026-12-19T06-05-30-226Z.xml` (190917 bytes). The raw
HTML of a post and the home page on each blog carries its measurement ID twice, in the script source
and the config call. In the browser, `window.gtag` is a function and `dataLayer` has four entries on a
live post of each blog. Loading a post on each blog then produced "active users in the last 30
minutes: 1" in that property's realtime report.

**What this does not fix.** It does not filter anything yet. Our own checks, the cloud browser, and
any crawler that runs JavaScript are counted the same as a reader, so the realtime number is a
presence signal rather than a readership number. Bot filtering on the user agent, and a marker that
excludes the verifier's own visits, are the next change; until they land, treat Analytics as a
second opinion and not as the count.

## 2026-12-19 - correcting this morning's row: the bot filter was already there

**Why.** The row above says bot filtering on the user agent and a marker for the verifier's own
visits are "the next change". That is wrong, and a wrong row is worse than no row: both already
exist in `server/stats/`. `collector.js` labels an event `b` when the user agent matches a bot or
headless pattern, and `k` when the beacon carries the desk marker; `rollup.js` keeps both out of
views and readers and counts them separately as `botHits` and `deskHits`. The measure route sets the
desk flag from `?d=1`. What was missing was proof against the live deployment, not code.

**Changed.** Nothing in the code. This row exists so the log does not claim a shipped feature is
pending.

**Verified.** Against the live app, on a real post path, reading `/api/stats/readers?since=2026-12-18`
before and after. Before: 17 events, 13 views, 2 readers, 0 bot hits, 4 desk hits. Then three
requests to `/api/measure`, each answered 204: one with Googlebot's user agent, one with a
HeadlessChrome user agent, one with an ordinary Safari user agent and `&d=1`. After: 20 events, 13
views, 2 readers, 2 bot hits, 5 desk hits. The three new events landed in the two excluded buckets
and moved neither views nor readers.

**What this does not fix.** The filter is a user-agent list, so a crawler that presents a browser
user agent is counted as a reader, and a reader whose client contains one of the listed words would
be miscounted as a bot. It is a first pass at the question, not a verdict, and it does not touch
Analytics, which counts everything its tag loads for.

## 2026-12-19 - post checks stop opening the blogs

**Why.** The owner asked why we keep opening the blogs and whether it can stop. It can: every
post-publish check we run - title, description tag count, image and caption anchor, H2s, JSON-LD,
status code - reads things that are already in the served HTML. Loading the page in a browser to
read them costs something we then have to explain: the analytics tag fires and the reader beacon
records a hit, so each check becomes a visit that has to be discounted later.

**Changed.** `docs/desk/editor-standards.md` §6b is rewritten: check the served HTML with a plain
request, no browser and no JavaScript. A browser load is now reserved for what genuinely needs a
render, and anything that still loads a page for real carries `?desk=1` so the beacon files it as a
desk hit. §9's live URL check says the same: fetch the served HTML with a plain request.

**Verified.** Nothing to prove in the code - no code changed. The proof will be in the reader
numbers: the desk-hit count should stop climbing with every check.

**What this does not fix.** It does not undo the hits already recorded, and it does not change what
the analytics tag counts, since anyone else's browser load still fires it. The rule is a discipline
for our own checks, not a filter on the world.

## 2026-12-19 - a figure without a credited, linked caption cannot publish

**Why.** Of the five posts published after the image rule went out, one carried the right picture
from the right place with no `<figcaption>` at all: no credit, no link, nothing that says where the
picture came from. The rule lived in a document and in whoever remembered it. That is the third
rule this week that held only because somebody remembered, and the gate is the only thing that has
actually held.

**Changed.** `checkFigureCaption` in `server/publish/gate.js`. Every `<figure>` in the composed body
must contain a `<figcaption>`, and that caption must carry a link with a real `href`. Two named
failures: `figure-caption-missing` when the figure has no caption at all, `figure-caption-no-link`
when the caption exists but links nothing. Both stop a live publish the same way the claim gate
does, and both come back as warnings under the fake provider so the suite can still publish. The
existing test fixture gained a caption, since a caption-less figure is now a refused post rather
than a passing one.

**Verified.** Suite 418/418 with the real credentials moved aside (with `.env` in place the suite
runs against live services and 52 tests fail for that reason, not this one), including four new
tests: a figure with no caption, a caption with no link, a caption that links its source, and a
second figure in the same body being checked rather than only the first.

**What this does not fix.** It checks that a caption links something, not that the link is the right
source or that the credit names the right publisher. It also says nothing about an image that sits
outside a `<figure>`: the hero rule covers the credit for that one, not the caption.

## 2026-12-19 - a refused publish says so on the page instead of spinning

**Why.** The setveguides player-counts post was refused by the publish gate at 19:0x for a
167-character search description, against Blogger's 150-character field. The route answered in
1.5 seconds with `409 publish_gate_blocked`. The editor showed nothing: the button stayed on
"Publishing...", so the desk read a refusal as a hang, waited, and published the piece by hand.
A second handover the same day had the same shape. A refusal the person at the keyboard cannot
see is the same as a crash, and this one cost two hand-published posts.

**Changed.** `client/app.js`. `publish()` paints elapsed seconds on the button, so a slow call
and a dead one stop looking alike; it catches anything `publishOnce()` throws and hands it to a
new `publishFailed()`, which shows a modal with the HTTP status and the server's own sentence and
says the draft is safe. `apiWithTimeout()` gives the publish call and its publish-now fallback a
120-second deadline; an aborted request becomes an error that says the post may still have gone
through and to check the blog before retrying. A call that never answered is no longer retried
down the fallback path, since a retry after a timeout could publish the piece twice.

**Verified.** Suite 419/419 with the real credentials moved aside: two existing tests updated for
the renamed fallback call and the new progress label, one added to hold the deadline, the abort
branch and the modal text in place. Deployed to production (blogsmith-lapd6caoc) with
`vercel deploy --prod`; `/healthz` 200 and the home page 200 after the deploy, and the served
`/bundle.js` carries `PUBLISH_TIMEOUT_MS`, `apiWithTimeout`, `AbortError` and `publishFailed`.
Not proved: the modal has not yet been watched appearing in a real browser on a real refusal.
That needs a deliberate refused publish, and the next one will be caught when it happens.

**What this does not fix.** The gate itself is unchanged: a 167-character description is still
refused, correctly, and the field still has to be cut to 150 by hand in the Blogger editor because
the API cannot write it. The seconds counter tells a person to keep waiting; it does not make the
route faster. And a publish that dies inside the serverless instance after Blogger has accepted
the post will still look like a failure here.

## 2026-12-19 - a revoked Google token says so, and offers the one thing that fixes it

**Why.** At about 21:43 the Google refresh token was revoked. The app's entire surface came down to a
single line: `Failed to load: token refresh failed: invalid_grant`. Publishing, the post list, the
ledger, the Search Console reads - everything refreshes the same token, so everything failed, and the
message named no action and no owner. The same token is what the daily snapshot script uses, so the
19 December snapshot did not run either.

**Changed.** `client/app.js`. `init()` now routes an error that reads like a revoked or expired token
to `renderReconnect()`, a card that says Google has withdrawn access, quotes Google's own words in
fine print, offers one button to `/auth/google` - the same route the normal sign-in uses, so it
re-consents and replaces the token - and says that reconnecting publishes nothing and leaves posts and
drafts untouched. Every other boot error still shows its message as before.

**Verified.** Suite 420/420 with the real credentials moved aside, including a new test for the
revoked-token branch, the reconnect route and that sentence about publishing nothing. Deployed
(blogsmith-3kzjg4cen); `/healthz` 200; the served page fetched after the deploy renders the card with
Google's own words and the button, and the screenshot is with the parent.

**What this does not fix.** The token is still revoked. This changes what the person at the keyboard
sees from a raw string to an explanation and one action; it does not restore access, and it cannot:
only the account owner can re-consent. Until they do, nothing that touches Blogger works, and the
honest state is that the platform is down for publishing while the blogs themselves are fine.

## 2026-12-21 - the test suite stops reading the deployment's .env

**Why.** `npm test` was 52 red all day and not one of the failures was a defect. `server/config.js`
loaded `.env` unconditionally, so a checkout that had the deployment's environment sitting beside it
ran every storage test against Vercel Blob: `objectStore` resolved to `blob` and the tests that
assert against the local store got "This store does not exist" on writes and "Failed to fetch blob:
400 Bad Request" on reads. Since the account was suspended on 20 December that was 51 tests. The
52nd was `tests/ledger.test.js`, which asserted one write per publish - true before the attempt row
was introduced, and wrong since: the flow now writes the same object twice, once when the publish
starts and once when it finishes. A suite that is always 52 red is a suite nobody reads, and the
next real regression lands inside that number.

**Changed.** `server/config.js` loads `.env` for the app and never for a test run - it recognises one
from `NODE_TEST_CONTEXT` (set by `node --test` in every test file's process), from `BLOGSMITH_TEST`,
or from the process having been started on a `tests/*.test.js` file. `tests/setup.js`, run before
each test file by `npm test`, deletes any storage or provider setting inherited from the shell so a
box with the deployment's environment exported cannot reproduce the same failures from the other
side, and prints one line naming what it ignored. `tests/ledger.test.js` now asserts one object at
one pathname (and that the last write is the finished row) rather than one write. New
`tests/env-isolation.test.js` pins both halves: a test run ignores `.env`, the app still reads it.
`docs/platform/test-environment.md` is rewritten; the old "move .env aside" recipe was the workaround
for this and is no longer needed.

**Verified.** 456/456 with a `.env` carrying Blob tokens beside the checkout, 456/456 with the same
tokens exported in the shell, 456/456 with neither. The same checkout before the change was 51 red
with that `.env` and 1 red without it. Nothing in the app's runtime path changed, so there is nothing
to deploy.

**What this does not fix.** The suspended store. Drafts, ledger rows and theme snapshots written
before 20 December are still inside it and still unreadable; the Redis migration in
`docs/platform/storage-runbook.md` is the way out and this row does not touch it. Nor does it bring
back the reader counts lost on 19 December.

## 2026-12-21 - a publish that dies leaves a row, and the snapshot stops using a copied token

**Why.** Two failures with the same shape: the record of what happened lived somewhere that could
quietly stop being true. A publish that died inside the serverless instance left no ledger row at
all, because the row was written after the call returned - the instance is gone by then, so the
morning showed an absence where an attempt had happened. And the daily Search Console snapshot had
been failing with `invalid_grant` every night since 12 December while the app itself was publishing
normally: `scripts/sc-snapshot.js` read a refresh token copied out of the app into `.rt` beside the
repo, and a copied token drifts from the app it came from. The 20 December capture is still missing
because of it.

**Changed.** `server/` ledger and `client/app.js`: a publish now writes its attempt first - blog,
slot, start time, status `attempted` - and the same row is finished with the outcome, so a row still
reading `attempted` is a request that started and did not finish, and one attempt is still one row
(46673bc). The first live publish after that commit lost its slot label, because the finishing entry
carries none; the slot the attempt recorded is now kept (8dbf0de). The snapshot runs inside the app
instead (`server/searchconsole/snapshot.js`, `GET /api/searchconsole/:blogId/snapshot`) on the same
token path every other Google call uses, keeps the capture in the store at
`sc-snapshots/<capturedAt>.jsonl` and returns a summary rather than pushing 250 rows through a
browser tab (d484854, 11ae25b, 2dc09e1); `.rt` is gone from the script. The editor standards were
brought in line with the desk's, section 12 and its seven subsections untouched (9d8d959), the desk's
`plan-ai.md` brought current (b1a0e80), and `seo-measure` now checks a description for presence,
length, a clean ending and its keyword, after a page went out with a description inside the ceiling
and no keyword in it (128c336). The GPU Kill Switch hero was replaced in one in-place update, 558,049
bytes on NVIDIA's CDN to 60,776 at 768w WebP with a 480w source, its credit and links taken from the
page's own Sources block.

**Verified.** First capture through the app, `2026-12-21T04:35:28Z`: 24 rows, 21 URLs inspected, both
data states 200 with zero search rows for 18-20 December, two sitemaps, no errors. The served hero
was re-fetched after the update and measures 60,776 bytes. The suite is 456/456, as the row above
records: the 52 red that stood all day were the deployment's `.env` being read by a test run, not
defects, and these changes were in that green run.

**What this does not fix.** The attempted-row path has not been exercised by a live request that
actually died - the mechanism is there, the proof is the next failure. The slot label has not yet
been seen on a live publish either: the fix shipped after the 09:35 publish. The 20 December capture
is not recoverable; the property had no impressions on 18-20 December, so the gap is empty rather
than lost. And the snapshot is still only as good as the token: when Google revokes it, the route
fails the way every other Google call fails, which is at least visible in one place now.

## 2026-12-21 - a publish ends live, and the write that got there was missing

**What went wrong.** The 19:00 Setve piece was created on the blog by a **Save draft** - ledger row
`pub_mxxc2k82c1c4ad5c2e`, mode `draft`, status `draft`, url `https://setveguides.blogspot.com/`. That
draft save wrote the blog's home page into the record as the post's URL. Every publish after it then
took the "already on the blog, update it" branch, and a PATCH updates a post without publishing one:
four attempts, four drafts, a record saying published over an empty blog. A second hole: `mode` was
never validated on `/api/posts/:id/publish`, so the desk's `{"mode":"dry_run"}` fell past every branch
and did a real write (row `pub_mxxdu5xt044692423c`).

**Changed.** `insertPost` always sends `isDraft` explicitly and never in the body, so a publish cannot
depend on the API's default. A publish reads the post back and, when Blogger holds it as a draft or
scheduled, publishes it with `posts.publish` and reads again; the status field is read first and the
URL second, because Blogger answers with both. A save draft on a piece that is already on the blog
writes nothing to the blog (it used to PATCH a live page) and records a draft with no URL. `mode` is
validated: `dry_run` runs dry, anything else is a 400. A record whose Blogger id the blog no longer
has - Blogger answers a read of a deleted post with "Requested entity was not found" - drops the id
and inserts, instead of failing every publish forever. Seven tests in
`tests/publish-write-live.test.js`; the fake provider now models draft state, `getPost`, `updatePost`
and `publish`, so the whole path runs offline.

**Evidence it was real.** The ledger rows above, the Blogger response that carried
`"status":"DRAFT"` and the blog home as the URL, and the post the blog did not have.

**Verified live.** The staged Setve piece - the piece that failed twice today - was published through
the app after the deploy: `status: published`, `liveCheck: LIVE`, and
https://setveguides.blogspot.com/2026/12/steam-awards-vote-closes-2-january-at.html answers 200 with
its own title, is in the blog's feed at 22:20 IST, and carries the reader beacon. It replaced the dead
Blogger id `3167692414486340411` with a real post. Suite 471/471.

**Found, not fixed.** The AI Pulse Mistral piece has a ledger row (`source: blogger_sync`) and no draft
record, because the ledger sync imports posts published through Blogger's own editor and never keeps a
record for them. The fix belongs in `recordSynced` in `server/ledger/index.js`: when it imports a post
with no matching draft record, create one from what Blogger serves. And the record that still carried a
draft URL until today shows that a draft save and a publish were never distinguished in the record at
all; only the write is fixed here, not the history.

## 2026-12-21 - correcting a live page kept the editor's copy, not the page

**Why.** The queue's item 2 was "update a published post in place", and the route existed but
nothing kept the body it replaced. Blogger keeps no history: an update overwrites the page and the
version readers were seeing is gone. The games desk revises evergreen pages in place, so a
correction that destroys the previous text is a correction nobody can audit or undo.

**Changed.** `server/posts/revisions.js` stores both bodies of a revision in the object store under
their SHA-256 (`post-revisions/<userId>/<postKey>/<hash>.html`); an update that cannot keep them is
refused with 502 `revision_not_kept` and nothing is sent. A revision now carries `beforeHash`,
`afterHash`, the stored keys and `restoredFrom`, and `restoreHash` puts a stored body back through
the same gate as its own revision. `GET /api/posts/:id/revisions` and
`GET /api/posts/:id/revision-body?hash=` read the log and the kept bodies. `POST /api/desk/update`
gives a desk the same route under a token scoped to one blog (scope is now stage, publish, update).
The editor gets "Update live post" (required note, "Check only" dry run that reports the claim
gate's verdict, and a result panel showing the live page's own checks) and "Revision history".

**Problem the first real update found.** The "before" body was taken from the local draft record,
which already held the edit. So the body stored was the editor's version, and the version live on
the blog - the only copy of what a reader had been served - was not kept at all. The route now
reads the post back from Blogger before the write, keeps that as `before`, and records
`beforeSource` as `live` or `draft` so the log cannot imply a live read that did not happen.

**Evidence it was real.** The first update on
`setveguides.blogspot.com/2026/12/the-steam-chart-in-day-five-moves-one.html` (22:17 IST, one word,
"place" to "position") recorded a `beforeHash` equal to the edited draft, not the page. The second
update on the same page (22:21 IST, the wording reverted) recorded `beforeSource: live` and
`beforeHash f31d5af2055b378c`.

**Verified.** Both updates went through the app's own UI on the live page. URL unchanged each time;
revision recorded with the principal and time; claim check clean; the live-page checks after each
write were status 200, title, one H1, beacon present, BreadcrumbList present, hero image resolving.
The page after the second update: `datePublished` still `2026-12-21T09:10:00+05:30` (not re-stamped),
`dateModified 2026-12-21T22:21:53+05:30`, one beacon, one BreadcrumbList, two JSON-LD blocks
(Blogger's own BlogPosting plus ours), the original wording back. Suite 460/461, and the one failure
(the ledger Blob mirror counting two objects) fails identically on a clean checkout.

**What this does not fix.** The claim gate still runs on the whole body, so a page whose figures are
not in stored source text cannot be corrected at all until its sources carry the passages - that is
the desk-stage row's job, not this one. Nothing here reconciles a revision written on one instance
with a page edited by hand in Blogger afterwards; the ledger records what this app sent, and a hand
edit after that is invisible to it. And the revision history reads one page at a time: there is no
view across the blog of what changed this week.
## 2026-12-21 - the reader number stops being a guess

**Why.** The audit found 16 of 33 live posts could not record a reader: 12 of 22 on AI Pulse and
3 of 11 on Setve Guides carried no beacon, and the FTC post carried one pointed at the blog
itself, so every hit was a 404 while presence alone called it instrumented. The move to Redis on
20 December left the pre-migration counts behind in a suspended store, so all-time fell to 4 views
and 2 readers against the 56 and 69 the Saturday report quoted. And our own browser checks still
landed as readers, because the desk flag was opt-in.

**Changed.** Four things, each pinned by a test.
`server/stats/snippet.js`: the body beacon carries a `window.__bsMeasure` guard, and a new
`themeSnippet()` shares it and additionally refuses to fire when the document already holds a
beacon script - so a body and the theme cannot count one reader twice, including bodies written
before the guard existed. The beacon also reads a `bs_desk=1` cookie, so a desk browser is
labelled without anyone remembering a query string.
`scripts/instrument-posts.mjs`: reports and patches both gaps (missing, and reporting elsewhere),
repointing in place rather than appending a second beacon, and `--theme` prints the snippet to
paste into the theme.
`server/stats/canary.js` and `GET /api/measure/canary`: one synthetic desk hit written and read
back from the store; `vercel.json` runs it daily at 03:00 UTC. `rollup()` counts canaries as
`canaryHits` and never as views, readers or posts.
`server/lib/desk-url.js` (`withDesk`), used by `scripts/desk/capture.cjs` and
`server/publish/verify.js`; `verifyRendered` now fails a beacon that reports anywhere other than
the app's endpoint, which is the check that would have caught the FTC post.
`docs/platform/reader-instrumentation.md` is the contract, including the write-off.

**Verified.** 464/464 tests, including 8 new ones (guard, theme CDATA and scan, cookie flag,
mispointed beacon, `withDesk` idempotence, canary writes and reads back, a store that refuses the
write fails the canary, a canary is never a reader) and one existing fixture updated because it
asserted a beacon with no URL. Measured live, 21 December: AI Pulse 10 of 22 report to the app,
Setve 8 of 11; the store held 13 events, 8 views, 3 readers, 4 desk hits at 22:12 IST.

**Live, the same night.** All 33 live posts were instrumented by hand in Blogger's HTML view,
plus the FTC repoint: 22 of 22 on AI Pulse and 12 of 12 on Setve Guides now carry exactly one
beacon reporting to the app, each verified on its own live page with the publish date and body
unchanged. The desk loads used to check them landed as `deskHits` (16 by 23:08 IST) and moved
views and readers not at all, which is the flag working.

**What this does not fix.** The code is not deployed, so the canary, the desk cookie and the
stricter verification do nothing until the next `vercel deploy --prod`. The theme snippet is not
pasted, so a post written in Blogger's own editor will ship unmeasured until it is. And 15-19
December stays unmeasurable for good: the store that held those counts was suspended and nothing
brings them back.
