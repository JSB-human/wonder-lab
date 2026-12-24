// 모시 천을 그린다: 올이 보이는 바탕, 겹친 솔기, 바늘땀, 창으로 드는 빛
import { rng, clamp } from '../lib/kit.js';
export const DYE = [null, ['옥색', '#7fbcb2'], ['치자', '#e9b43e'], ['자주', '#8a4468'], ['쑥색', '#87a05c'], ['홍화', '#d5505c'], ['쪽빛', '#34628f'], ['감물', '#bb6f3d']];
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const RGB = DYE.map((d) => d && hex(d[1]));
export const canvas = (w, h) => Object.assign(document.createElement('canvas'), { width: Math.max(1, Math.round(w)), height: Math.max(1, Math.round(h)) });
const css = (c, k = 1, a = 1) => `rgba(${c.map((v) => clamp(v * k, 0, 255) | 0)},${a})`;

let S = 0, cache = new Map(), weaves = [];
export function setCell(px) { px = Math.round(px); if (px === S) return; S = px; cache.clear(); weaves = [weave(px, 3), weave(px, 8), weave(px, 21)]; }
/* 올: 굵기가 고르지 않은 실이 가로세로로 지나간다 */
function weave(s, seed) {
  const cv = canvas(s, s), x = cv.getContext('2d'), R = rng(seed), n = Math.max(9, Math.round(s / 3.2)), g = s / n;
  for (let d = 0; d < 2; d++) for (let i = 0; i < n; i++) {
    const v = R(), thick = v > .88 ? 1 : .55;
    x.fillStyle = v > .5 ? `rgba(255,252,240,${.1 + (v - .5) * .5})` : `rgba(40,24,10,${.05 + v * .17})`;
    d ? x.fillRect(i * g, 0, g * thick, s) : x.fillRect(0, i * g, s, g * thick);
  }
  for (let j = 0; j < n; j++) for (let i = (j & 1); i < n; i += 2) { x.fillStyle = 'rgba(255,255,255,.085)'; x.fillRect(i * g, j * g, g * .7, g * .7); }
  return cv;
}
/* mask: 1 위 2 오른쪽 4 아래 8 왼쪽이 같은 조각과 이어져 있으면 솔기가 없다 */
export function patch(col, mask, v = 0) {
  const key = col * 64 + mask * 4 + v; let cv = cache.get(key); if (cv) return cv;
  const s = S, c = RGB[col], x = (cv = canvas(s, s)).getContext('2d'), b = Math.max(2, s * .13);
  x.fillStyle = css(c, 1, .86); x.fillRect(0, 0, s, s); x.drawImage(weaves[v], 0, 0);
  const side = (k) => { x.save(); x.translate(s / 2, s / 2); x.rotate(k * Math.PI / 2); x.translate(-s / 2, -s / 2); };
  for (let k = 0; k < 4; k++) if (!(mask & (1 << k))) {
    side(k);
    x.fillStyle = css(c, .62, .62); x.fillRect(0, 0, s, b);                       // 접혀 두 겹이 된 솔기
    x.fillStyle = 'rgba(255,250,235,.45)'; x.fillRect(0, b, s, Math.max(1, s * .02));
    x.fillStyle = css(c, .4, .85); x.fillRect(0, 0, s, Math.max(1, s * .022));
    x.fillStyle = 'rgba(255,248,228,.92)'; const m = 4, w = s / m;               // 감침질
    for (let i = 0; i < m; i++) { x.save(); x.translate((i + .5) * w, b * .62); x.rotate(-.5); x.fillRect(-w * .2, -s * .016, w * .4, Math.max(1, s * .032)); x.restore(); }
    x.restore();
  }
  if (col !== 2) for (let k = 0; k < 4; k++) if ((mask & (1 << k)) && (mask & (1 << ((k + 1) % 4)))) { side(k); x.fillStyle = css(c, .62, .5); x.fillRect(s - b, 0, b, b); x.restore(); } // 안쪽 모서리
  cache.set(key, cv); return cv;
}

/* 흐릿한 그림: 작게 그려 크게 늘인다 (사파리에는 canvas filter가 없다) */
export function soft(w, h, k, paint) { const a = canvas(w / k, h / k), x = a.getContext('2d'); x.scale(1 / k, 1 / k); paint(x); const b = canvas(w / k * 2, h / k * 2), y = b.getContext('2d'); y.imageSmoothingQuality = 'high'; y.drawImage(a, 0, 0, b.width, b.height); return b; }

