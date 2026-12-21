# The AI desk: the editor's plan

Owner: desk editor. Written 16 December 2026, 22:00 IST; updated 22:05 after main's answers.

I do not publish before **Sunday 20 December 09:30**. The pipeline agent holds the trigger
and owns the repo and the push; these files reach it through main as attachments, and my
commits stay local. From Sunday the publish step is mine.

Two rules that shape the whole plan, settled by main on 16 December:

- **Two slots a day, 09:30 and 19:30 IST, and nothing else publishes.** The owner's words,
  16 December: do not spam blogs, stick to schedule. So a piece publishes because it has a
  slot, never because it is ready, and there is no third piece in a day - not a news extra,
  not an explainer, not a correction. If the desk produces more than two publishable pieces
  in a day, the extra goes to the held queue in §3 and waits for a slot. A queue is a good
  sign; a third publish is the thing the owner is telling us not to do.
- **An open-source story wins one of the two slots, it does not get its own.** Thursday to
  Saturday the 19:30 slot is settled each day between the strongest news story and the
  strongest open-source story. An open-weights model beats a thin news pick; it does not beat
  a major release. From Sunday, if the desk has enough open-source material to justify a
  third post a day, that goes to main and then to Gsh as a change to his rule. Nobody adds it
  unilaterally.
- **A0 publishes Sunday before the 09:30 news post** (see §4), so the internal-link rule is
  satisfiable from that day forward. Not written this week: the week's slots are news.

Slot times as they land: 09:30 IST publishes at 10:11-10:12, 19:30 IST at 20:07-20:08,
measured over the last four days. Post dates render in Pacific, so a 17 December 09:30 post
shows as "December 16" to a reader. That is recorded in `docs/blogger-api-gotchas.md` and
is not a reason to move the slot.

## 0. The newsroom: continuous research, a board at 20:30, a morning that executes

The owner's structure, 17 December: reporters work the beat through the day, the board decides
in the evening, the morning carries the decision out. The morning scan stopped being the
thing that chooses the day.

### Continuous research, all day, both reporters

One shared list: `docs/desk/candidates-ai.md`. Every candidate found during the day is
appended there with the story, the primary source and its publication date, why it matters to
a builder, what is still unverified, and its readiness (`source in hand`, `needs one call`,
`needs a document`). Appending is cheap, so append first and judge at the board. A candidate
whose only source is another outlet's summary is `needs one call` at best, and a candidate
with no primary source at all says so in that column rather than being left out.

### The board, 20:30 IST every evening

Editor chairs; both reporters, standards and SEO sit. Input is `candidates-ai.md` as it
stands at 20:30. Output is recorded in this plan, in the next day's section:

- what runs at **09:30** and **19:30**, and why each pick beat the alternatives;
- **three or four candidates rejected**, each with the reason;
- standards' veto, in one line, if it uses one;
- SEO's search intent for each pick, in its own words.

Constraints the board works inside: two slots a day and no third publish, the held queue for
anything publishable that does not fit, and Saturday's sourcing deadline at Friday 20:00 so
the board that evening can pick from sourced candidates rather than hopes.

### The queue rule for same-day drafts

A draft written for a same-day slot does not publish until a standards read has happened on it.
Standards runs the extra reads at **09:15** for the 09:30 slot and **18:45** for the 19:30 slot,
because a piece written after the 08:00 run has had nothing read it - which is how a wrong month
reached a live page on 17 December, in the FTC piece written after 08:00 and published at 09:59.

If the read blocks, **the slot is missed rather than the block shipped.** A missing slot is
reported as a miss with the block that caused it; a blocked claim published is a correction on a
live page, which costs more.

### The morning meeting, 07:45 IST

It executes the board's call; it does not re-decide. Its work:

1. Confirm each pick still stands against anything published overnight. If one has died, say
   so and take the next candidate the board ranked - never invent a new story at 07:45.
2. Run the live-URL check on yesterday's posts (editor-standards §9).
3. Produce the day's one change from the analyst's evening review (see §7).
4. Report to main by 08:45 with the two slots, the change, and anything queued.

### The scan, as a tool rather than a ritual

Reporters use these through the day; the morning uses them once to check what broke
overnight. Twenty minutes is still the budget for a full pass.

| Source | Endpoint | What it is good for |
| --- | --- | --- |
| Hacker News front page | `https://news.ycombinator.com/` | What developers are arguing about now; points and age are in the text |
| Techmeme | `https://www.techmeme.com/` | The industry's front page, with the original outlet named in each line |
| Google Trends, daily searches | `https://trends.google.com/trending/rss?geo=US` and `?geo=IN` | Consumer search spikes; weak signal, checked because it is cheap |
| r/LocalLLaMA | `https://www.reddit.com/r/LocalLLaMA/top.json?t=day&limit=6` | Open-weights and practitioner reaction; `limit=6` because a larger response truncates |
| r/MachineLearning | `https://www.reddit.com/r/MachineLearning/top.json?t=day&limit=6` | Research and benchmark reaction |

`old.reddit.com` answers 403 to a fetch and the `.rss` paths 404; the `.json` endpoint with
`limit=6` is the one that works. Scores rank items; they are not evidence.

**The rule that keeps this from making the blog worse.** Trending is an input, not the story.
A viral item that cannot be traced to a primary source does not run, and a big release beats a
big thread every time. If a pass turns up nothing better than the board's picks, the review
says so in one line: a scan that always changes the plan is chasing.

### Trial run, 16 December 22:15 (so the procedure is proven before it is relied on)

- **Hacker News:** the top AI item is a Google image-model launch at 804 points, seven
  hours old. It launched on 8 December, so the thread is a week-old release getting a second
  wind. Surfaced, rejected as news: a thread is not a release. A second item, a state-of-AI
  data write-up on openrouter.ai at 286 points, is a real candidate for a data story and is
  held for verification.
- **Techmeme:** the front item is a New York Times report about Nvidia's chief executive's
  congressional testimony. It is a legal and personal story, not a product story, and it is
  off this desk's beat. Surfaced, rejected.
- **r/LocalLLaMA:** a bill that would hold open-weight developers liable for damages at 689
  points, which the plan did not have. Held: it needs the bill text before it can compete
  with the TRACE Act for Friday's policy slot.
- **Google Trends:** daily consumer searches, no AI-term spike worth a slot.
- **Verdict:** the plan stands for Thursday; Friday's policy slot gains one candidate to
  verify. That is what a scan that works looks like: one real lead, one rejection with a
  reason, and nothing invented.

### 17 December, 07:45-07:58 IST

- **Techmeme:** the FTC ordering Google to pay $1 billion over Gemini being switched on by
  default for children, with schools able to pick a Search without AI mode. Surfaced, taken:
  it replaces both of the plan's Thursday picks because it is today's news and bigger than
  either.
- **Hacker News:** unchanged from the night before. Nano Banana 3 still on top at 804 points
  (launched 8 December), a Donald Knuth lecture thread at 628, a state-of-AI data write-up at
  286. Surfaced, none taken: two are threads and one is a week old.
