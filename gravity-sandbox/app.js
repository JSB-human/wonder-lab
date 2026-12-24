// 중력 항해도: 실제 단위(천문단위·년·태양질량)의 N체 중력을 밤바다의 해도처럼 그린다.
import { $, $$, clamp, lerp, damp, loop, fitCanvas, pointIn, audio, reduced, haptic } from '../lib/kit.js';
import { ROCK, GAS, planet, sun, hole, glow, chart, skin, warm, GOLD, CREAM, TAU } from './art.js';

const G = 4 * Math.PI ** 2, EPS2 = 1e-5, YPS = .17; // AU³/(년²·태양질량), 화면 1초 = 0.17년
const KINDS = [
  { id: 'rock', name: '돌 행성', m: 3e-6, r: .046, px: 19, tint: '#5fb6dc', note: 659 }, { id: 'gas', name: '큰 행성', m: 1e-3, r: .075, px: 28, tint: '#eab070', note: 440 },
  { id: 'red', name: '붉은 별', m: .3, r: .11, px: 22, tint: '#ff7a4a', note: 294 }, { id: 'sun', name: '노란 별', m: 1, r: .15, px: 25, tint: '#ffcf5c', note: 392 }, { id: 'hole', name: '검은 별', m: 8, r: .13, px: 25, tint: '#ffb36b', note: 98 }
];
const NAMES = '가람 너울 다솜 라온 마루 바다 새벽 아라 자락 차오름 타래 파랑 하늬 미르 별찌 여울 온새 도담 노을 이든'.split(' ');
let B = [], D = [], years = 0, nameAt = 0, uid = 1, sel = null, cam = { x: 0, y: 0, s: 150 }, want = { x: 0, y: 0, s: 150 };
let paused = false, fast = false, kind = KINDS[0], fx = [], rip = [], ghost = null, slowT = 0, holdT = 0;
const isStar = (b) => b.m >= .05, looks = [0, 0];
const kindOf = (m) => KINDS[m < 1e-4 ? 0 : m < .05 ? 1 : m < .65 ? 2 : m < 5 ? 3 : 4];
const nextLook = (k) => (k.id === 'rock' ? ROCK[looks[0] % ROCK.length] : k.id === 'gas' ? GAS[looks[1] % GAS.length] : null);
function add(x, y, u, v, m, name, look) { // look은 겉모습 이름이나 색
  const k = kindOf(m), skin = [...ROCK, ...GAS].find((s) => s.id === look) || nextLook(k); if (!look && skin) looks[k.id === 'gas' ? 1 : 0]++;
  const b = { id: uid++, x, y, u, v, m, k, r: k.r * Math.cbrt(clamp(m / k.m, .5, 4)), skin, tint: skin?.tint || (look?.[0] === '#' ? look : k.tint), name: name || NAMES[nameAt++ % NAMES.length], trail: [], when: [], ax: 0, ay: 0, born: years, age: 0, hot: 0, wob: 0, pulse: 0, stretch: 0, seed: Math.random() * 99, lastA: null }; B.push(b); return b;
}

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

