import { audio, reduced, haptic, $, rng, loop, fitCanvas, pointIn, clamp, damp, savePNG } from '../lib/kit.js';
import { N, trace, sweep, level, LEVELS } from './optics.js';
import { COL, GLOW, BAR, CAP, LINE, css, mk, sprites } from './parts.js';

const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } }, write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* 저장 불가 */ } };
const cv = $('#cv'), ctx = cv.getContext('2d'), sheet = $('#sheet'), TAU = Math.PI * 2, KEY = 'wl_optics_done', CNAME = { r: '빨간', g: '초록', b: '파란' }, rand = (a, b) => a + Math.random() * (b - a);
let done = read(KEY, {}); if (!done || typeof done !== 'object' || Array.isArray(done)) done = {};
let id = 0, items = [], tray = [], sol = [], res = { segs: [], targets: [], ok: false }, still = [], won = false, helped = false, sel = null, cur = { x: 4, y: 4 }, kb = false, drag = null, L = null, free = false, pickT = -1;
let vis = { segs: [], targets: [] }, front = 999, born = 0, touched = false, landing = false, finger = null, burst = false, spin = 0, rot = 0, mood = 0, clock = 0;
const at = (x, y) => items.find((q) => q.x === x && q.y === y), movable = (q) => !!q.mv, optic = (q) => q.m !== undefined;
const FREE = [{ kind: 'mirror', m: 1 }, { kind: 'split', m: 3 }, { kind: 'dich', c: 'r', m: 3 }, { kind: 'dich', c: 'g', m: 3 }, { kind: 'dich', c: 'b', m: 3 }, { kind: 'target', c: 'rgb', need: .1, any: 1 }, { kind: 'laser', c: 'r', d: 0 }, { kind: 'laser', c: 'g', d: 0 }, { kind: 'laser', c: 'b', d: 0 }, { kind: 'laser', c: 'rgb', d: 0 }];

/* ---------- 배치와 바탕 ---------- */
const LS = .36, lm = mk(1, 1), lg = lm.getContext('2d'), fm = mk(1, 1), fg = fm.getContext('2d'); // 빛 지도와 안개 지도는 작게 그려 늘린다
let scene = null, ambient = null, put1 = null;
const view = fitCanvas(cv, { ctx, adapt: true, onResize: () => { if (L) layout(); } });
function layout() {
  const w = view.w, h = view.h, side = w > 860 && w > h || h <= 480, hd = $('.head').getBoundingClientRect(), ft = $('.foot').getBoundingClientRect(), slots = free || tray.length || items.some(movable), n = free ? FREE.length : Math.max(tray.length + items.filter(movable).length, 1); let u, bx, by, T;
  if (side) { const x0 = hd.right + 34, slot = Math.min(74, (h - 40) / n); u = Math.min((h - 76) / N, (w - x0 - slot - 58) / N); const W = u * N; bx = x0 + (w - x0 - slot - 40 - W) / 2; by = (h - W) / 2 + 8; T = { x: bx + W + 26, y: by + (W - slot * n) / 2, w: slot, h: slot * n, s: slot, v: 1, n }; }
  else { const top = hd.bottom + 26, room = ft.top - top - 6, s = Math.min(58, (w - 20) / n); u = Math.min((w - 20) / N, (room - s - 14) / N); const W = u * N; bx = (w - W) / 2; by = top + Math.max(0, (room - W - (slots ? s + 14 : 0)) / 2); T = { x: (w - s * n) / 2, y: by + W + 12, w: s * n, h: s, s, v: 0, n }; }
  if (u < 6) { u = 6; bx = (w - u * N) / 2; } // 키보드 등으로 화면이 아주 낮을 때
  L = { u, bx, by, T, slots, cx: (x) => bx + (x + .5) * u, cy: (y) => by + (y + .5) * u }; scene = null;
}
const G = (() => { const R = rng(4), p = new Float32Array(65536); for (let i = 0; i < 65536; i++) p[i] = R(); return p; })();
const haze = (() => { // 이어 붙는 안개 무늬
  const S = 256, c = mk(S, S), g = c.getContext('2d'), im = g.createImageData(S, S), v = (x, y, n) => G[((y % n + n) % n) * 97 + ((x % n + n) % n) * 13 + n * 311 & 65535], e = (t) => t * t * (3 - 2 * t);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { let s = 0, a = .5; for (const n of [4, 8, 16, 32]) { const X = x / S * n, Y = y / S * n, i = Math.floor(X), j = Math.floor(Y), fx = e(X - i), fy = e(Y - j); s += a * ((v(i, j, n) * (1 - fx) + v(i + 1, j, n) * fx) * (1 - fy) + (v(i, j + 1, n) * (1 - fx) + v(i + 1, j + 1, n) * fx) * fy); a /= 2; } const k = (y * S + x) * 4; im.data[k] = im.data[k + 1] = im.data[k + 2] = 255; im.data[k + 3] = clamp((s - .3) * 2.1) * 255; }
  g.putImageData(im, 0, 0); return c;
})();
const puffArt = (() => { const c = mk(96, 96), g = c.getContext('2d'), R = rng(9); for (let i = 0; i < 26; i++) { const a = R() * TAU, d = R() * 24, r = 12 + R() * 14, x = 48 + Math.cos(a) * d, y = 48 + Math.sin(a) * d, f = g.createRadialGradient(x, y, 0, x, y, r); f.addColorStop(0, 'rgba(255,255,255,.2)'); f.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = f; g.fillRect(0, 0, 96, 96); } return c; })();
function paintScene() { // 환한 데서 본 색으로 그려 두고, 매 순간 빛을 곱한다
  const w = view.w, h = view.h, d = view.dpr, c = (scene = mk(w * d, h * d)), g = c.getContext('2d'); g.scale(d, d); const { u, bx, by, T } = L, W = u * N; let f;
  put1 = sprites(u, d); lm.width = fm.width = Math.ceil(w * LS); lm.height = fm.height = Math.ceil(h * LS);
  f = g.createLinearGradient(0, 0, 0, h); f.addColorStop(0, '#7a4f78'); f.addColorStop(1, '#4d3a68'); g.fillStyle = f; g.fillRect(0, 0, w, h); // 벨벳 커튼
  for (let x = -10; x < w; x += 38) { f = g.createLinearGradient(x, 0, x + 38, 0); f.addColorStop(0, 'rgba(12,4,24,.62)'); f.addColorStop(.42, 'rgba(255,214,240,.13)'); f.addColorStop(.62, 'rgba(0,0,0,0)'); f.addColorStop(1, 'rgba(12,4,24,.62)'); g.fillStyle = f; g.fillRect(x, 0, 38, h); }
  const plate = (x, y, W, H, r, rim) => {
    g.save(); g.shadowColor = 'rgba(4,2,12,.9)'; g.shadowBlur = 28; g.shadowOffsetY = 12; g.fillStyle = '#7b5a2a'; g.beginPath(); g.roundRect(x - rim, y - rim, W + rim * 2, H + rim * 2, r + rim); g.fill(); g.restore();
    f = g.createLinearGradient(x, y - rim, x + W, y + H + rim); f.addColorStop(0, '#ffe9b4'); f.addColorStop(.3, '#c79a50'); f.addColorStop(.55, '#f3d592'); f.addColorStop(1, '#93692d'); g.fillStyle = f; g.beginPath(); g.roundRect(x - rim, y - rim, W + rim * 2, H + rim * 2, r + rim); g.fill();
    g.save(); g.beginPath(); g.roundRect(x, y, W, H, r); g.clip(); f = g.createLinearGradient(x, y, x + W, y + H); f.addColorStop(0, '#bccad0'); f.addColorStop(.5, '#9fb1ba'); f.addColorStop(1, '#8ba0ac'); g.fillStyle = f; g.fillRect(x, y, W, H); for (let k = 0; k < H; k++) { const v = G[(k * 13 + (x | 0)) & 65535]; g.fillStyle = v > .5 ? `rgba(255,255,255,${(v - .5) * .16})` : `rgba(0,14,30,${(.5 - v) * .2})`; g.fillRect(x, y + k, W, 1); } g.restore();
    g.strokeStyle = 'rgba(10,20,30,.55)'; g.lineWidth = 1.5; g.beginPath(); g.roundRect(x, y, W, H, r); g.stroke();
  };
  const m = Math.min(5, bx - 5), rim = 4; plate(bx - m, by - m, W + 2 * m, W + 2 * m, 7, rim); if (L.slots) plate(T.x - 4, T.y - 3, T.w + 8, T.h + 6, 6, 3);
  g.strokeStyle = 'rgba(8,34,52,.2)'; g.lineWidth = 1; for (let k = 1; k < N; k++) { g.beginPath(); g.moveTo(bx + k * u, by); g.lineTo(bx + k * u, by + W); g.moveTo(bx, by + k * u); g.lineTo(bx + W, by + k * u); g.stroke(); }
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const X = L.cx(x), Y = L.cy(y), r = u * .085; g.fillStyle = 'rgba(255,255,255,.55)'; g.beginPath(); g.arc(X + r * .2, Y + r * .28, r * 1.3, 0, TAU); g.fill(); g.fillStyle = '#5b7d8c'; g.beginPath(); g.arc(X, Y, r * 1.22, 0, TAU); g.fill(); f = g.createRadialGradient(X + r * .2, Y + r * .4, r * .1, X, Y, r); f.addColorStop(0, '#27404c'); f.addColorStop(1, '#050b10'); g.fillStyle = f; g.beginPath(); g.arc(X, Y, r, 0, TAU); g.fill(); }
  ambient = mk(lm.width, lm.height); const a = ambient.getContext('2d'); a.scale(LS, LS); a.fillStyle = '#2a2c40'; a.fillRect(0, 0, w + 9, h + 9); const X = bx + W * .5, Y = by + W * .42; f = a.createRadialGradient(X, Y, 0, X, Y, Math.max(W * .95, 260)); f.addColorStop(0, '#8696b4'); f.addColorStop(.5, '#58658a'); f.addColorStop(1, 'rgba(42,44,64,0)'); a.fillStyle = f; a.fillRect(0, 0, w + 9, h + 9);
}

