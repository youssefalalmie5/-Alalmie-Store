// Makes one page per tool (t/<key>/) and a price list (t/) that search engines can read without running the store.
// Prices are written into the page and refreshed from the catalog when someone opens it.
// Run after adding or renaming a tool:  node scripts/build_tool_pages.js
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), OUT = path.join(ROOT, 't'), SITE = 'https://youssefalalmie5.github.io', BASE = '/-Alalmie-Store/';
const app = fs.readFileSync(path.join(ROOT, 'app.js'), 'utf8');
const URL_ = app.match(/const SB_URL='([^']+)'/)[1], KEY = app.match(/const SB_KEY='([^']+)'/)[1];
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const get = async q => { const r = await fetch(URL_ + '/rest/v1/' + q, { headers: { apikey: KEY } }); if (!r.ok) throw new Error(q.split('?')[0] + ' ' + r.status); return r.json(); };
const n = v => Number(v).toLocaleString('en-US');
const logo = t => t.logo_url ? (/^https?:/.test(t.logo_url) ? t.logo_url : BASE + t.logo_url) : BASE + 'icon-192.png';
const clean = s => String(s).replace(/[\u{1F000}-\u{1FFFF}\u2600-\u27BF\uFE0F]/gu, '').replace(/\s+/g, ' ').trim();
const CSS = `@font-face{font-family:Cairo;src:url(${BASE}fonts/cairo-arabic.woff2) format('woff2');font-weight:200 1000;font-display:swap;unicode-range:U+0600-06FF,U+200C-200E,U+FB50-FDFF,U+FE70-FEFC}@font-face{font-family:Cairo;src:url(${BASE}fonts/cairo-latin.woff2) format('woff2');font-weight:200 1000;font-display:swap;unicode-range:U+0000-00FF,U+2000-206F}
*{box-sizing:border-box;margin:0}body{font-family:Cairo,'Segoe UI',Tahoma,sans-serif;background:#0a0a0f;color:#f0f0f5;line-height:1.7;font-size:16px}a{color:#b79bff}main{max-width:720px;margin:0 auto;padding:20px 16px 60px}header{max-width:720px;margin:0 auto;padding:16px;display:flex;align-items:center;gap:10px;font-weight:800}header a{color:inherit;text-decoration:none;display:flex;align-items:center;gap:10px}header img{width:36px;height:36px;border-radius:10px}
.hero{display:flex;align-items:center;gap:16px;margin:12px 0 18px}.hero img{width:84px;height:84px;object-fit:contain;border-radius:18px}h1{font-size:26px;line-height:1.35}h2{font-size:19px;margin:28px 0 10px}p{color:#b4b4c6}table{width:100%;border-collapse:collapse;background:#14141d;border:1px solid #292938;border-radius:14px;overflow:hidden}td,th{padding:12px 14px;text-align:right;border-top:1px solid #292938}thead th{border-top:0;color:#9a9ab0;font-size:14px;font-weight:600}td:nth-child(n+2),th:nth-child(n+2){text-align:left;white-space:nowrap;font-variant-numeric:tabular-nums}
.go{display:block;text-align:center;background:#7c4dff;color:#fff;text-decoration:none;font-weight:800;padding:14px;border-radius:14px;margin:18px 0}ol{padding-inline-start:22px;color:#b4b4c6}.all{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:10px;padding:0;list-style:none}.all a{display:flex;align-items:center;gap:10px;background:#14141d;border:1px solid #292938;border-radius:14px;padding:10px 12px;color:inherit;text-decoration:none}.all img{width:40px;height:40px;object-fit:contain}.all small{display:block;color:#9a9ab0}.off{background:#2a1a1a;color:#ffb4b0;padding:10px 14px;border-radius:12px}`;
// links and files inside a page are relative, so it works on github.io/-Alalmie-Store/ and at the root of a custom domain
const rel = (html, up) => html.split('="' + BASE).join('="' + up).split('url(' + BASE).join('url(' + up);
const page = (title, desc, url, img, body, ld) => `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${SITE + url}">
<meta property="og:type" content="website"><meta property="og:locale" content="ar_EG">
<meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${SITE + url}"><meta property="og:image" content="${esc(/^https?:/.test(img) ? img : SITE + img)}">
<meta name="theme-color" content="#0a0a0f">
<link rel="icon" type="image/png" href="${BASE}icon-192.png">
<style>${CSS}</style>
<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>
</head>
<body>
<header><a href="${BASE}"><img src="${BASE}icon-192.png" alt="">العالمي Store</a></header>
<main>
${body}
</main>
</body>
</html>
`;
(async () => {
  const [tools, plans] = await Promise.all([get('catalog_tools?select=id,key,name,logo_url&active=eq.true&order=sort_order'), get('catalog_plans?select=id,tool_id,duration_ar,short_ar,note_ar,price,usd,usd_unit,sort_order&active=eq.true&order=sort_order')]);
  if (tools.length < 3) throw new Error('catalog looks empty, nothing written');
  const list = tools.filter(t => /^[a-z0-9_]+$/i.test(t.key)).map(t => {
    const p = plans.filter(x => x.tool_id === t.id), whole = p.filter(x => x.price != null && !x.usd_unit), pr = (whole.length ? whole : p.filter(x => x.price != null)).map(x => Number(x.price));
    return { ...t, p, nm: clean(t.name), min: pr.length ? Math.min(...pr) : null, max: pr.length ? Math.max(...pr) : null, cnt: pr.length };
  });
  fs.rmSync(OUT, { recursive: true, force: true });
  const cards = l => '<ul class="all">' + l.map(t => `<li><a href="${BASE}t/${t.key}/"><img src="${esc(logo(t))}" alt="" loading="lazy" width="40" height="40"><span>${esc(t.nm)}<small>${t.min != null ? 'من ' + n(t.min) + ' ج.م' : 'السعر على الواتساب'}</small></span></a></li>`).join('') + '</ul>';
  for (const t of list) {
    const url = BASE + 't/' + t.key + '/', title = t.nm + ': الأسعار والمدد | العالمي Store';
    const desc = `${t.nm} من العالمي Store` + (t.min != null ? `، من ${n(t.min)} ج.م` : '') + `. ${t.p.slice(0, 4).map(x => x.short_ar || x.duration_ar).join('، ')}. الدفع بفودافون كاش وإنستاباي وBinance.`;
    const rows = t.p.map(x => `<tr data-p="${x.id}"><td>${esc(x.short_ar || x.duration_ar)}${x.note_ar ? '<br><small>' + esc(x.note_ar) + '</small>' : ''}</td><td>${x.price != null ? n(x.price) + ' ج.م' : 'واتساب'}</td><td>${x.usd != null ? (x.usd_unit ? esc(x.usd + ' ' + x.usd_unit) : '$' + x.usd) : ''}</td></tr>`).join('');
    const ld = { '@context': 'https://schema.org', '@type': 'Product', name: t.nm, image: /^https?:/.test(logo(t)) ? logo(t) : SITE + logo(t), description: desc, ...(t.min != null ? { offers: { '@type': 'AggregateOffer', priceCurrency: 'EGP', lowPrice: t.min, highPrice: t.max, offerCount: t.cnt, availability: 'https://schema.org/InStock', url: SITE + url } } : {}) };
    const body = `<div class="hero"><img src="${esc(logo(t))}" alt="${esc(t.nm)}" width="84" height="84"><div><h1>${esc(t.nm)}</h1><p>${t.min != null ? 'السعر من ' + n(t.min) + ' ج.م' : 'السعر على الواتساب'}</p></div></div>
<p class="off" id="off" hidden>الأداة دي مش متاحة دلوقتي. شوف الأدوات التانية تحت.</p>
<table><thead><tr><th>المدة</th><th>بالجنيه</th><th>بالدولار</th></tr></thead><tbody id="rows">${rows}</tbody></table>
<a class="go" id="go" href="${BASE}?tool=${t.key}">اطلب ${esc(t.nm)}</a>
<h2>إزاي تطلب؟</h2><ol><li>دوس «اطلب» واختار المدة.</li><li>حوّل المبلغ بفودافون كاش أو إنستاباي أو Binance.</li><li>اكتب الرقم اللي حوّلت منه، وتابع طلبك برقم الطلب.</li></ol>
<h2>أدوات تانية</h2>${cards(list.filter(x => x !== t).slice(0, 6))}
<p style="margin-top:18px"><a href="${BASE}t/">أسعار كل الأدوات</a></p>
<script>fetch('${URL_}/rest/v1/catalog_tools?select=active,catalog_plans(id,duration_ar,short_ar,note_ar,price,usd,usd_unit,sort_order,active)&key=eq.${t.key}',{headers:{apikey:'${KEY}'}}).then(function(r){return r.ok?r.json():null;}).then(function(d){
if(!d)return;var t=d[0];if(!t||!t.active){document.getElementById('off').hidden=false;document.getElementById('go').hidden=true;return;}
var b=document.getElementById('rows');b.textContent='';t.catalog_plans.filter(function(p){return p.active;}).sort(function(x,y){return x.sort_order-y.sort_order;}).forEach(function(p){var r=b.insertRow();r.insertCell().textContent=(p.short_ar||p.duration_ar)+(p.note_ar?' — '+p.note_ar:'');r.insertCell().textContent=p.price!=null?Number(p.price).toLocaleString('en-US')+' ج.م':'واتساب';r.insertCell().textContent=p.usd!=null?(p.usd_unit?p.usd+' '+p.usd_unit:'$'+p.usd):'';});}).catch(function(){});</script>`;
    fs.mkdirSync(path.join(OUT, t.key), { recursive: true }); fs.writeFileSync(path.join(OUT, t.key, 'index.html'), rel(page(title, desc, url, logo(t), body, ld), '../../'));
  }
  const url = BASE + 't/';
  fs.writeFileSync(path.join(OUT, 'index.html'), rel(page('أسعار أدوات السوفت وير في مصر | العالمي Store', `قايمة أسعار ${list.length} أداة سوفت وير: إيجار وتفعيل بالجنيه والدولار من العالمي Store.`, url, BASE + 'icon-512.png',
    `<h1>أسعار أدوات السوفت وير</h1><p style="margin:6px 0 18px">${list.length} أداة، إيجار وتفعيل. دوس على أي أداة تشوف كل المدد.</p>${cards(list)}<a class="go" href="${BASE}">افتح المتجر</a>`,
    { '@context': 'https://schema.org', '@type': 'ItemList', itemListElement: list.map((t, i) => ({ '@type': 'ListItem', position: i + 1, url: SITE + BASE + 't/' + t.key + '/', name: t.nm })) }), '../'));
  const today = new Date().toISOString().slice(0, 10), u = (l, p) => `  <url>\n    <loc>${SITE + l}</loc>\n    <lastmod>${today}</lastmod>\n    <changefreq>weekly</changefreq>\n    <priority>${p}</priority>\n  </url>`;
  fs.writeFileSync(path.join(ROOT, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${[u(BASE, '1.0'), u(url, '0.9'), ...list.map(t => u(BASE + 't/' + t.key + '/', '0.8'))].join('\n')}\n</urlset>\n`);
  console.log(list.length + ' tool pages written: ' + list.map(t => t.key).join(', '));
})().catch(e => { console.error(e.message); process.exit(1); });
