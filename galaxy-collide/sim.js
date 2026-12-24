// 제한 N체 계산(툼리 형제가 1972년에 쓴 방식): 무거운 중심 둘만 중력을 내고, 별은 끌리기만 한다.
// 단위: 길이 1 = 5만 광년, 속도 1 = 초속 220km, 시간 1 ≈ 6,800만 년. 큰 은하의 G·질량 = 1.
export const LY = 5, MYR = 5e4 * 299792.458 / 220 / 1e6, SOFT = 0.35, KMS = 220;
const rngOf = (s) => () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
/** 중심 하나가 거리 r의 별을 당기는 세기 / r */
const pull = (r2, m) => { const q = r2 + SOFT * SOFT; return m / (q * Math.sqrt(q)); };
export function basis(incl, node = 0) { // 원반 면의 두 축
  const c = Math.cos(incl), s = Math.sin(incl), a = Math.cos(node), b = Math.sin(node); return [[a, b, 0], [-b * c, a * c, s]];
}
export class Sim {
  constructor(n1 = 30000, n2max = 18000) { this.n1 = n1; this.nmax = n1 + n2max; this.p = new Float32Array(this.nmax * 3); this.v = new Float32Array(this.nmax * 3); this.kind = new Uint8Array(this.nmax); this.reset(); }
  reset({ m = 0.5, pos = [40, 0, 0], vel = [0, 0, 0], dir1 = 1, dir2 = 1, inc1 = 0, inc2 = 0.6, node2 = 0.5, on = false } = {}) {
    Object.assign(this, { m, on, t: 0, near: 1e9, tn: 0, dir1, dir2, merged: 0 }); const c = 1 / (1 + m), M = this.M = [[0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0]];
    for (let k = 0; k < 3; k++) { M[0][k] = on ? -pos[k] * m * c : 0; M[1][k] = on ? pos[k] * c : pos[k]; M[2][k] = on ? -vel[k] * m * c : 0; M[3][k] = on ? vel[k] * c : 0; }
    this.n = this.n1 + (on ? Math.round((this.nmax - this.n1) * Math.min(1, m * 1.3)) : 0); this.off = [...M[0]];
    this.fill(0, this.n1, 1, 1, dir1, basis(inc1), M[0], M[2], 11); if (on) this.fill(this.n1, this.n, m, Math.sqrt(m) * 0.92, dir2, basis(inc2, node2), M[1], M[3], 47); return this;
  }
  fill(a, b, m, R, dir, [e, f], c, w, seed) {
    const r01 = rngOf(seed), N = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]]; for (let i = a; i < b; i++) {
      const bulge = r01() < 0.16; let r = bulge ? 0.2 * r01() ** 0.8 : 0; if (!bulge) { do { r = -0.42 * Math.log(1 - r01() * 0.95); } while (r > 1.08 || r < 0.04); }
      const arm = !bulge && r01() < 0.55, th = arm ? (r01() < 0.5 ? 0 : Math.PI) + dir * -2.7 * Math.log(r + 0.12) + (r01() + r01() + r01() - 1.5) * 0.62 : r01() * 6.2832, z = (r01() + r01() - 1) * (bulge ? 0.12 : 0.03) * R; r *= R;
      const x = Math.cos(th) * r, y = Math.sin(th) * r, V = Math.sqrt(pull(r * r, m)) * r * dir, j = 0.035 * R, u = -Math.sin(th) * V + (r01() - 0.5) * j, q = Math.cos(th) * V + (r01() - 0.5) * j; this.kind[i] = bulge ? 0 : arm && r01() < 0.6 ? 2 : 1;
      for (let k = 0; k < 3; k++) { this.p[i * 3 + k] = c[k] + e[k] * x + f[k] * y + N[k] * z; this.v[i * 3 + k] = w[k] + e[k] * u + f[k] * q; }
    }
  }
  /** 놓기 전: 두 은하가 제자리에서 따로 돈다 */
  spin(h) {
    const { p, v, n, n1, M, m } = this, s2 = SOFT * SOFT; for (let i = 0; i < n; i++) { const c = i < n1 ? M[0] : M[1], q = i * 3, x = p[q], y = p[q + 1], z = p[q + 2], dx = c[0] - x, dy = c[1] - y, dz = c[2] - z, d = dx * dx + dy * dy + dz * dz + s2, k = (i < n1 ? 1 : m) * h / (d * Math.sqrt(d)); v[q] += dx * k; v[q + 1] += dy * k; v[q + 2] += dz * k; p[q] = x + v[q] * h; p[q + 1] = y + v[q + 1] * h; p[q + 2] = z + v[q + 2] * h; }
  }
  /** 세워 둔 작은 은하를 던진다. 전체의 무게중심은 멈춰 있다 */
  fling(vel) {
    const { v, n, n1, m, M } = this, c = 1 / (1 + m), a = vel.map((u) => -u * m * c), b = vel.map((u) => u * c); Object.assign(this, { on: true, t: 0, near: 1e9, tn: 0, merged: 0 }); for (let k = 0; k < 3; k++) { M[2][k] = a[k]; M[3][k] = b[k]; } for (let i = 0; i < n; i++) { const w = i < n1 ? a : b; for (let k = 0; k < 3; k++) v[i * 3 + k] += w[k]; } return this;
  }
  /** 두 중심의 상대 운동. 가까이 지날 때 속도를 잃는 것(역학적 마찰)은 간단한 식으로 흉내 낸다. */
  bodies(h) {
    const [a, b, va, vb] = this.M, m = this.m, d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], u = [vb[0] - va[0], vb[1] - va[1], vb[2] - va[2]], r2 = d[0] ** 2 + d[1] ** 2 + d[2] ** 2, q = r2 + 0.2, k = -(1 + m) / (q * Math.sqrt(q)), s = Math.hypot(...u), fr = 0.5 * (1 + m) * Math.exp(-Math.sqrt(r2) / 0.75) / (s * s * s + 0.35);
    const r = Math.sqrt(r2); if (r < this.near) { this.near = r; this.tn = this.t; } if (r < 0.35) this.merged += h; else if (r > 0.7) this.merged = 0;
    for (let i = 0; i < 3; i++) { const g = (d[i] * k - u[i] * fr) * h; va[i] -= g * m / (1 + m); vb[i] += g / (1 + m); a[i] += va[i] * h; b[i] += vb[i] * h; }
  }
  step(h) {
    this.t += h; const { p, v, n, M, m, on } = this; if (on) this.bodies(h); const [ax, ay, az] = M[0], [bx, by, bz] = M[1], s2 = SOFT * SOFT;
    for (let i = 0, j = n * 3; i < j; i += 3) {
      const x = p[i], y = p[i + 1], z = p[i + 2]; let dx = ax - x, dy = ay - y, dz = az - z, q = dx * dx + dy * dy + dz * dz + s2, k = h / (q * Math.sqrt(q)), gx = dx * k, gy = dy * k, gz = dz * k;
      if (on) { dx = bx - x; dy = by - y; dz = bz - z; q = dx * dx + dy * dy + dz * dz + s2; k = m * h / (q * Math.sqrt(q)); gx += dx * k; gy += dy * k; gz += dz * k; }
      v[i] += gx; v[i + 1] += gy; v[i + 2] += gz; p[i] = x + v[i] * h; p[i + 1] = y + v[i + 1] * h; p[i + 2] = z + v[i + 2] * h;
    }
  }
  /** 지금 모양을 잰다: 꼬리 길이, 다리, 고리 */
  measure() {
    const { p, n, n1, M: [A, B], on } = this, d = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], sep = on ? Math.hypot(...d) : 99, H = new Float64Array(400), bins = new Float64Array(8), rad = new Float64Array(14), sec = new Float64Array(12); let cnt = 0;
        for (let i = 0; i < n; i++) {
      const x = p[i * 3] - A[0], y = p[i * 3 + 1] - A[1], z = p[i * 3 + 2] - A[2], ra = Math.hypot(x, y, z), rb = on ? Math.hypot(x - d[0], y - d[1], z - d[2]) : 1e9, rn = Math.min(ra, rb); H[Math.min(399, rn * 25 | 0)]++; cnt++;
      if (sep > 1.7 && sep < 9) { const l = (x * d[0] + y * d[1] + z * d[2]) / sep, w = Math.sqrt(Math.max(0, ra * ra - l * l)), u = (l - 0.62) / (sep - 0.62 - 0.62 * Math.sqrt(this.m)); if (w < 0.45 && u >= 0 && u < 1) bins[u * 8 | 0]++; }
      if (i < n1) { const R = Math.hypot(x, y), k = R / 0.15 | 0; if (k < 14 && Math.abs(z) < 0.9) { rad[k]++; } }
    }
    let acc = 0, k = 399; while (k > 0 && acc < cnt * 0.004) acc += H[k--]; const tail = k / 25;
    // 고리: 넓이로 나눈 밀도가 안쪽 골보다 바깥 마루에서 더 높고, 모든 방향에 고르게 있다
    const den = [...rad].map((c, i) => c / ((2 * i + 1) * 0.0225 * Math.PI)); let ring = 0, rr = 0; for (let i = 3; i < 13; i++) { const lo = Math.min(...den.slice(1, i)); const v = den[i] / (lo + 1); if (den[i] > n1 * 0.045 && v > ring) { ring = v; rr = (i + 0.5) * 0.15; } }
    if (ring) { for (let i = 0; i < n1; i++) { const x = p[i * 3] - A[0], y = p[i * 3 + 1] - A[1], R = Math.hypot(x, y); if (Math.abs(R - rr) < 0.16) sec[(Math.atan2(y, x) / 6.28319 + 1) % 1 * 12 | 0]++; } const mn = Math.min(...sec), av = sec.reduce((s, c) => s + c, 0) / 12; ring *= Math.min(1, mn / av / 0.42); }
    return { sep, tail, ring, rr, bridge: Math.min(...bins) / n * 1000, near: this.near, merged: this.merged };
  }
}
/** 던지기 전 예상 길: 두 중심만 계산한다 */
export function preview(pos, vel, m, T = 14) { const s = Object.create(Sim.prototype), c = 1 / (1 + m); s.m = m; s.t = 0; s.near = 1e9; s.merged = 0; s.M = [pos.map((v) => -v * m * c), pos.map((v) => v * c), vel.map((v) => -v * m * c), vel.map((v) => v * c)]; const out = [[...pos]]; for (let i = 0; i < T / 0.02; i++) { s.bodies(0.02); if (i % 4 === 0) out.push(s.M[1].map((v, k) => v - s.M[0][k])); } return { pts: out, near: s.near }; }
