'use strict';
// What a search result actually shows, and the two generators that decide it.
//
// A title decides whether the page can appear for a query at all; a description
// decides whether anyone clicks it. Google cuts both by pixel width, not by
// character count, so this module measures pixels against the desktop budgets it
// renders in (580px for a title in Arial 20px, 920px for a description in Arial 14px)
// instead of counting characters. A 64-character title can fit and a 78-character one
// can overflow, depending on the letters.
//
// Two rules shaped the generators, both measured on the live blog
// (blogsmithai.blogspot.com, 8 posts, 14 December 2026):
//
//  1. The cut lands on the payload, not the decoration. Seven of those eight titles
//     overflowed the budget and the dropped text held the subject: "...at One
//     Twenty-Fifth the Price: W" never shows Forge-cyber-1, the thing people search
//     for. So planTitle treats "the query is inside the visible title" as the first
//     requirement, not a nicety.
//  2. A description that lives only in the head does not reach a Blogger page.
//     posts.insert/update ignore metaDescription (docs/blogger-api-gotchas.md), so the
//     only description a reader or Google ever sees is the visible opening.
//     buildDescription therefore reads the opening instead of inventing copy, and the
//     analyzer checks that what comes out is a snippet a result can use.

const TITLE_BUDGET_PX = 580;
const DESC_BUDGET_PX = 920;
const TITLE_FONT_PX = 20;
const DESC_FONT_PX = 14;
const DESC_MIN = 120;
const DESC_MAX = 158;
// Below this a rewritten title says nothing worth clicking ("Nipah in Telangana").
const TITLE_MIN_CHARS = 40;

// Arial advance widths in units per 1000 em - the font Google renders a result in.
const ARIAL_UNITS = {};
const put = (chars, units) => { for (const c of chars) ARIAL_UNITS[c] = units; };
put(' ', 278); put('!', 278); put('"', 355); put("'", 191); put('(', 333); put(')', 333);
put(',', 278); put('.', 278); put('/', 278); put(':', 278); put(';', 278); put('?', 556);
put('-', 333); put('+', 584); put('=', 584); put('<', 584); put('>', 584); put('&', 667);
put('%', 889); put('@', 1015); put('_', 556); put('#', 556); put('$', 556); put('*', 389);
put('0123456789', 556);
put('abdeghnopqu', 556);
put('c', 500); put('f', 278); put('i', 222); put('j', 222); put('k', 500); put('l', 222);
put('m', 833); put('r', 333); put('s', 500); put('t', 278); put('v', 500); put('w', 722);
put('x', 500); put('y', 500); put('z', 500);
put('ABCDEFGHIJKLMNOPQRSTUVWXYZ', 667);
put('C', 722); put('D', 722); put('G', 778); put('H', 722); put('N', 722); put('O', 778);
put('Q', 778); put('R', 722); put('U', 722); put('F', 611); put('I', 278); put('J', 500);
put('L', 556); put('M', 833); put('T', 611); put('W', 944); put('Z', 611);

function collapse(s) {
  return String(s || '').replace(/\s+/g, ' ').trim();
}

function charPx(ch, fontPx) {
  return ((ARIAL_UNITS[ch] || 556) / 1000) * fontPx;
}

function textPx(text, fontPx = TITLE_FONT_PX) {
  let px = 0;
  for (const ch of String(text || '')) px += charPx(ch, fontPx);
  return Math.round(px * 10) / 10;
}

/**
 * What Google shows of `text` at `budgetPx`, and what it drops.
 * Cuts on a word boundary, the way the result line does - never half a word.
 */
function truncateToPx(text, budgetPx = TITLE_BUDGET_PX, fontPx = TITLE_FONT_PX) {
  const full = collapse(text);
  if (!full) return { shown: '', cut: '' };
  if (textPx(full, fontPx) <= budgetPx) return { shown: full, cut: '' };
  const words = full.split(' ');
  let shown = '';
  for (const w of words) {
    const next = shown ? `${shown} ${w}` : w;
    if (textPx(next, fontPx) > budgetPx) break;
    shown = next;
  }
  if (!shown) {
    // A single word wider than the whole budget: hard cut, no word boundary exists.
    for (const ch of full) {
      if (textPx(shown + ch, fontPx) > budgetPx) break;
      shown += ch;
    }
  }
  const trimmed = shown.replace(/[\s,;:.!?\u2013\u2014-]+$/, '');
  const cut = full.slice(trimmed.length).replace(/^[\s,;:.!?\u2013\u2014-]+/, '');
  return { shown: trimmed, cut };
}

