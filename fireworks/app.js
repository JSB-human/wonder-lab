import { $, $$, clamp, lerp, loop, fitCanvas, audio, reduced, haptic, rng } from '../lib/kit.js';
import { SHELLS, COLORS, burst, wordPoints } from './shells.js';
import { makeRenderer } from './render.js';
import { paint } from './art.js';

const LEN = 30, Z = -450, SOUND = 340 / .3, SIZES = [['작게', .72], ['보통', 1], ['크게', 1.28], ['아주 크게', 1.85]]; // 소리의 늦음은 실제(450m에 1.3초)의 0.3배로 줄였다. 아주 크게는 꾹 눌러야 나온다
const cv = $('#gl'), over = $('#over'), c2 = over.getContext('2d'), track = $('#track'), tc = track.getContext('2d'), small = matchMedia('(max-width: 860px), (pointer: coarse)').matches;
let R = null; try { R = makeRenderer(cv, small); } catch (e) { console.warn(e); }
const view = { W: 1, H: 1, dpr: 1, hor: 1, f: 1 };
const S = { t: 0, show: [], playing: false, T: 0, next: 0, sel: -1, type: 'chrys', color: 0, size: 1, word: '사랑해', fired: 0, demo: true, seed: 7, rec: null };
const undo = [];

/* ---------- 화면 ---------- */
function layout() {
  const h = innerHeight, w = innerWidth - (innerWidth >= 600 && innerWidth <= 1000 && h <= 500 ? 274 : 0), d = Math.min(devicePixelRatio || 1, small ? 1.75 : 2), dt = $('.desk').offsetTop; Object.assign(view, { W: w, H: h, dpr: d });
  view.hor = Math.round(Math.max(60, Math.min(h * .76, dt - (w < 860 ? 78 : 62)))); view.f = Math.min(view.hor * 1.22, w * 1.42);
  cv.width = Math.round(w * d); cv.height = Math.round(h * d); R?.resize(cv.width, cv.height, paint(w, h, d, view.hor, view.f, dt));
}
let lt = 0; addEventListener('resize', () => { clearTimeout(lt); lt = setTimeout(layout, 120); }); layout();
fitCanvas(over, { ctx: c2 }); fitCanvas(track, { ctx: tc });
const toWorld = (px, py) => [(px - view.W / 2) * -Z / view.f, (view.hor - py) * -Z / view.f + 6], toScreen = (x, y, z = Z) => [view.W / 2 + view.f * x / -z, view.hor - view.f * (y - 6) / -z];
// 순서표에는 화면 크기와 무관한 비율로 적는다: x -1~1, y 0~1
const span = () => ({ x: Math.min(view.W / 2 / view.f * -Z * .86, 330), lo: 70, hi: Math.min((view.hor - 128) / view.f * -Z, 340) });
const norm = (x, y) => { const s = span(); return [clamp(x / s.x, -1, 1), clamp((y - s.lo) / (s.hi - s.lo))]; }, denorm = (u, v) => { const s = span(); return [u * s.x, lerp(s.lo, s.hi, v)]; };

