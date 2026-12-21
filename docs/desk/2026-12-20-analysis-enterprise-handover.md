# Analysis and enterprise handover - 20 December 2026

Analysis and enterprise reporter, branch `desk/analysis-enterprise-reporter`. Two commits in
this patch series: the token-economy draft from 19 December, which never reached main, and
today's Anthropic draft. Nothing published.

## 1. What is in this branch

| Commit | Files | What it is |
|---|---|---|
| 1 (re-sent) | `docs/desk/drafts/token-economy-openrouter.md`, `.sources.json`, `2026-12-19-analysis-enterprise-handover.md`, one `candidates-ai.md` row | The 19 December piece. It was sent as a patch on 19 December and is still absent from origin/main, so it is re-cut against today's main and re-sent rather than assumed delivered. 1,174 words, gate clear, no flags. |
| 2 (today) | `docs/desk/drafts/anthropic-pretraining-block.md`, `.sources.json`, `2026-12-20-analysis-enterprise-handover.md`, one `candidates-ai.md` row | Today's piece. 1,258 words, gate clear, one flag (`read-2`, "the best Chinese models" inside Anthropic's own quoted sentence). |

## 2. Today's piece

Title: **Anthropic Will Block Pretraining Work on the Next Opus**. Focus keyword: `Anthropic
pretraining`. Held, not scheduled.

Anthropic's post (18 December, Sam McCandlish) is an announcement, so the piece is the reading
of it a builder needs:

- **What is blocked.** Pretraining data, tokenizers, architectures, optimizers and scaling, at
  all model sizes, for all users by default; visible blocks; automatic fallback to an earlier
  model in Anthropic's apps, opt-in on the API; non-LLM machine-learning work is not targeted;
  the blocks are admitted to be imperfect.
- **The second mechanism.** Since Fable 5.2, training changes limit how fast released models
  improve at pretraining methods, architectures and kernels. That is in the weights, not a
  request filter, and the piece says so because it changes what a builder can do about it.
- **Why.** Compute multipliers: a medium one may halve the chips needed, three that halve
  divide by eight, and "a multiplier that once took humans over a year to find might now be
  found by a state-of-the-art AI model in hours".
- **Who pays.** Customers lose the frontier model mid-task; Anthropic concedes "commercial
  costs"; its own research models are exempt, with the argument that it can guard what it finds
  itself. TechCrunch's headline question (safety or kneecapping competitors) is reported as the
  question, with its own tally of the reaction.
- **What a builder does.** Test the gap between general capability and research capability, handle
  fallback in the harness, and treat kernel and RL work as a door that closes later rather than
  never.

Internal link: the 16 December DeepSeek/Huawei post, which explains what a pretraining run is
and why kernels matter.

## 3. Decisions for the editor

- **Slot.** Held. This is the biggest AI story of the weekend and it is an announcement, not a
  price story, so it does not fit the "price, cost or routing" shape planned for 19:30 today.
  If the editor wants it today, it takes 09:30 and A0 moves; if not, it is the strongest
  Monday candidate and it will keep for a day because the next Opus has not shipped.
- **The exemption is the story's live wire.** The piece reports Anthropic's argument and the
  criticism without adjudicating; an edit that drops either side turns it into a press release
  or an attack.
- **Image.** Anthropic's own evaluation chart from the post (honesty 1,137 against 1,118;
  wrong-fact rate 86.7 against 87.3), which is the evidence for the claim that the training
  changes cost little elsewhere. It hotlinks from assets.claude.com without a referer, checked
  today. The post's social card is a generic "News" collage and would not have been an image of
  the subject.

## 4. The re-sent token piece

The 19 December patch did not land on main, and the check `git log origin/main -- <path>` shows
it absent today, so it is in this series. It is the natural 19:30 today if the editor still
wants a price story: it links A0 (per-million-token pricing) from the other direction, with the
year of OpenRouter data on how the bill actually moves.

## 5. How this reaches main

Two patches, one per commit, cut with `git format-patch origin/main`, named
`desk-analysis-enterprise-<date>-<sha8>.patch`. `check-patch-against-main.sh` was run on both
and the output is in the report.
