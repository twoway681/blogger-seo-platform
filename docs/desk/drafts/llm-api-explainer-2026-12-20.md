---
slot: 2026-12-20T19:00+05:30 - A0, the explainer that opens the cluster; the news slot on the first day of the new arrangement
title: What an LLM API Actually Charges You For
focus_keyword: LLM API
search_description: An LLM API bills tokens, not answers. What a token is, why output costs more than input, and what 1,000 decisions cost on our own run.
labels: AI, Explainer
sources: 3 pasted in llm-api-explainer.sources.json - the token docs, the pricing page and the Decisions API doc - plus our own run file
claim_gate: passes locally; every vendor figure is quoted from a page read on 20 December, and every result figure is in our published run file
internal_link: https://blogsmithai.blogspot.com/2026/12/decision-tax-instalment-1.html - the measurement this explainer is written around
image: AI Pulse's own chart of cost per 1,000 decisions by token type, from the run of 19 December
word_count: 1102 in the body; the checker counts the whole file
kill_if: Google changes the pricing structure rather than the price, in which case the piece is rewritten before the slot
subject: How an LLM API bills for tokens, and what one question costs through two different interfaces
image_subject: AI Pulse's chart of cost per 1,000 decisions split into input and output tokens for the two arms
---

**An LLM API bills tokens rather than answers, and on our own run 1,000 decisions cost $0.0153 on a decision model against $0.0386 on a chat model. That gap is the whole pricing model in one number.**