/* ---------- 쏘기 ---------- */
const lights = [], smoke = [], flights = [];
const RISE = (e) => (e.type === 'fall' ? .1 : e.type === 'comet' ? .1 : 1.35);
function fire(e, early = 0, rise = RISE(e)) { // early: 이미 지난 시간(초)
  const [x, y] = denorm(e.x, e.y), quick = rise < 1, t0 = S.t - early; flights.push({ e, x, y, at: t0 + rise, seed: ++S.seed * 97 }); S.fired++;
  if (rise > .2 && R) {
    const r = rng(S.seed), bx = clamp(Math.round(x / 110), -1, 1) * 120 * (view.W < 860 ? .62 : 1) * .9 + (r() - .5) * 14, v = [x - bx, y - 3, 0];
    R.emit(t0, [bx, 3, Z], v, 1, [1, .78, .46], [1, .5, .2], rise, 1.05, { kind: 1 });
    for (let i = 0; i < 26; i++) { const t = i / 26 * rise, s = 1 - (1 - t / rise) ** 2; R.emit(t0, [bx + v[0] * s, 3 + v[1] * s, Z], [(r() - .5) * 4, -3 - r() * 5, 0], 1.4, [1, .62, .26], [.8, .22, .05], .35 + r() * .5, .62, { start: t, flick: .6 }); }
    lights.push({ x: bx, y: 6, z: Z, t: t0, c: [1, .7, .4], p: .35, r: 26, d: 5 });
    if (audio.ctx) { const at = audio.now + 451 / SOUND * .72 - early; const pan = clamp(bx / 300, -.8, .8); audio.noise({ at: quick ? audio.now : at, dur: .12, freq: 170, band: 'lowpass', gain: quick ? .3 : .16, pan, send: .15 }); audio.tone({ at: quick ? audio.now : at, freq: 640, slideTo: quick ? 2100 : 1700, dur: rise * .92, gain: quick ? .022 : .009, attack: .05, pan, send: .5 }); if (quick) audio.noise({ dur: rise, freq: 700, slideTo: 3400, q: 1.4, gain: .09, attack: .03, pan, send: .2 }); }
  }
}
const lum = (c) => .3 * c[0] + .59 * c[1] + .11 * c[2];
function pop(f) {
  const e = f.e, col = COLORS[e.color]?.c || null, r = rng(f.seed), at = [f.x, f.y, Z], huge = e.size === 3 && !f.mini, size = f.mini || (e.type === 'word' ? Math.min(1.28, SIZES[e.size]?.[1] || 1) : SIZES[e.size]?.[1] || 1), lead = col || (e.type === 'willow' || e.type === 'palm' || e.type === 'crackle' ? [1, .66, .28] : e.type === 'heart' ? [1, .3, .35] : COLORS[1 + Math.floor(r() * 6)].c);
  if (R) burst((...a) => R.emit(f.at, ...a), { type: e.type, at, size, color: col, points: e.type === 'word' ? wordPoints(e.word || '불꽃') : null }, f.seed);
  if (huge && e.type !== 'fall' && e.type !== 'comet') bigOne(f, e, size);
  if (e.type === 'fall') { for (const x of [-170, 0, 170]) lights.push({ x, y: 10, z: -520, t: f.at + .4, c: [1, .8, .5], p: .55, r: 80, d: .28, hold: 5 }); if (audio.ctx) audio.noise({ dur: 6, freq: 3200, gain: .035, q: .4, send: .3, at: audio.now + 1.5 }); return; }
  if (e.type === 'comet') { lights.push({ x: f.x, y: 60, z: Z, t: f.at, c: [.9, .92, 1], p: .5, r: 90, d: 1.2 }); if (audio.ctx) { audio.noise({ dur: 1.5, freq: 900, slideTo: 2600, gain: .05, q: 2, at: audio.now + 1.3, send: .4 }); boom(f, .35, e); } return; }
  lights.push({ x: f.x, y: f.y, z: Z, t: f.at, c: lead.map((v) => .35 + v * .65), p: 1.25 * Math.min(size, 1.4), r: 105 * size, d: e.type === 'willow' || e.type === 'word' ? 1.1 : 2.0 });
  for (let i = 0; i < 2; i++) smoke.push({ x: f.x + (r() - .5) * 50 * size, y: f.y + (r() - .5) * 40 * size, t: f.at, s: (44 + r() * 26) * size, a: .30 + r() * .16 });
  while (smoke.length > 24) smoke.shift(); while (lights.length > 26) lights.splice(-2, 1); boom(f, size, e);
}
/** 아주 큰 한 발: 금빛 가지가 늘어지고, 그 둘레에서 작은 꽃 일곱 송이가 차례로 다시 핀다 */
function bigOne(f, e, size) {
  if (R && /chrys|peony|double|crackle/.test(e.type)) burst((...a) => R.emit(f.at, ...a), { type: 'willow', at: [f.x, f.y, Z], size: 1.2, color: null, points: null }, f.seed + 5);
  const w = Math.min(120 * size * .72, view.W / 2 / view.f * -Z * .8), a0 = (f.seed % 60) / 10; for (let i = 0; i < 7; i++) { const a = a0 + i / 7 * 6.283; flights.push({ e: { type: 'peony', color: e.color || 1 + (i + f.seed) % 6, size: 0 }, mini: .5, note: i, x: f.x + Math.cos(a) * w, y: Math.max(40, f.y + Math.sin(a) * w * .92), at: f.at + .85 + i * .085, seed: f.seed + i * 13 }); }
  if (f.hand && !S.rec && !reduced()) slow = .55; crowd(1, .7);
}
/** 강가 사람들의 탄성과 손뼉 */
let crowdAt = -9; function crowd(k, late = .3) { if (!audio.ctx || audio.now - crowdAt < 2.4) return; crowdAt = audio.now; const t = audio.now + late; for (let i = 0; i < 4; i++) audio.noise({ at: t + i * .05, dur: 1.5 + i * .15, freq: [430, 620, 880, 1250][i], slideTo: [560, 760, 1050, 1100][i], q: 5, gain: .05 * k / (1 + i * .3), attack: .35, pan: i * .4 - .6, send: .35 }); for (let i = 0; i < 26 * k; i++) audio.noise({ at: t + .5 + Math.random() * 1.6, dur: .018, freq: 1100 + Math.random() * 1500, gain: .01 + Math.random() * .016, q: 1.5, pan: Math.random() * 1.8 - .9, send: .2 }); }
/** 불꽃마다 음 하나. 높이 터질수록 높은 음이고, 줄지어 필 때는 차례로 올라간다 */
const PENTA = [0, 2, 4, 7, 9]; function chime(n, at, pan, g = 1) { const f = 262 * 2 ** ((PENTA[((n % 5) + 5) % 5] + 12 * Math.floor(n / 5)) / 12); audio.tone({ freq: f, at, dur: 1.3, gain: .05 * g, attack: .004, pan, send: .7 }); audio.tone({ freq: f * 2.005, at, dur: .7, gain: .02 * g, attack: .004, pan, send: .7 }); }
let slow = 0, kick = 0; const kicks = [];
// 소리는 거리에 비례해 늦게 온다
function boom(f, size, e) {
  if (!audio.ctx) return; const d = Math.hypot(f.x, f.y, Z), at = audio.now + d / SOUND, pan = clamp(f.x / 320, -.85, .85), g = clamp(size, .4, 1.7); if (size >= 1 || f.hand) kicks.push({ t: S.t + d / SOUND, k: Math.min(1, size * size * .32) }); chime(f.note != null ? f.note + (f.mini ? 5 : 2) : Math.round(norm(f.x, f.y)[1] * 8), at, pan, f.note != null ? 1.1 : .8); if (g > 1.5) audio.tone({ freq: 58, slideTo: 24, dur: 1.3, gain: .5, attack: .004, at });
  audio.tone({ freq: 92 / g, slideTo: 31, dur: .55 * g, gain: .42 * g, attack: .003, at, pan: pan * .5 }); audio.noise({ at, dur: .30 * g, band: 'lowpass', freq: 900, slideTo: 90, gain: .50 * g, pan, send: .55 }); audio.noise({ at, dur: .035, band: 'highpass', freq: 1500, gain: .10 * g, pan });
  audio.noise({ at: at + .34 + Math.abs(pan) * .2, dur: .5, band: 'lowpass', freq: 260, slideTo: 60, gain: .13 * g, pan: -pan * .7, send: .5 }); // 건너편 건물에서 돌아온 메아리
  if (e.type === 'crackle') for (let i = 0; i < 34; i++) audio.noise({ at: at + 1 + Math.random() * 1.3, dur: .018 + Math.random() * .03, freq: 2400 + Math.random() * 3600, gain: .03 + Math.random() * .06, q: 2, pan: clamp(pan + Math.random() - .5, -1, 1), send: .2 });
  if (e.type === 'willow') audio.noise({ at: at + .5, dur: 2.6, freq: 5200, gain: .014, q: .6, pan, send: .3 });
}

