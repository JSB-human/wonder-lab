// 중력 항해도: 실제 단위(천문단위·년·태양질량)의 N체 중력을 옛 해도처럼 그린다.
import { $, $$, clamp, lerp, damp, loop, fitCanvas, pointIn, audio, reduced, haptic, rng } from '../lib/kit.js';

const G = 4 * Math.PI ** 2, EPS2 = 1e-5, YPS = .17; // AU³/(년²·태양질량), 화면 1초 = 0.17년
const KINDS = [
  { id: 'rock', name: '돌 행성', m: 3e-6, r: .046, tint: '#7f9a86' }, { id: 'gas', name: '큰 행성', m: 1e-3, r: .075, tint: '#c58f52' },
  { id: 'red', name: '붉은 별', m: .3, r: .11, tint: '#c4573a' }, { id: 'sun', name: '노란 별', m: 1, r: .15, tint: '#e0a93a' }, { id: 'hole', name: '검은 별', m: 8, r: .13, tint: '#1c130c' }
];
const NAMES = '가람 너울 다솜 라온 마루 바다 새벽 아라 자락 차오름 타래 파랑 하늬 미르 별찌 여울 온새 도담 노을 이든'.split(' ');
let B = [], D = [], years = 0, nameAt = 0, uid = 1, sel = null, cam = { x: 0, y: 0, s: 150 }, want = { x: 0, y: 0, s: 150 };
let paused = false, fast = false, kind = KINDS[0], flashes = [];
const isStar = (b) => b.m >= .05;
const kindOf = (m) => KINDS[m < 1e-4 ? 0 : m < .05 ? 1 : m < .65 ? 2 : m < 5 ? 3 : 4];
function add(x, y, u, v, m, name, tint) { const k = kindOf(m), b = { id: uid++, x, y, u, v, m, k, r: k.r * Math.cbrt(clamp(m / k.m, .5, 4)), tint: tint || k.tint, name: name || NAMES[nameAt++ % NAMES.length], trail: [], ax: 0, ay: 0, born: years, stretch: 0, seed: Math.random() * 99, lastA: null, sp: null }; B.push(b); return b; }

/* ================= 중력 ================= */
function accel(L) { let q = 1e9; for (const b of L) b.ax = b.ay = 0; for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) { const a = L[i], b = L[j], dx = b.x - a.x, dy = b.y - a.y, d2 = dx * dx + dy * dy + EPS2, d3 = d2 * Math.sqrt(d2), f = G / d3; a.ax += dx * f * b.m; a.ay += dy * f * b.m; b.ax -= dx * f * a.m; b.ay -= dy * f * a.m; const t = d3 / (a.m + b.m); if (t < q) q = t; } return Math.sqrt(q / G); }
function kdk(L, T, eta, cap, onStep) { // 건너뛰기 적분. 가까울수록 잘게 나눈다
  let t = 0, n = 0, dyn = accel(L);
  while (t < T - 1e-12 && n++ < cap) { const h = Math.min(T - t, Math.max(eta * dyn, T / cap)); for (const b of L) { b.u += b.ax * h / 2; b.v += b.ay * h / 2; b.x += b.u * h; b.y += b.v * h; } dyn = accel(L); for (const b of L) { b.u += b.ax * h / 2; b.v += b.ay * h / 2; } t += h; if (onStep && onStep(h)) return; }
}
function dustStep(h) { for (const p of D) { let ax = 0, ay = 0; for (const b of B) { if (b.m < 1e-5) continue; const dx = b.x - p.x, dy = b.y - p.y, d2 = dx * dx + dy * dy + 2e-5; if (d2 < (b.r * .42) ** 2) { p.dead = true; break; } const f = G * b.m / (d2 * Math.sqrt(d2)); ax += dx * f; ay += dy * f; } p.u += ax * h; p.v += ay * h; p.x += p.u * h; p.y += p.v * h; } }
const host = (x, y, self) => { let best = null, f = 0; for (const b of B) { if (b === self || (self && b.m < self.m)) continue; const q = b.m / ((b.x - x) ** 2 + (b.y - y) ** 2 + 1e-6); if (q > f) { f = q; best = b; } } return best; };
function orbit(b, h = host(b.x, b.y, b)) { if (!h) return null; const mu = G * (h.m + b.m), x = b.x - h.x, y = b.y - h.y, u = b.u - h.u, v = b.v - h.v, r = Math.hypot(x, y), E = (u * u + v * v) / 2 - mu / r, L = x * v - y * u, e = Math.sqrt(Math.max(0, 1 + 2 * E * L * L / (mu * mu))); return { h, r, E, e, a: -mu / (2 * E), T: E < 0 ? Math.sqrt((-mu / (2 * E)) ** 3 / (mu / G)) : Infinity, speed: Math.hypot(u, v) }; }
const energy = () => { let e = 0; B.forEach((a, i) => { e += a.m * (a.u ** 2 + a.v ** 2) / 2; for (let j = i + 1; j < B.length; j++) e -= G * a.m * B[j].m / Math.sqrt((a.x - B[j].x) ** 2 + (a.y - B[j].y) ** 2 + EPS2); }); return e; };

