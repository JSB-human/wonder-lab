// node alchemy/validate.mjs — 레시피 무결성 검사
import { readFileSync } from 'node:fs';
const src = readFileSync(new URL('./data.js', import.meta.url), 'utf8');
const g = {}; new Function('window', src)(g);
const { START, CATS, E, R, GOALS } = g.ALCHEMY_DATA;
let bad = 0; const fail = (m) => { bad++; console.log('✗', m); };
const names = new Set(); const cats = new Set(CATS.map((c) => c.id));
for (const [n, ic, c, d] of E) { if (names.has(n)) fail('중복 원소 ' + n); names.add(n); if (!cats.has(c)) fail('분류 없음 ' + n); if (!ic || !d) fail('아이콘/설명 없음 ' + n); }
const pairs = new Map(); const produced = new Set();
for (const r of R) {
  const m = r.match(/^(.+?)\+(.+?)=(.+)$/); if (!m) { fail('형식 ' + r); continue; }
  const [, a, b, c] = m;
  for (const x of [a, b, c]) if (!names.has(x)) fail(`없는 원소 "${x}" in ${r}`);
  if (a === c || b === c) fail('자기 자신을 만듦 ' + r);
  const k = [a, b].sort().join('+');
  if (pairs.has(k)) fail(`중복 쌍 ${k} → ${pairs.get(k)} / ${c}`); pairs.set(k, c); produced.add(c);
}
for (const n of names) if (!START.includes(n) && !produced.has(n)) fail('만들 방법 없음 ' + n);
for (const n of GOALS) if (!names.has(n)) fail('목표 없음 ' + n);
// reachability + depth
const depth = new Map(START.map((s) => [s, 0])); let changed = true;
while (changed) { changed = false; for (const [k, c] of pairs) { const [a, b] = k.split('+'); if (depth.has(a) && depth.has(b)) { const d = Math.max(depth.get(a), depth.get(b)) + 1; if (!depth.has(c) || depth.get(c) > d) { depth.set(c, d); changed = true; } } } }
for (const n of names) if (!depth.has(n)) fail('도달 불가 ' + n);
const byCat = {}; for (const [n, , c] of E) byCat[c] = (byCat[c] || 0) + 1;
console.log(`원소 ${names.size}개, 레시피 ${pairs.size}개, 분류별`, byCat);
console.log('목표 깊이', GOALS.map((g2) => `${g2}:${depth.get(g2)}`).join(' '), '최대 깊이', Math.max(...depth.values()));
const unused = [...names].filter((n) => ![...pairs.keys()].some((k) => k.split('+').includes(n)));
console.log('재료로 안 쓰이는 원소(종착점)', unused.length, unused.join(', '));
process.exit(bad ? 1 : 0);