/* ---------- 공연 ---------- */
const make = (x, y, t) => ({ t: +t.toFixed(1), type: S.type, color: S.color, size: S.size, x: +x.toFixed(2), y: +y.toFixed(2), ...(S.type === 'word' ? { word: S.word || '불꽃' } : {}) });
const keep = () => { undo.push(JSON.stringify(S.show)); if (undo.length > 40) undo.shift(); };
const sort = () => S.show.sort((a, b) => a.t - b.t);
function setPlay(on, from = 0) {
  S.playing = on; $('#play-i').setAttribute('d', on ? 'M6 5h4v14H6zM14 5h4v14h-4z' : 'M7 4l13 8-13 8z'); $('#b-play').setAttribute('aria-label', on ? '공연 멈추기' : '공연 시작'); document.body.classList.toggle('show', on);
  if (on) { S.T = from - 1.4; S.queue = S.show.filter((e) => e.t >= from).map((e) => ({ e, at: e.t - RISE(e) })).sort((a, b) => a.at - b.at); S.sel = -1; $('#b-del').hidden = true; }
}
function tickShow(dt) {
  if (!S.playing) return; S.T += dt; while (S.queue.length && S.queue[0].at <= S.T) { const q = S.queue.shift(); fire(q.e, S.T - q.at); }
  if (S.T > LEN + 1.5) { setPlay(false); S.T = 0; if (S.rec) stopRec(); else if (S.demo) setTimeout(() => S.demo && !S.playing && setPlay(true), 1200); else { applause(); crowd(1, .1); WonderLab.toast('공연이 끝났어요. 고치거나, 그대로 보낼 수 있어요.', 3000); } }
}
function applause() { if (!audio.ctx) return; for (let i = 0; i < 90; i++) audio.noise({ at: audio.now + .2 + Math.random() * 2.2, dur: .02, freq: 1200 + Math.random() * 1600, gain: .012 + Math.random() * .02, q: 1.5, pan: Math.random() * 1.8 - .9, send: .2 }); }
function touch() { if (!S.demo) return; S.demo = false; $('#hint').classList.add('off'); }
function shoot(px, py, size = null) {
  audio.ensure(); touch(); const [wx, wy] = toWorld(px, py), [u, v] = norm(wx, wy), e = make(u, v, 0), rise = Math.min(RISE(e), .3); if (size != null) e.size = size; fire(e, 0, rise); flights.at(-1).hand = true; haptic(size > 2 ? [12, 30, 40] : 12); marks.push({ x: px, y: py, t: S.t });
  note(e, rise); if (S.playing && !S.rec) sort();
}
// 공연 중에 쏜 것은 순서표에 적는다
function note(e, late) { if (!S.playing || S.rec || S.show.length >= 120) return; e.t = +clamp(S.T + late, 0, LEN).toFixed(1); keep(); S.show.push(e); }
const marks = [];
/* 손끝의 불티: 누르는 순간 튀고, 오래 누르면 커지고, 그으면 줄이 남았다가 놓을 때 차례로 핀다 */
let hand = null; const LEVEL = [.42, .85, 1.35], lvlOf = (t) => LEVEL.filter((v) => t >= v).length;
function spark(px, py, n, k, stay = 0) {
  if (!R) return; const [x, y] = toWorld(px, py); for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, v = (60 + Math.random() * 170) * k; R.emit(S.t, [x, y, Z], [Math.cos(a) * v, Math.sin(a) * v, 0], 4.5, [1, .9, .66], [1, .42, .1], .16 + Math.random() * .3 * k, .55 + .25 * k, { flick: .5, grav: .8 }); }
  for (let i = 0; i < stay; i++) R.emit(S.t, [x + (Math.random() - .5) * 5, y + (Math.random() - .5) * 5, Z], [(Math.random() - .5) * 8, Math.random() * -6, 0], 1.5, [1, .8, .42], [1, .34, .08], 1.1 + Math.random() * 1.1, .8, { flick: .55, grav: .25 });
}
function tickHand(dt) {
  if (!hand) return; const h = hand, held = S.t - h.t, still = h.path.length < 3, k = still ? clamp(held / LEVEL[2]) : .3; spark(h.x, h.y, 2 + Math.round(k * 7), .55 + k * 1.1, still ? 0 : 1);
  h.light.t = S.t - .03; h.light.x = toWorld(h.x, h.y)[0]; h.light.y = toWorld(h.x, h.y)[1]; h.light.p = .18 + .55 * k; h.light.r = 26 + 60 * k; if (!lights.includes(h.light)) lights.push(h.light);
  const l = still ? lvlOf(held) : 0; if (l > h.lvl) { h.lvl = l; spark(h.x, h.y, 40, 1.3 + l * .35); haptic(10 + l * 8); audio.tone({ freq: [392, 523, 784][l - 1], dur: .5, gain: .09, send: .6 }); audio.tone({ freq: [588, 784, 1176][l - 1], dur: .4, gain: .05, send: .6 }); }
  if (audio.ctx && (h.fizz -= dt) < 0) { h.fizz = .05; const pan = clamp(h.x / view.W * 2 - 1, -.8, .8); audio.noise({ dur: .03 + Math.random() * .05, freq: 3800 + Math.random() * 4200, gain: .035 + .05 * k, q: 1.2, pan }); if (still && held > .16) audio.tone({ freq: 220 * 2 ** (k * 1.8), dur: .1, gain: .03 + .02 * k, type: 'triangle', pan, send: .3 }); }
}
function bloom(path) { // 그은 길을 따라 고르게 골라 차례로 피운다
  const L = [0]; for (let i = 1; i < path.length; i++) L.push(L[i - 1] + Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1])); const all = L.at(-1), gap = Math.max(58, 72 * .62 * view.f / -Z), n = clamp(Math.round(all / gap) + 1, 2, 11);
  for (let i = 0, j = 1; i < n; i++) { const s = all * i / (n - 1); while (j < L.length - 1 && L[j] < s) j++; const q = clamp((s - L[j - 1]) / (L[j] - L[j - 1] || 1)), [wx, wy] = toWorld(lerp(path[j - 1][0], path[j][0], q), lerp(path[j - 1][1], path[j][1], q)), [u, v] = norm(wx, wy), e = make(u, v, 0), late = .05 + i * .09; e.size = 0; if (/word|fall|comet/.test(e.type)) { e.type = 'peony'; delete e.word; } if (!e.color) e.color = 0; const [x, y] = denorm(e.x, e.y); flights.push({ e, x, y, at: S.t + late, seed: ++S.seed * 97, note: i, hand: true }); S.fired++; note(e, late); }
  sort(); haptic([8, 40, 8, 40, 8]); if (n > 5) crowd(.8, .9);
}
over.addEventListener('pointerdown', (e) => {
  if (hand || e.clientY >= view.hor + 30) return; audio.ensure(); touch(); const x = e.clientX, y = Math.min(e.clientY, view.hor - 40); try { over.setPointerCapture(e.pointerId); } catch { /* 이미 떼었음 */ }
  hand = { id: e.pointerId, x, y, t: S.t, path: [[x, y]], lvl: 0, fizz: .05, light: { x: 0, y: 0, z: Z, t: S.t, c: [1, .75, .42], p: .4, r: 30, d: 7 } }; spark(x, y, 30, 1.25); haptic(6);
  const pan = clamp(x / view.W * 2 - 1, -.8, .8); audio.noise({ dur: .07, freq: 3200, gain: .16, q: .9, pan, send: .2 }); audio.tone({ freq: 880, slideTo: 1320, dur: .07, gain: .05, pan, send: .4 });
});
over.addEventListener('pointermove', (e) => { if (!hand || e.pointerId !== hand.id) return; hand.x = e.clientX; hand.y = Math.min(e.clientY, view.hor - 40); const p = hand.path.at(-1); if (Math.hypot(hand.x - p[0], hand.y - p[1]) > 16) { hand.path.push([hand.x, hand.y]); if (R) spark(hand.x, hand.y, 0, .5, 5); } });
const letGo = (e) => { if (!hand || e.pointerId !== hand.id) return; const h = hand; hand = null; if (e.type === 'pointercancel') return; if (h.path.length >= 4) bloom(h.path); else { const l = lvlOf(S.t - h.t); shoot(h.x, h.y, l ? Math.min(3, Math.max(S.size, l)) : null); } };
over.addEventListener('pointerup', letGo); over.addEventListener('pointercancel', letGo);

