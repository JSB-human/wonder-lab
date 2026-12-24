import { loop, fitCanvas, audio, reduced, haptic, $, clamp, lerp, damp } from '../lib/kit.js';
import { INK, BW, BH, brick, torn, setScale, scenery, SCENES, board, paperBall, sheet, poly, lit, mix, texture } from './paper.js';
import { drawAlive, voice, parade, JOIN } from './alive.js';

/* 소문자 한 겹, 대문자 두 겹, * 폭죽, # 은박(안 찢어짐), ? 선물. 흔들리는 줄은 sway로. */
const STAGES = [
  { name: '튤립', map: ['..r....y..', '.rkr..yoy.', '.rrr..yyy.', '..R....Y..', '..g.?..g..', '.gg.g.gg..', '..gg*gg...', '...g..g...'] },
  { name: '돛단배', map: ['....w.....', '....wr....', '...?wrr...', '..wwwrrr..', '.wwwwrrr*.', '....n.....', 'nNNNNNNNNn', '.nn*nn?nn.', 'bb.bb.bb.b'], sway: { from: 8, to: 8, amp: 12, t: 3 } },
  { name: '고양이', map: ['.o......o.', '.oO....Oo.', '.oooooooo.', '.o*oooo*o.', 'owwokkowwo', '.wwwdkwww.', '..owwwwo..', '?..OOOO..?'] },
  { name: '물고기', map: ['...yyyy...', '.oyyyyoo.t', 'oo*yoyoott', 'OoyyoyoOt?', '.oyyyyoo.t', '...oooo...', '..........', '#..t..t..#'], sway: { from: 7, to: 7, amp: 0, t: 4 } },
  { name: '골목집', map: ['....rr....', '..?rRRr...', '..rrrrrr..', '.RrrrrrrR.', '.wwwwwwww.', '.wyyw*yyw.', '.wyywnyyw.', '.wwwwnwww.', '#gg####gg#'] },
  { name: '로켓', map: ['....r.....', '...rRr....', '...www....', '..wwbww...', '..wWbWw...', '..wwwww...', '.rr*w*rr..', '.R..o..R..', '...oyo..?.', '....y.....'], sway: { from: 0, to: 9, amp: 26, t: 5 } },
  { name: '한 쌍의 학', map: ['w........w', 'ww..??..ww', '#wW....Ww#', '.wwW..Www.', '..wWwwWw..', '.d.w**w.d.', 'd..#ww#..d', '...rrrr...'] },
  { name: '종이 용', boss: true, map: ['', '', '', '', '', '', '', '', '#...??...#'] }
];
const POWERS = {
  multi: { name: '공 셋', c: INK.y, say: '공이 셋으로 늘어나요' },
  wide: { name: '긴 막대', c: INK.g, t: 14, say: '막대가 길어져요' },
  plane: { name: '종이비행기', c: INK.b, t: 8, say: '비행기를 연달아 날려요' },
  pierce: { name: '송곳', c: INK.p, t: 7, say: '공이 벽돌을 뚫고 지나가요' },
  slow: { name: '느린 바람', c: INK.t, t: 10, say: '공이 느려져요' },
  life: { name: '여분의 공', c: INK.r, say: '목숨이 하나 늘어나요' }
};
const W = 480, MAXL = 5;
const cv = $('#cv'), ctx = cv.getContext('2d');
let H = 700, F = { x: 0, y: 0, w: 480, h: 700, s: 1 }, boardImg, layers = [], ballImg, dpr = 1;

const save = { best: Number(localStorage.getItem('wl_brick_best') || 0), open: Number(localStorage.getItem('wl_brick_open') || 1) };
save.best = Math.max(save.best, window.WonderLab?.load()?.['brick-breaker']?.best?.score || 0);
const G = { mode: 'serve', stage: 1, lap: 0, score: 0, lives: 3, combo: 0, t: 0, freeze: 0, slow: 1, slowT: 0, shake: 0, quiet: 0, hits: 0, intro: 0, flip: 0, timers: {}, paused: false, cine: 0, near: null, overT: 0, faint: 0, joy: 0, idle: 0 };
let bricks = [], balls = [], drops = [], planes = [], bits = [], halves = [], pops = [], boss = null, flipImg = null;
const pad = { x: W / 2, tx: W / 2, y: 660, w: 96, tw: 96, v: 0, tilt: 0, squash: 0, crumple: 0 };
const keys = new Set();

/* ---------- 소리 ---------- */
const SCALE = [0, 2, 4, 7, 9];
const note = (i) => 392 * 2 ** ((SCALE[i % 5] + 12 * Math.floor(i / 5)) / 12);
const pan = (x) => clamp((x / W - .5) * 1.2, -.7, .7);
const sfx = {
  tick(x) { audio.noise({ dur: .035, gain: .16, freq: 2600, pan: pan(x) }); audio.tone({ freq: 240, dur: .05, gain: .05, pan: pan(x) }); },
  pad(x, edge) { audio.tone({ freq: 150 + edge * 60, dur: .1, gain: .22, slideTo: 95, pan: pan(x) }); audio.noise({ dur: .05, gain: .2, freq: 900, pan: pan(x) }); },
  hit(n, x) { const f = note(Math.min(n, 17)); audio.tone({ freq: f, dur: .22, gain: .13, send: .15, pan: pan(x) }); audio.tone({ freq: f * 4, dur: .05, gain: .05, pan: pan(x) }); if (n > 2) audio.tone({ freq: note(Math.min(n, 17) + 2), dur: .26, gain: .05, type: 'triangle', send: .3, pan: pan(x) }); if (n % 5 === 4) [0, 2, 4].forEach((k, i) => audio.tone({ freq: note(Math.min(n, 15) + k), at: audio.now + .05 + i * .05, dur: .4, gain: .07, type: 'triangle', send: .4 })); },
  rustle(x, k = 1) { audio.noise({ dur: .09, gain: .12 * k, freq: 2400 + Math.random() * 1800, q: .8, pan: pan(x) }); audio.tone({ freq: note(3 + Math.floor(Math.random() * 6)), dur: .14, gain: .05 * k, type: 'triangle', send: .2, pan: pan(x) }); },
  hush() { audio.tone({ freq: 294, slideTo: 588, dur: .75, gain: .07, type: 'triangle', send: .4 }); audio.noise({ dur: .6, gain: .07, freq: 600, slideTo: 3000 }); },
  miss() { audio.tone({ freq: 440, slideTo: 262, dur: .28, gain: .07, type: 'triangle' }); },
  thud(x, i) { audio.noise({ dur: .07, gain: .16, band: 'lowpass', freq: 900, pan: pan(x) }); audio.tone({ freq: note(Math.max(0, 9 - i)) * .5, dur: .14, gain: .07, type: 'triangle', pan: pan(x) }); },
  tear(x) { audio.noise({ dur: .17, gain: .3, freq: 5200, slideTo: 1500, q: .7, pan: pan(x) }); audio.noise({ at: audio.now + .04, dur: .1, gain: .13, band: 'highpass', freq: 4200, pan: pan(x) }); },
  foil(x) { for (const f of [1870, 2510, 3390]) audio.tone({ freq: f, dur: .25, gain: .035, send: .2, pan: pan(x) }); },
  boom(x) { audio.noise({ dur: .5, gain: .55, band: 'lowpass', freq: 1500, slideTo: 90, send: .2, pan: pan(x) }); audio.tone({ freq: 130, slideTo: 42, dur: .32, gain: .4 }); for (let i = 0; i < 5; i++) audio.noise({ at: audio.now + .08 + i * .045, dur: .06, gain: .11, freq: 3000 + i * 500 }); },
  power() { [0, 2, 4, 6].forEach((n, i) => audio.tone({ freq: note(n + 3), at: audio.now + i * .055, dur: .2, gain: .1, send: .25, type: 'triangle' })); },
  launch() { audio.noise({ dur: .22, gain: .2, freq: 700, slideTo: 3200 }); },
  lose() { [330, 294, 247, 196].forEach((f, i) => audio.tone({ freq: f, at: audio.now + i * .13, dur: .3, gain: .13, type: 'triangle', send: .2 })); },
  page() { audio.noise({ dur: .55, gain: .3, freq: 1300, slideTo: 4600, q: .5 }); },
  win() { [0, 2, 4, 5, 7, 9, 10].forEach((n, i) => { audio.tone({ freq: note(n), at: audio.now + i * .09, dur: .5, gain: .13, type: 'triangle', send: .4 }); }); },
  roar() { audio.noise({ dur: .5, gain: .22, band: 'lowpass', freq: 500, slideTo: 160 }); audio.tone({ freq: 92, slideTo: 58, dur: .5, gain: .2, type: 'sawtooth', cutoff: 420 }); }
};

