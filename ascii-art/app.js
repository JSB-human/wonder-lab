import { $, $$, clamp, lerp, rng, reduced, fitCanvas, audio, loop, haptic, savePNG } from '../lib/kit.js';

/* ---------- 활자. 글자마다 칸 안의 잉크 분포를 실제로 재서, 그림의 칸과 가장 닮은 글자를 고른다 ---------- */
const LAT = '700 1em "Courier Prime", monospace', HAN = '700 1em "Nanum Gothic Coding", monospace';
const SETS = {
  mark: { name: '부호', font: LAT, em: 1.66, ratio: 1.7, sx: 4, sy: 6, chars: ' .,\'`:;-_~=+*^"/\\|()<>!?%#&@$oxXHMWN8ILTYVvJ7', blank: ' ' },
  han: { name: '한글', font: HAN, em: 1.0, ratio: 1.06, sx: 6, sy: 6, chars: '\u3000ㅡㅣㅢㅏㅓㅗㅜㅛㅠㄱㄴㄷㄹㅁㅂㅅㅇㅈㅊㅋㅌㅍㅎㄲㄸㅃㅆㅉ가너그이으어우오시소스아야를물별밤꽃흙빛봄뿔쁨쫓뷁흚쁩뤩뺄', blank: '\u3000' },
  duo: { name: '굵은 획', font: LAT, em: 1.66, ratio: 1.7, sx: 4, sy: 6, chars: ' .-=xX#MW@', blank: ' ' },
  my: { name: '내 문장', font: HAN, em: 1.0, ratio: 1.06, sx: 1, sy: 1, chars: '', blank: '\u3000' }
};
const fontOf = (s, px) => s.font.replace('1em', px + 'px');
function measure(set) {
  if (set.g) return set.g;
  const w = 48, h = Math.round(w * set.ratio), c = document.createElement('canvas'); c.width = w; c.height = h;
  const x = c.getContext('2d', { willReadFrequently: true }); x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = fontOf(set, w * set.em);
  const n = set.sx * set.sy, out = []; let top = 0;
  for (const ch of new Set(set.chars)) {
    x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); x.fillStyle = '#000'; x.fillText(ch, w / 2, h * 0.53);
    const d = x.getImageData(0, 0, w, h).data, v = new Float32Array(n), k = new Float32Array(n);
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const q = Math.floor(j / h * set.sy) * set.sx + Math.floor(i / w * set.sx); v[q] += 1 - d[(j * w + i) * 4] / 255; k[q]++; }
    let m = 0; for (let i = 0; i < n; i++) { v[i] /= k[i]; m += v[i] / n; } top = Math.max(top, m); out.push({ ch, v, m });
  }
  for (const g of out) { for (let i = 0; i < n; i++) g.v[i] = (g.v[i] - g.m) / top * 0.42; g.m /= top; }
  return (set.g = out);
}

