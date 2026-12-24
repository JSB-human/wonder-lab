import { $, clamp, lerp, damp, fitCanvas, pointIn, audio, loop, haptic, reduced, rng } from '../lib/kit.js';
import { fx } from '../lib/fx.js';

/* ---------- 배음 ---------- */
const M = 32, TAU = Math.PI * 2;
/** f(θ) = Σ amp[n]·sin((n+1)θ + ph[n]) */
const st = { amp: new Float32Array(M), ph: new Float32Array(M), n: 32, semi: 12, name: '사각파' };
const show = new Float32Array(M), kick = new Float32Array(M); // 화면에서 부드럽게 따라가는 값, 울릴 때 부푸는 값
export const at = (a, p, th, n = M) => { let s = 0; for (let i = 0; i < n; i++) if (a[i]) s += a[i] * Math.sin((i + 1) * th + p[i]); return s; };
/** 손으로 그린 한 주기(고른 간격의 표본)를 배음으로 나눈다 */
export function analyse(y) {
  const N = y.length, amp = new Float32Array(M), ph = new Float32Array(M);
  for (let n = 1; n <= M; n++) { let s = 0, c = 0; for (let i = 0; i < N; i++) { const w = TAU * n * i / N; s += y[i] * Math.sin(w); c += y[i] * Math.cos(w); } s *= 2 / N; c *= 2 / N; amp[n - 1] = Math.hypot(s, c); ph[n - 1] = Math.atan2(c, s); }
  return { amp, ph };
}
const F0 = () => 440 * 2 ** ((st.semi - 24) / 12); // 라2(110Hz) ~ 라4(440Hz)
const NM = ['라', '라♯', '시', '도', '도♯', '레', '레♯', '미', '파', '파♯', '솔', '솔♯'], nname = (s) => `${NM[s % 12]}${s < 3 ? 2 : s < 15 ? 3 : 4}`;
const formant = (fs) => (n) => { const f = 165 * n; let v = 0; for (const [c, b, g] of fs) v += g / Math.sqrt((1 - (f / c) ** 2) ** 2 + (f * b / c / c) ** 2); return v / n ** 1.1; };
const PRE = [
  ['사인파', (n) => (n === 1 ? 1 : 0)], ['사각파', (n) => (n % 2 ? 1 / n : 0)], ['톱니파', (n) => 1 / n], ['삼각파', (n) => (n % 2 ? 1 / (n * n) : 0), (n) => (n % 4 === 3 ? Math.PI : 0)],
  ['오르간', (n) => ({ 1: 1, 2: 0.8, 3: 0.6, 4: 0.4, 6: 0.35, 8: 0.5 }[n] || 0)], ['좁은 펄스', (n) => Math.abs(Math.sin(n * Math.PI * 0.12)) / n * 1.6, (n) => (Math.sin(n * Math.PI * 0.12) < 0 ? Math.PI : 0)],
  ['아', formant([[780, 110, 1], [1220, 130, 0.7], [2600, 200, 0.25]])], ['이', formant([[290, 70, 1], [2250, 180, 0.35], [3000, 220, 0.25]])]
];
function preset(i, quiet) {
  const [name, a, p] = PRE[i]; let mx = 0; for (let n = 1; n <= M; n++) { st.amp[n - 1] = a(n); st.ph[n - 1] = p ? p(n) : 0; mx = Math.max(mx, st.amp[n - 1]); } for (let k = 0; k < M; k++) st.amp[k] /= mx;
  st.name = name; drawn = null; build = null; changed(); if (!quiet) { for (let k = 0; k < M; k++) kick[k] = st.amp[k] > 0.02 ? 1 : 0; msg({ 사인파: '동그라미 하나만 돌면 가장 맑은 소리가 나요.', 사각파: '홀수 배음만 1, 1/3, 1/5로 더하면 네모가 돼요.', 톱니파: '모든 배음을 1/n로 더하면 톱니가 돼요.', 삼각파: '홀수 배음을 1/n²로, 하나 건너 뒤집어 더해요.', 오르간: '몇 개만 골라 더하면 오르간처럼 울려요.', '좁은 펄스': '작은 동그라미가 많을수록 뾰족하고 까슬해요.', 아: "성대 소리에서 '아' 할 때 울리는 배음만 키운 흉내예요.", 이: "'이'는 아주 높은 배음이 다시 커지는 것이 특징이에요." }[name] || ''); }
}

