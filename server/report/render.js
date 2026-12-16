'use strict';
// Rendering for the day-7 performance report: one model in, Markdown and CSV out.
//
// The template never decides whether a number may be printed; that decision belongs
// to the status on the metric (see status.js). This file only lays the model out.

const { STATUS, DEFINITIONS, formatMetric } = require('./status');
const { fmtIst, fmtPt, coverageNote } = require('./assemble');

const dash = '—';

function mdCell(value) {
  const s = value === null || value === undefined ? dash : String(value);
  return s.replace(/\|/g, '\\|').replace(/\n+/g, ' ');
}

function table(columns, rows) {
  if (!rows.length) return '';
  const head = `| ${columns.map((c) => c.label).join(' | ')} |`;
  const sep = `| ${columns.map((c) => (c.align === 'right' ? '---:' : '---')).join(' | ')} |`;
  const body = rows.map((r) => `| ${columns.map((c) => mdCell(typeof c.value === 'function' ? c.value(r) : r[c.key])).join(' | ')} |`);
  return [head, sep, ...body].join('\n');
}

function metricsBlock(metrics) {
  return metrics.map((m) => `- ${formatMetric(m)}`).join('\n');
}

// Coverage line above every table (spec rule 2).
function coverageLine(text) {
  return text ? `*${text}*` : '';
}

