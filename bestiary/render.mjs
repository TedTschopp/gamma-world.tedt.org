import {escape as h,list,count,number,join,summary,root,path,scene,link,cta,art,cover,copy,search,heading,folio,title,sources,printed,reviewEntries} from '../shared/render.mjs';

import {procedure} from './procedures.mjs';
const uniq=arr=>[...new Set(arr)];
const group=(arr,key)=>Object.entries(Object.groupBy(arr,key));
// The original Warden rules precede Gamma World. Keep other systems distinct.
const editionRank=name=>name==='Metamorphosis Alpha'?0:name.startsWith('Gamma World ')?1:2;
const editionOrder=(a,b)=>editionRank(a)-editionRank(b)||a.localeCompare(b,'en',{numeric:true});
const editionsOf=records=>group(records,p=>p.edition).sort(([a],[b])=>editionOrder(a,b));
const plural=(n,s)=>number(n,s);
const relatedScenes=(e,scenes)=>scenes.filter(s=>s.participants.some(p=>p.ref.entry===e.id));
const chosen=e=>e.profiles.filter(p=>p.selectable);
const searchable=e=>e.indexAll||!chosen(e).length?e.profiles:chosen(e);
const primary=(e,p)=>p.typeOverride||e.kind;
const mixed=e=>e.profiles.some(p=>p.typeOverride);
const profileType=(e,p)=>mixed(e)?primary(e,p):null;
const typeGuide=`<p class="note"><strong>Animal</strong> means a real-world animal in its ordinary form.
  <strong>Mutant</strong> means the source identifies a mutation or a mutant lineage.
  <strong>Creature</strong> covers other fictional or unidentified beings, including aliens.
  A family can appear in more than one list, but each profile has only one of these types.</p>`;
const recordType=p=>p.referenceLabel||(p.referenceOnly?'Source reference':p.context?'Encounter only':p.purpose==='generation-procedure'?'Generator':
  p.descriptionOnly?'Description Only':p.kind||'Reference');
const role=e=>e.profiles.every(p=>p.referenceLabel&&p.referenceLabel===e.profiles[0].referenceLabel)?e.profiles[0].referenceLabel:
  e.profiles.every(p=>p.descriptionOnly)?'Description Only':
  !chosen(e).length?recordType(e.profiles[0]):'';
const initial=e=>/^[0-9]/.test(e.name)?'0–9':e.name[0].toUpperCase();
const units=arr=>plural(arr.length,'profile');
const entryTitle=(e,p)=>{
  const words=name=>' '+name.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim()+' ';
  if(words(e.name)===words(p.title))return e.name;
  if(p.title.includes(e.name)||words(p.title).includes(words(e.name)))return p.title;
  // Keep the disambiguating part of a qualified name, without starting over
  // with the same name a second time on a narrow screen.
  const [subject,...context]=e.name.split(' · ');
  if(context.length){
    const [base,...parts]=p.title.split(' · ');
    if(words(subject)===words(base)){
      const suffix=parts.filter(part=>!context.some(c=>words(c)===words(part)));
      return suffix.length?e.name+' — '+suffix.join(' · '):e.name;
    }
  }
  return e.name+' — '+p.title;
};
const profiles=(e,items)=>list(items,p=>`<div class="line profile-link" data-target="${p.anchor}">
  <div>${link(path(e.id,p.anchor),p.title)}<small>${h(p.citations[0].title)}</small></div>
  <span>${h(p.edition)}</span></div>`);
const field=(key,name,choices,find='')=>`<fieldset>
  <legend${find?' class="visually-hidden"':''}>${name}</legend>
  ${find?`<label class="filter-find">${find}<input type="search" id="find-${key}" autocomplete="off"></label>`:''}
  <div class="choices">${list(choices,([id,label],i)=>
    `<div class="filter-option">
      <label><input type="${key==='statistics'?'radio':'checkbox'}" name="${key}" value="${h(id)}"${id===''?' checked':''}>
        <span><span class="choice-name">${h(label)}</span><small class="forecast"></small><small class="why"></small></span></label>
      <button type="button" class="preview-toggle" aria-label="Preview changes for ${h(label)}" aria-expanded="false" aria-controls="change-${key}-${i}" hidden><span>Preview</span><i aria-hidden="true">▾</i></button>
      <div class="change-groups" id="change-${key}-${i}" hidden></div>
    </div>`)}
    ${find?'<p role="status" hidden>No matches. Try a shorter name.</p>':''}</div>
  </fieldset>`;

// Untranscribed profiles do not establish that the publication omitted statistics.
const statisticStatus=e=>e.profiles.every(p=>p.descriptionOnly)?'description':
  e.profiles.some(p=>!p.descriptionOnly&&(p.mechanics===true||p.mechanics==null&&(p.fields.length||p.attacks.length||p.phases.length)))
    ?'with':'unknown';

// Shortcut order is editorial. Membership and counts come only from this package.
const primaryTypes=['Creature','Mutant','Animal','Plant','Robot','Android','Cyborg','Machine'];
const primaryUses=['Encounters','NPCs','Player Options','Hazards','Vehicles','Tools','Templates','Generators'];
const browse=(key,value)=>root+'?'+key+'='+encodeURIComponent(value)+'#results';
const roles=(e,p)=>uniq([...(p.uses||[]),
  ...(e.indexAll&&['technical-template','acquired-template','template'].includes(p.purpose)?['Templates']:[]),
  ...(primary(e,p)==='NPC'||p.purpose==='individual'?['NPCs']:[]),
  ...(p.purpose==='character-option'?['Player Options']:[]),
  ...(['Hazard','Vehicle'].includes(e.kind)?[e.kind+'s']:[])]);
