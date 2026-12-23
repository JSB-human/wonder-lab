import { loop, fitCanvas, audio, reduced, haptic, $, $$, clamp } from '../lib/kit.js';
import { N, paintCity, carSprites, glowSprite, coneSprite, person, shade } from './city.js';
const ye = (w) => { const s = String(w), c = s.charCodeAt(s.length - 1), k = c - 44032; return s + ((k >= 0 && k < 11172 ? k % 28 : '013678lmnr'.includes(s.at(-1).toLowerCase())) ? '이에요' : '예요'); }; // 받침에 맞춰 이에요/예요

/* 노선마다 동네 하나. homes/water/park는 막힌 칸 [x,y,너비,높이], depot은 차고지. */
const LINES = [
  { name: '감나무 골목', c: '#2f8f6b', need: 7, seed: 11, amb: '112,104,164', homes: [[3, 3, 3, 2], [11, 3, 3, 2], [3, 12, 3, 2], [11, 12, 3, 2]], lamps: [[2.5, 6.5], [14.5, 6.5], [8.5, 2.5], [8.5, 14.5], [6.5, 10.5], [10.5, 10.5]], depot: [8, 3], start: [6, 8] },
  { name: '시장통', c: '#d06a2c', need: 9, seed: 23, amb: '98,94,158', homes: [[2, 2, 4, 2], [8, 2, 2, 2], [12, 2, 3, 2], [2, 6, 2, 3], [13, 6, 2, 3], [6, 6, 1, 1], [10, 6, 1, 1], [2, 12, 3, 2], [7, 13, 3, 2], [12, 12, 3, 2]], lamps: [[7, 4.8], [11, 4.8], [4.8, 9.5], [12.3, 9.5], [6.5, 12.3], [10.8, 12.3], [1, 5], [16, 5]], depot: [8, 11], start: [6, 9] },
  { name: '개천 다리', c: '#3a74b8', need: 11, seed: 37, amb: '84,92,156', water: [[0, 7, 3, 3], [5, 7, 7, 3], [14, 7, 3, 3]], homes: [[2, 2, 2, 2], [6, 3, 2, 2], [11, 2, 3, 2], [3, 12, 3, 2], [9, 13, 2, 2], [13, 12, 2, 3]], lamps: [[3.1, 6.7], [4.9, 10.3], [12.1, 6.7], [13.9, 10.3], [8.5, 5.8], [8, 11.6], [1, 14], [15.8, 3.5]], depot: [8, 1], start: [6, 11] },
  { name: '언덕 공원', c: '#8a5fae', need: 13, seed: 52, amb: '76,82,146', park: [[6, 6, 5, 5]], homes: [[2, 1, 2, 2], [7, 2, 3, 1], [13, 1, 2, 2], [1, 7, 2, 3], [14, 7, 2, 3], [2, 14, 2, 2], [7, 14, 3, 1], [13, 14, 2, 2], [4, 4, 1, 1], [12, 4, 1, 1], [4, 12, 1, 1], [12, 12, 1, 1]], lamps: [[5.5, 5.5], [11.5, 5.5], [5.5, 11.5], [11.5, 11.5], [1, 4.5], [16, 4.5], [1, 12.5], [16, 12.5]], depot: [8, 12], start: [5, 13] },
  { name: '재개발 구역', c: '#b84a4a', need: 15, seed: 71, amb: '82,84,146', homes: [[3, 1, 1, 4], [6, 3, 4, 1], [13, 1, 1, 4], [1, 7, 4, 1], [7, 6, 3, 2], [12, 7, 4, 1], [3, 10, 1, 4], [6, 11, 2, 1], [9, 11, 2, 1], [13, 10, 1, 4], [6, 14, 4, 1]], lamps: [[5, 5.5], [11.8, 5.5], [5, 9.5], [11.8, 9.5], [8.5, 9.4], [1.2, 3], [15.8, 3], [1.2, 13], [15.8, 13]], depot: [8, 9], start: [6, 13] },
  { name: '순환선', c: '#3d9a4c', need: 0, seed: 90, amb: '116,114,170', park: [[7, 7, 3, 3]], homes: [], lamps: [[3.5, 3.5], [13.5, 3.5], [3.5, 13.5], [13.5, 13.5], [8.5, 5.8], [8.5, 11.2]], depot: null, start: [5, 4] }
];
const STOPS = ['국수 가게', '빨래터', '오락실', '약수터', '세탁소', '떡집', '목욕탕', '만화방', '문방구', '분식집', '솜틀집', '사진관', '전파사', '이발소', '기름집', '방앗간', '구멍가게', '우체통'];
const COATS = ['#e0644e', '#e9b04a', '#5aa58a', '#5f8ed0', '#c77fb8', '#ece3cf', '#8f7bd1', '#7fb4c4'];
const SPEEDS = [['느긋', .172], ['보통', .134], ['급행', .1]];
const cv = $('#cv'), ctx = cv.getContext('2d'), store = (k, d) => { const v = localStorage.getItem(k); return v === null ? d : Number(v); };
const opt = { speed: store('wl_snake_speed', 1), wrap: store('wl_snake_wrap', 1), open: store('wl_snake_line', 1) };
let best = Math.max(store('wl_snake_best', 0), window.WonderLab?.load()?.['snake-neon']?.best?.score || 0);
const G = { mode: 'ready', line: 0, score: 0, t: 0, p: 0, got: 0, need: 7, combo: 0, sinceEat: 99, moves: 0, longest: 0 };
let seq = [], cars = [], dir = [1, 0], queue = [], food = null, gold = null, solid = new Set(), city = null, sprites = null, B = { x: 0, y: 0, s: 700 }, cell = 40, pops = [], bits = [], view, lightCv = document.createElement('canvas');
const warm = glowSprite('255,190,110'), cool = glowSprite('255,236,196'), red = glowSprite('255,90,60'), cone = coneSprite();
const key = (x, y) => y * N + x, m = (v) => ((v % N) + N) % N;

