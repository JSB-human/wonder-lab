import { loop, audio, reduced, haptic, $, clamp, rng } from '../lib/kit.js';
import { tile, wood, GLAZES, glazeOf } from './glaze.js';
const ye = (w) => { const s = String(w), c = s.charCodeAt(s.length - 1), k = c - 44032; return s + ((k >= 0 && k < 11172 ? k % 28 : '013678lmnr'.includes(s.at(-1).toLowerCase())) ? '이에요' : '예요'); }; // 받침에 맞춰 이에요/예요
const board = $('#board'), tray = $('#tray'), fx = $('#fx'), fc = fx.getContext('2d'), DIRS = { L: [-1, 0], R: [1, 0], U: [0, -1], D: [0, 1] }, STEP = 113.46; // 칸 간격(자기 너비 %)
const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } }, write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* 저장 불가 */ } };
const today = () => { const d = new Date(); return d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate(); };
let best = Math.max(Number(localStorage.getItem('wl_2048_best') || 0), window.WonderLab?.load()?.['2048-neon']?.best?.score || 0), seen = new Set(read('wl_2048_seen', [2, 4]));
let G = null, els = new Map(), id = 0, bits = [], say = $('#say'), busy = 0;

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
  const saved = read('wl_2048_save', {})[mode], day = today(); $('#card').hidden = true; bits = [];
  G = { mode, score: 0, n: 0, undo: 3, hist: [], cells: Array(16).fill(null), won: false, over: false, seed: mode === 'day' ? day : (Math.random() * 2 ** 32) >>> 0, day };
  if (!fresh && saved && (mode !== 'day' || saved.day === day)) { Object.assign(G, saved, { hist: [] }); G.cells = saved.cells.map((v, i) => (v ? { id: ++id, v, at: i } : null)); }
  else { spawn(); spawn(); }
  board.querySelectorAll('.tile').forEach((e) => e.remove()); els.clear(); G.cells.forEach((t) => t && mount(t, true));
  $('#m-free').classList.toggle('is-on', mode === 'free'); $('#m-day').classList.toggle('is-on', mode === 'day'); $('#m-free').setAttribute('aria-pressed', mode === 'free'); $('#m-day').setAttribute('aria-pressed', mode === 'day');
  const db = read('wl_2048_daily', {}); tell(mode === 'day' ? `오늘은 누구에게나 같은 타일이 같은 차례로 나와요.${db.day === day ? ` 오늘 최고 ${db.score.toLocaleString('ko-KR')}점.` : ''}` : G.score ? '하던 판을 이어서 해요.' : (matchMedia('(pointer: coarse)').matches ? '판을 밀어 보세요. 같은 그릇끼리 합쳐져요.' : '판을 밀거나 방향키를 누르세요.')); hud(); persist(); if (G.over) endCard();
}
const tell = (s) => { say.textContent = s; };
function persist() { const s = read('wl_2048_save', {}); s[G.mode] = { score: G.score, n: G.n, undo: G.undo, won: G.won, over: G.over, seed: G.seed, day: G.day, cells: vals(G.cells) }; write('wl_2048_save', s); }

