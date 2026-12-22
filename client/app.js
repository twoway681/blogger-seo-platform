import { Editor, Node } from '@tiptap/core';
import StarterKit from '@tiptap/starter-kit';
import Image from '@tiptap/extension-image';
import Link from '@tiptap/extension-link';
import Placeholder from '@tiptap/extension-placeholder';
import { Table, TableRow, TableCell, TableHeader } from '@tiptap/extension-table';
import { prepareBodyHtml } from '../server/lib/editor-text.js';

// Link extended with a rel attribute so affiliate links can carry
// rel="sponsored noopener" (a Google requirement for paid links).
const LinkWithRel = Link.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      rel: {
        default: null,
        parseHTML: (el) => el.getAttribute('rel'),
        renderHTML: (attrs) => (attrs.rel ? { rel: attrs.rel } : {}),
      },
    };
  },
});

// A chart with a caption is a <figure> with a <figcaption>, not an image followed by a
// loose paragraph. Without these two nodes the editor flattened every captioned chart on
// paste: the caption survived as text but stopped being the image's caption, and a live
// post went out with the chart bare. Both nodes render back to the same HTML Blogger gets.
const Figcaption = Node.create({
  name: 'figcaption',
  content: 'inline*',
  parseHTML: () => [{ tag: 'figcaption' }],
  renderHTML: ({ HTMLAttributes }) => ['figcaption', HTMLAttributes, 0],
});

const Figure = Node.create({
  name: 'figure',
  group: 'block',
  content: 'image figcaption',
  parseHTML: () => [{ tag: 'figure' }],
  renderHTML: ({ HTMLAttributes }) => ['figure', HTMLAttributes, 0],
});

const app = document.getElementById('app');

// Images remain ordinary <img> nodes in saved/published HTML. The NodeView only
// adds an editor-side field so alt text can be checked and edited in place.
const ImageWithAlt = Image.extend({
  addNodeView() {
    return ({ node, editor, getPos }) => {
      const wrap = document.createElement('div');
      wrap.className = 'editor-image-item';
      const image = document.createElement('img');
      const label = document.createElement('label');
      label.textContent = 'Image alt text';
      const input = document.createElement('input');
      input.type = 'text';
      input.className = 'editor-image-alt';
      input.setAttribute('aria-label', 'Image alt text');
      label.appendChild(input);
      wrap.append(image, label);

      const fallbackAlt = (src) => {
        try {
          const name = decodeURIComponent(new URL(src, location.href).pathname.split('/').pop() || 'image');
          return name.replace(/-[a-f0-9]{16}-\d+w(?=\.[^.]+$)/i, '').replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ').trim() || 'image';
        } catch { return 'image'; }
      };
      const update = (current) => {
        image.src = current.attrs.src || '';
        image.alt = current.attrs.alt || '';
        image.title = current.attrs.title || '';
        input.placeholder = fallbackAlt(current.attrs.src || '');
        if (document.activeElement !== input) input.value = current.attrs.alt || '';
      };
      const writeAlt = (value) => {
        if (typeof getPos !== 'function') return;
        const pos = getPos();
        const current = editor.state.doc.nodeAt(pos);
        if (!current) return;
        editor.view.dispatch(editor.state.tr.setNodeMarkup(pos, undefined, { ...current.attrs, alt: value }));
      };
      input.addEventListener('input', () => writeAlt(input.value));
      input.addEventListener('blur', () => {
        if (!input.value.trim()) {
          const value = fallbackAlt(node.attrs.src || '');
          input.value = value;
          writeAlt(value);
        }
      });
      update(node);
      return {
        dom: wrap,
        update(next) {
          if (next.type !== node.type) return false;
          node = next;
          update(next);
          return true;
        },
        stopEvent: (event) => event.target === input,
        ignoreMutation: (mutation) => mutation.type === 'selection' || wrap.contains(mutation.target),
      };
    };
  },
});
const state = { me: null, blogs: [], posts: [], post: null, editor: null, analyzeTimer: null, saveTimer: null, dirty: false };

// ---------- tiny framework ----------
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const el = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };

async function api(path, { method = 'GET', body, form } = {}) {
  const opts = { method, headers: {} };
  if (form) opts.body = form;
  else if (body !== undefined) { opts.headers['Content-Type'] = 'application/json'; opts.body = JSON.stringify(body); }
  const res = await fetch(`/api${path}`, opts);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) { const e = new Error(data.message || data.error || `HTTP ${res.status}`); e.status = res.status; e.data = data; throw e; }
  return data;
}

// The publish call gets a deadline of its own. A request that never answers leaves the
// button spinning for ever, which reads as a hang; at the deadline it becomes an error the
// editor can see, and the message says the post may still have gone through.
// A publish takes ten to twenty seconds. Two minutes of silence tells the person at the keyboard
// nothing, and on 21 December a stuck request left the button counting to 122 seconds while the
// post was never published and no row was written anywhere. Forty-five seconds is long enough for
// a slow cold start and short enough to be an answer.
const PUBLISH_TIMEOUT_MS = 45000;
async function apiWithTimeout(path, { method = 'GET', body } = {}, ms = PUBLISH_TIMEOUT_MS) {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), ms);
  try {
    const opts = { method, headers: { 'Content-Type': 'application/json' }, signal: ctl.signal };
    if (body !== undefined) opts.body = JSON.stringify(body);
    const res = await fetch(`/api${path}`, opts);
    const data = await res.json().catch(() => ({}));
    if (!res.ok) { const e = new Error(data.message || data.error || `HTTP ${res.status}`); e.status = res.status; e.data = data; throw e; }
    return data;
  } catch (err) {
    if (err && err.name === 'AbortError') {
      const e = new Error(`No answer from the server after ${Math.round(ms / 1000)} seconds, so this is not a confirmation and not a refusal: the post may or may not have published. Open the blog and look for it before pressing Publish again - the same draft will not be posted twice within two minutes.`);
      e.status = 0;
      throw e;
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

// Announcements live in two persistent regions so screen readers hear them:
// success/info politely, failures assertively. Created once, on demand.
function liveRegion(kind) {
  let region = document.getElementById(`live-${kind}`);
  if (!region) {
    region = document.createElement('div');
    region.id = `live-${kind}`;
    region.className = 'toasts';
    region.setAttribute('role', kind === 'alert' ? 'alert' : 'status');
    region.setAttribute('aria-live', kind === 'alert' ? 'assertive' : 'polite');
    region.setAttribute('aria-atomic', 'false');
    document.body.appendChild(region);
  }
  return region;
}
function toast(msg, kind = 'status') {
  const region = liveRegion(kind);
  region.querySelectorAll('.toast').forEach((t) => t.remove());
  const t = el(`<div class="toast">${esc(msg)}</div>`);
  region.appendChild(t);
  setTimeout(() => t.remove(), kind === 'alert' ? 5200 : 3200);
}

// ---------- dialog helper ----------
// One place that owns what every modal needs: dialog semantics, focus moved in,
// Tab trapped inside, Escape to close, backdrop click, focus restored to the
// control that opened it, and no nested scrolling.
let modalSeq = 0;
// A native confirm() is not a confirmation an automated browser can give: dialogs are
// auto-dismissed there, so confirm() returns false and the action silently does nothing. That
// is how the 09:00 slot on 19 December missed twice with no request reaching the server and no
// record of the attempt. This is a real dialog with real buttons, so it works for a person and
// for a desk driving the editor, and it says which action it is about to take.
function askConfirm(message, okLabel = 'Publish') {
  return new Promise((resolve) => {
    const modal = openModal(`<div class="modal-backdrop"><div class="modal" role="dialog" aria-modal="true">
      <p class="confirm-message" style="white-space:pre-line"></p>
      <div class="row">
        <button class="btn-ghost" type="button" data-act="cancel">Cancel</button>
        <button class="btn-primary" type="button" data-act="ok"></button>
      </div></div></div>`);
    modal.querySelector('.confirm-message').textContent = message;
    const ok = modal.querySelector('[data-act=ok]');
    ok.textContent = okLabel;
    const done = (value) => { try { modal.close(); } catch (err) { /* already closed */ } resolve(value); };
    ok.onclick = () => done(true);
    modal.querySelector('[data-act=cancel]').onclick = () => done(false);
    ok.focus();
  });
}

function openModal(html) {
  const backdrop = el(html);
  const dialog = backdrop.querySelector('.modal');
  const heading = dialog.querySelector('h3');
  const opener = document.activeElement;
  if (heading) {
    heading.id = `modal-title-${++modalSeq}`;
    dialog.setAttribute('aria-labelledby', heading.id);
  }
  dialog.setAttribute('role', 'dialog');
  dialog.setAttribute('aria-modal', 'true');
  dialog.setAttribute('tabindex', '-1');
  const focusables = () => [...dialog.querySelectorAll('a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])')]
    .filter((n) => n.offsetWidth || n.offsetHeight || n.getClientRects().length);
  const close = () => {
    document.removeEventListener('keydown', onKey, true);
    backdrop.remove();
    document.body.classList.remove('modal-open');
    if (opener && typeof opener.focus === 'function' && document.contains(opener)) opener.focus();
  };
  function onKey(e) {
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); return; }
    if (e.key !== 'Tab') return;
    const f = focusables();
    if (!f.length) { e.preventDefault(); dialog.focus(); return; }
    const first = f[0], last = f[f.length - 1];
    if (e.shiftKey && (document.activeElement === first || document.activeElement === dialog)) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  }
  document.addEventListener('keydown', onKey, true);
  backdrop.onclick = (e) => { if (e.target === backdrop) close(); };
  document.body.appendChild(backdrop);
  document.body.classList.add('modal-open');
  // Focus the first real control, not the Close button: focusing Close scrolls a
  // tall dialog (the payload JSON) to its foot and hides the heading. With only a
  // Close button, the dialog itself takes focus and announces its title.
  const firstControl = focusables().find((n) => n.id !== 'close-modal');
  (firstControl || dialog).focus();
  backdrop.close = close;
  return backdrop;
}

// The SEO/lint dots carry status by colour alone; every row also says it in words.
const STATUS_WORD = { pass: 'Pass', warn: 'Needs work', fail: 'Fix' };
const statusWord = (status) => STATUS_WORD[status] || 'Status';
const statusPrefix = (status) => `<span class="sr-only">${esc(statusWord(status))}: </span>`;

// A div that behaves like a button for keyboard and screen-reader users.
function activateOn(node, fn) {
  node.setAttribute('role', 'button');
  node.tabIndex = 0;
  node.onclick = fn;
  node.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fn(e); } };
}

// ---------- boot ----------
init();
async function init() {
  try {
    state.me = await api('/me');
    renderShell();
    await loadDashboard();
  } catch (e) {
    if (e.status === 401) renderLogin();
    else if (needsReconnect(e)) renderReconnect(e);
    else app.innerHTML = `<div class="loading">Failed to load: ${esc(e.message)}</div>`;
  }
}

// A revoked or expired Google token used to reach the page as a raw string:
// "Failed to load: token refresh failed: invalid_grant". The reader of that message cannot
// tell what to do, and on 19 December it was the whole app - publishing, the post list and
// the ledger all fail on the same refresh. Say what happened and give the one action that
// fixes it.
function needsReconnect(err) {
  const m = String((err && err.message) || '');
  return /invalid_grant|expired or revoked|token refresh failed|No Google refresh token/i.test(m);
}

function renderReconnect(err) {
  app.innerHTML = '';
  app.appendChild(el(`
    <div class="login-wrap"><div class="login-card">
      <img class="logo" src="/logo.svg" alt="" />
      <h1>Reconnect Google</h1>
      <p class="tagline">Google has withdrawn this app's access, so nothing that touches Blogger will work until you reconnect: publishing, the post list, the ledger and the Search Console reads.</p>
      <p class="fine" style="margin:0.6rem 0 1rem">Google's own words: <code>${esc((err && err.message) || 'invalid_grant')}</code></p>
      <button class="btn-primary" id="reconnect">Reconnect Google Blogger</button>
      <p class="fine">Your posts and drafts are untouched. Signing in again replaces the expired token; nothing is published by reconnecting.</p>
    </div></div>`));
  const b = document.getElementById('reconnect');
  b.onclick = () => { window.location.href = '/auth/google'; };
}

function renderLogin() {
  app.innerHTML = '';
  app.appendChild(el(`
    <div class="login-wrap"><div class="login-card">
      <img class="logo" src="/logo.svg" alt="" />
      <h1>Blogsmith</h1>
      <p class="tagline">The SEO studio for Blogger.</p>
      <div class="login-feats">
        <div class="feat"><span class="tick" aria-hidden="true">&#10003;</span>Live SEO checklist while you write, score included</div>
        <div class="feat"><span class="tick" aria-hidden="true">&#10003;</span>Images auto-compressed to fast WebP with responsive markup</div>
        <div class="feat"><span class="tick" aria-hidden="true">&#10003;</span>Article schema and canonical tags injected on publish</div>
        <div class="feat"><span class="tick" aria-hidden="true">&#10003;</span>One-click publishing, scheduling and social repurposing</div>
      </div>
      <button class="btn-primary" id="connect">Connect Google Blogger</button>
      <p class="fine">Made for blogs on Blogger.</p>
    </div></div>`));
  document.getElementById('connect').onclick = () => { window.location.href = '/auth/google'; };
}

// ---------- shell ----------
function renderShell() {
  const demo = state.me.provider === 'fake';
  const livePublishing = state.me.livePublishingEnabled;
  // Same two status chips everywhere: inline in the desktop bar, and inside the
  // phone menu, where the bar only has room for a colored dot.
  const statusChips = `<span class="badge ${demo ? 'demo' : 'live'}">${demo ? 'DEMO MODE' : 'GOOGLE CONNECTED'}</span>
        <span class="badge ${livePublishing ? 'live' : 'dry'}">${livePublishing ? 'LIVE PUBLISHING' : 'DRY RUN - nothing sent live'}</span>`;
  const who = esc(state.me.user.name || state.me.user.email);
  app.innerHTML = '';
  app.appendChild(el(`
    <div>
      <a class="skip-link" href="#view">Skip to main content</a>
      <header class="topbar">
        <div class="brand"><img src="/logo.svg" alt="" />Blogsmith</div>
        <span class="topbar-status">${statusChips}</span>
        <div class="spacer"></div>
        <button class="btn-ghost" id="nav-dash">Dashboard</button>
        <div class="userchip">${who}</div>
        <button class="btn-ghost" id="logout">Sign out</button>
        <button class="nav-toggle" id="nav-toggle" aria-expanded="false" aria-controls="nav-menu">
          <span class="nav-dot ${livePublishing ? 'live' : demo ? 'demo' : 'dry'}" aria-hidden="true"></span>Menu
        </button>
        <div class="nav-menu" id="nav-menu" hidden>
          <div class="nav-menu-status">${statusChips}</div>
          <button class="btn-ghost" id="nav-dash-menu">Dashboard</button>
          <div class="userchip">${who}</div>
          <button class="btn-ghost" id="logout-menu">Sign out</button>
        </div>
      </header>
      <main class="container" id="view" tabindex="-1"></main>
    </div>`));
  const logout = async () => { await api('/logout', { method: 'POST' }).catch(() => {}); location.href = '/'; };
  document.getElementById('logout').onclick = logout;
  document.getElementById('logout-menu').onclick = logout;
  document.getElementById('nav-dash').onclick = () => loadDashboard();
  document.getElementById('nav-dash-menu').onclick = () => loadDashboard();
  const navToggle = document.getElementById('nav-toggle');
  const navMenu = document.getElementById('nav-menu');
  const setMenu = (open) => { navMenu.hidden = !open; navToggle.setAttribute('aria-expanded', String(open)); };
  navToggle.onclick = (ev) => { ev.stopPropagation(); setMenu(navMenu.hidden); };
  document.addEventListener('click', (ev) => {
    if (!navMenu.hidden && !navMenu.contains(ev.target) && !navToggle.contains(ev.target)) setMenu(false);
  });
}
const view = () => document.getElementById('view');

