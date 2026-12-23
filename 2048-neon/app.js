import { loop, audio, reduced, haptic, $, clamp, rng } from '../lib/kit.js';
import { fx as FX } from '../lib/fx.js';
import { tile, wood, GLAZES, glazeOf } from './glaze.js';
import { drawPot, warm } from './pot.js';
const ye = (w) => { const s = String(w), c = s.charCodeAt(s.length - 1), k = c - 44032; return s + ((k >= 0 && k < 11172 ? k % 28 : '013678lmnr'.includes(s.at(-1).toLowerCase())) ? '이에요' : '예요'); }; // 받침에 맞춰 이에요/예요
const board = $('#board'), tray = $('#tray'), fx = $('#fx'), fc = fx.getContext('2d'), DIRS = { L: [-1, 0], R: [1, 0], U: [0, -1], D: [0, 1] }, STEP = 113.46; // 칸 간격(자기 너비 %)
const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } }, write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* 저장 불가 */ } };
const today = () => { const d = new Date(); return d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate(); };
let best = Math.max(Number(localStorage.getItem('wl_2048_best') || 0), window.WonderLab?.load()?.['2048-neon']?.best?.score || 0), seen = new Set(read('wl_2048_seen', [2, 4]));
let G = null, els = new Map(), id = 0, bits = [], say = $('#say'), busy = 0;
let heat = .34, chain = 0, show = null, pot = { v: 2, turn: 0, sp: 0, y: 0, vy: 0 }, line = null, now = 0; // 가마 불기, 이어 합친 수, 새로 나온 그릇, 판 위에 앉은 그릇, 끝에 늘어선 그릇

/* ---------- 규칙 (기존 계산과 같음: 한 번에 한 번만 합쳐진다) ---------- */
export function slide(cells, dir) {
  const [dx, dy] = DIRS[dir], out = Array(16).fill(null), moves = []; let gain = 0, top = 0;
  for (let line = 0; line < 4; line++) { let put = 0, last = null; for (let k = 0; k < 4; k++) { const p = dx + dy > 0 ? 3 - k : k, i = dx ? line * 4 + p : p * 4 + line, t = cells[i]; if (!t) continue;
    if (last && last.v === t.v && !last.merged) { last.merged = true; last.v = t.v * 2; gain += last.v; top = Math.max(top, last.v); moves.push({ t, to: last.at, into: last }); }
    else { const q = dx + dy > 0 ? 3 - put : put, at = dx ? line * 4 + q : q * 4 + line; last = { id: t.id, v: t.v, at }; out[at] = last; put++; moves.push({ t, to: at }); } } }
  return { out, gain, top, moves, changed: moves.some((m) => m.into || cells[m.to] !== m.t) };
}
const canMove = (c) => Object.keys(DIRS).some((d) => slide(c, d).changed);
const vals = (c) => c.map((t) => (t ? t.v : 0));
function rand() { const R = rng((G.seed + Math.imul(G.n++, 2654435761)) >>> 0); R(); return R(); } // n만 되돌리면 같은 수가 다시 나온다
function spawn() { const free = G.cells.map((t, i) => (t ? -1 : i)).filter((i) => i >= 0); if (!free.length) return null; const at = free[Math.floor(rand() * free.length)], t = { id: ++id, v: rand() < .9 ? 2 : 4, at }; G.cells[at] = t; return t; }

function start(mode, fresh) {
  const saved = read('wl_2048_save', {})[mode], day = today(); $('#card').hidden = true; bits = []; show = line = null; chain = 0; heat = .6; tray.classList.remove('is-cold');
  G = { mode, score: 0, n: 0, undo: 3, hist: [], cells: Array(16).fill(null), won: false, over: false, seed: mode === 'day' ? day : (Math.random() * 2 ** 32) >>> 0, day };
  if (!fresh && saved && (mode !== 'day' || saved.day === day)) { Object.assign(G, saved, { hist: [] }); G.cells = saved.cells.map((v, i) => (v ? { id: ++id, v, at: i } : null)); }
  else { spawn(); spawn(); }
  board.querySelectorAll('.tile').forEach((e) => e.remove()); els.clear(); G.cells.forEach((t) => t && mount(t, true)); G.peak = Math.max(...vals(G.cells)); seat(G.peak); if (audio.ctx) clack(3);
  $('#m-free').classList.toggle('is-on', mode === 'free'); $('#m-day').classList.toggle('is-on', mode === 'day'); $('#m-free').setAttribute('aria-pressed', mode === 'free'); $('#m-day').setAttribute('aria-pressed', mode === 'day');
  const db = read('wl_2048_daily', {}); tell(mode === 'day' ? `오늘은 누구에게나 같은 타일이 같은 차례로 나와요.${db.day === day ? ` 오늘 최고 ${db.score.toLocaleString('ko-KR')}점.` : ''}` : G.score ? '하던 판을 이어서 해요.' : (matchMedia('(pointer: coarse)').matches ? '판을 밀어 보세요. 같은 그릇끼리 합쳐져요.' : '판을 밀거나 방향키를 누르세요.')); hud(); persist(); if (G.over) endCard();
}
const tell = (s) => { say.textContent = s; };
function persist() { const s = read('wl_2048_save', {}); s[G.mode] = { score: G.score, n: G.n, undo: G.undo, won: G.won, over: G.over, seed: G.seed, day: G.day, cells: vals(G.cells) }; write('wl_2048_save', s); }

