import { $, $$, clamp, lerp, loop, fitCanvas, audio, reduced, rng, haptic, pointIn, savePNG } from '../lib/kit.js';
import { makeWorld } from './out.js';
const lab = window.WonderLab, KEY = 'wl-pixel-art', MAXF = 12;

/* ═════ 색판 ═════ 자리마다 역할이 같아 색판을 바꿔도 그림이 어울린다
   1 윤곽 2 진회색 3 연회색 4 흰색 5 갈색 6 빨강 7 주황 8 노랑 9 진초록 10 초록 11 연두 12 남색 13 파랑 14 하늘 15 보라 16 분홍 */
const PALS = [
  ['기본', '2a2333 6b6675 b9b3ba fff8ea 7a4632 d6423c ee8a3a f8d25a 24614f 3fa35c a6d75f 2c3f7c 3f7fd0 8fd0ec 7b4aa0 f29cb4'], ['노을', '2d1b36 6a4560 c49a9e ffeedb 6b2d3e c93a4b f0743f ffc65c 4e4a5e 8a7a6a d9b36c 40305e 7a4f8c d98fae 953f7e ff9f9a'],
  ['바다', '10223a 3e5f78 93b6bf f1fbf4 34505c c65b62 e39a72 efe0a2 0e5358 1f8f86 7fd1ae 163a70 2577b5 74c8e4 4b5aa8 c6a9d6'], ['액정', '17301f 345c37 7f9f3f c3d06a 17301f 345c37 7f9f3f c3d06a 17301f 345c37 7f9f3f 17301f 345c37 7f9f3f 345c37 7f9f3f']].map(([n, c]) => ({ n, c: c.split(' ').map((v) => '#' + v) }));

/* ═════ 시작 도안 ═════ */
const from = (rows) => { const a = new Uint8Array(256); rows.forEach((r, y) => [...r].forEach((c, x) => { if (c !== '.') a[y * 16 + x] = c === 'g' ? 16 : parseInt(c, 16); })); return a; };
const paintT = (fn) => { const a = new Uint8Array(256); fn((x, y, c) => { x = Math.round(x); y = Math.round(y); if (x >= 0 && y >= 0 && x < 16 && y < 16) a[y * 16 + x] = c; }, (cx, cy, rx, ry, c) => { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) if (((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1) a[y * 16 + x] = c; }); return a; };
const CAT = ['.........1....1.', '........171..171', '........17711771', '.11.....17777771', '171.....17177171', '171.....17177171', '171.....1477g741', '.17111111444444.', '.177777777111111', '..17767767777771', '..17767767777771', '..1777777777771.', '..1444447777771.'];
const legs = [[3, 6, 10, 12], [4, 5, 9, 13], [5, 4, 10, 11], [4, 6, 11, 12]];
const HEART = ['..1111....1111..', '.166661..166661.', '16g4666116666661', '16g4666666666661', '1666666666666651', '1666666666666651', '.16666666666651.', '..166666666651..', '...1666666651...', '....16666651....', '.....166651.....', '......1651......', '.......11.......'];
const TPL = [
  { n: '고양이', mv: 0, fps: 8, f: 4, d: (f) => paintT((p) => { const b = f % 2; from([...Array(b), ...CAT].map((r) => r || '')).forEach((c, i) => c && p(i % 16, (i / 16) | 0, c)); legs[f].forEach((x, k) => { for (let y = 13 + b; y < 16; y++) { p(x, y, k % 2 ? 7 : 6); } p(x + 1, 15, 1); p(x, 15, 4); }); }) },
  { n: '슬라임', mv: 1, fps: 8, f: 4, d: (f) => paintT((p, e) => { const s = [0, 1.4, 0, -1.2][f], ry = 5.6 - s, cy = 15.4 - ry, rx = 6.4 + s * 0.8; e(7.5, cy, rx + 0.6, ry + 0.4, 9); e(7.5, cy, rx - 0.5, ry - 0.7, 10); e(6.6, cy - 1, rx - 2.4, ry - 2.2, 11); for (const x of [5, 10]) { p(x, cy, 1); p(x, cy + 1, 1); } p(7, cy + 2, 1); p(8, cy + 2, 1); p(3.5, cy - ry * 0.35, 4); }) },
  { n: '유령', mv: 2, fps: 6, f: 4, d: (f) => paintT((p) => { for (let x = 2; x <= 13; x++) { const h = Math.abs(x - 7.5), top = Math.round(7 - Math.sqrt(Math.max(0, 36 - h * h))), end = 13 + ((x + f) % 4 < 2 ? 1 : 0); for (let y = top + 1; y <= end; y++) p(x, y, x === 2 || x === 13 || y === top + 1 || y === end ? 12 : x > 10 ? 14 : 4); } for (const x of [5, 9]) for (let y = 6; y < 9; y++) { p(x, y, 1); p(x + 1, y, 1); } p(4, 10, 16); p(11, 10, 16); p(7, 10, 1); p(8, 10, 1); }) },
  { n: '불꽃', mv: 3, fps: 10, f: 4, d: (f) => paintT((p) => { [[6, 13, 6], [7, 9.5, 4.6], [8, 6, 3.2], [4, 3, 1.8]].forEach(([c, h, w]) => { for (let y = 0; y < h; y++) { const t = y / h, sway = Math.sin(f * 1.571 + t * 4) * t * 2.2, half = w * Math.sin(Math.PI * Math.min(1, 0.28 + t * 0.72)) ** 0.9; for (let x = Math.ceil(7.5 + sway - half); x <= 7.5 + sway + half; x++) p(x, 14 - y, c); } }); for (let x = 3; x < 13; x++) p(x, 15, x % 3 ? 5 : 1); }) },
  { n: '동전', mv: 3, fps: 9, f: 6, d: (f) => paintT((p, e) => { const w = Math.abs(Math.cos((f * Math.PI) / 6)) * 6.4 + 0.6; e(7.5, 7.5, w + 0.6, 7.2, 5); e(7.5, 7.5, w - 0.4, 6.2, 8); if (w > 3) { e(7.5, 7.5, w - 1.7, 4.8, 7); e(7.2, 7.2, w - 2.4, 4, 8); for (let y = 5; y < 11; y++) { p(7, y, 7); if (w > 4) p(8, y, 7); } } p(7.5 - w * 0.6, 4, 4); }) },
  { n: '하트', mv: 1, fps: 6, f: 4, d: (f) => { const k = [1, 0.86, 1, 0.94][f], s = from(['', ...HEART]), a = new Uint8Array(256); for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const u = Math.round((x - 7.5) / k + 7.5), v = Math.round((y - 7.5) / k + 7.5); if (u >= 0 && v >= 0 && u < 16 && v < 16) a[y * 16 + x] = s[v * 16 + u]; } return a; } },
  { n: '빈 종이', mv: 0, fps: 8, f: 1, d: () => new Uint8Array(256) }];