// ---------- dashboard ----------
async function loadDashboard() {
  const [blogs, posts] = await Promise.all([api('/blogs'), api('/posts')]);
  state.blogs = blogs.items || [];
  state.posts = posts.items || [];
  renderDashboard();
}

function renderDashboard() {
  const v = view();
  const onFreeSubdomain = state.blogs.some((b) => /\.blogspot\.com\/?$/i.test(String(b.url || '')));
  v.innerHTML = `
    ${onFreeSubdomain ? `<div class="notice" id="domain-nudge">
      <div class="icon">&#9888;</div>
      <div>
        <h3>Your blog is on a free .blogspot.com subdomain - the #1 Blogger SEO mistake</h3>
        <p>Free subdomains earn Google's trust slowly and look less credible to readers and AI answers. A custom domain (about $10-12/year) is the single highest-impact upgrade for a Blogger blog.</p>
        <ol>
          <li>Buy a domain - Cloudflare Registrar sells at cost with free DNS (no markup renewals); any registrar works.</li>
          <li>In Blogger: <strong>Settings &gt; Publishing &gt; Custom domain</strong>, enter your new domain.</li>
          <li>Add the two CNAME records Blogger shows you at your DNS provider, wait a few minutes, retry.</li>
          <li>Turn on <strong>HTTPS availability + HTTPS redirect</strong> in the same settings page.</li>
        </ol>
        <p class="hint">Your posts, SEO scores and Search Console setup carry over - this platform works the same either way, and the sitemap resubmits itself on the next publish.</p>
      </div></div>` : ''}
    <h2 class="section-title">Connected blogs</h2>
    <div class="blog-grid" id="blogs"></div>
    <h2 class="section-title section-title-actions">Your drafts &amp; posts <button class="btn-ghost" id="batch-publish" style="float:right;display:none">Publish selected</button></h2>
    <div id="posts" role="region" aria-label="Drafts and posts" tabindex="0"></div>
    <h2 class="section-title">Publish ledger</h2>
    <div id="ledger" role="region" aria-label="Publish ledger" tabindex="0"></div>
    <h2 class="section-title">Content refresh queue</h2>
    <div id="refresh" role="region" aria-label="Content refresh queue" tabindex="0"></div>
    <h2 class="section-title">Search traffic (last 28 days)</h2>
    <div id="traffic" role="region" aria-label="Search traffic" tabindex="0"></div>
    <h2 class="section-title">SEO-clean Blogger templates</h2>
    <div id="templates"></div>`;
  const blogWrap = v.querySelector('#blogs');
  if (!state.blogs.length) blogWrap.innerHTML = '<div class="empty">No blogs found on this account.</div>';
  for (const b of state.blogs) {
    const card = el(`<div class="blog-card">
      <h3>${esc(b.name)}</h3><div class="url">${esc(b.url || '')}</div>
      <div class="hint sc-status" style="margin-top:0.5rem">Search Console: ...</div>
      <div class="hint bing-status" style="margin-top:0.35rem">Bing: ...</div>
      <div style="display:flex;gap:0.5rem;margin-top:0.7rem;flex-wrap:wrap">
        <button class="btn-primary">New post</button>
        <button class="btn-ghost sc-setup">Set up Search Console</button>
        <button class="btn-ghost bing-btn">Bing indexing</button>
        <button class="btn-ghost llms-btn">llms.txt</button>
        <button class="btn-ghost money-btn">Monetization</button>
        <button class="btn-ghost orphan-btn">Orphan posts</button>
      </div></div>`);
    card.querySelector('.btn-primary').onclick = () => newPost(b);
    card.querySelector('.llms-btn').onclick = () => showLlmsTxt(b);
    card.querySelector('.money-btn').onclick = () => showMonetization(b);
    card.querySelector('.orphan-btn').onclick = () => showOrphans(b);
    const statusEl = card.querySelector('.sc-status');
    const refreshSc = async () => {
      try {
        const scs = await api(`/searchconsole/${b.id}`);
        statusEl.textContent = scs.status === 'verified'
          ? `Search Console: verified - sitemap submitted ${scs.sitemapSubmittedAt || ''}`
          : scs.status === 'error' ? `Search Console: setup error` : 'Search Console: not set up';
        card.querySelector('.sc-setup').style.display = scs.status === 'verified' ? 'none' : '';
      } catch { statusEl.textContent = 'Search Console: status unavailable'; }
    };
    refreshSc();
    const bingEl = card.querySelector('.bing-status');
    // Every handler below is optional: a missing element must never take the
    // whole dashboard down with it (that is exactly what shipped once).
    const refreshBing = async () => {
      if (!bingEl) return;
      try {
        const bs = await api(`/bing/status?blogId=${encodeURIComponent(b.id)}`);
        if (!bs.configured) { bingEl.textContent = 'Bing: not connected - add BING_API_KEY to turn on URL submission'; return; }
        const quota = bs.quota && Number.isFinite(bs.quota.dailyRemaining) ? ` - ${bs.quota.dailyRemaining} of today's quota left` : '';
        const pending = bs.pending ? ` - ${bs.pending} published post(s) waiting` : '';
        bingEl.textContent = bs.verified ? `Bing: verified${quota}${pending}` : 'Bing: property not verified yet';
      } catch { bingEl.textContent = 'Bing: status unavailable'; }
    };
    refreshBing();
    const bingBtn = card.querySelector('.bing-btn');
    if (bingBtn) bingBtn.onclick = () => showBing(b, refreshBing);
    card.querySelector('.sc-setup').onclick = async () => {
      statusEl.textContent = 'Search Console: verifying + submitting sitemap...';
      try {
        const r = await api(`/searchconsole/${b.id}/setup`, { method: 'POST', body: {} });
        toast(`Search Console ready - sitemap submitted: ${r.sitemapUrl}`);
      } catch (e) { toast(`Setup failed: ${e.message}`, 'alert'); }
      refreshSc();
    };
    blogWrap.appendChild(card);
  }
  // The three sections below the post list render their own empty states, so they
  // are loaded here - before any early return - or they would sit on the page as
  // bare headers whenever the post list is empty.
  loadTemplates();
  loadRefreshQueue();
  loadTraffic();
  loadLedger();

  const postWrap = v.querySelector('#posts');
  if (!state.posts.length) {
    const onBlogger = state.blogs.reduce((n, b) => n + (Number((b.posts || {}).totalItems) || 0), 0);
    postWrap.innerHTML = `<div class="empty">${onBlogger
      ? `No drafts in Blogsmith yet - pick a blog above and start writing. Your ${onBlogger === 1 ? 'blog already has 1 post' : `blogs already have ${onBlogger} posts`} on Blogger; posts you publish from Blogsmith show up in this list too.`
      : 'No drafts or posts yet - pick a blog above and start writing.'}</div>`;
    return;
  }
    const table = el(`<table class="post-table"><caption class="sr-only">Drafts and posts</caption><thead><tr>
    <th scope="col"><span class="sr-only">Select</span></th><th scope="col">Title</th><th scope="col">Blog</th><th scope="col">Status</th><th scope="col">SEO</th><th scope="col">Updated</th><th scope="col"><span class="sr-only">Actions</span></th></tr></thead><tbody></tbody></table>`);
  const tbody = table.querySelector('tbody');
  for (const p of state.posts) {
    const blogName = (state.blogs.find((b) => String(b.id) === String(p.blogId)) || {}).name || p.blogId;
    const seo = p.seoJson ? JSON.parse(p.seoJson).score : null;
    const postTitle = p.title || '(untitled)';
    const tr = el(`<tr>
      <td class="col-pick" data-label="Select"><input type="checkbox" class="rowpick" value="${esc(p.id)}" title="Select for batch publish" aria-label="Select ${esc(p.title || 'untitled')} for batch publish" /></td>
      <td class="col-title" data-label="Title">${esc(p.title || '(untitled)')}</td>
      <td data-label="Blog" title="blog id ${esc(p.blogId)}"><strong class="blog-cell">${esc(blogName)}</strong></td>
      <td data-label="Status"><span class="status ${esc(p.status)}">${esc(p.status.replace('_', ' '))}</span></td>
      <td data-label="SEO">${seo === null ? '-' : seo + '/100'}</td>
      <td data-label="Updated">${esc((p.updatedAt || '').replace('T', ' ').slice(0, 16))}</td>
      <td class="col-actions"><button class="btn-ghost act-open">Open</button> <button class="btn-danger act-del" aria-label="Delete ${esc(p.title || 'untitled')}">Delete</button></td></tr>`);
    tr.onclick = (e) => { if (e.target.closest('button, input, label')) return; openEditor(p.id); };
    tr.querySelector('.act-open').onclick = (e) => { e.stopPropagation(); openEditor(p.id); };
    tr.querySelector('.act-del').onclick = async (e) => {
      e.stopPropagation();
      if (!(await askConfirm(`Delete "${p.title || 'untitled'}"? This only removes the local draft.`, 'Delete draft'))) return;
      await api(`/posts/${p.id}`, { method: 'DELETE' });
      loadDashboard();
    };
    tbody.appendChild(tr);
  }
  postWrap.appendChild(table);
  const batchBtn = document.getElementById('batch-publish');
  const refreshBatchBtn = () => {
    const n = table.querySelectorAll('.rowpick:checked').length;
    batchBtn.style.display = n ? '' : 'none';
    batchBtn.textContent = n > 1 ? `Publish ${n} selected` : 'Publish selected';
  };
  table.querySelectorAll('.rowpick').forEach((cb) => { cb.onchange = refreshBatchBtn; });
  batchBtn.onclick = async () => {
    const ids = [...table.querySelectorAll('.rowpick:checked')].map((cb) => cb.value);
    if (!ids.length) return;
    batchBtn.disabled = true;
    try {
      const r = await api('/posts/batch/publish', { method: 'POST', body: { ids } });
      const okCount = r.results.filter((x) => x.ok).length;
      toast(r.ok ? `Published ${okCount} post${okCount === 1 ? '' : 's'}` : `Published ${okCount}/${ids.length} - check failures`);
    } catch (e) { toast(`Batch publish failed: ${e.message}`, 'alert'); }
    loadDashboard();
  };
}