/* ---------- 순서표 ---------- */
const PAD = 12, tw = () => track.clientWidth - PAD * 2, tx = (t) => PAD + t / LEN * tw(), tAt = (x) => clamp((x - PAD) / tw() * LEN, 0, LEN), lane = (e) => 18 + (1 - e.y) * (track.clientHeight - 34);
const css = (i) => { const c = COLORS[i].c || [1, .72, .32]; return `rgb(${c.map((v) => Math.round(60 + 195 * Math.sqrt(v))).join()})`; };
let grab = null;
track.addEventListener('pointerdown', (e) => {
  audio.ensure(); touch(); const x = e.offsetX, y = e.offsetY; track.setPointerCapture(e.pointerId); let best = 17, hit = -1; S.show.forEach((s, i) => { const d = Math.hypot(tx(s.t) - x, (lane(s) - y) * .7); if (d < best) { best = d; hit = i; } });
  if (hit >= 0) { grab = { e: S.show[hit], x, moved: false, off: S.show[hit].t - tAt(x) }; S.sel = hit; } else { if (S.show.length >= 120) { WonderLab.toast('순서표가 가득 찼어요. 120발까지 넣을 수 있어요.'); return; } keep(); const n = make((Math.random() - .5) * 1.5, clamp(1 - (y - 18) / (track.clientHeight - 34)), tAt(x)); S.show.push(n); sort(); S.sel = S.show.indexOf(n); grab = { e: n, x, moved: true, off: 0 }; audio.tone({ freq: 520, dur: .06, gain: .04 }); if (!S.playing) fire(n); }
  $('#b-del').hidden = false;
});
track.addEventListener('pointermove', (e) => { if (!grab) return; if (!grab.moved && Math.abs(e.offsetX - grab.x) < 4) return; if (!grab.moved) { keep(); grab.moved = true; } grab.e.t = +clamp(tAt(e.offsetX) + grab.off, 0, LEN).toFixed(1); grab.e.y = +clamp(1 - (e.offsetY - 18) / (track.clientHeight - 34)).toFixed(2); sort(); S.sel = S.show.indexOf(grab.e); });
track.addEventListener('pointerup', () => { if (grab && !grab.moved && !S.playing) fire(grab.e); grab = null; }); track.addEventListener('pointercancel', () => { grab = null; });
function del() { if (S.sel < 0) return; keep(); S.show.splice(S.sel, 1); S.sel = -1; $('#b-del').hidden = true; }
track.addEventListener('keydown', (e) => { if (e.key === 'Delete' || e.key === 'Backspace') del(); else if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { const d = e.key === 'ArrowRight' ? 1 : -1; if (S.show.length) { S.sel = (S.sel + d + S.show.length) % S.show.length; $('#b-del').hidden = false; $('#live').textContent = `${S.show[S.sel].t}초 ${SHELLS.find((s) => s.id === S.show[S.sel].type).n}`; } } else return; e.preventDefault(); });
over.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { shoot(view.W * (.25 + Math.random() * .5), view.hor * (.2 + Math.random() * .4)); e.preventDefault(); } });
function drawTrack() {
  const w = track.clientWidth, h = track.clientHeight; tc.clearRect(0, 0, w, h); tc.strokeStyle = 'rgba(246,241,231,.28)'; tc.lineWidth = 1; tc.beginPath(); tc.moveTo(PAD, h - 13.5); tc.lineTo(w - PAD, h - 13.5); tc.stroke();
  tc.font = '500 12px "IBM Plex Sans KR",sans-serif'; tc.textAlign = 'center'; for (let s = 0; s <= LEN; s++) { const x = tx(s), big = s % 5 === 0; tc.fillStyle = `rgba(246,241,231,${big ? .55 : .25})`; tc.fillRect(x - .5, h - (big ? 18 : 16), 1, big ? 5 : 3); if (big) { tc.fillStyle = '#c6c2ba'; tc.fillText(s ? s : '0초', clamp(x, 14, w - 12), h - 1); } }
  S.show.forEach((e, i) => { const x = tx(e.t), y = lane(e), r = [3.6, 4.8, 6.2, 8][e.size], on = S.playing && S.T > e.t && S.T < e.t + .5; tc.fillStyle = css(e.color); tc.globalAlpha = S.playing && S.T > e.t + .5 ? .4 : 1; if (e.type === 'fall') tc.fillRect(x, y - 3, 5.2 / LEN * tw(), 6); else { tc.beginPath(); tc.arc(x, y, on ? r * 1.7 : r, 0, 7); tc.fill(); } tc.globalAlpha = 1; if (i === S.sel) { tc.strokeStyle = '#fff'; tc.lineWidth = 2; tc.beginPath(); tc.arc(x, y, r + 5, 0, 7); tc.stroke(); } });
  if (S.playing && S.T > 0) { const x = tx(Math.min(S.T, LEN)); tc.fillStyle = '#ffb648'; tc.fillRect(x - 1, 2, 2, h - 15); }
  if (!S.show.length) { tc.fillStyle = '#c6c2ba'; tc.textAlign = 'left'; tc.font = '500 13px "IBM Plex Sans KR",sans-serif'; tc.fillText('여기를 눌러 불꽃을 놓으세요', PAD + 6, 24); }
}