/* ---------- 소리: 화면과 같은 배음 표를 그대로 진동자에 넣어 짧은 가락으로 들려준다 ---------- */
let on = false, an = null, bus = null, dirty = 0, wavC = null, wavKey = '', voices = new Set(), nextT = 0, step = 0, rootT = 0;
const norm = () => { let e = 0; for (let i = 0; i < st.n; i++) e += st.amp[i] ** 2; e = Math.sqrt(e / 2); let pk = 0; for (let k = 0; k < 256; k++) pk = Math.max(pk, Math.abs(at(st.amp, st.ph, k / 256 * TAU, st.n))); return { e, pk, g: e < 1e-4 ? 0 : Math.min(0.13 / e, 0.4 / pk) }; };
export function waveOf(c) { const re = new Float32Array(M + 1), im = new Float32Array(M + 1); for (let i = 0; i < st.n; i++) { re[i + 1] = st.amp[i] * Math.sin(st.ph[i]); im[i + 1] = st.amp[i] * Math.cos(st.ph[i]); } return c.createPeriodicWave(re, im, { disableNormalization: true }); }
/** 지금 파형으로 음 하나. hold가 길면 또렷이 이어지고, 짧으면 튕기고 사그라든다 */
function note(f, t, hold = 0.12, gain = 1, pan = 0) {
  const c = audio.ctx; if (!c) return null; if (!bus) { bus = c.createGain(); an = c.createAnalyser(); an.fftSize = 16384; bus.connect(an); }
  const o = c.createOscillator(), e = c.createGain(), p = c.createStereoPanner(), s = c.createGain(), g0 = norm().g * gain; o.setPeriodicWave(wavC || (wavC = waveOf(c))); o.frequency.value = f; p.pan.value = pan; s.gain.value = 0.4;
  e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(g0, t + 0.014); e.gain.setTargetAtTime(g0 * 0.72, t + 0.014, 0.12); e.gain.setTargetAtTime(0, t + 0.014 + hold, 0.16);
  o.connect(e).connect(p).connect(audio.master); e.connect(bus); p.connect(s).connect(audio.wet); o.start(t); o.stop(t + hold + 1); const v = { o, e }; voices.add(v); o.onended = () => voices.delete(v); return v;
}
const hush = (after = 0) => { const c = audio.ctx; if (!c) return; for (const v of voices) { v.e.gain.cancelScheduledValues(c.currentTime + after); v.e.gain.setTargetAtTime(0, c.currentTime + after, 0.02); } };
// 가락: 으뜸음을 길게 한 번 들려준 뒤, 네 화음을 천천히 펼친다
const TUNE = [0, 7, 12, 16, 12, 7, -3, 4, 9, 12, 9, 4, -7, 5, 9, 12, 9, 5, -5, 2, 7, 11, 14, 11];
const restart = () => { wavC = null; if (!on || !audio.ctx) return; hush(); const t = audio.now + 0.03; note(F0(), t, 1.5, 1); rootT = t; nextT = t + 1.9; step = 0; };
function tune() { if (!on || !audio.ctx || audio.ctx.state !== 'running') return; const now = audio.now; if (nextT < now - 0.5) nextT = now + 0.05; while (nextT < now + 0.12) { const d = TUNE[step % TUNE.length], b = step % 6 === 0; note(F0() * 2 ** (d / 12), nextT, b ? 0.5 : 0.16, b ? 0.95 : 0.62 + Math.random() * 0.12, (step % 6 - 2.5) * 0.09); beats.push(nextT); nextT += 0.31; step++; } }
const beats = [];
const changed = () => { wavC = null; dirty = Math.max(dirty, 0.14); paint(); };
function setOn(v) { on = v; if (v) { audio.ensure(); restart(); } else hush(); $('#b-sound').setAttribute('aria-pressed', String(on)); $('#b-sound').textContent = on ? '소리 멈추기' : '소리 듣기'; }