// Publish ledger: the app's own record of what went out. One row per attempt, written
// by the publish flow - URL, publish time, SEO score, focus keyword, sitemap
// resubmission, and whether anyone recorded asking Google to index the URL. This is
// the panel the week-one metrics report reads, so it shows the honest flags too
// (estimated time, copied from Blogger, dry run, fake provider).
function when(iso) {
  if (!iso) return '-';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso).replace('T', ' ').slice(0, 16);
  return d.toLocaleString(undefined, { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
}

function sitemapCell(r) {
  if (r.sitemapOk === 1) return `Resubmitted<br><span class="hint">${esc(when(r.sitemapResubmittedAt))}</span>`;
  if (r.sitemapOk === 0) return `<span title="${esc(r.sitemapError || '')}">Failed</span>`;
  return `<span class="hint">Not attempted</span>`;
}

// A ledger that is empty because the app was not the thing that published is not
// broken - it just has not caught up with the blog yet. The first dashboard load that
// finds nothing copies the blog's posts in once, so the panel (and the metrics report
// that reads the same record) starts from reality instead of from zero.
let ledgerAutoSynced = false;

async function loadLedger() {
  const wrap = document.getElementById('ledger');
  if (!wrap) return;
  let data;
  try {
    data = await api('/publish-log?limit=50');
    if (!data.rows.length && !ledgerAutoSynced && state.blogs.length) {
      ledgerAutoSynced = true;
      try {
        await api('/publish-log/sync', { method: 'POST', body: {} });
        data = await api('/publish-log?limit=50');
      } catch (e) { /* leave the empty state with its own button */ }
    }
  } catch (e) {
    wrap.innerHTML = `<div class="empty">Could not load the publish ledger: ${esc(e.message)}</div>`;
    return;
  }
  const rows = data.rows || [];
  wrap.innerHTML = '';

  const storeLabel = data.durableStore === 'redis' ? 'Redis'
    : data.durableStore === 'blob' ? 'Vercel Blob'
      : data.durableStore || 'the durable store';
  const durable = data.durableMirror === 'on'
    ? `Durable copy: on (${storeLabel}) - rows survive a cold start.`
    : 'Durable copy: off - these rows live only in this instance.';
  // A publish whose ledger row failed still went out. Say so here rather than leaving
  // a gap in the table that looks like nothing was published.
  const health = data.ledgerHealth || null;
  const ledgerAlert = health && health.ok === false
    ? `<p class="ledger-alert" role="alert">The last ledger write failed: ${esc(health.lastError || 'unknown error')}${health.lastErrorAt ? ` (${esc(health.lastErrorAt)})` : ''}. Any post published since then went out but has no row below.</p>`
    : '';
  const head = el(`<div class="ledger-head">
    <p class="hint">Every publish attempt writes a row here: URL, publish time, SEO score, focus keyword, sitemap resubmission, and whether a Search Console indexing request was recorded. ${esc(durable)}${data.remoteError ? ` Mirror error: ${esc(data.remoteError)}` : ''}</p>${ledgerAlert}
    <div class="ledger-actions">
      <button class="btn-ghost" id="ledger-sync" type="button">Sync from Blogger</button>
      <a class="btn btn-ghost" href="/api/publish-log?format=csv">Download CSV</a>
      <a class="btn btn-ghost" href="/api/publish-log?format=report" target="_blank" rel="noopener">Report JSON</a>
    </div></div>`);
  wrap.appendChild(head);

  const syncBtn = head.querySelector('#ledger-sync');
  syncBtn.onclick = async () => {
    syncBtn.disabled = true;
    syncBtn.textContent = 'Syncing...';
    try {
      const r = await api('/publish-log/sync', { method: 'POST', body: {} });
      // Say what the sync found, not just that it ran: a row that flipped to
      // withdrawn is the one thing a reader of this panel needs to notice.
      const bits = [];
      if (r.added) bits.push(`copied ${r.added} post${r.added === 1 ? '' : 's'} from Blogger`);
      if (r.present) bits.push(`confirmed ${r.present} on the blog`);
      if (r.withdrawn) bits.push(`marked ${r.withdrawn} withdrawn`);
      if (r.unknown) bits.push(`${r.unknown} not verifiable in this run`);
      if (!r.providerAttests) bits.push('the demo provider cannot confirm what is on a real blog, so nothing was withdrawn');
      toast(bits.length ? `Ledger sync: ${bits.join(', ')}` : `Ledger already covers all ${r.scanned} posts on the blog`, r.withdrawn ? 'alert' : undefined);
    } catch (e) { toast(`Sync failed: ${e.message}`, 'alert'); }
    loadLedger();
  };

  if (!rows.length) {
    wrap.appendChild(el(`<div class="empty">Nothing published from this app yet. A row appears the moment a post goes out, or press "Sync from Blogger" to copy the posts the blog already has.</div>`));
    return;
  }

  const table = el(`<table class="post-table" aria-label="Publish ledger"><thead><tr>
    <th scope="col">Post</th><th scope="col">Published</th><th scope="col">SEO</th><th scope="col">Focus keyword</th>
    <th scope="col">Sitemap</th><th scope="col">Indexing requested</th><th scope="col">Status</th></tr></thead><tbody></tbody></table>`);
  const tbody = table.querySelector('tbody');
  for (const r of rows) {
    // A row can now be three things a bare status does not say: a test payload, a
    // post that is no longer on the blog, or one nobody has checked since it went out.
    const status = r.testPayload ? 'test payload'
      : r.withdrawn ? 'withdrawn'
        : r.presenceUnverified ? 'unverified'
          : r.status === 'published' && !r.live ? (r.dryRun ? 'live dry run' : r.status) : r.status;
    const statusClass = r.testPayload ? 'test_payload' : r.withdrawn ? 'withdrawn' : r.presenceUnverified ? 'unverified' : r.status;
    const presenceNote = r.withdrawn
      ? `No longer on the blog${r.withdrawnAt ? ` as of ${when(r.withdrawnAt)}` : ''} - the row is kept, not deleted`
      : r.presenceUnverified ? 'Not checked against the blog since it was published'
        : r.testPayload ? 'A test payload: kept in the record, counted nowhere' : '';
    const sourceNote = r.source === 'blogger_sync' ? 'Copied from Blogger - the app did not observe this publish'
      : r.source === 'backfill' ? 'Backfilled from the draft store - publish time is the last edit' : '';
    const tr = el(`<tr>
      <td class="col-title" data-label="Post">${r.url ? `<a href="${esc(r.url)}" target="_blank" rel="noopener">${esc(r.title || '(untitled)')}</a>` : esc(r.title || '(untitled)')}${r.url ? `<div class="hint ledger-url">${esc(r.url)}</div>` : ''}${sourceNote ? `<div class="hint">${esc(sourceNote)}</div>` : ''}</td>
      <td data-label="Published">${esc(when(r.publishedAt))}${r.publishedAtEstimated ? '<br><span class="hint">estimated</span>' : ''}</td>
      <td data-label="SEO">${typeof r.seoScore === 'number' ? `${r.seoScore}/100` : '<span class="hint">not recorded</span>'}</td>
      <td data-label="Focus keyword">${r.focusKeyword ? esc(r.focusKeyword) : '<span class="hint">not recorded</span>'}</td>
      <td data-label="Sitemap">${sitemapCell(r)}</td>
      <td data-label="Indexing requested"><span title="${esc(r.indexingRequestedNote || '')}">${r.indexingRequested ? 'Yes' : 'No'}</span>${!r.indexingRequested && r.status === 'published' ? ' <button class="btn-ghost btn-sm act-index" type="button">Mark requested</button>' : ''}</td>
      <td data-label="Status"><span class="status ${esc(statusClass)}">${esc(String(status).replace('_', ' '))}</span><div class="hint">${esc(r.provider || '')}${r.error ? ` - ${esc(r.error)}` : ''}</div>${presenceNote ? `<div class="hint">${esc(presenceNote)}</div>` : ''}</td></tr>`);
    const indexBtn = tr.querySelector('.act-index');
    if (indexBtn) {
      indexBtn.onclick = async () => {
        if (!(await askConfirm('Record that this URL was submitted for indexing in the Search Console UI?', 'Record it'))) return;
        indexBtn.disabled = true;
        try {
          await api(`/publish-log/${r.id}/indexing-requested`, { method: 'POST', body: { requested: true, note: 'recorded from the dashboard' } });
          toast('Indexing request recorded on the ledger row');
        } catch (e) { toast(`Could not record it: ${e.message}`, 'alert'); }
        loadLedger();
      };
    }
    tbody.appendChild(tr);
  }
  wrap.appendChild(table);
}

// Content refresh queue: AI citations decay in about a month - old live posts
// get flagged here, and one click re-publishes (fresh sitemap hint + new date).
async function loadRefreshQueue() {
  const wrap = document.getElementById('refresh');
  if (!wrap) return;
  try {
    const data = await api('/refresh-queue');
    if (!data.items.length) {
      wrap.innerHTML = `<div class="empty">Nothing stale. Live posts older than ${data.refreshAfterDays} days without an update will appear here - freshness is the one signal AI engines and Google both reward.</div>`;
      return;
    }
    const table = el(`<table class="post-table"><caption class="sr-only">Content refresh queue</caption><thead><tr>
      <th scope="col">Post</th><th scope="col">Stale for</th><th scope="col"><span class="sr-only">Actions</span></th></tr></thead><tbody></tbody></table>`);
    const tbody = table.querySelector('tbody');
    for (const p of data.items) {
      const tr = el(`<tr>
        <td class="col-title" data-label="Post">${esc(p.title || '(untitled)')}</td>
        <td data-label="Stale for"><span class="status scheduled">${p.daysSinceUpdate} days</span></td>
        <td class="col-actions" style="white-space:nowrap"><button class="btn-primary">Refresh now</button> <button class="btn-ghost">Open</button></td></tr>`);
      const [refreshBtn, openBtn] = tr.querySelectorAll('button');
      refreshBtn.onclick = async () => {
        refreshBtn.disabled = true;
        try {
          await api(`/posts/${p.id}/publish`, { method: 'POST', body: { mode: 'publish' } });
          toast(`Refreshed: ${p.title || 'post'} re-published with a fresh date`);
        } catch (e) { toast(`Refresh failed: ${e.message}`, 'alert'); }
        loadDashboard();
      };
      openBtn.onclick = () => openEditor(p.id);
      tbody.appendChild(tr);
    }
    wrap.innerHTML = '';
    wrap.appendChild(table);
  } catch { wrap.innerHTML = '<div class="empty">Could not load the refresh queue.</div>'; }
}

// Search traffic: observed Search Console performance matched to posts.
async function loadTraffic() {
  const wrap = document.getElementById('traffic');
  if (!wrap) return;
  const blocks = [];
  for (const b of state.blogs) {
    try {
      const data = await api(`/searchconsole/${b.id}/performance`);
      if (!data.items.length) continue;
      blocks.push({ blog: b, items: data.items });
    } catch { /* blog without SC access is skipped */ }
  }
  if (!blocks.length) {
    wrap.innerHTML = '<div class="empty">Publish a post and its real clicks, impressions and average position will appear here (observed Search Console data).</div>';
    return;
  }
  wrap.innerHTML = '';
  for (const { blog, items } of blocks) {
    const table = el(`<table class="post-table" style="margin-bottom:1rem"><caption class="table-caption">${esc(blog.name || 'Blog')}</caption><thead><tr>
      <th scope="col">${esc(blog.name || 'Blog')}</th><th scope="col">Clicks</th><th scope="col">Impressions</th><th scope="col">CTR</th><th scope="col">Avg position</th></tr></thead><tbody></tbody></table>`);
    const tbody = table.querySelector('tbody');
    for (const it of items.slice(0, 10)) {
      tbody.appendChild(el(`<tr>
        <td class="col-title" data-label="${esc(blog.name || 'Blog')}">${esc(it.title)}</td>
        <td data-label="Clicks">${it.clicks}</td><td data-label="Impressions">${it.impressions}</td>
        <td data-label="CTR">${it.ctr}%</td><td data-label="Avg position">${it.position === null ? '-' : it.position}</td></tr>`));
    }
    wrap.appendChild(table);
  }
}

async function loadTemplates() {
  const wrap = document.getElementById('templates');
  if (!wrap) return;
  try {
    const data = await api('/templates');
    if (!data.items.length) {
      wrap.innerHTML = '<div class="empty">Template library is being curated - fast, mobile-first Blogger themes will appear here.</div>';
      return;
    }
    const grid = el('<div class="blog-grid"></div>');
    for (const t of data.items) {
      const card = el(`<div class="blog-card">
        <h3>${esc(t.name)}</h3><div class="url">${esc(t.description || '')}</div>
        <div class="hint" style="margin-top:0.4rem">v${esc(t.version || '1')} by ${esc(t.author || 'unknown')}</div>
        <div style="display:flex;gap:0.5rem;margin-top:0.7rem">
          <a class="btn btn-primary" href="${esc(t.downloadUrl)}" download ${t.available ? '' : 'aria-disabled="true" tabindex="-1"'}>Download XML</a>
          <button class="btn-ghost">Install steps</button>
        </div></div>`);
      card.querySelector('.btn-ghost').onclick = () => showInstallSteps(t.guide ? `/templates/${t.guide}` : data.installGuideUrl);
      grid.appendChild(card);
    }
    wrap.innerHTML = '';
    wrap.appendChild(grid);
  } catch { wrap.innerHTML = '<div class="empty">Could not load templates.</div>'; }
}

async function showLlmsTxt(blog) {
  const modal = openModal(`<div class="modal-backdrop"><div class="modal">
    <h3>llms.txt - ${esc(blog.name || 'blog')}</h3>
    <p class="hint">A standard file that describes this blog to AI crawlers (ChatGPT, Gemini, Claude, Perplexity), generated live from your published posts. Honest expectation: studies find most llms.txt files get few or no crawler requests yet - treat it as a free maybe, not a traffic driver. Blogger can't host root files, so serve it from wherever Blogsmith is deployed, or paste it into any static host.</p>
    <pre style="white-space:pre-wrap" id="llms-body">Loading...</pre>
    <div class="row">
      <button class="btn-ghost" id="llms-copy">Copy</button>
      <button class="btn-primary" id="llms-dl">Download llms.txt</button>
      <button class="btn-ghost" id="close-modal">Close</button>
    </div></div></div>`);
  const close = modal.close;
  let text = '';
  try {
    const res = await fetch(`/api/blogs/${encodeURIComponent(blog.id)}/llms.txt`);
    text = await res.text();
    if (!res.ok) throw new Error(text);
  } catch (e) { text = `Could not generate llms.txt: ${e.message}`; }
  modal.querySelector('#llms-body').textContent = text;
  modal.querySelector('#llms-copy').onclick = async () => { try { await navigator.clipboard.writeText(text); toast('llms.txt copied'); } catch { toast('Copy failed - select the text manually', 'alert'); } };
  modal.querySelector('#llms-dl').onclick = () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([text], { type: 'text/plain' }));
    a.download = 'llms.txt';
    a.click();
    URL.revokeObjectURL(a.href);
  };
}

// ---------- Bing URL submission ----------
// Google has no way to ask for a blog post to be indexed; Bing does, and its URL
// Submission API needs nothing hosted on the blog, which is what makes it usable
// on a .blogspot.com site (IndexNow needs a key file Blogger cannot serve).
async function showBing(blog, onDone) {
  const modal = el(`<div class="modal-backdrop"><div class="modal">
    <h3>Bing indexing - ${esc(blog.name || 'blog')}</h3>
    <p class="hint">Every publish sends the new post URL to Bing here. Anything missed - a scheduled post going live, a failed call, a post edited after it was submitted - shows up as waiting below and one click sends it.</p>
    <div id="bing-body"><div class="hint" style="padding:0.4rem 0">Checking...</div></div>
    <div class="row" style="margin-top:0.8rem">
      <button class="btn-primary" id="bing-submit">Submit waiting URLs</button>
      <button class="btn-ghost" id="bing-sitemap">Submit sitemap</button>
      <button class="btn-ghost" id="bing-quota">Recheck quota</button>
      <button class="btn-ghost" id="close-modal">Close</button>
    </div></div></div>`);
  document.body.appendChild(modal);
  const close = () => { modal.remove(); if (onDone) onDone(); };
  modal.querySelector('#close-modal').onclick = close;
  modal.onclick = (e) => { if (e.target === modal) close(); };

  const render = async (refresh) => {
    const box = modal.querySelector('#bing-body');
    let s;
    try { s = await api(`/bing/status?blogId=${encodeURIComponent(blog.id)}${refresh ? '&refresh=1' : ''}`); }
    catch (e) { box.innerHTML = `<div class="empty">Could not load: ${esc(e.message)}</div>`; return; }
    if (!s.configured) {
      box.innerHTML = `<div class="check"><span class="dot fail"></span><div><div class="label">Bing is not connected yet</div>
        <div class="detail">1. In Bing Webmaster Tools add the blog and pick <strong>Import from Google Search Console</strong> - the property is verified automatically, no meta tag or file needed.<br>
        2. Settings &gt; API Access &gt; API Key &gt; Generate.<br>
        3. Set <code>BING_API_KEY</code> in the environment and redeploy. Quota and submissions then appear here.</div></div></div>`;
      return;
    }
    const q = s.quota || {};
    const rows = [
      ['Property', s.siteUrl, s.verified ? 'pass' : 'warn'],
      ['Verified in Bing', s.verified ? 'yes' : 'no - finish verification in Bing Webmaster Tools', s.verified ? 'pass' : 'warn'],
      ['Quota left today', Number.isFinite(q.dailyRemaining) ? `${q.dailyRemaining} URLs (resets at midnight UTC)` : 'unknown - press Recheck quota', Number.isFinite(q.dailyRemaining) && q.dailyRemaining > 0 ? 'pass' : 'warn'],
      ['Quota left this month', Number.isFinite(q.monthlyRemaining) ? `${q.monthlyRemaining} URLs` : 'unknown', 'pass'],
      ['Published posts waiting', String(s.pending), s.pending ? 'warn' : 'pass'],
    ];
    box.innerHTML = rows.map(([k, v, d]) => `<div class="check"><span class="dot ${d}"></span><div><div class="label">${esc(k)}</div><div class="detail">${esc(v)}</div></div></div>`).join('')
      + (s.error ? `<div class="hint" style="margin-top:0.4rem">${esc(s.error)}</div>` : '')
      + '<div class="section-title" style="margin-top:0.8rem">Recent submissions</div>'
      + (s.recent.length
        ? `<div>${s.recent.map((r) => `<div style="padding:0.4rem 0;border-bottom:1px solid var(--line)">
            <div style="font-size:0.85rem;word-break:break-all">${esc(r.url)}</div>
            <div class="hint">${esc(r.status)}${r.message ? ' - ' + esc(r.message) : ''} - ${esc(String(r.createdAt || '').replace('T', ' '))}</div></div>`).join('')}</div>`
        : '<div class="empty">Nothing submitted yet.</div>');
  };
  render(false);

  const submitBtn = modal.querySelector('#bing-submit');
  submitBtn.onclick = async () => {
    submitBtn.disabled = true;
    submitBtn.textContent = 'Submitting...';
    try {
      const r = await api('/bing/submit', { method: 'POST', body: { blogId: blog.id } });
      const n = (r.submitted || []).length;
      toast(r.note ? r.note : n ? `Sent ${n} URL${n === 1 ? '' : 's'} to Bing${r.errors && r.errors.length ? ' - one batch failed' : ''}` : 'Nothing to submit');
    } catch (e) { toast(`Bing submit failed: ${e.message}`); }
    submitBtn.disabled = false;
    submitBtn.textContent = 'Submit waiting URLs';
    render(true);
  };
  modal.querySelector('#bing-sitemap').onclick = async () => {
    try {
      const r = await api('/bing/sitemap', { method: 'POST', body: { blogId: blog.id } });
      toast(`Sitemap sent to Bing: ${r.sitemapUrl}`);
    } catch (e) { toast(`Sitemap failed: ${e.message}`); }
  };
  modal.querySelector('#bing-quota').onclick = () => render(true);
}

