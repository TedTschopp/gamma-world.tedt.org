'use strict';
const $=(selector,parent=document)=>parent.querySelector(selector);
const $$=(selector,parent=document)=>Array.from(parent.querySelectorAll(selector));
const byId=id=>document.getElementById(id);
const notice=byId('notice');
const moves=$$('main a[data-moved]');
const moved=moves.find(a=>location.hash===a.hash||location.hash.startsWith(a.hash+'/'))||moves[0];
if(moved){
  const replacement=new URL(moved.href);
  replacement.search=location.search;
  if(location.hash.startsWith(replacement.hash+'/'))replacement.hash=location.hash;
  location.replace(replacement);
}
let noticeTimer;
function message(label,manual){
  clearTimeout(noticeTimer);
  notice.textContent=label;
  notice.hidden=false;
  if(!manual){
    noticeTimer=setTimeout(()=>notice.hidden=true,3200);
    return;
  }
  const input=document.createElement('input');
  input.value=manual;
  input.readOnly=true;
  input.setAttribute('aria-label','Link to copy');
  const close=document.createElement('button');
  close.textContent='Dismiss';
  close.onclick=()=>notice.hidden=true;
  notice.append(input,close);
  input.select();
}
async function copy(id,label,url=new URL(location.href)){
  if(id){
    url.search='';
    url.hash=id==='overview'?'':id;
  }
  try{
    await navigator.clipboard.writeText(url.href);
    message(label+' copied');
  }catch{
    message('Select and copy this link:',url.href);
  }
}
for(const b of $$('[data-copy]')) b.onclick=()=>copy(b.dataset.copy,b.textContent.replace('Copy ',''));
function setArt(dots){
  for(const button of $$('[data-art]')){
    const plate=$('.inkart',button.closest('figure'));
    button.textContent=dots?'Show original':'Show dot matrix';
    button.setAttribute('aria-pressed',String(dots));
    button.onclick=()=>setArt(!dots);
    plate.onclick=button.onclick;
  }
  for(const a of $$('.inkart'))a.classList.toggle('printscreen',dots);
  try{localStorage.setItem('gw-art',dots?'dots':'original')}catch{}
}
let preference=false;
try{preference=localStorage.getItem('gw-art')==='dots'}catch{}
setArt(preference);
const print=$('#print');
// Move the same chooser between the introduction and the current profile.
// Its selections never change the directory filters or a shared profile URL.
function familyChooser(panel){
  const home=$('#chooser-home'),filters=$$('input',panel);
  const buttons=$$('.family-tools [aria-controls]',panel);
  const groups=$$('.family-edition',panel),rows=$$('.profile-link',panel);
  const excluded=$('#excluded',panel),clear=$('[data-clear-family]',panel);
  const labels=box=>box.parentElement.textContent.trim();
  const values=(row,key)=>row.dataset[key].split(' ');
  const title=row=>$('strong',row).textContent+' ('+$('summary span',row.closest('details')).textContent+')';
  const count=n=>n+' profile'+(n===1?'':'s');
  let current=null,trigger=null,expanded=new Set();
  function menu(open){
    for(const b of buttons){
      const show=b===open;
      b.setAttribute('aria-expanded',String(show));
      byId(b.getAttribute('aria-controls')).hidden=!show;
    }
  }
  for(const b of buttons)b.onclick=()=>menu(b.getAttribute('aria-expanded')==='true'?null:b);
  const accepts=(row,boxes)=>Object.entries(Object.groupBy(boxes,b=>b.name))
    .every(([name,items])=>items.some(b=>values(row,name).includes(b.value)));
  function showAdjustment(checked,matches){
    excluded.hidden=true;
    excluded.replaceChildren();
    if(!current||matches.includes(current))return;
    const add=[];
    for(const name of new Set(checked.map(b=>b.name))){
      const valid=filters.filter(b=>b.name===name&&values(current,name).includes(b.value));
      if(!valid.some(b=>b.checked))add.push(valid[0]);
    }
    const proposed=rows.filter(r=>accepts(r,[...checked,...add]));
    const extra=proposed.filter(r=>!matches.includes(r));
    const reason=checked.filter(b=>add.some(a=>a.name===b.name)).map(labels);
    const button=document.createElement('button');
    button.type='button';
    button.className='btn';
    button.textContent='Include '+add.map(labels).join(' and ');
    button.onclick=()=>{
      for(const b of add)b.checked=true;
      update();
      $('a',current).focus();
    };
    excluded.append('Current: '+title(current)+' — outside your selection: '+reason.join(' · ')+'. ',
      count(matches.length)+' → '+count(proposed.length)+'. Adds '+extra.map(title).join(', ')+'.',button);
    excluded.hidden=false;
  }
  function update(){
    const checked=filters.filter(box=>box.checked);
    const matches=rows.filter(row=>accepts(row,checked));
    $('.line .count',panel).textContent=(checked.length?matches.length+' of ':'')+count(rows.length);
    $('.no-profiles',panel).hidden=matches.length>0;
    clear.hidden=!checked.length;
    const choices=$('.family-selections',panel);
    choices.replaceChildren();
    for(const box of checked){
      const remove=document.createElement('button');
      remove.type='button';
      remove.className='text';
      remove.textContent=labels(box)+' ×';
      remove.setAttribute('aria-label','Remove '+labels(box));
      remove.onclick=()=>{box.checked=false;update();panel.focus({preventScroll:true})};
      choices.append(remove);
    }
    for(const row of rows){
      row.hidden=!matches.includes(row);
      row.classList.toggle('marked',row===current);
      if(row===current)$('a',row).setAttribute('aria-current','true');
      else $('a',row).removeAttribute('aria-current');
    }
    const editions=new Set(matches.map(row=>row.closest('details')));
    for(const group of groups){
      const size=matches.filter(row=>group.contains(row)).length;
      group.hidden=!size;
      $('.count',group).textContent=count(size);
      group.open=size>0&&(matches.length<=5||editions.size===1||group.contains(current)||expanded.has(group));
    }
    showAdjustment(checked,matches);
  }
  for(const group of groups)group.ontoggle=()=>{
    if(group.open)expanded.add(group);
    else expanded.delete(group);
  };
  for(const box of filters)box.onchange=()=>{expanded.clear();update()};
  clear.onclick=()=>{
    for(const b of filters)b.checked=false;
    expanded.clear();
    update();
    menu(null);
    panel.focus({preventScroll:true});
  };
  function reset(){
    menu(null);
    if(trigger)trigger.setAttribute('aria-expanded','false');
    trigger=null;
    current=null;
    home.append(panel);
    update();
  }
  for(const b of $$('[data-switch]'))b.onclick=()=>{
    if(trigger===b){reset();b.focus();return}
    trigger=b;
    const article=b.closest('.profile');
    current=rows.find(r=>r.dataset.target===article.id);
    b.setAttribute('aria-expanded','true');
    $('.provenance',article).after(panel);
    update();
    panel.focus({preventScroll:true});
    panel.scrollIntoView({block:'nearest'});
  };
  panel.onkeydown=event=>{
    if(event.key!=='Escape')return;
    const filter=buttons.find(b=>b.getAttribute('aria-expanded')==='true');
    if(filter){menu(null);filter.focus()}
    else if(trigger)trigger.click();
  };
  panel.onclick=event=>{
    if(event.target.closest('a[aria-current]')&&trigger){
      event.preventDefault();
      trigger.click();
    }
  };
  return reset;
}
const guide=$('#guide');
if(guide){
  const selected=$('#selected'),records=$('#records'),inline=byId(guide.dataset.inline);
  const choices=$$('input[name=profile]',print);
  const sections=choices.map(choice=>byId(choice.value));
  const resetChooser=$('#choose')?familyChooser($('#choose')):null;
  let active=null;
  function route(){
    let id=location.hash.slice(1);
    try{id=decodeURIComponent(id)}catch{}
    const now=byId(id)?.dataset.now;
    if(now&&byId(now)){
      id=now;
      const next=new URL(location.href);
      next.hash=now;
      history.replaceState(history.state,'',next);
    }
    const prior=byId(id.split('/')[0]);
    if(prior?.hasAttribute('data-former-profile')){
      const next=new URL($('a',prior).href);
      next.search=location.search;
      next.hash=location.hash;
      location.replace(next);
      return;
    }
    if(id!=='print')resetChooser?.();
    const el=byId(id);
    const profile=el?.closest('article.profile')||sections.find(s=>s.id===id.split('/')[0])||null;
    const options=id==='print';
    if(!options||(!active&&inline)){
      active=profile||inline;
      guide.classList.toggle('open-profile',!!profile);
      for(const a of sections){
        a.hidden=a!==active;
        (a===active?selected:records).append(a);
      }
      for(const b of choices)b.checked=b.value===active?.id;
      $('input[name=overview]',print).checked=!active;
      for(const a of $$('.profile-link'))a.classList.toggle('marked',a.dataset.target===active?.id);
    }
    if(options)print.open=true;
    $('#missing').hidden=!id||!!el;
    if(id&&!el){
      requestAnimationFrame(()=>$('#missing').scrollIntoView({block:'start'}));
    }else if(el){
      let ancestor=el.parentElement;
      while(ancestor){
        if(ancestor.tagName==='DETAILS')ancestor.open=true;
        ancestor=ancestor.parentElement;
      }
      requestAnimationFrame(()=>{
        el.scrollIntoView({block:'start'});
        if(el.tabIndex===-1)el.focus({preventScroll:true});
      });
    }
  }
  addEventListener('hashchange',route);
  route();

  for(const b of $$('[data-pick]')){
    const stats=b.closest('.stats');
    b.onclick=()=>{
      const on=stats.classList.toggle('picking');
      b.textContent=on?'Choose a value · Cancel':'Copy statistic link';
    };
    for(const a of $$('.stat dd > a',stats))a.addEventListener('click',event=>{
      if(!stats.classList.contains('picking'))return;
      event.preventDefault();
      b.click();
      copy(a.closest('.stat').id,a.closest('.stat').querySelector('dt').innerText.split('\n')[0]+' link');
    });
  }
  for(const input of $$('[data-key]')){
    const rows=$$('.row',input.closest('.key'));
    input.oninput=()=>rows.forEach(row=>row.hidden=!row.textContent.toLowerCase().includes(input.value.toLowerCase()));
    for(const row of rows)$('a',row).addEventListener('click',event=>{
      const dest=byId(event.currentTarget.hash.slice(1));
      $('[data-return-key]')?.remove();
      const back=document.createElement('button');
      back.className='text js';
      back.dataset.returnKey='';
      back.textContent='Back to reference key';
      back.onclick=()=>{
        const key=input.closest('.key');
        key.open=true;
        history.replaceState(null,'','#'+dest.closest('.profile').id);
        key.scrollIntoView();
        input.focus({preventScroll:true});
        back.remove();
      };
      dest.querySelector('dt').append(back);
    });
  }
  let saved=[],openedForPrint=[];
  addEventListener('beforeprint',()=>{
    saved=sections.filter(s=>!s.hidden);
    openedForPrint=$$('.generator details:not([open])');
    for(const d of openedForPrint)d.open=true;
    for(const [i,section] of sections.entries()){
      section.hidden=!choices[i].checked;
      (section.hidden?records:selected).append(section);
    }
    $('#overview').classList.toggle('omit',!$('input[name=overview]',print).checked && choices.some(o=>o.checked));
    document.body.classList.toggle('compact',$('input[name=quick]',print).checked);
  });
  addEventListener('afterprint',()=>{
    for(const s of sections){
      s.hidden=!saved.includes(s);
      (s.hidden?records:selected).append(s);
    }
    $('#overview').classList.remove('omit');
    for(const d of openedForPrint)d.open=false;
    openedForPrint=[];
    document.body.classList.remove('compact');
  });
}
for(const b of $$('[data-print]'))b.onclick=()=>{
  if(print&&!$$('input:checked:not([name=quick])',print).length)return message('Select an overview or a profile.');
  window.print();
};

