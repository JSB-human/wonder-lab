import { $, $$, clamp, damp, loop, fitCanvas, audio, reduced, rng, haptic, pointIn, savePNG } from '../lib/kit.js';
const lab = window.WonderLab, KEY = 'wl-spirograph', TAU = Math.PI * 2, gcd = (a, b) => (b ? gcd(b, a % b) : a);

/* ═════ 부품 ═════ 길이 단위: 톱니 1개 = 반지름 1. 틀 105의 이뿌리 반지름이 105다 */
const RINGS = [{ R: 105, n: '105 안쪽' }, { R: 96, n: '96 안쪽' }, { R: 48, out: true, n: '48 바깥' }], GEARS = [20, 24, 30, 32, 40, 45, 52, 56, 60, 63, 72, 80], EXT = 119;
const HUE = [204, 350, 42, 150, 268, 18, 190, 320, 90, 225, 5, 170];
const holesOf = (r) => { const s = Math.max(3, (r - 11) / 11), o = []; for (let d = r - 6, j = 0; d >= 4.5; d -= s, j++) o.push({ d, a: j * 0.66 }); return o; };
/* 이름, 흰 종이 색 둘, 남색 종이 색 둘. 한 줄이 가운데에서 바깥으로 가며 앞 색에서 뒤 색으로 물든다 */
const INKS = [['검정', '#4a4c58', '#17181d', '#fff6e2', '#c3d2f4'], ['파랑', '#2f8fd0', '#1a3f9a', '#8fdcff', '#4f86ff'], ['빨강', '#ef6a4a', '#b31f45', '#ffab78', '#ff4674'], ['초록', '#5aa53a', '#0c6a5a', '#d0f07f', '#25c79f'], ['보라', '#b04fc0', '#4a2a94', '#ffa6ea', '#9470ff'], ['주황', '#eda11f', '#cf4d1a', '#ffe596', '#ff9c2c']];
/* 톱니 반지름 r인 바퀴가 틀 안(밖)을 미끄러지지 않고 구른 각 t에서의 바퀴 중심, 바퀴 회전, 펜 위치 */
const spin = (L, t) => (L.out ? ((L.R + L.r) / L.r) * t + Math.PI : (-(L.R - L.r) / L.r) * t);
function at(L, t) { const c = L.out ? L.R + L.r : L.R - L.r, h = L.ph || 0, s = spin(L, t) + L.a + h; return [c * Math.cos(t + h) + L.d * Math.cos(s), c * Math.sin(t + h) + L.d * Math.sin(s)]; }
const info = (R, r) => { const g = gcd(R, r); return { lcm: (R * r) / g, turns: r / g, petals: R / g, end: (TAU * r) / g }; };
const pathOf = new Map();
function gearPath(n, inner) { const k = n + (inner ? 'i' : ''); if (pathOf.has(k)) return pathOf.get(k); const p = new Path2D(), a = TAU / n, lo = n - 1.75, hi = n + 1.55; for (let i = 0; i < n; i++) { const c = i * a, q = inner ? 0.5 : 0; for (const [f, r] of [[-0.31, lo], [-0.15, hi], [0.15, hi], [0.31, lo]]) { const s = c + (f + q * 0) * a, rr = inner ? r + 0.35 : r; p[i || f !== -0.31 ? 'lineTo' : 'moveTo'](rr * Math.cos(s), rr * Math.sin(s)); } } p.closePath(); pathOf.set(k, p); return p; }

/* ═════ 상태 ═════ */
/* 저절로 그리는 그림: 한 줄이 [틀, 톱니, 구멍, 색, 옮긴 톱니 수]. 다섯 줄이 겹치면 한 장이 끝난다 */
const SHOWS = [
  [[1, 56, 0, 5, 0], [1, 56, 2, 2, 0], [1, 56, 4, 4, 0], [1, 24, 0, 1, 0], [1, 24, 0, 1, 12]],
  [[0, 63, 2, 5, 0], [0, 63, 2, 2, 10], [0, 56, 3, 1, 0], [0, 45, 0, 4, 0], [0, 24, 0, 0, 0]],
  [[1, 80, 0, 1, 0], [1, 40, 1, 5, 0], [1, 80, 0, 4, 8], [1, 40, 2, 2, 4], [1, 52, 4, 0, 0]],
  [[1, 52, 2, 1, 0], [1, 60, 1, 5, 0], [1, 60, 1, 2, 6], [1, 72, 1, 4, 4], [1, 20, 0, 3, 0]],
  [[0, 63, 0, 2, 0], [0, 63, 0, 5, 7], [0, 63, 0, 4, 14], [0, 40, 3, 1, 0], [0, 20, 0, 0, 0]]
];
let ring = 1, gear = 8, hole = 1, col = 5, nib = 0, dark = true, phase = 0, layers = [], undo = [], L = null, t = 0, auto = false, vel = 0, fast = false, done = false, show = null, wait = 0, album = [], slot = 0;
const won = new Set(lab?.load().spirograph?.cards || []);
const CARDS = [[1, 72, 1], [1, 60, 1], [0, 63, 2], [0, 45, 1], [1, 40, 3], [2, 32, 1], [2, 30, 1], [1, 52, 0]].map(([g, r, h]) => { const q = RINGS[g], o = holesOf(r)[h]; return { R: q.R, out: q.out, r, d: o.d, a: o.a, ph: 0, ...info(q.R, r) }; });
const cfg = () => { const h = holesOf(GEARS[gear])[hole]; return { R: RINGS[ring].R, out: !!RINGS[ring].out, r: GEARS[gear], d: h.d, a: h.a, ph: (phase * TAU) / RINGS[ring].R, col, nib, t0: 0, t1: 0 }; };
const span = (l) => l.t1 - l.t0, all = () => (L ? [...layers, L] : layers);
const store = () => { try { localStorage.setItem(KEY, JSON.stringify({ v: 2, layers: all().filter((l) => span(l) > 0.05), dark, album, slot, show: show && show.rec })); } catch { /* 저장 공간이 없어도 그리기는 계속된다 */ } };
/** 부품을 바꾸면 새 선을 시작한다. 다 그린 선과 손으로 그린 선은 종이에 남고, 저절로 그리다 만 선은 지워진다 */
function restart() { if (L && span(L) > 0.02) { if (done || L.hand) { layers.push(L); ix.drawImage(cur, -IS / 2, -IS / 2); } else { [cur, old] = [old, cur]; [ux, ox2] = [ox2, ux]; oldA = 1; } wipe(ux); } L = cfg(); t = 0; done = false; wait = 0; note0 = null; rcKey = ''; ui(); store(); }
/** 저절로 그리는 그림의 한 줄을 부품으로 옮긴다 */
function part([g, r, h, c, p]) { ring = g; gear = GEARS.indexOf(r); hole = h; col = c; phase = p; }

