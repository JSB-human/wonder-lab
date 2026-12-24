import { $, $$, clamp, lerp, damp, rng, reduced, fitCanvas, pointIn, audio, loop, haptic, savePNG } from '../lib/kit.js';
import { TAU, analyze, liveEstimate, grade } from './score.js';
import { roller, limp } from './roll.js';

const board = $('#board'), chalk = $('#chalk'), fx = $('#fx'), bx = board.getContext('2d'), cx = chalk.getContext('2d'), fc = fx.getContext('2d');
let W = 0, H = 0, D = 1, floor = 0; // floor: 분필받침 윗면
const R = rng(20261223), COL = ['#fbfaf0', '#ffe169', '#a4defa'], YEL = '#ffd84f', RED = '#ff8a75';
const PEN = '"Nanum Pen Script", "Noto Sans KR", cursive';
const mk = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, w | 0); c.height = Math.max(1, h | 0); return c; };

/* ---------- 칠판의 결: 분필은 결의 볼록한 곳에만 묻는다 ---------- */
const TS = 320, tooth = new Float32Array(TS * TS);
{ const a = Float32Array.from({ length: TS * TS }, () => R()), at = (g, x, y) => g[((y + TS) % TS) * TS + ((x + TS) % TS)];
  const b = new Float32Array(TS * TS); for (let y = 0; y < TS; y++) for (let x = 0; x < TS; x++) b[y * TS + x] = (at(a, x, y) * 2 + at(a, x + 1, y) + at(a, x - 1, y) + at(a, x, y + 1) + at(a, x, y - 1)) / 6;
  for (let y = 0; y < TS; y++) for (let x = 0; x < TS; x++) tooth[y * TS + x] = b[y * TS + x] * 0.62 + (at(b, x + 2, y + 1) + at(b, x - 2, y - 1) + at(b, x + 1, y - 2) + at(b, x - 1, y + 2)) / 4 * 0.38; }
const pats = new Map();
/** cut보다 볼록한 곳만 칠한 무늬. 낮을수록 빽빽하다. */
function grain(col, cut) {
  const k = col + cut + D; let p = pats.get(k); if (p) return p;
  const c = mk(TS, TS), g = c.getContext('2d'), im = g.createImageData(TS, TS), n = parseInt(col.slice(1), 16);
  for (let i = 0; i < TS * TS; i++) { im.data[i * 4] = n >> 16; im.data[i * 4 + 1] = n >> 8 & 255; im.data[i * 4 + 2] = n & 255; im.data[i * 4 + 3] = 255 * clamp((tooth[i] - cut) * 16); }
  g.putImageData(im, 0, 0); p = cx.createPattern(c, 'repeat'); p.setTransform(new DOMMatrix().scale(1 / D)); pats.set(k, p); return p;
}
function seg(x0, y0, x1, y1, w, col, press = 1) {
  cx.lineCap = 'round'; cx.beginPath(); cx.moveTo(x0, y0); cx.lineTo(x1, y1);
  cx.globalAlpha = 0.5 * press; cx.strokeStyle = grain(col, 0.55); cx.lineWidth = w * 1.3; cx.stroke();
  cx.globalAlpha = 0.72 * press; cx.strokeStyle = grain(col, 0.415); cx.lineWidth = w * 0.84; cx.stroke(); cx.globalAlpha = 1;
  if (Math.random() < 0.5) { const a = Math.random() * TAU, r = w * (0.6 + Math.random() * 0.9); cx.globalAlpha = 0.35; cx.fillStyle = col; cx.fillRect(x1 + Math.cos(a) * r, y1 + Math.sin(a) * r, 1, 1); cx.globalAlpha = 1; }
}

/* ---------- 칠판 바탕 ---------- */
let base = null, ghost = null;
function paintBoard() {
  base = mk(W * D, H * D); const g = base.getContext('2d'), r = rng(7); g.scale(D, D);
  const m = Math.max(W, H), G = g.createRadialGradient(W * 0.6, H * 0.3, 0, W * 0.5, H * 0.45, m * 0.8); G.addColorStop(0, '#3d6e58'); G.addColorStop(0.5, '#315c49'); G.addColorStop(1, '#213f32'); g.fillStyle = G; g.fillRect(0, 0, W, H);
  g.lineCap = 'butt'; // 지우개가 지나간 넓은 자국
  for (let i = 0; i < 46; i++) { const y = r() * H, x = r() * W, l = 160 + r() * 420, b = (r() - 0.5) * 120; g.strokeStyle = `rgba(232,240,222,${0.008 + r() * 0.022})`; g.lineWidth = 36 + r() * 50; g.beginPath(); g.moveTo(x - l / 2, y); g.quadraticCurveTo(x, y + b, x + l / 2, y + b * 0.3); g.stroke(); }
  for (let i = 0; i < 260; i++) { const y = r() * H, x = r() * W; g.strokeStyle = `rgba(240,245,230,${r() * 0.035})`; g.lineWidth = 0.6 + r(); g.beginPath(); g.moveTo(x, y); g.lineTo(x + 60 + r() * 260, y + (r() - 0.5) * 30); g.stroke(); }
  g.save(); g.globalAlpha = 0.09; g.fillStyle = grain('#ffffff', 0.5); g.font = `${Math.min(64, W / 12)}px ${PEN}`; g.translate(W * 0.13, floor - Math.min(70, H * 0.09)); g.rotate(-0.03); g.fillText('원의 둘레 = 2πr', 0, 0); g.restore();
  g.save(); g.globalAlpha = 0.07; g.fillStyle = grain('#ffffff', 0.62); g.fillRect(0, 0, W, H); g.restore();
  // 창으로 든 햇빛: 작게 그렸다가 키워서 부드럽게
  const s = mk(W / 14, H / 14), q = s.getContext('2d'); q.scale(1 / 14, 1 / 14); q.fillStyle = 'rgba(255,238,190,1)';
  const u = Math.min(W * 0.34, H * 0.42), ox = W * 0.56, oy = H * 0.1; for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) { const x = ox + i * u * 0.56 - j * u * 0.2, y = oy + j * u * 0.66 + i * u * 0.1; q.beginPath(); q.moveTo(x, y); q.lineTo(x + u * 0.5, y + u * 0.09); q.lineTo(x + u * 0.32, y + u * 0.7); q.lineTo(x - u * 0.18, y + u * 0.61); q.fill(); }
  g.globalAlpha = 0.15; g.imageSmoothingQuality = 'high'; g.drawImage(s, 0, 0, W, H); g.globalAlpha = 1;
  const t = W < 760 ? 9 : 15, wood = (x, y, w, h, v) => { const L = v ? g.createLinearGradient(x, 0, x + w, 0) : g.createLinearGradient(0, y, 0, y + h); L.addColorStop(0, '#c08a55'); L.addColorStop(0.35, '#a06c3d'); L.addColorStop(1, '#6b4323'); g.fillStyle = L; g.fillRect(x, y, w, h); g.fillStyle = 'rgba(50,24,6,.16)'; for (let i = 0; i < 9; i++) v ? g.fillRect(x + r() * w, y, 0.8, h) : g.fillRect(x, y + r() * h, w, 0.8); };
  const sh = (x0, y0, x1, y1, X, Y, w, h) => { const L = g.createLinearGradient(x0, y0, x1, y1); L.addColorStop(0, 'rgba(8,18,12,.55)'); L.addColorStop(1, 'rgba(8,18,12,0)'); g.fillStyle = L; g.fillRect(X, Y, w, h); };
  sh(0, t, 0, t + 22, 0, t, W, 22); sh(t, 0, t + 14, 0, t, 0, 14, H); sh(W - t, 0, W - t - 14, 0, W - t - 14, 0, 14, H);
  wood(0, 0, t, H, 1); wood(W - t, 0, t, H, 1); wood(0, 0, W, t, 0);
  blit();
}
function blit() { bx.setTransform(1, 0, 0, 1, 0, 0); bx.drawImage(base, 0, 0); if (ghost) { bx.imageSmoothingQuality = 'high'; bx.globalAlpha = 0.5; bx.drawImage(ghost, 0, 0, board.width, floor * D); bx.globalAlpha = 1; } }
/** 지금 그려진 것을 희미한 분필 얼룩으로 남긴다. */
function smudge() {
  const w = Math.ceil(W / 5), h = Math.ceil(floor / 5), n = mk(w, h), g = n.getContext('2d');
  if (ghost) { g.globalAlpha = 0.55; g.drawImage(ghost, 0, 0, w, h); }
  for (let i = -3; i <= 3; i++) { g.globalAlpha = 0.13; g.drawImage(chalk, 0, 0, chalk.width, floor * D, i * 2.4, i * 0.5, w, h); }
  ghost = n; blit();
}

