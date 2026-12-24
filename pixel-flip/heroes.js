/* 책 밖으로 나온 그림들: 장마다 가위로 오린 종이 인형을 만들어 책상 위를 돌아다니게 한다. */
import { audio, clamp, lerp, reduced, haptic } from '../lib/kit.js';
const TAU = Math.PI * 2, R = Math.random, mk = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
const out3 = (t) => 1 - (1 - clamp(t)) ** 3, back = (t) => { t = clamp(t) - 1; return 1 + t * t * (2.7 * t + 1.7); };
/* 본보기 책마다 어떤 선이 주인공이고 어떤 선이 배경인지 (선의 순서는 books.js) */
const fly = (i, n) => Math.min(1, i / (n - 5)) > .35;
const CAST = [
  { name: '공이', kind: 'ball', cut: (s) => s.slice(2, 5), bare: (s) => s.slice(0, 1), size: 1.05 },
  { name: '걷는 사람이', kind: 'walk', cut: (s) => s.slice(7), bare: (s) => s.slice(0, 7), size: .86, foot: [500, 628] },
  { name: '꽃이', kind: 'flower', cut: (s, i, n) => (fly(i, n) ? s.slice(2, -4) : s.slice(2)), bare: (s, i, n) => (fly(i, n) ? [...s.slice(0, 2), ...s.slice(-4)] : s.slice(0, 2)), size: .9, foot: [500, 636] },
  { name: '물고기가', kind: 'fish', cut: (s) => s.slice(0, -9), bare: (s) => s.slice(-9), size: .74, foot: [480, 372] },
];
const MINE = { name: '내 그림이', kind: 'mine', cut: (s) => s, bare: null, size: .72 };
export const bareOf = (k, s, i, n) => CAST[k].bare(s, i, n), nameOf = (k) => (CAST[k] || MINE).name;

