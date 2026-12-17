#!/usr/bin/env node
'use strict';
// Standards check for Setve Guides drafts.
//
//   node scripts/desk/standards-check.cjs                     # every draft in docs/desk/drafts
//   node scripts/desk/standards-check.cjs path/to/draft.md    # one draft
//   node scripts/desk/standards-check.cjs --json              # machine-readable
//
// Two halves, in the order docs/desk/standards.md runs them:
//   1. the claim gate (server/claims), exactly as the publish path runs it, on the
//      draft body plus the pasted source text from <draft>.sources.json;
//   2. the shape and image rules the gate cannot see, including the blocking image
//      rule: a real image of the piece's actual subject, credited with a link.
//
// Exit code 1 when anything blocks. A BLOCK means the piece does not run; a FLAG
// means a person has to read it before it runs.

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..', '..');
const { checkClaims } = require(path.join(ROOT, 'server', 'claims', 'check.js'));

const BLOCK = 'BLOCK';
const FLAG = 'FLAG';

const BAD_ALT = new Set(['', 'image', 'photo', 'picture', 'graphic', 'hero', 'card', 'gpu', 'graphics card']);
const LICENCE_RE = /\b(cc0|cc by|cc-by|creative commons|public domain|courtesy of|press kit|used with permission)\b/i;
const CREDIT_RE = /\b(photo(?:graph)?(?:\s+by)?|image|credit|screenshot|artwork)\b\s*(?::|by\b|courtesy\b)/i;
const FRESH_RE = /\b(checked|last checked|verified|reviewed)\b/i;
const OVERCLAIM_RE = /\b(the only|the first (?:game|pc|console|company|publisher|to)|the best|the fastest|the biggest|world'?s|proves|proof that|everyone|nobody)\b/i;
// A generalisation over a population nobody measured. Blocking unless a source's own
// text carries the same phrase (then it is a cited claim and only a flag).
const POPULATION_RE = /\b(most (?:pcs|players|games|people|users|systems|machines|rigs|cards|setups)|all players|all pcs|the whole (?:pc|player) market)\b/gi;
// A section that tells the reader to change something needs to say where the advice
// comes from: we tested it, or it is the vendor's documentation.
const INSTRUCTION_HEAD_RE = /\b(what to try|how to (?:fix|set|tune|change)|the fix|the steps|walkthrough)\b/i;
const PROVENANCE_RE = /\b(we (?:tested|ran|measured|tried|have not tested|did not test|haven't tested)|our (?:test|testing|rig|machine|hardware|setup)|not (?:been )?tested|according to|documentation|docs\b|support page|knowledge base|manual|readme|release notes|(?:vendor|manufacturer|publisher|studio)'?s? (?:guidance|documentation|page|instructions)|per (?:valve|nvidia|amd|microsoft|sony|nintendo|the documentation))\b/i;
const OURS_RE = /\b(our (?:own )?(?:screenshot|capture|photo|image)|we (?:captured|took|shot)|taken by us|captured by us|screenshot: ours)\b/i;
const OURS_HOST_RE = /(?:^|\.)(?:googleusercontent\.com|blogspot\.com|vercel-storage\.com|blob\.vercel-storage\.com)$/i;
const CROP_RE = /\b(crop|cropped|cropping)\b/i;
const CAPTION_CLAIM_RE = /\b(because|which means|is limited by|is the limit|means that|causes|proves|the reason)\b/i;

function parseFrontmatter(text) {
  const m = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?/.exec(text);
  if (!m) return { meta: {}, body: text };
  const meta = {};
  for (const line of m[1].split(/\r?\n/)) {
    const kv = /^([a-z_]+)\s*:\s*(.*)$/i.exec(line.trim());
    if (kv) meta[kv[1].toLowerCase()] = kv[2].trim();
  }
  return { meta, body: text.slice(m[0].length) };
}

// Small markdown -> html: enough for the gate to see headings, paragraphs, links,
// images and lists. Deliberately dumb; the gate reads sentences, not layout.
function mdToHtml(md) {
  const lines = md.replace(/\r/g, '').split('\n');
  const out = [];
  let para = [];
  const inline = (s) => s
    .replace(/!\[([^\]]*)\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g, (_, alt, src) => `<img src="${src}" alt="${alt.replace(/"/g, '&quot;')}">`)
    .replace(/\[([^\]]+)\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g, '<a href="$2">$1</a>')
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/(^|\W)\*([^*]+)\*/g, '$1<em>$2</em>');
  const flush = () => {
    if (para.length) { out.push(`<p>${inline(para.join(' '))}</p>`); para = []; }
  };
  for (const raw of lines) {
    const line = raw.trimEnd();
    const h = /^(#{1,4})\s+(.*)$/.exec(line);
    if (h) { flush(); out.push(`<h${h[1].length}>${inline(h[2])}</h${h[1].length}>`); continue; }
    if (/^\s*$/.test(line)) { flush(); continue; }
    const li = /^\s*(?:[-*]|\d+[.)])\s+(.*)$/.exec(line);
    if (li) {
      // A numbered list stays numbered: claim-2 reads an ordered list as an instruction,
      // and a markdown draft that loses its <ol> would slip past it.
      const ordered = /^\s*\d+[.)]\s/.test(line);
      flush();
      out.push(`<${ordered ? 'ol' : 'ul'}><li>${inline(li[1])}</li></${ordered ? 'ol' : 'ul'}>`);
      continue;
    }
    if (/^>\s?/.test(line)) { flush(); out.push(`<blockquote>${inline(line.replace(/^>\s?/, ''))}</blockquote>`); continue; }
    if (/^```/.test(line)) { flush(); out.push(''); continue; }
    para.push(line);
  }
  flush();
  return out.join('\n');
}

function textOf(html) {
  return String(html || '')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&#39;|&rsquo;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/\s+/g, ' ')
    .trim();
}

// Read one attribute out of a tag without letting a quote inside the value end it.
// The value runs to the quote that opened it, not to the first quote of either kind:
// an alt of "Oracle's funding bridge chart" is one value, not "Oracle".
function attr(tag, name) {
  const re = new RegExp(`\\b${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s"'>]+))`, 'i');
  const m = re.exec(tag);
  if (!m) return '';
  return m[1] !== undefined ? m[1] : m[2] !== undefined ? m[2] : m[3] || '';
}

// Tags can hold a `>` inside a quoted value ("alt="a > b""), so the tag ends at the
// first `>` that is not inside quotes.
function tags(html, name) {
  const out = [];
  const open = new RegExp(`<${name}\\b`, 'gi');
  let m;
  while ((m = open.exec(html))) {
    let i = m.index + m[0].length;
    let quote = null;
    while (i < html.length) {
      const ch = html[i];
      if (quote) { if (ch === quote) quote = null; }
      else if (ch === '"' || ch === "'") quote = ch;
      else if (ch === '>') break;
      i += 1;
    }
    out.push(html.slice(m.index, i + 1));
  }
  return out;
}

function imgs(html) {
  return tags(html, 'img').map((tag) => ({ tag, src: attr(tag, 'src'), alt: attr(tag, 'alt') }));
}

// A paragraph that reads as a caption: short, sits next to an image, carries a credit
// or starts with a capitalised fragment. We only need the ones carrying claims.
function captionPairs(html) {
  const out = [];
  const blocks = [...String(html).matchAll(/<(p|figcaption)\b[^>]*>([\s\S]*?)<\/\1>/gi)].map((m) => m[2]);
  for (const b of blocks) {
    if (/<img\b/i.test(b)) continue;
    const t = textOf(b);
    if (!t || t.split(/\s+/).length > 55) continue;
    if (CREDIT_RE.test(t) || LICENCE_RE.test(t)) out.push({ text: t, raw: b });
  }
  return out;
}

function captions(html) { return captionPairs(html).map((c) => c.text); }

function shortParas(html) {
  const out = [];
  for (const m of String(html).matchAll(/<(p|figcaption)\b[^>]*>([\s\S]*?)<\/\1>/gi)) {
    if (/<img\b/i.test(m[2])) continue;
    const t = textOf(m[2]);
    if (t && t.split(/\s+/).length <= 55) out.push(t);
  }
  return out;
}

function words(s) { return (String(s).match(/\S+/g) || []).length; }

// Split a body into H2 sections: heading text plus the html and text under it.
function sections(html) {
  const parts = String(html).split(/(?=<h2\b)/i);
  const out = [];
  for (const part of parts) {
    const m = /^<h2[^>]*>([\s\S]*?)<\/h2>/i.exec(part);
    out.push({ heading: m ? textOf(m[1]) : '', html: part, text: textOf(part) });
  }
  return out;
}

function findSources(draftPath, meta) {
  const candidates = [];
  if (meta.sources_file) candidates.push(path.resolve(path.dirname(draftPath), meta.sources_file));
  candidates.push(draftPath.replace(/\.(md|html?)$/i, '') + '.sources.json');
  for (const c of candidates) {
    if (fs.existsSync(c)) {
      try { const j = JSON.parse(fs.readFileSync(c, 'utf8')); if (Array.isArray(j)) return { list: j, from: c }; } catch (e) {
        return { list: [], from: c, error: `could not parse ${path.basename(c)}: ${e.message}` };
      }
    }
  }
  return { list: [], from: null };
}

function checkDraft(draftPath) {
  const raw = fs.readFileSync(draftPath, 'utf8');
  if (!/^---\r?\n/.test(raw)) return null; // not a draft: a note or a README
  const isHtml = /\.html?$/i.test(draftPath);
  const { meta, body } = parseFrontmatter(raw);
  const html = isHtml ? body : mdToHtml(body);
  const text = textOf(html);
  const findings = [];
  const add = (rule, severity, message, detail) => findings.push({ rule, severity, message, detail });

  // ---- 1. the claim gate -------------------------------------------------
  const src = findSources(draftPath, meta);
  if (src.error) add('gate-0', BLOCK, 'sources file unreadable', src.error);
  const gate = checkClaims({ title: meta.title || '', html, sources: src.list });
  if (gate.blocking) {
    add('gate-1', BLOCK, `claim gate: ${gate.blockingCount} blocking finding${gate.blockingCount === 1 ? '' : 's'}`,
      gate.violations.filter((v) => v.severity === 'block').map((v) => `${v.label} - "${v.sentence}"`).join('\n      '));
  } else if (gate.flagCount) {
    add('gate-2', FLAG, `claim gate: ${gate.flagCount} flag${gate.flagCount === 1 ? '' : 's'} (figures it could not verify)`,
      gate.violations.filter((v) => v.severity === 'flag').map((v) => `${v.label} - "${v.sentence}"`).join('\n      '));
  }
  if (gate.sourceMode !== 'text') {
    add('gate-3', BLOCK, 'no pasted source text: the gate can only compare links, not sentences',
      src.from ? `sources file has no "text" passages: ${path.basename(src.from)}` : 'add <draft>.sources.json with [{url,title,text}]');
  }

  // ---- 2. image (blocking) ----------------------------------------------
  const imageList = imgs(html);
  const content = imageList.filter((i) => i.src && !/^data:/i.test(i.src));
  if (!content.length) {
    add('img-1', BLOCK, 'no image of the subject: the piece carries no image at all',
      'sourcing rules in docs/desk/standards.md section 2');
  }
  for (const i of content) {
    const alt = i.alt.trim();
    if (BAD_ALT.has(alt.toLowerCase()) || alt.length < 12) {
      add('img-2', BLOCK, `alt text does not describe the picture: "${alt || '(missing)'}"`, i.src);
    }
  }
  const caps = captions(html);
  const nearImage = shortParas(html);
  // 7.4 (17 Dec): a caption names the rights holder and links the page. A Wikimedia or
  // Commons file also names the licence, because there the licence is the credit.
  const pairs = captionPairs(html);
  const commons = content.some((i) => {
    try { return /(?:^|\.)(?:wikimedia\.org|wikipedia\.org)$/i.test(new URL(i.src).hostname); } catch (e) { return false; }
  });
  const credited = pairs.find((c) => {
    if (OURS_RE.test(c.text) && /\b20\d\d\b/.test(c.text)) return true;
    if (!CREDIT_RE.test(c.text)) return false;
    if (!/<a\b|https?:\/\//i.test(c.raw)) return false;
    if (commons && !LICENCE_RE.test(c.text)) return false;
    return true;
  });
  if (content.length && !credited) {
    add('img-3', BLOCK, commons
      ? 'the caption of a Commons image names no licence, and there the licence is the credit'
      : 'the image caption names no rights holder with a link to the page it came from',
      pairs.length ? `caption reads: "${pairs[0].text.slice(0, 140)}"` : 'no caption paragraph found next to the image');
  }
  // The two hard limits: our own capture is ours, and no crop takes a publisher's mark out.
  for (const c of nearImage) {
    if (OURS_RE.test(c)) {
      const notOurs = content.filter((i) => {
        try { return !OURS_HOST_RE.test(new URL(i.src).hostname); } catch (e) { return true; }
      });
      if (notOurs.length) {
        add('img-8', BLOCK, 'the caption calls this our capture but the file is not ours',
          `caption: "${c.slice(0, 120)}" | file: ${notOurs[0].src.slice(0, 90)}`);
      }
    }
  }
  for (const c of nearImage) {
    if (CROP_RE.test(c) || content.some((i) => CROP_RE.test(i.alt))) {
      add('img-9', FLAG, 'a crop is mentioned: check no publisher mark or watermark was cut out', `"${c.slice(0, 120)}"`);
    }
  }
  for (const c of caps) {
    if (CAPTION_CLAIM_RE.test(c)) {
      add('img-4', FLAG, 'the caption carries a claim; a claim belongs in the body where it can be cited',
        `"${c.slice(0, 160)}"`);
    }
  }
  if (meta.image_subject) {
    const subject = String(meta.image_subject).toLowerCase();
    const carried = `${content.map((i) => i.alt).join(' ')} ${caps.join(' ')}`.toLowerCase();
    const tokens = subject.split(/[^a-z0-9]+/).filter((t) => t.length > 3);
    const hit = tokens.filter((t) => carried.includes(t));
    const piece = String(meta.subject || '').toLowerCase();
    const pieceTokens = piece.split(/[^a-z0-9]+/).filter((t) => t.length > 3 && !/^(the|and|for|with|from|game|games|guide)$/.test(t));
    const overlap = pieceTokens.filter((t) => tokens.includes(t));
    if (!hit.length) {
      add('img-5', BLOCK, 'the picture does not show what image_subject says it shows',
        `image_subject: "${meta.image_subject}" | picture says: "${content.map((i) => i.alt).join(' / ')}"`);
    }
    if (pieceTokens.length && !overlap.length) {
      add('img-7', BLOCK, 'the picture is not of this piece\'s subject: image_subject and subject share no word',
        `subject: "${meta.subject}" | image_subject: "${meta.image_subject}"`);
    }
  } else {
    add('img-6', FLAG, 'no image_subject line: nobody has written down what the picture actually shows',
      'add `image_subject:` to the draft note, e.g. "the game\'s key art" or "the overlay\'s frame graph"');
  }

  // ---- 3. shape ----------------------------------------------------------
  const title = meta.title || (html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i) || [])[1] || '';
  const titleLen = words(textOf(title)) && textOf(title).length;
  if (!titleLen || titleLen < 30 || titleLen > 60) {
    add('shape-1', BLOCK, `title is ${titleLen || 0} characters, must be 30-60`, textOf(title));
  }
  const h1s = (html.match(/<h1\b/gi) || []).length;
  if (h1s) add('shape-2', BLOCK, `${h1s} H1 in the body; H2s only`, '');
  const h2s = (html.match(/<h2\b/gi) || []).length;
  if (h2s < 2) add('shape-3', BLOCK, `${h2s} H2s, at least two required`, '');
  const paras = [...html.matchAll(/<p[^>]*>([\s\S]*?)<\/p>/gi)].map((m) => textOf(m[1])).filter(Boolean);
  const lede = paras.find((p) => p.split(/\s+/).length >= 20) || paras[0] || '';
  const ledeWords = words(lede);
  if (ledeWords < 25 || ledeWords > 90) {
    add('shape-4', BLOCK, `lede is ${ledeWords} words, must be 25-90 and stand alone`, lede.slice(0, 160));
  }
  const bodyWords = words(text);
  const floor = /guide|evergreen/i.test(meta.labels || '') ? 900 : 800;
  if (bodyWords < floor) add('shape-5', BLOCK, `${bodyWords} words, the floor is ${floor}`, '');
  const freshLine = text.split(/(?<=[.!?])\s+/).find((x) => FRESH_RE.test(x) && /\b20\d\d\b/.test(x));
  if (!freshLine) {
    add('shape-6', BLOCK, 'no freshness line ("Checked 17 December 2026" plus what was checked)', '');
  }
  // A headline that asserts more than the body does. Not a judgement about words: a
  // title saying a party did something, over a body that says the thing is proposed,
  // pending, undrawn or not yet true. Two headlines in one morning did this - "FTC Makes
  // Google Pay $1 Billion" over a lede saying nothing binds Google until a judge signs,
  // and "Nvidia Funds the Build" over an undrawn facility - and both passed, because the
  // title rules measure length and the claim gate reads the body.
  //
  // Flagged, never blocked: a rule that blocks on "makes" will one day stop a correct
  // headline, and the desk will learn to write around the checker instead of reading it.
  const ASSERT_RE = /\b(makes|made|pays|paid|funds|funded|ships|shipped|launches|launched|approves|approved|signs|signed|settles|settled|admits|confirms|wins|loses|buys|sells|axes|kills|drops|ends|stops|bans)\b/i;
  const HEDGE_RE = /\b(proposed|proposal|would|awaits?|pending|undrawn|not yet|has not|have not|subject to|if approved|unless|alleged|alleges)\b/i;
  const bodyBeforeSources = html.split(/<h2[^>]*>\s*(?:Sources|References)\s*<\/h2>/i)[0];
  // A question does not assert anything: "Who Pays for a $90 Billion Build?" is asking,
  // not claiming, and flagging it would teach the desk to avoid question titles.
  const titleAsks = /\?\s*$/.test(textOf(title));
  const assertWord = titleAsks ? null : (textOf(title).match(ASSERT_RE) || [])[0];
  const hedgeWord = (bodyBeforeSources.match(HEDGE_RE) || [])[0];
  if (assertWord && hedgeWord) {
    add('head-2', FLAG,
      `the title says "${assertWord}" while the body says "${hedgeWord}": does the body agree this already happened?`,
      `title: "${textOf(title)}"`);
  }

  const h2Texts = [...html.matchAll(/<h2[^>]*>([\s\S]*?)<\/h2>/gi)].map((m) => textOf(m[1]));
  const sourcesH2 = h2Texts.some((t) => /^(sources|references)$/i.test(t))
    || paras.some((t) => /^(sources|references)\s*:/i.test(t));
  if (!sourcesH2) {
    add('shape-7', BLOCK, 'no Sources block at the end (an H2 named Sources, or a "Sources:" paragraph)', '');
  }
  // The lane link has to be on the same blog as the piece: the lane exists to put a post
  // beside the one carrying its mechanism, and the mechanism lives on that blog. A link to
  // the other blog is an ordinary link and never blocks, it just does not count here.
  // The draft says which blog it is for, in its header, with `blog:` (or a full URL in
  // `internal_link`). The lane label is only a fallback: inferring the blog from a label
  // works until a piece does not fit the label, or a third blog exists, and then it
  // silently checks the wrong blog. The explicit field wins when both are present.
  const blogHost = (() => {
    const explicit = /([a-z0-9-]+\.blogspot\.com)/i.exec(String(meta.blog || ''));
    if (explicit) return explicit[1].toLowerCase();
    const fromNote = /https?:\/\/([a-z0-9-]+\.blogspot\.com)\//i.exec(String(meta.internal_link || ''));
    if (fromNote) return fromNote[1].toLowerCase();
    const labels = String(meta.labels || '');
    if (/gaming/i.test(labels)) return 'setveguides.blogspot.com';
    if (/\bAI\b/.test(labels)) return 'blogsmithai.blogspot.com';
    return null;
  })();
  const postLinks = [...html.matchAll(/https?:\/\/([a-z0-9-]+\.blogspot\.com)\/20\d\d\/\d\d\//gi)]
    .map((m) => m[1].toLowerCase());
  const sameBlog = blogHost ? postLinks.includes(blogHost) : postLinks.length > 0;
  if (!sameBlog) {
    const elsewhere = [...new Set(postLinks)].filter((h) => h !== blogHost);
    add('shape-8', BLOCK,
      elsewhere.length
        ? `the only lane link is on another blog (${elsewhere.join(', ')}); the lane link has to be a post on ${blogHost || 'the same blog'}`
        : `no in-body lane link to another post on ${blogHost || 'the blog'}`,
      'a cross-blog link is fine as an ordinary link; it is not the lane link');
  }
  if (src.list.length && !src.list.every((s) => s.url)) {
    add('shape-9', FLAG, 'a source entry has no url', '');
  }

  // ---- 4. things a person catches that no rule can ----------------------
  for (const c of caps) {
    if (/\b(is|are)\b.{0,40}\b(graphics card|a card|photo of)\b/i.test(c) && /^a |^an |^the /i.test(c)) {
      add('read-1', FLAG, 'the caption describes what the picture is, not what it has to do with the story',
        `"${c.slice(0, 140)}"`);
    }
  }
  const overclaims = [];
  for (const m of text.matchAll(new RegExp(OVERCLAIM_RE.source, 'gi'))) overclaims.push(m[0]);
  if (overclaims.length) {
    add('read-2', FLAG, `absolute wording that needs a source or a scope: ${[...new Set(overclaims.map((s) => s.toLowerCase()))].join(', ')}`, '');
  }

  // Generalisation over a population (blocking). "most PCs" from two test machines is
  // the same fault as a computed figure: a number nobody printed.
  const sourceText = src.list.map((x) => String(x.text || '')).join(' ').toLowerCase();
  const popHits = new Map();
  for (const m of text.matchAll(POPULATION_RE)) {
    const phrase = m[0].toLowerCase();
    const sentence = (text.slice(0, m.index).split(/(?<=[.!?])\s+/).pop() || '') + text.slice(m.index).split(/(?<=[.!?])\s+/)[0];
    const cited = sourceText.includes(phrase);
    if (!cited) popHits.set(phrase, (sentence || phrase).slice(-220));
    else if (!popHits.has(phrase)) popHits.set(phrase, null);
  }
  for (const [phrase, sentence] of popHits) {
    if (sentence === null) {
      add('claim-1', FLAG, `"${phrase}" is in a source's own words; keep the source's scope in the sentence`, '');
    } else {
      add('claim-1', BLOCK, `"${phrase}" is a generalisation over a population no source measured`, `sentence: "${sentence}"`);
    }
  }

  // Instruction without provenance (blocking): a section that tells the reader to change
  // their setup must say whether we tried it or it comes from documentation.
  const secs = sections(html);
  for (const sec of secs) {
    const ordered = /<ol\b/i.test(sec.html);
    if (!ordered && !INSTRUCTION_HEAD_RE.test(sec.heading)) continue;
    if (PROVENANCE_RE.test(sec.text)) continue;
    add('claim-2', BLOCK, `the section "${sec.heading || '(top)'}" instructs the reader without saying whether we tried it`,
      'add one line: tested, with the hardware named, or "not tested here; this follows <vendor> documentation"');
  }
  const tests = /\b(we tested|we ran|we measured|in our testing|our test rig|on our machine)\b/i.test(text);
  const rig = /\b(rtx|radeon|ryzen|core i\d|gtx|arc a\d|snapdragon|steam deck|switch 2|playstation 5|series x)\b/i.test(text);
  if (tests && !rig) {
    add('read-3', BLOCK, 'the piece says it tested something but never names the hardware', '');
  }
  const quoteMarks = (text.match(/[""]/g) || []).length;
  if (quoteMarks && /"|"/.test(text) === false) { /* no-op: straight quotes are fine */ }
  // Voice: a publication says we, not I. A quoted speaker keeps theirs, so this is a flag.
  const firstPerson = (text.match(/\bI\b/g) || []).length;
  if (firstPerson) {
    add('voice-1', FLAG, `${firstPerson} first-person singular in the body: a publication says we and our, not I (a quoted speaker keeps theirs)`, '');
  }

  // Quoted source text set as the link text reads as a link dump; a quotation inside a
  // sentence is normal prose and must not be counted.
  const quotedLinks = (html.match(/<a\b[^>]*>\s*(?:&quot;|["\u201c])/gi) || []).length;
  if (quotedLinks) {
    add('read-5', FLAG, `${quotedLinks} quoted span(s) set as link text: set the quote as a quote and link the source in the sentence`, '');
  }
  const seen = new Set();
  const deduped = findings.filter((f) => {
    const key = `${f.rule}|${f.message}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  return { draftPath, meta, findings: deduped, gate, words: bodyWords, images: content.length };
}

function main() {
  const args = process.argv.slice(2);
  const json = args.includes('--json');
  const paths = args.filter((a) => !a.startsWith('--'));
  let files = paths;
  if (!files.length) {
    const dir = path.join(ROOT, 'docs', 'desk', 'drafts');
    files = fs.existsSync(dir)
      ? fs.readdirSync(dir).filter((f) => /\.(md|html?)$/i.test(f) && !/^readme\.md$/i.test(f)).map((f) => path.join(dir, f)).sort()
      : [];
  }
  if (!files.length) {
    console.log('No drafts in docs/desk/drafts. Nothing to check.');
    return 0;
  }
  const results = [];
  let blocking = 0;
  for (const f of files) {
    const r = checkDraft(f);
    if (!r) continue;
    results.push(r);
    const blocks = r.findings.filter((x) => x.severity === BLOCK);
    const flags = r.findings.filter((x) => x.severity === FLAG);
    blocking += blocks.length ? 1 : 0;
    if (!json) {
      console.log(`\n=== ${path.relative(ROOT, f)}`);
      console.log(`    ${r.words} words, ${r.images} image(s), gate: ${r.gate.blocking ? 'BLOCKED' : r.gate.flagCount ? 'flags' : 'clear'} (${r.gate.sourceMode} sources)`);
      for (const x of [...blocks, ...flags]) {
        console.log(`    ${x.severity === BLOCK ? 'BLOCK' : 'flag '} [${x.rule}] ${x.message}`);
        if (x.detail) console.log(`          ${x.detail.replace(/\n/g, '\n          ')}`);
      }
      if (!blocks.length && !flags.length) console.log('    passes everything this check can see. Still read it.');
    }
  }
  if (json) console.log(JSON.stringify(results, null, 2));
  else console.log(`\n${files.length} draft(s), ${blocking} blocked.`);
  return blocking ? 1 : 0;
}

if (require.main === module) process.exit(main());

module.exports = { checkDraft, mdToHtml };
