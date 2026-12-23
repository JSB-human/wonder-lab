/* 책상, 방안지, 연필 자국 그리기 */
import { rng, clamp } from '../lib/kit.js';
const TAU = Math.PI * 2;
export const INK = { g: '#5a6068', e1: '#e0962a', e2: '#4b9a57', e3: '#3d78b8', 1: '#d2503a', 2: '#e58a2c', 3: '#5a9f4a', 4: '#3b7fc0', 5: '#8560ab' };
export const LAYER = { school: '#2f6ca8', avg: '#a35a12', law: '#5d5870', mine: '#c2452d' };
const mk = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };

/** 색마다 한 장: 비스듬한 연필 선이 종이 결에 걸려 끊긴다 */
const tiles = new Map(), T = 512;
export function tile(col) {
  let c = tiles.get(col); if (c) return c; c = mk(T, T); const g = c.getContext('2d'), r = rng(col.charCodeAt(1) * 7 + col.charCodeAt(3)); g.fillStyle = col; g.globalAlpha = 0.5; g.fillRect(0, 0, T, T); g.strokeStyle = col; g.lineCap = 'round';
  for (let i = -T; i < T; i += 1.9) { g.globalAlpha = 0.3 + r() * 0.6; g.lineWidth = 0.9 + r() * 1.3; const o = r() * 5; g.beginPath(); g.moveTo(i + o, T + 4); g.quadraticCurveTo(i + T * 0.33 + (r() - 0.5) * 7, T / 2, i + T * 0.62 + o, -4); g.stroke(); }
  const d = g.getImageData(0, 0, T, T), p = d.data; for (let i = 3; i < p.length; i += 4) { const q = r(); p[i] *= q < 0.13 ? 0.25 + r() * 0.35 : 0.84 + q * 0.16; } g.putImageData(d, 0, 0); tiles.set(col, c); return c;
}
const wob = (y, w) => { const s = Math.sin(y * 127.1 + w * 311.7) * 43758.5453; return s - Math.floor(s); };
export function cell(g, G, y, w, col, a = 1, part = 1) {
  const { x, y: Y } = G.at(y, w), k = G.cw > 8 ? 1.3 : 0.7, W = (G.cw - k) * part, H = G.ch - k, u = wob(y, w), sc = G.k || 1; if (W <= 0) return;
  g.globalAlpha = a * (0.8 + u * 0.2); g.drawImage(tile(col), (x * 1.0) % (T - 40), Y % (T - 40), W / sc, H / sc, x + k / 2 + (u - 0.5) * 0.5, Y + k / 2 + (wob(w, y) - 0.5) * 0.5, W, H); g.globalAlpha = 1;
}
export function ring(g, x, y, r, col, lw, seed = 1) { const q = rng(seed); g.strokeStyle = col; g.lineWidth = lw; g.lineCap = 'round'; g.beginPath(); const a0 = q() * 6; for (let i = 0; i <= 26; i++) { const a = a0 + i / 26 * TAU * 1.12, k = r * (1 + Math.sin(a * 2 + seed) * 0.06 + i * 0.004); g[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * k, y + Math.sin(a) * k * 0.95); } g.stroke(); }

