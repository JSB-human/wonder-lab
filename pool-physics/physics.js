/* 당구 물리. 길이 cm, 시간 초. x는 긴 쪽, z는 짧은 쪽, y는 위. 공 무게는 모두 같아 식에서 지운다. */
export const R = 2.8575, L = 198, B = 99, G = 981, HX = L / 2, HZ = B / 2;
export const MU = { slide: 0.2, roll: 0.0105, spin: 0.044, ball: 0.06, rail: 0.2 }, E = { ball: 0.95, rail: 0.84 };
/* 구멍과 쿠션: 코끝 선과 구멍 쪽으로 꺾인 면 */
const CG = 8.3, SG = 6.5, rad = Math.PI / 180;
export const POCKETS = [[-HX - 2, -HZ - 2, 6.1], [0, -HZ - 4.4, 6], [HX + 2, -HZ - 2, 6.1], [-HX - 2, HZ + 2, 6.1], [0, HZ + 4.4, 6], [HX + 2, HZ + 2, 6.1]].map(([x, z, r]) => ({ x, z, r }));
export const RAILS = []; // 각 쿠션: 점 네 개 (면, 코, 코, 면)
const c38 = Math.cos(38 * rad) * 6, s38 = Math.sin(38 * rad) * 6, c76 = Math.cos(74 * rad) * 5, s76 = Math.sin(74 * rad) * 5;
for (const sz of [-1, 1]) for (const sx of [-1, 1]) RAILS.push([[sx * (HX - CG + c38), sz * (HZ + s38)], [sx * (HX - CG), sz * HZ], [sx * SG, sz * HZ], [sx * (SG - c76), sz * (HZ + s76)]]);
for (const sx of [-1, 1]) RAILS.push([[sx * (HX + s38), -HZ + CG - c38], [sx * HX, -HZ + CG], [sx * HX, HZ - CG], [sx * (HX + s38), HZ - CG + c38]]);
const SEG = []; for (const r of RAILS) for (let i = 0; i < 3; i++) SEG.push([...r[i], ...r[i + 1]]);

