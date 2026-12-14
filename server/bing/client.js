'use strict';
// Bing Webmaster Tools URL Submission API - JSON/HTTP protocol.
//
// Microsoft retired the SOAP and POX endpoints on 31 Aug 2026; the JSON surface
// (ssl.bing.com/webmaster/api.svc/json/<Method>) is the supported one and needs no
// key file on the site, only an API key from the Bing Webmaster Tools account:
// https://learn.microsoft.com/en-us/bingwebmaster/api-protocols
// https://www2.bing.com/webmasters/help/soap-pox-api-deprecation-s0appox01
//
// Plain fetch, like server/blogger/googleClient.js, to keep the dependency list small.

const DEFAULT_BASE = 'https://ssl.bing.com/webmaster/api.svc/json';

class BingApiError extends Error {
  constructor(message, { status = 0, code = null } = {}) {
    super(message);
    this.name = 'BingApiError';
    this.status = status;
    this.code = code;
  }
}

function endpoint(baseUrl, method) {
  return `${(baseUrl || DEFAULT_BASE).replace(/\/$/, '')}/${method}`;
}

// Every JSON method answers { "d": ... }; errors answer { ErrorCode, Message }
// with a 400. A 429 means rate limited - the caller decides whether to retry.
async function call(method, { apiKey, query, body, baseUrl, fetchImpl } = {}) {
  const doFetch = fetchImpl || fetch;
  const url = new URL(endpoint(baseUrl, method));
  if (apiKey) url.searchParams.set('apikey', apiKey);
  for (const [k, v] of Object.entries(query || {})) {
    if (v !== undefined && v !== null) url.searchParams.set(k, String(v));
  }
  const init = body === undefined
    ? { method: 'GET' }
    : { method: 'POST', headers: { 'Content-Type': 'application/json; charset=utf-8' }, body: JSON.stringify(body) };

  const res = await doFetch(url.toString(), init);
  const text = await res.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch { data = null; }

  if (!res.ok) {
    const message = (data && (data.Message || data.message)) || String(text || '').slice(0, 200) || `HTTP ${res.status}`;
    throw new BingApiError(`Bing ${method} failed: ${message}`, { status: res.status, code: data && data.ErrorCode });
  }
  return data && Object.prototype.hasOwnProperty.call(data, 'd') ? data.d : data;
}

// Verified sites on this API key, with IsVerified and the exact Url string Bing
// expects as siteUrl on every other call.
async function getUserSites(opts) {
  return (await call('GetUserSites', opts)) || [];
}

// Remaining submission quota. Microsoft returns the *remaining* allowance, not the
// daily maximum: { DailyQuota, MonthlyQuota }.
async function getUrlSubmissionQuota(siteUrl, opts) {
  return (await call('GetUrlSubmissionQuota', { ...opts, query: { siteUrl } })) || {};
}

async function submitUrlBatch(siteUrl, urlList, opts) {
  return call('SubmitUrlBatch', { ...opts, body: { siteUrl, urlList } });
}

async function submitUrl(siteUrl, url, opts) {
  return call('SubmitUrl', { ...opts, body: { siteUrl, url } });
}

async function submitSitemap(siteUrl, feedUrl, opts) {
  return call('SubmitSitemap', { ...opts, body: { siteUrl, feedUrl } });
}

module.exports = {
  BingApiError,
  DEFAULT_BASE,
  getUserSites,
  getUrlSubmissionQuota,
  submitUrlBatch,
  submitUrl,
  submitSitemap,
};