/* ---------- 배치 ---------- */
fitCanvas(cv, { onResize: layout });
function layout(vw, vh, d) {
  dpr = d;
  const land = vw >= 600 && vw <= 1000 && vh <= 500, mob = vw <= 860 && !land, dock = 70;
  const top = land ? 8 : mob ? 54 : 22, bot = land ? 8 : mob ? dock + 54 : (vw - 620) / 2 < 372 ? dock + 2 : 22, side = mob ? 10 : 20;
  const availH = vh - top - bot; let fw = Math.min(vw - (land ? 372 : side * 2), 620), fh = availH;
  H = clamp(fh / fw * W, land ? 540 : 610, 800); let s = Math.min(fw / W, fh / H); fw = W * s; fh = H * s;
  F = { x: (vw - fw) / 2, y: top + (mob ? 0 : (availH - fh) / 2), w: fw, h: fh, s };
  for (const [k, v] of [['fx', F.x], ['fy', F.y], ['fw', F.w], ['fh', F.h]]) document.documentElement.style.setProperty(`--${k}`, v + 'px');
  setScale(Math.min(3, s * d)); pad.y = H - 46;
  boardImg = board(vw, vh, F, d); ballImg = paperBall(8, 4);
  paintScene();
}
function paintScene() { layers = scenery(G.stage - 1, W, H, F.s * Math.min(dpr, 1.6)); }
const top0 = () => 62 + (H - 610) * .16;

function makeStage(n) {
  G.stage = n; const S = STAGES[n - 1];
  bricks = []; drops = []; planes = []; boss = null; G.quiet = 0; G.hits = 0; G.intro = 0; G.combo = 0; G.cine = 0; G.near = null; G.overT = 0; G.idle = 0; if (G.joy > 5) G.joy = 1;
  S.map.forEach((row, r) => [...row].forEach((ch, c) => {
    if (ch === '.') return;
    const low = ch.toLowerCase(), type = ch === '*' ? 'x' : ch === '#' ? 'f' : ch === '?' ? 'q' : ch !== low ? '2' : 'n';
    const color = INK[low] ? low : type === 'q' ? 'kytc'[(r + c) % 4] : 'r';
    bricks.push({ bx: 14 + c * 45.3 + .6, x: 14 + c * 45.3, y: top0() + r * 24.2, r, c, type, o: type, color, wv: 0, hp: type === '2' ? 2 : 1, v: (r * 3 + c * 5) % 4, kick: 0, sway: S.sway && r >= S.sway.from && r <= S.sway.to ? S.sway : null });
  }));
  if (S.boss) makeBoss();
  for (const k in G.timers) delete G.timers[k];
  pad.tw = 96; pad.crumple = 0;
  if (n > save.open) { save.open = n; localStorage.setItem('wl_brick_open', n); }
  if (F.w) paintScene();
  serve(); hud();
  $('#live').textContent = `${n}쪽, ${S.name}`;
}
function serve() { G.mode = 'serve'; G.serveT = 0; balls = [{ x: pad.x, y: pad.y - 16, vx: 0, vy: 0, r: 8, rot: 0, trail: [] }]; }
const speed = () => (365 + Math.min(G.stage - 1, 8) * 13 + G.lap * 40 + Math.min(G.hits, 24) * 2.6) * (H / 660) * (G.timers.slow ? .68 : 1);
function newGame(stage = 1) { Object.assign(G, { score: 0, lives: 3, lap: 0, slow: 1, freeze: 0, faint: 0, joy: 0 }); hideCard(); bits = []; halves = []; pops = []; makeStage(stage); }

function launch() {
  if (G.mode !== 'serve' || G.paused) return;
  const a = aim(); G.mode = 'play';
  balls[0].vx = Math.sin(a) * speed(); balls[0].vy = -Math.cos(a) * speed(); pad.squash = 1; sfx.launch(); haptic(12); wave(pad.x, pad.y, .55); confetti(pad.x, pad.y - 10, ['#fff6e2', '#e9c489'], 14, .8);
}
/* 한 자리에서 퍼지는 바람에 색종이가 차례로 들썩인다 */
function wave(x, y, k = 1, R = 999) { for (const b of bricks) { if (b.dead) continue; const d = Math.hypot(b.x + BW / 2 - x, b.y + BH / 2 - y); if (d < R) { b.wv = .001 + d / 1300; b.wk = k; } } }
function poke(x, y) { sfx.rustle(x); wave(x, y, 1); bits.push({ ring: 1, x, y, t: 0, life: .35 }); confetti(x, y, [INK.y, INK.k, INK.t, '#fff6e2'], 7, .6); pad.squash = Math.max(pad.squash, .6); }
const aim = () => Math.sin(G.serveT * 1.7) * .62;