export const ball = (n, x, z) => ({ n, x, z, vx: 0, vz: 0, wx: 0, wy: 0, wz: 0, on: true, moving: false });
export const clone = (bs) => bs.map((b) => ({ ...b }));
/** 큐로 때리기: a는 좌우(−1~1), b는 위아래(−1~1)로 공 반지름의 절반까지 비껴 친다 */
export function strike(c, ang, v, a = 0, b = 0) { const dx = Math.cos(ang), dz = Math.sin(ang), k = 2.5 * v * 0.5 / R; c.vx = dx * v; c.vz = dz * v; c.wy = -k * a; c.wx = k * b * dz; c.wz = -k * b * dx; c.moving = true; }
function roll(b, dt) {
  const ux = b.vx + R * b.wz, uz = b.vz - R * b.wx, u = Math.hypot(ux, uz), v = Math.hypot(b.vx, b.vz), f = MU.slide * G;
  if (u > f * dt * 3.5) { const fx = -ux / u * f, fz = -uz / u * f; b.vx += fx * dt; b.vz += fz * dt; b.wx -= 2.5 * fz / R * dt; b.wz += 2.5 * fx / R * dt; } // 미끄러지는 동안
  else { const d = MU.roll * G * dt; if (v <= d) { b.vx = b.vz = 0; } else { b.vx -= b.vx / v * d; b.vz -= b.vz / v * d; } b.wx = b.vz / R; b.wz = -b.vx / R; } // 구르는 동안
  const s = MU.spin * 2.5 * G / R * dt * 0.4; b.wy = Math.abs(b.wy) <= s ? 0 : b.wy - Math.sign(b.wy) * s;
  b.x += b.vx * dt; b.z += b.vz * dt; if (!b.vx && !b.vz && Math.abs(b.wy) < 0.5) { b.moving = false; b.wy = 0; }
}
function rail(b, nx, nz, ev) { // n: 테이블 안쪽
  const vn = b.vx * nx + b.vz * nz; if (vn >= 0) return; const tx = -nz, tz = nx, e = E.rail - Math.min(0.14, -vn * 0.0002), J = -(1 + e) * vn; const ut = b.vx * tx + b.vz * tz - R * b.wy; // 닿은 점의 미끄러지는 속도
  const jt = -Math.sign(ut) * Math.min(MU.rail * J, Math.abs(ut) * 2 / 7); b.vx += J * nx + jt * tx; b.vz += J * nz + jt * tz; b.wy -= 2.5 * jt / R; const wn = b.wx * tx + b.wz * tz; b.wx -= tx * wn * 0.45; b.wz -= tz * wn * 0.45; ev?.push({ k: 'rail', a: b.n, v: -vn, x: b.x, z: b.z });
}
/** dt만큼 모든 공을 움직인다. 일어난 일은 ev에 쌓는다 */
export function step(bs, dt, ev) {
  for (const b of bs) if (b.on && b.moving) roll(b, dt);
  for (let i = 0; i < bs.length; i++) { const a = bs[i]; if (!a.on) continue; for (let j = i + 1; j < bs.length; j++) { const b = bs[j]; if (!b.on || !(a.moving || b.moving)) continue; const dx = b.x - a.x, dz = b.z - a.z, q = dx * dx + dz * dz; if (q >= 4 * R * R || q === 0) continue; const d = Math.sqrt(q), nx = dx / d, nz = dz / d, p = (2 * R - d) / 2 + 1e-5; a.x -= nx * p; a.z -= nz * p; b.x += nx * p; b.z += nz * p; const vn = (a.vx - b.vx) * nx + (a.vz - b.vz) * nz; if (vn <= 0) continue; const J = (1 + E.ball) / 2 * vn, tx = -nz, tz = nx, ut = (a.vx - b.vx) * tx + (a.vz - b.vz) * tz - R * (a.wy + b.wy), jt = Math.sign(ut) * Math.min(MU.ball * J, Math.abs(ut) / 7); a.vx -= J * nx + jt * tx; a.vz -= J * nz + jt * tz; b.vx += J * nx + jt * tx; b.vz += J * nz + jt * tz; a.wy += 2.5 * jt / R; b.wy += 2.5 * jt / R; a.moving = b.moving = true; ev?.push({ k: 'ball', a: a.n, b: b.n, v: vn, x: a.x, z: a.z }); } }
  for (const b of bs) {
    if (!b.on || !b.moving) continue; if (Math.abs(b.x) < HX - R - 1 && Math.abs(b.z) < HZ - R - 1) continue;
    let gone = null; for (const p of POCKETS) if ((b.x - p.x) ** 2 + (b.z - p.z) ** 2 < p.r * p.r) gone = p; if (gone || Math.abs(b.x) > HX + 7 || Math.abs(b.z) > HZ + 9) { b.on = false; b.moving = false; b.drop = gone; ev?.push({ k: 'pot', a: b.n, v: Math.hypot(b.vx, b.vz), x: b.x, z: b.z }); continue; }
    for (const s of SEG) { const ex = s[2] - s[0], ez = s[3] - s[1], t = Math.min(1, Math.max(0, ((b.x - s[0]) * ex + (b.z - s[1]) * ez) / (ex * ex + ez * ez))), dx = b.x - s[0] - ex * t, dz = b.z - s[1] - ez * t, d = Math.hypot(dx, dz); if (d < R && d > 1e-6) { const nx = dx / d, nz = dz / d; b.x += nx * (R - d); b.z += nz * (R - d); rail(b, nx, nz, ev); } }
  }
}
export const DT = 1 / 1200;
/** 화면 없이 끝까지 돌린다 */
export function run(bs, max = 14, ev = []) { for (let t = 0; t < max && bs.some((b) => b.on && b.moving); t += DT) step(bs, DT, ev); return ev; }
