import { $, $$, clamp, lerp, loop, fitCanvas, audio, reduced, rng, haptic } from '../lib/kit.js';
const ye = (w) => { const s = String(w), c = s.charCodeAt(s.length - 1), k = c - 44032; return s + ((k >= 0 && k < 11172 ? k % 28 : '013678lmnr'.includes(s.at(-1).toLowerCase())) ? '이에요' : '예요'); }; // 받침에 맞춰 이에요/예요
const lab = window.WonderLab;

/* ═════ 지형 ═════ 비용: 그 칸을 지나는 데 드는 힘 */
const SNOW = 0, WOOD = 1, DEEP = 2, ICE = 3, ROCK = 4;
const LAND = [{ n: '눈밭', c: 1 }, { n: '숲', c: 3 }, { n: '깊은 눈', c: 5 }, { n: '언 호수', c: 2 }, { n: '절벽', c: Infinity }];
let C = 47, R = 27, cells = new Uint8Array(C * R), S = 0, G = 0, seed = 1, isMaze = false, hill = null, segs = [];
const id = (x, y) => y * C + x, X = (i) => i % C, Y = (i) => Math.floor(i / C), inside = (x, y) => x >= 0 && y >= 0 && x < C && y < R;

function noiseFn(sd) {
  const r = rng(sd), P = Float32Array.from({ length: 4096 }, r), v = (x, y) => P[((x & 63) + (y & 63) * 64)], s = (t) => t * t * t * (t * (t * 6 - 15) + 10);
  const n = (x, y) => { const a = Math.floor(x), b = Math.floor(y), u = s(x - a), w = s(y - b); return lerp(lerp(v(a, b), v(a + 1, b), u), lerp(v(a, b + 1), v(a + 1, b + 1), u), w); };
  return (x, y, oct = 5) => { let t = 0, a = 0.5, f = 1; for (let i = 0; i < oct; i++) { t += a * n(x * f + i * 17.3, y * f + i * 9.1); a *= 0.5; f *= 2.03; } return t / (1 - 0.5 ** oct); };
}
const Q = 6; // 한 칸을 6×6으로 나눠 높이를 잰다
function makeHill(sd) {
  const n = noiseFn(sd), w = C * Q + 1, h = R * Q + 1, H = new Float32Array(w * h), k = 3.1 / Math.min(C, R);
  let lo = 9, hi = -9;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const u = (x / Q) * k, v = (y / Q) * k, rid = 1 - Math.abs(n(u + 40, v + 7, 3) * 2 - 1), e = n(u, v, 4) * 0.75 + rid * rid * 0.42; H[y * w + x] = e; if (e < lo) lo = e; if (e > hi) hi = e; }
  for (let i = 0; i < H.length; i++) H[i] = (H[i] - lo) / (hi - lo);
  hill = { H, w, h }; segs = [];
  const step = 0.052;
  for (let L = step, k2 = 1; L < 1; L += step, k2++) for (let y = 0; y < h - 1; y++) for (let x = 0; x < w - 1; x++) {
    const i = y * w + x, a = H[i] - L, b = H[i + 1] - L, c = H[i + w + 1] - L, d = H[i + w] - L; if ((a > 0) === (b > 0) && (b > 0) === (c > 0) && (c > 0) === (d > 0)) continue;
    const p = []; if (a > 0 !== b > 0) p.push(x + a / (a - b), y); if (b > 0 !== c > 0) p.push(x + 1, y + b / (b - c)); if (c > 0 !== d > 0) p.push(x + d / (d - c), y + 1); if (d > 0 !== a > 0) p.push(x, y + a / (a - d));
    for (let q = 0; q + 3 < p.length; q += 4) segs.push([p[q] / Q, p[q + 1] / Q, p[q + 2] / Q, p[q + 3] / Q, k2]);
  }
}
const hAt = (x, y) => hill.H[Math.round(clamp(y, 0, R) * Q) * hill.w + Math.round(clamp(x, 0, C) * Q)];
function clearEnds() { for (const e of [S, G]) for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (inside(X(e) + dx, Y(e) + dy) && !isMaze) cells[id(X(e) + dx, Y(e) + dy)] = SNOW; }
function carveMountain(sd) {
  makeHill(sd); const n = noiseFn(sd + 77), k = 6 / Math.min(C, R); cells = new Uint8Array(C * R); isMaze = false;
  const slope = Float32Array.from({ length: C * R }, (_, i) => { const x = X(i) + 0.5, y = Y(i) + 0.5; return Math.hypot(hAt(x + 1, y) - hAt(x - 1, y), hAt(x, y + 1) - hAt(x, y - 1)) + n(x * 0.31, y * 0.31, 2) * 0.05; }), cut = [...slope].sort((p, q) => q - p)[Math.floor(C * R * 0.15)];
  for (let i = 0; i < C * R; i++) { const x = X(i), y = Y(i), e = hAt(x + 0.5, y + 0.5), f = n(x * k, y * k, 2), g = n(x * k * 0.8 + 30, y * k * 0.8 + 5, 2); cells[i] = slope[i] > cut ? ROCK : e < 0.14 ? ICE : g > 0.56 && e > 0.36 ? DEEP : f > 0.52 && e < 0.8 ? WOOD : SNOW; }
  // 외톨이 바위는 지우고 틈은 메운다
  const nb = (i) => { let c = 0; for (const [a, b] of D8) if (inside(X(i) + a, Y(i) + b) && cells[i + a + b * C] === ROCK) c++; return c; };
  for (let i = 0; i < C * R; i++) { const c = nb(i); if (cells[i] === ROCK && c < 2) cells[i] = SNOW; else if (cells[i] !== ROCK && c > 5) cells[i] = ROCK; }
  S = id(2, R - 3); G = id(C - 3, 2); clearEnds();
}
function newMountain() {
  let best = null;
  for (let t = 0; t < 26; t++) {
    const sd = 1 + Math.floor(Math.random() * 1e6); carveMountain(sd); const r = ALG.map((a) => solve(a.k)); if (!r[1].found) continue;
    const q = (r[3].cost / r[1].cost - 1) * 1.6 + (1 - r[2].order.length / r[1].order.length) + (r[0].cost / r[1].cost - 1) * 0.6; if (r[3].order.length < r[2].order.length && (!best || q > best.q)) best = { q, sd }; if (t > 9 && best?.q > 0.95) break;
  }
  seed = best ? best.sd : 1; carveMountain(seed); mapChanged();
}
function newMaze() {
  seed = 1 + Math.floor(Math.random() * 1e6); makeHill(seed); isMaze = true; cells = new Uint8Array(C * R).fill(ROCK);
  const st = [[1, 1]]; cells[id(1, 1)] = SNOW;
  while (st.length) {
    const [x, y] = st.at(-1), o = [[0, -2], [2, 0], [0, 2], [-2, 0]].filter(([a, b]) => x + a > 0 && x + a < C - 1 && y + b > 0 && y + b < R - 1 && cells[id(x + a, y + b)] === ROCK);
    if (!o.length) { st.pop(); continue; } const [a, b] = o[Math.floor(Math.random() * o.length)]; cells[id(x + a / 2, y + b / 2)] = SNOW; cells[id(x + a, y + b)] = SNOW; st.push([x + a, y + b]);
  }
  for (let k = 0; k < (C * R) / 28; k++) { const x = 1 + Math.floor(Math.random() * (C - 2)), y = 1 + Math.floor(Math.random() * (R - 2)); if (cells[id(x, y)] === ROCK && (x + y) % 2) cells[id(x, y)] = SNOW; }
  for (let k = 0; k < (C * R) / 34; k++) { const i = Math.floor(Math.random() * C * R); if (cells[i] === SNOW) cells[i] = Math.random() < 0.5 ? DEEP : WOOD; }
  S = id(1, R - 2); G = id(C - 2, 1); cells[S] = cells[G] = SNOW; mapChanged();
}