function directory({entries,encounters}){
  // A printed subtype applies to one profile, not to every sibling in its family.
  const memberships=entries.flatMap(e=>uniq(searchable(e).flatMap(p=>[primary(e,p),p.subtype].filter(Boolean))));
  const types=group(memberships,k=>k).map(([kind,items])=>({
    key:kind,label:kind==='Other'?'Other':kind+'s',size:items.length,url:browse('type',kind)
  }));
  const useIds=new Map();
  for(const e of entries)for(const p of searchable(e))for(const use of roles(e,p)){
    if(!useIds.has(use))useIds.set(use,new Set());
    useIds.get(use).add(e.id);
  }
  const uses=Array.from(useIds,([key,ids])=>({key,label:key,size:ids.size,url:browse('use',key)}));
  if(encounters.length)uses.push({key:'Encounters',label:'Encounters',size:encounters.length,
    url:root+'encounters/'});
  // Technical templates are supporting records, not playable profiles.
  const references=entries.flatMap(e=>e.profiles.filter(p=>['technical-template','acquired-template','generation-procedure','template'].includes(p.purpose))
    .map(p=>({e,p})));
  if(references.length){
    const hasGenerators=references.some(({p})=>p.purpose==='generation-procedure');
    if(hasGenerators){
      for(const name of ['Generators','Templates'])if(!useIds.has(name))useIds.set(name,new Set());
      const ids=new Set(references.map(({e})=>e.id));
      uses.push({key:'Tools',label:'Templates & generators',size:ids.size,url:root+'uses/#templates'});
    }else uses.push({key:'Templates',label:'Templates',size:references.length,url:root+'uses/#templates'});
  }
  return {types,uses,references,filters:[...useIds.keys()]};
}

const shortcut=({url,label,size})=>link(url,label+' ('+size+')');
function paths(title,items,order){
  const visible=order.map(key=>items.find(v=>v.key===key)).filter(Boolean)
    .filter(v=>!items.some(i=>i.key==='Tools')||!['Templates','Generators'].includes(v.key));
  if(!items.length)return '';
  return `<div><h2>Browse by ${title}</h2>
    <nav aria-label="Browse by ${title}">${list(visible,shortcut)}</nav>
    ${cta(root+title+'s/','All '+title+'s')}</div>`;
}
export function browseDirectory(data,section){
  const {types,uses,references}=directory(data);
  const name='All '+section;
  const items=section==='types'?types:uses;
  return heading(name)+`<section class="page"><h1>${name}</h1>
    ${section==='types'&&!data.sample?typeGuide:''}
    ${list(items.toSorted((a,b)=>a.label.localeCompare(b.label)),i=>
      `<div class="line row">${cta(i.url,i.label+' ('+i.size+')')}</div>`)}
    ${section==='uses'&&references.length?`<section class="block" id="templates">
      ${list(['Generators','Templates'],label=>{
        const refs=references.filter(({p})=>(p.purpose==='generation-procedure')===(label==='Generators'));
        return refs.length?`<h2>${label}</h2>${list(refs,({e,p})=>`<div class="line row">${link(path(e.id,p.anchor),entryTitle(e,p))}<small>${join(recordType(p),p.edition)}</small></div>`)}`:'';
      })}
    </section>`:''}
    <nav class="shortcuts">${link(root,'Back to Bestiary')}${link(root+'#results','Browse all entries')}</nav></section>`;
}

function resultLink(e,p,scenes){
  const ref=p.citations[0];
  const citation=join(ref.title,printed(ref.page,'\u00a0'),
    ref.pdf!=null&&String(ref.pdf)!==String(ref.page)?'PDF\u00a0p.\u00a0'+ref.pdf:null);
  // Some appearance titles repeat the family name. Prefer a verified scene name in that case.
  const sceneName=p.context&&p.title===e.name&&scenes.find(s=>s.participants.some(member=>
    member.ref.entry===e.id&&member.ref.anchor===p.anchor))?.name;
  const title=sceneName||p.title;
  return `<div class="${p.context?'encounter-link':'profile-link'}" data-target="${h(p.anchor)}">
    ${link(path(e.id,p.anchor),title)}
    <small>${mixed(e)?h(primary(e,p))+' · ':''}${p.context?h(p.edition)+' · ':''}${!p.selectable&&(!p.context||e.indexAll)?h(recordType(p))+' · ':''}${citation}</small></div>`;
}

function direct(e){
  if(chosen(e).length)return path(e.id);
  return path(e.id,e.profiles.length===1?e.profiles[0].anchor:'support');
}
function resultRow(e,encounters){
  const options=chosen(e);
  const groups=editionsOf(searchable(e));
  const appearances=e.indexAll?[]:e.profiles.filter(p=>p.context&&!p.selectable);
  const scenes=relatedScenes(e,encounters);
  const image=e.art.find(a=>!a.anchor);
  const noun=!options.length?'records':'profiles';
  return `<article class="entry" id="row-${h(e.id)}">
    <div class="identity">
      <h3>${cta(direct(e),e.name)}</h3>
      <div class="result-meta"><small><span data-result-kind>${h(e.kind)}</span>${role(e)?' · <strong>'+h(role(e))+'</strong>':''}${scenes.length||!e.indexAll?' · '+plural(scenes.length,'encounter'):''}</small>
        <span class="match-count count">${units(options)}</span></div>
      ${e.alternatives?`<small>${join(e.profiles[0].citations[0].title,e.note||e.summary)}</small>`:''}
    </div>
    <div class="card-body">${image?art(image,true):''}
      ${e.summary&&!e.alternatives?`<p>${h(e.summary)}</p>`:''}
      <small class="result-editions">${join(...groups.map(([name])=>name))}</small>
    </div>
    <details class="matches">
      <summary><span class="show-label">View ${noun}</span><span class="hide-label">Hide ${noun}</span><i aria-hidden="true">▾</i></summary>
      ${list(groups,([name,records])=>`<section class="result-edition">
        <h4>${h(name)}</h4>${list(records,p=>resultLink(e,p,scenes))}</section>`)}
      <div class="full-family">${cta(path(e.id),options.length?'View full family':'View overview')}</div>
      ${appearances.length?`<section class="encounter-records">
        <h4>Encounter-only records (${appearances.length})</h4>
        <small>Across the family · not counted as profiles</small>
        ${list(appearances,p=>resultLink(e,p,scenes))}</section>`:''}
    </details>
  </article>`;
}

