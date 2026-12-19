# The bar every draft clears before it runs

Written by the desk editor, 16 December 2026. This restates
`docs/evergreen-ai-explainer-plan.md` §4 and the claim gate in `README.md`, in the order I
actually check a draft. A draft that fails 1, 2 or 6 goes back to whoever wrote it, not to
me to repair: the person who fetched the source is the person who knows what it says.

## 1. The claim gate passes with no override note

The publish path runs `server/claims` before anything is sent and returns HTTP 409
`claims_blocked` when it finds a problem. Three failures it is built to catch, all of
which were real:

- **A derived figure.** Every number must appear in a cited source. A ratio you computed
  from two other numbers ("58 percent of its old cost", "2.5x faster") is blocked. If the
  source did not print the number, the post does not print it.
- **A threshold with no trigger.** A limit needs the condition that trips it in the same
  sentence: "once a request's input passes 272,000 tokens, the whole request bills at the
  long-context rate". "Under 500 words" alone is blocked.
- **A causal join across two sources.** "Because", "which means", "both are" joining two
  findings that came from different places is blocked unless one cited source states the
  join. Say what each source says, side by side, and let the reader join them.

Publishing anyway takes a written reason that is stored with the post. That is for a figure
behind a login the editor has seen, not for getting past a check that is right.

## 2. The sources block carries the sentence, not just the link

End with a `Sources` H2 naming outlet, headline and date, and send the same sources in the
publish payload as `[{ url, title, text }]` with the passage that carries each figure
pasted into `text`. A link proves the citation exists; it does not prove the number is in
it. Where a figure came from an earlier report that this article restates (Reuters'
October order-book numbers, for instance), cite the page that prints the number and say in
the sentence whose reporting it is.

## 3. Shape

- Title 30 to 60 characters, focus keyword in it.
- Lede: a self-contained 25 to 90 word answer that names the topic. It has to survive being
  quoted alone, because that is what an answer engine does with it.
- Focus keyword in the title, the first paragraph and at least one H2.
- 800 words minimum for news, 900 to 1,300 preferred.
- H2s only, at least two, question-shaped where that reads naturally. No H1 in the body.
- No hand-written related block: the publish path injects one and skips if it finds yours.
  Put internal links in the body, where they count.

## 4. Image

One hero image after the lede. Wikimedia Commons with a CC licence is the convention; the
stock picker is the fallback. The caption names the author and the licence. The alt text
describes the picture, not the keyword, and a missing alt is a hard fail.

## 5. A freshness line

"Checked 17 December 2026" plus what was checked, near the top or the bottom. It passes the
freshness check and gives the refresh queue a date to work from.

## 6. One in-body internal link to the piece that explains the mechanism

The standing rule in the explainer plan: a price story links A0, a caching or routing
result links A0/A2/B0, an agent harness links B1/B2, a benchmark or system card links
C0/C1, a regulation links D0. While those pages are not live, link the closest published
news post and say in the draft note that it is a stand-in, so the warning the publish path
records is a known gap and not a surprise.

## 6b. Check the served HTML, not the rendered page

Changed 19 December 2026, at the owner's question about why we keep opening the blogs.
Every post-publish check is a plain HTTP request for the served HTML - `curl`, or the
equivalent fetch - with no browser and no JavaScript. The title, the description tag count,
the image and its caption anchor, the H2s and the JSON-LD are all in that HTML, so nothing
is lost by not rendering it.

The reason is the counters. A browser load runs the analytics tag and the reader beacon, so
every check lands as a hit that has to be explained later. A plain fetch runs neither.

When something genuinely needs a render - a script-dependent widget, a visual check, a
layout question - load the page for real and put `?desk=1` on the URL: the beacon records it
as a desk hit and keeps it out of the view and reader numbers. A browser check without the
flag is an audience that does not exist; on 16 December one browser checking one post made
the whole week's reader number unreadable (`docs/desk/scoreboard-ai.md`).

## 7. The headline is checked against the body, not only the source

Added 17 December 2026, after two headlines in one morning overstated their own bodies: an
Oracle title that asserted who funds the build on another outlet's sourcing, and an FTC title
that said Google pays a billion when the order is stipulated and awaits a judge's signature.
Both bodies were correct. Both headlines would have been quoted as fact.

Before a piece publishes, read the headline against the body's own status words:

- If the body says **alleged**, **proposed**, **stipulated**, **agreed to** or **will require**,
  the headline cannot say **paid**, **must**, **now** or **has**.
- If the body attributes a claim to a named outlet's sourcing, the headline cannot state the
  claim as fact. It can state the report: "Semafor Says Nvidia Funds the Build" is honest;
  "Nvidia Funds the Build" is not.
- If the body says a thing has not happened yet, the headline cannot imply it has. A reader who
  stops at the headline has been told the wrong thing even if every paragraph below is right.

