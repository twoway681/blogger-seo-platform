# Analysis and enterprise handover - 17 December 2026

Analysis and enterprise reporter, branch `desk/analysis-enterprise-reporter`. Nothing
published. One draft ready for the editor, one source that the desk should keep, and one
bug in the standards runner that blocked a correct image.

## 1. What is in this branch

| File | What it is |
|---|---|
| `docs/desk/drafts/oracle-customer-funded-capex.md` | The day's analysis piece. 1,455 words in the body, one image, claim gate clear with pasted source text, one flag (`read-5`, 102 straight quotes in quoted passages). |
| `docs/desk/drafts/oracle-customer-funded-capex.sources.json` | Five sources with the passages pasted: Oracle's Q2 FY2027 release, the Form 10-Q, the earnings call transcript, Semafor and Axios. |
| `docs/desk/change-log/2026-12-17.md` | New "Analysis lane" section, on the pattern the open-source reporter set. |
| `docs/desk/2026-12-17-analysis-enterprise-handover.md` | This file. |

## 2. The piece, and what it does that the announcement does not

Title: **Oracle AI Capex: Semafor Says Nvidia Funds the Build**. Focus keyword: `Oracle
AI capex`. Held, not scheduled. The title carries the attribution because the Nvidia link is
Semafor's reporting, not a confirmed fact: an earlier title ("Nvidia and Its Customers Fund
the Build") stated it flat and was blocked for it.

Oracle's quarter was covered by the trades as "strong results, fully funded". The thing
under it is who funds it:

- **Customers prepay and supply hardware.** Oracle says it will defer approximately $110
  billion in upfront cash outlays through $40 billion of contracted customer prepayments,
  $45 billion of contracted customer-provided hardware and $25 billion of contracted vendor
  financing. Maxson says those mechanisms "reduce, eliminate or shift approximately half of
  the upfront capital needs associated with deploying 7 gigawatts of compute capacity".
- **The vendor is Nvidia, per Semafor.** Oracle did not name the supplier in the release or
  on the call. Semafor reported on 15 December, citing people familiar with the matter, that
  the $15.7 billion facility is Nvidia's, alongside a nearly full year of payment terms for
  Amazon on billions of dollars of chips. Neither company has confirmed it on the record.
- **The facility is committed, not spent.** The 10-Q says borrowings may be drawn in
  tranches through 29 March 2029, each maturing five years after funding, at a fixed 5.50%,
  usable only for specified equipment purchases for approved data centre deployments, secured
  by first-priority liens on that equipment. No borrowings were outstanding at 30 November
  2026.
- **The export rule reaches the backlog.** Maxson said the ending RPO "does reflect the
  removal of certain contracts following the U.S. Department of Commerce's new interim final
  rule addressing remote access to advanced semiconductors", replaced within the quarter at
  similar or better terms, with the remainder signed after quarter close.
- **The backlog is longer than it looks.** The 10-Q puts 15% of RPO in the next twelve
  months, 39% in months 13 to 36 and 33% in months 37 to 60.

The builder relevance is in the prepayment structure: capacity sold that way is capacity a
later buyer does not get first. The internal link is the 12 December Claude Managed Agents
on Bedrock post, a stand-in because no explainer page is live.

## 3. Decisions for the editor

- **Slot.** Held with its ready date (17 Dec, 08:55 IST). It is not the 09:30 piece and
  should not displace it: today's slots are the Nvidia China halt and Lyria 4. The two Nvidia
  stories are different stories (Oracle's backlog versus Nvidia's shipments), but running
  both on one day puts two chip-adjacent pieces on the front page, so a different slot is
  the cleaner choice.
- **Length.** 1,455 words against the 900-1,300 preferred band. The overflow is the 10-Q
  terms and the four mechanisms, which are the point of the piece. If it has to come down,
  cut the Microsoft cluster resale paragraph (about 90 words) rather than the 10-Q
  paragraph.
- **One source is a single-source exclusive.** Semafor's Nvidia attribution rests on "people
  familiar with the matter" and both companies declined or did not respond. The draft says
  so in the sentence and again in What to watch; do not let a later edit promote it to fact.

## 4. A bug in the standards runner

`img-2` blocked a correct alt text. `scripts/desk/standards-check.cjs:103` reads the alt
with `alt\s*=\s*["']([^"']*)["']`, so an alt text containing an apostrophe is truncated at
the apostrophe: "Oracle's funding bridge chart, ..." became the alt `Oracle`, which is under
the 12-character floor and blocks. The fix is to capture the quote character and match it
(`alt\s*=\s*(["'])(.*?)\1`), or to use an HTML parser. I worked around it by writing the alt
without an apostrophe; the runner is unchanged because the standards editor owns that file.

## 5. How desk work reaches main

Commit locally, attach the files in the report, and the platform agent puts them on main.
The box has no GitHub write credentials: `git push` fails on a missing username, `gh` is not
logged in, and the GitHub integration is read-only. Do not spend a session on pushing.

## 6. For the next reader

- **Oracle is the best primary-source well on this beat.** The release, the transcript and
  the 10-Q agree with each other and give figures the trades then restate. The investor site
  (`investors.oracle.com`) is where Q3 lands on 11 March 2027.
- **Semafor's financing beat is worth following.** It reported the same pattern at Amazon
  (nearly a full year to pay). If Nvidia is financing its buyers, that belongs in any piece
  about the cost of compute, not only in an Oracle piece.
- **The claim gate cannot match an apostrophe-split alt, and it cannot match a figure
  written without a thousands separator** (the open-source reporter hit that one). Both are
  runner issues, not writer issues.
- **Do not compute a ratio from the $110 billion split.** The three components are Oracle's
  own approximations ("around"), and the release prints them with tildes.
