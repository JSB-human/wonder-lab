// 한 쪽을 다 깨면 찢긴 조각이 다시 모여 그림이 되고, 그 그림이 살아 움직인다
import { BW, BH, INK, brick, poly, lit } from './paper.js';
import { clamp, lerp, audio } from '../lib/kit.js';

const W = 480, S = Math.sin, C = Math.cos, io = (k) => { k = clamp(k); return k * k * (3 - 2 * k); };
const back = (k) => { k = clamp(k); return 1 + 2.4 * (k - 1) ** 3 + 1.4 * (k - 1) ** 2; };
export const JOIN = 1.15; // 조각이 다 모이는 때. 그 뒤로 그림이 움직인다

const eye = (x, a, b, r, lx, ly, shut) => { x.fillStyle = 'rgba(50,20,10,.3)'; x.beginPath(); x.arc(a + 1.5, b + 3, r, 0, 7); x.fill(); x.fillStyle = '#fffaf0'; x.beginPath(); x.arc(a, b, r, 0, 7); x.fill(); if (shut) { x.strokeStyle = '#3a2a1e'; x.lineWidth = r * .24; x.lineCap = 'round'; x.beginPath(); x.arc(a, b + r * .25, r * .55, Math.PI * 1.1, Math.PI * 1.9); x.stroke(); return; } x.fillStyle = '#2b1f1a'; x.beginPath(); x.arc(a + lx * r * .36, b + ly * r * .36, r * .58, 0, 7); x.fill(); x.fillStyle = '#fff'; x.beginPath(); x.arc(a + lx * r * .36 - r * .2, b + ly * r * .36 - r * .24, r * .18, 0, 7); x.fill(); };
export { eye };
function fly(x, a, b, t, c, s) { // 종이 나비
  x.save(); x.translate(a, b); x.rotate(S(t * 1.7) * .4); x.scale(s, s); const w = .25 + .75 * Math.abs(S(t * 9));
  for (const m of [-1, 1]) { x.save(); x.scale(m * w, 1); poly(x, [[1, 0], [17, -17], [22, -4], [10, 3]], c); poly(x, [[1, 0], [17, -17], [10, -4]], lit(c, .3)); poly(x, [[1, 1], [13, 5], [10, 16], [3, 9]], lit(c, -.14)); x.restore(); }
  poly(x, [[0, -9], [2.4, 0], [0, 12], [-2.4, 0]], '#4a2f22'); x.restore();
}
function gull(x, a, b, t, s) { x.save(); x.translate(a, b); x.scale(s, s); const w = S(t * 7) * 9; poly(x, [[0, 0], [-13, -8 - w], [-27, -2 - w], [-10, 3]], '#fffaf0'); poly(x, [[0, 0], [13, -8 - w], [27, -2 - w], [10, 3]], '#e6dcc6'); poly(x, [[-5, 1], [5, 1], [0, 6]], '#fffaf0'); x.restore(); }
function puff(x, a, b, r, c) { x.fillStyle = lit(c, -.12); x.beginPath(); x.arc(a + r * .1, b + r * .16, r, 0, 7); x.fill(); x.fillStyle = c; x.beginPath(); x.arc(a, b, r, 0, 7); x.fill(); }
function say(x, s, a, b, k) { if (k <= 0) return; x.save(); x.translate(a, b); x.scale(k, k); x.font = '30px Jua, sans-serif'; const w = x.measureText(s).width + 34; x.fillStyle = 'rgba(60,25,10,.28)'; x.fillRect(-w / 2 + 3, -25, w, 46); x.fillStyle = '#fff8ea'; x.fillRect(-w / 2, -29, w, 46); poly(x, [[-9, 16], [11, 16], [-6, 30]], '#fff8ea'); x.fillStyle = '#a83020'; x.textAlign = 'center'; x.fillText(s, 0, 5); x.restore(); }