/* ---------- 부수기 ---------- */
function score(n, x, y, big) {
  G.score += n;
  if (G.score > save.best) { save.best = G.score; G.newBest = true; localStorage.setItem('wl_brick_best', save.best); window.WonderLab?.record({ score: save.best }, (p, q) => q.score > (p.score || 0)); }
  if (big || G.combo % 5 === 0) pops.push({ x, y, t: 0, s: big || `${G.combo}연속`, big: !!big });
  hud();
}
function confetti(x, y, col, n, pow = 1) {
  n = reduced() ? n >> 1 : n;
  for (let i = 0; i < n && bits.length < 340; i++) { const a = Math.random() * 6.283, v = (60 + Math.random() * 220) * pow; bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60, r: Math.random() * 6, vr: (Math.random() - .5) * 16, f: Math.random() * 6, w: 3 + Math.random() * 5, h: 2 + Math.random() * 4, c: Array.isArray(col) ? col[i % col.length] : i % 3 ? col : '#fff6e2', t: 0, life: 1 + Math.random() * .9 }); }
}
function damage(b, vx, vy, src) {
  if (b.dead) return; b.kick = 1; G.quiet = 0;
  const cx = b.x + BW / 2, cy = b.y + BH / 2;
  if (b.type === 'f' && src !== 'boom') { sfx.foil(cx); return; }
  G.combo++; b.hp--; sfx.hit(G.combo - 1, cx);
  if (b.hp > 0) { // 겉장이 벗겨진다
    sfx.tear(cx); tearOff(b, vx, vy, .7); b.type = 'n'; confetti(cx, cy, INK[b.color], 5, .6); G.freeze = Math.max(G.freeze, .022); score(25 * G.combo, cx, cy); return;
  }
  b.dead = true; sfx.tear(cx); tearOff(b, vx, vy, 1); confetti(cx, cy, INK[b.color], 9, .85); haptic(6);
  score(25 * G.combo, cx, cy);
  if (b.type === 'q') drop(cx, cy); else if (b.type !== 'f' && Math.random() < .11) drop(cx, cy);
  if (b.type === 'x') explode(cx, cy);
  if (G.mode === 'play' && !boss && !bricks.some((q) => !q.dead && q.type !== 'f')) clearStage(cx, cy);
}
function tearOff(b, vx, vy, k) {
  if (halves.length > 70) halves.splice(0, 2);
  torn(b.color, b.type, b.v, (b.r + b.c) % 3).forEach((img, i) => halves.push({ img, x: b.x + BW / 2, y: b.y + BH / 2, vx: vx * .22 + (i ? 1 : -1) * (40 + Math.random() * 70) * k, vy: vy * .16 - 90 * k - Math.random() * 60, r: 0, vr: (i ? 1 : -1) * (2 + Math.random() * 5), t: 0, fold: 0, vf: 2 + Math.random() * 3 }));
}
function explode(x, y) {
  sfx.boom(x); G.freeze = .07; G.shake = 1; haptic(35); confetti(x, y, [INK.r, INK.y, INK.g, INK.b, '#fff6e2', INK.k], 46, 1.7); bits.push({ ring: 1, x, y, t: 0, life: .4 });
  for (const q of bricks) if (!q.dead && Math.abs(q.x + BW / 2 - x) < 66 && Math.abs(q.y + BH / 2 - y) < 42) setTimeout(() => { if (!q.dead) { q.hp = 1; damage(q, (q.x + BW / 2 - x) * 5, (q.y + BH / 2 - y) * 5 - 60, 'boom'); } }, 50 + Math.random() * 70);
  if (boss) for (const g of [...boss.segs, boss]) if (Math.hypot(g.x - x, g.y - y) < 70) hurtBoss(g, 2);
}
function drop(x, y, kind) {
  const bag = ['multi', 'multi', 'wide', 'wide', 'plane', 'plane', 'pierce', 'slow']; if (G.lives < 3) bag.push('life');
  drops.push({ x: clamp(x, 26, W - 26), y, kind: kind || bag[Math.floor(Math.random() * bag.length)], t: Math.random() * 6 });
}
function take(d) {
  const P = POWERS[d.kind]; sfx.power(); haptic(18); confetti(d.x, pad.y, P.c, 14, .7); pops.push({ x: clamp(d.x, 60, W - 60), y: pad.y - 34, t: 0, s: P.name, big: true });
  if (P.t) G.timers[d.kind] = P.t;
  if (d.kind === 'multi') { const b = balls[0]; if (b && G.mode === 'play') for (const k of [-.45, .45]) if (balls.length < 9) { const a = Math.atan2(b.vx, -b.vy) + k; balls.push({ ...b, vx: Math.sin(a) * speed(), vy: -Math.cos(a) * speed(), trail: [] }); } }
  if (d.kind === 'wide') { pad.tw = 150; pad.crumple = 0; }
  if (d.kind === 'life') G.lives = Math.min(MAXL, G.lives + 1);
  hud();
}
function clearStage(x, y) {
  G.mode = 'clear'; G.clearT = -.5; G.joy = 9; for (const b of bricks) if (!b.dead) { b.dead = true; tearOff(b, 0, 0, .6); } G.slow = reduced() ? 1 : .22; G.slowT = .55; G.shake = .6; sfx.win(); haptic([20, 40, 60]); drops = []; planes = [];
  confetti(x, y, [INK.r, INK.y, INK.g, INK.b, INK.k, '#fff6e2'], 90, 2.2);
  const bonus = 500 * G.stage + G.lives * 200; score(bonus, W / 2, H * .44, `${STAGES[G.stage - 1].name} 완성  +${bonus.toLocaleString('ko-KR')}`);
}
function nextPage() {
  flipImg = sheet(F.w * dpr, F.h * dpr); flipImg.getContext('2d').drawImage(cv, F.x * dpr, F.y * dpr, F.w * dpr, F.h * dpr, 0, 0, F.w * dpr, F.h * dpr);
  G.flip = 1; sfx.page(); halves = []; bits = [];
  let n = G.stage + 1; if (n > STAGES.length) { n = 1; G.lap++; }
  makeStage(n);
}
function loseBall() {
  G.lives--; G.combo = 0; G.cine = 0; G.faint = G.lives > 0 ? .8 : 99; if (G.lives > 0) pops.push({ x: clamp(pad.x, 60, W - 60), y: pad.y - 34, t: 0, s: ['앗', '놓쳤다'][G.lives % 2], big: true }); else { let i = 0; for (const b of [...bricks].sort((p, q) => q.y - p.y)) if (!b.dead) { b.fall = .12 + i++ * .035 + Math.random() * .12; b.fv = 0; } wave(W / 2, H, 1); } G.shake = .5; haptic(40); sfx.lose(); drops = []; for (const k in G.timers) delete G.timers[k]; pad.tw = 96;
  if (G.lives > 0) { serve(); hud(); return; }
  G.mode = 'over'; hud();
  const left = bricks.filter((b) => !b.dead && b.type !== 'f').length, run = G.score; G.overT = 1e-3;
  setTimeout(() => { if (G.mode !== 'over' || G.score !== run || !G.overT) return; card('공이 다 떨어졌어요', `${G.score.toLocaleString('ko-KR')}점`, `${G.newBest ? '지금까지 중 가장 높은 점수예요. ' : ''}${boss ? '종이 용이 아직 날고 있어요.' : `${STAGES[G.stage - 1].name} 그림에 ${left}장이 남았어요.`}`, [['이 쪽부터 다시', () => newGame(G.stage), 1], ['점수 공유', shareIt]]); }, reduced() ? 300 : 1300);
}
const shareIt = () => window.WonderLab?.share({ title: '색종이 벽돌깨기', text: `색종이 벽돌깨기 ${G.stage}쪽에서 ${G.score.toLocaleString('ko-KR')}점을 냈어요.` });

/* ---------- 종이 용 ---------- */
function makeBoss() {
  const n = 10; boss = { t: 0, hp: 14, max: 14, r: 27, x: W / 2, y: -40, ph: 0, path: [], segs: [], flames: [], spit: 3, hurt: 0, open: 0, helper: 6 };
  for (let i = 0; i < n; i++) boss.segs.push({ i, r: 20 - i * .95, hp: 2, x: W / 2, y: -60 - i * 20, a: 0, hurt: 0 });
}
function stepBoss(dt) {
  const B = boss; if (B.dead) return; const alive = B.segs.length;
  B.t += dt; B.ph += dt * (.62 + (10 - alive) * .055 + G.lap * .1); B.hurt = Math.max(0, B.hurt - dt * 4); B.open = Math.max(0, B.open - dt * 1.6);
  const k = clamp(B.t / 1.8), nx = W / 2 + Math.sin(B.ph) * 172, ny = lerp(-40, top0() + 74 + Math.sin(B.ph * 2.3) * 62, k * k * (3 - 2 * k));
  const last = B.path[0]; B.a = last ? Math.atan2(ny - B.y, nx - B.x) || B.a : 0; B.x = nx; B.y = ny;
  if (!last || Math.hypot(last[0] - nx, last[1] - ny) > 3) { B.path.unshift([nx, ny]); if (B.path.length > 130) B.path.pop(); }
  B.segs.forEach((g, i) => { const p = B.path[Math.min(B.path.length - 1, 9 + i * 9)], q = B.path[Math.min(B.path.length - 1, 6 + i * 9)]; if (!p) return; g.x = damp(g.x, p[0], 22, dt); g.y = damp(g.y, p[1], 22, dt); g.a = Math.atan2(q[1] - p[1], q[0] - p[0]); g.hurt = Math.max(0, g.hurt - dt * 4); });
  if (G.mode === 'play') {
    if ((B.spit -= dt) <= 0) { B.spit = 2.5 + alive * .16; B.open = 1; sfx.roar(); const dx = pad.x - B.x, dy = pad.y - B.y, d = Math.hypot(dx, dy); B.flames.push({ x: B.x, y: B.y + 12, vx: dx / d * 200, vy: Math.max(150, dy / d * 215), t: 0 }); }
    if ((B.helper -= dt) <= 0) { B.helper = 11; drop(60 + Math.random() * (W - 120), top0() + 8); }
  }
  for (const f of B.flames) { f.t += dt; f.x += f.vx * dt; f.y += f.vy * dt;
    if (!f.dead && Math.abs(f.y - pad.y) < 16 && Math.abs(f.x - pad.x) < pad.w / 2 + 9) { f.dead = true; pad.crumple = 4; pad.tw = 62; delete G.timers.wide; G.shake = .7; G.combo = 0; haptic(40); audio.noise({ dur: .3, gain: .4, freq: 1200, slideTo: 300 }); confetti(f.x, pad.y, [INK.r, INK.o, INK.y], 16); pops.push({ x: pad.x, y: pad.y - 30, t: 0, s: '막대가 구겨졌어요', big: true }); } }
  B.flames = B.flames.filter((f) => !f.dead && f.y < H + 30);
}
function hurtBoss(g, n = 1) {
  const B = boss; if (!B || B.dead) return; g.hp -= n; g.hurt = 1; G.combo++; G.quiet = 0; sfx.hit(G.combo - 1, g.x); sfx.tear(g.x); score(40 * G.combo, g.x, g.y); confetti(g.x, g.y, [INK.r, INK.o, INK.y], 8);
  if (g === B) { G.freeze = Math.max(G.freeze, .035); if (g.hp <= 0) killBoss(); }
  else if (g.hp <= 0) { B.segs.splice(B.segs.indexOf(g), 1); G.freeze = .05; G.shake = .35; confetti(g.x, g.y, [INK.r, INK.o, INK.y, '#fff6e2'], 26, 1.3); audio.noise({ dur: .3, gain: .35, band: 'lowpass', freq: 1400, slideTo: 200 }); if (Math.random() < .3) drop(g.x, g.y); }
}
function killBoss() {
  const B = boss; B.dead = true; G.mode = 'win'; G.clearT = 0; G.joy = 99; G.slow = reduced() ? 1 : .3; G.slowT = 1; planes = []; drops = []; B.flames = []; for (const k in G.timers) delete G.timers[k];
  [B, ...B.segs].forEach((g, i) => setTimeout(() => { g.gone = true; G.shake = .8; sfx.boom(g.x); confetti(g.x, g.y, [INK.r, INK.o, INK.y, INK.g, INK.b, '#fff6e2'], 34, 1.6); }, 260 + i * 120));
  score(5000, W / 2, H * .45, '종이 용을 접었어요  +5,000');
  setTimeout(() => { if (G.mode !== 'win') return; sfx.win(); card('마지막 쪽', '그림책을 다 넘겼어요', `${G.score.toLocaleString('ko-KR')}점. 처음부터 다시 넘기면 공이 조금 더 빨라져요. 점수와 남은 공은 이어져요.`, [['이어서 한 바퀴 더', () => { hideCard(); nextPage(); }, 1], ['점수 공유', shareIt]]); }, 2600);
}