/* ---------- 움직임 ---------- */
const pos = (at) => `translate(${(at % 4) * STEP}%, ${(at >> 2) * STEP}%)`;
function mount(t, pop) { const e = document.createElement('div'); e.className = 'tile'; const i = document.createElement('i'); i.style.backgroundImage = `url(${tile(t.v).url})`; e.append(i); e.style.transform = pos(t.at); board.append(e); els.set(t.id, e); if (pop) i.animate([{ transform: 'scale(.3)', opacity: 0 }, { transform: 'scale(1.06)', opacity: 1, offset: .7 }, { transform: 'scale(1)' }], { duration: 190, easing: 'ease-out' }); return e; }
function chime(v, n, x) { // 숫자가 클수록 낮고 오래 울린다
  const k = Math.log2(v) - 1, p = [0, 3, 5, 7, 10], f = 1760 * 2 ** (-(p[k % 5] + 12 * Math.floor(k / 5)) / 12), t = audio.now + n * .035, pan = (x - 1.5) * .3;
  for (const [r, g, d] of [[1, .15, .55 + k * .1], [2.76, .055, .28], [5.4, .03, .1]]) audio.tone({ freq: f * r, at: t, dur: d, gain: g, send: .28, pan }); audio.noise({ at: t, dur: .018, gain: .1, freq: 5200, pan });
}
function move(dir) {
  if (G.over || !$('#card').hidden) return; const r = slide(G.cells, dir), [dx, dy] = DIRS[dir];
  if (!r.changed) { if (performance.now() > busy) { board.animate([{ transform: 'none' }, { transform: `translate(${dx * 5}px,${dy * 5}px)` }, { transform: 'none' }], { duration: 130 }); audio.tone({ freq: 150, dur: .06, gain: .1 }); } return; }
  board.querySelector('.arrow')?.remove(); G.hist.push({ v: G.cells.map((t) => t && { v: t.v }), score: G.score, n: G.n, won: G.won }); if (G.hist.length > 12) G.hist.shift();
  const T = reduced() ? 1 : 125; busy = performance.now() + T; let merges = 0;
  for (const m of r.moves) { const e = els.get(m.t.id); if (!e) continue; const from = getComputedStyle(e).transform; e.getAnimations().forEach((a) => a.cancel()); e.style.transform = pos(m.to); e.animate([{ transform: from === 'none' ? pos(m.t.at) : from }, { transform: pos(m.to) }], { duration: T, easing: 'cubic-bezier(.2,.75,.25,1)' }); if (m.into) { e.style.zIndex = 0; els.delete(m.t.id); setTimeout(() => e.remove(), T); } else e.style.zIndex = 1; }
  G.cells = r.out; G.score += r.gain;
  audio.noise({ dur: .1, gain: .07, freq: 900, slideTo: 1700, q: .6 });
  for (const t of r.out) if (t?.merged) { delete t.merged; const e = els.get(t.id), i = e.firstChild, k = merges++; e.style.zIndex = 3; const big = t.v >= 128; setTimeout(() => { if (!els.has(t.id)) return; i.style.backgroundImage = `url(${tile(t.v).url})`; i.animate([{ transform: 'scale(1)', filter: 'brightness(1.9)' }, { transform: `scale(${big ? 1.19 : 1.12})`, filter: 'brightness(1.25)', offset: .35 }, { transform: 'scale(1)', filter: 'none' }], { duration: big ? 300 : 210, easing: 'ease-out' }); chime(t.v, k, t.at % 4); splash(t); }, T * .8); }
  if (r.top) haptic(r.top >= 128 ? 22 : 9);
  const s = spawn(); if (s) { const e = mount(s, false), i = e.firstChild; i.animate([{ transform: 'scale(.2)', opacity: 0 }, { transform: 'scale(.2)', opacity: 0, offset: .4 }, { transform: 'scale(1.05)', opacity: 1, offset: .85 }, { transform: 'scale(1)' }], { duration: 270 }); }
  if (!reduced()) tray.animate([{ transform: 'none' }, { transform: `perspective(1400px) rotateY(${dx * 2.4}deg) rotateX(${-dy * 2.4}deg)` }, { transform: 'none' }], { duration: 230, easing: 'ease-out' });
  after(r.top);
}
function after(top) {
  const max = Math.max(...vals(G.cells)); if (G.score > best) { best = G.score; localStorage.setItem('wl_2048_best', best); window.WonderLab?.record({ score: best, maxTile: max }, (p, n) => n.score > (p.score || 0)); }
  if (G.mode === 'day') { const d = read('wl_2048_daily', {}); if (d.day !== G.day || G.score > d.score) write('wl_2048_daily', { day: G.day, score: G.score }); }
  for (const t of G.cells) if (t && !seen.has(t.v)) { seen.add(t.v); write('wl_2048_seen', [...seen]); const g = glazeOf(t.v); tell(`새 유약, ${g.name}. ${ye(g.say)}.`); shelf(t.v); if (t.v >= 128) setTimeout(() => [0, 4, 7, 12].forEach((n, i) => audio.tone({ freq: 392 * 2 ** (n / 12), at: audio.now + i * .08, dur: .7, gain: .07, send: .5, type: 'triangle' })), 200); }
  G.over = !canMove(G.cells); hud(); persist(); board.setAttribute('aria-label', '판. ' + [0, 4, 8, 12].map((r) => vals(G.cells).slice(r, r + 4).map((v) => v || '빈칸').join(' ')).join(' / '));
  if (top === 2048 && !G.won) { G.won = true; persist(); setTimeout(() => { for (let i = 0; i < 120; i++) bits.push({ x: .5, y: .5, vx: (Math.random() - .5) * 1.3, vy: -Math.random() * 1.2, t: 0, life: 1.4 + Math.random(), c: i % 3 ? '#f0c65a' : '#fff4cc', r: 2 + Math.random() * 4 }); card('금빛 2048', '금채 그릇이 나왔어요. 더 밀면 깨진 곳을 금으로 이은 4096까지 갈 수 있어요.', [['계속 밀기', () => { $('#card').hidden = true; }, 1], ['공유', shareIt]]); }, 480); }
  else if (G.over) setTimeout(() => G.over && endCard(), 650);
}
function endCard() { audio.tone({ freq: 196, dur: 1.2, gain: .15, send: .5 }); audio.tone({ freq: 147, at: audio.now + .18, dur: 1.4, gain: .15, send: .5 }); const max = Math.max(...vals(G.cells)); card(`${G.score.toLocaleString('ko-KR')}점`, `더 밀 자리가 없어요. 가장 큰 그릇은 ${max}, ${ye(glazeOf(max).name)}.`, [['새 판', () => start(G.mode, true), 1], ...(G.undo ? [['한 수 되돌리기', undo]] : []), ['공유', shareIt]]); }
const shareIt = () => window.WonderLab?.share({ title: '도자기 2048', text: `도자기 2048${G.mode === 'day' ? ' 오늘의 판' : ''}에서 ${G.score.toLocaleString('ko-KR')}점, 가장 큰 그릇 ${Math.max(...vals(G.cells))}` });
function undo() { const h = G.hist.pop(); if (!h) { tell('되돌릴 수가 남아 있지 않아요.'); return; } if (!G.undo) { G.hist.push(h); tell('이번 판에서는 세 번 모두 썼어요.'); return; } G.undo--; Object.assign(G, { score: h.score, n: h.n, won: h.won, over: false }); G.cells = h.v.map((t, i) => (t ? { id: ++id, v: t.v, at: i } : null)); $('#card').hidden = true; board.querySelectorAll('.tile').forEach((e) => e.remove()); els.clear(); G.cells.forEach((t) => t && mount(t, true)); audio.noise({ dur: .16, gain: .1, freq: 2200, slideTo: 700 }); tell('한 수 되돌렸어요.'); hud(); persist(); }

