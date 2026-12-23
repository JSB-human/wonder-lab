// 색종이 그림: 벽돌·찢긴 조각·배경 종이를 미리 그려 두는 곳
import { rng } from '../lib/kit.js';

export const INK = { r: '#d8432f', o: '#ee8a3a', y: '#f3c44a', g: '#5da35a', t: '#3f9c98', b: '#3c78b4', p: '#8a5fa8', k: '#ee9bab', w: '#fbf3e2', n: '#9a6a43', d: '#4a4350', c: '#8ec9da' };
export const BW = 43, BH = 21;

const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
export function mix(a, b, t) {
  const x = hex(a), y = hex(b);
  return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join('');
}
const lit = (c, t) => (t >= 0 ? mix(c, '#fff6e0', t) : mix(c, '#2a1420', -t));

export function sheet(w, h) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h));
  return c;
}
/** 종이결: 고운 알갱이와 섬유 가닥 */
export function grain(seed = 3) {
  const c = sheet(320, 320), x = c.getContext('2d'), R = rng(seed);
  const im = x.createImageData(320, 320);
  for (let i = 0; i < im.data.length; i += 4) {
    const v = 236 + R() * 19;
    im.data[i] = v; im.data[i + 1] = v - 1; im.data[i + 2] = v - 4; im.data[i + 3] = 255;
  }
  x.putImageData(im, 0, 0);
  for (let i = 0; i < 150; i++) {
    x.strokeStyle = R() < .5 ? 'rgba(110,80,50,.10)' : 'rgba(255,255,255,.5)';
    x.lineWidth = .5 + R() * .7;
    const a = R() * 6.28, px = R() * 320, py = R() * 320, l = 5 + R() * 14;
    x.beginPath(); x.moveTo(px, py);
    x.quadraticCurveTo(px + Math.cos(a) * l * .5 + R() * 4, py + Math.sin(a) * l * .5 + R() * 4, px + Math.cos(a) * l, py + Math.sin(a) * l);
    x.stroke();
  }
  return c;
}
const GRAIN = grain();
export function texture(x, w, h, alpha = 1) {
  x.save(); x.globalCompositeOperation = 'multiply'; x.globalAlpha = alpha;
  x.fillStyle = x.createPattern(GRAIN, 'repeat'); x.fillRect(0, 0, w, h); x.restore();
}

function poly(x, pts, fill) {
  x.beginPath(); pts.forEach(([a, b], i) => (i ? x.lineTo(a, b) : x.moveTo(a, b))); x.closePath();
  x.fillStyle = fill; x.fill();
}
/** 접힌 면마다 밝기를 다르게: 빛은 왼쪽 위에서 온다 */
function facets(x, col, v, w, h) {
  const m = [w * .5, h * .5];
  if (v === 0) {
    const a = w * .3, b = w * .7;
    poly(x, [[0, 0], [w, 0], [b, m[1]], [a, m[1]]], lit(col, .2));
    poly(x, [[0, 0], [a, m[1]], [0, h]], lit(col, .08));
    poly(x, [[w, 0], [w, h], [b, m[1]]], lit(col, -.1));
    poly(x, [[0, h], [a, m[1]], [b, m[1]], [w, h]], lit(col, -.17));
  } else if (v === 1) {
    poly(x, [[0, 0], [w, 0], [0, h]], lit(col, .16));
    poly(x, [[w, 0], [w, h], [0, h]], lit(col, -.08));
    poly(x, [[w, 0], [w * .62, h * .38], [w, h]], lit(col, -.2));
  } else if (v === 2) {
    poly(x, [[0, 0], [w * .5, 0], [w * .5, h], [0, h]], lit(col, .1));
    poly(x, [[w * .5, 0], [w, 0], [w, h], [w * .5, h]], lit(col, -.1));
    poly(x, [[0, 0], [w * .5, h], [0, h]], lit(col, -.02));
    poly(x, [[w * .5, 0], [w, 0], [w, h]], lit(col, .02));
  } else {
    poly(x, [[0, 0], [w, 0], [w, h], [0, h]], lit(col, -.02));
    poly(x, [[0, 0], [w * .5, h * .62], [w, 0]], lit(col, .2));
    poly(x, [[0, h], [w * .5, h * .62], [w, h]], lit(col, -.18));
  }
}
const cache = new Map();
let S = 2;
export function setScale(s) { if (Math.abs(s - S) > .01) { S = s; cache.clear(); } }