/* ---------- 한 걸음 ---------- */
function bounce(b, nx, ny) { const d = b.vx * nx + b.vy * ny; if (d < 0) { b.vx -= 2 * d * nx; b.vy -= 2 * d * ny; } }
function steer(b) { // 거의 수평으로 떠도는 공을 막고 빠르기를 맞춘다
  const s = speed(); let a = Math.atan2(b.vy, b.vx); const m = .24, up = Math.sin(a);
  if (Math.abs(up) < Math.sin(m)) a = (Math.cos(a) > 0 ? 0 : Math.PI) + (Math.cos(a) > 0 ? 1 : -1) * (up >= 0 ? m : -m);
  if (G.quiet > 7) a += (Math.random() - .5) * .3;
  b.vx = Math.cos(a) * s; b.vy = Math.sin(a) * s;
}
function step(h) {
  if (G.paused) return;
  if (G.freeze > 0) { G.freeze -= h; return; }
  if (G.slowT > 0) { G.slowT -= h; if (G.slowT <= 0) G.slow = 1; }
  suspense(h); const dt = h * G.slow * (1 - .74 * G.cine); G.t += dt; G.intro += h; G.faint = Math.max(0, G.faint - h); G.joy = Math.max(0, G.joy - h);
  if (G.mode === 'serve' && (G.idle += h) > 1.7) { G.idle = 0; wave(14, top0(), .6); }
  if (G.overT) { G.overT += h; let n = 0; for (const b of bricks) if (!b.dead && b.fall && G.overT > b.fall) { if (b.rest) continue; b.fv += 1500 * h; b.y += b.fv * h; b.fr = (b.fr || 0) + (b.c % 2 ? 1 : -1) * h * 3.4; const floor = H - 17 - ((b.r * 5 + b.c * 3) % 5) * 11; if (b.y > floor) { b.y = floor; if (b.fv > 260) { b.fv *= -.3; if (!n++ && Math.random() < .5) sfx.thud(b.x, 9 - Math.min(9, Math.floor(G.overT * 5))); } else b.rest = 1; } } }
  if (G.flip > 0) G.flip = Math.max(0, G.flip - h * 1.35);
  // 막대
  const dir = (keys.has('r') ? 1 : 0) - (keys.has('l') ? 1 : 0);
  if (dir) pad.tx = pad.x + dir * 34;
  pad.w = damp(pad.w, pad.tw, 12, dt); pad.tx = clamp(pad.tx, pad.w / 2 + 8, W - pad.w / 2 - 8);
  const px = pad.x; pad.x = damp(pad.x, pad.tx, dir ? 19 : 46, h); pad.v = damp(pad.v, (pad.x - px) / h, 30, h);
  pad.tilt = damp(pad.tilt, clamp(pad.v / 5200, -.16, .16), 16, h); pad.squash = damp(pad.squash, 0, 11, dt);
  if (pad.crumple > 0 && (pad.crumple -= dt) <= 0) pad.tw = G.timers.wide ? 150 : 96;
  if (G.mode === 'play') for (const k in G.timers) if ((G.timers[k] -= dt) <= 0) { delete G.timers[k]; if (k === 'wide') pad.tw = 96; }
  for (const b of bricks) { b.kick = Math.max(0, b.kick - dt * 6); if (b.hop) b.hop = b.hop < .02 ? 0 : b.hop - Math.min(b.hop, h * 3.2); if (b.wv > 0 && (b.wv -= h) <= 0) b.hop = b.wk; if (b.sway && !G.overT) b.x = b.bx + Math.sin(G.t / b.sway.t * 6.283) * b.sway.amp; }
  if (boss) stepBoss(dt);
  if (G.mode === 'serve') { G.serveT += dt; const b = balls[0]; b.x = pad.x; b.y = pad.y - 17; b.rot += dt; }
  if (G.mode === 'play' || G.mode === 'win' || G.mode === 'clear') stepBalls(dt);
  if (G.mode === 'play') {
    G.quiet += dt;
    if (G.timers.plane && (G.planeT = (G.planeT || 0) - dt) <= 0) { G.planeT = .34; G.planeSide = -(G.planeSide || 1); planes.push({ x: pad.x + G.planeSide * (pad.w / 2 - 12), y: pad.y - 14, t: 0 }); audio.noise({ dur: .12, gain: .09, freq: 2200, slideTo: 4200, pan: pan(pad.x) }); }
    if (G.quiet > 8 && !boss && !G.timers.plane) { // 마지막 몇 장이 안 맞으면 비행기가 알아서 돕는다
      const l = bricks.filter((b) => !b.dead && b.type !== 'f').length;
      if (l < 4) { G.quiet = 0; G.timers.plane = 1.6; pops.push({ x: clamp(pad.x, 90, W - 90), y: pad.y - 40, t: 0, s: '비행기가 도와줘요', big: true }); sfx.power(); }
      else if (G.quiet > 14) { G.quiet = 0; drop(clamp(pad.x, 40, W - 40), H * .4, 'plane'); }
    }
    if (!balls.length) loseBall();
  }
  const leftN = planes.length ? bricks.filter((b) => !b.dead && b.type !== 'f').length : 0;
  for (const p of planes) { p.t += dt; p.y -= 470 * dt; p.x += Math.sin(p.t * 9) * 26 * dt;
    const near = !boss && leftN < 4 && bricks.find((b) => !b.dead && b.type !== 'f'); if (near) p.x += clamp(near.x + BW / 2 - p.x, -1, 1) * 210 * dt;
    for (const b of bricks) if (!b.dead && p.x > b.x - 2 && p.x < b.x + BW + 2 && p.y > b.y && p.y < b.y + BH + 6) { damage(b, 0, -300, 'plane'); p.dead = true; break; }
    if (boss && !boss.dead && !p.dead) for (const g of [boss, ...boss.segs]) if (Math.hypot(g.x - p.x, g.y - p.y) < g.r) { hurtBoss(g); p.dead = true; break; } }
  planes = planes.filter((p) => !p.dead && p.y > -20);
  for (const d of drops) { d.t += dt; d.y += (112 + Math.sin(d.t * 3) * 26) * dt; d.x = clamp(d.x + Math.sin(d.t * 2.6) * 34 * dt, 20, W - 20); if (Math.abs(d.y - pad.y) < 17 && Math.abs(d.x - pad.x) < pad.w / 2 + 15) { d.dead = true; take(d); } }
  drops = drops.filter((d) => !d.dead && d.y < H + 20);
  for (const p of bits) { p.t += dt; if (p.ring) continue; const k = Math.exp(-2.6 * dt); p.vx *= k; p.vy = p.vy * k + 330 * dt; p.x += (p.vx + Math.sin(p.t * 5 + p.f) * 24) * dt; p.y += p.vy * dt; p.r += p.vr * dt; }
  bits = bits.filter((p) => p.t < p.life && p.y < H + 10);
  for (const q of halves) { q.t += dt; q.vy += 560 * dt; q.vx *= Math.exp(-1.1 * dt); q.vy *= Math.exp(-1.3 * dt); q.x += (q.vx + Math.sin(q.t * 4) * 20) * dt; q.y += q.vy * dt; q.r += q.vr * dt; q.fold += q.vf * dt; }
  halves = halves.filter((q) => q.y < H + 40);
  for (const p of pops) p.t += h; pops = pops.filter((p) => p.t < 1.25);
  G.shake = Math.max(0, G.shake - h * 3.2);
  if (G.mode === 'win') G.clearT += h;
  if (G.mode === 'clear') { const was = G.clearT, end = reduced() ? 2.8 : 4.5; G.clearT += h; const k = Math.floor((G.clearT - .12) / .062); if (G.clearT > .12 && G.clearT < 1 && k !== Math.floor((was - .12) / .062)) { audio.tone({ freq: note(Math.min(19, k)), dur: .16, gain: .075, type: 'triangle', send: .25 }); if (k % 2) audio.noise({ dur: .05, gain: .1, freq: 2600 }); } if (was < JOIN && G.clearT >= JOIN) { voice(G.stage - 1, note); G.shake = .3; haptic([15, 30, 15]); for (const x of [90, W / 2, W - 90]) confetti(x, H * .5, [INK.r, INK.y, INK.g, INK.b, INK.k, '#fff6e2'], 16, 1.3); } if (G.clearT > end) nextPage(); }
}
/* 마지막 한 장: 공이 다가가면 시간이 느려지고 그 벽돌로 다가간다 */
function suspense(h) {
  let on = 0; if (G.mode === 'play' && !boss && !reduced()) { let l = null, n = 0; for (const b of bricks) if (!b.dead && b.type !== 'f' && ++n < 3) l = b; if (n === 1 && l.hp === 1) { const x = l.x + BW / 2, y = l.y + BH / 2; for (const b of balls) { const dx = x - b.x, dy = y - b.y, d = Math.hypot(dx, dy), v = Math.hypot(b.vx, b.vy) || 1; if (d < 150 && b.vx * dx + b.vy * dy > 0 && Math.abs(b.vx * dy - b.vy * dx) / v < 27) { on = 1; G.near = [x, y]; } } } }
  if (on && !G.was) { sfx.hush(); wave(G.near[0], G.near[1], .8, 40); } if (!on && G.was && G.mode === 'play') { sfx.miss(); pops.push({ x: G.near[0], y: G.near[1] - 22, t: 0, s: '아깝다', big: true }); } G.was = on; G.cine = damp(G.cine, on, on ? 11 : 6, h);
}
function stepBalls(dt) {
  const n = 3, d = dt / n;
  for (const b of balls) {
    b.trail.unshift([b.x, b.y]); if (b.trail.length > 26) b.trail.pop(); b.rot += b.vx * .022 * dt;
    for (let i = 0; i < n; i++) {
      b.x += b.vx * d; b.y += b.vy * d;
      if (b.x < b.r) { b.x = b.r; b.vx = Math.abs(b.vx); steer(b); sfx.tick(b.x); } else if (b.x > W - b.r) { b.x = W - b.r; b.vx = -Math.abs(b.vx); steer(b); sfx.tick(b.x); }
      if (b.y < b.r) { b.y = b.r; b.vy = Math.abs(b.vy); steer(b); sfx.tick(b.x); }
      if (G.mode !== 'play') { if (b.y > pad.y - 12) b.vy = -Math.abs(b.vy); continue; }
      if (b.vy > 0 && b.y + b.r >= pad.y - 7 && b.y < pad.y + 9 && Math.abs(b.x - pad.x) < pad.w / 2 + b.r * .8) {
        const off = clamp((b.x - pad.x) / (pad.w / 2), -1, 1), a = clamp(off * 1.05 + clamp(pad.v / 3600, -.2, .2), -1.16, 1.16);
        G.hits++; b.vx = Math.sin(a) * speed(); b.vy = -Math.cos(a) * speed(); b.y = pad.y - 7 - b.r; if (G.combo > 3) G.joy = .7; G.combo = 0; pad.squash = 1; sfx.pad(b.x, Math.abs(off)); haptic(5);
        for (let k = 0; k < 4; k++) bits.push({ x: b.x, y: pad.y - 6, vx: (Math.random() - .5) * 160, vy: -40 - Math.random() * 60, r: 0, vr: 8, f: k, w: 3, h: 2, c: '#fff6e2', t: 0, life: .5 });
      }
      for (const q of bricks) {
        if (q.dead) continue;
        const cx = clamp(b.x, q.x, q.x + BW), cy = clamp(b.y, q.y, q.y + BH), dx = b.x - cx, dy = b.y - cy, dd = dx * dx + dy * dy;
        if (dd >= b.r * b.r) continue;
        const vx = b.vx, vy = b.vy;
        if (G.timers.pierce && q.type !== 'f') { q.hp = 1; damage(q, vx, vy); continue; }
        if (dd > 1e-6) { const l = Math.sqrt(dd); bounce(b, dx / l, dy / l); b.x = cx + dx / l * (b.r + .01); b.y = cy + dy / l * (b.r + .01); }
        else { const l = b.x - q.x, r = q.x + BW - b.x, t = b.y - q.y, u = q.y + BH - b.y, m = Math.min(l, r, t, u); if (m === l) { b.vx = -Math.abs(vx); b.x = q.x - b.r; } else if (m === r) { b.vx = Math.abs(vx); b.x = q.x + BW + b.r; } else if (m === t) { b.vy = -Math.abs(vy); b.y = q.y - b.r; } else { b.vy = Math.abs(vy); b.y = q.y + BH + b.r; } }
        steer(b); damage(q, vx, vy); break;
      }
      if (boss && !boss.dead) {
        for (const g of [boss, ...boss.segs]) { const dx = b.x - g.x, dy = b.y - g.y, l = Math.hypot(dx, dy); if (l < g.r + b.r && l > 0) { if (b.vx * dx + b.vy * dy < 0) { bounce(b, dx / l, dy / l); hurtBoss(g, G.timers.pierce ? 2 : 1); } b.x = g.x + dx / l * (g.r + b.r); b.y = g.y + dy / l * (g.r + b.r); steer(b); break; } }
        for (const f of boss.flames) if (!f.dead && Math.hypot(b.x - f.x, b.y - f.y) < 20) { f.dead = true; sfx.tear(f.x); G.combo++; score(60, f.x, f.y); confetti(f.x, f.y, [INK.o, INK.y], 14); }
      }
    }
  }
  balls = balls.filter((b) => b.y < H + 24);
}