function contact() {
  for (let i = 0; i < B.length; i++) for (let j = i + 1; j < B.length; j++) {
    let a = B[i], b = B[j]; if (b.m > a.m) [a, b] = [b, a]; const d = Math.hypot(a.x - b.x, a.y - b.y);
    const roche = isStar(a) && !isStar(b) ? a.r * .45 * 2.44 : 0; // 밀도가 같은 유체라면 별 반지름의 약 2.44배
    b.stretch = Math.max(b.stretch, roche ? clamp(1.9 - d / roche) : 0);
    if (roche && d < roche) { shred(b, a); return; }
    if (d < (a.r + b.r) * .42) { merge(a, b); return; }
  }
}
function shred(b, a) {
  const n = 170, R = b.r * .55, dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy), v0 = Math.hypot(b.u - a.u, b.v - a.v);
  for (let i = 0; i < n; i++) { const t = Math.random() * 6.283, q = Math.sqrt(Math.random()) * R, s = 1 + (Math.random() - .5) * .07; D.push({ x: b.x + Math.cos(t) * q, y: b.y + Math.sin(t) * q, u: a.u + (b.u - a.u) * s + (Math.random() - .5) * v0 * .03, v: a.v + (b.v - a.v) * s + (Math.random() - .5) * v0 * .05, tint: b.tint, born: years, src: 'ring' }); }
  B.splice(B.indexOf(b), 1); if (sel === b) pickBody(null); flashes.push({ x: b.x, y: b.y, r: b.r * 2.4, age: 0, word: '로슈 한계' }); stats.shred++; const pan = clamp(b.x / 3, -1, 1); audio.noise({ dur: .9, gain: .14, freq: 700, slideTo: 3200, pan, send: .5 }); audio.tone({ freq: 220, slideTo: 60, dur: .5, gain: .12, pan }); buzz(20);
}
function merge(a, b) {
  const m = a.m + b.m; a.x = (a.x * a.m + b.x * b.m) / m; a.y = (a.y * a.m + b.y * b.m) / m; a.u = (a.u * a.m + b.u * b.m) / m; a.v = (a.v * a.m + b.v * b.m) / m; const k0 = a.k; a.m = m; a.k = kindOf(m); a.r = a.k.r * Math.cbrt(clamp(m / a.k.m, .5, 4)); if (a.k !== k0) a.tint = a.k.tint; a.sp = null;
  B.splice(B.indexOf(b), 1); if (sel === b) pickBody(a); const big = isStar(b); flashes.push({ x: b.x, y: b.y, r: big ? .55 : .16, age: 0 }); stats.merge++;
  if (big) for (let i = 0; i < 130; i++) { const t = Math.random() * 6.283, s = Math.sqrt(2 * G * m / a.r) * (.35 + Math.random() * .75); D.push({ x: a.x + Math.cos(t) * a.r, y: a.y + Math.sin(t) * a.r, u: a.u + Math.cos(t) * s, v: a.v + Math.sin(t) * s, tint: '#c4573a', born: years, src: 'burst' }); }
  audio.tone({ freq: big ? 90 : 190, slideTo: big ? 34 : 80, dur: big ? 1.4 : .3, gain: big ? .35 : .14, send: .5 }); audio.noise({ dur: big ? 1.2 : .2, gain: big ? .2 : .08, band: 'lowpass', freq: 1400, slideTo: 120, send: .5 }); buzz(big ? 45 : 12); shakeT = big && !reduced() ? 1 : shakeT;
}
const buzz = (ms) => { if (navigator.userActivation?.hasBeenActive) haptic(ms); }; let shakeT = 0;
const stats = { shred: 0, merge: 0 };

/* ================= 해도 ================= */
function clear() { B = []; D = []; years = 0; nameAt = Math.random() * 20 | 0; flashes = []; pickBody(null); stats.shred = stats.merge = 0; task = null; }
const circ = (h, r, ang, m, name, tint, dir = 1) => { const v = Math.sqrt(G * (h.m + m) / r) * dir; return add(h.x + Math.cos(ang) * r, h.y + Math.sin(ang) * r, h.u - Math.sin(ang) * v, h.v + Math.cos(ang) * v, m, name, tint); };
const MAPS = {
  solar() { const s = add(0, 0, 0, 0, 1, '태양'); [['수성', .387, .206, 1.66e-7, '#9b8a72'], ['금성', .723, .007, 2.45e-6, '#d0ad66'], ['지구', 1, .017, 3e-6, '#6f94a0'], ['화성', 1.524, .093, 3.2e-7, '#b8694a']].forEach(([n, a, e, m, c], i) => { const t = i * 2.1 + .4, r = a * (1 - e), v = Math.sqrt(G * (1 + e) / r); const b = add(Math.cos(t) * r, Math.sin(t) * r, -Math.sin(t) * v, Math.cos(t) * v, m, n, c); b.r *= [.72, 1, 1, .85][i]; }); return 1.72; },
  binary() { const a = .56, M = 1.3, w = Math.sqrt(G * M / a ** 3), m1 = 1, m2 = .3, r1 = a * m2 / M, r2 = a * m1 / M; add(-r1, 0, 0, -w * r1, m1); add(r2, 0, 0, w * r2, m2); const h = { x: 0, y: 0, u: 0, v: 0, m: M }; circ(h, 1.62, 1, 3e-6); circ(h, 2.35, 3.4, 1e-3); return 2.7; },
  eight() { const L = 1.15, k = Math.sqrt(G / L); [[-.97000436, .24308753, .466203685, .43236573], [.97000436, -.24308753, .466203685, .43236573], [0, 0, -.93240737, -.86473146]].forEach(([x, y, u, v], i) => { const b = add(x * L, y * L, u * k, v * k, 1, null, ['#e0a93a', '#c4573a', '#6f94a0'][i]); b.r *= .8; }); return 1.75; },
  trojan() { const s = add(0, 0, 0, 0, 1), R0 = 1.7, j = circ(s, R0, 0, 1e-3), v = Math.sqrt(G / R0); s.v = -j.v * 1e-3; for (let i = 0; i < 420; i++) { const side = i % 2 ? 1 : -1, near = i < 300, t = near ? side * (Math.PI / 3 + (Math.random() - .5) * .75) : Math.random() * 6.283, r = R0 * (1 + (Math.random() - .5) * (near ? .035 : .6)), q = Math.sqrt(G / r); D.push({ x: Math.cos(t) * r, y: Math.sin(t) * r, u: -Math.sin(t) * q, v: Math.cos(t) * q, tint: near ? (side > 0 ? '#9c2f1c' : '#2f5a68') : '#7a6040', born: 0, src: 'ast' }); } return 2.1; },
  empty() { return 2.1; }
};
let span = 2, quiet = false;
function openMap(n) { clear(); span = MAPS[n](); want.x = want.y = 0; fit(); cam.x = cam.y = 0; cam.s = want.s * .8; accel(B); if (n !== 'empty') { quiet = true; for (let i = 0; i < 90; i++) advance(.01); quiet = false; years = 0; for (const b of B) b.born = -1; } paintTask(); }
const fit = () => { want.s = Math.min((view.w - (phone ? 40 : 160)) / 2, (view.h - (view.w >= 600 && view.w <= 1000 && view.h <= 500 ? 150 : phone ? 330 : 140)) / 2) / span; };

