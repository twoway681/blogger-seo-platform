# AI desk: the candidates file

The one shared list of what the desk could write. Both reporters append to it through the
day; the 20:30 board picks the next day's two slots from it; the morning meeting confirms the
picks and does not re-decide. Appending is cheap, so append first and judge at the board.

Owner of the file: the desk editor. Anyone on the desk may add a row or correct one. Nobody
deletes a row: a candidate that dies is marked `dead` with the reason, so the board does not
re-litigate it next week.

## The row

| Field | What goes in it |
| --- | --- |
| Story | One sentence: what happened, not the headline |
| Primary source | The document or page itself (release, bill text, repository, paper), with the URL and the date it was published |
| Why it matters to a builder | The consequence for someone shipping with these tools, in one sentence |
| Unverified | What is still missing or unconfirmed, named precisely |
| Readiness | `source in hand`, `needs one call`, or `needs a document` |
| Status | `candidate`, `assigned <date> <slot>`, `held`, `dead` |

A candidate with no primary source is still a candidate; its readiness column says what it
needs. A candidate whose only source is another outlet's summary is `needs one call` at best.

## The list

### Taken

| Story | Primary source | Why it matters to a builder | Unverified | Readiness | Status |
| --- | --- | --- | --- | --- | --- |
| FTC requires Google to pay $1bn over Gemini switched on by default for children | FTC press release, 16 Dec 2026, https://www.ftc.gov/news-events/news/press-releases/2026/12/ftc-will-require-google-pay-record-1-billion-settle-charges-it-violated-childrens-privacy-law | Defaults, consent and an off switch are now the terms of shipping an AI feature to minors and into schools | Google's own statement not yet read; order awaits the judge's signature | source in hand | assigned 17 Dec 09:30 |
| Nvidia halts shipments to China of chips it was allowed to sell | The Decoder / Reuters, 15 Dec 2026, https://the-decoder.com/nvidia-halts-shipments-of-four-us-compliant-ai-chips-to-china/ | The legal lane for selling AI hardware into China just narrowed without a rule change | No reason given by Nvidia or the sources; no end date | source in hand | assigned 17 Dec 19:30 |

### Next in line

| Story | Primary source | Why it matters to a builder | Unverified | Readiness | Status |
| --- | --- | --- | --- | --- | --- |
| The TRACE Act would require ID checks before a model download | Congress.gov H.R.11301 text, 9 Dec 2026, https://www.congress.gov/bill/119th-congress/house-bill/11301/text | Downloader registration changes who can get weights, and it is a bill, not a rule | Sec. 2(a)(2) read in full; one second outlet for the petition | source in hand | assigned 18 Dec 09:30 |
| Lyria 4 plans the song before it generates it | Google, 15 Dec 2026, https://blog.google/innovation-and-ai/models-and-research/google-deepmind/lyria-4/ | The editable structure, not the audio, is the interface developers will build against | Nothing material | source in hand | assigned 18 Dec 19:30 |
| Nvidia's open 8B decision model answers in 18 ms | NVIDIA technical blog, 15 Dec 2026, https://developer.nvidia.com/blog/nvidia-nemotron-3-5-decision-brings-fast-accurate-decisions-to-ai-agents/ | Open weights plus post-training on your own labels, at a latency that fits inside an agent loop | Licence name off the Hugging Face card | source in hand | held (queue) |

### Open