/* ---------- 화면: 모눈종이 위에서 도는 색 셀로판 원들과 그 끝이 따라가는 종이띠 ---------- */
const COL = ['#ff6f59', '#ff9f43', '#ffcf3d', '#a8d64f', '#45c48d', '#36bccb', '#4c93f2', '#7a72f2', '#b768e2', '#f067ad'], INK = '#1d2b44', col = (i) => COL[i % COL.length];
const sc = $('#scope'), g = sc.getContext('2d'), pc = document.createElement('canvas'), pg = pc.getContext('2d');
let W = 1, H = 1, G = null, th = 0, turn = 0, drawing = null, drawn = null, build = null, A = 40, B = 60, pluck = 0, flash = -1, flashT = 0, glide = null, met = false;
fitCanvas(sc, { ctx: g, onResize: (w, h, d) => {
  W = w; H = h; const tall = h > w * 0.82; G = tall ? { tall, top: h * 0.6, cx: w / 2, cy: h * 0.335, rx: w * 0.5, ry: h * 0.255, sx: 0, sy: h * 0.62, sw: w, sh: h * 0.38 } : { tall, top: h, cx: w * 0.225, cy: h * 0.53, rx: w * 0.215, ry: h * 0.42, sx: w * 0.45, sy: h * 0.13, sw: w * 0.55, sh: h * 0.8 };
  G.mid = G.sy + G.sh * 0.5; G.amp = G.sh * 0.35; G.px = G.sx + (tall ? 20 : 26); G.per = (G.sw - (tall ? 20 : 26)) / (w < 560 ? 1.35 : 1.8);
  pc.width = sc.width; pc.height = sc.height; pg.setTransform(d, 0, 0, d, 0, 0); pg.fillStyle = '#f8f1dd'; pg.fillRect(0, 0, w, h); const q = w < 560 ? 18 : 24; pg.lineWidth = 1; for (const [m, c] of [[1, 'rgba(70,140,160,.13)'], [5, 'rgba(70,140,160,.26)']]) { pg.strokeStyle = c; pg.beginPath(); for (let x = G.cx % (q * m); x < w; x += q * m) { pg.moveTo(x, 0); pg.lineTo(x, h); } for (let y = G.cy % (q * m); y < h; y += q * m) { pg.moveTo(0, y); pg.lineTo(w, y); } pg.stroke(); }
} });
const path = (p) => { g.beginPath(); for (let i = 0; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); };
const pencil = (x, y, c = '#ff6f3d') => { g.save(); g.translate(x, y); g.rotate(0.62); g.fillStyle = 'rgba(20,30,40,.16)'; g.fillRect(4, -96, 15, 84); g.fillStyle = c; g.fillRect(-8, -100, 16, 80); g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(-4, -100, 5, 80); g.fillStyle = '#e9c79a'; g.beginPath(); g.moveTo(-8, -20); g.lineTo(8, -20); g.lineTo(0, 0); g.fill(); g.fillStyle = c; g.beginPath(); g.moveTo(-3, -7); g.lineTo(3, -7); g.lineTo(0, 0); g.fill(); g.restore(); };
function fit() { // 원들이 종이를 넘지 않는 가장 큰 크기 (더하는 중에는 다 모였을 때의 크기로)
  let x = 0, y = 0, big = 0; const n = build ? M : st.n, a = st.amp; for (let k = 0; k < 72; k++) { const t = k / 72 * TAU; let c = 0, s = 0; for (let i = 0; i < n; i++) if (a[i] > 0.004) { const w = (i + 1) * t + st.ph[i]; c += a[i] * Math.cos(w); s += a[i] * Math.sin(w); } x = Math.max(x, Math.abs(c)); y = Math.max(y, Math.abs(s)); } for (let i = 0; i < n; i++) big = Math.max(big, a[i]);
  return [Math.min(G.rx * 1.55 / Math.max(x, 0.5), G.ry * 1.06 / Math.max(y, big, 0.5)), G.amp / Math.max(y, 0.45)];
}
function draw(_, dt, time) {
  if (!G) return; const calm = reduced(); demoStep(dt); tune();
  if (dirty) { dirty -= dt; if (dirty <= 0) { dirty = 0; if (on && !build) restart(); } }
  if (build) stepBuild(dt);
  for (let i = 0; i < M; i++) { show[i] = damp(show[i], i < st.n && !drawing ? st.amp[i] : 0, drawing ? 9 : 13, dt); kick[i] = Math.max(0, kick[i] - dt * 2.6); }
  if (spin) { turn = damp(turn, 0, 8, dt); } else if (!calm) th += dt * TAU / (G.tall ? 4.6 : 4.2); if (!spin && Math.abs(turn) > 0.02) { th += turn * dt; turn *= Math.exp(-dt * 2); }
  const [fa, fb] = fit(); A = damp(A, fa, 7, dt); B = damp(B, fb, 9, dt); pluck = Math.max(0, pluck - dt * 1.5); flashT = Math.max(0, flashT - dt); while (beats.length && beats[0] <= audio.now) { beats.shift(); if (!calm) pluck = Math.max(pluck, 0.45); }
  g.drawImage(pc, 0, 0, W, H); strip(dt, time); discs(time, calm); bars();
}
function strip(dt, time) {
  const { sx, sy, sw, sh, mid, px, per, tall } = G, hole = 7, lim = Math.min(1, dt); g.fillStyle = 'rgba(40,60,70,.16)'; g.fillRect(sx, sy + 5, sw, sh); g.fillStyle = '#fffdf6'; g.fillRect(sx, sy, sw, sh);
  g.fillStyle = '#d6cfb8'; const off = (th / TAU * per) % 26; for (let x = sx - off; x < W + 20; x += 26) if (x > sx - 8) { g.beginPath(); g.arc(x + 13, sy + hole + 3, 3.6, 0, 7); g.arc(x + 13, sy + sh - hole - 3, 3.6, 0, 7); g.fill(); }
  g.strokeStyle = 'rgba(29,43,68,.22)'; g.lineWidth = 1; g.setLineDash([4, 6]); g.beginPath(); g.moveTo(sx, mid); g.lineTo(W, mid); g.stroke(); g.setLineDash([]);
  const goal = game ? { a: game.amp, p: game.ph } : drawn && !drawing ? drawn : null, end = W - 2, dead = drawing ? 0.12 : 1;
  if (goal) { const p = [], y = goal.a ? (q) => at(goal.a, goal.p, q) : (q) => drawn[Math.floor(((q / TAU % 1) + 1) % 1 * drawn.length) % drawn.length]; for (let x = px; x < end; x += 2.5) p.push(x, mid - y(th + (x - px) / per * TAU) * B); path(p); g.lineJoin = g.lineCap = 'round'; g.strokeStyle = game ? 'rgba(255,111,61,.9)' : 'rgba(255,140,80,.5)'; g.lineWidth = game ? 9 : 8; g.stroke(); }
  const w = []; const jig = pluck && !reduced() ? pluck : 0; for (let x = px; x < end; x += 2) { const q = th + (x - px) / per * TAU; w.push(x, mid - at(show, st.ph, q) * B * (1 + jig * 0.22 * Math.sin(time * 58 - x * 0.05))); }
  g.globalAlpha = dead; g.beginPath(); g.moveTo(px, mid); for (let i = 0; i < w.length; i += 2) g.lineTo(w[i], w[i + 1]); g.lineTo(w[w.length - 2], mid); g.closePath(); const f = g.createLinearGradient(px, 0, W, 0); f.addColorStop(0, 'rgba(255,111,89,.34)'); f.addColorStop(0.35, 'rgba(255,207,61,.3)'); f.addColorStop(0.7, 'rgba(69,196,141,.28)'); f.addColorStop(1, 'rgba(76,147,242,.26)'); g.fillStyle = f; g.fill(); path(w); g.strokeStyle = INK; g.lineJoin = g.lineCap = 'round'; g.lineWidth = tall ? 4.5 : 5; g.stroke(); g.globalAlpha = 1;
  G.pen = w[1] ?? mid;
  if (drawing) { const p = drawing.p; if (p.length > 2) { path(p); g.strokeStyle = 'rgba(255,111,61,.28)'; g.lineWidth = 15; g.stroke(); path(p); g.strokeStyle = '#ff6f3d'; g.lineWidth = 6; g.stroke(); } if (p.length) pencil(p[p.length - 2], p[p.length - 1], drawing.ghost ? '#4c93f2' : '#ff6f3d'); }
  else if (!met && !game && !build) { g.fillStyle = 'rgba(29,43,68,.62)'; g.font = '600 14px "IBM Plex Sans KR", sans-serif'; g.textAlign = 'center'; const t = '여기에 아무 선이나 그어 보세요', x = sx + sw / 2, tw = g.measureText(t).width; g.fillStyle = 'rgba(255,253,246,.86)'; g.fillRect(x - tw / 2 - 8, sy + sh - 36, tw + 16, 22); g.fillStyle = '#7a3a1c'; g.fillText(t, x, sy + sh - 20); }
}
const spots = []; // 누를 수 있는 원들의 지금 자리
function discs(time, calm) {
  let x = G.cx, y = G.cy; const pts = [x, y]; spots.length = 0; g.save(); g.beginPath(); g.rect(0, 0, G.tall ? W : G.sx - 6, G.tall ? G.sy : H); g.clip();
  g.strokeStyle = 'rgba(29,43,68,.25)'; g.lineWidth = 1; g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.moveTo(x, 0); g.lineTo(x, H); g.stroke();
  for (let i = 0; i < M; i++) { const a = show[i] * A; if (a < 0.6) continue; const w = (i + 1) * th + st.ph[i], hum = calm ? 0 : pluck * 0.05 * Math.sin(time * 46 + i), R = a * (1 + kick[i] * 0.22 * Math.sin(kick[i] * 9) + hum); spots.push({ i, x, y, r: a });
    if (a > 7) { g.fillStyle = 'rgba(40,50,60,.10)'; g.beginPath(); g.arc(x + 3, y + 6, R, 0, 7); g.fill(); } g.globalCompositeOperation = 'multiply'; g.globalAlpha = flash === i && flashT > 0 ? 1 : 0.8; g.fillStyle = col(i); g.beginPath(); g.arc(x, y, Math.max(1, R), 0, 7); g.fill(); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
    if (a > 5) { g.strokeStyle = 'rgba(29,43,68,.5)'; g.lineWidth = a > 26 ? 2 : 1.2; g.stroke(); g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = Math.min(4, a * 0.07); g.beginPath(); g.arc(x, y, R * 0.88, 3.5, 4.6); g.stroke(); }
    if (kick[i] > 0) { g.strokeStyle = col(i); g.globalAlpha = kick[i]; g.lineWidth = 4 * kick[i]; g.beginPath(); g.arc(x, y, a + (1 - kick[i]) * 46, 0, 7); g.stroke(); g.globalAlpha = 1; }
    x += Math.cos(w) * a; y -= Math.sin(w) * a; pts.push(x, y); }
  path(pts); g.strokeStyle = INK; g.lineWidth = 3; g.lineJoin = g.lineCap = 'round'; g.stroke(); g.fillStyle = '#fffdf6'; for (let i = 0; i < Math.min(pts.length, 14); i += 2) { g.beginPath(); g.arc(pts[i], pts[i + 1], 3.2, 0, 7); g.fill(); g.strokeStyle = INK; g.lineWidth = 1.6; g.stroke(); } g.restore();
  if (!drawing) { const { px, pen } = G; g.strokeStyle = 'rgba(200,60,40,.75)'; g.lineWidth = 1.8; g.setLineDash([2, 6]); g.lineCap = 'round'; g.beginPath(); g.moveTo(x, y); if (G.tall) g.bezierCurveTo(lerp(x, px, 0.75), lerp(y, pen, 0.2), px, lerp(y, pen, 0.45), px, pen); else g.lineTo(px, pen); g.stroke(); g.setLineDash([]); for (const [a, b] of [[x, y], [px, pen]]) { g.fillStyle = '#e8432a'; g.beginPath(); g.arc(a, b, 6.5, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(a - 1.8, b - 2, 2, 0, 7); g.fill(); } }
  if (flashT > 0 && flash >= 0) { const q = spots.find((v) => v.i === flash); if (q) { const t = flash ? `${flash + 1}배 빨리 도는 원` : '바탕이 되는 원', px = clamp(q.x, 74, (G.tall ? W : G.sx) - 74), py = clamp(q.y - q.r - 16, 44, H); g.globalAlpha = Math.min(1, flashT * 3); g.font = '700 14px "IBM Plex Sans KR", sans-serif'; g.textAlign = 'center'; const w = g.measureText(t).width + 18; g.fillStyle = INK; g.beginPath(); g.roundRect(px - w / 2, py - 17, w, 25, 12); g.fill(); g.fillStyle = '#fff8e6'; g.fillText(t, px, py); g.globalAlpha = 1; } }
}
/* 그은 선이 원으로 바뀌는 순간: 원이 하나씩 튀어나오며 제 높이로 울린다 */
function stepBuild(dt) {
  build.t += dt; const k = Math.min(M, Math.floor(build.t / build.gap)); if (k === build.k) return; for (let i = build.k; i < k; i++) if (st.amp[i] > 0.03) { kick[i] = 1; if (!build.ghost && audio.ctx && i < 16) audio.tone({ freq: F0() * (i + 1), type: 'sine', dur: 0.55, gain: 0.04 + 0.15 * Math.sqrt(st.amp[i]) / (1 + i * 0.12), send: 0.35, pan: (i % 2 ? 1 : -1) * Math.min(0.6, i * 0.08) }); } build.k = k; if (k > 0) { st.n = k; $('#nmax').value = k; wavC = null; } paint();
  if (k < M) return; const e = errOf(), ghost = build.ghost; build = null; dirty = 0; if (ghost) return; const q = sc.getBoundingClientRect(), pct = Math.round((1 - e) * 100); msg(`동그라미 32개로 ${pct}% 따라 그렸어요. 이런 소리예요.`);
  fx.burst(q.left + G.sx + G.sw / 2, q.top + G.mid, { kind: 'paper', colors: COL, n: 44, power: 1.35 }); fx.pop(q.left + G.sx + G.sw / 2, q.top + G.sy + 6, `${pct}%`, { color: '#ff6f3d', edge: '#fffdf6', size: 40 }); haptic([10, 40, 20]); pluck = 1; setOn(true);
}

/* ---------- 손 ---------- */
/* 종이띠: 톡 누르면 지금 모양으로 울리고, 그으면 그 선이 새 파형이 된다. 원: 톡 누르면 그 원의 음, 문지르면 손으로 돌린다 */
const SCALE = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24]; let hand = null, spin = false, lastTick = {};
const inStrip = (p) => (G.tall ? p.y > G.sy - 6 : p.x > G.sx - 6);
const ang = (p) => Math.atan2(p.y - G.cy, p.x - G.cx);
function tickArms(d) { // 팔이 한 바퀴 돌 때마다 제 음으로 똑딱인다: 세 배 빠른 원은 세 번, 세 배 높게
  const now = performance.now(); let k = 0; for (let i = 0; i < 12 && k < 4; i++) { if (st.amp[i] < 0.05 || i >= st.n) continue; const a = Math.floor(((i + 1) * th + st.ph[i]) / TAU), b = Math.floor(((i + 1) * (th + d) + st.ph[i]) / TAU); if (a !== b && now - (lastTick[i] || 0) > 70) { lastTick[i] = now; k++; kick[i] = 0.8; audio.tone({ freq: F0() * (i + 1) * (1 + (Math.random() - 0.5) * 0.004), type: 'triangle', dur: 0.5, gain: 0.11 / (1 + i * 0.22), send: 0.35, cutoff: 5200, pan: i % 2 ? 0.3 : -0.3 }); } } th += d;
}
sc.addEventListener('pointerdown', (e) => {
  if (hand) return; const p = pointIn(sc, e); audio.ensure(); stopDemo(); try { sc.setPointerCapture(e.pointerId); } catch { /* 끝난 포인터 */ } hand = { id: e.pointerId, p, p0: p, strip: inStrip(p), moved: false };
  if (hand.strip) { const k = Math.round(clamp((p.x - G.sx) / G.sw) * 10); hand.k = k; pluckNote(k, (p.x - G.sx) / G.sw); }
  else { const c = spots.filter((s) => Math.hypot(p.x - s.x, p.y - s.y) < Math.max(s.r, 14)).sort((a, b) => a.r - b.r)[0] || spots.slice().sort((a, b) => Math.abs(Math.hypot(p.x - a.x, p.y - a.y) - a.r) - Math.abs(Math.hypot(p.x - b.x, p.y - b.y) - b.r))[0] || { i: Math.max(0, st.amp.findIndex((v) => v > 0.05)) }; { flash = c.i; flashT = 1.3; kick[c.i] = 1; pick = c.i; audio.tone({ freq: F0() * (c.i + 1), type: 'sine', dur: 1.1, gain: 0.3 / (1 + c.i * 0.06), send: 0.4 }); haptic(6); paint(); } }
});
function pluckNote(k, u) { pluck = 1; note(F0() * 2 ** ((SCALE[k] - 12 * (st.semi > 14)) / 12), audio.now + 0.005, 0.18, 1, clamp(u * 2 - 1, -1, 1) * 0.5); haptic(6); }
sc.addEventListener('pointermove', (e) => {
  if (hand?.id !== e.pointerId) return; for (const q of e.getCoalescedEvents?.().length ? e.getCoalescedEvents() : [e]) { const p = pointIn(sc, q); if (!hand.moved && Math.hypot(p.x - hand.p0.x, p.y - hand.p0.y) > 8) { hand.moved = true; if (hand.strip && !game) startDraw(hand.p0); else if (!hand.strip) spin = true; }
    if (drawing && !drawing.ghost) put(p); else if (spin) { let d = ang(p) - ang(hand.p); if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; d = clamp(-d * Math.min(1, Math.hypot(p.x - G.cx, p.y - G.cy) / 50), -0.6, 0.6); tickArms(d); turn = lerp(turn, d * 40, 0.4); } hand.p = p; }
});
const lift = (e) => { if (hand?.id !== e.pointerId) return; hand = null; spin = false; if (drawing && !drawing.ghost) { stopGlide(); if (e.type === 'pointercancel') drawing = null; else dropDraw(); } };
sc.addEventListener('pointerup', lift); sc.addEventListener('pointercancel', lift);
function startDraw(p) { met = true; hush(); nextT = audio.now + 9; drawing = { p: [] }; st.name = '내 파형'; const c = audio.ctx; if (c) { glide = { o: c.createOscillator(), g: c.createGain() }; glide.o.type = 'triangle'; glide.g.gain.value = 0; glide.o.connect(glide.g).connect(audio.master); const s = c.createGain(); s.gain.value = 0.3; glide.g.connect(s).connect(audio.wet); glide.o.start(); glide.g.gain.setTargetAtTime(0.09, c.currentTime, 0.03); } put(p); msg('손을 떼면 동그라미들이 이 선을 따라 그려요.'); }
let scr = 0;
function put(p) { const d = drawing.p, y = clamp(p.y, G.sy + 6, G.sy + G.sh - 6), x = clamp(p.x, G.sx + 2, W - 2), n = d.length; if (n && Math.hypot(x - d[n - 2], y - d[n - 1]) < 1.5) return; d.push(x, y); const c = audio.ctx; if (glide) glide.o.frequency.setTargetAtTime(330 * 2 ** (clamp((G.mid - y) / G.amp, -1.2, 1.2) * 0.9), c.currentTime, 0.025); if (c && performance.now() - scr > 70) { scr = performance.now(); audio.noise({ dur: 0.08, gain: 0.03, freq: 3200 + Math.random() * 1200, q: 0.8 }); } }
const stopGlide = () => { if (!glide) return; const t = audio.now; glide.g.gain.setTargetAtTime(0, t, 0.04); glide.o.stop(t + 0.3); glide = null; };
/** 그은 선의 왼쪽 끝부터 오른쪽 끝까지를 한 주기로 본다 */
function strokeToWave(p) { let a = 1e9, b = -1e9; for (let i = 0; i < p.length; i += 2) { a = Math.min(a, p[i]); b = Math.max(b, p[i]); } if (b - a < 34) return null; const y = Array(256).fill(null); for (let i = 0; i < p.length; i += 2) { const k = (p[i] - a) / (b - a) * 255, v = (G.mid - p[i + 1]) / G.amp; if (i) { const k0 = (p[i - 2] - a) / (b - a) * 255, v0 = (G.mid - p[i - 1]) / G.amp, n = Math.max(1, Math.ceil(Math.abs(k - k0))); for (let j = 0; j <= n; j++) y[Math.round(lerp(k0, k, j / n))] = lerp(v0, v, j / n); } else y[Math.round(k)] = v; } return y; }
function dropDraw() { const y = strokeToWave(drawing.p); drawing = null; if (!y) { msg('조금 더 길게 옆으로 그어 주세요.'); if (on) restart(); return; } finishDraw(y); }
function finishDraw(y, ghost) {
  let a = y.findIndex((v) => v !== null), b = 255; while (y[b] === null) b--; for (let i = 0; i < 256; i++) if (y[i] === null) { if (i < a) y[i] = y[a]; else if (i > b) y[i] = lerp(y[b], y[a], (i - b) / (255 - b + a + 1)); else y[i] = y[i - 1]; }
  const m = y.reduce((s, v) => s + v, 0) / 256; let q = y.map((v) => v - m); if (Math.max(...q.map(Math.abs)) < 0.04) q = q.map((_, i) => 0.05 * Math.sin(i / 256 * TAU)); // 평균 높이는 소리가 되지 않으므로 뺀다
  let r = analyse(q), top = Math.max(...r.amp); q = q.map((v) => v / top); r = analyse(q); quitGame(); drawing = null; st.amp.set(r.amp); st.ph.set(r.ph); st.name = ghost ? '' : '내 파형'; drawn = Float32Array.from(q); st.n = 0; show.fill(0); kick.fill(0); th = 0; turn = 0; hush(); nextT = 1e9; build = { t: 0, k: 0, gap: ghost ? 0.06 : 0.075, ghost }; if (!ghost) { met = true; haptic(12); msg('동그라미를 하나씩 더해 그은 선에 다가가요.'); } paint();
}
function errOf() { if (!drawn) return 0; let e = 0, s = 0; for (let i = 0; i < drawn.length; i++) { const d = drawn[i] - at(st.amp, st.ph, i / drawn.length * TAU, st.n); e += d * d; s += drawn[i] ** 2; } return Math.sqrt(e / s); }