/* ---------- 예시 공연 ---------- */
const ev = (t, type, color, size, x, y, word) => ({ t, type, color, size, x, y, ...(word ? { word } : {}) });
const DEMOS = [
  () => { const a = [ev(.8, 'chrys', 0, 2, 0, .62), ev(2.6, 'peony', 5, 1, -.5, .5), ev(3.0, 'peony', 6, 1, .5, .5), ev(4.8, 'ring', 4, 1, -.35, .72), ev(5.1, 'ring', 1, 1, .35, .72), ev(6.8, 'double', 1, 2, 0, .66), ev(9, 'palm', 3, 1, -.55, .6), ev(9.5, 'palm', 3, 1, .55, .6), ev(11.6, 'comet', 7, 1, -.3, .8), ev(12.1, 'comet', 7, 1, .3, .8), ev(13.6, 'heart', 1, 1, 0, .6), ev(15.8, 'crackle', 3, 1, -.45, .7), ev(16.4, 'crackle', 3, 1, .45, .7), ev(18.3, 'fall', 3, 1, 0, 0), ev(19, 'willow', 3, 1, -.4, .8), ev(20.2, 'willow', 3, 2, .3, .85)]; return a.concat(finale(24)); },
  () => { const a = []; for (let i = 0; i < 8; i++) a.push(ev(1 + i * .45, 'peony', 1 + i % 7, 0, -.85 + i * .243, .35 + .3 * Math.sin(i / 7 * 3.14))); a.push(ev(6, 'willow', 3, 2, 0, .85), ev(8.6, 'willow', 7, 1, -.6, .7), ev(9.2, 'willow', 7, 1, .6, .7)); for (let i = 0; i < 6; i++) a.push(ev(12.4 + i * .55, 'ring', [5, 6, 4, 5, 6, 4][i], 1, (i % 2 ? .1 : -.1) * (i + 1) * 1.3, .45 + i * .07)); a.push(ev(17.2, 'fall', 7, 1, 0, 0), ev(18, 'palm', 2, 2, 0, .75), ev(20.5, 'word', 3, 1, 0, .62, '안녕'), ev(23.4, 'double', 6, 1, -.4, .6), ev(23.8, 'double', 5, 1, .4, .6)); return a.concat(finale(25)); },
  () => { const a = [ev(1, 'heart', 1, 1, -.4, .55), ev(1.5, 'heart', 6, 1, .4, .55), ev(4, 'word', 7, 1, 0, .6, '사랑해'), ev(7.4, 'palm', 1, 1, -.6, .6), ev(7.8, 'palm', 2, 1, 0, .8), ev(8.2, 'palm', 3, 1, .6, .6)]; for (let i = 0; i < 10; i++) a.push(ev(11 + i * .5, i % 2 ? 'crackle' : 'chrys', 0, i % 3, Math.sin(i * 2.3) * .75, .4 + (i * .37 % .55))); a.push(ev(17.5, 'willow', 3, 2, -.25, .9), ev(18.2, 'willow', 3, 2, .25, .9), ev(21.6, 'heart', 1, 2, 0, .62)); return a.concat(finale(24.6)); }
];
function finale(at = 24) { const r = rng(Math.floor(at * 10) + S.show.length), t = ['chrys', 'willow', 'double', 'crackle', 'peony', 'palm'], a = []; for (let i = 0; i < 15; i++) a.push(ev(+Math.min(LEN - .2, at + i * (LEN - .8 - at) / 15).toFixed(1), t[i % 6], i > 11 ? 3 : 0, i > 10 ? 2 : 1, +(((i * .618) % 1) * 1.7 - .85).toFixed(2), +(.42 + r() * .52).toFixed(2))); return a; }
let demo = 0;

