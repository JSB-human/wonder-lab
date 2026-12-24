/* 칼림바 뒤에 펼쳐지는 하늘. 곡마다 다른 풍경이고, 한 음을 칠 때마다 그 곡의 그림 하나가 하늘에 놓인다. */
import { clamp, lerp, rng } from '../lib/kit.js';

const TAU = Math.PI * 2;
/** 도레미파솔라시의 색 */
export const HUE = ['#ff6f61', '#ff9d4d', '#ffd454', '#86d977', '#4fd3c4', '#6fabff', '#bb92ff'];
/* a는 시작, b는 끝까지 쳤을 때. sky는 위에서 아래로, land는 먼 산부터 */
export const SCENES = {
  star: { kind: 'star', a: { sky: ['#232a5c', '#5c5492', '#d08fa0', '#f3bd97'], land: ['#4b4878', '#35345f', '#232449'] }, b: { sky: ['#070b2b', '#141d5a', '#2f3f93', '#5a6bbd'], land: ['#1f2a66', '#151d4c', '#0c1233'] }, stars: 1, tint: [14, 16, 58, .34], line: 'rgba(214,226,255,.75)' },
  flower: { kind: 'flower', a: { sky: ['#4a4472', '#8b6a8e', '#d49a96', '#f0c9a4'], land: ['#8d7396', '#675779', '#443d5a'] }, b: { sky: ['#4a2a63', '#a8486f', '#ef7f62', '#ffd08a'], land: ['#9b4d78', '#6d3563', '#43234b'] }, stars: 0, tint: [60, 16, 50, .2], line: 'rgba(96,52,46,.7)' },
  balloon: { kind: 'balloon', a: { sky: ['#2b3d78', '#5870a8', '#b79fb4', '#eec0a0'], land: ['#5d6f8c', '#435673', '#2e3f58'] }, b: { sky: ['#1f63b8', '#4e9fe0', '#ffd98f', '#fff0bf'], land: ['#7fb573', '#569a5a', '#357545'] }, stars: 0, tint: [255, 214, 120, .08], line: 'rgba(255,255,255,.5)' },
  sheep: { kind: 'sheep', a: { sky: ['#3a3772', '#6d619f', '#b795bf', '#ecc7c4'], land: ['#a08fc0', '#8375aa', '#655a8e'] }, b: { sky: ['#17153f', '#332b6c', '#66509a', '#a984bb'], land: ['#75679f', '#574b83', '#3c3466'] }, stars: 1, tint: [26, 18, 66, .3], line: 'rgba(255,255,255,0)' },
  lantern: { kind: 'lantern', a: { sky: ['#274a68', '#56809a', '#a7b3ac', '#f0c79d'], land: ['#4f7488', '#3a5d73', '#27475c'] }, b: { sky: ['#0a1c33', '#12405c', '#2a7481', '#d98f5e'], land: ['#1d4a60', '#123448', '#0a2233'] }, stars: 1, sea: 1, tint: [10, 26, 44, .3], line: 'rgba(255,206,140,0)' },
  butterfly: { kind: 'butterfly', a: { sky: ['#4c7c94', '#86aeb0', '#c9cfb4', '#f1dfb6'], land: ['#86a98e', '#648b74', '#466b58'] }, b: { sky: ['#1f7fa8', '#5fbcc9', '#cfeccb', '#fff3cf'], land: ['#86c58c', '#5aa867', '#3a8450'] }, stars: 0, bloom: 1, tint: [255, 240, 180, .05], line: 'rgba(255,255,255,0)' }
};
const mk = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return [c, c.getContext('2d')]; };

