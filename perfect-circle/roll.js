// 채점이 끝난 원을 분필받침 위로 굴려 본다. 둥글수록 조용히 미끄러지고, 찌그러질수록 덜컹거린다.
import { clamp, lerp } from '../lib/kit.js';
const TAU = Math.PI * 2;

/** pts: 중심을 뺀 [x, y] 점들. home: 원래 자리. 받침 위를 한 바퀴 돌아 제자리로 온다. */
export function roller({ pts, home, r, floor, W, mood, on = {} }) {
  const big = r, z = clamp(Math.min(W * .17, floor * .2) / r, .4, 1); r *= z; // 구를 때는 조금 작아져야 받침 위가 넓다
  const n = 96, P = Array.from({ length: n }, (_, i) => pts[Math.min(pts.length - 1, Math.round(i / n * pts.length))].map((v) => v * z));
  // 각도마다 가장 아래로 튀어나온 점: 그 거리가 받침에서 중심까지의 높이가 된다
  const low = (a) => { const c = Math.cos(a), s = Math.sin(a); let h = -1e9, k = 0; for (let i = 0; i < n; i++) { const y = P[i][0] * s + P[i][1] * c; if (y > h) { h = y; k = i; } } return [h, k]; };
  let sum = 0; for (let i = 0; i < 72; i++) sum += low(i / 72 * TAU)[0]; const mean = sum / 72, v0 = (W + r * 2) / 2.5 / mean;
  const S = { x: home.x, y: home.y, a: 0, sq: 1, state: 'peel', t: 0, k: 0, hit: 0, lap: 0, face: 0, done: false, r, mood, z: 1 / z };
  S.step = (dt) => {
    S.t += dt; S.hit = Math.max(0, S.hit - dt * 3.5); S.sq = lerp(S.sq, 1, 1 - Math.exp(-14 * dt)); if (S.state !== 'peel') S.z = lerp(S.z, S.state === 'hop' ? 1 / z : 1, 1 - Math.exp(-(S.state === 'hop' ? 7 : 11) * dt));
    if (S.state === 'peel') { S.face = clamp(S.t * 5); S.a = Math.sin(S.t * 34) * .05 * clamp(1 - S.t * 1.6); if (S.t > .5) { S.state = 'drop'; S.t = 0; S.vy = -260; S.a = 0; on.go?.(S); } return; }
    if (S.state === 'drop') { S.vy += 2600 * dt; S.y += S.vy * dt; const [h, k] = low(S.a); if (S.y >= floor - h) { S.y = floor - h; S.k = k; S.sq = .8; S.hit = 1; S.state = 'roll'; S.t = 0; on.thump?.(S, 1.2); } return; }
    if (S.state === 'roll') {
      for (let left = dt; left > 0; left -= .004) { const q = Math.min(left, .004), [h, k] = low(S.a), w = v0 * Math.sqrt(clamp(1 - 9 * (h / mean - 1), .1, 2.4)) * clamp(.25 + S.t * 1.6); S.a += w * q; S.x += w * h * q; S.y = floor - h; const jump = Math.abs(k - S.k), j = Math.min(jump, n - jump) / n * 360; if (j > 15) { S.hit = Math.min(1, j / 50); S.sq = 1 - Math.min(.16, j / 360); on.thump?.(S, clamp(j / 55, .15, 1)); } S.k = k; S.w = w; }
      on.roll?.(S, dt); if (S.x > W + r * 1.3 && !S.lap) { S.lap = 1; S.x = -r * 1.3; }
      if (S.lap && S.x >= home.x - r * .9) { S.state = 'hop'; S.t = 0; S.x0 = S.x; S.y0 = S.y; S.a0 = S.a; S.a1 = Math.ceil(S.a / TAU + .15) * TAU; on.hop?.(S); } return;
    }
    if (S.state === 'hop') { const u = clamp(S.t / .55), e = u * u * (3 - 2 * u); S.x = lerp(S.x0, home.x, e); S.y = lerp(S.y0, home.y, u) - Math.sin(u * Math.PI) * r * .7; S.a = lerp(S.a0, S.a1, e); S.face = clamp((1 - u) * 3); if (u >= 1) { S.done = true; S.big = big; on.land?.(S); } }
  };
  S.path = (g) => { g.beginPath(); P.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); };
  S.draw = (g, stroke, w) => {
    g.save(); g.globalAlpha = .28; g.fillStyle = '#06140c'; const up = clamp((floor - S.y - r) / 200); g.beginPath(); g.ellipse(S.x + 8, floor - 3, r * .7 * (1 - up * .5), 5, 0, 0, TAU); g.fill(); g.globalAlpha = 1;
    g.translate(S.x, S.y); g.translate(0, mean); g.scale((2 - S.sq) * S.z, S.sq * S.z); g.translate(0, -mean); g.rotate(S.a); w /= S.z; S.path(g); g.fillStyle = 'rgba(243,241,228,.13)'; g.fill(); g.lineJoin = 'round'; g.lineWidth = w; stroke(g);
    if (S.face > 0) { const e = r * .1, ex = r * .27, ey = -r * .12; g.globalAlpha = S.face; g.fillStyle = g.strokeStyle = '#fbfaf0'; g.lineCap = 'round'; g.lineWidth = Math.max(2.4, r * .045); const ow = S.hit > .35;
      for (const m of [-1, 1]) { g.beginPath(); if (ow) { g.moveTo(m * ex - e, ey - e * .8); g.lineTo(m * ex + (m < 0 ? e : -e), ey); g.lineTo(m * ex - e, ey + e * .8); if (m > 0) { g.beginPath(); g.moveTo(m * ex + e, ey - e * .8); g.lineTo(m * ex - e, ey); g.lineTo(m * ex + e, ey + e * .8); } g.stroke(); } else if (mood === 2) { g.arc(m * ex, ey + e * .4, e, Math.PI * 1.1, Math.PI * 1.9); g.stroke(); } else { g.ellipse(m * ex, ey, e * .72, e, 0, 0, TAU); g.fill(); g.fillStyle = '#24483a'; g.beginPath(); g.arc(m * ex + e * .15, ey + e * .1, e * .4, 0, TAU); g.fill(); g.fillStyle = '#fbfaf0'; } }
      g.beginPath(); if (ow) g.ellipse(0, r * .24, r * .09, r * .12, 0, 0, TAU); else if (mood === 2) g.arc(0, r * .06, r * .22, .35, Math.PI - .35); else if (mood === 1) g.arc(0, r * .1, r * .15, .5, Math.PI - .5); else { g.moveTo(-r * .2, r * .24); g.quadraticCurveTo(-r * .1, r * .13, 0, r * .24); g.quadraticCurveTo(r * .1, r * .35, r * .2, r * .24); } g.stroke(); }
    g.restore();
  };
  return S;
}

