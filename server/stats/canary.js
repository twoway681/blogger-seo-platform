'use strict';
// The daily canary: one synthetic desk hit, written to the store and read back from it.
//
// Why it exists: on 20 December the store started refusing every write and nothing said so.
// The beacon still answered 204, the buffer still filled, the host still froze the instance,
// and the reader count simply read low - a zero that looked like no readers rather than a
// broken counter. A write nobody reads back cannot tell those apart. The canary writes one
// labelled event and then looks for it in the store, so a store failure is a failed canary.

const crypto = require('crypto');
const collector = require('./collector');
const blob = require('./blob');

// Reads the day's batches back and looks for this canary id. Also counts the canaries already
// stored today, so the report can say "the canary ran" rather than "the canary exists".
async function readBack({ day, id }) {
  const rows = await blob.listAll();
  const todays = rows.filter((r) => String(r.pathname || '').startsWith(`${blob.PREFIX}${day}/`));
  const objects = await blob.readAll(todays, { limit: 200 });
  let found = false;
  let canaries = 0;
  for (const obj of objects) {
    for (const ev of (obj && obj.events) || []) {
      if (!ev || ev.n !== 1) continue;
      canaries += 1;
      if (id && ev.cid === id) found = true;
    }
  }
  return { found, canaries, objects: objects.length, batches: todays.length };
}

async function run({ at = new Date() } = {}) {
  const id = crypto.randomBytes(6).toString('hex');
  const event = collector.buildCanary({ id, at });
  if (!event) return { ok: false, id, error: 'the canary event did not build' };
  let write;
  try {
    write = await collector.record(event);
  } catch (err) {
    return { ok: false, id, day: event.day, stored: false, error: err.message };
  }
  if (!write || write.error || !write.written) {
    return {
      ok: false,
      id,
      day: event.day,
      at: event.at,
      stored: false,
      error: (write && write.error) || 'the store did not take the canary',
    };
  }
  let read;
  try {
    read = await readBack({ day: event.day, id });
  } catch (err) {
    return { ok: false, id, day: event.day, at: event.at, stored: true, pathname: write.pathname || null, error: `write landed but the read back failed: ${err.message}` };
  }
  return {
    ok: read.found,
    id,
    day: event.day,
    at: event.at,
    stored: true,
    pathname: write.pathname || null,
    readBack: read,
    error: read.found ? undefined : 'the canary was written but is not in the store it wrote to',
  };
}

module.exports = { run, readBack };
