'use strict';
// The crawler- and feed-reader-facing surface of a live Blogger blog: robots.txt,
// the Atom and RSS feeds, sitemap.xml, sitemap-pages.xml, the favicon and touch
// icons, the error page, and the pagination links.
//
// Everything here is pure. The caller fetches the bytes (scripts/crawl-audit.mjs
// does that against the live blog) and hands them in, so the checks are testable
// without a network and reusable from a route.
//
// Rules encoded here, and where they come from:
//   - robots.txt matching: longest matching path wins, Allow beats Disallow on a
//     tie, `*` is a wildcard and a trailing `$` anchors the end. Google documents
//     this; a naive first-match-wins reader gets the wrong answer.
//   - Google's favicon requirement: square, and the size must be a multiple of
//     48px. A 32x32 .ico alone therefore never shows in search results.
//   - Atom/RSS: a reader needs a valid document, one entry per post, an absolute
//     alternate link per entry, and absolute URLs inside the content, because the
//     reader renders the content on its own domain.
//   - A paginated home page is served from `/search?updated-max=...`, so a
//     `Disallow: /search` rule silently cuts the crawler off from every post
//     older than the first page.

const ERROR = 'error';
const WARN = 'warn';
const OK = 'ok';
// Recorded when the check could not be made: neither a pass nor a failure.
const UNVERIFIED = 'unverified';

// The URL shape Blogger uses for "older posts". Every Blogger theme links to it.
const PAGINATION_PATH = '/search?updated-max=';
const FEED_PATH = '/feeds/posts/default';

function finding(id, level, detail, evidence) {
  return { id, level, detail, evidence: evidence || null };
}

// ---------------------------------------------------------------- robots.txt

