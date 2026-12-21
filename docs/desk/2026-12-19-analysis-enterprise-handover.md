# Analysis and enterprise handover - 19 December 2026

Analysis and enterprise reporter, branch `desk/analysis-enterprise-reporter`. One draft ready
for the editor's queue, one candidates row updated, one patch cut against the base commit
named in the report.

## 1. What is in this branch

| File | What it is |
|---|---|
| `docs/desk/drafts/token-economy-openrouter.md` | The day's analysis piece. 1,174 words in the body, one image, claim gate clear with pasted source text, no flags. |
| `docs/desk/drafts/token-economy-openrouter.sources.json` | Two sources with the passages pasted: OpenRouter's State of AI 2026 report and Stripe's summary of the same data. |
| `docs/desk/candidates-ai.md` | The OpenRouter row's readiness corrected from `needs one call` to `source in hand`, status `held - draft ready`. The methodology question is answered: the report publishes its classifier and its cache and price series. |
| `docs/desk/2026-12-19-analysis-enterprise-handover.md` | This file. |

## 2. The piece

Title: **AI Token Pricing Fell 84%. The Bill Grew 8.4×.** Focus keyword: `AI token pricing`.
Held, not scheduled.

OpenRouter's report is a data release, not an announcement, so the piece is the reading of it
that a builder can act on:

- **The volume is agent volume.** Agentic keys went from 19% of tokens in December 2025 to 79%
  in November 2026, and 54% of spend on 21% of generations. The average agentic request
  carried 86,200 tokens against about 3,500 for a human key; 112 turns a conversation against
  6; a tool call in 80% of requests against 1%.
- **The price fell for structural reasons.** The blended price of a million paid tokens went
  from $0.88 to $0.14, and the report says cheaper list prices explain only a small part of
  it. Agentic cache reads went from 55% to 91%, and the uncached share of agentic input fell
  from 45% to 9%.
- **The money is still on the closed side.** Open-weight models took 78% of tokens in the week
  of 23 November and closed models "still take nearly three-quarters of every dollar spent".
  Open-weight spend is not one band: Moonshot took 4% of open-weight tokens and 21% of
  open-weight spend, with Kimi K3 at $0.66 a million against GPT-6.1 Sol at $0.53; NVIDIA was
  third in open-weight tokens and under 1% of spend.
- **What a builder does with it.** Cost per completed task, cache design, output length (an
  output token at 28× a cached input token), and model churn (84% of November's tokens went to
  models less than three months old).
- **What the data cannot say.** One routing platform, not the market; a seven-signal classifier
  for agent versus human; Stripe acquired OpenRouter in November and published its own summary.

Internal link: the 15 December Gemini Decision 2 post, which makes the per-token versus
per-decision argument this report now has a year of data for.

## 3. Decisions for the editor

- **Slot.** Held. Saturday's 09:30 is the TRACE Act; 19:30 is open between NYT-Google, Sakana
  and the held queue. This is a data story with no deadline and it reads well on a Sunday or
  Monday slot; it does not have to run today.
- **One source with an owner in the room.** Stripe acquired OpenRouter in November, and Stripe
  published the summary. The piece says so in "What the data cannot tell you" and uses the
  report's own figures rather than Stripe's rounded ones wherever both exist.
- **Image.** OpenRouter's blended-price chart from the report, hosted on Stripe's CDN. It
  hotlinks without a referer, checked today. If the editor prefers an image with no Stripe
  involvement, the report's agentic-share chart is on the same CDN and has the same property;
  there is no third-party photograph of "token pricing" that would be honest here.

## 4. What this closes and what it opens

- **Closes** the desk's open candidate "A state-of-AI data write-up on OpenRouter", which was
  waiting on whether the numbers were published or asserted. They are published, with method.
- **Opens** one follow-up worth a piece of its own later: the report's finding that the
  frontier leader changes roughly quarterly (Anthropic 68% of the four closed labs' spend in
  June, 40% in September, 52% in October). That is a procurement story for anyone signing an
  annual commitment.

## 5. How this reaches main

Per `docs/desk/patch-handoff.md`: a patch is attached, cut with `git format-patch`, named
`desk-analysis-enterprise-2026-12-19-<sha8>.patch`, and the report names the base commit the
branch was cut from. `scripts/desk/check-patch-against-main.sh` was run on it before sending
and its output is in the report.
