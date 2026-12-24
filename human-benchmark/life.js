/* 운동장 식구: 비둘기 떼, 돌 밑 지렁이, 낙서가 된 숫자길, 시계 얼굴 */
const TAU = Math.PI * 2, INK = '#2c2a26';
const COAT = [['#98a4b3', '#c8d0d8', '#4c8a78'], ['#f4efe4', '#fffdf5', '#e6d9c4'], ['#b08a66', '#e2c7a4', '#8a5a4a'], ['#7f8a9a', '#aeb8c4', '#7a5a92']];

/** 비둘기. (x, y)는 발밑, s는 키. fly 0~1, peck 0~1 */
export function pigeon(g, x, y, s, { dir = 1, fly = 0, peck = 0, t = 0, coat = 0, step = 0, love = 0 } = {}) {
  const [a, b, neck] = COAT[coat % 4], k = s / 40, bob = Math.sin(step) * 1.4;
  g.save(); g.translate(x, y); g.scale(dir * k, k); g.lineJoin = g.lineCap = 'round'; g.strokeStyle = INK; g.lineWidth = 2;
  if (!fly) { g.fillStyle = 'rgba(80,50,15,.25)'; g.beginPath(); g.ellipse(0, 1, 15, 3, 0, 0, TAU); g.fill(); g.strokeStyle = '#d9614a'; g.lineWidth = 2.6; for (const q of [-1, 1]) { const w = Math.sin(step + (q > 0 ? Math.PI : 0)) * 4; g.beginPath(); g.moveTo(q * 3, -10); g.lineTo(q * 3 + w, 0); g.lineTo(q * 3 + w + 4, 0); g.stroke(); } g.strokeStyle = INK; g.lineWidth = 2; }
  g.rotate(fly ? -.18 : peck * .5);
  g.fillStyle = a; g.beginPath(); g.moveTo(-11, -18); g.lineTo(-27, -11); g.lineTo(-25, -18); g.lineTo(-13, -23); g.closePath(); g.fill(); g.stroke(); // 꼬리
  const hx = 13 + peck * 7 + bob, hy = -33 + peck * 26;
  g.fillStyle = a; g.beginPath(); g.ellipse(0, -18, 15.5, 11, .12, 0, TAU); g.fill(); g.stroke();
  g.fillStyle = neck; g.beginPath(); g.moveTo(4, -26); g.quadraticCurveTo(hx - 8, hy + 2, hx - 6, hy); g.lineTo(hx + 5, hy + 3); g.quadraticCurveTo(15, -20, 12, -13); g.closePath(); g.fill(); g.stroke();
  g.fillStyle = b; g.beginPath(); g.ellipse(6, -12.5, 8, 5, .3, 0, TAU); g.fill();
  g.fillStyle = a; g.beginPath(); g.arc(hx, hy, 7, 0, TAU); g.fill(); g.stroke();
  g.fillStyle = '#4a4038'; g.beginPath(); g.moveTo(hx + 5.4, hy - 1.6 + peck); g.lineTo(hx + 12.5, hy + 2 + peck * 3); g.lineTo(hx + 5, hy + 3.4); g.fill(); g.fillStyle = '#fffdf5'; g.beginPath(); g.arc(hx + 5.5, hy - 1.2, 1.7, 0, TAU); g.fill();
  if (love) { g.strokeStyle = INK; g.beginPath(); g.arc(hx + 1.4, hy - 1, 2.4, Math.PI, 0); g.stroke(); } else { g.fillStyle = '#ef7d33'; g.beginPath(); g.arc(hx + 1.6, hy - 1.6, 2.5, 0, TAU); g.fill(); g.fillStyle = INK; g.beginPath(); g.arc(hx + 2, hy - 1.6, 1.2, 0, TAU); g.fill(); }
  if (fly) { const w = Math.sin(t * 30); for (const [ox, c] of [[3, b], [-2, a]]) { g.fillStyle = c; g.beginPath(); g.moveTo(ox + 7, -21); g.quadraticCurveTo(ox + 2, -24 - 26 * w, ox - 15, -23 - 30 * w); g.quadraticCurveTo(ox - 13, -17 - 8 * w, ox - 8, -17); g.closePath(); g.fill(); g.stroke(); } }
  else { g.fillStyle = b; g.beginPath(); g.moveTo(7, -24); g.quadraticCurveTo(-4, -27, -19, -14); g.quadraticCurveTo(-6, -7, 7, -14); g.closePath(); g.fill(); g.stroke(); g.lineWidth = 2.4; g.beginPath(); g.moveTo(-6, -22); g.lineTo(-8, -11); g.moveTo(-11, -20); g.lineTo(-12.4, -12); g.stroke(); }
  g.restore();
}

