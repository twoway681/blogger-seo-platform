'use strict';
// Pre-publish claim check: the three failure modes that put wrong facts in a post.
//
//   1. numeric   - a figure must be quoted from a cited source, not computed
//                  ("40% cheaper", derived from two prices, is not a source's number)
//   2. threshold - a limit must name what actually triggers it
//                  ("deindexed under 500 words" when the source says "adds no value")
//   3. causal    - joining two findings needs a source that makes the join
//
// Every finding is a 'block' (publishing refuses until it is fixed or explicitly
// acknowledged with a reason) or a 'flag' (loud: counted, shown in the editor and
// stored with the publish record). Nothing here is advisory-only.
//
// The check is deterministic and structural: it compares figures, phrases and
// citations. It does not claim to understand what a sentence means, so it is
// deliberately biased towards "I cannot verify this" over silent approval.

const { parsePost, contentTerms, extractNumbers, splitSentencesSafe, COUNT_UNITS } = require('./extract');

const UNIT_WORDS = new Set((`${COUNT_UNITS}|percent|per|cent|pct|times|fold|dollars|euros`).split('|'));

const BLOCK = 'block';
const FLAG = 'flag';
const MAX_CHARS = 200000;
const MIN_ACK_NOTE = 12;
const QUOTE_CHARS = 280;

