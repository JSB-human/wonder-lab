(() => {
  /* ==============================================================
   * 완벽한 원 그리기
   * - 획을 호 길이 기준으로 고르게 다시 뽑은 뒤
   * - 대수적 원 맞춤(Kåsa)으로 시작해 기하학적 최소제곱(가우스-뉴턴)으로 다듬고
   * - 맞춘 원에서 벗어난 반지름 오차(RMS)와 닫힘 정도로 점수를 매깁니다.
   * ============================================================ */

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

  const PC = { resample, pathLength, fitKasa, fitCircle, analyze, liveEstimate, roundScore, grade };
  if (typeof module !== 'undefined' && module.exports) module.exports = PC;
  if (typeof document === 'undefined') return;

  /* ==============================================================
   * UI
   * ============================================================ */
  const $ = (id) => document.getElementById(id);
  const canvas = $('pad');
  const ctx = canvas.getContext('2d');
  const liveEl = $('live');
  const liveNum = $('live-num');
  const liveMsg = $('live-msg');
  const hintEl = $('hint');
  const sheet = $('sheet');
  const bestEl = $('best');
  const srEl = $('sr');
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  let W = 0;
  let H = 0;
  let dpr = 1;
  let mode = 'normal'; // normal | blind
  let stroke = []; // raw points {x, y, t}
  let drawing = false;
  let activePointer = null;
  let live = null;
  let result = null;
  let reveal = 1; // 0..1 stroke reveal progress (blind mode / result animation)
  let rafPending = false;

  const SLUG = 'perfect-circle';
  function readBest() {
    const entry = window.WonderLab?.load?.()[SLUG] || {};
    return { normal: entry.best?.score ?? null, blind: entry.blindBest ?? null };
  }
  function paintBest() {
    const b = readBest();
    const v = mode === 'blind' ? b.blind : b.normal;
    bestEl.textContent = v == null ? '아직 기록 없음' : `최고 ${v.toFixed(1)}`;
    bestEl.setAttribute('aria-label', v == null ? '아직 개인 최고 기록이 없어요' : `${mode === 'blind' ? '눈 감고 모드 ' : ''}개인 최고 ${v.toFixed(1)}점`);
  }

  function minRadius() {
    return Math.max(36, Math.min(W, H) * 0.09);
  }

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 3);
    W = window.innerWidth;
    H = window.innerHeight;
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    canvas.style.width = `${W}px`;
    canvas.style.height = `${H}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    requestRender();
  }

  /* ---------- colours ---------- */
  // local radial error (fraction of r) → colour: 0 % green, ~3 % yellow, ≥8 % red
  function errColor(e) {
    const a = Math.min(1, Math.abs(e) / 0.08);
    const hue = a < 0.375 ? 152 - (a / 0.375) * 104 : 48 - ((a - 0.375) / 0.625) * 44;
    const light = 58 + (a < 0.375 ? 0 : 4);
    return `hsl(${hue.toFixed(0)} 86% ${light}%)`;
  }
  function scoreColor(s) {
    if (s >= 90) return '#34d399';
    if (s >= 75) return '#facc15';
    return '#fb7155';
  }

  /* ---------- drawing ---------- */
  function requestRender() {
    if (rafPending) return;
    rafPending = true;
    requestAnimationFrame(() => { rafPending = false; render(); });
  }

  function drawGrid() {
    ctx.fillStyle = '#0b0e14';
    ctx.fillRect(0, 0, W, H);
    const g = 32;
    ctx.fillStyle = 'rgba(255,255,255,0.055)';
    for (let x = (W % g) / 2; x < W; x += g) {
      for (let y = (H % g) / 2; y < H; y += g) ctx.fillRect(x - 0.75, y - 0.75, 1.5, 1.5);
    }
  }

  function strokeWidth() {
    return Math.max(4, Math.min(7, Math.min(W, H) / 110));
  }

  function drawStroke(fit, upto) {
    const n = Math.max(2, Math.floor(stroke.length * upto));
    if (stroke.length < 2) return;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = strokeWidth();
    for (let i = 1; i < n; i++) {
      const a = stroke[i - 1];
      const b = stroke[i];
      if (fit) {
        const e = (Math.hypot((a.x + b.x) / 2 - fit.cx, (a.y + b.y) / 2 - fit.cy) - fit.r) / fit.r;
        ctx.strokeStyle = errColor(e);
      } else {
        ctx.strokeStyle = '#e8edf7';
      }
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }
  }

  function drawIdeal(fit, alpha = 1) {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = 'rgba(160, 196, 255, 0.55)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([7, 7]);
    ctx.beginPath();
    ctx.arc(fit.cx, fit.cy, fit.r, 0, TAU);
    ctx.stroke();
    ctx.setLineDash([]);
    // centre cross
    ctx.strokeStyle = 'rgba(160, 196, 255, 0.7)';
    ctx.beginPath();
    ctx.moveTo(fit.cx - 7, fit.cy); ctx.lineTo(fit.cx + 7, fit.cy);
    ctx.moveTo(fit.cx, fit.cy - 7); ctx.lineTo(fit.cx, fit.cy + 7);
    ctx.stroke();
    ctx.restore();
  }

  function drawMarker(p, fit, label, color) {
    const ang = Math.atan2(p.y - fit.cy, p.x - fit.cx);
    const ox = Math.cos(ang);
    const oy = Math.sin(ang);
    const lx = p.x + ox * 26;
    const ly = p.y + oy * 26;
    ctx.save();
    ctx.fillStyle = color;
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 4.5, 0, TAU);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(p.x + ox * 8, p.y + oy * 8);
    ctx.lineTo(lx - ox * 6, ly - oy * 6);
    ctx.stroke();
    ctx.font = '700 12px "Noto Sans KR", system-ui, sans-serif';
    ctx.textAlign = ox > 0.3 ? 'left' : ox < -0.3 ? 'right' : 'center';
    ctx.textBaseline = oy > 0.3 ? 'top' : oy < -0.3 ? 'bottom' : 'middle';
    ctx.fillText(label, lx, ly);
    ctx.restore();
  }

  function render() {
    drawGrid();
    if (drawing) {
      if (mode === 'blind') {
        // only a faint pulse where the pen is — the line stays hidden
        const p = stroke[stroke.length - 1];
        if (p) {
          ctx.fillStyle = 'rgba(232, 237, 247, 0.22)';
          ctx.beginPath();
          ctx.arc(p.x, p.y, 10, 0, TAU);
          ctx.fill();
        }
        return;
      }
      drawStroke(live ? live.fit : null, 1);
      return;
    }
    if (!result) return;
    const fit = result.fit;
    if (result.ok) {
      drawIdeal(fit, Math.min(1, reveal * 1.4));
      drawStroke(fit, reveal);
      if (reveal >= 1) {
        const pct = (d) => `${d > 0 ? '+' : ''}${(d * 100).toFixed(1)}%`;
        if (result.bulge.dev > 0.004) drawMarker(result.bulge, fit, `볼록 ${pct(result.bulge.dev)}`, '#fda4af');
        if (result.dent.dev < -0.004) drawMarker(result.dent, fit, `오목 ${pct(result.dent.dev)}`, '#93c5fd');
      }
    } else {
      if (fit && result.code !== 'line' && result.code !== 'short') drawIdeal(fit, 0.5);
      drawStroke(null, 1);
      // mark the start and end of the stroke
      const s = stroke[0];
      const e = stroke[stroke.length - 1];
      if (s && e) {
        ctx.fillStyle = '#34d399';
        ctx.beginPath(); ctx.arc(s.x, s.y, 6, 0, TAU); ctx.fill();
        ctx.fillStyle = '#fb7155';
        ctx.beginPath(); ctx.arc(e.x, e.y, 6, 0, TAU); ctx.fill();
      }
    }
  }

  /* ---------- live HUD ---------- */
  function showLive() {
    liveEl.hidden = false;
    if (mode === 'blind') {
      liveNum.textContent = '?';
      liveNum.style.color = '#e8edf7';
      liveMsg.textContent = '보이지 않아도 계속 그리세요';
      return;
    }
    if (!live) {
      liveNum.textContent = '··';
      liveNum.style.color = '#e8edf7';
      liveMsg.textContent = '계속 그리세요';
      return;
    }
    liveNum.textContent = live.score.toFixed(1);
    liveNum.style.color = scoreColor(live.score);
    const deg = Math.min(360, Math.round(live.sweepDeg));
    liveMsg.textContent = deg < 330 ? `${deg}° · 한 바퀴까지 ${360 - deg}°` : `${deg}° · 이제 손을 떼세요`;
  }

  /* ---------- pointer input ---------- */
  function point(e) {
    return { x: e.clientX, y: e.clientY, t: e.timeStamp };
  }

  function addPoint(p) {
    const last = stroke[stroke.length - 1];
    if (last && Math.hypot(p.x - last.x, p.y - last.y) < 0.75) return;
    stroke.push(p);
  }

  canvas.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (drawing) return;
    e.preventDefault();
    activePointer = e.pointerId;
    try { canvas.setPointerCapture(e.pointerId); } catch { /* ignore */ }
    drawing = true;
    result = null;
    live = null;
    reveal = 1;
    stroke = [point(e)];
    hintEl.hidden = true;
    closeSheet();
    document.body.classList.add('is-drawing');
    showLive();
    requestRender();
  });

  canvas.addEventListener('pointermove', (e) => {
    if (!drawing || e.pointerId !== activePointer) return;
    const list = typeof e.getCoalescedEvents === 'function' ? e.getCoalescedEvents() : [];
    if (list.length) list.forEach((ce) => addPoint(point(ce)));
    else addPoint(point(e));
    live = liveEstimate(stroke);
    showLive();
    requestRender();
  });

  function finish(e) {
    if (!drawing || (e && e.pointerId !== activePointer)) return;
    drawing = false;
    activePointer = null;
    document.body.classList.remove('is-drawing');
    liveEl.hidden = true;
    result = analyze(stroke, { minR: minRadius() });
    if (result.ok) {
      saveRecord(result.score);
      animateReveal();
    } else {
      requestRender();
    }
    openSheet(result);
  }
  canvas.addEventListener('pointerup', finish);
  canvas.addEventListener('pointercancel', finish);
  canvas.addEventListener('lostpointercapture', finish);

  function animateReveal() {
    if (reduceMotion.matches) { reveal = 1; requestRender(); return; }
    const dur = mode === 'blind' ? 1100 : 500;
    const t0 = performance.now();
    reveal = 0;
    const tick = (now) => {
      reveal = Math.min(1, (now - t0) / dur);
      render();
      if (reveal < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }

  /* ---------- records ---------- */
  let lastWasBest = false;
  function saveRecord(score) {
    const prev = readBest();
    if (mode === 'blind') {
      lastWasBest = prev.blind == null || score > prev.blind;
      if (lastWasBest) window.WonderLab?.record({ blindBest: score });
    } else {
      lastWasBest = prev.normal == null || score > prev.normal;
      window.WonderLab?.record({ score }, (b, c) => c.score > b.score);
    }
    paintBest();
  }

  /* ---------- result sheet ---------- */
  const fmt1 = (v) => v.toFixed(1);

  function profileSVG(res) {
    const Wg = 320;
    const Hg = 120;
    const pad = { l: 34, r: 8, t: 10, b: 20 };
    const iw = Wg - pad.l - pad.r;
    const ih = Hg - pad.t - pad.b;
    const maxAbs = Math.max(0.02, ...res.profile.map((p) => Math.abs(p.dev)));
    const lim = Math.ceil(maxAbs * 100 / 2) * 2 / 100; // round up to an even percent
    const xOf = (deg) => pad.l + (Math.min(360, Math.max(0, deg)) / 360) * iw;
    const yOf = (dev) => pad.t + ih / 2 - (dev / lim) * (ih / 2);
    const step = Math.max(1, Math.floor(res.profile.length / 240));
    let d = '';
    res.profile.forEach((p, i) => {
      if (i % step && i !== res.profile.length - 1) return;
      if (p.deg > 360) return;
      d += `${d ? 'L' : 'M'}${xOf(p.deg).toFixed(1)} ${yOf(p.dev).toFixed(1)}`;
    });
    const area = `${d}L${xOf(Math.min(360, res.profile[res.profile.length - 1].deg)).toFixed(1)} ${yOf(0).toFixed(1)}L${xOf(0).toFixed(1)} ${yOf(0).toFixed(1)}Z`;
    const ticks = [0, 90, 180, 270, 360].map((t) => `<line x1="${xOf(t)}" x2="${xOf(t)}" y1="${pad.t}" y2="${pad.t + ih}" class="g-grid"/><text x="${xOf(t)}" y="${Hg - 5}" class="g-lab" text-anchor="middle">${t}°</text>`).join('');
    const pctLab = (lim * 100).toFixed(0);
    return `<svg viewBox="0 0 ${Wg} ${Hg}" class="graph" role="img" aria-label="그리기 시작점부터 각도에 따른 반지름 오차 그래프. 위로 솟으면 볼록, 아래로 꺼지면 오목입니다. 최대 볼록 ${fmt1(res.bulge.dev * 100)}%, 최대 오목 ${fmt1(res.dent.dev * 100)}%.">
      <defs><clipPath id="g-clip"><rect x="${pad.l}" y="${pad.t}" width="${iw}" height="${ih}"/></clipPath></defs>
      ${ticks}
      <line x1="${pad.l}" x2="${pad.l + iw}" y1="${yOf(0)}" y2="${yOf(0)}" class="g-zero"/>
      <text x="${pad.l - 5}" y="${yOf(lim) + 4}" class="g-lab" text-anchor="end">+${pctLab}%</text>
      <text x="${pad.l - 5}" y="${yOf(0) + 4}" class="g-lab" text-anchor="end">0</text>
      <text x="${pad.l - 5}" y="${yOf(-lim) + 2}" class="g-lab" text-anchor="end">−${pctLab}%</text>
      <g clip-path="url(#g-clip)"><path d="${area}" class="g-area"/><path d="${d}" class="g-line"/></g>
    </svg>`;
  }

  function meter(label, value, sub, quality) {
    // quality 0..1 (1 = perfect) drives the little bar
    const q = Math.max(0.03, Math.min(1, quality));
    return `<div class="metric"><div class="metric__top"><span class="metric__label">${label}</span><strong class="mono metric__val">${value}</strong></div>
      <div class="metric__bar" aria-hidden="true"><span style="transform:scaleX(${q.toFixed(3)});background:${q > 0.8 ? '#34d399' : q > 0.55 ? '#facc15' : '#fb7155'}"></span></div>
      <p class="metric__sub">${sub}</p></div>`;
  }

  function openSheet(res) {
    const body = $('sheet-body');
    if (!res.ok) {
      body.innerHTML = `
        <div class="res-head res-head--fail">
          <p class="res-kicker">${mode === 'blind' ? '눈 감고 모드' : '채점할 수 없어요'}</p>
          <h2 class="res-title" id="sheet-title">${res.title}</h2>
          <p class="res-reason">${res.reason}</p>
        </div>
        <p class="res-legend"><span class="dot dot--start"></span>시작점 <span class="dot dot--end"></span>끝점</p>
        <div class="res-actions"><button class="btn btn--primary" type="button" data-act="again">다시 그리기</button></div>`;
      srEl.textContent = `${res.title}. ${res.reason}`;
    } else {
      const closeText = res.closeKind === 'gap'
        ? (res.closeDeg < 1 ? '딱 맞게 닫혔어요' : `${Math.round(res.closeDeg)}° 비었어요`)
        : `${Math.round(res.closeDeg * 2)}° 겹쳤어요`;
      const speed = res.speedCV == null
        ? meter('속도 일정함', '—', '너무 빨리 그려서 측정하지 않았어요. 점수에는 들어가지 않아요.', 0.5)
        : meter('속도 일정함', `변동 ${Math.round(res.speedCV * 100)}%`, '구간별 펜 속도의 변동계수예요. 점수에는 들어가지 않아요.', 1 - res.speedCV / 0.8);
      const best = readBest();
      const bestV = mode === 'blind' ? best.blind : best.normal;
      body.innerHTML = `
        <div class="res-head">
          <p class="res-kicker">${mode === 'blind' ? '눈 감고 모드 · ' : ''}${lastWasBest ? '<span class="res-new">개인 최고 기록!</span>' : `개인 최고 ${bestV != null ? fmt1(bestV) : '—'}`}</p>
          <div class="res-score"><strong class="mono" style="color:${scoreColor(res.score)}">${fmt1(res.score)}</strong><span class="mono">/ 100</span></div>
          <h2 class="res-title" id="sheet-title">${grade(res.score)}</h2>
          <p class="res-reason">반지름 ${Math.round(res.fit.r)}px · ${res.dir > 0 ? '시계 방향' : '반시계 방향'} · ${Math.round(Math.min(res.sweepDeg, 999))}° 회전</p>
        </div>
        <div class="metrics">
          ${meter('둥글기', `오차 ${fmt1(res.rms * 100)}%`, `맞춘 원에서 평균 ${fmt1(res.rmsPx)}px 벗어났어요 (반지름 대비 RMS).`, 1 - res.rms / 0.1)}
          ${meter('닫힘', closeText, `시작점과 끝점 사이 ${Math.round(res.gapPx)}px${res.closurePenalty >= 0.1 ? ` · ${fmt1(res.closurePenalty)}점 감점` : ' · 감점 없음'}`, 1 - res.closurePenalty / 20)}
          ${meter('균일함', `${fmt1(res.uniform * 100)}%`, '15°씩 나눈 구간 평균 반지름의 최대–최소 차이예요.', 1 - res.uniform / 0.2)}
          ${speed}
        </div>
        <figure class="graph-wrap">
          <figcaption>반지름 vs 각도 <span>시작점부터 그린 방향으로</span></figcaption>
          ${profileSVG(res)}
        </figure>
        <div class="res-actions">
          <button class="btn btn--primary" type="button" data-act="again">다시 그리기</button>
          <button class="btn" type="button" data-act="share">점수 공유</button>
        </div>`;
      srEl.textContent = `${fmt1(res.score)}점, ${grade(res.score)}. 반지름 오차 ${fmt1(res.rms * 100)}퍼센트.`;
    }
    sheet.hidden = false;
    requestAnimationFrame(() => sheet.classList.add('is-open'));
  }

  function closeSheet() {
    sheet.classList.remove('is-open');
    sheet.hidden = true;
  }

  function reset() {
    closeSheet();
    result = null;
    stroke = [];
    live = null;
    hintEl.hidden = false;
    requestRender();
    canvas.focus({ preventScroll: true });
  }

  sheet.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-act]');
    if (!btn) return;
    if (btn.dataset.act === 'again') reset();
    if (btn.dataset.act === 'share' && result && result.ok) {
      const blind = mode === 'blind' ? '눈 감고 ' : '';
      window.WonderLab?.share({
        title: '완벽한 원 그리기',
        text: `손으로 ${blind}원을 그려서 ${fmt1(result.score)}점 나왔어요 (${grade(result.score)}). 당신은 몇 점?`
      });
    }
  });
  $('sheet-close').addEventListener('click', reset);

  /* ---------- mode switch ---------- */
  document.querySelectorAll('[data-mode]').forEach((btn) => {
    btn.addEventListener('click', () => {
      mode = btn.dataset.mode;
      document.querySelectorAll('[data-mode]').forEach((b) => b.setAttribute('aria-checked', String(b === btn)));
      document.body.classList.toggle('is-blind', mode === 'blind');
      $('hint-text').textContent = mode === 'blind'
        ? '선이 보이지 않아요. 감으로 한 바퀴 그리고 손을 떼면 공개됩니다.'
        : '화면 아무 곳에나 한 번에 원을 그려 보세요';
      paintBest();
      reset();
    });
  });

  /* ---------- help dialog ---------- */
  const help = $('help');
  $('btn-help').addEventListener('click', () => {
    if (typeof help.showModal === 'function') help.showModal();
    else help.setAttribute('open', '');
  });
  help.addEventListener('click', (e) => {
    if (e.target === help || e.target.closest('[data-close]')) {
      if (typeof help.close === 'function') help.close();
      else help.removeAttribute('open');
    }
  });

  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !help.open && result) reset();
    if ((e.key === 'r' || e.key === 'R') && !e.ctrlKey && !e.metaKey && !help.open && !drawing && document.activeElement?.tagName !== 'INPUT') reset();
  });

  window.addEventListener('resize', resize);
  // block page gestures (pinch / pull-to-refresh) that start on the canvas
  canvas.addEventListener('touchstart', (e) => e.preventDefault(), { passive: false });

  resize();
  paintBest();
})();