/* ---------- 움직임 ---------- */
const pos = (at) => `translate(${(at % 4) * STEP}%, ${(at >> 2) * STEP}%)`;
function mount(t, pop) { const e = document.createElement('div'); e.className = 'tile'; e.style.setProperty('--d', `${(t.at % 4) * .13 + (t.at >> 2) * .09}s`); const i = document.createElement('i'); i.style.backgroundImage = `url(${tile(t.v).url})`; e.append(i); e.style.transform = pos(t.at); board.append(e); els.set(t.id, e); if (pop) i.animate([{ transform: 'scale(.3)', opacity: 0 }, { transform: 'scale(1.06)', opacity: 1, offset: .7 }, { transform: 'scale(1)' }], { duration: 190, easing: 'ease-out' }); return e; }
function chime(v, n, x) { // 숫자가 클수록 낮고 오래 울린다
  const k = Math.log2(v) - 1, p = [0, 3, 5, 7, 10], f = 1760 * 2 ** (-(p[k % 5] + 12 * Math.floor(k / 5)) / 12), t = audio.now + n * .035, pan = (x - 1.5) * .3;
  for (const [r, g, d] of [[1, .15, .55 + k * .1], [2.76, .055, .28], [5.4, .03, .1]]) audio.tone({ freq: f * r, at: t, dur: d, gain: g, send: .28, pan }); audio.noise({ at: t, dur: .018, gain: .1, freq: 5200, pan });
}
const clack = (n = 1, g = 1) => { for (let q = 0; q < n; q++) { const at = audio.now + q * .045 + Math.random() * .02; audio.tone({ freq: 1150 + Math.random() * 500, slideTo: 820, at, dur: .05, gain: .05 * g }); audio.noise({ at, dur: .025, gain: .05 * g, freq: 3400, q: 1.5 }); } }; // 그릇끼리 닿는 소리
const crackle = (g = 1) => audio.noise({ dur: .012 + Math.random() * .02, gain: (.03 + Math.random() * .06) * g, freq: 1500 + Math.random() * 3000, q: 1.2, pan: Math.random() * 1.2 - .6 }); // 장작 튀는 소리
/* 합쳐진 그릇: 부딪힌 쪽에서 새 유약이 번지고, 달아올랐다가 식는다 */
function fire(t, i, dir) {
  const url = `url(${tile(t.v).url})`, big = t.v >= 128; if (reduced()) { i.style.backgroundImage = url; return; }
  const [dx, dy] = DIRS[dir], n = 20, jit = Array.from({ length: n }, () => .7 + Math.random() * .6), cx = 50 - dx * 46, cy = 50 - dy * 46, P = (R) => `polygon(${jit.map((j, q) => { const a = q / n * 6.283; return `${(cx + Math.cos(a) * R * j).toFixed(1)}% ${(cy + Math.sin(a) * R * j).toFixed(1)}%`; }).join()})`;
  const g = document.createElement('u'), hot = document.createElement('s'); g.style.backgroundImage = url; i.append(g, hot);
  g.animate([{ clipPath: P(8) }, { clipPath: P(74), offset: .5 }, { clipPath: P(230) }], { duration: big ? 380 : 270, easing: 'cubic-bezier(.3,.6,.5,1)' }).onfinish = () => { i.style.backgroundImage = url; g.remove(); };
  hot.animate([{ opacity: .1 }, { opacity: big ? .95 : .7, offset: .22 }, { opacity: 0 }], { duration: big ? 720 : 440, easing: 'ease-out' }).onfinish = () => hot.remove();
  const z = 1.1 + Math.min(.16, Math.log2(t.v) * .015); i.animate([{ transform: 'scale(1)' }, { transform: `scale(${dx ? .86 : z}, ${dx ? z : .86})`, offset: .16 }, { transform: `scale(${z})`, offset: .42 }, { transform: 'scale(.965)', offset: .72 }, { transform: 'scale(1)' }], { duration: big ? 460 : 330, easing: 'ease-out' });
  if (t.v < 16) return; const x = t.at % 4, y = t.at >> 2, k = 2 + Math.log2(t.v) * 1.1; // 큰 그릇이 앉으면 둘레가 밀린다
  for (const o of G.cells) { if (!o || o === t) continue; const ex = o.at % 4 - x, ey = (o.at >> 2) - y, l = Math.hypot(ex, ey); els.get(o.id)?.firstChild.animate([{ translate: '0 0' }, { translate: `${ex / l * k / l}px ${ey / l * k / l}px`, offset: .3 }, { translate: '0 0' }], { duration: 300, delay: l * 34, easing: 'ease-out' }); }
}
/* 판 위에 앉은 그릇: 지금 가장 큰 그릇. 톡 치면 울리고 돈다 */
function seat(v, hop) { pot.v = v; if (hop) { pot.vy = -hop; pot.sp += 2.6; } setTimeout(() => warm(v * 2), 700); }
$('#pot').addEventListener('pointerdown', () => { audio.ensure(); pot.vy = -170; pot.sp += 5; chime(pot.v, 0, 1.5); haptic(8); });
/* 새로 나온 그릇: 불 속에서 떠올라 한 바퀴 돌고 판 위로 옮겨 앉는다 */
function reveal(t) {
  const v = t.v, big = v >= 64; show = { v, t: 0, big, x: .1358 + (t.at % 4) * .2428, y: .1358 + (t.at >> 2) * .2428, end: v >= 2048 ? 2.3 : big ? 1.75 : 1.15 }; heat = 1; haptic(big ? 40 : 18);
  const root = 261.6, S_ = big ? [0, 4, 7, 12, 16, 19] : [0, 7, 12]; S_.forEach((n, i) => { audio.tone({ freq: root * 2 ** (n / 12), at: audio.now + .1 + i * .075, dur: big ? 1.2 : .6, gain: .075, send: .5, type: 'triangle' }); audio.tone({ freq: root * 2 ** (n / 12) * 2.76, at: audio.now + .1 + i * .075, dur: .25, gain: .02, send: .4 }); });
  audio.noise({ dur: big ? .9 : .5, gain: .11, band: 'lowpass', freq: 300, slideTo: 1500, send: .2 }); if (v >= 2048) audio.tone({ freq: 65.4, dur: 1.8, gain: .25, attack: .02 });
}
function hushShow() { if (show && show.t < show.end - .24) show.t = show.end - .24; } // 다음 수를 두면 얼른 비켜 준다
function move(dir) {
  if (G.over || !$('#card').hidden) return; const r = slide(G.cells, dir), [dx, dy] = DIRS[dir];
  if (!r.changed) { if (performance.now() > busy) { board.animate([{ transform: 'none' }, { transform: `translate(${dx * 5}px,${dy * 5}px)` }, { transform: 'none' }], { duration: 130 }); audio.tone({ freq: 150, dur: .06, gain: .1 }); clack(3, .7); if (!reduced()) for (const e of els.values()) e.firstChild.animate([{ translate: '0 0' }, { translate: `${dx * 4}px ${dy * 4}px`, rotate: `${(Math.random() - .5) * 5}deg` }, { translate: '0 0' }], { duration: 170, delay: Math.random() * 40 }); } return; }
  hushShow();
  board.querySelector('.arrow')?.remove(); G.hist.push({ v: G.cells.map((t) => t && { v: t.v }), score: G.score, n: G.n, won: G.won }); if (G.hist.length > 12) G.hist.shift();
  const T = reduced() ? 1 : 125; busy = performance.now() + T; let merges = 0;
  for (const m of r.moves) { const e = els.get(m.t.id); if (!e) continue; const from = getComputedStyle(e).transform; e.getAnimations().forEach((a) => a.cancel()); e.style.transform = pos(m.to); e.animate([{ transform: from === 'none' ? pos(m.t.at) : from }, { transform: pos(m.to) }], { duration: T, easing: 'cubic-bezier(.2,.75,.25,1)' }); if (m.into) { e.style.zIndex = 0; els.delete(m.t.id); setTimeout(() => e.remove(), T); } else e.style.zIndex = 1; }
  G.cells = r.out; G.score += r.gain;
  audio.noise({ dur: .1, gain: .07, freq: 900, slideTo: 1700, q: .6 });
  for (const t of r.out) if (t?.merged) { delete t.merged; const e = els.get(t.id), i = e.firstChild, k = merges++; e.style.zIndex = 3; setTimeout(() => { if (!els.has(t.id)) return; fire(t, i, dir); chime(t.v, k, t.at % 4); splash(t); }, T * .8); }
  if (r.top) { haptic(r.top >= 128 ? 22 : 9); chain++; heat = Math.min(1, heat + .1 + Math.log2(r.top) * .014); pot.vy = -60 - Math.log2(r.top) * 9; pot.sp += .5; const step = chain; if (step > 1) setTimeout(() => FX.nice(step, .05), T + 40); // 이어 합치면 불이 오르고 소리도 오른다
    if ([3, 5, 8, 12, 16, 20, 30, 40, 50].includes(step)) { const m = r.out.find((q) => q?.v === r.top), b = tray.getBoundingClientRect(); FX.pop(b.left + b.width * (.1358 + (m.at % 4) * .2428), b.top + b.height * (.06 + (m.at >> 2) * .2428), `${step}번 이어 구움`, { size: b.width > 420 ? 30 : 23, color: '#fff3cf', edge: '#7a2a0c', font: '"Gowun Batang", serif' }); embers(26); audio.noise({ dur: .5, gain: .09, band: 'lowpass', freq: 400, slideTo: 1800 }); } }
  else { chain = 0; setTimeout(() => clack(2, .8), T * .8); }
  const s = spawn(); if (s) { const e = mount(s, false), i = e.firstChild; i.animate([{ transform: 'scale(.2)', opacity: 0 }, { transform: 'scale(.2)', opacity: 0, offset: .4 }, { transform: 'scale(1.05)', opacity: 1, offset: .85 }, { transform: 'scale(1)' }], { duration: 270 }); }
  if (!reduced()) tray.animate([{ transform: 'none' }, { transform: `perspective(1400px) rotateY(${dx * 2.4}deg) rotateX(${-dy * 2.4}deg)` }, { transform: 'none' }], { duration: 230, easing: 'ease-out' });
  after(r.top, r.out);
}
function after(top, out) {
  const max = Math.max(...vals(G.cells)); if (max > G.peak || (top === 2048 && !G.won)) { G.peak = max; const m = out.find((t) => t?.v === top) || out.find((t) => t?.v === max), g = G; if (max < 8 || reduced()) seat(max, 90); else setTimeout(() => g === G && reveal(m), 110); }
  if (G.score > best) { best = G.score; localStorage.setItem('wl_2048_best', best); window.WonderLab?.record({ score: best, maxTile: max }, (p, n) => n.score > (p.score || 0)); }
  if (G.mode === 'day') { const d = read('wl_2048_daily', {}); if (d.day !== G.day || G.score > d.score) write('wl_2048_daily', { day: G.day, score: G.score }); }
  for (const t of G.cells) if (t && !seen.has(t.v)) { seen.add(t.v); write('wl_2048_seen', [...seen]); const g = glazeOf(t.v); tell(`새 유약, ${g.name}. ${ye(g.say)}.`); shelf(t.v); }
  G.over = !canMove(G.cells); hud(); persist(); board.setAttribute('aria-label', '판. ' + [0, 4, 8, 12].map((r) => vals(G.cells).slice(r, r + 4).map((v) => v || '빈칸').join(' ')).join(' / '));
  if (top === 2048 && !G.won) { const g = G; G.won = true; persist(); setTimeout(() => { if (g !== G) return; for (let i = 0; i < 130; i++) bits.push({ x: .5, y: .5, vx: (Math.random() - .5) * 1.3, vy: -Math.random() * 1.2, t: 0, life: 1.4 + Math.random(), c: i % 3 ? '#f0c65a' : '#fff4cc', r: 2 + Math.random() * 4 }); }, 420);
    setTimeout(() => g === G && card('금빛 2048', '금채 그릇이 나왔어요. 더 밀면 깨진 곳을 금으로 이은 4096까지 갈 수 있어요.', [['계속 밀기', () => { $('#card').hidden = true; }, 1], ['공유', shareIt]], [2048]), reduced() ? 500 : 2350); }
  else if (G.over) { const g = G, ts = G.cells.filter(Boolean); if (!reduced()) { chain = 0; setTimeout(() => g === G && G.over && tray.classList.add('is-cold'), 260); ts.forEach((t, k) => setTimeout(() => { if (g !== G || !G.over) return; audio.tone({ freq: 2400 + Math.random() * 1800, dur: .16, gain: .035, send: .4, pan: (t.at % 4 - 1.5) * .4 }); els.get(t.id)?.firstChild.animate([{ translate: '0 0' }, { translate: '0 -4px' }, { translate: '0 0' }], { duration: 160 }); }, 300 + k * 48)); } setTimeout(() => g === G && G.over && endCard(), reduced() ? 400 : 1200); }
}
function endCard() { audio.tone({ freq: 196, dur: 1.2, gain: .15, send: .5 }); audio.tone({ freq: 147, at: audio.now + .18, dur: 1.4, gain: .15, send: .5 }); const max = Math.max(...vals(G.cells)); card(`${G.score.toLocaleString('ko-KR')}점`, `더 밀 자리가 없어요. 가장 큰 그릇은 ${max}, ${ye(glazeOf(max).name)}.`, [['새 판', () => start(G.mode, true), 1], ...(G.undo ? [['한 수 되돌리기', undo]] : []), ['공유', shareIt]], Array.from({ length: Math.log2(G.peak) }, (_, i) => 2 ** (i + 1)).slice(-6)); }
const shareIt = () => window.WonderLab?.share({ title: '도자기 2048', text: `도자기 2048${G.mode === 'day' ? ' 오늘의 판' : ''}에서 ${G.score.toLocaleString('ko-KR')}점, 가장 큰 그릇 ${Math.max(...vals(G.cells))}` });
function undo() { const h = G.hist.pop(); if (!h) { tell('되돌릴 수가 남아 있지 않아요.'); return; } if (!G.undo) { G.hist.push(h); tell('이번 판에서는 세 번 모두 썼어요.'); return; } G.undo--; Object.assign(G, { score: h.score, n: h.n, won: h.won, over: false }); G.cells = h.v.map((t, i) => (t ? { id: ++id, v: t.v, at: i } : null)); $('#card').hidden = true; tray.classList.remove('is-cold'); show = line = null; chain = 0; seat(Math.max(...vals(G.cells))); board.querySelectorAll('.tile').forEach((e) => e.remove()); els.clear(); G.cells.forEach((t) => t && mount(t, true)); audio.noise({ dur: .16, gain: .1, freq: 2200, slideTo: 700 }); tell('한 수 되돌렸어요.'); hud(); persist(); }

