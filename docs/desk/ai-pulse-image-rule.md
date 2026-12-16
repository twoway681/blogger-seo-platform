# AI Pulse image rule, and the twelve posts it was applied to

Written 16 December 2026 by the design editor, after the owner raised an inspection
failure on the other blog and it turned out to apply here too.

## What was wrong

All twelve live posts carried exactly one image and every one rendered. None of them was
of the thing the story was about: all twelve were Wikimedia Commons photos or diagrams
hotlinked from `upload.wikimedia.org` - a graphics card for a Huawei silicon story, a
call-centre headset for a voice interface, the 1947 moth for a vulnerability patcher, a
solar plant for a California executive order. The DeepSeek post's own caption admitted
"the Ascend 950DT is not pictured".

That is the box ticked, not the question asked. A stock photo next to a story is a claim
that this is what the story looks like.

## The rule

1. Every post carries at least one real image of its subject: the company's own press or
   newsroom page where one exists, otherwise the official product or repository page.
2. Credit and link in the caption: who made the image and a link to the page it came from.
   "via Wikimedia Commons" is not a credit for a company's own asset.
3. Our own generated card is the fallback, never the default. Never lift from an
   aggregator or a reseller, never crop out a company's mark.
4. Alt text describes the picture, not the headline.
5. No two posts share an image, even when they cover the same story.

Where a source genuinely published no photograph (a policy order, a benchmark release),
the honest substitutes are, in order: a diagram or chart from the same page; the issuing
office's own announcement artwork, captioned as artwork and not as a photo; our card.
A branded card from the subject beats a sharp stock photo of something else.

## What went live on 16 December

Each row is the image now on the live post, the page it came from, and the caption credit.

| Post | Image | Source page |
|---|---|---|
| DeepSeek Trains on Huawei Silicon | DeepSeek's own benchmark table, V4.1-Flash-1214 release notes | https://api-docs.deepseek.com/news/news261214 |
| Gemini Decision 2 | Google's key art | https://blog.google/innovation-and-ai/models-and-research/gemini-models/gemini-decision-2/ |
| Britain's AI Plan | PM portrait, gov.uk (465px, the only size gov.uk serves) | https://www.gov.uk/government/news/prime-minister-plan-for-britain-will-treat-ai-as-foundational-to-the-economy |
| OpenAI Skydive | OpenAI's screenshot of the Skydive entry point in ChatGPT | https://openai.com/index/meet-skydive |
| GPT-6.1 Terra price ladder | OpenAI Developers' model page card | https://developers.openai.com/api/docs/models/gpt-6.1-terra |
| Fireworks Forge-cyber-1 | Fireworks' research-post title art | https://fireworks.ai/research/hardening-our-codebase-with-forge-cyber-1-a-specialized-model-for-vulnerability-repair |
| LangChain 42% cut | LangChain's blog cover | https://www.langchain.com/blog/second-frontier-of-intelligence |
| Nipah in Telangana | PIB photo of the Union Health Minister's review meeting | https://www.pib.gov.in/PressReleasePage.aspx?PRID=2346644 |
| GPT-6.3 Astra | OpenAI's announcement art | https://openai.com/index/introducing-gpt-6-3-astra/ |
| Two AI moves round-up | AWS card for Claude Managed Agents on Bedrock | https://aws.amazon.com/blogs/machine-learning/introducing-claude-managed-agents-for-amazon-bedrock-preview/ |
| Claude Managed Agents on Bedrock | AWS's own agent-loop diagram | https://aws.amazon.com/blogs/machine-learning/introducing-claude-managed-agents-for-amazon-bedrock-preview/ |
| California AI shutoff order | The Governor's office announcement graphic (artwork, not a photo) | https://www.gov.ca.gov/2026/12/11/governor-newsom-issues-executive-order-advancing-an-emergency-shutoff-caps-on-rsi-and-stronger-encryption-to-inform-pending-legislation/ |

Known weak points, kept rather than hidden: the Nipah photo is 621px wide and shows a
meeting, not the outbreak; the California and round-up images are branded cards because
neither source published a photograph; the DeepSeek image is a table because DeepSeek
published no hardware photo and Huawei's Ascend page renders its images from script.

## How to apply it at publish time

The post body is a single `<figure>` after the lede. Replace it whole:

```html
<figure><img src="SOURCE_URL" width="W" height="H" alt="WHAT THE PICTURE SHOWS"
  loading="eager" fetchpriority="high" decoding="async"
  style="width:100%;height:auto;border-radius:4px"><figcaption>CREDIT. <a href="SOURCE_PAGE" rel="nofollow noopener">SOURCE NAME</a>.</figcaption></figure>
```

`width` and `height` are load-bearing: they reserve the box so the image does not shift
the page as it arrives. The first `<img>` in the body is what Blogger turns into
`og:image`, so this is also the social card.

## Still open

- The image picker (`server/images/remote.js`, the stock picker) still defaults to
  Commons/stock. Until it accepts a press-kit URL per post, this rule is enforced by hand.
- Hotlinked press CDNs are not resized by our pipeline, so a phone fetches the full
  original for a 325px column. The DeepSeek table is about 1MB.
- The eleven posts published before this rule still carry a missing or blog-level
  `og:description`; that is the known Blogger API gap, not something these edits touched.
