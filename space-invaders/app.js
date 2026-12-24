import { loop, fitCanvas, audio, reduced, haptic, $, clamp, lerp, damp } from '../lib/kit.js';
import { fx } from '../lib/fx.js';
import { bug, BUG, setSprite, luna, frog, ell, lotus, HOURS, scene, lotusLeaf, canvas } from './art.js';

const cv = $('#cv'), ctx = cv.getContext('2d'), lab = window.WonderLab, ko = (n) => Math.round(n).toLocaleString('ko-KR'), T = Math.PI * 2, rnd = (a, b) => a + Math.random() * (b - a);
const H = 720, FY = 646, WATER = 578, LINE = 588; let W = 800, Y0 = 0, F = { x: 0, y: 0, s: 1 }, vw = 0, vh = 0, dpr = 1, bg = null, old = null, fade = 0, leafSrc = [];
/* 모양표: k 풍뎅이, b 나방, m 모기 */
const WAVES = [
  ['.bbbbb.', 'mmmmmmm', 'mmmmmmm'], ['.k.k.k.', 'bbbbbbb', 'mmmmmmm', '.mmmmm.'], ['kk...kk', 'bbb.bbb', '.mbmbm.', 'mmmmmmm'],
  ['..kkk..', '.bkkkb.', 'bbbbbbb', 'mmmmmmm', 'm.m.m.m'], ['k.k.k.k', 'bkbkbkb', 'bbbbbbb', 'mmmmmmm', 'mmmmmmm']
];
const PTS = { m: 10, b: 20, k: 30 }, NAME = { yellow: '꿰뚫는 혀', green: '재빠른 혀', pink: '연잎이 되살아났어요' };
const G = { mode: 'demo', wave: 1, lap: 0, score: 0, lives: 3, streak: 0, dir: 1, gx: 0, gy: 0, ty: 0, total: 1, t: 0, waveT: 0, power: null, pt: 0, shake: 0, slow: 1, newBest: false, fireT: 3, flyT: 9, diveT: 5, beat: 0, eaten: 0, stop: 0, warm: 0, cardT: 0, overT: 0, bar: 0 };
const me = { x: 400, tx: 400, v: 0, open: 0, blink: 0, bt: 2, puff: 0, hurt: 0, safe: 0, sink: 0, squash: 0, hop: 0 };
/* 이어 잡을 때마다 물 위로 하나씩 올라와 화음을 보태는 개구리들 */
const choir = [[.13, 0, .56], [.87, 7, .5], [.31, 15, .46], [.69, 22, .42]].map(([u, n, k], i) => ({ u, n, k, i, up: 0, on: false, puff: 0, gone: 0 }));
let bugs = [], shots = [], leaves = [], bits = [], pops = [], rings = [], flies = [], glow = null, tongue = null, boss = null;
const saved = (() => { const v = +lab?.load?.()?.['space-invaders']?.best?.score; return { best: Number.isFinite(v) && v > 0 ? v : 0 }; })();
const mult = () => Math.min(5, 1 + Math.floor(G.streak / 5));

/* ═════ 소리 ═════ */
const pan = (x) => clamp((x / W - .5) * 1.3, -.8, .8), quiet = () => G.mode === 'demo';
const SC = [0, 3, 5, 7, 10], note = (i) => 294 * 2 ** ((SC[i % 5] + 12 * Math.floor(i / 5)) / 12);
const sfx = {
  lick(x) { if (quiet()) return; audio.tone({ freq: 210, slideTo: 520, dur: .09, gain: .13, type: 'triangle', pan: pan(x) }); audio.noise({ dur: .07, gain: .08, freq: 1500, slideTo: 3200, pan: pan(x) }); },
  snap(x, n) { if (quiet()) return; audio.noise({ dur: .035, gain: .24, freq: 1900, pan: pan(x) }); audio.tone({ freq: note(Math.min(14, n)), dur: .2, gain: .13, send: .2, pan: pan(x) }); },
  clank(x) { if (quiet()) return; audio.tone({ freq: 840, dur: .09, gain: .1, pan: pan(x) }); audio.tone({ freq: 1270, dur: .06, gain: .06, pan: pan(x) }); },
  gulp(x) { if (quiet()) return; audio.tone({ freq: 240, slideTo: 95, dur: .1, gain: .16, pan: pan(x) }); audio.tone({ freq: 120, slideTo: 210, at: audio.now + .09, dur: .06, gain: .1 }); },
  croak(k, g = .13) { if (quiet()) return; for (let i = 0; i < 5; i++) audio.tone({ freq: 96 * k, type: 'sawtooth', at: audio.now + i * .026, dur: .022, gain: g, cutoff: 620, send: .1 }); },
  sing(c, root) { const f = 147 * 2 ** ((c.n + root) / 12), p = pan(c.u * W); audio.tone({ freq: f * .82, slideTo: f, type: 'sawtooth', dur: .13, attack: .014, gain: .034, cutoff: 820 + c.i * 240, send: .22, pan: p }); audio.tone({ freq: f * 2, type: 'sine', dur: .1, attack: .02, gain: .02, pan: p }); },
  plop(x, i = 0) { audio.tone({ freq: 300 + i * 40, slideTo: 760 + i * 60, at: audio.now + i * .07, dur: .06, gain: .06, pan: pan(x) }); audio.noise({ at: audio.now + i * .07, dur: .06, gain: .04, freq: 1300, pan: pan(x) }); },
  buzz() { [0, 0, 3, 0, 5, 3, 0].forEach((n, i) => audio.tone({ freq: note(n + 5), type: 'sawtooth', at: audio.now + .75 + i * .15, dur: .11, attack: .02, gain: .02, cutoff: 2200, pan: Math.sin(i * 2) * .6 })); },
  spit(x) { if (quiet()) return; audio.tone({ freq: 1500, slideTo: 700, dur: .12, gain: .03, pan: pan(x) }); },
  leaf(x) { if (quiet()) return; audio.noise({ dur: .08, gain: .13, freq: 1100, pan: pan(x) }); },
  splash() { audio.noise({ dur: .5, gain: .4, freq: 900, slideTo: 260, q: .5, send: .2 }); [420, 330, 270].forEach((f, i) => audio.tone({ freq: f, slideTo: f * 1.5, at: audio.now + .15 + i * .09, dur: .07, gain: .1 })); },
  glow() { if (quiet()) return; [0, 2, 4, 7].forEach((n, i) => audio.tone({ freq: note(n + 5), at: audio.now + i * .06, dur: .4, gain: .08, send: .5 })); },
  clear() { [0, 2, 3, 5, 7].forEach((n, i) => { audio.tone({ freq: note(n), at: audio.now + i * .12, dur: .45, gain: .12, type: 'triangle', send: .4 }); }); sfx.croak(1.4); }
};
let cricket = 0;
function night(dt) { if (!audio.ctx || quiet() || G.mode === 'pause') return; if ((cricket -= dt) < 0) { cricket = rnd(.5, 1.3); const p = rnd(-.8, .8), f = rnd(3900, 4500); for (let i = 0; i < 4; i++) audio.tone({ freq: f, at: audio.now + i * .045, dur: .025, gain: .007, pan: p }); } }