/* ═════ 종이와 잉크 ═════ ink: 다 그린 줄, cur: 그리는 중인 줄, old: 사라지는 줄 */
const IS = Math.min(1500, Math.max(900, Math.round(Math.min(innerWidth, innerHeight) * Math.min(devicePixelRatio || 1, 2)))), iu = IS / 2 / EXT, sheetOf = (n = IS) => Object.assign(document.createElement('canvas'), { width: n, height: n });
let ink = sheetOf(), cur = sheetOf(), old = sheetOf(), ix, ux, ox2, oldA = 0;
const blend = () => (dark ? 'source-over' : 'multiply'), wipe = (x) => { x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, IS, IS); x.translate(IS / 2, IS / 2); x.globalCompositeOperation = blend(); };
[ix, ux, ox2] = [ink, cur, old].map((c) => c.getContext('2d'));
const hues = new Map();
function hue(l, x) { const k = `${l.col}${dark}${l.out}${l.R}/${l.r}/${l.d}`; let g = hues.get(k); if (!g) { const c = l.out ? l.R + l.r : l.R - l.r, i = INKS[l.col], o = dark ? 3 : 1; g = x.createRadialGradient(0, 0, Math.abs(c - l.d) * iu, 0, 0, (c + l.d) * iu); g.addColorStop(0, i[o]); g.addColorStop(1, i[o + 1]); hues.set(k, g); } return g; }
function stroke(l, a, b, x = ux, u = iu, thin) { const n = Math.max(1, Math.ceil(Math.abs(b - a) / Math.min(0.03, 0.09 * l.r / l.R))); x.beginPath(); for (let i = 0; i <= n; i++) { const [p, q] = at(l, a + ((b - a) * i) / n); x.lineTo(p * u, q * u); } const w = thin || (l.nib ? 1.8 : 0.86) * u * fat; x.strokeStyle = thin ? INKS[l.col][2] : hue(l, x); x.lineJoin = 'round'; x.lineCap = l.nib ? 'butt' : 'round'; if (dark && !thin) { x.lineWidth = w * 4; x.globalAlpha = 0.07; x.stroke(); } x.lineWidth = w; x.globalAlpha = thin ? 1 : l.nib ? 0.62 : 0.94; x.stroke(); x.globalAlpha = 1; }
let fat = 1; const lay = (l, x) => { for (let a = l.t0; a < l.t1; a += 3) stroke(l, a, Math.min(l.t1, a + 3), x); };
function reink() { hues.clear(); wipe(ix); wipe(ux); wipe(ox2); oldA = 0; for (const l of layers) lay(l, ix); if (L) lay(L, ux); }
const cv = $('#cv'), cx = cv.getContext('2d'); let v = null, S = 1, ox = 0, oy = 0, u = 1, rcKey = '', paperK = '';
v = fitCanvas(cv, { ctx: cx, onResize: (w, h) => { const m = Math.min(w, h); S = m * (m > 520 ? 0.95 : 1); ox = w / 2; oy = h / 2; u = S / 2 / EXT; rcKey = paperK = ''; } });
const paperC = () => (dark ? '#1b2450' : '#fcf9f0');
/* 종이 한 장: 남색은 쪽물 들인 한지, 흰 것은 도화지 */
const paper = document.createElement('canvas');
function pulp() { const k = `${dark}${Math.round(S)}`; if (k === paperK) return; paperK = k; const n = Math.max(2, Math.round(S * 1)), x = paper.getContext('2d'), r = rng(7); paper.width = paper.height = n; x.fillStyle = paperC(); x.fillRect(0, 0, n, n); const g = x.createRadialGradient(n * 0.42, n * 0.36, 0, n / 2, n / 2, n * 0.78); g.addColorStop(0, dark ? 'rgba(92,118,214,.42)' : 'rgba(255,255,255,.7)'); g.addColorStop(1, dark ? 'rgba(6,8,30,.55)' : 'rgba(196,170,120,.2)'); x.fillStyle = g; x.fillRect(0, 0, n, n); x.lineWidth = 0.7; for (let i = 0; i < n * 0.9; i++) { const a = r() * n, b = r() * n, q = r() * 6.3, m = 4 + r() * 14; x.strokeStyle = r() < 0.5 ? (dark ? 'rgba(170,190,255,.07)' : 'rgba(120,90,40,.07)') : (dark ? 'rgba(4,6,24,.12)' : 'rgba(255,255,255,.6)'); x.beginPath(); x.moveTo(a, b); x.quadraticCurveTo(a + Math.cos(q) * m, b + Math.sin(q) * m, a + Math.cos(q + 0.7) * m * 1.7, b + Math.sin(q + 0.7) * m * 1.7); x.stroke(); } }