- **r/LocalLLaMA:** a long thread arguing the SAFE AI Act is a de facto ban on open-weight
  models because the original developer stays liable for a third party's fine-tune. Held:
  the argument needs the bill text read, not a quote of a quote, and it is the CLAIM Act's
  neighbour rather than today's news.
- **r/MachineLearning:** a technical thread on transformer memory and recurrence. No story.
- **Google Trends, India:** cricket, weather, an IPO, state news. Nothing AI.
- **Verdict:** one story taken, and it changed both slots. This is the first scan that earned
  its twenty minutes rather than confirming the plan.
## 1. Where the blog stands, and what it means for tomorrow

Twelve posts: nine in the AI lane, one Health (Nipah), two from launch day. Today's two
slots are filled:

| IST | Post | Lane |
| --- | --- | --- |
| 16 Dec 10:12 | Gemini Decision 2: Cheap per Token, Expensive per Decision | AI |
| 16 Dec 20:08 | DeepSeek Trains on Huawei Silicon and Writes Its Own Kernels | AI |

Two consequences for 17 December:

- **Decision models had a news slot today.** A second decision-model post in a news slot
  tomorrow is repetition. The open-weights story below is framed as the open and
  post-training story, not as "decision models are a category". That argument has been
  made once already.
- **Export controls are live on the blog today** from the lab's side (DeepSeek on Ascend).
  Tomorrow's first slot is the same thread from the vendor's side, and that gives the post a
  real internal link instead of a bolted-on one.

## 2. Thursday 17 December

Approved by main on 16 December as Nvidia at 09:30 and Lyria 4 at 19:30. The 17 December
morning scan changed that, and this is the version to publish: **the FTC settlement at
09:30, the Nvidia halt at 19:30**. Lyria 4 moves to Friday 19:30; the open-source story goes
to the held queue. Main approved the change in the same message that set the two-slot rule,
by requiring the scan to be able to displace the plan when it finds something bigger.

### 09:30 — the FTC makes Google pay $1 billion over Gemini switched on by default for children

**Why this slot.** The 17 December scan found it on Techmeme at 07:50 and it is bigger than
either pick the plan had: a record children's-privacy penalty, and an order that changes
what a default AI feature may be for under-13 users and inside schools. It is the day's
story, not a story.

**Angle.** What the proposed order requires, in its own words, with the complaint's
allegations kept separate from the order's terms: the $1 billion penalty, Search Web mode
that parents and schools can choose, a parental on/off for Gemini, deletion of children's
data collected through Gemini, and a bar on charging more to families or schools that pick
the non-AI search. Then the builder consequence: defaults, consent and an off switch are
now the terms of shipping an AI feature to minors.

**The precision that must not be lost:** the FTC filed a complaint and a **stipulated final
order**, and its own note says stipulated orders have the force of law when approved and
signed by the district judge. So the post says "the proposed order requires" and not
"Google must now". That distinction is the difference between reporting and overclaiming.

**Sources.** Paste the sentence carrying each figure into `sources[].text`.

- FTC, press release, 16 Dec 2026,
  https://www.ftc.gov/news-events/news/press-releases/2026/12/ftc-will-require-google-pay-record-1-billion-settle-charges-it-violated-childrens-privacy-law
  - "Google will pay a record $1 billion to settle Federal Trade Commission charges that the company turned its super intelligence-powered Gemini chatbot and search services on by default without clearly notifying or obtaining the parents' consent—despite promises that parents could control their children's access."
  - "The $1 billion penalty is the largest amount ever obtained for a violation of the Children's Online Privacy Protection Rule."
  - "The proposed order also requires Google to provide a version of its search service that does not include any SI-powered chatbot modes to users under the age of 13."
  - "Requires Google to make available a control for parents and schools that allows them to provide children with Google Search Web mode, a version of Google Search that does not include any Gemini-powered chat services and also prohibits Google from charging higher prices or otherwise retaliating against parents or schools who choose Google Search Web mode"
  - "Requires the company to provide parental controls that allow parents to turn Gemini on and off"
  - "The Commission vote authorizing the staff to file the complaint and stipulated final order was 2-0."
- Reuters, "Google to pay $1 billion, let schools opt out of AI mode in FTC settlement", 16
  Dec 2026,
  https://www.reuters.com/business/google-pay-1-billion-let-schools-opt-out-ai-mode-ftc-settlement-2026-12-16/
  - Use it for the school-deployment effect and the comparison to earlier COPPA settlements. Do not use it for the order's terms; the FTC text owns those.
- Google's own statement: look for one before writing. If there is none in the sources read,
  the post says so in one line rather than implying silence means agreement.

**Claim-gate notes.**

- "Alleged" for the complaint, "requires" for the order, and the judge-approval caveat in
  the first three paragraphs.
- The $1 billion and "largest ever" are the FTC's own figures and claim; attribute them in
  the sentence. No arithmetic on the penalty (no per-child, no per-year).
- The 2-0 vote is a vote by the Commission, not a court ruling.
- "SI" is the FTC's abbreviation in its own text. Quote it as it appears, or write AI in
  the desk's own sentence; never silently edit inside quotation marks.

**Image:** Wikimedia Commons photo of a child at a laptop or a school computer room, CC
BY-SA, credited, alt describing the picture.

**Internal link:** the California emergency-shutoff post, which explains what a regulator
can order versus what a legislature must pass.

**Kill it if:** Google's own statement contradicts a term in the order (then the post is the
correction, and it is still worth running), or the only readable version of the order is a
secondhand summary.

### 19:30 — Nvidia halts China shipments of chips it was allowed to sell

**Why this, why this slot.** The biggest business story of the last 24 hours, and it
inverts today's DeepSeek post: a lab working around export controls, and the vendor
withdrawing from the legal lane it still had. A reader of today's post already holds the
question this answers.

**Angle.** What Nvidia suspended, what it was permitted to sell, what the order book was,
and what nobody has said: the sources gave no reason and no end date. The reversal is the
story. Huang was defending the China business two weeks ago, and the pieces pulled were the
ones that complied.

**Focus keyword:** nvidia china chip shipments. Title inside 30-60 characters.

**Internal link:** today's DeepSeek post,
https://blogsmithai.blogspot.com/2026/12/deepseek-trains-on-huawei-silicon-and.html

**Sources.** Fetch each one and paste the sentence that carries the figure into the
payload's `sources[].text`; a link alone will not pass.

- The Decoder, "Nvidia halts shipments of four US-compliant AI chips to China", 15 Dec
  2026, https://the-decoder.com/nvidia-halts-shipments-of-four-us-compliant-ai-chips-to-china/
  - "The halt affects four products, including the L20, RTX Pro 5000 and RTX Pro 6000D, Reuters reports, citing two people familiar with the matter."
  - "Nvidia also canceled planned December shipments of the new RTX Pro 5500 and scrapped plans for rack systems with 256 of the cards, whose combined computing power would have exceeded US limits."
  - "ByteDance, Alibaba and Tencent had ordered more than 3 million of these cards in total, worth more than $35 billion."
  - "The sources didn't say why Nvidia suspended shipments or how long the halt would last."