const TOUCH = (star) => (star ? .42 : 1.5); // 행성끼리는 그린 크기가 겹칠 때 부딪힌 것으로 본다
function contact() {
  for (let i = 0; i < B.length; i++) for (let j = i + 1; j < B.length; j++) {
    let a = B[i], b = B[j]; if (b.m > a.m) [a, b] = [b, a]; const d = Math.hypot(a.x - b.x, a.y - b.y);
    const roche = isStar(a) && !isStar(b) ? a.r * .45 * 2.44 : 0; // 밀도가 같은 유체라면 별 반지름의 약 2.44배
    b.stretch = Math.max(b.stretch, roche ? clamp(1.9 - d / roche) : 0);
    if (roche && d < roche) { shred(b, a); return; }
    if (d < (a.r + b.r) * TOUCH(isStar(a))) { merge(a, b); return; }
  }
}
const panOf = (x) => clamp(x / 3, -1, 1);
function shred(b, a) {
  const n = 230, R = b.r * .55, dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy), v0 = Math.hypot(b.u - a.u, b.v - a.v);
  for (let i = 0; i < n; i++) { const t = Math.random() * 6.283, q = Math.sqrt(Math.random()) * R, s = 1 + (Math.random() - .5) * .07; D.push({ x: b.x + Math.cos(t) * q, y: b.y + Math.sin(t) * q, u: a.u + (b.u - a.u) * s + (Math.random() - .5) * v0 * .03, v: a.v + (b.v - a.v) * s + (Math.random() - .5) * v0 * .05, tint: b.tint, born: years, src: 'ring', z: .7 + Math.random() }); }
  B.splice(B.indexOf(b), 1); if (sel === b) pickBody(null); stats.shred++; const pan = panOf(b.x);
  burst(b.x, b.y, .5, '#ffb25a'); wave(b.x, b.y, 26); say({ x: b.x, y: b.y, t: 0, life: 2, word: '너무 가까워 부서졌어요', c: '#ffd9a0' }); slow(.9);
  audio.noise({ dur: 1.1, gain: .16, freq: 500, slideTo: 3600, pan, send: .5 }); audio.tone({ freq: 190, slideTo: 48, dur: .8, gain: .2, pan, send: .3 }); for (let i = 0; i < 16; i++) audio.tone({ freq: 2400 * 2 ** (-i / 9 + Math.random() * .3), at: audio.now + .08 + i * .055 + Math.random() * .03, dur: .35, gain: .022, pan: clamp(pan + Math.random() - .5, -1, 1), send: .7 }); buzz(20); quest('ring');
}
function merge(a, b) {
  const m = a.m + b.m, dv = Math.hypot(a.u - b.u, a.v - b.v), hx = lerp(a.x, b.x, .5), hy = lerp(a.y, b.y, .5), big = isStar(b), into = isStar(a), an = a.name, bn = b.name; a.x = (a.x * a.m + b.x * b.m) / m; a.y = (a.y * a.m + b.y * b.m) / m; a.u = (a.u * a.m + b.u * b.m) / m; a.v = (a.v * a.m + b.v * b.m) / m; const k0 = a.k; a.m = m; a.k = kindOf(m); a.r = a.k.r * Math.cbrt(clamp(m / a.k.m, .5, 4)); if (a.k !== k0) { a.skin = nextLook(a.k); a.tint = a.skin?.tint || a.k.tint; }
  B.splice(B.indexOf(b), 1); if (sel === b) pickBody(a); stats.merge++; a.hot = into ? 0 : 1.6; a.wob = 1; const pan = panOf(hx), pick = (L) => L[Math.random() * L.length | 0];
  if (big) for (let i = 0; i < 260; i++) { const t = Math.random() * 6.283, s = Math.sqrt(2 * G * m / a.r) * (.3 + Math.random() * .8); D.push({ x: a.x + Math.cos(t) * a.r, y: a.y + Math.sin(t) * a.r, u: a.u + Math.cos(t) * s, v: a.v + Math.sin(t) * s, tint: pick(['#ff7a4a', '#ffcf5c', '#ff9ac0']), born: years, src: 'burst', z: .8 + Math.random() * 1.4 }); }
  else if (!into) for (let i = 0; i < 150; i++) { const t = Math.random() * 6.283, s = (.5 + Math.random() ** 1.6 * 5) * clamp(.5 + dv * .1, .65, 1.3); D.push({ x: hx + Math.cos(t) * .03, y: hy + Math.sin(t) * .03, u: a.u + Math.cos(t) * s, v: a.v + Math.sin(t) * s, tint: pick([a.tint, b.tint]), born: years, src: 'shard', z: i < 12 ? 3.4 + Math.random() * 3.4 : .7 + Math.random() ** 2 * 1.7, a: Math.random() * 6 }); }
  const dark = a.k.id === 'hole' && k0.id !== 'hole'; burst(hx, hy, big ? 1.5 : .62, big ? '#ffd27a' : '#ff9a3c'); wave(hx, hy, big ? 60 : 30); if (big) setTimeout(() => wave(a.x, a.y, 34), 380); slow(big ? 1.5 : 1.1); holdT = reduced() ? 0 : big ? .12 : .07; shakeT = reduced() ? 0 : big ? 1.5 : .7;
  say({ x: hx, y: hy, t: 0, life: 2.4, word: dark ? '무거워져 검은 별이 됐어요' : big ? '별 둘이 하나가 됐어요' : into ? `${bn}, 별에 삼켜졌어요` : `${an}, ${bn}. 하나가 됐어요`, c: '#fff1cf' });
  audio.tone({ freq: big ? 84 : 128, slideTo: big ? 27 : 40, dur: big ? 2.4 : .9, gain: big ? .42 : .34, send: .5, pan: pan * .4 }); audio.noise({ dur: big ? 2 : .7, gain: big ? .24 : .2, band: 'lowpass', freq: big ? 1900 : 2600, slideTo: 90, send: .55, pan }); if (!big) for (let i = 0; i < 9; i++) audio.noise({ at: audio.now + .1 + Math.random() * .8, dur: .03 + Math.random() * .07, gain: .05 * Math.random() + .02, freq: 500 + Math.random() * 2200, q: 3, pan: clamp(pan + Math.random() - .5, -1, 1), send: .4 }); else [523, 784, 1047, 1568].forEach((f, i) => audio.tone({ freq: f * (dark ? .5 : 1), at: audio.now + .35 + i * .11, dur: 2.2, gain: .03, attack: .2, send: .9 }));
  buzz(big ? 45 : 22); quest(big ? 'boom' : into ? '' : 'crash');
}
const buzz = (ms) => { if (navigator.userActivation?.hasBeenActive) haptic(ms); }; let shakeT = 0;
const stats = { shred: 0, merge: 0 };
const say = (o) => { if (quiet) return; fx = fx.filter((f) => f.k !== 'word'); fx.push({ k: 'word', ...o }); };
const burst = (x, y, r, c) => { if (!quiet) fx.push({ k: 'burst', x, y, r, c, t: 0, life: r > 1 ? 1.9 : 1.2, a: Math.random() * 6 }); };
const wave = (x, y, amp, c = GOLD) => { if (quiet) return; rip.push({ x, y, amp: reduced() ? 0 : amp, t: 0 }); if (rip.length > 7) rip.shift(); fx.push({ k: 'ring', x, y, t: 0, life: .5 + amp * .016, r: 34 + amp * 3.6, c }); };
const slow = (s) => { if (!reduced() && !quiet) slowT = Math.max(slowT, s); };

