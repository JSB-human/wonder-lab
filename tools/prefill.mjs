// 스크립트가 나중에 채우는 빈 칸(글, 버튼)을 첫 화면 모습 그대로 HTML에 넣는다.
// 느린 인터넷에서 글이 늦게 뜨거나 화면이 밀리는 것을 막는다. 여러 번 열어 늘 같은 칸만 넣고,
// 넣은 뒤 다시 열어 스크립트가 끝낸 모습이 전과 같은지 확인한다. 다르면 그 칸은 되돌린다.
//   node prefill.mjs <slug…>
import { chromium } from 'playwright-core';
import fs from 'fs'; import path from 'path'; import { fileURLToPath, pathToFileURL } from 'url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), SKIP = /^(canvas|input|select|textarea|img|i|svg|path|video|audio|iframe|br|hr|output|script|style)$/i;
const b = await chromium.launch({ channel: 'chrome', args: ['--allow-file-access-from-files', '--mute-audio', '--enable-gpu', '--use-angle=d3d11'] });
const VIEW = [[390, 844], [1280, 800], [390, 844]];
async function snap(url, ids, wait) {
  const out = [];
  for (const [i, [w, h]] of VIEW.entries()) {
    const c = await b.newContext({ viewport: { width: w, height: h }, hasTouch: w < 500, isMobile: w < 500 }), p = await c.newPage();
    await p.goto(url); await p.waitForTimeout(wait + i * 350);
    out.push(await p.evaluate((ids) => Object.fromEntries(ids.map((id) => { const e = document.getElementById(id); return [id, e && [e.innerHTML, e.checkVisibility()]]; })), ids)); await c.close();
  }
  return out;
}
const q = process.argv.slice(2);
await Promise.all(Array.from({ length: 4 }, async () => { for (let s; (s = q.shift());) {
  const file = path.join(ROOT, s, 'index.html'), old = fs.readFileSync(file, 'utf8'), url = pathToFileURL(file).href, re = /<(\w+)([^>]*?\bid="([^"]+)"[^>]*)><\/\1>/g;
  const ids = [...old.matchAll(re)].filter((m) => !SKIP.test(m[1]) && !/\bhidden\b/.test(m[2])).map((m) => m[3]); if (!ids.length) { console.log(s, '빈 칸 없음'); continue; }
  const A = await snap(url, ids, 900), good = ids.filter((id) => { const v = A.map((o) => o[id]); return v.every((x) => x && x[0] === v[0][0]) && v.some((x) => x[1]) && v[0][0] && v[0][0].length < 7000; });
  const put = (list) => fs.writeFileSync(file, old.replace(re, (m, t, a, id) => (list.includes(id) ? `<${t}${a}>${A[0][id][0].replace(/\r?\n/g, ' ')}</${t}>` : m)));
  // 덧붙이기만 하는 칸은 data-pre 를 붙여 lib/kit.js 가 먼저 비우게 한다
  const put2 = (list, pre) => { put([...list, ...pre]); fs.writeFileSync(file, fs.readFileSync(file, 'utf8').replace(/<(\w+)([^>]*?\bid="([^"]+)")/g, (m, t, a, id) => (pre.includes(id) ? `<${t} data-pre${a}` : m))); };
  const differ = async (list) => { const B = await snap(url, ids, 900); return list.filter((id) => !B.every((o) => o[id]?.[0] === A[0][id][0])); };
  put(good); let pre = await differ(good), ok = good.filter((x) => !pre.includes(x)), bad = [];
  if (pre.length && /lib\/kit\.js/.test(fs.readFileSync(path.join(ROOT, s, 'app.js'), 'utf8'))) { put2(ok, pre); bad = await differ(good); } else { bad = pre; }
  if (bad.length) { ok = ok.filter((x) => !bad.includes(x)); pre = pre.filter((x) => !bad.includes(x)); put2(ok, pre); }
  console.log(s, '넣음', ok.join(' ') || '없음', pre.length ? '| 비우고 채움 ' + pre.join(' ') : '', bad.length ? '| 되돌림 ' + bad.join(' ') : '');
} }));
await b.close();