function parseRobots(text) {
  const groups = [];
  const sitemaps = [];
  let current = null;
  let afterAgent = false;
  for (const rawLine of String(text == null ? '' : text).split(/\r?\n/)) {
    const line = rawLine.replace(/#.*$/, '').trim();
    if (!line) continue;
    const idx = line.indexOf(':');
    if (idx < 0) continue;
    const field = line.slice(0, idx).trim().toLowerCase();
    const value = line.slice(idx + 1).trim();
    if (field === 'user-agent') {
      if (!current || !afterAgent) {
        current = { agents: [], rules: [] };
        groups.push(current);
      }
      current.agents.push(value.toLowerCase());
      afterAgent = true;
      continue;
    }
    if (field === 'sitemap') {
      sitemaps.push(value);
      continue;
    }
    afterAgent = false;
    if (!current) {
      current = { agents: ['*'], rules: [] };
      groups.push(current);
    }
    if (field === 'allow' || field === 'disallow') {
      // "Disallow:" with an empty value is a no-op, not a block on everything.
      if (value === '') continue;
      current.rules.push({ type: field, path: value });
    }
  }
  return { groups, sitemaps };
}

function pathMatches(pattern, path) {
  if (!pattern) return false;
  let body = pattern;
  let anchored = false;
  if (body.endsWith('$')) {
    anchored = true;
    body = body.slice(0, -1);
  }
  const source = body
    .split('*')
    .map((part) => part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
    .join('.*');
  return new RegExp(`^${source}${anchored ? '$' : ''}`).test(path);
}

// Google picks one group: the one whose user-agent is the most specific match,
// and ignores every other group. Inside that group, the longest matching path
// wins, and the least restrictive rule wins a tie. Within a group the order of
// the lines does not matter.
function rulesFor(parsed, agent) {
  const want = String(agent || '*').toLowerCase();
  let best = null;
  let bestLen = -1;
  for (const group of parsed.groups) {
    for (const ua of group.agents) {
      if (ua === '*') continue;
      if (want === ua || want.includes(ua)) {
        if (ua.length > bestLen) {
          best = group;
          bestLen = ua.length;
        }
      }
    }
  }
  if (best) return best.rules;
  for (const group of parsed.groups) {
    if (group.agents.includes('*')) return group.rules;
  }
  return [];
}

// Longest match wins; on a tie Allow wins. Returns the deciding rule so the
// report can quote it.
function ruleFor(parsed, path, agent) {
  const rules = rulesFor(parsed, agent);
  let best = null;
  for (const rule of rules) {
    if (!pathMatches(rule.path, path)) continue;
    if (!best) {
      best = rule;
      continue;
    }
    if (rule.path.length > best.path.length) best = rule;
    else if (rule.path.length === best.path.length && rule.type === 'allow') best = rule;
  }
  if (!best) return { allowed: true, rule: null };
  return { allowed: best.type === 'allow', rule: best };
}

function auditRobots(text, opts) {
  const options = opts || {};
  const parsed = parseRobots(text);
  const findings = [];
  const ruleCount = parsed.groups.reduce((n, g) => n + g.rules.length, 0);

  if (!String(text == null ? '' : text).trim()) {
    // An empty body is not proof that robots.txt is empty: the fetch may have been
    // blocked, redirected or truncated. Reporting it as a failure made a correct
    // robots.txt look broken this morning, and it also let the rules below pass for the
    // wrong reason, because an unparsed file allows everything. Unverified is the honest
    // reading, the same way a google.com/sorry response is treated.
    findings.push(finding('robots-present', UNVERIFIED,
      'robots.txt could not be read, so this audit proves nothing about it - the file may be correct',
      'GET /robots.txt returned no content'));
    for (const id of ['robots-parses', 'robots-allows-site', 'robots-allows-feed', 'robots-allows-pagination']) {
      findings.push(finding(id, UNVERIFIED, `${id} was not checked: robots.txt could not be read`, 'no body to parse'));
    }
    for (const sitemap of options.requiredSitemaps || []) {
      findings.push(finding(`robots-sitemap-${sitemap.split('/').pop()}`, UNVERIFIED,
        `${sitemap} could not be checked: robots.txt could not be read`, 'no body to parse'));
    }
    return { findings, parsed, unverified: true };
  }
  findings.push(finding('robots-parses', OK, `${parsed.groups.length} user-agent group(s), ${ruleCount} rule(s), ${parsed.sitemaps.length} sitemap line(s)`));

  const siteRule = ruleFor(parsed, '/', 'Googlebot');
  findings.push(siteRule.allowed
    ? finding('robots-allows-site', OK, 'the site root is crawlable', siteRule.rule ? `${siteRule.rule.type}: ${siteRule.rule.path}` : 'no matching rule')
    : finding('robots-allows-site', ERROR, 'robots.txt blocks the site root', `${siteRule.rule.type}: ${siteRule.rule.path}`));

  const feedRule = ruleFor(parsed, options.feedPath || FEED_PATH, 'Googlebot');
  findings.push(feedRule.allowed
    ? finding('robots-allows-feed', OK, 'the post feed is crawlable', feedRule.rule ? `${feedRule.rule.type}: ${feedRule.rule.path}` : 'no matching rule')
    : finding('robots-allows-feed', ERROR, 'robots.txt blocks the post feed, so feed readers and syndicators cannot fetch it', `${feedRule.rule.type}: ${feedRule.rule.path}`));

  // The pagination trap. Blogger serves page 2 onward from /search?updated-max=...
  const paginationPath = options.paginationPath || PAGINATION_PATH;
  const pagerRule = ruleFor(parsed, paginationPath, 'Googlebot');
  findings.push(pagerRule.allowed
    ? finding('robots-allows-pagination', OK, 'the older-posts pagination URLs are crawlable', pagerRule.rule ? `${pagerRule.rule.type}: ${pagerRule.rule.path}` : 'no matching rule')
    : finding(
      'robots-allows-pagination',
      ERROR,
      'robots.txt blocks the older-posts pagination URL, so a crawler cannot follow the blog\'s own pagination. Older posts then depend on some other internal path, such as an all-posts or hub page. Add an Allow line longer than the Disallow that covers /search.',
      `${pagerRule.rule.type}: ${pagerRule.rule.path} blocks ${paginationPath}`,
    ));

  const required = options.requiredSitemaps || [];
  for (const sitemap of required) {
    const declared = parsed.sitemaps.some((line) => line.replace(/\/$/, '') === sitemap.replace(/\/$/, ''));
    findings.push(declared
      ? finding(`robots-sitemap-${sitemap.split('/').pop()}`, OK, `${sitemap} is declared in robots.txt`)
      : finding(`robots-sitemap-${sitemap.split('/').pop()}`, ERROR, `${sitemap} is not declared in robots.txt, so it is only found if someone submits it by hand`, `sitemap lines: ${parsed.sitemaps.join(', ') || '(none)'}`));
  }
  for (const line of parsed.sitemaps) {
    if (!/^https?:\/\//i.test(line)) {
      findings.push(finding('robots-sitemap-absolute', ERROR, `a Sitemap line is not an absolute URL: ${line}`));
    }
  }
  return { findings, parsed };
}

// --------------------------------------------------------------- XML health

// A pragmatic well-formedness check, not a conforming parser: it validates tag
// nesting, one root element, and that every & is a character or entity
// reference. Enough to catch a feed or sitemap a reader would reject, without
// pulling in a dependency. Feed and sitemap bodies escape their HTML, so a raw
// `>` inside an attribute value does not occur in practice.
function xmlProblems(xml) {
  const source = String(xml == null ? '' : xml);
  const problems = [];
  if (!source.trim()) return [{ offset: 0, message: 'empty document' }];
  const stack = [];
  let roots = 0;
  let i = 0;
  const entity = /^&(#\d+|#x[0-9a-fA-F]+|[a-zA-Z][a-zA-Z0-9._-]*);/;

  const checkText = (text, at) => {
    let idx = text.indexOf('&');
    while (idx >= 0) {
      if (!entity.test(text.slice(idx))) {
        problems.push({ offset: at + idx, message: `unescaped & at ${at + idx}` });
        return;
      }
      idx = text.indexOf('&', idx + 1);
    }
  };

  while (i < source.length && problems.length < 6) {
    const lt = source.indexOf('<', i);
    if (lt < 0) {
      checkText(source.slice(i), i);
      break;
    }
    checkText(source.slice(i, lt), i);
    if (source.startsWith('<?', lt)) {
      const end = source.indexOf('?>', lt);
      if (end < 0) { problems.push({ offset: lt, message: 'unterminated processing instruction' }); break; }
      i = end + 2;
      continue;
    }
    if (source.startsWith('<!--', lt)) {
      const end = source.indexOf('-->', lt);
      if (end < 0) { problems.push({ offset: lt, message: 'unterminated comment' }); break; }
      i = end + 3;
      continue;
    }
    if (source.startsWith('<![CDATA[', lt)) {
      const end = source.indexOf(']]>', lt);
      if (end < 0) { problems.push({ offset: lt, message: 'unterminated CDATA section' }); break; }
      i = end + 3;
      continue;
    }
    if (source.startsWith('<!', lt)) {
      const end = source.indexOf('>', lt);
      if (end < 0) { problems.push({ offset: lt, message: 'unterminated declaration' }); break; }
      i = end + 1;
      continue;
    }
    const gt = source.indexOf('>', lt);
    if (gt < 0) { problems.push({ offset: lt, message: 'unterminated tag' }); break; }
    const raw = source.slice(lt, gt + 1);
    if (raw.startsWith('</')) {
      const name = raw.slice(2, -1).trim().split(/\s/)[0];
      const open = stack.pop();
      if (!open) problems.push({ offset: lt, message: `</${name}> with nothing open` });
      else if (open !== name) problems.push({ offset: lt, message: `</${name}> closes <${open}>` });
      if (!stack.length) roots += 1;
    } else {
      const selfClosing = raw.endsWith('/>');
      const name = raw.slice(1, selfClosing ? -2 : -1).trim().split(/\s/)[0];
      if (!name) problems.push({ offset: lt, message: 'tag with no name' });
      else if (selfClosing) { if (!stack.length) roots += 1; }
      else stack.push(name);
    }
    i = gt + 1;
  }
  if (stack.length) problems.push({ offset: source.length, message: `unclosed <${stack[stack.length - 1]}>` });
  if (roots > 1) problems.push({ offset: 0, message: 'more than one root element' });
  return problems;
}

// -------------------------------------------------------------------- feeds

function attrsOf(tag) {
  const attrs = {};
  const re = /([a-zA-Z_:][-a-zA-Z0-9_:.]*)\s*=\s*("([^"]*)"|'([^']*)')/g;
  let m;
  while ((m = re.exec(tag))) attrs[m[1].toLowerCase()] = m[3] != null ? m[3] : m[4];
  return attrs;
}

function tagsNamed(xml, name) {
  const out = [];
  const re = new RegExp(`<${name}(\\s[^>]*)?>`, 'g');
  let m;
  while ((m = re.exec(xml))) out.push({ tag: m[0], attrs: attrsOf(m[0]) });
  return out;
}

function firstText(xml, name) {
  const re = new RegExp(`<${name}(\\s[^>]*)?>([\\s\\S]*?)</${name}>`);
  const m = re.exec(xml);
  return m ? m[2] : null;
}

function absolute(url) {
  return /^https?:\/\//i.test(String(url || ''));
}

function feedSummary(xml) {
  const source = String(xml == null ? '' : xml);
  const kind = /<rss[\s>]/.test(source) ? 'rss' : /<feed[\s>]/.test(source) ? 'atom' : 'unknown';
  const entries = [];
  if (kind === 'atom') {
    const parts = [];
    const re = /<entry(\s[^>]*)?>/g;
    let m;
    while ((m = re.exec(source))) parts.push(source.slice(m.index, source.indexOf('</entry>', m.index) + 8));
    for (const part of parts) {
      const links = tagsNamed(part, 'link');
      const alternate = links.find((l) => (l.attrs.rel || 'alternate') === 'alternate');
      const content = firstText(part, 'content');
      const summary = firstText(part, 'summary');
      entries.push({
        id: firstText(part, 'id'),
        title: firstText(part, 'title'),
        link: alternate ? alternate.attrs.href : null,
        contentLength: content ? content.length : 0,
        summaryLength: summary ? summary.length : 0,
      });
    }
  } else if (kind === 'rss') {
    const parts = [];
    const re = /<item(\s[^>]*)?>/g;
    let m;
    while ((m = re.exec(source))) parts.push(source.slice(m.index, source.indexOf('</item>', m.index) + 7));
    for (const part of parts) {
      const description = firstText(part, 'description');
      entries.push({
        id: firstText(part, 'guid'),
        title: firstText(part, 'title'),
        link: firstText(part, 'link'),
        contentLength: description ? description.length : 0,
        summaryLength: 0,
      });
    }
  }
  const totalResults = firstText(source, 'openSearch:totalResults');
  // RSS keeps the blog description on the channel, so read only the part before
  // the first item; an item's own description is not the feed's.
  const channelPart = kind === 'rss' ? source.slice(0, Math.max(0, source.indexOf('<item'))) : source;
  const subtitle = kind === 'atom' ? firstText(source, 'subtitle') : firstText(channelPart, 'description');
  return {
    kind,
    entries,
    totalResults: totalResults == null ? null : Number(totalResults),
    subtitle: subtitle == null ? '' : subtitle.trim(),
  };
}

function auditFeed(xml, opts) {
  const options = opts || {};
  const label = options.label || 'feed';
  const findings = [];
  const problems = xmlProblems(xml);
  if (problems.length) {
    findings.push(finding(`${label}-well-formed`, ERROR, `${label} is not well formed: ${problems[0].message}`, `first problem at offset ${problems[0].offset}`));
    return { findings, summary: feedSummary(xml) };
  }
  findings.push(finding(`${label}-well-formed`, OK, `${label} parses as XML`));

  const summary = feedSummary(xml);
  if (summary.kind === 'unknown') {
    findings.push(finding(`${label}-kind`, ERROR, `${label} is neither an Atom feed nor an RSS document`));
    return { findings, summary };
  }
  findings.push(finding(`${label}-kind`, OK, `serves ${summary.kind === 'atom' ? 'Atom' : 'RSS 2.0'}`));

  const expect = options.expectEntries;
  if (typeof expect === 'number') {
    const ok = summary.entries.length === expect;
    findings.push(finding(
      `${label}-entry-count`,
      ok ? OK : WARN,
      ok
        ? `${summary.entries.length} entries, matching the ${expect} post URL(s) in sitemap.xml`
        : `${summary.entries.length} entries but sitemap.xml lists ${expect} post URL(s); a reader sees a different set of posts than a crawler`,
      summary.totalResults == null ? null : `openSearch:totalResults=${summary.totalResults}`,
    ));
  } else {
    findings.push(finding(`${label}-entry-count`, OK, `${summary.entries.length} entries`));
  }

  const noContent = summary.entries.filter((e) => !e.contentLength);
  const minChars = typeof options.minContentChars === 'number' ? options.minContentChars : 500;
  const thin = summary.entries.filter((e) => e.contentLength && e.contentLength < minChars);
  if (noContent.length === summary.entries.length && summary.entries.length) {
    findings.push(finding(`${label}-full-content`, WARN, `no entry carries full content; a reader shows only a summary or a link`, `${summary.entries.length} entries, none with content`));
  } else if (noContent.length) {
    findings.push(finding(`${label}-full-content`, ERROR, `${noContent.length} of ${summary.entries.length} entries carry no content`, noContent.slice(0, 3).map((e) => (e.title || '(untitled)').slice(0, 60)).join(' | ')));
  } else if (thin.length) {
    findings.push(finding(`${label}-full-content`, WARN, `${thin.length} entries carry less than ${minChars} characters of content`, thin.slice(0, 3).map((e) => `${(e.title || '').slice(0, 40)}: ${e.contentLength}`).join(' | ')));
  } else {
    findings.push(finding(`${label}-full-content`, OK, `every entry carries full content (${summary.entries.length} entries)`));
  }

  findings.push(summary.subtitle
    ? finding(`${label}-subtitle`, OK, 'the feed carries a description', summary.subtitle.slice(0, 120))
    : finding(`${label}-subtitle`, WARN, 'the feed carries no description, so a reader lists the blog with a blank line where its description belongs; set the blog description in Blogger settings', 'feed-level subtitle/description is empty'));

  const missingLinks = summary.entries.filter((e) => !absolute(e.link));
  findings.push(missingLinks.length
    ? finding(`${label}-entry-links`, ERROR, `${missingLinks.length} entries have no absolute alternate link, so a reader cannot link back to the post`, missingLinks[0].link || '(none)')
    : finding(`${label}-entry-links`, OK, 'every entry has an absolute alternate link'));

  const ids = summary.entries.map((e) => e.id).filter(Boolean);
  const dupes = ids.length - new Set(ids).size;
  const links = summary.entries.map((e) => e.link).filter(Boolean);
  const dupeLinks = links.length - new Set(links).size;
  findings.push(dupes || dupeLinks
    ? finding(`${label}-unique-entries`, ERROR, `${dupes} duplicate entry id(s), ${dupeLinks} duplicate link(s); readers will show the same post twice`, null)
    : finding(`${label}-unique-entries`, OK, 'no duplicate entry ids or links'));

  const source = String(xml || '');
  const relative = [];
  const re = /(?:href|src)=&quot;([^&]*?)&quot;|(?:href|src)="([^"]*?)"/g;
  let m;
  while ((m = re.exec(source))) {
    const url = m[1] || m[2] || '';
    if (url && !absolute(url) && !url.startsWith('#') && !url.startsWith('mailto:')) relative.push(url);
  }
  findings.push(relative.length
    ? finding(`${label}-absolute-urls`, ERROR, `${relative.length} relative URL(s) inside entry content break in a reader, which renders the content on its own domain`, relative.slice(0, 3).join(' | '))
    : finding(`${label}-absolute-urls`, OK, 'every URL inside entry content is absolute'));

  return { findings, summary };
}