/* ================= 과제 ================= */
const st = window.WonderLab?.load?.()['gravity-sandbox'] || {}, won = new Set(st.voyages || []);
const stars = () => B.filter(isStar), planets = () => B.filter((b) => !isStar(b));
const near = (list) => list.every((a) => list.some((b) => a !== b && Math.hypot(a.x - b.x, a.y - b.y) < 6));
const TASKS = [
  { id: 'circle', name: '둥근 궤도', text: '별 하나에 행성을 놓아 이심률 0.1 아래로 한 해를 돌게 하기', need: 1, go() { add(0, 0, 0, 0, 1); kind = KINDS[0]; return 1.9; }, ok: () => planets().some((b) => { const o = orbit(b); return o && o.e < .1 && isStar(o.h); }), unit: '년' },
  { id: 'ring', name: '고리 만들기', text: '행성을 별 가까이 던져 부수고, 부스러기 60알을 반년 붙잡아 두기', need: .5, go() { add(0, 0, 0, 0, 1); kind = KINDS[1]; return 1.6; }, ok: () => { let n = 0; const s = stars()[0]; if (!s) return false; for (const p of D) if (p.src === 'ring' && ((p.u - s.u) ** 2 + (p.v - s.v) ** 2) / 2 < G * s.m / Math.hypot(p.x - s.x, p.y - s.y)) n++; return n >= 60; }, unit: '년' },
  { id: 'binary', name: '3년 버티는 쌍둥이 별', text: '빈 바다에 별 둘을 놓아, 부딪치지도 흩어지지도 않게 3년 지키기', need: 3, go() { kind = KINDS[3]; return 2.1; }, ok: () => stars().length === 2 && near(stars()) && bound(stars()), unit: '년' },
  { id: 'tatooine', name: '해가 둘인 행성', text: '두 별을 한꺼번에 도는 행성을 2년 지키기', need: 2, go() { const a = .5, w = Math.sqrt(G * 2 / a ** 3); add(-a / 2, 0, 0, -w * a / 2, 1); add(a / 2, 0, 0, w * a / 2, 1); kind = KINDS[0]; return 2.5; }, ok: () => { const s = stars(); if (s.length !== 2) return false; const sep = Math.hypot(s[0].x - s[1].x, s[0].y - s[1].y), cx = (s[0].x + s[1].x) / 2, cy = (s[0].y + s[1].y) / 2; return planets().some((p) => { const r = Math.hypot(p.x - cx, p.y - cy); return r > sep * 1.2 && r < 5; }); }, unit: '년' },
  { id: 'three', name: '별 셋', text: '별 셋을 2년 동안 하나도 잃지 않기. 둘을 바짝 붙이고 하나를 멀리 두는 것이 비결', need: 2, go() { kind = KINDS[3]; return 2.6; }, ok: () => stars().length === 3 && near(stars()) && bound(stars()), unit: '년' }
];
const bound = (L) => { let e = 0, M = 0, u = 0, v = 0; for (const b of L) { M += b.m; u += b.u * b.m; v += b.v * b.m; } u /= M; v /= M; L.forEach((a, i) => { e += a.m * ((a.u - u) ** 2 + (a.v - v) ** 2) / 2; for (let j = i + 1; j < L.length; j++) e -= G * a.m * L[j].m / Math.hypot(a.x - L[j].x, a.y - L[j].y); }); return e < 0; };
let task = null, taskT = 0, taskDone = false;
function startTask(t) { clear(); span = t.go(); want.x = want.y = 0; fit(); cam.s = want.s * .85; cam.x = cam.y = 0; accel(B); task = t; taskT = 0; taskDone = false; paintKinds(); paintTask(); $('#tasks').close(); }
function tickTask(dt) {
  if (!task || taskDone) return; if (task.ok()) taskT += dt; else taskT = 0; paintTask();
  if (taskT >= task.need) { taskDone = true; won.add(task.id); window.WonderLab?.record({ voyages: [...won] }); paintTask(); [392, 494, 587, 784, 988].forEach((f, i) => bell(f, .12, i * .13)); buzz(40); }
}
function paintTask() { const el = $('#task'), h = !task ? (years < 3 ? '빈 곳을 누르면 둥근 궤도, 끌었다 놓으면 새총' : '') : taskDone ? `해냈어요<b>${task.name}</b>` : `${taskT.toFixed(1)} / ${task.need}${task.unit}<b>${task.text}</b>`; if (el.innerHTML !== h) el.innerHTML = h; }
function paintTasks() { $('#task-list').innerHTML = TASKS.map((t, i) => `<li class="${won.has(t.id) ? 'done' : ''}"><b>${t.name}</b><span>${t.text}</span><button type="button" data-i="${i}">시작</button></li>`).join(''); }