/* ═════ 네 가지 탐색 ═════ */
const ALG = [
  { k: 'bfs', n: '너비 우선', d: '걸음 수가 적은 곳부터', c: '#2b6cb0' }, { k: 'dij', n: '다익스트라', d: '비용이 싼 곳부터', c: '#7b4aa3' },
  { k: 'ast', n: 'A*', d: '비용과 남은 거리를 함께', c: '#c8412a' }, { k: 'gre', n: '탐욕', d: '목적지에 가까운 곳부터', c: '#1f7f5e' }];
const D8 = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
/** 두 칸 사이 비용. 못 가면 Infinity. 절벽 모서리는 비껴갈 수 없다 */
function edge(a, dx, dy) {
  const x = X(a), y = Y(a), nx = x + dx, ny = y + dy; if (!inside(nx, ny)) return Infinity; const b = id(nx, ny); if (cells[b] === ROCK) return Infinity;
  if (dx && dy && (cells[id(nx, y)] === ROCK || cells[id(x, ny)] === ROCK)) return Infinity;
  return ((LAND[cells[a]].c + LAND[cells[b]].c) / 2) * (dx && dy ? Math.SQRT2 : 1);
}
class Heap { // 최소 힙. 우선순위가 같으면 두 번째 값이 작은 쪽
  constructor() { this.a = []; } get size() { return this.a.length; }
  lt(i, j) { const p = this.a[i], q = this.a[j]; return p[0] < q[0] || (p[0] === q[0] && p[1] < q[1]); }
  sw(i, j) { [this.a[i], this.a[j]] = [this.a[j], this.a[i]]; }
  push(v) { this.a.push(v); let i = this.a.length - 1; while (i) { const p = (i - 1) >> 1; if (!this.lt(i, p)) break; this.sw(i, p); i = p; } }
  pop() { const r = this.a[0], l = this.a.pop(); if (this.a.length) { this.a[0] = l; let i = 0; for (;;) { let m = i; for (const c of [2 * i + 1, 2 * i + 2]) if (c < this.a.length && this.lt(c, m)) m = c; if (m === i) break; this.sw(i, m); i = m; } } return r; }
}
function solve(k) {
  const n = C * R, g = new Float64Array(n).fill(Infinity), par = new Int32Array(n).fill(-1), closed = new Uint8Array(n), order = [], q = new Heap(), gx = X(G), gy = Y(G);
  const h = (i) => { const a = Math.abs(X(i) - gx), b = Math.abs(Y(i) - gy); return Math.max(a, b) + (Math.SQRT2 - 1) * Math.min(a, b); }; // 가장 싼 땅(1)만 밟는다고 본 거리라 실제보다 크지 않다
  const pr = (i) => (k === 'ast' ? g[i] + h(i) : k === 'gre' ? h(i) : g[i]); let c = 0;
  g[S] = 0; q.push([pr(S), 0, S]); let found = false;
  while (q.size) {
    const i = q.pop()[2]; if (closed[i]) continue; closed[i] = 1; order.push(i); if (i === G) { found = true; break; }
    for (const [dx, dy] of D8) { const e = edge(i, dx, dy); if (e === Infinity) continue; const j = i + dx + dy * C, ng = g[i] + (k === 'bfs' ? 1 : e); if (closed[j] || ng >= g[j] - 1e-9 || (k === 'bfs' && g[j] < Infinity)) continue; g[j] = ng; par[j] = i; q.push([pr(j), k === 'ast' ? h(j) : k === 'bfs' ? c++ : 0, j]); }
  }
  const path = []; if (found) for (let i = G; i >= 0; i = par[i]) path.push(i); path.reverse();
  return { order, path, found, cost: found ? pathCost(path) : Infinity };
}
const pathCost = (p) => { let s = 0; for (let i = 1; i < p.length; i++) s += edge(p[i - 1], X(p[i]) - X(p[i - 1]), Y(p[i]) - Y(p[i - 1])); return s; };

