'use strict';
// Where an AI-news post can actually be shared, and what each place demands.
//
// Every route below was checked against the community's own rules page or the
// network's own docs on 2026-12-14, and each entry keeps the URL that was read.
// Rules change without notice: re-read `sources` before trusting an entry, and
// bump `verifiedAt`. Nothing here posts anything. A route is a description of a
// manual act, not an integration.
//
// verdict:
//   best         on-topic by rule and reachable by a new account with no audience
//   possible     reachable, but needs a judgement call or a real news peg
//   after-history needs account history in the community first (karma/age/1-in-10)
//   not-viable   the rules exclude this kind of post or this kind of site
//
// mode says how the link has to be posted:
//   text-with-link  a text post whose body carries the summary, link inside
//   link            a plain link submission
//   tip             a form that emails an editor
//   feed            submit the site's RSS/Atom feed, not a post
//   none            do not post here

const TOPICS = ['models', 'agents', 'policy', 'security', 'health', 'research', 'industry', 'tools', 'india'];

const ROUTES = [
  {
    id: 'reddit-artificialinteligence',
    platform: 'reddit',
    name: 'r/ArtificialInteligence',
    url: 'https://www.reddit.com/r/ArtificialInteligence/',
    submit: 'https://www.reddit.com/r/ArtificialInteligence/submit',
    mode: 'text-with-link',
    audience: 'The general AI hub: practitioners, hobbyists and people following the industry.',
    topics: { models: 3, agents: 3, policy: 3, security: 2, health: 2, research: 2, industry: 2, tools: 1 },
    selfPromo: 'allowed-with-substance',
    requirements: [
      'News and link posts must carry a 2-3 sentence summary of the key points in the post body, plus why it matters. Link posts with an empty body, or with the summary only in a comment, are removed.',
      'Use the right flair (News, Analysis / Opinion, New Model / Tool, Research...).',
      'Titles lead with the signal: who, what, why, ideally under 120 characters.',
      'The post has to stand on its own if the link is removed; a post that is only a funnel to your site is deleted.',
    ],
    quota: 'Keep your own links a small share of your activity in the sub.',
    verdict: 'best',
    note: 'The one large AI sub whose rules ask for exactly what a share kit produces: a short summary in the body and a link underneath.',
    sources: ['https://www.reddit.com/r/ArtificialInteligence/about/rules.json'],
    verifiedAt: '2026-12-14',
  },
  {
    id: 'reddit-ainews',
    platform: 'reddit',
    name: 'r/AINews',
    url: 'https://www.reddit.com/r/AINews/',
    submit: 'https://www.reddit.com/r/AINews/submit',
    mode: 'link',
    audience: 'Readers who want AI news only, no discussion threads.',
    topics: { models: 3, agents: 2, policy: 3, security: 3, health: 2, research: 1, industry: 3, tools: 0 },
    selfPromo: 'allowed-if-labelled',
    requirements: [
      'Newsworthy posts only: no questions, tutorials, memes or general discussion.',
      'Self-promotion is allowed but must be labelled clearly as your own work.',
      'Use the correct flair (see the sub wiki).',
    ],
    quota: 'No stated ratio, but an unlabelled run of self-links reads as spam.',
    verdict: 'best',
    note: 'A news-only sub that explicitly permits self-promotion when labelled. Best home for a straight news item; weak for analysis.',
    sources: ['https://www.reddit.com/r/AINews/about/rules.json'],
    verifiedAt: '2026-12-14',
  },
  {
    id: 'reddit-artificial',
    platform: 'reddit',
    name: 'r/artificial',
    url: 'https://www.reddit.com/r/artificial/',
    submit: 'https://www.reddit.com/r/artificial/submit',
    mode: 'link',
    audience: 'Large general AI sub, heavily moderated against promotion.',
    topics: { models: 2, agents: 2, policy: 2, security: 2, health: 2, research: 2, industry: 2, tools: 1 },
    selfPromo: 'capped-10-percent',
    requirements: [
      'Self-promotion is capped at roughly one in ten posts or comments; a first post that is promotional is treated as 100% self-promo.',
      'Links to low-quality blog posts are removed as low effort.',
      'No clickbait, no link in the title, describe what the post is about.',
    ],
    quota: '1 in 10 posts/comments, minimum.',
    verdict: 'after-history',
    note: 'Reachable only after the account has a real posting history here. Posting a link first gets it removed.',
    sources: ['https://www.reddit.com/r/artificial/about/rules.json'],
    verifiedAt: '2026-12-14',
  },
  {
    id: 'reddit-openai',
    platform: 'reddit',
    name: 'r/OpenAI',
    url: 'https://www.reddit.com/r/OpenAI/',
    submit: 'https://www.reddit.com/r/OpenAI/submit',
    mode: 'link',
    audience: 'OpenAI users and watchers.',
    topics: { models: 3, agents: 2, policy: 1, security: 1, industry: 2, research: 1 },
    selfPromo: 'capped-10-percent',
    requirements: [
      'Content must be about OpenAI or AI generally.',
      'Self-promotion capped at about one in ten posts; self-promotional direct link posts to projects are not allowed.',
      'Accurate, uneditorialised titles.',
    ],
    quota: '1 in 10 posts/comments.',
    verdict: 'after-history',
    note: 'Only for OpenAI-specific news, and only from an account with history in the sub.',
    sources: ['https://www.reddit.com/r/OpenAI/about/rules.json'],
    verifiedAt: '2026-12-14',
  },
  {
    id: 'reddit-localllama',
    platform: 'reddit',
    name: 'r/LocalLLaMA',
    url: 'https://www.reddit.com/r/LocalLLaMA/',
    submit: 'https://www.reddit.com/r/LocalLLaMA/submit',
    mode: 'link',
    audience: 'People running models locally; deeply technical, allergic to marketing.',
    topics: { models: 3, agents: 1, research: 2, tools: 2, industry: 1 },
    selfPromo: 'capped-10-percent',
    requirements: [
      'Must relate to Llama or LLMs.',
      'Self-promotion is a guideline 1 in 10, and affiliation must be disclosed.',
      'No LLM-generated copy posing as a person; no "I found this" framing.',
    ],
    quota: '1 in 10 posts/comments.',
    verdict: 'after-history',
    note: 'A good fit for pricing, context-window or inference-cost analysis, once the account is a known participant.',
    sources: ['https://www.reddit.com/r/LocalLLaMA/about/rules.json'],
    verifiedAt: '2026-12-14',
  },
  {
    id: 'reddit-machinelearning',
    platform: 'reddit',
    name: 'r/MachineLearning',
    url: 'https://www.reddit.com/r/MachineLearning/',
    submit: 'https://www.reddit.com/r/MachineLearning/submit',
    mode: 'link',
    audience: 'Researchers and ML engineers.',
    topics: { research: 3, models: 2, security: 1 },
    selfPromo: 'no-marketing',
    requirements: [
      'Strict spam policy; SEO campaigns aimed at the sub are a permanent ban.',
      'Links to paid products are only acceptable when the post itself carries substantial value.',
      'Papers need commentary in the post body, not a bare link.',
    ],
    quota: 'None stated; enforcement is by ban.',
    verdict: 'not-viable',
    note: 'A news blog post is not what this sub is for. Do not post here.',
    sources: ['https://www.reddit.com/r/MachineLearning/about/rules.json'],
    verifiedAt: '2026-12-14',
  },
  {
    id: 'reddit-singularity',
    platform: 'reddit',
    name: 'r/singularity',
    url: 'https://www.reddit.com/r/singularity/',
    submit: 'https://www.reddit.com/r/singularity/submit',
    mode: 'link',
    audience: 'Large, fast-moving AI news sub with heavy volume.',
    topics: { models: 2, policy: 1, industry: 2, research: 1 },
    selfPromo: 'banned',
    requirements: [
      'Self-promotion and advertising are not tolerated.',
      'No paywalled articles.',
      'No wildly speculative or low-quality posts.',
    ],
    quota: 'None: promotion is removed.',
    verdict: 'not-viable',
    note: 'Too big to be noticed and its rules treat a self-link as spam.',
    sources: ['https://www.reddit.com/r/singularity/about/rules.json'],
    verifiedAt: '2026-12-14',
  },
  {
    id: 'reddit-technology',
    platform: 'reddit',
    name: 'r/technology',
    url: 'https://www.reddit.com/r/technology/',
    submit: 'https://www.reddit.com/r/technology/submit',
    mode: 'link',
    audience: 'General tech news, very large.',
    topics: { policy: 2, industry: 2, security: 2 },
    selfPromo: 'banned',
    requirements: [
      'Do not submit anything you wrote or any site you are affiliated with. No exceptions.',
      'Titles must be the article title, unedited.',
      'No reposts of stories already on the front page.',
    ],
    quota: 'None: self-links are removed.',
    verdict: 'not-viable',
    note: 'The rule names self-written articles directly.',
    sources: ['https://www.reddit.com/r/technology/about/rules.json'],
    verifiedAt: '2026-12-14',
  },
  {
    id: 'reddit-technews',
    platform: 'reddit',
    name: 'r/technews',
    url: 'https://www.reddit.com/r/technews/',
    submit: 'https://www.reddit.com/r/technews/submit',
    mode: 'link',
    audience: 'Headline tech news from established outlets.',
    topics: { policy: 1, industry: 2, security: 1 },
    selfPromo: 'banned',
    requirements: [
      'No blogs: posts must come from a legitimate, well-known news source.',
      'No self-promotional posts or links you benefit from.',
      'No opinion or analysis pieces.',
    ],
    quota: 'None: blogs are excluded outright.',
    verdict: 'not-viable',
    note: 'A blogspot.com post is exactly what "no blogs" excludes.',
    sources: ['https://www.reddit.com/r/technews/about/rules.json'],
    verifiedAt: '2026-12-14',
  },
  {
    id: 'reddit-indiatech',
    platform: 'reddit',
    name: 'r/IndiaTech',
    url: 'https://www.reddit.com/r/IndiaTech/',
    submit: 'https://www.reddit.com/r/IndiaTech/submit',
    mode: 'link',
    audience: 'Indian tech readers.',
    topics: { india: 3, policy: 1, industry: 1, models: 1, health: 1 },
    selfPromo: 'unclear',
    requirements: [
      'Submissions must be relevant to technology and India.',
      'Fact-check claims and add a source; good titles and the right flair are required.',
      'No buying or selling, no doxing, no meta posts.',
    ],
    quota: 'Spam and content manipulation are banned; no ratio stated.',
    verdict: 'possible',
    note: 'Only for a story with a real India angle. A global model-pricing post does not fit.',
    sources: ['https://www.reddit.com/r/IndiaTech/about/rules.json'],
    verifiedAt: '2026-12-14',
  },
  {
    id: 'reddit-chatgpt',
    platform: 'reddit',
    name: 'r/ChatGPT',
    url: 'https://www.reddit.com/r/ChatGPT/',
    submit: 'https://www.reddit.com/r/ChatGPT/submit',
    mode: 'link',
    audience: 'ChatGPT users.',
    topics: { models: 2, tools: 1 },
    selfPromo: 'megathread-only',
    requirements: [
      'Posts must be about ChatGPT or AI.',
      'Advertising a single other LLM service belongs in the weekly self-promotional megathread.',
      'No low-effort posts.',
    ],
    quota: 'Promotion goes in the weekly thread, not the feed.',
    verdict: 'not-viable',
    note: 'Promotion is confined to a weekly thread nobody reads for news.',
    sources: ['https://www.reddit.com/r/ChatGPT/about/rules.json'],
    verifiedAt: '2026-12-14',
  },
  {
    id: 'reddit-blogging',
    platform: 'reddit',
    name: 'r/Blogging',
    url: 'https://www.reddit.com/r/Blogging/',
    submit: 'https://www.reddit.com/r/Blogging/submit',
    mode: 'none',
    audience: 'Bloggers talking shop.',
    topics: {},
    selfPromo: 'banned',
    requirements: [
      'Self-promotion, third-party promotion and external links are not allowed.',
      'Feedback requests go in the monthly thread.',
      '3+ comment karma and a 3+ day old account to post at all.',
    ],
    quota: 'No links at all.',
    verdict: 'not-viable',
    note: 'Useful for learning, useless for distribution: no external links.',
    sources: ['https://www.reddit.com/r/Blogging/about/rules.json'],
    verifiedAt: '2026-12-14',
  },
  {
    id: 'hn',
    platform: 'hackernews',
    name: 'Hacker News',
    url: 'https://news.ycombinator.com/',
    submit: 'https://news.ycombinator.com/submit',
    mode: 'link',
    audience: 'Engineers, founders and researchers. A front page is tens of thousands of readers.',
    topics: { models: 2, agents: 3, policy: 1, security: 3, research: 2, industry: 1, tools: 1 },
    selfPromo: 'allowed-occasionally',
    requirements: [
      'Submit the original source. If the post reports on something another site published, submit that site instead.',
      'Posting your own work part of the time is fine; using HN mainly for promotion is not.',
      'Use the original title unless it is misleading or linkbait. No site name in the title, no uppercase, no "how great this is".',
      'Do not ask anyone for upvotes or comments, and do not delete and repost.',
    ],
    quota: 'Your own stuff, occasionally, as part of a normal reading habit.',
    verdict: 'possible',
    note: 'The biggest single-jump traffic source that needs no audience, and the hardest to hit. One attempt per post, original title, no pitch.',
    sources: ['https://news.ycombinator.com/newsguidelines.html', 'https://news.ycombinator.com/showhn.html'],
    verifiedAt: '2026-12-14',
  },
  {
    id: 'aifeed',
    platform: 'aggregator',
    name: 'aifeed.dev',
    url: 'https://aifeed.dev/',
    submit: 'https://aifeed.dev/submit',
    mode: 'link',
    audience: 'An HN-style AI link aggregator with voting.',
    topics: { models: 2, agents: 2, policy: 2, security: 2, research: 2, industry: 2, tools: 2, health: 1 },
    selfPromo: 'allowed',
    requirements: [
      'Free submissions are reviewed before publishing and carry a nofollow link.',
      'A $5 paid submission publishes instantly with a dofollow link and a featured slot for 7 days (clearly labelled).',
      'The site rewards participation with karma, so an account that only submits its own links stands out.',
    ],
    quota: 'No stated ratio.',
    verdict: 'best',
    note: 'Built for exactly this: a small site submitting its own AI links, free tier, no audience required. The paid tier buys a backlink, not readers.',
    sources: ['https://aifeed.dev/about'],
    verifiedAt: '2026-12-14',
  },
  {
    id: 'truncated',
    platform: 'aggregator',
    name: 'Truncated AI',
    url: 'https://truncated.ai/',
    submit: 'https://truncated.ai/publishers',
    mode: 'feed',
    audience: 'A daily AI news reader that links every story to the publisher.',
    topics: { models: 2, agents: 2, policy: 2, security: 2, research: 2, industry: 3, health: 1 },
    selfPromo: 'allowed-via-feed',
    requirements: [
      'Submit the blog RSS or Atom feed over HTTPS, in English.',
      'At least 3 dated items, newest within 14 days, at least half linking to your own site.',
      'robots.txt and TDM settings must let them read the feed and the articles.',
    ],
    quota: 'None: it is a feed, not a post.',
    verdict: 'best',
    note: 'The only route here that takes a feed once and then picks up every future post by itself. Checked against the publisher page, not tested with a live submission.',
    sources: ['https://truncated.ai/publishers'],
    verifiedAt: '2026-12-14',
  },
  {
    id: 'techmeme',
    platform: 'aggregator',
    name: 'Techmeme',
    url: 'https://www.techmeme.com/',
    submit: 'https://techmeme.com/tip',
    mode: 'tip',
    audience: 'Industry people who read one page a day. Very high bar, very high payoff.',
    topics: { industry: 3, policy: 2, models: 2, security: 1 },
    selfPromo: 'allowed-with-judgement',
    requirements: [
      'Tipping your own story is allowed if you believe it has a good chance of being posted.',
      'Human editors vet every tip; a work email is required.',
      'A Techmeme-style headline that beats the original helps.',
    ],
    quota: 'None stated.',
    verdict: 'possible',
    note: 'Worth one tip on a genuinely big story (a state order, a major model launch). Not a channel for routine posts.',
    sources: ['https://techmeme.com/tip'],
    verifiedAt: '2026-12-14',
  },
  {
    id: 'phynetic',
    platform: 'newsletter',
    name: 'Phynetic AI Weekly',
    url: 'https://news.phynetic.ai/',
    submit: 'https://news.phynetic.ai/submit',
    mode: 'tip',
    audience: 'A weekly AI link digest.',
    topics: { models: 2, agents: 2, policy: 1, security: 2, research: 2, industry: 2 },
    selfPromo: 'allowed',
    requirements: [
      'Send a URL; add a note only if the headline will not explain itself.',
      'No account. Submissions are scored like every other candidate and not answered.',
    ],
    quota: 'None stated.',
    verdict: 'possible',
    note: 'The lowest-friction newsletter route found: one URL, no account, no reply. Expect silence either way.',
    sources: ['https://news.phynetic.ai/submit'],
    verifiedAt: '2026-12-14',
  },
  {
    id: 'agentic-weekly',
    platform: 'newsletter',
    name: 'Agentic Weekly',
    url: 'https://theagenticweekly.com/',
    submit: 'https://theagenticweekly.com/submit',
    mode: 'tip',
    audience: 'Buyers and builders of AI agent tools.',
    topics: { agents: 3, tools: 2, models: 1 },
    selfPromo: 'allowed-for-tools',
    requirements: [
      'Covers tools and releases, not news analysis: a link to release notes or docs, what changed, who it is for, how to try it.',
      'Submitting is free and does not guarantee coverage; paid featured listings are separate and labelled.',
    ],
    quota: 'None stated.',
    verdict: 'possible',
    note: 'Only fits a post that is really about a shipped tool or release.',
    sources: ['https://theagenticweekly.com/submit'],
    verifiedAt: '2026-12-14',
  },
  {
    id: 'lobsters',
    platform: 'aggregator',
    name: 'Lobsters',
    url: 'https://lobste.rs/',
    submit: 'https://lobste.rs/stories/new',
    mode: 'link',
    audience: 'Computing-focused link community, invitation only.',
    topics: { security: 3, research: 1, tools: 2, agents: 1 },
    selfPromo: 'invite-tree',
    requirements: [
      'Accounts are by invitation and the invitation tree is public.',
      'Narrowly about computing: company news, entrepreneurship and industry gossip are off-topic.',
      'Will this improve the reader\'s next program? That is the test.',
    ],
    quota: 'Invitation only.',
    verdict: 'not-viable',
    note: 'No account, no route. Even with an invite, most AI industry news is off-topic there.',
    sources: ['https://lobste.rs/about.html'],
    verifiedAt: '2026-12-14',
  },
  {
    id: 'google-news',
    platform: 'search',
    name: 'Google News',
    url: 'https://news.google.com/',
    submit: 'https://publishercenter.google.com/',
    mode: 'none',
    audience: 'Google\'s news surfaces.',
    topics: { policy: 2, industry: 2 },
    selfPromo: 'n/a',
    requirements: [
      'Transparency is a policy, not a suggestion: clear dates and bylines, information about the authors, publication and publisher, and contact information.',
      'No misleading preview content, no undisclosed sponsored content.',
    ],
    quota: 'n/a',
    verdict: 'not-viable',
    note: 'A blog with no bylines, no author page and no contact page does not meet the transparency policy. Fix the site first.',
    sources: ['https://support.google.com/news/publisher-center/answer/6204050?hl=en'],
    verifiedAt: '2026-12-14',
  },
  {
    id: 'google-discover',
    platform: 'search',
    name: 'Google Discover',
    url: 'https://developers.google.com/search/docs/appearance/google-discover',
    submit: '',
    mode: 'none',
    audience: 'The Google app feed: the largest passive reader pool available to a small site.',
    topics: { models: 2, policy: 2, security: 2, health: 2, industry: 1 },
    selfPromo: 'n/a',
    requirements: [
      'No submission route: Discover picks pages that are indexed and follow its content policies.',
      'Large images matter: Google recommends at least 1200px wide and 300,000 total pixels.',
      'Clear dates, bylines and a site identity help.',
    ],
    quota: 'n/a',
    verdict: 'not-viable',
    note: 'Closed until posts carry a large image and the site shows who publishes it. This blog currently publishes posts without one.',
    sources: ['https://developers.google.com/search/docs/appearance/google-discover'],
    verifiedAt: '2026-12-14',
  },
  {
    id: 'x',
    platform: 'social',
    name: 'X',
    url: 'https://x.com/',
    submit: 'https://twitter.com/intent/post',
    mode: 'none',
    audience: 'AI news moves here first, but reach follows followers and replies.',
    topics: { models: 2, agents: 2, policy: 2, industry: 2, security: 1 },
    selfPromo: 'allowed',
    requirements: [
      'Posting by hand is free; the API is paid and this platform does not use it.',
      'A new account gets a small new-author boost but has nobody to show a post to; growth comes from replying to people before posting.',
    ],
    quota: 'n/a',
    verdict: 'possible',
    note: 'A slow channel from zero: treat it as conversation, not distribution. The kit gives the hook; posting stays manual.',
    sources: ['https://xpert.so/blog/why-new-x-twitter-accounts-get-less-reach-29405', 'https://talkfirstplaybook.com/guides/how-to-grow-on-x-2026'],
    verifiedAt: '2026-12-14',
  },
  {
    id: 'linkedin',
    platform: 'social',
    name: 'LinkedIn',
    url: 'https://www.linkedin.com/',
    submit: 'https://www.linkedin.com/feed/',
    mode: 'none',
    audience: 'Professional network; good for policy and enterprise-agent stories.',
    topics: { policy: 3, agents: 3, industry: 2, models: 1 },
    selfPromo: 'allowed',
    requirements: [
      'Personal profiles barely suffer the outbound-link reach penalty that company pages do (2026 studies: company pages take the hit, personal profiles almost none).',
      'A post that says something in its own words and links at the end outperforms a bare link share.',
    ],
    quota: 'n/a',
    verdict: 'possible',
    note: 'Only useful if the account has a real network. The kit supplies the hook and the link; posting stays manual.',
    sources: ['https://www.tryordinal.com/blog/linkedin-link-penalty-study'],
    verifiedAt: '2026-12-14',
  },
  {
    id: 'tldr-dailies',
    platform: 'newsletter',
    name: 'The big AI dailies (TLDR, The Rundown, Superhuman AI, The Neuron, Ben\'s Bites)',
    url: 'https://tldr.tech/',
    submit: '',
    mode: 'none',
    audience: 'Hundreds of thousands of readers, none of them reachable without ad spend.',
    topics: {},
    selfPromo: 'paid-only',
    requirements: [
      'No free submission path for the newsletter itself; their published route in is advertising.',
    ],
    quota: 'Paid only.',
    verdict: 'not-viable',
    note: 'Verified again in November 2026: ads only. Do not chase a tip form that does not exist.',
    sources: ['https://tracert.site/routes/tool-newsletters-free-submission'],
    verifiedAt: '2026-12-14',
  },
];

