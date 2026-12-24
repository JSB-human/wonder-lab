import { $, $$, clamp, lerp, rng, reduced, fitCanvas, audio, loop, haptic, savePNG } from '../lib/kit.js';
import { ARTS, VOICE, purr } from './alive.js';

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

/* ---------- 상태 ---------- */
const SAVE = 'wl_ascii-art'; let opt = { m: 'art', art: 1, set: 'mark', cols: innerWidth < 821 ? 62 : 84, ink: 50, red: true, inv: false, text: '안녕', my: '고마워요' };
try { const s = JSON.parse(localStorage.getItem(SAVE)); if (s && typeof s === 'object') for (const k of Object.keys(opt)) if (typeof s[k] === typeof opt[k]) opt[k] = s[k]; } catch { /* 새로 시작 */ }
if (!SETS[opt.set]) opt.set = 'mark'; if (!ARTS[opt.art]) opt.art = 1; if (opt.m === 'photo' || !['art', 'text'].includes(opt.m)) opt.m = 'art'; opt.cols = clamp(Math.round(opt.cols) || 80, 30, 150); opt.ink = clamp(opt.ink, 0, 100);
const keep = () => { try { localStorage.setItem(SAVE, JSON.stringify(opt)); } catch { /* 저장 불가 */ } };
let photo = null, src = null, page = null; // page: { rows:[[{ch,a,red}]], set, cols, rows n }