/* ---------- 본보기 그림: 모두 코드로 그린다 ---------- */
const shade = (x, x0, y0, r, a, b) => { const q = x.createRadialGradient(x0, y0, r * 0.05, x0, y0, r); q.addColorStop(0, a); q.addColorStop(1, b); return q; };
const ARTS = [
  { name: '달항아리', w: 400, h: 460, draw(x, w, h) {
    const r = rng(4); let q = x.createLinearGradient(0, 0, w, h); q.addColorStop(0, '#fff'); q.addColorStop(1, '#d9d9d9'); x.fillStyle = q; x.fillRect(0, 0, w, h);
    x.fillStyle = '#9b9b9b'; x.fillRect(0, h - 74, w, 74); x.fillStyle = '#666'; x.beginPath(); x.ellipse(224, h - 50, 142, 20, 0, 0, 7); x.fill();
    // 가지
    x.strokeStyle = '#1b1b1b'; x.lineCap = 'round'; const br = (pts, lw) => { x.lineWidth = lw; x.beginPath(); x.moveTo(...pts[0]); for (let i = 1; i < pts.length - 1; i++) x.quadraticCurveTo(...pts[i], (pts[i][0] + pts[i + 1][0]) / 2, (pts[i][1] + pts[i + 1][1]) / 2); x.lineTo(...pts.at(-1)); x.stroke(); };
    br([[206, 210], [214, 150], [250, 110], [330, 60], [372, 26]], 9); br([[202, 210], [180, 150], [126, 112], [60, 92]], 8); br([[246, 116], [240, 70], [262, 22]], 6); br([[140, 118], [120, 74], [128, 34]], 5);
    const leaf = (a, b, t, s = 1) => { x.save(); x.translate(a, b); x.rotate(t); x.scale(s, s); x.fillStyle = '#3a3a3a'; x.beginPath(); x.moveTo(0, 0); x.quadraticCurveTo(20, -17, 48, 0); x.quadraticCurveTo(20, 17, 0, 0); x.fill(); x.strokeStyle = '#d5d5d5'; x.lineWidth = 2; x.beginPath(); x.moveTo(4, 0); x.lineTo(42, 0); x.stroke(); x.restore(); };
    for (const [a, b, t, s] of [[330, 60, 0.7, 1], [300, 78, -1.5, 1], [262, 30, 0.2, 0.8], [246, 92, 2.9, 1], [80, 98, 2.5, 1], [128, 40, -0.6, 0.8], [122, 82, 0.2, 0.8], [60, 92, 3.4, 0.9], [160, 130, 1.9, 0.9], [276, 100, 0.9, 1.05]]) leaf(a, b, t, s);
    const fl = (a, b, s) => { x.save(); x.translate(a, b); x.scale(s, s); for (let i = 0; i < 5; i++) { x.save(); x.rotate(i * 1.257 + a); x.fillStyle = shade(x, 6, -14, 34, '#ff4a30', '#8e1206'); x.beginPath(); x.ellipse(0, -19, 17, 20, 0, 0, 7); x.fill(); x.restore(); } x.fillStyle = '#fff3c8'; x.beginPath(); x.arc(0, 0, 11, 0, 7); x.fill(); x.fillStyle = '#7b5a12'; for (let i = 0; i < 9; i++) { x.beginPath(); x.arc(Math.cos(i * 0.7) * 8, Math.sin(i * 0.7) * 8, 1.6, 0, 7); x.fill(); } x.restore(); };
    fl(358, 42, 1); fl(226, 142, 1.12); fl(74, 90, 0.95); fl(254, 28, 0.72); fl(134, 32, 0.66);
    // 항아리
    x.fillStyle = shade(x, 150, 262, 206, '#ffffff', '#2e2e2e'); x.beginPath(); x.moveTo(152, 200); x.bezierCurveTo(30, 216, 38, 392, 150, 416); x.lineTo(258, 416); x.bezierCurveTo(372, 392, 380, 216, 256, 200); x.closePath(); x.fill();
    x.fillStyle = '#f2f2f2'; x.beginPath(); x.ellipse(204, 200, 53, 11, 0, 0, 7); x.fill(); x.fillStyle = '#4d4d4d'; x.beginPath(); x.ellipse(204, 201, 44, 7, 0, 0, 7); x.fill();
    x.fillStyle = 'rgba(60,60,60,.16)'; for (let i = 0; i < 24; i++) { x.beginPath(); x.arc(90 + r() * 220, 240 + r() * 150, 2 + r() * 9, 0, 7); x.fill(); }
  } },
  { name: '고양이', w: 420, h: 440, draw(x, w, h) {
    x.fillStyle = '#efefef'; x.fillRect(0, 0, w, h); x.fillStyle = '#d0d0d0'; x.beginPath(); x.arc(210, 220, 200, 0, 7); x.fill();
    x.fillStyle = shade(x, 160, 330, 260, '#767676', '#1a1a1a'); x.beginPath(); x.moveTo(66, 440); x.bezierCurveTo(70, 320, 130, 300, 210, 300); x.bezierCurveTo(290, 300, 350, 320, 354, 440); x.fill();
    const ear = (s) => { x.save(); x.translate(210, 0); x.scale(s, 1); x.fillStyle = '#242424'; x.beginPath(); x.moveTo(-138, 176); x.lineTo(-134, 36); x.quadraticCurveTo(-126, 26, -112, 38); x.lineTo(-24, 100); x.fill(); x.fillStyle = '#d8a8a0'; x.beginPath(); x.moveTo(-118, 140); x.lineTo(-116, 66); x.lineTo(-62, 108); x.fill(); x.restore(); }; ear(1); ear(-1);
    x.fillStyle = shade(x, 176, 150, 230, '#9a9a9a', '#1f1f1f'); x.beginPath(); x.ellipse(210, 204, 150, 124, 0, 0, 7); x.fill();
    x.strokeStyle = '#1c1c1c'; x.lineCap = 'round'; x.lineWidth = 11; for (const [a, b, c, d] of [[210, 84, 210, 130], [180, 90, 186, 128], [240, 90, 234, 128], [66, 196, 104, 204], [68, 226, 106, 226], [354, 196, 316, 204], [352, 226, 314, 226]]) { x.beginPath(); x.moveTo(a, b); x.lineTo(c, d); x.stroke(); }
    x.fillStyle = '#fbfbfb'; x.beginPath(); x.ellipse(178, 258, 44, 36, 0.2, 0, 7); x.ellipse(242, 258, 44, 36, -0.2, 0, 7); x.fill(); x.beginPath(); x.moveTo(210, 130); x.lineTo(186, 236); x.lineTo(234, 236); x.fill();
    for (const a of [146, 274]) { x.fillStyle = '#101010'; x.beginPath(); x.ellipse(a, 194, 34, 31, 0, 0, 7); x.fill(); x.fillStyle = shade(x, a, 204, 32, '#fff', '#bdbdbd'); x.beginPath(); x.ellipse(a, 195, 28, 26, 0, 0, 7); x.fill(); x.fillStyle = '#000'; x.beginPath(); x.ellipse(a, 195, 10, 24, 0, 0, 7); x.fill(); x.fillStyle = '#fff'; x.beginPath(); x.arc(a + 6, 183, 6, 0, 7); x.fill(); }
    x.fillStyle = '#c94835'; x.beginPath(); x.moveTo(190, 230); x.quadraticCurveTo(210, 222, 230, 230); x.quadraticCurveTo(222, 250, 210, 252); x.quadraticCurveTo(198, 250, 190, 230); x.fill();
    x.strokeStyle = '#2a2a2a'; x.lineWidth = 5; x.beginPath(); x.moveTo(210, 252); x.lineTo(210, 266); x.quadraticCurveTo(196, 284, 176, 274); x.moveTo(210, 266); x.quadraticCurveTo(224, 284, 244, 274); x.stroke();
    x.lineWidth = 3; x.strokeStyle = '#111'; for (const s of [-1, 1]) for (const k of [-1, 0, 1]) { x.beginPath(); x.moveTo(210 + s * 60, 256 + k * 9); x.lineTo(210 + s * 196, 250 + k * 28); x.stroke(); }
    x.strokeStyle = '#c4240f'; x.lineWidth = 22; x.beginPath(); x.moveTo(116, 326); x.quadraticCurveTo(210, 366, 304, 326); x.stroke(); x.fillStyle = '#e9e9e9'; x.beginPath(); x.arc(210, 366, 18, 0, 7); x.fill(); x.fillStyle = '#333'; x.fillRect(200, 366, 20, 4);
  } },
  { name: '해와 솔', w: 460, h: 420, draw(x, w, h) {
    let q = x.createLinearGradient(0, 0, 0, h); q.addColorStop(0, '#f4f4f4'); q.addColorStop(0.5, '#fff'); x.fillStyle = q; x.fillRect(0, 0, w, h);
    x.fillStyle = shade(x, 300, 110, 74, '#ff5a3a', '#d02a12'); x.beginPath(); x.arc(312, 124, 62, 0, 7); x.fill();
    const r = rng(9), ridge = (y, amp, f, p, a, b) => { x.beginPath(); x.moveTo(0, h); for (let i = 0; i <= w; i += 3) x.lineTo(i, y - Math.abs(Math.sin(i * f + p)) ** 1.4 * amp - Math.sin(i * f * 3.1 + p) * amp * 0.12 - Math.sin(i * f * 7.7) * amp * 0.05); x.lineTo(w, h); const g = x.createLinearGradient(0, y - amp, 0, y + 40); g.addColorStop(0, a); g.addColorStop(1, b); x.fillStyle = g; x.fill(); };
    ridge(230, 96, 0.0125, 0.6, '#a5a5a5', '#f3f3f3'); ridge(282, 92, 0.0155, 2.2, '#7a7a7a', '#ececec'); ridge(338, 74, 0.0105, 1.0, '#4c4c4c', '#c9c9c9');
    x.fillStyle = '#e4e4e4'; x.fillRect(0, 366, w, 60); x.strokeStyle = '#8d8d8d'; x.lineWidth = 3; for (let i = 0; i < 16; i++) { const a = r() * w, y = 372 + r() * 44; x.beginPath(); x.moveTo(a, y); x.lineTo(a + 30 + r() * 60, y); x.stroke(); }
    x.strokeStyle = '#141414'; x.lineCap = 'round'; x.lineWidth = 22; x.beginPath(); x.moveTo(70, 420); x.bezierCurveTo(124, 330, 34, 280, 92, 196); x.stroke(); x.lineWidth = 12; x.beginPath(); x.moveTo(92, 200); x.quadraticCurveTo(110, 150, 170, 132); x.moveTo(76, 268); x.quadraticCurveTo(140, 262, 176, 226); x.moveTo(84, 220); x.quadraticCurveTo(50, 190, 28, 184); x.stroke();
    for (const [a, b, s] of [[170, 118, 58], [100, 132, 62], [30, 170, 46], [182, 214, 46], [58, 104, 44], [140, 80, 40]]) { x.fillStyle = '#0f0f0f'; for (let i = 0; i < 46; i++) { const t = r() * 6.3, d = Math.sqrt(r()) * s; x.beginPath(); x.ellipse(a + Math.cos(t) * d, b + Math.sin(t) * d * 0.42, 9, 5, 0, 0, 7); x.fill(); } }
    x.strokeStyle = '#222'; x.lineWidth = 4; for (const [a, b] of [[236, 70], [214, 92], [392, 62]]) { x.beginPath(); x.moveTo(a - 14, b - 5); x.quadraticCurveTo(a - 5, b - 9, a, b); x.quadraticCurveTo(a + 5, b - 9, a + 14, b - 5); x.stroke(); }
  } },
  { name: '공', w: 420, h: 400, draw(x, w, h) {
    x.fillStyle = '#fafafa'; x.fillRect(0, 0, w, h); x.fillStyle = '#c4c4c4'; x.fillRect(0, 290, w, 110); const q = x.createLinearGradient(170, 0, 420, 0); q.addColorStop(0, '#3a3a3a'); q.addColorStop(1, '#c4c4c4'); x.fillStyle = q; x.beginPath(); x.ellipse(252, 338, 160, 26, 0, 0, 7); x.fill();
    x.fillStyle = shade(x, 146, 122, 236, '#ffffff', '#141414'); x.beginPath(); x.arc(196, 194, 150, 0, 7); x.fill();
  } }
];