function renderMarkdown(model) {
  const L = [];
  const m = model.meta;
  const win = m.window;

  L.push(`# ${m.title}`);
  L.push('');
  L.push(`**${m.subtitle}**`);
  L.push('');
  L.push(`Plan window: **${win.since} to ${win.until}** (IST), two AI posts a day for seven days. ${win.complete ? 'The week is closed.' : `This run ends at ${m.generatedAtIst}; days after that are not in it.`}`);
  if (win.launchSince) {
    L.push('');
    L.push(`Posts published ${win.launchSince} (the launch) are counted separately as a baseline, not as plan progress. The plan covers the seven days from ${win.since}.`);
  }
  L.push('');
  if (m.mode === 'dry-run') {
    L.push('> **This is a dry run.** It exercises the whole pipeline with the data available today so the 19 December run is a rerun, not a first attempt. Every figure below carries a status saying how much it is worth; anything this build could not reach says so instead of showing a zero.');
    L.push('');
  }
  L.push(`Blog: ${m.blog.url}${m.blog.name ? ` ("${m.blog.name}")` : ''}. App: https://blogsmith-app.vercel.app. Repo commit: \`${m.commit.sha}\` (${m.commit.subject}, ${fmtIst(m.commit.date)}).`);
  L.push('');

  // ---- status key
  L.push('## How to read the numbers');
  L.push('');
  L.push('Every figure carries one status. A missing number is never rendered as `0`.');
  L.push('');
  L.push(table(
    [{ label: 'Status', key: 'status' }, { label: 'Meaning', key: 'meaning' }],
    DEFINITIONS.map(([status, meaning]) => ({ status: `\`${status}\``, meaning })),
  ));
  L.push('');

  // ---- 1. verdict
  L.push('## 1. The verdict');
  L.push('');
  L.push(`**${model.verdict.sentence}**`);
  L.push('');
  // The plan is AI-lane posts: a one-off in another lane is published work, but it is not
  // a slot filled, and the sentence has to count the same thing the rubric does.
  const live = model.lanes ? model.lanes.aiCount : model.posts.length;
  const daysIn = (model.cadence || []).length;
  const planned = win.complete ? 14 : null;
  // Mid-week this states what is done and what is left; only a closed week is measured
  // against the full target.
  const planLine = win.complete
    ? `${live} AI posts live through Blogsmith in the window, of ${planned} planned`
    : `${live} AI posts live so far, against the ${2 * daysIn} due by day ${daysIn} of 7, with ${Math.max(0, 7 - daysIn)} day${Math.max(0, 7 - daysIn) === 1 ? '' : 's'} still to run`;
  const failureTail = model.publishes && model.publishes.available
    ? `, ${model.publishes.failed} recorded publish failure${model.publishes.failed === 1 ? '' : 's'} across ${model.publishes.total} attempt${model.publishes.total === 1 ? '' : 's'}`
    : (model.ledger && model.ledger.available ? `, ${model.ledger.failed} recorded failures` : '; failure count needs the publish records');
  L.push(`1. **What ran:** ${planLine}${failureTail}.`);
  L.push(`2. **What Google did:** ${model.sitemap && model.sitemap.fetchedByGoogle !== undefined ? (model.sitemap.fetchedByGoogle ? `sitemap fetched ${model.sitemap.lastDownloaded}` : 'sitemap never fetched') : 'sitemap fetch state not available to this build'}; ${model.coverage.indexed !== null ? `${model.coverage.known} of ${model.coverage.total} post URLs known to Google, ${model.coverage.indexed} indexed` : 'index state needs Search Console URL Inspection'}; ${model.search && model.search.dailyTotals ? `${formatMetric(model.search.dailyTotals.impressions)}` : 'impressions not available to this build'}.`);
  L.push(`3. **What that means:** verdict code \`${model.verdict.code}\`, from the rubric below, chosen by the pattern and not by the writer.`);
  const imp = model.search && model.search.dailyTotals ? model.search.dailyTotals.impressions : null;
  const impValue = imp && typeof imp.value === 'number' ? imp.value : null;
  const finalDays = Array.isArray(model.search && model.search.daily)
    ? model.search.daily.filter((d) => d.status === 'measured').length
    : 0;
  const s4 = (model.signals || []).find((x) => x.id === 'S4');
  let unknown;
  if (!model.search) {
    unknown = 'Search Console performance and index data were not reachable from this build; the 19 December run must read them with the app token or the daily snapshots';
  } else if (finalDays >= 7 && impValue === 0) {
    // The week is covered and the answer is nothing. Saying "not knowable yet" here
    // would be the report hiding behind its own caveat.
    unknown = `nothing on the search side is still pending: seven finalised days are in, and they contain zero impressions. Search Console can lag two to three days, and that lag does not turn a measured zero into an unknown`;
  } else if (finalDays >= 7) {
    unknown = `seven finalised days are in: ${impValue} impression${impValue === 1 ? '' : 's'} over the week${s4 && s4.pass === null ? ', under the visibility floor, so it cannot carry a verdict either way' : ''}. This report does not put a date on when Google will start reporting more, because nothing establishes one`;
  } else {
    // Say which source this run actually read, and what it covered. A capture is not the
    // API, and a document that says "could not read Search Console" while quoting numbers
    // from it is arguing with itself.
    const win = Array.isArray(model.search.window) && model.search.window[0] ? model.search.window : null;
    const src = model.search.source === 'snapshot'
      ? `a capture taken ${model.search.capturedAt ? fmtIst(model.search.capturedAt) : 'earlier'}${win ? ` covering ${win[0]} to ${win[1]}` : ''}, not the live API`
      : `the live Search Console API read ${fmtIst(model.search.capturedAt || m.generatedAt)}`;
    const provisionalDays = (model.search.daily || []).filter((d) => d.status === 'partial').length;
    const captured = impValue === null || impValue === 0
      ? 'no impressions in the data captured to date'
      : `${impValue} impression${impValue === 1 ? '' : 's'} captured to date${provisionalDays ? `, of which ${provisionalDays} day(s) are still provisional` : ''}`;
    unknown = `This run read ${src}: ${captured}, and final data ends ${model.search.finalThrough || 'before the window'}, so the week is not yet covered. Search visibility is not yet measurable. This report does not put a date on when Google will start reporting, because nothing establishes one`;
  }
  L.push(`4. **What is not knowable yet:** ${unknown}.`);
  L.push('');

  // ---- 2. what we published
  L.push('## 2. What we published');
  L.push('');
  L.push(coverageLine(`Source: ${model.postsSource}. Publish times from the blog's own record, converted to IST with the Pacific time in brackets.`));
  L.push('');
  if (model.publishes && model.publishes.available) {
    L.push(`**Publish records:** ${model.publishes.total} attempt${model.publishes.total === 1 ? '' : 's'} recorded for this window, ${model.publishes.published} published, ${model.publishes.failed} failed. "Score at publish" is the app's own SEO score at the moment of publishing, with the focus keyword it used; "Re-scored now" is the same analyzer run again over the published HTML today. They are different measurements and are never averaged together. One thing separates them beyond time: the at-publish run scored a search description typed into the editor, and Blogger does not store that description, so the re-score runs without one and loses those points. A drop of a few points between the two columns is that, not the post getting worse.`);
    L.push('');
  }
  if (model.lanes && model.lanes.otherCount) {
    const others = model.lanes.other.map((p) => `${p.title} (${p.lane})`).join('; ');
    L.push(`**Scope:** ${model.lanes.aiCount} post${model.lanes.aiCount === 1 ? '' : 's'} in the AI lane, counted by the blog's own AI label, plus ${model.lanes.otherCount} one-off ${model.lanes.otherCount === 1 ? 'story' : 'stories'} in another lane: ${others}. The AI-lane count is the number the plan is judged against; the one-offs are listed here so nothing is quietly counted as AI news.`);
    L.push('');
  }
  if (model.launchCount) {
    const launchList = model.launch.map((p) => `${fmtIst(p.published)}: ${p.title}`).join('; ');
    L.push(`**Launch baseline:** ${model.launchCount} post${model.launchCount === 1 ? '' : 's'} published on ${win.launchSince}, before the plan window opened, listed so the blog-wide total is honest: ${launchList}. They are not counted toward the 14.`);
    L.push('');
    L.push(`Blog-wide total including the launch: ${model.blogWideTotal} posts. Inside the plan window: ${model.posts.length}, of which ${model.lanes ? model.lanes.aiCount : model.posts.length} are in the AI lane.`);
    L.push('');
  }
  L.push(table([
    { label: '#', value: (r) => r.n },
    { label: 'Published', value: (r) => `${fmtIst(r.published)} (${fmtPt(r.published)})` },
    { label: 'Title', value: (r) => r.title },
    { label: 'Link', value: (r) => r.url },
    { label: 'Words', value: (r) => r.words, align: 'right' },
    { label: 'Images / with alt', value: (r) => `${r.images} / ${r.imagesWithAlt}`, align: 'right' },
    { label: 'Links out / in (article)', value: (r) => `${r.internalLinksOut} / ${r.internalLinksIn}`, align: 'right' },
    { label: 'Links in injected block', value: (r) => (r.relatedBlockLinks === undefined ? dash : r.relatedBlockLinks), align: 'right' },
    { label: 'H2 / H3', value: (r) => `${r.headings.h2} / ${r.headings.h3}`, align: 'right' },
    { label: 'Score at publish', value: (r) => (r.seoScoreAtPublish === null || r.seoScoreAtPublish === undefined ? dash : r.seoScoreAtPublish), align: 'right' },
    { label: 'Re-scored now', value: (r) => (r.seoScore === null || r.seoScore === undefined ? dash : r.seoScore), align: 'right' },
    { label: 'Focus keyword', value: (r) => (r.focusKeyword === null || r.focusKeyword === undefined ? dash : r.focusKeyword) },
    { label: 'Via Blogsmith', value: (r) => r.provenance },
  ], model.posts.map((p, i) => ({ ...p, n: i + 1 }))));
  L.push('');
  const words = model.posts.map((p) => p.words).sort((a, b) => a - b);
  const median = words.length ? (words.length % 2 ? words[(words.length - 1) / 2] : Math.round((words[words.length / 2 - 1] + words[words.length / 2]) / 2)) : null;
  L.push(`Counts computed from the rows: ${model.posts.length} posts, ${words.reduce((a, b) => a + b, 0)} words total, median ${median} words, ${model.posts.reduce((a, p) => a + p.images, 0)} images, ${model.posts.reduce((a, p) => a + p.internalLinksOut, 0)} internal links out.`);
  L.push('');
  if (model.posts.length) {
    const seoLine = model.seo && model.seo.mean !== null
      ? `Re-scored with the app's own analyzer (\`server/seo/analyzer.js\`) against the published HTML: mean ${model.seo.mean}, lowest ${model.seo.min}, highest ${model.seo.max}, over ${model.seo.scored} post(s) with a recorded focus keyword.`
      : `No re-scored SEO figure: ${(model.seo && model.seo.note) || 'not computed in this build'}.`;
    L.push(seoLine);
    const related = model.posts.reduce((a, p) => a + (p.relatedBlockLinks || 0), 0);
    L.push(`Internal links in the article bodies: ${model.posts.reduce((a, p) => a + p.internalLinksOut, 0)}. The injected related-reading block adds ${related} more; the graph the writer controls is the first number.`);
    L.push('');
  }
  if (model.pages && model.pages.length) {
    L.push(`**Pages** (separate from posts, different endpoint and sitemap): ${model.pages.map((p) => `${p.title} (${p.url})`).join('; ')}.`);
    L.push('');
  }

  // ---- 3. how Google found it
  L.push('## 3. How Google found it');
  L.push('');
  L.push('### Sitemap');
  L.push('');
  if (model.sitemap && model.sitemap.rows && model.sitemap.rows.length) {
    L.push(table([
      { label: 'Path', value: (r) => r.path },
      { label: 'Submitted', value: (r) => (r.lastSubmitted ? fmtIst(r.lastSubmitted) : dash) },
      { label: 'Last downloaded', value: (r) => (r.lastDownloaded ? fmtIst(r.lastDownloaded) : 'never') },
      { label: 'Pending', value: (r) => (r.isPending ? 'yes' : 'no') },
      { label: 'URLs submitted', value: (r) => (r.submitted === undefined ? dash : r.submitted), align: 'right' },
      { label: 'URLs indexed', value: (r) => (r.indexed === undefined ? `${dash} (absent is not 0)` : r.indexed), align: 'right' },
    ], model.sitemap.rows));
  } else {
    L.push(`Sitemap status from Search Console is not in this build (${model.sitemap && model.sitemap.note ? model.sitemap.note : 'no snapshot'}). What the sitemap itself lists was read directly from the blog:`);
    L.push('');
    if (model.sitemap) {
      L.push(metricsBlock([
        { label: 'sitemap.xml URLs', value: model.sitemap.urls ? model.sitemap.urls.length : 0, status: model.sitemap.urls ? STATUS.MEASURED : STATUS.NO_SOURCE, source: 'live fetch' },
        { label: 'sitemap-pages.xml URLs', value: model.sitemap.pagesSitemap && model.sitemap.pagesSitemap.urls ? model.sitemap.pagesSitemap.urls.length : 0, status: model.sitemap.pagesSitemap && model.sitemap.pagesSitemap.urls ? STATUS.MEASURED : STATUS.NO_SOURCE, source: 'live fetch' },
        { label: 'Post URLs missing from sitemap.xml', value: model.sitemap.missingFromSitemap ? model.sitemap.missingFromSitemap.length : null, status: model.sitemap.urls ? STATUS.MEASURED : STATUS.NO_SOURCE, source: 'set comparison' },
      ]));
    }
  }
  L.push('');
  if (model.sitemap && model.sitemap.rows && model.sitemap.rows.length && model.coverage.indexed !== null) {
    // Two numbers about indexation come from two different places, and they routinely
    // disagree: the sitemap row is Google's own count for the sitemap file, the roll-up
    // is per-URL inspection. Printing both without saying which to trust is how a report
    // ends up contradicting itself.
    const submitted = model.sitemap.rows.reduce((a, r) => a + (r.submitted || 0), 0);
    const sitemapIndexed = model.sitemap.rows.reduce((a, r) => a + (r.indexed || 0), 0);
    L.push(`**The two index numbers do not come from the same place.** The sitemap rows above report ${submitted} URL(s) submitted and ${sitemapIndexed} indexed: that is Google's own count for the sitemap file, and for a Blogger sitemap it is frequently left at 0 or omitted. The per-URL inspection below is the measurement this report uses: ${model.coverage.indexed} of ${model.coverage.inspected} inspected URL(s) are "Submitted and indexed". Where they disagree, the inspection wins.`);
    L.push('');
  }
  L.push('### Index state per URL');
  L.push('');
  if (model.coverage.indexed !== null) {
    L.push(coverageLine(model.coverage.coverageLine));
    L.push('');
    L.push(table([
      { label: 'URL', value: (r) => r.url },
      { label: 'Coverage state (verbatim)', value: (r) => r.coverageState || 'not reported' },
      { label: 'What it means', value: (r) => coverageNote(r.coverageState) },
      { label: 'Last crawl', value: (r) => (r.lastCrawlTime ? fmtIst(r.lastCrawlTime) : 'never crawled') },
      { label: 'Serves now', value: (r) => r.liveStatus || 'not checked' },
      { label: 'Google canonical', value: (r) => r.googleCanonical || dash },
      { label: 'Declared canonical', value: (r) => r.userCanonical || dash },
      { label: 'Rich results', value: (r) => r.richResults || dash },
    ], model.coverage.rows));
    L.push('');
    L.push(`Roll-up: ${model.coverage.rollup.map((r) => `${r.count} × "${r.state}"`).join('; ')}.`);
  } else {
    L.push(`URL Inspection data is not in this build (${model.coverage.note}). Without it the report cannot say whether Google indexed anything, and it will not guess.`);
    L.push('');
    L.push('What can be said from the pages themselves, read live:');
    L.push('');
    L.push(table([
      { label: 'URL', value: (r) => r.url },
      { label: 'rel=canonical tags', value: (r) => (r.page && !r.page.unverified ? r.page.canonicalCount : 'not checked'), align: 'right' },
      { label: 'Canonical is the post URL', value: (r) => (r.page && !r.page.unverified ? (r.page.canonicalIsSelf ? 'yes' : `no (${r.page.canonical || 'none'})`) : 'not checked') },
      { label: 'og:image', value: (r) => (r.page && !r.page.unverified ? (r.page.ogImage ? 'present' : 'missing') : 'not checked') },
      { label: 'JSON-LD types', value: (r) => (r.jsonLdTypes || []).join(', ') },
    ], model.posts.filter((p) => p.page)));
  }
  L.push('');

  // ---- 4. search
  L.push('## 4. What search showed');
  L.push('');
  if (model.search && model.search.available) {
    L.push(coverageLine(model.search.coverageLine));
    L.push('');
    L.push(metricsBlock(model.search.headline));
    L.push('');
    if (model.search.daily.length) {
      L.push(table([
        { label: 'Date', value: (r) => r.date },
        { label: 'Impressions', value: (r) => r.impressions, align: 'right' },
        { label: 'Clicks', value: (r) => r.clicks, align: 'right' },
        { label: 'CTR', value: (r) => r.ctr, align: 'right' },
        { label: 'Position', value: (r) => r.position, align: 'right' },
        { label: 'Status', value: (r) => r.status },
      ], model.search.daily));
    } else {
      L.push('No daily rows returned for the window. An empty result is not a zero until the period is final; the final-data call is the cross-check.');
    }
    L.push('');
    for (const block of model.search.extra || []) {
      L.push(`**${block.title}.** ${block.sentence}`);
      L.push('');
    }
  } else {
    L.push(`Search Console performance data is not in this build (${(model.search && model.search.note) || 'no snapshot file and no API token'}). Impressions and clicks therefore show as \`${STATUS.NO_SOURCE}\`, not as 0.`);
    L.push('');
    L.push('The 19 December run reads them from `data/sc-snapshots.jsonl` (written daily by `scripts/sc-snapshot.js`) or straight from the Search Console API with the app token, and labels 17-18 December `partial (fresh)` from `dataState: all`.');
    L.push('');
  }

  // ---- 5. who read it
  L.push('## 5. Who read it');
  L.push('');
  if (model.pageviews && model.pageviews.available) {
    L.push(metricsBlock(model.pageviews.metrics));
    // Blogger's total is every URL on the blog, not reads of posts: on 15 December 91 of
    // its 223 pageviews were on pages that are not posts (the AI hub alone had 9). Saying
    // it once, here, is what stops the number being read as readership.
    L.push('');
    L.push('This total counts every URL on the blog, not reads of posts: page loads of the home page, the hubs, the About and Contact pages and the archive are all in it. On 15 December, 91 of the 223 were on pages that are not posts, 9 of them on the AI hub alone. It is not a readership number and the report does not treat it as one.');
  } else {
    L.push(`Blogger pageview totals are not in this build (${(model.pageviews && model.pageviews.note) || 'no API token'}). The API needs the blog's OAuth grant; the per-post and per-day numbers exist only in the Stats UI and come from the daily capture ledger.`);
  }
  L.push('');
  const readers = model.readers;
  if (readers && readers.available) {
    L.push(coverageLine(readers.coverageLine));
    L.push('');
    L.push(metricsBlock(readers.metrics));
    L.push('');
    if (readers.perPost && readers.perPost.length) {
      L.push(table([
        { label: 'Post', value: (r) => r.title || r.path },
        { label: 'Views', value: (r) => r.views, align: 'right' },
        { label: 'Readers', value: (r) => r.readers, align: 'right' },
        { label: 'Last view (IST)', value: (r) => (r.lastAt ? fmtIst(r.lastAt) : dash) },
        { label: 'Status', value: (r) => r.status || '' },
      ], readers.perPost));
      L.push('');
      L.push('A dash in the views column is not a zero: this build cannot tell a post nobody opened from a post that carries no beacon, and rule 1 forbids printing one as the other.');
    } else {
      L.push('The counter has no views in this window. That is a real zero only for a post that carries the beacon.');
    }
  } else {
    L.push(`Per-post readers are \`${STATUS.NO_SOURCE}\` in this build (${(readers && readers.note) || 'no counter rollup was passed'}). Blogger's API cannot answer this question: it returns three fixed pageview totals and nothing per post or per day.`);
  }
  L.push('');
  L.push('What the counter cannot see: a reader with JavaScript off, a reader inside a feed reader, and anyone who read a post published before the beacon shipped. It counts a browser, not a person, so one reader on two devices counts twice and a returning reader counts once a day.');
  L.push('');

  // ---- 6. pipeline
  L.push("## 6. What Blogsmith's own pipeline did");
  L.push('');
  if (model.ledger && model.ledger.available) {
    L.push(metricsBlock(model.ledger.metrics));
  } else {
    L.push(`The publish ledger is not in this build (${(model.ledger && model.ledger.note) || 'no ledger source'}). SEO score at publish, focus keyword, click-to-live time and failures are therefore \`${STATUS.NO_SOURCE}\` for this run. The live blog gives the publish times and the post bodies; it does not give what the app knew when it published.`);
  }
  L.push('');
  if (model.cadence && model.cadence.length) {
    L.push('AI posts per day against the 2-a-day plan (a post in another lane is shown in its own column and does not fill a slot):');
    L.push('');
    L.push(table([
      { label: 'Day (IST)', value: (r) => r.day },
      { label: 'AI posts', value: (r) => r.posts, align: 'right' },
      { label: 'Other lane', value: (r) => r.other, align: 'right' },
      { label: 'Plan', value: (r) => r.plan, align: 'right' },
      { label: 'Met', value: (r) => (r.met ? 'yes' : 'no') },
    ], model.cadence));
    L.push('');
  }
  if (model.publishes && model.publishes.available) {
    const scores = model.publishes.rows.map((r) => r.seo_score).filter((v) => v !== null && v !== undefined && v !== '').map(Number);
    L.push(metricsBlock([
      { label: 'Publish attempts, window', value: model.publishes.total, status: STATUS.MEASURED, source: 'publishes table' },
      { label: 'Published', value: model.publishes.published, status: STATUS.MEASURED, source: 'publishes table, status=published, not a dry run' },
      { label: 'Failed', value: model.publishes.failed, status: STATUS.MEASURED, source: 'publishes table, status=failed' },
      { label: 'Mean SEO at publish', value: scores.length ? Math.round((scores.reduce((a, b) => a + b, 0) / scores.length) * 10) / 10 : null, status: scores.length ? STATUS.MEASURED : STATUS.NO_DATA, source: 'publishes table, seo_score' },
    ]));
    L.push('');
  }
  L.push(metricsBlock([
    { label: 'Posts published', value: model.posts.length, status: model.posts.length ? STATUS.MEASURED : STATUS.NO_SOURCE, source: model.postsSource },
    { label: 'Mean re-scored SEO', value: model.seo ? model.seo.mean : null, status: model.seo && model.seo.mean !== null ? STATUS.MEASURED : STATUS.NO_SOURCE, source: 'server/seo/analyzer.js over published HTML' },
    { label: 'Internal links per post (minimum)', value: model.posts.length ? Math.min(...model.posts.map((p) => p.internalLinksOut)) : null, status: model.posts.length ? STATUS.MEASURED : STATUS.NO_SOURCE, source: 'body HTML' },
    { label: 'Images with alt text', value: `${model.posts.reduce((a, p) => a + p.imagesWithAlt, 0)} of ${model.posts.reduce((a, p) => a + p.images, 0)}`, status: model.posts.length ? STATUS.MEASURED : STATUS.NO_SOURCE, source: 'body HTML' },
  ]));
  L.push('');

  // ---- 7. platform changes
  L.push('## 7. What changed in the platform, day by day');
  L.push('');
  L.push(coverageLine(`Source: \`git log\` on the repo at \`${model.meta.commit.sha}\`, grouped by IST day.`));
  L.push('');
  if (model.changes.length) {
    for (const day of model.changes) {
      L.push(`**${day.day}** (${day.commits.length} commit${day.commits.length === 1 ? '' : 's'})`);
      L.push('');
      for (const c of day.commits) L.push(`- \`${c.sha}\` ${c.subject}`);
      L.push('');
    }
  } else {
    L.push('No commits in the window.');
    L.push('');
  }

  // ---- 8. still broken
  L.push('## 8. What is still broken');
  L.push('');
  L.push(coverageLine('Each row names what was read. A row marked `no source` was not checked, which is different from checked and clean.'));
  L.push('');
  L.push(table([
    { label: 'Check', value: (r) => r.item },
    { label: 'State', value: (r) => (r.status === STATUS.NO_SOURCE ? 'not checked' : r.ok ? 'ok' : 'broken') },
    { label: 'Evidence', value: (r) => r.evidence },
  ], model.checks));
  L.push('');
  const broken = model.checks.filter((c) => c.status !== STATUS.NO_SOURCE && !c.ok);
  const unchecked = model.checks.filter((c) => c.status === STATUS.NO_SOURCE);
  L.push(`${broken.length} check(s) failing, ${unchecked.length} not checkable in this build.`);
  L.push('');

  // ---- 9. rubric
  L.push('## 9. The rubric, applied');
  L.push('');
  L.push('Thresholds were fixed before the data arrived so the conclusion cannot drift toward whatever the numbers turned out to be.');
  L.push('');
  L.push(table([
    { label: 'Signal', value: (r) => `${r.id} ${r.name}` },
    { label: 'Result', value: (r) => (r.pass === null ? 'not judgeable yet' : r.pass ? 'pass' : 'fail') },
    { label: 'Evidence', value: (r) => r.evidence },
  ], model.signals));
  L.push('');
  L.push(`Verdict code: \`${model.verdict.code}\`.`);
  L.push('');

  // ---- 10. next
  L.push('## 10. What happens next');
  L.push('');
  L.push('- **Search Console reporting:** this property is new. Google says a new property can take up to a week before it reports, with a two-to-three-day lag on top, so no date is promised here. What was captured is stated above with its own final and provisional dates; the daily snapshot will show impressions the day they first appear, and the next report reads them then.');
  L.push('- **26 December 2026:** day 14 of the blog. A later capture point for indexation and for the first query data, if Google is reporting by then.');
  L.push('- **9 January 2027:** day 28. Enough data for a per-post comparison, which is the first point at which "which kind of post works" is answerable.');
  L.push('');

  // ---- 11. method
  L.push('## 11. Method and limits');
  L.push('');
  L.push('- Blogger counts pageviews of all kinds; Search Console counts Google Search impressions and clicks after its own filtering; GA4 counts JavaScript sessions. They will never match, and this report never adds them together.');
  L.push('- Search Console performance data lags two to three days and a newly created property can take up to a week to report at all, so a seven-day-old blog is at the edge of having any search data.');
  L.push('- Blogger\'s pageview counter is not documented as filtering robots or the author\'s own visits, so treat it as an upper bound.');
  L.push('- No post carries its own search description. Blogger does not store the description the editor sends, and it does not generate one from the content: the 16 December post, published after the blog description was set, carries no `<meta name="description">` at all, and its `og:description` renders the blog description in full. So the description on every post in this report is the blog description, and that is the string a share card shows.');
  L.push('- Sample size is one week, one blog, no control group. A first week cannot separate Blogsmith\'s effect from the blog simply being new.');
  L.push('- Sources used in this build:');
  for (const s of model.meta.sources) {
    L.push(`  - \`${s.id}\` (${s.kind}): ${s.available ? 'available' : 'NOT AVAILABLE'} — ${s.detail}`);
  }
  L.push('');

  return L.join('\n');
}

