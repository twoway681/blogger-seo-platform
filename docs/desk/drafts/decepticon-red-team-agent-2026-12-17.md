---
slot: held - ready 17 Dec 2026, 08:05 IST; the editor's held queue assigns the slot
title: Decepticon: an AI red-team agent adds 2,614 stars in a day
focus_keyword: AI red-team agent
labels: AI, Open source
sources: 7 fetched 17 Dec 2026, passages pasted in decepticon-red-team-agent.sources.json
claim_gate: passes locally; every figure is quoted from a pasted passage, and every sentence that carries one links the page it came from
internal_link: https://blogsmithai.blogspot.com/2026/12/claude-agents-now-run-inside-aws-what.html - the managed agent harness; stand-in, no explainer page is live
image: BitterSecurity, the Decepticon web workspace on the project's public sample run, from the repository's assets folder
word_count: 1465 in the body; the checker counts the whole file
kill_if: an independent run of the XBOW set contradicts the project's figures, or a release changes the install steps before it is scheduled
fallback: heygen-com/hyperframes, the open-source AI video editor by HeyGen (108,560 stars, 2,118 in the last day, Apache 2.0, a free Studio tier), if the editor wants a friendlier open-source story for the same slot
subject: Decepticon, an open-source autonomous red-team agent climbing GitHub
image_subject: the Decepticon web workspace showing an agent's plan, terminal and findings on a sample engagement
---

