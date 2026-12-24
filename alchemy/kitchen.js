/* 한옥 부엌: 벽, 부뚜막, 무쇠솥(고정된 그림)과 불, 물, 김, 솥뚜껑(움직이는 그림) */
import { rng, clamp, lerp } from '../lib/kit.js';
const TAU = Math.PI * 2;
const mk = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
const el = (g, x, y, rx, ry, a0 = 0, a1 = TAU) => { g.beginPath(); g.ellipse(x, y, rx, ry, 0, a0, a1); };
const lin = (g, x0, y0, x1, y1, st) => { const q = g.createLinearGradient(x0, y0, x1, y1); st.forEach(([o, c]) => q.addColorStop(o, c)); return q; };
const rad = (g, x, y, r, st) => { const q = g.createRadialGradient(x, y, 0, x, y, r); st.forEach(([o, c]) => q.addColorStop(o, c)); return q; };
const iron = (g, x0, x1, dark = 1) => lin(g, x0, 0, x1, 0, [[0, '#0d0c0c'], [0.16, dark ? '#3e3c3a' : '#5c5956'], [0.32, dark ? '#2a2827' : '#403d3b'], [0.62, '#171616'], [0.88, dark ? '#2e2825' : '#453b35'], [1, '#0c0b0b']]);

export function layout(w, h) {
  const wide = w > 760, low = h <= 500, pw = low && w >= 600 ? w * 0.47 : wide ? (w <= 1180 ? Math.min(w * 0.4, 400) : 424) : 0, sw = wide || pw ? w - pw - 6 : w, sh = wide || pw ? h : Math.round(clamp(h * 0.6, 300, 540));
  const tall = !wide && !low, rx = tall ? Math.min(sw * 0.29, sh * 0.3, 190) : Math.min(sw * 0.255, sh * (wide && !low ? 0.262 : 0.3), 230), u = rx / 190, cx = sw * 0.5, cy = wide && !low ? sh * 0.5 : low ? sh * 0.56 : sh * 0.6, ry = rx * 0.27;
  // 눌러 볼 수 있는 것들의 자리: 창, 시렁 위 그릇, 매달린 고추와 마늘
  const W = wide || !!pw, beam = W ? (low ? 34 : 62) : 38 * Math.min(1, w / 390), ww = rx * (W ? 0.86 : 0.68), wh = Math.min(rx * 0.98, cy - ry - beam - 78 * u), win = wh > 40 ? { x: W ? cx - rx * 1.95 : cx - rx * 1.6, y: W ? cy - ry * 1.15 - wh : beam + 44 * u, w: ww, h: wh } : null;
  const x0 = cx + rx * 1.02, x1 = W ? sw + 40 : w + 10, sy = W ? cy - ry - rx * 0.42 : beam + 112 * u, shelf = W && low ? null : { x0, x1, y: sy };
  const cups = !shelf ? [] : [[50, 1, '#f6f1e2', '#b5ac97'], [122, 0.86, '#a9c2b2', '#667f72'], ...(W ? [[190, 1.05, '#6b4128', '#331a0d'], [262, 0.95, '#f6f1e2', '#b5ac97', 1]] : [])].map(([x, s, c0, c1, dish]) => ({ x: x0 + x * u, y: sy, s, c0, c1, dish }));
  const strs = !shelf ? [] : (W ? [96, 212] : [86]).map((x, k) => ({ x: x0 + x * u, y: sy + 13 * u, k }));
  return { beam, win, shelf, cups, strs, tall, w, h, sw, sh, wide: W, low, rx, ry, u, cx, cy, top: cy + 78 * u, edge: cy + 152 * u, wy: cy + 13 * u, wrx: rx * 0.87, wry: rx * 0.215, hole: tall ? { x: cx, y: (cy + 172 * u + sh + 4) / 2, w: 92 * u, h: (sh + 4 - cy - 172 * u) / 2 } : { x: cx, y: cy + 240 * u, w: 92 * u, h: 70 * u } };
}