/* ---------- 링크 ---------- */
function encode() {
  const b = [], words = []; for (const e of S.show) { const t = Math.round(e.t * 10), ty = SHELLS.findIndex((s) => s.id === e.type); b.push(t & 255, (t >> 8) | (e.size << 2) | (ty << 4), e.color, Math.round((e.x + 1) * 127), Math.round(e.y * 255)); if (e.type === 'word') words.push(e.word); }
  return `#1.${btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')}.${words.map(encodeURIComponent).join('~')}`;
}
function decode(h) {
  const m = h.match(/^#1\.([\w-]*)\.(.*)$/); if (!m) return null; try { const s = atob(m[1].replace(/-/g, '+').replace(/_/g, '/')), w = m[2] ? m[2].split('~').map(decodeURIComponent) : [], out = []; for (let i = 0; i + 4 < s.length && out.length < 120; i += 5) { const [a, b, c, x, y] = [0, 1, 2, 3, 4].map((k) => s.charCodeAt(i + k)), sh = SHELLS[b >> 4]; if (!sh) continue; const e = ev(Math.min(LEN, (a | (b & 3) << 8) / 10), sh.id, c % COLORS.length, Math.min(3, (b >> 2) & 3), x / 127 - 1, y / 255); if (sh.id === 'word') e.word = (w.shift() || '불꽃').slice(0, 5); out.push(e); } return out.length ? out : null; } catch { return null; }
}

/* ---------- 조작부 ---------- */
SHELLS.forEach((s, i) => {
  const b = document.createElement('button'), c = document.createElement('canvas'); b.className = 'shell'; b.type = 'button'; c.width = c.height = 80; b.append(c, s.n); b.dataset.shell = s.id; b.setAttribute('aria-pressed', String(s.id === S.type)); icon(c.getContext('2d'), s.id);
  b.onclick = () => { S.type = s.id; $$('.shell').forEach((q) => q.setAttribute('aria-pressed', String(q === b))); $('#word').hidden = s.id !== 'word'; if (S.sel >= 0) { keep(); const e = S.show[S.sel]; e.type = s.id; if (s.id === 'word') e.word = S.word; else delete e.word; } }; $('#shells').append(b);
});
function icon(g, id) { // 설계도를 그대로 돌려 작은 그림을 만든다
  g.translate(40, 40); g.globalCompositeOperation = 'lighter'; const k = id === 'fall' ? .15 : .36; if (id === 'word') { g.fillStyle = '#ffc96b'; g.font = '700 38px "Black Han Sans",sans-serif'; g.textAlign = 'center'; g.fillText('가', 0, 14); return; }
  let n = 0; burst((p, v, d, c, e, life, size, o = {}) => { if ((o.start || 0) > 0 && id !== 'comet' && id !== 'fall') return; if (n++ % (id === 'fall' ? 7 : id === 'palm' || id === 'heart' || id === 'ring' ? 1 : 2)) return; const col = `rgba(${c.map((q) => 80 + q * 175 | 0).join()},`; const T = o.kind ? life : life * .55, q = (1 - Math.exp(-d * T)) / d; let x, y, x0, y0; if (id === 'fall') { x = p[0]; y = 17 - (o.start || 0) * 26 - 20; g.fillStyle = col + '.8)'; g.fillRect(x * k, -y * .32 - 26, 1.4, 5); return; } if (id === 'comet') { if (o.kind) return; g.fillStyle = col + '.8)'; g.fillRect(p[0] * .5, 34 - p[1] * .30, 2, 2); return; } x = p[0] + v[0] * q; y = p[1] + v[1] * q - 9.8 / d * (T - q); x0 = p[0] + v[0] * q * .72; y0 = p[1] + v[1] * q * .72; if (id === 'willow' || id === 'palm') { x0 = p[0]; y0 = p[1]; g.lineWidth = .8; } g.strokeStyle = col + '.75)'; g.lineWidth = size * 1.3; g.beginPath(); g.moveTo(x0 * k, -y0 * k); g.lineTo(x * k, -y * k); g.stroke(); }, { type: id, at: [0, id === 'comet' ? 210 : 0, 0], size: 1, color: { chrys: [1, .3, .2], peony: [.3, .55, 1], double: [.7, .35, 1], ring: [.3, 1, .5] }[id] || null }, 5);
}
COLORS.forEach((c, i) => { const b = document.createElement('button'), d = document.createElement('i'); b.type = 'button'; d.style.setProperty('--c', c.css || css(i)); b.append(d); b.setAttribute('aria-label', c.n); b.title = c.n; b.setAttribute('aria-pressed', String(!i)); b.onclick = () => { S.color = i; $$('#colors button').forEach((q) => q.setAttribute('aria-pressed', String(q === b))); if (S.sel >= 0) { keep(); S.show[S.sel].color = i; } }; $('#colors').append(b); });
$('#b-size').onclick = () => { S.size = (S.size + 1) % 3; $('#b-size').textContent = SIZES[S.size][0]; if (S.sel >= 0) { keep(); S.show[S.sel].size = S.size; } };
$('#word').onsubmit = (e) => { e.preventDefault(); $('#word-in').blur(); }; $('#word-in').oninput = (e) => { document.fonts.load('300 40px "IBM Plex Sans KR"', e.target.value); S.word = e.target.value.trim().slice(0, 5); if (S.sel >= 0 && S.show[S.sel].type === 'word') S.show[S.sel].word = S.word || '불꽃'; };
$('#b-play').onclick = () => { audio.ensure(); touch(); setPlay(!S.playing); if (!S.playing) S.T = 0; };
$('#b-undo').onclick = () => { const u = undo.pop(); if (!u) return WonderLab.toast('되돌릴 것이 없어요.'); S.show = JSON.parse(u); S.sel = -1; $('#b-del').hidden = true; };
$('#b-del').onclick = del;
$('#b-finale').onclick = () => { audio.ensure(); touch(); keep(); S.show = S.show.filter((e) => e.t < 24).concat(finale(24)); sort(); S.sel = -1; $('#b-del').hidden = true; WonderLab.toast('마지막 6초에 열다섯 발을 넣었어요.'); if (!S.playing) setPlay(true, 23); };
$('#b-demo').onclick = () => { audio.ensure(); touch(); keep(); demo = (demo + 1) % DEMOS.length; S.show = DEMOS[demo](); sort(); setPlay(true); };
$('#b-new').onclick = () => { touch(); keep(); S.show = []; S.sel = -1; $('#b-del').hidden = true; setPlay(false); S.T = 0; };
$('#b-share').onclick = () => { if (!S.show.length) return WonderLab.toast('먼저 순서표에 불꽃을 놓아 주세요.'); history.replaceState(null, '', encode()); WonderLab.share({ title: '한강 불꽃 연출', text: `한강에 불꽃 ${S.show.length}발을 준비했어요.` }); };
let dest = null;
function stopRec() { const r = S.rec; S.rec = null; $('#b-rec').textContent = '영상으로 저장'; r?.stop(); }
$('#b-rec').onclick = () => {
  if (S.rec) return stopRec(); if (!cv.captureStream || !window.MediaRecorder) return WonderLab.toast('이 브라우저에서는 영상 저장을 쓸 수 없어요.'); if (!S.show.length) return WonderLab.toast('먼저 순서표에 불꽃을 놓아 주세요.');
  audio.ensure(); touch(); const st = cv.captureStream(30); if (audio.ctx) { dest ||= audio.ctx.createMediaStreamDestination(); audio.master.connect(dest); dest.stream.getAudioTracks().forEach((t) => st.addTrack(t)); }
  const type = ['video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm'].find((t) => MediaRecorder.isTypeSupported(t)), rec = new MediaRecorder(st, { mimeType: type, videoBitsPerSecond: 9e6 }), parts = []; rec.ondataavailable = (e) => parts.push(e.data);
  rec.onstop = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(parts, { type })); a.download = `hangang-fireworks.${type.includes('mp4') ? 'mp4' : 'webm'}`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 9000); WonderLab.toast('영상을 저장했어요.'); }; rec.start(1000); S.rec = rec; $('#b-rec').textContent = '녹화 멈추고 저장'; setPlay(true); WonderLab.toast('30초 공연을 녹화하고 있어요.');
};
audio.bindMute($('#b-mute'));
addEventListener('keydown', (e) => { if (e.key === 'p' && document.activeElement?.id !== 'word-in') $('#b-play').click(); });

