import { loop, fitCanvas, audio, reduced, haptic, savePNG, $, $$, clamp, lerp, damp, rng } from '../lib/kit.js';
import { makeGame, best, SHAPES, sizeOf, W, H } from './game.js';
import { DYE, canvas, setCell, patch, room, drawRows, quilt } from './cloth.js';

const cv = $('#cv'), ctx = cv.getContext('2d'), lab = window.WonderLab, ko = (n) => Math.round(n).toLocaleString('ko-KR'), root = document.documentElement.style;
const B = { x: 0, y: 0, w: 0, h: 0, c: 30 }, C = { x: 0, y: 0, w: 0, h: 0, c: 0 }, Q = { hx: 0, hy: 0, nx: 0, ny: 0, c: 0, n: 5, across: false };
let bg = null, vw = 0, vh = 0, dpr = 1, mob = false, clothImg = null, clothFrom = 0;
let G = null, mode = 'demo', kind = 'endless', time = 0, bot = null, shake = 0, clearT = 0, newBest = false;
let vis = { x: 0, y: 0, a: 0 }, dropBy = new Float32Array(H), fly = [], lint = [], notes = [], trails = [], flash = [], needle = null;
const saved = (() => { const e = lab?.load?.()?.['tetris-neon'] || {}, n = (v) => (Number.isFinite(+v) && +v > 0 ? +v : 0); return { score: n(e.best?.score), sprint: n(e.sprint) }; })();
const mmss = (s) => `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, '0')}`;
const GOAL = 40;

/* ═════ 소리: 천 스치는 소리와 가야금 같은 뜯는 음 ═════ */
const PENTA = [0, 2, 5, 7, 9], pitch = (i) => 220 * 2 ** ((PENTA[i % 5] + 12 * Math.floor(i / 5)) / 12);
const pluck = (i, at = 0, g = .16) => { const f = pitch(i), t = audio.now + at; audio.tone({ freq: f, type: 'triangle', at: t, dur: .7, gain: g, send: .25, cutoff: 2400 }); audio.tone({ freq: f * 2.003, at: t, dur: .35, gain: g * .35, send: .2 }); audio.noise({ at: t, dur: .02, gain: g * .5, freq: 2800 }); };
const sfx = {
  move() { audio.noise({ dur: .03, gain: .05, freq: 3400, q: .6 }); }, rot() { audio.noise({ dur: .07, gain: .1, freq: 2200, slideTo: 4200, q: .7 }); },
  bump() { audio.tone({ freq: 120, dur: .05, gain: .06 }); }, lock() { audio.noise({ dur: .09, gain: .2, band: 'lowpass', freq: 700 }); audio.tone({ freq: 128, slideTo: 84, dur: .08, gain: .16 }); },
  drop() { audio.noise({ dur: .12, gain: .26, freq: 1500, slideTo: 380, q: .6 }); }, hold() { audio.noise({ dur: .16, gain: .13, freq: 1200, slideTo: 3600, q: .6 }); },
  sew(n) { for (let i = 0; i < 9; i++) audio.noise({ at: audio.now + i * .042, dur: .018, gain: .09, freq: 4200, q: 3 }); for (let i = 0; i < n; i++) pluck(Math.min(14, 3 + G.combo + i * 2), i * .075); if (n === 4) pluck(1, .3, .2); },
  over() { [7, 5, 3, 0].forEach((n, i) => pluck(n, i * .2, .13)); }, done() { [3, 5, 6, 8, 10, 13].forEach((n, i) => pluck(n, i * .11, .17)); }
};