/* ═════ 자리 ═════ */
fitCanvas(cv, { onResize(w, h, d) {
  [vw, vh, dpr] = [w, h, d]; const land = w > h && h < 500, mob = w <= 760 || land, bot = land ? 30 : mob ? 66 : 0, top = land ? 28 : mob ? 40 : 0, ah = h - bot - top, s = land ? ah / 580 : mob && h > w ? clamp(w / 430, Math.min(ah / H, w / 372), ah / 600) : Math.min(ah / H, w / 372); const ow = W; W = clamp(w / s, 372, 860); F = { s, x: (w - W * s) / 2, y: top + ah - H * s }; Y0 = Math.max(0, H - ah / s); document.documentElement.style.setProperty('--frog', `${Math.round(h - F.y - (FY - 66) * s)}px`);
  const k = W / ow; me.x *= k; me.tx *= k; setSprite(Math.min(3, s * d)); leafSrc = [1, 2, 3, 4].map((i) => lotusLeaf(Math.min(3, s * d), i)); bg = scene(HOURS[Math.min(5, G.wave - 1)], w, h, d, F.y + WATER * s); makeLeaves(); if (bugs.length) { const g = grid(); bugs.forEach((b) => { b.hx = g.x(b.c); b.hy = g.y(b.r); }); }
} });
const grid = () => { const n = 7, gap = W < 520 ? 47 : 62, x0 = W / 2 - (n - 1) / 2 * gap; return { gap, x: (c) => x0 + c * gap, y: (r) => Y0 + 82 + r * (W < 520 ? 43 : 46) }; };
/* 좁은 화면에서는 벽에 자주 닿으므로 그만큼 조금씩 내려온다 */
const fall = () => clamp(17 * ((W - 6 * grid().gap - 52) / 184) * ((480 - Y0) / 480), 5, 17);
function makeLeaves() { const n = W < 520 ? 3 : 4; leaves = Array.from({ length: n }, (_, i) => { const src = leafSrc[i], c = canvas(src.width, src.height); c.getContext('2d').drawImage(src, 0, 0); return { x: W * (i + .5) / n, y: 520, cv: c, src, sway: i * 1.7, hp: 1, kick: 0, grid: new Uint8Array(20 * 12).fill(1) }; }); leaves.forEach((l) => { const d = l.cv.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, l.cv.width, l.cv.height).data; for (let y = 0; y < 12; y++) for (let x = 0; x < 20; x++) l.grid[y * 20 + x] = d[(Math.floor((y + .5) / 12 * l.cv.height) * l.cv.width + Math.floor((x + .5) / 20 * l.cv.width)) * 4 + 3] > 40 ? 1 : 0; }); }
function bite(l, X, Y, r = 9) { // 연잎에 구멍
  const px = X - l.x + 52, py = Y - l.y + 33, s = l.cv.width / 104, x = l.cv.getContext('2d'); x.save(); x.globalCompositeOperation = 'destination-out'; x.scale(s, s); x.beginPath(); for (let i = 0; i < 9; i++) { const a = i / 9 * T, q = r * rnd(.75, 1.25); x.lineTo(px + Math.cos(a) * q, py + Math.sin(a) * q); } x.fill(); x.restore();
  for (let y = 0; y < 12; y++) for (let i = 0; i < 20; i++) if (Math.hypot((i + .5) * 5.2 - px, (y + .5) * 5.5 - py) < r) l.grid[y * 20 + i] = 0; l.kick = 1; sfx.leaf(X); for (let i = 0; i < 4; i++) bit(X, Y, '#8cc873', .5);
}
const onLeaf = (X, Y) => leaves.find((l) => { const i = Math.floor((X - l.x + 52) / 5.2), j = Math.floor((Y - l.y + 33) / 5.5); return i >= 0 && i < 20 && j >= 0 && j < 12 && l.grid[j * 20 + i]; });

/* ═════ 물결 ═════ */
function wave(n) {
  G.wave = n; G.waveT = 0; G.dir = 1; G.gx = G.gy = G.ty = 0; shots = []; tongue = null; glow = null; boss = null; bugs = []; G.fireT = 2.6; G.flyT = rnd(7, 11); G.diveT = 5;
  const P = HOURS[Math.min(5, n - 1)]; old = bg; fade = 1; bg = scene(P, vw, vh, dpr, F.y + WATER * F.s); $('#hour').textContent = P.n; $('#live').textContent = P.n;
  if (n === 6) { boss = { x: W / 2, y: Y0 - 120, t: 0, hp: 5 + G.lap, max: 5 + G.lap, flap: 0, hurt: 0, spit: 3, call: 7, k: W < 520 ? .78 : 1, spots: [[-86, -34], [86, -34], [-54, 6], [54, 6]].map(([x, y]) => ({ x, y, hp: 3, hit: 0 })) }; G.total = 1; return; }
  const g = grid(), M = WAVES[n - 1]; M.forEach((row, r) => [...row].forEach((k, c) => { if (k === '.') return; const side = (r + c) & 1 ? 1 : -1; bugs.push({ k, r, c, hx: g.x(c), hy: g.y(r), x: W / 2 + side * (W / 2 + 60), y: -40, side, hp: k === 'k' ? 2 : 1, t: -(r * .16 + c * .07), f: Math.random() * 3, in: 0, a: 0, hit: 0, st: 'in' }); })); G.total = bugs.length;
}
function start(w = 1) { audio.ensure(); mood('play'); Object.assign(G, { mode: 'play', score: 0, lives: 3, streak: 0, lap: 0, power: null, pt: 0, newBest: false, eaten: 0, slow: 1 }); me.sink = me.hurt = 0; me.safe = 1; bits = []; pops = []; $('#card').hidden = true; choir.forEach((c) => { c.on = false; c.up = 0; }); me.hop = 1; makeLeaves(); wave(w); hud(); sfx.croak(1); sfx.plop(me.x); if (w === 1) pops.push({ x: W / 2, y: 430, s: '모기가 물가까지 못 오게 해 주세요', t: -.6, big: 1 }); }
const mood = (m) => { document.body.dataset.mode = m; };
function demo() { G.mode = 'demo'; mood('demo'); Object.assign(G, { score: 0, lives: 3, streak: 0, lap: 0 }); wave(3); bugs = bugs.filter((b) => b.r < 2); bugs.forEach((b) => { b.t = 9; b.st = 'form'; b.in = 1; b.x = b.hx; b.y = b.hy; }); }
function card(t, body, acts) { $('#c-title').textContent = t; $('#c-body').textContent = body; $('#c-acts').replaceChildren(...acts.map(([s, f, go]) => { const b = document.createElement('button'); b.className = 'k-btn' + (go ? ' k-btn--go' : ''); b.textContent = s; b.onclick = f; return b; })); $('#card').hidden = false; G.cardT = performance.now(); }
const intro = () => card('여름밤 개구리', matchMedia('(pointer: coarse)').matches ? '좌우로 끌면 혀가 저절로 나가요.' : '마우스나 ← → 로 움직이고, 누르면 혀를 내밀어요.', [['연못으로', () => start(), 1]]);
function pause() { if (G.mode === 'pause') return resume(); if (G.mode !== 'play') return; G.mode = 'pause'; mood('pause'); label('계속'); card('잠깐 쉬어요', '모기들도 기다리고 있어요.', [['계속하기', resume, 1], ['처음부터', () => { label('멈춤'); start(); }]]); }
function resume() { if (G.mode !== 'pause') return; G.mode = 'play'; mood('play'); label('멈춤'); $('#card').hidden = true; }
const label = (t) => { $('#b-pause span').textContent = t; $('#b-pause').setAttribute('aria-label', t === '멈춤' ? '잠깐 멈춤' : '계속하기'); };
const hud = () => { $('#score').textContent = ko(G.score); $('#mult').textContent = mult() > 1 ? `${mult()}배` : ''; $('#lives').innerHTML = [0, 1, 2].map((i) => lotus(i >= G.lives)).join(''); $('#lives').setAttribute('aria-label', `남은 기회 ${G.lives}`); };
const share = () => lab?.share({ title: '여름밤 개구리', text: `여름밤 개구리로 ${HOURS[Math.min(5, G.wave - 1)].n}까지, 벌레 ${G.eaten}마리를 잡고 ${ko(G.score)}점을 냈어요.` });
function record() { G.newBest = G.score > saved.best; if (G.newBest) saved.best = G.score; if (G.score) lab?.record({ score: G.score, wave: G.wave }, (p, q) => q.score > (+p.score || 0)); }
function over(why) {
  if (G.mode !== 'play') return; G.mode = 'over'; G.overT = 0; mood('over'); tongue = null; record(); hush(); sfx.buzz(); me.tx = me.x = clamp(me.x, 60, W - 60); haptic([40, 60, 40]); [7, 5, 3, 0].forEach((n, i) => audio.tone({ freq: note(n) / 2, at: audio.now + .3 + i * .18, dur: .4, gain: .13, type: 'triangle', send: .3 }));
  const w = G.wave; setTimeout(() => { if (G.mode === 'over') card(why, `${HOURS[Math.min(5, w - 1)].n}까지, ${G.eaten}마리를 잡고 ${ko(G.score)}점.\n${G.newBest ? '지금까지 가장 높은 점수예요.' : `가장 높은 점수는 ${ko(saved.best)}점이에요.`}`, [['다시 하기', () => start(), 1], ...(w > 1 ? [[`${HOURS[Math.min(5, w - 1)].n}부터`, () => start(w)]] : []), ['공유', share]]); }, 1250);
}
function clearWave() { G.mode = 'clear'; me.hop = 1; G.warm = 1; choir.forEach((c, i) => { c.on = true; c.hop = -i * .12; setTimeout(() => { c.puff = 1; if (G.mode === 'clear') sfx.sing(c, 5); }, 260 + i * 130); }); G.waveT = 0; shots.forEach((s) => ring(s.x, s.y, '#fff3c0', 14)); shots = []; sfx.clear(); haptic([15, 30, 15]); const n = G.lives * 100 + G.wave * 100; G.score += n; pops.push({ x: W / 2, y: 330, s: `조용해졌어요  +${ko(n)}`, t: 0, big: 1 }); hud(); }
function dawn() { G.mode = 'win'; mood('win'); record(); sfx.clear(); choir.forEach((c) => { c.on = true; }); fx.cheer({ kind: 'petal', colors: ['#fff3c0', '#f6a9b4', '#ffe3e3', '#a8f59a'], n: 90, sound: false }); setTimeout(() => { if (G.mode === 'win') card('날이 밝았어요', `${G.eaten}마리를 잡고 ${ko(G.score)}점.${G.newBest ? ' 지금까지 가장 높은 점수예요.' : ''}\n이튿날 밤은 벌레들이 더 서둘러요. 점수는 이어져요.`, [['이튿날 밤', () => { $('#card').hidden = true; mood('play'); G.lap++; G.lives = Math.min(3, G.lives + 1); G.mode = 'play'; makeLeaves(); wave(1); hud(); }, 1], ['공유', share]]); }, 2800); }

