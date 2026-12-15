# Ten evergreen AI explainers, and how to publish them

A plan the publishing agent can execute without further research decisions: ten posts, in
publish order, each with its target query, the competition as it looked on 14 December 2026,
the angle that beats that competition, an outline, and the exact internal links it makes.

Written 14 December 2026 against the live blog `blogsmithai.blogspot.com` (Blogger id
`5027043118126177881`, eight posts published 12 to 14 December 2026) and repo `main` at
`8aa0bfd`.

## 1. Why this set, and not the obvious one

News posts on a four-day-old `blogspot.com` subdomain will not rank. They compete with
publishers who have domain age, links and a news desk, and the query is dead in a week
anyway. The ranking asset has to be a page that answers a question people keep asking, that
gets better as it accumulates links, and that every future news post can point at.

The selection rule is about the top ten, not the topic. I pulled a top ten for 34 candidate
queries (all of them in the appendix) and opened the strongest pages of the shortlisted ones
to measure them:

- **Excluded: brand-locked definitions.** "What is a context window", "what is a token",
  "what is RAG", "what is agent memory", "what is agentic AI" are held by IBM, Stanford HAI,
  McKinsey, Google Cloud, Microsoft and AWS with pages built for exactly those queries. A new
  site does not displace that on domain strength.
- **Selected: queries where the top ten is thin.** For the cost, routing, budget, system-card
  and eval queries the results are mostly small glossary and tool sites publishing short
  definitions (`aicost.tools`, `aimodel.cards`, `quad.chat`, `llm-pricing.com`,
  `thelatentdaily.com`, `azcunadynamics.com`, `how2.sh`, `trussed.ai`, `finopsllm.com`, and
  similar). I opened five of them: `aimodel.cards` runs 280 words on long-context pricing,
  `llm-pricing.com` 1,017 on pricing mechanics, `finopsllm.com` 1,239 on bill spikes,
  `9to5ai.tech` 1,902 on reading a system card, and `aicost.tools` is longer and genuinely
  detailed but has no arithmetic and no worked example. That last gap is the opening: none of
  them takes a vendor's own sheet and shows the sum.

That is the same edge the existing news posts already have: primary sources, exact figures,
corrections on the record. This plan points it at queries with a durable audience.

Two more constraints shaped the set:

- **The blog has no in-body internal links.** Sampled four published posts: each carries 2 or
  3 internal links, and all of them come from the auto-injected block at the foot of the post.
  The Nipah post's block is the cross-lane variant ("More from the blog"), because nothing else
  carries the Health label yet. There are no contextual links inside any post body, so the
  cluster has to be built deliberately, in the bodies, post by post.
- **Links can only point backwards.** `performPublish` in `server/routes/api.js` calls
  `provider.insertPost` and nothing else; there is no route that edits a published post. The
  provider does have `updatePost` (`server/blogger/provider.js`, used once, by
  `addBreadcrumb`, to write the breadcrumb JSON-LD after the URL exists), so a retro-link pass
  is mechanically possible, but no API route exposes it. Order therefore matters, and step 11
  below closes the tail.

## 2. The cluster

Ten posts, four lanes, one hub. Every post also carries the `AI` label, which is the master
lane all eight news posts already sit in, so the auto related block always has a same-label
neighbour to pick.

```
                       A0  LLM API pricing (hub)
                      /  |   |   \
              A1 cliff  A2 caching  A3 bill triage
                 \      |      /
                   B0 routing vs fallback
                        |
                   B1 token budgets
                        |
                   B2 managed agent services
                        
        C1 capability evals --- C0 system cards      D0 executive order vs law
```

Lane labels: `AI economics` (A0-A3), `AI engineering` (B0-B2), `AI safety` (C0, C1),
`AI policy` (D0).

## 3. Publish order

Order is set by what each post can link to at the moment it publishes. Do not reorder
without redoing the link table in section 5.

| # | ID | Post | Labels |
| --- | --- | --- | --- |
| 1 | A0 | LLM API pricing (hub) | AI, AI economics |
| 2 | A1 | The long-context price cliff | AI, AI economics |
| 3 | A2 | Prompt caching | AI, AI economics |
| 4 | A3 | Why your LLM bill is higher than you expected | AI, AI economics |
| 5 | B0 | Model routing vs fallback | AI, AI engineering |
| 6 | B1 | Token budgets for agents | AI, AI engineering |
| 7 | B2 | What a managed agent service manages | AI, AI engineering |
| 8 | C1 | What a capability evaluation measures | AI, AI safety |
| 9 | C0 | How to read an AI system card | AI, AI safety |
| 10 | D0 | Executive order vs law | AI, AI policy |
| 11 | - | Retro-link pass on A0 | (edit, no new post) |

Cadence: one post every two or three days, not ten in one day. Ten posts published on the
same afternoon from a four-day-old domain looks like a content dump to both a crawler and a
reader, and it gives nothing time to be indexed before the next one lands. The news posts
continue on their own schedule throughout.

## 4. House style, which every post must follow

These are the checks the app already runs (`server/seo/analyzer.js`) plus the rules the
publish path enforces. A post that ignores them will score badly or be blocked.

- **Title** 30 to 60 characters. **Focus keyword** present in the title, in the first
  paragraph, and in at least one H2.
- **Opening**: a self-contained 25 to 90 word answer in the first paragraph that names the
  topic. No "in this post we will". The existing posts call this "The short answer" or write
  it straight as the lede; either is fine, the requirement is that the first paragraph stands
  alone if an AI answer engine quotes it.
- **Headings**: H2s only, question-shaped where it reads naturally. At least two. No H1 in the
  body (Blogger renders the title as the H1 and the composer demotes body H1s).
