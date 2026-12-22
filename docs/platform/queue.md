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

## Reader instrumentation, 21 December

The audit found the counter could not be trusted, and not for one reason. Sixteen of 33 live
posts could not record a reader: 12 of 22 on AI Pulse and 3 of 11 on Setve Guides carried no
beacon at all, and one carried a beacon pointed at the blog itself. The move to Redis on 20
December dropped everything written to Blob before it, so the all-time figure fell to 4 views
and 2 readers while Saturday's report had quoted 56 and 69. And our own browser checks still
landed as readers, because the desk flag was opt-in.

What is done, and where the contract lives (`docs/platform/reader-instrumentation.md`):

1. **Backfill.** `scripts/instrument-posts.mjs` now reports and patches two gaps, not one: a post
   with no beacon, and a post whose beacon reports somewhere other than the app. `--apply` per
   blog. Done by hand on 21 December for all 15 posts that were short (7 from 15 December on,
   8 from 12-14 December) plus the FTC repoint; every post on both blogs now carries exactly one
   beacon reporting to the app, checked on each live page.
2. **Theme snippet.** `--theme` prints the snippet to paste once before `</body>`. It shares the
   `window.__bsMeasure` guard with the body snippet and refuses to fire over a beacon already in
   the page, so body and theme cannot count one reader twice, and a post edited in Blogger's own
   editor is covered.
3. **Desk flag.** `server/lib/desk-url.js` (`withDesk`), used by every scripted check, plus the
   `bs_desk=1` cookie set once in the desk browser so every load there is labelled without
   anyone remembering a query string.
4. **Canary.** `GET /api/measure/canary` writes one synthetic desk hit and reads it back; Vercel
   runs it daily at 03:00 UTC. A failed canary is a failed store, not a quiet zero.
5. **The write-off.** 15-19 December 2026 is permanently uninstrumented. The Blob store was
   suspended on 20 December and those counts cannot be read back, so they are not a baseline and
   must never be quoted as one. Every pre-20-December number is a quote from a store that no
   longer answers.

Owed after the next deploy: run the canary once and read `canaryHits` in the rollup. Owed when
the Blogger theme UI has been looked at properly: paste the theme snippet on both blogs and
confirm with one load of a post and one of the home page (exactly one beacon fires per page).

## Blog pass on setveguides (and the same on AI Pulse where it applies)

Decisions from the user, 16 December, so this is finished in one pass:

- **Header on post pages.** Fixed: bs-layout collapsed the blog-name block, so the bar had
  no height on item views. A 62px floor on the header row is in the theme (`bs-headerfix`),
  verified on a live post at 360.
- **Byline.** The publication name - "Setve Guides" on that blog, "AI Pulse" on the other.
  Never the Blogger profile name, never an invented person: a named byline that is not a
  real person is a lie about who wrote the piece. If the theme will not render a
  publication name in the author slot, hide the byline rather than print a dash.
- **H1.** Change the post-title includable so the post title is the h1 and the empty h1 is
  gone. CSS cannot promote a heading, so this is theme markup.
- **Pages.** Write and publish About, Contact and Privacy on both blogs. About: who
  publishes, what the blog covers, and how pieces are made - every figure quoted from a
  named source, a claim gate that blocks anything unsourced, and each piece saying whether
  something was tested here or comes from documentation. Contact: u5xgy0@mail.instinct.com
  plus one line on what to send. Privacy: short and honest - Blogger's and Google's
  measurement, no accounts, nothing sold, how to ask for removal. No template legal
  promises we cannot keep.
- **Pages nav.** Home appears once, each blog's hub is in the nav.
- **Excerpt pulling the image caption.** Corrected 16 December: the post is not what is
  wrong. Two of the three posts open with a lede paragraph and the excerpt still picks the
  image, so the theme's snippet is choosing the post's first image instead of its first
  paragraph. The fix is in the theme's snippet - suppress the caption there and make it use
  the opening text - and that is the whole fix. The text-first rule still stands as house
  style (image after the opening paragraph), but it is not the cause.

