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

## Three more live titles changed - 17 December, 10:14 IST

The editor's packet (`docs/desk/edits-2026-12-17.md`, item 1) named three titles that hide
what the post is about. Applied as provider updates with the body otherwise unchanged; in
each case the only other edit was the BreadcrumbList `name`, which the publish path generated
from the old title. Measured with `scripts/desk/seo-measure.mjs`'s own `textPx`, against the
580px line.

| Post | Old title | New title | Measured |
| --- | --- | --- | --- |
| `/2026/12/a-701-vulnerability-patcher-at-one.html` | A 70.1% Vulnerability Patcher at One Twenty-Fifth the Price: What Fireworks' Forge-cyber-1 Actually Shows | Forge-cyber-1: Fireworks' 70.1% Patcher at a 25th the Price | 956.4px / 105 chars -> 531.8px / 59 chars |
| `/2026/12/two-ai-moves-that-matter-this-week.html` | Two AI moves that matter this week: a state shutdown order and agents that run inside AWS | Two AI Moves This Week: a Shutdown Order, Agents in AWS | 818.2px / 89 chars -> 545.8px / 55 chars |
| `/2026/12/the-cheapest-model-is-one-you-do-not.html` | The Cheapest Model Is the One You Do Not Call: What LangChain's 42% Cut Shows | LangChain's 42% Cut: the Cheapest Model Is the One You Skip | 754.2px / 77 chars -> 566.3px / 59 chars |

All three URLs are unchanged, verified through the Blogger API after the write: the title
field holds the new text and the permalink still ends in the original slug.

**The ledger rows still hold the old headlines.** All three are `blogger_sync` rows, written
by the sync rather than by a publish, and the ledger has no field for a post-publication edit
yet:

- `pub_sync_5027043118126177881_3816566016877311381` (Forge-cyber-1)
- `pub_sync_5027043118126177881_7881293393181754271` (Two AI Moves)
- `pub_sync_5027043118126177881_1606161615380275841` (LangChain)

So four rows now disagree with their live page on the headline: those three, plus
`pub_mxr28gjrfe7bd3a06b` for the FTC post. When update-in-place (platform queue item 2)
lands, these should reconcile as a revision with the fact that changed, not as a silent
divergence and not by editing the original row's record of what was published.

## Anchor text and the two missing Related-reading blocks - 17 December, 10:19 IST

Both done in one pass, so no post was edited twice for two different reasons.

**The Related-reading blocks.** The Oblivion post and the stutter guide now carry one. They
never had one to lose: the publish path writes the block from the posts that already exist
in the lane, and those two were the first two posts on Setve Guides (published 10:27 and
10:29 on 16 December, before Metroid at 10:30 and Squadron 42 at 19:39). Their ledger rows
record `relatedLinks: null`, which is what a publish with nothing to link to leaves behind.
A hand edit did not strip anything: the block is part of the body Blogger stores, and the
FTC post still carried its block after being retitled today, which is the same test in the
other direction. Added with the publish path's own `pickRelatedPosts` and `relatedBlock`, so
the wording and the lane logic are the platform's, not a hand-written list.

**The anchor text.** Seven posts on AI Pulse had a link whose visible text was a headline
that has since changed. Each anchor now carries the new title exactly as it stands:
"Forge-cyber-1: Fireworks' 70.1% Patcher at a 25th the Price", "Two AI Moves This Week: a
Shutdown Order, Agents in AWS", "LangChain's 42% Cut: the Cheapest Model Is the One You
Skip", "Gemini on by Default: FTC Makes Google Pay $1 Billion". Only anchors whose text
began with the old headline were touched, so in-body links written as a sentence ("the
community mod that lifts Oblivion's frame rate") were left alone.

**Two posts are deliberately left until tonight.** DeepSeek Trains on Huawei Silicon and
Gemini Decision 2 are both on the internal-link pass for tonight, and both still carry one
stale anchor. They are fixed in that pass rather than edited twice today. Until then, three
anchors on those two posts name the old headlines.

**Still true, and now larger:** the ledger rows for every post edited today hold the headline
from publish time, because update-in-place does not exist. That is now eleven posts, not
four. When item 2 lands, these should arrive as revisions with the change named.

## Correction: the FTC headline claimed a payment that has not happened - 10:23 IST

**Title, before:** "Gemini on by Default: FTC Makes Google Pay $1 Billion" (the second title
this post carried; the first was "FTC Makes Google Pay $1 Billion Over Gemini Defaults").
**Title, after:** "Gemini on by Default: FTC's $1 Billion Google Settlement" (56 characters).

**Why:** the order is stipulated and awaits the district judge's signature, and the piece says
so in its lede. Nobody has paid. The headline asserted a completed action the body was
careful not to claim, and the title is the part that gets quoted.

**What changed:** the title, and the BreadcrumbList name generated from it at publish. The
URL is unchanged: `/2026/12/ftc-makes-google-pay-1-billion-over.html`.

**What caught it:** the editor, not the checker. The desk's new `head-2` flag now fires on
exactly this shape - a completed-action verb in the title over a body carrying a hedge - and
it goes quiet on the corrected title, which is the check the flag was built for. It is the
machine half of the rule the editor wrote into `editor-standards.md` §7; §7 is wider, because
it also asks whether the headline repeats a source's sourcing as fact, which is a judgement
and not a keyword.

## Carried into the internal-link pass: five bylines without a full stop

Five AI Pulse posts carry `<p><em>By AI Pulse</em></p>` where the other eight carry
`<p><em>By AI Pulse.</em></p>`. Same words, punctuation only, so it is folded into the
internal-link edit rather than being a second edit on the same day:

- `/2026/12/britains-ai-plan-buys-in-and-guardrails.html`
- `/2026/12/openais-skydive-faster-pipe-not-smarter.html`
- `/2026/12/openais-four-rung-price-ladder-why-gpt.html`
- `/2026/12/a-701-vulnerability-patcher-at-one.html`
- `/2026/12/two-ai-moves-that-matter-this-week.html`

Two of those five (Britain's AI Plan, Skydive) are on the internal-link list for 18 December,
and the other three are on it later in the week, so every one of them is edited again in the
next four days. Main's call, 17 December: fold it in, do not touch them twice today.
