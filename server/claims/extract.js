'use strict';
// Claim extraction for the pre-publish claim check (server/claims/check.js).
//
// Turns post HTML into sentences that remember how they are cited: a link inside a
// sentence resolves back to its href, bracket markers like [1] are kept, and
// "according to X" attribution is captured. Nothing is interpreted here - only the
// structure the checker needs: which sentence says what, and what it points at.
//
// Pure functions, no I/O, no network.

const { words } = require('../seo/analyzer-helpers');

const SENTINEL = '\u0001';
const CITE_RE = new RegExp(`${SENTINEL}C(\\d+)${SENTINEL}`, 'g');

// A block that is just a "Sources" heading (with or without a colon, and possibly
// carrying its own links on the same line).
const SOURCES_HEADING_RE = /^(sources?|references?|further reading|works cited|sources cited)\b\s*:?\s*$/i;
// The same thing written as a paragraph that carries its own citations: "Sources:
// <link> and <link>." That form is a sources block too, and the scan has to stop there
// or it reads on into whatever the platform appends after the post - the related-reading
// block, whose link titles carry numbers that are not claims in the article.
const SOURCES_LEAD_RE = /^(sources?|references?|works cited|sources cited)\s*:/i;

function isSourcesBlock(line, citations, anchors) {
  const plain = stripSentinels(line);
  if (SOURCES_HEADING_RE.test(plain)) return true;
  if (!SOURCES_LEAD_RE.test(plain) || !citations.length) return false;
  // A sources paragraph is the lead-in plus link texts plus joining words. Strip the
  // citation markers and the link texts themselves; what is left of a real one is a
  // handful of characters, while a body paragraph that starts with the word keeps its
  // prose and stays in the scan.
  let rest = String(line);
  for (const m of rest.matchAll(CITE_RE)) {
    const a = anchors[Number(m[1])];
    if (a && a.text) rest = rest.split(a.text).join(' ');
    rest = rest.split(m[0]).join(' ');
  }
  rest = rest.replace(/\s+/g, ' ').trim();
  return rest.length <= 40;
}

// Words that carry no claim signal on their own. Kept short on purpose: the terms
// are compared between a claim and a source sentence, not scored for importance.
const STOPWORDS = new Set((
  'a,an,the,and,or,but,if,then,else,for,to,of,in,on,at,by,with,from,as,is,are,was,were,be,been,being,' +
  'it,its,this,that,these,those,you,your,i,we,they,he,she,how,what,why,when,where,which,who,can,will,' +
  'would,do,does,did,not,no,so,my,our,their,his,her,me,him,us,them,about,into,over,after,before,between,' +
  'through,during,without,within,along,among,per,via,vs,than,also,just,very,more,most,less,least,only,' +
  'other,some,any,all,each,every,first,then,now,new,said,says,say,there,here,has,have,had,may,might,' +
  'must,should,could,get,got,gets,make,makes,made,use,uses,used,using,like,out,off,down,still,even,well,' +
  'back,way,much,many,such,both,own,while,since,though,however,according,report,reports,reported'
).split(','));

function decodeEntities(s) {
  return String(s)
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;/g, "'")
    .replace(/&#x27;/gi, "'");
}

function stripSentinels(s) {
  return String(s).replace(CITE_RE, ' ').replace(/[ \t]+/g, ' ').trim();
}

// Sentence splitting that survives the things prose actually contains: decimals
// ("$1.94"), version numbers and abbreviations. The shared lint splitter breaks on
// decimals, which would turn "$1.94 to $1.13" into a fragment and hide both figures.
const ABBREVIATIONS = /\b(?:Mr|Mrs|Ms|Dr|Prof|St|vs|etc|e\.g|i\.e|approx|No|Inc|Ltd|Co|Corp|Jr|Sr|U\.S|U\.K|a\.m|p\.m)\./gi;
const DOT = '\u0002';

function splitSentencesSafe(text) {
  const guarded = String(text || '')
    .replace(ABBREVIATIONS, (m) => m.replace(/\./g, DOT))
    .replace(/(\d)\.(\d)/g, `$1${DOT}$2`);
  return guarded
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.replace(new RegExp(DOT, 'g'), '.').trim())
    .filter(Boolean);
}