7. **The reader beacon must ship with every publish.** Three posts went live on Setve Guides
   tonight with no measurement snippet in the body, while `/api/measure` answers correctly -
   so the route exists and the publisher simply is not inserting it. Reader-days for those
   posts are permanently unmeasurable without a hand patch (a one-off backfill is approved).
   The fix is in the publish path, not in a desk's memory: no publish ships without the
   beacon. Same class as the image-source check - the app enforces it.

8. **Host post images ourselves.** We can store images but nothing does: `server/images/storage.js`
   writes to Blob with a content-hashed key and `POST /api/images` uses it for editor uploads,
   while the publish path only optimises the hotlink because Blogger's API has no upload
   endpoint. All twelve AI Pulse heroes therefore point at newsroom CDNs, so a newsroom
   reorganising its library leaves a broken hero and a caption citing a page that no longer
   serves the image. The missing piece is one function: fetch the remote URL, run it through
   the existing compression, `storage.put`, use our URL. Same job as the image-source check -
   do them together rather than twice.

9. **Reconcilable edits (update-in-place).** Twelve posts carry revisions newer than their
   publish records and the ledger has no row for them. When update-in-place lands, an edit
   that did not go through the app must be reconcilable: either detected and recorded as an
   unattributed revision, or surfaced plainly as "this page changed outside the app". A
   ledger that silently disagrees with the live page is worse than no ledger.
   One more rule from the same register, for the publish path when it generates captions:
   a caption that claims a screenshot as ours while the file is hosted on someone else's
   CDN is a blocking finding in the desk's checker, and the app should refuse that
   combination too if it ever writes the caption itself.

10. **robots.txt blocks the label archives, and the games blog has none at all.** Checked live
    on 17 December:
    - `blogsmithai.blogspot.com/robots.txt` serves ours: `User-agent: *`, `Allow: /search?updated-max=`,
      `Disallow: /search`, `Disallow: /share-widget`, `Allow: /`, plus both sitemaps. So it is our
      file answering, and `Disallow: /search` does block `/search/label/<name>` - the archives the
      research flagged. The narrow fix is an `Allow: /search/label/` line above the Disallow.
    - `setveguides.blogspot.com/robots.txt` returns Google's 404: there is no file. Harmless in
      itself (nothing means everything allowed) but there is no sitemap declaration and the two
      blogs do not match. Write one modelled on the AI Pulse file with its own sitemaps.
    In both cases verify by fetching the live URL afterwards, not by trusting the save.

11. **Three page-level verifications, each a view-source on a live post** (report what the page
    serves, not what the template should produce): does `og:image` point at the real post image;
    is `max-image-preview:large` served; is the canonical the desktop URL rather than a `?m=1`
    variant.

12. **Bing Webmaster Tools for both blogs**, alongside Search Console. No new account needed if
    the existing one can verify; do not create a Microsoft account for this.

13. **Email capture on the post template, and a recommendation slot at the end of every post**
    where the two blogs recommend each other. A build, not a fix.

Order from the desk owner, 17 December: the search descriptions first, then 10 and 11, then 12,
then 13.

14. **Beacon coverage on setveguides is 2 of 5.** Measured 17 December: Metroid and Path of Exile 2
    carry `/api/measure`; the stutter guide, the Oblivion post and Squadron 42 do not. Squadron 42
    published 09:09 that day without one and Path of Exile 2 at 19:21 with one, through the same
    app - so something differed between the two publishes rather than MEASURE being off. Backfill
    the three, and find the difference rather than re-inserting by hand and moving on.

15. **The label-archive fix applies to both blogs, and Google still holds an old copy.**
    Search Console's robots.txt report says Google fetched setve's file on 16 December at 21:38 and
    keeps a 166-byte copy with `Disallow: /search`, no `Allow: /search?updated-max=` line and one
    sitemap. The file serving on 17 December is 251 bytes and already has the updated-max allow and
    both sitemaps, so the newer file exists and is propagating unevenly across Blogger's edge -
    two fetches minutes apart gave different answers.
    Work: add `Allow: /search/label/` above the `Disallow: /search` on both blogs, confirm both
    serve the 251-byte shape, then request a recrawl of robots.txt in Search Console for each
    property so Google replaces its 16 December copy. Verify by reading Search Console's robots.txt
    report again, not by fetching the URL once - one fetch is one edge's answer.
    General rule from the same evening: where a fetch disagrees with a report that carries a
    timestamp, believe the report.

