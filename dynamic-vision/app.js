import { $, $$, clamp, lerp, damp, loop, fitCanvas, audio, reduced, haptic, rng } from '../lib/kit.js';
const WL = window.WonderLab, SLUG = 'dynamic-vision', LIVES = 3;
/* 기차 순서표: sec = 번호가 화면을 가로지르는 데 걸리는 시간. 뒤로 갈수록 짧아지고, 다섯 번째부터 다른 판이 섞인다 */
const LV = Array.from({ length: 18 }, (_, i) => ({ sec: 1.9 * .845 ** i, digits: i < 9 ? 3 : 4, decoy: i >= 4 }));
const lvOf = (i) => LV[Math.min(i, LV.length - 1)];
const S = { phase: 'idle', lv: 0, miss: 0, typed: '', train: null, wait: 0, dir: 1, best: null, hist: [], after: 0, speed: 1, ok: false };
const rnd = () => crypto.getRandomValues(new Uint32Array(1))[0] / 2 ** 32, pick = (n) => Math.floor(rnd() * n);
const number = (n) => { let s = String(1 + pick(9)); while (s.length < n) { const d = String(pick(10)); if (d !== s.at(-1)) s += d; } return s; };
let W = 0, H = 0, D = 1, G = null, cars = {}, bg = null, period = 1 / 60, cat = { a: 0 };

/* ---------- 소리 ---------- */
function bell(n) { for (let i = 0; i < n; i++) { const t = audio.now + i * .3; audio.tone({ freq: i % 2 ? 622 : 740, type: 'triangle', at: t, dur: .26, gain: .06, send: .12 }); audio.tone({ freq: (i % 2 ? 622 : 740) * 2.76, at: t, dur: .1, gain: .018 }); } }
function passSound(T) {
  const v = Math.abs(T.v), mid = (W / 2 + T.len / 2) / v, whole = (W + T.len) / v; audio.noise({ dur: whole, gain: .001, freq: 200 });
  const c = audio.ctx; if (c) { const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), p = c.createStereoPanner(), t = c.currentTime; s.buffer = audio._noise; s.loop = true; f.type = 'lowpass'; f.frequency.value = 380 + v * .3; g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(clamp(.09 + v / 26000, .09, .24), t + Math.max(.05, whole * .4)); g.gain.setValueAtTime(clamp(.09 + v / 26000, .09, .24), t + whole * .6); g.gain.exponentialRampToValueAtTime(.0001, t + whole + .4); p.pan.setValueAtTime(-T.dir * .8, t); p.pan.linearRampToValueAtTime(T.dir * .8, t + whole); s.connect(f).connect(g).connect(p).connect(audio.master); s.start(t, Math.random()); s.stop(t + whole + .5); }
  for (let k = 0; k < T.cars.length; k++) for (const b of [.16, .84]) for (const w of [0, .05]) { const at = audio.now + (W / 2 + (k + b + w) * G.L) / v; audio.noise({ at, dur: .04, gain: .09, band: 'lowpass', freq: 900 }); audio.tone({ freq: 96, at, dur: .05, gain: .06 }); }
  return mid;
}
const sfx = { key() { audio.noise({ dur: .03, gain: .1, freq: 2400, q: .7 }); audio.tone({ freq: 210, dur: .03, gain: .05 }); }, ok() { [523, 659, 784].forEach((f, i) => audio.tone({ freq: f, type: 'triangle', at: audio.now + i * .07, dur: .3, gain: .08, send: .2 })); }, no() { audio.tone({ freq: 196, slideTo: 147, type: 'triangle', dur: .3, gain: .13 }); }, horn(p) { for (const f of [311, 370, 466]) audio.tone({ freq: f, type: 'sawtooth', cutoff: 1300, dur: .5, attack: .05, gain: .035, send: .4, pan: p }); } };

