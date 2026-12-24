import { $, $$, clamp, lerp, damp, reduced, fitCanvas, audio, loop, haptic } from '../lib/kit.js';
import { layout, paint, drawFire, drawWater, drawPuffs, drawLid, drawProps, puff, puffs, gold } from './kitchen.js';
import * as M from './magic.js';
import { print, has, N } from './print.js';
const ye = (w) => { const s = String(w), c = s.charCodeAt(s.length - 1), k = c - 44032; return s + ((k >= 0 && k < 11172 ? k % 28 : '013678lmnr'.includes(s.at(-1).toLowerCase())) ? '이에요' : '예요'); }; // 받침에 맞춰 이에요/예요

/* ---------- 자료 ---------- */
const { START, CATS, E, R, GOALS } = window.ALCHEMY_DATA, KEY = 'wonderlab:alchemy', COOL = 25;
const EL = new Map(E.map(([name, icon, cat, desc]) => [name, { name, icon, cat, desc }])), TOTAL = EL.size;
const HUE = { 자연: '#6f8a55', 생명: '#c06b52', 음식: '#cf8a35', 도구: '#6b6f73', 문화: '#a03a4a', 도시: '#3f6c8c', 우주: '#4c4470' };
const pair = (a, b) => (a < b ? `${a}+${b}` : `${b}+${a}`), RECIPE = new Map(), USES = new Map(), MAKES = new Map();
for (const r of R) { const [ab, c] = r.split('='), [a, b] = ab.split('+'); RECIPE.set(pair(a, b), c); for (const x of new Set([a, b])) { if (!USES.has(x)) USES.set(x, []); USES.get(x).push({ a, b, c }); } if (!MAKES.has(c)) MAKES.set(c, []); MAKES.get(c).push({ a, b }); }

/* ---------- 저장: 예전 형식 { v, found, board, hints, startedAt } 그대로 ---------- */
const blank = () => ({ v: 1, found: [...START], board: [], hints: 0, startedAt: Date.now() });
let state = (() => { try { const s = JSON.parse(localStorage.getItem(KEY)); if (s && Array.isArray(s.found)) { s.found = [...new Set(s.found.filter((n) => EL.has(n)))]; for (const x of START) if (!s.found.includes(x)) s.found.unshift(x); s.board = Array.isArray(s.board) ? s.board : []; s.hints = s.hints || 0; return s; } } catch { /* 없음 */ } return blank(); })();
let found = new Set(state.found); const fresh = new Set();
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* 저장 불가 */ } };
const spent = (n) => (USES.get(n) || []).every((u) => found.has(u.c));

/* ---------- 그림: 보이는 것부터 하나씩 찍는다 ---------- */
const want = []; let printing = false;
function press() { printing = false; const t = performance.now(); while (want.length && performance.now() - t < 9) { const j = want.pop(); if (!j.c.isConnected && j.far) continue; j.c.getContext('2d').drawImage(print(j.n, EL.get(j.n).icon), 0, 0, j.c.width, j.c.height); j.c.dataset.on = 1; } if (want.length) { printing = true; setTimeout(press, 4); } }
const ask = (c, n, far) => { if (has(n)) { c.getContext('2d').drawImage(print(n), 0, 0, c.width, c.height); c.dataset.on = 1; return; } want.push({ c, n, far }); if (!printing) { printing = true; setTimeout(press, 4); } };
const seen = new IntersectionObserver((l) => { for (const e of l) if (e.isIntersecting) { seen.unobserve(e.target); ask(e.target, e.target.dataset.n, true); } }, { rootMargin: '120px' });
function pic(n, px = 128, now = false) { const c = document.createElement('canvas'); c.width = c.height = px; c.dataset.n = n; c.setAttribute('aria-hidden', 'true'); if (now) c.getContext('2d').drawImage(print(n, EL.get(n).icon), 0, 0, px, px); else if (has(n)) ask(c, n); else seen.observe(c); return c; }
const pic0 = pic;
function token(n, tag = 'button') { const b = document.createElement(tag); if (tag === 'button') b.type = 'button'; b.className = 'pae' + (n.length > 5 ? ' is-long' : ''); b.style.setProperty('--c', HUE[EL.get(n).cat]); b.dataset.name = n; const s = document.createElement('span'); s.textContent = n; b.append(pic(n), s); return b; }

/* ---------- 소리 ---------- */
const clang = (v = 1) => { for (const [q, a, d] of [[1, 0.13, 0.5], [2.32, 0.09, 0.36], [3.87, 0.06, 0.24], [5.4, 0.035, 0.14]]) audio.tone({ freq: 262 * q, dur: d, gain: a * v, attack: 0.002 }); audio.noise({ dur: 0.05, gain: 0.2 * v, freq: 2600, q: 1.2 }); };
const pluck = (f, at = 0, g = 0.16) => { const t = audio.now + at; audio.tone({ freq: f * 1.012, slideTo: f, type: 'triangle', at: t, dur: 0.95, gain: g, attack: 0.003, send: 0.3 }); audio.tone({ freq: f * 2, at: t, dur: 0.4, gain: g * 0.4, attack: 0.002 }); audio.noise({ at: t, dur: 0.02, gain: g * 0.6, freq: 2400, q: 2 }); };
const SCALE = [293.7, 329.6, 392, 440, 493.9, 587.3, 659.3, 784];
const jing = () => { for (const [q, a] of [[1, 0.17], [1.51, 0.08], [2.04, 0.07], [2.72, 0.04]]) audio.tone({ freq: 147 * q, slideTo: 143 * q, dur: 2.8, gain: a, attack: 0.03, send: 0.45 }); };
const plop = () => { audio.tone({ freq: 210, slideTo: 620, dur: 0.09, gain: 0.16 }); audio.noise({ dur: 0.16, gain: 0.13, freq: 900, slideTo: 2200 }); };
const hiss = (d = 0.5, g = 0.13) => audio.noise({ dur: d, gain: g, band: 'highpass', freq: 3200, slideTo: 5600, q: 0.4 });
const thud = () => { audio.tone({ freq: 120, slideTo: 52, dur: 0.24, gain: 0.32, type: 'triangle' }); audio.noise({ dur: 0.2, gain: 0.2, band: 'lowpass', freq: 420 }); };
const bloop = (x) => { const f = SCALE[clamp(Math.floor((x - L.cx + L.wrx) / (L.wrx * 2) * 8), 0, 7)] * 0.75; audio.tone({ freq: f, slideTo: f * 2.1, dur: 0.11, gain: 0.2, pan: clamp((x - L.cx) / L.rx, -1, 1) * 0.5 }); audio.noise({ dur: 0.1, gain: 0.07, freq: 1300, slideTo: 2600 }); };
const knock = (f = 260) => { audio.tone({ freq: f * (0.95 + Math.random() * 0.1), slideTo: f * 0.62, type: 'triangle', dur: 0.09, gain: 0.2 }); audio.noise({ dur: 0.03, gain: 0.1, freq: 1200 }); };
const whoosh = (g = 0.2) => { audio.noise({ dur: 0.5, gain: g, freq: 260, slideTo: 1300, q: 0.7 }); audio.tone({ freq: 70, slideTo: 130, type: 'triangle', dur: 0.3, gain: g * 0.9 }); };
const swish = () => audio.noise({ dur: 0.13, gain: 0.07, freq: 1500, slideTo: 3400, q: 0.8 });

