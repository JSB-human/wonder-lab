// 도자기 타일을 화소 단위로 굽는다: 높이 지도 → 법선 → 창문 반사, 유약은 파인 곳에 고이고 모서리에서 얇아진다.
import { rng, clamp, lerp } from '../lib/kit.js';
export const S = 232;
export const hexOf = (s) => [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16));
/* thin: 모서리에서 비치는 색, base, deep: 고인 색, ink: 숫자 */
export const GLAZES = [
  { v: 2, name: '백자', say: '맑은 유약을 입힌 흰 그릇', thin: '#efe6d6', base: '#f4f1ea', deep: '#dfe5e4', ink: '#2f5a94' },
  { v: 4, name: '분청', say: '흰 흙물을 붓으로 쓱 바른 회색 그릇', thin: '#8f8474', base: '#a89f8f', deep: '#8b8577', ink: '#4a3a2e', brush: '#ece4d4' },
  { v: 8, name: '청자', say: '비취빛 유약과 잔금', thin: '#b9c4ac', base: '#93b3a0', deep: '#5f8d7e', ink: '#234f45', crack: 1 },
  { v: 16, name: '갈유', say: '철이 든 유약을 두껍게 입힌 밤색', thin: '#d8a164', base: '#ac692c', deep: '#6b3717', ink: '#ffe9c4', drip: '#e2b06a' },
  { v: 32, name: '청화', say: '코발트로 물들인 쪽빛', thin: '#a9c0d6', base: '#37689f', deep: '#173a6d', ink: '#f2f5f4', mott: '#6d97c2' },
  { v: 64, name: '진사', say: '구리가 붉게 익은 유약', thin: '#e8cdb4', base: '#ab2f2b', deep: '#6d1218', ink: '#fdeedd', mott: '#d0644c' },
  { v: 128, name: '흑유', say: '검은 유약, 모서리는 적갈색', thin: '#9b5227', base: '#241d1f', deep: '#0f0c10', ink: '#e9c690', spot: '#8a5a30' },
  { v: 256, name: '녹유', say: '흘러내린 구리 초록', thin: '#c9b776', base: '#3d8a56', deep: '#14503a', ink: '#f7f3d8', drip: '#8fc07a' },
  { v: 512, name: '요변', say: '가마 불길이 만든 보라와 하늘빛', thin: '#d9b68a', base: '#6b54a0', deep: '#2d2f73', ink: '#fbf1e2', drip: '#9ed0dd', mott: '#b16aa6' },
  { v: 1024, name: '결정유', say: '식으며 피어난 아연 결정', thin: '#e4d3ae', base: '#c69a58', deep: '#8d6232', ink: '#3a2110', crystal: '#d9e6e6' },
  { v: 2048, name: '금채', say: '금을 입혀 한 번 더 구운 그릇', thin: '#fff0b8', base: '#d9a93b', deep: '#96661a', ink: '#3a1804', metal: 1 },
  { v: 4096, name: '금 이음', say: '깨진 곳을 금으로 이어 붙인 그릇', thin: '#43413f', base: '#1f2a2c', deep: '#0f1718', ink: '#f3d27c', seam: '#e8b94c' }
];
const pick = (v) => GLAZES[Math.min(GLAZES.length, Math.log2(v)) - 1];
export const glazeOf = pick;
export function noise(seed) {
  const R = rng(seed), T = Float32Array.from({ length: 4096 }, R), g = (x, y) => T[(y & 63) * 64 + (x & 63)];
  const n = (x, y) => { const a = Math.floor(x), b = Math.floor(y), u = x - a, v = y - b, p = u * u * (3 - 2 * u), q = v * v * (3 - 2 * v); return lerp(lerp(g(a, b), g(a + 1, b), p), lerp(g(a, b + 1), g(a + 1, b + 1), p), q); };
  return { n, f: (x, y) => n(x, y) * .55 + n(x * 2.1 + 9, y * 2.1) * .3 + n(x * 4.3, y * 4.3 + 5) * .15 };
}
export function cells(seed, k) { // 가까운 두 점까지의 거리 차 → 금, 가장 가까운 거리 → 결정
  const R = rng(seed), P = Array.from({ length: k * k }, (_, i) => [(i % k + .1 + R() * .8) / k, (Math.floor(i / k) + .1 + R() * .8) / k, R()]);
  return (x, y) => { let a = 9, b = 9, w = null; const cx = Math.floor(x * k), cy = Math.floor(y * k); for (let j = cy - 1; j <= cy + 1; j++) for (let i = cx - 1; i <= cx + 1; i++) { if (i < 0 || j < 0 || i >= k || j >= k) continue; const p = P[j * k + i], d = Math.hypot(p[0] - x, p[1] - y); if (d < a) { b = a; a = d; w = p; } else if (d < b) b = d; } return [a, b - a, w]; };
}
function blur(a, r) { const o = new Float32Array(a.length); for (let pass = 0; pass < 2; pass++) { for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { let s = 0, c = 0; for (let k = -r; k <= r; k++) { const i = x + k; if (i >= 0 && i < S) { s += a[y * S + i]; c++; } } o[y * S + x] = s / c; } for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { let s = 0, c = 0; for (let k = -r; k <= r; k++) { const i = y + k; if (i >= 0 && i < S) { s += o[i * S + x]; c++; } } a[y * S + x] = s / c; } } return a; }

