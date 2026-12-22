// 규칙만 담는다: 7개 주머니, SRS 회전, 맡기기, 잠금 유예, 콤보
export const W = 10, H = 22; // 위 두 줄은 보이지 않는다
const BOX = { 1: [4, [[0, 1], [1, 1], [2, 1], [3, 1]]], 2: [2, [[0, 0], [1, 0], [0, 1], [1, 1]]], 3: [3, [[1, 0], [0, 1], [1, 1], [2, 1]]], 4: [3, [[1, 0], [2, 0], [0, 1], [1, 1]]], 5: [3, [[0, 0], [1, 0], [1, 1], [2, 1]]], 6: [3, [[0, 0], [0, 1], [1, 1], [2, 1]]], 7: [3, [[2, 0], [0, 1], [1, 1], [2, 1]]] };
export const SHAPES = {}; for (const k in BOX) { const [n, c] = BOX[k], out = [c]; for (let r = 1; r < 4; r++) out.push(out[r - 1].map(([x, y]) => [n - 1 - y, x])); SHAPES[k] = out; }
export const sizeOf = (k) => BOX[k][0];
/* 벽차기 표 (y는 아래가 +) */
const K = { '01': [[0, 0], [-1, 0], [-1, -1], [0, 2], [-1, 2]], '12': [[0, 0], [1, 0], [1, 1], [0, -2], [1, -2]], '23': [[0, 0], [1, 0], [1, -1], [0, 2], [1, 2]], '30': [[0, 0], [-1, 0], [-1, 1], [0, -2], [-1, -2]] };
const I = { '01': [[0, 0], [-2, 0], [1, 0], [-2, 1], [1, -2]], '12': [[0, 0], [-1, 0], [2, 0], [-1, -2], [2, 1]], '23': [[0, 0], [2, 0], [-1, 0], [2, -1], [-1, 2]], '30': [[0, 0], [1, 0], [-2, 0], [1, 2], [-2, -1]] };
const neg = (a) => a.map(([x, y]) => [-x || 0, -y || 0]);
const kicks = (k, a, b) => { const T = k === 1 ? I : K; return T[`${a}${b}`] || neg(T[`${b}${a}`]); };