// Words that map post content onto a topic. Kept small and boring on purpose:
// a wrong match sends a post to a community that will remove it.
const TOPIC_PATTERNS = {
  models: /\b(gpt|claude|gemini|llama|mistral|deepseek|qwen|model|models|context window|token|tokens|benchmark|pricing|price per|inference|api price|weights)\b/i,
  agents: /\b(agent|agents|agentic|harness|tool call|tool calls|mcp|workflow|orchestrat|bedrock|managed agents)\b/i,
  policy: /\b(policy|regulation|regulator|executive order|law|bill|senate|congress|government|state agencies|shutoff|shut-off|eu ai act|compliance|newsom|white house)\b/i,
  security: /\b(security|vulnerab|exploit|cyber|cve|patch|attacker|malware|ransomware|breach|zero-day)\b/i,
  health: /\b(nipah|virus|outbreak|epidemic|health|hospital|disease|death|deaths|cdc|who|vaccine|infection)\b/i,
  research: /\b(research|paper|study|studies|researchers|benchmark|evaluation|eval|arxiv|dataset)\b/i,
  industry: /\b(funding|revenue|acquisition|acquires|startup|ipo|layoff|market share|valuation|earnings|enterprise)\b/i,
  tools: /\b(tool|app|plugin|extension|release|launch|editor|sdk)\b/i,
  india: /\b(india|indian|telangana|hyderabad|bengaluru|bangalore|delhi|mumbai|kerala|tamil nadu)\b/i,
};