/* ================= 손그림 ================= */
const cv = $('#c'), ctx = cv.getContext('2d'); let phone = innerWidth <= 900 || (innerWidth <= 1000 && innerHeight <= 500), paper = null;
const INK = '#3b2614';
function wobble(g, x, y, r, seed, amp = .03, n = 40) { g.beginPath(); for (let i = 0; i <= n; i++) { const a = i / n * 6.2832, q = r * (1 + amp * (Math.sin(a * 3 + seed) * .5 + Math.sin(a * 5 + seed * 2.3) * .35 + Math.sin(a * 9 + seed) * .15)); g[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * q, y + Math.sin(a) * q); } g.closePath(); }
function sprite(k, tint, seed, S = 128) { // 펜 선과 물감 한 겹
  const c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d'), m = S / 2, r = S * (k.m >= .05 && k.id !== 'hole' ? .20 : .34), R = rng(seed * 1000 | 0); g.lineCap = 'round'; g.lineJoin = 'round';
  if (k.id === 'hole') { for (let i = 0; i < 5; i++) { g.strokeStyle = INK; g.globalAlpha = .75 - i * .1; g.lineWidth = 1.5; g.beginPath(); for (let t = 0; t < 5; t += .1) { const q = r * (.62 + t * .115), a = t + i * 1.257; g[t ? 'lineTo' : 'moveTo'](m + Math.cos(a) * q, m + Math.sin(a) * q); } g.stroke(); } g.globalAlpha = 1; g.fillStyle = '#140d07'; wobble(g, m, m, r * .62, seed); g.fill(); return c; }
  if (k.m >= .05) { // 옛 해도의 해: 곧은 빛살과 물결 빛살, 얼굴
    g.strokeStyle = INK; g.fillStyle = tint; g.lineWidth = 1.6; for (let i = 0; i < 16; i++) { g.save(); g.translate(m, m); g.rotate(i / 16 * 6.2832); g.beginPath(); if (i % 2) { g.moveTo(r * 1.1, -r * .16); g.bezierCurveTo(r * 1.45, -r * .5, r * 1.5, r * .32, r * 2.1, 0); g.bezierCurveTo(r * 1.6, r * .6, r * 1.45, -.1 * r, r * 1.1, r * .2); } else { g.moveTo(r * 1.1, -r * .2); g.lineTo(r * 2.05, 0); g.lineTo(r * 1.1, r * .2); } g.globalAlpha = .75; g.fill(); g.globalAlpha = 1; g.stroke(); g.restore(); }
    g.fillStyle = tint; wobble(g, m, m, r, seed, .02); g.fill(); g.fillStyle = 'rgba(255,240,195,.5)'; wobble(g, m - r * .15, m - r * .15, r * .7, seed, .04); g.fill(); g.lineWidth = 2; wobble(g, m, m, r, seed, .02); g.stroke(); g.lineWidth = 1.5; g.beginPath(); for (const s of [-1, 1]) { g.moveTo(m + s * r * .52, m - r * .2); g.quadraticCurveTo(m + s * r * .33, m - r * .36, m + s * r * .16, m - r * .2); g.moveTo(m + s * r * .42, m - r * .06); g.arc(m + s * r * .34, m - r * .06, r * .06, 0, 7); } g.moveTo(m, m - r * .14); g.quadraticCurveTo(m - r * .14, m + r * .18, m + r * .04, m + r * .2); g.moveTo(m - r * .3, m + r * .42); g.quadraticCurveTo(m, m + r * .62, m + r * .3, m + r * .42); g.stroke(); return c;
  }
  g.fillStyle = tint; wobble(g, m + 1, m + 1, r, seed, .03); g.fill(); g.save(); wobble(g, m, m, r * .98, seed, .03); g.clip(); // 줄무늬나 얼룩
  g.fillStyle = 'rgba(255,245,215,.35)'; for (let i = 0; i < (k.id === 'gas' ? 4 : 3); i++) { g.beginPath(); if (k.id === 'gas') g.ellipse(m, m - r + (i + .5) * r * .5, r * 1.1, r * .1, .08, 0, 7); else g.ellipse(m + (R() - .5) * r, m + (R() - .5) * r, r * (.2 + R() * .25), r * (.12 + R() * .2), R() * 3, 0, 7); g.fill(); }
  g.strokeStyle = INK; g.lineWidth = 1.5; g.globalAlpha = .7; for (let i = 0; i < 9; i++) { const q = i / 9; g.beginPath(); g.moveTo(m + r * (1.1 - q * .9), m - r * (.75 - q * .3) + q * r * .6); g.lineTo(m + r * (.25 - q * .8) + q * r * .3, m + r * 1.05); g.stroke(); } g.restore();
  g.strokeStyle = INK; g.lineWidth = 2.6; wobble(g, m, m, r, seed, .03); g.stroke(); if (k.id === 'gas') { g.lineWidth = 2; g.beginPath(); g.ellipse(m, m, r * 1.42, r * .34, -.35, -.35, Math.PI + .35); g.stroke(); } return c;
}
function makePaper(w, h, d) {
  const c = document.createElement('canvas'); c.width = w * d; c.height = h * d; const g = c.getContext('2d'), R = rng(77); g.scale(d, d); g.fillStyle = '#e6d3a8'; g.fillRect(0, 0, w, h);
  const n = document.createElement('canvas'); n.width = n.height = 256; const ng = n.getContext('2d'), im = ng.createImageData(256, 256); for (let i = 0; i < 65536; i++) { const v = 110 + R() * 90; im.data.set([v * .8, v * .6, v * .35, 16 + R() * 20], i * 4); } ng.putImageData(im, 0, 0); g.fillStyle = g.createPattern(n, 'repeat'); g.fillRect(0, 0, w, h); g.globalAlpha = .5; g.save(); g.scale(5, 5); g.fillRect(0, 0, w, h); g.restore(); g.globalAlpha = 1;
  for (let i = 0; i < 26; i++) { const x = R() * w, y = R() * h, r = 60 + R() * 240, q = g.createRadialGradient(x, y, r * .2, x, y, r); q.addColorStop(0, `rgba(150,100,45,${.03 + R() * .05})`); q.addColorStop(1, 'rgba(150,100,45,0)'); g.fillStyle = q; g.fillRect(0, 0, w, h); }
  const v = g.createRadialGradient(w / 2, h / 2, Math.min(w, h) * .35, w / 2, h / 2, Math.hypot(w, h) * .56); v.addColorStop(0, 'rgba(110,65,20,0)'); v.addColorStop(1, 'rgba(98,54,16,.5)'); g.fillStyle = v; g.fillRect(0, 0, w, h);
  for (const x of phone ? [w / 2] : [w / 3, w * 2 / 3]) { const q = g.createLinearGradient(x - 14, 0, x + 14, 0); q.addColorStop(0, 'rgba(90,50,15,0)'); q.addColorStop(.48, 'rgba(90,50,15,.13)'); q.addColorStop(.52, 'rgba(255,245,215,.25)'); q.addColorStop(1, 'rgba(255,245,215,0)'); g.fillStyle = q; g.fillRect(x - 14, 0, 28, h); }
  // 눈금 테두리
  const m = phone ? 8 : 22, t = phone ? 6 : 9; g.strokeStyle = INK; g.lineWidth = 1.5; g.strokeRect(m, m, w - 2 * m, h - 2 * m); g.strokeRect(m + t, m + t, w - 2 * m - 2 * t, h - 2 * m - 2 * t); g.lineWidth = .8; g.strokeRect(m + t + 4, m + t + 4, w - 2 * m - 2 * t - 8, h - 2 * m - 2 * t - 8); g.fillStyle = INK; const L = phone ? 26 : 40;
  const nx = Math.round((w - 2 * m) / L), ny = Math.round((h - 2 * m) / L); for (let i = 0; i < nx; i += 2) { const a = m + i * (w - 2 * m) / nx; g.fillRect(a, m, (w - 2 * m) / nx, t); g.fillRect(a, h - m - t, (w - 2 * m) / nx, t); } for (let i = 1; i < ny; i += 2) { const a = m + i * (h - 2 * m) / ny; g.fillRect(m, a, t, (h - 2 * m) / ny); g.fillRect(w - m - t, a, t, (h - 2 * m) / ny); }
  { // 항정선: 옛 해도에서 나침도마다 뻗어 나온 방위선
    const cx = phone ? w * .5 : 158, cy = phone ? h * .5 : h - 212; g.save(); g.beginPath(); g.rect(m + t + 4, m + t + 4, w - 2 * m - 2 * t - 8, h - 2 * m - 2 * t - 8); g.clip(); for (let i = 0; i < 32; i++) { const a = i / 32 * 6.2832; g.strokeStyle = i % 4 ? 'rgba(59,38,20,.10)' : 'rgba(156,47,28,.17)'; g.lineWidth = 1; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(a) * 3000, cy + Math.sin(a) * 3000); g.stroke(); } g.restore();
  }
  if (!phone) { // 나침도
    const x = 158, y = h - 212, r = 78; g.save(); g.translate(x, y); g.globalAlpha = .62; g.strokeStyle = INK; g.lineWidth = 1; g.beginPath(); g.arc(0, 0, r * .62, 0, 7); g.moveTo(r * .56, 0); g.arc(0, 0, r * .56, 0, 7); g.stroke(); for (const [n0, len, wd, off] of [[8, .62, .10, Math.PI / 8], [4, .80, .14, Math.PI / 4], [4, 1, .17, 0]]) for (let i = 0; i < n0; i++) { g.save(); g.rotate(off + i * 6.2832 / n0); for (const s of [-1, 1]) { g.beginPath(); g.moveTo(0, 0); g.lineTo(s * r * wd, -r * wd); g.lineTo(0, -r * len); g.closePath(); g.fillStyle = s < 0 ? '#e9d7ad' : i || off ? INK : '#9c2f1c'; g.fill(); g.stroke(); } g.restore(); } g.globalAlpha = .75; g.fillStyle = INK; g.font = '700 15px "Nanum Myeongjo", serif'; g.textAlign = 'center'; g.fillText('북', 0, -r - 7); g.restore();
  }
  return c;
}
let view = { w: innerWidth, h: innerHeight, dpr: 1 };
view = fitCanvas(cv, { ctx, maxDpr: 2, onResize(w, h, d) { phone = w <= 900 || (w <= 1000 && h <= 500); if (view.w !== w || view.h !== h) view = { w, h, dpr: d }; paper = makePaper(w, h, Math.min(d, 1.5)); fit(); } });
document.fonts?.ready.then(() => { paper = makePaper(view.w, view.h, Math.min(view.dpr, 1.5)); });
const cyOff = () => (phone ? 4 : 18), sx = (x) => view.w / 2 + (x - cam.x) * cam.s, sy = (y) => view.h / 2 + cyOff() - (y - cam.y) * cam.s;
const wx = (x) => (x - view.w / 2) / cam.s + cam.x, wy = (y) => -(y - view.h / 2 - cyOff()) / cam.s + cam.y;