/* ---------- 무대 ---------- */
const room = $('#room'), fx = $('#fx'), rc = room.getContext('2d'), g = fx.getContext('2d'); let L = layout(innerWidth, innerHeight), rw = 0, rh = 0;
fitCanvas(fx, { ctx: g, adapt: true });
function resize() {
  const w = innerWidth, h = innerHeight; if (w === rw && h === rh) return; rw = w; rh = h; const d = Math.min(devicePixelRatio || 1, 2); L = layout(w, h); room.width = w * d; room.height = h * d; rc.setTransform(d, 0, 0, d, 0, 0); paint(rc, L); M.setLayout(L);
  document.documentElement.style.setProperty('--sh', L.sh + 'px'); const p = $('#b-pot').style; p.left = L.cx - L.rx + 'px'; p.top = L.cy - L.rx * 0.75 + 'px'; p.width = L.rx * 2 + 'px'; p.height = L.rx * 1.35 + 'px'; place(); lid.x = rest().x; lid.y = rest().y;
}
const rest = () => ({ x: L.cx - L.rx * (L.wide ? 1.62 : 1.5), y: L.cy + 62 * L.u, r: -1.12, s: 0.86 });
const lid = { x: 0, y: 0, r: -1.12, s: 0.86, from: null, to: null, t: 1, T: 0.2, arc: 0, spin: 0, wob: 0 };
const lidTo = (on, T, fly) => { const q = on ? { x: L.cx, y: L.cy - 2, r: 0, s: 1 } : rest(); lid.from = { x: lid.x, y: lid.y, r: lid.r, s: lid.s }; lid.to = q; lid.t = 0; lid.T = T; lid.arc = on ? 60 : fly ? (L.cy + L.rx) * 1.25 / L.u : 130; lid.spin = fly ? -Math.PI * 4 : 0; };

/* 솥 위에 떠 있는 패 */
const CW = () => clamp(L.rx * 0.54, 60, 108), sprites = new Map();
function sprite(n) { let c = sprites.get(n); if (c) return c; c = document.createElement('canvas'); c.width = 200; c.height = 248; const q = c.getContext('2d'); const G = q.createLinearGradient(0, 0, 200, 248); G.addColorStop(0, '#fbf1da'); G.addColorStop(1, '#e4cf9f'); q.fillStyle = G; q.beginPath(); q.roundRect(2, 2, 196, 244, 8); q.fill(); q.strokeStyle = '#8f7142'; q.lineWidth = 3; q.stroke(); q.fillStyle = HUE[EL.get(n).cat]; q.fillRect(4, 234, 192, 9); q.drawImage(print(n, EL.get(n).icon), 17, 12, 166, 166); q.fillStyle = '#2f2219'; q.font = `${n.length > 5 ? 26 : 38}px "Song Myung", serif`; q.textAlign = 'center'; q.fillText(n, 100, 216); sprites.set(n, c); if (sprites.size > 60) sprites.delete(sprites.keys().next().value); return c; }
const cardsIn = []; // {n, x, y, r, sink, vx, vy, mode}
let held = null, phase = 'idle', tm = 0, plan = null, queued = null, boil = 0, heat = 0, shake = 0, roll = 0;
const spot = (i) => ({ x: L.cx + (i ? 1 : -1) * L.rx * 0.36, y: L.cy - L.rx * 0.5 });
function drawCard(c) { const w = CW(), h = w * 1.24; g.save(); g.translate(c.x, c.y); g.rotate(c.r); g.drawImage(sprite(c.n), -w / 2, -h / 2, w, h); g.restore(); }