/* ═════ 자리 잡기 ═════ */
fitCanvas(cv, { ctx, onResize: layout });
function layout(w, h, d) {
  [vw, vh, dpr] = [w, h, d]; const land = w >= 600 && w <= 1000 && h <= 500; mob = w <= 860 || land;
  if (land) { B.c = Math.floor((h - 14) / 20); B.w = B.c * 10; B.h = B.c * 20; B.x = Math.round((w - B.w) / 2); B.y = Math.round((h - B.h) / 2); Object.assign(Q, { hx: 14, hy: 94, c: 11, n: 3, across: true, nx: B.x + B.w + 18, ny: 32 }); C.w = 0; }
  else if (mob) {
    const pad = h <= 640 ? 44 : 52, top = 104, bot2 = 68 + pad + 14; B.c = Math.floor(Math.min((h - top - bot2) / 20, (w - 24) / 10)); B.w = B.c * 10; B.h = B.c * 20; B.x = Math.round((w - B.w) / 2); B.y = Math.round(top + (h - top - bot2 - B.h) / 2);
    Object.assign(Q, { hx: 12, hy: 24, c: 10, n: 3, across: true, nx: w - 12 - 3 * 36, ny: 24 }); C.w = 0;
  } else {
    B.c = Math.floor((h - 72) / 20); B.w = B.c * 10; B.h = B.c * 20; const lw = 226, cw = w > 1080 ? Math.min(330, w - B.w - lw - 330) : 0, all = lw + 44 + B.w + 26 + 96 + (cw ? 46 + cw : 0);
    const x = Math.max(28, Math.round((w - all) / 2)); B.x = x + lw + 44; B.y = Math.round((h - B.h) / 2);
    root.setProperty('--lx', x + 'px'); root.setProperty('--lw', lw + 'px');
    Object.assign(Q, { hx: x, hy: B.y + 432, c: 22, n: 5, across: false, nx: B.x + B.w + 28, ny: B.y + 28 });
    if (h < 720) Q.hy = B.y + 390;
    C.w = cw; C.c = cw / 10; C.x = Q.nx + 96 + 46; C.y = B.y + 22; C.h = B.h - 74;
    root.setProperty('--cx', C.x + 'px'); root.setProperty('--cw', C.w + 'px');
  }
  for (const [k, v] of [['bx', B.x], ['by', B.y], ['bw', B.w], ['bh', B.h], ['hx', Q.hx], ['hy', Q.hy], ['nx', Q.nx]]) root.setProperty('--' + k, v + 'px');
  setCell(Math.max(B.c, C.c || 0) * d); bg = room(w, h, d, B, mob); if (G) weaveCloth();
}
function weaveCloth() { // 걸어 둔 조각보: 긴 부분은 장대에 말아 둔다
  if (!C.w) return; const max = Math.floor(C.h / C.c), n = G.rows.length; clothFrom = Math.max(0, n - max);
  clothImg = canvas(C.w * dpr, Math.max(1, n - clothFrom) * C.c * dpr); if (n) { const x = clothImg.getContext('2d'); drawRows(x, G.rows, 0, 0, C.c * dpr, clothFrom); }
}

