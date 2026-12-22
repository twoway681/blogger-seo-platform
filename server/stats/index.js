'use strict';
// Reader measurement for a .blogspot.com blog with no analytics of its own.
//
// Blogger's API answers three pageview totals and nothing else: no per post, no per
// day, no referrer, no country. This module is the first-party answer to that: a
// small inline beacon in the published post body reports one view to this app, the
// app stores it on Blob, and rollup() turns the stored batches into the numbers the
// day-7 report quotes. No third-party script, no account for the blog owner.
//
// Writes: record(buildEvent(...)) from the public /api/measure route.
// Reads:  rollup() for the API, scripts/stats-rollup.mjs and the weekly report.

const collector = require('./collector');
const snippet = require('./snippet');
const { rollup, empty, NOTE } = require('./rollup');
const blob = require('./blob');
const canary = require('./canary');

module.exports = {
  buildEvent: collector.buildEvent,
  record: collector.record,
  flush: collector.flush,
  status: collector.status,
  rollup,
  empty,
  NOTE,
  measureSnippet: snippet.measureSnippet,
  themeSnippet: snippet.themeSnippet,
  hasSnippet: snippet.hasSnippet,
  beaconEndpoints: snippet.beaconEndpoints,
  canary,
  MARKER: snippet.MARKER,
  THEME_MARKER: snippet.THEME_MARKER,
  storeEnabled: blob.enabled,
  __reset: collector.__reset,
  __setClient: blob.__setClient,
};