16. **WITHDRAWN - the header wordmark is a design decision, not a defect.** This item claimed the
    post-page header was leaking the Blogger profile name, because it reads `blogsmith` on AI Pulse
    and `setveguides` on Setve Guides. It is not: on 16 December the desk owner asked for the address
    name without the trailing "ai", set small and quiet like Medium's wordmark, and approved the
    result on a screenshot. The theme hardcodes it deliberately. Do not reopen this, and do not
    replace it with `data:blog.title` - that would undo a decision the owner made and checked.
    The byline is separate and is fine: every live post serves "By <publication>" in the body.

17. **The publish path must block a post with no "The short answer" block.**
    `editor-standards.md` §12.2 now requires the block on both desks. The 15 December AI Pulse
    post is live without one while its neighbours have it, and no Setve Guides post has one -
    the rule is currently kept by whoever remembers it. This is the same class as the beacon
    (item 7) and the image source (item 5): a check in the publish path, not a line in a
    document. Acceptance: a payload with no short-answer block returns a 409 the way a claim
    gate failure does, and the message names the missing block.

18. **A capture we made has nowhere to live in the image pipeline.**
    `editor-standards.md` §12.3 puts a capture of the artifact first, ahead of stock and ahead
    of the publisher's newsroom file, because it is the only image a reader can check. The
    picker today offers Wikimedia stock or an editor upload; nothing records who captured it,
    from which URL, on what date, and item 8 means an upload sits on one instance's disk.
    Work: an image record with `source_kind: capture`, `capture_url`, `captured_at`, the
    caption generated from those three fields, and the file stored through the same path item
    8 builds. Until then the desks record the URL and date in the draft note by hand.

19. **The About page generator should write the comprehensive About, not the short one.**
    Both blogs have an About page (written 16 December) and both are about 200 words: no
    publication history, no corrections log, no "who publishes" on AI Pulse, and the page title
    is `About` rather than `About AI Pulse`. Edward Sturm's 15 December video quotes Lily Ray
    saying a brand's About page is the most-cited page on its site in AI Overviews, and an X
    reply from Mike Hawley saying he tested it and the About page was cited more than an AI
    instructions page. That is his evidence, not ours, and we have not tested it; the reason to
    act anyway is that a thin About page costs us nothing to fix and is the page a reader uses
    to decide whether to trust a byline they have never seen.
    Work: page title and H1 `About <publication name>`, slug `/about/`, and sections for what
    the blog has published (count and date range, generated from the ledger), how a piece is
    made end to end (source in hand, claim gate, live URL check), one real dated correction,
    and who publishes. Acceptance: both live About pages carry a publication count and a
    dated correction, read from the served page.

20. **A source that disagrees with itself: prefer the precise figure.** Circana's own report says
    "$7.14B" in its summary and $7,135 million in its table. When the platform generates a number
    from a source like that, take the precise one and say the summary rounds it, rather than
    copying whichever the writer happened to read first.

21. **Desks cannot push, and every morning is spent rediscovering it.** The desk boxes have no
    GitHub credentials, so their commits sit on a local main and reach the repository only if
    somebody with the token applies them. Tonight two of those commits had to be re-made by hand
    here (the shader guide's slot and the FTC draft's slot), and a third desk's commit was never
    seen at all. Solve it once, either way:
    - a deploy key scoped to this repository, held per desk box, with push rights only; or
    - one documented handoff path: the desk writes `git format-patch` output to /downloads and this
      agent applies it, with the file naming convention the existing patches already use.
    **Decided 18 December: the patch path.** No deploy keys - a push-capable key per desk box
    is a standing credential on the branch that deploys the live site, and a patch the platform
    agent applies is one gate that cannot be skipped by accident. The convention is written for
    the desks in `docs/desk/patch-handoff.md`: format-patch output, one commit per patch, named
    `desk-<desk>-<date>-<sha8>.patch`, with the report naming the base commit it was cut from.
    Until the desks are reading it, any desk instruction that ends "and push it" is a request
    for a patch, not a push.

