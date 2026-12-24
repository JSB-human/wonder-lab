// 첫 터치에 화면이 멈칫하는지 잰다: 폰 크기, 6배 느린 컴퓨터 조건. 150ms 넘는 프레임은 고친다.
//
//   node tools/first-tap.mjs <slug ...>      한 번에 두세 개씩 (여럿을 함께 돌리면 서로 느려진다)
import { readFileSync, existsSync } from 'node:fs';
import { createServer } from 'node:http';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const T={html:'text/html; charset=utf-8',js:'text/javascript',css:'text/css',svg:'image/svg+xml',webp:'image/webp',json:'application/json'};
const sv=createServer((q,r)=>{let p=decodeURIComponent(new URL(q.url,'http://x').pathname);if(p.endsWith('/'))p+='index.html';const f=ROOT+p;if(!existsSync(f)){r.writeHead(404);return r.end();}r.writeHead(200,{'content-type':T[f.split('.').pop()]||'application/octet-stream'});r.end(readFileSync(f));});
await new Promise(r=>sv.listen(0,'127.0.0.1',r));const B=`http://127.0.0.1:${sv.address().port}`;
let b;for(let k=0;k<4&&!b;k++)b=await chromium.launch({channel:'chrome',args:['--enable-gpu','--use-angle=d3d11','--ignore-gpu-blocklist','--mute-audio']}).catch(()=>new Promise(r=>setTimeout(r,2500)).then(()=>null));
await Promise.all(process.argv.slice(2).map(async s=>{const x=await b.newContext({viewport:{width:390,height:664},isMobile:true,hasTouch:true,deviceScaleFactor:3});const p=await x.newPage();await p.goto(B+'/'+s+'/');await p.waitForTimeout(1500);const c=await x.newCDPSession(p);await c.send('Emulation.setCPUThrottlingRate',{rate:6});await c.send('Profiler.enable');await c.send('Profiler.setSamplingInterval',{interval:500});await c.send('Profiler.start');
await p.evaluate(()=>{window.__f=[];let l=performance.now();const f=t=>{if(t-l>45)window.__f.push([Math.round(t),Math.round(t-l)]);l=t;requestAnimationFrame(f)};requestAnimationFrame(f)});await p.touchscreen.tap(195,300);await p.waitForTimeout(2200);
const {profile:P}=await c.send('Profiler.stop');const self={},tot={};const by=new Map(P.nodes.map(n=>[n.id,n]));const par=new Map();P.nodes.forEach(n=>(n.children||[]).forEach(k=>par.set(k,n.id)));P.samples.forEach((id,i)=>{const d=P.timeDeltas[i]/1000;const nm=n=>`${n.callFrame.functionName||'(익명)'}@${n.callFrame.url.split('/').slice(-2).join('/')}:${n.callFrame.lineNumber+1}`;self[nm(by.get(id))]=(self[nm(by.get(id))]||0)+d;const seen=new Set();for(let k=id;k;k=par.get(k)){const q=nm(by.get(k));if(!seen.has(q)){seen.add(q);tot[q]=(tot[q]||0)+d;}}});
const top=o=>Object.entries(o).filter(([k])=>!/\((idle|program|root)\)/.test(k)).sort((a,b)=>b[1]-a[1]).slice(0,9).map(([k,v])=>k+' '+Math.round(v)).join('\n   ');console.log('== '+s,'긴 프레임',JSON.stringify(await p.evaluate(()=>window.__f)),'\n 자기:\n   '+top(self)+'\n 합계:\n   '+top(tot));await x.close();}));
await b.close();sv.close();