export function catalog(data){
  const {entries,encounters}=data;
  const bulk=!data.sample;
  const {types,uses,filters}=directory(data);
  const initials=new Set(entries.map(initial));
  const blocks=entries.flatMap(searchable), editions=uniq(blocks.map(p=>p.edition)).sort(editionOrder);
  const tally=count(entries.length)+' · '+units(entries.flatMap(chosen));
  const pubs=Object.entries(Object.fromEntries(blocks.flatMap(p=>p.citations.map(r=>[r.source,r.title])))).sort((a,b)=>a[1].localeCompare(b[1]));
  const menus=[
    ['edition','Edition or ruleset',field('edition','Edition or ruleset',editions.map(x=>[x,x]),'Find an edition or ruleset')],
    ['type','Type',(bulk?typeGuide:'')+field('type','Type',types.map(i=>[i.key,i.key]))],
    ...(filters.length?[['use','Use',field('use','Use',filters.map(key=>[key,key]))]]:[]),
    ['more','More filters',field('source','Source',pubs,'Find a source')+
      field('statistics','Game statistics',[['','All entries'],['with','Entries with game statistics'],['description','Description-only entries']])]
  ];
  const index=entries.map(e=>({id:e.id,name:e.name,kind:e.kind,aliases:e.aliases,statistics:statisticStatus(e),
    ...(mixed(e)?{familySummary:e.summary||''}:{}),
    initial:initial(e),url:direct(e),alternatives:e.alternatives,detail:e.alternatives?(e.note||e.summary):undefined,
    profiles:searchable(e).map(p=>({id:p.anchor,name:p.title,edition:p.edition,aliases:p.aliases,uses:roles(e,p),subtype:p.subtype,typeOverride:p.typeOverride,
      ...(mixed(e)&&p.description?{description:p.description}:{}),
      ...(p.lookupTerms?.length?{lookupTerms:p.lookupTerms}:{}),
      ...(p.selectable?{}:{reference:recordType(p)}),
      sources:p.citations.map(c=>c.source),label:p.citations[0].title}))}));

  return `<section class="opening" id="directory"><div class="directory">
  ${folio((data.published?(bulk?'Catalog':'Sample'):bulk?'Local catalog':'Local sample')+' · '+tally)}
  <h1>Gamma World <em>Bestiary</em></h1>
  ${search(true)}
  <div class="all"><strong>Browse by letter</strong>${cta(root+'#results','Browse all entries')}</div>
  <nav class="letters" aria-label="Browse by letter">${list([...(initials.has('0–9')?['0–9']:[]),...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'],letter=>
    initials.has(letter)?link(browse('letter',letter),letter):`<span aria-hidden="true">${letter}</span>`)}</nav>
  <div class="paths">${paths('type',types,primaryTypes)}${paths('use',uses,primaryUses)}</div>
  </div>${cover}</section>
  <section id="results" class="block"><div class="line"><h2 tabindex="-1">Bestiary entries</h2>
    <div class="actions">${link(root+'sources/','Sources')}${link('#directory','Search again')}</div></div>
  <div id="browse-tools" class="js" hidden>
    <button type="button" class="text" id="edit-filters" aria-controls="filters" aria-expanded="false">Search &amp; filters</button>
    ${bulk?'<select id="sticky-type" aria-label="Jump to type" hidden></select>':''}
    <button type="button" class="btn" id="sticky-undo" hidden>Undo</button>
  </div>
  <div id="filter-slot"><div id="filters">
    <div class="line controls js"><label>Search <input id="refine" type="search" placeholder="Name or alias"></label>
      <label>Sort <select id="sort"><option value="name">Name A–Z</option><option value="most">Most matching profiles</option><option value="reverse">Name Z–A</option>${bulk?'<option value="type">Group by type</option>':''}</select></label>
      <div class="pair"><button data-view="list" aria-pressed="true">List</button><button data-view="cards" aria-pressed="false">Cards</button></div>
    </div>
    <div class="line filter-tools js">
      <div class="options" role="group" aria-label="Filters">${list(menus,([key,name])=>
        `<button type="button" data-filter="${key}" aria-controls="panel-${key}" aria-expanded="false">${name}<i aria-hidden="true">▾</i></button>`)}</div>
      <div class="actions"><button class="text" id="reset">Clear filters</button>
        ${copy('Copy results link')}<button id="undo" class="text" hidden>Undo</button></div>
    </div>
    <div id="active-filters" role="group" aria-label="Active filters" hidden></div>
    <div class="line current">
      <div>Current results <span id="totals" tabindex="-1" aria-live="polite">${tally}</span></div>
      <button id="close-filters" class="text" hidden>Close filters</button>
      <div id="applied-preview" hidden><span role="status"></span>
        <button type="button" class="btn" id="undo-preview">Undo</button>
        <button type="button" class="text" id="dismiss-preview">Dismiss</button></div>
    </div>
    <p id="stale-preview" role="status" hidden>This preview no longer matches the available filters. Your results are unchanged.</p>
    <div id="corrections" aria-live="polite"></div><div id="recovery" role="status"></div>
    <div class="filter-body">
      ${list(menus,([key,name,html])=>`<div class="filter-panel" id="panel-${key}" hidden>${html}</div>`)}
      <aside id="preview-side" aria-label="Full filter preview" hidden></aside>
      <dialog id="preview-screen" aria-label="Full filter preview"></dialog>
    </div>
  </div></div>
  ${bulk?`<div id="other-matches" hidden></div>
    <nav id="page-tools" class="js" aria-label="Result pages">
      <label>Entries per page <select id="page-size">${list([12,24,48,96],n=>`<option${n===24?' selected':''}>${n}</option>`)}</select></label>
      <span id="page-range" aria-live="polite"></span>
      <label id="type-jump" hidden>Jump to type <select></select></label>
      <label id="page-jump">Page <select></select></label>
    </nav>
    <nav id="type-links" aria-label="Jump to type" hidden></nav><div id="rows"></div>
    <nav class="actions js" id="paging" aria-label="More results"><button class="text" id="prev-page">Previous page</button>
      <button class="btn" id="more-page">Show more</button><button class="text" id="next-page">Next page</button></nav>
    <noscript><nav aria-label="All entries">${list(entries,e=>`<p>${link(direct(e),e.name)} · ${h(role(e)||e.kind)}</p>`)}
      ${list(data.websiteOnly||[],w=>`<p>${link(w.url,w.name)} · ${h(w.status)}</p>`)}</nav></noscript>
    <script id="legacy-only" type="application/json">${JSON.stringify(data.websiteOnly||[]).replaceAll('<','\\u003c')}</script>
    <template id="result-bank">${list(entries,e=>resultRow(e,encounters))}</template>`:
    `<div id="rows">${list(entries,e=>resultRow(e,encounters))}</div>`}
  <script id="index" type="application/json">${JSON.stringify(index).replaceAll('<','\\u003c')}</script>
  </section>${reviewEntries(data)}`;
}