22. **One owner per live edit, and the owner is whoever holds the slot.** On 18 December two agents
    edited the same live post within minutes of each other and one edit was silently lost. It
    happened to be the worse copy that lost, which was luck. Before any live edit, check the page
    for the change you are about to make; if it is already there, stop. The slot's owner edits; an
    agent outside the slot reports and waits.

23. **A heading check names the view it measured.** On 18 December two correct pages were reported
    as broken because a check read the list view and called the post page wrong: the design desk read
    h3 post titles off the home page and concluded the story heading was broken, and the h1 outline
    job was queued against a defect that did not exist - both post pages already carried the story as
    their only h1, on desktop and on the mobile template. Blogger renders a post title as h1 on a
    single item and h3 in a list, so a heading count is only meaningful with the view named. Any
    heading or outline finding states the URL it was measured on and whether that view is a list or a
    single item, and a theme rule for headings says which view it targets.

24. **A structured-data check names the type it looked for.** On 18 December a post page was reported
    as carrying BreadcrumbList and no Article JSON-LD. It carries a complete BlogPosting - headline,
    description, datePublished, dateModified, a 1200x630 image, publisher and author - on both blogs,
    desktop and `?m=1`. The block is `BlogPosting`, which is a subtype of Article but not the string
    "Article", so a grep for `"@type":"Article"` finds nothing and reads as a missing block. Every
    structured-data finding states which types it searched for and what it found, the way a heading
    finding states the view (item 23).