/* ═════ 판 ═════ */
function start(k) {
  audio.ensure(); kind = k; mode = 'play'; time = 0; newBest = false; G = makeGame(); fly = []; lint = []; notes = []; trails = []; flash = []; needle = null; dropBy.fill(0); buf.length = 0; $('#card').hidden = true; G.spawn(); snap(); weaveCloth(); hud(true);
  $('#live').textContent = k === 'sprint' ? '마흔 줄을 이으면 끝나요.' : '새 판을 시작했어요.'; pluck(3); pluck(6, .12);
}
function demo() { // 첫 화면: 누군가 조용히 조각을 맞추고 있다
  mode = 'demo'; G = makeGame(rng(20)); let n = 0; while (n++ < 74 && !G.over) { if (G.clearing) G.collapse(); if (!G.cur) G.spawn(); if (G.over) break; const m = best(G); G.cur.r = m.r; G.cur.x = m.x; let y = 0; while (G.free(G.cur.k, m.r, m.x, y + 1)) y++; G.cur.y = G.ghost = y; G.drop(); }
  if (G.clearing) G.collapse(); G.ev.length = 0; if (!G.cur) G.spawn(); snap(); weaveCloth(); hud(true);
}
const snap = () => { if (G.cur) vis = { x: G.cur.x, y: G.cur.y - 1, a: 0 }; };
function card(title, body, acts, cloth) {
  $('#c-title').textContent = title; $('#c-body').textContent = body; const el = $('#c-acts'); el.replaceChildren(...acts.map(([t, f, go]) => { const b = document.createElement('button'); b.className = 'k-btn' + (go ? ' k-btn--go' : ''); b.textContent = t; b.onclick = f; return b; }));
  const c = $('#c-cloth'); c.hidden = !cloth; if (cloth) { const s = Math.min(230, vh * .28) / Math.max(cloth.width, cloth.height); c.width = cloth.width; c.height = cloth.height; c.style.width = cloth.width * s + 'px'; c.getContext('2d').drawImage(cloth, 0, 0); }
  $('#card').hidden = false;
}
const HELP = () => matchMedia('(pointer: coarse)').matches ? '판을 끌면 옮기고, 두드리면 돌고,\n아래로 튕기면 바로 놓아요. 위로 튕기면 맡겨 둬요.' : '← → 옮기기, ↑ 또는 X 돌리기, Z 반대로 돌리기\n↓ 살살 내리기, 스페이스 바로 놓기, C 맡기기';
const starts = (a = '이어 짓기', go = kind) => [[a, () => start('endless'), go === 'endless'], ['마흔 줄 빨리 잇기', () => start('sprint'), go === 'sprint']];
const intro = () => card('한 조각씩 이어 볼까요?', HELP(), starts());
function pause() {
  if (mode === 'pause') return resume(); if (mode !== 'play') return; mode = 'pause';
  card('바늘을 꽂아 뒀어요', HELP(), [['이어 하기', resume, 1], ['처음부터', () => start(kind)]]); $('#b-pause').textContent = '이어 하기';
}
function resume() { if (mode !== 'pause') return; mode = 'play'; $('#card').hidden = true; $('#b-pause').textContent = '잠깐 멈춤'; }
function finish(won) {
  mode = 'end'; const rows = G.rows, img = rows.length ? quilt(rows) : null; haptic([20, 50, 30]);
  if (won) { newBest = !saved.sprint || time < saved.sprint; if (newBest) { saved.sprint = time; lab?.record({ sprint: +time.toFixed(2) }); } sfx.done(); } else sfx.over();
  if (kind === 'endless') { lab?.record({ score: G.score, lines: G.lines }, (p, q) => q.score > (+p.score || 0)); if (G.score > saved.score) { saved.score = G.score; newBest = true; } }
  hud(true);
  const t = won ? '한 폭을 다 지었어요' : rows.length ? '여기까지 이었어요' : '조각이 넘쳤어요';
  const s = won ? `마흔 줄에 ${mmss(time)} 걸렸어요.${newBest ? ' 지금까지 가장 빨라요.' : ` 가장 빠른 기록은 ${mmss(saved.sprint)}예요.`}` : kind === 'sprint' ? `${GOAL - Math.min(GOAL, G.lines)}줄이 남았어요.` : `${rows.length}줄, ${ko(G.score)}점.${newBest && G.score ? ' 지금까지 가장 높아요.' : ''}`;
  const acts = starts('이어 짓기'); if (img) acts.push(['그림으로 저장', () => savePNG(img, 'jogakbo')], ['공유', () => lab?.share({ title: '모시 조각보', text: won ? `모시 조각보 마흔 줄을 ${mmss(time)}에 이었어요.` : `모시 조각보를 ${rows.length}줄 이었어요. ${ko(G.score)}점.` })]);
  setTimeout(() => { if (mode === 'end') card(t, s, acts, img); }, won ? 700 : 900);
}
function hud(all) {
  $('#score').textContent = kind === 'sprint' && mode !== 'demo' ? mmss(time) : ko(mode === 'demo' ? 0 : G.score); $('#lines').textContent = kind === 'sprint' && mode !== 'demo' ? `${Math.min(GOAL, G.lines)}/${GOAL}` : mode === 'demo' ? 0 : G.lines; $('#level').textContent = mode === 'demo' ? 1 : G.level;
  if (!all) return; $('#score').previousElementSibling.textContent = kind === 'sprint' && mode !== 'demo' ? '시간' : '점수';
  $('#l-best').textContent = kind === 'sprint' ? '가장 빠른 때' : '최고'; $('#best').textContent = kind === 'sprint' ? (saved.sprint ? mmss(saved.sprint) : '-') : ko(saved.score);
  $('#cloth-lbl').textContent = G.rows.length ? `지금까지 ${G.rows.length}줄` : '이은 줄이 여기 걸려요';
}
const say = (s, y) => { notes.push({ s, y, t: 0 }); $('#live').textContent = s; };

