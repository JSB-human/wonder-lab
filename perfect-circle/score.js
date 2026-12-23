/* 원 맞추기와 채점: 획을 고르게 다시 뽑고, 대수적 원 맞춤(Kåsa)을 가우스-뉴턴으로 다듬은 뒤 반지름 오차(RMS)와 닫힘으로 점수를 매긴다. */
const TAU = Math.PI * 2;
const MIN_SWEEP = (330 / 360) * TAU; // 이보다 적게 돌면 "덜 그렸어요"
const MAX_SWEEP = (420 / 360) * TAU; // 이보다 많이 돌면 "한 바퀴만"
const REVERSE_TOL = 0.42; // rad (~24°) 이상 거꾸로 가면 실패

/* ---------- geometry ---------- */
function resample(points, step) {
  if (points.length < 2) return points.slice();
  const out = [{ ...points[0] }];
  let carry = 0;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1];
    const b = points[i];
    const seg = Math.hypot(b.x - a.x, b.y - a.y);
    if (seg === 0) continue;
    let d = step - carry;
    while (d <= seg) {
      const f = d / seg;
      out.push({ x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f, t: a.t + (b.t - a.t) * f, src: i });
      d += step;
    }
    carry = seg - (d - step);
  }
  const last = points[points.length - 1];
  const tail = out[out.length - 1];
  if (Math.hypot(last.x - tail.x, last.y - tail.y) > step * 0.35) out.push({ ...last, src: points.length - 1 });
  return out;
}

function pathLength(points) {
  let L = 0;
  for (let i = 1; i < points.length; i++) L += Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y);
  return L;
}

function solve3(m, v) {
  // Cramer's rule for a 3x3 system
  const det = (a) => a[0][0] * (a[1][1] * a[2][2] - a[1][2] * a[2][1])
    - a[0][1] * (a[1][0] * a[2][2] - a[1][2] * a[2][0])
    + a[0][2] * (a[1][0] * a[2][1] - a[1][1] * a[2][0]);
  const D = det(m);
  if (!Number.isFinite(D) || Math.abs(D) < 1e-12) return null;
  const col = (k) => m.map((row, i) => row.map((x, j) => (j === k ? v[i] : x)));
  return [det(col(0)) / D, det(col(1)) / D, det(col(2)) / D];
}

/** Kåsa algebraic fit: minimise Σ(x²+y²+Dx+Ey+F)². Coordinates are centred for stability. */
function fitKasa(pts) {
  const n = pts.length;
  if (n < 3) return null;
  let mx = 0;
  let my = 0;
  for (const p of pts) { mx += p.x; my += p.y; }
  mx /= n; my /= n;
  let Sxx = 0, Syy = 0, Sxy = 0, Sx = 0, Sy = 0, Sxz = 0, Syz = 0, Sz = 0;
  for (const p of pts) {
    const x = p.x - mx;
    const y = p.y - my;
    const z = x * x + y * y;
    Sxx += x * x; Syy += y * y; Sxy += x * y; Sx += x; Sy += y;
    Sxz += x * z; Syz += y * z; Sz += z;
  }
  const sol = solve3([[Sxx, Sxy, Sx], [Sxy, Syy, Sy], [Sx, Sy, n]], [-Sxz, -Syz, -Sz]);
  if (!sol) return null;
  const [D, E, F] = sol;
  const cx = -D / 2;
  const cy = -E / 2;
  const r2 = cx * cx + cy * cy - F;
  if (!(r2 > 0)) return null;
  return { cx: cx + mx, cy: cy + my, r: Math.sqrt(r2) };
}

/** Geometric least squares (minimise Σ(dist−r)²) refined from the Kåsa start by Gauss–Newton. */
function fitCircle(pts) {
  let c = fitKasa(pts);
  if (!c) return null;
  const cost = (k) => pts.reduce((s, p) => { const d = Math.hypot(p.x - k.cx, p.y - k.cy) - k.r; return s + d * d; }, 0);
  let best = cost(c);
  for (let it = 0; it < 12; it++) {
    let JtJ = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
    const Jtr = [0, 0, 0];
    for (const p of pts) {
      const dx = p.x - c.cx;
      const dy = p.y - c.cy;
      const d = Math.hypot(dx, dy) || 1e-9;
      const res = d - c.r;
      const J = [-dx / d, -dy / d, -1];
      for (let a = 0; a < 3; a++) {
        Jtr[a] += J[a] * res;
        for (let b = 0; b < 3; b++) JtJ[a][b] += J[a] * J[b];
      }
    }
    const step = solve3(JtJ, Jtr.map((v) => -v));
    if (!step) break;
    const next = { cx: c.cx + step[0], cy: c.cy + step[1], r: c.r + step[2] };
    const nc = cost(next);
    if (!(next.r > 0) || !(nc <= best)) break;
    const gain = best - nc;
    c = next;
    best = nc;
    if (gain < 1e-6 * (best + 1e-9)) break;
  }
  return c;
}

