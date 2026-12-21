'use strict';
// Offline fake Blogger provider: simulates Google OAuth + Blogger API v3 with zero
// network, zero spend and zero live publishing. Powers demo mode and the test suite.

let seq = 1000;

function demoBlogs() {
  return [
    { id: 'fake-blog-1', name: 'My Demo Blog', url: 'https://my-demo-blog.blogspot.com', posts: { totalItems: 3 } },
    { id: 'fake-blog-2', name: 'Photography Notes', url: 'https://photography-notes.blogspot.com', posts: { totalItems: 7 } },
  ];
}

function fakeAuthUrl(state, baseUrl) {
  return `${baseUrl}/auth/google/callback?code=fake-demo-code&state=${encodeURIComponent(state)}`;
}

async function fakeExchangeCode() {
  return { access_token: 'fake-access-token', expires_in: 3600, refresh_token: 'fake-refresh-token' };
}

async function fakeUserinfo() {
  return { sub: 'fake-user-1', email: 'demo.creator@gmail.com', name: 'Demo Creator', picture: '' };
}

// The posts this fake has created, so the rest of the flow can behave like Blogger:
// an insert can come back a draft, a read can see that, and a publish flips it to live.
// Without this the demo provider could never exercise the case that matters most - a
// write that is not a publish.
const posts = new Map();

function permalinkFor(blog, title, id) {
  const slug = String(title || 'post').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'post';
  return `${blog.url.replace(/\/$/, '')}/2026/11/${slug}${id ? `-${String(id).replace(/[^0-9]/g, '').slice(-4)}` : ''}.html`;
}

function insertPost(blogId, payload) {
  seq += 1;
  const blog = demoBlogs().find((b) => b.id === blogId) || demoBlogs()[0];
  const isDraft = payload.isDraft === true;
  const scheduled = payload.published && new Date(payload.published) > new Date();
  const id = `fake-post-${seq}`;
  const post = {
    kind: 'blogger#post',
    id,
    blog: { id: blogId },
    title: payload.title,
    content: payload.content,
    labels: payload.labels || [],
    status: isDraft ? 'DRAFT' : scheduled ? 'SCHEDULED' : 'LIVE',
    published: payload.published || new Date().toISOString(),
    // A draft has no permalink. Blogger answers with the blog's home page here; the
    // platform treats both the same way, so the fake uses the honest one.
    url: isDraft ? null : permalinkFor(blog, payload.title, id),
  };
  posts.set(id, post);
  return { ...post };
}

function getPost(blogId, postId) {
  const post = posts.get(String(postId));
  return post ? { ...post } : null;
}

function updatePost(blogId, postId, payload) {
  const post = posts.get(String(postId));
  if (!post) return null;
  const next = { ...post };
  if (payload.title !== undefined) next.title = payload.title;
  if (payload.content !== undefined) next.content = payload.content;
  if (payload.labels !== undefined) next.labels = payload.labels;
  if (payload.published !== undefined) next.published = payload.published;
  next.updated = new Date().toISOString();
  posts.set(String(postId), next);
  return { ...next };
}

function listPosts(blogId) {
  const blog = demoBlogs().find((b) => b.id === blogId) || demoBlogs()[0];
  return {
    kind: 'blogger#postList',
    items: [
      { id: 'fake-post-901', blog: { id: blog.id }, title: 'Welcome to my blog', url: `${blog.url}/2026/10/welcome-to-my-blog.html`, published: '2026-10-02T09:00:00.000Z', labels: ['Getting started'],
        content: '<p>Welcome! This blog is where I share everything I learn. Start with my story.</p>' },
      { id: 'fake-post-902', blog: { id: blog.id }, title: 'Beginner mistakes I made', url: `${blog.url}/2026/10/beginner-mistakes.html`, published: '2026-10-20T15:30:00.000Z', labels: ['Getting started'],
        content: `<p>When I started, I got almost everything wrong. Read <a href="${blog.url}/2026/10/welcome-to-my-blog.html">my welcome post</a> for context, and this <a href="https://example.com/guide">external guide</a>.</p>` },
      // Deliberately orphaned AND unlabelled in the demo set: nothing links to it,
      // and it sits in no lane, so both the orphan detector and the cross-lane
      // related-links path have something real to show in demo mode.
      { id: 'fake-post-903', blog: { id: blog.id }, title: 'Hidden gems no one links to', url: `${blog.url}/2026/11/hidden-gems.html`, published: '2026-11-05T11:00:00.000Z', labels: [],
        content: '<p>A quiet list of overlooked favorites. This post never got linked from anywhere else.</p>' },
    ],
  };
}

// Mirror of the real two-step scheduling flow: a future publishDate yields a
// SCHEDULED post; no date (or a past one) publishes immediately.
const lastInserted = () => ({ id: `fake-post-${seq}` });
function publishPost(blogId, postId, publishDate) {
  const blog = demoBlogs().find((b) => b.id === blogId) || demoBlogs()[0];
  const scheduled = publishDate && new Date(publishDate) > new Date();
  const when = publishDate || new Date().toISOString();
  const known = posts.get(String(postId));
  if (known) {
    // Publishing a draft is the write that turns it into a page: status and permalink
    // change together, exactly as Blogger's posts.publish does.
    const next = {
      ...known,
      status: scheduled ? 'SCHEDULED' : 'LIVE',
      published: when,
      url: scheduled ? null : (known.url || permalinkFor(blog, known.title, known.id)),
    };
    posts.set(String(postId), next);
    return { ...next };
  }
  return {
    kind: 'blogger#post',
    id: postId || lastInserted().id,
    blog: { id: blogId },
    status: scheduled ? 'SCHEDULED' : 'LIVE',
    published: when,
    url: `${blog.url.replace(/\/$/, '')}/2026/11/post-${String(postId || seq).replace(/[^a-z0-9]+/gi, '-')}.html`,
  };
}


// Static pages (About / Privacy / Disclosure). Demo blogs start with none -
// that is the realistic state the monetization kit fixes.
const fakePages = [];
function listPages() {
  return { kind: 'blogger#pageList', items: fakePages.slice() };
}
function insertPage(blogId, payload) {
  seq += 1;
  const blog = demoBlogs().find((b) => b.id === blogId) || demoBlogs()[0];
  const slug = (payload.title || 'page').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'page';
  const page = {
    kind: 'blogger#page',
    id: `fake-page-${seq}`,
    blog: { id: blogId },
    title: payload.title,
    content: payload.content,
    status: 'LIVE',
    url: `${blog.url.replace(/\/$/, '')}/p/${slug}.html`,
  };
  fakePages.push(page);
  return page;
}

module.exports = { demoBlogs, fakeAuthUrl, fakeExchangeCode, fakeUserinfo, insertPost, getPost, updatePost, publishPost, listPosts, listPages, insertPage, _posts: posts };
