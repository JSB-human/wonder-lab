import { loop, fitCanvas, audio, reduced, haptic, $, $$, clamp } from '../lib/kit.js';
import { fx } from '../lib/fx.js';
import { paintCity, carSprites, glowSprite, coneSprite, person, shade } from './city.js';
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
/* 세로로 든 폰에서는 칸이 크게 보이도록 13×16 동네를 쓴다. 노선 이름, 손님 수, 규칙은 같다 */
const TALL = [
  { homes: [[2, 3, 3, 2], [8, 3, 3, 2], [2, 11, 3, 2], [8, 11, 3, 2]], lamps: [[6.5, 1.9], [1.1, 7.5], [11.9, 7.5], [5, 9.6], [8, 9.6], [6.5, 14]], depot: [6, 3], start: [5, 7] },
  { homes: [[1, 2, 3, 2], [6, 1, 2, 2], [9, 2, 3, 2], [1, 6, 2, 3], [10, 6, 2, 3], [4, 7, 1, 1], [8, 7, 1, 1], [1, 12, 3, 2], [5, 13, 3, 2], [9, 12, 3, 2]], lamps: [[5, 4.7], [8.8, 4.7], [3.8, 9.7], [9.3, 9.7], [4.5, 12.2], [8.5, 12.2], [.6, 4.9], [12.4, 4.9]], depot: [6, 11], start: [5, 9] },
  { water: [[0, 7, 2, 2], [4, 7, 5, 2], [11, 7, 2, 2]], homes: [[1, 2, 2, 2], [5, 3, 2, 2], [9, 2, 3, 2], [2, 11, 3, 2], [7, 12, 2, 2], [10, 11, 2, 3]], lamps: [[2.1, 6.7], [3.9, 9.3], [9.1, 6.7], [10.9, 9.3], [6.5, 5.8], [6, 10.6], [1, 14], [12.2, 4.8]], depot: [6, 1], start: [5, 10] },
  { park: [[4, 6, 5, 4]], homes: [[1, 1, 2, 2], [5, 2, 3, 1], [10, 1, 2, 2], [1, 6, 1, 3], [11, 6, 1, 3], [1, 13, 2, 2], [5, 14, 3, 1], [10, 13, 2, 2], [3, 4, 1, 1], [9, 4, 1, 1], [3, 11, 1, 1], [9, 11, 1, 1]], lamps: [[3.5, 5.5], [9.5, 5.5], [3.5, 10.5], [9.5, 10.5], [.6, 4.5], [12.4, 4.5], [.6, 11.5], [12.4, 11.5]], depot: [6, 11], start: [4, 12] },
  { homes: [[2, 1, 1, 3], [5, 2, 3, 1], [10, 1, 1, 3], [1, 6, 3, 1], [5, 5, 3, 2], [9, 6, 3, 1], [2, 9, 1, 3], [5, 10, 1, 1], [7, 10, 1, 1], [10, 9, 1, 3], [4, 14, 5, 1]], lamps: [[4, 4.6], [9, 4.6], [4, 8.4], [9, 8.4], [6.5, 9.6], [.8, 2.6], [12.2, 2.6], [.8, 11], [12.2, 11]], depot: [6, 8], start: [5, 12] },
  { park: [[5, 6, 3, 3]], lamps: [[2.5, 3], [10.5, 3], [2.5, 13], [10.5, 13], [6.5, 4.8], [6.5, 10.4]], start: [4, 4] }
];
const STOPS = ['국수 가게', '빨래터', '오락실', '약수터', '세탁소', '떡집', '목욕탕', '만화방', '문방구', '분식집', '솜틀집', '사진관', '전파사', '이발소', '기름집', '방앗간', '구멍가게', '우체통'];
const COATS = ['#e0644e', '#e9b04a', '#5aa58a', '#5f8ed0', '#c77fb8', '#ece3cf', '#8f7bd1', '#7fb4c4'];
const SPEEDS = [['느긋', .172], ['보통', .134], ['급행', .1]];
const cv = $('#cv'), ctx = cv.getContext('2d'), store = (k, d) => { const v = localStorage.getItem(k); return v === null ? d : Number(v); };
const opt = { speed: store('wl_snake_speed', 1), wrap: store('wl_snake_wrap', 1), open: store('wl_snake_line', 1), pad: store('wl_snake_pad', 0) };
let best = Math.max(store('wl_snake_best', 0), window.WonderLab?.load()?.['snake-neon']?.best?.score || 0);
const G = { mode: 'ready', line: 0, score: 0, t: 0, p: 0, got: 0, need: 7, combo: 0, sinceEat: 99, moves: 0, longest: 0 };
let seq = [], cars = [], dir = [1, 0], queue = [], food = null, gold = null, solid = new Set(), city = null, sprites = null, B = { x: 0, y: 0, s: 700, h: 700 }, cell = 40, pops = [], bits = [], folk = [], motes = [], view, lightCv = document.createElement('canvas');
const warm = glowSprite('255,190,110'), cool = glowSprite('255,236,196'), red = glowSprite('255,90,60'), cone = coneSprite();
let W = 17, H = 17, tall = false, L = LINES[0], unlit = [], lit = [];
const key = (x, y) => y * W + x, mx = (v) => ((v % W) + W) % W, my = (v) => ((v % H) + H) % H, R = (a, b) => a + Math.random() * (b - a), pick = (a) => a[Math.floor(Math.random() * a.length)];

/* ---------- 소리 ---------- */
const NOTE = (i) => 261.6 * 2 ** ([0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24][Math.min(10, i)] / 12);
const sfx = {
  clack(i) { const k = R(.93, 1.07); audio.noise({ dur: .03, gain: .055, freq: (i % 2 ? 900 : 680) * k, q: 2 }); audio.tone({ freq: (i % 2 ? 84 : 74) * k, dur: .05, gain: .07 });
    if (G.combo > 0) { const n = [0, 7, 12, 7, 5, 12, 9, 7][i % 8], g = Math.min(.03 + G.combo * .012, .085); audio.tone({ freq: 130.8 * 2 ** (n / 12), type: 'triangle', dur: .16, gain: g, cutoff: 900 }); if (G.combo > 2 && i % 2) audio.noise({ dur: .025, gain: .03, freq: 6800, q: .8 }); } }, // 이어 태우면 덜컹 소리가 반주가 된다
  horn(p = 0) { const k = R(.98, 1.02); for (const [f, g] of [[392, .085], [494, .07]]) audio.tone({ freq: f * k, type: 'triangle', dur: .2, attack: .012, gain: g, cutoff: 2200, send: .22, pan: p }); },
  lamp(i) { audio.tone({ freq: 1568 * 2 ** ([0, 2, 4, 7, 9, 12][i % 6] / 12), dur: .16, gain: .032, send: .3 }); audio.noise({ dur: .012, gain: .03, freq: 3200 }); },
  boing(i) { audio.tone({ freq: 240 + i * 26 + R(0, 40), slideTo: 520 + i * 30, type: 'triangle', dur: .16, gain: .06, pan: R(-.5, .5) }); },
  thud() { audio.tone({ freq: R(120, 170), slideTo: 70, dur: .08, gain: .08 }); },
  boom(p) { audio.noise({ dur: .5, gain: .11, band: 'lowpass', freq: 900, slideTo: 120, pan: p, send: .4 }); audio.noise({ at: audio.now + .1, dur: .5, gain: .025, freq: 5200, q: .6, pan: p, send: .5 }); },
  turn() { audio.noise({ dur: .07, gain: .035, freq: 3600, q: 6 }); },
  board(n) { const f = NOTE(n); audio.tone({ freq: f * 2, dur: .3, gain: .12, send: .25, type: 'triangle' }); audio.tone({ freq: f * 1.5, at: audio.now + .11, dur: .42, gain: .12, send: .3, type: 'triangle' }); audio.noise({ dur: .16, gain: .06, freq: 1300, slideTo: 500 }); },
  gold() { [0, 2, 4, 5, 7].forEach((n, i) => audio.tone({ freq: NOTE(n) * 2, at: audio.now + i * .06, dur: .4, gain: .1, send: .4, type: 'triangle' })); },
  bell() { for (const d of [0, .16]) { audio.tone({ freq: 1318, at: audio.now + d, dur: .5, gain: .1, send: .3 }); audio.tone({ freq: 2637, at: audio.now + d, dur: .25, gain: .05, send: .3 }); } },
  open() { [523, 659, 784, 1046].forEach((f, i) => audio.tone({ freq: f, at: audio.now + i * .11, dur: .6, gain: .1, send: .4, type: 'triangle' })); },
  off(i) { audio.tone({ freq: NOTE(i % 11) * 2, dur: .22, gain: .1, send: .2 }); },
  crash() { audio.noise({ dur: .45, gain: .5, band: 'lowpass', freq: 1500, slideTo: 120 }); audio.noise({ dur: .5, gain: .1, freq: 3800, slideTo: 1600, q: 8 }); audio.tone({ freq: 110, slideTo: 40, dur: .35, gain: .35 }); },
  click(i) { audio.noise({ dur: .03, gain: .09, freq: 1800 }); audio.tone({ freq: 300 - i * 6, dur: .06, gain: .05 }); }
};

