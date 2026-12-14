'use strict';
// Per-post share kit: three title variants, a two-sentence summary, the canonical
// link, and the two or three communities that fit this post.
//
// Pure functions over a post object - no network, no account, no posting. The
// output is text a person copies somewhere by hand. Everything it says about the
// post is read out of the post itself: titles are built from the post's own title,
// headings and figures, and the summary is two sentences lifted from the body.
// When the post does not contain the raw material (no lede, no question heading),
// the kit says so instead of inventing it.

const { matchCommunities, detectTopics } = require('./communities');

const LIMITS = { signal: 120, hook: 100, search: 60 };

function htmlToText(html) {
  return String(html || '')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<figcaption[\s\S]*?<\/figcaption>/gi, ' ')
    .replace(/<\/(p|h[1-6]|li|blockquote|div|figure)>/gi, '\n')
    .replace(/<li[^>]*>/gi, '- ')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&nbsp;/g, ' ')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n\s*\n+/g, '\n')
    .trim();
}

// Paragraphs of the opening section, before the first h2. This is where the
// "short answer" lede lives in every post this platform publishes.
function ledeHtml(html) {
  const beforeFirstH2 = String(html || '').split(/<h2[\s>]/i)[0];
  return beforeFirstH2.replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<figure[\s\S]*?<\/figure>/gi, ' ');
}

function ledeText(html) {
  const paras = [...ledeHtml(html).matchAll(/<p\b[^>]*>([\s\S]*?)<\/p>/gi)]
    .map((m) => htmlToText(m[1]))
    .filter((t) => t.length > 40);
  return paras.join(' ').trim();
}

