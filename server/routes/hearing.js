'use strict';
// Public UK hearing-premises directory page + its JSON endpoints.
// Mounted at /hearing so it never collides with the app's own /api routes.

const express = require('express');
const zlib = require('zlib');
const store = require('../hearing/store');

const router = express.Router();

// The page and its JSON are text and compress about four to one. Vercel's edge
// gzips them anyway; doing it here means any host, and local testing, sees the
// same transfer a phone does.
router.use((req, res, next) => {
  if (!/\bgzip\b/.test(req.headers['accept-encoding'] || '')) return next();
  const send = res.send.bind(res);
  res.send = (body) => {
    const buf = Buffer.isBuffer(body) ? body : Buffer.from(String(body));
    if (buf.length < 1024) return send(body);
    const gz = zlib.gzipSync(buf, { level: 9 });
    res.set('Content-Encoding', 'gzip');
    res.set('Vary', 'Accept-Encoding');
    res.set('Content-Length', String(gz.length));
    return send(gz);
  };
  next();
});

const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function rowHtml(row) {
  const where = row.wl;
  const acts = [`<a class="act" href="${esc(row.m)}" target="_blank" rel="noopener">Google Maps</a>`];
  if (row.ph) acts.push(`<a class="act" href="tel:${esc(row.ph.replace(/[^\d+]/g, ''))}">${esc(row.ph)}</a>`);
  if (row.w) acts.push(`<a class="act" href="${esc(row.w)}" target="_blank" rel="noopener nofollow">Website</a>`);
  const srcLink = row.su ? `<a class="srclink" href="${esc(row.su)}" target="_blank" rel="noopener nofollow">Source</a>` : '';
  const priceClass = row.s === 'not_checked' ? 'price muted' : 'price';
  return `<li class="row" data-id="${row.id}">
<div class="rowhead"><h2>${esc(row.n)}</h2><span class="town">${esc(row.t || '')}</span>${row.x ? '<span class="flag">Reported closed</span>' : ''}</div>
<p class="where">${esc(where)}</p>
<p class="${priceClass}">${esc(row.pl)}</p>
<p class="acts">${acts.join('')}${srcLink}</p>
</li>`;
}

