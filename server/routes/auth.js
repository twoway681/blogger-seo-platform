'use strict';
const crypto = require('crypto');
const express = require('express');
const db = require('../db');
const config = require('../config');
const provider = require('../blogger/provider');

const session = require('../lib/session');

const router = express.Router();
const SESSION_COOKIE = 'sid';
const STATE_COOKIE = 'ostate';

function newId(prefix) {
  return `${prefix}_${crypto.randomBytes(12).toString('hex')}`;
}

function setSessionCookie(res, token) {
  res.cookie(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: config.baseUrl.startsWith('https:'),
    maxAge: session.TTL_MS,
  });
}

// Stateless: the cookie carries the identity (and the refresh token, encrypted),
// so a request served by a fresh instance still knows who is signed in.
function currentUser(req) {
  const s = session.readSession(req.cookies && req.cookies[SESSION_COOKIE]);
  if (!s) return null;
  let row = {};
  try {
    row = db.prepare('SELECT * FROM users WHERE id = ?').get(s.uid) || {};
  } catch (err) {
    row = {};
  }
  return {
    id: s.uid,
    email: s.email || row.email || '',
    name: s.name || row.name || '',
    picture: s.picture || row.picture || '',
    google_refresh_token: s.refreshToken || row.google_refresh_token || null,
    google_access_token: row.google_access_token || null,
    google_access_token_expires_at: row.google_access_token_expires_at || 0,
    provider: row.provider || config.effectiveProvider,
  };
}

// Any instance that receives a valid signed cookie can rebuild the user row it needs
// for its own foreign keys, so a cold instance never fails a write.
function ensureUserRow(user) {
  if (!user || !user.id) return;
  try {
    db.prepare(`INSERT INTO users (id, email, name, picture, provider, google_refresh_token)
      VALUES (?, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET email = excluded.email, name = excluded.name,
        picture = excluded.picture,
        google_refresh_token = COALESCE(excluded.google_refresh_token, users.google_refresh_token)`)
      .run(user.id, user.email || '', user.name || '', user.picture || '',
        user.provider || config.effectiveProvider, user.google_refresh_token || null);
  } catch (err) {
    // best effort
  }
}

function requireAuth(req, res, next) {
  const user = currentUser(req);
  if (!user) return res.status(401).json({ error: 'not_authenticated' });
  ensureUserRow(user);
  req.user = user;
  next();
}

function saveTokens(userId) {
  return (accessToken, expiresAt) => {
    db.prepare('UPDATE users SET google_access_token = ?, google_access_token_expires_at = ? WHERE id = ?').run(accessToken, expiresAt, userId);
  };
}

// Start OAuth (real Google consent screen, or instant fake round-trip in demo mode).
router.get('/google', (req, res) => {
  const state = session.signState();
  res.cookie(STATE_COOKIE, state, {
    httpOnly: true,
    sameSite: 'lax',
    secure: config.baseUrl.startsWith('https:'),
    maxAge: 10 * 60 * 1000,
  });
  res.redirect(provider.authUrl(state));
});

router.get('/google/callback', async (req, res) => {
  try {
    const { code, state, error } = req.query;
    if (error) return res.status(400).type('text/plain').send(`OAuth error: ${String(error).slice(0, 200)}`);
    if (!code || !state) return res.status(400).send('Missing code/state');
    const cookieState = req.cookies && req.cookies[STATE_COOKIE];
    if (!session.verifyState(state) || !cookieState || cookieState !== state) {
      return res.status(400).type('text/plain').send('Invalid or expired state - start the sign-in again.');
    }

    const tokens = await provider.exchangeCode(code);
    const profile = await provider.userinfo(tokens.access_token);

    const previous = currentUser(req);
    const refreshToken = tokens.refresh_token || (previous && previous.google_refresh_token) || null;
    // Deterministic id: every instance derives the same user id from the email, so a
    // cold instance that has never seen this user still writes a consistent row.
    const userId = `user_${crypto.createHash('sha256').update(String(profile.email).toLowerCase()).digest('hex').slice(0, 20)}`;
    // Best effort: the local row powers the dashboard on this instance. Auth itself
    // never depends on it, so a fresh instance still works.
    try {
      db.prepare('DELETE FROM users WHERE email = ? AND id <> ?').run(profile.email, userId);
      db.prepare(`INSERT INTO users (id, email, name, picture, provider, google_refresh_token, google_access_token, google_access_token_expires_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(id) DO UPDATE SET email = excluded.email, name = excluded.name, picture = excluded.picture,
          provider = excluded.provider,
          google_refresh_token = COALESCE(excluded.google_refresh_token, users.google_refresh_token),
          google_access_token = excluded.google_access_token,
          google_access_token_expires_at = excluded.google_access_token_expires_at`)
        .run(userId, profile.email, profile.name, profile.picture || '', config.effectiveProvider,
          refreshToken, tokens.access_token, Date.now() + tokens.expires_in * 1000);
    } catch (err) {
      // storage unavailable on this instance - the signed cookie is the source of truth
    }
    res.clearCookie(STATE_COOKIE);
    setSessionCookie(res, session.createSession(
      { id: userId, email: profile.email, name: profile.name, picture: profile.picture },
      refreshToken,
    ));
    res.redirect('/');
  } catch (err) {
    res.status(500).type('text/plain').send(`Sign-in failed: ${String(err.message).slice(0, 300)}`);
  }
});

router.post('/logout', (req, res) => {
  res.clearCookie(SESSION_COOKIE);
  res.clearCookie(STATE_COOKIE);
  res.json({ ok: true });
});

module.exports = { router, requireAuth, currentUser, saveTokens, newId };
