# Routes that need no account: where a post can go without posting as anyone

`share-kit.md` answers "where does an AI link travel". This answers a narrower
question: which of those routes can put one of our posts in front of readers
**without creating an account and without posting as the user**.

Three kinds of route are covered: feed aggregators that take an RSS/Atom URL,
forms that need only a URL, and directories that index a blog. Every page below
was read on **2026-12-15** unless it says otherwise. Nothing here has been
submitted. No account was created.

- Feed: `https://blogsmithai.blogspot.com/feeds/posts/default?alt=rss`
- What the feed already satisfies (measured 2026-12-15): HTTPS, English, 10 dated
  items, newest 15 Dec 2026 14:37 UTC, every item links to
  `blogsmithai.blogspot.com`, `robots.txt` allows everything except `/search` and
  `/share-widget`, sitemap present, no TDM reservation. That is Truncated's whole
  checklist and comfortably inside everyone else's.

---

## 1. The ranked shortlist

Ranked by reader value per unit of effort, not by how easy the form is. "Public"
means the submission creates a listing anyone can see, attributed to AI Pulse.

| # | Route | What it needs | Cost | What it does with the link | Public | Approval |
|---|---|---|---|---|---|---|
| 1 | **Truncated AI** | The RSS feed, once | Free | Every new item is picked up and linked to the original article | Yes, AI Pulse becomes a listed publisher | Yes |
| 2 | **Techmeme tip** | One story URL + a work email | Free | Human editors decide; if posted, one of the most-read tech pages links the story | No, a private tip | Yes |
| 3 | **Digest AI** | An email suggesting the feed as a source | Free | Rewrites the story and reproduces the lead article's full text with attribution and a prominent link | Yes, source list | Yes |
| 4 | **AI Hot** (SeekTool) | The feed | Free | Ingested into a builder-focused AI news desk, source-linked | Yes | Yes |
| 5 | **16 × AI** | The direct feed URL | Free | Monitored as a source; the newsletter runs every two days | Yes, monitored-source list | Yes |
| 6 | **AiByts** | The feed | Free | Approved feeds' stories appear in its AI News | Yes | Yes |
| 7 | **Planet AI** | The feed, in the "Submit Your RSS Feed" block on the homepage | Free | Added to an AI RSS aggregator that links out | Yes | Yes |
| 8 | **Phynetic AI Weekly** | One post URL | Free | Enters Monday's candidate inbox, scored like the rest, no reply | No, an inbox | Yes |
| 9 | **AI DevList** | One article URL + a line on why | Free | Editor decides whether it is listed for AI engineers | Yes | Yes |
| 10 | **Chain of News** | The feed or blog link | Free | Reviewed, then aggregated under AI / web dev / DevOps | Yes | Yes |
| 11 | **FeedSpot** | Blog URL + email in the Submit Site form | Free (paid placement optional) | Added to a curated list page that sends traffic out | Yes | Yes |
| 12 | **ooh.directory** | Blog URL in the suggest form | Free | Human-curated blog directory; a person may browse and subscribe | Yes | Yes |
| 13 | **rss.mobi**, **RSSAmp**, **pit.world** | Feed or site URL | Free | An index page and a crawl, not readers | Yes | Yes |
| 14 | **Ping-O-Matic** | Blog name, home page, feed | Free | Pings what is left of the ping services | No | Yes |

---

## 2. The exact step for each

### 1. Truncated AI — the only route that then runs on its own
`https://truncated.ai/publishers`

1. Open the page in a browser. The form needs JavaScript for its bot check; the
   page itself says that without JavaScript you should email the feed to
   `support@truncated.ai` instead.
2. Paste the feed URL and submit. The feed is checked immediately; editors review
   every feed that passes before it is added.
3. Nothing else. Every future post is picked up.

Their four checks, and where we stand: HTTPS feed (yes), English (yes), at least
3 dated items with the newest inside 14 days (10 items, newest today), at least
half the items linking to our own site (all of them), robots.txt and TDM allowing
the feed and the articles (yes; Blogger sets no TDM reservation).

Not verified: the form's fields (contact email?) and whether a `blogspot.com`
subdomain passes editorial review. The published criteria do not exclude one.

### 2. Techmeme tip — a lottery ticket, not a channel
`https://www.techmeme.com/tip`

Story URL, work email, optional note. Tipping your own story is explicitly
allowed; every tip is vetted by human editors; if it is posted they email the
address given. Worth exactly one attempt, on a story that is genuinely the day's
biggest, and not for the routine posts.