function mention(ref) {
  const label=join(ref.name,ref.variant,ref.edition);
  return ref.outside ? label : `<a href="${path(ref.entry,ref.anchor)}">${label}</a>`;
}
const words=s=>s.replace(/([a-z])([A-Z])/g,'$1 $2').replace(/^./,c=>c.toUpperCase());
const describe=obj=>Array.isArray(obj)?obj.map(describe).join('; '):
  obj&&typeof obj==='object'?obj.raw??Object.entries(obj).map(([k,v])=>words(k)+': '+describe(v)).join(' · '):
    typeof obj==='boolean'?(obj?'Yes':'No'):String(obj??'');
const gearText=g=>[g.quantity,g.name].filter(Boolean).join(' ');

function participantHeading(p){
  const options=p.alternatives;
  const editions=uniq(options.map(r=>r.edition));
  if(editions.length===1&&editions[0]&&options.every(r=>r.quantity&&r.variant&&r.entry===p.ref.entry&&!r.outside)){
    const same=uniq(options.map(r=>r.quantity)).length===1;
    return `<div class="series">${join(p.role,editions[0],same?options[0].quantity:null)}</div>
      <h3>${mention(p.ref)}</h3><div class="roster-options" role="group" aria-label="Possible profiles">
      ${list(options,r=>`<a href="${path(r.entry,r.anchor)}"><span>${h(r.variant)}</span>${same?'':`<b>${h(r.quantity)}</b>`}</a>`)}</div>`;
  }
  return `<div class="series">${join(p.count,p.role)}</div><h3>${mention(p.ref)}</h3>
    ${options.length?`<p>Possible profiles: ${options.map(mention).join(' or ')}</p>`:''}`;
}

function sceneFacts(p,s){
  const v=p.instance||{},states=join(v.condition,v.operatingMode,v.controller?'Controller: '+v.controller:null,v.notes);
  return [
    v.hp?'<p><strong>HP:</strong> '+h(v.hp.join(' / '))+'</p>':'',
    states?'<p>'+states+'</p>':'',
    list(v.components||[],c=>'<p>'+join(c.name,c.state,c.hp!=null?'HP: '+c.hp:null)+'</p>'),
    p.currentForm?'<p>Current form: '+mention(p.currentForm)+'</p>':'',
    list(p.loadouts||[],l=>'<p class="loadout"><strong>'+h(l.numbers.length+' actors (nos. '+l.numbers.join(', ')+')')+'</strong> — '+h(l.items?.join(', ')||'No specific equipment listed')+'</p>'),
    list((s.relationships||[]).filter(r=>r.from===p.member),r=>{
      const other=s.participants.find(q=>q.member===r.to);
      const label=({'mother-of':'Mother of','mate-of':'Mate of','direct control':'Controls'})[r.kind]||r.kind;
      return '<p>'+h(label)+' '+link(scene(s,r.to),other.role)+'</p>';
    })
  ].join('');
}