export function troupe({ stroke, pat, PEN, K, paper, env, knock, onShow }) {
  const Q = K * .92, pals = [], bits = [], S = { show: -1, zoom: 0, pals, bits, bookY: 0 }; let g = null, all = 0, wall = null, todo = [], live = [], rolled = 0, wait = 0, tune = 0;
  const pan = (x) => clamp(x / env().W * 1.6 - .8, -.8, .8), calm = () => (reduced() ? .4 : 1);

  /* ---------- 가위질 ---------- */
  const boxOf = (list) => { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (const s of list) { if (s.c < 0) continue; for (let i = 0; i < s.p.length; i += 2) { a = Math.min(a, s.p[i] - s.w); c = Math.max(c, s.p[i] + s.w); b = Math.min(b, s.p[i + 1] - s.w); d = Math.max(d, s.p[i + 1] + s.w); } } return [a, b, c, d]; };
  /** 선 바깥을 하얗게 두르고 안쪽을 종이로 채운다. */
  function snip(list, box) {
    const pad = 26, x0 = box[0] - pad, y0 = box[1] - pad, w = (box[2] - box[0] + pad * 2) * Q, h = (box[3] - box[1] + pad * 2) * Q, ink = mk(w, h), x = ink.getContext('2d');
    x.setTransform(Q / K, 0, 0, Q / K, -x0 * Q, -y0 * Q); for (const s of list) stroke(x, s);
    const white = mk(w, h), y = white.getContext('2d'); y.drawImage(ink, 0, 0); y.globalCompositeOperation = 'source-in'; y.fillStyle = '#fffdf3'; y.fillRect(0, 0, w, h);
    const fat = mk(w, h), z = fat.getContext('2d'); for (let i = 0; i < 14; i++) z.drawImage(white, Math.cos(i / 14 * TAU) * 11 * Q, Math.sin(i / 14 * TAU) * 11 * Q); z.drawImage(white, 0, 0); z.drawImage(fat, 0, 0);
    const q = 6, mw = Math.ceil(w / q) + 2, mh = Math.ceil(h / q) + 2, m = mk(mw, mh), mx = m.getContext('2d', { willReadFrequently: true }); mx.drawImage(fat, 1, 1, w / q, h / q);
    const im = mx.getImageData(0, 0, mw, mh), d = im.data, seen = new Uint8Array(mw * mh), st = [0]; seen[0] = 1; while (st.length) { const i = st.pop(), a = i % mw; for (const j of [i - mw, i + mw, a ? i - 1 : -1, a < mw - 1 ? i + 1 : -1]) if (j >= 0 && j < seen.length && !seen[j] && d[j * 4 + 3] < 120) { seen[j] = 1; st.push(j); } }
    for (let i = 0; i < seen.length; i++) { d[i * 4] = 255; d[i * 4 + 1] = 253; d[i * 4 + 2] = 243; d[i * 4 + 3] = seen[i] ? 0 : 255; } mx.putImageData(im, 0, 0);
    const body = mk(w, h), bx = body.getContext('2d'); bx.drawImage(m, 1, 1, w / q, h / q, 0, 0, w, h); bx.drawImage(fat, 0, 0);
    const c = mk(w + 24, h + 24), o = c.getContext('2d'); o.save(); o.shadowColor = 'rgba(14,30,20,.5)'; o.shadowBlur = 9; o.shadowOffsetY = 5; o.drawImage(body, 12, 12); o.restore(); o.globalCompositeOperation = 'multiply'; o.drawImage(ink, 12, 12); return { c, x0: x0 - 12 / Q, y0: y0 - 12 / Q, w: c.width / Q, h: c.height / Q };
  }
  function cast(k, book) {
    const who = CAST[k] || MINE, n = book.length; let src = book.map((p, i) => who.cut(p.s, i, n)).filter((l) => l.some((s) => s.c >= 0)); if (who.kind === 'ball') src = [src[4]]; if (src.length > 24 && who.kind === 'mine') { const e = Math.ceil(src.length / 24); src = src.filter((_, i) => i % e === 0); }
    const u = boxOf(src.flat()), foot = who.kind === 'ball' ? [(u[0] + u[2]) / 2, (u[1] + u[3]) / 2] : who.foot || [(u[0] + u[2]) / 2, u[3]]; const wide = Math.max(u[2] - u[0], u[3] - u[1]);
    return { k, who, kind: who.kind, src, cut: [], u, foot, core: foot, n: src.length, size: who.kind === 'mine' ? clamp(400 / wide, .5, 1.7) : who.size, ph: 0, x: 0, y: 0, vx: 0, vy: 0, rot: 0, vr: 0, dir: 1, sq: 0, sv: 0, t: 0, st: 'out', step: 0, cool: 0, aim: 0, near: 0 };
  }
  const sheet = (p, i) => (p.cut[i] ||= snip(p.src[i], p.kind === 'ball' ? p.u : boxOf(p.src[i]))), unit = () => env().B.w / 1000;
  const half = (p) => (p.kind === 'ball' ? 92 : (p.u[2] - p.u[0]) / 2) * unit() * p.size, tall = (p) => (p.u[3] - p.u[1]) * unit() * p.size;
  const mid = (p) => (p.kind === 'ball' || p.kind === 'fish' ? p.y : p.y - tall(p) / 2);

  /* ---------- 조각 ---------- */
  const bit = (o) => { if (bits.length < 190 && !(reduced() && bits.length > 20)) bits.push({ vx: 0, vy: 0, r: 5, a: R() * TAU, va: (R() - .5) * 9, t: 0, life: 1.4, g: 500, drag: 1.2, c: '#fffdf3', ...o }); };
  const burst = (x, y, n, kind, cs, p = 300, o = {}) => { for (let i = 0; i < n; i++) { const a = R() * TAU, v = p * (.35 + R() * .8); bit({ kind, x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - p * .45, r: 4 + R() * 6, c: cs[i % cs.length], life: 1 + R() * .9, ...o }); } };
  const COL = PEN.slice(1, 6).map((p) => p[1]);
  const stars = COL.map((_, i) => { const c = mk(64, 64), x = c.getContext('2d'), P = Array.from({ length: 11 }, (_, j) => [32 + Math.sin(j / 10 * TAU) * (j % 2 ? 11 : 26), 32 - Math.cos(j / 10 * TAU) * (j % 2 ? 11 : 26)]); x.lineJoin = 'round'; x.lineCap = 'round'; x.beginPath(); P.forEach((q, j) => x[j ? 'lineTo' : 'moveTo'](...q)); x.fillStyle = '#fffdf3'; x.strokeStyle = '#fffdf3'; x.lineWidth = 9; x.fill(); x.stroke(); x.save(); x.clip(); x.strokeStyle = pat(x, i + 1); x.lineWidth = 6; x.beginPath(); for (let j = 0; j < 9; j++) x.lineTo(j * 8, j % 2 ? 4 : 62); x.stroke(); x.restore(); x.strokeStyle = pat(x, i + 1); x.lineWidth = 4; x.beginPath(); P.forEach((q, j) => x[j ? 'lineTo' : 'moveTo'](...q)); x.stroke(); return c; });

  /* ---------- 소리 ---------- */
  const pling = (f, o = {}) => { audio.tone({ freq: f, type: 'triangle', dur: .34, gain: .1, attack: .002, send: .25, ...o }); audio.tone({ freq: f * 3.01, dur: .1, gain: .03, attack: .001, ...o }); };
  const boing = (f, x, v = 1) => audio.tone({ freq: f, slideTo: f * .5, type: 'sine', dur: .2, gain: .2 * v, attack: .002, pan: pan(x), send: .1 });
  const hey = (p, up = 1) => { const f = { ball: 300, walk: 430, flower: 620, fish: 520, mine: 700 }[p.kind] * (.95 + R() * .1); audio.tone({ freq: f, slideTo: f * (up ? 1.6 : .7), type: 'triangle', dur: .13, gain: .13, attack: .01, cutoff: 2400, pan: pan(p.x), send: .15 }); audio.tone({ freq: f * 1.5, slideTo: f * (up ? 2.1 : 1), type: 'triangle', dur: .16, gain: .1, attack: .01, cutoff: 2600, at: audio.now + .12, pan: pan(p.x), send: .2 }); };
  const blub = (x, n = 3) => { for (let i = 0; i < n; i++) { const f = 320 + R() * 420; audio.tone({ freq: f, slideTo: f * 2.1, dur: .07, gain: .09, attack: .004, at: audio.now + i * .06 + R() * .03, pan: pan(x), send: .2 }); } };

  /* ---------- 드나들기 ---------- */
  const has = (k) => pals.some((p) => p.k === k && p.st !== 'back');
  function pop(k, book, at = 0) {
    if (has(k) || !book.some((p) => p.s.length)) return false; const old = pals.findIndex((p) => p.k === k); if (old >= 0) pals.splice(old, 1);
    const p = cast(k, book), { B, floor, R: W } = env(), u = unit(); if (!p.n) return false; if (p.kind === 'ball') { const b = boxOf(CAST[k].cut(book[at].s)); p.foot = [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2]; } else if (p.kind !== 'mine') p.ph = at; pals.push(p); p.x = p.x0 = clamp(B.x + p.foot[0] * u, 40, W - 40); p.y = p.y0 = Math.min(floor, B.y + p.foot[1] * u); p.vx = (R() < .5 ? -1 : 1) * 130; p.dir = 1; wait = 0;
    burst(p.x, mid(p), 26, 'paper', ['#fffdf3', '#efe9d6', ...COL], 420); bit({ kind: 'ring', x: p.x, y: mid(p), r: 40, life: .5, g: 0, c: '#fffdf3' });
    audio.noise({ dur: .12, gain: .24, freq: 900, slideTo: 4200, q: .7 }); audio.tone({ freq: 170, slideTo: 620, type: 'triangle', dur: .2, gain: .22, attack: .003, send: .2 }); [0, 4, 7, 12].forEach((s, i) => pling(523 * 2 ** (s / 12), { at: audio.now + .1 + i * .06, gain: .08 })); haptic([12, 30, 18]); hey(p); return true;
  }
  function home(only) { for (const p of pals) if (p.st !== 'back' && (only === undefined || p.k === only)) { p.st = 'back'; p.t = 0; p.x0 = p.x; p.y0 = p.y; } if (only === undefined) { if (S.show >= 0) onShow(false); S.show = -1; wait = 0; } }
  function poke(p) {
    const q = calm(); p.sv += 9; p.cool = .3; haptic(9);
    if (p.kind === 'ball') { p.vy = -760 * q; p.vx = (R() - .5) * 700 * q; boing(240, p.x, 1.1); burst(p.x, p.y, 7, 'star', [0, 1, 2, 3, 4], 260); }
    else if (p.kind === 'walk') { p.vy = -560 * q; hey(p); p.vr = 0; }
    else if (p.kind === 'flower') { p.ph = p.n * .42; p.near = 0; hey(p); burst(p.x, p.y - tall(p) * .85, 14, 'petal', ['#e85a45', '#f7a08e', '#eeb111'], 320, { g: 90, drag: 1.8, life: 3 }); }
    else if (p.kind === 'fish') { const a = R() * TAU; p.vx += Math.cos(a) * 520 * q; p.vy += Math.sin(a) * 380 * q; blub(p.x, 6); burst(p.x, p.y, 9, 'bubble', ['#8fd0ee'], 150, { g: -160, life: 2 }); }
    else { p.vy = -640 * q; p.vr = (R() < .5 ? -1 : 1) * 12; hey(p); burst(p.x, mid(p), 7, 'star', [0, 1, 2, 3, 4], 240); }
  }
  function hit(x, y) { for (let i = pals.length - 1; i >= 0; i--) { const p = pals[i]; if (p.st === 'back' || p.t < .3) continue; const w = Math.max(26, half(p) * (p.kind === 'walk' ? .8 : .95)), h = Math.max(26, p.kind === 'ball' ? half(p) : tall(p) / 2); if (Math.abs(x - p.x) < w + 6 && Math.abs(y - mid(p)) < h + 6) return p; } return null; }
  const S2 = { grab(p, x, y) { p.st = 'held'; p.hx = p.x - x; p.hy = p.y - y; p.lx = x; p.vx = p.vy = 0; p.moved = 0; hey(p); haptic(6); }, drag(p, x, y, dt) { p.moved += Math.abs(x - p.lx); p.vx = lerp(p.vx, (x + p.hx - p.x) / dt, .4); p.vy = lerp(p.vy, (y + p.hy - p.y) / dt, .4); p.x = x + p.hx; p.y = y + p.hy; p.lx = x; }, drop(p) { p.st = 'free'; p.vx = clamp(p.vx, -900, 900); p.vy = clamp(p.vy, -1100, 700); if (p.moved < 8) poke(p); else { audio.noise({ dur: .2, gain: .12, freq: 700, slideTo: 2200, pan: pan(p.x) }); if (p.kind === 'mine' || p.kind === 'walk') p.vr = p.vx / 90; } } };

  /* ---------- 큰 장면: 책상만 한 종이가 내려오고 색연필들이 혼자 그린다 ---------- */
  const line = (t, dur, c, w, pts, note) => ({ t, dur, c, w, pts, note });
  function compose() {
    const { W, floor: F, B } = env(), mx = B.x + B.w / 2, small = W < 700, w = clamp(W / 42, 9, 24), L = [], arc = (cx, cy, rx, ry, a, b, n = 40) => Array.from({ length: n + 1 }, (_, i) => { const q = a + (b - a) * i / n; return [cx + Math.cos(q) * rx + (R() - .5) * 2, cy + Math.sin(q) * ry + (R() - .5) * 2]; });
    const zig = (x0, x1, top, bot, st) => { const o = []; for (let x = x0, i = 0; x <= x1; x += st, i++) o.push([x, (i % 2 ? bot : top(x)) + (R() - .5) * 5]); return o; }, hill = (x) => F - F * .09 - Math.sin(x / W * 5 + .6) * F * .035;
    L.push(line(.5, .9, 3, w * .9, zig(-10, W + 20, (x) => hill(x), F + 14, w * .62), 262), line(.6, .8, 3, w * .6, Array.from({ length: 40 }, (_, i) => [i / 39 * W, hill(i / 39 * W)]), 330));
    const cy = F * .9, Rm = small ? W * .5 - w * .4 : Math.min(mx, env().R - mx) - w, Ry = small ? Math.min(cy - F * .24, Rm * 1.6) : cy - F * .06; [1, 5, 2, 3, 4].forEach((c, i) => L.push(line(1.2 + i * .42, .62, c, w, arc(mx, cy, Rm - i * w * .95, Ry - i * w * .95, Math.PI * 1.01, TAU * .995), [523, 587, 659, 784, 880][i])));
    const sx = W * (small ? .87 : .88), sy = F * (small ? .23 : .12), sr = Math.min(W, F) * .062; L.push(line(3.3, .5, 2, w * .7, Array.from({ length: 60 }, (_, i) => [sx + Math.cos(i * .62) * sr * i / 60, sy + Math.sin(i * .62) * sr * i / 60]), 1047)); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU + .2; L.push(line(3.75 + i * .05, .1, 5, w * .42, [[sx + Math.cos(a) * sr * 1.35, sy + Math.sin(a) * sr * 1.35], [sx + Math.cos(a) * sr * 1.95, sy + Math.sin(a) * sr * 1.95]], i % 2 ? 0 : 1319)); }
    const cloud = (x, y, s, t, n) => L.push(line(t, .45, 4, w * .55, [...arc(x - s, y, s * .55, s * .5, Math.PI, TAU * .86, 9), ...arc(x - s * .1, y - s * .35, s * .62, s * .6, Math.PI * 1.05, TAU * .97, 11), ...arc(x + s * .85, y, s * .5, s * .45, Math.PI * 1.25, TAU, 8), [x - s * 1.5, y + s * .06]], n)); cloud(W * (small ? .17 : .06), F * (small ? .25 : .18), Math.min(W, F) * .07, 3.5, 988); cloud(W * (small ? .55 : .74), F * .06 + 14, Math.min(W, F) * .05, 3.8, 1175);
    const N = small ? 7 : 13; for (let i = 0; i < N; i++) { const x = W * (i + .5) / N + (R() - .5) * 16, y = F - F * (.02 + R() * .045), r = w * (.5 + R() * .25), c = [1, 2, 5, 1, 4][i % 5]; L.push(line(4.1 + i * .08, .2, c, w * .45, Array.from({ length: 26 }, (_, j) => { const a = j / 25 * TAU, q = r * (1 + .5 * Math.cos(a * 5)); return [x + Math.cos(a) * q, y + Math.sin(a) * q]; }), i % 2 ? 0 : [784, 880, 1047, 1175, 1319, 1568, 1760][(i / 2) % 7 | 0])); }
    for (const [x, y] of small ? [[.3, .06], [.4, .1]] : [[.24, .16], [.3, .1], [.68, .2]]) L.push(line(4.9, .25, 0, w * .3, [[W * x - 14, F * y - 8], [W * x - 6, F * y - 11], [W * x, F * y], [W * x + 6, F * y - 11], [W * x + 14, F * y - 8]], 0)); return L;
  }
  function party() {
    if (S.show >= 0) return; const { W, H, dpr } = env(); S.show = 0; onShow(true); todo = compose().sort((a, b) => a.t - b.t); live = []; wall = mk(W * dpr, H * dpr); const x = wall.getContext('2d'); x.scale(dpr, dpr); for (let i = 0; i * 620 < W; i++) for (let j = 0; j * 460 < H; j++) x.drawImage(paper, i * 620, j * 460, 620, 460);
    audio.ensure(); const t0 = audio.now + .5, e = .2, M = [392, 523, 659, 523, 784, 0, 659, 0, 880, 784, 659, 523, 587, 0, 0, 494, 392, 523, 659, 523, 784, 0, 880, 0, 1047, 880, 784, 659, 587, 659, 0, 0]; tune = t0;
    audio.noise({ dur: .5, gain: .3, freq: 500, slideTo: 2600, q: .6 }); M.forEach((f, i) => { const at = t0 + i * e; if (f) pling(f, { at, gain: .11 }); if (i % 4 === 0) audio.tone({ freq: [131, 131, 175, 196, 131, 131, 175, 196][i / 4], type: 'triangle', dur: .32, gain: .17, at, attack: .004 }); if (i % 4 === 2) for (const q of [330, 392]) audio.tone({ freq: q, type: 'triangle', dur: .12, gain: .045, at }); audio.noise({ at: at + (i % 2) * .012, dur: i % 4 === 2 ? .09 : .035, gain: i % 4 === 2 ? .1 : .05, freq: i % 4 === 2 ? 1800 : 5200 }); });
    const end = t0 + 32 * e; [523, 659, 784, 1047, 1319].forEach((f, i) => { pling(f, { at: end + i * .02, gain: .11, dur: 1.4, send: .5 }); }); audio.tone({ freq: 131, type: 'triangle', dur: .9, gain: .2, at: end }); haptic([20, 40, 20]);
  }
  /** 끝이 뾰족한 색연필. 촉이 (x, y)에 닿는다. */
  function pencil(x, y, c, s = 1, a = .62, lift = 0) {
    g.save(); if (lift) { g.globalAlpha = .9; } g.translate(x, y - lift); g.rotate(a); g.scale(s, s); g.fillStyle = 'rgba(20,30,20,.2)'; g.beginPath(); g.moveTo(3, 2); g.lineTo(20, -26); g.lineTo(26, -150); g.lineTo(6, -150); g.closePath(); g.fill();
    g.fillStyle = '#ecc999'; g.beginPath(); g.moveTo(0, 0); g.lineTo(10, -30); g.lineTo(-10, -30); g.closePath(); g.fill(); g.fillStyle = c; g.beginPath(); g.moveTo(0, 0); g.lineTo(4, -12); g.lineTo(-4, -12); g.closePath(); g.fill(); g.fillRect(-10, -146, 20, 119); for (const q of [-6.7, 0, 6.7]) { g.beginPath(); g.arc(q, -28, 3.4, 0, Math.PI); g.fill(); }
    g.fillStyle = 'rgba(255,255,255,.34)'; g.fillRect(-6, -146, 4, 118); g.fillStyle = 'rgba(0,0,0,.2)'; g.fillRect(4, -146, 6, 118); g.fillStyle = '#f3efe2'; g.fillRect(-10, -150, 20, 7); g.restore();
  }
  function rubber(x, y) { g.save(); g.translate(x, y); g.rotate(.5); g.fillStyle = 'rgba(20,30,20,.2)'; g.fillRect(-13, -56, 34, 60); g.fillStyle = '#f6f2e8'; g.beginPath(); g.roundRect(-16, -22, 32, 26, 5); g.fill(); g.fillStyle = '#3f8fd0'; g.fillRect(-16, -64, 32, 44); g.fillStyle = '#fff'; g.fillRect(-16, -46, 32, 7); g.restore(); }
  const trace = (x, l, k) => { const n = Math.max(2, Math.ceil(l.pts.length * k)); x.save(); x.lineCap = x.lineJoin = 'round'; x.lineWidth = l.w; x.strokeStyle = pat(x, l.c); x.beginPath(); l.pts.slice(0, n).forEach((p, i) => x[i ? 'lineTo' : 'moveTo'](...p)); x.stroke(); x.restore(); return l.pts[n - 1]; };
  /** 책 뒤에 까는 큰 종이. 책보다 먼저 그린다. */
  function under(ctx, dt) {
    g = ctx; const { W, H, dpr } = env(), on = S.show >= 0; rolled = clamp(rolled + (on ? dt / .55 : -dt / .4)); S.zoom = lerp(S.zoom, on ? 1 : 0, Math.min(1, dt * 7)); if (S.zoom < .002) S.zoom = 0; if (!wall || rolled <= 0) { if (!on) wall = null; return; }
    const y = out3(rolled) * (H + 30), x = wall.getContext('2d'); g.save(); g.beginPath(); g.rect(0, 0, W, y); g.clip(); g.drawImage(wall, 0, 0, W, H); g.restore();
    if (on) { S.show += dt; while (todo.length && todo[0].t <= S.show) { const l = todo.shift(); l.s = S.show; live.push(l); if (l.note) pling(l.note, { gain: .06, pan: pan(l.pts[0][0]) }); if (S.show < 5) audio.noise({ dur: Math.min(.4, l.dur), gain: .07, freq: 2600 + R() * 1500, q: .9, pan: pan(l.pts[0][0]) }); } for (let i = live.length - 1; i >= 0; i--) { const l = live[i], k = (S.show - l.s) / l.dur; if (k >= 1) { trace(x, l, 1); trace(g, l, 1); live.splice(i, 1); } else l.tip = trace(g, l, Math.max(.02, k)); } }
    if (y < H + 26) { const q = g.createLinearGradient(0, y - 18, 0, y + 18); q.addColorStop(0, '#fffef6'); q.addColorStop(.5, '#e6dfc8'); q.addColorStop(1, '#b9b090'); g.fillStyle = 'rgba(8,24,16,.3)'; g.fillRect(0, y + 14, W, 16); g.fillStyle = q; g.fillRect(-4, y - 18, W + 8, 36); }
  }

  /* ---------- 움직임 ---------- */
  let fin = false, mx = 0, my = 0, mt = -9, clock = 0;
  function update(dt, fps) {
    clock += dt; const { R: W, B, floor: F, top } = env(), u = unit(), q = calm(), beat = S.show > .5 && S.show < 6.9 ? Math.floor((S.show - .5) / .4) : -1;
    const four = pals.filter((p) => p.k >= 0 && p.st === 'free').length; if (four >= 4 && S.show < 0) { wait += dt; if (wait > 1.1) { wait = 0; party(); fin = false; } } if (S.show > 6.9 && !fin) { fin = true; const { W: w } = env(); for (let i = 0; i < 46; i++) bit({ kind: 'star', x: w * R(), y: -20 - R() * 160, vy: 60, vx: (R() - .5) * 80, r: 11 + R() * 11, c: i % 5, g: 160, drag: .8, life: 3.4 }); for (const p of pals) if (p.kind !== 'fish' && p.st === 'free') { p.vy = -620 * q; p.sv += 6; } haptic([14, 40, 14, 40, 30]); }
    for (let i = pals.length - 1; i >= 0; i--) {
      const p = pals[i]; p.t += dt; p.cool -= dt; p.sv += (-p.sq * 260 - p.sv * 11) * dt; p.sq = clamp(p.sq + p.sv * dt, -.45, .45); const r = half(p);
      if (p.st === 'back') { const k = clamp(p.t / .38), e = k * k; p.x = lerp(p.x0, B.x + p.foot[0] * u, e); p.y = lerp(p.y0, B.y + p.foot[1] * u, e) - Math.sin(k * Math.PI) * 60; p.fade = 1 - k ** 6; p.rot = lerp(p.rot, 0, .2); if (k >= 1) { pals.splice(i, 1); bit({ kind: 'ring', x: p.x, y: mid(p), r: 24, life: .35, g: 0, c: '#c9bf9f' }); audio.noise({ dur: .07, gain: .2, freq: 420, q: .8 }); audio.tone({ freq: 190 + i * 30, slideTo: 110, dur: .1, gain: .16 }); } continue; }
      if (p.st === 'held') { p.rot = lerp(p.rot, clamp(-p.vx / 1400, -.6, .6), .2); p.ph += dt * fps * 1.4; continue; }
      if (p.st === 'out') { const k = p.t / .5; p.y = p.y0 - Math.sin(clamp(k) * Math.PI) * 90 * q; if (p.kind === 'flower') p.ph = 0; if (k >= 1) { p.st = 'free'; p.vy = 0; if (p.kind === 'flower') p.aim = clamp(W * .2, r * .5, W); } continue; }
      const hop = beat !== p.beat && beat >= 0; p.beat = beat;
      if (p.kind === 'ball') {
        p.vy += 1500 * q * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vx / r * dt; p.vx *= Math.exp(-.12 * dt); if (Math.abs(p.vx) < 90 * q) p.vx = (p.vx < 0 ? -1 : 1) * 90 * q;
        if (p.y > F - r) { p.y = F - r; const v = Math.max(Math.abs(p.vy) * .8, Math.sqrt(2 * 1500 * q * (F * (.2 + R() * .3)))); if (p.cool < .1) { boing(110 + v * .12 + R() * 20, p.x, .7); knock(p.x, clamp(v / 900)); bit({ kind: 'ring', x: p.x, y: F, r: 14, life: .3, g: 0, c: COL[p.step++ % 5] }); } p.vy = -v; p.sv = -5 - v / 160; } if (p.y < top + r) { p.y = top + r; p.vy = Math.abs(p.vy) * .6; } if (p.x < r || p.x > W - r) { p.x = clamp(p.x, r, W - r); p.vx = -p.vx; boing(330, p.x, .4); }
      } else if (p.kind === 'walk') {
        const air = p.y < F - 1; p.vy += 1500 * q * dt; p.y = Math.min(F, p.y + p.vy * dt); if (p.y >= F) { if (air) { audio.noise({ dur: .06, gain: .13, freq: 380, pan: pan(p.x) }); p.sv = -5; knock(p.x, .3); } p.vy = 0; } if (hop && beat % 4 === 3) p.vy = -330 * q; p.vx = lerp(p.vx, p.dir * 105 * W / 700 * (W < 700 ? 1.3 : 1) * q, Math.min(1, dt * 3)); p.x += p.vx * dt; if (p.x < r * .8 && p.dir < 0 || p.x > W - r * .8 && p.dir > 0) p.dir *= -1; p.ph += dt * 13; const s = Math.floor(p.ph / p.n * 2); if (s !== p.step) { p.step = s; if (!air) audio.noise({ dur: .035, gain: .055, freq: s % 2 ? 620 : 820, q: 1.4, pan: pan(p.x) }); }
        const b = pals.find((o) => o.kind === 'ball' && o.st === 'free'); if (b && p.cool < 0 && Math.abs(b.x - p.x) < r * .7 + half(b) && b.y > p.y - tall(p) * .6 && (b.x - p.x) * p.dir > 0) { p.cool = .8; b.vx = p.dir * 520 * q; b.vy = -820 * q; b.sv = 8; boing(200, b.x, 1); audio.noise({ dur: .05, gain: .2, freq: 900 }); burst(b.x, b.y, 6, 'star', [0, 1, 2, 3, 4], 240); }
      } else if (p.kind === 'flower') {
        p.x = lerp(p.x, p.aim, Math.min(1, dt * 3)); p.y = lerp(p.y, F, Math.min(1, dt * 5)); const o = p.ph; p.ph += dt * 11; if (p.ph >= p.n) p.ph = p.n - 4 + (p.ph % 1); if (o < p.n * .72 && p.ph >= p.n * .72) { const y = p.y - tall(p) * .85; [659, 784, 988, 1319].forEach((f, j) => pling(f, { at: audio.now + j * .05, gain: .07, pan: pan(p.x), send: .4 })); burst(p.x, y, 16, 'petal', ['#e85a45', '#f7a08e', '#eeb111'], 330, { g: 70, drag: 1.8, life: 3.4 }); p.sv += 6; } p.rot = Math.sin(clock * 1.7) * .06 * q; if (hop) p.sv += 2.5; if (p.ph > p.n - 6 && R() < dt * .5) bit({ kind: 'petal', x: p.x, y: p.y - tall(p) * .85, vx: 40 + R() * 60, vy: -30, r: 6, c: '#f7a08e', g: 40, drag: .6, life: 4 });
      } else if (p.kind === 'fish') {
        const lazy = clock - mt > 2.5, ax = lazy ? W / 2 + Math.sin(clock * .5 * q) * (W / 2 - r * .7) : mx, ay = lazy ? top + (F - top) * (.3 + .2 * Math.sin(clock * .83)) : my; p.vx += clamp(ax - p.x, -160, 160) * 1.7 * q * dt; p.vy += clamp(ay - p.y, -120, 120) * 2 * q * dt; const e = Math.exp(-1.3 * dt); p.vx *= e; p.vy *= e; p.x = clamp(p.x + p.vx * dt, r * .5, W - r * .5); p.y = clamp(p.y + p.vy * dt, top + (W < 700 ? 46 : 0) + tall(p) / 2, F - tall(p) * .4); if (Math.abs(p.vx) > 12) p.face = p.vx > 0 ? -1 : 1; p.dir = lerp(p.dir, p.face || 1, Math.min(1, dt * 9)); p.rot = clamp(p.vy / 500, -.4, .4) * -(p.face || 1); p.ph += dt * (9 + Math.hypot(p.vx, p.vy) * .06); if (R() < dt * .9) { bit({ kind: 'bubble', x: p.x - p.dir * r * .8, y: p.y, vx: 0, vy: -20, r: 3 + R() * 5, c: '#8fd0ee', g: -90, drag: 1.4, life: 2 }); if (R() < .5) blub(p.x, 1); }
      } else {
        const air = p.y < F - 1; p.vy += 1500 * q * dt; p.x += p.vx * dt; p.y = Math.min(F, p.y + p.vy * dt); if (air) p.rot += p.vr * dt; p.ph += dt * fps; if (p.x < r * .7 || p.x > W - r * .7) { p.x = clamp(p.x, r * .7, Math.max(r * .7, W - r * .7)); p.vx *= -1; } if (p.y >= F) { if (air) { p.near = .12 + R() * .25; p.sv = -7; p.rot = 0; p.vr = 0; p.vx *= .2; audio.tone({ freq: 210 + R() * 40, slideTo: 140, type: 'triangle', dur: .08, gain: .13, pan: pan(p.x) }); knock(p.x, .35); } p.vy = 0; p.near -= dt; if (p.near < 0) { p.vy = -(330 + R() * 170) * q; p.vx = (R() < .5 ? -1 : 1) * (60 + R() * 90) * q; p.sv = 7; const f = 420 + R() * 160; audio.tone({ freq: f, slideTo: f * 1.7, type: 'triangle', dur: .1, gain: .06, pan: pan(p.x) }); } }
      }
    }
    for (let i = bits.length - 1; i >= 0; i--) { const b = bits[i]; b.t += dt; if (b.t > b.life) { bits.splice(i, 1); continue; } if (b.kind === 'ring') continue; const e = Math.exp(-b.drag * dt); b.vx *= e; b.vy = b.vy * e + b.g * dt; if (b.kind === 'petal') b.vx += Math.sin(b.t * 4 + b.a) * 60 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.a += b.va * dt; }
  }
  /** 책보다 위에 그리는 것들 */
  function over(ctx) {
    g = ctx; const { floor: F } = env(), u = unit();
    for (const p of pals) { const air = clamp((F - p.y) / 260); if (p.st === 'back' || p.kind === 'fish') continue; g.fillStyle = `rgba(10,28,18,${.3 * (1 - air * .75)})`; g.beginPath(); g.ellipse(p.x, F + 3, half(p) * (p.kind === 'flower' ? .3 : .55) * (1 - air * .4), 6, 0, 0, TAU); g.fill(); }
    for (const p of pals) {
      const c = sheet(p, Math.floor(p.ph) % p.n), grow = p.st === 'out' ? lerp(1, p.size, clamp(p.t / .5)) * (1 + Math.sin(clamp(p.t / .5) * Math.PI) * .55) : p.st === 'back' ? lerp(p.size, 1, clamp(p.t / .38)) : p.size, s = u * grow; g.save(); g.globalAlpha = p.fade ?? 1; g.translate(p.x, p.y); g.rotate(p.rot); g.scale((p.kind === 'fish' || p.kind === 'walk' ? p.dir || .01 : 1) * s * (1 - p.sq * .8), s * (1 + p.sq)); const o = p.kind === 'ball' ? p.core : p.foot; g.drawImage(c.c, c.x0 - o[0], c.y0 - o[1], c.w, c.h); g.restore();
    }
    for (const b of bits) {
      const k = b.t / b.life; g.save(); g.globalAlpha = Math.min(1, (1 - k) * 2.4); g.translate(b.x, b.y);
      if (b.kind === 'ring') { g.strokeStyle = b.c; g.lineWidth = 7 * (1 - k) + .5; g.beginPath(); g.ellipse(0, 0, b.r + 130 * out3(k) * (b.r / 40), (b.r + 130 * out3(k) * (b.r / 40)) * (b.r < 20 ? .3 : 1), 0, 0, TAU); g.stroke(); }
      else if (b.kind === 'star') { g.rotate(b.a); const r = b.r * 1.25; g.drawImage(stars[b.c], -r, -r, r * 2, r * 2); }
      else if (b.kind === 'bubble') { g.strokeStyle = b.c; g.lineWidth = 2.2; g.beginPath(); g.arc(0, 0, b.r, 0, TAU); g.stroke(); g.fillStyle = 'rgba(255,255,255,.7)'; g.fillRect(-b.r * .5, -b.r * .5, 2, 2); }
      else if (b.kind === 'petal') { g.rotate(b.a); g.fillStyle = b.c; g.beginPath(); g.ellipse(0, 0, b.r, b.r * (.35 + .2 * Math.sin(b.t * 6)), 0, 0, TAU); g.fill(); }
      else { g.rotate(b.a); g.fillStyle = b.c; g.fillRect(-b.r / 2, -b.r / 2 * Math.cos(b.t * 7 + b.a), b.r, b.r * Math.cos(b.t * 7 + b.a) || 1); } g.restore();
    }
    for (const l of live) if (l.tip) pencil(l.tip[0], l.tip[1], PEN[l.c][1], clamp(env().W / 700, .62, 1.15), .5);
  }
  Object.defineProperty(S, 'busy', { get: () => pals.length > 0 || S.show >= 0 });
  return Object.assign(S, S2, { pop, home, has, hit, poke, party, under, update, over, pencil(ctx, ...a) { g = ctx; pencil(...a); }, rubber(ctx, ...a) { g = ctx; rubber(...a); }, bit, burst, aim(x, y) { mx = x; my = y; mt = clock; } });
}