/* 처음 몇 초: 파란 색연필이 먼저 그어 보인다. 만지면 바로 멈춘다 */
const GHOST = [(u) => (u < 0.25 ? u * 3.6 : u < 0.4 ? 0.9 - (u - 0.25) * 9.4 : u < 0.7 ? -0.5 + Math.sin((u - 0.4) * 20) * 0.34 : -0.52 + (u - 0.7) * 2), (u) => Math.sin(u * TAU) * 0.55 + Math.sin(u * TAU * 3 + 0.6) * 0.4, (u) => (u < 0.42 ? -0.35 + 0.06 * Math.sin(u * 60) : u < 0.5 ? (u - 0.46) * 24 : u < 0.6 ? 1 - (u - 0.5) * 17 : -0.35 + 0.06 * Math.sin(u * 60))];
const demo = { on: false, t: 0, k: 0, wait: 1.1 };
function demoStep(dt) { if (!demo.on || build) return; demo.t += dt; if (demo.t < demo.wait) return; const u = (demo.t - demo.wait) / 1.25; if (!drawing) drawing = { p: [], ghost: true }; const x0 = G.sx + G.sw * 0.12, x1 = G.sx + G.sw * 0.86, p = drawing.p, n = Math.floor(clamp(u) * 60); while (p.length / 2 <= n) { const q = p.length / 2 / 60; p.push(lerp(x0, x1, q), G.mid - GHOST[demo.k % GHOST.length](q) * G.amp * 0.85); } if (u >= 1.12) { const y = strokeToWave(p); demo.k++; demo.t = 0; demo.wait = 6.5; finishDraw(y, true); } }
function stopDemo() { if (!demo.on) return; demo.on = false; if (drawing?.ghost) drawing = null; if (build?.ghost) { build = null; st.n = M; paint(); } }