/** 벽돌 한 장. type: n 보통, 2 두 겹, x 폭죽, f 은박, q 선물 */
export function brick(color, type, v, bare = false) {
  const key = `${color}${type}${v}${bare}`;
  if (cache.has(key)) return cache.get(key);
  const pad = 6, c = sheet((BW + pad * 2) * S, (BH + pad * 2) * S), x = c.getContext('2d');
  x.scale(S, S); x.translate(pad, pad);
  const w = BW, h = BH, col = type === 'f' ? '#c9ced3' : type === 'x' ? '#d8432f' : INK[color];
  if (!bare) {
    x.save(); x.shadowColor = 'rgba(40,18,8,.5)'; x.shadowBlur = 4 * S; x.shadowOffsetX = 1.6 * S; x.shadowOffsetY = 2.8 * S;
    x.fillStyle = col; x.fillRect(0, 0, w, h); x.restore();
  }
  if (type === '2') { // 아래에 한 장 더
    x.save(); x.translate(w / 2, h / 2); x.rotate(-.05); x.fillStyle = lit(col, -.3); x.fillRect(-w / 2 - .8, -h / 2 - 1, w + 1.6, h + 2); x.restore();
  }
  x.save(); x.beginPath(); x.rect(0, 0, w, h); x.clip();
  facets(x, col, type === 'f' ? 1 : v, w, h);
  if (type === 'f') {
    const R = rng(v + 9);
    for (let i = 0; i < 12; i++) poly(x, [[R() * w, R() * h], [R() * w, R() * h], [R() * w, R() * h]], R() < .5 ? 'rgba(255,255,255,.4)' : 'rgba(80,92,108,.24)');
  }
  texture(x, w, h, .8);
  x.strokeStyle = 'rgba(255,250,235,.5)'; x.lineWidth = .8; x.strokeRect(.4, .4, w - .8, h - .8);
  if (type === '2') { // 마스킹 테이프
    x.save(); x.translate(w * .5, h * .5); x.rotate(-.42); x.fillStyle = 'rgba(255,246,222,.86)'; x.fillRect(-30, -3.6, 60, 7.2);
    x.fillStyle = 'rgba(200,120,80,.55)'; for (let i = -28; i < 30; i += 6) x.fillRect(i, -3.6, 2, 7.2); x.restore();
  }
  if (type === 'x') {
    x.fillStyle = '#ffe9a8'; x.beginPath();
    for (let i = 0; i < 16; i++) { const r = i % 2 ? 3.6 : 8.4, a = i / 16 * Math.PI * 2; x.lineTo(w / 2 + Math.cos(a) * r * 1.25, h / 2 + Math.sin(a) * r); }
    x.closePath(); x.fill(); x.fillStyle = '#d8432f'; x.beginPath(); x.arc(w / 2, h / 2, 2.4, 0, 7); x.fill();
  }
  if (type === 'q') {
    x.fillStyle = '#fff6e2'; x.fillRect(w / 2 - 2.6, 0, 5.2, h); x.fillRect(0, h / 2 - 2.2, w, 4.4);
    x.fillStyle = '#d8432f';
    for (const s of [-1, 1]) { x.beginPath(); x.ellipse(w / 2 + s * 5, h / 2 - 1.5, 5, 3.2, s * .5, 0, 7); x.fill(); }
    x.fillStyle = '#a82c1e'; x.beginPath(); x.arc(w / 2, h / 2, 2.2, 0, 7); x.fill();
  }
  x.restore();
  c.pad = pad; cache.set(key, c);
  return c;
}
/** 찢긴 반쪽 두 장. 찢긴 자리에는 흰 종이 속살이 보인다. */
export function torn(color, type, v, cut) {
  const key = `t${color}${type}${v}${cut}`;
  if (cache.has(key)) return cache.get(key);
  const src = brick(color, type === '2' ? 'n' : type, v, true), R = rng(cut * 31 + 5), pad = src.pad;
  const line = Array.from({ length: 8 }, (_, i) => [pad + BW * (.5 + (R() - .5) * .3), pad - 1 + (BH + 2) * i / 7]);
  const out = [0, 1].map((side) => {
    const c = sheet(src.width, src.height), x = c.getContext('2d'); x.scale(S, S);
    const edge = side ? BW + pad * 2 : 0;
    const path = (o) => { x.beginPath(); x.moveTo(edge, 0); line.forEach(([a, b]) => x.lineTo(a + o, b)); x.lineTo(edge, BH + pad * 2); x.closePath(); };
    const o = side ? -2.2 : 2.2;
    x.save(); path(o); x.clip(); x.fillStyle = '#fffaf0'; x.fillRect(pad, pad, BW, BH); x.restore();
    x.save(); path(0); x.clip(); x.drawImage(src, 0, 0, BW + pad * 2, BH + pad * 2); x.restore();
    return c;
  });
  cache.set(key, out);
  return out;
}

