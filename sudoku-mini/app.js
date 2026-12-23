import { audio, reduced, haptic, $, rng, loop } from '../lib/kit.js';
import { fx } from '../lib/fx.js';
import * as air from './air.js';
import { geo, make, nextStep, explain, countSolutions, logicSolve, candidates } from './sudoku.js';

const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* 저장 불가 */ } };
const KEY = 'wl_sudoku_save', BAG = 'wl_sudoku_bag';
const cloth = $('#cloth'), fab = $('#fab'), cast = $('#cast'), grid = $('#grid'), sayEl = $('#say'), stepBtn = $('#b-step'), sheet = $('#sheet');
const mmss = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
const okBag = () => { const b = read(BAG, []); return Array.isArray(b) ? b.filter((x) => x && [4, 6, 9].includes(x.N) && Number.isFinite(x.seed)) : []; };

/* ---------- 천 ---------- */
const DYES = [ // 모시에 옛 물감을 들인 빛깔
  ['#f3cf62', '#8fc0c9', '#f0a6a8', '#a9c28a', '#f4ead0', '#dc8d5e', '#c59ac4', '#a8c9e6', '#dcd58a'],
  ['#ea7f74', '#f7dfa0', '#7fb3bd', '#f3e8da', '#efb35c', '#a7bf9c', '#e3a4b8', '#9fb4dc', '#d9c2a2'],
  ['#8eb4e0', '#f6e7b8', '#b9a3d6', '#eaf0ea', '#79bdb0', '#f2b3a2', '#c7d98c', '#e6c7dd', '#f0c56e'],
  ['#b8cf86', '#f7edcf', '#6fae9d', '#f0c94f', '#dfe6c0', '#ec9f7a', '#96c6d8', '#f3b9bd', '#c9b487']
];
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
export function palette(seed) { const R = rng(seed ^ 0x5bd1), p = DYES[Math.floor(R() * DYES.length)].slice(); for (let i = 8; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [p[i], p[j]] = [p[j], p[i]]; } return p; }
function weave(ctx, S, R) { // 모시 올: 굵기가 고르지 않은 실이 엇갈린다
  ctx.save(); ctx.globalCompositeOperation = 'source-atop'; ctx.lineWidth = 1; const g = Math.max(2, S / 260);
  for (let k = 0; k < S; k += g) { const a = .05 + R() * .13; ctx.strokeStyle = R() < .5 ? `rgba(255,255,255,${a * 1.5})` : `rgba(80,50,50,${a})`; ctx.beginPath(); ctx.moveTo(0, k); ctx.lineTo(S, k + R() - .5); ctx.stroke(); ctx.strokeStyle = R() < .5 ? `rgba(255,255,255,${a * 1.4})` : `rgba(80,50,50,${a})`; ctx.beginPath(); ctx.moveTo(k, 0); ctx.lineTo(k + R() - .5, S); ctx.stroke(); }
  ctx.restore();
}
/** 보자기 한 장. pad는 둘레 단(전체의 비율). lit[i]가 1이면 그 묶음은 빛을 더 통과시킨다. */
export function drawCloth(cv, S, N, seed, { pad = 0, detail = true } = {}) {
  const G = geo(N), pal = palette(seed), R = rng(seed + 9), P = S * pad, W = S - P * 2, u = W / N, c = cv.getContext('2d'); cv.width = cv.height = Math.round(S); c.clearRect(0, 0, S, S);
  if (pad) { // 겉단과 귀퉁이 끈
    const e = P * .32, b = hex(pal[8 % 9]); c.fillStyle = `rgb(${b.map((v) => v * .93 | 0)})`; c.strokeStyle = c.fillStyle; c.lineCap = 'round';
    c.fillRect(e, e, S - 2 * e, S - 2 * e);
    c.fillStyle = 'rgba(80,45,45,.22)'; c.fillRect(e, S - e * 1.35, S - 2 * e, e * .35); c.fillRect(e, e, S - 2 * e, e * .35);
  }
  for (let i = 0; i < N * N; i++) {
    const x = P + (i % N) * u, y = P + Math.floor(i / N) * u, base = hex(pal[G.boxOf(i)]), k = 1 + (R() - .5) * .13, w = (R() - .5) * 12, lx = 1.05 - ((x + y) / S) * .07;
    const f = c.createLinearGradient(x, y, x + u, y + u * (R() - .2)); const col = (m) => `rgb(${base.map((v, j) => Math.min(255, Math.max(0, (v * k + (j ? 0 : w)) * m * lx)) | 0)})`;
    f.addColorStop(0, col(1.05)); f.addColorStop(1, col(.965)); c.fillStyle = f; c.fillRect(x, y, u + 1, u + 1);
  }
  if (detail) weave(c, S, R);
  const seam = (x1, y1, x2, y2, big) => { // 솔기는 천이 겹쳐 빛이 덜 비친다
    const w = Math.max(1, u * (big ? .1 : .045)), vert = x1 === x2; c.fillStyle = `rgba(92,52,52,${big ? .36 : .2})`; vert ? c.fillRect(x1 - w / 2, y1, w, y2 - y1) : c.fillRect(x1, y1 - w / 2, x2 - x1, w); if (!detail) return;
    c.fillStyle = 'rgba(255,255,255,.3)'; vert ? c.fillRect(x1 + w / 2, y1, 1, y2 - y1) : c.fillRect(x1, y1 + w / 2, x2 - x1, 1);
    c.save(); c.strokeStyle = big ? 'rgba(255,250,235,.95)' : 'rgba(90,50,60,.4)'; c.lineWidth = Math.max(1, S / (big ? 480 : 900)); c.setLineDash([u * .055, u * .05]); c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke(); c.restore();
  };
  for (let k = 0; k <= N; k++) { const q = P + k * u; seam(q, P, q, P + W, k % G.bw === 0); seam(P, q, P + W, q, k % G.bh === 0); }
}

