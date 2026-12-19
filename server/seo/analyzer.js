'use strict';
// Real-time on-page SEO checklist engine (pure functions, no I/O).
// Drives the live sidebar in the editor. Each check returns pass | warn | fail.

const { stripHtml, words } = require('./analyzer-helpers');
const { planTitle, buildDescription, serpPreview, textPx, TITLE_BUDGET_PX } = require('./serp');

function escapeRegExp(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function keywordTokens(keyword) {
  return words(keyword).filter((w) => !STOPWORDS.has(w));
}

const STOPWORDS = new Set(('a,an,the,and,or,but,if,then,else,for,to,of,in,on,at,by,with,from,as,is,are,was,were,be,been,it,its,this,that,these,those,you,your,i,we,they,he,she,how,what,why,when,where,which,who,can,will,do,does,did,not,no,so,my,our,their,his,her,me,him,us,them,about,into,over,after,before,between,through,during,without,within,along,among,per,via,vs').split(','));

// Blogger's own Search description control caps the field at 150 characters and refuses
// anything longer outright, so a description that passes a wider rule cannot be typed in.
// Measured by the desk on 19 December; main set the cap after a 153-character description
// passed this analyzer and then had nowhere to go.
const META_MAX = 150;

// A word typed twice in a row is a copy defect a reader sees. "exported AI AI GPUs" went
// live in a search description on 18 December because nothing checked for it. English has a
// few legitimate doublings ("had had", "that that"), so those two are allowed through.
const LEGIT_DOUBLES = new Set(['had', 'that']);
function repeatedWord(text) {
  const toks = String(text || '').split(/\s+/).filter(Boolean);
  const bare = (t) => t.replace(/^[^A-Za-z0-9]+|[^A-Za-z0-9]+$/g, '').toLowerCase();
  for (let i = 1; i < toks.length; i += 1) {
    const a = bare(toks[i - 1]);
    const b = bare(toks[i]);
    if (!a || a !== b || LEGIT_DOUBLES.has(a)) continue;
    return { word: a, at: `${toks[i - 1]} ${toks[i]}` };
  }
  return null;
}

function countKeywordOccurrences(text, keyword) {
  const kw = String(keyword || '').trim().toLowerCase();
  if (!kw) return 0;
  const hay = ` ${String(text || '').toLowerCase()} `;
  // Escape the keyword first, then turn its whitespace into \s+. The other order
  // escapes the backslash that the whitespace replacement just inserted, so the
  // pattern looks for a literal "\s+" and a multi-word keyword can never match: every
  // post with a two-word focus keyword was scored with a false zero.
  const needle = escapeRegExp(kw).replace(/\s+/g, '\\s+');
  const re = new RegExp(`(^|[^a-z0-9])${needle}([^a-z0-9]|$)`, 'g');
  const m = hay.match(re);
  return m ? m.length : 0;
}

function extractTags(html, tag) {
  const out = [];
  const re = new RegExp(`<${tag}[^>]*>([\\s\\S]*?)<\\/${tag}>`, 'gi');
  let m;
  while ((m = re.exec(html)) !== null) out.push(stripHtml(m[1]));
  return out;
}

function extractImages(html) {
  const imgs = [];
  const re = /<img\b[^>]*>/gi;
  let m;
  while ((m = re.exec(html)) !== null) {
    const tag = m[0];
    const attr = (name) => {
      const a = tag.match(new RegExp(`${name}\\s*=\\s*"([^"]*)"`, 'i')) || tag.match(new RegExp(`${name}\\s*=\\s*'([^']*)'`, 'i'));
      return a ? a[1] : null;
    };
    imgs.push({ src: attr('src') || '', alt: attr('alt'), hasLazy: /loading\s*=\s*["']lazy["']/i.test(tag), hasSrcset: /\bsrcset\s*=/i.test(tag) });
  }
  return imgs;
}

function extractLinks(html, siteHost) {
  const links = { internal: 0, external: 0, anchors: [] };
  const re = /<a\b[^>]*href\s*=\s*["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi;
  let m;
  while ((m = re.exec(html)) !== null) {
    const href = m[1];
    const anchor = stripHtml(m[2]);
    links.anchors.push({ href, anchor });
    if (href.startsWith('/') || (siteHost && href.includes(siteHost))) links.internal += 1;
    else if (/^https?:\/\//i.test(href)) links.external += 1;
  }
  return links;
}

// Simple Flesch Reading Ease over the stripped body text.
function flesch(text) {
  const sentences = Math.max(1, (String(text).match(/[.!?]+(\s|$)/g) || [1]).length);
  const w = words(text);
  const syllables = w.reduce((acc, word) => acc + countSyllables(word), 0);
  if (w.length === 0) return 0;
  return 206.835 - 1.015 * (w.length / sentences) - 84.6 * (syllables / w.length);
}

function countSyllables(word) {
  const w = word.toLowerCase().replace(/[^a-z]/g, '');
  if (!w) return 0;
  if (w.length <= 3) return 1;
  const groups = w.replace(/e$/, '').match(/[aeiouy]+/g);
  return Math.max(1, groups ? groups.length : 1);
}

function grade(status) {
  return status; // 'pass' | 'warn' | 'fail'
}

/**
 * analyzePost({ title, html, metaDescription, focusKeyword, siteUrl })
 * Returns { score: 0..100, checks: [{id, label, status, detail}] }
 */
function analyzePost({ title = '', html = '', metaDescription = '', focusKeyword = '', siteUrl = '' } = {}) {
  const text = stripHtml(html);
  const wordList = words(text);
  const wordCount = wordList.length;
  const kw = String(focusKeyword || '').trim();
  const kwLower = kw.toLowerCase();
  const siteHost = (siteUrl.match(/^https?:\/\/([^/]+)/i) || [])[1] || '';
  const h1s = extractTags(html, 'h1');
  const h2s = extractTags(html, 'h2');
  const h3s = extractTags(html, 'h3');
  const headingsAll = extractTags(html, 'h2').concat(extractTags(html, 'h3'), extractTags(html, 'h4'));
  const images = extractImages(html);
  const links = extractLinks(html, siteHost);
  const occurrences = countKeywordOccurrences(text, kw);
  const density = kw && wordCount ? (occurrences * (keywordTokens(kw).length || 1)) / wordCount * 100 : 0;

  const checks = [];
  const add = (id, label, status, detail) => checks.push({ id, label, status: grade(status), detail });

  // 1. Title length (Google displays ~50-60 chars, but pixels decide the cut)
  const tl = title.trim().length;
  const tpx = textPx(title.trim());
  add('title-length', 'Title length', tl === 0 ? 'fail' : tl < 30 ? 'warn' : tl <= 60 ? 'pass' : tl <= 70 ? 'warn' : 'fail',
    tl === 0 ? 'Add a title.' : `${tl} characters, ${tpx}px of a ${TITLE_BUDGET_PX}px result line (aim for 50-60 characters).`);

  // 2. What the result line actually shows. Google cuts on pixels, and on this blog
  // the cut was landing on the subject of the post rather than on its tail.
  const plan = planTitle({ title, focusKeyword: kw });
  const planStatus = !title.trim() ? 'fail' : !plan.fits ? 'fail' : plan.keywordInShown === false ? 'warn' : 'pass';
  add('title-serp', 'Title fits the result line', planStatus,
    !title.trim() ? 'Nothing to show in a result yet.'
      : !plan.fits ? `${Math.round(plan.fullPx)}px against a ${TITLE_BUDGET_PX}px line: Google drops "${plan.cut}". Suggested: "${plan.seoTitle}".`
        : plan.keywordInShown === false ? `It fits, but the focus query is not in it. Suggested: "${plan.seoTitle}".`
          : `${Math.round(plan.fullPx)}px - the whole title shows, and it carries the focus query.`);

  // 2. Focus keyword present
  add('focus-keyword', 'Focus keyword set', kw ? 'pass' : 'fail', kw ? `Targeting "${kw}".` : 'Set a focus keyword to check placement and density.');

  if (kw) {
    add('kw-title', 'Keyword in title', title.toLowerCase().includes(kwLower) ? 'pass' : 'fail',
      title.toLowerCase().includes(kwLower) ? 'Keyword appears in the title.' : 'Include the exact focus keyword in the title.');
    const firstPara = stripHtml((html.match(/<p[^>]*>[\s\S]*?<\/p>/i) || [''])[0]);
    add('kw-intro', 'Keyword in first paragraph', firstPara.toLowerCase().includes(kwLower) ? 'pass' : 'warn',
      firstPara.toLowerCase().includes(kwLower) ? 'Keyword appears in the opening paragraph.' : 'Work the keyword into the first paragraph.');
    add('kw-heading', 'Keyword in a subheading', headingsAll.some((h) => h.toLowerCase().includes(kwLower)) ? 'pass' : 'warn',
      headingsAll.some((h) => h.toLowerCase().includes(kwLower)) ? 'Keyword found in an H2/H3.' : 'Use the keyword in at least one H2 or H3.');
    add('kw-meta', 'Keyword in search description', metaDescription.toLowerCase().includes(kwLower) ? 'pass' : 'warn',
      metaDescription.toLowerCase().includes(kwLower) ? 'Keyword is in the search description.' : 'Add the keyword to the search description.');
    add('kw-density', 'Keyword density', !wordCount ? 'fail' : density < 0.3 ? 'warn' : density <= 2.5 ? 'pass' : 'warn',
      !wordCount ? 'No body text yet.' : `${density.toFixed(2)}% (${occurrences} exact-match occurrence${occurrences === 1 ? '' : 's'}; aim for 0.5-2.5%).`);
  }

  // 3. Search description length. 70 to 150: the upper bound is Blogger's own, not a
  // style choice. A longer description cannot be typed into the control that sets it, so
  // passing it here would be a number that looks fine and has nowhere to go.
  const ml = metaDescription.trim().length;
  add('meta-length', 'Search description length', ml === 0 ? 'fail' : ml < 70 ? 'warn' : ml <= META_MAX ? 'pass' : 'fail',
    ml === 0
      ? 'Add a description for the article schema. Blogger cannot write the page head, so the opening is what Google quotes.'
      : ml > META_MAX
        ? `${ml} characters, over the ${META_MAX} Blogger's Search description control accepts: it refuses the field outright. Cut it to 120-${META_MAX}.`
        : `${ml} characters (aim for 120-${META_MAX}). Blogger drops this on write - it reaches the article schema, not the page head.`);

  // 3b. A word typed twice in a row, in the title, the description or the opening.
  const dupTitle = repeatedWord(title);
  const dupMeta = repeatedWord(metaDescription);
  const dupBody = repeatedWord(text.slice(0, 4000));
  const dup = dupTitle || dupMeta || dupBody;
  add('dup-word', 'No word typed twice in a row',
    !dup ? 'pass' : (dupTitle || dupMeta) ? 'fail' : 'warn',
    !dup
      ? 'No doubled word in the title, the search description or the opening.'
      : `"${dup.at}" appears twice in a row in ${dupTitle ? 'the title' : dupMeta ? 'the search description' : 'the body'}. Delete one.`);

  // 4. The snippet itself. Blogger cannot be told the head description through the
  // API (docs/blogger-api-gotchas.md), so the visible opening is the description a
  // result will actually show - and the only one worth optimising.
  const built = buildDescription({ html, title, focusKeyword: kw });
  const declared = metaDescription.trim();
  const declaredOnPage = declared ? stripHtml(html).toLowerCase().includes(declared.slice(0, 60).toLowerCase()) : false;
  const snippetStatus = !wordCount ? 'fail' : built.chars < 120 ? 'warn' : !built.endsCleanly ? 'warn' : 'pass';
  const snippetDetail = !wordCount
    ? 'No body text to quote yet.'
    : built.chars < 120
      ? `The opening is only ${built.chars} characters - too short to fill a snippet (120-158): "${built.description}"`
      : !built.endsCleanly
        ? `The snippet cuts mid-sentence at ${built.chars} characters. Lead with a complete 120-158 character answer; the opening sentence currently runs past it.`
        : `${built.chars} characters, a complete answer: "${built.description}"`;
  add('snippet-lede', 'Snippet: the opening 120-158 characters', snippetStatus,
    declared && !declaredOnPage
      ? `${snippetDetail} The stored description is not in the post, so no result can show it.`
      : snippetDetail);

  // 5. Word count
  add('word-count', 'Content length', wordCount >= 800 ? 'pass' : wordCount >= 300 ? 'warn' : 'fail',
    `${wordCount} words (thin posts under 300 rarely rank; 800+ is competitive).`);

  // 5. Heading structure
  add('h1-count', 'Single H1 only', h1s.length === 0 ? 'pass' : 'warn',
    h1s.length === 0 ? 'No H1 in body - Blogger renders the post title as the H1.' : `${h1s.length} H1 tag(s) in the body; the title is already the H1, use H2/H3 instead.`);
  add('h2-usage', 'H2 subheadings', h2s.length >= 2 ? 'pass' : h2s.length === 1 ? 'warn' : 'fail',
    h2s.length ? `${h2s.length} H2 heading(s) break the post into scannable sections.` : 'Add H2 subheadings - both readers and crawlers rely on them.');

  // 6. Images
  if (images.length === 0) {
    add('images', 'Images', 'warn', 'No images yet - posts with at least one image earn more clicks.');
  } else {
    const missingAlt = images.filter((i) => !i.alt || !i.alt.trim());
    add('img-alt', 'Image alt text', missingAlt.length === 0 ? 'pass' : 'fail',
      missingAlt.length === 0 ? `All ${images.length} image(s) have alt text.` : `${missingAlt.length}/${images.length} image(s) missing alt text.`);
    add('img-responsive', 'Responsive, lazy-loaded images', images.every((i) => i.hasLazy && i.hasSrcset) ? 'pass' : 'warn',
      images.every((i) => i.hasLazy && i.hasSrcset) ? 'All images use srcset + lazy loading.' : 'Some images lack srcset/lazy - re-insert them through the uploader.');
  }

  // 7. Links
  add('internal-links', 'Internal links', links.internal >= 1 ? 'pass' : 'warn',
    links.internal >= 1 ? `${links.internal} internal link(s) keep crawlers moving through the blog.` : 'Link to at least one older post - orphaned posts rank poorly.');
  add('external-links', 'External links', links.external >= 1 ? 'pass' : 'warn',
    links.external >= 1 ? `${links.external} external link(s) to supporting sources.` : 'Link out to at least one authoritative source.');

  // --- AI search (GEO) checks: will AI answers pick this post up? -------------
  // (FAQ/HowTo rich-result schema deliberately NOT generated: Google retired those
  // rich results for most sites in 2023-2024; answer-first structure is what remains.)
  const firstParaText = stripHtml((html.match(/<p[^>]*>[\s\S]*?<\/p>/i) || [''])[0]);
  const firstParaWords = words(firstParaText).length;
  const titleTerms = keywordTokens(title);
  const firstParaLower = firstParaText.toLowerCase();
  const answerFirst = firstParaWords >= 25 && firstParaWords <= 90
    && (titleTerms.length === 0 || titleTerms.some((t) => firstParaLower.includes(t)));
  add('geo-answer-first', 'AI search: direct answer up top', !wordCount ? 'fail' : answerFirst ? 'pass' : 'warn',
    !wordCount ? 'No body text yet.'
      : answerFirst ? 'The opening paragraph is a self-contained 25-90 word answer AI engines can quote.'
      : `Open with a self-contained ${firstParaWords < 25 ? 'longer' : 'shorter'} answer (${firstParaWords} words now; aim for 25-90, mentioning the topic) - AI answers quote the first clear answer they find.`);

  const QUESTION_STARTS = ['how', 'what', 'why', 'when', 'where', 'which', 'who', 'can', 'is', 'are', 'does', 'should'];
  const questionHeadings = headingsAll.filter((h) => {
    const hw = words(h);
    return h.trim().endsWith('?') || (hw.length && QUESTION_STARTS.includes(hw[0]));
  });
  add('geo-question-headings', 'AI search: question-style headings', questionHeadings.length >= 1 ? 'pass' : 'warn',
    questionHeadings.length >= 1
      ? `${questionHeadings.length} heading(s) phrased the way people ask AI engines.`
      : 'Phrase at least one H2/H3 as a real question (e.g. "How do I ...?") - AI engines match questions to answers.');

  const year = new Date().getFullYear();
  const textLower = text.toLowerCase();
  const hasFreshness = textLower.includes(String(year)) || textLower.includes(String(year - 1))
    || /\b(updated|latest|new edition|revised)\b/i.test(text);
  add('geo-freshness', 'AI search: freshness signal', !wordCount ? 'fail' : hasFreshness ? 'pass' : 'warn',
    !wordCount ? 'No body text yet.'
      : hasFreshness ? 'Freshness signal present (year or "updated") - AI engines and readers both favor current content.'
      : `Mention the current year (${year}) or an "updated" note - undated content loses AI citations and clicks.`);

  // --- Monetization checks: FTC disclosure + rel="sponsored" on money links -----
  // (Inline require avoids a cycle: monetize/kit uses stripHtml from this module.)
  const { findAffiliateLinks, hasDisclosure } = require('../monetize/kit');
  const affiliate = findAffiliateLinks(html);
  if (affiliate.length) {
    const untagged = affiliate.filter((a) => !a.sponsored);
    add('money-sponsored', 'Money links tagged rel="sponsored"', untagged.length === 0 ? 'pass' : 'fail',
      untagged.length === 0
        ? `All ${affiliate.length} affiliate link(s) carry rel="sponsored" - Google requires paid links tagged.`
        : `${untagged.length}/${affiliate.length} affiliate link(s) lack rel="sponsored". Untagged paid links risk a Google manual action. Select each link and use the Sponsored button.`);
    add('money-disclosure', 'FTC disclosure visible', hasDisclosure(html) ? 'pass' : 'fail',
      hasDisclosure(html)
        ? 'A disclosure appears near the top of the post.'
        : 'Affiliate links need a clear disclosure near the top of the post (FTC). Use "Insert disclosure" in the publish bar.');
  }

  // 8. Readability
  const fr = flesch(text);
  add('readability', 'Readability', !wordCount ? 'fail' : fr >= 60 ? 'pass' : fr >= 40 ? 'warn' : 'fail',
    !wordCount ? 'No body text yet.' : `Flesch score ${fr.toFixed(0)} (60+ reads easily for beginners).`);

  // Score: fail=0, warn=0.5, pass=1 weighted equally.
  const weight = { pass: 1, warn: 0.5, fail: 0 };
  const score = Math.round((checks.reduce((a, c) => a + weight[c.status], 0) / checks.length) * 100);

  const serp = {
    ...serpPreview({ title, description: built.description, focusKeyword: kw }),
    descriptionSource: built.source,
    descriptionBoundary: built.boundary,
    descriptionEndsCleanly: built.endsCleanly,
    declaredDescription: declared || null,
    declaredOnPage,
  };

  return {
    score,
    checks,
    serp,
    stats: { wordCount, images: images.length, internalLinks: links.internal, externalLinks: links.external, keywordDensity: density, flesch: Math.round(fr) },
  };
}

module.exports = { analyzePost, stripHtml, countKeywordOccurrences, flesch, repeatedWord, META_MAX };
