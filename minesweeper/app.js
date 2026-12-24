import { audio, reduced, haptic as buzz, $, rng, loop, fitCanvas, pointIn, clamp, lerp } from '../lib/kit.js';
import { make, infer, around, flood, solve } from './field.js';
import { giant } from './crab.js';

const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } }, write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* 저장 불가 */ } };
const haptic = (ms) => { if (navigator.userActivation?.hasBeenActive) buzz(ms); };
const cv = $('#cv'), ctx = cv.getContext('2d'), sheet = $('#sheet'), say = $('#say'), TAU = Math.PI * 2;
const mmss = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
const LV = [{ name: '작은 뻘', a: 9, b: 9, m: 10 }, { name: '너른 뻘', a: 10, b: 14, m: 24 }, { name: '먼 뻘', a: 12, b: 17, m: 42 }];
const FIND = ['바지락', '맛조개', '소라', '불가사리', '고둥'];
let bagN = read('wl_mud_bag', []); bagN = FIND.map((_, i) => (Number.isFinite(bagN?.[i]) ? bagN[i] : 0));
let G = null, tool = 'dig', cur = -1, hover = -1, kb = false, hint = null, fx = [], B = { x: 0, y: 0, u: 40 }, tide = 0, press = null, shakeT = 0, anim = [], rings = [], marks = [], nudge = null, chain = 0, chainT = 0, boss = null, wave = 1, gull = { t: -5 };

/* ---------- 재질 ---------- */
const N2 = (() => { const p = new Float32Array(65536), R = rng(11); for (let i = 0; i < 65536; i++) p[i] = R(); return (x, y) => { const xi = Math.floor(x), yi = Math.floor(y), a = x - xi, b = y - yi, u = a * a * (3 - 2 * a), v = b * b * (3 - 2 * b), g = (i, j) => p[((yi + j & 255) << 8) + (xi + i & 255)]; return (g(0, 0) * (1 - u) + g(1, 0) * u) * (1 - v) + (g(0, 1) * (1 - u) + g(1, 1) * u) * v; }; })();
const fbm = (x, y, o = 4) => { let s = 0, a = .5; for (let i = 0; i < o; i++) { s += a * N2(x, y); x = x * 2.03 + 17; y = y * 2.03 + 9; a *= .5; } return s; };
const mk = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
/** 높이 함수에 왼쪽 위 아침 햇빛을 비춰 그림으로 만든다 */
function relief(w, h, H, shade) {
  const c = mk(w, h), g = c.getContext('2d'), im = g.createImageData(c.width, c.height), W = c.width, F = new Float32Array((W + 1) * (c.height + 1));
  for (let y = 0; y <= c.height; y++) for (let x = 0; x <= W; x++) F[y * (W + 1) + x] = H(x, y);
  for (let y = 0; y < c.height; y++) for (let x = 0; x < W; x++) { const k = y * (W + 1) + x, h0 = F[k], dx = F[k + 1] - h0, dy = F[k + W + 1] - h0, l = 1 / Math.hypot(dx, dy, 1), d = (-dx * .52 - dy * .6 + .6) * l, r = shade(d, h0, x, y, dx, dy), i = (y * W + x) * 4; im.data[i] = r[0]; im.data[i + 1] = r[1]; im.data[i + 2] = r[2]; im.data[i + 3] = r[3] ?? 255; }
  g.putImageData(im, 0, 0); return c;
}
const wetMud = (d, tone) => { const l = clamp(.34 + d * .86, 0, 1.6), s = Math.max(0, d - .78) ** 2 * 900; return [126 * l * tone + s, 113 * l * tone + s * 1.02, 98 * l * tone + s * 1.05]; };
const warmSand = (d, tone) => { const l = clamp(.36 + d * .84, 0, 1.6), s = Math.max(0, d - .8) ** 2 * 700; return [196 * l ** .8 * tone + s, 150 * l * tone + s * .95, 98 * l ** 1.14 * tone + s * .8]; };
let ground = null, bed = null, tiles = [], caus = null, tileU = 0, still = null;
function buildGround(w, h) { // 물결 자국과 갯골
  const k = .5, W = w * k, H = h * k, creek = (x, y) => { const t = y / H, c = W * (.17 + .1 * Math.sin(t * 5.2 + 1) + .05 * Math.sin(t * 12)), c2 = W * (.9 - .1 * Math.sin(t * 4.1 + 2)); return Math.min(Math.abs(x - c) / (12 + 26 * (1 - t)), Math.abs(x - c2) / (9 + 42 * (1 - t))); };
  const hgt = (x, y) => { const q = fbm(x * .012, y * .012), wv = Math.sin(y * .5 + q * 26 + Math.sin(x * .03) * 2) * (.4 + q), c = creek(x, y), dig = Math.exp(-c * c * .8) * 9; return q * 22 + wv * .75 + fbm(x * .16, y * .16, 3) * 1.6 - dig; };
  ground = relief(W, H, hgt, (d, z, x, y) => { const c = creek(x, y), wet = clamp((Math.exp(-c * c) - .32) * 6 + (4.4 - fbm(x * .012, y * .012) * 10) * .5), m = warmSand(.42 + d * .5, 1.3 - (y / H) * .08), g = .86 + d * .16 + (fbm(x * .05, y * .2, 2) - .4) * .12; return [m[0] * (1 - wet) + 118 * g * wet, m[1] * (1 - wet) + 201 * g * wet, m[2] * 1.12 * (1 - wet) + 205 * g * wet]; });
}
function buildTiles(u) {
  tileU = u; const n = Math.round(u), e = n * .5; tiles = [];
  for (let k = 0; k < 10; k++) { const o = k * 31.7; tiles.push(relief(n, n, (x, y) => { const X = Math.abs(x + .5 - e) / e, Y = Math.abs(y + .5 - e) / e, w = 1 + (fbm(x * .11 + o, y * .11 + o, 2) - .38) * .18, r = Math.max(X, Y, Math.hypot(Math.max(0, X - .55), Math.max(0, Y - .55)) + .56) * w; return (1 - clamp((r - .55) / .45) ** 2.4) * n * .2 + fbm(x * (3.2 / n) * 2 + o, y * (3.2 / n) * 2, 3) * n * .085 + Math.sin(y * (19 / n) + fbm(x * 3 / n + o, y * 3 / n + o, 2) * 8) * n * .009; },
    (d, z, x, y) => { const X = Math.abs(x + .5 - e) / e, Y = Math.abs(y + .5 - e) / e, w = 1 + (fbm(x * .11 + o, y * .11 + o, 2) - .38) * .18, r = Math.max(X, Y, Math.hypot(Math.max(0, X - .55), Math.max(0, Y - .55)) + .56) * w, q = warmSand(.12 + d * .86, 1.06 + (k % 3) * .05), s = Math.max(0, d - .72) ** 2 * 420, m = [q[0] + s, q[1] + s * .93, q[2] + s * .74]; return [...m, clamp((1.005 - r) * n * .5) * 255]; })); }
  bed = relief(256, 256, (x, y) => { const a = x / 256 * TAU, b = y / 256 * TAU; return (N2(Math.cos(a) * 3 + 20, Math.sin(a) * 3 + 20 + Math.cos(b) * 3) + N2(Math.cos(b) * 4 + 40, Math.sin(b) * 4 + Math.sin(a) * 2 + 40)) * 3 + Math.sin(b * 9 + Math.sin(a * 2) * 2.2) * .7; }, (d) => { const l = .74 + d * .42; return [128 * l, 208 * l, 204 * l]; });
  caus = mk(256, 256); { const g = caus.getContext('2d'), im = g.createImageData(256, 256); for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) { const a = x / 256 * TAU, b = y / 256 * TAU; const s = Math.abs(Math.sin(a * 2 + Math.sin(b * 2) * 1.5) + Math.sin(b * 3 + Math.sin(a * 3) * 1.4 + 1)) / 2, v = (1 - s) ** 5, i = (y * 256 + x) * 4; im.data[i] = im.data[i + 1] = im.data[i + 2] = 255; im.data[i + 3] = v * 120; } g.putImageData(im, 0, 0); }
}
const NUM = ['', '#164f78', '#20603a', '#a72a17', '#4a2a80', '#7a340c', '#0f6063', '#22262a', '#5b4a3e'];
function bake() { // 바뀔 때만 다시 그리는 층: 뻘 덩이와 숫자
  if (!G || !tiles.length) return; const u = B.u, d = view.dpr, c = still = mk(G.W * u * d, G.H * u * d), g = c.getContext('2d'); g.scale(d, d);
  g.shadowColor = 'rgba(64,38,14,.6)'; g.shadowBlur = u * .13 * d; g.shadowOffsetX = u * .06 * d; g.shadowOffsetY = u * .09 * d;
  for (let i = 0; i < G.W * G.H; i++) if (!G.open[i] && !(G.state === 'won' && G.mine[i])) g.drawImage(tiles[(i * 7 + (i / G.W | 0) * 3) % 10], (i % G.W) * u, (i / G.W | 0) * u, u, u);
  g.shadowColor = 'transparent'; const busy = new Set(anim.map((a) => a.i));
  for (let i = 0; i < G.W * G.H; i++) if (G.open[i] && !busy.has(i)) face(g, i, (i % G.W + .5) * u, ((i / G.W | 0) + .5) * u, u);
}
const tileAt = (i) => tiles[(i * 7 + (i / G.W | 0) * 3) % 10];
function face(g, i, x, y, u) { // 판 칸 하나의 얼굴: 숫자 또는 갯것
  if (G.num[i]) { g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.font = `400 ${u * .62}px "Gasoek One", sans-serif`; g.strokeStyle = 'rgba(250,255,250,.95)'; g.lineWidth = u * .13; g.strokeText(G.num[i], x, y + u * .035); g.fillStyle = NUM[G.num[i]]; g.fillText(G.num[i], x, y + u * .035); }
  else if (G.shell[i]) shell(g, G.shell[i] - 1, x, y, u * .33, i);
}