/* ---------- 상태 ---------- */
let S = null, sel = 0, memo = false, hint = null, sway = 0, swayV = 0, light = 0, cells = [];
const fresh = (N, hard, seed) => { const p = make(N, hard, rng(seed)); return { N, hard, seed, given: p.given, sol: p.sol, need: p.need, v: p.given.slice(), memo: Array(N * N).fill(0), hist: [], t: 0, hints: 0, done: false }; };
const LEVEL = (s) => `${s.N}×${s.N} ${s.hard ? '촘촘한 판' : '성긴 판'}`;
function begin(s) {
  S = s; hint = null; air.stopFly(); air.clearFlies(); cloth.classList.remove('is-away'); grid.classList.toggle('is-done', s.done); light = s.done ? 1 : 0; sel = Math.max(0, s.v.indexOf(0)); swayV += 2.2; document.documentElement.style.setProperty('--n', s.N); document.documentElement.style.setProperty('--bw', geo(s.N).bw);
  grid.replaceChildren(); cells = [];
  for (let r = 0; r < s.N; r++) { const row = document.createElement('div'); row.setAttribute('role', 'row'); for (let c = 0; c < s.N; c++) { const b = document.createElement('button'), i = r * s.N + c; b.type = 'button'; b.className = 'c'; b.setAttribute('role', 'gridcell'); b.tabIndex = -1; b.onclick = () => { audio.ensure(); pick(i); touch(i, 1); if (S.v[i] && !reduced()) S.v.forEach((v, j) => v === S.v[i] && j !== i && setTimeout(() => cells[j].animate([{ translate: '0 0' }, { translate: '0 -7%' }, { translate: '0 0' }], { duration: 260, easing: 'ease-out' }), 60 + Math.random() * 90)); }; row.append(b); cells.push(b); } grid.append(row); }
  const pad = $('#pad'), pal = palette(s.seed); pad.replaceChildren(); pad.dataset.n = s.N;
  for (let d = 1; d <= s.N; d++) { const b = document.createElement('button'); b.type = 'button'; b.className = 'key'; b.dataset.d = d; b.style.setProperty('--c', pal[d - 1]); b.innerHTML = `${d}<small></small>`; b.onclick = () => put(d); pad.append(b); }
  const x = document.createElement('button'); x.type = 'button'; x.className = 'key key--x'; x.textContent = '지우기'; x.onclick = () => put(0); pad.append(x);
  $('#lead').textContent = `가로줄, 세로줄, 같은 빛깔 천마다 1부터 ${s.N}까지 한 번씩 들어가요.`;
  tell(s.done ? '다 이은 보자기예요. 새 판을 골라 보세요.' : s.hist.length ? '하던 판을 이어서 해요.' : `${LEVEL(s)}이에요. 빈 칸을 고르고 숫자를 누르세요.`); layout(true); paint(); save(); guests();
}
/* 이미 다 이은 천 조각마다 나비가 한 마리, 처음엔 흰 나비 한 마리 */
function guests() { if (reduced()) return; const G = geo(S.N), pal = palette(S.seed), p = spot(); air.butterfly(p.x + p.s * .5, p.y - p.s * .52, '#fffaf0', true); G.units.filter((u) => u.kind === '천 조각' && full(u)).forEach((u) => { const q = mid(u); air.butterfly(q[0], q[1], deepen(pal[u.no])); }); }
const deepen = (h) => { const v = hex(h), g = (v[0] + v[1] + v[2]) / 3; return `rgb(${v.map((q) => Math.round(Math.max(0, Math.min(255, (g + (q - g) * 1.75) * .93)))).join(' ')})`; };
const full = (u) => { const s = new Set(u.cells.map((i) => S.v[i])); return s.size === S.N && !s.has(0); };
const spot = () => { const r = grid.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, s: lastS, perch: (i) => i % 2 ? [r.left + r.width * ((i * .37 + .16) % .94 + .03), r.top + r.height * 1.045] : [r.left + r.width * ((i * .23 + .9) % .94 + .03), r.top - r.height * .062] }; };
const mid = (u) => { const a = cells[u.cells[0]].getBoundingClientRect(), b = cells[u.cells.at(-1)].getBoundingClientRect(); return [(a.left + b.right) / 2, (a.top + b.bottom) / 2, b.right - a.left, b.bottom - a.top, a.left, a.top]; };
/* 뜯는 소리: 천 조각마다 높이가 다르다 */
const LADDER = [0, 3, 5, 7, 10, 12, 15, 17, 19, 22, 24, 27];
function pluck(k, gain = .1, at = 0, pan = 0) { const f = 293.66 * 2 ** (LADDER[k % LADDER.length] / 12), t = audio.now + at; audio.tone({ freq: f, type: 'triangle', at: t, dur: .7, gain, send: .3, cutoff: 3000, pan }); audio.tone({ freq: f * 2.01, at: t, dur: .28, gain: gain * .4, send: .2, pan }); audio.noise({ at: t, dur: .014, gain: gain * .8, freq: 2600, pan }); }
const stab = (at = 0, g = 1) => { const t = audio.now + at; audio.noise({ at: t, dur: .035, gain: .13 * g, band: 'lowpass', freq: 1100, q: 1.5 }); audio.tone({ freq: 210, slideTo: 120, at: t, dur: .04, gain: .09 * g }); audio.noise({ at: t + .03, dur: .075, gain: .035 * g, freq: 2200, slideTo: 5200, q: 2 }); }; // 바늘이 천을 뚫고 실이 따라 나온다
/* 천을 만지면 그 조각이 눌리고 둘레로 물결이 간다 */
function touch(i, g = 1) {
  const N = S.N, x = i % N, y = Math.floor(i / N); pluck(geo(N).boxOf(i), .09 * g + .02, 0, (x / (N - 1) - .5) * .7); swayV += .16 * g; if (reduced()) return;
  cells.forEach((b, j) => { const d = Math.hypot(j % N - x, Math.floor(j / N) - y); if (d > 2.3) return; const k = 1 - d / 2.6; b.animate([{ scale: 1, backgroundColor: 'rgba(255,255,240,0)' }, { scale: 1 - .13 * k * (d ? .5 : 1), backgroundColor: `rgba(255,255,240,${.55 * k})`, offset: .3 }, { scale: 1 + .05 * k, offset: .65 }, { scale: 1, backgroundColor: 'rgba(255,255,240,0)' }], { duration: 380, delay: d * 55, easing: 'ease-out' }); });
  if (S.done) cells[i].firstChild?.animate?.([{ opacity: 0 }, { opacity: 1, offset: .2 }, { opacity: 1, offset: .6 }, { opacity: 0 }], { duration: 1300 }); const r = cells[i].getBoundingClientRect(); air.scare(r.left + r.width / 2, r.top + r.height / 2, r.width * 1.6);
}
let rub = null; const cellAt = (e) => { const r = grid.getBoundingClientRect(), x = Math.floor((e.clientX - r.left) / r.width * S.N), y = Math.floor((e.clientY - r.top) / r.height * S.N); return x < 0 || y < 0 || x >= S.N || y >= S.N ? -1 : y * S.N + x; };
$('#hang').addEventListener('pointerdown', (e) => { audio.ensure(); rub = { i: cellAt(e), id: e.pointerId }; if (rub.i < 0) { swayV += (Math.random() < .5 ? -1 : 1) * 2.4; audio.noise({ dur: .28, gain: .08, freq: 700, slideTo: 1600, q: .6 }); air.scare(e.clientX, e.clientY, 160); } });
$('#hang').addEventListener('pointermove', (e) => { if (!rub || rub.id !== e.pointerId) return; const i = cellAt(e); if (i === rub.i) return; rub.i = i; if (i >= 0) { touch(i, .7); audio.noise({ dur: .05, gain: .03, freq: 3000, q: .8 }); } }); for (const n of ['pointerup', 'pointercancel']) addEventListener(n, () => { rub = null; });

