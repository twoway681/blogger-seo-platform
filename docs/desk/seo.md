# The SEO desk: target queries, titles, and the links each post owes

Owner: SEO editor (branch `desk/seo`). Written 17 December 2026, 10:20 IST. This is the
standing file, not a daily note: the morning pass updates it in place and the change is
recorded at the bottom.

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
   clicks over 10-16 December, so there is no query-level Search Console data worth
   reading yet; autocomplete is a demand signal, not a volume figure.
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

## 1. Drafts in hand, measured 17 December 10:10 IST

| Draft | Title | ch | px | Title | Query in title | Query in lede | Query in H2 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| FTC / Gemini (published 09:30) | FTC Makes Google Pay $1 Billion Over Gemini Defaults | 52 | 497 | fits | **no** | yes | yes |
| Decepticon (held) | Decepticon: an AI red-team agent adds 2,614 stars in a day | 58 | 528 | fits | yes | **no** | yes |
| Oracle capex (held) | Oracle AI Capex: Semafor Says Nvidia Funds the Build | 52 | 489 | fits | yes | **no** | **no** |
| shader stutter (games desk) | What is shader compilation stutter, and why it hits PC | 54 | 472 | fits | yes | yes | **no** |

All four fit the result line. Three of the AI desk's drafts fail a placement rule, and each
fix is one clause; the games desk's draft fails the H2 rule and is theirs.

### 1.1 FTC post, published 09:30 today: the query is hidden from the title

The focus keyword is `Gemini on by default`; the title says "Gemini Defaults". The analyzer
reads that as a miss on keyword-in-title, and the result line never shows the phrase.

**Recommended (one field, no body edit):** title
`Gemini on by Default: FTC Makes Google Pay $1 Billion` - 53 chars, 498px, carries the
query, keeps the $1 billion and the FTC in view. That is `serp.js`'s own suggestion for this
title and keyword.

**Alternative, if the editor would rather rank for the event than the mechanism.** The typed
queries this week are `google ftc settlement`, `google ftc settlement ai`, `google 1 billion
fine`, `why was google fined` (autocomplete, 17 December). Title
`Google FTC Settlement: $1 Billion Over Gemini Defaults` - 54 chars, 499px, carries the
typed phrase exactly. It costs three fields, not one: the focus keyword moves to
`google ftc settlement`, the lede's first sentence has to name the settlement (it currently
says "pay a record $1 billion to settle Federal Trade Commission charges"), and one H2 has
to carry the phrase (`What does the Google FTC settlement require?`). Not recommended for a
post already live; recorded because the same choice comes up on every regulation post.

### 1.2 Decepticon (held): the lede does not carry the keyword

Title and H2 are fine. The first paragraph calls it "an Apache-2.0 autonomous red-team
agent" and never says "AI red-team agent", which is the phrase the analyzer and the H2 both
use. One clause fixes it:

> Decepticon is an **AI red-team agent that runs autonomously**: Apache-2.0 code from a
> GitHub organisation called BitterSecurity, and the largest 24-hour star count on GitHub's
> daily trending list when we read it at 08:00 IST on 17 December.

The description the lede produces is 149 characters and does not carry the keyword either;
that is a warn, not a fail, and the clause above fixes both.

### 1.3 Oracle capex (held): keyword missing from the lede and from every H2

The title is accurate but leads with the attribution rather than the fact, and the piece is
stronger than "Semafor says". Two edits, both one line:

- **Title:** `Oracle AI Capex: Who Pays for a $90 Billion Build?` - 50 chars, 454px, query at
  the front, and it asks the question the piece answers. The current title's claim (Nvidia
  funds the build) rests on Semafor's sourcing, which the body already handles correctly;
  the headline should not assert it.