/* ---------- 소리: 거울마다 한 음씩, 꽃은 피어 있는 동안 화음을 낸다 ---------- */
const PENTA = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24, 26], hz = (i) => 293.66 * 2 ** (PENTA[clamp(i, 0, 11)] / 12), BELL = { r: 293.66, g: 392, b: 493.88 }, last = {};
const every = (k, ms) => { const t = performance.now(); if (t - (last[k] || -1e9) < ms) return false; last[k] = t; return true; }, panAt = (x) => clamp(x / 4 - 1, -1, 1) * .7;
function ting(i, x, { gain = .07, when = 0, dur = .7 } = {}) { const f = hz(i) * 2, t = audio.now + when, j = rand(-6, 6); audio.tone({ freq: f, at: t, dur, gain, type: 'sine', send: .5, pan: panAt(x), detune: j }); audio.tone({ freq: f * 2.76, at: t, dur: dur * .3, gain: gain * .28, send: .4, pan: panAt(x), detune: j }); }
const clunk = (x = 4) => { audio.tone({ freq: rand(130, 150), slideTo: 78, dur: .1, gain: .2, pan: panAt(x) }); audio.noise({ dur: .05, gain: .12, freq: rand(1300, 1700), q: 1.5, pan: panAt(x) }); };
const ratchet = (x) => { audio.noise({ dur: .025, gain: .13, freq: rand(2900, 3700), q: 2.5, pan: panAt(x) }); audio.tone({ freq: rand(180, 205), dur: .035, gain: .09, pan: panAt(x) }); };
const swish = (x) => audio.noise({ dur: .3, gain: .05, freq: rand(1500, 1900), slideTo: 5200, q: 1.1, send: .5, pan: panAt(x) });
const bell = (q) => [...q.c].forEach((c, k) => { audio.tone({ freq: BELL[c] * 2, at: audio.now + k * .05, dur: 1.3, gain: .085, send: .6, pan: panAt(q.x) }); audio.tone({ freq: BELL[c] * 5.4, at: audio.now + k * .05, dur: .35, gain: .02, send: .5, pan: panAt(q.x) }); });
const voices = new Map();
function sing(q, on) {
  const c = audio.ctx; if (!c) return; let v = voices.get(q); if (!v) { if (on < .05 || voices.size > 5) return; v = { g: c.createGain(), o: [], on: 0 }; v.g.gain.value = 0; const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 1100; v.g.connect(f).connect(audio.master); f.connect(audio.wet); for (const k of q.c) for (const d of [-4, 5]) { const o = c.createOscillator(); o.type = 'triangle'; o.frequency.value = BELL[k] / 2; o.detune.value = d; o.connect(v.g); o.start(); v.o.push(o); } voices.set(q, v); }
  if (Math.abs(on - v.on) > .03 || (on === 0 && v.on)) { v.on = on; v.g.gain.setTargetAtTime(on * .02 / Math.sqrt(q.c.length), c.currentTime, .12); }
}
function hush() { const c = audio.ctx; for (const v of voices.values()) { v.g.gain.setTargetAtTime(0, c.currentTime, .1); v.o.forEach((o) => o.stop(c.currentTime + .8)); } voices.clear(); }