The test is mechanical: underline the status words in the body, then check the headline does
not contradict one of them. A headline that fails is rewritten, not softened with a question
mark.

## 8. Attribution hygiene

- Vendor-run numbers are labelled vendor-run, once, in the sentence that carries them.
- No cause without a source that states the cause. "Amid an investigation" is not
  "because of an investigation".
- No "first", "only" or "fastest" without a source that says it, and keep the scope the
  source gave it ("fastest model with 5 to 10 billion parameters" is not "fastest").
- No "reportedly" standing in for attribution. Name the outlet in the sentence.
- A single-source claim about motive, or about something a company has not confirmed, is
  reported as that source's report and nothing more.

## 9. After it publishes: the live URL check

Added 17 December 2026, from the analyst's first capture: 6 of 12 posts indexed, and one live
post (A 70.1% Vulnerability Patcher) carrying Google's verdict "Redirect error" with a crawl
on 14 December while a direct request for the URL returned 200. Nobody noticed for three
days because the publish path reports what Blogger returned, not what the live URL does.

Within the hour of each publish, and before the next slot:

1. Fetch the served HTML of the live URL with a plain request (no browser) and record the status code. A 200 is the baseline; a 302 on a post
   URL is a defect, not a redirect to be followed.
2. Read the page's own canonical link and check it points at the clean post URL, not at
   `?m=1` and not at the home page.
3. Record Google's URL Inspection verdict for the new URL the same day, verbatim, with the
   time it was read. "URL is unknown to Google" on the day of publish is normal;
   "Redirect error" never is.
4. Put the three lines in the day's review file. A verdict that contradicts the live page is
   reported to main the same day rather than noted for the weekend.

This does not replace the analyst's daily capture. It catches the class of problem that a
daily capture finds a day late: a URL Google cannot crawl while the page itself looks fine.

## 10. Where a piece actually is

Added 17 December 2026 on main's instruction, after the games desk lost a morning to a
duplicate: a piece was reported as "written and staged", it was staged in the app and never
committed, the reporter could not see it and wrote the same story again from the same
sources. Two versions of one piece, and the one that would have caught it was invisible.

So a piece's state always names its location, and only one of these three is a complete
answer:

| State | What it means | What the desk can do with it |
| --- | --- | --- |
| `repo: docs/desk/drafts/<file>` | Committed, with the draft note and the sources | Anyone can read it, check it, or send it back |
| `app: draft <id>` | Staged in the app only | Nobody outside the app can see it; say so in those words |
| `plan: docs/desk/plan-ai.md §<n>` | Sourced in the plan, no draft written | It is a brief, not a piece |

`staged` alone is not a state. If the piece is only in the app, the log says "staged in the
app, not in the repo" so the rest of the desk knows not to write it again, and the version
in the app is the real one.

## 11. The draft note at the top

Every draft file opens with the facts the publish step needs, so nothing is decided twice:

```
---
slot: 2026-12-17T09:30+05:30
title: (30-60 chars)
focus_keyword:
labels: AI
sources: 2 fetched, 4 sentences pasted
claim_gate: passes locally / expected block and why
internal_link: (URL and what it explains)
image: (Commons file, author, licence)
word_count:
kill_if: (what would make this not run)
---
```

## Template

```markdown
---
slot: 2026-12-17T09:30+05:30
title:
focus_keyword:
labels: AI
sources:
claim_gate:
internal_link:
image:
word_count:
kill_if:
---

# <title>

<lede: the 25-90 word answer>

<figure with image, caption naming author and licence>

## <question-shaped H2>

...

## What to watch

...

## Sources

- Outlet, "Headline", date. <the sentence that carries the figure, if the post uses one>
```

## 12. The first ten seconds, the shown thing, and the last line

Added 18 December 2026, after Gsh sent edward.builds' videos and asked what transfers. The
evidence and the rejected parts are in `study-edward-builds-2026-12-18.md`; what follows is the
part that binds a draft. Five rules, each with a before-and-after taken from our own live posts
rather than from his videos, because his examples are video and ours are not.

### 12.1 The first sentence carries the finding and its number

The first sentence is the thing the reader came for. It is not a scene-setter, a date, or a
preview of what the piece will say.

The test: delete the first sentence. If the second sentence still reads, the first was a
wind-up and it goes.

Live example, the 15 December Britain post, published as written:

> The UK government used 15 December to preview what it will publish on Thursday: a Plan for
> Britain that treats AI not as one industry among many but as "a foundational layer of our
> economy and our public services".

As it should have opened, from the same body:

> Britain's AI plan puts £1.1 billion into AI hardware and sets four guardrails that are
> voluntary standards, not law.

Where the piece has a number, the number is in sentence one. Where it has none, the
consequence is. The shape already exists on this desk: the Metroid page opens "The Metroid
Ravenous release date is 28 January 2027, and Nintendo's own store listing confirms it is a
Nintendo Switch 2 game." Write that sentence first and build backwards from it.

