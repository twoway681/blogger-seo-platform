'use strict';
// The publish gate.
//
// Every rule in the desk's documents was enforced by whoever remembered to read it. The user's
// objection to that was blunt and correct: a blog that needs him to check every post is not a
// publication, it is a draft with a domain name. So the rules that can be checked mechanically
// live here, in the one place nobody can skip - between the composed payload and the call that
// puts the post on the blog.
//
// Three groups, each failure named so the editor knows which rule stopped it:
//
//   image      a human-chosen image whose source is recorded, never a stock picker's photo
//   headline   the title cannot assert a completed action the body calls proposed or pending
//   structure  the reader beacon, the publication byline, no body H1, at least two H2s
//
// The BreadcrumbList is not checked here: it is written after Blogger returns the URL, so it
// belongs to the post-publish verification (server/publish/verify.js).

const { sameImage } = require('./image-identity');
// The byline rule reads the same pattern the byline writer writes, so a change to the line
// cannot leave the gate accepting a shape that is no longer produced (or refusing a new one).
const { BYLINE_RE } = require('../seo/byline');

const STOCK_HOSTS = [
  /(^|\.)(upload\.)?wikimedia\.org$/i,
  /(^|\.)unsplash\.com$/i,
  /(^|\.)pexels\.com$/i,
  /(^|\.)pixabay\.com$/i,
  /(^|\.)istockphoto\.com$/i,
  /(^|\.)shutterstock\.com$/i,
  /(^|\.)gettyimages\.com$/i,
];

const ASSERT_RE = /\b(makes|made|pays|paid|funds|funded|ships|shipped|launches|launched|approves|approved|signs|signed|settles|settled|admits|confirms|wins|loses|buys|sells|axes|kills|drops|ends|stops|bans)\b/i;
const HEDGE_RE = /\b(proposed|proposal|would|awaits?|pending|undrawn|not yet|has not|have not|subject to|if approved|unless|alleged|alleges)\b/i;