/* ---------- 진행 ---------- */
const tell = (t) => { $('#say').textContent = t; };
const LEAD = { 0: '거울을 누르면 빛이 휙 돌아가요. 유리꽃에 닿게 해 보세요.', 2: '따로 놓인 거울을 끌어 구멍에 끼우고, 눌러서 돌려요.', 4: '점선 거울은 반투명거울이에요. 빛의 절반은 지나가고 절반은 꺾여요.', 5: '한 번 누를 때마다 22.5도씩 돌아가요. 빛은 그 두 배인 45도만큼 꺾이고요.', 8: '색 거울은 제 색만 반사하고 다른 색은 통과시켜요.', 9: '흰빛은 빨강, 초록, 파랑을 섞은 거예요. 꽃마다 원하는 색만 보내세요.' };
const bloom = new Map(); let puffs = [], dust = [], glints = [], waves = [];
function begin(i, quiet) {
  id = i; free = i === 'free'; won = helped = burst = landing = false; sel = drag = finger = null; pickT = -1; bloom.clear(); hush(); dust = []; glints = []; waves = []; mood = Math.min(mood, .6); if (free) { items = [{ kind: 'laser', x: 0, y: 6, d: 0, c: 'rgb', mv: 1 }, { kind: 'dich', x: 3, y: 6, m: 6, c: 'r', mv: 1 }, { kind: 'dich', x: 5, y: 6, m: 6, c: 'g', mv: 1 }, { kind: 'mirror', x: 7, y: 6, m: 6, mv: 1 }, { kind: 'split', x: 3, y: 2, m: 2, mv: 1 }, { ...FREE[5], x: 5, y: 1, mv: 1 }, { ...FREE[5], x: 7, y: 2, mv: 1 }]; tray = []; sol = []; }
  else { const g = level(i); items = g.items.map((q) => ({ ...q })); tray = g.tray.map((q) => ({ ...q, mv: 1 })); sol = g.sol; write('wl_optics_last', i); }
  $('#w-no').textContent = free ? '목표 없음' : `실험 ${i + 1} / ${LEVELS.length}`; $('#w-name').textContent = free ? '자유 실험대' : LEVELS[i].name; $('#b-png').hidden = !free; $('#b-next').textContent = i === LEVELS.length - 1 ? '자유 실험대' : '다음 실험'; tell(free ? '부품을 마음껏 끼우고 돌려 보세요. 판 밖으로 끌면 치워져요.' : LEAD[i] || (tray.length ? '부품을 끌어 끼우고, 눌러서 돌리세요. 유리꽃을 모두 피우면 끝나요.' : '거울을 눌러 돌려 보세요.'));
  for (const q of [...items]) q.age = reduced() ? 9 : -.05 * items.indexOf(q); born = clock; layout(); run(true); front = reduced() ? 999 : -14; hud();
  if (!quiet && audio.ctx) { for (let k = 0; k < Math.min(items.length, 7); k++) audio.noise({ at: audio.now + k * .05, dur: .03, gain: .07, freq: rand(2000, 3600), q: 2, pan: rand(-.5, .5) }); audio.tone({ freq: 70, slideTo: 140, at: audio.now + .3, dur: .5, gain: .1, type: 'triangle', cutoff: 700 }); audio.noise({ at: audio.now + .5, dur: .35, gain: .05, freq: 900, slideTo: 3800, send: .5 }); }
}
const hud = () => { $('#b-next').hidden = !won || free; $('#b-hint').hidden = free || won; $('#b-ccw').disabled = !(sel && (sel.turn || sel.mv) && sel.kind !== 'target') || won; };
/** 판정은 언제나 멈춘 자리의 trace로 한다. 돌고 있는 동안의 빛(sweep)은 보여 주기만 한다 */
function run(quiet) {
  res = trace(items); still = res.segs.map((s) => { if (s.end !== 'wall' && s.end !== 'laser') return s; const l = s.s1 - s.s0, k = 1 - .4 * Math.hypot(s.x1 - s.x0, s.y1 - s.y0) / l / l; return { ...s, x1: s.x0 + (s.x1 - s.x0) * k, y1: s.y0 + (s.y1 - s.y0) * k }; }); if (quiet) return; landing = true; front = 999;
  if (res.ok && !won && !free) { won = true; sel = null; const v = helped ? 1 : 2; if (!(done[id] >= v)) { done[id] = v; write(KEY, done); } const all = LEVELS.map((_, i) => done[i]).filter(Boolean).length; window.WonderLab?.record({ done: all }, (p, q) => q.done > (p.done || 0)); tell(helped ? '꽃이 모두 피었어요. 다음에는 혼자 피워 보세요.' : id === LEVELS.length - 1 ? '마지막 꽃까지 다 피웠어요. 스무 판을 모두 지났어요.' : '꽃이 피었어요. 빛줄기를 손으로 튕겨 보세요.'); }
  else if (!free && !won) { const x = res.targets.find((t) => t.extra.length), low = res.targets.find((t) => t.level > 0 && !t.ok); if (x) tell(`꽃 하나에 ${CNAME[x.extra[0]]}빛이 섞였어요. 다른 색은 들어가면 안 돼요.`); else if (low) tell(`꽃에 빛이 ${Math.round(low.level * 100)}%만 닿았어요. ${Math.round(low.t.need * 100)}% 넘게 필요해요.`); } hud();
}
function land() { // 거울이 멈춘 순간: 빛이 지나간 거울이 차례로 울리고, 다 피면 터진다
  landing = false; let k = 0; const seen = new Set(); for (const s of [...res.segs].sort((a, b) => a.s0 - b.s0)) if (s.hit && optic(s.hit) && !seen.has(s.hit) && k < 7) { seen.add(s.hit); const w = k * .07; ting(2 + k + (s.c === 'b' ? 3 : s.c === 'g' ? 1 : 0), s.x1, { gain: .055, when: w }); glints.push({ x: s.x1, y: s.y1, t: -w, c: s.c }); k++; }
  if (won && !burst) { burst = true; setTimeout(() => won && celebrate(), reduced() ? 0 : 90 + k * 70); }
}
function celebrate() {
  spin = 3.4; haptic([14, 50, 26]); for (const t of res.targets) { waves.push({ x: t.t.x, y: t.t.y, t: 0, c: t.t.c }); for (let i = 0; i < 26 && !reduced(); i++) spark(t.t.x, t.t.y, t.t.c, 1.5); }
  $('#b-next').animate?.([{ scale: .8, opacity: 0 }, { scale: 1.06, opacity: 1 }, { scale: 1 }], { duration: reduced() ? 1 : 420, easing: 'ease-out' }); if (!audio.ctx) return;
  const t = audio.now; audio.tone({ freq: 92, slideTo: 46, dur: 1.1, gain: .26, at: t }); audio.noise({ dur: 1.3, gain: .1, freq: 300, slideTo: 3200, q: .6, at: t, send: .7 }); // 쿵 하고 번지는 빛
  const up = [0, 4, 7, 12, 16, 19, 24]; up.forEach((n, i) => { const at = t + .06 + i * .075; audio.tone({ freq: 293.66 * 2 ** (n / 12), at, dur: 1.9, gain: .075, type: 'triangle', cutoff: 4600, send: .7, pan: (i % 2 ? 1 : -1) * .35 }); }); for (let i = 0; i < 9; i++) ting(5 + Math.floor(rand(0, 7)), rand(0, 8), { gain: .018, when: .5 + i * rand(.09, .16), dur: 1.1 }); // 유리 조각 같은 여운
}
function spark(x, y, c, p = 1) { const a = rand(0, TAU), v = rand(1, 7) * p; dust.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, c: c[Math.floor(Math.random() * c.length)], t: 0, l: rand(.4, 1.1), r: rand(.025, .075), a: 1, d: 3 }); }
function rotate(q, s = 1) {
  if (won) return; touched = true; if (!q || q.kind === 'target' || !(q.turn || q.mv)) { tell('볼트로 고정된 부품이라 움직일 수 없어요.'); return; }
  if (q.kind === 'laser') { q.ad ??= q.d; q.d = (q.d + s + 8) % 8; q.td = (q.td ?? q.ad) + s; } else { q.am ??= q.m; q.m = (q.m + s + 8) % 8; q.tm = Math.round(q.tm ?? q.am) + s; } sel = q; ratchet(q.x); swish(q.x); haptic(7); run();
}
function put(q, x, y) { const o = at(x, y); if (o && o !== q) return false; if (!items.includes(q)) items.push(q); q.x = x; q.y = y; q.age = 9; sel = q; touched = true; clunk(x); haptic(12); run(); return true; }
function stow(q) { items = items.filter((p) => p !== q); if (!free) tray.push(q); if (sel === q) sel = null; audio.noise({ dur: .08, gain: .1, freq: 900 }); run(); }
function hint() { audio.ensure(); if (won || free) return; touched = true; const same = (p, s) => p.kind === s.kind && p.c === s.c, bad = sol.find((s) => { const q = at(s.x, s.y); return !q || !same(q, s) || q.m !== s.m; }); if (!bad) return; helped = true; let q = at(bad.x, bad.y); if (!q || !same(q, bad)) { if (q) { items = items.filter((p) => p !== q); tray.push(q); } const okAt = (p) => sol.some((s) => s.x === p.x && s.y === p.y && same(p, s)); q = tray.find((p) => same(p, bad)) || items.find((p) => p.mv && same(p, bad) && !okAt(p)); tray = tray.filter((p) => p !== q); items = items.filter((p) => p !== q); items.push(q); q.x = bad.x; q.y = bad.y; q.age = -.02; } q.am = q.am ?? q.m; q.m = bad.m; q.tm = bad.m; sel = q; clunk(q.x); swish(q.x); tell('부품 하나를 제자리에 놓았어요.'); run(); }
const next = () => begin(id === LEVELS.length - 1 ? 'free' : id + 1);

