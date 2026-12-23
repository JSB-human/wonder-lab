// 돌아가는 그릇: 옆모습을 한 바퀴 돌린 면에 유약 무늬를 감고, 창문 빛을 비춘다. 무늬만 돌리므로 매 프레임 가볍다.
import { glazeOf, noise, cells, hexOf } from './glaze.js';
import { clamp } from '../lib/kit.js';
const TILT = .36, sT = Math.sin(TILT), cT = Math.cos(TILT), TW = 384, TH = 176;
/* [반지름, 높이] 굽 → 입술 → 안쪽 바닥. lip은 입술의 번호 */
const FORM = [
  { lip: 6, p: [[.17, 0], [.19, .06], [.3, .11], [.43, .26], [.5, .46], [.53, .62], [.545, .66], [.5, .64], [.44, .42], [.3, .24], [0, .18]] },
  { lip: 7, p: [[.22, 0], [.24, .04], [.4, .15], [.47, .32], [.41, .5], [.2, .68], [.12, .82], [.2, .97], [.165, .965], [.08, .85], [0, .8]] },
  { lip: 7, p: [[.21, 0], [.2, .06], [.23, .26], [.33, .52], [.41, .72], [.36, .88], [.14, .95], [.18, 1.02], [.14, 1.02], [.09, .95], [0, .9]] },
  { lip: 6, p: [[.25, 0], [.28, .03], [.43, .24], [.5, .48], [.43, .7], [.29, .79], [.35, .86], [.3, .855], [.24, .77], [.3, .6], [0, .4]] },
  { lip: 7, p: [[.23, 0], [.25, .05], [.38, .14], [.43, .3], [.32, .48], [.13, .68], [.1, .86], [.21, 1.03], [.17, 1.025], [.06, .88], [0, .85]] },
  { lip: 6, p: [[.2, 0], [.23, .04], [.34, .2], [.48, .46], [.46, .66], [.27, .78], [.28, .86], [.24, .86], [.22, .76], [.3, .6], [0, .4]] },
  { lip: 8, p: [[.25, 0], [.28, .04], [.42, .18], [.42, .36], [.22, .5], [.27, .62], [.27, .74], [.12, .86], [.13, .98], [.09, .98], [.07, .88], [0, .85]] },
  { lip: 7, p: [[.3, 0], [.28, .04], [.14, .14], [.13, .28], [.3, .38], [.46, .52], [.49, .72], [.5, .82], [.455, .81], [.42, .56], [0, .44]] },
  { lip: 7, p: [[.23, 0], [.24, .05], [.36, .2], [.37, .38], [.2, .56], [.16, .72], [.24, .9], [.42, 1.02], [.38, 1.03], [.16, .86], [0, .74]] },
  { lip: 7, p: [[.2, 0], [.24, .03], [.42, .2], [.5, .44], [.42, .67], [.2, .8], [.1, .84], [.14, .92], [.1, .92], [.07, .84], [0, .8]] },
  { lip: 6, p: [[.2, 0], [.23, .03], [.43, .18], [.545, .46], [.45, .74], [.24, .87], [.25, .95], [.21, .95], [.19, .86], [.3, .7], [0, .5]] },
  { lip: 6, p: [[.24, 0], [.27, .07], [.42, .14], [.51, .32], [.52, .52], [.55, .7], [.56, .74], [.51, .73], [.47, .5], [.4, .28], [0, .2]] }
];
const kOf = (v) => Math.min(FORM.length, Math.log2(v)) - 1;
function curve(F, n) { // 매끈한 곡선을 길이가 고른 점으로
  const P = F.p, g = (i) => P[clamp(i, 0, P.length - 1)], pts = []; let lipAt = 0;
  for (let i = 0; i < P.length - 1; i++) for (let q = 0; q < 24; q++) { const t = q / 24, a = g(i - 1), b = g(i), c = g(i + 1), d = g(i + 2), f = (k) => .5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t ** 3); if (i === F.lip && !q) lipAt = pts.length; pts.push([Math.max(0, f(0)), f(1)]); }
  const L = [0]; for (let i = 1; i < pts.length; i++) L.push(L[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const end = L.at(-1), lip = L[lipAt], out = []; for (let i = 0, j = 1; i < n; i++) { const s = i / (n - 1) * end; while (j < L.length - 1 && L[j] < s) j++; const k = (s - L[j - 1]) / (L[j] - L[j - 1] || 1), a = pts[j - 1], b = pts[j], tl = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; out.push({ r: a[0] + (b[0] - a[0]) * k, y: a[1] + (b[1] - a[1]) * k, nr: (b[1] - a[1]) / tl, ny: -(b[0] - a[0]) / tl, v: s / lip }); }
  return out;
}
/* ---------- 유약 무늬를 펼친 그림. 줄을 나눠 조금씩 굽는다 ---------- */
const skins = new Map();
function skin(v) {
  let s = skins.get(v); if (s) return s; const G = glazeOf(v), F = FORM[kOf(v)], N = noise(v * 7 + 1), C = Object.fromEntries(['thin', 'base', 'deep', 'ink', 'brush', 'drip', 'mott', 'spot', 'crystal', 'seam'].filter((k) => G[k]).map((k) => [k, hexOf(G[k])]));
  const cv = document.createElement('canvas'); cv.width = TW; cv.height = TH; const x = cv.getContext('2d', { willReadFrequently: true }), t = String(v), cu = curve(F, 200).filter((p) => p.v <= 1); let belly = cu[0]; for (const p of cu) if (p.r > belly.r) belly = p;
  x.font = `700 ${t.length > 3 ? 50 : t.length > 2 ? 58 : 72}px "Gowun Batang", serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; for (const u of [.25, .75]) x.fillText(t, TW * u, TH * (1 - clamp(belly.v, .36, .62)));
  s = { G, C, N, ink: x.getImageData(0, 0, TW, TH).data, rgb: new Float32Array(TW * TH * 3), gold: new Uint8Array(TW * TH), row: 0, crack: G.crack && cells(5, 9), crys: G.crystal && cells(12, 4), seam: G.seam && cells(3, 3) }; skins.set(v, s); return s;
}
function bakeRows(s, n) {
  const { G, C, N } = s, c = [0, 0, 0], mix = (b, t) => { for (let q = 0; q < 3; q++) c[q] += (b[q] - c[q]) * t; }, clay = [186, 142, 104];
  for (const end = Math.min(TH, s.row + n); s.row < end; s.row++) for (let i = 0, j = s.row; i < TW; i++) {
    const u = 1 - Math.abs(i / TW * 4 % 2 - 1), w = j / TH, k = j * TW + i, f = N.f(u * 5, w * 5); c[0] = C.base[0]; c[1] = C.base[1]; c[2] = C.base[2]; // u는 거울처럼 접어 이음매를 없앤다
    if (C.mott) mix(C.mott, clamp((N.f(u * 9 + 3, w * 7) - .5) * 3.4) * .8); if (C.brush) mix(C.brush, clamp((N.n(u * 3 + w * 2, w * 34 + Math.sin(u * 5) * 2.4) - .36) * 3) * .86);
    if (C.drip) { const e = .3 + N.n(u * 7, 2) * .5; mix(C.drip, clamp((e - w) * 5 + .3) * (.45 + f * .7)); } if (C.spot) mix(C.spot, clamp((N.n(u * 34, w * 34) - .84) * 9) * .8);
    if (s.crys) { const [a, , p] = s.crys(u * .98, w); if (p && p[2] > .3) { const an = Math.atan2(w - p[1], u - p[0]), r = .07 + p[2] * .1; mix(C.crystal, clamp((r - a) / r * 1.8) * (.5 + .5 * Math.abs(Math.sin(an * 13 + p[2] * 9)))); } }
    mix(C.deep, clamp((N.f(u * 3 + 7, w * 3) - .48) * 2.2) * .5); mix(C.deep, clamp((w - .72) * 2.4) * .55); mix(C.thin, clamp(1 - w / .05) * .85); // 아래로 흘러 고이고, 입술에서 얇아진다
    if (s.crack) { const [, g] = s.crack(u * .98 + N.n(u * 6, w * 6) * .05, w + N.n(u * 6 + 4, w * 6) * .05); mix(C.deep, clamp(1 - g / .01) * .5); }
    let gold = G.metal ? 1 : 0; const a = s.ink[k * 4 + 3] / 255; if (s.seam && a < .2) { const [, g] = s.seam(u * .98 + N.f(u * 5, w * 5) * .13, w + N.f(u * 5 + 3, w * 5) * .13), t = clamp((.026 - g) / .007); if (t > 0) { mix(C.seam, t); gold = t; } }
    mix(C.ink, a * .94); if (a > .4) gold = G.seam ? 1 : 0; if (w > .945) { mix(clay, clamp((w - .945) * 60)); gold = 0; }
    s.rgb[k * 3] = c[0]; s.rgb[k * 3 + 1] = c[1]; s.rgb[k * 3 + 2] = c[2]; s.gold[k] = gold * 255;
  }
  return s.row >= TH;
}
/* ---------- 면을 화소로: 한 번만 셈하고 다시 쓴다 ---------- */
const bodies = new Map();
function body(v, res) {
  const key = kOf(v) + '/' + res, hit = bodies.get(key); if (hit) return hit; const K = res * .86, cx = res / 2, F = FORM[kOf(v)], Q = curve(F, Math.round(res * 3.4)), yb = res * .97 - Q[0].r * sT * K, n = res * res, Z = new Float32Array(n).fill(-9), U = new Float32Array(n), V = new Float32Array(n), D = new Float32Array(n), W = new Float32Array(n), E = new Float32Array(n), top = Q.find((p) => p.v >= 1).y;
  for (const p of Q) { if (p.r < .002) continue; const inn = p.v > 1.03, sh = inn ? .34 + .66 * clamp(1 - (top - p.y) / .42) ** 1.5 : p.y < .06 ? .72 + p.y * 4.6 : 1;
    for (let X = Math.ceil(cx - p.r * K); X <= cx + p.r * K; X++) { const x = (X - cx) / K, q = p.r * p.r - x * x; if (q < 0 || X < 0 || X >= res) continue; const zz = Math.sqrt(q);
      for (const z of [zz, -zz]) { const nx = p.nr * x / p.r, nz0 = p.nr * z / p.r, nz = p.ny * sT + nz0 * cT; if (nz <= .01) continue; const Y = Math.round(yb - p.y * cT * K + z * sT * K); if (Y < 0 || Y >= res) continue; const dep = z * cT + p.y * sT, k = Y * res + X; if (dep <= Z[k]) continue; Z[k] = dep;
        const ny = -(p.ny * cT - nz0 * sT), rx = 2 * nz * nx, ry = 2 * nz * ny, wx = clamp(1 - Math.abs(rx + .52) / .26), wy = clamp(1 - Math.abs(ry + .3) / .42), bar = clamp(Math.abs(rx + .52) * 22) * clamp(Math.abs(ry + .3) * 22 + .15);
        U[k] = Math.atan2(x, z) / (Math.PI * 2) + .75; V[k] = Math.max(0, 1 - Math.min(p.v, 2 - p.v)); D[k] = (.36 + clamp(nx * -.42 + ny * -.5 + nz * .72) * .82 + clamp(nx * .7 + ny * .3) * .1) * sh; W[k] = (Math.min(1, wx * 5) * Math.min(1, wy * 6) * bar * (inn ? .16 : .62) + (1 - nz) ** 4 * .24) * sh; E[k] = Math.abs(rx * .8 + ry); } } }
  const at = []; for (let k = 0; k < n; k++) if (Z[k] > -8) { const x = k % res; at.push(k, ((x > 0 && Z[k - 1] > -8) + (x < res - 1 && Z[k + 1] > -8) + (Z[k - res] > -8) + (Z[k + res] > -8)) >= 4 ? 255 : 150); }
  const cv = document.createElement('canvas'); cv.width = cv.height = res; const c = cv.getContext('2d'), o = { at: Uint32Array.from(at), U, V, D, W, E, cv, c, im: c.createImageData(res, res), foot: Q[0].r }; bodies.set(key, o); return o;
}
export function warm(v) { const s = skin(v), go = () => { if (!bakeRows(s, 8)) setTimeout(go, 24); }; go(); }
/** x, y는 그릇이 앉은 바닥 가운데 */
export function drawPot(ctx, v, x, y, size, turn, px = size) {
  const res = px > 200 ? 300 : px > 90 ? 168 : 96, s = skin(v); if (s.row < TH) bakeRows(s, TH); const b = body(v, res), d = b.im.data, { at, U, V, D, W, E } = b, G = s.rgb, off = (turn % 1 + 1) % 1;
  for (let i = 0; i < at.length; i += 2) { const k = at[i], t = Math.min(TH - 1, V[k] * TH | 0) * TW + ((U[k] + off) * TW | 0) % TW, g = s.gold[t] / 255, m = D[k] * (1 - g + g * (.72 + .5 * Math.min(1, E[k] * 1.6))), w = W[k] * (235 - g * 40), o = k * 4; d[o] = G[t * 3] * m + w; d[o + 1] = G[t * 3 + 1] * m + w * (1 - g * .1); d[o + 2] = G[t * 3 + 2] * m + w * (1 - g * .4); d[o + 3] = at[i + 1]; }
  b.c.putImageData(b.im, 0, 0); ctx.drawImage(b.cv, x - size / 2, y - size * .97, size, size);
}