/** 화면 크기에 맞춘 펼침면. 넓으면 두 쪽, 좁으면 한 쪽. */
export function geometry(w, h, rows) {
  const two = w >= 760, low = h <= 500, mid = two && !low && w <= 1050, small = !two && h <= 720, bot = low ? 62 : mid ? 136 : two ? 80 : small ? 164 : 174, head = low ? 44 : two ? 96 : small ? 66 : 84, labels = two && !low && w >= 1150;
  const bw = Math.min(w - (two ? 28 : 12), 1560), bx = (w - bw) / 2, per = two ? Math.ceil(rows / 10) * 5 : rows, pw = two ? bw / 2 : bw, ml = two ? (low ? 30 : 40) : 26, mr = labels ? 88 : two ? 20 : 8, cw = (pw - ml - mr) / 52, gaps = Math.floor((per - 1) / 10), top0 = low ? 5 : 10, avail = h - bot - top0 - head - (low ? 8 : 18), ch = Math.min(cw * 1.24, avail / (per + gaps * 0.4)), dg = ch * 0.4, gh = per * ch + gaps * dg, bh = Math.min(h - bot - top0, head + gh + (low ? 8 : 26)), by = top0 + (h - bot - top0 - bh) / 2;
  return frame({ w, h, two, low, bx, by, bw, bh, mx: bx + bw / 2, per, pw, ml, mr, cw, ch, dg, rows, top: by + head, labels, bot });
}
export function frame(G) {
  const step = (y) => { const p = G.two && y >= G.per ? G.per : 0; return G.top + (y - p) * G.ch + (Math.floor(y / 10) - Math.floor(p / 10)) * G.dg; }; G.rowY = step; G.colX = (y) => G.bx + (G.two && y >= G.per ? G.pw : 0) + G.ml; G.at = (y, w) => ({ x: G.colX(y) + w * G.cw, y: step(y) });
  G.hit = (px, py, near) => { const p = G.two && px > G.mx ? 1 : 0, a = p * G.per, b = Math.min(G.rows, a + (G.two ? G.per : G.rows)); let w = Math.floor((px - G.colX(a)) / G.cw), y = -1; if (near) w = clamp(w, 0, 51); if (w < 0 || w > 51 || b <= a) return null; for (let i = a; i < b; i++) { const t = step(i); if (py >= t && py < t + G.ch + ((i + 1) % 10 ? 0 : G.dg)) y = i; } if (y < 0 && near) y = py < step(a) ? a : b - 1; return y < 0 ? null : { y, w }; }; return G;
}
export function sheetGrid(g, G, endAt) {
  g.lineWidth = G.cw > 8 ? 1 : 0.6;
  for (let y = 0; y < G.rows; y++) { const x0 = G.colX(y), Y = G.rowY(y), lim = clamp(endAt - y * 52, 0, 52); for (const [a, b, c] of [[0, lim, 'rgba(88,146,150,.5)'], [lim, 52, 'rgba(88,146,150,.17)']]) { if (b <= a) continue; g.strokeStyle = c; g.beginPath(); for (let w = a; w <= b; w++) { g.moveTo(x0 + w * G.cw, Y); g.lineTo(x0 + w * G.cw, Y + G.ch); } g.moveTo(x0 + a * G.cw, Y); g.lineTo(x0 + b * G.cw, Y); g.moveTo(x0 + a * G.cw, Y + G.ch); g.lineTo(x0 + b * G.cw, Y + G.ch); g.stroke(); } }
  const f = G.fs || (G.low || G.cw < 6 ? 12 : 16); g.fillStyle = '#4d5a5c'; g.textAlign = 'right'; g.textBaseline = 'middle'; for (let y = 0; y < G.rows; y += G.ch * 5 < f ? 10 : 5) { g.font = `700 ${y % 10 ? f - (f > 13 ? 2 : 0) : f}px Gaegu, sans-serif`; g.globalAlpha = y % 10 ? 0.75 : 1; g.fillText(String(y), G.colX(y) - 5, G.rowY(y) + G.ch / 2 + 0.5); } g.globalAlpha = 1;
}

export function desk(g, G, endAt) {
  const { w, h, bx, by, bw, bh, mx } = G, r = rng(12); let q = g.createLinearGradient(0, 0, w, h); q.addColorStop(0, '#b98658'); q.addColorStop(0.5, '#94653f'); q.addColorStop(1, '#6b4429'); g.fillStyle = q; g.fillRect(0, 0, w, h);
  const pl = Math.max(110, h / 5); for (let y = -20; y < h; y += pl) { const sh = r(); g.fillStyle = `rgba(${sh < 0.5 ? '40,18,4' : '255,214,160'},${0.05 + r() * 0.06})`; g.fillRect(0, y, w, pl); for (let i = 0; i < pl / 2.4; i++) { const yy = y + r() * pl, a = r() * 9; g.strokeStyle = `rgba(${r() < 0.7 ? '52,25,8' : '240,196,140'},${0.05 + r() * 0.13})`; g.lineWidth = 0.6 + r() * 1.5; g.beginPath(); g.moveTo(0, yy); g.bezierCurveTo(w * 0.3, yy + a, w * 0.6, yy - a, w, yy + a * 0.6); g.stroke(); } g.fillStyle = 'rgba(30,12,2,.5)'; g.fillRect(0, y, w, 1.6); g.fillStyle = 'rgba(255,220,170,.18)'; g.fillRect(0, y + 1.6, w, 1); }
  q = g.createRadialGradient(w * 0.2, 0, 0, w * 0.2, 0, Math.max(w, h)); q.addColorStop(0, 'rgba(255,232,190,.32)'); q.addColorStop(0.5, 'rgba(255,220,170,.04)'); q.addColorStop(1, 'rgba(20,6,0,.4)'); g.fillStyle = q; g.fillRect(0, 0, w, h);
  // 연필밥과 지우개 가루
  for (let i = 0; i < 46; i++) { const x = r() * w, y = h - G.bot + r() * G.bot, s = 1 + r() * 2.4; g.fillStyle = ['#e8cfa4', '#d9d4c8', '#7b3f2a', '#54585f'][i % 4]; g.globalAlpha = 0.7; g.beginPath(); g.ellipse(x, y, s * 1.6, s * 0.7, r() * 3, 0, TAU); g.fill(); } g.globalAlpha = 1;
  // 노트: 아래 겹친 종이, 그림자, 속지
  g.save(); g.shadowColor = 'rgba(30,10,0,.6)'; g.shadowBlur = 26; g.shadowOffsetX = 6; g.shadowOffsetY = 12; g.fillStyle = '#35506a'; g.beginPath(); g.roundRect(bx - 5, by - 4, bw + 10, bh + 9, 8); g.fill(); g.restore();
  for (let i = 3; i >= 0; i--) { g.fillStyle = i ? (i % 2 ? '#e3dcc6' : '#f3edda') : '#fcf8ec'; g.beginPath(); g.roundRect(bx - i * 0.8, by + i * 0.7, bw + i * 1.6, bh + i * 0.4, 4); g.fill(); }
  g.save(); g.beginPath(); g.roundRect(bx, by, bw, bh, 4); g.clip(); for (let i = 0; i < bw * bh / 260; i++) { g.fillStyle = r() < 0.5 ? 'rgba(120,95,50,.07)' : 'rgba(255,255,255,.5)'; g.fillRect(bx + r() * bw, by + r() * bh, 1 + r() * 2, 1); }
  q = g.createLinearGradient(bx, by, bx + bw * 0.7, by + bh); q.addColorStop(0, 'rgba(255,240,205,.35)'); q.addColorStop(1, 'rgba(120,90,50,.1)'); g.fillStyle = q; g.fillRect(bx, by, bw, bh);
  if (G.two) { q = g.createLinearGradient(mx - 46, 0, mx + 46, 0); q.addColorStop(0, 'rgba(70,45,20,0)'); q.addColorStop(0.42, 'rgba(70,45,20,.13)'); q.addColorStop(0.5, 'rgba(50,28,10,.42)'); q.addColorStop(0.58, 'rgba(70,45,20,.1)'); q.addColorStop(1, 'rgba(70,45,20,0)'); g.fillStyle = q; g.fillRect(mx - 46, by, 92, bh); g.strokeStyle = '#8b8f8a'; g.lineWidth = 2.4; for (const k of [0.2, 0.5, 0.8]) { g.beginPath(); g.moveTo(mx, by + bh * k - 14); g.lineTo(mx, by + bh * k + 14); g.stroke(); } } g.restore();
  sheetGrid(g, G, endAt);
}

