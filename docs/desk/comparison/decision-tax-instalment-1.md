---
slot: 2026-12-20T09:00+05:30 - the measured slot, first day of the new arrangement: 09:00 measured, 19:00 news
title: Cost per Decision: $0.0158 Against $0.0400, Measured
focus_keyword: cost per decision
search_description: We ran the same 150 items through a decision model and a chat model. The decision model cost less per correct answer and answered faster.
labels: AI, Measurement
sources: 4 pasted in decision-tax-instalment-1.sources.json - the pricing page, the Decisions API doc, and our own results and raw files
claim_gate: passes locally; prices are quoted from the page read that day, and every result figure is in our own published results file
internal_link: https://blogsmithai.blogspot.com/2026/12/gemini-decision-2-cheap-per-token.html - the piece that said the token price is not the task cost; this is the measurement that settles it
image: AI Pulse's own chart of the run, generated from results-2026-12-19.json
word_count: 1006 in the body; the checker counts the whole file
kill_if: Either model or price changes before the slot, in which case the instalment publishes with the new figures and says what moved
subject: A measured comparison of cost per decision between Gemini Decision 2 and a chat model on 150 fixed items
image_subject: AI Pulse's chart of cost per 1,000 correct decisions, accuracy and median latency for the two arms
---

**A decision costs $0.0158 on Gemini Decision 2 and $0.0400 on a chat model, measured on the same 150 items. The decision model was also slightly more accurate, and its median latency was 124 ms against the chat arm's 546 ms. Those are our numbers, from a run we did on 19 December, and the raw responses are published so you can check them.**