export function paint(g, L) {
  const { w, h, u, cx, cy, rx, ry, top, edge, sw, sh, hole, beam } = L, r = rng(31);
  // 흙벽: 짚이 섞이고 위로 갈수록 그을렸다
  g.fillStyle = lin(g, 0, 0, 0, top, [[0, '#5d432c'], [0.4, '#a17d50'], [1, '#b8925e']]); g.fillRect(0, 0, w, h);
  for (let i = 0; i < 70; i++) { const x = r() * w, y = r() * top, q = 40 + r() * 130; g.fillStyle = rad(g, x, y, q, [[0, r() < 0.5 ? 'rgba(60,36,16,.12)' : 'rgba(240,205,145,.11)'], [1, 'rgba(0,0,0,0)']]); g.fillRect(x - q, y - q, q * 2, q * 2); }
  for (let i = 0; i < w * 0.75; i++) { const x = r() * w, y = beam + r() * (top - beam), a = r() * 3, l = 3 + r() * 9; g.strokeStyle = r() < 0.55 ? 'rgba(243,214,150,.3)' : 'rgba(58,34,14,.26)'; g.lineWidth = 0.6 + r() * 0.8; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l * 0.6); g.stroke(); }
  g.strokeStyle = 'rgba(48,28,12,.4)'; g.lineWidth = 1; for (let i = 0; i < 6; i++) { let x = r() * sw, y = beam + r() * (top - beam) * 0.7; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 7; k++) { x += (r() - 0.45) * 22; y += r() * 14; g.lineTo(x, y); } g.stroke(); }
  // 살창과 햇빛
  if (L.win) { const { x: wx, y: wy, w: ww, h: wh } = L.win; g.fillStyle = '#3a2413'; g.fillRect(wx - 9 * u, wy - 9 * u, ww + 18 * u, wh + 18 * u); g.fillStyle = lin(g, wx, wy, wx + ww, wy + wh, [[0, '#fff8df'], [1, '#f3d596']]); g.fillRect(wx, wy, ww, wh); g.fillStyle = 'rgba(150,170,110,.35)'; for (let i = 0; i < 8; i++) { el(g, wx + r() * ww, wy + wh * (0.55 + r() * 0.45), 16 * u, 11 * u); g.fill(); } g.fillStyle = '#432a16'; const n = 8; for (let i = 0; i <= n; i++) g.fillRect(wx + ww * i / n - 3 * u, wy, 6 * u, wh); g.fillRect(wx, wy + wh * 0.32, ww, 5 * u); g.fillRect(wx, wy + wh * 0.68, ww, 5 * u);
    g.save(); g.globalCompositeOperation = 'lighter'; for (let i = 0; i < n; i++) { const x = wx + ww * (i + 0.2) / n, k = ww * 0.6 / n; g.fillStyle = lin(g, x, wy, x + rx * 1.6, top + 60 * u, [[0, 'rgba(255,214,140,.13)'], [1, 'rgba(255,205,130,0)']]); g.beginPath(); g.moveTo(x, wy); g.lineTo(x + k, wy); g.lineTo(x + k + rx * 1.85, edge); g.lineTo(x + rx * 1.6, edge); g.fill(); } g.restore(); }
  // 시렁 (그릇과 고추, 마늘은 흔들려서 따로 그린다)
  if (L.shelf) { const { x0, x1, y } = L.shelf; g.fillStyle = 'rgba(30,14,4,.32)'; g.fillRect(x0 + 6, y + 13 * u, x1 - x0, 13 * u); g.fillStyle = lin(g, 0, y, 0, y + 13 * u, [[0, '#8a5c34'], [1, '#4d2f18']]); g.fillRect(x0, y, x1 - x0, 13 * u); }
  // 들보와 기둥
  const wood = (x, y, W, H, v) => { g.fillStyle = v ? lin(g, x, 0, x + W, 0, [[0, '#2c1a0e'], [0.3, '#6b472a'], [1, '#2a180c']]) : lin(g, 0, y, 0, y + H, [[0, '#2a180c'], [0.35, '#64422a'], [1, '#331e10']]); g.fillRect(x, y, W, H); for (let i = 0; i < (v ? W / 4 : H / 3); i++) { g.strokeStyle = `rgba(20,9,2,${0.1 + r() * 0.25})`; g.lineWidth = 0.7 + r(); g.beginPath(); const q = r(); if (v) { g.moveTo(x + q * W, y); g.bezierCurveTo(x + q * W + 4, y + H * 0.3, x + q * W - 4, y + H * 0.7, x + q * W, y + H); } else { g.moveTo(x, y + q * H); g.bezierCurveTo(x + W * 0.3, y + q * H + 3, x + W * 0.7, y + q * H - 3, x + W, y + q * H); } g.stroke(); } };
  if (L.wide) { wood(-8, beam, 28 * Math.max(u, 0.6), top, 1); }
  g.fillStyle = lin(g, 0, beam, 0, beam + 26, [[0, 'rgba(20,8,0,.55)'], [1, 'rgba(20,8,0,0)']]); g.fillRect(0, beam, w, 26); wood(0, 0, w, beam, 0);
  // 부뚜막
  const back = cy + 26 * u; g.fillStyle = lin(g, 0, back, 0, edge, [[0, '#8d6a43'], [1, '#c39c68']]); g.fillRect(0, back, w, edge - back); g.fillStyle = lin(g, 0, back - 14, 0, back + 10, [[0, 'rgba(30,14,2,0)'], [0.6, 'rgba(30,14,2,.5)'], [1, 'rgba(30,14,2,0)']]); g.fillRect(0, back - 14, w, 24);
  g.fillStyle = lin(g, 0, edge, 0, edge + 200 * u, [[0, '#a67f51'], [0.12, '#8c6840'], [1, '#4b321c']]); g.fillRect(0, edge, w, h - edge); g.fillStyle = 'rgba(255,226,170,.45)'; g.fillRect(0, edge - 1.5, w, 3);
  for (let i = 0; i < w * 0.8; i++) { const x = r() * w, y = back + 6 + r() * (h - back); g.fillStyle = r() < 0.5 ? 'rgba(45,25,8,.2)' : 'rgba(255,225,170,.13)'; g.fillRect(x, y, 1 + r() * 2.4, 1 + r() * 1.4); }
  for (let i = 0; i < 26; i++) { const x = r() * w, y = back + r() * (h - back), q = 30 + r() * 90; g.fillStyle = rad(g, x, y, q, [[0, r() < 0.6 ? 'rgba(45,25,8,.14)' : 'rgba(255,220,160,.1)'], [1, 'rgba(0,0,0,0)']]); g.fillRect(x - q, y - q, q * 2, q * 2); }
  // 아궁이
  const { x: hx, y: hy, w: hw, h: hh } = hole, arch = (k) => { g.beginPath(); g.moveTo(hx - hw - k, hy + hh); g.lineTo(hx - hw - k, hy - hh * 0.2); g.quadraticCurveTo(hx - hw - k, hy - hh - k, hx, hy - hh - k); g.quadraticCurveTo(hx + hw + k, hy - hh - k, hx + hw + k, hy - hh * 0.2); g.lineTo(hx + hw + k, hy + hh); g.closePath(); };
  g.fillStyle = rad(g, hx, hy - hh, hw * 2.3, [[0, 'rgba(15,6,0,.75)'], [0.4, 'rgba(20,8,0,.4)'], [1, 'rgba(20,8,0,0)']]); g.fillRect(hx - hw * 2.4, hy - hh * 2.6, hw * 4.8, hh * 4); arch(17 * u); g.fillStyle = lin(g, 0, hy - hh, 0, hy + hh, [[0, '#6f6a62'], [1, '#3d3832']]); g.fill();
  g.strokeStyle = 'rgba(20,12,6,.7)'; g.lineWidth = 2; for (let i = 0; i <= 8; i++) { const a = Math.PI * (1 + i / 8); g.beginPath(); g.moveTo(hx + Math.cos(a) * hw, hy - hh * 0.12 + Math.sin(a) * hh * 0.86); g.lineTo(hx + Math.cos(a) * (hw + 17 * u), hy - hh * 0.12 + Math.sin(a) * (hh * 0.86 + 19 * u)); g.stroke(); } arch(0); g.fillStyle = '#0d0603'; g.fill();
  // 바닥과 장작
  const fl = hy + hh; if (fl < h) { g.fillStyle = lin(g, 0, fl, 0, h, [[0, '#33200f'], [1, '#22150a']]); g.fillRect(0, fl, w, h - fl); }
  if (L.wide && !L.low) { for (let i = 0; i < 9; i++) { const row = i < 5 ? 0 : 1, k = row ? i - 5 : i, x = cx + rx * 1.12 + (k * 47 + row * 24) * u, y = fl - (18 + row * 33) * u, s = 21 * u; g.fillStyle = '#3a2210'; g.fillRect(x - s, y - s * 0.4, s * 2, s * 1.3); g.fillStyle = rad(g, x - 4, y - 4, s * 1.2, [[0, '#e0b276'], [0.7, '#a9743f'], [1, '#5a3616']]); el(g, x, y, s, s * 0.9); g.fill(); g.strokeStyle = 'rgba(80,45,16,.6)'; g.lineWidth = 1; for (const q of [0.35, 0.65]) { el(g, x, y, s * q, s * 0.9 * q); g.stroke(); } g.lineWidth = 2.5; g.strokeStyle = '#3f2510'; el(g, x, y, s, s * 0.9); g.stroke(); } }
  // 무쇠솥
  g.fillStyle = 'rgba(18,8,1,.55)'; el(g, cx + 8 * u, top + 12 * u, rx * 1.34, ry * 1.35); g.fill(); const fy = cy + 74 * u;
  g.fillStyle = iron(g, cx - rx * 1.22, cx + rx * 1.22, 0); el(g, cx, fy + 7 * u, rx * 1.22, ry * 1.18); g.fill(); g.fillStyle = lin(g, 0, fy - ry, 0, fy + ry * 1.2, [[0, '#161514'], [0.7, '#4a4744'], [1, '#6e6864']]); el(g, cx, fy, rx * 1.22, ry * 1.18); g.fill(); g.strokeStyle = 'rgba(255,225,190,.28)'; g.lineWidth = 1.5; el(g, cx, fy, rx * 1.215, ry * 1.17, 0.2, 2.9); g.stroke();
  g.fillStyle = 'rgba(0,0,0,.55)'; el(g, cx, fy, rx * 1.09, ry * 1.04); g.fill();
  g.save(); g.beginPath(); g.moveTo(cx - rx, cy); g.quadraticCurveTo(cx - rx * 1.09, cy + 40 * u, cx - rx * 1.05, fy); g.ellipse(cx, fy, rx * 1.05, ry, 0, Math.PI, 0, true); g.quadraticCurveTo(cx + rx * 1.09, cy + 40 * u, cx + rx, cy); g.closePath(); g.fillStyle = iron(g, cx - rx * 1.06, cx + rx * 1.06); g.fill(); g.clip(); g.fillStyle = lin(g, 0, cy + ry * 0.4, 0, fy + ry, [[0, 'rgba(0,0,0,.4)'], [0.35, 'rgba(0,0,0,0)'], [1, 'rgba(255,150,70,.12)']]); g.fillRect(cx - rx * 1.2, cy - ry, rx * 2.4, 200 * u); for (let i = 0; i < 900; i++) { g.fillStyle = r() < 0.5 ? 'rgba(255,240,220,.06)' : 'rgba(0,0,0,.25)'; g.fillRect(cx + (r() - 0.5) * rx * 2.2, cy + r() * 130 * u, 1.4, 1.4); } g.strokeStyle = 'rgba(210,200,190,.13)'; g.lineWidth = 2; for (const k of [30, 37]) { el(g, cx, cy + k * u, rx * 1.05, ry, 0, Math.PI); g.stroke(); } g.restore();
  g.fillStyle = iron(g, cx - rx, cx + rx, 0); el(g, cx, cy, rx * 1.015, ry * 1.03); g.fill(); g.strokeStyle = 'rgba(255,238,215,.5)'; g.lineWidth = 1.6 * Math.max(u, 0.7); el(g, cx, cy, rx * 1.005, ry * 1.02, 0.35, 2.4); g.stroke();
  g.fillStyle = lin(g, 0, cy - ry, 0, cy + ry, [[0, '#0b0a0a'], [1, '#2a2725']]); el(g, cx, cy, rx * 0.93, ry * 0.92); g.fill();
  // 구석을 어둡게
  g.fillStyle = rad(g, cx, cy, Math.max(sw, sh) * 0.95, [[0, 'rgba(20,8,0,0)'], [0.55, 'rgba(20,8,0,.1)'], [1, 'rgba(14,5,0,.66)']]); g.fillRect(0, 0, w, h);
}

