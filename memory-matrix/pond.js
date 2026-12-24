/* 연못에 사는 것들: 연꽃, 비단잉어, 개구리, 무리 지어 글자를 만드는 반딧불이 */
const TAU = Math.PI * 2, C = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const sheet = (w, h) => { const c = document.createElement('canvas'); c.width = Math.ceil(w); c.height = Math.ceil(h); return c; };
export const backOut = (t) => { const c = 1.9, u = C(t) - 1; return 1 + (c + 1) * u * u * u + c * u * u; };

/* ---------- 연꽃: 봉오리에서 활짝까지 12장을 미리 그려 둔다 ---------- */
const F = 12, FS = 190;
export function lotusSheet(white) {
  const c = sheet(FS * F, FS), g = c.getContext('2d');
  const petal = (a, len, wid, tip, mid) => { g.save(); g.rotate(a); const q = g.createLinearGradient(0, 0, 0, -len); q.addColorStop(0, '#fff6df'); q.addColorStop(.45, mid); q.addColorStop(1, tip); g.fillStyle = q; g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(-wid, -len * .3, -wid * .9, -len * .8, 0, -len); g.bezierCurveTo(wid * .9, -len * .8, wid, -len * .3, 0, 0); g.fill(); g.strokeStyle = 'rgba(150,50,90,.28)'; g.lineWidth = 1; g.stroke(); g.restore(); };
  for (let f = 0; f < F; f++) {
    const k = (f + 1) / F; g.save(); g.translate(FS * (f + .5), FS / 2);
    const rows = [[9, 88, 21, white ? '#f3dfe6' : '#e0578c', white ? '#fffaf4' : '#f7a9c4', .2], [8, 68, 19, white ? '#f8e6ea' : '#ec7ba6', white ? '#ffffff' : '#fbc6d6', 0], [7, 46, 15, white ? '#fdeef0' : '#f49dbd', '#fff0f0', .3]];
    rows.forEach(([n, len, wid, tip, mid, off], r) => { const o = C(k * 1.5 - r * .16, .12, 1); for (let i = 0; i < n; i++) petal(i / n * TAU + off, len * (.34 + .66 * o), wid * (.5 + .5 * o), tip, mid); });
    if (k > .4) { const o = C((k - .4) / .6), q = g.createRadialGradient(0, 0, 1, 0, 0, 17 * o); q.addColorStop(0, '#ffef9a'); q.addColorStop(1, '#eeb63c'); g.fillStyle = q; g.beginPath(); g.arc(0, 0, 15 * o, 0, TAU); g.fill(); g.fillStyle = '#b9791c'; for (let i = 0; i < 9; i++) { g.beginPath(); g.arc(Math.cos(i * .7) * 9 * o, Math.sin(i * .7) * 9 * o, 1.4, 0, TAU); g.fill(); } }
    g.restore();
  }
  return c;
}
export function drawLotus(g, sh, x, y, r, k, rot) {
  if (k < .02) return; const f = Math.min(F - 1, Math.floor(C(k) * F)), s = r * 2 * (.55 + .45 * k); g.save(); g.translate(x, y); g.rotate(rot); g.drawImage(sh, f * FS, 0, FS, FS, -s / 2, -s / 2, s, s); g.restore();
}