// ---------- monetization readiness kit ----------
async function showMonetization(blog) {
  const modal = openModal(`<div class="modal-backdrop"><div class="modal">
    <h3>Monetization readiness - ${esc(blog.name || 'blog')}</h3>
    <p class="hint">What AdSense (and later, premium ad networks) look for before approving a blog. Green items are done; the page generator below fixes the legal pages in one click.</p>
    <div id="money-checks"><div class="hint" style="padding:0.4rem 0">Checking...</div></div>
    <div class="section-title" style="margin-top:0.8rem">Legal pages</div>
    <div class="hint" id="money-aff"></div>
    <div class="row" id="money-pages" style="margin-top:0.4rem"></div>
    <div class="row" style="margin-top:0.8rem"><button class="btn-ghost" id="close-modal">Close</button></div>
  </div></div>`);
  const close = modal.close;

  const render = async () => {
    let d;
    try { d = await api(`/blogs/${encodeURIComponent(blog.id)}/monetization`); }
    catch (e) { modal.querySelector('#money-checks').innerHTML = `<div class="empty">Could not load: ${esc(e.message)}</div>`; return; }
    const list = modal.querySelector('#money-checks');
    list.innerHTML = '';
    for (const c of d.checklist) {
      list.appendChild(el(`<div class="check"><span class="dot ${c.status}" aria-hidden="true"></span>
        <div><div class="label">${statusPrefix(c.status)}${esc(c.label)}${c.manual ? ' <span class="hint">(confirm)</span>' : ''}</div>
        <div class="detail">${esc(c.detail)}</div></div></div>`));
    }
    modal.querySelector('#money-aff').textContent = d.affiliateLinks
      ? `${d.affiliateLinks} affiliate link(s) found in published posts - a Disclosure page is required.`
      : 'No affiliate links in published posts yet.';
    const pagesRow = modal.querySelector('#money-pages');
    pagesRow.innerHTML = '';
    for (const kind of ['privacy', 'about', 'disclosure']) {
      const done = d.pages[kind];
      const b2 = el(`<button class="${done ? 'btn-ghost' : 'btn-primary'}">${done ? 'Regenerate' : 'Generate'} ${kind === 'privacy' ? 'Privacy Policy' : kind === 'about' ? 'About' : 'Affiliate Disclosure'}</button>`);
      b2.onclick = async () => {
        b2.disabled = true;
        b2.textContent = 'Generating...';
        try {
          const r = await api(`/blogs/${encodeURIComponent(blog.id)}/monetization/page`, { method: 'POST', body: { kind } });
          toast(r.dryRun ? `${r.title} page built (dry run - payload stored, nothing sent)` : `${r.title} page published${r.url ? ': ' + r.url : ''}`);
          render();
        } catch (e) { toast(`Page failed: ${e.message}`, 'alert'); b2.disabled = false; }
      };
      pagesRow.appendChild(b2);
    }
  };
  render();
}

// ---------- orphan-post detection ----------
async function showOrphans(blog) {
  const modal = openModal(`<div class="modal-backdrop"><div class="modal">
    <h3>Orphan posts - ${esc(blog.name || 'blog')}</h3>
    <p class="hint">Published posts no other post links to. Crawlers rarely find them and readers never do - open a related post and use "Suggest links" to fix each one.</p>
    <div id="orphan-list"><div class="hint" style="padding:0.4rem 0">Scanning internal links...</div></div>
    <div class="row" style="margin-top:0.8rem"><button class="btn-ghost" id="close-modal">Close</button></div>
  </div></div>`);
  let d;
  try { d = await api(`/blogs/${encodeURIComponent(blog.id)}/orphans`); }
  catch (e) { modal.querySelector('#orphan-list').innerHTML = `<div class="empty">Scan failed: ${esc(e.message)}</div>`; return; }
  const list = modal.querySelector('#orphan-list');
  list.innerHTML = '';
  list.appendChild(el(`<div class="hint" style="margin-bottom:0.5rem">${d.orphanCount} orphan(s) across ${d.total} published post(s).</div>`));
  if (!d.orphans.length) list.appendChild(el('<div class="empty">No orphans - every published post has at least one internal link pointing to it.</div>'));
  for (const o of d.orphans) {
    list.appendChild(el(`<div class="check"><span class="dot fail" aria-hidden="true"></span>
      <div><div class="label">${statusPrefix('fail')}${esc(o.title)}</div>
      <div class="detail">${esc(o.url)} - 0 internal links point here</div></div></div>`));
  }
  for (const l of (d.linked || []).slice(0, 8)) {
    list.appendChild(el(`<div class="check"><span class="dot ${l.inbound >= 2 ? 'pass' : 'warn'}" aria-hidden="true"></span>
      <div><div class="label">${statusPrefix(l.inbound >= 2 ? 'pass' : 'warn')}${esc(l.title)}</div>
      <div class="detail">${l.inbound} internal link(s) point here${l.inbound === 1 ? ' - one more would help' : ''}</div></div></div>`));
  }
}

async function showInstallSteps(url) {
  const md = await fetch(url || '/templates/INSTALL.md').then((r) => r.text()).catch(() => 'Install guide unavailable.');
  const modal = openModal(`<div class="modal-backdrop"><div class="modal">
    <h3>Installing a template</h3>
    <pre style="white-space:pre-wrap">${esc(md)}</pre>
    <div class="row"><button class="btn-ghost" id="close-modal">Close</button></div></div></div>`);
}

async function newPost(blog) {
  const post = await api('/posts', { method: 'POST', body: { blogId: blog.id, title: '' } });
  openEditor(post.id);
}

// ---------- editor ----------
async function openEditor(id) {
  const post = await api(`/posts/${id}`);
  state.post = post;
  state.dirty = false;
  const v = view();
  v.innerHTML = `
    <div class="editor-layout">
      <div class="editor-main">
        <label class="sr-only" for="f-title">Post title</label>
        <input class="editor-title" id="f-title" placeholder="Post title - this becomes the H1" value="${esc(post.title)}" />
        <div class="toolbar" id="toolbar" role="toolbar" aria-label="Text formatting"></div>
        <div id="editor"></div>
        <div class="post-details" id="post-details">
          <button type="button" class="details-toggle" id="details-toggle" aria-expanded="false" aria-controls="post-fields">
            <span>Post details</span><span class="details-hint">keyword, description, labels</span><span class="chev" aria-hidden="true">&#9662;</span>
          </button>
          <div class="post-fields" id="post-fields">
            <label for="f-keyword">Focus keyword</label>
            <input id="f-keyword" placeholder="e.g. mobile photography tips" value="${esc(post.focusKeyword)}" />
            <label for="f-meta">Search description (meta description)</label>
            <textarea id="f-meta" rows="2" placeholder="120-160 characters shown in Google results">${esc(post.metaDescription)}</textarea>
            <label for="f-labels">Labels</label>
            <input id="f-labels" placeholder="Comma separated, e.g. Photography, Guides" value="${esc(JSON.parse(post.labels || '[]').join(', '))}" />
            <label for="f-img-credit">Image credit and source</label>
            <input id="f-img-credit" placeholder="Who made the picture, and the page it came from" value="${esc((post.imageSource && post.imageSource.credit) || '')}" />
            <p class="hint">A post cannot publish without this: the gate refuses an image whose source is not recorded.</p>
          </div>
        </div>
        <div class="publish-bar" id="publish-bar">
          <div class="publish-primary">
            <span class="publish-blog" id="publish-blog" title="blog id ${esc(post.blogId)}">to ${post.status === 'published' || post.bloggerPostId
              ? esc((state.blogs.find((b) => String(b.id) === String(post.blogId)) || {}).name || post.blogId)
              : `<label class="sr-only" for="f-blog">Blog</label><select id="f-blog" title="Which blog this draft publishes to">${state.blogs.map((b) => `<option value="${esc(String(b.id))}"${String(b.id) === String(post.blogId) ? ' selected' : ''}>${esc(b.name || b.url || b.id)}</option>`).join('')}</select>`}</span>
            <button class="btn-primary" id="pub-now">Publish now</button>
            <button class="btn-ghost" id="pub-draft">Save draft</button>
            ${post.bloggerPostId && post.publishedUrl ? '<button class="btn-ghost" id="pub-update" title="Change the live page without changing its URL">Update live post</button>' : ''}
            <button class="btn-ghost publish-more-toggle" id="more-toggle" aria-expanded="false" aria-controls="publish-more">More</button>
          </div>
          <div class="publish-more" id="publish-more">
            <label class="sr-only" for="schedule-at">Schedule date and time</label>
            <input type="datetime-local" id="schedule-at" />
            <button class="btn-ghost" id="pub-schedule">Schedule</button>
            <button class="btn-ghost" id="suggest-links">Suggest links</button>
            <button class="btn-ghost" id="qa-suggest">Suggest Q&amp;A block</button>
            <button class="btn-ghost" id="insert-disclosure" title="Adds an FTC affiliate disclosure at the top of the post">Insert disclosure</button>
            <button class="btn-ghost" id="repurpose">Repurpose for social</button>
            <button class="btn-ghost" id="share-kit">Share kit</button>
            <button class="btn-ghost" id="view-payload">View payload</button>
            ${post.bloggerPostId && post.publishedUrl ? '<button class="btn-ghost" id="rev-history">Revision history</button>' : ''}
            <span class="save-state" id="save-state" role="status" aria-live="polite"></span>
            <div class="hint publish-hint" id="pub-hint"></div>
          </div>
        </div>
      </div>
      <div class="seo-panel">
        <div class="seo-score" id="seo-score"></div>
        <div id="seo-checks"></div>
        <h2 class="section-title" style="margin-top:1rem">Writing quality</h2>
        <div id="lint-list"></div>
        <div class="section-title" style="margin-top:1rem">Claim check</div>
        <button class="btn-ghost" id="claims-sources" style="width:100%">Sources</button>
        <div id="claims-list"></div>
                <h2 class="section-title" style="margin-top:1rem">Keyword ideas</h2>

        <button class="btn-ghost" id="kw-ideas" style="width:100%">Get ideas for focus keyword</button>
        <button class="btn-ghost" id="kw-research" style="width:100%;margin-top:0.4rem">Deep research (scored, slower)</button>
        <button class="btn-ghost" id="kw-questions" style="width:100%;margin-top:0.4rem">Find questions people ask</button>
        <div id="kw-list"></div>
      </div>
    </div>`;

  document.getElementById('pub-hint').textContent = state.me.livePublishingEnabled
    ? 'LIVE publishing is enabled: Publish now posts directly to your Blogger blog.'
    : state.me.provider === 'fake'
      ? 'Demo mode: publishing simulates the Blogger API - you can review the exact payload that would be sent.'
      : 'Dry run: the full Blogger payload is built and stored for review, but nothing is sent (set PUBLISH_MODE=live to enable).';

  // Phone-only disclosures: post details and the secondary publish actions stay
  // out of the writing column until asked for. On desktop both are always open
  // (the toggles are display:none there), so the handlers only matter on phones.
  const detailsToggle = document.getElementById('details-toggle');
  const postDetails = document.getElementById('post-details');
  detailsToggle.onclick = () => {
    const open = !postDetails.classList.contains('open');
    postDetails.classList.toggle('open', open);
    detailsToggle.setAttribute('aria-expanded', String(open));
  };
  const moreToggle = document.getElementById('more-toggle');
  const publishMore = document.getElementById('publish-more');
  const setMore = (open) => {
    publishMore.classList.toggle('open', open);
    moreToggle.setAttribute('aria-expanded', String(open));
  };
  moreToggle.onclick = (ev) => { ev.stopPropagation(); setMore(!publishMore.classList.contains('open')); };
  document.addEventListener('click', (ev) => {
    if (publishMore.classList.contains('open') && !publishMore.contains(ev.target) && !moreToggle.contains(ev.target)) setMore(false);
  });

  buildToolbar();
  state.editor = new Editor({
    element: document.getElementById('editor'),
    extensions: [
      StarterKit.configure({ heading: { levels: [2, 3, 4] }, link: false }),
      LinkWithRel.configure({ openOnClick: false }),
      ImageWithAlt.configure({ inline: false }),
      Figure,
      Figcaption,
      // Tables: a measured piece compares numbers in a table. Without these nodes the
      // pasted table collapsed into one paragraph of pipe characters, which is what the
      // live post was showing where its cost comparison should be.
      Table.configure({ resizable: false }),
      TableRow,
      TableHeader,
      TableCell,
      Placeholder.configure({ placeholder: 'Start writing... drop images anywhere. H2/H3 subheadings, links and lists all count toward your SEO score.' }),
    ],
    content: post.html || '',
    onUpdate: () => { markDirty(); scheduleAnalyze(); refreshToolbar(); },
    onSelectionUpdate: refreshToolbar,
    editorProps: {
      attributes: { role: 'textbox', 'aria-multiline': 'true', 'aria-label': 'Post body' },
      handleDrop: (view, event) => {
        const file = event.dataTransfer && [...event.dataTransfer.files].find((f) => f.type.startsWith('image/'));
        if (file) { event.preventDefault(); uploadImage(file); return true; }
        return false;
      },
      handlePaste: (view, event) => {
        const file = event.clipboardData && [...event.clipboardData.files].find((f) => f.type.startsWith('image/'));
        if (file) { uploadImage(file); return true; }
        return false;
      },
    },
  });

  ['f-title', 'f-keyword', 'f-meta', 'f-labels', 'f-img-credit'].forEach((fid) => {
    document.getElementById(fid).addEventListener('input', () => { markDirty(); scheduleAnalyze(); });
  });

  // The credit is one line and it is nearly always replaced, not edited. A fill by
  // keystrokes inserts at the caret, so on 21 December three credits stacked on top of
  // each other in this field. Selecting the line when it takes focus makes the next
  // keystroke replace it, for a writer on a phone and for a fill that types.
  const creditField = document.getElementById('f-img-credit');
  if (creditField) creditField.addEventListener('focus', () => creditField.select());

  document.getElementById('pub-now').onclick = () => publish('publish');
  document.getElementById('pub-draft').onclick = () => publish('draft');
  const updateBtn = document.getElementById('pub-update');
  if (updateBtn) updateBtn.onclick = () => updatePublishedModal();
  const historyBtn = document.getElementById('rev-history');
  if (historyBtn) historyBtn.onclick = () => revisionsModal();
  // The blog selector. Moving a draft is a real write, so it goes to the record and comes
  // back with the id the server accepted; on any refusal the selector snaps back to the blog
  // the draft is actually on, rather than showing a move that did not happen.
  const blogSel = document.getElementById('f-blog');
  if (blogSel) {
    blogSel.onchange = async () => {
      const wanted = blogSel.value;
      const before = state.post.blogId;
      blogSel.disabled = true;
      try {
        const next = await api(`/posts/${state.post.id}`, { method: 'PUT', body: { blogId: wanted } });
        state.post.blogId = next.blogId;
        const name = (state.blogs.find((b) => String(b.id) === String(next.blogId)) || {}).name || next.blogId;
        const label = document.getElementById('publish-blog');
        if (label) label.title = `blog id ${next.blogId}`;
        toast(`This draft now publishes to ${name}`);
      } catch (e) {
        blogSel.value = before;
        toast(`Could not move the draft: ${e.message}`, 'alert');
      } finally {
        blogSel.disabled = false;
      }
    };
  }
  document.getElementById('pub-schedule').onclick = () => {
    const when = document.getElementById('schedule-at').value;
    if (!when) return toast('Pick a date/time to schedule first', 'alert');
    publish('schedule', when);
  };
  document.getElementById('view-payload').onclick = showPayload;
  document.getElementById('claims-sources').onclick = sourcesModal;
  document.getElementById('suggest-links').onclick = suggestLinks;
  document.getElementById('qa-suggest').onclick = qaSuggest;
  document.getElementById('insert-disclosure').onclick = insertDisclosure;
  document.getElementById('repurpose').onclick = repurposeModal;
  document.getElementById('share-kit').onclick = shareKitModal;
  document.getElementById('kw-ideas').onclick = keywordIdeas;
  document.getElementById('kw-research').onclick = keywordResearch;
  document.getElementById('kw-questions').onclick = questionIdeas;

  analyze();
  lint();
  claims();
}

