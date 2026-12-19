# The SEO desk: target queries, titles, and the links each post owes

Owner: SEO editor (branch `desk/seo`). First written 17 December 2026; updated 19 December
10:10 IST. This is the standing file, not a daily note: the morning pass updates it in place
and the change is recorded in §7.

Blog: https://blogsmithai.blogspot.com (Blogger id `5027043118126177881`).

## 0. What this file is for, and how the numbers are made

Three checks, every morning, before the 07:45 meeting reports:

1. **Title against the result line.** 30 to 60 characters *and* inside Google's 580px
   desktop result line at Arial 20px. The pixel budget is the harder of the two: a
   60-character title of wide letters overflows, a 62-character one of narrow letters does
   not. Both are measured, never estimated.
2. **Focus keyword against what people type.** The keyword must appear in the title, the
   first paragraph and at least one H2 (`server/seo/analyzer.js` checks all three), and it
   must be a phrase people actually search. Autocomplete is the evidence used here, read
   from Google's suggest endpoint on the date given. This blog has 3 impressions and 0
   clicks over 10-16 December, so there is no query-level Search Console data worth reading
   yet; autocomplete is a demand signal, not a volume figure.
3. **One in-body internal link** to the piece that explains the post's mechanism
   (`docs/evergreen-ai-explainer-plan.md` §8). The "Related reading" block the publish path
   injects does not count: it is the same three neighbours on every post.

Measure anything with:

```
node scripts/desk/seo-measure.mjs                 # every draft in docs/desk/drafts
node scripts/desk/seo-measure.mjs --live          # every post in the live feed
node scripts/desk/seo-measure.mjs "A title" "a query"
```

It reads `server/seo/serp.js`, so it prints the same pixel figure the publish path records.
A published URL is never changed for a title: in Blogger the title and the permalink are
separate, so a rewrite keeps the URL and only the rewrite is proposed here.

## 1. Drafts in hand, measured 19 December 10:05 IST

Five of the six clear every check. One published post misses a placement rule and is the
only thing in this section that needs an edit.

| Draft | State | Title | ch | px | Query in title | Query in lede | Query in H2 | Meta description |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| TRACE Act | published 19 Dec 09:30 | TRACE Act: AI Model Downloads Would Need a Verified Identity | 60 | 572 | yes | yes | yes | 145 ch, query in it |
| GPU kill switch | published 18 Dec 19:30 | GPU Kill Switch: Lutnick Wants Chips That Brick in China | 56 | 508 | yes | yes | **no** | none set |
| Oracle capex | held | Oracle AI Capex: Who Pays for the $110 Billion Deferral? | 56 | 508 | yes | yes | yes | 140 ch, query in it |
| FTC / Gemini | published 17 Dec | Gemini on by Default: FTC's $1 Billion Google Settlement | 56 | 508 | yes | yes | yes | none set |
| Decepticon | published 18 Dec 09:30 | Decepticon: an AI red-team agent adds 2,614 stars in a day | 58 | 528 | yes | yes | yes | none set |
| shader stutter | parked (games desk) | What is shader compilation stutter, and why it hits PC | 54 | 472 | yes | yes | yes | none set |

**The one open item: the GPU kill switch post has no H2 carrying `GPU kill switch`.** Its
H2s are "What did Lutnick say the rule would do?", "What would it take to switch a GPU off?",
"Where would the rule come from?", "Who pays for a kill switch?" and "What to watch". The
analyzer fails keyword-in-H2 on it, and it is the only post published this week with that
miss. One rename fixes it without touching the argument:

> "What did Lutnick say the rule would do?" → **"What would a GPU kill switch do?"**

That is the same question the section already answers, it carries the exact phrase, and it
keeps the question shape. Live edit, so the slot's owner makes it; nothing applied here.

### 1.1 Descriptions for the three live posts that have none

`docs/desk/search-description.md` (19 December) settles how a description reaches the page:
the Blogger API drops it, so it is typed into Blogger's own Search description control after
the post is live. Three posts published this week have no description in the draft and so
none set. Each of these is written to **70-150 characters** and carries its focus keyword.