const view = fitCanvas(fx, { ctx: fc, adapt: true });
function size() {
  const w = innerWidth, h = innerHeight, d = Math.min(devicePixelRatio || 1, 2); if (w === W && h === H && d === D) return;
  flush(); if (run) settle(); fell = demoRun = null; const old = W ? chalk : null, keep = old && mk(chalk.width, chalk.height); if (keep) keep.getContext('2d').drawImage(chalk, 0, 0); const dx = (w - W) / 2, od = D;
  W = w; H = h; D = d; pats.clear(); floor = $('#tray').getBoundingClientRect().top + 14;
  for (const c of [board, chalk]) { c.width = W * D; c.height = H * D; } cx.setTransform(D, 0, 0, D, 0, 0);
  if (keep) { cx.drawImage(keep, dx, 0, keep.width / od, keep.height / od); for (const p of raw) p.x += dx; if (res?.fit) { res.fit.cx += dx; } }
  paintBoard();
}
addEventListener('resize', size);

/* ---------- 소리 ---------- */
let scr = null, scrape = 0;
function wake() {
  const c = audio.ensure(); if (!c || scr) return;
  audio.noise({ dur: 0.01, gain: 0.0001 }); const s = c.createBufferSource(), a = c.createBiquadFilter(), b = c.createBiquadFilter(), g = c.createGain(), l = c.createGain(); s.buffer = audio._noise; s.loop = true;
  a.type = 'bandpass'; a.frequency.value = 3400; a.Q.value = 0.9; b.type = 'bandpass'; b.frequency.value = 780; b.Q.value = 1.4; l.gain.value = 0.7; g.gain.value = 0; s.connect(a).connect(g); s.connect(b).connect(l).connect(g); g.connect(audio.master); s.start(); scr = { a, g };
  // 그리는 동안 흐르는 음: 한 바퀴를 돌면 한 옥타브가 오르고, 선이 흔들리면 음도 흔들린다
  const h = c.createGain(), o1 = c.createOscillator(), o2 = c.createOscillator(), h2 = c.createGain(); h.gain.value = 0; h2.gain.value = 0.35; o1.type = 'sine'; o2.type = 'triangle'; o1.frequency.value = o2.frequency.value = 262; o1.connect(h); o2.connect(h2).connect(h); h.connect(audio.master); h.connect(audio.wet); o1.start(); o2.start(); scr.h = h; scr.o = [o1, o2];
}
let quarter = 0;
function hum() {
  if (!scr) return; const t = audio.now, f = live?.fit, on = drawing && f && live.sweepDeg > 12, dev = on && !blind ? clamp((Math.hypot(lx - f.cx, ly - f.cy) - f.r) / f.r / 0.05, -1, 1) : 0, hz = 262 * 2 ** (clamp((live?.sweepDeg || 0) / 360));
  scr.h.gain.setTargetAtTime(on && pv > 12 ? 0.05 : 0, t, on ? 0.09 : 0.05); if (on) for (const [i, o] of scr.o.entries()) { o.frequency.setTargetAtTime(hz * (i ? 2.003 : 1), t, 0.05); o.detune.setTargetAtTime(dev * 210, t, 0.03); }
  const q = on ? Math.min(4, Math.floor((live.sweepDeg + 4) / 90)) : 0; if (q > quarter) { audio.tone({ freq: [0, 330, 392, 440, 524][q], dur: 0.5, gain: 0.07, type: 'triangle', send: 0.4 }); haptic(7); grow = 1; } quarter = q;
}
const tap = (v = 1) => { audio.noise({ dur: 0.035, gain: 0.32 * v, freq: 2300, q: 2 }); audio.tone({ freq: 320, dur: 0.05, gain: 0.08 * v, type: 'triangle' }); };
const clack = () => { audio.tone({ freq: 210, dur: 0.07, gain: 0.16, type: 'triangle' }); audio.noise({ dur: 0.04, gain: 0.16, freq: 1100, q: 2 }); };
const bell = () => { const t = audio.now; for (const [i, d] of [0, 0.42, 0.84].entries()) for (const [q, a] of [[1, 0.13], [2.02, 0.08], [2.98, 0.05], [4.2, 0.025]]) audio.tone({ freq: 830 * q, at: t + d, dur: i === 2 ? 1.9 : 1, gain: a, attack: 0.002, send: 0.25 }); };

/* ---------- 먼지 ---------- */
const dust = []; function puff(x, y, n, sp = 26, col = '#fff') { if (reduced()) n = Math.ceil(n / 4); for (let i = 0; i < n && dust.length < 260; i++) dust.push({ x, y, vx: (Math.random() - 0.5) * sp, vy: Math.random() * sp * 0.7 - sp * 0.1, a: 0.3 + Math.random() * 0.45, s: 0.7 + Math.random() * 1.3, col }); }
const motes = Array.from({ length: 26 }, () => ({ x: R(), y: R(), p: R() * TAU, s: 0.6 + R() * 1.2 }));

