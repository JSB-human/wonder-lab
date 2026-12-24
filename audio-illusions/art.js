/* 소리 미술관의 그림들. 방마다 art(소리에 맞춰 움직이는 그림), xray(답한 뒤 보이는 진짜 소리),
 * hit(누른 자리), rub(문지르기)를 가진다. 그림은 실제 재생 시각(E.posT)만 보고 움직인다. */
import { clamp, lerp, damp, reduced, rng, audio, haptic } from '../lib/kit.js';

const TAU = Math.PI * 2, mod = (a, n) => ((a % n) + n) % n, R = (a, b) => a + Math.random() * (b - a);
/** 한 옥타브를 이루는 열두 음의 색. 셰퍼드 계단과 세온음 원이 같은 색을 쓴다 */
export const CHROMA = ['#c23f33', '#d4622f', '#df8f32', '#e2b843', '#b5b04a', '#76a058', '#3f8f6c', '#2f8588', '#2f6a94', '#454f94', '#69458c', '#9b3c6c'];
const PENTA = [0, 2, 4, 7, 9];

export function makeArt(E) {
  const { g, S, text, line, RIS, CONT, MISS } = E, gates = {};
  const gate = (k, ms) => { const n = performance.now(); if (n - (gates[k] || 0) < ms) return false; gates[k] = n; return true; };
  const jit = (v = .05) => 1 + R(-v, v);
  /** 옥타브를 셋 겹친 종. 아무리 올라가도 끝이 없다 */
  const chime = (pc, gain = .1, pan = 0) => { for (let o = 0; o < 4; o++) { const f = 220 * 2 ** (o + pc / 12), w = Math.exp(-((Math.log2(f / 620) / 1.05) ** 2)); if (w > .08) audio.tone({ freq: f, type: 'sine', dur: .9 * jit(.1), gain: gain * w * jit(.12), attack: .004, send: .45, pan }); } };

  /* ---------- 1. 끝없는 계단: 한 바퀴가 한 옥타브인 나선 계단 탑 ---------- */
  const stair = { p: 0, was: 0, last: 0, step: 0, hop: 0, vis: 0, start: null, rings: [] };
  const G = 2.35; // 한 바퀴 돌 때마다 커지는 배율
  const climber = (x, y, s, ph, dir, lift) => {
    g.save(); g.translate(x, y); g.fillStyle = 'rgba(20,10,8,.34)'; g.beginPath(); g.ellipse(0, 1, s * .34 * (1 - lift * .4), s * .1, 0, 0, TAU); g.fill();
    g.translate(0, -lift * s * .42); g.scale(dir, 1); const sq = 1 - (1 - lift) * .07; g.scale(1 / sq, sq);
    const L = Math.sin(ph * Math.PI) * s * .2; g.lineCap = 'round'; g.strokeStyle = '#1d1712'; g.lineWidth = s * .13;
    g.beginPath(); g.moveTo(-s * .06, -s * .34); g.lineTo(-L * .8, -s * .02); g.moveTo(s * .06, -s * .34); g.lineTo(L, -s * .02 - lift * s * .08); g.stroke();
    g.fillStyle = '#1d1712'; g.beginPath(); g.moveTo(-s * .22, -s * .28); g.quadraticCurveTo(-s * .2, -s * .82, 0, -s * .84); g.quadraticCurveTo(s * .2, -s * .82, s * .22, -s * .28); g.closePath(); g.fill();
    g.fillStyle = '#f7eedb'; g.beginPath(); g.arc(s * .02, -s * .98, s * .19, 0, TAU); g.fill(); g.lineWidth = s * .05; g.stroke();
    g.fillStyle = '#c23f33'; g.beginPath(); g.moveTo(-s * .2, -s * 1.04); g.quadraticCurveTo(0, -s * 1.42, s * .22, -s * 1.06); g.closePath(); g.fill(); g.beginPath(); g.arc(-s * .02, -s * 1.27, s * .055, 0, TAU); g.fill();
    g.strokeStyle = '#e2b843'; g.lineWidth = s * .1; g.beginPath(); g.moveTo(-s * .16, -s * .76); g.lineTo(s * .17, -s * .74); g.moveTo(-s * .13, -s * .75); g.lineTo(-s * (.3 + lift * .1), -s * (.62 + lift * .14)); g.stroke(); g.restore();
  };
  const shepard = {
    move() {
      const o = stair, play = E.on('shep'), t = play ? E.posT() : 0; let d = play ? t - o.last : 0; if (d < 0 || d > .5) d = 0; o.last = t;
      const v = play ? 12 / 8 * S.dir * d : reduced() || E.touch.down ? 0 : .45 * E.dt * S.dir; o.p += v; if (v) o.dir = Math.sign(v);
      const k = Math.floor(o.p); if (k !== o.step) { o.step = k; o.hop = 1; const pc = mod(k, 12); if (E.touch.down && gate('stair', 42)) { chime(pc, PENTA.includes(pc) ? .085 : .03); haptic(4); } if (play || E.touch.down) o.rings.push({ k, t: 0 }); }
      o.hop = Math.max(0, o.hop - E.dt * 3); o.vis = damp(o.vis, o.p, 26, E.dt);
      if (play && o.start === null) o.start = Math.round(o.p); if (!play) o.start = null;
    },
    art() {
      this.move(); const { W, H } = E, cx = W / 2, cy = H * .47, R0 = Math.min(W * .3, H * .3), M = Math.hypot(W, H) * .62, p = stair.vis, a0 = Math.PI / 2, st = TAU / 12;
      const rad = (k) => R0 / ((1 + G) / 2) * G ** ((k - p) / 12), ang = (k) => a0 - (k - p) * st - st / 2;
      g.fillStyle = '#160d0b'; g.fillRect(0, 0, W, H);
      const kLo = Math.ceil(p + 12 * Math.log(3 / rad(p) / G) / Math.log(G)), kHi = Math.floor(p + 12 * Math.log(M / rad(p)) / Math.log(G)) + 1;
      for (let k = kLo; k <= kHi; k++) {
        const r0 = rad(k), a = ang(k), b = ang(k + 1), pc = mod(k, 12); g.fillStyle = CHROMA[pc];
        const edge = (q, m, f) => { for (let i = 0; i <= 4; i++) { const u = f ? 1 - i / 4 : i / 4, rr = r0 * G ** (u / 12) * m, an = lerp(a, b, u); g.lineTo(cx + Math.cos(an) * rr, cy + Math.sin(an) * rr); } };
        g.beginPath(); edge(0, 1, false); edge(0, G * 1.004, true); g.closePath(); g.fill(); g.strokeStyle = CHROMA[pc]; g.lineWidth = 1; g.stroke();
        if (r0 > 5) { // 다음 칸이 한 단 높다: 그 앞면의 그늘, 바깥벽 그늘, 디딤판 앞의 밝은 모서리
          const sh = (u0, u1, c) => { g.fillStyle = c; g.beginPath(); for (const [u, m] of [[u0, 1], [u1, 1], [u1, G], [u0, G]]) { const an = lerp(a, b, u), rr = r0 * G ** (u / 12) * m; g.lineTo(cx + Math.cos(an) * rr, cy + Math.sin(an) * rr); } g.fill(); };
          sh(.78, 1, 'rgba(18,8,6,.42)'); sh(.6, .78, 'rgba(18,8,6,.13)'); sh(0, .06, 'rgba(255,246,222,.5)');
          g.fillStyle = 'rgba(18,8,6,.26)'; g.beginPath(); edge(0, G * .9, false); edge(0, G, true); g.fill();
        }
      }
      for (let i = stair.rings.length - 1; i >= 0; i--) { const q = stair.rings[i]; q.t += E.dt * 1.7; if (q.t >= 1) { stair.rings.splice(i, 1); continue; } const rr = rad(q.k) * (1 + G) / 2, an = ang(q.k + .5); g.strokeStyle = `rgba(255,248,226,${(1 - q.t) * .8})`; g.lineWidth = 5 * (1 - q.t) + 1; g.beginPath(); g.arc(cx + Math.cos(an) * rr, cy + Math.sin(an) * rr, 8 + q.t * R0 * .75, 0, TAU); g.stroke(); }
      const v = g.createRadialGradient(cx, cy, R0 * .04, cx, cy, M); v.addColorStop(0, 'rgba(12,5,5,.92)'); v.addColorStop(.16, 'rgba(12,5,5,.42)'); v.addColorStop(.42, 'rgba(12,5,5,0)'); v.addColorStop(.72, 'rgba(255,236,190,.05)'); v.addColorStop(1, 'rgba(12,5,5,.5)'); g.fillStyle = v; g.fillRect(0, 0, W, H);
      const f = mod(stair.vis, 1), s = clamp(R0 * .46, 34, 78);
      climber(cx, cy + R0 * 1.02, s, stair.vis * 1, stair.dir >= 0 ? 1 : -1, Math.sin(f * Math.PI) ** .8);
      if (stair.start !== null) { const n = E.posT() / 8, u = n % 1; g.strokeStyle = 'rgba(255,248,226,.28)'; g.lineWidth = 5; g.beginPath(); g.arc(W - 30, 30, 15, 0, TAU); g.stroke(); g.strokeStyle = '#fff3d0'; g.lineCap = 'round'; g.beginPath(); g.arc(W - 30, 30, 15, -Math.PI / 2, -Math.PI / 2 + u * TAU); g.stroke(); }
    },
    rub(x, y, px, py) { const cx = E.W / 2, cy = E.H * .47, a = Math.atan2(y - cy, x - cx), b = Math.atan2(py - cy, px - cx); let d = a - b; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; const far = Math.min(1, Math.hypot(x - cx, y - cy) / 60); d = clamp(d * far, -.5, .5); stair.p += d / (TAU / 12); if (Math.abs(d) > .002) stair.dir = Math.sign(d); E.duck(); },
    hit(x, y) { const pc = PENTA[Math.floor(clamp(1 - y / E.H) * 4.99)]; stair.hop = 1; stair.rings.push({ k: Math.floor(stair.p), t: 0 }); chime(pc, .11, (x / E.W - .5) * .8); },
    xray() { // 아홉 음이 종 모양 언덕을 함께 넘는다. 크기가 곧 소리의 세기
      const { W, H } = E, u = E.on() ? E.posT() / 8 % 1 : .3, d = S.dir > 0 ? u : 1 - u, col = CHROMA[mod(Math.floor(stair.p), 12)], x0 = 26, x1 = W - 22, by = H - 44, h = Math.max(40, Math.min(H * .62, by - 88));
      const amp = (q) => Math.exp(-(((q - .47) / .17) ** 2) / 2) * Math.min(1, q * 9, (1 - q) * 9); E.dark();
      g.beginPath(); g.moveTo(x0, by); for (let i = 0; i <= 60; i++) g.lineTo(lerp(x0, x1, i / 60), by - amp(i / 60) * h); g.lineTo(x1, by); g.closePath(); const q = g.createLinearGradient(0, by - h, 0, by); q.addColorStop(0, 'rgba(255,214,140,.3)'); q.addColorStop(1, 'rgba(255,214,140,.02)'); g.fillStyle = q; g.fill(); line([[x0, by], [x1, by]], E.GR, 1.5);
      for (let v = 0; v < 9; v++) { const k = (v + d) / 9, a = amp(k), x = lerp(x0, x1, k), y = by - a * h, r = 3 + a * Math.min(24, W * .045); g.strokeStyle = 'rgba(255,240,210,.35)'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(x, by); g.lineTo(x, y); g.stroke(); g.fillStyle = col; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); g.fillStyle = 'rgba(255,255,255,.35)'; g.beginPath(); g.arc(x - r * .3, y - r * .3, r * .3, 0, TAU); g.fill(); }
      text(S.dir > 0 ? '여기서 새 음이 스며들고' : '여기서 사라지고', x0, by + 24, E.LT, 13, 'left'); text(S.dir > 0 ? '여기서 사라져요' : '여기서 새 음이 스며들어요', x1, by + 24, E.LT, 13, 'right');
      text('함께 움직이는 음 아홉 개', W / 2, 30, '#ffe0a6', 15); g.fillStyle = col; g.fillRect(W / 2 - 60, 42, 120, 5); g.fillStyle = 'rgba(255,255,255,.18)'; g.fillRect(W / 2 - 60, 42, 120, 5); g.fillStyle = '#fff3d0'; g.fillRect(W / 2 - 60 + 120 * u, 38, 2.5, 13);
    }
  };

  /* ---------- 2. 끝없이 빨라지는 북: 북 위의 콩이 박마다 튄다 ---------- */
  const BEAN = ['#7c2f22', '#93402c', '#f0dfb6', '#2b221c', '#6f7f3b', '#d9a441'], beans = [], drum = { last: 0, rip: [], vib: 0, stick: null };
  for (let i = 0; i < 120; i++) { const a = R(0, TAU), r = Math.sqrt(Math.random()) * .84; beans.push({ x: Math.cos(a) * r, y: Math.sin(a) * r, z: 0, vz: 0, vx: 0, vy: 0, a: R(0, TAU), va: 0, s: R(.8, 1.25), c: BEAN[Math.floor(R(0, 5.99))] }); }
  const kick = (a, hx = 0, hy = 0, near = 0) => { for (const b of beans) { const dx = b.x - hx, dy = b.y - hy, l = Math.hypot(dx, dy) + .05, f = near ? Math.exp(-l * l / near) : 1, q = a * f * R(.45, 1.15); if (q < .06) continue; b.vz = Math.min(3.1, b.vz + q * 2.5); b.vx += (dx / l * .22 + R(-.32, .32)) * q; b.vy += (dy / l * .22 + R(-.32, .32)) * q; b.va = R(-9, 9) * q; } drum.vib = Math.min(1.4, drum.vib + a * .8); };
  const layerCol = ['#1f6f78', '#d9a441', '#c8452f', '#7a4a86'];
  const crossed = (fn) => { // 지난 프레임과 지금 사이에 지난 박을 찾는다
    const t = E.on('ris') ? E.posT() : -1; if (t < 0) { drum.last = 0; return; } const a = drum.last, b = t; drum.last = t; if (b <= a || b - a > .4) return;
    RIS.layers.forEach((k, i) => { for (const b0 of E.beats[i]) { const q = S.dir > 0 ? b0 : RIS.T - b0, m = Math.floor(b / RIS.T) * RIS.T + q; for (const w of [m, m - RIS.T]) if (w > a && w <= b) fn(i, E.risAmp(k, b0)); } });
  };
  const thump = (x, y, gain = .3) => { const r = Math.hypot(x, y), f = lerp(150, 330, clamp(r)); audio.tone({ freq: f * 1.5 * jit(.03), slideTo: f * jit(.03), type: 'sine', dur: lerp(.32, .12, r), gain, attack: .002, send: .18, pan: x * .5 }); audio.tone({ freq: f * 2.13, slideTo: f * 1.9, type: 'triangle', dur: .07, gain: gain * .3, attack: .001 }); audio.noise({ dur: .035, gain: gain * .32, freq: lerp(900, 2600, r), q: .7 }); };
  const risset = {
    geo() { const { W, H } = E; return [W / 2, H * .5, Math.min(W * .455, H * .43)]; },
    art() {
      const { W, H, dt } = E, [cx, cy, M] = this.geo(); E.paper('#2b1a12'); const bg = g.createRadialGradient(cx, cy, M * .7, cx, cy, Math.hypot(W, H) * .6); bg.addColorStop(0, '#8a5a34'); bg.addColorStop(1, '#2b1a12'); g.fillStyle = bg; g.fillRect(0, 0, W, H);
      crossed((i, a) => { kick(a * .95); if (a > .04) drum.rip.push({ x: 0, y: 0, t: 0, a, c: layerCol[i] }); });
      if (!E.on() && !reduced() && E.T > (drum.next || 1.2)) { drum.next = E.T + 1.5; kick(.34); drum.rip.push({ x: 0, y: 0, t: 0, a: .3, c: '#c8452f' }); }
      drum.vib = Math.max(0, drum.vib - dt * 4.5); const vib = reduced() ? 0 : drum.vib;
      // 테와 줄, 가죽
      g.fillStyle = 'rgba(0,0,0,.35)'; g.beginPath(); g.ellipse(cx, cy + M * .1, M * 1.06, M * 1.05, 0, 0, TAU); g.fill();
      g.fillStyle = '#7b2a22'; g.beginPath(); g.arc(cx, cy, M * 1.05, 0, TAU); g.fill(); g.strokeStyle = '#4c1713'; g.lineWidth = 2; g.stroke();
      const sk = g.createRadialGradient(cx - M * .2, cy - M * .3, M * .1, cx, cy, M); sk.addColorStop(0, '#fbf0d6'); sk.addColorStop(.7, '#ecd9b0'); sk.addColorStop(1, '#c9ab77'); g.fillStyle = sk; g.beginPath(); g.arc(cx, cy, M * .94, 0, TAU); g.fill();
      for (let i = 0; i < 28; i++) { const a = i / 28 * TAU, x = cx + Math.cos(a) * M * .995, y = cy + Math.sin(a) * M * .995; g.fillStyle = '#e4bd62'; g.beginPath(); g.arc(x, y, M * .021, 0, TAU); g.fill(); g.fillStyle = 'rgba(70,30,10,.5)'; g.beginPath(); g.arc(x + 1, y + 1.4, M * .012, 0, TAU); g.fill(); }
      // 삼색 태극
      const q = M * (.33 + vib * .012); g.save(); g.translate(cx, cy); g.rotate(-.3); g.globalAlpha = .82; ['#c23f33', '#2f5f94', '#e0ae3c'].forEach((c, i) => { g.save(); g.rotate(i * TAU / 3); g.fillStyle = c; g.beginPath(); g.arc(0, 0, q, -Math.PI / 2, -Math.PI / 2 + TAU / 3); const e = -Math.PI / 2 + TAU / 3; g.arc(Math.cos(e) * q / 2, Math.sin(e) * q / 2, q / 2, e, e + Math.PI); g.arc(0, -q / 2, q / 2, Math.PI / 2, -Math.PI / 2, true); g.fill(); g.restore(); }); g.restore(); g.globalAlpha = 1;
      g.save(); g.beginPath(); g.arc(cx, cy, M * .94, 0, TAU); g.clip();
      for (let i = drum.rip.length - 1; i >= 0; i--) { const r = drum.rip[i]; r.t += dt * 2; if (r.t >= 1) { drum.rip.splice(i, 1); continue; } g.globalAlpha = (1 - r.t) * clamp(.2 + r.a); g.strokeStyle = r.c; g.lineWidth = (2 + r.a * M * .11) * (1 - r.t) + 1; g.beginPath(); g.arc(cx + r.x * M, cy + r.y * M, M * (.12 + r.t * .85), 0, TAU); g.stroke(); } g.globalAlpha = 1; g.restore();
      if (drum.rip.length > 26) drum.rip.splice(0, drum.rip.length - 26);
      const sz = M * .043; for (const b of beans) {
        if (b.z > 0 || b.vz > 0) { b.vz -= 9.5 * dt; b.z += b.vz * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.a += b.va * dt; if (b.z <= 0) { b.z = 0; b.vz = b.vz < -.7 ? -b.vz * .3 : 0; b.vx *= .5; b.vy *= .5; b.va *= .5; } const l = Math.hypot(b.x, b.y); if (l > .86) { b.x *= .86 / l; b.y *= .86 / l; b.vx *= -.5; b.vy *= -.5; } }
        const x = cx + b.x * M, y = cy + b.y * M, z = b.z * M * .55, k = sz * b.s * (1 + b.z * .3); g.fillStyle = `rgba(60,30,12,${.34 / (1 + b.z * 3)})`; g.beginPath(); g.ellipse(x + z * .12 + 1.5, y + 2.5, k * (1 + b.z * .5), k * .8, 0, 0, TAU); g.fill();
        g.fillStyle = b.c; g.beginPath(); g.ellipse(x, y - z, k, k * .78, b.a, 0, TAU); g.fill(); g.fillStyle = 'rgba(255,255,255,.4)'; g.beginPath(); g.arc(x - k * .3, y - z - k * .28, k * .22, 0, TAU); g.fill();
      }
      const s = drum.stick; if (s) { s.t += dt * 5; if (s.t > 1) drum.stick = null; else { const l = Math.sin(clamp(s.t) * Math.PI / 2) * M * .4, hx = cx + s.x * M, hy = cy + s.y * M - l; g.save(); g.translate(hx, hy); g.rotate(.5); g.strokeStyle = '#6e4522'; g.lineCap = 'round'; g.lineWidth = M * .045; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, M * .95); g.stroke(); g.fillStyle = '#f3e4c2'; g.beginPath(); g.ellipse(0, 0, M * .075, M * .1, 0, 0, TAU); g.fill(); g.restore(); } }
    },
    knock(x, y, hard) { const [cx, cy, M] = this.geo(); let u = (x - cx) / M, v = (y - cy) / M; const l = Math.hypot(u, v); if (l > .9) { u *= .9 / l; v *= .9 / l; } kick(hard ? 1.25 : .5, u, v, hard ? .5 : .1); drum.rip.push({ x: u, y: v, t: 0, a: hard ? .9 : .4, c: '#c8452f' }); thump(u, v, hard ? .34 : .16); haptic(hard ? 12 : 5); if (hard) drum.stick = { x: u, y: v, t: 0 }; },
    hit(x, y) { this.knock(x, y, true); },
    rub(x, y, px, py) { if (Math.hypot(x - px, y - py) > 2 && gate('roll', 85)) this.knock(x, y, false); },
    xray() { // 북 네 층이 한 바퀴 돌며 자리를 물려준다
      const { W, H } = E; E.dark(); const y0 = 40, rh = (H - 84) / 4, t = E.on('ris') ? E.posT() % RIS.T : -1;
      RIS.layers.forEach((k, i) => { const y = y0 + rh * (i + .5), c = ['#5fc2c6', '#f0bf58', '#ff7f5e', '#c993d6'][i]; E.beats[i].forEach((b0) => { const b = S.dir > 0 ? b0 : RIS.T - b0, x = 14 + (W - 28) * b / RIS.T, h = E.risAmp(k, b0) * rh * .42 + .6, d = t < 0 ? 9 : Math.abs(b - t); g.globalAlpha = d < .5 ? 1 : .72; g.fillStyle = d < .06 ? '#fff' : c; g.fillRect(x - 1.1, y - h, 2.4, h * 2); }); g.globalAlpha = 1; if (t >= 0) { const tt = S.dir > 0 ? t : RIS.T - t, f = RIS.N * 2 ** k * (2 ** (tt / RIS.T) - 1) % 1, a = E.risAmp(k, tt), x = 14 + (W - 28) * t / RIS.T; g.fillStyle = c; g.beginPath(); g.arc(x, y - Math.abs(Math.sin(f * Math.PI)) * rh * .36 * (.3 + a), 3 + a * 11, 0, TAU); g.fill(); } text(['가장 느린 층', '두 배', '네 배', '가장 빠른 층'][i], 14, y - rh * .32, E.LT, 13, 'left'); });
      if (t >= 0) line([[14 + (W - 28) * t / RIS.T, 28], [14 + (W - 28) * t / RIS.T, H - 38]], '#fff3d0', 1.6); text(`한 바퀴 ${RIS.T.toFixed(1)}초, 오른쪽 끝은 왼쪽 처음과 이어져요`, W / 2, H - 15, E.LT, 13);
    }
  };

  /* ---------- 3. 빠진 파이프: 누르면 그 배음이 울리는 오르간 ---------- */
  const pipe = { glow: new Float32Array(9), puff: [], hand: new Float32Array(9) };
  const missing = {
    geo() { const { W, H } = E, n = 8, gap = Math.max(3, W * .012), bw = Math.min((W - 26 - gap * 7) / 8, 74), base = H * .88; return { n, gap, bw, x0: W / 2 - (n * bw + 7 * gap) / 2, base, ph: (h) => H * .8 * (.2 + .8 / h ** .72) }; },
    state() { const t = E.on() ? E.posT() % E.player.dur : 0, miss = E.on('miss'), tune = E.on('mtune'), second = miss && t >= MISS.d + MISS.gap; return { tune, second, on: (h) => (tune ? E.posT() % .42 < .37 && h > 2 && h < 7 : miss && (t < MISS.d || (second && t < MISS.d * 2 + MISS.gap && h > 2))) }; },
    art() {
      const { W, H, dt, T } = E, G0 = this.geo(), s = this.state(); const bg = g.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#2d2a1c'); bg.addColorStop(.55, '#55502f'); bg.addColorStop(1, '#2a2415'); g.fillStyle = bg; g.fillRect(0, 0, W, H);
      const lit = pipe.glow.reduce((a, b) => a + b, 0) / 8; g.save(); g.globalCompositeOperation = 'lighter'; for (let i = 0; i < 3; i++) { const x = W * (.2 + i * .3); g.fillStyle = `rgba(255,214,130,${.05 + lit * .09})`; g.beginPath(); g.moveTo(x, 0); g.lineTo(x + W * .1, 0); g.lineTo(x + W * .34, H); g.lineTo(x + W * .06, H); g.fill(); } g.restore();
      for (let h = 1; h <= 8; h++) {
        const x = G0.x0 + (h - 1) * (G0.bw + G0.gap), ph = G0.ph(h), top = G0.base - ph, bw = G0.bw, act = s.on(h), idle = !E.on() && !reduced() ? Math.max(0, Math.sin(T * 1.4 - h * .55)) ** 8 * .5 : 0;
        pipe.hand[h] = Math.max(0, pipe.hand[h] - dt * 2.4); const goal = Math.max(act ? 1 : 0, pipe.hand[h], idle); pipe.glow[h] = damp(pipe.glow[h], goal, act ? 26 : 9, dt); const k = pipe.glow[h];
        const off = (s.second || s.tune) && h < 3, sh = k > .3 && !reduced() ? Math.sin(T * 90 + h) * .8 : 0;
        const q = g.createLinearGradient(x, 0, x + bw, 0), dim = off ? .34 : .62 + k * .5, m = (r, a, b) => `rgb(${Math.min(255, r * dim) | 0},${Math.min(255, a * dim) | 0},${Math.min(255, b * dim) | 0})`; q.addColorStop(0, m(96, 74, 34)); q.addColorStop(.28, m(255, 236, 178)); q.addColorStop(.55, m(214, 172, 84)); q.addColorStop(1, m(86, 62, 26)); g.fillStyle = q; g.fillRect(x + sh, top, bw, ph);
        g.fillStyle = off ? '#120e07' : '#2a1d0c'; g.beginPath(); g.ellipse(x + bw / 2 + sh, top, bw / 2, bw * .13, 0, 0, TAU); g.fill();
        const my = G0.base - bw * 1.35; g.fillStyle = '#1a1208'; g.beginPath(); g.moveTo(x + bw * .2, my); g.quadraticCurveTo(x + bw * .5, my - bw * .5, x + bw * .8, my); g.lineTo(x + bw * .5, my + bw * .62); g.fill();
        if (k > .05) { g.save(); g.globalCompositeOperation = 'lighter'; const gl = g.createRadialGradient(x + bw / 2, top, 1, x + bw / 2, top, bw * 1.5); gl.addColorStop(0, `rgba(255,220,140,${k * .75})`); gl.addColorStop(1, 'rgba(255,190,90,0)'); g.fillStyle = gl; g.fillRect(x - bw, top - bw * 1.5, bw * 3, bw * 3); g.restore(); if (goal > .4 && Math.random() < dt * 9 && pipe.puff.length < 70) pipe.puff.push({ x: x + bw / 2, y: top, w: bw, t: 0, v: R(.8, 1.2), s: R(-1, 1) }); }
        if (off) { g.setLineDash([5, 6]); g.strokeStyle = 'rgba(255,232,180,.5)'; g.lineWidth = 1.5; g.strokeRect(x, top, bw, ph); g.setLineDash([]); }
      }
      for (let i = pipe.puff.length - 1; i >= 0; i--) { const p = pipe.puff[i]; p.t += dt * .8 * p.v; if (p.t >= 1) { pipe.puff.splice(i, 1); continue; } g.strokeStyle = `rgba(255,236,190,${(1 - p.t) * .6})`; g.lineWidth = 2.4 * (1 - p.t) + .6; g.beginPath(); g.ellipse(p.x + p.s * p.t * p.w * .5, p.y - 6 - p.t * H * .2, p.w * (.32 + p.t * .6), p.w * (.1 + p.t * .14), 0, 0, TAU); g.stroke(); }
      g.fillStyle = '#3c2413'; g.fillRect(0, G0.base, W, H - G0.base); g.fillStyle = '#6d4526'; g.fillRect(0, G0.base, W, 7); g.fillStyle = 'rgba(255,220,150,.14)'; g.fillRect(0, G0.base + 7, W, 2);
    },
    blow(x, dur) { const q = this.geo(), h = clamp(Math.floor((x - q.x0 + q.gap / 2) / (q.bw + q.gap)) + 1, 1, 8); if (pipe.lastH === h && dur < .4) return; pipe.lastH = h; pipe.hand[h] = 1; const f = MISS.f * h, a = .085 / (1 + h * .13) * jit(.08); audio.tone({ freq: f, dur, gain: a, attack: .03, send: .5, pan: (h - 4.5) / 9 }); audio.tone({ freq: f * 2, dur: dur * .8, gain: a * .35, attack: .025, send: .4, pan: (h - 4.5) / 9 }); audio.noise({ dur: .07, gain: .018, freq: Math.min(6000, f * 3), q: 2, send: .3 }); haptic(6); },
    hit(x) { pipe.lastH = 0; this.blow(x, .9); }, rub(x) { E.duck(); this.blow(x, .32); },
    xray() {
      const t = E.posT() % E.player.dur, second = E.on('miss') && t >= MISS.d + MISS.gap; E.dark(); const fx = E.spectrum({ lo: 150, hi: 2400, y0: 62, label: '' }), H = E.H;
      const y = 40, hz = (h) => fx(MISS.f * h); g.fillStyle = 'rgba(143,214,207,.9)'; const pul = reduced() ? 1 : .6 + .4 * Math.sin(E.T * 5); g.globalAlpha = pul; g.setLineDash([4, 4]); line([[hz(1), 62], [hz(1), H - (H < 300 ? 54 : 34)]], E.COOL, 2); g.setLineDash([]); g.beginPath(); g.arc(hz(1), 62, 7, 0, TAU); g.fill(); g.globalAlpha = 1; text('귀가 되살린 220Hz', 14, 26, E.COOL, 14, 'left');
      for (let h = 3; h < 8; h++) { const a = hz(h), b = hz(h + 1), m = (a + b) / 2; g.strokeStyle = E.HOT; g.lineWidth = 2; g.beginPath(); g.moveTo(a, y + 16); g.quadraticCurveTo(m, y - 6, b, y + 16); g.stroke(); } text('간격이 모두 220Hz', E.W - 14, 26, E.HOT, 14, 'right'); if (E.on('miss')) text(second ? '두 번째 소리: 220, 440이 없어요' : '첫 번째 소리: 모두 있어요', E.W / 2, 84, E.LT, 13);
    }
  };

  /* ---------- 4. 머릿속의 떨림: 두 귀의 물결이 머릿속에서만 만난다 ---------- */
  const bin = { ph: 0, a: 0, b: 0, hand: 0 };
  const binaural = {
    art() {
      const { W, H, dt } = E, cx = W / 2, cy = H * .5, hr = Math.min(W * .3, H * .3), play = E.on('bi'), v = reduced() ? .15 : play ? 1 : .35; bin.a += dt * 1.1 * v; bin.b += dt * (1.1 + S.diff * .062) * v; E.paper('#efe9da');
      const sp = Math.max(15, hr * .13), rings = (ex, col, ph, k) => { g.strokeStyle = col; g.lineWidth = sp * k * .46; const M = Math.hypot(W * .75, H * .5); g.beginPath(); for (let r = (ph % 1) * sp * k; r < M; r += sp * k) { if (r < 2) continue; g.moveTo(ex + r, cy); g.arc(ex, cy, r, 0, TAU); } g.stroke(); }; // 한 획으로 모아 그린다 (겹쳐 칠하기를 줄인다)
      const eL = cx - hr * 1.02, eR = cx + hr * 1.02, kR = 1 - S.diff * .006, head = () => { g.beginPath(); g.ellipse(cx, cy, hr, hr * 1.18, 0, 0, TAU); };
      const amp = play ? 1 : .55; g.save(); g.globalCompositeOperation = 'multiply'; g.globalAlpha = amp * .8;
      g.save(); g.beginPath(); g.rect(0, 0, S.mono ? W : cx, H); g.clip(); rings(eL, '#e2836c', bin.a, 1); g.restore(); g.save(); g.beginPath(); g.rect(S.mono ? 0 : cx, 0, W, H); g.clip(); rings(eR, '#7fa6d0', bin.b, kR); g.restore(); g.restore();
      // 머리 (위에서 본 모습)
      g.fillStyle = 'rgba(30,22,40,.22)'; g.beginPath(); g.ellipse(cx, cy + 8, hr * 1.06, hr * 1.24, 0, 0, TAU); g.fill();
      g.fillStyle = '#fbf6ea'; g.beginPath(); g.moveTo(cx - hr * .16, cy - hr * 1.14); g.quadraticCurveTo(cx, cy - hr * 1.5, cx + hr * .16, cy - hr * 1.14); g.fill(); head(); g.fill();
      g.save(); head(); g.clip(); g.globalCompositeOperation = 'multiply'; g.globalAlpha = play ? .95 : .6; rings(eL, '#dd5a3f', bin.a, 1); rings(eR, '#2f6fae', bin.b, kR); g.globalCompositeOperation = 'source-over';
      const beat = .5 + .5 * Math.cos((bin.b - bin.a) * TAU), gl = g.createRadialGradient(cx, cy, 2, cx, cy, hr * 1.1); gl.addColorStop(0, `rgba(255,214,110,${(play ? .75 : .25) * beat})`); gl.addColorStop(1, 'rgba(255,214,110,0)'); g.globalAlpha = 1; g.fillStyle = gl; g.fillRect(cx - hr, cy - hr * 1.2, hr * 2, hr * 2.4); g.restore();
      g.strokeStyle = '#2a2436'; g.lineWidth = 3; head(); g.stroke();
      g.lineWidth = hr * .09; g.lineCap = 'round'; g.beginPath(); g.arc(cx, cy, hr * 1.13, Math.PI * 1.02, Math.PI * 1.98); g.strokeStyle = 'rgba(42,36,54,.9)'; g.stroke();
      [[-1, '#d2523a'], [1, '#2b629c']].forEach(([s, c]) => { const x = cx + s * hr * 1.1, w = hr * .27, h = hr * .62; g.fillStyle = c; g.beginPath(); g.roundRect(x - w / 2, cy - h / 2, w, h, w * .45); g.fill(); g.strokeStyle = '#2a2436'; g.lineWidth = 2.5; g.stroke(); });
      text('왼쪽 220Hz', 12, H - 14, '#8d3421', 14, 'left'); text(`오른쪽 ${220 + S.diff}Hz`, W - 12, H - 14, '#214d7c', 14, 'right');
      bin.hand = Math.max(0, bin.hand - dt); if (bin.hand > 0) { g.globalAlpha = Math.min(1, bin.hand * 2); text(`1초에 ${S.diff}번`, cx, cy + hr * .1, '#2a2436', Math.min(30, hr * .24)); g.globalAlpha = 1; }
    },
    hit(x) { const l = x < E.W / 2; audio.tone({ freq: l ? 220 : 220 + S.diff, dur: .5, gain: .11, attack: .02, pan: l ? -1 : 1 }); },
    rub(x) { const d = Math.round(clamp(1 + x / E.W * 20, 1, 20)); bin.hand = 1; if (d !== S.diff && gate('bi', 150)) { S.diff = d; E.biPlay(true); haptic(4); } },
    xray() { const { W, H } = E, sr = audio.ctx?.sampleRate; E.dark(); if (!E.on('bi')) { text('재생하면 두 귀로 가는 파형이 보여요', W / 2, H / 2, E.LT, 15); return; } const [l, r] = E.player.data; E.wave(l, .5, 1, H * .28, H * .15, '#ff9d7c', sr); E.wave(r, .5, 1, H * .72, H * .15, '#8cbcff', sr); text(S.mono ? `섞은 소리: 1초에 ${S.diff}번 커졌다 작아져요` : '왼쪽 220Hz, 크기가 일정해요', 16, H * .06 + 8, '#ff9d7c', 14, 'left'); text(S.mono ? '두 귀에 같은 소리' : `오른쪽 ${220 + S.diff}Hz, 크기가 일정해요`, 16, H * .5 + 6, '#8cbcff', 14, 'left'); text('1초', W - 16, H - 10, '#aab5ac', 13, 'right'); }
  };

  /* ---------- 5. 오르는가, 내리는가 ---------- */
  const tri = { bloom: 0, aim: 0, fly: null };
  const orb = (x, y, r, c, k) => { g.save(); g.globalCompositeOperation = 'lighter'; const q = g.createRadialGradient(x, y, r * .3, x, y, r * (2 + k)); q.addColorStop(0, c + 'aa'); q.addColorStop(1, c + '00'); g.globalAlpha = .25 + k * .75; g.fillStyle = q; g.fillRect(x - r * 3, y - r * 3, r * 6, r * 6); g.restore(); g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); g.fillStyle = `rgba(255,255,255,${.22 + k * .4})`; g.beginPath(); g.arc(x - r * .28, y - r * .3, r * .34, 0, TAU); g.fill(); };
  const tritone = {
    art() {
      const { W, H, dt, T } = E, t = S.tri; E.paper('#26152a'); const bg = g.createRadialGradient(W / 2, H * .45, 10, W / 2, H * .45, Math.max(W, H) * .7); bg.addColorStop(0, '#5a3350'); bg.addColorStop(1, '#1d0f22'); g.fillStyle = bg; g.fillRect(0, 0, W, H);
      if (t && !t.done) { // 시험 중에는 위아래나 음이름을 암시하지 않도록 두 음을 나란히 둔다
        tri.bloom = 0; const p = E.on('tri') ? E.posT() : 9, r = Math.min(W * .13, H * .13), y = H * .5; [0, 1].forEach((i) => { const on = p < 1.02 && (p > .5 ? 1 : 0) === i, age = p - i * .5, k = on ? 1 - clamp(age / .5) * .4 : 0, x = W * (.29 + i * .42); if (age > 0 && age < 1) for (let j = 0; j < 3; j++) { const u = clamp(age * 1.1 - j * .12); if (u <= 0 || u >= 1) continue; g.strokeStyle = `rgba(255,226,190,${(1 - u) * .7})`; g.lineWidth = 3 * (1 - u) + .5; g.beginPath(); g.arc(x, y, r * (1.05 + u * 1.5), 0, TAU); g.stroke(); } orb(x, y, r * (1 + k * .14), on ? '#ffd9a0' : '#8d6a86', k); });
        const a = tri.aim, arrow = (d) => { const k = clamp(a * d), yy = H * (d > 0 ? .17 : .83), s = Math.min(W, H) * .075 * (1 + k * .5); g.save(); g.translate(W / 2, yy - d * k * 14); g.scale(1, d); g.strokeStyle = `rgba(255,226,190,${.4 + k * .6})`; g.lineWidth = 5 + k * 4; g.lineCap = g.lineJoin = 'round'; g.beginPath(); g.moveTo(-s, s * .45); g.lineTo(0, -s * .45); g.lineTo(s, s * .45); g.stroke(); g.restore(); text(d > 0 ? '올라갔다' : '내려갔다', W / 2, yy + (d > 0 ? s + 22 : -s - 12), `rgba(255,236,214,${.7 + k * .3})`, 16); }; arrow(1); arrow(-1); if (!E.touch.down) tri.aim = damp(tri.aim, 0, 6, dt);
      } else this.ring(W / 2, H * .5, Math.min(W, H) * .36, t, dt, T);
    },
    ring(cx, cy, Rr, t, dt, T) {
      if (t?.done) tri.bloom = Math.min(13, tri.bloom + dt * 9); const calm = reduced(), now = E.on('tri') && S.trial >= 0 ? S.trial : -1, second = E.posT() > .5;
      for (let p = 0; p < 12; p++) { const a = p / 12 * TAU - Math.PI / 2, x = cx + Math.cos(a) * Rr, y = cy + Math.sin(a) * Rr, q = (p + 6) % 12; let v = 0; if (t?.done && tri.bloom > p) { if (t.res[p]) v -= t.res[p]; if (t.res[q]) v += t.res[q]; } const lit = now >= 0 && (second ? (now + 6) % 12 : now) === p, idle = calm || t ? 0 : Math.max(0, Math.cos(a - T * 1.2)) ** 10, k = lit ? 1 : idle * .8, r = Rr * (t?.done ? .15 + v * .012 : .13 + k * .05); orb(x, y, Math.max(6, r), t?.done ? (v > 0 ? '#e8593f' : v < 0 ? '#3f78a8' : '#7a6072') : CHROMA[p], Math.max(k, v > 0 ? .5 : 0)); text(E.PC[p], x, y + 5, '#fff7e8', 14); }
      if (now >= 0) { const a = now / 12 * TAU - Math.PI / 2, k = clamp(E.posT() / .5) * 2 - 1, x = cx - Math.cos(a) * Rr * .7 * k, y = cy - Math.sin(a) * Rr * .7 * k; if (E.posT() < 1) orb(x, y, 7, '#ffe2b0', 1); }
      if (t?.done) { text('높게 들린 음', cx, cy - 8, '#ff9d84', 17); text('낮게 들린 음', cx, cy + 20, '#9ccbf0', 17); }
    },
    hit(x, y) { const t = S.tri; if (t && !t.done) return; const W = E.W, H = E.H, a = Math.atan2(y - H * .5, x - W / 2) + Math.PI / 2, p = mod(Math.round(a / TAU * 12), 12); S.trial = p; E.triSound(p); haptic(6); return true; },
    rub(x, y, px, py, e) { if (S.tri && !S.tri.done) tri.aim = clamp(-(y - e.y0) / 70, -1, 1); else if (gate('tri', 90)) { const a = Math.atan2(y - E.H * .5, x - E.W / 2) + Math.PI / 2, p = mod(Math.round(a / TAU * 12), 12); if (p !== tri.lastP) { tri.lastP = p; chime(p, .09); } } },
    up(e, moved) { const t = S.tri; if (!t || t.done) return false; if (moved ? Math.abs(tri.aim) > .55 : Math.abs(e.y - E.H * .5) > E.H * .16) { const d = moved ? Math.sign(tri.aim) : e.y < E.H * .5 ? 1 : -1; tri.aim = d; E.triAns(d); return true; } if (!moved) E.triAgain(); return true; },
    xray() { this.art(); }
  };

  /* ---------- 6. 기둥 뒤의 실: 답하면 기둥이 들려 올라가고 끊긴 자리가 드러난다 ---------- */
  const con = { lift: 0, dust: [], shake: 0, was: 0, pluck: 0, px: 0 };
  const cyc = CONT.on + CONT.off;
  const continuity = {
    art() {
      const { W, H, dt, T } = E, play = E.on('con'), t = play ? E.posT() : con.t0 ? (con.t0 += reduced() ? 0 : dt * .3) : (con.t0 = .1), sc = Math.max(150, W * .5), x = (s) => W * .5 + (s - t) * sc, y = (s) => H * .5 + Math.sin(s * 1.7) * H * .07; if (play) con.t0 = t;
      const lift = S.noise ? 0 : 1; con.lift = reduced() ? lift : clamp(con.lift + (lift ? dt * .9 : -dt * 1.6)); const up = con.lift * con.lift * (3 - 2 * con.lift);
      const sky = g.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, '#f6dcb0'); sky.addColorStop(.55, '#f3e6c9'); sky.addColorStop(.86, '#d8c79a'); sky.addColorStop(1, '#a98f62'); g.fillStyle = sky; g.fillRect(0, 0, W, H);
      g.fillStyle = 'rgba(255,250,232,.8)'; g.beginPath(); g.arc(W * .72, H * .24, Math.min(W, H) * .11, 0, TAU); g.fill();
      for (let j = 0; j < 2; j++) { g.fillStyle = ['rgba(120,146,122,.45)', 'rgba(75,100,80,.6)'][j]; g.beginPath(); g.moveTo(0, H); for (let i = 0; i <= 24; i++) { const u = i / 24 * W + t * sc * (.08 + j * .12); g.lineTo(i / 24 * W, H * (.76 + j * .07) - Math.sin(u * .008 + j * 2) * H * .06 - Math.sin(u * .021 + j) * H * .02); } g.lineTo(W, H); g.fill(); }
      const inN = play && mod(t, cyc) > CONT.on, k0 = Math.floor((t - .5 * W / sc) / cyc) - 1, k1 = Math.ceil((t + .5 * W / sc) / cyc) + 1; con.shake = damp(con.shake, inN && S.noise ? 1 : 0, 30, dt); con.pluck = Math.max(0, con.pluck - dt * 1.6);
      for (let k = k0; k <= k1; k++) { const a = k * cyc, pts = [], here = play && t >= a && t < a + CONT.on; for (let i = 0; i <= 26; i++) { const s = a + CONT.on * i / 26, d = Math.abs(s - t), end = Math.sin(i / 26 * Math.PI) ** .4, vb = reduced() ? 0 : ((here ? Math.exp(-d * 5) * 5 : 0) + con.pluck * 9 * Math.exp(-(((x(s) - con.px) / 90) ** 2))) * Math.sin(T * 60 + s * 40) * end; pts.push([x(s), y(s) + vb]); } if (here) line(pts, 'rgba(255,96,60,.25)', 16); g.lineCap = 'round'; line(pts, '#5c1410', 7); line(pts, here ? '#f0563a' : '#c23b2a', 4.5);
        if (up > .02) for (const [s, sg] of [[a, -1], [a + CONT.on, 1]]) for (let j = -1; j <= 1; j++) line([[x(s), y(s)], [x(s) + sg * 9 * up, y(s) + j * 6 * up + 2]], '#c23b2a', 1.6); }
      // 기둥
      for (let k = k0; k <= k1; k++) { const xa = x(k * cyc + CONT.on), w = CONT.off * sc, here = Math.abs(xa + w / 2 - W / 2) < w * .7, jx = here && !reduced() ? R(-1, 1) * con.shake * 2.2 : 0, yo = -up * H * (1.02 + mod(k, 3) * .06); g.save(); g.translate(xa + jx, yo);
        if (up > 0 && up < 1) { g.strokeStyle = '#6a5a3c'; g.lineWidth = 3; g.beginPath(); g.moveTo(w / 2, -H); g.lineTo(w / 2, 0); g.stroke(); }
        const q = g.createLinearGradient(0, 0, w, 0); q.addColorStop(0, '#6f6a55'); q.addColorStop(.3, '#f2ead3'); q.addColorStop(.62, '#cfc3a0'); q.addColorStop(1, '#5e5843'); g.fillStyle = q; g.fillRect(-1, 0, w + 2, H * .93); g.fillStyle = 'rgba(70,60,36,.25)'; for (let i = 1; i < 4; i++) g.fillRect(w * i / 4 - 1, H * .06, 2, H * .84); if (here && con.shake > .05) { g.fillStyle = `rgba(255,236,180,${con.shake * .4})`; g.fillRect(0, 0, w, H * .93); }
        g.fillStyle = '#d8cba6'; g.fillRect(-8, H * .02, w + 16, H * .035); g.fillRect(-8, H * .9, w + 16, H * .04); g.fillStyle = 'rgba(60,48,26,.35)'; g.fillRect(-8, H * .055, w + 16, 3); g.fillRect(-8, H * .94, w + 16, 4); g.restore();
        if (here && con.shake > .4 && con.dust.length < 60) con.dust.push({ x: xa + R(-6, w + 6), y: H * R(.05, .1), vx: R(-20, 20), vy: R(20, 60), t: 0, s: R(1.5, 4) }); }
      for (let i = con.dust.length - 1; i >= 0; i--) { const d = con.dust[i]; d.t += dt; d.vy += 320 * dt; d.x += d.vx * dt; d.y += d.vy * dt; if (d.t > 1.1) { con.dust.splice(i, 1); continue; } g.fillStyle = `rgba(150,132,92,${.8 * (1 - d.t / 1.1)})`; g.fillRect(d.x, d.y, d.s, d.s); }
      if (up > .5) { const gap = k0 + 1 + Math.round((t - (k0 + 1) * cyc) / cyc); for (let k = gap - 1; k <= gap + 1; k++) { const m = x(k * cyc + CONT.on + CONT.off / 2); if (m > 30 && m < W - 30) { g.globalAlpha = clamp((up - .5) * 2); text('끊긴 자리', m, y(k * cyc + CONT.on + CONT.off / 2) + 38, '#7a1f14', 14); g.globalAlpha = 1; } } }
      if (play) { const f = mod(t, cyc) < CONT.on; g.fillStyle = f ? '#fff2c8' : 'rgba(92,20,16,.5)'; g.strokeStyle = '#7a1f14'; g.lineWidth = 2; if (f || up > .5) { g.beginPath(); g.arc(W / 2, y(t), f ? 9 : 5, 0, TAU); g.fill(); g.stroke(); } }
    },
    hit(x, y) { con.pluck = 1; con.px = x; const f = 440 * 2 ** (PENTA[Math.floor(clamp(x / E.W) * 4.99)] / 12); audio.tone({ freq: f * jit(.004), type: 'triangle', dur: .7, gain: .13, cutoff: 2600, send: .35, pan: (x / E.W - .5) }); haptic(6); },
    rub(x, y, px) { if (Math.abs(x - px) > 1 && gate('pl', 110)) this.hit(x, y); },
    xray() { const { W, H } = E; E.dark(); if (!E.on('con')) { text('재생하면 실제 파형이 보여요', W / 2, H / 2, E.LT, 15); return; } const span = 2.2, t = E.posT(), sr = audio.ctx.sampleRate; E.wave(E.player.data[0], t, span, H * .52, H * .34, E.LT, sr); const x = (s) => 14 + (W - 28) * ((s - t) / span + .5); for (let k = Math.floor((t - span) / cyc); k < t / cyc + 3; k++) { const a = clamp(x(k * cyc + CONT.on), 0, W), b = clamp(x((k + 1) * cyc), 0, W); g.fillStyle = 'rgba(255,182,92,.22)'; g.fillRect(a, 34, b - a, H - 60); } text('색칠한 곳에는 가는 음이 없어요', W / 2, 24, E.HOT, 14); line([[W / 2, 34], [W / 2, H - 26]], E.COOL, 1.4); }
  };

  /* ---------- 7. 뒤바뀐 두 귀 ---------- */
  const oct = { k: 0, v: 0, r: [0, 0], n: -1 };
  const octave = {
    art() {
      const { W, H, dt, T } = E, on = E.on('oct'), n = on ? Math.floor(E.posT() / .25) : Math.floor(T / 1.1), s = n % 2; if (n !== oct.n) { oct.n = n; oct.r = [1, 1]; } const goal = s ? 1 : 0; oct.v += ((goal - oct.k) * 900 - oct.v * 34) * Math.min(dt, .02); oct.k += oct.v * Math.min(dt, .02); oct.r = oct.r.map((v) => Math.max(0, v - dt * 3)); if (reduced()) oct.k = goal;
      E.paper('#efe3c8'); const p = Math.min(W * .235, H * .3), y = H * .5; g.fillStyle = '#e2b24c'; g.fillRect(0, 0, W / 2, H); g.fillStyle = '#d9743f'; g.fillRect(W / 2, 0, W / 2, H);
      [0, 1].forEach((e) => { const cx = W * (.25 + e * .5), hi = e ? 1 - oct.k : oct.k, r = p * lerp(.98, .46, hi), rr = oct.r[e]; for (let j = 0; j < 4; j++) { g.strokeStyle = `rgba(40,24,12,${.1 + rr * .12})`; g.lineWidth = 2; g.beginPath(); g.arc(cx, y, p * (1.12 + j * .26 + (1 - rr) * .2), 0, TAU); g.stroke(); }
        g.fillStyle = 'rgba(50,25,8,.22)'; g.beginPath(); g.ellipse(cx + 5, y + p * .12, r * 1.02, r, 0, 0, TAU); g.fill(); g.fillStyle = '#1f3a44'; g.beginPath(); g.arc(cx, y, r, 0, TAU); g.fill(); g.fillStyle = hi > .5 ? '#ffe9b8' : '#3f7f86'; g.beginPath(); g.arc(cx, y, r * .62, 0, TAU); g.fill(); g.fillStyle = hi > .5 ? '#c8452f' : '#cfe3d2'; g.beginPath(); g.arc(cx, y, r * .26, 0, TAU); g.fill(); });
      text('왼쪽 귀', W * .25, H - 16, '#4b3410', 15); text('오른쪽 귀', W * .75, H - 16, '#4a1c0c', 15);
    },
    hit(x) { const e = x < E.W / 2 ? 0 : 1; oct.r[e] = 1; oct.v += e ? -9 : 9; audio.tone({ freq: e ? 800 : 400, dur: .35, gain: .12, attack: .006, pan: e ? 1 : -1 }); haptic(6); },
    rub(x) { const e = x < E.W / 2 ? 0 : 1; if (e !== oct.e && gate('oc', 90)) { oct.e = e; this.hit(x); } else if (gate('oc2', 210)) this.hit(x); },
    xray() { const { W, H } = E; E.dark(); const cols = 9, t = E.on() ? E.posT() / .25 : 0, cw = (W - 86) / cols, f = t % 1; g.save(); g.beginPath(); g.rect(66, 0, W - 80, H); g.clip(); [[0, H * .32], [1, H * .72]].forEach(([e, y]) => { for (let i = -1; i <= cols; i++) { const k = Math.floor(t) + i - 3, s = mod(k, 2), hi = e ? !s : !!s, now = E.on() && i === 3; g.fillStyle = hi ? E.HOT : E.COOL; g.globalAlpha = now ? 1 : .42; g.beginPath(); g.roundRect(70 + (i + (E.on() ? 1 - f : 0)) * cw + 2, y - (hi ? H * .13 : 0), cw - 4, H * (now ? .09 : .07), 5); g.fill(); } }); g.restore(); g.globalAlpha = 1; text('왼쪽', 12, H * .32 + 5, E.LT, 15, 'left'); text('오른쪽', 12, H * .72 + 5, E.LT, 15, 'left'); text('위 800Hz, 아래 400Hz. 두 귀는 늘 다른 음을 들어요', W / 2, H - 12, E.LT, 13); }
  };

  /* ---------- 8. 내 귀의 천장: 음이 높아질수록 떠오르는 풍선 ---------- */
  const star = rng(7), STARS = Array.from({ length: 70 }, () => [star(), star() ** 1.6 * .42, star()]), CL = Array.from({ length: 6 }, (_, i) => [star(), .4 + i * .075, .5 + star() * .8]); let balloonY = null, sway = 0;
  const ceiling = {
    fy: (f) => E.H * (.93 - .84 * (f - 2000) / 18000), yf: (y) => clamp(Math.round((2000 + (.93 - y / E.H) / .84 * 18000) / 100) * 100, 2000, 20000),
    art() {
      const { W, H, dt, T } = E, sky = g.createLinearGradient(0, 0, 0, H); [['#10162f', 0], ['#27356b', .22], ['#6f7fae', .46], ['#e6b48f', .74], ['#f4d6a4', .9], ['#a9b27a', 1]].forEach(([c, s]) => sky.addColorStop(s, c)); g.fillStyle = sky; g.fillRect(0, 0, W, H);
      for (const [u, v, k] of STARS) { g.globalAlpha = (.35 + k * .65) * clamp(1 - v / .42) * (reduced() ? 1 : .7 + .3 * Math.sin(T * 2 + k * 40)); g.fillStyle = '#fff6da'; g.fillRect(u * W, v * H, 1.3 + k * 1.5, 1.3 + k * 1.5); } g.globalAlpha = 1;
      for (const [u, v, k] of CL) { const x = mod(u * W + T * 7 * k, W + 160) - 80, y = v * H; g.fillStyle = `rgba(255,246,232,${.16 + k * .16})`; g.beginPath(); g.ellipse(x, y, 52 * k, 9 * k, 0, 0, TAU); g.ellipse(x - 20 * k, y - 7 * k, 22 * k, 10 * k, 0, 0, TAU); g.ellipse(x + 16 * k, y - 9 * k, 27 * k, 13 * k, 0, 0, TAU); g.fill(); }
      g.fillStyle = '#4a5a3a'; g.beginPath(); g.moveTo(0, H); for (let i = 0; i <= 20; i++) g.lineTo(i / 20 * W, H * .955 - Math.sin(i * .7) * H * .012); g.lineTo(W, H); g.fill();
      for (let f = 4000; f <= 20000; f += 4000) { const y = this.fy(f); line([[W - 62, y], [W - 12, y]], 'rgba(255,248,226,.55)', 1.5); text(f.toLocaleString('ko-KR'), W - 12, y - 6, 'rgba(255,248,226,.95)', 13, 'right'); }
      const gy = this.fy(S.hz); balloonY = balloonY === null || Math.abs(balloonY - gy) > H * 2 ? gy : damp(balloonY, gy, 14, dt); sway += dt; const s = clamp(Math.min(W, H) * .105, 26, 50), x = W * .44 + (reduced() ? 0 : Math.sin(sway * 1.1) * W * .03), y = balloonY;
      if (S.toneOn) { const lam = lerp(26, 5, (S.hz - 2000) / 18000); for (let j = 1; j < 9; j++) { const r = s * 1.2 + ((T * 60) % lam) + j * lam; g.strokeStyle = `rgba(255,244,214,${.6 * (1 - j / 9)})`; g.lineWidth = Math.min(3, lam * .35); g.beginPath(); g.arc(x, y, r, 0, TAU); g.stroke(); } }
      if (S.ear) { const ey = this.fy(S.ear); g.setLineDash([7, 6]); line([[12, ey], [W - 70, ey]], '#ffd38a', 2); g.setLineDash([]); g.fillStyle = '#c8452f'; g.beginPath(); g.moveTo(14, ey); g.lineTo(14, ey - 26); g.lineTo(40, ey - 18); g.lineTo(14, ey - 11); g.fill(); text(`${S.ear.toLocaleString('ko-KR')}Hz까지`, 46, ey - 10, '#ffe7bd', 15, 'left'); }
      g.save(); g.translate(x, y); g.rotate(reduced() ? 0 : Math.sin(sway * 1.3) * .05); ['#c8452f', '#f1dfb8', '#c8452f', '#f1dfb8', '#c8452f'].forEach((c, i) => { g.fillStyle = c; g.beginPath(); g.ellipse(0, -s * .1, s * (1 - i * .24), s * 1.12, 0, 0, TAU); g.fill(); }); g.strokeStyle = '#4a2a1a'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(-s * .45, s * .86); g.lineTo(-s * .2, s * 1.38); g.moveTo(s * .45, s * .86); g.lineTo(s * .2, s * 1.38); g.stroke(); g.fillStyle = '#7a4a26'; g.beginPath(); g.roundRect(-s * .25, s * 1.36, s * .5, s * .34, 4); g.fill(); g.restore();
    },
    hit(x, y) { S.sweep = null; E.tone(this.yf(y), 1.1); return true; }, rub(x, y) { const f = this.yf(y); if (f !== S.hz) E.tone(f, .5); }, up() { return true; }, xray() { this.art(); }
  };

  /* ---------- 9. 몸속 메트로놈 ---------- */
  const met = { a: 0, n: -1, mine: 0, fl: 0, rings: [] };
  const metronome = {
    art() {
      const { W, H, dt, T } = E, b = S.beat, now = performance.now(), cx = W / 2, U = Math.min(H * .92, W * 1.5), by = H / 2 + U * .5, open = b?.open; const bg = g.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, open ? '#3b1a24' : '#a5495a'); bg.addColorStop(1, open ? '#1f0d14' : '#5e2432'); g.fillStyle = bg; g.fillRect(0, 0, W, H);
      const ph = b ? (now - b.t0) / 500 : T * 1.2; let goal; if (open) goal = (S.taps.length % 2 ? 1 : -1) * .5; else goal = Math.cos(ph * Math.PI) * .56; met.a = open ? damp(met.a, goal, 11, dt) : reduced() && !b ? .3 : goal;
      const n = Math.round(ph); if (b && !open && n !== met.n && n >= 0 && n < 4) { met.n = n; met.fl = 1; met.rings.push({ x: cx + Math.sin(goal) * U * .7, y: by - Math.cos(goal) * U * .7, t: 0 }); } if (!b) met.n = -1; met.fl = Math.max(0, met.fl - dt * 5);
      g.fillStyle = 'rgba(0,0,0,.3)'; g.beginPath(); g.ellipse(cx, by - U * .015, U * .34, U * .03, 0, 0, TAU); g.fill();
      const wd = g.createLinearGradient(cx - U * .3, 0, cx + U * .3, 0); wd.addColorStop(0, '#5a2f16'); wd.addColorStop(.35, '#a8642f'); wd.addColorStop(.7, '#8a4d22'); wd.addColorStop(1, '#4a2510'); g.fillStyle = wd; g.beginPath(); g.moveTo(cx - U * .29, by - U * .02); g.lineTo(cx + U * .29, by - U * .02); g.lineTo(cx + U * .115, by - U * .86); g.quadraticCurveTo(cx, by - U * .93, cx - U * .115, by - U * .86); g.closePath(); g.fill(); g.strokeStyle = 'rgba(40,16,4,.6)'; g.lineWidth = 3; g.stroke();
      g.fillStyle = '#e9cf94'; g.beginPath(); g.moveTo(cx - U * .13, by - U * .2); g.lineTo(cx + U * .13, by - U * .2); g.lineTo(cx + U * .07, by - U * .8); g.lineTo(cx - U * .07, by - U * .8); g.closePath(); g.fill(); for (let i = 0; i < 12; i++) { const y = by - U * (.25 + i * .045), w = U * (.055 - i * .002); line([[cx - w, y], [cx - w * .3, y]], '#6b2f3d', 1.6); line([[cx + w * .3, y], [cx + w, y]], '#6b2f3d', 1.6); }
      const x = cx + Math.sin(met.a) * U * .7, y = by - U * .17 - Math.cos(met.a) * U * .68, py = by - U * .17; line([[cx, py], [x, y]], '#241a16', 6); line([[cx - 1.5, py], [x - 1.5, y]], '#cfd5d6', 2.4); g.save(); g.translate(lerp(cx, x, .7), lerp(py, y, .7)); g.rotate(met.a); g.fillStyle = open ? '#ffb65c' : '#d9a441'; g.beginPath(); g.moveTo(-U * .055, -U * .035); g.lineTo(U * .055, -U * .035); g.lineTo(U * .038, U * .04); g.lineTo(-U * .038, U * .04); g.closePath(); g.fill(); g.strokeStyle = '#5b3a12'; g.lineWidth = 2; g.stroke(); g.restore(); g.fillStyle = '#6d3a1a'; g.fillRect(cx - U * .24, by - U * .18, U * .48, U * .085); g.fillStyle = 'rgba(255,220,160,.2)'; g.fillRect(cx - U * .24, by - U * .18, U * .48, 3);
      for (let i = met.rings.length - 1; i >= 0; i--) { const r = met.rings[i]; r.t += dt * 2.6; if (r.t >= 1) { met.rings.splice(i, 1); continue; } g.strokeStyle = `rgba(255,232,190,${1 - r.t})`; g.lineWidth = 7 * (1 - r.t) + 1; g.beginPath(); g.arc(r.x, r.y, 14 + r.t * 80, 0, TAU); g.stroke(); }
      if (b) { const lab = open ? (S.taps.length ? `${8 - S.taps.length}번 더` : '이어서 여덟 번') : '들어 주세요'; text(lab, cx, 36, '#ffe7c4', 22); if (open) for (let i = 0; i < 8; i++) { g.fillStyle = i < S.taps.length ? '#ffb65c' : 'rgba(255,231,196,.3)'; g.beginPath(); g.arc(cx + (i - 3.5) * 20, 56, 5.5, 0, TAU); g.fill(); } }
    },
    hit(x, y, e) { if (S.beat?.open) { met.rings.push({ x, y, t: 0 }); E.beatTap(e?.timeStamp ?? performance.now()); return true; } audio.tone({ freq: 1100 * jit(.06), type: 'triangle', dur: .06, gain: .14, attack: .001 }); audio.noise({ dur: .02, gain: .07, freq: 2600 }); met.rings.push({ x, y, t: 0 }); return !!S.beat; },
    rub(x, y, px) { if (!S.beat && gate('mt', 130) && Math.abs(x - px) > 1) this.hit(x, y); },
    xray() { this.art(); }
  };

  /* ---------- 10. 잡음에도 색이 있다: 눈, 꽃잎, 낙엽 ---------- */
  const PAN = [{ c: ['#aebfca', '#dfe8ec'], s: [1.6, 3.4], v: 230, n: 230, p: ['#ffffff', '#f4fbff', '#e2eef4'], t: '흰 잡음' }, { c: ['#b9697a', '#efc3c0'], s: [4, 8], v: 120, n: 90, p: ['#ffe3df', '#f7b2b4', '#fff4ef'], t: '분홍 잡음' }, { c: ['#4a2f1c', '#8f6236'], s: [9, 17], v: 62, n: 40, p: ['#c98a45', '#a8622c', '#dcae5e', '#7a4522'], t: '갈색 잡음' }];
  const nz = { w: [1, 1, 1], live: 0 }; for (const p of PAN) p.g = Array.from({ length: p.n }, () => ({ x: Math.random(), y: Math.random(), s: R(...p.s), v: R(.7, 1.3), a: R(0, TAU), c: p.p[Math.floor(Math.random() * p.p.length)], k: 0, dx: 0 }));
  const noise = {
    spans() { const s = nz.w.reduce((a, b) => a + b, 0); let x = 0; return nz.w.map((w) => { const a = x; x += w / s * E.W; return [a, x]; }); },
    art() {
      const { W, H, dt } = E, act = PAN.findIndex((_, i) => E.on('nz' + i)), any = act >= 0; nz.w = nz.w.map((w, i) => damp(w, any ? (i === act ? 3.4 : .8) : 1, 7, dt)); const sp = this.spans(), tc = E.touch;
      PAN.forEach((p, i) => { const [a, b] = sp[i], w = b - a, on = i === act, q = g.createLinearGradient(0, 0, 0, H); q.addColorStop(0, p.c[0]); q.addColorStop(1, p.c[1]); g.save(); g.beginPath(); g.rect(a, 0, w, H); g.clip(); g.fillStyle = q; g.fillRect(a, 0, w, H);
        const sp2 = reduced() ? .1 : on ? 1.5 : any ? .25 : .6; for (const o of p.g) { o.y += p.v * o.v * sp2 * dt / H; o.a += dt * o.v * (i + .4) * sp2; o.x += Math.sin(o.a * 1.3) * dt * .05 * i + o.dx * dt; o.dx *= Math.exp(-dt * 2.4); o.k *= Math.exp(-dt * 3); if (o.y > 1.04) { o.y = -.05; o.x = Math.random(); } if (o.x > 1.03) o.x -= 1.05; if (o.x < -.03) o.x += 1.05; const x = a + o.x * w, y = o.y * H; if (tc.down) { const dx = x - tc.x, dy = y - tc.y, l = dx * dx + dy * dy; if (l < 5600) { const f = 1 - l / 5600; o.dx += Math.sign(dx || 1) * f * 9 * dt * (60 / Math.max(60, w * .4)); o.y += Math.sign(dy) * f * dt * .9; } }
          g.globalAlpha = on || !any ? .95 : .5; g.fillStyle = o.c; const s = o.s * (on ? 1.15 : 1); if (i === 0) { g.beginPath(); g.arc(x, y, s * .6, 0, TAU); g.fill(); } else { g.save(); g.translate(x, y); g.rotate(o.a); g.scale(1, .45 + .5 * Math.abs(Math.cos(o.a * 1.6))); g.beginPath(); if (i === 1) { g.moveTo(0, -s); g.quadraticCurveTo(s * 1.1, 0, 0, s); g.quadraticCurveTo(-s * 1.1, 0, 0, -s); } else { g.moveTo(0, -s); g.bezierCurveTo(s * .95, -s * .6, s * .7, s * .5, 0, s); g.bezierCurveTo(-s * .7, s * .5, -s * .95, -s * .6, 0, -s); } g.fill(); if (i === 2) { g.strokeStyle = 'rgba(60,30,10,.45)'; g.lineWidth = 1; g.beginPath(); g.moveTo(0, -s); g.lineTo(0, s * 1.25); g.stroke(); } g.restore(); } }
        g.globalAlpha = 1; if (i) { g.fillStyle = 'rgba(30,18,10,.4)'; g.fillRect(a, 0, 3, H); } g.restore(); g.save(); g.globalAlpha = on || !any ? 1 : .8; g.fillStyle = 'rgba(28,18,12,.62)'; const big = on || !any, tw = Math.min(w - 10, big ? 88 : 64); if (w > 40) { g.beginPath(); g.roundRect(a + w / 2 - tw / 2, H - 46, tw, 32, 16); g.fill(); text(big ? p.t : p.t.slice(0, 2), a + w / 2, H - 25, '#fff6e6', big ? 15 : 14); } g.restore(); });
    },
    hit(x) { const i = this.spans().findIndex(([a, b]) => x >= a && x < b), k = i < 0 ? 0 : i; if (!E.on('nz' + k)) E.nzPlay(k); haptic(6); return true; },
    rub(x, y, px, py) { const k = S.colour, d = Math.hypot(x - px, y - py); if (d > 1.5 && gate('nz', 90)) audio.noise({ dur: .22, gain: clamp(d / 60, .02, .11), freq: [4200, 1500, 380][k] * jit(.2), q: .6, pan: x / E.W * 1.4 - .7 }); },
    xray() { E.dark(); E.spectrum({ lo: 60, hi: 16000, col: ['#f1eee6', '#ffa79a', '#c79566'][S.colour], label: ['평평해요', '옥타브마다 3dB씩 내려가요', '옥타브마다 6dB씩 내려가요'][S.colour] }); }
  };

  return { stair, shepard, risset, missing, binaural, tritone, continuity, octave, ceiling, metronome, noise };
}