/* ═════ 문서 ═════ */
let doc = null, cur = 0, color = 6, tool = 'pen', sym = 0, onion = true, all = true, undo = [], redo = [];
const copy = (d) => ({ ...d, pal: [...d.pal], frames: d.frames.map((f) => f.slice()) }), snap = () => ({ d: copy(doc), cur });
const push = (s = snap()) => { undo.push(s); if (undo.length > 80) undo.shift(); redo = []; };
const hist = (a, b) => { if (!a.length) return; b.push(snap()); const s = a.pop(); doc = s.d; cur = s.cur; sync(); [659, 523, 392].forEach((f, i) => audio.tone({ freq: f, type: 'triangle', at: audio.now + i * 0.045, dur: 0.05, gain: 0.07 })); };
const b64 = (a) => [...a].map((v) => v.toString(36).slice(-1)).join('');
let saveT = 0; const save = () => { clearTimeout(saveT); saveT = setTimeout(saveNow, 300); }, saveNow = () => { try { localStorage.setItem(KEY, JSON.stringify({ ...doc, bg, all, frames: doc.frames.map(b64) })); } catch { lab?.toast('저장 공간이 부족해 자동 저장하지 못했어요.', 2600); } };
function restore() { try { const d = JSON.parse(localStorage.getItem(KEY)); if (![16, 24, 32].includes(d.n) || d.pal.length !== 16) return null; bg = d.bg | 0; all = !!d.all; return { n: d.n, pal: d.pal, fps: d.fps || 8, mv: d.mv | 0, frames: d.frames.slice(0, MAXF).map((s) => Uint8Array.from({ length: d.n * d.n }, (_, i) => clamp(parseInt(s[i], 36) || 0, 0, 16))) }; } catch { return null; } }
const newDoc = (t) => ({ n: 16, pal: [...PALS[0].c], fps: t.fps, mv: t.mv, frames: Array.from({ length: t.f }, (_, f) => t.d(f)) });

const spr = (f, n = doc.n, pal = doc.pal, k = 1) => { const c = document.createElement('canvas'); c.width = c.height = n * k; const x = c.getContext('2d'); f.forEach((v, i) => { if (v) { x.fillStyle = pal[v - 1]; x.fillRect((i % n) * k, ((i / n) | 0) * k, k, k); } }); return c; };
let cache = [];