/* 휘어진 바다: 격자선이 무거운 것 쪽으로 끌려간다 */
function sea() {
  const step = (phone ? 34 : 44), wells = B.filter((b) => b.m > 1e-4).map((b) => ({ x: sx(b.x), y: sy(b.y), k: Math.pow(b.m, .42) * cam.s * .62, r: b.r * cam.s * 1.2 }));
  const ox = ((view.w / 2 - cam.x * cam.s) % step + step) % step, oy = ((view.h / 2 + cam.y * cam.s) % step + step) % step, m = phone ? 18 : 36;
  const bend = (x, y) => { let X = x, Y = y; for (const w of wells) { const dx = w.x - x, dy = w.y - y, d = Math.hypot(dx, dy) + .01, pull = Math.min(d * .9, w.k * w.k / (d + w.k * .7) * .6); X += dx / d * pull; Y += dy / d * pull; } return [X, Y]; };
  ctx.save(); ctx.beginPath(); ctx.rect(m, m, view.w - 2 * m, view.h - 2 * m); ctx.clip(); ctx.strokeStyle = 'rgba(70,90,88,.5)'; ctx.lineWidth = 1; ctx.beginPath(); const q = 11;
  for (let x = ox; x < view.w; x += step) for (let y = 0, f = 1; y <= view.h + q; y += q, f = 0) ctx[f ? 'moveTo' : 'lineTo'](...bend(x, y)); for (let y = oy; y < view.h; y += step) for (let x = 0, f = 1; x <= view.w + q; x += q, f = 0) ctx[f ? 'moveTo' : 'lineTo'](...bend(x, y)); ctx.stroke(); ctx.restore();
}
function trail(b) {
  const T = b.trail; if (T.length < 4) return; ctx.strokeStyle = b.k.id === 'hole' ? INK : b.tint; ctx.lineCap = 'round'; const n = T.length / 2, P = 5;
  for (let p = 0; p < P; p++) { const a = Math.floor(n * p / P), z = Math.min(n - 1, Math.floor(n * (p + 1) / P)); ctx.globalAlpha = .14 + .6 * (p + 1) / P; ctx.lineWidth = .8 + 1.5 * (p + 1) / P; ctx.beginPath(); ctx.moveTo(sx(T[a * 2]), sy(T[a * 2 + 1])); for (let i = a + 1; i <= z; i++) ctx.lineTo(sx(T[i * 2]), sy(T[i * 2 + 1])); ctx.stroke(); } ctx.globalAlpha = 1;
}
function body(b, time) {
  const x = sx(b.x), y = sy(b.y), r = Math.max(b.r * cam.s, isStar(b) ? (phone ? 15 : 22) : b.k.id === 'gas' ? (phone ? 17 : 24) : phone ? 13 : 13 + b.r * 110); if (!b.sp) b.sp = sprite(b.k, b.tint, b.seed); const S = r * (isStar(b) && b.k.id !== 'hole' ? 3.3 : 2.35), age = clamp((years - b.born) * 12 + .3); ctx.save(); ctx.translate(x, y); if (b.stretch > .02) { const h = host(b.x, b.y, b); if (h) { const a = Math.atan2(-(h.y - b.y), h.x - b.x); ctx.rotate(a); ctx.scale(1 + b.stretch * .9, 1 - b.stretch * .35); ctx.rotate(-a); } } if (isStar(b) && !reduced()) ctx.rotate(Math.sin(time * .5 + b.seed) * .07 + (b.k.id === 'hole' ? -time * .7 : 0)); ctx.scale(age, age); ctx.drawImage(b.sp, -S / 2, -S / 2, S, S); ctx.restore();
  ctx.font = `400 ${phone ? 18 : 21}px "Nanum Pen Script", cursive`; ctx.textAlign = 'left'; ctx.fillStyle = INK; const L = isStar(b) ? r * 1.5 : r * .95; ctx.fillText(b.name, x + L + 3, y + L * .6 + 6);
  if (sel === b) { ctx.strokeStyle = '#9c2f1c'; ctx.lineWidth = 1.6; ctx.setLineDash([5, 4]); ctx.beginPath(); ctx.arc(x, y, S * .5 + 7, 0, 7); ctx.stroke(); ctx.setLineDash([]); }
}
let aim = null, path = null;
function render(time, dt) {
  cam.x = damp(cam.x, want.x, 6, dt); cam.y = damp(cam.y, want.y, 6, dt); cam.s = damp(cam.s, want.s, 6, dt); ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0); ctx.drawImage(paper, 0, 0, view.w, view.h);
  if (shakeT > 0) { shakeT = Math.max(0, shakeT - dt * 2); ctx.translate(Math.sin(time * 60) * 5 * shakeT, Math.cos(time * 47) * 5 * shakeT); }
  sea(); const m = phone ? 18 : 36; ctx.save(); ctx.beginPath(); ctx.rect(m, m, view.w - 2 * m, view.h - 2 * m); ctx.clip(); for (const b of B) trail(b);
  const by = {}; for (const p of D) (by[p.tint] ||= []).push(p); for (const [c, L] of Object.entries(by)) { ctx.fillStyle = 'rgba(59,38,20,.55)'; for (const p of L) ctx.fillRect(sx(p.x) - .4, sy(p.y) - .4, 2.6, 2.6); ctx.fillStyle = c; for (const p of L) ctx.fillRect(sx(p.x) - 1.1, sy(p.y) - 1.1, 2.3, 2.3); }
  for (const b of B) b.sort = isStar(b) ? 1 : 0; for (const b of [...B].sort((p, q) => q.sort - p.sort)) body(b, time);
  for (const f of flashes) { f.age += dt; const t = f.age / 1.1, x = sx(f.x), y = sy(f.y), r = f.r * cam.s; ctx.strokeStyle = '#9c2f1c'; ctx.globalAlpha = Math.max(0, 1 - t); ctx.lineWidth = 2; ctx.beginPath(); for (let i = 0; i < 18; i++) { const a = i / 18 * 6.2832, q = i % 2 ? .75 : 1; ctx.moveTo(x + Math.cos(a) * r * (.5 + t * 1.1), y + Math.sin(a) * r * (.5 + t * 1.1)); ctx.lineTo(x + Math.cos(a) * r * (.8 + t * 1.9) * q, y + Math.sin(a) * r * (.8 + t * 1.9) * q); } ctx.stroke(); if (f.word) { ctx.fillStyle = '#9c2f1c'; ctx.font = '400 25px "Nanum Pen Script", cursive'; ctx.textAlign = 'center'; ctx.fillText(f.word, x, y - r * 1.6 - 18 * t); } ctx.globalAlpha = 1; } flashes = flashes.filter((f) => f.age < 1.1);
  if (aim) { const x = sx(aim.x), y = sy(aim.y); if (path) { ctx.strokeStyle = '#9c2f1c'; ctx.lineWidth = 2; ctx.setLineDash([8, 6]); ctx.beginPath(); path.pts.forEach(([a, b], i) => ctx[i ? 'lineTo' : 'moveTo'](sx(a), sy(b))); ctx.stroke(); ctx.setLineDash([]); const [ex, ey] = path.pts.at(-1); ctx.beginPath(); const X = sx(ex), Y = sy(ey); if (path.hit) { ctx.moveTo(X - 7, Y - 7); ctx.lineTo(X + 7, Y + 7); ctx.moveTo(X + 7, Y - 7); ctx.lineTo(X - 7, Y + 7); } else ctx.arc(X, Y, 4, 0, 7); ctx.stroke(); if (path.hit) { ctx.fillStyle = '#9c2f1c'; ctx.font = '400 22px "Nanum Pen Script", cursive'; ctx.textAlign = 'center'; ctx.fillText(path.hit, clamp(X, 60, view.w - 60), Y - 14); } }
    if (aim.pull) { ctx.strokeStyle = INK; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(aim.px, aim.py); ctx.stroke(); ctx.beginPath(); ctx.arc(aim.px, aim.py, 6, 0, 7); ctx.stroke(); } if (!aim.sp) aim.sp = sprite(kind, kind.tint, 3); const S = Math.max(kind.r * cam.s, 11) * (kind.m >= .05 && kind.id !== 'hole' ? 3.3 : 2.35); ctx.drawImage(aim.sp, x - S / 2, y - S / 2, S, S); }
  ctx.restore();
}

