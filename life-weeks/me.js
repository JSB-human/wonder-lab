/* 노트 위를 뛰어다니는 낙서 아이. 누른 칸의 나이만큼 자라고, 머리가 세고, 나중에는 지팡이를 짚는다. */
import { clamp, lerp } from '../lib/kit.js';
const TAU = Math.PI * 2, LINE = '#2f3338', PAPER = '#fffdf4', SKIN = '#f6d3b0';
const BODY = [[0, 0.46, 0.5], [1, 0.5, 0.48], [3, 0.6, 0.43], [7, 0.72, 0.37], [13, 0.87, 0.31], [19, 1, 0.28], [62, 1, 0.28], [80, 0.93, 0.29], [120, 0.86, 0.31]], SHIRT = ['#f0b23c', '#e5823a', '#5a9f4a', '#3b7fc0', '#d2503a', '#8560ab', '#2f8f8a', '#b8664f', '#5f7fa5', '#a5803a', '#7a7f86'];
export function bodyAt(age) { let i = 0; while (i < BODY.length - 2 && BODY[i + 1][0] <= age) i++; const [a, h, r] = BODY[i], [b, H, R] = BODY[i + 1], u = clamp((age - a) / (b - a)); return { h: lerp(h, H, u), r: lerp(r, R, u) }; }
const mix = (a, b, u) => { const p = (s) => [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16)), A = p(a), B = p(b); return `rgb(${A.map((v, i) => Math.round(lerp(v, B[i], u))).join(',')})`; };

