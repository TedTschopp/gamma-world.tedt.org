'use strict';

// Match by catalog identity, not display names. A whole family and a change
// within a retained family are mutually exclusive, in each direction.
function previewGroups(before,after){
  const groups=[];
  function compare(rows,other,adding){
    const families=[],changes=[],otherRecords=[];
    let count=0,references=0;
    for(const row of rows){
      const old=other.get(row.id);
      if(!old){
        families.push(row);
        continue;
      }
      const diff=row.profiles.filter(p=>!old.has(p.id));
      const profiles=diff.filter(p=>!p.reference);
      const refs=diff.filter(p=>p.reference);
      if(refs.length){
        otherRecords.push({...row,profiles:refs});
        references+=refs.length;
      }
      if(profiles.length){
        changes.push({...row,profiles});
        count+=profiles.length;
      }
    }
    if(families.length)groups.push({
      key:adding?'new':'leaving',title:adding?'New entries':'Entries leaving the results',
      rows:families,unit:'entry',count:families.length
    });
    if(count)groups.push({
      key:adding?'added':'removed',
      title:adding?'Additional profiles for existing entries':'Profiles no longer matching for remaining entries',
      rows:changes,unit:'profile',count
    });
    if(references)groups.push({key:adding?'records-in':'records-out',
      title:adding?'Additional supporting records':'Supporting records no longer matching',
      rows:otherRecords,unit:'record',count:references});
  }
  const index=rows=>new Map(rows.map(r=>[r.id,new Set(r.profiles.map(p=>p.id))]));
  compare(after,index(before),true);
  compare(before,index(after),false);
  return groups;
}