export function encounter(s,scenes){
  const alternate=scenes.find(a=>a.id===s.adaptedFrom || a.adaptedFrom===s.id || a.id===s.related || a.related===s.id);
  const notes=join(s.notes,describe(s.stats));
  return `${heading(s.name,true)}<article class="page scene"><div class="series">Encounter · ${h(s.citations[0].title)}</div><h1>${h(s.name)}</h1>
  ${notes?`<p class="lead">${notes}</p>`:''}
  ${s.index?`<p>${link(path(s.index.ref.entry,s.index.ref.anchor+'/rule/'+s.index.table+(s.index.sectionOnly?'':'/'+s.id)),'Back to the table: '+s.index.label)}</p>`:''}
  ${s.indexes?.length?`<p class="links">Back to the table: ${s.indexes.map(t=>link(path(t.ref.entry,t.ref.anchor+'/rule/'+t.table+'/'+s.id),t.label+' · '+t.ref.edition)).join(' · ')}</p>`:''}
  ${s.program?`<div class="inset"><h2>Orders</h2><p>${h(describe(s.program))}</p></div>`:''}
  ${s.info?`<p>${h(describe(s.info))}</p>`:''}
  ${s.referee||s.reaction?`<details class="inset referee">${summary('Referee only')}<p>${h(describe(s.referee))}</p>
    ${s.reaction?`<p>${s.reaction.when?join(s.reaction.when,s.reaction.effect):h(describe(s.reaction))}</p>`:''}</details>`:''}
  <section class="block"><h2${s.rosterAnchor?` id="${h(s.rosterAnchor)}" tabindex="-1"`:''}>Participants</h2>
  ${list(s.participants,p=>`<section class="participant" id="${p.member}" tabindex="-1">
    <div>${participantHeading(p)}${sceneFacts(p,s)}
    <p>${join(p.notes,describe(p.details),describe(p.stats))}</p>
    ${fieldRules({label:p.role,rules:p.rules})}
    ${p.gear?.length?`<p>Equipment: ${p.gear.map(g=>join(gearText(g),g.notes)).join('; ')}</p>`:''}
    </div>${copy('Copy participant link',p.member)}</section>`)}</section>
    ${alternate?`<p>Related encounter: ${link(scene(alternate),alternate.name)}</p>`:''}
    <section class="block"><h2>Sources</h2>${sources(s.citations)}</section>
    <div class="line actions">${copy('Copy encounter link','overview')}<button class="text js" data-print>Print encounter</button></div></article>`;
}
export function sceneDirectory(scenes){
  return heading('Encounters')+`<section class="page"><div class="series">Field guide · ${plural(scenes.length,'encounter')}</div>
    <h1>Encounters</h1>${list(scenes.toSorted((a,b)=>a.name.localeCompare(b.name)),s=>
    `<div class="line row"><h2>${cta(scene(s),s.name)}</h2><small>${h(s.citations[0].title)}</small></div>`)}</section>`;
}
export function publications({entries,encounters}){
  const all=[];
  // Use physical order where available. Sub-booklet page numbers can restart
  // at one and printed ranges are labels, not numbers to subtract.
  const position=r=>r.pdf??Number(String(r.page??'').match(/\d+/)?.[0]||Infinity);
  for(const e of entries)for(const p of e.profiles)for(const r of p.citations)
    all.push({r,url:path(e.id,p.anchor),label:entryTitle(e,p),edition:p.edition,kind:p.kind});
  for(const s of encounters)for(const r of s.citations)all.push({r,url:scene(s),label:s.name,kind:'Encounter'});
  return heading('Sources')+`<section class="page"><div class="series">Field guide · Publication index</div><h1>Sources</h1>
    ${list(group(all,x=>x.r.source).sort((a,b)=>a[1][0].r.title.localeCompare(b[1][0].r.title)),([id,items])=>
      `<section class="block" id="${id}"><h2>${h(items[0].r.title)}</h2>
        ${list(items.toSorted((a,b)=>position(a.r)-position(b.r)),({url,label,edition,kind,r})=>
        `<div class="line row">${link(url,label)}<small>${join(kind,edition,printed(r.page),r.pdf!=null&&String(r.pdf)!==String(r.page)?'PDF p. '+r.pdf:null,r.section)}</small></div>`)}
      </section>`)}</section>`;
}