25. **No post-level meta description, and the field is not where the procedure says it is.** The served
    page carries `og:description` (Blogger's own, from the post) but no `<meta name='description'>`
    unless the post's Search description field is set. The field works: set on the Nvidia post on 17
    December, the served page carries the tag; set on the kill-switch post on 19 December, likewise.
    It cannot be written by the API - Blogger accepts `searchDescription`, returns 200 and serves
    nothing - so it is per-post UI work.

    Two things to know before the next person tries it. On the AI Pulse editor the control is a
    "Search description" button inside Post settings and it saves with the post's Update button, which
    is also a body save: check the beacon, the BreadcrumbList, the single H1 and the publish date
    afterwards (all four held on 19 December). On the Setve editor that control was **not in the Post
    settings panel at all** on 19 December, in HTML view, with Labels, Published on, Permalink,
    Location and Options the only items - so either it lives somewhere else in that editor or that
    blog's settings panel is a different build. Find it before promising a desk its description is in.

    The drafts now carry `search_description` for every piece, so the text exists; what is missing is
    a way to put it on the page without a person opening the editor for each post.

## 26. The mobile redirect cannot be removed from Blogger's mobile-theme setting

Tested 19 December on both blogs. Theme -> arrow beside CUSTOMISE -> Mobile settings offers "Mobile"
and "Desktop" for what a phone gets; both blogs accepted Desktop and confirmed "Mobile settings
updated successfully", and the 302 to `?m=1` persisted on post pages and on the home page, tested
before and after a 45-second wait with Googlebot's smartphone user agent. The `?m=1` page it lands on
is byte-identical to what the redirect serves. Both blogs were set back to Mobile, so nothing changed
for readers.

What this means for crawl: Search Console's crawl stats for AI Pulse (last updated 17 December) show
30 requests, 53% 200 and 47% 302, with 70% of requests from Smartphone Googlebot. Filtering the report
to the 302s lists our own post URLs. So roughly half of a very thin crawl is spent on redirects.

What would remove it: a custom domain, which costs money and is Gsh's decision, not a change to make
here. Nothing on the theme or the post side does.

## Push-to-deploy: parked 19 December, waiting on one GitHub verification

**What is wrong.** A push to main does not deploy. The deploy is a command run by hand from one
box (`npx vercel deploy --prod`). That is how a fix can be pushed, reported as done, and not be
live - and it happened tonight, when a four-minute gap between the push and the deploy looked
like the push had failed.

**What is ready.** `docs/platform/deploy-workflow.yml` is a GitHub Actions workflow that deploys on
push to main and then waits for `/healthz` to answer 200. It is not in `.github/workflows/` because
the GitHub token this desk holds has no `workflow` scope, and a push that creates a file under
`.github/workflows/` is rejected outright. The deploy steps skip while `VERCEL_TOKEN` is unset, so
the workflow can land before the secret exists without turning every push into a red run.
`.vercel/project.json` holds the project and team ids the CLI needs in CI; it is ids, not secrets.

**What blocks it.** Vercel's own git connection is the better route and needs no token in the
repository at all, but it needs Vercel's "Login Connection" to GitHub, which is an OAuth sign-in as
the GitHub account. Two attempts on 19 December:
- The vault's `GitHub` login was rejected: "Incorrect username or password." **The vault password is
  stale.** It needs a fresh password from Gsh; do not retry it.
- GitHub's "Continue with Google" reached Google's "Verify that it's you", which wants a tap on the
  phone prompt plus a number, or a code read from the phone. That is Gsh's to do, in the morning,
  when he is at his phone expecting it.

**Order for the morning.** Ask Gsh for one thing: the phone verification, with the browser parked on
that page. If he would rather not, the fallback is the `workflow` scope on the GitHub token plus the
workflow file already written. Either way, prove it by pushing a trivial commit and watching the
deployment appear with no `vercel deploy` run by hand.

## Indexation: two ways of counting, and the one to quote

Read on 19 December at 20:12, Search Console's Pages report for AI Pulse says 17 known pages:
6 indexed, and 11 not indexed - 4 "Discovered - currently not indexed" (the LangChain post,
`/p/about.html`, `/p/all-posts.html`, `/p/contact.html`), 6 "Alternative page with proper canonical
tag" and 1 "Redirect error". The sitemaps list 18 post URLs and 5 page URLs, both read the same day,
both Success.

Earlier the same evening a reading of 12 indexed, 5 discovered, 0 unknown was recorded and went into
the week-one email as "12 of 17 indexed". That figure cannot be reproduced from the Pages report,
and the most likely explanation is that it came from the sitemap-derived view rather than the Pages
report. Both are true of different sets; neither is a lie, but a single indexation number without
saying which view produced it is not evidence.

**Corrected, 19 December 20:15, by the metrics desk.** The Page indexing report is a batch whose own
last update was 14 December; the 6-of-17 figure is five days stale. URL Inspection reports each URL
as it stands, and the 19:10 per-URL read of 12 indexed, 5 discovered, 0 unknown is the current one.
So the week-one email's "12 of 17 indexed" stands, and this note had it backwards for a few minutes.

**What to do next time.** The headline indexation number comes from per-URL inspection. The batch
report appears only as a lagging cross-check, with its own last-update date attached - the same rule
as the impressions caveat: a number is not evidence until it says which view produced it and how old
that view is.

**The link pass is waiting on this.** `docs/desk/link-pass-19-dec.md` was measured on 17 December and
its target list has changed. The pass needs the list of the 6 indexed pages to choose a source, and
the "Indexed" drill-down in the console would not open on 19 December - the row and the button both
refused to navigate. Until that list can be read, no body is edited: an edit on a guess moves a
lastmod for nothing, which is exactly what the document warns against.

## Why the Google token died on 19 December, and why it will die again next Saturday

**Confirmed 19 December 23:52** in the Cloud console, Google Auth Platform > Audience, project
`blogsmith-517514`: **Publishing status: Testing**, User type: External. Google expires refresh
tokens for OAuth clients in testing status after seven days. The client was created on 12 December
and the token died on 19 December - seven days to the day. That fits the evidence better than the
GitHub sign-in attempt earlier the same evening, which was the first theory and is not supported by
a seven-day clock.

**What this means.** Every reconnect buys exactly seven days. The next expiry is the reconnect date
plus seven, and it will land mid-slot if nobody plans for it. A weekly re-auth nobody expects is how
a publish slot dies on a Saturday evening with no explanation.

**The two ways out.**
1. Publish the app (Testing -> In production). The Audience page says publishing requires the
   Branding page to be completed first, and an external app using the Blogger scope may then need
   Google verification - that is a Google process with a review queue, not a toggle, and it is a
   decision for Gsh, not a change to make from here. Note also the 100-user lifetime cap while in
   testing, which is irrelevant at one user but worth knowing.
2. Accept the weekly reconnect and make it deliberate: when the token is renewed, record the date
   and set a reminder for day six, so the reconnect happens on our terms rather than at 21:43 on a
   Saturday with two posts due.

**Do not** publish the app, change the consent screen, or start verification without Gsh's decision.
The token is revoked now; the app shows the Reconnect Google card and nothing else works until he
reconnects.

## Reconnected 19 December 23:58 IST - and the three days nobody noticed

**What was wrong with the reconnect, beyond the token.** `BASE_URL` was set to the blog's address
(`https://blogsmithai.blogspot.com`) while the app is served from `blogsmith-app.vercel.app`. The
OAuth redirect is built from `BASE_URL`, so Google refused every sign-in with
`Error 400: redirect_uri_mismatch`, and the callback it was told to use could never have worked
anyway: nothing on Blogger serves `/auth/google/callback`.

**Why it went unnoticed for three days.** `BASE_URL` was set on 16 December, when the reader beacon
went in. The existing token kept working until Google expired it, so nothing exercised the
re-authentication path - not a test, not a routine check, not a slot. The first sign-in attempt after
the change was the one that failed, at the worst possible moment: 23:55 on a Saturday with two posts
due.

**Fixed.** `BASE_URL` is now the app's address. The beacon is unaffected: `server/config.js` resolves
`MEASURE_ENDPOINT` first, the live post's beacon points at `https://blogsmith-app.vercel.app/api/measure`,
and the beacon was proved after the change by loading one live post and watching the counter go from
69 views to 70, 56 to 57 on AI Pulse, 9 to 10 today.

**What to test, not just fix.** The reconnect path needs a check that runs without waiting for a
failure: a scheduled probe that starts the OAuth flow far enough to confirm Google accepts the
redirect (a `redirect_uri` check, not a full sign-in), or a weekly reminder that reconnects on our
terms. The reminder exists now - a one-shot wake on 25 December, six days after this reconnect,
because the client is in Testing status and Google expires these tokens every seven days.

**Dates.** Token reconnected 19 December 2026, about 23:58 IST. Expiry 26 December, same time.

## Next: the dashboard should show what is live on a blog, not only what the app did

**Raised by Main, 20 December.** The posts table lists the app's own records. Anything published
outside the app - this week that was every Setve piece, because the desk published them - is
invisible on the dashboard, so the page reads as "two posts exist" on a blog that has eleven.

**Why it matters.** A list of our own actions is not the state of the blog. It hid a dead hero
image on the newest post, it made a missing record look like a missing post, and it is why a piece
published outside the app had to be reconciled by hand before it could be updated in place.

**Shape.** Read the blog's posts from Blogger on dashboard load (the API already returns them for
`GET /api/blogs/:blogId/posts`), and show each one with a mark for whether the app holds a record
for it. A post with no record is still a post: it should be openable, updatable in place, and
counted. The reconciliation path already exists - a record can be marked published with the
Blogger post id and URL - so the dashboard row can offer it rather than requiring a script.

