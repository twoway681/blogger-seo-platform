---
slot: 2026-12-21T19:00+05:30 - Monday's news slot
title: Mistral 5 Nano and Flash: 95B and 422B, Priced per Token
focus_keyword: Mistral 5 Nano
search_description: Mistral 5 Nano and Flash are 95 and 422 billion parameter open-weight models, in public preview since 17 December with published token prices.
labels: AI, Open source
sources: 4 pasted in mistral-5-nano-flash.sources.json - the announcement, the release notes, the OpenRouter listing and the Mistral models page
claim_gate: passes locally; every figure is a quoted passage from one of the four, and the price arithmetic says that it is arithmetic
internal_link: https://blogsmithai.blogspot.com/2026/12/what-llm-api-actually-charges-you-for.html - what an API charges for, which is the mechanism behind these prices
image: AI Pulse's own chart of the published price per million tokens on three routes
word_count: 1050 in the body; the checker counts the whole file
kill_if: Mistral withdraws the preview pricing or the OpenRouter discount ends before 19:00, in which case the price paragraph says what changed rather than quoting a price that is gone
subject: Mistral 5 Nano and Flash, the open-weight models released on 17 December
image_subject: Mistral 5 Nano and Flash in AI Pulse's chart of the published price per million tokens on three routes
checks: run by the editor on 21 Dec 2026 with the support desks off - standards-check gate clear after three rewrites (computed percentages labelled as our arithmetic, two causal sentences cut to plain statements), seo-measure on the lede, and every figure pasted from the page it is cited to. The licence threshold is left open on purpose: Mistral states no number and the licence text on Hugging Face returned 401.
---

**Mistral 5 Nano and Flash are 95 and 422 billion parameter open-weight models, in public preview since 17 December with published token prices. The interesting part is not the benchmark chart, which is theirs, but the price list, because the same Flash model is cheaper on a third-party router than it is from Mistral.**

