// 폰에서 처음 여는 사람을 위한 두 가지를 페이지에 넣는다.
//
//   node tools/phone.mjs           phone.json의 내용을 페이지에 다시 쓴다 (여러 번 돌려도 같다)
//   node tools/phone.mjs --check   페이지가 phone.json과 맞는지만 본다
//
// what: 이게 뭔지 한 줄, do: 무엇을 하면 되는지, go: 단추 글자. 자기 시작 화면이 있는 게임은 넣지 않는다.
// fold: 폰에서 처음에 접어 둘 조작 칸(CSS 선택자). 오른쪽 아래 ‘조절’을 누르면 펼쳐진다(hub-back.js).
// lean: 접었을 때만 쓰는 배치 CSS. ~ 자리에 ‘접힌 화면’ 조건이 들어간다.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..'), check = process.argv.includes('--check');
const data = JSON.parse(readFileSync(join(root, 'tools/phone.json'), 'utf8')), esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
let changed = 0;
for (const [s, t] of Object.entries(data)) {
  const file = join(root, s, 'index.html');
  if (!existsSync(file) || !t.what || !t.do || !t.go) { console.error(`${s}: 페이지나 글이 없어요`); process.exit(1); }
  const before = readFileSync(file, 'utf8'), nl = before.includes('\r\n') ? '\r\n' : '\n';
  let html = before.replace(/[ \t]*<!-- wl:fold[\s\S]*?<!-- \/wl:fold -->\r?\n/, '').replace(/[ \t]*<!-- wl:intro[\s\S]*?<!-- \/wl:intro -->\r?\n/, '');
  const intro = ['  <!-- wl:intro (tools/phone.mjs가 생성, 글은 tools/phone.json) -->', `  <div id="wl-intro" class="wl-intro" role="dialog" aria-labelledby="wl-intro-t" lang="ko" hidden><b id="wl-intro-t">${esc(t.what)}</b><span>${esc(t.do)}</span><button type="button">${esc(t.go)}</button></div>`, '  <!-- /wl:intro -->', ''].join(nl);
  const at = html.search(/[ \t]*<!-- wl:story/);
  if (at < 0) { console.error(`${s}: 넣을 자리를 찾지 못했어요`); process.exit(1); }
  html = html.slice(0, at) + intro + html.slice(at);
  if (t.fold) html = html.replace(/[ \t]*(<!-- wl:ld|<!-- wl:preload|<\/head>)/, (m) => `  <!-- wl:fold (tools/phone.mjs가 생성) -->${nl}  <style id="wl-fold">@media (max-width: 760px) and (orientation: portrait) { body:not(.k-more) :is(${t.fold}) { display: none !important; }${t.lean ? ' ' + t.lean.replaceAll('~', 'body:not(.k-more)') : ''} }</style>${nl}  <!-- /wl:fold -->${nl}${m}`);
  if (html !== before) { changed++; if (!check) writeFileSync(file, html); }
}
console.log(check ? `${Object.keys(data).length}개 가운데 ${changed}개가 phone.json과 달라요.` : `${Object.keys(data).length}개 가운데 ${changed}개를 고쳤어요.`);
if (check && changed) process.exit(1);
