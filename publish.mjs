// Produce only the static pages and their assets, never the repository.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFileSync,existsSync,cpSync} from 'node:fs';
import {createHash} from 'node:crypto';
const read=p=>readFileSync(p,'utf8');
const meta=JSON.parse(read('release.json'));
assert(meta.id===process.env.EXPECTED&&/^catalog-v1-[0-9a-f]{12}-[0-9a-f]{12}$/.test(meta.id),'Select the exact catalog build in release.json.');
assert(!existsSync('site'),'Use a clean build directory.');
execFileSync(process.execPath,['build.mjs','--publish'],{stdio:'inherit'});
assert.equal(read('builds/CATALOG').trim(),meta.id);
const dir='builds/'+meta.id;
const checks=read(dir+'/checks.json');
assert.equal(createHash('sha256').update(checks).digest('hex'),meta.report,'Rendered files differ from validated release');
cpSync(dir+'/dist','site',{recursive:true,errorOnExist:true,force:false});
console.log('Verified '+Object.keys(JSON.parse(checks).checksum).length+' files for '+meta.id);