/* ---------- 그리기 ---------- */
function drawIcon(x, kind, s = 1) {
  x.save(); x.scale(s, s); x.fillStyle = x.strokeStyle = '#fff8ea'; x.lineWidth = 2; x.lineCap = x.lineJoin = 'round'; x.beginPath();
  if (kind === 'multi') { for (const [a, b] of [[-6, 3], [0, -4], [6, 3]]) { x.moveTo(a + 3, b); x.arc(a, b, 3, 0, 7); } x.fill(); }
  else if (kind === 'wide') { x.moveTo(-9, 0); x.lineTo(9, 0); x.moveTo(-5, -4); x.lineTo(-9, 0); x.lineTo(-5, 4); x.moveTo(5, -4); x.lineTo(9, 0); x.lineTo(5, 4); x.stroke(); }
  else if (kind === 'plane') { x.moveTo(-8, 1); x.lineTo(9, -6); x.lineTo(2, 7); x.lineTo(-1, 2.4); x.closePath(); x.fill(); }
  else if (kind === 'pierce') { x.moveTo(0, -8); x.lineTo(3, 5); x.lineTo(-3, 5); x.closePath(); x.fill(); x.fillRect(-4, 6, 8, 2); }
  else if (kind === 'slow') { for (const [y, l] of [[-4, 7], [1, 9], [6, 5]]) { x.moveTo(-8, y); x.quadraticCurveTo(-3, y - 4, 0, y); x.quadraticCurveTo(3, y + 3, l, y); } x.stroke(); }
  else { x.moveTo(0, 7); x.bezierCurveTo(-13, -2, -6, -10, 0, -4); x.bezierCurveTo(6, -10, 13, -2, 0, 7); x.fill(); }
  x.restore();
}
function drawTag(x, kind) {
  x.save(); x.fillStyle = 'rgba(50,20,10,.3)'; x.fillRect(-15, -8, 34, 22); x.restore();
  const c = POWERS[kind].c; poly(x, [[-18, -11], [18, -11], [18, 11], [-18, 11]], lit(c, -.08)); poly(x, [[-18, -11], [18, -11], [-18, 11]], lit(c, .06));
  x.strokeStyle = 'rgba(255,250,235,.7)'; x.lineWidth = 1.2; x.strokeRect(-16, -9, 32, 18); drawIcon(x, kind);
}
function drawPad(x) {
  const w = pad.w, h = 15, y = pad.y + pad.squash * 3; x.save(); x.translate(pad.x, y); x.rotate(pad.tilt); x.scale(1 + pad.squash * .05, 1 - pad.squash * .22);
  x.fillStyle = 'rgba(40,15,8,.32)'; x.beginPath(); x.roundRect(-w / 2 + 3, -h / 2 + 7, w, h, 3); x.fill();
  const c = G.timers.pierce ? INK.p : '#c23a2a', cr = pad.crumple > 0;
  poly(x, [[-w / 2, -h / 2 + 3], [-w / 2 + 12, -h / 2], [w / 2 - 12, -h / 2], [w / 2, -h / 2 + 3], [w / 2 - 7, h / 2], [-w / 2 + 7, h / 2]], c);
  poly(x, [[-w / 2, -h / 2 + 3], [-w / 2 + 12, -h / 2], [w / 2 - 12, -h / 2], [w / 2, -h / 2 + 3], [0, 0]], lit(c, .22));
  poly(x, [[-w / 2, -h / 2 + 3], [-w / 2 + 22, -h / 2 + 1], [-w / 2 + 7, h / 2]], '#fff1d4'); poly(x, [[w / 2, -h / 2 + 3], [w / 2 - 22, -h / 2 + 1], [w / 2 - 7, h / 2]], '#eed9b2');
  face(x); if (cr) { x.strokeStyle = 'rgba(40,10,10,.5)'; x.lineWidth = 1.2; x.beginPath(); for (let i = 0; i < 7; i++) { const a = -w / 2 + 10 + i * (w - 20) / 6; x.moveTo(a - 4, -6); x.lineTo(a + 3, 0); x.lineTo(a - 2, 6); } x.stroke(); }
  if (G.timers.plane) for (const s of [-1, 1]) { x.save(); x.translate(s * (w / 2 - 12), -13); drawPlane(x); x.restore(); }
  x.restore();
}
/* 막대에 붙인 종이 눈: 공을 따라보고, 놓치면 질끈 감는다 */
function face(x) {
  const b = balls.reduce((p, q) => (!p || q.y > p.y ? q : p), null), dx = (b ? b.x : W / 2) - pad.x, dy = (b ? b.y : 0) - pad.y + 12, l = Math.hypot(dx, dy) || 1, wide = G.cine > .3 || G.combo > 4 ? 1.25 : 1, shut = G.t % 3.1 > 2.98;
  for (const m of [-1, 1]) { const a = m * 19, y = -12, r = 8.2 * wide; x.fillStyle = 'rgba(40,15,8,.3)'; x.beginPath(); x.arc(a + 2, y + 3, r, 0, 7); x.fill(); x.fillStyle = '#fffaf0'; x.beginPath(); x.arc(a, y, r, 0, 7); x.fill(); x.strokeStyle = x.fillStyle = '#2b1f1a'; x.lineWidth = 2.4; x.lineCap = 'round'; x.beginPath();
    if (G.faint > 0) { x.moveTo(a - 3.4, y - 3.4); x.lineTo(a + 3.4, y + 3.4); x.moveTo(a + 3.4, y - 3.4); x.lineTo(a - 3.4, y + 3.4); x.stroke(); } else if (G.joy > 0) { x.arc(a, y + 2, 4.4, Math.PI * 1.08, Math.PI * 1.92); x.stroke(); } else if (shut) { x.moveTo(a - 4.4, y); x.lineTo(a + 4.4, y); x.stroke(); } else { x.arc(a + dx / l * 3.4 * wide, y + dy / l * 3.4 * wide, 4.3, 0, 7); x.fill(); } }
}
function drawPlane(x) { poly(x, [[0, -11], [7, 8], [0, 4]], '#cfdcea'); poly(x, [[0, -11], [-7, 8], [0, 4]], '#fffaf0'); poly(x, [[0, -11], [1.6, 9], [-1.6, 9]], '#8fa9c4'); }
function drawBoss(x) {
  const B = boss, all = [...B.segs].reverse();
  x.fillStyle = 'rgba(30,5,5,.34)'; for (const g of [...all, B]) if (!g.gone) { x.beginPath(); x.ellipse(g.x + 7, g.y + 14, g.r * 1.1, g.r * .85, 0, 0, 7); x.fill(); }
  for (const g of all) { if (g.gone) continue; const r = g.r, c = g.hurt > .5 ? '#fff6e2' : g.hp < 2 ? '#e58c55' : g.i % 2 ? '#d2452f' : '#e7a23c';
    x.save(); x.translate(g.x, g.y); x.rotate(g.a); const w = Math.sin(G.t * 5 - g.i * .8) * 5;
    poly(x, [[-3, -r], [-14, -r - 13 - w], [8, -r + 3]], lit('#f3c44a', -.05)); poly(x, [[-3, r], [-14, r + 13 + w], [8, r - 3]], lit('#f3c44a', -.3));
    poly(x, [[r + 3, 0], [0, -r], [-r, 0]], lit(c, .18)); poly(x, [[r + 3, 0], [0, r], [-r, 0]], lit(c, -.2)); poly(x, [[r * .4, 0], [0, -r], [-r, 0]], lit(c, .02));
    if (g.hp < 2) { x.strokeStyle = '#fff6e2'; x.lineWidth = 2; x.beginPath(); x.moveTo(-4, -r * .7); x.lineTo(3, -2); x.lineTo(-3, r * .6); x.stroke(); }
    x.restore(); }
  if (!B.gone) { const c = B.hurt > .5 ? '#fff6e2' : '#d2452f', o = B.open * 9, flip = Math.cos(B.a || 0) < 0 ? -1 : 1;
    x.save(); x.translate(B.x, B.y); x.scale(flip * 1.16, 1.16); x.rotate(clamp(Math.sin(B.a || 0) * .5, -.4, .4));
    poly(x, [[-10, -14], [-40, -34], [-20, -6]], '#f3c44a'); poly(x, [[-2, -18], [-16, -44], [8, -16]], lit('#f3c44a', -.15));
    poly(x, [[-24, -4], [-42, 6], [-22, 16]], lit('#e7a23c', -.12)); poly(x, [[-6, 10], [30, 9 + o], [6, 20 + o], [-16, 18]], lit(c, -.32));
    if (B.open > 0) poly(x, [[4, 6], [26, 8], [24, 9 + o], [2, 12 + o]], '#5a1420');
    poly(x, [[-24, -4], [-6, -20], [16, -14], [34, 0], [30, 8], [-6, 11], [-20, 16]], c); poly(x, [[-24, -4], [-6, -20], [16, -14], [4, -2]], lit(c, .24)); poly(x, [[4, -2], [16, -14], [34, 0], [30, 8]], lit(c, .08)); poly(x, [[-24, -4], [4, -2], [-6, 11], [-20, 16]], lit(c, -.16));
    poly(x, [[12, 8], [16, 15], [20, 8]], '#fff8ea'); poly(x, [[23, 8], [26, 14], [29, 8]], '#fff8ea');
    x.fillStyle = '#fff8ea'; x.beginPath(); x.ellipse(7, -8, 6, 5, .2, 0, 7); x.fill(); x.fillStyle = '#2b1410'; x.beginPath(); x.arc(8.6, -7.6, 2.5, 0, 7); x.fill();
    const wv = Math.sin(G.t * 6) * 4; x.strokeStyle = '#f3c44a'; x.lineWidth = 2; x.beginPath(); x.moveTo(31, 3); x.quadraticCurveTo(44, 8 + wv, 50, -4 + wv); x.stroke(); x.restore(); }
  for (const f of B.flames) { x.save(); x.translate(f.x, f.y); x.rotate(f.t * 6); const R = 12; for (let i = 0; i < 7; i++) { const a = i / 7 * 6.283; poly(x, [[0, 0], [Math.cos(a) * (R + 4), Math.sin(a) * (R + 4)], [Math.cos(a + .75) * R * .7, Math.sin(a + .75) * R * .7]], i % 2 ? '#f3c44a' : '#ee7a32'); } x.restore(); }
  if (!B.dead && B.t > 1) { const w = 210; x.fillStyle = 'rgba(40,8,8,.5)'; x.fillRect(W / 2 - w / 2 - 3, 13, w + 6, 14); x.fillStyle = '#f3c44a'; x.fillRect(W / 2 - w / 2, 16, w * Math.max(0, B.hp / B.max), 8); }
}
const RIBBON = [INK.r, INK.o, INK.y, INK.g, INK.b, INK.p];
function drawField(x) {
  const par = reduced() ? 0 : (pad.x / W - .5);
  layers.forEach((l, i) => x.drawImage(l, -layers.margin - par * i * 11, 0, W + layers.margin * 2, H));
  if (G.shake > 0 && !reduced()) x.translate(Math.sin(G.t * 91) * G.shake * 6, Math.cos(G.t * 77) * G.shake * 5);
  if (G.cine > .01 && G.near) { const z = 1 + .75 * G.cine * G.cine; x.translate(G.near[0] * (1 - z), G.near[1] * (1 - z)); x.scale(z, z); x.fillStyle = `rgba(40,16,8,${.34 * G.cine})`; x.fillRect(-20, -20, W + 40, H + 40); }
  if (G.combo > 2 && G.mode === 'play') { const k = 1 + .25 * Math.max(0, 1 - G.quiet * 6); x.save(); x.translate(W / 2, H * .54); x.scale(k, k); x.font = '150px Jua, sans-serif'; x.textAlign = 'center'; x.fillStyle = 'rgba(60,25,10,.16)'; x.fillText(G.combo, 5, 58); x.fillStyle = 'rgba(255,250,235,.72)'; x.fillText(G.combo, 0, 50); x.restore(); }
  if (G.mode === 'clear') drawAlive(x, G.stage - 1, bricks, G.clearT, H, reduced()); if (G.mode === 'win' && G.clearT > 0) parade(x, G.clearT, H, STAGES);
  if (boss) drawBoss(x);
  for (const b of bricks) { if (b.dead) continue;
    const e = clamp((G.intro - .1 - (b.r * .035 + b.c * .018)) / .32), k = reduced() ? 1 : e <= 0 ? 0 : 1 + 2.2 * (e - 1) ** 3 + 1.2 * (e - 1) ** 2; if (k <= 0) continue;
    const img = brick(b.color, b.type, b.v), p = img.pad; x.save(); const hp = b.hop ? Math.sin(b.hop * 3.14) * b.wk : 0; x.translate(b.x + BW / 2, b.y + BH / 2 + b.kick * -3 - hp * 13); x.rotate((b.kick * .05 + hp * .16) * (b.c % 2 ? 1 : -1) + (b.fr || 0)); x.scale(1 + b.kick * .06, k); x.drawImage(img, -BW / 2 - p, -BH / 2 - p, BW + p * 2, BH + p * 2); x.restore(); }
  for (const q of halves) { x.save(); x.translate(q.x, q.y); x.rotate(q.r); x.scale(1, .35 + .65 * Math.abs(Math.cos(q.fold))); x.drawImage(q.img, -BW / 2 - 6, -BH / 2 - 6, BW + 12, BH + 12); x.restore(); }
  for (const d of drops) { x.save(); x.translate(d.x, d.y); x.rotate(Math.sin(d.t * 2.6) * .3); drawTag(x, d.kind); x.restore(); }
  for (const p of planes) { x.save(); x.translate(p.x, p.y); x.rotate(Math.cos(p.t * 9) * .14); drawPlane(x); x.restore(); }
  if (G.mode === 'serve' && G.flip < .3) { const a = aim(); x.fillStyle = 'rgba(255,250,235,.95)'; x.strokeStyle = 'rgba(80,40,20,.45)'; for (let i = 1; i < 8; i++) { x.beginPath(); x.arc(pad.x + Math.sin(a) * (22 + i * 17), pad.y - 17 - Math.cos(a) * (22 + i * 17), 4 - i * .32, 0, 7); x.fill(); x.stroke(); } }
  drawPad(x);
  for (const b of balls) {
    const t = b.trail; if (t.length > 3 && G.mode !== 'serve') { const c = G.timers.pierce ? '#c9a8dc' : '#fff8ea', rb = G.combo > 3, sh = Math.floor(G.t * 14); for (let i = t.length - 2; i > 0; i -= 1) { x.globalAlpha = (rb ? .9 : .5) * (1 - i / t.length); x.strokeStyle = rb ? RIBBON[(Math.floor(i / 3) + sh) % 6] : c; x.lineWidth = b.r * 1.5 * (1 - i / t.length); x.beginPath(); x.moveTo(t[i][0], t[i][1]); x.lineTo(t[i - 1][0], t[i - 1][1]); x.stroke(); } x.globalAlpha = 1; }
    x.fillStyle = 'rgba(40,15,8,.3)'; x.beginPath(); x.arc(b.x + 4, b.y + 7, b.r, 0, 7); x.fill();
    x.save(); x.translate(b.x, b.y); x.rotate(b.rot); x.drawImage(ballImg, -b.r - 4, -b.r - 4, b.r * 2 + 8, b.r * 2 + 8); x.restore();
  }
  for (const p of bits) {
    if (p.ring) { const k = p.t / p.life; x.strokeStyle = `rgba(255,246,220,${(1 - k) * .9})`; x.lineWidth = 9 * (1 - k); x.beginPath(); x.arc(p.x, p.y, 14 + k * 74, 0, 7); x.stroke(); continue; }
    x.globalAlpha = clamp((p.life - p.t) * 4); x.save(); x.translate(p.x, p.y); x.rotate(p.r); x.scale(1, Math.cos(p.t * 9 + p.f)); x.fillStyle = p.c; x.fillRect(-p.w / 2, -p.h / 2, p.w, p.h); x.restore(); x.globalAlpha = 1; }
  x.textAlign = 'center'; x.lineJoin = 'round';
  for (const p of pops) { const k = clamp(p.t / .16), a = clamp((1.25 - p.t) * 4), sz = p.big ? 24 : 21; x.globalAlpha = a; x.font = `${sz}px Jua, sans-serif`; x.save(); x.translate(clamp(p.x, 50, W - 50), p.y - p.t * 34); x.scale(.6 + k * .4 + Math.sin(k * 3.14) * .25, .6 + k * .4 + Math.sin(k * 3.14) * .25); x.lineWidth = 6; x.strokeStyle = '#fff8ea'; x.strokeText(p.s, 0, 0); x.fillStyle = '#a83020'; x.fillText(p.s, 0, 0); x.restore(); x.globalAlpha = 1; }
  if (G.mode === 'serve' && G.serveT > .5 && G.flip <= 0 && !G.launched) label(x, matchMedia('(pointer: coarse)').matches ? '밀어서 움직이고, 떼면 공이 나가요' : '마우스로 움직이고, 누르면 공이 나가요', H * .72);
}
function label(x, s, y) { x.font = '19px Jua, sans-serif'; const w = x.measureText(s).width + 30; x.fillStyle = 'rgba(70,30,15,.25)'; x.fillRect(W / 2 - w / 2 + 3, y - 20, w, 34); x.fillStyle = '#fff8ea'; x.fillRect(W / 2 - w / 2, y - 24, w, 34); x.fillStyle = '#5a3a26'; x.fillText(s, W / 2, y); }
function render() {
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.save(); ctx.beginPath(); ctx.rect(F.x, F.y, F.w, F.h); ctx.clip(); ctx.translate(F.x, F.y); ctx.scale(F.s, F.s); drawField(ctx); ctx.restore();
  if (G.flip > 0 && flipImg) { // 책장이 왼쪽으로 넘어간다
    const t = 1 - G.flip, e = t * t * (3 - 2 * t), a = Math.cos(e * Math.PI / 2 * .999), w = F.w * a, n = 24;
    ctx.save(); ctx.beginPath(); ctx.rect(F.x, F.y - 30, F.w, F.h + 60); ctx.clip();
    ctx.fillStyle = `rgba(30,10,5,${.42 * (1 - e)})`; ctx.fillRect(F.x + w, F.y, 46 * (1 - e) + 8, F.h);
    for (let i = 0; i < n; i++) { const u = i / n, lift = Math.sin(u * Math.PI * .5) * 40 * Math.sin(e * Math.PI), x0 = F.x + w * u; ctx.drawImage(flipImg, flipImg.width * u, 0, flipImg.width / n, flipImg.height, x0, F.y - lift, w / n + .7, F.h + lift * 1.6); ctx.fillStyle = `rgba(40,16,8,${.5 * e * u})`; ctx.fillRect(x0, F.y - lift, w / n + .7, F.h + lift * 1.6); }
    ctx.restore();
  }
  ctx.drawImage(boardImg, 0, 0, boardImg.width / dpr, boardImg.height / dpr);
  if (tickHud++ % 6 === 0) powersHud();
}
let tickHud = 0, powKey = '';