/* ---------- 갯것 ---------- */
function shell(g, k, x, y, r, seed = 0) {
  g.save(); g.translate(x, y); g.rotate((seed * 2.4) % TAU * .16 - .4); g.lineWidth = Math.max(1, r * .07); g.shadowColor = 'rgba(40,34,28,.5)'; g.shadowBlur = r * .4; g.shadowOffsetY = r * .16;
  if (k === 0) { const f = g.createRadialGradient(-r * .3, -r * .3, r * .1, 0, 0, r * 1.1); f.addColorStop(0, '#f4ead6'); f.addColorStop(1, '#a98f70'); g.fillStyle = f; g.beginPath(); g.ellipse(0, 0, r, r * .78, 0, 0, TAU); g.fill(); g.shadowColor = 'transparent'; g.save(); g.clip(); g.strokeStyle = 'rgba(92,70,50,.55)'; for (let q = 1; q < 7; q++) { g.beginPath(); g.ellipse(0, -r * .78, q * r * .26, q * r * .24, 0, 0, Math.PI); g.stroke(); } g.strokeStyle = 'rgba(70,60,70,.4)'; for (let q = -3; q < 4; q++) { g.beginPath(); g.moveTo(0, -r * .8); g.lineTo(q * r * .4, r); g.stroke(); } g.restore(); }
  else if (k === 1) { g.rotate(-.5); const f = g.createLinearGradient(0, -r * .3, 0, r * .3); f.addColorStop(0, '#e8d6a8'); f.addColorStop(1, '#9a7c46'); g.fillStyle = f; g.beginPath(); g.roundRect(-r * 1.15, -r * .27, r * 2.3, r * .54, r * .2); g.fill(); g.shadowColor = 'transparent'; g.strokeStyle = 'rgba(90,66,30,.6)'; g.beginPath(); g.moveTo(-r * 1.1, r * .02); g.lineTo(r * 1.1, r * .02); for (let q = -2; q < 3; q++) { g.moveTo(q * r * .42, -r * .25); g.lineTo(q * r * .42 + r * .06, r * .25); } g.stroke(); }
  else if (k === 2) { g.fillStyle = '#8d6f55'; g.beginPath(); g.moveTo(0, -r * 1.05); g.quadraticCurveTo(r * .95, -r * .1, r * .55, r * .7); g.quadraticCurveTo(0, r * 1.05, -r * .55, r * .6); g.quadraticCurveTo(-r * .8, -r * .1, 0, -r * 1.05); g.fill(); g.shadowColor = 'transparent'; g.fillStyle = '#edc4a5'; g.beginPath(); g.ellipse(r * .12, r * .42, r * .25, r * .42, .25, 0, TAU); g.fill(); g.strokeStyle = 'rgba(50,34,24,.55)'; for (let q = 0; q < 4; q++) { g.beginPath(); g.moveTo(-r * (.16 + q * .15), -r * (.72 - q * .3)); g.quadraticCurveTo(0, -r * (.5 - q * .3), r * (.2 + q * .16), -r * (.7 - q * .3)); g.stroke(); } }
  else if (k === 3) { g.fillStyle = '#c8643a'; g.beginPath(); for (let q = 0; q < 10; q++) { const a = q * Math.PI / 5 - Math.PI / 2, R = q % 2 ? r * .46 : r * 1.12; g[q ? 'lineTo' : 'moveTo'](Math.cos(a) * R, Math.sin(a) * R); } g.closePath(); g.lineJoin = 'round'; g.strokeStyle = '#c8643a'; g.lineWidth = r * .24; g.stroke(); g.fill(); g.shadowColor = 'transparent'; g.fillStyle = '#f3b48b'; for (let q = 0; q < 5; q++) for (let w = 1; w < 5; w++) { const a = q * TAU / 5 - Math.PI / 2; g.beginPath(); g.arc(Math.cos(a) * w * r * .22, Math.sin(a) * w * r * .22, r * .055, 0, TAU); g.fill(); } }
  else { g.fillStyle = '#54616a'; g.beginPath(); g.moveTo(0, -r); g.quadraticCurveTo(r * .9, r * .2, r * .3, r * .75); g.quadraticCurveTo(-r * .5, r * .95, -r * .6, r * .3); g.closePath(); g.fill(); g.shadowColor = 'transparent'; g.strokeStyle = '#c9d2d3'; for (let q = 0; q < 4; q++) { g.beginPath(); g.arc(-r * .02, r * (.42 - q * .33), r * (.42 - q * .09), .3, 2.5); g.stroke(); } }
  g.restore();
}
function crab(g, x, y, r, t, mad = 0) {
  g.save(); g.translate(x, y); g.lineCap = 'round'; g.lineJoin = 'round'; const w = Math.sin(t * 7), c1 = '#c65a2c', c2 = '#7d2c14';
  g.fillStyle = 'rgba(40,28,20,.3)'; g.beginPath(); g.ellipse(r * .06, r * .5, r * 1.05, r * .34, 0, 0, TAU); g.fill();
  g.strokeStyle = c2; g.lineWidth = r * .15; for (const s of [-1, 1]) for (let k = 0; k < 3; k++) { const l = Math.sin(t * 11 + k * 2 + s) * r * .07; g.beginPath(); g.moveTo(s * r * .55, r * (.05 + k * .13)); g.lineTo(s * r * (1.02 - k * .1), r * (-.02 + k * .24) + l); g.lineTo(s * r * (1.17 - k * .12), r * (.26 + k * .26) + l); g.stroke(); }
  for (const s of [-1, 1]) { const a = (mad ? .5 : .22) * w * s; g.save(); g.translate(s * r * .72, -r * .2); g.rotate(a); g.strokeStyle = c1; g.lineWidth = r * .22; g.beginPath(); g.moveTo(-s * r * .1, r * .1); g.lineTo(s * r * .26, -r * .24); g.stroke(); g.translate(s * r * .36, -r * .56); const o = .3 + (mad ? .3 : .12) * (1 + w) / 2; g.fillStyle = c1; for (const q of [-1, 1]) { g.save(); g.rotate(q * o); g.beginPath(); g.ellipse(q * r * .12, -r * .12, r * .15, r * .42, 0, 0, TAU); g.fill(); g.restore(); } g.restore(); }
  const f = g.createRadialGradient(-r * .25, -r * .3, r * .1, 0, 0, r); f.addColorStop(0, '#f1a064'); f.addColorStop(.55, c1); f.addColorStop(1, c2); g.fillStyle = f; g.beginPath(); g.moveTo(-r * .98, -r * .05); g.quadraticCurveTo(-r * .4, -r * .56, 0, -r * .52); g.quadraticCurveTo(r * .4, -r * .56, r * .98, -r * .05); g.quadraticCurveTo(r * .5, r * .56, 0, r * .55); g.quadraticCurveTo(-r * .5, r * .56, -r * .98, -r * .05); g.fill();
  g.fillStyle = 'rgba(255,226,190,.7)'; for (const [a, b] of [[-.42, .02], [.4, .06], [-.12, .25], [.16, -.16]]) { g.beginPath(); g.arc(a * r, b * r, r * .05, 0, TAU); g.fill(); }
  for (const s of [-1, 1]) { g.strokeStyle = c2; g.lineWidth = r * .08; g.beginPath(); g.moveTo(s * r * .22, -r * .45); g.lineTo(s * r * .25, -r * .68); g.stroke(); g.fillStyle = '#fff'; g.beginPath(); g.arc(s * r * .25, -r * .72, r * .13, 0, TAU); g.fill(); g.fillStyle = '#16181a'; g.beginPath(); g.arc(s * r * .25 + w * r * .03, -r * .72, r * .075, 0, TAU); g.fill(); }
  g.restore();
}
function flag(g, x, y, u, t, k = 1) {
  g.save(); g.translate(x, y); g.fillStyle = 'rgba(40,28,20,.35)'; g.beginPath(); g.ellipse(u * .12, u * .3, u * .2, u * .06, -.2, 0, TAU); g.fill(); g.translate(0, u * .3); g.scale(1, k); g.rotate(-.06);
  g.lineCap = 'round'; g.strokeStyle = '#5e4723'; g.lineWidth = u * .085; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -u * .74); g.stroke(); g.strokeStyle = '#d8bb77'; g.lineWidth = u * .045; g.stroke();
  const f = g.createLinearGradient(0, 0, u * .44, 0); f.addColorStop(0, '#9e2410'); f.addColorStop(.5, '#e4512f'); f.addColorStop(1, '#b32c15'); g.fillStyle = f; g.beginPath(); g.moveTo(0, -u * .74); for (let q = 1; q <= 6; q++) g.lineTo(q * u * .072, -u * .74 + q * u * .022 + Math.sin(t * 5 + x - q * .9) * u * .028 * q / 4); for (let q = 6; q >= 0; q--) g.lineTo(q * u * .072, -u * .39 - q * u * .012 + Math.sin(t * 5 + x - q * .9 - .3) * u * .028 * q / 4); g.fill(); g.restore();
}

