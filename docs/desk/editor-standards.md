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

## 6. One in-body internal link to the piece that explains the mechanism, and it is a gate

**Changed 18 December 2026, from the numbers: 10 of 13 live posts carried no in-body link to
the piece explaining their mechanism (77%), and the blog had 3 impressions in a week.** Advice
that produces a 77% miss rate is not a standard, so this is now a publish gate rather than a
checklist line: a new post does not publish without one in-body link to the piece that
explains its mechanism, and while no explainer is live, the link goes to the stand-in the plan
names and the draft note says it is a stand-in.

The standing rule in the explainer plan: a price story links A0, a caching or routing
result links A0/A2/B0, an agent harness links B1/B2, a benchmark or system card links
C0/C1, a regulation links D0. While those pages are not live, link the closest published
news post and say in the draft note that it is a stand-in, so the warning the publish path
records is a known gap and not a surprise.

## 6a. A lane link points at a URL that exists

Added 20 December 2026, after A0's lane link pointed at
`.../decision-tax-instalment-1.html` - the slug the draft assumed - while the piece had published
at `.../cost-per-decision-00158-against-00400.html`. Blogger picks the slug from the title, so a
slug written by hand in a draft is a guess.

Before a piece goes out, every internal link in it is fetched and must return 200. If the target
published under a different slug, the link is corrected in the draft, in the front matter and in
the HTML, and the corrected file replaces the one already handed over. A dead lane link is worse
than a missing one: it fails the rule it was added to satisfy, and the reader sees a 404 where the
explanation should be.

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

## 7b. The search description, the snippet, and the keyword in an H2

Added 18 December 2026, from the publish-time score on the GPU kill switch: 79, losing on a
missing search description, keyword density 0.17%, the focus keyword in no H2, a snippet cut
mid-sentence at 145 characters, and readability 48. The claim gate and the publish gate were
both clean, so none of this blocked the piece; it is the difference between a post that can rank
and one that cannot.

Three rules follow, and they are checked at the draft, not after the publish:

1. **A search description on every draft, and it carries the keyword or it is left out.** A
   `search_description:` line in the front matter, 150 characters or fewer, one or two sentences,
   the focus keyword in it, describing the piece rather than repeating the headline. Amended 21
   December 2026, from the latency post: the platform puts this field into Post settings, and the
   served page then shows the field winning over the description built from the body. That draft
   carried a 142-character description with no keyword in it, inside the ceiling and clean at the
   end, and the live snippet lost the query the lede rewrite had been done to place. So the field
   either carries the keyword or it stays empty and the body decides, and `seo-measure` now
   measures the field itself rather than only the body. The 150 ceiling is the one the served-page
   check enforces, which is why it is tighter than the 155 this rule used to say. The app's API
   cannot serve the field - Blogger's search description is UI-only - so this is a record for
   whoever has the post settings open. The record carries it anyway. A draft without one is not
   ready.
2. **The focus keyword in at least one H2.** Not the title alone and not the lede alone: one H2
   a reader would search for.
3. **The first sentence is between 120 and 145 characters.** Both bounds are real, and the desk
   learned the lower one the hard way on 20 December: under 120 characters the description builder
   does not stop at the full stop, it runs into the second sentence and cuts mid-word at 151 -
   which is the fault the upper bound was written to prevent, arriving from the other side. The
   check is `buildDescription` in `server/seo/serp.js`, not a count by eye:

   ```
   node -e "const {buildDescription}=require('./server/seo/serp.js');const fs=require('fs');\
   console.log(buildDescription({html:fs.readFileSync('<draft>.html','utf8'),title:'<title>',focusKeyword:'<kw>'}))"
   ```

   It reports `boundary`, `endsCleanly`, `containsQuery` and `short`; a description that is not
   `endsCleanly` with `boundary: sentence` is not ready, whatever its length.

## 7c. The primary document is the source, not the outlet

Added 19 December 2026, when the cadence was settled: two news posts a day plus one measured
piece a week. The daily posts keep their sources, and the standing bar for them is the document
itself - the filing, the pricing page, the bill text, the announcement, the model card - with the
outlet cited only for what the outlet alone has (a quote from a call, a company's comment, a
report from people familiar).

A post built on the outlet's account of a document is a rewrite with extra steps, and the audit
of 19 December scored those as adding a framing rather than information. A post that opens the
document can say what the outlet did not, which is the whole difference between the blog's 35%
and the 12%.