function buildToolbar() {
  const bar = document.getElementById('toolbar');
  const items = [
    ['Bold', (e) => e.chain().focus().toggleBold().run(), (e) => e.isActive('bold')],
    ['Italic', (e) => e.chain().focus().toggleItalic().run(), (e) => e.isActive('italic')],
    ['H2', (e) => e.chain().focus().toggleHeading({ level: 2 }).run(), (e) => e.isActive('heading', { level: 2 })],
    ['H3', (e) => e.chain().focus().toggleHeading({ level: 3 }).run(), (e) => e.isActive('heading', { level: 3 })],
    ['Quote', (e) => e.chain().focus().toggleBlockquote().run(), (e) => e.isActive('blockquote')],
    ['List', (e) => e.chain().focus().toggleBulletList().run(), (e) => e.isActive('bulletList')],
    ['1. List', (e) => e.chain().focus().toggleOrderedList().run(), (e) => e.isActive('orderedList')],
    ['Link', setLink, (e) => e.isActive('link')],
    ['Sponsored', toggleSponsored, (e) => /\bsponsored\b/.test(String(e.getAttributes('link').rel || ''))],
    ['Image', pickImage, () => false],
    ['Stock photo', stockPicker, () => false],
    ['HTML', toggleHtmlView, () => Boolean(document.getElementById('html-view'))],
  ];
  bar.innerHTML = '';
  for (const [label, run, active] of items) {
    const b = el(`<button type="button" aria-pressed="false">${esc(label)}</button>`);
    b._activeFn = active;
    b.onclick = (ev) => { ev.preventDefault(); run(state.editor); refreshToolbar(); };
    bar.appendChild(b);
  }
}

// A body that a writer pastes or a desk fills arrives as HTML, and a contenteditable
// given a bulk fill holds the tags as text. This view takes the piece as text and hands
// it to the editor's own parser, which is the only path that keeps every character and
// every heading: a 13,000-character body came through a bulk fill showing "<p><strong>
// Oracle..." as characters. setContent also replaces the document, so a second paste
// cannot leave a copy of the opening paragraph behind.
function toggleHtmlView() {
  const open = document.getElementById('html-view');
  if (open) { open.remove(); return; }
  const host = document.getElementById('editor');
  if (!host || !state.editor) return;
  const wrap = el(`<div id="html-view" class="html-view">
    <label for="html-body">Body HTML - paste the whole piece, then Apply. This replaces the body; headings, links, images and captions are kept.</label>
    <textarea id="html-body" spellcheck="false" rows="12" placeholder="<p>The piece...</p>"></textarea>
    <div class="row">
      <button class="btn-primary" id="html-apply">Apply to the editor</button>
      <button class="btn-ghost" id="html-cancel">Cancel</button>
      <span class="hint" id="html-count"></span>
    </div></div>`);
  host.parentNode.insertBefore(wrap, host);
  const ta = wrap.querySelector('#html-body');
  const count = () => { wrap.querySelector('#html-count').textContent = `${ta.value.length.toLocaleString()} characters`; };
  ta.value = state.editor.getHTML();
  count();
  ta.addEventListener('input', count);
  wrap.querySelector('#html-cancel').onclick = () => wrap.remove();
  wrap.querySelector('#html-apply').onclick = () => {
    const html = prepareBodyHtml(ta.value);
    if (!html) return toast('Paste the body first', 'alert');
    state.editor.commands.setContent(html, false);
    markDirty();
    scheduleAnalyze();
    wrap.remove();
    toast(`Body replaced - ${html.length.toLocaleString()} characters`);
  };
  ta.focus();
}

function refreshToolbar() {
  const bar = document.getElementById('toolbar');
  if (!bar || !state.editor) return;
  bar.querySelectorAll('button').forEach((b) => {
    try {
      const on = !!(b._activeFn && b._activeFn(state.editor));
      b.classList.toggle('active', on);
      b.setAttribute('aria-pressed', String(on));
    } catch { /* noop */ }
  });
}

function setLink(editor) {
  const prev = editor.getAttributes('link').href || '';
  const url = prompt('Link URL (https://...)', prev);
  if (url === null) return;
  if (url === '') editor.chain().focus().unsetLink().run();
  else editor.chain().focus().setLink({ href: url }).run();
}

// Toggle rel="sponsored noopener" on the link under the cursor/selection.
// Google requires paid (affiliate) links to be tagged; the monetization check
// in the sidebar flags any that are not.
function toggleSponsored(editor) {
  if (!editor.isActive('link')) return toast('Select a link first, then mark it sponsored');
  const attrs = editor.getAttributes('link');
  const rel = String(attrs.rel || '');
  const next = /\bsponsored\b/.test(rel)
    ? rel.replace(/\s*\bsponsored\b/, '').replace(/\s*\bnoopener\b/, '').trim() || null
    : `${rel} sponsored noopener`.trim();
  editor.chain().focus().extendMarkRange('link').updateAttributes('link', { rel: next }).run();
  toast(next ? 'Link tagged rel="sponsored noopener"' : 'Sponsored tag removed');
}
function pickImage() {
  const input = el('<input type="file" accept="image/*" style="display:none" />');
  document.body.appendChild(input);
  input.onchange = () => { if (input.files[0]) uploadImage(input.files[0]); input.remove(); };
  input.click();
}

async function uploadImage(file) {
  const alt = file.name.replace(/\.[a-z]+$/i, '').replace(/[-_]+/g, ' ').trim() || 'image';
  toast('Compressing and uploading image...');
  const form = new FormData();
  form.append('image', file);
  form.append('alt', alt);
  try {
    const img = await api('/images', { method: 'POST', form });
    state.editor.chain().focus().insertContent(img.html + '<p></p>').run();
    const saved = Math.max(0, 100 - Math.round((img.variants.reduce((a, v) => a + v.bytes, 0) / Math.max(1, img.bytesIn)) * 100));
    toast(`Image optimized to WebP (${saved}% smaller) and inserted responsively.`);
  } catch (e) {
    toast(`Image upload failed: ${e.message}`, 'alert');
  }
}

// ---------- stock photo picker ----------
function stockPicker() {
  const modal = openModal(`<div class="modal-backdrop"><div class="modal modal-wide">
    <h3>Stock photos</h3>
    <p class="hint" id="stock-provider-hint"></p>
    <div class="row" style="margin-bottom:0.8rem">
      <label class="sr-only" for="stock-q">Search stock photos</label>
      <input id="stock-q" placeholder="Search photos, e.g. misty forest hike" style="flex:1" value="${esc(document.getElementById('f-keyword').value.trim() || document.getElementById('f-title').value.trim())}" />
      <button class="btn-primary" id="stock-go">Search</button>
      <button class="btn-ghost" id="close-modal">Close</button>
    </div>
    <div id="stock-grid"><div class="hint" style="padding:0.4rem 0">Search to see photos. Alt text is written automatically from the photo description and inserted with the image.</div></div>
  </div></div>`);
  const close = modal.close;
  const grid = modal.querySelector('#stock-grid');
  const search = async () => {
    const q = modal.querySelector('#stock-q').value.trim();
    if (!q) return toast('Type what the photo should show', 'alert');
    grid.innerHTML = '<div class="hint" style="padding:0.4rem 0">Searching...</div>';
    try {
      const data = await api(`/stock/search?q=${encodeURIComponent(q)}`);
      modal.querySelector('#stock-provider-hint').textContent = data.provider === 'demo'
        ? 'Demo placeholders - add a free Unsplash or Pexels API key in .env to search real photos (see README). The picker, alt text and optimization work identically either way.'
        : `Photos by ${data.provider === 'unsplash' ? 'Unsplash' : 'Pexels'} (your own free API key). Photographer credit is kept with the image.`;
      grid.innerHTML = '';
      if (!data.results.length) { grid.innerHTML = '<div class="empty">No photos found - try different words.</div>'; return; }
      const tiles = el('<div class="stock-grid"></div>');
      for (const photo of data.results) {
        const tile = el(`<div class="stock-tile">
          <img src="${esc(photo.previewUrl || '')}" alt="${esc(photo.altText)}" loading="lazy" />
          <div class="stock-alt">${esc(photo.altText)}</div>
        </div>`);
        activateOn(tile, () => pickStockPhoto(modal, photo));
        tile.setAttribute('aria-label', `Use photo: ${photo.altText}`);
        tiles.appendChild(tile);
      }
      grid.appendChild(tiles);
    } catch (e) { grid.innerHTML = `<div class="hint" style="padding:0.4rem 0">Stock search failed: ${esc(e.message)}</div>`; }
  };
  modal.querySelector('#stock-go').onclick = search;
  modal.querySelector('#stock-q').onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); search(); } };
  if (modal.querySelector('#stock-q').value.trim()) search();
}

function pickStockPhoto(modal, photo) {
  const grid = modal.querySelector('#stock-grid');
  grid.innerHTML = `<div class="stock-picked">
    <img src="${esc(photo.previewUrl || '')}" alt="${esc(photo.altText)}" />
    <label for="stock-alt">Alt text (auto-written - edit freely)</label>
    <input id="stock-alt" value="${esc(photo.altText)}" />
    ${photo.credit ? `<div class="hint">Photo: ${esc(photo.credit)}</div>` : ''}
    <div class="row">
      <button class="btn-primary" id="stock-insert">Optimize &amp; insert</button>
      <button class="btn-ghost" id="stock-back">Back</button>
    </div></div>`;
  grid.querySelector('#stock-back').onclick = () => modal.querySelector('#stock-go').onclick();
  grid.querySelector('#stock-insert').onclick = async () => {
    const alt = grid.querySelector('#stock-alt').value.trim();
    toast('Downloading and optimizing photo...');
    try {
      const img = await api('/stock/insert', { method: 'POST', body: { photo, alt } });
      state.editor.chain().focus().insertContent(img.html + '<p></p>').run();
      markDirty(); scheduleAnalyze();
      const saved = Math.max(0, 100 - Math.round((img.variants.reduce((a, v) => a + v.bytes, 0) / Math.max(1, img.bytesIn)) * 100));
      toast(`Photo optimized to WebP (${saved}% smaller) and inserted with alt text.`);
      modal.close();
    } catch (e) { toast(`Insert failed: ${e.message}`, 'alert'); }
  };
}

// ---------- SEO panel ----------
function currentFields() {
  return {
    title: document.getElementById('f-title')?.value || '',
    html: state.editor ? state.editor.getHTML() : '',
    metaDescription: document.getElementById('f-meta')?.value || '',
    focusKeyword: document.getElementById('f-keyword')?.value || '',
    blogId: state.post?.blogId,
    labels: (document.getElementById('f-labels')?.value || '').split(',').map((s) => s.trim()).filter(Boolean),
    imageSource: editorImageSource(),
  };
}
function scheduleAnalyze() {
  clearTimeout(state.analyzeTimer);
  state.analyzeTimer = setTimeout(() => { analyze(); lint(); claims(); }, 300);
}
async function lint() {
  const f = currentFields();
  const list = document.getElementById('lint-list');
  if (!list) return;
  if (!f.html || f.html.replace(/<[^>]+>/g, '').trim().split(/\s+/).filter(Boolean).length < 20) {
    list.innerHTML = '<div class="hint" style="padding:0.2rem 0">Write a bit more body text - local readability and grammar checks appear here. No external API, everything runs on your own text.</div>';
    return;
  }
  try {
    const data = await api('/seo/lint', { method: 'POST', body: { title: f.title, html: f.html } });
    list.innerHTML = '';
    if (!data.issues.length) {
      list.appendChild(el(`<div class="check"><span class="dot pass" aria-hidden="true"></span>
        <div><div class="label">Clean writing</div><div class="detail">No readability or grammar issues found in ${data.stats.sentences} sentences.</div></div></div>`));
      return;
    }
    for (const issue of data.issues) {
      list.appendChild(el(`<div class="check"><span class="dot ${issue.severity === 'fail' ? 'fail' : 'warn'}" aria-hidden="true"></span>
        <div><div class="label">${statusPrefix(issue.severity === 'fail' ? 'fail' : 'warn')}${esc(issue.label)}</div><div class="detail">${esc(issue.detail)}</div></div></div>`));
    }
  } catch { list.innerHTML = '<div class="hint" style="padding:0.2rem 0">Writing lint unavailable.</div>'; }
}
// ---------- claim check ----------
// The pre-publish check the publish pipeline enforces, shown live in the editor so
// a derived figure or an unsupported causal claim is caught while writing, not
// after the post is public.
// The API hands sources back as a parsed array; older records carried a JSON
// string. JSON.parse on an array throws (it stringifies to "[object Object]"),
// which made this always return [] - the modal opened on "No sources yet" and
// the counter stayed at Sources (0) however many times the editor saved.
function postSources() {
  const raw = state.post && state.post.sources;
  if (Array.isArray(raw)) return raw;
  if (!raw) return [];
  try {
    const v = JSON.parse(raw);
    return Array.isArray(v) ? v : [];
  } catch { return []; }
}
async function claims() {
  const list = document.getElementById('claims-list');
  if (!list) return;
  const btn = document.getElementById('claims-sources');
  const sources = postSources();
  if (btn) btn.textContent = `Sources (${sources.length})`;
  const f = currentFields();
  if (!f.html || f.html.replace(/<[^>]+>/g, '').trim().split(/\s+/).filter(Boolean).length < 20) {
    list.innerHTML = '<div class="hint" style="padding:0.2rem 0">Numeric claims, thresholds and causal claims are checked here against your sources before publishing.</div>';
    return;
  }
  try {
    const data = await api('/claims/check', { method: 'POST', body: { title: f.title, html: f.html, sources } });
    renderClaims(data);
  } catch { list.innerHTML = '<div class="hint" style="padding:0.2rem 0">Claim check unavailable.</div>'; }
}
function renderClaims(data) {
  const list = document.getElementById('claims-list');
  if (!list) return;
  list.innerHTML = '';
  const blocked = data.violations.filter((v) => v.severity === 'block');
  const flagged = data.violations.filter((v) => v.severity === 'flag');
  const mode = data.sourceMode === 'text'
    ? `${data.stats.sourcesWithText} source(s) with text`
    : data.sourceMode === 'links' ? 'links only - paste the source text to verify figures' : 'no sources yet';
  const summary = data.blocking ? `${blocked.length} claim(s) block publishing` : flagged.length ? `${flagged.length} claim(s) need a source` : 'Claims verified';
  list.appendChild(el(`<div class="check"><span class="dot ${data.blocking ? 'fail' : flagged.length ? 'warn' : 'pass'}"></span>
    <div><div class="label">${esc(summary)}</div>
    <div class="detail">${esc(`${data.passes.length} claim(s) matched a source - ${mode}`)}</div></div></div>`));
  for (const v of blocked.concat(flagged)) {
    list.appendChild(el(`<div class="check"><span class="dot ${v.severity === 'block' ? 'fail' : 'warn'}"></span>
      <div><div class="label">${esc(v.label)}</div><div class="detail">${esc(v.detail)}</div></div></div>`));
  }
}