![AI Pulse's chart of cost per 1,000 decisions split into input and output tokens, for a decision model and a chat model on the same 150 items.](https://raw.githubusercontent.com/twoway681/blogger-seo-platform/main/docs/desk/assets/llm-api-cost-split-2026-12-19.png)

Image: AI Pulse's chart, drawn from the run file [results-2026-12-19.json](https://github.com/twoway681/blogger-seo-platform/blob/main/docs/desk/comparison/results-2026-12-19.json), which is published with the measurement.

This is the explainer the news posts link to when they say a price per token is not a price per task. Everything in it comes from the API documentation and the pricing page read on 20 December, plus one run we did ourselves, and the arithmetic is shown so you can check it against your own bill.

## What is an LLM API, in one request?

You send text, and sometimes files, to an endpoint. The service turns your input into tokens, runs the model, turns its output back into text, and returns that text plus a usage record telling you how many tokens it counted.

Two numbers in that record decide the bill: input tokens and output tokens. Google's token documentation puts the size in plain terms - "a token is equivalent to about 4 characters. 100 tokens is equal to about 60-80 English words" - and it says plainly that "when billing is enabled, the cost of a call to the Gemini API is determined in part by the number of input and output tokens".

That is the whole of the pricing model. Everything else - the model you pick, the context you send, the length of the answer - is a way of changing those two numbers.

## What is a token, and why is the price quoted per million?

A token is a piece of text the model's vocabulary recognises. "Tokens can be single characters like `z` or whole words like `cat`," the documentation says, and "long words are broken up into several tokens".

Prices are quoted per million tokens because a single token costs a fraction of a cent, and because the number is large enough to compare models without moving the decimal point around. Gemini Decision 2 is $0.10 per million input tokens. Gemini 3.1 Flash-Lite is $0.25 per million input tokens and $1.50 per million output tokens. Those are the numbers this piece uses, read from the pricing page on 20 December.

The asymmetry is the thing to notice: output costs six times input on Flash-Lite, and nothing at all on Decision 2, which generates no text.

## Why does the same question cost different amounts?

Because the answer changes the token count, and because the interface decides whether there is an answer to pay for.

On our run, a yes/no question about one SMS message used 153 input tokens through the Decisions API and produced no output tokens at all. The same question through the chat model used 119 input tokens and 6 output tokens, because it wrote a small JSON object back.

At list prices, that is $0.0153 per 1,000 decisions for the decision arm and $0.0386 for the chat arm. Of the chat arm's total, $0.0088 is the output - the JSON it wrote - and $0.0298 is the input. The decision arm's whole cost is input.

That split is the practical lesson of the whole pricing model: **you are paying for two things, and one of them is the model talking back.** A decision interface removes the second one, which is why it can be cheaper per decision while charging a lower input rate as well.

## What is a context window, and when does it start costing more?

A context window is the maximum number of tokens the model can consider at once. On the Gemini 4 models it is 1M tokens, with up to 64K of output, which is far more than most agent calls will ever need.

The window matters for cost in two ways. Sending a long document in every request multiplies the input tokens by the number of requests, and some models price long prompts at a higher rate once they pass a threshold - on OpenAI's current table, prompts over 272K input tokens are priced at twice the input rate, a cliff worth knowing before you paste a codebase into a prompt.

The cheap habit that follows: send the part of the document the question needs, not the document. Our own run is a small example: 153 input tokens per decision, on questions that each carried one message.

## What is a decision API, and how is it different?

A decision API answers a typed question instead of writing prose. You send the input and a question with a type - yes/no, choice, or score - and get back a calibrated probability and a confidence, with zero output tokens.

Google's documentation is explicit that it "generates zero text tokens, so output token usage is always 0", and that "a yes/no question returns the calibrated probability that the answer is yes".

That has three consequences for anyone building an agent. There is no text to parse, so there is no parser to break. The bill has one component instead of two. And the answer carries a confidence you can threshold on, which is the part a chat model makes you invent.

What it does not do is explain itself. If your product needs the reason in words, you are buying a chat completion, and the cost of the words is part of the price.

## How do you price an agent's decision?

Three numbers, in this order: tokens per call, calls per task, and the share of tasks that need a second attempt.

Tokens per call comes from the usage record, not from a guess; our run averaged 153 input tokens per decision through the decision interface and 119 plus 6 through the chat model. Calls per task is your design: an agent that asks three questions per item pays three times. And the retry share is the one teams forget - a parse failure on a chat reply is a second call, so the effective price per completed decision is the list price divided by the share that lands first time.

That is what "cost per decision" means, and it is why a cheaper token price is not the same as a cheaper decision. [The first instalment of our own measurement](https://blogsmithai.blogspot.com/2026/12/decision-tax-instalment-1.html) found the decision interface cheaper per correct decision by a factor of about two and a half, on a task where the two were level on accuracy.

## What to watch

- **Output pricing.** Every model charges more for output than input, and a decision interface charges nothing. If Google extends that pattern to more models, the arithmetic of agent loops changes with it.
- **The long-prompt thresholds.** The 272K cliff on OpenAI's table is the kind of rule that quietly doubles a bill; Gemini's thresholds will move too.
- **The confidence number.** A calibrated probability is only useful if it is calibrated. That is measurable, and it is on the desk's list.

## Sources

- Google, "Understand and count tokens", Gemini API documentation, read 20 December 2026. https://ai.google.dev/gemini-api/docs/tokens - "Gemini and other generative AI models process input and output at a granularity called a token"; "For Gemini models, a token is equivalent to about 4 characters. 100 tokens is equal to about 60-80 English words"; "Tokens can be single characters like `z` or whole words like `cat`. Long words are broken up into several tokens"; "When billing is enabled, the cost of a call to the Gemini API is determined in part by the number of input and output tokens".
- Google, "Models", Gemini API documentation, read 20 December 2026. https://ai.google.dev/gemini-api/docs/models - Gemini Carbon and Neon: "Context 1M tokens", "Max output 64K / 1M tokens".
- Google, "Gemini API pricing", read 20 December 2026. https://ai.google.dev/gemini-api/docs/pricing - Gemini Decision 2: "Input price (text, image, video, audio, PDF) | Free of charge | $0.10"; "Output price | Not applicable (0 output tokens)". Gemini 3.1 Flash-Lite: "Input price | Free of charge | $0.25 (text / image / video)"; "Output price (including thinking tokens) | Free of charge | $1.50".
- Google, "Decisions API", Gemini API documentation, read 20 December 2026. https://ai.google.dev/gemini-api/docs/decisions - "It generates zero text tokens, so output token usage is always 0"; "A yes/no question returns the calibrated probability that the answer is yes".
- Our run, 19 December 2026: 150 items, both arms, tokens and latency per item, costed at the prices above. https://github.com/twoway681/blogger-seo-platform/blob/main/docs/desk/comparison/results-2026-12-19.json
- OpenAI, API pricing, read 20 December 2026. https://platform.openai.com/docs/pricing - "Prompts with more than 272K input tokens are priced at 2x input".

Checked 20 December 2026: the token documentation, the models page for the context figures, the pricing page for all four rates, the Decisions API's zero-output claim, and the 272K threshold on OpenAI's table.

By AI Pulse
