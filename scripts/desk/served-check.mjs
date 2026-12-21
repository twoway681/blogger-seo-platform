/**
 * The served-page check, mechanical.
 *
 *   node scripts/desk/served-check.mjs --url <post> --expect-title "..." \
 *     --expect-image-link congress.gov --expect-internal-link claude-agents \
 *     --expect-text '$50,000' --expect-absent '16,759' --expect-source congress.gov/bill
 *
 * Every field is read off the served HTML with a test that fails when the thing is
 * absent. Written 19 December 2026 after the editor reported "the caption links to the
 * bill page" from the draft rather than from the page: the label was tested, the anchor
 * was not, and the sentence was true by luck. A check that cannot fail is not a check.
 *
 * Exit code 0 when everything passes, 1 when anything fails, 2 on a fetch error.
 *
 * Every fetch carries a cache-buster, added 21 December 2026 after a morning read of the
 * Decepticon post returned a cached copy and reported a fix as missing twelve hours after
 * it went live. A page state is only as good as the fetch, and an unprimed cache answers
 * with yesterday's page.
 */
import process from 'node:process';

const args = process.argv.slice(2);
const flag = (name, dflt = null) => (args.includes(name) ? args[args.indexOf(name) + 1] : dflt);
const url = flag('--url');
if (!url) { console.error('--url is required'); process.exit(2); }

const expectTitle = flag('--expect-title');
const expectImageLink = flag('--expect-image-link');
const expectInternalLink = flag('--expect-internal-link');
const expectSource = flag('--expect-source');
const expectText = args.reduce((acc, a, i) => (a === '--expect-text' ? acc.concat([args[i + 1]]) : acc), []);
const expectAbsent = args.reduce((acc, a, i) => (a === '--expect-absent' ? acc.concat([args[i + 1]]) : acc), []);

const results = [];
const check = (name, ok, detail = '') => results.push({ name, ok: !!ok, detail });

const bust = 'cb=' + Date.now();

async function get(u) {
  const withBust = u + (u.includes('?') ? '&' : '?') + bust;
  const res = await fetch(withBust, {
    headers: { 'user-agent': 'Mozilla/5.0 (desk served-page check)', 'cache-control': 'no-cache', pragma: 'no-cache' },
  });
  return { status: res.status, html: await res.text(), url: res.url.replace(/[?&]cb=\d+/, '') };
}

let page, desk;
try {
  page = await get(url);
  desk = await get(url + (url.includes('?') ? '&' : '?') + 'desk=1');
} catch (e) {
  console.error('fetch failed: ' + e.message);
  process.exit(2);
}

const html = page.html;
const text = html.replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<[^>]+>/g, ' ')
  .replace(/&amp;/g, '&').replace(/&#39;|&apos;/g, "'").replace(/&quot;/g, '"').replace(/\s+/g, ' ');

check('status 200', page.status === 200, 'status=' + page.status);
check('?desk=1 200 and beacon carries d=1', desk.status === 200 && /[?&]d=1/.test(desk.html),
  'status=' + desk.status + ' d=1=' + /[?&]d=1/.test(desk.html));

const title = (html.match(/<title>([\s\S]*?)<\/title>/i) || [])[1];
check('title present', !!title, title ? title.trim() : 'none');
if (expectTitle) check('title matches the draft', title && title.trim() === expectTitle,
  'served="' + (title || '').trim() + '" expected="' + expectTitle + '"');

const canonical = (html.match(/<link[^>]*rel=['"]canonical['"][^>]*>/i) || [])[0] || '';
const canonicalHref = (canonical.match(/href=['"]([^'"]+)['"]/i) || [])[1];
check('canonical present and self', !!canonicalHref && canonicalHref.replace(/\/$/, '') === page.url.replace(/\/$/, ''),
  'href=' + (canonicalHref || 'none'));

const descTag = (html.match(/<meta[^>]*name=['"]description['"][^>]*>/i) || [])[0] || '';
const desc = (descTag.match(/content=['"]([^'"]*)['"]/i) || [])[1];
check('meta description present', !!desc, desc ? desc.length + ' chars: ' + desc.slice(0, 80) + '...' : 'ABSENT');
if (desc) check('meta description within 150', desc.length <= 150, desc.length + ' chars');

for (const prop of ['og:title', 'og:description', 'og:url']) {
  const tag = (html.match(new RegExp('<meta[^>]*property=[\'"]' + prop + '[\'"][^>]*>', 'i')) || [])[0] || '';
  const content = (tag.match(/content=['"]([^'"]*)['"]/i) || [])[1];
  check(prop + ' present', !!content, content ? content.slice(0, 60) : 'ABSENT');
}

const fig = (html.match(/<figure[\s\S]*?<\/figure>/i) || [])[0] || '';
check('figure present', !!fig, fig ? 'yes' : 'no <figure> on the page');
if (fig) {
  const imgTag = (fig.match(/<img[^>]*>/i) || [])[0] || '';
  const src = (imgTag.match(/src=['"]([^'"]+)['"]/i) || [])[1];
  const alt = (imgTag.match(/alt=['"]([^'"]*)['"]/i) || [])[1];
  check('figure image has src', !!src, src ? src.slice(0, 80) : 'none');
  check('figure image has alt', !!alt && alt.trim().length > 10, alt ? alt.slice(0, 60) : 'none');

  const cap = (fig.match(/<figcaption[^>]*>([\s\S]*?)<\/figcaption>/i) || [])[1];
  check('caption present', !!cap, cap ? cap.slice(0, 80) : 'none');
  if (cap) {
    check('caption carries the Image: label', /^\s*Image:/i.test(cap.replace(/<[^>]+>/g, '')),
      cap.replace(/<[^>]+>/g, ' ').trim().slice(0, 60));
    const anchor = (cap.match(/<a[^>]*href=['"]([^'"]+)['"][^>]*>/i) || [])[1];
    check('caption carries an anchor with an href', !!anchor, anchor ? anchor : 'NO ANCHOR IN CAPTION');
    if (expectImageLink) check('caption anchor points where it should',
      !!anchor && anchor.includes(expectImageLink), 'href=' + (anchor || 'none') + ' want~' + expectImageLink);
  }
}

if (expectInternalLink) {
  const anchors = [...html.matchAll(/<a[^>]*href=['"]([^'"]+)['"]/gi)].map((m) => m[1]);
  const hit = anchors.find((h) => h.includes(expectInternalLink));
  check('in-body internal link present', !!hit, hit || 'no anchor containing ' + expectInternalLink);
}

if (expectSource) {
  check('sources block cites the source', text.includes(expectSource), 'looking for ' + expectSource);
}

for (const t of expectText) check('page text contains "' + t + '"', text.includes(t), '');
for (const t of expectAbsent) check('page text no longer contains "' + t + '"', !text.includes(t), text.includes(t) ? 'STILL PRESENT' : '');

const ld = [...html.matchAll(/"@type"\s*:\s*"([A-Za-z]+)"/g)].map((m) => m[1]);
check('JSON-LD present', ld.length > 0, ld.length ? [...new Set(ld)].join(', ') : 'none');

const failed = results.filter((r) => !r.ok);
for (const r of results) {
  console.log((r.ok ? 'PASS ' : 'FAIL ') + r.name + (r.detail ? '  [' + r.detail + ']' : ''));
}
console.log('\n' + (results.length - failed.length) + ' pass, ' + failed.length + ' fail');
process.exit(failed.length ? 1 : 0);
