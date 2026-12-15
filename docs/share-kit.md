# Share kit: where an AI-news post can honestly go, and the text to take there

Eight posts and no readers is a distribution problem, not an SEO problem. This
document is the research behind the fix and the spec for the generator that ships
with it. The generator produces, per post:

1. three title variants, each shaped for a different surface,
2. a two-sentence summary,
3. the canonical link,
4. the two or three communities that fit that post, with the rules each one
   enforces and the date those rules were read.

Routes that need no account and no posting as anyone - feed aggregators, URL-only
forms, directories - are ranked separately in
[`no-account-routes.md`](no-account-routes.md), with the exact step for each.

It posts nothing, creates no accounts and stores no credentials. Every route in a
kit is a page a person opens and a form a person submits.

- Code: `server/distribution/communities.js` (routes + matcher), `server/distribution/sharekit.js` (generator)
- API: `GET /api/posts/:id/share-kit`
- UI: editor → More → **Share kit**
- CLI: `node scripts/share-kit.js --feed https://blogsmithai.blogspot.com`

---

## 1. What actually drives traffic to an AI-news link in December 2026

Checked on 2026-12-14 against each community's own rules endpoint or the network's
own documentation. Verdicts are for one specific case: a `blogspot.com` subdomain
with no audience, no mailing list and no social following.

### Reddit

Reddit is where a small AI blog can still get a real spike, but almost every large
sub either caps self-promotion at one post in ten or bans it outright. The two
that fit a news link by rule are both reachable from a new account.

| Sub | Rules that decide it | Verdict |
|---|---|---|
| r/ArtificialInteligence | News and link posts **must** carry a 2-3 sentence summary in the body plus why it matters; link-only posts are removed. Flair required, titles lead with who/what/why under ~120 chars. | **Best fit.** The rules ask for exactly what the kit produces. |
| r/AINews | Newsworthy only; self-promotion allowed if clearly labelled; correct flair. | **Best fit** for a straight news item, weak for analysis. |
| r/artificial | Self-promotion capped at ~1 in 10 posts/comments; a promotional first post is treated as 100% self-promo; low-quality blog links removed. | Needs account history first. |
| r/OpenAI | OpenAI-specific; 1-in-10 rule; self-promotional direct link posts to projects not allowed. | Needs history; only for OpenAI stories. |
| r/LocalLLaMA | LLM focus; 1-in-10 guideline; affiliation must be disclosed; no LLM-generated copy. | Needs history; good for pricing/context-window analysis. |
| r/IndiaTech | Must be technology **and** India; sources required. | Only for a real India angle. |
| r/MachineLearning | SEO campaigns aimed at the sub are a permanent ban. | Do not post. |
| r/technology | "Do not submit anything you have personally written." | Banned outright. |
| r/technews | "No Blogs" - legitimate, well-known news sources only. | A blogspot post is excluded by name. |
| r/singularity | Self-promotion and advertising not tolerated. | Do not post. |
| r/ChatGPT | Promotion goes in the weekly megathread. | Not a distribution channel. |
| r/Blogging | No self-promotion, no external links at all. | Learning only. |

Sources: each sub's `about/rules.json`, read 2026-12-14 (URLs are kept on every
route in `communities.js`).

### Hacker News

No account gate and no minimum karma, and a front page is tens of thousands of
readers, which makes it the largest no-audience traffic source available. It is
also the least predictable. The rules that matter:

- submit the **original source** - if the post is reporting on another outlet,
  submit that outlet instead;
- posting your own work **part of the time** is fine, using HN mainly for
  promotion is not;
- original title, no site name, no uppercase, no "how great this is";
- never ask for upvotes, never delete and repost.

Verdict: one attempt per post, original title, no pitch. The kit's `signal` title
is built to that shape.

### Aggregators

| Route | What it takes | Verdict |
|---|---|---|
| **Truncated AI** (`truncated.ai/publishers`) | Submit the blog's RSS/Atom feed: English, HTTPS, ≥3 dated items, newest within 14 days, half linking to your own site, robots.txt/TDM allow. | **Best structural fit.** One submission, then every future post is picked up automatically. Not tested with a live submission. |
| **aifeed.dev** | Free submission, reviewed before publishing, nofollow link. $5 buys instant publish, a dofollow link and a 7-day featured slot, always labelled. | **Best fit** for a small site submitting its own AI links. The paid tier buys a backlink, not readers. |
| **Techmeme** (`techmeme.com/tip`) | Tip form; tipping your own story is explicitly allowed; human editors; work email required. | Worth one tip on a genuinely big story. Not a routine channel. |
| **Lobsters** | Invitation-only; narrowly computing; company news and industry gossip off-topic. | No route in, and mostly off-topic. |
| **Google News** | Transparency policy: clear dates and bylines, author/publication/publisher information, contact information. | A blog with no bylines and no contact page does not qualify. Fix the site first. |
| **Google Discover** | No submission route; indexed pages only; images at least 1200px wide / 300,000 pixels recommended. | Closed until posts carry a large image. This blog currently publishes posts without one. |