/* ================= 해도 ================= */
function clear() { B = []; D = []; years = 0; nameAt = Math.random() * 20 | 0; fx = []; rip = []; ghost = null; slowT = holdT = 0; looks[0] = looks[1] = 0; pickBody(null); stats.shred = stats.merge = 0; task = null; }
const circ = (h, r, ang, m, name, tint, dir = 1) => { const v = Math.sqrt(G * (h.m + m) / r) * dir; return add(h.x + Math.cos(ang) * r, h.y + Math.sin(ang) * r, h.u - Math.sin(ang) * v, h.v + Math.cos(ang) * v, m, name, tint); };
const MAPS = {
  solar() { const s = add(0, 0, 0, 0, 1, '태양'); [['수성', .387, .206, 1.66e-7, 'gray'], ['금성', .723, .007, 2.45e-6, 'sand'], ['지구', 1, .017, 3e-6, 'sea'], ['화성', 1.524, .093, 3.2e-7, 'rust']].forEach(([n, a, e, m, c], i) => { const t = i * 2.1 + .4, r = a * (1 - e), v = Math.sqrt(G * (1 + e) / r); const b = add(Math.cos(t) * r, Math.sin(t) * r, -Math.sin(t) * v, Math.cos(t) * v, m, n, c); b.r *= [.72, 1, 1, .85][i]; }); return 1.72; },
  binary() { const a = .56, M = 1.3, w = Math.sqrt(G * M / a ** 3), m1 = 1, m2 = .3, r1 = a * m2 / M, r2 = a * m1 / M; add(-r1, 0, 0, -w * r1, m1); add(r2, 0, 0, w * r2, m2); const h = { x: 0, y: 0, u: 0, v: 0, m: M }; circ(h, 1.62, 1, 3e-6); circ(h, 2.35, 3.4, 1e-3); return 2.7; },
  eight() { const L = 1.15, k = Math.sqrt(G / L); [[-.97000436, .24308753, .466203685, .43236573], [.97000436, -.24308753, .466203685, .43236573], [0, 0, -.93240737, -.86473146]].forEach(([x, y, u, v], i) => { const b = add(x * L, y * L, u * k, v * k, 1, null, ['#ffcf5c', '#ff8a6a', '#8fd0ff'][i]); b.r *= .8; }); return 1.75; },
  trojan() { const s = add(0, 0, 0, 0, 1), R0 = 1.7, j = circ(s, R0, 0, 1e-3), v = Math.sqrt(G / R0); j.fix = 1; j.tl = .16; s.v = -j.v * 1e-3; for (let i = 0; i < 420; i++) { const side = i % 2 ? 1 : -1, near = i < 300, t = near ? side * (Math.PI / 3 + (Math.random() - .5) * .75) : Math.random() * 6.283, r = R0 * (1 + (Math.random() - .5) * (near ? .035 : .6)), q = Math.sqrt(G / r); D.push({ x: Math.cos(t) * r, y: Math.sin(t) * r, u: -Math.sin(t) * q, v: Math.cos(t) * q, tint: near ? (side > 0 ? '#ff9a6a' : '#6fd0ea') : '#b99a68', born: -9, src: 'ast', z: near ? 1.7 : 1 }); } return 2.1; },
  empty() { return 2.1; }
};
let span = 2, quiet = false;
function openMap(n) { clear(); span = MAPS[n](); want.x = want.y = 0; fit(); cam.x = cam.y = 0; cam.s = want.s * .8; accel(B); if (n !== 'empty') { quiet = true; for (let i = 0; i < 90; i++) advance(.01); quiet = false; years = 0; for (const b of B) { b.born = -1; b.age = 9; } } paintTask(); }
const fit = () => { want.s = Math.min((view.w - (phone ? 40 : 160)) / 2, (view.h - (view.w >= 600 && view.w <= 1000 && view.h <= 500 ? 150 : phone ? 270 : 140)) / 2) / span; };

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
// 과제를 고르기 전에는 다음에 해 볼 일을 한 줄로 이끈다. 일어나면 다음 줄로 넘어간다
const met = new Set(), QUEST = [['put', '빈 곳을 누르면 행성이 떠요'], ['crash', '행성이 지나는 길에 하나 더 놓아 부딪혀 보세요'], ['ring', '행성을 끌었다 놓아 해 곁으로 던져 보세요'], ['star', '노란 별을 하나 더 띄워 보세요'], ['boom', '별과 별을 부딪혀 보세요']];
function quest(id) { if (quiet || !id || met.has(id)) return; met.add(id); if (id !== 'put') { [784, 988, 1175].forEach((f, i) => bell(f, .05, .25 + i * .11)); const el = $('#task'); if (!reduced()) el.animate([{ opacity: 0, translate: '0 -8px' }, { opacity: 1, translate: '0 0' }], { duration: 500, delay: 900, fill: 'backwards' }); } paintTask(); }
function startTask(t) { clear(); span = t.go(); want.x = want.y = 0; fit(); cam.s = want.s * .85; cam.x = cam.y = 0; accel(B); task = t; taskT = 0; taskDone = false; paintKinds(); paintTask(); $('#tasks').close(); }
function tickTask(dt) {
  if (!task || taskDone) return; if (task.ok()) taskT += dt; else taskT = 0; paintTask();
  if (taskT >= task.need) { taskDone = true; won.add(task.id); window.WonderLab?.record({ voyages: [...won] }); paintTask(); [392, 494, 587, 784, 988].forEach((f, i) => bell(f, .12, i * .13)); buzz(40); }
}
function paintTask() { const el = $('#task'), h = !task ? (QUEST.find((q) => !met.has(q[0]))?.[1] || '') : taskDone ? `해냈어요<b>${task.name}</b>` : `${taskT.toFixed(1)} / ${task.need}${task.unit}<b>${task.text}</b>`; if (el.innerHTML !== h) el.innerHTML = h; }
function paintTasks() { $('#task-list').innerHTML = TASKS.map((t, i) => `<li class="${won.has(t.id) ? 'done' : ''}"><b>${t.name}</b><span>${t.text}</span><button type="button" data-i="${i}">시작</button></li>`).join(''); }

/* ================= 그림 ================= */
const cv = $('#c'), ctx = cv.getContext('2d'); let phone = innerWidth <= 900 || (innerWidth <= 1000 && innerHeight <= 500), paper = null;
let view = { w: innerWidth, h: innerHeight, dpr: 1 };
view = fitCanvas(cv, { ctx, maxDpr: 2, onResize(w, h, d) { phone = w <= 900 || (w <= 1000 && h <= 500); if (view.w !== w || view.h !== h) view = { w, h, dpr: d }; paper = chart(w, h, Math.min(d, 1.5), phone); fit(); } });
document.fonts?.ready.then(() => { paper = chart(view.w, view.h, Math.min(view.dpr, 1.5), phone); });
const cyOff = () => (phone ? 4 : 18), sx = (x) => view.w / 2 + (x - cam.x) * cam.s, sy = (y) => view.h / 2 + cyOff() - (y - cam.y) * cam.s;
const wx = (x) => (x - view.w / 2) / cam.s + cam.x, wy = (y) => -(y - view.h / 2 - cyOff()) / cam.s + cam.y;
const size = (k, r = k.r) => k.px * (phone ? 1 : 1.55) * Math.max(.5, (cam.s / (phone ? 96 : 185)) ** .55) * (r / k.r), vis = (b) => size(b.k, b.r); // 화면에 그리는 반지름(px)
const PEN = (n) => `400 ${n}px "Nanum Pen Script", cursive`;

