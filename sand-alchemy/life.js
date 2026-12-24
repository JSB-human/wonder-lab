/* 어항에 깃드는 것들: 물이 고이면 금붕어, 꽃이 피면 나비, 비가 그치면 무지개. 그리고 병마다 다른 붓는 소리. */
import { audio, clamp, lerp, damp, fitCanvas, reduced } from '../lib/kit.js';
const R = (a, b) => a + Math.random() * (b - a), pick = (a) => a[(Math.random() * a.length) | 0], TAU = Math.PI * 2;
const SCALES = [['#f0702a', '#ffd9a0'], ['#fbf4e6', '#ee6a3a'], ['#f4b93c', '#fff1c4'], ['#d9422e', '#ffc7a8'], ['#4a4a5c', '#c9c4d8']];
const WINGS = ['#f7e08a', '#f3f0fa', '#f2a5b8', '#9cc4ee'];

export function dwell(cv, world) {
  const g = cv.getContext('2d'), view = fitCanvas(cv, { ctx: g, adapt: true }), fish = [], flies = [], pops = []; let census = 0, wet = [], blooms = [], bow = 0, bowT = 0;
  const { wetAt, gasAt } = world;
  function count() { // 1초에 한 번 물과 꽃이 있는 자리를 듬성듬성 센다
    const { W, H, type } = world.grid(); wet = []; blooms = []; for (let y = 6; y < H - 2; y += 3) for (let x = 3; x < W - 3; x += 3) { const i = y * W + x; if (wetAt(i) && wetAt(i - W * 4) && wetAt(i - 3) && wetAt(i + 3)) wet.push([x, y]); else if (type[i] === world.FLOWER) blooms.push([x, y]); }
    const nf = Math.min(6, Math.floor(wet.length / 26)), nb = Math.min(4, Math.ceil(blooms.length / 5));
    if (fish.length < nf) { const [x, y] = pick(wet); fish.push({ x, y, vx: R(-6, 6), vy: 0, d: Math.random() < 0.5 ? 1 : -1, c: SCALES[fish.length % 5], s: R(0.85, 1.2), z: 0, t: R(0, 9), dry: 0, turn: 0, a: 0 }); bubble(x, y); }
    if (flies.length < nb) { const q = pick(blooms); flies.push({ x: R(0, 1) < 0.5 ? -4 : W + 4, y: H * 0.3, to: q, sit: 0, c: pick(WINGS), t: R(0, 9), s: R(0.85, 1.2) }); }
    if (flies.length > nb) flies[0].go = 1;
  }
  const bubble = (x, y) => { if (pops.length < 40) pops.push({ x, y, t: 0, r: R(0.5, 1.4) }); };
  function swim(dt) {
    const { W, H, type, temp } = world.grid(), P = world.pour;
    for (let k = fish.length - 1; k >= 0; k--) {
      const f = fish[k]; f.t += dt; f.z = damp(f.z, 1, 6, dt); const cx = clamp(f.x | 0, 2, W - 3), cy = clamp(f.y | 0, 2, H - 3), i = cy * W + cx;
      if (wetAt(i)) {
        f.dry = 0; const hot = temp[i] > 55, dx = P.x - f.x, dy = P.y - f.y, r = Math.hypot(dx, dy), near = P.on && r < 60; let sp = 9 + 5 * Math.sin(f.t * 0.7 + k * 2);
        if (near && P.friendly) { f.d = Math.sign(dx) || f.d; sp = 26; f.vy = damp(f.vy, clamp(dy, -14, 14), 3, dt); } else if (near || hot) { f.d = near ? -(Math.sign(dx) || 1) : f.d; sp = 46; }
        if (hot) { f.heat = (f.heat || 0) + dt; if (f.heat > 1.6) { gone(k, f); continue; } } else f.heat = 0;
        const a = cy * W + clamp(cx + f.d * 5, 0, W - 1); if (!wetAt(a) && f.turn <= 0) { f.d *= -1; f.turn = 0.6; } f.turn -= dt;
        if (Math.random() < dt * 0.4) f.vy += R(-6, 6); if (Math.random() < dt * 0.35 && !near && f.turn <= 0) f.d *= -1; if (!wetAt(i - W * 4)) f.vy += 26 * dt; if (cy > H - 6 || !wetAt(i + W * 4)) f.vy -= 26 * dt;
        f.vx = damp(f.vx, f.d * sp, 3.4, dt); f.vy = damp(f.vy, 0, 1.4, dt); f.x += f.vx * dt; f.y += f.vy * dt; if (Math.random() < dt * 0.5) bubble(f.x + f.d * 3, f.y - 1);
      } else { f.dry += dt; const lava = temp[i] > 200; if (gasAt(i)) { f.vy += 150 * dt; f.x += f.vx * dt; f.y += f.vy * dt; if (f.x < 3 || f.x > W - 3) f.vx *= -1; } else { f.y -= 1; f.vy = -R(22, 40); f.vx = R(-24, 24); } if (lava || f.dry > 3.4) { gone(k, f); continue; } }
      f.x = clamp(f.x, 2, W - 2); f.y = clamp(f.y, 2, H - 2);
    }
    for (let k = flies.length - 1; k >= 0; k--) {
      const b = flies[k]; b.t += dt; if (b.go) { b.y -= 26 * dt; b.x += Math.sin(b.t * 5) * 20 * dt; if (b.y < -6) flies.splice(k, 1); continue; }
      const dx = b.to[0] - b.x, dy = b.to[1] - 3 - b.y, r = Math.hypot(dx, dy); if (r < 2) { b.sit += dt; if (b.sit > 2.6 && blooms.length) { b.sit = 0; b.to = pick(blooms); } } else { b.sit = 0; b.x += (dx / r * 20 + Math.sin(b.t * 7) * 16) * dt; b.y += (dy / r * 20 + Math.cos(b.t * 9) * 20) * dt; }
    }
  }
  function gone(k, f) { fish.splice(k, 1); for (let i = 0; i < 6; i++) bubble(f.x + R(-3, 3), f.y + R(-3, 3)); audio.tone({ freq: 520, slideTo: 1500, dur: 0.12, gain: 0.07, send: 0.3 }); }
  function drawFish(f, u) {
    const s = Math.max(u * 5.4, 11) * f.s * f.z, w = Math.sin(f.t * (6 + Math.abs(f.vx) * 0.4)); g.save(); g.translate(f.x * u, f.y * u); g.rotate(clamp(Math.atan2(f.vy, Math.abs(f.vx) + 14), -0.9, 0.9) * f.d); g.scale(f.d * s, s);
    g.fillStyle = f.c[1]; g.beginPath(); g.moveTo(-0.72, 0); g.quadraticCurveTo(-1.3, -0.72 + w * 0.2, -1.86, -0.6 + w * 0.42); g.quadraticCurveTo(-1.5, w * 0.24, -1.86, 0.6 + w * 0.42); g.quadraticCurveTo(-1.3, 0.72 + w * 0.2, -0.72, 0); g.fill(); g.beginPath(); g.moveTo(-0.3, -0.42); g.quadraticCurveTo(-0.1, -1.04, 0.36, -0.44); g.fill();
    const q = g.createLinearGradient(0, -0.6, 0, 0.6); q.addColorStop(0, f.c[0]); q.addColorStop(0.62, f.c[0]); q.addColorStop(1, f.c[1]); g.fillStyle = q; g.beginPath(); g.moveTo(1, 0); g.bezierCurveTo(0.7, -0.66, -0.4, -0.74, -0.86, 0); g.bezierCurveTo(-0.4, 0.74, 0.7, 0.66, 1, 0); g.fill();
    g.fillStyle = 'rgba(255,255,255,.4)'; g.beginPath(); g.ellipse(0.12, -0.28, 0.44, 0.09, -0.1, 0, TAU); g.fill(); g.fillStyle = f.c[1]; g.beginPath(); g.ellipse(0.06, 0.2, 0.24, 0.12, 0.7 + w * 0.4, 0, TAU); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(0.6, -0.1, 0.19, 0, TAU); g.fill(); g.fillStyle = '#1b1512'; g.beginPath(); g.arc(0.65, -0.1, 0.11, 0, TAU); g.fill(); g.restore();
  }
  function drawFly(b, u) { const s = Math.max(u * 3.6, 8) * b.s, f = b.sit ? 0.35 + 0.6 * Math.abs(Math.sin(b.t * 2)) : Math.abs(Math.sin(b.t * 17)); g.save(); g.translate(b.x * u, b.y * u); g.rotate(Math.sin(b.t * 3) * 0.2); for (const m of [-1, 1]) { g.save(); g.scale(m * Math.max(0.16, f), 1); g.fillStyle = b.c; g.strokeStyle = 'rgba(60,34,20,.75)'; g.lineWidth = 1; g.beginPath(); g.ellipse(s * 0.58, -s * 0.36, s * 0.62, s * 0.48, -0.5, 0, TAU); g.fill(); g.stroke(); g.beginPath(); g.ellipse(s * 0.44, s * 0.38, s * 0.42, s * 0.36, 0.5, 0, TAU); g.fill(); g.stroke(); g.restore(); } g.fillStyle = '#3a2416'; g.beginPath(); g.ellipse(0, 0, s * 0.11, s * 0.52, 0, 0, TAU); g.fill(); g.restore(); }
  return {
    fish, flies, get bow() { return bow; },
    rainbow(sec) { bowT = sec; }, clear() { for (let k = fish.length - 1; k >= 0; k--) gone(k, fish[k]); for (const b of flies) b.go = 1; },
    scare(x, y, r) { for (const f of fish) { const d = Math.hypot(f.x - x, f.y - y); if (d < r) { f.vy -= 46 * (1 - d / r); f.d = Math.sign(f.x - x) || f.d; f.vx = f.d * 60; } } for (const b of flies) if (blooms.length && Math.hypot(b.x - x, b.y - y) < r) { b.to = pick(blooms); b.sit = 0; b.y -= 6; } },
    draw(t, dt, night) {
      const { W, H } = world.grid(), u = view.w / W; if ((census -= dt) < 0) { census = 0.7; count(); } if (!reduced()) swim(dt); g.clearRect(0, 0, view.w, view.h);
      bowT = Math.max(0, bowT - dt); bow = damp(bow, bowT > 0 ? 1 : 0, bowT > 0 ? 1.4 : 0.9, dt);
      if (bow > 0.01) { const r0 = Math.min(view.w * 0.4, view.h * 0.56), bw = Math.max(4, r0 * 0.05), cx = view.w * 0.5, cy = view.h * 0.74, e = clamp(bow * 1.3); g.save(); g.globalAlpha = 0.62 * bow; g.lineWidth = bw + 0.7; ['#e0533f', '#ee9440', '#f4d058', '#7bbb68', '#5aa3c6', '#5468ae', '#9462a6'].forEach((c, i) => { g.strokeStyle = c; g.beginPath(); g.arc(cx, cy, r0 + bw * (6 - i), Math.PI, Math.PI * (1 + e)); g.stroke(); }); g.restore(); }
      g.save(); g.globalAlpha = lerp(0.94, 0.6, night); for (const f of fish) drawFish(f, u); g.globalAlpha = 1; for (const b of flies) drawFly(b, u); g.restore();
      for (let k = pops.length - 1; k >= 0; k--) { const p = pops[k]; p.t += dt; p.y -= 13 * dt; const i = clamp(p.y | 0, 0, H - 1) * W + clamp(p.x | 0, 0, W - 1); if (p.t > 2.4 || (p.t > 0.3 && !wetAt(i))) { pops.splice(k, 1); continue; } g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = 1.2; g.beginPath(); g.arc((p.x + Math.sin(p.t * 5) * 0.7) * u, p.y * u, Math.max(1.6, p.r * u), 0, TAU); g.stroke(); }
    }
  };
}

