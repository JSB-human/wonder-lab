// 그림 파일 없이 생물과 배를 빚는 도구. 머리는 +x, 등은 +y, 창 쪽이 +z.
import * as THREE from '../lib/three.js';
export const hex = (h) => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };
export const mixc = (a, b, t) => { t = Math.min(1, Math.max(0, t)); return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; };
export const sst = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
const h3 = (x, y, z) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); };
export function noise(x, y = 0, z = 0) {
  const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), f = (t) => t * t * (3 - 2 * t), u = f(x - X), v = f(y - Y), w = f(z - Z), l = (a, b, t) => a + (b - a) * t;
  const A = l(h3(X, Y, Z), h3(X + 1, Y, Z), u), B = v ? l(A, l(h3(X, Y + 1, Z), h3(X + 1, Y + 1, Z), u), v) : A; if (!w) return B; // 평면·선만 쓰는 곳은 나머지 귀퉁이를 볼 필요가 없다
  return l(B, l(l(h3(X, Y, Z + 1), h3(X + 1, Y, Z + 1), u), l(h3(X, Y + 1, Z + 1), h3(X + 1, Y + 1, Z + 1), u), v), w);
}
export const fbm = (x, y = 0, z = 0) => noise(x, y, z) * 0.5 + noise(x * 2.1, y * 2.1, z * 2.1) * 0.3 + noise(x * 4.3, y * 4.3, z * 4.3) * 0.2;
/** 표 사이를 부드럽게 잇기. rows[i][0]은 위치, 나머지는 값 */
function curve(rows, t) {
  const n = rows.length - 1, f = Math.min(n - 1e-6, Math.max(0, t * n)), i = Math.floor(f), u = f - i, P = (k) => rows[Math.min(n, Math.max(0, k))];
  const a = P(i - 1), b = P(i), c = P(i + 1), d = P(i + 2);
  return b.map((_, k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * u + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * u * u + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * u ** 3));
}
const asFn = (c) => (typeof c === 'function' ? c : (typeof c === 'string' ? ((h) => () => h)(hex(c)) : () => c));