/** 비둘기 떼. 모두 화면 좌표(px)로 움직인다 */
export class Flock {
  constructor(calm) { this.b = []; this.calm = calm; this.t = 0; }
  get size() { return this.b.length; }
  add(o) { this.b.push({ mode: 'eat', t: 0, p: Math.random() * 9, vx: 0, vy: 0, dir: Math.random() < .5 ? -1 : 1, coat: this.b.length, s: 34, wait: 0, step: 0, ...o }); return this.b.at(-1); }
  /** 밖에서 날아와 (x, y)에 앉는다 */
  land(x, y, s, W, wait = 0, onLand = null, dir = 0) { const l = Math.random() < .5; const b = this.add({ mode: 'land', x0: l ? -60 : W + 60, y0: y - 150 - Math.random() * 120, tx: x, ty: y, s, wait, onLand, dir: l ? 1 : -1, end: dir }); b.x = b.x0; b.y = b.y0; return b; }
  /** (x, y)에서 놀라 날아간다 */
  scare(x, y, r = 1e9, power = 1, all = false) { let n = 0; for (const b of this.b) if (b.mode !== 'fly' && (all || b.mode !== 'land') && Math.hypot(b.x - x, b.y - y) < r) { n++; b.mode = 'fly'; b.t = 0; b.vx = Math.sign(b.x - x || Math.random() - .5) * (150 + Math.random() * 260) * power; b.vy = -(190 + Math.random() * 240) * power; b.dir = Math.sign(b.vx); b.wait = Math.random() * .1; } return n; }
  burst(x, y, n, s) { for (let i = 0; i < n; i++) { const a = -Math.PI * (.12 + .76 * (i + .5) / n), v = 260 + Math.random() * 200; this.add({ mode: 'fly', x, y, s, coat: i % 4 === 3 ? 0 : 1, vx: Math.cos(a) * v * 1.2, vy: Math.sin(a) * v, dir: Math.cos(a) < 0 ? -1 : 1, wait: i * .025 }); } }
  clear() { this.b = []; }
  draw(g, dt, W, H) {
    this.t += dt; this.b.sort((a, b) => a.y - b.y);
    for (const b of this.b) {
      if (b.wait > 0) { b.wait -= dt; if (b.mode === 'land' || b.x == null) continue; } b.t += dt; let fly = 0, peck = 0;
      if (b.mode === 'fly' && b.wait <= 0) { fly = 1; b.x += b.vx * dt; b.y += b.vy * dt; b.vy -= 60 * dt; }
      else if (b.mode === 'land') { const k = this.calm ? 1 : Math.min(1, b.t / .75), e = 1 - (1 - k) ** 2; b.x = b.x0 + (b.tx - b.x0) * e; b.y = b.y0 + (b.ty - b.y0) * e * e; fly = k < 1 ? 1 : 0; if (!fly) { b.mode = 'eat'; b.t = 0; if (b.end) b.dir = b.end; b.onLand?.(b); } }
      else { const c = (this.t * .9 + b.p) % 3.4; if (c < 1.1) peck = this.calm ? 0 : Math.max(0, Math.sin(c / 1.1 * Math.PI * 3)); else if (c > 2 && c < 2.7 && !this.calm && !b.still) { b.step += dt * 16; b.x += b.dir * 16 * dt; if (Math.abs(b.x - (b.hx ??= b.x)) > 22) b.dir = Math.sign(b.hx - b.x); } }
      pigeon(g, b.x, b.y, b.s, { dir: b.dir, fly, peck, t: this.t + b.p, coat: b.coat, step: b.step, love: b.love });
    }
    this.b = this.b.filter((b) => b.mode !== 'fly' || (b.y > -80 && b.x > -90 && b.x < W + 90));
  }
}