![AI Pulse's chart of the 19 December run: cost per 1,000 correct decisions, accuracy and median latency for the two arms.](https://raw.githubusercontent.com/twoway681/blogger-seo-platform/main/docs/desk/assets/decision-tax-2026-12-19.png)

Image: AI Pulse's chart, drawn from the run file [results-2026-12-19.json](https://github.com/twoway681/blogger-seo-platform/blob/main/docs/desk/comparison/results-2026-12-19.json), which is published with this piece.

This is the first instalment of a weekly measurement. Every Sunday the same 150 items go through both arms, and every Sunday the numbers go up whether they moved in our favour or not. A benchmark run once is an anecdote; run every week, it is a claim a competitor cannot reproduce by reading the same press release.

## How do you measure a cost per decision?

One public dataset, two arms, one fixed set. The items are 150 SMS messages from the public SMS Spam Collection, 75 spam and 75 ham, drawn with seed 20261217. The file's SHA-256 is `91582147bdb4d6fb90f5f4c1505d3070a4b4344317f0bc37db2b8bd2f73f72ba`, so a reader who wants to check us scores the identical 150.

The first arm is Gemini Decision 2 on the Decisions API, asked one typed yes/no question: is this message spam? It returns a probability and a confidence, and generates no output tokens at all.

The second arm is Gemini 3.1 Flash-Lite, the cheapest chat model on the same key - the approach [the post on Gemini Decision 2](https://blogsmithai.blogspot.com/2026/12/gemini-decision-2-cheap-per-token.html) described as the expensive way to buy a decision - asked for `{"label":"spam"}` or `{"label":"ham"}` and parsed for the answer. That is what a team building this today would most likely do.

Both arms saw the same 150 items in the same order. Cost is computed from the tokens each API reported, at the paid list prices read on 19 December: $0.10 per million input tokens for Decision 2 with no output charge, and $0.25 in and $1.50 out for Flash-Lite. The run cost nothing on the free tier; the prices above are the paid list rates, which is what a production team would pay.

## What did the two arms cost?

| | Decision 2 | 3.1 Flash-Lite (JSON) |
| --- | --- | --- |
| Correct of 150 | 146 | 145 |
| Accuracy | 97.3% | 96.7% |
| Tokens per decision | 153 in, 0 out | 119 in, 6 out |
| Cost per 1,000 decisions | $0.0153 | $0.0386 |
| Cost per 1,000 correct decisions | $0.0158 | $0.0400 |
| Median latency | 124 ms | 546 ms |
| p95 latency | 191 ms | 16.8 s |

The decision interface costs $0.0153 per 1,000 decisions against $0.0386, and $0.0158 per 1,000 correct decisions against $0.0400. The gap comes from two places: the decision model's input price is lower, and it writes nothing, so the six output tokens per decision the chat arm pays $1.50 a million for disappear.

## Was the cheaper arm also more accurate?

Yes, by one item. 146 against 145 is not a result: on 150 items a single flip is noise, and the honest reading is that the two arms are level on accuracy for this task. The interesting finding is not that the decision model is better at spotting spam. It is that the cheaper, faster interface gives up nothing measurable in accuracy on a task this simple.

That is the finding that would not survive overclaiming. If this piece said "decision models are more accurate", the next instalment would contradict it, and the series would be worth nothing. It says what the data says: level on accuracy, cheaper and faster.

## What does the latency show?

The median is the number to trust here: 124 ms against 546 ms, measured from the same machine on the same connection. The p95 for the chat arm is 16.8 seconds. That figure includes the client's waits and retries under the free tier's rate limit, so it measures queueing as well as inference; it is reported for that reason. In production, with a paid quota, that tail would be much shorter, and the next instalment will say so if it changes.

## What would change the answer?

Three things, and the series will catch each one.

- **Prices.** A cut to the chat model's input price or an increase to the decision model's would move the ratio. Both are published, so the arithmetic is repeatable on the day it changes.
- **Task difficulty.** Spam classification is easy for both arms. On a task where the chat model's reasoning helps, the accuracy gap could open in the other direction, and the decision model's advantage would be cost alone.
- **The abstention band.** Neither arm abstains here; every item gets an answer. A team that routes low-confidence items to a human would care about the confidence distribution, not just the threshold, and that is a second measurement rather than a different reading of this one.

## What this cannot tell you

It compares two interfaces from one provider, on one dataset, on one task. It is not "Google versus open weights". No open-weights arm ran: Nemotron 3.5 Decision's free endpoint allows 20 requests a minute and 50 a day, and 150 items at that pace is three days. No spend is authorised on this desk. A reader with a GPU or ten dollars of credit can add that arm with the same 150 items and the same script.

It also says nothing about quality beyond spam and ham. A decision model returns a probability over a fixed question; a chat model returns prose you can parse. On a task where the answer needs explaining, the chat arm is doing something this measurement does not price.

## What to watch

- **Next Sunday's instalment**, on the same 150 items: the first comparison point, and the first chance to see whether a week of price and model churn moves anything.
- **The second task type.** Spam is one decision. Tool-call routing is the one teams actually agonise over, and it is the next measurement rather than a new claim.
- **The open-weights arm**, when someone with a GPU runs it. The script and the item file are published; the result would be theirs to publish too.

## Sources

- Google, Gemini API pricing, read 19 December 2026. https://ai.google.dev/gemini-api/docs/pricing - Gemini Decision 2: "Input price (text, image, video, audio, PDF) | Free of charge | $0.10"; "Output price | Not applicable (0 output tokens)"; Gemini 3.1 Flash-Lite: "Input price | Free of charge | $0.25 (text / image / video)"; "Output price (including thinking tokens) | Free of charge | $1.50".
- Google, Decisions API documentation. https://ai.google.dev/gemini-api/docs/decisions - "It generates zero text tokens, so output token usage is always 0"; "A yes/no question returns the calibrated probability that the answer is yes".
- Our run, 19 December 2026: both arms, 150 items, per-item tokens and latency, costed at the prices above. https://github.com/twoway681/blogger-seo-platform/blob/main/docs/desk/comparison/results-2026-12-19.json
- The raw responses, one record per item per arm, published with this piece. https://github.com/twoway681/blogger-seo-platform/blob/main/docs/desk/comparison/raw-2026-12-19.json
- The item set and its hash: `docs/desk/comparison/items.json`, seed 20261217, SHA-256 `91582147bdb4d6fb90f5f4c1505d3070a4b4344317f0bc37db2b8bd2f73f72ba`.

Checked 19 December 2026: the pricing page for both models, the Decisions API's zero-output claim, and every figure in the table re-computed from the run file before publication.