function splitSentences(text) {
  return String(text || '')
    .split(/(?<=[.!?])\s+(?=[A-Z"“(0-9])/)
    .map((s) => s.trim())
    .filter(Boolean);
}

// Paragraph text only. Headings, captions and stray bare text are excluded:
// a heading is not a sentence, and some published posts carry a duplicated
// excerpt above the body that reads like garbage in a summary.
function paragraphs(html) {
  return [...String(html || '').matchAll(/<p\b[^>]*>([\s\S]*?)<\/p>/gi)]
    .map((m) => htmlToText(m[1]))
    .filter((t) => t.length > 40);
}

// Some published posts carry the same phrase twice in one paragraph (a bad
// excerpt join at publish time). Cut the sentence at the repeat.
function collapseRepeat(sentence) {
  const s = String(sentence || '');
  for (let n = Math.min(120, Math.floor(s.length / 2)); n >= 25; n--) {
    const chunk = s.slice(0, n);
    const idx = s.indexOf(chunk, n);
    if (idx > 0 && idx < s.length * 0.75) return s.slice(0, idx).trim();
  }
  return s;
}

function trimTo(text, max) {
  const s = String(text || '').trim();
  if (s.length <= max) return s;
  const cut = s.slice(0, max - 1);
  // Prefer a clause boundary over a word boundary: a summary that stops after
  // a whole clause reads like a summary, one that stops mid-clause reads broken.
  const clause = Math.max(cut.lastIndexOf(', '), cut.lastIndexOf('; '));
  if (clause > max * 0.55) return `${cut.slice(0, clause)}…`;
  const at = cut.lastIndexOf(' ');
  return `${(at > max * 0.6 ? cut.slice(0, at) : cut).replace(/[,;:.\-–—]$/, '')}…`;
}

function headings(html) {
  return [...String(html || '').matchAll(/<h([23])[^>]*>([\s\S]*?)<\/h\1>/gi)]
    .map((m) => htmlToText(m[2]))
    .filter((h) => h && !/^(sources|related reading|references)$/i.test(h));
}

// The most concrete figure in the lede: a bolded clause first (that is where the
// writer put the number that matters), then a bare money/percent/token figure.
function keyFigure(html) {
  const strong = [...ledeHtml(html).matchAll(/<strong[^>]*>([\s\S]*?)<\/strong>/gi)]
    .map((m) => htmlToText(m[1]))
    .filter((t) => t.length >= 4 && t.length <= 90);
  const withUnit = (t) => /[$€£%]|\b\d[\d.,]*\s?(?:million|billion|trillion|tokens?|x|percent)\b/i.test(t);
  // A bolded clause that carries a unit is the figure the writer cared about.
  // Keep it short: cut at " and " so the title does not become a sentence.
  let bold = strong.find(withUnit);
  if (bold) {
    if (bold.length > 45 && / and /i.test(bold)) bold = bold.split(/ and /i)[0];
    return bold.replace(/[.,;:]$/, '');
  }
  const text = ledeText(html);
  // "from $1.94 to $1.13" reads better in a title than either number alone.
  const range = text.match(/from\s+([$€£][\d.,]+)\s+to\s+([$€£][\d.,]+)/i);
  if (range) return `${range[1]} to ${range[2]}`;
  const bare = strong.find((t) => /[$%]|\d/.test(t));
  if (bare && bare.length > 14) return bare;
  const m = text.match(/(\$[\d.,]+(?:\s?(?:million|billion|trillion))?|\b\d[\d.,]*\s?(?:%|million|billion|tokens?|x)\b)/i);
  return m ? m[0] : (bare || '');
}

function subjectOf(title) {
  const t = String(title || '').trim();
  const head = t.split(/:\s/)[0];
  if (head && head.length >= 12 && head.length < t.length) return head;
  return t;
}

function stripBlogName(title, blogName) {
  if (!blogName) return title;
  const escaped = String(blogName).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return String(title || '').replace(new RegExp(`\\s*[|\\-–—]\\s*${escaped}\\s*$`, 'i'), '').trim();
}

function buildTitles({ title, html, focusKeyword, blogName }) {
  const clean = stripBlogName(title, blogName);
  const figure = keyFigure(html);
  const subject = subjectOf(clean);
  const hs = headings(html);

  // 1. Signal: who + what + the number. The shape HN and Reddit titles take.
  const signalBase = figure && !clean.includes(figure) ? `${subject}: ${figure}` : clean;
  const signal = trimTo(signalBase, LIMITS.signal);

  // 2. Hook: the question the post answers, taken from its own headings.
  const question = hs.find((h) => /\?$/.test(h)) || hs.find((h) => /^(why|what|how|when|who|does|is|are|can|should)\b/i.test(h));
  const hook = trimTo(question || `What ${subject} means`, LIMITS.hook);

  // 3. Search: keyword first, under 60 characters, no colon-soup.
  const kw = String(focusKeyword || '').trim();
  // Search titles are read in a results list: lead with the subject and stop.
  // The keyword goes in front only when it is not already there and still fits.
  let searchBase = subject;
  const kwTitle = kw ? `${kw.charAt(0).toUpperCase()}${kw.slice(1)}` : '';
  if (kwTitle && !subject.toLowerCase().includes(kw.toLowerCase()) && `${kwTitle}: ${subject}`.length <= LIMITS.search) {
    searchBase = `${kwTitle}: ${subject}`;
  }
  const search = trimTo(searchBase, LIMITS.search);

  const out = [
    {
      style: 'signal',
      text: signal,
      chars: signal.length,
      limit: LIMITS.signal,
      fits: signal.length <= LIMITS.signal,
      note: 'Specific who + what + figure, no site name. Use on Reddit and Hacker News, where titles must not be editorialised.',
      derivedFrom: signalBase === clean ? 'post title' : 'post title + first bolded figure',
    },
    {
      style: 'hook',
      text: hook,
      chars: hook.length,
      limit: LIMITS.hook,
      fits: hook.length <= LIMITS.hook,
      note: question && /\?$/.test(question)
        ? 'The question the post answers, in the post\'s own words. Use as the first line on X or LinkedIn.'
        : 'A hook taken from the post\'s own section heading. Use as the first line on X or LinkedIn.',
      derivedFrom: question ? 'post heading' : 'built from the post subject',
    },
    {
      style: 'search',
      text: search,
      chars: search.length,
      limit: LIMITS.search,
      fits: search.length <= LIMITS.search,
      note: 'Keyword first, under 60 characters, for search results and Discover cards.',
      derivedFrom: kw ? 'focus keyword + post title' : 'post title',
    },
  ];
  return out;
}

// Two sentences: what happened, then why it matters. Both are lifted from the
// post; nothing is paraphrased into a claim the post does not make.
function buildSummary({ html, metaDescription }) {
  const paras = paragraphs(html);
  const ledeParas = paragraphs(ledeHtml(html));
  const pool = ledeParas.length ? ledeParas : paras;
  const ledeSentences = pool.flatMap((p) => splitSentences(p).map(collapseRepeat)).filter((x) => x.length > 20);
  const all = paras.flatMap((p) => splitSentences(p).map(collapseRepeat)).filter((x) => x.length > 20);
  const metaSentences = splitSentences(metaDescription || '');

  let first = ledeSentences[0] || metaSentences[0] || all[0] || '';
  if (first && first.length < 40 && ledeSentences[1]) first = `${first} ${ledeSentences[1]}`;

  const whyRe = /\b(matters?|why it matters|because|means that|the point|what changes|changes for|implication|so what)\b/i;
  // A sentence that opens with a bare pronoun leans on the one before it and
  // reads badly out of context, so it is only a fallback.
  const standalone = (s) => !/^(it|this|that|they|these|those|he|she|because|so|but|and|which|while)\b/i.test(s);
  let second = all.find((s) => s !== first && whyRe.test(s) && standalone(s) && s.length >= 40 && s.length <= 240)
    || all.find((s) => s !== first && whyRe.test(s) && s.length >= 40 && s.length <= 240)
    || ledeSentences.find((s) => s !== first && standalone(s) && s.length >= 40)
    || ledeSentences.find((s) => s !== first && s.length >= 25)
    || ledeSentences[1]
    || metaSentences.find((s) => s !== first)
    || '';

  const sentences = [trimTo(first, 240), trimTo(second, 240)].filter(Boolean);
  const text = sentences.join(' ');
  return {
    text,
    sentences,
    words: text ? text.split(/\s+/).length : 0,
    source: first === ledeSentences[0] ? 'opening paragraph' : first ? 'meta description' : 'none',
    hasFigure: /[$€£%]|\b\d[\d.,]*\s?(?:million|billion|tokens?|percent|%)\b/i.test(text),
  };
}

function canonicalFor({ publishedUrl, blogUrl }) {
  const url = String(publishedUrl || '').trim();
  if (url) return { url, blogUrl: blogUrl || '', isPreview: false, note: 'Live canonical URL.' };
  return {
    url: null,
    blogUrl: blogUrl || '',
    isPreview: true,
    note: 'Not published yet, so there is no canonical link. Publish first: every route below needs the live URL.',
  };
}

function buildChecks({ canonical, titles, summary, communities }) {
  return [
    {
      ok: Boolean(canonical.url),
      label: 'Canonical link is live',
      detail: canonical.url || 'No published URL yet.',
    },
    {
      ok: titles.every((t) => t.fits),
      label: 'Every title fits its surface',
      detail: titles.map((t) => `${t.style} ${t.chars}/${t.limit}`).join(', '),
    },
    {
      ok: summary.sentences.length === 2 && summary.words <= 70,
      label: 'Summary is two sentences, under 70 words',
      detail: `${summary.sentences.length} sentence(s), ${summary.words} words.`,
    },
    {
      ok: summary.hasFigure,
      label: 'Summary carries a concrete figure',
      detail: summary.hasFigure ? 'Yes.' : 'No number in the summary. Worth adding one if the post has it.',
    },
    {
      ok: communities.length >= 2 && communities.length <= 3,
      label: 'Two or three communities fit this post',
      detail: communities.map((c) => c.name).join(', ') || 'None matched.',
    },
  ];
}

/**
 * Build the share kit for one post.
 * post: { title, html, metaDescription, focusKeyword, labels, publishedUrl, blogUrl, blogName }
 */
function buildShareKit(post = {}) {
  const {
    title = '', html = '', metaDescription = '', focusKeyword = '',
    labels = [], publishedUrl = '', blogUrl = '', blogName = '',
  } = post;
  const labelList = Array.isArray(labels) ? labels : (() => {
    try { const v = JSON.parse(labels || '[]'); return Array.isArray(v) ? v : []; } catch { return []; }
  })();

  const canonical = canonicalFor({ publishedUrl, blogUrl });
  const titles = buildTitles({ title, html, focusKeyword, blogName });
  const summary = buildSummary({ html, metaDescription });
  const topics = detectTopics({ title, html, labels: labelList, focusKeyword });
  const communities = matchCommunities({ title, html, labels: labelList, focusKeyword }, { limit: 3 });
  const checks = buildChecks({ canonical, titles, summary, communities });

  return {
    canonical,
    titles,
    summary,
    topics,
    communities,
    checks,
    rules: [
      'Nothing here posts anywhere. Every route is a manual step: open the link, paste, submit.',
      'No accounts are created and no credentials are used.',
      'Community rules change; each route carries the date its rules were read.',
    ],
    // Per-post advice is not enough on its own: eight posts aimed at one sub is
    // the behaviour every self-promotion rule here is written against.
    pacing: [
      'One link per community every few days at most. The 1-in-10 rule counts your whole activity in the sub, not this post.',
      'Lead with the strongest post. A sub that removes your first link rarely gives a second chance.',
      'Comment on other posts before you post your own link. A new account whose only activity is self-links gets filtered.',
    ],
  };
}

module.exports = {
  buildShareKit,
  buildTitles,
  buildSummary,
  canonicalFor,
  htmlToText,
  ledeText,
  keyFigure,
  splitSentences,
  trimTo,
  LIMITS,
};
