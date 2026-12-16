'use strict';
// The rule that makes a lane's two halves compound: every news post carries one
// in-body link to the guide that explains its subject, and every guide links back to
// the news posts that illustrate it.
//
// The guide list is data (data/lane-guides.json), not code, so a guide's URL is added
// the moment it publishes. Everything here is pure: it reads that file and inspects
// HTML. No network, no database.

const fs = require('fs');
const path = require('path');

const REGISTRY_PATH = path.join(__dirname, '..', '..', 'data', 'lane-guides.json');

function loadRegistry(file = REGISTRY_PATH) {
  try {
    const raw = JSON.parse(fs.readFileSync(file, 'utf8'));
    const list = Array.isArray(raw) ? raw : raw.guides;
    if (!Array.isArray(list)) return [];
    return list
      .filter((g) => g && typeof g === 'object' && g.url)
      .map((g) => ({
        key: String(g.key || g.url),
        lane: String(g.lane || '').toLowerCase(),
        title: String(g.title || ''),
        url: String(g.url),
        subjects: Array.isArray(g.subjects) ? g.subjects.map((t) => String(t).toLowerCase()).filter(Boolean) : [],
      }));
  } catch {
    return [];
  }
}

function normalize(value) {
  return String(value == null ? '' : value).toLowerCase();
}

function labelList(labels) {
  const raw = Array.isArray(labels) ? labels : typeof labels === 'string' ? JSON.parse(labels || '[]') : [];
  return (Array.isArray(raw) ? raw : []).map(normalize).filter(Boolean);
}

function laneOf(labels) {
  const keys = labelList(labels);
  if (keys.includes('gaming')) return 'gaming';
  if (keys.includes('ai')) return 'ai';
  return '';
}

function isGuide(labels) {
  return labelList(labels).includes('guide');
}

function stripHtml(html) {
  return String(html || '').replace(/<[^>]+>/g, ' ');
}

/** The registered guide whose subjects best match this post, or null. */
function guideFor({ title = '', labels = [], html = '' }, guides = []) {
  const hay = normalize(`${title} ${labelList(labels).join(' ')} ${stripHtml(html)}`);
  let best = null;
  let bestScore = 0;
  for (const guide of guides) {
    const score = guide.subjects.reduce((n, term) => (hay.includes(term) ? n + term.length : n), 0);
    if (score > bestScore) {
      best = guide;
      bestScore = score;
    }
  }
  return best;
}

function linksTo(html, url) {
  if (!url) return false;
  const hay = normalize(html);
  return hay.includes(normalize(url));
}

/** A dated post URL on this blog: the shape every news post's link has. */
const POST_URL_RE = /https?:\/\/[^\s"'<>]*\/\d{4}\/\d{2}\/[^\s"'<>]*\.html/i;

/**
 * Audit one post against the rule.
 * Returns { status: 'pass' | 'warn', detail, kind, guide }.
 */
function audit({ title = '', labels = [], html = '', guides = loadRegistry() } = {}) {
  const lane = laneOf(labels);
  const guide = isGuide(labels);
  if (guide) {
    return POST_URL_RE.test(String(html || ''))
      ? { status: 'pass', kind: 'guide', guide: null, detail: 'Guide links to a news post on this blog.' }
      : { status: 'warn', kind: 'guide', guide: null, detail: 'A guide should link to at least one news post that illustrates it.' };
  }
  if (!lane) return { status: 'pass', kind: 'news', guide: null, detail: 'Not a lane post; the news-to-guide rule does not apply.' };
  const inLane = guides.filter((g) => !g.lane || g.lane === lane);
  if (!inLane.length) {
    return { status: 'warn', kind: 'news', guide: null, detail: `No ${lane} guide is registered yet, so this news post has nothing to link to. The guide comes next.` };
  }
  const match = guideFor({ title, labels, html }, inLane);
  if (!match) {
    return { status: 'warn', kind: 'news', guide: null, detail: `No registered ${lane} guide covers this subject; add the guide, or this post stays unlinked.` };
  }
  return linksTo(html, match.url)
    ? { status: 'pass', kind: 'news', guide: match, detail: `Links to the guide "${match.title}".` }
    : { status: 'warn', kind: 'news', guide: match, detail: `The guide "${match.title}" covers this subject but the post does not link to it.` };
}

module.exports = { REGISTRY_PATH, loadRegistry, laneOf, isGuide, guideFor, linksTo, audit };