const cache = new Map();
export function tile(v) {
  if (cache.has(v)) return cache.get(v);
  const G = pick(v), cv = document.createElement('canvas'); cv.width = cv.height = S; const x = cv.getContext('2d', { willReadFrequently: true });
  const s = String(v), fs = [0, 132, 112, 88, 68, 55][Math.min(5, s.length)]; x.font = `700 ${fs}px "Gowun Batang", serif`; x.textAlign = 'center'; x.textBaseline = 'alphabetic'; x.fillStyle = '#fff'; const mt = x.measureText(s); x.fillText(s, S / 2, S / 2 + (mt.actualBoundingBoxAscent - mt.actualBoundingBoxDescent) / 2);
  const src = x.getImageData(0, 0, S, S).data, ink = new Float32Array(S * S); for (let i = 0; i < ink.length; i++) ink[i] = src[i * 4 + 3] / 255;
  const soft = blur(ink.slice(), 2), wide = blur(ink.slice(), 5), N = noise(v * 7 + 1), H = new Float32Array(S * S), D = new Float32Array(S * S), rad = S * .16;
  for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
    const qx = Math.abs(i + .5 - S / 2) - (S / 2 - rad), qy = Math.abs(j + .5 - S / 2) - (S / 2 - rad), d = -(Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - rad), k = j * S + i, e = clamp(d / 25);
    D[k] = d; H[k] = Math.sqrt(1 - (1 - e) ** 2) * 15 - Math.exp(-(((d - 31) / 5) ** 2)) * 1.1 - soft[k] * 2.7 + N.f(i / 38, j / 38) * 2.6;
  }
  const im = x.createImageData(S, S), C = Object.fromEntries(['thin', 'base', 'deep', 'ink', 'brush', 'drip', 'mott', 'spot', 'crystal', 'seam'].filter((k) => G[k]).map((k) => [k, hexOf(G[k])])), crack = G.crack && cells(5, 9), crys = G.crystal && cells(12, 4), seam = G.seam && cells(3, 3), c = [0, 0, 0], mix = (b, t) => { for (let q = 0; q < 3; q++) c[q] += (b[q] - c[q]) * t; };
  for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
    const k = j * S + i, d = D[k], u = i / S, w = j / S; if (d <= 0) continue;
    const at = (a, b) => H[clamp(b, 0, S - 1) * S + clamp(a, 0, S - 1)], nx0 = at(i - 1, j) - at(i + 1, j), ny0 = at(i, j - 1) - at(i, j + 1), L = Math.hypot(nx0, ny0, 2.6), nx = nx0 / L, ny = ny0 / L, nz = 2.6 / L, f = N.f(u * 5, w * 5);
    c[0] = C.base[0]; c[1] = C.base[1]; c[2] = C.base[2];
    if (C.mott) mix(C.mott, clamp((N.f(u * 9 + 3, w * 7) - .5) * 3.4) * .8);
    if (C.brush) mix(C.brush, clamp((N.n(u * 3 + w * 2, w * 34 + Math.sin(u * 5) * 2.4) - .36) * 3) * .86 * clamp(1.35 - w * .5 - (1 - u) * .2));
    if (C.drip) { const e = .3 + N.n(u * 7, 2) * .5; mix(C.drip, clamp((e - w) * 5 + .3) * (.45 + f * .7)); }
    if (C.spot) mix(C.spot, clamp((N.n(u * 34, w * 34) - .84) * 9) * .8);
    if (crys) { const [a, , p] = crys(u, w); if (p && p[2] > .3) { const an = Math.atan2(w - p[1], u - p[0]), r = .07 + p[2] * .1; mix(C.crystal, clamp((r - a) / r * 1.8) * (.5 + .5 * Math.abs(Math.sin(an * 13 + p[2] * 9)))); } }
    mix(C.deep, clamp((N.f(u * 3 + 7, w * 3) - .48) * 2.2) * .55); mix(C.deep, clamp(Math.exp(-(((d - 30) / 7) ** 2)) * .5 + wide[k] * .35)); // 고인 유약
    mix(C.thin, clamp(1 - Math.abs(d - 8) / 8) * .75); // 모서리에서 얇아진 유약
    if (crack) { const [, g] = crack(u + N.n(u * 6, w * 6) * .05, w + N.n(u * 6 + 4, w * 6) * .05); mix(C.deep, clamp(1 - g / .008) * .55); }
    let gold = G.metal ? 1 : 0; if (seam && wide[k] < .12) { const [, g] = seam(u + N.f(u * 5, w * 5) * .13, w + N.f(u * 5 + 3, w * 5) * .13), t = clamp((.022 - g) / .006); if (t > 0) { mix(C.seam, t); gold = t; } }
    mix(C.ink, ink[k] * .96); if (ink[k] > .4 && !G.seam) gold = 0;
    const diff = clamp(nx * -.42 + ny * -.55 + nz * .72), rx = 2 * nz * nx, ry = 2 * nz * ny; // 창문은 왼쪽 위, 살창 하나
    const wx = clamp(1 - Math.abs(rx + .52) / .26), wy = clamp(1 - Math.abs(ry + .56) / .24), bar = clamp(Math.abs(rx + .52) * 26), spec = Math.min(1, wx * 5) * Math.min(1, wy * 5) * bar * .62 + clamp(ry - .55) * .12;
    const m = .42 + diff * .74, em = gold ? .72 + .5 * clamp(Math.abs(rx * .8 + ry) * 1.6) : 1, a = clamp(d) * 255;
    for (let q = 0; q < 3; q++) im.data[k * 4 + q] = clamp(c[q] * m * em + spec * (gold ? 180 : 235), 0, 255);
    im.data[k * 4 + 3] = a;
  }
  x.putImageData(im, 0, 0); const o = { url: cv.toDataURL(), cv }; cache.set(v, o); return o;
}
export function wood() { const c = document.createElement('canvas'), n = 520; c.width = c.height = n; const x = c.getContext('2d'), im = x.createImageData(n, n), N = noise(77), A = hexOf('#8d5b33'), B = hexOf('#b98250'), D = hexOf('#5c361c'); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const u = i / n, v = j / n, w = N.f(u * 2.4, v * 5) * 1.6, r = Math.sin((v * 8 + w * 3) * 6.28) * .5 + .5, fi = N.n(u * 9, v * 210), k = (j * n + i) * 4, e = Math.min(i, j, n - 1 - i, n - 1 - j), ed = e < 9 ? 1.18 - (i + j) / (4 * n) : 1; for (let q = 0; q < 3; q++) im.data[k + q] = clamp((lerp(lerp(A[q], B[q], r), D[q], fi * .42)) * (1.08 - (u + v) * .1) * ed, 0, 255); im.data[k + 3] = 255; } x.putImageData(im, 0, 0); return c.toDataURL('image/jpeg', .9); }