/* ---------- 배치 ---------- */
view = fitCanvas(cv, { onResize: layout });
function layout(vw, vh) {
  const land = vw >= 600 && vw <= 1000 && vh <= 500, mob = !land && (vw <= 900 || vw / vh <= 1.1), want = mob && vh / vw > 1.2, root = document.documentElement.style; let s, x, y;
  const turned = want !== tall && (!seq.length || G.mode === 'ready' || G.mode === 'over'); if (turned) { tall = want; W = tall ? 13 : 17; H = tall ? 16 : 17; }
  if (land) { s = Math.min(vh - 16, vw - 370); x = Math.max(188, (vw - s) / 2); y = (vh - s) / 2; root.setProperty('--pc', Math.min(62, Math.floor((vw - x - s - 24) / 3)) + 'px'); }
  else if (mob) { // 판을 화면 폭에 꽉 채우고, 아래쪽은 엄지로 미는 자리로 남긴다
    const top = 74, room = vh - top - 68 - (opt.pad ? 158 : 34), c = Math.floor(Math.min((vw - 12) / W, room / H)); s = c * W; x = (vw - s) / 2; y = top + Math.min(44, Math.max(0, room - c * H) * .3);
    const rest = vh - 72 - (y + c * H), pc = Math.floor(clamp((rest - 14) / 3, 44, 64)); root.setProperty('--pc', pc + 'px'); root.setProperty('--pt', Math.max(8, (rest - pc * 3) / 2) + 'px'); }
  else { s = Math.min(vh - 44, vw - 540); x = Math.max(250, (vw - s) / 2 - 10); y = (vh - s) / 2; }
  cell = Math.max(7, Math.floor(s / W)); s = cell * W; B = { x: Math.round(x), y: Math.round(y), s, h: cell * H, land, mob };
  for (const [k, v] of [['bx', B.x], ['by', B.y], ['bs', s], ['bh', B.h]]) root.setProperty(`--${k}`, v + 'px');
  document.body.classList.toggle('has-pad', !!opt.pad);
  if (turned && seq.length) startLine(G.line, true); else repaint();
}
function repaint() { if (!view && !cv.width) return; const d = Math.min(devicePixelRatio || 1, 2); city = paintCity(L, { w: cv.clientWidth, h: cv.clientHeight }, B, d, opt.wrap, W, H); sprites = carSprites(cell, d, L.c); lightCv.width = city.light.width; lightCv.height = city.light.height; for (const o of lit) if (o.t >= .3) city.on(city.wins[o.i]); }

/* 손님이 타면 기다리던 집 창문에 불이 들어온다. 마지막 손님까지 태우면 온 동네가 환해진다 */
function lightHomes(rate) {
  const all = city.wins.map((w, i) => i).filter((i) => !city.wins[i].on), inside = all.filter((i) => !city.wins[i].out), goal = rate >= 1 ? all.length : Math.round(inside.length * rate * .9);
  if (!unlit.length && !lit.length) { unlit = all.sort((a, b) => (!!city.wins[a].out - !!city.wins[b].out) || ((a * 7919) % 101) - ((b * 7919) % 101)); }
  const n = goal - lit.length, slow = rate >= 1 ? .9 / Math.max(1, n) : .07; for (let i = 0; i < n && unlit.length; i++) lit.push({ i: unlit.shift(), t: -.35 - i * slow, k: i });
}