- **Length**: 900 to 1,300 words for A1, A2, B0, B1, B2, C0, C1, D0; 1,200 to 1,600 for A0
  and A3. Under 800 fails the content-length check.
- **Images**: one hero image at the top, alt text that describes the picture (not the keyword),
  `width`, `height` and `loading="eager"` on the hero, and a caption naming the licence and
  author. Wikimedia Commons with a CC licence is the existing convention; the stock picker is
  the fallback. Alt text is a hard fail when missing.
- **Sources**: end with a `Sources` H2, and send the same sources in the publish payload as
  `[{ url, title, text }]` with the passage that carries each figure pasted into `text`. A link
  alone only proves the link exists. The pre-publish claim check blocks computed figures,
  thresholds without a trigger clause, and causal joins across two sources, so write the
  trigger into the sentence ("once a request's input passes 272,000 tokens, the whole request
  bills at the long-context rate") rather than stating the number bare.
- **Freshness**: a line such as "Prices checked 14 December 2026" near the top or bottom, with
  the date you actually checked. It passes the freshness check and gives the refresh queue a
  date to work from.
- **No hand-written related block.** The publish path injects one and skips if it finds an
  existing one (`hasRelatedBlock`). Put your internal links in the body, where they count.
- **Meta description** 70 to 160 characters. Set it on the draft; note that the Blogger API
  silently drops it (see `docs/blogger-api-gotchas.md`), so it will not appear on the live page
  and that is a known gap, not a regression. Do not spend time trying to fix it per post.

## 5. The ten posts

Each block is complete: publish it as written unless a source has changed, in which case fix
the figure and note it in the publish report.

### A0. LLM API pricing: what a per-million-token quote means

- **Order** 1. **Labels** AI, AI economics. **Words** 1,200-1,600.
- **Focus keyword** `LLM API pricing`. **Title** 53 chars.
- **Target queries** `how does per million token LLM pricing work`, `llm api pricing
  explained`, `what does per million tokens mean`.
- **Meta description** A per-million-token rate is a rate card, not a price. What input, cache
  writes, cache reads, batch and long-context rates do to one request.
- **Intent** A developer or founder with a first bill, trying to turn a rate card into a
  forecast. They want the arithmetic, not a definition.
- **Competition (14 Dec 2026)** `aicost.tools/glossary/price-per-million-tokens`,
  `quad.chat`, `llm-pricing.com/guides`, `ai.gotry.io`, `openbase.ai`, `openscale.so`,
  `deepinfra.com`, `infracost.io`, plus OpenAI's own pricing page at rank 2. `llm-pricing.com`
  measured 1,017 words and does have the formula; none of them show a worked example across
  input, cache write, cache read and output in one place, and none handle the batch and
  long-context multipliers in the same table.
- **Angle** A rate card is not a price. Four numbers per model (input, cached input, cache
  write, output), multiplied by lanes (standard, batch, long-context), and the same 10,000
  token request priced three ways. Work every figure out from the vendor's own sheet and show
  the sheet's wording next to it.
- **Outline**
  1. The short answer: a per-million-token figure is a rate, and the bill is a sum over four
     different token classes, so any forecast built on one number is wrong by construction.
  2. What the four token classes are, and which ones a given request actually touches.
  3. A worked example: the same request at standard, cached and batch rates, arithmetic shown.
  4. Why output costs more than input, and what that does to a chat product versus a
     classification job.
  5. Where the rate card stops being linear: long-context steps and batch lanes, with a pointer
     to A1.
  6. How to read a vendor's pricing page without guessing (what to look for: cache write
     premium, minimum cacheable prefix, whether the step applies to the whole request).
  7. Sources. Prices checked <date>.
- **Links out** (in body, exact anchors):
  - `the four-rung price ladder OpenAI published` → the four-rung price ladder post
  - `what a 272,000-token request costs` → the GPT-6.3 Astra post
  - `LangChain's 42 percent routing cut` → the LangChain post
- **Inbound** A1, A2, A3, B0, B1, plus the hub pass in step 11.

### A1. The long-context price cliff: one extra token, a bigger bill

- **Order** 2. **Labels** AI, AI economics. **Words** 900-1,300.
- **Focus keyword** `long-context pricing`. **Title** 60 chars.
- **Target queries** `long context pricing cliff`, `what is long context pricing`, `why does a
  long prompt cost more`.
- **Meta description** Some vendors reprice the whole request once input passes a threshold.
  Where the thresholds are, and the token count where crossing costs more.
- **Intent** Someone who just got a surprising bill on a big prompt, or is designing a
  retrieval pipeline and wants to know where the line is.
- **Competition (14 Dec 2026)** `aicost.tools/glossary/long-context-pricing` is the strongest
  and is genuinely detailed (it lists 200K for Google and xAI, 272K for OpenAI's newest, 100K
  for Claude Haiku 5.5, and says the step applies to the whole request). `aimodel.cards`
  measured 280 words. `digitalapplied.com`, `calculatetoken.com`, `wojciech.io`, `pirouter.ai`,
  `undominated.ai`, `measuredlab.com`, `llm4agents.com` are all threshold lists with no
  arithmetic. Nobody computes the crossing point, and nobody separates "step on the whole
  request" from "step on the excess", which is the difference between a 2x bill and a 5 percent
  one.
- **Angle** The break-even: how many tokens under the line cost as much as one token over it.
  Then the two rules that decide whether a design is affected, stated per vendor from the
  vendor's own wording: what triggers the step (input size, not runtime), and whether the step
  covers the whole request or only the excess. Close with the design rule: keep working state
  outside the prompt.
