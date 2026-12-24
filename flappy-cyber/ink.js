// 볼펜과 색연필: 모든 선은 조금씩 떨리고, 색은 빗금으로 칠한다
import { rng, clamp, lerp } from '../lib/kit.js';
export const canvas = (w, h) => Object.assign(document.createElement('canvas'), { width: Math.max(1, Math.ceil(w)), height: Math.max(1, Math.ceil(h)) });
export const PAGES = [
  { n: '줄공책', paper: '#fbf8ee', kind: 'ruled', line: '#a9c4e4', pen: '#1f3f94', c: ['#f2b632', '#e0563f', '#6fae5a', '#4f8fd0', '#ee8fa4'], red: '#d8362f' },
  { n: '모눈종이', paper: '#f4f8ee', kind: 'grid', line: '#a8cfae', pen: '#3b3f46', c: ['#f0a13a', '#d94f5c', '#4aa58e', '#5b86c9', '#f0cc48'], red: '#d8362f' },
  { n: '원고지', paper: '#fdf3e4', kind: 'cells', line: '#e79b84', pen: '#4b2c57', c: ['#e8bd3d', '#d5573b', '#6aa7a0', '#8d6cb0', '#7fae4e'], red: '#c02a3c' },
  { n: '검은 도화지', paper: '#26282d', kind: 'dark', line: '#34373e', pen: '#f3efe2', c: ['#ffd84a', '#ff7d63', '#7fd98c', '#74bdf5', '#ff9ec4'], red: '#ff7d63', dark: 1 }
];
export class Pen { // 같은 그림을 씨앗만 바꿔 세 번 그리면 선이 살아 움직인다
  constructor(x, seed, P) { this.x = x; this.R = rng(seed); this.P = P; x.lineCap = 'round'; x.lineJoin = 'round'; }
  j(a = 1.3) { return (this.R() - .5) * 2 * a; }
  path(p, close, w = 2.6, col) { const x = this.x; x.strokeStyle = col || this.P.pen; for (let k = 0; k < 2; k++) { x.lineWidth = k ? w * .45 : w; x.globalAlpha = k ? .5 : .95; x.beginPath(); const n = p.length, q = p.map(([a, b]) => [a + this.j(), b + this.j()]); x.moveTo(...q[0]); for (let i = 1; i < n + (close ? 1 : 0); i++) { const a = q[(i - 1) % n], b = q[i % n], m = [(a[0] + b[0]) / 2 + this.j(1.5), (a[1] + b[1]) / 2 + this.j(1.5)]; x.quadraticCurveTo(...m, ...b); } x.stroke(); } x.globalAlpha = 1; return this; }
  fill(p, col, ang = -.8, gap = 5, solid = 1) { const x = this.x; x.save(); x.beginPath(); p.forEach(([a, b], i) => (i ? x.lineTo(a, b) : x.moveTo(a, b))); x.closePath(); x.clip(); if (solid) { x.fillStyle = this.P.paper; x.fill(); } x.globalAlpha = .28; x.fillStyle = col; x.fill(); x.globalAlpha = .72; x.strokeStyle = col; x.lineWidth = 2.5; let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (const [a, b] of p) { x0 = Math.min(x0, a); x1 = Math.max(x1, a); y0 = Math.min(y0, b); y1 = Math.max(y1, b); } const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, r = Math.hypot(x1 - x0, y1 - y0) / 2 + 4, c = Math.cos(ang), s = Math.sin(ang); x.beginPath(); for (let d = -r; d < r; d += gap * (.8 + this.R() * .4)) { const e = this.j(2); x.moveTo(cx - s * d - c * r, cy + c * d - s * r + e); x.lineTo(cx - s * d + c * r, cy + c * d + s * r - e); } x.stroke(); x.restore(); return this; }
  shape(p, col, w, ang) { return this.fill(p, col, ang).path(p, 1, w); }
  dot(X, Y, r, col) { const x = this.x; x.fillStyle = col || this.P.pen; x.beginPath(); x.arc(X, Y, r, 0, 7); x.fill(); return this; }
  round(X, Y, a, b, n = 14) { return Array.from({ length: n }, (_, i) => [X + Math.cos(i / n * 6.283) * a, Y + Math.sin(i / n * 6.283) * b]); }
}
const box = (a, b, c, d) => [[a, b], [c, b], [c, d], [a, d]];
/* 그림은 폭 100, 끝(틈 쪽)이 y=0. body=[끝부분 반폭, 끝부분 길이, 몸통 반폭] 으로 부딪힘을 잰다 */
export const UP = { // 아래에서 솟는 것
  pencil: { b: [18, 34, 32], d(p, h, C) { const c = C[0]; p.fill([[50, 2], [82, 58], [18, 58]], '#e9cfa0').shape([[50, 2], [60, 20], [40, 20]], p.P.pen); p.path([[50, 2], [82, 58], [18, 58]], 1); p.shape([[18, 58], [28, 52], [39, 58], [50, 52], [61, 58], [72, 52], [82, 58], [82, h], [18, h]], c); p.path([[39, 60], [39, h]], 0, 1.8).path([[61, 60], [61, h]], 0, 1.8); } },
  giraffe: { b: [30, 58, 19], d(p, h, C) { const s = '#c07a34', n = [[38, 50], [66, 44], [69, h], [33, h]]; p.shape(n, C[0]); for (let y = 78; y < h; y += 34) { p.shape(p.round(44 + (y % 68 ? 12 : 0), y, 7, 9, 7), s, 1.6); } p.shape([[24, 30], [30, 14], [56, 10], [76, 18], [78, 44], [60, 56], [36, 52], [22, 44]], C[0]); p.path([[52, 11], [50, 1]]).path([[66, 13], [68, 2]]).dot(50, 1, 4, s).dot(68, 2, 4, s); p.shape([[76, 22], [92, 16], [84, 30]], C[0]); p.dot(52, 26, 3.4).path([[26, 42], [34, 46], [42, 42]], 0, 2).dot(27, 34, 1.6); } },
  books: { b: [34, 24, 40], d(p, h, C) { let y = 2, i = 0; while (y < h) { const t = 24 + (i * 7) % 13, o = [0, 6, -5, 4, -7][i % 5]; p.shape(box(12 + o, y, 88 + o, y + t), C[i % 5]); p.path([[22 + o, y + 2], [22 + o, y + t - 2]], 0, 1.8).path([[78 + o, y + 2], [78 + o, y + t - 2]], 0, 1.8).path([[36 + o, y + t / 2], [64 + o, y + t / 2]], 0, 1.8); y += t; i++; } } },
  flower: { b: [38, 78, 12], d(p, h, C) { p.path([[50, 70], [46, h * .5 + 40], [52, h]], 0, 7, C[2]).path([[50, 70], [46, h * .5 + 40], [52, h]], 0, 1.8); for (let y = 130; y < h - 10; y += 90) { const s = (y / 90) & 1 ? 1 : -1; p.shape([[50, y], [50 + s * 18, y - 18], [50 + s * 34, y - 14], [50 + s * 20, y + 4]], C[2], 2); } for (let i = 0; i < 11; i++) { const a = i / 11 * 6.283; p.shape(p.round(50 + Math.cos(a) * 25, 40 + Math.sin(a) * 25, 12, 12, 8), C[0], 1.8); } p.shape(p.round(50, 40, 18, 18), '#a9672c'); p.dot(44, 37, 2.4).dot(56, 37, 2.4).path([[43, 45], [50, 50], [57, 45]], 0, 2.2); } },
  tower: { b: [22, 50, 40], d(p, h, C) { p.path([[50, 0], [50, 22]]).shape([[50, 18], [74, 50], [26, 50]], C[1]); p.shape(box(12, 50, 88, h), C[3]); for (let y = 64; y < h - 10; y += 36) for (const X of [22, 43, 64]) p.shape(box(X, y, X + 14, y + 20), (y + X) % 3 ? C[0] : p.P.paper, 1.7); } },
  rocket: { b: [22, 60, 34], d(p, h, C) { p.shape([[50, 1], [72, 34], [76, 70], [76, h], [24, h], [24, 70], [28, 34]], p.P.dark ? '#aeb6c4' : '#dfe4ea'); p.shape([[50, 1], [70, 32], [30, 32]], C[1]); for (let y = 66; y < h - 20; y += 74) { p.shape(p.round(50, y, 13, 13), C[3]); p.path([[42, y + 3], [48, y - 6]], 0, 1.8); } p.path([[24, 96], [76, 96]], 0, 2).path([[24, 104], [76, 104]], 0, 2); } }
};
export const DOWN = { // 위에서 내려오는 것 (끝이 y=0, 위로 -h)
  pencil: { b: [18, 34, 32], d(p, h, C) { const x = p.x; x.save(); x.scale(1, -1); UP.pencil.d(p, h, [C[2]]); x.restore(); } },
  ruler: { b: [32, 10, 32], d(p, h, C) { p.shape(box(18, -h, 82, -2), C[4]); for (let y = -8, i = 0; y > -h; y -= 9, i++) p.path([[18, y], [18 + (i % 5 ? 10 : 20), y]], 0, 1.7); p.shape(p.round(56, -24, 8, 8), p.P.paper, 2); } },
  lamp: { b: [34, 46, 5], d(p, h, C) { p.path([[50, -50], [50, -h]], 0, 3); p.shape([[36, -52], [64, -52], [84, -20], [16, -20]], C[1]); p.shape(p.round(50, -13, 12, 11), C[0]); for (const a of [-1, 0, 1]) p.path([[50 + a * 18, -4], [50 + a * 24, 4]], 0, 1.8); } },
  spider: { b: [26, 54, 4], d(p, h, C) { p.path([[50, -48], [50, -h]], 0, 1.8); for (const s of [-1, 1]) for (let i = 0; i < 4; i++) p.path([[50 + s * 12, -26 - i * 4], [50 + s * (30 + i), -44 + i * 11], [50 + s * (24 + i * 3), -22 + i * 7]], 0, 2.2); p.shape(p.round(50, -28, 20, 20), C[3]); p.shape(p.round(43, -26, 5.4, 6), '#fff', 1.6).shape(p.round(57, -26, 5.4, 6), '#fff', 1.6).dot(44, -24, 2.2, '#222').dot(56, -24, 2.2, '#222').path([[44, -15], [50, -12], [56, -15]], 0, 2); } },
  vine: { b: [30, 44, 14], d(p, h, C) { const w = []; for (let y = -40; y > -h; y -= 22) w.push([50 + Math.sin(y * .05) * 8, y]); w.push([50, -h]); p.path(w, 0, 6, C[2]).path(w, 0, 1.6); for (let i = 1; i < w.length - 1; i++) { const s = i & 1 ? 1 : -1, [X, Y] = w[i]; p.shape([[X, Y], [X + s * 14, Y - 11], [X + s * 24, Y - 2], [X + s * 13, Y + 6]], C[2], 1.8); } p.shape([[50, -42], [68, -44], [80, -26], [70, -6], [50, -2], [30, -6], [20, -26], [32, -44]], C[0]); p.path([[50, -42], [40, -22], [50, -3]], 0, 1.8).path([[50, -42], [62, -22], [50, -3]], 0, 1.8); } },
  cloud: { b: [44, 40, 10], d(p, h, C) { p.path([[50, -44], [50, -h]], 0, 1.8); p.shape([[14, -10], [10, -26], [26, -38], [38, -50], [58, -50], [70, -38], [88, -34], [92, -16], [80, -4], [28, -3]], p.P.dark ? '#c9d3e2' : '#dce8f5'); p.dot(42, -24, 2.6).dot(60, -24, 2.6).path([[46, -14], [51, -17], [56, -14]], 0, 2); p.shape(p.round(33, -18, 5, 3, 7), C[4], 1).shape(p.round(69, -18, 5, 3, 7), C[4], 1); } }
};
export const SETS = [[['pencil', 'ruler'], ['books', 'lamp'], ['giraffe', 'cloud'], ['pencil', 'pencil']], [['tower', 'ruler'], ['books', 'spider'], ['tower', 'cloud'], ['pencil', 'lamp']], [['flower', 'vine'], ['giraffe', 'vine'], ['books', 'lamp'], ['flower', 'spider']], [['rocket', 'cloud'], ['tower', 'lamp'], ['flower', 'spider'], ['rocket', 'pencil']]];
export function sprite(def, h, seed, P, sc, up) { const pad = 8; return [0, 1, 2].map((k) => { const cv = canvas((100 + pad * 2) * sc, (h + pad * 2) * sc), x = cv.getContext('2d'); x.scale(sc, sc); x.translate(pad, up ? pad : h + pad); def.d(new Pen(x, seed * 7 + k * 131, P), h + pad, P.c); return cv; }); }
/* 종이 무늬 한 폭 (가로로 이어진다) */
export function paper(P, h, sc) {
  const w = 480, cv = canvas(w * sc, h * sc), x = cv.getContext('2d'), R = rng(9); x.scale(sc, sc); x.fillStyle = P.paper; x.fillRect(0, 0, w, h); for (let i = 0; i < w * h / 60; i++) { x.fillStyle = R() > .5 ? 'rgba(255,255,255,.12)' : P.dark ? 'rgba(0,0,0,.12)' : 'rgba(110,90,50,.05)'; x.fillRect(R() * w, R() * h, 1 + R() * 2, 1); } x.strokeStyle = P.line; x.lineWidth = 1.2;
  if (P.kind === 'ruled') for (let y = 74; y < h; y += 34) { x.beginPath(); x.moveTo(0, y); x.lineTo(w, y); x.stroke(); }
  else if (P.kind === 'grid') for (let i = 0; i <= Math.max(w, h) / 12; i++) { x.globalAlpha = i % 5 ? .35 : .85; x.beginPath(); if (i * 12 < w) { x.moveTo(i * 12 + .5, 0); x.lineTo(i * 12 + .5, h); } x.moveTo(0, i * 12 + 6); x.lineTo(w, i * 12 + 6); x.stroke(); }
  else if (P.kind === 'cells') for (let y = 62; y < h; y += 46) { for (let i = 0; i < 12; i++) x.strokeRect(i * 40 + .5, y, 40, 34); x.beginPath(); x.moveTo(0, y - 6); x.lineTo(w, y - 6); x.stroke(); }
  else for (let i = 0; i < 500; i++) { x.globalAlpha = .4; x.strokeStyle = i & 1 ? '#3b3e46' : '#1c1e22'; const X = R() * w, Y = R() * h, a = R() * 6; x.beginPath(); x.moveTo(X, Y); x.lineTo(X + Math.cos(a) * 5, Y + Math.sin(a) * 5); x.stroke(); }
  x.globalAlpha = 1; return cv;
}
export const DOODLE = [ // 배경 낙서
  (p) => { p.path(p.round(0, 0, 26, 26), 1, 2); for (let i = 0; i < 9; i++) { const a = i * .7; p.path([[Math.cos(a) * 34, Math.sin(a) * 34], [Math.cos(a) * 46, Math.sin(a) * 46]], 0, 2); } },
  (p) => p.path([[-40, 10], [-34, -8], [-14, -12], [0, -26], [22, -16], [40, -8], [42, 12], [-40, 12]], 1, 2),
  (p) => { p.path(p.round(0, 0, 22, 20), 1, 2).path([[-16, -14], [-20, -32], [-4, -20]], 0, 2).path([[16, -14], [20, -32], [4, -20]], 0, 2).dot(-8, -2, 2).dot(8, -2, 2).path([[-6, 6], [0, 9], [6, 6]], 0, 1.8); for (const s of [-1, 1]) for (const k of [0, 5]) p.path([[s * 14, 3 + k], [s * 32, 1 + k * 1.6]], 0, 1.4); },
  (p) => { const s = []; for (let i = 0; i < 26; i++) s.push([Math.cos(i * .6) * i * 1.2, Math.sin(i * .6) * i * 1.2]); p.path(s, 0, 2); },
  (p) => { p.path([[-30, 20], [-30, -6], [0, -30], [30, -6], [30, 20]], 1, 2).path([[-7, 20], [-7, 2], [7, 2], [7, 20]], 0, 2); },
  (p) => { const q = []; for (let i = 0; i < 10; i++) { const a = i * .628 - 1.57, r = i & 1 ? 10 : 25; q.push([Math.cos(a) * r, Math.sin(a) * r]); } p.path(q, 1, 2); }
];
/* 살아난 낙서: 같은 그림에 색연필을 칠하고 얼굴을 그려 준다 */
const face = (p, x = 0, y = 0) => { const c = '#26304a'; p.dot(x - 8, y - 3, 2.8, c).dot(x + 8, y - 3, 2.8, c).path([[x - 7, y + 5], [x, y + 11], [x + 7, y + 5]], 0, 2.4, c); };
export const ALIVE = [
  (p, C) => { for (let i = 0; i < 9; i++) { const a = i * .7; p.path([[Math.cos(a) * 34, Math.sin(a) * 34], [Math.cos(a) * 47, Math.sin(a) * 47]], 0, 5, C[0]); } p.shape(p.round(0, 0, 27, 27), C[0]); face(p); },
  (p, C) => { p.shape([[-40, 10], [-34, -8], [-14, -12], [0, -26], [22, -16], [40, -8], [42, 12], [-40, 12]], C[3]); face(p, 2, -3); },
  (p, C) => { p.shape([[-16, -10], [-20, -34], [-2, -18]], C[1]).shape([[16, -10], [20, -34], [2, -18]], C[1]).shape(p.round(0, 0, 24, 21), C[1]); face(p); for (const s of [-1, 1]) for (const k of [0, 5]) p.path([[s * 16, 3 + k], [s * 36, 1 + k * 1.6]], 0, 1.6); },
  (p, C) => { p.shape([[-34, 24], [-36, 10], [-18, 6], [22, 8], [38, -14], [44, -8], [34, 24]], C[2]); p.shape(p.round(2, -4, 26, 24), C[4]); const s = []; for (let i = 0; i < 20; i++) s.push([2 + Math.cos(i * .6) * i * 1.05, -4 + Math.sin(i * .6) * i]); p.path(s, 0, 2.2); p.dot(38, -2, 2.6, '#26304a'); },
  (p, C) => { p.shape([[-30, 22], [-30, -6], [30, -6], [30, 22]], C[0]).shape([[-38, -4], [0, -34], [38, -4]], C[1]); face(p, 0, 6); },
  (p, C) => { const q = []; for (let i = 0; i < 10; i++) { const a = i * .628 - 1.57, r = i & 1 ? 16 : 36; q.push([Math.cos(a) * r, Math.sin(a) * r]); } p.shape(q, C[0]); face(p, 0, 0); }
];
/* 접은 종이비행기. 기준점 가운데, 오른쪽을 본다 */
export function plane(x, roll, crumple, tape) {
  const t = roll * 9, q = (a, b, k = 1) => [a + (crumple ? Math.sin(a * 9 + b) * crumple * 9 * k : 0), b + (crumple ? Math.cos(b * 7 + a) * crumple * 9 * k : 0)], P = (p, f) => { x.beginPath(); p.forEach((v, i) => (i ? x.lineTo(...v) : x.moveTo(...v))); x.closePath(); x.fillStyle = f; x.fill(); }, nose = q(34, 2, .4), tail = q(-24, 5);
  P([nose, q(-30, -17 - t), q(-20, -1)], '#c2cad8'); P([nose, tail, q(-17, 17)], '#8793ab'); P([nose, tail, q(-19, 13)], '#a9b4c8'); P([nose, q(-27, 6 + t * .7), q(-20, -2), tail], '#ffffff'); P([nose, q(-34, -9 - t * .4), q(-20, 1)], '#fdfdfb');
  x.strokeStyle = 'rgba(110,150,205,.6)'; x.lineWidth = 1; for (const k of [.3, .55, .8]) { x.beginPath(); x.moveTo(lerp(34, -34, k), lerp(2, -9 - t * .4, k)); x.lineTo(lerp(34, -20, k), lerp(2, 1, k)); x.stroke(); } x.strokeStyle = 'rgba(58,68,100,.75)'; x.lineJoin = 'round'; x.lineWidth = 1.3; x.beginPath(); x.moveTo(...nose); x.lineTo(...q(-20, 1)); x.moveTo(...nose); x.lineTo(...q(-34, -9 - t * .4)); x.lineTo(...q(-20, 1)); x.lineTo(...q(-27, 6 + t * .7)); x.closePath(); x.stroke(); if (tape) { x.fillStyle = 'rgba(240,205,120,.85)'; x.save(); x.translate(4, 1); x.rotate(-.7); x.fillRect(-9, -3.5, 18, 7); x.restore(); }
}
export function sticker(x, r, c) { const path = (R) => { x.beginPath(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 - Math.PI / 2, q = i & 1 ? R * .5 : R; x.lineTo(Math.cos(a) * q, Math.sin(a) * q); } x.closePath(); }; x.lineJoin = 'round'; x.fillStyle = 'rgba(40,30,10,.25)'; x.save(); x.translate(2, 3); path(r + 3); x.fill(); x.restore(); path(r); x.strokeStyle = '#fff'; x.lineWidth = 6; x.stroke(); const g = x.createLinearGradient(-r, -r, r, r); g.addColorStop(0, '#fff3a8'); g.addColorStop(.45, c || '#f6b91f'); g.addColorStop(1, '#d98a0e'); x.fillStyle = g; x.fill(); }