/* ---------- 소리 ---------- */
const NOTE = (i) => 261.6 * 2 ** ([0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24][Math.min(10, i)] / 12);
const sfx = {
  clack(i) { audio.noise({ dur: .03, gain: .055, freq: i % 2 ? 900 : 680, q: 2 }); audio.tone({ freq: i % 2 ? 84 : 74, dur: .05, gain: .07 }); },
  turn() { audio.noise({ dur: .07, gain: .035, freq: 3600, q: 6 }); },
  board(n) { const f = NOTE(n); audio.tone({ freq: f * 2, dur: .3, gain: .12, send: .25, type: 'triangle' }); audio.tone({ freq: f * 1.5, at: audio.now + .11, dur: .42, gain: .12, send: .3, type: 'triangle' }); audio.noise({ dur: .16, gain: .06, freq: 1300, slideTo: 500 }); },
  gold() { [0, 2, 4, 5, 7].forEach((n, i) => audio.tone({ freq: NOTE(n) * 2, at: audio.now + i * .06, dur: .4, gain: .1, send: .4, type: 'triangle' })); },
  bell() { for (const d of [0, .16]) { audio.tone({ freq: 1318, at: audio.now + d, dur: .5, gain: .1, send: .3 }); audio.tone({ freq: 2637, at: audio.now + d, dur: .25, gain: .05, send: .3 }); } },
  open() { [523, 659, 784, 1046].forEach((f, i) => audio.tone({ freq: f, at: audio.now + i * .11, dur: .6, gain: .1, send: .4, type: 'triangle' })); },
  off(i) { audio.tone({ freq: NOTE(i % 11) * 2, dur: .22, gain: .1, send: .2 }); },
  crash() { audio.noise({ dur: .45, gain: .5, band: 'lowpass', freq: 1500, slideTo: 120 }); audio.noise({ dur: .5, gain: .1, freq: 3800, slideTo: 1600, q: 8 }); audio.tone({ freq: 110, slideTo: 40, dur: .35, gain: .35 }); },
  click(i) { audio.noise({ dur: .03, gain: .12, freq: 1800 }); audio.tone({ freq: 300 - i * 6, dur: .06, gain: .06 }); }
};

/* ---------- 배치 ---------- */
view = fitCanvas(cv, { onResize: layout });
function layout(vw, vh, dpr) {
  const mob = vw <= 900 || vw / vh <= 1.1; let s, x, y;
  if (vw >= 600 && vw <= 1000 && vh <= 500) { s = Math.min(vh - 16, vw - 370); x = Math.max(188, (vw - s) / 2); y = (vh - s) / 2; document.documentElement.style.setProperty('--pc', Math.min(62, Math.floor((vw - x - s - 24) / 3)) + 'px'); }
  else if (mob) { const top = 86, free = vh - top - 70; s = Math.min(vw - 14, free - 168); y = top; x = (vw - s) / 2; const rest = vh - 72 - (y + s), pc = Math.floor(Math.min(64, (rest - 14) / 3)); document.documentElement.style.setProperty('--pc', Math.max(44, pc) + 'px'); document.documentElement.style.setProperty('--pt', Math.max(8, (rest - pc * 3) / 2) + 'px'); }
  else { s = Math.min(vh - 44, vw - 540); x = Math.max(250, (vw - s) / 2 - 10); y = (vh - s) / 2; }
  s = Math.max(7, Math.floor(s / N)) * N; B = { x: Math.round(x), y: Math.round(y), s }; cell = s / N;
  for (const [k, v] of [['bx', B.x], ['by', B.y], ['bs', s]]) document.documentElement.style.setProperty(`--${k}`, v + 'px');
  repaint();
}
function repaint() { if (!view && !cv.width) return; const v = { w: cv.clientWidth, h: cv.clientHeight }, d = Math.min(devicePixelRatio || 1, 2), L = LINES[G.line]; city = paintCity(L, v, B, d, opt.wrap); sprites = carSprites(cell, d, L.c); lightCv.width = city.light.width; lightCv.height = city.light.height; }