**Not tonight.** Two posts are due at 19:00 on 20 December; this lands after them.

## Heavy heroes: one a day, and what has to be true first

**Measured 20 December, from the live pages.** Decepticon 1,351,735 bytes; Gemini Decision 2
969,217; GPT-6.3 Astra 584,489; GPU Kill Switch 558,049; California 452,339. All on other
people's CDNs at full size.

**The fix exists.** `POST /api/images/rehost { url }` fetches the URL the page already uses, runs
it through the same compression pipeline as an upload, and returns repo-hosted variants. Proven
on Decepticon: 1,351,735 bytes in, 56,480 at 1600w, 20,920 at 800w, 8,980 at 480w.

**What blocks a repoint.** The update route runs the same claim check as publishing, and every
one of these five posts was published by the desk, so none has a record with sources - their
records died with the Blob store. A body change on a post with no stored sources is refused.

**Decepticon, specifically, is parked on its content, not its image.** It has no Sources block at
all, and the claim check finds four blocking computed figures: 98.08 percent twice, 96.15
percent, 85 percent - arithmetic on GitHub star counts that no source states. The desk has been
asked to either label them as computed and list the counts, or cut them, and to add the Sources
block. Then the repoint is two minutes.

**Status, 20 December, end of day:** Decepticon done. Its corrected body (no tracker clause, the
three moving figures cut) and the 56 KB WebP are live; the hero went from 1,351,735 bytes to
56,480 and the old CDN URL is gone from the page. The desk supplied the sources with their text,
so the claim check passes. Gemini Decision 2, GPT-6.3 Astra and California also lack a reader
beacon, so they need one in the same edit. GPU Kill Switch has a beacon and is next, 11:00 on
21 December, then the rest one a day. Check each post's claims before touching it, and stop rather
than fixing someone else's arithmetic.