/** 풍경 한 장. hy는 산이 시작되는 높이 */
export function paintScene(W, H, dpr, S, lit, hy) {
  const [c, x] = mk(W * dpr, H * dpr), P = lit ? S.b : S.a, r = rng(41); x.scale(dpr, dpr);
  const q = x.createLinearGradient(0, 0, 0, hy + 30); P.sky.forEach((k, i) => q.addColorStop([0, .42, .8, 1][i], k)); x.fillStyle = q; x.fillRect(0, 0, W, H);
  if (S.stars) for (let i = 0; i < W * hy / (lit ? 620 : 2600); i++) { const y = r() ** 1.4 * hy; x.fillStyle = `rgba(255,250,232,${(lit ? .75 : .35) * (.25 + r() * .75) * (1 - y / hy * .6)})`; x.beginPath(); x.arc(r() * W, y, .35 + r() * (r() < .08 ? 1.5 : .8), 0, TAU); x.fill(); }
  if (S.stars && lit) { // 은하수
    x.save(); x.translate(W * .5, hy * .3); x.rotate(-.32); for (let i = 0; i < 26; i++) { const u = (r() - .5) * W * 1.3, v = (r() - .5) * hy * .16, R = 26 + r() * 54, g = x.createRadialGradient(u, v, 0, u, v, R); g.addColorStop(0, 'rgba(190,200,255,.075)'); g.addColorStop(1, 'rgba(190,200,255,0)'); x.fillStyle = g; x.fillRect(u - R, v - R, R * 2, R * 2); } x.restore();
  } else if (!S.stars) for (let i = 0; i < 5; i++) { // 결 고운 구름 띠
    const y = hy * (.2 + r() * .55), u = r() * W, w = W * (.2 + r() * .35); for (let k = 0; k < 7; k++) { x.fillStyle = `rgba(255,248,236,${lit ? .13 : .07})`; x.beginPath(); x.ellipse(u + (r() - .5) * w, y + (r() - .5) * 9, w * (.14 + r() * .24), 3 + r() * 7, 0, 0, TAU); x.fill(); }
  }
  if (S.sea) {
    x.fillStyle = P.land[0]; ridge(x, W, H, hy, 13, .8, r); const g = x.createLinearGradient(0, hy + 6, 0, H); g.addColorStop(0, P.land[1]); g.addColorStop(1, P.land[2]); x.fillStyle = g; x.fillRect(0, hy + 6, W, H);
    for (let i = 0; i < 150; i++) { const v = r() ** 1.6, y = hy + 8 + v * (H - hy); x.fillStyle = `rgba(255,214,164,${(lit ? .28 : .16) * (1 - v * .6) * r()})`; x.fillRect(r() * W, y, 6 + v * 60 * r(), .8 + v * 1.6); }
  } else P.land.forEach((k, i) => { x.fillStyle = k; ridge(x, W, H, hy + i * (H - hy) * .13, 26 - i * 6, .9 + i * .35, r, S.kind === 'sheep'); });
  if (S.kind === 'star') for (let i = 0; i < 16; i++) { const u = r() * W, y = hy + 16 + r() * 60; x.fillStyle = lit ? '#ffd27a' : '#a98a7c'; x.fillRect(u, y, 2.6, 3.4); if (lit) { x.fillStyle = 'rgba(255,196,96,.18)'; x.beginPath(); x.arc(u + 1.3, y + 1.6, 8, 0, TAU); x.fill(); } }
  if (S.bloom || S.kind === 'balloon') for (let i = 0; i < W / 3; i++) { const v = r(), y = hy + 26 + v * (H - hy); x.fillStyle = lit ? ['#fff3f0', '#ffd454', '#ff8f86', '#c9a2ff'][i % 4] : 'rgba(255,255,255,.22)'; x.beginPath(); x.arc(r() * W, y, 1 + v * 3, 0, TAU); x.fill(); }
  return c;
}
function ridge(x, W, H, y, h, f, r, puffy) {
  const p = [r() * 7, r() * 7, r() * 7]; x.beginPath(); x.moveTo(0, H);
  if (puffy) { x.lineTo(0, y); for (let u = -20; u < W + 40; u += 34) x.arc(u, y + 4 + Math.sin(u * .02 + p[0]) * h * .5, 26 + Math.sin(u * .07 + p[1]) * 6, Math.PI, 0); } else for (let u = 0; u <= W; u += 4) { const v = u / 260 * f; x.lineTo(u, y - h * (.45 * Math.sin(v * 1.7 + p[0]) + .35 * Math.sin(v * 3.9 + p[1]) + .12 * Math.sin(v * 9 + p[2]))); }
  x.lineTo(W, H); x.closePath(); x.fill();
}

