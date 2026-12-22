// 탁구공의 움직임. 단위는 m, s, rad/s. x 오른쪽, y 위, z 나에게로
export const R = 0.02, HL = 1.37, HW = 0.7625, TY = 0.76, NET = 0.1525, NETX = HW + 0.1525;
const MASS = 0.0027, RHO = 1.2, AREA = Math.PI * R * R, G = 9.81;
const KD = 0.5 * RHO * AREA * 0.4 / MASS;       // 공기저항 (Cd 0.4)
const KM = 0.5 * RHO * AREA * R * 0.75 / MASS;  // 회전으로 휘는 힘 (Cl ≈ 0.75·rω/v 로 단순화)
const EZ = 0.89, MU = 0.25;                     // 탁구대: 튕김 0.89 (30cm에서 떨어뜨려 약 24cm), 마찰 0.25
export const make = (p, v, w) => ({ x: p[0], y: p[1], z: p[2], vx: v[0], vy: v[1], vz: v[2], wx: w[0], wy: w[1], wz: w[2] });
export function fly(b, dt) {
  const s = Math.hypot(b.vx, b.vy, b.vz), k = -KD * s, ax = k * b.vx + KM * (b.wy * b.vz - b.wz * b.vy), ay = k * b.vy + KM * (b.wz * b.vx - b.wx * b.vz) - G, az = k * b.vz + KM * (b.wx * b.vy - b.wy * b.vx);
  b.x += b.vx * dt + ax * dt * dt / 2; b.y += b.vy * dt + ay * dt * dt / 2; b.z += b.vz * dt + az * dt * dt / 2; b.vx += ax * dt; b.vy += ay * dt; b.vz += az * dt; const d = 1 - 0.12 * dt; b.wx *= d; b.wy *= d; b.wz *= d;
}
export function bounce(b, ez = EZ, mu = MU) { // 속이 빈 공이 바닥을 스치며 회전과 속도를 주고받는다
  const vn = -b.vy; b.vy = vn * ez; const sx = b.vx + b.wz * R, sz = b.vz - b.wx * R, s = Math.hypot(sx, sz); if (s < 1e-6) return;
  const j = Math.min(mu * (1 + ez) * vn, 0.4 * s), ux = sx / s, uz = sz / s; b.vx -= j * ux; b.vz -= j * uz; b.wz -= 1.5 * j * ux / R; b.wx += 1.5 * j * uz / R;
}
export const onTable = (b) => Math.abs(b.x) <= HW + R * .5 && Math.abs(b.z) <= HL + R * .5;
/* 한 걸음 나아가며 일어난 일을 돌려준다: 'table' | 'net' | 'floor' | null */
export function advance(b, dt) {
  const z0 = b.z, y0 = b.y; fly(b, dt); let ev = null;
  if (z0 * b.z <= 0 && z0 !== b.z) { const k = z0 / (z0 - b.z), y = y0 + (b.y - y0) * k; if (Math.abs(b.x) < NETX && y < TY + NET + R && y > TY - .05) { if (y > TY + NET - R * .4) { b.vz *= .72; b.vy = Math.abs(b.vy) * .35 + .5; ev = 'cord'; } else { b.z = z0 > 0 ? .025 : -.025; b.vz *= -.12; b.vx *= .25; b.vy *= .3; b.wx *= .2; ev = 'net'; } } }
  if (y0 >= TY + R && b.y < TY + R && b.vy < 0 && onTable(b)) { b.y = TY + R; bounce(b); ev = ev || 'table'; }
  if (b.y < R && b.vy < 0) { b.y = R; bounce(b, .76, .3); ev = 'floor'; }
  return ev;
}
/* 앞을 내다본다. until(b, ev, t)가 참이면 멈춘다 */
export function peek(b, until, max = 2.2, dt = 1 / 200) { const c = { ...b }; for (let t = dt; t < max; t += dt) { const ev = advance(c, dt); if (until(c, ev, t)) return { ...c, t, ev }; } return null; }
export const spinVec = (dx, dz, top, side) => { const L = Math.hypot(dx, dz) || 1; return [top * dz / L, side, -top * dx / L]; };
/* 원하는 자리에 떨어지도록 처음 속도를 찾는다. speed는 수평 빠르기 */
export function aim(p, tx, tz, speed, top, side) {
  const d = Math.hypot(tx - p[0], tz - p[2]); let T = d / speed * 1.06, vx = (tx - p[0]) / T, vz = (tz - p[2]) / T, vy = (TY + R - p[1]) / T + G * T / 2, r = null, over = 9;
  for (let i = 0; i < 9; i++) { const w = spinVec(vx, vz, top, side), b = make(p, [vx, vy, vz], w); let clear = 9; const c = { ...b }; let t = 0; for (; t < 1.8; t += 1 / 240) { const z0 = c.z, y0 = c.y; fly(c, 1 / 240); if (z0 * c.z <= 0) clear = y0 - (TY + NET + R); if (c.vy < 0 && c.y < TY + R) break; } over = clear; r = { b, clear, x: c.x, z: c.z, t }; const ex = tx - c.x, ez = tz - c.z; if (Math.hypot(ex, ez) < .012) break; t = Math.max(t, .05); // 수평 빠르기는 지키고 높이로 길이를 맞춘다
    vx += ex / t * .9; const along = (ez * Math.sign(vz)); vy += along / Math.abs(vz) * G * .62 * clampA(1); }
  r.clear = over; return r;
}
const clampA = (v) => v;
/* 서브: 내 쪽에 한 번, 건너편에 한 번 */
export function serve(p, dir, tx, tz, top, side, pace = 1) {
  let best = null; for (let s = 3.4 * pace; s < 6.6 * pace; s += .2) for (let vy = -2.6; vy < 1.2; vy += .2) { const dz = dir * s, dx = 0, w = spinVec(dx, dz, top, side), b = make([0, p[1], p[2]], [0, vy, dz], w), c = { ...b }; let n = 0, ok = true, clear = 9; for (let t = 0; t < 1.6; t += 1 / 200) { const z0 = c.z, y0 = c.y, ev = advance(c, 1 / 200); if (ev === 'net' || ev === 'cord' || ev === 'floor') { ok = false; break; } if (z0 * c.z <= 0) clear = y0 - (TY + NET + R); if (ev === 'table') { n++; if (n === 1 && c.z * dir > 0) { ok = false; break; } if (n === 2) break; } } if (!ok || n < 2 || c.z * dir < .2) continue; const e = Math.abs(c.z - tz) + Math.abs(clear - .1) * .7; if (!best || e < best.e) best = { e, b, x: c.x }; }
  if (best) { best.b.x = p[0]; const f = (tx - p[0]) / 1; let k = f * 1.2; for (let i = 0; i < 5; i++) { const c = { ...best.b, vx: k }; let n = 0; for (let t = 0; t < 1.6; t += 1 / 200) if (advance(c, 1 / 200) === 'table' && ++n === 2) break; k += (tx - c.x) * 1.4; } best.b.vx = k; } return best?.b || null;
}
