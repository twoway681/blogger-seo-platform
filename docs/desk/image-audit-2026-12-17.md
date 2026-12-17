# Audit of the twelve replaced images

Run 17 December 2026, after the owner asked for it in the same breath as the FTC post: the design
desk replaced twelve stock photographs on 16 December, and the question is whether the
replacements are the right picture or only a different one.

## How this was checked

For each of the twelve live posts I pulled the hero image off the published page, downloaded the
file the page actually points at, confirmed it returns 200 with a real size, and looked at the
picture itself. The caption, the credit and the source page were read against the image, not
against the design handover's claim about it.

## Verdicts

| Post | Image now on the page | Publisher's own asset | Looks like the subject | Notes |
|---|---|---|---|---|
| DeepSeek Trains on Huawei Silicon | DeepSeek's benchmark table, V4.1-Flash-1214 vs five models | Yes, api-docs.deepseek.com | Yes, a table of the results the piece quotes | Not a hardware photo; DeepSeek published none and Huawei's Ascend page renders its images from script. Declared in the caption. |
| Gemini Decision 2 | Google key art: the Gemini spark, "Gemini Decision 2" | Yes, gweb-uniblog | Yes | Clean, 1300px. |
| Britain's AI Plan | Official portrait of Keir Starmer in a Downing Street meeting room | Yes, assets.publishing.service.gov.uk | Yes | 465x310, the only size gov.uk serves. Soft on a retina screen; nothing better exists on the source page. |
| OpenAI Skydive | OpenAI's screenshot of the "Open Skydive" entry point in ChatGPT | Yes, images.ctfassets.net | Yes | Shows the feature the piece is about. |
| GPT-6.1 Terra price ladder | OpenAI Developers' model-page card, "GPT-6.1 Terra Model" | Yes, developers.openai.com | Yes | A card, not a product shot. Honest for a pricing piece. |
| Forge-cyber-1 | Fireworks' title art for the research post | Yes, cdn.sanity.io (Fireworks' CMS) | Yes | Carries the source post's own headline. |
| LangChain 42% cut | LangChain's blog cover, "What It Actually Takes to Build on the Second Frontier of Intelligence" | Yes, cdn.prod.website-files.com | Yes | The cover's headline is the source post's, not ours. A reader could take it for our headline for a second; the caption makes clear whose page it is. |
| Nipah in Telangana | PIB photo: the Union Health Minister reviewing the situation with ministry officials | Yes, static.pib.gov.in | Partly - a review meeting, not the outbreak | 621x414. The honest choice available: PIB published no outbreak photograph. No stock substitute. |
| GPT-6.3 Astra | OpenAI's announcement art: "GPT-6.3" over a star field, "Astra" | Yes, cdn.openai.com | Yes | |
| Two AI moves round-up | AWS blog card for Claude Managed Agents on Bedrock | Yes, cloudfront (AWS blog) | Yes, for one of the two stories | The round-up's other story (California) is not pictured; a round-up cannot show both in one image. |
| Claude Managed Agents on Bedrock | Amazon's own agent-loop diagram | Yes, cloudfront (AWS blog) | Yes | Different image from the round-up's, from the same post - the rule is no two posts share an image, and they do not. |
| California shutoff order | The Governor's office announcement graphic | Yes, gov.ca.gov | Yes, as artwork | A branded card, captioned as artwork and not as a photograph. |

## What the audit found

- **No stereotype fault and no different-story fault in the twelve.** Every image belongs to the
  story it sits on, is the publisher's own asset, and comes from the page cited in the caption.
  Nothing is from Wikimedia, a stock library or an aggregator. The failure the owner objected to -
  a photograph of Rwandan schoolchildren standing in for an American regulator - is not repeated
  here.
- **Two images are resolution-weak** (Starmer 465x310, Nipah 621x414). Both are the largest sizes
  the publishers serve. They will look soft on a phone at 2x. Replacing them would mean using
  someone else's photograph of the same subject, which is worse.
- **One card carries a headline that is not ours** (LangChain). Correct attribution, mild
  ambiguity for a fast reader. Keeping it.
- **The DeepSeek and California images are not photographs** of the subject and cannot be. Both
  captions say so.

## What this audit cannot fix

The publish gate now refuses a post with no image, with no recorded source, with no credit, or
with a stock-library photograph and no stated reason. It cannot tell whether the picture is the
*right* subject: that is a judgment, and this document is the record of a person making it for
these twelve. A post can pass the gate with a well-sourced picture of the wrong thing, so the
subject question stays a review step rather than a check.

Owner action needed: none, unless he wants the two soft images replaced.