/* ---------- 추천: 두 수 앞을 보고 큰 수가 구석에 모이는 쪽을 고른다 ---------- */
const WEI = [15, 14, 13, 12, 8, 9, 10, 11, 7, 6, 5, 4, 0, 1, 2, 3].map((e) => 1.6 ** e), FLIP = [0, 1, 2, 3, 4, 5, 6, 7].map((s) => WEI.map((_, i) => { let x = i % 4, y = i >> 2; if (s & 1) x = 3 - x; if (s & 2) y = 3 - y; if (s & 4) [x, y] = [y, x]; return WEI[y * 4 + x]; }));
const evalB = (c) => { let b = 0; for (const W of FLIP) { let s = 0; for (let i = 0; i < 16; i++) if (c[i]) s += c[i].v * W[i]; b = Math.max(b, s); } return b * (1 + c.filter((t) => !t).length * .09); };
function think(c, d) { let b = 0; for (const k in DIRS) { const r = slide(c, k); if (r.changed) b = Math.max(b, d ? expect(r.out, d - 1) : evalB(r.out)); } return b; }
function expect(c, d) { const f = c.map((t, i) => (t ? -1 : i)).filter((i) => i >= 0), use = f.length > 5 ? f.filter((_, i) => i % Math.ceil(f.length / 5) === 0) : f; let s = 0; for (const i of use) { const q = c.map((t) => t && { v: t.v }); q[i] = { v: 2 }; s += think(q, d); } return s / use.length; }
export function advise() { let k = null, b = -1; for (const d in DIRS) { const r = slide(G.cells, d); if (!r.changed) continue; const e = expect(r.out, 1); if (e > b) { b = e; k = d; } } return k; }
function hint() { if (G.over) return; const d = advise(); board.querySelector('.arrow')?.remove(); const a = document.createElement('div'); a.className = 'arrow'; a.style.transform = `rotate(${{ R: 0, D: 90, L: 180, U: 270 }[d]}deg)`; a.style.zIndex = 9; a.innerHTML = '<svg viewBox="0 0 100 100"><path d="M8 38h42V14l42 36-42 36V62H8z" fill="#fff8e8" stroke="#33291f" stroke-width="3" stroke-linejoin="round"/></svg>'; board.append(a); setTimeout(() => a.remove(), 2200); tell(`몇 수 앞까지 보면 ${{ L: '왼쪽', R: '오른쪽', U: '위쪽', D: '아래쪽' }[d]}이 나아 보여요.`); }

