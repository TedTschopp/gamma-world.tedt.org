// Render only the portable guide package. No catalog, PDF or legacy filesystem access.
export const escape = value => String(value??'').replace(/[&<>"']/g,ch=>({
  '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'
})[ch]);
export const list = (arr,fn) => arr.map(fn).join('');
export const number = (n,one,many=one+'s') => n+' '+(n===1?one:many);
export const count = n => number(n,'entry','entries');
export const join = (...items) => items.filter(x=>x!=null && x!=='').map(escape).join(' · ');
export const summary = label => '<summary><span>'+escape(label)+'</span><i aria-hidden="true">▾</i></summary>';
export const root='/bestiary/';
export const path = (id,anchor) => root+id+'/'+(anchor?'#'+anchor:'');
export const scene = (s,member) => path('encounters/'+s.id,member);
export const link = (url,label) => '<a href="'+escape(url)+'">'+escape(label)+'</a>';
export const cta = (url,label) => '<a class="go" href="'+escape(url)+'"><span>'+escape(label)+'</span> <i aria-hidden="true">↗</i></a>';
export const art = (a,small=false) => {
  const img='<img src="/assets/'+escape(a.file)+'" width="'+a.width+'" height="'+a.height+'" alt="'+escape(a.alt)+'">';
  if(small) return '<div class="inkart thumb">'+img+'</div>';
  return '<figure class="plate"><div class="artbar"><span>'+escape(a.caption)+'</span><button class="text js" type="button" data-art>Show dot matrix</button></div>'+
    '<div class="inkart">'+img+'</div><figcaption>'+escape(a.credit)+'</figcaption></figure>';
};
export const cover='<figure class="cover"><img src="/assets/skywalk.webp" alt="A traveler and companions look across the river at Skywalk City." width="1024" height="1536" fetchpriority="high"></figure>';
export const copy = (label,id='') => '<button class="text js" data-copy="'+escape(id)+'">'+escape(label)+'</button>';
export const search = (main=false) => '<form class="search '+(main?'mainsearch js':'smallsearch js')+'" action="/bestiary/" role="search">'+
  '<label for="lookup">'+(main?'Search by name or alias':'Search Bestiary')+'</label><div class="command">'+
  (main?'<span aria-hidden="true">&gt;</span>':'')+
  '<input id="lookup" type="search" name="q" autocomplete="off" placeholder="'+(main?'Ecobot, Blackun, Yexil…':'Name or alias')+'">'+
  '<button type="submit" class="btn '+(main?'btn--primary':'')+'">Search</button></div></form>';
export function heading(current,encounter=false,kind=''){
  const base=kind?link(root,'Gamma World Bestiary')+' / '+link(root+'?type='+encodeURIComponent(kind)+'#results',kind+'s'):
    link('/','Gamma World')+' / '+link(root,'Bestiary');
  return '<div class="mast"><nav class="path" aria-label="Breadcrumb">'+base+
    (encounter?' / '+link(root+'encounters/','Encounters'):'')+' / <span aria-current="page">'+escape(current)+'</span></nav>'+search()+'</div>';
}
export const folio = text => '<div class="folio"><span>Field guide</span><i></i><span>'+escape(text)+'</span></div>';
export const reviewEntries = data => data.sample && !data.published ? `<details class="review-only">
  ${summary('Local review · '+count(data.entries.length))}
  <nav class="picks" aria-label="Pilot entries">${list(data.entries,e=>link(path(e.id),e.name))}</nav>
</details>` : '';
export const title = p => [p.title,p.edition].join(' · ');
export function printed(page,space=' '){
  if(page==null)return '';
  const name=String(page),book=/^(Adventure Booklet) (\d+)$/.exec(name);
  if(book)return book[1]+' p.'+space+book[2];
  if(/^\d+[-–]\d+$/.test(name))return 'pp.'+space+name.replace('-','–');
  return /^R?\d+$/.test(name)?'p.'+space+name:name;
}
export const sources = refs => '<ul class="sources">'+list(refs,r=>{
  const page=join(r.section,printed(r.page),r.pdf!=null && String(r.pdf)!==String(r.page)?'PDF p. '+r.pdf:null);
  return '<li>'+link(root+'sources/#'+r.source,r.title)+(page?' <span>'+page+'</span>':'')+'</li>';
})+'</ul>';