/* ---------- 넣고, 끓이고, 꺼내기 ---------- */
const hold = (n, x, y) => { const i = cardsIn.length; cardsIn.push({ n, x, y, r: 0, i, mode: 'float', t: 0 }); bloop(x); M.voice(n, 0.9, 0.05); drip(x, L.wy, 10, 1); if (!i) { held = n; mark(); waitT = 0; peek(n); } else { held = null; start(cardsIn[0].n, n); } };
/** 소반에서 고른 패를 솥으로 날린다. */
function toss(n, rect) {
  audio.ensure(); hideOut(); M.endParty(); M.whisper([]); waitT = 0; if (phase !== 'idle') { queued = { n, rect }; return; }
  const i = cardsIn.length + flying; if (i > 1) return; flying++; swish(); haptic(5); const q = spot(i), w = CW(), f = token(n, 'div'); f.classList.add('fly'); f.setAttribute('aria-hidden', 'true'); f.firstChild.getContext('2d').drawImage(print(n, EL.get(n).icon), 0, 0, 128, 128); document.body.append(f);
  const s = rect.width / 88, e = w / 88, a = `translate(${rect.left}px,${rect.top}px) scale(${s})`, b = `translate(${q.x - w / 2}px,${q.y - w * 0.62}px) scale(${e}) rotate(${i ? 4 : -4}deg)`, m = `translate(${(rect.left + q.x) / 2 - 44}px,${Math.min(rect.top, q.y) - 70}px) scale(${(s + e) / 2 * 1.12}) rotate(-9deg)`; f.style.transformOrigin = '0 0';
  const an = f.animate([{ transform: a }, { transform: m, offset: 0.55 }, { transform: b }], { duration: reduced() ? 1 : 300, easing: 'cubic-bezier(.3,.1,.4,1)' }); an.onfinish = () => { f.remove(); flying--; hold(n, q.x, q.y); }; if (!i) { held = n; mark(); }
}
let flying = 0;
/** 솥 위에 한 장이 떠 있을 때, 아직 못 만난 것이 김 속에 어른거린다. */
function peek(n) { const l = [...new Set((USES.get(n) || []).filter((u) => !found.has(u.c) && found.has(u.a) && found.has(u.b)).map((u) => u.c))]; M.whisper(l.slice(0, 5)); note(l.length ? `김 속에 무언가 어른거려요. ${n}에 한 장 더 넣어 주세요.` : spent(n) ? `${n}${by(n)}는 다 만들어 봤어요. 다른 패를 넣어 보세요.` : `${n}의 새 짝은 아직 없어요. 다른 패부터 만들어 보세요.`); }
let waitT = 0;
/** 한참 망설이면 짝이 되는 패가 소반에서 들썩인다. */
function nudge() { const l = (USES.get(held) || []).filter((u) => !found.has(u.c) && found.has(u.a) && found.has(u.b)).map((u) => (u.a === held ? u.b : u.a)); const t = l.length && old.get(l[Math.random() * l.length | 0]); if (!t?.isConnected) return; t.classList.remove('is-tip'); void t.offsetWidth; t.classList.add('is-tip'); t.scrollIntoView({ block: 'nearest', behavior: reduced() ? 'auto' : 'smooth' }); M.voice(t.dataset.name, 0.4); }
function start(a, b) {
  const c = RECIPE.get(pair(a, b)), isNew = c && !found.has(c); plan = { a, b, c, isNew, T: reduced() ? 0.12 : !c ? 0.5 : isNew ? (found.size > 60 ? 0.95 : 1.3) : 0.34 }; phase = 'sink'; tm = 0; roll = 0; M.whisper([]); for (const k of cardsIn) { k.mode = 'sink'; k.vy = -60; k.y0 = k.y; } note(''); mark();
  if (isNew) { found.add(c); state.found.push(c); fresh.add(c); save(); window.WonderLab?.record({ found: found.size, total: TOTAL }, (p, q) => q.found > p.found); }
}
function advance(dt) {
  tm += dt;
  if (phase === 'sink' && tm > 0.3) { plop(); for (let i = 0; i < 7; i++) puff(L.cx + (Math.random() - 0.5) * L.rx, L.wy, (Math.random() - 0.5) * 60, -70, 26 * L.u, 0.8); drip(L.cx, L.wy, 18, 1.5); cardsIn.length = 0; phase = 'cover'; tm = 0; lidTo(true, reduced() ? 0.02 : 0.2); }
  else if (phase === 'cover' && lid.t >= 1) { clang(0.85); haptic(14); jolt(5); phase = 'cook'; tm = 0; heat = 1; if (plan.isNew) hiss(1, 0.09); }
  else if (phase === 'cook') { const k = clamp(tm / plan.T), n = plan.c ? k : k * 0.5; if (!reduced()) { shake = n * (plan.isNew ? 10 : 3); M.sky.hush = plan.isNew ? k * 0.66 : 0; if (plan.isNew && (roll -= dt) < 0) { roll = lerp(0.19, 0.055, k); if (Math.random() < 0.5) M.kung(0, 0.35 + 0.5 * k); else M.deok(0, 0.35 + 0.5 * k); if (k > 0.5) { drip(L.cx, L.cy, 3, 1.2); haptic(4); } } if (Math.random() < dt * (14 + 60 * n)) { const s = Math.random() < 0.5 ? -1 : 1; puff(L.cx + s * L.rx * 0.98, L.cy + 6, s * (90 + 160 * n), -30 - 60 * Math.random(), 20 * L.u, 0.6, !plan.c && k > 0.4); } if (Math.random() < dt * 16 * n) audio.tone({ freq: 700 + Math.random() * 500, dur: 0.05, gain: 0.035 * n, type: 'triangle' }); } if (k >= 1) { shake = 0; phase = 'open'; tm = 0; lidTo(false, reduced() ? 0.02 : plan.isNew ? 1.05 : 0.36, plan.isNew); reveal(); } }
  else if (phase === 'open' && lid.t >= 1) { clang(plan.isNew ? 0.75 : 0.32); if (plan.isNew) { jolt(5); lid.wob = 1; } phase = 'idle'; heat = 0; if (queued) { const q = queued; queued = null; toss(q.n, q.rect); } }
}
let seq = 0;
function reveal() {
  const { a, b, c, isNew } = plan, x = L.cx, y = L.cy;
  M.sky.hush = 0;
  if (!c) { thud(); audio.tone({ freq: 233, slideTo: 116, type: 'sawtooth', dur: 0.42, gain: 0.08, cutoff: 900 }); haptic([20, 40, 20]); for (let i = 0; i < 16; i++) puff(x + (Math.random() - 0.5) * L.rx * 1.2, y - 5, (Math.random() - 0.5) * 120, -90 - Math.random() * 110, 46 * L.u, 1.3, true); if (!reduced()) M.soot(); [a, b].forEach((n, i) => cardsIn.push({ n, x: x + (i ? 40 : -40), y: y - 20, r: 0, mode: 'spit', t: 0, vx: (i ? 1 : -1) * (190 + Math.random() * 90) * L.u, vy: -560 * Math.max(L.u, 0.7), vr: (i ? 1 : -1) * 5 })); note(failLine(a, b)); return; }
  const m = isNew ? 26 : 9; for (let i = 0; i < m; i++) { const q = Math.random() * 6.28; puff(x + Math.cos(q) * L.rx * 0.6, y, Math.cos(q) * (isNew ? 230 : 90), -80 - Math.random() * (isNew ? 230 : 90), (isNew ? 52 : 34) * L.u, 1.2 + Math.random() * 0.6); }
  if (isNew) { audio.tone({ freq: 82, slideTo: 46, dur: 0.4, gain: 0.34 }); hiss(0.7, 0.14); haptic([12, 30, 26]); jolt(12); drip(x, y, 26, 2); } else pluck(SCALE[2 + (c.length % 4)], 0, 0.11);
  M.rise(c, isNew, HUE[EL.get(c).cat], () => { showOut(c, a, b, isNew); M.weather(c, isNew ? 1 : 0.5); if (!isNew) return; const k = seq++ % 3; [0, 2, 3, 5, 7].forEach((d, i) => pluck(SCALE[Math.min(7, d + (k === 1 && i < 4 ? 1 : 0))], 0.08 + i * 0.075, 0.12)); if (GOALS.includes(c)) setTimeout(jing, 420);
    if (GOALS.includes(c) || FEAST.includes(found.size)) fete = { t: 3.4, title: GOALS.includes(c) ? `${c}${jo(c, '을', '를')} 찾은 잔치` : `그림패 ${found.size}장 잔치` }; });
  if (isNew) { note(found.size === TOTAL ? `도감을 다 채웠어요. ${TOTAL}장을 모두 찾으셨어요.` : GOALS.includes(c) ? `목표 달성. ${c}${jo(c, '을', '를')} 찾았어요.` : ''); renderAll(); box.scrollTop = 0; } else note(`${c}${jo(c, '은', '는')} 이미 가진 패예요.`);
}
/** 모은 그림이 이만큼 되면 솥을 돌며 잔치를 연다. */
const FEAST = [7, 12, 20, 30, 45, 60, 80, 100, 130, 160, 200, 240, TOTAL]; let fete = null;
function feast(title) { hideOut(); if (reduced()) { note(`${title}예요.`); jing(); return; } M.party([...state.found].reverse().slice(0, 48), title); note('부엌을 두드려 장단을 맞춰 보세요.'); }
const jo = (w, a, b) => { const k = w.charCodeAt(w.length - 1) - 44032; return k >= 0 && k % 28 ? a : b; };
const by = (w) => { const k = (w.charCodeAt(w.length - 1) - 44032) % 28; return k > 0 && k !== 8 ? '으로' : '로'; };
const FAILS = ['둘은 안 섞이고 숯검댕이만 나왔어요.', '숯검댕이가 달아나요. 톡 눌러 보세요.', '검은 연기만 났어요.', '아직 어색한 사이인가 봐요.'];
function failLine(a, b) { if (Math.random() < 0.4) for (const x of Math.random() < 0.5 ? [a, b] : [b, a]) if ((USES.get(x) || []).some((u) => !found.has(u.c) && found.has(u.a) && found.has(u.b))) return `안 섞이네요. 하지만 ${x}에게는 아직 못 만난 짝이 있어요.`; return FAILS[Math.random() * FAILS.length | 0]; }

let noteT = 0; const note = (t) => { $('#note').textContent = t; clearTimeout(noteT); if (t) noteT = setTimeout(() => { if (!held) $('#note').textContent = ''; }, 6500); };
let sway = 0, quake = 0; const jolt = (v) => { if (!reduced()) { sway = Math.max(sway, v); quake = Math.max(quake, v * 0.6); } };
M.wire({ EL, jolt });