/* 그림의 지금 모습. 다 찍히면 wake가 1로 올라가며 깨어난다 */
const S = { t: 0, wake: 0, lx: 0, ly: 0, poke: 0, rub: 0, fly: 0, tx: 0, ty: 0, seen: 9, fish: { x: 210, y: 220, vx: 0, vy: 0, a: 0, d: 1 } };
const sleep = () => { Object.assign(S, { t: 0, wake: 0, poke: 0, rub: 0, fly: 0 }); Object.assign(S.fish, { x: 210, y: 220, vx: 0, vy: 0, a: 0, d: 1 }); };
function makeSource() {
  const c = document.createElement('canvas'), x = c.getContext('2d', { willReadFrequently: true });
  if (opt.m === 'photo' && photo) { const k = Math.min(1, 640 / Math.max(photo.width, photo.height)); c.width = Math.max(1, photo.width * k); c.height = Math.max(1, photo.height * k); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(photo, 0, 0, c.width, c.height); level(c, x); }
  else if (opt.m === 'text') {
    const t = [...(opt.text.trim() || '안녕')], per = t.length <= 3 ? t.length : t.length <= 8 ? Math.ceil(t.length / 2) : Math.ceil(t.length / 3), words = opt.text.trim().split(/\s+/); let lines = [];
    if (words.length > 1 && words.length <= 4) lines = words; else for (let i = 0; i < t.length; i += per) lines.push(t.slice(i, i + per).join(''));
    const F = 170, font = `400 ${F}px "Black Han Sans", sans-serif`; x.font = font; const w = Math.max(...lines.map((l) => x.measureText(l).width)); c.width = Math.round(w + 80); c.height = Math.round(lines.length * F * 1.08 + 56); x.font = font; let n = 0;
    c.say = lines.flatMap((l, i) => { let u = c.width / 2 - x.measureText(l).width / 2; return [...l].map((ch) => { const q = { ch, x: u + x.measureText(ch).width / 2 - 6, y: 28 + F * 1.08 * (i + 0.5), n: n++ }; u += x.measureText(ch).width; return q; }); }); c.F = F; c.font = font;
  } else { const A = ARTS[opt.art]; c.width = A.w; c.height = A.h; }
  src = c; redraw();
}
function redraw() {
  const c = src, x = c.getContext('2d', { willReadFrequently: true }); if (opt.m === 'art') { ARTS[opt.art].draw(x, c.width, c.height, S); return; } if (!c.say) return;
  x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.font = c.font; x.textAlign = 'center'; x.textBaseline = 'middle';
  for (const q of c.say) { // 붉은 잉크가 글자 안에서 출렁인다
    const v = S.wake * Math.sin(S.t * 3 - q.n * 0.7) * 9 - S.poke * 26 * Math.abs(Math.sin(S.t * 13 + q.n)), z = 1 + S.poke * 0.08, y = q.y + v, m = clamp(0.5 + Math.sin(S.t * 1.7 + q.n * 0.5) * 0.16 * S.wake, 0.05, 0.95); x.save(); x.translate(q.x, y); x.rotate(Math.sin(S.t * 2.2 + q.n) * 0.035 * S.wake); x.scale(z, z);
    for (let k = 16; k > 0; k--) { x.fillStyle = k > 13 ? '#6d6d6d' : '#b5b5b5'; x.fillText(q.ch, k, k); } const g = x.createLinearGradient(0, -c.F / 2, 0, c.F / 2); g.addColorStop(0, '#c8301a'); g.addColorStop(m, '#c8301a'); g.addColorStop(m, '#0a0a0a'); g.addColorStop(1, '#0a0a0a'); x.fillStyle = g; x.fillText(q.ch, 0, 0); x.restore();
  }
}
/** 사진: 어둡거나 뿌연 사진도 명암이 살도록 양 끝 1.5%를 펴 준다 */
function level(c, x) {
  const im = x.getImageData(0, 0, c.width, c.height), d = im.data, h = new Uint32Array(256); for (let i = 0; i < d.length; i += 4) h[(d[i] * 54 + d[i + 1] * 183 + d[i + 2] * 19) >> 8]++;
  const n = d.length / 4, cut = n * 0.015; let a = 0, b = 255, s = 0; while (a < 254 && (s += h[a]) < cut) a++; s = 0; while (b > a + 1 && (s += h[b]) < cut) b--; const k = 255 / Math.max(24, b - a); for (let i = 0; i < d.length; i += 4) for (let z = 0; z < 3; z++) d[i + z] = clamp((d[i + z] - a) * k, 0, 255); x.putImageData(im, 0, 0);
}
const bigs = {};
/** 그림을 칸의 칸으로 잘라 진하기(D)와 붉은 정도(R)를 잰다. over는 한 점을 몇 배로 촘촘히 보는지 */
function sample(w, h, sx, over) {
  const big = (bigs[over] ||= document.createElement('canvas')); if (big.width !== w * over || big.height !== h * over) { big.width = w * over; big.height = h * over; } const x = big.getContext('2d', { willReadFrequently: true }); x.imageSmoothingQuality = 'high'; x.drawImage(src, 0, 0, w * over, h * over);
  const d = x.getImageData(0, 0, w * over, h * over).data, D = new Float32Array(w * h), R = new Float32Array(w * h), gam = 2 ** ((42 - opt.ink) / 30), n = over * over;
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { let s = 0, q = 0; for (let b = 0; b < over; b++) for (let a = 0; a < over; a++) { const k = ((j * over + b) * w * over + i * over + a) * 4, r = d[k], g = d[k + 1], l = d[k + 2]; s += (r * 0.2126 + g * 0.7152 + l * 0.0722) / 255; if (r > 100 && r > g * 1.75 && r > l * 1.6) q++; } let v = 1 - s / n; if (opt.inv) v = 1 - v; D[j * w + i] = clamp((v - 0.035) * 1.06) ** gam; R[j * w + i] = q / n; }
  { // 가장자리를 살린다: 둘레 평균과의 차이를 더한다
    const A = Float32Array.from(D), q = Math.max(1, sx >> 1); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const s = A[j * w + Math.max(0, i - q)] + A[j * w + Math.min(w - 1, i + q)] + A[Math.max(0, j - q) * w + i] + A[Math.min(h - 1, j + q) * w + i], v = A[j * w + i]; D[j * w + i] = clamp(v + (v - s / 4) * 0.9); }
  }
  return { D, R };
}
/** 진하기와 생김새가 가장 닮은 글자 */
function nearest(G, t, m, want, n) { if (m < 0.05) return G[0]; let best = null, bd = 1e9; for (const q of G) { const dm = q.m - want, d0 = dm * dm * 3.2; if (d0 >= bd) continue; let s = 0; for (let i = 0; i < n; i++) { const u = q.v[i] - (t[i] - m); s += u * u; } const dd = d0 + s / n; if (dd < bd) { bd = dd; best = q; } } return best; }
function convert() {
  const set = SETS[opt.set], my = opt.set === 'my', full = set.blank === '\u3000', cols = full ? Math.max(18, Math.round(opt.cols * 0.62)) : opt.cols, rows = clamp(Math.round(cols * src.height / src.width / set.ratio), 6, 160), sx = my ? 1 : set.sx, sy = my ? 1 : set.sy, w = cols * sx, h = rows * sy, { D, R } = sample(w, h, sx, 3);
  const n = sx * sy, t = new Float32Array(n), err = new Float32Array((cols + 2) * (rows + 1)), G = my ? null : measure(set), say = [...(opt.my.replace(/\s+/g, '') || '글')], out = []; let si = 0, count = 0;
  for (let r = 0; r < rows; r++) { const line = []; for (let c = 0; c < cols; c++) {
    let m = 0, red = 0; for (let b = 0; b < sy; b++) for (let a = 0; a < sx; a++) { const k = (r * sy + b) * w + c * sx + a; t[b * sx + a] = D[k]; m += D[k] / n; red += R[k] / n; }
    const isRed = opt.red && red > 0.4;
    if (my) { const on = m > 0.13; line.push(on ? { ch: say[si++ % say.length], a: 0.22 + 0.78 * m, red: isRed, m } : { ch: set.blank, a: 0, m: 0 }); if (on) count++; continue; }
    const I = r * (cols + 2) + c + 1, want = clamp(m + err[I], 0, 1), best = nearest(G, t, m, want, n), x0 = clamp(want - best.m, -0.3, 0.3) * 0.55; err[I + 1] += x0 * 0.44; err[I + cols + 1] += x0 * 0.19; err[I + cols + 2] += x0 * 0.31; err[I + cols + 3] += x0 * 0.06;
    const on = best.ch !== set.blank; if (on) count++; line.push({ ch: best.ch, a: on ? 1 : 0, red: isRed, m });
  } out.push(line); }
  page = { set, cols, rows, lines: out, count, sx, sy, err, G, say, base: null };
}
/* 살아 있는 그림: 0.09초마다 다시 보고, 달라진 칸의 글자만 바꿔 찍는다 */
let flips = 0;
function live() {
  redraw(); const { cols, rows, sx, sy, err, G, say, set } = page, w = cols * sx, n = sx * sy, t = new Float32Array(n), { D, R } = sample(w, rows * sy, sx, 1); if (!page.base) { page.base = { D, R }; return; } const B = page.base; flips = 0;
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    let far = 0, m = 0, red = 0; for (let b = 0; b < sy; b++) for (let a = 0; a < sx; a++) { const k = (r * sy + b) * w + c * sx + a, v = D[k]; far = Math.max(far, Math.abs(v - B.D[k]), Math.abs(R[k] - B.R[k]) * 0.3); t[b * sx + a] = v; m += v / n; red += R[k] / n; }
    if (far < 0.12) continue; for (let b = 0; b < sy; b++) for (let a = 0; a < sx; a++) { const k = (r * sy + b) * w + c * sx + a; B.D[k] = D[k]; B.R[k] = R[k]; }
    const old = page.lines[r][c], isRed = opt.red && red > 0.4; let q; if (!G) q = m > 0.13 ? { ch: say[c % say.length], a: 0.22 + 0.78 * m, red: isRed, m } : { ch: set.blank, a: 0, m: 0 }; else { const g = nearest(G, t, m, clamp(m + err[r * (cols + 2) + c + 1], 0, 1), n); q = { ch: g.ch, a: g.ch !== set.blank ? 1 : 0, red: isRed, m }; }
    if (q.ch === old.ch && !!q.red === !!old.red && Math.abs(q.a - old.a) < 0.12 && Math.abs(q.m - old.m) < 0.12) continue; page.lines[r][c] = q; flips++; if (!gone.has(r * cols + c)) { wipe(r, c); stampRow(r, c, c + 1); }
  }
}
const text = () => page.lines.map((l) => l.map((c) => c.ch).join('').replace(/[ \u3000]+$/, '')).join('\n');