/* ================= 발사 ================= */
// 누르기만 했을 때 돌 상대. 가까이 뭉친 별들은 한 덩어리로 보고 그 무게중심을 돈다
function around(x, y) { const h = host(x, y); if (!h) return null; const R = Math.hypot(h.x - x, h.y - y), c = { x: 0, y: 0, u: 0, v: 0, m: 0 }; for (const b of B) if (b === h || (isStar(b) && isStar(h) && Math.hypot(b.x - h.x, b.y - h.y) < R * .6)) { c.m += b.m; for (const k of ['x', 'y', 'u', 'v']) c[k] += b[k] * b.m; } for (const k of ['x', 'y', 'u', 'v']) c[k] /= c.m; return c; }
function launchVel(a) { const PWR = 11 / 150; if (a.pull) return [(a.sx - a.px) * PWR + a.hu, -(a.sy - a.py) * PWR + a.hv]; const h = around(a.x, a.y); if (!h) return [0, 0]; const dx = a.x - h.x, dy = a.y - h.y, r = Math.hypot(dx, dy) || .01, v = Math.sqrt(G * (h.m + kind.m) / r); return [h.u - dy / r * v, h.v + dx / r * v]; }
// 새 천체가 들어오면 전체의 무게중심이 멈춰 보이는 기준틀로 옮긴다. 상대 운동은 그대로다
function still(L, extra = []) { let M = 0, u = 0, v = 0; for (const b of L) { M += b.m; u += b.m * b.u; v += b.m * b.v; } if (!M) return; u /= M; v /= M; for (const b of [...L, ...extra]) { b.u -= u; b.v -= v; } }
function predict() {
  const [u, v] = launchVel(aim), L = B.map((b) => ({ x: b.x, y: b.y, u: b.u, v: b.v, m: b.m, r: b.r, star: isStar(b) })), me = { x: aim.x, y: aim.y, u, v, m: kind.m, r: kind.r, star: kind.m >= .05 }; L.push(me); still(L); const pts = [[me.x, me.y]]; let hit = null, t = 0;
  kdk(L, 1.6, .06, 1500, (h) => { t += h; if (t > pts.length * .011) pts.push([me.x, me.y]); for (const b of L) { if (b === me) continue; const d = Math.hypot(b.x - me.x, b.y - me.y); if (b.star && !me.star && d < b.r * 1.098) { hit = '부서짐'; } else if (d < (b.r + me.r) * .42) hit = '부딪침'; if (hit) { pts.push([me.x, me.y]); return true; } } return false; }); path = { pts, hit };
}
let ptr = new Map(), pinch = null;
const bodyAt = (p) => { let best = null, q = 30; for (const b of B) { const d = Math.hypot(sx(b.x) - p.x, sy(b.y) - p.y) - b.r * cam.s * .6; if (d < q) { q = d; best = b; } } return q < 13 ? best : null; };
cv.addEventListener('pointerdown', (e) => {
  audio.ensure(); $('#maps').hidden = true; $('#b-map').setAttribute('aria-expanded', 'false'); cv.setPointerCapture(e.pointerId); const p = pointIn(cv, e); ptr.set(e.pointerId, p);
  if (ptr.size === 2) { const [a, b] = [...ptr.values()]; pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), s: want.s, mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2, cx: want.x, cy: want.y }; aim = path = null; return; }
  const hit = bodyAt(p); if (hit) { pickBody(sel === hit ? null : hit); return; } pickBody(null); if (B.length >= 24) { window.WonderLab?.toast('천체는 24개까지 놓을 수 있어요.'); return; }
  const h = host(wx(p.x), wy(p.y)); aim = { x: wx(p.x), y: wy(p.y), sx: p.x, sy: p.y, px: p.x, py: p.y, pull: false, hu: 0, hv: 0, h }; predict(); audio.noise({ dur: .06, gain: .05, freq: 3000 });
});
cv.addEventListener('pointermove', (e) => {
  if (!ptr.has(e.pointerId)) { cv.style.cursor = bodyAt(pointIn(cv, e)) ? 'pointer' : ''; return; } const p = pointIn(cv, e); ptr.set(e.pointerId, p);
  if (pinch && ptr.size === 2) { const [a, b] = [...ptr.values()]; want.s = clamp(pinch.s * Math.hypot(a.x - b.x, a.y - b.y) / pinch.d, 24, 700); want.x = pinch.cx - ((a.x + b.x) / 2 - pinch.mx) / want.s; want.y = pinch.cy + ((a.y + b.y) / 2 - pinch.my) / want.s; return; }
  if (aim) { aim.px = p.x; aim.py = p.y; if (Math.hypot(p.x - aim.sx, p.y - aim.sy) > 12) aim.pull = true; }
});
const up = (e) => { ptr.delete(e.pointerId); if (ptr.size < 2) pinch = null; if (!aim) return; if (e.type === 'pointerup') { const [u, v] = launchVel(aim), b = add(aim.x, aim.y, u, v, kind.m); still(B, D); accel(B); const s = Math.hypot(u, v); audio.tone({ freq: 160 + s * 14, slideTo: 320 + s * 22, dur: .22, gain: .1, type: 'triangle', send: .4, pan: clamp(b.x / 3, -1, 1) }); buzz(8); } aim = path = null; };
cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
cv.addEventListener('wheel', (e) => { e.preventDefault(); const p = pointIn(cv, e), x = wx(p.x), y = wy(p.y), s = clamp(want.s * Math.exp(-e.deltaY * .0012), 24, 700); want.x = x - (p.x - view.w / 2) / s; want.y = y + (p.y - view.h / 2 - cyOff()) / s; want.s = s; }, { passive: false });
cv.addEventListener('keydown', (e) => { const i = '12345'.indexOf(e.key); if (i >= 0) { kind = KINDS[i]; paintKinds(); } else if (e.key === 'Enter') { const a = Math.random() * 6.283, h = stars()[0], r = .5 + Math.random() * 1.1; if (h) circ(h, r, a, kind.m); else add(0, 0, 0, 0, kind.m); accel(B); } else if (e.key === ' ') { e.preventDefault(); $('#b-pause').click(); } else if (e.key === '+' || e.key === '=') want.s *= 1.2; else if (e.key === '-') want.s /= 1.2; });