/* ---------- 뒤 배경: 오려 붙인 종이 풍경 ---------- */
export const SCENES = [
  { sky: ['#f9e3b4', '#f6c9a0'], sun: '#f08a5a', hills: ['#b9d08b', '#8fb96f', '#5f9a5b'], kind: 'hill' },
  { sky: ['#cfe9ea', '#f4e6c4'], sun: '#f6c65c', hills: ['#8cc7cf', '#5aa8b8', '#357f9b'], kind: 'wave' },
  { sky: ['#f7d7d0', '#f9ecd2'], sun: '#fff3d6', hills: ['#e0a7a0', '#c98079', '#a45a5c'], kind: 'hill' },
  { sky: ['#a9d8d6', '#d7ecd6'], sun: '#fdf6df', hills: ['#6db5ae', '#44928f', '#2c6f77'], kind: 'wave' },
  { sky: ['#6f6aa5', '#e59a86'], sun: '#fbe3a0', hills: ['#8a5f86', '#64466f', '#443257'], kind: 'town' },
  { sky: ['#2f3566', '#5a4f86'], sun: '#f7ecc6', hills: ['#4a4680', '#393668', '#282751'], kind: 'peak' },
  { sky: ['#e7efe2', '#bcd7c4'], sun: '#ffffff', hills: ['#94bfa4', '#6a9f85', '#457a68'], kind: 'peak' },
  { sky: ['#5b1f2c', '#c1513a'], sun: '#f3b04a', hills: ['#8f3432', '#6b2430', '#47182a'], kind: 'peak' }
];
/** 층마다 따로 돌려준다: [하늘, 뒤, 중간, 앞]. 막대가 움직이면 층이 조금씩 어긋난다. */
export function scenery(i, W, H, s) {
  const T = SCENES[i % SCENES.length], R = rng(i * 77 + 13), M = 26, out = [];
  const layer = (draw) => { const c = sheet((W + M * 2) * s, H * s), x = c.getContext('2d'); x.scale(s, s); draw(x, W + M * 2); out.push(c); };
  layer((x, w) => {
    const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, T.sky[0]); g.addColorStop(1, T.sky[1]);
    x.fillStyle = g; x.fillRect(0, 0, w, H);
    if (T.kind === 'peak' && i !== 6) { x.fillStyle = T.sun; for (let k = 0; k < 46; k++) { const a = R() * w, b = R() * H * .6, r = 1 + R() * 2; x.globalAlpha = .35 + R() * .5; poly(x, [[a, b - r * 1.8], [a + r * .6, b], [a, b + r * 1.8], [a - r * .6, b]], T.sun); } x.globalAlpha = 1; }
    x.save(); x.shadowColor = 'rgba(60,20,10,.28)'; x.shadowBlur = 16 * s; x.shadowOffsetY = 5 * s;
    const sx = w * (.24 + R() * .5), sy = H * .46;
    x.fillStyle = mix(T.sun, T.sky[1], .55); x.beginPath(); x.arc(sx, sy, 92, 0, 7); x.fill();
    x.fillStyle = mix(T.sun, T.sky[1], .28); x.beginPath(); x.arc(sx, sy, 72, 0, 7); x.fill();
    x.fillStyle = T.sun; x.beginPath(); x.arc(sx, sy, 52, 0, 7); x.fill();
    x.fillStyle = mix(T.sky[0], '#ffffff', .55);
    for (let k = 0; k < 4; k++) { const cx = R() * w, cy = H * (.3 + k * .1); x.beginPath(); x.moveTo(cx - 56, cy + 10); x.lineTo(cx - 56, cy); for (let j = 0; j < 4; j++) { const r = 13 + R() * 8, a = cx - 36 + j * 24; x.arc(a, cy, r, Math.PI, 0); } x.lineTo(cx + 56, cy); x.lineTo(cx + 56, cy + 10); x.closePath(); x.fill(); }
    x.restore(); texture(x, w, H, .9);
  });
  T.hills.forEach((col, k) => layer((x, w) => {
    const y0 = H * (.63 + k * .115), P = R() * 6;
    x.save(); x.shadowColor = 'rgba(30,10,10,.42)'; x.shadowBlur = 13 * s; x.shadowOffsetY = -3 * s;
    x.fillStyle = col; x.beginPath(); x.moveTo(-9, H + 40);
    if (T.kind === 'wave') { x.lineTo(-9, y0); for (let a = -9; a < w + 40; a += 44) x.quadraticCurveTo(a + 22, y0 - 24 + Math.sin(a + P) * 6, a + 44, y0); }
    else if (T.kind === 'peak') { x.lineTo(-9, y0); for (let a = -9; a < w + 90;) { const st = 46 + R() * 52, up = 30 + R() * 72 * (1 - k * .2); x.lineTo(a + st * .5, y0 - up); a += st; x.lineTo(a, y0 - 4 + R() * 14); } }
    else if (T.kind === 'town' && k > 0) { let a = -9; while (a < w + 10) { const bw = 30 + R() * 36, bh = 18 + R() * 62; x.lineTo(a, y0 - bh); if (R() < .55) x.lineTo(a + bw / 2, y0 - bh - 17); x.lineTo(a + bw, y0 - bh); a += bw; } }
    else for (let a = -9; a <= w + 20; a += 8) x.lineTo(a, y0 - 24 * Math.sin(a / 74 + P) - 11 * Math.sin(a / 31 + P * 2));
    x.lineTo(w + 40, H + 40); x.closePath(); x.fill(); x.restore();
    x.globalCompositeOperation = 'source-atop';
    x.strokeStyle = 'rgba(255,250,230,.2)'; x.lineWidth = 1.4; for (let q = 0; q < 5; q++) { x.beginPath(); x.moveTo(0, y0 + 12 + q * 21); x.lineTo(w, y0 - 14 + q * 24); x.stroke(); }
    if (T.kind === 'town' && k > 0) for (let q = 0; q < 26; q++) { x.fillStyle = 'rgba(255,222,140,.85)'; x.fillRect(R() * w, y0 - 40 + R() * 90, 5, 7); }
    x.globalCompositeOperation = 'source-over';
    x.save(); x.globalCompositeOperation = 'source-atop'; x.globalAlpha = .13; x.fillStyle = x.createPattern(GRAIN, 'repeat'); x.fillRect(0, 0, w, H + 40); x.restore();
  }));
  out.margin = M;
  return out;
}
/** 화면을 덮는 두꺼운 판지. 가운데 창이 뚫려 있고 안쪽으로 그림자가 진다. */
export function board(vw, vh, f, dpr) {
  const c = sheet(vw * dpr, vh * dpr), x = c.getContext('2d'); x.scale(dpr, dpr);
  x.fillStyle = '#e2c598'; x.fillRect(0, 0, vw, vh);
  const R = rng(4);
  for (let i = 0; i < vw * vh / 900; i++) { x.fillStyle = R() < .5 ? 'rgba(120,78,40,.13)' : 'rgba(255,246,220,.2)'; const l = 2 + R() * 9; x.fillRect(R() * vw, R() * vh, l, .8); }
  texture(x, vw, vh, 1);
  const g = x.createRadialGradient(vw * .4, vh * .2, 80, vw * .5, vh * .5, Math.max(vw, vh) * .8);
  g.addColorStop(0, 'rgba(255,244,214,.3)'); g.addColorStop(1, 'rgba(90,50,20,.24)'); x.fillStyle = g; x.fillRect(0, 0, vw, vh);
  if (vw > 860 && vh > 500) { // 가장자리 바느질
    x.strokeStyle = 'rgba(140,43,30,.5)'; x.lineWidth = 2; x.setLineDash([11, 8]); x.strokeRect(14, 14, vw - 28, vh - 28); x.setLineDash([]);
  }
  // 창을 뚫고 단면을 남긴다
  const r = 10;
  x.fillStyle = '#f7e6c6'; x.beginPath(); x.roundRect(f.x - 5, f.y - 5, f.w + 10, f.h + 10, r + 4); x.fill();
  x.globalCompositeOperation = 'destination-out'; x.beginPath(); x.roundRect(f.x, f.y, f.w, f.h, r); x.fill();
  x.globalCompositeOperation = 'source-over';
  x.save(); x.beginPath(); x.roundRect(f.x, f.y, f.w, f.h, r); x.clip();
  x.shadowColor = 'rgba(40,16,6,.62)'; x.shadowBlur = 20 * dpr; x.shadowOffsetY = 7 * dpr; x.shadowOffsetX = 3 * dpr;
  x.fillStyle = '#000'; x.beginPath(); x.rect(f.x - 60, f.y - 60, f.w + 120, f.h + 120); x.roundRect(f.x, f.y, f.w, f.h, r); x.fill('evenodd');
  x.restore();
  return c;
}
/** 구겨진 종이공 */
export function paperBall(r, s, tint = '#fff8e8') {
  const c = sheet((r * 2 + 8) * s, (r * 2 + 8) * s), x = c.getContext('2d'), R = rng(8); x.scale(s, s); x.translate(r + 4, r + 4);
  const n = 11, rim = Array.from({ length: n }, (_, i) => { const a = i / n * 6.283; return [Math.cos(a) * r * (.93 + R() * .14), Math.sin(a) * r * (.93 + R() * .14)]; });
  poly(x, rim, tint);
  const m = [-r * .15, -r * .2];
  rim.forEach((p, i) => { const q = rim[(i + 1) % n], up = -(p[0] + p[1]) / (r * 2); poly(x, [m, p, q], lit(tint, up * .5 - .16 * R())); });
  x.strokeStyle = 'rgba(90,55,30,.55)'; x.lineWidth = .8; x.beginPath(); rim.forEach(([a, b], i) => (i ? x.lineTo(a, b) : x.moveTo(a, b))); x.closePath(); x.stroke();
  return c;
}
export { poly, lit };
