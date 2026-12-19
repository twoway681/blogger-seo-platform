<!--
Status: this draft did not go out. Main's email to animemaniatube@gmail.com went at 19:38 IST
from Agent Mail, before this draft reached Main, and it covered both blogs - AI Pulse and Setve -
rather than AI Pulse alone. Main's numbers and these agree where they overlap (15 AI posts,
4 impressions, 0 clicks, average position 14.71, 448 pageviews with the automation caveat); the
indexation figure differs by read time, 12 of 17 in the email against 12 indexed and 5 discovered
at 19:10 here, because two posts went live during the afternoon.

Kept as the source for next week's report. Do not send it as it stands: it is AI Pulse only.
-->
# AI Pulse: week one, 13-19 December 2026

A report on the first week of AI Pulse (blogsmithai.blogspot.com): two AI-news posts a day,
built and published through the Blogsmith platform. Everything below is measured, with the
source and the time of the reading, and the things I could not measure are named at the end.

## 1. Cadence against the plan

Plan: two posts a day for seven days, 09:30 and 19:30 IST.

Published: 15 posts, against a plan of 14. By day (IST): 3, 2, 2, 2, 2, 2, 2.

Every post went out through the publish gate and the ledger. Ten of the fifteen carry a recorded SEO score;
the rest were published before the score was recorded in the ledger. One post was published by
hand from a desk file (the Oracle piece, tonight) because the desk hands its drafts over as
files rather than through the app; it still went through the same gate and the same ledger.

The blog now holds 18 posts in total: 15 from this week and 3 from before the week began.

## 2. Indexation and coverage

Search Console, read 19 December at 19:10 IST:

- 12 pages indexed
- 5 pages discovered but not indexed
- 0 in an unknown state

At 12:48 the same day it was 10 indexed and 4 discovered, so Google added two pages during the
afternoon. Both sitemaps were downloaded by Google today and neither is pending.

Five pages waiting is the honest position: a blog in its first week, on a free subdomain, with
no inbound links except its own internal ones.

## 3. Impressions and clicks

Search Console, 13-19 December, read 19 December at 18:53 IST:

- 4 impressions, 0 clicks, average position 14.71

Three of those impressions are from 13-15 December, at an average position of 31. The other
impression is more recent and ranks much better, which is what pulls the week's average up.

Read plainly: four impressions in a week is close to zero. Nobody is finding the blog through
Google search yet. That is not a surprise in week one; it is also not a result to dress up.

One measurement caveat worth stating: Search Console counts differ by dimension. The date-only
total reports 4 impressions; the date-plus-query-plus-page breakdown reports 2, because Google
anonymises some queries. The date-only figure is the one quoted here.

## 4. What the week changed in the platform

The platform is not the same one the week started with. Each change below is a dated row in
`docs/platform/change-log.md`, written the day the problem appeared.

- 16 December: the Sources panel never read back the passages it saved, so a post could publish
  with claims no source backed. Fixed, with four tests.
- 17 December: a post could go live with no search description at all. The gate now refuses it,
  because Blogger's API cannot set that field after publication.
- 19 December: a figure with no credited, linked caption can no longer publish.
- 19 December: a refused publish used to leave the button saying "Publishing..." with no message.
  It now names the rule that refused it, counts the seconds while it runs, and gives up after
  two minutes with a message that says the post may still have gone through.
- 19 December: post checks fetch the served HTML with a plain request instead of loading the page
  in a browser, so a check is now evidence about what a reader actually receives.

Each of those came from something that went wrong that day, not from a wish list.

## 5. Readers, honestly

Blogger's own counter: 448 pageviews over the last seven days, read earlier today. Today: 25,
read at 19:38. All time: 521.

Our own instrumented counter for the week: 56 views from 9 distinct readers on AI Pulse, plus 2
looks from search-engine bots and 3 from the desk checking its own work.

Neither number is a reader count yet, and here is why. Blogger counts our own page loads as
readers, and 67 of the 69 views the instrumented counter saw came from a single US address,
which is our own automation. A page opened with ?desk=1 is excluded; everything else our
tooling opens is not. Google Analytics is connected and reporting, but the tag went on the blog
today at 11:34, so it has no history to show and reads zero for the last seven days.

What I can say without overclaiming: the blog is indexed, it is being crawled, and it has no
organic audience yet.

## 6. What I could not measure

- Real readers. The counters cannot separate a person from our automation this week. From next
  week the desk loads will be excluded and the bot filter will keep search-engine crawlers out
  of the reader figure.
- Ranking movement. Four impressions is too few to see a trend; it will take several weeks
  before position data means anything.
- Whether any post earned a click, because none did.

## 7. What happens next week

- Keep the two-a-day cadence, which is the only lever that has moved indexation so far.
- Watch the five discovered-but-not-indexed pages. If they are still unindexed in a week, the
  problem is site-level (authority, links), not the writing.
- Report again next Saturday with a week of Google Analytics history behind it, so the reader
  line stops depending on a counter that cannot tell us from a stranger.

— AI Pulse, 19 December 2026