- CNBC / Reuters, "Nvidia halts China shipments of several AI chips that meet U.S. export
  rules: Reuters", 15 Dec 2026,
  https://www.cnbc.com/2026/12/15/nvidia-halts-china-shipments-of-ai-chips-that-comply-with-us-export-rules-sources-say.html

**Claim-gate notes.**

- The 3 million and the $35 billion are Reuters' October reporting, restated by the Decoder.
  Cite the Decoder sentence and derive nothing from them: no per-card price, no "about
  $11,700 each".
- Four products, three named. Say three are named; do not imply the fourth is known.
- The bipartisan investigation is context the source states as "amid", not the stated
  cause. Do not write "because".
- Attribute to Reuters inside the sentence, the way the source does, rather than leaning on
  "reportedly" with no attribution.

**Image:** a Wikimedia Commons photo of an RTX-class card, CC BY-SA, caption naming author
and licence. Not a stock "AI chip" render, and not the Ascend photo from today's post.

**Kill it if:** Nvidia or Reuters publishes a reason before 09:30 (then the lede is the
stated reason), or the only sources by 09:00 are aggregators restating each other (then run
Lyria 4 at 09:30 and move this to 19:30).

## 3. The rest of the week

The 19:30 slot is settled each day between the strongest news story and the strongest
open-source story. The assignments below are my picks, not a lock: if a bigger release lands
during the day, it takes the slot and the pick moves back a day.

### The board's decision, 17 December 20:30: Friday 18 December

| Slot | Post | Why it beat the alternatives |
| --- | --- | --- |
| 09:30 | Decepticon, the open-source AI red-team agent (draft revised and unblocked tonight) | The strongest open-source story of the day by the desk's own numbers - 2,614 stars in 24 hours, the biggest mover on GitHub's daily list - and the only Friday candidate with a draft that exists, is sourced and has had its two blocks cleared. The open-source story has to win a slot, and this is the one that can. |
| 19:30 | Lyria 4 plans the song before it plays it | The week's major release after the FTC: a new Google model shipping in four products on day one. Brief and sources are in this file; it needs a draft written tomorrow morning. |

Rejected, with the reason:

1. **TRACE Act** - a brief with no draft, and the SEO desk's finding is that it has no typed demand beyond its own name ("trace act" autocompletes to non-AI noise). It earns cluster position, not readers, so it does not take a slot on a day with two stronger candidates. It moves to Saturday's candidates.
2. **Oracle capex** - draft ready, but the consequence for a builder is indirect, and it went through two standards runs with blocks (head-1, img-4) before tonight's fixes. Held.
3. **Nemotron** - still in the held queue. Lyria is the bigger release by the desk's rule.
4. **The CLAIM Act** - needs a peg (a hearing, a vote, a co-sponsor) before it is a news post.

Standards: no veto line filed for the two picks. The blocks that were open tonight are fixed in the drafts, not waived: Decepticon's first-person singulars and its star-reading wording, and Oracle's caption claim and lane-link sentence.

SEO intent, from `docs/desk/seo.md` §3: Decepticon serves `ai red team agent` (typed variants "ai red team agents", "ai red team agent github", "decepticon github"); Lyria 4 serves `lyria 4` ("lyria 4 google", "lyria 4 vs suno", "lyria 4 release date").

### Medium as a topic source, from 21 December for a week

Gsh's instruction, 20 December: Medium becomes a topic source for AI Pulse, for one week.

- **Each morning, look at what is actually being read on Medium in AI** - posts with real
  engagement, not the newest - and pick subjects worth covering.
- **Write our own piece on that subject from primary sources**, exactly as now.
- **Take the topic, never their text, their framing or their numbers.** Every claim traces to a
  primary source or it does not go in. Much of what is on Medium is AI-written and wrong, so a
  Medium post is a signal that a subject has an audience, not evidence about the subject.
- **Two posts a day, same slots.** The scan is folded into the morning meeting, not a separate
  pass. A day it produces nothing worth writing is reported as a thin day, not padded.

The scan's output goes into `candidates-ai.md` like any other candidate, with the Medium post's
engagement as the "why it matters to a builder" evidence and the primary source named separately.
An item whose only source is the Medium post is not a candidate; it is a lead.

### Sunday 20 December: the board's call for the first day of the new slots

**09:00 - The Decision Tax, first instalment.** Already written and checker-clear
(`docs/desk/drafts/decision-tax-instalment-1.md`). It wins its slot on the one thing the blog has
that no other outlet does: a number we measured, on a fixed set, with the raw file published. It
also opens the daily measured slot, which is the arrangement Gsh chose today, so the first day
should show what that looks like rather than describe it.

**19:00 - A0, the LLM API explainer.** The explainer cluster has been empty since the plan was
written and A0 opens it; it also carries the measured cost-per-decision figures, which makes it a
news piece with a primary-document bar rather than a survey. It reads the API docs and the pricing
page directly.

**Rejected for tomorrow, with the reason:**

- **Lyria 4** - dead. The draft never arrived and the piece has now missed two slots; a third
  assignment would be a fourth promise to the same piece.
- **A TRACE Act follow-up** - no new development since the bill was read on 19 December; the piece
  published today carries everything the record has.
- **The Nvidia export thread** - a third consecutive day on one thread. The kill switch ran Friday
  and Oracle runs Saturday; a third would be the desk talking to itself.
- **NYT-Google and Sakana Code** - still unsourced. Neither company's own statement has been read
  and the repository licence has not been read, so neither can take a slot tomorrow.

**SEO intent.** The Decision Tax serves "cost per decision", which the piece carries in an H2 and
in its description; the phrase's typed demand has not been measured, so the piece is built to be
found by the query it answers rather than on an assumption about volume. A0 serves "llm api
pricing" and "how to use an llm api", both of which the SEO desk has already flagged as typed.

**Standards' veto.** None stated for either piece. Oracle's read landed at 18:52 and cleared with
two fixes, both made before publish.

### Monday 21 December: the board's call

**09:30 - Decision Model Latency: 118 ms, Whatever You Send.** Monday's rotation slot, already run
and already written (`docs/desk/drafts/latency-vs-length.md`, checker clear). It wins on being a
measured negative result - latency does not move with input length at these sizes - which is the
kind of finding that only exists because we ran it.