// ----------------------------------------------------------------- sitemaps

function sitemapSummary(xml) {
  const source = String(xml == null ? '' : xml);
  const kind = /<sitemapindex[\s>]/.test(source) ? 'sitemapindex' : /<urlset[\s>]/.test(source) ? 'urlset' : 'unknown';
  const urls = [];
  const re = /<url>([\s\S]*?)<\/url>/g;
  let m;
  while ((m = re.exec(source))) {
    urls.push({ loc: firstText(m[1], 'loc'), lastmod: firstText(m[1], 'lastmod') });
  }
  const children = [];
  const cre = /<sitemap>([\s\S]*?)<\/sitemap>/g;
  while ((m = cre.exec(source))) children.push({ loc: firstText(m[1], 'loc'), lastmod: firstText(m[1], 'lastmod') });
  return { kind, urls, children };
}

function originOf(url) {
  const m = /^https?:\/\/([^/]+)/i.exec(String(url || ''));
  return m ? m[1].toLowerCase() : null;
}

function auditSitemap(xml, opts) {
  const options = opts || {};
  const label = options.label || 'sitemap';
  const base = options.base || '';
  const findings = [];
  const problems = xmlProblems(xml);
  if (problems.length) {
    findings.push(finding(`${label}-well-formed`, ERROR, `${label} is not well formed: ${problems[0].message}`, `first problem at offset ${problems[0].offset}`));
    return { findings, summary: sitemapSummary(xml) };
  }
  findings.push(finding(`${label}-well-formed`, OK, `${label} parses as XML`));

  const summary = sitemapSummary(xml);
  if (summary.kind === 'unknown') {
    findings.push(finding(`${label}-kind`, ERROR, `${label} is neither a urlset nor a sitemap index`));
    return { findings, summary };
  }
  const listed = summary.kind === 'urlset' ? summary.urls : summary.children;
  findings.push(finding(`${label}-url-count`, OK, `${listed.length} URL(s) listed (${summary.kind})`));

  if (options.expectMin && listed.length < options.expectMin) {
    findings.push(finding(`${label}-url-count`, WARN, `${label} lists ${listed.length} URL(s) but the feed has ${options.expectMin}; some posts are only discoverable through the feed`, null));
  }

  const baseOrigin = originOf(base);
  const offOrigin = listed.filter((u) => baseOrigin && originOf(u.loc) && originOf(u.loc) !== baseOrigin);
  findings.push(offOrigin.length
    ? finding(`${label}-same-origin`, ERROR, `${offOrigin.length} URL(s) point at another host, which this sitemap cannot speak for`, offOrigin[0].loc)
    : finding(`${label}-same-origin`, OK, 'every URL is on the blog\'s own host'));

  const noLastmod = listed.filter((u) => !u.lastmod);
  findings.push(noLastmod.length
    ? finding(`${label}-lastmod`, WARN, `${noLastmod.length} URL(s) have no lastmod`, null)
    : finding(`${label}-lastmod`, OK, 'every URL has a lastmod'));

  if (Array.isArray(options.statuses) && options.statuses.length) {
    const broken = options.statuses.filter((s) => typeof s.status === 'number' && s.status >= 400);
    const redirected = options.statuses.filter((s) => typeof s.status === 'number' && s.status >= 300 && s.status < 400 && !s.throttled);
    const throttled = options.statuses.filter((s) => s.throttled);
    const unverified = options.statuses.filter((s) => typeof s.status !== 'number');
    if (broken.length) {
      findings.push(finding(`${label}-status`, ERROR, `${broken.length} listed URL(s) return 4xx/5xx`, broken.slice(0, 3).map((s) => `${s.status} ${s.url}`).join(' | ')));
    } else if (redirected.length) {
      findings.push(finding(`${label}-status`, ERROR, `${redirected.length} listed URL(s) redirect instead of resolving; a sitemap should list final URLs`, redirected.slice(0, 3).map((s) => `${s.status} ${s.url}`).join(' | ')));
    } else if (throttled.length || unverified.length) {
      findings.push(finding(`${label}-status`, WARN, `${throttled.length + unverified.length} of ${options.statuses.length} URL(s) could not be checked, so their status is unknown`, throttled.length ? 'the host answered with a bot-check page, not the page' : null));
    } else {
      findings.push(finding(`${label}-status`, OK, `all ${options.statuses.length} listed URL(s) resolve with 200`));
    }
  }
  return { findings, summary };
}