150, not 160, is the ceiling: Blogger's Search description control refuses anything longer
outright, so a 151-160 character description passes a wider rule and then cannot be typed in.
The analyzer enforced 70-160 until 19 December; it now fails anything over 150
(`META_MAX` in `server/seo/analyzer.js`), and it fails a word typed twice in a row, which is
the defect that put "exported AI AI GPUs" into a live description the day before.

| Post | Proposed search description | ch |
| --- | --- | --- |
| GPU kill switch | Commerce Secretary Howard Lutnick is drafting a GPU kill switch rule: location checks and a remote off switch in AI chips bound for China. | 138 |
| FTC settlement | Google will pay a record $1 billion in an FTC settlement over turning Gemini on by default for children under 13. The order awaits a judge. | 139 |
| Decepticon | Decepticon is an AI red-team agent that gained 2,614 GitHub stars in a day. Its XBOW score is the project's own, with no independent run cited. | 143 |

The two drafts that carry a `search_description` (TRACE Act at 145 characters, Oracle at 140)
both pass and both carry their keyword, and both are inside the 150 cap. New drafts should
carry the field; a post published without one has no description until somebody types it in.

**TRACE Act has 8px of headroom.** 60 characters and 572px against a 580px line. It fits
today, but any later edit to that title overflows, and so does appending the site name if the
theme ever adds one. Leave it alone rather than tuning it.


What changed since the 17 December pass, all of it the editor's work on proposals from this
file:

- The FTC post's title now carries `Gemini on by default` in the visible result line. The
  editor went further than the proposal and ended at "FTC's $1 Billion Google Settlement"
  rather than "Google Pay $1 Billion", because the order is stipulated and awaits the judge.
  The keyword is still in the title, the lede and the H2, so the analyzer is satisfied and
  the wording is more careful. Better than what I proposed.
- Decepticon's lede now opens "Decepticon is an AI red-team agent that runs autonomously".
  Keyword in title, lede and H2; description 123 characters and carries the phrase.
- Oracle's title, lede and H2 took the three proposed edits. Description 138 characters,
  keyword in all three places.
- The shader draft now carries the keyword in an H2 and is parked at `slot: none`, which is
  the right state while it competes with the live stutter guide for one query.

## 2. Published titles against the result line

Five of seventeen live posts overflow the 580px line and six break the 60-character rule;
the two posts published since yesterday both fit. The four rewrites proposed on 17 December
that the editor took (Forge-cyber-1, LangChain, Two AI Moves, and the Nvidia post written to
spec) all measure inside the line, so the fix works when it is applied. The five below are
unchanged from yesterday, including Britain's, which is still the one worth doing.

| Post | ch | px | What Google drops | Verdict |
| --- | --- | --- | --- | --- |
| Britain's AI Plan Promises to Buy In, and the Guardrails Are Voluntary | 70 | 616 | "Voluntary" | **the judgment word hidden** |
| OpenAI's Four-Rung Price Ladder: Why GPT-6.1 Terra Is the Rung That Matters | 75 | 713 | "Rung That Matters" | angle hidden |
| Nipah in Telangana: Seven Confirmed Cases, Five Deaths, and One Unproven Route | 78 | 758 | "One Unproven Route" | cosmetic |
| Claude Agents Now Run Inside AWS: What Claude Managed Agents on Bedrock Changes | 79 | 805 | "Agents on Bedrock Changes" | cosmetic |
| California Orders an AI Emergency Shutoff: What Newsom's Executive Order Actually Does | 86 | 811 | "Executive Order Actually Does" | cosmetic |
| GPT-6.3 Astra: A Critical Cyber Rating, and the 272K Price Cliff | 64 | 562 | nothing (over 60 chars only) | shape rule |

Proposed rewrites, each measured. Titles change, URLs do not. None applied.