/* ---------- 규칙 ---------- */
function startLine(i, keep = false) {
  G.line = i; const L = LINES[i]; solid = new Set();
  for (const [x, y, w, h] of [...(L.homes || []), ...(L.water || []), ...(L.park || [])]) for (let a = 0; a < w; a++) for (let b = 0; b < h; b++) solid.add(key(x + a, y + b));
  if (!keep) { G.score = 0; G.longest = 4; G.newBest = false; }
  const [sx, sy] = L.start; dir = [1, 0]; queue = []; seq = Array.from({ length: 8 }, (_, k) => [sx - k, sy]); cars = [null, null, null, null];
  Object.assign(G, { mode: 'ready', p: 0, got: 0, need: L.need || Infinity, combo: 0, sinceEat: 99, moves: 0, gate: false, dead: 0, loopN: 0 }); gold = null; pops = []; bits = [];
  document.documentElement.style.setProperty('--line', L.c); hideCard(); place(); repaint(); hud(); $('#live').textContent = `${L.name}. 방향을 정하면 출발해요.`;
}
const blocked = (x, y) => (!opt.wrap && (x < 0 || y < 0 || x >= N || y >= N)) || solid.has(key(m(x), m(y))) || (LINES[G.line].depot && !G.gate && LINES[G.line].depot[0] === m(x) && LINES[G.line].depot[1] === m(y));
function freeCell(minDist) {
  const busy = new Set(seq.slice(0, cars.length + 1).map(([x, y]) => key(m(x), m(y)))), list = [], h = seq[0];
  for (const f of [food, gold]) if (f) busy.add(key(f.x, f.y));
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { if (blocked(x, y) || busy.has(key(x, y))) continue; const d = LINES[G.line].depot; if (d && d[0] === x && d[1] === y) continue; const open = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([a, b]) => !blocked(x + a, y + b)).length; if (open >= 3 && Math.abs(x - m(h[0])) + Math.abs(y - m(h[1])) >= minDist) list.push([x, y]); }
  return list.length ? list[Math.floor(Math.random() * list.length)] : minDist ? freeCell(0) : null;
}
function place() {
  food = null; const c = freeCell(3); if (c) food = { x: c[0], y: c[1], coat: COATS[Math.floor(Math.random() * COATS.length)], stop: STOPS[Math.floor(Math.random() * STOPS.length)], t: 0 };
  if (!gold && G.mode === 'run' && Math.random() < .22) { const g = freeCell(5); if (g) { gold = { x: g[0], y: g[1], t: 0, left: 1, life: 34 }; sfx.gold(); } }
  if (food) $('#next').textContent = G.gate ? '차고지에 불이 켜졌어요. 들어가서 쉬어 갑시다.' : `다음 정류장은 ${ye(food.stop)}.`;
}
const tickTime = () => SPEEDS[opt.speed][1] * (1 - G.line * .025) * (1 - Math.min(cars.length, 40) * .005);
function add(n, x, y, s, big) { G.score += n; pops.push({ x, y, t: 0, s, big }); if (G.score > best) { best = G.score; G.newBest = true; localStorage.setItem('wl_snake_best', best); window.WonderLab?.record({ score: best }, (p, q) => q.score > (p.score || 0)); } }
function tick() {
  G.moves++; G.sinceEat++;
  if (G.mode === 'park') { const d = LINES[G.line].depot; seq.unshift([seq[0][0], seq[0][1]]); G.parked++; const i = G.parked - 2; if (i >= 0 && i < cars.length) { sfx.off(i); if (cars[i]) add(5, d[0] + .5, d[1] - .2, '+5'); hud(); haptic(5); } if (G.parked > cars.length + 5) finishLine(); return; }
  if (queue.length) { const d = queue.shift(); if (d[0] !== dir[0]) sfx.turn(); dir = d; }
  const nx = seq[0][0] + dir[0], ny = seq[0][1] + dir[1], x = m(nx), y = m(ny);
  const eat = food && food.x === x && food.y === y, eatG = gold && gold.x === x && gold.y === y;
  // 손님을 태우지 않으면 맨 뒤 칸은 이번에 비므로 부딪히지 않는다
  const tail = cars.length - (eat || eatG ? 0 : 1), self = seq.slice(0, tail).some(([a, b]) => m(a) === x && m(b) === y);
  if (blocked(nx, ny) || self) { seq.unshift([nx, ny]); G.mode = 'crash'; G.dead = 0; G.why = self ? '제 꼬리와 부딪혔어요.' : opt.wrap || solid.has(key(x, y)) ? '길이 막혀 있었어요.' : '동네 끝 울타리에 닿았어요.'; return; }
  seq.unshift([nx, ny]); sfx.clack(G.moves);
  const d = LINES[G.line].depot;
  if (G.gate && d[0] === x && d[1] === y) { G.mode = 'park'; G.parked = 0; food = gold = null; sfx.bell(); return; }
  if (eat) { G.got++; G.combo = G.sinceEat <= G.par ? G.combo + 1 : 0; const bonus = Math.min(G.combo, 5) * 2; cars.push(food.coat); sfx.board(G.combo); haptic(12); add(10 + bonus, x + .5, y, bonus ? `+${10 + bonus} 연속 승차` : '+10', !!bonus); puff(x + .5, y + .5, food.coat); G.sinceEat = 0; G.bump = 1;
    if (G.got >= G.need && !G.gate) { G.gate = true; sfx.open(); pops.push({ x: d[0] + .5, y: d[1] - .5, t: -.3, s: '차고지가 열렸어요', big: true }); }
    place(); if (food) { const h = seq[0]; const dx = Math.abs(food.x - m(h[0])), dy = Math.abs(food.y - m(h[1])); G.par = (opt.wrap ? Math.min(dx, N - dx) + Math.min(dy, N - dy) : dx + dy) + 5; } hud(); }
  if (eatG) { cars.push('gold'); add(30, x + .5, y, '+30 황금 손님', true); sfx.gold(); haptic([10, 30, 20]); puff(x + .5, y + .5, '#ffd75e', 26); gold = null; G.bump = 1; hud(); }
  if (gold && (gold.left = 1 - (++gold.t) / gold.life) <= 0) gold = null;
  G.longest = Math.max(G.longest, cars.length); if (seq.length > cars.length + 4) seq.length = cars.length + 4;
}
G.par = 20;
function finishLine() {
  const bonus = 20 * (G.line + 1); G.mode = 'done'; add(bonus, 8.5, 8, `운행 완료 +${bonus}`, true); hud(); sfx.open(); const n = G.line + 2; if (n > opt.open) { opt.open = n; localStorage.setItem('wl_snake_line', n); }
  const L = LINES[G.line + 1]; card(`${LINES[G.line].name} 운행 끝`, `${G.score.toLocaleString('ko-KR')}점`, L.need ? `다음은 ${L.name}. 손님 ${L.need}명을 태우면 돼요.` : '모든 노선을 달렸어요. 순환선은 끝이 없어요. 갈 수 있는 데까지 달려 보세요.', [[`${L.name} 출발`, () => startLine(G.line + 1, true), 1]]);
}
function gameOver() {
  G.mode = 'over'; if (G.score > 0) window.WonderLab?.record({ score: G.score }, (a, b) => b.score > (a.score || 0));
  card(G.why, `${G.score.toLocaleString('ko-KR')}점`, `${G.newBest ? '지금까지 중 가장 높은 점수예요. ' : ''}가장 길 때 ${G.longest}칸이었어요.`, [['이 노선 다시', () => startLine(G.line), 1], ['점수 공유', () => window.WonderLab?.share({ title: '막차 스네이크', text: `막차 스네이크 ${LINES[G.line].name}에서 ${G.score}점, ${G.longest}칸까지 달렸어요.` })]]);
}
function puff(x, y, c, n = 14) { for (let i = 0; i < (reduced() ? n / 2 : n); i++) { const a = Math.random() * 6.28, v = 1 + Math.random() * 3; bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: 0, life: .35 + Math.random() * .4, c }); } }
function turn(x, y) {
  if ($('#sheet').hidden === false || !(G.mode === 'ready' || G.mode === 'run')) return; const last = queue[queue.length - 1] || dir;
  if (G.mode === 'ready') { if (x === -dir[0] && y === -dir[1]) return; G.mode = 'run'; sfx.bell(); $('#live').textContent = '출발'; if (x !== dir[0] || y !== dir[1]) queue = [[x, y]]; return; }
  if ((x === last[0] && y === last[1]) || (x === -last[0] && y === -last[1]) || queue.length > 1) return; queue.push([x, y]);
}

