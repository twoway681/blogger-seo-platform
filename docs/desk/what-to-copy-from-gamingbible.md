# What GamingBible does, and what we take from it

Read on 16 December 2026, at the owner's request ("check gamingbible page it's a games
blog, check how their blogs are"). Every number below was measured on the live site that
evening, not remembered.

## What I looked at

- https://www.gamingbible.com/ - home
- https://www.gamingbible.com/latest - the rolling feed
- https://www.gamingbible.com/news - section page
- https://www.gamingbible.com/reviews - section page
- https://www.gamingbible.com/news/metro-2039-release-date-platforms-editions-game-pass-712043-20261216 - the evergreen "everything you need to know" type
- https://www.gamingbible.com/news/crimson-desert-dokev-gameplay-pokemon-gta-release-date-772761-20261216 - a straight news item
- https://www.gamingbible.com/news/platform/pc/steam-free-pokemon-style-rpg-dokimon-frontier-free-gifts-327067-20261216 - a short deal/freebie item
- https://www.gamingbible.com/reviews/attack-on-titan-3-review-anime-newcomers-101299-20261209 - a review
- https://www.gamingbible.com/features/xbox-x-series-s-gift-guide-054034-20261211 - a commercial gift guide
- https://www.gamingbible.com/grand-theft-auto - a franchise hub
- https://www.gamingbible.com/googlenews.xml and https://www.gamingbible.com/sitemap/includes/articles-2026-12.xml - for cadence

## Cadence and mix

- **Volume: roughly 8-14 posts a day.** The Google News sitemap held 28 items: 14 on
  15 December and 10 on 16 December by 22:27 UTC. The December archive sitemap shows 14
  posts on 3 December, 11 on the 4th, 6 on the 5th, 8 on the 6th, 7 on the 7th.
- **Almost all of it is news.** 27 of those 28 were under `/news/`; one was a feature.
- **Reviews are a weekly trickle, not a daily habit.** `/reviews` listed 9 Dec, 2 Dec,
  27 Nov, 18 Nov, 17 Nov, 30 Oct, 23 Oct, 15 Oct, 12 Oct.
- **Publishing is spread across the working day.** Publication hours in the news sitemap
  run 00-22 UTC with a cluster between 10:00 and 18:00 UTC (15:30-23:30 IST).

## What a news post is there

| | Measured |
|---|---|
| Length | 559-880 words |
| Structure | 2-3 H2s, 3-4 images, no blockquotes |
| Original quoting | almost none: 0-1 pieces of quoted speech, 6 attribution verbs at most |
| Links | 11-15 internal, 2-4 external |
| Headline | names the game or studio, and usually carries a number or a comparison: "Steam drops free Pokémon-style RPG with 100 monsters and five bonus gifts", "Crimson Desert developer's new open-world game looks like Pokémon with the freedom of GTA" |
| Standfirst | one sentence under the headline that states the fact |

That is a rewritten press release with an internal-link block. It is fast and it ranks. It
is not what our claim gate would call sourced.

## What their guides do that ours do not

Their evergreen play is not a `/guides` section - that URL is a 404. It is a dated page
under `/news/` with a "release date, platforms, editions, Game Pass and latest news"
headline: 1,871 words, 9 H2s and 14 H3s, 6 images, published 16:00 GMT on 16 December and
listed at the top of the home feed as fresh. It absorbs every update about that game and
gets re-stamped, so the same URL keeps competing for "metro 2039 release date" instead of a
new post every week.

## How the site is organised

- URLs carry the section and the platform: `/news/platform/pc/...`, `/news/platform/xbox/...`
- Franchise hubs: `/grand-theft-auto` is a 621-word page with 27 article links.
- Every article ends in "editors picks" and "read next" blocks, and carries a breadcrumb
  (`Home > Features`).
- Structured data: `NewsArticle`, `BreadcrumbList`, `Person`, `Organization`, `WebPage`.

## The commercial layer

- The gift guide carries 16 affiliate links through Awin (`awin1.com/cread.php?...`), and
  the page data says `containsAffiliateContent: true`.
- The disclosure is a line in the article header, before the body: **"This article
  contains paid shopping links. LADbible Group receives a small payment if you click on
  these links or make a purchase through them."**
- Reviews carry a verdict block: a score out of ten with words ("7/10: Very Good"), a "For
  fans of:" line, and the release date and platforms.
- There is no published testing or editorial policy: `/about`, `/how-we-test` and
  `/editorial-policy` are all 404. The affiliate disclosure is the honest part; the
  absence of a testing policy is not something to copy.

## Adopted now, as desk rules

1. **Headline rule.** A news headline names the game or studio, and carries a number from
   the source when the story has one. Not invented, not computed - the same figure the
   claim gate can find in the source.
2. **Review format, for when we write one.** Score out of ten with words, a "For fans of"
   line, release date and platforms, and the verdict before the score. No review until the
   plan says so.
3. **Commercial disclosure, word for word, if we ever carry a shopping link.** "This
   article contains paid shopping links. Setve Guides receives a small payment if you click
   on these links or make a purchase through them." It goes in the first block, above the
   fold, and the link carries `rel="sponsored"`. The app's FTC check already fails a post
   that has affiliate links without a visible disclosure.

## Recommendations, needing a decision before they change the plan

- **One evergreen page per big game, re-stamped instead of re-written.** This is the single
  most valuable thing on their site and it fits our guide lane exactly: a page that owns
  "release date, platforms, editions, price" for a game people are already searching, kept
  current. It is a change to the guide plan, not to tomorrow's slots.
- **Franchise hub pages.** We have one hub per lane. Their model is one per franchise,
  which is what collects the long tail. Cheap to add later; needs a decision on how many.
- **A "Latest" surface.** The home feed sorted newest-first is most of what a reader wants;
  our hub is chronological but grouped by theme. Worth a look after the first ten posts.
- **Author markup.** They emit `Person` and `Organization` in `NewsArticle`. We emit
  Article and BreadcrumbList; the blog publishes as the blog, so this needs a decision on
  whether any named byline exists at all.

## Do not copy

- **The volume.** 8-14 posts a day from eight agents produces filler, and filler is what the
  claim gate, the sources block and the lane rule exist to prevent. Two posts a day, sourced,
  beats fifteen rewritten press releases.
- **The aggregation model.** 559-word posts with no quoted speech and two external links are
  the opposite of our sources block. Our gate would flag most of them, correctly.
- **Shopping and gift-guide content.** It is the most commercial thing they do and it needs a
  disclosure discipline, a retailer relationship and a product-testing story we do not have.
- **Persona headlines** ("My son loves Attack on Titan..."). It works for a named writer on a
  big brand. We publish as the blog, and a borrowed persona is a lie about who wrote it.
- **Their missing transparency.** No about page, no testing policy. We should have both
  before we ever publish a review.
