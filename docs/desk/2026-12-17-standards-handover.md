# Standards handover - 17 December 2026, second run

What the morning check found, what it cleared with evidence, and what the next person on
this seat should not repeat. The register is `docs/desk/standards.md`; the blocks and the
fix list for the editor are in §5 and §6 there.

## The run

`node scripts/desk/standards-check.cjs` at 09:45 IST on the three drafts in
`docs/desk/drafts`: 0 blocked, 1 flag (`voice-1`, five instances, Decepticon). The clean exit
is not the answer. Everything below is what reading the drafts found that the script cannot
see.

## Cleared, with the check that cleared it

**Oracle capex.** The two quotations the sidecar's excerpt does not carry are verbatim in
the full transcript, checked against the page: "replace a majority of the value of those
removed contracts within the quarter itself at similar or better terms", and "in the first
weeks of December, so after our quarter close". "Capital Funding" is the release's own
heading (it reads "Capital Investment Program and Capital Funding"). Meta as "a more recent
partner" is on the call. Every other figure matches the pasted passage, and the $110 billion
deferral is printed as $110 billion rather than computed from its three parts. The image is
Oracle's funding bridge chart, opened and looked at: it carries ~$25B vendor financing, ~$45B
BYOH, ~$40B prepayments, ~$90B other cash flows, $20B final capital raised and the "~50%
reduction in upfront cash requirements" line, so the alt text is an accurate description of
the picture and the caption's "about half" comes from the chart itself.

**Decepticon.** 2,614 / 2,118 / 1,313 stars today, 17,937 stars and 3,089 forks, v2.2.2 on
28 October, $19 and $39, 98.08% with 45/45, 50/51 and 7/8, 16 specialist agents, Apache-2.0,
created 6 June 2025: all in the pasted passages. The tracker's 6 days since 6 December, peak
rank 1 on 15 December, README changed 5 December, +564 on entry day against a 7-day mean of
79, and the +379 three-hour window are all in its text. The Terminal's quoted "17,201 stars,
27 open issues and 66 open pull requests" is verbatim, and so is its "input the operator
supplies". 2,614 is the highest star count on the trending page we read (next is 2,118), so
the superlative holds for that page and that minute. The screenshot is the project's own
sample workspace with the Plan/Red/Blue tabs, the OPPLAN, the specialists and the findings
list, and it says on screen that the run is a read-only replay, which is what the caption
claims.

**Shader guide.** 16GB is NVIDIA's own words ("Driver Default (currently 16GB)"), not a
recalled default. Valve's note is dated 13 December 2017 and does say the feature "can be
disabled via a new entry in the Settings dialog". "Just a few seconds" against "several
minutes on a typical PC" is Microsoft's sentence about its own feature. Windows 11 24H2, AMD,
Intel, NVIDIA and Qualcomm, the move to the Epic Games Store and Steam, and Epic rolling it
out for Fortnite are all in the Microsoft post. 30,000 and 10,000 PSOs, the 20-30 seconds,
and the UE 5.5 gap on global graphics shaders are in Epic's post. The screenshot shows the
Precompiled shaders installed panel in the bottom left under three soldiers and the Call of
Duty logo. Both in-body lane links resolve: the stutter post and the Oblivion post are both
live on Setve Guides.

## Blocked

Oracle capex: `head-1` on the headline and the lede (state and scope), and `img-4` on a
caption clause with no source. Decepticon: `voice-1`, five first-person singulars, flagged on
the first run and unchanged on this one. Shader guide: no block, one caption fix and one hub
condition. The detail is in the register, and none of the three is mine to rewrite.

## Runner and process notes

- `img-2` no longer truncates an alt at an apostrophe. Verified today with a synthetic draft
  whose alt is "Oracle's funding bridge chart, showing vendor financing and prepayments": it
  parses as one value. The analysis handover reports it as a live bug and the writer rewrote
  a correct alt to dodge it; the report is stale. Recorded in §3.1.
- `node --test tests/desk-standards.test.js` is 15 pass, 0 fail on a checkout with no
  `node_modules`, so the desk's rules can be run before any install.
- `voice-1` stays a flag in the script, because the script cannot always tell a written I
  from a quoted one, and it is a block for the desk: §4.16 now says so. A rule that only
  flags is a rule that comes back unchanged the next morning, which is exactly what happened.

## Corrected in the register

- The first-run entry claiming "the games calendar has it at 18 December 09:00" was wrong:
  no such file exists. `docs/desk/calendar.md` has January and February dates and the
  standing rules, and the 09:00 morning slot is in `docs/desk/publishing-cadence.md`. The
  shader guide's note agrees with the cadence and with nothing else, and §4.17 now says so.
- `editor-standards.md`'s template opened the body with an H1, which its own rule 3 forbids
  and `shape-2` blocks. The template now opens with the lede, with a line saying why. That
  was the open question from 16 December; it is closed, and no draft was affected.

## Open

- **Nothing is published, so nothing in §4.1 to §4.14 has been checked on a rendered page.**
  The header, the H1, the byline, the About page, the homepage list and `og:image` are the
  same template gaps as 16 December and they need the app owner, not the desk.
- **Who the author is.** Still nobody. A byline needs a name and a page behind it.
- **Two pages, one query.** The shader guide and the live stutter guide will compete until
  the stutter guide's shader H2 is cut back and the lane registry moves. That is the
  editor's change, and it has to land with the publish.
- **The AI lane's held queue.** Two AI drafts are held with no slot. Today's AI slots are
  taken (09:30 and 19:30 per the plan), so the editor assigns or kills them; the standards
  side has no view on which.

## Where the branch is

`desk/standards-editor`, committed locally. This box has no GitHub write credentials, so the
branch is not pushed: the files go to main with the report.
