/* 옥상 너머의 동네. 소리가 날 때마다 창문이 켜지고, 다 켜지면 비가 그친다. */
import { clamp, lerp, rng } from '../lib/kit.js';

const TAU = Math.PI * 2;
/** 낮은 음부터 따뜻한 색에서 차가운 색으로 */
export const HUE = ['#ff8468', '#ffa35c', '#ffcc62', '#d9e06e', '#8fdc8c', '#63d6c0', '#68bdf2', '#8fa2ff', '#c394ff', '#ff94c8', '#ff8a7a', '#ffb45c', '#ffe07a', '#9fe39a'];
const mk = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return [c, c.getContext('2d')]; };

/** 건물과 창문의 자리. 화면 크기마다 한 번만 정한다 */
export function plan(w, h, base) {
  const r = rng(23), small = w <= 760, bw0 = small ? 62 : 92, ww = small ? 11 : 15, wh = small ? 13 : 17, gap = small ? 6 : 8, tall = Math.min(small ? h * 0.3 : h * 0.4, base * 0.5), list = []; let x = -8;
  while (x < w) { const bw = bw0 * (0.78 + r() * 0.5), bh = tall * (0.42 + r() * 0.58), cols = Math.max(2, Math.floor((bw - 10) / (ww + gap))), rows = Math.floor((bh - 16) / (wh + gap)), ox = x + (bw - cols * (ww + gap) + gap) / 2, b = { x, y: base - bh, w: bw, h: bh, v: 0, hue: 0, top: r() < 0.34 ? 'tank' : r() < 0.5 ? 'room' : 'mast', tone: r(), wins: [], rows }; for (let i = 0; i < rows; i++) for (let k = 0; k < cols; k++) if (r() > 0.1) b.wins.push({ x: ox + k * (ww + gap), y: base - bh + 12 + i * (wh + gap), w: ww, h: wh, u: 1 - i / Math.max(1, rows - 1), on: 0, pop: 0, hue: 2, who: r() < 0.24 ? 1 + Math.floor(r() * 3) : 0, sw: r() * 7 }); list.push(b); x += bw + (r() < 0.3 ? 8 : 1); }
  return { list, wins: list.flatMap((b) => b.wins), base, small };
}
/** 배경 한 장. clear면 비가 갠 밤 */
export function paintTown(w, h, dpr, T, clear) {
  const [c, x] = mk(w * dpr, h * dpr), r = rng(41), base = T.base; x.scale(dpr, dpr);
  let q = x.createLinearGradient(0, 0, 0, base); (clear ? ['#050a26', '#121a57', '#3b3a8e', '#b86a8c', '#f0a37a'] : ['#1b2442', '#2f3b66', '#50567f', '#7d7490', '#a88890']).forEach((k, i) => q.addColorStop([0, 0.4, 0.68, 0.9, 1][i], k)); x.fillStyle = q; x.fillRect(0, 0, w, h);
  if (clear) { for (let i = 0; i < w * base / 900; i++) { const y = r() ** 1.3 * base * 0.8; x.fillStyle = `rgba(255,250,232,${(0.3 + r() * 0.7) * (1 - y / base)})`; x.beginPath(); x.arc(r() * w, y, 0.4 + r() * (r() < 0.1 ? 1.5 : 0.8), 0, TAU); x.fill(); } } else for (let i = 0; i < 24; i++) { const cx = r() * w, cy = r() * base * 0.62, R = 60 + r() * 190, d = r() < 0.5; q = x.createRadialGradient(cx, cy, 0, cx, cy, R); q.addColorStop(0, d ? 'rgba(150,164,205,.13)' : 'rgba(18,22,48,.2)'); q.addColorStop(1, 'rgba(80,90,130,0)'); x.fillStyle = q; x.fillRect(cx - R, cy - R, R * 2, R * 2); }
  // 먼 산과 탑
  const mt = T.small ? h * 0.3 : h * 0.4, hill = (u) => base - mt * (0.72 + 0.34 * Math.exp(-(((u - 0.72) / 0.17) ** 2)) + 0.16 * Math.sin(u * 7) * Math.sin(u * 3)); x.fillStyle = clear ? '#2c2a6b' : '#434a70'; x.beginPath(); x.moveTo(0, base); for (let i = 0; i <= 50; i++) x.lineTo(i / 50 * w, hill(i / 50)); x.lineTo(w, base); x.fill();
  const tx = w * 0.72, ty = hill(0.72); x.fillStyle = clear ? '#4a44a0' : '#5d648e'; x.fillRect(tx - 1.6, ty - 44, 3.2, 50); x.fillRect(tx - 7, ty - 22, 14, 9); x.fillStyle = clear ? '#ffd27a' : '#e8b06a'; x.fillRect(tx - 6, ty - 19, 12, 2.6);
  for (const b of T.list) {
    q = x.createLinearGradient(0, b.y, 0, base); const A = clear ? [[38, 34, 92], [24, 22, 64]] : [[52, 58, 92], [34, 40, 70]], z = b.tone * 14 - 7; q.addColorStop(0, `rgb(${A[0].map((v) => v + z | 0)})`); q.addColorStop(1, `rgb(${A[1].map((v) => v + z | 0)})`); x.fillStyle = q;
    if (b.top === 'room') x.fillRect(b.x + b.w * 0.52, b.y - 13, b.w * 0.34, 14); else if (b.top === 'mast') { x.fillRect(b.x + b.w * 0.3, b.y - 24, 1.8, 25); x.fillRect(b.x + b.w * 0.3 - 7, b.y - 20, 16, 1.6); x.fillRect(b.x + b.w * 0.3 - 5, b.y - 14, 12, 1.6); }
    x.fillRect(b.x, b.y, b.w, b.h); x.fillStyle = 'rgba(255,255,255,.07)'; x.fillRect(b.x, b.y, b.w, 2); x.fillRect(b.x, b.y, 2, b.h);
    if (b.top === 'tank') { const u = b.x + b.w * 0.26, s = Math.min(1.2, b.w / 70); x.fillStyle = clear ? '#1a1a4c' : '#272c50'; for (const k of [-9, 8]) x.fillRect(u + k * s, b.y - 7, 2, 8); x.fillStyle = b.tone < 0.5 ? (clear ? '#b98a2e' : '#a98a48') : (clear ? '#2f6fb0' : '#4d759c'); x.beginPath(); x.roundRect(u - 12 * s, b.y - 24 * s, 24 * s, 18 * s, 4); x.fill(); x.fillStyle = 'rgba(255,255,255,.2)'; x.fillRect(u - 9 * s, b.y - 22 * s, 4 * s, 14 * s); }
    x.fillStyle = clear ? 'rgba(10,10,40,.6)' : 'rgba(16,20,44,.55)'; for (const v of b.wins) x.fillRect(v.x, v.y, v.w, v.h);
  }
  // 난간과 초록 방수 바닥, 고인 빗물
  x.fillStyle = clear ? '#100f33' : '#1b2140'; x.fillRect(0, base - 30, w, 5); for (let i = 0; i < w; i += 23) x.fillRect(i, base - 28, 2.6, 30);
  q = x.createLinearGradient(0, base, 0, h); (clear ? ['#2b5a78', '#1a3a5e', '#0d1d3c'] : ['#3a6a66', '#28504f', '#152f38']).forEach((k, i) => q.addColorStop(i / 2, k)); x.fillStyle = q; x.fillRect(0, base, w, h - base); x.fillStyle = 'rgba(220,240,240,.25)'; x.fillRect(0, base, w, 1.6);
  x.save(); x.beginPath(); x.rect(0, base, w, h - base); x.clip(); for (let i = 0; i < 40; i++) { x.fillStyle = `rgba(${r() < 0.6 ? (clear ? '180,190,255' : '190,220,214') : '8,16,30'},${0.04 + r() * 0.07})`; x.beginPath(); x.ellipse(r() * w, base + r() * (h - base), 20 + r() * 90, 2 + r() * 6, 0, 0, TAU); x.fill(); } x.restore();
  return c;
}
/** 창문 하나. a는 밝기 */
export function drawWin(g, v, a, beat, calm) {
  g.globalAlpha = a; g.fillStyle = HUE[v.hue]; const p = v.pop > 0 && !calm ? v.pop * 2.6 : 0; g.fillRect(v.x - p, v.y - p, v.w + p * 2, v.h + p * 2); g.globalAlpha = a * 0.45; g.fillStyle = '#fffbe6'; g.fillRect(v.x + 1, v.y + 1, v.w - 2, v.h * 0.45);
  if (!v.who || a < 0.35) return; g.globalAlpha = Math.min(1, a * 1.1); g.fillStyle = '#2b2350'; const u = v.w, cx = v.x + u / 2, by = v.y + v.h, d = calm ? 0 : Math.sin(beat * Math.PI + v.sw), up = calm ? 0 : Math.abs(d) * u * 0.1; g.save(); g.beginPath(); g.rect(v.x, v.y, v.w, v.h); g.clip();
  if (v.who === 1) { g.beginPath(); g.arc(cx + d * u * 0.09, by - u * 0.62 - up, u * 0.19, 0, TAU); g.fill(); g.beginPath(); g.ellipse(cx, by, u * 0.33, u * 0.45 + up, 0, 0, TAU); g.fill(); g.lineWidth = u * 0.1; g.strokeStyle = '#2b2350'; g.beginPath(); g.moveTo(cx - u * 0.2, by - u * 0.25); g.lineTo(cx - u * 0.42, by - u * (0.55 + d * 0.25)); g.moveTo(cx + u * 0.2, by - u * 0.25); g.lineTo(cx + u * 0.42, by - u * (0.55 - d * 0.25)); g.stroke(); }
  else if (v.who === 2) { g.beginPath(); g.ellipse(cx, by, u * 0.26, u * 0.42, 0, 0, TAU); g.fill(); g.beginPath(); g.arc(cx + u * 0.04, by - u * 0.48, u * 0.17, 0, TAU); g.fill(); for (const m of [-1, 1]) { g.beginPath(); g.moveTo(cx + u * 0.04 + m * u * 0.16, by - u * 0.52); g.lineTo(cx + u * 0.04 + m * u * 0.13, by - u * 0.76); g.lineTo(cx + u * 0.04 + m * u * 0.01, by - u * 0.6); g.fill(); } g.lineWidth = u * 0.09; g.lineCap = 'round'; g.strokeStyle = '#2b2350'; g.beginPath(); g.moveTo(cx - u * 0.2, by - u * 0.1); g.quadraticCurveTo(cx - u * 0.5, by - u * 0.2, cx - u * (0.34 + d * 0.1), by - u * 0.6); g.stroke(); }
  else { g.fillRect(cx - u * 0.16, by - u * 0.26, u * 0.32, u * 0.3); for (const m of [-0.7, 0, 0.7]) { g.save(); g.translate(cx, by - u * 0.24); g.rotate(m + d * 0.12); g.beginPath(); g.ellipse(0, -u * 0.28, u * 0.09, u * 0.27, 0, 0, TAU); g.fill(); g.restore(); } }
  g.restore();
}