/* ---------- 진행 ---------- */
function makeTrain(sec, digits, decoy, dir) {
  const n = 5, tgt = 1 + pick(3), v = (W / sec) * dir * S.speed, list = Array.from({ length: n }, (_, k) => ({ kind: k === 0 ? 'head' : k === n - 1 ? 'tail' : 'car', no: k === tgt ? number(digits) : decoy && k > 0 ? number(digits) : null, target: k === tgt }));
  return { cars: list, answer: list[tgt].no, tgt, v, dir, sec: sec / S.speed, len: n * G.L, x: 0, t0: null, seen: 0 }; // x: 맨 앞이 나아간 거리
}
function call() {
  audio.ensure(); if (S.phase === 'pass' || S.phase === 'wait') return; if (S.phase === 'idle' || S.phase === 'over') { S.lv = 0; S.miss = 0; S.best = null; S.hist = []; }
  $('#res').hidden = true; const L = lvOf(S.lv); S.dir = rnd() < .5 ? 1 : -1; S.typed = ''; S.phase = 'wait'; S.wait = 1.1 + rnd() * 1.1; S.train = null; S.need = L.digits; flap(); hud(); bell(5); $('#live').textContent = `${S.dir > 0 ? '왼쪽' : '오른쪽'}에서 기차가 옵니다.`;
  $('#b-go').disabled = true; $('#b-go').textContent = S.dir > 0 ? '왼쪽에서 와요' : '오른쪽에서 와요'; keysOn(false);
}
function depart() { const L = lvOf(S.lv); S.train = makeTrain(L.sec, L.digits, L.decoy, S.dir); S.phase = 'pass'; passSound(S.train); }
function passed() { S.phase = 'ask'; S.train = null; $('#b-go').textContent = '번호는?'; keysOn(true); }
function key(k) {
  if (S.phase !== 'ask' && S.phase !== 'pass') return; audio.ensure(); sfx.key(); if (k === 'del') S.typed = S.typed.slice(0, -1); else if (S.typed.length < S.need) S.typed += k; flap(k !== 'del'); if (S.typed.length === S.need) judge();
}
function judge() {
  const T = S.last, ok = S.typed === T.answer; S.ok = ok; S.hist.push({ sec: T.sec, ok, ans: T.answer, typed: S.typed }); S.phase = 'show'; S.after = ok ? 1.15 : 2.1; $('#flap').className = ok ? 'ok' : 'no'; keysOn(false);
  if (ok) { sfx.ok(); haptic(12); S.best = T.sec; S.lv++; $('#b-go').textContent = '맞아요'; $('#live').textContent = `맞아요. ${T.answer}.`; } else { sfx.no(); haptic([20, 40, 20]); S.miss++; $('#b-go').textContent = `${T.answer}였어요`; $('#live').textContent = `${T.answer}였어요.`; }
  hud();
}
function over() {
  S.phase = 'over'; const s = S.best; $('#b-go').disabled = false; $('#b-go').textContent = '다시 부르기'; $('#res').hidden = false; $('#r-big').textContent = s ? `${s.toFixed(2)}초` : '다음 기차에';
  $('#r-txt').textContent = s ? `번호판이 화면을 ${s.toFixed(2)}초 만에 가로지른 기차까지 읽었어요. 모두 ${S.lv}대를 읽었습니다.` : '첫 기차는 천천히 옵니다. 눈으로 기차를 따라가 보세요.';
  const hz = Math.round(1 / period), px = s ? Math.round(W / s * period) : 0; $('#r-hz').textContent = `이 화면은 1초에 약 ${hz}번 바뀌어서${px ? ` 그 기차는 한 장면마다 ${px}픽셀씩 건너뛰며 보였어요.` : ' 빠른 기차는 띄엄띄엄 보여요.'} 화면 크기와 거리에 따라 달라지는 놀이이고 시력 검사가 아니에요.`;
  if (s) WL?.record({ sec: +s.toFixed(3), trains: S.lv }, (p, n) => !(p.trains >= n.trains)); $('#b-again').focus({ preventScroll: true }); sfx.horn(0);
}
function flap(anim) { const box = $('#flap'), n = S.need || 3; box.className = ''; if (box.children.length !== n) box.replaceChildren(...Array.from({ length: n }, () => document.createElement('span'))); $$('span', box).forEach((e, i) => { const c = S.typed[i] || ''; if (e.textContent !== c) { e.textContent = c; if (anim && i === S.typed.length - 1) { e.classList.remove('in'); void e.offsetWidth; e.classList.add('in'); } } }); box.setAttribute('aria-label', S.typed ? `적은 번호 ${S.typed}` : '번호 칸'); }
function hud() { $('#no').textContent = S.phase === 'idle' ? '' : `${Math.min(S.lv + 1, 99)}번째 기차`; $('#miss').hidden = S.phase === 'idle'; $('#miss').innerHTML = Array.from({ length: LIVES }, (_, i) => `<i class="${i < S.miss ? 'x' : ''}"></i>`).join(''); $('#miss').setAttribute('aria-label', `놓친 기차 ${S.miss}대, 세 대면 끝`); $('#lead').textContent = S.phase !== 'idle' && lvOf(S.lv).decoy ? '파란 판은 지나치고, 노란 판만 읽으세요.' : '노란 판의 번호를 읽어 보세요. 세 번 놓치면 끝나요.'; }
const keysOn = (on) => { for (const b of $$('#keys button')) b.disabled = !on; };