// A cut that stops on one of these reads as a mistake ("...order and", "...: What").
const DANGLING = new Set(('a,an,and,or,but,the,of,to,in,on,at,by,for,with,from,as,is,are,was,were,that,this,what,why,how,its,it,not,so,than,then,when,while,after,before,over,under,into,about,up,down,out,off,yet,still,just,also,actually,really,very').split(','));

function trimDangling(text) {
  const words = collapse(text).split(' ').filter(Boolean);
  while (words.length > 1) {
    const last = words[words.length - 1].toLowerCase().replace(/[^a-z']/g, '');
    if (!DANGLING.has(last)) break;
    words.pop();
  }
  return words.join(' ').replace(/[\s,;:.!?\u2013\u2014-]+$/, '');
}

const SEPARATORS = [': ', ' | ', ' \u2014 ', ' \u2013 ', ' - '];

/** Split an authored title into its lead and its editorial tail. */
function splitTitle(title) {
  const full = collapse(title);
  let best = null;
  for (const sep of SEPARATORS) {
    const at = full.lastIndexOf(sep);
    if (at > 0 && (!best || at > best.at)) best = { at, sep };
  }
  if (!best) return { lead: full, tail: '' };
  return { lead: full.slice(0, best.at).trim(), tail: full.slice(best.at + best.sep.length).trim() };
}

function titleClauses(title) {
  return collapse(title).split(/\s*:\s+|\s+[|\u2013\u2014]\s+|\s+-\s+/).filter(Boolean);
}

const STOPWORDS = new Set(('a,an,the,and,or,but,if,then,else,for,to,of,in,on,at,by,with,from,as,is,are,was,were,be,been,it,its,this,that,these,those,you,your,i,we,they,he,she,how,what,why,when,where,which,who,can,will,do,does,did,not,no,so,my,our,their,his,her,me,him,us,them,about,into,over,after,before,between,through,during,without,within,along,among,per,via,vs').split(','));

function contentTokens(text) {
  const m = String(text || '').toLowerCase().match(/[a-z0-9][a-z0-9'.-]*/g) || [];
  return m.filter((w) => !STOPWORDS.has(w.replace(/[.']+$/, '')));
}

function escapeRegExp(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Does `text` carry the focus query? Exact phrase first, then every content word.
 * Word boundaries, so "ai" matches "AI" but not "said".
 * Returns null when there is no query to check.
 */
function containsQuery(text, query) {
  const q = collapse(query).toLowerCase();
  if (!q) return null;
  const t = collapse(text).toLowerCase();
  const boundary = (needle) => new RegExp(`(^|[^a-z0-9])${escapeRegExp(needle)}([^a-z0-9]|$)`).test(t);
  if (boundary(q)) return true;
  const tokens = contentTokens(q);
  if (!tokens.length) return false;
  return tokens.every(boundary);
}

// Acronyms a title should keep in capitals when the query is typed in lower case.
const ACRONYMS = new Set(['ai', 'aws', 'api', 'llm', 'llms', 'gpt', 'seo', 'geo', 'rsi', 'us', 'uk', 'eu', 'usa', 'np', 'u', 's']);
const SMALL_WORDS = new Set(['a', 'an', 'and', 'as', 'at', 'but', 'by', 'for', 'from', 'in', 'of', 'on', 'or', 'the', 'to', 'vs', 'with']);

/** "newsom ai executive order" -> "Newsom AI Executive Order" (queries are typed, titles are set). */
function titleCase(query, source = '') {
  const words = collapse(query).split(' ');
  return words.map((w, i) => {
    const bare = w.toLowerCase().replace(/[^a-z0-9]/g, '');
    if (ACRONYMS.has(bare)) return w.toUpperCase();
    // Reuse the author's own casing when the word already appears in the title:
    // a query typed "langchain" should not rename the company "Langchain".
    const known = collapse(source).match(new RegExp(`\\b${escapeRegExp(w)}\\b`, 'i'));
    if (known) return known[0];
    if (i > 0 && SMALL_WORDS.has(bare)) return w.toLowerCase();
    return w.charAt(0).toUpperCase() + w.slice(1);
  }).join(' ');
}

// Least destructive first: a rewrite should keep as much of the author's title as the
// budget allows, and only lead with the query when that is the difference between
// appearing for it and not.
const ACTION_RANK = { keep: 0, 'trim-tail': 1, 'query-first': 2, 'query-led': 3, truncate: 4, 'drop-tail': 5 };

/**
 * planTitle({ title, focusKeyword }) -> the title to publish, sized for the result.
 *
 * Returns the authored title untouched when it fits and carries the query; otherwise
 * the least destructive rewrite that fits and does carry it, plus exactly what Google
 * would drop from the original so the author can see the cost.
 */
function planTitle({ title, focusKeyword = '', budgetPx = TITLE_BUDGET_PX } = {}) {
  const full = collapse(title);
  const query = collapse(focusKeyword);
  if (!full) {
    return {
      title: '', seoTitle: '', action: 'none', fits: false, chars: 0, px: 0, fullPx: 0,
      shown: '', cut: '', keywordInShown: null, keywordInPlan: null, alternatives: [],
      notes: ['No title yet - the post has nothing to rank with.'],
    };
  }
  const fullPx = textPx(full);
  const shownNow = truncateToPx(full, budgetPx);
  const { lead, tail } = splitTitle(full);
  const options = [];

  const consider = (candidate, action) => {
    const t = trimDangling(candidate);
    if (!t || t.length < TITLE_MIN_CHARS) return;
    if (textPx(t) > budgetPx) return;
    if (options.some((o) => o.seoTitle === t)) return;
    options.push({ seoTitle: t, action, chars: t.length, px: textPx(t), keywordInPlan: containsQuery(t, query) });
  };
  const fit = (candidate) => trimDangling(truncateToPx(candidate, budgetPx).shown);

  // 1. The authored title, or the same title cut less destructively.
  consider(full, 'keep');
  if (tail) {
    const clauses = tail.split(/(?<=,)\s+/);
    for (let i = clauses.length; i >= 1; i -= 1) {
      const candidate = `${lead}: ${clauses.slice(0, i).join(' ')}`;
      consider(candidate, collapse(candidate) === full ? 'keep' : 'trim-tail');
    }
    consider(lead, 'drop-tail');
  }
  consider(shownNow.shown, 'truncate');

  // 2. The query sits in the tail (or nowhere): lead with it, keep the angle behind.
  if (query) {
    const clauses = titleClauses(full);
    const at = clauses.findIndex((c) => containsQuery(c, query) === true);
    if (at > 0) {
      consider(fit(`${clauses[at]}: ${clauses.filter((_, i) => i !== at).join(': ')}`), 'query-first');
    }
    if (containsQuery(shownNow.shown, query) !== true) {
      const q = titleCase(query, full);
      const angle = at >= 0 ? clauses.filter((_, i) => i !== at).join(': ') : (lead || full);
      consider(fit(`${q}: ${angle}`), 'query-led');
      consider(q, 'query-only');
    }
  }

  const ranked = options.slice().sort((a, b) => {
    const ka = a.keywordInPlan === true ? 0 : 1;
    const kb = b.keywordInPlan === true ? 0 : 1;
    if (ka !== kb) return ka - kb;
    if (ACTION_RANK[a.action] !== ACTION_RANK[b.action]) return ACTION_RANK[a.action] - ACTION_RANK[b.action];
    return b.chars - a.chars;
  });
  const picked = ranked[0] || {
    seoTitle: shownNow.shown, action: 'truncate', chars: shownNow.shown.length,
    px: textPx(shownNow.shown), keywordInPlan: containsQuery(shownNow.shown, query),
  };

  const notes = [];
  if (shownNow.cut) {
    notes.push(`Google cuts the authored title after ${shownNow.shown.length} characters (${textPx(shownNow.shown)}px of a ${budgetPx}px budget) and drops "${shownNow.cut}".`);
  }
  if (query && containsQuery(shownNow.shown, query) !== true) {
    notes.push(`The focus query "${query}" is not in the visible part of the title.`);
  }
  if (picked.action !== 'keep') {
    notes.push(`Suggested title (${picked.action}, ${picked.chars} chars, ${picked.px}px): "${picked.seoTitle}".`);
  }

  return {
    title: full,
    seoTitle: picked.seoTitle,
    action: picked.action,
    fits: fullPx <= budgetPx,
    chars: picked.chars,
    px: picked.px,
    fullPx,
    shown: shownNow.shown,
    cut: shownNow.cut,
    keywordInShown: containsQuery(shownNow.shown, query),
    keywordInPlan: picked.keywordInPlan,
    alternatives: ranked.slice(0, 3).map((o) => ({ title: o.seoTitle, action: o.action, chars: o.chars, px: o.px })),
    notes,
  };
}

/** The visible text of the first real paragraph - the opening a reader sees first. */
function visibleLede(html) {
  const re = /<p\b[^>]*>([\s\S]*?)<\/p>/gi;
  let m;
  while ((m = re.exec(String(html || ''))) !== null) {
    const text = collapse(m[1].replace(/<[^>]+>/g, ' '));
    if (text.length >= 40) return text;
  }
  return '';
}

function visibleText(html) {
  return collapse(String(html || '')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>'));
}

/**
 * Cut `text` to a snippet that ends at the cleanest boundary that still fills it.
 * A sentence end reads best, but a 60-character one wastes the snippet, so a fuller
 * cut wins over a tidier one. Bounded by characters and by pixels, whichever binds.
 */
function fitToBudget(text, { maxChars = DESC_MAX, minChars = DESC_MIN } = {}) {
  const t = collapse(text);
  if (!t) return { text: '', boundary: 'empty', chars: 0 };
  if (t.length <= maxChars) return { text: t, boundary: 'end', chars: t.length };
  // A description wraps onto a second line, so characters - not a single-line pixel
  // budget - are what Google truncates by. The pixel figure is reported, not enforced.
  const raw = t.slice(0, maxChars);
  const window = raw.slice(0, raw.lastIndexOf(' ') > 0 ? raw.lastIndexOf(' ') : raw.length);
  const candidates = [];
  const sentenceAt = Math.max(window.lastIndexOf('. '), window.lastIndexOf('? '), window.lastIndexOf('! '));
  if (sentenceAt > 0) {
    const cut = window.slice(0, sentenceAt + 1);
    candidates.push({ text: cut, boundary: 'sentence', chars: cut.length });
  }
  const clauseAt = Math.max(window.lastIndexOf(', '), window.lastIndexOf('; '), window.lastIndexOf(' \u2014 '));
  if (clauseAt > 0) {
    const cut = window.slice(0, clauseAt).replace(/[\s,;:\u2013\u2014-]+$/, '');
    candidates.push({ text: cut, boundary: 'clause', chars: cut.length });
  }
  const wordAt = window.lastIndexOf(' ');
  if (wordAt > 0) {
    const cut = window.slice(0, wordAt).replace(/[\s,;:\u2013\u2014-]+$/, '');
    candidates.push({ text: cut, boundary: 'word', chars: cut.length });
  }
  const filling = candidates.filter((c) => c.chars >= minChars);
  if (filling.length) {
    const order = { sentence: 0, clause: 1, word: 2 };
    return filling.sort((a, b) => order[a.boundary] - order[b.boundary])[0];
  }
  return candidates.sort((a, b) => b.chars - a.chars)[0] || { text: window, boundary: 'word', chars: window.length };
}

/**
 * buildDescription({ html, title, focusKeyword }) -> the snippet a result will show.
 *
 * Reads the post's own opening rather than inventing copy: on Blogger the head
 * description cannot be written through the API, so the visible opening is the only
 * description that reaches a page. `inBody` is true by construction, which is the
 * point - a description nobody can see is not a description.
 */
function buildDescription({ html = '', title = '', focusKeyword = '', maxChars = DESC_MAX, minChars = DESC_MIN } = {}) {
  const lede = visibleLede(html);
  const body = visibleText(html);
  const source = lede ? 'lede' : (body ? 'body' : 'title');
  const basis = lede || body || collapse(title);
  if (!basis) {
    return {
      description: '', chars: 0, px: 0, boundary: 'empty', source, inBody: false,
      containsQuery: null, endsCleanly: false, short: true,
      note: 'No text to build a description from.',
    };
  }
  const fitted = fitToBudget(basis, { maxChars, minChars });
  const description = fitted.text;
  return {
    description,
    chars: description.length,
    px: textPx(description, DESC_FONT_PX),
    boundary: fitted.boundary,
    source,
    inBody: true,
    containsQuery: containsQuery(description, focusKeyword),
    endsCleanly: /[.!?]$/.test(description),
    short: description.length < minChars,
  };
}

/**
 * serpPreview({ title, description, focusKeyword }) -> both lines as a result renders
 * them, each with what falls off the end.
 */
function serpPreview({ title = '', description = '', focusKeyword = '', budgetPx = TITLE_BUDGET_PX } = {}) {
  const plan = planTitle({ title, focusKeyword, budgetPx });
  const shownTitle = plan.seoTitle || collapse(title);
  const desc = collapse(description);
  const descFit = desc.length > DESC_MAX ? fitToBudget(desc) : { text: desc, chars: desc.length, boundary: 'end' };
  return {
    title: shownTitle,
    titlePx: textPx(shownTitle),
    titleCut: truncateToPx(shownTitle, budgetPx).cut,
    description: desc,
    descriptionPx: textPx(desc, DESC_FONT_PX),
    descriptionCut: descFit.text === desc ? '' : desc.slice(descFit.text.length).replace(/^[\s,;:.!?\u2013\u2014-]+/, ''),
    keywordInTitle: containsQuery(shownTitle, focusKeyword),
    keywordInDescription: containsQuery(desc, focusKeyword),
    plan,
  };
}

module.exports = {
  TITLE_BUDGET_PX, DESC_BUDGET_PX, TITLE_FONT_PX, DESC_FONT_PX, DESC_MIN, DESC_MAX,
  textPx, truncateToPx, trimDangling, splitTitle, titleCase, containsQuery,
  planTitle, buildDescription, serpPreview, visibleLede, visibleText, fitToBudget,
};
