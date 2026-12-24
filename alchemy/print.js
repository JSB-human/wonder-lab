/* 그림판을 한지에 찍는다: 물감 몇 가지로 줄이고, 경계를 칼자국 같은 먹선으로 새기고, 나뭇결과 어긋남을 넣는다. */
import { BLOCKS } from './blocks.js';
import { rng } from '../lib/kit.js';
export const N = 168;
const PAL = { k: [44, 36, 32], r: [178, 62, 44], o: [206, 116, 58], y: [221, 172, 82], g: [98, 128, 78], b: [54, 86, 118], c: [150, 184, 178], p: [222, 158, 138], n: [138, 92, 58], w: [247, 239, 220], s: [166, 158, 142], l: [158, 170, 92] }, KEYS = Object.keys(PAL);
const lab = ([r, g, b]) => { const f = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; r = f(r); g = f(g); b = f(b); const l = Math.cbrt(0.4122 * r + 0.5363 * g + 0.0515 * b), m = Math.cbrt(0.2119 * r + 0.6807 * g + 0.1074 * b), s = Math.cbrt(0.0883 * r + 0.2817 * g + 0.6300 * b); return [0.2105 * l + 0.7936 * m - 0.0041 * s, 1.978 * l - 2.4286 * m + 0.4506 * s, 0.0259 * l + 0.7828 * m - 0.8087 * s]; };
const PL = KEYS.map((k) => lab(PAL[k]));
const mk = (N) => { const c = document.createElement('canvas'); c.width = c.height = N; return c; };
/* 결: 가로로 길게 흐르는 나뭇결과 물감이 덜 묻은 점 */
const TEX = new Map();
function tex(N) { const had = TEX.get(N); if (had) return had; const grain = new Float32Array(N * N), speck = new Float32Array(N * N), z = 168 / N; TEX.set(N, { grain, speck });
  const r = rng(11), row = Array.from({ length: 64 }, () => r()), g = (v) => { const i = Math.floor(v), f = v - i; return row[i & 63] * (1 - f) + row[(i + 1) & 63] * f; };
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const X = x * z, Y = y * z, w = Math.sin(X * 0.021 + 1) * 5 + Math.sin(X * 0.05) * 1.6; grain[y * N + x] = Math.max(0, g((Y + w) * 0.42) * 0.7 + g((Y + w) * 1.3 + 20) * 0.5 - 0.42); speck[y * N + x] = r(); }
  for (let k = 0; k < 2; k++) for (let i = N + 1; i < N * N - N - 1; i++) speck[i] = (speck[i] * 2 + speck[i + 1] + speck[i - 1] + speck[i + N] + speck[i - N]) / 6;
  return TEX.get(N); }