/* ═════ 그리기 ═════ */
const acr = (h, a) => `hsla(${h},70%,${dark ? 66 : 50}%,${a})`;
function plastic(x, p, h, rule) { x.fillStyle = acr(h, dark ? 0.17 : 0.22); x.fill(p, rule); x.strokeStyle = `hsla(${h},62%,${dark ? 76 : 27}%,.8)`; x.lineWidth = 1.3 / u; x.stroke(p); x.save(); x.clip(p, rule); x.translate(0.55, 0.65); x.strokeStyle = 'rgba(255,255,255,.7)'; x.lineWidth = 1.5 / u; x.stroke(p); x.restore(); }
const ringShape = new Map(); const ringP = (q) => { if (!ringShape.has(q.R)) { const p = new Path2D(); if (q.out) { p.addPath(gearPath(q.R)); } else { p.arc(0, 0, q.R + 11, 0, TAU); p.addPath(gearPath(q.R, true)); } ringShape.set(q.R, p); } return ringShape.get(q.R); };
const shade = (x, p, a, rule) => { x.fillStyle = `rgba(${dark ? '4,6,24' : '40,24,10'},${dark ? a * 2 : a})`; x.fill(p, rule); };
/* 틀은 가만히 있으니 한 번만 그려 둔다 */
const rc = document.createElement('canvas');
function ringCv(ph) { const k = `${ring}${dark}${S}${v.dpr}${ph}`; if (k === rcKey) return; rcKey = k; const n = Math.ceil(S * v.dpr), x = rc.getContext('2d'), q = RINGS[ring], rp = ringP(q); rc.width = rc.height = n; x.translate(n / 2, n / 2); x.scale(u * v.dpr, u * v.dpr); x.save(); x.translate(0.9, 1.5); shade(x, rp, 0.13, 'evenodd'); x.restore(); plastic(x, rp, dark ? 215 : 200, 'evenodd');
  x.fillStyle = dark ? 'rgba(220,232,255,.72)' : 'rgba(20,50,75,.75)'; x.textAlign = 'center'; x.textBaseline = 'middle'; const rad = q.out ? q.R - 7 : q.R + 6.6; for (let i = 0; i < q.R; i++) { const a = (i * TAU) / q.R, m = i % 5 === 0; x.save(); x.rotate(a); x.fillRect(q.out ? q.R - 4 : q.R + 2.6, -0.12, m ? 1.7 : 0.9, 0.24); if (i % 15 === 0 && u > 2.2) { x.translate(rad, 0); x.rotate(Math.PI / 2); x.font = '700 4.4px "Gowun Dodum"'; x.fillText(i, 0, 0); } x.restore(); }
  x.fillStyle = RED(); x.beginPath(); x.arc((q.out ? q.R - 3.4 : q.R + 3.4) * Math.cos(ph), (q.out ? q.R - 3.4 : q.R + 3.4) * Math.sin(ph), 1.5, 0, TAU); x.fill(); if (q.out) { x.beginPath(); x.arc(0, 0, 2, 0, TAU); x.fillStyle = 'rgba(30,20,10,.6)'; x.fill(); } }
