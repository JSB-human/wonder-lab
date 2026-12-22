/* 스도쿠 규칙·풀이·출제. 화면과 상관없는 순수 계산만 둔다.
 * 후보는 비트로 들고 다닌다 (1번 숫자 = 1<<0). 힌트는 사람이 쓰는 방법만으로 찾는다. */
export const SHAPE = { 4: [2, 2], 6: [3, 2], 9: [3, 3] }; // 묶음의 가로·세로 칸 수
const cache = {};
const bits = (m) => { let n = 0; while (m) { m &= m - 1; n++; } return n; };
const list = (m) => { const o = []; for (let d = 1; m; d++, m >>= 1) if (m & 1) o.push(d); return o; };

export function geo(N) {
  if (cache[N]) return cache[N];
  const [bw, bh] = SHAPE[N], units = [];
  const boxOf = (i) => Math.floor(Math.floor(i / N) / bh) * (N / bw) + Math.floor((i % N) / bw);
  for (let r = 0; r < N; r++) units.push({ kind: '가로줄', no: r, cells: Array.from({ length: N }, (_, c) => r * N + c) });
  for (let c = 0; c < N; c++) units.push({ kind: '세로줄', no: c, cells: Array.from({ length: N }, (_, r) => r * N + c) });
  for (let b = 0; b < N; b++) units.push({ kind: '천 조각', no: b, cells: Array.from({ length: N * N }, (_, i) => i).filter((i) => boxOf(i) === b) });
  const peers = Array.from({ length: N * N }, (_, i) => [...new Set(units.filter((u) => u.cells.includes(i)).flatMap((u) => u.cells))].filter((j) => j !== i));
  return (cache[N] = { N, bw, bh, units, peers, boxOf, full: (1 << N) - 1 });
}

export function candidates(N, v) {
  const G = geo(N);
  return v.map((x, i) => { if (x) return 0; let m = G.full; for (const p of G.peers[i]) if (v[p]) m &= ~(1 << (v[p] - 1)); return m; });
}

/** 해의 개수를 limit까지 센다. */
export function countSolutions(N, v, limit = 2, out = null) {
  const G = geo(N), b = v.slice(); let n = 0;
  (function go() {
    let at = -1, best = 99, mask = 0;
    for (let i = 0; i < b.length; i++) if (!b[i]) { let m = G.full; for (const p of G.peers[i]) if (b[p]) m &= ~(1 << (b[p] - 1)); const k = bits(m); if (k < best) { best = k; at = i; mask = m; if (k < 2) break; } }
    if (at < 0) { n++; if (out && n === 1) out.push(...b); return; }
    for (const d of list(mask)) { b[at] = d; go(); b[at] = 0; if (n >= limit) return; }
  })();
  return n;
}

function single(G, cand) {
  for (const u of G.units.slice().reverse()) for (let d = 0; d < G.N; d++) { // 천 조각부터 보는 편이 눈에 잘 띈다
    const at = u.cells.filter((i) => cand[i] >> d & 1);
    if (at.length === 1) return { type: 'hidden', cell: at[0], d: d + 1, unit: u };
  }
  for (let i = 0; i < cand.length; i++) if (cand[i] && bits(cand[i]) === 1) return { type: 'naked', cell: i, d: list(cand[i])[0] };
  return null;
}
/** 후보를 지우는 방법들. cuts: [칸, 지울 비트] */
function reduce(G, cand) {
  const boxes = G.units.slice(2 * G.N), lines = G.units.slice(0, 2 * G.N);
  for (const [A, B] of [[boxes, lines], [lines, boxes]]) for (const a of A) for (let d = 0; d < G.N; d++) {
    const at = a.cells.filter((i) => cand[i] >> d & 1); if (at.length < 2) continue;
    for (const b of B) if (at.every((i) => b.cells.includes(i))) {
      const cuts = b.cells.filter((i) => !a.cells.includes(i) && cand[i] >> d & 1).map((i) => [i, 1 << d]);
      if (cuts.length) return { type: 'locked', d: d + 1, a, b, at, cuts };
    }
  }
  for (const u of G.units) { const two = u.cells.filter((i) => bits(cand[i]) === 2);
    for (let x = 0; x < two.length; x++) for (let y = x + 1; y < two.length; y++) if (cand[two[x]] === cand[two[y]]) {
      const m = cand[two[x]], cuts = u.cells.filter((i) => i !== two[x] && i !== two[y] && cand[i] & m).map((i) => [i, m & cand[i]]);
      if (cuts.length) return { type: 'pair', ds: list(m), u, at: [two[x], two[y]], cuts };
    } }
  for (const u of G.units) for (let p = 0; p < G.N; p++) for (let q = p + 1; q < G.N; q++) {
    const P = u.cells.filter((i) => cand[i] >> p & 1), Q = u.cells.filter((i) => cand[i] >> q & 1);
    if (P.length === 2 && Q.length === 2 && P[0] === Q[0] && P[1] === Q[1]) { const keep = 1 << p | 1 << q, cuts = P.filter((i) => cand[i] & ~keep).map((i) => [i, cand[i] & ~keep]); if (cuts.length) return { type: 'hpair', ds: [p + 1, q + 1], u, at: P, cuts }; }
  }
  return null;
}
const apply = (cand, s) => { for (const [i, m] of s.cuts) cand[i] &= ~m; };