/* ---------- 나온 패 ---------- */
const out = $('#out'); let outName = null;
function place() { if (out.hidden) return; const w = out.offsetWidth, h = out.offsetHeight, fb = L.hole.y + L.hole.h; let x = 14, y; if (L.tall) { x = (innerWidth - w) / 2; y = L.sh - h - 16; } else if (L.low) y = 44; else if (fb + h + 96 < L.sh) { x = L.cx - w / 2; y = fb + 14; } else y = L.sh - h - (innerWidth <= 1180 ? 128 : 72); out.style.left = x + 'px'; out.style.top = y + 'px'; }
function showOut(n, a, b, isNew) { outName = n; $('#out-name').textContent = n; $('#out-from').textContent = `${a} + ${b}`; $('#out-desc').textContent = EL.get(n).desc; $('#out-seal').hidden = !isNew; $('#out-seal').textContent = GOALS.includes(n) ? '목표 달성' : '새로 찾음'; out.hidden = false; out.className = 'out'; place(); void out.offsetWidth; out.className = 'out is-in' + (isNew ? ' is-new' : ''); }
const hideOut = () => { out.hidden = true; outName = null; M.settle(); };
$('#out-x').onclick = hideOut; $('#out-use').onclick = () => { const n = outName, r = M.fig ? M.figRect() : out.getBoundingClientRect(); M.dropFig(); toss(n, r); };
function takeBack() { if (phase !== 'idle' || flying) return; if (cardsIn.some((c) => c.mode === 'float')) { cardsIn.length = 0; held = null; mark(); note(''); swish(); M.whisper([]); } else hideOut(); }
$('#b-pot').onclick = (e) => { if (!e.detail) takeBack(); }; // 손가락은 아래에서 따로 받는다

/* ---------- 소반 ---------- */
let cat = '전체', q = ''; const box = $('#cards');
function renderTabs() {
  const n = {}, all = {}; for (const d of EL.values()) all[d.cat] = (all[d.cat] || 0) + 1; for (const x of found) n[EL.get(x).cat] = (n[EL.get(x).cat] || 0) + 1; const t = $('#tabs'), sc = t.scrollLeft;
  const mk = (id, s) => { const b = document.createElement('button'), m = document.createElement('small'); b.type = 'button'; b.append(id, m); m.textContent = s; b.setAttribute('aria-pressed', String(cat === id)); b.onclick = () => { cat = id; renderTabs(); renderCards(); box.scrollTop = 0; }; return b; }, f = document.createElement('button'); f.type = 'button'; f.textContent = '찾기'; f.setAttribute('aria-expanded', String(!$('#find').hidden)); f.onclick = () => { const o = $('#find'); o.hidden = !o.hidden; if (o.hidden) { q = $('#q').value = ''; renderCards(); } else $('#q').focus(); renderTabs(); };
  t.replaceChildren(f, mk('전체', found.size), ...CATS.map((c) => mk(c.id, `${n[c.id] || 0}/${all[c.id]}`))); t.scrollLeft = sc;
}
const old = new Map();
function renderCards() {
  let l = [...state.found]; const s = $('#sort').value; if (s === 'new') l.reverse(); else if (s === 'abc') l.sort((a, b) => a.localeCompare(b, 'ko')); l = l.filter((n) => (cat === '전체' || EL.get(n).cat === cat) && (!q || n.includes(q)));
  if (!l.length) { const p = document.createElement('p'); p.className = 'none'; p.textContent = q ? `'${q}' 그림패는 아직 없어요.` : '이 분류에서는 아직 찾은 패가 없어요.'; box.replaceChildren(p); return; }
  $('#soban').classList.toggle('is-few', found.size <= 12);
  box.replaceChildren(...l.map((n) => { let b = old.get(n); if (!b) { b = token(n); bind(b, n); old.set(n, b); } const d = spent(n); b.classList.toggle('is-done', d); b.classList.toggle('is-new', fresh.has(n)); b.classList.toggle('is-held', held === n); b.setAttribute('aria-label', d ? `${n}, 더 만들 것이 없어요` : n); return b; }));
}
const mark = () => { for (const [n, b] of old) b.classList.toggle('is-held', held === n); };
function bind(b, n) {
  let s = null, ghost = null;
  const pos = (e) => { ghost.style.transform = `translate(${e.clientX - 44}px,${e.clientY - 60}px) rotate(-4deg)`; const near = Math.hypot(e.clientX - L.cx, e.clientY - L.cy) < L.rx * 1.5, c = near && held ? RECIPE.get(pair(held, n)) : null, w = !near ? 0 : c && !found.has(c) ? 1 : 0.28; if (w === 1 && warm < 1) { hiss(0.5, 0.1); M.voice(n, 0.7); haptic(10); } warm = w; };
  b.addEventListener('pointerdown', (e) => { if (e.button) return; s = { x: e.clientX, y: e.clientY, id: e.pointerId, touch: e.pointerType !== 'mouse' }; audio.ensure(); M.voice(n, 0.7); });
  b.addEventListener('pointermove', (e) => { if (ghost) { pos(e); return; } if (!s || e.pointerId !== s.id) return; const dx = e.clientX - s.x, dy = e.clientY - s.y; if (s.touch ? Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(dy) * 0.8 : Math.hypot(dx, dy) > 6) { try { b.setPointerCapture(e.pointerId); } catch { /* 무시 */ } ghost = token(n, 'div'); ghost.classList.add('fly'); document.body.append(ghost); pos(e); swish(); b.dataset.drag = 1; } });
  const end = (e, ok) => { s = null; warm = 0; if (!ghost) return; const r = ghost.getBoundingClientRect(); ghost.remove(); ghost = null; setTimeout(() => delete b.dataset.drag, 60); if (ok && e.clientX < L.sw && e.clientY < L.sh && !document.elementFromPoint(e.clientX, e.clientY)?.closest('.soban')) toss(n, { left: r.left, top: r.top, width: 88 }); };
  b.addEventListener('pointerup', (e) => end(e, true)); b.addEventListener('pointercancel', (e) => end(e, false));
  b.addEventListener('click', () => { if (!b.dataset.drag) { fresh.delete(n); b.classList.remove('is-new'); toss(n, b.getBoundingClientRect()); } });
}
$('#q').addEventListener('input', () => { q = $('#q').value.trim(); renderCards(); }); $('#sort').addEventListener('change', renderCards);

function renderTop() {
  $('#n-found').textContent = found.size; $('#n-all').textContent = TOTAL;
  $('#tags').replaceChildren(...GOALS.map((n) => { const li = document.createElement('li'), b = document.createElement('button'), s = document.createElement('span'), ok = found.has(n); li.className = 'tag' + (ok ? ' is-done' : '') + (n.length > 4 ? ' is-long' : ''); s.textContent = n; b.type = 'button'; if (ok) b.append(pic(n, 80)); b.append(s); b.setAttribute('aria-label', `목표 ${n}, ${ok ? '찾음' : '아직'}`); b.onclick = () => note(ok ? EL.get(n).desc : `${n}${jo(n, '을', '를')} 만들어 보세요. 목표 여덟 장 가운데 하나예요.`); li.append(b); return li; }));
}
const renderAll = () => { renderTop(); renderTabs(); renderCards(); };