// Sources: the pasted passage each figure must come from. A link alone proves the
// citation exists, not that the number is in it, so text is what makes the check
// able to clear a claim.
function sourcesModal() {
  const rows = postSources().map((r) => ({ url: r.url || '', title: r.title || '', text: r.text || '' }));
  const modal = el(`<div class="modal-backdrop"><div class="modal">
    <h3>Sources for the claim check</h3>
    <p class="hint">Paste the exact passage each figure, threshold or causal claim comes from. A figure must appear in this text to count as quoted; a link on its own cannot be checked.</p>
    <div id="src-rows"></div>
    <div class="row"><button class="btn-ghost" id="src-add">Add source</button></div>
    <div class="row" style="margin-top:0.8rem">
      <button class="btn-primary" id="src-save">Save sources</button>
      <button class="btn-ghost" id="src-cancel">Cancel</button>
    </div></div></div>`);
  const list = modal.querySelector('#src-rows');
  const draw = () => {
    list.innerHTML = '';
    if (!rows.length) list.innerHTML = '<div class="empty" style="margin-bottom:0.6rem">No sources yet. Add the pages this post relies on.</div>';
    rows.forEach((r, i) => {
      const row = el(`<div style="margin-bottom:0.8rem;padding-bottom:0.6rem;border-bottom:1px solid rgba(0,0,0,0.08)">
        <input class="src-url" placeholder="https://source.example/page" value="${esc(r.url)}" style="width:100%" />
        <input class="src-title" placeholder="Publisher or title" value="${esc(r.title)}" style="width:100%;margin-top:0.3rem" />
        <textarea class="src-text" rows="3" placeholder="Paste the sentence with the figure or threshold" style="width:100%;margin-top:0.3rem">${esc(r.text)}</textarea>
        <button class="btn-ghost src-del" style="margin-top:0.3rem">Remove</button></div>`);
      row.querySelector('.src-url').oninput = (e) => { rows[i].url = e.target.value; };
      row.querySelector('.src-title').oninput = (e) => { rows[i].title = e.target.value; };
      row.querySelector('.src-text').oninput = (e) => { rows[i].text = e.target.value; };
      row.querySelector('.src-del').onclick = () => { rows.splice(i, 1); draw(); };
      list.appendChild(row);
    });
  };
  draw();
  modal.querySelector('#src-add').onclick = () => { rows.push({ url: '', title: '', text: '' }); draw(); };
  modal.querySelector('#src-cancel').onclick = () => modal.remove();
  modal.querySelector('#src-save').onclick = async () => {
    const clean = rows
      .map((r) => ({ url: r.url.trim(), title: r.title.trim(), text: r.text.trim() }))
      .filter((r) => r.url || r.text);
    try {
      state.post = await api(`/posts/${state.post.id}`, { method: 'PUT', body: { sources: clean } });
      modal.remove();
      toast(`${clean.length} source(s) saved`);
      claims();
    } catch (e) { toast(`Could not save sources: ${e.message}`); }
  };
  modal.onclick = (e) => { if (e.target === modal) modal.remove(); };
  document.body.appendChild(modal);
}

// A publish gate refusal: every failed rule, named, with the way through beside it.
function gateBlocked(check) {
  const failures = (check && check.failures) || [];
  const rows = failures.map((f) => `<li><strong>${esc(f.rule)}</strong> ${esc(f.message)}</li>`).join('')
    || '<li>The gate refused this post without naming a rule. That is a fault in the gate, not in the piece.</li>';
  const modal = el(`<div class="modal-backdrop"><div class="modal">
    <h3>Not published: ${failures.length || 'no'} rule${failures.length === 1 ? '' : 's'} failed</h3>
    <ul class="gate-list">${rows}</ul>
    <p class="hint">Each line is a rule the piece has to meet before it can go live. Fix the piece and press Publish again.</p>
    <div class="row"><button class="btn-primary" id="gate-close">Back to the editor</button></div></div></div>`);
  modal.querySelector('#gate-close').onclick = () => modal.remove();
  modal.onclick = (e) => { if (e.target === modal) modal.remove(); };
  document.body.appendChild(modal);
}

// Publishing is refused while a claim is blocked. The refusal is shown with every
// finding, and getting past it takes a written reason that is stored with the post.
function claimBlocked(check, mode, when) {
  const blocked = (check && check.violations ? check.violations.filter((v) => v.severity === 'block') : []);
  const modal = el(`<div class="modal-backdrop"><div class="modal">
    <h3>Publishing blocked: ${blocked.length} claim(s) failed the check</h3>
    <p class="hint">Each one is a figure that was computed rather than quoted, a threshold without its real trigger, or a causal link no source makes. Fix the text, add the source, or publish anyway with a reason.</p>
    <div id="block-list"></div>
    <label>Reason for publishing anyway (recorded with the post)</label>
    <textarea id="block-reason" rows="2" placeholder="e.g. Vendor confirmed the figure directly; source page is behind a login."></textarea>
    <div class="row" style="margin-top:0.8rem">
      <button class="btn-ghost" id="block-cancel">Fix the text</button>
      <button class="btn-primary" id="block-go">Publish anyway</button>
    </div></div></div>`);
  const list = modal.querySelector('#block-list');
  for (const v of blocked) {
    list.appendChild(el(`<div class="check"><span class="dot fail"></span>
      <div><div class="label">${esc(v.label)}</div><div class="detail">${esc(v.detail)}</div></div></div>`));
  }
  modal.querySelector('#block-cancel').onclick = () => modal.remove();
  modal.querySelector('#block-go').onclick = async () => {
    const note = modal.querySelector('#block-reason').value.trim();
    if (note.length < 12) return toast('Write a reason of at least 12 characters, or fix the text');
    modal.remove();
    await publish(mode, when, { acknowledged: true, note });
  };
  modal.onclick = (e) => { if (e.target === modal) modal.remove(); };
  document.body.appendChild(modal);
}

async function analyze() {
  const f = currentFields();
  const res = await api('/seo/analyze', { method: 'POST', body: f });
  renderSeo(res);
}
function renderSeo({ score, checks, stats }) {
  const wrap = document.getElementById('seo-score');
  const color = score >= 80 ? 'var(--pass)' : score >= 55 ? 'var(--warn)' : 'var(--fail)';
  const R = 24, C = 2 * Math.PI * R;
  wrap.innerHTML = `
    <svg class="score-ring" viewBox="0 0 58 58" aria-hidden="true" focusable="false">
      <circle class="bg" cx="29" cy="29" r="${R}"></circle>
      <circle class="fg" cx="29" cy="29" r="${R}" stroke="${color}" stroke-dasharray="${C}" stroke-dashoffset="${C * (1 - score / 100)}"></circle>
    </svg>
    <div><div class="score-num" style="color:${color}">${score}</div><div class="hint">SEO score</div></div>
    <div class="hint" style="margin-left:auto;text-align:right">${stats.wordCount} words<br>${stats.images} images<br>${stats.internalLinks} int links</div>`;
  const list = document.getElementById('seo-checks');
  list.innerHTML = '';
  const GROUPS = [
    ['Foundations', ['title-length', 'word-count', 'h1-count', 'h2-usage', 'readability']],
    ['Focus keyword', ['focus-keyword', 'kw-title', 'kw-intro', 'kw-heading', 'kw-meta', 'kw-density']],
    ['Meta & snippet', ['meta-length']],
    ['Images', ['images', 'img-alt', 'img-responsive']],
    ['Links', ['internal-links', 'external-links']],
    ['AI search (GEO)', ['geo-answer-first', 'geo-question-headings', 'geo-freshness']],
    ['Monetization', ['money-sponsored', 'money-disclosure']],
  ];
  const byId = new Map(checks.map((c) => [c.id, c]));
  const seen = new Set();
  const renderCheck = (c) => {
    seen.add(c.id);
    list.appendChild(el(`<div class="check"><span class="dot ${c.status}" aria-hidden="true"></span>
      <div><div class="label">${statusPrefix(c.status)}${esc(c.label)}</div><div class="detail">${esc(c.detail)}</div></div></div>`));
  };
  for (const [name, ids] of GROUPS) {
    const group = ids.map((id) => byId.get(id)).filter(Boolean);
    if (!group.length) continue;
    const passing = group.filter((c) => c.status === 'pass').length;
    list.appendChild(el(`<div class="check-group-title"><span>${esc(name)}</span><span class="count">${passing}/${group.length}</span></div>`));
    group.forEach(renderCheck);
  }
  const rest = checks.filter((c) => !seen.has(c.id));
  if (rest.length) {
    list.appendChild(el(`<div class="check-group-title"><span>Other</span></div>`));
    rest.forEach(renderCheck);
  }
}

async function keywordIdeas() {
  const seed = document.getElementById('f-keyword').value.trim() || document.getElementById('f-title').value.trim();
  if (!seed) return toast('Set a focus keyword or title first', 'alert');
  const list = document.getElementById('kw-list');
  list.innerHTML = '<div class="hint" style="padding:0.4rem 0">Thinking...</div>';
  try {
    const data = await api(`/keywords/suggest?q=${encodeURIComponent(seed)}`);
    if (!data.suggestions.length) { list.innerHTML = '<div class="hint" style="padding:0.4rem 0">No ideas found for that seed.</div>'; return; }
    list.innerHTML = '';
    for (const s of data.suggestions.slice(0, 12)) {
      const item = el(`<div class="check check-clickable"><span class="dot pass" aria-hidden="true"></span>
        <div><div class="label" style="font-weight:500">${esc(s.keyword)}</div>
        <div class="detail">${esc(s.source)}${s.score != null ? ' - opportunity ' + s.score + '/100' : ''}</div></div></div>`);
      activateOn(item, () => {
        document.getElementById('f-keyword').value = s.keyword;
        markDirty(); scheduleAnalyze();
        toast(`Focus keyword set to "${s.keyword}"`);
      });
      item.setAttribute('aria-label', `Use "${s.keyword}" as the focus keyword`);
      list.appendChild(item);
    }
  } catch (e) { list.innerHTML = `<div class="hint" style="padding:0.4rem 0">Keyword provider error: ${esc(e.message)}</div>`; }
}

// Question mining: the exact phrasing people ask Google and AI engines, with a
// coverage badge showing whether an existing post already answers it.
async function questionIdeas() {
  const seed = document.getElementById('f-keyword').value.trim() || document.getElementById('f-title').value.trim();
  if (!seed) return toast('Set a focus keyword or title first', 'alert');
  const list = document.getElementById('kw-list');
  list.innerHTML = '<div class="hint" style="padding:0.4rem 0">Mining question phrasing...</div>';
  try {
    const data = await api(`/keywords/questions?q=${encodeURIComponent(seed)}`);
    if (!data.questions.length) { list.innerHTML = '<div class="hint" style="padding:0.4rem 0">No question phrasing found for that seed.</div>'; return; }
    list.innerHTML = '';
    for (const q of data.questions.slice(0, 15)) {
      const covered = Boolean(q.coveredBy);
      const item = el(`<div class="check check-clickable"><span class="dot ${covered ? 'pass' : 'warn'}" aria-hidden="true"></span>
        <div><div class="label" style="font-weight:500">${esc(q.question)}</div>
        <div class="detail">${covered ? `Covered by "${esc(q.coveredBy)}"` : 'No post answers this yet - strong candidate'}</div></div></div>`);
      activateOn(item, () => {
        document.getElementById('f-keyword').value = q.question;
        markDirty(); scheduleAnalyze();
        toast(`Focus keyword set to "${q.question}"`);
      });
      item.setAttribute('aria-label', `Use the question "${q.question}" as the focus keyword`);
      list.appendChild(item);
    }
  } catch (e) { list.innerHTML = `<div class="hint" style="padding:0.4rem 0">Question mining failed: ${esc(e.message)}</div>`; }
}

async function keywordResearch() {
  const seed = document.getElementById('f-keyword').value.trim() || document.getElementById('f-title').value.trim();
  if (!seed) return toast('Set a focus keyword or title first', 'alert');
  const list = document.getElementById('kw-list');
  list.innerHTML = '<div class="hint" style="padding:0.4rem 0">Researching across ~50 query variations - takes up to a minute...</div>';
  try {
    const data = await api(`/keywords/research?q=${encodeURIComponent(seed)}`);
    if (!data.results.length) { list.innerHTML = '<div class="hint" style="padding:0.4rem 0">No opportunities found for that seed.</div>'; return; }
    list.innerHTML = '';
    for (const r of data.results.slice(0, 15)) {
      const color = r.score >= 60 ? 'pass' : r.score >= 35 ? 'warn' : 'fail';
      const item = el(`<div class="check check-clickable"><span class="dot ${color}" aria-hidden="true"></span>
        <div><div class="label" style="font-weight:500">${esc(r.keyword)} <span class="hint">(${r.score})</span></div>
        <div class="detail">${esc((r.reasons || []).slice(0, 2).join('; '))}</div></div></div>`);
      activateOn(item, () => {
        document.getElementById('f-keyword').value = r.keyword;
        markDirty(); scheduleAnalyze();
        toast(`Focus keyword set to "${r.keyword}"`);
      });
      item.setAttribute('aria-label', `Use "${r.keyword}" as the focus keyword`);
      list.appendChild(item);
    }
  } catch (e) { list.innerHTML = `<div class="hint" style="padding:0.4rem 0">Research failed: ${esc(e.message)}</div>`; }
}

async function insertDisclosure() {
  const { html } = await api('/monetize/disclosure-snippet');
  const current = state.editor.getHTML();
  if (/affiliate links|Disclosure:/i.test(current.replace(/<[^>]+>/g, ' ').slice(0, 600))) {
    return toast('A disclosure already appears near the top of this post');
  }
  state.editor.chain().focus().insertContentAt(0, html).run();
  markDirty(); scheduleAnalyze();
  toast('FTC disclosure inserted at the top of the post');
}