/* ---------- 화면 ---------- */
function hud() { $('#score').textContent = G.score.toLocaleString('ko-KR'); $('#best').textContent = best.toLocaleString('ko-KR'); $('#b-undo').textContent = `되돌리기 ${G.undo}`; $('#b-undo').disabled = !G.undo; }
function card(t, b, acts, pots) { const lc = $('#line'); lc.hidden = !pots; line = pots ? { pots, t: 0, hit: 0 } : null; $('#c-title').textContent = t; $('#c-body').textContent = b; const box = $('#c-acts'); box.replaceChildren(); for (const [s, f, go] of acts) { const e = document.createElement('button'); e.className = 'k-btn' + (go ? ' k-btn--go' : ''); e.textContent = s; e.onclick = f; box.append(e); } $('#card').hidden = false; box.firstChild.focus({ preventScroll: true }); }
function shelf(now) { const o = $('#shelf'); o.replaceChildren(); for (const g of GLAZES) { const li = document.createElement('li'), b = document.createElement('button'), on = seen.has(g.v); if (on) b.style.backgroundImage = `url(${tile(g.v).url})`; else { b.className = 'no'; b.textContent = g.v; } b.setAttribute('aria-label', on ? `${g.v} ${g.name}` : `${g.v}, 아직 굽지 않음`); b.onclick = () => { audio.ensure(); const s = on ? `${g.name}. ${ye(g.say)}.` : `${g.v}까지 합치면 볼 수 있어요.`; $('#glaze').textContent = s; if (matchMedia('(max-width: 960px)').matches) tell(s); if (on) chime(g.v, 0, 1.5); }; li.append(b); o.append(li); } const g = glazeOf(now || Math.max(...seen)); $('#glaze').textContent = `${g.name}. ${ye(g.say)}.`; }
const glow = document.createElement('canvas'); { glow.width = glow.height = 64; const g = glow.getContext('2d'), f = g.createRadialGradient(32, 32, 0, 32, 32, 32); f.addColorStop(0, 'rgba(255,236,170,1)'); f.addColorStop(.3, 'rgba(255,160,50,.75)'); f.addColorStop(.65, 'rgba(230,70,15,.28)'); f.addColorStop(1, 'rgba(200,40,0,0)'); g.fillStyle = f; g.fillRect(0, 0, 64, 64); }
const flame = (x, y, s = 1) => bits.push({ fl: 1, x, y, vx: (Math.random() - .5) * .16, vy: -.16 - Math.random() * .34 * s, t: 0, life: .34 + Math.random() * .3, r: (.05 + Math.random() * .045) * s });
function embers(n, x, y) { if (reduced()) return; for (let i = 0; i < n; i++) bits.push({ em: 1, x: x ?? .12 + Math.random() * .76, y: y ?? .3 + Math.random() * .62, vx: (Math.random() - .5) * .2, vy: -.18 - Math.random() * .4, t: 0, life: .8 + Math.random() * 1.1, r: .006 + Math.random() * .01, w: Math.random() * 6 }); }
function splash(t) { const c = glazeOf(t.v), L = Math.log2(t.v), n = reduced() ? 0 : Math.min(30, 6 + L * 2), x = .1358 + (t.at % 4) * .2428, y = .1358 + (t.at >> 2) * .2428; for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, v = .25 + Math.random() * .5; bits.push({ x: x + Math.cos(a) * .09, y: y + Math.sin(a) * .09, vx: Math.cos(a) * v, vy: Math.sin(a) * v - .15, t: 0, life: .3 + Math.random() * .4, c: [c.base, c.thin, c.deep][i % 3], r: 2 + Math.random() * 4 }); } if (!n) return; bits.push({ ring: 1, x, y, t: 0, life: .4, c: c.thin, z: .05 + L * .008 }); for (let i = 0; i < 5 + L * 1.6; i++) flame(x + (Math.random() - .5) * .19, y + (i % 2 ? .1 : (Math.random() - .5) * .16), .8 + L * .07); embers(L | 0, x, y); }
function layout() { const w = document.documentElement.clientWidth, h = document.documentElement.clientHeight, mob = w <= 960 || w / h <= 1.1; const land = (w >= 600 && w <= 1000 && h <= 500); let t; if (land) t = Math.min(h - 16, w - 186 - 160); else if (mob) { const shelf = !(w <= 960 && h <= 760); t = Math.min(w - 24, shelf ? (h - 290) / 1.34 : h - (h < 600 ? 288 : 270), 560); } else t = Math.min(h - 100, w - 620, 660); document.documentElement.style.setProperty('--t', Math.max(240, t) + 'px'); const d = Math.min(devicePixelRatio || 1, 2); fx.width = fx.height = Math.round(t * 1.24 * d); const P = $('#pot'), b = P.getBoundingClientRect(); P.width = Math.round(b.width * d); P.height = Math.round(b.height * d); drawn = ''; }
addEventListener('resize', layout);
const fire_ = $('#fire'), pc = $('#pot'), pg = pc.getContext('2d'), lc = $('#line'), lg = lc.getContext('2d'), M = (v) => (v + .12) / 1.24 * fx.width, ease = (t) => 1 - (1 - t) ** 3; let popAt = 1, drawn = '';
loop({ render(_, dt, T) {
  const n = fx.width, still = reduced(); now = T; fc.clearRect(0, 0, n, n); const cold = G?.over; heat += ((cold ? 0 : .34) - heat) * (1 - Math.exp(-dt * (cold ? 2.6 : .34)));
  fire_.style.opacity = still ? heat * .8 : Math.min(1, heat * (.86 + Math.sin(T * 7) * .06 + Math.sin(T * 17.3) * .05));
  if (!still && !cold && !document.hidden) { if (Math.random() < dt * (1.2 + heat * 13)) embers(1); popAt -= dt; if (popAt < 0) { popAt = .1 + Math.random() * (.9 - heat * .6); if (heat > .4 && audio.ctx) crackle(heat); } }
  if (bits.length) { for (const b of bits) { b.t += dt; const k = 1 - b.t / b.life; if (k <= 0 || k > 1) continue;
      if (b.ring) { fc.globalAlpha = k; fc.strokeStyle = b.c; fc.lineWidth = n * .011 * k; const r = n * (.085 + (1 - k * k) * (b.z || .05)); fc.beginPath(); fc.roundRect(M(b.x) - r, M(b.y) - r, r * 2, r * 2, r * .35); fc.stroke(); continue; }
      b.x += b.vx * dt; b.y += b.vy * dt; if (b.fl || b.em) { if (b.em) b.x += Math.sin(T * 5 + b.w) * dt * .05; fc.globalCompositeOperation = 'lighter'; fc.globalAlpha = b.em ? Math.min(1, k * 1.7) : k * .6; const r = n * b.r * (b.em ? 1 : .5 + k * .7); fc.drawImage(glow, M(b.x) - r, M(b.y) - r * (b.em ? 1 : 1.35), r * 2, r * (b.em ? 2 : 2.7)); fc.globalCompositeOperation = 'source-over'; continue; }
      b.vx *= Math.exp(-3 * dt); b.vy = b.vy * Math.exp(-3 * dt) + .7 * dt; fc.globalAlpha = k; fc.fillStyle = b.c; fc.beginPath(); fc.arc(M(b.x), M(b.y), b.r * n / 740, 0, 7); fc.fill(); }
    fc.globalAlpha = 1; bits = bits.filter((b) => b.t < b.life); }
  if (show) drawShow(dt, n);
  // 판 위에 앉은 그릇
  pot.vy += 900 * dt; pot.y += pot.vy * dt; if (pot.y > 0) { if (pot.vy > 90 && audio.ctx) clack(1, .5); pot.y = 0; pot.vy *= pot.vy > 60 ? -.35 : 0; } pot.sp += (.13 - pot.sp) * (1 - Math.exp(-1.6 * dt)); pot.turn += still ? 0 : pot.sp * dt;
  { const w = pc.width, h = pc.height, u = h / 1.28, y = h * .95 + pot.y / 100 * u, key = still ? `${pot.v}/${w}` : ''; if (w && (!still || key !== drawn)) { drawn = key; pg.clearRect(0, 0, w, h); const s = 1 + pot.y / 260; pg.fillStyle = `rgba(50,24,6,${.4 * Math.max(.2, s)})`; pg.beginPath(); pg.ellipse(w / 2, h * .925, u * .25 * Math.max(.5, s), u * .055, 0, 0, 7); pg.fill(); drawPot(pg, pot.v, w / 2, y, u, pot.turn); } }
  if (line && !$('#card').hidden) drawLine(dt, still);
} });
function drawShow(dt, n) {
  const s = show, c = glazeOf(s.v); s.t += dt; const a = Math.min(1, s.t / .42), z = clamp((s.t - s.end + .24) / .24), size = n * (s.big ? .6 : .46), px = .5 + (.5 - s.x) * 0, x = M(s.x + (px - s.x) * ease(a)), y0 = M(s.y + (.5 - s.y) * ease(a)), k = (.2 + .8 * ease(a)) * (1 + Math.sin(a * Math.PI) * .12) * (1 - z * .72), y = y0 + size * .5 * k - Math.sin(a * Math.PI) * n * .06 - z * z * n * .52, dim = Math.min(1, a * 1.5) * (1 - z);
  if (s.t >= s.end) { show = null; seat(Math.max(G.peak, s.v), 120); clack(1); return; }
  const g = fc.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n * .52); g.addColorStop(0, `rgba(52,16,2,${.86 * dim})`); g.addColorStop(.62, `rgba(40,14,4,${.62 * dim})`); g.addColorStop(1, 'rgba(40,14,4,0)'); fc.save(); fc.beginPath(); fc.roundRect(M(0), M(0), M(1) - M(0), M(1) - M(0), n * .04); fc.clip(); fc.fillStyle = g; fc.fillRect(0, 0, n, n); fc.restore();
  fc.save(); fc.globalCompositeOperation = 'lighter'; fc.translate(n / 2, n / 2); fc.rotate(s.t * .5); const ray = s.v >= 2048 ? 18 : s.big ? 14 : 10; for (let i = 0; i < ray; i++) { fc.rotate(6.2832 / ray); const f = fc.createLinearGradient(0, 0, n * .46, 0); f.addColorStop(0, `rgba(255,190,90,${.4 * dim})`); f.addColorStop(1, 'rgba(255,120,30,0)'); fc.fillStyle = f; fc.beginPath(); fc.moveTo(0, 0); fc.lineTo(n * .46, -n * .035); fc.lineTo(n * .46, n * .035); fc.fill(); } fc.globalAlpha = dim * .9; const r = size * .75 * k; fc.rotate(-s.t * .5); fc.drawImage(glow, -r, -r + (y0 - n / 2), r * 2, r * 2); fc.restore();
  if (Math.random() < dt * 40 && dim > .5) embers(1, .3 + Math.random() * .4, .75);
  drawPot(fc, s.v, x, y, size * k, ease(Math.min(1, s.t / (s.end - .3))) * (s.big ? 2 : 1), size);
  fc.globalAlpha = dim; fc.textAlign = 'center'; fc.textBaseline = 'middle'; fc.lineJoin = 'round'; const fs = n * (s.big ? .095 : .075), ty = n * (s.big ? .84 : .79) + (1 - ease(a)) * n * .05; fc.font = `400 ${fs}px "Song Myung", serif`; fc.lineWidth = fs * .16; fc.strokeStyle = 'rgba(50,18,4,.9)'; fc.strokeText(c.name, n / 2, ty); fc.fillStyle = '#fff4d6'; fc.fillText(c.name, n / 2, ty); fc.globalAlpha = 1;
}
/* 끝 카드 위에 이번 판에서 구운 그릇이 하나씩 앉는다 */
function drawLine(dt, still) {
  const L = line, d = Math.min(devicePixelRatio || 1, 2), w = Math.round(lc.clientWidth * d), h = Math.round(lc.clientHeight * d), m = L.pots.length, u = Math.min(h * .84, w / m * 1.16); if (!w) return; if (lc.width !== w || lc.height !== h) { lc.width = w; lc.height = h; } L.t += dt; lg.clearRect(0, 0, w, h); lg.fillStyle = '#a9754a'; lg.fillRect(0, h * .9, w, h * .07); lg.fillStyle = '#8a5b36'; lg.fillRect(0, h * .97, w, h * .03);
  L.pots.forEach((v, i) => { const q = still ? 1 : clamp((L.t - .15 - i * .14) / .3); if (!q) return; if (q >= 1 && L.hit <= i) { L.hit = i + 1; if (!still) { chime(v, 0, i / Math.max(1, m - 1) * 3); clack(1, .6); } } const x = w * (i + .5) / m, b = q < 1 ? (1 - ease(q)) * h * .7 : 0; lg.globalAlpha = q; lg.fillStyle = 'rgba(50,24,6,.3)'; lg.beginPath(); lg.ellipse(x, h * .905, u * .24, u * .04, 0, 0, 7); lg.fill(); drawPot(lg, v, x, h * .925 - b, u, still ? 0 : now * .1 + i * .07); }); lg.globalAlpha = 1;
}