/* ---------- 선생님이 차례로 하는 일 ---------- */
let jobs = [], tip = null, comp = null, wiper = null;
const ease = (t) => t * t * (3 - 2 * t);
const wait = (s) => ({ t: 0, step(dt) { return (this.t += dt) >= s; } });
/** 점들을 이어 분필로 쓴다. */
function write(pts, { col = COL[0], w = 5, v = 900 } = {}) {
  const L = [0]; for (let i = 1; i < pts.length; i++) L.push(L[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  return { s: 0, i: 0, step(dt) {
    if (!this.s) tap(0.35); const end = L[L.length - 1]; this.s = Math.min(end, this.s + v * dt + 0.01);
    while (this.i < pts.length - 1) { const a = pts[this.i], b = pts[this.i + 1], len = L[this.i + 1] - L[this.i], f0 = this.f || 0, f = len ? clamp((this.s - L[this.i]) / len) : 1; seg(lerp(a[0], b[0], f0), lerp(a[1], b[1], f0), lerp(a[0], b[0], f), lerp(a[1], b[1], f), w, col, 0.95); tip = { x: lerp(a[0], b[0], f), y: lerp(a[1], b[1], f), col }; if (f < 1) { this.f = f; break; } this.f = 0; this.i++; }
    scrape = Math.max(scrape, 0.5); if (tip && Math.random() < 0.5) puff(tip.x, tip.y, 1); return this.s >= end;
  } };
}
/** 글자를 왼쪽부터 드러내며 쓴다. */
function text(str, x, y, px, col, align = 'center') {
  return { t: 0, step(dt) {
    cx.font = `${px}px ${PEN}`; const w = cx.measureText(str).width, l = align === 'center' ? x - w / 2 : align === 'right' ? x - w : x, T = 0.12 + str.length * 0.045, a = clamp(this.t / T); this.t += dt; const b = clamp(this.t / T);
    cx.save(); cx.beginPath(); cx.rect(l - 6 + (w + 12) * a, y - px * 1.2, (w + 12) * (b - a), px * 1.7); cx.clip(); cx.textAlign = 'left'; cx.textBaseline = 'alphabetic'; cx.fillStyle = col; cx.globalAlpha = 0.42; cx.fillText(str, l, y); cx.globalAlpha = 1; cx.fillStyle = grain(col, 0.42); cx.fillText(str, l, y); cx.fillText(str, l + 0.7, y + 0.3); cx.restore();
    tip = { x: l + w * b, y: y - px * 0.25 + Math.sin(this.t * 60) * px * 0.2, col }; scrape = Math.max(scrape, 0.4); return b >= 1;
  } };
}
/** 나무 컴퍼스로 맞춘 원을 그린다. */
function compass(f, a0, dir) {
  return { t: 0, a: 0, step(dt) {
    if (!this.t) clack(); this.t += dt; const T = reduced() ? 0.01 : 1.35, IN = reduced() ? 0 : 0.28, k = ease(clamp((this.t - IN) / T)) * TAU * 1.004;
    const n = Math.ceil((k - this.a) * f.r / 3); for (let i = 0; i < n; i++) { const p = a0 + dir * lerp(this.a, k, i / n), q = a0 + dir * lerp(this.a, k, (i + 1) / n); seg(f.cx + Math.cos(p) * f.r, f.cy + Math.sin(p) * f.r, f.cx + Math.cos(q) * f.r, f.cy + Math.sin(q) * f.r, 3.6, YEL, 0.8); }
    if (n) scrape = Math.max(scrape, 0.65); this.a = k; comp = { ...f, a: a0 + dir * k, on: clamp(this.t / (IN || 1)), dir }; tip = null; return this.t >= T + IN;
  } };
}
const off = () => ({ step() { if (comp) comp.out = true; clack(); return true; } });
const call = (fn) => ({ step() { fn(); return true; } });
function flush() { for (let i = 0; jobs.length && i < 400; i++) if (jobs[0].step(60)) jobs.shift(); tip = null; if (comp) comp = null; }

/* 숫자를 획으로 쓴다: 폭 0.6, 높이 1 상자 안의 점들 */
const DIG = { 0: [[[0.34, 0.02], [0.1, 0.2], [0.05, 0.6], [0.22, 0.97], [0.45, 0.9], [0.58, 0.5], [0.5, 0.12], [0.32, 0.02]]], 1: [[[0.16, 0.2], [0.34, 0.02], [0.33, 0.5], [0.3, 1]]], 2: [[[0.08, 0.22], [0.26, 0.02], [0.5, 0.14], [0.47, 0.42], [0.22, 0.75], [0.06, 0.98], [0.3, 0.96], [0.6, 0.95]]], 3: [[[0.1, 0.1], [0.34, 0.01], [0.52, 0.18], [0.42, 0.4], [0.24, 0.46], [0.5, 0.54], [0.56, 0.78], [0.34, 0.99], [0.06, 0.88]]], 4: [[[0.36, 0.02], [0.2, 0.38], [0.04, 0.68], [0.3, 0.67], [0.62, 0.64]], [[0.44, 0.36], [0.42, 0.7], [0.4, 1]]], 5: [[[0.16, 0.04], [0.12, 0.26], [0.1, 0.46], [0.34, 0.38], [0.56, 0.56], [0.5, 0.86], [0.26, 1], [0.05, 0.9]], [[0.16, 0.04], [0.36, 0.04], [0.56, 0.02]]], 6: [[[0.44, 0.02], [0.18, 0.3], [0.06, 0.7], [0.22, 0.98], [0.5, 0.88], [0.52, 0.6], [0.3, 0.5], [0.1, 0.68]]], 7: [[[0.06, 0.08], [0.3, 0.06], [0.58, 0.04], [0.42, 0.45], [0.28, 1]]], 8: [[[0.48, 0.12], [0.28, 0.01], [0.12, 0.2], [0.3, 0.45], [0.54, 0.7], [0.36, 0.99], [0.08, 0.82], [0.26, 0.5], [0.5, 0.24], [0.46, 0.1]]], 9: [[[0.52, 0.22], [0.32, 0.02], [0.1, 0.2], [0.16, 0.46], [0.4, 0.44], [0.53, 0.2], [0.5, 0.55], [0.36, 1]]], '.': [[[0.1, 0.95], [0.14, 0.99], [0.1, 1]]] };
const curve = (p) => { const o = []; for (let i = 0; i < p.length - 1; i++) { const a = p[i - 1] || p[i], b = p[i], c = p[i + 1], d = p[i + 2] || c; for (let k = 0; k < 9; k++) { const t = k / 9, t2 = t * t, t3 = t2 * t; o.push([0, 1].map((j) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t2 + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t3))); } } o.push(p[p.length - 1]); return o; };
function number(str, x, y, h, col) { const adv = [...str].map((c) => (c === '.' ? 0.3 : c === '1' ? 0.56 : 0.74) * h), tot = adv.reduce((a, b) => a + b, 0), out = []; let X = x - tot / 2 + h * 0.05; [...str].forEach((c, i) => { for (const s of DIG[c]) out.push(write(curve(s).map(([u, v]) => [X + u * h + v * h * -0.03, y - h / 2 + v * h]), { col, w: clamp(h / 11, 4.5, 11), v: h * 11 })); X += adv[i]; }); return out; }

/* ---------- 기록 ---------- */
const TK = 'wonderlab:perfect-circle:today', d0 = new Date(), KEY = `${d0.getFullYear()}-${d0.getMonth() + 1}-${d0.getDate()}`;
let today = []; try { const t = JSON.parse(localStorage.getItem(TK)); if (t?.d === KEY && Array.isArray(t.l)) today = t.l; } catch { /* 없음 */ }
$('#day').textContent = `${d0.getMonth() + 1}월 ${d0.getDate()}일 ${'일월화수목금토'[d0.getDay()]}요일`;
let blind = false, color = 0, fresh = null;
const bests = () => { const e = window.WonderLab?.load?.()['perfect-circle'] || {}; return { normal: e.best?.score ?? null, blind: e.blindBest ?? null }; };
const NS = 'http://www.w3.org/2000/svg';
const mini = (p) => { const s = document.createElementNS(NS, 'svg'), a = document.createElementNS(NS, 'path'); s.setAttribute('viewBox', '-24 -24 48 48'); s.setAttribute('aria-hidden', 'true'); a.setAttribute('d', 'M' + p.map((v, i) => (i % 2 ? '' : i ? 'L' : '') + v).join(' ')); s.append(a); return s; };
function paintList() {
  $('#list').replaceChildren(...[...today].sort((a, b) => b.s - a.s).slice(0, 5).map((e) => { const li = document.createElement('li'); if (e === fresh) li.className = 'is-new'; li.append(mini(e.p)); if (e.b) { const m = document.createElement('small'); m.textContent = '눈 감고'; li.append(m); } li.append(e.s.toFixed(1)); return li; }));
  const b = bests(), v = blind ? b.blind : b.normal; $('#best').textContent = v == null ? (blind ? '눈 감고는 아직이에요' : '아직 기록이 없어요') : `${blind ? '눈 감고 ' : ''}최고 ${v.toFixed(1)}`;
}
function remember(r) {
  const b = bests(), prev = blind ? b.blind : b.normal, isBest = prev == null || r.score > prev;
  if (blind) { if (isBest) window.WonderLab?.record({ blindBest: r.score }); } else window.WonderLab?.record({ score: r.score }, (p, q) => q.score > p.score);
  const n = r.pts.length, p = []; for (let i = 0; i <= 44; i++) { const q = r.pts[Math.min(n - 1, Math.round(i / 44 * (n - 1)))]; p.push(+((q.x - r.fit.cx) / r.fit.r * 20).toFixed(1), +((q.y - r.fit.cy) / r.fit.r * 20).toFixed(1)); }
  fresh = { s: r.score, b: blind ? 1 : 0, p }; today.push(fresh); today = today.sort((a, b2) => b2.s - a.s).slice(0, 12); if (!today.includes(fresh)) fresh = null;
  try { localStorage.setItem(TK, JSON.stringify({ d: KEY, l: today })); } catch { /* 저장 불가 */ }
  paintList(); return isBest;
}

/* ---------- 그리기 ---------- */
let run = null, fell = null, patch = null, demoRun = null, grow = 0; // 굴러가는 원, 흘러내린 선, 떼어 낸 자리, 시범
/** 채점한 선을 칠판에서 떼어 굴린다. 돌아오면 그대로 붙인다. */
function setRolling() {
  if (!res?.ok || reduced() || drawing) return; const f = res.fit, s = res.score, col = COL[color]; if (f.r > W * 0.46 || f.r > floor * 0.42) return;
  const w = thick() * 1.7, cut = (g) => { g.lineWidth = w; g.lineCap = g.lineJoin = 'round'; g.beginPath(); raw.forEach((p, i) => (i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y))); g.stroke(); };
  patch = mk(chalk.width, chalk.height); const g = patch.getContext('2d'); g.scale(D, D); cut(g); g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-in'; g.drawImage(chalk, 0, 0); cx.save(); cx.globalCompositeOperation = 'destination-out'; cut(cx); cx.restore();
  say(s >= 95 ? '굴려 보니 소리도 없이 미끄러져요.' : s >= 80 ? '굴려 보니 살짝 덜컹거려요.' : s >= 65 ? '굴려 보니 달걀처럼 뒤뚱거려요.' : '굴려 보니 덜컹덜컹 요란해요.'); audio.tone({ freq: 420, slideTo: 760, dur: 0.16, gain: 0.1, type: 'triangle' });
  let step = 0, last = -1; run = roller({ pts: res.pts.map((p) => [p.x - f.cx, p.y - f.cy]), home: { x: f.cx, y: f.cy }, r: f.r, floor, W, mood: s >= 92 ? 2 : s >= 75 ? 1 : 0, on: {
    go: () => audio.tone({ freq: 620, slideTo: 210, dur: 0.24, gain: 0.07 }),
    thump: (o, v) => { const pan = clamp(o.x / W * 1.6 - 0.8, -0.8, 0.8); audio.tone({ freq: 150 - v * 50 + Math.random() * 14, slideTo: 62, dur: 0.1 + v * 0.06, gain: 0.12 + v * 0.16, type: 'triangle', pan }); audio.noise({ dur: 0.04, gain: 0.1 + v * 0.14, freq: 800 + Math.random() * 500, q: 1.2, pan }); puff(o.x, floor - 8, 3 + v * 12, 60 + v * 80); if (v > 0.3) haptic(v * 14); },
    roll: (o, dt) => { scrape = Math.max(scrape, 0.09); rattle(o.x); const k = Math.floor(o.a / (TAU / 5)); if (s >= 92 && k !== last) { last = k; audio.tone({ freq: 523 * 2 ** ([0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24][step++ % 11] / 12), dur: 0.5, gain: 0.05, type: 'triangle', send: 0.5, pan: clamp(o.x / W * 1.6 - 0.8, -0.8, 0.8) }); } if (s >= 95 && o.x > 0 && o.x < W) for (const [i, c] of [RED, YEL, COL[2]].entries()) { const y = floor - 12 - (i + 0.6) * clamp(o.r * 0.17, 9, 16), x = o.x - o.r * 0.2; seg(o.px ?? x, y, x, y, 5, c, 0.8); } o.px = o.x + o.w * o.r * dt > W + o.r ? undefined : o.x - o.r * 0.2; },
    hop: () => audio.tone({ freq: 240, slideTo: 640, dur: 0.24, gain: 0.08 }), land: (o) => { settle(); clack(); puff(o.x, o.y + f.r * 0.8, 16, 90); if (s >= 95) { jobs = [...Array.from({ length: 18 }, (_, i) => { const a = i / 18 * TAU - Math.PI / 2, q = [1.13, i % 2 ? 1.27 : 1.4].map((k) => [f.cx + Math.cos(a) * f.r * k, f.cy + Math.sin(a) * f.r * k]); return write([q[0], q[1]], { col: [YEL, RED, YEL, COL[2]][i % 4], w: 7, v: 1500 }); }), call(() => { tip = null; })]; for (let i = 0; i < 9; i++) audio.tone({ freq: 523 * 2 ** ([0, 4, 7, 12, 16, 19, 24, 28, 31][i] / 12), at: audio.now + i * 0.07, dur: 0.9, gain: 0.05, type: 'triangle', send: 0.6 }); } }
  } });
}
function settle() { if (patch) cx.drawImage(patch, 0, 0, W, H); patch = null; run = null; }
const sticks = [...document.querySelectorAll('.stick, .eraser')]; let near0 = -1;
function rattle(x) { const i = sticks.findIndex((e) => { const r = e.getBoundingClientRect(); return x > r.left && x < r.right; }); if (i !== near0 && i >= 0) { sticks[i].animate([{ translate: '0 0' }, { translate: '0 -7px', rotate: '-5deg' }, { translate: '0 0', rotate: '3deg' }, { rotate: '0deg' }], { duration: 260 }); audio.noise({ dur: 0.03, gain: 0.13, freq: 2600 + i * 400, q: 3 }); } near0 = i; }
let raw = [], drawing = false, pid = null, live = null, res = null, isBest = false, lx = 0, ly = 0, lt = 0, pv = 0, lid = 0, fade = null, idleAt = 0;
const thick = () => clamp(Math.min(W, H) / 78, 7, 11);
const minR = () => Math.max(36, Math.min(innerWidth, innerHeight) * 0.09);
const say = (t) => { $('#say').textContent = t; };
const buttons = () => { $('#set-idle').hidden = !!res; $('#set-done').hidden = !res; $('#b-sheet').hidden = $('#b-save').hidden = $('#b-share').hidden = !res?.ok; };
const IDLE = () => (blind ? '누르면 눈이 감겨요. 감으로 한 바퀴 그려 보세요.' : '손을 떼지 말고 한 번에 그려 보세요.');
const dirty = () => raw.length > 0 || res;