/* ═════ 혀 ═════ */
const FASTER = () => (G.power === 'green' ? 1.75 : 1), upV = () => 1500 * FASTER();
function lick() { if (tongue || me.sink > 0 || me.hop > .75 || !['play', 'demo'].includes(G.mode)) return false; tongue = { x: me.x, y: FY - 34, up: true, held: [], pierce: G.power === 'yellow', hit: false }; me.open = 1; me.squash = 1; sfx.lick(me.x); return true; }
function aimed() { // 지금 내밀면 닿을 벌레가 있는가
  if (boss && !boss.dead) return boss.y > Y0 && targets().some((p) => Math.abs(p.x - me.x) < p.r * .8); const reach = (b) => { const t = (FY - 34 - b.y) / upV(); return Math.abs(b.x + (b.vx || 0) * t - me.x) < (b.k === 'b' ? 14 : 12) && b.y > Y0 + 8; }; return bugs.some(reach) || (glow && reach({ ...glow, vx: glow.v, k: 'b' }));
}
const targets = () => { if (!boss) return []; const w = lerp(.42, 1, boss.flap) * boss.k, a = boss.spots.filter((s) => s.hp > 0).map((s) => ({ s, x: boss.x + s.x * w, y: boss.y + s.y * boss.k, r: 17 })); a.push({ body: 1, x: boss.x, y: boss.y + 20 * boss.k, r: 17 }); return a; };
function stepTongue(dt) {
  const t = tongue; if (!t) return;
  if (t.up) {
    const y0 = t.y; t.y -= upV() * dt;
    for (const b of bugs) { if (b.st === 'held' || b.y < Y0) continue; if (Math.abs(b.x - t.x) < (W < 520 ? 23 : 20) && b.y > t.y - 16 && b.y < y0 + 10) { strike(b, t); if (!t.up) break; } }
    if (t.up && glow && Math.abs(glow.x - t.x) < 24 && glow.y > t.y - 14 && glow.y < y0 + 12) { take(glow); glow = null; t.hit = true; t.up = false; }
    if (t.up && boss && !boss.dead) for (const p of targets()) if (Math.abs(p.x - t.x) < p.r + 4 && p.y > t.y - 12 && p.y < y0 + 10) { hitBoss(p, t); break; }
    if (t.up && t.y < Y0 + 4) { t.up = false; if (!t.hit) { if (G.streak >= 5) pops.push({ x: t.x, y: Y0 + 40, s: '빗나갔어요', t: 0 }); miss(); } }
  } else { t.y += 2300 * FASTER() * dt; t.x = damp(t.x, me.x, 16, dt); t.held.forEach((b, i) => { b.x = t.x + (i % 2 ? 7 : -7) * Math.min(1, i); b.y = t.y - 4 + i * 11; b.a += dt * 9; }); if (t.y >= FY - 34) { if (t.held.length) { me.puff = 1; me.squash = -.8; sfx.gulp(me.x); if (t.held.length > 1) { const n = t.held.length * t.held.length * 20; score(n, me.x, FY - 90, `${t.held.length}마리 한입에 +${n}`); ring(me.x, FY - 40, '#ffe37a', 70); G.stop = .05; } bugs = bugs.filter((b) => b.st !== 'held'); } tongue = null; } }
}
/* 이어 잡기: 다섯 마리마다 한 마리씩 합창에 낀다. 빗나가면 모두 물속으로 */
function chain() {
  G.streak++; const m = mult(); if (quiet() || m <= (G.top || 1)) return; G.top = m; const c = choir[m - 2]; c.on = true; c.puff = 1; sfx.plop(c.u * W); ring(c.u * W, WATER + 26, '#cfeef0', 50); G.warm = Math.max(G.warm, .4 + m * .12); haptic([10, 20, 10]); fx.bump($('#mult'), 1.5);
  pops = pops.filter((p) => !p.big); pops.push({ x: W / 2, y: 400, s: m === 5 ? '온 연못이 함께 불러요, 5배' : `한 마리가 따라 불러요, ${m}배`, t: 0, big: 1 }); if (m === 5) { [0, 3, 5, 7, 10, 12].forEach((n, i) => audio.tone({ freq: 294 * 2 ** (n / 12), type: 'triangle', at: audio.now + i * .05, dur: .5, gain: .07, send: .4 })); for (let i = 0; i < 40; i++) bit(rnd(20, W - 20), rnd(420, 640), '#e8ff9c', 1.2); }
}
function hush() { let i = 0; for (const c of choir) if (c.on) { c.on = false; ring(c.u * W, WATER + 26, '#cfeef0', 36); if (!quiet()) sfx.plop(c.u * W, i++); } G.top = 1; }
function miss() { if (G.streak >= 5) hush(); G.streak = 0; hud(); }
function strike(b, t) {
  t.hit = true; b.hp--; b.hit = 1; ring(b.x, b.y, '#fff3c0', 20);
  if (b.hp > 0) { sfx.clank(b.x); for (let i = 0; i < 6; i++) bit(b.x, b.y, '#7fd6a6', 1); G.shake = Math.max(G.shake, .25); if (!t.pierce) t.up = false; return; }
  b.st = 'held'; t.held.push(b); chain(); G.eaten++; if (!quiet()) G.stop = Math.max(G.stop, .03); if (!quiet()) haptic(8); sfx.snap(b.x, Math.min(14, G.streak)); for (let i = 0; i < 7; i++) bit(b.x, b.y, { m: '#e8edf2', b: '#f2cd8c', k: '#7fd6a6' }[b.k], 1); score(PTS[b.k] * mult(), b.x, b.y); if (!t.pierce || t.held.length >= 4) t.up = false;
}
function hitBoss(p, t) {
  t.hit = true; t.up = false; boss.hurt = 1; const open = boss.spots.some((s) => s.hp > 0); if (p.s) { p.s.hp--; p.s.hit = 1; chain(); G.stop = .05; score(40 * mult(), p.x, p.y, p.s.hp ? '' : '무늬가 졌어요'); sfx.snap(p.x, Math.min(14, G.streak)); for (let i = 0; i < 14; i++) bit(p.x, p.y, i & 1 ? '#f7e6a0' : '#c5ecc4', 1.5); G.shake = .4; haptic(15); if (!p.s.hp) { ring(p.x, p.y, '#fff3c0', 60); boss.spit = Math.max(boss.spit, .9); } }
  else if (open) { sfx.clank(p.x); if (boss.tip !== G.wave) { boss.tip = G.wave; pops.push({ x: boss.x, y: boss.y + 80, s: '날개 무늬를 먼저', t: 0 }); } }
  else { boss.hp--; chain(); G.stop = .06; score(100 * mult(), p.x, p.y); sfx.snap(p.x, 12); G.shake = .6; haptic(20); for (let i = 0; i < 20; i++) bit(p.x, p.y, '#fff6d8', 1.8); if (boss.hp <= 0) { boss.dead = true; boss.t = 0; shots = []; bugs.forEach((b) => { b.st = 'flee'; }); score(2000, boss.x, boss.y, '달나방이 달로 돌아가요 +2,000'); G.slow = reduced() ? 1 : .4; dawn(); } }
}
function score(n, x, y, s) { if (quiet()) return; G.score += n; if (s !== '') pops.push({ x: clamp(x, 60, W - 60), y, s: s || `+${n}`, t: 0, big: !!s }); hud(); }
function take(g) { sfx.glow(); if (!quiet()) haptic(20); chain(); score(50 * mult(), g.x, g.y - 20, NAME[g.c]); for (let i = 0; i < 24; i++) bit(g.x, g.y, GLOW[g.c], 1.4); if (g.c === 'pink') makeLeaves(); else { G.power = g.c; G.pt = 9; } }
const GLOW = { yellow: '#ffe37a', green: '#a8f59a', pink: '#ffb3c4' };
const bit = (x, y, c, p) => { if (bits.length < 220) { const a = Math.random() * T, v = rnd(30, 150) * p; bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, c, t: 0, l: rnd(.3, .8), r: rnd(1.2, 3.2) }); } };
const ring = (x, y, c, r) => rings.push({ x, y, c, r, t: 0 });