/* 창살 사이로 비스듬히 드는 빛 */
export function windowLight(x, w, h, col) {
  const u = Math.max(w, h) / 9; x.save(); x.transform(1, .16, -.42, 1, w * .3, -h * .12); x.fillStyle = col;
  for (let j = 0; j < 7; j++) for (let i = -1; i < 5; i++) x.fillRect(i * u * 1.16, j * u * 1.5, u, u * 1.34);
  x.restore();
}
export function room(w, h, d, B, mob) {
  const cv = canvas(w * d, h * d), x = cv.getContext('2d'); x.scale(d, d);
  const g = x.createLinearGradient(0, 0, w, h); g.addColorStop(0, '#f1e8d7'); g.addColorStop(.6, '#e6dac4'); g.addColorStop(1, '#d6c5a8'); x.fillStyle = g; x.fillRect(0, 0, w, h);
  const R = rng(5); x.globalAlpha = .5;
  for (let i = 0; i < w * h / 900; i++) { const a = R() * 6.3, l = 5 + R() * 16, X = R() * w, Y = R() * h; x.strokeStyle = R() > .5 ? 'rgba(255,255,250,.5)' : 'rgba(130,100,60,.2)'; x.lineWidth = .6; x.beginPath(); x.moveTo(X, Y); x.quadraticCurveTo(X + Math.cos(a + .6) * l * .5, Y + Math.sin(a + .6) * l * .5, X + Math.cos(a) * l, Y + Math.sin(a) * l); x.stroke(); }
  x.globalAlpha = 1; x.drawImage(soft(w, h, 9, (y) => windowLight(y, w, h, 'rgba(255,250,226,.85)')), 0, 0, w, h);
  // 판: 대나무 틀에 맨 바탕천
  const p = mob ? 5 : 9;
  x.drawImage(soft(w, h, 12, (y) => { y.fillStyle = 'rgba(80,50,20,.55)'; y.fillRect(B.x + 4, B.y + 14, B.w + 12, B.h + 8); }), 0, 0, w, h);
  x.fillStyle = '#b98c52'; x.fillRect(B.x - p, B.y - p, B.w + p * 2, B.h + p * 2);
  for (const [X, Y, W, H, v] of [[B.x - p, B.y - p, B.w + p * 2, p, 1], [B.x - p, B.y + B.h, B.w + p * 2, p, 1], [B.x - p, B.y - p, p, B.h + p * 2, 0], [B.x + B.w, B.y - p, p, B.h + p * 2, 0]]) { const q = v ? x.createLinearGradient(0, Y, 0, Y + H) : x.createLinearGradient(X, 0, X + W, 0); q.addColorStop(0, '#8d6332'); q.addColorStop(.35, '#e0ba7d'); q.addColorStop(1, '#7c5427'); x.fillStyle = q; x.fillRect(X, Y, W, H); for (let i = 60; i < (v ? W : H); i += 118) { x.fillStyle = 'rgba(80,48,16,.5)'; v ? x.fillRect(X + i, Y, 1.5, H) : x.fillRect(X, Y + i, W, 1.5); } }
  x.save(); x.beginPath(); x.rect(B.x, B.y, B.w, B.h); x.clip();
  x.fillStyle = '#f7f0e0'; x.fillRect(B.x, B.y, B.w, B.h);
  for (let i = 0; i < B.w; i += 2.4) { x.fillStyle = `rgba(120,90,50,${.03 + R() * .06})`; x.fillRect(B.x + i, B.y, 1, B.h); } for (let i = 0; i < B.h; i += 2.4) { x.fillStyle = `rgba(120,90,50,${.03 + R() * .06})`; x.fillRect(B.x, B.y + i, B.w, 1); }
  x.drawImage(soft(w, h, 9, (y) => { y.fillStyle = 'rgba(196,168,120,.5)'; y.fillRect(0, 0, w, h); y.globalCompositeOperation = 'destination-out'; windowLight(y, w, h, '#000'); }), 0, 0, w, h);
  x.strokeStyle = 'rgba(110,130,160,.2)'; x.lineWidth = 1; x.beginPath(); for (let i = 1; i < 10; i++) { x.moveTo(B.x + i * B.c, B.y); x.lineTo(B.x + i * B.c, B.y + B.h); } for (let i = 1; i < 20; i++) { x.moveTo(B.x, B.y + i * B.c); x.lineTo(B.x + B.w, B.y + i * B.c); } x.stroke();
  const e = x.createLinearGradient(B.x, B.y, B.x, B.y + 16); e.addColorStop(0, 'rgba(70,40,10,.3)'); e.addColorStop(1, 'rgba(70,40,10,0)'); x.fillStyle = e; x.fillRect(B.x, B.y, B.w, 16);
  x.restore(); return cv;
}
/* 완성한 줄들을 한 장으로. rows: [[칸…]], 칸 = 색 | 이음<<4 | 무늬<<8 */
export function drawRows(x, rows, X, Y, c, from = 0, to = rows.length) { for (let r = from; r < to; r++) for (let i = 0; i < 10; i++) { const v = rows[r][i]; x.drawImage(patch(v & 15, (v >> 4) & 15, v >> 8), X + i * c, Y + (r - from) * c, c + .4, c + .4); } }
export function quilt(rows, size = 900) { // 줄이 많으면 여러 폭으로 나눠 옆에 잇는다
  const n = rows.length, k = Math.max(1, Math.round(Math.sqrt(n / 10))), per = Math.ceil(n / k), c = size / (10 * k), m = size * .045, cv = canvas(size + m * 2, per * c + m * 2), x = cv.getContext('2d');
  x.fillStyle = '#f5ecd9'; x.fillRect(0, 0, cv.width, cv.height);
  for (let i = 0; i < k; i++) { x.save(); if (i & 1) { x.translate(m + (i + 1) * c * 10, m + per * c); x.rotate(Math.PI); } else x.translate(m + i * c * 10, m); drawRows(x, rows, 0, 0, c, i * per, Math.min(n, (i + 1) * per)); x.restore(); }
  const g = x.createLinearGradient(0, 0, cv.width, cv.height); g.addColorStop(0, 'rgba(255,248,215,.32)'); g.addColorStop(.5, 'rgba(255,248,215,0)'); g.addColorStop(1, 'rgba(70,40,20,.16)'); x.fillStyle = g; x.fillRect(0, 0, cv.width, cv.height);
  x.strokeStyle = 'rgba(168,50,63,.8)'; x.lineWidth = Math.max(1, size / 420); x.setLineDash([size / 90, size / 130]); x.strokeRect(m * .5, m * .5, cv.width - m, cv.height - m); return cv;
}
/* 더미에서 고개를 내미는 삼색 고양이. 머리에 자투리 천을 하나 얹었다 */
export function cat(x, X, Y, r, t, rag) {
  const blink = Math.sin(t * 1.3) > .96 || (t * .37) % 1 < .03, tilt = Math.sin(t * 1.6) * .06; x.save(); x.translate(X, Y); x.rotate(tilt); x.lineJoin = 'round';
  for (const s of [-1, 1]) { x.fillStyle = s < 0 ? '#4a3a33' : '#e39a4d'; x.beginPath(); x.moveTo(s * r * .92, -r * .28); x.lineTo(s * r * .78, -r * 1.28); x.lineTo(s * r * .18, -r * .82); x.fill(); x.fillStyle = '#f3b6ad'; x.beginPath(); x.moveTo(s * r * .78, -r * .5); x.lineTo(s * r * .7, -r * 1.05); x.lineTo(s * r * .36, -r * .78); x.fill(); }
  x.fillStyle = '#fbf6ea'; x.beginPath(); x.ellipse(0, 0, r * 1.08, r * .92, 0, 0, 7); x.fill(); x.save(); x.clip(); x.fillStyle = '#e39a4d'; x.beginPath(); x.ellipse(r * .72, -r * .62, r * .62, r * .55, .4, 0, 7); x.fill(); x.fillStyle = '#4a3a33'; x.beginPath(); x.ellipse(-r * .8, -r * .55, r * .5, r * .52, -.3, 0, 7); x.fill(); x.restore();
  for (const s of [-1, 1]) { if (blink) { x.strokeStyle = '#33291f'; x.lineWidth = r * .07; x.beginPath(); x.arc(s * r * .42, 0, r * .15, .2, Math.PI - .2); x.stroke(); } else { x.fillStyle = '#6f8f3a'; x.beginPath(); x.ellipse(s * r * .42, -r * .02, r * .19, r * .22, 0, 0, 7); x.fill(); x.fillStyle = '#1d1712'; x.beginPath(); x.ellipse(s * r * .42, -r * .02, r * .09, r * .18, 0, 0, 7); x.fill(); x.fillStyle = '#fff'; x.beginPath(); x.arc(s * r * .42 - r * .06, -r * .1, r * .045, 0, 7); x.fill(); } }
  x.fillStyle = '#e98a86'; x.beginPath(); x.moveTo(-r * .09, r * .22); x.lineTo(r * .09, r * .22); x.lineTo(0, r * .33); x.fill(); x.strokeStyle = '#5b4636'; x.lineWidth = r * .045; x.lineCap = 'round'; x.beginPath(); x.arc(-r * .12, r * .36, r * .12, 0, 2.6); x.stroke(); x.beginPath(); x.arc(r * .12, r * .36, r * .12, .5, Math.PI); x.stroke();
  x.strokeStyle = 'rgba(91,70,54,.55)'; x.lineWidth = r * .03; for (const s of [-1, 1]) for (const k of [-1, 0, 1]) { x.beginPath(); x.moveTo(s * r * .5, r * (.3 + k * .07)); x.lineTo(s * r * 1.3, r * (.26 + k * .17)); x.stroke(); }
  if (rag) { x.save(); x.translate(r * .06, -r * .98); x.rotate(-.22); x.drawImage(rag, -r * .42, -r * .36, r * .84, r * .84); x.restore(); } x.restore();
}