// Content words: lowercase tokens longer than two characters, minus the stopwords.
// Bare digits are dropped - "42" in two sentences is not shared meaning.
function contentTerms(text) {
  const out = new Set();
  // "42%" and "42 percent" are the same term, so a source that writes one form
  // still matches a claim that writes the other.
  for (const w of words(String(text || '').replace(/%/g, ' percent '))) {
    if (w.length > 2 && !STOPWORDS.has(w) && !/^\d+$/.test(w)) out.add(w);
  }
  return out;
}

// ---------------------------------------------------------------------------
// Numbers
// ---------------------------------------------------------------------------

// Units that make a number a claim about the world rather than a list count.
// "10 tips" is not a claim; "300 words" and "3 days" are.
const COUNT_UNITS = 'words|characters|pages|posts|articles|days|weeks|months|years|hours|minutes|seconds|' +
  'milliseconds|ms|gb|mb|kb|tb|users|visitors|readers|downloads|installs|searches|queries|clicks|' +
  'impressions|requests|tokens|people|subscribers|followers|views|citations|results|items|reviews|' +
  'customers|accounts|servers|cores|regions|models|agents|threads|messages|prompts|repos|repositories|' +
  'commits|bugs|incidents|dollars|rupees|euros|pounds|usd|inr|eur|gbp';

const SCALE = {
  k: 1e3, thousand: 1e3, m: 1e6, mn: 1e6, million: 1e6,
  b: 1e9, bn: 1e9, billion: 1e9, lakh: 1e5, crore: 1e7,
};

// Order matters: the first pattern to claim a span wins, so currency and percent
// are read before the bare-number and unit patterns.
const NUMBER_PATTERNS = [
  { unit: 'currency', re: /(?:us\$|a\$|[$₹€£])\s?(\d[\d,]*(?:\.\d+)?)(?:\s?(k|m|mn|b|bn|million|billion|thousand|lakh|crore))?/gi },
  { unit: 'percent', re: /(\d[\d,]*(?:\.\d+)?)\s?(?:%|percent\b|per\s+cent\b|pct\b)/gi },
  { unit: 'multiplier', re: /(\d[\d,]*(?:\.\d+)?)\s?(?:x\b|times\b|fold\b)/gi },
  { unit: 'count', re: new RegExp(`(\\d[\\d,]*(?:\\.\\d+)?)\\s?(${COUNT_UNITS})\\b`, 'gi') },
  { unit: 'count', re: /(\d{1,3}(?:,\d{3})+(?:\.\d+)?)/g },
];

function toNumber(digits, scaleWord) {
  const base = Number(String(digits || '').replace(/,/g, ''));
  if (!Number.isFinite(base)) return null;
  const scale = scaleWord ? SCALE[String(scaleWord).toLowerCase()] || 1 : 1;
  return base * scale;
}

/**
 * extractNumbers(text) -> [{ raw, value, unit, unitWord, start, end }]
 * unit: 'currency' | 'percent' | 'multiplier' | 'count'
 */
function extractNumbers(text) {
  const src = String(text || '');
  const found = [];
  for (const { unit, re } of NUMBER_PATTERNS) {
    re.lastIndex = 0;
    let m;
    while ((m = re.exec(src)) !== null) {
      const start = m.index;
      const end = start + m[0].length;
      if (found.some((f) => start < f.end && end > f.start)) continue;
      const value = toNumber(m[1], m[2]);
      if (value === null) continue;
      found.push({
        raw: m[0].trim(),
        value,
        unit,
        unitWord: unit === 'count' ? String(m[2] || 'count').toLowerCase() : unit,
        start,
        end,
      });
    }
  }
  return found.sort((a, b) => a.start - b.start);
}

// ---------------------------------------------------------------------------
// HTML -> cited sentences
// ---------------------------------------------------------------------------

const BLOCK_TAGS = /<\/?(?:p|div|li|ul|ol|h[1-6]|blockquote|figure|figcaption|table|thead|tbody|tr|td|th|section|article|header|footer|pre)\b[^>]*>/gi;