if($('#index')){
  const items=JSON.parse($('#index').textContent);
  const bank=$('#result-bank')?.content;
  const bulk=!!bank;
  const legacy=bulk?JSON.parse($('#legacy-only').textContent):[];
  const byEntry=new Map(items.map(i=>[i.id,i]));
  const pageSize=$('#page-size'),jump=$('#page-jump select'),kindJump=$('#type-jump select');
  let from=1,through=1,opened=new Set(),size=24;
  const profileCount=row=>row.profiles.reduce((n,p)=>n+Number(!p.reference),0);
  const groupKey=i=>i.score+':'+i.kind;
  const inputs=$$('#filters input[name]'),find=$('#lookup'),refine=$('#refine'),sort=$('#sort'),rows=$('#rows');
  const allStats=inputs.find(i=>i.name==='statistics'&&!i.value);
  const selected=box=>box.checked&&box.value!=='';
  const labelOf=box=>$('.choice-name',box.parentElement).textContent;
  const hint=find.placeholder;
  new ResizeObserver(([entry])=>{
    const {width}=entry.contentRect;
    find.placeholder=width<147?'Ecobot…':width<300?'Ecobot, Yexil…':hint;
  }).observe(find);
  const plain=s=>s.normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
  const websiteHit=q=>legacy.find(w=>[w.name,...w.aliases].some(n=>plain(n)===q));
  let view='list',undo=null,delay,shown=[],letter='',editing=false,applied=null;
  const names=new Map();
  const referenceNames=new Set();
  function terms(values){
    const keys=[];
    for(const value of values.filter(Boolean)){
      const key=plain(value);
      if(!key)continue;
      if(!names.has(key))names.set(key,value);
      keys.push(key);
    }
    return keys;
  }
  for(const item of items){
    item.total=profileCount(item);
    item.terms=terms([item.name,...item.aliases]);
    for(const p of item.profiles){
      p.terms=terms([p.name,...p.aliases]);
      // A glossary hit explains a result without becoming an identity, a
      // suggested character name or an exact-match redirect.
      if(p.lookupTerms){
        p.gloss=p.lookupTerms.map(plain);
        for(const t of p.lookupTerms)for(const part of t.split(' · '))referenceNames.add(plain(part));
      }
      p.book=plain(p.label);
      if(!plain(p.name).includes(plain(item.name)))p.terms.push(...terms([item.name+' '+p.name,p.name+' '+item.name]));
    }
  }
  const rank=(keys,q)=>Math.min(...keys.map(t=>
    t===q?0:(' '+t).includes(' '+q)?1:t.includes(q)?2:q.split(' ').every(w=>t.includes(w))?3:99));
  // Score names before applying filters. A filtered-out Park must never resolve to Farm.
  function searchNames(q){
    if(websiteHit(q))return [];
    if(!q)return items;
    const results=[];
    for(const item of items){
      const base=rank(item.terms,q);
      let profiles=item.profiles.map(p=>({...p,rank:Math.min(rank(p.terms,q),p.gloss&&rank(p.gloss,q)<99?4:99,p.book.includes(q)?5:99)}))
        .filter(p=>base<99||p.rank<99);
      if(q&&plain(item.name)!==q&&profiles.some(p=>p.rank===0)){
        profiles=profiles.filter(p=>p.rank===0);
      }
      if(profiles.length)results.push({...item,base,profiles});
    }
    return results;
  }
  let candidates=[];
  // A family can have ordinary and altered profiles. The family name is shared;
  // its default type must not leak into a different form or edition.
  const profileTypes=(item,p)=>[p.typeOverride||item.kind,p.subtype].filter(Boolean);
  const focusedForm=item=>item.familySummary!=null&&item.profiles.length===1?item.profiles[0]:null;
  const displayName=(item,p)=>p?.typeOverride&&/^mutant(s)? /i.test(item.name)?p.name:item.name;
  function matches(choices,ordered=true){
    const allows=(key,val)=>!choices[key]?.length||choices[key].includes(val);
    const results=[];
    for(const item of candidates){
      if(!allows('letter',item.initial)||!allows('statistics',item.statistics))continue;
      const profiles=item.profiles.filter(p=>(!choices.type?.length||profileTypes(item,p).some(t=>allows('type',t)))&&allows('edition',p.edition)&&p.sources.some(s=>allows('source',s))
        &&(!choices.use?.length||p.uses.some(u=>allows('use',u))));
      if(!profiles.length)continue;
      const kind=allows('type',item.kind)&&profiles.some(p=>!p.typeOverride)
        ?item.kind:profileTypes(item,profiles[0]).find(t=>allows('type',t));
      results.push({...item,kind,profiles,score:item.base==null?0:Math.min(item.base,...profiles.map(p=>p.rank))});
    }
    if(!ordered)return results;
    return results.sort((a,b)=>a.score-b.score||(sort.value==='most'?profileCount(b)-profileCount(a):
      sort.value==='reverse'?b.name.localeCompare(a.name):sort.value==='type'?a.kind.localeCompare(b.kind):0)
      ||a.name.localeCompare(b.name)||a.id.localeCompare(b.id));
  }

  function choices(toggle){
    const state=letter?{letter:[letter]}:{};
    for(const input of inputs){
      const on=input.type==='radio'&&toggle?.type==='radio'?input===toggle:input.checked!==(input===toggle);
      if(on&&input.value)(state[input.name]??=[]).push(input.value);
    }
    return state;
  }
  function totals(results){
    const n=results.reduce((acc,x)=>acc+profileCount(x),0);
    return results.length+(results.length===1?' entry':' entries')+' · '+n+(n===1?' profile':' profiles');
  }
  const menus=$$('[data-filter]'),chips=$('#active-filters');
  const sources=new Map(inputs.filter(i=>i.name==='source').map(i=>[i.value,labelOf(i)]));
  const pool=items.flatMap(item=>item.profiles);
  function incompatible({source,edition}){
    return source?.length&&edition?.length&&!pool.some(p=>edition.includes(p.edition)&&p.sources.some(s=>source.includes(s)));
  }
  function conflict(state){
    if(incompatible(state)){
      const book=state.source.length===1?sources.get(state.source[0]):'The selected sources';
      return book+(state.source.length===1?' has':' have')+' no '+state.edition.join(' or ')+(bulk?' records in this catalog.':' profiles in this sample.');
    }
    if(state.statistics?.includes('description')&&items.every(i=>i.statistics==='with'))
      return 'Every entry in this sample has game statistics.';
    if(!candidates.length)return 'No names match this search.';
    return bulk?'No records match this combination.':'No profiles match this combination.';
  }
  // Back can restore same-name checkboxes by their old DOM order. The source
  // list moves checked books first, so reapply their stable URL values instead.
  addEventListener('pageshow',event=>{
    if(event.persisted||performance.getEntriesByType('navigation')[0]?.type==='back_forward'){
      requestAnimationFrame(()=>restoreChoices(new URL(location.href).searchParams));
    }
  });
  const impact=createFilterPreview({items,inputs,plain,labelOf,totals,resultURL,decide,projected:box=>matches(choices(box)),
    openMenu:id=>openMenu(menus.find(b=>b.getAttribute('aria-controls')===id))});
  function project(filters,panel=$('.filter-panel:not([hidden])')){
    impact.reset(shown);
    if(bulk&&!panel)return;
    for(const box of inputs){
      if(bulk&&!panel.contains(box))continue;
      const label=box.parentElement,forecast=$('small',label),why=$('.why',label);
      why.textContent='';
      if(box.type==='radio'&&box.checked){
        forecast.textContent='Current selection';
        continue;
      }
      const state=choices(box),next=matches(state,!bulk);
      const action=box.type==='radio'?'After choosing':box.checked?'After removing':'After adding';
      forecast.textContent=action+': '+totals(next);
      if(!next.length){
        const bookMismatch=incompatible(state);
        why.textContent=bookMismatch&&box.name==='edition'&&!box.checked?'Not in the selected source'+(state.source.length>1?'s.':'.'):
          bookMismatch&&box.name==='source'&&!box.checked?'No profiles for the selected edition'+(state.edition.length>1?'s.':'.'):
          conflict(state);
        continue;
      }
      if(impact.summarize(box,next))continue;
      const outside=!box.checked&&incompatible({...filters,[box.name]:[box.value]});
      const reason=outside&&box.name==='source'?'outside the selected '+(filters.edition.length===1?'edition.':'editions.'):
        outside&&box.name==='edition'?'not in the selected '+(filters.source.length===1?'source.':'sources.'):
        box.checked?'other filters keep the same profiles.':
        box.type==='checkbox'&&filters[box.name]?'no additional profiles match.':'all matches already qualify.';
      why.textContent='No change: '+reason;
    }
  }
  function removeGroups(keys){
    if(keys.includes('letter'))letter='';
    for(const box of inputs)if(keys.includes(box.name))box.checked=box===allStats;
    changed();
    $('#results h2').focus();
  }
  function activeLabels(){
    chips.replaceChildren();
    function add(name,remove){
      const chip=button(name,()=>{
        const position=Array.from(chips.children).indexOf(chip);
        remove();
        changed();
        (chips.children[position]||chips.lastElementChild||menus[0]).focus({preventScroll:true});
      });
      chip.className='selection';
      chip.setAttribute('aria-label','Remove '+name);
      chips.append(chip);
      return chip;
    }
    if(letter)add('Letter '+letter,()=>{letter=''}).id='clear-letter';
    for(const box of inputs.filter(selected)){
      add(labelOf(box),()=>{
        if(box.type==='radio')allStats.checked=true;
        else box.checked=false;
      });
    }
    chips.hidden=!chips.childElementCount;
  }
  // Include adjacent transpositions, but never automatically edit the query.
  function distance(a,b){
    let previous, row=Array.from({length:b.length+1},(_,i)=>i);
    for(let i=1;i<=a.length;i++){
      const next=[i];
      for(let j=1;j<=b.length;j++){
        next[j]=Math.min(row[j]+1,next[j-1]+1,row[j-1]+Number(a[i-1]!==b[j-1]));
        if(i>1&&j>1&&a[i-1]===b[j-2]&&a[i-2]===b[j-1])next[j]=Math.min(next[j],previous[j-2]+1);
      }
      previous=row;
      row=next;
    }
    return row[b.length];
  }
  function suggestions(q){
    if(q.length<3||q.length>80||names.has(q)||referenceNames.has(q))return [];
    const limit=q.length<6?1:2;
    const options=[];
    for(const [key,label] of names){
      if(Math.abs(key.length-q.length)>limit)continue;
      const diff=distance(q,key);
      if(diff<=limit)options.push({diff,label});
    }
    return options.sort((a,b)=>a.diff-b.diff||a.label.localeCompare(b.label)).slice(0,3);
  }
  function button(label,action){
    const b=document.createElement('button');
    b.type='button';
    b.className='text';
    b.textContent=label;
    b.onclick=action;
    return b;
  }
  function offerCorrections(parent,options,input){
    if(!options.length)return;
    const line=document.createElement('div');
    line.className='suggestions';
    line.append('Did you mean?');
    for(const {label} of options)line.append(button(label,()=>{
      find.value=refine.value=label;
      changed(input===refine);
      input.focus({preventScroll:true});
    }));
    parent.append(line);
  }
  const live=document.createElement('div');
  live.id='live';
  live.setAttribute('aria-live','polite');
  find.form.append(live);
  function preview(q){
    live.replaceChildren();
    $('#corrections').replaceChildren();
    if(!q)return;
    const website=websiteHit(q);
    if(website){
      live.append(legacyLink(website),' · '+website.status);
      return;
    }
    const link=document.createElement('a');
    link.href='#results';
    link.textContent=totals(shown);
    live.append(link);
    for(const item of shown.slice(0,3)){
      const p=focusedForm(item)||(item.profiles.length===1&&plain(item.name)!==q?item.profiles[0]:null);
      const a=document.createElement('a');
      const name=displayName(item,p);
      a.textContent=name+(p&&p.name!==name?' · '+p.name:'');
      if(item.score===4&&p?.lookupTerms){
        const label=p.lookupTerms.find((s,i)=>rank([p.gloss[i]],q)<99);
        if(label)a.textContent=label+' — '+item.name;
      }
      a.href='/bestiary/'+item.id+'/'+(p?'#'+p.id:'');
      live.append('  /  ',a);
    }
    const options=suggestions(q);
    offerCorrections(live,options,find);
    offerCorrections($('#corrections'),options,refine);
  }
  function legacyLink(w){
    const a=document.createElement('a');
    a.href=w.url;
    a.textContent=w.name+' · TedT.org #'+w.post;
    return a;
  }
  function alternatives(q){
    if(!bulk)return false;
    const area=$('#other-matches');
    area.replaceChildren();area.hidden=true;
    const exact=shown.filter(i=>i.score===0&&i.alternatives&&plain(i.name)===q);
    const legacyMatch=websiteHit(q);
    const sources=legacyMatch?[legacyMatch]:q.length>=3?legacy.filter(w=>[w.name,...w.aliases].some(n=>plain(n).includes(q))):[];
    const similar=new Set(exact.flatMap(i=>i.alternatives).filter(id=>!exact.some(i=>i.id===id)));
    if(!sources.length&&!similar.size)return false;
    area.hidden=false;
    const title=document.createElement('h3');
    title.textContent=legacyMatch?'Original website':similar.size?'Similar names':'Also on TedT.org';
    area.append(title);
    for(const id of similar){
      const other=byEntry.get(id);
      const link=document.createElement('a');
      link.href=other.url;link.textContent=other.name;
      const line=document.createElement('p');
      line.append(link,' · '+other.profiles[0].label+' · '+other.detail);
      area.append(line);
    }
    for(const w of sources){
      const line=document.createElement('p');
      line.append(legacyLink(w),' · '+w.status);
      area.append(line);
    }
    return !!legacyMatch;
  }
  function recoveryButton(keys,filters){
    const state={...filters},labels=[];
    for(const key of keys){
      delete state[key];
      labels.push(key==='letter'?'Letter '+letter:inputs.filter(i=>i.name===key&&selected(i)).map(labelOf).join(' + '));
    }
    const after=matches(state);
    if(!after.length)return null;
    const b=button('',()=>removeGroups(keys));
    const title=document.createElement('span');
    title.textContent='Remove '+labels.join(' + ');
    const suffix=document.createElement('small');
    suffix.textContent=totals(after);
    b.append(title,suffix);
    return b;
  }
  function recover(filters,help){
    if(!candidates.length){
      help.textContent=bulk?'No matching catalog entries. Try a shorter name.':'No matching names in this sample. Try a shorter name.';
      return;
    }
    help.append(conflict(filters));
    // An OR filter can only widen by clearing the group. Offer the smallest repairs first.
    const keys=Object.keys(filters);
    for(let size=1;size<=keys.length;size++){
      for(let subset=1;subset<2**keys.length;subset++){
        const remove=keys.filter((_,i)=>subset&(1<<i));
        if(remove.length!==size)continue;
        const b=recoveryButton(remove,filters);
        if(b)help.append(b);
      }
      if(help.childElementCount)break;
    }
  }
  function explainHidden(q,filters,help){
    if(!names.has(q)||shown.some(i=>i.score===0))return false;
    // Each group is an OR, so remove only the groups that exclude this exact profile.
    let blocked;
    for(const item of candidates)for(const p of item.profiles){
      if(item.base!==0&&p.rank!==0)continue;
      const values={letter:[item.initial],type:profileTypes(item,p),edition:[p.edition],source:p.sources,use:p.uses,statistics:[item.statistics]};
      const keys=Object.keys(filters).filter(k=>!values[k].some(v=>filters[k].includes(v)));
      if(!blocked||keys.length<blocked.length)blocked=keys;
    }
    if(!blocked?.length)return false;
    const labels=inputs.filter(i=>selected(i)&&blocked.includes(i.name)).map(labelOf);
    if(blocked.includes('letter'))labels.unshift('Letter '+letter);
    for(const area of [help,live]){
      const line=document.createElement('div');
      line.className='suggestions';
      line.append('Exact match hidden by: '+labels.join(', ')+'.',recoveryButton(blocked,filters));
      area.append(line);
    }
    return true;
  }
  function resultURL(results=false){
    const u=new URL(location.href);
    u.search='';
    if(find.value)u.searchParams.set('q',find.value);
    if(letter)u.searchParams.set('letter',letter);
    for(const box of inputs)if(selected(box))u.searchParams.append(box.name,box.value);
    if(view==='cards')u.searchParams.set('view',view);
    if(sort.value!=='name')u.searchParams.set('sort',sort.value);
    if(bulk){
      if(size!==24)u.searchParams.set('size',size);
      if(from>1)u.searchParams.set('page',from);
      if(through>from)u.searchParams.set('through',through);
      for(const id of opened)u.searchParams.append('open',id);
    }else for(const row of $$('.entry',rows))if($('.matches',row).open&&!row.hidden)u.searchParams.append('open',row.id.slice(4));
    if(results)u.hash='results';
    return u;
  }
  $('#filters [data-copy]').onclick=()=>copy('','Results link',resultURL(true));
  function save(push=false,results=false){
    const u=resultURL(results);
    if(!push&&!results&&new URLSearchParams(location.search).has('preview')){
      const old=new URLSearchParams(location.search);
      for(const key of ['preview','option','change','part','group','within'])
        for(const value of old.getAll(key))u.searchParams.append(key,value);
    }
    if(u.href!==location.href)history[push?'pushState':'replaceState']({applied},'',u);
  }
  // A bookmark carries the filters, not the previous visitor's reading position.
  rows.addEventListener('click',event=>{
    const link=event.target.closest('a');
    if(!link||event.defaultPrevented||event.button||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
    save();
    const result={row:link.closest('.entry').id,href:link.href,top:link.getBoundingClientRect().top,
      family:!!link.closest('.full-family')};
    history.replaceState({result,applied},'');
  });
  addEventListener('pageshow',async event=>{
    const result=history.state?.result;
    if(!result||(!event.persisted&&performance.getEntriesByType('navigation')[0]?.type!=='back_forward'))return;
    await document.fonts.ready;
    requestAnimationFrame(()=>{
      const row=byId(result.row);
      if(!row||row.hidden)return;
      const link=$$('a',row).find(a=>a.href===result.href&&!!a.closest('.full-family')===result.family);
      if(!link||!link.getClientRects().length)return;
      link.focus({preventScroll:true});
      scrollBy(0,link.getBoundingClientRect().top-result.top);
    });
  });
  function positionPage(n,append=false,group=''){
    const scroll=scrollY;
    if(!append)from=n;
    through=n;
    update();
    save(true,true);
    const target=group?byId(group):$('#page-tools');
    if(append){
      scrollTo(0,scroll);
      const next=$$('.entry',rows)[(through-from)*size];
      if(next)$('h3 a',next).focus({preventScroll:true});
    }else if(target){
      target.tabIndex=-1;
      target.focus({preventScroll:true});
      target.scrollIntoView({block:'start'});
    }
  }
  function quickIndex(){
    if(!bulk)return;
    const nav=$('#type-links'),bar=$('#type-jump');
    const groups=sort.value==='type'&&shown.length;
    if(!groups){nav.hidden=true;bar.hidden=true;return}
    nav.hidden=false;
    bar.hidden=nav.scrollWidth<=nav.clientWidth;
    nav.hidden=!bar.hidden;
  }
  function windowRows(){
    const pages=Math.max(1,Math.ceil(shown.length/size));
    from=Math.min(Math.max(1,from),pages);
    through=Math.min(pages,Math.max(from,through));
    const start=(from-1)*size,end=Math.min(shown.length,through*size);
    $('#page-tools').hidden=!shown.length;
    $('#page-range').textContent=shown.length?'Showing '+(start+1)+'–'+end+' of '+shown.length:'';
    $('#page-jump').hidden=pages===1;
    jump.replaceChildren(...Array.from({length:pages},(_,i)=>new Option((i+1)+' of '+pages,i+1)));
    jump.value=from;
    $('#paging').hidden=pages===1;
    $('#prev-page').hidden=from===1;
    $('#next-page').hidden=$('#more-page').hidden=through===pages;
    const groups=new Map(),sticky=$('#sticky-type'),nav=$('#type-links');
    nav.replaceChildren();
    kindJump.replaceChildren();
    sticky.replaceChildren();
    if(sort.value==='type'){
      shown.forEach((row,index)=>{
        const key=groupKey(row);
        if(!groups.has(key))groups.set(key,{first:index,rows:[],id:'type-'+row.score+'-'+row.kind.toLowerCase()});
        groups.get(key).rows.push(row);
      });
      for(const g of groups.values()){
        const item=g.rows[0],p=Math.floor(g.first/size)+1;
        const group=plain(find.value)?['Exact','Word start','Partial','All words','Reference','Source'][item.score]+' · ':'';
        g.label=group+(item.kind==='Other'?'Other':item.kind+'s');
        const text=g.label+' ('+g.rows.length+')';
        for(const ddl of [kindJump,sticky]){
          const option=new Option(text,g.id);
          option.dataset.page=p;
          ddl.add(option);
        }
        const a=document.createElement('a'),u=resultURL(true);
        u.searchParams.set('page',p);
        u.searchParams.delete('through');
        u.hash=g.id;
        a.href=u.href;
        a.textContent=text;
        a.onclick=event=>{
          if(event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
          event.preventDefault();positionPage(p,false,g.id);
        };
        nav.append(a);
      }
    }
    quickIndex();
    const visible=shown.slice(start,end);
    sticky.hidden=!groups.size;
    if(groups.size)kindJump.value=sticky.value=groups.get(groupKey(visible[0])).id;
    while(rows.firstChild){
      const child=rows.firstChild;
      if(child.classList?.contains('entry'))bank.append(child);
      else child.remove();
    }
    for(const item of visible){
      const g=groups.get(groupKey(item));
      if(g&&!g.printed){
        const head=document.createElement('h3');
        head.className='kind-heading';
        head.id=g.id;
        const a=Math.max(1,start-g.first+1),b=Math.min(g.rows.length,end-g.first);
        head.textContent=g.label+' · '+totals(g.rows)+(a===1&&b===g.rows.length?'':' · '+a+'–'+b+' of '+g.rows.length);
        rows.append(head);
        g.printed=true;
      }
      const row=bank.getElementById('row-'+item.id);
      $('.matches',row).open=opened.has(item.id);
      rows.append(row);
    }
    return visible;
  }
  function update(){
    const filters=choices();
    const q=plain(find.value);
    candidates=searchNames(q);
    shown=matches(filters);
    activeLabels();
    $('#results h2').textContent=letter?'Bestiary entries · '+letter:'Bestiary entries';
    const totalsEl=$('#totals');
    totalsEl.textContent=totals(shown);
    if(!bulk)for(const row of $$('.entry',rows))row.hidden=true;
    for(const item of bulk?windowRows():shown){
      const row=byId('row-'+item.id);
      const active=new Set(item.profiles.map(p=>p.id));
      row.hidden=false;
      if(!bulk)rows.append(row);
      const n=profileCount(item),refs=active.size-n;
      const count=(n===item.total?item.total+(item.total===1?' profile':' profiles'):
        n+' of '+item.total+' profiles')+(refs?' · '+refs+(refs===1?' record':' records'):'');
      $('.match-count',row).textContent=count;
      $('[data-result-kind]',row).textContent=item.kind;
      if(item.familySummary!=null){
        const form=focusedForm(item),title=$('h3 a',row);
        title.href='/bestiary/'+item.id+'/'+(form?'#'+form.id:'');
        $('span',title).textContent=displayName(item,form);
        const description=$('.card-body p',row);
        if(description){
          const sameType=item.profiles.every(p=>(p.typeOverride||byEntry.get(item.id).kind)===item.kind);
          const best=sameType&&item.profiles.find(p=>p.description);
          description.textContent=best?best.description:item.familySummary;
          description.hidden=sameType&&!best;
        }
      }
      let gloss=$('[data-lookup-match]',row);
      if(item.score===4){
        const list=item.profiles.flatMap(p=>(p.lookupTerms||[]).filter((term,i)=>rank([p.gloss[i]],q)<99));
        if(!gloss){gloss=document.createElement('small');gloss.dataset.lookupMatch='';$('.identity',row).append(gloss)}
        gloss.textContent=list.slice(0,3).join(' / ')+(list.length>3?' + '+(list.length-3)+' more':'');
      }else gloss?.remove();
      const editions=[];
      for(const group of $$('.result-edition',row)){
        const links=$$('[data-target]',group);
        for(const link of links)link.hidden=!active.has(link.dataset.target);
        group.hidden=links.every(link=>link.hidden);
        if(!group.hidden)editions.push($('h4',group).textContent);
      }
      $('.result-editions',row).textContent=editions.join(' · ');
    }
    project(filters);
    const help=$('#recovery');
    help.textContent='';
    preview(q);
    if(!alternatives(q)&&!explainHidden(q,filters,help)&&!shown.length)recover(filters,help);
    rows.classList.toggle('cards',view==='cards');
    for(const b of $$('[data-view]'))b.setAttribute('aria-pressed',String(view===b.dataset.view));
    $('#undo').hidden=!undo;
    feedback();
  }
  function restore(){
    clearTimeout(delay);
    editing=false;
    const params=new URL(location.href).searchParams;
    // A shared filter preview can still contain the pilot's old edition label.
    if(params.get('preview')==='edition'&&params.has('option'))params.set('option',editionLabel(params.get('option')));
    applied=history.state?.applied||null;
    $('#stale-preview').hidden=true;
    find.value=refine.value=params.get('q')||'';
    letter=(params.get('letter')||'').toUpperCase();
    if(!/^[A-Z]$/.test(letter)&&letter!=='0–9')letter='';
    if(bulk){
      size=[12,24,48,96].includes(Number(params.get('size')))?Number(params.get('size')):24;
      pageSize.value=size;
      from=parseInt(params.get('page'),10)||1;
      through=parseInt(params.get('through'),10)||from;
      opened=new Set(params.getAll('open').filter(id=>byEntry.has(id)));
    }
    view=params.get('view')==='cards'?'cards':'list';
    sort.value=params.get('sort')||'name';
    if(!sort.value)sort.value='name';
    restoreChoices(params);
    if(!bulk)for(const row of $$('.entry',rows))$('details',row).open=params.getAll('open').includes(row.id.slice(4));
    update();
    if(bulk&&params.has('preview')){
      const box=inputs.find(i=>i.name===params.get('preview')&&i.value===params.get('option'));
      if(box)project(choices(),box.closest('.filter-panel'));
    }
    if(params.has('preview')&&!history.state?.preview&&!impact.receive(params)){
      toggleMenu(null);
      $('#stale-preview').hidden=false;
    }
  }
  function editionLabel(value){
    return value==='Metamorphosis Alpha 1e'?'Metamorphosis Alpha':value;
  }
  function restoreChoices(params){
    allStats.checked=true;
    const editions=params.getAll('edition').map(editionLabel);
    for(const box of inputs){
      if(box.name==='edition')box.checked=editions.includes(box.value);
      else if(box.type==='checkbox')box.checked=params.getAll(box.name).includes(box.value);
      else if(params.get(box.name)===box.value)box.checked=true;
    }
  }
  const filtersPanel=$('#filters'),feedbackRow=$('#applied-preview'),toolsBar=$('#browse-tools');
  const toggleTools=$('#edit-filters'),slot=$('#filter-slot');
  let floating=null;
  const navEdge=()=>$('tedt-global-header').offsetHeight;
  function refreshTools(){
    const top=navEdge();
    const passed=slot.getBoundingClientRect().bottom<=top&&rows.getBoundingClientRect().bottom>top+54;
    toolsBar.hidden=!floating&&!passed;
    if(bulk){
      const sticky=$('#sticky-type');
      sticky.hidden=!!floating||sort.value!=='type'||$('#page-tools').getBoundingClientRect().bottom>top;
      if(!toolsBar.hidden&&!sticky.hidden){
        const threshold=toolsBar.getBoundingClientRect().bottom+3;
        const headings=$$('.kind-heading',rows);
        const head=headings.findLast(h=>h.getBoundingClientRect().top<threshold)||headings[0];
        if(head)sticky.value=head.id;
      }
    }
    $('#sticky-undo').hidden=!applied||!!floating||feedbackRow.getBoundingClientRect().bottom>top;
  }
  function visibleEntry(){
    const top=toolsBar.hidden?navEdge():toolsBar.getBoundingClientRect().bottom;
    return $$('.entry:not([hidden])',rows).find(row=>{
      const rect=row.getBoundingClientRect();
      return rect.bottom>top+1&&rect.top<innerHeight;
    });
  }
  function keepVisible(first){
    const row=first?.isConnected&&!first.hidden?first:$('.entry:not([hidden])',rows);
    if(!row||!first)return focusCount();
    const title=$('h3 a',row);
    title.focus({preventScroll:true});
    const rect=title.getBoundingClientRect();
    if(rect.top<navEdge()+60||rect.bottom>innerHeight)scrollBy(0,rect.top-navEdge()-64);
  }
  function closeTools(position=true){
    if(!floating)return;
    const {first,y,query,original}=floating;
    floating=null;
    toggleMenu(null);
    filtersPanel.classList.remove('floating');
    slot.style.height='';
    toggleTools.setAttribute('aria-expanded','false');
    if(position){
      if(original===resultURL().search){
        scrollTo(0,y);
        toggleTools.focus({preventScroll:true});
      }else keepVisible(query===find.value?first:$('.entry:not([hidden])',rows));
    }
    refreshTools();
  }
  toggleTools.onclick=()=>{
    if(floating)return closeTools();
    floating={first:visibleEntry(),y:scrollY,query:find.value,original:resultURL().search};
    slot.style.height=slot.offsetHeight+'px';
    filtersPanel.classList.add('floating');
    toggleTools.setAttribute('aria-expanded','true');
    refine.focus({preventScroll:true});
    refreshTools();
  };
  addEventListener('scroll',refreshTools,{passive:true});
  addEventListener('resize',refreshTools);
  document.addEventListener('click',event=>{
    if(floating&&!event.composedPath().includes(filtersPanel)&&!toolsBar.contains(event.target))closeTools();
  });
  function feedback(){
    feedbackRow.hidden=!applied;
    $('#applied-preview [role=status]').textContent=applied?.done||'';
    refreshTools();
  }
  function focusCount(){
    $('#totals').focus({preventScroll:true});
    if($('.current').getBoundingClientRect().top<80||$('.current').getBoundingClientRect().bottom>innerHeight-80)
      $('.current').scrollIntoView({block:'start'});
  }
  function decide(box,done){
    const previous=resultURL(true);
    if(floating)closeTools(false);
    toggleMenu(null);
    clearTimeout(delay);
    editing=false;
    undo=null;
    if(box){
      applied={done,previous:previous.search};
      box.checked=box.type==='radio'||!box.checked;
      from=through=1;
    }
    update();
    save(!!box,true);
    focusCount();
  }
  function undoShared(){
    if(!applied)return;
    const first=visibleEntry();
    if(floating)closeTools(false);
    toggleMenu(null);
    const params=new URLSearchParams(applied.previous);
    restoreChoices(params);
    from=Number(params.get('page'))||1;
    through=Number(params.get('through'))||from;
    applied=null;
    update();
    save(true,true);
    keepVisible(first);
  }
  $('#undo-preview').onclick=$('#sticky-undo').onclick=undoShared;
  $('#dismiss-preview').onclick=()=>{
    applied=null;
    history.replaceState({...history.state,applied},'');
    feedback();
    focusCount();
  };
  function changed(results=true){
    clearTimeout(delay);
    editing=false;
    const before=new URL(location.href);
    for(const key of ['preview','option','change','part','group','within'])before.searchParams.delete(key);
    undo=before.href;
    from=through=1;
    applied=null;
    $('#stale-preview').hidden=true;
    update(); save(true,results);
  }
  for(const box of inputs)box.onchange=()=>changed();
  for(const b of $$('[data-view]'))b.onclick=()=>{view=b.dataset.view;update();save()};
  if(bulk){
    rows.addEventListener('toggle',ev=>{
      const detail=ev.target;
      if(!detail.matches('.matches')||!detail.isConnected)return;
      const id=detail.closest('.entry').id.slice(4);
      if(opened.has(id)===detail.open)return;
      if(detail.open)opened.add(id);else opened.delete(id);
      save();
    },true);
    jump.onchange=()=>positionPage(Number(jump.value));
    $('#more-page').onclick=()=>positionPage(through+1,true);
    $('#prev-page').onclick=()=>positionPage(from-1);
    $('#next-page').onclick=()=>positionPage(through+1);
    for(const ddl of [kindJump,$('#sticky-type')])ddl.onchange=()=>positionPage(Number(ddl.selectedOptions[0].dataset.page),false,ddl.value);
    pageSize.onchange=()=>{
      const first=visibleEntry()||$('.entry',rows);
      const i=first?shown.findIndex(item=>'row-'+item.id===first.id):0;
      size=Number(pageSize.value);
      from=through=Math.floor(Math.max(i,0)/size)+1;
      update();save(true,true);keepVisible(first);
    };
    addEventListener('resize',quickIndex);
    document.fonts.ready.then(quickIndex);
  }else for(const detail of $$('.matches'))detail.ontoggle=()=>save();
  sort.onchange=()=>{from=through=1;update();save()};
  const localSearch=$$('.filter-find input');
  for(const search of localSearch)search.oninput=()=>{
    impact.close(false);
    const list=$('.choices',search.closest('fieldset'));
    const query=plain(search.value);
    for(const box of $$('input[name]',list))box.closest('.filter-option').hidden=!plain(labelOf(box)).includes(query);
    $(':scope > p',list).hidden=!!$('.filter-option:not([hidden])',list);
    list.scrollTop=0;
  };
  function toggleMenu(menu){
    impact.close(false);
    for(const b of menus){
      const panel=byId(b.getAttribute('aria-controls'));
      b.setAttribute('aria-expanded',String(b===menu));
      panel.hidden=b!==menu;
    }
    $('#close-filters').hidden=!menu;
  }
  function openMenu(menu){
    // Put selected books first on opening, without moving choices as visitors tick them.
    if(menu.dataset.filter==='more'){
      const list=$('#panel-more .choices');
      const books=inputs.filter(i=>i.name==='source').sort((a,b)=>Number(b.checked)-Number(a.checked));
      for(const box of books)list.append(box.closest('.filter-option'));
      list.scrollTop=0;
    }
    toggleMenu(menu);
    if(bulk)project(choices());
    const tools=$('.options');
    if(!floating&&$('.filter-panel:not([hidden])').getBoundingClientRect().top>innerHeight-240)
      tools.scrollIntoView({block:'start'});
  }
  for(const menu of menus)menu.onclick=()=>menu.getAttribute('aria-expanded')==='true'?toggleMenu(null):openMenu(menu);
  $('#close-filters').onclick=()=>{
    $('[data-filter][aria-expanded=true]').focus({preventScroll:true});
    toggleMenu(null);
  };
  $('#filters').addEventListener('keydown',e=>{
    if(e.key==='Escape'&&floating&&$('#close-filters').hidden){
      e.preventDefault();
      closeTools();
    }else if(e.key==='Escape'&&!$('#close-filters').hidden){
      e.preventDefault();
      $('#close-filters').click();
    }
  });
  $('#reset').onclick=()=>{
    letter='';
    find.value=refine.value='';
    for(const box of inputs)box.checked=box===allStats;
    for(const search of localSearch){search.value='';search.oninput()}
    changed();
  };
  $('#undo').onclick=()=>{
    if(!undo)return;
    history.pushState(null,'',undo);
    undo=null;
    restore();
  };

  function runQuery(results){
    clearTimeout(delay);
    undo=null;
    if((new URLSearchParams(location.search).get('q')||'')!==find.value){
      applied=null;
      from=through=1;
    }
    $('#stale-preview').hidden=true;
    update();
    save(!editing,results);
    editing=true;
  }
  for(const input of [refine,find]){
    input.oninput=()=>{
      clearTimeout(delay);
      find.value=refine.value=input.value;
      delay=setTimeout(()=>runQuery(input===refine),160);
    };
    input.onkeydown=event=>{
      if(event.key==='Enter'&&input===refine){runQuery(true);editing=false}
    };
  }
  find.form.onsubmit=ev=>{
    ev.preventDefault();
    runQuery(false);
    editing=false;
    const exact=shown.filter(i=>i.score===0);
    if(exact.length===1&&!exact[0].alternatives&&plain(find.value)){
      const best=exact[0];
      const profile=focusedForm(best)||(best.profiles.length===1 && plain(best.name)!==plain(find.value)?best.profiles[0]:null);
      location.assign('/bestiary/'+best.id+'/'+(profile?'#'+profile.id:''));
    }else{
      save(false,true);
      $('#results').scrollIntoView();
      $('#results h2').focus({preventScroll:true});
    }
  };
  addEventListener('popstate',()=>{
    closeTools(false);
    toggleMenu(null);
    undo=null;
    restore();
  });
  restore();
  if(find.value&&!location.hash)byId('results').scrollIntoView();
}
document.documentElement.classList.add('enhanced');
