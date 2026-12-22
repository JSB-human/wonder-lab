/* 가장자리가 자유롭고 한가운데를 나사로 고정한 정사각 금속판의 고유진동 (얇은 판 이론, 레일리-리츠 방법)
 * 르장드르 다항식 곱 P_m(x)P_n(y)를 바탕으로 굽힘 에너지를 최소로 하는 모양을 찾는다. 1909년 리츠가 이 문제를 처음 푼 방법과 같은 갈래다.
 * 강철판: 한 변 24cm, 두께 1mm, 영률 200GPa, 밀도 7850kg/m³, 푸아송비 0.3 */
export const NU = 0.3, SIDE = 0.24, THICK = 0.001, HZ = THICK * Math.sqrt(200e9 / (12 * 7850 * (1 - NU * NU))) / (2 * Math.PI * SIDE * SIDE), DEG = 20;
/** 정규화한 르장드르 다항식 값과 1·2차 미분 */
export function leg(x) {
  const P = [1, x], D = [0, 1], E = [0, 0]; for (let n = 1; n < DEG - 1; n++) { P[n + 1] = ((2 * n + 1) * x * P[n] - n * P[n - 1]) / (n + 1); D[n + 1] = D[n - 1] + (2 * n + 1) * P[n]; E[n + 1] = E[n - 1] + (2 * n + 1) * D[n]; }
  for (let n = 0; n < DEG; n++) { const k = Math.sqrt(n + 0.5); P[n] *= k; D[n] *= k; E[n] *= k; } return [P, D, E];
}
function gauss(n) { const X = [], W = []; for (let i = 0; i < n; i++) { let x = Math.cos(Math.PI * (i + 0.75) / (n + 0.5)), d = 1; for (let k = 0; k < 60; k++) { let a = 1, b = x; for (let j = 1; j < n; j++) [a, b] = [b, ((2 * j + 1) * x * b - j * a) / (j + 1)]; d = n * (x * b - a) / (x * x - 1); const s = b / d; x -= s; if (Math.abs(s) < 1e-15) break; } X.push(x); W.push(2 / ((1 - x * x) * d * d)); } return [X, W]; }
/** 대칭 행렬 고유값 (야코비 회전) */
function jacobi(A) {
  const n = A.length, V = A.map((_, i) => Float64Array.from({ length: n }, (_, j) => +(i === j))); for (let sw = 0; sw < 30; sw++) { let off = 0, dg = 0; for (let i = 0; i < n; i++) { dg += A[i][i] ** 2; for (let j = 0; j < i; j++) off += A[i][j] ** 2; } if (off < 1e-24 * dg) break;
    for (let p = 0; p < n - 1; p++) for (let q = p + 1; q < n; q++) { const a = A[p][q]; if (Math.abs(a) < 1e-300) continue; const th = (A[q][q] - A[p][p]) / (2 * a), t = Math.sign(th || 1) / (Math.abs(th) + Math.sqrt(th * th + 1)), c = 1 / Math.sqrt(t * t + 1), s = t * c, Ap = A[p], Aq = A[q]; for (let k = 0; k < n; k++) { const u = A[k][p], v = A[k][q]; A[k][p] = c * u - s * v; A[k][q] = s * u + c * v; } for (let k = 0; k < n; k++) { const u = Ap[k], v = Aq[k]; Ap[k] = c * u - s * v; Aq[k] = s * u + c * v; } const Vp = V[p], Vq = V[q]; for (let k = 0; k < n; k++) { const u = Vp[k], v = Vq[k]; Vp[k] = c * u - s * v; Vq[k] = s * u + c * v; } } }
  return A.map((r, i) => [r[i], V[i]]).sort((a, b) => a[0] - b[0]);
}
/** 고유진동 목록: { lam, hz, px, py, c, ee } — 모양은 Σ c_ij P_i(x) P_j(y) */
export function solve({ hold = true, max = 760 } = {}) {
  const [X, W] = gauss(26), T = X.map(leg), z = () => Array.from({ length: DEG }, () => new Float64Array(DEG)), A = z(), B = z(), C = z(); X.forEach((_, k) => { const [P, D, E] = T[k]; for (let i = 0; i < DEG; i++) for (let j = 0; j < DEG; j++) { A[i][j] += W[k] * E[i] * E[j]; B[i][j] += W[k] * E[i] * P[j]; C[i][j] += W[k] * D[i] * D[j]; } });
  const h = DEG / 2, P0 = leg(0)[0], out = []; for (const [px, py] of [[0, 0], [1, 1], [0, 1]]) { const ix = []; for (let i = 0; i < h; i++) for (let j = 0; j < h; j++) ix.push([2 * i + px, 2 * j + py]);
    const K = ix.map(([m, n]) => Float64Array.from(ix, ([p, q]) => (n === q ? A[m][p] : 0) + (m === p ? A[n][q] : 0) + NU * (B[m][p] * B[q][n] + B[p][m] * B[n][q]) + 2 * (1 - NU) * C[m][p] * C[n][q] + (hold && !px && !py ? 1e8 * P0[m] * P0[n] * P0[p] * P0[q] : 0)));
    for (const [mu, v] of jacobi(K)) { const lam = 4 * Math.sqrt(Math.max(0, mu)); if (lam < 1 || lam > max) continue; const c = Array.from({ length: h }, (_, i) => v.slice(i * h, i * h + h)); out.push({ lam, hz: lam * HZ, px, py, c, ee: !px && !py, load: !px && !py ? v[0] * 2 : 0 }); if (py && !px) out.push({ lam, hz: lam * HZ, px: 1, py: 0, c: c.map((_, i) => Float64Array.from(c, (r) => r[i])), ee: false, load: 0 }); } }
  return out.sort((a, b) => a.lam - b.lam);
}
/** 모양의 높이. x, y 는 -1 ~ 1 */
export function height(m, Lx, Ly) { let s = 0; const h = DEG / 2; for (let i = 0; i < h; i++) { let r = 0; const c = m.c[i]; for (let j = 0; j < h; j++) r += c[j] * Ly[2 * j + m.py]; s += r * Lx[2 * i + m.px]; } return s; }
/** 진동수가 똑같은 짝은 한 묶음으로 */
export function families(M) { const F = []; for (const m of M) { const f = F.at(-1); if (f && !f.m[0].ee && f.m.length < 2 && Math.abs(f.m[0].lam - m.lam) < 1e-6 && m.px !== m.py) f.m.push(m); else F.push({ m: [m], lam: m.lam, hz: m.hz }); } F.forEach((f, i) => { f.id = i; }); return F; }
/* 활과 손가락: 손가락이 누른 자리에서 떨림을 빼앗기고 활이 닿은 자리에서 힘을 얻는다. 가장 잘 자라는 진동을 고른다. */
export function pick(F, bow, fingers, { K = 60, c0 = 0.02, p = 1 } = {}) {
  const lb = [leg(bow[0])[0], leg(bow[1])[0]], lf = fingers.map((f) => [leg(f[0])[0], leg(f[1])[0]]); let best = null; for (const f of F) { const b = f.m.map((m) => height(m, ...lb)), c = c0 * (1 + (f.lam / 100) ** p), g = lf.map((l) => f.m.map((m) => height(m, ...l))); let u, s; if (f.m.length === 1) { const d = c + K * g.reduce((a, v) => a + v[0] ** 2, 0); u = [1]; s = b[0] ** 2 / d; } else { let a = c, h = 0, d = c; for (const v of g) { a += K * v[0] ** 2; h += K * v[0] * v[1]; d += K * v[1] ** 2; } const D = a * d - h * h; u = [(d * b[0] - h * b[1]) / D, (a * b[1] - h * b[0]) / D]; s = u[0] * b[0] + u[1] * b[1]; const n = Math.hypot(...u) || 1; u = u.map((v) => v / n); } if (!best || s > best.s) best = { f, u, s }; } return best;
}