/* ---------- 그림 ---------- */
const cv = $('#cv'), cx = cv.getContext('2d'), off = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w * D)); c.height = Math.max(1, Math.ceil(h * D)); const g = c.getContext('2d'); g.scale(D, D); return [c, g]; };
fitCanvas(cv, { ctx: cx, onResize(w, h, d) { W = w; H = h; D = d; layout(); } });
function layout() {
  const mob = W <= 900, panel = mob ? 68 + (H <= 700 ? 190 : 206) : 134, h = mob ? clamp(H * .165, 92, 150) : clamp(H * .25, 130, 230), rail = mob ? H - panel - (H <= 700 ? 40 : 96) : H - panel - 96;
  if (W >= 600 && W <= 1000 && H <= 500) return layLand();
  G = { mob, h, L: h * 2.5, rail, edge: rail + (mob ? 24 : 34), hor: rail - h * (mob ? 1.35 : 1.18), panel }; cars = { head: carSprite('head'), car: carSprite('car'), tail: carSprite('tail') }; paintBg(); cat = { x: mob ? W - 58 : W - 170, y: G.edge + (mob ? 34 : 52), a: cat.a };
}

function layLand() { const h = clamp(H * .3, 84, 130), rail = H - 146; G = { mob: true, h, L: h * 2.5, rail, edge: rail + 22, hor: rail - h * 1.3, panel: 108 }; cars = { head: carSprite('head'), car: carSprite('car'), tail: carSprite('tail') }; paintBg(); cat = { x: W - 58, y: G.edge + 26, a: cat.a }; }
function carSprite(kind) {
  const { h, L } = G, [c, g] = off(L, h * 1.12), gap = h * .045, w = L - gap * 2, top = h * .1, bot = h * .86, nose = h * .5; g.translate(gap, 0);
  const body = () => { g.beginPath(); if (kind === 'head') { g.moveTo(0, top + 8); g.quadraticCurveTo(0, top, 8, top); g.lineTo(w - nose, top); g.bezierCurveTo(w - nose * .35, top, w - 2, h * .42, w, bot - 14); g.quadraticCurveTo(w, bot, w - 14, bot); g.lineTo(0, bot); } else if (kind === 'tail') { g.moveTo(w, top + 8); g.quadraticCurveTo(w, top, w - 8, top); g.lineTo(nose, top); g.bezierCurveTo(nose * .35, top, 2, h * .42, 0, bot - 14); g.quadraticCurveTo(0, bot, 14, bot); g.lineTo(w, bot); } else g.roundRect(0, top, w, bot - top, [8, 8, 3, 3]); g.closePath(); };
  g.fillStyle = '#272c2e'; g.fillRect(-gap, bot - h * .13, L, h * .08); // 연결부
  g.fillStyle = '#31383a'; g.fillRect(w * .06, bot - 2, w * .88, h * .07); // 하부
  for (const b of [.16, .84]) { g.fillStyle = '#1e2426'; g.fillRect(w * b - h * .27, bot + h * .02, h * .54, h * .08); for (const s of [-.155, .155]) { const x = w * b + s * h; g.fillStyle = '#15191b'; g.beginPath(); g.arc(x, h * .99, h * .098, 0, 7); g.fill(); g.fillStyle = '#8c9698'; g.beginPath(); g.arc(x, h * .99, h * .062, 0, 7); g.fill(); g.fillStyle = '#4d575a'; g.beginPath(); g.arc(x, h * .99, h * .026, 0, 7); g.fill(); } }
  g.save(); body(); g.clip(); const q = g.createLinearGradient(0, top, 0, bot); q.addColorStop(0, '#fff9e9'); q.addColorStop(.1, '#f6ead0'); q.addColorStop(.5, '#efdfbd'); g.fillStyle = q; g.fillRect(-5, 0, L, h); // 크림색 윗부분, 주홍 아랫부분
  const r = g.createLinearGradient(0, h * .5, 0, bot); r.addColorStop(0, '#dd5128'); r.addColorStop(.7, '#c43f1c'); r.addColorStop(1, '#8e2a10'); g.fillStyle = r; g.fillRect(-5, h * .52, L, h); g.fillStyle = '#17606e'; g.fillRect(-5, h * .485, L, h * .035); g.fillStyle = '#c9b98f'; g.fillRect(-5, top, L, h * .035); g.strokeStyle = 'rgba(90,30,10,.35)'; g.lineWidth = 1; for (let x = w * .04; x < w; x += w * .115) { g.beginPath(); g.moveTo(x, h * .53); g.lineTo(x, bot); g.stroke(); }
  const x0 = kind === 'tail' ? nose * 1.05 : w * .05, x1 = kind === 'head' ? w - nose * 1.05 : w * .95, n = kind === 'car' ? 7 : 5, sw = (x1 - x0) / n, R = rng(kind.length * 7);
  for (let i = 0; i < n; i++) { const x = x0 + i * sw + sw * .1, ww = sw * .8, y = h * .2, wh = h * .22; g.fillStyle = '#7d6c49'; g.beginPath(); g.roundRect(x - 2, y - 2, ww + 4, wh + 4, 6); g.fill(); const v = g.createLinearGradient(0, y, 0, y + wh); v.addColorStop(0, '#255764'); v.addColorStop(1, '#6fa7ac'); g.fillStyle = v; g.beginPath(); g.roundRect(x, y, ww, wh, 5); g.fill(); g.save(); g.clip(); if (R() < .66) { const px = x + ww * (.3 + R() * .4); g.fillStyle = ['#efd0a8', '#e6bf94'][i % 2]; g.beginPath(); g.arc(px, y + wh * .55, wh * .2, 0, 7); g.fill(); g.fillStyle = ['#2b2320', '#5a3524', '#8a8a86'][i % 3]; g.beginPath(); g.arc(px, y + wh * .5, wh * .22, Math.PI, 7); g.fill(); g.fillStyle = ['#d98b2b', '#7e9b5a', '#a34a5a', '#3f5f8a'][i % 4]; g.beginPath(); g.ellipse(px, y + wh * 1.05, wh * .36, wh * .34, 0, 0, 7); g.fill(); } g.fillStyle = 'rgba(255,255,255,.26)'; g.beginPath(); g.moveTo(x + ww * .62, y); g.lineTo(x + ww * .86, y); g.lineTo(x + ww * .5, y + wh); g.lineTo(x + ww * .26, y + wh); g.fill(); g.restore(); }
  if (kind !== 'car') { const s = kind === 'head' ? 1 : -1, X = (v) => (s > 0 ? w - v : v); g.fillStyle = '#2b5f6b'; g.beginPath(); g.moveTo(X(nose * .8), h * .19); g.lineTo(X(nose * .46), h * .2); g.quadraticCurveTo(X(nose * .2), h * .32, X(nose * .12), h * .45); g.lineTo(X(nose * .8), h * .45); g.fill(); g.fillStyle = kind === 'head' ? '#fff3b0' : '#ffb39a'; g.beginPath(); g.ellipse(X(h * .06), h * .66, h * .035, h * .05, 0, 0, 7); g.fill(); }
  g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(0, top + 1, w, 2); g.restore(); return c;
}
function plate(g, x, y, no, target, s) { const w = s * (no.length * .58 + .5), h = s * 1.16; g.fillStyle = 'rgba(60,20,5,.35)'; g.fillRect(x - w / 2 + 2, y - h / 2 + 3, w, h); g.fillStyle = target ? '#ffd83d' : '#1d6a86'; g.beginPath(); g.roundRect(x - w / 2, y - h / 2, w, h, s * .1); g.fill(); g.lineWidth = Math.max(1.5, s * .045); g.strokeStyle = target ? '#1c1a12' : '#e9f4f4'; g.stroke(); g.fillStyle = target ? '#1c1a12' : '#f4fbfb'; g.font = `400 ${s}px "Do Hyeon", "Noto Sans KR", sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(no, x, y + s * .04); }
function drawTrain(g, T, dist) { // 맨 앞 칸부터. dir>0이면 오른쪽으로 달린다
  const { L, h, rail } = G, y = rail - h * 1.088, s = h * .335;
  T.cars.forEach((c, k) => { const front = T.dir > 0 ? dist - k * L : W - dist + k * L, x = T.dir > 0 ? front - L : front; if (x > W + 4 || x + L < -4) return; g.save(); if (T.dir < 0) { g.translate(x + L, y); g.scale(-1, 1); } else g.translate(x, y); g.drawImage(cars[c.kind], 0, 0, L, h * 1.12); g.restore(); if (c.no) plate(g, x + L / 2, y + h * .69, c.no, c.target, s); });
}
function paintBg() {
  const [c, g] = off(W, H), R = rng(5), { hor, rail, edge, mob } = G, q = g.createLinearGradient(0, 0, 0, hor); q.addColorStop(0, '#79c0ca'); q.addColorStop(.65, '#b9dccb'); q.addColorStop(1, '#f3e6bb'); g.fillStyle = q; g.fillRect(0, 0, W, H);
  g.fillStyle = 'rgba(255,246,214,.85)'; g.beginPath(); g.arc(W * .74, hor * .5, mob ? 30 : 48, 0, 7); g.fill();
  const ridge = (y, amp, f, col, sd) => { g.fillStyle = col; g.beginPath(); g.moveTo(0, H); for (let x = 0; x <= W + 8; x += 8) { const u = x / (mob ? 390 : 900) * f + sd; g.lineTo(x, y - amp * (.5 + .5 * Math.sin(u * 2.1)) - amp * .42 * Math.sin(u * 5.3 + 1) - amp * .12 * Math.sin(u * 13)); } g.lineTo(W, H); g.fill(); };
  const m = mob ? .62 : 1; ridge(hor + 4, 96 * m, 2.2, '#86b3a6', 1.2); ridge(hor + 12, 62 * m, 3, '#5d9486', 4); ridge(hor + 18, 30 * m, 4.4, '#3d7468', 2.1);
  const f = g.createLinearGradient(0, hor, 0, rail); f.addColorStop(0, '#d9b544'); f.addColorStop(1, '#eccb5b'); g.fillStyle = f; g.fillRect(0, hor + 14, W, H); // 누렇게 익은 논
  for (let i = 0; i < 9; i++) { const y = hor + 16 + (rail - hor) * (i / 9) ** 1.7; g.fillStyle = 'rgba(112,128,52,.55)'; g.fillRect(0, y, W, 1.5 + i * .5); } g.strokeStyle = 'rgba(112,128,52,.5)'; for (let i = -9; i < 10; i++) { g.lineWidth = 2.4; g.beginPath(); g.moveTo(W * .5 + i * W * .05, hor + 15); g.lineTo(W * .5 + i * W * .24, rail); g.stroke(); }
  for (let i = 0; i < W * .9; i++) { const y = hor + 18 + R() ** .6 * (rail - hor - 20), s = (y - hor) / (rail - hor); g.strokeStyle = R() < .5 ? 'rgba(178,132,30,.5)' : 'rgba(255,240,170,.55)'; g.lineWidth = .7 + s; const x = R() * W; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 1 + s * 3, y - 2 - s * 7); g.stroke(); }
  for (const [x, s] of mob ? [[W * .16, .8]] : [[W * .12, 1.1], [W * .57, .8]]) { const y = hor + 22; g.fillStyle = '#efe3c6'; g.fillRect(x, y - 20 * s, 58 * s, 20 * s); g.fillStyle = '#2f6da0'; g.beginPath(); g.moveTo(x - 6 * s, y - 19 * s); g.lineTo(x + 8 * s, y - 36 * s); g.lineTo(x + 50 * s, y - 36 * s); g.lineTo(x + 64 * s, y - 19 * s); g.fill(); g.fillStyle = '#3d5b57'; g.fillRect(x + 11 * s, y - 14 * s, 10 * s, 14 * s); g.fillRect(x + 32 * s, y - 14 * s, 13 * s, 8 * s); g.fillStyle = '#d9702a'; for (let i = 0; i < 9; i++) { g.beginPath(); g.arc(x + 78 * s + (R() - .5) * 24 * s, y - 22 * s + (R() - .5) * 22 * s, 2.6 * s, 0, 7); g.fill(); } g.strokeStyle = '#5a4128'; g.lineWidth = 2.4 * s; g.beginPath(); g.moveTo(x + 78 * s, y + 2); g.lineTo(x + 78 * s, y - 20 * s); g.moveTo(x + 78 * s, y - 12 * s); g.lineTo(x + 88 * s, y - 24 * s); g.moveTo(x + 78 * s, y - 14 * s); g.lineTo(x + 68 * s, y - 27 * s); g.stroke(); }
  g.fillStyle = '#8d7a63'; g.beginPath(); g.moveTo(0, rail - 7); g.lineTo(W, rail - 7); g.lineTo(W, edge); g.lineTo(0, edge); g.fill(); for (let i = 0; i < W * 1.3; i++) { g.fillStyle = ['#a8957b', '#75634e', '#5f5142', '#bba88c'][Math.floor(R() * 4)]; g.beginPath(); g.ellipse(R() * W, rail - 4 + R() * (edge - rail), 2 + R() * 2.6, 1.4 + R() * 1.6, R() * 3, 0, 7); g.fill(); } g.fillStyle = '#4f3d2b'; for (let x = -10; x < W; x += mob ? 22 : 34) g.fillRect(x, rail + 1, mob ? 11 : 17, 7); g.fillStyle = '#56504a'; g.fillRect(0, rail - 4, W, 6); g.fillStyle = '#d9d6cd'; g.fillRect(0, rail - 5, W, 2.2);
  const p = g.createLinearGradient(0, edge, 0, H); p.addColorStop(0, '#d8cfba'); p.addColorStop(1, '#b7ab92'); g.fillStyle = p; g.fillRect(0, edge, W, H); g.fillStyle = '#8f8570'; g.fillRect(0, edge, W, 5); g.fillStyle = '#f2ece0'; g.fillRect(0, edge + 5, W, 3); g.fillStyle = '#e9b72c'; g.fillRect(0, edge + (mob ? 15 : 22), W, mob ? 9 : 15); g.fillStyle = 'rgba(140,96,0,.45)'; for (let x = 3; x < W; x += mob ? 7 : 10) for (let j = 0; j < 2; j++) { g.beginPath(); g.arc(x, edge + (mob ? 17.6 : 26.5) + j * (mob ? 4 : 7), mob ? 1.1 : 1.8, 0, 7); g.fill(); } for (let i = 0; i < W * .7; i++) { g.fillStyle = `rgba(80,66,40,${R() * .16})`; g.fillRect(R() * W, edge + 40 + R() * (H - edge), 2, 1.4); } g.strokeStyle = 'rgba(90,76,50,.28)'; for (let x = 0; x < W; x += mob ? 90 : 150) { g.lineWidth = 1; g.beginPath(); g.moveTo(x, edge + 42); g.lineTo(x + (x - W / 2) * .3, H); g.stroke(); } bg = c;
}
function sign(g) { // 역명판: 기차 앞에 서 있다
  const { edge, mob } = G; if (mob && H <= 700) return; const x = mob ? 18 : 92, w = mob ? 132 : 214, h = mob ? 46 : 72, y = edge + (mob ? 6 : -4) - h; g.fillStyle = 'rgba(50,40,20,.22)'; g.beginPath(); g.ellipse(x + w / 2 + 8, edge + (mob ? 38 : 52), w * .5, 5, 0, 0, 7); g.fill(); g.fillStyle = '#e8e3d6'; g.fillRect(x + 12, y + h - 2, mob ? 5 : 8, mob ? 36 : 56); g.fillRect(x + w - (mob ? 17 : 20), y + h - 2, mob ? 5 : 8, mob ? 36 : 56); g.fillStyle = '#fffaf0'; g.beginPath(); g.roundRect(x, y, w, h, 5); g.fill(); g.strokeStyle = 'rgba(22,50,59,.4)'; g.lineWidth = 1.4; g.stroke(); g.fillStyle = '#17606e'; g.fillRect(x, y + h * .72, w, h * .28); g.fillStyle = '#16323b'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `400 ${mob ? 22 : 35}px "Do Hyeon", sans-serif`; g.fillText('눈길역', x + w / 2, y + h * .39); }
function drawCat(g, t) { const s = G.mob ? .62 : 1, { x, y } = cat, a = cat.a; g.save(); g.translate(x, y); g.scale(s, s); g.fillStyle = 'rgba(50,40,20,.25)'; g.beginPath(); g.ellipse(4, 2, 34, 6, 0, 0, 7); g.fill(); g.strokeStyle = '#d58b3a'; g.lineCap = 'round'; g.lineWidth = 9; g.beginPath(); g.moveTo(20, -5); g.quadraticCurveTo(46, -4, 42, -24 + Math.sin(t * 1.7) * 4); g.stroke(); g.fillStyle = '#e09a45'; g.beginPath(); g.moveTo(-20, 1); g.bezierCurveTo(-26, -34, -14, -52, 0, -52); g.bezierCurveTo(16, -52, 28, -30, 24, 1); g.fill(); g.fillStyle = '#fbeed4'; g.beginPath(); g.ellipse(-3, -16, 9, 17, 0, 0, 7); g.fill(); g.strokeStyle = '#b96c22'; g.lineWidth = 3; for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(22 - i, -14 - i * 9); g.lineTo(13, -16 - i * 9); g.stroke(); }
  g.translate(a * 5, -60); g.fillStyle = '#e09a45'; g.beginPath(); g.moveTo(-17, -8); g.lineTo(-15 + a * 2, -27); g.lineTo(-3, -17); g.moveTo(17, -8); g.lineTo(15 + a * 2, -27); g.lineTo(3, -17); g.fill(); g.beginPath(); g.ellipse(0, 0, 19, 16, 0, 0, 7); g.fill(); g.fillStyle = '#fbeed4'; g.beginPath(); g.ellipse(a * 7, 6, 9, 6.5, 0, 0, 7); g.fill(); g.fillStyle = '#20302f'; for (const e of [-7, 7]) { g.beginPath(); g.ellipse(e + a * 7, -1, 2.3, 3.4, 0, 0, 7); g.fill(); } g.fillStyle = '#b5563f'; g.beginPath(); g.arc(a * 9, 4, 1.8, 0, 7); g.fill(); g.restore(); }

const gaps = []; let last = 0, idle = { T: null, t: 1.2 }, clouds = [[.12, .3, 1], [.45, .17, 1.3], [.86, .38, .8]];
loop({ render(_, dt, t) {
  const now = performance.now(); if (dt > .002 && dt < .05) { gaps.push(dt); if (gaps.length > 60) gaps.shift(); const s = [...gaps].sort((a, b) => a - b); period = s[s.length >> 1]; }
  const g = cx; g.drawImage(bg, 0, 0, W, H); g.fillStyle = 'rgba(255,252,238,.78)'; clouds.forEach(([x, y, s]) => { const X = ((x + t * .0016 * s) % 1.2 - .1) * W, Y = y * G.hor, k = s * (G.mob ? .55 : 1); g.beginPath(); g.ellipse(X, Y, 70 * k, 10 * k, 0, 0, 7); g.ellipse(X - 22 * k, Y - 9 * k, 28 * k, 13 * k, 0, 0, 7); g.ellipse(X + 14 * k, Y - 13 * k, 32 * k, 17 * k, 0, 0, 7); g.fill(); });
  let watch = 0, cur = null;
  if (S.phase === 'wait') { S.wait -= dt; watch = -S.dir; if (S.wait <= 0) { depart(); S.train.t0 = now; } }
  if (S.phase === 'pass') { const T = S.train; S.last = T; cur = T; T.dist = Math.abs(T.v) * (now - T.t0) / 1000; if (T.dist > W + T.len) { passed(); cur = null; } } // 그리는 순간의 실제 시각으로 자리를 정한다
  if (S.phase === 'show') { S.after -= dt; if (S.after <= 0) { if (S.miss >= LIVES) over(); else { S.phase = 'ready'; call(); } } }
  if (S.phase === 'idle' || S.phase === 'over') { if (!idle.T) { idle.t -= dt; if (idle.t <= 0) { idle.T = makeTrain(reduced() ? 9 : 3.6, 3, false, idle.first ? -1 : 1); idle.first = !idle.first; idle.T.t0 = now - (idle.pre ? 0 : 1700); idle.pre = true; } } else { idle.T.dist = Math.abs(idle.T.v) / S.speed * (now - idle.T.t0) / 1000; cur = idle.T; if (idle.T.dist > W + idle.T.len) { idle.T = null; idle.t = 1.4; cur = null; } } } else idle.T = null;
  if (cur) { drawTrain(g, cur, cur.dist); const m = cur.dir > 0 ? cur.dist - cur.len / 2 : W - cur.dist + cur.len / 2; watch = clamp((m - cat.x) / (W * .4), -1, 1); }
  cat.a = damp(cat.a, watch, 9, dt); sign(g); drawCat(g, t);
  if (S.phase === 'show' && S.last) { const s = G.h * .62; plate(g, W / 2, G.rail - G.h * .6, S.last.answer, true, s); }
  if (S.phase === 'wait') { const x = S.dir > 0 ? 26 : W - 26, y = G.rail - G.h * .55, k = .5 + .5 * Math.sin(t * 12); g.fillStyle = `rgba(200,64,31,${.55 + k * .45})`; g.beginPath(); g.moveTo(x + S.dir * 18, y); g.lineTo(x - S.dir * 10, y - 17); g.lineTo(x - S.dir * 10, y + 17); g.fill(); }
} });

/* ---------- 조작 ---------- */
for (const k of ['1', '2', '3', '4', '5', 'del', '6', '7', '8', '9', '0', 'x']) { if (k === 'x') continue; const b = document.createElement('button'); b.type = 'button'; b.textContent = k === 'del' ? '지움' : k; if (k === 'del') { b.className = 'w'; b.style.gridRow = 'span 2'; b.style.height = 'auto'; } b.disabled = true; b.addEventListener('pointerdown', (e) => { e.preventDefault(); if (!b.disabled) key(k); }); b.addEventListener('click', (e) => { if (e.detail === 0) key(k); }); $('#keys').append(b); }
$('#b-go').onclick = $('#b-again').onclick = call; audio.bindMute($('#b-mute'));
$('#b-share').onclick = () => WL?.share({ title: '지나가는 기차', text: S.best ? `${S.best.toFixed(2)}초 만에 화면을 지나간 기차의 번호까지 읽었어요.` : '지나가는 기차의 번호를 읽어 보세요.' });
addEventListener('keydown', (e) => { if (e.ctrlKey || e.metaKey || e.altKey) return; if (/^\d$/.test(e.key)) key(e.key); else if (e.key === 'Backspace') key('del'); else if ((e.key === ' ' || e.key === 'Enter') && document.activeElement?.tagName !== 'BUTTON' && (S.phase === 'idle' || S.phase === 'over')) { e.preventDefault(); call(); } });
document.addEventListener('visibilitychange', () => { if (document.hidden && S.phase === 'pass') { S.phase = 'ready'; S.train = null; } else if (!document.hidden && S.phase === 'ready') call(); });
S.need = 3; flap(); hud(); document.fonts.load('40px "Do Hyeon"', '0123456789눈길역').catch(() => {});
window.__lab = { S, LV, number, get G() { return G; }, get period() { return period; }, get W() { return W; } };