/* ═════ 일어난 일 ═════ */
const cy = (r) => B.y + (r - 2) * B.c;
function events() {
  const quiet = mode === 'demo';
  for (const e of G.ev.splice(0)) {
    if (e.t === 'spawn') snap();
    else if (e.t === 'move') { if (!quiet) sfx.move(); } else if (e.t === 'rot') { vis.a = -e.d * Math.PI / 2; if (!quiet) { sfx.rot(); haptic(4); } } else if (e.t === 'bump') { if (!quiet) sfx.bump(); }
    else if (e.t === 'hold') { if (!quiet) { sfx.hold(); haptic(8); } }
    else if (e.t === 'drop') { if (!quiet && e.n > 1) { sfx.drop(); shake = Math.min(1, .35 + e.n * .03); } const cs = SHAPES[e.c.k][e.c.r]; for (const x of new Set(cs.map((q) => q[0]))) { const top = Math.min(...cs.filter((q) => q[0] === x).map((q) => q[1])); trails.push({ x: e.x + x, y0: e.y0 + top, y1: e.y0 + top + e.n, k: e.c.k, t: 0 }); } }
    else if (e.t === 'lock') { if (!quiet) { sfx.lock(); haptic(10); } for (const [a, b] of SHAPES[e.c.k][e.c.r]) { flash.push({ x: e.c.x + a, y: e.c.y + b, t: 0 }); if (Math.random() < .7) puff(B.x + (e.c.x + a + Math.random()) * B.c, cy(e.c.y + b + 1), e.c.k, 1); } }
    else if (e.t === 'clear') {
      clearT = 0; needle = { rows: e.rows, d: reduced() ? .16 : .34 + e.n * .03 }; if (!quiet) { sfx.sew(e.n); haptic(e.n === 4 ? [15, 30, 40] : 16); }
      const w = e.empty ? '깨끗이 다 이었어요' : e.tspin ? '돌려 끼우기' : e.n === 4 ? '네 줄 한꺼번에' : e.n === 3 ? '세 줄' : ''; if (!quiet && (w || e.combo > 1)) say(`${w}${w && e.combo > 1 ? ', ' : ''}${e.combo > 1 ? `${e.combo}번 잇달아` : ''}  +${ko(e.pts)}`, cy(e.rows[0]));
    } else if (e.t === 'spin') say('돌려 끼우기', cy(12)); else if (e.t === 'level') { if (!quiet) say(`조금 빨라져요 ${G.level}`, cy(9)); }
    else if (e.t === 'over') { if (quiet) demo(); else if (mode === 'play') finish(false); return; }
    if (e.t === 'lock' || e.t === 'clear') hud(true);
  }
}
function puff(x, y, k, n, up = 1) { for (let i = 0; i < n && lint.length < 160; i++) lint.push({ x, y, vx: (Math.random() - .5) * 90, vy: (-20 - Math.random() * 60) * up, a: Math.random() * 6, va: (Math.random() - .5) * 8, l: 3 + Math.random() * 6, t: 0, life: .7 + Math.random() * .8, c: DYE[k][1] }); }
function collapse() {
  const full = G.clearing, from = G.rows.length; for (const r of full) for (let i = 0; i < 10; i++) { const v = G.grid[r][i]; if (i % 2) puff(B.x + (i + .5) * B.c, cy(r + .5), v & 15, 1); }
  const cut = full.map((r) => [...G.grid[r]]); G.collapse(); full.forEach((r, i) => fly.push({ row: G.rows[from + i], r, i: from + i, t: -i * .05 }));
  for (const r of full) for (let y = r; y > 0; y--) dropBy[y] = (dropBy[y - 1] || 0) + 1; if (reduced()) dropBy.fill(0);
  needle = null; weaveCloth(); hud(true); if (mode === 'play' && kind === 'sprint' && G.lines >= GOAL) finish(true); return cut;
}