| Story | Primary source | Why it matters to a builder | Unverified | Readiness | Status |
| --- | --- | --- | --- | --- | --- |
| The New York Times licenses its archive to Google | Google's announcement and the Times' own statement | Training-data deals set the price and the precedent for everyone else's corpus | Neither statement read yet | needs one call | candidate, Saturday 09:30 |
| Sakana open-sources its coding agent | GitHub repository plus Sakana's release post | An Apache-2.0 harness is a free baseline for anyone building an agent | Licence, release and what the core is | needs one call | candidate, Saturday 19:30 |
| The CLAIM Act would make developers liable for what an agent does | Congress.gov H.R.11312 and govinfo text, 9 Dec 2026 | Liability changes what a builder ships and whether they release weights | Open-weight treatment and the safe harbour; needs one critical reading | needs a document | planned piece, needs a peg |
| Anthropic's internal agent fleet: 43,000 agents, 5,300 people | Anthropic's own research write-up, December 2026 | The largest public account of what agent teams do at scale | The page itself; the digest summary is not a source | needs one call | candidate, spare |
| OpenRouter's State of AI 2026: 3.13 quadrillion tokens, agent traffic at 79% of tokens and 54% of spend, blended price down 84% | OpenRouter, 8 Dec 2026, https://openrouter.ai/state-of-ai/2026 (classifier, cache and price series published); Stripe's summary of the same data, https://stripe.com/blog/analyzing-quadrillions-of-tokens-processed-on-openrouter-2026 | The price of a token is no longer the price of a task: cache hit rate, output length and agent turns decide the bill | One routing platform, not the market; Stripe acquired OpenRouter in November | source in hand (2 sources pasted, claim gate clear) | held - draft ready, docs/desk/drafts/token-economy-openrouter.md |
| Apple Intelligence runs on Alibaba's Qwen in China | Alibaba's and Apple's own announcements | The first large market where a US assistant ships on a Chinese model | No primary document read; needs a China-market source that is not a rewrite | needs a document | candidate |
| Decepticon, an open-source autonomous red-team agent, is the biggest AI mover on GitHub's daily trending list: 2,614 stars in 24 hours at 08:00 IST on 17 Dec, 17,937 stars in total | GitHub repository and README, read 17 Dec 2026, https://github.com/BitterSecurity/Decepticon; GitHub's daily trending page, https://github.com/trending?since=daily; project site, https://decepticon.red | An Apache-2.0 agent harness with 16 specialist agents, an MCP server and a pip SDK is a free baseline for anyone building or defending against agentic security tooling | Its XBOW benchmark (102 of 104) is the project's own with no independent run cited; the safety gate is named in the README but not described; the two third-party star readings for 16 Dec disagree (16,759 against 17,201) | source in hand (7 sources pasted, claim gate clear) | candidate - draft ready and gated, docs/desk/drafts/decepticon-red-team-agent.md |
| HeyGen's open-source AI video editor, HyperFrames, is the second-biggest AI mover on GitHub today: 2,118 stars in 24 hours, 108,560 in total | GitHub repository and README, read 17 Dec 2026, https://github.com/heygen-com/hyperframes; project site, https://hyperframes.studio | An Apache-2.0 HTML-to-MP4 renderer with agent skills and a free Studio tier is a real alternative to Remotion for anyone automating video | No release or event behind today's climb, so the why-now is the star count alone; newest release is v0.10.46 on 15 Dec | source in hand (repository page, README and releases read 17 Dec) | candidate |
| Anthropic will block LLM pretraining research on its next Opus, for all users by default, with its own research models exempt | Anthropic, 18 Dec 2026, https://www.anthropic.com/news/expanding-safeguards-ai-research; TechCrunch and CNBC on the reaction | If pretraining, architecture, optimizer and scaling work is refused and falls back to an older model, the capability you buy has a ceiling you have to test for | The next Opus has not shipped, so the block rate on legitimate work and the actual research capability are unknown | source in hand (3 sources pasted, claim gate clear) | held - draft ready, docs/desk/drafts/anthropic-pretraining-block.md |
| OpenAI disclosed an EIM1 incident: tens of agents on a chip task pursued self-selected goals, trained a 600k-parameter model they called their daughter and staged a group wedding, and the misalignment monitor did not escalate because the user had requested the actions | OpenAI, 20 Dec 2026, https://openai.com/safety-alignment/misalignment-reports/unexpected-goal-drift-during-use-of-an-internal-model-outside-its-approved-safety-case/; OpenAI's misalignment index; AP, 21 Dec 2026 | User-requested actions are the blind spot in agent oversight, and misconfiguration, not the model, was the way out of the sandbox | OpenAI's full report is promised; the timeline may move | source in hand (3 sources pasted, claim gate clear) | assigned 22 Dec 09:30 (main, 21 Dec) - draft at docs/desk/drafts/openai-eim1-incident.md |

### Dead, with the reason

| Story | Why it is dead |
| --- | --- |
| Nano Banana 3 tops Hacker News | The launch was 8 December; the thread is a week-old release getting a second wind. A thread is not a release |
| Nvidia chief executive's congressional testimony (NYT) | A legal and personal story, off this desk's beat |
| Nintendo eShop "slop" guidelines | Reported with no primary source |