/* ---------- 배음 막대 ---------- */
const bc = $('#bars'), b = bc.getContext('2d'), bv = fitCanvas(bc, { ctx: b }); let pick = 0;
function bars() {
  const { w, h } = bv; if (h < 30 || !bc.offsetParent) return; const c = w / M, H0 = h - 20; b.clearRect(0, 0, w, h);
  for (let i = 0; i < M; i++) {
    const x = i * c, a = st.amp[i], live = i < st.n; b.fillStyle = 'rgba(29,43,68,.16)'; b.fillRect(x + c / 2 - 1, 6, 2, H0 - 8);
    if (game) { b.fillStyle = game.cap[i] ? 'rgba(255,111,61,.2)' : 'rgba(29,43,68,.1)'; if (game.cap[i]) b.fillRect(x, 0, c, H0); }
    const y = H0 - a * (H0 - 12); b.fillStyle = live ? col(i) : '#c4bda8'; b.fillRect(x + c * 0.16, y, c * 0.68, H0 - y); b.fillStyle = i === pick && document.activeElement === bc ? '#e8432a' : live ? INK : '#8d8a7c'; b.fillRect(x + c * 0.06, y - 3.5, c * 0.88, 7);
    if (i === 0 || (i + 1) % (w < 500 ? 8 : 4) === 0) { b.fillStyle = INK; b.font = '13px "IBM Plex Sans KR", sans-serif'; b.textAlign = 'center'; b.fillText(i + 1, clamp(x + c / 2, 8, w - 8), h - 5); }
  }
}
function setBar(i, v) { if (i < 0 || i >= M) return; stopDemo(); pick = i; st.amp[i] = v < 0.025 ? 0 : clamp(v); if (st.n <= i) { st.n = i + 1; } st.name = game ? st.name : '내 조합'; drawn = null; build = null; if (nextT > audio.now + 5) nextT = audio.now; kick[i] = Math.max(kick[i], 0.5); changed(); judge(); }
let bd = null; const barAt = (e) => { const p = pointIn(bc, e); return [clamp(Math.floor(p.x / (bv.w / M)), 0, M - 1), clamp((bv.h - 20 - p.y) / (bv.h - 32))]; };
const barTone = (i, v) => audio.tone({ freq: F0() * (i + 1), type: 'sine', dur: 0.5, gain: 0.025 + 0.09 * v / (1 + i * 0.08), send: 0.3 });
bc.addEventListener('pointerdown', (e) => { audio.ensure(); try { bc.setPointerCapture(e.pointerId); } catch { /* 끝난 포인터 */ } bd = barAt(e); setBar(...bd); barTone(...bd); });
bc.addEventListener('pointermove', (e) => { if (!bd) return; const n = barAt(e), [i0, v0] = bd, k = Math.abs(n[0] - i0) || 1; for (let j = 1; j <= k; j++) setBar(Math.round(lerp(i0, n[0], j / k)), lerp(v0, n[1], j / k)); if (n[0] !== i0) barTone(...n); bd = n; });
for (const t of ['pointerup', 'pointercancel']) bc.addEventListener(t, () => { bd = null; });
bc.addEventListener('keydown', (e) => { const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key], v = { ArrowUp: 0.05, ArrowDown: -0.05 }[e.key]; if (d) { e.preventDefault(); pick = clamp(pick + d, 0, M - 1); if (audio.ensure()) barTone(pick, Math.max(0.3, st.amp[pick])); paint(); } else if (v) { e.preventDefault(); setBar(pick, st.amp[pick] + v); } });

