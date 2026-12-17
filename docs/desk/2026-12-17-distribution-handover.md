# Distribution handover, 17 December 2026

For whoever takes the distribution lane next. Everything here was read or done on
17 December between 08:20 and 09:20 IST unless it says otherwise.

## The morning numbers (per-URL URL inspection, not the Pages report)

12 posts live on `blogsmithai.blogspot.com`, 4 static pages.

| | Count | Which |
|---|---|---|
| Posts indexed | 7 | california-orders, two-ai-moves, gpt-63-astra, a-701-vulnerability, nipah, openais-four-rung, deepseek-trains-on-huawei |
| Posts not indexed | 5 | gemini-decision-2, britains-ai-plan, the-cheapest-model (all "Discovered - currently not indexed"); openais-skydive, claude-agents-now ("URL is unknown to Google") |
| Pages indexed | 0 of 4 | ai-hub, about, contact, all-posts are all discovered-but-not-indexed; about is unknown to Google |

Sitemaps, read from the Sitemaps report on 17 December: `/sitemap.xml` Success,
submitted 17 Dec, last read 17 Dec, 12 discovered pages. `/sitemap-pages.xml` Success,
submitted 16 Dec, last read 16 Dec, 5 discovered pages. So the sitemaps are healthy and
this is crawl priority on a five-day-old subdomain, not a discovery fault.

**Do not report the Pages report's numbers.** On 17 December it said "Last update
14/12/2026", 6 indexed and 11 not indexed, with reasons that disagree with per-URL
inspection for the same URLs. Main has confirmed per-URL inspection is the truth even
when it is worse news.

## Requests filed on 17 December

Confirmed by Search Console's own "Indexing requested" dialog: gemini-decision-2,
openais-skydive, ai-hub.

Attempted twice with no confirmation ever appearing: britains-ai-plan,
the-cheapest-model. Google states that repeat requests do not change queue position, so
they were left. **Tomorrow's request budget goes to about, contact and ai-hub first,
before any post** (main's instruction, 17 December): those three pages are what make the
blog read as a publication, and a reader who lands on a post and clicks About currently
reaches an unindexed page.

## robots.txt: already fixed, and the audit lies about it

`crawl-surface.md` fix 1 has landed. Over plain HTTP, `robots.txt` carries
`Allow: /search?updated-max=`, `Disallow: /search`, `Disallow: /share-widget` and both
`Sitemap:` lines. Do not "fix" it again.

`scripts/crawl-audit.js` reported `robots-present` as an ERROR on 17 December with
"robots.txt is empty, so nothing is declared" and `GET /robots.txt returned no content`.
That is a false failure: the same URL returns 251 bytes to curl with a Googlebot UA and
with no UA at all. The empty read also made `pagination-crawlable` pass for the wrong
reason, since no rules parsed as nothing blocked. Main has passed this to the platform
owner to fix rather than annotate. Until it is fixed, treat an empty robots fetch in that
audit as unverified, the same way the script already treats a `google.com/sorry` bot check.

Rest of the audit on 17 December: 24 checks ok, 2 warnings, and the warnings are the
sitemap status passes that could not reach 8 of 12 and 2 of 4 URLs because Blogger served
its bot-check page. Those are the known flakiness, not defects.

## Directories

`docs/directory-submissions.md` is current as of today. Planet AI was retried once
(09:15) and behaves exactly as on 16 December: form filled, Submit Feed clicked, no
confirmation, fields still populated. Recorded as unconfirmed, second attempt, not
retried again the same day. 16x AI was not retried today because the browser lease had to
be released first; it is the first route to retry next run.

Contact address for every route is `u5xgy0@mail.instinct.com`, per main. Feed is
`https://blogsmithai.blogspot.com/feeds/posts/default?alt=rss`. No accounts, no posting
as the user, nothing beyond a feed or URL.

## What the feed does and does not prove

The RSS feed is healthy and current: 12 items, newest the 16 December DeepSeek post,
`openSearch:totalResults` 12, `itemsPerPage` 25, every item linking to our own host. So
any aggregator already reading the feed sees all 12 posts including yesterday's two. The
distribution problem is not the feed.

## Open

- 16x AI retry.
- The three pages in tomorrow's request budget.
- If the audit's robots fetch is fixed, re-run it and confirm `robots-allows-pagination`
  and both `robots-sitemap-*` findings pass on the merits.