/* ═════ 그림판 ═════ */
const ed = $('#ed'), ex = ed.getContext('2d'), view = { z: 1, x: 0, y: 0 }, pops = new Map(); let ev = null, dirty = true, hover = null, ghost = null, key = null;
ev = fitCanvas(ed, { ctx: ex, onResize: () => { dirty = true; } });
const U = () => (ev.w / doc.n) * view.z, cell = (p) => ({ x: Math.floor((p.x - view.x) / U()), y: Math.floor((p.y - view.y) / U()) }), inn = (x, y) => x >= 0 && y >= 0 && x < doc.n && y < doc.n;
const mirrors = (x, y) => { const n = doc.n - 1, o = [[x, y]]; if (sym & 1) o.push([n - x, y]); if (sym & 2) o.push(...o.map(([a, b]) => [a, n - b])); return o; };
// ‘모두’가 켜져 있으면 다른 장면에도 함께 칠한다. 장면마다 몸이 한 칸쯤 들썩이므로 가장 잘 겹치는 자리를 찾아 맞춘다
let slip = []; const together = () => all && doc.frames.length > 1;
function findSlip() { const n = doc.n, b = doc.frames[cur]; slip = !together() ? [] : doc.frames.map((f, k) => { if (k === cur) return null; let best = [0, 0], top = -1; for (const [dx, dy] of [[0, 0], [0, 1], [0, -1], [1, 0], [-1, 0], [1, 1], [-1, 1], [1, -1], [-1, -1]]) { let m = 0; for (let y = 1; y < n - 1; y++) for (let x = 1; x < n - 1; x++) { const v = b[y * n + x]; if (v && f[(y + dy) * n + x + dx] === v) m++; } if (m > top) { top = m; best = [dx, dy]; } } return best; }); }
function dot(x, y, c) { const f = doc.frames[cur], n = doc.n; for (const [a, b] of mirrors(x, y)) if (inn(a, b)) { const i = b * n + a; if (f[i] !== c) { if (st.fly) toss(a, b, c || f[i], !c); f[i] = c; pops.set(i, 0); dirty = true; st.new++; } slip.forEach((s, k) => { if (s && inn(a + s[0], b + s[1])) doc.frames[k][(b + s[1]) * n + a + s[0]] = c; }); } }
const st = { new: 0, fly: false };
const line = (a, b, fn) => { let { x, y } = a; const dx = Math.abs(b.x - x), dy = -Math.abs(b.y - y), sx = x < b.x ? 1 : -1, sy = y < b.y ? 1 : -1; let e = dx + dy; for (let g = 0; g < 400; g++) { fn(x, y); if (x === b.x && y === b.y) break; const q = 2 * e; if (q >= dy) { e += dy; x += sx; } if (q <= dx) { e += dx; y += sy; } } };
const rect = (a, b, fn) => { const x0 = Math.min(a.x, b.x), x1 = Math.max(a.x, b.x), y0 = Math.min(a.y, b.y), y1 = Math.max(a.y, b.y); for (let x = x0; x <= x1; x++) { fn(x, y0); fn(x, y1); } for (let y = y0; y <= y1; y++) { fn(x0, y); fn(x1, y); } };
const oval = (a, b, fn) => { const cx = (a.x + b.x) / 2, cy = (a.y + b.y) / 2, rx = Math.abs(a.x - b.x) / 2 + 0.5, ry = Math.abs(a.y - b.y) / 2 + 0.5, on = (x, y) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1.0001; for (let y = Math.min(a.y, b.y); y <= Math.max(a.y, b.y); y++) for (let x = Math.min(a.x, b.x); x <= Math.max(a.x, b.x); x++) if (on(x, y) && !(on(x - 1, y) && on(x + 1, y) && on(x, y - 1) && on(x, y + 1))) fn(x, y); };
const SHAPES = { line, rect, oval };
function flood(x, y, c) {
  const n = doc.n, spread = (f, x0, y0, seen) => { const from = f[y0 * n + x0]; if (from === c) return 0; let q = [[x0, y0]], d = 0; f[y0 * n + x0] = c; seen?.(x0, y0, 0); while (q.length) { const nx = []; d++; for (const [u, v] of q) for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const s = u + i, t = v + j; if (inn(s, t) && f[t * n + s] === from) { f[t * n + s] = c; seen?.(s, t, d); nx.push([s, t]); } } q = nx; } return d; };
  const base = doc.frames[cur]; let max = 0; for (const [a, b] of mirrors(x, y)) { if (!inn(a, b)) continue; const from = base[b * n + a]; let k = 0; max = Math.max(max, spread(base, a, b, (s, t, d) => { pops.set(t * n + s, -d * 0.03); if (k++ % 3 === 0 && k < 70) toss(s, t, c, false, d * 0.03); })); slip.forEach((q, f) => { const u = q && a + q[0], v = q && b + q[1]; if (q && inn(u, v) && doc.frames[f][v * n + u] === from) spread(doc.frames[f], u, v); }); }
  dirty = true; if (max) { for (let i = 0; i <= Math.min(max, 12); i++) audio.tone({ freq: note(i), type: 'triangle', at: audio.now + i * 0.032, dur: 0.16, gain: 0.1, cutoff: 3600, send: 0.18 }); haptic([6, 20, 10]); }
}
// 칠하는 소리: 위쪽 칸일수록 높고, 조금씩 흩어진 나무 건반 소리
const note = (i) => 261.63 * 2 ** (([0, 2, 4, 7, 9][((i % 5) + 5) % 5] + 12 * Math.floor(i / 5)) / 12);
const tick = (y, c) => { if (!st.new) return; st.new = 0; const t = performance.now(); if (t - (st.t || 0) < 34) return; st.t = t; const j = 0.985 + Math.random() * 0.03; if (c) { audio.tone({ freq: note(Math.round((1 - y / doc.n) * 11)) * j, type: 'triangle', dur: 0.13, gain: 0.15, attack: 0.002, cutoff: 3800, send: 0.1 }); audio.tone({ freq: note(Math.round((1 - y / doc.n) * 11) + 10) * j, type: 'square', dur: 0.022, gain: 0.022, attack: 0.001 }); } else audio.noise({ dur: 0.06, freq: 700 * j + y * 20, gain: 0.16, q: 0.7 }); haptic(4); };
const ptrs = new Map(); let act = null;
function start(c) {
  if (tool === 'pick') { const v = inn(c.x, c.y) && doc.frames[cur][c.y * doc.n + c.x]; if (v) { pickColor(v); audio.tone({ freq: 900, dur: 0.06, gain: 0.08 }); } setTool('pen'); act = {}; return; }
  act = { from: snap(), a: c, l: c }; findSlip(); st.fly = tool === 'pen' || tool === 'rub'; if (tool === 'fill') { if (inn(c.x, c.y)) flood(c.x, c.y, color); } else if (tool === 'pen' || tool === 'rub') { dot(c.x, c.y, tool === 'pen' ? color : 0); tick(c.y, tool === 'pen'); } else if (tool !== 'move') ghost = { a: c, b: c };
}
function drag(c) {
  if (!act?.a || (c.x === act.l.x && c.y === act.l.y)) return; const n = doc.n; if (tool === 'pen' || tool === 'rub') { line(act.l, c, (x, y) => dot(x, y, tool === 'pen' ? color : 0)); tick(c.y, tool === 'pen'); }
  else if (tool === 'move') { const dx = c.x - act.a.x, dy = c.y - act.a.y; doc.frames.forEach((q, k) => { if (k !== cur && !together()) return; const o = act.from.d.frames[k]; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) q[y * n + x] = inn(x - dx, y - dy) ? o[(y - dy) * n + x - dx] : 0; }); audio.noise({ dur: 0.02, freq: 1800, gain: 0.06 }); } else if (ghost) { ghost.b = c; audio.noise({ dur: 0.012, freq: 2600, gain: 0.05 }); } act.l = c; dirty = true;
}
function finish(ok) { if (act?.from) { if (!ok) { doc = act.from.d; cur = act.from.cur; } else { if (ghost) { st.fly = true; SHAPES[tool](ghost.a, ghost.b, (x, y) => dot(x, y, color)); if (st.new) for (let i = 0; i < 4; i++) audio.tone({ freq: note(4 + i * 2), type: 'triangle', at: audio.now + i * 0.04, dur: 0.12, gain: 0.1, cutoff: 3600 }); st.new = 0; } if (doc.frames.some((f, k) => f.some((v, i) => v !== act.from.d.frames[k][i]))) { push(act.from); strokes++; } } ghost = null; sync(true); } act = null; }
ed.addEventListener('pointerdown', (e) => { audio.ensure(); ed.setPointerCapture(e.pointerId); const p = pointIn(ed, e); ptrs.set(e.pointerId, p); key = null; if (ptrs.size === 2) { finish(false); const [a, b] = [...ptrs.values()]; act = { pinch: Math.hypot(a.x - b.x, a.y - b.y), m: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 } }; } else if (ptrs.size === 1) start(cell(p)); });
ed.addEventListener('pointermove', (e) => { const p = pointIn(ed, e); hover = e.pointerType === 'mouse' ? cell(p) : null; dirty = true; if (!ptrs.has(e.pointerId)) return; ptrs.set(e.pointerId, p); if (act?.pinch && ptrs.size === 2) { const [a, b] = [...ptrs.values()], d = Math.hypot(a.x - b.x, a.y - b.y), m = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; view.x += m.x - act.m.x; view.y += m.y - act.m.y; zoom(d / act.pinch, m); act.pinch = d; act.m = m; } else drag(cell(p)); });
for (const n of ['pointerup', 'pointercancel']) ed.addEventListener(n, (e) => { if (!ptrs.delete(e.pointerId)) return; if (act?.pinch) { if (!ptrs.size) act = null; } else if (!ptrs.size) finish(n === 'pointerup'); }); ed.addEventListener('pointerleave', () => { hover = null; dirty = true; });
function zoom(k, p) { const z = clamp(view.z * k, 1, 6), r = z / view.z; view.x = clamp(p.x - (p.x - view.x) * r, ev.w * (1 - z), 0); view.y = clamp(p.y - (p.y - view.y) * r, ev.w * (1 - z), 0); view.z = z; dirty = true; }
ed.addEventListener('wheel', (e) => { e.preventDefault(); zoom(Math.exp(-e.deltaY * 0.0018), pointIn(ed, e)); }, { passive: false });

