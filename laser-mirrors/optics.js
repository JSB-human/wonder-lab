/* 광학대 계산. 칸은 9×9, 빛은 45도 단위 여덟 방향(0=오른쪽, 시계 방향)으로 간다.
 * 거울 면의 각도 m은 22.5도 단위 0~7. 들어온 방향 d는 반사 법칙대로 (m - d) mod 8 로 나간다 (2·m·22.5° - d·45°). */
export const N = 9, DX = [1, 1, 0, -1, -1, -1, 0, 1], DY = [0, 1, 1, 1, 0, -1, -1, -1], RGB = ['r', 'g', 'b'];
export const reflect = (m, d) => (((m - d) % 8) + 8) % 8;
const flat = (m, d) => reflect(m, d) === d; // 면과 나란히 스치면 테에 막힌다
const rng = (seed) => { let s = seed >>> 0; return () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
/** kind: laser{d,c} mirror{m} split{m} dich{m,c} wall target{c,need} */
export function trace(items) {
  const at = new Map(items.map((q) => [q.y * N + q.x, q])), segs = [], got = new Map(), q = [];
  for (const l of items) if (l.kind === 'laser') for (const c of l.c) q.push([l.x, l.y, l.d, c, 1, 0]);
  for (let guard = 0; q.length && guard < 900; guard++) {
    const [x0, y0, d, c, p, s0] = q.shift(); let x = x0, y = y0, hit = null, n = 0; for (;;) { x += DX[d]; y += DY[d]; n++; if (x < 0 || y < 0 || x >= N || y >= N) break; hit = at.get(y * N + x); if (hit) break; }
    const s1 = s0 + n * (d % 2 ? Math.SQRT2 : 1); segs.push({ s0, s1, x0, y0, x1: x, y1: y, d, c, p, end: hit?.kind || 'out', hit }); if (!hit) continue; const go = (dd, pp) => { if (pp > .015) q.push([x, y, dd, c, pp, s1]); };
    if (hit.kind === 'target') { const g = got.get(hit) || { r: 0, g: 0, b: 0 }; g[c] += p; got.set(hit, g); }
    else if (hit.kind === 'mirror') { if (!flat(hit.m, d)) go(reflect(hit.m, d), p); }
    else if (hit.kind === 'split') { if (!flat(hit.m, d)) { go(reflect(hit.m, d), p / 2); go(d, p / 2); } }
    else if (hit.kind === 'dich') { if (!flat(hit.m, d)) go(hit.c === c ? reflect(hit.m, d) : d, p); }
  }
  return judge(items, segs, got);
}
function judge(items, segs, got) {
  const targets = items.filter((t) => t.kind === 'target').map((t) => {
    const g = got.get(t) || { r: 0, g: 0, b: 0 }; if (t.any) { const v = Math.max(g.r, g.g, g.b); return { t, g, level: v, ok: v >= t.need, extra: [] }; } // 자유 실험대의 꽃은 아무 빛에나 핀다
    const has = [...t.c].map((c) => g[c]), extra = RGB.filter((c) => !t.c.includes(c) && g[c] > .01); return { t, g, level: Math.min(...has), ok: has.every((v) => v >= t.need - 1e-6) && !extra.length, extra };
  });
  return { segs, targets, ok: targets.length > 0 && targets.every((t) => t.ok) };
}

/** 거울이 도는 중이거나 손에 들려 있을 때 보여 줄 빛. 각도와 자리가 소수여도 반사 법칙(2·면 - 들어온 방향)대로 따라간다.
 *  부품이 칸 가운데에 22.5도 단위로 멈춰 있으면 trace와 같다. stop은 빛을 막는 손가락. */
export function sweep(items, stop = null) {
  const segs = [], got = new Map(), q = [];
  for (const l of items) if (l.kind === 'laser') for (const c of l.c) q.push([l.x, l.y, (l.ad ?? l.d) * Math.PI / 4, c, 1, 0, l]);
  for (let guard = 0; q.length && guard < 500; guard++) {
    const [x0, y0, a, c, p, s0, from] = q.shift(), dx = Math.cos(a), dy = Math.sin(a); let best = Infinity, hit = null, end = 'out', phi = 0;
    for (const [o, v] of [[x0, dx], [y0, dy]]) if (Math.abs(v) > 1e-9) best = Math.min(best, ((v > 0 ? N : -1) - o) / v);
    for (const e of items) {
      if (e === from) continue; const rx = e.x - x0, ry = e.y - y0, t = rx * dx + ry * dy, off = Math.abs(rx * dy - ry * dx);
      if (e.m !== undefined) {
        const f = (e.am ?? e.m) * Math.PI / 8, mx = Math.cos(f), my = Math.sin(f), k = dx * my - dy * mx; if (Math.abs(k) < .06) { if (off < .1 && t - .4 > .01 && t - .4 < best) { best = t - .4; hit = e; end = 'edge'; } continue; }
        const d = (rx * my - ry * mx) / k, s = (dx * d - rx) * mx + (dy * d - ry) * my; if (d > .01 && d < best && Math.abs(s) <= .46) { best = d; hit = e; end = e.kind; phi = f; }
      } else { const r = e.kind === 'target' ? .34 : .4; if (off < r && t > 0) { const d = e.kind === 'target' ? t : t - Math.sqrt(r * r - off * off); if (d > .01 && d < best) { best = d; hit = e; end = e.kind; } } }
    }
    if (stop) { const rx = stop.x - x0, ry = stop.y - y0, t = rx * dx + ry * dy, off = Math.abs(rx * dy - ry * dx); if (off < .3 && t > .1 && t - .1 < best) { best = t - .1; hit = null; end = 'finger'; } }
    const x1 = x0 + dx * best, y1 = y0 + dy * best, s1 = s0 + best; segs.push({ s0, s1, x0, y0, x1, y1, c, p, end, hit }); if (!hit) continue; const go = (b, pp) => { if (pp > .015) q.push([x1, y1, b, c, pp, s1, hit]); }, back = 2 * phi - a;
    if (end === 'target') { const g = got.get(hit) || { r: 0, g: 0, b: 0 }; g[c] += p; got.set(hit, g); } else if (end === 'mirror') go(back, p); else if (end === 'split') { go(back, p / 2); go(a, p / 2); } else if (end === 'dich') go(hit.c === c ? back : a, p);
  }
  return judge(items, segs, got);
}

/** 빛을 따라가며 부품을 놓아 만든 뒤 부품을 거둔다. 그래서 언제나 답이 하나는 있다. */
export function build(p) {
  let best = null;
  for (let t = p.t ?? 0; t <= (p.t ?? 259); t++) {
    const R = rng(p.seed * 7717 + t), pick = (a) => a[Math.floor(R() * a.length)], items = [], used = new Set(), beam = new Set(), K = (x, y) => y * N + x, inb = (x, y) => x >= 0 && y >= 0 && x < N && y < N; let rays = [], bad = false;
    for (const c of p.lasers) { const side = Math.floor(R() * 4), k = 1 + Math.floor(R() * (N - 2)), [x, y, d] = [[0, k, 0], [k, 0, 2], [N - 1, k, 4], [k, N - 1, 6]][side]; if (used.has(K(x, y))) { bad = true; break; } used.add(K(x, y)); const l = { kind: 'laser', x, y, d: p.diag && R() < .5 ? (d + (R() < .5 ? 1 : 7)) % 8 : d, c }; items.push(l); rays.push({ x, y, d: l.d, c: [...c], p: 1 }); } if (bad) continue;
    const run = (r, lo) => { const o = []; let x = r.x, y = r.y; for (let n = 1; ; n++) { x += DX[r.d]; y += DY[r.d]; if (!inb(x, y) || used.has(K(x, y))) break; if (n >= lo && !beam.has(K(x, y))) o.push([x, y, n]); } return o; }, walk = (r, n) => { let x = r.x, y = r.y; for (let i = 1; i < n; i++) { x += DX[r.d]; y += DY[r.d]; beam.add(K(x, y)); } };
    const parts = p.parts.slice(); while (parts.length && !bad) {
      const kind = parts[0][0], col = parts[0][1]; let cand = rays.filter((r) => kind !== 'dich' || (r.c.includes(col) && r.c.length > 1)); if (!cand.length) { bad = true; break; } const r = pick(cand), o = run(r, 2); if (!o.length) { bad = true; break; } const [x, y, n] = pick(o); walk(r, n); used.add(K(x, y)); const ms = [0, 1, 2, 3, 4, 5, 6, 7].filter((m) => { const d = reflect(m, r.d); if (d === r.d || d === (r.d + 4) % 8) return false; if (!p.diag && d % 2) return false; return run({ x, y, d }, 2).length > 0; }); if (!ms.length) { bad = true; break; } const m = pick(ms), rest = rays.filter((q) => q !== r), out = { x, y, d: reflect(m, r.d) };
      items.push({ kind, x, y, m, ...(kind === 'dich' ? { c: col } : {}), part: 1 }); if (kind === 'mirror') rest.push({ ...out, c: r.c, p: r.p }); else if (kind === 'split') rest.push({ ...out, c: r.c, p: r.p / 2 }, { x, y, d: r.d, c: r.c, p: r.p / 2 }); else rest.push({ ...out, c: [col], p: r.p }, { x, y, d: r.d, c: r.c.filter((q) => q !== col), p: r.p }); rays = rest; parts.shift();
    }
    if (bad) continue; for (const r of rays) { const o = run(r, 2); if (!o.length) { bad = true; break; } const far = o.slice(-3), [x, y, n] = pick(far); walk(r, n); used.add(K(x, y)); items.push({ kind: 'target', x, y, c: r.c.join(''), need: Math.round(r.p * 90) / 100 }); } if (bad) continue;
    const sol = trace(items); if (!sol.ok) continue; // 벽: 첫 부품 뒤로 곧장 가는 길과 가까운 지름길을 막는다
    let w = 0; const wall = (x, y) => { if (!inb(x, y) || used.has(K(x, y)) || beam.has(K(x, y))) return; used.add(K(x, y)); items.push({ kind: 'wall', x, y }); w++; }; for (const q of items.filter((i) => i.kind === 'target')) for (const l of items.filter((i) => i.kind === 'laser')) { if (w >= p.walls) break; const mx = Math.round((q.x * .55 + l.x * .45)), my = Math.round((q.y * .55 + l.y * .45)); wall(mx, my); } for (let i = 0; i < 60 && w < p.walls; i++) wall(Math.floor(R() * N), Math.floor(R() * N)); if (!trace(items).ok) continue;
    const xs = items.filter((i) => i.kind !== 'wall').map((i) => i.x), ys = items.filter((i) => i.kind !== 'wall').map((i) => i.y), spread = (Math.max(...xs) - Math.min(...xs)) * (Math.max(...ys) - Math.min(...ys)), dirs = new Set(sol.segs.map((s) => s.d)).size, q = spread + dirs * 5 + beam.size * .8; if (!best || q > best.q) best = { q, items, t };
  }
  const R = rng(p.seed + 99), items = best.items.map((i) => ({ ...i })), parts = items.filter((i) => i.part), order = parts.map((q) => [R(), q]).sort((a, b) => a[0] - b[0]).map((a) => a[1]), sol = parts.map((q) => ({ ...q })), tray = []; order.forEach((q, i) => { if (i < p.tray) { items.splice(items.indexOf(q), 1); tray.push({ kind: q.kind, ...(q.c ? { c: q.c } : {}), m: q.kind === 'mirror' ? 1 : 3 }); } else { q.turn = 1; } });
  for (let k = 0; k < 40; k++) { items.filter((i) => i.turn).forEach((q) => { q.m = (sol.find((s) => s.x === q.x && s.y === q.y).m + 1 + Math.floor(R() * 7)) % 8; }); if (!trace(items).targets.some((x) => x.ok)) break; } tray.sort((a, b) => (a.kind + (a.c || '')).localeCompare(b.kind + (b.c || ''))); return { items, tray, sol };
}
const M = ['mirror'], S = ['split'], D = (c) => ['dich', c];
/* t는 미리 골라 둔 판 번호. 벽과 필요한 밝기를 넣고 부품을 하나 덜 써서 풀 수 있는지 모두 뒤져, 그럴 수 없는 판만 남겼다. */
export const LEVELS = [
  { name: '거울 하나', seed: 3, t: 421, lasers: ['r'], parts: [M], tray: 0, walls: 1 }, { name: '두 번 꺾기', seed: 5, t: 17, lasers: ['r'], parts: [M, M], tray: 0, walls: 2 }, { name: '빈 구멍에 끼우기', seed: 8, t: 260, lasers: ['g'], parts: [M], tray: 1, walls: 2 }, { name: '세 번 꺾기', seed: 11, t: 225, lasers: ['r'], parts: [M, M, M], tray: 2, walls: 4 },
  { name: '반은 통과, 반은 반사', seed: 14, t: 81, lasers: ['r'], parts: [S, M], tray: 0, walls: 2 }, { name: '비스듬한 빛', seed: 16, t: 15, lasers: ['b'], parts: [M, M], tray: 1, walls: 3, diag: 1 }, { name: '나눈 빛 돌리기', seed: 19, t: 9, lasers: ['g'], parts: [S, M, M], tray: 2, walls: 4 }, { name: '빛 둘', seed: 22, t: 8, lasers: ['r', 'g'], parts: [M, M, M], tray: 2, walls: 4 },
  { name: '흰빛에서 빨강만', seed: 25, t: 11, lasers: ['rgb'], parts: [D('r')], tray: 0, walls: 2 }, { name: '흰빛을 셋으로', seed: 28, t: 43, lasers: ['rgb'], parts: [D('r'), D('b')], tray: 1, walls: 3 }, { name: '네 갈래', seed: 31, t: 291, lasers: ['r'], parts: [S, S, S], tray: 2, walls: 4 }, { name: '비스듬히 세 번', seed: 34, t: 227, lasers: ['b'], parts: [M, M, M], tray: 3, walls: 13, diag: 1 },
  { name: '색을 갈라 돌리기', seed: 37, t: 252, lasers: ['rgb'], parts: [D('g'), M, M], tray: 3, walls: 5 }, { name: '빛 둘을 나누기', seed: 40, t: 16, lasers: ['r', 'b'], parts: [S, M, S, M], tray: 3, walls: 5 }, { name: '세 색 배달', seed: 43, t: 41, lasers: ['rgb'], parts: [D('r'), D('g'), M, M], tray: 4, walls: 5, diag: 1 }, { name: '반의 반', seed: 46, t: 596, lasers: ['g'], parts: [S, M, S, M], tray: 4, walls: 6, diag: 1 },
  { name: '빛 셋', seed: 49, t: 1, lasers: ['r', 'g', 'b'], parts: [M, M, M, M], tray: 4, walls: 6 }, { name: '흰빛 나누기', seed: 52, t: 1, lasers: ['rgb'], parts: [S, D('b'), M, D('r')], tray: 4, walls: 6, diag: 1 }, { name: '다섯 조각', seed: 55, t: 160, lasers: ['r', 'g'], parts: [S, M, M, M, S], tray: 5, walls: 7, diag: 1 }, { name: '마지막 광학대', seed: 58, t: 160, lasers: ['rgb', 'g'], parts: [D('r'), S, M, M, D('b')], tray: 5, walls: 9, diag: 1 }
];
const made = {}; export const level = (i) => (made[i] ??= build(LEVELS[i]));
