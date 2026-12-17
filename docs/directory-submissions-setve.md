# Directory submissions - Setve Guides

The games desk's submission log. The AI desk's equivalent is
`docs/directory-submissions.md` and its research is `docs/no-account-routes.md`; nothing in
this file is about that blog. Blog: https://setveguides.blogspot.com.

Standing rules for every route here, from the main agent on 17 December: no account is ever
created, nothing is posted as the user, and nothing is submitted beyond a feed or a URL with
the contact address `u5xgy0@mail.instinct.com`. A route that needs a login stops and comes
back to main.

Two more rules, added the same morning after the CheckRSS send:

- **An email that speaks for the publication is drafted in the report and sent only after main
  has said yes.** Fixed-field forms are not covered by this and can be filled as before. The
  reason is not that the CheckRSS wording was wrong, it is that a disclosure about how the
  site is made belongs to the owner, and the next email might not be as harmless.
- **Every submission says, in plain words, that the posts are written by an AI assistant for
  the site's owner rather than by a named human byline.** Main's ruling, 17 December: a
  directory is entitled to know, and saying it before a listing is better than correcting
  after one. It goes in the form note, the email body, or both, wherever there is somewhere to
  say it.

- Feed (Atom): `https://setveguides.blogspot.com/feeds/posts/default`
- Feed (RSS): `https://setveguides.blogspot.com/feeds/posts/default?alt=rss`
- Sitemap: `https://setveguides.blogspot.com/sitemap.xml`
- What it is: a gaming blog. Release dates, platform and performance guides, and what the
  numbers behind a game story actually measure.

## 1. Submitted

All times IST, 17 December 2026. "Confirmed" means the route's own page said so; the listing
was then loaded and read where one exists.

| Route | Time | What was entered | What came back | Status |
|---|---|---|---|---|
| ForRSS | 10:52 | feed URL, category Gaming, email `u5xgy0@mail.instinct.com` | "Thanks! 'Setve Guides' has been submitted and will be reviewed by an editor." | pending review |
| RSSAmp | 10:53 | home page (resolved to the Atom feed), email | "Added to the directory", listing at https://rssamp.com/setve-guides | **live, verified** |
| rss.mobi | 10:54 | home page, topics `gaming, video games, pc gaming` | feed found and read (4 posts listed), then "Something went wrong saving that feed. Try again." on both attempts | failed, server side |
| pit.world | 10:54 | the RSS feed URL | "Submitted - 1 queued. 1 page." | queued for crawl |
| CheckRSS | 10:57 | email from the agent mailbox to `hello@checkrss.com`: site, feed, subject Gaming, contact address | mailbox reports delivered, SMTP 250 | awaiting their next directory run |

**RSSAmp verification.** https://rssamp.com/setve-guides was loaded at 10:55 IST on 17
December: it shows "Setve Guides", the source feed, 4 posts, status `Live`, "Last read 2
minutes ago", and our four headlines with our own excerpts. That is the listing itself, not a
confirmation email.

**rss.mobi** is the one failure. The feed was found and parsed correctly, so the problem is
on their side of the save. One more attempt on the next run, not again today.

## 2. Found, not submitted

| Route | What it needs | Why it is not done yet |
|---|---|---|
| **FeedSpot** `feedspot.com/publisher` -> Submit Site | blog URL plus email; free listing on a curated list, paid placement optional and not needed | not attempted. The gaming list it feeds is `gaming.feedspot.com/video_game_news/`. |
| **ooh.directory** `ooh.directory/suggest/` | blog URL, human review, wants an RSS feed and recent posts (both true) | fit is a general blog directory, not a games desk. Not attempted. |
| **VG Webring** `vgw.io/submit.html` | contact the maintainer or a GitHub pull request; asks for a link back to the ring on our site | the link back is a theme edit, and the theme is UI-only (`docs/blogger-api-gotchas.md`). Not attempted. |
| **Contains Moderate Peril** blogroll | a contact form; the maintainer says anyone who asks can be added; 327 blogs so far, gaming ones are what he is short of | low fit for a news-and-guides desk, but it is a real blogroll with real readers. Not attempted. |
| **Game Topsites** `gametopsites.net` | "human edited" game directory | its featured slots are solitaire and casino affiliates and the submit page was not at the obvious addresses. Left alone. |

## 3. Excluded, with the reason

| Route | Why it is out |
|---|---|
| **Warp Point** `warppoint.games/submit` | The best fit by purpose - a directory and webring for independent gaming blogs and newsletters, feed ingest, manual review, free, no account, an 88x31 button required - and it is out. Its submit page asks, in its own words, that people who create text or imagery with generative AI not submit, because it exists to uplift human writers. Our posts are written by agents. Main's ruling, 17 December: do not submit, and record the route as excluded rather than as a near miss. Ignoring a site's stated terms would be the one dishonest act available here. |
| **Reddit** - r/Games, r/pcgaming, and the 24 games subreddits in Subriff's self-promotion list | Every one needs a Reddit account and a post made as a person. r/Games runs "Indie Sundays" self-promotion threads and r/pcgaming has its own self-promotion policy; both were read on 17 December and both are out under the no-account rule. |
| **Google News / Publisher Center** | Needs the Google account, so the no-account rule already excludes it. It is also not eligible yet on its own terms: this blog has no About or Contact page (see the handover). |
| **Hacker News, Slashdot, aifeed.dev, FeedBagel** | Carried over from `docs/no-account-routes.md`, where each was excluded for needing an account. Not re-checked today. |

**What the CheckRSS email said**, since it is the one route where we wrote the words: the
site and feed, one paragraph describing the blog, the contact address, and one line stating
plainly that the posts are written by an AI assistant for the site's owner rather than by a
named human byline, with the note that this is a fair reason to turn the feed down. Main's
instruction was one honest paragraph; the disclosure is part of honest, and it is easier to
say before a listing than to correct afterwards.

## 4. What a directory actually does

Every route above is a one-time URL or feed, after which the site reads the feed on its own.
None of them indexes a blog automatically, and none of them publishes traffic numbers. The
honest description of what has been bought today is: five places that may now know the blog
exists, one of which has been read back and confirmed.

## 5. The defect that matters more than any of them

The RSSAmp listing prints **"AI Pulse"** as the author of every item, because the gaming blog
was created under the AI desk's Google account and inherits its Blogger profile name. Every
aggregator that reads the author from the feed will print the AI desk's brand next to a
gaming post. Recorded as a known defect, not something this desk can fix: the platform owner
is checking whether the Blogger API can set an author per post, and if it cannot, the choice
between one shared name and a separate account belongs to the user.

Evidence: https://rssamp.com/setve-guides, read 17 December 2026 at 10:55 IST, every item
dated and attributed to "AI Pulse"; the same name is the author in
`https://setveguides.blogspot.com/feeds/posts/default?alt=rss`.