/* ================= 표 ================= */
function pickBody(b) { sel = b; const t = $('#tag'); t.hidden = !b; if (!b) return; t.innerHTML = '<b></b><span></span><div><button type="button" id="t-del">지우기</button><button type="button" id="t-x">닫기</button></div>'; $('#t-del').onclick = () => { B.splice(B.indexOf(b), 1); accel(B); pickBody(null); }; $('#t-x').onclick = () => pickBody(null); paintTag(); }
const mass = (m) => m >= .05 ? `태양의 ${m >= 10 ? m.toFixed(0) : +m.toFixed(2)}배` : m >= 1e-4 ? `목성의 ${+(m / 9.55e-4).toFixed(1)}배` : `지구의 ${+(m / 3.003e-6).toFixed(2)}배`;
function paintTag() { if (!sel) return; const t = $('#tag'), o = orbit(sel); $('b', t).textContent = sel.name; let s = `질량 ${mass(sel.m)}`; if (o) s += o.E < 0 ? `<br>${o.h.name} 둘레 ${o.T.toFixed(2)}년<br>거리 ${o.r.toFixed(2)} AU, 이심률 ${o.e.toFixed(2)}<br>빠르기 ${(o.speed * 4.7405).toFixed(1)} km/s` : `<br>${o.h.name}에서 벗어나는 중<br>빠르기 ${(o.speed * 4.7405).toFixed(1)} km/s`; $('span', t).innerHTML = s; const w = 218, h = t.offsetHeight, x = sx(sel.x), y = sy(sel.y); t.style.left = `${clamp(x + 34 + w > view.w - 20 ? x - w - 34 : x + 34, 14, view.w - w - 14)}px`; t.style.top = `${clamp(y - 20, phone ? 130 : 100, view.h - h - (phone ? 170 : 130))}px`; }
$('#kinds').innerHTML = KINDS.map((k, i) => `<button type="button" data-k="${i}"><canvas width="96" height="96"></canvas>${k.name}</button>`).join(''); $$('#kinds canvas').forEach((c, i) => c.getContext('2d').drawImage(sprite(KINDS[i], KINDS[i].tint, i + 2, 96), 0, 0));
const paintKinds = () => $$('#kinds button').forEach((b, i) => b.setAttribute('aria-pressed', String(KINDS[i] === kind)));
$('#kinds').onclick = (e) => { const b = e.target.closest('[data-k]'); if (b) { kind = KINDS[+b.dataset.k]; paintKinds(); audio.ensure(); } };
$('#b-task').onclick = () => { paintTasks(); $('#tasks').showModal(); }; $('#tasks-x').onclick = () => $('#tasks').close(); $('#task-list').onclick = (e) => { const b = e.target.closest('[data-i]'); if (b) { audio.ensure(); startTask(TASKS[+b.dataset.i]); } };
$('#b-map').onclick = () => { const m = $('#maps'); m.hidden = !m.hidden; $('#b-map').setAttribute('aria-expanded', String(!m.hidden)); }; $('#maps').onclick = (e) => { const b = e.target.closest('[data-map]'); if (b) { audio.ensure(); openMap(b.dataset.map); $('#b-map').click(); } };
$('#b-pause').onclick = (e) => { paused = !paused; $('#b-pause').textContent = paused ? '흐르게' : '멈추기'; }; $('#b-fast').onclick = (e) => { fast = !fast; e.currentTarget.setAttribute('aria-pressed', String(fast)); };
audio.bindMute($('#b-mute')); const short = () => { $('#b-mute').textContent = audio.muted ? '음소거' : '소리'; }; short(); $('#b-mute').addEventListener('click', short);
const bell = (f, g = .06, at = 0, pan = 0) => { const t = audio.now + at; audio.tone({ freq: f, dur: 1.5, gain: g, send: .6, pan, at: t }); audio.tone({ freq: f * 2.76, dur: .4, gain: g * .25, send: .5, pan, at: t }); };
const SCALE = [0, 2, 4, 7, 9];
function chime(b) { // 한 바퀴를 돌 때마다 종이 울린다. 주기가 짧을수록 높은 음
  if (quiet) return; const h = host(b.x, b.y, b); if (!h) return; const a = Math.atan2(b.y - h.y, b.x - h.x); if (b.hostId === h.id && b.lastA !== null && Math.abs(a - b.lastA) < 1 && b.lastA < 0 !== a < 0 && b.x > h.x) { const o = orbit(b, h); if (o && o.E < 0) { const n = clamp(Math.round(7 - 4 * Math.log2(o.T)), -4, 16); bell(262 * 2 ** (Math.floor(n / 5) + SCALE[((n % 5) + 5) % 5] / 12), .04, 0, clamp(b.x / 3, -1, 1)); } } b.lastA = a; b.hostId = h.id;
}