/* ---------- scoring ---------- */
function roundScore(rms) {
  // rms is the RMS radial error as a fraction of the radius
  return 100 - 400 * rms - 3000 * rms * rms;
}
const clampScore = (s) => Math.round(Math.max(0, Math.min(100, s)) * 10) / 10;

function angularTrack(pts, fit) {
  // unwrap the polar angle of every point around the fitted centre
  const angs = [];
  let prev = Math.atan2(pts[0].y - fit.cy, pts[0].x - fit.cx);
  let acc = 0;
  angs.push(0);
  for (let i = 1; i < pts.length; i++) {
    const a = Math.atan2(pts[i].y - fit.cy, pts[i].x - fit.cx);
    let d = a - prev;
    if (d > Math.PI) d -= TAU;
    if (d < -Math.PI) d += TAU;
    acc += d;
    angs.push(acc);
    prev = a;
  }
  return angs;
}

function speedVariation(raw) {
  // coefficient of variation of pen speed over ~50 ms windows, trimming the first and last 10 %
  if (raw.length < 6) return null;
  const t0 = raw[0].t;
  const T = raw[raw.length - 1].t - t0;
  if (!(T >= 400)) return null;
  const W = 50;
  const n = Math.floor(T / W);
  const dist = new Array(n).fill(0);
  for (let i = 1; i < raw.length; i++) {
    const k = Math.min(n - 1, Math.floor((raw[i].t - t0) / W));
    dist[k] += Math.hypot(raw[i].x - raw[i - 1].x, raw[i].y - raw[i - 1].y);
  }
  const lo = Math.floor(n * 0.1);
  const hi = Math.ceil(n * 0.9);
  const v = dist.slice(lo, hi);
  if (v.length < 4) return null;
  const mean = v.reduce((a, b) => a + b, 0) / v.length;
  if (mean <= 0) return null;
  const sd = Math.sqrt(v.reduce((s, x) => s + (x - mean) * (x - mean), 0) / v.length);
  return sd / mean;
}

/**
 * Analyse a finished stroke.
 * raw: [{x, y, t}] in CSS pixels / ms. opts.minR: smallest acceptable radius.
 */