/* ---------- 규칙 ---------- */
function startLine(i, keep = false) {
  G.line = i; L = tall ? { ...LINES[i], ...TALL[i] } : LINES[i]; solid = new Set(); lit = []; unlit = []; folk = []; motes = [];
  for (const [x, y, w, h] of [...(L.homes || []), ...(L.water || []), ...(L.park || [])]) for (let a = 0; a < w; a++) for (let b = 0; b < h; b++) solid.add(key(x + a, y + b));
  if (!keep) { G.score = 0; G.longest = 4; G.newBest = false; }
  const [sx, sy] = L.start; dir = [1, 0]; queue = []; seq = Array.from({ length: 8 }, (_, k) => [sx - k, sy]); cars = [null, null, null, null];
  Object.assign(G, { mode: 'ready', p: 0, got: 0, need: L.need || Infinity, combo: 0, sinceEat: 99, moves: 0, gate: false, dead: 0, loopN: 0, fest: 0, way: null, hop: 0, honk: 0, save: 0 }); gold = null; pops = []; bits = [];
  document.documentElement.style.setProperty('--line', L.c); hideCard(); place(); repaint(); hud(); $('#live').textContent = `${L.name}. 방향을 정하면 출발해요.`;
}
const blocked = (x, y) => (!opt.wrap && (x < 0 || y < 0 || x >= W || y >= H)) || solid.has(key(mx(x), my(y))) || (L.depot && !G.gate && L.depot[0] === mx(x) && L.depot[1] === my(y));
function freeCell(minDist) {
  const busy = new Set(seq.slice(0, cars.length + 1).map(([x, y]) => key(mx(x), my(y)))), list = [], h = seq[0];
  for (const f of [food, gold]) if (f) busy.add(key(f.x, f.y));
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { if (blocked(x, y) || busy.has(key(x, y))) continue; const d = L.depot; if (d && d[0] === x && d[1] === y) continue; const open = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([a, b]) => !blocked(x + a, y + b)).length; if (open >= 3 && Math.abs(x - mx(h[0])) + Math.abs(y - my(h[1])) >= minDist) list.push([x, y]); }
  return list.length ? list[Math.floor(Math.random() * list.length)] : minDist ? freeCell(0) : null;
}
function place() {
  food = null; const c = freeCell(3); if (c) food = { x: c[0], y: c[1], coat: COATS[Math.floor(Math.random() * COATS.length)], stop: STOPS[Math.floor(Math.random() * STOPS.length)], t: 0 };
  if (!gold && G.mode === 'run' && Math.random() < .22) { const g = freeCell(5); if (g) { gold = { x: g[0], y: g[1], t: 0, left: 1, life: 34 }; sfx.gold(); } }
  if (food) $('#next').textContent = G.gate ? '차고지에 불이 켜졌어요. 들어가서 쉬어 갑시다.' : `다음 정류장은 ${ye(food.stop)}.`;
}
const tickTime = () => SPEEDS[opt.speed][1] * (1 - G.line * .025) * (1 - Math.min(cars.length, 40) * .005);
function add(n, x, y, s, big) { G.score += n; pops.push({ x, y, t: 0, s, big }); fx.bump($('#score'), big ? 1.4 : 1.2); if (G.score > best) { best = G.score; G.newBest = true; localStorage.setItem('wl_snake_best', best); window.WonderLab?.record({ score: best }, (p, q) => q.score > (p.score || 0)); } }
/* 출발하기 전에는 열차가 혼자 동네를 돈다. (tx,ty)로 가는 가장 짧은 길의 첫 방향 */
const DIRS = [[1, 0], [-1, 0], [0, -1], [0, 1]];
function pathTo(tx, ty) {
  const h = [mx(seq[0][0]), my(seq[0][1])], body = new Set(seq.slice(0, cars.length).map(([x, y]) => key(mx(x), my(y)))), seen = new Set([key(...h)]); let q = [[h[0], h[1], null]];
  while (q.length) { const n = []; for (const [x, y, f] of q) for (const d of DIRS) { if (!f && d[0] === -dir[0] && d[1] === -dir[1]) continue; const a = mx(x + d[0]), b = my(y + d[1]), k = key(a, b); if (seen.has(k) || body.has(k) || blocked(x + d[0], y + d[1]) || (food && food.x === a && food.y === b)) continue; seen.add(k); if (a === tx && b === ty) return f || d; n.push([a, b, f || d]); } q = n; } return null;
}
function roam() {
  const h = seq[0]; if (!G.way || (G.way[0] === mx(h[0]) && G.way[1] === my(h[1]))) G.way = freeCell(5); const d = G.way && pathTo(...G.way); if (d) return d; G.way = null;
  return DIRS.find((q) => !(q[0] === -dir[0] && q[1] === -dir[1]) && !blocked(h[0] + q[0], h[1] + q[1])) || dir;
}
const free = (x, y) => !blocked(x, y) && !seq.slice(0, cars.length - 1).some(([a, b]) => mx(a) === mx(x) && my(b) === my(y));
function tick() {
  G.moves++; G.sinceEat++;
  if (G.mode === 'ready') { dir = roam(); seq.unshift([seq[0][0] + dir[0], seq[0][1] + dir[1]]); if (seq.length > cars.length + 4) seq.length = cars.length + 4; return; }
  if (G.mode === 'park') { const d = L.depot; seq.unshift([seq[0][0], seq[0][1]]); G.parked++; const i = G.parked - 2; if (i >= 0 && i < cars.length) { sfx.off(i); if (cars[i]) { add(5, d[0] + .5, d[1] - .2, '+5'); alight(d, cars[i], i); } hud(); haptic(5); } if (G.parked > cars.length + 5) finishLine(); return; }
  if (queue.length) { // 조금 일찍 꺾어 집에 닿을 것 같으면 한두 칸 기다렸다 꺾는다
    const d = queue[0], h = seq[0]; if (blocked(h[0] + d[0], h[1] + d[1]) && !blocked(h[0] + dir[0], h[1] + dir[1]) && (d.wait = (d.wait || 0) + 1) <= 2) { /* 기다린다 */ } else { queue.shift(); if (d[0] !== dir[0]) sfx.turn(); dir = d; }
  }
  const nx = seq[0][0] + dir[0], ny = seq[0][1] + dir[1], x = mx(nx), y = my(ny);
  const eat = food && food.x === x && food.y === y, eatG = gold && gold.x === x && gold.y === y;
  // 손님을 태우지 않으면 맨 뒤 칸은 이번에 비므로 부딪히지 않는다
  const tail = cars.length - (eat || eatG ? 0 : 1), self = seq.slice(0, tail).some(([a, b]) => mx(a) === x && my(b) === y);
  if (blocked(nx, ny) || self) { seq.unshift([nx, ny]); G.mode = 'crash'; G.dead = 0; G.why = self ? '제 꼬리와 부딪혔어요.' : opt.wrap || solid.has(key(x, y)) ? '길이 막혀 있었어요.' : '동네 끝 울타리에 닿았어요.'; return; }
  seq.unshift([nx, ny]); sfx.clack(G.moves);
  const d = L.depot;
  if (G.gate && d[0] === x && d[1] === y) { G.mode = 'park'; G.parked = 0; food = gold = null; sfx.bell(); return; }
  if (G.combo > 2) { const q = seq[Math.min(seq.length - 1, cars.length)]; for (let i = 0; i < 3; i++) bits.push({ x: mx(q[0]) + .5, y: my(q[1]) + .5, vx: R(-1.4, 1.4) - dir[0], vy: R(-1.4, 1.4) - dir[1], t: 0, life: R(.3, .6), c: '#ffcf7a' }); }
  if (eat) { G.got++; G.combo = G.sinceEat <= G.par ? G.combo + 1 : 0; const bonus = Math.min(G.combo, 5) * 2; cars.push(food.coat); sfx.board(G.combo); haptic(12); add(10 + bonus, x + .5, y, bonus ? `+${10 + bonus} 연속 승차` : '+10', !!bonus); puff(x + .5, y + .5, food.coat); hopOn(x, y, food.coat); G.sinceEat = 0; G.bump = 1; lightHomes(L.need ? Math.min(G.got / G.need, G.got >= G.need ? 1 : .99) : Math.min(.99, G.got / 30));
    if (G.got >= G.need && !G.gate) { G.gate = true; sfx.open(); pops.push({ x: d[0] + .5, y: d[1] - .5, t: -.3, s: '온 동네에 불이 켜졌어요', big: true }); haptic([12, 40, 12]); }
    place(); if (food) { const h = seq[0]; const dx = Math.abs(food.x - mx(h[0])), dy = Math.abs(food.y - my(h[1])); G.par = (opt.wrap ? Math.min(dx, W - dx) + Math.min(dy, H - dy) : dx + dy) + 5; } hud(); }
  if (eatG) { cars.push('gold'); add(30, x + .5, y, '+30 황금 손님', true); sfx.gold(); haptic([10, 30, 20]); puff(x + .5, y + .5, '#ffd75e', 26); hopOn(x, y, 'gold'); gold = null; G.bump = 1; hud(); }
  if (gold && (gold.left = 1 - (++gold.t) / gold.life) <= 0) gold = null;
  G.longest = Math.max(G.longest, cars.length); if (seq.length > cars.length + 4) seq.length = cars.length + 4;
}
G.par = 20;
function finishLine() {
  const bonus = 20 * (G.line + 1); G.mode = 'done'; add(bonus, W / 2, H / 2 - .5, `운행 완료 +${bonus}`, true); hud(); sfx.open(); G.doneT = 0; const n = G.line + 2; if (n > opt.open) { opt.open = n; localStorage.setItem('wl_snake_line', n); }
  const X = LINES[G.line + 1]; card(`${L.name} 운행 끝`, `${G.score.toLocaleString('ko-KR')}점`, X.need ? `다음은 ${X.name}. 손님 ${X.need}명을 태우면 돼요.` : '모든 노선을 달렸어요. 순환선은 끝이 없어요. 갈 수 있는 데까지 달려 보세요.', [[`${X.name} 출발`, () => startLine(G.line + 1, true), 1]]);
}
function gameOver() {
  if (G.mode === 'over') return; G.mode = 'over'; if (G.score > 0) window.WonderLab?.record({ score: G.score }, (a, b) => b.score > (a.score || 0));
  card(G.why, `${G.score.toLocaleString('ko-KR')}점`, `${G.newBest ? '지금까지 중 가장 높은 점수예요. ' : ''}가장 길 때 ${G.longest}칸이었어요.`, [['이 노선 다시', () => startLine(G.line), 1], ['점수 공유', () => window.WonderLab?.share({ title: '막차 스네이크', text: `막차 스네이크 ${LINES[G.line].name}에서 ${G.score}점, ${G.longest}칸까지 달렸어요.` })]]);
}
function puff(x, y, c, n = 14) { for (let i = 0; i < (reduced() ? n / 2 : n); i++) { const a = Math.random() * 6.28, v = 1 + Math.random() * 3; bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: 0, life: .35 + Math.random() * .4, c }); } }
/* 사람들: 타려고 뛰어오르고, 부딪히면 튕겨 나가고, 차고지에 닿으면 우르르 내린다 */
const OUCH = ['아이고', '내 모자', '내 국수', '막차인데', '어어', '다 왔는데', '기사님'];
function hopOn(x, y, coat) { folk.push({ k: 'in', x: x + .5, y: y + .5, z: 0, coat, t: 0, a: 0 }); }
function alight(d, coat, i) { const a = i * 2.4 + 1, r = 1.15 + (i % 3) * .55; folk.push({ k: 'out', x: d[0] + .5, y: d[1] + .5, tx: clamp(d[0] + .5 + Math.cos(a) * r, .5, W - .5), ty: clamp(d[1] + .7 + Math.sin(a) * r, .6, H - .4), z: 0, coat, t: 0, a: 0, ph: i }); }
function eject() {
  const who = cars.map((c, i) => [c, i]).filter(([c]) => c).slice(0, 16), talk = new Set([0, Math.floor(who.length / 2), who.length - 1]), words = [...OUCH].sort(() => Math.random() - .5);
  who.forEach(([coat, i], n) => { const q = at(headU() + i * .98), a = Math.atan2(dir[1], dir[0]) + R(-1.5, 1.5), v = R(1.6, 4); folk.push({ k: 'fly', x: mx(q.x), y: my(q.y), vx: Math.cos(a) * v, vy: Math.sin(a) * v, z: .1, vz: R(4.5, 7.5), spin: R(-9, 9), coat, t: -n * .035, a: 0, say: talk.has(n) ? words.pop() : '', n }); });
  if (!who.length) folk.push({ k: 'fly', x: mx(at(headU()).x), y: my(at(headU()).y), vx: -dir[0], vy: -dir[1], z: .1, vz: 6, spin: 5, coat: '#3e4a78', t: 0, a: 0, say: '아이고', n: 0 });
}
function stepFolk(h) {
  for (const f of folk) { f.t += h; if (f.t < 0) continue;
    if (f.k === 'in') { f.z = Math.sin(Math.min(1, f.t / .34) * Math.PI) * .9; f.gone = f.t > .34; }
    else if (f.k === 'out') { const e = Math.min(1, f.t / .7); f.X = f.x + (f.tx - f.x) * e; f.Y = f.y + (f.ty - f.y) * e; f.z = Math.abs(Math.sin(f.t * 7 + f.ph)) * (e < 1 ? .3 : .42); }
    else if (!f.sit) { if (!f.up) { f.up = 1; sfx.boing(f.n); } f.x = opt.wrap ? mx(f.x + f.vx * h) : clamp(f.x + f.vx * h, .4, W - .4); f.y = opt.wrap ? my(f.y + f.vy * h) : clamp(f.y + f.vy * h, .5, H - .3); f.vz -= 17 * h; f.z += f.vz * h; f.a += f.spin * h; if (f.z <= 0) { f.z = 0; sfx.thud(); puff(f.x, f.y + .2, '#b9b2c4', 4); if (f.vz < -3) { f.vz *= -.42; f.vx *= .5; f.vy *= .5; f.spin *= .5; } else { f.sit = 1; f.a = 0; f.st = f.t; } } } }
  folk = folk.filter((f) => !f.gone);
}
function show(h) { // 노선을 마치면 동네 하늘에 불꽃이 오른다
  G.doneT += h; if (reduced()) return; const n = Math.floor(G.doneT / .38); if (n === G.shots || n > 14) return; G.shots = n; const x = R(2, W - 2), y = R(1.5, H * .6), c = pick(['#ffd98a', '#ff9d7a', '#9fe0c4', '#a9c4ff', '#f5b3d4']); sfx.boom(x / W * 2 - 1); motes.push({ x, y, t: 0, c, r: R(1.8, 3) });
  for (let i = 0; i < 44; i++) { const a = R(0, 6.283), v = R(1.2, 5.2); bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: 0, life: R(.7, 1.3), c: i % 5 ? c : '#fff6da', g: 1.8 }); }
}
function turn(x, y) {
  if ($('#sheet').hidden === false) return; const last = queue[queue.length - 1] || dir, back = x === -last[0] && y === -last[1];
  if (G.mode === 'ready') { G.mode = 'run'; G.hop = 1; sfx.bell(); $('#live').textContent = '출발';
    if (back) { const h = seq[0], s = dir[0] ? [[0, 1], [0, -1]] : [[1, 0], [-1, 0]], p = s.find((d) => free(h[0] + d[0], h[1] + d[1]) && free(h[0] + d[0] + x, h[1] + d[1] + y)); if (p) queue = [p, [x, y]]; } // 거꾸로 밀면 한 번 돌아서 간다
    else if (x !== dir[0] || y !== dir[1]) queue = [[x, y]]; return; }
  // 막 부딪히려는 순간에 꺾으면 아슬아슬하게 살아난다
  if (G.mode === 'crash' && !G.dead && G.p < .5 && !back) { const h = seq[1]; if (free(h[0] + x, h[1] + y)) { seq[0] = [h[0] + x, h[1] + y]; dir = [x, y]; queue = []; G.mode = 'run'; sfx.turn(); sfx.horn(); haptic(18); pops.push({ x: mx(h[0]) + .5, y: my(h[1]), t: 0, s: '아슬아슬', big: true }); } return; }
  if (G.mode !== 'run' || (x === last[0] && y === last[1]) || back || queue.length > 1) return; queue.push([x, y]);
}
/* 톡 누르면 경적을 울리고 그쪽으로 꺾는다 */
function tap(px, py) {
  if (!$('#sheet').hidden) return; if (again()) return; const q = at(headU()), hx = mx(q.x), hy = my(q.y), dx = (px - B.x) / cell - hx, dy = (py - B.y) / cell - hy, inside = px > B.x && px < B.x + B.s && py > B.y && py < B.y + B.h;
  sfx.horn(clamp((px / cv.clientWidth) * 2 - 1, -.7, .7)); haptic(8); G.honk = 1; if (inside) motes.push({ x: (px - B.x) / cell, y: (py - B.y) / cell, t: 0, c: '#ffe3a6', r: 1.1 });
  if (G.mode === 'ready') { if (!inside) turn(...dir); else if (Math.abs(dx) > Math.abs(dy)) turn(Math.sign(dx), 0); else turn(0, Math.sign(dy) || 1); }
  else if (inside && G.mode === 'run') { const d = queue[queue.length - 1] || dir; if (d[0] ? Math.abs(dy) > .8 : Math.abs(dx) > .8) turn(d[0] ? 0 : Math.sign(dx), d[0] ? Math.sign(dy) : 0); }
}
/* 끝난 뒤 화면을 밀거나 누르면 바로 다시 달린다 */
function again(x, y) {
  if (G.mode === 'crash' && G.dead > .75) gameOver(); else if (!((G.mode === 'over' || G.mode === 'done') && G.t - G.cardT > .55)) return false;
  if (G.mode === 'done') startLine(G.line + 1, true); else startLine(G.line); if (x != null) turn(x, y); return true;
}