function draw(dt) {
  if (!dirty && !pops.size) return; dirty = false; const { w } = ev, n = doc.n, u = U(), f = doc.frames[cur], x = ex, X = (i) => Math.round((view.x + i * u) * ev.dpr) / ev.dpr, Y = (i) => Math.round((view.y + i * u) * ev.dpr) / ev.dpr;
  x.fillStyle = '#fffdf6'; x.fillRect(0, 0, w, w); x.fillStyle = '#efe8da'; for (let j = 0; j < n; j++) for (let i = j % 2; i < n; i += 2) x.fillRect(X(i), Y(j), X(i + 1) - X(i), Y(j + 1) - Y(j));
  const put = (fr, sub) => fr.forEach((v, i) => { if (!v) return; const a = i % n, b = (i / n) | 0; let g = 0; const p = sub ? undefined : pops.get(i); if (p != null) { if (p < 0) return; g = Math.sin(p * Math.PI) * u * (0.42 - p * 0.24); } x.fillStyle = doc.pal[v - 1]; x.fillRect(X(a) - g, Y(b) - g, X(a + 1) - X(a) + g * 2, Y(b + 1) - Y(b) + g * 2); });
  if (onion && doc.frames.length > 1) { x.globalAlpha = 0.2; put(doc.frames[(cur + doc.frames.length - 1) % doc.frames.length], true); x.globalAlpha = 1; }
  put(f); if (pops.size) dirty = true; for (const [i, t] of pops) { const q = t + (t < 0 ? dt : dt / 0.2); if (q >= 1 || reduced()) pops.delete(i); else pops.set(i, q); }
  if (u > 6) { x.strokeStyle = 'rgba(42,35,51,.13)'; x.lineWidth = 1; x.beginPath(); for (let i = 1; i < n; i++) { x.moveTo(X(i), 0); x.lineTo(X(i), w); x.moveTo(0, Y(i)); x.lineTo(w, Y(i)); } x.stroke(); x.strokeStyle = 'rgba(42,35,51,.3)'; x.beginPath(); for (let i = 8; i < n; i += 8) { x.moveTo(X(i), 0); x.lineTo(X(i), w); x.moveTo(0, Y(i)); x.lineTo(w, Y(i)); } x.stroke(); }
  x.strokeStyle = '#c9372f'; x.lineWidth = 2; x.setLineDash([7, 5]); x.beginPath(); if (sym & 1) { x.moveTo(X(n / 2), 0); x.lineTo(X(n / 2), w); } if (sym & 2) { x.moveTo(0, Y(n / 2)); x.lineTo(w, Y(n / 2)); } x.stroke(); x.setLineDash([]);
  if (ghost) { x.fillStyle = doc.pal[color - 1]; SHAPES[tool](ghost.a, ghost.b, (a, b) => mirrors(a, b).forEach(([i, j]) => inn(i, j) && x.fillRect(X(i), Y(j), X(i + 1) - X(i), Y(j + 1) - Y(j)))); }
  const h = key || (!act && hover); if (h && inn(h.x, h.y)) for (const [a, b] of mirrors(h.x, h.y)) { if (tool === 'pen' || tool === 'fill') { x.globalAlpha = 0.55; x.fillStyle = doc.pal[color - 1]; x.fillRect(X(a), Y(b), u, u); x.globalAlpha = 1; } x.strokeStyle = '#fff'; x.lineWidth = 4; x.strokeRect(X(a), Y(b), u, u); x.strokeStyle = '#2a2333'; x.lineWidth = 2; x.strokeRect(X(a), Y(b), u, u); }
}

