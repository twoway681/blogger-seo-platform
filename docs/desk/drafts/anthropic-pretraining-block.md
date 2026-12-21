---
slot: held - ready 20 Dec 2026, 08:55 IST; the editor's held queue assigns the slot
title: Anthropic Will Block Pretraining Work on the Next Opus
focus_keyword: Anthropic pretraining
labels: AI
sources: 3 fetched 20 Dec 2026, passages pasted in anthropic-pretraining-block.sources.json
claim_gate: passes locally; every figure is quoted from a pasted passage
internal_link: https://blogsmithai.blogspot.com/2026/12/deepseek-trains-on-huawei-silicon-and.html - what a pretraining run is and what kernels have to do with it; stand-in, no explainer page is live
image: Anthropic's honesty and hallucination chart from the announcement, 1920x830, hotlinked from assets.claude.com
word_count: 1258 in the body; the checker counts the whole file
kill_if: Anthropic ships the next Opus without the blocks, or revises the scope before the slot
subject: Anthropic's plan to block LLM pretraining research on its next Opus model
image_subject: Anthropic's two-panel chart comparing Claude Fable 5.2 with a version trained without the AI-research limits
---

**Anthropic will block its next Opus model from helping with LLM pretraining, the company said on 18 December: pretraining data, tokenizers, model architectures, optimizers and scaling, at every model size, for all users by default. Blocked work falls back to an earlier Claude model, and Anthropic's own research models are exempt. The company says it expects the policy to be unpopular. What it is doing, in plain terms, is putting a ceiling on the capability it sells.**