/* ---------- 시간 ---------- */
function step(h) {
  if (!$('#sheet').hidden || G.hold) return; G.t += h; if (food) food.t += h; G.bump = Math.max(0, (G.bump || 0) - h * 3);
  for (const p of pops) p.t += h; pops = pops.filter((p) => p.t < 1.3); for (const b of bits) { b.t += h; b.x += b.vx * h; b.y += b.vy * h; b.vx *= .97; b.vy *= .97; } bits = bits.filter((b) => b.t < b.life);
  if (G.mode === 'run' || G.mode === 'park') { G.p += h / (G.mode === 'park' ? Math.min(.085, tickTime()) : tickTime()); if (G.p >= 1) { G.p -= 1; tick(); } }
  else if (G.mode === 'crash') { if (!G.dead) { G.p += h / tickTime(); if (G.p >= .62) { G.p = .62; G.dead = .001; G.shake = 1; sfx.crash(); haptic([40, 30, 60]); const q = at(headU()); puff(m(q.x) + dir[0] * .5, m(q.y) + dir[1] * .5, '#ffe2a0', 30); } } else { const a = Math.floor((G.dead - .5) / .07); G.dead += h; const b = Math.floor((G.dead - .5) / .07); if (b > a && b >= 0 && b < cars.length && b < 24) sfx.click(b); if (G.dead > 1 + Math.min(cars.length, 24) * .07) gameOver(); } }
  G.shake = Math.max(0, (G.shake || 0) - h * 3);
}
/* 칸 중심을 잇는 2차 B-스플라인. u=0.5가 머리 칸의 앞 경계, 1만큼 커질 때마다 한 칸 뒤. */
const headU = () => 1.5 - G.p;
function at(u) {
  const k = Math.max(1, Math.round(u)), t = u - (k - .5), a = seq[k - 1], b = seq[k], c = seq[Math.min(seq.length - 1, k + 1)] || b; if (!b) return { x: a[0] + .5, y: a[1] + .5, a: 0 };
  const p0 = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], p2 = [(b[0] + c[0]) / 2, (b[1] + c[1]) / 2], s = 1 - t;
  const x = s * s * p0[0] + 2 * s * t * b[0] + t * t * p2[0], y = s * s * p0[1] + 2 * s * t * b[1] + t * t * p2[1];
  const dx = -(2 * s * (b[0] - p0[0]) + 2 * t * (p2[0] - b[0])), dy = -(2 * s * (b[1] - p0[1]) + 2 * t * (p2[1] - b[1]));
  return { x: x + .5, y: y + .5, a: Math.atan2(dy, dx), still: Math.hypot(dx, dy) < .2 };
}