/* ═════ 무대 ═════ 그린 그림이 바로 살아 움직인다 */
const sg = $('#stage'), sx = sg.getContext('2d'), BGS = ['들판', '밤거리', '바다 밑', '방 안'], MVS = ['걷기', '통통', '떠다니기', '제자리']; let bg = 0, scene = null, sw = 1, sh = 1; const hero = { x: 20, d: 1, y: 0, v: 0, t: 0, sq: 0 }, dust = [], lure = { x: 0, t: 0 }; let sk = 3, sn = 0;
function buildScene() {
  const r = rng(bg * 9 + 4), c = document.createElement('canvas'), x = c.getContext('2d'), W = (c.width = sw), H = (c.height = sh), g = H - 9, B = (q, a, b, w, h) => { x.fillStyle = q; x.fillRect(Math.round(a), Math.round(b), Math.round(w), Math.round(h)); };
  const sky = (cs) => { const h = g / cs.length; cs.forEach((q, i) => { B(q, 0, i * h, W, h + 1); if (i) for (let a = 0; a < W; a += 2) { B(q, a, i * h - 1, 1, 1); B(q, a + 1, i * h - 3, 1, 1); } }); };
  if (bg === 0) { sky(['#6fb7d6', '#8dcbe0', '#b2dfe4', '#d8efe0']); for (let i = 0; i < W / 34; i++) { const a = r() * W, b = 3 + r() * g * 0.4; B('#fff8ea', a, b, 16, 4); B('#fff8ea', a + 4, b - 2, 8, 2); B('#e3f0ee', a + 2, b + 4, 12, 1); } for (let a = 0; a < W; a++) { const h = 9 + Math.sin(a * 0.06) * 5 + Math.sin(a * 0.023 + 2) * 6; B('#8fc48a', a, g - h, 1, h); const k = 5 + Math.sin(a * 0.09 + 3) * 3; B('#62a866', a, g - k, 1, k); } B('#3f8a50', 0, g, W, 9); B('#7cc05c', 0, g, W, 2); for (let a = 0; a < W; a += 3) if (r() < 0.6) B(r() < 0.12 ? '#f8d25a' : '#7cc05c', a, g - 1, 1, 1); for (let i = 0; i < W / 5; i++) B('#357a48', r() * W, g + 3 + r() * 5, 2, 1); }
  if (bg === 1) { sky(['#1c1a3a', '#262350', '#3a2f68', '#5a4080']); for (let i = 0; i < W / 4; i++) B(r() < 0.3 ? '#ffe9b3' : '#8f86c8', r() * W, r() * g * 0.7, 1, 1); B('#fff0c0', W - 22, 5, 8, 8); B('#fff0c0', W - 23, 7, 10, 4); for (let a = -4; a < W;) { const w = 10 + r() * 14, h = g * (0.35 + r() * 0.4); B('#1a1733', a, g - h, w, h); for (let q = 3; q < h - 3; q += 4) for (let p = 2; p < w - 2; p += 4) if (r() < 0.45) B('#f8c85a', a + p, g - h + q, 2, 2); a += w + 1; } B('#2f2a4a', 0, g, W, 9); B('#4b4470', 0, g, W, 1); for (let a = 4; a < W; a += 16) B('#d8c878', a, g + 5, 8, 1); }
  if (bg === 2) { sky(['#3f9fc0', '#2f86b0', '#236c9c', '#1b5486']); for (let i = 0; i < 5; i++) for (let y = 0; y < g; y++) if (y % 2) B('#58b4cc', W * (i / 5) + y * 0.4, y, 3, 1); for (let i = 0; i < W / 12; i++) { const a = r() * W, h = 6 + r() * 14, q = r() < 0.5 ? '#2f8f6a' : '#c65b72'; for (let k = 0; k < h; k++) B(q, a + Math.sin(k * 0.6) * 1.6, g - k, 2, 1); } B('#d9c58a', 0, g, W, 9); B('#eedfa8', 0, g, W, 1); for (let i = 0; i < W / 6; i++) B('#b9a268', r() * W, g + 2 + r() * 6, 2, 1); }
  if (bg === 3) { B('#e8c9a0', 0, 0, W, g); for (let a = 0; a < W; a += 8) B('#dfbb8e', a, 0, 4, g); B('#fff6e2', W * 0.62, 5, 24, 19); B('#8ecbe0', W * 0.62 + 2, 7, 20, 15); B('#fff6e2', W * 0.62 + 11, 7, 2, 15); B('#7a4632', 8, 8, 14, 12); B('#6fb7a0', 10, 10, 10, 8); B('#f8d25a', 13, 12, 3, 3); B('#7a4632', 0, g - 3, W, 3); B('#a8683e', 0, g, W, 9); for (let y = g + 2; y < H; y += 3) B('#8c5430', 0, y, W, 1); }
  scene = c;
}
// 그림이 무대를 꽉 채우게 칸 크기를 고른다
function fitStage() { const w = sg.clientWidth, h = sg.clientHeight; if (!w || !doc) return; const k = clamp(Math.floor((h - 50) / (doc.n + 6)), 2, 4); if (sn === doc.n && sk === k && sw === Math.round(w / k) && sh === Math.round(h / k)) return; sn = doc.n; sk = k; sw = Math.round(w / k); sh = Math.round(h / k); sg.width = sw; sg.height = sh; buildScene(); }
new ResizeObserver(fitStage).observe(sg);
/* 칠한 점은 톡 튀어 무대의 그림에 가서 붙는다 */
const air = document.createElement('canvas'), ax = air.getContext('2d'), bits = []; air.className = 'air'; air.setAttribute('aria-hidden', 'true'); document.body.append(air);
const sizeAir = () => { const r = Math.min(devicePixelRatio || 1, 2); air.width = innerWidth * r; air.height = innerHeight * r; ax.setTransform(r, 0, 0, r, 0, 0); }; addEventListener('resize', sizeAir); sizeAir();
function toss(a, b, c, away, wait = 0) {
  const r = ed.getBoundingClientRect(), u = U(), x = r.left + view.x + (a + 0.5) * u, y = r.top + view.y + (b + 0.5) * u, q = doc.pal[c - 1]; lure.x = clamp((x - sg.getBoundingClientRect().left) / sg.clientWidth); lure.t = 1.6; if (reduced() || bits.length > 160) return;
  for (let i = 0; i < (away ? 5 : 3); i++) { const z = Math.random() * 6.283, v = 60 + Math.random() * 130; bits.push({ x, y, vx: Math.cos(z) * v, vy: Math.sin(z) * v - 90, s: u * (0.16 + Math.random() * 0.16), c: q, t: -wait, l: 0.36 + Math.random() * 0.2 }); }
  if (!away && sg.clientHeight) bits.push({ x, y, x0: x, y0: y, s: u * 0.8, c: q, t: -wait, l: 0.42 + Math.random() * 0.08, a, b });
}
function flyBits(dt) {
  if (!bits.length) return; ax.clearRect(0, 0, innerWidth, innerHeight); const r = sg.getBoundingClientRect(), bw = (r.width - sg.clientWidth) / 2;
  for (let i = bits.length - 1; i >= 0; i--) { const p = bits[i]; p.t += dt; if (p.t < 0) continue; const e = p.t / p.l; if (e >= 1) { bits.splice(i, 1); if (p.x0 != null) land(); continue; } let s = p.s; if (p.x0 != null) { const n = doc.n, tx = r.left + bw + (hero.x + (hero.d < 0 ? n - 1 - p.a : p.a) + 0.5) * sk, ty = r.top + bw + (sh - 6 - n - hero.y + p.b + 0.5) * sk, k = e * e * (3 - 2 * e); p.x = lerp(p.x0, tx, k); p.y = lerp(p.y0, ty, k) - Math.sin(e * Math.PI) * 26; s = lerp(p.s, sk, e) * (1 + Math.sin(e * Math.PI) * 0.4); } else { p.vy += 640 * dt; p.x += p.vx * dt; p.y += p.vy * dt; s *= 1 - e * 0.6; } ax.fillStyle = 'rgba(42,35,51,.85)'; ax.fillRect(p.x - s / 2 - 1.5, p.y - s / 2 - 1.5, s + 3, s + 3); ax.fillStyle = p.c; ax.fillRect(p.x - s / 2, p.y - s / 2, s, s); }
  if (!bits.length) ax.clearRect(0, 0, innerWidth, innerHeight);
}
let landT = 0; function land() { hero.sq = Math.max(hero.sq, 0.8); const t = performance.now(); if (t - landT > 260 && hero.y <= 0 && !reduced()) { hero.v = 44 + Math.random() * 12; } if (t - landT > 70) { landT = t; audio.tone({ freq: 1180 + Math.random() * 320, slideTo: 1700, type: 'sine', dur: 0.05, gain: 0.05, send: 0.2 }); } }
const hop = () => { if (hero.y <= 0.1) { hero.v = Math.sqrt(420 * clamp(sh - doc.n - 9, 7, 16)); const f = 300 * (0.92 + Math.random() * 0.2); audio.tone({ freq: f, slideTo: f * 2.4, type: 'square', dur: 0.13, gain: 0.05, cutoff: 4200 }); audio.tone({ freq: f * 3, type: 'triangle', at: audio.now + 0.1, dur: 0.1, gain: 0.06, send: 0.2 }); } };
function show(dt) {
  if (!scene || !cache.length) return; const h = hero, n = doc.n, x = sx, slow = reduced() ? 0 : 1; h.t += dt; const fi = slow || doc.mv !== 3 ? Math.floor(h.t * doc.fps) % cache.length : 0; x.imageSmoothingEnabled = false; x.drawImage(scene, 0, 0); const lim = sw; lure.t = Math.max(0, lure.t - dt);
  if (lure.t > 0 && slow) { const to = clamp(lure.x * sw - n / 2, 3, lim - n - 3), go = to - h.x; if (Math.abs(go) > 2) { h.d = Math.sign(go); h.x += h.d * Math.min(46 * dt, Math.abs(go)); } } // 칠하는 손 아래로 마중 나온다
  else if (doc.mv === 0) h.x += h.d * 17 * dt * slow; else if (doc.mv === 1) { h.x += h.d * 12 * dt * slow * (h.y > 0 ? 1.6 : 0); if (h.y <= 0 && slow && h.t % 0.7 < dt) h.v = 46; } else if (doc.mv === 2) h.x += h.d * 9 * dt * slow; else h.x += (lim / 2 - n / 2 - h.x) * Math.min(1, dt * 4);
  if (h.x < 3) { h.x = 3; h.d = 1; } if (h.x > lim - n - 3) { h.x = lim - n - 3; h.d = -1; } if (h.v || h.y > 0) { h.y += h.v * dt; h.v -= 210 * dt; if (h.y <= 0) { h.y = 0; h.v = 0; h.sq = 1; for (let i = 0; i < 6; i++) dust.push({ x: h.x + n / 2, y: sh - 9, vx: (i - 2.5) * 9, vy: -8 - Math.random() * 8, t: 0 }); } } h.sq = Math.max(0, h.sq - dt * 7);
  const lift = h.y + (doc.mv === 2 ? 5 + Math.sin(h.t * 2.2) * 3 : 0), py = Math.round(sh - 6 - n - lift), px = Math.round(h.x), q = Math.round(h.sq * 2), sd = clamp(1 - lift / 40, 0.3, 1); x.fillStyle = 'rgba(20,16,30,.28)'; x.fillRect(Math.round(px + n / 2 - n * 0.36 * sd), sh - 7, Math.round(n * 0.72 * sd), 2);
  x.save(); if (h.d < 0 && doc.mv !== 3) { x.translate(px * 2 + n, 0); x.scale(-1, 1); } x.drawImage(cache[fi], px - q, py + q, n + q * 2, n - q); x.restore();
  for (const d of dust) { d.t += dt; d.x += d.vx * dt; d.y += d.vy * dt; d.vy += 30 * dt; x.fillStyle = `rgba(255,250,235,${clamp(1 - d.t * 2)})`; x.fillRect(Math.round(d.x), Math.round(d.y), 1, 1); } while (dust.length && dust[0].t > 0.6) dust.shift();
  if (fi !== show.f) { show.f = fi; $$('#frames .fr').forEach((b, i) => b.classList.toggle('on', i === fi)); }
}
sg.addEventListener('pointerdown', () => { audio.ensure(); hop(); }); sg.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); audio.ensure(); hop(); } });