function carve(g, src, N) {
  g.scale(N / 100, N / 100); g.translate(4, 4); g.scale(0.92, 0.92); g.lineCap = g.lineJoin = 'round';
  for (const s of src.split('|')) { const col = `rgb(${PAL[s[0]]})`, at = s.indexOf('@'); if (at === 1) { const [x, y, rx, ry] = s.slice(2).split(',').map(Number); g.fillStyle = col; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, 7); g.fill(); continue; } const c = s.indexOf(':'), w = +s.slice(1, c), p = new Path2D(s.slice(c + 1)); if (w) { g.strokeStyle = col; g.lineWidth = w; g.stroke(p); } else { g.fillStyle = col; g.fill(p); } }
}
const EMO = '"Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';
const probe = (t) => { const c = document.createElement('canvas'); c.width = c.height = 24; const g = c.getContext('2d', { willReadFrequently: true }); g.font = `18px ${EMO}`; g.textBaseline = 'middle'; g.fillText(t, 1, 13); return g.getImageData(0, 0, 24, 24).data.join(); };
let tofu = null;
function glyph(g, icon, N) { // 글리프가 없으면 false
  tofu ??= [probe('\u{10FFFE}'), probe('\u{1FAFF}\u{E0001}')]; const p = probe(icon); if (tofu.includes(p) || !/[1-9]/.test(p)) return false;
  g.font = `${N * 0.76}px ${EMO}`; if (g.measureText(icon).width > N * 1.25) icon = [...icon][0]; const m = g.measureText(icon), w = m.actualBoundingBoxRight + m.actualBoundingBoxLeft, h = m.actualBoundingBoxAscent + m.actualBoundingBoxDescent, k = Math.min(1.25, N * 0.86 / Math.max(w, h, 1)); if (!w || !h) return false;
  g.translate(N / 2, N / 2); g.scale(k, k); g.fillStyle = '#2c2420'; g.fillText(icon, m.actualBoundingBoxLeft - w / 2, m.actualBoundingBoxAscent - h / 2); return true;
}
function stamp(g, name, N) { g.fillStyle = `rgb(${PAL.r})`; g.beginPath(); g.roundRect(N * 0.14, N * 0.14, N * 0.72, N * 0.72, 10); g.fill(); g.fillStyle = `rgb(${PAL.w})`; g.font = `${N * 0.54}px "Song Myung", serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(name[0], N / 2, N * 0.52); }

const cache = new Map();
export function has(name) { return cache.has(name); }
/** 원소 하나를 찍는다. 크게 찍을 때 화면이 멈추지 않게 여러 번에 나눠 돌린다. */
function* press(name, icon, N) {
  const Z = N / 168, { grain, speck } = tex(N); let out;
  const s = mk(N), g = s.getContext('2d', { willReadFrequently: true }), own = BLOCKS[name]; if (own) carve(g, own, N); else if (!glyph(g, icon, N)) { g.resetTransform(); g.clearRect(0, 0, N, N); stamp(g, name, N); }
  if (!own) { const t = mk(N), q = t.getContext('2d'); q.drawImage(s, 0, 0, 70, 70); g.resetTransform(); g.clearRect(0, 0, N, N); g.imageSmoothingQuality = 'high'; g.drawImage(t, 0, 0, 70, 70, 0, 0, N, N); }
  yield;
  const d = g.getImageData(0, 0, N, N).data; let id = new Int8Array(N * N).fill(-1); const memo = new Map();
  for (let i = 0; i < N * N; i++) { if (d[i * 4 + 3] < 118) continue; const key = (d[i * 4] >> 3) << 10 | (d[i * 4 + 1] >> 3) << 5 | d[i * 4 + 2] >> 3; let v = memo.get(key); if (v === undefined) { const c = lab([d[i * 4], d[i * 4 + 1], d[i * 4 + 2]]), ch = Math.hypot(c[1], c[2]); let b = 9; for (let k = 0; k < PL.length; k++) { const P = PL[k], pc = Math.hypot(P[1], P[2]), e = (c[0] - P[0]) ** 2 * 1.1 + ((c[1] - P[1]) ** 2 + (c[2] - P[2]) ** 2) * 3.2 + (ch > 0.06 && pc < 0.035 ? 0.02 : 0); if (e < b) { b = e; v = k; } } memo.set(key, v); } id[i] = v; }
  yield; const R = own ? 1 : Z > 1 ? 5 : 3; for (let pass = 0; pass < (own ? 1 : 2); pass++) { const nx = id.slice(), cnt = new Float32Array(13); for (let y = R; y < N - R; y++) { if (Z > 1 && y % 24 === 0) yield; for (let x = R; x < N - R; x++) { cnt.fill(0); for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) cnt[id[(y + j) * N + x + i] + 1]++; cnt[1] *= own ? 1 : 2.6; let m = 0; for (let k = 1; k < 13; k++) if (cnt[k] > cnt[m]) m = k; nx[y * N + x] = m - 1; } } id = nx; }
  // 먹선: 겉선은 굵게, 안쪽은 색이 많이 다를 때만 가늘게
  const line = new Float32Array(N * N), put = (x, y, r) => { const c = Math.ceil(r); for (let j = -c; j <= c; j++) for (let i = -c; i <= c; i++) { const X = x + i, Y = y + j; if (X < 0 || Y < 0 || X >= N || Y >= N) continue; const v = r + 0.5 - Math.hypot(i, j); if (v > line[Y * N + X]) line[Y * N + X] = Math.min(1, v); } };
  for (let y = 0; y < N; y++) { if (Z > 1 && y % 40 === 0) yield; for (let x = 0; x < N; x++) { const a = id[y * N + x]; for (const [X, Y] of [[x + 1, y], [x, y + 1]]) { const b = X < N && Y < N ? id[Y * N + X] : -1; if (a === b) continue; const j = 0.75 + speck[y * N + x] * 0.6 + Math.sin(x * 0.09 + y * 0.07) * 0.25; if (a < 0 || b < 0) put(x, y, 2.3 * j * Z); else { const p = PL[a], q = PL[b], e = Math.hypot(p[0] - q[0], (p[1] - q[1]) * 1.6, (p[2] - q[2]) * 1.6); if (e > (own ? 0.1 : 0.15)) put(x, y, (own ? 1.7 : 1.35) * j * Z); } } } }
  yield; out = mk(N); const o = out.getContext('2d'), im = o.createImageData(N, N), D = im.data;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = y * N + x, u = x - Math.round(2 * Z), v = y - Math.round(Z), c = u >= 0 && v >= 0 ? id[v * N + u] : -1; let r = 0, G = 0, b = 0, a = 0; if (c >= 0) { const P = PAL[KEYS[c]]; a = KEYS[c] === 'w' ? 0.85 : Math.max(0, 0.97 - grain[i] * 0.72 - (speck[i] > 0.6 ? 0.4 : 0)); const t = (speck[(i * 7) % (N * N)] - 0.5) * 22; [r, G, b] = [P[0] + t, P[1] + t, P[2] + t]; } const l = line[i] * (speck[i] > 0.66 ? 0.35 : 0.94); if (l > 0) { r = r * (1 - l) + 40 * l; G = G * (1 - l) + 31 * l; b = b * (1 - l) + 26 * l; a = Math.max(a, l); } D[i * 4] = r; D[i * 4 + 1] = G; D[i * 4 + 2] = b; D[i * 4 + 3] = a * 255; }
  o.putImageData(im, 0, 0); return out;
}
/** 그림패 크기로 바로 찍은 캔버스 (N×N, 바탕은 투명) */
export function print(name, icon) { let out = cache.get(name); if (out) return out; const it = press(name, icon, N); for (;;) { const s = it.next(); if (s.done) { out = s.value; break; } } cache.set(name, out); return out; }
/** 솥에서 솟는 큰 그림. 틈틈이 찍고, 다 되면 done을 부른다. */
const bigs = new Map();
export function big(name, icon, done) {
  const had = bigs.get(name); if (had) { done(had); return; }
  const it = press(name, icon, 384), go = () => { const t = performance.now(); while (performance.now() - t < 5) { const s = it.next(); if (s.done) { bigs.set(name, s.value); if (bigs.size > 8) bigs.delete(bigs.keys().next().value); done(s.value); return; } } setTimeout(go, 6); }; go();
}