// Per-post CSV, the attachment the report ships with (spec section 4.2 columns).
const CSV_COLUMNS = [
  ['n', '#'],
  ['publishedIst', 'published_ist'],
  ['publishedPt', 'published_pt'],
  ['title', 'title'],
  ['url', 'url'],
  ['words', 'words'],
  ['images', 'images'],
  ['imagesWithAlt', 'images_with_alt'],
  ['internalLinksOut', 'internal_links_out'],
  ['internalLinksIn', 'internal_links_in'],
  ['h2', 'h2'],
  ['h3', 'h3'],
  ['seoScore', 'seo_score_rescored'],
  ['focusKeyword', 'focus_keyword'],
  ['provenance', 'published_via_blogsmith'],
];

function csvCell(value) {
  if (value === null || value === undefined) return '';
  const s = String(value);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

function renderCsv(model) {
  const head = CSV_COLUMNS.map(([, name]) => name).join(',');
  const rows = model.posts.map((p, i) => {
    const flat = {
      ...p, n: i + 1, h2: p.headings.h2, h3: p.headings.h3,
      publishedIst: fmtIst(p.published), publishedPt: fmtPt(p.published),
    };
    return CSV_COLUMNS.map(([key]) => csvCell(flat[key])).join(',');
  });
  return [head, ...rows].join('\n');
}

module.exports = { renderMarkdown, renderCsv, table, CSV_COLUMNS };