/* ---------- 그리기 ---------- */
const spots = [];
function each(x, y, fn, r = 1) { const X = m(x), Y = m(y); for (const ox of [0, X < r ? N : X > N - r ? -N : 0]) for (const oy of [0, Y < r ? N : Y > N - r ? -N : 0]) { fn(X + ox, Y + oy); if (oy === 0 && !(Y < r || Y > N - r)) break; } }
function render() {
  const d = Math.min(devicePixelRatio || 1, 2), vw = cv.clientWidth, vh = cv.clientHeight, L = LINES[G.line]; if (!city) return;
  ctx.setTransform(d, 0, 0, d, 0, 0); ctx.drawImage(city.base, 0, 0, vw, vh);
  const n = cars.length, off = (i) => (G.mode === 'crash' || G.mode === 'over') && (G.mode === 'over' || (G.dead - .5) / .07 > i), pos = [];
  for (let i = 0; i < n; i++) { const q = at(headU() + i * .98); q.i = i; q.hide = (G.mode === 'park' && G.parked - 1 - i > 0) || G.mode === 'done'; pos.push(q); }
  ctx.save(); ctx.beginPath(); ctx.rect(B.x, B.y, B.s, B.s); ctx.clip(); ctx.translate(B.x, B.y); if (G.shake > 0 && !reduced()) ctx.translate(Math.sin(G.t * 90) * G.shake * 5, Math.cos(G.t * 73) * G.shake * 4); ctx.scale(cell, cell);
  if (L.depot) depot(ctx, L);
  if (food) { ctx.save(); ctx.translate(food.x + .5, food.y + .5); stop(ctx, L); person(ctx, food.coat, false, food.t, true); ctx.restore(); }
  if (gold) { ctx.save(); ctx.translate(gold.x + .5, gold.y + .5); person(ctx, '#e8a92e', true, G.t * 1.6, true); ctx.restore(); }
  for (let i = n - 1; i > 0; i--) { const a = pos[i], b = pos[i - 1]; if (a.hide || b.hide) continue; const ax = m(a.x), ay = m(a.y), bx = m(b.x), by = m(b.y); if (Math.abs(ax - bx) + Math.abs(ay - by) > 3) continue; ctx.strokeStyle = '#26273a'; ctx.lineWidth = .3; ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke(); }
  for (let i = n - 1; i >= 0; i--) { const q = pos[i]; if (q.hide) continue; const sp = i === 0 ? sprites.head : i === n - 1 ? sprites.tail : sprites.car, wob = G.mode === 'run' ? Math.sin(G.t * 19 + i * 1.3) * .012 : 0, wave = 1 + Math.max(0, .16 - Math.abs((1 - G.bump) * n - i) * .08) * (G.bump > 0 ? 1 : 0);
    each(q.x, q.y, (x, y) => { ctx.save(); ctx.translate(x, y); if (i === 0) tongue(ctx, q.a); ctx.rotate(q.a + (G.dead ? Math.sin(i * 2.1) * .13 * Math.min(1, G.dead * 8) : 0)); ctx.translate(0, wob); ctx.scale(1, wave); ctx.drawImage(sp.c, -sp.w / 2, -sp.h / 2, sp.w, sp.h); ctx.restore(); }); }
  ctx.restore();
  // 밤으로 만들기: 고정 빛 + 움직이는 빛을 모아 곱한다
  const l = lightCv.getContext('2d'), k = city.LQ, S = (v) => v * cell * k, lx = (x) => (B.x + x * cell) * k, ly = (y) => (B.y + y * cell) * k;
  l.globalCompositeOperation = 'copy'; l.drawImage(city.light, 0, 0); l.globalCompositeOperation = 'lighter'; l.save(); l.beginPath(); l.rect(lx(0), ly(0), S(N), S(N)); l.clip();
  const lamp = (img, x, y, r, a) => { l.globalAlpha = a; l.drawImage(img, lx(x) - S(r), ly(y) - S(r), S(r * 2), S(r * 2)); };
  for (let i = 0; i < n; i++) { const q = pos[i]; if (q.hide || off(i)) continue; each(q.x, q.y, (x, y) => lamp(warm, x, y, 1.3, .7), 1.2); }
  if (!pos[0].hide && !off(0)) each(pos[0].x, pos[0].y, (x, y) => { l.globalAlpha = .95; l.save(); l.translate(lx(x), ly(y)); l.rotate(pos[0].a); l.drawImage(cone, S(.2), -S(2.1), S(5.4), S(4.2)); l.restore(); }, 5);
  if (food) lamp(cool, food.x + .5, food.y + .4, 1.9, .85 + Math.sin(G.t * 3) * .1); if (gold) lamp(warm, gold.x + .5, gold.y + .5, 2.4, 1);
  if (G.gate && L.depot) lamp(cool, L.depot[0] + .5, L.depot[1] + .5, 3.2, .9 + Math.sin(G.t * 5) * .1);
  l.restore(); l.globalAlpha = 1;
  ctx.globalCompositeOperation = 'multiply'; ctx.imageSmoothingQuality = 'medium'; ctx.drawImage(lightCv, 0, 0, lightCv.width / k, lightCv.height / k); ctx.globalCompositeOperation = 'source-over';
  ctx.drawImage(city.glow, 0, 0, vw, vh);
  // 스스로 빛나는 것
  ctx.save(); ctx.beginPath(); ctx.rect(B.x, B.y, B.s, B.s); ctx.clip(); ctx.translate(B.x, B.y); ctx.scale(cell, cell);
  for (let i = n - 1; i >= 0; i--) { const q = pos[i]; if (q.hide) continue; const dark = off(i), c = cars[i];
    each(q.x, q.y, (x, y) => { ctx.save(); ctx.translate(x, y); ctx.rotate(q.a + (G.dead ? Math.sin(i * 2.1) * .13 * Math.min(1, G.dead * 8) : 0)); if (!dark) { ctx.fillStyle = 'rgba(255,214,140,.88)'; if (i === 0) { ctx.beginPath(); ctx.moveTo(.18, -.17); ctx.quadraticCurveTo(.39, -.13, .39, 0); ctx.quadraticCurveTo(.39, .13, .18, .17); ctx.quadraticCurveTo(.23, 0, .18, -.17); ctx.fill(); ctx.fillStyle = '#fffbe6'; for (const s of [-1, 1]) { ctx.beginPath(); ctx.arc(.44, s * .2, .075, 0, 7); ctx.fill(); } } else { ctx.beginPath(); ctx.roundRect(i === n - 1 ? -.19 : -.3, -.13, i === n - 1 ? .46 : .6, .26, .05); ctx.fill(); if (i === n - 1) { ctx.fillStyle = '#ff6a50'; for (const s of [-1, 1]) { ctx.beginPath(); ctx.arc(-.4, s * .15, .055, 0, 7); ctx.fill(); } } } }
      if (c && i) { ctx.globalAlpha = dark ? .4 : 1; ctx.fillStyle = c === 'gold' ? '#f0b530' : c; ctx.beginPath(); ctx.ellipse(0, 0, .1, .125, 0, 0, 7); ctx.fill(); ctx.fillStyle = c === 'gold' ? '#fff2b0' : '#3a2a2c'; ctx.beginPath(); ctx.arc(-.01, 0, .068, 0, 7); ctx.fill(); } ctx.restore(); }); }
  if (food) { ctx.strokeStyle = 'rgba(255,240,205,.8)'; ctx.lineWidth = .045; const r = .42 + (G.t * .55 % 1) * .4; ctx.globalAlpha = 1 - (G.t * .55 % 1); ctx.beginPath(); ctx.ellipse(food.x + .5, food.y + .72, r, r * .5, 0, 0, 7); ctx.stroke(); ctx.globalAlpha = 1; }
  if (gold) { ctx.strokeStyle = '#ffd75e'; ctx.lineWidth = .08; ctx.beginPath(); ctx.arc(gold.x + .5, gold.y + .45, .56, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * gold.left); ctx.stroke(); }
  ctx.globalCompositeOperation = 'lighter'; if (!pos[0].hide && !off(0)) each(pos[0].x, pos[0].y, (x, y) => { ctx.globalAlpha = .5; ctx.drawImage(cool, x + Math.cos(pos[0].a) * .45 - .55, y + Math.sin(pos[0].a) * .45 - .55, 1.1, 1.1); });
  for (const [x, y] of L.lamps) { ctx.globalAlpha = .55; ctx.drawImage(warm, x - .7, y - .7, 1.4, 1.4); ctx.globalAlpha = .8; ctx.fillStyle = '#ffe9b8'; for (let j = 0; j < 3; j++) { const a = G.t * (1.7 + j * .6) + j * 2 + x; ctx.fillRect(x + Math.cos(a) * (.28 + j * .08), y + Math.sin(a * 1.4) * .3, .035, .035); } }
  ctx.globalAlpha = 1; for (const b of bits) { ctx.globalAlpha = 1 - b.t / b.life; ctx.fillStyle = b.c; ctx.beginPath(); ctx.arc(b.x, b.y, .07, 0, 7); ctx.fill(); } ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; ctx.restore();
  ctx.textAlign = 'center'; for (const p of pops) { if (p.t < 0) continue; const a = clamp((1.3 - p.t) * 4), s = p.big ? 23 : 20, px = clamp(B.x + p.x * cell, B.x + 70, B.x + B.s - 70), py = Math.max(B.y + 26, B.y + p.y * cell - 8 - p.t * 26); ctx.globalAlpha = a; ctx.font = `${s}px "Do Hyeon", sans-serif`; ctx.lineWidth = 5; ctx.lineJoin = 'round'; ctx.strokeStyle = 'rgba(18,20,44,.85)'; ctx.strokeText(p.s, px, py); ctx.fillStyle = p.big ? '#ffd98a' : '#fff'; ctx.fillText(p.s, px, py); ctx.globalAlpha = 1; }
  if (G.mode === 'ready') hint();
}
function hint() { const mob = matchMedia('(pointer: coarse)').matches, s = mob ? '화면을 밀거나 화살표를 누르면 출발' : '방향키를 누르면 출발해요', y = B.y + B.s * .72; ctx.font = `${mob ? 20 : 25}px "Do Hyeon", sans-serif`; const w = ctx.measureText(s).width + 36, x = B.x + B.s / 2; ctx.fillStyle = '#f4f1e8'; ctx.beginPath(); ctx.roundRect(x - w / 2, y - 23, w, 44, 5); ctx.fill(); ctx.fillStyle = LINES[G.line].c; ctx.fillRect(x - w / 2, y + 17, w, 6); ctx.fillStyle = '#20222c'; ctx.fillText(s, x, y + 5); }
function stop(g, L) { g.save(); g.translate(.32, 0); g.fillStyle = '#d9d5ca'; g.fillRect(-.025, -.3, .05, .62); g.fillStyle = '#fbf8ef'; g.beginPath(); g.roundRect(-.13, -.5, .26, .22, .04); g.fill(); g.fillStyle = L.c; g.fillRect(-.13, -.35, .26, .06); g.restore(); }
function tongue(g, a) { const f = food || gold; if (!f || G.dead) return; const k = Math.max(0, Math.sin(G.t * 5)) * .34; if (k < .05) return; g.save(); g.rotate(a); g.strokeStyle = '#e4574a'; g.lineWidth = .07; g.lineCap = 'round'; g.beginPath(); g.moveTo(.45, 0); g.lineTo(.5 + k, 0); g.lineTo(.62 + k, -.09); g.moveTo(.5 + k, 0); g.lineTo(.62 + k, .09); g.stroke(); g.restore(); }
function depot(g, L) { const [x, y] = L.depot; g.save(); g.translate(x, y); g.fillStyle = '#4c4f63'; g.fillRect(-.04, -.1, 1.08, 1.12); g.fillStyle = G.gate ? '#fff0c0' : '#272a3d'; g.beginPath(); g.roundRect(.1, .12, .8, .82, [.3, .3, 0, 0]); g.fill(); if (!G.gate) { g.strokeStyle = '#6d718a'; g.lineWidth = .05; for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(.1, .32 + i * .17); g.lineTo(.9, .32 + i * .17); g.stroke(); } } g.fillStyle = L.c; g.fillRect(-.04, -.18, 1.08, .16); g.restore(); }

