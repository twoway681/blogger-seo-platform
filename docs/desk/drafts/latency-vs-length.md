---
slot: 2026-12-21T09:00+05:30 - Monday's measured piece, second in the rotation
title: Decision Model Latency: 118 ms, Whatever You Send
focus_keyword: decision model latency
search_description: We timed 150 decisions across four message lengths. The median stayed between 114 and 122 ms, so trimming a prompt buys no speed at this size.
labels: AI, Measurement
sources: 3 pasted in latency-vs-length.sources.json - the run file, the pricing page and the Decisions API doc
claim_gate: passes locally; every figure is in our own published run file
internal_link: https://blogsmithai.blogspot.com/2026/12/cost-per-decision-00158-against-00400.html - the measurement this one extends
image: AI Pulse's own chart of median and p95 latency across four length quartiles
word_count: 705 in the body; the checker counts the whole file
checks: run by the editor on 21 Dec 2026 with the support desks off - standards-check gate clear, seo-measure 131 ch and 806.9 px ending cleanly with the query in the snippet, lane link fetched and 200. Two calls made without a desk: the first sentence was rewritten from 87 characters because buildDescription ran past it and cut mid-sentence with no keyword; the lane link replaced decision-tax-instalment-1.html, which returns 404, with the published slug.
kill_if: A model or region change moves the baseline, in which case the piece publishes with the new figures and says what moved
subject: Whether a decision model's latency depends on how long the input is
image_subject: AI Pulse's chart of median and p95 latency across four quartiles of message length
---

**Decision model latency in our run was about 118 ms whatever we sent: 150 decisions across four input lengths, split into quartiles. The medians moved between 114 ms and 122 ms across all four.**

![AI Pulse's chart of median and p95 latency across four quartiles of message length, for 150 decisions on 20 December 2026.](https://raw.githubusercontent.com/twoway681/blogger-seo-platform/main/docs/desk/assets/latency-vs-length-2026-12-20.png)

Image: AI Pulse's chart, drawn from the run file [results-latency-2026-12-20.json](https://github.com/twoway681/blogger-seo-platform/blob/main/docs/desk/comparison/results-latency-2026-12-20.json), published with this piece.

This is the second instalment of the desk's daily measurement, and it is a negative result. How much text you send does not move the number at this size, and that is worth a published table. It follows [the cost measurement published yesterday](https://blogsmithai.blogspot.com/2026/12/cost-per-decision-00158-against-00400.html).

## What did we measure?

The same 150 items as the cost measurement: SMS messages from the public corpus, 75 spam and 75 ham, drawn with seed 20261217, SHA-256 `91582147bdb4d6fb90f5f4c1505d3070a4b4344317f0bc37db2b8bd2f73f72ba`. Each one went to Gemini Decision 2 through the Decisions API as a single typed yes/no question, and we recorded the wall-clock time from request to response on this machine.

One arm only, no chat model, no retries in the measurement path: the decision arm answers fast enough that 150 items run in under twenty seconds, so the whole set is one sitting and the machine is in the same state throughout.

## Does decision model latency scale with input length?

No. Sorted into quartiles by character count, the four groups look like this:

| Quartile | Median characters | Median input tokens | Median latency | p95 |
| --- | --- | --- | --- | --- |
| 1 (shortest) | 39 | 78 | 114 ms | 158 ms |
| 2 | 76 | 91 | 122 ms | 178 ms |
| 3 | 138 | 117 | 116 ms | 150 ms |
| 4 (longest) | 156 | 136 | 119 ms | 189 ms |
| all 150 | 125 | 111 | 118 ms | 162 ms |

The longest quartile carries 74% more input tokens than the shortest, and its median is 5 milliseconds slower - inside the run-to-run noise of a single machine, and smaller than the gap between quartiles 1 and 2, which are nearly the same length.

## Why is the line flat?

Because at these sizes the token count is not what the caller waits for. The request is small enough that the fixed parts of a call - connection, authentication, routing, the model's first forward pass - dominate, and the marginal cost of more input is lost inside them.

That is a claim about a range, not about the model in general. The corpus messages run from 39 to 156 characters; nothing here says what happens at a much larger input, where the input stops being a rounding error and the attention cost starts to show.

## What would make it move?

Three things, none of them measured here, and each one is a run rather than an opinion.

- **A much longer input.** The interesting test is a prompt near the context edge, not a text message. That is a different run with different items.
- **A different region or a different machine.** Latency measured from one place is one place's latency; the number includes the network between here and the API.
- **Load.** This run was sequential and unhurried. A production loop with fifty calls in flight measures queueing as much as inference, which is exactly the mistake the chat arm's p95 made in yesterday's cost measurement.

## What this cannot tell you

It says nothing about throughput, only about a single call's round trip. It says nothing about cost, which is the other half of the decision and was yesterday's instalment. And it is one model on one day: the flat line is a fact about this model at these lengths on 20 December, not a law about decision APIs.

## What to watch

- **The long-input run.** When the item set grows a long-document slice, the same method answers the question this one cannot.
- **The weekly repeat.** If the baseline moves by more than the noise between instalments, the flat line was a property of the day rather than of the model.

## Sources

- Our run, 20 December 2026: 150 items, decision arm only, one typed yes/no question, latency measured on this machine and recorded per item. https://github.com/twoway681/blogger-seo-platform/blob/main/docs/desk/comparison/results-latency-2026-12-20.json
- Google, Decisions API documentation, read 20 December 2026. https://ai.google.dev/gemini-api/docs/decisions - "A yes/no question returns the calibrated probability that the answer is yes"; "It generates zero text tokens, so output token usage is always 0".
- Google, Gemini API pricing, read 20 December 2026. https://ai.google.dev/gemini-api/docs/pricing - Gemini Decision 2: "Input price (text, image, video, audio, PDF) | Free of charge | $0.10"; "Output price | Not applicable (0 output tokens)".
- The item set: `docs/desk/comparison/items.json`, seed 20261217, SHA-256 `91582147bdb4d6fb90f5f4c1505d3070a4b4344317f0bc37db2b8bd2f73f72ba`.

Checked 20 December 2026: every figure in the table re-computed from the run file, and the quartile boundaries checked so no item is counted twice.

By AI Pulse
