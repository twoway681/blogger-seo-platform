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
    totals: { views: 0, readers: 0, botHits: 0, deskHits: 0, canaryHits: 0, countries: {}, referrers: {}, devices: {} },
    days: [],
    posts: [],
  };
}

function bump(target, key) {
  const k = key || 'unknown';
  target[k] = (target[k] || 0) + 1;
}

// A day is a date, not an instant: an event stores `day` as YYYY-MM-DD, so a window given as
// a full timestamp (the clean-window read does exactly that) has to be cut down to its date.
// Compared as strings, '2026-12-18' sorts before '2026-12-18T15:00:00Z', which silently
// dropped every event on the boundary day.
function dayBound(value) {
  if (!value) return null;
  return String(value).slice(0, 10);
}

async function rollup({ since = null, until = null, sinceAt = null, untilAt = null, maxObjects = 4000 } = {}) {
  const sinceDay = dayBound(since);
  const untilDay = dayBound(until);
  // A precise window, to the second. The day bounds above are what a day-level read wants, but
  // a measurement that starts at a moment - "from the deploy that made the counter write" -
  // cannot be expressed in days: the day it lands on also holds everything before the fix.
  // Events carry an ISO `at`, so the exact window filters on that.
  const sinceMs = sinceAt ? Date.parse(sinceAt) : null;
  const untilMs = untilAt ? Date.parse(untilAt) : null;
  if (!blob.enabled()) {
    return empty({ since, until, note: 'no Blob store is configured, so the counter has nowhere to write. Set MEASURE_BLOB_READ_WRITE_TOKEN (or the project\'s BLOB_READ_WRITE_TOKEN) on the deployment.' });
  }
  const objects = await blob.readAll(await blob.listAll(), { limit: maxObjects });
  const events = [];
  for (const obj of objects) {
    for (const ev of (obj && obj.events) || []) {
      if (!ev || !ev.p) continue;
      if (sinceDay && ev.day < sinceDay) continue;
      if (untilDay && ev.day > untilDay) continue;
      if (sinceMs != null && Number.isFinite(sinceMs)) { const at = Date.parse(ev.at); if (Number.isFinite(at) && at < sinceMs) continue; }
      if (untilMs != null && Number.isFinite(untilMs)) { const at = Date.parse(ev.at); if (Number.isFinite(at) && at > untilMs) continue; }
      events.push(ev);
    }
  }

  const totals = { views: 0, readers: 0, botHits: 0, deskHits: 0, canaryHits: 0, countries: {}, referrers: {}, devices: {} };
  const days = new Map();
  const posts = new Map();
  const readersByDay = new Map();
  // Per blog as well as per day: two blogs, two desks, and a report that cannot separate them
  // cannot compare them. Keyed by the host the beacon reported.
  const blogs = new Map();
  const blogReaders = new Map(); // `${host}|${day}` -> Set of reader hashes

  const blogRow = (host) => {
    const key = host || 'unknown';
    if (!blogs.has(key)) blogs.set(key, { host: key, views: 0, readers: 0, botHits: 0, deskHits: 0, canaryHits: 0, days: new Map() });
    return blogs.get(key);
  };

  for (const ev of events) {
    const blog = blogRow(ev.h);
    // The daily canary is a store check, not a reading. Counted on its own so a store that
    // stopped taking writes shows as zero canaries rather than as zero readers.
    if (ev.n) { totals.canaryHits += 1; blog.canaryHits += 1; continue; }
    if (ev.b) { totals.botHits += 1; blog.botHits += 1; continue; }
    if (ev.k) { totals.deskHits += 1; blog.deskHits += 1; continue; }
    totals.views += 1;
    blog.views += 1;
    if (!blog.days.has(ev.day)) blog.days.set(ev.day, { day: ev.day, views: 0, readers: 0 });
    blog.days.get(ev.day).views += 1;
    const bkey = `${blog.host}|${ev.day}`;
    if (!blogReaders.has(bkey)) blogReaders.set(bkey, new Set());
    blogReaders.get(bkey).add(ev.u || ev.at);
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

  for (const [key, set] of blogReaders) {
    const [host, day] = key.split('|');
    const blog = blogs.get(host);
    if (!blog) continue;
    const row = blog.days.get(day);
    if (row) row.readers = set.size;
    blog.readers += set.size;
  }

  return {
    available: true,
    generatedAt: new Date().toISOString(),
    window: { since, until },
    objects: objects.length,
    events: events.length,
    totals,
    blogs: [...blogs.values()]
      .map((b) => ({
        host: b.host,
        views: b.views,
        readers: b.readers,
        botHits: b.botHits,
        deskHits: b.deskHits,
        canaryHits: b.canaryHits,
        days: [...b.days.values()].sort((x, y) => x.day.localeCompare(y.day)),
      }))
      .sort((a, b) => b.views - a.views),
    days: [...days.values()].sort((a, b) => a.day.localeCompare(b.day)),
    posts: [...posts.values()]
      .map((p) => ({ host: p.host, path: p.path, views: p.views, readers: p.readers.size, firstAt: p.firstAt, lastAt: p.lastAt }))
      .sort((a, b) => b.views - a.views || a.path.localeCompare(b.path)),
    note: NOTE,
  };
}

module.exports = { rollup, empty, NOTE };