/** 돌 밑에서 나온 지렁이. k: 0 숨음 → 1 다 나옴 */
export function worm(g, x, y, s, k, t) {
  g.save(); g.translate(x, y); g.lineCap = g.lineJoin = 'round'; g.fillStyle = 'rgba(70,40,14,.75)'; g.beginPath(); g.ellipse(0, s * .3, s * .46, s * .17, 0, 0, TAU); g.fill();
  g.save(); g.beginPath(); g.rect(-s * 2, -s * 4, s * 4, s * 4.32); g.clip(); const P = Array.from({ length: 13 }, (_, i) => { const u = i / 12; return [Math.sin(u * 4.2 - t * 6) * s * .17 * u, s * .4 - u * s * 1.5 * k]; }), line = (c, w) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); P.forEach((q) => g.lineTo(...q)); g.stroke(); };
  line(INK, s * .34); line('#e58b86', s * .34 - 5); g.strokeStyle = 'rgba(160,70,70,.5)'; g.lineWidth = 2; for (const i of [2, 4, 6, 8]) { g.beginPath(); g.moveTo(P[i][0] - s * .13, P[i][1]); g.lineTo(P[i][0] + s * .13, P[i][1]); g.stroke(); }
  const [hx, hy] = P[12]; g.fillStyle = INK; for (const q of [-1, 1]) { g.beginPath(); g.arc(hx + q * s * .075, hy + s * .02, s * .035, 0, TAU); g.fill(); } g.strokeStyle = INK; g.lineWidth = 2; g.beginPath(); g.ellipse(hx, hy + s * .11, s * .04, s * .05, 0, 0, TAU); g.stroke(); g.restore();
  g.fillStyle = '#b98a4e'; g.beginPath(); g.ellipse(-s * .36, s * .36, s * .16, s * .09, .2, 0, TAU); g.ellipse(s * .34, s * .37, s * .18, s * .09, -.2, 0, TAU); g.fill(); g.restore();
}

/** 분필로 이은 길. n개 점까지, 마지막 구간은 k만큼 */
export function chalkPath(g, pts, k, w, glow = 0) {
  if (!pts.length) return; g.save(); g.lineCap = g.lineJoin = 'round';
  const go = () => { g.beginPath(); pts.forEach(([x, y], i) => { if (!i) return g.moveTo(x, y); if (i === pts.length - 1 && k < 1) { const [a, b] = pts[i - 1]; return g.lineTo(a + (x - a) * k, b + (y - b) * k); } g.lineTo(x, y); }); g.stroke(); };
  if (glow) { g.strokeStyle = `rgba(255,214,90,${glow * .75})`; g.lineWidth = w * 3.4; go(); } g.strokeStyle = 'rgba(255,254,246,.93)'; g.lineWidth = w; go();
  g.fillStyle = '#fffef6'; pts.forEach(([x, y], i) => { if (i === pts.length - 1 && k < 1) return; g.beginPath(); g.arc(x, y, w * 1.35 + glow * 2, 0, TAU); g.fill(); }); g.restore();
}

/** 초시계 얼굴. mood: 'look' | 'wow' | 'joy' | 'sleep' | 'calm' */
export function face(g, R, mood, lx, ly, t) {
  const blink = mood === 'look' && t % 3.7 < .13; g.save(); g.lineCap = 'round'; g.strokeStyle = INK; g.lineWidth = R * .03;
  for (const q of [-1, 1]) { const x = q * R * .25, y = -R * .2, r = R * (mood === 'wow' ? .15 : .115);
    if (mood === 'joy' || mood === 'sleep' || blink) { g.beginPath(); if (mood === 'joy') g.arc(x, y + R * .04, r * .85, Math.PI * 1.1, -Math.PI * .1); else g.arc(x, y - R * .03, r * .85, Math.PI * .1, Math.PI * .9); g.stroke(); continue; }
    g.fillStyle = '#fff'; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); g.stroke(); const z = mood === 'wow' ? .3 : .52; g.fillStyle = INK; g.beginPath(); g.arc(x + lx * r * .42, y + ly * r * .42, r * z, 0, TAU); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(x + lx * r * .42 - r * .15, y + ly * r * .42 - r * .18, r * .14, 0, TAU); g.fill(); }
  g.fillStyle = 'rgba(226,92,66,.4)'; for (const q of [-1, 1]) { g.beginPath(); g.ellipse(q * R * .43, R * .01, R * .08, R * .055, 0, 0, TAU); g.fill(); }
  g.fillStyle = '#a92c1c'; g.beginPath(); if (mood === 'joy') { g.arc(0, R * .02, R * .13, 0, Math.PI); g.closePath(); g.fill(); g.stroke(); } else if (mood === 'wow') { g.ellipse(0, R * .1, R * .06, R * .08, 0, 0, TAU); g.fill(); g.stroke(); } else if (mood === 'sleep') { const z = .5 + .5 * Math.sin(t * 2.4); g.ellipse(0, R * .09, R * (.03 + .03 * z), R * (.03 + .035 * z), 0, 0, TAU); g.fill(); g.stroke(); } else { g.arc(0, R * .0, R * .11, .35, Math.PI - .35); g.stroke(); }
  g.restore();
}