function clearBoard() { cx.clearRect(0, 0, W, H); }
function begin(e) {
  if (drawing || wiper || (e.pointerType === 'mouse' && e.button)) return; const p = pointIn(fx, e); if (p.y > floor) return;
  e.preventDefault(); wake(); jobs = []; tip = comp = null; run = patch = fell = demoRun = null; quarter = 0;
  if (dirty()) { flush(); smudge(); const c = mk(chalk.width, chalk.height); c.getContext('2d').drawImage(chalk, 0, 0); fade = { c, a: 1 }; clearBoard(); }
  try { fx.setPointerCapture(e.pointerId); } catch { /* 무시 */ }
  drawing = true; pid = e.pointerId; res = null; live = null; fresh = null; pv = 0; raw = [{ x: e.clientX, y: e.clientY, t: e.timeStamp }]; lx = p.x; ly = p.y; lt = e.timeStamp;
  document.body.classList.add('is-drawing'); tap(); haptic(6); puff(p.x, p.y, 8); seg(p.x, p.y, p.x + 0.1, p.y, thick(), COL[color]); buttons(); say(blind ? '한 바퀴 돌았다 싶으면 손을 떼세요.' : '시작한 곳까지 이어 주세요.');
}
function move(e) {
  if (!drawing || e.pointerId !== pid) return; const list = e.getCoalescedEvents?.() || [];
  for (const q of list.length ? list : [e]) {
    const last = raw[raw.length - 1], d = Math.hypot(q.clientX - last.x, q.clientY - last.y); if (d < 0.75) continue;
    raw.push({ x: q.clientX, y: q.clientY, t: q.timeStamp });
    const v = d / Math.max(1, q.timeStamp - lt) * 1000; pv = lerp(pv, v, 0.3); lt = q.timeStamp;
    const s = Math.max(1, Math.round(Math.hypot(q.clientX - lx, q.clientY - ly) / 5)), w = thick() * lerp(1.08, 0.86, clamp(pv / 2200)), x0 = lx, y0 = ly;
    for (let i = 1; i <= s; i++) { const x = lerp(x0, q.clientX, i / s), y = lerp(y0, q.clientY, i / s); seg(lx, ly, x, y, w * (0.94 + Math.random() * 0.12), COL[color], lerp(1, 0.78, clamp(pv / 2600))); lx = x; ly = y; }
    if (Math.random() < 0.55) puff(q.clientX, q.clientY, 1, 30, COL[color]);
  }
  scrape = Math.max(scrape, clamp(pv / 1100, 0.12, 1)); live = liveEstimate(raw);
}
function end(e) {
  if (!drawing || (e && e.pointerId !== pid)) return; drawing = false; pid = null; document.body.classList.remove('is-drawing'); tap(0.6);
  res = analyze(raw, { minR: minR() }); window.__lab.res = res;
  if (res.ok) judge(); else reject(); buttons();
}
for (const [t, f] of [['pointerdown', begin], ['pointermove', move], ['pointerup', end], ['pointercancel', end], ['lostpointercapture', end]]) fx.addEventListener(t, f);
fx.addEventListener('touchstart', (e) => e.preventDefault(), { passive: false });

