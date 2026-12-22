import { loop, fitCanvas, audio, reduced, haptic, $, clamp, lerp, damp } from '../lib/kit.js';
import { VEG, mole, mound, field, daisy, sprite, canvas } from './clay.js';

const cv = $('#cv'), x = cv.getContext('2d'), lab = window.WonderLab, rnd = (a, b) => a + Math.random() * (b - a), pick = (a) => a[Math.floor(Math.random() * a.length)], coarse = matchMedia('(pointer: coarse)').matches;
const DISHES = [['된장찌개', ['potato', 'zucchini', 'onion']], ['뭇국', ['radish', 'radish', 'onion']], ['가지볶음', ['eggplant', 'eggplant', 'onion']], ['감자조림', ['potato', 'potato', 'pepper']], ['배추겉절이', ['cabbage', 'pepper', 'onion']], ['애호박전', ['zucchini', 'zucchini', 'pepper']], ['깍두기', ['radish', 'radish', 'pepper', 'onion']], ['비빔밥', ['carrot', 'zucchini', 'radish', 'eggplant']], ['채소튀김', ['carrot', 'potato', 'eggplant', 'pepper']], ['배추된장국', ['cabbage', 'cabbage', 'onion', 'pepper']]];
const KINDS = Object.keys(VEG).filter((k) => k !== 'gold'), LEN = 70;
const data = (() => { const e = lab?.load?.()?.['whack-mole'] || {}; return { best: Number.isFinite(+e.best?.score) ? +e.best.score : 0, dishes: Array.isArray(e.dishes) ? e.dishes.filter((n) => DISHES.some((d) => d[0] === n)) : [] }; })();
const G = { mode: 'demo', t: 0, left: LEN, score: 0, streak: 0, top: 0, dish: null, got: [], next: 0, made: [], hush: 0, spawnT: .2, shake: 0, id: 0, beat: 0, last: '' };
let holes = [], fly = [], pops = [], dust = [], bits = [], bg = null, spr = {}, W = 1, H = 1, D = 1, u = 100;

/* ═════ 소리: 나무 실로폰과 흙 ═════ */
const live = () => G.mode === 'play', SC = [392, 440, 494, 587, 659, 784, 880, 988, 1175], tone = (f, d = .16, g = .1, o = {}) => live() && audio.tone({ freq: f, dur: d, gain: g, type: 'triangle', send: .12, ...o });
const sfx = {
  up: (p) => live() && audio.noise({ dur: .07, gain: .05, freq: 420, slideTo: 760, pan: p }), get(n, p) { const f = SC[Math.min(SC.length - 1, n)]; tone(f, .22, .15, { pan: p }); tone(f * 4, .05, .05, { pan: p, type: 'sine' }); if (live()) audio.noise({ dur: .05, gain: .13, freq: 900, slideTo: 1900, pan: p }); },
  meh() { tone(262, .13, .1); }, dirt: () => live() && audio.noise({ dur: .09, gain: .12, freq: 260, slideTo: 140 }), tug(n) { tone(196 * (1 + n * .12), .1, .14, { slideTo: 240 * (1 + n * .12) }); }, wake() { tone(180, .5, .16, { slideTo: 88, type: 'sawtooth' }); tone(90, .5, .16); }, dish() { [0, 2, 4, 5, 7].forEach((i, k) => live() && audio.tone({ freq: SC[i], at: audio.now + k * .075, dur: .26, gain: .12, type: 'triangle', send: .22 })); }, tick() { tone(1046, .04, .07); }, end() { [784, 659, 587, 392].forEach((f, k) => audio.tone({ freq: f, at: audio.now + k * .13, dur: .3, gain: .11, type: 'triangle', send: .25 })); }
};