/* ═════ 지도 그림 ═════ */
let ver = 0; const baseCache = new Map();
function mapChanged() { ver++; baseCache.clear(); runs = null; mine = [S]; walked = null; $('#peak').textContent = isMaze ? '바위 협곡 미로' : `${peakName()} ${Math.round(1100 + (seed % 700))} m, 가상 지도`; }
const peakName = () => `${['서릿', '흰곰', '북바람', '달그늘', '솔개', '고요', '첫눈', '은여우'][seed % 8]}${['봉', '산', '령'][seed % 3]}`;
function tree(x, px, py, s) { x.fillStyle = 'rgba(60,90,100,.25)'; x.beginPath(); x.ellipse(px + s * 0.25, py, s * 0.5, s * 0.16, 0, 0, 7); x.fill(); x.fillStyle = '#4c7668'; x.beginPath(); x.moveTo(px, py - s * 1.5); x.lineTo(px + s * 0.48, py); x.lineTo(px - s * 0.48, py); x.fill(); x.fillStyle = '#7ba393'; x.beginPath(); x.moveTo(px, py - s * 1.5); x.lineTo(px - s * 0.1, py); x.lineTo(px - s * 0.48, py); x.fill(); }
const grain = noiseFn(31);
/** 절벽: 칸을 부드럽게 이은 덩어리에 바위 결과 눈, 그림자를 칠한다 */
function rocks(x, w, h, dpr) {
  const q = Math.min(dpr, Math.sqrt(700000 / (w * h))), W = Math.round(w * q), H = Math.round(h * q), im = new ImageData(W, H), d = im.data, u = W / C, sz = isMaze ? 0.5 : 0.78;
  const m = (x, y) => (cells[clamp(y, 0, R - 1) * C + clamp(x, 0, C - 1)] === ROCK ? 1 : 0), sm = (t) => t * t * (3 - 2 * t);
  const at = (px, py) => { const a = px / u - 0.5, b = py / u - 0.5, i = Math.floor(a), j = Math.floor(b), f = sm(a - i), g = sm(b - j); return lerp(lerp(m(i, j), m(i + 1, j), f), lerp(m(i, j + 1), m(i + 1, j + 1), f), g); };
  const near = new Uint8Array(C * R); for (let i = 0; i < C * R; i++) if (cells[i] === ROCK) for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) if (inside(X(i) + a, Y(i) + b)) near[i + a + b * C] = 1;
  for (let y = 0; y < H; y++) for (let xx = 0; xx < W; xx++) {
    if (!near[Math.floor(y / u) * C + Math.floor(xx / u)]) continue;
    const gx = xx / u, gy = y / u, e = grain(gx * 1.7, gy * 1.7, 2) - 0.5, v = at(xx, y) + e * sz * 0.55, i = (y * W + xx) * 4;
    if (v > 0.5) {
      const st = Math.abs(grain(gx * 1.25 + gy * 0.9, gy * 0.9 - gx * 0.75, 3) * 2 - 1), lit = clamp(0.5 + (at(xx + u * 0.3, y + u * 0.3) - at(xx - u * 0.3, y - u * 0.3)) * 0.75, 0, 1), edge = clamp((0.6 - v) / 0.1, 0, 1), cap = lit > 0.62 && st > 0.14 || st > 0.42 ? 1 : 0;
      const k = cap ? 236 + lit * 16 : lerp(92, 150, lit) - (st < 0.07 ? 34 : 0); d[i] = lerp(k, 66, edge * (cap ? 0.3 : 0.85)); d[i + 1] = lerp(k - (cap ? 0 : 5), 62, edge * (cap ? 0.3 : 0.85)); d[i + 2] = lerp(k + (cap ? 4 : -9), 62, edge * (cap ? 0.3 : 0.85)); d[i + 3] = 255;
    } else { const sh = at(xx - u * 0.38, y - u * 0.38) + e * sz * 0.4; if (sh > 0.45) { d[i] = 70; d[i + 1] = 88; d[i + 2] = 124; d[i + 3] = clamp((sh - 0.45) * 3) * 105; } }
  }
  const t = document.createElement('canvas'); t.width = W; t.height = H; t.getContext('2d').putImageData(im, 0, 0); x.drawImage(t, 0, 0, w, h);
}
/** 지형 바탕. 크기와 배율마다 한 번만 그려 둔다 */
function base(w, h, dpr, big) {
  const key = `${w}|${h}|${dpr}|${big}`; if (baseCache.has(key)) return baseCache.get(key);
  const cv = document.createElement('canvas'); cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); const x = cv.getContext('2d'); x.scale(dpr, dpr); const u = w / C;
  // 음영
  const { H, w: hw, h: hh } = hill, im = new ImageData(hw, hh);
  for (let yy = 0; yy < hh; yy++) for (let xx = 0; xx < hw; xx++) {
    const i = yy * hw + xx, dx = H[yy * hw + Math.min(hw - 1, xx + 2)] - H[yy * hw + Math.max(0, xx - 2)], dy = H[Math.min(hh - 1, yy + 2) * hw + xx] - H[Math.max(0, yy - 2) * hw + xx], s = clamp(0.5 - (dx + dy) * 3.4 * (isMaze ? 0.4 : 1), 0, 1), e = H[i];
    im.data.set([lerp(166, 253, s), lerp(186, 252, s), lerp(206, 246, s) + e * 3, 255], i * 4);
  }
  const t = document.createElement('canvas'); t.width = hw; t.height = hh; t.getContext('2d').putImageData(im, 0, 0); x.imageSmoothingQuality = 'high'; x.drawImage(t, 0, 0, w, h);
  // 지형 물들이기: 칸 해상도 그림을 부드럽게 늘린다
  const tint = new ImageData(C, R), K = { [WOOD]: [120, 164, 142, 80], [DEEP]: [132, 144, 205, 84], [ICE]: [118, 186, 214, 200] };
  for (let i = 0; i < C * R; i++) { const c = K[cells[i]]; if (c) tint.data.set(c, i * 4); else tint.data.set([200, 210, 220, 0], i * 4); }
  t.width = C; t.height = R; t.getContext('2d').putImageData(tint, 0, 0); x.drawImage(t, 0, 0, w, h);
  // 등고선
  for (const major of [0, 1]) { x.strokeStyle = major ? 'rgba(150,92,52,.8)' : 'rgba(160,104,62,.42)'; x.lineWidth = major ? Math.max(0.9, u * 0.075) : Math.max(0.5, u * 0.04); x.beginPath(); for (const s of segs) if ((s[4] % 4 === 0) === !!major) { x.moveTo(s[0] * u, s[1] * u); x.lineTo(s[2] * u, s[3] * u); } if (!isMaze) x.stroke(); }
  const r = rng(seed + 5);
  for (let i = 0; i < C * R; i++) {
    const cx = X(i) * u, cy = Y(i) * u, v = cells[i], jx = r(), jy = r();
    if (v === WOOD) { tree(x, cx + u * (0.22 + jx * 0.2), cy + u * (0.55 + jy * 0.15), u * 0.4); tree(x, cx + u * (0.65 + jy * 0.2), cy + u * (0.85 + jx * 0.12), u * 0.44); }
    else if (v === DEEP) { x.strokeStyle = 'rgba(88,98,160,.62)'; x.lineWidth = Math.max(0.6, u * 0.055); x.beginPath(); x.arc(cx + u * (0.3 + jx * 0.2), cy + u * 0.55, u * 0.2, Math.PI * 1.1, Math.PI * 1.9); x.moveTo(cx + u * 0.95, cy + u * 0.86); x.arc(cx + u * (0.72 + jy * 0.1), cy + u * 0.92, u * 0.2, Math.PI * 1.9, Math.PI * 1.1, true); x.stroke(); }
    else if (v === ICE && jx < 0.3) { x.strokeStyle = 'rgba(255,255,255,.85)'; x.lineWidth = Math.max(0.6, u * 0.05); x.beginPath(); x.moveTo(cx + u * 0.1, cy + u * jy); x.lineTo(cx + u * 0.6, cy + u * 0.4); x.lineTo(cx + u * 0.95, cy + u * (0.3 + jy * 0.5)); x.stroke(); }
  }
  rocks(x, w, h, dpr);
  if (big && !isMaze) { // 높이 숫자
    x.font = '600 12px "Gothic A1"'; x.textAlign = 'center'; x.textBaseline = 'middle'; const put = [];
    for (let k = 0; k < 900 && put.length < 9; k++) { const s = segs[Math.floor(r() * segs.length)]; if (s[4] % 4) continue; const px = s[0] * u, py = s[1] * u; if (px < 40 || py < 30 || px > w - 40 || py > h - 30 || cells[id(Math.floor(s[0]), Math.floor(s[1]))] === ROCK || put.some((p) => Math.hypot(p[0] - px, p[1] - py) < 130)) continue; put.push([px, py]); let a = Math.atan2(s[3] - s[1], s[2] - s[0]); if (Math.abs(a) > Math.PI / 2) a += Math.PI; x.save(); x.translate(px, py); x.rotate(a); x.lineWidth = 4; x.strokeStyle = 'rgba(247,247,242,.95)'; const e = 700 + s[4] * 40; x.strokeText(e, 0, 0); x.fillStyle = '#8a5428'; x.fillText(e, 0, 0); x.restore(); }
  }
  x.strokeStyle = 'rgba(70,110,130,.2)'; x.lineWidth = 0.6; x.beginPath(); for (let k = 5; k < C; k += 5) { x.moveTo(k * u, 0); x.lineTo(k * u, h); } for (let k = 5; k < R; k += 5) { x.moveTo(0, k * u); x.lineTo(w, k * u); } x.stroke();
  baseCache.set(key, cv); return cv;
}