// -------------------------------------------------------------------- icons

function icoSizes(buffer) {
  const buf = buffer;
  if (!buf || buf.length < 6) return [];
  if (buf[0] !== 0 || buf[1] !== 0 || buf[2] !== 1 || buf[3] !== 0) return [];
  const count = buf.readUInt16LE(4);
  const out = [];
  for (let i = 0; i < count; i += 1) {
    const at = 6 + i * 16;
    if (at + 16 > buf.length) break;
    out.push({ width: buf[at] || 256, height: buf[at + 1] || 256, bpp: buf.readUInt16LE(at + 6) });
  }
  return out;
}

function iconLinks(html) {
  const out = [];
  const re = /<link\b[^>]*>/gi;
  let m;
  while ((m = re.exec(String(html || '')))) {
    const attrs = attrsOf(m[0]);
    const rel = String(attrs.rel || '').toLowerCase();
    if (!rel) continue;
    if (rel.includes('icon') || rel.includes('apple-touch') || rel === 'mask-icon') {
      out.push({ rel, href: attrs.href || '', sizes: attrs.sizes || '', type: attrs.type || '', tag: m[0] });
    }
  }
  return out;
}

function parseSizes(value) {
  return String(value || '')
    .split(/\s+/)
    .map((s) => /^(\d+)x(\d+)$/i.exec(s))
    .filter(Boolean)
    .map((m) => ({ width: Number(m[1]), height: Number(m[2]) }));
}

