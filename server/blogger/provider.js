'use strict';
// Provider switch: unified Blogger interface over the real Google client or the
// offline fake provider, chosen by config.effectiveProvider.

const config = require('../config');
const google = require('./googleClient');
const fake = require('./fakeProvider');

function isGoogle() {
  return config.effectiveProvider === 'google';
}

function authUrl(state) {
  return isGoogle() ? google.authUrl(state) : fake.fakeAuthUrl(state, config.baseUrl);
}

async function exchangeCode(code) {
  return isGoogle() ? google.exchangeCode(code) : fake.fakeExchangeCode(code);
}

async function userinfo(accessToken) {
  return isGoogle() ? google.userinfo(accessToken) : fake.fakeUserinfo();
}

async function listBlogs(user, saveTokens) {
  if (!isGoogle()) return { items: fake.demoBlogs() };
  return google.withFreshToken(user, saveTokens, (t) => google.listBlogs(t));
}

async function listPosts(user, blogId, saveTokens) {
  if (!isGoogle()) return fake.listPosts(blogId);
  return google.withFreshToken(user, saveTokens, (t) => google.listPosts(t, blogId));
}

async function insertPost(user, blogId, payload, saveTokens) {
  if (!isGoogle()) return fake.insertPost(blogId, payload);
  // Only an explicit true makes a draft. Anything else - undefined, a string, a stale field
  // left on a payload - publishes, because a caller that asked to publish must not get a
  // draft out of a truthiness accident.
  return google.withFreshToken(user, saveTokens, (t) => google.insertPost(t, blogId, payload, { isDraft: payload.isDraft === true }));
}

async function publishPost(user, blogId, postId, publishDate, saveTokens) {
  if (!isGoogle()) return fake.publishPost(blogId, postId, publishDate);
  return google.withFreshToken(user, saveTokens, (t) => google.publishPost(t, blogId, postId, publishDate));
}


async function listPages(user, blogId, saveTokens) {
  if (!isGoogle()) return fake.listPages(blogId);
  return google.withFreshToken(user, saveTokens, (t) => google.listPages(t, blogId));
}

async function insertPage(user, blogId, payload, saveTokens) {
  if (!isGoogle()) return fake.insertPage(blogId, payload);
  return google.withFreshToken(user, saveTokens, (t) => google.insertPage(t, blogId, payload));
}

async function updatePage(user, blogId, pageId, payload, saveTokens) {
  if (!isGoogle()) return { id: pageId, url: '' };
  return google.withFreshToken(user, saveTokens, (t) => google.updatePage(t, blogId, pageId, payload));
}

async function updatePost(user, blogId, postId, payload, saveTokens) {
  if (!isGoogle()) return fake.updatePost(blogId, postId, payload) || { id: postId };
  return google.withFreshToken(user, saveTokens, (t) => google.updatePost(t, blogId, postId, payload));
}

// The live resource, read back from Blogger. Used to hold a published date still: the write
// has to send the date that is actually on the post, not the one we think is there.
async function getPost(user, blogId, postId, saveTokens) {
  if (!isGoogle()) return fake.getPost(blogId, postId);
  return google.withFreshToken(user, saveTokens, (t) => google.getPost(t, blogId, postId));
}

module.exports = { isGoogle, authUrl, exchangeCode, userinfo, listBlogs, listPosts, insertPost, publishPost, listPages, insertPage, updatePage, updatePost, getPost };