export function makeGame(rand = Math.random) {
  const G = { grid: [], cur: null, queue: [], hold: 0, held: false, score: 0, lines: 0, level: 1, combo: -1, b2b: false, over: false, clearing: null, rows: [], ghost: 0, lock: 0, moves: 0, low: 0, fall: 0, spin: false, ev: [] };
  const emit = (t, d) => G.ev.push({ t, ...d });
  for (let r = 0; r < H; r++) G.grid.push(new Int16Array(W));
  const refill = () => { while (G.queue.length < 7) { const b = [1, 2, 3, 4, 5, 6, 7]; for (let i = 6; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } G.queue.push(...b); } };
  const free = (k, r, x, y) => SHAPES[k][r].every(([a, b]) => { const X = x + a, Y = y + b; return X >= 0 && X < W && Y < H && (Y < 0 || !G.grid[Y][X]); });
  const setGhost = () => { const c = G.cur; let y = c.y; while (free(c.k, c.r, c.x, y + 1)) y++; G.ghost = y; };
  const touch = () => { const c = G.cur; if (c.y > G.low) { G.low = c.y; G.moves = 0; G.lock = 0; } else if (G.moves < 15) { G.moves++; G.lock = 0; } };
  G.free = free;
  G.spawn = (k) => {
    refill(); k ??= G.queue.shift(); refill();
    const c = (G.cur = { k, r: 0, x: Math.floor((W - sizeOf(k)) / 2), y: k === 1 ? 0 : 0 }); G.lock = G.moves = G.fall = 0; G.low = c.y; G.spin = false;
    if (!free(c.k, 0, c.x, c.y)) { c.y--; if (!free(c.k, 0, c.x, c.y)) { G.over = true; emit('over'); return; } }
    setGhost(); emit('spawn', { k });
  };
  G.move = (d) => { const c = G.cur; if (!c || !free(c.k, c.r, c.x + d, c.y)) return false; c.x += d; G.spin = false; touch(); setGhost(); emit('move', { d }); return true; };
  G.rotate = (d) => {
    const c = G.cur; if (!c) return false; if (c.k === 2) { emit('rot', { d: 0 }); return true; } const n = (c.r + d + 4) % 4;
    for (const [kx, ky] of kicks(c.k, c.r, n)) if (free(c.k, n, c.x + kx, c.y + ky)) { c.r = n; c.x += kx; c.y += ky; G.spin = true; touch(); setGhost(); emit('rot', { d }); return true; }
    emit('bump'); return false;
  };
  G.soft = () => { const c = G.cur; if (!c || !free(c.k, c.r, c.x, c.y + 1)) return false; c.y++; G.score++; G.fall = 0; G.spin = false; touch(); return true; };
  G.drop = () => { const c = G.cur; if (!c) return; const n = G.ghost - c.y; if (n) G.spin = false; G.score += n * 2; emit('drop', { n, x: c.x, y0: c.y, c: { ...c, y: G.ghost } }); c.y = G.ghost; settle(); };
  G.swap = () => { if (!G.cur || G.held) { if (G.cur) emit('bump'); return false; } const k = G.cur.k, h = G.hold; G.hold = k; G.held = true; emit('hold'); G.spawn(h || undefined); G.held = true; return true; };
  function settle() {
    const c = G.cur, S = SHAPES[c.k][c.r], has = (x, y) => S.some(([a, b]) => a === x && b === y), v = Math.floor(rand() * 3);
    let tspin = false; if (c.k === 3 && G.spin) { let n = 0; for (const [a, b] of [[0, 0], [2, 0], [0, 2], [2, 2]]) { const X = c.x + a, Y = c.y + b; if (X < 0 || X >= W || Y >= H || (Y >= 0 && G.grid[Y][X])) n++; } tspin = n >= 3; }
    let out = true;
    for (const [a, b] of S) { const X = c.x + a, Y = c.y + b; if (Y >= 2) out = false; if (Y < 0) continue; const m = has(a, b - 1) | has(a + 1, b) << 1 | has(a, b + 1) << 2 | has(a - 1, b) << 3; G.grid[Y][X] = c.k | m << 4 | v << 8; }
    emit('lock', { c: { ...c } }); G.cur = null; G.held = false;
    const full = []; for (let r = 0; r < H; r++) if (G.grid[r].every(Boolean)) full.push(r);
    const n = full.length;
    if (!n) { G.combo = -1; if (tspin) { G.score += 400 * G.level; emit('spin'); } if (out) { G.over = true; emit('over'); } return; }
    G.combo++; const hard = tspin || n === 4, b2b = hard && G.b2b;
    let pts = (tspin ? [0, 800, 1200, 1600][n] : [0, 100, 300, 500, 800][n]) * (b2b ? 1.5 : 1) + 50 * G.combo; G.b2b = hard;
    const empty = G.grid.every((row, r) => full.includes(r) || row.every((q) => !q)); if (empty) pts += 2000;
    pts = Math.round(pts * G.level); G.score += pts; G.clearing = full; emit('clear', { rows: full, n, pts, tspin, b2b, combo: G.combo, empty });
  }
  G.collapse = () => { // 꿰맨 줄을 빼고 위를 내린다
    const full = G.clearing; for (const r of full) {
      const row = [...G.grid[r]], next = full.includes(r + 1), prev = full.includes(r - 1); G.rows.push(row.map((q) => q & ~((prev ? 0 : 1) << 4) & ~((next ? 0 : 4) << 4)));
      if (r > 0 && !prev) G.grid[r - 1] = G.grid[r - 1].map((q) => q & ~(4 << 4)); if (r < H - 1 && !next) G.grid[r + 1] = G.grid[r + 1].map((q) => q & ~(1 << 4));
    }
    for (const r of full) { G.grid.splice(r, 1); G.grid.unshift(new Int16Array(W)); }
    G.lines += full.length; const lv = 1 + Math.floor(G.lines / 10); if (lv > G.level) { G.level = lv; emit('level'); } G.clearing = null;
  };
  G.gravity = () => { const l = Math.min(G.level, 18) - 1; return Math.max(.018, (.8 - l * .007) ** l); };
  G.step = (dt) => {
    const c = G.cur; if (!c) return;
    if (free(c.k, c.r, c.x, c.y + 1)) { G.fall += dt; const g = G.gravity(); while (G.fall >= g && free(c.k, c.r, c.x, c.y + 1)) { G.fall -= g; c.y++; G.spin = false; if (c.y > G.low) { G.low = c.y; G.moves = 0; } G.lock = 0; } }
    else { G.fall = 0; G.lock += dt; if (G.lock >= .5) settle(); }
  };
  refill(); return G;
}
/* 놓을 자리 찾기: 첫 화면의 시범과 점검에 쓴다 */
export function best(G) {
  const c = G.cur; if (!c) return null; let top = null;
  for (let r = 0; r < (c.k === 2 ? 1 : 4); r++) for (let x = -2; x < W; x++) {
    if (!G.free(c.k, r, x, 0)) continue; let y = 0; while (G.free(c.k, r, x, y + 1)) y++;
    const add = new Set(SHAPES[c.k][r].map(([a, b]) => (y + b) * W + x + a)), on = (X, Y) => G.grid[Y][X] || add.has(Y * W + X);
    let lines = 0, holes = 0, agg = 0, bump = 0, prev = -1; const full = new Set(); for (let Y = 0; Y < H; Y++) { let f = true; for (let X = 0; X < W; X++) if (!on(X, Y)) { f = false; break; } if (f) { full.add(Y); lines++; } }
    for (let X = 0; X < W; X++) { let h = 0, seen = false; for (let Y = 0; Y < H; Y++) { if (full.has(Y)) continue; if (on(X, Y)) { if (!seen) { seen = true; h = H - Y; } } else if (seen) holes++; } h = Math.max(0, h - [...full].length * (seen ? 1 : 0)); agg += h; if (prev >= 0) bump += Math.abs(h - prev); prev = h; }
    const s = lines * .76 - agg * .51 - holes * .9 - bump * .18; if (!top || s > top.s) top = { s, r, x };
  }
  return top;
}