function conversations(e,id){
  const threads=e.discussions.filter(t=>id?t.anchor===id:true);
  if(!threads.length) return '';
  return `<details class="threads">${summary((id?'Original discussion':'Original pages and discussions')+' ('+threads.length+')')}
    ${list(threads,t=>`<div class="line row"><div>${link(t.url,t.subject)}<small>${join('TedT.org','Post '+t.post,t.credit)}</small>
    ${t.legacyEquipment?`<details>${summary('Original website wording')}<p>${h(t.legacyEquipment)}</p></details>`:''}</div>
    ${t.thread?cta(t.thread,'Mastodon thread'):''}</div>`)}</details>`;
}
function lineages(e){
  if(!e.lineages?.length)return '';
  const rows=e.lineages.map(row=>row.map(id=>e.profiles.find(p=>p.anchor===id)));
  return `<section class="block" id="lineages"><h2>Models across editions</h2>
    <p>Each row follows a shared purpose. Tools and statistics vary by edition.</p>
    <table><thead><tr>${list(rows[0],p=>`<th scope="col">${h(p.edition)}</th>`)}</tr></thead>
    <tbody>${list(rows,row=>`<tr>${list(row,p=>`<td data-edition="${h(p.edition)}">${link('#'+p.anchor,p.title)}</td>`)}</tr>`)}</tbody></table></section>`;
}
function comparison(e,c){
  const pair=[c.left,c.right].map(id=>e.profiles.find(p=>p.anchor===id));
  const labels=uniq(pair.flatMap(p=>p.gear.map(g=>g.id)));
  const state=g=>!g?'Not listed':g.condition || (g.loadout==='published-option'?'Optional':'Standard');
  return `<section id="compare" class="block"><div class="series">${h(pair[0].edition)} · Equipment</div>
    <h2>${h(c.label)}</h2><table><thead><tr><th scope="col">Tool</th>${list(pair,p=>`<th scope="col">${link('#'+p.anchor,p.title)}</th>`)}</tr></thead>
    <tbody>${list(labels,id=>{
      const cells=pair.map(p=>p.gear.find(g=>g.id===id));
      const different=state(cells[0])!==state(cells[1]);
      return `<tr class="${different?'different':''}"><th scope="row">${h(cells.find(Boolean).name)}</th>${list(cells,(g,i)=>
        `<td>${g?link('#'+pair[i].anchor+'/equipment/'+id,state(g)):state(g)}</td>`)}</tr>`;
    })}</tbody></table></section>`;
}
const definitions={
  dexterity:'Dexterity', 'physical-strength':'Physical strength','mental-strength':'Mental strength', intelligence:'Intelligence',
  constitution:'Constitution',charisma:'Charisma', armor:'Armor class','armor-class':'Armor class',percept:'Perception',
  'hit-points':'Hit points', 'hit-dice':'Hit dice',xp:'Experience points',cpu:'Processor',thac:'To hit armor class'
};
const term=f=>f.explanation||definitions[f.id]||f.label;
function fieldRules(f){
  if(!f.rules?.length)return '';
  const links=list(f.rules,r=>link(path(r.ref.entry,r.ref.anchor+(r.rule?'/rule/'+r.rule:'')),r.name));
  if(f.rules.length===1)return `<div class="field-rules single">${links}</div>`;
  return `<details class="field-rules">${summary('Rules ('+f.rules.length+')')}<nav aria-label="${h(f.label)} rules">${links}</nav></details>`;
}
function statistics(p){
  if(p.descriptionOnly||p.purpose==='generation-procedure'){
    return list(p.fields,f=>`<div class="reference-fact" id="${p.anchor}/stat/${f.id}" tabindex="-1"><p><strong>${h(f.label)}</strong> · ${h(f.value)}</p>${fieldRules(f)}</div>`);
  }
  if(!p.fields.length)return p.attacks.length||p.parts?.length||p.phases.length||p.checked&&(p.description||p.topics?.length)?'':'<p>See the cited source for the full record.</p>';
  const priority=['hit-points','hp','armor','armor-class','ac','speed','movement','hit-dice','initiative','attacks','dexterity','physical-strength'];
  const key=f=>priority.indexOf(f.id)<0?100:priority.indexOf(f.id);
  const quick=p.fields.filter(f=>f.value.length<25).sort((a,b)=>key(a)-key(b)).slice(0,6);
  const href=f=>'#'+p.anchor+'/stat/'+f.id;
  return `${quick.length?`<div class="quick"><h3>Quick reference</h3><div>${list(quick,f=>`<a href="${href(f)}"><span>${h(f.label)}</span> <b>${h(f.value)}</b></a>`)}</div></div>`:''}
  <section class="stats" id="${p.anchor}/statistics" tabindex="-1"><div class="line"><h3>Source statistics</h3><button class="text js" data-pick>Copy statistic link</button></div>
  <details class="key">${summary('Reference key')}<label class="js">Find a statistic <input type="search" data-key placeholder="Name or abbreviation"></label>
  ${list(p.fields,f=>`<div class="line row">${link(href(f),term(f))}<span>${join(f.label,f.value)}</span></div>`)}</details>
  <dl>${list(p.fields,f=>`<div class="line stat" id="${href(f).slice(1)}" tabindex="-1">
    <dt>${term(f)!==f.label?`<details>${summary(f.label)}<small>${h(term(f))}</small></details>`:h(f.label)}</dt>
    <dd>${link(href(f),f.value)}${fieldRules(f)}</dd></div>`)}</dl></section>`;
}

