/* 놀러 나가기: 그린 그림이 종이에서 튀어나와 화면 가득한 도트 세상을 달린다.
   색점을 모으면 친구가 나와 머리 위에 올라타고, 그때마다 노래에 악기가 하나씩 늘어난다. */
import { audio, reduced, haptic, clamp, lerp, rng } from '../lib/kit.js';

const G = 230, TAU = Math.PI * 2, R = (a, b) => a + Math.random() * (b - a);
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
const DOTS = ['#d6423c', '#ee8a3a', '#f8d25a', '#3fa35c', '#8fd0ec', '#7b4aa0', '#f29cb4'];

/* ═════ 풍경 ═════ 겹마다 다른 빠르기로 흐른다. [그림, 빠르기] 목록을 돌려준다 */
const sheet = (w, h, fn) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); fn((q, a, b, u, v) => { x.fillStyle = q; for (const o of [0, -w, w]) x.fillRect(Math.round(a) + o, Math.round(b), Math.round(u), Math.round(v)); }, x); return c; };
function scenery(kind, W, H, g) {
  const r = rng(kind * 77 + 5), L = Math.max(160, Math.ceil(W * 1.3)), out = [];
  const sky = (cs) => sheet(W, H, (B) => { const h = g / cs.length; cs.forEach((q, i) => { B(q, 0, i * h, W, h + 2); if (i) for (let a = 0; a < W; a++) { if (a % 2) B(q, a, i * h - 1, 1, 1); if (a % 4 === 1) B(q, a, i * h - 2, 1, 1); if (a % 4 === 3) B(cs[i - 1], a, i * h, 1, 1); } }); });
  const disc = (B, q, cx, cy, rad) => { for (let y = -rad; y <= rad; y++) { const w = Math.round(Math.sqrt(rad * rad + rad * .6 - y * y)); B(q, cx - w, cy + y, w * 2 + 1, 1); } };
  if (kind === 0) {
    out.push([sky(['#4f9fd0', '#6fb7d6', '#8dcbe0', '#b2dfe4', '#dff0d8']), 0]);
    out.push([sheet(L, H, (B) => { disc(B, '#fff0b0', L * .3, g * .22, 9); disc(B, '#f8d25a', L * .3, g * .22, 7); }), .01]);
    out.push([sheet(L, H, (B) => { for (let i = 0; i < 6; i++) { const a = (i / 6) * L + r() * 12, b = g * (.08 + r() * .36), w = 16 + r() * 12; B('#d3e8ee', a, b + 4, w, 3); B('#fff8ea', a, b, w, 5); B('#fff8ea', a + 4, b - 3, w * .5, 3); B('#fff8ea', a + 7, b - 5, w * .25, 2); } }), .1]);
    out.push([sheet(L, H, (B) => { for (let a = 0; a < L; a++) { const u = a / L * TAU, h = 20 + Math.sin(u * 3) * 8 + Math.sin(u * 7 + 1) * 4; B('#86b6a8', a, g - h, 1, h); if ((a + Math.round(h)) % 3 === 0) B('#a3c9b6', a, g - h, 1, 3); } }), .18]);
    out.push([sheet(L, H, (B) => { for (let a = 0; a < L; a++) { const u = a / L * TAU, h = 9 + Math.sin(u * 4 + 2) * 4; B('#62a866', a, g - h, 1, h); B('#8fc48a', a, g - h, 1, 2); } for (let i = 0; i < 7; i++) { const a = (i + r() * .6) / 7 * L, s = 5 + Math.round(r() * 3); B('#7a4632', a, g - 12, 2, 12); disc(B, '#24614f', a, g - 14 - s + 3, s); disc(B, '#3fa35c', a - 1, g - 15 - s + 3, s - 1); disc(B, '#a6d75f', a - 2, g - 17 - s + 3, Math.max(1, s - 4)); } }), .45]);
    out.push([sheet(L, H, (B) => { B('#8a5a3a', 0, g, L, H - g); B('#7cc05c', 0, g, L, 5); B('#a6d75f', 0, g, L, 1); for (let a = 0; a < L; a += 2) { B('#7cc05c', a, g + 5, 1, r() * 3); if (r() < .3) B('#a6d75f', a, g - 1, 1, 1); if (r() < .07) { B('#3fa35c', a, g - 3, 1, 3); B(r() < .5 ? '#fff8ea' : '#f29cb4', a - 1, g - 4, 3, 1); B('#f8d25a', a, g - 4, 1, 1); } } for (let i = 0; i < L / 3; i++) { const y = g + 9 + r() * (H - g - 10); B(r() < .5 ? '#7a4632' : '#a06a44', r() * L, y, 2 + r() * 3, 1); } }), 1]);
  } else if (kind === 1) {
    out.push([sky(['#141230', '#1c1a3a', '#262350', '#3a2f68', '#6a4480']), 0]);
    out.push([sheet(L, H, (B) => { for (let i = 0; i < 70; i++) B(r() < .3 ? '#ffe9b3' : '#8f86c8', r() * L, r() * g * .8, 1, 1); disc(B, '#4a4080', L * .34, g * .2, 11); disc(B, '#fff0c0', L * .34, g * .2, 8); disc(B, '#e8d49a', L * .34 + 2, g * .2 + 1, 2); disc(B, '#e8d49a', L * .34 - 4, g * .2 - 3, 1); }), .02]);
    const city = (q, lit, lo, hi, dens) => sheet(L, H, (B) => { for (let a = 0; a < L - 6;) { const w = 12 + Math.round(r() * 14), h = g * (lo + r() * (hi - lo)); B(q, a, g - h, w, h); if (r() < .4) B(q, a + 3, g - h - 4, 1, 4); for (let y = 3; y < h - 3; y += 5) for (let u = 2; u < w - 3; u += 4) if (r() < dens) B(lit[(r() * lit.length) | 0], a + u, g - h + y, 2, 3); a += w + 1; } });
    out.push([city('#2a2458', ['#5f4f96', '#7a62ac'], .4, .72, .35), .14], [city('#191535', ['#f8c85a', '#ffe9b3', '#ee8a3a'], .2, .5, .42), .38]);
    out.push([sheet(L, H, (B) => { B('#2f2a4a', 0, g, L, H - g); B('#6a618f', 0, g, L, 3); B('#4b4470', 0, g + 3, L, 2); for (let a = 4; a < L; a += 20) B('#d8c878', a, g + 14, 11, 2); for (let i = 0; i < 3; i++) { const a = 16 + i * L / 3; B('#0f0d22', a, g - 30, 2, 30); B('#0f0d22', a, g - 31, 9, 2); B('#ffe9b3', a + 5, g - 29, 5, 2); for (let y = 0; y < 27; y++) if (y % 2) B('rgba(255,233,179,.13)', a + 7 - y * .32, g - 27 + y, 2 + y * .64, 1); } }), 1]);
  } else if (kind === 2) {
    out.push([sky(['#58b8d0', '#3f9fc0', '#2f86b0', '#236c9c', '#1b5486']), 0]);
    out.push([sheet(L, H, (B) => { for (let i = 0; i < 6; i++) for (let y = 0; y < g; y++) if (y % 2) B('rgba(200,240,240,.16)', L * i / 6 + y * .5, y, 5 + i % 3 * 3, 1); }), .06]);
    out.push([sheet(L, H, (B) => { for (let a = 0; a < L; a++) { const u = a / L * TAU, h = 18 + Math.sin(u * 2) * 11 + Math.sin(u * 9) * 3; B('#1a4a78', a, g - h, 1, h); } for (let i = 0; i < 9; i++) { const a = r() * L, y = g * (.2 + r() * .5); const q = i % 3 ? '#1f5c8e' : '#e39a72'; B(q, a + 1, y - 1, 5, 4); B(q, a, y, 7, 2); B(q, a - 2, y - 1, 1, 4); B(q, a - 1, y, 1, 2); B('#0f2f52', a + 5, y, 1, 1); } }), .16]);
    out.push([sheet(L, H, (B) => { for (let i = 0; i < 13; i++) { const a = (i + r() * .7) / 13 * L, h = 12 + r() * 26, q = ['#2f8f6a', '#c65b72', '#e39a72', '#3fa35c'][i % 4]; if (i % 4 === 1 || i % 4 === 2) for (let k = 0; k < 4; k++) { const b = 5 + k * 3; B(q, a + k * 3 - 5, g - b - 3, 2, b + 3); B(q, a - 5, g - 4, 12, 4); } else for (let k = 0; k < h; k++) B(q, a + Math.sin(k * .45 + i) * 2.4, g - k, 3, 1); } }), .45]);
    out.push([sheet(L, H, (B) => { B('#d9c58a', 0, g, L, H - g); B('#f3e6b4', 0, g, L, 2); for (let i = 0; i < L / 2; i++) B(r() < .5 ? '#c6ae72' : '#efdfa6', r() * L, g + 4 + r() * (H - g), 2 + r() * 3, 1); for (let i = 0; i < 5; i++) { const a = r() * L; B('#f29cb4', a, g - 2, 5, 3); B('#fff8ea', a + 1, g - 3, 3, 1); } }), 1]);
  } else {
    out.push([sheet(L, H, (B) => { B('#e8c9a0', 0, 0, L, g); for (let a = 0; a < L; a += 16) B('#dfbb8e', a, 0, 8, g); for (let i = 0; i < 3; i++) { const a = 8 + i * L / 3; B('#fff6e2', a, g * .16, 34, 30); B('#8ecbe0', a + 2, g * .16 + 2, 30, 26); B('#fff8ea', a + 6, g * .16 + 8, 12, 3); B('#fff8ea', a + 9, g * .16 + 6, 6, 2); B('#fff6e2', a + 16, g * .16, 2, 30); B('#fff6e2', a, g * .16 + 14, 34, 2); B('#c9372f', a - 3, g * .16 - 2, 7, 26); B('#c9372f', a + 30, g * .16 - 2, 7, 26); B('#a62b25', a - 5, g * .16 - 4, 44, 3); } }), .3]);
    out.push([sheet(L, H, (B) => { const P = L / 3; B('#7a4632', 4, g - 34, 26, 34); B('#4e2a1c', 6, g - 32, 22, 13); B('#4e2a1c', 6, g - 16, 22, 13); 'd6423c 3f7fd0 f8d25a 3fa35c ee8a3a 7b4aa0'.split(' ').forEach((q, i) => { B('#' + q, 7 + i * 3, g - 29, 2, 10); B('#' + q, 24 - i * 3, g - 12, 2, 9); }); B('#2c3f7c', P + 4, g - 14, 34, 11); B('#3f7fd0', P + 4, g - 20, 34, 8); B('#3f7fd0', P, g - 14, 6, 11); B('#3f7fd0', P + 36, g - 14, 6, 11); B('#4e2a1c', P + 2, g - 3, 3, 3); B('#4e2a1c', P + 36, g - 3, 3, 3); B('#8a5a3a', P * 2 + 14, g - 9, 12, 9); B('#24614f', P * 2 + 19, g - 28, 2, 20); for (const [a, b, w] of [[10, -26, 9], [21, -30, 10], [12, -18, 8], [21, -20, 9]]) { B('#3fa35c', P * 2 + a, g + b, w, 4); B('#a6d75f', P * 2 + a + 1, g + b, w - 3, 1); } }), .62]);
    out.push([sheet(L, H, (B) => { B('#a8683e', 0, g, L, H - g); B('#fff6e2', 0, g - 3, L, 3); B('#d9b98c', 0, g - 1, L, 1); for (let y = g + 5; y < H; y += 6) { B('#8c5430', 0, y, L, 1); for (let a = r() * 30; a < L; a += 34) B('#8c5430', a, y - 5, 1, 5); } }), 1]);
  }
  return out.map(([c, s]) => ({ c, s, L: s ? L : W }));
}
/* 걸리는 물건: 돌, 고깔, 성게, 장난감 블록 */
const BUMP = [['..####..', '.#aaaa#.', '#aabbab#', '#bbbbbb#'], ['...##...', '...aa...', '..bbbb..', '..aaaa..', '.bbbbbb.', '########'], ['#..#..#.', '.#aaa#..', '#aabaa##', '.#aba#..', '#######.'], ['.aa..aa.', 'aaaaaaaa', 'abbbbbba', 'aaaaaaaa']], BC = [['#5b5566', '#b9b3ba', '#8a8494'], ['#a8421f', '#ee6a2d', '#fff8ea'], ['#1c1430', '#4b2f6a', '#7b4aa0'], ['#7a1f1c', '#d6423c', '#f07a6a']];
const GIFT = ['...##.##...', '..#a#b#a#..', '...#####...', '###########', '#aaaabaaaa#', '#aaaabaaaa#', '###########', '.#aaabaaa#.', '.#aaabaaa#.', '.#aaabaaa#.', '.#########.'];
const stamp = (rows, pal) => { const c = document.createElement('canvas'); c.width = rows[0].length; c.height = rows.length; const x = c.getContext('2d'); rows.forEach((r, y) => [...r].forEach((q, i) => { if (q === '.') return; x.fillStyle = pal['#ab'.indexOf(q)]; x.fillRect(i, y, 1, 1); })); return c; };

