# SEO handover - AI Pulse desk, 17 December 2026

Read this with `docs/desk/seo.md`, which is the standing file. This note is what the first
SEO pass found, what it proposes, and what it could not do.

## The one-line version

Every draft in hand fits Google's 580px result line. The failures are keyword placement (three
drafts), and the bigger problem is elsewhere: **10 of 13 live posts carry no in-body internal
link at all**, because the publish path only injects a "Related reading" block, which does not
count as the mechanism link the explainer plan requires.

## What is in the repo from this pass

- `docs/desk/seo.md` - target query per planned post, the measured title table, the internal
  links each post owes, and the guide queue with a measured title for A0-D0.
- `scripts/desk/seo-measure.mjs` - the measuring tool. `node scripts/desk/seo-measure.mjs` for
  every draft, `--live` for the published feed, or `"A title" "a query"` for one pair. It
  reads `server/seo/serp.js`, so the pixels it prints are the ones the publish path records.

## Proposals waiting on the editor (nothing applied)

1. **FTC post, live since 09:30.** Title fits (52 ch, 497px) but the focus keyword
   `Gemini on by default` is not in it - it says "Gemini Defaults". One-field fix:
   `Gemini on by Default: FTC Makes Google Pay $1 Billion` (53 ch, 498px). The alternative,
   ranking for the event query `google ftc settlement` instead, costs three fields and is
   written out in `seo.md` §1.1.
2. **Decepticon (held).** The lede never says "AI red-team agent"; one clause fixes the
   keyword-in-lede and the description together. Title and H2 are fine as they are.
3. **Oracle capex (held).** Keyword missing from the lede and from every H2. Title proposal
   `Oracle AI Capex: Who Pays for a $90 Billion Build?` (50 ch, 454px), a lede clause, and one
   H2 renamed. Also removes a headline that asserts Semafor's sourcing as fact.
4. **Seven published titles overflow the result line.** Three hide the subject (Forge-cyber-1
   loses the product name, "Two AI moves" loses its second subject, the LangChain post loses
   the news). Measured rewrites are in `seo.md` §2. No URL changes; none applied.

## What the next pass should do

- Re-measure the two held drafts after the editor's edits land, and the FTC title if it is
  changed.
- Take the internal-link pass to the editor with the ten posts in `seo.md` §4. The anchors
  matter: each link should sit on the sentence that needs the explanation, not in a list at
  the foot.
- When A0 publishes on Sunday, the retro-link pass in `docs/evergreen-ai-explainer-plan.md` §9
  has to cover all ten bodies, not only A0.

## What this pass could not check

- Drafts that exist only in the Blogsmith app. This reads the repo; a piece staged in the app
  is invisible here (`editor-standards.md` §11).
- Live URL status for the internal-link targets: Blogger answered 302 to `google.com/sorry`
  (its bot check) on the fifth request in a row, so those URLs are unverified, not broken. I
  stopped rather than hammer it.
- Query volumes. Autocomplete shows the phrase is typed; it does not show how often, and no
  volume claim is made anywhere in `seo.md`.

## Where the branch is

`desk/seo`, committed locally. This box has no GitHub write credentials, so the branch is not
pushed: the files go to main with the report, as the standards handover of the same day does.