/* all: 그림 전체 [가로, 세로, 기울기, 너비, 키]. one: 벽돌 하나 [가로, 세로, 기울기]. stay: 전체와 따로 노는 벽돌 */
const LIVE = [
  { all: (t) => [0, 0, 0, 1 - .05 * S(t * 6) * Math.exp(-t), 1 + .12 * S(t * 6) * Math.exp(-t)], // 튤립이 바람에 흔들리고 나비가 난다
    one: (t, b, n) => { const u = (n - 1 - b.r) / (n - 1), a = S(t * 2.6 + (b.c > 4 ? 1 : 0)); return [a * 24 * u * u, Math.abs(a) * 5 * u * u, a * .16 * u]; },
    front: (x, t, P) => { for (let i = 0; i < 6; i++) { const k = io((t - .12 * i) * .9), a = t * (1 + i * .12) + i * 1.9; if (k > 0) fly(x, lerp(i % 2 ? 345 : 130, W / 2 + C(a) * (80 + i * 24), k), lerp(P.top + 30, P.top + 20 + S(a * 1.4) * 80 - k * 20, k), t + i, [INK.y, INK.k, INK.b, INK.o, INK.p, INK.t][i], k * (.9 + (i % 3) * .3)); } } },
  { stay: (b) => b.r === 8, // 돛단배가 물결을 타고 떠난다
    all: (t) => [io((t - .7) / 2.1) * 520, S(t * 3.4) * 7 - 4, S(t * 2.6) * .09, 1, 1], one: (t, b) => (b.r === 8 ? [S(t * 2 + b.c) * 9, S(t * 3.4 + b.c * .9) * 8, S(t * 3 + b.c) * .12] : b.r < 5 ? [S(t * 5 + b.r) * 3 * (1 - Math.abs(b.c - 4) / 6), 0, 0] : [0, 0, 0]),
    front: (x, t, P) => { for (let i = 0; i < 4; i++) gull(x, -60 + t * (150 + i * 26) - i * 34, P.top + 26 + i * 25 + S(t * 2 + i) * 12, t + i, .8 + (i % 2) * .5); } },
  { all: (t) => [0, t > 1.5 && t < 2.1 ? -S((t - 1.5) / .6 * Math.PI) * 70 : 0, S(t * 2.6) * .1, 1 + (t > 2.1 ? S((t - 2.1) * 16) * .1 * Math.exp(-(t - 2.1) * 5) : 0), 1 - (t > 2.1 ? S((t - 2.1) * 16) * .16 * Math.exp(-(t - 2.1) * 5) : 0)], // 고양이가 눈을 뜬다
    one: (t, b) => (b.r < 2 ? [0, 0, S(t * 13) * .22 * (t % 1.2 < .4 ? 1 : 0)] : [0, 0, 0]),
    group: (x, t, P) => { const y = P.top + 3.5 * 24.2, shut = t < .25, wink = t > 1 && t < 1.4; eye(x, 128, y, 29, S(t * 2.6), .2, shut); eye(x, 352, y, 29, S(t * 2.6), .2, shut || wink); x.strokeStyle = '#4a2f22'; x.lineWidth = 3; x.lineCap = 'round'; x.beginPath(); for (const m of [-1, 1]) for (let i = -1; i < 2; i++) { x.moveTo(240 + m * 112, y + 44 + i * 9); x.lineTo(240 + m * (206 + S(t * 6) * 5), y + 40 + i * 20); } x.moveTo(212, y + 64); x.quadraticCurveTo(226, y + 80, 240, y + 64); x.quadraticCurveTo(254, y + 80, 268, y + 64); x.stroke(); },
    front: (x, t, P) => say(x, '야옹', 330, P.top - 40, back((t - .45) * 4)) },
  { all: (t) => { const k = io((t - .9) / 1.1), m = io((t - 2.05) / .9); return [k < 1 ? -k * 560 : 560 - m * 560, S(t * 3) * 10, S(t * 3 + 1) * .07, 1, 1]; }, // 물고기가 한 바퀴 돌아온다
    one: (t, b) => (b.r === 7 ? [0, 0, 0] : [0, S(t * 11 - b.c * .75) * (2 + b.c * 1.9), C(t * 11 - b.c * .75) * .07 * b.c * .3]), stay: (b) => b.r === 7,
    group: (x, t, P) => eye(x, 14 + 2.4 * 45.3, P.top + 2.4 * 24.2, 17, -.6, S(t * 3), t % 1.7 > 1.56),
    front: (x, t, P) => { x.lineWidth = 3; for (let i = 0; i < 16; i++) { const q = t * .75 - i * .13; if (q < 0 || q > 1.5) continue; const r = 5 + (i * 7) % 13; x.strokeStyle = `rgba(255,255,250,${.9 * clamp((1.5 - q) * 3)})`; x.beginPath(); x.arc(60 + (i * 97) % 380 + S(q * 7 + i) * 12, P.bot + 90 - q * 330, r, 0, 7); x.stroke(); x.beginPath(); x.arc(60 + (i * 97) % 380 + S(q * 7 + i) * 12, P.bot + 90 - q * 330, r * .6, 3.4, 4.6); x.stroke(); } } },
  { all: (t) => [0, 0, 0, 1 + .03 * S(t * 7), 1 - .045 * S(t * 7)], one: () => [0, 0, 0], // 저녁이 되고 창에 불이 켜진다
    behind: (x, t, P) => { const k = io(t * 1.4); x.fillStyle = `rgba(34,24,70,${.62 * k})`; x.fillRect(-20, -20, W + 40, P.H + 40); for (let i = 0; i < 30; i++) { const r = 2 + (i * 5) % 4 + S(t * 4 + i) * 1.4; x.globalAlpha = k; poly(x, [[(i * 137) % W, (i * 71) % 330 + 20 - r * 1.9], [(i * 137) % W + r * .7, (i * 71) % 330 + 20], [(i * 137) % W, (i * 71) % 330 + 20 + r * 1.9], [(i * 137) % W - r * .7, (i * 71) % 330 + 20]], '#ffe9a8'); } x.globalAlpha = 1; for (let i = 0; i < 9; i++) { const q = t * .7 - i * .16; if (q > 0) puff(x, 122 + S(q * 4 + i) * 16 + q * 24, P.top + 24 - q * 150, 9 + q * 17, '#efe4ee'); } },
    group: (x, t, P) => { x.globalCompositeOperation = 'lighter'; for (const [i, c] of [[0, 2.5], [1, 7]].entries()) { const k = clamp((t - .4 - i * .35) * 6); if (!k) continue; const a = 14 + (i ? 7 : 2.5) * 45.3, b = P.top + 7 * 24.2, g = x.createRadialGradient(a, b, 4, a, b, 108); g.addColorStop(0, `rgba(255,190,80,${.75 * k})`); g.addColorStop(1, 'rgba(255,150,50,0)'); x.fillStyle = g; x.fillRect(a - 108, b - 108, 216, 216); } x.globalCompositeOperation = 'source-over'; } },
  { all: (t) => [t < .95 ? S(t * 70) * 5 * t : 0, t < .95 ? 0 : -((t - .95) ** 2) * 560, 0, 1, t < .95 ? 1 - .06 * io(t) : 1.05], // 로켓이 떠난다
    one: (t, b) => (b.r > 7 ? [S(t * 60 + b.c) * 4, Math.abs(S(t * 34 + b.c)) * 12, 0] : [0, 0, 0]),
    behind: (x, t, P) => { const up = t < .95 ? 0 : -((t - .95) ** 2) * 560; if (t > .5) for (let i = 0; i < 5; i++) { const w = (5 - i) * 15, l = (90 + S(t * 50 + i) * 26) * clamp((t - .5) * 3) * (1.7 - i * .2); poly(x, [[W / 2 - w, P.bot - 30 + up], [W / 2 + w, P.bot - 30 + up], [W / 2 + S(t * 40) * 9, P.bot + l + up]], ['#d8432f', '#ee8a3a', '#f3c44a', '#ffe9a8', '#fffaf0'][i]); } },
    front: (x, t, P) => { for (let i = 0; i < 34; i++) { const q = t - .5 - i * .035; if (q < 0) continue; const m = i % 2 ? 1 : -1, d = 1 - Math.exp(-q * 2.6); puff(x, W / 2 + m * d * (40 + (i * 53) % 230), P.bot + 52 - d * ((i * 31) % 74), 14 + d * (22 + (i * 17) % 22), i % 3 ? '#fff6e6' : '#f0dcc2'); } } },
  { stay: (b) => b.r === 7, all: (t) => [0, -io((t - .8) / 2) * 560 - Math.abs(S(t * 7)) * 8, 0, 1, 1], // 두 마리 학이 난다
    one: (t, b) => { if (b.r === 7) return [0, 0, 0]; const m = b.c < 5 ? -1 : 1, d = Math.abs(b.c - (b.c < 5 ? 3 : 6)), k = clamp(t * 2); return [m * io((t - .8) / 2) * 60, b.r < 5 ? S(t * 8) * d * 15 * k : 0, b.r < 5 ? m * S(t * 8) * .16 * d * k : 0]; },
    behind: (x, t, P) => { const k = io(t * .8); x.fillStyle = '#e8705a'; x.globalAlpha = .9 * k; x.beginPath(); x.arc(W / 2, P.top + 110, 60 + 110 * k, 0, 7); x.fill(); x.globalAlpha = 1; },
    front: (x, t, P) => { for (let i = 0; i < 7; i++) { const q = t - .7 - i * .14; if (q > 0) gull(x, W * (.1 + i * .135) + S(q * 2 + i) * 14, P.bot + 170 - q * 300, t + i * .7, .9 + (i % 3) * .3); } } }
];
const plain = (b) => brick(b.type === 'x' || b.type === 'q' ? 'w' : b.color, 'n', b.v);
const tone = new Map(); // 폭죽·선물 자리는 이웃 벽돌 색으로 채운다
const fill = (all, b) => { if (b.type !== 'x' && b.type !== 'q') return plain(b); const k = `${all.length}${b.r}${b.c}`; if (!tone.has(k)) { const n = all.filter((q) => q.o !== 'x' && q.o !== 'q' && q.o !== 'f' && Math.abs(q.r - b.r) + Math.abs(q.c - b.c) < 3).sort((p, q) => Math.abs(p.r - b.r) + Math.abs(p.c - b.c) * 1.01 - Math.abs(q.r - b.r) - Math.abs(q.c - b.c) * 1.01)[0]; tone.set(k, n ? n.color : 'y'); } return brick(tone.get(k), 'n', b.v); };