The weekly measured piece is a separate rule: it is built entirely on numbers we produced, and
`docs/desk/plan-ai.md` carries its cadence and its method.

## 7d. The byline, and the table

Two things every piece carries, added 20 December 2026 after the Decision Tax instalment published
without either.

**The byline.** Every piece ends with `By AI Pulse` on its own line. It is the same byline the
other posts carry; a piece without one reads as an orphan, and the measured pieces - the ones a
reader might quote - are the last place to leave it off.

**The table.** A markdown pipe table becomes a real `<table>` in the converter as of today
(`scripts/desk/md-to-html.mjs`), and `--check` reports `tables` alongside `figures`. Until 20
December the converter had no table rule, so the cost table published as a paragraph of pipe
characters; the platform's editor has been fixed too, but the desk's end should not depend on
that.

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

## 9b. The served-page check is a script, not a reading

Added 19 December 2026, after the editor reported "the caption links to the bill page" from the
draft rather than from the page. The label was tested; the anchor was not; the sentence was true
by luck. Two claims in the same week's checks were wrong for the same reason: a regex that
expected a particular attribute order reported the meta description and the BlogPosting JSON-LD
as absent when both were on the page.

```
node scripts/desk/served-check.mjs --url <post URL> \
  --expect-title "<the draft's title>" --expect-image-link <host or path> \
  --expect-internal-link <slug> --expect-source <source URL fragment> \
  --expect-text '<a figure the piece states>'
```

It exits non-zero on any failure and prints one PASS or FAIL line per field, so the report quotes
tests rather than impressions. A field is reported as served only if this script passed it.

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

## 10b. Drafts ship as markdown and HTML

Added 18 December 2026, after the Decepticon draft was converted to HTML by hand while its
slot was open. Every draft on this desk is markdown; the payload takes HTML; the conversion
belongs in the repo, not in whoever is holding the slot.

```
node scripts/desk/md-to-html.mjs docs/desk/drafts/<file>.md > docs/desk/drafts/<file>.html
node scripts/desk/md-to-html.mjs docs/desk/drafts/<file>.md --check   # H1 and H2 count
```

A draft is ready when the markdown and its HTML both exist and the check passes.

## 10c. A draft reaches main as a patch, and main's folder is the source of truth

Added 18 December 2026, on main's instruction, after standards read `docs/desk/drafts` on main
at 18:45 and found none of this week's new drafts and the old Oracle title: the drafts existed
only on the editor's local branch, because the editor had read "pushing is not your job" as
covering them. It covered the platform's own changes. A draft that exists on one box is not a
record, and tonight it cost a piece its review window and nearly its slot.

From now on, every draft goes to main the way the other desks' work does:

```
git format-patch <base>..HEAD -- docs/desk/drafts   # or a single git diff for the same range
# saved as desk-aip-<YYYY-MM-DD>-<sha8>.patch, the sha8 of the commit whose state it carries
```

The message to main names the base commit the patch applies on. The platform agent applies it.
A draft is not delivered until its sources file is delivered with it. On 19 December the Oracle
piece went live eleven minutes late because the markdown and HTML were sent and
`<draft>.sources.json` was not; the platform's gate refused 24 figures as unverified, correctly,
and the slot waited on one attachment. Every handoff carries the markdown, the HTML, the sources
file and the patch.

Cut from **current** main, not from the base the branch started on, and keep the patch to this
desk's own files: a patch that carries other desks' drafts conflicts on apply and takes theirs
down with it. After any fix to a draft, re-cut the patch - a patch whose HTML does not match its
markdown is a trap for whoever applies it, and the gate is the only thing that caught it on
19 December.
`docs/desk/drafts` on main is then the source of truth, and it has to be the same folder this
desk writes into: a fix that is only local does not exist, and saying "fixed" about a local file
is a false report to standards and to the board.

## 10d. The read window, and what happens when the read is late

Added 19 December 2026 on main's instruction, after a draft written at 08:12 went to its slot
without a standards verdict and the slot was called a miss at 09:08.

- A draft in by **08:00** gets a standards verdict by **09:00**, hard.
- If no verdict has arrived by **09:05**, the desk's own read against the same bar stands: the
  automated checker (`node scripts/desk/standards-check.cjs <draft>`) must pass, the editor's
  read covers what the checker cannot see, and the piece publishes on its slot.
- Standards then audits the served page and can force a correction through the update route,
  with the publish date left alone.

A missed read is a process failure, not a reason to lose a slot. The record says which of the
two happened: read before the slot, or published on the desk's own read and audited after.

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