/* ---------- 비단잉어 ---------- */
const KOI = [['#f6f1e4', '#e2502c'], ['#f08a2c', '#fbe3b0'], ['#f7f2e8', '#2b2b30'], ['#f4b63a', '#fff1c4'], ['#fbf6ee', '#e4582f']], PROF = [.34, .72, .95, 1, .92, .76, .56, .36, .2];
export class Koi {
  constructor(i, w, h) { this.i = i; this.c = KOI[i % KOI.length]; this.x = Math.random() * w; this.y = Math.random() * h; this.a = Math.random() * TAU; this.v = 26; this.w = Math.random() * 9; this.goal = null; this.len = 1; this.p = Array.from({ length: 9 }, () => [this.x, this.y]); this.hop = null; this.spot = [1 + (i % 3), 4 + (i % 2)]; }
  /** 손이 닿은 곳으로 온다 */
  call(x, y) { this.goal = { x: x + (Math.random() - .5) * 40, y: y + (Math.random() - .5) * 40, t: 2.4 }; }
  /** 물 위로 뛰어오른다 */
  leap(x0, y0, x1, y1, h, wait = 0) { this.hop = { x0, y0, x1, y1, h, t: -wait, d: 1.05 }; }
  step(dt, T, w, h, L, splash) {
    this.len = L; const o = this.hop;
    if (o) {
      const was = o.t; o.t += dt; if (was < 0 && o.t >= 0) { splash(o.x0, o.y0, 0); this.p.forEach((q) => { q[0] = o.x0; q[1] = o.y0; }); }
      if (o.t >= 0) { const k = C(o.t / o.d), x = o.x0 + (o.x1 - o.x0) * k, y = o.y0 + (o.y1 - o.y0) * k - Math.sin(k * Math.PI) * o.h; this.a = Math.atan2(y - this.y, x - this.x); this.x = x; this.y = y; if (k >= 1) { splash(x, y, 1); this.hop = null; this.a = Math.random() * TAU; } }
    }
    if (!this.hop || this.hop.t < 0) {
      let ta = this.a + Math.sin(T * .5 + this.w) * .8, v = 24; const q = this.goal;
      if (q) { ta = Math.atan2(q.y - this.y, q.x - this.x); const d = Math.hypot(q.x - this.x, q.y - this.y); v = 50 + Math.min(210, d * 1.4); if ((q.t -= dt) < 0 || d < 22) this.goal = null; }
      else if (this.x < 10 || this.y < 40 || this.x > w - 10 || this.y > h - 60) { ta = Math.atan2(h / 2 - this.y, w / 2 - this.x); v = 34; }
      this.a += Math.atan2(Math.sin(ta - this.a), Math.cos(ta - this.a)) * Math.min(1, dt * (q ? 5 : 1.3)); this.v += (v - this.v) * Math.min(1, dt * 4); this.x += Math.cos(this.a) * this.v * dt; this.y += Math.sin(this.a) * this.v * dt;
    }
    const s = L / 8.5, wag = Math.sin(T * (4 + this.v * .05) + this.w) * L * .035; this.p[0][0] = this.x; this.p[0][1] = this.y;
    for (let i = 1; i < 9; i++) { const a = this.p[i - 1], b = this.p[i]; let dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy) || 1; if (d > s) { b[0] = a[0] + dx / d * s; b[1] = a[1] + dy / d * s; } if (i > 5) { b[0] += -dy / d * wag * dt * 22 * (i - 5); b[1] += dx / d * wag * dt * 22 * (i - 5); } }
  }
  draw(g, up = 1) {
    const P = this.p, R = this.len * .115 * up, n = P.length, N = P.map((p, i) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(n - 1, i + 1)], x = a[0] - b[0], y = a[1] - b[1], d = Math.hypot(x, y) || 1; return [-y / d, x / d, x / d, y / d]; });
    const side = (m, k = 1) => P.map((p, i) => [p[0] + N[i][0] * PROF[i] * R * m * k, p[1] + N[i][1] * PROF[i] * R * m * k]);
    const fin = (i, m, l, o) => { const p = P[i], a = Math.atan2(N[i][1] * m, N[i][0] * m) - m * .75; g.beginPath(); g.ellipse(p[0] + N[i][0] * m * R * .9 + Math.cos(a) * l * .4, p[1] + N[i][1] * m * R * .9 + Math.sin(a) * l * .4, l * .6, l * .28, a, 0, TAU); g.fill(); };
    g.fillStyle = 'rgba(255,238,214,.55)'; for (const m of [-1, 1]) { fin(2, m, R * 1.7); fin(5, m, R); }
    const t = P[n - 1], u = N[n - 1]; g.beginPath(); g.moveTo(t[0] + u[2] * R * .4, t[1] + u[3] * R * .4); g.quadraticCurveTo(t[0] - u[2] * R + u[0] * R * .4, t[1] - u[3] * R + u[1] * R * .4, t[0] - u[2] * R * 2.6 + u[0] * R * 1.1, t[1] - u[3] * R * 2.6 + u[1] * R * 1.1); g.quadraticCurveTo(t[0] - u[2] * R * 1.5, t[1] - u[3] * R * 1.5, t[0] - u[2] * R * 2.6 - u[0] * R * 1.1, t[1] - u[3] * R * 2.6 - u[1] * R * 1.1); g.quadraticCurveTo(t[0] - u[2] * R - u[0] * R * .4, t[1] - u[3] * R - u[1] * R * .4, t[0] + u[2] * R * .4, t[1] + u[3] * R * .4); g.fill();
    const A = side(1), B = side(-1).reverse(), h = N[0]; g.fillStyle = this.c[0]; g.beginPath(); g.moveTo(P[0][0] + h[2] * R * .7, P[0][1] + h[3] * R * .7); for (const L of [A, B]) L.forEach((q, i) => { const z = L[i + 1]; if (z) g.quadraticCurveTo(q[0], q[1], (q[0] + z[0]) / 2, (q[1] + z[1]) / 2); else g.lineTo(q[0], q[1]); }); g.closePath(); g.fill();
    g.fillStyle = this.c[1]; for (const i of this.spot) { const p = P[i]; g.beginPath(); g.ellipse(p[0] + N[i][0] * R * .15, p[1] + N[i][1] * R * .15, R * .95, R * .66, Math.atan2(N[i][3], N[i][2]), 0, TAU); g.fill(); } g.beginPath(); g.arc(P[0][0], P[0][1], R * .34, 0, TAU); g.fill();
    g.fillStyle = '#15181a'; for (const m of [-1, 1]) { g.beginPath(); g.arc(P[0][0] + h[0] * m * R * .36 + h[2] * R * .2, P[0][1] + h[1] * m * R * .36 + h[3] * R * .2, R * .1, 0, TAU); g.fill(); }
  }
}