/* ---------- 모양 맞추기 ---------- */
const LV = [[1, 3], [1, 2], [1, 2, 3], [1, 3, 5], [1, 2, 4, 7], [1, 3, 4, 6, 9]]; let game = null, best = 0; try { best = +(localStorage.getItem('wl_wave_stage') || 0); } catch { /* 없음 */ }
function startGame(l) { stopDemo(); const r = rng(l * 77 + 5), amp = new Float32Array(M), ph = new Float32Array(M), cap = Array(M).fill(false); LV[l].forEach((n, k) => { amp[n - 1] = k ? Math.round((0.25 + r() * 0.6) * 10) / 10 : 1; cap[n - 1] = true; }); if (l < 3) for (let i = 0; i < 4 + l; i++) cap[i] = true; else for (let i = 0; i < 12; i++) cap[i] = true; game = { l, amp, ph, cap, won: false }; st.amp.fill(0); st.amp[0] = 1; st.ph.fill(0); st.n = 32; drawn = null; build = null; st.name = `${l + 1}단계`; document.body.classList.add('is-game'); changed(); msg(`${l + 1}단계. 막대 ${LV[l].length}개를 맞춰 주황색 선에 겹쳐 보세요.`); $('#b-game').setAttribute('aria-pressed', 'true'); $('#b-game').textContent = '그만 맞추기'; judge(); }
function quitGame() { if (!game) return; game = null; document.body.classList.remove('is-game'); $('#b-game').setAttribute('aria-pressed', 'false'); $('#b-game').textContent = '모양 맞추기'; paint(); }
const score = () => { let e = 0, s = 0; for (let i = 0; i < M; i++) { e += (st.amp[i] - game.amp[i]) ** 2; s += game.amp[i] ** 2; } return clamp(1 - Math.sqrt(e / s)); };
function judge() {
  if (!game || game.won) return; const v = score(); $('#read').textContent = `겹친 정도 ${Math.round(v * 100)}%`; if (v <= 0.93) return;
  const l = game.l; game.won = true; st.amp.set(game.amp); changed(); haptic(30); [1, 2, 3, 4, 5, 6].forEach((n, i) => audio.tone({ freq: F0() * n * 1.5, type: 'triangle', at: audio.now + i * 0.08, dur: 0.8, gain: 0.07, send: 0.45, cutoff: 5000 })); for (let i = 0; i < M; i++) kick[i] = st.amp[i] > 0.02 ? 1 : 0; pluck = 1; const q = sc.getBoundingClientRect(); fx.burst(q.left + G.sx + G.sw / 2, q.top + G.mid, { kind: 'paper', colors: COL, n: 60, power: 1.4 });
  best = Math.max(best, l + 1); try { localStorage.setItem('wl_wave_stage', best); } catch { /* 저장 불가 */ } window.WonderLab?.record({ stage: best, total: LV.length }, (p, q) => q.stage > (p.stage || 0)); const cur = game; if (l + 1 < LV.length) { msg('겹쳤어요. 다음 모양을 보여 드릴게요.'); setTimeout(() => { if (game === cur) startGame(l + 1); }, 2200); } else { fx.cheer({ kind: 'paper', colors: COL, sound: false }); msg('여섯 모양을 모두 맞췄어요. 이제 귀로도 구별해 보세요.'); }
}

