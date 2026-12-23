// 처음 온 기기처럼 셰이더 저장분 없이 열어, 화면이 0.25초 넘게 굳는 구간을 잰다
//   node cold.mjs <slug…>
import { chromium } from 'playwright-core'; import { pathToFileURL, fileURLToPath } from 'url'; import path from 'path';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const q=process.argv.slice(2),out=[];
await Promise.all([0,1].map(async()=>{for(let s;s=q.shift();){const b=await chromium.launch({channel:'chrome',args:['--allow-file-access-from-files','--mute-audio','--enable-gpu','--use-angle=d3d11','--disable-gpu-shader-disk-cache','--disable-gpu-program-cache']});const p=await b.newPage({viewport:{width:1280,height:800}});await p.addInitScript(()=>{window.__b=[];let l=performance.now();const f=()=>{const n=performance.now();if(n-l>250)__b.push([Math.round(l),Math.round(n-l)]);l=n;requestAnimationFrame(f)};requestAnimationFrame(f)});
try{await p.goto(pathToFileURL(path.join(ROOT, s, 'index.html')).href,{waitUntil:'commit',timeout:30000});await p.waitForTimeout(4500);const r=await p.evaluate(()=>__b);out.push([s,Math.max(0,...r.map(x=>x[1])),r.map(x=>x.join('+')).join(' ')])}catch(e){out.push([s,99999,e.message.slice(0,60)])}await b.close()}}));
out.sort((a,b)=>b[1]-a[1]).forEach(o=>console.log(o.join('  ')));
