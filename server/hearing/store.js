'use strict';
// UK hearing premises directory: static data, indexed once per instance.
// The dataset is generated from the verified master file; nothing here invents
// a price, a phone number or a website. Missing fields stay missing.

const fs = require('fs');
const path = require('path');

const DATA_FILE = path.join(__dirname, 'premises.json');
const PER_PAGE = 25;
const MAX_PER_PAGE = 100;

let index = null;

function regionLabel(raw) {
  // "R1 London NW" -> { code: 1, label: "London NW" }
  const m = /^R(\d+)\s+(.*)$/.exec(raw || '');
  if (!m) return { code: 999, label: raw || 'Other' };
  return { code: parseInt(m[1], 10), label: m[2] };
}

// The row's price line. Three states, and the wording never claims a clinic
// publishes nothing when we simply have not looked at it.
function priceLine(row) {
  if (row.s === 'not_checked') return 'price not published';
  const test = row.pt;
  const low = (v) => String(v).replace(/^From\b/, 'from');
  const entry = row.pe ? low(row.pe) : '';
  const premium = row.pp ? low(row.pp) : '';
  if (entry && premium) return `Entry ${entry} - Premium ${premium}`;
  if (entry) return `Entry ${entry}`;
  if (premium) return `Premium ${premium}`;
  if (test) return /test/i.test(test) ? test : 'Test: ' + test;
  return 'no published price';
}

function fmtPostcode(p) {
  const s = String(p || '').replace(/\s+/g, '').toUpperCase();
  const m = /^([A-Z]{1,2}\d{1,2}[A-Z]?)(\d[A-Z]{2})$/.exec(s);
  return m ? `${m[1]} ${m[2]}` : s;
}

const flat = (s) => String(s || '').replace(/[^A-Za-z0-9]/g, '').toUpperCase();

// One line for the row: the address as recorded, with the postcode added only
// when the address does not already carry it. The town is shown beside the name.
function whereLine(row) {
  const pc = fmtPostcode(row.p);
  const addr = String(row.a || '').replace(/,\s*UK$/i, '').trim();
  if (addr && pc && flat(addr).includes(flat(pc))) return addr;
  if (addr && pc) return `${addr}, ${pc}`;
  if (addr) return addr;
  return pc || 'Address not recorded';
}

function build() {
  const raw = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
  const rows = new Array(raw.length);
  const regionTowns = new Map();
  const regionCounts = new Map();
  let closed = 0;

  for (let i = 0; i < raw.length; i += 1) {
    const r = raw[i];
    const region = regionLabel(r.r);
    const row = {
      id: i,
      n: r.n,
      t: r.t,
      p: r.p,
      a: r.a,
      r: region.label,
      rc: region.code,
      ph: r.ph,
      w: r.w,
      m: r.m,
      su: r.su,
      s: r.s,
      x: r.x,
      pl: priceLine(r),
      wl: whereLine(r),
      // Pre-lowered haystack for name/postcode search.
      hay: `${r.n} ${r.p} ${r.p.replace(/\s+/g, '')}`.toLowerCase(),
    };
    rows[i] = row;
    if (row.x) closed += 1;
    regionCounts.set(region.label, (regionCounts.get(region.label) || 0) + 1);
    if (!regionTowns.has(region.label)) regionTowns.set(region.label, new Map());
    const towns = regionTowns.get(region.label);
    towns.set(r.t, (towns.get(r.t) || 0) + 1);
  }

  // Browse order: town, then name, so the list reads like a directory rather
  // than like the order the source batches happened to arrive in.
  rows.sort((a, b) => (a.t ? 0 : 1) - (b.t ? 0 : 1) || a.t.localeCompare(b.t) || a.n.localeCompare(b.n));
  rows.forEach((r, i) => { r.id = i; });

  const regions = [...regionCounts.entries()]
    .map(([label, count]) => ({ label, count, code: regionLabel(`R${rows.find((x) => x.r === label).rc} ${label}`).code }))
    .sort((a, b) => a.code - b.code || a.label.localeCompare(b.label));

  const towns = {};
  for (const [label, map] of regionTowns) {
    towns[label] = [...map.entries()]
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }

  return { rows, regions, towns, total: rows.length, closed };
}

function get() {
  if (!index) index = build();
  return index;
}

function norm(s) {
  return String(s || '').trim().toLowerCase();
}

function query(params = {}) {
  const data = get();
  const region = norm(params.region);
  const town = norm(params.town);
  const q = norm(params.q).replace(/\s+/g, '');
  const per = Math.min(MAX_PER_PAGE, Math.max(5, parseInt(params.per, 10) || PER_PAGE));
  let page = Math.max(1, parseInt(params.page, 10) || 1);

  let rows = data.rows;
  if (region) rows = rows.filter((r) => r.r.toLowerCase() === region);
  if (town) rows = rows.filter((r) => r.t.toLowerCase() === town);
  if (q) rows = rows.filter((r) => r.hay.replace(/\s+/g, '').includes(q));

  const total = rows.length;
  const pages = Math.max(1, Math.ceil(total / per));
  if (page > pages) page = pages;
  const start = (page - 1) * per;

  return {
    total,
    page,
    pages,
    per,
    rows: rows.slice(start, start + per).map((r) => ({
      id: r.id, n: r.n, t: r.t, p: fmtPostcode(r.p), a: r.a, wl: r.wl, r: r.r, ph: r.ph, w: r.w, m: r.m, su: r.su, s: r.s, x: r.x, pl: r.pl,
    })),
  };
}

function facets(region) {
  const data = get();
  const label = norm(region);
  if (!label) {
    const all = new Map();
    for (const list of Object.values(data.towns)) {
      for (const t of list) all.set(t.name, (all.get(t.name) || 0) + t.count);
    }
    return {
      regions: data.regions,
      towns: [...all.entries()].map(([name, count]) => ({ name, count })).sort((a, b) => a.name.localeCompare(b.name)),
    };
  }
  const match = data.regions.find((r) => r.label.toLowerCase() === label);
  return {
    regions: data.regions,
    towns: match ? data.towns[match.label] : [],
  };
}

module.exports = { get, query, facets, priceLine, PER_PAGE, MAX_PER_PAGE };