/* ---------- 조작부 ---------- */
const msg = (t) => { $('#msg').textContent = t; };
function paint() {
  $('#nv').textContent = st.n; $('#nmax').value = st.n; $('#fv').textContent = `${nname(st.semi)} ${Math.round(F0())}Hz`; $('#slow').textContent = `화면은 실제보다 ${Math.round(F0() * 4.2).toLocaleString('ko-KR')}배쯤 느리게 돌아요.`;
  if (!game) $('#read').textContent = `${st.name ? st.name + ' · ' : ''}${pick + 1}번째 ${Math.round(F0() * (pick + 1)).toLocaleString('ko-KR')}Hz`; bc.setAttribute('aria-valuenow', Math.round(st.amp[pick] * 100)); bc.setAttribute('aria-valuetext', `${pick + 1}번째 배음, 세기 ${Math.round(st.amp[pick] * 100)}`);
  [...$('#pre').children].forEach((x) => x.setAttribute('aria-pressed', String(x.dataset.n === st.name)));
}
PRE.forEach(([n, a, p], i) => { // 단추마다 제 모양을 작게 그려 둔다
  const x = document.createElement('button'), y = [], am = Array.from({ length: M }, (_, k) => a(k + 1)), pp = am.map((_, k) => (p ? p(k + 1) : 0)); for (let k = 0; k <= 40; k++) y.push(at(am, pp, k / 40 * TAU)); const mx = Math.max(...y.map(Math.abs)); x.type = 'button'; x.className = 'k-btn'; x.dataset.n = n;
  x.innerHTML = `<svg viewBox="0 0 42 20" width="34" height="17" aria-hidden="true"><path d="M${y.map((v, k) => `${(1 + k).toFixed(0)} ${(10 - v / mx * 8).toFixed(1)}`).join('L')}"/></svg><span></span>`; x.lastChild.textContent = n; x.onclick = () => { audio.ensure(); stopDemo(); quitGame(); st.n = 32; preset(i); dirty = 0; setOn(true); }; $('#pre').append(x);
});
$('#nmax').oninput = (e) => { stopDemo(); build = null; st.n = +e.target.value; if (nextT > audio.now + 5) nextT = audio.now; changed(); if (drawn) msg(`동그라미 ${st.n}개: 그은 선과 ${Math.round((1 - errOf()) * 100)}% 가까워요.`); else if (st.name === '사각파' && st.n > 6) msg('모서리의 뾰족한 튐은 원을 더 넣어도 낮아지지 않고 좁아지기만 해요. 깁스 현상이에요.'); };
$('#freq').oninput = (e) => { st.semi = +e.target.value; changed(); };
$('#b-sound').onclick = () => { stopDemo(); setOn(!on); };
$('#b-game').onclick = () => { audio.ensure(); if (game) { quitGame(); preset(1); } else startGame(best >= LV.length ? 0 : best); };
audio.bindMute($('#b-mute'));
const n36 = (v) => Math.round(v).toString(36).padStart(2, '0');
const encode = () => `1${n36(st.semi)}` + [...st.amp].map((a, i) => n36(a * 1200) + n36(((st.ph[i] / TAU % 1) + 1) % 1 * 1200)).join('');
function decode(s) { if (s[0] !== '1' || s.length !== 3 + M * 4) return false; const v = (i) => parseInt(s.slice(i, i + 2), 36); st.semi = clamp(v(1) || 0, 0, 24); for (let i = 0; i < M; i++) { st.amp[i] = clamp((v(3 + i * 4) || 0) / 1200); st.ph[i] = (v(5 + i * 4) || 0) / 1200 * TAU; } st.name = '받은 파형'; return true; }
$('#b-link').onclick = () => { const url = `${location.origin}${location.pathname}#w=${encode()}`; window.WonderLab?.share({ title: '푸리에 파형 실험대', text: '배음으로 만든 파형이에요. 열어서 소리 듣기를 눌러 보세요.', url }); };
{ const m = location.hash.match(/w=([0-9a-z]+)/); if (m && decode(m[1])) { changed(); msg('받은 파형이에요. 소리 듣기를 눌러 보세요.'); } else { preset(1, true); demo.on = !reduced(); msg('선을 하나 그으면 동그라미들이 따라 그리고 소리로 바꿔요.'); } $('#freq').value = st.semi; }
for (let i = 0; i < M; i++) show[i] = st.amp[i];
loop({ render: draw }).start();
window.__lab = { st, analyse, at, waveOf, norm, stopDemo, preset: (i) => preset(i, true), PRE, encode, decode, finishDraw, errOf, F0, startGame, get geo() { return G; }, get th() { return th; }, get game() { return game; }, get drawn() { return drawn; }, get building() { return !!build; }, get on() { return on; }, spec() { if (!an) return null; const d = new Float32Array(an.frequencyBinCount); an.getFloatFrequencyData(d); const hz = audio.ctx.sampleRate / an.fftSize; return Array.from({ length: 8 }, (_, i) => { const k = Math.round(F0() * (i + 1) / hz); return Math.max(d[k - 1], d[k], d[k + 1]); }); } };
