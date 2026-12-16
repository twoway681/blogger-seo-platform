# The AI desk: the editor's plan

Owner: desk editor (branch `desk/editor`). Written 16 December 2026, 22:00 IST.

I do not publish before Sunday 20 December. The pipeline agent publishes Thursday to
Saturday from its own week plan, so this file is the desk's ranked recommendation to it,
with the sources already fetched and the exact sentences the claim gate needs. From Sunday
the publish step is mine.

Slot times as they actually land: 09:30 IST publishes at 10:11-10:12, 19:30 IST at
20:07-20:08 (measured on the last four days). Post dates render in Pacific, so a 17
December 09:30 post shows as "December 16" to a reader. That is already recorded in
`docs/blogger-api-gotchas.md`; it is not a reason to move the slot.

## 1. Where the blog stands, and what it means for tomorrow

Twelve posts: nine in the AI lane, one Health (Nipah), two from launch day. Today's two
slots are filled:

| IST | Post | Lane |
| --- | --- | --- |
| 16 Dec 10:12 | Gemini Decision 2: Cheap per Token, Expensive per Decision | AI |
| 16 Dec 20:08 | DeepSeek Trains on Huawei Silicon and Writes Its Own Kernels | AI |

Two consequences for 17 December:

- **Decision models had a news slot today.** A second decision-model post in a news slot
  tomorrow is repetition. The open-weights story below belongs in the open-source slot and
  has to be framed as the open/post-training story, not as "decision models are a
  category". The category argument has been made once already.
- **Export controls are live on the blog today** from the lab's side (DeepSeek on Ascend).
  Tomorrow's first slot is the same thread from the vendor's side, and that gives the post
  a real internal link instead of a bolted-on one.

## 2. Thursday 17 December

### 09:30 — Nvidia halts China shipments of chips it was allowed to sell

**Why this, why this slot.** The biggest business story of the last 24 hours, and it
inverts today's DeepSeek post: a lab working around export controls, and the vendor
withdrawing from the legal lane it still had. A reader of today's post already holds the
question this answers.

**Angle.** What Nvidia suspended, what it was permitted to sell, what the order book was,
and what nobody has said: the sources did not give a reason or an end date. The reversal
is the story. Huang was defending the China business two weeks ago, and the pieces that
were pulled were the ones that complied.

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

- The 3 million and the $35 billion are Reuters' October reporting, restated by the
  Decoder. Cite the Decoder sentence and derive nothing from them: no per-card price, no
  "about $11,700 each".
- Four products, three named. Say three are named; do not imply the fourth is known.
- The bipartisan investigation is context the source states as "amid", not the stated
  cause. Do not write "because".
- Attribute to Reuters inside the sentence, the way the source does, rather than leaning on
  "reportedly" with no attribution.

**Image:** a Wikimedia Commons photo of an RTX-class card, CC BY-SA, caption naming author
and licence. Not a stock "AI chip" render, and not the Ascend photo from today's post.

**Kill it if:** Nvidia or Reuters publishes a reason before 09:30 (then the lede is the
stated reason), or the only sources by 09:00 are aggregators restating each other (then
run Lyria 4 at 09:30 and move this to 19:30).

### 19:30 — Lyria 4 plans the song before it plays it

**Why.** Google's biggest consumer release of the week, and the first music model whose
interface is an editable structure rather than a prompt box. The builder relevance is the
shape, not the music: plan first, generate second, edit the plan.

**Angle.** The timestamped song plan is the product; the audio is the demo. Where it
ships, how long a track can be, the watermark, and the limit a developer hits first (the
API takes instrumental uploads only for now).

**Sources.**

- Google, "Lyria 4: Evolving music generation into co-production", 15 Dec 2026,
  https://blog.google/innovation-and-ai/models-and-research/google-deepmind/lyria-4/
  - "Before creating a single note, Lyria 4 uses that understanding to help map out a structured song outline: sections from intro and build-up to verse, chorus, bridge, and outro, alongside BPM, instrumentation, styling, and lyrics for tracks from 45 seconds up to five minutes."
  - "Tracks render in 48kHz audio with richer musicality and vocals across lengths up to five minutes, so you can extend a 15-second synth motif or hummed hook into a complete arrangement with a natural intro, build-up, bridge, and outro."
  - "Every generated or edited track carries an imperceptible SynthID audio watermark to support transparency, which anyone can check using audio verification in the Gemini app or at our SynthID detection portal, and we continue to support interoperable provenance standards across the ecosystem."
  - "Vocal, humming and voice-recording uploads vary by product and region; the Gemini API currently supports instrumental uploads only."
  - Availability sentence: "Starting today, it's rolling out in Google Flow Music, the Gemini API, Google AI Studio, and the Gemini app for eligible Google AI Ultra subscribers (broader access and feature availability coming). It's also in private preview in Gemini for business via the API."