/** 볼록하거나 오목한 구간을 빨간 분필로 짚는다. */
function hatch(r, kind) {
  const d = r.devs, P = r.pts, f = r.fit; let m = 0; for (let i = 0; i < d.length; i++) if (kind * d[i] > kind * d[m]) m = i; if (Math.abs(d[m]) < 0.005) return [];
  let a = m, b = m; const lim = Math.abs(d[m]) * 0.45; while (a > 0 && kind * d[a - 1] > lim) a--; while (b < d.length - 1 && kind * d[b + 1] > lim) b++;
  const gap = Math.max(1, Math.round((b - a) / clamp((b - a) * TAU * f.r / d.length / 9, 3, 16))), zig = [];
  for (let i = a, k = 0; i <= b; i += gap, k++) { const p = P[i], q = Math.atan2(p.y - f.cy, p.x - f.cx), l = Math.max(7, Math.abs(d[i]) * f.r * 0.5 + 4), c = f.r * (1 + d[i] / 2), s = k % 2 ? 1 : -1; zig.push([f.cx + Math.cos(q) * (c + l * s), f.cy + Math.sin(q) * (c + l * s)], [f.cx + Math.cos(q) * (c - l * s), f.cy + Math.sin(q) * (c - l * s)]); }
  if (zig.length < 2) return [];
  const p = P[m], q = Math.atan2(p.y - f.cy, p.x - f.cx), px = W < 760 ? 24 : 30, rr = f.r * (1 + Math.max(0, d[m])) + 24, label = `${kind > 0 ? '볼록' : '오목'} ${kind > 0 ? '+' : '−'}${Math.abs(d[m] * 100).toFixed(1)}%`; cx.font = `${px}px ${PEN}`; const w = cx.measureText(label).width, c = Math.cos(q), s = Math.sin(q);
  let x = f.cx + c * rr + c * w / 2, y = f.cy + s * rr + s * px * 0.4 + px * 0.3; x = clamp(x, 22 + w / 2, W - 22 - w / 2); y = clamp(y, 40 + px, floor - 26);
  const hits = () => { const dx = Math.max(0, Math.abs(x - f.cx) - w / 2 - 4), dy = Math.max(0, Math.abs(y - px * 0.3 - f.cy) - px * 0.5); return Math.hypot(dx, dy) < f.r * (1 + Math.max(0, d[m])) + 5; };
  const y0 = y; for (let i = 0; i < 60 && hits(); i++) y += s >= 0 ? 4 : -4;
  if (y > floor - 24 || y < 46) y = y0; // 바깥 자리가 없으면 그대로 둔다
  return [write(zig, { col: RED, w: 3.6, v: 1500 }), text(label, x, y, px, RED)];
}
const flower = (x, y, r) => { const p = []; for (let i = 0; i <= 26; i++) { const a = i / 26 * TAU * 2 - 1.5, q = r * 0.12 + r * 0.3 * i / 26; p.push([x + Math.cos(a) * q, y + Math.sin(a) * q]); } for (let i = 0; i <= 100; i++) { const a = i / 100 * TAU - 1.5, q = r * (0.62 + 0.36 * Math.abs(Math.sin(a * 2.5 + 0.6))); p.push([x + Math.cos(a) * q, y + Math.sin(a) * q]); } return p; };
function judge() {
  const f = res.fit, a0 = Math.atan2(raw[0].y - f.cy, raw[0].x - f.cx); isBest = remember(res); const s = res.score.toFixed(1), sr = `${s}점, ${grade(res.score)}. 반지름 오차 ${(res.rms * 100).toFixed(1)}퍼센트.`; $('#sr').textContent = sr;
  const inside = f.r > 92; let h = clamp(f.r * 0.5, 54, 150), y = f.cy - h * 0.12, x = clamp(f.cx, h * 1.5, W - h * 1.5);
  if (!inside) { y = f.cy + f.r + h * 0.95; if (y + h > floor - 30) y = f.cy - f.r - h * 1.3; }
  y = clamp(y, 30 + h / 2, floor - h - 20); let px = clamp(f.r * 0.19, 26, 46); cx.font = `${px}px ${PEN}`; const g = grade(res.score), gw = cx.measureText(g).width; if (inside && gw > f.r * 1.55) px *= f.r * 1.55 / gw;
  const good = res.score >= 95 || (isBest && res.score >= 80 && today.length > 1), fr = clamp(f.r * 0.2, 26, 44); let fr2 = 0, fxx = f.cx + f.r + fr + 40, fy = f.cy - f.r * 0.6; if (fxx + fr + 30 > W) { fxx = clamp(f.cx + f.r * 0.62, 60, W - fr - 40); fy = f.cy + f.r + fr + 26; if (fy + fr + 34 > floor) fy = f.cy - f.r - fr - 30; if (fy - fr < 150) { fxx = f.cx; fy = Math.min(f.cy + f.r * 0.6, floor - fr - 40); fr2 = Math.min(fr, f.r * 0.17); } }
  jobs = [wait(blind ? 0.55 : 0.12), compass(f, a0, res.dir), off(), ...hatch(res, 1), ...hatch(res, -1), ...number(s, x, y, h, COL[0]), text(g, x, y + h * 0.5 + px * 1.05, px, COL[0]), ...(good ? [call(bell), write(flower(fxx, fy, fr2 || fr), { col: RED, w: fr2 ? 3 : 4, v: 1900 }), text(res.score >= 95 ? '참 잘했어요' : '새 기록', fxx, fy + (fr2 ? fr2 + 18 : fr + 26), fr2 ? 22 : 28, RED)] : []), call(() => { tip = null; }), wait(0.45), call(setRolling)];
  say(isBest && today.length > 1 ? '지금까지 가장 둥근 원이에요.' : '노란 선이 여러분의 원에 가장 가까운 진짜 원이에요.'); if (reduced()) flush();
}
function reject() {
  const s = raw[0], e = raw[raw.length - 1]; $('#sr').textContent = `${res.title}. ${res.reason}`; say(res.reason); const mx = W / 2, my = clamp(floor * 0.52, 190, floor - 60), px = W < 760 ? 48 : 66;
  const ring = (p) => write(Array.from({ length: 19 }, (_, i) => [p.x + Math.cos(i / 18 * TAU) * 13, p.y + Math.sin(i / 18 * TAU) * 13]), { col: RED, w: 3.4, v: 700 });
  const slip = call(() => { fell = reduced() ? null : limp(raw, floor, W); if (!fell) return; smudge(); clearBoard(); audio.tone({ freq: 520, slideTo: 130, dur: 0.55, gain: 0.09, type: 'triangle' }); });
  jobs = [wait(blind ? 0.55 : 0.3), slip, wait(0.25), ...(res.code === 'partial' || res.code === 'reverse' ? [ring(s), ring(e)] : []), text(res.title, mx, my, px, COL[0]), call(() => { tip = null; })]; if (reduced()) flush();
}
/** 지우개로 쓸어 낸다. */
function wipe() {
  if (drawing || wiper) return; wake(); if (!dirty()) { audio.noise({ dur: 0.12, gain: 0.2, freq: 500 }); puff(W / 2, floor - 30, 8); return; }
  flush(); if (run) settle(); smudge(); jobs = []; tip = comp = null; if (fell) { fell = null; puff(W / 2, floor - 10, 24, 120); }
  const f = res?.fit, big = f && f.r < 3000, x0 = big ? clamp(f.cx - f.r - 150, 0, W) : 0, x1 = big ? clamp(f.cx + f.r + 150, 0, W) : W, y0 = big ? clamp(f.cy - f.r - 70, 0, floor) : 60, y1 = big ? clamp(f.cy + f.r + 90, 0, floor) : floor, n = Math.max(3, Math.min(6, Math.round((y1 - y0) / 110)));
  const pts = []; for (let i = 0; i <= n; i++) { const y = lerp(y0 + 30, y1 - 30, i / n); pts.push(i % 2 ? [x1 - 40, y] : [x0 + 40, y]); }
  res = null; raw = []; live = null; fresh = null; window.__lab.res = null; paintList(); buttons(); say(IDLE()); idleAt = 0;
  if (reduced()) { clearBoard(); return; } wiper = { pts, t: 0, T: 0.16 * n + 0.15, x: pts[0][0], y: pts[0][1] };
}
function stepWipe(dt) {
  const w = wiper, n = w.pts.length - 1, o = [w.x, w.y]; w.t += dt; const u = clamp(w.t / w.T) * n, i = Math.min(n - 1, u | 0), k = ease(u - i), a = w.pts[i], b = w.pts[i + 1]; w.x = lerp(a[0], b[0], k); w.y = lerp(a[1], b[1], k) + Math.sin(k * Math.PI) * 16;
  cx.save(); cx.globalCompositeOperation = 'destination-out'; cx.lineWidth = 128; cx.lineCap = 'round'; cx.beginPath(); cx.moveTo(...o); cx.lineTo(w.x, w.y); cx.stroke(); cx.restore();
  if (i !== w.i) { w.i = i; audio.noise({ dur: w.T / n * 1.3, gain: 0.26, freq: 620, slideTo: 380, q: 0.7, pan: i % 2 ? -0.3 : 0.3 }); } puff(w.x, w.y + 40, 3, 60); if (w.t >= w.T) { wiper = null; clearBoard(); audio.noise({ dur: 0.07, gain: 0.3, freq: 300, q: 1 }); puff(w.x, w.y, 20, 90); }
}

