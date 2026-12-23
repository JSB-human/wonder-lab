// 3D 실험이 쓰는 모듈을 HTML에서 미리 받게 한다(느린 인터넷에서 차례로 기다리던 것을 한꺼번에 받는다).
// three.js를 안 쓰는 실험은 재 보니 이득이 없고 첫 화면만 조금 늦어져서 넣지 않는다.
//
//   node tools/preload.mjs          각 <slug>/index.html 의 wl:preload 묶음을 다시 만든다
//   node tools/preload.mjs --check  바뀔 것이 있으면 알려만 주고 실패로 끝낸다
//
// app.js 의 정적 import 만 따라간다. 필요할 때 받는 import() (물리 엔진 등)는 넣지 않는다.
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..'), check = process.argv.includes('--check');
let changed = 0, pages = 0;
for (const d of readdirSync(root, { withFileTypes: true })) {
  const page = join(root, d.name, 'index.html');
  if (!d.isDirectory() || d.name === 'tools' || !existsSync(page)) continue;
  const html = readFileSync(page, 'utf8'), entry = html.match(/<script type="module" src="([^"?]+)/)?.[1];
  if (!entry) continue;
  const seen = new Set(), walk = (file) => {
    if (seen.has(file)) return; seen.add(file);
    for (const m of readFileSync(file, 'utf8').matchAll(/(?:^|[;\n])\s*(?:import|export)\b[^'"();]*?(?:from\s*)?['"](\.[^'"]+)['"]/g)) walk(resolve(dirname(file), m[1]));
  };
  walk(resolve(root, d.name, entry));
  const eol = html.includes('\r\n') ? '\r\n' : '\n';
  const block = ['<!-- wl:preload (tools/preload.mjs가 생성) -->', ...[...seen].map((f) => `<link rel="modulepreload" href="${relative(join(root, d.name), f).split(sep).join('/')}"${/three\.js$/.test(f) ? ' fetchpriority="low"' : ''}>`), '<!-- /wl:preload -->'].join(eol);
  const bare = html.replace(/<!-- wl:preload[\s\S]*?<!-- \/wl:preload -->\r?\n/, '');
  // 스타일이 먼저 도착해 첫 화면이 늦지 않게 </head> 바로 앞에, 큰 3D 라이브러리는 낮은 순위로 둔다
  const big = [...seen].some((f) => /three\.js$/.test(f)), next = big ? bare.replace(/<\/head>/, (m) => block + eol + m) : bare;
  if (big && next === bare) { console.error(`${d.name}: </head>가 없어요`); process.exitCode = 1; continue; }
  if (big) pages++;
  if (next !== html) { changed++; if (!check) writeFileSync(page, next); }
}
console.log(`${pages}개 가운데 ${changed}개가 ${check ? '달라요' : '바뀌었어요'}.`);
if (check && changed) process.exitCode = 1;