/* ---------- 상태 ---------- */
const SAVE = 'wl_ascii-art'; let opt = { m: 'art', art: 0, set: 'mark', cols: innerWidth < 821 ? 62 : 84, ink: 50, red: true, inv: false, text: '안녕', my: '고마워요' };
try { const s = JSON.parse(localStorage.getItem(SAVE)); if (s && typeof s === 'object') for (const k of Object.keys(opt)) if (typeof s[k] === typeof opt[k]) opt[k] = s[k]; } catch { /* 새로 시작 */ }
if (!SETS[opt.set]) opt.set = 'mark'; if (!ARTS[opt.art]) opt.art = 0; if (opt.m === 'photo' || !['art', 'text'].includes(opt.m)) opt.m = 'art'; opt.cols = clamp(Math.round(opt.cols) || 80, 30, 150); opt.ink = clamp(opt.ink, 0, 100);
const keep = () => { try { localStorage.setItem(SAVE, JSON.stringify(opt)); } catch { /* 저장 불가 */ } };
let photo = null, src = null, page = null; // page: { rows:[[{ch,a,red}]], set, cols, rows n }

function makeSource() {
  const c = document.createElement('canvas'), x = c.getContext('2d', { willReadFrequently: true });
  if (opt.m === 'photo' && photo) { const k = Math.min(1, 640 / Math.max(photo.width, photo.height)); c.width = Math.max(1, photo.width * k); c.height = Math.max(1, photo.height * k); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(photo, 0, 0, c.width, c.height); level(c, x); }
  else if (opt.m === 'text') {
    const t = [...(opt.text.trim() || '안녕')], per = t.length <= 3 ? t.length : t.length <= 8 ? Math.ceil(t.length / 2) : Math.ceil(t.length / 3), words = opt.text.trim().split(/\s+/); let lines = [];
    if (words.length > 1 && words.length <= 4) lines = words; else for (let i = 0; i < t.length; i += per) lines.push(t.slice(i, i + per).join(''));
    const F = 170; x.font = `400 ${F}px "Black Han Sans", sans-serif`; const w = Math.max(...lines.map((l) => x.measureText(l).width)); c.width = Math.round(w + 80); c.height = Math.round(lines.length * F * 1.08 + 56); x.font = `400 ${F}px "Black Han Sans", sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height);
    lines.forEach((l, i) => { const y = 28 + F * 1.08 * (i + 0.5) + 6, a = c.width / 2; for (let k = 16; k > 0; k--) { x.fillStyle = k > 13 ? '#6d6d6d' : '#b5b5b5'; x.fillText(l, a - 6 + k, y - 6 + k); } const q = x.createLinearGradient(0, y - F / 2, 0, y + F / 2); q.addColorStop(0, '#c8301a'); q.addColorStop(0.5, '#c8301a'); q.addColorStop(0.5, '#0a0a0a'); q.addColorStop(1, '#0a0a0a'); x.fillStyle = q; x.fillText(l, a - 6, y - 6); });
  } else { const A = ARTS[opt.art]; c.width = A.w; c.height = A.h; A.draw(x, A.w, A.h); }
  src = c;
}
/** 사진: 어둡거나 뿌연 사진도 명암이 살도록 양 끝 1.5%를 펴 준다 */
function level(c, x) {
  const im = x.getImageData(0, 0, c.width, c.height), d = im.data, h = new Uint32Array(256); for (let i = 0; i < d.length; i += 4) h[(d[i] * 54 + d[i + 1] * 183 + d[i + 2] * 19) >> 8]++;
  const n = d.length / 4, cut = n * 0.015; let a = 0, b = 255, s = 0; while (a < 254 && (s += h[a]) < cut) a++; s = 0; while (b > a + 1 && (s += h[b]) < cut) b--; const k = 255 / Math.max(24, b - a); for (let i = 0; i < d.length; i += 4) for (let z = 0; z < 3; z++) d[i + z] = clamp((d[i + z] - a) * k, 0, 255); x.putImageData(im, 0, 0);
}
function convert() {
  const set = SETS[opt.set], my = opt.set === 'my', full = set.blank === '\u3000', cols = full ? Math.max(18, Math.round(opt.cols * 0.62)) : opt.cols, rows = clamp(Math.round(cols * src.height / src.width / set.ratio), 6, 160), sx = my ? 1 : set.sx, sy = my ? 1 : set.sy;
  const w = cols * sx, h = rows * sy, big = document.createElement('canvas'); big.width = w * 3; big.height = h * 3; const x = big.getContext('2d', { willReadFrequently: true }); x.imageSmoothingQuality = 'high'; x.drawImage(src, 0, 0, w * 3, h * 3);
  const d = x.getImageData(0, 0, w * 3, h * 3).data, D = new Float32Array(w * h), R = new Float32Array(w * h), gam = 2 ** ((42 - opt.ink) / 30);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { let s = 0, q = 0; for (let b = 0; b < 3; b++) for (let a = 0; a < 3; a++) { const k = ((j * 3 + b) * w * 3 + i * 3 + a) * 4, r = d[k], g = d[k + 1], l = d[k + 2]; s += (r * 0.2126 + g * 0.7152 + l * 0.0722) / 255; if (r > 100 && r > g * 1.75 && r > l * 1.6) q++; } let v = 1 - s / 9; if (opt.inv) v = 1 - v; D[j * w + i] = clamp((v - 0.035) * 1.06) ** gam; R[j * w + i] = q / 9; }
  { // 가장자리를 살린다: 둘레 평균과의 차이를 더한다
    const A = Float32Array.from(D), q = Math.max(1, sx >> 1); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { let s = 0; for (const [a, b] of [[-q, 0], [q, 0], [0, -q], [0, q]]) s += A[clamp(j + b, 0, h - 1) * w + clamp(i + a, 0, w - 1)]; D[j * w + i] = clamp(A[j * w + i] + (A[j * w + i] - s / 4) * 0.9); }
  }
  const n = sx * sy, t = new Float32Array(n), err = new Float32Array((cols + 2) * (rows + 1)), G = my ? null : measure(set), say = [...(opt.my.replace(/\s+/g, '') || '글')], out = []; let si = 0, count = 0;
  for (let r = 0; r < rows; r++) { const line = []; for (let c = 0; c < cols; c++) {
    let m = 0, red = 0; for (let b = 0; b < sy; b++) for (let a = 0; a < sx; a++) { const k = (r * sy + b) * w + c * sx + a; t[b * sx + a] = D[k]; m += D[k] / n; red += R[k] / n; }
    const isRed = opt.red && red > 0.4;
    if (my) { const on = m > 0.13; line.push(on ? { ch: say[si++ % say.length], a: 0.22 + 0.78 * m, red: isRed } : { ch: set.blank, a: 0 }); if (on) count++; continue; }
    const e = err[r * (cols + 2) + c + 1], want = clamp(m + e, 0, 1); let best = null, bd = 1e9;
    for (const q of G) { let s = 0; for (let i = 0; i < n; i++) { const u = q.v[i] - (t[i] - m); s += u * u; } const dm = q.m - want, dd = dm * dm * 3.2 + s / n; if (dd < bd) { bd = dd; best = q; } }
    if (m < 0.05) best = G[0]; const x0 = clamp(want - best.m, -0.3, 0.3) * 0.55, I = r * (cols + 2) + c + 1; err[I + 1] += x0 * 0.44; err[I + cols + 1] += x0 * 0.19; err[I + cols + 2] += x0 * 0.31; err[I + cols + 3] += x0 * 0.06;
    const on = best.ch !== set.blank; if (on) count++; line.push({ ch: best.ch, a: on ? 1 : 0, red: isRed });
  } out.push(line); }
  page = { set, cols, rows, lines: out, count };
}
const text = () => page.lines.map((l) => l.map((c) => c.ch).join('').replace(/[ \u3000]+$/, '')).join('\n');

/* ---------- 종이에 찍기 ---------- */
const cv = $('#stage'), g = cv.getContext('2d'); let W = 1, H = 1, L = null, back = null, ink = null, ix = null, row = 0, colF = 0, done = false, hold = 0, holding = false, keysHit = new Map(), bump = 0, sway = 0, shown = 0;
const P = { pad: 0 };
function layout() {
  const land = (W >= 600 && W <= 1000 && H <= 500), small = W < 821 || land, desk = $('#desk').getBoundingClientRect(), x0 = small ? 0 : W < 1081 ? 170 : 210, x1 = land ? W - 312 : small ? W : W - 372, plat = land ? H - 72 : small ? desk.top - 26 : H - Math.min(238, H * 0.3), top = land ? 42 : small ? 46 : 26;
  L = { small, x0, x1, cx: (x0 + x1) / 2, plat, top, availW: (x1 - x0) * (small ? 0.94 : 0.86), availH: plat - top - (small ? 8 : 18) }; paintBack(); place();
}
function place() {
  if (!page || !L) return; const pad = L.small ? 12 : 28, k = Math.min((L.availW - pad * 2) / page.cols, (L.availH - pad * 1.6) / (page.rows * page.set.ratio)); P.pad = pad; P.cw = k; P.ch = k * page.set.ratio; P.w = page.cols * k + pad * 2; P.h = page.rows * P.ch + pad * 1.6;
  const dpr = Math.max(view.dpr, 2), c = document.createElement('canvas'); c.width = Math.ceil(P.w * dpr); c.height = Math.ceil(P.h * dpr); ink = c; ix = c.getContext('2d'); ix.scale(dpr, dpr); const R = row; for (let r = 0; r < Math.min(R, page.rows); r++) stampRow(r, 0, page.cols);
}
const jit = rng(77);
function stampRow(r, a, b, to = ix, k = P) {
  const set = page.set; to.font = fontOf(set, k.cw * set.em); to.textAlign = 'center'; to.textBaseline = 'middle';
  for (let c = a; c < b; c++) { const q = page.lines[r][c]; if (!q || !q.a) continue; to.globalAlpha = q.a * (0.8 + jit() * 0.2); to.fillStyle = q.red ? '#b3200f' : '#1c1a1e'; to.fillText(q.ch, k.pad + (c + 0.5) * k.cw + (jit() - 0.5) * k.cw * 0.07, k.pad * 0.8 + (r + 0.53) * k.ch + (jit() - 0.5) * k.ch * 0.05); }
  to.globalAlpha = 1;
}
let T = 0, last = 0;
function start(from = 0) { row = from; colF = 0; done = false; shown = from; place(); note(); }
function rebuild(animate = true, from = 0) { makeSource(); convert(); keep(); if (animate && !reduced()) start(from); else { row = page.rows; done = true; shown = row; place(); finish(true); } }
function finish(quiet) { done = true; if (!quiet) { audio.tone({ freq: 2350, dur: 0.9, gain: 0.09, send: 0.3 }); audio.tone({ freq: 5120, dur: 0.4, gain: 0.03 }); if (navigator.userActivation?.hasBeenActive !== false) haptic(12); } window.WonderLab?.record({ chars: page.count }, (a, b) => b.chars > (a.chars || 0)); note(); }
function note(s) { $('#say').textContent = s || (done ? `${page.count.toLocaleString('ko-KR')}자로 다 쳤어요. 꾹 누르면 원본이 비쳐요.` : '치는 중이에요. 종이를 누르면 끝까지 바로 쳐요.'); }

/* ---------- 배경과 타자기 ---------- */
const KB = ['ㅂㅈㄷㄱㅅㅛㅕㅑㅐㅔ', 'ㅁㄴㅇㄹㅎㅗㅓㅏㅣ', 'ㅋㅌㅊㅍㅠㅜㅡ'];
function paintBack() {
  const dpr = view.dpr, c = document.createElement('canvas'); c.width = W * dpr; c.height = H * dpr; const x = c.getContext('2d'); x.scale(dpr, dpr); const r = rng(3);
  let q = x.createLinearGradient(0, 0, W * 0.7, H); q.addColorStop(0, '#edbd55'); q.addColorStop(1, '#cf942a'); x.fillStyle = q; x.fillRect(0, 0, W, H);
  // 벽지의 물방울 무늬
  x.fillStyle = 'rgba(255,240,196,.23)'; for (let j = 0; j * 34 < H; j++) for (let i = 0; i * 40 < W + 40; i++) { x.beginPath(); x.arc(i * 40 + (j % 2) * 20, j * 34 + 12, 3, 0, 7); x.fill(); }
  if (!L.small) { const y = H - 70; x.fillStyle = '#7b4322'; x.fillRect(0, y, W, 70); for (let i = 0; i < 90; i++) { x.fillStyle = `rgba(${r() < 0.5 ? '40,16,4' : '210,140,80'},.12)`; x.fillRect(r() * W, y + r() * 70, 60 + r() * 300, 1.4); } x.fillStyle = 'rgba(255,214,160,.35)'; x.fillRect(0, y, W, 2); }
  back = c;
}
function machine() {
  const { cx, plat, small } = L, hw = small ? W / 2 - 4 : Math.min(P.w / 2 + 62, (L.x1 - L.x0) / 2 - 6, 420), by = plat + 20;
  // 롤러
  g.fillStyle = 'rgba(60,34,0,.25)'; g.fillRect(cx - hw + 14, plat + 14, hw * 2 - 14, 18);
  let q = g.createLinearGradient(0, plat - 14, 0, plat + 26); q.addColorStop(0, '#6a6a68'); q.addColorStop(0.25, '#3a3b3b'); q.addColorStop(1, '#121414'); g.fillStyle = q; g.beginPath(); g.roundRect(cx - hw + 18 + sway, plat - 4, hw * 2 - 36, 30, 5); g.fill();
  for (const s of [-1, 1]) { const kx = cx + s * (hw - 11) + sway; q = g.createLinearGradient(0, plat - 12, 0, plat + 34); q.addColorStop(0, '#575b58'); q.addColorStop(0.3, '#a5aaa6'); q.addColorStop(1, '#1b1e1c'); g.fillStyle = q; g.beginPath(); g.roundRect(kx - 9, plat - 8, 18, 38, 4); g.fill(); g.strokeStyle = 'rgba(0,0,0,.45)'; g.lineWidth = 1; for (let k = -4; k < 30; k += 4) { g.beginPath(); g.moveTo(kx - 8, plat + k); g.lineTo(kx + 8, plat + k); g.stroke(); } }
  if (small) return;
  // 몸통
  const bx = cx - hw + 2, bw = hw * 2 - 4, bh = H - by - 24; g.save(); g.shadowColor = 'rgba(50,26,0,.5)'; g.shadowBlur = 26; g.shadowOffsetY = 10; q = g.createLinearGradient(0, by, 0, by + bh); q.addColorStop(0, '#c4e3d6'); q.addColorStop(0.18, '#9cc7b6'); q.addColorStop(1, '#4f8a78'); g.fillStyle = q; g.beginPath(); g.moveTo(bx + 34, by); g.lineTo(bx + bw - 34, by); g.quadraticCurveTo(bx + bw - 14, by, bx + bw - 10, by + 22); g.lineTo(bx + bw, by + bh - 22); g.quadraticCurveTo(bx + bw, by + bh, bx + bw - 22, by + bh); g.lineTo(bx + 22, by + bh); g.quadraticCurveTo(bx, by + bh, bx, by + bh - 22); g.lineTo(bx + 10, by + 22); g.quadraticCurveTo(bx + 14, by, bx + 34, by); g.fill(); g.restore();
  g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 2; g.beginPath(); g.moveTo(bx + 34, by + 2); g.lineTo(bx + bw - 34, by + 2); g.stroke();
  // 활자대가 드나드는 자리
  g.fillStyle = '#123129'; g.beginPath(); g.moveTo(cx - 92, by); g.lineTo(cx + 92, by); g.quadraticCurveTo(cx + 70, by + 36, cx, by + 38); g.quadraticCurveTo(cx - 70, by + 36, cx - 92, by); g.fill(); g.strokeStyle = '#c9cfca'; g.lineWidth = 2; for (let i = -8; i <= 8; i++) { g.beginPath(); g.moveTo(cx + i * 9, by + 34 - Math.abs(i) * 2.4); g.lineTo(cx + i * 4, by + 8); g.stroke(); }
  if (bump > 0.05) { g.strokeStyle = '#eef2ee'; g.lineWidth = 3.4; g.beginPath(); g.moveTo(cx + Math.sin(row * 9 + colF) * 46, by + 28); g.lineTo(cx, lerp(by + 10, plat - 12, bump)); g.stroke(); g.fillStyle = '#dfe5e0'; g.fillRect(cx - 5, lerp(by + 10, plat - 16, bump), 10, 8); }
  g.fillStyle = '#17322c'; g.font = '400 17px "Song Myung", serif'; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText('이상한 타자기', bx + 46, by + 21); g.fillStyle = '#b8321f'; g.fillRect(bx + bw - 108, by + 16, 30, 9); g.fillStyle = '#17181a'; g.fillRect(bx + bw - 78, by + 16, 30, 9);
  const kb0 = by + 58, gap = Math.min(47, (bw - 80) / 10.6), rr = Math.min(17, gap * 0.4), rg = Math.min(41, (bh - 78) / 2.6);
  KB.forEach((s, j) => [...s].forEach((ch, i) => { const kx = cx + (i - (s.length - 1) / 2) * gap - (j === 2 ? gap * 0.3 : 0), a = keysHit.get(ch) || 0, ky = kb0 + j * rg + a * 5; g.fillStyle = 'rgba(10,40,32,.45)'; g.beginPath(); g.arc(kx + 1, kb0 + j * rg + 7, rr + 1, 0, 7); g.fill(); g.fillStyle = '#e3e7e2'; g.beginPath(); g.arc(kx, ky, rr + 2, 0, 7); g.fill(); g.fillStyle = '#1b2422'; g.beginPath(); g.arc(kx, ky, rr, 0, 7); g.fill(); g.fillStyle = 'rgba(255,255,255,.14)'; g.beginPath(); g.ellipse(kx - 2, ky - rr * 0.45, rr * 0.7, rr * 0.35, 0, 0, 7); g.fill(); g.fillStyle = '#fdf3da'; g.font = '700 15px "Nanum Gothic Coding", monospace'; g.textAlign = 'center'; g.fillText(ch, kx, ky + 1); }));
}

/* ---------- 매 프레임 ---------- */
let clack = 0, prevRow = -1;
function frame(_, dt) {
  T += dt; if (!L || !page) return; for (const [k, v] of keysHit) v <= 0.02 ? keysHit.delete(k) : keysHit.set(k, v * Math.exp(-dt * 16)); bump *= Math.exp(-dt * 26);
  if (!done) {
    const per = clamp(5.2 / page.rows, 0.045, 0.2), dc = page.cols / per * dt; let left = dc;
    while (left > 1e-6 && !done) { const a = Math.floor(colF), b = Math.min(page.cols, colF + left); stampRow(row, a, Math.floor(b)); left -= b - colF; colF = b; if (colF >= page.cols) { colF = 0; row++; if (row >= page.rows) finish(); } }
    clack -= dt; if (clack <= 0 && !done) { clack = 0.052 + jit() * 0.035; const f = 1500 + jit() * 900; audio.noise({ dur: 0.03, gain: 0.16, freq: f, q: 1.6, pan: (colF / page.cols - 0.5) * 0.6 }); audio.tone({ freq: 190 + jit() * 40, type: 'triangle', dur: 0.035, gain: 0.07 }); const s = KB[jit() * 3 | 0]; keysHit.set(s[jit() * s.length | 0], 1); bump = 1; }
    if (row !== prevRow) { prevRow = row; if (row % 6 === 0) audio.noise({ dur: 0.11, gain: 0.05, freq: 900, slideTo: 2600, q: 3 }); }
  }
  const goal = done ? page.rows : row; shown = Math.abs(goal - shown) < 0.01 ? goal : lerp(shown, goal, 1 - Math.exp(-dt * 18)); const sg = done ? 0 : (0.5 - colF / page.cols) * (L.small ? 10 : 26); sway = lerp(sway, sg, 1 - Math.exp(-dt * 30)); hold = lerp(hold, holding && done ? 1 : 0, 1 - Math.exp(-dt * 12));
  g.setTransform(view.dpr, 0, 0, view.dpr, 0, 0); g.drawImage(back, 0, 0, W, H);
  // 종이: 친 만큼 롤러 위로 올라온다
  const vis = P.pad * 0.8 + shown * P.ch + P.pad * 0.8, px = L.cx - P.w / 2 + sway, py = L.plat + 4 - vis;
  g.save(); g.beginPath(); g.rect(0, 0, W, L.plat + 6); g.clip(); g.fillStyle = 'rgba(80,46,0,.24)'; g.beginPath(); g.moveTo(px + 9, py + 10); g.lineTo(px + P.w + 12, py + 8); g.lineTo(px + P.w + 7, L.plat + 8); g.lineTo(px + 5, L.plat + 8); g.fill();
  const q = g.createLinearGradient(0, py, 0, L.plat); q.addColorStop(0, '#fffbef'); q.addColorStop(0.8, '#f8f1de'); q.addColorStop(1, '#d9cfb6'); g.fillStyle = q; g.fillRect(px, py, P.w, vis + 4);
  if (hold > 0.01) { g.globalAlpha = hold * 0.92; g.drawImage(src, px + P.pad, py + P.pad * 0.8, P.w - P.pad * 2, page.rows * P.ch); g.globalAlpha = 1; }
  g.globalAlpha = 1 - hold * 0.75; g.drawImage(ink, 0, 0, ink.width, ink.height, px, py, P.w, P.h); g.globalAlpha = 1; g.restore();
  // 종이 누름대
  const bw = Math.min(P.w / 2 + 26, L.small ? W / 2 - 10 : 999); g.fillStyle = '#8f9692'; g.fillRect(L.cx - bw + sway, L.plat - 19, bw * 2, 2.6); g.fillStyle = '#f7faf6'; g.fillRect(L.cx - bw + sway, L.plat - 19, bw * 2, 1); for (const s of [-0.55, 0.55]) { g.fillStyle = '#242827'; g.beginPath(); g.roundRect(L.cx + s * bw - 9 + sway, L.plat - 24, 18, 12, 3); g.fill(); }
  machine();
}

/* ---------- 조작 ---------- */
const radio = (box, items, get, set) => { box.replaceChildren(...items.map(([k, n]) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'k-btn'; b.setAttribute('role', 'radio'); b.textContent = n; b.onclick = () => { audio.ensure(); set(k); paint(); }; b.dataset.k = k; return b; })); };
radio($('#arts'), ARTS.map((a, i) => [i, a.name]), null, (i) => { opt.art = i; rebuild(); });
radio($('#sets'), Object.entries(SETS).map(([k, s]) => [k, s.name]), null, (k) => { opt.set = k; rebuild(); });
for (const b of $$('#tabs button')) b.onclick = () => { audio.ensure(); const m = b.dataset.m; opt.m = m; paint(); if (m === 'photo' && !photo) { note('사진을 고르거나 이 화면에 끌어다 놓으세요.'); return; } rebuild(); };
function paint() {
  for (const b of $$('#tabs button')) b.setAttribute('aria-checked', String(b.dataset.m === opt.m)); for (const b of $$('#arts button')) b.setAttribute('aria-checked', String(+b.dataset.k === opt.art)); for (const b of $$('#sets button')) b.setAttribute('aria-checked', String(b.dataset.k === opt.set));
  $('#arts').hidden = opt.m !== 'art'; $('#f-text').hidden = opt.m !== 'text'; $('#f-photo').hidden = opt.m !== 'photo'; $('#f-my').hidden = opt.set !== 'my'; $('#o-cols').textContent = SETS[opt.set].blank === ' ' ? opt.cols : Math.max(18, Math.round(opt.cols * 0.62)); $('#cols').value = opt.cols; $('#ink').value = opt.ink; $('#b-red').setAttribute('aria-pressed', String(opt.red)); $('#b-inv').setAttribute('aria-pressed', String(opt.inv)); if (view) layout();
}
let slow = 0; const later = (f) => { clearTimeout(slow); slow = setTimeout(f, 60); };
$('#cols').oninput = (e) => { opt.cols = +e.target.value; paint(); later(() => rebuild(false)); }; $('#ink').oninput = (e) => { opt.ink = +e.target.value; later(() => rebuild(false)); };
$('#text').value = opt.text; $('#my').value = opt.my; $('#text').oninput = (e) => { opt.text = e.target.value; later(() => rebuild(false)); }; $('#my').oninput = (e) => { opt.my = e.target.value; later(() => rebuild(false)); };
$('#desk').onsubmit = (e) => { e.preventDefault(); document.activeElement?.blur?.(); rebuild(); };
$('#b-red').onclick = () => { opt.red = !opt.red; paint(); rebuild(false); }; $('#b-inv').onclick = () => { opt.inv = !opt.inv; paint(); rebuild(false); };
$('#b-again').onclick = () => { audio.ensure(); start(); }; audio.bindMute($('#b-mute'));
$('#b-copy').onclick = async () => { const t = text(); let ok = false; try { await navigator.clipboard.writeText(t); ok = true; } catch { const a = document.createElement('textarea'); a.value = t; document.body.append(a); a.select(); ok = document.execCommand('copy'); a.remove(); } window.WonderLab?.toast(ok ? '복사했어요. 글자 폭이 같은 글꼴로 붙이면 모양이 살아요.' : '복사하지 못했어요. txt로 저장해 주세요.'); };
$('#b-txt').onclick = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\ufeff' + text()], { type: 'text/plain;charset=utf-8' })); a.download = '타자기-그림.txt'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); };
export function sheet() { const cw = clamp(1800 / page.cols, 9, 26), k = { pad: cw * 3, cw, ch: cw * page.set.ratio }, c = document.createElement('canvas'); c.width = Math.round(page.cols * cw + k.pad * 2); c.height = Math.round(page.rows * k.ch + k.pad * 1.6); const x = c.getContext('2d'); x.fillStyle = '#fbf6e7'; x.fillRect(0, 0, c.width, c.height); for (let r = 0; r < page.rows; r++) stampRow(r, 0, page.cols, x, k); return c; }
$('#b-png').onclick = () => savePNG(sheet(), '타자기-그림');
async function take(f) { if (!f || !f.type.startsWith('image/')) { window.WonderLab?.toast('그림 파일을 골라 주세요.'); return; } try { photo = await createImageBitmap(f, { imageOrientation: 'from-image' }); opt.m = 'photo'; paint(); rebuild(); } catch { window.WonderLab?.toast('이 사진은 열 수 없어요. 다른 파일로 해 보세요.'); } }
$('#file').onchange = (e) => { audio.ensure(); take(e.target.files[0]); e.target.value = ''; };
addEventListener('dragover', (e) => e.preventDefault()); addEventListener('drop', (e) => { e.preventDefault(); take(e.dataTransfer?.files?.[0]); }); addEventListener('paste', (e) => { const f = [...(e.clipboardData?.files || [])][0]; if (f) take(f); });
cv.addEventListener('pointerdown', (e) => { audio.ensure(); cv.setPointerCapture(e.pointerId); if (!done) { for (let r = row; r < page.rows; r++) stampRow(r, r === row ? Math.floor(colF) : 0, page.cols); row = page.rows; finish(); } else holding = true; }); for (const n of ['pointerup', 'pointercancel']) cv.addEventListener(n, () => (holding = false));
cv.addEventListener('keydown', (e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); audio.ensure(); if (!done) { row = page.rows; place(); finish(); } else if (!e.repeat) holding = true; } }); cv.addEventListener('keyup', () => (holding = false)); cv.addEventListener('contextmenu', (e) => e.preventDefault());

let view = null; view = fitCanvas(cv, { ctx: g, onResize(w, h) { W = w; H = h; if (view) layout(); } });
const boot = () => { for (const s of Object.values(SETS)) s.g = null; makeSource(); convert(); paint(); start(reduced() ? page.rows : Math.floor(page.rows * 0.72)); if (reduced()) finish(true); };
boot(); // 글꼴이 늦게 와도 먼저 보여 주고, 도착하면 다시 잰다
Promise.all([document.fonts.load('700 30px "Courier Prime"', 'M#'), document.fonts.load('700 30px "Nanum Gothic Coding"', '가ㅂ뷁'), document.fonts.load('400 30px "Black Han Sans"', '안녕'), document.fonts.load('400 30px "Song Myung"', '타')]).then(boot, () => {});
loop({ render: frame });
window.__lab = { opt, get page() { return page; }, get done() { return done; }, get row() { return row; }, get hold() { return hold; }, get L() { return L; }, text, sheet, convert, get src() { return src; }, take };
