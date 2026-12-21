---
slot: held - ready 19 Dec 2026, 08:50 IST; the editor's held queue assigns the slot
title: AI Token Pricing Fell 84%. The Bill Grew 8.4×.
focus_keyword: AI token pricing
labels: AI
sources: 2 fetched 19 Dec 2026, passages pasted in token-economy-openrouter.sources.json
claim_gate: passes locally; every figure is quoted from a pasted passage
internal_link: https://blogsmithai.blogspot.com/2026/12/gemini-decision-2-cheap-per-token.html - the post that makes the per-token versus per-decision argument; stand-in, no explainer page is live
image: OpenRouter's blended-price chart from the State of AI 2026 report, 2000x1000, hotlinked from images.stripeassets.com
word_count: 1174 in the body; the checker counts the whole file
kill_if: OpenRouter retracts or revises the report's figures before the slot, or a second platform publishes data that contradicts the price-per-token series
subject: OpenRouter's State of AI 2026 report on token volume, agent traffic and AI token pricing
image_subject: OpenRouter's line chart of blended price per million paid tokens falling through 2026 to 0.14 dollars
---

**OpenRouter moved 3.13 quadrillion tokens through 209 billion requests in the year to 30 November 2026, and its own report puts the blended price of a million paid tokens down 84%, from $0.88 to $0.14. The bill did not fall with it: paid tokens grew 52-fold and paid spend grew 8.4-fold over the same months. The token economy now runs on agents, and the unit price has stopped being the number that tells you what it costs.**