const RED = () => (dark ? '#ff6b6b' : '#c22a35');
/* 번지는 빛 한 점. 잉크 색마다 한 번 그려 두고 쓴다 */
const glows = {}; function glow(c) { if (glows[c]) return glows[c]; const g = document.createElement('canvas'), x = g.getContext('2d'); g.width = g.height = 64; const q = x.createRadialGradient(32, 32, 0, 32, 32, 32); q.addColorStop(0, '#fff'); q.addColorStop(0.16, c); q.addColorStop(1, c + '00'); x.fillStyle = q; x.fillRect(0, 0, 64, 64); return (glows[c] = g); }
const inkC = (c = col) => INKS[c][dark ? 4 : 1];
/* 꽃잎 끝의 빛, 튀는 잉크 방울 (단위: 톱니) */
const tips = [], drops = [];
function splat(x, y, n, c, k = 1) { if (reduced()) return; for (let i = 0; i < n && drops.length < 160; i++) { const a = Math.random() * TAU, q = (12 + Math.random() * 46) * k; drops.push({ x, y, vx: Math.cos(a) * q, vy: Math.sin(a) * q, s: 0.5 + Math.random() * 1.5, c, t: 0, life: 0.45 + Math.random() * 0.6 }); } }
function lights(x, dt) {
  x.globalCompositeOperation = dark ? 'lighter' : 'source-over';
  for (let i = tips.length - 1; i >= 0; i--) { const p = tips[i]; p.t += dt; const e = p.t / p.life; if (e >= 1) { tips.splice(i, 1); continue; } if (e < 0) continue; const r = p.s * (0.7 + e * 0.9); x.globalAlpha = (1 - e) ** 2 * (dark ? 0.95 : 0.6); x.drawImage(glow(p.c), p.x - r, p.y - r, r * 2, r * 2); }
  for (let i = drops.length - 1; i >= 0; i--) { const p = drops[i]; p.t += dt; const e = p.t / p.life; if (e >= 1) { drops.splice(i, 1); continue; } const f = Math.exp(-3.4 * dt); p.vx *= f; p.vy *= f; p.x += p.vx * dt; p.y += p.vy * dt; x.globalAlpha = 1 - e; x.fillStyle = p.c; x.beginPath(); x.arc(p.x, p.y, p.s * (1 - e * 0.5), 0, TAU); x.fill(); }
  x.globalAlpha = 1; x.globalCompositeOperation = 'source-over';
}
/* 네 귀퉁이에 모인 그림 */
const thumbs = [], corner = (i) => { const k = S * 0.425; return [ox + (i === 1 || i === 2 ? k : -k), oy + (i > 1 ? k : -k), S * 0.13, [-0.07, 0.05, -0.05, 0.08][i]]; };
function thumb(i) { const c = sheetOf(300), x = c.getContext('2d'); x.translate(150, 150); x.scale(300 / IS, 300 / IS); x.globalCompositeOperation = blend(); fat = 2.6; for (const l of album[i]) lay(l, x); fat = 1; thumbs[i] = { c, dark }; }
function card(x, X, Y, n, rot, paint) { x.save(); x.translate(X, Y); x.rotate(rot); x.fillStyle = 'rgba(24,12,4,.2)'; for (const k of [0.05, 0.025]) x.fillRect(-n / 2 - n * k * 0.3, -n / 2 + n * k * 0.6, n * (1 + k), n * (1 + k)); x.drawImage(paper, -n / 2, -n / 2, n, n); x.globalCompositeOperation = blend(); paint?.(x, n); x.restore(); }
const inkOn = (c, a = 1, z = 1) => { cx.globalAlpha = a; cx.drawImage(c, (-S / 2) * z, (-S / 2) * z, S * z, S * z); cx.globalAlpha = 1; };
/* 한 장이 끝나면: 겹친 줄들이 서로 반대로 돌며 피었다가 귀퉁이로 날아간다. 줄마다 꽃잎 몇 장만큼만 돌므로 제자리로 돌아온다 */
const SPIN = 3.1, FLY = 0.75, ease = (q) => { q = clamp(q); return q * q * (3 - 2 * q); }; let fin = null, leaves = [];
const leafOf = (l) => { const n = Math.min(IS, 1000), c = sheetOf(n), x = c.getContext('2d'); x.translate(n / 2, n / 2); x.scale(n / IS, n / IS); x.globalCompositeOperation = blend(); lay(l, x); return { c, a: (TAU * Math.max(1, Math.round(info(l.R, l.r).petals * 0.22))) / info(l.R, l.r).petals }; };
function drawFin(x) {
  const q = ease(fin.t / SPIN), up = Math.sin(Math.PI * clamp(fin.t / SPIN)), e = fin.keep ? 0 : ease((fin.t - SPIN) / FLY), [X, Y, C, R] = corner(slot), z = 1 + 0.13 * (fin.keep ? up : ease(fin.t / 1.4)), n = S * (1 - e) + C * e;
  card(x, ox + (X - ox) * e, oy + (Y - oy) * e, n, R * e - 0.32 * Math.sin(e * Math.PI), (x) => {
    x.save(); x.beginPath(); x.rect(-n / 2, -n / 2, n, n); x.clip(); const m = n * z;
    leaves.forEach((l, i) => { x.save(); x.rotate((i % 2 ? 1 : -1) * l.a * q); x.drawImage(l.c, -m / 2, -m / 2, m, m); if (dark && up > 0.02 && !e) { x.globalCompositeOperation = 'lighter'; x.globalAlpha = up * 0.3; const g = m * (1 + up * 0.03); x.drawImage(l.c, -g / 2, -g / 2, g, g); } x.restore(); }); x.restore();
  });
}
let bloom = null;
function draw(dt) {
  const { w, h } = v, x = cx, q = RINGS[ring], r = GEARS[gear], l = L; x.clearRect(0, 0, w, h); pulp(); card(x, ox, oy, S, 0);
  album.forEach((a, i) => { if (!a || !thumbs[i]) return; const [X, Y, n, R] = corner(i); card(x, X, Y, n, R, (x) => x.drawImage(thumbs[i].c, -n / 2, -n / 2, n, n)); });
  if (fin) { drawFin(x); x.save(); x.translate(ox, oy); x.scale(u, u); lights(x, dt); x.restore(); return; }
  x.save(); x.translate(ox, oy); x.globalCompositeOperation = blend(); inkOn(ink); if (oldA > 0) { oldA -= dt * 2.4; if (oldA > 0) inkOn(old, oldA); } inkOn(cur);
  if (bloom) { bloom.t += dt; const e = bloom.t / 1.15; if (e >= 1) bloom = null; else if (!reduced()) { inkOn(cur, (1 - e) * 0.65, 1 + e * 0.3); inkOn(cur, (1 - e) ** 2 * 0.9); } }
  x.globalCompositeOperation = 'source-over'; ringCv(l.ph); x.drawImage(rc, -S / 2, -S / 2, S, S); x.scale(u, u);
  const c = q.out ? q.R + r : q.R - r, gx = c * Math.cos(t + l.ph), gy = c * Math.sin(t + l.ph), gp = gearPath(r), hs = holesOf(r), rot = spin(l, t) + l.ph; x.save(); x.translate(gx + 1.2, gy + 2); x.rotate(rot); shade(x, gp, 0.15); x.restore();
  x.save(); x.translate(gx, gy); x.rotate(rot); plastic(x, gp, HUE[gear]); x.fillStyle = RED(); x.beginPath(); x.arc(r - 3, 0, 1.4, 0, TAU); x.fill();
  hs.forEach((o, j) => { const a = o.d * Math.cos(o.a), b = o.d * Math.sin(o.a); x.beginPath(); x.arc(a, b, 1.15, 0, TAU); x.fillStyle = paperC(); x.fill(); x.strokeStyle = dark ? 'rgba(230,240,250,.8)' : 'rgba(40,30,30,.65)'; x.lineWidth = 0.3; x.stroke(); if (j === hole) { x.beginPath(); x.arc(a, b, 2.2, 0, TAU); x.lineWidth = 0.5; x.strokeStyle = RED(); x.stroke(); } }); x.fillStyle = dark ? 'rgba(240,246,255,.9)' : 'rgba(40,30,30,.72)'; x.font = `700 ${clamp(r * 0.2, 5.5, 10)}px "Gowun Dodum"`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.translate(-r * 0.52, r * 0.08); x.rotate(-Math.PI / 2); x.fillText(r, 0, 0); x.restore();
  /* 덜 마른 잉크: 방금 그은 자리가 빛나고, 무늬가 닫히면 그 빛이 온 줄을 훑는다 */
  const white = dark ? 255 : 90, wet = (a, b, k, W) => { x.beginPath(); for (let i = 0; i <= 10; i++) { const [m, n] = at(l, a + ((b - a) * i) / 10); x.lineTo(m, n); } x.strokeStyle = `rgba(${white},${white},${white},${k})`; x.lineWidth = W; x.lineCap = 'round'; x.stroke(); };
  if (dark) x.globalCompositeOperation = 'lighter'; if (span(l) > 0.05 && !done) { const g = vel < 0 ? 1 : -1; for (let i = 0; i < 4; i++) { const a = t + g * i * 0.22, b = a + g * 0.22; if (Math.min(a, b) >= l.t0 && Math.max(a, b) <= l.t1 + 1e-6) wet(a, b, 0.55 * (1 - i / 4) ** 1.5, 1.5 - i * 0.2); } }
  if (bloom && !reduced()) { const I = info(l.R, l.r), e = bloom.t / 1.15; for (let k = 0; k < I.turns; k++) { const a = l.t0 + (k + e) * TAU; wet(a, a + 0.5, 0.75 * (1 - e), 1.7); } } x.globalCompositeOperation = 'source-over';
  lights(x, dt);
  /* 펜 */ const [px, py] = at(l, t), k = clamp(1.3 / Math.sqrt(u / 2.4), 0.9, 2), body = INKS[l.col][dark ? 4 : 2]; if (dark) { x.globalCompositeOperation = 'lighter'; x.globalAlpha = 0.7; x.drawImage(glow(body), px - 7, py - 7, 14, 14); x.globalAlpha = 1; x.globalCompositeOperation = 'source-over'; } x.translate(px, py); x.scale(k, k); x.save(); x.rotate(0.95); x.fillStyle = 'rgba(10,8,20,.24)'; x.beginPath(); x.moveTo(0, 0); x.lineTo(-2.6, -8); x.lineTo(-2.6, -44); x.lineTo(2.6, -44); x.lineTo(2.6, -8); x.fill(); x.restore(); x.rotate(0.55);
  const gr = x.createLinearGradient(-3, 0, 3, 0); gr.addColorStop(0, '#fff'); gr.addColorStop(0.25, '#d9d2c4'); gr.addColorStop(1, '#8c8170'); x.fillStyle = gr; x.beginPath(); x.moveTo(-0.35, 0); x.lineTo(-2.2, -8); x.lineTo(2.2, -8); x.lineTo(0.35, 0); x.fill(); x.fillStyle = body; x.beginPath(); x.roundRect(-2.7, -45, 5.4, 37.5, 1); x.fill(); x.fillStyle = 'rgba(255,255,255,.36)'; x.fillRect(-1.7, -44, 1.1, 35.5); x.fillStyle = 'rgba(0,0,0,.2)'; x.fillRect(1, -44.6, 1.7, 36.6); x.fillStyle = '#efe7d6'; x.fillRect(-2.7, -47, 5.4, 2.2); x.restore();
}

