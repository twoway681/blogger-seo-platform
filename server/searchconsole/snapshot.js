'use strict';
// The daily Search Console snapshot, run inside the app.
//
// Why it moved here: the script that used to do this held its own copy of the refresh
// token, in a file beside the repo. That file went stale on 12 December and the snapshot
// failed every night afterwards with `invalid_grant` while the app itself was publishing
// fine - the app's token was alive, the script's was dead. A token copied out of the app is
// a token that drifts from the app. So the app makes the calls, using the same token path
// every other Google call already uses, and the script only writes down what comes back.
//
// Search Console revises data for a few days after a query, so a fresh pull and a finalised
// pull are different facts. Both are captured, with the capture time and the data state, so
// a report can say which one a number came from.

const provider = require('./provider');

function isoDay(offset) {
  const d = new Date(Date.now() - offset * 86400000);
  return d.toISOString().slice(0, 10);
}

// The daily run stops at yesterday, the newest day Search Console has data for. A report
// run passes an explicit end date so its capture reaches the day of the report.
function windowBounds({ days = 3, end = null } = {}) {
  if (end) {
    const e = new Date(end + 'T00:00:00Z');
    const start = new Date(e.getTime() - (days - 1) * 86400000);
    return [start.toISOString().slice(0, 10), end];
  }
  return [isoDay(days), isoDay(1)];
}

async function postUrlsFromSitemap(sitemapUrl) {
  try {
    const res = await fetch(sitemapUrl);
    if (!res.ok) return [];
    const xml = await res.text();
    const urls = [];
    for (const m of xml.matchAll(/<loc>([^<]+)<\/loc>/g)) {
      const u = m[1].trim();
      if (/\/\d{4}\/\d{2}\//.test(u)) urls.push(u);
    }
    return urls;
  } catch (err) {
    return [];
  }
}

async function runSnapshot(user, siteUrl, { days = 3, end = null, saveTokens, sitemapUrl = null } = {}) {
  const capturedAt = new Date().toISOString();
  const rows = [];
  const [startDate, endDate] = windowBounds({ days, end });
  const site = siteUrl.endsWith('/') ? siteUrl : siteUrl + '/';

  // 1. Search analytics, both data states for the same window. A failure here is recorded
  // as a row rather than thrown, so one dead call does not cost the whole capture.
  for (const state of ['all', 'final']) {
    let status = 200;
    let error;
    let data = { rows: [] };
    try {
      data = await provider.queryPerformance(user, site, saveTokens, {
        startDate, endDate, dimensions: ['date', 'query', 'page'], rowLimit: 250, dataState: state,
      });
    } catch (err) {
      status = err.status || 502;
      error = err.message;
    }
    rows.push({ kind: 'searchAnalytics', dataState: state, capturedAt, window: [startDate, endDate], status, rows: (data && data.rows) || [], error });
  }

  // 2. The sitemaps Google has for the property.
  let sitemaps = [];
  try {
    const data = await provider.listSitemaps(user, site, saveTokens);
    sitemaps = (data && data.sitemap) || [];
    rows.push({ kind: 'sitemaps', capturedAt, status: 200, sitemaps });
  } catch (err) {
    rows.push({ kind: 'sitemaps', capturedAt, status: err.status || 502, sitemaps: [], error: err.message });
  }

  // 3. Index status for every post URL in the sitemap. The sitemaps list gives sitemap
  // URLs, not post URLs, so the sitemap itself is read for its <loc> entries.
  const urls = await postUrlsFromSitemap(sitemapUrl || site + 'sitemap.xml');
  for (const url of urls) {
    let status = 200;
    let error;
    let statusResult = {};
    try {
      const result = await provider.inspectUrl(user, site, url, saveTokens);
      statusResult = ((result && result.inspectionResult) || {}).indexStatusResult || {};
    } catch (err) {
      status = err.status || 502;
      error = err.message;
    }
    rows.push({
      kind: 'urlInspection', url, capturedAt, status,
      verdict: statusResult.verdict, coverageState: statusResult.coverageState, lastCrawlTime: statusResult.lastCrawlTime, error,
    });
  }

  return { capturedAt, window: [startDate, endDate], rows };
}

module.exports = { runSnapshot, windowBounds, postUrlsFromSitemap };