/* ---------- 목록 ---------- */
function openSheet() {
  $('#s-title').textContent = '실험 고르기'; $('#s-body').textContent = '판마다 부품을 하나도 남기지 않고 써야 꽃이 다 피어요.'; const a = $('#s-acts'), l = $('#list'); a.replaceChildren(); l.replaceChildren(); const add = (t, f, g) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'k-btn' + (g ? ' k-btn--go' : ''); b.textContent = t; b.onclick = f; a.append(b); };
  add('자유 실험대', () => { sheet.close(); begin('free'); }, 1); if (won) add('공유하기', () => window.WonderLab?.share({ title: '광학 실험대', text: `광학 실험대에서 '${LEVELS[id].name}' 유리꽃을 모두 피웠어요.` })); add('닫기', () => sheet.close());
  LEVELS.forEach((q, i) => { const li = document.createElement('li'), b = document.createElement('button'); b.type = 'button'; if (i === id) b.className = 'now'; b.innerHTML = `<i>${i + 1}</i>${q.name}<span>${done[i] === 2 ? '혼자 끝냄' : done[i] ? '도움받아 끝냄' : ''}</span>`; b.onclick = () => { audio.ensure(); sheet.close(); begin(i); }; li.append(b); l.append(li); }); sheet.showModal();
}

/* ---------- 만지는 빛: 안개와 하프 ---------- */
const board = (p) => ({ x: (p.x - L.bx) / L.u - .5, y: (p.y - L.by) / L.u - .5 }), inBoard = (b) => b.x > -.6 && b.y > -.6 && b.x < N - .4 && b.y < N - .4;
function puff(x, y, n = 4, vx = 0, vy = 0, big = 1) { for (let i = 0; i < n && puffs.length < 46; i++) { const a = rand(0, TAU), v = rand(.2, 1.5) * big; puffs.push({ x: x + Math.cos(a) * .2, y: y + Math.sin(a) * .2, vx: vx * .12 + Math.cos(a) * v, vy: vy * .12 + Math.sin(a) * v, r: rand(.7, 1.2) * big, t: 0, l: rand(1.6, 3), a: rand(.7, 1), o: rand(0, TAU) }); } }
/** 손끝이 지나간 빛줄기를 튕긴다. 짧은 빛줄기일수록 높은 음 */
function pluck(p, q) {
  const seen = new Set(); let k = 0; for (const s of still) {
    if (s.s0 > front) continue; const dx = s.x1 - s.x0, dy = s.y1 - s.y0, l = Math.hypot(dx, dy); if (l < .3) continue; const side = (o) => ((o.x - s.x0) * dy - (o.y - s.y0) * dx) / l, a = side(p), b = side(q), along = ((q.x - s.x0) * dx + (q.y - s.y0) * dy) / l; if (along < .1 || along > l - .1 || !(a * b < 0 || (p === q && Math.abs(b) < .3))) continue;
    const key = `${s.x0},${s.y0},${s.d}`; if (!seen.has(key)) { seen.add(key); if (every('p' + key, 90)) { ting(Math.round(10 - l * 1.15) + (s.c === 'b' ? 1 : 0), q.x, { gain: .1 / (1 + k * .5), when: k * .02, dur: .9 }); k++; haptic(5); } } if (!reduced()) for (let i = 0; i < 5; i++) spark(s.x0 + dx / l * along, s.y0 + dy / l * along, s.c, .8);
  } return k;
}
function touchAir(b) { // 빈 곳을 눌렀을 때: 안개가 피고, 만질 수 있는 거울이 반짝인다
  puff(b.x, b.y, 7, 0, 0, 1.35); if (!pluck(b, b)) { audio.noise({ dur: .32, gain: .1, freq: rand(420, 560), slideTo: 1500, q: .7, send: .4, pan: panAt(b.x) }); ting(Math.round(9 - b.y) + (Math.random() < .5 ? 1 : 0), b.x, { gain: .06 }); }
  if (!won) for (const q of items) if (optic(q) && (q.turn || q.mv)) glints.push({ x: q.x, y: q.y, t: -.05 - Math.hypot(q.x - b.x, q.y - b.y) * .03, c: 'w' }); waves.push({ x: b.x, y: b.y, t: 0, c: 'w', soft: 1 });
}

