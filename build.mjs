import {readFileSync,writeFileSync,mkdirSync,existsSync,renameSync,readdirSync,statSync, mkdtempSync} from 'node:fs';
import {dirname,join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {hub,page,root,path,scene,escape} from './shared/render.mjs';
import {references,resolveTarget,campaignLink} from './shared/targets.mjs';
import {entry,encounter,catalog,publications,sceneDirectory,browseDirectory} from './bestiary/render.mjs';

const base=dirname(fileURLToPath(import.meta.url));
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
const read=name=>readFileSync(join(base,name));
const pilot=process.argv.includes('--pilot');
const published=process.argv.includes('--publish');
const origin=published?'https://gamma-world.tedt.org':'';
const lockFile=pilot?'package-lock.pilot.json':'package-lock.local.json';
const lock=JSON.parse(read(lockFile));
assert(/^(?:sample|catalog)-v1-[0-9a-f]{12}$/.test(lock.version));
const pkg='packages/'+lock.version+'/';
const manifest=read(pkg+'manifest.json');
assert.equal(hash(manifest),lock.manifest,'Unexpected package manifest');
const {checksums,version,schema,counts,baseline}=JSON.parse(manifest);
assert.equal(version,lock.version);
assert.equal(schema,1);
const output=new Map();
for(const [file,expected] of Object.entries(checksums)){
  assert(/^(?:guide\.json|header\/(?:header\.js|header\.css|theme\.js|embed\.css|logo\.svg)|assets\/[a-z0-9-]+\.(?:png|svg|webp|css|ttf|woff2|txt))$/i.test(file),file);
  const bytes=read(pkg+file);
  assert.equal(hash(bytes),expected,'Package mismatch: '+file);
  if(file!=='guide.json')output.set('/'+file,bytes);
}
assert(checksums['guide.json']);
const data=JSON.parse(read(pkg+'guide.json'));
assert(data.sample===pilot && data.schema===schema && data.baseline===baseline);
assert.equal(Boolean(data.published),published,'Use a separate public projection for publication.');
const {entries,encounters}=data;
const all=entries.flatMap(e=>e.profiles);
const roster=encounters.flatMap(s=>s.participants);
const outside=[...roster,...entries.flatMap(e=>e.related)].filter(p=>p.ref.outside);
assert.deepEqual(counts,{entries:entries.length,profiles:all.length,selectable:all.filter(p=>p.selectable).length,
  scenes:encounters.length,participants:roster.length,legacy:entries.flatMap(e=>e.discussions).length,
  external:outside.length,illustrations:entries.flatMap(e=>e.art).length});
const scripts=['guide.css','guide.js','bestiary/filter-preview.js'];
const bundle=['build.mjs','serve.mjs','shared/render.mjs','shared/targets.mjs','bestiary/render.mjs','bestiary/procedures.mjs',...scripts,lockFile];
const build=hash(Buffer.concat([...bundle.map(read),Buffer.from(origin)])).slice(0,12);
for(const file of scripts)output.set('/'+file,read(file));
const pages=new Map();
const canonicals=new Set(),formerPages=new Set((data.moved||[]).map(row=>path(row.from)));
function render(url,name,description,body,image){
  assert(!pages.has(url) && /^\/(?:[a-z0-9-]+\/)*$/.test(url),url);
  const moved=formerPages.has(url);
  const html=page({url,name,description,body,image,version,origin,moved});
  if(published){
    assert(!/\bLocal (?:catalog|review|sample)\b|127\.0\.0\.1|localhost/i.test(html),url);
    if(!moved){
      assert(html.includes('<link rel="canonical" href="'+origin+url+'">'));
      canonicals.add(url);
    }
    assert.equal(html.includes('noindex'),moved||pilot,url);
  }
  const ids=[...html.matchAll(/\sid="([^"]+)"/g)].map(m=>m[1]);
  const found=new Set();
  for(const key of ids){assert(key&&!found.has(key),'Duplicate anchor: '+url+' '+key);found.add(key)}
  assert(!/\[object Object\]|\bundefined\b|\/Users\/|file:\/\/|\.pdf\b|sourceStatTableOcr|\.json\b/i.test(html),url);
  pages.set(url,found);
  output.set(url+'index.html',html);
}
render('/','Gamma World','Gamma World tabletop resources and Bestiary.',hub(data));
render(root,'Gamma World Bestiary','Find creatures, robots and people by name, role, publication or edition.',catalog(data));
for(const section of ['types','uses'])
  render(root+section+'/','All '+section,'Browse the Bestiary by '+section+'.',browseDirectory(data,section));
render(root+'encounters/','Encounters','Encounter rosters and sources.',sceneDirectory(encounters));
render(root+'sources/','Sources','Browse profiles and encounters by publication.',publications(data));
for(const e of entries){
  assert(!['encounters','sources'].includes(e.id));
  render(path(e.id),e.name,e.summary||e.name+' · '+e.profiles[0].citations[0].title,entry(e,encounters),e.art[0]?.file);
  const ids=pages.get(path(e.id));
  for(const p of e.profiles){
    assert(ids.has(p.anchor),p.anchor);
    for(const link of p.formerLinks||[]){
      assert(ids.has(p.anchor+'/'+link.from)&&ids.has(p.anchor+'/'+link.to),p.anchor+'/'+link.from);
    }
    for(const [k,items] of Object.entries({stat:p.fields,equipment:p.gear,phase:p.phases,component:p.parts||[]}))
      for(const item of items)assert(ids.has(p.anchor+'/'+k+'/'+item.id));
  }
  for(const t of [...e.art,...e.discussions])if(t.anchor)assert(ids.has(t.anchor),t.anchor);
}
for(const s of encounters)render(scene(s),s.name,s.notes||s.name,encounter(s,encounters));
const byId=new Map(entries.map(e=>[e.id,e]));
for(const {from,to,anchor,alternates=[]} of data.moved||[]){
  const extra=alternates.map(a=>{
    const p=byId.get(to).profiles.find(p=>p.anchor===a);
    assert(p&&pages.get(path(to)).has(a));
    return '<p><a data-moved href="'+path(to)+'#'+escape(a)+'">'+escape(p.title+' · '+p.edition)+'</a></p>';
  }).join('');
  const dest=byId.get(to);
  assert(!byId.has(from)&&dest&&pages.get(path(to)).has(anchor));
  render(path(from),dest.name,'Updated Bestiary reference.',
    '<h1>'+escape(dest.name)+'</h1><p>This profile has moved. <a data-moved href="'+path(to)+'#'+escape(anchor)+'">Open '+escape(dest.name)+'</a></p>'+extra);
}
if(published){
  assert.equal(canonicals.size+formerPages.size,pages.size);
  const map=Array.from(canonicals,url=>'  <url><loc>'+origin+url+'</loc></url>').join('\n');
  output.set('/sitemap.xml','<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+map+'\n</urlset>\n');
  output.set('/robots.txt','User-agent: *\nAllow: /\nSitemap: '+origin+'/sitemap.xml\n');
  output.set('/404.html',page({url:'/404.html',name:'Page not found',description:'Find your way back to the Gamma World Bestiary.',version,origin,moved:true,
    body:'<section class="page"><h1>Page not found</h1><p>Try a name or an alias in the <a href="/bestiary/">Bestiary</a>, or browse <a href="/bestiary/encounters/">encounters</a> and <a href="/bestiary/sources/">sources</a>.</p></section>'}));
}
for(const ref of references(data))resolveTarget(byId,ref);
for(const resource of data.resources.filter(r=>r.approved))
  for(const location of resource.participants||[])campaignLink(data,location);
assert.equal(new Set(data.resources.map(r=>r.id)).size,data.resources.length);
assert.equal(new Set(data.resources.map(r=>r.url)).size,data.resources.length);
for(const r of data.resources)if(r.approved)assert(pages.has(r.url));
let links=0;
for(const url of pages.keys()){
  const html=output.get(url+'index.html');
  for(const [,raw] of html.matchAll(/\s(?:src|href|action)="([^"]+)"/g)){
    if(raw.startsWith('https://'))continue;
    const u=new URL(raw,'http://local'+url);
    assert.equal(u.host,'local');
    const ids=pages.get(u.pathname);
    assert(ids||output.has(u.pathname),url+' → '+raw);
    if(u.hash)assert(ids?.has(u.hash.slice(1)),url+' → '+raw);
    links++;
  }
}
for(const [,resource] of output.get('/guide.css').toString().matchAll(/url\(["']?([^)"']+)/g))
  if(!resource.startsWith('data:'))assert(output.has(new URL(resource,'http://local/').pathname),resource);
assert(output.has('/header/header.css'));
assert(output.get('/header/header.js').toString().includes('"url":"/bestiary/"'));
const report={version,baseline,build,counts,pages:pages.size,links,
  checksum:Object.fromEntries([...output].map(([file,bytes])=>[file,hash(bytes)]))};
const reportText=JSON.stringify(report,null,2)+'\n';
const release=version+'-'+build;
const dest=join(base,'builds',release);
mkdirSync(join(base,'builds'),{recursive:true});
function verify(dir){
  const files=readdirSync(dir,{recursive:true}).filter(p=>statSync(join(dir,p)).isFile());
  assert.equal(files.length,output.size);
  for(const file of files)assert.equal(hash(readFileSync(join(dir,file))),report.checksum['/'+file],file);
}
if(!existsSync(dest)){
  const tmp=mkdtempSync(join(base,'builds','.staging-'));
  for(const [name,bytes] of output){
    const target=join(tmp,'dist',name);
    mkdirSync(dirname(target),{recursive:true});
    writeFileSync(target,bytes);
  }
  verify(join(tmp,'dist'));
  writeFileSync(join(tmp,'checks.json'),reportText);
  renameSync(tmp,dest);
}
verify(join(dest,'dist'));
assert.equal(readFileSync(join(dest,'checks.json'),'utf8'),reportText);
const next=join(base,'builds','.active-'+process.pid);
writeFileSync(next,release+'\n',{flag:'wx'});
renameSync(next,join(base,'builds',pilot?'LOCAL':'CATALOG'));
console.log(release+': '+pages.size+' pages, '+links+' local links checked.');
console.log('Serve only: '+join(dest,'dist'));