**19:30 - Mistral 5 Nano and Flash.** Mistral published both models on 17 December
(https://mistral.ai/news/mistral-5/), with release notes in its own documentation. It takes the
news slot on main's call, and it reads as a primary-document piece: the announcement and the
release notes rather than TechCrunch's account of them. A0 is the lane link, since the explainer
now explains what those models' token prices buy.

**Rejected for tomorrow, with the reason:**

- **TinkerBench** (the Medium lead): the lab release and the Apache-2.0 repository have not been
  read. It is the strongest candidate for Tuesday, not a piece that can be written from a Medium
  post's summary of it.
- **NYT-Google** - still unsourced; neither company's own statement has been read.
- **Sakana Code** - still unsourced; the repository licence has not been read.
- **A TRACE Act follow-up** - no new development since the bill was read on 19 December.

**Held queue:** TinkerBench, ready when the release is read; the Nemotron 3.5 Decision piece,
queued since 17 December.

**SEO intent:** the latency piece serves "decision model latency", carried in an H2 and the
description; the Mistral piece serves "mistral 5" and "mistral nano", which are typed. Neither
volume has been measured, so both titles answer the query rather than betting on it.

**Standards' veto:** none stated for either.

### The daily measurement, and the weekly series

Gsh overruled the weekly cadence on 19 December (via main, 13:46): **one of the two daily posts
must be built on numbers we measured ourselves.** From Sunday 20 December the morning post is the
measured one and the evening post is the news one. **The slot times are 09:30 and 19:30** (main's
routing, 21 December): Setve Guides owns 09:00 and 19:00, and AI Pulse owns 09:30 and 19:30. The
v19 entry below records 09:00 and 19:00 from the 19 December wording; the routing correction in
v23 supersedes it for everything the desk schedules. The weekly series continues alongside,
because a consistent series is worth having.

The rotation, one week ahead, each run cheap enough to do in a morning meeting:

| Day | What it measures | The number it produces | Run time | Cost at list prices |
| --- | --- | --- | --- | --- |
| Sun 20 | The Decision Tax, baseline: 150 items, both arms | cost per 1,000 correct decisions, accuracy, median latency | 5-10 min (chat arm throttles) | $0.008 |
| Mon 21 | Latency against input length, decision arm only | median latency by message-length quartile | 2 min | $0.002 |
| Tue 22 | Confidence calibration | accuracy above and below confidence 0.90, and the share of items in each | 2 min | $0.002 |
| Wed 23 | Abstention band | accuracy when items in a 0.40-0.60 band abstain, and how many that is | 2 min | $0.002 |
| Thu 24 | Question type: yes/no against a choice question with an "unsure" option, same 150 items | accuracy and cost of each question type | 3 min | $0.003 |
| Fri 25 | Break-even price | the input-price ratio at which the two arms tie, on our measured tokens | 1 min (arithmetic on the week's run) | $0 |
| Sat 26 | The weekly series: full baseline again | week-over-week delta in accuracy, cost and latency | 5-10 min | $0.008 |

**Cost.** Every run is on the free tier, so the cash cost is nothing; the figures above are what
the same run would cost at the paid list prices read on 19 December, which is the number the
pieces publish. A week of daily runs is under five cents.

**The constraint, stated now rather than discovered on a bad morning.** The chat arm's free-tier
throttle is unpredictable (0.5 to 4 seconds per item, measured), so it appears only on Sunday and
Saturday, and in small slices if a weekday piece needs it. Days 2 to 5 are re-analyses of the same
150 items, which is legitimate and finite: the rotation needs a second item set by about day ten,
and the candidate is a set of tool-routing decisions we author and publish, so a reader can check
the labels as well as the answers.

**The second item set is ready, not promised.** `docs/desk/comparison/items-tools.json`: 60
tool-routing decisions we wrote, each labelled by one of six published rules (search the web,
calculate, create a calendar event, send an email, read a named file, or none because something
the tool needs is missing). A reader can disagree with a label and name the rule they think
applies, which is the point of authoring the labels instead of borrowing a corpus. First baseline
run on 19 December: 56 of 60 correct, 285 tokens per decision, median 122 ms, $0.0285 per 1,000
decisions at list prices, and the four misses recorded in `results-tools-2026-12-19.json` - two
of them the same failure, a calendar action with a relative time.

**If a morning's run cannot finish**, the 09:30 slot takes the next day's measurement from the
rotation and the plan says which one moved, rather than publishing a piece without its number.

### The recurring measurement: The Decision Tax

Cadence settled by Gsh on 19 December (via main, 13:45): **two news posts a day stays, plus the
measured piece once a week.** The rule that narrows to, and it replaces the earlier "every piece
carries a number we produced", which would have cut the posting rate:

- **The weekly piece is built entirely on numbers we produced.** That is The Decision Tax, and it
  is the thing that makes this blog different from the outlets it reads.
- **The daily news posts stay sourced, and their standing bar is the primary document, not the
  press release.** Read the filing, the pricing page, the announcement itself; cite the outlet
  only for what the outlet alone has.
- **The harness and the series continue as planned.**

The asset that makes that possible is the comparison harness. It becomes a weekly published
measurement rather than a one-off piece:

- **Same 150 items every week** (public SMS Spam Collection, seed 20261217, SHA-256
  `91582147bdb4d6fb90f5f4c1505d3070a4b4344317f0bc37db2b8bd2f73f72ba`), so the series is
  comparable week to week.
- **Two arms**: Gemini Decision 2 on the Decisions API as a typed yes/no question, and the
  cheapest current chat model asked for JSON. If either model or price changes, the instalment
  says so and the series notes the break.
- **Published each time**: accuracy, tokens per decision, cost per 1,000 decisions and per 1,000
  correct decisions at dated list prices, median and p95 latency with the retry waits called out,
  and the raw responses as a file a reader can re-run.
- **Cadence: weekly, Sunday 19:30**, the slot the blog already has. The next run starts
  immediately after an instalment publishes, so the series is always one run ahead of the piece.
- **First instalment: Sunday 20 December 19:30**, on the run of 19 December: decision 146/150
  (97.3%), chat 145/150 (96.7%), $0.0158 against $0.0400 per 1,000 correct decisions, median
  124ms against 546ms.

A0 keeps Sunday 09:30 and carries the measured cost-per-decision numbers, which is what an
explainer about API pricing should carry. Oracle publishes tonight as the last piece without a
self-produced number, on main's call.

### Saturday 19 December: both slots decided at 18 December 20:30

**09:30 is the desk's first durable answer page, if the AI Studio session clears.** The
reproducible comparison (cost per completed decision, a decision model against a chat model, 150
fixed items, raw responses published) is the one piece on this desk a competitor cannot rewrite
from the same press release, because it is a measurement we ran rather than a summary we wrote.
The harness is written and syntax-checked; the wall is onboarding on a fresh session, which gets
one attempt on Saturday morning. If it clears, this takes the slot with the measured numbers. If
it does not, the slot does not wait: **09:30 is the TRACE Act**, sourced and in hand, a bill
summary that will not earn readers but is honest and in the lane. The fallback is stated here in
advance so Saturday morning is not a decision under time pressure.

**19:30 is Oracle.** "Oracle AI Capex: Who Pays for the $110 Billion Deferral?", 1,458 words,
five pasted sources, both of this morning's blocks fixed (the title names the $110 billion the
release proves, and the lede attributes the $15.7 billion facility to Semafor with the 10-Q's
undrawn fact). It also passes all three of the §7b checks the kill switch's 79 exposed: a
`search_description` of 140 characters with the keyword in it, the keyword in the H2 "How is
Oracle AI capex financed?", and a first sentence of 138 characters, inside the 145 the snippet
cuts at.

**Why Oracle and not the export thread again.** The kill switch published on Friday 19:36, so
Saturday's 19:30 is two days after Nvidia's halt post rather than a third day of one thread. The
capex arithmetic does not decay the way a "rule in the next couple of weeks" does, which is
exactly the reason main moved the kill switch to Friday in the first place.

**A0 keeps Sunday 09:30** (main, 19 December). The fallback did not trigger, so nothing moves:
the comparison takes the first free slot after Sunday morning, which is Sunday 19:30 or Monday
09:30, whichever the board can give it. The explainer is evergreen and does not yield its slot
to a piece that is still half-measured.

**The alternatives, if either pick fails.** The New York Times-Google deal needs both companies'
own statements and neither has been read; Sakana Code needs the licence read off the repository.
Both are one call each and neither is sourced, so neither is a Saturday plan. They are the
candidates for Sunday and Monday. Oracle failing would mean a miss rather than a substitute,
because nothing else is sourced to the standard the slots require.

**What a miss looks like.** Saturday runs one post and the report says plainly that the second
slot was missed for want of a sourced story. That is a miss, not a policy, and the desk does not
treat one post as the plan; it also does not invent a roundup to fill the gap. The week-one
report is read by someone who will notice which of those two it was.

### Friday 09:30 — the TRACE Act would put ID checks on model downloads (moved to Saturday)

**Why.** A bill introduced a week ago that changes who can download a model, and an open
letter against it published today. Policy that lands on builders, with a primary text to
quote instead of a summary of a summary.

**Angle.** What the bill actually requires, in its own words; what stage it is at (one
committee referral, nothing more); and what the pushback is, described as a nonprofit's
petition with no signatories listed at the time of writing. Do not report the petition as a
movement, and do not report the bill as a rule.

**Make the bill-not-rule distinction structural:** it belongs in the first three sentences,
not in a disclaimer at the end. A reader who stops after the lede must not come away
thinking model downloads are about to require ID.

**Sources.**

- Congress.gov, H.R.11301, TRACE Act, 119th Congress, introduced 9 December 2026,
  https://www.congress.gov/bill/119th-congress/house-bill/11301/text
  - Purpose line: "To require covered platforms to collect and maintain registration information from users who upload or download certain artificial intelligence models, agents, and tools, and for other purposes."
  - The requirement, Sec. 2(a): "Not later than 1 year after the date of the enactment of this Act, the Secretary, acting through the Office of Information and Communications Technology and Services, shall require a covered platform to collect (before a user may upload or download a covered model) and maintain the following information:"
  - Downloader data, Sec. 2(a)(1): "With regard to a downloader of a covered model, the name, country, affiliation, and verified email and phone number, and payment information (if applicable)."
  - Uploader data, Sec. 2(a)(2): "With regard to an uploader of a covered model— (A) for an individual, a government ID; and (B) for an organization— (i) documentation of the legal formation or registrat..." (read the rest of the clause before quoting it).
  - Status line: "House - 12/09/2026 Referred to the House Committee on Energy and Commerce."
- The Open Intelligence Foundation, petition page, read 16 December 2026,
  https://openintelligence.foundation/petition/
  - "The TRACE Act would require online platforms to collect personal identifying information from individuals uploading or downloading designated foreign-origin AI models and their derivatives."
- One second outlet for the petition's launch (webpronews.com or chipdispatch.com, 16
  December 2026). Read one; do not cite three that share a source.