/* 휘어진 바다: 격자선이 무거운 것 쪽으로 끌려가고, 충격이 지나가면 출렁인다 */
function sea() {
  const step = (phone ? 31 : 42), wells = B.filter((b) => b.m > 1e-4).map((b) => ({ x: sx(b.x), y: sy(b.y), k: Math.pow(b.m, .42) * cam.s * .62 }));
  const ox = ((view.w / 2 - cam.x * cam.s) % step + step) % step, oy = ((view.h / 2 + cam.y * cam.s) % step + step) % step, m = phone ? 15 : 36, W = rip.filter((r) => r.amp > 0).map((r) => ({ x: sx(r.x), y: sy(r.y), R: r.t * (phone ? 260 : 380), a: r.amp * Math.exp(-r.t * 1.9), w: 26 + r.amp * .6 + r.t * 26 }));
  const bend = (x, y) => { let X = x, Y = y; for (const w of wells) { const dx = w.x - x, dy = w.y - y, d = Math.hypot(dx, dy) + .01, pull = Math.min(d * .9, w.k * w.k / (d + w.k * .7) * .6); X += dx / d * pull; Y += dy / d * pull; } for (const w of W) { const dx = x - w.x, dy = y - w.y, d = Math.hypot(dx, dy) + .01, q = (d - w.R) / w.w; if (q > 2.4 || q < -3.4) continue; const s = w.a * Math.exp(-q * q) * Math.cos(q * 2.2); X += dx / d * s; Y += dy / d * s; } return [X, Y]; };
  const path = new Path2D(), q = 11; for (let x = ox; x < view.w; x += step) for (let y = 0, f = 1; y <= view.h + q; y += q, f = 0) path[f ? 'moveTo' : 'lineTo'](...bend(x, y)); for (let y = oy; y < view.h; y += step) for (let x = 0, f = 1; x <= view.w + q; x += q, f = 0) path[f ? 'moveTo' : 'lineTo'](...bend(x, y));
  ctx.save(); ctx.beginPath(); ctx.rect(m, m, view.w - 2 * m, view.h - 2 * m); ctx.clip(); ctx.strokeStyle = 'rgba(118,178,204,.27)'; ctx.lineWidth = 1; ctx.stroke(path); ctx.globalCompositeOperation = 'lighter';
  for (const b of B.filter(isStar).slice(0, 3)) { const x = sx(b.x), y = sy(b.y), R = cam.s * (.75 + Math.cbrt(b.m) * .55), c = b.k.id === 'red' ? '255,120,70' : b.k.id === 'hole' ? '255,140,70' : '255,200,96', g = ctx.createRadialGradient(x, y, 0, x, y, R); g.addColorStop(0, `rgba(${c},.75)`); g.addColorStop(.45, `rgba(${c},.26)`); g.addColorStop(1, `rgba(${c},0)`); ctx.strokeStyle = g; ctx.lineWidth = 1.3; ctx.stroke(path); const G = glow(b.k.id === 'sun' ? '#ffb347' : '#ff6a35'), Q = R * 1.5; ctx.globalAlpha = .34; ctx.drawImage(G, x - Q, y - Q, Q * 2, Q * 2); ctx.globalAlpha = 1; }
  for (const w of W) { if (w.a < 3) continue; const g = ctx.createRadialGradient(w.x, w.y, Math.max(0, w.R - w.w * 1.6), w.x, w.y, w.R + w.w); g.addColorStop(0, 'rgba(255,214,140,0)'); g.addColorStop(.62, `rgba(255,220,150,${clamp(w.a / 26) * .95})`); g.addColorStop(1, 'rgba(255,214,140,0)'); ctx.strokeStyle = g; ctx.lineWidth = 1.8; ctx.stroke(path); } ctx.restore();
}
function trail(b) {
  const T = b.trail, n = T.length / 2; if (n < 3) return; ctx.strokeStyle = b.tint; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; const P = 5, w = vis(b) * (phone ? .15 : .13), lit = 1 + b.pulse;
  for (let p = 0; p < P; p++) { const a = Math.floor((n - 1) * p / P), z = Math.floor((n - 1) * (p + 1) / P), k = (p + 1) / P; if (z <= a) continue; ctx.beginPath(); ctx.moveTo(sx(T[a * 2]), sy(T[a * 2 + 1])); for (let i = a + 1; i <= z; i++) ctx.lineTo(sx(T[i * 2]), sy(T[i * 2 + 1])); if (p === P - 1) ctx.lineTo(sx(b.x), sy(b.y)); ctx.globalAlpha = Math.min(1, .16 * k * lit); ctx.lineWidth = w * k * 4.2; ctx.stroke(); ctx.globalAlpha = Math.min(1, (.16 + .7 * k) * lit); ctx.lineWidth = .8 + w * k; ctx.stroke(); } ctx.globalAlpha = 1;
}
const lamp = (b) => { let best = null, f = 0; for (const s of B) if (s !== b && isStar(s) && s.k.id !== 'hole') { const q = s.m / ((s.x - b.x) ** 2 + (s.y - b.y) ** 2); if (q > f) { f = q; best = s; } } return best ? Math.atan2(-(best.y - b.y), best.x - b.x) : -2.3; };
function body(b, time, dt) {
  b.age += dt; b.hot = damp(b.hot, 0, .75, dt); b.wob = damp(b.wob, 0, 2.6, dt); b.pulse = damp(b.pulse, 0, 2.4, dt); const x = sx(b.x), y = sy(b.y), still = reduced(), t = clamp(b.age / .55), pop = still || t >= 1 ? 1 : 1 + 2.4 * (t - 1) ** 3 + 1.4 * (t - 1) ** 2, r = Math.max(1, vis(b) * pop);
  ctx.save(); ctx.translate(x, y); if (b.stretch > .02) { const h = host(b.x, b.y, b); if (h) { const a = Math.atan2(-(h.y - b.y), h.x - b.x); ctx.rotate(a); ctx.scale(1 + b.stretch * .9, 1 - b.stretch * .35); ctx.rotate(-a); } } if (b.wob > .02 && !still) { const q = Math.sin(time * 19) * b.wob * .2; ctx.scale(1 + q, 1 - q); }
  if (b.k.id === 'hole') hole(ctx, 0, 0, r, time, still); else if (isStar(b)) sun(ctx, 0, 0, r, b.k.id === 'red', time + b.seed, still); else { ctx.globalCompositeOperation = 'lighter'; const q = r * (2.1 + b.hot * 1.6 + b.pulse * .9); ctx.globalAlpha = clamp(.42 + b.pulse * .4 + b.hot * .4); ctx.drawImage(glow(b.hot > .25 ? '#ff7a2c' : b.tint), -q, -q, q * 2, q * 2); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; planet(ctx, 0, 0, r, b.skin, b.seed + (still ? 0 : time * (b.k.id === 'gas' ? .11 : .075)), lamp(b), b.hot); }
  ctx.restore(); const L = isStar(b) ? r * 1.35 : r * .85; ctx.font = PEN(phone ? 18 : 21); ctx.textAlign = 'left'; ctx.lineJoin = 'round'; ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(8,18,40,.75)'; ctx.fillStyle = CREAM; ctx.strokeText(b.name, x + L + 3, y + L * .7 + 7); ctx.fillText(b.name, x + L + 3, y + L * .7 + 7);
  if (sel === b) { ctx.strokeStyle = GOLD; ctx.lineWidth = 2; ctx.setLineDash([6, 5]); ctx.lineDashOffset = -time * 14; ctx.beginPath(); ctx.arc(x, y, r * (isStar(b) ? 2 : 1.35) + 6, 0, 7); ctx.stroke(); ctx.setLineDash([]); }
}
const HEAT = ['#fff3c8', '#ffc257', '#ff7b34'];
function dust() {
  const by = {}; for (const p of D) { const h = p.src === 'ast' ? 9 : (years - p.born) * 2.6 + (p.z - 1) * .2, c = h < .45 ? HEAT[0] : h < 1 ? HEAT[1] : h < 1.7 ? HEAT[2] : p.tint; (by[c] ||= []).push(p); }
  const q = phone ? 2.1 : 2.6; ctx.save(); ctx.globalCompositeOperation = 'lighter'; for (const [c, L] of Object.entries(by)) { ctx.fillStyle = c; ctx.globalCompositeOperation = L[0].src === 'ast' ? 'source-over' : 'lighter'; const h = HEAT.includes(c) ? 0 : 2; for (const p of L) { const s = q * p.z, X = sx(p.x), Y = sy(p.y), old = p.src === 'ring' || p.src === 'ast' ? 1 : clamp((p.src === 'burst' ? 1.2 : 2.6) - (years - p.born)); if (old <= 0) continue; ctx.globalAlpha = Math.min(1, old * 1.4); ctx.beginPath(); if (p.z > 3) { ctx.globalCompositeOperation = h > 1 ? 'source-over' : 'lighter'; const a = p.a + (years - p.born) * 9; for (let i = 0; i < 5; i++) ctx.lineTo(X + Math.cos(a + i * 1.257) * s * (i % 2 ? .5 : .85), Y + Math.sin(a + i * 1.257) * s * (i % 3 ? .75 : .5)); ctx.fill(); ctx.globalCompositeOperation = 'lighter'; continue; } else ctx.arc(X, Y, s * .5, 0, 7); ctx.fill(); } } ctx.restore();
}
function effects(dt, time) {
  for (const f of fx) {
    f.t += dt; const u = f.t / f.life, x = sx(f.x), y = sy(f.y); if (u >= 1) continue; const e = 1 - (1 - u) ** 3; ctx.save();
    if (f.k === 'ring') { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = (1 - u) * .9; ctx.strokeStyle = f.c; ctx.lineWidth = 1 + 5 * (1 - u); ctx.beginPath(); ctx.arc(x, y, f.r * e, 0, 7); ctx.stroke(); }
    else if (f.k === 'burst') { // 새겨 넣은 듯한 빛살이 벌어진다
      const R = f.r * (phone ? 110 : 165) * (reduced() ? .6 : 1); ctx.translate(x, y); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = (1 - u) ** 1.6; const q = R * (.5 + e * 1.25); ctx.drawImage(glow(f.c), -q, -q, q * 2, q * 2); ctx.globalAlpha = (1 - u) ** 3; ctx.drawImage(glow('#ffffff'), -q * .5, -q * .5, q, q); ctx.rotate(f.a); ctx.globalAlpha = 1 - u; ctx.fillStyle = '#ffe2a0'; for (let i = 0; i < 28; i++) { const L = i % 2 ? .62 : 1, a = R * (.18 + e * .85), z = a + R * L * .55 * (1 - u) * (.3 + e); ctx.rotate(TAU / 28); ctx.beginPath(); ctx.moveTo(a, -2.6 * (1 - u) * f.r - .4); ctx.lineTo(z, 0); ctx.lineTo(a, 2.6 * (1 - u) * f.r + .4); ctx.fill(); }
    } else { const n = phone ? 25 : 32; ctx.globalAlpha = Math.min(1, (1 - u) * 3, u * 12); ctx.font = PEN(n); ctx.textAlign = 'center'; ctx.lineJoin = 'round'; ctx.lineWidth = 6; ctx.strokeStyle = 'rgba(6,14,34,.85)'; ctx.fillStyle = f.c; const hw = ctx.measureText(f.word).width / 2 + 22, X = clamp(x, hw, view.w - hw), Y = Math.max(phone ? 150 : 170, y - (phone ? 46 : 66) - 22 * e); ctx.strokeText(f.word, X, Y); ctx.fillText(f.word, X, Y); }
    ctx.restore();
  }
  fx = fx.filter((f) => f.t < f.life); for (const r of rip) r.t += dt; rip = rip.filter((r) => r.t < 2.4);
}
let aim = null, path = null;
function line(pts, alpha, time) { ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.beginPath(); pts.forEach(([a, b], i) => ctx[i ? 'lineTo' : 'moveTo'](sx(a), sy(b))); ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = GOLD; ctx.globalAlpha = .2 * alpha; ctx.lineWidth = 9; ctx.stroke(); ctx.globalAlpha = alpha; ctx.strokeStyle = '#ffe3a1'; ctx.lineWidth = 2.6; ctx.setLineDash([10, 8]); ctx.lineDashOffset = -time * 46; ctx.stroke(); ctx.restore(); }
function render(time, dt) {
  cam.x = damp(cam.x, want.x, 6, dt); cam.y = damp(cam.y, want.y, 6, dt); cam.s = damp(cam.s, want.s, 6, dt); ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0); ctx.globalAlpha = 1; ctx.drawImage(paper, 0, 0, view.w, view.h);
  if (shakeT > 0) { shakeT = Math.max(0, shakeT - dt * 2); ctx.translate(Math.sin(time * 60) * 6 * shakeT, Math.cos(time * 47) * 6 * shakeT); }
  sea(); const m = phone ? 15 : 36; ctx.save(); ctx.beginPath(); ctx.rect(m, m, view.w - 2 * m, view.h - 2 * m); ctx.clip(); if (ghost) { ghost.t += dt; if (ghost.t > 1.6) ghost = null; else line(ghost.pts, .85 * (1 - ghost.t / 1.6), time); }
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; for (const b of B) trail(b); ctx.restore(); dust();
  for (const b of [...B].sort((p, q) => isStar(q) - isStar(p))) body(b, time, dt);
  if (aim) { const x = sx(aim.x), y = sy(aim.y), r = size(kind) * Math.min(1, .5 + (aim.t = (aim.t || 0) + dt) * 5); if (path) { line(path.pts, 1, time); const [ex, ey] = path.pts.at(-1), X = sx(ex), Y = sy(ey); if (path.hit) { ctx.strokeStyle = '#ff8a5c'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(X - 8, Y - 8); ctx.lineTo(X + 8, Y + 8); ctx.moveTo(X + 8, Y - 8); ctx.lineTo(X - 8, Y + 8); ctx.stroke(); ctx.font = PEN(24); ctx.textAlign = 'center'; ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(8,18,40,.8)'; ctx.fillStyle = '#ffb08c'; const X2 = clamp(X, 60, view.w - 60); ctx.strokeText(path.hit, X2, Y - 15); ctx.fillText(path.hit, X2, Y - 15); } }
    if (aim.pull) { const a = Math.atan2(aim.py - y, aim.px - x), n = a + Math.PI / 2; ctx.strokeStyle = CREAM; ctx.lineWidth = 2.4; ctx.beginPath(); for (const s of [-1, 1]) { ctx.moveTo(x + Math.cos(n) * r * .9 * s, y + Math.sin(n) * r * .9 * s); ctx.lineTo(aim.px, aim.py); } ctx.stroke(); ctx.fillStyle = GOLD; ctx.beginPath(); ctx.arc(aim.px, aim.py, 9, 0, 7); ctx.fill(); }
    const v = nextLook(kind); if (kind.id === 'hole') hole(ctx, x, y, r, time, reduced()); else if (kind.m >= .05) sun(ctx, x, y, r, kind.id === 'red', time, reduced()); else planet(ctx, x, y, r, v, time * .1, lamp(aim)); }
  effects(dt, time); ctx.restore();
}

/* ================= 발사 ================= */
// 누르기만 했을 때 돌 상대. 가까이 뭉친 별들은 한 덩어리로 보고 그 무게중심을 돈다
function around(x, y) { const h = host(x, y); if (!h) return null; const R = Math.hypot(h.x - x, h.y - y), c = { x: 0, y: 0, u: 0, v: 0, m: 0 }; for (const b of B) if (b === h || (isStar(b) && isStar(h) && Math.hypot(b.x - h.x, b.y - h.y) < R * .6)) { c.m += b.m; for (const k of ['x', 'y', 'u', 'v']) c[k] += b[k] * b.m; } for (const k of ['x', 'y', 'u', 'v']) c[k] /= c.m; return c; }
function launchVel(a) { const PWR = 11 / 150; if (a.pull) return [(a.sx - a.px) * PWR + a.hu, -(a.sy - a.py) * PWR + a.hv]; const h = around(a.x, a.y); if (!h) return [0, 0]; const dx = a.x - h.x, dy = a.y - h.y, r = Math.hypot(dx, dy) || .01, v = Math.sqrt(G * (h.m + kind.m) / r); return [h.u - dy / r * v, h.v + dx / r * v]; }
// 새 천체가 들어오면 전체의 무게중심이 멈춰 보이는 기준틀로 옮긴다. 상대 운동은 그대로다
function still(L, extra = []) { let M = 0, u = 0, v = 0; for (const b of L) { M += b.m; u += b.m * b.u; v += b.m * b.v; } if (!M) return; u /= M; v /= M; for (const b of [...L, ...extra]) { b.u -= u; b.v -= v; } }
function predict() {
  const [u, v] = launchVel(aim), L = B.map((b) => ({ x: b.x, y: b.y, u: b.u, v: b.v, m: b.m, r: b.r, star: isStar(b) })), me = { x: aim.x, y: aim.y, u, v, m: kind.m, r: kind.r, star: kind.m >= .05 }; L.push(me); still(L); const pts = [[me.x, me.y]]; let hit = null, t = 0;
  kdk(L, 1.6, .06, 1500, (h) => { t += h; if (t > pts.length * .011) pts.push([me.x, me.y]); for (const b of L) { if (b === me) continue; const d = Math.hypot(b.x - me.x, b.y - me.y); if (b.star && !me.star && d < b.r * 1.098) { hit = '부서짐'; } else if (d < (b.r + me.r) * TOUCH(b.star || me.star)) hit = '부딪침'; if (hit) { pts.push([me.x, me.y]); return true; } } return false; }); path = { pts, hit };
}
let ptr = new Map(), pinch = null, pulled = 0;
const bodyAt = (p) => { let best = null, q = 30; for (const b of B) { const d = Math.hypot(sx(b.x) - p.x, sy(b.y) - p.y) - vis(b) * .7; if (d < q) { q = d; best = b; } } return q < 7 ? best : null; };
cv.addEventListener('pointerdown', (e) => {
  audio.ensure(); hum(); $('#maps').hidden = true; $('#b-map').setAttribute('aria-expanded', 'false'); cv.setPointerCapture(e.pointerId); const p = pointIn(cv, e); ptr.set(e.pointerId, p);
  if (ptr.size === 2) { const [a, b] = [...ptr.values()]; pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), s: want.s, mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2, cx: want.x, cy: want.y }; aim = path = null; return; }
  const hit = bodyAt(p); if (hit) { pickBody(sel === hit ? null : hit); hit.pulse = 1.4; hit.wob = .5; wave(hit.x, hit.y, 9, hit.tint); bell(hit.k.note, .07, 0, panOf(hit.x)); return; } pickBody(null); if (B.length >= 24) { window.WonderLab?.toast('천체는 24개까지 놓을 수 있어요.'); return; }
  const h = host(wx(p.x), wy(p.y)); aim = { x: wx(p.x), y: wy(p.y), sx: p.x, sy: p.y, px: p.x, py: p.y, pull: false, hu: 0, hv: 0, h }; predict(); wave(aim.x, aim.y, 16); plop(); pulled = 0;
});
cv.addEventListener('pointermove', (e) => {
  if (!ptr.has(e.pointerId)) { cv.style.cursor = bodyAt(pointIn(cv, e)) ? 'pointer' : ''; return; } const p = pointIn(cv, e); ptr.set(e.pointerId, p);
  if (pinch && ptr.size === 2) { const [a, b] = [...ptr.values()]; want.s = clamp(pinch.s * Math.hypot(a.x - b.x, a.y - b.y) / pinch.d, 24, 700); want.x = pinch.cx - ((a.x + b.x) / 2 - pinch.mx) / want.s; want.y = pinch.cy + ((a.y + b.y) / 2 - pinch.my) / want.s; return; }
  if (aim) { aim.px = p.x; aim.py = p.y; if (Math.hypot(p.x - aim.sx, p.y - aim.sy) > 12) aim.pull = true; const n = Math.hypot(p.x - aim.sx, p.y - aim.sy) / 15 | 0; if (n !== pulled) { pulled = n; audio.tone({ freq: 150 + n * 26, slideTo: 175 + n * 27, type: 'triangle', dur: .07, gain: .05, cutoff: 1800, pan: panOf(aim.x) }); } }
});
const up = (e) => { ptr.delete(e.pointerId); if (ptr.size < 2) pinch = null; if (!aim) return; if (e.type === 'pointerup') { const [u, v] = launchVel(aim), b = add(aim.x, aim.y, u, v, kind.m); still(B, D); accel(B); const s = Math.hypot(u, v), pan = panOf(b.x), o = orbit(b); b.pulse = 1; if (path) ghost = { pts: path.pts, t: 0 }; if (aim.pull) { audio.noise({ dur: .4, gain: .13, freq: 500 + s * 60, slideTo: 1500 + s * 160, q: 1.4, pan, send: .4 }); audio.tone({ freq: 130 + s * 9, slideTo: 260 + s * 20, dur: .26, gain: .13, type: 'triangle', send: .4, pan }); wave(b.x, b.y, 12, b.tint); } bell(isStar(b) || !o || o.E >= 0 ? b.k.note : noteOf(o.T), .085, .03, pan); if (isStar(b)) { audio.tone({ freq: b.k.note / 4, dur: 1.4, gain: .15, attack: .05, send: .5, pan }); wave(b.x, b.y, 24, b.tint); } buzz(8); met.add('put'); if (isStar(b)) quest('star'); paintTask(); } aim = path = null; };
cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
cv.addEventListener('wheel', (e) => { e.preventDefault(); const p = pointIn(cv, e), x = wx(p.x), y = wy(p.y), s = clamp(want.s * Math.exp(-e.deltaY * .0012), 24, 700); want.x = x - (p.x - view.w / 2) / s; want.y = y + (p.y - view.h / 2 - cyOff()) / s; want.s = s; }, { passive: false });
cv.addEventListener('keydown', (e) => { const i = '12345'.indexOf(e.key); if (i >= 0) { kind = KINDS[i]; paintKinds(); } else if (e.key === 'Enter') { const a = Math.random() * 6.283, h = stars()[0], r = .5 + Math.random() * 1.1; if (h) circ(h, r, a, kind.m); else add(0, 0, 0, 0, kind.m); accel(B); } else if (e.key === ' ') { e.preventDefault(); $('#b-pause').click(); } else if (e.key === '+' || e.key === '=') want.s *= 1.2; else if (e.key === '-') want.s /= 1.2; });