export class Kit {
  constructor() { this.p = []; this.n = []; this.c = []; this.a = []; this.i = []; }
  /** fn(u,v)→[x,y,z], col(u,v,p)→[r,g,b,glow?], anim(u,v,p)→[흔들림, 위상, 퍼덕임] */
  /** 넓은 바닥: grid와 같지만 기울기를 이웃 꼭짓점에서 얻어 높이를 한 번씩만 계산한다 */
  field(nu, nv, fn, col) {
    const o = this.p.length / 3, m = nu + 1, L = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) L.push(fn(i / nu, j / nv));
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const k = j * m + i, p = L[k], a = L[i < nu ? k + 1 : k], a0 = L[i ? k - 1 : k], b = L[j < nv ? k + m : k], b0 = L[j ? k - m : k], ux = a[0] - a0[0], uy = a[1] - a0[1], uz = a[2] - a0[2], vx = b[0] - b0[0], vy = b[1] - b0[1], vz = b[2] - b0[2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx, l = Math.hypot(x, y, z) || 1, c = col(i / nu, j / nv, p); this.p.push(p[0], p[1], p[2]); this.n.push(x / l, y / l, z / l); this.c.push(c[0], c[1], c[2], 0); this.a.push(0, 0, 0); }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const k = o + j * m + i; this.i.push(k, k + 1, k + m, k + 1, k + m + 1, k + m); }
    return this;
  }
  grid(nu, nv, fn, col = [0.5, 0.5, 0.5], anim = null) {
    col = asFn(col); const o = this.p.length / 3, e = 1e-3;
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const u = i / nu, v = j / nv, p = fn(u, v), U = u + e <= 1, V = v + e <= 1, a = U ? fn(u + e, v) : p, a0 = U ? p : fn(u - e, v), b = V ? fn(u, v + e) : p, b0 = V ? p : fn(u, v - e);
      const ux = a[0] - a0[0], uy = a[1] - a0[1], uz = a[2] - a0[2], vx = b[0] - b0[0], vy = b[1] - b0[1], vz = b[2] - b0[2];
      let x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; const l = Math.hypot(x, y, z) || 1;
      this.p.push(...p); this.n.push(x / l, y / l, z / l);
      const c = col(u, v, p), m = anim ? anim(u, v, p) : [0, 0, 0];
      this.c.push(c[0], c[1], c[2], c[3] || 0); this.a.push(m[0] || 0, m[1] || 0, m[2] || 0);
    }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const k = o + j * (nu + 1) + i; this.i.push(k, k + 1, k + nu + 1, k + 1, k + nu + 2, k + nu + 1); }
    return this;
  }
  /** 몸통: rows = [x, 가운데 y, 반높이, 반너비, (z)] 를 이어 붙인다. col(t, s, p) s=-1 배 … 1 등 */
  loft(rows, col, { nu = 44, nv = 26, ex = 1, anim = null, bump = null, axis = 'x' } = {}) {
    col = asFn(col); rows = rows.map((r) => [r[0], r[1], r[2], r[3], r[4] || 0]);
    const f = (u, v) => { const r = curve(rows, u), th = v * Math.PI * 2, S = Math.sin(th), C = Math.cos(th), q = (k) => Math.sign(k) * Math.abs(k) ** ex, b = bump ? 1 + bump(u, th, r) : 1; const y = r[1] + Math.max(0, r[2]) * q(S) * b, z = r[4] + Math.max(0, r[3]) * q(C) * b; return axis === 'x' ? [r[0], y, z] : [y, r[0], z]; };
    return this.grid(nu, nv, f, (u, v, p) => col(u, Math.sin(v * Math.PI * 2), p, Math.cos(v * Math.PI * 2)), anim ? (u, v, p) => anim(u, Math.sin(v * Math.PI * 2), p) : null);
  }
  ball(c, r, col, o = {}) { const [rx, ry, rz] = Array.isArray(r) ? r : [r, r, r]; col = asFn(col); return this.grid(o.nu || 18, o.nv || 12, (u, v) => { const t = v * Math.PI, p = u * Math.PI * 2, k = o.bump ? 1 + o.bump(u, v) : 1; return [c[0] + rx * k * Math.sin(t) * Math.cos(p), c[1] + ry * k * Math.cos(t), c[2] + rz * k * Math.sin(t) * Math.sin(p)]; }, col, o.anim); }
  /** 지느러미: a·b는 뿌리 앞뒤, tip은 끝, la·lb는 앞·뒷전 휘어짐 */
  fin(a, b, tip, { la = [0, 0, 0], lb = [0, 0, 0], th = 0.012, col = [0.4, 0.4, 0.45], anim = null, nu = 10, nv = 12, wide = 0.06 } = {}) {
    col = asFn(col); const q = (p, c, r, t) => p.map((_, k) => (1 - t) ** 2 * p[k] + 2 * t * (1 - t) * c[k] + t * t * r[k]);
    const mid = (p, d) => p.map((_, k) => (p[k] + tip[k]) / 2 + d[k]), ca = mid(a, la), cb = mid(b, lb), tb = tip.map((t, k) => t + (b[k] - a[k]) * wide);
    const e1 = b.map((x, k) => x - a[k]), e2 = tip.map((x, k) => x - a[k]); let N = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]]; const l = Math.hypot(...N) || 1; N = N.map((x) => x / l);
    for (const s of [1, -1]) this.grid(nu, nv, (u, v) => { const A = q(a, ca, tip, v), B = q(b, cb, tb, v), t = th * Math.sin(Math.PI * Math.min(1, u * 0.9 + 0.08)) * (1 - v * 0.85) * s; return A.map((x, k) => x + (B[k] - x) * u + N[k] * t); }, col, anim);
    return this;
  }
  /** 관: 점들을 부드럽게 이어 굵기 r(t) */
  tube(pts, r, col, { nu = 26, nv = 8, anim = null } = {}) {
    col = asFn(col); const R = typeof r === 'function' ? r : (t) => r[0] + (r[1] - r[0]) * t, C = (t) => curve(pts, t);
    return this.grid(nu, nv, (u, v) => { const c = C(u), a = C(Math.max(0, u - 0.01)), b = C(Math.min(1, u + 0.01)); let d = b.map((x, k) => x - a[k]); const l = Math.hypot(...d) || 1; d = d.map((x) => x / l); const up = Math.abs(d[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0]; let s = [d[1] * up[2] - d[2] * up[1], d[2] * up[0] - d[0] * up[2], d[0] * up[1] - d[1] * up[0]]; const m = Math.hypot(...s) || 1; s = s.map((x) => x / m); const w = [s[1] * d[2] - s[2] * d[1], s[2] * d[0] - s[0] * d[2], s[0] * d[1] - s[1] * d[0]], th = v * Math.PI * 2, q = R(u); return c.map((x, k) => x + (s[k] * Math.cos(th) + w[k] * Math.sin(th)) * q); }, col, anim);
  }
  box(c, s, col, { ex = 0.22, rot = 0 } = {}) { const [cx, cy, cz] = c, [sx, sy, sz] = s, q = (k, e = ex) => Math.sign(k) * Math.abs(k) ** e, C = Math.cos(rot), S = Math.sin(rot); return this.grid(28, 14, (u, v) => { const t = v * Math.PI, p = u * Math.PI * 2, st = q(Math.sin(t)), x = sx * st * q(Math.cos(p)), y = sy * q(Math.cos(t)), z = sz * st * q(Math.sin(p)); return [cx + x * C - y * S, cy + x * S + y * C, cz + z]; }, col); }
  geo() {
    const g = new THREE.BufferGeometry(), f = (a, n) => new THREE.Float32BufferAttribute(a, n);
    g.setAttribute('position', f(this.p, 3)); g.setAttribute('normal', f(this.n, 3)); g.setAttribute('acol', f(this.c, 4)); g.setAttribute('anim', f(this.a, 3)); g.setIndex(this.i); return g;
  }
}