- **Outline**
  1. The short answer: the step is triggered by input size and usually reprices the entire
     request, so the cost of crossing is a jump, not a slope.
  2. Where the thresholds are, per vendor, quoted from the price sheets.
  3. The crossing point, computed: at what token count a request just under the line costs more
     than a request just over it.
  4. Whole request or excess only, and why that single sentence in a price sheet changes the
     design.
  5. What this does to an agent that accumulates context (link to B1).
  6. How to test whether your own workload crosses, without a bill.
  7. Sources. Thresholds checked <date>.
- **Links out**
  - `how the four token classes add up` → A0
  - `the 272,000-token cliff in GPT-6.3 Astra's price sheet` → the Astra post
  - `OpenAI's four price rungs` → the four-rung post
- **Inbound** A2, A3, B1.

### A2. Prompt caching: what a cache hit saves, and what breaks it

- **Order** 3. **Labels** AI, AI economics. **Words** 900-1,300.
- **Focus keyword** `prompt caching`. **Title** 58 chars.
- **Target queries** `what is a prompt cache hit`, `prompt caching explained`, `why is my cache
  hit rate zero`.
- **Meta description** A cache hit is input the vendor already processed. What the vendors
  require for one, what it saves, and the four changes that zero the hit rate.
- **Intent** Someone who turned caching on, saw no saving, and wants to know why. Secondarily
  someone estimating spend who needs to know how much of their input can be cached at all.
- **Competition (14 Dec 2026)** The top two are the primary docs (OpenAI's prompt caching
  guide, Claude's prompt caching page), then `arize.com/glossary/prompt-caching`,
  `ngrok.com`, `redis.io`, `outcomeschool.com`, Bedrock docs, `abhishekpatel.co`. The docs
  explain their own product; the glossary pages explain the concept. None compares the rules
  across vendors, and none lists the invalidation causes as a checklist, which is what the
  person with a zero hit rate needs.
- **Angle** A hit is a billing event, not a performance feature. Take the requirements from
  each vendor's docs (minimum cacheable prefix, what counts as the prefix, cache lifetime,
  whether writes cost extra, whether the cache is shared across an organisation) and put them
  in one table, each cell with the doc sentence it came from. Then the four things that
  silently break a prefix: a timestamp at the top, a reordered tool list, a per-user line in
  the system prompt, and a model switch.
- **Outline**
  1. The short answer: a cache hit means the vendor did not reprocess those tokens, so you pay
     the cached rate for them; the hit rate is decided by the bytes before the first variable
     part of the prompt.
  2. What each vendor requires for a cache to exist at all, in a table with the doc wording.
  3. What a hit actually saves, with the arithmetic on a fixed prompt called 1,000 times.
  4. The four changes that zero a hit rate, each with the failure it looks like in the console.
  5. Cache writes are not free: when caching a prompt you send twice costs more than not
     caching it.
  6. How caching interacts with routing (link to B0): a router that switches models throws the
     cache away.
  7. Sources.
- **Links out**
  - `the four token classes on a price sheet` → A0
  - `why a cached prompt still hits the long-context step` → A1
  - `the routing change that cut LangChain's bill` → the LangChain post
- **Inbound** A3, B1.

### A3. Why your LLM bill is higher than you expected

- **Order** 4. **Labels** AI, AI economics. **Words** 1,200-1,600.
- **Focus keyword** `LLM bill`. **Title** 45 chars.
- **Target queries** `why is my llm bill so high`, `llm api bill spike`, `openai bill higher
  than expected`.
- **Meta description** A spike is almost never a price change. Nine causes in the order to
  check them, each with the line on the bill where it shows up and the fix.
- **Intent** Post-incident. Someone with a bill in front of them, looking for the cause now.
- **Competition (14 Dec 2026)** `finopsllm.com/research/why-llm-bills-spike` (1,239 words, the
  best of them), `thealpha.ai`, `capitalandcompute.net`, `preto.ai`, `aispenddoctor.com`,
  `multigrid.ai`, `digitalocean.com`, `finops.org`, `openlm.com`, `guinat.ai`. The shape is
  nine-item listicles with generic advice. None orders the checks by where the money shows up,
  and none ties the cause back to the price-sheet mechanics, so a reader cannot verify the
  diagnosis themselves.
- **Angle** A triage runbook, in the order that eliminates the most spend per check: (1) a
  model id change, (2) an uncached prefix, (3) a context that grew past a step, (4) retries
  counted as usage, (5) output ratio drift, (6) a batch job that fell back to synchronous,
  (7) an agent loop with no budget, (8) a duplicate request path, (9) a price change. Each with
  what it looks like in the usage data, and the fix.
- **Outline**
  1. The short answer: a spike is almost always a change in how the code calls the model, not a
     change in the price sheet.
  2. Check the price sheet last, and why (what a real price change looks like).
  3. Causes one to four, each with the symptom and the fix.
  4. Causes five to nine, same shape.
  5. The two causes that are not on the bill at all: a cache miss you cannot see, and a retry
     policy that multiplies a bad hour.
  6. What to put in place so the next spike is visible in a day, not a month (link to B1).
  7. Sources.
- **Links out**
  - `the rate card the bill is computed from` → A0
  - `the step that reprices a whole request` → A1
  - `what a cache hit should have saved` → A2
  - `the price ladder OpenAI published` → the four-rung post
  - `the 272,000-token cliff` → the Astra post
- **Inbound** B0, plus the hub pass.

### B0. Model routing vs fallback: two decisions sold as one

- **Order** 5. **Labels** AI, AI engineering. **Words** 900-1,300.
- **Focus keyword** `model routing`. **Title** 52 chars.
- **Target queries** `llm router vs fallback model`, `what is model routing`, `model routing vs
  model cascade`.
- **Meta description** Routing picks a cheaper model per request. Fallback keeps the service up
  when a model fails. Same plumbing, opposite success metrics.
- **Intent** Someone choosing between a gateway, a router and a fallback chain, usually after a
  cost or reliability incident.