/* ================= 표 ================= */
function pickBody(b) { sel = b; const t = $('#tag'); t.hidden = !b; if (!b) return; t.innerHTML = '<b></b><span></span><div><button type="button" id="t-del">지우기</button><button type="button" id="t-x">닫기</button></div>'; $('#t-del').onclick = () => { B.splice(B.indexOf(b), 1); accel(B); pickBody(null); }; $('#t-x').onclick = () => pickBody(null); paintTag(); }
const mass = (m) => m >= .05 ? `태양의 ${m >= 10 ? m.toFixed(0) : +m.toFixed(2)}배` : m >= 1e-4 ? `목성의 ${+(m / 9.55e-4).toFixed(1)}배` : `지구의 ${+(m / 3.003e-6).toFixed(2)}배`;
function paintTag() { if (!sel) return; const t = $('#tag'), o = orbit(sel); $('b', t).textContent = sel.name; let s = `질량 ${mass(sel.m)}`; if (o) s += o.E < 0 ? `<br>${o.h.name} 둘레 ${o.T.toFixed(2)}년<br>거리 ${o.r.toFixed(2)} AU, 이심률 ${o.e.toFixed(2)}<br>빠르기 ${(o.speed * 4.7405).toFixed(1)} km/s` : `<br>${o.h.name}에서 벗어나는 중<br>빠르기 ${(o.speed * 4.7405).toFixed(1)} km/s`; $('span', t).innerHTML = s; const w = 218, h = t.offsetHeight, x = sx(sel.x), y = sy(sel.y); t.style.left = `${clamp(x + 34 + w > view.w - 20 ? x - w - 34 : x + 34, 14, view.w - w - 14)}px`; t.style.top = `${clamp(y - 20, phone ? 130 : 100, view.h - h - (phone ? 170 : 130))}px`; }
$('#kinds').innerHTML = KINDS.map((k, i) => `<button type="button" data-k="${i}"><canvas width="112" height="112"></canvas>${k.name}</button>`).join(''); const jewels = () => $$('#kinds canvas').forEach((c, i) => { const g = c.getContext('2d'), k = KINDS[i], still = 1; g.clearRect(0, 0, 112, 112); if (k.id === 'hole') hole(g, 56, 56, 23, 0, still, true); else if (k.m >= .05) sun(g, 56, 56, 24, k.id === 'red', 0, still, true); else planet(g, 56, 56, k.id === 'gas' ? 36 : 31, nextLook(k), .2, -2.4); }); jewels();
const paintKinds = () => { jewels(); $$('#kinds button').forEach((b, i) => b.setAttribute('aria-pressed', String(KINDS[i] === kind))); };
$('#kinds').onclick = (e) => { const b = e.target.closest('[data-k]'); if (b) { kind = KINDS[+b.dataset.k]; paintKinds(); audio.ensure(); hum(); bell(kind.note, .08); if (kind.m >= .05) audio.tone({ freq: kind.note / 2, dur: .7, gain: .08, attack: .03, send: .4 }); } };
$('#b-task').onclick = () => { paintTasks(); $('#tasks').showModal(); }; $('#tasks-x').onclick = () => $('#tasks').close(); $('#task-list').onclick = (e) => { const b = e.target.closest('[data-i]'); if (b) { audio.ensure(); startTask(TASKS[+b.dataset.i]); } };
$('#b-map').onclick = () => { const m = $('#maps'); m.hidden = !m.hidden; $('#b-map').setAttribute('aria-expanded', String(!m.hidden)); }; $('#maps').onclick = (e) => { const b = e.target.closest('[data-map]'); if (b) { audio.ensure(); openMap(b.dataset.map); $('#b-map').click(); } };
$('#b-pause').onclick = (e) => { paused = !paused; $('#b-pause').textContent = paused ? '흐르게' : '멈추기'; }; $('#b-fast').onclick = (e) => { fast = !fast; e.currentTarget.setAttribute('aria-pressed', String(fast)); };
audio.bindMute($('#b-mute')); const short = () => { $('#b-mute').textContent = audio.muted ? '음소거' : '소리'; }; short(); $('#b-mute').addEventListener('click', short);
const bell = (f, g = .06, at = 0, pan = 0) => { const t = audio.now + at; audio.tone({ freq: f, dur: 1.5, gain: g, send: .6, pan, at: t }); audio.tone({ freq: f * 2.76, dur: .4, gain: g * .25, send: .5, pan, at: t }); };
const SCALE = [0, 2, 4, 7, 9], noteOf = (T) => { const n = clamp(Math.round(7 - 4 * Math.log2(T)), -4, 16); return 262 * 2 ** (Math.floor(n / 5) + SCALE[((n % 5) + 5) % 5] / 12); };
const plop = () => { const k = .92 + Math.random() * .16; audio.tone({ freq: 300 * k, slideTo: 760 * k, dur: .09, gain: .16 }); audio.tone({ freq: 620 * k, slideTo: 1240 * k, at: audio.now + .07, dur: .07, gain: .07, send: .5 }); };
let hummed = false; function hum() { // 아주 작은 밤바다 소리. 물결이 밀려왔다 밀려간다
  const c = audio.ctx; if (hummed || !c) return; hummed = true; const n = c.createBuffer(1, c.sampleRate * 4, c.sampleRate), d = n.getChannelData(0); let z = 0; for (let i = 0; i < d.length; i++) { z = z * .97 + (Math.random() * 2 - 1) * .03; d[i] = z * 7; } for (let i = 0; i < 9000; i++) d[i] = d[i] * i / 9000 + d[d.length - 9000 + i] * (1 - i / 9000);
  const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), o = c.createOscillator(), og = c.createGain(); s.buffer = n; s.loop = true; s.loopEnd = 4 - 9000 / c.sampleRate; f.type = 'lowpass'; f.frequency.value = 520; g.gain.value = .022; o.frequency.value = .11; og.gain.value = .014; o.connect(og).connect(g.gain); s.connect(f).connect(g).connect(audio.master); for (const q of [65.4, 98.1]) { const t = c.createOscillator(), tg = c.createGain(); t.frequency.value = q; tg.gain.value = .011; t.connect(tg).connect(audio.master); t.start(); } s.start(); o.start();
}
function chime(b) { // 한 바퀴를 돌 때마다 종이 울린다. 주기가 짧을수록 높은 음
  if (quiet) return; const h = host(b.x, b.y, b); if (!h) return; const a = Math.atan2(b.y - h.y, b.x - h.x); if (b.hostId === h.id && b.lastA !== null && Math.abs(a - b.lastA) < 1 && b.lastA < 0 !== a < 0 && b.x > h.x) { const o = orbit(b, h); if (o && o.E < 0) { bell(noteOf(o.T), .045, 0, panOf(b.x)); b.pulse = 1; } } b.lastA = a; b.hostId = h.id;
}