/* ---------- 규칙 ---------- */
const wide = () => innerWidth > 900 && innerWidth > innerHeight || innerHeight <= 480;
function start(lv, seed = (Math.random() * 2 ** 31) | 0) {
  const L = LV[lv], w = wide(), W = w ? Math.max(L.a, L.b) : Math.min(L.a, L.b), H = w ? Math.min(L.a, L.b) : Math.max(L.a, L.b);
  G = { lv, W, H, m: L.m, seed, open: new Uint8Array(W * H), flag: new Uint8Array(W * H), mine: null, num: new Uint8Array(W * H), shell: new Uint8Array(W * H), t: 0, state: 'wait', clean: true, bites: 0, first: -1, found: 0, up: {}, got: [] };
  hint = null; fx = []; anim = []; rings = []; marks = []; nudge = boss = null; chain = 0; tide = 0; cur = Math.floor(H / 2) * W + (W >> 1); setTool('dig'); tell(`${L.name}, 꽃게 ${L.m}마리예요. 아무 데나 한 번 파 보세요.`); layout(true); hud();
}
const tell = (s) => { say.textContent = s; };
const setTool = (t) => { tool = t; $('#t-dig').setAttribute('aria-pressed', t === 'dig'); $('#t-flag').setAttribute('aria-pressed', t === 'flag'); };
const pan = (i) => ((i % G.W) / G.W - .5) * 1.2;
const at = (i) => [B.x + (i % G.W + .5) * B.u, B.y + ((i / G.W | 0) + .5) * B.u];
function splat(i, n = 7) { if (reduced()) return; const [x, y] = at(i); for (let k = 0; k < n && fx.length < 260; k++) { const a = Math.random() * TAU, v = B.u * (1 + Math.random() * 3); fx.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - B.u * 2.4, r: B.u * (.03 + Math.random() * .06), t: 0, l: .35 + Math.random() * .3, c: Math.random() < .4 ? '#e9fffb' : Math.random() < .5 ? '#d9a765' : '#a8743c' }); } }
const SCALE = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24, 26, 28];
/** 나무 실로폰 소리. 이어 팔수록, 멀리 퍼질수록 높아진다 */
const mari = (n, at, gain, p = 0) => { const f = 293.7 * 2 ** (SCALE[Math.min(SCALE.length - 1, Math.max(0, n))] / 12); audio.tone({ freq: f, at, dur: .34, gain, attack: .002, pan: p, send: .22 }); audio.tone({ freq: f * 3.93, at, dur: .07, gain: gain * .4, attack: .001, pan: p }); };
const ring = (x, y, r, c = 'rgba(255,255,255,.95)', l = .5, d = 0) => { if (rings.length < 40) rings.push({ x, y, r, c, l, t: -d }); };
function squelch(i, d = 0, k = 1) { const t = audio.now + d, r = .88 + Math.random() * .24; audio.noise({ at: t, dur: .05, gain: .16 * k, freq: 2600 * r, q: .7, pan: pan(i) }); audio.noise({ at: t + .02, dur: .15, gain: .17 * k, freq: 760 * r, slideTo: 240, q: 1.6, pan: pan(i) }); audio.tone({ at: t, freq: 185 * r, slideTo: 78, dur: .1, gain: .14 * k, pan: pan(i) }); }
function dig(i) {
  if (!['wait', 'play'].includes(G.state)) return; hint = null;
  if (G.state === 'wait') { const p = make(G.W, G.H, G.m, i, rng(G.seed)); G.mine = p.mine; G.num = p.num; G.first = i; G.state = 'play'; const R = rng(G.seed ^ 77); G.shell = Uint8Array.from(p.num, (n, k) => (n || p.mine[k] ? 0 : R() < .3 ? 1 + Math.floor(R() ** 1.5 * 5) : 0)); }
  if (G.open[i]) { chord(i); return; } if (G.flag[i]) { tell('깃발을 꽂아 둔 자리예요. 파려면 깃발부터 뽑으세요.'); return; }
  if (G.mine[i]) return bite(i); reveal([i]);
}
function reveal(from) {
  const got = []; for (const i of from) if (!G.open[i]) got.push(...flood(G.W, G.H, G.num, G.open, i)); if (!got.length) return; let sh = 0; for (const i of got) { G.flag[i] = 0; if (G.shell[i]) { bagN[G.shell[i] - 1]++; sh++; G.found++; } }
  chain = chainT > 0 ? chain + 1 : 1; chainT = 3.2; const o = from[0], ox = o % G.W, oy = o / G.W | 0; let far = 0, rung = -1;
  for (const i of got) { const d = Math.hypot(i % G.W - ox, (i / G.W | 0) - oy); far = Math.max(far, d); anim.push({ i, t: -(G.wake || 0) - d * (reduced() ? 0 : .064), a: Math.random() * TAU, s: Math.random() < .5 ? -1 : 1 }); } far = Math.round(far);
  squelch(o); if (got.length > 1) for (let d = 1; d <= far; d++) { const i = got.find((q) => Math.round(Math.hypot(q % G.W - ox, (q / G.W | 0) - oy)) === d) ?? o; if (d < 9) squelch(i, d * .064, .6); mari(d + Math.min(3, chain - 1), audio.now + d * .064, .1, pan(i)); } else mari(chain - 1, audio.now + .03, .13, pan(o));
  { const [x, y] = at(o); ring(x, y, B.u * (got.length > 1 ? 1.6 + far * .9 : 1.1), undefined, got.length > 1 ? .45 + far * .05 : .4, G.wake || 0); if (got.length > 12) { ring(x, y, B.u * (1 + far), 'rgba(255,240,190,.9)', .6 + far * .05, (G.wake || 0) + .12); if (!reduced() && !G.wake) shakeT = .16; } if (chain > 2 && chain % 2 && got.length < 9) marks.push({ x, y: y - B.u * .5, s: `${chain}번 이어 팠어요`, t: 0 }); }
  if (sh) { write('wl_mud_bag', bagN); for (const i of got) if (G.shell[i]) G.got.push(G.shell[i] - 1); [0, 5, 9].slice(0, sh).forEach((n, k) => audio.tone({ freq: 1175 * 2 ** (n / 12), at: audio.now + .16 + k * .09, dur: .5, gain: .06, send: .5 })); paintBag(); }
  haptic(got.length > 5 ? [14, 30, 10] : 9); bake(); if (G.open.reduce((a, b) => a + b, 0) === G.W * G.H - G.m) return win();
  if (got.length === 1) tell(G.num[got[0]] ? `둘레에 꽃게가 ${G.num[got[0]]}마리 숨어 있어요.` : ''); else tell(sh ? `한꺼번에 ${got.length}칸을 팠어요. 갯것도 ${sh}개 나왔고요.` : `한꺼번에 ${got.length}칸을 팠어요.`);
  const rest = G.W * G.H - G.m - G.open.reduce((a, b) => a + b, 0); if (rest <= 5) tell(`${['', '한', '두', '세', '네', '다섯'][rest]} 칸만 더 파면 끝이에요.`); hud();
}
function chord(i) { const N = around(G.W, G.H)[i], f = N.filter((j) => G.flag[j] || G.up[j] !== undefined).length; if (!G.num[i]) { const [x, y] = at(i); ring(x, y, B.u * .9); splat(i, 5); audio.tone({ freq: 520 + Math.random() * 160, slideTo: 980, dur: .08, gain: .08, pan: pan(i), send: .2 }); audio.noise({ dur: .08, gain: .06, freq: 1900, pan: pan(i) }); return; } if (f !== G.num[i]) { nudge = { l: N.filter((j) => !G.open[j]), t: 0 }; mari(1, audio.now, .08, pan(i)); mari(0, audio.now + .08, .07, pan(i)); haptic(8); tell(`이 칸은 ${G.num[i]}이에요. 깃발이 딱 그만큼이면 둘레를 한 번에 팔 수 있어요.`); return; } const c = N.filter((j) => !G.open[j] && !G.flag[j] && G.up[j] === undefined), b = c.find((j) => G.mine[j]); if (b !== undefined) return bite(b); reveal(c); }
function mark(i) { if (!['wait', 'play'].includes(G.state) || G.open[i] || G.up[i] !== undefined) return; hint = null; G.flag[i] ^= 1; G.fAt = { i, t: 0 }; audio.noise({ dur: .07, gain: .14, freq: G.flag[i] ? 900 : 1500, q: 2, pan: pan(i) }); audio.tone({ freq: G.flag[i] ? 230 : 330, slideTo: G.flag[i] ? 140 : 420, dur: .08, gain: .12, pan: pan(i) }); if (G.flag[i]) { mari(5, audio.now + .06, .06, pan(i)); splat(i, 9); const [x, y] = at(i); ring(x, y + B.u * .28, B.u * .6, 'rgba(255,236,196,.95)', .34); } haptic(12); hud(); }
function bite(i) {
  G.up[i] = 0; G.bites++; G.clean = false; G.state = 'bit'; chain = 0; boss = { i, t: 0, snap: 0 }; shakeT = reduced() ? 0 : .3; for (let k = 0; k < 4; k++) splat(i, 14); { const [x, y] = at(i); ring(x, y, B.u * 3, 'rgba(255,236,196,.95)', .5); } haptic(30); squelch(i, 0, 1.3); audio.tone({ freq: 90, slideTo: 260, dur: .3, gain: .2, type: 'triangle' }); tell('대왕 꽃게가 장화를 꽉 물었어요.'); hud();
  setTimeout(() => G.state === 'bit' && openSheet('꽃게한테 물렸어요', `이 꽃게는 제자리에 두고 이어서 팔 수 있어요. 이어 파면 최고 시간에는 남지 않아요.`, [['이어서 파기', () => { boss = null; G.state = 'play'; tell('그 자리에는 꽃게가 있으니 비켜 가세요.'); if (G.open.reduce((a, b) => a + b, 0) === G.W * G.H - G.m) win(); }, 1], ['같은 크기로 새로', () => start(G.lv)]]), reduced() ? 200 : 1650);
}
function win() {
  G.state = 'won'; for (let i = 0; i < G.mine.length; i++) if (G.mine[i]) { G.flag[i] = 0; const d = .35 + (i % G.W) * .09 + Math.random() * .05; G.up[i] = -d; anim.push({ i, t: -d, a: 0, s: i % 2 ? 1 : -1, bare: 1 }); if (audio.ctx) { audio.noise({ at: audio.now + d, dur: .03, gain: .14, freq: 2900, q: 5, pan: pan(i) }); mari(i % G.W, audio.now + d, .06, pan(i)); } } marks = []; bake(); hud(); haptic([20, 40, 20, 40, 30]);
  const old = window.WonderLab?.load()?.minesweeper?.best || {}, k = `t${G.lv}`, rec = { ...old, wins: (+old.wins || 0) + 1 }; delete rec.at; const top = G.clean && (!Number.isFinite(old[k]) || G.t < old[k]); if (top) rec[k] = Math.round(G.t); window.WonderLab?.record(rec, () => true);
  tell(`${LV[G.lv].name}을 다 팠어요. 꽃게들이 나와 춤을 춰요.`); G.party = 0; const t0 = audio.now + 1.35; // 캐스터네츠와 짧은 잔치 가락
  [[0, 0], [.3, 4], [.6, 7], [.9, 12], [1.2, 9], [1.5, 12], [1.8, 16], [2.1, 19]].forEach(([d, n]) => { audio.tone({ freq: 293.7 * 2 ** (n / 12), at: t0 + d, dur: .5, gain: .11, send: .4, type: 'triangle' }); audio.tone({ freq: 146.8 * 2 ** ((d % .6 < .1 ? 0 : 7) / 12), at: t0 + d, dur: .25, gain: .1, type: 'triangle', cutoff: 900 }); for (const e of [0, .15]) audio.noise({ at: t0 + d + e, dur: .025, gain: e ? .06 : .11, freq: 2700, q: 5, pan: e ? .4 : -.4 }); });
  audio.noise({ at: audio.now + 2.2, dur: 4, gain: .11, band: 'lowpass', freq: 1100, slideTo: 300, send: .5 });
  setTimeout(() => G.state === 'won' && openSheet('뻘을 다 팠어요', `${mmss(G.t)} 걸렸고 갯것 ${G.found}개를 담았어요.${top ? ' 지금까지 가장 빨라요.' : G.bites ? ` 꽃게한테는 ${G.bites}번 물렸어요.` : ''}`, [['공유하기', () => window.WonderLab?.share({ title: '꽃게 갯벌', text: `꽃게 갯벌 ${LV[G.lv].name}을 ${mmss(G.t)}에 다 팠어요.` })]], G.got), reduced() ? 400 : 4700);
}
function askHint() {
  audio.ensure(); if (G.state === 'wait') { tell('첫 삽은 어디를 떠도 괜찮아요. 꽃게는 첫 자리 둘레에 없어요.'); return; } if (G.state !== 'play') return; G.clean = false;
  const wrong = [...G.flag].findIndex((f, i) => f && !G.mine[i]); if (wrong >= 0) { hint = { safe: [], crab: [], from: [wrong] }; tell('표시한 깃발 자리에는 꽃게가 없어요. 다시 세어 보세요.'); return; }
  const known = new Uint8Array(G.W * G.H); for (let i = 0; i < known.length; i++) if (G.flag[i] || G.up[i] !== undefined) known[i] = 1; let s = null;
  s = infer(G.W, G.H, G.num, G.open, known, G.m); if (!s) return; hint = { safe: s.safe, crab: s.crab, from: s.from }; const n = s.from[0], A = G.num[n], Bn = G.num[s.from[1]];
  tell(s.rule === 'full' ? `표시한 ${A} 둘레에서 꽃게 자리는 다 찾았어요. 밝은 칸은 파도 돼요.` : s.rule === 'all' ? `표시한 ${A} 둘레에 남은 칸 수가 남은 꽃게 수와 같아요. 붉은 칸은 모두 꽃게예요.` : s.rule === 'pair' ? (s.safe.length ? `표시한 ${A}, ${Bn} 둘을 겹쳐 보세요. 함께 닿는 칸에 꽃게가 다 있어서 밝은 칸은 비어 있어요.` : `표시한 ${A}, ${Bn} 둘을 겹쳐 보세요. 함께 닿는 칸만으로는 수가 모자라서 붉은 칸에 꽃게가 있어요.`) : s.rule === 'none' ? '꽃게를 모두 찾았어요. 남은 칸은 다 파도 돼요.' : '남은 칸 수와 남은 꽃게 수가 같아요. 모두 꽃게예요.');
  audio.tone({ freq: 587, dur: .5, gain: .08, send: .5 }); cur = (s.safe[0] ?? s.crab[0]);
}