/* ---------- 글자 ---------- */
function hud() {
  const L = LINES[G.line]; $('#score').textContent = G.score.toLocaleString('ko-KR'); $('#best').textContent = best.toLocaleString('ko-KR'); $('#ln-no').textContent = L.need ? G.line + 1 : '순'; $('#ln-name').textContent = L.name;
  const n = L.need || 10, on = L.need ? Math.min(G.got, n) : G.got % 10; $('#route').innerHTML = Array.from({ length: n }, (_, i) => `<li class="${i < on ? 'on' : i === on ? 'now' : ''}${L.need && i === n - 1 ? ' end' : ''}"></li>`).join(''); $('#route').setAttribute('aria-label', L.need ? `손님 ${n}명 가운데 ${on}명 승차` : `손님 ${G.got}명 승차`);
}
function card(tag, title, body, acts) { $('#c-tag').textContent = tag; $('#c-title').textContent = title; $('#c-body').textContent = body; const box = $('#c-acts'); box.replaceChildren(); acts.forEach(([t, fn, go]) => { const b = document.createElement('button'); b.className = 'k-btn' + (go ? ' k-btn--go' : ''); b.textContent = t; b.onclick = fn; box.append(b); }); $('#card').hidden = false; box.firstChild.focus({ preventScroll: true }); }
function hideCard() { $('#card').hidden = true; }
function openSheet() {
  const box = $('#lines'); box.replaceChildren(); LINES.forEach((L, i) => { const b = document.createElement('button'); b.style.setProperty('--c', L.c); b.disabled = i >= opt.open; b.innerHTML = `<i>${L.need ? i + 1 : '순'}</i><span>${L.name}</span><small>${i >= opt.open ? '앞 노선을 마치면 열려요' : L.need ? `손님 ${L.need}명` : '끝없이 달리기'}</small>`; b.onclick = () => { closeSheet(); startLine(i); }; box.append(b); });
  const mk = (el, items, cur, fn) => { el.replaceChildren(); items.forEach((t, i) => { const b = document.createElement('button'); b.className = 'k-btn' + (cur() === i ? ' is-on' : ''); b.textContent = t; b.onclick = () => { fn(i); openSheet(); }; el.append(b); }); };
  mk($('#speeds'), SPEEDS.map((s) => s[0]), () => opt.speed, (i) => { opt.speed = i; localStorage.setItem('wl_snake_speed', i); });
  mk($('#walls'), ['막혀 있음', '반대편으로 통과'], () => opt.wrap, (i) => { opt.wrap = i; localStorage.setItem('wl_snake_wrap', i); if (G.mode === 'run') startLine(G.line); else repaint(); });
  $('#sheet').hidden = false;
}
function closeSheet() { $('#sheet').hidden = true; }