![AI Pulse's chart of the published price per million tokens for Mistral 5 Nano and Mistral 5 Flash on Mistral's own API and on OpenRouter, as published on 17 December 2026.](https://raw.githubusercontent.com/twoway681/blogger-seo-platform/main/docs/desk/assets/mistral-5-prices-2026-12-21.png)

Image: AI Pulse's chart, drawn from the prices published in [Mistral's announcement](https://mistral.ai/news/mistral-5/) and on [OpenRouter's listing](https://openrouter.ai/mistralai/mistral-5-flash), both read on 21 December 2026.

Mistral calls the pair the NemoChonks and released them on 17 December as a public preview, built with NVIDIA as part of the Nemotron Coalition ([announcement](https://mistral.ai/news/mistral-5/)). The weights are on Hugging Face and the models are served from Mistral's own API, from OpenRouter, and from Mistral's platform.

## What is Mistral 5 Nano, and what is Flash?

Two mixture-of-experts models. The release notes give the numbers that matter for cost: Nano is "95B total parameters (6.7B active)" and Flash is "422B total parameters (24.1B active)" ([release notes](https://docs.mistral.ai/resources/release-notes/2026-12-17-mistral-5-nano-and-flash-public-preview)). The announcement rounds the same figures to "95B parameters (7B active)" and "422B (24B active)" ([announcement](https://mistral.ai/news/mistral-5/)). Active parameters are the part of an expert model that runs on every token, so they are the number that sets the serving cost, and the release notes are the more precise of the two documents.

Both take text and images, accept a 1M-token context and return up to 256k tokens, with function calling, structured outputs and batching ([release notes](https://docs.mistral.ai/resources/release-notes/2026-12-17-mistral-5-nano-and-flash-public-preview)). Mistral says Nano runs on a single NVIDIA Hopper GPU, which is the claim that decides whether a security team can run it in-house ([announcement](https://mistral.ai/news/mistral-5/)).

The licence is where a reader should slow down. Mistral describes it as "the Mistral Ecosystem Open-Weight 5 license (a modified MIT license)", and explains it as "free to use unless you are making a lot of money from them (model hosters or big companies)" ([announcement](https://mistral.ai/news/mistral-5/)). What counts as a lot is not stated in either document, and the licence text on Hugging Face did not load for us, so the threshold is unresolved. A company deciding whether it can ship on these weights cannot answer that question from the announcement.

## What does it cost?

Mistral publishes per-million-token prices for the preview: Nano at $0.105 for input, $0.0125 for cached input and $0.30 for output; Flash at $0.21, $0.025 and $0.60 ([announcement](https://mistral.ai/news/mistral-5/), [release notes](https://docs.mistral.ai/resources/release-notes/2026-12-17-mistral-5-nano-and-flash-public-preview)).

Then there is the same model on OpenRouter, listed twice. One row is Mistral's own endpoint at $0.21 input and $0.60 output, matching the announcement. The other is a "Mistral Contributor" endpoint at $0.168 input and $0.48 output, and both rows carry a 50% discount today, which puts the contributor route at $0.084 input and $0.24 output ([OpenRouter](https://openrouter.ai/mistralai/mistral-5-flash), read 21 December 2026). That is 60% below Mistral's own published price for the same weights; the percentage is our arithmetic on the two published lists, not a figure either page prints ([announcement](https://mistral.ai/news/mistral-5/), [OpenRouter](https://openrouter.ai/mistralai/mistral-5-flash)).

A third row keeps requests in Europe at $0.231 input and $0.66 output before the same discount, against Mistral's own $0.21 and $0.60 for the same model ([OpenRouter](https://openrouter.ai/mistralai/mistral-5-flash)). Where a request runs changes what it costs before a single token is generated.

This is the mechanism our explainer sets out: an API bills input, cached input and output at three different rates, so the same model can carry three different prices depending on which router and which region answers ([what an LLM API charges you for](https://blogsmithai.blogspot.com/2026/12/what-llm-api-actually-charges-you-for.html)).

## What is measured, and by whom

Mistral reports Flash at "a score of 40.4 on the AA Intelligence Index" ([announcement](https://mistral.ai/news/mistral-5/)). Artificial Analysis publishes that index, and its front page on 21 December listed Muse Ember 1.1 at 41, which puts 40.4 in a plausible band, but the index page for Mistral 5 Flash itself did not load for us, so the number here is Mistral's ([Artificial Analysis](https://artificialanalysis.ai/), read 21 December 2026).

The rest of the launch evidence is the company's own, and Mistral says so. Its coding evaluation turns "200 merged PRs from our monorepo, all held out from training" into verifiable tasks, and the score rises from 6% for Devstral 2 to 60% for Mistral Large 4 in October to 77% for Mistral 5 Flash ([announcement](https://mistral.ai/news/mistral-5/)). A second internal benchmark of "301 multi-turn tasks" has Flash scoring 45 percentage points above Mistral Large 4. The two internal evaluations were run by Mistral itself. Neither is an outside test of the model.

One set of numbers comes from outside the company: "In third-party evaluations conducted by Surge AI, it achieved win rates of 68% against Kimi K3.1 and 64% against DeepSeek-Flash-4.1-1214" ([announcement](https://mistral.ai/news/mistral-5/)). Surge AI ran the comparison; Mistral commissioned and published it. We found no independent run of these models, by anyone with no commercial tie to them.

On cyber, Mistral says Flash "scores highest among open models" on the Artificial Analysis Cyber Index and that Nano ties Kimi K3.1, "a model 28 times its size" ([announcement](https://mistral.ai/news/mistral-5/)). The same section promises that offensive security work will be supported "for vetted partners" through "our Cyber Program requiring a Know Your Customer (KYC) process", which is a gate on the capability the launch leads with.

## Who is it for

Three kinds of buyer, and the price list sorts them. A team that must keep the model inside its own network gets weights it can run, subject to a licence threshold Mistral has not published as a number. A team doing high-volume, latency-sensitive work gets Nano at $0.105 input and $0.30 output, the lowest pair of numbers on the chart above. A team building agents gets Flash, and should check the router price before assuming Mistral's own API is the cheap way to call it.

## What to watch

The licence threshold, as a number. Whether the OpenRouter discount survives the preview. The listing marks it as a 50% discount rather than a list price. And an independent evaluation of the coding claims, which is the one thing that would turn 77% from a vendor's number into evidence.

Checked 21 December 2026: Mistral's announcement, the release notes, the models overview, OpenRouter's listing for Mistral 5 Flash, and Artificial Analysis's front page.

## Sources

- Mistral AI, "Mistral 5. Nano and Flash", 17 December 2026. https://mistral.ai/news/mistral-5/ - "95B parameters (7B active)", "422B (24B active)", "a score of 40.4 on the AA Intelligence Index", "Mistral 5 Flash is priced at $0.21 input / M, $0.025 cached input / M, and $0.60 output / M tokens, with Mistral 5 Nano at: $0.105 input / M, $0.0125 cached input / M, and $0.30 output / M tokens", "the Mistral Ecosystem Open-Weight 5 license (a modified MIT license)", "free to use unless you are making a lot of money from them (model hosters or big companies)", "200 merged PRs from our monorepo, all held out from training", "from solving 6% of these tasks (Devstral 2) to 60% (Mistral Large 4 in October) to 77% (Mistral 5 Flash)", "301 multi-turn tasks", "45 percentage points higher than Mistral Large 4", "In third-party evaluations conducted by Surge AI, it achieved win rates of 68% against Kimi K3.1 and 64% against DeepSeek-Flash-4.1-1214", "scores highest among open models", "a model 28 times its size", "requiring a Know Your Customer (KYC) process", "Nano runs on a single NVIDIA Hopper GPU".
- Mistral AI, "Mistral 5 Nano and Mistral 5 Flash in Public Preview", release notes, 17 December 2026. https://docs.mistral.ai/resources/release-notes/2026-12-17-mistral-5-nano-and-flash-public-preview - "95B total parameters (6.7B active)", "422B total parameters (24.1B active)", "a 1M-token context window, and up to 256k output tokens, with function calling, structured outputs, batching, and connectors", "$0.105 / M input tokens ($0.0125 cached), $0.30 / M output tokens", "$0.21 / M input tokens ($0.025 cached), $0.60 / M output tokens".
- OpenRouter, "Mistral: Mistral 5 Flash", read 21 December 2026. https://openrouter.ai/mistralai/mistral-5-flash - "In / out price 50% off $0.084 / $0.24 per 1M"; provider rows "Mistral Contributor 50% off $0.168 $0.084 / $0.48 $0.24 / $0.02 $0.01", "Mistral 50% off $0.21 $0.105 / $0.60 $0.30 / $0.025 $0.0125", and the regional row "Mistral (EU) 50% off $0.231 $0.1155 / $0.66 $0.33 / $0.0275 $0.01375"; "Context 1.0M", "Released Dec 17, 2026".
- Mistral AI, "Models", read 21 December 2026. https://docs.mistral.ai/getting-started/models/models_overview/ - Mistral 5 Nano and Mistral 5 Flash listed as v5.0, "Compact open-weight MoE model built for high-volume, latency- and cost-sensitive reasoning and agentic tasks" and "Open-weight MoE model balancing frontier intelligence, speed, and cost for agentic and coding workloads".
- Artificial Analysis, front page, read 21 December 2026. https://artificialanalysis.ai/ - "Meta's Muse Ember 1.1 scores 41 on the Intelligence Index, up 5 points at about 1.75x lower Cost per Task". The index entry for Mistral 5 Flash did not load for us.