/** 연필. 심 끝이 (x, y), 몸통은 ang 방향으로 뻗는다. */
export function pencil(g, x, y, ang, len, col, tip, lift = 0) {
  const R = len * 0.042, C = R * 3.4, body = (dx, dy, sh) => { g.save(); g.translate(x + dx, y + dy); g.rotate(ang); if (sh) { g.fillStyle = 'rgba(45,22,5,.24)'; g.beginPath(); g.moveTo(0, 0); g.lineTo(C, -R); g.lineTo(len, -R); g.lineTo(len, R); g.lineTo(C, R); g.fill(); g.restore(); return; }
    g.fillStyle = '#e6c08c'; g.beginPath(); g.moveTo(0, 0); g.lineTo(C, -R); g.lineTo(C, R); g.fill(); g.fillStyle = 'rgba(120,70,20,.28)'; g.beginPath(); g.moveTo(0, 0); g.lineTo(C, R * 0.3); g.lineTo(C, R); g.fill(); g.fillStyle = tip; g.beginPath(); g.moveTo(0, 0); g.lineTo(C * 0.34, -R * 0.34); g.lineTo(C * 0.34, R * 0.34); g.fill();
    const e = len * 0.86; g.fillStyle = col; g.beginPath(); g.moveTo(C, -R); for (let i = 0; i < 3; i++) g.quadraticCurveTo(C - R * 0.7, -R + (i + 0.5) * R * 2 / 3, C, -R + (i + 1) * R * 2 / 3); g.lineTo(e, R); g.lineTo(e, -R); g.fill(); g.fillStyle = 'rgba(255,255,255,.34)'; g.fillRect(C, -R * 0.62, e - C, R * 0.42); g.fillStyle = 'rgba(0,0,0,.24)'; g.fillRect(C, R * 0.34, e - C, R * 0.66);
    g.fillStyle = '#c9c2ae'; g.fillRect(e, -R * 1.04, len * 0.07, R * 2.08); g.fillStyle = 'rgba(60,50,30,.4)'; for (const k of [0.015, 0.035, 0.055]) g.fillRect(e + len * k, -R * 1.04, 1, R * 2.08); g.fillStyle = '#dd8b84'; g.beginPath(); g.roundRect(e + len * 0.07, -R * 0.96, len * 0.07, R * 1.92, [0, R * 0.7, R * 0.7, 0]); g.fill(); g.restore(); };
  body(5 + lift * 0.7, 7 + lift, true); body(0, -lift * 0.35, false);
}