// Google's favicon rule, read from the live doc 2026-12-15
// (https://developers.google.com/search/docs/appearance/favicon-in-search,
// updated 2026-10-27): the icon must be square and at least 8x8px, and Google
// recommends one larger than 48x48px. The older "multiple of 48px" wording is
// gone, so this check no longer demands it: a small icon is reported as below the
// recommendation, not as ineligible. The href may point at another host.
function auditIcons(html, opts) {
  const options = opts || {};
  const recommended = options.recommendedMin || 48;
  const hardMin = options.hardMin || 8;
  const findings = [];
  const links = iconLinks(html);
  if (!links.length) {
    findings.push(finding('icons-present', ERROR, 'no rel=icon link in the head, so browsers fall back to /favicon.ico'));
    return { findings, links };
  }
  findings.push(finding('icons-present', OK, `${links.length} icon link(s) in the head`, links.map((l) => `${l.rel}${l.sizes ? ` ${l.sizes}` : ''}`).join(', ')));

  const declared = links
    .filter((l) => !l.rel.includes('apple-touch'))
    .flatMap((l) => parseSizes(l.sizes).map((s) => ({ ...s, href: l.href })));
  const ico = Array.isArray(options.icoSizes) ? options.icoSizes : [];
  const all = declared.concat(ico.map((s) => ({ width: s.width, height: s.height, href: '/favicon.ico' })));
  const squares = all.filter((s) => s.width === s.height && s.width >= hardMin);
  const largest = squares.reduce((best, s) => (!best || s.width > best.width ? s : best), null);
  const listed = all.length ? all.map((s) => `${s.width}x${s.height} ${s.href}`).join(' | ') : 'no icon sizes declared and /favicon.ico could not be parsed';

  if (!squares.length) {
    findings.push(finding('icons-google-eligible', ERROR, `no square icon at ${hardMin}px or larger, so the site is not eligible for a favicon in Google search results`, listed));
  } else if (largest.width <= recommended) {
    findings.push(finding('icons-google-eligible', WARN, `the largest square icon is ${largest.width}x${largest.height}; eligible, but below the larger-than-${recommended}x${recommended} Google recommends, and small enough to look soft wherever it is scaled up`, listed));
  } else {
    findings.push(finding('icons-google-eligible', OK, `a ${largest.width}x${largest.height} square icon meets Google's rule and its size recommendation`, listed));
  }

  const touch = links.filter((l) => l.rel.includes('apple-touch'));
  findings.push(touch.length
    ? finding('icons-apple-touch', OK, `apple-touch-icon declared${touch[0].sizes ? ` (${touch[0].sizes})` : ''}`, touch[0].href)
    : finding('icons-apple-touch', WARN, 'no apple-touch-icon, so an iOS home-screen bookmark falls back to a page screenshot', null));

  if (ico.length) {
    findings.push(finding('icons-ico-sizes', OK, `/favicon.ico holds ${ico.map((s) => `${s.width}x${s.height}`).join(', ')}`, null));
  }
  return { findings, links };
}