/* ---------- 힌트 ---------- */
let ready = 0, tick = 0; const hb = $('#b-hint');
const hintPaint = () => { const s = Math.ceil((ready - Date.now()) / 1000); hb.textContent = s > 0 ? `힌트 ${s}` : '힌트'; hb.toggleAttribute('aria-disabled', s > 0); if (s > 0) hb.setAttribute('aria-disabled', 'true'); else clearInterval(tick); };
hb.onclick = () => {
  if (Date.now() < ready) { note('힌트는 조금 뒤에 다시 쓸 수 있어요.'); return; } const l = []; for (const [k, c] of RECIPE) { const [a, b] = k.split('+'); if (!found.has(c) && found.has(a) && found.has(b)) l.push([a, b]); }
  if (!l.length) { note(found.size === TOTAL ? '도감을 다 채웠어요.' : '지금 가진 패로 만들 수 있는 것은 다 찾았어요.'); return; }
  const [a, b] = l[Math.random() * l.length | 0]; note(a === b ? `${a} 두 장을 함께 넣어 보세요.` : `${a}${jo(a, '과', '와')} ${b}, 뭔가 나올 것 같아요.`); state.hints++; save(); cat = '전체'; q = $('#q').value = ''; renderTabs(); renderCards(); let first = null; for (const n of new Set([a, b])) { const t = old.get(n); t.classList.remove('is-tip'); void t.offsetWidth; t.classList.add('is-tip'); first ??= t; } first?.scrollIntoView({ block: 'nearest', behavior: reduced() ? 'auto' : 'smooth' }); audio.ensure(); pluck(SCALE[5], 0, 0.08); ready = Date.now() + COOL * 1000; clearInterval(tick); tick = setInterval(hintPaint, 1000); hintPaint();
};
audio.bindMute($('#b-mute'));

/* ---------- 도감 ---------- */
const book = $('#book'), pagesEl = $('#pages'); let pages = [], at = 0, picked = null, turning = false; const one = () => innerWidth <= 760;
function bind2() { const per = one() ? 12 : innerHeight <= 500 ? 8 : 16; pages = [{ k: 'goal' }]; for (const c of CATS) { const l = E.filter((e) => e[2] === c.id).map((e) => e[0]); for (let i = 0; i < l.length; i += per) pages.push({ k: c.id, l: l.slice(i, i + per), have: l.filter((n) => found.has(n)).length, all: l.length, per }); } pages.push({ k: 'end' }); if (!one() && pages.length % 2) pages.push({ k: 'blank' }); }
function pageEl(p, eager) { const pic = (n, px = 128) => { const c = pic0(n, px); if (eager) { seen.unobserve(c); if (!c.dataset.on) ask(c, n); } return c; };
  const d = document.createElement('div'); d.className = 'page'; if (!p || p.k === 'blank') return d; const h = document.createElement('h3'), sm = document.createElement('small'); d.append(h);
  if (p.k === 'goal') { h.append('목표 여덟 장', sm); sm.textContent = `${GOALS.filter((n) => found.has(n)).length} / ${GOALS.length}`; const u = document.createElement('ul'); u.className = 'goals'; for (const n of GOALS) { const li = document.createElement('li'), ok = found.has(n), t = document.createElement('small'); t.textContent = ok ? '찾음' : '아직'; li.append(ok ? pic(n, 100) : document.createElement('i'), n, t); u.append(li); } const x = document.createElement('p'); x.textContent = '하지 않아도 되는 도전이에요. 재료를 거슬러 올라가 보세요.'; d.append(u, x); return d; }
  if (p.k === 'end') { h.append('내 기록'); const b = document.createElement('p'), x = document.createElement('p'), y = document.createElement('p'), r = document.createElement('div'), s = document.createElement('button'), z = document.createElement('button'); b.className = 'big'; b.textContent = `${found.size} / ${TOTAL}`; x.textContent = `마지막으로 찾은 패는 ${ye(state.found[state.found.length - 1])}. 힌트는 ${state.hints}번 보았어요.`; y.textContent = '찾은 그림패는 이 기기에만 저장해요.'; r.className = 'k-row'; s.type = z.type = 'button'; s.className = z.className = 'k-btn'; s.textContent = '친구에게 보내기'; z.textContent = '처음부터 다시'; s.onclick = share; z.onclick = () => { $('#ask-n').textContent = found.size; $('#ask').showModal(); }; r.append(s, z); d.append(b, x, y, r); return d; }
  h.append(p.k, sm); sm.textContent = `${p.have} / ${p.all}`; const s = document.createElement('div'); s.className = 'slots'; if (p.per === 8) s.style.gridTemplateRows = 'repeat(2, 1fr)';
  for (const n of p.l) { const ok = found.has(n), b = document.createElement(ok ? 'button' : 'div'), t = document.createElement('span'); b.className = 'slot' + (ok ? '' : ' is-un'); if (ok) { b.type = 'button'; b.dataset.name = n; b.setAttribute('aria-pressed', String(picked === n)); t.textContent = n; b.append(pic(n), t); b.onclick = () => { picked = n; for (const x of $$('.slot', book)) if (x.dataset.name) x.setAttribute('aria-pressed', String(x.dataset.name === n)); info(); pluck(SCALE[n.length % 6], 0, 0.06); }; } else { t.textContent = '?'; b.setAttribute('role', 'img'); b.setAttribute('aria-label', '아직 찾지 못한 그림패'); b.append(document.createElement('i'), t); } s.append(b); } d.append(s); return d;
}
function info() {
  const i = $('#info'); if (!picked) { i.textContent = found.size === TOTAL ? '모든 그림패를 찾으셨어요.' : '그림패를 누르면 설명과 만든 방법이 나와요.'; return; } const d = EL.get(picked), b = document.createElement('b'), mk = (MAKES.get(picked) || []).filter((m) => found.has(m.a) && found.has(m.b)), left = new Set((USES.get(picked) || []).filter((u) => !found.has(u.c)).map((u) => u.c)).size; b.textContent = picked;
  i.replaceChildren(b, d.desc, document.createElement('br'), START.includes(picked) ? '처음부터 있던 패예요. ' : mk.length ? `만드는 법: ${mk.map((m) => `${m.a} + ${m.b}`).join(', ')}. ` : '', left ? `이 패로 만들 것이 ${left}가지 남았어요.` : '이 패로 만들 것은 다 찾았어요.');
}
function renderBook() { const o = one(); $('#book-in').classList.toggle('one', o); if (!o) at -= at % 2; pagesEl.replaceChildren(...(o ? [pageEl(pages[at])] : [pageEl(pages[at]), pageEl(pages[at + 1])])); $('#pg-no').textContent = `${at + 1} / ${pages.length}`; $('#pg-prev').disabled = at <= 0; $('#pg-next').disabled = at + (o ? 1 : 2) >= pages.length; info(); }
function turn(to) {
  const o = one(), st = o ? 1 : 2; to = clamp(to, 0, pages.length - st); if (!o) to -= to % 2; if (to === at || turning) return; const fwd = to > at, from = at; audio.noise({ dur: 0.28, gain: 0.12, freq: 1900, slideTo: 4200, q: 0.5 });
  if (reduced()) { at = to; renderBook(); return; }
  turning = true; const leaf = document.createElement('div'); leaf.className = 'leaf ' + (fwd ? 'leaf--n' : 'leaf--p'); const F = pageEl(pages[o ? (fwd ? from : to) : fwd ? from + 1 : from], true), B = o ? document.createElement('div') : pageEl(pages[fwd ? to : to + 1], true); B.classList.add('page', 'back'); leaf.append(F, B); at = to;
  if (o) { if (fwd) renderBook(); pagesEl.append(leaf); } else { renderBook(); const k = pagesEl.children; if (fwd) k[0].replaceWith(pageEl(pages[from])); else k[1].replaceWith(pageEl(pages[from + 1])); pagesEl.append(leaf); }
  let fin = 0; const done = () => { if (fin++) return; turning = false; renderBook(); }; leaf.onanimationend = done; setTimeout(done, 800);
}
$('#b-book').onclick = () => { audio.ensure(); takeBack(); bind2(); picked = null; const last = fresh.size ? [...fresh].pop() : null; if (last) { at = pages.findIndex((p) => p.l?.includes(last)); picked = last; } else at = clamp(at, 0, pages.length - 1); renderBook(); marks(); book.showModal(); audio.noise({ dur: 0.2, gain: 0.1, freq: 700 }); };
function marks() { $('#marks').replaceChildren(...CATS.map((c) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = c.id; b.style.setProperty('--c', HUE[c.id]); b.onclick = () => turn(pages.findIndex((p) => p.k === c.id)); return b; })); }
const stepB = () => (one() ? 1 : 2); $('#pg-prev').onclick = () => turn(at - stepB()); $('#pg-next').onclick = () => turn(at + stepB()); $('#book-x').onclick = () => book.close(); book.onclick = (e) => { if (e.target === book) book.close(); };
book.addEventListener('keydown', (e) => { if (e.key === 'ArrowRight') turn(at + stepB()); if (e.key === 'ArrowLeft') turn(at - stepB()); });
{ let s = null; pagesEl.addEventListener('pointerdown', (e) => { s = e.clientX; }); pagesEl.addEventListener('pointerup', (e) => { if (s !== null && Math.abs(e.clientX - s) > 50) turn(at + Math.sign(s - e.clientX) * stepB()); s = null; }); pagesEl.style.touchAction = 'pan-y'; }
function share() { const last = state.found[state.found.length - 1]; window.WonderLab?.share({ title: document.title, text: `한국식 조합 연금술: ${TOTAL}개 중 ${found.size}개 발견, 목표 ${GOALS.filter((n) => found.has(n)).length}/${GOALS.length} 달성! 최근 발견은 ${EL.get(last).icon} ${last}.`, url: location.href.split('#')[0] }); }
$('#ask').addEventListener('close', () => { if ($('#ask').returnValue !== 'ok') return; $('#ask').returnValue = ''; state = blank(); found = new Set(state.found); fresh.clear(); cardsIn.length = 0; held = null; fete = null; save(); hideOut(); M.endParty(); M.seat(state.found); renderAll(); bind2(); at = 0; picked = null; renderBook(); book.close(); note('물, 불, 흙, 바람부터 다시 시작해요.'); });
addEventListener('keydown', (e) => { if (e.key === 'Escape' && !book.open && !$('#ask').open) takeBack(); });