**Claim-gate notes.** "1 year" is the bill's own deadline for the Secretary to require the
collection, not a compliance date for platforms; write the trigger clause with it. No counts
of signatories, downloads or affected models: none of the sources prints one.

**Internal link:** the California emergency-shutoff post until D0 (executive order vs law)
is live; that is the piece that explains why an introduced bill is not a rule.

**Kill it if** the bill text differs from the summaries (read Sec. 2 in full first), or if
the only coverage of the petition is one aggregator rewriting another.

**One addition from the 16 December trend scan.** The same week produced a second bill that
matters more to developers than the ID checks do: the CLAIM Act (H.R.11312, S.5886),
introduced 9 December by Reps. Trahan and Balint and Sens. Blumenthal and Schiff, referred to
House Judiciary, which per the sponsors "gives people harmed by autonomous AI agents a path
to recovery by holding developers responsible for what their models do". Give it one
clearly separated paragraph with its own citation (Congress.gov H.R.11312 plus the sponsor's
release, https://trahan.house.gov/news/documentsingle.aspx?DocumentID=3878), and do not join
the two bills with a "because" or a "which means": they are two separate facts from two
separate texts, and the claim gate is right to block a sentence that welds them. A reader
who cares about download ID checks also needs to know liability moved the same week; that is
why it is in, and it is not the lede.

**The condition on that paragraph (main, 16 Dec):** it earns its place or it does not go in.
It has to tell the reader something the lede does not and carry its own consequence for a
builder, in its own citation. If it reads as an afterthought - there because I read the bill
that day - cut it from this post and let the planned piece below carry it when it has a peg.

### Friday 09:30 — Decepticon, the open-source AI red-team agent

The draft is `docs/desk/drafts/decepticon-red-team-agent.md`, revised tonight: the
first-person singulars are gone and the star-reading sentence now says which reading it means.

**Kill condition, and its shape:** an independent run of the XBOW set that contradicts the
project's own numbers rewrites the piece - it does not get patched with a caveat. The
benchmark is the project's own, labelled as such, and a contradictory independent result
changes what the story is.

### Friday 19:30 — Lyria 4 plans the song before it plays it

Moved here from Thursday 19:30, which the FTC settlement took. Still the week's major
release: a new Google model shipping in four products on day one.

**Angle.** The timestamped song plan is the product; the audio is the demo. Where it ships,
how long a track can be, the watermark, and the limit a developer hits first (the API takes
instrumental uploads only for now).

**Sources.**

- Google, "Lyria 4: Evolving music generation into co-production", 15 Dec 2026,
  https://blog.google/innovation-and-ai/models-and-research/google-deepmind/lyria-4/
  - "Before creating a single note, Lyria 4 uses that understanding to help map out a structured song outline: sections from intro and build-up to verse, chorus, bridge, and outro, alongside BPM, instrumentation, styling, and lyrics for tracks from 45 seconds up to five minutes."
  - "Tracks render in 48kHz audio with richer musicality and vocals across lengths up to five minutes, so you can extend a 15-second synth motif or hummed hook into a complete arrangement with a natural intro, build-up, bridge, and outro."
  - "Every generated or edited track carries an imperceptible SynthID audio watermark to support transparency, which anyone can check using audio verification in the Gemini app or at our SynthID detection portal, and we continue to support interoperable provenance standards across the ecosystem."
  - "Vocal, humming and voice-recording uploads vary by product and region; the Gemini API currently supports instrumental uploads only."
  - Availability: "Starting today, it's rolling out in Google Flow Music, the Gemini API, Google AI Studio, and the Gemini app for eligible Google AI Ultra subscribers (broader access and feature availability coming). It's also in private preview in Gemini for business via the API."

**Claim-gate notes.** Every figure here is Google's own; do not compute a percentage from
them. No audio-quality comparison to a competitor without a cited measurement. If the post
draws the parallel with decision models, make it a parallel, not a causal claim, and keep it
to one clause.

**Internal link:** the Gemini Decision 2 post is the closest structural cousin (a model that
returns structure instead of prose).

**Image:** Wikimedia Commons studio or mixing-desk photo, CC BY-SA, credited.

### Saturday — both slots, sourced by Friday 20:00

Saturday runs two posts. Seven days at two a day is what Gsh was promised and what
Saturday's report is measured against, so an empty slot is a broken commitment, not an
honest note. The sourcing deadline is **Friday 20:00**, not Saturday morning.

The two candidates with the shortest distance to a source, both read on Friday:

1. **09:30 - the New York Times-Google licensing deal.** Read Google's own announcement and
   the Times' own statement. If only one side has published, the post reports that side and
   says the other has not commented; it does not lean on a paywalled summary.
2. **19:30 - Sakana Code**, the open-source coding agent, read off the GitHub repository for
   the licence, the release and what the core actually is, with the company's release post
   as the second source. If the licence does not read clean off the repository, it does not
   run.

If by Friday 20:00 either is unsourced, the desk says so that evening with the option it
would take, and main decides whether a story outside the AI lane fills the slot. The desk
does not discover the gap on Saturday morning.

Anthropic's agent-teams research (43,000 agents against about 5,300 employees, three
quarters of them in teams of more than ten, as of October 2026) stays the spare: it needs
Anthropic's own page read before it can be assigned, and a digest summary is not a source.