/* ---------- 덧그림: 컴퍼스, 분필, 먼지, 눈꺼풀, 나뭇잎 그림자 ---------- */
const leafy = mk(260, 260); { const g = leafy.getContext('2d'), r = rng(5); g.fillStyle = '#04140c'; for (let i = 0; i < 26; i++) { const a = r() * TAU, d = 20 + r() * 90; g.save(); g.translate(130 + Math.cos(a) * d, 130 + Math.sin(a) * d); g.rotate(a + r()); g.beginPath(); g.ellipse(0, 0, 24 + r() * 14, 8 + r() * 5, 0, 0, TAU); g.fill(); g.restore(); } }
const soft = mk(300, 300); { const g = soft.getContext('2d'); g.globalAlpha = 0.05; for (let i = 0; i < 60; i++) { const a = i * 2.4, d = Math.sqrt(i / 60) * 13; g.drawImage(leafy, 20 + Math.cos(a) * d, 20 + Math.sin(a) * d); } }
function drawStick(x, y, col, a = 1, lean = -0.9) { fc.save(); fc.globalAlpha = a; fc.translate(x, y); fc.fillStyle = 'rgba(6,16,10,.3)'; fc.save(); fc.translate(7, 9); fc.rotate(lean); fc.fillRect(0, -6, 56, 12); fc.restore(); fc.rotate(lean); const g = fc.createLinearGradient(0, -7, 0, 7); g.addColorStop(0, '#fff'); g.addColorStop(0.35, col); g.addColorStop(1, '#8e8f82'); fc.fillStyle = g; fc.beginPath(); fc.roundRect(0, -6.5, 58, 13, [2, 5, 5, 2]); fc.fill(); fc.restore(); }
function drawCompass(c) {
  const len = clamp(c.r * 0.9, 120, 460) , half = c.r / 2, up = Math.sqrt(Math.max(len * len - half * half, 60 * 60)), L = Math.hypot(half, up), sc = clamp(L / 260, 0.6, 1.25);
  const leg = (x, y, hx, hy, shade) => { const a = Math.atan2(hy - y, hx - x), l = Math.hypot(hx - x, hy - y); fc.save(); fc.translate(x, y); fc.rotate(a); if (shade) { fc.fillStyle = 'rgba(5,14,9,.3)'; fc.beginPath(); fc.roundRect(10, -10 * sc, l, 20 * sc, 8); fc.fill(); } else { fc.fillStyle = '#b9bcbd'; fc.beginPath(); fc.moveTo(0, 0); fc.lineTo(26 * sc, -5 * sc); fc.lineTo(26 * sc, 5 * sc); fc.fill(); const g = fc.createLinearGradient(0, -10 * sc, 0, 10 * sc); g.addColorStop(0, '#f0c98d'); g.addColorStop(0.45, '#d9a25d'); g.addColorStop(1, '#93612d'); fc.fillStyle = g; fc.beginPath(); fc.roundRect(24 * sc, -9 * sc, l - 24 * sc, 18 * sc, 6); fc.fill(); fc.strokeStyle = 'rgba(90,48,14,.3)'; fc.lineWidth = 1; for (const q of [-4, 0.5, 4.5]) { fc.beginPath(); fc.moveTo(34 * sc, q * sc); fc.lineTo(l - 10, q * 0.7 * sc); fc.stroke(); } } fc.restore(); };
  const s = -c.dir; fc.save(); fc.globalAlpha = c.alpha; fc.translate(c.cx, c.cy); fc.rotate(c.a); const hx = half, hy = s * up; fc.save(); fc.rotate(-c.a); fc.translate(13, 17); fc.rotate(c.a); leg(0, 0, hx, hy, 1); leg(c.r, 0, hx, hy, 1); fc.restore();
  leg(0, 0, hx, hy); const la = Math.atan2(hy, hx - c.r); fc.save(); fc.translate(c.r, 0); fc.rotate(la); fc.fillStyle = YEL; fc.fillRect(0, -5, 30, 10); fc.restore(); leg(c.r + Math.cos(la) * 16, Math.sin(la) * 16, hx, hy);
  fc.fillStyle = '#4d5355'; fc.beginPath(); fc.arc(hx, hy, 17 * sc, 0, TAU); fc.fill(); fc.fillStyle = '#c3c8c9'; fc.beginPath(); fc.arc(hx - 1, hy - 1, 12 * sc, 0, TAU); fc.fill(); fc.fillStyle = '#6d7375'; fc.fillRect(hx - 8 * sc, hy - 1.5, 16 * sc, 3);
  fc.fillStyle = '#e4e7e6'; fc.beginPath(); fc.arc(0, 0, 4, 0, TAU); fc.fill(); fc.restore();
}
function drawLids(k) {
  const m = floor * 0.56, up = lerp(-70, m, k), lo = lerp(H + 70, m, k), b = lerp(46, clamp(H * 0.05, 20, 40), k), lash = (y) => { const n = Math.round(clamp(W / 17, 24, 64)), q = (t) => y - b / 2 + 4 * b * t * (1 - t); fc.lineCap = 'round'; fc.strokeStyle = 'rgba(24,8,5,.85)'; fc.lineWidth = 5; fc.beginPath(); fc.moveTo(0, q(0)); fc.quadraticCurveTo(W / 2, y + b * 1.5, W, q(1)); fc.stroke(); fc.strokeStyle = '#1a0a07'; for (let i = 1; i < n; i++) { const t = i / n + Math.sin(i * 7.1) * 0.004, x = t * W, l = clamp(H * 0.055, 24, 46) * (0.72 + 0.28 * Math.sin(i * 2.3)) * (0.75 + 0.6 * Math.abs(t - 0.5)), o = (t - 0.5) * l * 1.5, Q = q(t); fc.lineWidth = 2.6; fc.beginPath(); fc.moveTo(x, Q); fc.quadraticCurveTo(x + o * 0.35, Q + l * 0.95, x + o, Q + l); fc.stroke(); } fc.strokeStyle = 'rgba(30,8,4,.28)'; fc.lineWidth = 7; fc.beginPath(); fc.moveTo(0, q(0) - H * 0.13); fc.quadraticCurveTo(W / 2, y + b * 0.7 - H * 0.13, W, q(1) - H * 0.13); fc.stroke(); };
  let g = fc.createLinearGradient(0, up - H * 0.6, 0, up + b); g.addColorStop(0, '#2a110c'); g.addColorStop(0.75, '#4b2018'); g.addColorStop(1, '#6a3124'); fc.fillStyle = g; fc.beginPath(); fc.moveTo(0, -5); fc.lineTo(0, up - b / 2); fc.quadraticCurveTo(W / 2, up + b * 1.5, W, up - b / 2); fc.lineTo(W, -5); fc.fill();
  g = fc.createLinearGradient(0, lo - b, 0, lo + H * 0.5); g.addColorStop(0, '#5f2a1f'); g.addColorStop(1, '#2a110c'); fc.fillStyle = g; fc.beginPath(); fc.moveTo(0, H + 5); fc.lineTo(0, lo - b / 2 * (k > 0.5 ? 1 : -1) * (k > 0.5 ? 1 : 1)); fc.quadraticCurveTo(W / 2, k > 0.5 ? lo + b * 1.5 : lo - b * 1.5, W, lo - b / 2 * (k > 0.5 ? 1 : -1)); fc.lineTo(W, H + 5); fc.fill();
  if (k > 0.9) { const q = fc.createRadialGradient(W * 0.62, H * 0.2, 0, W * 0.62, H * 0.2, W * 0.6); q.addColorStop(0, 'rgba(255,120,60,.16)'); q.addColorStop(1, 'rgba(255,120,60,0)'); fc.fillStyle = q; fc.fillRect(0, 0, W, H); }
  lash(up);
}
const chalky = (col, a = 1) => (g) => { g.globalAlpha = a * 0.5; g.strokeStyle = col; g.stroke(); g.globalAlpha = a; g.strokeStyle = grain(col, 0.42); g.stroke(); };
function render(_, dt, time) {
  if (view.w !== W) size(); fc.clearRect(0, 0, W, H); const calm = reduced(); hum(); grow = damp(grow, 0, 7, dt);
  scrape = damp(scrape, 0, 16, dt); if (scr) { const t = audio.now; scr.g.gain.setTargetAtTime(scrape * 0.17 * (0.8 + Math.random() * 0.4), t, 0.012); scr.a.frequency.setTargetAtTime(2600 + scrape * 1700, t, 0.03); }
  for (let left = Math.max(dt, 0.0001); jobs.length && left > 0;) { if (!jobs[0].step(left)) break; jobs.shift(); left = Math.min(left, 0.004) - 0.001; }
  if (wiper) stepWipe(dt);
  if (fade) { fade.a -= dt * 4; if (fade.a <= 0) fade = null; else { fc.globalAlpha = fade.a; fc.drawImage(fade.c, 0, 0, W, H); fc.globalAlpha = 1; } }
  // 햇빛 속 나뭇잎과 먼지
  const u = Math.min(W * 0.34, H * 0.42), sw = calm ? 0 : Math.sin(time * 0.7) * 9 + Math.sin(time * 1.9) * 3; fc.save(); fc.globalAlpha = 0.3; fc.translate(W * 0.56 + u * 0.75, H * 0.1 + u * 0.35); fc.rotate(sw * 0.006); fc.drawImage(soft, -u * 0.6 + sw, -u * 0.5, u * 1.1, u * 1.1); fc.restore();
  fc.fillStyle = '#fff3cf'; for (const m of motes) { const x = W * 0.44 + m.x * u * 1.5 + (calm ? 0 : Math.sin(time * 0.23 + m.p) * 26), y = H * 0.08 + (m.y * u * 1.7 + (calm ? 0 : time * 5 * m.s)) % (u * 1.7); fc.globalAlpha = 0.22 + 0.2 * Math.sin(time * 0.8 + m.p); fc.fillRect(x, y, m.s, m.s); } fc.globalAlpha = 1;
  // 처음 보는 사람에게 보여 주는 점선 원
  idleAt += dt; if (drawing || dirty() || wiper) demoRun = null; else { const r = Math.min(W * 0.32, floor * (H < 500 ? 0.3 : 0.27)), x = W / 2, y = lerp(0, floor, H < 500 ? 0.5 : W < 760 ? 0.6 : 0.54), k = calm ? 1 : ease(clamp(idleAt / 2)), al = clamp(idleAt * 2) * (calm ? 1 : clamp((2.25 - idleAt) * 5)), a0 = -1.9, egg = (a) => 1 + 0.045 * Math.sin(a * 2 + 0.6) + 0.02 * Math.sin(a * 3);
    if (!calm && idleAt > 2.2 && !demoRun) demoRun = roller({ pts: Array.from({ length: 96 }, (_, i) => { const a = i / 96 * TAU; return [Math.cos(a) * r * egg(a), Math.sin(a) * r * egg(a)]; }), home: { x, y }, r, floor, W, mood: 1, on: { thump: (o, v) => puff(o.x, floor - 8, 2 + v * 6, 50 + v * 60), land: () => { demoRun = null; idleAt = 0; }, roll: () => {} } });
    if (demoRun) { demoRun.step(dt); demoRun?.draw(fc, chalky(COL[color], 0.8), 5); }
    fc.strokeStyle = '#eef0e0'; fc.lineWidth = 2.4; fc.lineCap = 'round'; fc.setLineDash([2, 10]); fc.globalAlpha = 0.45; fc.beginPath(); fc.arc(x, y, r, 0, TAU); fc.stroke(); fc.setLineDash([]); if (!demoRun) { fc.globalAlpha = al * 0.55; fc.lineWidth = 5; fc.beginPath(); for (let i = 0; i <= 60; i++) { const q = a0 + k * TAU * i / 60, e = calm ? 1 : egg(q); fc[i ? 'lineTo' : 'moveTo'](x + Math.cos(q) * r * e, y + Math.sin(q) * r * e); } fc.stroke(); fc.globalAlpha = 1; const a = a0 + k * TAU, e = calm ? 1 : egg(a); drawStick(x + Math.cos(a) * r * e, y + Math.sin(a) * r * e, COL[color], al); } fc.globalAlpha = 1; }
  if (fell) { fell.step(dt, (q, v) => { audio.noise({ dur: 0.05, gain: 0.05 + v * 0.14, band: 'lowpass', freq: 500 + Math.random() * 400, pan: q.x / W - 0.5 }); puff(q.x, floor - 6, 2, 50); }); fell.draw(fc, chalky(COL[color]), thick()); fc.globalAlpha = 1; }
  if (run) { const o = run; o.step(dt); if (run) o.draw(fc, chalky(COL[color]), thick()); fc.globalAlpha = 1; }
  // 그리는 동안: 돈 각도와 지금 점수
  if (drawing && !blind && live && live.sweepDeg > 60) { const f = live.fit, x = clamp(f.cx, 70, W - 70), y = clamp(f.cy, 70, floor - 50), deg = Math.min(360, Math.round(live.sweepDeg)); fc.textAlign = 'center'; fc.fillStyle = '#f3f1e4'; fc.globalAlpha = 0.85; fc.font = `${clamp(f.r * 0.5, 46, 104) * (1 + grow * 0.35)}px ${PEN}`; if (live.score >= 95) fc.fillStyle = YEL; fc.fillText(live.score.toFixed(1), x, y + 10); fc.fillStyle = '#f3f1e4'; fc.font = `25px ${PEN}`; fc.globalAlpha = 0.75; fc.fillText(deg < 330 ? `${deg}°` : '이제 손을 떼세요', x, y + 42); fc.globalAlpha = 1; }
  if (comp) { comp.alpha = comp.out ? (comp.alpha ?? 1) - dt * 4 : comp.on; if (comp.alpha <= 0) comp = null; else drawCompass(comp); }
  if (tip && jobs.length) drawStick(tip.x, tip.y, tip.col);
  if (wiper) { const { x, y } = wiper; fc.save(); fc.translate(x, y); fc.rotate(-0.22); fc.fillStyle = 'rgba(6,16,10,.35)'; fc.fillRect(-58, -18, 124, 56); const g = fc.createLinearGradient(0, -28, 0, 28); g.addColorStop(0, '#5a8fd2'); g.addColorStop(1, '#264b80'); fc.fillStyle = g; fc.beginPath(); fc.roundRect(-64, -28, 128, 56, 7); fc.fill(); fc.fillStyle = 'rgba(255,255,255,.16)'; fc.fillRect(-58, -22, 116, 7); fc.restore(); }
  if (drawing && !blind) drawStick(lx, ly, COL[color], 0.95);
  for (let i = dust.length - 1; i >= 0; i--) { const p = dust[i]; p.vy += 130 * dt; p.vx *= 1 - dt; p.x += p.vx * dt; p.y += p.vy * dt; p.a -= dt * 0.55; if (p.a <= 0 || p.y > floor + 6) { dust.splice(i, 1); continue; } fc.globalAlpha = p.a; fc.fillStyle = p.col; fc.fillRect(p.x, p.y, p.s, p.s); } fc.globalAlpha = 1;
  lid = calm ? (drawing && blind ? 1 : 0) : damp(lid, blind ? (drawing ? 1 : res ? 0 : 0.13) : 0, drawing ? 16 : 7, dt); if (lid > 0.01) drawLids(lid);
  if (drawing && blind) { fc.fillStyle = 'rgba(255,190,150,.2)'; fc.beginPath(); fc.arc(lx, ly, 13, 0, TAU); fc.fill(); }
}