/* ================= 반복 ================= */
let tagT = 0;
function advance(T) { kdk(B, T, .016, 900, (h) => { if (D.length) dustStep(h); return false; }); years += T; contact(); for (const b of B) { const n = b.trail.length; if (!n || Math.hypot(b.x - b.trail[n - 2], b.y - b.trail[n - 1]) * cam.s > 3) { b.trail.push(b.x, b.y); b.when.push(years); } while (b.when.length > 2 && (b.when.length > 550 || years - b.when[0] > (b.tl ?? 3))) { b.when.shift(); b.trail.splice(0, 2); } b.stretch *= .9; chime(b); } if (D.length > 1100) D.splice(0, D.length - 1100); if (D.length) D = D.filter((p) => !p.dead && p.x * p.x + p.y * p.y < 400 && (p.src === 'burst' ? years - p.born < 1.2 : p.src !== 'shard' || years - p.born < 2.6)); const far = 30; for (let i = B.length - 1; i >= 0; i--) if (Math.hypot(B[i].x, B[i].y) > far) { if (sel === B[i]) pickBody(null); B.splice(i, 1); } tickTask(T); }
loop({ hz: 60, maxFrame: .05, step(dt) { if (paused || $('#tasks').open) return; if (holdT > 0) { holdT -= dt; return; } if (slowT > 0) slowT -= dt; const slow = aim ? .22 : slowT > 0 ? .24 : 1; advance(dt * YPS * (fast ? 3 : 1) * slow); }, render(_, dt, time) { if (aim) predict(); render(time, dt); warm(); if ((tagT += dt) > .1) { tagT = 0; for (const b of B) if (!b.fix) { const o = isStar(b) && stars().length > 2 ? null : orbit(b); b.tl = o && o.E < 0 ? clamp(o.T * .82, .08, 3) : 1.1; } paintTag(); $('#year').textContent = `${years.toFixed(1)}년째`; if (!task) paintTask(); } } });
paintKinds(); openMap('solar');
window.__lab = { get scale() { return cam.s; }, get origin() { return [sx(0), sy(0)]; }, add, advance, startTask, TASKS, openMap, energy, orbit, get B() { return B; }, get state() { return { n: B.length, dust: D.length, years, taskT, taskDone, won: [...won], stats: { ...stats }, screen: B.map((b) => [sx(b.x), sy(b.y)]) }; } };