/* ---------- 추천: 두 수 앞을 보고 큰 수가 구석에 모이는 쪽을 고른다 ---------- */
const WEI = [15, 14, 13, 12, 8, 9, 10, 11, 7, 6, 5, 4, 0, 1, 2, 3].map((e) => 1.6 ** e), FLIP = [0, 1, 2, 3, 4, 5, 6, 7].map((s) => WEI.map((_, i) => { let x = i % 4, y = i >> 2; if (s & 1) x = 3 - x; if (s & 2) y = 3 - y; if (s & 4) [x, y] = [y, x]; return WEI[y * 4 + x]; }));
const evalB = (c) => { let b = 0; for (const W of FLIP) { let s = 0; for (let i = 0; i < 16; i++) if (c[i]) s += c[i].v * W[i]; b = Math.max(b, s); } return b * (1 + c.filter((t) => !t).length * .09); };
function think(c, d) { let b = 0; for (const k in DIRS) { const r = slide(c, k); if (r.changed) b = Math.max(b, d ? expect(r.out, d - 1) : evalB(r.out)); } return b; }
function expect(c, d) { const f = c.map((t, i) => (t ? -1 : i)).filter((i) => i >= 0), use = f.length > 5 ? f.filter((_, i) => i % Math.ceil(f.length / 5) === 0) : f; let s = 0; for (const i of use) { const q = c.map((t) => t && { v: t.v }); q[i] = { v: 2 }; s += think(q, d); } return s / use.length; }
export function advise() { let k = null, b = -1; for (const d in DIRS) { const r = slide(G.cells, d); if (!r.changed) continue; const e = expect(r.out, 1); if (e > b) { b = e; k = d; } } return k; }
function hint() { if (G.over) return; const d = advise(); board.querySelector('.arrow')?.remove(); const a = document.createElement('div'); a.className = 'arrow'; a.style.transform = `rotate(${{ R: 0, D: 90, L: 180, U: 270 }[d]}deg)`; a.style.zIndex = 9; a.innerHTML = '<svg viewBox="0 0 100 100"><path d="M8 38h42V14l42 36-42 36V62H8z" fill="#fff8e8" stroke="#33291f" stroke-width="3" stroke-linejoin="round"/></svg>'; board.append(a); setTimeout(() => a.remove(), 2200); tell(`몇 수 앞까지 보면 ${{ L: '왼쪽', R: '오른쪽', U: '위쪽', D: '아래쪽' }[d]}이 나아 보여요.`); }