/* ---------- 개구리: s는 몸 반폭. belly 배 속 불빛, sac 울음주머니, lid 눈꺼풀, tongue [x, y, 0~1] ---------- */
export function drawFrog(g, x, y, s, { belly = 0, sac = 0, lid = 0, tongue = null, hat = null, look = 0, tilt = 0 } = {}, glow) {
  g.save(); g.translate(x, y); g.rotate(tilt); g.lineCap = 'round'; g.lineJoin = 'round';
  g.fillStyle = '#4f7f35'; for (const m of [-1, 1]) { g.beginPath(); g.ellipse(m * s * .95, s * .62, s * .42, s * .3, m * .5, 0, TAU); g.fill(); }
  const q = g.createRadialGradient(-s * .3, -s * .3, s * .1, 0, s * .1, s * 1.3); q.addColorStop(0, '#a6d25c'); q.addColorStop(.6, '#78ad42'); q.addColorStop(1, '#4e7f33'); g.fillStyle = q; g.beginPath(); g.ellipse(0, s * .14, s * 1.04, s * .82, 0, 0, TAU); g.fill();
  g.fillStyle = belly > .05 ? '#fbffc0' : '#dfe9b4'; g.beginPath(); g.ellipse(0, s * .52, s * .66, s * .42, 0, 0, TAU); g.fill();
  if (belly > .02) { g.globalCompositeOperation = 'lighter'; g.globalAlpha = belly; g.drawImage(glow, -s * 1.9, s * .5 - s * 1.9, s * 3.8, s * 3.8); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; }
  for (const m of [-1, 1]) {
    g.fillStyle = '#86bb4a'; g.beginPath(); g.arc(m * s * .52, -s * .52, s * .37, 0, TAU); g.fill(); g.fillStyle = '#fffdf2'; g.beginPath(); g.arc(m * s * .52, -s * .54, s * .27, 0, TAU); g.fill();
    g.fillStyle = '#14190f'; g.beginPath(); g.ellipse(m * s * .52 + look * s * .1, -s * .52, s * .17, s * .12 + s * .05 * (1 - lid), 0, 0, TAU); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(m * s * .52 + look * s * .1 + s * .06, -s * .58, s * .045, 0, TAU); g.fill();
    if (lid > .02) { g.fillStyle = '#6d9f3c'; g.save(); g.beginPath(); g.arc(m * s * .52, -s * .54, s * .29, 0, TAU); g.clip(); g.fillRect(m * s * .52 - s * .3, -s * .85, s * .6, s * .6 * lid); g.restore(); }
    g.fillStyle = 'rgba(238,120,110,.5)'; g.beginPath(); g.ellipse(m * s * .72, -s * .02, s * .16, s * .1, 0, 0, TAU); g.fill();
    g.strokeStyle = '#4f7f35'; g.lineWidth = s * .13; g.beginPath(); for (const d of [-.16, 0, .16]) { g.moveTo(m * s * .42, s * .78); g.lineTo(m * s * .42 + d * s * 1.1, s * .98); } g.stroke();
  }
  if (sac > .02) { g.fillStyle = 'rgba(236,244,196,.95)'; g.strokeStyle = 'rgba(110,140,70,.6)'; g.lineWidth = s * .04; g.beginPath(); g.ellipse(0, s * .3 + s * .22 * sac, s * (.3 + .42 * sac), s * (.16 + .42 * sac), 0, 0, TAU); g.fill(); g.stroke(); g.fillStyle = 'rgba(255,255,255,.7)'; g.beginPath(); g.ellipse(-s * .18, s * .22, s * .12 * sac, s * .07 * sac, -.5, 0, TAU); g.fill(); }
  if (tongue && tongue[2] > .02) { const [tx, ty, k] = tongue; g.fillStyle = '#5d1c22'; g.beginPath(); g.ellipse(0, s * .1, s * .4, s * .22, 0, 0, TAU); g.fill(); g.strokeStyle = '#ef7d86'; g.lineWidth = s * .16; g.beginPath(); g.moveTo(0, s * .1); g.quadraticCurveTo(tx * k * .3, ty * k * .9, tx * k, ty * k); g.stroke(); g.fillStyle = '#f59aa0'; g.beginPath(); g.arc(tx * k, ty * k, s * .15, 0, TAU); g.fill(); }
  else { g.strokeStyle = '#33501f'; g.lineWidth = s * .055; g.beginPath(); g.moveTo(-s * .56, s * .02); g.quadraticCurveTo(0, s * (.32 - sac * .16), s * .56, s * .02); g.stroke(); }
  if (hat) { g.save(); g.translate(s * .06, -s * .92); g.rotate(-.16); g.scale(1, .42); g.drawImage(hat, -s * 1.05, -s * 1.05, s * 2.1, s * 2.1); g.restore(); }
  g.restore();
}