/** 다음에 채울 수 있는 칸과 까닭. deep=false면 바로 보이는 칸만 찾는다. */
export function nextStep(N, v, deep = true) {
  const G = geo(N), base = candidates(N, v); let hit = single(G, base); if (hit) return { ...hit, why: [] }; if (!deep) return null;
  const c = base.slice(), steps = [];
  while (!hit) { const s = reduce(G, c); if (!s) return null; steps.push(s); apply(c, s); hit = single(G, c); }
  for (let k = steps.length - 1; k >= 0; k--) { // 꼭 필요한 설명만 남긴다
    const t = base.slice(), rest = steps.filter((_, i) => i !== k); let ok = true;
    for (const s of rest) { if (!valid(G, t, s)) { ok = false; break; } apply(t, s); }
    const still = hit.type === 'hidden' ? hit.unit.cells.every((i) => (i === hit.cell) === !!(t[i] >> (hit.d - 1) & 1)) : t[hit.cell] === 1 << (hit.d - 1);
    if (ok && still) steps.splice(k, 1);
  }
  return { ...hit, why: steps };
}
function valid(G, c, s) {
  if (s.type === 'locked') return s.a.cells.every((i) => !(c[i] >> (s.d - 1) & 1) || s.b.cells.includes(i));
  const m = s.ds.reduce((a, d) => a | 1 << (d - 1), 0);
  if (s.type === 'pair') return s.at.every((i) => !(c[i] & ~m));
  return s.u.cells.every((i) => s.at.includes(i) || !(c[i] & m));
}
/** 논리만으로 끝까지 풀리는지 */
export function logicSolve(N, v, deep = true) {
  const G = geo(N), b = v.slice(), c = candidates(N, b); let need = 0, left = b.filter((x) => !x).length;
  while (left) {
    const h = single(G, c);
    if (h) { b[h.cell] = h.d; c[h.cell] = 0; for (const p of G.peers[h.cell]) c[p] &= ~(1 << (h.d - 1)); left--; continue; }
    if (!deep) return null;
    const s = reduce(G, c); if (!s) return null; need++; apply(c, s);
  }
  return { v: b, need };
}

/** 출제. 하나를 뺄 때마다 논리로 끝까지 풀리는지 확인하므로 해는 언제나 하나다. */
export function make(N, hard, R) {
  const G = geo(N), shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const floor = hard ? 0 : { 4: 7, 6: 17, 9: 37 }[N]; let bestP = null;
  for (let tries = 0; tries < (hard && N > 4 ? 14 : 1); tries++) {
    const sol = Array(N * N).fill(0);
    (function fill(k) { let at = -1, bm = 0, bc = 99; for (let i = 0; i < sol.length; i++) if (!sol[i]) { let m = G.full; for (const p of G.peers[i]) if (sol[p]) m &= ~(1 << (sol[p] - 1)); const n = bits(m); if (n < bc) { bc = n; at = i; bm = m; } } if (at < 0) return true; for (const d of shuffle(list(bm))) { sol[at] = d; if (fill(k + 1)) return true; } sol[at] = 0; return false; })(0);
    const v = sol.slice(), order = shuffle(Array.from({ length: Math.ceil(N * N / 2) }, (_, i) => i)); let given = N * N;
    for (const i of order) { const j = N * N - 1 - i, k = i === j ? 1 : 2; if (given - k < floor) continue; const a = v[i], b = v[j]; v[i] = v[j] = 0; if (logicSolve(N, v, hard)) given -= k; else { v[i] = a; v[j] = b; } }
    const need = logicSolve(N, v, true).need, P = { N, hard, given: v, sol, need, count: given };
    if (!bestP || need > bestP.need) bestP = P;
    if (!hard || need >= (N === 9 ? 3 : 1)) break;
  }
  return bestP;
}

/* ---------- 까닭을 우리말로 ---------- */
export const has = (d) => '13678'.includes(String(d)); // 받침 여부 (일 이 삼 사 오 육 칠 팔 구)
const eun = (d) => d + (has(d) ? '은' : '는'), i_ = (d) => d + (has(d) ? '이' : '가');
const ORD = ['첫', '두', '세', '네', '다섯', '여섯', '일곱', '여덟', '아홉'];
export const unitName = (u) => (u.kind === '천 조각' ? '이 천 조각' : u.kind === '가로줄' ? `위에서 ${ORD[u.no]} 번째 가로줄` : `왼쪽에서 ${ORD[u.no]} 번째 세로줄`);
export function explain(h) {
  const say = [];
  for (const s of h.why) {
    if (s.type === 'locked') say.push(`${unitName(s.a)}에서 ${eun(s.d)} 표시한 칸들에만 들어갈 수 있어요. 그 칸들이 모두 ${unitName(s.b)}에 있으니 거기 나머지 칸에서는 ${i_(s.d)} 빠져요.`);
    else if (s.type === 'pair') say.push(`표시한 두 칸에는 ${s.ds.join('과 '.replace('과', has(s.ds[0]) ? '과' : '와'))}만 들어갈 수 있어요. 그래서 ${unitName(s.u)}의 다른 칸에서는 둘 다 빠져요.`);
    else say.push(`${unitName(s.u)}에서 ${s.ds.join(has(s.ds[0]) ? '과 ' : '와 ')}의 자리는 표시한 두 칸뿐이에요. 그 두 칸에 다른 숫자는 못 들어와요.`);
  }
  say.push(h.type === 'hidden' ? `${unitName(h.unit)}에서 ${i_(h.d)} 들어갈 곳은 이 칸 하나뿐이에요.` : `이 칸에는 다른 숫자가 모두 걸려요. 남는 숫자는 ${h.d} 하나예요.`);
  return say;
}