/* ═════ 조작부 ═════ */
const G = (s) => { const r = s.split('/'); return `<svg viewBox="0 0 ${r[0].length} ${r.length}" aria-hidden="true">${r.map((l, y) => [...l].map((c, x) => (c === '#' ? `<path fill="currentColor" d="M${x} ${y}h1.02v1.02h-1.02z"/>` : '')).join('')).join('')}</svg>`; };
const TOOLS = [['pen', '연필', 'B', '......##./.....####/....#.###/...#...#./..#...#../.#...#.../##..#..../####...../##.......'], ['rub', '지우개', 'E', '........./....####./...#...##/..#...###/.#...###./#######../#...##.../#####..../.........'], ['fill', '채우기', 'G', '...#...../..#.#..../.#...#.../#.....#../#########/.#######./..#####.#/...###..#/....#...#'], ['pick', '색 집기', 'I', '......##./.....####/...#####./....###../...#.##../..#...#../.#...#.../#...#..../###......'], ['line', '선', 'L', '........#/.......#./......#../.....#.../....#..../...#...../..#....../.#......./#........'], ['rect', '네모', 'R', '#########/#.......#/#.......#/#.......#/#.......#/#.......#/#.......#/#.......#/#########'], ['oval', '동그라미', 'O', '..#####../.#.....#./#.......#/#.......#/#.......#/#.......#/#.......#/.#.....#./..#####..'], ['move', '옮기기', 'V', '....#..../...###.../....#..../.#..#..#./#########/.#..#..#./....#..../...###.../....#....']];
const SYM = [['대칭 없음', '....#..../........./....#..../........./....#..../........./....#..../........./....#....'], ['좌우 대칭', '#...#...#/##..#..##/###.#.###/####.####/###.#.###/##..#..##/#...#...#/....#..../....#....'], ['상하 대칭', '.#######./..#####../...###.../....#..../#########/....#..../...###.../..#####../.#######.'], ['네 방향', '###.#.###/##..#..##/#...#...#/....#..../#########/....#..../#...#...#/##..#..##/###.#.###']];
const mk = (html, fn, a = {}) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'k-btn'; b.innerHTML = html; b.onclick = () => { audio.ensure(); fn(b); }; for (const k in a) b.setAttribute(k, a[k]); return b; };
const symB = mk('', () => { sym = (sym + 1) % 4; symUI(); dirty = true; }), symUI = () => { symB.innerHTML = `${G(SYM[sym][1])}<span>${SYM[sym][0]}</span>`; symB.setAttribute('aria-pressed', String(!!sym)); };
const undoB = mk(`${G('...#...../..##...../.######../#######.#/.#####..#/..##....#/...#...##/......##./....###..')}<span>되돌리기</span>`, () => hist(undo, redo), { title: 'Ctrl+Z' }), redoB = mk(`${G('.....#.../.....##../..######./#.#######/#..#####./#....##../##...#.../.##....../..###....')}<span>다시 하기</span>`, () => hist(redo, undo), { title: 'Ctrl+Shift+Z' });
$('#tools').append(...TOOLS.map(([k, n, h, i]) => mk(`${G(i)}<span>${n}</span>`, () => setTool(k), { 'data-t': k, title: h })), document.createElement('i'), symB, undoB, redoB); symB.classList.add('sym'); redoB.classList.add('redo'); symUI();
function setTool(t) { if (act?.from) finish(true); tool = t; $$('[data-t]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.t === t))); dirty = true; }
$('#sw').append(...PALS[0].c.map((_, i) => { const b = document.createElement('button'); b.type = 'button'; b.setAttribute('aria-label', `${i + 1}번 색`); b.onclick = () => { audio.ensure(); pickColor(i + 1); if (['rub', 'pick', 'move'].includes(tool)) setTool('pen'); audio.tone({ freq: 380 + i * 34, type: 'square', dur: 0.04, gain: 0.03 }); }; return b; }));
function pickColor(c) { color = c; $$('#sw button').forEach((b, i) => b.setAttribute('aria-pressed', String(i + 1 === c))); $('#mix').value = doc.pal[c - 1]; dirty = true; }
let mixing = false; $('#mix').oninput = (e) => { if (!mixing) { push(); mixing = true; } doc.pal[color - 1] = e.target.value; sync(true); }; $('#mix').onchange = () => { mixing = false; };
$('#all').onclick = () => { audio.ensure(); all = true; sync(); audio.noise({ dur: 0.02, freq: 2400, gain: 0.1 }); };
const drawer = (v) => { $('#drawer').classList.toggle('is-open', v); $('#more').setAttribute('aria-expanded', String(v)); if (v) $('#shut').focus(); }; $('#more').onclick = () => drawer(true); $('#shut').onclick = () => drawer(false);
const T0 = PALS[0].c; $('#tpl').append(...TPL.map((t) => { const b = document.createElement('button'); b.type = 'button'; b.append(spr(t.d(0), 16, T0), t.n); b.onclick = () => { audio.ensure(); push(); doc = newDoc(t); cur = 0; all = true; view.z = 1; view.x = view.y = 0; sync(); drawer(false); bloom(); lab?.toast('이전 그림은 되돌리기로 되살릴 수 있어요.', 2000); audio.tone({ freq: 520, slideTo: 880, type: 'square', dur: 0.1, gain: 0.04 }); }; return b; }));
$('#pals').append(...PALS.map((p) => mk(p.n, () => { push(); doc.pal = [...p.c]; sync(); })));
$('#sizes').append(...[16, 24, 32].map((n) => mk(`${n}×${n}`, () => { if (n === doc.n) return; push(); const o = doc.n, d = Math.floor((n - o) / 2), dy = n - o; doc.frames = doc.frames.map((f) => { const a = new Uint8Array(n * n); f.forEach((v, i) => { const x = (i % o) + d, y = ((i / o) | 0) + (dy > 0 ? dy : Math.floor(dy / 2)); if (v && x >= 0 && y >= 0 && x < n && y < n) a[y * n + x] = v; }); return a; }); doc.n = n; view.z = 1; view.x = view.y = 0; sync(); }, { 'data-n': n })));
$('#add').onclick = () => { audio.ensure(); if (doc.frames.length >= MAXF) return lab?.toast(`장면은 ${MAXF}장까지 그릴 수 있어요.`, 1800); push(); all = false; doc.frames.splice(cur + 1, 0, doc.frames[cur].slice()); cur++; sync(); audio.tone({ freq: 392, slideTo: 784, type: 'triangle', dur: 0.12, gain: 0.1 }); };
$('#del').onclick = () => { push(); if (doc.frames.length > 1) { doc.frames.splice(cur, 1); cur = Math.min(cur, doc.frames.length - 1); } else doc.frames[0].fill(0); sync(); };
$('#onion').onclick = () => { onion = !onion; $('#onion').setAttribute('aria-pressed', String(onion)); dirty = true; }; $('#fps').onclick = () => { const f = [4, 6, 8, 10, 12, 15]; doc.fps = f[(f.indexOf(doc.fps) + 1) % f.length]; sync(true); };
$('#bg').onclick = () => { bg = (bg + 1) % 4; buildScene(); sync(true); }; $('#mv').onclick = () => { doc.mv = (doc.mv + 1) % 4; sync(true); }; audio.bindMute($('#mute'));
function sync(light) {
  cache = doc.frames.map((f) => spr(f)); dirty = true; if (!light) pops.clear(); undoB.disabled = !undo.length; redoB.disabled = !redo.length; $('#fps').textContent = `1초 ${doc.fps}장`; $('#bg').textContent = `배경: ${BGS[bg]}`; $('#mv').textContent = MVS[doc.mv];
  $$('#sw button').forEach((b, i) => { b.style.background = doc.pal[i]; }); $$('[data-n]').forEach((b) => b.setAttribute('aria-pressed', String(+b.dataset.n === doc.n))); $$('#pals button').forEach((b, i) => b.setAttribute('aria-pressed', String(PALS[i].c.join() === doc.pal.join())));
  $('#all').hidden = doc.frames.length < 2; $('#all').setAttribute('aria-pressed', String(together())); fitStage();
  const box = $('#frames'); while (box.children.length > doc.frames.length) box.lastChild.remove(); while (box.children.length < doc.frames.length) { const i = box.children.length, b = document.createElement('button'); b.type = 'button'; b.className = 'fr'; b.setAttribute('aria-label', `${i + 1}번 장면`); b.innerHTML = `<canvas></canvas><span>${i + 1}</span>`; b.onclick = () => { cur = i; all = false; sync(); audio.ensure(); audio.noise({ dur: 0.02, freq: 2400, gain: 0.1 }); }; box.append(b); }
  [...box.children].forEach((b, i) => { b.setAttribute('aria-pressed', String(i === cur && !together())); const c = b.firstChild; c.width = c.height = doc.n; c.getContext('2d').drawImage(cache[i], 0, 0); }); if (!light) box.children[cur].scrollIntoView({ block: 'nearest', inline: 'nearest' }); if (!mixing) pickColor(color); save();
}
window.addEventListener('keydown', (e) => {
  const k = e.key.toLowerCase(); if (world.S.on) { if (k === 'escape') goHome(); else if ([' ', 'enter', 'arrowup'].includes(k) && e.target.tagName !== 'BUTTON') { e.preventDefault(); if (!e.repeat) { audio.ensure(); world.hop(); } } return; } if (k === 'escape') return drawer(false); if ((e.ctrlKey || e.metaKey) && (k === 'z' || k === 'y')) { e.preventDefault(); return k === 'y' || e.shiftKey ? hist(redo, undo) : hist(undo, redo); } if (e.ctrlKey || e.metaKey || e.altKey || e.target.tagName === 'INPUT') return;
  const t = TOOLS.find((q) => q[2].toLowerCase() === k); if (t) return setTool(t[0]); if (k === ',' || k === '.') { all = false; cur = (cur + (k === '.' ? 1 : doc.frames.length - 1)) % doc.frames.length; return sync(); } if (document.activeElement !== ed) return;
  const d = { arrowleft: [-1, 0], arrowright: [1, 0], arrowup: [0, -1], arrowdown: [0, 1] }[k]; if (d) { e.preventDefault(); key ||= { x: doc.n >> 1, y: doc.n >> 1 }; key = { x: clamp(key.x + d[0], 0, doc.n - 1), y: clamp(key.y + d[1], 0, doc.n - 1) }; if (act?.a) drag(key); dirty = true; }
  if (k === ' ' || k === 'enter') { e.preventDefault(); audio.ensure(); key ||= { x: doc.n >> 1, y: doc.n >> 1 }; if (SHAPES[tool] || tool === 'move') { act?.a ? finish(true) : start(key); } else { start(key); finish(true); } }
});

/* ═════ 놀러 나가기 ═════ */
let strokes = 0; const PALS_IN = TPL.slice(1, 6), sprs = new Map(); // 함께 갈 친구: 슬라임, 유령, 불꽃, 동전, 하트
const ORDER = [0, 1, 3, 4, 2].map((i) => PALS_IN[i]);
const world = makeWorld({
  root: $('#world'), cv: $('#wcv'), tag: $('#wtag'), pips: $('#pips'), names: ORDER.map((t) => t.n),
  sprites: (i) => { if (!sprs.has(i)) sprs.set(i, { frames: Array.from({ length: ORDER[i].f }, (_, f) => spr(ORDER[i].d(f), 16, T0)), fps: ORDER[i].fps }); return sprs.get(i); },
  source: () => ({ n: doc.n, fps: doc.fps, frames: cache[0] && doc.frames.some((f) => f.some(Boolean)) ? cache : [spr(TPL[0].d(0), 16, T0)], cell: (a, b) => { const r = ed.getBoundingClientRect(), u = r.width / doc.n; return [r.left + a * u, r.top + b * u, u]; } })
});
const goOut = () => { audio.ensure(); if (act?.from) finish(true); world.open(bg); $('#wcv').focus({ preventScroll: true }); $('#out').classList.remove('is-ready'); strokes = -99; }, goHome = () => { world.close(); $('#out').focus({ preventScroll: true }); };
$('#out').onclick = goOut; $('#home').onclick = () => { audio.ensure(); goHome(); }; $('#wcv').addEventListener('pointerdown', (e) => { e.preventDefault(); audio.ensure(); world.hop(); });
/* 도안을 열면 점이 한 칸씩 피어나며 그려진다 */
const bloom = () => { if (reduced()) return; const n = doc.n; doc.frames[cur].forEach((v, i) => { if (v) pops.set(i, -((n - ((i / n) | 0)) * 0.034 + (i % n) * 0.012 + Math.random() * 0.05)); }); dirty = true; };

/* ═════ 저장 ═════ */
function gif(k = Math.floor(384 / doc.n)) {
  const W = doc.n * k, out = [], w = (...b) => out.push(...b), s16 = (v) => w(v & 255, v >> 8); w(...[...'GIF89a'].map((c) => c.charCodeAt(0))); s16(W); s16(W); w(0xf4, 0, 0); for (let i = 0; i < 32; i++) { const c = i && i < 17 ? parseInt(doc.pal[i - 1].slice(1), 16) : 0xffffff; w(c >> 16, (c >> 8) & 255, c & 255); } w(0x21, 0xff, 11, ...[...'NETSCAPE2.0'].map((c) => c.charCodeAt(0)), 3, 1, 0, 0, 0);
  for (const f of doc.frames) {
    w(0x21, 0xf9, 4, 0x09); s16(Math.round(100 / doc.fps)); w(0, 0, 0x2c, 0, 0, 0, 0); s16(W); s16(W); w(0, 5); const by = []; let acc = 0, nb = 0, size = 6, next = 34, dict = new Map(); const emit = (c) => { acc |= c << nb; nb += size; while (nb >= 8) { by.push(acc & 255); acc >>>= 8; nb -= 8; } }; emit(32); let p = -1;
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) { const c = f[((y / k) | 0) * doc.n + ((x / k) | 0)]; if (p < 0) { p = c; continue; } const q = p * 32 + c, h = dict.get(q); if (h != null) { p = h; continue; } emit(p); if (next < 4096) { dict.set(q, next); if (next === 1 << size && size < 12) size++; next++; } else { emit(32); dict = new Map(); next = 34; size = 6; } p = c; }
    emit(p); emit(33); if (nb) by.push(acc & 255); for (let i = 0; i < by.length; i += 255) { const s = by.slice(i, i + 255); w(s.length, ...s); } w(0);
  } w(0x3b); return new Blob([new Uint8Array(out)], { type: 'image/gif' });
}
const sheet = () => { const n = doc.n, c = document.createElement('canvas'); c.width = n * doc.frames.length; c.height = n; cache.forEach((s, i) => c.getContext('2d').drawImage(s, i * n, 0)); return c; };
$('#gif').onclick = () => { const u = URL.createObjectURL(gif()), a = document.createElement('a'); a.href = u; a.download = 'pixel-art.gif'; a.click(); setTimeout(() => URL.revokeObjectURL(u), 4000); lab?.toast('GIF로 저장했어요.', 1600); };
$('#sheet').onclick = () => { savePNG(sheet(), 'pixel-sheet.png'); lab?.toast(`${doc.frames.length}장을 원래 크기로 한 줄에 이어 저장했어요.`, 2200); }; $('#png').onclick = () => savePNG(spr(doc.frames[cur], doc.n, doc.pal, Math.floor(512 / doc.n)), 'pixel-art.png');

doc = restore() || newDoc(TPL[0]); setTool('pen'); sync(); bloom(); addEventListener('pagehide', saveNow);
loop({ render(_, dt) { if (world.S.on && world.S.phase === 'run') { world.frame(dt); return; } draw(dt); show(dt); flyBits(dt); if (strokes >= 6) $('#out').classList.add('is-ready'); world.frame(dt); } });
window.__lab = { gif, sheet, hop, saveNow, world, goOut, get doc() { return doc; }, get s() { return { n: doc.n, cur, all, frames: doc.frames.length, color, tool, sym, undo: undo.length, redo: redo.length, hero: { ...hero }, filled: doc.frames[cur].filter(Boolean).length, z: view.z }; }, at: (x, y) => doc.frames[cur][y * doc.n + x], xy: (x, y) => { const r = ed.getBoundingClientRect(), u = r.width / doc.n; return [r.x + (x + 0.5) * u, r.y + (y + 0.5) * u]; } };