## Rule: a store migration carries its history, or says what it dropped

**From Main, 20 December.** Moving the reader counter off Vercel Blob onto Redis fixed the writes
and lost the past. The endpoint held 64 objects and 79 events on the night of 19 December; the
next morning it held three and three. The Blob store is suspended and unreadable, so the reader
numbers for 15-19 December are gone from every live source and survive only in the analyst's
scoreboard file. Nobody decided that; it was discovered.

**The rule.** A migration of any store that holds numbers we report - reader counts, publish
ledger rows, Search Console snapshots, drafts - either carries the history across, or the change
that performs it states, in its own row, exactly what it dropped and where the old copy still
lives. A migration that silently starts from zero is a data loss dressed as a fix.

**How to apply it.** Before switching a store: count what is in the old one (objects and the
events inside them, not just objects), write that count into the change-log row, and either
migrate it or name the file where the numbers still exist. After the switch, read the new store
back and compare the two counts.

## The snapshot must read the app's token, not a file beside it

**From Main, 20 December.** The daily Search Console snapshot failed: `token refresh failed:
invalid_grant`. It reads its refresh token from `/tmp/bsp/.rt`, a file last written on 12 December
and dead since that night's revocation. The live token is in the app's own store, where every
other Google call already gets it. So even a fresh reconnect would not have fixed the script - it
would still have been reading the stale file.

**The job.** Make `scripts/sc-snapshot.js` obtain its token the way the app does, and delete the
`.rt` path so nobody trusts it again. Then do the reconnect through the app's own Reconnect
button in the browser, on the account already signed in, so the token lands where the app uses it.

**Not a data loss.** The missing 20 December capture costs the fresh-versus-final pair for one
day; Search Console keeps its own history, so the numbers themselves are still there.

**Standing clock.** The OAuth client is still in Testing, which is why tokens die on a seven-day
schedule. The 25 December warning stands, and this recurs on that clock until the client is
verified or the app stops depending on a refresh token Google expires.

## The sync must read the live description into the record

**From Main, 21 December.** A record the sync created for GPU Kill Switch carried no search
description, so the update gate refused the edit until one was supplied, and the one supplied was
not the page's. The live page already had the desk's own 138-character description with the
keyword in it. **The live page wins**: the record must not be the place a description is invented,
and a later edit must not overwrite the desk's wording with a newer one that solves nothing.