/* ═════ 소리 ═════ 꽃잎 끝을 지날 때마다 오르골이 한 음 울린다. 위쪽 꽃잎일수록 높은 음이라 톱니 수마다 가락이 다르다 */
const SC = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24], ROOT = [262, 233, 294, 247, 220], root = () => ROOT[(show?.rec ?? ring + 1) % 5];
let tickAt = 0, lastTooth = 0, note0 = null, noteAt = 0;
function chime(i, pan = 0, g = 0.075, at = audio.now) { const f = root() * 2 ** (SC[clamp(Math.round(i), 0, 10)] / 12); g *= 0.8 + Math.random() * 0.35; audio.tone({ freq: f, at, dur: 1.15, gain: g, attack: 0.002, pan, send: 0.4 }); audio.tone({ freq: f * 2, type: 'triangle', at, dur: 0.4, gain: g * 0.3, attack: 0.002, pan }); audio.tone({ freq: f * 5.4, at, dur: 0.05, gain: g * 0.16, attack: 0.001, pan }); }
const pitch = (a) => (1 - Math.abs(wrap(a + Math.PI / 2)) / Math.PI) * 10;
function petal(l, n) { const [x, y] = at(l, n), a = Math.atan2(y, x); if (tips.length < 60) tips.push({ x, y, t: 0, life: 0.75, s: 9, c: inkC(l.col) }); if (audio.now - noteAt > 0.05) { noteAt = audio.now; chime(pitch(a), x / 130); } }

/* ═════ 굴리기 ═════ */
let tt = 0;
function roll(nt) {
  const l = L, I = info(l.R, l.r), sp = Math.abs(nt - t); if (nt > l.t1) { const b = Math.min(nt, l.t0 + I.end); if (b > l.t1) { stroke(l, l.t1, b); l.t1 = b; } } else if (nt < l.t0) { const b = Math.max(nt, l.t1 - I.end); if (b < l.t0) { stroke(l, b, l.t0); l.t0 = b; } }
  t = nt; const k = Math.floor((t * l.R) / TAU); if (k !== lastTooth) { lastTooth = k; if (audio.now - tickAt > 0.034) { tickAt = audio.now; const z = clamp(sp * 3, 0.25, 1); audio.noise({ dur: 0.012, freq: 3000 + (k % 2) * 700 + Math.random() * 300, q: 4, gain: 0.06 * z }); } }
  const n = Math.floor(((l.R / l.r) * t + (l.out ? Math.PI + l.a : -l.a)) / TAU); if (note0 !== null && n !== note0) petal(l, t); note0 = n;
  if (!done && span(l) >= I.end - 1e-6) { done = true; finish(I); } prog(I);
}
function finish(I) {
  const l = L, n = Math.min(I.petals, 14), c = inkC(l.col), o = [], N = 720; wait = 1.15; bloom = { t: 0 }; haptic([10, 40, 14]);
  for (let i = 0; i < N; i++) { const q = l.t0 + (I.end * i) / N, [x, y] = at(l, q); o.push([Math.hypot(x, y), x, y]); } const top = Math.max(...o.map((q) => q[0])); const seen = []; for (const [m, x, y] of o) if (m > top * 0.985 && !seen.some((q) => Math.hypot(q[0] - x, q[1] - y) < top * 0.06)) seen.push([x, y]); seen.sort((a, b) => Math.atan2(a[1], a[0]) - Math.atan2(b[1], b[0]));
  seen.forEach(([x, y], i) => { tips.push({ x, y, t: -0.45 * (i / seen.length), life: 0.9, s: 15, c }); }); if (!reduced()) seen.forEach(([x, y]) => splat(x, y, Math.ceil(26 / seen.length), c, 0.55));
  if (audio.ctx) { for (let i = 0; i < n; i++) chime((i / Math.max(1, n - 1)) * 10, Math.sin((i / n) * TAU) * 0.6, 0.06, audio.now + i * 0.045); [0, 7].forEach((q) => audio.tone({ freq: (root() / 2) * 2 ** (q / 12), type: 'triangle', dur: 1.3, gain: 0.07, cutoff: 1200, send: 0.4 })); }
  if (!show) CARDS.forEach((c, i) => { if (!won.has(i) && !!c.out === l.out && c.petals === I.petals && c.turns === I.turns && Math.abs(c.d / c.R - l.d / l.R) < 0.012) { won.add(i); lab?.record({ cards: [...won] }); lab?.toast(`꽃잎 ${c.petals}장 도안과 같은 무늬예요.`, 2400); cardUI(); } }); ui(); store();
}
/** 저절로 그리는 중에 한 줄이 끝나면 다음 줄, 다섯 줄이 겹치면 마무리 */
const FULL = 5, full = () => (show ? show.step >= SHOWS[show.rec].length - 1 : layers.length + 1 >= FULL);
function next() { if (full()) return finale(false); if (show) part(SHOWS[show.rec][++show.step]); else { phase = (phase + 1) % RINGS[ring].R; col = (col + 1) % INKS.length; } restart(); }
function finale(keep) {
  if (L && span(L) > 0.02) { layers.push(L); ix.drawImage(cur, -IS / 2, -IS / 2); wipe(ux); } L = cfg(); t = 0; vel = 0; note0 = null; done = false; bloom = null; while (leaves.length < layers.length) leaves.push(leafOf(layers[leaves.length])); fin = { t: 0, keep, list: layers.slice() }; haptic([14, 50, 14, 50, 30]);
  for (let i = 0; i < 46; i++) { const a = Math.random() * TAU, d = 20 + Math.random() * 75; tips.push({ x: Math.cos(a) * d, y: Math.sin(a) * d, t: -Math.random() * 2.3, life: 0.9, s: 5 + Math.random() * 9, c: inkC(layers[i % layers.length].col) }); }
  if (audio.ctx) { const T = audio.now; [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24].forEach((_, i) => { chime(i, i / 10 - 0.5, 0.055, T + i * 0.075); chime(10 - i, 0.5 - i / 10, 0.045, T + 0.9 + i * 0.095); }); [-12, -5, 0, 4].forEach((q, i) => audio.tone({ freq: root() * 2 ** (q / 12), type: 'triangle', at: T + i * 0.05, dur: 3, gain: 0.06, attack: 0.35, cutoff: 1500, send: 0.6 })); }
  ui();
}
let told = false;
function stepFin(dt) {
  const a = fin.t; fin.t += dt * (reduced() ? 3 : 1); if (fin.t < SPIN) return; if (fin.keep) { fin = null; leaves = []; ui(); return; }
  if (a < SPIN) { audio.noise({ dur: 0.42, freq: 900, slideTo: 3800, gain: 0.13, q: 0.6, send: 0.2 }); } if (fin.t < SPIN + FLY) return;
  audio.noise({ dur: 0.05, freq: 700, gain: 0.16, q: 0.8 }); audio.tone({ freq: 190, slideTo: 120, type: 'triangle', dur: 0.09, gain: 0.09 }); haptic(12); album[slot] = fin.list; thumb(slot); slot = (slot + 1) % 4; undo.push(fin.list); fin = null; leaves = []; layers = []; begin((show ? show.rec + 1 : ring * 2 + 1) % SHOWS.length, 0);
  if (!told) { told = true; lab?.toast('다 그린 그림은 네 귀퉁이에 모여요. 누르면 다시 펴져요.', 2800); }
}
/** 저절로 그리는 그림을 시작한다. ahead 줄은 이미 그려진 채로 */
function begin(rec, ahead, part3 = 0) { fin = bloom = null; leaves = []; show = { rec, step: ahead }; layers = []; for (let i = 0; i < ahead; i++) { part(SHOWS[rec][i]); const l = cfg(); l.t1 = info(l.R, l.r).end; layers.push(l); } part(SHOWS[rec][ahead]); L = cfg(); t = L.t1 = info(L.R, L.r).end * part3; tt = t; vel = 0; done = false; note0 = null; rcKey = ''; reink(); ui(); store(); }
/** 귀퉁이 그림을 다시 편다 */
function reopen(i) { const a = all().filter((l) => span(l) > 0.02); if (a.length) undo.push(a); layers = album[i]; album[i] = null; show = null; auto = false; bloom = null; leaves = []; L = null; reink(); audio.noise({ dur: 0.25, freq: 1600, gain: 0.12 }); finale(true); store(); }