/* ---------- 시간 ---------- */
function step(h) {
  if (!$('#sheet').hidden || G.hold) return; G.t += h; if (food) food.t += h * (G.honk > 0 ? 2.4 : 1); G.bump = Math.max(0, (G.bump || 0) - h * 3); G.honk = Math.max(0, G.honk - h * 1.6); G.hop = Math.max(0, G.hop - h * 2.5); G.fest += ((G.gate ? 1 : 0) - G.fest) * Math.min(1, h * 1.8); G.heat = (G.heat || 0) + (Math.min(1, G.combo / 5) - (G.heat || 0)) * Math.min(1, h * 4);
  for (const p of pops) p.t += h; pops = pops.filter((p) => p.t < 1.3); for (const b of bits) { b.t += h; b.x += b.vx * h; b.y += b.vy * h; b.vx *= .97; b.vy *= .97; if (b.g) b.vy += b.g * h; } bits = bits.filter((b) => b.t < b.life); for (const q of motes) q.t += h; motes = motes.filter((q) => q.t < .8);
  for (const o of lit) { if (o.t >= .3) continue; const was = o.t; o.t += h; if (was < 0 && o.t >= 0 && o.k < 26) sfx.lamp(o.k); if (o.t >= .3) city.on(city.wins[o.i]); }
  stepFolk(h); if (G.mode === 'done') show(h);
  if (G.mode === 'ready') { G.p += h / .22; if (G.p >= 1) { G.p -= 1; tick(); } }
  else if (G.mode === 'run' || G.mode === 'park') { G.p += h / (G.mode === 'park' ? Math.min(.085, tickTime()) : tickTime()); if (G.p >= 1) { G.p -= 1; tick(); } }
  else if (G.mode === 'crash') { if (!G.dead) { G.p += h / tickTime(); if (G.p >= .62) { G.p = .62; G.dead = .001; G.shake = 1; sfx.crash(); haptic([40, 30, 60]); const q = at(headU()), cx = mx(q.x) + dir[0] * .5, cy = my(q.y) + dir[1] * .5; puff(cx, cy, '#ffe2a0', 30); motes.push({ x: cx, y: cy, t: 0, c: '#fff0c8', r: 2.6 }); eject(); zoom(B.x + cx * cell, B.y + cy * cell); } } else { const a = Math.floor((G.dead - .45) / .045); G.dead += h; const b = Math.floor((G.dead - .45) / .045); if (b > a && b >= 0 && b < cars.length && b < 24) sfx.click(b); if (G.dead > 1.35) gameOver(); } }
  G.shake = Math.max(0, (G.shake || 0) - h * 3);
}
function zoom(x, y) { if (reduced() || !cv.animate) return; cv.style.transformOrigin = `${x}px ${y}px`; cv.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.3)', offset: .12, easing: 'ease-out' }, { transform: 'scale(1.3)', offset: .62 }, { transform: 'scale(1)' }], { duration: 1500, easing: 'ease-in-out' }); }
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
const BULB = ['#ffd98a', '#ff8f7a', '#8fd9b6', '#9db8ff', '#f5b3d4'];
let bulbs = [];
function rim() { const n = Math.round((W + H) * 1.1), P = 2 * (W + H); bulbs = Array.from({ length: n }, (_, i) => { const p = (i + .5) / n * P, q = p < W ? [p, .16] : p < W + H ? [W - .16, p - W] : p < 2 * W + H ? [2 * W + H - p, H - .16] : [.16, P - p]; return [...q, BULB[i % 5], Math.abs(((i / n + .5) % 1) - .5) * 2]; }); }
function each(x, y, fn, r = 1) { const X = mx(x), Y = my(y); for (const ox of [0, X < r ? W : X > W - r ? -W : 0]) for (const oy of [0, Y < r ? H : Y > H - r ? -H : 0]) { fn(X + ox, Y + oy); if (oy === 0 && !(Y < r || Y > H - r)) break; } }
const inBoard = () => { ctx.save(); ctx.beginPath(); ctx.rect(B.x, B.y, B.s, B.h); ctx.clip(); ctx.translate(B.x, B.y); };
function render() {
  const d = Math.min(devicePixelRatio || 1, 2), vw = cv.clientWidth, vh = cv.clientHeight; if (!city) return; if (!bulbs.length || bulbs.w !== W) { rim(); bulbs.w = W; }
  ctx.setTransform(d, 0, 0, d, 0, 0); ctx.drawImage(city.base, 0, 0, vw, vh);
  const n = cars.length, off = (i) => (G.mode === 'crash' || G.mode === 'over') && (G.mode === 'over' || (G.dead - .45) / .045 > i), pos = [], heat = G.heat || 0;
  for (let i = 0; i < n; i++) { const q = at(headU() + i * .98); q.i = i; q.hide = (G.mode === 'park' && G.parked - 1 - i > 0) || G.mode === 'done'; if (G.dead) { const e = 1 - Math.exp(-G.dead * 9), v = (i % 2 ? 1 : -1) * Math.max(.1, .62 - i * .05) * e; q.a += v; q.x += Math.cos(q.a + 1.57) * v * .34 - dir[0] * .16 * e * Math.max(0, 1 - i * .12); q.y += Math.sin(q.a + 1.57) * v * .34 - dir[1] * .16 * e * Math.max(0, 1 - i * .12); } pos.push(q); }
  inBoard(); if (G.shake > 0 && !reduced()) ctx.translate(Math.sin(G.t * 90) * G.shake * 5, Math.cos(G.t * 73) * G.shake * 4); ctx.scale(cell, cell);
  if (L.depot) depot(ctx, L);
  if (food) { ctx.save(); ctx.translate(food.x + .5, food.y + .5); stop(ctx, L); const up = Math.max(0, 1 - food.t * 3.2), hop = Math.abs(Math.sin(G.t * 11)) * .3 * Math.min(1, G.honk * 2); ctx.translate(0, -hop); ctx.scale(1.32 * (1 - up * up), 1.32 * (1 - up * up * .4)); person(ctx, food.coat, false, food.t, true); ctx.restore(); }
  if (gold) { ctx.save(); ctx.translate(gold.x + .5, gold.y + .5); ctx.scale(1.32, 1.32); person(ctx, '#e8a92e', true, G.t * 1.6, true); ctx.restore(); }
  for (let i = n - 1; i > 0; i--) { const a = pos[i], b = pos[i - 1]; if (a.hide || b.hide) continue; const ax = mx(a.x), ay = my(a.y), bx = mx(b.x), by = my(b.y); if (Math.abs(ax - bx) + Math.abs(ay - by) > 3) continue; ctx.strokeStyle = '#26273a'; ctx.lineWidth = .3; ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke(); }
  for (let i = n - 1; i >= 0; i--) { const q = pos[i]; if (q.hide) continue; const sp = i === 0 ? sprites.head : i === n - 1 ? sprites.tail : sprites.car, wob = G.mode === 'run' ? Math.sin(G.t * 19 + i * 1.3) * .012 : 0, w = Math.max(0, 1 - Math.abs((1 - G.bump) * (n + 1) - i) * .6) * (G.bump > 0 ? 1 : 0);
    each(q.x, q.y, (x, y) => { ctx.save(); ctx.translate(x, y); if (i === 0) tongue(ctx, q.a); ctx.rotate(q.a); ctx.translate(0, wob); ctx.scale(1 + G.hop * .08 * Math.sin(G.hop * 9), 1 + w * .3); ctx.drawImage(sp.c, -sp.w / 2, -sp.h / 2, sp.w, sp.h); ctx.restore(); }); }
  ctx.restore();
  // 밤으로 만들기: 고정 빛 + 움직이는 빛을 모아 곱한다
  const l = lightCv.getContext('2d'), k = city.LQ, S = (v) => v * cell * k, lx = (x) => (B.x + x * cell) * k, ly = (y) => (B.y + y * cell) * k;
  l.globalCompositeOperation = 'copy'; l.drawImage(city.light, 0, 0); l.globalCompositeOperation = 'lighter';
  if (G.fest > .01) { l.fillStyle = `rgba(255,196,120,${.3 * G.fest})`; l.fillRect(0, 0, lightCv.width, lightCv.height); }
  l.save(); l.beginPath(); l.rect(lx(0), ly(0), S(W), S(H)); l.clip();
  const lamp = (img, x, y, r, a) => { l.globalAlpha = Math.min(1, a); l.drawImage(img, lx(x) - S(r), ly(y) - S(r), S(r * 2), S(r * 2)); };
  for (let i = 0; i < n; i++) { const q = pos[i]; if (q.hide || off(i)) continue; each(q.x, q.y, (x, y) => lamp(warm, x, y, 1.3 + heat * .7, .7 + heat * .3), 1.2); }
  if (!pos[0].hide && !off(0)) each(pos[0].x, pos[0].y, (x, y) => { l.globalAlpha = Math.min(1, .95 + G.honk * .05); l.save(); l.translate(lx(x), ly(y)); l.rotate(pos[0].a); const z = 1 + G.honk * .35; l.drawImage(cone, S(.2), -S(2.1 * z), S(5.4 * z), S(4.2 * z)); l.restore(); }, 5);
  if (food) lamp(cool, food.x + .5, food.y + .4, 2.1, .9 + Math.sin(G.t * 3) * .1); if (gold) lamp(warm, gold.x + .5, gold.y + .5, 2.6, 1);
  if (G.gate && L.depot) lamp(cool, L.depot[0] + .5, L.depot[1] + .5, 3.2, .9 + Math.sin(G.t * 5) * .1);
  for (const q of motes) lamp(cool, q.x, q.y, q.r * 1.8, 1 - q.t / .8); for (const f of folk) if (f.k !== 'in' && f.t > 0) lamp(warm, f.X ?? f.x, f.Y ?? f.y, 1, .7);
  l.restore(); l.globalAlpha = 1; if (G.fest > .01) { l.globalCompositeOperation = 'multiply'; l.fillStyle = `rgb(255,${255 - 30 * G.fest},${255 - 92 * G.fest})`; l.fillRect(0, 0, lightCv.width, lightCv.height); } // 등불 빛깔로 물든다
  ctx.globalCompositeOperation = 'multiply'; ctx.imageSmoothingQuality = 'medium'; ctx.drawImage(lightCv, 0, 0, lightCv.width / k, lightCv.height / k); ctx.globalCompositeOperation = 'source-over';
  ctx.drawImage(city.glow, 0, 0, vw, vh);
  ctx.save(); ctx.translate(B.x, B.y); ctx.scale(cell, cell); // 막 켜지는 창문은 형광등처럼 깜빡인다
  for (const o of lit) { if (o.t < 0 || o.t >= .3) continue; const w = city.wins[o.i]; if (reduced() || o.t > .16 || Math.floor(o.t * 28) % 2 === 0) { ctx.fillStyle = '#fff3cf'; ctx.fillRect(w.x, w.y, w.w, w.h); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = .8 * (1 - o.t / .3); ctx.drawImage(warm, w.x - .7, w.y - .65, 1.6, 1.6); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; } } ctx.restore();
  // 스스로 빛나는 것
  inBoard(); ctx.scale(cell, cell);
  if (G.fest > .01) { ctx.strokeStyle = 'rgba(30,28,50,.8)'; ctx.lineWidth = .04; ctx.strokeRect(.12, .12, W - .24, H - .24); for (let i = 0; i < bulbs.length; i++) { const [x, y, c, o] = bulbs[i], on = clamp((G.fest * 1.3 - o) * 6), tw = reduced() ? 1 : .8 + .2 * Math.sin(G.t * 5 + i * 1.7); if (!on) continue; ctx.globalAlpha = on; ctx.globalCompositeOperation = 'lighter'; ctx.drawImage(warm, x - .7, y - .7, 1.4, 1.4); ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = on * tw; ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x, y, .13, 0, 7); ctx.fill(); } ctx.globalAlpha = 1; }
  for (let i = n - 1; i >= 0; i--) { const q = pos[i]; if (q.hide) continue; const dark = off(i), c = cars[i], gone = G.dead && c;
    each(q.x, q.y, (x, y) => { ctx.save(); ctx.translate(x, y); if (heat > .15 && !dark) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = heat * .34; ctx.drawImage(warm, -1, -1, 2, 2); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; } ctx.rotate(q.a); if (!dark) { ctx.fillStyle = 'rgba(255,214,140,.88)'; if (i === 0) { ctx.beginPath(); ctx.moveTo(.18, -.17); ctx.quadraticCurveTo(.39, -.13, .39, 0); ctx.quadraticCurveTo(.39, .13, .18, .17); ctx.quadraticCurveTo(.23, 0, .18, -.17); ctx.fill(); ctx.fillStyle = '#fffbe6'; for (const s of [-1, 1]) { ctx.beginPath(); ctx.arc(.44, s * .2, .075, 0, 7); ctx.fill(); } } else { ctx.beginPath(); ctx.roundRect(i === n - 1 ? -.19 : -.3, -.13, i === n - 1 ? .46 : .6, .26, .05); ctx.fill(); if (i === n - 1) { ctx.fillStyle = '#ff6a50'; for (const s of [-1, 1]) { ctx.beginPath(); ctx.arc(-.4, s * .15, .055, 0, 7); ctx.fill(); } } } }
      if (c && i && !gone) { ctx.fillStyle = c === 'gold' ? '#f0b530' : c; ctx.beginPath(); ctx.ellipse(0, 0, .13, .16, 0, 0, 7); ctx.fill(); ctx.fillStyle = c === 'gold' ? '#fff2b0' : '#3a2a2c'; ctx.beginPath(); ctx.arc(-.01, 0, .085, 0, 7); ctx.fill(); } ctx.restore(); }); }
  if (food) { ctx.strokeStyle = 'rgba(255,240,205,.8)'; ctx.lineWidth = .05; const u = G.t * .7 % 1, r = .5 + u * .6; ctx.globalAlpha = 1 - u; ctx.beginPath(); ctx.ellipse(food.x + .5, food.y + .8, r, r * .5, 0, 0, 7); ctx.stroke(); ctx.globalAlpha = 1; }
  if (gold) { ctx.strokeStyle = '#ffd75e'; ctx.lineWidth = .09; ctx.beginPath(); ctx.arc(gold.x + .5, gold.y + .45, .68, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * gold.left); ctx.stroke(); }
  ctx.globalCompositeOperation = 'lighter'; if (!pos[0].hide && !off(0)) each(pos[0].x, pos[0].y, (x, y) => { ctx.globalAlpha = .5 + G.honk * .5; const z = 1.1 + G.honk; ctx.drawImage(cool, x + Math.cos(pos[0].a) * .45 - z / 2, y + Math.sin(pos[0].a) * .45 - z / 2, z, z); });
  for (const [x, y] of L.lamps) { ctx.globalAlpha = .55; ctx.drawImage(warm, x - .7, y - .7, 1.4, 1.4); ctx.globalAlpha = .8; ctx.fillStyle = '#ffe9b8'; for (let j = 0; j < 3; j++) { const a = G.t * (1.7 + j * .6) + j * 2 + x; ctx.fillRect(x + Math.cos(a) * (.28 + j * .08), y + Math.sin(a * 1.4) * .3, .035, .035); } }
  for (const q of motes) { const u = q.t / .8, e = 1 - (1 - u) ** 3; ctx.globalAlpha = (1 - u) * .8; ctx.strokeStyle = q.c; ctx.lineWidth = .1 * (1 - u) + .02; ctx.beginPath(); ctx.arc(q.x, q.y, q.r * e, 0, 7); ctx.stroke(); }
  for (const b of bits) { ctx.globalAlpha = 1 - b.t / b.life; if (b.g) { ctx.strokeStyle = b.c; ctx.lineWidth = .11; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(b.x, b.y); ctx.lineTo(b.x - b.vx * .11, b.y - b.vy * .11); ctx.stroke(); continue; } ctx.fillStyle = b.c; ctx.beginPath(); ctx.arc(b.x, b.y, .075, 0, 7); ctx.fill(); } ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  for (const f of folk) { if (f.t < 0) continue; const x = f.X ?? f.x, y = f.Y ?? f.y, sz = f.k === 'in' ? 1.32 * (1 - Math.max(0, f.t - .18) * 4) : 1.32; ctx.save(); ctx.translate(x, y - f.z); if (f.z > .02) { ctx.fillStyle = 'rgba(8,8,24,.35)'; ctx.beginPath(); ctx.ellipse(0, f.z + .32, .22, .09, 0, 0, 7); ctx.fill(); } ctx.rotate(f.sit ? Math.sin(f.t * 5 + f.n) * .07 : f.a); ctx.scale(sz, sz); person(ctx, f.coat === 'gold' ? '#e8a92e' : f.coat, f.coat === 'gold', f.k === 'fly' ? f.t * (f.sit ? .35 : 2) : f.t * 1.5, f.k !== 'fly' || f.z > 0); ctx.restore(); }
  ctx.restore(); ctx.textAlign = 'center';
  if (food && food.t > .2 && food.t < 1.9 && G.mode !== 'over') bubble(food.x + .5, food.y - .45, '여기요', clamp((1.9 - food.t) * 4) * clamp((food.t - .2) * 8));
  for (const f of folk) if (f.say && f.sit) bubble(f.x, f.y - .75, f.say, clamp((f.t - f.st) * 8));
  for (const p of pops) { if (p.t < 0) continue; const a = clamp((1.3 - p.t) * 4), z = Math.min(1, p.t * 9), s = (p.big ? 27 : 22) * (.6 + .4 * z + .25 * Math.sin(z * Math.PI)); ctx.font = `${s}px "Do Hyeon", sans-serif`; const w = ctx.measureText(p.s).width / 2 + 8, px = clamp(B.x + p.x * cell, B.x + w, B.x + B.s - w), py = Math.max(B.y + 28, B.y + p.y * cell - 10 - (1 - (1 - p.t / 1.3) ** 2) * 40); ctx.globalAlpha = a; ctx.lineWidth = 6; ctx.lineJoin = 'round'; ctx.strokeStyle = 'rgba(18,20,44,.88)'; ctx.strokeText(p.s, px, py); ctx.fillStyle = p.big ? '#ffd98a' : '#fff'; ctx.fillText(p.s, px, py); ctx.globalAlpha = 1; }
  if (G.mode === 'ready') hint();
}
function bubble(x, y, s, a) { ctx.font = '15px "Do Hyeon", sans-serif'; const w = ctx.measureText(s).width + 14, px = clamp(B.x + x * cell, B.x + w / 2 + 2, B.x + B.s - w / 2 - 2), py = Math.max(B.y + 14, B.y + y * cell - 6); ctx.globalAlpha = a; ctx.fillStyle = '#fffaf0'; ctx.beginPath(); ctx.roundRect(px - w / 2, py - 12, w, 22, 8); ctx.moveTo(px - 4, py + 9); ctx.lineTo(px, py + 15); ctx.lineTo(px + 4, py + 9); ctx.fill(); ctx.fillStyle = '#20222c'; ctx.fillText(s, px, py + 5); ctx.globalAlpha = 1; }
function hint() {
  const mob = B.mob || B.land || matchMedia('(pointer: coarse)').matches, s = mob ? '밀면 그쪽으로 달려요' : '방향키를 누르면 출발해요', bot = B.y + B.h, y = mob && !B.land ? Math.min(bot + (cv.clientHeight - 74 - bot) / 2, bot + 60) : B.y + B.h * .72; ctx.font = `${mob ? 20 : 25}px "Do Hyeon", sans-serif`; const w = ctx.measureText(s).width + 36, x = B.x + B.s / 2;
  ctx.fillStyle = '#f4f1e8'; ctx.beginPath(); ctx.roundRect(x - w / 2, y - 21, w, 40, 5); ctx.fill(); ctx.fillStyle = L.c; ctx.fillRect(x - w / 2, y + 14, w, 5); ctx.fillStyle = '#20222c'; ctx.fillText(s, x, y + 5);
  if (!mob) return; const u = (G.t * .55) % 1, D = DIRS[[0, 2, 1, 3][Math.floor(G.t * .55) % 4]], e = u < .55 ? 1 - (1 - u / .55) ** 3 : 1, a = u < .1 ? u * 10 : clamp((.8 - u) * 6), cx = x - D[0] * 34, cy = B.y + B.h * .62 - D[1] * 34, r = 17; if (a <= 0) return; // 손가락이 미는 시늉
  ctx.globalAlpha = a * .5; const g = ctx.createLinearGradient(cx, cy, cx + D[0] * 80 * e + .1, cy + D[1] * 80 * e + .1); g.addColorStop(0, 'rgba(255,240,205,0)'); g.addColorStop(1, 'rgba(255,240,205,1)'); ctx.strokeStyle = g; ctx.lineWidth = r * 1.7; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + D[0] * 80 * e, cy + D[1] * 80 * e); ctx.stroke();
  ctx.globalAlpha = a; ctx.fillStyle = '#fff6e0'; ctx.beginPath(); ctx.arc(cx + D[0] * 80 * e, cy + D[1] * 80 * e, r, 0, 7); ctx.fill(); ctx.strokeStyle = 'rgba(32,34,44,.55)'; ctx.lineWidth = 2; ctx.stroke(); ctx.globalAlpha = 1;
}
function stop(g, L) { g.save(); g.translate(.32, 0); g.fillStyle = '#d9d5ca'; g.fillRect(-.025, -.3, .05, .62); g.fillStyle = '#fbf8ef'; g.beginPath(); g.roundRect(-.13, -.5, .26, .22, .04); g.fill(); g.fillStyle = L.c; g.fillRect(-.13, -.35, .26, .06); g.restore(); }
function tongue(g, a) { const f = food || gold; if (!f || G.dead) return; const k = Math.max(0, Math.sin(G.t * 5)) * .34; if (k < .05) return; g.save(); g.rotate(a); g.strokeStyle = '#e4574a'; g.lineWidth = .07; g.lineCap = 'round'; g.beginPath(); g.moveTo(.45, 0); g.lineTo(.5 + k, 0); g.lineTo(.62 + k, -.09); g.moveTo(.5 + k, 0); g.lineTo(.62 + k, .09); g.stroke(); g.restore(); }
function depot(g, L) { const [x, y] = L.depot; g.save(); g.translate(x, y); g.fillStyle = '#4c4f63'; g.fillRect(-.04, -.1, 1.08, 1.12); g.fillStyle = G.gate ? '#fff0c0' : '#272a3d'; g.beginPath(); g.roundRect(.1, .12, .8, .82, [.3, .3, 0, 0]); g.fill(); if (!G.gate) { g.strokeStyle = '#6d718a'; g.lineWidth = .05; for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(.1, .32 + i * .17); g.lineTo(.9, .32 + i * .17); g.stroke(); } } g.fillStyle = L.c; g.fillRect(-.04, -.18, 1.08, .16); g.restore(); }

