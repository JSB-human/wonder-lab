import { $, $$, clamp, lerp, damp, loop, audio, reduced, haptic, rng, savePNG } from '../lib/kit.js';
import { DESIGNS, GLASS, A, inside, seedOf } from './designs.js';
import { cells, centroid } from './cells.js';
import { makeRoom } from './render.js';

const cv = $('#gl'); let room = null; try { room = makeRoom(cv); } catch (e) { console.warn(e); } if (!room) WonderLab.toast('이 기기에서는 WebGL2를 쓸 수 없어 창을 그리지 못해요.', 6000);
const S = { seeds: [], tool: 'move', color: 8, hour: 9.2, to: null, day: false, design: 0, sel: -1, drag: null, dirty: true, t: 0 }, undo = [], V = { S: 1, hor: 1, D: 3.1, hc: .72, y: .20, W: 1, H: 1, dpr: 1 }, MAX = 260;
const rnd = rng(77), keep = () => { undo.push(pack()); if (undo.length > 40) undo.shift(); };
function resize() { const W = innerWidth, H = innerHeight, m = W < 860, d = Math.min(devicePixelRatio || 1, m ? 2 : 1.5); Object.assign(V, { W, H, dpr: d }); const foot = m ? $('.tools').offsetTop : H, top = m ? ($('.designs').offsetTop + 50) : 40; V.S = m ? Math.min(W * .86, (foot - top - 74) / (A + V.y)) : Math.min((H * .80 - top) / (A + V.y), (W - 560) / 1.02); if (W >= 600 && W <= 1000 && H <= 500) V.S = Math.min((H * .72 - 10) / (A + V.y), (W - 330) * .9); V.hor = (W >= 600 && W <= 1000 && H <= 500 ? 10 : top) + (A + V.y + .035 - V.hc) * V.S; cv.width = Math.round(W * d); cv.height = Math.round(H * d); room?.resize(cv.width, cv.height, V.S * d); S.dirty = true; }
addEventListener('resize', resize);
const toWin = (x, y) => [(x - V.W / 2) / V.S, V.hc - (y - V.hor) / V.S - V.y], toScreen = (x, y) => [V.W / 2 + x * V.S, V.hor + (V.hc - y - V.y) * V.S];