// Wording that means the writer did arithmetic rather than copying a figure.
const DERIVE_PHRASE_RE = /\b(works? out to|which comes? to|that comes? to|that'?s a|that is a|equivalent to|a difference of|difference between|cheaper by|costlier by|more expensive|less expensive|savings? of|saving you|on average|calculated|converted|annuali[sz]ed|prorated|scaled|divided by|multiplied by|per (?:month|year|user|post|day|week|thread)|half the|a third of|a quarter of|double the|twice the|roughly|approximately|compared (?:to|with)|versus|vs\.?)\b/i;
const COMPARATIVE_RE = /\b(cheaper|costlier|pricier|lower|higher|faster|slower|bigger|smaller|greater|larger|better|worse|longer|shorter|dearer)\b/i;

// A limit stated as a rule, not as advice. Both the comparator and one of these
// must be present before a number counts as a threshold claim.
const THRESHOLD_RE = /\b(?:under|below|beneath|less than|fewer than|more than|greater than|over|above|at least|at most|up to|no more than|no fewer than|exceeds?|exceeding|cap(?:ped|s)? at|limit(?:ed|s)? (?:of|to)|threshold of|starts? at|kicks? in at|minimum of|maximum of|beyond|within)\s+(?:about\s+|roughly\s+|around\s+|just\s+)?(?:[$₹€£]\s?)?\d/i;
const RULE_VERB_RE = /\b(penali[sz]e\w*|de-?index\w*|de-?rank\w*|rank\w*|block\w*|reject\w*|throttl\w*|ban(?:s|ned)?|flag\w*|charg\w*|suspend\w*|remov\w*|requir\w*|cap(?:s|ped)?|limit\w*|allow\w*|trigger\w*|disqualif\w*|approv\w*|den(?:y|ies|ied)|demot\w*|index\w*|filter\w*|strik\w*|fine\w*|terminat\w*|delet\w*|hid(?:e|es|den)|suppress\w*|warn\w*|restrict\w*)\b/i;
const ACTOR_RE = /\b(google|bing|blogger|blogspot|adsense|adwords|search console|youtube|meta|facebook|instagram|twitter|linkedin|pinterest|openai|chatgpt|gemini|perplexity|anthropic|claude|cloudflare|amazon|aws|stripe|github|vercel|the api|api|algorithm|policy|platform|filter|system|company|vendor|provider|bank|regulator|government|agency)\b/i;
const CONDITION_RE = /\b(when|whenever|if|once|after|as soon as|because|due to|in cases? where|in the event|unless|until|for any|where the)\b/i;
const TIER_RE = /\b(free|paid|pro|premium|basic|starter|enterprise|business|trial|student|personal|team|legacy|grandfathered)\s+(?:plan|tier|account|subscription|licen[cs]e|edition|blog)\b/i;
const QUALIFIER_RE = /\bfor (?:free |paid |pro |business |enterprise |trial )?(?:users|accounts|blogs|sites|plans|tiers|projects|domains|teams|posts)\b/i;

// Causal and "these are the same thing" connectives: both join findings.
const JOIN_RE = /\b(because|since|so that|which means|that means|that'?s why|this is why|which is why|as a result|resulting in|leads? to|led to|causes?|caused|drives?|driven by|thanks to|explains? why|meaning that|therefore|thus|hence|due to|in turn|the same (?:arithmetic|thing|pattern|effect|logic|story)|both (?:are|show|move|come|reflect|point)|in both cases|equally|mirrors?)\b/i;

const CAUSAL_IN_SOURCE_RE = /\b(because|since|so that|which means|that means|that'?s why|this is why|as a result|resulting in|leads? to|led to|causes?|caused|drives?|driven by|thanks to|explains? why|meaning that|therefore|thus|hence|due to|in turn)\b/i;

// ---------------------------------------------------------------------------
// Sources
// ---------------------------------------------------------------------------

function hostOf(url) {
  try { return new URL(url).host.replace(/^www\./, ''); } catch { return ''; }
}

function normalizeUrl(url) {
  let u = String(url || '').trim();
  if (!u) return '';
  u = u.replace(/^https?:\/\//i, '').replace(/^www\./i, '').replace(/[#?].*$/, '').replace(/\/+$/, '');
  return u.toLowerCase();
}

function normalizeSources(list) {
  const out = [];
  for (const s of Array.isArray(list) ? list : []) {
    if (!s) continue;
    const url = String(s.url || '').trim();
    const title = String(s.title || '').trim();
    const text = String(s.text || '').trim();
    if (!url && !title && !text) continue;
    if (out.some((o) => normalizeUrl(o.url) === normalizeUrl(url) && normalizeUrl(url))) continue;
    out.push({ id: `s${out.length + 1}`, url, title, text, host: hostOf(url), hasText: text.length > 40 });
  }
  return out;
}

function indexSource(source) {
  const sentences = source.hasText
    ? splitSentencesSafe(source.text.replace(/\s+/g, ' ')).map((t) => ({
      text: t,
      terms: contentTerms(t),
      numbers: extractNumbers(t),
      causal: CAUSAL_IN_SOURCE_RE.test(t),
    }))
    : [];
  return { ...source, sentences };
}

function sameNumber(a, b) {
  if (!a || !b || a.unit !== b.unit) return false;
  if (a.unit === 'count' && a.unitWord !== 'count' && b.unitWord !== 'count' && a.unitWord !== b.unitWord) return false;
  const tol = Math.max(Math.abs(a.value) * 0.005, 0.01);
  return Math.abs(a.value - b.value) <= tol;
}

// The first source sentence that states this figure, or null.
function findNumberIn(sources, claim) {
  for (const source of sources) {
    for (const sentence of source.sentences) {
      if (sentence.numbers.some((n) => sameNumber(n, claim))) return { source, sentence: sentence.text };
    }
  }
  return null;
}

function sentencesWithNumber(sources, claim) {
  const out = [];
  for (const source of sources) {
    for (const sentence of source.sentences) {
      if (sentence.numbers.some((n) => sameNumber(n, claim))) out.push({ source, sentence });
    }
  }
  return out;
}

// ---------------------------------------------------------------------------
// Terms
// ---------------------------------------------------------------------------

function normTerm(t) {
  return t.length > 4 && t.endsWith('s') ? t.slice(0, -1) : t;
}

function overlap(a, b) {
  if (!a || !b || !a.size || !b.size) return 0;
  const normB = new Set([...b].map(normTerm));
  let n = 0;
  for (const t of a) if (normB.has(normTerm(t))) n += 1;
  return n;
}

function quote(text) {
  const s = String(text || '').replace(/\s+/g, ' ').trim();
  return s.length > QUOTE_CHARS ? `${s.slice(0, QUOTE_CHARS - 1)}...` : s;
}

function evidence(source, sentence) {
  return { url: source.url || '', title: source.title || '', quote: quote(sentence) };
}

// ---------------------------------------------------------------------------
// Numeric claims: quoted from a source, or computed?
// ---------------------------------------------------------------------------

function isClaimNumber(n) {
  // Bare thousands ("1,200") are claims; small bare counts are not ("10 tips").
  if (n.unit === 'count' && n.unitWord === 'count' && n.value < 1000) return false;
  return true;
}

// Only percentages and ratios are checked for arithmetic: those are the figures a
// writer computes when the source gave prices ("$1.94 to $1.13" -> "58 percent").
// Prices and counts are left to the quoted/not-quoted comparison, where a
// coincidental subtraction cannot produce a false block.
function arithmeticMatch(claim, numbers) {
  if (claim.unit !== 'percent' && claim.unit !== 'multiplier') return null;
  const seen = new Set();
  const others = [];
  for (const n of numbers) {
    if (n.value <= 0) continue;
    const key = `${n.start}:${n.value}:${n.unit}`;
    if (seen.has(key)) continue;
    seen.add(key);
    others.push(n);
  }
  const tol = Math.min(Math.max(Math.abs(claim.value) * 0.005, 0.01), 0.5);
  for (const a of others) {
    for (const b of others) {
      if (a === b || a.unit === 'percent' || b.unit === 'percent') continue;
      const candidates = claim.unit === 'percent'
        ? [(Math.abs(a.value - b.value) / a.value) * 100, (Math.abs(a.value - b.value) / b.value) * 100, (a.value / b.value) * 100, (b.value / a.value) * 100]
        : [a.value / b.value, b.value / a.value];
      if (candidates.some((c) => c > 0 && Math.abs(c - claim.value) <= tol)) {
        return `it is ${a.raw} and ${b.raw} combined arithmetically, not a figure either source states`;
      }
    }
  }
  return null;
}

function derivationEvidence(claim, sentence, numbers) {
  const after = sentence.slice(claim.end, claim.end + 70);
  const before = sentence.slice(Math.max(0, claim.start - 70), claim.start);
  if (claim.unit === 'percent' && COMPARATIVE_RE.test(after)) return 'a percentage difference between two figures';
  if (claim.unit === 'multiplier' && COMPARATIVE_RE.test(after)) return 'a ratio between two figures';
  if (DERIVE_PHRASE_RE.test(after) || DERIVE_PHRASE_RE.test(before)) return 'wording that describes a calculation ("works out to", "per month", "on average")';
  return arithmeticMatch(claim, numbers);
}

// ---------------------------------------------------------------------------
// Threshold claims: what actually triggers the limit?
// ---------------------------------------------------------------------------

function triggerTerms(text) {
  const m = CONDITION_RE.exec(text);
  if (m) return { present: true, kind: 'condition', terms: contentTerms(text.slice(m.index + m[0].length)) };
  if (TIER_RE.test(text)) return { present: true, kind: 'tier', terms: contentTerms(text) };
  if (QUALIFIER_RE.test(text)) return { present: true, kind: 'qualifier', terms: contentTerms(text) };
  return { present: false, kind: 'none', terms: new Set() };
}

// ---------------------------------------------------------------------------
// Causal joins: does one source state the link?
// ---------------------------------------------------------------------------

function findJoiningSentence(sources, left, right) {
  let best = null;
  for (const source of sources) {
    for (const sentence of source.sentences) {
      if (!sentence.causal) continue;
      const l = overlap(sentence.terms, left);
      const r = overlap(sentence.terms, right);
      if (l >= Math.min(2, left.size) && r >= Math.min(2, right.size) && (!best || l + r > best.score)) {
        best = { source, sentence: sentence.text, score: l + r };
      }
    }
  }
  return best;
}

function bestSentenceFor(sources, terms) {
  let best = null;
  for (const source of sources) {
    for (const sentence of source.sentences) {
      const score = overlap(sentence.terms, terms);
      if (score >= 1 && (!best || score > best.score)) best = { source, sentence: sentence.text, score };
    }
  }
  return best;
}

// ---------------------------------------------------------------------------
// The check
// ---------------------------------------------------------------------------

function validateAcknowledgement(ack) {
  if (!ack || ack.acknowledged !== true) return null;
  const note = String(ack.note || '').trim();
  if (note.length < MIN_ACK_NOTE) return { error: `A reason of at least ${MIN_ACK_NOTE} characters is required to publish with blocked claims.` };
  return { ok: true, note, at: new Date().toISOString() };
}

/**
 * checkClaims({ title, html, sources, acknowledgement })
 * -> { ok, blocking, blockingCount, flagCount, violations, passes, stats, sourceMode, acknowledgement }
 *
 * sources: [{ url, title, text }] - text is the pasted passage the figure or
 * claim must come from. Without text, citations can only be checked for presence.
 * acknowledgement: { acknowledged: true, note } - a deliberate, recorded override.
 */
function checkClaims({ title = '', html = '', sources = [], acknowledgement = null } = {}) {
  const post = parsePost(String(html || '').slice(0, MAX_CHARS));
  const sourceList = normalizeSources(sources).map(indexSource);
  const withText = sourceList.filter((s) => s.hasText);
  const byUrl = new Map();
  for (const s of sourceList) {
    const key = normalizeUrl(s.url);
    if (key) byUrl.set(key, s);
  }

  function sourceForHref(href) {
    const key = normalizeUrl(href);
    if (key && byUrl.has(key)) return byUrl.get(key);
    const declared = post.declaredSources.find((d) => normalizeUrl(d.url) === key);
    return {
      id: `href:${key || href}`,
      url: href,
      title: (declared && declared.title) || '',
      text: '',
      host: hostOf(href),
      hasText: false,
      sentences: [],
    };
  }

  function citedFor(sentence) {
    const fromSentence = [];
    for (const c of sentence.citations) fromSentence.push(sourceForHref(c.href));
    if (fromSentence.length) return { sources: dedupe(fromSentence), scope: 'sentence' };
    const blockHrefs = post.blockCitations[sentence.block] || [];
    const fromBlock = blockHrefs.map(sourceForHref);
    if (fromBlock.length) return { sources: dedupe(fromBlock), scope: 'paragraph' };
    return { sources: [], scope: 'none' };
  }

  const documentNumbers = [];
  const sourceNumbers = [];
  for (const source of withText) {
    for (const sentence of source.sentences) sourceNumbers.push(...sentence.numbers);
  }
  const violations = [];
  const passes = [];
  const stats = {
    sentences: 0, numericClaims: 0, numericQuoted: 0, numericDerived: 0, numericUnverified: 0,
    thresholds: 0, causalJoins: 0, sourcesProvided: sourceList.length, sourcesWithText: withText.length,
  };

  function add(violation) {
    violations.push(violation);
  }

  function numericPass(sentence, claim, hit, scope) {
    stats.numericQuoted += 1;
    passes.push({
      id: 'numeric-quoted',
      mode: 'numeric',
      claim: claim.raw,
      sentence: quote(sentence.text),
      source: { url: hit.source.url, title: hit.source.title },
      quote: quote(hit.sentence),
      scope,
    });
  }

  const checkable = post.sentences.filter((s) => post.sourcesBlock < 0 || s.block < post.sourcesBlock);
  for (const sentence of checkable) documentNumbers.push(...extractNumbers(sentence.plain));

  // The title is a claim surface too ("What LangChain's 42% Cut Shows").
  const titleText = String(title || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
  if (titleText) {
    checkable.unshift({ block: -1, text: titleText, plain: titleText, citations: [], refs: [], attribution: '', isTitle: true });
  }

  for (let i = 0; i < checkable.length; i++) {
    const sentence = checkable[i];
    const previous = i > 0 && !checkable[i - 1].isTitle ? checkable[i - 1] : null;
    if (!sentence.isTitle) stats.sentences += 1;
    const cited = citedFor(sentence);
    const citedWithText = cited.sources.filter((s) => s.hasText);
    const sentenceNumbers = extractNumbers(sentence.plain).filter(isClaimNumber);

    // ---- 1. Numeric claims -------------------------------------------------
    for (const claim of sentenceNumbers) {
      stats.numericClaims += 1;
      const hitCited = findNumberIn(citedWithText, claim);
      if (hitCited) { numericPass(sentence, claim, hitCited, cited.scope); continue; }
      const hitAny = findNumberIn(withText, claim);
      if (hitAny) {
        if (citedWithText.length) {
          add({
            id: 'numeric-cited-elsewhere',
            mode: 'numeric',
            severity: FLAG,
            label: `${claim.raw} comes from a different source than the one cited here`,
            claim: claim.raw,
            sentence: quote(sentence.text),
            detail: `The figure is in "${hitAny.source.title || hitAny.source.url}", but this sentence cites ${cited.sources.map((s) => s.title || s.url || s.host).filter(Boolean).join(', ') || 'nothing'}. Cite the source the number actually comes from.`,
            evidence: [evidence(hitAny.source, hitAny.sentence)],
            fix: 'cite-the-right-source',
          });
        } else {
          numericPass(sentence, claim, hitAny, 'document');
        }
        continue;
      }

      const derived = derivationEvidence(claim, sentence.plain, sentenceNumbers.concat(documentNumbers, sourceNumbers));
      if (derived) {
        stats.numericDerived += 1;
        add({
          id: 'numeric-derived',
          mode: 'numeric',
          severity: BLOCK,
          label: `Computed figure: ${claim.raw}`,
          claim: claim.raw,
          sentence: quote(sentence.text),
          detail: `${claim.raw} is ${derived}. Numeric claims must be quoted from a cited source: use the vendor's own figure, or state the inputs and label the calculation as yours.`,
          evidence: citedWithText.slice(0, 2).map((s) => ({ url: s.url, title: s.title, quote: quote((s.sentences[0] || {}).text || '') })),
          fix: 'quote-the-source',
        });
        continue;
      }

      if (withText.length) {
        add({
          id: 'numeric-not-in-source',
          mode: 'numeric',
          severity: BLOCK,
          label: `Figure not in any cited source: ${claim.raw}`,
          claim: claim.raw,
          sentence: quote(sentence.text),
          detail: `None of the ${withText.length} source(s) with text contains ${claim.raw}. Either quote the source's number or remove the figure.`,
          evidence: (citedWithText.length ? citedWithText : withText).slice(0, 2).map((s) => ({
            url: s.url, title: s.title, quote: quote(s.text.slice(0, QUOTE_CHARS)),
          })),
          fix: 'quote-the-source',
        });
      } else {
        stats.numericUnverified += 1;
        add({
          id: 'numeric-unverified',
          mode: 'numeric',
          severity: FLAG,
          label: `Unverifiable figure: ${claim.raw}`,
          claim: claim.raw,
          sentence: quote(sentence.text),
          detail: `${claim.raw} cannot be checked against a source: no source text was supplied, only ${cited.sources.length ? 'a link' : 'nothing'}. Paste the passage the figure comes from so it can be confirmed as quoted.`,
          evidence: cited.sources.slice(0, 2).map((s) => ({ url: s.url, title: s.title, quote: '' })),
          fix: 'add-source-text',
        });
      }
    }

    // ---- 2. Threshold claims ----------------------------------------------
    if (THRESHOLD_RE.test(sentence.plain) && (RULE_VERB_RE.test(sentence.plain) || ACTOR_RE.test(sentence.plain))) {
      const thresholdNumber = sentenceNumbers.find((n) => /(?:under|below|less than|fewer than|more than|over|above|at least|at most|up to|exceeds?|exceeding|cap|limit|threshold|starts? at|kicks? in at|minimum|maximum|beyond|within)/i.test(sentence.plain.slice(Math.max(0, n.start - 24), n.start)));
      if (thresholdNumber) {
        stats.thresholds += 1;
        const trigger = triggerTerms(sentence.plain);
        const label = `Threshold: ${thresholdNumber.raw}`;
        // A figure the cited source states verbatim is not a manufactured threshold. The
        // gate exists to catch limits the writer invented or computed, so a number found
        // in the source passes here and is judged by the numeric rules instead. Without
        // this, every quoted amount in a money story is blocked and the writer learns to
        // reword true numbers rather than check them.
        const quotedThreshold = findNumberIn(citedWithText.length ? citedWithText : withText, thresholdNumber);
        if (!trigger.present && quotedThreshold) {
          // The sentence names no trigger, but the figure is quoted from the source, so
          // this is not a manufactured limit. The numeric rules still check it.
          stats.thresholdsQuoted = (stats.thresholdsQuoted || 0) + 1;
          passes.push({
            id: 'threshold-quoted',
            mode: 'threshold',
            claim: thresholdNumber.raw,
            sentence: quote(sentence.text),
            source: { url: quotedThreshold.source.url, title: quotedThreshold.source.title },
            sourceSentence: quote(quotedThreshold.sentence),
          });
        } else if (!trigger.present) {
          add({
            id: 'threshold-no-trigger',
            mode: 'threshold',
            severity: BLOCK,
            label,
            claim: thresholdNumber.raw,
            sentence: quote(sentence.text),
            detail: `This states a limit (${thresholdNumber.raw}) without saying what triggers it. Name the condition that actually applies it: "when ...", "if ...", or the plan or tier it belongs to.`,
            evidence: citedWithText.slice(0, 2).map((s) => ({ url: s.url, title: s.title, quote: '' })),
            fix: 'name-the-trigger',
          });
        } else if (withText.length) {
          const candidates = sentencesWithNumber(citedWithText.length ? citedWithText : withText, thresholdNumber);
          if (!candidates.length) {
            add({
              id: 'threshold-unsourced',
              mode: 'threshold',
              severity: BLOCK,
              label,
              claim: thresholdNumber.raw,
              sentence: quote(sentence.text),
              detail: `No cited source states ${thresholdNumber.raw}. A threshold that the source does not contain is invented, however plausible it reads.`,
              evidence: (citedWithText.length ? citedWithText : withText).slice(0, 2).map((s) => ({ url: s.url, title: s.title, quote: quote(s.text.slice(0, QUOTE_CHARS)) })),
              fix: 'quote-the-threshold',
            });
          } else {
            const triggerMeaning = new Set([...trigger.terms].filter((t) => !UNIT_WORDS.has(t)));
            const best = candidates
              .map((c) => ({ ...c, score: overlap(c.sentence.terms, triggerMeaning) }))
              .sort((a, b) => b.score - a.score)[0];
            if (best.score < 1) {
              add({
                id: 'threshold-trigger-mismatch',
                mode: 'threshold',
                severity: BLOCK,
                label: `${thresholdNumber.raw}: the trigger does not match the source`,
                claim: thresholdNumber.raw,
                sentence: quote(sentence.text),
                detail: `The post says ${thresholdNumber.raw} applies ${trigger.kind === 'condition' ? 'when' : 'under'} "${[...trigger.terms].slice(0, 6).join(' ') || 'the stated condition'}". The source states the same threshold for a different reason: "${quote(best.sentence.text)}". Use the source's trigger or drop the threshold.`,
                evidence: [evidence(best.source, best.sentence.text)],
                fix: 'use-the-source-trigger',
              });
            } else {
              passes.push({
                id: 'threshold-attributed',
                mode: 'threshold',
                claim: thresholdNumber.raw,
                sentence: quote(sentence.text),
                source: { url: best.source.url, title: best.source.title },
                quote: quote(best.sentence.text),
                scope: cited.scope,
              });
            }
          }
        } else {
          add({
            id: 'threshold-unverified',
            mode: 'threshold',
            severity: FLAG,
            label: `${label} cannot be checked`,
            claim: thresholdNumber.raw,
            sentence: quote(sentence.text),
            detail: `No source text was supplied for ${thresholdNumber.raw}, so the trigger cannot be compared with what the source actually says. Paste the source's wording.`,
            evidence: cited.sources.slice(0, 2).map((s) => ({ url: s.url, title: s.title, quote: '' })),
            fix: 'add-source-text',
          });
        }
      }
    }

    // ---- 3. Causal joins ---------------------------------------------------
    const join = JOIN_RE.exec(sentence.plain);
    if (join) {
      const deictic = /^(that'?s why|this is why|which is why|as a result|therefore|thus|hence|so|both)\b/i.test(sentence.plain);
      const leftText = deictic && previous ? previous.plain : sentence.plain.slice(0, join.index);
      const rightText = sentence.plain.slice(join.index + join[0].length);
      const left = contentTerms(leftText);
      const right = contentTerms(rightText);
      // Findings carried by the join: figures in this sentence, or in the one it
      // points back at ("That's why ...", "Both are ...").
      const numbers = sentenceNumbers.concat(previous ? extractNumbers(previous.plain).filter(isClaimNumber) : []);
      const citedIds = new Set(cited.sources.map((s) => s.id));
      stats.causalJoins += 1;

      if (citedIds.size >= 2) {
        add({
          id: 'causal-join-cross-source',
          mode: 'causal',
          severity: BLOCK,
          label: 'Causal claim joins two different sources',
          claim: quote(sentence.plain.slice(0, 120)),
          sentence: quote(sentence.text),
          detail: `This sentence links findings cited to ${cited.sources.map((s) => s.title || s.host || s.url).filter(Boolean).join(' and ')}. A join needs one source that makes the join, not two sources that each supply half of it.`,
          evidence: citedWithText.slice(0, 2).map((s) => ({ url: s.url, title: s.title, quote: quote((s.sentences[0] || {}).text || '') })),
          fix: 'cite-the-join',
        });
      } else if (withText.length) {
        const pool = citedWithText.length ? citedWithText : withText;
        const found = findJoiningSentence(pool, left, right);
        if (found) {
          passes.push({
            id: 'causal-join-sourced',
            mode: 'causal',
            claim: quote(sentence.plain.slice(0, 120)),
            sentence: quote(sentence.text),
            source: { url: found.source.url, title: found.source.title },
            quote: quote(found.sentence),
            scope: cited.scope,
          });
        } else if (numbers.length >= 1 || cited.sources.length >= 1) {
          const leftHit = bestSentenceFor(pool, left);
          const rightHit = bestSentenceFor(pool, right);
          add({
            id: 'causal-join-no-source',
            mode: 'causal',
            severity: BLOCK,
            label: 'Causal claim the source does not make',
            claim: quote(sentence.plain.slice(0, 120)),
            sentence: quote(sentence.text),
            detail: `The cited source(s) state the two findings but never link them${leftHit && rightHit && leftHit.sentence !== rightHit.sentence ? `: "${quote(leftHit.sentence)}" and "${quote(rightHit.sentence)}"` : ''}. Either quote the source's own causal statement or report the two findings separately.`,
            evidence: [leftHit, rightHit].filter(Boolean).map((h) => evidence(h.source, h.sentence)),
            fix: 'cite-the-join',
          });
        }
      } else if (numbers.length >= 2 || (numbers.length >= 1 && cited.sources.length >= 1)) {
        add({
          id: 'causal-join-unsourced',
          mode: 'causal',
          severity: BLOCK,
          label: 'Causal claim with no source for the link',
          claim: quote(sentence.plain.slice(0, 120)),
          sentence: quote(sentence.text),
          detail: 'This joins findings and no source text was supplied, so there is nothing showing a source makes that link. Add the passage where the source states the cause, or separate the findings.',
          evidence: cited.sources.slice(0, 2).map((s) => ({ url: s.url, title: s.title, quote: '' })),
          fix: 'cite-the-join',
        });
      }
    }
  }

  const blockingCount = violations.filter((v) => v.severity === BLOCK).length;
  const flagCount = violations.filter((v) => v.severity === FLAG).length;
  const ack = validateAcknowledgement(acknowledgement);
  const acknowledged = Boolean(ack && ack.ok);
  const result = {
    ok: blockingCount === 0 || acknowledged,
    blocking: blockingCount > 0 && !acknowledged,
    acknowledged,
    blockingCount,
    flagCount,
    violations: violations.map((v) => ({ ...v, acknowledged: acknowledged && v.severity === BLOCK })),
    passes,
    stats,
    sourceMode: withText.length ? 'text' : sourceList.length || post.declaredSources.length ? 'links' : 'none',
    checkedAt: new Date().toISOString(),
  };
  if (ack && ack.ok) result.acknowledgement = ack;
  if (ack && ack.error) result.acknowledgementError = ack.error;
  return result;
}

function dedupe(sources) {
  const seen = new Set();
  const out = [];
  for (const s of sources) {
    if (seen.has(s.id)) continue;
    seen.add(s.id);
    out.push(s);
  }
  return out;
}

module.exports = { checkClaims, normalizeSources, validateAcknowledgement, MIN_ACK_NOTE };
