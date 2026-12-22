/* 구슬 물리와 악보. 화면과 떨어져 있어 미리 재생(예상 길)과 실제 연주가 같은 계산을 쓴다.
 * 좌표: x는 가운데가 0, y는 아래로 0~1000. 시간은 초.
 * 자유 낙하는 정확한 식으로 옮기고, 부딪힌 순간은 이분법으로 찾아 그 시각에 소리를 예약한다.
 */
export const G = 900, R = 9, T = 6, FLOOR = 1000;
export const MATS = [
  { id: 'wood', name: '나무', e: 0.76, f: 0.985, oct: 0 },
  { id: 'glass', name: '유리', e: 0.8, f: 0.99, oct: 12 },
  { id: 'steel', name: '쇠', e: 0.84, f: 0.99, oct: 0 },
  { id: 'rubber', name: '고무', e: 0.93, f: 0.97, oct: -12 }
];
/* 음계: 낮은 음부터 14개 (MIDI). 발판이 길수록 낮은 음. */
const build = (root, semi) => Array.from({ length: 14 }, (_, i) => root + semi[i % semi.length] + 12 * Math.floor(i / semi.length));
export const SCALES = [
  { name: '맑게', desc: '장음계 다섯 음', notes: build(60, [0, 2, 4, 7, 9]) },
  { name: '장음계', desc: '도레미파솔라시', notes: build(60, [0, 2, 4, 5, 7, 9, 11]) },
  { name: '어둡게', desc: '단음계 다섯 음', notes: build(57, [0, 3, 5, 7, 10]) },
  { name: '몽환', desc: '장7화음', notes: build(57, [0, 3, 7, 10, 14 - 12 + 0]).map((_, i) => [57, 60, 64, 67, 71, 72, 76, 79, 83, 84, 88, 91, 95, 96][i]) },
  { name: '미야코부시', desc: '일본 전통 다섯 음', notes: build(60, [0, 1, 5, 7, 8]) }
];
export const LMIN = 50, LSTEP = 11, NOTES = 14;
export const idxOf = (len) => NOTES - 1 - Math.max(0, Math.min(NOTES - 1, Math.round((len - LMIN) / LSTEP)));
export const lenOf = (idx) => LMIN + (NOTES - 1 - idx) * LSTEP;
export const boardLen = (b) => Math.hypot(b.x2 - b.x1, b.y2 - b.y1);
export const V0 = 40, RING_IN = 24, LAPS = 24;

export function segDist(px, py, b) {
  const dx = b.x2 - b.x1, dy = b.y2 - b.y1, l2 = dx * dx + dy * dy || 1;
  const t = Math.max(0, Math.min(1, ((px - b.x1) * dx + (py - b.y1) * dy) / l2));
  const qx = b.x1 + t * dx, qy = b.y1 + t * dy;
  return { d: Math.hypot(px - qx, py - qy), x: qx, y: qy, t };
}

/** 구슬 하나를 h초 옮긴다. t0은 이 걸음이 시작되는 시각. onHit(board, t, speed, x, y), onWarp(ring, t) */
export function advance(b, score, h, t0, onHit, onWarp) {
  let left = h, t = t0;
  for (let pass = 0; pass < 4 && left > 1e-7; pass++) {
    const x1 = b.x + b.vx * left, y1 = b.y + b.vy * left + 0.5 * G * left * left;
    let first = null, ft = left;
    for (const bd of score.boards) {
      // 걸음 끝에서 겹치는 발판만 자세히 본다 (한 걸음에 최대 6 정도 움직인다)
      if (Math.min(bd.x1, bd.x2) - 24 > x1 || Math.max(bd.x1, bd.x2) + 24 < x1 || Math.min(bd.y1, bd.y2) - 24 > y1 || Math.max(bd.y1, bd.y2) + 24 < y1) continue;
      if (segDist(x1, y1, bd).d >= R + T) continue;
      let lo = 0, hi = left;
      const inside0 = segDist(b.x, b.y, bd).d < R + T;
      if (inside0) hi = 0;
      else for (let k = 0; k < 14; k++) {
        const m = (lo + hi) / 2;
        if (segDist(b.x + b.vx * m, b.y + b.vy * m + 0.5 * G * m * m, bd).d < R + T) hi = m; else lo = m;
      }
      if (hi < ft || !first) { ft = hi; first = bd; }
    }
    const dt = first ? ft : left;
    b.x += b.vx * dt; b.y += b.vy * dt + 0.5 * G * dt * dt; b.vy += G * dt;
    t += dt; left -= dt;
    if (first) {
      const q = segDist(b.x, b.y, first), nx = (b.x - q.x) / (q.d || 1), ny = (b.y - q.y) / (q.d || 1);
      const vn = b.vx * nx + b.vy * ny, m = MATS[first.m];
      b.x = q.x + nx * (R + T + 0.01); b.y = q.y + ny * (R + T + 0.01);
      if (vn < 0) {
        const tx = -ny, ty = nx, vt = (b.vx * tx + b.vy * ty) * (vn < -30 ? m.f : 0.9995);
        const out = vn < -30 ? -vn * m.e : 0; // 느리게 닿으면 튀지 않고 구른다
        b.vx = tx * vt + nx * out; b.vy = ty * vt + ny * out;
        if (vn < -70) onHit?.(first, t, -vn, q.x, q.y);
      }
    }
  }
  for (const r of score.rings) {
    if (Math.hypot(b.x - r.ax, b.y - r.ay) < RING_IN && b.laps < LAPS) {
      // 고리를 지나면 늘 같은 빠르기로 나온다. 그래서 한 바퀴의 박자가 흐트러지지 않는다.
      b.x = r.bx; b.y = r.by; b.vx = 0; b.vy = V0; b.laps++;
      onWarp?.(r, t0 + h);
      break;
    }
  }
  return b.y < FLOOR && Math.abs(b.x) < 1400;
}