/* ═════ 조작 ═════ */
const held = { left: 0, right: 0, down: 0 }, rep = { d: 0, t: 0 }, buf = []; // buf: 꿰매는 동안 누른 돌리기·맡기기는 다음 조각에 쓴다
function act(k) {
  if (mode !== 'play') return; audio.ensure(); if (!G.cur) { if (['cw', 'ccw', 'hold'].includes(k) && buf.length < 2) buf.push(k); return; }
  if (k === 'left') G.move(-1); else if (k === 'right') G.move(1); else if (k === 'cw') G.rotate(1); else if (k === 'ccw') G.rotate(-1); else if (k === 'drop') G.drop(); else if (k === 'hold') G.swap(); else if (k === 'down') { if (G.soft()) hud(); } events();
}
function press(k) { if (k === 'left' || k === 'right') { rep.d = k === 'left' ? -1 : 1; rep.t = .16; held[k] = 1; act(k); } else if (k === 'down') { held.down = 1; softT = 0; act(k); } else act(k); }
function release(k) { if (k in held) held[k] = 0; if (k === 'left' || k === 'right') { rep.d = held.left ? -1 : held.right ? 1 : 0; rep.t = .16; } }
let softT = 0;
function repeat(dt) { if (rep.d) { rep.t -= dt; while (rep.t <= 0) { rep.t += .034; if (G.cur && !G.move(rep.d)) break; } } if (held.down) { softT += dt; const g = Math.min(.04, G.gravity()); while (softT > g) { softT -= g; if (!G.soft()) break; } } }
const KEYS = { ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', ArrowDown: 'down', KeyS: 'down', ArrowUp: 'cw', KeyX: 'cw', KeyW: 'cw', KeyZ: 'ccw', ControlLeft: 'ccw', Space: 'drop', KeyC: 'hold', ShiftLeft: 'hold', ShiftRight: 'hold' };
addEventListener('keydown', (e) => {
  if (e.ctrlKey && e.code !== 'ControlLeft' || e.metaKey || e.altKey) return; if (e.target.closest?.('input,.wl-drawer-bg')) return;
  if (e.code === 'KeyP' || e.code === 'Escape') { e.preventDefault(); pause(); return; }
  const k = KEYS[e.code]; if (!k) return; if (mode !== 'play') { if (e.target.tagName !== 'BUTTON' && mode === 'demo' && k === 'drop' && !e.repeat) { e.preventDefault(); start('endless'); } return; }
  if (e.target.tagName === 'BUTTON') e.target.blur(); e.preventDefault(); if (!e.repeat) press(k);
});
addEventListener('keyup', (e) => { const k = KEYS[e.code]; if (k) release(k); });
addEventListener('blur', () => { for (const k in held) held[k] = 0; rep.d = 0; });
document.addEventListener('visibilitychange', () => { if (document.hidden && mode === 'play') pause(); });
$$('#pad button').forEach((b) => { const k = b.dataset.k; b.addEventListener('pointerdown', (e) => { e.preventDefault(); b.setPointerCapture(e.pointerId); press(k); }); for (const t of ['pointerup', 'pointercancel']) b.addEventListener(t, () => release(k)); b.addEventListener('click', (e) => { if (e.detail === 0) { press(k); release(k); } }); b.addEventListener('contextmenu', (e) => e.preventDefault()); });
let g = null; // 손가락 하나: 끌기 = 옮기기, 두드리기 = 돌리기, 튕기기 = 놓기
cv.addEventListener('pointerdown', (e) => { if (mode !== 'play' || g) return; audio.ensure(); cv.setPointerCapture(e.pointerId); g = { id: e.pointerId, x: e.clientX, y: e.clientY, ax: e.clientX, ay: e.clientY, t: performance.now(), moved: false, soft: 0, right: e.button === 2, hist: [[performance.now(), e.clientY]], k: G.cur }; });
cv.addEventListener('pointermove', (e) => {
  if (!g || e.pointerId !== g.id) return; const s = Math.max(20, B.c * .9); g.hist.push([performance.now(), e.clientY]); if (g.hist.length > 6) g.hist.shift(); if (mode !== 'play' || g.k !== G.cur) { g.ax = e.clientX; g.ay = e.clientY; g.k = G.cur; g.moved = true; return; }
  while (Math.abs(e.clientX - g.ax) >= s) { const d = Math.sign(e.clientX - g.ax); g.ax += d * s; g.ay = e.clientY; g.moved = true; act(d < 0 ? 'left' : 'right'); }
  if (e.clientY - g.ay >= s && performance.now() - g.t > 140) { g.ay += s; g.moved = true; g.soft++; act('down'); }
});
const lift = (e) => {
  if (!g || e.pointerId !== g.id) return; const q = g; g = null; if (mode !== 'play' || e.type === 'pointercancel') return; const dx = e.clientX - q.x, dy = e.clientY - q.y, now = performance.now(), a = q.hist.find((v) => now - v[0] < 110) || [q.t, q.y], v = (e.clientY - a[1]) / Math.max(16, now - a[0]);
  if (Math.abs(dy) > 34 && Math.abs(dy) > Math.abs(dx) * 1.2 && Math.abs(v) > .55) return act(dy > 0 ? 'drop' : 'hold');
  if (!q.moved && Math.hypot(dx, dy) < 14) act(q.right ? 'ccw' : 'cw');
};
cv.addEventListener('pointerup', lift); cv.addEventListener('pointercancel', lift); cv.addEventListener('contextmenu', (e) => e.preventDefault());
$('#b-pause').onclick = () => (mode === 'demo' ? start('endless') : pause()); $('#b-help').onclick = () => { if (mode === 'play') pause(); else if (mode === 'demo') intro(); }; audio.bindMute($('#b-mute'));

/* ═════ 시간 ═════ */
function step(dt) {
  shake = Math.max(0, shake - dt * 7); if (mode === 'pause') return;
  for (let r = 0; r < H; r++) if (dropBy[r]) dropBy[r] = Math.max(0, dropBy[r] - dt * (9 + dropBy[r] * 10));
  if (mode === 'end') return;
  if (mode === 'play') { time += dt; }
  if (G.clearing) { clearT += dt; if (clearT > needle.d) collapse(); return; }
  if (!G.cur) { G.spawn(); if (!G.over) for (const k of buf.splice(0)) { events(); act(k); } events(); return; }
  if (mode === 'demo') { bot = bot?.c === G.cur ? bot : { c: G.cur, m: best(G), t: .5 }; if ((bot.t -= dt) < 0 && bot.m) { bot.t = .13; if (G.cur.r !== bot.m.r) G.rotate(bot.m.r === 3 ? -1 : 1); else if (G.cur.x !== bot.m.x) { if (!G.move(Math.sign(bot.m.x - G.cur.x))) G.drop(); } else if (!bot.w) { bot.w = 1; bot.t = .25; } else { G.drop(); } } }
  else repeat(dt); if (G.cur) G.step(dt); events();
}

/* ═════ 그리기 ═════ */
function piece(k, r, x, y, c, a = 1, rot = 0) {
  const S = SHAPES[k][r], n = sizeOf(k), has = (p, q) => S.some(([u, v]) => u === p && v === q); ctx.save(); ctx.globalAlpha = a; if (rot) { const o = n / 2 * c; ctx.translate(x + o, y + o); ctx.rotate(rot); ctx.translate(-x - o, -y - o); }
  for (const [u, v] of S) ctx.drawImage(patch(k, has(u, v - 1) | has(u + 1, v) << 1 | has(u, v + 1) << 2 | has(u - 1, v) << 3, (u + v) % 3), x + u * c, y + v * c, c + .5, c + .5); ctx.restore();
}
function slot(k, x, y, w, h, c, dim) { if (!k) return; const S = SHAPES[k][0], xs = S.map((q) => q[0]), ys = S.map((q) => q[1]), a = Math.min(...xs), b = Math.min(...ys), pw = Math.max(...xs) - a + 1, ph = Math.max(...ys) - b + 1; piece(k, 0, x + (w - pw * c) / 2 - a * c, y + (h - ph * c) / 2 - b * c, c, dim ? .4 : 1); }
function render(_, dt, t) {
  if (!bg) return; ctx.drawImage(bg, 0, 0, vw, vh); const c = B.c, sy = reduced() ? 0 : Math.sin(shake * Math.PI) * 4 * shake;
  if (C.w) drawCloth(t); ctx.save(); ctx.translate(0, sy);
  ctx.save(); ctx.beginPath(); ctx.rect(B.x, B.y, B.w, B.h); ctx.clip();
  for (const q of trails) { q.t += dt; const a = clamp(1 - q.t / .22), g2 = ctx.createLinearGradient(0, cy(q.y0), 0, cy(q.y1)); g2.addColorStop(0, DYE[q.k][1] + '00'); g2.addColorStop(1, DYE[q.k][1]); ctx.globalAlpha = a * .38; ctx.fillStyle = g2; ctx.fillRect(B.x + q.x * c, cy(q.y0), c, (q.y1 - q.y0) * c); } ctx.globalAlpha = 1; trails = trails.filter((q) => q.t < .22);
  ctx.fillStyle = 'rgba(70,45,20,.16)'; for (let r = 2; r < H; r++) for (let x = 0; x < W; x++) if (G.grid[r][x]) ctx.fillRect(B.x + x * c + 3, cy(r - dropBy[r]) + 4, c, c);
  for (let r = 0; r < H; r++) for (let x = 0; x < W; x++) { const v = G.grid[r][x]; if (v) ctx.drawImage(patch(v & 15, (v >> 4) & 15, v >> 8), B.x + x * c, cy(r - dropBy[r]), c + .5, c + .5); }
  for (const f of flash) { f.t += dt; ctx.fillStyle = `rgba(255,252,238,${.55 * clamp(1 - f.t / .16)})`; ctx.fillRect(B.x + f.x * c, cy(f.y), c, c); } flash = flash.filter((f) => f.t < .16);
  if (needle) sew(c);
  const p = G.cur; if (p) {
    vis.x = damp(vis.x, p.x, 42, dt); vis.y = damp(vis.y, p.y, 34, dt); vis.a = damp(vis.a, 0, 34, dt); if (reduced()) vis = { x: p.x, y: p.y, a: 0 };
    // 초크로 그린 자리
    const S = SHAPES[p.k][p.r], has = (u, v) => S.some(([a, b]) => a === u && b === v); ctx.fillStyle = DYE[p.k][1] + '2e'; ctx.strokeStyle = '#4c5f8a'; ctx.lineWidth = 1.8; ctx.setLineDash([c * .16, c * .11]); ctx.beginPath();
    for (const [u, v] of S) { const X = B.x + (p.x + u) * c, Y = cy(G.ghost + v); ctx.fillRect(X, Y, c, c); if (!has(u, v - 1)) { ctx.moveTo(X + 1, Y + 1.5); ctx.lineTo(X + c - 1, Y + 1.5); } if (!has(u, v + 1)) { ctx.moveTo(X + 1, Y + c - 1.5); ctx.lineTo(X + c - 1, Y + c - 1.5); } if (!has(u - 1, v)) { ctx.moveTo(X + 1.5, Y + 1); ctx.lineTo(X + 1.5, Y + c - 1); } if (!has(u + 1, v)) { ctx.moveTo(X + c - 1.5, Y + 1); ctx.lineTo(X + c - 1.5, Y + c - 1); } } ctx.stroke(); ctx.setLineDash([]);
    ctx.fillStyle = 'rgba(70,45,20,.2)'; for (const [u, v] of S) ctx.fillRect(B.x + (vis.x + u) * c + 5, cy(vis.y + v) + 8, c, c);
    piece(p.k, p.r, B.x + vis.x * c, cy(vis.y), c, 1, vis.a); if (G.lock > .12) { ctx.fillStyle = `rgba(255,252,238,${.32 * Math.abs(Math.sin(G.lock * 12))})`; for (const [u, v] of S) ctx.fillRect(B.x + (p.x + u) * c, cy(p.y + v), c, c); }
  }
  ctx.restore();
  for (const f of fly) { f.t += dt; const k = clamp(f.t / .5), e = k * k * (3 - 2 * k); if (f.t < 0) continue; const X = C.w ? lerp(B.x, C.x, e) : B.x, Y = C.w ? lerp(cy(f.r), C.y + 10 + (f.i - clothFrom) * C.c, e) - Math.sin(k * Math.PI) * 60 : cy(f.r) - e * 70, s = C.w ? lerp(c, C.c, e) : c; ctx.globalAlpha = C.w ? 1 : 1 - e; for (let i = 0; i < 10; i++) { const v = f.row[i], wv = Math.sin(i * .7 + f.t * 14) * 5 * Math.sin(k * Math.PI); ctx.drawImage(patch(v & 15, (v >> 4) & 15, v >> 8), X + i * s, Y + wv, s + .5, s); } ctx.globalAlpha = 1; } fly = fly.filter((f) => f.t < .5);
  ctx.lineCap = 'round'; for (const q of lint) { q.t += dt; q.vx *= 1 - dt * 2; q.vy += dt * 60; q.vy *= 1 - dt * 1.5; q.x += q.vx * dt; q.y += q.vy * dt; q.a += q.va * dt; ctx.globalAlpha = clamp(1 - q.t / q.life) * .8; ctx.strokeStyle = q.c; ctx.lineWidth = 1.3; ctx.beginPath(); ctx.moveTo(q.x, q.y); ctx.quadraticCurveTo(q.x + Math.cos(q.a + .8) * q.l * .6, q.y + Math.sin(q.a + .8) * q.l * .6, q.x + Math.cos(q.a) * q.l, q.y + Math.sin(q.a) * q.l); ctx.stroke(); } ctx.globalAlpha = 1; lint = lint.filter((q) => q.t < q.life);
  ctx.restore();
  // 맡긴 조각, 다음 조각
  const hc = Q.c, sw = Q.across ? 46 : 104, sh = Q.across ? 24 : 58; if (!Q.across) { ctx.strokeStyle = 'rgba(70,52,34,.35)'; ctx.setLineDash([5, 4]); ctx.lineWidth = 1; ctx.strokeRect(Q.hx + .5, Q.hy + .5, sw + 6, sh + 12); ctx.setLineDash([]); }
  slot(G.hold, Q.hx + (Q.across ? 0 : 3), Q.hy + (Q.across ? 0 : 6), sw, sh, hc, G.held);
  for (let i = 0; i < Q.n; i++) { const s = i ? .84 : 1; Q.across ? slot(G.queue[i], Q.nx + i * 36, Q.ny, 34, 24, hc * .8) : slot(G.queue[i], Q.nx, Q.ny + i * 72, 92, 62, hc * s); }
  ctx.textAlign = 'center'; for (const n of notes) { n.t += dt; const a = clamp(n.t * 7) * clamp((1.5 - n.t) * 3), y = clamp(n.y, B.y + 40, B.y + B.h - 20) - n.t * 22; ctx.globalAlpha = a; ctx.font = `${Math.max(19, c * .66)}px "Grandiflora One", "Gowun Dodum", serif`; ctx.lineWidth = 7; ctx.lineJoin = 'round'; ctx.strokeStyle = '#fffaf0'; ctx.strokeText(n.s, B.x + B.w / 2, y); ctx.fillStyle = ctx.strokeStyle = '#8c2431'; ctx.lineWidth = .9; ctx.strokeText(n.s, B.x + B.w / 2, y); ctx.fillText(n.s, B.x + B.w / 2, y); } ctx.globalAlpha = 1; notes = notes.filter((n) => n.t < 1.5);
  if (mode === 'play' && kind === 'sprint') hud();
}
function sew(c) {
  const k = clamp(clearT / needle.d), X = B.x - c + k * (B.w + c * 1.6);
  for (const r of needle.rows) {
    const y = cy(r), g2 = ctx.createLinearGradient(X - c * 4, 0, X, 0); g2.addColorStop(0, 'rgba(255,250,228,.12)'); g2.addColorStop(1, 'rgba(255,250,228,.62)'); ctx.fillStyle = g2; ctx.fillRect(B.x, y, Math.max(0, X - B.x), c);
    ctx.strokeStyle = '#a8323f'; ctx.lineWidth = Math.max(1.6, c * .07); ctx.setLineDash([c * .24, c * .16]); ctx.beginPath(); ctx.moveTo(B.x, y + c * .5); ctx.lineTo(X, y + c * .5); ctx.stroke(); ctx.setLineDash([]);
    const b = Math.sin(clearT * 74) * c * .2; ctx.save(); ctx.translate(X, y + c * .5 + b); ctx.rotate(b * .03); ctx.fillStyle = '#5b626b'; ctx.beginPath(); ctx.moveTo(c * 1.15, 0); ctx.lineTo(c * .1, -c * .065); ctx.quadraticCurveTo(0, 0, c * .1, c * .065); ctx.fill(); ctx.strokeStyle = '#eef2f4'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(c * 1, -.6); ctx.lineTo(c * .3, -c * .035); ctx.stroke(); ctx.restore();
  }
}
function drawCloth(t) {
  const { x, y, w } = C, n = G.rows.length, done = fly.length ? Math.min(...fly.map((f) => f.i)) : n, h = Math.max(0, (done - clothFrom)) * C.c, roll = Math.min(15, 6 + clothFrom * .25);
  if (h > 0) { const sw = reduced() ? 0 : 1, N = Math.ceil(h / 5), sc = dpr; ctx.fillStyle = 'rgba(80,50,20,.13)'; ctx.fillRect(x + 12, y + 16, w, h);
    for (let i = 0; i < N; i++) { const yy = i * 5, hh = Math.min(5, h - yy), q = yy / 420, o = sw * Math.sin(t * .9 - yy * .011) * 6 * q, z = Math.sin(t * .9 - yy * .011 + 1.1) * q; ctx.drawImage(clothImg, 0, yy * sc, w * sc, hh * sc, x + o, y + 10 + yy, w, hh + .6); if (Math.abs(z) > .02) { ctx.fillStyle = z > 0 ? `rgba(255,250,225,${z * .2})` : `rgba(60,35,10,${-z * .16})`; ctx.fillRect(x + o, y + 10 + yy, w, hh + .3); } }
    ctx.globalCompositeOperation = 'soft-light'; const g2 = ctx.createLinearGradient(x, y, x + w, y + 260); g2.addColorStop(0, 'rgba(255,248,215,.75)'); g2.addColorStop(.55, 'rgba(255,248,215,0)'); g2.addColorStop(1, 'rgba(60,40,20,.3)'); ctx.fillStyle = g2; ctx.fillRect(x - 4, y + 10, w + 8, h); ctx.globalCompositeOperation = 'source-over'; }
  const rod = (Y, r, a, b) => { const g3 = ctx.createLinearGradient(0, Y - r, 0, Y + r); g3.addColorStop(0, a); g3.addColorStop(.35, '#fff3d2'); g3.addColorStop(1, b); ctx.fillStyle = g3; }; rod(y, 6, '#a07a45', '#6f4c23'); ctx.fillRect(x - 24, y - 6, w + 48, 12); if (clothFrom) { rod(y + 2, roll, '#7a9a8c', '#54675f'); ctx.fillRect(x - 1, y + 2 - roll, w + 2, roll * 2); }
  ctx.strokeStyle = 'rgba(80,55,30,.6)'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(x + 10, y - 6); ctx.lineTo(x + w / 2, y - 40); ctx.lineTo(x + w - 10, y - 6); ctx.stroke(); ctx.fillStyle = '#4b3a29'; ctx.beginPath(); ctx.arc(x + w / 2, y - 41, 3.4, 0, 7); ctx.fill();
}

demo(); intro(); document.fonts?.ready.then(() => hud(true));
window.__lab = { get G() { return G; }, get mode() { return mode; }, get kind() { return kind; }, get time() { return time; }, B, best: () => best(G), act, start, saved, set rows(n) { G.lines = n; } };
loop({ hz: 120, step, render });