/** 다 잇지 못한 선은 힘이 빠져 받침 위로 흘러내린다. */
export function limp(raw, floor, W) {
  const L = [0]; for (let i = 1; i < raw.length; i++) L.push(L[i - 1] + Math.hypot(raw[i].x - raw[i - 1].x, raw[i].y - raw[i - 1].y)); const len = L[L.length - 1]; if (len < 50) return null;
  const n = Math.round(clamp(len / 9, 10, 90)), d = len / n, p = []; for (let i = 0, k = 0; i <= n; i++) { const s = i * d; while (k < raw.length - 2 && L[k + 1] < s) k++; const u = clamp((s - L[k]) / Math.max(1e-6, L[k + 1] - L[k])), x = lerp(raw[k].x, raw[k + 1].x, u), y = lerp(raw[k].y, raw[k + 1].y, u); p.push({ x, y, ox: x, oy: y, hold: i / n * .32 }); }
  let t = 0, hits = 0, acc = 0;
  return { step(dt, thud) {
    t += dt; acc += Math.min(dt, .04); if (t > 4) return; while (acc > 1 / 120) { acc -= 1 / 120;
      for (const q of p) { if (t < q.hold) continue; const vx = (q.x - q.ox) * .994, vy = (q.y - q.oy) * .994; q.ox = q.x; q.oy = q.y; q.x += vx; q.y += vy + .11; if (q.y > floor - 5) { q.y = floor - 5; q.ox = q.x - (q.x - q.ox) * .55; if (vy > 1.6 && hits < 14) { hits++; thud(q, clamp(vy / 7)); } q.oy = q.y; } q.x = clamp(q.x, 12, W - 12); }
      for (let k = 0; k < 7; k++) for (let i = 0; i < p.length - 1; i++) { const a = p[i], b = p[i + 1], dx = b.x - a.x, dy = b.y - a.y, l = Math.hypot(dx, dy) || 1, f = (l - d) / l / 2; a.x += dx * f; a.y += dy * f; b.x -= dx * f; b.y -= dy * f; } }
  }, draw(g, stroke, w) { g.lineCap = g.lineJoin = 'round'; g.lineWidth = w; g.beginPath(); g.moveTo(p[0].x, p[0].y); for (let i = 1; i < p.length - 1; i++) g.quadraticCurveTo(p[i].x, p[i].y, (p[i].x + p[i + 1].x) / 2, (p[i].y + p[i + 1].y) / 2); g.lineTo(p[p.length - 1].x, p[p.length - 1].y); stroke(g); } };
}
