'use strict';
// Turn the stored reader batches into the numbers a report can quote.
//
// Reads every batch object under read-stats/v1/ and aggregates: views, reader-days
// (distinct browser per day, summed across days - a cookieless counter cannot say
// "one person came back on Tuesday" without keeping an identifier, so it does not
// pretend to), per-post views, and the country / referrer / device split.

const blob = require('./blob');

const NOTE = "Blogsmith's own counter. A reader's browser has to run the beacon (no JavaScript, no count), bot and preview hits are excluded, a page opened with ?desk=1 (the desk checking its own post) is counted as a desk hit and not as a reader, and only posts published after the snippet shipped carry it.";

function empty({ since = null, until = null, note = '' } = {}) {
  return {
    available: false,
    generatedAt: new Date().toISOString(),
    window: { since, until },
    note,
    objects: 0,
    events: 0,
    totals: { views: 0, readers: 0, botHits: 0, deskHits: 0, countries: {}, referrers: {}, devices: {} },
    days: [],
    posts: [],
  };
}

function bump(target, key) {
  const k = key || 'unknown';
  target[k] = (target[k] || 0) + 1;
}

async function rollup({ since = null, until = null, maxObjects = 4000 } = {}) {
  if (!blob.enabled()) {
    return empty({ since, until, note: 'no Blob store is configured, so the counter has nowhere to write. Set MEASURE_BLOB_READ_WRITE_TOKEN (or the project\'s BLOB_READ_WRITE_TOKEN) on the deployment.' });
  }
  const objects = await blob.readAll(await blob.listAll(), { limit: maxObjects });
  const events = [];
  for (const obj of objects) {
    for (const ev of (obj && obj.events) || []) {
      if (!ev || !ev.p) continue;
      if (since && ev.day < since) continue;
      if (until && ev.day > until) continue;
      events.push(ev);
    }
  }

  const totals = { views: 0, readers: 0, botHits: 0, deskHits: 0, countries: {}, referrers: {}, devices: {} };
  const days = new Map();
  const posts = new Map();
  const readersByDay = new Map();

  for (const ev of events) {
    if (ev.b) { totals.botHits += 1; continue; }
    if (ev.k) { totals.deskHits += 1; continue; }
    totals.views += 1;
    bump(totals.countries, ev.c);
    bump(totals.referrers, ev.r || 'direct');
    bump(totals.devices, ev.d);

    const who = ev.u || ev.at;
    if (!readersByDay.has(ev.day)) readersByDay.set(ev.day, new Set());
    readersByDay.get(ev.day).add(who);

    if (!days.has(ev.day)) days.set(ev.day, { day: ev.day, views: 0, readers: 0 });
    days.get(ev.day).views += 1;

    const key = `${ev.h || ''}${ev.p}`;
    if (!posts.has(key)) {
      posts.set(key, { host: ev.h || '', path: ev.p, views: 0, readers: new Set(), firstAt: ev.at, lastAt: ev.at });
    }
    const post = posts.get(key);
    post.views += 1;
    post.readers.add(who);
    if (String(ev.at) < String(post.firstAt)) post.firstAt = ev.at;
    if (String(ev.at) > String(post.lastAt)) post.lastAt = ev.at;
  }

  for (const [day, set] of readersByDay) {
    const row = days.get(day);
    if (row) row.readers = set.size;
    totals.readers += set.size;
  }

  return {
    available: true,
    generatedAt: new Date().toISOString(),
    window: { since, until },
    objects: objects.length,
    events: events.length,
    totals,
    days: [...days.values()].sort((a, b) => a.day.localeCompare(b.day)),
    posts: [...posts.values()]
      .map((p) => ({ host: p.host, path: p.path, views: p.views, readers: p.readers.size, firstAt: p.firstAt, lastAt: p.lastAt }))
      .sort((a, b) => b.views - a.views || a.path.localeCompare(b.path)),
    note: NOTE,
  };
}

module.exports = { rollup, empty, NOTE };
