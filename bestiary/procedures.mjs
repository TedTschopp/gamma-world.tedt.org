// Procedures are references. Never manufacture a rolled creature or substitute a random result.
import {escape as h,list,join,link,summary,sources,printed,path,scene} from '../shared/render.mjs';

function ruleValue(x){
 if(typeof x==='boolean')return x?'Yes':'No';
 if(Array.isArray(x))return x.map(ruleValue).join('; ');
 if(!x||typeof x!=='object')return h(x);
 return Object.entries(x).filter(([,v])=>v!=null).map(([k,v])=>key(k)+': '+ruleValue(v)).join(' · ');
}
const key=k=>h(({raw:'Amount',perTargetPerDay:'Per target per day',hpCostPerPoint:'HP cost per point',affectedCharacterRangeFt:'Target range (ft)',rangeFt:'Range (ft)',rangeYards:'Range (yards)',unresolved:'Not specified',regenerationPerDay:'Regeneration per day',spentHP:'HP spent'})[k]||k.replace(/([a-z])([A-Z])/g,'$1 $2').replace(/^./,s=>s.toUpperCase()));
function stock(p,ref,href,mention){
 const g=p.procedure;
 const byId=new Map(g.notes.map(n=>[n.id,n]));
 const sections=Object.entries(Object.groupBy(g.branches,b=>b.path[0]));
 return `<p>${join(...g.requires)}</p>
 <p>${h(g.aptitude.name)} (${h(g.aptitude.expression)}) replaces ${h(g.aptitude.replaces)} for learning to use devices.</p>
 <p>The values are already scaled for player characters and important NPCs. For ordinary animals use ×${h(g.scaling.ordinaryAnimalMultiplier)}. The article gives no rounding rule. ${join(...Object.entries(g.movementKeys).map(([k,v])=>k+' = '+v))}.</p>
 <p>Apply strength to wielded weapons. Natural attacks require ${h(g.damage.strengthForNaturalOnlyWith)} for that bonus. A damage list does not establish the number of attacks per turn.</p>
 <p>Player intelligence requires ${h(g.mutations.playerIntelligence.required)}. ${h(g.mutations.manipulation.recommended)} supplies manipulation and speech. Without speech, ${h(g.mutations.communication.alternative)} offers an alternative.</p>
 <nav class="shortcuts" aria-label="Animal groups">${list(sections,([name,items])=>href(items[0].id,name+' ('+items.length+')'))}${href('notes','Chart notes')}</nav>
 ${list(sections,([name,items])=>`<h4>${h(name)}</h4>${list(items,b=>`<details id="${ref(b.id)}" tabindex="-1">
   ${summary([...b.path.slice(1),b.name].join(' · '))}
   <p>${join(b.size,'AC '+b.armor,'HD count '+b.hd,'Movement '+b.move,b.damage)}</p>
   <dl>${list(b.abilities,([k,v])=>`<div class="line stat"><dt>${key(k)}</dt><dd>${h(v)}</dd></div>`)}</dl>
   ${b.uncertainties?.length?`<p class="note">${join(...b.uncertainties)}</p>`:''}
   ${b.notes.length?`<nav class="shortcuts" aria-label="Chart notes for ${h(b.name)}">${list(b.notes,id=>href(id,'Note '+byId.get(id).n))}</nav>`:''}
   ${list(b.links,l=>`<p>${h(l.type.replaceAll('-',' '))} · ${mention(l.ref)}</p>`)}
   <p>${href(b.id,'Link to '+b.name)}</p>
 </details>`)}`)}
 <h4 id="${ref('notes')}" tabindex="-1">Chart notes</h4>
 ${list(g.notes,n=>`<p id="${ref(n.id)}" tabindex="-1"><strong>${n.n}.</strong> ${h(n.rule)}</p>`)}`;
}
function resultLink(r){
 const [label,...notes]=r.result.split(' · ');
 return link(path(r.ref.entry,r.ref.anchor),label)+(notes.length?' · '+h(notes.join(' · ')):'');
}
function matrix(t,ref){
 const compact=t.columns.every(c=>c.length<4)&&t.rows.every(r=>r.roll.length<5&&r.values.every(v=>v.length<=3));
 return `<table class="matrix ${compact?'compact':'adaptive'}" aria-label="${h(t.name)}"><thead><tr>
  <th scope="col">${h(t.column)}</th>${list(t.columns,c=>`<th scope="col">${h(c)}</th>`)}
 </tr></thead><tbody>${list(t.rows,r=>`<tr${r.rowKey?` id="${h(ref(t.id)+'/'+r.rowKey)}" tabindex="-1"`:''}><th scope="row">${h(r.roll)}</th>${list(r.values,(v,i)=>`<td><span class="cell-key" aria-hidden="true">${h(t.columns[i])}</span>${h(v)}</td>`)}</tr>`)}</tbody></table>`;
}
function pageLabel(t,p){
 if(t.location)return t.location;
 const r=p.citations.find(c=>c.pdf===t.pdf&&c.source===p.citations[0].source);
 return r?.page==null?'PDF p. '+t.pdf:printed(r.page)+(String(r.page)===String(t.pdf)?'':' · PDF p. '+t.pdf);
}
function rolls(p,ref,href){
 const g=p.procedure;
 const labels=new Map([...g.tables,...g.abilities||[]].map(x=>[x.id,x.name]));
 const namedLink=id=>href(id,labels.get(id));
 const directNext=r=>r.next&&!r.sceneId&&!r.ref&&!r.ability&&r.result===labels.get(r.next);
 const start=g.order||g.tables.map(t=>t.id);
 return `${g.instructions?`<p>${h(g.instructions)}</p>`:g.scenario?`<p>${join(g.scenario.mission,g.scenario.programming,g.scenario.equipment)}</p>
 <p>Follow the two creation steps in order. Resolve conditional results only when triggered.</p>`:'<p>Choose a design, then use the NPC or PC column for each component. A dash means the outcome is not listed for that column.</p>'}
 <nav class="shortcuts" aria-label="Procedure steps">${list(start,(id,i)=>href(id,(i+1)+'. '+labels.get(id)))}
 ${g.skills?href('skills','Skill lists'):''}${g.lookup?href('lookup','Mutation lookup'):''}
 ${list(g.tables.filter(t=>!start.includes(t.id)),t=>namedLink(t.id))}</nav>
 ${list(g.tables,t=>{
   const dual=t.rows.some(r=>r.pc);
   return `<section id="${ref(t.id)}" tabindex="-1">
     <h4>${href(t.id,t.name)}</h4>
     <p>${join(t.phase?.replace(/-/g,' '),t.trigger,pageLabel(t,p))}</p>
     ${t.activation?`<p>${h(t.activation.requires)} · ${h(t.activation.when)}: check against the cumulative radiation levels absorbed as a percentage. The article does not specify a reset or cap.</p>`:''}
     ${t.columns?matrix(t,ref):`<table aria-label="${h(t.name)}">${!dual&&(t.column||'Roll').length<=5&&t.rows.every(r=>r.roll.length<=6)?'<colgroup><col class="roll-key"><col></colgroup>':''}<thead><tr>${dual?'<th scope="col">NPC</th><th scope="col">PC</th>':`<th scope="col">${h(t.column||'Roll')}</th>`}<th scope="col">${h(t.resultColumn||'Result')}</th></tr></thead><tbody>
     ${list(t.rows,r=>`<tr${r.sceneId?` id="${ref(t.id)}/${r.sceneId}" tabindex="-1"`:""}><th scope="row">${h(r.roll)}</th>${dual?`<td>${h(r.pc)}</td>`:''}<td>${r.sceneId?link(scene({id:r.sceneId}),r.result):r.ability?namedLink(r.ability):r.ref&&!r.ref.outside?resultLink(r):directNext(r)?namedLink(r.next):h(r.result)}
     ${r.choices?`<span class="roll-choices">${r.choices.map(c=>link(path(c.ref.entry,c.ref.anchor),c.label)).join('')}</span>`:''}
     ${r.later?`<br>On activation: ${namedLink(r.later)}`:''}
     ${r.next&&!directNext(r)?`<br>${r.sceneId?href(r.next,'Table: '+labels.get(r.next)):namedLink(r.next)}`:''}
     ${r.eligibility?.['Latent Mutant Stock']===null?'<br>Eligibility for latent stock is not specified.':''}</td></tr>`)}
     </tbody></table>`}
   </section>`;
 })}
 ${g.lookup?`<section id="${ref('lookup')}" tabindex="-1"><h4>Mutation and defect lookup</h4>
 <p>${h(g.lookup.scope)}. Apply the indicated adjustment before using the core table.</p>
 ${list(['mutation','defect'],type=>`<p><strong>${key(type)} · ${h(g.lookup[type].die)}</strong></p>
 ${list(g.lookup[type].bands,b=>`<div class="line row"><b>${h(b.raw||b.min+'–'+b.max)}</b><span>${b.action==='ignored'?'Ignore result':join(b.table,b.coreOffset?'Roll '+(b.coreOffset>0?'+':'')+b.coreOffset:'Use roll')}</span></div>`)}`)}
 </section>`:''}
 ${g.skills?`<section id="${ref('skills')}" tabindex="-1"><h4>Ship skills</h4>
 ${list(g.skills,s=>`<details>${summary(s.name+' ('+s.choices.length+')')}${list(s.choices,c=>`<p>${join(c.name,c.rule)}</p>`)}</details>`)}</section>`:''}
 ${list(g.abilities||[],a=>`<section class="inset" id="${ref(a.id)}" tabindex="-1"><h4>${href(a.id,a.name)}</h4>
 ${list(Object.entries(a.rules),([k,v])=>`<p><strong>${key(k)}</strong> · ${ruleValue(v)}</p>`)}
 ${a.burnout?`<p>${join(a.burnout.percent+'%',a.burnout.frequency,a.burnout.cumulative?'Cumulative':'Not cumulative')} · ${namedLink(a.burnout.tableId)}</p>`:''}</section>`)}`;
}
export function procedure(p,mention){
 const g=p.procedure;
 if(!g)return '';
 const ref=id=>p.anchor+'/rule/'+id;
 const href=(id,name)=>link('#'+ref(id),name);
 return `<section class="block generator"><h3>${h(g.title)}</h3>
 ${g.author?`<p>${h(g.author)}</p>`:''}
 ${g.branches?stock(p,ref,href,mention):rolls(p,ref,href)}
 ${list(g.dependencies||[],d=>`<h4>${h(d.topic)}</h4>${sources(d.refs)}`)}</section>`;
}