/* ---------- 한 음에 하나씩 놓이는 그림 ---------- */
const mix = (a, b, t) => { const f = (s) => [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16)), A = f(a), B = f(b); return `rgb(${A.map((v, i) => Math.round(lerp(v, B[i], t))).join(',')})`; };
const DRAW = {
  star(x, s, k) { const p = (R, r) => { x.beginPath(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 - Math.PI / 2, q = i % 2 ? r : R; x.lineTo(Math.cos(a) * q, Math.sin(a) * q); } x.closePath(); }; x.lineJoin = 'round'; x.fillStyle = x.strokeStyle = mix(HUE[k], '#ffffff', .45); x.lineWidth = s * .12; p(s * .4, s * .19); x.fill(); x.stroke(); x.fillStyle = 'rgba(255,255,255,.75)'; p(s * .22, s * .1); x.fill(); },
  flower(x, s, k) { const c = ['#f2578d', '#f57aa6', '#e8487f', '#f893b8', '#e95f9c', '#f46f86', '#d9579e'][k]; for (let i = 0; i < 5; i++) { x.save(); x.rotate(i * TAU / 5 + .3); const g = x.createLinearGradient(0, 0, 0, -s * .48); g.addColorStop(0, mix(c, '#7a1f52', .3)); g.addColorStop(1, mix(c, '#ffffff', .35)); x.fillStyle = g; x.beginPath(); x.moveTo(0, 0); x.bezierCurveTo(-s * .3, -s * .16, -s * .22, -s * .5, 0, -s * .43); x.bezierCurveTo(s * .22, -s * .5, s * .3, -s * .16, 0, 0); x.fill(); x.restore(); } x.strokeStyle = '#fff0d8'; x.lineWidth = s * .03; for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; x.beginPath(); x.moveTo(0, 0); x.lineTo(Math.cos(a) * s * .17, Math.sin(a) * s * .17); x.stroke(); x.fillStyle = '#ffd95e'; x.beginPath(); x.arc(Math.cos(a) * s * .18, Math.sin(a) * s * .18, s * .035, 0, TAU); x.fill(); } },
  balloon(x, s, k) { const g = x.createRadialGradient(-s * .12, -s * .2, s * .03, 0, -s * .06, s * .42); g.addColorStop(0, mix(HUE[k], '#ffffff', .75)); g.addColorStop(.35, HUE[k]); g.addColorStop(1, mix(HUE[k], '#4a1b4a', .35)); x.strokeStyle = 'rgba(255,255,255,.75)'; x.lineWidth = s * .025; x.beginPath(); x.moveTo(0, s * .3); x.quadraticCurveTo(s * .08, s * .4, 0, s * .5); x.stroke(); x.fillStyle = g; x.beginPath(); x.ellipse(0, -s * .08, s * .3, s * .37, 0, 0, TAU); x.fill(); x.beginPath(); x.moveTo(-s * .05, s * .33); x.lineTo(s * .05, s * .33); x.lineTo(0, s * .26); x.fill(); },
  sheep(x, s, k) { x.strokeStyle = '#3d3550'; x.lineWidth = s * .055; x.lineCap = 'round'; for (const u of [-.17, -.06, .09, .19]) { x.beginPath(); x.moveTo(u * s, s * .14); x.lineTo(u * s, s * .37); x.stroke(); } for (const pass of [0, 1]) { x.fillStyle = pass ? '#fffdf6' : '#cfc4dd'; for (const [u, v, q] of [[-.2, .02, .15], [-.08, -.1, .16], [.08, -.1, .16], [.2, .02, .15], [-.1, .1, .16], [.1, .1, .16], [0, 0, .2]]) { x.beginPath(); x.arc(u * s, v * s + (pass ? -s * .025 : s * .02), q * s * (pass ? .93 : 1), 0, TAU); x.fill(); } } x.fillStyle = HUE[k]; x.beginPath(); x.ellipse(s * .2, s * .02, s * .075, s * .15, -.25, 0, TAU); x.fill(); x.fillStyle = '#4b4160'; x.beginPath(); x.ellipse(s * .31, -s * .09, s * .115, s * .14, .35, 0, TAU); x.fill(); x.beginPath(); x.ellipse(s * .19, -s * .14, s * .08, s * .035, -.5, 0, TAU); x.fill(); x.fillStyle = '#fff'; x.beginPath(); x.arc(s * .34, -s * .11, s * .028, 0, TAU); x.fill(); },
  lantern(x, s, k) { const c = ['#ff7d4a', '#ff9a4d', '#ffc05a', '#ffd978', '#ffb35c', '#ff8e5e', '#ff7a6b'][k], g = x.createRadialGradient(0, s * .14, 0, 0, 0, s * .4); g.addColorStop(0, '#fffbe0'); g.addColorStop(.45, c); g.addColorStop(1, mix(c, '#8a2a1a', .5)); x.fillStyle = g; x.beginPath(); x.moveTo(-s * .2, s * .3); x.bezierCurveTo(-s * .38, -s * .05, -s * .26, -s * .38, 0, -s * .38); x.bezierCurveTo(s * .26, -s * .38, s * .38, -s * .05, s * .2, s * .3); x.closePath(); x.fill(); x.strokeStyle = 'rgba(140,50,20,.4)'; x.lineWidth = s * .02; for (const u of [-.13, 0, .13]) { x.beginPath(); x.moveTo(u * s, s * .3); x.quadraticCurveTo(u * s * 1.7, 0, u * s * .7, -s * .36); x.stroke(); } x.fillStyle = '#7a3a1e'; x.fillRect(-s * .2, s * .29, s * .4, s * .035); },
  butterfly(x, s, k) { const c = HUE[k]; for (const m of [-1, 1]) { x.save(); x.scale(m, 1); let g = x.createRadialGradient(0, 0, 0, 0, 0, s * .5); g.addColorStop(0, mix(c, '#ffffff', .65)); g.addColorStop(.55, c); g.addColorStop(1, mix(c, '#2a1030', .55)); x.fillStyle = g; x.beginPath(); x.moveTo(0, -s * .04); x.bezierCurveTo(s * .12, -s * .45, s * .5, -s * .46, s * .46, -s * .14); x.bezierCurveTo(s * .42, s * .04, s * .14, s * .06, 0, s * .02); x.fill(); x.beginPath(); x.moveTo(0, 0); x.bezierCurveTo(s * .2, s * .04, s * .42, s * .16, s * .3, s * .34); x.bezierCurveTo(s * .2, s * .46, s * .03, s * .3, 0, s * .06); x.fill(); x.fillStyle = 'rgba(255,255,255,.8)'; for (const [u, v, q] of [[.37, -.27, .035], [.4, -.15, .028], [.26, .28, .03]]) { x.beginPath(); x.arc(u * s, v * s, q * s, 0, TAU); x.fill(); } x.strokeStyle = '#3a2a35'; x.lineWidth = s * .022; x.beginPath(); x.moveTo(0, -s * .14); x.quadraticCurveTo(s * .06, -s * .3, s * .12, -s * .32); x.stroke(); x.restore(); } x.fillStyle = '#3a2a35'; x.beginPath(); x.ellipse(0, 0, s * .035, s * .18, 0, 0, TAU); x.fill(); }
};
const cache = new Map();
/** 그림 한 장(넉넉한 여백 포함). 크기는 4px 단위로 묶어 다시 쓴다 */
export function sprite(kind, k, size, dpr) {
  const s = Math.max(8, Math.round(size / 4) * 4), id = `${kind}${k}/${s}/${dpr}`; let c = cache.get(id); if (c) return c;
  const [cv, x] = mk(s * 2 * dpr, s * 2 * dpr); x.scale(dpr, dpr); x.translate(s, s);
  if (kind === 'star' || kind === 'lantern') { const g = x.createRadialGradient(0, 0, 0, 0, 0, s); g.addColorStop(0, kind === 'star' ? 'rgba(255,255,255,.5)' : 'rgba(255,190,96,.55)'); g.addColorStop(.35, kind === 'star' ? 'rgba(190,210,255,.18)' : 'rgba(255,150,60,.2)'); g.addColorStop(1, 'rgba(255,200,140,0)'); x.fillStyle = g; x.fillRect(-s, -s, s * 2, s * 2); }
  DRAW[kind](x, s, k); cv.s = s; cache.set(id, cv); return cv;
}
/** 부드러운 빛 한 점 */
export function glow(color, dpr = 1) { const id = 'glow' + color; let c = cache.get(id); if (c) return c; const [cv, x] = mk(128, 128), g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, color); g.addColorStop(.3, color + '88'); g.addColorStop(1, color + '00'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); cache.set(id, cv); return cv; }