| Post | Proposed title | ch | px |
| --- | --- | --- | --- |
| Britain's AI plan | Britain's AI Plan Promises to Buy In, Guardrails Voluntary | 58 | 507 |
| Four-Rung | OpenAI's Four-Rung Price Ladder: Why GPT-6.1 Terra Matters | 58 | 560 |
| Claude Agents | Claude Managed Agents on Bedrock: What Changes in AWS | 53 | 543 |
| California | California's AI Shutoff Order: What It Actually Does | 52 | 451 |
| Astra | GPT-6.3 Astra: a Critical Cyber Rating and the 272K Cliff | 57 | 504 |

Britain's is the one that matters today: the retitle made the title more accurate and
pushed "Voluntary" past the cut, which is the word that carries the story. The proposal
keeps "Promises to Buy In" and still ends on the judgment.

Nipah is left alone deliberately. It is a Health post, the dropped words are a clause rather
than the subject, and the query it serves (`nipah telangana`) is in the visible part.

## 3. Target query for every post that has a slot

Evidence column: typed variants from Google autocomplete, re-read 18 December 2026 (US,
English).

| Slot | Post | Target query | What people type | Title (ch / px) |
| --- | --- | --- | --- | --- |
| 17 Dec 09:30 | FTC settlement (live) | `google ftc settlement` | google ftc settlement, google ftc settlement ai, google 1 billion fine, why was google fined | live: Gemini on by Default: FTC's $1 Billion Google Settlement (56 / 508) |
| 17 Dec 19:30 | Nvidia halts China shipments (live) | `nvidia china chip shipments` | nvidia china shipments, nvidia china chip shipments, nvidia h200 china shipments | live as proposed: Nvidia Halts China Chip Shipments It Was Allowed to Make (56 / 526) |
| 18 Dec 09:30 | Decepticon (live) | `ai red team agent` | ai red team agents, ai red team agent github, decepticon github | live as drafted (58 / 528) |
| 18 Dec 19:30 | GPU kill switch (live) | `nvidia kill switch` | **nvidia kill switch, nvidia ai kill switch**; "gpu kill switch" itself returns "gpu suddenly stopped working" | live: GPU Kill Switch: Lutnick Wants Chips That Brick in China (56 / 508) |
| 19 Dec 09:30 | TRACE Act (live) | `TRACE Act` | none: "trace act" autocompletes to non-AI noise and "trace act ai" returns nothing | live: TRACE Act: AI Model Downloads Would Need a Verified Identity (60 / 572) |
| 19 Dec 19:30, open | NYT-Google | `new york times google ai` | new york times google ai, new york times google ai schools, new york times google ai overview | The New York Times-Google Deal: What the Archive Costs (54 / 525); see the note below, it needs "AI" in the phrase |
| 19 Dec 19:30, open | Sakana Code | `sakana code` | sakana code, sakana ai code, sakana claude code | Sakana Code: the Open-Source Coding Agent (41 / 411) |
| 20 Dec 09:30 | A0, LLM API pricing | `LLM API pricing` | llm api pricing comparison, llm api pricing calculator, llm api pricing compare | LLM API Pricing: What a Per-Million-Token Quote Means (53 / 506) |
| held | Oracle capex | `oracle ai capex` | oracle ai capex, oracle ai capex 2026, oracle ai capital expenditures, oracle capex guidance | Oracle AI Capex: Who Pays for the $110 Billion Deferral? (56 / 508) |
| held | Nemotron 3.5 Decision | `nemotron 3.5 decision` | nemotron 3.5 decision, nemotron 3.5 decision 8b, nemotron decision model | Nemotron 3.5 Decision: 18 ms, Open Weights, 8B (46 / 442) |

Three query notes that change how the post is written, not just titled:

- **The GPU post's typed query is not its keyword.** People type `nvidia kill switch` and
  `nvidia ai kill switch`; "gpu kill switch" returns "gpu suddenly stopped working". The post
  is titled "GPU Kill Switch" and its lede never names Nvidia, though Lutnick did: "Nvidia or
  companies like it have to put in their software a restriction" (TechCrunch, quoted in the
  body). Two live edits would serve the query honestly: name Nvidia in the first paragraph
  with that quote, and rename the first H2 (§1).