export const spawn = (x, y) => ({ x, y, vx: 0, vy: V0, laps: 0 });
/** 한 걸음의 길이: 16분음표를 정수로 나눠 모든 구슬이 똑같은 길을 가게 한다. */
export const stepsPer16 = (bpm) => Math.max(8, Math.round((60 / bpm / 4) * 240));

/** 구슬 하나의 예상 길 */
export function trace(score, x, y, maxT = 12) {
  const n = stepsPer16(score.bpm), h = 60 / score.bpm / 4 / n, b = spawn(x, y), pts = [[x, y]], hits = [];
  let t = 0, warps = 0;
  while (t < maxT) {
    const alive = advance(b, score, h, t, (bd, at, v, hx, hy) => hits.push({ bd, t: at, v, x: hx, y: hy }), () => { warps++; pts.push(null); });
    t += h;
    pts.push([b.x, b.y]);
    if (!alive || warps > 1) break;
  }
  return { pts, hits, h, end: t };
}

/* ---------- 링크로 나누기 ---------- */
export function encode(s) {
  const n = (v) => Math.round(v).toString(36);
  return ['1', n(s.bpm), n(s.scale), s.boards.map((b) => [b.x1, b.y1, b.x2, b.y2].map((v) => n(v * 4)).join('.') + '.' + b.m).join('_'),
    s.feeders.map((f) => [n(f.x * 4), n(f.y * 4), n(f.e * 2), n(f.o * 2)].join('.')).join('_'),
    s.rings.map((r) => [r.ax, r.ay, r.bx, r.by].map((v) => n(v * 4)).join('.')).join('_')].join('~');
}
export function decode(str) {
  try {
    const p = str.split('~'), v = (x) => { const k = parseInt(x, 36); if (!Number.isFinite(k)) throw 0; return k; };
    if (p[0] !== '1' || p.length < 6) return null;
    const list = (q) => (q ? q.split('_').map((r) => r.split('.')) : []);
    const lim = (x, a, b) => Math.max(a, Math.min(b, x));
    const s = {
      bpm: lim(v(p[1]), 50, 160), scale: lim(v(p[2]), 0, SCALES.length - 1),
      boards: list(p[3]).slice(0, 48).map((a) => ({ x1: v(a[0]) / 4, y1: v(a[1]) / 4, x2: v(a[2]) / 4, y2: v(a[3]) / 4, m: lim(+a[4] || 0, 0, 3) })),
      feeders: list(p[4]).slice(0, 3).map((a) => ({ x: v(a[0]) / 4, y: v(a[1]) / 4, e: v(a[2]) / 2, o: v(a[3]) / 2 })),
      rings: list(p[5]).slice(0, 3).map((a) => ({ ax: v(a[0]) / 4, ay: v(a[1]) / 4, bx: v(a[2]) / 4, by: v(a[3]) / 4 }))
    };
    return s.feeders.length ? s : null;
  } catch { return null; }
}