const save = () => write(KEY, { ...S, hist: S.hist.slice(-60) });
function tell(t) { sayEl.textContent = t; stepBtn.hidden = true; }
const clash = (i) => S.v[i] && geo(S.N).peers[i].some((p) => S.v[p] === S.v[i]);
function paint(pop = -1) {
  const G = geo(S.N), cur = S.v[sel], mark = hint?.show;
  cells.forEach((b, i) => {
    const v = S.v[i], mine = !S.given[i], cl = ['c']; if (mine) cl.push('mine'); if (!v) cl.push('void'); if (mine && clash(i)) cl.push('bad'); if (i === pop) cl.push('pop');
    if (mark) { if (mark.at.includes(i)) cl.push('tint'); else if (mark.cut.includes(i)) cl.push('cut'); else if (mark.look.includes(i)) cl.push('look'); }
    else if (!S.done) { if (i === sel) cl.push('sel'); else if (cur && v === cur) cl.push('same'); else if (G.peers[sel].includes(i)) cl.push('look'); }
    b.className = cl.join(' '); b.tabIndex = i === sel ? 0 : -1;
    b.innerHTML = v ? `<b>${v}</b>` : S.memo[i] ? `<span class="memo">${Array.from({ length: S.N }, (_, d) => `<i style="font-style:normal">${S.memo[i] >> d & 1 ? d + 1 : ''}</i>`).join('')}</span>` : '';
    b.setAttribute('aria-label', `${Math.floor(i / S.N) + 1}행 ${i % S.N + 1}열, ${v ? v + (mine ? '' : ' 처음부터 있던 숫자') : '빈칸'}${mine && clash(i) ? ', 겹침' : ''}`); b.setAttribute('aria-selected', i === sel);
  });
  document.querySelectorAll('.key[data-d]').forEach((k) => { const n = S.N - S.v.filter((x) => x === +k.dataset.d).length; k.classList.toggle('done', n <= 0); k.lastChild.textContent = n > 0 ? n : ''; k.setAttribute('aria-label', `${k.dataset.d} 넣기, ${Math.max(0, n)}개 남음`); });
  const e = S.v.filter((x) => !x).length; $('#left').textContent = S.done ? '완성' : `${e}칸 남음`; $('#b-memo').setAttribute('aria-pressed', memo); $('#b-undo').disabled = !S.hist.length || S.done; $('#b-hint').disabled = S.done;
}
function pick(i) { sel = i; hint = null; stepBtn.hidden = true; paint(); }
const note = (d, o = {}) => audio.tone({ freq: 261.63 * 2 ** ([0, 2, 4, 7, 9, 12, 14, 16, 19][d - 1] / 12), type: 'triangle', dur: .5, gain: .12, send: .3, cutoff: 2600, ...o });
function put(d) {
  audio.ensure(); if (S.done) return; if (hint) { hint = null; stepBtn.hidden = true; paint(); }
  if (S.given[sel]) { audio.tone({ freq: 130, dur: .08, gain: .1 }); tell('처음부터 수놓여 있던 숫자라 바꿀 수 없어요.'); return; }
  const before = { i: sel, v: S.v[sel], m: S.memo.slice() };
  if (memo && d) { if (S.v[sel]) return; S.memo[sel] ^= 1 << (d - 1); S.hist.push(before); audio.noise({ dur: .05, gain: .06, freq: 4200 }); paint(); save(); return; }
  if (!d && !S.v[sel] && !S.memo[sel]) return;
  S.hist.push(before); if (!d || S.v[sel] === d) { S.v[sel] = 0; S.memo[sel] = 0; audio.noise({ dur: .12, gain: .08, freq: 1800, slideTo: 700 }); paint(); save(); return; }
  S.v[sel] = d; S.memo[sel] = 0; for (const p of geo(S.N).peers[sel]) S.memo[p] &= ~(1 << (d - 1));
  swayV += .7; haptic(8); paint(sel); { const k = document.querySelector(`.key[data-d="${d}"]`), r = cells[sel].getBoundingClientRect(), a = k.getBoundingClientRect(), m = r.width * .1; if (!reduced()) { k.animate([{ scale: 1 }, { scale: .88 }, { scale: 1.05 }, { scale: 1 }], { duration: 220 }); air.sew(air.curve([a.left + a.width / 2, a.top], [r.left + r.width / 2, r.top + r.height / 2]), { dur: .2, loose: true, color: '#c2374f' }); if (!clash(sel)) air.sew(air.box(r.left + m, r.top + m, r.width - m * 2, r.height - m * 2), { dur: .34, delay: .12, hold: .3, dash: Math.max(4, r.width * .1) }); } for (let q = 0; q < 4; q++) stab(.1 + q * .085, .55 + q * .12); }
  if (clash(sel)) { audio.tone({ freq: 185, type: 'triangle', dur: .25, gain: .12 }); audio.tone({ freq: 175, type: 'triangle', at: audio.now + .1, dur: .3, gain: .12 }); audio.noise({ at: audio.now + .05, dur: .03, gain: .14, freq: 3000 }); if (!reduced()) for (const p of [sel, ...geo(S.N).peers[sel].filter((q) => S.v[q] === d)]) cells[p].animate([0, -7, 6, -4, 3, 0].map((x) => ({ translate: `${x}% 0` })), { duration: 340 }); tell(`같은 줄이나 같은 천에 ${d}${'13678'.includes(d) ? '이' : '가'} 이미 있어요.`); } else { note(d, { at: audio.now + .3 }); finishUnits(sel); if (S.v.includes(0) && S.v.filter((x) => x === d).length === S.N) fx.bump(document.querySelector(`.key[data-d="${d}"]`), 1.16, 360); check(); }
  save();
}
function finishUnits(i) { // 한 묶음이 다 차면 실이 끝까지 달리고 조각이 차례로 부푼다. 천 조각이 차면 나비가 날아오른다
  const G = geo(S.N), done = G.units.filter((u) => u.cells.includes(i) && full(u)); let wait = .32;
  for (const u of done) {
    const isBox = u.kind === '천 조각', at = wait, order = [...u.cells].sort((a, b) => Math.abs(a - i) - Math.abs(b - i)); wait += .2; order.forEach((_, k) => pluck(k + (isBox ? 3 : 0), .07, at + k * .055)); if (reduced()) continue;
    u.cells.forEach((c, k) => cells[c].animate([{ scale: 1, backgroundColor: 'rgba(255,250,215,0)', zIndex: 3 }, { scale: 1.13, backgroundColor: 'rgba(255,250,215,.95)', zIndex: 3, offset: .35 }, { scale: .97, offset: .7, zIndex: 3 }, { scale: 1, backgroundColor: 'rgba(255,250,215,0)', zIndex: 3 }], { duration: 560, delay: at * 1000 + k * 50, easing: 'ease-out' }));
    const [mx, my, w, h, l, t] = mid(u), gold = '#ffe9a0', d = Math.max(6, lastS / S.N * .13); if (isBox) air.sew(air.box(l, t, w, h), { dur: .6, delay: at, hold: .9, color: gold, w: 3.4, dash: d }); else for (const q of [0, 1]) air.sew(u.kind === '가로줄' ? [[l - 8, t + h * q], [l + w + 8, t + h * q]] : [[l + w * q, t - 8], [l + w * q, t + h + 8]], { dur: .5, delay: at + q * .06, hold: .8, color: gold, w: 3, dash: d });
    if (isBox) { const s = S, col = deepen(palette(S.seed)[u.no]); setTimeout(() => { if (s !== S) return; air.butterfly(mx, my, col); fx.burst(mx, my, { kind: 'petal', colors: [palette(S.seed)[u.no], '#fffaf0', col], n: 22, power: .75, up: .5 }); [0, 4, 7, 11, 14].forEach((n, k) => audio.tone({ freq: 880 * 2 ** (n / 12), at: audio.now + k * .05, dur: .16, gain: .035, send: .4 })); }, at * 1000 + 420); }
  }
  const b = done.find((u) => u.kind === '천 조각') || done[0]; if (b && !reduced()) { const m = mid(b), s = S; setTimeout(() => s === S && fx.pop(m[0], m[1] - 10, b.kind === '천 조각' ? '한 조각 이음' : '한 줄 이음', { size: innerWidth < 700 ? 24 : 32, color: '#fff8dc', edge: '#8c1f38', font: '"Nanum Myeongjo", serif' }), 480); haptic(16); }
}
function check() {
  if (S.v.includes(0)) return; const wrong = S.v.filter((x, i) => x !== S.sol[i]).length;
  if (wrong) { tell(`다 채웠지만 어긋난 칸이 ${wrong}곳 있어요. 힌트를 누르면 짚어 드려요.`); return; }
  S.done = true; hint = null; const bag = okBag(), first = !bag.some((b) => b.seed === S.seed && b.N === S.N); if (first) { bag.push({ N: S.N, seed: S.seed, hard: S.hard }); write(BAG, bag.slice(-200)); }
  const old = window.WonderLab?.load()?.['sudoku-mini']?.best || {}, k = `t${S.N}${S.hard ? 'h' : ''}`, rec = { ...old, done: Math.max((+old.done || 0) + (first ? 1 : 0), 1) }; delete rec.at;
  const newBest = !S.hints && (!Number.isFinite(old[k]) || S.t < old[k]); if (newBest) rec[k] = Math.round(S.t); window.WonderLab?.record(rec, () => true);
  save(); paint(); finale(); haptic(30); tell(`${LEVEL(S)}을 ${mmss(S.t)}에 다 이었어요.`);
  [0, 4, 7, 12, 16, 19].forEach((n, j) => audio.tone({ freq: 261.6 * 2 ** (n / 12), at: audio.now + 1.1 + j * .13, dur: 1.5, gain: .1, send: .6, type: 'triangle' }));
  setTimeout(() => S.done && !sheet.open && openSheet(newBest ? '힌트 없이 가장 빨랐어요.' : S.hints ? `힌트는 ${S.hints}번 봤어요.` : '힌트 없이 풀었어요.'), reduced() ? 300 : 5300);
}
/* 다 이으면 숫자가 스며들고, 보자기가 장대에서 풀려 바람을 탄다 */
function finale() {
  const s = S; grid.classList.add('is-done'); if (reduced()) return; setTimeout(() => { if (s !== S || !S.done) return; cloth.classList.add('is-away'); air.fly(fab, 3.7); for (const [at, f] of [[0, 260], [.9, 420], [1.9, 320]]) audio.noise({ at: audio.now + at, dur: 1.1, gain: .12, freq: f, slideTo: f * 3, q: .5, send: .3 }); for (let q = 0; q < 7; q++) setTimeout(() => s === S && fx.burst(innerWidth * (.1 + Math.random() * .8), innerHeight * .1 + Math.random() * lastS * .7, { kind: 'petal', colors: palette(s.seed), n: 12, power: .7, up: .3 }), 300 + q * 330); }, 950);
}
function undo() { const h = S.hist.pop(); if (!h || S.done) return; audio.ensure(); S.v[h.i] = h.v; S.memo = h.m; sel = h.i; hint = null; tell('한 땀 되돌렸어요.'); audio.noise({ dur: .12, gain: .08, freq: 900, slideTo: 2200 }); paint(); save(); }