/* ---------- 화면 ---------- */
function hud() { $('#left').textContent = G.m - G.flag.reduce((a, b) => a + b, 0) - (G.state === 'won' ? G.m : Object.keys(G.up).length); $('#time').textContent = mmss(G.t); $('#b-hint').disabled = !['wait', 'play'].includes(G.state); }
function paintBag() { const b = $('#bag'); b.replaceChildren(); FIND.forEach((n, i) => { if (!bagN[i]) return; const s = document.createElement('span'), c = mk(64, 64); shell(c.getContext('2d'), i, 32, 32, 21); c.setAttribute('role', 'img'); c.setAttribute('aria-label', n); s.title = n; s.append(c, String(bagN[i])); b.append(s); }); }
function openSheet(title, body, acts = [], got = []) {
  const best = window.WonderLab?.load()?.minesweeper?.best || {}; $('#s-title').textContent = title; $('#s-body').textContent = body; const p = $('#pick'), a = $('#s-acts'); p.replaceChildren(); a.replaceChildren(); $('#s-got').replaceChildren(...got.slice(0, 14).map((k, n) => { const c = mk(72, 72); shell(c.getContext('2d'), k, 36, 36, 24, n * 5); c.style.animationDelay = `${n * 60 + 120}ms`; c.setAttribute('role', 'img'); c.setAttribute('aria-label', FIND[k]); return c; })); const mid = G.state === 'bit';
  if (!mid) LV.forEach((L, i) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'k-btn'; b.innerHTML = `<b>${L.name}</b><small>${L.a * L.b}칸, 꽃게 ${L.m}<br>${Number.isFinite(best[`t${i}`]) ? '최고 ' + mmss(best[`t${i}`]) : '기록 없음'}</small>`; const r = $('#slot').getBoundingClientRect(), w = wide(), u = Math.min(r.width / (w ? L.b : L.a), r.height / (w ? L.a : L.b)); if (u < 20) { b.disabled = true; b.lastChild.textContent = '화면이 작아 손가락으로 파기 어려워요'; } b.onclick = () => { audio.ensure(); sheet.close(); start(i); }; p.append(b); });
  for (const [t, f, go] of [...acts, ...(mid ? [] : [['닫기', () => {}]])]) { const b = document.createElement('button'); b.type = 'button'; b.className = 'k-btn' + (go ? ' k-btn--go' : ''); b.textContent = t; b.onclick = () => { audio.ensure(); if (t !== '공유하기') sheet.close(); f(); }; a.append(b); } if (!sheet.open) sheet.showModal();
}
sheet.addEventListener('cancel', () => { if (G.state === 'bit') G.state = 'play'; });
const view = fitCanvas(cv, { ctx, onResize: (w, h) => { ground = null; clearTimeout(view_t); view_t = setTimeout(() => { buildGround(w, h); }, ground ? 80 : 0); G && layout(true); } }); var view_t;
function layout(force) { const r = $('#slot').getBoundingClientRect(), u = Math.floor(Math.min(r.width / G.W, r.height / G.H, 78)); if (u < 4) return; B = { u, x: Math.round(r.left + (r.width - u * G.W) / 2), y: Math.round(r.top + (r.height - u * G.H) / 2) }; const px = Math.round(u * view.dpr); if (px !== tileU) buildTiles(px); if (force) bake(); }
new ResizeObserver(() => G && layout(true)).observe($('#slot'));
let T = 0;
loop({ render(_, dt, t) {
  if (!G) return; T = t; if (G.state === 'play' && !sheet.open) { G.t += dt; $('#time').textContent = mmss(G.t); } const { x, y, u } = B, w = G.W * u, h = G.H * u, mv = !reduced();
  if (!ground) { ctx.fillStyle = '#d9b581'; ctx.fillRect(0, 0, view.w, view.h); } else ctx.drawImage(ground, 0, 0, view.w, view.h);
  sea(t, dt, mv); ctx.save(); if (shakeT > 0) { shakeT -= dt; ctx.translate(Math.sin(t * 90) * 14 * shakeT, Math.cos(t * 76) * 11 * shakeT); } if (chainT > 0) chainT -= dt;
  // 판 바닥: 얕은 물이 깔린 모래
  const p = u * .16; ctx.save(); ctx.shadowColor = 'rgba(48,38,28,.55)'; ctx.shadowBlur = 16; ctx.fillStyle = '#7fcfca'; ctx.beginPath(); ctx.roundRect(x - p, y - p, w + 2 * p, h + 2 * p, u * .24); ctx.fill(); ctx.restore(); ctx.save(); ctx.beginPath(); ctx.roundRect(x - p, y - p, w + 2 * p, h + 2 * p, u * .24); ctx.clip();
  if (bed) { ctx.save(); ctx.translate(x, y); ctx.scale(.8, .8); ctx.fillStyle = (bed.pat ??= ctx.createPattern(bed, 'repeat')); ctx.fillRect(-60, -60, w * 1.25 + 120, h * 1.25 + 120); const o = mv ? t * 9 : 0; ctx.translate(o % 256, (o * .6) % 256); ctx.fillStyle = (caus.pat ??= ctx.createPattern(caus, 'repeat')); ctx.fillRect(-400, -400, w * 1.25 + 700, h * 1.25 + 700); ctx.restore(); } ctx.restore();
  if (still) ctx.drawImage(still, x, y, w, h); if (mv && !G.up.gull) birds(t, dt, x, y, w, h); pops(dt, u);
  const box = (i, c, l) => { ctx.strokeStyle = c; ctx.lineWidth = l; ctx.beginPath(); ctx.roundRect(x + (i % G.W) * u + l / 2 + 1, y + (i / G.W | 0) * u + l / 2 + 1, u - l - 2, u - l - 2, u * .2); ctx.stroke(); }, fill = (i, c) => { ctx.fillStyle = c; ctx.beginPath(); ctx.roundRect(x + (i % G.W) * u + 2, y + (i / G.W | 0) * u + 2, u - 4, u - 4, u * .24); ctx.fill(); };
  if (hint) { const a = .45 + (mv ? Math.sin(t * 4) * .12 : 0); hint.safe.forEach((i) => { fill(i, `rgba(250,246,214,${a + .12})`); box(i, '#fffbe4', 3); }); hint.crab.forEach((i) => { fill(i, `rgba(190,48,22,${a})`); box(i, '#ffd8c8', 3); }); hint.from.forEach((i) => box(i, '#c43d22', 4)); }
  if (nudge) { nudge.t += dt; const k = Math.exp(-nudge.t * 5); for (const i of nudge.l) { const [a, b] = at(i); ctx.save(); ctx.translate(a, b); ctx.rotate(mv ? Math.sin(nudge.t * 34 + i) * .12 * k : 0); ctx.scale(1 + k * .06, 1 + k * .06); ctx.drawImage(tileAt(i), -u / 2, -u / 2, u, u); ctx.restore(); fill(i, `rgba(255,244,206,${k * .34})`); } if (nudge.t > .6) nudge = null; }
  if (press && !G.open[press.i] && G.state !== 'won') { press.t = (press.t || 0) + dt; fill(press.i, 'rgba(70,36,8,.34)'); if (press.t > .1 && tool === 'dig') { const [a, b] = at(press.i); ctx.lineCap = 'round'; for (const [c, l, e] of [['rgba(70,36,8,.45)', .13, 1], ['#fff6dc', .09, clamp((press.t - .1) / .28)]]) { ctx.strokeStyle = c; ctx.lineWidth = u * l; ctx.beginPath(); ctx.arc(a, b, u * .56, -Math.PI / 2, -Math.PI / 2 + TAU * e); ctx.stroke(); } } } else if (hover >= 0 && !G.open[hover]) fill(hover, 'rgba(255,250,232,.2)'); if (kb && cur >= 0) box(cur, '#fffdf0', 4), box(cur, '#1c4d6b', 2);
  if (G.fAt) G.fAt.t += dt;
  for (let i = 0; i < G.flag.length; i++) if (G.flag[i]) { const [a, b] = at(i), q = G.fAt?.i === i ? G.fAt.t : 9; flag(ctx, a, b - Math.max(0, 1 - q / .1) * u * .7, u * 1.12, mv ? t : 0, q < .1 ? 1.25 : 1 - Math.sin(Math.min(1, (q - .1) / .3) * TAU * 1.5) * .22 * Math.max(0, 1 - (q - .1) / .3)); }
  if (G.state === 'won') { G.party += dt; if (G.party > 2.1) tide = Math.min(1, tide + dt * (mv ? .3 : 1)); }
  for (const k in G.up) { const i = +k, q = (G.up[k] += dt); if (q < 0) continue; const [a, b] = at(i), s = Math.min(1, q / .18), e = 1 + (q < .4 ? Math.sin(q * 16) * (.4 - q) * .8 : 0), won = G.state === 'won' && mv && G.party > 1.3, bt = (G.party - 1.3) / .3, dx = won ? (Math.abs((bt % 2) - 1) - .5) * u * .5 : 0, hop = won ? Math.abs(Math.sin(bt * Math.PI)) * u * .2 : 0; if (boss?.i === i) continue; if (!G.pops?.has(k) && q > 0) { (G.pops ??= new Set()).add(k); splat(i, 10); ring(a, b, u * .8); } crab(ctx, a + dx, b + u * .06 - hop, u * (won ? .4 : .34) * s * e, mv ? (won ? bt * .45 : t + i) : 0, won ? 1 : 0); }
  for (const r of rings) { r.t += dt; if (r.t < 0) continue; const k = r.t / r.l; if (k >= 1) continue; ctx.globalAlpha = (1 - k) * .9; ctx.strokeStyle = r.c; ctx.lineWidth = Math.max(1.5, u * .1 * (1 - k)); ctx.beginPath(); ctx.arc(r.x, r.y, r.r * (1 - (1 - k) ** 3), 0, TAU); ctx.stroke(); } ctx.globalAlpha = 1; rings = rings.filter((r) => r.t < r.l);
  for (const f of fx) { f.t += dt; f.vy += u * 14 * dt; f.x += f.vx * dt; f.y += f.vy * dt; const k = 1 - f.t / f.l; if (k <= 0) continue; ctx.globalAlpha = k; ctx.fillStyle = f.c; ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, TAU); ctx.fill(); } ctx.globalAlpha = 1; fx = fx.filter((f) => f.t < f.l); if (boss) bossUp(dt, t, x, y, w, h, u);
  for (const m of marks) { m.t += dt; const k = m.t / 1.1, z = Math.min(1, m.t * 9), s = m.z || Math.min(24, u * .58); ctx.save(); ctx.globalAlpha = clamp((1 - k) * 3); ctx.font = `400 ${s}px "Gasoek One", sans-serif`; ctx.textAlign = 'center'; const hw = ctx.measureText(m.s).width / 2 + 8; ctx.translate(clamp(m.x, hw, view.w - hw), Math.max(s + 4, m.y - k * u * .7)); ctx.scale(z, z); ctx.lineJoin = 'round'; ctx.lineWidth = s * .28; ctx.strokeStyle = '#fffaf0'; ctx.strokeText(m.s, 0, 0); ctx.fillStyle = '#b5331a'; ctx.fillText(m.s, 0, 0); ctx.restore(); } marks = marks.filter((m) => m.t < 1.1);
  if (G.state === 'won' && G.party > 1.05) { const q = G.party - 1.05, k = mv ? clamp(q / .4) : 1, e = k * (2.2 - 1.2 * k), bt = (G.party - 1.3) / .3, r = Math.min(w, h) * .24; if (!G.big) { G.big = 1; shakeT = mv ? .22 : 0; ring(x + w / 2, y + h / 2, w * .7, 'rgba(255,240,190,.95)', .7); const s = B.u * .4; for (let n = 0; n < (mv ? 70 : 0); n++) { const a = Math.random() * TAU, v = s * (4 + Math.random() * 16); fx.push({ x: x + w / 2, y: y + h / 2, vx: Math.cos(a) * v, vy: Math.sin(a) * v - s * 12, r: 2 + Math.random() * 4, t: 0, l: .6 + Math.random() * .5, c: ['#e9fffb', '#ffd98c', '#ff9d5c', '#d9a765'][n % 4] }); } } const c = mv ? Math.max(0, 1 - ((bt * 2) % 1 + 1) % 1 * 2.4) : .5; giant(ctx, x + w / 2 + (mv ? Math.sin(bt * Math.PI / 2) * r * .14 : 0), y + h * .56 - (mv ? Math.abs(Math.sin(bt * Math.PI)) * r * .16 : 0) + (1 - k) * r, r * e, mv ? t : 0, c, 1); }
  if (tide > 0) { // 밀물
    const e = tide * tide * (3 - 2 * tide), yy = (a, o) => -40 + e * (view.h * 1.1 + 60) + Math.sin(a * .011 + t * .8 + o) * 15 + Math.sin(a * .027 - t * 1.3 + o) * 7; for (const [o, c, s] of [[1.4, 'rgba(90,214,214,.24)', -16], [0, 'rgba(30,160,190,.3)', 0]]) { ctx.beginPath(); ctx.moveTo(0, -60); for (let a = 0; a <= view.w + 12; a += 12) ctx.lineTo(a, yy(a, o) + s); ctx.lineTo(view.w, -60); ctx.fillStyle = c; ctx.fill(); if (!s && tide < 1) { ctx.beginPath(); for (let a = -12; a <= view.w + 12; a += 12) ctx.lineTo(a, yy(a, o)); ctx.lineCap = ctx.lineJoin = 'round'; for (const [q, l, d] of [[.35, 22, []], [.6, 9, []], [.95, 5, [30, 9, 12, 8]]]) { ctx.strokeStyle = `rgba(255,255,255,${q})`; ctx.lineWidth = l; ctx.setLineDash(d); ctx.stroke(); } ctx.setLineDash([]); } }
    if (caus) { ctx.save(); ctx.globalAlpha = e * .6; ctx.beginPath(); ctx.rect(0, 0, view.w, Math.max(0, yy(0, 0))); ctx.clip(); ctx.translate((t * 12) % 256, (t * 7) % 256); ctx.fillStyle = caus.pat; ctx.fillRect(-256, -256, view.w + 512, view.h + 512); ctx.restore(); }
  }
  if (G.state === 'won' && G.party > 2) { const k = clamp((G.party - 2) / 2), q = ctx.createLinearGradient(0, 0, 0, view.h); q.addColorStop(0, `rgba(255,120,60,${.75 * k})`); q.addColorStop(.6, `rgba(255,190,90,${.5 * k})`); q.addColorStop(1, `rgba(255,90,110,${.6 * k})`); ctx.save(); ctx.globalCompositeOperation = 'overlay'; ctx.fillStyle = q; ctx.fillRect(0, 0, view.w, view.h); ctx.restore(); if (mv) { ctx.fillStyle = '#fff6d8'; for (let i = 0; i < 46; i++) { const a = Math.max(0, Math.sin(t * 2.6 + i * 2.4)) ** 6 * k, X = (i * 97.3) % view.w, Y = (i * 61.7 + t * 9) % view.h, s = 2 + (i % 4); if (a < .05) continue; ctx.globalAlpha = a; ctx.beginPath(); ctx.moveTo(X, Y - s * 2.4); ctx.quadraticCurveTo(X, Y, X + s * 2.4, Y); ctx.quadraticCurveTo(X, Y, X, Y + s * 2.4); ctx.quadraticCurveTo(X, Y, X - s * 2.4, Y); ctx.quadraticCurveTo(X, Y, X, Y - s * 2.4); ctx.fill(); } ctx.globalAlpha = 1; } }
  ctx.restore();
} });
/** 파인 칸: 모래가 네 조각으로 부서지고 물이 드러나며 숫자가 떠오른다. 가까운 칸부터 물결처럼 번진다 */
function pops(dt, u) {
  if (!anim.length) return; const g = still.getContext('2d');
  for (const a of anim) {
    a.t += dt; const [x, y] = at(a.i), im = tileAt(a.i); if (a.t < 0) { ctx.drawImage(im, x - u / 2, y - u / 2, u, u); continue; }
    if (!a.hit) { a.hit = 1; splat(a.i, anim.length > 20 ? 4 : 11); ring(x, y, u * .62, 'rgba(255,255,255,.8)', .32); }
    const k = a.t / .36, z = im.width / 2, e = 1 - (1 - clamp(k)) ** 2; if (k < 1 && !reduced()) for (let q = 0; q < 4; q++) { const sx = q % 2, sy = q >> 1, vx = (sx - .5) * 2, vy = (sy - .5) * 2; ctx.save(); ctx.globalAlpha = 1 - k * k; ctx.translate(x + vx * u * (.25 + e * .55), y + vy * u * (.25 + e * .3) - Math.sin(k * 2.4) * u * .5 + k * k * u * .55); ctx.rotate(a.s * (q - 1.5) * e * 1.1); ctx.scale(1 - k * .45, 1 - k * .45); ctx.drawImage(im, sx * z, sy * z, z, z, -u / 4, -u / 4, u / 2, u / 2); ctx.restore(); }
    const n = a.bare ? 0 : clamp((a.t - .07) / .2); if (n > 0) { const s = n < 1 ? n * (1.9 - n * .9) * (1 + Math.sin(n * Math.PI) * .42) : 1; ctx.save(); ctx.translate(x, y); ctx.scale(s, s); face(ctx, a.i, 0, 0, u); ctx.restore(); }
    if (k >= 1) { a.done = 1; if (!a.bare) face(g, a.i, x - B.x, y - B.y, u); }
  }
  anim = anim.filter((a) => !a.done);
}
/** 물린 순간: 판을 뚫고 나온 대왕 꽃게가 집게를 두 번 콱콱 */
function bossUp(dt, t, x, y, w, h, u) {
  boss.t += dt; const [a, b] = at(boss.i), mv = !reduced(), k = mv ? clamp(boss.t / .34) : 1, e = 1 - (1 - k) ** 3, r = lerp(u * .3, Math.min(w, h) * .25, e) * (1 + (mv ? Math.sin(Math.min(1, boss.t / .7) * 9) * .07 * Math.max(0, 1 - boss.t / .7) : 0)), X = lerp(a, clamp(a, x + w * .42, x + w * .58), e), Y = lerp(b, y + h * .56, e);
  ctx.fillStyle = `rgba(70,28,6,${.34 * e})`; ctx.fillRect(-20, -20, view.w + 40, view.h + 40); const c = boss.t, s = c < .5 ? 0 : c < .58 ? (c - .5) / .08 : c < .8 ? 1 - (c - .58) / .22 : c < .88 ? (c - .8) / .08 : 1;
  giant(ctx, X, Y - (mv && k < 1 ? Math.sin(k * Math.PI) * r * .7 : 0), r, mv ? t : 0, mv ? s : 1);
  for (const [n, z] of [[1, .57], [2, .87]]) if (boss.snap < n && c > z) { boss.snap = n; shakeT = mv ? .34 : 0; haptic(n === 2 ? 70 : 40); audio.noise({ dur: .05, gain: .3, freq: 2400, q: 2 }); audio.tone({ freq: n === 2 ? 1250 : 980, slideTo: 260, dur: .07, gain: .16, type: 'square', cutoff: 2600 }); audio.tone({ freq: 120, slideTo: 60, dur: .16, gain: .24 }); marks.push({ x: X + (n === 2 ? r * 1.05 : -r * 1.05), y: Y - r * (n === 2 ? 1.55 : 1.3), s: '콱', z: r * (n === 2 ? .95 : .62), t: 0 }); }
}
/** 아래에서 밀려왔다 빠지는 잔물결. 판 바깥도 살아 있다 */
function sea(t, dt, mv) {
  const k = mv ? .5 - .5 * Math.cos(t * .62) : .4, top = view.h - 34 - k * Math.min(110, view.h * .13), yy = (a, o) => top + Math.sin(a * .013 + t * .5 + o) * 9 + Math.sin(a * .037 - t * .9 + o) * 4; if (mv && audio.ctx && (wave -= dt) < 0) { wave = 10.1; audio.noise({ dur: 3.4, gain: .018, band: 'lowpass', freq: 500, slideTo: 1500 }); }
  for (const [o, c, s] of [[1.3, 'rgba(255,250,235,.4)', -9], [.6, 'rgba(96,200,204,.62)', 0], [0, 'rgba(52,170,184,.5)', 15]]) { ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(0, view.h); for (let a = 0; a <= view.w + 16; a += 16) ctx.lineTo(a, yy(a, o) + s); ctx.lineTo(view.w, view.h); ctx.fill(); if (!s) { ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.lineWidth = 3.5; ctx.beginPath(); for (let a = 0; a <= view.w + 16; a += 16) ctx.lineTo(a, yy(a, o)); ctx.stroke(); } }
}
/** 가끔 갈매기 그림자가 판 위를 지나간다 */
function birds(t, dt, x, y, w, h) {
  gull.t += dt; if (gull.t > 9) gull = { t: 0, r: Math.random() * .5 + .2 }; if (gull.t < 0 || gull.t > 3.4) return; const k = gull.t / 3.4, X = x - w * .3 + k * w * 1.6, Y = y + h * (gull.r + .35 - k * .4), s = Math.min(w, h) * .13, f = Math.sin(t * 6) * .35 * (Math.sin(t * .9) > 0 ? 1 : .2);
  if (!gull.cry && gull.t > .8) { gull.cry = 1; if (audio.ctx && G.state === 'play') for (const d of [0, .24, .44]) audio.tone({ freq: 1250, slideTo: 860, at: audio.now + d, dur: .15, gain: .012, type: 'triangle', send: .5, pan: k * 1.4 - .7 }); }
  ctx.save(); ctx.translate(X, Y); ctx.rotate(-.3); ctx.fillStyle = 'rgba(50,40,20,.2)'; ctx.beginPath(); ctx.moveTo(s * .55, 0); ctx.quadraticCurveTo(s * .1, -s * .2, -s * .1, -s * (1.3 - f)); ctx.quadraticCurveTo(-s * .5, -s * .5, -s * .3, -s * .12); ctx.lineTo(-s * .75, 0); ctx.lineTo(-s * .3, s * .12); ctx.quadraticCurveTo(-s * .5, s * .5, -s * .1, s * (1.3 - f)); ctx.quadraticCurveTo(s * .1, s * .2, s * .55, 0); ctx.fill(); ctx.restore();
}

