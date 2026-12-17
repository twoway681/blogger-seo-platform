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

## First live post edited after publication - 17 December, 10:11 IST

This is the first time we have changed a post that was already live, so the record starts
here.

**Post:** https://blogsmithai.blogspot.com/2026/12/ftc-makes-google-pay-1-billion-over.html

**Title, before:** "FTC Makes Google Pay $1 Billion Over Gemini Defaults" (52 characters,
496.8 px - it fits the 580px result line).
**Title, after:** "Gemini on by default: FTC Makes Google Pay $1 Billion" (53 characters,
498 px).

**Why:** the old title fit the line but did not show the focus keyword. "Gemini on by
default" was in the lede, in an H2 and in the description, and absent from the only text
most readers see in a result. `scripts/desk/seo-measure.mjs` reported it as QUERY HIDDEN
and proposed the replacement, which main approved.

**What changed, exactly:** the post title, and the one place the old title was repeated
inside the body - the BreadcrumbList `name` for the post, which is generated from the title
at publish. Nothing else in the body was touched: the update was sent with the title and the
existing content, so the beacon, the image, the figure and the sources block are as they
were published.

**What did not change:** the URL. A title edit does not move a live post's slug, and the
permalink is still `/2026/12/ftc-makes-google-pay-1-billion-over.html`.

**What is now inconsistent, and for how long:** the ledger row
`pub_mxr28gjrfe7bd3a06b` still records the old title, because the ledger records the publish
and there is no update-in-place route yet (platform queue item 2). Until that lands, the row
and the live page disagree on the headline of this one post. That is the case item 2 is
meant to handle: one row per page, a revision per update, with the fact that changed named.
