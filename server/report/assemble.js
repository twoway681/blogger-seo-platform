'use strict';
// Pure assembly for the day-7 performance report.
//
// Nothing here touches the network or the disk: the script
// (scripts/weekly-report.mjs) collects sources, this module turns them into a report
// model, and render.js writes the model out. Keeping it pure is what makes the
// status rules testable - a fixture can assert that an absent source renders as an
// em dash and not as 0.
//
// Spec: docs/performance-report.md (sections 4 to 7).

const { STATUS, metric, rate, DEFINITIONS } = require('./status');

const IST = 'Asia/Kolkata';

// ---------------------------------------------------------------------------
// Time helpers. The blog's feed and Blogger both publish in Pacific; the reader is
// in IST. Every date in the report is IST with the Pacific date shown where the
// source uses it.

function istParts(iso) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  const fmt = new Intl.DateTimeFormat('en-GB', {
    timeZone: IST, year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hour12: false,
  });
  const parts = Object.fromEntries(fmt.formatToParts(d).map((p) => [p.type, p.value]));
  return parts;
}

function istDay(iso) {
  const p = istParts(iso);
  return p ? `${p.year}-${p.month}-${p.day}` : null;
}

function fmtIst(iso) {
  const p = istParts(iso);
  if (!p) return 'unknown time';
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return `${Number(p.day)} ${months[Number(p.month) - 1]} ${p.year} ${p.hour}:${p.minute} IST`;
}

function fmtPt(iso) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', {
    timeZone: 'America/Los_Angeles', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false,
  }).formatToParts(d).map((x) => [x.type, x.value]));
  return `${p.month}/${p.day} ${p.hour}:${p.minute} PT`;
}

function inWindow(iso, since, until) {
  const day = istDay(iso);
  if (!day) return false;
  return (!since || day >= since) && (!until || day <= until);
}

// ---------------------------------------------------------------------------
// Body metrics. Computed from the post body HTML the feed or the Blogger API
// returns, with the injected JSON-LD and the related-reading block removed first:
// those are scaffolding, and counting them inflates every word and link figure.

const RELATED_MARKER = '<!-- blogsmith:related -->';

function stripScripts(html) {
  return String(html || '')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ');
}

function splitBody(html) {
  const src = String(html || '');
  const at = src.indexOf(RELATED_MARKER);
  return {
    article: at >= 0 ? src.slice(0, at) : src,
    related: at >= 0 ? src.slice(at + RELATED_MARKER.length) : '',
  };
}

function textOf(html) {
  return stripScripts(html)
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&#39;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/\s+/g, ' ')
    .trim();
}

function wordCount(html) {
  const text = textOf(html);
  return text ? text.split(' ').filter(Boolean).length : 0;
}

function hostOf(url) {
  try { return new URL(url).host.replace(/^www\./, ''); } catch (err) { return ''; }
}