/* ---------- 입력 ---------- */
const cell = (e) => { const p = pointIn(cv, e), c = Math.floor((p.x - B.x) / B.u), r = Math.floor((p.y - B.y) / B.u); return c >= 0 && r >= 0 && c < G.W && r < G.H ? r * G.W + c : -1; };
cv.addEventListener('pointerdown', (e) => { audio.ensure(); kb = false; const i = cell(e); if (i < 0) { const p = pointIn(cv, e); ring(p.x, p.y, 46, 'rgba(255,255,255,.9)', .5); ring(p.x, p.y, 26, 'rgba(255,255,255,.7)', .4, .09); if (!reduced()) for (let k = 0; k < 9; k++) { const a = Math.random() * TAU, v = 60 + Math.random() * 130; fx.push({ x: p.x, y: p.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 130, r: 1.5 + Math.random() * 2.5, t: 0, l: .45, c: k % 2 ? '#e9fffb' : '#d9a765' }); } audio.noise({ dur: .12, gain: .1, freq: 1400 + Math.random() * 900, slideTo: 500, q: .9 }); audio.tone({ freq: 380 + Math.random() * 180, slideTo: 760, dur: .09, gain: .06, send: .2 }); return; } if (e.button === 2) { mark(i); return; } if (e.button) return; press = { i, id: e.pointerId, x: e.clientX, y: e.clientY, long: setTimeout(() => { if (press) { press = null; mark(i); } }, 380) }; });
let brush = 0; // 손끝으로 쓸면 모래가 사각거리고 물이 찰랑인다
cv.addEventListener('pointermove', (e) => { if (e.buttons && !press && performance.now() - brush > 75) { brush = performance.now(); const p = pointIn(cv, e), i = cell(e), wet = i < 0 || G.open[i]; ring(p.x, p.y, wet ? 30 : 20, wet ? 'rgba(255,255,255,.85)' : 'rgba(255,236,196,.8)', .45); if (!reduced()) for (let k = 0; k < 3; k++) fx.push({ x: p.x, y: p.y, vx: (Math.random() - .5) * 120, vy: -50 - Math.random() * 90, r: 1.4 + Math.random() * 2, t: 0, l: .4, c: wet ? '#e9fffb' : '#d9a765' }); if (!wet && !nudge && G.state === 'play') nudge = { l: [i], t: .1 }; audio.noise({ dur: .09, gain: .055, freq: (wet ? 900 : 2700) * (.8 + Math.random() * .4), q: .8, pan: clamp(p.x / view.w * 1.4 - .7, -1, 1) }); }
  hover = e.pointerType === 'mouse' ? cell(e) : -1; if (press && Math.hypot(e.clientX - press.x, e.clientY - press.y) > 14 && cell(e) !== press.i) { clearTimeout(press.long); press = null; } });
