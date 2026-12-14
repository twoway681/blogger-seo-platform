'use strict';
// The one vocabulary the performance report uses to say how much a number is worth.
//
// The report spec (docs/performance-report.md, section 6) exists because a missing
// number rendered as `0` reads as a measurement. Every value in the report is a
// metric object { label, value, status, source, note } and only some statuses are
// allowed to print their value. Everything else prints an em dash and the note that
// says why, so a reader can tell "Google says zero" from "nobody looked yet".

const STATUS = {
  // The source covers this period and returned this value.
  MEASURED: 'measured',
  // The source covers the period and returned no rows or a count of 0.
  MEASURED_ZERO: 'measured zero',
  // The period is not inside the source's reporting window yet.
  NO_DATA: 'no data yet',
  // Provisional: from dataState=all at or after the first incomplete date.
  PARTIAL: 'partial (fresh)',
  // No source exists for this metric at all (GA4 was never installed).
  NOT_INSTRUMENTED: 'not instrumented',
  // The metric has no meaning here (CTR with no impressions).
  NOT_APPLICABLE: 'not applicable',
  // Read by hand from a UI, with the reader and the time recorded.
  MANUAL: 'manual read',
  // A source should hold this and it was not available to this build (no token, no
  // snapshot file, no ledger). Distinct from `not instrumented`: the data exists
  // somewhere, this run could not reach it.
  NO_SOURCE: 'no source',
};

// Statuses whose value is safe to print.
const PRINTS_VALUE = new Set([
  STATUS.MEASURED, STATUS.MEASURED_ZERO, STATUS.PARTIAL, STATUS.MANUAL,
]);

const DEFINITIONS = [
  [STATUS.MEASURED, 'the source returned this value for a period it already covers'],
  [STATUS.MEASURED_ZERO, 'the source covers the period and returned no rows or a count of 0'],
  [STATUS.NO_DATA, 'the period is not yet inside the source reporting window'],
  [STATUS.PARTIAL, 'provisional, from dataState=all at or after the first incomplete date'],
  [STATUS.NOT_INSTRUMENTED, 'no source exists for this metric; the note says what would make it measurable'],
  [STATUS.NOT_APPLICABLE, 'the metric has no meaning here; the note says why'],
  [STATUS.MANUAL, 'read from a UI by a person or an agent, with the time recorded'],
  [STATUS.NO_SOURCE, 'a source should hold this but this build could not reach it; the note says which'],
];

function metric(label, value, status, source, note = '') {
  if (!Object.values(STATUS).includes(status)) {
    throw new Error(`unknown status "${status}" for metric "${label}"`);
  }
  return { label, value: value === undefined ? null : value, status, source: source || '', note };
}

// Render one metric as it appears in the document: the value only when the status
// allows it, always with the status word beside it.
function formatMetric(m) {
  const shows = PRINTS_VALUE.has(m.status);
  let value;
  if (!shows) {
    value = '—';
  } else if (m.status === STATUS.PARTIAL) {
    value = `~${m.value}`;
  } else {
    value = String(m.value);
  }
  const bits = [value, `(${m.status}${m.note ? '; ' + m.note : ''})`];
  return `${m.label}: ${bits.join(' ')}`;
}

// A rate with a zero denominator is an em dash, never 0% (spec rule 3).
function rate(numerator, denominator, status = STATUS.MEASURED) {
  if (!denominator) return { value: null, status: STATUS.NOT_APPLICABLE, note: 'no denominator' };
  return { value: `${Math.round((numerator / denominator) * 1000) / 10}% (${numerator} of ${denominator})`, status };
}

module.exports = { STATUS, PRINTS_VALUE, DEFINITIONS, metric, formatMetric, rate };
