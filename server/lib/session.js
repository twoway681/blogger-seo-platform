'use strict';
// Stateless session + OAuth state.
// Serverless hosts (Vercel, Netlify) give each invocation its own filesystem, so
// neither the session nor the OAuth state can live in the local database: the
// callback often runs on an instance that never saw the request that created it.
// Everything needed to identify the user is carried in a signed, encrypted cookie.
const crypto = require('crypto');
const config = require('../config');

const KEY = crypto.createHash('sha256').update(String(config.sessionSecret)).digest();
const TTL_MS = 30 * 24 * 3600 * 1000;
const STATE_TTL_MS = 10 * 60 * 1000;

const b64 = (buf) => Buffer.from(buf).toString('base64url');
const unb64 = (s) => Buffer.from(s, 'base64url');

// AES-256-GCM so the refresh token in the cookie is unreadable to the browser.
function seal(obj) {
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv('aes-256-gcm', KEY, iv);
  const data = Buffer.concat([c.update(JSON.stringify(obj), 'utf8'), c.final()]);
  return [b64(iv), b64(c.getAuthTag()), b64(data)].join('.');
}

function open(blob) {
  const [iv, tag, data] = String(blob).split('.');
  if (!iv || !tag || !data) return null;
  try {
    const d = crypto.createDecipheriv('aes-256-gcm', KEY, unb64(iv));
    d.setAuthTag(unb64(tag));
    return JSON.parse(Buffer.concat([d.update(unb64(data)), d.final()]).toString('utf8'));
  } catch (err) {
    return null;
  }
}

const sign = (value) => crypto.createHmac('sha256', KEY).update(value).digest('base64url');

function safeEqual(a, b) {
  const ba = Buffer.from(String(a));
  const bb = Buffer.from(String(b));
  return ba.length === bb.length && crypto.timingSafeEqual(ba, bb);
}

function createSession(user, refreshToken) {
  const body = seal({
    uid: user.id,
    email: user.email,
    name: user.name,
    picture: user.picture || '',
    exp: Date.now() + TTL_MS,
  });
  const rt = refreshToken ? seal({ rt: refreshToken }) : '';
  return `${body}.${sign(body)}${rt ? `~${rt}` : ''}`;
}

function readSession(token) {
  if (!token || typeof token !== 'string') return null;
  const [signed, rtPart] = token.split('~');
  const cut = String(signed).lastIndexOf('.');
  if (cut < 0) return null;
  const body = String(signed).slice(0, cut);
  const mac = String(signed).slice(cut + 1);
  if (!body || !mac || !safeEqual(sign(body), mac)) return null;
  const payload = open(body);
  if (!payload || !payload.uid || !payload.exp || payload.exp < Date.now()) return null;
  // A desk token carries purpose 'desk'. It must never be accepted where a session is expected.
  if (payload.purpose && payload.purpose !== 'session') return null;
  const rt = rtPart ? (open(rtPart) || {}).rt : null;
  return { ...payload, refreshToken: rt };
}

// A desk token: the same sealed body and the same signing, with two differences that are the
// whole point - a `purpose` claim, so it can never be presented as a session cookie, and a blog
// id, so the desk routes can refuse anything that is not that desk's own blog. It carries the
// refresh token because a desk publishes at 09:00 with nobody at a browser; that makes it a
// secret of the same weight as a password, and rotating SESSION_SECRET revokes every one.
const DESK_TTL_MS = 30 * 24 * 3600 * 1000;

function createDeskToken(user, refreshToken, blogId, ttlMs = DESK_TTL_MS) {
  if (!blogId) throw new Error('a desk token needs a blog id: a token that can reach any blog is not scoped');
  const body = seal({
    uid: user.id,
    email: user.email || '',
    purpose: 'desk',
    blogId: String(blogId),
    exp: Date.now() + ttlMs,
  });
  const rt = refreshToken ? seal({ rt: refreshToken }) : '';
  return `${body}.${sign(body)}${rt ? `~${rt}` : ''}`;
}

function readDeskToken(token) {
  if (!token || typeof token !== 'string') return null;
  const [signed, rtPart] = token.split('~');
  const cut = String(signed).lastIndexOf('.');
  if (cut < 0) return null;
  const body = String(signed).slice(0, cut);
  const mac = String(signed).slice(cut + 1);
  if (!body || !mac || !safeEqual(sign(body), mac)) return null;
  const payload = open(body);
  if (!payload || !payload.uid || !payload.exp || payload.exp < Date.now()) return null;
  if (payload.purpose !== 'desk' || !payload.blogId) return null;
  const rt = rtPart ? (open(rtPart) || {}).rt : null;
  return { ...payload, refreshToken: rt };
}

function signState() {
  const nonce = crypto.randomBytes(16).toString('hex');
  const ts = String(Date.now());
  const value = `${nonce}.${ts}`;
  return `${value}.${sign(value)}`;
}

function verifyState(state) {
  const parts = String(state || '').split('.');
  if (parts.length !== 3) return false;
  const [nonce, ts, mac] = parts;
  if (!safeEqual(sign(`${nonce}.${ts}`), mac)) return false;
  const age = Date.now() - Number(ts);
  return Number.isFinite(age) && age >= 0 && age < STATE_TTL_MS;
}

module.exports = { createSession, readSession, createDeskToken, readDeskToken, signState, verifyState, TTL_MS, DESK_TTL_MS };