/* ---------- 힌트: 답만 주지 않고 까닭을 보여 준다 ---------- */
function askHint() {
  audio.ensure(); if (S.done) return; const bad = S.v.findIndex((x, i) => x && x !== S.sol[i]);
  if (bad >= 0) { sel = bad; hint = { pages: [{ text: `이 칸의 ${S.v[bad]}${'13678'.includes(S.v[bad]) ? '이' : '가'} 어긋났어요. 먼저 지우고 이어 가세요.`, at: [bad], cut: [], look: [] }], n: 0, erase: bad }; }
  else {
    const h = nextStep(S.N, S.v), t = explain(h), G = geo(S.N);
    const pages = h.why.map((s, i) => ({ text: t[i], at: s.at, cut: s.cuts.map((c) => c[0]), look: s.type === 'locked' ? s.a.cells : s.u.cells }));
    pages.push({ text: t.at(-1), at: [h.cell], cut: [], look: h.type === 'hidden' ? h.unit.cells : G.peers[h.cell] }); hint = { pages, n: 0, h }; sel = h.cell;
  }
  S.hints++; showHint(); audio.tone({ freq: 660, dur: .5, gain: .07, send: .5 }); save();
}
function showHint() { const p = hint.pages[hint.n], last = hint.n === hint.pages.length - 1; hint.show = p; sayEl.textContent = p.text; stepBtn.hidden = false; stepBtn.textContent = !last ? `다음 ${hint.n + 1}/${hint.pages.length}` : hint.erase !== undefined ? '지우기' : '수놓기'; paint(); }
stepBtn.onclick = () => { audio.ensure(); if (!hint) return; if (hint.n < hint.pages.length - 1) { hint.n++; showHint(); return; } const h = hint; hint = null; memo = false; stepBtn.hidden = true; if (h.erase !== undefined) { sel = h.erase; put(0); tell('지웠어요.'); } else { sel = h.h.cell; put(h.h.d); if (!S.done) tell(`${h.h.d}${'13678'.includes(h.h.d) ? '을' : '를'} 수놓았어요.`); } };