async function qaSuggest() {
  const f = currentFields();
  if (!f.html || f.html.replace(/<[^>]+>/g, '').trim().split(/\s+/).length < 30) return toast('Write a bit more body text first', 'alert');
  const modal = openModal(`<div class="modal-backdrop"><div class="modal">
    <h3>Q&amp;A block - how readers ask AI</h3>
    <p class="hint">Question-and-answer pairs written from your own sections, phrased the way people ask ChatGPT and Gemini. Inserted as visible content (no FAQ schema - Google retired it). Readers and featured snippets benefit directly; recent studies are mixed on whether Q&amp;A blocks earn AI citations, so write them for readers first.</p>
    <div id="qa-list"><div class="hint" style="padding:0.4rem 0">Thinking...</div></div>
    <div class="row">
      <button class="btn-primary" id="qa-insert" disabled>Insert at end of post</button>
      <button class="btn-ghost" id="close-modal">Close</button>
    </div></div></div>`);
  const close = modal.close;
  let suggestions = [];
  try {
    const data = await api('/qa/suggest', { method: 'POST', body: f });
    suggestions = data.suggestions || [];
  } catch (e) { /* fall through to empty state */ }
  const list = modal.querySelector('#qa-list');
  list.innerHTML = '';
  if (!suggestions.length) {
    list.innerHTML = '<div class="empty">No Q&amp;A pairs found yet - add an answer-first opening and a few H2 sections with real paragraphs.</div>';
    return;
  }
  for (const s of suggestions) {
    list.appendChild(el(`<div class="check"><span class="dot pass" aria-hidden="true"></span>
      <div><div class="label">${esc(s.question)}</div><div class="detail">${esc(s.answer)}</div></div></div>`));
  }
  const insertBtn = modal.querySelector('#qa-insert');
  insertBtn.disabled = false;
  insertBtn.onclick = () => {
    const block = '<h2>Questions readers ask</h2>' + suggestions.map((s) => `<h3>${esc(s.question)}</h3><p>${esc(s.answer)}</p>`).join('');
    state.editor.chain().focus().insertContentAt(state.editor.state.doc.content.size, block).run();
    markDirty(); scheduleAnalyze();
    close();
    toast('Q&A block added at the end of the post');
  };
}

async function suggestLinks() {
  await save();
  try {
    const data = await api('/links/suggest', { method: 'POST', body: { blogId: state.post.blogId, html: state.editor.getHTML() } });
    const modal = openModal(`<div class="modal-backdrop"><div class="modal">
      <h3>Internal link suggestions</h3>
      <p class="hint">Older posts on this blog that match what you're writing. Insert as a link to fix orphaned pages.</p>
      <div id="link-list"></div>
      <div class="row"><button class="btn-ghost" id="close-modal">Close</button></div></div></div>`);
    const list = modal.querySelector('#link-list');
    if (!data.suggestions.length) list.innerHTML = '<div class="empty">No strong matches yet - write more body text or publish more posts first.</div>';
    for (const sug of data.suggestions) {
      const row = el(`<div class="check"><span class="dot pass" aria-hidden="true"></span>
        <div style="flex:1"><div class="label">${esc(sug.title)}</div>
        <div class="detail">${esc(sug.url)} - ${sug.score}% match</div></div>
        <button class="btn-primary" style="flex-shrink:0">Insert link</button></div>`);
      row.querySelector('button').onclick = () => {
        state.editor.chain().focus().insertContent(`<a href="${sug.url}">${sug.anchor}</a> `).run();
        modal.remove();
        toast('Internal link inserted');
      };
      list.appendChild(row);
    }
        } catch (e) { toast(`Link suggestions failed: ${e.message}`, 'alert'); }
}

async function repurposeModal() {
  await save();
  try {
    const d = await api(`/posts/${state.post.id}/repurpose`, { method: 'POST', body: {} });
    const modal = openModal(`<div class="modal-backdrop"><div class="modal">
      <h3>Share this post everywhere</h3>
      ${d.preview ? '<p class="hint">Post is not published yet - content below uses a preview URL. Publish first for the real link.</p>' : `<p class="hint">Built from the live URL: ${esc(d.url)}</p>`}
      <div id="rep-body"></div>
      <div class="row"><button class="btn-ghost" id="close-modal">Close</button></div></div></div>`);
    const body = modal.querySelector('#rep-body');
    const section = (title, text, intentUrl) => {
      const sec = el(`<div style="margin-bottom:1rem">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:0.3rem">
          <strong>${esc(title)}</strong>
          <span style="display:flex;gap:0.4rem">
            <button class="btn-ghost btn-sm" aria-label="Copy ${esc(title)} text">Copy</button>
            ${intentUrl ? `<a class="btn btn-primary btn-sm" href="${esc(intentUrl)}" target="_blank" rel="noopener">Open &amp; post</a>` : ''}
          </span></div>
        <pre style="white-space:pre-wrap;font-size:0.8rem">${esc(text)}</pre></div>`);
      sec.querySelector('button').onclick = () => { navigator.clipboard.writeText(text).then(() => toast(`${title} copied`)); };
      return sec;
    };
    body.appendChild(section('Pinterest pin', `${d.pinterestPin.title}\n\n${d.pinterestPin.description}`, d.intentUrls.pinterest));
    body.appendChild(section('X thread', d.xThread.map((t, i) => `[${i + 1}/${d.xThread.length}] ${t}`).join('\n\n'), d.intentUrls.x));
    body.appendChild(section('LinkedIn post', d.linkedinPost, d.intentUrls.linkedin));
    const wa = section('WhatsApp / Reddit', `WhatsApp: ${d.intentUrls.whatsapp}\nReddit: ${d.intentUrls.reddit}`, null);
    body.appendChild(wa);
        } catch (e) { toast(`Repurpose failed: ${e.message}`, 'alert'); }
}

// Share kit: the text to paste, and where it can honestly go. Nothing here
// posts: every community link opens the site and the user submits by hand.
async function shareKitModal() {
  await save();
  try {
    const d = await api(`/posts/${state.post.id}/share-kit`);
    const verdictLabel = { best: 'Fits', possible: 'Possible', 'after-history': 'Needs account history' };
    const platformLabel = { reddit: 'Reddit', hackernews: 'Hacker News', aggregator: 'the site', newsletter: 'the form', social: 'the site' };
    const modal = openModal(`<div class="modal-backdrop"><div class="modal">
      <h3>Share kit</h3>
      <p class="hint">Nothing is posted for you. Each community below opens in a new tab and you submit by hand.</p>
      <div id="kit-body"></div>
      <div class="row"><button class="btn-ghost" id="close-modal">Close</button></div></div></div>`);
    const body = modal.querySelector('#kit-body');
    const copyBtn = (text, label) => {
      const b = el(`<button class="btn-ghost btn-sm" aria-label="Copy ${esc(label)}">Copy</button>`);
      b.onclick = () => navigator.clipboard.writeText(text).then(() => toast(`${label} copied`));
      return b;
    };

    // Canonical link
    const canon = el(`<div style="margin-bottom:1rem">
      <strong>Canonical link</strong>
      <div class="hint" style="margin:0.2rem 0 0.4rem">${esc(d.canonical.note)}</div>
      ${d.canonical.url ? `<div style="display:flex;gap:0.5rem;align-items:center"><code style="flex:1;overflow-wrap:anywhere">${esc(d.canonical.url)}</code></div>` : ''}
    </div>`);
    if (d.canonical.url) canon.querySelector('div:last-child').appendChild(copyBtn(d.canonical.url, 'Link'));
    body.appendChild(canon);

    // Titles
    const titles = el(`<div style="margin-bottom:1rem"><strong>Title variants</strong></div>`);
    for (const t of d.titles) {
      const row = el(`<div style="margin:0.5rem 0 0.8rem">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:0.5rem">
          <span class="hint">${esc(t.style)} &middot; ${t.chars}/${t.limit}${t.fits ? '' : ' (too long)'}</span>
        </div>
        <div class="kit-title-row" style="display:flex;gap:0.5rem;align-items:flex-start">
          <div style="flex:1;font-weight:600">${esc(t.text)}</div>
        </div>
        <div class="hint">${esc(t.note)}</div>
      </div>`);
      row.querySelector('.kit-title-row').appendChild(copyBtn(t.text, `${t.style} title`));
      titles.appendChild(row);
    }
    body.appendChild(titles);

    // Summary
    const sum = el(`<div style="margin-bottom:1rem">
      <div style="display:flex;justify-content:space-between;align-items:center">
        <strong>Two-sentence summary</strong>
      </div>
      <pre style="white-space:pre-wrap;font-size:0.85rem;margin:0.3rem 0">${esc(d.summary.text)}</pre>
      <div class="hint">${esc(d.summary.sentences.length)} sentence(s), ${d.summary.words} words${d.summary.hasFigure ? '' : ' - no figure in it, add one if the post has one'}</div>
    </div>`);
    sum.querySelector('div').appendChild(copyBtn(d.summary.text, 'Summary'));
    body.appendChild(sum);

    // Communities
    const comms = el(`<div><strong>Where this post fits</strong>
      <ul class="hint" style="margin:0.3rem 0 0 1rem;padding:0;font-size:0.82rem">${d.pacing.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>
    </div>`);
    for (const c of d.communities) {
      const card = el(`<div style="border:1px solid var(--line,#e3e3e3);border-radius:8px;padding:0.7rem;margin:0.6rem 0">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:0.5rem">
          <strong>${esc(c.name)}</strong>
          <span class="hint">${esc(verdictLabel[c.verdict] || c.verdict)}</span>
        </div>
        <div class="hint" style="margin:0.2rem 0 0.2rem">${esc(c.why)}</div>
        <div class="hint" style="margin:0 0 0.4rem">${esc(c.note || '')}</div>
        <div style="font-size:0.85rem;margin-bottom:0.4rem">${esc(c.how)}</div>
        <ul style="margin:0 0 0.5rem 1rem;padding:0;font-size:0.82rem">
          ${c.requirements.map((r) => `<li>${esc(r)}</li>`).join('')}
        </ul>
        ${c.quota ? `<div class="hint">Quota: ${esc(c.quota)}</div>` : ''}
        <div class="hint">Rules read ${esc(c.verifiedAt)}</div>
        <div style="display:flex;gap:0.5rem;margin-top:0.5rem">
          <a class="btn btn-primary btn-sm" href="${esc(c.submit || c.url)}" target="_blank" rel="noopener">Open ${esc(platformLabel[c.platform] || c.platform)}</a>
          <a class="btn-ghost btn-sm" href="${esc(c.sources[0] || c.url)}" target="_blank" rel="noopener">Read the rules</a>
        </div>
      </div>`);
      comms.appendChild(card);
    }
    body.appendChild(comms);

    // Checks
    const checks = el(`<div style="margin-top:0.8rem"><strong>Checks</strong></div>`);
    for (const c of d.checks) {
      checks.appendChild(el(`<div class="check"><span class="dot ${c.ok ? 'pass' : 'fail'}" aria-hidden="true"></span>
        <div><div class="label">${esc(c.label)}</div><div class="detail">${esc(c.detail)}</div></div></div>`));
    }
    body.appendChild(checks);
    modal.querySelector('#close-modal').onclick = () => modal.remove();
  } catch (e) { toast(`Share kit failed: ${e.message}`, 'alert'); }
}

// ---------- saving + publishing ----------
function markDirty() {
  state.dirty = true;
  clearTimeout(state.saveTimer);
  const s = document.getElementById('save-state');
  if (s) s.textContent = 'Saving...';
  state.saveTimer = setTimeout(save, 1200);
}
async function save() {
  if (!state.dirty || !state.post) return;
  const f = currentFields();
  const saved = await api(`/posts/${state.post.id}`, { method: 'PUT', body: f });
  state.post = saved;
  state.dirty = false;
  const s = document.getElementById('save-state');
  if (s) s.textContent = `Saved ${new Date().toLocaleTimeString()}`;
}

async function publish(mode, when, claimReview) {
  // A publish takes seconds and the app used to give no sign it had started, so the
  // editor clicked again and produced a second live post of the same article. One
  // publish at a time, visibly, and the button comes back only when it is over.
  if (state.publishing) return;
  const buttons = ['pub-now', 'pub-draft', 'pub-schedule']
    .map((id) => document.getElementById(id)).filter(Boolean);
  const labels = buttons.map((b) => b.textContent);
  const base = mode === 'draft' ? 'Saving draft' : 'Publishing';
  state.publishing = true;
  buttons.forEach((b) => { b.disabled = true; });
  // The seconds are on the button because a slow call and a dead one look identical
  // without them. Twice on 19 December a refused or slow publish read as a hang, and
  // the desk handed the piece over by hand while this was still running.
  const startedAt = Date.now();
  let ticker = null;
  const paint = () => {
    if (!buttons[0]) return;
    const s = Math.round((Date.now() - startedAt) / 1000);
    buttons[0].textContent = s < 3 ? base + '...' : base + '... ' + s + 's';
  };
  paint();
  ticker = setInterval(paint, 1000);
  try {
    return await publishOnce(mode, when, claimReview);
  } catch (err) {
    // Nothing that comes back from the route may end in silence. A refusal the person at
    // the keyboard cannot see is the same as a crash, which is exactly how a gate refusal
    // looked like a hang today.
    publishFailed(err);
  } finally {
    if (ticker) clearInterval(ticker);
    state.publishing = false;
    buttons.forEach((b, i) => { b.disabled = false; b.textContent = labels[i]; });
  }
}

// Any non-2xx from the publish route that no other handler claimed, and any call that
// never came back, ends here: a modal with the status and the server's own sentence.
function publishFailed(err) {
  const status = err && err.status ? err.status : 0;
  const message = (err && err.message) || 'No answer from the server.';
  const heading = status ? `Not published: the server refused (${status})` : 'Not published: no answer from the server';
  const modal = el(`<div class="modal-backdrop"><div class="modal">
    <h3>${esc(heading)}</h3>
    <p class="gate-message">${esc(message)}</p>
    <p class="hint">The draft is safe. Nothing was published by this attempt. If the message names a rule, fix the piece and press Publish again; if it is a timeout, the post may still have gone through - check the live blog before retrying.</p>
    <div class="row"><button class="btn-primary" id="pubfail-close">Back to the editor</button></div></div></div>`);
  modal.querySelector('#pubfail-close').onclick = () => modal.remove();
  modal.onclick = (e) => { if (e.target === modal) modal.remove(); };
  document.body.appendChild(modal);
}

// --- Updating a published page in place -----------------------------------
// A published piece keeps its URL when it is corrected. The route behind this dialog runs the
// same claim gate and publish gate as a publish, writes a revision naming who changed what and
// when, and keeps the body it replaced - so the dialog asks for the one thing the server cannot
// invent: a note saying what changed.
function updateBodyFromEditor() {
  const labels = String((document.getElementById('f-labels') || {}).value || '')
    .split(',').map((t) => t.trim()).filter(Boolean);
  return {
    title: (document.getElementById('f-title') || {}).value || state.post.title || '',
    html: state.editor ? state.editor.getHTML() : state.post.html,
    labels,
    sources: postSources(),
    imageSource: editorImageSource(),
  };
}

function updateResultHtml(res) {
  const checks = (res.verification && Array.isArray(res.verification.checks)) ? res.verification.checks : [];
  const checkRows = checks.map((c) => `<li>${c.ok ? '&#10003;' : '&#10007;'} ${esc(c.name)}: ${esc(String(c.detail || ''))}</li>`).join('');
  const warns = (res.gateWarnings || []).map((f) => `<li>${esc(f.rule)}: ${esc(f.message || '')}</li>`).join('');
  const r = res.revision || {};
  return `<div class="notice up-result ok">
    <p><strong>${res.dryRun ? 'Check only: nothing was sent.' : 'The page was updated in place.'}</strong></p>
    <p class="hint">URL unchanged: ${esc(res.url || '')}</p>
    ${res.dryRun ? '' : `<p class="hint">Revision recorded ${esc(new Date(r.at).toLocaleString())} by ${esc(r.by || '')}</p>`}
    ${r.beforeHash ? `<p class="hint">Kept the body it replaced: <code>${esc(String(r.beforeHash).slice(0, 16))}</code></p>` : ''}
    ${res.restoredFrom ? `<p class="hint">Restored from <code>${esc(String(res.restoredFrom).slice(0, 16))}</code></p>` : ''}
    ${res.claims ? `<p class="hint">Claim check: ${res.claims.blocking
      ? `${res.claims.blockingCount} blocking finding${res.claims.blockingCount === 1 ? '' : 's'} - the page would not be sent until they are fixed`
      : 'no blocking findings'}.</p>` : ''}
    ${checkRows ? `<p class="hint">What the public page shows now:</p><ul class="hint">${checkRows}</ul>` : ''}
    ${warns ? `<p class="hint">Gate notes:</p><ul class="hint">${warns}</ul>` : ''}
  </div>`;
}

