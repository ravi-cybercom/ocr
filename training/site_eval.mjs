// Reads page pictures through the real site and saves the text and how sure the reader was of each word.
// usage: node site_eval.mjs OUT gu|hi|sa|mix DIR page1 page2 ...   (needs: npm i @sparticuz/chromium playwright-core)
import chromium from '@sparticuz/chromium';
import { chromium as pw } from 'playwright-core';
import http from 'http'; import fs from 'fs'; import path from 'path';
const T={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.wasm':'application/wasm','.gz':'application/gzip'};
async function serve(root){const s=http.createServer((q,r)=>{let p=path.join(root,decodeURIComponent(q.url.split('?')[0]));if(p.endsWith('/'))p+='index.html';fs.readFile(p,(e,b)=>{if(e){r.writeHead(404);return r.end()}r.writeHead(200,{'content-type':T[path.extname(p)]||'application/octet-stream'});r.end(b)})});await new Promise(o=>s.listen(0,o));return [s,`http://localhost:${s.address().port}/`]}
async function browser(){const e=await chromium.executablePath();return pw.launch({executablePath:e,args:['--no-sandbox','--disable-gpu','--headless=new'],headless:true})}
const [out,lang,dir,...files]=process.argv.slice(2); fs.mkdirSync(out,{recursive:true});
const [s,u]=await serve(new URL('..', import.meta.url).pathname); const [s2,u2]=await serve(dir); const b=await browser(); const p=await b.newPage(); await p.goto(u);
await p.evaluate(l=>Ocr.open(l,4),lang); const t=Date.now();
await Promise.all(files.map(async f=>{const d=fs.readFileSync(`${dir}/${f}.png`).toString('base64');
 const r=await p.evaluate(async d=>{const i=new Image(); i.src='data:image/png;base64,'+d; await i.decode(); const c=document.createElement('canvas'); c.width=i.width;c.height=i.height; c.getContext('2d').drawImage(i,0,0); return Ocr.read(c)},d);
 fs.writeFileSync(`${out}/${f}.json`,JSON.stringify(r.lines)); fs.writeFileSync(`${out}/${f}.txt`,r.lines.map(l=>l.words.map(w=>w.text).join(' ')).join('\n'))}));
console.log(files.length,'pages',Date.now()-t,'ms'); await b.close(); s.close(); s2.close();