/* ═════ 밭 ═════ */
function layout(w, h, d) {
  W = w; H = h; D = d; const tall = w < h, cols = tall ? 3 : 4, rows = tall ? 4 : 3, top = h < 500 ? 62 : tall ? 128 : 116, bot = h < 500 ? 62 : 78, ah = h - top - bot; u = Math.min((w - 16) / cols / 1.05, ah / (rows * .9 + .24), 236); const sx = Math.min(u * 1.2, (w - 16) / cols), sy = Math.min(ah / (rows + .2), u * 1.1), y0 = top + (ah - sy * (rows - 1)) / 2 + u * .27;
  const old = holes; holes = Array.from({ length: rows * cols }, (_, i) => ({ up: 0, st: 'off', t: 0, squash: 0, ...old[i], i, x: w / 2 + (i % cols - (cols - 1) / 2) * sx, y: y0 + Math.floor(i / cols) * sy })); bg = field(w, h, d, holes, u);
  const s = u / 170 * Math.min(d, 2); spr = { back: sprite(170, 80, s, (c, k) => mound(c, k, false)), front: sprite(170, 80, s, (c, k) => mound(c, k, true)), daisy: sprite(40, 40, s, daisy) }; for (const m of ['hold', 'empty', 'sleep', 'mad', 'baby']) spr[m] = sprite(120, 150, s, (c, k) => mole(c, k, m)); for (const k in VEG) spr[k] = sprite(80, 92, s, VEG[k].d);
  const b = bg.getContext('2d'), q = bg.width / w; b.scale(q, q); const g = u / 170; for (const o of holes) { b.fillStyle = 'rgba(70,34,12,.25)'; b.beginPath(); b.ellipse(o.x + 5 * g, o.y + 14 * g, 88 * g, 32 * g, 0, 0, 7); b.fill(); } const L = holes[0].x - u, R = holes.at(-1).x + u; for (let i = 0; i < 26; i++) { const px = ((i * 197) % 1000) / 1000 * w, py = ((i * 389 + 70) % 1000) / 1000 * h; if (px > L - 14 && px < R + 14 && py > holes[0].y - u && py < holes.at(-1).y + u * .8 || py < 74) continue; const z = 40 * g * (.7 + (i % 4) * .16); b.drawImage(spr.daisy, px - z / 2, py - z / 2, z, z); } slotsUI();
}
fitCanvas(cv, { ctx: x, onResize: layout });

/* ═════ 차림표 ═════ */
function slotsUI() { const e = $('#slots'); if (!e || !G.dish) return; $('#dish').textContent = G.dish[0]; e.replaceChildren(...G.dish[1].map((k, i) => { const c = canvas(92, 104); c.getContext('2d').drawImage(spr[k], 0, 0, 92, 104 * 1); if (G.got[i]) c.className = 'got'; c.setAttribute('role', 'img'); c.setAttribute('aria-label', VEG[k].n + (G.got[i] ? ' 받음' : ' 필요')); return c; })); }
function nextDish() { const n = G.made.length, pool = DISHES.filter((d) => (n < 2 ? d[1].length === 3 : true) && !G.made.slice(-5).includes(d[0]) && d !== G.dish), fresh = pool.filter((d) => !data.dishes.includes(d[0])); G.dish = pick(fresh.length && Math.random() < .6 ? fresh : pool); G.got = G.dish[1].map(() => 0); slotsUI(); }
const need = () => G.dish[1].filter((_, i) => !G.got[i]);

