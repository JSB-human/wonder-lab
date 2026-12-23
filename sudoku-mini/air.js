// 천 위의 움직임: 바늘과 실, 자수 나비, 다 이은 보자기가 바람을 타는 장면
import { clamp, reduced } from '../lib/kit.js';
const cv = document.querySelector('#air'), c = cv.getContext('2d'), TAU = Math.PI * 2;
let W = 0, H = 0, D = 1, sews = [], flies = [], flight = null, T = 0; const ease = (t) => 1 - (1 - t) ** 3, inOut = (t) => t * t * (3 - 2 * t);
const size = () => { W = innerWidth; H = innerHeight; D = Math.min(devicePixelRatio || 1, 2); cv.width = Math.round(W * D); cv.height = Math.round(H * D); };
size(); addEventListener('resize', size);

/** 점을 잇는 길을 따라 한 땀씩 꿰맨다. 다 꿰맨 실은 머물다 스민다. */
export function sew(pts, { dur = .4, delay = 0, hold = .5, color = '#fffdf0', w = 2.4, dash = 7, loose = false } = {}) {
  if (reduced()) return; const L = [0]; for (let i = 1; i < pts.length; i++) L.push(L[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); sews.push({ pts, L, t: -delay, dur, hold, color, w, dash, loose });
}
export const curve = (a, b, bend = .25) => { const mx = (a[0] + b[0]) / 2 + (a[1] - b[1]) * bend, my = (a[1] + b[1]) / 2 + (b[0] - a[0]) * bend; return Array.from({ length: 19 }, (_, i) => { const t = i / 18, q = 1 - t; return [q * q * a[0] + 2 * q * t * mx + t * t * b[0], q * q * a[1] + 2 * q * t * my + t * t * b[1]]; }); };
export const box = (x, y, w, h) => [[x, y], [x + w, y], [x + w, y + h], [x, y + h], [x, y]];
function drawSew(s, dt) {
  s.t += dt; if (s.t < 0) return; const end = s.L.at(-1), k = clamp(s.t / s.dur), far = end * inOut(k), a = s.t > s.dur ? 1 - clamp((s.t - s.dur) / s.hold) : 1, from = s.loose && k >= 1 ? 0 : s.loose ? Math.max(0, far - end * .75) : 0; let p = s.pts[0], ang = 0;
  const path = () => { c.beginPath(); let on = false; for (let i = 1; i < s.pts.length; i++) { const A = s.pts[i - 1], B = s.pts[i], l = s.L[i] - s.L[i - 1] || 1, u0 = clamp((from - s.L[i - 1]) / l), u1 = clamp((far - s.L[i - 1]) / l); if (u1 <= u0) continue; const q = (u) => [A[0] + (B[0] - A[0]) * u, A[1] + (B[1] - A[1]) * u]; if (!on) { c.moveTo(...q(u0)); on = true; } p = q(u1); ang = Math.atan2(B[1] - A[1], B[0] - A[0]); c.lineTo(...p); } };
  if (s.loose && k >= 1) return; c.save(); c.lineCap = 'round'; c.lineJoin = 'round'; if (!s.loose) c.setLineDash([s.dash, s.dash * .72]); c.globalAlpha = a * .4; c.strokeStyle = '#5a2a30'; c.lineWidth = s.w + .8; c.translate(0, 1.5); path(); c.stroke(); c.translate(0, -1.5); c.globalAlpha = a; c.strokeStyle = s.color; c.lineWidth = s.w; path(); c.stroke();
  if (k < 1) { c.setLineDash([]); c.translate(...p); c.rotate(ang + Math.sin(s.t * 50) * .16); const g = c.createLinearGradient(0, -2, 0, 2); g.addColorStop(0, '#fff'); g.addColorStop(.5, '#b9c0c8'); g.addColorStop(1, '#6d747e'); c.fillStyle = g; c.shadowColor = 'rgba(60,30,30,.5)'; c.shadowBlur = 4; c.shadowOffsetY = 4; c.beginPath(); c.moveTo(-4, -1.7); c.lineTo(20, -.9); c.lineTo(28, 0); c.lineTo(20, .9); c.lineTo(-4, 1.7); c.closePath(); c.fill(); }
  c.restore();
}

/* ---------- 자수 나비 ---------- */
export function butterfly(x, y, color, home = false) { flies.push({ x, y, vx: (Math.random() - .5) * 120, vy: -120 - Math.random() * 60, color, home, sit: 0, stay: 0, f: Math.random() * 6, a: 0, s: 0, tx: 0, ty: 0, aim: 1.1, bold: 0 }); if (flies.length > 12) flies.splice(1, 1); }
export const clearFlies = () => { flies = []; }, count = () => flies.length;
export function scare(x, y, r = 90) { for (const b of flies) { const d = Math.hypot(b.x - x, b.y - y); if (d < r) { b.sit = 0; b.aim = .5 + Math.random() * .8; b.vx += (b.x - x) / (d || 1) * 260; b.vy -= 140; } } }
function drawFly(b, dt, S, i) {
  b.s = Math.min(1, b.s + dt * 2.4); const u = S.s, spin = flight && flight.t < flight.dur - .5;
  if (spin) { const a = flight.t * 2.1 + i * TAU / Math.max(1, flies.length), R = u * (.62 + .07 * Math.sin(flight.t * 3 + i)); b.sit = 0; b.tx = S.x + Math.cos(a) * R; b.ty = S.y + Math.sin(a) * R * .8; b.aim = .4; }
  else if (!b.sit) { b.aim -= dt; if (b.aim < 0) { const p = S.perch(i); if (Math.hypot(p[0] - b.x, p[1] - b.y) < 9) { b.sit = 1; b.stay = 3 + Math.random() * 7; } b.tx = p[0]; b.ty = p[1]; } else { b.tx = S.x + Math.sin(T * .9 + i * 2.1) * u * .55; b.ty = S.y - u * .3 + Math.cos(T * 1.2 + i * 1.7) * u * .3; } }
  if (b.sit) { b.stay -= dt; const p = S.perch(i); b.x = p[0]; b.y = p[1]; b.vx = b.vy = 0; b.a *= .9; b.f += dt * 2.2; if (b.stay < 0) { b.sit = 0; b.aim = 1.4 + Math.random() * 2; b.vy = -150; } }
  else { const near = clamp(Math.hypot(b.tx - b.x, b.ty - b.y) / 60, .12, 1), pw = spin ? 13 : 5.5; b.vx += ((b.tx - b.x) * pw - b.vx * (spin ? 5 : 3.2)) * dt + Math.sin(T * 9 + i) * 260 * dt * near; b.vy += ((b.ty - b.y) * pw - b.vy * (spin ? 5 : 3.2)) * dt + Math.cos(T * 12 + i * 2) * 340 * dt * near; b.x += b.vx * dt; b.y += b.vy * dt; b.a += (clamp(b.vx * .004, -.7, .7) - b.a) * .1; b.f += dt * 21; }
  const o = b.sit ? .5 + .45 * Math.sin(b.f) : .55 + .45 * Math.sin(b.f), z = clamp(u * .062, 17, 34) * b.s * (b.home ? .85 : 1); c.save(); c.translate(b.x, b.y - (b.sit ? z * .35 : 0)); c.rotate(b.a); c.lineJoin = 'round';
  for (const d of [-1, 1]) { c.save(); c.scale(d * (.2 + .8 * Math.abs(o)), 1); c.shadowColor = 'rgba(70,30,40,.35)'; c.shadowBlur = 5; c.shadowOffsetY = b.sit ? 2 : 9;
    c.fillStyle = b.color; c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(z * .2, -z * 1.05, z * 1.25, -z * 1.1, z * 1.05, -z * .3); c.bezierCurveTo(z * .95, z * .05, z * .4, z * .1, 0, z * .05); c.fill(); c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(z * .5, z * .02, z * .95, z * .3, z * .72, z * .72); c.bezierCurveTo(z * .5, z * .98, z * .12, z * .6, 0, z * .1); c.fill();
    c.shadowColor = 'transparent'; c.strokeStyle = 'rgba(110,30,50,.75)'; c.lineWidth = 1.3; c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(z * .2, -z * 1.05, z * 1.25, -z * 1.1, z * 1.05, -z * .3); c.bezierCurveTo(z * .95, z * .05, z * .4, z * .1, 0, z * .05); c.moveTo(0, 0); c.bezierCurveTo(z * .5, z * .02, z * .95, z * .3, z * .72, z * .72); c.bezierCurveTo(z * .5, z * .98, z * .12, z * .6, 0, z * .1); c.stroke();
    c.setLineDash([2.6, 2.2]); c.strokeStyle = 'rgba(255,255,248,.95)'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(z * .14, -z * .12); c.bezierCurveTo(z * .34, -z * .8, z * 1.0, -z * .84, z * .86, -z * .34); c.moveTo(z * .2, z * .16); c.bezierCurveTo(z * .5, z * .2, z * .7, z * .4, z * .55, z * .66); c.stroke(); c.setLineDash([]); c.fillStyle = 'rgba(120,34,56,.8)'; c.beginPath(); c.arc(z * .72, -z * .5, z * .11, 0, TAU); c.arc(z * .48, z * .46, z * .08, 0, TAU); c.fill(); c.restore(); }
  c.strokeStyle = '#3b2430'; c.lineCap = 'round'; c.lineWidth = z * .15; c.beginPath(); c.moveTo(0, -z * .3); c.lineTo(0, z * .46); c.stroke(); c.lineWidth = 1.1; c.beginPath(); c.moveTo(0, -z * .32); c.quadraticCurveTo(-z * .06, -z * .7, -z * .3, -z * .78); c.moveTo(0, -z * .32); c.quadraticCurveTo(z * .06, -z * .7, z * .3, -z * .78); c.stroke(); c.restore();
}

/* ---------- 보자기가 바람을 탄다: 천을 세로로 잘게 나눠 물결과 그늘을 준다 ---------- */
export function fly(src, dur = 3.6) { flight = { src, t: 0, dur }; }
export const flying = () => !!flight, stopFly = () => { flight = null; };
function drawFlight(dt, S) {
  const f = flight; f.t += dt; if (f.t >= f.dur) { flight = null; return; } const q = f.t / f.dur, up = inOut(clamp(q / .24)) * (1 - inOut(clamp((q - .74) / .26))), n = 72, base = S.s * 1.14, z = 1 + up * Math.min(.34, Math.max(.06, (W * 1.12 / base - 1))), w0 = base * z, cx = S.x + (W / 2 - S.x) * up * .6, cy = S.y - up * S.s * .05 + Math.sin(f.t * 2.2) * up * 10, amp = up * base * .085, sw = f.src.width / n; let x = 0; const col = [];
  for (let i = 0; i <= n; i++) { const u = i / n, ph = u * 7.2 - f.t * 5.2, e = .35 + .65 * u; col.push({ x, y: Math.sin(ph) * amp * e + Math.sin(u * 3 - f.t * 2.3) * amp * .7, d: Math.cos(ph) * e * up }); x += w0 / n * (1 - .22 * up * Math.abs(Math.cos(ph))); }
  c.save(); c.translate(cx, cy); c.rotate(-.05 * up + Math.sin(f.t * 1.7) * .035 * up); c.translate(-x / 2, -w0 / 2); c.save(); c.shadowColor = 'rgba(80,40,30,.4)'; c.shadowBlur = 40 * D * up + 1; c.shadowOffsetY = (14 + 60 * up) * D; c.fillStyle = 'rgba(230,205,170,1)'; c.beginPath(); for (let i = 3; i <= n - 3; i++) c.lineTo(col[i].x, col[i].y + base * .03); for (let i = n - 3; i >= 3; i--) c.lineTo(col[i].x, col[i].y + w0 - base * .03); c.fill(); c.restore();
  for (let i = 0; i < n; i++) { const a = col[i], b = col[i + 1], w = b.x - a.x + .8; c.setTransform(...mul(c, a, (b.y - a.y) / (b.x - a.x))); c.drawImage(f.src, i * sw, 0, sw, f.src.height, 0, 0, w, w0); const l = a.d; if (i < 2 || i > n - 3) { c.setTransform(base_); continue; } c.fillStyle = l > 0 ? `rgba(255,252,235,${l * .34})` : `rgba(90,40,50,${-l * .34})`; c.fillRect(0, base * .022 * z, w, w0 * .96); c.setTransform(base_); }
  c.restore();
}
let base_ = null; function mul(x, a, k) { base_ = x.getTransform(); const m = base_.multiply(new DOMMatrix([1, k, 0, 1, a.x, a.y])); return [m.a, m.b, m.c, m.d, m.e, m.f]; }

let dirty = false;
/** S: { x, y, s, perch(i) } 천의 가운데와 크기, 앉을 자리 */
export function draw(dt, t, S) {
  T = t; if (!sews.length && !flies.length && !flight) { if (dirty) { c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, cv.width, cv.height); dirty = false; } return; } dirty = true; c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, cv.width, cv.height); c.setTransform(D, 0, 0, D, 0, 0);
  if (flight) drawFlight(dt, S); for (const s of sews) drawSew(s, dt); sews = sews.filter((s) => s.t < s.dur + (s.loose ? 0 : s.hold)); flies.forEach((b, i) => drawFly(b, dt, S, i));
}
