/* 갯벌 판: 만들기와 논리 풀이. 화면과 상관없는 계산만 둔다. */
const near = {};
export function around(W, H) {
  const k = W * 100 + H; if (near[k]) return near[k];
  return (near[k] = Array.from({ length: W * H }, (_, i) => { const x = i % W, y = (i / W) | 0, o = []; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if ((dx || dy) && x + dx >= 0 && y + dy >= 0 && x + dx < W && y + dy < H) o.push(i + dx + dy * W); return o; }));
}
export const count = (W, H, mine) => around(W, H).map((n) => n.reduce((s, j) => s + mine[j], 0));

/** 한 걸음 추론. open과 num만 보고(숨은 정보는 쓰지 않고) 확실한 칸을 찾는다. known: 1 게가 확실, 2 안전이 확실 */
export function infer(W, H, num, open, known, total) {
  const N = around(W, H), sets = [];
  for (let i = 0; i < W * H; i++) {
    if (!open[i] || !num[i]) continue; let n = num[i]; const c = [];
    for (const j of N[i]) if (!open[j]) { if (known[j] === 1) n--; else if (known[j] !== 2) c.push(j); }
    if (!c.length) continue;
    if (n === 0) return { rule: 'full', from: [i], safe: c, crab: [] };
    if (n === c.length) return { rule: 'all', from: [i], safe: [], crab: c };
    sets.push({ i, c, n, s: new Set(c) });
  }
  const at = new Map(); sets.forEach((q) => q.c.forEach((j) => (at.get(j) || at.set(j, []).get(j)).push(q)));
  for (const a of sets) { const seen = new Set([a]); for (const j of a.c) for (const b of at.get(j)) { if (seen.has(b)) continue; seen.add(b);
    const rest = b.c.filter((q) => !a.s.has(q)); if (!rest.length) continue; const shared = b.c.length - rest.length, d = b.n - a.n;
    // b에만 있는 칸의 게 수는 최소 b.n - min(a.n, shared), 최대 b.n - max(0, a.n - (a에만 있는 칸 수))
    const least = b.n - Math.min(a.n, shared), most = b.n - Math.max(0, a.n - (a.c.length - shared));
    if (most === 0) return { rule: 'pair', from: [a.i, b.i], safe: rest, crab: [], shared: b.c.filter((q) => a.s.has(q)) };
    if (least === rest.length) return { rule: 'pair', from: [a.i, b.i], safe: [], crab: rest, shared: b.c.filter((q) => a.s.has(q)), d };
  } }
  const left = []; let m = total; for (let i = 0; i < W * H; i++) if (!open[i]) { if (known[i] === 1) m--; else if (known[i] !== 2) left.push(i); }
  if (left.length && m === 0) return { rule: 'none', from: [], safe: left, crab: [] };
  if (left.length && m === left.length) return { rule: 'rest', from: [], safe: [], crab: left };
  return null;
}
export function flood(W, H, num, open, i) { const N = around(W, H), q = [i], out = []; open[i] = 1; while (q.length) { const c = q.shift(); out.push(c); if (num[c] === 0) for (const j of N[c]) if (!open[j]) { open[j] = 1; q.push(j); } } return out; }

/** start에서 시작해 찍지 않고 끝까지 갈 수 있으면 true. 막히면 막힌 자리의 정보를 돌려준다. */
export function solve(W, H, mine, start) {
  const num = count(W, H, mine), open = new Uint8Array(W * H), known = new Uint8Array(W * H), total = mine.reduce((a, b) => a + b, 0); let steps = 0, pairs = 0;
  if (mine[start]) return { ok: false, open, known }; flood(W, H, num, open, start);
  for (;;) { const s = infer(W, H, num, open, known, total); if (!s) break; steps++; if (s.rule === 'pair') pairs++; for (const c of s.crab) known[c] = 1; for (const c of s.safe) if (!open[c]) flood(W, H, num, open, c); }
  return { ok: open.reduce((a, b) => a + b, 0) === W * H - total, open, known, steps, pairs };
}
/** 첫 칸과 그 둘레는 비워 두고, 논리로 풀리는 판이 나올 때까지 막힌 곳의 게를 옮긴다. */
export function make(W, H, total, start, R) {
  const N = around(W, H), keep = new Set([start, ...N[start]]), free = Array.from({ length: W * H }, (_, i) => i).filter((i) => !keep.has(i));
  for (let tries = 1; tries < 400; tries++) {
    const pool = free.slice(), mine = new Uint8Array(W * H); for (let k = 0; k < total; k++) { const j = Math.floor(R() * pool.length); mine[pool[j]] = 1; pool[j] = pool.at(-1); pool.pop(); }
    let r = solve(W, H, mine, start), last = 0;
    for (let fix = 0; fix < 40 && !r.ok; fix++) {
      const edge = [], far = []; for (const i of free) if (!r.open[i] && r.known[i] !== 1) (N[i].some((j) => r.open[j]) ? edge : far).push(i);
      const from = edge.filter((i) => mine[i]), to = far.filter((i) => !mine[i]).length ? far.filter((i) => !mine[i]) : free.filter((i) => !mine[i]); if (!from.length || !to.length) break;
      const a = from[Math.floor(R() * from.length)], b = to[Math.floor(R() * to.length)]; mine[a] = 0; mine[b] = 1; r = solve(W, H, mine, start); last = fix;
    }
    if (r.ok) return { mine, num: count(W, H, mine), tries, last, pairs: r.pairs };
  }
  return null;
}