/* ═════ 한 걸음 ═════ */
function hurt() {
  if (me.safe > 0 || me.sink > 0 || G.mode !== 'play') return; G.lives--; me.sink = 1.5; tongue = null; bugs = bugs.filter((b) => b.st !== 'held'); hush(); G.streak = 0; G.shake = .9; G.slow = reduced() ? 1 : .35; haptic(50); sfx.splash(); for (let i = 0; i < 26; i++) { const a = -Math.PI / 2 + rnd(-.8, .8), v = rnd(120, 330); bits.push({ x: me.x + rnd(-14, 14), y: FY - 6, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: 620, c: '#cfeef0', t: 0, l: 1, r: rnd(1.5, 3.6) }); } ring(me.x, FY + 2, '#cfeef0', 80); shots = shots.filter((s) => s.y < 380); hud(); if (G.lives <= 0) over('개구리가 지쳤어요');
}
function shoot(x, y, vx, vy, k) { shots.push({ x, y, vx, vy, k, t: Math.random() * 6 }); sfx.spit(x); }
function stepBugs(dt) {
  const live = bugs.filter((b) => b.st !== 'held'), left = live.length / G.total, hard = 1 + G.lap * .25 + (G.wave - 1) * .08, formed = live.filter((b) => b.st === 'form' || b.st === 'dive');
  if (!boss) { const sp = (26 + (1 - left) ** 1.6 * 118) * hard; if (G.waveT > 1.5) G.gx += G.dir * sp * dt; let mn = 1e9, mx = -1e9; for (const b of live) { mn = Math.min(mn, b.hx); mx = Math.max(mx, b.hx); } if (live.length && ((G.dir > 0 && mx + G.gx > W - 26) || (G.dir < 0 && mn + G.gx < 26))) { G.dir *= -1; G.ty += fall(); } G.vx = G.waveT > 1.5 ? G.dir * sp : 0; G.gy = damp(G.gy, G.ty, 5, dt);
    if (G.mode === 'play' && live.length && (G.beat -= dt) <= 0) { G.beat = lerp(.26, .82, left); G.bk = ((G.bk || 0) + 1) % 4; if (!G.bk) G.bar++; const root = [0, 3, 5, 0][G.bar % 4]; sfx.croak([.8, .72, .64, .72][G.bk], .055); for (const c of choir) if (c.on && (c.i < 2 ? (G.bk + c.i) % 2 === 0 : G.bk % 2 === (c.i & 1))) { c.puff = 1; sfx.sing(c, root); } } }
  for (const b of live) {
    b.f += dt * (b.k === 'b' ? 13 : 24); b.hit = Math.max(0, b.hit - dt * 5); b.t += dt; const X = b.hx + G.gx, Y = b.hy + G.gy + Math.sin(G.t * 2.2 + b.c) * 3, px = b.x;
    if (b.st === 'in') { const k = clamp(b.t / 1.35), e = k * k * (3 - 2 * k), sx = W / 2 + b.side * (W / 2 + 60), cx = W / 2 - b.side * W * .34; if (b.t > 0) { const u = 1 - e; b.x = u * u * u * sx + 3 * u * u * e * cx + 3 * u * e * e * (X - b.side * 60) + e * e * e * X; b.y = u * u * u * 60 + 3 * u * u * e * 470 + 3 * u * e * e * 350 + e * e * e * Y; b.a = (1 - e) * b.side * -.9; } if (k >= 1) b.st = 'form'; }
    else if (b.st === 'form') { b.x = X; b.y = Y; b.a = damp(b.a, 0, 8, dt); b.vx = G.vx; }
    else if (b.st === 'dive') { b.d += dt; if (!b.back) { b.y += (150 + b.d * 90) * hard ** .5 * dt; b.x = clamp(b.x + Math.cos(b.d * 2.7 + b.side) * 210 * dt + Math.sign(me.x - b.x) * 34 * dt, 20, W - 20); b.a = Math.cos(b.d * 2.7 + b.side) * -.5; if (!b.shot && b.y > 300) { b.shot = 1; if (G.mode === 'play') shoot(b.x, b.y + 14, 0, 170, 'dust'); } if (Math.hypot(b.x - me.x, b.y - (FY - 24)) < 30) { hurt(); b.back = 1; } if (b.y > H + 30) { b.y = Y0 - 30; b.back = 1; } } else { b.x = damp(b.x, X, 3, dt); b.y = damp(b.y, Y, 3, dt); b.a = damp(b.a, 0, 6, dt); if (Math.hypot(b.x - X, b.y - Y) < 4) { b.st = 'form'; } } b.vx = (b.x - px) / dt; }
    else if (b.st === 'free') { b.x += Math.sin(b.t * 1.7 + b.side * 2) * 130 * dt; b.x = clamp(b.x, 24, W - 24); b.y += (26 + Math.sin(b.t * 3) * 40) * dt; b.vx = (b.x - px) / dt; if (b.y > 470) b.y -= 60 * dt; }
    else if (b.st === 'flee') { b.y -= 260 * dt; b.x += b.side * 90 * dt; }
    if (b.st === 'form' && b.y > LINE - 26 && G.mode === 'play') { over('모기가 물가까지 왔어요'); return; } if (b.y > 486 && b.st !== 'flee') { const l = onLeaf(b.x, b.y + 12); if (l) bite(l, b.x, b.y + 12, 14); }
  }
  if (G.mode === 'demo') return; const form = live.filter((b) => b.st === 'form');
  if ((G.fireT -= dt) <= 0 && form.length) { G.fireT = rnd(.75, 1.5) * lerp(.62, 1, left) / hard; const low = {}; for (const b of form) if (!low[b.c] || low[b.c].r < b.r) low[b.c] = b; const c = Object.values(low), b = Math.random() < .45 ? c.reduce((p, q) => (Math.abs(q.x - me.x) < Math.abs(p.x - me.x) ? q : p)) : c[Math.floor(Math.random() * c.length)]; if (shots.length < 3 + G.wave) b.k === 'k' ? shoot(b.x, b.y + 14, clamp((me.x - b.x) * .35, -80, 80), 150 * hard ** .6, 'seed') : shoot(b.x, b.y + 16, 0, (b.k === 'm' ? 235 : 165) * hard ** .6, b.k === 'm' ? 'pin' : 'dust'); }
  if (G.wave >= 2 && !boss && (G.diveT -= dt) <= 0) { G.diveT = rnd(3, 5.4) / hard; const c = form.filter((b) => b.k === 'b'); if (c.length) { const b = c[Math.floor(Math.random() * c.length)]; Object.assign(b, { st: 'dive', d: 0, back: 0, shot: 0, side: Math.random() < .5 ? 0 : Math.PI }); } }
  if (!glow && (G.flyT -= dt) <= 0) { G.flyT = rnd(12, 17); const s = Math.random() < .5 ? 1 : -1, poor = leaves.reduce((a, l) => a + l.grid.reduce((p, q) => p + q, 0), 0) < leaves.length * 95; glow = { x: s > 0 ? -20 : W + 20, y: Y0 + 46, v: s * 92, t: 0, c: poor && Math.random() < .6 ? 'pink' : Math.random() < .55 ? 'yellow' : 'green' }; }
}
function stepBoss(dt) {
  const B = boss; B.t += dt; B.hurt = Math.max(0, B.hurt - dt * 5); B.flap = .5 + .5 * Math.sin(B.t * (B.dead ? 9 : 3.4)); B.spots.forEach((s) => { s.hit = Math.max(0, s.hit - dt * 6); }); if (B.dead) { const P = HOURS[5].moon, mx = (P[0] * vw - F.x) / F.s, my = (P[1] * vh - F.y) / F.s; B.x = damp(B.x, mx, .8, dt); B.y = damp(B.y, my, .8, dt); B.k = damp(B.k, .16, .8, dt); return; }
  const k = clamp(B.t / 2.4), rage = 1 - B.spots.filter((s) => s.hp > 0).length / 4; B.x = W / 2 + Math.sin(B.t * (.55 + rage * .3)) * (W / 2 - 128 * B.k) * k; B.y = lerp(Y0 - 140, Y0 * .75 + 168 + Math.sin(B.t * 1.3) * 34, k * k * (3 - 2 * k)); if (G.mode !== 'play') return;
  if ((B.spit -= dt) <= 0) { B.spit = 2.5 - rage * .9; const n = W < 520 ? 4 : 6, gap = Math.floor(Math.random() * n); for (let i = 0; i <= n; i++) if (i !== gap) { const a = (i / n - .5) * 1.7; shoot(B.x + a * 60, B.y + 40, Math.sin(a) * 130, 130 + Math.cos(a) * 30, 'dust'); } }
  if ((B.call -= dt) <= 0) { B.call = 7; if (bugs.length < 5) for (let i = 0; i < 2; i++) bugs.push({ k: 'm', r: 0, c: i, hx: 0, hy: 0, x: B.x + (i ? 60 : -60), y: B.y + 30, side: i ? 1 : -1, hp: 1, t: 0, f: 0, a: 0, hit: 0, st: 'free' }); }
}
const keys = new Set(); let ptr = null, firing = false, auto = false;
function step(dt0) {
  if (G.mode === 'pause') return; if (G.stop > 0) { G.stop -= dt0; return; } stepChoir(dt0); G.overT += dt0; me.hop = Math.max(0, me.hop - dt0 * 1.35); G.warm = damp(G.warm, G.mode === 'clear' || G.mode === 'win' ? 1 : (mult() - 1) * .16, 2.4, dt0); G.slow = damp(G.slow, 1, 1.4, dt0); const dt = dt0 * G.slow; G.t += dt; G.waveT += dt; fade = Math.max(0, fade - dt / 1.6); G.shake = Math.max(0, G.shake - dt * 2.6);
  // 개구리
  const kx = (keys.has('R') ? 1 : 0) - (keys.has('L') ? 1 : 0); if (kx) me.tx = clamp(me.x + kx * 60, 30, W - 30); if (G.mode === 'demo') pilot(); if (me.sink > 0) { me.sink -= dt; if (me.sink <= 0) { me.safe = 1.8; if (G.lives > 0) ring(me.x, FY + 2, '#cfeef0', 50); } }
  else { const dx = me.tx - me.x, v = clamp(dx * 16, -640, 640); me.v = damp(me.v, v, 30, dt); me.x = clamp(me.x + me.v * dt, 28, W - 28); } me.safe = Math.max(0, me.safe - dt); me.open = tongue ? 1 : damp(me.open, 0, 14, dt); me.puff = damp(me.puff, 0, 5, dt); me.squash = damp(me.squash, 0, 11, dt); if ((me.bt -= dt) < 0) { me.blink = 1; me.bt = rnd(1.6, 4.5); } me.blink = Math.max(0, me.blink - dt * 7);
  if (G.mode === 'play' && !tongue && (firing || (auto && aimed()))) lick();
  if (G.power && (G.pt -= dt) <= 0) G.power = null;
  if (['play', 'demo', 'win'].includes(G.mode)) { if (boss) stepBoss(dt); stepBugs(dt); } stepTongue(dt);
  if (glow) { glow.t += dt; glow.x += glow.v * dt; glow.y = Y0 + 50 + Math.sin(glow.t * 2.4) * 16; if (glow.x < -40 || glow.x > W + 40) glow = null; }
  for (const s of shots) { s.t += dt; s.x += s.vx * dt + (s.k === 'dust' ? Math.sin(s.t * 3.4) * 34 * dt : 0); s.y += s.vy * dt; if (s.y > 470 && s.y < 570) { const l = onLeaf(s.x, s.y + 6); if (l) { bite(l, s.x, s.y + 6, s.k === 'seed' ? 12 : 9); s.dead = 1; continue; } } if (Math.hypot(s.x - me.x, (s.y - (FY - 26)) * .8) < 21 && me.sink <= 0) { s.dead = 1; hurt(); } if (s.y > FY + 8) { s.dead = 1; ring(s.x, FY + 8, 'rgba(210,240,235,.7)', 18); } if (s.x < -20 || s.x > W + 20) s.dead = 1; } shots = shots.filter((s) => !s.dead);
  if (G.mode === 'play' && !boss && !bugs.length && !tongue) clearWave(); if (G.mode === 'clear' && G.waveT > 1.9) { G.mode = 'play'; wave(G.wave + 1); hud(); } if (G.mode === 'demo' && bugs.length < 5 && !tongue) demo();
}
function stepChoir(dt) { for (const c of choir) { c.up = damp(c.up, c.on ? 1 : 0, c.on ? 7 : 12, dt); c.puff = damp(c.puff, 0, 6, dt); if (c.hop != null) { c.hop += dt * 1.5; if (c.hop > 1) c.hop = null; } } }
function pilot() { // 첫 화면의 시범
  const c = bugs.filter((b) => b.st === 'form' || b.st === 'dive'); if (!c.length) return; const b = me.goal && c.includes(me.goal) ? me.goal : (me.goal = c.reduce((p, q) => (q.y * .8 - Math.abs(q.x - me.x) > p.y * .8 - Math.abs(p.x - me.x) ? q : p))); me.tx = clamp(b.x + (b.vx || 0) * .4, 28, W - 28); if (!tongue && Math.abs(me.v) < 70 && aimed()) lick();
}