/** 발끝이 (x, y), 어른 키가 S. o: { t 걸음, run 뛰는 정도, up 만세, dir 보는 쪽, sq 눌림, rot 돌기, blink, a 투명도 } */
export function me(g, x, y, S, age, { t = 0, run = 0, up = 0, dir = 1, sq = 0, rot = 0, blink = false, a = 1 } = {}) {
  const { h: k, r: ratio } = bodyAt(age), h = S * k, hr = h * ratio * 0.5, lw = Math.max(1.4, S * 0.034), old = clamp((age - 48) / 26), hair = mix('#3a2a20', '#d9d6cf', old), shirt = SHIRT[clamp(age / 10 | 0, 0, 10)], pants = age >= 13 && age < 19 ? '#3d4f6d' : ['#6f8fb0', '#4a6a94', '#3f4a5c', '#5a5348'][clamp(age / 22 | 0, 0, 3)], sw = Math.sin(t * 15) * run;
  g.save(); g.globalAlpha = a; g.translate(x, y); if (rot) { g.translate(0, -h / 2); g.rotate(rot); g.translate(0, h / 2); } g.scale(dir * (1 + sq * 0.35), 1 - sq * 0.35); g.lineCap = g.lineJoin = 'round';
  for (const halo of [1, 0]) {
    const D = (path, fill, w = lw) => { g.beginPath(); path(); if (halo) { g.strokeStyle = PAPER; g.lineWidth = w + S * 0.11; g.stroke(); } else { if (fill) { g.fillStyle = fill; g.fill(); } g.strokeStyle = LINE; g.lineWidth = w; g.stroke(); } }, L = (c, w, ...p) => { g.beginPath(); g.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); if (halo) { g.strokeStyle = PAPER; g.lineWidth = w + S * 0.12; g.stroke(); return; } g.strokeStyle = LINE; g.lineWidth = w + lw * 1.3; g.stroke(); g.strokeStyle = c; g.lineWidth = w; g.stroke(); };
    let hx = 0, hy = -h + hr;
    if (age < 1) { // 기어다니는 아기
      const b = Math.abs(sw) * h * 0.05; L(SKIN, h * 0.13, h * 0.2, -h * 0.3, h * (0.26 + sw * 0.12), -h * 0.05); L('#fff', h * 0.15, -h * 0.26, -h * 0.26, -h * (0.34 - sw * 0.12), -h * 0.07); D(() => g.ellipse(-h * 0.06, -h * 0.36 - b, h * 0.36, h * 0.23, -0.12, 0, TAU), shirt); D(() => g.ellipse(-h * 0.32, -h * 0.3 - b, h * 0.18, h * 0.19, 0, 0, TAU), '#fff'); L(SKIN, h * 0.13, h * 0.1, -h * 0.26, h * (0.14 - sw * 0.12), -h * 0.05); hx = h * 0.34; hy = -h * 0.62 - b;
    } else {
      const bend = clamp((age - 66) / 40) * h * 0.14, neck = -h + hr * 2 - h * 0.02, hip = neck * (age < 7 ? 0.42 : 0.5), lg = h * (age < 7 ? 0.13 : 0.1), tw = h * (age < 7 ? 0.17 : 0.125), arm = h * 0.075; hx = bend;
      for (const s of [-1, 1]) { const q = sw * s, f = Math.max(0, q); L(pants, lg, s * tw * 0.42, hip, s * tw * 0.45 + q * h * 0.1, hip * 0.5 - f * h * 0.03, s * tw * 0.5 + q * h * 0.19, -f * h * 0.11 - lg * 0.3); }
      if (age >= 7 && age < 19) D(() => g.roundRect(-tw * 1.95, neck + h * 0.03, tw * 1.2, (hip - neck) * 0.8, tw * 0.4), age < 13 ? '#e8c23a' : '#33405a'); // 책가방
      const ah = (hip - neck) * 0.95, A = (s) => { const q = sw * -s, wave = up ? Math.sin(t * 13 + s) * 0.12 : 0; L(shirt, arm, s * tw * 0.75 + bend * 0.8, neck + h * 0.055, lerp(s * tw * 1.15 + q * h * 0.1 + bend, s * tw * 1.9 + wave * h, up), lerp(neck + ah * 0.6, neck - ah * 0.15, up), lerp(s * tw * 1.25 + q * h * 0.17 + bend, s * tw * 2.1 + wave * h * 1.8, up), lerp(neck + ah, neck - ah * 0.8, up)); }; A(-1);
      if (age >= 74) L('#a5693a', lw * 1.2, tw * 1.35 + bend, neck + ah * 0.95, tw * 1.9 + bend, -h * 0.01);
      D(() => { g.moveTo(-tw * 0.72 + bend * 0.8, neck); g.lineTo(tw * 0.72 + bend * 0.8, neck); g.quadraticCurveTo(tw * 1.1 + bend * 0.5, (neck + hip) / 2, tw * 0.95, hip + h * 0.03); g.lineTo(-tw * 0.95, hip + h * 0.03); g.quadraticCurveTo(-tw * 0.95 + bend * 0.5, (neck + hip) / 2, -tw * 0.72 + bend * 0.8, neck); g.closePath(); }, shirt); A(1);
    }
    D(() => g.arc(hx, hy, hr, 0, TAU), SKIN);
    if (age < 2) { D(() => { g.moveTo(hx - hr * 0.1, hy - hr * 0.95); g.bezierCurveTo(hx - hr * 0.3, hy - hr * 1.7, hx + hr * 0.6, hy - hr * 1.7, hx + hr * 0.25, hy - hr * 1.2); }, null, lw * 1.2); } else D(() => { g.arc(hx, hy, hr * 1.03, Math.PI * 0.93, Math.PI * 1.98); g.quadraticCurveTo(hx + hr * 0.55, hy - hr * 0.62, hx + hr * 0.1, hy - hr * 0.38); g.quadraticCurveTo(hx - hr * 0.5, hy - hr * 0.35, hx - hr * 0.75, hy + hr * 0.22); g.closePath(); }, hair);
    if (halo) continue;
    const e = Math.max(0.9, hr * 0.13); g.fillStyle = LINE; for (const s of [-0.12, 0.56]) { g.beginPath(); if (blink) g.rect(hx + hr * s - e, hy + hr * 0.12, e * 2, e * 0.5); else g.arc(hx + hr * s, hy + hr * 0.14, e, 0, TAU); g.fill(); }
    g.fillStyle = 'rgba(232,110,90,.5)'; for (const s of [-0.36, 0.8]) { g.beginPath(); g.arc(hx + hr * s, hy + hr * 0.42, hr * 0.17, 0, TAU); g.fill(); }
    g.strokeStyle = LINE; g.lineWidth = Math.max(1, hr * 0.12); g.beginPath(); if (up > 0.4 || run > 0.7) { g.fillStyle = '#a8371f'; g.arc(hx + hr * 0.22, hy + hr * 0.38, hr * 0.24, 0, Math.PI); g.closePath(); g.fill(); g.stroke(); } else { g.arc(hx + hr * 0.22, hy + hr * 0.3, hr * 0.26, 0.25, Math.PI - 0.25); g.stroke(); }
    if (old > 0.6) { g.lineWidth = Math.max(0.9, hr * 0.08); for (const s of [-0.12, 0.56]) { g.beginPath(); g.arc(hx + hr * s, hy + hr * 0.14, hr * 0.28, 0, TAU); g.stroke(); } }
  }
  g.restore(); return h;
}