- **Competition (14 Dec 2026)** `research.ibm.com`, `oracle.com`, `requesty.ai`,
  `docs.litellm.ai` (three of the ten results are LiteLLM's own fallback docs),
  `trpevski.com`, `blog.prompt20.com`, `inferbase.ai`, `evalshift.dev`, `openrouter.ai`. The
  vendor pages define their own product; the strongest third-party piece argues routing is not
  fallback but stops there. Nothing gives the two different success metrics side by side, and
  nothing says what to measure for each.
- **Angle** Two decisions that share plumbing and disagree about success. Routing optimises
  quality per dollar and is judged on cost at constant quality; fallback optimises uptime and
  is judged on error rate at constant behaviour. A router that fails over silently has become
  a fallback with worse observability. Give the decision table, then the two measurement
  recipes.
- **Outline**
  1. The short answer: routing chooses, fallback survives; a system that does both needs to log
     which one fired.
  2. What each one decides, in a two-column table.
  3. The success metric for each, and why using one metric for both hides the failure.
  4. What a cascade is, and where it sits between them.
  5. The trap: a router that silently fails over, and what that does to your cache and your
     quality data (link to A2).
  6. What to log before you buy either.
  7. Sources.
- **Links out**
  - `what each model on the route costs` → A0
  - `the routing change that cut LangChain's bill 42 percent` → the LangChain post
  - `the triage list when the bill moves anyway` → A3
- **Inbound** B1, B2.

### B1. Token budgets for agents: cap the run, not the invoice

- **Order** 6. **Labels** AI, AI engineering. **Words** 900-1,300.
- **Focus keyword** `token budget`. **Title** 54 chars.
- **Target queries** `token budget for ai agent`, `how to set token budgets`, `agent cost
  control`.
- **Meta description** Agents fail expensively. Three budgets to set before a run starts, what
  happens at each boundary, and how to pick numbers you can defend.
- **Intent** Someone shipping an agent who has been asked "what is the worst case cost of one
  run" and does not have an answer.
- **Competition (14 Dec 2026)** `inferensys.com`, `trussed.ai`, `dmccreary.github.io`,
  `how2.sh` (twice), `waylandz.com`, plus Claude's task budgets doc and Microsoft's agent
  governance toolkit. Mostly farm pages defining the term; the docs describe one product's
  feature. Nothing defines the three budgets a run actually needs or what the boundary
  behaviour should be.
- **Angle** Three budgets, each with an owner and a failure mode: per request (protects the
  single call), per run or session (protects the user's task), per tenant or day (protects the
  invoice). Then the boundary decision: hard stop, degrade to a cheaper model, or ask a human,
  and what each does to a user mid-task. Finish with how to pick the numbers from your own
  p95 rather than a round number.
- **Outline**
  1. The short answer: an agent without a budget has an unbounded worst case, and the budget
     has to exist at three levels because each one fails differently.
  2. The three budgets and who owns each.
  3. What happens at a boundary: stop, degrade, or escalate, with the user-visible consequence
     of each.
  4. How to pick the number: p95 of your own runs, doubled, and why a round number is worse.
  5. The budget you cannot enforce from inside the prompt, and where to enforce it instead.
  6. What a managed service gives you here (link to B2).
  7. Sources.
- **Links out**
  - `what a run costs before it starts` → A0
  - `the long-context step that ends a run early` → A1
  - `why a cache miss blows a per-run budget` → A2
  - `routing as a budget tool` → B0
  - `the agent harness AWS now runs for you` → the Claude managed agents post
- **Inbound** B2.

### B2. What a managed agent service manages, and what you still own

- **Order** 7. **Labels** AI, AI engineering. **Words** 900-1,300.
- **Focus keyword** `managed agent service`. **Title** 60 chars.
- **Target queries** `what is a managed ai agent service`, `managed agents explained`,
  `agent harness as a service`.
- **Meta description** A managed agent service sells the harness, not the model. Who owns
  sandbox, identity, memory, logging and spend, and what to ask before you migrate.
- **Intent** A team deciding whether to build the harness or rent it, mid-evaluation.
- **Competition (14 Dec 2026)** Two queries, both vendor-held. "What is a managed AI agent
  service" returns `cloud.google.com` ("What are managed agents?"), `azure.microsoft.com`
  (Foundry Agent Service), `claude.com` and `platform.claude.com` (Claude Managed Agents),
  `digitalocean.com`, plus four agency sales pages (`zencloudtechnologies.com`,
  `managedagentsanywhere.com`, `onautopilot.com.au`, `itsautomatednow.com`). "Managed agents
  explained AWS Bedrock" is nine of ten AWS and Anthropic docs. Every result either sells a
  service or documents one. No neutral page lists the six things that get divided and asks who
  owns each, which is the gap.
- **Angle** The service sells the harness: the loop, the tool calls, the sandbox, the retries.
  What stays yours is the part that decides whether the agent is allowed to do the thing at
  all: identity, permissions, data boundary, spend limits, evaluation, and the audit trail your
  regulator asks for. A responsibility table, then the six questions to ask a vendor, each one
  answerable yes or no from their docs.
- **Outline**
  1. The short answer: a managed agent service runs the loop; you keep the permissions, the
     data boundary, the budget and the audit trail.
  2. What "harness" means here, defined from the vendor docs rather than the marketing page.
  3. The responsibility table: six rows, vendor or you, with the reason.
  4. The six questions to ask before migrating, each with the answer that should worry you.
  5. What moves when you move: latency, data residency, logging, and the cost model (link to
     B1).
  6. When not to use one: the case where the harness is your product.
  7. Sources.
- **Links out**
  - `routing and fallback inside a managed service` → B0
  - `the budgets you still have to set` → B1
  - `what Claude Managed Agents on Bedrock actually hands over` → the managed agents post
- **Inbound** hub pass.

### C1. What a capability evaluation measures, and what it does not

- **Order** 8. **Labels** AI, AI safety. **Words** 900-1,300.
- **Focus keyword** `capability evaluation`. **Title** 59 chars.
- **Target queries** `how do ai labs test models for dangerous capabilities`, `what is a cyber
  capability evaluation`, `capability eval explained`.
- **Meta description** Elicitation, scaffolding, task suites and baselines decide the score
  before the model does. Why two labs' percentages are not comparable.
- **Intent** A reader who saw a percentage in a launch post or a system card and wants to know
  what it means. Journalists, policy staff, and engineers who have to brief someone.
- **Competition (14 Dec 2026)** The ten are primary or academic: `metr.org`,
  `frontiermodelforum.org`, OpenAI's preparedness framework PDF, Anthropic's red-teaming page,
  arXiv papers, `aisafetycompendium.com`, plus a Vox explainer. Strong sources, but none is a
  reader's guide to the scaffolding question: what the harness around the model contributes to
  the number.
- **Angle** A score is a property of a test setup, not of a model. Four inputs decide it:
  the task suite, the scaffolding and tool access, the elicitation effort (how hard a human
  tried to get the capability out), and the baseline it is compared against. Then the practical
  part: what a percentage without those four is worth, and the three questions that make a
  comparison honest.
- **Outline**
  1. The short answer: a capability score describes a model inside a test harness, so it
     transfers only as far as the harness does.
  2. The four inputs to a score, one short section each.
  3. Why two labs' percentages are not comparable: worked example using two published figures
     from this blog's own coverage, with each one's stated conditions.
  4. What a score can support (a direction, a threshold crossing) and what it cannot (a claim
     about production systems).
  5. The three questions to ask about any evaluation number.
  6. Where to read the primary documents (link to C0).
  7. Sources.
- **Links out**
  - `the 90 percent Chrome figure in GPT-6.3 Astra's system card` → the Astra post
  - `the 70.1 percent vulnerability-patching score` → the Forge-cyber-1 post
- **Inbound** C0, D0, hub pass.

### C0. How to read an AI system card: a reader's checklist

- **Order** 9. **Labels** AI, AI safety. **Words** 900-1,300.
- **Focus keyword** `system card`. **Title** 51 chars.
- **Target queries** `how to read an ai system card`, `what is a system card`, `ai system card
  explained`.
- **Meta description** System cards run to hundreds of pages. The six sections that answer a
  real question, the four that answer a vendor's, and the numbers to check.
- **Intent** Someone who has to make a decision on a model and has been told to "read the
  system card", or a reader who wants to check a launch claim.
- **Competition (14 Dec 2026)** `9to5ai.tech` (1,902 words, the strongest),
  `thelatentdaily.com`, `swarmz.net`, `teachyou.ai`, `azcunadynamics.com`, `gage.academy`,
  `aitoolsreview.co.uk`, `sinthetix.com`, `priorodds.com`. All small sites, and the best of them
  is generic advice about safety documentation. None walks through a specific published card
  and shows where the number in the launch post came from.
- **Angle** A reading procedure with a worked example. Six sections that answer a question a
  buyer or a reader actually has, four that mostly answer the vendor's, and the discipline of
  tracing one headline figure back to the table it came from, including the conditions column.
  Use the GPT-6.3 Astra card as the worked example, since this blog already published a
  correction against that card's numbers and the correction is the proof the method works.
- **Outline**
  1. The short answer: read the tables and the conditions before the prose, and trace one
     number end to end the first time.
  2. The six sections worth your time, and the question each answers.
  3. The four sections that are mostly positioning, and how to skim them.
  4. A worked trace: one headline figure from a real card, back to its table row and its
     conditions (link to C1 for what the conditions mean).
  5. Model card versus system card, in one paragraph (do not split this into its own post; the
     queries overlap and two pages would compete with each other).
  6. What a card never tells you, and the question to ask instead.
  7. Sources.
- **Links out**
  - `what the conditions column in an eval table means` → C1
  - `the GPT-6.3 Astra system card` → the Astra post
  - `whose numbers were whose in the Forge-cyber-1 result` → the Forge-cyber-1 post
- **Inbound** D0, hub pass.

### D0. Executive order vs law: what an AI order can and cannot do

- **Order** 10. **Labels** AI, AI policy. **Words** 900-1,300.
- **Focus keyword** `executive order`. **Title** 58 chars.
- **Target queries** `executive order vs law`, `what does an executive order do`, `can an
  executive order regulate ai`.
- **Meta description** An executive order directs agencies. A statute creates duties and
  penalties. What an AI order can change alone, and what needs legislation.
- **Intent** A reader who saw a state or federal AI order announced and wants to know whether
  anything actually changed.
- **Competition (14 Dec 2026)** Strong on the general question: `hks.harvard.edu`,
  `congress.gov`, `aclu.org`, `law.cornell.edu`, `usgovexplained.org`, `news.uchicago.edu`,
  `texaslawhelp.org`, `unsw.edu.au`. All explain executive orders in general. None answers the
  AI-specific version: what an order can do to AI developers without a statute (procurement,
  agency practice, disclosure requirements, standards) and what it cannot (penalties, new
  duties on private parties, preemption).
- **Angle** The instrument, not the politics. Four levers an order actually has, three things
  it cannot do, and a reading test the reader can apply to the next announcement: find the
  operative verbs, find who is bound, find what happens if they do not comply. Worked against
  the California order this blog already covered.
- **Outline**
  1. The short answer: an order directs the executive branch; a statute binds everyone and
     carries penalties. An AI order changes what agencies do first.
  2. The four levers: procurement, agency practice, disclosure to the agency, standards and
     guidance.
  3. The three things an order cannot do on its own.
  4. The reading test, applied to a real order, sentence by sentence.
  5. Why states use orders for AI anyway (speed, and the legislation that follows).
  6. What to watch to tell whether an order had an effect (link to C1 on disclosure metrics).
  7. Sources.
- **Links out**
  - `what California's order actually requires` → the California shutoff post
  - `the week's two moves, in context` → the weekly roundup post
  - `what a disclosure metric is measuring` → C1
  - `how to read the documents a developer publishes` → C0
- **Inbound** hub pass only. This is the weakest ranking bet in the set (the general query is
  held by Harvard, Congress.gov and the ACLU), so it goes last and depends on the hub pass for
  its second internal link.

## 6. Link table

Every in-body link, so the graph can be checked before publishing. `NEWS` rows are already
live; resolve their URLs from the blog rather than retyping them.

| From | To | Anchor |
| --- | --- | --- |
| A1 | A0 | how the four token classes add up |
| A1 | NEWS four-rung | OpenAI's four price rungs |
| A1 | NEWS astra | the 272,000-token cliff in GPT-6.3 Astra's price sheet |
| A2 | A0 | the four token classes on a price sheet |
| A2 | A1 | why a cached prompt still hits the long-context step |
| A2 | NEWS langchain | the routing change that cut LangChain's bill |
| A3 | A0 | the rate card the bill is computed from |
| A3 | A1 | the step that reprices a whole request |
| A3 | A2 | what a cache hit should have saved |
| A3 | NEWS four-rung | the price ladder OpenAI published |
| A3 | NEWS astra | the 272,000-token cliff |
| B0 | A0 | what each model on the route costs |
| B0 | A3 | the triage list when the bill moves anyway |
| B0 | NEWS langchain | the routing change that cut LangChain's bill 42 percent |
| B1 | A0 | what a run costs before it starts |
| B1 | A1 | the long-context step that ends a run early |
| B1 | A2 | why a cache miss blows a per-run budget |
| B1 | B0 | routing as a budget tool |
| B1 | NEWS managed-agents | the agent harness AWS now runs for you |
| B2 | B0 | routing and fallback inside a managed service |
| B2 | B1 | the budgets you still have to set |
| B2 | NEWS managed-agents | what Claude Managed Agents on Bedrock actually hands over |
| C1 | NEWS astra | the 90 percent Chrome figure in GPT-6.3 Astra's system card |
| C1 | NEWS forge | the 70.1 percent vulnerability-patching score |
| C0 | C1 | what the conditions column in an eval table means |
| C0 | NEWS astra | the GPT-6.3 Astra system card |
| C0 | NEWS forge | whose numbers were whose in the Forge-cyber-1 result |
| D0 | NEWS california | what California's order actually requires |
| D0 | NEWS roundup | the week's two moves, in context |
| D0 | C1 | what a disclosure metric is measuring |
| D0 | C0 | how to read the documents a developer publishes |
| A0 (step 11) | B2 | what a managed service takes over |
| A0 (step 11) | C1 | what a capability score actually measures |
| A0 (step 11) | C0 | how to read a system card |
| A0 (step 11) | D0 | what an executive order can and cannot do |

Live news posts referenced above:

- four-rung: `https://blogsmithai.blogspot.com/2026/12/openais-four-rung-price-ladder-why-gpt.html`
- astra: `https://blogsmithai.blogspot.com/2026/12/gpt-63-astra-90-chrome-exploit-rate-is.html`
- langchain: `https://blogsmithai.blogspot.com/2026/12/the-cheapest-model-is-one-you-do-not.html`
- forge: `https://blogsmithai.blogspot.com/2026/12/a-701-vulnerability-patcher-at-one.html`
- managed-agents: `https://blogsmithai.blogspot.com/2026/12/claude-agents-now-run-inside-aws-what.html`
- california: `https://blogsmithai.blogspot.com/2026/12/california-orders-ai-emergency-shutoff.html`
- roundup: `https://blogsmithai.blogspot.com/2026/12/two-ai-moves-that-matter-this-week.html`

## 7. Executing one post

The app's routes are the publish path; nothing here touches SQL or the retired posts table.

1. `GET /api/blogs` and take the `blogId` for `blogsmithai.blogspot.com`. Do not hardcode the
   Blogger id; the app's `blogId` is its own identifier.
2. `POST /api/posts` with `{ blogId, title }` to get a draft id.
3. `PUT /api/posts/:id` with `{ html, metaDescription, focusKeyword, labels, sources }`.
   `sources` is `[{ url, title, text }]` with the passage pasted into `text`.
4. `POST /api/seo/analyze` (or the editor's sidebar) to see the score before publishing. Fix
   anything that fails: alt text, title length, word count, question headings, the opening
   paragraph length.
5. `POST /api/posts/:id/publish` with `{ mode: "publish" }`. A 409 `claims_blocked` means the
   claim check found a derived figure, a threshold without a trigger, or a cross-source causal
   join. Fix the sentence; do not acknowledge it away unless the source genuinely supports it,
   and if you do, say why in the publish report.
6. Read the response: `relatedLane` tells you whether the auto block found a same-label
   neighbour (`label`), a topic match (`topic`), or fell back to cross-lane. On the first post
   in a new lane expect `cross-lane`, which is correct and not a failure.
7. `GET /api/publish-log` to confirm the row: URL, SEO score, focus keyword, sitemap and index
   status. That is the record to report from, not memory.

## 8. The standing rule for news posts

From now on, every news post carries at least one in-body link to the evergreen post that
explains the mechanism it is reporting on:

| News topic | Links to |
| --- | --- |
| A model launch with prices or a context cliff | A0, and A1 when a threshold moves |
| A cost or efficiency result (routing, caching, batch) | A0, A2 or B0 |
| An agent platform or harness launch | B2, B1 |
| A system card, a benchmark or a capability claim | C0, C1 |
| A regulation, order or agency action | D0 |

This is the mechanism that makes the cluster work. News posts publish daily, get submitted to
Bing on publish, and are the crawl path into pages that would otherwise wait for a link. Ten
posts with two inbound links each is a static site; ten posts fed by a daily publishing
schedule is a cluster that compounds.

## 9. Step 11: the hub pass

After D0 publishes, A0 needs to link forward to the four posts that could not exist when it was
written (B2, C1, C0, D0). There is no API route for editing a published post, but the provider
call exists and the app already uses it twice (`addBreadcrumb`, and the "All posts" page).

Two options, in order of preference:

1. **A small script** using `provider.updatePost(user, blogId, postId, { id, title, content })`
   with the body read back from the post, the four links appended as a "Where to go next"
   section, and the same claim check skipped (no figures change). Run it once, log the four
   URLs added, and record it in the publish report. This is the honest version: it uses an
   existing code path, and it is repeatable for the next ten posts.
2. **A manual edit in the Blogger editor** if the script is out of scope for the day. Slower
   and it leaves no record in the ledger, so if this is the route, note it in the report.

Do not skip the pass and call the cluster finished: without it the last four posts have one
internal link each, all of them from the auto block.

## 10. What to measure, and when

- **Day 7 after the tenth post**: `GET /api/publish-log` for the ten rows, and Search Console
  impressions per URL. Impressions are the signal at this stage, not position and not clicks.
  A page with zero impressions at day 7 is a discovery problem; a page with impressions and no
  clicks is a title or description problem.
- **Day 30**: which posts earned impressions for queries you did not target. Those are the
  next posts to write, and they are worth more than another ten guesses.
- **Do not** judge the plan by rank position in the first month. A new subdomain ranks for
  long-tail queries before it ranks for anything in the plan's title.
- The refresh queue (`GET /api/refresh-queue`) should get a check date on every post: prices
  and thresholds move, and a stale figure in an evergreen post is worse than no post, because
  the whole pitch of these pages is that the numbers are checked.

## 11. What this plan does not establish

- **The competition snapshot is a search API's top ten, not Google's rankings.** It is a dated
  observation of who is writing on these queries (14 December 2026), which is enough to judge
  whether a query is brand-locked or thin. It is not a rank forecast, and no position was
  verified.
- **No traffic estimate is claimed.** The blog has no recorded impressions yet, so the plan
  optimises for the queries where a new page can plausibly enter, not for a number.
- **Every figure in a post must be re-read from the vendor's page at write time.** Prices,
  thresholds, cache minimums and model names all move. Where this plan names a number, it is
  there to show what the section has to establish, not to be pasted.
- **Two structural gaps are real and not fixed by this plan**: posts still ship without a
  per-post meta description (Blogger's API drops it), and there is no route to edit a published
  post (step 11 works around the second with a script or a manual edit).
- The Health and India lanes still have one post each, so the Nipah post keeps a cross-lane
  "More from the blog" block. An eleventh post in that lane would fix it; it is out of scope
  here because it is not an AI explainer.

## Appendix: the top ten for every query considered

Pulled 14 December 2026. Ranked domains only, to show the shape of the competition. `*` marks
the page whose depth I opened and measured.

| Query | Top ten domains |
| --- | --- |
| what is an agent harness AI | cloud.google.com, nngroup.com, databricks.com, blog.langchain.com, learn.microsoft.com, ultralytics.com, salesforce.com, deeplearning.ai, lightning.ai, arize.com |
| what is a system card AI model | digital.mod.uk, redhat.com, ntia.gov, levellers.ai, aimodel.cards, aisafetycompendium.com, docs.aws.amazon.com, casrai.org, gage.academy, promptlayer.com |
| what is recursive self-improvement AI | hai.stanford.edu, anthropic.com (x2), apnews.com, en.wikipedia.org, spectrum.ieee.org, rand.org, eigenform.ai, technologyreview.com, arxiv.org |
| what is model routing LLM | research.ibm.com, oracle.com, ultralytics.com, sitepoint.com, decagon.ai, nullify.ai, blog.bytebytego.com, docs.withemissary.com, aclanthology.org, inferia.ai |
| how does per million token LLM pricing work | aicost.tools, developers.openai.com, quad.chat, llm-pricing.com, ai.gotry.io, cent-ai.dev, openbase.ai, openscale.so, deepinfra.com, infracost.io |
| what is prompt caching | developers.openai.com, platform.claude.com, arize.com, ngrok.com, redis.io, outcomeschool.com, docs.aws.amazon.com, aws.amazon.com, abhishekpatel.co, claude.com |
| what is a context window LLM | ibm.com, hai.stanford.edu, snowflake.com, mckinsey.com, learn.microsoft.com, developers.openai.com, datacamp.com, en.wikipedia.org, coursera.org, apxml.com |
| what is an AI kill switch emergency shutoff | cset.georgetown.edu, scientificamerican.com, law.utexas.edu, cnbc.com, lists.itic.org, techtarget.com, newsweek.com, axios.com, langguard.ai, gov.ca.gov |
| what is frontier model safety framework explained | deepmind.google (x3), ai-safety-atlas.com, frontiermodelforum.org, hsmuniversity.org, evals.alignment.org, societyforaisecurity.com, lesswrong.com, arxiv.org |
| what is tool calling in LLM | developers.openai.com, martinfowler.com, platform.claude.com, ibm.com, huggingface.co, opencs.aalto.fi, arize.com, docs.scrimba.com, livebook.manning.com, docs.databricks.com |
| what are AI evals explained | developers.openai.com, vercel.com, hamel.dev, arize.com, braintrust.dev, se-trends.de, producttalk.org, computer.org, coderhouse.com, technically.dev |
| how to choose which LLM model for a task | aws.amazon.com (x2), developers.openai.com (x2), howaiworks.dev, digitalocean.com, learn.microsoft.com, learn.promptengineering.org, docs.aws.amazon.com, llmtest.io |
| what is agentic AI vs chatbot | hai.stanford.edu, servicenow.com, microsoft.com (x2), zendesk.com, rasa.com, techtarget.com, digitalocean.com, salesforce.com, ibm.com |
| what is a token in AI | hsph.harvard.edu, help.openai.com, docs.cloud.google.com, developers.openai.com, microsoft.com, blogs.nvidia.com, learn.microsoft.com (x2), hai.stanford.edu, huggingface.co |
| what is RAG retrieval augmented generation | hai.stanford.edu, aws.amazon.com, research.ibm.com, azure.microsoft.com, cloud.google.com, cloudflare.com, csrc.nist.gov, pinecone.io, nvidia.com, mckinsey.com |
| what is LLM temperature | ibm.com, docs.mistral.ai, sebastianraschka.com, midas.umich.edu, arize.com, cognativ.com, docs.together.ai, vellum.ai, mbrenndoerfer.com, huyenchip.com |
| why is my LLM API bill higher than expected | digitalocean.com, finopsllm.com, thealpha.ai, capitalandcompute.net, openlm.com, guinat.ai, multigrid.ai, finops.org, preto.ai, aispenddoctor.com |
| long context pricing cliff LLM explained | aicost.tools, aimodel.cards, leanopstech.com, pirouter.ai, digitalapplied.com, calculatetoken.com, undominated.ai, measuredlab.com, wojciech.io, llm4agents.com |
| how to read an AI system card | 9to5ai.tech, priorodds.com, blog.prompt20.com, thelatentdaily.com, swarmz.net, teachyou.ai, azcunadynamics.com, gage.academy, aitoolsreview.co.uk, sinthetix.com |
| difference between an AI agent and a workflow | academy.claude.com, exabase.io, couchbase.com, bhavykhatri.com, confluent.io, agno.com, docs.uipath.com, heypinchy.com, relevanceai.com, promptingguide.ai |
| how to reduce LLM API costs | developers.openai.com, platform.claude.com, github.com, snowflake.com, pineflake.com, ibm.com, respan.ai, agentscamp.com, werun.dev, digitalocean.com |
| what is a prompt cache hit | developers.openai.com (x3), digitalocean.com, dmccreary.github.io, platform.claude.com, arize.com, abhishekpatel.co, aws.amazon.com, jishnusaha.me |
| what is a cyber capability evaluation AI model | proceedings.iclr.cc, arxiv.org (x2), boozallen.com, meta-llama.github.io, cybercapabilities.org, secsig.org, cybereval.ai, artificialanalysis.ai, labs.turing.com |
| how do AI labs test models for dangerous capabilities | metr.org (x2), frontiermodelforum.org, cdn.openai.com, anthropic.com, vox.com, openai.com, aisafetycompendium.com, arxiv.org, alan-turing-institute.github.io |
| what is an executive order vs a law | hks.harvard.edu, congress.gov, news.uchicago.edu, aclu.org, texaslawhelp.org, law.cornell.edu, unsw.edu.au, usgovexplained.org, accessiblelaw.untdallas.edu, guides.loc.gov |
| what is a confirmed case definition in an outbreak | eur-lex.europa.eu, outbreaktools.ca, who.int (x3), dshs.texas.gov, cdc.gov (x2), ecdc.europa.eu, archive.cdc.gov |
| what is agent memory in AI | ibm.com, cloud.google.com, mongodb.com, techtarget.com, microsoft.github.io, livebook.manning.com, jetbrains.com, trailhq.com, docs.oracle.com, dust.tt |
| what is the batch API discount LLM | developers.openai.com, help.openai.com, platform.claude.com, docs.cloud.google.com, claude.com, openrouter.ai, console.groq.com, aiprices.app, marginalhq.com, llmcostbot.com |
| model card vs system card difference | azcunadynamics.com, huggingface.co, multigrid.ai, casrai.org, levellers.ai, gage.academy, deepinspect.ai, sqmagazine.co.uk, trussed.ai, sekin.in |
| what is lost in the middle context | outcomeschool.com, transacl.org, samaya.ai, arize.com, incontext.info, direct.mit.edu, passgenai.com, ragexplainedbetter.com, aclanthology.org, www-cs.stanford.edu |
| LLM router vs fallback model | trpevski.com, requesty.ai, openrouter.ai, blog.prompt20.com, inferbase.ai, docs.litellm.ai (x3), evalshift.dev, learn.openrouter.ai |
| what is a token budget for an AI agent | inferensys.com, trussed.ai, dmccreary.github.io (x2), platform.claude.com, microsoft.github.io, how2.sh (x2), waylandz.com, docs.docker.com |
| what is a managed ai agent service | cloud.google.com, zencloudtechnologies.com, azure.microsoft.com, managedagentsanywhere.com, onautopilot.com.au, claude.com, academy.claude.com, itsautomatednow.com, platform.claude.com, digitalocean.com |
| managed agents explained aws bedrock | docs.aws.amazon.com (x4), aws.amazon.com (x3), platform.claude.com (x2), logeshwaran.org |

Queries in the plan's ten: per-million-token pricing (A0), long-context pricing (A1), prompt
caching (A2), bill spikes (A3), routing vs fallback (B0), token budgets (B1), managed agent
services (B2, last two rows), capability evals (C1), system cards (C0), executive orders (D0).

Reserve candidates, if the first ten need replacing: the batch API discount row, "model card vs
system card" (folded into C0 to avoid two pages competing for one query), and the outbreak case
definition row (the Health lane, out of scope here).
