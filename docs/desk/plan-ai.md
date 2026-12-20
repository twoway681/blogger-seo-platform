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

### Saturday 19 December: two committed, one sourced so far

**09:30 the TRACE Act.** Sourced, in hand.

**19:30 is open.** Two are committed because two a day is what Gsh was promised for the week,
and Saturday is inside that week. The second either lands by Friday 20:00 or Saturday reports
a miss.

The candidates, in the order they are being chased: the New York Times-Google deal (needs both
companies' own statements), then Sakana Code (needs the licence read off the repository), then
Oracle capex if its fixes hold. The 19:45 checkpoint tomorrow confirms which is actually
sourced; the 20:30 board picks one.

**If neither clears by 20:00**, Saturday runs one post and the report says plainly that the
second slot was missed for want of a sourced story. That is a miss, not a policy, and the desk
does not treat one post as the plan; it also does not invent a roundup to fill the gap. The
week-one report is read by someone who will notice which of those two it was.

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
| 17 Dec (instruction, not the day's numeric change) | Not a number: main's report that the games desk wrote one piece twice because a draft staged in the app was invisible to the rest of the desk | A piece's state must name its location: repo path, app draft with "staged in the app, not in the repo", or a plan brief with no draft | `docs/desk/editor-standards.md` §11 | Two people writing the same story from the same sources, with the duplicate invisible until it publishes |
| 16 Dec (analyst, carried over) | 16 Dec: the counter read 1 reader-day and 30 views, one browser produced 25 views on the DeepSeek post in the 66 minutes after it published (16:00-17:05 UTC), and all 35 views it has ever recorded are US desktop while the desk runs from India | Desk loads stop counting as readers: a post opened with `?desk=1` is stored as a desk hit, not a view or a reader-day | `server/stats/snippet.js`, `server/stats/collector.js`, `server/stats/rollup.js`, `server/routes/api.js`, `tests/measure.test.js`, `docs/read-measurement.md`, `docs/desk/editor-standards.md` | Reader-days is one of the four Saturday numbers and it was measuring the desk's own page loads. Deployed and verified live: `/api/stats/readers` reports `deskHits` separately, so the desk's checks add desk hits and leave views alone |
| 16 Dec | 6 of 12 posts indexed; 1 live post carrying Google's verdict "Redirect error" while a direct request returns 200; 3 impressions and 0 clicks in 10-16 Dec | A live-URL check inside the hour of every publish: status code, the page's own canonical, and Google's verdict recorded in the day's review; a verdict that contradicts the live page goes to main the same day | `docs/desk/editor-standards.md` §9 | A post Google cannot crawl can look perfect in the publish response; the desk had no step between publishing and the analyst's next-day capture |

| 17 Dec | 17 Dec: the counter read 47 views and 6 readers, and the platform's own change log says the beacon only started pointing at this app at 19:00 IST and the country on every event is the cloud browser's - so all 47 are our own instrumentation and the 5 reader-days reported for 15-16 Dec are void | Reader-days counts only the beacon's clean window (from 2026-12-17T15:30Z); anything earlier is listed as instrumentation, never as readers; the scoreboard row carries the clean-start timestamp, and nobody tests the counter by posting to `/api/measure` | `docs/desk/scoreboard-ai.md`, `docs/desk/reviews/2026-12-17.md`, `docs/desk/editor-standards.md` §12 | The desk was reporting an audience that was itself, twice over: its own page loads and its own calls to the endpoint. Reader-days is one of the four Saturday numbers |
| 18 Dec | 18 Dec: the clean counter window held 0 events in 29.5 hours, and a labelled `?desk=1` load of the Decepticon post in a real browser left no event at all (deskHits 0 a minute later) - the collector flushes at 20 events or after 45 s, and a serverless instance freezes first | Reader-days is recorded as `not instrumented`, never as 0, until the counter passes a proof of life: every capture opens one post with `?desk=1` and reads `deskHits` back within a minute, and a failed proof is written into the review with its reason | `docs/desk/scoreboard-ai.md`, `docs/desk/reviews/2026-12-18.md`, `docs/desk/editor-standards.md` §13 | A zero from an instrument that cannot write reads as "nobody came", which is the one thing the desk must never tell itself |
| 18 Dec (second row, correction) | 18 Dec, 22:57: the clean-window read returned 0 events while the unfiltered read showed 2 desk hits on the same day - `rollup()` was comparing a date-only `day` (`2026-12-18`) against a full timestamp (`2026-12-18T15:00:00Z`), and as strings the date sorts first, so the boundary day was always dropped | The window bounds are cut to their date before comparison, so a `since` timestamp includes its own day | `server/stats/rollup.js`, `tests/measure.test.js` | The clean-window read is how the desk measures readers from now on; a bound that silently drops a whole day would have under-reported every reader the day they arrived. Code only: nothing changes until it is deployed |
| 19 Dec | 19 Dec: the week closed with 3 impressions and 0 clicks from 14 posts, and the only query that ever earned an impression was phrased as a search ("california emergency procurement cybersecurity software ai", 2 impressions) while every focus keyword that week was a phrase the desk composed | Every draft carries `keyword_source`: the exact query a reader would type and the evidence somebody types it (a Search Console query we appeared for, a Google suggest entry, or a Trends line), recorded beside `focus_keyword`; a draft without it does not run | `docs/desk/editor-standards.md` §14, `docs/desk/reviews/2026-12-19.md` | Ten of eighteen URLs are indexed, so the pages are not missing - they are titled for a search nobody makes. The keyword was the one input nobody checked |
| 20 Dec | 20 Dec: `/api/readers` reported 3 events and `store: redis` where it held 79 events in Blob last night - the counter moved store and the week's per-day history did not follow, so 15-19 December now exist only in this scoreboard | The scoreboard is the archive: every entry records the store the numbers came from, and a reader-day figure is never recomputed retroactively from the live endpoint - a day's number is written once, from that day's read, and stands | `docs/desk/scoreboard-ai.md`, `docs/desk/reviews/2026-12-20.md` | The one number the two desks are compared on had no durable record; a store migration silently erased a week of it, and the only copy left was a markdown file |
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