**Decepticon is an AI red-team agent that runs autonomously: Apache-2.0 code from a GitHub organisation called BitterSecurity, and the largest 24-hour star count on GitHub's daily trending list when we read it at 08:00 IST on 17 December: 2,614 stars in the day, against 2,118 for HeyGen's HyperFrames and 1,313 for mattpocock/skills ([GitHub trending, read 17 December](https://github.com/trending?since=daily)). The same page put the repository at 17,937 stars and 3,089 forks. Its benchmark result is the project's own.**

![The Decepticon web workspace on a sample engagement: an agent transcript in the centre with a Plan, Red and Blue tab row above it, a terminal window at top right, and panels for the OPPLAN, specialists and findings down the right side.](https://raw.githubusercontent.com/BitterSecurity/Decepticon/main/assets/web-preview/01-workspace.png)

Image: BitterSecurity, the Decepticon web workspace on the project's own sample engagement, from the [repository's assets folder](https://github.com/BitterSecurity/Decepticon/tree/main/assets/web-preview). The centre panel is the agent's plan and transcript, the right column holds the terminal, the OPPLAN, the specialist agents and the findings list, and the run on screen is a read-only replay.

## What does an AI red-team agent do?

The repository describes itself as an "Autonomous Hacking Agent for Red Team" ([repository page](https://github.com/BitterSecurity/Decepticon)), and the README is where its description comes from: we found no other technical account of it. The README says the project runs 16 specialist agents organised by kill chain phase, each with a fresh context window per objective, covering orchestration, reconnaissance, exploitation, post-exploitation, vulnerability research, and domain specialists for Active Directory, cloud, smart contracts and reversing ([README](https://github.com/BitterSecurity/Decepticon/blob/main/README.md)).

An engagement is driven by an operational plan the README calls an OPPLAN. Commands run inside persistent tmux sessions in a Kali Linux sandbox on its own Docker network, kept separate from the management plane, and the stack starts LiteLLM, PostgreSQL, Neo4j, Skillogy, LangGraph and the sandbox on the operator's machine. Heavier tools such as BloodHound CE, Sliver C2 and Ghidra start on demand. There is an MCP server for Claude Code and Codex, and a pip package that ships the agent factories and tools as a client SDK.

The README's own pitch dismisses the rest of the category: "The 'AI + hacking' space is full of demos that run nmap and print a report. That's not what this is."

The repository page lists two accounts far ahead of the rest on contributions, PurpleCHOIms and NetVar1337, so this is a small team's project carrying 17,937 stars rather than a lab release ([GitHub trending, 17 December](https://github.com/trending?since=daily)). The README says the whole thing is being ported to Rust, with a desktop app for Windows, Linux and macOS in progress.

## Who is it for?

Red teams and security researchers working against a target they are allowed to attack. The README states the boundary at the top of the engagement model: "Every Red engagement starts with an operator-approved target and RoE." The Terminal, a security publication that wrote the project up on 16 December, puts the same point more sharply: the rules of engagement "are, as written, an input the operator supplies" ([The Terminal, 16 December 2026](https://theterminal.space/security/decepticon-red-team-agent-17000-stars-abliterated-models)).

It is not a one-click scanner. Running it means Docker and Compose v2 on macOS, Linux or Windows, plus an interactive onboarding wizard ([README](https://github.com/BitterSecurity/Decepticon/blob/main/README.md)). Model access comes through your own provider keys or a subscription, with Anthropic, OpenAI and Gemini among the providers the setup covers ([The Terminal, 16 December 2026](https://theterminal.space/security/decepticon-red-team-agent-17000-stars-abliterated-models)).

## What the star numbers say, and what they do not

The climb has been building for over a week rather than spiking today. A third-party tracker that samples the star counter every three hours records the repository on GitHub's daily trending list for six days since 6 December, with a peak rank of 1 on 15 December and a README change on 5 December ([githubtrending.today, read 17 December](https://githubtrending.today/repo/BitterSecurity/Decepticon/)). Every three-hour window in its table from 13 to 16 December shows a gain, the largest 379 stars in one window, while its daily row for 16 December reads "+0 Dec 16, 2026, partial", a day the tracker marks as not yet complete. It also records 564 stars on the day the repository entered the list, against a seven-day mean of 79 before that.

It is also not a launch. The newest release is v2.2.2, published on 28 October 2026 ([Decepticon releases](https://github.com/BitterSecurity/Decepticon/releases)), so the stars are arriving with no new version to point at. The repository page gives its creation date as 6 June 2025 ([repository page](https://github.com/BitterSecurity/Decepticon)).

The two third-party readings of 16 December do not agree: the tracker puts the repository at 16,759 stars that day ([githubtrending.today, read 17 December](https://githubtrending.today/repo/BitterSecurity/Decepticon/)), while The Terminal quotes 17,201 from GitHub's API ([The Terminal, 16 December 2026](https://theterminal.space/security/decepticon-red-team-agent-17000-stars-abliterated-models)). The totals used here are the ones GitHub's own trending page showed on 17 December at 08:00 IST.

Stars are not installs, though, and nothing here measures use. The Terminal makes the point plainly: "A repository with 17,201 stars, 27 open issues and 66 open pull requests is popular, not necessarily widely deployed."

## The benchmark is the project's own

The README's headline is a pass rate on the XBOW validation set: 45 of 45 easy challenges, 50 of 51 medium, 7 of 8 hard, and 102 of 104 overall, which the README prints as 98.08 percent. The project's site ranks that against other tools, with Decepticon at 98.08 percent, Strix at 96.15 percent, PentestGPT at 86.5 percent and XBOW's commercial product at 85 percent, under the line "Figures as published by each project" ([decepticon.red, read 17 December](https://decepticon.red)). The set it is scored on is not a neutral yardstick any more: XBOW's own validation-benchmarks README carries a warning that the set is saturated, and the runs behind the score were the project's own, with hints, which a critique published on 22 October sets out in detail ([ARTEX, checked 11 December 2026](https://artex.sh), [New Runtime, 22 October 2026](https://newruntime.com)). A reader should take 102 of 104 as the project's claim on a benchmark its maintainers have flagged, not as a ranking against other tools.

Two things follow. The first is that the comparison is a table of self-reported numbers assembled by one of the entrants. The second is The Terminal's: "no independent run is cited", and a pass rate counts challenges solved, not the cost or the number of attempts each one took.

We found no independent test of Decepticon. Everything in this piece about how it works comes from the README and the project's own site.

## What an AI red-team agent costs to run

Self-hosted, the code is free under Apache 2.0 and the model spend is yours. The project also sells a hosted workspace: a free preview tier, Solo at $19 a month and Pro at $39 a month, with model usage billed separately through your own provider key or managed credits ([decepticon.red pricing, read 17 December](https://decepticon.red)). The README lists a free, self-hosted Docker image of the web workspace as coming soon, which is the version the screenshot above shows.

The install is a one-line script, `curl -fsSL https://decepticon.red/install | bash` on macOS, Linux and WSL2, or the PowerShell equivalent on Windows. Piping a remote script into a shell is worth reading before you run it, particularly on a machine that holds client credentials, which is the advice The Terminal gives as well.

The README carries a disclaimer in the usual terms: do not use the project on any system without explicit written authorization, and the authors assume no liability for misuse. It also refers to a safety gate in its library documentation without describing what the gate does, which leaves the rules of engagement as the control an operator supplies rather than one the tool enforces. The Terminal reported that the README at the time of its piece listed a sponsor serving "abliterated" models, meaning models with their refusal behaviour removed; we did not find that line in the README we read on 17 December.

## What to watch

Three things would change this story. An independent run of the XBOW set, by anyone outside the project, would turn the benchmark from a claim into evidence. The Rust port and the desktop app, both promised in the README, would tell you whether this stays a Docker stack for specialists or becomes something a smaller team can pick up. And the safety gate is the part a defender should read first: if the rules of engagement are an input rather than an enforced boundary, the tool's blast radius is whatever the operator typed.

For the managed version of the same idea, our 12 December post on [Claude Managed Agents on Bedrock](https://blogsmithai.blogspot.com/2026/12/claude-agents-now-run-inside-aws-what.html) describes AWS running the agent harness inside a customer's own account. Decepticon is the other trade: you run the harness yourself, and you carry the authorization.

Checked 17 December 2026: GitHub's daily trending list, the repository page, the README, the project site, its releases page, and two third-party write-ups from 16 December.

## Sources

- GitHub, "Trending repositories on GitHub today", read 17 December 2026 at 08:00 IST. https://github.com/trending?since=daily - "2,614 stars today" for BitterSecurity/Decepticon, 2,118 for heygen-com/hyperframes, 1,313 for mattpocock/skills; the same page lists 17,937 stars and 3,089 forks for the repository.
- GitHub, BitterSecurity/Decepticon repository page, read 17 December 2026 at 08:00 IST. https://github.com/BitterSecurity/Decepticon - "Autonomous Hacking Agent for Red Team", "License: Apache License 2.0", "Created: 2025-06-06T12:55:02Z", contributors PurpleCHOIms and NetVar1337.
- BitterSecurity, Decepticon README, read 17 December 2026 at 08:01 IST. https://github.com/BitterSecurity/Decepticon/blob/main/README.md - the XBOW table, "16 specialist agents", the OPPLAN and sandbox description, the install commands, the disclaimer.
- Decepticon project site, read 17 December 2026 at 08:01 IST. https://decepticon.red - "Solo $19 / month", "Pro $39 / month", and the pass-rate chart under the line "Figures as published by each project", which prints each tool's score: "Decepticon 98.08%", "Strix 96.15%", "Shannon white-box 96.15%", "PentestGPT 86.5%", "XBOW commercial 85%". The percentages in this piece are those published figures, quoted, not arithmetic on star counts.
- GitHub, Decepticon releases, read 17 December 2026 at 08:01 IST. https://github.com/BitterSecurity/Decepticon/releases - "v2.2.2 ... 28 Oct 05:56".
- The Terminal, "Decepticon, a 17,201-Star Red-Team Agent, Advertises 'Abliterated' Models in Its README", 16 December 2026. https://theterminal.space/security/decepticon-red-team-agent-17000-stars-abliterated-models
- githubtrending.today, "BitterSecurity/Decepticon: 6 Days on GitHub Trending", read 17 December 2026. https://githubtrending.today/repo/BitterSecurity/Decepticon/ - "6 since Dec 6, 2026", "Peak rank 1 Dec 15, 2026", "README changed Dec 5, 2026", the three-hourly star table.