/* ---------- 화면 ---------- */
function hud() { $('#score').textContent = G.score.toLocaleString('ko-KR'); $('#best').textContent = best.toLocaleString('ko-KR'); $('#b-undo').textContent = `되돌리기 ${G.undo}`; $('#b-undo').disabled = !G.undo; }
function card(t, b, acts) { $('#c-title').textContent = t; $('#c-body').textContent = b; const box = $('#c-acts'); box.replaceChildren(); for (const [s, f, go] of acts) { const e = document.createElement('button'); e.className = 'k-btn' + (go ? ' k-btn--go' : ''); e.textContent = s; e.onclick = f; box.append(e); } $('#card').hidden = false; box.firstChild.focus({ preventScroll: true }); }
function shelf(now) { const o = $('#shelf'); o.replaceChildren(); for (const g of GLAZES) { const li = document.createElement('li'), b = document.createElement('button'), on = seen.has(g.v); if (on) b.style.backgroundImage = `url(${tile(g.v).url})`; else { b.className = 'no'; b.textContent = g.v; } b.setAttribute('aria-label', on ? `${g.v} ${g.name}` : `${g.v}, 아직 굽지 않음`); b.onclick = () => { audio.ensure(); const s = on ? `${g.name}. ${ye(g.say)}.` : `${g.v}까지 합치면 볼 수 있어요.`; $('#glaze').textContent = s; if (matchMedia('(max-width: 960px)').matches) tell(s); if (on) chime(g.v, 0, 1.5); }; li.append(b); o.append(li); } const g = glazeOf(now || Math.max(...seen)); $('#glaze').textContent = `${g.name}. ${ye(g.say)}.`; }
function splash(t) { const c = glazeOf(t.v), n = reduced() ? 0 : Math.min(26, 5 + Math.log2(t.v) * 2), x = .1358 + (t.at % 4) * .2428, y = .1358 + (t.at >> 2) * .2428; for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, v = .25 + Math.random() * .4; bits.push({ x: x + Math.cos(a) * .09, y: y + Math.sin(a) * .09, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: 0, life: .3 + Math.random() * .3, c: [c.base, c.thin, c.deep][i % 3], r: 1.5 + Math.random() * 3 }); } if (n) bits.push({ ring: 1, x, y, t: 0, life: .35, c: c.thin }); }
function layout() { const w = document.documentElement.clientWidth, h = document.documentElement.clientHeight, mob = w <= 960 || w / h <= 1.1; const land = (w >= 600 && w <= 1000 && h <= 500); let t; if (land) t = Math.min(h - 16, w - 186 - 160); else if (mob) { const shelf = !(w <= 960 && h <= 760); t = Math.min(w - 24, shelf ? (h - 290) / 1.34 : h - 270, 560); } else t = Math.min(h - 100, w - 620, 660); document.documentElement.style.setProperty('--t', Math.max(240, t) + 'px'); const d = Math.min(devicePixelRatio || 1, 2); fx.width = fx.height = Math.round(t * 1.24 * d); }
addEventListener('resize', layout);
loop({ render(_, dt) { const n = fx.width; fc.clearRect(0, 0, n, n); if (!bits.length) return; for (const b of bits) { b.t += dt; const k = 1 - b.t / b.life; if (k <= 0) continue; const m = (v) => (v + .12) / 1.24 * n; fc.globalAlpha = k; if (b.ring) { fc.strokeStyle = b.c; fc.lineWidth = n * .008 * k; const r = n * (.085 + (1 - k) * .05); fc.beginPath(); fc.roundRect(m(b.x) - r, m(b.y) - r, r * 2, r * 2, r * .35); fc.stroke(); continue; } b.x += b.vx * dt; b.y += b.vy * dt; b.vx *= Math.exp(-3 * dt); b.vy = b.vy * Math.exp(-3 * dt) + .7 * dt; fc.fillStyle = b.c; fc.beginPath(); fc.arc(m(b.x), m(b.y), b.r * n / 740, 0, 7); fc.fill(); } fc.globalAlpha = 1; bits = bits.filter((b) => b.t < b.life); } });