/* ---------- 도안 ---------- */
function morph(next) { const old = S.seeds; S.seeds = next.map((n, i) => { const o = old[i % (old.length || 1)]; return { ...n, tx: n.x, ty: n.y, tc: n.c, ...(o ? { x: o.x + (i >= old.length ? (rnd() - .5) * .02 : 0), y: o.y + (i >= old.length ? (rnd() - .5) * .02 : 0), c: o.c.slice() } : {}) }; }); S.sel = -1; S.dirty = true; }
function setDesign(i, quick) { S.design = i; const n = DESIGNS[i][1](11 + Math.floor(rnd() * (i === 4 ? 900 : 1))); if (quick) { S.seeds = n; S.dirty = true; } else { morph(n); chord(i); } $$('#designs button').forEach((b, j) => b.setAttribute('aria-pressed', String(i === j))); }
DESIGNS.forEach(([n], i) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = n; b.onclick = () => { audio.ensure(); keep(); setDesign(i); }; $('#designs').append(b); });
GLASS.forEach(([n, c], i) => { const b = document.createElement('button'), d = document.createElement('i'); b.type = 'button'; d.style.setProperty('--c', c); b.append(d); b.title = n; b.setAttribute('aria-label', n); b.setAttribute('aria-pressed', String(i === S.color)); b.onclick = () => { audio.ensure(); S.color = i; $$('#glass button').forEach((q) => q.setAttribute('aria-pressed', String(q === b))); if (S.sel >= 0 && S.tool === 'move') { keep(); paint(S.sel); } else setTool('paint'); note(i); }; $('#glass').append(b); });
function setTool(t) { S.tool = t; $$('[data-tool]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.tool === t))); $('#hint').textContent = { move: '유리 조각을 끌어 보세요. 바닥을 끌면 해가 움직입니다.', split: '조각을 누르면 둘로 갈라집니다.', paint: '색을 고르고 조각 위를 문질러 보세요.', join: '조각을 누르면 빠지고 이웃이 그 자리를 메웁니다.' }[t]; }
$$('[data-tool]').forEach((b) => { b.onclick = () => setTool(b.dataset.tool); });

/* ---------- 소리: 색마다 다른 오르간 관 ---------- */
const HZ = [196, 220, 261.6, 293.7, 329.6, 392, 440, 523.3, 587.3, 659.3, 784, 880];
function note(i, g = .035, d = 0, len = 1.6) { if (!audio.ctx) return; const f = HZ[i % 12], at = audio.now + d; for (const [k, v] of [[1, 1], [2, .45], [3, .2], [4, .12]]) audio.tone({ freq: f * k, dur: len, gain: g * v, attack: .07, at, send: .8 }); }
const chord = (i) => [[0, 3, 5], [2, 4, 7], [1, 4, 6], [0, 2, 5], [3, 5, 8]][i % 5].forEach((n, k) => note(n, .03, k * .14, 3)); const clink = (g = .05) => { const f = 2100 + Math.random() * 1900; audio.tone({ freq: f, dur: .22, gain: g, attack: .001, send: .5 }); audio.tone({ freq: f * 1.51, dur: .14, gain: g * .5, attack: .001, send: .5 }); };

/* ---------- 손질 ---------- */
const nearest = (x, y) => { let b = 9, i = -1; S.seeds.forEach((s, k) => { const d = (s.x - x) ** 2 + (s.y - y) ** 2; if (d < b) { b = d; i = k; } }); return i; }, settle = () => { for (const s of S.seeds) if (s.tx !== undefined) { s.x = s.tx; s.y = s.ty; s.c = s.tc; delete s.tx; } };
function paint(i) { const s = S.seeds[i], n = seedOf(0, 0, GLASS[S.color][1], rnd); s.tx ??= s.x; s.ty ??= s.y; s.tc = n.c; s.hue = S.color; S.dirty = true; }
function split(i) { if (S.seeds.length >= MAX) return WonderLab.toast(`조각은 ${MAX}개까지 만들 수 있어요.`); const s = S.seeds[i], p = s.poly, [cx, cy, a] = centroid(p); if (a < .00035) return WonderLab.toast('더 쪼개기엔 너무 작아요.'); let L = 0, d = [1, 0]; for (const q of p) for (const w of p) { const l = Math.hypot(q[0] - w[0], q[1] - w[1]); if (l > L) { L = l; d = [(q[0] - w[0]) / l, (q[1] - w[1]) / l]; } } const k = L * .23, r = s.c; const mk = (z) => ({ x: s.x + (cx - s.x) * .1, y: s.y + z * .001, c: r.slice(), tx: cx + d[0] * k * z, ty: cy + d[1] * k * z, tc: r.map((v) => clamp(v * (1 + z * .10))) }); S.seeds.splice(i, 1, mk(1), mk(-1)); S.seeds.forEach((q) => { q.nb = null; }); S.dirty = true; clink(.07); audio.noise({ dur: .05, freq: 5200, gain: .12, q: .6, send: .3 }); haptic(14); }
function join(i) { if (S.seeds.length <= 6) return WonderLab.toast('여섯 조각은 남겨 두어야 해요.'); S.seeds.splice(i, 1); S.seeds.forEach((q) => { q.nb = null; }); S.dirty = true; audio.tone({ freq: 190, slideTo: 120, dur: .12, gain: .1 }); clink(.03); haptic(10); }
cv.addEventListener('pointerdown', (e) => {
  audio.ensure(); cv.setPointerCapture(e.pointerId); const [x, y] = toWin(e.clientX, e.clientY); if (!inside(x, y)) { S.drag = { sun: 1, x: e.clientX, h: S.hour }; S.day = false; $('#b-day').setAttribute('aria-pressed', 'false'); S.to = null; return; }
  settle(); const i = nearest(x, y), s = S.seeds[i]; keep(); if (S.tool === 'split') split(i); else if (S.tool === 'join') join(i); else if (S.tool === 'paint') { paint(i); note(S.color); S.drag = { paint: 1, last: s }; } else { S.sel = i; S.drag = { s, dx: s.x - x, dy: s.y - y, moved: 0, x, y }; clink(.03); }
});
cv.addEventListener('pointermove', (e) => {
  const d = S.drag, [x, y] = toWin(e.clientX, e.clientY); if (!d) { cv.style.cursor = inside(x, y) ? (S.tool === 'move' ? 'grab' : 'pointer') : 'ew-resize'; return; }
  if (d.sun) { S.hour = clamp(d.h + (e.clientX - d.x) / Math.min(V.W, 900) * 9, 6.6, 17.8); return; } if (d.paint) { if (!inside(x, y)) return; const s = S.seeds[nearest(x, y)]; if (s !== d.last) { d.last = s; paint(S.seeds.indexOf(s)); note(S.color, .02); } return; }
  const nx = clamp(x + d.dx, -.49, .49), ny = clamp(y + d.dy, .01, 1.26); d.moved += Math.hypot(nx - d.s.x, ny - d.s.y); d.s.x = nx; d.s.y = ny; S.dirty = true; if (d.moved > .07) { d.moved = 0; clink(.012); }
});
const up = () => { S.drag = null; }; cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
cv.addEventListener('keydown', (e) => { const s = S.seeds[S.sel], k = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key]; if (e.key === ' ') { S.sel = (S.sel + 1) % S.seeds.length; } else if (k && s) { settle(); s.x = clamp(s.x + k[0] * .008, -.49, .49); s.y = clamp(s.y + k[1] * .008, .01, 1.26); S.dirty = true; } else if (e.key === 'Enter' && s) { keep(); settle(); ({ split, join, paint, move: () => {} })[S.tool](S.sel); } else return; e.preventDefault(); });

/* ---------- 버튼 ---------- */
$('#time').oninput = (e) => { S.hour = +e.target.value; S.to = null; S.day = false; $('#b-day').setAttribute('aria-pressed', 'false'); };
$('#b-day').onclick = (e) => { audio.ensure(); S.day = !S.day; S.to = null; if (S.day && S.hour > 17) S.hour = 6.6; if (S.day) WonderLab.toast('해의 길은 봄가을 무렵을 본떠 단순하게 그렸어요.'); e.currentTarget.setAttribute('aria-pressed', String(S.day)); };
$('#b-relax').onclick = () => { audio.ensure(); keep(); settle(); cells(S.seeds); for (const s of S.seeds) { const [x, y] = centroid(s.poly); s.tx = clamp(lerp(s.x, x, .8), -.495, .495); s.ty = clamp(lerp(s.y, y, .8), .005, 1.27); s.tc = s.c; } clink(); };
$('#b-undo').onclick = () => { const u = undo.pop(); if (!u) return WonderLab.toast('되돌릴 것이 없어요.'); S.seeds = unpack(u); S.sel = -1; S.dirty = true; };
$('#b-photo').onclick = () => $('#file').click(); $('#file').onchange = async (e) => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; try { const b = await createImageBitmap(f); keep(); fromPhoto(b); WonderLab.toast('사진을 창으로 옮겼어요. 사진은 이 기기 밖으로 나가지 않습니다.', 3600); } catch { WonderLab.toast('이 사진은 열 수 없어요. JPG나 PNG로 다시 골라 주세요.'); } };
function fromPhoto(b) { // 밝기가 많이 바뀌는 곳에 조각을 더 잘게 둔다
  const w = 100, h = 128, c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d', { willReadFrequently: true }), k = Math.max(w / b.width, h / b.height); g.drawImage(b, (w - b.width * k) / 2, (h - b.height * k) / 2, b.width * k, b.height * k); const d = g.getImageData(0, 0, w, h).data, L = (x, y) => { const o = (clamp(y, 0, h - 1) * w + clamp(x, 0, w - 1)) * 4; return d[o] * .3 + d[o + 1] * .59 + d[o + 2] * .11; }, o = [];
  for (let i = 0; i < 9000 && o.length < 240; i++) { const x = Math.floor(rnd() * w), y = Math.floor(rnd() * h), e = Math.abs(L(x + 2, y) - L(x - 2, y)) + Math.abs(L(x, y + 2) - L(x, y - 2)), gap = .085 - .052 * clamp(e / 70), wx = (x + .5) / w - .5, wy = A * (1 - (y + .5) / h); if (inside(wx, wy, .008) && !o.some((s) => (s.x - wx) ** 2 + (s.y - wy) ** 2 < gap * gap)) o.push({ x: wx, y: wy, c: [0, 0, 0] }); }
  cells(o); const acc = o.map(() => [0, 0, 0, 0]); for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x++) { const wx = (x + .5) / w - .5, wy = A * (1 - (y + .5) / h); let m = 9, q = 0; o.forEach((s, i) => { const t = (s.x - wx) ** 2 + (s.y - wy) ** 2; if (t < m) { m = t; q = i; } }); const p = (y * w + x) * 4, a = acc[q]; a[0] += d[p]; a[1] += d[p + 1]; a[2] += d[p + 2]; a[3]++; }
  o.forEach((s, i) => { const a = acc[i], v = a.slice(0, 3).map((q) => q / (a[3] || 1) / 255), m = (v[0] + v[1] + v[2]) / 3; s.c = v.map((q) => clamp(m + (q - m) * 1.5, .02, 1)); }); morph(o); $$('#designs button').forEach((q) => q.setAttribute('aria-pressed', 'false'));
}
$('#b-save').onclick = () => { S.sel = -1; render(1, 0, S.t); savePNG(cv, 'stained-glass.png'); };
function pack() { const b = []; for (const s of S.seeds) { const x = Math.round(((s.tx ?? s.x) + .5) * 1023), y = Math.round((s.ty ?? s.y) / 1.28 * 1023), c = (s.tc || s.c).map((v) => Math.round(clamp(v) * 63)); b.push(x & 255, (x >> 8) | ((y & 63) << 2), (y >> 6) | (c[0] << 4 & 240), (c[0] >> 4) | (c[1] << 2), c[2]); } return btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
function unpack(t) { const s = atob(t.replace(/-/g, '+').replace(/_/g, '/')), o = []; for (let i = 0; i + 4 < s.length && o.length < MAX; i += 5) { const [a, b, c, d, e] = [0, 1, 2, 3, 4].map((k) => s.charCodeAt(i + k)); o.push({ x: (a | (b & 3) << 8) / 1023 - .5, y: ((b >> 2) | (c & 15) << 6) / 1023 * 1.28, c: [((c >> 4) | (d & 3) << 4) / 63, (d >> 2) / 63, (e & 63) / 63] }); } return o; }
$('#b-share').onclick = () => { history.replaceState(null, '', `#1.${Math.round(S.hour * 100)}.${pack()}`); WonderLab.share({ title: '햇빛이 그리는 창', text: `유리 ${S.seeds.length}조각으로 창을 만들었어요.` }); }; audio.bindMute($('#b-mute'));

/* ---------- 해와 그림 ---------- */
// 남쪽 창, 봄·가을 무렵의 해를 단순하게 흉내 낸다: 정오에 가장 높고 양끝에서 낮다
function sun(h) { const u = (h - 12.2) / 6, az = u * 1.12, alt = .13 + .62 * Math.cos(clamp(u, -1, 1) * 1.45); return { L: [Math.sin(az) * Math.cos(alt), Math.sin(alt), -Math.cos(az) * Math.cos(alt)], low: clamp(1 - (alt - .13) / .34) }; }
let hourTxt = ''; const clock = (h) => { const m = Math.round(h * 6) * 10, H = Math.floor(m / 60), M = m % 60; return `${H < 12 ? '오전' : '오후'} ${H > 12 ? H - 12 : H}시${M ? ` ${M}분` : ''}`; };
function render(_, dt, t) {
  S.t += dt * (reduced() ? .2 : 1); if (S.day) { S.hour += dt * .42; if (S.hour > 17.8) { S.hour = 17.8; S.day = false; $('#b-day').setAttribute('aria-pressed', 'false'); } } else if (S.to) { S.hour = damp(S.hour, S.to, .9, dt); if (Math.abs(S.hour - S.to) < .02) S.to = null; }
  let mv = false; for (const s of S.seeds) if (s.tx !== undefined) { s.x = damp(s.x, s.tx, 6, dt); s.y = damp(s.y, s.ty, 6, dt); s.c = s.c.map((v, i) => damp(v, s.tc[i], 7, dt)); mv = true; if (Math.abs(s.x - s.tx) + Math.abs(s.y - s.ty) + Math.abs(s.c[0] - s.tc[0]) + Math.abs(s.c[1] - s.tc[1]) + Math.abs(s.c[2] - s.tc[2]) < .002) { s.x = s.tx; s.y = s.ty; s.c = s.tc; delete s.tx; delete s.ty; } }
  if (mv || S.dirty) { cells(S.seeds); room?.glass(S.seeds); S.dirty = false; }
  const q = sun(S.hour), c = [lerp(3.3, 3.5, q.low), lerp(3.05, 2.05, q.low), lerp(2.65, .98, q.low)].map((v) => v * lerp(1, .82, q.low)), sky = [lerp(.42, .52, q.low), lerp(.52, .42, q.low), lerp(.70, .44, q.low)];
  room?.draw({ cam: [V.W / 2 * V.dpr, V.hor * V.dpr, V.S * V.dpr, V.hc], L: q.L, sun: c, sky, time: S.t, D: V.D, y: V.y, sel: S.sel >= 0 && S.tool === 'move' ? S.seeds[S.sel] : null }); const h = clock(S.hour); if (h !== hourTxt) { hourTxt = h; $('#hour').textContent = h; $('#time').setAttribute('aria-valuetext', h); } if (document.activeElement !== $('#time') || S.day || S.drag) $('#time').value = S.hour;
}
const m = location.hash.match(/^#1\.(\d+)\.([\w-]+)$/); setDesign(0, true); resize(); if (m) { try { const u = unpack(m[2]); if (u.length > 5) { S.seeds = u; S.hour = clamp(m[1] / 100, 6.6, 17.8); S.dirty = true; $$('#designs button').forEach((b) => b.setAttribute('aria-pressed', 'false')); } } catch { /* 잘못된 링크면 기본 도안 */ } } else { S.hour = 7.6; S.to = 10.6; }
loop({ render }); window.__lab = { S, V, setDesign, toScreen, pack, unpack, fromPhoto };
