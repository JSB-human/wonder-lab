// 실험마다 "이 실험 이야기" 글, 비슷한 실험 링크, 검색용 구조화 데이터를 넣는다.
//
//   node tools/story.mjs           story.json의 내용을 100개 페이지에 다시 쓴다 (여러 번 돌려도 같다)
//   node tools/story.mjs --check   페이지가 story.json과 맞는지만 본다
//
// 글은 tools/story.json에서 고친다. kind: 평범한 이름, do: 해 볼 것, why: 원리나 규칙, how: 조작법, near: 비슷한 실험 셋.
// 글은 메뉴(☰)의 '이 실험 이야기'에서 열린다(hub-back.js). 실제 동작이 바뀌면 글도 같이 고친다.
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..'), SITE = 'https://lab.jsbean.art', check = process.argv.includes('--check');
const hub = readFileSync(join(root, 'index.html'), 'utf8'), story = JSON.parse(readFileSync(join(root, 'tools/story.json'), 'utf8'));
const unesc = (s) => s.replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const names = {}; for (const [, slug, body] of hub.matchAll(/<a class="tile[^>]*data-slug="([a-z0-9-]+)"[^>]*>([\s\S]*?)<\/a>/g)) names[slug] = unesc(body.match(/class="tile__title"[^>]*>([\s\S]*?)<\/h2>/)[1].trim());
const cats = Object.fromEntries([...hub.match(/const CAT_MAP = \{([\s\S]*?)\};/)[1].matchAll(/'?([a-z0-9-]+)'?\s*:\s*'(\w+)'/g)].map((m) => [m[1], m[2]]));
const APP = { game: 'GameApplication', art: 'MultimediaApplication' };
const slugs = Object.keys(names), wrong = [];
for (const s of slugs) {
  const t = story[s]; if (!t || !t.kind || !t.do || !t.why || !t.how) { wrong.push(`${s}: 글이 비었어요`); continue; }
  if (!Array.isArray(t.near) || t.near.length !== 3 || new Set(t.near).size !== 3 || t.near.some((n) => !names[n] || n === s)) wrong.push(`${s}: 비슷한 실험 셋을 확인해 주세요`);
}
for (const s of Object.keys(story)) if (!names[s]) wrong.push(`${s}: 첫 화면에 없는 실험이에요`);
if (wrong.length) { console.error(wrong.join('\n')); process.exit(1); }

let changed = 0;
for (const s of slugs) {
  const file = join(root, s, 'index.html'), before = readFileSync(file, 'utf8'), nl = before.includes('\r\n') ? '\r\n' : '\n', t = story[s];
  let html = before.replace(/[ \t]*<!-- wl:ld[\s\S]*?<!-- \/wl:ld -->\r?\n/, '').replace(/[ \t]*<!-- wl:story[\s\S]*?<!-- \/wl:story -->\r?\n/, '');
  const url = `${SITE}/${s}/`, h1 = unesc(html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/)[1].replace(/<br\s*\/?>/g, ' ').replace(/<[^>]+>/g, '')).replace(/\s+/g, ' ').trim();
  const desc = unesc(html.match(/<meta name="description" content="([^"]*)"/)[1]), image = html.match(/property="og:image" content="([^"]*)"/)[1];
  const ld = { '@context': 'https://schema.org', '@graph': [
    { '@type': 'WebApplication', '@id': `${url}#app`, name: names[s], alternateName: [...new Set([h1, t.kind])].filter((n) => n !== names[s]), description: desc, url, image, inLanguage: 'ko', applicationCategory: APP[cats[s]] || 'EducationalApplication', operatingSystem: 'Any', browserRequirements: 'JavaScript', isAccessibleForFree: true, isPartOf: { '@type': 'WebSite', name: '이상한 실험실', url: `${SITE}/` } },
    { '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 1, name: '이상한 실험실', item: `${SITE}/` }, { '@type': 'ListItem', position: 2, name: names[s], item: url }] },
  ] };
  const head = `  <!-- wl:ld (tools/story.mjs가 생성) -->${nl}  <script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>${nl}  <!-- /wl:ld -->${nl}`;
  const body = ['  <!-- wl:story (tools/story.mjs가 생성, 글은 tools/story.json) -->', '  <div id="wl-story" class="wl-story" lang="ko" hidden>', `    <p class="wl-story__kind">${esc(t.kind)}</p>`, `    <p>${esc(t.do)}</p>`, '    <h2>원리와 규칙</h2>', `    <p>${esc(t.why)}</p>`, '    <h2>조작</h2>', `    <p>${esc(t.how)}</p>`, '    <h2>비슷한 실험</h2>', `    <ul>${t.near.map((n) => `<li><a href="../${n}/">${esc(names[n])}</a></li>`).join('')}</ul>`, '  </div>', '  <!-- /wl:story -->', ''].join(nl);
  const at = html.search(/[ \t]*<script[^>]*src="\.\.\/hub-back\.js"/);
  if (at < 0 || !html.includes('</head>')) { console.error(`${s}: 넣을 자리를 찾지 못했어요`); process.exit(1); }
  html = (html.slice(0, at) + body + html.slice(at)).replace(/[ \t]*(<!-- wl:preload|<\/head>)/, (m) => head + m); // 미리 받기 묶음(tools/preload.mjs)이 늘 맨 끝에 있게 그 앞에 넣는다
  if (html !== before) { changed++; if (!check) writeFileSync(file, html); }
}
console.log(check ? `${slugs.length}개 가운데 ${changed}개가 story.json과 달라요.` : `${slugs.length}개 가운데 ${changed}개를 고쳤어요.`);
if (check && changed) process.exit(1);