function phase(e,p,c){
  const id=p.anchor+'/phase/'+c.id;
  return `<section class="phase inset" id="${id}" tabindex="-1"><h4>${link('#'+id,c.name)}</h4>
  <div class="series">${join(c.ac?'AC '+c.ac:null,c.hp?'HP '+c.hp:null,c.hd?'HD '+c.hd:null)}</div>
  <p>${join(c.initiative?'Initiative '+c.initiative:null,c.actions?'Actions '+c.actions:null)}</p>
  ${c.saves?.length?`<p>${join(...c.saves)}</p>`:''}
  ${c.damage && c.damage!=='unspecified'?`<p>Damage: ${h(c.damage)}</p>`:''}
  <p>${h(c.effect)}</p>${list(e.art.filter(a=>a.anchor===id),a=>art(a))}
  ${conversations(e,id)}${copy('Copy phase link',id)}</section>`;
}
function component(e,p,c){
  const id=p.anchor+'/component/'+c.id;
  return `<section class="inset" id="${id}" tabindex="-1"><h4>${link('#'+id,c.name)}</h4>
    <p>${join(c.kind,c.count,c.targetable===true?'Targetable':null)}</p>
    <p>${join(c.ac?'AC '+c.ac:null,c.hp?'HP '+c.hp:null,c.hd?'HD '+c.hd:null,...(c.attacks||[]))}</p>
    ${c.notes?`<p>${h(c.notes)}</p>`:''}
    ${conversations(e,id)}${copy('Copy component link',id)}</section>`;
}
function record(e,p,scenes,canSwitch) {
  const used=scenes.flatMap(s=>s.participants.filter(q=>[q.ref,...q.alternatives].some(r=>r.entry===e.id && r.anchor===p.anchor)).map(q=>({s,q})));
  const listed=uniq((p.checked?p.citations.slice(0,1):p.citations).map(x=>x.name).filter(n=>n&&n!==p.title&&n!==e.name));
  const powers=p.abilities.filter(a=>!p.fields.some(f=>['abilities','species-abilities','mutations'].includes(f.id)&&f.value.split(/;\s*/).includes(a)));
  const equipment=p.gear.toSorted((a,b)=>Number(!!a.condition)-Number(!!b.condition));
  const corrections=e.profiles.filter(q=>q.parent===p.anchor);
  return `<article class="profile" id="${p.anchor}" tabindex="-1">
    <div class="line actions"><a href="#overview">${h(e.name)} overview</a><a class="js" href="#print">Print options</a></div>
    <div class="profile-title line"><h2>${h(entryTitle(e,p))}</h2>
      ${canSwitch?'<button class="js btn" type="button" data-switch aria-controls="choose" aria-expanded="false">Change profile</button>':''}</div>
    <p class="provenance">${join(profileType(e,p),p.edition,p.citations[0].title,recordType(p))}</p>
    ${p.descriptionOnly?`<p class="note">${p.referenceOnly||recordType(p)==='Description Only'?'':'<strong>Description Only.</strong> '}${h(p.reason||(p.proseOnly?'The text describes this subject without a separate statistics table.':'This source provides no game statistics for this record.'))}</p>`:
      p.proseOnly?'<p class="note">These details appear in the text, without a separate statistics table.</p>':''}
    ${p.credit?`<p class="credit">${h(p.credit)}</p>`:''}
    ${listed.length?`<p>Listed as: ${join(...listed)}</p>`:''}
    ${p.description?`<p${p.description===e.summary?' class="same-intro"':''}>${h(p.description)}</p>`:''}
    ${p.parent?`<p>Applies to: ${link('#'+p.parent,title(e.profiles.find(b=>b.anchor===p.parent)))}</p>`:''}
    ${list(corrections,c=>`<p>See also: ${link('#'+c.anchor,title(c))}</p>`)}
    ${used.length===1?`<p>Used in: ${link(scene(used[0].s,used[0].q.member),used[0].s.name+' · '+used[0].q.role)}</p>`:used.length?`<details class="used-in">${summary("Used in "+plural(uniq(used.map(x=>x.s.id)).length,"encounter"))}${list(used,({s,q})=>`<div class="line row">${link(scene(s,q.member),s.name+' · '+q.role)}</div>`)}</details>`:''}
    ${p.phases.length?`<section class="block"><h3>Combat phases</h3><div class="phases">${list(p.phases,c=>phase(e,p,c))}</div></section>`:''}
    ${p.topics?.length?`<nav class="shortcuts" aria-label="Rules for ${h(p.title)}">${list(p.topics,t=>link('#'+p.anchor+'/rule/'+t.id,t.heading))}</nav>`:''}
    ${list(p.formerLinks||[],f=>`<p class="former-fragment note" id="${p.anchor}/${f.from}" data-now="${p.anchor}/${f.to}">This reference has moved. ${link("#"+p.anchor+"/"+f.to,"Go to "+f.label)}</p>`)}
    ${statistics(p)}
    ${procedure(p,mention)}
    ${p.parts?.length?`<section class="block"><h3>Components</h3>${list(p.parts,c=>component(e,p,c))}</section>`:''}
    ${p.attacks.length?`<section class="block" id="${p.anchor}/attacks" tabindex="-1"><h3>${p.actionKey?'Actions and attacks':'Attacks'}</h3>${p.actionKey?`<p>${h(p.actionKey)}</p>`:''}${list(p.attacks,a=>
      `<div class="line row"><strong>${h(a.name)}</strong><span>${join(a.mode==='other'?null:a.mode,a.hit,a.damage,a.range)}</span></div>`)}</section>`:''}
    ${powers.length?`<section class="block"><h3>Abilities</h3><p>${join(...powers)}</p></section>`:''}
    ${equipment.length?`<section class="block" id="${p.anchor}/equipment" tabindex="-1"><h3>Equipment</h3>
    ${list(equipment,g=>`<div class="line row" id="${p.anchor}/equipment/${g.id}" tabindex="-1">
    ${link('#'+p.anchor+'/equipment/'+g.id,gearText(g))}
    <span>${join(g.loadout==='published-default'?'Standard':g.loadout==='published-option'?'Optional':g.loadout==='encounter-specific'?'Encounter only':null,g.condition,g.notes!==g.condition?g.notes:null)}</span></div>`)}
    ${list(e.comparisons.filter(c=>[c.left,c.right].includes(p.anchor)),c=>cta('#compare','Compare '+c.label))}</section>`:''}
    ${list(p.topics||[],t=>`<section class="block topic" id="${p.anchor}/rule/${t.id}" tabindex="-1">
      <h3>${h(t.heading)}</h3><p>${h(t.text)}</p>${sources([p.citations[t.ref]])}</section>`)}
    ${p.related?.length?`<section class="block"><h3>See also</h3>${list(p.related,r=>`<p>${h(r.notes)} · ${mention(r.ref)}</p>`)}</section>`:''}
    <section class="block refs"><h3>Sources</h3>${sources(p.citations)}${conversations(e,p.anchor)}</section>
    <div class="actions line">${copy(p.selectable?'Copy profile link':'Copy record link',p.anchor)}${canSwitch?link('#choose','All profiles'):''}</div></article>`;
}

function chooser(e,options){
  const byEdition=editionsOf(options);
  const facets=[
    ['edition','Edition or ruleset',p=>[p.edition]],
    ['source','Source',p=>uniq(p.citations.map(c=>c.title))],
    ['type','Type',p=>[p.typeOverride||p.subtype||e.kind]],
    ['use','Use',p=>roles(e,p).length?roles(e,p):[p.kind]]
  ].map(([key,label,get])=>({key,label,get,values:uniq(options.flatMap(get)).filter(Boolean).sort(key==='edition'?editionOrder:undefined)}))
    .filter(f=>f.values.length>1);
  const open=options.length<=5||byEdition.length===1;
  return `<section id="choose" tabindex="-1" aria-labelledby="choose-title">
    <div class="line"><h2 id="choose-title">Choose a profile</h2><span class="count" role="status">${units(options)}</span></div>
    <div class="family-tools js">
      ${list(facets,f=>`<button type="button" class="btn" aria-expanded="false" aria-controls="family-${f.key}">${f.label}<i aria-hidden="true">▾</i></button>`)}
      <button class="text" type="button" data-clear-family hidden>Clear filters</button>
    </div>
    ${list(facets,f=>`<fieldset id="family-${f.key}" hidden><legend class="visually-hidden">${f.label}</legend>
      ${list(f.values,(value,i)=>`<label><input type="checkbox" name="${f.key}" value="${i}">${h(value)}</label>`)}</fieldset>`)}
    <div class="family-selections"></div><div id="excluded" class="note" hidden></div>
    <p class="no-profiles" hidden>No profiles match these filters.</p>
    ${list(byEdition,([name,ps])=>`<details class="family-edition"${open?' open':''}>
      <summary><i aria-hidden="true">▾</i><span>${h(name)}</span><small class="count">${units(ps)}</small></summary>
      ${list(ps,p=>`<div class="profile-link" data-target="${h(p.anchor)}"
        ${list(facets,f=>` data-${f.key}="${f.get(p).map(value=>f.values.indexOf(value)).join(' ')}"`)}>
        <a href="#${h(p.anchor)}"><strong>${h(p.title)}</strong><small>${join(profileType(e,p),p.citations[0].title)}</small></a></div>`)}
    </details>`)}
  </section>`;
}