### Planned pieces, not yet slotted
**The CLAIM Act: who pays when an agent causes harm.** H.R.11312 and S.5886, introduced 9
December by Reps. Trahan and Balint and Sens. Blumenthal and Schiff, referred to House
Judiciary. The sponsors' claim is that it gives people harmed by autonomous AI agents a path
to recovery by holding developers responsible for what their models do. The contested part
is the treatment of open-weight models: a downstream modifier's liability, and who counts as
a developer, is where this will be fought.

- Sources to read before it can be assigned: the bill text on govinfo
  (https://www.govinfo.gov/content/pkg/BILLS-119hr11312ih/xhtml/BILLS-119hr11312ih.html),
  the sponsor's release
  (https://trahan.house.gov/news/documentsingle.aspx?DocumentID=3878), and one critical
  reading of the open-weight safe harbour so the post is not the sponsors' summary with a
  byline.
- Peg that makes it a news post rather than an explainer: a committee hearing or markup, a
  vote, a companion bill gaining co-sponsors, or a court case that turns on the same
  question.
- Not this week. It does not take a slot from Thursday's or Saturday's picks.

### The held queue

Pieces that are publishable but have no slot. They wait here, in date order, and a piece
leaves this table only by taking a slot. A row that has been here more than a week is either
killed or rescheduled, and the change log says which.

| Piece | Ready since | Why it is held | Next free slot |
| --- | --- | --- | --- |
| Nvidia's open 8B decision model (Nemotron 3.5 Decision) | 17 Dec | Lost Thursday 19:30 to the FTC settlement and Friday 19:30 to Lyria 4; both are bigger releases by the desk's own rule | Sunday 19:30 at the earliest |
| Oracle AI capex (draft ready) | 17 Dec | Indirect builder consequence, and two standards blocks (head-1, img-4) cleared tonight; not dropped, queued | next free slot after Saturday |

### Queued: Nvidia's open 8B decision model answers in 18 ms

Fully sourced and waiting, so it can take a slot without being re-researched. Open weights,
post-trainable on your own labels, small enough to sit beside an agent instead of behind an
API: the one story this week where "open" changes what a builder can do rather than what a
reader can try.

- NVIDIA Technical Blog, "NVIDIA Nemotron 3.5 Decision Brings Fast, Accurate Decisions to
  AI Agents", 15 Dec 2026,
  https://developer.nvidia.com/blog/nvidia-nemotron-3-5-decision-brings-fast-accurate-decisions-to-ai-agents/
  - "Decision models reached over 20% of all requests on OpenRouter from mid-September to late October 2026."
  - "On the Decision Index, Nemotron 3.5 Decision's median latency is about 18 ms per decision on one NVIDIA RTX PRO 6000, the lowest of any model with 5 billion to 10 billion parameters."
  - Partner results, if used, are vendor-run and must be labelled once: SAP answered 98.7% of 4,062 held-out decisions; Thoughtworks ran its checks in 0.48 seconds per message against 14.2 seconds; CrowdStrike reports a 15% relative accuracy gain at roughly one-fifth of the compute; Docusign moved F1 from 66.5 to 82.2; Plurai from 37.6 to 52.3; WRITER by 17 points.
- Hugging Face model card,
  https://huggingface.co/nvidia/NVIDIA-Nemotron-3.5-Decision-8B-NVFP4 — read the licence
  name off the card before writing it; do not write "Apache 2.0" from memory.

**Claim-gate notes.** 18 ms is a median on one RTX PRO 6000, from a leaderboard the vendor
runs on. Keep "median" and the chip in the sentence. "Fastest model with 5 to 10 billion
parameters" is not "fastest". **Internal link:** the Gemini Decision 2 post.

### Held, with reasons

- **The New York Times-Google licensing deal**: a paywalled summary cannot be the only
  source.
- **Sakana Code** (open-source coding agent, Apache 2.0 core): the licence needs reading off
  the GitHub repository rather than a blog summary, and it only earns a slot if it is the
  open-source pick of its day.
- **Apple Intelligence with Qwen in China**: a product-rollout story with no primary
  document read yet, and it needs a China-market source that is not a rewrite.

## 4. The explainer cluster is empty, and A0 opens it on Sunday

`docs/evergreen-ai-explainer-plan.md` §8 requires every news post to carry an in-body link
to the evergreen post that explains its mechanism. None of A0-D0 is live: the sitemap lists
twelve posts and none of them is an explainer. So every publish records a
`lane-internal-link` warning, and the rule that is supposed to make the cluster compound
cannot be met.

**Decided (main, 16 Dec; revised by the owner's no-spam rule):** A0 takes Sunday's **09:30
slot** as that slot's post, and Sunday 19:30 is a price, cost or routing story that links it.
There is no pre-slot publish, so Sunday is two posts like every other day. Then one explainer
every two to three days, each one taking a slot rather than being added beside one.
Consequence worth planning for: the explainer days are days the blog does not run a news
piece in that slot, so they go on days when the news pick is thin rather than days when it
is strong.

## 5. What a draft has to clear

`docs/desk/editor-standards.md` is the checklist, in the order I check it. Drafts land in
`docs/desk/drafts/` as `YYYY-MM-DD-HHMM-<slug>.md` using the template at the bottom of that
file. A draft that fails the claim gate, the sources block or the internal link goes back to
whoever wrote it, because the person who fetched the source is the person who knows what it
says.

## 6. Open questions

All three from the first version are answered:

1. ~~Who owns the open-source slot?~~ No third slot this week; it competes for 19:30. A
   third post a day is a change to Gsh's rule, proposed through main, and only from Sunday
   onwards and only if the material justifies it.
2. ~~First publish?~~ Sunday 20 December 09:30, with A0 before it.
3. ~~A0 this week?~~ Sunday, not this week.

Settled and on the record:

- **The Health lane.** A Health story does not take an AI slot. Nipah was a one-off.
- **Saturday's two slots** are sourced by Friday 20:00 (§3), with the escalation path to
  main if either candidate fails.

## 7. The daily change log

One row per day, per the owner's standing instruction of 16 December: the desk gets better
every day, and the proof is a file that changed. Rows are never edited after the day; a change
that turns out wrong is reverted by a later row that says it was.

The contract, in full here so this section stands on its own: the analyst's evening review
(`docs/desk/reviews/YYYY-MM-DD.md`, written by 21:00 IST) supplies, per post, the slot and
URL, the SEO score at publish, impressions, clicks, CTR and average position with the date
range those numbers cover, one sentence on what underperformed with the figure in it, and what
the numbers cannot yet say. Each figure carries a status from the report's vocabulary
(`measured`, `measured zero`, `no data yet`, `partial (fresh)`, `not instrumented`, `not
applicable`, `manual read`, `no source`). From that, one change to the desk's machinery,
committed the same day with the problem it solves. If the numbers do not support a change, the
row says "no change today" and gives the number that says so. A status report, a plan, "we
will focus more on X", or a restated existing rule does not count. The longer version, when it
lands on main, is `docs/desk/daily-review.md`.

| Date | The number that drove it | The one change | File changed | Problem it solves |
| --- | --- | --- | --- | --- |
| 19 Dec | 150 items on the chat arm at the free tier's real pacing of one request every 4 to 17 seconds is 12 to 40 minutes, against the 2 minutes the design assumed: the run finished 35 of 150 before the cutoff, and the decision arm finished all 150 in under a minute | A measurement run is sized to the slowest arm's request budget, not the fastest: the run's pacing is recorded with its numbers, the arm that throttles is run in sittings of about 30 items, and no slot is promised to a measurement until both arms have completed once | `docs/desk/comparison-brief.md` §6, `scripts/desk/comparison-run.mjs` (`--arm`, `--slice`, `--pace-ms`) | The design sized 150 items to the tightest daily quota and ignored the per-minute rate, which is the limit that actually binds; the piece nearly went to a slot half-measured |
| 18 Dec (instruction, not the day's numeric change) | Not a number: standards read `docs/desk/drafts` on main at 18:45 and found no kill-switch or Oracle draft and the old Oracle title, because every draft this week lived only on the editor's local branch | Drafts reach main as `desk-aip-<date>-<sha8>.patch` with the base commit named, applied by the platform agent; main's `docs/desk/drafts` is the source of truth and the folder the desk writes into | `docs/desk/editor-standards.md` §10c | A draft that exists on one box is not a record: it cost a piece its review window and nearly tonight's slot, and "fixed" was reported about a file nobody else could read |
| 18 Dec | 10 of 13 live posts carried no in-body link to the piece explaining their mechanism (77%); 3 impressions and 0 clicks all week | The in-body mechanism link becomes a publish gate, not a checklist line: no post publishes without it, and while no explainer is live the link goes to the stand-in the plan names, said in the draft note | `docs/desk/editor-standards.md` §6 | A rule that produced a 77% miss rate was advice, and the blog's crawl and reader paths both depend on that link existing |
| 17 Dec (instruction, not the day's numeric change) | Not a number: main found four posts with damaged bodies tonight, two of them because a description sentence was written into the opening paragraph instead of the field | The live-URL check now verifies fields as served: title, byline, canonical and description, read off the page rather than off the publish response | `docs/desk/editor-standards.md` §9 | A field is not set until the served page shows it; the publish response looked clean on every one of those posts |
| 17 Dec (instruction, not the day's numeric change) | Not a number: main's report that the games desk wrote one piece twice because a draft staged in the app was invisible to the rest of the desk | A piece's state must name its location: repo path, app draft with "staged in the app, not in the repo", or a plan brief with no draft | `docs/desk/editor-standards.md` §11 | Two people writing the same story from the same sources, with the duplicate invisible until it publishes |
| 16 Dec (analyst, carried over) | 16 Dec: the counter read 1 reader-day and 30 views, one browser produced 25 views on the DeepSeek post in the 66 minutes after it published (16:00-17:05 UTC), and all 35 views it has ever recorded are US desktop while the desk runs from India | Desk loads stop counting as readers: a post opened with `?desk=1` is stored as a desk hit, not a view or a reader-day | `server/stats/snippet.js`, `server/stats/collector.js`, `server/stats/rollup.js`, `server/routes/api.js`, `tests/measure.test.js`, `docs/read-measurement.md`, `docs/desk/editor-standards.md` | Reader-days is one of the four Saturday numbers and it was measuring the desk's own page loads. Deployed and verified live: `/api/stats/readers` reports `deskHits` separately, so the desk's checks add desk hits and leave views alone |
| 16 Dec | 6 of 12 posts indexed; 1 live post carrying Google's verdict "Redirect error" while a direct request returns 200; 3 impressions and 0 clicks in 10-16 Dec | A live-URL check inside the hour of every publish: status code, the page's own canonical, and Google's verdict recorded in the day's review; a verdict that contradicts the live page goes to main the same day | `docs/desk/editor-standards.md` §9 | A post Google cannot crawl can look perfect in the publish response; the desk had no step between publishing and the analyst's next-day capture |

A row with a change and no number is not a row. A row saying "no change today" carries the
number that made a change indefensible, and counts against the desk at the weekend.

## 8. How this file is updated

This is the standing plan, not a daily document. The morning meeting changes only the day
ahead plus Saturday, and every change is recorded in the log below with the reason, so the
attachment main reads shows what moved rather than a rewritten plan.

| Version | When | What changed |
| --- | --- | --- |
| v1 | 16 Dec 22:00 | First plan: Thursday's three candidates with sources, Friday and Saturday as leads. |
| v2 | 16 Dec 22:05 | Two-a-day rule settled: no third slot, open-source competes for 19:30. Lyria 4 takes Thursday 19:30, Nemotron Friday 19:30. A0 opens the explainer cluster on Sunday before 09:30. TRACE Act sourced for Friday 09:30. |
| v3 | 16 Dec 22:12 | Saturday is two posts, sourced by Friday 20:00: NYT-Google at 09:30, Sakana Code at 19:30, Anthropic as spare, escalation to main if either fails. Bill-not-rule distinction moved into TRACE Act's first three sentences. This log added. |
| v4 | 16 Dec 22:20 | Trend scan added as the first step of every morning meeting, with the working endpoints and the input-not-story rule (§0), plus a trial run: one lead held (open-weight liability bill), two rejections with reasons, plan unchanged for Thursday. |
| v5 | 16 Dec 22:25 | The scan's lead is identified and held: the CLAIM Act, H.R.11312/S.5886, the same week's liability bill. It goes into Friday 09:30 as one separated paragraph beside the TRACE Act, not as a second post and not as a join. Saturday unchanged. |
| v6 | 16 Dec 22:30 | The CLAIM paragraph gets a condition: it earns its place or it is cut. The CLAIM Act is written down as a planned piece with the sources to read and the peg it needs, so the find is not lost when the paragraph is cut. |
| v7 | 16 Dec 22:40 | The owner's daily-improvement instruction becomes a mechanism: `docs/desk/daily-review.md` sets the analyst's evening numbers and the one-change rule, and §7 carries the daily change log with 17 December pending. |
| v8 | 16 Dec 22:45 | Owner's no-spam rule: two slots a day at 09:30 and 19:30 and nothing else, ever; extra publishable pieces wait in the held queue. A0 therefore takes Sunday 09:30 rather than publishing before it, and Sunday is two posts, not three. |
| v9 | 17 Dec 08:00 | Morning scan took the FTC's $1 billion Google settlement for Thursday 09:30; Nvidia China halt moved to 19:30; Lyria 4 to Friday 19:30; Nemotron to the held queue. First daily change recorded (§7): the live-URL check in editor-standards §9. |
| v10 | 17 Dec 09:55 | The desk becomes a newsroom: continuous research into `docs/desk/candidates-ai.md`, an evening board at 20:30 that picks the next day's two slots with reasons and rejections, and a 07:45 morning that executes the call instead of deciding it. Two-a-day cap and the held queue unchanged. |
| v11 | 17 Dec 20:30 | The board's first decision: Friday is Decepticon 09:30 and Lyria 4 19:30. TRACE Act moves to Saturday's candidates (no draft, no typed demand), Oracle held, Nemotron stays queued. Both picks' standards blocks cleared in the drafts, not waived. |
| v11 | 17 Dec 10:05 | Section 7 made self-contained (the review contract is written out there, not only in a file main has not got), and the analyst's 16 December desk-hits row restored with its measured figures as a second 16 December row. |
| v12 | 18 Dec 19:55 | Saturday rewritten to what is actually decided: 09:30 the measured comparison if the AI Studio session clears, TRACE Act if it does not; 19:30 Oracle. The kill switch moved to Friday and published at 19:36, so the two contradictory "19:30 is the kill switch" paragraphs are gone, and NYT-Google and Sakana move to Sunday and Monday as unsourced candidates rather than Saturday plans. |
| v13 | 19 Dec 08:10 | The AI Studio wall cleared on a fresh session: terms accepted, a free key created in a new Cloud project of its own, no billing. The decision arm of the comparison has run (150 items, 146 correct, 97.3%, zero output tokens, median 124ms); the chat arm is throttled by the free tier to about one request every four to five seconds, so it needs a second sitting. Saturday 09:30 is TRACE if the comparison is not at the bar by 09:00, and A0 moves to Sunday 19:30 if the comparison takes the Saturday slot. |
| v14 | 19 Dec 08:12 | A0 keeps Sunday 09:30; the comparison waits for Sunday 19:30 or Monday 09:30, whichever the board gives it. The chat arm gets its second sitting in the next run and the result is held until the piece can be written against it. |
| v15 | 19 Dec 08:15 | The day's change: a measurement run is sized to the slowest arm's request budget, recorded with its pacing, run in sittings; no slot is promised to a measurement until both arms complete once. Saturday 09:30 is the TRACE Act draft, written 08:12. |
| v16 | 19 Dec 09:10 | The read window is fixed and a missed read never costs a slot: a draft in by 08:00 gets a verdict by 09:00, hard; if no verdict by 09:05 the desk's own read against the same bar stands, the piece publishes on its slot, and standards audits the served page afterwards and can force a correction. |
| v17 | 19 Dec 13:45 | The recurring measurement exists: The Decision Tax, weekly at Sunday 19:30, same 150 items, both arms, raw responses published, next run started the moment an instalment goes live. From 20 December no piece runs without a number we produced; Oracle tonight is the last exemption on main's call; A0 keeps Sunday 09:30 and carries the measured numbers. |
| v18 | 19 Dec 13:50 | Gsh settled the cadence: two news posts a day plus the measured piece once a week. The earlier "no piece without a number we produced" is withdrawn - it would have cut the posting rate he did not ask to cut. The weekly piece is entirely ours; the daily posts keep their sources and their standing bar becomes the primary document rather than the outlet that covered it. |
| v19 | 19 Dec 13:50, corrected 21 Dec 09:25 | **Corrected entry.** The owner's message at 19 December 13:45:45 backs one measured post a day rather than a weekly one; his words were that not a single post was based on numbers and that it should do so daily. The slot times written into this entry on 19 December, 09:00 and 19:00, were the desk's own inference from that message and not his words: he named no time. They are superseded by v23. The Decision Tax continues as the weekly anchor, and a seven-day rotation of cheap morning runs sits under it, with the run time and the list-price cost written down for each day. |
| v20 | 19 Dec 20:45 | The board records Sunday: 09:00 The Decision Tax first instalment, 19:00 A0. Lyria marked dead after missing twice; TRACE has no new development; the export thread does not run a third day; NYT-Google and Sakana stay unsourced. No standards veto on either pick. |
| v21 | 20 Dec 11:15 | Medium becomes a topic source for a week: each morning, what is actually being read there in AI, then our own piece from primary sources. Topic only - never their text, framing or numbers. Folded into the morning meeting; a thin day is reported as thin. |
| v22 | 20 Dec 20:40 | Monday: 09:00 the latency measurement, 19:00 Mistral 5 Nano and Flash from Mistral's own announcement and release notes. TinkerBench held for Tuesday until its release is read; NYT-Google, Sakana and a TRACE follow-up rejected with reasons. |
| v23 | 21 Dec 09:20 | The slot times are corrected: AI Pulse owns **09:30 and 19:30**, Setve Guides owns 09:00 and 19:00 (main's routing, checked against the scheduler). This supersedes the times in v19, which are also corrected there. Monday's pieces take 09:30 and 19:30, every check time moves with them, and the served-page check runs after each publish rather than at the old hour. |
