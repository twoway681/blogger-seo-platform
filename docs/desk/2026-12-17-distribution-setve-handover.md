# Distribution handover - Setve Guides desk, 17 December 2026

Read this with `docs/directory-submissions-setve.md`, which is the log and the route list.
Branch `desk/distribution`. Everything here was read or done on 17 December between 10:43 and
10:56 IST. The AI desk's distribution handover (`docs/desk/2026-12-17-distribution-handover.md`)
is about the other blog and nothing in it applies to this one.

## The one-line version

Search Console was already verified for this property and both sitemaps are `Success`, so
the plumbing was done before today. What is new: **Google's daily indexing-request quota for
this property is used up**, so no request could be filed for any of the six URLs; the new
post and the gaming hub are still unknown to or uncrawled by Google; and the feed is now in
four directories, one of them verified live, with the wrong author name on it.

## 1. Search Console, read at 10:44-10:51 IST

The property `https://setveguides.blogspot.com/` exists in the property switcher and opens,
so it is verified. No new verification was needed and none was attempted.

**Sitemaps.** `/sitemap.xml`: Success, submitted 17 Dec, last read 17 Dec, 4 discovered
pages. `/sitemap-pages.xml`: Success, submitted 16 Dec, last read 16 Dec, 2 discovered
pages. Both are healthy; the post sitemap was resubmitted today by the publish path.

**Reports.** Performance and Page indexing both still say "Processing data, please check
again in a day or so". `no data yet`, not a zero. The Pages report is still not usable as a
source, so per-URL inspection stays the only truth, as it was on 16 December.

**Per-URL inspection, one read each, verdicts copied verbatim:**

| URL | Verdict at 10:47-10:51 IST | Was (16 Dec 22:43) |
|---|---|---|
| squadron-42-release-date-30-june-2027.html | Page is not indexed: **Discovered - currently not indexed** | did not exist |
| metroid-ravenous-release-date-platforms.html | Page is not indexed: **Discovered - currently not indexed** | URL is unknown to Google |
| the-oblivion-remastered-performance-fix.html | Page is not indexed: **Discovered - currently not indexed** | URL is unknown to Google |
| why-does-my-game-stutter-when-fps.html | Page is not indexed: **Discovered - currently not indexed** | Discovered - currently not indexed |
| /p/all-posts.html | Page is not indexed: **Discovered - currently not indexed** | not read |
| /p/gaming-hub.html | Page is not indexed: **URL is unknown to Google** | not read |

Two of the three URLs that were unknown to Google last night have been discovered since, so
discovery is moving. Nothing has been crawled: every `Last crawl` on the page reads N/A.

**Indexing requests: none filed, and it is a quota, not a fault.** Three attempts:
squadron-42 returned "Oops! Something went wrong. We had a problem submitting your indexing
request."; gaming-hub returned the same; all-posts returned **"Quota exceeded - Sorry, we
couldn't process this request because you've exceeded your daily quota. Please try submitting
this again tomorrow."** That last message explains the first two. Nothing was confirmed on
any URL, so the log says zero requests rather than three.

One observation worth passing on rather than interpreting: the squadron-42 page's request
control carried the label "Request again" before any request of mine landed, which suggests
something had already requested that URL today. Another agent was in Search Console about an
hour earlier.

**The quota is per property per day.** The AI desk spending its own budget on
`blogsmithai.blogspot.com` does not touch this property, so the two desks are not competing for
one allowance and neither should hold back because the other has been busy. What does bind
both is that a spent quota cannot be argued with, so requests go out early in a run rather than
last.

**Tomorrow's request budget**, in this order: `gaming-hub` (the only URL Google has not
discovered at all), then the three older posts, then `all-posts`. The new post is already
discovered through the sitemap, so it is not the emergency it looks like.

## 2. Two defects on the crawl surface

`robots.txt` was read over HTTPS at 10:43 IST. It carries `Disallow: /search`,
`Disallow: /share-widget`, `Allow: /` and **one** `Sitemap:` line, for `/sitemap.xml`.

1. `Disallow: /search` still blocks the paginated home page, which on this theme is
   `/search?updated-max=...`. Same defect and same fix as `docs/crawl-surface.md` fix 1.
2. `sitemap-pages.xml` is not declared in `robots.txt`. On this blog it is the only sitemap
   that carries the gaming hub and all-posts.

Both are one edit in Blogger's own settings (Settings > Crawling and indexing > custom
robots.txt), which needs the signed-in account, so they are main's call and not something
this desk did.

**This blog has no About and no Contact page.** `sitemap-pages.xml` lists two pages: the
gaming hub and all-posts. Every directory form that asks what the site is, and every route
that judges whether a blog reads as a publication, is looking at a blog with no About page.

## 3. Directories

Four submissions, all no-account, all with `u5xgy0@mail.instinct.com`, plus a fifth by email.
ForRSS took the feed for review, RSSAmp listed it and the listing was read back at 10:55 IST,
pit.world queued the feed for its crawler, CheckRSS was emailed at 10:57 on main's word, and
rss.mobi failed on its own save twice and is the first retry next run.
The full table, the routes found and not attempted, and the exclusions are in
`docs/directory-submissions-setve.md`.

**Warp Point is excluded on its own terms, by main's ruling.** It asks sites that use
generative AI text or imagery not to submit. Do not reopen it without main.

**The author name is the finding that outranks the submissions.** The RSSAmp listing prints
"AI Pulse" as the author of every Setve item, because this blog lives under the AI desk's
Google account. The platform owner is checking whether the Blogger API can set an author per
post; if it cannot, it is a user decision between one shared name and a separate account. It
is recorded as a known defect and it is not fixable from this desk.

## 4. What the feed proves, and what it does not

The feed is healthy: title "Setve Guides", 4 items, newest 17 December, every item linking to
our own host, 4 posts matching the 4 URLs in `sitemap.xml`. Any aggregator reading it sees
the whole blog including this morning's Squadron 42 post.

It proves nothing about readers. No route here publishes traffic numbers, and the only
listing that has been read back shows a page and a status, not an audience.

## 5. Open, for whoever is next

0. **Emails are drafted here and sent only after main says yes.** Main's correction of 17
   December, after the CheckRSS send: the wording was kept, the process was wrong. Forms with
   fixed fields are unaffected. The AI-authorship line stays in every submission, form or
   email, wherever there is somewhere to say it.

1. **Tomorrow's indexing requests**, gaming-hub first, once the quota resets.
2. **CheckRSS** (`hello@checkrss.com`) was emailed at 10:57 IST on main's clearance, from the
   agent mailbox: site, feed, subject Gaming, contact address, one honest paragraph, including
   that the posts are written by an AI assistant rather than a named human byline. The mailbox
   reports it delivered (SMTP 250). If they reply asking for anything beyond a listing, that
   goes back to main rather than being agreed to.
3. **rss.mobi** retry, one attempt.
4. **FeedSpot** and **ooh.directory** forms, both unopened.
5. **The robots.txt edit and the missing About/Contact pages**, which are main's and the
   guides lane's respectively.