/* ---------- 부엌 만지기: 물은 튀고 돌고, 불은 살아나고, 그릇은 달그락거린다 ---------- */
const swing = Array.from({ length: 8 }, () => ({ a: 0, v: 0 })), drops = []; let stir = null, whirl = 0, stoke = 0, warm = 0, glowK = 0, lastSlosh = 0, overT = 0;
function drip(x, y, n, v) { if (reduced()) return; for (let i = 0; i < n && drops.length < 90; i++) { const a = -Math.PI * (0.16 + 0.68 * Math.random()), q = (110 + Math.random() * 190) * v * Math.max(L.u, 0.6); drops.push({ x: x + (Math.random() - 0.5) * 24, y, vx: Math.cos(a) * q * 0.8, vy: Math.sin(a) * q, t: 0, s: 1.6 + Math.random() * 3 }); } }
const inPot = (x, y, k = 1) => ((x - L.cx) / (L.rx * k)) ** 2 + ((y - L.cy) / (L.ry * 1.25 * k)) ** 2 < 1;
function touch(x, y, e) {
  audio.ensure(); if (M.ball) { M.cheer(x, y); return; }
  if (M.sootHit(x, y)) return; if (M.figHit(x, y)) { M.figHop(); return; }
  if (phase === 'idle' && cardsIn.some((c) => c.mode === 'float' && Math.abs(c.x - x) < CW() * 0.5 && Math.abs(c.y - y) < CW() * 0.62)) { takeBack(); return; }
  const h = L.hole; if (Math.abs(x - h.x) < h.w * 1.15 && y > h.y - h.h * 1.2) { stoke = Math.min(1.3, stoke + 0.45); whoosh(0.16 + stoke * 0.1); haptic(6); for (let i = 0; i < 16; i++) gold.push({ x: x + (Math.random() - 0.5) * h.w, y: h.y + h.h * 0.4, vx: (Math.random() - 0.5) * 190, vy: -190 - Math.random() * 330, t: 0, life: 0.6 + Math.random() * 0.6, s: 1.4 + Math.random() * 2, r: 9, c: ['#ffd98a', '#ff9a3c', '#fff1c4'][i % 3] }); if (stoke > 1.1 && overT <= 0) boilOver(); return; }
  const p = M.palHit(x, y); if (p) { M.palHop(p); M.voice(p.n, 1.1); haptic(6); return; }
  if (phase === 'idle' && inPot(x, y)) { bloop(x); haptic(5); drip(x, y, 14, 1.1); ripple(x, y); for (const c of cardsIn) c.y -= 14; if (e) stir = { id: e.pointerId, x, y }; return; }
  if (phase !== 'idle' && Math.hypot(x - L.cx, y - L.cy) < L.rx * 1.2) { clang(0.4); shake += 5; haptic(6); return; }
  if (Math.hypot(x - lid.x, (y - lid.y) * 0.8) < L.rx * 0.72 && x < L.cx - L.rx * 0.8) { clang(0.7); lid.wob = 1; haptic(8); return; }
  if (Math.abs(x - L.cx) < L.rx * 1.2 && y > L.cy - L.ry && y < L.cy + 110 * L.u) { audio.tone({ freq: 131, slideTo: 124, dur: 0.9, gain: 0.24, send: 0.2 }); audio.tone({ freq: 352, dur: 0.4, gain: 0.09 }); audio.noise({ dur: 0.04, gain: 0.12, freq: 900 }); drip(L.cx, L.cy, 9, 0.8); ripple(L.cx, L.wy); jolt(3); haptic(7); return; }
  const c = L.cups.findIndex((q) => Math.abs(x - q.x) < 44 * L.u + 6 && y > q.y - 64 * L.u && y < q.y + 14 * L.u); if (c >= 0) { swing[c].v += (Math.random() < 0.5 ? -1 : 1) * 9; const f = [784, 988, 523, 1175][c]; audio.tone({ freq: f, dur: 1.1, gain: 0.13, attack: 0.002, send: 0.4 }); audio.tone({ freq: f * 2.76, dur: 0.4, gain: 0.05, attack: 0.002 }); return; }
  const k = L.strs.findIndex((q) => Math.abs(x - q.x) < 26 * L.u + 8 && y > q.y && y < q.y + 118 * L.u); if (k >= 0) { swing[4 + k].v += x < L.strs[k].x ? 7 : -7; for (let i = 0; i < 5; i++) audio.noise({ at: audio.now + i * 0.045, dur: 0.03, gain: 0.08, band: 'highpass', freq: 3000 + Math.random() * 1500 }); return; }
  if (L.win && x > L.win.x - 12 && x < L.win.x + L.win.w + 12 && y > L.win.y - 12 && y < L.win.y + L.win.h + 12) { M.sky.night = !M.sky.night; knock(330); if (M.sky.night) { [0, 0.28].forEach((at) => audio.tone({ freq: 392, slideTo: 370, at: audio.now + 0.25 + at * 1.4, dur: 0.24, gain: 0.08, attack: 0.03, send: 0.6 })); } else [0, 0.16, 0.3].forEach((at, i) => audio.tone({ freq: [523, 659, 880][i], slideTo: [560, 700, 740][i], type: 'triangle', at: audio.now + 0.2 + at, dur: i === 2 ? 0.4 : 0.13, gain: 0.08, send: 0.3 })); return; }
  knock(); puff(x, y, 30, -20, 22, 0.7); puff(x, y, -30, -16, 18, 0.7); for (const q of M.pals) if (Math.abs(q.x - x) < 130) M.palHop(q, 0.5);
}
const rings = []; const ripple = (x, y) => { if (rings.length < 8) rings.push({ x: clamp(x, L.cx - L.wrx * 0.8, L.cx + L.wrx * 0.8), y: clamp(y, L.wy - L.wry * 0.6, L.wy + L.wry * 0.6), t: 0 }); };
function boilOver() { overT = 5; stoke = 1.3; hiss(1.6, 0.17); audio.tone({ freq: 930, slideTo: 1480, dur: 1.2, gain: 0.05, attack: 0.2, send: 0.4 }); jolt(6); lid.wob = 1; for (let i = 0; i < 34; i++) puff(L.cx + (Math.random() - 0.5) * L.rx * 1.9, L.cy, (Math.random() - 0.5) * 260, -90 - Math.random() * 210, (50 + Math.random() * 60) * Math.max(L.u, 0.6), 1.6 + Math.random()); if (!held) note('솥이 끓어 넘쳐요.'); }
addEventListener('pointerdown', (e) => { if (e.button || !e.isPrimary || document.querySelector('dialog[open]') || e.clientX > L.sw || e.clientY > L.sh || e.target.closest?.('button:not(.potbtn), a, input, select, .soban, .out, .wl-dock, .wl-drawer, .wl-intro')) return; touch(e.clientX, e.clientY, e); });
addEventListener('pointermove', (e) => {
  if (!stir || e.pointerId !== stir.id) return; const ax = (stir.x - L.cx) / L.wrx, ay = (stir.y - L.wy) / L.wry, bx = (e.clientX - L.cx) / L.wrx, by = (e.clientY - L.wy) / L.wry; let d = Math.atan2(by, bx) - Math.atan2(ay, ax); d = Math.atan2(Math.sin(d), Math.cos(d)); whirl = clamp(whirl + d * 1.5, -8, 8); const v = Math.hypot(e.clientX - stir.x, e.clientY - stir.y); stir.x = e.clientX; stir.y = e.clientY;
  if (performance.now() - lastSlosh > 110 && v > 3) { lastSlosh = performance.now(); audio.noise({ dur: 0.22, gain: 0.06 + Math.min(0.1, v * 0.004), freq: 480 + Math.abs(whirl) * 130, slideTo: 1000 + Math.random() * 500, q: 1.1, pan: clamp(bx, -1, 1) * 0.6 }); if (Math.random() < 0.6) bloop(e.clientX); ripple(e.clientX, e.clientY); drip(clamp(e.clientX, L.cx - L.wrx, L.cx + L.wrx), L.wy, 4, 0.8 + Math.abs(whirl) * 0.08); }
});
for (const t of ['pointerup', 'pointercancel']) addEventListener(t, () => { stir = null; });
/** 물을 젓는 나무 주걱 */
function paddle() { const x = clamp(stir.x, L.cx - L.wrx * 0.8, L.cx + L.wrx * 0.8), y = clamp(stir.y, L.wy - L.wry * 0.7, L.wy + L.wry * 0.7), z = Math.max(L.u, 0.62); g.save(); g.translate(x, y); g.rotate(0.3 + clamp((x - L.cx) / L.rx, -1, 1) * 0.3); g.fillStyle = '#9a6a3a'; g.strokeStyle = '#4a2c14'; g.lineWidth = 2; g.beginPath(); g.roundRect(-6 * z, -170 * z, 12 * z, 150 * z, 5 * z); g.fill(); g.stroke(); g.fillStyle = '#b07d47'; g.beginPath(); g.moveTo(-8 * z, -44 * z); g.quadraticCurveTo(-26 * z, -20 * z, -18 * z, 4 * z); g.lineTo(18 * z, 4 * z); g.quadraticCurveTo(26 * z, -20 * z, 8 * z, -44 * z); g.closePath(); g.fill(); g.stroke(); g.restore(); }
function wet(dt) {
  for (let i = rings.length - 1; i >= 0; i--) { const q = rings[i]; q.t += dt * 1.7; if (q.t > 1) { rings.splice(i, 1); continue; } g.save(); g.beginPath(); g.ellipse(L.cx, L.wy, L.wrx, L.wry, 0, 0, 7); g.clip(); for (const k of [1, 0.6]) { g.strokeStyle = `rgba(246,250,240,${0.85 * (1 - q.t) * k})`; g.lineWidth = 2.4; g.beginPath(); g.ellipse(q.x, q.y, L.wrx * 0.75 * q.t * k, L.wry * 0.75 * q.t * k, 0, 0, 7); g.stroke(); } g.restore(); }
  for (let i = drops.length - 1; i >= 0; i--) { const d = drops[i]; d.t += dt; d.vy += 1150 * Math.max(L.u, 0.6) * dt; d.x += d.vx * dt; d.y += d.vy * dt; if (d.t > 1.1 || (d.vy > 0 && d.y > L.cy + 90 * L.u)) { drops.splice(i, 1); continue; } g.fillStyle = 'rgba(214,236,238,.92)'; g.beginPath(); g.ellipse(d.x, d.y, d.s, d.s * (1 + Math.min(1, Math.abs(d.vy) / 500)), 0, 0, 7); g.fill(); }
}