/* ---------- 그리기 ---------- */
const blit = (g, s, x, y, r) => g.drawImage(s, x - r, y - r, r * 2, r * 2);
function strip(g, s, art, half, a, cap) { const { u, cx, cy } = L, k = clamp((front - s.s0) / Math.max(.01, s.s1 - s.s0)); if (k <= 0) return; const dx = s.x1 - s.x0, dy = s.y1 - s.y0, l = Math.hypot(dx, dy) * u * k; g.save(); g.globalAlpha = a; g.translate(cx(s.x0), cy(s.y0)); g.rotate(Math.atan2(dy, dx)); g.drawImage(art, 0, -half, l, half * 2); if (cap) { g.drawImage(cap, 0, 0, 32, 64, -half, -half, half, half * 2); if (s.end !== 'out') g.drawImage(cap, 32, 0, 32, 64, l, -half, half, half * 2); } g.restore(); }
const seed = (() => { const R = rng(31); return Array.from({ length: 72 }, () => ({ a: R() * TAU, r: 1.3 + R() ** .7 * 13, s: .3 + R() ** 2 * .7, b: .45 + R() * .55, w: .8 + R() * .4, k: Math.floor(R() * 6) })); })();
function spots(g, soft) { // 핀 꽃은 유리 구슬처럼 방 안 가득 제 빛깔을 흩뿌린다
  const { u, cx, cy } = L; for (const [q, f] of bloom) { if (f.on < .03) continue; const near = burst ? 1 : .4, cs = tones(q); if (!cs.length) continue; for (const s of seed) { if (s.r > 14.5 * near) continue; const a = s.a + rot * s.w + q.x, x = cx(q.x) + Math.cos(a) * s.r * u, y = cy(q.y) + Math.sin(a) * s.r * u; if (x < -u || y < -u || x > view.w + u || y > view.h + u) continue; g.save(); g.globalAlpha = f.on * s.b * soft * (burst ? 1 : .55); g.translate(x, y); g.rotate(a); g.scale(1.7, 1); blit(g, GLOW[cs[s.k % cs.length]], 0, 0, s.s * u); g.restore(); } }
}
const tones = (q) => { if (!q.any) return q.c; const g = vis.targets.find((t) => t.t === q)?.g; return g ? 'rgb'.split('').filter((c) => g[c] > .05).join('') || 'w' : 'w'; };
function lights(w, h, t) {
  const { u, cx, cy } = L; lg.setTransform(1, 0, 0, 1, 0, 0); lg.globalCompositeOperation = 'source-over'; lg.globalAlpha = 1; lg.drawImage(ambient, 0, 0); lg.setTransform(LS, 0, 0, LS, 0, 0); lg.globalCompositeOperation = 'lighter';
  if (mood > .01) { lg.globalAlpha = mood * .3; blit(lg, GLOW.w, cx(4), cy(4), Math.max(w, h) * 1.5); }
  const white = vis.segs.length && vis.segs.some((s) => s.c === 'r' && vis.segs.some((q) => q.c === 'b' && q.x0 === s.x0 && q.y0 === s.y0 && q.x1 === s.x1 && q.y1 === s.y1)) ? .62 : .95; for (const s of vis.segs) strip(lg, s, BAR[s.c], u * 2.1, white * Math.sqrt(s.p), CAP[s.c]); lg.globalAlpha = 1;
  for (const s of vis.segs) if (front >= s.s1 && s.end !== 'out') { lg.globalAlpha = (s.end === 'finger' ? .8 : .45) * Math.sqrt(s.p); blit(lg, GLOW[s.c], cx(s.x1), cy(s.y1), u * (s.end === 'finger' ? 3 : 2)); }
  for (const [q, f] of bloom) if (f.on > .02) for (const c of tones(q)) { lg.globalAlpha = f.on * (.78 + Math.sin(t * 2.1 + q.x) * .06) / Math.sqrt(q.c.length) / (burst ? bloom.size ** .8 : 1); blit(lg, GLOW[c], cx(q.x), cy(q.y), u * (burst ? 13.5 : 4.5)); }
  spots(lg, 1);
  for (const v of waves) { const k = v.t / (v.soft ? .5 : 1), R = v.t * u * (v.soft ? 9 : 15); for (const c of v.c) { const rgb = c === 'w' ? [220, 232, 255] : COL[c], bw = u * (v.soft ? .7 : 2.6), f = lg.createRadialGradient(cx(v.x), cy(v.y), Math.max(0, R - bw), cx(v.x), cy(v.y), R + bw * .4 + .1); f.addColorStop(0, css(rgb, 0)); f.addColorStop(.72, css(rgb, 1)); f.addColorStop(1, css(rgb, 0)); lg.globalAlpha = (1 - k) * (v.soft ? .34 : 1); lg.fillStyle = f; lg.beginPath(); lg.arc(cx(v.x), cy(v.y), R + bw * .4, 0, TAU); lg.fill(); if (!v.soft && k < .45) { lg.globalAlpha = 1 - k / .45; blit(lg, GLOW[c], cx(v.x), cy(v.y), u * 13); } } }
  lg.globalAlpha = 1;
  // 안개: 빛 지도를 안개 모양으로 오려 다시 더한다
  fg.setTransform(1, 0, 0, 1, 0, 0); fg.globalCompositeOperation = 'source-over'; fg.globalAlpha = 1; fg.clearRect(0, 0, fm.width, fm.height); const mv = reduced() ? 0 : t; for (const [z, vx, vy, a] of [[1, 5, 2.4, .42], [.62, -7, 3.4, .34]]) { const S = 256 * z, ox = -(((mv * vx) % S + S) % S), oy = -(((mv * vy) % S + S) % S); fg.globalAlpha = a; for (let x = ox; x < fm.width; x += S) for (let y = oy; y < fm.height; y += S) fg.drawImage(haze, x, y, S, S); }
  fg.setTransform(LS, 0, 0, LS, 0, 0); for (const p of puffs) { const k = p.t / p.l; fg.globalAlpha = p.a * Math.min(1, p.t * 9) * (1 - k) ** 1.4; fg.save(); fg.translate(cx(p.x), cy(p.y)); fg.rotate(p.o + p.t * .3); blit(fg, puffArt, 0, 0, p.r * u * (1 + 1.5 * (1 - (1 - k) ** 2))); fg.restore(); }
  fg.setTransform(1, 0, 0, 1, 0, 0); fg.globalAlpha = 1; fg.globalCompositeOperation = 'source-in'; fg.drawImage(lm, 0, 0);
}
function flower(g, q, x, y, u, t) {
  const f = bloom.get(q) || { b: 0, on: 0, jig: 0 }, r = vis.targets.find((z) => z.t === q), cs = q.any ? 'rgb' : q.c, k = u / L.u, j = f.jig ? Math.sin(f.jig * 40) * f.jig * .5 : 0; put1(g, 'shadow', x + u * .06, y + u * .1, { z: k }); put1(g, 'cup', x, y, { z: k });
  if (!q.any) { const n = cs.length, gap = n > 1 ? .24 : 0; [...cs].forEach((c, i) => { const a0 = -Math.PI / 2 + i * TAU / n + gap / 2, len = TAU / n - gap, v = clamp((r?.g[c] || 0) / q.need); g.lineWidth = u * .07; g.lineCap = 'butt'; g.strokeStyle = css(COL[c].map((z) => z * .5 + 20), .55); g.beginPath(); g.arc(x, y, u * .37, a0, a0 + len); g.stroke(); if (v > 0) { g.strokeStyle = css(COL[c].map((z) => z * .7 + 76)); g.beginPath(); g.arc(x, y, u * .37, a0, a0 + len * v); g.stroke(); } }); }
  const b = f.b, m = Math.max(6, cs.length * 2), sway = reduced() ? 0 : Math.sin(t * 1.3 + (q.x || 0) * 2) * .05 * b; for (const [lay, z0, z1, n] of [[0, .42, 1.12, m], [1, .34, .78, m]]) for (let i = 0; i < n; i++) put1(g, 'petal', x, y, { a: (i + lay * .5) * TAU / n + j + sway * (lay ? -1 : 1) + (1 - b) * .5, z: k * (z0 + (z1 - z0) * b) * (1 + (f.pop || 0) * .22), args: [cs[i % cs.length]] });
  if (f.on > .02) { g.save(); g.globalCompositeOperation = 'lighter'; for (const c of tones(q)) { g.globalAlpha = f.on * .8 / Math.sqrt(cs.length); blit(g, GLOW[c], x, y, u * 1.6); } g.globalAlpha = f.on; blit(g, GLOW.w, x, y, u * (.62 + .05 * Math.sin(t * 3))); g.restore(); }
  g.fillStyle = f.on > .3 ? '#fffdf2' : '#e9d9a8'; g.beginPath(); g.arc(x, y, u * (.07 + b * .05), 0, TAU); g.fill();
  if (r?.extra.length) { g.strokeStyle = '#ffb35a'; g.lineWidth = u * .06; g.lineCap = 'round'; g.beginPath(); g.moveTo(x - u * .13, y - u * .13); g.lineTo(x + u * .13, y + u * .13); g.moveTo(x + u * .13, y - u * .13); g.lineTo(x - u * .13, y + u * .13); g.stroke(); }
  else if (r && !r.ok && r.level > .01 && !q.any) { g.font = `700 ${Math.max(13, u * .3)}px "Noto Sans KR", sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 4; g.lineJoin = 'round'; g.strokeStyle = 'rgba(10,8,20,.85)'; const y1 = y + (q.y > 7 ? -u * .72 : u * .72), tx = Math.round(r.level * 100) + '%'; g.strokeText(tx, x, y1); g.fillStyle = '#fff'; g.fillText(tx, x, y1); }
}
function part(g, q, x, y, u, t, lift = 0) {
  const pop = q.age === undefined || q.age > .35 ? 1 : q.age < 0 ? 0 : 1 + 1.7 * (q.age / .35 - 1) ** 3 + .7 * (q.age / .35 - 1) ** 2; if (pop <= 0) return; if (q.kind === 'target') { g.save(); g.translate(x, y); g.scale(pop, pop); g.translate(-x, -y); flower(g, q, x, y, u, t); g.restore(); return; } const z = u / L.u * pop * (1 + lift * .1);
  put1(g, 'shadow', x + u * (.06 + lift * .1), y + u * (.1 + lift * .3), { z: z * (1 + lift * .1) }); if (q.kind === 'laser') put1(g, 'laser', x, y, { a: (q.ad ?? q.d) * Math.PI / 4, z, args: [q.c] }); else if (q.kind === 'wall') put1(g, 'wall', x, y, { z }); else { put1(g, 'mount', x, y, { z, args: [q.mv ? 0 : 1] }); put1(g, 'blade', x, y, { a: (q.am ?? q.m) * Math.PI / 8, z, args: [q.kind, q.c || ''] }); }
}
function step(dt, t) { // 움직임
  front += dt * 24; mood = damp(mood, burst ? 1 : 0, 3, dt); spin = damp(spin, burst ? .12 : .05, 1.4, dt); if (!reduced()) rot += spin * dt; for (const q of items) if (q.age < 9) q.age += dt;
  let mv = false; const calm = reduced(); for (const q of items) { if (q.tm !== undefined) { q.am = calm ? q.tm : damp(q.am, q.tm, 13, dt); if (Math.abs(q.am - q.tm) < .015) q.am = q.tm = undefined; else mv = true; } if (q.td !== undefined) { q.ad = calm ? q.td : damp(q.ad, q.td, 13, dt); if (Math.abs(q.ad - q.td) < .015) q.ad = q.td = undefined; else mv = true; } }
  if (id === 0 && !touched && !calm && front > 14) { const q = items.find((i) => i.turn); if (q && q.tm === undefined) { q.am = q.m + Math.sin((t - born) * 1.7) * .42; mv = true; } } // 처음 온 사람에게는 거울이 먼저 까딱인다
  if (landing && !mv) land();
  const hold = drag?.moved || drag?.aim; if (mv || hold || finger) { const all = items.slice(); if (drag?.moved) { const p = board({ x: drag.x, y: drag.y - (drag.touch ? L.u * .8 : 0) }); if (inBoard(p)) all.push(Object.assign(drag.ghost ??= { ...drag.q }, p)); } vis = sweep(all, finger); if (hold) { const n = vis.segs.length + vis.targets.filter((z) => z.ok).length * 9; if (n !== last.n && every('h', 110)) { const s = vis.segs.find((s) => s.hit && s.hit === (drag.ghost || drag.q)); if (s) { ting(4 + Math.floor(rand(0, 5)), s.x1, { gain: .035, dur: .4 }); glints.push({ x: s.x1, y: s.y1, t: 0, c: s.c }); } } last.n = n; } } else { vis.segs = still; vis.targets = res.targets; }
  for (const r of vis.targets) { let f = bloom.get(r.t); if (!f) bloom.set(r.t, f = { b: 0, on: 0, pop: 0, jig: 0, lit: false }); const arr = vis.segs.filter((s) => s.hit === r.t), ok = r.ok && arr.length > 0 && arr.every((s) => front > s.s1); if (ok && !f.lit) { f.pop = 1; if (every('b' + r.t.x + r.t.y, 160)) bell(r.t); haptic(12); for (let i = 0; i < 9 && !calm; i++) spark(r.t.x, r.t.y, r.t.c); } f.lit = ok; const part = r.level > 0 && !r.extra.length ? .3 * clamp(r.level / r.t.need) : 0; f.b = calm ? +ok : damp(f.b, ok ? 1 : part, ok ? 9 : 6, dt); f.on = damp(f.on, ok ? 1 : 0, ok ? 10 : 8, dt); f.pop = damp(f.pop, 0, 6, dt); f.jig = Math.max(0, f.jig - dt); sing(r.t, f.on * (burst && t - burst0 > 7 ? .35 : 1)); }
  if (burst && !burst0) burst0 = t; if (!burst) burst0 = 0;
  if (!calm && vis.segs.length) for (let k = 0; k < 2 && dust.length < 90; k++) { const s = vis.segs[Math.floor(Math.random() * vis.segs.length)], f = Math.random(); if (s.s0 + f * (s.s1 - s.s0) > front) continue; dust.push({ x: s.x0 + (s.x1 - s.x0) * f + rand(-.05, .05), y: s.y0 + (s.y1 - s.y0) * f + rand(-.05, .05), vx: rand(-.2, .2), vy: rand(-.2, .2), c: s.c, t: 0, l: rand(.5, 1.5), r: rand(.015, .045), a: Math.sqrt(s.p), d: 0 }); }
  if (finger && !calm) for (const s of vis.segs) if (s.end === 'finger' && Math.random() < dt * 40) spark(s.x1, s.y1, s.c, .7);
  for (const p of dust) { p.t += dt; const f = Math.exp(-p.d * dt); p.vx *= f; p.vy *= f; p.x += p.vx * dt; p.y += p.vy * dt; } dust = dust.filter((p) => p.t < p.l); for (const p of puffs) { p.t += dt; const f = Math.exp(-1.8 * dt); p.vx *= f; p.vy *= f; p.x += p.vx * dt; p.y += p.vy * dt; } puffs = puffs.filter((p) => p.t < p.l); for (const p of glints) p.t += dt; glints = glints.filter((p) => p.t < .5); for (const p of waves) p.t += dt; waves = waves.filter((p) => p.t < (p.soft ? .5 : 1));
}
let burst0 = 0;
function frame(dt, t) {
  if (!L) return; if (!scene) paintScene(); clock = t; step(dt, t); const { u, cx, cy, T, bx, by } = L, w = view.w, h = view.h, W = u * N, g = ctx; lights(w, h, t);
  g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.drawImage(scene, 0, 0, w, h); g.globalCompositeOperation = 'multiply'; g.drawImage(lm, 0, 0, w, h); g.globalCompositeOperation = 'lighter'; g.globalAlpha = .62; g.drawImage(fm, 0, 0, w, h); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
  // 판 위쪽 테에 걸린 유리알: 끝낸 실험마다 하나씩 켜진다
  { const n = LEVELS.length, y = by - 19, gap = Math.min(W / n, 26), x0 = bx + W / 2 - gap * (n - 1) / 2; for (let i = 0; i < n; i++) { const c = LEVELS[i].lasers[0].at(-1), on = done[i], x = x0 + i * gap, r = Math.min(4.6, gap * .28); g.fillStyle = on ? css(COL[c].map((v) => v * .55 + 110)) : 'rgba(190,196,220,.24)'; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); if (on) { g.globalCompositeOperation = 'lighter'; blit(g, GLOW[c], x, y, r * 3.4); g.globalCompositeOperation = 'source-over'; } if (i === id) { g.strokeStyle = '#f0cf8a'; g.lineWidth = 1.6; g.beginPath(); g.arc(x, y, r + 3, 0, TAU); g.stroke(); } } }
  const dq = drag?.moved ? drag.q : null; for (const q of items) if (q !== dq && q.kind !== 'target') part(g, q, cx(q.x), cy(q.y), u, t);
  if (dq || (kb && !won)) { const x = dq ? drag.gx : cur.x, y = dq ? drag.gy : cur.y; if (x >= 0) { const ok = !dq || !at(x, y) || at(x, y) === dq; g.strokeStyle = ok ? 'rgba(255,244,214,.95)' : 'rgba(255,120,80,.95)'; g.lineWidth = 2.5; g.setLineDash([6, 5]); g.beginPath(); g.arc(cx(x), cy(y), u * .46, 0, TAU); g.stroke(); g.setLineDash([]); } }
  g.save(); g.beginPath(); g.rect(bx - 9, by - 9, W + 18, W + 18); g.clip(); g.globalCompositeOperation = 'lighter'; const fl = 1 + (reduced() ? 0 : Math.sin(t * 47) * .03);
  for (const s of vis.segs) strip(g, s, BAR[s.c], u * .5, .8 * Math.sqrt(s.p) * fl, CAP[s.c]); for (const s of vis.segs) { const a = Math.sqrt(s.p); strip(g, s, LINE[s.c], u * (.055 + .06 * a), a); strip(g, s, LINE.w, u * (.02 + .032 * a), .85 * a * fl); }
  for (const s of vis.segs) if (front >= s.s1 && s.end !== 'out') { g.globalAlpha = Math.sqrt(s.p); blit(g, GLOW[s.c], cx(s.x1), cy(s.y1), u * (s.end === 'finger' ? 1.5 : .62)); if (s.end === 'finger') blit(g, GLOW.w, cx(s.x1), cy(s.y1), u * .5); }
  g.restore(); for (const q of items) if (q.kind === 'target' && q !== dq) part(g, q, cx(q.x), cy(q.y), u, t);
  g.save(); g.globalCompositeOperation = 'lighter'; spots(g, .55); for (const p of dust) { const k = Math.sin(p.t / p.l * Math.PI); g.globalAlpha = k * p.a; g.fillStyle = css(COL[p.c]?.map((v) => (v + 255) / 2) || [255, 255, 255]); g.beginPath(); g.arc(cx(p.x), cy(p.y), p.r * u, 0, TAU); g.fill(); }
  for (const p of glints) { if (p.t < 0) continue; const k = 1 - p.t / .5, r = u * (.5 + .9 * (1 - k)); g.save(); g.translate(cx(p.x), cy(p.y)); g.rotate(p.t * 1.6 + .4); g.globalAlpha = k; blit(g, GLOW[p.c], 0, 0, u * .9); for (let i = 0; i < 2; i++) { g.rotate(Math.PI / 2); g.drawImage(LINE.w, -r, -u * .05 * k, r * 2, u * .1 * k); } g.restore(); } g.restore();
  if (id === 0 && !touched && !won) { const q = items.find((i) => i.turn); if (q) { const k = (t * .75) % 1; g.strokeStyle = `rgba(255,232,176,${(1 - k) * .95})`; g.lineWidth = 3 * (1 - k) + 1; g.beginPath(); g.arc(cx(q.x), cy(q.y), u * (.5 + k * .75), 0, TAU); g.stroke(); } }
  if (sel && items.includes(sel) && !won && sel.kind !== 'target') { g.strokeStyle = '#f0c878'; g.lineWidth = 2.5; g.lineCap = 'round'; for (const a of [-.5, 2.64]) { g.beginPath(); g.arc(cx(sel.x), cy(sel.y), u * .52, a, a + 1.6); g.stroke(); } }
  const list = free ? FREE : tray, us = Math.min(T.s * .94, u); list.forEach((q, i) => { if (q === dq) return; const [x, y] = slotAt(i); part(g, q, x, y, us, t); if (kb && pickT === i) { g.strokeStyle = '#f0c878'; g.lineWidth = 2.5; g.strokeRect(x - T.s * .47, y - T.s * .47, T.s * .94, T.s * .94); } });
  if (dq) { dq.age = 9; part(g, dq, drag.x, drag.y - (drag.touch ? u * .8 : 0), u * 1.08, t, .8); }
}
const slotAt = (i) => { const { T } = L; return T.v ? [T.x + T.s / 2, T.y + T.s * (i + .5)] : [T.x + T.s * (i + .5), T.y + T.s / 2]; };
loop({ render: (_, dt, t) => frame(dt, t) });

/* ---------- 입력 ---------- */
const cellOf = (x, y) => { const c = Math.floor((x - L.bx) / L.u), r = Math.floor((y - L.by) / L.u); return c >= 0 && r >= 0 && c < N && r < N ? [c, r] : [-1, -1]; };
const nearby = (b) => { let best = null, d = .85; for (const q of items) if (optic(q) && (q.turn || q.mv)) { const e = Math.hypot(q.x - b.x, q.y - b.y); if (e < d) { d = e; best = q; } } return best; };
cv.addEventListener('pointerdown', (e) => {
  audio.ensure(); kb = false; if (e.button > 0 && e.button !== 2) return; const p = pointIn(cv, e), b = board(p), [c, r] = cellOf(p.x, p.y); let q = c >= 0 ? at(c, r) || nearby(b) : null, from = 'board';
  if (!q && c < 0 && !won) { const list = free ? FREE : tray, i = list.findIndex((_, i) => { const [x, y] = slotAt(i); return Math.abs(x - p.x) < L.T.s / 2 && Math.abs(y - p.y) < L.T.s / 2; }); if (i >= 0) { q = free ? { ...FREE[i], mv: 1 } : tray[i]; from = 'tray'; } }
  if (e.button === 2) { if (q && from === 'board') rotate(q, -1); return; }
  if (!q || won) { if (q && won) { q.age = q.age > 1 ? .12 : q.age; glints.push({ x: q.x, y: q.y, t: 0, c: 'w' }); if (q.kind === 'target') { bell(q); const f = bloom.get(q); if (f) f.pop = 1.2; } else ting(3 + Math.round(8 - q.y), q.x); return; } sel = null; hud(); finger = b; touchAir(b); try { cv.setPointerCapture(e.pointerId); } catch { /* 이미 뗀 손가락 */ } return; }
  if (q.kind === 'wall' || (q.kind === 'target' && !q.mv)) { if (q.kind === 'wall') { clunk(q.x); puff(q.x, q.y, 2); } else { bell(q); const f = bloom.get(q); if (f) f.jig = .5; } q.age = .16; tell(q.kind === 'wall' ? '빛을 막는 차단판이에요.' : `${[...q.c].map((k) => CNAME[k]).join(', ')}빛이 ${Math.round(q.need * 100)}% 넘게 닿으면 피는 유리꽃이에요.`); return; }
  if (from === 'tray') { ratchet(p.x / L.u); if (!free) sel = null; }
  drag = { q, from, x: p.x, y: p.y, sx: p.x, sy: p.y, moved: false, touch: e.pointerType !== 'mouse', gx: c, gy: r }; try { cv.setPointerCapture(e.pointerId); } catch { /* 이미 뗀 손가락 */ }
});
/** 자리가 고정된 거울을 끌면 꺾인 빛이 손가락을 따라온다 */
function aim(q, b) {
  const s = vis.segs.find((s) => s.hit === q), out = Math.atan2(b.y - q.y, b.x - q.x), inn = s ? Math.atan2(s.y1 - s.y0, s.x1 - s.x0) : null, f = (inn === null ? out : (inn + out) / 2) / (Math.PI / 8); const now = q.am ?? q.m; let d = ((f - now) % 8 + 8) % 8; if (d > 4) d -= 8; if (Math.round(now) !== Math.round(now + d)) { ratchet(q.x); haptic(4); } q.am = now + d; q.tm = undefined;
}
cv.addEventListener('pointermove', (e) => {
  const p = pointIn(cv, e), b = board(p); if (finger) { const vx = (b.x - finger.x) * 14, vy = (b.y - finger.y) * 14; pluck(finger, b); if (Math.hypot(b.x - (finger.lx ?? 99), b.y - (finger.ly ?? 99)) > .55) { puff(b.x, b.y, 2, vx, vy); if (every('w', 120)) audio.noise({ dur: .2, gain: .035, freq: rand(500, 1100), q: .8, send: .3, pan: panAt(b.x) }); finger = { ...b, lx: b.x, ly: b.y }; } else finger = { ...finger, ...b }; return; }
  if (!drag) { if (e.pointerType === 'mouse') { const [c, r] = cellOf(p.x, p.y), q = c >= 0 && at(c, r); cv.style.cursor = q && (q.mv || q.turn) || (c < 0 && p.x > L.T.x && p.x < L.T.x + L.T.w && p.y > L.T.y && p.y < L.T.y + L.T.h) ? 'grab' : 'default'; } return; }
  drag.x = p.x; drag.y = p.y; if (!drag.moved && !drag.aim && Math.hypot(p.x - drag.sx, p.y - drag.sy) > 9) { touched = true; if (!drag.q.mv) { if (!drag.q.turn) { tell('볼트로 고정된 부품이에요.'); drag = null; return; } drag.aim = true; sel = drag.q; hud(); } else { drag.moved = true; if (drag.from === 'board') { items = items.filter((q) => q !== drag.q); run(true); front = 999; } } }
  if (drag.aim) return aim(drag.q, b); [drag.gx, drag.gy] = cellOf(p.x, p.y - (drag.touch ? L.u * .8 : 0));
});
const up = (cancel) => { finger = null; if (!drag) return; const g = drag; drag = null; if (g.aim) { const q = g.q, to = Math.round(q.am ?? q.m); q.m = ((to % 8) + 8) % 8; q.am ??= q.m; q.tm = to; ratchet(q.x); run(); return; } if (!g.moved) { if (cancel) return; if (g.from === 'tray') { if (free) { const e = freeHole(); if (e) put(g.q, ...e); } else tell('끌어서 판의 구멍에 끼워 주세요.'); return; } if (g.q.kind === 'target') { bell(g.q); return; } rotate(g.q); return; } if (!cancel && g.gx >= 0 && !at(g.gx, g.gy)) { tray = tray.filter((q) => q !== g.q); put(g.q, g.gx, g.gy); } else if (g.from === 'board') { if (g.gx < 0 && !cancel) { items = items.filter((q) => q !== g.q); stow(g.q); } else { if (g.gx >= 0) tell('그 구멍에는 다른 부품이 있어요.'); items.push(g.q); run(); } } };
const freeHole = () => { for (let r = 0; r < N; r++) for (let y = Math.max(0, 4 - r); y <= Math.min(8, 4 + r); y++) for (let x = Math.max(0, 4 - r); x <= Math.min(8, 4 + r); x++) if (!at(x, y)) return [x, y]; return null; };
cv.addEventListener('pointerup', () => up(false)); cv.addEventListener('pointercancel', () => up(true)); cv.addEventListener('contextmenu', (e) => e.preventDefault()); cv.addEventListener('wheel', (e) => { const p = pointIn(cv, e), [c, r] = cellOf(p.x, p.y), q = c >= 0 && at(c, r); if (q && optic(q) && (q.mv || q.turn)) { e.preventDefault(); if (performance.now() - (cv.wt || 0) > 90) { cv.wt = performance.now(); rotate(q, e.deltaY > 0 ? 1 : -1); } } }, { passive: false });
addEventListener('keydown', (e) => { if (sheet.open || e.ctrlKey || e.metaKey) return; const m = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key], q = at(cur.x, cur.y); if (m) { e.preventDefault(); audio.ensure(); kb = true; cur.x = clamp(cur.x + m[0], 0, N - 1); cur.y = clamp(cur.y + m[1], 0, N - 1); const o = at(cur.x, cur.y); sel = o && o.kind !== 'target' && (o.mv || o.turn) ? o : null; hud(); ratchet(cur.x); tell(`${cur.y + 1}행 ${cur.x + 1}열, ${o ? { mirror: '거울', split: '반투명거울', dich: `${CNAME[o.c]}색 거울`, laser: '레이저', wall: '차단판', target: '유리꽃' }[o.kind] : '빈 구멍'}`); } else if (e.key === 'q' || e.key === 'e') { audio.ensure(); if (sel) rotate(sel, e.key === 'q' ? -1 : 1); } else if (e.key === 't' && tray.length) { kb = true; pickT = (pickT + 1) % tray.length; } else if (e.key === 'Enter' && e.target === cv) { e.preventDefault(); audio.ensure(); if (won) return next(); kb = true; if (q?.mv) stow(q); else if (!q && tray.length) { const p = tray[Math.max(0, pickT) % tray.length]; tray = tray.filter((z) => z !== p); pickT = -1; put(p, cur.x, cur.y); } } });
$('#b-ccw').onclick = () => { audio.ensure(); if (sel) rotate(sel, -1); }; $('#b-hint').onclick = hint; $('#b-next').onclick = () => { audio.ensure(); next(); }; $('#b-re').onclick = () => { audio.ensure(); begin(id); }; $('#b-list').onclick = () => { audio.ensure(); openSheet(); }; $('#b-png').onclick = () => { audio.ensure(); savePNG(cv, 'optics'); }; audio.bindMute($('#mute'));

const was = read('wl_optics_last', 0); begin(Number.isInteger(was) && LEVELS[was] ? was : 0, true); document.fonts.ready.then(() => layout());
window.__lab = { get items() { return items; }, get tray() { return tray; }, get sol() { return sol; }, get res() { return res; }, get vis() { return vis; }, get L() { return L; }, get won() { return won; }, get burst() { return burst; }, slotAt, begin, level, LEVELS, trace, sweep, rotate, put, done: () => done };