const textOf = (html) => String(html || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();

function heroImage(html) {
  const m = String(html || '').match(/<img\b[^>]*\bsrc=["']([^"']+)["']/i);
  return m ? m[1] : null;
}

function hostOf(url) {
  try { return new URL(String(url), 'https://example.invalid').hostname; } catch { return ''; }
}

function isStockHost(url) {
  const host = hostOf(url);
  return Boolean(host) && STOCK_HOSTS.some((re) => re.test(host));
}

// `imageSource` is the record a person supplies when they choose a picture: where it came from
// and who to credit. A stock photo is allowed only with a named reason, which is what turns
// "the picker had something" into "a person chose this".
// What a wordmark looks like in the data we hold: the file name, the alt text or the credit says
// so. Deliberately narrow - it flags the obvious cases and leaves a judgement call to the person,
// who can answer with imageSource.logoReason.
const WORDMARK_RE = /(?:^|[/_.-])(logo|wordmark|brandmark|brand-mark|lockup)(?:[/_.-]|$)|corporate[-_]logo/i;

function looksLikeWordmark(hero, imageSource) {
  const bits = [String(hero || ''), String((imageSource && imageSource.credit) || ''), String((imageSource && imageSource.alt) || '')];
  return bits.some((b) => WORDMARK_RE.test(b));
}

function checkImage({ html, imageSource = null, stockReason = '' } = {}) {
  const hero = heroImage(html);
  if (!hero) return [{ rule: 'image-missing', message: 'No image in the body. Choose one and record where it came from.' }];
  const failures = [];
  if (!imageSource || !String(imageSource.url || '').trim()) {
    // The requirement is the credit. Licence is recorded when someone has it, not asked for: the
    // editor has no field for it, and a rule that demands what the tool cannot supply is a wall.
    failures.push({ rule: 'image-source-missing', message: `The hero image has no recorded credit. Send imageSource: { url, credit } for ${hero} - the credit is what the rule needs; licence is optional.` });
  } else if (!sameImage(imageSource.url, hero)) {
    // Identity, not the exact string: the pipeline re-encodes the hero on each publish, so the
    // record holds the upload's variant of the picture and the body the newest one. Two names
    // for one photograph are not a mismatch; a different photograph is.
    failures.push({ rule: 'image-source-mismatch', message: `imageSource.url (${imageSource.url}) is not the hero image (${hero}) - not even as another variant of the same file.` });
  } else if (!String(imageSource.credit || '').trim()) {
    failures.push({ rule: 'image-credit-missing', message: 'imageSource.credit is empty. A picture without a credit is not usable.' });
  }
  // A corporate wordmark is a placeholder wearing a logo: the story is the thing the company
  // makes, not its name in a box. It fails the same way a missing image does, because the page
  // then looks finished while telling the reader nothing about the subject.
  const logoReason = String(imageSource && imageSource.logoReason || '').trim();
  if (looksLikeWordmark(hero, imageSource) && !logoReason) {
    failures.push({ rule: 'image-wordmark', message: `The hero image looks like a logo or wordmark (${hero}). A logo is not an image of the subject: use the subject's own product or scene, or send imageSource.logoReason saying why the mark is the subject here.` });
  }
  if (isStockHost(hero) && !String(stockReason || '').trim()) {
    failures.push({ rule: 'image-stock', message: `The hero image is a stock photograph (${hostOf(hero)}). A stock photo is not an image of the subject: choose one of the actual subject, or send stockReason saying why this one is right.` });
  }
  return failures;
}

// The image rule is the one that keeps failing on a person remembering it: of five posts published
// after it went out, one carried the right picture from the right place with no caption at all, so
// no credit and no link. A caption that names the source and links it is the difference between
// "a picture appeared" and "a picture with a provenance". Checked per figure, on the composed body,
// because that is what Blogger stores.
function checkFigureCaption({ html, content } = {}) {
  const body = String(content || html || '');
  const figures = body.match(/<figure\b[^>]*>[\s\S]*?<\/figure>/gi) || [];
  const failures = [];
  figures.forEach((fig, i) => {
    const n = i + 1;
    const cap = fig.match(/<figcaption\b[^>]*>([\s\S]*?)<\/figcaption>/i);
    if (!cap) {
      failures.push({ rule: 'figure-caption-missing', message: `Figure ${n} has no <figcaption>. Every figure carries a caption that names the image's source and links to it.` });
      return;
    }
    const link = cap[1].match(/<a\b[^>]*href=["']([^"']*)["']/i);
    const href = link ? String(link[1]).trim() : '';
    if (!href || href.startsWith('#')) {
      failures.push({ rule: 'figure-caption-no-link', message: `Figure ${n}'s caption has no link to its source. Credit and link it in the caption, for example <a href="https://example.com/page">Publisher</a>.` });
    }
  });
  return failures;
}

function checkHeadline({ title, html } = {}) {
  const t = textOf(title);
  if (/\?\s*$/.test(t)) return []; // a question asks, it does not assert
  const body = String(html || '').split(/<h2[^>]*>\s*(?:Sources|References)\s*<\/h2>/i)[0];
  const assertWord = (t.match(ASSERT_RE) || [])[0];
  const hedgeWord = (body.match(HEDGE_RE) || [])[0];
  if (!assertWord || !hedgeWord) return [];
  return [{
    rule: 'headline-claim',
    message: `The title says "${assertWord}" while the body says "${hedgeWord}". Either the body agrees this already happened, or the title stops claiming it did.`,
  }];
}

// The description is the sentence a search result shows under the headline. Blogger's API cannot
// write it (it drops metaDescription and searchDescription), so it is typed into Blogger's own
// control after the post is live. A post published without one therefore has no description until
// somebody notices, which is exactly how three of this week's posts ended up without one. So the
// field is required before the post goes out, not filled in afterwards.
const DESCRIPTION_MIN = 70;
// Blogger's own Search description field takes 150 characters and silently truncates past it, so
// the rule matches the field rather than the analyzer's wider 160.
const DESCRIPTION_MAX = 150;

function checkDescription({ description } = {}) {
  const d = String(description || '').trim();
  if (!d) {
    return [{ rule: 'description-missing', message: 'No search description. Write the 70-150 character sentence the search result will show. The field is required because the Blogger API cannot set it after the post is live.' }];
  }
  if (d.length < DESCRIPTION_MIN) {
    return [{ rule: 'description-short', message: `The search description is ${d.length} characters; the analyzer wants at least ${DESCRIPTION_MIN}.` }];
  }
  if (d.length > DESCRIPTION_MAX) {
    return [{ rule: 'description-long', message: `The search description is ${d.length} characters; it is cut at ${DESCRIPTION_MAX}, so trim it at a clause boundary.` }];
  }
  return [];
}

function checkStructure({ title, content, measurementOn = true } = {}) {
  const failures = [];
  const body = String(content || '');
  if (measurementOn && !/\/api\/measure/.test(body)) {
    failures.push({ rule: 'structure-beacon', message: 'The reader beacon is not in the body, so this post cannot be measured.' });
  }
  if (!BYLINE_RE.test(body)) {
    failures.push({ rule: 'structure-byline', message: 'No publication byline in the body.' });
  }
  const h1 = (body.match(/<h1\b/gi) || []).length;
  if (h1) failures.push({ rule: 'structure-h1', message: `${h1} H1 in the body. The post title is the page's H1; the body carries H2s only.` });
  const h2 = (body.match(/<h2\b/gi) || []).length;
  if (h2 < 2) failures.push({ rule: 'structure-h2', message: `${h2} H2s. A piece needs at least two sections.` });
  if (!textOf(title)) failures.push({ rule: 'structure-title', message: 'No title.' });
  return failures;
}

// `content` is the composed body (byline, related block and beacon already in it): what Blogger
// will store. That is the only version worth checking structure on.
function runPublishGate({ title, html, content, imageSource, stockReason, description, measurementOn = true } = {}) {
  const failures = [
    ...checkImage({ html: html || content, imageSource, stockReason }),
    ...checkFigureCaption({ html, content }),
    ...checkHeadline({ title, html: html || content }),
    ...checkDescription({ description }),
    ...checkStructure({ title, content: content || html, measurementOn }),
  ];
  return { ok: failures.length === 0, failures };
}

module.exports = { runPublishGate, checkImage, checkFigureCaption, checkHeadline, checkDescription, checkStructure, isStockHost, heroImage, STOCK_HOSTS };
