/* 네 가지 규칙과 끝까지 읽은 수. 값은 둘 차례인 쪽 기준: 1 이김, 0 비김, -1 짐. n 은 끝나기까지 남은 수.
   판은 b[9] (0 빈칸, 1 고리, 2 막대), q 는 놓인 순서, turn 은 0(고리 쪽) 또는 1(막대 쪽). */
export const LINES = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
export const RULES = ['basic', 'fade', 'wild', 'misere'];
export const start = (turn = 0) => ({ b: Array(9).fill(0), q: [[], []], turn, end: null });
export const lineOf = (b) => LINES.find(([a, c, d]) => b[a] && b[a] === b[c] && b[a] === b[d]) || null;
export function moves(s, rule) { if (s.end) return []; const o = []; for (let c = 0; c < 9; c++) if (!s.b[c]) { if (rule === 'wild') o.push({ c, p: 1 }, { c, p: 2 }); else o.push({ c, p: s.turn + 1 }); } return o; }
export function apply(s, m, rule) {
  const b = s.b.slice(), q = [s.q[0].slice(), s.q[1].slice()]; let gone = -1; if (rule === 'fade' && q[s.turn].length === 3) { gone = q[s.turn].shift(); b[gone] = 0; } b[m.c] = m.p; q[s.turn].push(m.c);
  const line = lineOf(b), end = line ? { win: rule === 'misere' ? 1 - s.turn : s.turn, line } : rule !== 'fade' && b.every(Boolean) ? { win: -1, line: null } : null; return { b, q, turn: 1 - s.turn, end, gone };
}
const pack = (q) => q.reduce((a, c) => a * 10 + c + 1, 0), keyF = (s) => (pack(s.q[0]) * 1000 + pack(s.q[1])) * 2 + s.turn, keyB = (s) => s.b.reduce((a, c) => a * 3 + c, 0) * 2 + s.turn;
const book = {};
function solve(rule) { // 판이 되풀이되지 않는 규칙은 끝까지 내려가며 읽는다
  const T = new Map(); const go = (s) => { const k = keyB(s); let r = T.get(k); if (r) return r; r = { v: -2, n: 0 }; for (const m of moves(s, rule)) { const t = apply(s, m, rule), x = t.end ? { v: t.end.win < 0 ? 0 : t.end.win === s.turn ? 1 : -1, n: 1 } : (({ v, n }) => ({ v: -v || 0, n: n + 1 }))(go(t)); if (better(x, r)) r = x; } T.set(k, r); return r; }; go(start(0)); go(start(1)); return (s) => go(s);
}
export const better = (a, b) => a.v !== b.v ? a.v > b.v : a.v > 0 ? a.n < b.n : a.n > b.n;
function solveFade() { // 되풀이될 수 있는 규칙은 끝난 판에서 거꾸로 거슬러 올라가며 읽는다
  const V = new Int8Array(2e6), N = new Uint8Array(2e6), left = new Uint8Array(2e6), seen = new Uint8Array(2e6), from = new Map(), q = [], all = [start(0), start(1)]; for (const s of all) seen[keyF(s)] = 1;
  for (let i = 0; i < all.length; i++) { const s = all[i], k = keyF(s); for (const m of moves(s, 'fade')) { const t = apply(s, m, 'fade'); if (t.end) { if (!V[k]) { V[k] = 1; N[k] = 1; q.push(k); } continue; } const j = keyF(t); left[k]++; let f = from.get(j); if (!f) from.set(j, f = []); f.push(k); if (!seen[j]) { seen[j] = 1; all.push(t); } } }
  for (let i = 0; i < q.length; i++) { const k = q[i]; for (const p of from.get(k) || []) { if (V[p]) continue; if (V[k] < 0) { V[p] = 1; N[p] = N[k] + 1; q.push(p); } else if (--left[p] === 0) { V[p] = -1; N[p] = N[k] + 1; q.push(p); } } } const f = (s) => { const k = keyF(s); return { v: V[k], n: N[k] }; }; f.count = all.length; return f;
}
export const value = (s, rule) => (book[rule] ??= rule === 'fade' ? solveFade() : solve(rule))(s);
/** 둘 수 있는 자리마다 값을 붙인다. */
export const rate = (s, rule) => moves(s, rule).map((m) => { const t = apply(s, m, rule); if (t.end) return { ...m, v: t.end.win < 0 ? 0 : t.end.win === s.turn ? 1 : -1, n: 1 }; const r = value(t, rule); return { ...m, v: -r.v || 0, n: r.n + 1 }; });
export const best = (r) => r.reduce((a, b) => (better(b, a) ? b : a));
/** 상대가 둘 수. slip 은 아무 데나 두는 비율. 부엉이(0)는 늘 가장 좋은 수를 두고, 값이 같으면 사람이 틀리기 쉬운 쪽을 고른다. */
export function think(s, rule, slip, R = Math.random) {
  const r = rate(s, rule); if (R() < slip) return r[Math.floor(R() * r.length)]; const top = Math.max(...r.map((m) => m.v)); let o = r.filter((m) => m.v === top); if (top) { const n = top > 0 ? Math.min(...o.map((m) => m.n)) : Math.max(...o.map((m) => m.n)); o = o.filter((m) => m.n === n); } if (o.length > 1) { const t = o.map((m) => { const u = apply(s, m, rule); if (u.end) return 0; const k = rate(u, rule), b = best(k).v; return k.filter((x) => x.v < b).length / k.length; }), h = Math.max(...t); o = o.filter((_, i) => t[i] > h - .13); } return o[Math.floor(R() * o.length)];
}