/* ---------- 매 프레임 ---------- */
let crack = 1;
function render(_, dt, time) {
  if (innerWidth !== rw || innerHeight !== rh) resize(); g.clearRect(0, 0, L.w, L.h); const calm = reduced();
  if (phase !== 'idle') advance(dt); stoke = Math.max(0, stoke - dt * 0.3); overT -= dt; whirl = damp(whirl, 0, stir ? 1.2 : 0.75, dt); glowK = damp(glowK, warm, 9, dt); lid.wob = damp(lid.wob, 0, 4, dt); boil = damp(boil, phase === 'cook' ? 1 : Math.min(1.4, (held || flying ? 0.35 : 0) + stoke), 5, dt);
  if (fete && phase === 'idle' && !flying && !cardsIn.length && (fete.t -= dt) < 0) { const f = fete; fete = null; feast(f.title); } if (held && phase === 'idle' && !flying && (waitT += dt) > 6.5) { waitT = 0; nudge(); }
  if (quake > 0.2) { quake = damp(quake, 0, 7, dt); const a = `translate(${(Math.random() - 0.5) * quake * 2}px,${(Math.random() - 0.5) * quake * 2}px)`; room.style.transform = fx.style.transform = a; } else if (quake) { quake = 0; room.style.transform = fx.style.transform = ''; }
  for (const q of swing) { q.v += (-q.a * 60 - q.v * 2.6) * dt; q.a = clamp(q.a + q.v * dt, -0.7, 0.7); } g.save(); g.beginPath(); g.rect(0, 0, L.wide ? L.sw + 6 : L.w, L.sh); g.clip(); drawProps(g, L, swing); g.restore(); M.drawBack(g, time, dt); sway = damp(sway, 0, 1.6, dt); if (sway > 0.05) { $$('.tag').forEach((t, i) => { t.style.transform = `rotate(${Math.sin(time * 6 + i * 0.7) * sway * 0.55}deg)`; }); }
  if (audio.ctx && (crack -= dt) < 0) { crack = 0.08 + Math.random() * 0.5; audio.noise({ dur: 0.02 + Math.random() * 0.03, gain: 0.02 + Math.random() * 0.035, freq: 900 + Math.random() * 2600, q: 3, pan: -0.2 }); }
  g.save(); g.beginPath(); g.rect(0, 0, L.sw + 6, L.tall ? L.sh + 3 : L.h); g.clip(); drawFire(g, L, calm ? 0.4 : time, heat + stoke * 1.6); if (stoke > 0.03) { const h = L.hole, q = g.createRadialGradient(h.x, h.y, 0, h.x, h.y, L.rx * 2.4), k = Math.min(1, stoke); g.globalCompositeOperation = 'lighter'; q.addColorStop(0, `rgba(255,150,50,${0.6 * k})`); q.addColorStop(0.45, `rgba(255,110,30,${0.24 * k})`); q.addColorStop(1, 'rgba(255,80,10,0)'); g.fillStyle = q; g.fillRect(0, 0, L.w, L.h); } g.restore(); drawWater(g, L, calm ? 0 : time, dt, boil, whirl, Math.max(glowK * 0.8, phase === 'cook' && plan.isNew ? 1 : 0));
  if (!calm && Math.random() < dt * (3.2 + boil * 9) && (phase === 'idle' || phase === 'sink')) puff(L.cx + (Math.random() - 0.5) * L.rx * 1.3, L.wy - 4, 6, -38 - Math.random() * 26, (30 + Math.random() * 26) * L.u, 2.8);
  // 솥 안으로 가라앉는 패는 앞쪽 물가에서 가려진다
  g.save(); g.beginPath(); g.rect(0, 0, L.w, L.wy); g.ellipse(L.cx, L.wy, L.wrx, L.wry, 0, 0, Math.PI); g.clip();
  for (const c of cardsIn) if (c.mode !== 'spit') { c.t += dt; if (c.mode === 'float') { const s = spot(c.i); c.x = damp(c.x, s.x, 10, dt); c.y = damp(c.y, s.y + (calm ? 0 : Math.sin(time * 2.4 + c.i) * 6) + (Math.random() - 0.5) * glowK * 5, 10, dt); if (!c.i && Math.abs(whirl) > 0.4) c.x += Math.sin(time * whirl) * Math.abs(whirl) * 1.6; c.r = (c.i ? 0.07 : -0.07) + (calm ? 0 : Math.sin(time * 1.7) * 0.04); } else { c.vy += 3600 * L.u * dt; c.y += c.vy * dt; c.x = damp(c.x, L.cx + (c.i ? 0.2 : -0.2) * L.rx, 9, dt); c.r += (c.i ? 1 : -1) * dt * 1.4; } drawCard(c); } g.restore(); wet(dt); if (stir && phase === 'idle') paddle();
  if (lid.t < 1) { lid.t = Math.min(1, lid.t + dt / lid.T); const k = lid.t, e = lid.arc === 60 ? k * k : 1 - (1 - k) ** 2, f = lid.from, o = lid.to; lid.x = lerp(f.x, o.x, e); lid.y = lerp(f.y, o.y, e) - Math.sin(k * Math.PI) * lid.arc * L.u; lid.r = lerp(f.r, o.r + lid.spin, e); lid.s = lerp(f.s, o.s, e); } else if (phase === 'idle') { const q = rest(); Object.assign(lid, q); const w = calm ? 0 : lid.wob; lid.r += Math.sin(time * 34) * 0.05 * w; const f = calm ? 0 : M.air().float; if (f > 0.02) { lid.y -= f * (70 + 20 * Math.sin(time)) * L.u; lid.r += f * 0.3 * Math.sin(time * 0.7); } }
  if (phase === 'cook' && plan.isNew && !calm) leak(clamp(tm / plan.T), time);
  const j = phase === 'cook' ? shake : 0; drawLid(g, L, lid.x + (Math.random() - 0.5) * j * 0.6, lid.y - Math.random() * j, lid.r + (Math.random() - 0.5) * j * 0.006, lid.s);
  for (let i = cardsIn.length - 1; i >= 0; i--) { const c = cardsIn[i]; if (c.mode !== 'spit') continue; c.t += dt; c.vy += 1500 * Math.max(L.u, 0.7) * dt; c.x += c.vx * dt; c.y += c.vy * dt; c.r += c.vr * dt; if (c.t > 1.3 || c.y > L.sh + 90) { cardsIn.splice(i, 1); continue; } g.globalAlpha = clamp((1.3 - c.t) * 3); drawCard(c); g.globalAlpha = 1; }
  M.drawFront(g, time, dt); drawPuffs(g, dt);
}
/** 뚜껑 틈으로 새어 나오는 빛 */
function leak(k, t) { g.save(); g.globalCompositeOperation = 'lighter'; for (let i = 0; i < 13; i++) { const a = Math.PI * (0.02 + 0.96 * i / 12), l = L.rx * (0.5 + 1.5 * k * (0.6 + 0.4 * Math.sin(t * 9 + i * 2.3))), x = L.cx + Math.cos(a) * L.rx * 0.98, y = L.cy + Math.sin(a) * L.ry * 0.5, dx = Math.cos(a) * l, dy = -Math.sin(a) * l * 0.95 - l * 0.12, q = g.createLinearGradient(x, y, x + dx, y + dy); q.addColorStop(0, `rgba(255,224,140,${0.6 * k})`); q.addColorStop(1, 'rgba(255,190,80,0)'); g.fillStyle = q; g.beginPath(); g.moveTo(x - 5, y); g.lineTo(x + dx * 1.08 - 9, y + dy); g.lineTo(x + dx * 0.92 + 9, y + dy); g.lineTo(x + 5, y); g.fill(); } g.restore(); }
window.__lab = { get found() { return found.size; }, get phase() { return phase; }, get held() { return held; }, get busy() { return phase !== 'idle' || flying > 0; }, get L() { return L; }, get queue() { return want.length; }, get at() { return at; }, get turning() { return turning; }, get weather() { return M.live.weather; }, get ball() { return !!M.ball; }, get fig() { return M.fig?.n || null; }, get pals() { return M.pals.map((p) => p.n); }, get soots() { return M.soots.length; }, get whirl() { return whirl; }, get stoke() { return stoke; }, get night() { return M.sky.night; }, feast, call: M.weather, get pages() { return pages.length; }, puffs };
resize(); renderAll(); M.seat(state.found); if (found.size === START.length) setTimeout(() => { for (const n of ['물', '불']) old.get(n)?.classList.add('is-tip'); }, 900); note(found.size > START.length ? `다시 오셨네요. 그림패 ${found.size}장이 있어요.` : '그림패 두 장을 솥에 넣어 보세요. 솥을 저어도 돼요.');
document.fonts?.load('30px "Song Myung"', '물불흙바람').then(() => sprites.clear());
loop({ render });
// 틈날 때 가진 패를 미리 찍어 둔다
{ const idle = window.requestIdleCallback || ((f) => setTimeout(f, 60)), l = [...state.found], warm = () => { while (l.length && has(l[l.length - 1])) l.pop(); if (!l.length) return; if (phase === 'idle' && !book.open) { const n = l.pop(); print(n, EL.get(n).icon); } idle(warm, { timeout: 400 }); }; setTimeout(() => idle(warm), 1200); }