**The job.** When the sync reconciles a post, read the description the page actually serves
(`<meta name='description'>` in the head) into the record's `metaDescription`, and treat a record
with no description as unknown rather than empty. Until then, an update on a synced record either
keeps the live wording or says in its note that the description field disagrees with the page.

## The week-one report counts only what this app published

**From Main, 21 December.** The Blogger sync added 25 back-catalogue rows to the ledger on 21
December, which is what a ledger is for - a ledger that only knows what the app published cannot
say what is on the site. But the week-one report exists to measure what this app did, so it
filters on `source = publish`. A report that silently includes the back catalogue overstates the
thing it is meant to measure, and the number has to be one the reader can trust.

## No manual indexing requests for three days, from 21 December

**From Main, 21 December.** The manual "request indexing" allowance is per Google account and is
shared with the hearing directory, which has 0 of 2,920 submitted pages indexed and needs every
request more than the blogs do. So: **no manual request-indexing submissions, on either blog, on
21, 22 and 23 December.** The allowance goes back to shared on 24 December.

Nothing else about publishing changes. The cadence stays, the sitemap stays current, the daily
snapshot keeps recording what Google says about each URL, and what gets indexed is still reported.
The blogs are being indexed on their own - 7 of 10 posts within four days - so the sitemap and the
publishing are what carry them this week.

## A desk should be able to do the whole job without a browser

**From Main, 21 December, after the first evening the desks had a route at all.** Three pieces, in
order of what blocks what:

1. **Staged, not just published.** `POST /api/desk/stage` stores the sources it is given, text and
   all, but nothing requires the text to be there. A piece staged with URLs only passes its first
   publish and then fails its first update with "this page has no stored sources", which is what
   the claim gate said on the Mistral piece tonight. The stage route should refuse a source with no
   text, or say plainly at stage time how many carry text and that an update will be refused
   without them.
2. **A record, or no update at all.** A piece published in Blogger's own editor has no record, so
   its first update cannot be checked and is refused. The sync creates a ledger row but cannot
   invent sources. So a desk piece has to be staged through the route before it is published, and
   that has to be the desk's documented path rather than something it discovers.
3. **Update, not only publish.** The desk routes cover stage and publish. Correcting a live page -
   a beacon, a fixed figure, a rehosted image - still needs a browser session. The same scoped
   token should cover an in-place update, through the same gate, with the note and the revision
   the app writes.

The rule underneath all three: a platform that can satisfy its own gate has no gate. The desk
supplies its own sources with their text; the platform's job is to make that the easy path, not to
fill it in for them.

## Closed: not ours to chase

Measured 21 December 2026 on the live post pages, in a mobile Chrome at 412x823, DPR 2.625,
4x CPU throttle and Slow 4G. Recorded here so the next performance pass does not spend a
day on either.

- **About 103 KB of JavaScript is Blogger's own.** `widgets.js` (53 KB gzip) is the widget
  runtime behind the share button, search, Popular Posts and the contact form;
  `indie_compiled.js` (50 KB) is generated from the theme by Blogger; the comment iframe
  script (6.5 KB) is injected with the comment form and is not in the template. TBT on a
  post page (184 ms AI Pulse, 407 ms Setve Guides) is almost all of this. No CSS or
  template edit removes it. Only replacing the theme with one of the repo's zero-JS themes
  (`templates/slate`, `paper`, `pulse`, `mono`) does, and that is a redesign decision, not
  a performance patch.
- **The Setve Guides home page's 278 KB of thumbnails is Blogger's widget.** Seven
  `lh3.googleusercontent.com` images, 278 KB of the page's 316 KB, and the LCP element is
  one of them (3.28 s). The widget markup carries no `loading="lazy"` and the URLs are
  Blogger's own resizing proxy, so neither the theme nor the publish path can resize them.
  The only levers are the widget's own settings (Layout > Popular Posts > thumbnail off) or
  not using it.
- **The inline CSS (85 KB decoded) is Blogger's.** It is the theme's `@font-face` and
  layout declarations, inlined into the HTML by Blogger. It gzips to about 13 KB and is not
  a separate request, so it is not worth chasing either.