/* ---------- 화면 글자 ---------- */
const HEART = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.5 19 5l3 7-3 6.500-7 3-7-3L2 12l3-7z" fill="#fff8ea" stroke="#8c5a3c" stroke-width="1.6"/><path d="m5 5 7 7 7-7M12 12v9.500M2 12h10" stroke="#c9a57c" stroke-width="1.2" fill="none"/></svg>';
function hud() {
  $('#score').textContent = G.score.toLocaleString('ko-KR'); $('#best').textContent = save.best.toLocaleString('ko-KR');
  $('#st-no').textContent = G.stage; $('#st-name').textContent = STAGES[G.stage - 1].name + (G.lap ? ` · ${G.lap + 1}바퀴` : '');
  const n = Math.max(3, G.lives); $('#lives').innerHTML = Array.from({ length: n }, (_, i) => (i < G.lives ? HEART : HEART.replace('<svg', '<svg class="off"'))).join(''); $('#lives').setAttribute('aria-label', `남은 공 ${G.lives}개`);
}
function powersHud() {
  const ks = Object.keys(G.timers), el = $('#powers'), key = ks.join();
  if (key !== powKey) { powKey = key; el.innerHTML = ks.map((k) => `<span style="--c:${POWERS[k].c}">${POWERS[k].name}<i></i></span>`).join(''); }
  ks.forEach((k, i) => { const b = el.children[i]?.querySelector('i'); if (b) b.style.transform = `scaleX(${clamp(G.timers[k] / POWERS[k].t)})`; });
}
function card(tag, title, body, acts) {
  $('#c-tag').textContent = tag; $('#c-title').textContent = title; $('#c-body').textContent = body; const box = $('#c-acts'); box.replaceChildren();
  acts.forEach(([t, fn, go]) => { const b = document.createElement('button'); b.className = 'k-btn' + (go ? ' k-btn--go' : ''); b.textContent = t; b.onclick = fn; box.append(b); });
  $('#card').hidden = false; cv.style.cursor = 'default'; box.firstChild?.focus({ preventScroll: true });
}
function hideCard() { $('#card').hidden = true; cv.style.cursor = ''; G.newBest = false; }
function openSheet() {
  G.paused = true; keys.clear(); const box = $('#pages'); box.replaceChildren();
  STAGES.forEach((S, i) => { const b = document.createElement('button'), on = i < save.open, c = sheet(180, 124), x = c.getContext('2d'); b.disabled = !on; if (i + 1 === G.stage) b.className = 'is-now';
    const T = SCENES[i]; x.fillStyle = on ? T.sky[0] : '#d8c6a5'; x.fillRect(0, 0, 180, 124); if (on) { x.fillStyle = T.hills[1]; x.beginPath(); x.moveTo(0, 124); x.lineTo(0, 100); x.quadraticCurveTo(60, 80, 100, 100); x.quadraticCurveTo(140, 116, 180, 92); x.lineTo(180, 124); x.fill(); }
    if (S.boss) { x.fillStyle = on ? '#d2452f' : '#b9a17c'; for (let k = 0; k < 8; k++) { x.beginPath(); x.arc(40 + k * 14, 58 + Math.sin(k) * 16, 12 - k * .8, 0, 7); x.fill(); } }
    else S.map.forEach((row, r) => [...row].forEach((ch, k) => { if (ch === '.') return; x.fillStyle = on ? INK[ch.toLowerCase()] || (ch === '#' ? '#c9ced3' : ch === '*' ? INK.r : INK.y) : '#b9a17c'; x.fillRect(30 + k * 12, 14 + r * 9, 11, 8); }));
    texture(x, 180, 124); b.append(c, on ? `${i + 1}. ${S.name}` : `${i + 1}. 아직 못 펼침`); b.onclick = () => { closeSheet(); newGame(i + 1); }; box.append(b); });
  $('#sheet').hidden = false; $('#b-close').focus({ preventScroll: true });
}
function closeSheet() { $('#sheet').hidden = true; G.paused = false; }
const LEG = [['2', 'n', '테이프로 붙인 두 겹. 두 번 맞혀야 해요.'], ['x', 'r', '폭죽. 둘레의 벽돌까지 함께 터져요.'], ['q', 'k', '선물. 도움 쪽지가 꼭 나와요.'], ['f', 'w', '은박. 폭죽으로만 찢어지고, 남아 있어도 돼요.']];
for (const [t, c, s] of LEG) { const li = document.createElement('li'), k = sheet(110, 66), x = k.getContext('2d'); x.drawImage(brick(c, t, 1), 0, 0, 110, 66); li.append(k, s); $('#legend').append(li); }
for (const k in POWERS) { const li = document.createElement('li'), c = sheet(110, 66), x = c.getContext('2d'); x.translate(55, 33); x.scale(2.2, 2.2); drawTag(x, k); li.append(c, `${POWERS[k].name}. ${POWERS[k].say}.`); $('#legend').append(li); }