export function page({url,name,description,body,version,image='skywalk.webp',origin='',moved=false}) {
  const title=escape(name+(url===root?'':' · Gamma World')+' | Ted Tschopp');
  const sample=version.startsWith('sample-');
  const label=origin?(sample?'Six-entry sample':'Work in progress'):(sample?'Local sample':'Local catalog');
  const canonical=origin&&!moved?`<link rel="canonical" href="${origin}${url}"><meta property="og:url" content="${origin}${url}">`:'';
  return `<!doctype html>
<html lang="en" class="library-site"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
${!origin||sample||moved?'<meta name="robots" content="noindex,nofollow,noarchive">':''}${canonical}<meta name="color-scheme" content="light dark">
<title>${title}</title><meta name="description" content="${escape(description)}">
<meta property="og:title" content="${title}"><meta property="og:description" content="${escape(description)}">
<meta property="og:image" content="${origin}/assets/${escape(image)}"><meta property="og:type" content="article">
<meta name="package" content="${version}">
<link rel="icon" href="/header/logo.svg"><script src="/header/theme.js"></script>
<link rel="stylesheet" href="/header/embed.css"><link rel="stylesheet" href="/assets/tokens.css">
<link rel="stylesheet" href="/guide.css"><script defer src="/header/header.js"></script>
${url===root?'<script defer src="/bestiary/filter-preview.js"></script>':''}<script defer src="/guide.js"></script></head><body>
<a class="skip-link" href="#main">Skip to content</a>
<tedt-global-header section="games"><nav class="tedt-header-fallback" aria-label="Primary">
<a href="https://tedt.org/">Ted Tschopp</a><a href="https://tedt.org/games/">Games &amp; Worlds</a>
<a href="/">Gamma World</a><a href="/bestiary/">Gamma World Bestiary</a></nav></tedt-global-header>
<main class="wrap" id="main" tabindex="-1">${origin?`<p class="edition-status"><strong>${label}</strong>${sample?' · Selected entries only.':' · Check the cited source for rulings. Profiles and encounters are still being reviewed.'}</p>`:''}${body}</main>
<div id="notice" hidden role="status"></div>
<footer class="wrap foot"><nav aria-label="Field guide"><a href="/">Gamma World</a>
<a href="/bestiary/">Bestiary</a><a href="/bestiary/encounters/">Encounters</a>
<a href="/bestiary/sources/">Sources</a><a href="https://tedt.org/category/bestiary/">Original Bestiary ↗</a></nav>
<div class="signature"><a href="https://tedt.org/about-ted/">Ted Tschopp</a>
<img class="paper" src="/assets/mark.webp" alt="Tschopp family mark" width="56" height="56">
<img class="night" src="/assets/mark-light.png" alt="Tschopp family mark" width="56" height="56"></div>
${origin?'<p><small>An unofficial field guide by Ted Tschopp. Skywalk City cover from the Gamma World illustration series. <a href="/assets/OFL.txt">DotMatrix font credits</a></small></p>':''}
<small>${label} · ${version}</small></footer>
</body></html>`;
}
export function hub(data) {
  const ready=data.resources.filter(r=>r.approved).sort((a,b)=>a.order-b.order);
  const resource=r=>`<section class="resource"><h2>${cta(r.url,r.title)}</h2><p>${escape(r.summary)}</p>
    ${r.section==='bestiary'?`<div class="series">${count(data.entries.length)} · ${number(data.encounters.length,'encounter')}</div>`:''}
  </section>`;
  const groups=Object.groupBy(ready.filter(r=>!r.featured),r=>r.group||r.type);
  return `<section class="opening"><div class="directory">${folio(data.published?'Gamma World resources':data.sample?'Local sample':'Local catalog')}
  <h1>Gamma World</h1>
  ${list(ready.filter(r=>r.featured),resource)}
  ${list(Object.entries(groups),([label,rows])=>`<section class="resource-group"><div class="series">${escape(label)}</div>${list(rows,resource)}</section>`)}
  </div>${cover}</section>${reviewEntries(data)}`;
}