/** 지도 한 장(경주 칸이나 큰 지도) */
class Map2 {
  constructor(cv, big) { this.cv = cv; this.big = big; this.x = cv.getContext('2d'); this.view = fitCanvas(cv, { ctx: this.x, onResize: () => baseCache.clear() }); this.wash = document.createElement('canvas'); }
  box() { const { w, h } = this.view, u = Math.min(w / C, h / R); return { u, ox: (w - u * C) / 2, oy: (h - u * R) / 2, w: u * C, h: u * R }; }
  cell(e) { const r = this.cv.getBoundingClientRect(), b = this.box(); return [clamp(Math.floor((e.clientX - r.left - b.ox) / b.u), 0, C - 1), clamp(Math.floor((e.clientY - r.top - b.oy) / b.u), 0, R - 1)]; }
  begin() { const b = (this.b = this.box()), x = this.x; x.clearRect(0, 0, this.view.w, this.view.h); x.save(); x.translate(b.ox, b.oy); x.drawImage(base(b.w, b.h, this.view.dpr, this.big), 0, 0, b.w, b.h); return b; }
  /** 살펴본 칸이 먹물처럼 번진다 */
  spread(run, n, color) {
    const { x, b, wash: c } = this; if (c.width !== C || c.height !== R) { c.width = C; c.height = R; } const g = c.getContext('2d'), im = g.createImageData(C, R), rgb = [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16));
    for (let i = 0; i < C * R; i++) im.data.set([...rgb, 0], i * 4);
    for (let i = 0; i < Math.min(n, run.order.length); i++) im.data[run.order[i] * 4 + 3] = n < run.order.length + 60 ? 118 + 118 * Math.exp(-(n - i) / 26) : 118;
    g.putImageData(im, 0, 0); x.save(); x.beginPath(); x.rect(0, 0, b.w, b.h); x.clip(); x.globalCompositeOperation = 'multiply'; x.drawImage(c, 0, 0, b.w, b.h); x.restore();
  }
  trail(path, upto, color, { dash = false, wide = 1 } = {}) {
    if (path.length < 2) return null; const { x, b } = this, u = b.u, P = path.map((i) => [(X(i) + 0.5) * u, (Y(i) + 0.5) * u]), k = Math.min(upto, P.length - 1), n = Math.floor(k), f = k - n, end = n < P.length - 1 ? [lerp(P[n][0], P[n + 1][0], f), lerp(P[n][1], P[n + 1][1], f)] : P[n];
    x.lineCap = x.lineJoin = 'round'; x.beginPath(); x.moveTo(...P[0]); for (let i = 1; i <= n; i++) { const m = [(P[i][0] + P[i - 1][0]) / 2, (P[i][1] + P[i - 1][1]) / 2]; x.quadraticCurveTo(...P[i - 1], ...m); } x.lineTo(...(n ? P[n] : P[0])); x.lineTo(...end);
    x.strokeStyle = '#fff'; x.lineWidth = Math.max(3.4, u * 0.55) * wide; x.stroke(); x.strokeStyle = color; x.lineWidth = Math.max(1.9, u * 0.28) * wide; if (dash) x.setLineDash([u * 0.7, u * 0.6]); x.stroke(); x.setLineDash([]); return end;
  }
  marks(t) {
    const { x, b } = this, u = b.u, s = Math.max(9, u * 1.05); let px = (X(S) + 0.5) * u, py = (Y(S) + 0.5) * u;
    x.lineJoin = 'round'; x.lineWidth = Math.max(1.4, s * 0.1); x.strokeStyle = '#26333a'; // 대피소
    x.fillStyle = '#f7f5ee'; x.fillRect(px - s * 0.55, py - s * 0.35, s * 1.1, s * 0.8); x.strokeRect(px - s * 0.55, py - s * 0.35, s * 1.1, s * 0.8); x.fillStyle = '#c8412a'; x.beginPath(); x.moveTo(px - s * 0.8, py - s * 0.3); x.lineTo(px, py - s); x.lineTo(px + s * 0.8, py - s * 0.3); x.closePath(); x.fill(); x.stroke(); x.fillStyle = '#26333a'; x.fillRect(px - s * 0.14, py, s * 0.28, s * 0.45);
    px = (X(G) + 0.5) * u; py = (Y(G) + 0.5) * u; const w = Math.sin(t * 4) * s * 0.1; // 정상 깃발
    x.fillStyle = 'rgba(38,51,58,.3)'; x.beginPath(); x.ellipse(px, py + s * 0.4, s * 0.45, s * 0.14, 0, 0, 7); x.fill(); x.lineWidth = Math.max(1.8, s * 0.14); x.beginPath(); x.moveTo(px, py + s * 0.4); x.lineTo(px, py - s * 1.35); x.stroke(); x.fillStyle = '#f0b429'; x.lineWidth = Math.max(1.2, s * 0.08); x.beginPath(); x.moveTo(px, py - s * 1.35); x.quadraticCurveTo(px + s * 0.5, py - s * 1.45 + w, px + s * 1.1, py - s * 1.0 - w); x.quadraticCurveTo(px + s * 0.5, py - s * 0.85 + w, px, py - s * 0.6); x.closePath(); x.fill(); x.stroke();
  }
  hiker(p, color) { const { x, b } = this, s = Math.max(4, b.u * 0.42); x.fillStyle = 'rgba(30,40,50,.35)'; x.beginPath(); x.ellipse(p[0] + 1, p[1] + s * 0.9, s, s * 0.35, 0, 0, 7); x.fill(); x.fillStyle = color; x.strokeStyle = '#fff'; x.lineWidth = 2; x.beginPath(); x.arc(p[0], p[1], s, 0, 7); x.fill(); x.stroke(); }
  end() { this.x.restore(); }
}