/* ---------- 입력 ---------- */
const K = { ArrowLeft: 'L', ArrowRight: 'R', ArrowUp: 'U', ArrowDown: 'D', a: 'L', d: 'R', w: 'U', s: 'D' };
addEventListener('keydown', (e) => { if (e.ctrlKey && e.key === 'z') { undo(); return; } const k = K[e.key]; if (!k || e.ctrlKey || e.metaKey) return; e.preventDefault(); audio.ensure(); move(k); });
let sw = null; addEventListener('pointerdown', (e) => { audio.ensure(); sw = e.target.closest('button,a,.card,.pot') ? null : [e.clientX, e.clientY]; });
const lean = (dx = 0, dy = 0) => { tray.style.transform = (dx || dy) && !reduced() ? `perspective(1200px) rotateY(${dx * .16}deg) rotateX(${-dy * .16}deg)` : ''; }; // 밀기 전부터 판이 손가락 쪽으로 기운다
addEventListener('pointermove', (e) => { if (!sw) return; const dx = e.clientX - sw[0], dy = e.clientY - sw[1]; if (Math.hypot(dx, dy) < 24) { lean(dx, dy); return; } sw = null; lean(); move(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'R' : 'L') : dy > 0 ? 'D' : 'U'); });
addEventListener('pointerup', (e) => { lean(); if (sw && Math.hypot(e.clientX - sw[0], e.clientY - sw[1]) < 12) tapAt(e); sw = null; }); addEventListener('pointercancel', () => { sw = null; lean(); });
function tapAt(e) { // 그릇을 톡 치면 저마다 다른 높이로 울린다
  const b = tray.getBoundingClientRect(), x = (e.clientX - b.left) / b.width, y = (e.clientY - b.top) / b.height; if (x < 0 || y < 0 || x > 1 || y > 1) return; hushShow(); const c = clamp(Math.floor((x - .0145) / .2428), 0, 3), r = clamp(Math.floor((y - .0145) / .2428), 0, 3), t = G.cells[r * 4 + c];
  if (t) { chime(t.v, 0, c); haptic(6); const i = els.get(t.id).firstChild, q = (x - .1358 - c * .2428) * 60, p = (y - .1358 - r * .2428) * 60; if (!reduced()) { i.animate([{ transform: 'none' }, { transform: `perspective(300px) rotateY(${q * 3}deg) rotateX(${-p * 3}deg) scale(.9)`, offset: .2 }, { transform: 'scale(1.07) rotate(2.4deg)', offset: .5 }, { transform: 'rotate(-1.4deg)', offset: .75 }, { transform: 'none' }], { duration: 380 }); const g = glazeOf(t.v); for (let k = 0; k < 2; k++) bits.push({ ring: 1, x: .1358 + c * .2428, y: .1358 + r * .2428, t: -k * .09, life: .5, c: g.v < 8 ? '#fff' : g.thin, z: .06 }); } }
  else { audio.tone({ freq: 190, slideTo: 120, dur: .07, gain: .14 }); audio.noise({ dur: .2, gain: .06, band: 'lowpass', freq: 700, slideTo: 1600 }); heat = Math.min(1, heat + .07); if (!reduced()) for (let k = 0; k < 7; k++) flame(.1358 + c * .2428 + (Math.random() - .5) * .1, .19 + r * .2428, .9); embers(6, .1358 + c * .2428, .17 + r * .2428); }
}
$('#b-undo').onclick = undo; $('#b-hint').onclick = hint; $('#m-free').onclick = () => G.mode !== 'free' && start('free'); $('#m-day').onclick = () => G.mode !== 'day' && start('day'); audio.bindMute($('#b-mute'));
$('#b-new').onclick = () => { if (G.score < 200 || G.over) return start(G.mode, true); card('새 판을 펼까요?', `지금 판의 ${G.score.toLocaleString('ko-KR')}점은 여기서 끝나요.`, [['새 판', () => start(G.mode, true), 1], ['계속하기', () => { $('#card').hidden = true; }]]); };

tray.style.backgroundImage = `url(${wood()})`; for (let i = 0; i < 16; i++) { const s = document.createElement('div'); s.className = 'slot'; s.style.transform = pos(i); fire_.before(s); }
await Promise.race([Promise.all([document.fonts.load('700 100px "Gowun Batang"', '0123456789'), document.fonts.load('400 40px "Song Myung"', GLAZES.map((g) => g.name).join(''))]), new Promise((r) => setTimeout(r, 1200))]);
layout(); start('free'); shelf(); { let i = 2; const warm = () => { if (i < 10) { tile(GLAZES[i++].v); setTimeout(warm, 60); } }; setTimeout(warm, 500); } // 다음 유약을 미리 굽는다
window.__lab = { get G() { return G; }, get show() { return show; }, drawPot, slide, advise, vals: () => vals(G.cells), set(v, score = 0) { start('free', true); G.cells = v.map((q, i) => (q ? { id: ++id, v: q, at: i } : null)); G.score = score; G.peak = Math.max(...v); seat(G.peak); board.querySelectorAll('.tile').forEach((e) => e.remove()); els.clear(); G.cells.forEach((t) => t && mount(t, true)); hud(); } };
