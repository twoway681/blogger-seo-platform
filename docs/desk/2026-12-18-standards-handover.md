# Standards handover - 18 December 2026

The morning run over `docs/desk/drafts` on `main`, what changed since yesterday, what is
still blocked, and one thing about the sources files that the gate cannot catch. The register
(`docs/desk/standards.md`) carries the blocks in §5 and the fix list in §6.

## The run

`node scripts/desk/standards-check.cjs` at 09:45 IST over four files: 0 blocked. The clean
exit is again not the answer; the reading found two blocks, one live correction and one
sources-file problem.

There is a new file in the folder: `2026-12-17-0930-ftc-google-gemini-children.md`. It is not
a pending draft. Its note says `slot: none` and that it published on 17 December at 09:59 IST,
so a check on it produces corrections to a live piece rather than a block. Worth knowing
before the next person reads a "draft" in this folder as something that has not run.

## Where each piece stands

**Decepticon: cleared.** The editor did what yesterday's block asked and more. The five
first-person singulars are gone, the tracker sentence now says "every three-hour window" and
adds that the daily row for 16 December is a flat partial reading, and a new paragraph
reconciles the two readings of 16 December (16,759 from the tracker, 17,201 from The
Terminal) instead of leaving the disagreement for a reader to find. I re-checked the figures
against the pasted passages on 17 December and nothing else moved. It can run.

**Oracle capex: still blocked, on the headline and the lede.** The caption clause and the
lane-link description were fixed. The headline no longer says Nvidia funds the build, and the
replacement, "Oracle AI Capex: Who Pays for a $90 Billion Build?", introduces a new fault:
$90 billion is the floor of the fiscal 2027 capex guidance (the body prints the range), it is
less than the $110 billion of deferred outlay the piece is about, and the release's own chart
sizes the remaining buildout at about $220 billion. The lede sentence from yesterday is
unchanged, so the scope is still wrong: Semafor reported a $15.7 billion equipment facility,
not Oracle's $25 billion of vendor financing, and the 10-Q says the facility is undrawn. Both
fixes are named in §6.

**Shader guide: parked, one fix outstanding.** The slot is cleared, which is what the hub
condition asked for, and the note now explains why. The caption still says "published by
Activision", which is yesterday's fix and is the only copy change it needs. The parking note's
condition is also stale in a small way: it waits for the guides handover to name what to cut,
and the handover already does (section 3: the stutter guide's shader H2 and the lane-registry
row). What it is really waiting for is the editor making that cut.

**FTC Google settlement: live, two corrections.** "In November we wrote about California's
executive order on an AI emergency shutoff" is wrong twice: our post is dated 12 December
2026 and it opens by saying Newsom signed the order on 11 December. Everything else I checked
holds: the April 2025 notice update, the 2-0 vote, the stipulated-order note, the $1 billion penalty and the "largest amount ever obtained" quote, the
"SI-powered" wording and the writer's gloss that SI is the FTC's own abbreviation for super
intelligence, Phillips' title, Guided Learning running in AI Overviews and AI Mode, and the
BBC's petition and Los Angeles Unified detail. The image is Google's own Search experience
panel, and it shows the four options the alt names.

## The thing worth carrying forward: a clean gate over a partial paste

Four of the FTC piece's most specific claims are not in its `sources.json`: the April 2025
notice update, the order's "implement a program to comply with the COPPA Rule", Phillips'
title, and Guided Learning in AI Overviews and AI Mode. All four are in the live pages. The
pasted FTC text is 3,301 characters against 6,772 live, and the Google text 1,113 against
2,799.

So the gate passed a piece on a paste that could not prove four of its claims, and the copy
happened to be right. That is the failure mode §1 warns about ("if the pasted text is thin,
the figure passes on a weak match") arriving in a form the gate cannot flag at all: a claim
whose sentence is simply absent from the paste looks like a claim with no figure in it. The
check that catches it is a person reading the article against the full source, which is what
this seat is for. The cheap fix is to paste the whole release rather than the paragraphs that
carry the numbers, and the sources-file row is in §5.

## Open

- **Nothing here is published except the FTC piece**, so §4.1 to §4.14 stay unverified for
  the other three: header, H1, byline, About page, homepage list, `og:image`. Template work,
  not desk work.
- **The author is still unnamed**, and a byline needs a name.
- **Two pages, one query.** The shader guide and the live stutter guide still compete until
  the editor cuts the older page's shader H2 and moves the lane-registry row.

## Evening, 18:45 to 19:30: the GPU kill switch piece

The plan's 19:30 slot was Lyria 4, and there was no Lyria draft in the repo or on any branch
at 18:45, forty-five minutes before the slot. That is the gap main is closing: the editor's
drafts were on the editor's box, commits local only. Main sent the replacement piece, the GPU
kill switch, as markdown plus the generated HTML, and asked for a block or a clear before the
slot.

What the first version had, and what changed:

- McGuire was quoted as saying the technology "may not be reliable" and "cannot substitute
  for export controls". Those are Reuters' words for his point. The paraphrase is now
  unquoted and named as Reuters', with his verbatim sentence kept.
- The alt said "total rack power of 1.30 megawatts"; the overlay in the picture says "Total
  Superpod Power". One word.
- "GPU kill switch", the focus keyword, was in the title and the labels but not the lede or an
  H2 (editor-standards section 3). One clause in the lede fixed it.
- The slot line read "this is tonight's slot and it is live" before it was live, which a queue
  could read as already published. It now says the slot is confirmed.

What I verified against the live sources rather than the pasted ones: TechCrunch's two
quotations verbatim, Reuters' "within the next couple of weeks" verbatim, Business Insider's
GPS-in-Chinese-territory line and the November Malaysia loophole, NVIDIA's Fleet Intelligence
wording and its 11 May 2026 date, Congress.gov's H.R.3447 (introduced 15 May 2025, the
location-verification mechanism, ordered reported 42-0 on 26 March 2026), Commerce's
press-release index with nothing on tracking or a kill switch, and the hearing page's date,
witness and testimony download. TechCrunch's "next month" and Reuters' "couple of weeks" sit
side by side and the piece names them as a difference, which is the right handling of two
accounts that disagree. The headline's "Wants" matches the body's "is drafting".

The corrected version was a four-line diff and cleared at 18:52.

What I could not check: `gpu-kill-switch-rule.sources.json` was not in what main sent and is
not in the repo, so the paste itself is unverified. After this morning that is the one check
this seat cannot do, and it is why the sources file belongs in the repo beside the draft.

Runner note: `voice-1` fired four times on the piece and every one was Lutnick saying "I
think" inside quoted testimony. A quoted speaker keeps their I, so the check should skip
quoted spans and does not; recorded in 3.1.

## Where the branch is

`desk/standards-editor`, committed locally. This box has no GitHub write credentials, so the
branch is not pushed; the changed files go to main with the report.
