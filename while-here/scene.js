/* 승강장 그림. 행선지마다 바깥 풍경이 다르다. 크기나 행선지가 바뀔 때만 그린다. */
import { rng, clamp } from '../lib/kit.js';
const TAU = Math.PI * 2;
export const HUE = { body: ['#c2452d', '#a63822'], korea: ['#2f6f58', '#235746'], earth: ['#2c64a4', '#214f86'], space: ['#6a4a9c', '#533980'] };

export function paintBack(g, W, H, id, hor) {
  const r = rng(id.length * 77 + 5), grad = (y0, y1, ...s) => { const q = g.createLinearGradient(0, y0, 0, y1); s.forEach(([o, c]) => q.addColorStop(o, c)); return q; };
  if (id === 'body') {
    g.fillStyle = grad(0, hor, [0, '#5b1a1c'], [0.6, '#a23a30'], [1, '#df8161']); g.fillRect(0, 0, W, hor);
    g.lineCap = 'round'; for (let i = 0; i < 9; i++) { const y = r() * hor; g.strokeStyle = `rgba(255,170,140,${0.07 + r() * 0.08})`; g.lineWidth = 14 + r() * 50; g.beginPath(); g.moveTo(-40, y); g.bezierCurveTo(W * 0.3, y - 140 + r() * 280, W * 0.6, y - 140 + r() * 280, W + 40, y - 60 + r() * 120); g.stroke(); }
    const cells = Array.from({ length: Math.round(W * hor / 6500) }, () => [r(), r() ** 0.8, r(), r()]).sort((a, b) => a[2] - b[2]);
    for (const [x, y, z, a] of cells) { const R = 8 + z * z * 34, X = x * W, Y = y * hor, sq = 0.42 + a * 0.5; g.save(); g.translate(X, Y); g.rotate(a * 3); g.scale(1, sq); g.globalAlpha = 0.35 + z * 0.6; const q = g.createRadialGradient(-R * 0.25, -R * 0.3, R * 0.05, 0, 0, R); q.addColorStop(0, '#b8372f'); q.addColorStop(0.42, '#b23029'); q.addColorStop(0.72, '#e8695a'); q.addColorStop(1, '#8d211f'); g.fillStyle = q; g.beginPath(); g.arc(0, 0, R, 0, TAU); g.fill(); g.restore(); }
  } else if (id === 'korea') {
    g.fillStyle = grad(0, hor, [0, '#35567a'], [0.45, '#8fa3ac'], [0.78, '#f0c594'], [1, '#f7dcae']); g.fillRect(0, 0, W, hor);
    const sx = W * 0.8, sy = hor * 0.8, s = g.createRadialGradient(sx, sy, 0, sx, sy, 190); s.addColorStop(0, 'rgba(255,240,200,.95)'); s.addColorStop(0.14, 'rgba(255,226,165,.8)'); s.addColorStop(1, 'rgba(255,214,150,0)'); g.fillStyle = s; g.fillRect(0, 0, W, hor);
    const ridge = (base, amp, f, seed, col, mist) => { g.beginPath(); g.moveTo(0, hor); for (let x = 0; x <= W; x += 4) { const u = x / 300 + seed; g.lineTo(x, base - amp * (0.5 + 0.32 * Math.sin(u * f) + 0.2 * Math.sin(u * f * 2.3 + 1) + 0.08 * Math.sin(u * f * 6.1) + 0.03 * Math.sin(u * f * 17))); } g.lineTo(W, hor); g.fillStyle = grad(base - amp, hor, [0, col], [1, mist]); g.fill(); };
    ridge(hor * 0.94, 190, 1.1, 2, '#8d9fa8', '#dcc7a8'); ridge(hor * 0.97, 140, 1.6, 9, '#5f7f82', '#b9b496'); ridge(hor, 88, 2.1, 4, '#3b5f57', '#6d8068');
    for (let x = 6; x < W; x += 34 + r() * 60) { const n = 1 + (r() * 2 | 0); for (let k = 0; k < n; k++) { const w = 17 + r() * 13, h = 26 + r() * 40, X = x + k * (w + 3); g.fillStyle = '#35484b'; g.fillRect(X, hor - h, w, h); g.fillStyle = 'rgba(255,214,130,.85)'; for (let yy = hor - h + 5; yy < hor - 6; yy += 7) for (let xx = X + 3; xx < X + w - 3; xx += 6) if (r() < 0.4) g.fillRect(xx, yy, 3, 3); } }
    for (let i = 0; i < 3; i++) { const x = W * (0.12 + i * 0.36), w = 84, y = hor - 22; g.fillStyle = '#23302f'; g.beginPath(); g.moveTo(x - w / 2 - 12, y - 1); g.quadraticCurveTo(x - w / 2 + 14, y - 6, x - w / 2 + 20, y - 22); g.lineTo(x + w / 2 - 20, y - 22); g.quadraticCurveTo(x + w / 2 - 14, y - 6, x + w / 2 + 12, y - 1); g.quadraticCurveTo(x, y + 6, x - w / 2 - 12, y - 1); g.fill(); g.fillStyle = '#e7d8b4'; g.fillRect(x - w / 2 + 6, y + 2, w - 12, 20); g.fillStyle = '#5b3a26'; for (let k = 0; k < 5; k++) g.fillRect(x - w / 2 + 6 + k * (w - 15) / 4, y + 2, 3, 20); }
  } else if (id === 'earth') {
    g.fillStyle = '#04070f'; g.fillRect(0, 0, W, hor); for (let i = 0; i < W * hor / 2600; i++) { g.fillStyle = `rgba(255,255,255,${r() * 0.7})`; g.fillRect(r() * W, r() * hor, 1 + r(), 1 + r()); }
    const R = Math.max(W * 1.25, 900), cx = W * 0.56, cy = hor - Math.min(hor * 0.46, 260) + R; let q = g.createRadialGradient(cx, cy, R * 0.985, cx, cy, R * 1.05); q.addColorStop(0, 'rgba(120,200,255,.95)'); q.addColorStop(0.25, 'rgba(70,150,240,.45)'); q.addColorStop(1, 'rgba(40,100,220,0)'); g.fillStyle = q; g.fillRect(0, 0, W, hor);
    g.save(); g.beginPath(); g.arc(cx, cy, R, 0, TAU); g.clip(); q = g.createLinearGradient(0, cy - R, 0, hor); q.addColorStop(0, '#7db8e4'); q.addColorStop(0.2, '#3f86c4'); q.addColorStop(1, '#1c5a94'); g.fillStyle = q; g.fillRect(0, 0, W, hor);
    for (let i = 0; i < 16; i++) { const x = r() * W, y = cy - R + 30 + r() * 230, w = 40 + r() * 150; g.fillStyle = r() > 0.4 ? 'rgba(74,122,74,.85)' : 'rgba(168,144,88,.8)'; g.beginPath(); for (let a = 0; a <= 14; a++) { const t = a / 14 * TAU, d = 0.6 + r() * 0.5; g.lineTo(x + Math.cos(t) * w * d, y + Math.sin(t) * w * 0.24 * d); } g.fill(); }
    for (let i = 0; i < 260; i++) { const x = r() * W, y = cy - R + 8 + r() ** 1.2 * 270, w = 20 + r() * 80; g.fillStyle = `rgba(255,255,255,${0.05 + r() * 0.12})`; g.beginPath(); g.ellipse(x, y, w, 3 + r() * 7, -0.08 + r() * 0.16, 0, TAU); g.fill(); } g.restore();
  } else {
    g.fillStyle = grad(0, hor, [0, '#0a0818'], [0.7, '#1b1436'], [1, '#33224d']); g.fillRect(0, 0, W, hor);
    g.save(); g.translate(W / 2, hor * 0.62); g.rotate(-0.24); for (let i = 0; i < 900; i++) { const x = (r() - 0.5) * W * 1.5, y = (r() + r() + r() - 1.5) * hor * 0.26, R = 10 + r() * 46, q = g.createRadialGradient(x, y, 0, x, y, R), c = r() > 0.35 ? '190,170,235' : '245,190,170'; q.addColorStop(0, `rgba(${c},.055)`); q.addColorStop(1, `rgba(${c},0)`); g.fillStyle = q; g.fillRect(x - R, y - R, R * 2, R * 2); } g.restore();
    for (let i = 0; i < W * hor / 1100; i++) { const z = r() ** 5; g.fillStyle = `rgba(${r() > 0.8 ? '255,214,170' : '235,240,255'},${0.25 + r() * 0.7})`; g.beginPath(); g.arc(r() * W, r() * hor, 0.5 + z * 1.6, 0, TAU); g.fill(); }
    const px = W * 0.11 + 20, py = hor * 0.86, R = Math.min(62, hor * 0.12); g.save(); g.translate(px, py); g.rotate(-0.35); const ring = (a, b) => { g.lineWidth = R * 0.24; g.strokeStyle = 'rgba(226,196,150,.75)'; g.beginPath(); g.ellipse(0, 0, R * 1.75, R * 0.42, 0, a, b); g.stroke(); }; ring(Math.PI, TAU); const q = g.createLinearGradient(-R, 0, R, 0); q.addColorStop(0, '#f5dcae'); q.addColorStop(0.55, '#c79a68'); q.addColorStop(1, '#3a2730'); g.fillStyle = q; g.beginPath(); g.arc(0, 0, R, 0, TAU); g.fill(); ring(0, Math.PI); g.restore();
  }
  /* 선로 */
  const y = hor; g.fillStyle = grad(y, H, [0, '#2a2622'], [1, '#12100e']); g.fillRect(0, y, W, H - y); for (let i = 0; i < W / 2.4; i++) { g.fillStyle = `rgba(${150 + r() * 60},${135 + r() * 50},115,${r() * 0.3})`; g.fillRect(r() * W, y + r() * 26, 2 + r() * 3, 2); }
  g.fillStyle = '#4a3a2c'; for (let x = 0; x < W; x += 26) g.fillRect(x, y + 9, 13, 5); g.fillStyle = '#b9b4a8'; g.fillRect(0, y + 6, W, 2.2); g.fillStyle = '#d8d3c6'; g.fillRect(0, y + 15, W, 2.6);
}