function updateFailureHtml(err) {
  const data = err.data || {};
  const check = data.check || {};
  const items = []
    .concat(Array.isArray(check.violations) ? check.violations.map((v) => `${v.id || 'claim'}: ${v.claim || v.message || ''}`) : [])
    .concat(Array.isArray(check.failures) ? check.failures.map((f) => `${f.rule}: ${f.message || ''}`) : []);
  return `<div class="notice up-result bad">
    <p><strong>Not updated${err.status ? ` (the server refused, ${err.status})` : ''}.</strong></p>
    <p class="gate-message">${esc(err.message || 'No answer from the server.')}</p>
    ${items.length ? `<ul class="hint">${items.map((i) => `<li>${esc(i)}</li>`).join('')}</ul>` : ''}
    <p class="hint">The live page is as it was. Nothing was changed by this attempt.</p>
  </div>`;
}

function updatePublishedModal({ restoreHash = null } = {}) {
  const post = state.post;
  const modal = openModal(`<div class="modal-backdrop"><div class="modal">
    <h3>Update the live page</h3>
    <p class="hint">The page keeps its URL: <a href="${esc(post.publishedUrl)}" target="_blank" rel="noopener">${esc(post.publishedUrl)}</a></p>
    <p class="hint">The same gate as a publish runs on the new body, and the body it replaces is kept so the change can be put back.</p>
    ${restoreHash ? `<p class="gate-message">Putting back the stored body <code>${esc(String(restoreHash).slice(0, 12))}</code>.</p>` : ''}
    <label for="up-note">What changed, and why</label>
    <textarea id="up-note" rows="3" placeholder="Corrected the release date: the publisher's page now says 12 March."></textarea>
    <label class="check"><input type="checkbox" id="up-restamp" /> <span class="label">The facts changed: re-stamp the publish date</span></label>
    <p class="hint">A new date tells the reader the page is current, so the note has to name the fact that changed. "Typo" will be refused.</p>
    <div class="row">
      <button class="btn-ghost" type="button" data-act="cancel">Cancel</button>
      <button class="btn-ghost" type="button" data-act="dry">Check only</button>
      <button class="btn-primary" type="button" data-act="send">Update the page</button>
    </div>
    <div id="up-result"></div>
  </div></div>`);
  const out = modal.querySelector('#up-result');
  const send = async (mode) => {
    const note = String((modal.querySelector('#up-note') || {}).value || '').trim();
    if (!note) return toast('Say what changed: an update without a note is refused.', 'alert');
    const restamp = Boolean((modal.querySelector('#up-restamp') || {}).checked);
    const body = { ...updateBodyFromEditor(), note };
    if (restoreHash) body.restoreHash = restoreHash;
    if (restamp) body.publishedAt = new Date().toISOString();
    if (mode === 'dry_run') body.mode = 'dry_run';
    const buttons = [...modal.querySelectorAll('button[data-act]')];
    buttons.forEach((b) => { b.disabled = true; });
    out.innerHTML = `<p class="hint">${mode === 'dry_run' ? 'Checking the change...' : 'Sending the change...'}</p>`;
    try {
      const res = await apiWithTimeout(`/posts/${post.id}/update-published`, { method: 'POST', body }, PUBLISH_TIMEOUT_MS);
      if (!res.dryRun) {
        state.post = {
          ...state.post,
          title: body.title,
          html: body.html,
          labels: JSON.stringify(body.labels),
          revisions: (state.post.revisions || []).concat([res.revision]),
        };
      }
      out.innerHTML = updateResultHtml(res);
      out.scrollIntoView({ block: 'nearest' });
      if (!res.dryRun) toast('Updated in place - the URL did not change.');
    } catch (err) {
      out.innerHTML = updateFailureHtml(err);
      out.scrollIntoView({ block: 'nearest' });
    } finally {
      buttons.forEach((b) => { b.disabled = false; });
    }
  };
  modal.querySelector('[data-act=send]').onclick = () => send('publish');
  modal.querySelector('[data-act=dry]').onclick = () => send('dry_run');
  modal.querySelector('[data-act=cancel]').onclick = () => modal.close();
}

// The log the route writes, read back: every revision with who made it, when, and the body it
// replaced - which can be read as text or put back over the live page.
async function revisionsModal() {
  const post = state.post;
  let data;
  try {
    data = await api(`/posts/${post.id}/revisions`);
  } catch (err) {
    return toast(`Could not read the revision log: ${err.message}`, 'alert');
  }
  const rows = (data.revisions || []).map((r, i) => {
    const changed = [r.titleChanged && 'title', r.bodyChanged && 'body', r.labelsChanged && 'labels', r.publishedAtChanged && 'publish date']
      .filter(Boolean).join(', ') || 'nothing recorded';
    return `<div class="rev-row">
      <p><strong>Revision ${i + 1}</strong> <span class="hint">${esc(new Date(r.at).toLocaleString())} by ${esc(r.by || '')}</span></p>
      <p>${esc(r.note || '')}</p>
      <p class="hint">Changed: ${esc(changed)}${r.restoredFrom ? ' (a restore)' : ''}</p>
      <div class="row">
        ${r.beforeHash ? `<button class="btn-ghost" type="button" data-view="${esc(r.beforeHash)}">See the page before this</button>
        <button class="btn-ghost" type="button" data-restore="${esc(r.beforeHash)}">Put that version back</button>` : ''}
      </div>
    </div>`;
  }).join('');
  const modal = openModal(`<div class="modal-backdrop"><div class="modal">
    <h3>Revision history</h3>
    <p class="hint">${data.count
      ? `${data.count} revision${data.count === 1 ? '' : 's'} on this page. The body each one replaced is kept, so any of them can be read or put back.`
      : 'No revisions yet: this page has not been changed since it was published.'}</p>
    ${data.original ? `<p class="hint">The body as published: <code>${esc(String(data.original).slice(0, 16))}</code></p>` : ''}
    <div class="rev-list">${rows}</div>
    <div class="row"><button class="btn-primary" type="button" data-act="close">Close</button></div>
  </div></div>`);
  modal.querySelector('[data-act=close]').onclick = () => modal.close();
  modal.querySelectorAll('[data-view]').forEach((b) => { b.onclick = () => showRevisionBody(b.dataset.view); });
  modal.querySelectorAll('[data-restore]').forEach((b) => {
    b.onclick = () => { const hash = b.dataset.restore; modal.close(); updatePublishedModal({ restoreHash: hash }); };
  });
}

async function showRevisionBody(hash) {
  try {
    const body = await api(`/posts/${state.post.id}/revision-body?hash=${encodeURIComponent(hash)}`);
    const modal = openModal(`<div class="modal-backdrop"><div class="modal">
      <h3>The stored body</h3>
      <p class="hint">${esc(String(body.bytes))} bytes. The digest matches the body: ${body.verified ? 'yes' : 'no'}.</p>
      <pre class="rev-body"></pre>
      <div class="row"><button class="btn-primary" type="button" data-act="close">Close</button></div>
    </div></div>`);
    // Text, not markup: this is a reader for the stored body, not a place to render it.
    modal.querySelector('.rev-body').textContent = String(body.html || '');
    modal.querySelector('[data-act=close]').onclick = () => modal.close();
  } catch (err) {
    toast(`Could not read that body: ${err.message}`, 'alert');
  }
}

// The hero image the body carries, with the credit the editor typed beside it. The gate
// refuses an image whose source is not recorded, so this is what makes a publish possible.
function editorImageSource() {
  const credit = String((document.getElementById('f-img-credit') || {}).value || '').trim();
  const m = String(state.editor ? state.editor.getHTML() : '').match(/<img[^>]*\bsrc=["']([^"']+)["']/i);
  return { url: m ? m[1] : '', credit, licence: '' };
}

async function publishOnce(mode, when, claimReview) {
  // A failed autosave must not block publishing: the editor state is what gets sent.
  try { await save(); } catch (err) { /* keep going */ }
  // The confirmation is skipped only when this is the retry after an explicit
  // "publish anyway" reason, which is its own confirmation.
  if (!claimReview && !(await askConfirm(confirmText(mode), mode === 'draft' ? 'Save draft' : 'Publish now'))) return;
  const sources = postSources();
  const payload = { mode, scheduledAt: when, sources, blogId: state.post.blogId, imageSource: editorImageSource() };
  if (claimReview) payload.claimReview = claimReview;
  try {
    let res;
    try {
      res = await apiWithTimeout(`/posts/${state.post.id}/publish`, { method: 'POST', body: payload }, PUBLISH_TIMEOUT_MS);
    } catch (err) {
      // The draft is older than the page it would replace. Show what would be lost and let
      // the editor decide, rather than replacing a newer live page without saying so.
      if (err.status === 409 && err.data && err.data.error === 'stale_draft') {
        if (!(await askConfirm(`${err.data.message}\n\nReplace the live page anyway?`, 'Replace the page'))) return;
        // The retry is a publish like any other and can be refused in its own right - by
        // the claim gate, the publish gate, or the wrong-blog check. Letting its refusal
        // escape this handler is how an update ended as a silent nothing: the ledger had
        // "blocked: 2 claims failed" while the screen showed no reason and no way forward.
        try {
          res = await api(`/posts/${state.post.id}/publish`, { method: 'POST', body: { ...payload, confirmOverwriteLive: true } });
        } catch (retryErr) {
          if (retryErr.status === 409 && retryErr.data && retryErr.data.error === 'publish_gate_blocked') return gateBlocked(retryErr.data.check);
          if (retryErr.status === 409 && retryErr.data && retryErr.data.error === 'claims_blocked') return claimBlocked(retryErr.data && retryErr.data.check, mode, when);
          if (retryErr.status === 409) return toast((retryErr.data && retryErr.data.message) || 'Publishing was refused.');
          throw retryErr;
        }
        return res;
      }
      // A refusal names its rule. Only a claims block gets the claim panel; a gate block
      // gets its own list, and anything else gets the server's sentence verbatim.
      if (err.status === 409 && err.data && err.data.error === 'publish_gate_blocked') return gateBlocked(err.data.check);
      if (err.status === 409 && err.data && err.data.error === 'wrong_blog') return toast(err.data.message);
      if (err.status === 409 && err.data && err.data.error === 'claims_blocked') return claimBlocked(err.data && err.data.check, mode, when);
      if (err.status === 409) return toast((err.data && err.data.message) || 'Publishing was refused.');
      // A call that never answered may have gone through. Retrying it down the fallback
      // path could publish the piece twice, so it ends as a visible error instead.
      if (!err.status) throw err;
      if (mode === 'schedule') throw err;
      // The saved draft can live on a different serverless instance than this
      // request. Publish what the editor is actually showing instead of failing.
      const labels = String((document.getElementById('f-labels') || {}).value || '')
        .split(',').map((t) => t.trim()).filter(Boolean);
      res = await apiWithTimeout('/publish-now', {
        method: 'POST',
        body: {
          blogId: state.post.blogId,
          title: (document.getElementById('f-title') || {}).value || state.post.title || '',
          html: state.editor ? state.editor.getHTML() : state.post.html,
          metaDescription: (document.getElementById('f-meta') || {}).value || '',
          focusKeyword: (document.getElementById('f-keyword') || {}).value || '',
          labels,
          mode,
          sources,
          claimReview,
          // The image credit travels with the fallback too. Without it this route refused
          // every post with a hero image for having no recorded credit, so a retry through
          // here could never succeed - the same refusal as the first attempt, from a path
          // the editor did not ask for.
          imageSource: editorImageSource(),
        },
      }, PUBLISH_TIMEOUT_MS);
    }
    if (res.savedLocally) {
      // A draft save on a piece that is already on the blog writes nothing to it. Saying
      // "saved" without saying where is how someone comes to believe a page changed.
      toast(res.savedLocallyMessage || 'Saved here. The blog was not changed.');
    } else if (res.heldAsDraft) {
      // Blogger kept it as a draft. Saying "published" here is how a desk came to believe a
      // piece was live when the blog had nothing: the record read published, the url was the
      // blog home, and nobody looked again until the slot had gone.
      toast(res.heldAsDraftMessage || 'Blogger kept this as a draft: nothing is public yet.', 'alert');
    } else if (res.idempotent && res.result && res.result.url) {
      toast(`Already published a moment ago: ${res.result.url}`);
    } else if (res.dryRun) {
      toast('Dry run complete - payload built, nothing sent. Use View payload to inspect it.');
    } else if (res.result && res.result.url) {
      const bingNote = res.bing && res.bing.submitted && res.bing.submitted.length ? ' - sent to Bing'
        : res.bing && res.bing.error ? ` - Bing: ${res.bing.error}`
          : res.bing && res.bing.skipped === 'not_configured' ? '' : '';
      toast(`Published: ${res.result.url}${res.indexing && res.indexing.coverageState ? ' - sitemap hint sent, observed status: ' + res.indexing.coverageState : ''}${bingNote}`);
    } else {
      toast(mode === 'draft' ? 'Saved as a Blogger draft.' : `Status: ${res.status}`);
    }
    renderSeo(res.seo);
    if (res.claims) renderClaims(res.claims);
    state.post.status = res.status;
  } catch (e) {
    toast(`Publish failed: ${e.message}`, 'alert');

  }
}
function confirmText(mode) {
  if (mode === 'draft') return 'Save this post as a draft on Blogger?';
  if (mode === 'schedule') return 'Schedule this post on Blogger for the selected time?';
  return state.me.livePublishingEnabled
    ? 'Publish NOW to your live blog? This will be publicly visible.'
    : 'Build the publish payload now? (Dry run - nothing is sent to Blogger.)';
}

async function showPayload() {
  await save();
  let data = await api(`/posts/${state.post.id}/payload`);
  if (!data) {
    await api(`/posts/${state.post.id}/publish`, { method: 'POST', body: { mode: 'draft' } }).catch(() => {});
    data = await api(`/posts/${state.post.id}/payload`);
  }
  const gate = (data && data.gate) || null;
  const gateBlock = gate ? `<h3 style="margin-top:1rem">What the publish gate is given</h3>
    <p class="hint">The Blogger payload below can never carry an image credit - it is the post Blogger receives. This is the other half: the hero the body carries, the credit the record holds, the description and the sources. A refusal names one of these.</p>
    <pre>${esc(JSON.stringify(gate, null, 2))}</pre>` : '';
  const modal = openModal(`<div class="modal-backdrop"><div class="modal">
    <h3>Exact Blogger API payload</h3>
    <p class="hint">This JSON is what goes to <code>POST /blogger/v3/blogs/{blogId}/posts/</code> - including the injected JSON-LD Article schema and canonical tag.</p>
    <pre>${esc(JSON.stringify((data && data.payload) || data, null, 2))}</pre>
    ${gateBlock}
    <div class="row"><button class="btn-ghost" id="close-modal">Close</button></div>
  </div></div>`);
}