- **Lede:** `Oracle AI capex reached $31 billion in the quarter to 30 November 2026, and the
  company reported negative free cash flow of $24.4 billion.` (The current lede says "Oracle
  spent $31 billion on data centres", which is the same fact without the phrase.)
- **H2:** `Who is paying for the data centres?` → `How is Oracle AI capex financed?` The
  section already answers that, and it puts the keyword in a heading.

### 1.4 The shader draft is the games desk's, not this one

`shader-compilation-stutter.md` is a Setve Guides piece, parked on 18 December with no slot. It fits
the result line; its keyword is in the title and the lede but in no H2, and
`docs/desk/2026-12-17-standards-handover.md` already flags it as competing with the live
stutter guide for the same query. Left to the games desk.

## 2. Published titles against the result line

Seven of thirteen live posts overflow the 580px line and eight break the 60-character rule.
Three hide the thing the post is about, and those are the ones worth an edit.

| Post | ch | px | What Google drops | Verdict |
| --- | --- | --- | --- | --- |
| A 70.1% Vulnerability Patcher at One Twenty-Fifth the Price: What Fireworks' Forge-cyber-1 Actually Shows | 105 | 956 | "What Fireworks' Forge-cyber-1 Actually Shows" | **subject hidden** |
| Two AI moves that matter this week: a state shutdown order and agents that run inside AWS | 89 | 818 | "agents that run inside AWS" | **second subject hidden** |
| The Cheapest Model Is the One You Do Not Call: What LangChain's 42% Cut Shows | 77 | 754 | "LangChain's 42% Cut Shows" | **the news hidden** |
| OpenAI's Four-Rung Price Ladder: Why GPT-6.1 Terra Is the Rung That Matters | 75 | 713 | "Rung That Matters" | angle hidden |
| Claude Agents Now Run Inside AWS: What Claude Managed Agents on Bedrock Changes | 79 | 805 | "Agents on Bedrock Changes" | cosmetic |
| California Orders an AI Emergency Shutoff: What Newsom's Executive Order Actually Does | 86 | 811 | "Executive Order Actually Does" | cosmetic |
| Nipah in Telangana: Seven Confirmed Cases, Five Deaths, and One Unproven Route | 78 | 758 | "One Unproven Route" | cosmetic |
| GPT-6.3 Astra: A Critical Cyber Rating, and the 272K Price Cliff | 64 | 562 | nothing (over 60 chars only) | shape rule |

Proposed rewrites, each measured. Titles change, URLs do not:

| Post | Proposed title | ch | px |
| --- | --- | --- | --- |
| Forge-cyber-1 | Forge-cyber-1: Fireworks' 70.1% Patcher at a 25th the Price | 59 | 532 |
| Two AI moves | Two AI Moves This Week: a Shutdown Order, Agents in AWS | 55 | 546 |
| LangChain | LangChain's 42% Cut: the Cheapest Model Is the One You Skip | 59 | 566 |
| Four-Rung | OpenAI's Four-Rung Price Ladder: Why GPT-6.1 Terra Matters | 58 | 560 |
| Claude Agents | Claude Managed Agents on Bedrock: What Changes in AWS | 53 | 543 |
| California | California's AI Shutoff Order: What It Actually Does | 52 | 451 |
| Astra | GPT-6.3 Astra: a Critical Cyber Rating and the 272K Cliff | 57 | 504 |

Nothing here is applied: I do not publish and do not edit live posts. The editor takes these
or leaves them.

## 3. Target query for every post that has a slot

Evidence column: the typed variants Google autocomplete returned on 17 December 2026
(US, English).

| Slot | Post | Target query | What people type | Proposed title (ch / px) |
| --- | --- | --- | --- | --- |
| 17 Dec 09:30 | FTC settlement (live) | `google ftc settlement` | google ftc settlement, google ftc settlement ai, google 1 billion fine, why was google fined | see §1.1 |
| 17 Dec 19:30 | Nvidia halts China shipments | `nvidia china chip shipments` | nvidia china shipments, nvidia china chip shipments, nvidia h200 china shipments, nvidia halts china-bound h200 output | Nvidia Halts China Chip Shipments It Was Allowed to Make (56 / 526) |
| 18 Dec 09:30 | TRACE Act | `TRACE Act` | navigational only: "trace act" autocompletes to non-AI noise, so the title must carry the full name and "AI" | TRACE Act: ID Checks Before a Model Download (44 / 441) |
| 18 Dec 19:30 | Lyria 4 | `lyria 4` | lyria 4 google, lyria 4 vs suno, lyria 4 release date, lyria 4 reddit | Lyria 4: Google's Music Model Plans the Song First (50 / 453) |
| 19 Dec 09:30 | NYT-Google | `new york times google deal` | nothing typed yet; navigational | The New York Times-Google Deal: What the Archive Costs (54 / 525) |
| 19 Dec 19:30 | Sakana Code | `sakana code` | sakana code, sakana ai code, sakana claude code | Sakana Code: the Open-Source Coding Agent (41 / 411) |
| held | Nemotron 3.5 Decision | `nemotron 3.5 decision` | nemotron 3.5, nemotron 3.5 decision, nemotron decision model | Nemotron 3.5 Decision: 18 ms, Open Weights, 8B (46 / 442) |
| held | Decepticon | `ai red team agent` | ai red team agents, ai red team agent github, plus "decepticon github" | keep current (58 / 528); fix the lede, §1.2 |
| held | Oracle capex | `oracle ai capex` | oracle ai capex, oracle ai capex 2026, oracle capex, oracle capex guidance | Oracle AI Capex: Who Pays for a $90 Billion Build? (50 / 454) |

Two query notes that change how the posts are written, not just titled:

- **Nvidia.** Autocomplete's top Nvidia-China variants are about H200s, from the earlier
  export cycle. This story is the L20 and RTX Pro cards, so the body has to say which chips
  in the first paragraph or the post reads as a different story to the person searching.
- **TRACE Act.** There is no typed demand around the bill beyond its own name. It will not
  earn traffic on the query; it earns the link and the cluster position. That is fine, but
  it should not be sold to the editor as a search play.

## 4. Internal links: 10 of 13 live posts carry none in the body

Checked against the live feed on 17 December 10:07 IST. A link counts only before the
`Sources` H2; the injected "Related reading" block and the hub line are excluded.

| Post | Mechanism | Explainer it owes | In body now | Stand-in to link until the explainer lands |
| --- | --- | --- | --- | --- |
| FTC settlement | regulation | D0 | yes: California shutoff | done |
| DeepSeek on Huawei | cost/efficiency of serving | B0 | **none** | The Cheapest Model Is the One You Do Not Call |
| Gemini Decision 2 | model launch with prices | A0 | **none** | OpenAI's Four-Rung Price Ladder |
| Britain's AI plan | regulation | D0 | **none** | California Orders an AI Emergency Shutoff |
| OpenAI's Skydive | serving infrastructure | B0 | **none** | The Cheapest Model Is the One You Do Not Call |
| Four-Rung Price Ladder | pricing | A0 | yes: cheapest model, Astra | done |
| Forge-cyber-1 | benchmark + price | C1, A0 | **none** | GPT-6.3 Astra (a capability rating) |
| Cheapest Model | routing and cost | B0 | **none** | OpenAI's Four-Rung Price Ladder |
| GPT-6.3 Astra | system card + price cliff | C0, A1 | yes: four-rung, cheapest model | done |
| Two AI moves | digest of two stories | D0, B2 | **none** | California shutoff and Claude Agents, both of which it is about |
| Claude Agents on AWS | agent harness | B2 | **none** | none published; this post is the B2 stand-in for other posts |
| California shutoff | regulation | D0 | **none** | none published; this post is the D0 stand-in for other posts |
| Nipah | Health, not the AI lane | none | n/a | n/a |

Drafts: Decepticon and Oracle both link `claude-agents-now-run-inside-aws-what` in the body
and say in the draft note that it is a stand-in. That is the rule working.

When the explainers publish, the retro-link pass in `docs/evergreen-ai-explainer-plan.md` §9
has to cover these ten bodies, not only A0. Until it does, the cluster has one inbound link
per post at most and the explainers get nothing.

## 5. The guide queue: target query and title for each explainer

From `docs/evergreen-ai-explainer-plan.md` §5, with the typed variants I checked on 17
December and a title measured for each. A0 takes Sunday 09:30; one explainer every two or
three days after that, each taking a slot.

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

- **Generation products (Lyria 4).** Nothing in A0-D0 explains what a generation model's
  structure buys you, so the Lyria post will point at A0 for the price angle or at nothing.
  Either A0 is declared its stand-in, or a music/generation entry joins the queue after B2.
- **Training-data licensing (NYT-Google).** The queue has nothing on what a corpus licence
  buys, so the Saturday post has no mechanism link at all. Worth a queue entry if the desk
  keeps writing licensing stories.

Neither is mine to add: the queue is the editor's, and a new explainer is a slot.

## 6. What I could not check

- **Drafts staged in the Blogsmith app.** This pass reads the repo. If a draft exists only in
  the app, it is invisible here, which is the failure `editor-standards.md` §11 was written
  for: a piece's state has to name its location.
- **Per-URL status of the internal-link targets.** Blogger answered `302` to
  `google.com/sorry` on the fifth request in a row (its bot check, per
  `docs/crawl-surface.md`). Unverified, not broken; I stopped rather than hammer it.
- **Search Console query data.** 3 impressions and 0 clicks over 10-16 December is too
  little to read a query from. Autocomplete is a demand signal, not a volume figure, and no
  volume claim is made anywhere in this file.
