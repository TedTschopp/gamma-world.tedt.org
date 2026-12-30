// Serve only files in a local candidate's manifest, never the checkout or package.
import {createServer} from 'node:http';
import {readFileSync} from 'node:fs';
import {dirname,extname,join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
const dir=join(dirname(fileURLToPath(import.meta.url)),'builds');
const pilot=process.argv.includes('--pilot');
const port=Number(process.argv.slice(2).find(a=>/^\d+$/.test(a))||(pilot?8436:8437));
const pointer=pilot?'LOCAL':'CATALOG';
let active,checksum;
const types={'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript',
  '.svg':'image/svg+xml','.webp':'image/webp','.png':'image/png','.woff2':'font/woff2','.ttf':'font/ttf','.txt':'text/plain'};
const server=createServer((req,res)=>{
  try{
    const selected=readFileSync(join(dir,pointer),'utf8').trim();
    if(!/^(?:sample|catalog)-v1-[0-9a-f]{12}-[0-9a-f]{12}$/.test(selected)||selected.startsWith('sample-')!==pilot)throw Error();
    const root=join(dir,selected);
    if(active!==selected){
      checksum=JSON.parse(readFileSync(join(root,'checks.json'))).checksum;
      active=selected;
    }
    let path=new URL(req.url,'http://127.0.0.1').pathname;
    if(path.endsWith('/'))path+='index.html';
    if(!['GET','HEAD'].includes(req.method)||!Object.hasOwn(checksum,path))throw Error();
    const body=readFileSync(join(root,'dist',path));
    if(createHash('sha256').update(body).digest('hex')!==checksum[path])throw Error();
    res.writeHead(200,{'Content-Type':types[extname(path)],'Cache-Control':'no-store',
      'X-Robots-Tag':'noindex, nofollow','Content-Security-Policy':"default-src 'self'; img-src 'self' data:; base-uri 'none'; form-action 'self'; connect-src 'none'"});
    res.end(body);
  }catch{res.writeHead(404);res.end('Not in this local edition.')}
});
server.listen(port,'127.0.0.1',()=>console.log('Local: http://127.0.0.1:'+server.address().port+'/bestiary/'));
