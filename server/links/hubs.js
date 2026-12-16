'use strict';
// Topic hub pages: one curated Blogger *page* per lane (Blogger label), rebuilt
// every time a post in that lane publishes, plus the link from each new post back
// to its hub.
//
// Why a page and not a label archive: /search/label/AI is a bare reverse-chronological
// list that Blogger renders with its own theme, carries no summary, no grouping and no
// structure a search engine or an AI answer can quote. A hub page is ours: it says what
// the lane is about, groups the stories by theme, gives each one a one-line summary, and
// lives at a stable /p/ URL that every post in the lane links to.
//
// Everything here is pure: no network, no database. The route layer lists the posts and
// the pages through the active provider and writes the result back.

// Lanes are declared, not inferred: a lane is one Blogger label, one page title and an
// ordered list of theme sections. A post belongs to the first section whose label or
// terms it matches, so a post is listed once with its summary; the chronological list
// at the bottom then covers the whole lane.
const LANES = [
  {
    key: 'ai',
    label: 'AI',
    pageTitle: 'AI hub',
    laneName: 'AI lane',
    // {blog} is filled with the blog's own name.
    intro: '{blog} writes about AI models, agents, pricing, security and the rules around them. '
      + 'This page collects every AI story on the blog, grouped by theme with a one-line summary of each, '
      + 'and it is rebuilt automatically whenever a new AI story publishes.',
    sections: [
      {
        key: 'safety',
        name: 'Safety, security and policy',
        labels: ['security', 'policy', 'regulation'],
        terms: ['security', 'secure', 'vulnerab', 'exploit', 'cyber', 'shutoff', 'shut-off', 'shutdown', 'shut-off',
          'order', 'regulation', 'policy', 'ban', 'safety', 'jailbreak', 'risk'],
      },
      {
        key: 'models',
        name: 'Models and pricing',
        labels: ['pricing', 'models'],
        terms: ['price', 'pricing', 'cost', 'cheap', 'token', 'ladder', 'per million', 'context window', 'benchmark', 'latency'],
      },
      {
        key: 'agents',
        name: 'Agents and tooling',
        labels: ['ai engineering', 'agents'],
        terms: ['agent', 'bedrock', 'langchain', 'harness', 'tool', 'workflow', 'router', 'routing', 'sdk', 'api'],
      },
    ],
  },
  {
    key: 'gaming',
    label: 'Gaming',
    pageTitle: 'Gaming hub',
    laneName: 'gaming lane',
    intro: '{blog} covers games as products and as software: what shipped, what it runs on, what it costs, '
      + 'and the rules studios and platforms work inside. This page collects every gaming story on the blog, '
      + 'grouped by theme with a one-line summary of each, and it is rebuilt automatically whenever a new gaming story publishes.',
    sections: [
      {
        key: 'releases',
        name: 'Releases, delays and updates',
        labels: ['releases'],
        terms: ['release', 'launch', 'delay', 'delayed', 'patch', 'update', 'season', 'dlc', 'expansion',
          'early access', 'remaster', 'remake', 'sequel', 'beta', 'roadmap', 'shutdown', 'shut down'],
      },
      {
        key: 'platforms',
        name: 'Platforms, stores and money',
        labels: ['platforms', 'business'],
        terms: ['steam', 'epic', 'playstation', 'xbox', 'nintendo', 'switch', 'store', 'storefront', 'price',
          'subscription', 'game pass', 'revenue', 'layoff', 'studio', 'acquisition', 'refund', 'microtransaction'],
      },
      {
        key: 'hardware',
        name: 'Hardware and performance',
        labels: ['hardware'],
        terms: ['gpu', 'cpu', 'console', 'handheld', 'steam deck', 'fps', 'frame', 'driver', 'chip', 'ram',
          'ssd', 'performance', 'benchmark', 'upscal'],
      },
      {
        key: 'policy',
        name: 'Policy, ratings and safety',
        labels: ['policy'],
        terms: ['rating', 'esrb', 'pegi', 'ban', 'regulation', 'lawsuit', 'union', 'safety', 'moderation',
          'copyright', 'dmca', 'age gate', 'loot box'],
      },
    ],
  },
];