/* ---------- 입력 ---------- */
const K = { ArrowLeft: 'L', ArrowRight: 'R', ArrowUp: 'U', ArrowDown: 'D', a: 'L', d: 'R', w: 'U', s: 'D' };
addEventListener('keydown', (e) => { if (e.ctrlKey && e.key === 'z') { undo(); return; } const k = K[e.key]; if (!k || e.ctrlKey || e.metaKey) return; e.preventDefault(); audio.ensure(); move(k); });
let sw = null; addEventListener('pointerdown', (e) => { audio.ensure(); sw = e.target.closest('button,a,.card') ? null : [e.clientX, e.clientY]; });
addEventListener('pointermove', (e) => { if (!sw) return; const dx = e.clientX - sw[0], dy = e.clientY - sw[1]; if (Math.hypot(dx, dy) < 24) return; sw = null; move(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'R' : 'L') : dy > 0 ? 'D' : 'U'); });
addEventListener('pointerup', () => { sw = null; }); addEventListener('pointercancel', () => { sw = null; });
$('#b-undo').onclick = undo; $('#b-hint').onclick = hint; $('#m-free').onclick = () => G.mode !== 'free' && start('free'); $('#m-day').onclick = () => G.mode !== 'day' && start('day'); audio.bindMute($('#b-mute'));
$('#b-new').onclick = () => { if (G.score < 200 || G.over) return start(G.mode, true); card('새 판을 펼까요?', `지금 판의 ${G.score.toLocaleString('ko-KR')}점은 여기서 끝나요.`, [['새 판', () => start(G.mode, true), 1], ['계속하기', () => { $('#card').hidden = true; }]]); };

layout(); tray.style.backgroundImage = `url(${wood()})`; for (let i = 0; i < 16; i++) { const s = document.createElement('div'); s.className = 'slot'; s.style.transform = pos(i); board.append(s); }
await Promise.race([document.fonts.load('700 100px "Gowun Batang"', '0123456789'), new Promise((r) => setTimeout(r, 1200))]);
start('free'); shelf(); { let i = 2; const warm = () => { if (i < 10) { tile(GLAZES[i++].v); setTimeout(warm, 60); } }; setTimeout(warm, 500); } // 다음 유약을 미리 굽는다
window.__lab = { get G() { return G; }, slide, advise, vals: () => vals(G.cells), set(v, score = 0) { start('free', true); G.cells = v.map((q, i) => (q ? { id: ++id, v: q, at: i } : null)); G.score = score; board.querySelectorAll('.tile').forEach((e) => e.remove()); els.clear(); G.cells.forEach((t) => t && mount(t, true)); hud(); } };