/* ---------- 글자 ---------- */
function hud() {
  $('#score').textContent = G.score.toLocaleString('ko-KR'); $('#best').textContent = best.toLocaleString('ko-KR'); $('#ln-no').textContent = L.need ? G.line + 1 : '순'; $('#ln-name').textContent = L.name;
  const n = L.need || 10, on = L.need ? Math.min(G.got, n) : G.got % 10; $('#route').innerHTML = Array.from({ length: n }, (_, i) => `<li class="${i < on ? 'on' : i === on ? 'now' : ''}${L.need && i === n - 1 ? ' end' : ''}"></li>`).join(''); $('#route').setAttribute('aria-label', L.need ? `손님 ${n}명 가운데 ${on}명 승차` : `손님 ${G.got}명 승차`);
}
function card(tag, title, body, acts) { $('#c-tag').textContent = tag; $('#c-title').textContent = title; $('#c-body').textContent = body; const box = $('#c-acts'); box.replaceChildren(); acts.forEach(([t, fn, go]) => { const b = document.createElement('button'); b.className = 'k-btn' + (go ? ' k-btn--go' : ''); b.textContent = t; b.onclick = fn; box.append(b); }); $('#card').hidden = false; G.cardT = G.t; box.firstChild.focus({ preventScroll: true }); }
function hideCard() { $('#card').hidden = true; }
function openSheet() {
  const box = $('#lines'); box.replaceChildren(); LINES.forEach((X, i) => { const b = document.createElement('button'); b.style.setProperty('--c', X.c); b.disabled = i >= opt.open; b.innerHTML = `<i>${X.need ? i + 1 : '순'}</i><span>${X.name}</span><small>${i >= opt.open ? '앞 노선을 마치면 열려요' : X.need ? `손님 ${X.need}명` : '끝없이 달리기'}</small>`; b.onclick = () => { closeSheet(); startLine(i); }; box.append(b); });
  const mk = (el, items, cur, fn) => { el.replaceChildren(); items.forEach((t, i) => { const b = document.createElement('button'); b.className = 'k-btn' + (cur() === i ? ' is-on' : ''); b.textContent = t; b.onclick = () => { fn(i); openSheet(); }; el.append(b); }); };
  mk($('#speeds'), SPEEDS.map((s) => s[0]), () => opt.speed, (i) => { opt.speed = i; localStorage.setItem('wl_snake_speed', i); });
  mk($('#walls'), ['막혀 있음', '반대편으로 통과'], () => opt.wrap, (i) => { opt.wrap = i; localStorage.setItem('wl_snake_wrap', i); if (G.mode === 'run') startLine(G.line); else repaint(); });
  mk($('#pads'), ['숨기기', '보이기'], () => opt.pad, (i) => { opt.pad = i; localStorage.setItem('wl_snake_pad', i); const v = { w: cv.clientWidth, h: cv.clientHeight }; layout(v.w, v.h); });
  $('#sheet').hidden = false;
}
function closeSheet() { $('#sheet').hidden = true; }