/* ---------- 종이에 찍기 ---------- */
const cv = $('#stage'), g = cv.getContext('2d'); let W = 1, H = 1, L = null, back = null, ink = null, ix = null, row = 0, colF = 0, done = false, hold = 0, holding = false, holdT = 0, moved = false, keysHit = new Map(), bump = 0, sway = 0, shown = 0;
const P = { pad: 0 };
function layout() {
  const land = (W >= 600 && W <= 1000 && H <= 500), small = W < 821 || land, desk = $('#desk').getBoundingClientRect(), x0 = small ? 0 : W < 1081 ? 170 : 210, x1 = land ? W - 312 : small ? W : W - 372, plat = land ? H - 72 : small ? desk.top - 26 : H - Math.min(238, H * 0.3), top = land ? 42 : small ? 46 : 26;
  L = { small, x0, x1, cx: (x0 + x1) / 2, plat, top, availW: (x1 - x0) * (small ? 0.94 : 0.86), availH: plat - top - (small ? 8 : 18) }; paintBack(); place();
}
function place() {
  if (!page || !L) return; const pad = L.small ? 12 : 28, k = Math.min((L.availW - pad * 2) / page.cols, (L.availH - pad * 1.6) / (page.rows * page.set.ratio)); P.pad = pad; P.cw = k; P.ch = k * page.set.ratio; P.w = page.cols * k + pad * 2; P.h = page.rows * P.ch + pad * 1.6;
  gone.clear(); todo.length = press.length = 0; glyphs.clear(); const dpr = (P.d = Math.max(view.dpr, 2)), c = document.createElement('canvas'); c.width = Math.ceil(P.w * dpr); c.height = Math.ceil(P.h * dpr); ink = c; ix = c.getContext('2d'); ix.scale(dpr, dpr); const R = row; for (let r = 0; r < Math.min(R, page.rows); r++) stampRow(r, 0, page.cols);
}
const jit = rng(77);
/* 건드리면 활자가 튀어 떨어지고, 타자기가 그 자리를 다시 채운다 */
const gone = new Set(), todo = [], press = [], fall = [], cries = [], glyphs = new Map();
const box = (k, r, c) => { const f = (v) => Math.round(v * k.d) / k.d, x = f(k.pad + c * k.cw), y = f(k.pad * 0.8 + r * k.ch); return [x, y, f(k.pad + (c + 1) * k.cw) - x, f(k.pad * 0.8 + (r + 1) * k.ch) - y]; }, wipe = (r, c) => ix.clearRect(...box(P, r, c)); // 칸 경계를 화소에 맞춰 지운 자국이 남지 않게
function glyph(ch, red) { const k = ch + (red ? 1 : 0); let c = glyphs.get(k); if (!c) { const w = P.cw * 2, h = P.ch * 1.6, d = Math.max(view.dpr, 2) * 1.5; c = document.createElement('canvas'); c.width = Math.ceil(w * d); c.height = Math.ceil(h * d); const x = c.getContext('2d'); x.scale(d, d); x.font = fontOf(page.set, P.cw * page.set.em); x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = red ? '#b3200f' : '#1c1a1e'; x.fillText(ch, w / 2, h / 2); c.w = w; c.h = h; glyphs.set(k, c); } return c; }
function pop(x, y, rad, pow) {
  const u = x - paper.x, v = y - paper.y, c0 = (u - P.pad) / P.cw, r0 = (v - P.pad * 0.8) / P.ch, n = Math.ceil(rad / P.cw), m = Math.ceil(rad / P.ch); let k = 0;
  for (let r = Math.max(0, Math.floor(r0) - m); r <= Math.min(page.rows - 1, r0 + m); r++) for (let c = Math.max(0, Math.floor(c0) - n); c <= Math.min(page.cols - 1, c0 + n); c++) {
    const dx = (c + 0.5 - c0) * P.cw, dy = (r + 0.5 - r0) * P.ch, d = Math.hypot(dx, dy) / rad, key = r * page.cols + c, q = page.lines[r][c]; if (d > 0.72 + jit() * 0.3 || !q.a || gone.has(key)) continue; if (!done && (r > row || (r === row && c >= colF))) continue;
    if (reduced()) { gone.add(key); wipe(r, c); todo.push(key); k++; continue; } gone.add(key); wipe(r, c); todo.push(key); k++; if (fall.length < 420) { const f = pow * (1.15 - d) * (0.6 + jit() * 0.7), l = Math.hypot(dx, dy) || 1; fall.push({ q, x: x + dx, y: y + dy, vx: dx / l * f + (jit() - 0.5) * 90, vy: dy / l * f * 0.7 - pow * (0.45 + jit() * 0.5), a: 0, va: (jit() - 0.5) * 16, t: 0, hit: 0 }); }
  }
  if (k) todo.sort((a, b) => a - b); return k;
}
const paper = { x: 0, y: 0 }, shiver = { a: 0, t: 9, r: 0, up: 0 }; const shake = (a, r, up = 0) => { if (!reduced()) Object.assign(shiver, { a: Math.max(a, shiver.a * Math.exp(-shiver.t * 3.4)), t: 0, r, up }); };
function stampRow(r, a, b, to = ix, k = P) {
  const set = page.set; to.font = fontOf(set, k.cw * set.em); to.textAlign = 'center'; to.textBaseline = 'middle';
  for (let c = a; c < b; c++) { const q = page.lines[r][c]; if (!q || !q.a) continue; const wet = clamp(q.m - 0.22) * 0.62; if (wet > 0.02) { to.globalAlpha = wet; to.fillStyle = q.red ? '#c23a22' : '#1c1a1e'; to.fillRect(...box(k, r, c)); } // 진한 곳은 먹이 배어 번진다
    to.globalAlpha = q.a * (0.8 + jit() * 0.2); to.fillStyle = q.red ? '#b3200f' : '#1c1a1e'; to.fillText(q.ch, k.pad + (c + 0.5) * k.cw + (jit() - 0.5) * k.cw * 0.07, k.pad * 0.8 + (r + 0.53) * k.ch + (jit() - 0.5) * k.ch * 0.05); }
  to.globalAlpha = 1;
}
let T = 0, turbo = 1, pokes = 0, beat = 0;
const voice = () => (opt.m === 'art' ? VOICE[opt.art] : VOICE.text), alive = () => done && opt.m !== 'photo' && !reduced();
function start(from = 0) { sleep(); page.base = null; turbo = 1; pokes = 0; fall.length = cries.length = 0; row = from; colF = 0; done = false; shown = from; place(); note(); }
function rebuild(animate = true, from = 0) { sleep(); makeSource(); convert(); keep(); if (animate && !reduced()) start(from); else { row = page.rows; done = true; shown = row; place(); finish(true); } }
function finish(quiet) { done = true; if (!quiet) { audio.tone({ freq: 2350, dur: 0.9, gain: 0.09, send: 0.3 }); audio.tone({ freq: 5120, dur: 0.4, gain: 0.03 }); if (navigator.userActivation?.hasBeenActive !== false) haptic(12); if (alive()) { shake(9, page.rows, 1); setTimeout(() => done && voice().wake(), 420); setTimeout(() => done && !pokes && alive() && note(opt.m === 'art' ? WAKE[opt.art] : '글자를 톡 쳐 보세요.'), 1500); } } window.WonderLab?.record({ chars: page.count }, (a, b) => b.chars > (a.chars || 0)); note(); }
const WAKE = ['꽃이 피었어요. 톡 건드려 보세요.', '고양이가 깼어요. 쓰다듬어 보세요.', '해가 떴어요. 새를 놀래 보세요.', '공이 튀어요. 더 세게 쳐 보세요.', '금붕어가 손끝을 따라와요.'];
function note(s) { $('#say').textContent = s || (done ? `${page.count.toLocaleString('ko-KR')}자를 다 쳤어요.${alive() ? '' : ' 꾹 누르면 원본이 비쳐요.'}` : '치는 중이에요. 종이를 누르면 빨라져요.'); }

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
  if (small) { // 활자대가 아래에서 올라와 먹끈을 때린다
    if (!done || bump > 0.05) { const hx = paper.x + P.pad + colF * P.cw, hy = plat - 10; g.fillStyle = '#1a191c'; g.fillRect(hx - 30, hy - 13, 60, 6); g.fillStyle = '#a32414'; g.fillRect(hx - 30, hy - 7, 60, 5); const y = lerp(plat + 46, hy - 4, bump), b = cx + (hx - cx) * 0.35 + Math.sin(row * 9 + colF) * 40; g.strokeStyle = '#30373a'; g.lineWidth = 6; g.lineCap = 'round'; g.beginPath(); g.moveTo(b, plat + 60); g.lineTo(hx, y); g.stroke(); g.strokeStyle = '#dfe5e2'; g.lineWidth = 3; g.stroke(); g.fillStyle = '#30373a'; g.fillRect(hx - 8, y - 9, 16, 13); g.fillStyle = '#eef2ef'; g.fillRect(hx - 6.5, y - 7.5, 13, 9); }
    return;
  }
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
    const per = clamp(5.2 / page.rows, 0.045, 0.2) / turbo, dc = page.cols / per * dt; let left = dc;
    while (left > 1e-6 && !done) { const a = Math.floor(colF), b = Math.min(page.cols, colF + left); stampRow(row, a, Math.floor(b)); left -= b - colF; colF = b; if (colF >= page.cols) { colF = 0; row++; if (row >= page.rows) finish(); } }
    clack -= dt; if (clack <= 0 && !done) { clack = (0.052 + jit() * 0.035) / Math.min(turbo, 1.8); const f = 1500 + jit() * 900; audio.noise({ dur: 0.03, gain: 0.16, freq: f, q: 1.6, pan: (colF / page.cols - 0.5) * 0.6 }); audio.tone({ freq: 190 + jit() * 40, type: 'triangle', dur: 0.035, gain: 0.07 }); const s = KB[jit() * 3 | 0]; keysHit.set(s[jit() * s.length | 0], 1); bump = 1; }
    if (row !== prevRow) { prevRow = row; if (row % 6 === 0) audio.noise({ dur: 0.11, gain: 0.05, freq: 900, slideTo: 2600, q: 3 }); }
  }
  const goal = done ? page.rows : row; shown = Math.abs(goal - shown) < 0.01 ? goal : lerp(shown, goal, 1 - Math.exp(-dt * 18)); const sg = done ? 0 : (0.5 - colF / page.cols) * (L.small ? 10 : 26); sway = lerp(sway, sg, 1 - Math.exp(-dt * 30)); holdT += holding ? dt : 0; hold = lerp(hold, holding && done && holdT > 0.24 && !moved ? 1 : 0, 1 - Math.exp(-dt * 12));
  think(dt);
  g.setTransform(view.dpr, 0, 0, view.dpr, 0, 0); g.drawImage(back, 0, 0, W, H);
  // 종이: 친 만큼 롤러 위로 올라온다
  const vis = P.pad * 0.8 + shown * P.ch + P.pad * 0.8, px = L.cx - P.w / 2 + sway, py = L.plat + 4 - vis; paper.x = px; paper.y = py; paper.b = L.plat;
  g.save(); g.beginPath(); g.rect(0, 0, W, L.plat + 6); g.clip(); g.fillStyle = 'rgba(80,46,0,.24)'; g.beginPath(); g.moveTo(px + 9, py + 10); g.lineTo(px + P.w + 12, py + 8); g.lineTo(px + P.w + 7, L.plat + 8); g.lineTo(px + 5, L.plat + 8); g.fill();
  const q = g.createLinearGradient(0, py, 0, L.plat); q.addColorStop(0, '#fffbef'); q.addColorStop(0.8, '#f8f1de'); q.addColorStop(1, '#d9cfb6'); g.fillStyle = q; g.fillRect(px, py, P.w, vis + 4);
  if (hold > 0.01) { g.globalAlpha = hold * 0.92; g.drawImage(src, px + P.pad, py + P.pad * 0.8, P.w - P.pad * 2, page.rows * P.ch); g.globalAlpha = 1; }
  g.globalAlpha = 1 - hold * 0.75; shiver.t += dt; const amp = shiver.a * Math.exp(-shiver.t * 3.4);
  if (amp < 0.25) g.drawImage(ink, 0, 0, ink.width, ink.height, px, py, P.w, P.h);
  else { // 줄마다 조금씩 늦게 출렁인다
    const k = ink.width / P.w, y0 = P.pad * 0.8; for (let r = 0; r < page.rows; r++) { const d = Math.abs(r - shiver.r) * (43 / page.rows), a = shiver.up ? Math.max(0, Math.sin((shiver.t * 46 - d) * 0.5)) * (shiver.t * 46 > d && shiver.t * 46 < d + 6.3 ? 1 : 0) : 0, u = shiver.up ? 0 : Math.sin(shiver.t * 24 - d * 0.55) * amp * Math.exp(-d * 0.05) * (shiver.t * 60 > d ? 1 : 0), z = 1 + a * 0.05; g.drawImage(ink, 0, (y0 + r * P.ch) * k, ink.width, P.ch * k, px + u - P.w * (z - 1) / 2, py + y0 + r * P.ch - a * shiver.a, P.w * z, P.ch * z); }
  }
  for (const q of press) { const c = q.r * page.cols + q.c, l = page.lines[q.r][q.c]; if (!l.a || c < 0) continue; const m = glyph(l.ch, l.red), z = lerp(2.1, 1, Math.min(1, q.t / 0.09)); g.drawImage(m, px + P.pad + (q.c + 0.5) * P.cw - m.w * z / 2, py + P.pad * 0.8 + (q.r + 0.53) * P.ch - m.h * z / 2, m.w * z, m.h * z); }
  g.globalAlpha = 1; g.restore();
  // 종이 누름대
  const bw = Math.min(P.w / 2 + 26, L.small ? W / 2 - 10 : 999); g.fillStyle = '#8f9692'; g.fillRect(L.cx - bw + sway, L.plat - 19, bw * 2, 2.6); g.fillStyle = '#f7faf6'; g.fillRect(L.cx - bw + sway, L.plat - 19, bw * 2, 1); for (const s of [-0.55, 0.55]) { g.fillStyle = '#242827'; g.beginPath(); g.roundRect(L.cx + s * bw - 9 + sway, L.plat - 24, 18, 12, 3); g.fill(); }
  machine(); drops(dt);
}
/* 튀어 나온 활자와 외마디 */
function drops(dt) {
  for (let i = fall.length - 1; i >= 0; i--) { const f = fall[i]; f.t += dt; f.vy += 1500 * dt; f.x += f.vx * dt; f.y += f.vy * dt; f.a += f.va * dt; if (!f.hit && f.vy > 0 && f.y > L.plat - 6 && f.y < L.plat + 30) { f.hit = 1; f.y = L.plat - 6; f.vy *= -0.32 - jit() * 0.2; f.vx = f.vx * 0.6 + (jit() - 0.5) * 120; } if (f.y > H + 20 || f.t > 2.4) { fall.splice(i, 1); continue; } const m = glyph(f.q.ch, f.q.red), z = 1 + Math.min(0.5, f.t * 2.4); g.save(); g.translate(f.x, f.y); g.rotate(f.a); g.drawImage(m, -m.w * z / 2, -m.h * z / 2, m.w * z, m.h * z); g.restore(); }
  for (let i = cries.length - 1; i >= 0; i--) { const c = cries[i]; c.t += dt; const u = c.t / 1.1; if (u >= 1) { cries.splice(i, 1); continue; } const z = reduced() ? 1 : u < 0.12 ? 0.5 + u * 5.4 : 1.15 - Math.min(0.15, (u - 0.12) * 1.5); g.save(); g.globalAlpha = Math.min(1, (1 - u) * 3); g.translate(c.x, c.y - (reduced() ? 0 : 30 * (1 - (1 - u) ** 2))); g.rotate(c.a); g.scale(z, z); g.font = '400 34px "Black Han Sans", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = 7; g.strokeStyle = '#fffbef'; g.strokeText(c.s, 0, 0); g.fillStyle = '#b3200f'; g.fillText(c.s, 0, 0); g.restore(); }
}
/* 그림의 마음: 손끝을 보고, 놀라고, 다시 가만해진다. 빈칸은 타자기가 부지런히 메운다 */
let seenT = 0, liveT = 0, hush = 0, pace = 0.09; // pace: 느린 기기에서는 덜 자주 다시 본다
function think(dt) {
  S.seen += dt; hush -= dt; if (alive()) {
    S.t += dt; S.wake = Math.min(1, S.wake + dt / 1.3); S.poke *= Math.exp(-dt * 2.6); S.rub = Math.max(0, S.rub - dt * 0.45); S.fly += S.poke * dt * 3; if (S.seen > 3.5) { S.tx = Math.sin(S.t * 0.7) * 0.7; S.ty = Math.sin(S.t * 1.1) * 0.35; } const k = 1 - Math.exp(-dt * 7); S.lx = lerp(S.lx, S.tx, k); S.ly = lerp(S.ly, S.ty, k);
    const f = S.fish, gx = clamp(210 + S.tx * 210, 110, 310) - f.x, gy = clamp(215 + S.ty * 215, 80, 330) - f.y; f.vx = clamp((f.vx + gx * 5 * dt) * Math.exp(-dt * 1.8), -460, 460); f.vy = clamp((f.vy + gy * 5 * dt) * Math.exp(-dt * 1.8), -300, 300); f.x = clamp(f.x + f.vx * dt * S.wake, 90, 330); f.y = clamp(f.y + f.vy * dt * S.wake, 70, 340); if (Math.abs(f.vx) > 14) f.to = Math.sign(f.vx); f.d = clamp(f.d + (f.to || 1) * dt * 7, -1, 1); f.a = lerp(f.a, clamp(f.vy / 260, -0.5, 0.5) * 0.8, k);
    if (holding && opt.m === 'art' && opt.art === 1 && S.rub > 0.35 && (beat -= dt) <= 0) { beat = 0.25; purr(); }
    liveT += dt; if (liveT > pace) { liveT = 0; const a = performance.now(); live(); pace = clamp(lerp(pace, (performance.now() - a) / 1000 * 5, 0.2), 0.09, 0.5); }
  }
  if (todo.length) { seenT += Math.max(90, todo.length / 0.7) * dt; let n = 0; while (seenT >= 1 && todo.length) { seenT--; const k = todo.shift(), r = (k / page.cols) | 0; press.push({ r, c: k % page.cols, t: 0 }); n++; } if (n && hush <= 0) { hush = 0.05 + jit() * 0.03; const q = press.at(-1); audio.noise({ dur: 0.028, gain: 0.13, freq: 1500 + jit() * 1300, q: 1.6, pan: (q.c / page.cols - 0.5) * 0.8 }); audio.tone({ freq: 185 + jit() * 60, type: 'triangle', dur: 0.03, gain: 0.06 }); const s = KB[jit() * 3 | 0]; keysHit.set(s[jit() * s.length | 0], 1); if (!L.small) bump = 1; if (todo.length === 0) audio.tone({ freq: 2350, dur: 0.6, gain: 0.05, send: 0.3 }); } }
  for (let i = press.length - 1; i >= 0; i--) { const q = press[i]; q.t += dt; if (q.t < 0.09 && !reduced()) continue; press.splice(i, 1); gone.delete(q.r * page.cols + q.c); wipe(q.r, q.c); stampRow(q.r, q.c, q.c + 1); }
}


/* ---------- 조작 ---------- */
const radio = (box, items, get, set) => { box.replaceChildren(...items.map(([k, n]) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'k-btn'; b.setAttribute('role', 'radio'); b.textContent = n; b.onclick = () => { audio.ensure(); set(k); paint(); }; b.dataset.k = k; return b; })); };
radio($('#arts'), [1, 4, 0, 2, 3].map((i) => [i, ARTS[i].name]), null, (i) => { opt.art = i; rebuild(); });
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
export function sheet() { const cw = clamp(1800 / page.cols, 9, 26), k = { pad: cw * 3, cw, ch: cw * page.set.ratio, d: 1 }, c = document.createElement('canvas'); c.width = Math.round(page.cols * cw + k.pad * 2); c.height = Math.round(page.rows * k.ch + k.pad * 1.6); const x = c.getContext('2d'); x.fillStyle = '#fbf6e7'; x.fillRect(0, 0, c.width, c.height); for (let r = 0; r < page.rows; r++) stampRow(r, 0, page.cols, x, k); return c; }
$('#b-png').onclick = () => savePNG(sheet(), '타자기-그림');
async function take(f) { if (!f || !f.type.startsWith('image/')) { window.WonderLab?.toast('그림 파일을 골라 주세요.'); return; } try { photo = await createImageBitmap(f, { imageOrientation: 'from-image' }); opt.m = 'photo'; paint(); rebuild(); } catch { window.WonderLab?.toast('이 사진은 열 수 없어요. 다른 파일로 해 보세요.'); } }
$('#file').onchange = (e) => { audio.ensure(); take(e.target.files[0]); e.target.value = ''; };
addEventListener('dragover', (e) => e.preventDefault()); addEventListener('drop', (e) => { e.preventDefault(); take(e.dataTransfer?.files?.[0]); }); addEventListener('paste', (e) => { const f = [...(e.clipboardData?.files || [])][0]; if (f) take(f); });
/* 톡: 활자가 튀고 그림이 놀란다. 문지르기: 활자가 쓸려 나간다. 꾹: 원본이 비친다 */
let from = null, cryT = 0; const onPaper = (x, y) => x > paper.x && x < paper.x + P.w && y > paper.y && y < L.plat + 4, look = (x, y) => { S.tx = clamp((x - paper.x) / P.w * 2 - 1, -1.1, 1.1); S.ty = clamp((y - paper.y - P.pad) / (page.rows * P.ch) * 2 - 1, -1.1, 1.1); S.seen = 0; };
function scatter(n, x) { const p = clamp(x / W * 2 - 1, -0.8, 0.8), k = Math.min(9, 2 + n / 6); for (let i = 0; i < k; i++) audio.tone({ freq: 1500 + Math.random() * 2600, type: 'triangle', at: audio.now + 0.02 + Math.random() * 0.24, dur: 0.035 + Math.random() * 0.05, gain: 0.05, pan: p + Math.random() * 0.3, send: 0.12 }); audio.noise({ dur: 0.05, freq: 1100, gain: 0.15, pan: p }); }
function hit(x, y) {
  look(x, y); if (!done) { turbo = 7; audio.noise({ dur: 0.35, freq: 1200, slideTo: 3200, q: 2, gain: 0.1 }); pop(x, y, 26, 240); return; }
  if (!onPaper(x, y)) { shake(5, page.rows * clamp((y - paper.y) / P.h), 0); audio.tone({ freq: 2350 * (0.97 + Math.random() * 0.06), dur: 0.8, gain: 0.08, send: 0.35 }); audio.noise({ dur: 0.04, freq: 700, gain: 0.12 }); if (alive()) S.poke = Math.max(S.poke, 0.5); return; }
  const n = pop(x, y, L.small ? 38 : 46, 330); shake(7, (y - paper.y) / P.ch); scatter(n, x); haptic([8, 24, 6]); if (!alive()) return; S.poke = 1; pokes++; const f = S.fish, u = (x - paper.x) / P.w * 420, v = (y - paper.y) / P.h * 430, l = Math.hypot(f.x - u, f.y - v) || 1; f.vx += (f.x - u) / l * 420; f.vy += (f.y - v) / l * 260;
  const t = performance.now(); if (t - cryT > 380) { cryT = t; voice().poke(); const w = opt.m === 'art' && ARTS[opt.art].cry; if (w) cries.push({ s: w[Math.random() * w.length | 0], x: clamp(x + (x > W / 2 ? -46 : 46), 60, (L.small ? W : L.x1) - 60), y: Math.max(paper.y + 34, y - 58), a: (Math.random() - 0.5) * 0.24, t: 0 }); }
  if (pokes === 4) note('꾹 누르면 원본이 비쳐요.'); else if (pokes === 8) note('‘글’을 누르면 내 이름도 칠 수 있어요.');
}
cv.addEventListener('pointerdown', (e) => { if (!page || !L) return; audio.ensure(); cv.setPointerCapture(e.pointerId); from = { x: e.clientX, y: e.clientY, at: 0 }; holding = done; holdT = 0; moved = false; hit(e.clientX, e.clientY); });
cv.addEventListener('pointermove', (e) => { if (!page || !L) return; look(e.clientX, e.clientY); if (!from) return; const d = Math.hypot(e.clientX - from.x, e.clientY - from.y); if (!moved && d < 9) return; moved = true; const n = Math.ceil(d / 9); let k = 0; for (let i = 1; i <= n; i++) k += pop(lerp(from.x, e.clientX, i / n), lerp(from.y, e.clientY, i / n), L.small ? 13 : 16, 210); from.x = e.clientX; from.y = e.clientY; S.rub = Math.min(1.4, S.rub + d / 520); const t = performance.now(); if (k && t - from.at > 45) { from.at = t; audio.noise({ dur: 0.05, freq: 1300 + Math.random() * 1500, q: 1.2, gain: 0.1, pan: e.clientX / W * 2 - 1 }); audio.tone({ freq: 1700 + Math.random() * 1800, type: 'triangle', dur: 0.04, gain: 0.04 }); } });
for (const n of ['pointerup', 'pointercancel']) cv.addEventListener(n, () => { holding = false; from = null; });
cv.addEventListener('keydown', (e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); if (e.repeat) return; audio.ensure(); moved = false; holdT = 0; if (!done) turbo = 7; else { holding = true; hit(paper.x + P.w / 2, paper.y + P.h / 2); } } }); cv.addEventListener('keyup', () => (holding = false)); cv.addEventListener('contextmenu', (e) => e.preventDefault());

let view = null; view = fitCanvas(cv, { ctx: g, onResize(w, h) { W = w; H = h; if (view) layout(); } });
const boot = () => { for (const s of Object.values(SETS)) s.g = null; makeSource(); convert(); paint(); start(reduced() ? page.rows : Math.floor(page.rows * 0.72)); if (reduced()) finish(true); };
boot(); // 글꼴이 늦게 와도 먼저 보여 주고, 도착하면 다시 잰다
Promise.all([document.fonts.load('700 30px "Courier Prime"', 'M#'), document.fonts.load('700 30px "Nanum Gothic Coding"', '가ㅂ뷁'), document.fonts.load('400 30px "Black Han Sans"', '안녕'), document.fonts.load('400 30px "Song Myung"', '타')]).then(boot, () => {});
loop({ render: frame });
window.__lab = { opt, get page() { return page; }, get done() { return done; }, get row() { return row; }, get hold() { return hold; }, get L() { return L; }, text, sheet, convert, get src() { return src; }, take, S, get turbo() { return turbo; }, get gone() { return gone.size; }, get flips() { return flips; }, get pace() { return pace; }, get fall() { return fall.length; }, paper };