// --------------------------------------------------------------- error page

function auditErrorPage(status, html, opts) {
  const options = opts || {};
  const findings = [];
  const body = String(html || '');
  findings.push(status === 404
    ? finding('error-real-404', OK, 'a missing URL returns a real 404 status')
    : finding('error-real-404', ERROR, `a missing URL returns ${status}; a soft 200 with content is indexed as a page`, null));

  const homeUrl = options.homeUrl || '/';
  const homeOrigin = originOf(homeUrl);
  const anchors = [];
  const re = /<a\b[^>]*href=("([^"]*)"|'([^']*)')[^>]*>/gi;
  let m;
  while ((m = re.exec(body))) anchors.push(m[2] != null ? m[2] : m[3]);
  const back = anchors.some((href) => {
    if (!href) return false;
    if (href === '/' || href === homeUrl) return true;
    return homeOrigin ? originOf(href) === homeOrigin && /^https?:\/\/[^/]+\/?$/.test(href) : false;
  });
  const hasSearch = /<input\b[^>]*(type=("|')?(search|text))[^>]*>/i.test(body);
  findings.push(back || hasSearch
    ? finding('error-way-back', OK, back ? 'the error page links back to the blog' : 'the error page offers a search box')
    : finding('error-way-back', WARN, 'the error page offers no link home and no search box, so a reader who lands there is stuck', null));

  const noindex = /<meta\b[^>]*name=("|')robots("|')[^>]*noindex/i.test(body);
  findings.push(noindex
    ? finding('error-noindex', OK, 'the error page is marked noindex')
    : finding('error-noindex', WARN, 'the error page carries no noindex; the 404 status is what keeps it out of the index, so this only matters if the status ever changes', null));

  return { findings };
}

// --------------------------------------------------------------- pagination

function decodeAmp(href) {
  return String(href || '').replace(/&amp;/g, '&');
}

function olderPostLink(html) {
  const re = /<a\b[^>]*href=("([^"]*)"|'([^']*)')[^>]*>/gi;
  let m;
  const candidates = [];
  while ((m = re.exec(String(html || '')))) {
    const href = m[2] != null ? m[2] : m[3];
    const tag = m[0];
    if (/blog-pager-older|older-link/i.test(tag) || /updated-max=/.test(href || '') || /rel=("|')next("|')/i.test(tag)) {
      candidates.push(decodeAmp(href));
    }
  }
  return candidates;
}

function newerPostLink(html) {
  const re = /<a\b[^>]*href=("([^"]*)"|'([^']*)')[^>]*>/gi;
  let m;
  const candidates = [];
  while ((m = re.exec(String(html || '')))) {
    const href = m[2] != null ? m[2] : m[3];
    const tag = m[0];
    if (/blog-pager-newer|newer-link/i.test(tag) || /rel=("|')prev(ious)?("|')/i.test(tag)) candidates.push(decodeAmp(href));
  }
  return candidates;
}

function headRelLinks(html) {
  const head = String(html || '').split(/<\/head>/i)[0];
  const out = { next: null, prev: null };
  const re = /<link\b[^>]*>/gi;
  let m;
  while ((m = re.exec(head))) {
    const attrs = attrsOf(m[0]);
    const rel = String(attrs.rel || '').toLowerCase();
    if (rel === 'next') out.next = attrs.href || '';
    if (rel === 'prev' || rel === 'previous') out.prev = attrs.href || '';
  }
  return out;
}

function auditPagination(input) {
  const options = input || {};
  const findings = [];
  const home = String(options.homeHtml || '');
  const second = String(options.secondHtml || '');
  const robotsText = options.robotsText;

  const older = olderPostLink(home);
  findings.push(older.length
    ? finding('pagination-older-link', OK, 'the home page links to older posts', older[0])
    : finding('pagination-older-link', ERROR, 'the home page has no link to older posts, so posts beyond the first page are only reachable from the sitemap', null));

  if (second) {
    const newer = newerPostLink(second);
    findings.push(newer.length
      ? finding('pagination-newer-link', OK, 'a paginated page links back to newer posts', newer[0])
      : finding('pagination-newer-link', WARN, 'a paginated page has no link back to newer posts; a reader there can only leave through the logo', null));
  }

  const rel = headRelLinks(home);
  findings.push(rel.next || rel.prev
    ? finding('pagination-head-rel', OK, `head carries ${[rel.prev ? 'rel=prev' : null, rel.next ? 'rel=next' : null].filter(Boolean).join(' and ')}`)
    : finding('pagination-head-rel', WARN, 'no rel=next or rel=prev in the head; search engines no longer use them for indexing, but other crawlers and readers do', null));

  if (robotsText != null && older.length) {
    const parsed = parseRobots(robotsText);
    const path = older[0] ? older[0].replace(/^https?:\/\/[^/]+/i, '') : PAGINATION_PATH;
    const rule = ruleFor(parsed, path, 'Googlebot');
    findings.push(rule.allowed
      ? finding('pagination-crawlable', OK, 'the older-posts URL is crawlable', path)
      : finding('pagination-crawlable', ERROR, `the older-posts link points at a URL robots.txt blocks (${rule.rule.type}: ${rule.rule.path}); the pagination route is a dead end for a crawler, so older posts are only reachable through whatever else links to them`, path));
  }
  return { findings };
}

// ------------------------------------------------------------- autodiscovery

function auditAutodiscovery(html) {
  const findings = [];
  const links = [];
  const head = String(html || '').split(/<\/head>/i)[0];
  const re = /<link\b[^>]*>/gi;
  let m;
  while ((m = re.exec(head))) {
    const attrs = attrsOf(m[0]);
    if (String(attrs.rel || '').toLowerCase() !== 'alternate') continue;
    const type = String(attrs.type || '').toLowerCase();
    if (type.includes('atom') || type.includes('rss')) links.push(attrs);
  }
  const atom = links.filter((l) => String(l.type).includes('atom'));
  const rss = links.filter((l) => String(l.type).includes('rss'));
  for (const [kind, list] of [['atom', atom], ['rss', rss]]) {
    if (!list.length) {
      findings.push(finding(`autodiscovery-${kind}`, kind === 'atom' ? WARN : WARN, `no ${kind} autodiscovery link in the head`, null));
      continue;
    }
    const bad = list.filter((l) => !absolute(l.href));
    findings.push(bad.length
      ? finding(`autodiscovery-${kind}`, ERROR, `the ${kind} autodiscovery link is not absolute`, bad[0].href)
      : finding(`autodiscovery-${kind}`, OK, `${kind} autodiscovery link present`, list[0].href));
  }
  return { findings, links };
}

// ------------------------------------------------------------------ roll-up

function auditSurface(input) {
  const data = input || {};
  const findings = [];
  const push = (result) => { if (result && result.findings) findings.push(...result.findings); };
  const expect = data.expectEntries;

  if (data.robots != null) push(auditRobots(data.robots, data.robotsOptions));
  if (data.feedAtom != null) push(auditFeed(data.feedAtom, { label: 'atom', expectEntries: expect }));
  if (data.feedRss != null) push(auditFeed(data.feedRss, { label: 'rss', expectEntries: expect }));
  if (data.sitemap != null) {
    push(auditSitemap(data.sitemap, { label: 'sitemap', base: data.base, statuses: data.sitemapStatuses }));
  }
  if (data.pagesSitemap != null) {
    push(auditSitemap(data.pagesSitemap, { label: 'sitemap-pages', base: data.base, statuses: data.pagesStatuses }));
  }
  if (data.homeHtml != null) push(auditAutodiscovery(data.homeHtml));
  if (data.homeHtml != null) push(auditIcons(data.homeHtml, { icoSizes: data.icoSizes, recommendedMin: data.recommendedMin }));
  if (data.homeHtml != null) push(auditPagination({ homeHtml: data.homeHtml, secondHtml: data.secondHtml, robotsText: data.robots }));
  if (data.errorPage) push(auditErrorPage(data.errorPage.status, data.errorPage.html, { homeUrl: data.base }));

  const counts = { error: 0, warn: 0, ok: 0 };
  for (const f of findings) counts[f.level] = (counts[f.level] || 0) + 1;
  return { findings, counts };
}

module.exports = {
  ERROR,
  WARN,
  OK,
  PAGINATION_PATH,
  FEED_PATH,
  parseRobots,
  pathMatches,
  rulesFor,
  ruleFor,
  auditRobots,
  xmlProblems,
  feedSummary,
  auditFeed,
  sitemapSummary,
  auditSitemap,
  icoSizes,
  iconLinks,
  auditIcons,
  auditErrorPage,
  auditPagination,
  auditAutodiscovery,
  auditSurface,
  olderPostLink,
  newerPostLink,
  headRelLinks,
};
