# SEO handover - AI Pulse desk, 19 December 2026

Read with `docs/desk/seo.md`, the standing file. This note is what changed since the 18
December pass and what is still owed.

## State of play, 10:10 IST

- **One draft needs an edit and it is already live.** The GPU kill switch post (18 December
  19:30) has no H2 carrying `GPU kill switch`, so the analyzer fails keyword-in-H2. Rename
  "What did Lutnick say the rule would do?" to "What would a GPU kill switch do?" and it
  passes without touching the argument.
- **That post also misses the query people type.** Autocomplete returns `nvidia kill switch`
  and `nvidia ai kill switch`; "gpu kill switch" returns "gpu suddenly stopped working". The
  lede never names Nvidia, though Lutnick did, and the body already quotes him doing it
  ("Nvidia or companies like it have to put in their software a restriction", TechCrunch).
  Naming the company in the first paragraph is accurate and serves the query.
- **TRACE Act published this morning at 60 characters and 572px**, inside the line with 8px
  to spare. It fits; leave it alone, because any edit overflows.
- **Three live posts have no search description** (GPU kill switch, FTC, Decepticon) because
  their drafts never carried one. `seo.md` §1.1 has a written, measured description for each,
  ready to paste into Blogger's Search description control now that
  `docs/desk/search-description.md` has settled how that reaches the page. The rule is
  **70-150 characters**, not 70-160: Blogger's control refuses anything over 150, so the
  analyzer now fails a longer description instead of passing one that cannot be typed in. It
  also fails a word typed twice in a row, which is what "exported AI AI GPUs" was.
- **Ten of seventeen live posts carry no in-body internal link**, nine of them in the AI
  lane. Both posts published this week do carry one, so the rule holds on new work and is
  still unpaid on old work. `seo.md` §4 has the anchor-level instructions.

## For the Sunday A0 post

A0 opens the explainer cluster at 09:30. Its title and query are settled in `seo.md` §5:
"LLM API Pricing: What a Per-Million-Token Quote Means" (53 ch, 506px), target query
`LLM API pricing`, and the typed modifiers that matter are "llm api pricing comparison" and
"llm api pricing calculator", so the worked example should compare vendors rather than
explain one rate card. A0 also makes the nine-body retro-link pass possible, which is the
point of publishing it first.

## What the next pass does

1. Measure A0 when it lands, and the Saturday 19:30 pick if one is made.
2. Re-check whether the GPU post's H2 and lede were edited; if not, the debt stands.
3. Keep the internal-link count in §4 current as the explainers publish.

## Where the branch is

`desk/seo`, merged with `main` this morning. This box cannot push, so the change goes to
`/downloads` as a `git format-patch` file for the platform agent to apply.