/* ---------- 노래가 끝났을 때 하늘에 떠오르는 것. u는 0에서 1 ---------- */
export function rise(g, S, u, T, x, y0, y1, R, still) {
  if (u <= 0) return; const e = 1 - (1 - clamp(u)) ** 3, y = lerp(y0, y1, e); g.save(); g.translate(x, y); g.globalAlpha = Math.min(1, u * 4);
  if (S.kind === 'balloon' || S.kind === 'butterfly') { // 해
    g.globalCompositeOperation = 'lighter'; const hal = glow('#ffcf6a'); g.globalAlpha = .5 * e; g.drawImage(hal, -R * 4, -R * 4, R * 8, R * 8); g.globalAlpha = .16 * e; g.fillStyle = '#ffe9a8'; for (let i = 0; i < 12; i++) { const a = i / 12 * TAU + (still ? 0 : T * .12), w = .09; g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(a - w) * R * 9, Math.sin(a - w) * R * 9); g.lineTo(Math.cos(a + w) * R * 9, Math.sin(a + w) * R * 9); g.fill(); } g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
    const q = g.createRadialGradient(-R * .3, -R * .3, 0, 0, 0, R); q.addColorStop(0, '#fffbe2'); q.addColorStop(1, '#ffc64a'); g.fillStyle = q; g.beginPath(); g.arc(0, 0, R, 0, TAU); g.fill();
  } else { // 달
    g.globalCompositeOperation = 'lighter'; g.globalAlpha = .5 * e; g.drawImage(glow(S.kind === 'flower' ? '#ffb27a' : '#a9b8ff'), -R * 3.6, -R * 3.6, R * 7.2, R * 7.2); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
    const q = g.createRadialGradient(-R * .35, -R * .35, 0, 0, 0, R * 1.05); q.addColorStop(0, '#fffdf0'); q.addColorStop(1, S.kind === 'flower' ? '#ffd9a0' : '#efe3b6'); g.fillStyle = q; g.beginPath(); g.arc(0, 0, R, 0, TAU); g.fill(); g.fillStyle = 'rgba(176,150,104,.2)'; for (const [a, b, c] of [[.35, -.35, .2], [-.45, .35, .16], [.5, .3, .11], [-.1, -.55, .1]]) { g.beginPath(); g.arc(a * R, b * R, c * R, 0, TAU); g.fill(); }
    if (S.kind === 'sheep' || S.kind === 'star') { g.strokeStyle = '#8a6a48'; g.lineCap = 'round'; g.lineWidth = Math.max(1.6, R * .06); for (const m of [-1, 1]) { g.beginPath(); g.arc(m * R * .33, -R * .02, R * .13, .25, Math.PI - .25); g.stroke(); } g.beginPath(); g.arc(0, R * .22, R * .14, .3, Math.PI - .3); g.stroke(); g.fillStyle = 'rgba(255,140,120,.35)'; for (const m of [-1, 1]) { g.beginPath(); g.arc(m * R * .55, R * .2, R * .13, 0, TAU); g.fill(); } }
  }
  g.restore();
}