/* ═════ 조작 ═════ */
const wx = (e) => (e.clientX - F.x) / F.s;
cv.addEventListener('pointerdown', (e) => { if (G.mode === 'demo') { start(); if (e.pointerType === 'mouse') return; } else if (G.mode === 'pause') { resume(); return; } else if (G.mode === 'over' && !$('#card').hidden && performance.now() - G.cardT > 500) { start(); return; } if (G.mode !== 'play') return; audio.ensure(); if (e.pointerType === 'mouse') { me.tx = clamp(wx(e), 28, W - 28); firing = true; lick(); return; } if (ptr) return; cv.setPointerCapture(e.pointerId); ptr = { id: e.pointerId, x: wx(e), mx: me.x, t: performance.now(), far: 0 }; auto = true; ring(wx(e), (e.clientY - F.y) / F.s, 'rgba(210,240,235,.8)', 26); });
cv.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') { if (G.mode !== 'demo') me.tx = clamp(wx(e), 28, W - 28); return; } if (!ptr || ptr.id !== e.pointerId) return; ptr.far = Math.max(ptr.far, Math.abs(wx(e) - ptr.x)); const n = ptr.mx + (wx(e) - ptr.x) * 1.25; me.tx = clamp(n, 28, W - 28); if (n !== me.tx) { ptr.mx = me.tx; ptr.x = wx(e); } });
for (const t of ['pointerup', 'pointercancel']) addEventListener(t, (e) => { if (e.pointerType === 'mouse') firing = false; if (ptr?.id === e.pointerId) { if (t === 'pointerup' && ptr.far < 8 && performance.now() - ptr.t < 260 && G.mode === 'play') lick(); ptr = null; } });
addEventListener('keydown', (e) => { if (e.metaKey || e.ctrlKey || e.target.closest?.('input,.wl-drawer-bg')) return; const c = e.code; if (c === 'KeyP' || c === 'Escape') { pause(); return; } if (G.mode === 'demo' && c === 'Space' && e.target.tagName !== 'BUTTON') { e.preventDefault(); start(); return; } if (G.mode !== 'play') return; if (c === 'ArrowLeft' || c === 'KeyA') keys.add('L'); else if (c === 'ArrowRight' || c === 'KeyD') keys.add('R'); else if (c === 'Space' || c === 'ArrowUp') { firing = true; lick(); } else return; if (e.target.tagName === 'BUTTON') e.target.blur(); e.preventDefault(); });
addEventListener('keyup', (e) => { const c = e.code; if (c === 'ArrowLeft' || c === 'KeyA') { keys.delete('L'); me.tx = me.x; } if (c === 'ArrowRight' || c === 'KeyD') { keys.delete('R'); me.tx = me.x; } if (c === 'Space' || c === 'ArrowUp') firing = false; });
addEventListener('blur', () => { keys.clear(); firing = false; }); document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
$('#b-pause').onclick = () => (G.mode === 'demo' ? start() : pause()); audio.bindMute($('#b-mute'));