/** bricks: 그 쪽의 벽돌 전부, t: 다 깬 뒤 흐른 시간 */
export function drawAlive(x, stage, bricks, t, H, still) {
  const L = LIVE[stage]; if (!L) return; const all = bricks.filter((b) => b.o !== 'f'), rows = Math.max(...all.map((b) => b.r)) + 1, top0 = Math.min(...all.map((b) => b.y)), top = lerp(top0, H * .47 - rows * 12.1, io((t - .2) / .9)), bot = top + rows * 24.2, a = Math.max(0, t - JOIN) * (still ? .5 : 1), P = { top, bot, H };
  if (a > 0) L.behind?.(x, a, P);
  const G = a > 0 ? L.all(a) : [0, 0, 0, 1, 1], put = (b) => { const i = (b.r * 10 + b.c) / (rows * 10), k = back((t - .12 - i * .62) / .4); if (t < .12 + i * .62) return; const d = a > 0 ? L.one(a, b, rows) : [0, 0, 0], img = fill(all, b), p = img.pad, sd = Math.sin(b.r * 7.3 + b.c * 3.1); x.save(); x.translate(lerp(W / 2 + sd * 260, b.bx + BW / 2, k) + d[0], lerp(H + 60, top + b.r * 24.2 + BH / 2, k) + d[1]); x.rotate(d[2] + (1 - k) * sd * 5); x.drawImage(img, -BW / 2 - p, -BH / 2 - p, BW + p * 2, BH + p * 2); x.restore(); };
  for (const b of all) if (L.stay?.(b)) put(b);
  x.save(); x.translate(W / 2 + G[0], bot + G[1]); x.rotate(G[2]); x.scale(G[3], G[4]); x.translate(-W / 2, -bot); for (const b of all) if (!L.stay?.(b)) put(b); if (a > 0) L.group?.(x, a, P); x.restore();
  if (a > 0) L.front?.(x, a, P);
}
/** 살아나는 순간의 소리 */
export function voice(stage, note) {
  const at = audio.now, P = (o) => audio.tone({ ...o, at: at + (o.at || 0) }), N = (o) => audio.noise({ ...o, at: at + (o.at || 0) });
  if (stage === 0) [0, 2, 4, 6, 5, 7, 9, 11, 10, 12].forEach((n, i) => P({ at: i * .14, freq: note(n), dur: .5, gain: .09, type: 'triangle', send: .5, pan: S(i) * .5 }));
  else if (stage === 1) { for (let i = 0; i < 3; i++) N({ at: i * .8, dur: .9, gain: .16, band: 'lowpass', freq: 500, slideTo: 1500, send: .2 }); for (const d of [.5, 1.2]) for (const f of [220, 277]) P({ at: d, freq: f, dur: .55, gain: .09, type: 'square', cutoff: 700, send: .4 }); [4, 7, 9, 12].forEach((n, i) => P({ at: .2 + i * .3, freq: note(n), dur: .5, gain: .07, type: 'triangle', send: .4 })); }
  else if (stage === 2) { P({ at: .45, freq: 520, slideTo: 860, dur: .2, gain: .12, type: 'sawtooth', cutoff: 1900 }); P({ at: .63, freq: 860, slideTo: 440, dur: .42, gain: .13, type: 'sawtooth', cutoff: 1600, send: .2 }); [0, 4, 2, 5, 4, 7].forEach((n, i) => P({ at: 1.1 + i * .16, freq: note(n), dur: .16, gain: .08, type: 'triangle', send: .2 })); P({ at: 2.1, freq: 150, slideTo: 80, dur: .2, gain: .25 }); }
  else if (stage === 3) for (let i = 0; i < 14; i++) P({ at: i * .19, freq: 300 + (i * 173) % 620, slideTo: 700 + (i * 211) % 900, dur: .1, gain: .1, send: .35, pan: S(i * 2) * .6 });
  else if (stage === 4) { [9, 7, 5, 7, 9, 12].forEach((n, i) => P({ at: .4 + i * .3, freq: note(n) * .5, dur: .9, gain: .1, type: 'triangle', send: .5 })); for (let i = 0; i < 9; i++) P({ at: .5 + i * .26, freq: 4100, dur: .06, gain: .02, detune: (i % 2) * 40 }); }
  else if (stage === 5) { N({ dur: 1.1, gain: .22, band: 'lowpass', freq: 120, slideTo: 420 }); N({ at: .95, dur: 1.8, gain: .42, band: 'lowpass', freq: 900, slideTo: 260, send: .3 }); P({ at: .95, freq: 110, slideTo: 880, dur: 1.7, gain: .1, type: 'sawtooth', cutoff: 1300, send: .3 }); }
  else if (stage === 6) { for (let i = 0; i < 7; i++) N({ at: i * .39, dur: .22, gain: .16, freq: 500, slideTo: 1100, q: .6, pan: i % 2 ? .4 : -.4 }); [4, 6, 7, 9, 11, 14].forEach((n, i) => P({ at: .3 + i * .36, freq: note(n), dur: .8, gain: .08, send: .6 })); }
}
/** 마지막 쪽을 덮을 때: 책 속 그림들이 줄지어 지나간다 */
const minis = [];
export function parade(x, t, H, maps) {
  if (!minis.length) for (const S0 of maps.slice(0, 7)) { const c = document.createElement('canvas'), m = S0.map.filter((r) => r.replace(/[.#]/g, '')); c.width = 260; c.height = m.length * 28 + 8; const y = c.getContext('2d'); m.forEach((row, r) => [...row].forEach((ch, k) => { if (ch === '.' || ch === '#') return; const col = INK[ch.toLowerCase()] || m[r][k - 1] && INK[m[r][k - 1].toLowerCase()] || INK.y, X = 4 + k * 25, Y = 4 + r * 28 * .52 * 1; y.fillStyle = 'rgba(40,10,5,.3)'; y.fillRect(X + 2, Y + 4, 24, 13.6); poly(y, [[X, Y], [X + 24, Y], [X + 24, Y + 13.6], [X, Y + 13.6]], col); poly(y, [[X, Y], [X + 24, Y], [X, Y + 13.6]], lit(col, .2)); })); c.hh = m.length * 28 * .52 + 8; minis.push(c); }
  minis.forEach((c, i) => { const span = W + 7 * 130, q = ((t * 74 - i * 130) % span + span) % span - 130; if (t * 74 < i * 130 + 1) return; const w = 118, s = w / 260, hop = Math.abs(S(t * 4 + i * 1.1)) * 26; x.save(); x.translate(q + w / 2, H * .93 - hop); x.rotate(S(t * 4 + i * 1.1) * .12); x.drawImage(c, 0, 0, 260, c.hh, -w / 2, -c.hh * s, w, c.hh * s); x.restore(); });
}