/* ---------- 입력 ---------- */
let touch = null;
const toField = (cx) => (cx - F.x) / F.s;
addEventListener('pointermove', (e) => { if (G.paused) return; if (e.pointerType === 'touch') { if (touch && e.pointerId === touch.id) { pad.tx += (e.clientX - touch.x) / F.s * 1.3; touch.x = e.clientX; } } else pad.tx = toField(e.clientX); });
cv.addEventListener('pointerdown', (e) => { audio.ensure(); const fy = (e.clientY - F.y) / F.s; if (G.mode === 'clear') { if (G.clearT > JOIN + 1) { nextPage(); return; } } if (G.mode === 'serve' || G.mode === 'over' || G.mode === 'win' || (e.pointerType === 'touch' && fy < H * .55)) poke(clamp(toField(e.clientX), 0, W), clamp(fy, 0, H)); if (e.pointerType === 'touch') touch = { id: e.pointerId, x: e.clientX }; else { pad.tx = toField(e.clientX); launch(); G.launched = true; } });
addEventListener('pointerup', (e) => { if (touch && e.pointerId === touch.id) { touch = null; if (G.mode === 'serve' && G.serveT > .15) { launch(); G.launched = true; } } });
addEventListener('pointercancel', () => { touch = null; });
addEventListener('keydown', (e) => {
  const k = { ArrowLeft: 'l', a: 'l', ArrowRight: 'r', d: 'r' }[e.key]; audio.ensure();
  if (e.key === 'Escape' || e.key === 'p') { if (G.paused) closeSheet(); else openSheet(); return; }
  if (G.paused) return;
  if (k) { keys.add(k); e.preventDefault(); } else if ((e.key === ' ' || e.key === 'ArrowUp') && e.target.tagName !== 'BUTTON') { e.preventDefault(); launch(); G.launched = true; }
});
addEventListener('keyup', (e) => { const k = { ArrowLeft: 'l', a: 'l', ArrowRight: 'r', d: 'r' }[e.key]; if (k) { keys.delete(k); pad.tx = pad.x; } });
addEventListener('blur', () => keys.clear());
$('#b-pages').onclick = (e) => { audio.ensure(); e.currentTarget.blur(); openSheet(); };
$('#b-close').onclick = closeSheet; audio.bindMute($('#b-mute'));

makeStage(1);
loop({ hz: 120, step, render });
window.__lab = { G, pad, wave, clear: () => clearStage(W / 2, H * .3), get bricks() { return bricks; }, get balls() { return balls; }, get boss() { return boss; }, F: () => F, field: () => ({ W, H }), go: newGame, leave(n) { const l = bricks.filter((b) => !b.dead && b.type !== 'f'); l.slice(n).forEach((b) => { b.dead = true; }); }, weaken() { boss.segs.length = 2; boss.hp = 1; }, drop };