const HUB_MARKER = '<!-- blogsmith:hub -->';

function normalizeLabel(value) {
  return String(value == null ? '' : value).trim().toLowerCase().replace(/\s+/g, ' ');
}

function labelList(value) {
  const raw = Array.isArray(value) ? value : typeof value === 'string' ? value.split(',') : [];
  const seen = new Set();
  const out = [];
  for (const item of raw) {
    const key = normalizeLabel(item);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    out.push(key);
  }
  return out;
}

function escapeHtml(value) {
  return String(value == null ? '' : value)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function stripHtml(html) {
  return String(html || '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/\s+/g, ' ')
    .trim();
}

/** The lane a set of Blogger labels belongs to, or null. */
function laneForLabels(labels, lanes = LANES) {
  const keys = labelList(labels);
  if (!keys.length) return null;
  for (const lane of lanes) {
    if (keys.includes(normalizeLabel(lane.label))) return lane;
  }
  return null;
}

/** The lane a page title belongs to (used to find an existing hub page). */
function laneForPageTitle(title, lanes = LANES) {
  const wanted = normalizeLabel(title);
  return (lanes || []).find((lane) => normalizeLabel(lane.pageTitle) === wanted) || null;
}

function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function matchesSection(section, { labels = [], text = '' }) {
  const labelSet = new Set(labelList(labels));
  for (const label of section.labels || []) {
    if (labelSet.has(normalizeLabel(label))) return true;
  }
  const hay = String(text || '').toLowerCase();
  for (const term of section.terms || []) {
    if (new RegExp(`\\b${escapeRegex(String(term).toLowerCase())}`).test(hay)) return true;
  }
  return false;
}

/**
 * The paragraph a hub entry quotes: the first real paragraph of the post, not the
 * JSON-LD block or the stray text some older posts start with. Falls back to the
 * whole body when a post has no usable paragraph.
 */
function firstParagraph(html) {
  const body = String(html || '')
    .replace(/<(script|style)\b[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<script\b[^>]*\/?>/gi, ' ');
  const paragraphs = [...body.matchAll(/<p\b[^>]*>([\s\S]*?)<\/p>/gi)].map((m) => stripHtml(m[1]));
  const usable = paragraphs.find((text) => text.split(/\s+/).filter(Boolean).length >= 12)
    || paragraphs.find((text) => text.length >= 60);
  return usable || stripHtml(body);
}

/** First sentence-ish excerpt of the post body, for the hub's one-line summary. */
function summarize(html, max = 165) {
  let text = firstParagraph(html);
  // Posts open with an answer-first paragraph that often starts with a label.
  text = text.replace(/^(the short answer|short answer|in short)[:.\s-]+/i, '');
  if (!text) return '';
  if (text.length <= max) return text;
  const cut = text.slice(0, max);
  const lastSpace = cut.lastIndexOf(' ');
  return `${cut.slice(0, lastSpace > 60 ? lastSpace : max).replace(/[,;:.\s]+$/, '')}\u2026`;
}

function formatDate(value) {
  const t = Date.parse(String(value || ''));
  if (!Number.isFinite(t)) return '';
  return new Date(t).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric', timeZone: 'UTC' });
}

function monthLabel(value) {
  const t = Date.parse(String(value || ''));
  if (!Number.isFinite(t)) return 'Undated';
  return new Date(t).toLocaleDateString('en-US', { year: 'numeric', month: 'long', timeZone: 'UTC' });
}

function publishedMs(post) {
  const t = Date.parse(String((post && post.published) || ''));
  return Number.isFinite(t) ? t : 0;
}

/**
 * Normalise the provider's post list into hub entries for one lane.
 * posts: [{ title, url, published, labels, content }]
 * -> [{ title, url, published, labels, summary }] newest first
 */
function pickLanePosts(posts, lane) {
  if (!lane) return [];
  const wanted = normalizeLabel(lane.label);
  const laneLine = lane.laneName ? `filed in the ${String(lane.laneName).toLowerCase()}` : null;
  return (posts || [])
    // A post belongs to the lane when it carries the lane's label. It also belongs
    // when its body carries the lane line the publish path writes into it: posts
    // published before the label existed (or whose label failed to stick) would
    // otherwise vanish from the hub, and a hub that silently loses most of its
    // stories is worse than no hub at all.
    .filter((post) => {
      if (!post || !post.url) return false;
      if (labelList(post.labels).includes(wanted)) return true;
      if (!laneLine) return false;
      return String(post.content || '').toLowerCase().includes(laneLine);
    })
    .map((post) => ({
      title: String(post.title || 'Untitled'),
      url: String(post.url),
      published: post.published || '',
      labels: Array.isArray(post.labels) ? post.labels : labelList(post.labels),
      summary: summarize(post.content || ''),
    }))
    .sort((a, b) => publishedMs(b) - publishedMs(a) || a.title.localeCompare(b.title));
}

/**
 * Split a lane's posts into the page's sections: the newest few under "Latest",
 * the rest under the first theme section each one matches. A post that matches no
 * theme goes to "More in the lane", so nothing is silently dropped.
 */
function groupPosts(posts, lane, { latestCount = 3 } = {}) {
  const sorted = (posts || []).slice().sort((a, b) => publishedMs(b) - publishedMs(a));
  const latest = sorted.slice(0, Math.max(0, latestCount));
  const rest = sorted.slice(latest.length);
  const sections = (lane.sections || []).map((section) => ({ key: section.key, name: section.name, posts: [] }));
  const leftovers = [];
  for (const post of rest) {
    const text = `${post.title} ${post.summary}`;
    const hit = (lane.sections || []).find((section) => matchesSection(section, { labels: post.labels, text }));
    if (hit) {
      const bucket = sections.find((s) => s.key === hit.key);
      if (bucket) bucket.posts.push(post);
      else leftovers.push(post);
    } else {
      leftovers.push(post);
    }
  }
  const out = [];
  if (latest.length) out.push({ key: 'latest', name: 'Latest', posts: latest });
  for (const section of sections) if (section.posts.length) out.push(section);
  if (leftovers.length) out.push({ key: 'more', name: 'More in the lane', posts: leftovers });
  return out;
}

function summaryItem(post) {
  const when = formatDate(post.published);
  const summary = post.summary ? `<br><span style="color:#4b5563">${escapeHtml(post.summary)}</span>` : '';
  const date = when ? ` <span style="color:#6b7280;font-size:14px">- ${escapeHtml(when)}</span>` : '';
  return `<li style="margin:0 0 14px"><a href="${escapeHtml(post.url)}">${escapeHtml(post.title)}</a>${date}${summary}</li>`;
}

function compactItem(post) {
  const when = formatDate(post.published);
  const date = when ? ` <span style="color:#6b7280;font-size:14px">- ${escapeHtml(when)}</span>` : '';
  return `<li style="margin:0 0 6px"><a href="${escapeHtml(post.url)}">${escapeHtml(post.title)}</a>${date}</li>`;
}

function introFor(lane, blogName) {
  return String(lane.intro || '').replace(/\{blog\}/g, String(blogName || 'This blog').trim() || 'This blog');
}

function collectionSchema({ lane, posts, blogUrl, blogName, updatedAt }) {
  return {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name: lane.pageTitle,
    description: introFor(lane, blogName),
    dateModified: updatedAt,
    isPartOf: { '@type': 'Blog', name: blogName || undefined, url: blogUrl || undefined },
    mainEntity: {
      '@type': 'ItemList',
      numberOfItems: posts.length,
      itemListElement: posts.map((post, index) => ({
        '@type': 'ListItem',
        position: index + 1,
        name: post.title,
        url: post.url,
      })),
    },
  };
}

/**
 * The page body. Inline styles only and a single column: Blogger strips <style>
 * blocks and the theme controls the column width, so nothing here may depend on a
 * class, a stylesheet or a fixed pixel width. It has to read at 360px first.
 */
function buildHubHtml({ lane, posts, blogUrl = '', blogName = '', updatedAt = new Date().toISOString() }) {
  const list = (posts || []).slice().sort((a, b) => publishedMs(b) - publishedMs(a));
  const count = list.length;
  const groups = groupPosts(list, lane);
  const parts = [];
  parts.push(`<p style="font-size:16px;line-height:1.6">${escapeHtml(introFor(lane, blogName))}</p>`);
  if (!count) {
    parts.push('<p>No stories in this lane yet.</p>');
  } else {
    for (const group of groups) {
      parts.push(`<h2>${escapeHtml(group.name)}</h2>`);
      parts.push(`<ul style="padding-left:18px;margin:0 0 22px">${group.posts.map(summaryItem).join('')}</ul>`);
    }
    // Chronological view of the whole lane: every post, always, whatever the grouping did.
    parts.push('<h2>All stories by date</h2>');
    parts.push(`<p style="color:#4b5563;font-size:15px;margin:0 0 10px">Newest first, ${count} ${count === 1 ? 'story' : 'stories'}.</p>`);
    let currentMonth = null;
    for (const post of list) {
      const month = monthLabel(post.published);
      if (month !== currentMonth) {
        parts.push(`<h3>${escapeHtml(month)}</h3>`);
        currentMonth = month;
      }
      parts.push(`<ul style="padding-left:18px;margin:0 0 14px">${compactItem(post)}</ul>`);
    }
  }
  const updated = formatDate(updatedAt);
  const archive = blogUrl ? ` <a href="${escapeHtml(`${String(blogUrl).replace(/\/$/, '')}/p/all-posts.html`)}">Every post on the blog</a>.` : '';
  parts.push(`<p style="color:#4b5563;font-size:15px;margin-top:22px">${count} ${count === 1 ? 'story' : 'stories'} in the ${escapeHtml(lane.laneName)}. Updated ${escapeHtml(updated)}.${archive}</p>`);
  const schema = collectionSchema({ lane, posts: list, blogUrl, blogName, updatedAt });
  parts.push(`<script type="application/ld+json">${JSON.stringify(schema).replace(/</g, '\\u003c')}</script>`);
  return parts.join('\n');
}

/** The exact pages.insert / pages.update payload for a lane hub. */
function hubPagePayload({ lane, posts, blogUrl = '', blogName = '', updatedAt = new Date().toISOString() }) {
  return {
    kind: 'blogger#page',
    title: lane.pageTitle,
    content: buildHubHtml({ lane, posts, blogUrl, blogName, updatedAt }),
  };
}

/** The link a post carries back to its hub. */
function hubLine(lane, hubUrl) {
  return `${HUB_MARKER}\n<p style="font-size:15px;line-height:1.6">Filed in the ${escapeHtml(lane.laneName)}. The <a href="${escapeHtml(hubUrl)}">${escapeHtml(lane.pageTitle)}</a> collects every ${escapeHtml(lane.label)} story on this blog, grouped by topic.</p>`;
}

function hasHubLine(html, hubUrl) {
  const text = String(html || '');
  if (text.includes(HUB_MARKER)) return true;
  return Boolean(hubUrl) && text.includes(`href="${hubUrl}"`) && /Filed in the/i.test(text);
}

/** Append the hub line to a post body, once. */
function withHubLine(html, lane, hubUrl) {
  const body = String(html || '');
  if (!lane || !hubUrl || hasHubLine(body, hubUrl)) return { html: body, added: false };
  return { html: `${body}\n${hubLine(lane, hubUrl)}`, added: true };
}

module.exports = {
  LANES,
  HUB_MARKER,
  laneForLabels,
  laneForPageTitle,
  pickLanePosts,
  groupPosts,
  summarize,
  firstParagraph,
  introFor,
  buildHubHtml,
  hubPagePayload,
  hubLine,
  withHubLine,
  hasHubLine,
  normalizeLabel,
  formatDate,
};