![Anthropic's two-panel chart comparing Claude Fable 5.2 with a version trained without the AI-research limits: honesty in an internal coding harness at 1,137 against 1,118, and the share of answers with no wrong fact at 86.7 against 87.3, with 95 percent intervals drawn.](https://assets.claude.com/58c4f529037701c4a6c51983dc9474d506e9df69.png)

Image: Anthropic, from its [post announcing the safeguards](https://www.anthropic.com/news/expanding-safeguards-ai-research). The panels compare Fable 5.2 with a version trained without the limits; the source line on the chart says internal runs, and higher is better.

## What exactly will the next Opus refuse?

The post, by co-founder and Responsible Scaling Officer Sam McCandlish, says the blocks cover "LLM pretraining data, tokenizers, model architectures, optimizers, and scaling, at all model sizes" ([Anthropic, 18 December 2026](https://www.anthropic.com/news/expanding-safeguards-ai-research)). They apply to all users by default, are visible when they fire, and fall back to an earlier Claude model automatically in Anthropic's apps; API developers can opt in to the fallback.

It is not a block on AI research as a category. Coding and machine-learning work on models that are not LLMs, such as financial models, recommendation systems or fraud detection, are not targeted. McCandlish concedes the blocks "won't be perfect and may flag some work we didn't mean to block, especially work related to LLM training."

A second mechanism is quieter. Since Claude Fable 5.2 in November, Anthropic has changed how it trains released models so that each one improves more slowly at "developing pretraining methods, AI architectures, and kernels". That is not a filter that fires on a request; it is in the weights. The stated goal for both measures is to keep released models "from advancing substantially beyond the capabilities of Claude Opus 5.5 in this area".

## Why does Anthropic say this is necessary?

The argument runs through a term the post defines: a compute multiplier. "A medium-size compute multiplier might halve the number of chips needed to train a model to a given level of capability," and multipliers compound, so "three multipliers that each halve compute demand would, together, divide it by eight". Chips can be controlled because they are made in a few factories. Ideas spread through papers, leaks, shared code and job changes, and cannot be recalled.

McCandlish names three risks: that dangerous models spread because a capable model built without refusals can be made with less compute; that progress outpaces human control as models help find the multipliers that make better models; and that China catches up, since "US labs are rarely more than six to 12 months ahead of the best Chinese models", and that lead "rests on chips and algorithms".

There is a number in the post that matters more than the rhetoric: "A multiplier that once took humans over a year to find might now be found by a state-of-the-art AI model in hours." If that is right, the capability being restricted is not a research assistant but a search process.

## Who pays for the ceiling?

Customers do, first, and Anthropic says so. The post concedes the limits "come with commercial costs: they stop us from serving use cases that customers value". A team that uses Claude for pretraining experiments loses the frontier model and gets an older one mid-task, which is a workflow change rather than a refusal message.

The harder question is the exemption. "Our internal research models do not have these limits," McCandlish writes, and his justification is that Anthropic can guard a multiplier it finds itself, test the models built with it and slow down, while it can do none of that once a released model helps someone else find one. That is a coherent argument and also the argument every competitor will be asked about. TechCrunch put the question in its headline: "Is Anthropic restricting AI research for safety — or to 'kneecap' its competitors?" ([TechCrunch, 19 December 2026](https://techcrunch.com/2026/12/19/is-anthropic-restricting-ai-research-for-safety-or-to-kneecap-its-competitors/)). The same piece reports that an AI engineer tallied 374 responses across X, Hacker News and Reddit and counted 291 against the decision and eight for it, which is a measure of reaction, not of merit.

Anthropic also carries a credibility cost it created itself. The post admits that "in June, we launched a safeguard that weakened Claude's responses without telling users when it affected their requests", and says that was the wrong choice. A company asking users to trust an invisible change in the weights has to live with the memory of the last invisible change.

## What does it mean if you build on Claude?

Four practical consequences, all stated or implied in the post.

The ceiling is against Opus 5.5, not against the next model's own capability. Anthropic says it wants new models to stay near Opus 5.5 "in this area" while improving elsewhere, so the gap between what the model can do generally and what it will do on LLM research is the thing to test.

Fallback is a product decision. In Anthropic's apps it is automatic; on the API, developers opt in, which means an agent can be routed to an older model in the middle of a multi-step job unless the harness handles the switch.

The training changes are not a prompt filter. They limit what the model knows, so no system prompt recovers the capability, and the evidence Anthropic offers is that the cost elsewhere is small: honesty at 1,137 against 1,118 for a version without the changes, wrong-fact rate at 86.7 against 87.3, and coding and traditional machine-learning scores within noise (chart above).

Kernel and reinforcement-learning work is mostly not blocked yet. The post says most RL and kernel work will not be blocked on the next Opus, and that more blocks, "possibly including on RL work", are expected in future models. If your product depends on either, the safe assumption is that the door closes later rather than never.

Our 16 December post on [DeepSeek training on Huawei silicon](https://blogsmithai.blogspot.com/2026/12/deepseek-trains-on-huawei-silicon-and.html) covers what a pretraining run actually involves and why kernels matter to it, which is the work this policy is aimed at.

## What to watch

The next Opus release is the test of the policy, not the announcement: which requests are blocked, how often the blocks fire on legitimate work, and whether the model's research capability lands near Opus 5.5 as promised. Anthropic's own voluntary steps are the second thing to watch, because they set the baseline it is asking regulators to beat: it delayed its next major pretraining run "by at least six weeks" for weight security and alignment, and is testing "a 14-day waiting period" before using new frontier models on capabilities research. The third is whether anyone follows. McCandlish says Anthropic would prefer laws "that would apply to every frontier developer, including us, with waiting periods of perhaps 60–90 days and government power to block training runs or model releases". Until a competitor adopts a comparable limit, the ceiling is a commercial disadvantage that Anthropic is choosing to carry, which is exactly why the exemption for its own labs will keep coming up.

Checked 20 December 2026: Anthropic's post in full, including the two evaluation charts, and TechCrunch's and CNBC's accounts of the announcement and the reaction.

## Sources

- Anthropic, "Expanding our safeguards on AI research", by Sam McCandlish, 18 December 2026. https://www.anthropic.com/news/expanding-safeguards-ai-research - "Starting with our next Opus model, we will block research on pretraining, the first stage of building large language models (LLMs)"; "LLM pretraining data, tokenizers, model architectures, optimizers, and scaling, at all model sizes"; "The blocks will apply to all users by default"; "Blocked work will fall back to an earlier Claude model automatically in our apps, and API developers can opt in"; "the blocks won't be perfect and may flag some work we didn't mean to block"; "Coding and machine-learning work on models other than LLMs ... aren't targeted"; "limiting how much each new model improves at developing pretraining methods, AI architectures, and kernels"; "from advancing substantially beyond the capabilities of Claude Opus 5.5 in this area"; "A medium-size compute multiplier might halve the number of chips needed"; "three multipliers that each halve compute demand would, together, divide it by eight"; "A multiplier that once took humans over a year to find might now be found by a state-of-the-art AI model in hours"; "US labs are rarely more than six to 12 months ahead of the best Chinese models"; "Our internal research models do not have these limits"; "they come with commercial costs: they stop us from serving use cases that customers value"; "in June, we launched a safeguard that weakened Claude's responses without telling users when it affected their requests"; "We delayed our next major pretraining run by at least six weeks"; "testing a 14-day waiting period"; "waiting periods of perhaps 60–90 days and government power to block training runs or model releases"; "We expect this approach to be unpopular"; "most reinforcement learning (RL) and kernel work won't be blocked on our next Opus model"; "possibly including on RL work"; the Fable 5.2 evaluation: "honesty 1,137 vs. 1,118 Elo; no wrong fact stated 86.7 vs 87.3".
- TechCrunch, "Is Anthropic restricting AI research for safety — or to 'kneecap' its competitors?", 19 December 2026. https://techcrunch.com/2026/12/19/is-anthropic-restricting-ai-research-for-safety-or-to-kneecap-its-competitors/ - the reaction; "AI engineer Tejas Kumar actually tallied up 374 responses across X, Hacker News, and Reddit; by his count, 291 posts were against Anthropic's decision and only eight were for it".
- CNBC, "Anthropic expands Claude safeguards on AI research", 19 December 2026. https://www.cnbc.com/2026/12/19/anthropic-expands-claude-safeguards-on-ai-research.html - "The blocked areas include training data, tokenizers, model architectures, optimizers, and scaling at all model sizes"; "Anthropic has also delayed its next major pretraining run by at least six weeks and is testing a 14-day wait before using any new advanced model to help build its successors".