/* ---------- 매 프레임 ---------- */
const LA = new Float32Array(40), LC = new Float32Array(30), SM = new Float32Array(96), glow = [0, 0, 0]; let pace = 1, frames = 2;
function render(_, dt, t) {
  if (slow > 0) slow -= dt; pace = lerp(pace, slow > 0 ? .3 : 1, 1 - Math.exp(-dt * (slow > 0 ? 18 : 4))); S.t += dt * pace; tickShow(dt * pace); tickHand(dt);
  for (let i = kicks.length - 1; i >= 0; i--) if (S.t >= kicks[i].t) { kick = Math.max(kick, kicks[i].k); kicks.splice(i, 1); }
  kick *= Math.exp(-dt * 7); cv.style.transform = kick > .02 && !reduced() ? `translate(${(Math.sin(t * 71) * kick * 5).toFixed(1)}px,${(Math.cos(t * 83) * kick * 7).toFixed(1)}px) scale(1.012)` : '';
  for (let i = flights.length - 1; i >= 0; i--) if (S.t >= flights[i].at) { const f = flights.splice(i, 1)[0]; pop(f); }
  const d = view.dpr, soft = reduced() ? .4 : 1; for (let i = lights.length - 1; i >= 0; i--) { const l = lights[i], a = S.t - l.t; if (a > (l.hold || 0) + 5) lights.splice(i, 1); else l.i = a < 0 ? 0 : l.p * soft * (l.hold && a < l.hold ? Math.min(1, a * 2) * (.85 + .15 * Math.sin(S.t * 21)) : Math.min(1, a * 40) * (Math.exp(-(a - (l.hold || 0)) * l.d) * .82 + .18 * Math.exp(-a * .7))); }
  lights.sort((a, b) => b.i - a.i); LA.fill(0); LC.fill(0); glow.fill(0);
  lights.slice(0, 10).forEach((l, i) => { const [x, y] = toScreen(l.x, l.y, l.z); LA.set([x * d, y * d, l.i, l.r * view.f / -l.z * d], i * 4); LC.set(l.c, i * 3); for (let k = 0; k < 3; k++) glow[k] += l.c[k] * l.i * .5; });
  SM.fill(0); smoke.forEach((s, i) => { const a = S.t - s.t; if (a > 15 || a < 0) return; const [x, y] = toScreen(s.x + a * 7, s.y + a * 1.2 - 4); SM.set([x * d, y * d, s.s * (1 + a * .13) * view.f / 450 * d, s.a * Math.min(1, a * 1.6) * Math.exp(-a * .20)], i * 4); });
  R?.draw({ t: S.t, dt: Math.max(dt * pace, .001), f: view.f * d, hor: view.hor * d, px: d, time: reduced() ? t * .3 : t, lights: LA, lightC: LC, smoke: SM, glow });
  c2.clearRect(0, 0, view.W, view.H); if (!R) flat(dt);
  for (let i = marks.length - 1; i >= 0; i--) { const m = marks[i], a = (S.t - m.t) / 1.35; if (a > 1) { marks.splice(i, 1); continue; } c2.strokeStyle = `rgba(255,220,160,${.8 * (1 - a)})`; c2.lineWidth = 1.4; c2.beginPath(); c2.arc(m.x, m.y, 20 * (1 - a) + 4, 0, 7); c2.stroke(); }
  if (S.sel >= 0 && !S.playing) { const e = S.show[S.sel]; if (e && e.type !== 'fall') { const [x, y] = toScreen(...denorm(e.x, e.y)); c2.strokeStyle = 'rgba(255,255,255,.6)'; c2.lineWidth = 1; c2.beginPath(); c2.moveTo(x - 10, y); c2.lineTo(x + 10, y); c2.moveTo(x, y - 10); c2.lineTo(x, y + 10); c2.stroke(); } }
  if (!(++frames % 3) || grab) drawTrack();
}
// WebGL을 못 쓸 때: 점으로만 터지는 간단한 화면
function flat(dt) { c2.fillStyle = '#0a0f1e'; c2.fillRect(0, 0, view.W, view.H); c2.fillStyle = '#05070d'; c2.fillRect(0, view.hor, view.W, view.H); for (const l of lights) { const [x, y] = toScreen(l.x, l.y, l.z), a = S.t - l.t; for (let i = 0; i < 60; i++) { const q = i * 2.4, r = l.r * (1 - Math.exp(-a * 2)) * (.6 + .4 * Math.sin(i * 7)) * view.f / 450; c2.fillStyle = `rgba(${l.c.map((v) => v * 255 | 0).join()},${clamp(1 - a / 2)})`; c2.fillRect(x + Math.cos(q) * r, y + Math.sin(q) * r + a * a * 6, 2.5, 2.5); } } }

/* ---------- 시작 ---------- */
const got = decode(location.hash); S.show = got || DEMOS[0](); sort(); if (got) { S.demo = false; $('#hint').textContent = '누군가 보낸 공연이에요. 하늘을 누르면 내 불꽃을 보탤 수 있어요.'; }
Promise.all(['400 40px "Black Han Sans"', '300 40px "IBM Plex Sans KR"'].map((f) => document.fonts.load(f, '가사랑해안녕불꽃'))).then(() => { const q = $('[data-shell="word"] canvas'); q.width = 80; icon(q.getContext('2d'), 'word'); });
setPlay(true, 0); S.T = -.55;
loop({ render });
window.__lab = { S, view, fire, encode, decode, get live() { return R?.live; }, setPlay, DEMOS, flights, get hand() { return hand; }, get pace() { return pace; }, get kick() { return kick; } };