/* ═════ 그리기 ═════ */
flies = Array.from({ length: 22 }, () => ({ a: Math.random() * T, b: Math.random() * T, x: Math.random(), y: rnd(.3, .95), s: rnd(.2, .7), r: rnd(1.2, 2.6) }));
let halo = {}; const glowImg = (c) => halo[c] || (halo[c] = (() => { const k = canvas(128, 128), x = k.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, c); g.addColorStop(.16, c + 'aa'); g.addColorStop(.45, c + '33'); g.addColorStop(1, c + '00'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); return k; })());
const lightAt = (c, x, y, r, a = 1) => { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = a; ctx.drawImage(glowImg(c), x - r, y - r, r * 2, r * 2); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; };
function render(_, dt) {
  const still = reduced(), t = G.t; ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(bg, 0, 0, cv.width, cv.height); if (fade > 0 && old) { ctx.globalAlpha = fade; ctx.drawImage(old, 0, 0, cv.width, cv.height); ctx.globalAlpha = 1; }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0); const P = HOURS[Math.min(5, G.wave - 1)], hy = F.y + WATER * F.s, mx = P.moon[0] * vw;
  ctx.fillStyle = P.moon[2]; for (let i = 0; i < 16; i++) { const q = i / 16, y = hy + 5 + q * q * (vh - hy), w = (50 + q * 80) * F.s * (.55 + .45 * Math.sin(t * 1.3 + i * 1.9)); ctx.globalAlpha = .32 * (1 - q); ctx.beginPath(); ctx.ellipse(mx + Math.sin(t * .8 + i * 1.4) * 9, y, w, 1.6 + q * 2.6, 0, 0, T); ctx.fill(); } ctx.globalAlpha = 1;
  const s = F.s, sx = still ? 0 : Math.sin(t * 61) * G.shake * 5, sy = still ? 0 : Math.cos(t * 53) * G.shake * 4; ctx.setTransform(dpr * s, 0, 0, dpr * s, (F.x + sx) * dpr, (F.y + sy) * dpr);
  for (const f of flies) { const x = -F.x / s + (f.x + Math.sin(t * .13 * f.s + f.a) * .06) * vw / s, y = f.y * 560 + Math.sin(t * .5 * f.s + f.b) * 26, a = Math.min(1, Math.max(0, Math.sin(t * (1 + f.s) + f.a * 3)) + G.warm * .5); if (a > .02) { lightAt('#d8f08a', x, y, f.r * (9 + G.warm * 8), a * .55); ell(ctx, x, y, f.r, f.r, 0, `rgba(246,255,196,${a})`); } }
  if (G.warm > .03) lightAt('#ffd98a', W / 2, FY - 10, Math.max(W * .8, 330), G.warm * .5);
  for (const c of choir) if (c.up > .02) drawSinger(c, t);
  for (const l of leaves) { l.kick = damp(l.kick, 0, 5, dt); const w = Math.sin(t * 1.1 + l.sway) * 2.4 + Math.sin(t * 30) * l.kick * 2; ctx.strokeStyle = '#2f6b4b'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(l.x + 4, WATER + 32); ctx.quadraticCurveTo(l.x - 7, 570, l.x + w, 534); ctx.stroke(); ctx.drawImage(l.cv, l.x - 52 + w, l.y - 33 + l.kick * 2, 104, 66); }
  if (boss) { ctx.save(); ctx.translate(boss.x, boss.y); if (!boss.dead) { ctx.restore(); lightAt('#cdeec0', boss.x, boss.y, 190 * boss.k, .3); ctx.save(); ctx.translate(boss.x, boss.y); } ctx.scale(boss.k, boss.k); ctx.rotate(Math.sin(boss.t * 1.1) * .07); luna(ctx, boss.flap, boss.hurt, boss.spots, still ? 0 : boss.t); ctx.restore(); if (!boss.dead && !boss.spots.some((q) => q.hp > 0)) { ctx.strokeStyle = 'rgba(255,240,180,.8)'; ctx.lineWidth = 2; ctx.setLineDash([7, 6]); ctx.lineDashOffset = -t * 20; ctx.beginPath(); ctx.ellipse(boss.x, boss.y + 14, 27, 46, 0, 0, T); ctx.stroke(); ctx.setLineDash([]); } }
  const bs = W < 520 ? .95 : 1; for (const b of bugs) if (b.st !== 'held') drawBug(b, bs);
  if (glow) { lightAt(GLOW[glow.c], glow.x, glow.y, 58, .9); ell(ctx, glow.x, glow.y - 4, 5, 6, 0, '#2c2a24'); ell(ctx, glow.x, glow.y - 9, 4.5, 3.6, 0, '#d8623e'); ell(ctx, glow.x, glow.y + 4, 5.5, 6, 0, GLOW[glow.c]); for (const q of [-1, 1]) ell(ctx, glow.x + q * 9, glow.y - 6, 9, 3, q * (.5 + Math.sin(t * 40) * .3), 'rgba(240,250,240,.6)'); }
  for (const q of shots) { if (q.k === 'pin') { ctx.strokeStyle = '#ffd9c2'; ctx.lineWidth = 3; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(q.x, q.y - 8); ctx.lineTo(q.x, q.y + 8); ctx.stroke(); lightAt('#ff9a70', q.x, q.y + 4, 15, .6); } else if (q.k === 'seed') { ctx.save(); ctx.translate(q.x, q.y); ctx.rotate(q.t * 5); ell(ctx, 0, 0, 6, 8, 0, '#d8794a'); ell(ctx, -1.5, -2, 2, 3, 0, '#ffd9a8'); ctx.restore(); } else { lightAt('#ffe6a0', q.x, q.y, 20, .75); for (let i = 0; i < 4; i++) ell(ctx, q.x + Math.cos(q.t * 5 + i * 1.6) * 5, q.y + Math.sin(q.t * 5 + i * 1.6) * 5, 2.6, 2.6, 0, '#fff0b8'); } }
  drawFrog(t);
  for (const r of rings) { r.t += dt; const k = r.t / .45, q = r.y > WATER; ctx.globalAlpha = clamp(1 - k); ctx.strokeStyle = r.c; ctx.lineWidth = 2.4 * (1 - k) + .4; ctx.beginPath(); ctx.ellipse(r.x, r.y, r.r * (.3 + k), r.r * (.3 + k) * (q ? .26 : 1), 0, 0, T); ctx.stroke(); } ctx.globalAlpha = 1; rings = rings.filter((r) => r.t < .45);
  for (const b of bits) { b.t += dt; if (b.g) b.vy += b.g * dt; else { b.vx *= 1 - dt * 3; b.vy = b.vy * (1 - dt * 3) + 40 * dt; } b.x += b.vx * dt; b.y += b.vy * dt; ctx.globalAlpha = clamp(1 - b.t / b.l); ell(ctx, b.x, b.y, b.r, b.r, 0, b.c); } ctx.globalAlpha = 1; bits = bits.filter((b) => b.t < b.l);
  ctx.textAlign = 'center'; ctx.lineJoin = 'round'; for (const p of pops) { p.t += dt; if (p.t < 0) continue; const L = p.big ? 1.7 : .8, a = clamp((L - p.t) * 4); ctx.globalAlpha = a; ctx.font = `700 ${Math.max(p.big ? 26 : 19, 14 / F.s)}px Gaegu, sans-serif`; const half = ctx.measureText(p.s).width / 2 + 10, X = clamp(p.x, half, W - half), y = p.y - 14 - 26 * (1 - (1 - clamp(p.t / L)) ** 2); ctx.strokeStyle = 'rgba(8,28,36,.75)'; ctx.lineWidth = 5; ctx.strokeText(p.s, X, y); ctx.fillStyle = '#fff3c8'; ctx.fillText(p.s, X, y); } ctx.globalAlpha = 1; pops = pops.filter((p) => p.t < (p.big ? 1.7 : .8));
  night(dt);
}
/* 물 위로 고개를 내민 합창 개구리. 우리 개구리가 지면 모기들은 춤을 춘다 */
function drawSinger(c, t) {
  const x = c.u * W, y = WATER + 30 + (c.i > 1 ? -4 : 6), j = c.hop > 0 ? Math.sin(c.hop * Math.PI) * 46 : 0; ctx.save(); ctx.translate(x, y); ctx.scale(c.k, c.k); ell(ctx, 0, 6, 44, 9, 0, 'rgba(4,22,28,.35)'); ell(ctx, 0, 3, 40, 8, 0, '#4f9a5f');
  ctx.beginPath(); ctx.rect(-80, -190, 160, 194); ctx.clip(); ctx.translate(0, 58 * (1 - c.up) - j + Math.sin(t * 2 + c.i) * 1.5); ctx.scale(1 + c.puff * .08, 1 - c.puff * .06); frog(ctx, { puff: c.puff * 2.1, open: c.puff * .5, look: clamp((me.x - x) / 200, -1, 1), blink: Math.sin(t * 1.1 + c.i * 2) > .97 ? 1 : 0 }); ctx.restore();
  if (c.puff > .5) { ctx.globalAlpha = (c.puff - .5) * 1.6; ctx.font = '700 22px Gaegu, sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = '#fff3c8'; ctx.fillText('♪', x + (c.i & 1 ? -24 : 24), y - 46 * c.k - (1 - c.puff) * 40); ctx.globalAlpha = 1; }
}
function drawBug(b, k) { const f = [0, 1, 2, 1][Math.floor(b.f) % 4], z = BUG * k; ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(b.a); if (G.mode === 'over' && !reduced()) { const d = G.overT * 7; ctx.translate(Math.sin(d * .5) * 6, -Math.abs(Math.sin(d)) * 11); ctx.rotate(Math.sin(d * .5) * .3); b.f += .2; }  ctx.drawImage(bug(b.k, f), -z / 2, -z / 2, z, z); if (b.k === 'k' && b.hp === 1) { ctx.strokeStyle = '#0f3530'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(4, -5); ctx.lineTo(8, 3); ctx.lineTo(5, 7); ctx.lineTo(10, 14); ctx.stroke(); } if (b.hit > 0) { ctx.globalAlpha = b.hit * .7; ell(ctx, 0, 0, 17, 17, 0, '#fff'); } ctx.restore(); }
function drawFrog(t) {
  const x = me.x, y = FY, bob = Math.sin(t * 1.8) * 1.6; ctx.fillStyle = 'rgba(4,22,28,.4)'; ctx.beginPath(); ctx.ellipse(x, y + 12 + bob, 58, 11, 0, 0, T); ctx.fill();
  ctx.fillStyle = '#3f8a57'; ctx.beginPath(); ctx.ellipse(x, y + 5 + bob, 54, 11, 0, .22, T - .1); ctx.lineTo(x + 8, y + 4 + bob); ctx.fill(); ctx.fillStyle = '#74bb6a'; ctx.beginPath(); ctx.ellipse(x, y + 3 + bob, 52, 9.6, 0, .24, T - .12); ctx.lineTo(x + 8, y + 3 + bob); ctx.fill(); ctx.strokeStyle = 'rgba(38,98,66,.5)'; ctx.lineWidth = 1.2; for (let i = 1; i < 9; i++) { const a = i / 9 * T; ctx.beginPath(); ctx.moveTo(x + 6, y + 3 + bob); ctx.lineTo(x + Math.cos(a) * 48, y + 3 + bob + Math.sin(a) * 8); ctx.stroke(); }
  if (G.mode === 'over' && G.lives <= 0) { // 배를 내놓고 둥둥 떠 있다. 배 위에 모기 한 마리
    const q = clamp((G.overT - .55) / .35), d = Math.sin(t * 2.2) * 3; if (q <= 0) { for (let i = 0; i < 3; i++) ell(ctx, x + Math.sin(t * 5 + i * 2) * 14, y + 1 + bob - ((t * 26 + i * 9) % 22), 3, 3, 0, 'rgba(214,242,240,.7)'); return; }
    ctx.save(); ctx.translate(x, y - 24 + 46 * (1 - q) + d); ctx.rotate(Math.sin(t * 1.5) * .06); for (const s of [-1, 1]) { ell(ctx, s * 34, -6, 13, 6, s * (-.7 + Math.sin(t * 4 + s) * .12), '#5aa148'); for (let i = 0; i < 3; i++) ell(ctx, s * (42 + i * 3), -16 + i * 5, 3.4, 2.6, 0, '#7cc25c'); } ell(ctx, 0, 6, 36, 22, 0, '#5fae4c'); ell(ctx, 0, 0, 28, 17, 0, '#eef0bf');
    for (const s of [-1, 1]) { ell(ctx, s * 15, 24, 11, 10, 0, '#76c057'); ell(ctx, s * 15, 25, 8, 7.6, 0, '#fffbe6'); ctx.strokeStyle = '#1a2a1e'; ctx.lineWidth = 1.8; ctx.beginPath(); for (let i = 0; i < 22; i++) { const a = i * .55 + t * 5 * s, r = i * .28; ctx.lineTo(s * 15 + Math.cos(a) * r, 25 + Math.sin(a) * r); } ctx.stroke(); } ctx.restore();
    const m = clamp((G.overT - 1) / .4); if (m > 0) { ctx.save(); ctx.globalAlpha = m; ctx.translate(x, y - 52 + d - (1 - m) * 90 - Math.abs(Math.sin(t * 6)) * 7); ctx.rotate(Math.sin(t * 6) * .2); ctx.drawImage(bug('m', [0, 1, 2, 1][Math.floor(t * 22) % 4]), -BUG / 2, -BUG / 2, BUG, BUG); ctx.restore(); }
    ctx.fillStyle = 'rgba(40,96,98,.55)'; ctx.beginPath(); ctx.ellipse(x, y + 14 + d * .3, 52, 9, 0, 0, T); ctx.fill(); return;
  }
  if (me.sink > 0) { const q = clamp(1 - me.sink / .5); if (q > 0 && G.lives > 0) { ctx.save(); ctx.beginPath(); ctx.rect(x - 60, y - 90, 120, 92 + bob); ctx.clip(); ctx.translate(x, y + 60 * (1 - q)); frog(ctx, { blink: 1 }); ctx.restore(); } else for (let i = 0; i < 3; i++) ell(ctx, x + Math.sin(t * 5 + i * 2) * 14, y + 1 + bob - ((t * 26 + i * 9) % 22), 3, 3, 0, 'rgba(214,242,240,.7)'); return; }
  if (G.power) lightAt(GLOW[G.power], x, y - 26, 74 + Math.sin(t * 5) * 5, G.pt < 2 && Math.sin(t * 16) > 0 ? .25 : .6); if (me.safe > 0 && Math.sin(t * 24) > .3) ctx.globalAlpha = .45;
  const near = tongue?.up ? null : bugs.reduce((p, q) => (!p || Math.abs(q.x - x) < Math.abs(p.x - x) ? q : p), null), lx = near ? clamp((near.x - x) / 90, -1, 1) : 0; ctx.save(); const hop = me.hop > 0 && me.hop < 1 ? Math.sin((1 - me.hop) * Math.PI) : 0; ctx.translate(x, y + bob - hop * 120); if (hop && !reduced()) { ctx.translate(0, -24); ctx.rotate((1 - me.hop) * T); ctx.translate(0, 24); } ctx.scale(1 + me.squash * .09, 1 - me.squash * .11); frog(ctx, { open: me.open, puff: me.puff + (Math.sin(t * 2.6) > .6 ? .15 : 0), lean: clamp(me.v / 640, -1, 1), look: lx, blink: Math.sin(clamp(me.blink) * Math.PI) }); ctx.restore(); ctx.globalAlpha = 1;
  if (tongue) { const y0 = y - 31 + bob, g = ctx.createLinearGradient(0, y0, 0, tongue.y); g.addColorStop(0, '#c23f58'); g.addColorStop(1, '#ff8b98'); ctx.strokeStyle = g; ctx.lineCap = 'round'; ctx.lineWidth = tongue.pierce ? 9 : 7; ctx.beginPath(); ctx.moveTo(x, y0); ctx.quadraticCurveTo(lerp(x, tongue.x, .3), (y0 + tongue.y) / 2, tongue.x, tongue.y); ctx.stroke(); ctx.strokeStyle = 'rgba(255,214,214,.55)'; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.moveTo(x - 1.6, y0); ctx.quadraticCurveTo(lerp(x, tongue.x, .3) - 1.6, (y0 + tongue.y) / 2, tongue.x - 1.6, tongue.y); ctx.stroke(); ell(ctx, tongue.x, tongue.y, tongue.pierce ? 12 : 9.5, 8.5, 0, '#ff97a2'); ell(ctx, tongue.x - 2.5, tongue.y - 2.5, 3, 2, 0, '#ffe3e3'); for (const b of tongue.held) drawBug(b, .9); }
}
me.x = me.tx = W / 2; demo(); intro(); hud();
window.__lab = { G, me, F: () => F, get W() { return W; }, choir, chain, miss, lick, get bugs() { return bugs; }, get boss() { return boss; }, get shots() { return shots; }, get tongue() { return tongue; }, get leaves() { return leaves; }, start, wave, aimed, targets, glow(c) { glow = { x: me.x - 60, y: 50, v: 92, t: 0, c }; } };
loop({ hz: 120, step, render });