- **TRACE Act has no typed demand** beyond its own name, re-checked today: "trace act ai"
  returns nothing. It earns cluster position and a link, not readers. It should not be sold
  to the editor as a search play, and its title's job is to be unambiguous, not clickable.
- **The NYT-Google query changed in a day.** Yesterday "new york times google deal" returned
  nothing; today "new york times google ai" and "new york times google schools" are typed. If
  the Saturday 19:30 piece is the licensing deal, the title should carry "AI" in the phrase
  people use, not "deal". "The New York Times-Google Deal: What the Archive Costs" does not
  carry it; the query is `new york times google ai`, so a title that opens "The New York
  Times-Google AI Deal" is the better bet. Re-measure before the slot.

## 4. Internal links: 10 of 17 live posts carry none in the body

Checked against the live feed on 19 December 10:06 IST. A link counts only before the
`Sources` H2; the injected "Related reading" block and the hub line are excluded.

| Post | Mechanism | Explainer it owes | In body now | Stand-in to link until the explainer lands |
| --- | --- | --- | --- | --- |
| TRACE Act | regulation | D0 | yes: Claude Agents on AWS (a stand-in, not a D0 piece) | done for now; retarget at D0 |
| GPU kill switch | export controls | A0 | yes: Nvidia halt | done |
| Decepticon | agent harness | B2 | yes: Claude Agents on AWS | done |
| Nvidia halt | export controls and compute supply | A0 | yes: DeepSeek on Huawei | done |
| FTC settlement | regulation | D0 | yes: California shutoff | done |
| Four-Rung Price Ladder | pricing | A0 | yes: cheapest model, Astra | done |
| GPT-6.3 Astra | system card + price cliff | C0, A1 | yes: four-rung, cheapest model | done |
| DeepSeek on Huawei | cost/efficiency of serving | B0 | **none** | The Cheapest Model Is the One You Do Not Call |
| Gemini Decision 2 | model launch with prices | A0 | **none** | OpenAI's Four-Rung Price Ladder |
| Britain's AI plan | regulation | D0 | **none** | California Orders an AI Emergency Shutoff |
| OpenAI's Skydive | serving infrastructure | B0 | **none** | The Cheapest Model Is the One You Do Not Call |
| Forge-cyber-1 | benchmark + price | C1, A0 | **none** | GPT-6.3 Astra (a capability rating) |
| Cheapest Model | routing and cost | B0 | **none** | OpenAI's Four-Rung Price Ladder |
| Two AI Moves | digest of two stories | D0, B2 | **none** | California shutoff and Claude Agents, both of which it is about |
| Claude Agents on AWS | agent harness | B2 | **none** | none published; this post is the B2 stand-in for other posts |
| California shutoff | regulation | D0 | **none** | none published; this post is the D0 stand-in for other posts |
| Nipah | Health, not the AI lane | none | n/a | n/a |

Nine AI posts owe a body edit, and the debt is now older than the posts: four of them have
had their titles rewritten while their bodies stayed as they were. Two of those rewrites
(LangChain, Two AI Moves) landed on posts that still carry no in-body link at all. Both posts
published this week do carry one, so the rule is being followed on new work and not paid off
on old work.

The TRACE Act's link is worth a second look: it points at the Claude Agents post, which is
the B2 stand-in, but the TRACE piece is a D0 (regulation) story. A D0 explainer would serve
it better than an agent-harness piece, and until D0 exists the honest target is the
California shutoff post, which is the desk's other regulation stand-in.

The anchors matter as much as the link. Each one should sit on the sentence that needs the
explanation, not in a list at the foot:

- DeepSeek: on the sentence about writing its own Ascend kernels, anchor "what the same work
  costs on a rented API" → The Cheapest Model Is the One You Do Not Call.
- Gemini Decision 2: on the sentence about per-token price, anchor "how a rate card becomes
  a bill" → Four-Rung Price Ladder.