function detectTopics({ title = '', html = '', labels = [], focusKeyword = '' }) {
  const text = `${title} ${focusKeyword} ${(labels || []).join(' ')} ${stripTags(html).slice(0, 6000)}`;
  const hits = {};
  for (const [topic, re] of Object.entries(TOPIC_PATTERNS)) {
    const matches = text.match(new RegExp(re.source, 'gi')) || [];
    if (matches.length) hits[topic] = matches.length;
  }
  return hits;
}

function stripTags(html) {
  return String(html || '')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

// Score = sum over shared topics of min(postHits, 3) * routeWeight. The cap stops
// one repeated word ("model" 40 times) from deciding everything.
function scoreRoute(route, hits) {
  let score = 0;
  for (const [topic, weight] of Object.entries(route.topics || {})) {
    const count = hits[topic] || 0;
    if (count) score += Math.min(count, 3) * weight;
  }
  return score;
}

const VERDICT_RANK = { best: 3, possible: 2, 'after-history': 1, 'not-viable': 0 };

/**
 * Pick the routes that fit a post.
 * Returns at most `limit` routes (default 3), never a not-viable one, one route
 * per platform where possible, and never the same platform twice unless there
 * is nothing else.
 */
function matchCommunities(post, { limit = 3 } = {}) {
  const hits = detectTopics(post);
  const scored = ROUTES
    .filter((r) => r.verdict !== 'not-viable' && r.mode !== 'none')
    .map((route) => ({ route, score: scoreRoute(route, hits) }))
    .filter((x) => x.score > 0)
    .sort((a, b) => (b.score - a.score) || (VERDICT_RANK[b.route.verdict] - VERDICT_RANK[a.route.verdict]));

  // Two subs and one wider route beats three subs that share the same readers;
  // but two reddit routes are allowed, because the two that fit (a general AI
  // sub and a news-only sub) reach different people.
  const cap = (platform) => (platform === 'reddit' ? 2 : 1);
  const picked = [];
  const counts = {};
  for (const item of scored) {
    if (picked.length >= limit) break;
    const p = item.route.platform;
    if ((counts[p] || 0) >= cap(p)) continue;
    picked.push(item);
    counts[p] = (counts[p] || 0) + 1;
  }
  // Backfill from the remaining scored routes if platforms were scarce.
  for (const item of scored) {
    if (picked.length >= limit) break;
    if (!picked.includes(item)) picked.push(item);
  }

  return picked.map(({ route, score }) => ({
    id: route.id,
    platform: route.platform,
    name: route.name,
    url: route.url,
    submit: route.submit,
    mode: route.mode,
    audience: route.audience,
    verdict: route.verdict,
    score,
    why: whyItFits(route, hits),
    how: howToPost(route),
    requirements: route.requirements,
    quota: route.quota,
    note: route.note,
    sources: route.sources,
    verifiedAt: route.verifiedAt,
  }));
}

function whyItFits(route, hits) {
  const shared = Object.keys(route.topics || {})
    .filter((t) => hits[t])
    .sort((a, b) => (hits[b] || 0) - (hits[a] || 0))
    .slice(0, 3);
  if (!shared.length) return 'General fit.';
  return `Matches this post's ${shared.join(', ')} content.`;
}

function howToPost(route) {
  switch (route.mode) {
    case 'text-with-link':
      return 'Post as a text post: the two-sentence summary first, the link at the end of the body. Do not use the link-only submission form.';
    case 'link':
      if (route.platform === 'reddit') {
        return route.id === 'reddit-ainews'
          ? 'Submit the post URL with the signal title, and label it as your own write-up (this sub allows self-promotion when it is labelled).'
          : 'Submit the post URL with the signal title, then add the summary as the first comment if the sub allows it.';
      }
      if (route.platform === 'aggregator') {
        return 'Open the submit form, paste the post URL with the signal title, and add the one-line reason it matters if the form has a note field.';
      }
      return 'Submit the post URL with the original title, edited only where it is misleading or linkbait.';
    case 'tip':
      return 'Paste the post URL into the form, add the one-line reason it matters if the form asks, submit. Expect no reply.';
    case 'feed':
      return 'Submit the blog feed URL once, not the post. Every later post is picked up from the feed.';
    default:
      return 'Manual post only.';
  }
}

module.exports = { ROUTES, TOPICS, detectTopics, matchCommunities, scoreRoute, stripTags };