let grab = null; const ang = (p) => Math.atan2(p.y - oy, p.x - ox), wrap = (a) => a - TAU * Math.round(a / TAU);
cv.addEventListener('pointerdown', (e) => {
  audio.ensure(); const p = pointIn(cv, e), U = [(p.x - ox) / u, (p.y - oy) / u]; cv.setPointerCapture(e.pointerId); splat(...U, 9, inkC()); tips.push({ x: U[0], y: U[1], t: 0, life: 0.5, s: 16, c: inkC() }); chime(pitch(Math.atan2(U[1], U[0])), U[0] / 130, 0.07);
  if (fin) return; for (let i = 0; i < 4; i++) { const [X, Y, n] = corner(i); if (album[i] && Math.abs(p.x - X) < n * 0.62 && Math.abs(p.y - Y) < n * 0.62) return reopen(i); }
  grab = { p, a: ang(p), moved: 0, v0: Math.abs(vel), at: performance.now(), t }; tt = t; });
cv.addEventListener('pointermove', (e) => { if (!grab) return; const p = pointIn(cv, e), now = performance.now(); grab.moved += Math.hypot(p.x - grab.p.x, p.y - grab.p.y); if (grab.moved > 6 && Math.hypot(p.x - ox, p.y - oy) > 12) { const a = ang(p); tt = clamp(tt + wrap(a - grab.a), t - 5, t + 5); grab.a = a; L.hand = true; } else grab.a = ang(p); grab.p = p; grab.at = now; });
for (const n of ['pointerup', 'pointercancel']) cv.addEventListener(n, () => {
  if (!grab) return; const g = grab; grab = null; if (n === 'pointercancel') return;
  if (g.moved >= 6) { vel = performance.now() - g.at < 90 ? clamp(vel, -26, 26) : 0; store(); return; }
  /* 톡: 구멍을 눌렀으면 펜을 옮기고, 아니면 바퀴를 튕긴다. 거듭 튕기면 더 빨리 돈다 */
  const q = RINGS[ring], r = GEARS[gear], c = q.out ? q.R + r : q.R - r, s = spin(L, t) + L.ph, m = [(g.p.x - ox) / u - c * Math.cos(t + L.ph), (g.p.y - oy) / u - c * Math.sin(t + L.ph)]; let b = -1, bd = 9 / u; if (g.v0 < 1) holesOf(r).forEach((o, j) => { const d = Math.hypot(m[0] - o.d * Math.cos(o.a + s), m[1] - o.d * Math.sin(o.a + s)); if (d < bd) { bd = d; b = j; } }); if (b >= 0 && b !== hole) return setHole(b);
  flick(g.v0);
});
function flick(v0 = Math.abs(vel)) { vel = Math.min(40, v0 + 17); if (done && auto) wait = 0; haptic(8); audio.noise({ dur: 0.16, freq: 1500, slideTo: 4200, gain: 0.07, q: 1.6 }); store(); }

