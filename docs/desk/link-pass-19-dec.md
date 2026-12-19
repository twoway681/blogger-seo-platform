# In-body link pass, 19 December 2026, 20:10 IST

Two rules, set by the desk owner on 17 December, so this pass does not turn into a general
linking tidy-up:

1. **Every page Google has not indexed yet gets at least one contextual link from a page it has
   indexed.** Not a "related posts" block, not a footer: a link inside a sentence where a reader
   would follow it. Start with Gemini Decision 2, which as of 17 December had zero inbound links
   from any indexed page.
2. **Report the before-and-after served HTML for every body touched.** The evidence is the page
   Google fetches, not the editor.

## Where things stand, measured 17 December

- Indexed (AI Pulse): DeepSeek Trains on Huawei Silicon, A 70.1% Vulnerability Patcher.
- Discovered, not indexed: Gemini Decision 2.
- Unknown to Google: Britain's AI Plan (clean page, indexing requested 21:47 on 17 December).
- New-into-old linking already works: the Nvidia post links to five older pieces, DeepSeek to four.

## Run it twice without touching anything twice

A link pass that edits a page it has already edited costs a real thing: the post's lastmod moves,
and a lastmod that moves on unchanged content teaches the crawler that the sitemap is noise. So the
pass is idempotent by construction:

1. Before editing a page, fetch its served body and look for the link you are about to add. If it is
   already there, skip the page and say so in the report - no edit, no new lastmod.
2. Apply the same test to the target: if the page already has an inbound contextual link from an
   indexed page, it is done, whatever a later scan says.
3. A page that genuinely needs a second link gets one, and the report says which link was already
   present and which one is new. That is an edit with a reason, not churn.

Measured on 19 December, so this is not a theory: the sitemap's lastmod for a post equals that post's
own last edit time, and the only entries that moved that day were the ones actually edited. Skipping
an edit is therefore the only way to keep a lastmod still.

## Method

Fetch the body of the source page and the target page before the edit, edit through the platform
route with a note, then fetch both again and keep the two bodies as the evidence. A link is not
added until the served page shows it.
