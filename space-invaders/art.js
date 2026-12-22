// 과슈로 그린 듯한 벌레·연못·개구리
import { rng, clamp, lerp } from '../lib/kit.js';
export const canvas = (w, h) => Object.assign(document.createElement('canvas'), { width: Math.max(1, Math.ceil(w)), height: Math.max(1, Math.ceil(h)) });
const T = Math.PI * 2;
export const ell = (x, X, Y, a, b, r = 0, f) => { x.beginPath(); x.ellipse(X, Y, a, b, r, 0, T); if (f) { x.fillStyle = f; x.fill(); } };
const eyes = (x, X, Y, r, look = 0) => { for (const s of [-1, 1]) { ell(x, X + s * r * 1.05, Y, r, r * 1.08, 0, '#fdf6df'); ell(x, X + s * r * 1.05 + look, Y + r * .28, r * .5, r * .56, 0, '#14222a'); ell(x, X + s * r * 1.05 + look - r * .16, Y + r * .1, r * .16, r * .16, 0, '#fff'); } };
const CACHE = {}; export const BUG = 56; let ss = 2;
export function setSprite(s) { ss = s; for (const k in CACHE) delete CACHE[k]; }
/* kind: m 모기, b 나방, k 풍뎅이. f: 날갯짓 0·1·2 */
export function bug(kind, f) {
  const key = kind + f; if (CACHE[key]) return CACHE[key]; const cv = (CACHE[key] = canvas(BUG * ss, BUG * ss)), x = cv.getContext('2d'), u = [-.5, .05, .5][f]; x.scale(ss, ss); x.translate(BUG / 2, BUG / 2); x.lineCap = 'round';
  if (kind === 'm') {
    for (const s of [-1, 1]) { x.save(); x.scale(s, 1); x.rotate(-u * .75); ell(x, 13, -7, 12, 4.6, -.35, 'rgba(214,240,240,.62)'); ell(x, 11, -7.6, 8, 2.2, -.35, 'rgba(255,255,255,.5)'); x.restore(); }
    x.strokeStyle = '#c8d2d8'; x.lineWidth = 1.5; for (const s of [-1, 1]) for (const [a, b, c, d] of [[8, 5, 12, 15], [6, 9, 7, 20], [11, 1, 18, 9]]) { x.beginPath(); x.moveTo(s * 2, 1); x.quadraticCurveTo(s * a, b - 5, s * c, d - u * 2); x.stroke(); }
    x.save(); ell(x, 0, 6, 4.2, 10, 0, '#8d93a8'); x.clip(); x.fillStyle = '#f3efe6'; for (let i = 0; i < 4; i++) x.fillRect(-6, 1.5 + i * 4.2, 12, 1.7); x.restore();
    ell(x, 0, -4, 6, 5.6, 0, '#a3a9bd'); ell(x, 0, -9.5, 6.6, 5.6, 0, '#b8bdce'); x.strokeStyle = '#ff9f80'; x.lineWidth = 1.8; x.beginPath(); x.moveTo(0, -7); x.lineTo(0, 4); x.stroke(); eyes(x, 0, -11.5, 3.9);
    x.strokeStyle = '#dfe4ea'; x.lineWidth = 1.2; for (const s of [-1, 1]) { x.beginPath(); x.moveTo(s * 2, -15); x.quadraticCurveTo(s * 4, -20, s * 9, -20); x.stroke(); }
  } else if (kind === 'b') {
    const w = [.62, .88, 1][f]; for (const s of [-1, 1]) { x.save(); x.scale(s * w, 1);
      x.beginPath(); x.moveTo(1, 0); x.quadraticCurveTo(10, 3, 16, 14); x.quadraticCurveTo(9, 21, 2, 9); x.fillStyle = '#d99a52'; x.fill(); ell(x, 9, 11, 3, 3, 0, '#7b4526'); ell(x, 9, 11, 1.4, 1.4, 0, '#ffe7b0');
      x.beginPath(); x.moveTo(1, -4); x.quadraticCurveTo(12, -20, 25, -15); x.quadraticCurveTo(25, 0, 12, 6); x.quadraticCurveTo(4, 6, 1, 2); x.fillStyle = '#f2cd8c'; x.fill(); x.strokeStyle = '#a9672f'; x.lineWidth = 1.6; x.beginPath(); x.moveTo(22, -14); x.quadraticCurveTo(20, -2, 11, 4); x.stroke(); ell(x, 14, -7, 4, 4, 0, '#a9672f'); ell(x, 14, -7, 2, 2, 0, '#fff0c9'); x.restore(); }
    ell(x, 0, 3, 5, 10, 0, '#8a5a35'); for (let i = 0; i < 4; i++) ell(x, 0, 3 + i * 3, 4.6 - i * .6, 1, 0, '#c78f56'); ell(x, 0, -8, 6.6, 6, 0, '#f6e2bd'); eyes(x, 0, -9.5, 3.6); x.strokeStyle = '#f6e2bd'; x.lineWidth = 1.6; for (const s of [-1, 1]) { x.beginPath(); x.moveTo(s * 2, -14); x.quadraticCurveTo(s * 5, -21, s * 12, -21); x.stroke(); for (let i = 0; i < 3; i++) { x.beginPath(); x.moveTo(s * (5 + i * 2.4), -18.5 - i * .7); x.lineTo(s * (6 + i * 2.4), -15.5 - i); x.stroke(); } }
  } else {
    for (const s of [-1, 1]) { x.save(); x.scale(s, 1); x.rotate(-u * .5); ell(x, 15, 1, 11, 5, .2, 'rgba(220,244,236,.55)'); x.restore(); x.save(); x.translate(s * 3, -5); x.rotate(-s * (.42 + u * .16)); x.beginPath(); x.ellipse(s * 5, 9, 8.5, 14, -s * .1, 0, T); const g = x.createLinearGradient(-8, -4, 12, 20); g.addColorStop(0, '#9fe3b4'); g.addColorStop(.5, '#2f9e80'); g.addColorStop(1, '#17594f'); x.fillStyle = g; x.fill(); ell(x, s * 3, 3, 2, 5, s * .2, 'rgba(255,255,255,.45)'); x.restore(); }
    ell(x, 0, 5, 5, 10, 0, '#2a3a3a'); ell(x, 0, -8, 10, 7, 0, '#2f8f78'); ell(x, 0, -13, 7, 5.5, 0, '#e06a4a'); eyes(x, 0, -14, 3.7); x.strokeStyle = '#ffb08a'; x.lineWidth = 1.7; for (const s of [-1, 1]) { x.beginPath(); x.moveTo(s * 4, -18); x.lineTo(s * 9, -22); x.stroke(); ell(x, s * 10, -22.5, 2, 1.6, 0, '#ffb08a'); }
  }
  return cv;
}
/* 긴꼬리 달나방 */
export function luna(x, flap, hurt, spots, t) {
  const w = lerp(.42, 1, flap);
  for (const s of [-1, 1]) { x.save(); x.scale(s * w, 1);
    const g = x.createLinearGradient(0, -40, 60, 150); g.addColorStop(0, '#d8f0c0'); g.addColorStop(.6, '#a5d8b4'); g.addColorStop(1, '#6fb7a4'); x.fillStyle = g;
    x.beginPath(); x.moveTo(6, 6); x.quadraticCurveTo(66, 18, 62, 54); x.quadraticCurveTo(50, 84, 58 + Math.sin(t * 3) * 6, 138); x.quadraticCurveTo(44 + Math.sin(t * 3) * 6, 142, 36, 92); x.quadraticCurveTo(18, 62, 4, 40); x.fill();
    x.beginPath(); x.moveTo(4, -14); x.bezierCurveTo(40, -76, 96, -72, 122, -58); x.bezierCurveTo(108, -34, 104, 0, 84, 28); x.bezierCurveTo(52, 36, 22, 26, 4, 18); x.fill();
    x.strokeStyle = '#8f4a5c'; x.lineWidth = 5; x.lineCap = 'round'; x.beginPath(); x.moveTo(6, -18); x.bezierCurveTo(40, -78, 96, -74, 121, -59); x.stroke(); x.strokeStyle = 'rgba(255,255,240,.55)'; x.lineWidth = 1.2; for (const [a, b] of [[104, -34], [98, -6], [82, 20], [54, 28]]) { x.beginPath(); x.moveTo(8, -4); x.quadraticCurveTo(a * .5, b * .7 - 8, a, b); x.stroke(); }
    x.restore(); }
  for (const p of spots) { const X = p.x * w, live = p.hp > 0; ell(x, X, p.y, 11, 11, 0, live ? '#f7e6a0' : 'rgba(120,150,130,.6)'); if (live) { ell(x, X, p.y, 7.4, 7.4, 0, p.hit > 0 ? '#fff' : '#c3485a'); ell(x, X, p.y, 3.4, 3.4, 0, '#2a1820'); ell(x, X - 2.6, p.y - 2.6, 1.8, 1.8, 0, '#fff'); } }
  ell(x, 0, 12, 13, 34, 0, '#fbf3de'); for (let i = 0; i < 5; i++) ell(x, 0, 8 + i * 8, 11.5 - i * 1.4, 2, 0, '#e2d3b4'); ell(x, 0, -24, 16, 13, 0, '#fffaf0'); eyes(x, 0, -27, 7.4); if (hurt > 0) { x.globalAlpha = hurt * .6; ell(x, 0, 0, 24, 44, 0, '#fff'); x.globalAlpha = 1; }
  x.strokeStyle = '#e6b765'; x.lineWidth = 2.4; for (const s of [-1, 1]) { x.beginPath(); x.moveTo(s * 6, -36); x.quadraticCurveTo(s * 14, -54, s * 34, -52); x.stroke(); for (let i = 0; i < 5; i++) { x.beginPath(); x.moveTo(s * (12 + i * 5), -47 - i); x.lineTo(s * (15 + i * 5), -38 - i); x.stroke(); } }
}
/* 앞을 보고 앉은 개구리. open 입 0~1, puff 울음주머니 */
export function frog(x, { open = 0, puff = 0, lean = 0, look = 0, blink = 0, lookY = -1 }) {
  x.save(); x.transform(1, 0, -lean * .16, 1, 0, 0); const sq = 1 - open * .06; x.scale(1 / sq, sq);
  for (const s of [-1, 1]) { ell(x, s * 24, -8, 13, 9, s * .5, '#3f7d3a'); ell(x, s * 27, -2, 14, 4.5, 0, '#5aa148'); for (let i = 0; i < 3; i++) ell(x, s * (22 + i * 7), 1, 3.4, 2.4, 0, '#7cc25c'); }
  const g = x.createLinearGradient(-20, -50, 20, 2); g.addColorStop(0, '#9bd968'); g.addColorStop(.55, '#5fae4c'); g.addColorStop(1, '#3c7c3c'); x.beginPath(); x.moveTo(-26, -6); x.bezierCurveTo(-34, -30, -28, -48, 0, -48); x.bezierCurveTo(28, -48, 34, -30, 26, -6); x.quadraticCurveTo(0, 6, -26, -6); x.fillStyle = g; x.fill();
  ell(x, 0, -12, 18 + puff * 6, 12 + puff * 6, 0, '#eef0bf'); for (const [a, b, r] of [[-19, -37, 3], [18, -35, 2.6], [-12, -43, 2]]) ell(x, a, b, r, r * .8, 0, '#3f8a3c');
  for (const s of [-1, 1]) { ell(x, s * 15, -49, 11.5, 11.5, 0, '#76c057'); ell(x, s * 15, -50, 8.6, 8.8 * (1 - blink), 0, '#fffbe6'); if (blink < .6) { ell(x, s * 15 + look * 3.2, -50 + lookY * 3.2, 4.6, 5, 0, '#1a2a1e'); ell(x, s * 15 + look * 3.2 - 1.6, -52 + lookY * 3.2, 1.5, 1.5, 0, '#fff'); } }
  if (open > .02) { x.beginPath(); x.ellipse(0, -33, 15, 3 + open * 9, 0, 0, T); x.fillStyle = '#7a2436'; x.fill(); x.strokeStyle = '#2f6a33'; x.lineWidth = 2; x.stroke(); } else { x.strokeStyle = '#2f6a33'; x.lineWidth = 2.4; x.lineCap = 'round'; x.beginPath(); x.moveTo(-18, -34); x.quadraticCurveTo(0, -24, 18, -34); x.stroke(); }
  for (const s of [-1, 1]) { ell(x, s * 21, -29, 4.4, 2.6, 0, 'rgba(240,130,110,.55)'); ell(x, s * 12, 0, 8, 5, s * .2, '#6fb953'); for (let i = -1; i < 2; i++) ell(x, s * 12 + i * 5, 3.6, 3, 2.2, 0, '#8fd06a'); }
  x.restore();
}
export const lotus = (off) => `<svg viewBox="0 0 28 28" class="${off ? 'off' : ''}" aria-hidden="true"><g fill="#f6a9b4"><ellipse cx="7" cy="16" rx="4" ry="8" transform="rotate(-48 7 16)"/><ellipse cx="21" cy="16" rx="4" ry="8" transform="rotate(48 21 16)"/></g><g fill="#fbc9cf"><ellipse cx="10" cy="14" rx="4" ry="9" transform="rotate(-20 10 14)"/><ellipse cx="18" cy="14" rx="4" ry="9" transform="rotate(20 18 14)"/></g><ellipse cx="14" cy="13" rx="4" ry="9.5" fill="#ffe3e3"/></svg>`;
/* 밤 여덟 시부터 동틀 때까지 */
export const HOURS = [
  { n: '저녁 여덟 시', sky: ['#1a3f5c', '#3f7f85', '#f2a86b'], far: '#2d5f69', near: '#163b44', water: ['#c98a62', '#1c4c58', '#0f2f3b'], moon: [.74, .2, '#ffe9bf'], star: .35 },
  { n: '밤 열 시', sky: ['#0e2740', '#1d5361', '#6f9d8a'], far: '#1c4a52', near: '#0d2c36', water: ['#4f8078', '#123c48', '#0a2530'], moon: [.6, .15, '#fff1cf'], star: .8 },
  { n: '자정', sky: ['#081722', '#0f3743', '#2f7168'], far: '#123a40', near: '#081f28', water: ['#27605b', '#0b2c36', '#061a22'], moon: [.42, .12, '#fff8e2'], star: 1 },
  { n: '새벽 두 시', sky: ['#0a1a30', '#17405a', '#47808a'], far: '#17404f', near: '#0a2432', water: ['#3b6f7a', '#0f3347', '#081e2c'], moon: [.27, .17, '#f1f4e6'], star: .9 },
  { n: '새벽 네 시', sky: ['#17304f', '#47748a', '#d7a88c'], far: '#355c6d', near: '#183846', water: ['#b88f7f', '#26505f', '#122f3d'], moon: [.17, .28, '#f7e6cf'], star: .4 },
  { n: '동틀 녘', sky: ['#2f5b78', '#96b7ad', '#ffd694'], far: '#5d8585', near: '#274e50', water: ['#e8bd85', '#4b7c7c', '#204a4e'], moon: [.1, .4, '#fff0d8'], star: .06 }
];
export function scene(P, w, h, d, hy) { // hy: 물가 높이(px)
  const cv = canvas(w * d, h * d), x = cv.getContext('2d'), R = rng(7); x.scale(d, d); const u = Math.max(w * .6, h) / 800;
  const g = x.createLinearGradient(0, 0, 0, hy); g.addColorStop(0, P.sky[0]); g.addColorStop(.62, P.sky[1]); g.addColorStop(1, P.sky[2]); x.fillStyle = g; x.fillRect(0, 0, w, hy + 2);
  for (let i = 0; i < 240; i++) { const X = R() * w, Y = R() ** 1.4 * hy * .8, r = .5 + R() ** 4 * 1.7; x.globalAlpha = P.star * (.25 + R() * .75); ell(x, X, Y, r, r, 0, R() > .8 ? '#ffe2b0' : '#f2fbff'); } x.globalAlpha = 1;
  const mx = P.moon[0] * w, my = P.moon[1] * h, mr = 46 * u; const mg = x.createRadialGradient(mx, my, mr * .8, mx, my, mr * 6); mg.addColorStop(0, P.moon[2] + '66'); mg.addColorStop(.3, P.moon[2] + '1f'); mg.addColorStop(1, P.moon[2] + '00'); x.fillStyle = mg; x.fillRect(0, 0, w, hy); ell(x, mx, my, mr, mr, 0, P.moon[2]); x.save(); x.globalAlpha = .16; for (const [a, b, r] of [[-.3, -.2, .26], [.2, .1, .3], [-.1, .45, .2], [.45, -.35, .14]]) ell(x, mx + a * mr, my + b * mr, r * mr, r * mr * .85, 0, '#8d8a78'); x.restore();
  for (let i = 0; i < 5; i++) { const Y = hy * (.3 + i * .12), X = R() * w; x.globalAlpha = .1; for (let k = 0; k < 6; k++) ell(x, X + (k - 3) * 60 * u, Y + Math.sin(k * 2.1) * 5, 80 * u, 7 * u, 0, P.sky[2]); } x.globalAlpha = 1;
  const hill = (base, amp, col, s) => { x.fillStyle = col; x.beginPath(); x.moveTo(0, hy + 2); for (let X = 0; X <= w + 8; X += 8) { const q = X / (260 * u); x.lineTo(X, hy - base * u - amp * u * (Math.sin(q + s) * .5 + Math.sin(q * 2.3 + s * 2) * .24 + Math.sin(q * 5.1 + s) * .07 + .5)); } x.lineTo(w, hy + 2); x.fill(); };
  hill(34, 76, P.far + 'aa', 1); hill(14, 56, P.far, 3.4); x.fillStyle = P.near; for (let X = -10; X < w + 20; X += 9 + R() * 12) { const r = (9 + R() * 17) * u; x.beginPath(); x.arc(X, hy - r * .5, r, 0, T); x.fill(); }
  // 멀리 불 켜진 집
  const hx = w * .86; x.fillStyle = P.near; x.fillRect(hx - 26 * u, hy - 32 * u, 52 * u, 26 * u); x.beginPath(); x.moveTo(hx - 38 * u, hy - 30 * u); x.quadraticCurveTo(hx, hy - 58 * u, hx + 38 * u, hy - 30 * u); x.fill(); x.fillStyle = '#ffcf70'; x.fillRect(hx - 15 * u, hy - 25 * u, 12 * u, 14 * u); x.fillRect(hx + 4 * u, hy - 25 * u, 12 * u, 14 * u);
  const wg = x.createLinearGradient(0, hy, 0, h); wg.addColorStop(0, P.water[0]); wg.addColorStop(.22, P.water[1]); wg.addColorStop(1, P.water[2]); x.fillStyle = wg; x.fillRect(0, hy, w, h - hy); for (let i = 0; i < 60; i++) { const Y = hy + R() ** 1.6 * (h - hy), s = .4 + (Y - hy) / (h - hy); x.globalAlpha = .1 + R() * .12; ell(x, R() * w, Y, (30 + R() * 70) * s * u, 1.5 * s * u, 0, i & 1 ? P.water[0] : P.water[2]); } x.globalAlpha = 1;
  for (const s of [0, 1]) for (let i = 0; i < 16; i++) { const X = s ? w - R() * w * .13 : R() * w * .13, H = (150 + R() * 210) * u * (1 - Math.abs(X - s * w) / w * 3), b = h - R() * 40, c = (R() - .5) * 60 * u; x.strokeStyle = i % 3 ? P.near : P.water[2]; x.lineWidth = (3 + R() * 4) * u; x.lineCap = 'round'; x.beginPath(); x.moveTo(X, b); x.quadraticCurveTo(X + c * .2, b - H * .6, X + c, b - H); x.stroke(); if (i % 4 === 0) { x.save(); x.translate(X + c * .8, b - H); x.rotate(c * .004); ell(x, 0, 0, 5.5 * u, 19 * u, 0, '#4e3527'); x.restore(); } }
  for (let i = 0; i < w * h / 260; i++) { x.globalAlpha = R() * .07; x.fillStyle = R() > .5 ? '#fff' : '#000'; x.fillRect(R() * w, R() * h, 1 + R() * 2, 1); } x.globalAlpha = 1; return cv;
}
export function lotusLeaf(sc, seed) { // 방패가 되는 연잎 (구멍은 destination-out으로 뚫는다)
  const cv = canvas(104 * sc, 66 * sc), x = cv.getContext('2d'); x.scale(sc, sc); const R = rng(seed);
  x.beginPath(); x.moveTo(2, 34); for (let i = 0; i <= 20; i++) { const a = Math.PI + i / 20 * Math.PI; x.lineTo(52 + Math.cos(a) * 50, 34 + Math.sin(a) * (30 + Math.sin(i * 1.9 + seed) * 1.8)); } x.quadraticCurveTo(96, 46, 80, 42); x.quadraticCurveTo(66, 50, 52, 44); x.quadraticCurveTo(38, 50, 24, 42); x.quadraticCurveTo(8, 46, 2, 34);
  const g = x.createLinearGradient(20, 4, 70, 50); g.addColorStop(0, '#a6d87e'); g.addColorStop(.5, '#5da367'); g.addColorStop(1, '#2d6a55'); x.fillStyle = g; x.fill(); x.save(); x.clip(); x.strokeStyle = 'rgba(214,244,170,.5)'; x.lineWidth = 1.4; for (let i = 0; i < 9; i++) { const a = Math.PI + (i + .5) / 9 * Math.PI; x.beginPath(); x.moveTo(52, 38); x.quadraticCurveTo(52 + Math.cos(a) * 24, 36 + Math.sin(a) * 18, 52 + Math.cos(a) * 52, 34 + Math.sin(a) * 34); x.stroke(); } for (let i = 0; i < 40; i++) { x.globalAlpha = .14; ell(x, R() * 104, R() * 50, 2 + R() * 5, 1 + R() * 2, R() * 3, i & 1 ? '#d9f2a5' : '#17443b'); } x.restore(); return cv;
}