/* ---------- 채점표 ---------- */
const f1 = (v) => v.toFixed(1);
function graph(r) {
  const w = 480, h = 150, l = 44, t = 10, iw = w - l - 10, ih = h - 34, max = Math.max(0.02, ...r.profile.map((p) => Math.abs(p.dev))), lim = Math.ceil(max * 50) / 50, X = (d) => l + clamp(d / 360) * iw, Y = (v) => t + ih / 2 - v / lim * ih / 2, st = Math.max(1, r.profile.length / 240 | 0); let d = ''; r.profile.forEach((p, i) => { if ((i % st && i !== r.profile.length - 1) || p.deg > 360) return; d += `${d ? 'L' : 'M'}${f1(X(p.deg))} ${f1(Y(p.dev))}`; });
  return `<svg viewBox="0 0 ${w} ${h}" class="graph" role="img" aria-label="시작점부터 각도에 따른 반지름 오차. 위는 볼록, 아래는 오목이에요."><g>${[0, 90, 180, 270, 360].map((q) => `<line class="g-grid" x1="${X(q)}" x2="${X(q)}" y1="${t}" y2="${t + ih}"/><text class="g-lab" x="${X(q)}" y="${h - 6}" text-anchor="middle">${q}°</text>`).join('')}</g><line class="g-zero" x1="${l}" x2="${l + iw}" y1="${Y(0)}" y2="${Y(0)}"/><text class="g-lab" x="${l - 6}" y="${t + 10}" text-anchor="end">+${Math.round(lim * 100)}%</text><text class="g-lab" x="${l - 6}" y="${t + ih}" text-anchor="end">−${Math.round(lim * 100)}%</text><path class="g-area" d="${d}L${X(Math.min(360, r.profile[r.profile.length - 1].deg))} ${Y(0)}L${X(0)} ${Y(0)}Z"/><path class="g-line" d="${d}"/></svg>`;
}
function openSheet() {
  const r = res; if (!r?.ok) return; const q = r.closeKind === 'gap' ? (r.closeDeg < 1 ? '딱 맞게 닫혔어요' : `${Math.round(r.closeDeg)}° 비었어요`) : `${Math.round(r.closeDeg * 2)}° 겹쳤어요`, n = r.pts.length, path = 'M' + Array.from({ length: 90 }, (_, i) => { const p = r.pts[Math.round(i / 89 * (n - 1))]; return `${f1((p.x - r.fit.cx) / r.fit.r * 48)} ${f1((p.y - r.fit.cy) / r.fit.r * 48)}`; }).join('L');
  $('#sheet-b').innerHTML = `<div class="mark"><svg viewBox="-60 -60 120 120" aria-hidden="true"><circle r="48" fill="none" stroke="#c39a2d" stroke-width="1.4"/><path d="${path}" fill="none" stroke="#2c2620" stroke-width="2.4" stroke-linejoin="round"/></svg><div><h2 id="sheet-t" class="k-sr">채점표</h2><p class="num">${f1(r.score)}<small> / 100</small></p><p><b>${grade(r.score)}</b></p><p>${blind ? '눈 감고, ' : ''}${r.dir > 0 ? '시계 방향' : '시계 반대 방향'}으로 ${Math.round(r.sweepDeg)}°</p></div></div>
  <table><tr><th>둥글기</th><td><b>오차 ${f1(r.rms * 100)}%</b><span>맞춘 원에서 평균 ${f1(r.rmsPx)}px 벗어났어요.</span></td></tr><tr><th>닫힘</th><td><b>${q}</b><span>${r.closurePenalty >= 0.1 ? `${f1(r.closurePenalty)}점을 깎았어요.` : '깎은 점수가 없어요.'}</span></td></tr><tr><th>고르기</th><td><b>${f1(r.uniform * 100)}%</b><span>15°씩 나눈 구간의 가장 큰 차이. 참고용이에요.</span></td></tr><tr><th>손의 속도</th><td><b>${r.speedCV == null ? '재지 못함' : `변동 ${Math.round(r.speedCV * 100)}%`}</b><span>작을수록 일정해요. 참고용이에요.</span></td></tr></table>
  <figure><figcaption>시작점부터 돌면서 본 오차</figcaption>${graph(r)}</figure><button class="k-btn" type="button" data-close>닫기</button>`; $('#sheet').showModal();
}
async function picture() {
  flush(); if (run) settle(); const c = mk(W * D, floor * D), g = c.getContext('2d'); g.drawImage(board, 0, 0); g.drawImage(chalk, 0, 0); g.scale(D, D); g.fillStyle = '#f3f1e4'; g.globalAlpha = 0.85; g.font = `24px ${PEN}`; g.textAlign = 'right'; g.fillText(`${$('#day').textContent} · 이상한 실험실`, W - 28, floor - 16); return savePNG(c, `완벽한 원 ${f1(res.score)}점`);
}