cv.addEventListener('pointerup', () => { if (!press) return; clearTimeout(press.long); const i = press.i; press = null; cur = i; tool === 'flag' && !G.open[i] ? mark(i) : dig(i); });
cv.addEventListener('pointercancel', () => { if (press) clearTimeout(press.long); press = null; }); cv.addEventListener('pointerleave', () => { hover = -1; }); cv.addEventListener('contextmenu', (e) => e.preventDefault());
cv.addEventListener('keydown', (e) => { const mv = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; audio.ensure(); kb = true; if (mv) { e.preventDefault(); const c = clamp(cur % G.W + mv[0], 0, G.W - 1), r = clamp((cur / G.W | 0) + mv[1], 0, G.H - 1); cur = r * G.W + c; tell(`${r + 1}행 ${c + 1}열, ${G.open[cur] ? (G.num[cur] || '빈 자리') : G.flag[cur] ? '깃발' : '안 판 뻘'}`); } else if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); if (!e.repeat) dig(cur); } else if (e.key === 'f') mark(cur); else if (e.key === 'h') askHint(); });
$('#t-dig').onclick = () => setTool('dig'); $('#t-flag').onclick = () => setTool('flag'); $('#b-hint').onclick = askHint; $('#b-new').onclick = () => { audio.ensure(); openSheet('어느 뻘로 갈까요', '어느 판이든 숫자만 보고 끝까지 팔 수 있어요.'); }; audio.bindMute($('#mute'));

await Promise.race([document.fonts.load('400 40px "Gasoek One"', '0123456789'), new Promise((r) => setTimeout(r, 1200))]);
start(0); paintBag();
{ const c = Math.floor(G.H / 2) * G.W + (G.W >> 1); for (let s = 1; s < 60; s++) { const p = make(G.W, G.H, G.m, c, rng(G.seed + s)), n = solve(G.W, G.H, p.mine, c); const f = new Uint8Array(G.W * G.H), k = flood(G.W, G.H, p.num, f, c).length; if (k > 12 && k < 34 && n.ok) { G.seed += s; G.wake = reduced() ? 0 : .7; dig(c); G.t = G.wake = 0; chain = 0; tell('첫 삽은 떠 두었어요. 숫자는 둘레에 숨은 꽃게 수예요.'); break; } } }
window.__lab = { get G() { return G; }, get B() { return B; }, get hint() { return hint; }, get busy() { return anim.length; }, start, dig, mark, make: (W, H, m, s, seed) => make(W, H, m, s, rng(seed)), solve, infer, around };