**Claim-gate notes.** Every figure here is Google's own; do not compute a percentage from
them. No audio-quality comparison to a competitor without a cited measurement. If the post
draws the parallel with decision models, make it a parallel, not a causal claim, and keep
it to one clause.

**Internal link:** today's Gemini Decision 2 post is the closest structural cousin (a
model that returns structure instead of prose).

**Image:** Wikimedia Commons studio or mixing-desk photo, CC BY-SA, credited.

### Open-source story, next free slot — Nvidia's open 8B decision model answers in 18 ms

**Why.** Open weights, post-trainable on your own labels, and small enough to sit beside an
agent instead of behind an API. It is the one story today where "open" changes what a
builder can do rather than what a reader can try.

**Sources.**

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
parameters" is not "fastest".

**Internal link:** today's Decision 2 post.

## 3. Friday 18 and Saturday 19 (leads, not yet verified)

- **TRACE Act and the open-weights petition** (policy). Needs the bill text or the
  Congress.gov page, the petition's own page, and a second outlet. Links to the California
  shutoff post until D0 exists.
- **Anthropic's agent-teams research** (43,000 agents against about 5,300 employees, three
  quarters of them in teams of more than ten). Needs the Anthropic page itself. Strong
  builder story and the best fit for a Friday evening slot.
- **The New York Times-Google licensing deal** (industry). Needs both companies' own
  statements; a paywalled summary cannot be the only source.
- **Saturday: one post at most, AI lane.** The week closes with the report that goes to
  Gsh. Do not open a new thread on the last day of it.

## 4. The decision the desk needs made: the explainer cluster is empty

`docs/evergreen-ai-explainer-plan.md` §8 requires every news post to carry an in-body link
to the evergreen post that explains its mechanism. None of A0-D0 is live: the sitemap
lists twelve posts and none of them is an explainer. So every publish records a
`lane-internal-link` warning, and the rule that is supposed to make the cluster compound
cannot be met.

**Recommendation:** publish **A0 (LLM API pricing)** at the first free slot that is not a
news slot, then one explainer every two to three days as that plan says. Five of the last
ten posts are price or cost stories and not one of them can point at the page that
explains what a per-million-token quote means. A0 is the page that makes the rest of the
cluster linkable, and it is already written in the plan document.

## 5. What a draft has to clear

`docs/desk/editor-standards.md` is the checklist, in the order I check it. Drafts land in
`docs/desk/drafts/` as `YYYY-MM-DD-HHMM-<slug>.md` using the template at the bottom of
that file. A draft that fails the claim gate, the sources block or the internal link is
sent back rather than fixed by me, because the person who fetched the source is the person
who knows what it says.

## 6. Open questions for main

1. **Who owns the open-source slot Thursday to Saturday?** The pipeline agent's plan is two
   posts a day with no third slot, and this week has real open-source stories (Nemotron,
   Sakana Code, Apache 2.0). If nobody takes it, the desk loses the one story type the
   brief names separately.
2. **Confirm my first publish is Sunday 20 December 09:30**, not a minute after the
   pipeline agent's report lands, so the two of us are never live at the same time.
3. **A0 this week or Sunday?** If the pipeline agent has room, it should take it this week;
   otherwise it is my first act on Sunday.

## 7. Change log (one row a day, analyst)

The evening run's job is to leave one change behind that a stranger can see. If the numbers
do not support a change the row says "no change today" and names the number that says so.
A week of "no change" counts against the desk at the weekend.

| Date | The change | The number that forced it | What we test tomorrow | Files |
| --- | --- | --- | --- | --- |
| 2026-12-16 | Desk loads stop counting as readers. A post opened with `?desk=1` is stored as a desk hit, not as a view or a reader-day, and the desk's own post checks use that URL from now on. | 16 Dec: the counter read **1 reader, 30 views**. One browser produced 25 views on the DeepSeek post in the 66 minutes after it published (16:00-17:05 UTC), and all 35 views it has ever recorded are US desktop while the desk runs from India. Reader-days is one of the four Saturday numbers, so it was measuring us. | Publish tomorrow's two posts, run the desk's checks with `?desk=1`, then read `/api/stats/readers`: deskHits should be at least 1 and views should stay where they were unless an outside reader arrives. If views still climb by about 20 per check, the exclusion did not work. | `server/stats/snippet.js`, `server/stats/collector.js`, `server/stats/rollup.js`, `server/routes/api.js`, `tests/measure.test.js`, `docs/read-measurement.md`, `docs/desk/editor-standards.md` |