export function entry(e,encounters){
  const scenes=relatedScenes(e,encounters);
  const options=chosen(e);
  const general=e.art.find(a=>!a.anchor);
  const multiple=options.length>1;
  const single=options.length===1?options[0]:e.profiles.length===1?e.profiles[0]:null;
  const extra=e.profiles.filter(p=>!p.selectable&&p!==single);
  const sourcesCount=uniq(e.profiles.flatMap(p=>p.citations.map(c=>c.source))).length;
  return `${heading(e.name,false,e.kind)}
  <div id="guide"${single?` data-inline="${h(single.anchor)}"`:''}><section id="overview" class="spread ${general?'':'no-plate'}">
  ${general?art(general):''}
  <div class="intro"><div class="series">${join(...uniq([e.kind,...e.profiles.map(p=>primary(e,p))]),role(e)||null,plural(sourcesCount,'source'))}</div>
    <h1>${h(e.name)}</h1>${e.summary?`<p class="lead">${h(e.summary)}</p>`:''}
  </div>
  <div class="family-body">
    ${e.note?`<p class="note">${h(e.note)}</p>`:''}
    ${e.habitats?`<p>Habitat: ${join(...e.habitats)}</p>`:''}
    <div class="line actions">${copy('Copy overview link','overview')}<a class="js" href="#print">Print options</a></div>
    ${e.aliases.length||e.editorialNote||e.indexMentions?.length?`<div class="family-notes">
      ${e.indexMentions?.length?`<details>${summary('Index references ('+e.indexMentions.length+')')}${sources(e.indexMentions)}</details>`:''}
      ${e.aliases.length?`<details>${summary('Other names ('+e.aliases.length+')')}<p>${join(...e.aliases)}</p></details>`:''}
      ${e.editorialNote?`<details class="editorial">${summary('Editorial note')}<p>${h(e.editorialNote)}</p></details>`:''}
    </div>`:''}
    ${multiple?`<div id="chooser-home">${chooser(e,options)}</div>`:''}
    <nav class="shortcuts" aria-label="In this entry">
      ${list(e.comparisons,c=>link('#compare','Compare '+c.label))}
      ${e.lineages?link('#lineages','Models across editions'):''}
      ${scenes.length?link('#encounters',plural(scenes.length,'encounter')):''}${extra.length?link('#support',!options.length?'Source records':'Related records'):''}</nav>
    ${e.art.some(a=>a.anchor)?`<div class="gallery">${list(e.art.filter(a=>a.anchor),a=>`<a href="#${a.anchor}">${art(a,true)}<span>${h(a.caption)}</span></a>`)}</div>`:''}
  </div></section>
  <p id="missing" class="inset" hidden>That exact destination isn’t in this ${e.indexAll?'catalog':'sample'}. ${multiple?link('#choose','Check the available profiles'):link('#overview','See the overview')}.</p>
  <div id="selected">${single?record(e,single,scenes,false):''}</div>
  ${list(e.comparisons,c=>comparison(e,c))}
  ${lineages(e)}
  ${scenes.length?`<section class="block" id="encounters"><h2>Encounters (${scenes.length})</h2>
    ${list(scenes,s=>`<details>${summary(s.name)}<p>${join(s.notes,s.citations[0].title)}</p>
      <ul>${list(s.participants,p=>`<li>${join(p.count,p.role)} · ${mention(p.ref)}</li>`)}</ul>
      ${cta(scene(s),'Open '+s.name)}</details>`)}</section>`:''}
  ${extra.length?`<section class="block" id="support"><h2>${!options.length?'Source records':'Related records'}</h2>
    ${list(group(extra,recordType),([key,ps])=>`<details${options.length?'':' open'}>${summary(key+' ('+ps.length+')')}${profiles(e,ps)}</details>`)}</section>`:''}
  ${e.related.length?`<section class="block"><h2>Related entries</h2>${list(e.related,r=>
    `<p${r.former?` id="${h(r.former)}" data-former-profile`:""}>${mention(r.ref)} · ${h(r.notes||r.type.replaceAll('-',' '))}</p>`)}</section>`:''}
  ${conversations(e)}
  <details class="js block" id="print">${summary('Print options')}
    <label><input type="checkbox" name="overview" checked> Include overview</label>
    <label><input type="checkbox" name="quick"> Quick reference only</label>
    ${list(e.profiles,p=>`<label><input type="checkbox" name="profile" value="${p.anchor}"> ${h(title(p))} · ${h(p.citations[0].title)}</label>`)}
    <button class="btn btn--primary" data-print>Print selection</button></details>
  <div id="records">${list(e.profiles.filter(p=>p!==single),p=>record(e,p,scenes,multiple))}</div></div>`;
}
