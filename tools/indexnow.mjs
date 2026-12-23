// 새로 생기거나 바뀐 페이지를 IndexNow로 검색엔진(네이버·빙 등)에 알린다. 배포한 다음에 실행한다.
//
//   node tools/indexnow.mjs                 보낼 주소만 보여 준다
//   node tools/indexnow.mjs --send          실제 사이트맵의 모든 주소를 보낸다
//   node tools/indexnow.mjs --send 2048-neon kalimba    적은 실험과 첫 화면만 보낸다 (바뀐 것만 보내는 편이 좋다)
//
// 저장소 맨 위의 <열쇠>.txt가 이 사이트 주인임을 보여 주는 공개 파일이다. 지우면 보낼 수 없다.
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..'), SITE = 'https://lab.jsbean.art', args = process.argv.slice(2);
const key = readdirSync(root).map((f) => f.match(/^([0-9a-f]{32})\.txt$/)?.[1]).find((k) => k && readFileSync(join(root, `${k}.txt`), 'utf8').trim() === k);
if (!key) { console.error('열쇠 파일이 없어요.'); process.exit(1); }
// fetch 직후 process.exit를 부르면 윈도우에서 오류가 나서 return으로 끝낸다
await (async () => {
  const live = await fetch(`${SITE}/${key}.txt`, { cache: 'no-store' });
  if (!live.ok || (await live.text()).trim() !== key) { console.error('실제 사이트에 열쇠 파일이 아직 없어요. 먼저 배포해 주세요.'); process.exitCode = 1; return; }
  const all = [...(await (await fetch(`${SITE}/sitemap.xml`, { cache: 'no-store' })).text()).matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => m[1]);
  const only = args.filter((a) => a !== '--send'), urls = only.length ? all.filter((u) => u === `${SITE}/` || only.some((s) => u === `${SITE}/${s}/`)) : all;
  if (!urls.length || (only.length && urls.length !== only.length + 1)) { console.error('사이트맵에 없는 이름이 있어요.'); process.exitCode = 1; return; }
  if (!args.includes('--send')) { console.log(`${urls.join('\n')}\n${urls.length}개. 보내려면 --send를 붙이세요.`); return; }
  const res = await fetch('https://api.indexnow.org/indexnow', { method: 'POST', headers: { 'content-type': 'application/json; charset=utf-8' }, body: JSON.stringify({ host: new URL(SITE).host, key, keyLocation: `${SITE}/${key}.txt`, urlList: urls }) });
  console.log(`${urls.length}개를 보냈어요. 응답 ${res.status} ${await res.text()}`);
  if (res.status !== 200 && res.status !== 202) process.exitCode = 1; // 202는 열쇠 확인을 기다리는 중이라는 뜻
})();
