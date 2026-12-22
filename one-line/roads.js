/* 마을 길: 점(교차로)과 선(길). 모든 길을 한 번씩만 지나는 순서(오일러 경로)를 다룬다.
 * E: [a, b, bend, one]  bend는 휘는 정도, one이 1이면 a에서 b로만 갈 수 있는 외길 */
const rng = (seed) => { let s = seed >>> 0; return () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
export const adj = (g) => g.adj ??= g.V.map((_, v) => g.E.flatMap(([a, b, , one], i) => [...(a === v ? [[i, b]] : []), ...(b === v && !one ? [[i, a]] : [])]));
export const degree = (g, used = []) => { const d = g.V.map(() => 0); g.E.forEach(([a, b], i) => { if (!used[i]) { d[a]++; d[b]++; } }); return d; };
/** at에서 출발해 아직 안 지난 길을 모두 한 번씩 지나는 순서. 없으면 null. 막힌 상태는 기억해 두고 다시 보지 않는다. */
export function trail(g, at, used = []) {
  const A = adj(g), m0 = g.E.reduce((m, _, i) => (used[i] ? m : m | (1 << i)), 0), dead = new Set(), out = [];
  const go = (v, m) => { if (!m) return true; const k = v * 1e9 + (m >>> 0); if (dead.has(k)) return false; for (const [i, w] of A[v]) if (m >>> i & 1) { out.push(i); if (go(w, m & ~(1 << i))) return true; out.pop(); } dead.add(k); return false; };
  return go(at, m0) ? out : null;
}
export const starts = (g) => g.V.map((_, v) => v).filter((v) => trail(g, v));
/** 아무 길이나 고르며 갔을 때 끝까지 가는 비율 (난이도 가늠용) */
export function luck(g, R, n = 300) { const A = adj(g); let ok = 0; for (let k = 0; k < n; k++) { let v = Math.floor(R() * g.V.length); const u = []; let c = 0; for (;;) { const o = A[v].filter(([i]) => !u[i]); if (!o.length) break; const [i, w] = o[Math.floor(R() * o.length)]; u[i] = 1; c++; v = w; } if (c === g.E.length) ok++; } return ok / n; }

const HAND = [
  { V: [[.12, .5], [.5, .14], [.88, .5], [.5, .86]], E: [[0, 1], [1, 2], [2, 3], [3, 0], [1, 3]] },
  { V: [[.16, .4], [.84, .4], [.84, .92], [.16, .92], [.5, .06], [.5, .66]], E: [[0, 1], [1, 2], [2, 3], [3, 0], [0, 4], [1, 4], [0, 5], [1, 5], [2, 5], [3, 5]] },
  { V: [[.5, .06], [.95, .38], [.78, .92], [.22, .92], [.05, .38], [.61, .36], [.68, .57], [.5, .7], [.32, .57], [.39, .36]], E: [[0, 5], [5, 1], [1, 6], [6, 2], [2, 7], [7, 3], [3, 8], [8, 4], [4, 9], [9, 0], [5, 6], [6, 7], [7, 8], [8, 9], [9, 5]] }
];
/** 격자 위를 한 붓으로 걸어 만든 마을. 걸은 순서가 곧 답이라 언제나 풀린다. */
export function build({ seed, c, r, len, one = 0, twice = 0 }) {
  let best = null;
  for (let t = 0; t < 60; t++) {
    const R = rng(seed * 1009 + t), V = [], L = [], at = (x, y) => y * c + x; for (let y = 0; y < r; y++) for (let x = 0; x < c; x++) V.push([(x + .5 + (R() - .5) * .34) / c, (y + .5 + (R() - .5) * .34) / r]);
    for (let y = 0; y < r; y++) for (let x = 0; x < c; x++) { if (x < c - 1) L.push([at(x, y), at(x + 1, y)]); if (y < r - 1) L.push([at(x, y), at(x, y + 1)]); if (x < c - 1 && y < r - 1 && R() < .72) L.push(R() < .5 ? [at(x, y), at(x + 1, y + 1)] : [at(x + 1, y), at(x, y + 1)]); }
    const use = L.map(() => 0), E = []; let v = Math.floor(R() * V.length), dbl = twice;
    while (E.length < len) { const o = L.map((e, i) => [i, e[0] === v ? e[1] : e[1] === v ? e[0] : -1]).filter(([i, w]) => w >= 0 && (!use[i] || (use[i] === 1 && dbl > 0 && E.length && E.at(-1)[3] !== i && R() < .4))); if (!o.length) break; const [i, w] = o[Math.floor(R() * o.length)]; if (use[i]) dbl--; use[i]++; E.push([v, w, 0, i]); v = w; }
    if (E.length < len || dbl) continue; const seen = {}; for (const e of E) { const k = e[3]; (seen[k] ??= []).push(e); }
    for (const k in seen) { const q = seen[k]; if (q.length === 2) { const same = q[0][0] === q[1][0]; q[0][2] = .2; q[1][2] = same ? -.2 : .2; } else q[0][2] = (R() - .5) * .12; } E.forEach((e) => { e[3] = 0; }); for (let k = 0; k < one; k++) E[Math.floor((k + .3 + R() * .5) * E.length / one)][3] = 1;
    const map = [...new Set(E.flatMap((e) => [e[0], e[1]]))].sort((a, b) => a - b), g = { V: map.map((i) => V[i]), E: E.map((e) => [map.indexOf(e[0]), map.indexOf(e[1]), e[2], e[3]]).sort((a, b) => a[0] - b[0] || a[1] - b[1]) };
    const xs = g.V.map((p) => p[0]), ys = g.V.map((p) => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys); if (x1 - x0 < .5 || y1 - y0 < .5) continue; g.V = g.V.map(([x, y]) => [.05 + (x - x0) / (x1 - x0) * .9, .06 + (y - y0) / (y1 - y0) * .88]);
    const q = luck(g, rng(5), 160); if (!best || q < best.q) best = { q, g }; if (t > 24 && best) break;
  }
  return best.g;
}
const GEN = [
  { seed: 3, c: 3, r: 3, len: 9 }, { seed: 4, c: 3, r: 3, len: 11 }, { seed: 6, c: 3, r: 3, len: 12, one: 2 }, { seed: 9, c: 3, r: 4, len: 14 }, { seed: 12, c: 3, r: 4, len: 14, one: 3 }, { seed: 14, c: 3, r: 3, len: 12, twice: 1 }, { seed: 17, c: 3, r: 4, len: 16 },
  { seed: 18, c: 4, r: 4, len: 18 }, { seed: 21, c: 3, r: 4, len: 16, twice: 2 }, { seed: 25, c: 4, r: 4, len: 20, one: 3 }, { seed: 26, c: 4, r: 4, len: 22 }, { seed: 31, c: 4, r: 4, len: 22, twice: 2 }, { seed: 33, c: 4, r: 4, len: 24, one: 4 }, { seed: 35, c: 4, r: 5, len: 26 }, { seed: 38, c: 4, r: 5, len: 27, one: 4, twice: 2 }
];
export const COUNT = HAND.length + GEN.length, made = {};
export const level = (i) => (made[i] ??= i < HAND.length ? { V: HAND[i].V, E: HAND[i].E.map((e) => [e[0], e[1], e[2] || 0, e[3] || 0]) } : build(GEN[i - HAND.length]));
export const daily = (d) => (made['d' + d] ??= build({ seed: d % 100003, c: 4, r: 4, len: 19 + d % 4, one: d % 3, twice: d % 2 }));
