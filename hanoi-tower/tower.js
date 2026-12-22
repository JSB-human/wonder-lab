/* 하노이 규칙과 최소 횟수. 상태는 떡마다 놓인 상의 번호(0이 가장 작은 떡)로 적는다. */
export const ORDERS = [
  { n: 3, pegs: 3, kind: 'base', name: '세 단 떡' }, { n: 4, pegs: 3, kind: 'base', name: '네 단 떡' }, { n: 4, pegs: 3, kind: 'mess', seed: 5, name: '흩어진 네 단' }, { n: 5, pegs: 3, kind: 'base', name: '다섯 단 떡' },
  { n: 5, pegs: 4, kind: 'base', name: '상 넷, 다섯 단' }, { n: 3, pegs: 3, kind: 'side', name: '옆 상으로, 세 단' }, { n: 6, pegs: 3, kind: 'mess', seed: 8, name: '흩어진 여섯 단' }, { n: 6, pegs: 3, kind: 'base', name: '여섯 단 떡' },
  { n: 6, pegs: 4, kind: 'base', name: '상 넷, 여섯 단' }, { n: 4, pegs: 3, kind: 'side', name: '옆 상으로, 네 단' }, { n: 7, pegs: 4, kind: 'base', name: '상 넷, 일곱 단' }, { n: 7, pegs: 3, kind: 'base', name: '일곱 단 떡' }
];
export const encode = (s, P) => s.reduceRight((a, p) => a * P + p, 0);
export const top = (s, p) => s.indexOf(p);
export function can(o, s, a, b) { if (a === b || b < 0 || b >= o.pegs) return false; const d = top(s, a); if (d < 0) return false; if (o.kind === 'side' && Math.abs(a - b) !== 1) return false; const e = top(s, b); return e < 0 || e > d; }
export function moves(o, s) { const r = []; for (let a = 0; a < o.pegs; a++) for (let b = 0; b < o.pegs; b++) if (can(o, s, a, b)) r.push([a, b]); return r; }
export const step = (s, [a, b]) => { const t = s.slice(); t[top(s, a)] = b; return t; };
/** 손님상에 다 쌓인 상태에서 거꾸로 훑어, 모든 상태의 남은 최소 횟수를 구한다. 옮기기는 되돌릴 수 있어서 거꾸로 훑어도 같다. */
export function distances(o) { const D = new Int16Array(o.pegs ** o.n).fill(-1), g = Array(o.n).fill(o.pegs - 1); D[encode(g, o.pegs)] = 0; let q = [g]; while (q.length) { const nx = []; for (const s of q) { const d = D[encode(s, o.pegs)]; for (const m of moves(o, s)) { const t = step(s, m), k = encode(t, o.pegs); if (D[k] < 0) { D[k] = d + 1; nx.push(t); } } } q = nx; } return D; }
export function startOf(o, D) { if (o.kind !== 'mess') return Array(o.n).fill(0); // 흩어진 판은 어디서 시작해도 순서가 맞고, 충분히 먼 상태를 고른다
  let best = null, s = o.seed * 7919; for (let k = 0; k < 40; k++) { const t = Array.from({ length: o.n }, () => (s = (s * 48271) % 2147483647) % o.pegs), d = D[encode(t, o.pegs)]; if (t[o.n - 1] !== o.pegs - 1 && new Set(t).size === o.pegs && (!best || d > best.d)) best = { t, d }; } return best.t; }
export const bestMove = (o, s, D) => moves(o, s).find((m) => D[encode(step(s, m), o.pegs)] === D[encode(s, o.pegs)] - 1) || null;