/* ---------- 입력 ---------- */
const KEYS = { ArrowUp: [0, -1], w: [0, -1], ArrowDown: [0, 1], s: [0, 1], ArrowLeft: [-1, 0], a: [-1, 0], ArrowRight: [1, 0], d: [1, 0] };
addEventListener('keydown', (e) => { const k = KEYS[e.key]; if (e.key === 'Escape' || e.key === 'p') { if ($('#sheet').hidden) openSheet(); else closeSheet(); return; } if (!k) return; audio.ensure(); e.preventDefault(); if (!e.repeat) turn(...k); });
$$('#pad button').forEach((b) => { const d = b.dataset.d.split(',').map(Number); b.addEventListener('pointerdown', (e) => { e.preventDefault(); audio.ensure(); turn(...d); b.classList.add('hit'); setTimeout(() => b.classList.remove('hit'), 120); haptic(6); }); b.addEventListener('click', (e) => { if (e.detail === 0) turn(...d); }); });
let sw = null; // 손을 떼지 않고 이어서 밀어도 방향이 바뀐다
cv.addEventListener('pointerdown', (e) => { audio.ensure(); sw = [e.clientX, e.clientY]; });
addEventListener('pointermove', (e) => { if (!sw) return; const dx = e.clientX - sw[0], dy = e.clientY - sw[1]; if (Math.hypot(dx, dy) < 18) return; if (Math.abs(dx) > Math.abs(dy)) turn(Math.sign(dx), 0); else turn(0, Math.sign(dy)); sw = [e.clientX, e.clientY]; });
addEventListener('pointerup', () => { sw = null; }); addEventListener('pointercancel', () => { sw = null; });
$('#b-lines').onclick = () => { audio.ensure(); openSheet(); $('#b-close').focus({ preventScroll: true }); }; $('#b-close').onclick = closeSheet; audio.bindMute($('#b-mute'));

startLine(0); loop({ hz: 120, step, render });
window.__lab = { G, opt, start: startLine, state: () => ({ mode: G.mode, score: G.score, line: G.line, gate: G.gate, len: cars.length, got: G.got, head: [m(seq[0][0]), m(seq[0][1])], dir, food: food && [food.x, food.y], depot: LINES[G.line].depot, body: seq.slice(0, cars.length).map(([x, y]) => key(m(x), m(y))) }), blocked };