function analyze(raw, opts = {}) {
  const minR = opts.minR ?? 40;
  if (raw.length < 8 || pathLength(raw) < 60) {
    return { ok: false, code: 'short', title: '너무 짧아요', reason: '손을 떼지 말고 한 번에 크게 한 바퀴 그려 주세요.' };
  }
  const L = pathLength(raw);
  const step = Math.max(1.5, L / 720);
  const pts = resample(raw, step);
  const fit = fitCircle(pts);
  if (!fit || !Number.isFinite(fit.r)) {
    return { ok: false, code: 'line', title: '원이 아니에요', reason: '직선에 가까워서 원을 맞출 수 없어요. 둥글게 한 바퀴 그려 주세요.' };
  }
  if (fit.r > 20000 || L < fit.r * 2) {
    return { ok: false, code: 'line', title: '원이 아니에요', reason: '거의 직선이에요. 시작점으로 돌아오도록 한 바퀴 그려 주세요.' };
  }
  const angs = angularTrack(pts, fit);
  const sweepSigned = angs[angs.length - 1];
  const dir = sweepSigned >= 0 ? 1 : -1; // canvas y points down: +1 = clockwise on screen
  const sweep = Math.abs(sweepSigned);

  // direction reversal: progress must never fall far behind its own maximum
  let maxProg = 0;
  let reversedAt = -1;
  for (let i = 0; i < angs.length; i++) {
    const p = angs[i] * dir;
    if (p > maxProg) maxProg = p;
    else if (maxProg - p > REVERSE_TOL) { reversedAt = i; break; }
  }
  const base = { fit, pts, angs, dir, sweepDeg: (sweep * 180) / Math.PI };
  if (reversedAt >= 0) {
    return { ...base, ok: false, code: 'reverse', title: '방향이 바뀌었어요', reason: '그리다가 거꾸로 되돌아갔어요. 한 방향으로만 돌아 주세요.' };
  }
  if (fit.r < minR) {
    return { ...base, ok: false, code: 'small', title: '너무 작아요', reason: `반지름이 ${Math.round(fit.r)}px이에요. 적어도 ${Math.round(minR)}px 이상으로 크게 그려 주세요.` };
  }
  if (sweep < MIN_SWEEP) {
    return { ...base, ok: false, code: 'partial', title: '덜 그렸어요', reason: `${Math.round(base.sweepDeg)}°만 돌았어요. 시작한 곳까지 이어서 원을 닫아 주세요.` };
  }
  if (sweep > MAX_SWEEP) {
    return { ...base, ok: false, code: 'over', title: '한 바퀴만 그려 주세요', reason: `${Math.round(base.sweepDeg)}°를 돌았어요. 시작한 곳에서 멈추면 됩니다.` };
  }

  // radial error profile
  const devs = pts.map((p) => (Math.hypot(p.x - fit.cx, p.y - fit.cy) - fit.r) / fit.r);
  const rms = Math.sqrt(devs.reduce((s, d) => s + d * d, 0) / devs.length);

  // closure: missing / overlapping arc plus the radial step between the two ends
  const closeDeg = sweep < TAU ? 360 - base.sweepDeg : (base.sweepDeg - 360) * 0.5;
  const endStep = Math.abs(devs[devs.length - 1] - devs[0]);
  const gapPx = Math.hypot(raw[raw.length - 1].x - raw[0].x, raw[raw.length - 1].y - raw[0].y);
  const closurePenalty = Math.min(20, Math.max(0, closeDeg - 2) * 0.25 + Math.max(0, endStep - 0.005) * 50);

  // uniformity: binned mean radius over angle (24 bins of 15° along the drawing direction)
  const BINS = 24;
  const sum = new Array(BINS).fill(0);
  const cnt = new Array(BINS).fill(0);
  for (let i = 0; i < pts.length; i++) {
    const prog = angs[i] * dir;
    if (prog >= TAU) continue;
    const k = Math.min(BINS - 1, Math.floor((prog / TAU) * BINS));
    sum[k] += devs[i];
    cnt[k] += 1;
  }
  const means = sum.map((s, k) => (cnt[k] ? s / cnt[k] : null)).filter((v) => v !== null);
  const uniform = means.length ? Math.max(...means) - Math.min(...means) : 0;

  let iMax = 0;
  let iMin = 0;
  for (let i = 1; i < devs.length; i++) {
    if (devs[i] > devs[iMax]) iMax = i;
    if (devs[i] < devs[iMin]) iMin = i;
  }

  const score = clampScore(roundScore(rms) - closurePenalty);
  return {
    ...base,
    ok: true,
    score,
    rms,
    rmsPx: rms * fit.r,
    closeDeg,
    closeKind: sweep < TAU ? 'gap' : 'overlap',
    endStep,
    gapPx,
    closurePenalty,
    uniform,
    speedCV: speedVariation(raw),
    devs,
    profile: pts.map((p, i) => ({ deg: (angs[i] * dir * 180) / Math.PI, dev: devs[i] })),
    bulge: { x: pts[iMax].x, y: pts[iMax].y, dev: devs[iMax] },
    dent: { x: pts[iMin].x, y: pts[iMin].y, dev: devs[iMin] }
  };
}

/** Cheap estimate while the pen is still moving. */
function liveEstimate(raw) {
  if (raw.length < 10) return null;
  const L = pathLength(raw);
  if (L < 80) return null;
  const pts = resample(raw, Math.max(2, L / 240));
  const fit = fitCircle(pts);
  if (!fit || fit.r > 20000 || L < fit.r * 0.9) return null;
  const angs = angularTrack(pts, fit);
  const sweep = Math.abs(angs[angs.length - 1]);
  let s2 = 0;
  for (const p of pts) { const d = (Math.hypot(p.x - fit.cx, p.y - fit.cy) - fit.r) / fit.r; s2 += d * d; }
  const rms = Math.sqrt(s2 / pts.length);
  return { fit, sweep, sweepDeg: (sweep * 180) / Math.PI, score: clampScore(roundScore(rms)) };
}

function grade(score) {
  if (score >= 98) return '사람 컴퍼스';
  if (score >= 95) return '놀랍도록 둥글어요';
  if (score >= 90) return '아주 둥글어요';
  if (score >= 80) return '꽤 둥글어요';
  if (score >= 65) return '달걀에 가까워요';
  if (score >= 45) return '찌그러진 감자';
  return '원… 이었던 무언가';
}

export { TAU, resample, pathLength, fitCircle, analyze, liveEstimate, roundScore, grade };