function createFilterPreview({items,inputs,plain,labelOf,totals,projected,openMenu,resultURL,decide}){
  const body=$('.filter-body'),side=$('#preview-side'),screen=$('#preview-screen');
  const families=new Map(items.map(item=>[item.id,item]));
  const countText=g=>g.count+' '+(g.count===1?g.unit:g.unit==='entry'?'entries':g.unit+'s');
  const totalText=g=>g.unit==='entry'?totals(g.rows):countText(g);
  const node=(tag,cls,text)=>{
    const el=document.createElement(tag);
    if(cls)el.className=cls;
    if(text!=null)el.textContent=text;
    return el;
  };
  let current=[],full=null,shared=null;
  const operation=box=>box.type==='radio'?'choose':box.checked?'remove':'add';
  const partsOf=option=>$$('details[open]',option).map(d=>d.dataset.group);
  function previewURL(option){
    const url=resultURL(true),box=$('input[name]',option);
    const params=url.searchParams;
    params.set('preview',box.name);
    params.set('option',box.value);
    params.set('change',operation(box));
    for(const key of partsOf(option))params.append('part',key);
    if(full?.option===option){
      params.set('group',full.group.key);
      if(full.field.value)params.set('within',full.field.value);
    }
    return url;
  }
  function shareRow(option){
    const row=node('div','share-preview');
    const copy=node('button','text copy-preview','Copy preview link');
    const status=node('div','copy-feedback');
    status.setAttribute('role','status');
    copy.type='button';
    copy.onclick=async()=>{
      const url=previewURL(option).href;
      status.replaceChildren();
      try{
        await navigator.clipboard.writeText(url);
        status.textContent='Preview link copied.';
      }catch{
        // Keep manual copy inside the dialog on phones. The page behind it is inert.
        const label=node('label','','Select and copy the preview link');
        const field=node('input');
        field.type='text';
        field.readOnly=true;
        field.value=url;
        label.append(field);
        status.append(label);
        field.select();
      }
    };
    row.append(copy,status);
    return row;
  }
  function proposal(option){
    const box=$('input[name]',option),change=operation(box);
    const label=labelOf(box)+(box.name==='source'?(box.checked?' from Sources':' to Sources'):'');
    const action={add:'Add ',remove:'Remove ',choose:'Choose '}[change]+label;
    const done={add:'Added ',remove:'Removed ',choose:'Selected '}[change]+label+'.';
    const both=box.name==='source'&&box.checked&&inputs.filter(i=>i.name==='source'&&i.checked).length===2;
    const section=node('section','proposal');
    section.tabIndex=-1;
    section.setAttribute('aria-label','Shared preview');
    const buttons=node('div','proposal-actions');
    const apply=node('button','btn btn--primary apply-preview',action);
    const keep=node('button','text keep-preview',both?'Keep both sources':'Keep current results');
    apply.type=keep.type='button';
    apply.onclick=()=>decide(box,done);
    keep.onclick=()=>decide(null);
    buttons.append(apply,keep);
    section.append(node('h3','','Shared preview'),
      node('small','proposal-note','No filters have changed.'),
      node('p','proposal-now','Current results: '+totals(current)),
      node('strong','proposal-after',$('.forecast',option).textContent),buttons);
    return section;
  }
  function briefName(row,p){
    const others=row.profiles.filter(other=>other.id!==p.id&&other.name===p.name);
    if(p.name!==row.name&&!others.length)return p.name;
    const edition=others.some(other=>other.edition===p.edition)?p.edition+' · '+p.label:p.edition;
    return p.name===row.name?edition:p.name+' ('+edition+')';
  }
  function brief(g,limit){
    if(g.unit==='entry')return g.rows.slice(0,limit).map(row=>row.name);
    const lines=[];
    for(const row of g.rows){
      const profiles=row.profiles.slice(0,limit);
      lines.push(row.name+' — '+profiles.map(p=>briefName(row,p)).join(', '));
      limit-=profiles.length;
      if(!limit)break;
    }
    return lines;
  }
  function summarize(box,next){
    const groups=previewGroups(current,next);
    if(!groups.length)return false;
    const option=box.closest('.filter-option');
    const compact=groups.reduce((n,g)=>n+g.count,0)<=3;
    const note=$('.why',option);
    for(const g of groups){
      const names=compact?brief(g,g.count).join('; '):'';
      const title={new:'New',leaving:'Leaving',added:'Adds',removed:'Excludes','records-in':'Adds records','records-out':'Excludes records'}[g.key];
      const counts=totalText(g);
      const label=names?title+': '+names+(g.count>1||g.unit==='entry'?' ('+counts+')':''):
        ({new:'New',leaving:'Leaving',added:'Added to existing entries',removed:'No longer matching in remaining entries'}[g.key]||g.title)+': '+counts;
      note.append(node('span','change-line',label));
    }
    $('.preview-toggle',option).hidden=false;
    return true;
  }
  function collapse(option){
    if(full?.option===option)close(false);
    if(shared===option)shared=null;
    const area=$('.change-groups',option);
    area.hidden=true;
    area.replaceChildren();
    $('.preview-toggle',option).setAttribute('aria-expanded','false');
  }
  function reset(rows){
    current=rows;
    shared=null;
    close(false);
    for(const toggle of $$('.preview-toggle:not([hidden])',body)){
      if(toggle.getAttribute('aria-expanded')==='true')collapse(toggle.closest('.filter-option'));
      toggle.hidden=true;
    }
  }
  function expand(option,parts=[]){
    const area=$('.change-groups',option),box=$('input',option);
    const groups=previewGroups(current,projected(box));
    area.replaceChildren();
    if(shared===option)area.append(proposal(option));
    for(const group of groups){
      group.rows.sort((a,b)=>a.name.localeCompare(b.name));
      const part=node('details','change-group');
      part.dataset.group=group.key;
      const summary=node('summary'),arrow=node('i','','▾');
      arrow.setAttribute('aria-hidden','true');
      summary.append(arrow,node('span','',group.title),node('b','change-total',totalText(group)));
      part.append(summary);
      for(const limit of [3,5]){
        const short=node('div','brief-'+limit);
        const names=brief(group,limit);
        if(group.unit==='entry')short.append(node('p','',names.join(' · ')));
        else for(const line of names)short.append(node('p','',line));
        if(group.count>limit){
          const all=node('button','text view-all','View all '+countText(group));
          all.type='button';
          all.onclick=()=>show(option,group);
          short.append(all);
        }
        part.append(short);
      }
      part.open=parts.includes(group.key);
      part.ontoggle=()=>{
        if(!part.open&&full?.option===option&&full.group===group)close(false);
        for(const status of $$('.copy-feedback',body))status.replaceChildren();
      };
      area.append(part);
    }
    area.append(shareRow(option));
    area.hidden=false;
    $('.preview-toggle',option).setAttribute('aria-expanded','true');
    return groups;
  }
  function destination(row,p){
    const a=node('a',p?'preview-profile':'preview-family',p?p.name:row.name);
    a.href='/bestiary/'+row.id+'/'+(p?'#'+p.id:'');
    return a;
  }
  function searchList(){
    const {group,field,list,status}=full;
    $('.copy-feedback',full.content).replaceChildren();
    const query=plain(field.value);
    const hit=value=>plain(value).includes(query);
    const fragment=document.createDocumentFragment();
    let found=0;
    for(const row of group.rows){
      const entry=group.unit==='entry';
      const family=hit(row.name);
      const profiles=row.profiles.filter(p=>hit(p.name)||p.aliases.some(hit));
      // The family alias list also contains individual model names. Do not
      // match "Farm Ecobot" when Farm is outside this particular change.
      const affected=new Set(row.profiles.map(p=>p.id));
      const outside=new Set(families.get(row.id).profiles.filter(p=>!affected.has(p.id))
        .flatMap(p=>[p.name,...p.aliases]).map(plain));
      const alias=!family&&row.aliases.find(name=>hit(name)&&!outside.has(plain(name)));
      if(!family&&!alias&&!profiles.length)continue;
      const subset=family||!profiles.length?row.profiles:profiles;
      found+=entry?1:subset.length;
      const item=node('li');
      item.append(destination(row));
      if(alias)item.append(node('small','','Matching alias: '+alias));
      const detail=entry?(query?profiles:[]):subset;
      if(entry&&detail.length)item.append(node('small','',detail.some(p=>p.reference)?'Matching records':detail.length===1?'Matching profile':'Matching profiles'));
      for(const p of detail){
        const line=node('div','preview-record');
        const match=query&&!hit(p.name)&&p.aliases.find(hit);
        const link=destination(row,p);
        link.setAttribute('aria-label',p.name+' · '+p.edition+' · '+p.label);
        line.append(link);
        if(match&&match!==alias)line.append(node('small','','Matching alias: '+match));
        line.append(node('small','',p.edition+' · '+p.label));
        item.append(line);
      }
      fragment.append(item);
    }
    status.textContent=found+' of '+countText(group);
    if(!found)fragment.append(node('li','','No matches in this group. Try a shorter name.'));
    list.replaceChildren(fragment);
    list.scrollTop=0;
  }
  function close(restore=true){
    if(!full)return;
    const {option,group}=full;
    full=null;
    option.classList.remove('full-open');
    if(screen.open)screen.close();
    side.hidden=true;
    screen.replaceChildren();
    side.replaceChildren();
    if(restore){
      const part=$('[data-group="'+group.key+'"]',option);
      const trigger=$$('.view-all',part).find(b=>b.offsetWidth)||$('summary',part);
      trigger.focus({preventScroll:true});
      trigger.scrollIntoView({block:'nearest'});
    }
  }
  function place(){
    if(!full)return;
    const {content,field,list}=full;
    const host=body.clientWidth>=920?side:screen;
    if(content.parentElement===host)return;
    const focused=content.contains(document.activeElement)?document.activeElement:$('.proposal',content)||field;
    const y=list.scrollTop;
    if(screen.open)screen.close();
    side.hidden=host!==side;
    host.append(content);
    if(host===screen)screen.showModal();
    list.scrollTop=y;
    focused.focus({preventScroll:true});
    if(host===side&&!$('.proposal',content)&&(field.getBoundingClientRect().bottom>innerHeight-90||field.getBoundingClientRect().top<80))
      body.scrollIntoView({block:'start'});
  }
  new ResizeObserver(place).observe(body);
  function show(option,group,query=''){
    close(false);
    const box=$('input',option);
    const content=node('div','preview-content');
    const header=node('div','preview-head');
    const back=node('button','text','Back to preview');
    back.type='button';
    back.onclick=()=>close();
    header.append(node('span','',labelOf(box)),back);
    const label=node('label','','Search this list');
    const field=node('input');
    field.type='search';
    field.autocomplete='off';
    field.value=query;
    field.oninput=searchList;
    label.append(field);
    const status=node('div','preview-status'),list=node('ul','preview-list');
    status.setAttribute('role','status');
    const actions=shareRow(option);
    actions.prepend(status);
    if(shared===option){
      const prompt=proposal(option);
      $('.proposal-note',prompt).textContent='No filters have changed. Search only narrows this preview.';
      content.append(prompt);
    }
    content.append(header,node('h3','',group.title),label,actions,list);
    option.classList.add('full-open');
    full={option,group,field,list,status,content};
    searchList();
    place();
  }
  // Only a normal navigation records a return point. Inspecting a proposal
  // never pushes a history entry or alters a bookmark or the active filters.
  body.addEventListener('click',event=>{
    const toggle=event.target.closest('.preview-toggle');
    if(toggle){
      const option=toggle.closest('.filter-option');
      if(toggle.getAttribute('aria-expanded')==='true')collapse(option);
      else expand(option);
      return;
    }
    const link=event.target.closest('.preview-list a');
    if(!link||!full||event.defaultPrevented||event.button||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
    const {option,group,field,list}=full,box=$('input',option);
    const point={name:box.name,value:box.value,group:group.key,query:field.value,
      search:$('#find-'+box.name)?.value,parts:partsOf(option),shared:shared===option,
      href:link.href,position:list.scrollTop,menu:option.parentElement.scrollTop,y:scrollY};
    history.replaceState({...history.state,preview:point},'');
  });
  addEventListener('pageshow',async event=>{
    const point=history.state?.preview;
    if(!point||(!event.persisted&&performance.getEntriesByType('navigation')[0]?.type!=='back_forward'))return;
    const {preview,...rest}=history.state;
    history.replaceState(rest,'');
    await document.fonts.ready;
    requestAnimationFrame(()=>{
      const box=inputs.find(i=>i.name===point.name&&i.value===point.value);
      const option=box?.closest('.filter-option');
      if(!option||$('.preview-toggle',option).hidden)return;
      openMenu(option.closest('.filter-panel').id);
      const find=$('#find-'+box.name);
      if(find){find.value=point.search||'';find.oninput()}
      shared=point.shared?option:null;
      const group=expand(option,point.parts).find(g=>g.key===point.group);
      if(!group)return;
      show(option,group,point.query);
      const {list}=full;
      requestAnimationFrame(()=>{
        list.scrollTop=point.position;
        option.parentElement.scrollTop=point.menu;
        scrollTo(0,point.y);
        $$('a',list).find(a=>a.href===point.href)?.focus({preventScroll:true});
      });
    });
  });
  body.addEventListener('keydown',event=>{
    if(event.key==='Escape'&&full){
      event.stopPropagation();
      event.preventDefault();
      close();
    }
  });
  screen.oncancel=e=>{e.preventDefault();close()};
  // Validate against this build and the restored results, never against
  // counts or labels supplied by the sender.
  function receive(params){
    const field=params.get('preview'),value=params.get('option');
    const box=inputs.find(i=>i.name===field&&i.value===value);
    if(!box||operation(box)!==params.get('change'))return false;
    const option=box.closest('.filter-option');
    if($('.preview-toggle',option).hidden)return false;
    const parts=params.getAll('part'),key=params.get('group');
    const groups=previewGroups(current,projected(box));
    if(key&&!parts.includes(key))parts.push(key);
    if(parts.some(k=>!groups.some(g=>g.key===k))||(!key&&params.has('within')))return false;
    openMenu(option.closest('.filter-panel').id);
    const find=$('#find-'+box.name);
    if(find){find.value=labelOf(box);find.oninput()}
    shared=option;
    const expanded=expand(option,parts);
    if(key)show(option,expanded.find(g=>g.key===key),params.get('within')||'');
    const prompt=$('.proposal',full?.content||option);
    prompt.focus({preventScroll:true});
    requestAnimationFrame(()=>{
      if(!prompt.isConnected)return;
      option.parentElement.scrollTop=option.offsetTop-option.parentElement.offsetTop;
      if(!screen.open)$('.current').scrollIntoView({block:'start'});
    });
    return true;
  }
  return {reset,summarize,close,receive};
}