function pageHtml(first) {
  const regions = store.facets().regions;
  const regionOpts = ['<option value="">All regions</option>']
    .concat(regions.map((r) => `<option value="${esc(r.label)}">${esc(r.label)} (${r.count.toLocaleString('en-GB')})</option>`))
    .join('');

  const rowsHtml = first.rows.map(rowHtml).join('\n');
  const from = first.total ? (first.page - 1) * first.per + 1 : 0;
  const to = Math.min(first.total, first.page * first.per);
  const data = store.get();

  return `<!doctype html>
<html lang="en-GB">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex">
<link rel="icon" href="data:,">
<title>UK hearing aid clinics and audiologists</title>
<style>
:root{--ink:#17181a;--mut:#63666b;--line:#dcdedd;--bg:#fff;--soft:#f5f5f3;--accent:#1c4f8b}
*{box-sizing:border-box}
html{-webkit-text-size-adjust:100%}
body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.45 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Helvetica,Arial,sans-serif}
.wrap{max-width:900px;margin:0 auto;padding:18px 16px 64px}
h1{font-size:23px;line-height:1.25;margin:0 0 6px;letter-spacing:-.01em}
.sub{margin:0 0 16px;color:var(--mut);font-size:14px;max-width:62ch}
form{display:grid;gap:8px;grid-template-columns:1fr;margin:0 0 12px}
@media(min-width:620px){form{grid-template-columns:2fr 1fr 1fr auto}}
label{display:block;font-size:12px;color:var(--mut);margin:0 0 3px}
input,select,button{font:inherit;font-size:15px;padding:9px 10px;border:1px solid var(--line);border-radius:6px;background:#fff;color:inherit;width:100%}
button{cursor:pointer}
button:disabled{opacity:.45;cursor:default}
.field{min-width:0}
.meta{display:flex;flex-wrap:wrap;gap:10px;align-items:baseline;justify-content:space-between;color:var(--mut);font-size:13.5px;margin:0 0 8px}
ul{list-style:none;margin:0;padding:0;border-top:1px solid var(--line)}
.row{border-bottom:1px solid var(--line);padding:13px 0}
.rowhead{display:flex;flex-wrap:wrap;gap:8px;align-items:baseline}
.rowhead h2{font-size:16px;margin:0;font-weight:650;line-height:1.3}
.town{color:var(--mut);font-size:13px}
.flag{font-size:11px;color:#7a2b2b;background:#f7e8e8;border:1px solid #e2c4c4;border-radius:99px;padding:1px 7px}
.where{margin:3px 0 0;font-size:14px;color:#333}
.price{margin:6px 0 0;font-size:14px;font-weight:600}
.price.muted{font-weight:400;color:var(--mut)}
.acts{display:flex;flex-wrap:wrap;gap:6px;margin:8px 0 0}
.act{font-size:13px;text-decoration:none;color:var(--accent);border:1px solid var(--line);border-radius:99px;padding:4px 10px;background:var(--soft)}
.act:hover{background:#eceae6}
.srclink{font-size:12px;color:#63666b;text-decoration:underline;text-underline-offset:2px;padding:4px 2px}
.pager{display:flex;gap:8px;align-items:center;justify-content:center;margin:18px 0 0;flex-wrap:wrap}
.pager button{width:auto;padding:8px 14px}
.pager .of{font-size:13.5px;color:var(--mut)}
footer{margin:26px 0 0;color:var(--mut);font-size:12.5px;max-width:66ch}
a{color:var(--accent)}
.sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)}
</style>
</head>
<body>
<div class="wrap">
<h1>UK hearing aid clinics and audiologists</h1>
<p class="sub">${data.total.toLocaleString('en-GB')} hearing premises across the UK, with the prices where the clinic publishes them. Filter by region and town, or search a name or postcode.</p>
<form id="f" role="search">
<div class="field"><label for="q">Search name or postcode</label><input id="q" name="q" type="search" autocomplete="off" placeholder="e.g. Hearing or SW1A"></div>
<div class="field"><label for="region">Region</label><select id="region" name="region">${regionOpts}</select></div>
<div class="field"><label for="town">Town</label><select id="town" name="town"><option value="">All towns</option></select></div>
<div class="field" style="align-self:end"><button type="button" id="reset">Reset</button></div>
</form>
<div class="meta"><span id="count">Showing ${from.toLocaleString('en-GB')}&ndash;${to.toLocaleString('en-GB')} of ${first.total.toLocaleString('en-GB')}</span><span id="state"></span></div>
<ul id="list">
${rowsHtml}
</ul>
<div class="pager">
<button type="button" id="prev" ${first.page <= 1 ? 'disabled' : ''}>Previous</button>
<span class="of" id="of">Page ${first.page} of ${first.pages}</span>
<button type="button" id="next" ${first.page >= first.pages ? 'disabled' : ''}>Next</button>
</div>
<footer>Every row links to the page its details and prices were read from. NHS content on this page is used under the <a href="https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/" target="_blank" rel="noopener">Open Government Licence v3.0</a>; see the <a href="https://www.nhs.uk/our-policies/terms-and-conditions/" target="_blank" rel="noopener">NHS website terms and conditions</a>. &ldquo;no published price&rdquo; means the clinic was checked and published no complete price set.</footer>
</div>
<script>
(function(){
var state={q:'',region:'',town:'',page:1};
var el=function(id){return document.getElementById(id)};
var esc=function(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})};
function rowHtml(r){
  var acts=['<a class="act" href="'+esc(r.m)+'" target="_blank" rel="noopener">Google Maps</a>'];
  if(r.ph)acts.push('<a class="act" href="tel:'+esc(String(r.ph).replace(/[^\\d+]/g,''))+'">'+esc(r.ph)+'</a>');
  if(r.w)acts.push('<a class="act" href="'+esc(r.w)+'" target="_blank" rel="noopener nofollow">Website</a>');
  var srcLink=r.su?'<a class="srclink" href="'+esc(r.su)+'" target="_blank" rel="noopener nofollow">Source</a>':'';
  return '<li class="row" data-id="'+r.id+'"><div class="rowhead"><h2>'+esc(r.n)+'</h2><span class="town">'+esc(r.t||'')+'</span>'+(r.x?'<span class="flag">Reported closed</span>':'')+'</div>'+
    '<p class="where">'+esc(r.wl)+'</p><p class="'+(r.s==='not_checked'?'price muted':'price')+'">'+esc(r.pl)+'</p><p class="acts">'+acts.join('')+srcLink+'</p></li>';
}
function params(p){var s=new URLSearchParams();if(state.q)s.set('q',state.q);if(state.region)s.set('region',state.region);if(state.town)s.set('town',state.town);if(state.page>1)s.set('page',state.page);return s.toString()}
function syncUrl(){var qs=params();history.replaceState(null,'','/hearing'+(qs?'?'+qs:''))}
var ctrl=null,timer=null;
function load(){
  if(ctrl)ctrl.abort();ctrl=new AbortController();
  el('count').textContent='Loading…';
  fetch('/hearing/data?'+params({}),{signal:ctrl.signal,headers:{accept:'application/json'}})
    .then(function(r){if(!r.ok)throw new Error('HTTP '+r.status);return r.json()})
    .then(function(d){
      var from=d.total?(d.page-1)*d.per+1:0,to=Math.min(d.total,d.page*d.per);
      el('list').innerHTML=d.rows.map(rowHtml).join('')||'<li class="row"><p class="where">No premises match that search.</p></li>';
      el('count').textContent='Showing '+from.toLocaleString('en-GB')+'–'+to.toLocaleString('en-GB')+' of '+d.total.toLocaleString('en-GB');
      el('of').textContent='Page '+d.page+' of '+d.pages;
      el('prev').disabled=d.page<=1;el('next').disabled=d.page>=d.pages;
      state.page=d.page;syncUrl();
    })
    .catch(function(e){if(e.name!=='AbortError'){el('count').textContent='Could not load that. Try again.'}});
}
function reload(resetPage){if(resetPage!==false)state.page=1;load()}
el('q').addEventListener('input',function(){state.q=this.value.trim();clearTimeout(timer);timer=setTimeout(function(){reload()},220)});
el('region').addEventListener('change',function(){state.region=this.value;state.town='';el('town').value='';loadTowns();reload()});
el('town').addEventListener('change',function(){state.town=this.value;reload()});
el('prev').addEventListener('click',function(){if(state.page>1){state.page--;load()}});
el('next').addEventListener('click',function(){state.page++;load()});
el('reset').addEventListener('click',function(){state={q:'',region:'',town:'',page:1};el('q').value='';el('region').value='';el('town').innerHTML='<option value="">All towns</option>';syncUrl();load()});
var townsLoaded=false;
function loadTowns(){
  var url='/hearing/facets'+(state.region?'?region='+encodeURIComponent(state.region):'');
  fetch(url,{headers:{accept:'application/json'}}).then(function(r){return r.json()}).then(function(d){
    var opts=['<option value="">All towns</option>'].concat((d.towns||[]).map(function(t){return '<option value="'+esc(t.name)+'">'+esc(t.name)+' ('+t.count+')</option>'}));
    el('town').innerHTML=opts.join('');el('town').value=state.town;townsLoaded=true;
  }).catch(function(){});
}
el('town').addEventListener('focus',function(){if(!townsLoaded)loadTowns()},{once:true});
// Restore state from the URL so a shared link opens the same view.
(function(){
  var p=new URLSearchParams(location.search);
  state.q=p.get('q')||'';state.region=p.get('region')||'';state.town=p.get('town')||'';state.page=parseInt(p.get('page'),10)||1;
  if(state.q||state.region||state.town||state.page>1){
    el('q').value=state.q;el('region').value=state.region;
    if(state.region)loadTowns();
    setTimeout(load,0);
  }
})();
})();
</script>
</body>
</html>`;
}

router.get('/', (req, res) => {
  const first = store.query(req.query);
  res.set('Cache-Control', 'public, max-age=60, s-maxage=300');
  res.type('html').send(pageHtml(first));
});

router.get('/data', (req, res) => {
  const out = store.query(req.query);
  res.set('Cache-Control', 'public, max-age=60, s-maxage=600');
  res.json(out);
});

router.get('/facets', (req, res) => {
  res.set('Cache-Control', 'public, max-age=300, s-maxage=3600');
  res.json(store.facets(req.query.region));
});

module.exports = router;