function htmlToText(html) {
  let out = String(html || '');
  const anchors = [];
  out = out.replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<style[\s\S]*?<\/style>/gi, ' ');
  // Each anchor becomes its visible text plus a sentinel that points back at the
  // href, so a sentence can be matched to the source it cites.
  out = out.replace(/<a\b([^>]*)>([\s\S]*?)<\/a>/gi, (match, attrs, inner) => {
    const href = (attrs.match(/href\s*=\s*["']([^"']*)["']/i) || [])[1] || '';
    const text = decodeEntities(String(inner).replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
    anchors.push({ href, text });
    return `${text} ${SENTINEL}C${anchors.length - 1}${SENTINEL}`;
  });
  out = out.replace(BLOCK_TAGS, '\n').replace(/<br\s*\/?>/gi, '\n');
  out = out.replace(/<[^>]+>/g, ' ');
  return { text: decodeEntities(out), anchors };
}

/**
 * parsePost(html) -> { sentences, blocks, blockCitations, declaredSources, sourcesBlock, text }
 * sentence: { block, text, plain, citations: [{href,text}], refs: [n], attribution }
 *   text  - the sentence as written (citation sentinels removed)
 *   plain - same, with [1] markers and trailing attribution trimmed
 */
function parsePost(html) {
  // The related-reading block is scaffolding the publisher appends, not the author's
  // words: its link titles are other posts' headlines, and a headline can carry a number
  // ("What LangChain's 42% Cut Shows") that is not a claim in this article. Cut it before
  // anything is read, so the gate can never quote it as one.
  const RELATED_MARKER = '<!-- blogsmith:related -->';
  const raw = String(html || '');
  const cut = raw.indexOf(RELATED_MARKER);
  const { text, anchors } = htmlToText(cut >= 0 ? raw.slice(0, cut) : raw);
  const blocks = [];
  const blockCitations = [];
  const sentences = [];
  let headingBlock = -1;

  for (const line of String(text).split('\n')) {
    const clean = line.replace(/[ \t\u00a0]+/g, ' ').trim();
    if (!clean) continue;
    const blockIndex = blocks.length;
    blocks.push(clean);
    const hrefs = [];
    for (const m of clean.matchAll(CITE_RE)) {
      const a = anchors[Number(m[1])];
      if (a && a.href) hrefs.push(a.href);
    }
    blockCitations.push(hrefs);
    if (headingBlock < 0 && isSourcesBlock(clean, hrefs, anchors)) headingBlock = blockIndex;

    for (const raw of splitSentencesSafe(clean)) {
      const citations = [];
      let plain = raw.replace(CITE_RE, (m, n) => {
        const a = anchors[Number(n)];
        if (a && a.href) citations.push({ href: a.href, text: a.text || '' });
        return ' ';
      });
      const refs = [];
      plain = plain.replace(/\[(\d{1,2})\]/g, (m, n) => { refs.push(Number(n)); return ' '; });
      const attribution = (plain.match(/\baccording to ([A-Z][\w.'-]*(?:\s+[A-Z][\w.'-]*){0,3})/) || [])[1] || '';
      plain = plain.replace(/\s+/g, ' ').trim();
      if (!plain) continue;
      sentences.push({ block: blockIndex, text: stripSentinels(raw), plain, citations, refs, attribution });
    }
  }

  // A "Sources" list at the end declares citations but carries no source text, so
  // those links can be checked for presence but not for what they actually say.
  const declaredSources = [];
  if (headingBlock >= 0) {
    for (let i = headingBlock; i < blocks.length; i++) {
      for (const m of blocks[i].matchAll(CITE_RE)) {
        const a = anchors[Number(m[1])];
        if (a && a.href && !declaredSources.some((d) => d.url === a.href)) {
          declaredSources.push({ url: a.href, title: a.text || '' });
        }
      }
    }
  }

  return { sentences, blocks, blockCitations, declaredSources, sourcesBlock: headingBlock, text: stripSentinels(text) };
}

module.exports = { parsePost, contentTerms, extractNumbers, splitSentencesSafe, stripSentinels, STOPWORDS, COUNT_UNITS };