function bodyMetrics(html, postUrl, blogHost) {
  const { article, related } = splitBody(html);
  const relatedTargets = [...String(related).matchAll(/<a\b[^>]*href\s*=\s*("([^"]*)"|'([^']*)')/gi)]
    .map((m) => (m[2] !== undefined ? m[2] : m[3]))
    .filter((href) => /^https?:\/\//i.test(href) && hostOf(href) === blogHost);
  const relatedLinks = relatedTargets.length;
  const imgs = [...article.matchAll(/<img\b[^>]*>/gi)].map((m) => m[0]);
  const altOf = (tag) => {
    const m = tag.match(/\balt\s*=\s*("([^"]*)"|'([^']*)')/i);
    return m ? (m[2] !== undefined ? m[2] : m[3]) : '';
  };
  const imagesWithAlt = imgs.filter((tag) => altOf(tag).trim() !== '').length;
  const links = [...article.matchAll(/<a\b[^>]*href\s*=\s*("([^"]*)"|'([^']*)')[^>]*>/gi)]
    .map((m) => (m[2] !== undefined ? m[2] : m[3]));
  const own = String(postUrl || '');
  const internalOut = links.filter((href) => {
    if (!/^https?:\/\//i.test(href)) return false;
    return hostOf(href) === blogHost && href.replace(/[#?].*$/, '') !== own.replace(/[#?].*$/, '');
  });
  const jsonLd = [...String(html || '').matchAll(/<script[^>]*application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)]
    .map((m) => {
      try { return JSON.parse(m[1]); } catch (err) { return { unparsed: true }; }
    });
  const types = jsonLd.flatMap((o) => (Array.isArray(o) ? o : [o])).map((o) => o && o['@type']).filter(Boolean);
  const bodyCanonicals = [...String(html || '').matchAll(/<link\b[^>]*rel\s*=\s*["']canonical["'][^>]*>/gi)]
    .map((m) => {
      const h = m[0].match(/href\s*=\s*["']([^"']*)["']/i);
      return h ? h[1] : '';
    });
  const headings = {
    h2: (article.match(/<h2\b/gi) || []).length,
    h3: (article.match(/<h3\b/gi) || []).length,
  };
  return {
    words: wordCount(article),
    images: imgs.length,
    imagesWithAlt,
    internalLinksOut: internalOut.length,
    internalLinkTargets: internalOut,
    relatedBlockLinks: relatedLinks,
    relatedLinkTargets: relatedTargets,
    jsonLdTypes: types,
    bodyCanonicals,
    headings,
    provenance: provenanceOf({ jsonLd, bodyCanonicals, html }),
  };
}

// Provenance (spec M4). The app does not stamp a post, so it is inferred from what
// it injects into the body. Two markers have existed:
//   - until 13 Dec: an Article JSON-LD block plus a canonical link in the body,
//     which also caused the duplicate-canonical defect;
//   - from 13 Dec: a BreadcrumbList JSON-LD block with an #breadcrumb @id and no
//     body canonical (Blogger emits BlogPosting itself).
// A post carrying neither is `unknown`, never guessed.
function provenanceOf({ jsonLd, bodyCanonicals }) {
  const objs = jsonLd.flatMap((o) => (Array.isArray(o) ? o : [o])).filter(Boolean);
  const hasArticle = objs.some((o) => String(o['@type'] || '').toLowerCase() === 'article');
  const hasBreadcrumb = objs.some((o) => String(o['@type'] || '').toLowerCase() === 'breadcrumblist');
  if (hasArticle && bodyCanonicals.length) return 'blogsmith (Article + canonical marker)';
  if (hasBreadcrumb) return 'blogsmith (BreadcrumbList marker)';
  return 'unknown';
}

// ---------------------------------------------------------------------------
// Which lane a post belongs to. The blog's own label is the source of truth, and a
// post whose label is missing still counts when its body carries the hub's own lane
// line - the same rule the topic hub uses, so a lost label can never quietly move a
// post out of the plan while the hub still shows it.

const AI_LANE_LINE = /filed in the ai lane/i;

function laneOf(post) {
  const labels = (post.labels || []).map((l) => String(l).toLowerCase());
  if (labels.includes('ai')) return 'ai';
  if (labels.length) return labels[0];
  if (AI_LANE_LINE.test(String(post.content || ''))) return 'ai';
  return 'unlabelled';
}

// ---------------------------------------------------------------------------
// What a coverage state means in plain words, so the report never prints Google's phrase
// with no interpretation. Keys are the states Google returns, matched case-insensitively;
// anything unlisted is quoted verbatim and left uninterpreted rather than guessed at.

const COVERAGE_NOTES = [
  [/^submitted and indexed/i, 'indexed: Google can show it in results'],
  [/^discovered - currently not indexed/i, 'Google knows the URL and has not fetched it yet; on a week-old site that is a queue, not a verdict'],
  [/^crawled - currently not indexed/i, 'Google fetched it and chose not to index it yet; that is a judgement about the page, not a missing URL'],
  [/^duplicate/i, 'Google treats another URL as the canonical copy'],
  [/^redirect error/i, 'the crawl followed a redirect it could not resolve at that moment; compare with what the URL serves now'],
  [/^soft 404/i, 'Google read the page as not found'],
  [/^blocked/i, 'Google was blocked from fetching it'],
  [/^excluded by .*noindex/i, 'the page asks not to be indexed'],
];

function coverageNote(state) {
  if (!state) return 'Google returned no coverage state for this URL';
  for (const [re, note] of COVERAGE_NOTES) if (re.test(state)) return note;
  return 'not interpreted: this state is not one the report knows';
}

// ---------------------------------------------------------------------------
// Index state roll-up. States are printed verbatim and counted by name: "discovered,
// currently not indexed" and "crawled, currently not indexed" mean different things.

function rollupCoverage(rows) {
  const out = new Map();
  for (const row of rows) {
    const state = row.coverageState || 'unknown to Google (no coverage state returned)';
    out.set(state, (out.get(state) || 0) + 1);
  }
  return [...out.entries()].map(([state, count]) => ({ state, count })).sort((a, b) => b.count - a.count);
}

// ---------------------------------------------------------------------------
// The verdict rubric (spec section 7), fixed before the data arrived.

// S4's floor, stated here so it is a rule and not a feeling. 100 impressions over a
// week is about 14 a day: below that, one crawl or one brand search moves the number
// and the reading says nothing about whether people find the blog. A click is
// required too, because impressions without a single click are not an audience.
const S4_RULE = { finalDays: 7, impressions: 100, clicks: 1 };

function signalsFrom({ posts, aiPosts, plannedPerDay, days, daysObserved, windowComplete, sitemap, coverage, seoMean, seoNote, internalLinksMin, imagesWithAltAll, impressions, search }) {
  // S1 measures the plan, and the plan is AI-news posts. A one-off story in another
  // lane is published work, but counting it here would let a health story cover a
  // missing AI post.
  const planPosts = Array.isArray(aiPosts) ? aiPosts : posts;
  const live = planPosts.filter((p) => p.url).length;
  const target = plannedPerDay * days;
  const attributable = planPosts.filter((p) => /^blogsmith/.test(p.provenance || '')).length;

  // On an unfinished window the plan is only owed up to today: 8 posts by 14 Dec is
  // on schedule, and calling that a pipeline failure would be a wrong verdict from a
  // dry run.
  const planToDate = plannedPerDay * (daysObserved || days);
  const s1 = planPosts.length
    ? {
      id: 'S1',
      name: 'Pipeline',
      pass: live >= planToDate && attributable === live,
      evidence: `${live} AI-lane post${live === 1 ? '' : 's'} live against a ${planToDate}-post plan${windowComplete ? '' : ' to date (the week is still open)'}; ${attributable} of ${live} carry a Blogsmith marker`,
    }
    : { id: 'S1', name: 'Pipeline', pass: null, evidence: 'no posts read' };

  const s2 = sitemap && sitemap.fetchedByGoogle !== undefined
    ? { id: 'S2', name: 'Discovery', pass: Boolean(sitemap.fetchedByGoogle) && coverage.knownRatio >= 0.9, evidence: sitemap.fetchedByGoogle ? `sitemap fetched ${sitemap.lastDownloaded}; ${coverage.known} of ${coverage.total} post URLs known to Google` : 'sitemap never fetched' }
    : { id: 'S2', name: 'Discovery', pass: null, evidence: 'Search Console sitemap status not available to this build' };

  const s3 = coverage.indexed !== null
    ? { id: 'S3', name: 'Indexation', pass: coverage.indexed > 0, evidence: `${coverage.indexed} post URL(s) reported "Submitted and indexed"` }
    : { id: 'S3', name: 'Indexation', pass: null, evidence: 'URL Inspection data not available to this build' };

  // S4 asks whether a real audience found the blog, so it has to be a criterion an
  // audience could actually clear. One impression on provisional data is a bot or our
  // own URL inspection, and calling that "search visibility" would tell the reader the
  // blog has an audience it does not have. The rule (docs/performance-report.md, S4):
  // a full week of finalised days, at least S4_RULE.impressions impressions and at
  // least S4_RULE.clicks clicks over that week. Below it, the signal is not yet
  // measurable rather than passed or failed.
  const finalDays = Array.isArray(search && search.daily)
    ? search.daily.filter((d) => d.status === STATUS.MEASURED).length
    : 0;
  const provisionalRows = Array.isArray(search && search.daily)
    ? search.daily.filter((d) => d.status === STATUS.PARTIAL).length
    : 0;
  const clicksValue = search && search.dailyTotals && search.dailyTotals.clicks
    ? search.dailyTotals.clicks.value
    : null;
  let s4;
  if (!impressions || impressions.status !== STATUS.MEASURED) {
    s4 = { id: 'S4', name: 'Search visibility', pass: null, evidence: 'Search Console performance data not available for a covered day' };
  } else if (finalDays < S4_RULE.finalDays) {
    s4 = {
      id: 'S4',
      name: 'Search visibility',
      pass: null,
      evidence: `${impressions.value} impression(s) and ${clicksValue === null ? 'no' : clicksValue} click(s) captured, but only ${finalDays} of ${S4_RULE.finalDays} finalised day(s) - ${provisionalRows ? 'provisional data is not a visibility reading' : 'a capture with no day inside the week is not a visibility reading'}`,
    };
  } else if (impressions.value === 0) {
    // Seven finalised days with nothing in them is a measurement, not a gap. Saying
    // "not yet measurable" here would tell the reader nothing for a week and sound like
    // it had.
    s4 = {
      id: 'S4',
      name: 'Search visibility',
      pass: false,
      evidence: `seven finalised days returned zero impressions - nobody found the blog in the week that was measured. Search Console can lag two to three days, and that lag is the only caveat: it does not turn a zero measured over a full finalised week into an unknown`,
    };
  } else if (impressions.value < S4_RULE.impressions || (clicksValue || 0) < S4_RULE.clicks) {
    s4 = {
      id: 'S4',
      name: 'Search visibility',
      pass: null,
      evidence: `${finalDays} finalised days with ${impressions.value} impression(s) and ${clicksValue || 0} click(s), under the visibility floor of ${S4_RULE.impressions} impressions and ${S4_RULE.clicks} click(s) - too small to read as an audience`,
    };
  } else {
    s4 = {
      id: 'S4',
      name: 'Search visibility',
      pass: true,
      evidence: `${impressions.value} impressions and ${clicksValue} clicks over ${finalDays} finalised days, above the visibility floor`,
    };
  }

  const s5 = { id: 'S5', name: 'Audience', pass: null, evidence: 'no GA4 tag on the blog; no referrer report exists for the week' };

  const s6 = seoMean === null
    ? { id: 'S6', name: 'Quality floor', pass: null, evidence: seoNote || 'SEO re-score not computed' }
    : {
      id: 'S6',
      name: 'Quality floor',
      pass: seoMean >= 70 && internalLinksMin >= 2 && imagesWithAltAll,
      evidence: `mean re-scored SEO ${seoMean}; fewest internal links ${internalLinksMin}; ${imagesWithAltAll ? 'every post has an image with alt text' : 'at least one post has no image with alt text'}; Article rich result not checkable without URL Inspection`,
    };

  return [s1, s2, s3, s4, s5, s6];
}

// One of four sentences, picked mechanically (spec section 7). The writer never
// chooses; the pattern does.
// How the plan should be described: against what is due to date while the week is
// still open, against the full target only once it has closed.
function planPhrase(facts) {
  const n = facts.postsLive;
  const hasCalendar = Number.isFinite(facts.postsPlannedToDate) && Number.isFinite(facts.daysObserved) && Number.isFinite(facts.daysTotal);
  if (facts.windowComplete || !hasCalendar) return `${n} of ${facts.postsPlanned} planned AI posts`;
  const due = facts.postsPlannedToDate;
  const left = Math.max(0, facts.daysTotal - facts.daysObserved);
  return `${n} AI posts so far against the ${due} due by day ${facts.daysObserved} of ${facts.daysTotal}, with ${left} day${left === 1 ? '' : 's'} still to run`;
}

// What the run actually did about failures. A sentence may only claim "zero recorded
// failures" when a source counted them; with no source it says so instead.
function failurePhrase(facts) {
  const n = facts.failures;
  if (n === null || n === undefined) return 'the failure count needs a publish-record source';
  if (n === 0) return 'zero recorded failures';
  return `${n} recorded publish failure${n === 1 ? '' : 's'}`;
}

// What the run actually read for search, named precisely. A snapshot is not the API, and
// saying "could not read Search Console at all" while quoting numbers from a capture is a
// document contradicting itself.
function searchClause(facts) {
  const through = facts.finalThrough;
  const win = facts.searchWindow;
  const span = win && win[0] && win[1] ? `${win[0]} to ${win[1]}` : null;
  if (facts.searchSource === 'api') {
    return through
      ? `the live Search Console API's final data ends ${through}`
      : 'the live Search Console API returned no finalised day inside the week';
  }
  if (facts.searchSource === 'snapshot') {
    const when = facts.searchCapturedAt ? fmtIst(facts.searchCapturedAt) : 'an earlier run';
    const covered = span ? ` covering ${span}` : '';
    return `this build read Search Console from a capture taken ${when}${covered}, not the live API${through ? `, and that capture's final data ends ${through}` : ', and the capture holds no finalised day inside the week'}`;
  }
  return 'this build could not read Search Console at all';
}

function pickVerdict(signals, facts) {
  const by = Object.fromEntries(signals.map((s) => [s.id, s]));
  const n = facts.postsLive;
  const target = facts.postsPlanned;
  const indexed = facts.indexed;
  const known = facts.knownToGoogle;

  if (by.S1.pass === false) {
    return {
      code: 'PIPELINE_FAILED',
      sentence: `The pipeline did not run clean: ${planPhrase(facts)}, ${failurePhrase(facts)}. Nothing below can be read as a result about Google until that is fixed.`,
    };
  }
  const unjudgeable = ['S2', 'S3', 'S6'].some((id) => by[id].pass === null);
  if (unjudgeable) {
    return {
      code: 'NOT_YET_MEASURABLE',
      sentence: `The week was too early to answer the question. Publishing worked (${n} AI posts, ${failurePhrase(facts)}), but ${searchClause(facts)}, so the reporting window does not yet cover the week. A new property can take up to a week before it reports. The report is a baseline: it states what was measured and marks search visibility as not yet measurable, rather than promising a date for it.`,
    };
  }
  if (by.S2.pass === false || by.S3.pass === false || by.S6.pass === false) {
    const cause = by.S3.pass === false
      ? `Google has indexed none of the ${n} posts by day 7 and no impressions are reported`
      : by.S2.pass === false
        ? 'Google has not discovered all the post URLs'
        : 'the quality floor is not met on the published posts';
    return {
      code: 'MEASURABLE_MIXED',
      sentence: `The pipeline ran (${planPhrase(facts)}, ${failurePhrase(facts)}), but ${cause}. ${['S2', 'S3', 'S6'].filter((id) => by[id].pass === false).join(', ')} fail; S1 passes.`,
    };
  }
  if (by.S3.pass === false) {
    return { code: 'MEASURABLE_NEGATIVE', sentence: `Publishing worked, but Google crawled and declined to index ${n - indexed} of ${n} posts.` };
  }
  if (by.S4 && by.S4.pass === false) {
    return {
      code: 'MEASURABLE_NO_VISIBILITY',
      sentence: `Publishing worked: ${n} posts went out on schedule and Google indexed ${indexed} of them. But across seven finalised days of Search Console data, nobody found the blog - zero impressions, zero clicks. That is a result, not a missing number. Search Console can lag two to three days, and the lag does not change a zero measured over a full finalised week.`,
    };
  }
  return {
    code: 'MEASURABLE',
    sentence: `Publishing through Blogsmith did what it can control: ${n} posts went out on schedule with valid markup and working links, Google fetched the sitemap and indexed ${indexed} of them by day 7${by.S4 && by.S4.pass === true ? `, and search visibility cleared the floor: ${by.S4.evidence}` : ''}.`,
  };
}

// ---------------------------------------------------------------------------
// Platform changes per day, from `git log --date=iso`.

function changesByDay(gitLog, since, until) {
  const rows = [];
  for (const line of String(gitLog || '').split('\n')) {
    const m = line.match(/^([0-9a-f]{7,})\|([^|]+)\|(.*)$/);
    if (!m) continue;
    const day = istDay(m[2].trim());
    if (!day || !inWindow(m[2].trim(), since, until)) continue;
    rows.push({ sha: m[1], at: m[2].trim(), day, subject: m[3] });
  }
  const byDay = new Map();
  for (const r of rows) {
    if (!byDay.has(r.day)) byDay.set(r.day, []);
    byDay.get(r.day).push(r);
  }
  return [...byDay.entries()]
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([day, commits]) => ({ day, commits: commits.sort((a, b) => a.at.localeCompare(b.at)) }));
}

// ---------------------------------------------------------------------------
// "What is still broken": a fixed checklist, each item a pass/fail with the evidence
// that produced it. Nothing here is an opinion; each row names what was read.

function brokenChecks({ posts, pages, sitemap, coverage, ledger, tests }) {
  const out = [];
  const verified = posts.filter((p) => p.page && !p.page.unverified);
  const unverified = posts.filter((p) => p.page && p.page.unverified);
  const dupCanonical = verified.filter((p) => (p.page.canonicalCount || 0) > 1);
  out.push({
    item: 'Duplicate canonical tags on a post page',
    ok: dupCanonical.length === 0,
    status: verified.length ? STATUS.MEASURED : STATUS.NO_SOURCE,
    evidence: verified.length
      ? `${dupCanonical.length} of ${verified.length} pages carry more than one rel=canonical${unverified.length ? `; ${unverified.length} page(s) could not be fetched and were not checked` : ''}`
      : 'no post page could be fetched',
  });

  const missingOg = verified.filter((p) => !p.page.ogImage);
  out.push({
    item: 'og:image on every post page',
    ok: missingOg.length === 0,
    status: verified.length ? STATUS.MEASURED : STATUS.NO_SOURCE,
    evidence: verified.length
      ? `${missingOg.length} of ${verified.length} pages have no og:image${unverified.length ? `; ${unverified.length} page(s) not checked` : ''}`
      : 'no post page could be fetched',
  });

  const noAlt = posts.filter((p) => p.images > 0 && p.imagesWithAlt < p.images);
  const noImage = posts.filter((p) => p.images === 0);
  out.push({
    item: 'Every post has an image, and every image has alt text',
    ok: noAlt.length === 0 && noImage.length === 0,
    status: posts.length ? STATUS.MEASURED : STATUS.NO_SOURCE,
    evidence: `${noImage.length} post(s) with no image, ${noAlt.length} post(s) with an image missing alt text, of ${posts.length}`,
  });

  const thin = posts.filter((p) => p.internalLinksOut < 2);
  out.push({
    item: 'At least 2 internal links per post',
    ok: thin.length === 0,
    status: posts.length ? STATUS.MEASURED : STATUS.NO_SOURCE,
    evidence: thin.length ? `${thin.length} of ${posts.length} posts link to fewer than 2 other posts` : `all ${posts.length} posts link to 2 or more`,
  });

  const orphans = posts.filter((p) => p.internalLinksIn === 0 && (p.relatedLinksIn || 0) === 0);
  const articleOrphans = posts.filter((p) => p.internalLinksIn === 0);
  out.push({
    item: 'No orphan posts (every post is linked from another)',
    ok: orphans.length === 0,
    status: posts.length ? STATUS.MEASURED : STATUS.NO_SOURCE,
    evidence: `${orphans.length} of ${posts.length} posts are linked from neither another article nor the injected related block; ${articleOrphans.length} are not linked from any article body`,
  });

  out.push({
    item: 'Every post URL is in sitemap.xml',
    ok: sitemap && sitemap.missingFromSitemap ? sitemap.missingFromSitemap.length === 0 : false,
    status: sitemap && sitemap.urls ? STATUS.MEASURED : STATUS.NO_SOURCE,
    evidence: sitemap && sitemap.urls
      ? `${sitemap.missingFromSitemap.length} post URL(s) missing from the sitemap; ${sitemap.urls.length} URL(s) listed`
      : 'sitemap not read',
  });

  out.push({
    item: 'Pages are in a submitted sitemap',
    ok: Boolean(sitemap && sitemap.pagesSitemap && sitemap.pagesSitemap.urls && sitemap.pagesSitemap.urls.length),
    status: sitemap && sitemap.pagesSitemap ? STATUS.MEASURED : STATUS.NO_SOURCE,
    evidence: sitemap && sitemap.pagesSitemap
      ? `${sitemap.pagesSitemap.urls.length} page URL(s) listed in sitemap-pages.xml; Google-side submission status needs Search Console`
      : 'sitemap-pages.xml not read',
  });

  out.push({
    item: 'The publish ledger is recording publishes',
    ok: Boolean(ledger && ledger.rows && ledger.rows.length),
    status: ledger && ledger.available ? STATUS.MEASURED : STATUS.NO_SOURCE,
    evidence: ledger && ledger.available
      ? `${ledger.rows.length} ledger row(s) for the window`
      : 'no ledger source available to this build (no SQLite copy, no Blob token, no ledger.csv)',
  });

  out.push({
    item: 'Search Console index state readable for every post URL',
    ok: Boolean(coverage && coverage.indexed !== null),
    status: coverage && coverage.indexed !== null ? STATUS.MEASURED : STATUS.NO_SOURCE,
    evidence: coverage && coverage.indexed !== null
      ? `${coverage.inspected} URL(s) inspected`
      : 'no URL Inspection snapshot available to this build',
  });

  out.push({
    item: 'Test suite passes at the commit the report describes',
    ok: tests ? tests.failed === 0 : false,
    status: tests ? STATUS.MEASURED : STATUS.NO_SOURCE,
    evidence: tests ? `${tests.passed} passing, ${tests.failed} failing at ${tests.commit}` : 'tests not run for this build',
  });

  return out;
}

// Per-day cadence against the 2-a-day plan (spec M2).

function cadence(posts, since, until, perDay = 2) {
  const days = [];
  const start = new Date(`${since}T00:00:00+05:30`);
  for (let d = new Date(start); ; d.setUTCDate(d.getUTCDate() + 1)) {
    const day = istDay(d.toISOString());
    if (!day || day > until) break;
    days.push(day);
    if (days.length > 40) break;
  }
  const counts = new Map(days.map((d) => [d, 0]));
  const others = new Map(days.map((d) => [d, 0]));
  for (const p of posts) {
    const day = istDay(p.published);
    if (!counts.has(day)) continue;
    // The plan is two AI posts a day. A post in another lane is counted in its own
    // column: two posts on a day where one was the Nipah story is one AI post, and the
    // day has to say so rather than read as a filled slot.
    if (laneOf(p) === 'ai') counts.set(day, counts.get(day) + 1);
    else others.set(day, others.get(day) + 1);
  }
  return days.map((day) => ({ day, posts: counts.get(day), other: others.get(day), plan: perDay, met: counts.get(day) >= perDay }));
}

// ---------------------------------------------------------------------------
// The model.

function buildModel(input) {
  const {
    generatedAt, window: win, mode, blog, posts, pages, sitemap, pageviews, search, coverage,
    ledger, changes, tests, seo, sources, commit, launch, publishes, readers,
  } = input;

  const postsLive = posts.length;
  const days = win.complete ? 7 : null;
  const seoMean = seo && seo.mean !== null ? seo.mean : null;
  const internalLinksMin = posts.length ? Math.min(...posts.map((p) => p.internalLinksOut)) : null;
  const imagesWithAltAll = posts.length ? posts.every((p) => p.images > 0 && p.imagesWithAlt === p.images) : false;
  const impressions = search && search.dailyTotals ? search.dailyTotals.impressions : null;

  // The blog's standing lane is AI, but the week also carries one-off stories the owner
  // asked for in another lane. Count them separately so the report never calls every post
  // an AI-news post: the label is the source of truth, not the blog's habit. This is done
  // before the signals because the plan is measured on the AI lane alone.
  const lanes = { ai: [], other: [] };
  for (const post of posts) {
    const lane = laneOf(post);
    if (lane === 'ai') lanes.ai.push(post);
    else lanes.other.push({ ...post, lane });
  }
  lanes.aiCount = lanes.ai.length;
  lanes.otherCount = lanes.other.length;

  const daysObserved = cadence(posts, win.since, win.effectiveUntil).length;
  const signals = signalsFrom({
    posts, aiPosts: lanes.ai, plannedPerDay: 2, days: 7, daysObserved, windowComplete: win.complete,
    sitemap, coverage, seoMean, seoNote: seo && seo.note, internalLinksMin, imagesWithAltAll, impressions, search,
  });

  const verdict = pickVerdict(signals, {
    postsLive: lanes.aiCount,
    postsPlanned: days ? days * 2 : 7 * 2,
    // A mid-week count is not a shortfall against an end-of-week target: the plan owes
    // 2 posts a day, so on day 4 it owes 8 and has 4 days still to run.
    postsPlannedToDate: 2 * (daysObserved || 0),
    daysObserved: daysObserved || 0,
    daysTotal: days || 7,
    windowComplete: Boolean(win.complete),
    // A failure count is only a fact when a source counted it. The publish records are
    // the app's own record of every attempt, so they are preferred over the ledger.
    failures: publishes && publishes.available
      ? publishes.failed
      : (ledger && ledger.available ? ledger.failed : null),
    searchSource: search && search.source ? search.source : null,
    searchCapturedAt: search && search.capturedAt ? search.capturedAt : null,
    searchWindow: search && search.window ? search.window : null,
    indexed: coverage.indexed === null ? 0 : coverage.indexed,
    knownToGoogle: coverage.known,
    finalThrough: search && search.finalThrough,
  });

  const checks = brokenChecks({ posts, pages, sitemap, coverage, ledger, tests });

  // The launch: posts published before the plan window opened. They are published work
  // and belong in the blog-wide total, but the plan Gsh was given covers 13-19 December,
  // so they are shown on their own line and never counted toward the 14.
  const launchPosts = (launch || [])
    .map((p) => ({ title: p.title, url: p.url, published: p.published, lane: laneOf(p) }))
    .sort((a, b) => String(a.published).localeCompare(String(b.published)));

  return {
    meta: {
      title: 'AI Pulse: first week publishing through Blogsmith',
      subtitle: mode === 'dry-run'
        ? `Dry run, data through ${fmtIst(generatedAt)}`
        : `Report for 19 December 2026, generated ${fmtIst(generatedAt)}`,
      generatedAt,
      generatedAtIst: fmtIst(generatedAt),
      mode,
      window: win,
      blog,
      commit,
      sources,
      statusDefinitions: DEFINITIONS,
    },
    verdict,
    signals,
    posts,
    pages: pages || [],
    sitemap,
    pageviews,
    // The first-party reader counter. Its own block, never added to Blogger's
    // totals: the two count different things (see docs/read-measurement.md).
    readers: readers || { available: false, note: 'no reader-counter rollup in this build', metrics: [], perPost: [], coverageLine: '' },
    search,
    coverage,
    ledger,
    changes: changes || [],
    cadence: cadence(posts, win.since, win.effectiveUntil),
    tests,
    seo,
    checks,
    lanes,
    publishes: publishes || { available: false, total: 0, published: 0, failed: 0, note: 'no publish-record source in this build' },
    launch: launchPosts,
    launchCount: launchPosts.length,
    // Blog-wide total: the plan window plus the launch, which is what the blog itself
    // shows. The plan is measured on the window only.
    blogWideTotal: postsLive + launchPosts.length,
  };
}

module.exports = {
  IST, istDay, istParts, fmtIst, fmtPt, inWindow, laneOf,
  bodyMetrics, provenanceOf, splitBody, wordCount, rollupCoverage,
  signalsFrom, pickVerdict, changesByDay, brokenChecks, buildModel, rate, cadence,
  coverageNote, failurePhrase, searchClause,
};