/* ═════ 노래 ═════ 여덟 마디를 되풀이한다. 친구 수만큼 악기가 는다 */
const CH = [[0, 4, 7], [7, 11, 14], [9, 12, 16], [5, 9, 12], [0, 4, 7], [4, 7, 11], [5, 9, 12], [7, 11, 14]], MEL = '7.4.7.c.b..7..4.9.c.b.9.7.......4.7.c.e.g..e..b.9.7.9.c.b.9.7...';
const hz = (s, o = 0) => 261.63 * 2 ** (s / 12 + o);
const song = {
  on: false, i: 0, at: 0,
  start() { this.on = true; this.i = 0; this.at = audio.now + .12; }, stop() { this.on = false; },
  chord() { return CH[((this.i / 8) | 0) % 8]; },
  tick(level, full) {
    if (!this.on || !audio.ctx || audio.ctx.state !== 'running') return; const d = 60 / 138 / 2; if (this.at < audio.now - .3) this.at = audio.now + .05;
    while (this.at < audio.now + .14) {
      const i = this.i % 64, c = CH[(i / 8) | 0], t = this.at, b = i % 8;
      if (b % 2 === 0) audio.tone({ freq: hz(c[b === 4 ? 2 : 0], -2), type: 'triangle', at: t, dur: d * 1.5, gain: .17, cutoff: 900 });
      audio.noise({ at: t, dur: b % 4 === 2 ? .07 : .022, gain: b % 4 === 2 ? .045 : .018, freq: b % 4 === 2 ? 1900 : 7000 });
      if (level > 0) audio.tone({ freq: hz(c[i % 3], i % 6 > 2 ? 1 : 0), type: 'square', at: t, dur: d * .5, gain: .014, cutoff: 2600, pan: -.4 });
      const m = MEL[i]; if (level > 1 && m !== '.') audio.tone({ freq: hz(parseInt(m, 36)), type: 'square', at: t, dur: d * 1.7, gain: .026, cutoff: 3200, send: .15 });
      if (level > 2 && b % 2) for (const s of c) audio.tone({ freq: hz(s), type: 'triangle', at: t, dur: d * .6, gain: .03, pan: .35 });
      if (level > 3 && m !== '.') { const q = parseInt(m, 36), w = [3, 4, 5].find((v) => c.some((s) => s % 12 === (q + v) % 12)); if (w) audio.tone({ freq: hz(q + w), type: 'triangle', at: t, dur: d * 1.5, gain: .035, pan: .2, send: .2 }); }
      if (full && b % 4 === 0) audio.tone({ freq: hz(c[0], 2), type: 'sine', at: t, dur: d * 3, gain: .03, send: .5 });
      this.i++; this.at += d;
    }
  }
};