/* ---------- 고르기와 보관함 ---------- */
function openSheet(note = '') {
  const best = window.WonderLab?.load()?.['sudoku-mini']?.best || {}, bag = okBag(); $('#s-title').textContent = S.done ? '보자기 한 장을 다 이었어요' : '새 보자기'; $('#s-body').textContent = note || (S.done ? '다음 천을 골라 보세요.' : '지금 판을 접고 새 천을 펼쳐요. 모든 판은 찍지 않고 풀려요.');
  const pickEl = $('#pick'); pickEl.replaceChildren(); for (const hard of [false, true]) for (const N of [4, 6, 9]) { const b = document.createElement('button'), t = best[`t${N}${hard ? 'h' : ''}`]; b.type = 'button'; b.className = 'k-btn'; b.dataset.k = N + (hard ? 'h' : ''); b.innerHTML = `<span>${N}×${N} ${hard ? '촘촘한 판' : '성긴 판'}</span><small>${Number.isFinite(t) ? '최고 ' + mmss(t) : hard ? '빈 칸이 많아요' : '빈 칸이 적어요'}</small>`; b.onclick = () => { audio.ensure(); sheet.close(); begin(fresh(N, hard, (Math.random() * 2 ** 31) | 0)); audio.noise({ dur: .5, gain: .1, freq: 700, slideTo: 2600, q: .5 }); }; pickEl.append(b); }
  $('#d-head').textContent = bag.length ? `지금까지 이은 보자기 ${bag.length}장` : '이은 보자기는 여기에 모여요'; const dr = $('#drawer'); dr.replaceChildren(); const show = bag.slice(-16); for (const x of show) { const cv = document.createElement('canvas'); drawCloth(cv, 96, x.N, x.seed, { detail: false }); cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', `${x.N}×${x.N} 보자기`); dr.append(cv); } for (let i = show.length; i < 8; i++) dr.append(document.createElement('i'));
  $('#b-share').hidden = !S.done; sheet.showModal();
}
$('#b-menu').onclick = () => { audio.ensure(); openSheet(); }; $('#b-close').onclick = () => sheet.close(); sheet.addEventListener('click', (e) => { if (e.target === sheet) sheet.close(); });
$('#b-share').onclick = () => window.WonderLab?.share({ title: '조각보 스도쿠', text: `조각보 스도쿠 ${LEVEL(S)}을 ${mmss(S.t)}에 다 이었어요.` });
$('#b-memo').onclick = () => { audio.ensure(); memo = !memo; hint = null; tell(memo ? '메모를 켰어요. 들어갈 만한 숫자를 작게 적어 두세요.' : '메모를 껐어요.'); paint(); }; $('#b-undo').onclick = undo; $('#b-hint').onclick = askHint; audio.bindMute($('#mute'));
addEventListener('keydown', (e) => {
  if (sheet.open) return; if ((e.ctrlKey || e.metaKey) && e.key === 'z') { e.preventDefault(); undo(); return; } if (e.ctrlKey || e.metaKey || e.altKey) return; const N = S.N, mv = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
  if (mv) { e.preventDefault(); const c = (sel % N + mv[0] + N) % N, r = (Math.floor(sel / N) + mv[1] + N) % N; pick(r * N + c); cells[sel].focus({ preventScroll: true }); }
  else if (/^[1-9]$/.test(e.key) && +e.key <= N) put(+e.key); else if (e.key === '0' || e.key === 'Backspace' || e.key === 'Delete') { e.preventDefault(); put(0); } else if (e.key === 'm') $('#b-memo').click(); else if (e.key === 'h') askHint();
});

/* ---------- 배치와 빛 ---------- */
let lastS = 0;
function layout(force) {
  const box = $('#hang').getBoundingClientRect(), s = Math.floor(Math.min(box.width * (innerWidth <= 960 ? .955 : .9), box.height * .87)); if (s < 40 || (!force && s === lastS)) return; lastS = s; document.documentElement.style.setProperty('--s', s + 'px');
  const px = s * 1.14 * Math.min(devicePixelRatio || 1, 2); drawCloth(fab, px, S.N, S.seed, { pad: .07 / 1.14 });
  const k = 220; cast.width = cast.height = k; cast.getContext('2d').drawImage(fab, 0, 0, k, k); cast.style.width = cast.style.height = s * 1.14 + 'px';
}
new ResizeObserver(() => S && layout()).observe($('#hang'));
loop({ render(_, dt, t) {
  if (!S || !dt) return; if (!S.done && !sheet.open) S.t += dt; $('#clock').textContent = mmss(S.t); if (Math.floor(t) % 5 === 0 && Math.floor(t) !== Math.floor(t - dt)) save();
  light += ((S.done ? 1 : .34 * (1 - S.v.filter((x) => !x).length / Math.max(1, S.N * S.N - S.given.filter(Boolean).length)) ** 1.5) - light) * (1 - Math.exp(-2 * dt)); swayV += (-sway * 14 - swayV * 4) * dt; sway += swayV * dt;
  if (Math.abs(sway) + Math.abs(swayV) < .02) sway = swayV = 0;
  const still = reduced(), a = still ? 0 : sway + Math.sin(t * .7) * .3; cloth.style.transform = still || !sway ? 'none' : `perspective(1500px) rotateX(${sway * 1.7}deg) rotateZ(${sway * .16}deg)`;
  const r = $('#hang').getBoundingClientRect(), x = r.left + r.width / 2 - lastS * .57, y = r.top + r.height / 2 - lastS * .57, o = lastS * (.13 + light * .05);
  cast.style.transform = `translate(${x + o * 1.5}px, ${y + o}px) skewX(${-5 + a}deg)`; cast.style.opacity = air.flying() ? .16 : .5 + light * .35; if (!air.flying() && cloth.classList.contains('is-away')) { cloth.classList.remove('is-away'); swayV += 2.6; stab(); } air.draw(dt, t, spot()); fab.style.filter = light > .02 ? `brightness(${1 + light * .07}) saturate(${1 + light * .25}) drop-shadow(0 12px 18px rgba(70,45,40,.18))` : '';
} });
addEventListener('pagehide', () => S && save());

const saved = read(KEY, null), good = saved && [4, 6, 9].includes(saved.N) && ['given', 'sol', 'v', 'memo'].every((k) => Array.isArray(saved[k]) && saved[k].length === saved.N ** 2) && Array.isArray(saved.hist) && Number.isFinite(saved.t) && Number.isFinite(saved.seed) && countSolutions(saved.N, saved.given) === 1;
begin(good ? saved : fresh(6, false, (Math.random() * 2 ** 31) | 0));
window.__lab = { get S() { return S; }, get hint() { return hint; }, get sel() { return sel; }, pick, put, begin: (N, hard, seed) => begin(fresh(N, hard, seed)), countSolutions, logicSolve, make: (N, h, s) => make(N, h, rng(s)), nextStep, candidates };