/* ═════ 화면 ═════ */
const panes = ALG.map((a) => { const f = document.createElement('figure'); f.className = 'pane'; f.style.setProperty('--c', a.c); f.innerHTML = `<figcaption><b>${a.n}</b><span>${a.d}</span><output>0칸</output></figcaption><div><canvas aria-label="${a.n} 탐색 지도"></canvas></div>`; $('#panes').append(f); return { a, out: $('output', f), map: new Map2($('canvas', f), false) }; });
const bigMap = new Map2($('#bc'), true);
let mode = 'race', runs = null, clock = 0, rank = [], speed = 60, brush = ROCK, mine = [S], walked = null, cur = 0, done = false;
const say = (t) => { $('#say').textContent = t; };
const button = (t, f, go) => Object.assign(document.createElement('button'), { type: 'button', className: `k-btn${go ? ' k-btn--go' : ''}`, textContent: t, onclick: () => { audio.ensure(); f(); } });
function start() {
  runs = ALG.map((a) => solve(a.k)); clock = 0; rank = []; done = false; speed = clamp(Math.max(...runs.map((r) => r.order.length)) / 6, 40, 220); $('#table').hidden = true; panes.forEach((p) => { p.end = false; });
  say(runs[1].found ? '네 방법이 같은 속도로 한 칸씩 살펴봐요.\n어느 쪽이 먼저 깃발에 닿을까요?' : '깃발까지 이어지는 길이 없어요. 지도 고치기에서 절벽을 치워 주세요.'); $('#ctl .k-btn--go') && ($('#ctl .k-btn--go').textContent = '처음부터 다시');
}
const f1 = (v) => (v === Infinity ? '없음' : v.toFixed(1));
function report() {
  done = true; const [b, d, a, g] = runs, best = d.cost, few = Math.min(...runs.map((r) => r.order.length));
  $('#rows').innerHTML = ALG.map((m, i) => `<tr style="--c:${m.c}"><th scope="row">${m.n}</th><td class="${runs[i].order.length === few ? 'is-best' : ''}">${runs[i].order.length}</td><td class="${Math.abs(runs[i].cost - best) < 1e-6 ? 'is-best' : ''}">${f1(runs[i].cost)}</td></tr>`).join(''); $('#table').hidden = false;
  if (!d.found) return; const save = Math.round((1 - a.order.length / d.order.length) * 100), extra = Math.round((g.cost / best - 1) * 100), eb = Math.round((b.cost / best - 1) * 100);
  say(`A*는 다익스트라와 똑같이 가장 싼 길을 ${save > 0 ? `${save}% 덜 살펴보고` : '비슷한 수고로'} 찾았어요.\n탐욕은 ${g.order.length}칸만 보고 도착했지만 ${extra > 0 ? `길이 ${extra}% 더 비싸요.` : '이번에는 운 좋게 싼 길이었어요.'}${eb > 0 && !port ? ` 너비 우선은 지형을 보지 않아 ${eb}% 더 들어요.` : ''}`);
}
function setMode(m) {
  mode = m; $$('#modes button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.v === m))); $('#panes').hidden = m !== 'race'; $('#big').hidden = m === 'race'; $('#table').hidden = true; $('#brush').replaceChildren(); cur = S;
  const mk = [button('새 산', () => { newMountain(); again(); }), button('미로', () => { newMaze(); again(); })];
  if (m === 'race') { $('#ctl').replaceChildren(button('출발', start, true), ...mk); start(); }
  if (m === 'walk') { mine = [S]; walked = null; $('#ctl').replaceChildren(button('다시 걷기', () => setMode('walk'), true), ...mk); say('대피소에서 깃발까지 손으로 길을 그어 보세요. 숲과 깊은 눈은 힘이 많이 들어요. 도착하면 가장 싼 길과 비교해요.'); }
  if (m === 'edit') {
    $('#ctl').replaceChildren(button('이 지도로 경주', () => setMode('race'), true), ...mk, button('비우기', () => { cells.fill(SNOW); isMaze = false; mapChanged(); }));
    say('지형을 골라 지도 위를 문지르세요. 대피소와 깃발은 끌어서 옮길 수 있어요.');
    $('#brush').replaceChildren(...LAND.map((l, i) => { const b = document.createElement('button'), c = document.createElement('canvas'); b.type = 'button'; b.className = 'br'; c.width = c.height = 68; swatch(c, i); b.append(c, l.n, Object.assign(document.createElement('small'), { textContent: l.c === Infinity ? '막힘' : `비용 ${l.c}` })); b.setAttribute('aria-pressed', String(i === brush)); b.onclick = () => { brush = i; $$('.br').forEach((o, k) => o.setAttribute('aria-pressed', String(k === i))); }; return b; }));
  }
}
const again = () => setMode(mode);
function swatch(c, i) { const x = c.getContext('2d'); x.fillStyle = ['#f3f5f3', '#c4d8cc', '#c3c8e2', '#a5d3e4', '#8d857f'][i]; x.fillRect(0, 0, 68, 68); const r = rng(4); if (i === SNOW) { x.strokeStyle = '#a9b8c2'; x.lineWidth = 3; x.beginPath(); x.moveTo(8, 48); x.quadraticCurveTo(26, 22, 60, 42); x.stroke(); } if (i === WOOD) { tree(x, 22, 38, 17); tree(x, 46, 58, 19); } if (i === ROCK) for (let k = 0; k < 4; k++) { const a = (k % 2) * 30 + 6 + r() * 8, b = (k >> 1) * 28 + 34; x.fillStyle = '#5f5956'; x.beginPath(); x.moveTo(a - 12, b); x.lineTo(a + 8, b - 32); x.lineTo(a + 28, b); x.fill(); x.fillStyle = '#eef2f4'; x.beginPath(); x.moveTo(a + 8, b - 32); x.lineTo(a + 13, b - 14); x.lineTo(a - 2, b - 14); x.fill(); } if (i === DEEP) { x.strokeStyle = '#5862a0'; x.lineWidth = 3; for (const [a, b] of [[20, 26], [46, 38], [22, 54]]) { x.beginPath(); x.arc(a, b, 10, Math.PI * 1.1, Math.PI * 1.9); x.stroke(); } } if (i === ICE) { x.strokeStyle = '#fff'; x.lineWidth = 3; x.beginPath(); x.moveTo(6, 20); x.lineTo(30, 34); x.lineTo(62, 24); x.moveTo(30, 34); x.lineTo(40, 62); x.stroke(); } }
$$('#modes button').forEach((b) => { b.onclick = () => { audio.ensure(); setMode(b.dataset.v); }; });

/* 손으로 걷기 · 고치기 */
const crunch = (v) => audio.noise({ dur: 0.07, freq: [2600, 1500, 800, 3600][v] || 2000, q: 0.8, gain: 0.13 });
function stepTo(x, y) {
  let guard = 200; while (guard--) {
    const i = mine.at(-1), dx = Math.sign(x - X(i)), dy = Math.sign(y - Y(i)); if (!dx && !dy) return; if (walked) return;
    let m = [dx, dy]; if (edge(i, dx, dy) === Infinity) { m = Math.abs(x - X(i)) > Math.abs(y - Y(i)) ? [dx, 0] : [0, dy]; if ((!m[0] && !m[1]) || edge(i, ...m) === Infinity) return; }
    const j = i + m[0] + m[1] * C, back = mine.indexOf(j); if (back >= 0) mine.length = back + 1; else { mine.push(j); crunch(cells[j]); haptic(cells[j] === DEEP ? 10 : 3); }
    if (j === G) { arrive(); return; }
  }
}
function arrive() {
  const my = pathCost(mine), best = solve('ast'), pct = Math.round((best.cost / my) * 100); walked = { my, best, pct, t: 0 }; bell(pct >= 99 ? 4 : 2); haptic(30);
  const prev = lab?.load()['pathfinder']?.walkBest || 0; if (pct > prev) lab?.record({ walkBest: pct });
  say(pct >= 100 ? `비용 ${f1(my)}. 가장 싼 길과 같은 비용으로 걸었어요.` : `내 길 ${f1(my)}, 가장 싼 길 ${ye(f1(best.cost))}.\n${f1(my - best.cost)}만큼 더 들었어요. 붉은 선이 A*가 찾은 길이에요.${prev ? ` 지금까지 가장 좋은 걸음은 ${Math.max(prev, pct)}점이에요.` : ''}`);
}
const bell = (n) => { for (let i = 0; i < n; i++) audio.tone({ freq: 523 * [1, 1.25, 1.5, 2][i], type: 'triangle', at: audio.now + i * 0.1, dur: 0.6, gain: 0.09, send: 0.5 }); };
let drag = null;
function paintLine(x, y) { let [a, b] = drag.at; for (let k = 0; k < 99; k++) { const i = id(a, b); if (i !== S && i !== G && cells[i] !== brush) { cells[i] = brush; drag.dirty = true; } if (a === x && b === y) break; if (Math.abs(x - a) >= Math.abs(y - b)) a += Math.sign(x - a); else b += Math.sign(y - b); } drag.at = [x, y]; if (drag.dirty) { drag.dirty = false; mapChanged(); crunch(brush === ROCK ? 2 : 0); } }
$('#bc').addEventListener('pointerdown', (e) => {
  audio.ensure(); e.currentTarget.setPointerCapture(e.pointerId); const [x, y] = bigMap.cell(e), i = id(x, y), near = (p) => Math.max(Math.abs(X(p) - x), Math.abs(Y(p) - y)) <= 1;
  if (mode === 'edit') { drag = near(S) ? { move: 'S' } : near(G) ? { move: 'G' } : { at: [x, y] }; if (!drag.move) paintLine(x, y); }
  else { if (walked) { mine = [S]; walked = null; } const k = mine.indexOf(i); if (k >= 0) mine.length = k + 1; drag = { walk: true }; if (near(mine.at(-1)) || k >= 0) stepTo(x, y); else say('길은 이어서 그려요. 마지막 발자국이나 대피소에서 시작해 주세요.'), (drag = null); }
});
$('#bc').addEventListener('pointermove', (e) => { if (!drag) return; const [x, y] = bigMap.cell(e), i = id(x, y); if (drag.walk) stepTo(x, y); else if (drag.move) { if (cells[i] !== ROCK && i !== S && i !== G) { if (drag.move === 'S') S = i; else G = i; mine = [S]; runs = null; } } else paintLine(x, y); });
for (const n of ['pointerup', 'pointercancel']) $('#bc').addEventListener(n, () => { drag = null; });
$('#bc').addEventListener('keydown', (e) => {
  const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (!d && e.key !== ' ') return; e.preventDefault(); audio.ensure();
  if (mode === 'walk') { if (d) { const i = mine.at(-1); if (inside(X(i) + d[0], Y(i) + d[1])) stepTo(X(i) + d[0], Y(i) + d[1]); } return; }
  if (d && inside(X(cur) + d[0], Y(cur) + d[1])) cur += d[0] + d[1] * C; if (e.key === ' ') { drag = { at: [X(cur), Y(cur)] }; paintLine(X(cur), Y(cur)); drag = null; }
});

audio.bindMute($('#mute'));
let tk = 0;
loop({
  render(_, dt, t) {
    if (mode === 'race') {
      if (!runs) start(); const fast = reduced() ? 1e6 : 1; clock += dt * speed * fast; tk -= dt; let all = true;
      panes.forEach((p, i) => {
        const r = runs[i], m = p.map; m.begin(); const n = Math.floor(clock); m.spread(r, n, p.a.c); const walk = ((clock - r.order.length) / speed) * 26;
        if (n < r.order.length) all = false;
        else { if (!p.end) { p.end = true; if (r.found) { rank.push(i); audio.tone({ freq: [784, 659, 587, 523][rank.length - 1], type: 'triangle', dur: 0.5, gain: 0.1, send: 0.45, pan: i % 2 ? 0.4 : -0.4 }); } } if (r.found) { const q = m.trail(r.path, reduced() ? 1e6 : walk, p.a.c); if (walk < r.path.length) { m.hiker(q || [(X(S) + 0.5) * m.b.u, (Y(S) + 0.5) * m.b.u], p.a.c); all = false; } } }
        m.marks(t); m.end(); const k = rank.indexOf(i); p.out.textContent = `${Math.min(n, r.order.length)}칸${p.end ? (r.found ? `${port ? ' ' : ', '}비용 ${f1(r.cost)}` : ', 길 없음') : ''}`; void k;
      });
      if (tk < 0 && clock < Math.max(...runs.map((r) => r.order.length))) { tk = 0.09; audio.tone({ freq: 300 + (clock / speed) * 70, type: 'sine', dur: 0.05, gain: 0.025 }); }
      if (all && !done) report(); return;
    }
    const m = bigMap; m.begin();
    if (mode === 'walk') {
      if (walked) { walked.t += dt; if (walked.my - walked.best.cost > 0.01) m.trail(walked.best.path, walked.t * 40, '#c8412a', { wide: 0.9 }); }
      const q = m.trail(mine, 1e6, '#1d4f7c', { dash: true }); m.marks(t); m.hiker(q || [(X(S) + 0.5) * m.b.u, (Y(S) + 0.5) * m.b.u + Math.abs(Math.sin(t * 4)) * -4], '#1d4f7c');
      const c = pathCost(mine), x = m.x, u = m.b.u, e = q || [(X(S) + 0.5) * u, (Y(S) + 0.5) * u]; x.font = '800 15px "Gothic A1"'; x.textAlign = 'center'; x.lineWidth = 5; x.strokeStyle = '#fff'; x.fillStyle = '#1d4f7c'; const ty = Math.max(16, e[1] - 20), txt = c ? `비용 ${f1(c)}` : '여기서 출발'; const tx2 = clamp(e[0], 40, m.b.w - 40); x.strokeText(txt, tx2, ty); x.fillText(txt, tx2, ty);
    } else { m.marks(t); if (document.activeElement === $('#bc')) { m.x.strokeStyle = '#c8412a'; m.x.lineWidth = 2; m.x.strokeRect(X(cur) * m.b.u, Y(cur) * m.b.u, m.b.u, m.b.u); } }
    m.end();
  }
});

let port = null;
function orient() { // 칸 수를 지도 자리의 비율에 맞춘다. 미로 때문에 늘 홀수
  const p = innerWidth < 860 && innerHeight > innerWidth, b = (document.querySelector('.panes .pane div')?.getBoundingClientRect()), a = b && b.width > 40 && b.height > 40 ? b.width / b.height : 0, r = p ? 33 : 27, want = clamp(Math.round(r * (a || (p ? .8 : 1.6)) / 2) * 2 + 1, p ? 21 : 33, 67);
  if (p === port && (!a || Math.abs(want - C) < 9)) return; port = p; [C, R] = [want, r]; newMountain(); setMode(mode);
}
window.addEventListener('resize', orient); orient();
document.fonts?.ready.then(() => baseCache.clear());
window.__lab = { solve, get s() { return { mode, C, R, S, G, done, rank, runs: runs?.map((r) => ({ n: r.order.length, cost: r.cost, found: r.found })), mine: mine.length, walked: walked && { my: walked.my, best: walked.best.cost, pct: walked.pct }, rocks: cells.filter((v) => v === ROCK).length }; }, box() { const r = $('#bc').getBoundingClientRect(), b = bigMap.box(); return { x: r.left + b.ox, y: r.top + b.oy, u: b.u }; }, best: () => solve('dij').path };