- Britain's: on the sentence about the guardrails being standards rather than law, anchor
  "what a regulator can order and what a legislature must pass" → California shutoff.
- Skydive: on the serving-speed claim, anchor "why the cheapest model is the one you do not
  call" → The Cheapest Model.
- Forge-cyber-1: on the 70.1% figure, anchor "what a capability rating measures" → Astra.
- Cheapest Model: on the 42% cut, anchor "how the four price rungs interact" → Four-Rung.
- Two AI Moves: on each of its two subjects, to California shutoff and Claude Agents.
- Claude Agents: no stand-in to link; leave for B2. This post is the stand-in others point
  at.
- California: no stand-in to link; leave for D0. This post is the stand-in others point at.

The retro-link pass in `docs/evergreen-ai-explainer-plan.md` §9 has to cover these nine
bodies when the explainers publish, not only A0. Until it does, the cluster is five posts
with a link and ten without.

## 5. The guide queue: target query and title for each explainer

From `docs/evergreen-ai-explainer-plan.md` §5, with the typed variants I checked and a title
measured for each. A0 takes Sunday 09:30; one explainer every two or three days after that,
each taking a slot.

| Order | ID | Focus keyword | Typed variants that matter | Proposed title (ch / px) |
| --- | --- | --- | --- | --- |
| 1 | A0 | LLM API pricing | llm api pricing comparison, llm api pricing calculator, llm api pricing compare | LLM API Pricing: What a Per-Million-Token Quote Means (53 / 506) |
| 2 | A1 | long-context pricing | long context pricing claude / openai / anthropic / gpt / gemini | Long-Context Pricing: the Cliff One Token Past the Limit (56 / 497) |
| 3 | A2 | prompt caching | prompt caching claude, prompt caching bedrock, prompt caching anthropic, prompt caching openai | Prompt Caching: What a Cache Hit Saves, and What Breaks It (58 / 554) |
| 4 | A3 | LLM bill | "llm bill" is ambiguous: autocomplete returns "llm bills", "llm bills meaning". Use the question shape in the title | Why Is My LLM Bill So High? Read the Rate Card (46 / 441) |
| 5 | B0 | model routing | model routing ai, model routing llm, model routing in claude code | Model Routing vs Fallback: Two Decisions Sold as One (52 / 491) |
| 6 | B1 | token budget | token budget claude, token budget ai, token budget exceeded | Token Budget for Agents: Cap the Run, Not the Invoice (53 / 489) |
| 7 | B2 | managed agent service | managed agent service, claude managed agent service | Managed Agent Service: What It Manages, What You Still Own (58 / 559) |
| 8 | C1 | capability evaluation | weak: "capability evaluation" is dominated by non-AI process work; the AI variant is "automated capability evaluation of foundation models" | AI Capability Evaluation: What It Measures, What It Does Not (60 / 542) |
| 9 | C0 | system card | system cards anthropic, system card astra, system card vs model card | How to Read an AI System Card: a Reader's Checklist (51 / 483) |
| 10 | D0 | executive order | executive order vs law, executive order vs law passed by congress, presidential order vs law | Executive Order vs Law: What an AI Order Can and Cannot Do (58 / 560) |

Four query findings that should shape the bodies, not just the titles:

- **A0 and A1 win on comparison intent.** People type "llm api pricing comparison" and "llm
  api pricing calculator", and "long context pricing claude / openai / anthropic". A0 needs
  its worked example to be a comparison across vendors, and A1 needs per-vendor H2s, or
  neither ranks for the modifier that carries the volume.
- **C0 gets a free H2 from a typed comparison:** "system card vs model card". Nobody in the
  plan's competition list answers it head-on.
- **C1 must say "AI" in the title and the first line.** "Capability evaluation" without it is
  a manufacturing and HR query.
- **D0's typed modifier is "executive order vs law passed by congress"**, so the answer to
  "can an order override a law" belongs in the first paragraph, not the last section.

### Gaps in the queue