/* ═════ 두더지 ═════ */
const heat = () => clamp(G.t / LEN);
function spawn() {
  const k = heat(), free = holes.filter((o) => o.st === 'off' && o.i !== G.last), demo = G.mode !== 'play'; if (!free.length) return; const o = pick(free); G.last = o.i; const r = Math.random(), asleep = holes.filter((q) => q.kind === 'sleep' && q.st !== 'off').length; let kind = 'hold'; o.veg = null; o.pull = 1;
  if (r < (demo ? .16 : lerp(.02, .2, k)) && asleep < 3 && G.t > 6) kind = 'sleep'; else if (!demo && G.t > 14 && r > 1 - lerp(.06, .17, k)) kind = 'mad'; else if (!demo && G.t > 10 && Math.random() < .035) kind = 'baby';
  if (kind === 'hold' || kind === 'mad') { const n = need(), shown = holes.filter((q) => q.st !== 'off' && q.veg).map((q) => q.veg); o.veg = Math.random() < .035 && !demo ? 'gold' : Math.random() < (n.some((v) => shown.includes(v)) ? .45 : .9) && n.length ? pick(n) : pick(KINDS); if (kind === 'mad') { if (o.veg === 'gold') o.veg = pick(n.length ? n : KINDS); o.pull = 3; } }
  o.kind = kind; o.st = 'up'; o.t = 0; o.squash = 0; o.id = ++G.id; o.hold = lerp(1.75, .82, k) * (kind === 'sleep' ? 1.5 : kind === 'mad' ? 1.45 : kind === 'baby' ? 1.1 : o.veg === 'gold' ? .75 : 1) * rnd(.9, 1.15) * (demo ? 1.4 : 1); sfx.up(pan(o)); for (let i = 0; i < 4; i++) crumb(o);
}
const pan = (o) => clamp((o.x / W * 2 - 1) * .6, -.6, .6), crumb = (o, v = 1) => { if (!reduced()) dust.push({ x: o.x + rnd(-.3, .3) * u, y: o.y - .03 * u, vx: rnd(-1, 1) * u * v, vy: -rnd(.9, 2.2) * u * v, r: rnd(.012, .03) * u, t: 0, c: pick(['#7d4c2b', '#9d6840', '#b98458']) }); }, pop = (s, o, c = '#fff8e4', big = 1) => { if (G.mode === 'play') pops.push({ s, x: clamp(o.x, 60, W - 60), y: o.y - u * .72, t: 0, c, big }); };
const leave = (o, st = 'down') => { o.st = st; o.t = 0; };
function touch(o) {
  if (!live()) return; if (o.st === 'off' || o.st === 'gone' || G.hush > 0) { sfx.dirt(); for (let i = 0; i < 5; i++) crumb(o, .8); return; } o.squash = 1;
  if (o.kind === 'sleep') { G.streak = 0; G.hush = 1.5; G.shake = 1; sfx.wake(); haptic([40, 40, 60]); pop('깼어요', o, '#ffd9c8', 1.2); o.kind = 'awake'; for (const q of holes) if (q.st !== 'off' && q !== o) leave(q); o.t = 0; o.st = 'stay'; o.hold = .8; hud(); return; }
  if (o.kind === 'baby') { G.left = Math.min(99, G.left + 4); sfx.get(6, pan(o)); haptic(12); pop('+4초', o, '#fff'); leave(o, 'gone'); return; }
  if (o.kind === 'mad' && --o.pull > 0) { sfx.tug(3 - o.pull); haptic(10); o.hold += .35; for (let i = 0; i < 3; i++) crumb(o, .7); return; }
  const v = o.veg, i = v === 'gold' ? G.got.indexOf(0) : G.dish[1].findIndex((k, j) => k === v && !G.got[j]), from = { x: o.x, y: o.y - u * .62 }; haptic(14); leave(o, 'gone');
  if (i < 0) { G.streak = 0; G.score += 2; sfx.meh(); pop('+2', o, '#f4dcae', .8); fly.push({ v, ...from, tx: W / 2, ty: H + u, t: 0 }); hud(); return; }
  G.streak++; G.top = Math.max(G.top, G.streak); const m = mult(), p = (v === 'gold' ? 50 : o.kind === 'mad' ? 25 : 10) * m; G.score += p; G.got[i] = 1; sfx.get(Math.min(8, G.streak - 1), pan(o)); pop(`+${p}`, o); for (let k = 0; k < 6; k++) crumb(o); const r = $('#slots').children[i]?.getBoundingClientRect(); fly.push({ v, ...from, tx: r ? r.x + r.width / 2 : W / 2, ty: r ? r.y + r.height / 2 : 50, t: 0, i, dish: G.dish }); if (!G.got.includes(0)) finish(); hud();
}
const mult = () => 1 + Math.min(3, Math.floor(G.streak / 4));
function finish() { const n = G.dish[0], add = 40 + G.dish[1].length * 10; G.score += add; G.left = Math.min(99, G.left + (G.made.length < 8 ? 2 : 1)); G.made.push(n); if (!data.dishes.includes(n)) { data.dishes.push(n); G.fresh.push(n); lab?.record({ dishes: data.dishes }); } G.next = .5; sfx.dish(); haptic([14, 40, 20]); const w = $('#want'); w.classList.remove('done'); void w.offsetWidth; w.classList.add('done'); G.pend = `${n} 완성`; bits = reduced() ? [] : Array.from({ length: 22 }, () => ({ x: W / 2 + rnd(-90, 90), y: 90, vx: rnd(-160, 160), vy: rnd(-60, 140), a: rnd(0, 6), v: pick(['#e2603a', '#f2b32e', '#7fbf5a', '#fff6e4']), t: 0 })); pops.push({ s: `${n} +${add}`, x: W / 2, y: holes[0].y - u * .1, t: -.1, c: '#fff8e4', big: 1.5 }); G.dish = [n, [...G.dish[1]]]; }
function hud() { $('#score').textContent = G.score; $('#streak').textContent = G.streak > 1 ? `연속 ${G.streak}${mult() > 1 ? ` · ${mult()}배` : ''}` : ''; }