### Newsletters

The big AI dailies publish **no free submission path**: TLDR, The Rundown,
Superhuman AI, The Neuron, Ben's Bites, There's An AI For That, The AI Report.
Their only published route in is advertising (re-verified November 2026). The
free paths that are actually written down sit with smaller, specialist
newsletters:

| Route | What it takes | Verdict |
|---|---|---|
| **Phynetic AI Weekly** (`news.phynetic.ai/submit`) | A URL and an optional note. No account. Scored like every other candidate, no reply. | Lowest-friction newsletter route found. Expect silence. |
| **Agentic Weekly** (`theagenticweekly.com/submit`) | Tools and releases only: release-notes link, what changed, who it is for, how to try it. | Only fits a post that is really about a shipped tool. |
| Console, PyCoder's, Web Tools Weekly, Changelog News | Developer-tool newsletters with free paths. | Not a fit for AI news analysis. |

### Social

- **X**: posting by hand is free (the API is paid and this platform does not use
  it). A new account gets a small new-author boost but has nobody to show a post
  to; growth comes from replying to people before posting. Treat it as
  conversation, not distribution.
- **LinkedIn**: the 2026 link-penalty studies agree that company pages absorb the
  reach cost of an external link while personal profiles take almost none
  (Ordinal, LinkPost, van der Blom). A personal post that says something in its
  own words and links at the end is the shape that works.

### What this adds up to for this blog

- Two routes are reachable **today** from a new account with no audience:
  r/ArtificialInteligence (text post with the summary, link inside) and aifeed.dev
  (free submission).
- One route is a single setup that then works passively: the Truncated AI feed.
- One route is a lottery ticket worth one attempt per post: Hacker News.
- Everything else needs something the blog does not have yet: account history in
  the sub (r/artificial, r/OpenAI, r/LocalLLaMA), bylines and a contact page
  (Google News), a large image on every post (Discover), or money (the dailies,
  aifeed's paid tier).
- The binding constraint is not the link, it is the account. A brand-new Reddit
  account posting only its own links is what every one of these rules is written
  against. The honest plan is: participate first, then post.

---

## 2. The generator

### Titles

Three variants, each with the limit of the surface it is for, and a `derivedFrom`
field so nobody has to guess where a title came from.

| Style | Limit | Built from | Use |
|---|---|---|---|
| `signal` | 120 | post title + the first bolded figure in the lede (cut at " and " so it stays a title) | Reddit, Hacker News |
| `hook` | 100 | the first question heading in the post, else the first section heading | first line on X or LinkedIn |
| `search` | 60 | focus keyword + subject, or the subject alone | search results, Discover cards |

Nothing is invented: if the post has no figure, the signal title is the post's own
title. If it has no question heading, the hook says it was built from the subject.

### Summary

Two sentences, both lifted from the post's own paragraphs:

- sentence 1: the first sentence of the lede (the block before the first `h2`),
  falling back to the meta description, then to the first paragraph anywhere;
- sentence 2: the first sentence that says why it matters ("matters", "because",
  "what changes"), preferring one that does not open with a bare pronoun;
  otherwise the next lede sentence.

Headings, captions and stray bare text are excluded from the sentence pool,
because a heading is not a sentence and some published posts carry a duplicated
excerpt above the body. A sentence that contains the same phrase twice is cut at
the repeat. Long sentences are trimmed at a clause boundary, not mid-word.

### Canonical

`publishedUrl` when the post is live. When it is not, the kit returns `null` and
says to publish first: inventing a preview URL would send people to a 404.

### Communities

`detectTopics()` scores the post on nine topics (models, agents, policy, security,
health, research, industry, tools, india) by keyword frequency, capped at 3 per
topic so one repeated word cannot decide everything. Each route carries a weight
per topic; the score is the sum of `min(postHits, 3) * weight`.

Selection: at most 3 routes, `not-viable` routes are never returned, at most 2 per
platform (the two reddit routes that fit reach different readers), then backfill.
Every returned route carries: why it fits this post, how to post there, the rules
in full, the self-promotion quota, the note, the source URL and the date read.

### Pacing

Per-post advice is not enough on its own: eight posts all pointing at the same
sub is exactly the behaviour every self-promotion rule here is written against.
Every kit therefore carries three pacing lines - one link per community every
few days, lead with the strongest post, comment before you link - and
`scripts/share-kit.js` prints a warning when more than half the posts land on one
route.

### Checks

The kit grades itself: canonical live, every title inside its limit, summary is
two sentences under 70 words, summary carries a figure, two or three communities.
A failing check is shown, not hidden.

---

## 3. Maintenance

Community rules change quietly. Each route in `communities.js` carries
`sources` and `verifiedAt`; re-read the source before trusting an entry and bump
the date. A route whose rules can no longer be read should be demoted to
`not-viable` rather than left in place: recommending a community that will remove
the post costs the user their account standing, which is worse than no
recommendation.