/* ---------- 움직이는 것 ---------- */
const sprite = (st) => { const c = mk(96, 96), g = c.getContext('2d'); g.fillStyle = rad(g, 48, 48, 48, st); g.fillRect(0, 0, 96, 96); return c; };
const PUFF = sprite([[0, 'rgba(255,252,244,.55)'], [0.45, 'rgba(255,250,240,.24)'], [1, 'rgba(255,250,240,0)']]), SOOT = sprite([[0, 'rgba(38,28,24,.75)'], [0.5, 'rgba(38,28,24,.34)'], [1, 'rgba(38,28,24,0)']]);
export const puffs = [], gold = [], bubbles = [];
/** 시렁 위 그릇과 매달린 고추, 마늘. sw[i]는 흔들린 각도(라디안), hop[i]는 뜬 높이 */
export function drawProps(g, L, sway) {
  const { u } = L;
  L.cups.forEach((c, i) => { const W = 34 * c.s * u, H = (c.dish ? 12 : 27) * c.s * u, a = sway[i]?.a || 0; g.save(); g.translate(c.x, c.y - Math.abs(a) * 22 * u); g.rotate(a); g.fillStyle = 'rgba(30,14,4,.25)'; el(g, 7, -H * 0.4, W, H * 0.7); g.fill(); g.fillStyle = lin(g, -W, 0, W, 0, [[0, c.c0], [0.35, c.c0], [1, c.c1]]); g.beginPath(); g.moveTo(-W, -H); g.quadraticCurveTo(-W * 0.9, -3, -W * 0.45, 0); g.lineTo(W * 0.45, 0); g.quadraticCurveTo(W * 0.9, -3, W, -H); g.fill(); g.fillStyle = c.c1; el(g, 0, -H, W, W * 0.17); g.fill(); g.strokeStyle = 'rgba(255,255,255,.4)'; g.lineWidth = 1.2; el(g, 0, -H, W, W * 0.17); g.stroke(); g.restore(); });
  L.strs.forEach((q, i) => { const a = sway[4 + i]?.a || 0; g.save(); g.translate(q.x, q.y); g.rotate(a); g.strokeStyle = '#c9a566'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, 84 * u); g.stroke();
    for (let k = 0; k < 12; k++) { const s = k % 2 ? 1 : -1, z = Math.abs(Math.sin(k * 7.3 + i)) * 0.5; g.save(); g.translate(0, (18 + k * 6.2) * u); g.rotate(-s * (0.5 + z) - a * 0.6 * (k / 12)); if (q.k) { g.fillStyle = lin(g, -8, 0, 8, 0, [[0, '#fbf3e0'], [1, '#c5ab93']]); el(g, 0, 9 * u, 8.5 * u, 9.5 * u); g.fill(); g.strokeStyle = 'rgba(130,80,80,.4)'; g.lineWidth = 0.8; g.stroke(); } else { g.fillStyle = z < 0.25 ? '#a3281a' : '#821a12'; g.beginPath(); g.moveTo(-4 * u, 0); g.quadraticCurveTo(-5 * u, 16 * u, u, 27 * u); g.quadraticCurveTo(5 * u, 14 * u, 4 * u, 0); g.fill(); } g.restore(); } g.restore(); });
}
/** 솥의 바깥 테두리. 솥 뒤로 도는 것을 가릴 때 쓴다. */
export function potPath(g, L) { const { cx, cy, rx, ry, u } = L, fy = cy + 74 * u; g.moveTo(cx - rx * 1.015, cy); g.ellipse(cx, cy, rx * 1.015, ry * 1.03, 0, Math.PI, 0); g.quadraticCurveTo(cx + rx * 1.09, cy + 40 * u, cx + rx * 1.22, fy); g.ellipse(cx, fy, rx * 1.22, ry * 1.18, 0, 0, Math.PI); g.quadraticCurveTo(cx - rx * 1.09, cy + 40 * u, cx - rx * 1.015, cy); g.closePath(); }
/** 밤: 부엌을 어둡게 덮고 창밖을 밤하늘로 바꾼다. 아궁이와 솥 둘레만 불빛이 남는다. */
export function drawNight(g, L, k, t, sky) {
  if (k < 0.01) return; const { sw, sh, hole, cx, cy, rx, u, win } = L; g.save(); g.globalCompositeOperation = 'multiply'; g.fillStyle = sky ? `rgba(22,24,74,${k})` : `rgba(34,32,70,${k * 0.86})`; g.fillRect(0, 0, sw + 6, sh);
  g.globalCompositeOperation = 'lighter'; const f = 0.85 + 0.15 * Math.sin(t * 8) * Math.sin(t * 5.1); g.fillStyle = rad(g, hole.x, hole.y, rx * 2.3, [[0, `rgba(255,126,40,${0.42 * k * f})`], [0.4, `rgba(200,80,20,${0.16 * k * f})`], [1, 'rgba(120,40,0,0)']]); g.fillRect(0, 0, sw + 6, sh); g.restore();
  if (win) { const { x, y, w, h } = win; g.save(); g.globalAlpha = k; g.fillStyle = lin(g, 0, y, 0, y + h, [[0, '#0f1737'], [1, '#33406f']]); g.fillRect(x, y, w, h); g.fillStyle = '#fff'; for (let i = 0; i < 9; i++) { g.globalAlpha = k * (0.4 + 0.6 * Math.abs(Math.sin(t * 1.4 + i * 2))); g.fillRect(x + ((i * 0.37 + 0.1) % 1) * w, y + ((i * 0.61 + 0.2) % 1) * h, 1.6, 1.6); } g.globalAlpha = k; g.fillStyle = '#ffeebb'; el(g, x + w * 0.62, y + h * 0.3, w * 0.13, w * 0.13); g.fill(); g.fillStyle = '#241509'; for (let i = 0; i <= 8; i++) g.fillRect(x + w * i / 8 - 3 * u, y, 6 * u, h); g.fillRect(x, y + h * 0.32, w, 5 * u); g.fillRect(x, y + h * 0.68, w, 5 * u); g.restore(); }
}
export const puff = (x, y, vx, vy, s, life, dark) => { if (puffs.length < 130) puffs.push({ x, y, vx, vy, s, t: 0, life, dark, r: Math.random() * TAU }); };
export function drawFire(g, L, t, heat) {
  const { x, y, w, h } = L.hole; g.save(); g.beginPath(); g.moveTo(x - w, y + h); g.lineTo(x - w, y - h * 0.2); g.quadraticCurveTo(x - w, y - h, x, y - h); g.quadraticCurveTo(x + w, y - h, x + w, y - h * 0.2); g.lineTo(x + w, y + h); g.clip();
  g.fillStyle = rad(g, x, y + h, w * 1.6, [[0, `rgba(255,110,30,${0.55 + 0.1 * Math.sin(t * 7)})`], [1, 'rgba(120,20,0,0)']]); g.fillRect(x - w, y - h, w * 2, h * 2); g.fillStyle = '#1a0d06'; for (const [a, b, q] of [[-0.62, 0.86, 0.13], [0.6, 0.8, -0.16], [0, 0.93, 0.03]]) { g.save(); g.translate(x + a * w * 0.5, y + b * h); g.rotate(q); g.beginPath(); g.roundRect(-w * 0.62, -h * 0.11, w * 1.24, h * 0.22, 8); g.fill(); g.restore(); }
  // 혀처럼 흔들리는 불꽃 세 겹
  const by = y + h * 0.97; for (const [W, H, c0, c1, n, sp] of [[0.92, 1.5, 'rgba(226,70,14,.92)', 'rgba(150,20,0,.1)', 6, 2.6], [0.72, 1.12, 'rgba(255,142,34,.95)', 'rgba(240,80,10,.25)', 5, 3.5], [0.46, 0.7, 'rgba(255,232,150,.98)', 'rgba(255,170,50,.4)', 4, 4.6]]) {
    const hh = h * H * (0.82 + heat * 0.3), tip = (i) => hh * (0.42 + 0.58 * Math.sin((i + 0.5) / n * Math.PI)) * (0.72 + 0.2 * Math.sin(t * sp + i * 2.4) + 0.12 * Math.sin(t * sp * 2.3 + i * 5.1)); g.fillStyle = lin(g, 0, by, 0, by - hh, [[0, c0], [1, c1]]); g.beginPath(); g.moveTo(x - w * W, by);
    for (let i = 0; i < n; i++) { const x0 = x - w * W + 2 * w * W * i / n, d = 2 * w * W / n, px = x0 + d * 0.5 + Math.sin(t * sp * 0.8 + i * 1.7) * d * 0.28, k = tip(i); g.bezierCurveTo(x0 - d * 0.12, by - k * 0.45, px - d * 0.05, by - k * 0.6, px, by - k); g.bezierCurveTo(px + d * 0.1, by - k * 0.55, x0 + d * 1.12, by - k * 0.42, x0 + d, by - hh * (i === n - 1 ? 0 : 0.17)); } g.closePath(); g.fill(); }
  g.fillStyle = '#1c0d05'; g.strokeStyle = 'rgba(255,120,30,.55)'; g.lineWidth = 1.5; for (const [a, q] of [[-0.42, 0.1], [0.45, -0.12]]) { g.save(); g.translate(x + a * w * 0.6, y + h * 0.93); g.rotate(q); g.beginPath(); g.roundRect(-w * 0.55, -h * 0.09, w * 1.1, h * 0.2, 7); g.fill(); g.stroke(); g.restore(); }
  g.globalCompositeOperation = 'lighter'; for (let i = 0; i < 7; i++) { const p = (t * (0.5 + (i % 3) * 0.16) + i * 0.31) % 1; g.globalAlpha = (1 - p) * 0.9; g.fillStyle = '#ffc46a'; g.fillRect(x + Math.sin(i * 9.7 + p * 3) * w * 0.7, by - p * h * 1.8, 2, 2); } g.globalAlpha = 1; g.restore();
  const f = 0.75 + 0.25 * Math.sin(t * 9.1) * Math.sin(t * 5.3); g.save(); g.globalCompositeOperation = 'lighter'; g.fillStyle = rad(g, x, y + h * 0.4, w * 2.9, [[0, `rgba(255,130,40,${0.2 * f + heat * 0.05})`], [1, 'rgba(255,100,20,0)']]); g.fillRect(x - w * 3, y - h * 2.5, w * 6, h * 5.5); g.restore();
}
let spin = 0;
export function drawWater(g, L, t, dt, boil, whirl = 0, glow = 0) {
  const { cx, wy, wrx, wry, u } = L; g.save(); el(g, cx, wy, wrx, wry); g.clip(); g.fillStyle = lin(g, cx - wrx, wy - wry, cx + wrx, wy + wry, [[0, '#27313a'], [0.5, '#3f4f55'], [1, '#6d7568']]); g.fillRect(cx - wrx, wy - wry, wrx * 2, wry * 2); g.fillStyle = 'rgba(0,0,0,.35)'; el(g, cx, wy - wry * 0.95, wrx, wry * 0.6); g.fill();
  g.lineWidth = 1.4; for (let i = 0; i < 7; i++) { const k = ((t * 0.22 * (1 + boil) + i / 7) % 1); g.strokeStyle = `rgba(230,238,225,${0.2 * (1 - k)})`; el(g, cx + Math.sin(i * 4) * wrx * 0.14, wy + Math.cos(i * 7) * wry * 0.1, wrx * k, wry * k); g.stroke(); }
  if (Math.abs(whirl) > 0.12) { const k = Math.min(1, Math.abs(whirl) / 5), s = Math.sign(whirl); spin += whirl * dt; g.lineCap = 'round'; for (let i = 0; i < 3; i++) { g.strokeStyle = `rgba(240,246,232,${0.5 * k})`; g.lineWidth = (4 - i) * Math.max(0.6, u); g.beginPath(); for (let j = 0; j <= 26; j++) { const q = 0.94 - j * 0.03, a = spin + i * TAU / 3 + s * j * 0.17; g.lineTo(cx + Math.cos(a) * wrx * q, wy + Math.sin(a) * wry * q + k * (1 - q) * wry * 0.5); } g.stroke(); } g.fillStyle = `rgba(10,16,20,${0.5 * k})`; el(g, cx, wy + wry * 0.24 * k, wrx * 0.2 * k, wry * 0.24 * k); g.fill(); }
  if (glow > 0.02) { g.globalCompositeOperation = 'lighter'; g.fillStyle = rad(g, cx, wy, wrx, [[0, `rgba(255,214,120,${0.85 * glow})`], [1, `rgba(255,140,40,${0.25 * glow})`]]); g.fillRect(cx - wrx, wy - wry, wrx * 2, wry * 2); g.globalCompositeOperation = 'source-over'; }
  if (Math.random() < dt * (7 + boil * 60)) { const a = Math.random() * TAU, q = Math.sqrt(Math.random()) * 0.8; bubbles.push({ x: cx + Math.cos(a) * q * wrx, y: wy + Math.sin(a) * q * wry, t: 0, s: (4 + Math.random() * 8 + boil * 5) * u }); }
  for (let i = bubbles.length - 1; i >= 0; i--) { const b = bubbles[i]; b.t += dt * (2 + boil); if (b.t > 1) { bubbles.splice(i, 1); continue; } const s = b.s * Math.min(1, b.t * 2); g.fillStyle = `rgba(214,226,215,${0.24 * (1 - b.t)})`; g.strokeStyle = `rgba(250,252,240,${0.75 * (1 - b.t)})`; el(g, b.x, b.y - s * 0.3, s, s * 0.62); g.fill(); g.stroke(); } g.restore();
}
export function drawPuffs(g, dt) {
  for (let i = puffs.length - 1; i >= 0; i--) { const p = puffs[i]; p.t += dt; const k = p.t / p.life; if (k >= 1) { puffs.splice(i, 1); continue; } p.x += (p.vx + Math.sin(p.t * 2 + p.r) * 9) * dt; p.y += p.vy * dt; p.vy *= 1 - dt * 0.6; p.vx *= 1 - dt * 0.9; const s = p.s * (0.6 + k * 1.7); g.globalAlpha = Math.sin(Math.min(1, k * 3) * Math.PI / 2) * (1 - k) * (p.dark ? 0.95 : 0.8); g.drawImage(p.dark ? SOOT : PUFF, p.x - s, p.y - s, s * 2, s * 2); }
  for (let i = gold.length - 1; i >= 0; i--) { const p = gold[i]; p.t += dt; if (p.t > p.life) { gold.splice(i, 1); continue; } p.vy += 380 * dt; p.x += p.vx * dt; p.y += p.vy * dt; g.globalAlpha = Math.min(1, (p.life - p.t) * 3); g.fillStyle = p.c; g.save(); g.translate(p.x, p.y); g.rotate(p.t * p.r); g.fillRect(-p.s, -p.s * 0.5 * Math.abs(Math.cos(p.t * 7 + p.r)) - 0.5, p.s * 2, p.s * Math.abs(Math.cos(p.t * 7 + p.r)) + 1); g.restore(); } g.globalAlpha = 1;
}
/** 솥뚜껑. k: 1이면 솥 위, 0이면 옆에 기대어 있다. */
export function drawLid(g, L, x, y, rot, sc = 1) {
  const R = L.rx * 1.04 * sc, e = L.ry * 1.06 * sc, H = L.rx * 0.4 * sc; g.save(); g.translate(x, y); g.rotate(rot); g.fillStyle = 'rgba(12,5,0,.35)'; el(g, 6, 9 * L.u, R, e); g.fill();
  g.fillStyle = iron(g, -R, R, 0); el(g, 0, 3 * L.u, R, e); g.fill(); g.beginPath(); g.moveTo(-R, 0); g.bezierCurveTo(-R * 0.82, -H * 0.95, -R * 0.3, -H * 1.28, 0, -H * 1.28); g.bezierCurveTo(R * 0.3, -H * 1.28, R * 0.82, -H * 0.95, R, 0); g.ellipse(0, 0, R, e, 0, 0, Math.PI); g.closePath(); g.fillStyle = iron(g, -R, R); g.fill(); g.fillStyle = rad(g, -R * 0.36, -H * 0.82, R * 0.6, [[0, 'rgba(255,240,215,.3)'], [1, 'rgba(255,240,215,0)']]); g.fill();
  g.strokeStyle = 'rgba(230,220,205,.2)'; g.lineWidth = 1.6; for (const q of [0.78, 0.5]) { g.beginPath(); g.ellipse(0, -H * (1.18 - q * q * 1.12), R * q, e * q, 0, 0.1, Math.PI - 0.1); g.stroke(); } g.strokeStyle = 'rgba(255,238,215,.4)'; el(g, 0, 0, R * 0.995, e * 0.99, 0.3, 2.3); g.stroke();
  g.fillStyle = '#1b1918'; g.beginPath(); g.roundRect(-9 * L.u, -H * 1.42, 18 * L.u, H * 0.2, 3); g.fill(); g.fillStyle = iron(g, -26 * L.u, 26 * L.u, 0); el(g, 0, -H * 1.48, 25 * L.u * sc, 11 * L.u * sc); g.fill(); g.strokeStyle = 'rgba(255,240,220,.35)'; el(g, 0, -H * 1.5, 24 * L.u * sc, 9 * L.u * sc, 3.4, 5.6); g.stroke(); g.restore();
}