### 12.2 "The short answer" is required on both desks, above the image

Two to three sentences, labelled, before the hero image: the answer, the number that carries
it, and the one thing that is not settled. Not a summary of the piece - a reader who stops
there has the story.

The 15 December Britain post went live without one while the 12, 14 and 16 December posts
have it; Setve Guides has none on any post. That is the writer's memory doing a rule's job,
which is the failure mode §7 and §9 were both written to stop.

Example, for the same Britain piece:

> **The short answer** Britain's plan puts £1.1 billion into AI hardware and government
> procurement, and its four AI guardrails are voluntary standards offered for consultation,
> not law. What would give them teeth is a procurement condition, which the plan promises but
> does not yet write.

### 12.3 Show the thing

The hero image is the artifact the piece is about, not a photograph of a person who is
mentioned in it. This extends `image-rule.md`; it does not replace it.

Priority: (1) a capture we made of the document, console, answer, listing or graph the piece
is about, with the source URL and the capture date in the caption; (2) the publisher's own
media from its newsroom or store listing; (3) our card.

A photograph of a person is allowed when the person is the story - they resigned, they said
the thing - and not when they are merely the subject of the story.

Live example, the same Britain post: the hero is a photograph of Keir Starmer captioned
"Prime Minister Keir Starmer, whose office published the plan. Photo: gov.uk." The piece is
about a £1.1 billion programme and four voluntary standards; the artifact is the plan's own
page, captured, with the money line and the guardrails visible and the URL in the caption. A
portrait is decoration, and decoration is the thing a reader cannot check.

Credit a capture as `Screenshot: AI Pulse, gov.uk, 15 December 2026`, record the URL with it,
and keep the file with the piece (§4).

### 12.4 One quoted sentence from a named person

One sentence, in their words, with who said it and where, in the same sentence. A paraphrase
standing where a quote belongs is the failure: it is the difference between "the government
says it will prioritise hardware" and the minister's own sentence.

The Britain post already does this with the release's own words, which is the easy case. The
hard case is a person: name them, quote them, say where they said it, and do not smooth the
grammar.

### 12.5 The last line before Sources is one next step

One page on this blog that answers the next question the reader will have, linked in the
sentence. Not a summary, not "in conclusion", not three links. The publish path already
injects the related block; the body's last line is the editor's single choice and it is a
different job.

### 12.6 No paragraph in the first third runs past three sentences

A reader arrives from a search result with one question. Long paragraphs are where they leave.
The rule is mechanical: count the sentences in the first three paragraphs; if any runs to
four, split it or cut it.

### 12.7 What the handover row says

Five lines, in the same place as the image check:

- First sentence: (quote it) - number or consequence, and no wind-up.
- Short answer: (quote the first six words) - present, above the image, carries the number.
- Image: what artifact it shows, who captured it, from which URL, on what date.
- Quote: who, in their words, where.
- Last line: the one page it sends the reader to.

## 13. Never manufacture a reader

The reader counter is the blog's only audience number. Two things keep it honest and both are
rules, not preferences:

- **Check a live post with `?desk=1`** (section 6b). Without the flag the load is a view and a
  reader-day.
- **Never post to `/api/measure` to test it.** On 17 December the store held 47 views and 6
  readers and every one of them was the desk: the beacon had only started pointing at the app
  at 19:00 that day, so the events were instrumentation calls, not page loads. Reader-days is
  one of the four Saturday numbers and it has to mean a person.

### The proof of life, every evening

Before the evening review records a reader-days number, open one live post with `?desk=1` in a
real browser and read `deskHits` back from `/api/readers` within a minute. A desk hit is the
instrument proving it can write. If it does not appear, the counter is not measuring anything
and the review says `not instrumented` with that reason - never `0`. On 18 December a labelled
load left no event: the collector buffers and flushes at 20 events or after 45 seconds, and the
instance is frozen before the timer runs, so a quiet post's view is never stored.

## 14. A focus keyword comes from somewhere a reader types

Added 19 December 2026, from the week's search numbers: 14 posts produced 3 impressions and 0
clicks, and the one query that ever earned an impression was phrased as a search, not as a
headline ("california emergency procurement cybersecurity software ai"). Every focus keyword the
desk used that week was a phrase it composed.

- The draft's front matter carries **`keyword_source`** beside `focus_keyword`: the exact query a
  reader would type, and where the evidence that somebody types it came from - a Search Console
  query the blog has actually appeared for, a Google suggest entry, or a Google Trends line.
- A phrase the desk invented is not a source. "It describes the story" is not a source.
- If no query with evidence exists, say so in the draft note and expect the post to earn nothing;
  that is a reason to pick a different story, not a reason to skip the field.
- The morning scan records the query it is chasing for each story it picks, so the draft inherits
  it rather than inventing one at 09:00.