### 3. Digest AI — a source suggestion by email
`hello@digestai.news` (their contact page says one address for everything)

Write: the feed URL, that it is an English AI news and analysis blog, and one
sentence on the angle (mechanism over press release). Two caveats worth stating
in the same email: their story pages reproduce the lead article's full text with
attribution and a prominent link, and they honour digest-only treatment on
request. If we do not want a full-text copy on someone else's domain, ask for
digest-only in the first message.

### 4. AI Hot / SeekTool
Form: `https://seektool.ai/ai-news/submit-source` ("Recommend an AI blog, outlet,
RSS feed or X account. Once approved, it will be ingested into AI Hot.")
Email alternative described on `https://aihot.tech/source-submit/` (category, why,
feed). Their topic list is builder-focused: tools, models, agents, AI coding, AI
infra, security, research with shipped code. General tech news without an AI
angle is rejected.

### 5. 16 × AI
`https://www.aiaiaiaiaiaiaiaiaiaiaiaiaiaiaiai.com/submit`

Paste the direct RSS/Atom URL (the page says explicitly: not the homepage), add
why it fits and an email. Reviewed weekly. The bar is stated: high signal-to-noise,
covers a gap in their sources, consistently original. Sponsored content, PR wires
and aggregators are skipped.

### 6. AiByts
`https://www.aibyts.com/submit`

Choose "AI News Feed", paste the feed, one or two sentences, email for follow-up.
Every submission is reviewed; approved feeds' stories appear in AI News.

### 7. Planet AI
`https://planet-ai.net/` — the "Submit Your RSS Feed" block at the bottom of the
homepage. Reviewed for quality and relevance.

Not verified: whether the block is a form or a mail link, and whether it asks for
an account. It has to be opened in a browser to see.

### 8. Phynetic AI Weekly
`https://news.phynetic.ai/submit`

A URL is enough; optional note if the headline will not explain itself. No account.
It goes into Monday's inbox and is scored like every other candidate. They do not
reply. Lowest-friction route found, and the lowest expected return.

### 9. AI DevList
`https://aidevlist.io/submit`

One article URL plus a line on why an AI engineer would want it. Every submission
is read by an editor.

Not verified: whether it asks for an account after the first field.

### 10. Chain of News
`https://chainofnews.com/submit-feed`

Paste the blog or feed link; they review and cover AI, web development and DevOps.

### 11. FeedSpot
`https://www.feedspot.com/publisher` → "Submit Site" in the left sidebar (or the
"Submit your Blog" button on any list page)

Blog URL plus email; their team reviews it, adds it to a list, and emails which
list it landed on. Free listing; paid placements exist and are not needed. Their
own numbers: 750k blogs listed, 120M+ visitors to the lists, 30M+ clicks sent to
creator sites. Treat those as marketing, but the lists do get search traffic.

### 12. ooh.directory
`https://ooh.directory/suggest/`

The blog URL, plus anything useful. No account. A human reviews it, and the page
warns it takes a while. The FAQ wants an RSS/Atom feed and a blog that has posted
recently, both of which we have. The risk is fit: it is a general blog directory,
not an AI news desk.

### 13. Feed directories: rss.mobi, RSSAmp, pit.world
- `https://rss.mobi/submit/` — paste the feed; published immediately with its own
  page, subscribe box and latest posts, checked every 15 minutes while read. Keep
  the one-time edit link; it cannot be recovered. Free, no account.
- `https://rssamp.com/submit` — paste the homepage or the feed; no account, no
  fee, one review step, offers a badge. Also has a JSON endpoint for agents.
- `https://pit.world/submit` — paste the site or the feed; its own crawler builds
  its own index and the feed is also listed on "RSS Amplifier". Free, no account,
  obeys robots.txt.

These are index and link routes, not reader routes. Worth one pass for discovery
and nothing more.

### 14. Ping-O-Matic
`https://pingomatic.com/` — blog name, home page, feed. Only `blo.gs` and
FeedBurner are left downstream, and FeedBurner is closed to new feeds. Near zero.
Blogger already pings on publish, so this adds nothing.

---

## 3. Excluded, with the reason

| Route | Why it is out |
|---|---|
| **aifeed.dev** | Account required (Google or email + password + username). Free submission is nofollow; $5 buys instant publish, a dofollow link and a 7-day featured slot. Both are out under the no-account rule, and the $5 is money. |
| **FeedBagel** | "Free account, takes a second." Account required. |
| **Hacker News** | Account required, and its self-promotion rule is about how often you submit your own work. The biggest no-audience route there is, but it cannot be done for the user without one. |
| **Slashdot** | "You must be logged in to submit stories." |
| **Kagi Small Web** | Personal blogs only, no multi-author blogs, no LLM-generated content, and a self-submission PR must also add two other sites. Not a fit for a news blog, and the PR is public in the user's name. |
| **Wiby** | Simple HTML, non-commercial pages only. Our theme is not that. |
| **Google News** | Publisher Center needs the Google account, which the no-account rule already excludes. On eligibility: About, Contact and All posts pages exist and are linked from the footer, and the post page carries an author block for the blog's Blogger profile ("AI Pulse"), not a named person's byline. |
| **Google Discover** | There is nothing to submit. It needs indexed pages and a large image; the 15 Dec post does now carry a 1280px image, so that blocker looks gone, but there is still no route. |
| **Marginalia** | Submission is a pull request to `github.com/MarginaliaSearch/submit-site-to-marginalia-search` (`sites.txt`). The GitHub account already exists, but a PR is public in the user's name, and the index is small and non-commercial. |
| **Alltop** | Relaunched as an AI-curated topic page. No submission form found. |

## 4. Do any directories index a blog automatically?

No. The only automatic indexing is search: the sitemap is submitted, Search
Console is verified, and Blogger pings on publish. Every directory and aggregator
found here needs the URL or the feed once, then keeps reading it. That is the
honest answer to "index it automatically": one nudge, then it is automatic.

---

## 5. What can be done without asking, and what cannot

**Can be done now, no external effect:**
- The feed conformance check above, and re-running it before each submission.
- A submission packet: feed URL, blog name, one-line description, the two or three
  post URLs worth tipping, and the exact wording for the Digest AI and Techmeme
  notes.
- Opening the three forms whose fields could not be read (Truncated, Planet AI,
  AI DevList) in a browser without submitting, to write down what they ask for.

**Needs the user's approval first:**
- Every submission in section 2. Each one creates a public listing in AI Pulse's
  name; the Digest AI, Techmeme and AI Hot email routes also send mail from the
  user's address.
- The contact email itself. The forms ask for one. `repallervishnu@gmail.com` is
  the Blogger account and reads like it may belong to someone else, so which
  address goes on a public submission is the user's call, not ours.
- Any paid tier anywhere (aifeed's $5, FeedSpot's paid placements).
- Anything that needs an account, which the standing rule already excludes.

## 6. What was not verified

- **Whether any of these have real readers.** None publish traffic numbers.
  Digest AI shows 86 curated sources, mostly labs and big tech press. Truncated's
  front page carries items from named outlets. The rest could be near-empty and
  there is no way to tell from outside.
- **Planet AI's and AI DevList's form fields** (account? email?).
- **Truncated's form fields** (JavaScript only).
- **Whether AI Hot and SeekTool are the same operator.** The submit page is titled
  "AI Hot" and its footer says "© 2026 SeekTool.ai".
- **Whether ooh.directory would take a news blog**, and how long the queue is now.
- **Whether Truncated's editors take a `blogspot.com` subdomain.** The criteria do
  not exclude it; no submission was made to test it.

## Sources read (2026-12-15)

`truncated.ai/publishers` · `truncated.ai` · `aifeed.dev/about` · `aihot.tech/` ·
`aihot.tech/source-submit/` · `seektool.ai/ai-news/submit-source` ·
`aiaiaiaiaiaiaiaiaiaiaiaiaiaiaiai.com/submit` · `aibyts.com/submit` ·
`chainofnews.com/submit-feed` · `planet-ai.net` · `digestai.news/about` ·
`digestai.news/contact` · `digestai.news/sources` · `news.phynetic.ai/submit` ·
`aidevlist.io/submit` · `feedspot.com/publisher` ·
`publisher.docs.feedspot.com/article/221-how-to-submit-a-site` ·
`ooh.directory/suggest/` · `ooh.directory/about/faq/` · `rss.mobi/submit/` ·
`rssamp.com/submit` · `pit.world/submit` · `feedbagel.com/submit` ·
`pingomatic.com` · `wiby.me/submit/` · `www.techmeme.com/tip` ·
`theagenticweekly.com/submit` · `slashdot.org/submission` ·
`github.com/kagisearch/smallweb` · `marginalia.nu/marginalia-search/for-webmasters/`