/* ---------- 조작부 ---------- */
for (const d of $$('dialog')) d.addEventListener('click', (e) => { if (e.target === d || e.target.closest('[data-close]')) d.close(); });
for (const b of $$('.stick')) b.addEventListener('click', () => { color = +b.dataset.c; for (const o of $$('.stick')) o.setAttribute('aria-checked', String(o === b)); wake(); tap(0.7); });
$('#b-erase').onclick = $('#b-again').onclick = wipe; $('#b-sheet').onclick = openSheet; $('#b-save').onclick = picture; $('#b-help').onclick = () => $('#help').showModal();
$('#b-share').onclick = () => window.WonderLab?.share({ title: '완벽한 원 그리기', text: `손으로 ${blind ? '눈 감고 ' : ''}원을 그려서 ${f1(res.score)}점 나왔어요 (${grade(res.score)}). 당신은 몇 점?` });
$('#b-blind').onclick = () => { blind = !blind; $('#b-blind').setAttribute('aria-pressed', String(blind)); say(IDLE()); paintList(); };
audio.bindMute($('#b-mute'));
addEventListener('keydown', (e) => { if ($('dialog[open]') || e.ctrlKey || e.metaKey || e.altKey) return; if (e.key === 'Escape' || e.code === 'KeyR') { if (dirty()) wipe(); } });

window.__lab = { res: null, get floor() { return floor; }, get busy() { return jobs.length > 0 || !!wiper; }, get drawing() { return drawing; }, get lid() { return lid; }, get rolling() { return run?.state || null; }, get fell() { return !!fell; }, get today() { return today; }, analyze, flush };
size(); paintList(); buttons(); say(IDLE());
document.fonts?.load(`40px "Nanum Pen Script"`, '원의 둘레 πr0123456789').then(() => { if (!dirty()) paintBoard(); });
loop({ render });