/* ---------- 붓는 소리: 병마다 다르다 ---------- */
const PENTA = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.7];
const T = (o) => audio.tone(o), Z = (o) => audio.noise(o);
/** n은 이어서 부은 횟수. 물은 차오르듯 조금씩 높아진다. */
export function pourSound(name, pan, n) {
  const f = pick(PENTA) * R(0.99, 1.01), p = { pan };
  switch (name) {
    case '모래': Z({ dur: 0.12, gain: 0.07, freq: R(3600, 5200), q: 0.5, ...p }); Z({ dur: 0.03, gain: 0.03, band: 'highpass', freq: 7000, ...p }); break;
    case '흙': Z({ dur: 0.13, gain: 0.13, band: 'lowpass', freq: R(500, 900), ...p }); break;
    case '물': { const k = 380 + Math.min(420, n * 9) + R(-60, 60); T({ freq: k, slideTo: k * 1.9, dur: 0.075, gain: 0.075, ...p }); Z({ dur: 0.12, gain: 0.05, freq: 900, slideTo: 1700, q: 1.4, ...p }); break; }
    case '소금': Z({ dur: 0.07, gain: 0.05, band: 'highpass', freq: 6800, ...p }); T({ freq: f * 4, dur: 0.05, gain: 0.018, ...p }); break;
    case '씨앗': T({ freq: f, type: 'triangle', dur: 0.2, gain: 0.09, attack: 0.002, send: 0.25, ...p }); T({ freq: f * 4, dur: 0.04, gain: 0.03, ...p }); break;
    case '나무': T({ freq: R(260, 360), slideTo: 190, type: 'triangle', dur: 0.07, gain: 0.15, ...p }); Z({ dur: 0.02, gain: 0.06, freq: 1300, ...p }); break;
    case '돌': T({ freq: R(120, 180), slideTo: 80, type: 'triangle', dur: 0.09, gain: 0.2, ...p }); Z({ dur: 0.05, gain: 0.09, band: 'lowpass', freq: 1200, ...p }); break;
    case '쇠': for (const [q, a] of [[1, 0.06], [2.76, 0.04], [5.4, 0.02]]) T({ freq: f * 0.8 * q, dur: 0.32, gain: a, attack: 0.001, send: 0.2, ...p }); break;
    case '유리': T({ freq: f * 2, dur: 0.4, gain: 0.05, attack: 0.002, send: 0.4, ...p }); T({ freq: f * 5.1, dur: 0.12, gain: 0.02, ...p }); break;
    case '얼음': T({ freq: f * 3, slideTo: f * 2.9, dur: 0.12, gain: 0.05, attack: 0.001, send: 0.35, ...p }); Z({ dur: 0.02, gain: 0.05, band: 'highpass', freq: 5200, ...p }); break;
    case '불': Z({ dur: 0.22, gain: 0.13, freq: 300, slideTo: R(900, 1500), q: 0.8, ...p }); break;
    case '용암': T({ freq: R(70, 110), slideTo: R(150, 200), dur: 0.14, gain: 0.2, ...p }); Z({ dur: 0.16, gain: 0.09, band: 'lowpass', freq: 420, ...p }); break;
    case '기름': T({ freq: R(210, 270), slideTo: 390, dur: 0.13, gain: 0.09, ...p }); break;
    case '화약': Z({ dur: 0.06, gain: 0.1, freq: R(1800, 2600), q: 0.9, ...p }); T({ freq: R(170, 210), slideTo: 120, type: 'triangle', dur: 0.04, gain: 0.07, ...p }); break;
    case '산': for (const at of [0, 0.04]) T({ freq: R(700, 1100), slideTo: 1700, at: audio.now + at, dur: 0.04, gain: 0.05, ...p }); break;
    case '재': Z({ dur: 0.16, gain: 0.07, freq: 900, q: 0.4, ...p }); break;
    default: Z({ dur: 0.12, gain: 0.07, freq: 900, slideTo: 3200, ...p });
  }
}
