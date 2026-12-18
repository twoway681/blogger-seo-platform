# SEO handover - AI Pulse desk, 18 December 2026

Read with `docs/desk/seo.md`, the standing file. This note is what changed since the first
pass on 17 December and what is still owed.

## State of play, 10:15 IST

- **Every draft in the repo clears all four SEO checks.** The FTC and Decepticon posts went
  live with the keyword in the title, the lede and an H2; Oracle and the parked shader guide
  do too. Nothing to send back to a writer.
- **Five live titles overflow the result line** and six break the 60-character rule. One of
  them matters: "Britain's AI Plan Promises to Buy In, and the Guardrails Are Voluntary"
  measures 70 characters and 616px, so Google drops "Voluntary", which is the judgment the
  story turns on. Proposal in `seo.md` §2: "Britain's AI Plan Promises to Buy In, Guardrails
  Voluntary" (58 ch, 507px). The other four are cosmetic or shape-rule only.
- **Nine AI posts still carry no in-body internal link.** The publish path only injects
  "Related reading", which does not count. `seo.md` §4 lists each post, the explainer it
  owes, and the exact sentence and anchor to hang the link on. This is the desk's biggest
  SEO gap and it has not moved in two days, because a live body edit needs whoever holds the
  slot (queue item 22).
- **Lyria 4 has no draft in the repo** on the morning of its 19:30 slot. Its title is
  specified in `seo.md` §3 ("Lyria 4: Google's Music Model Plans the Song First", 50 ch,
  453px) and its target query is `lyria 4`; there is nothing to measure until the draft
  exists.

## One query correction worth carrying into Saturday

The NYT-Google query changed in a day. On 17 December "new york times google deal" returned
nothing from autocomplete; today "new york times google ai" and "new york times google
schools" are typed. If that is the Saturday 19:30 piece, the title should carry "AI" in the
phrase people use. Re-measure before the slot rather than trusting this note.

## What the next pass does

1. Measure the Lyria draft the moment it lands, against `lyria 4`.
2. Re-check the two Saturday candidates' titles against their queries before 20:00.
3. Chase the nine body links: the slot's owner edits, this desk reports. If the editor wants
   them in one pass, the anchors in `seo.md` §4 are written to be pasted.

## Where the branch is

`desk/seo`, merged with `main` this morning. This box cannot push (queue item 21), so the
change goes to `/downloads` as a `git format-patch` file for the platform agent to apply.