Two kinds of post the desk publishes have no explainer to link, and the stand-ins are weak:

- **Generation products (Lyria 4, today 19:30).** Nothing in A0-D0 explains what a generation
  model's structure buys you, so the Lyria post will point at the Gemini Decision 2 post as a
  structural cousin. Either A0 is declared its stand-in, or a music/generation entry joins
  the queue after B2.
- **Training-data licensing (NYT-Google, Saturday candidate).** The queue has nothing on what
  a corpus licence buys, so that post has no mechanism link at all. Worth a queue entry if
  the desk keeps writing licensing stories.

Neither is mine to add: the queue is the editor's, and a new explainer is a slot.

## 6. What I could not check

- **Drafts staged in the Blogsmith app.** This pass reads the repo. If a draft exists only in
  the app, it is invisible here, which is the failure `editor-standards.md` §11 was written
  for: a piece's state has to name its location.
- **Per-URL status of the internal-link targets.** Blogger answers `302` to
  `google.com/sorry` after a handful of requests (its bot check, per `docs/crawl-surface.md`).
  Unverified, not broken; I stop rather than hammer it.
- **Search Console query data.** 3 impressions and 0 clicks over 10-16 December is too little
  to read a query from. No volume claim is made anywhere in this file.

## 7. Change log for this file

| Date | What changed | Why |
| --- | --- | --- |
| 17 Dec 10:20 | First version: the measuring script, the draft table, the published-title overflow list with rewrites, the target query per planned post, the internal-link debt, and the guide queue with measured titles | The desk had no SEO file; titles were being written without measuring the result line, and nothing tracked which post owed which link |
| 18 Dec 10:15 | Draft table now clean on all four checks; published-title table updated for the four rewrites that landed; Britain's added as a new overflow; internal-link debt recounted at 10 of 15 with anchor-level instructions; Saturday's NYT query corrected to `new york times google ai`; Lyria flagged as having no draft on the day of its slot | The morning pass; and the FTC and Decepticon publishes changed the state of every table |
| 18 Dec 18:55 | **Correction, from the AI editor via main.** The Oracle title in §1 and §3, "Oracle AI Capex: Who Pays for a $90 Billion Build?", is not the headline that runs. The piece publishes as **"Oracle AI Capex: Who Pays for the $110 Billion Deferral?"**, the figure the body proves (the release's own $110 billion of deferred upfront outlay, against the $90-95 billion capex guidance). Measured: 56 chars, 508px, inside the 580px line, `oracle ai capex` in the visible title, so nothing about the row changes except the string. The two tables are left as written and corrected here rather than rewritten, on main's instruction. Two things a reader should know: `docs/desk/drafts/oracle-customer-funded-capex.md` on `main` still carries the old title at 18:49, so the repo's draft is out of step with the headline; and at 18:50 the feed had no Oracle post, so it had not published yet | The editor settled on the deferral figure, which the body proves directly; a held row measuring a headline we are not running is a wrong number waiting to be quoted |
| 19 Dec 10:10 | Drafts re-measured with the TRACE Act and the GPU kill switch post in the set: the GPU post is the one open item, with no H2 carrying `GPU kill switch` and its lede never naming Nvidia though the typed query is `nvidia kill switch`; TRACE live at 60 ch / 572px with 8px of headroom; internal-link debt recounted at 10 of 17; A0 added to the slot table for Sunday 09:30; the measuring script now also reports a draft's `search_description` length and keyword | The morning pass, and two new posts changed the state of every table |
| 19 Dec 10:35 | Description rule tightened to 70-150 characters and the three §1.1 descriptions re-measured against it (Decepticon cut from 153 to 143, the other two unchanged); `server/seo/analyzer.js` now fails a description over 150 with the Blogger cap named, and fails a word typed twice in a row in the title, description or opening; `tests/seo-description.test.js` covers both | Blogger's Search description control takes 150 and refuses more, so the old 70-160 rule passed descriptions that could not be typed in; and "exported AI AI GPUs" went live because nothing checked for a doubled word |