/* ═════ 흐름 ═════ */
function step(dt) {
  if (G.mode === 'pause') return; G.t += dt; G.shake = Math.max(0, G.shake - dt * 2.4); G.hush = Math.max(0, G.hush - dt); if (G.next > 0 && (G.next -= dt) <= 0) nextDish();
  if (live()) { const a = Math.ceil(G.left); G.left -= dt; const b = Math.max(0, Math.ceil(G.left)); if (a !== b) { const e = $('#time'); e.textContent = b; e.classList.toggle('low', b <= 10); if (b <= 5 && b > 0) sfx.tick(); } if (G.left <= 0) return end(); }
  const k = heat(), on = holes.filter((o) => o.st === 'up' || o.st === 'stay').length, most = G.mode === 'play' ? Math.round(lerp(2, 5, k)) : 4; if ((G.spawnT -= dt) <= 0 && G.hush <= 0 && G.mode !== 'end' && G.next <= 0) { if (on < most) spawn(); G.spawnT = (G.mode === 'play' ? lerp(.62, .27, k) : .5) * rnd(.7, 1.3); }
  for (const o of holes) { o.t += dt; o.squash = damp(o.squash, 0, 11, dt); if (o.st === 'up') { const q = clamp(o.t / .2); o.up = 1 - (1 - q) ** 3 + Math.sin(q * Math.PI) * .1; if (q >= 1) { o.st = 'stay'; o.t = 0; } } else if (o.st === 'stay') { o.up = 1; if (o.t > o.hold) leave(o); } else if (o.st === 'down' || o.st === 'gone') { const w = o.st === 'gone' ? .16 : 0; if (o.t > w) { o.up = Math.max(0, 1 - ((o.t - w) / .24) ** 2); if (o.up <= 0) { o.st = 'off'; o.veg = null; o.t = 0; } } } }
  for (const a of [dust, bits]) for (const p of a) { p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += (a === dust ? 7 * u : 380) * dt; } dust = dust.filter((p) => p.t < .6); bits = bits.filter((p) => p.t < 1.4); for (const p of pops) p.t += dt; pops = pops.filter((p) => p.t < .9); for (const f of fly) { f.t += dt / .34; if (f.t >= 1 && f.i != null && G.dish[0] === f.dish[0]) { const e = $('#slots').children[f.i]; if (e) { e.className = 'got'; e.setAttribute('aria-label', VEG[G.dish[1][f.i]].n + ' 받음'); } } } fly = fly.filter((f) => f.t < 1);
}
function card(t, b, acts, list) { $('#c-title').textContent = t; $('#c-body').textContent = b; $('#menu').replaceChildren(...(list || []).map(([n, c]) => { const e = document.createElement('li'); e.textContent = n; e.className = c || ''; return e; })); $('#c-acts').replaceChildren(...acts.map(([s, f, go]) => { const e = document.createElement('button'); e.className = 'k-btn' + (go ? ' k-btn--go' : ''); e.textContent = s; e.onclick = f; return e; })); $('#card').hidden = false; }
const book = (fresh = []) => DISHES.map(([n]) => (fresh.includes(n) ? [n, 'new'] : data.dishes.includes(n) ? [n] : ['아직', 'no']));
function start() { audio.ensure(); Object.assign(G, { mode: 'play', t: 0, left: LEN, score: 0, streak: 0, top: 0, made: [], fresh: [], hush: 0, next: 0, spawnT: .35, shake: 0 }); fly = []; pops = []; bits = []; for (const o of holes) { o.st = 'off'; o.up = 0; o.veg = null; } $('#card').hidden = true; $('#time').textContent = LEN; $('#time').classList.remove('low'); nextDish(); hud(); }
function end() { G.mode = 'end'; G.left = 0; for (const o of holes) if (o.st !== 'off') leave(o); sfx.end(); const rec = G.score > data.best; if (rec) { data.best = G.score; lab?.record({ score: G.score, dishes: data.dishes }, (p, q) => q.score > (+p.score || 0)); } card(G.made.length ? `반찬 ${G.made.length}가지` : '장바구니가 비었어요', `${G.score}점${rec ? ', 지금까지 중 가장 높아요' : `, 최고 ${data.best}점`}\n연속으로 가장 많이 받은 건 ${G.top}개예요.`, [['한 번 더', start, 1]], book(G.fresh)); }
function pause() { if (!live()) return; G.mode = 'pause'; card('잠깐 쉬어요', '두더지들도 기다리고 있어요.', [['계속', resume, 1], ['처음부터', start]]); } function resume() { audio.ensure(); G.mode = 'play'; $('#card').hidden = true; }