/* ---------- 반딧불이가 모여 만드는 숫자와 모양 ---------- */
const memo = new Map();
export function glyph(str, n) {
  const key = str + n; if (memo.has(key)) return memo.get(key); const W = 90 * str.length, H = 120, c = sheet(W, H), g = c.getContext('2d', { willReadFrequently: true }); g.fillStyle = '#fff'; g.font = '900 122px "Do Hyeon", "Noto Sans KR", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(str, W / 2, H / 2 + 6);
  const d = g.getImageData(0, 0, W, H).data, all = []; for (let y = 1; y < H; y += 2) for (let x = 1; x < W; x += 2) if (d[(y * W + x) * 4 + 3] > 140) all.push([(x - W / 2) / H, (y - H / 2) / H]);
  // 고르게 흩어진 점: 이미 고른 점에서 가장 먼 후보를 고른다
  const out = [all[0] || [0, 0]]; while (out.length < n && all.length) { let best = null, far = -1; for (let k = 0; k < 14; k++) { const p = all[(Math.random() * all.length) | 0]; let m = 9; for (const o of out) m = Math.min(m, (o[0] - p[0]) ** 2 + (o[1] - p[1]) ** 2); if (m > far) { far = m; best = p; } } out.push(best); } memo.set(key, out); return out;
}
export function heart(n) {
  const at = (t) => [16 * Math.sin(t) ** 3 / 32, -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) / 32], P = Array.from({ length: 721 }, (_, i) => at(i / 720 * TAU)), S = [0]; for (let i = 1; i < P.length; i++) S.push(S[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
  const m = Math.floor(n * .62); let j = 0; return Array.from({ length: n }, (_, i) => { const inner = i >= m, u = inner ? (i - m) / (n - m) : i / m, k = inner ? .78 : 1; if (!u) j = 0; while (j < 720 && S[j] < u * S[720]) j++; return [P[j][0] * k, P[j][1] * k]; });
}
