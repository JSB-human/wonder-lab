// 홈 카드의 이름을 hub-back.js 의 빠른 이동 목록으로 옮긴다. 홈 카드 이름을 바꾼 뒤 실행한다.
//
//   node tools/names.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const html = readFileSync(join(root, 'index.html'), 'utf8');
const text = (s) => s.replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/&quot;/g, '"').trim();
const names = {};
for (const [, slug, body] of html.matchAll(/<a class="tile[^>]*data-slug="([a-z0-9-]+)"[^>]*>([\s\S]*?)<\/a>/g)) {
  names[slug] = text(body.match(/class="tile__title"[^>]*>([\s\S]*?)<\/h2>/)[1]);
}
const file = join(root, 'hub-back.js');
const js = readFileSync(file, 'utf8');
const slugs = [...js.match(/const SLUGS = \[([\s\S]*?)\];/)[1].matchAll(/'([a-z0-9-]+)'/g)].map((m) => m[1]);
const missing = slugs.filter((s) => !names[s]).concat(Object.keys(names).filter((s) => !slugs.includes(s)));
if (missing.length) { console.error('홈 카드와 목록이 맞지 않아요:', missing.join(', ')); process.exit(1); }
const lines = slugs.map((s) => `    '${s}': ${JSON.stringify(names[s])}`).join(',\n');
const next = js.replace(/\/\* names:start[\s\S]*?names:end \*\//, `/* names:start (tools/names.mjs가 생성) */\n  const NAMES = {\n${lines}\n  };\n  /* names:end */`);
if (!next.includes(lines)) { console.error('hub-back.js 에 names 표시가 없어요'); process.exit(1); }
writeFileSync(file, next);
console.log(`이름 ${slugs.length}개를 옮겼어요.`);