/** 앞쪽: 지붕, 기둥, 승강장, 기다리는 사람들. lamps는 한국에서 태어난 아기 수만큼 켜지는 등 */
export function paintFront(g, W, H, hor, id, lamps, roofH, bulb) {
  g.clearRect(0, 0, W, H); const big = W > 700, p0 = hor + 18, r = rng(21);
  /* 지붕 */
  let q = g.createLinearGradient(0, 0, 0, roofH); q.addColorStop(0, '#1b2321'); q.addColorStop(1, '#2f3a36'); g.fillStyle = q; g.fillRect(0, 0, W, roofH); g.fillStyle = '#495650'; g.fillRect(0, roofH - 5, W, 2); g.fillStyle = '#11100e'; g.fillRect(0, roofH - 3, W, 3);
  /* 기둥 */
  for (const x of big ? [W * 0.022, W * 0.978] : []) { const w = 22; q = g.createLinearGradient(x - w / 2, 0, x + w / 2, 0); q.addColorStop(0, '#1c2624'); q.addColorStop(0.35, '#5a6d66'); q.addColorStop(0.5, '#6f847b'); q.addColorStop(1, '#17201e'); g.fillStyle = q; g.fillRect(x - w / 2, roofH, w, p0 + 40 - roofH); g.fillRect(x - w, roofH, w * 2, 9); g.fillRect(x - w * 0.85, p0 + 26, w * 1.7, 14); g.fillStyle = '#8f7a42'; g.fillRect(x - w / 2 - 2, roofH + 20, w + 4, 4); }
  /* 승강장 바닥 */
  q = g.createLinearGradient(0, p0, 0, H); q.addColorStop(0, '#8d867a'); q.addColorStop(0.12, '#6f6a61'); q.addColorStop(1, '#2b2926'); g.fillStyle = q; g.fillRect(0, p0, W, H - p0); g.fillStyle = '#cfc7b6'; g.fillRect(0, p0, W, 4); g.fillStyle = '#2c2925'; g.fillRect(0, p0 + 4, W, 2);
  g.fillStyle = '#d6a431'; g.fillRect(0, p0 + 11, W, 10); g.fillStyle = 'rgba(120,80,10,.5)'; for (let x = 3; x < W; x += 7) { g.fillRect(x, p0 + 13, 3, 2); g.fillRect(x, p0 + 17, 3, 2); }
  g.strokeStyle = 'rgba(0,0,0,.22)'; g.lineWidth = 1; for (let x = -W; x < W * 2; x += 74) { g.beginPath(); g.moveTo(W / 2 + (x - W / 2) * 0.8, p0 + 22); g.lineTo(W / 2 + (x - W / 2) * 1.5, H); g.stroke(); } for (let y = p0 + 40; y < H; y += 26 + (y - p0) * 0.12) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
  /* 태어난 아기 등 */
  const n = big ? 24 : 12, lx = [bulb.x + 26, bulb.x + bulb.w - 26], ly = bulb.y; for (let i = 0; i < n; i++) { const x = lx[0] + (lx[1] - lx[0]) * i / (n - 1), on = i < lamps % (n + 1) || lamps >= n; g.strokeStyle = '#0e1110'; g.beginPath(); g.moveTo(x, ly - 2); g.lineTo(x, ly + 3); g.stroke(); if (on) { q = g.createRadialGradient(x, ly + 6, 0, x, ly + 6, 22); q.addColorStop(0, 'rgba(255,205,110,.75)'); q.addColorStop(1, 'rgba(255,190,90,0)'); g.fillStyle = q; g.fillRect(x - 22, ly - 14, 44, 44); } g.fillStyle = on ? '#ffe3a0' : '#4c514a'; g.beginPath(); g.arc(x, ly + 6, 3.6, 0, TAU); g.fill(); }
  if (!big || H < 500) return;
  /* 사람들: 실루엣 */
  const man = (x, y, s, o = {}) => { g.save(); g.translate(x, y); g.scale(s * (o.flip ? -1 : 1), s); g.fillStyle = 'rgba(0,0,0,.25)'; g.beginPath(); g.ellipse(2, 0, 17, 4, 0, 0, TAU); g.fill(); g.fillStyle = o.c || '#171a1b';
    if (o.kid) { g.beginPath(); g.arc(0, -45, 7.5, 0, TAU); g.fill(); g.beginPath(); g.roundRect(-8, -38, 16, 23, 6); g.fill(); g.fillRect(-6, -18, 5, 18); g.fillRect(2, -18, 5, 18); g.fillStyle = o.h || '#c2452d'; g.beginPath(); g.arc(0, -47, 8, Math.PI, 0); g.fill(); g.fillRect(-1, -58, 2, 4); }
    else { g.beginPath(); g.ellipse(0, -89, 7.5, 9, 0, 0, TAU); g.fill(); if (o.hair) { g.beginPath(); g.ellipse(-2, -86, 9, 13, 0.1, 0, TAU); g.fill(); } g.beginPath(); g.moveTo(-6, -80); g.quadraticCurveTo(-15, -77, -15, -64); g.lineTo(-13, o.coat ? -22 : -38); g.lineTo(13, o.coat ? -22 : -38); g.lineTo(15, -64); g.quadraticCurveTo(15, -77, 6, -80); g.fill(); g.fillRect(-10, -40, 8.5, 40); g.fillRect(2, -40, 8.5, 40); g.fillRect(-12, -3, 11, 4); g.fillRect(2, -3, 12, 4); if (o.up) { g.lineWidth = 6; g.lineCap = 'round'; g.strokeStyle = o.c || '#171a1b'; g.beginPath(); g.moveTo(12, -72); g.lineTo(23, -66); g.lineTo(20, -82); g.stroke(); g.fillStyle = '#cfe0e6'; g.fillRect(17, -92, 6, 10); } if (o.bag) { g.fillStyle = o.bag; g.beginPath(); g.roundRect(18, -32, 20, 30, 3); g.fill(); g.strokeStyle = '#8b8b84'; g.lineWidth = 1.6; g.strokeRect(23, -46, 10, 14); g.fillStyle = '#111'; g.fillRect(20, -3, 4, 3); g.fillRect(32, -3, 4, 3); } if (o.scarf) { g.fillStyle = o.scarf; g.beginPath(); g.roundRect(-8, -82, 16, 6, 3); g.fill(); g.fillRect(3, -80, 5, 18); } }
    g.restore(); };
  const y = p0 + 62; man(W * 0.605, y, 0.98, { bag: '#8a3b2a', coat: 1, scarf: '#d6a431' }); man(W * 0.655, y + 4, 0.96, { hair: 1, coat: 1, c: '#20262b' }); man(W * 0.679, y + 6, 1, { kid: 1 }); man(W * 0.905, y + 2, 1, { up: 1, flip: 1, c: '#1c2220' }); man(W * 0.94, y - 2, 0.94, { hair: 1, c: '#23201f', scarf: '#8fb0a4' });
}

