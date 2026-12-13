'use strict';
// Internal-link suggester (blueprint Phase 2 seam).
// Scores the current draft against the blog's existing posts (from the Blogger
// post-list API) and returns the best posts to link to, with anchor text.
// Pure functions; the route layer fetches the posts via the active provider.

const STOPWORDS = new Set(('a,an,the,and,or,but,if,then,else,for,to,of,in,on,at,by,with,from,as,is,are,was,were,be,been,it,its,this,that,these,those,you,your,i,we,they,he,she,how,what,why,when,where,which,who,can,will,do,does,did,not,no,so,my,our,their,his,her,me,him,us,them,about,into,over,after,before,between,through,during,without,within,along,among,per,via,vs,your,yours').split(','));

function tokens(text) {
  const m = String(text || '').toLowerCase().match(/[a-z0-9]+/g) || [];
  return m.filter((w) => w.length > 2 && !STOPWORDS.has(w));
}

function stripHtml(html) {
  return String(html || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
}

function alreadyLinkedUrls(html) {
  const urls = new Set();
  const re = /<a\b[^>]*href\s*=\s*["']([^"']+)["']/gi;
  let m;
  while ((m = re.exec(html)) !== null) urls.add(m[1]);
  return urls;
}

/**
 * suggestInternalLinks({ html, posts, max = 5 })
 * posts: [{ title, url }]
 * -> [{ title, url, anchor, score, matchedTerms }]
 */
function suggestInternalLinks({ html, posts, max = 5 }) {
  const draftTokens = new Set(tokens(stripHtml(html)));
  const linked = alreadyLinkedUrls(html);
  const suggestions = [];
  for (const post of posts || []) {
    if (!post.url || linked.has(post.url)) continue;
    const titleTokens = tokens(post.title);
    if (!titleTokens.length) continue;
    const matched = [...new Set(titleTokens.filter((t) => draftTokens.has(t)))];
    const coverage = matched.length / new Set(titleTokens).size;
    // Two shared terms is a real connection even when the title is long; the
    // coverage rule alone missed most of our posts.
    if (coverage < 0.34 && matched.length < 2) continue;
    suggestions.push({
      title: post.title,
      url: post.url,
      anchor: post.title,
      score: Math.round(coverage * 100),
      matchedTerms: matched,
    });
  }
  return suggestions.sort((a, b) => b.score - a.score).slice(0, max);
}

/**
 * Lane-aware picking for the "Related reading" block injected on publish.
 *
 * A post's lane is its Blogger label(s). Two posts are in the same lane when
 * they share a label; a post also counts as "same topic" when its title shares
 * real terms with the draft. Picking order:
 *   1. same-label posts, ranked by term match, topped up with the newest
 *      same-label posts so a new URL always has a same-lane neighbour;
 *   2. nothing labelled in common: posts with a genuine term match (same topic,
 *      different label);
 *   3. neither: the newest posts from other lanes, flagged as cross-lane so the
 *      block can say so instead of silently passing an unrelated story off as
 *      "related".
 *
 * pickRelatedPosts({ html, posts, labels, max = 3, fallbackMax = 2 })
 * posts: [{ title, url, labels?: string[]|string, published? }]
 * -> { picks: [{ title, url, anchor, score, matchedTerms }],
 *      lane: 'label'|'topic'|'cross-lane'|'none', labels: string[], inLaneCount, candidates }
 */
function normalizeLabel(value) {
  return String(value || '').trim().toLowerCase().replace(/\s+/g, ' ');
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

function displayLabels(value) {
  const raw = Array.isArray(value) ? value : typeof value === 'string' ? value.split(',') : [];
  const seen = new Set();
  const out = [];
  for (const item of raw) {
    const text = String(item || '').trim();
    const key = normalizeLabel(text);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    out.push(text);
  }
  return out;
}

function publishedMs(post) {  const t = Date.parse(String((post && post.published) || ''));
  return Number.isFinite(t) ? t : 0;
}

function pickRelatedPosts({ html = '', posts = [], labels = [], max = 3, fallbackMax = 2 } = {}) {
  const draftLabels = labelList(labels);
  const laneSet = new Set(draftLabels);
  const candidates = (posts || [])
    .map((post, index) => ({
      title: (post && post.title) || '',
      url: (post && post.url) || '',
      published: (post && post.published) || '',
      laneKeys: labelList(post && post.labels),
      index,
    }))
    .filter((post) => post.url);

  const inLane = laneSet.size ? candidates.filter((post) => post.laneKeys.some((k) => laneSet.has(k))) : [];
  const linked = alreadyLinkedUrls(html);

  const recent = (set, limit, exclude = []) => {
    const taken = new Set(exclude.map((p) => p.url));
    return set
      .filter((post) => !taken.has(post.url) && !linked.has(post.url))
      .slice()
      .sort((a, b) => publishedMs(b) - publishedMs(a) || a.index - b.index)
      .slice(0, Math.max(0, limit))
      .map((post) => ({ title: post.title, url: post.url, anchor: post.title, score: 0, matchedTerms: [] }));
  };

  const merge = (...lists) => {
    const seen = new Set();
    const out = [];
    for (const list of lists) {
      for (const pick of list) {
        if (seen.has(pick.url)) continue;
        seen.add(pick.url);
        out.push(pick);
      }
    }
    return out;
  };

  let picks = [];
  let lane = 'none';
  if (inLane.length) {
    lane = 'label';
    picks = suggestInternalLinks({ html, posts: inLane, max });
    if (picks.length < fallbackMax) {
      picks = merge(picks, recent(inLane, fallbackMax - picks.length, picks));
    }
  } else {
    // Term matching across lanes only when the draft has no label of its own.
    // With a label and no in-lane neighbour, two shared common words are not a
    // relationship: say the lane is empty instead of mislabelling it as related.
    picks = laneSet.size ? [] : suggestInternalLinks({ html, posts: candidates, max });
    if (picks.length) {
      lane = 'topic';
    } else {
      picks = recent(candidates, fallbackMax);
      if (picks.length) lane = 'cross-lane';
    }
  }

  return {
    picks,
    lane,
    labels: displayLabels(labels),
    inLaneCount: inLane.length,
    candidates: candidates.length,
  };
}

// --- The block injected at the end of a published post ----------------------
// A marker keeps re-publishing from stacking a second block; the heading match
// keeps posts published before the marker existed from getting one too.
const RELATED_MARKER = '<!-- blogsmith:related -->';

function escapeHtml(value) {
  return String(value == null ? '' : value)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function hasRelatedBlock(html) {
  const text = String(html || '');
  return text.includes(RELATED_MARKER) || /<h2>\s*(?:Related reading|More from the blog)\s*<\/h2>/i.test(text);
}

/** Plain-language line for a cross-lane block: say the lane is empty. */
function crossLaneNote(labels = []) {
  const list = (labels || []).map((l) => String(l).trim()).filter(Boolean);
  if (!list.length) return 'This post has no topic label yet, so these are the newest posts from the blog.';
  const lane = list.length === 1 ? list[0] : `${list.slice(0, -1).join(', ')} or ${list[list.length - 1]}`;
  return `Nothing else carries the ${lane} label yet, so these are the newest posts from other topics.`;
}

function relatedBlock({ picks = [], lane = 'none', labels = [] } = {}) {
  const items = picks
    .map((p) => `<li><a href="${escapeHtml(p.url)}">${escapeHtml(p.title || 'Untitled')}</a></li>`)
    .join('');
  if (lane === 'cross-lane') {
    return `${RELATED_MARKER}\n<h2>More from the blog</h2>\n<p>${escapeHtml(crossLaneNote(labels))}</p>\n<ul>${items}</ul>`;
  }
  return `${RELATED_MARKER}\n<h2>Related reading</h2>\n<ul>${items}</ul>`;
}

module.exports = {
  suggestInternalLinks,
  pickRelatedPosts,
  normalizeLabel,
  relatedBlock,
  hasRelatedBlock,
  crossLaneNote,
  RELATED_MARKER,
};