/* ═════ 세상 ═════ */
export function makeWorld({ root, cv, tag, pips, names, sprites, source }) {
  const x = cv.getContext('2d'), gift = stamp(GIFT, ['#2a2333', '#d6423c', '#f8d25a']);
  let W = 0, H = 0, k = 1, g = 0, view = [], kind = 0, bump = null;
  const S = { on: false, phase: '', t: 0, run: 0, x: 0, sp: 44, dots: 0, got: 0, next: 60, slow: 0, trip: 0, safe: 0, fin: 0, won: false, tower: [], items: [], bits: [], glow: [], pieces: [], queue: 0 };
  const hero = () => S.tower[0], top = () => { const a = S.tower.at(-1); return a ? a.y + a.h : 0; };
  // 투명한 가장자리를 빼고 실제로 칠한 높이와 자리를 잰다
  const actor = (name, frames, fps) => { const n = frames[0].width, d = frames[0].getContext('2d').getImageData(0, 0, n, n).data; let t = n, b = 0, l = n, r = 0; for (let i = 0; i < n * n; i++) if (d[i * 4 + 3]) { const u = i % n, v = (i / n) | 0; t = Math.min(t, v); b = Math.max(b, v + 1); l = Math.min(l, u); r = Math.max(r, u + 1); } if (b <= t) { t = l = 0; b = r = n; } return { name, frames, fps, n, t, b, l, r, h: Math.max(3, b - t - 1), y: 0, v: 0, dx: 0, sq: 0, ph: Math.random() * 3 }; };
  function fit() {
    const w = innerWidth, h = innerHeight, n = source().n; k = clamp(Math.round(Math.min(w / 66, h / 100) * (16 / n) ** .55), 2, 12);
    W = Math.ceil(w / k); H = Math.ceil(h / k); cv.width = W; cv.height = H; cv.style.width = W * k + 'px'; cv.style.height = H * k + 'px'; g = Math.round(H * (w < h ? .7 : .8)); S.sp = clamp(W * .55, 36, 66); view = scenery(kind, W, H, g); bump = stamp(BUMP[kind], BC[kind]);
  }
  addEventListener('resize', () => { if (S.on) fit(); });
  const hx = () => Math.round(W * .3 - hero().n / 2), say = (t) => { tag.textContent = t; tag.classList.remove('is-in'); void tag.offsetWidth; tag.classList.add('is-in'); };
  const count = () => { [...pips.children].forEach((e, i) => e.classList.toggle('on', i < S.tower.length - 1)); pips.setAttribute('aria-label', `친구 ${S.tower.length - 1}명, 모두 ${names.length}명`); };

  function open(bg) {
    kind = bg; const src = source(); Object.assign(S, { on: true, phase: 'in', t: 0, run: 0, x: 0, dots: 0, got: 0, next: W * .9, slow: 0, trip: 0, safe: 2, fin: 0, won: false, items: [], bits: [], glow: [], queue: 0 });
    fit(); S.next = W * .75; S.tower = [actor('나', src.frames, src.fps)]; root.hidden = false; pips.replaceChildren(...names.map(() => document.createElement('i'))); count(); tag.classList.remove('is-in');
    const h = hero(), f = h.frames[0].getContext('2d').getImageData(0, 0, h.n, h.n).data; S.pieces = [];
    for (let i = 0; i < h.n * h.n; i++) if (f[i * 4 + 3]) { const [px, py, u] = src.cell(i % h.n, (i / h.n) | 0); S.pieces.push({ i, x: px / k, y: py / k, s: u / k, c: `rgb(${f[i * 4]},${f[i * 4 + 1]},${f[i * 4 + 2]})`, d: ((h.n - (i / h.n | 0)) * .012 + Math.random() * .16) }); }
    audio.tone({ freq: 220, slideTo: 1320, type: 'square', dur: .55, gain: .03, cutoff: 3000, send: .2 }); audio.noise({ dur: .7, freq: 500, slideTo: 4200, gain: .07, q: .7, send: .2 }); haptic([8, 30, 8]); song.start();
  }
  function close() { if (!S.on || S.phase === 'out') return; song.stop(); S.phase = 'out'; S.t = 0; audio.tone({ freq: 990, slideTo: 240, type: 'square', dur: .35, gain: .03, cutoff: 2600 }); }

  function hop() {
    if (!S.on || S.phase !== 'run') return; const h = hero(); if (S.trip > 0) { say('조각을 다시 맞추는 중이에요'); return; } if (h.y > .5 && h.air >= 2) return; h.air = h.y > .5 ? h.air + 1 : 1;
    const v = Math.sqrt(2 * G * (h.n * .55 + 12)) * (h.air === 2 ? .82 : 1); S.tower.forEach((a, i) => { a.v = v * (1 - i * .012); }); puff(hx() + h.n / 2, g - h.y, h.air === 2 ? 7 : 5);
    const s = [0, 4, 7][S.dots % 3]; audio.tone({ freq: hz(s, h.air === 2 ? 1 : 0), slideTo: hz(s + 12, h.air === 2 ? 1 : 0), type: 'square', dur: .12, gain: .035, cutoff: 3000 }); haptic(6);
  }
  const puff = (a, b, n) => { for (let i = 0; i < n; i++) S.bits.push({ x: a + R(-4, 4), y: b - 1, vx: R(-26, 16), vy: R(-22, -4), g: 50, c: kind === 1 ? '#b9a9e0' : '#fff8ea', s: 1 + (Math.random() < .4), t: 0, l: R(.25, .5) }); };
  const boom = (a, b, cs, n, v = 46) => { for (let i = 0; i < n; i++) { const q = R(0, TAU), z = R(.35, 1) * v; S.bits.push({ x: a, y: b, vx: Math.cos(q) * z, vy: Math.sin(q) * z - 14, g: 80, c: cs[(Math.random() * cs.length) | 0], s: 1 + (Math.random() < .45), t: 0, l: R(.5, 1.1) }); } };
  const pickNote = () => { const c = song.chord(), n = S.dots; audio.tone({ freq: hz(c[n % 3], 1 + ((n / 3 | 0) % 2)), type: 'square', dur: .09, gain: .032, cutoff: 5200, send: .25 }); audio.tone({ freq: hz(c[(n + 1) % 3], 2), type: 'triangle', at: audio.now + .055, dur: .16, gain: .06, send: .3 }); };

  /* 앞쪽 길에 놓을 것들 */
  const call = () => { S.got = 0; S.queue = 1; S.items = S.items.filter((o) => o.x - S.x < W + 4); S.next = S.x + W + 6; }; // 선물 상자를 바로 다음에 내보낸다
  function lay() {
    const at = S.next, left = names.length - (S.tower.length - 1); if (S.queue && left > 0) { S.items.push({ k: 'gift', x: at + 10 }); S.queue = 0; S.next = at + 60; return; }
    const n = hero().n, high = clamp(top() + n * .5, n, g - 12), m = Math.random(), put = (dx, y) => S.items.push({ k: 'dot', x: at + dx, y, c: DOTS[S.items.length % 7], p: Math.random() * 6 });
    if (S.run > 5 && m < .34) { S.items.push({ k: 'bump', x: at + 21 }); for (let i = 0; i < 5; i++) put(i * 11, n * .75 + Math.sin((i + .5) / 5 * Math.PI) * n * .95); S.next = at + 76; }
    else if (m < .7) { for (let i = 0; i < 4; i++) put(i * 9, n * .4); S.next = at + 58; }
    else { for (let i = 0; i < 4; i++) put(i * 8, Math.min(high, n * .5 + i * high / 4)); S.next = at + 60; }
  }
  function join() {
    const i = S.tower.length - 1, name = names[i]; if (name == null) return; const src = sprites(i), a = actor(name, src.frames, src.fps), h = hero(); a.y = h.h * .4; a.fly = 0; a.from = h.y; S.tower.push(a); S.slow = .55; say(`${name}이 올라탔어요`.replace(/([가-힣])이 /, (m, c) => c + ((c.charCodeAt(0) - 44032) % 28 ? '이 ' : '가 '))); count();
    boom(hx() + h.n, g - 8, ['#d6423c', '#f8d25a', '#fff8ea'], 26, 60); haptic([10, 30, 14]); [0, 4, 7, 12].forEach((s, j) => audio.tone({ freq: hz(s + i * 2, 1), type: 'square', at: audio.now + j * .06, dur: .12, gain: .04, cutoff: 4200, send: .3 }));
  }
  function finale() { S.won = true; S.fin = 6; say('탑이 다 쌓였어요'); haptic([20, 50, 20, 50, 40]); [0, 4, 7, 12, 16, 19, 24].forEach((s, j) => audio.tone({ freq: hz(s, 0), type: 'square', at: audio.now + j * .09, dur: .3, gain: .04, cutoff: 3600, send: .5 })); }
  function trip() {
    S.trip = 1.25; S.safe = 2.6; S.glow = []; let base = 0; const px = hx();
    for (const a of S.tower) { const f = a.frames[0].getContext('2d').getImageData(0, 0, a.n, a.n).data; a.bits = []; for (let i = 0; i < a.n * a.n; i++) if (f[i * 4 + 3]) { const u = i % a.n, v = (i / a.n) | 0; a.bits.push({ u, v, x: px + u, y: g - a.y - (a.b - v), vx: R(-30, 52), vy: R(-95, 10) - base * .4, c: `rgb(${f[i * 4]},${f[i * 4 + 1]},${f[i * 4 + 2]})` }); } base += a.h; }
    audio.noise({ dur: .32, freq: 900, slideTo: 240, gain: .2 }); for (let i = 0; i < 9; i++) audio.tone({ freq: 900 * .82 ** i * R(.94, 1.06), type: 'square', at: audio.now + .04 + i * .035, dur: .05, gain: .03, pan: R(-.5, .5) }); haptic([26, 20, 12]);
  }

  function step(dt) {
    const h = hero(); if (S.trip > 0) {
      const was = S.trip; S.trip -= dt; for (const a of S.tower) for (const b of a.bits) { if (S.trip > .45) { b.vy += G * dt; b.x += b.vx * dt; b.y += b.vy * dt; if (b.y > g - 1) { b.y = g - 1; b.vy *= -.34; b.vx *= .6; } } else { const e = 1 - Math.exp(-13 * dt); b.x = lerp(b.x, hx() + b.u, e); b.y = lerp(b.y, g - a.y - (a.b - b.v), e); } }
      if (was > .45 && S.trip <= .45) { let y = 0; for (const a of S.tower) { a.y = y; a.v = 0; y += a.h; } h.air = 0; audio.tone({ freq: 240, slideTo: 900, type: 'square', dur: .3, gain: .035, cutoff: 3000 }); } if (S.trip <= 0) { audio.tone({ freq: hz(12), type: 'triangle', dur: .2, gain: .1, send: .3 }); S.tower.forEach((a) => { a.sq = 1; }); } return;
    }
    S.run += dt; S.safe = Math.max(0, S.safe - dt); S.x += S.sp * dt; while (S.next < S.x + W + 16) lay();
    h.y += h.v * dt; h.v -= G * dt; if (h.y <= 0) { if (h.v < -40) { h.sq = 1; puff(hx() + h.n / 2, g, 6); audio.noise({ dur: .05, freq: 320, gain: .1 }); } h.y = 0; h.v = 0; h.air = 0; }
    let base = h.y + h.h; S.tower.forEach((a, i) => { // 위에 탄 친구는 아래 친구를 조금 늦게 따라가 탑이 말랑하게 늘었다 줄어든다
      a.sq = Math.max(0, a.sq - dt * 6); if (!i) return; if (a.fly != null) { a.fly += dt / .55; const e = Math.min(1, a.fly); a.y = lerp(h.y * .2, base, e) + Math.sin(e * Math.PI) * 22; if (e >= 1) { a.fly = null; a.v = 0; for (const b of S.tower) b.sq = 1; audio.tone({ freq: 170, slideTo: 90, type: 'triangle', dur: .14, gain: .2 }); if (S.tower.length > names.length && !S.won) finale(); } base = a.y + a.h; return; }
      a.v += (base - a.y) * 420 * dt - a.v * 17 * dt; a.y += a.v * dt; a.y = Math.max(a.y, base - a.h * .4); base = a.y + a.h; a.dx = Math.sin(S.run * 3.1 - i * .55) * i * .42 - clamp(h.v * .012, -1, 1) * i * .3; });
    const px = hx(), L = px + h.l, Rr = px + h.r;
    for (const o of S.items) {
      const X = o.x - S.x; if (o.k === 'dot') { if (o.got) continue; if (X + 2 > L - 2 && X - 2 < Rr + 2 && o.y + 2 > h.y && o.y - 2 < top()) { o.got = 1; S.dots++; if (++S.got >= 7) { call(); if (S.won) S.fin = Math.max(S.fin, 1.1); } boom(X, g - o.y, [o.c, '#fff8ea'], 7, 30); pickNote(); haptic(4); } }
      else if (o.k === 'gift') { if (!o.got && X < Rr) { o.got = 1; join(); } } else if (!S.safe && !o.got && X + 3 < Rr - 2 && X + 5 > L + 3 && h.y < bump.height - 2) { o.got = 1; trip(); }
    } S.items = S.items.filter((o) => o.x - S.x > -20 && !(o.k === 'dot' && o.got));
  }

  const blit = (a, i, px) => { const f = a.frames[reduced() ? 0 : Math.floor((S.run + a.ph * (i ? 1 : 0)) * a.fps) % a.frames.length], q = Math.round(a.sq * a.n * .14), c = px + Math.round(a.dx), y = Math.round(g - a.y - a.b); x.drawImage(f, c - (q >> 1), y + q, a.n + q, a.n - q); };
  function paint(dt) {
    x.imageSmoothingEnabled = false; x.globalAlpha = 1; x.clearRect(0, 0, W, H); for (const v of view) { let o = v.s ? -Math.floor(S.x * v.s) % v.L : 0; for (; o < W; o += v.L) x.drawImage(v.c, o, 0); }
    if (S.fin > 0) { S.fin -= dt; if (!reduced() && Math.random() < dt * 5) { const a = R(W * .1, W * .95), b = R(H * .06, g * .55), q = DOTS[(Math.random() * 7) | 0]; boom(a, b, [q, q, '#fff8ea'], 34, 58); audio.noise({ dur: .22, freq: R(500, 900), slideTo: 180, gain: .07, send: .4, pan: a / W * 2 - 1 }); audio.tone({ freq: hz([0, 4, 7, 9][(Math.random() * 4) | 0], 2), type: 'sine', dur: .3, gain: .03, send: .6 }); } }
    for (const o of S.items) { const X = Math.round(o.x - S.x); if (X > W + 14) continue; if (o.k === 'dot') { const y = Math.round(g - o.y + Math.sin(S.run * 5 + o.p) * 1.2); x.fillStyle = '#2a2333'; x.fillRect(X - 3, y - 2, 6, 4); x.fillRect(X - 2, y - 3, 4, 6); x.fillStyle = o.c; x.fillRect(X - 2, y - 2, 4, 4); x.fillStyle = '#fff8ea'; x.fillRect(X - 1, y - 2, 1, 1); } else if (o.k === 'gift') { if (!o.got) x.drawImage(gift, X, Math.round(g - 11 - Math.abs(Math.sin(S.run * 5)) * 2)); } else x.drawImage(bump, X, g - bump.height + 1); }
    if (S.phase === 'run') { const px = hx(), h = hero(); x.fillStyle = 'rgba(20,16,30,.3)'; const w = h.n * .7 * clamp(1 - h.y / 60, .4, 1); if (S.trip <= 0) x.fillRect(Math.round(px + h.n / 2 - w / 2), g, Math.round(w), 2); if (S.trip > 0) for (const a of S.tower) for (const b of a.bits) { x.fillStyle = b.c; x.fillRect(Math.round(b.x), Math.round(b.y), 1, 1); } else for (let i = S.tower.length - 1; i >= 0; i--) blit(S.tower[i], i, px); }
    for (const b of S.bits) { b.t += dt; b.vy += b.g * dt; b.x += (b.vx - (S.phase === 'run' ? S.sp * .3 : 0)) * dt; b.y += b.vy * dt; if (b.t < b.l * .75 || (b.t * 30 | 0) % 2) { x.fillStyle = b.c; x.fillRect(Math.round(b.x), Math.round(b.y), b.s, b.s); } } S.bits = S.bits.filter((b) => b.t < b.l && b.y < H);
    if (S.phase !== 'run') { // 바둑판무늬로 녹아들며 종이의 점들이 날아온다 (닫을 때는 거꾸로)
      const T = S.phase === 'in' ? S.t / .75 : 1 - S.t / .5, h = hero(), px = hx(); if (T < 1.4) { x.globalCompositeOperation = 'destination-out'; x.fillStyle = '#000'; for (let y = 0; y < H; y += 2) for (let a = 0; a < W; a += 2) if (BAYER[(y / 2 % 4) * 4 + a / 2 % 4] / 16 + y / H * .4 > T * 1.4) x.fillRect(a, y, 2, 2); x.globalCompositeOperation = 'source-over'; }
      for (const p of S.pieces) { const u = clamp(S.phase === 'in' ? (S.t - p.d) / .55 : 1 - S.t / .5), e = u * u * (3 - 2 * u), s = Math.max(1, Math.round(lerp(p.s, 1, e))); x.fillStyle = p.c; x.fillRect(Math.round(lerp(p.x, px + p.i % h.n, e)), Math.round(lerp(p.y, g - h.b + (p.i / h.n | 0), e) - Math.sin(e * Math.PI) * H * .22), s, s); }
    }
  }
  return {
    S, open, close, hop, trip, get size() { return { W, H, k, g }; }, give: () => call(), top,
    frame(dt) {
      if (!S.on) return false; S.slow = Math.max(0, S.slow - dt); const d = dt * (S.slow > 0 ? .45 : 1) * (reduced() ? .7 : 1); S.t += dt;
      if (S.phase === 'in' && S.t > (reduced() ? .1 : .95)) { S.phase = 'run'; hero().sq = 1; puff(hx() + hero().n / 2, g, 10); audio.tone({ freq: 150, slideTo: 80, type: 'triangle', dur: .16, gain: .22 }); say('톡 누르면 뛰어요'); }
      if (S.phase === 'out' && S.t > .5) { S.on = false; S.phase = ''; root.hidden = true; return false; }
      if (S.phase === 'run') step(d); song.tick(S.tower.length - 1, S.fin > 0); paint(d); return true;
    }
  };
}