/* ---------- 입력 ---------- */
const KEYS = { ArrowUp: [0, -1], w: [0, -1], ArrowDown: [0, 1], s: [0, 1], ArrowLeft: [-1, 0], a: [-1, 0], ArrowRight: [1, 0], d: [1, 0] };
addEventListener('keydown', (e) => { const k = KEYS[e.key]; if (e.key === 'Escape' || e.key === 'p') { if ($('#sheet').hidden) openSheet(); else closeSheet(); return; } if (!k) return; audio.ensure(); e.preventDefault(); if (!e.repeat && !again(...k)) turn(...k); });
$$('#pad button').forEach((b) => { const d = b.dataset.d.split(',').map(Number); b.addEventListener('pointerdown', (e) => { e.preventDefault(); audio.ensure(); if (!again(...d)) turn(...d); b.classList.add('hit'); setTimeout(() => b.classList.remove('hit'), 120); haptic(6); }); b.addEventListener('click', (e) => { if (e.detail === 0) turn(...d); }); });
let sw = null; // 손을 떼지 않고 이어서 밀어도 방향이 바뀐다
cv.addEventListener('pointerdown', (e) => { audio.ensure(); sw = [e.clientX, e.clientY]; sw.far = false; });
addEventListener('pointermove', (e) => { if (!sw) return; const dx = e.clientX - sw[0], dy = e.clientY - sw[1]; if (Math.hypot(dx, dy) < 16) return; const d = Math.abs(dx) > Math.abs(dy) ? [Math.sign(dx), 0] : [0, Math.sign(dy)]; if (!sw.far && !again(...d)) turn(...d); else if (sw.far) turn(...d); sw = [e.clientX, e.clientY]; sw.far = true; });
addEventListener('pointerup', (e) => { if (sw && !sw.far) tap(e.clientX, e.clientY); sw = null; }); addEventListener('pointercancel', () => { sw = null; });
$('#b-lines').onclick = () => { audio.ensure(); openSheet(); $('#b-close').focus({ preventScroll: true }); }; $('#b-close').onclick = closeSheet; audio.bindMute($('#b-mute'));

startLine(0); loop({ hz: 120, step, render });
window.__lab = { G, opt, start: startLine, state: () => ({ mode: G.mode, score: G.score, line: G.line, gate: G.gate, len: cars.length, got: G.got, W, H, head: [mx(seq[0][0]), my(seq[0][1])], dir, food: food && [food.x, food.y], depot: L.depot, body: seq.slice(0, cars.length).map(([x, y]) => key(mx(x), my(y))), lit: lit.length, homes: city.wins.filter((w) => !w.out).length }), blocked, B, tap,
  /** 점검용: 손님 n명을 태운 채로 시작한다 */
  fill(n) { for (let i = 0; i < n; i++) cars.push(COATS[i % COATS.length]); while (seq.length < cars.length + 4) { const q = seq[seq.length - 1]; seq.push([q[0] - 1, q[1]]); } G.got = n; G.gate = !!L.need && n >= L.need; lightHomes(G.gate ? 1 : Math.min(.99, n / (L.need || 30))); hud(); } };
