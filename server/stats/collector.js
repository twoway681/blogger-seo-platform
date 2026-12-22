'use strict';
// The reader counter: what the blog's beacon sends, and when it reaches the store.
//
// The blog has no analytics. Blogger's API exposes three fixed pageview totals and
// nothing per post or per day, so this is the first-party replacement: a small
// inline snippet in the post body posts one request to this app when a reader opens
// a post, and the event is stored on Vercel Blob (server/stats/blob.js).
//
// What an event holds: the post path, the blog host, the referring host, the country
// Vercel resolved for the request, a device class, and a daily hash standing in for
// "the same reader on the same day". No cookie, no stored IP address, no stored user
// agent, no full referrer URL. The hash is HMAC(salt, day|ip|user-agent) truncated,
// so it cannot be reversed without the salt and it changes every day.

const crypto = require('crypto');
const config = require('../config');
const blob = require('./blob');

// Every event is written before the response ends. This used to buffer and flush at 20 events
// or after 45 seconds, which cannot work on a serverless host: the instance is frozen the
// moment the response is sent, so the timer never fires and a quiet reader is lost. The 35
// objects in the store were one day's bursts, when our own testing pushed past 20 events on a
// single instance; every quiet reader since was dropped. Batching saved writes at the cost of
// the only thing the counter exists for.
const MAX_BUFFER = 120;        // bounded so a broken store cannot grow the buffer without limit
const POST_PATH = /^\/\d{4}\/\d{2}\/[^/]+\.html?$/i;
// Anything that is not a browser reading the post. Blogger's own counter includes
// these; this one says so and keeps them out of the reader numbers.
const BOT_RE = /bot|crawl|spider|slurp|preview|headless|phantom|curl\/|wget\/|python-requests|facebookexternalhit|embedly|whatsapp\/|telegrambot|discordbot|slackbot|bingpreview|google-inspectiontool|feedfetcher|uptime|pingdom|monitor/i;

const buffer = [];
let timer = null;
let lastError = null;
let written = 0;

function salt() {
  return process.env.MEASURE_HASH_SALT || config.sessionSecret || 'blogsmith-dev';
}

function dayOf(date) {
  return new Date(date).toISOString().slice(0, 10);
}

function deviceOf(ua) {
  if (/ipad|tablet|playbook|silk|android(?!.*mobile)/i.test(ua)) return 'tablet';
  if (/mobi|iphone|ipod|windows phone|android/i.test(ua)) return 'mobile';
  return 'desktop';
}

function hostOf(value) {
  const raw = String(value || '').trim();
  if (!raw) return '';
  try {
    return new URL(raw.includes('://') ? raw : `https://${raw}`).hostname.toLowerCase().slice(0, 120);
  } catch (err) {
    return '';
  }
}

function pathOf(value) {
  const raw = String(value || '').trim();
  if (!raw) return '';
  try {
    return new URL(raw, 'https://blog.invalid').pathname.slice(0, 200);
  } catch (err) {
    return '';
  }
}

// Returns null for anything that is not a post page: the snippet only exists in
// post bodies, so a beacon for another path is noise, not a reading.
function buildEvent({ path, referrer, ip, ua, country, host, desk = false, at = new Date() } = {}) {
  const p = pathOf(path);
  if (!POST_PATH.test(p)) return null;
  const userAgent = String(ua || '');
  const day = dayOf(at);
  const event = {
    v: 1,
    at: new Date(at).toISOString(),
    day,
    h: hostOf(host),
    p,
    r: hostOf(referrer),
    c: String(country || '').toUpperCase().slice(0, 2),
    d: deviceOf(userAgent),
    u: crypto.createHmac('sha256', salt()).update(`${day}|${ip || ''}|${userAgent}`).digest('hex').slice(0, 12),
  };
  if (!userAgent || BOT_RE.test(userAgent)) event.b = 1;
  // The desk's own check of a post it just published is a real browser load, so it is
  // kept and labelled rather than dropped, but it is never a reader.
  else if (desk) event.k = 1;
  return event;
}

// A canary is one synthetic desk hit, written and then read back, so a store that has
// stopped accepting writes shows up as a failed canary rather than as a quiet zero on the
// blog. Its path can never be a real post (year 0000), and rollup() keeps it out of every
// reader number.
const CANARY_PATH = '/0000/00/canary.html';

function buildCanary({ id, at = new Date(), host = 'canary.blogsmith' } = {}) {
  const event = buildEvent({
    path: CANARY_PATH,
    host,
    referrer: '',
    ip: '127.0.0.1',
    ua: 'Mozilla/5.0 (compatible; blogsmith-canary)',
    country: '',
    desk: true,
    at,
  });
  if (!event) return null;
  event.n = 1;
  event.cid = String(id || '').slice(0, 24);
  return event;
}

async function flush() {
  if (!buffer.length) return { written: 0 };
  if (timer) { clearTimeout(timer); timer = null; }
  const events = buffer.splice(0, buffer.length);
  const payload = { v: 1, day: events[0].day, writtenAt: new Date().toISOString(), events };
  try {
    const res = await blob.putBatch(events[0].day, payload);
    written += events.length;
    lastError = null;
    return { written: events.length, pathname: res.pathname };
  } catch (err) {
    // Keep the batch for a later attempt, bounded so a broken store cannot grow the
    // buffer without limit.
    buffer.unshift(...events.slice(-MAX_BUFFER));
    lastError = err.message;
    console.warn('[measure] could not store the reader batch:', err.message);
    return { written: 0, error: err.message };
  }
}

async function record(event) {
  if (!event) return { stored: false };
  if (!blob.enabled()) {
    lastError = 'no Blob store is configured';
    return { stored: false, error: lastError };
  }
  buffer.push(event);
  if (buffer.length > MAX_BUFFER) buffer.splice(0, buffer.length - MAX_BUFFER);
  // Write now, inside the request. A buffer that outlives the response does not survive to be
  // flushed: the host freezes the instance, and the event is gone without an error.
  return flush();
}

function status() {
  return { buffered: buffer.length, written, lastError, store: blob.storeName ? blob.storeName() : (blob.enabled() ? 'blob' : 'none') };
}

function __reset() {
  buffer.length = 0;
  if (timer) { clearTimeout(timer); timer = null; }
  written = 0;
  lastError = null;
}

module.exports = { buildEvent, buildCanary, record, flush, status, deviceOf, hostOf, pathOf, POST_PATH, CANARY_PATH, __reset };
