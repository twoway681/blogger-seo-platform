# Per-post search descriptions

**Why this exists.** Blogger's post editor has a "Search description" field (Post settings >
Search description, 150 characters). It writes `<meta name='description'>` and
`og:description` into the served page. Without it the page carries neither, and the live SEO score
tops out at 86 on every post, because the missing meta description is the one check that never
passes.

**Proven, 17 December 2026.** Set on the Nvidia post through the editor, updated, fetched:
`<meta content='Nvidia stopped shipping four US-compliant AI chips to China, including the L20 and
RTX Pro 5000, with no stated reason and no end date.' name='description'/>` plus the matching
`og:description`. That page's live score went 86 -> 100.

**Not reachable by API.** `PUT /blogger/v3/blogs/{blog}/posts/{post}` accepts a `searchDescription`
field and returns 200, then echoes it as `null` and serves no meta description. Tested on the Path
of Exile 2 post. So this is a UI-only field: it has to be typed in the editor, one post at a time.

**The catch.** Saving from the editor is a body save as well as a description save. Check the six
verification checks on the page afterwards; the beacon and the BreadcrumbList are the two that
would notice a mangled body.

## Set these first (five)

| Post | Proposed description (<=150) |
|---|---|
| Nvidia Halts China Chip Shipments It Was Allowed to Make (AI Pulse) | **done** - Nvidia stopped shipping four US-compliant AI chips to China, including the L20 and RTX Pro 5000, with no stated reason and no end date. |
| Metroid Ravenous: Release Date, Special Edition and amiibo (Setve) | Metroid Ravenous is out 28 January 2027 on Nintendo Switch 2. The release date, both editions, the amiibo and what Nintendo has confirmed so far. |
| Path of Exile 2 Player Count: Why It Is Fourth on Steam (Setve) | Path of Exile 2 sits fourth on Steam by player count. What the number is, where it comes from, and what it does not tell you about the game. |
| Squadron 42 release date: 30 June 2027, PC and VR at launch (Setve) | Squadron 42 arrives 30 June 2027 on PC with VR support. What Cloud Imperium has confirmed about the date, the platforms and the campaign. |
| Gemini on by Default: FTC's $1 Billion Google Settlement (AI Pulse) | The FTC says Google turned Gemini on by default for children under 13. What the complaint alleges, what the proposed order requires, and what binds Google. |
| DeepSeek Trains on Huawei Silicon and Writes Its Own Kernels (AI Pulse) | DeepSeek trained its latest model on Huawei silicon and wrote its own kernels, according to its release notes. What the benchmark table shows and what it does not. |

## Backlog (eleven)

| Post | Proposed description (<=150) |
|---|---|
| Gemini Decision 2: Cheap per Token, Expensive per Decision | Gemini Decision 2 is cheap per token and expensive per decision. Where the price actually lands, and the workload where the maths flips. |
| Britain's AI Plan Buys In, and the Guardrails Are Voluntary | Britain's AI plan treats AI as foundational to the economy. What it funds, what it asks for, and which of the guardrails are voluntary. |
| OpenAI's Skydive: a Faster Pipe, Not a Smarter Model | OpenAI's Skydive is a faster path to a model you already had, not a new model. What it changes for latency and what it leaves alone. |
| OpenAI's Four-Rung Price Ladder: Why GPT-6.1 Terra Is the Rung That Matters | GPT-6.1 Terra is the rung on OpenAI's four-step price ladder that most workloads should sit on. The prices, and where each rung stops making sense. |
| Forge-cyber-1: Fireworks' 70.1% Patcher at a 25th the Price | Fireworks' Forge-cyber-1 patches 70.1% of the vulnerabilities in its benchmark at about a twenty-fifth of the price of a frontier model. |
| LangChain's 42% Cut: the Cheapest Model Is the One You Skip | LangChain cut its model bill 42% by routing around the expensive model, not by finding a cheaper one. How the router decides, and what it costs. |
| Nipah in Telangana: Seven Confirmed Cases, Five Deaths, and One Unproven Route | Seven Nipah cases and five deaths in Telangana. What the state has confirmed, what is still unproven about the route of transmission, and what to watch. |
| GPT-6.3 Astra: A Critical Cyber Rating, and the 272K Price Cliff | GPT-6.3 Astra carries a critical cyber rating and a price cliff at 272K tokens. What the rating measures, and where long-context work stops paying. |
| Two AI Moves This Week: a Shutdown Order, Agents in AWS | Two moves that matter this week: California's emergency AI shutoff order and Claude agents running inside AWS. What each changes for builders. |
| Claude Agents Now Run Inside AWS: What Claude Managed Agents on Bedrock Changes | Claude Managed Agents now run inside Amazon Bedrock. What the agent loop looks like, what AWS manages, and what a team still has to own. |
| California Orders an AI Emergency Shutoff: What Newsom's Executive Order Actually Does | California's executive order on AI emergency shutoff: what it actually requires, what it leaves to legislation, and what it does not cover. |
| The Oblivion Remastered performance fix is a community mod | The Oblivion Remastered stutter fix people are recommending is a community mod, not a patch. What it changes, and what to check before installing. |
| Why does my game stutter when the fps counter says 60? | A steady 60 fps and visible stutter can both be true. What frame pacing is, why the counter cannot see it, and how to check for yourself. |

## Order of work

1. The five above, by hand in the editor, one at a time, verifying the six checks after each.
2. The backlog, a few per quiet run, same method.
3. When all seventeen carry one, the live score's ceiling moves from 86 to 100 and the
   meta-description check stops being a permanent red line in every report.

## How to set the field without wrecking the body

Learned the hard way on 17 December: two posts ended up with the description sentence printed
into the body, because the fill went to the wrong text box.

The editor has two visible text boxes once the settings panel is open, and the wide one is the
post body, not the description. The order that works:

1. Open the post editor. Click **More options** (the ⋮ beside Preview) to open the settings
   sidebar. Without it there is no Options section at all and the only visible text box is the
   body.
2. Click **Options** in the sidebar, then check `document.body.innerText` contains
   "Search description" before going further. If it does not, stop: nothing you type will go
   where you think.
3. The description box is the narrow one, about 216px wide, in the sidebar. The body editor's
   overlay is about 1000px wide. Fill the narrow one and re-read its length.
4. Click **Update**, then prove it on the served page: `<meta name='description'>` must be in
   the HTML. The Setve theme carries the tag (added 17 December); on AI Pulse Blogger emits it
   itself. If the served page has no tag, the field did not save, whatever the editor showed.