export function paintTrain(g, W, H, id) {
  g.clearRect(0, 0, W, H); const [c1, c2] = HUE[id], n = 3, cw = W / n;
  for (let k = 0; k < n; k++) {
    const x = k * cw + 3, w = cw - 6, y = 8, h = H - 22; let q = g.createLinearGradient(0, y, 0, y + h); q.addColorStop(0, '#d9d6cb'); q.addColorStop(0.1, '#f4f1e6'); q.addColorStop(0.62, '#dedacd'); q.addColorStop(1, '#8e8a80'); g.fillStyle = '#0c0d0d'; g.fillRect(x + 20, y + h - 2, w - 40, 14); g.fillStyle = q; g.beginPath(); g.roundRect(x, y, w, h, k === 0 ? [46, 10, 5, 12] : k === n - 1 ? [10, 46, 12, 5] : 8); g.fill();
    g.fillStyle = c1; g.fillRect(x, y + h * 0.66, w, h * 0.13); g.fillStyle = c2; g.fillRect(x, y + h * 0.81, w, h * 0.04); g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(x, y + 9, w, 1.5);
    const m = 9, ww = (w - 60) / m; for (let i = 0; i < m; i++) { const X = x + 30 + i * ww, door = i === 2 || i === 6; if (door) { g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 1.5; g.strokeRect(X + 5, y + 14, ww - 12, h - 24); g.beginPath(); g.moveTo(X + ww / 2 - 1, y + 14); g.lineTo(X + ww / 2 - 1, y + h - 10); g.stroke(); } q = g.createLinearGradient(0, y + 18, 0, y + h * 0.58); q.addColorStop(0, '#fff0c0'); q.addColorStop(1, '#f2b85a'); g.fillStyle = q; g.beginPath(); g.roundRect(X + (door ? 10 : 5), y + 20, ww - (door ? 22 : 12), h * 0.38, 5); g.fill(); if (!door && (i * 7 + k * 3) % 3) { g.fillStyle = 'rgba(60,40,26,.8)'; const px = X + ww * 0.42 + (i % 2) * 14; g.beginPath(); g.arc(px, y + 20 + h * 0.2, 7, 0, TAU); g.fill(); g.beginPath(); g.roundRect(px - 11, y + 20 + h * 0.27, 22, h * 0.11, [8, 8, 0, 0]); g.fill(); } }
    g.fillStyle = '#191a1a'; for (const wx of [0.12, 0.2, 0.8, 0.88]) { g.beginPath(); g.arc(x + w * wx, H - 9, 9, 0, TAU); g.fill(); } g.fillStyle = '#7d7a72'; for (const wx of [0.12, 0.2, 0.8, 0.88]) { g.beginPath(); g.arc(x + w * wx, H - 9, 3.6, 0, TAU); g.fill(); }
  }
  g.fillStyle = '#fff6cf'; g.beginPath(); g.ellipse(10, H * 0.62, 5, 8, 0, 0, TAU); g.fill();
}
