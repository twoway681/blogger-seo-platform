#!/usr/bin/env node
/* Draft markdown -> the HTML a Blogger payload takes.
 *
 * Written 18 December 2026 because the Decepticon draft was converted by hand at publish
 * time. Every draft on this desk is markdown with the same small subset, so the conversion
 * belongs in the repo rather than in whoever is holding the slot.
 *
 *   node scripts/desk/md-to-html.mjs docs/desk/drafts/foo.md            > foo.html
 *   node scripts/desk/md-to-html.mjs docs/desk/drafts/foo.md --check    (structure only)
 *
 * What it handles, because these are what the drafts actually use: H2/H3, bold, italic,
 * inline code, links, images with a following "Image: ..." caption line (turned into a
 * <figure> with <figcaption>), unordered and ordered lists, blockquotes, horizontal rules,
 * and paragraphs. It skips YAML front matter. It does not invent anything: a line it does not
 * recognise is treated as paragraph text.
 */
import fs from 'node:fs';

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function inline(s) {
  let out = esc(s);
  out = out.replace(/!\[([^\]]*)\]\(([^)\s]+)\)/g, '<img src="$2" alt="$1" loading="lazy">');
  out = out.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, '<a href="$2">$1</a>');
  out = out.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  out = out.replace(/(^|[\s(])\*([^*]+)\*/g, '$1<em>$2</em>');
  out = out.replace(/`([^`]+)`/g, '<code>$1</code>');
  return out;
}

function convert(md) {
  const lines = md.replace(/\r/g, '').split('\n');
  // The first picture in a draft is the hero: Blogger turns it into og:image and it is
  // the element LCP is measured on, so it is eager and high priority. Every later one is
  // below the fold and stays lazy. Width and height are added by the publish pipeline,
  // which is the first place the real dimensions are known.
  let figures = 0;
  let i = 0;
  if (lines[0] === '---') { i = 1; while (i < lines.length && lines[i] !== '---') i++; i++; }

  const out = [];
  let para = [];
  let list = null; // 'ul' | 'ol'
  let quote = [];

  const flushPara = () => { if (para.length) { out.push(`<p>${inline(para.join(' '))}</p>`); para = []; } };
  const flushList = () => { if (list) { out.push(`</${list}>`); list = null; } };
  const flushQuote = () => { if (quote.length) { out.push(`<blockquote>${inline(quote.join(' '))}</blockquote>`); quote = []; } };
  const flushAll = () => { flushPara(); flushList(); flushQuote(); };

  for (; i < lines.length; i++) {
    const raw = lines[i];
    const line = raw.trim();

    if (!line) { flushAll(); continue; }

    const img = line.match(/^!\[([^\]]*)\]\(([^)\s]+)\)$/);
    if (img) {
      flushAll();
      // A caption is the next non-empty line if it starts with "Image:".
      let caption = null;
      let j = i + 1;
      while (j < lines.length && !lines[j].trim()) j++;
      if (j < lines.length && /^Image:\s*/i.test(lines[j].trim())) {
        // The label is part of the caption: a reader cannot tell "NVIDIA, from its blog"
        // from a description, and dropping it here silently changed published pages.
        // A caption the writer types is the caption that appears.
        caption = lines[j].trim();
        i = j;
      }
      const loadAttrs = figures === 0 ? 'loading="eager" fetchpriority="high" decoding="async"' : 'loading="lazy" decoding="async"';
      figures += 1;
      out.push('<figure>' + `<img src="${img[2]}" alt="${esc(img[1])}" ${loadAttrs}>` +
        (caption ? `<figcaption>${inline(caption)}</figcaption>` : '') + '</figure>');
      continue;
    }

    if (/^###\s+/.test(line)) { flushAll(); out.push(`<h3>${inline(line.replace(/^###\s+/, ''))}</h3>`); continue; }
    if (/^##\s+/.test(line)) { flushAll(); out.push(`<h2>${inline(line.replace(/^##\s+/, ''))}</h2>`); continue; }
    if (/^#\s+/.test(line)) { flushAll(); out.push(`<h2>${inline(line.replace(/^#\s+/, ''))}</h2>`); continue; }

    if (/^>\s?/.test(line)) { flushPara(); flushList(); quote.push(line.replace(/^>\s?/, '')); continue; }

    const ul = line.match(/^[-*]\s+(.*)$/);
    const ol = line.match(/^\d+\.\s+(.*)$/);
    if (ul || ol) {
      flushPara(); flushQuote();
      const want = ul ? 'ul' : 'ol';
      if (list !== want) { flushList(); out.push(`<${want}>`); list = want; }
      out.push(`<li>${inline((ul || ol)[1])}</li>`);
      continue;
    }

    if (/^---+$/.test(line)) { flushAll(); out.push('<hr>'); continue; }

    if (list) flushList();
    if (quote.length) flushQuote();
    para.push(line);
  }
  flushAll();
  return out.join('\n');
}

const file = process.argv[2];
const check = process.argv.includes('--check');
if (!file) { console.error('usage: md-to-html.mjs <draft.md> [--check]'); process.exit(2); }
const md = fs.readFileSync(file, 'utf8');
const html = convert(md);

if (check) {
  const h2 = (html.match(/<h2>/g) || []).length;
  const h1 = (html.match(/<h1>/g) || []).length;
  const figs = (html.match(/<figure>/g) || []).length;
  const links = (html.match(/<a /g) || []).length;
  console.log(JSON.stringify({ file, h2, h1, figures: figs, links, htmlBytes: html.length }, null, 1));
  if (h1) { console.error('shape-2: an H1 in the body'); process.exit(1); }
  if (h2 < 2) { console.error('shape-3: fewer than two H2s'); process.exit(1); }
} else {
  process.stdout.write(html + '\n');
}