/* 흩날리는 것: 계절마다 다르다 */
const bits = [], R = (a, b) => a + Math.random() * (b - a), KIND = { spring: [['#f3a8b8', '#f8cbd4', '#e88aa0'], 30], summer: [['#4b9fd0', '#8fcdea', '#f0b93a'], 420], fall: [['#d2702a', '#c2452d', '#e0a53a'], 60], winter: [['#9fc4dc', '#c7dfec', '#7fb0d0'], 34], crumb: [null, 700], paper: [['#d2503a', '#e5a02c', '#5a9f4a', '#3b7fc0', '#8560ab'], 260], rub: [['#dd8b84', '#c9b9b0', '#8a8f94'], 640] };
export const seasonOf = (m) => (m < 2 || m === 11 ? 'winter' : m < 5 ? 'spring' : m < 8 ? 'summer' : 'fall');
export function spray(kind, x, y, n, col, v = 1) { const [cols] = KIND[kind]; for (let i = 0; i < n && bits.length < 260; i++) { const a = R(-Math.PI, 0), s = R(40, 190) * v * (kind === 'crumb' ? 0.6 : 1); bits.push({ kind, x: x + R(-4, 4), y: y + R(-4, 4), vx: Math.cos(a) * s, vy: Math.sin(a) * s - 30, a: R(0, 6), va: R(-7, 7), r: kind === 'crumb' || kind === 'rub' ? R(1, 2.4) : R(3, 6), c: col || cols[Math.random() * cols.length | 0], t: 0, L: kind === 'crumb' || kind === 'rub' ? R(0.35, 0.6) : R(0.8, 1.7) }); } }
export const bitCount = () => bits.length;
export function drawBits(g, dt) {
  for (let i = bits.length - 1; i >= 0; i--) {
    const p = bits[i]; p.t += dt; const u = p.t / p.L; if (u >= 1) { bits.splice(i, 1); continue; } const f = Math.exp(-(p.kind === 'crumb' ? 1 : 2.4) * dt); p.vx = p.vx * f + (p.kind === 'fall' || p.kind === 'spring' ? Math.sin(p.t * 5 + p.a) * 90 * dt : 0); p.vy = p.vy * f + KIND[p.kind][1] * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.a += p.va * dt;
    g.save(); g.globalAlpha = Math.min(1, (1 - u) * 2); g.translate(p.x, p.y); g.rotate(p.a); g.fillStyle = p.c; g.strokeStyle = 'rgba(47,51,56,.55)'; g.lineWidth = 0.8; const r = p.r; g.beginPath();
    if (p.kind === 'spring') { g.moveTo(-r, 0); g.quadraticCurveTo(0, -r * 1.2, r, -r * 0.2); g.lineTo(r * 0.7, 0); g.lineTo(r, r * 0.2); g.quadraticCurveTo(0, r * 1.2, -r, 0); g.fill(); g.stroke(); } else if (p.kind === 'summer') { g.rotate(-p.a); g.arc(0, 0, r * 0.8, 0, TAU); g.fill(); g.stroke(); g.fillStyle = 'rgba(255,255,255,.7)'; g.beginPath(); g.arc(-r * 0.25, -r * 0.3, r * 0.22, 0, TAU); g.fill(); } else if (p.kind === 'fall') { for (let k = 0; k < 10; k++) { const q = k / 10 * TAU, m = k % 2 ? r * 0.55 : r * 1.3; g.lineTo(Math.cos(q) * m, Math.sin(q) * m); } g.closePath(); g.fill(); g.stroke(); } else if (p.kind === 'winter') { g.strokeStyle = p.c; g.lineWidth = 1.6; g.lineCap = 'round'; for (let k = 0; k < 3; k++) { const q = k * Math.PI / 3; g.moveTo(-Math.cos(q) * r, -Math.sin(q) * r); g.lineTo(Math.cos(q) * r, Math.sin(q) * r); } g.stroke(); } else if (p.kind === 'paper') { g.scale(1, Math.cos(p.a * 2)); g.rect(-r, -r * 0.6, r * 2, r * 1.2); g.fill(); g.stroke(); } else { g.ellipse(0, 0, r * 1.5, r * 0.7, 0, 0, TAU); g.fill(); }
    g.restore();
  }
}
/** 생일이 든 주에 솟는 케이크. u는 0에서 1까지 */
export function cake(g, x, y, s, u, time, n) {
  const z = Math.min(1, u * 5) * (1 + 0.25 * Math.exp(-u * 14) * Math.sin(u * 60)); g.save(); g.globalAlpha = clamp((1 - u) * 5); g.translate(x, y); g.scale(z, z); g.lineJoin = 'round'; g.strokeStyle = LINE; g.lineWidth = 1.6;
  const B = (a, b, w, h, c) => { g.fillStyle = c; g.beginPath(); g.roundRect(a, b, w, h, 3); g.fill(); g.stroke(); }; g.fillStyle = 'rgba(252,248,236,.92)'; g.beginPath(); g.ellipse(0, -s * 0.42, s * 0.95, s * 0.85, 0, 0, TAU); g.fill(); B(-s * 0.72, -s * 0.12, s * 1.44, s * 0.12, '#e6ddc4'); B(-s * 0.58, -s * 0.56, s * 1.16, s * 0.44, '#f0c7a0'); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(-s * 0.58, -s * 0.58); g.lineTo(s * 0.58, -s * 0.58); for (let i = 4; i >= 0; i--) g.quadraticCurveTo(s * (-0.58 + (i + 0.5) * 0.232), -s * 0.18, s * (-0.58 + i * 0.232), -s * 0.42); g.closePath(); g.fill(); g.stroke();
  const m = clamp(n, 1, 5); for (let i = 0; i < m; i++) { const X = (i - (m - 1) / 2) * s * 0.2; B(X - s * 0.035, -s * 0.84, s * 0.07, s * 0.26, ['#d2503a', '#3b7fc0', '#5a9f4a', '#e5a02c', '#8560ab'][i]); if (u < 0.72) { g.fillStyle = '#ffb52e'; g.beginPath(); g.ellipse(X + Math.sin(time * 14 + i) * 0.8, -s * 0.93, s * 0.045, s * 0.085, 0, 0, TAU); g.fill(); } } g.restore();
}