![OpenRouter's line chart titled Blended price per 1M tokens fell 84% in 2026, starting near 0.88 dollars in January, stepping down through the year and ending at 0.14 dollars in late November, with the OpenRouter logo at the bottom left.](https://images.stripeassets.com/fzn2n1nzq965/64PH5GxDeVFljOjqF4ay8Z/71c277469386bfab34cb663fe1298983/updated-price-image.png)

Image: OpenRouter, the blended-price chart from its [State of AI 2026 report](https://openrouter.ai/state-of-ai/2026), also published in [Stripe's summary of the same data](https://stripe.com/blog/analyzing-quadrillions-of-tokens-processed-on-openrouter-2026). The line is weekly spend per million paid tokens from January to November 2026, and the label at its end reads $0.14.

## What do 3.13 quadrillion tokens show?

Volume first. In the first week of December 2025 the platform processed 5.4 trillion tokens; in the last full week of November 2026 it processed 250 trillion. Total tokens rose 25-fold over the year, from 127 trillion to 3.13 quadrillion, while spend rose 9-fold ([OpenRouter, State of AI 2026](https://openrouter.ai/state-of-ai/2026)). Nearly half of the year's tokens arrived in its last eight full weeks.

The composition changed more than the volume. In December 2025, API keys the platform classifies as agentic carried 19% of tokens. By November 2026 they carried 79% of tokens and 54% of spend, on 21% of request generations. The report dates the crossover to 6 February 2026, "the first day agents used more tokens than humans", and puts the agent-to-human token gap at 8.3-fold in the week of 23 November.

Agents also spend tokens differently. In October, the average agentic request carried 86,200 tokens against about 3,500 for a human key, agentic keys averaged 112 turns per conversation against 6, used a tool in 80% of requests against 1%, and left a median 8.5 seconds between requests against 47. Input made up 99% of agentic usage in October. An agent sends its earlier work back to the model at every step.

That is the mechanism behind our 15 December post on [Gemini Decision 2](https://blogsmithai.blogspot.com/2026/12/gemini-decision-2-cheap-per-token.html): a model that is cheap per token can be expensive per decision, and the bill follows the decision.

## Why is the price falling?

The blended price of a million paid tokens fell 84%, from $0.88 in the first full week of January 2026 to $0.14 in the week of 23 November. OpenRouter says cheaper list prices explain only a small part of that. The bigger drivers are how models are used.

Caching is the largest. In the week of 1 December 2025, 55% of agentic input tokens were read from cache; by the week of 9 November, 91% were, and the uncached share of agentic input fell from 45% to 9%. Human keys moved from 20% to 27% over the same period. The report puts an uncached input token at nearly 8× the cost of a cached one, and an output token at 28×. An agent that re-reads its own work is a caching problem before it is a pricing problem.

The mix moved too. Agentic keys paid $1.00 per million tokens against human keys' $0.82 in the week of 5 January; by the week of 9 November they paid $0.12 against $0.41. Agent traffic also got cheaper than human traffic. It is the traffic that caches.

## Who pays for the tokens?

The tokens are open-weight; the dollars are not. Open-weight models took 73% of tokens in the week of 9 November and 78% by the week of 23 November, up from 31% in the first week of December 2025. But the report says closed-weight models "still take nearly three-quarters of every dollar spent on OpenRouter", and open-weight models hovered near 10% of spend through March before reaching 29% in July, when Moonshot's Kimi K3 took 8% of all spend in a week.

Within the open half, the spread is wide enough to be a warning about treating "open" as a price band. DeepSeek took 46% of open-weight tokens and 31% of open-weight spend. Moonshot took 4% of open-weight tokens and 21% of open-weight spend. A million tokens on Kimi K3 averaged $0.66, more than OpenAI's GPT-6.1 Sol at $0.53. NVIDIA was third in open-weight tokens and under 1% of spend, with Nemotron 3 Ultra averaging less than a penny per million tokens. Seven of the ten largest open-weight labs by tokens are based in China, and together they accounted for 83% of open-weight tokens over the year and 87% in the last eight weeks.

On the closed side, the frontier is a race with a quarterly leader. Anthropic held 68% of spend across the four closed frontier labs in June; GPT-6 Astra took 15% of their spend in September and narrowed it to 40% against OpenAI's 39%; Opus 5.5, at $4 per million input and $20 output against Astra's $10 and $50, put Anthropic back at 52% in October, with OpenAI at 27%.

## What does this mean for a builder's bill?

Four things, all of them visible in the data.

Cost per completed task is the number to manage, not cost per token. An agent that averages 112 turns and re-reads its context will dominate a bill that a per-token price suggests is small.

Cache design is a pricing decision. The gap between 55% and 91% cache reads is the difference between paying for the same instructions dozens of times and paying for them once.

Output tokens cost far more than input, and reasoning was 59% of agentic output in October. A harness that asks for a longer answer is choosing a higher price.

And the model you pick will be replaced under you: 84% of November's tokens went to models less than three months old, and the platform averaged about 1.8 new models a day in 2026.

## What the data cannot tell you

This is one platform's view. OpenRouter is a routing layer, not the market: the traffic that goes through it is traffic that chose to be routed, and the report gives shares rather than absolute revenue. The agent and human labels come from a seven-signal classifier applied to API keys, scored 0.5 or above for agentic and below 0.25 for human, and the report itself notes that "a person could be closely supervising an agentic key" and that some traffic labelled human may be "software handling simpler tasks".

The report also has an owner in the room: Stripe acquired OpenRouter in November, and Stripe published its own summary of the same data on 8 December ([Stripe](https://stripe.com/blog/analyzing-quadrillions-of-tokens-processed-on-openrouter-2026)). The figures are OpenRouter's own, which makes them primary for what happened on OpenRouter and evidence about nothing else.

Checked 19 December 2026: OpenRouter's State of AI 2026 report in full, its methodology notes on the agentic classifier and caching, and Stripe's summary of the same data.

## Sources

- OpenRouter, "State of AI, 2026", by Peter Walker, published 8 December 2026. https://openrouter.ai/state-of-ai/2026 - "3.1 quadrillion tokens"; "250 trillion tokens" in the last full week of November 2026 against 5.4 trillion in the first week of December 2025; "Total tokens rose 25×, from 127 trillion to 3.13 quadrillion"; agentic keys 19% of tokens in December 2025 and 79% in November 2026, 54% of spend on 21% of generations; "the average agentic request carried 86,200 tokens, compared with about 3,500"; "112 turns per conversation, compared with 6"; "91% were" read from cache; "the average uncached input token costs the end user nearly 8× as much, and the average output token costs a staggering 28× as much"; open-weight "73% of tokens in the week of November 9 (78% by the week of November 23), up from 31%"; "Closed-weight models still take nearly three-quarters of every dollar spent"; "the average price per token fell 84%"; "paid tokens grew 52×, paid spend grew 8.4×"; DeepSeek "46% of open-weight tokens and 31% of open-weight spend"; Moonshot "4% of open-weight tokens yet captured 21% of open-weight spend"; "a million tokens on Kimi K3 averaged $0.66 ... more than OpenAI's GPT-6.1 Sol at $0.53"; "Nemotron 3 Ultra averaging less than a penny per million tokens"; "Seven of the top ten open-weight labs by tokens are based in China ... 83% of open-weight tokens over the full period and 87% in the last eight weeks"; "Anthropic held 68% of spend across the four closed-weight frontier labs" in June and "52%" in October; "OpenAI kept most of its year-long climb, ending the period at 27%"; "Opus 5.5, priced at $4 per million input tokens and $20 output ... less than half of Astra's $10 and $50"; "84% of tokens in Nov went to models less than 3 months old"; "About 1.8 new models went live on OpenRouter per day in 2026"; the seven-signal classifier, "A person could be closely supervising an agentic key".
- Stripe, "What 3.13 quadrillion tokens processed on OpenRouter show about the AI economy in 2026", 8 December 2026. https://stripe.com/blog/analyzing-quadrillions-of-tokens-processed-on-openrouter-2026 - "OpenRouter (which was acquired by Stripe in November) released a new report"; "3.13 quadrillion tokens used across 209 billion requests from December 2025 through November 30, 2026"; "the average price per million paid tokens on OpenRouter fell 84%, from $0.88 to $0.14".