/* ═════ 조작: 칸 전체가 눌리는 자리 ═════ */
cv.addEventListener('pointerdown', (e) => { if (!live()) return; e.preventDefault(); audio.ensure(); let b = null, bd = 1e9; for (const o of holes) { const dx = (e.clientX - o.x) / u, up = o.st === 'off' ? 0 : o.up, dy = (e.clientY - (o.y - u * .3 * up)) / u, d = Math.hypot(dx, dy * (up ? .82 : 1.3)); if (d < bd) { bd = d; b = o; } } if (bd < .62) touch(b); });
const KEYS = ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'KeyQ', 'KeyW', 'KeyE', 'KeyR', 'KeyA', 'KeyS', 'KeyD', 'KeyF']; addEventListener('keydown', (e) => { if (e.ctrlKey || e.metaKey || e.repeat || e.target.closest?.('input,.wl-drawer-bg')) return; if (e.code === 'Escape' || e.code === 'KeyP') { live() ? pause() : G.mode === 'pause' && resume(); return; } const i = KEYS.indexOf(e.code); if (i >= 0 && holes[i] && live()) { e.preventDefault(); touch(holes[i]); } });
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); }); $('#b-pause').onclick = pause; audio.bindMute($('#b-mute'));

/* ═════ 그리기 ═════ */
const put = (s, cx, cy, k, sx = 1, sy = 1) => x.drawImage(s, cx - s.w * k * sx / 2, cy - s.h * k * sy, s.w * k * sx, s.h * k * sy);
function render() {
  const g = u / 170, t = G.t; x.save(); if (G.shake > 0 && !reduced()) x.translate(Math.sin(t * 70) * G.shake * 5, Math.cos(t * 61) * G.shake * 4); x.drawImage(bg, 0, 0, W, H);
  for (const o of holes) {
    x.drawImage(spr.back, o.x - 85 * g, o.y - 37 * g, 170 * g, 80 * g);
    if (o.up > .01 && o.kind) { x.save(); x.beginPath(); x.moveTo(o.x - 100 * g, o.y - 260 * g); x.lineTo(o.x + 100 * g, o.y - 260 * g); x.lineTo(o.x + 100 * g, o.y); x.lineTo(o.x + 60 * g, o.y); x.ellipse(o.x, o.y, 60 * g, 19 * g, 0, 0, Math.PI); x.lineTo(o.x - 100 * g, o.y); x.clip(); const s = o.squash, br = Math.sin(t * (o.kind === 'sleep' ? 2.2 : 5) + o.i) * .014, sy = 1 - s * .16 + br, sx = 1 + s * .13 - br * .6, tug = o.kind === 'mad' ? Math.sin(t * 34) * s * 5 : 0, base = o.y + (18 + (1 - o.up) * 152) * g, name = o.kind === 'awake' ? 'mad' : o.kind === 'mad' ? (o.st === 'gone' ? 'empty' : 'hold') : o.kind === 'hold' ? (o.st === 'gone' ? 'empty' : 'hold') : o.kind;
      put(spr[name], o.x + tug * g, base, g, sx, sy); if (o.veg && o.st !== 'gone') { const vy = base - 150 * g * sy + (46 - (o.kind === 'mad' ? (3 - o.pull) * 9 : 0)) * g; if (o.veg === 'gold') { x.fillStyle = 'rgba(255,240,170,.35)'; x.beginPath(); for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8 + t, r = (i & 1 ? 34 : 56) * g; x.lineTo(o.x + Math.cos(a) * r, vy - 32 * g + Math.sin(a) * r); } x.fill(); } put(spr[o.veg], o.x + tug * 1.6 * g, vy, g * .8); if (o.kind === 'mad') { x.strokeStyle = '#6b4423'; x.lineWidth = 4 * g; x.lineCap = 'round'; for (let i = 0; i < o.pull; i++) { const px = o.x + (i - (o.pull - 1) / 2) * 13 * g; x.fillStyle = '#fff3d8'; x.beginPath(); x.arc(px, base - 26 * g, 4.6 * g, 0, 7); x.fill(); } } } x.restore();
      if (o.kind === 'sleep' && o.st === 'stay') { x.fillStyle = '#fff8e4'; x.strokeStyle = 'rgba(74,44,24,.6)'; x.lineJoin = 'round'; for (let i = 0; i < 2; i++) { const q = (t * .7 + i * .5) % 1; x.globalAlpha = Math.sin(q * Math.PI); x.font = `${(15 + q * 14) * g * 1.3}px Jua, sans-serif`; x.lineWidth = 4 * g; const X = o.x + (44 + q * 16) * g, Y = o.y - (104 + q * 36) * g; x.strokeText('쿨', X, Y); x.fillText('쿨', X, Y); } x.globalAlpha = 1; } }
    x.drawImage(spr.front, o.x - 85 * g, o.y - 37 * g, 170 * g, 80 * g);
  }
  for (const p of dust) { x.fillStyle = p.c; x.beginPath(); x.arc(p.x, p.y, p.r * (1 - p.t), 0, 7); x.fill(); } for (const f of fly) { const q = f.t * f.t * (3 - 2 * f.t), X = lerp(f.x, f.tx, q), Y = lerp(f.y, f.ty, q) - Math.sin(q * Math.PI) * u * .22; x.save(); x.translate(X, Y); x.rotate(q * 6.28); const k = g * lerp(.95, .56, q); x.drawImage(spr[f.v], -40 * k, -46 * k, 80 * k, 92 * k); x.restore(); }
  for (const p of bits) { x.save(); x.translate(p.x, p.y); x.rotate(p.a + p.t * 5); x.globalAlpha = clamp(2.4 - p.t * 1.8); x.fillStyle = p.v; x.beginPath(); x.ellipse(0, 0, 7, 4, 0, 0, 7); x.fill(); x.restore(); }
  x.textAlign = 'center'; x.lineJoin = 'round'; for (const p of pops) { if (p.t < 0) continue; const q = clamp(p.t / .14), s = Math.min((q < 1 ? q * 1.15 : 1) * p.big * clamp(u * .19, 21, 38), W / (p.s.length * .62)); x.globalAlpha = clamp((.9 - p.t) * 4); x.font = `${s}px Jua, sans-serif`; x.lineWidth = s * .26; x.strokeStyle = '#5a3218'; const Y = p.y - p.t * 26; x.strokeText(p.s, p.x, Y); x.fillStyle = p.c; x.fillText(p.s, p.x, Y); } x.globalAlpha = 1; x.textAlign = 'left'; x.restore();
}
G.fresh = []; nextDish(); card('두더지네 텃밭', `두더지가 든 채소를 ${coarse ? '톡 눌러' : '눌러'} 받아 위쪽 반찬을 완성하세요.\n잠든 두더지는 건드리지 말고, 꽉 쥔 두더지는 세 번 당겨요.${coarse ? '' : '\n키보드는 밭 모양대로 1~4, Q~R, A~F'}`, [['밭으로 가기', start, 1]], data.dishes.length ? book() : []);
window.__lab = { G, data, get holes() { return holes; }, touch, start, step, spawn, need, get u() { return u; } };
loop({ hz: 120, step, render });