/* ================= 반복 ================= */
let tagT = 0;
function advance(T) { kdk(B, T, .016, 900, (h) => { if (D.length) dustStep(h); return false; }); years += T; contact(); for (const b of B) { const n = b.trail.length; if (!n || Math.hypot(b.x - b.trail[n - 2], b.y - b.trail[n - 1]) * cam.s > 3) { b.trail.push(b.x, b.y); if (n > 1100) b.trail.splice(0, 2); } b.stretch *= .9; chime(b); } if (D.length) D = D.filter((p) => !p.dead && p.x * p.x + p.y * p.y < 400 && (p.src !== 'burst' || years - p.born < 1.2)); const far = 30; for (let i = B.length - 1; i >= 0; i--) if (Math.hypot(B[i].x, B[i].y) > far) { if (sel === B[i]) pickBody(null); B.splice(i, 1); } tickTask(T); }
loop({ hz: 60, maxFrame: .05, step(dt) { if (paused || $('#tasks').open) return; const slow = aim ? .22 : 1; advance(dt * YPS * (fast ? 3 : 1) * slow); }, render(_, dt, time) { if (aim) predict(); render(time, dt); if ((tagT += dt) > .1) { tagT = 0; paintTag(); $('#year').textContent = `${years.toFixed(1)}년째`; if (!task) paintTask(); } } });
paintKinds(); openMap('solar');
window.__lab = { get scale() { return cam.s; }, get origin() { return [sx(0), sy(0)]; }, add, advance, startTask, TASKS, openMap, energy, orbit, get B() { return B; }, get state() { return { n: B.length, dust: D.length, years, taskT, taskDone, won: [...won], stats: { ...stats }, screen: B.map((b) => [sx(b.x), sy(b.y)]) }; } };
