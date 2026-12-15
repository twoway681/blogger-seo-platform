const fs = require('fs');
const { analyzePost } = require('/tmp/bsp/server/seo/analyzer.js');

(async () => {
  const tok = fs.readFileSync('/tmp/at.txt', 'utf8').trim();
  const id = '226400380347506663';
  const get = async () => {
    const r = await fetch(`https://www.googleapis.com/blogger/v3/blogs/5027043118126177881/posts/${id}`, { headers: { Authorization: `Bearer ${tok}` } });
    return r.json();
  };
  const before = await get();
  const a1 = analyzePost({ title: before.title, html: before.content, metaDescription: '', focusKeyword: '', siteUrl: 'https://blogsmithai.blogspot.com/' });
  console.log('BEFORE words:', a1.stats.wordCount, '| h1-ish:', (before.content.match(/<h1/g) || []).length, '| images:', a1.stats.images, '| labels:', before.labels);

  const patch = await fetch(`https://www.googleapis.com/blogger/v3/blogs/5027043118126177881/posts/${id}`, {
    method: 'PATCH',
    headers: { Authorization: `Bearer ${tok}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ labels: ['Health'] }),
  });
  const patched = await patch.json();
  if (patched.error) { console.log('PATCH ERROR', patched.error.message); return; }
  console.log('PATCH ok | labels now:', patched.labels, '| updated:', patched.updated);

  const after = await get();
  const a2 = analyzePost({ title: after.title, html: after.content, metaDescription: '', focusKeyword: '', siteUrl: 'https://blogsmithai.blogspot.com/' });
  console.log('AFTER  words:', a2.stats.wordCount, '| images:', a2.stats.images, '| labels:', after.labels);
  console.log('content identical:', before.content === after.content);
})();
