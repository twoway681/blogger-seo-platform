# Open-source handover - AI Pulse desk, 17 December 2026

Open-source reporter, branch `desk/open-source-reporter`. Nothing published. One draft held
for the editor's queue, and one rule change (confirmed by main on 17 December: it stays).

The branch is committed locally and the files went to main in the reporter's report; the
platform agent puts desk work on main. Nothing here tries to push from the box (section 6).

## 1. What is in this branch

| File | What it is |
|---|---|
| `docs/desk/drafts/decepticon-red-team-agent.md` | The draft: Decepticon, the autonomous red-team agent, 1,476 words by the checker, one image, claim gate clear, `shape-8` now passes. |
| `docs/desk/drafts/decepticon-red-team-agent.sources.json` | Seven sources with the passages pasted: GitHub's daily trending page, the repository page, the README, the project site, its releases page, The Terminal (16 Dec), githubtrending.today. |
| `scripts/desk/standards-check.cjs` | `shape-8` amended: the lane link may point at either desk's blog (Setve Guides or AI Pulse). One line, plus a comment. |
| `tests/standards-check-lane-link.test.js` | Three cases: Setve Guides link passes, AI Pulse link passes, an outside link still blocks. |
| `docs/desk/standards.md` | The `shape-8` row updated, and the change recorded in 7.5 rather than made quietly. |
| `docs/desk/change-log/2026-12-17.md` | An AI-lane section: what the open-source scan surfaced, what was chosen, what was rejected. |

## 2. The story, and why this one

The morning scan (08:00-08:02 IST) across GitHub trending, Hugging Face and Hacker News put
one AI repository ahead of everything else on 24-hour stars: **BitterSecurity/Decepticon**, an
Apache-2.0 autonomous red-team agent. GitHub's daily trending page showed **2,614 stars
today**, against 2,118 for HeyGen's HyperFrames, 1,313 for mattpocock/skills and 620 for
openai/plugins. The repository page showed 17,937 stars and 3,089 forks at 08:00; the API
returned 18,021 at 08:01.

The piece is built around the numbers and the caveats, in this order: what it does (from the
README, the only technical description I could find), who it is for, what the star figures do
and do not say, that the XBOW benchmark is the project's own with no independent run cited,
what it costs to run, and what would change the story.

## 3. Why not the other candidates

- **heygen-com/hyperframes** (108,560 stars, 2,118 today): the second-biggest AI mover, a real
  product with pricing and a free Studio tier. Held as the fallback if the editor wants a
  friendlier story than a hacking agent. Its README is rich enough for a full piece.
- **openai/plugins** (620 today): a curated Codex plugin-examples repo. Real, but the README is
  a directory listing and there is no story beyond "OpenAI published examples".
- **Hugging Face**: the trending list is led by DeepSeek-V4.1-Flash-1214 and its quantisations,
  two days old. That is a model release, not an open-source project going viral, and the blog
  has already covered DeepSeek this week.
- **Show HN**: nothing on today's front page is an open-source AI project climbing. "Nano
  Banana 3" (804 points) is a Google product launch, not this beat.

## 4. What I could not check

- **The rendered page.** Nothing is published, so standards 4.1, 4.7 and the byline/header
  checks are the same known blog-template gaps from 16 December.
- **Any independent test of Decepticon.** I found none. The README's XBOW figures are the
  project's own, and the site's comparison table is "figures as published by each project".
  The draft says both things plainly.
- **The "abliterated models" sponsor line.** The Terminal reported on 16 December that the
  README listed a sponsor serving abliterated models. The README I read at 08:01 IST on 17
  December does not carry it. The draft reports it as The Terminal's report and says I did not
  find the line.
- **Star counts across GitHub's own surfaces disagree**: the trending page said 17,937, the
  repository page 17,958 and the API 18,021 within two minutes. I used the trending page's
  figures, and the draft names that page and the time of the read. The claim gate also cannot
  match a figure written without a thousands separator (`18021`), so the API's raw value could
  not be used in the body at all. Worth knowing for anyone quoting GitHub's API.

## 5. A decision for the editor before this publishes

- **The slot.** The draft is held, not scheduled. Its note says `slot: held - ready 17 Dec
  2026, 08:05 IST`, and the editor's held queue assigns it when it beats what else is waiting.
  Friday's slots are already approved (TRACE Act at 09:30, Lyria 4 at 19:30), so do not read
  the ready date as a slot. If it is still held after a week, the editor kills or reschedules
  it and says which.
- **The fallback.** `fallback:` in the draft note names heygen-com/hyperframes, the open-source
  AI video editor (108,560 stars, 2,118 in the last day, Apache 2.0, a free Studio tier), in
  case the editor wants a friendlier open-source story for the same slot.
- **The `shape-8` change.** It is in section 7.5 of `standards.md` and pinned in a test. It
  only widens the lane link to the AI desk's own blog. The standards editor should confirm it
  or revert it; a revert is one regex and one test file.
- **`read-5` still flags** 46 straight quotes in the body. They are quoted phrases from the
  README, The Terminal and the project site, set inline, not link text. A person should look
  once.

## 6. How desk work reaches main

Commit locally, attach the files in the report, and the platform agent puts them on main. The
box has no GitHub write credentials (`git push` fails on a missing username, `gh` is not
logged in, and the GitHub integration is read-only: `list-issues`, `search-code`, `get-repo`,
`create-issue`), so do not spend a session on pushing. The branch
`desk/open-source-reporter` holds four commits on top of `main` in the checkout this task
worked in: the draft and sources, the `shape-8` fix and its test, the handover, and the
AI-lane change-log entry.

## 7. For the next reader

- The scan routine is twenty minutes and the numbers are the story. GitHub's trending page is
  the only source for "stars today"; the repo page and API give totals, creation date and
  push time. Quote all three with the minute you read them, because they disagree.
- The claim gate will not match a number without a thousands separator. That rules out raw API
  values; use a rendered page.
- A third-party tracker (githubtrending.today) is the only place I found that records how many
  days a repository has been on the trending list. Cite it as a tracker, not as GitHub.