/* ═════ 글과 단추 ═════ */
let ptxt = '', seenGear = null; function prog(I = info(L.R, L.r)) { const s = done ? `꽃잎 ${I.petals}장` : `${Math.min(I.turns, (L.t1 - L.t0) / TAU).toFixed(1)}/${I.turns}바퀴`; if (s !== ptxt) { ptxt = s; $('#ratio').textContent = `${L.R}:${L.r} ${s}`; } }
function ui() {
  const I = info(L.R, L.r), j = (n) => (/[013678]$/.test(String(n)) ? '은' : '는'); ptxt = ''; prog(I); $('#why').textContent = done ? `${L.R}과 ${L.r}의 최소공배수${j(9)} ${I.lcm}. 톱니 ${I.lcm}개가 지나야 두 빨간 점이 다시 만나요. ${I.lcm}÷${L.R}=${I.turns}바퀴, ${I.lcm}÷${L.r}=꽃잎 ${I.petals}장이에요.`.replace(/(\d+)과/, (m, n) => n + (/[013678]$/.test(n) ? '과' : '와')) : `빨간 점끼리 다시 만나면 무늬가 닫혀요. 톱니바퀴를 잡고 ${L.out ? '원판 둘레를' : '틀을 따라'} 돌리세요.`;
  $('#go').textContent = auto ? '멈추기' : done ? '한 톱니 옮겨 겹치기' : '저절로 돌리기'; $('#fast').setAttribute('aria-pressed', String(fast)); $$('.gear').forEach((b, i) => { b.setAttribute('aria-pressed', String(i === gear)); b.disabled = !!RINGS[ring].out && GEARS[i] > 32; }); $$('#rings button').forEach((b, i) => b.setAttribute('aria-pressed', String(i === ring))); $$('#cols button').forEach((b, i) => { b.setAttribute('aria-pressed', String(i === col)); b.firstChild.style.background = INKS[i][dark ? 4 : 2]; });
  const n = holesOf(GEARS[gear]).length; $('#hole').max = n - 1; $('#hole').value = n - 1 - hole; $('#holet').textContent = `펜 구멍 ${n - hole}/${n}`; $('#nib').textContent = nib ? '사인펜' : '볼펜'; $('#paper').textContent = dark ? '남색 종이' : '흰 종이'; $('#undo').disabled = !layers.length && !undo.length && span(L) < 0.02; const G = $('#gears'), B = G.children[gear]; if (B && G.scrollWidth > G.clientWidth + 4 && B !== seenGear) { seenGear = B; G.scrollTo({ left: B.offsetLeft - G.clientWidth / 2 + 27, behavior: 'smooth' }); }
}
const click = () => { audio.ensure(); audio.noise({ dur: 0.03, freq: 1800, gain: 0.14, q: 2 }); };
/* 손으로 고르면 저절로 고르기는 물러난다. 종이에 있던 줄은 그대로 두고 그 위에 겹친다 */
const mine = () => { show = null; if (fin) { fin = null; leaves = []; reink(); } };
function setHole(h) { if (h === hole) return; mine(); hole = h; phase = 0; restart(); click(); chime(10 - h, 0, 0.07); }
function setGear(i) { mine(); gear = i; hole = Math.min(hole, holesOf(GEARS[i]).length - 1); phase = 0; restart(); vel = 0; }
const settle = () => { if (fin) { fin.t = 99; stepFin(0); } };
$('#go').onclick = () => { click(); if (done && !auto) { mine(); phase = (phase + 1) % RINGS[ring].R; restart(); auto = true; } else auto = !auto; if (!auto) vel = 0; ui(); }; $('#fast').onclick = () => { fast = !fast; click(); ui(); };
$('#undo').onclick = () => { settle(); click(); auto = false; show = null; vel = 0; if (span(L) <= 0.02) { if (layers.length) layers.pop(); else if (undo.length) layers = undo.pop(); } t = 0; done = false; bloom = null; note0 = null; L = cfg(); reink(); ui(); store(); };
$('#fresh').onclick = () => { settle(); click(); audio.noise({ dur: 0.3, freq: 1500, slideTo: 3200, gain: 0.14, q: 0.7 }); const a = all().filter((l) => span(l) > 0.02); if (a.length) undo.push(a); layers = []; show = null; phase = 0; L = cfg(); t = 0; done = false; bloom = null; note0 = null; reink(); ui(); store(); };
$('#hole').oninput = (e) => setHole(holesOf(GEARS[gear]).length - 1 - +e.target.value); $('#nib').onclick = () => { nib ^= 1; click(); restart(); }; $('#paper').onclick = () => { dark = !dark; click(); hues.clear(); rcKey = ''; reink(); album.forEach((a, i) => a && thumb(i)); cardUI(); ui(); store(); };
$('#rings').append(...RINGS.map((q, i) => Object.assign(document.createElement('button'), { type: 'button', className: 'k-btn', textContent: q.n, onclick: () => { click(); ring = i; if (q.out && GEARS[gear] > 32) gear = 3; setGear(gear); } })));
$('#cols').append(...INKS.map(([n], i) => { const b = document.createElement('button'); b.type = 'button'; b.setAttribute('aria-label', n); b.append(document.createElement('i')); b.onclick = () => { click(); chime(2 + i, 0, 0.07); if (i === col) return; mine(); if (done) phase = (phase + 1) % RINGS[ring].R; col = i; restart(); }; return b; }));
$('#gears').append(...GEARS.map((r, i) => { const b = document.createElement('button'), c = document.createElement('canvas'), x = c.getContext('2d'), s = 27 + r * 0.31; c.width = c.height = 120; b.type = 'button'; b.className = 'gear'; b.setAttribute('aria-label', `톱니 ${r}개`); x.translate(60, 60); const k = s / r; x.scale(k, k); const p = gearPath(r); x.save(); x.translate(2 / k, 4 / k); x.fillStyle = 'rgba(30,12,2,.35)'; x.fill(p); x.restore(); x.fillStyle = `hsl(${HUE[i]},62%,80%)`; x.fill(p); x.strokeStyle = `hsl(${HUE[i]},55%,34%)`; x.lineWidth = 2 / k; x.stroke(p); x.fillStyle = '#33241a'; x.font = `700 ${30 / k}px "Gowun Dodum",sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(r, 0, 1.5 / k); b.append(c); b.onclick = () => { audio.ensure(); audio.noise({ dur: 0.03, freq: 1300 + i * 120, gain: 0.16, q: 2 }); audio.tone({ freq: 620 - i * 32, slideTo: 500 - i * 26, type: 'triangle', dur: 0.07, gain: 0.09, cutoff: 2600 }); if (i !== gear) setGear(i); }; return b; }));
function cardUI() { $('#got').textContent = `${won.size}/${CARDS.length}`; $('#cards').replaceChildren(...CARDS.map((q, i) => { const d = document.createElement('div'), c = document.createElement('canvas'), x = c.getContext('2d'); c.width = c.height = 150; x.translate(75, 75); const m = q.out ? q.R + q.r + q.d : q.R - q.r + q.d; stroke({ ...q, col: i % 6 }, 0, q.end, x, 70 / m, 1.8); d.className = won.has(i) ? 'card ok' : 'card'; d.append(c, `${q.petals}장`); return d; })); }
const box = (o) => { $('#box').classList.toggle('is-open', o); $('#more').setAttribute('aria-expanded', String(o)); if (o) $('#shut').focus(); }; $('#more').onclick = () => box(true); $('#shut').onclick = () => box(false);
function picture() { const c = document.createElement('canvas'); c.width = c.height = IS; const x = c.getContext('2d'); x.fillStyle = paperC(); x.fillRect(0, 0, IS, IS); x.drawImage(paper, 0, 0, IS, IS); x.globalCompositeOperation = blend(); x.drawImage(ink, 0, 0); x.drawImage(cur, 0, 0); return c; } $('#save').onclick = () => { savePNG(picture(), 'spirograph.png'); lab?.toast('그림만 PNG로 저장했어요.', 1600); };
window.addEventListener('keydown', (e) => { if (e.key === 'Escape') box(false); if (e.target.tagName === 'INPUT') return; if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); audio.ensure(); if (fin) return; if (auto) { auto = false; vel = 0; ui(); } L.hand = true; vel = clamp(vel + (e.key === 'ArrowRight' ? 1.2 : -1.2), -8, 8); } else if (e.key === ' ' && document.activeElement?.tagName !== 'BUTTON') { e.preventDefault(); $('#go').click(); } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); $('#undo').click(); } }); audio.bindMute($('#mute'));

/* 책상 결 */
function wood() { const c = $('#wood'), w = (c.width = Math.ceil(innerWidth / 1.5)), h = (c.height = Math.ceil(innerHeight / 1.5)), x = c.getContext('2d'), im = x.createImageData(w, h), d = im.data, r = rng(12), T = Float32Array.from({ length: 4096 }, () => r()), ns = (a, b) => { const i = Math.floor(a), j = Math.floor(b), f = a - i, g = b - j, s = f * f * (3 - 2 * f), q = g * g * (3 - 2 * g), H = (m, n) => T[((m * 73 + n * 151) & 4095)]; return (H(i, j) * (1 - s) + H(i + 1, j) * s) * (1 - q) + (H(i, j + 1) * (1 - s) + H(i + 1, j + 1) * s) * q; };
  for (let y = 0; y < h; y++) { const pl = Math.floor(y / 118), py = y % 118; for (let a = 0; a < w; a++) { const X = a + pl * 517, k = ns(X * 0.004, y * 0.03 + pl * 9) * 5, g = Math.abs(((y * 0.055 + k * 1.6 + pl * 3) % 1) - 0.5) * 2, f = ns(X * 0.02, y * 0.9 + pl * 31), m = 0.86 + g * 0.09 + f * 0.09 + (pl % 3) * 0.022 - (py < 1.5 ? 0.3 : py < 3 ? 0.07 : 0), i = (y * w + a) * 4, vg = 1.06 - 0.24 * Math.hypot(a / w - 0.35, y / h - 0.4); d[i] = 204 * m * vg; d[i + 1] = 157 * m * vg; d[i + 2] = 107 * m * vg; d[i + 3] = 255; } } x.putImageData(im, 0, 0); }
let wt = 0; wood(); addEventListener('resize', () => { clearTimeout(wt); wt = setTimeout(wood, 200); });

/* 시작: 내가 그리던 종이는 그대로 펴고, 아니면 이미 피어나는 중인 무늬부터 보여 준다 */
let start = Math.floor(Date.now() / 6e4) % SHOWS.length;
try { const s = JSON.parse(localStorage.getItem(KEY)), ok = (l) => l.R && l.r && INKS[l.col] && l.t1 - l.t0 < 700; if (s && (s.v === 2 || s.layers.length > 1)) { dark = !!s.dark; album = (s.album || []).map((a) => a && a.filter(ok)); slot = s.slot || 0; if (s.show != null) start = s.show % SHOWS.length; else { layers = s.layers.filter(ok); start = -1; } } else start = 0; } catch { layers = []; start = 0; }
if (start >= 0 || !layers.length) { begin(Math.max(0, start), reduced() ? 4 : 2, reduced() ? 1 : 0.3); if (reduced()) done = true; auto = !reduced(); } else { L = cfg(); reink(); }
cardUI(); ui(); addEventListener('pagehide', store); let late = 0;
loop({ render(_, dt) {
  if (fin) stepFin(dt);
  else if (grab) { const a = t; if (Math.abs(tt - t) > 1e-4) roll(Math.abs(tt - t) < 0.002 ? tt : t + (tt - t) * (1 - Math.exp(-22 * dt))); if (dt) vel = damp(vel, (t - a) / dt, 18, dt); }
  else { const end = info(L.R, L.r).end, want = !auto || done ? 0 : fast ? 26 : show && !show.step ? 16 : clamp(end / 5, 6, 12); vel = damp(vel, want, vel > want ? 1.5 : 2.6, dt); if (Math.abs(vel) > 0.03 && !(auto && done)) roll(auto ? clamp(t + vel * dt, L.t1 - end, L.t0 + end) : t + vel * dt); else if (!auto) vel = 0;
    if (done && auto) { wait -= dt; if (full() && leaves.length <= layers.length) { const q = all()[leaves.length]; if (q) leaves.push(leafOf(q)); } if (wait <= 0) next(); } }
  if (late < 4 && !fin && ++late) { const i = late - 1; if (album[i]) thumb(i); }
  draw(dt);
} });
window.__lab = { at, info, spin, CARDS, SHOWS, picture, set(r, g, h) { mine(); ring = r; gear = GEARS.indexOf(g); hole = h; phase = 0; restart(); }, run(f) { auto = true; fast = f; ui(); }, turn: () => { roll(L.t0 + info(L.R, L.r).end); }, begin, finale, get s() { return { t, vel, done, auto, fin: fin ? fin.t : -1, show: show && { ...show }, album: album.filter(Boolean).length, layers: layers.length, drawn: L.t1 - L.t0, won: won.size, R: L.R, r: L.r, d: L.d, hole, col, dark }; }, geo: () => ({ ox, oy, u, S }), dots: () => { let n = 0; for (const x of [ix, ux]) { const p = x.getImageData(0, 0, IS, IS).data; for (let i = 3; i < p.length; i += 16) if (p[i]) n++; } return n; } };
