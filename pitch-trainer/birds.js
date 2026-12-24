/* 전깃줄 오선지: 줄 다섯 가닥에 음표 새가 앉는다. 높이는 실제 오선보 그대로다. 그림만 맡고 소리와 채점은 app.js가 한다. */
import { clamp, lerp, damp, rng, reduced, fitCanvas } from '../lib/kit.js';

const TAU = Math.PI * 2, INK = '#22304a';
const STEP = [0, 0, 1, 1, 2, 3, 3, 4, 4, 5, 5, 6], NAT = [0, 2, 4, 5, 7, 9, 11];
/** 가온다가 -2, 맨 아랫줄(미)이 0인 자리 번호. 줄은 짝수, 칸은 홀수 */
export const stepOf = (m) => STEP[m % 12] + 7 * (Math.floor(m / 12) - 5) - 2;
export const pitchAt = (st) => 60 + 12 * Math.floor((st + 2) / 7) + NAT[((st + 2) % 7 + 7) % 7];
const isSharp = (m) => [1, 3, 6, 8, 10].includes(m % 12);
/** 음마다 새 빛깔: 도 빨강, 레 주황, 미 노랑, 파 풀빛, 솔 청록, 라 파랑, 시 보라. 반음은 아래 음과 같은 빛깔에 ♯을 단다 */
const HUE = [['#e4553f', '#ffd3bd'], ['#f08b3a', '#ffe3bb'], ['#f3bf32', '#fff2c4'], ['#7cb04a', '#e3f1bf'], ['#2f9f97', '#c5ece2'], ['#4a78c8', '#cfe0fb'], ['#8c5cb4', '#e9d8f6']];
export const colorOf = (m) => HUE[STEP[m % 12]][0];
const CLEF = [[0.1, -0.55], [-0.52, -0.2], [-0.4, 0.5], [0.2, 0.82], [0.95, 0.35], [0.95, -0.55], [0.15, -1.02], [-0.9, -0.72], [-1.32, 0.2], [-0.88, 1.35], [0.05, 2.4], [0.72, 3.5], [0.6, 4.55], [0.22, 4.85], [-0.2, 4.1], [-0.1, 2.6], [0.24, 0], [0.55, -1.9], [0.32, -2.75], [-0.3, -2.85], [-0.62, -2.4]], CW = [0.1, 0.16, 0.2, 0.24, 0.34, 0.34, 0.2, 0.14, 0.2, 0.3, 0.34, 0.24, 0.16, 0.12, 0.14, 0.14, 0.14, 0.14, 0.12, 0.12, 0.16];
/* 아침, 낮, 노을, 저녁. 연습 열 번이 하루다 */
const SKY = [
  [0, [120, 184, 214], [205, 230, 226], [255, 232, 196], [255, 250, 226], [122, 160, 140], [78, 122, 112]],
  [0.5, [92, 172, 218], [186, 224, 236], [250, 244, 216], [255, 252, 232], [118, 168, 124], [70, 126, 104]],
  [0.86, [96, 96, 168], [240, 144, 116], [255, 208, 128], [255, 226, 150], [120, 96, 122], [74, 62, 96]],
  [1, [58, 62, 128], [214, 108, 118], [255, 184, 108], [255, 214, 130], [92, 72, 112], [54, 46, 84]]
];
const mix = (t) => { let i = 0; while (i < SKY.length - 2 && t > SKY[i + 1][0]) i++; const a = SKY[i], b = SKY[i + 1], k = clamp((t - a[0]) / (b[0] - a[0])); return a.slice(1).map((c, j) => `rgb(${c.map((v, q) => lerp(v, b[j + 1][q], k) | 0)})`); };

export function makeSky(cv, boxes) {
  const g = cv.getContext('2d'); let B = null, t = 0, day = 0, dayTo = 0, glow = 0, hop = 0, flockN = [], hillA, hillB, house;
  const birds = [], bits = [], rings = [], amp = [0, 0, 0, 0, 0], ref = { on: false, sing: 0, h: 0, v: 0 }, cloud = { on: 0, to: 0, slot: 0, wob: 0, wide: 0, rain: 0 };
  const view = fitCanvas(cv, { ctx: g, adapt: true, onResize: () => queueMicrotask(layout) });
  function layout() {
    const { hole, floor, high } = boxes(), W = view.w; if (!W) return;
    const s = clamp(Math.min(hole.h / (high ? 9.4 : 7.5), (hole.w - 8) / 12.9), 9, 46), wd = Math.min(hole.w, s * 21), x0 = hole.x + (hole.w - wd) / 2 + 4, spare = Math.max(0, hole.h - s * (high ? 9.4 : 7.5));
    B = { s, x0, x1: x0 + wd - 8, y0: hole.y + hole.h - s * 1.9 - spare * 0.4, W, floor, l: x0 + s * 3, hole }; B.gap = (B.x1 - B.l - s * 0.3) / 10.8;
    const r = rng(11), ridge = (h, n, a) => { const p = new Path2D(); p.moveTo(-10, floor + 40); for (let i = 0; i <= n; i++) { const x = i / n * (W + 20) - 10; p.lineTo(x, floor - h - Math.sin(i * 0.9 + a) * h * 0.3 - Math.sin(i * 0.37 + a * 2) * h * 0.34); } p.lineTo(W + 10, floor + 40); p.closePath(); return p; };
    const H = clamp(floor * 0.17, 34, 130); hillA = ridge(H * 1.5, 44, 1); hillB = ridge(H * 0.95, 40, 4.4);
    house = []; for (let x = -10; x < W + 20;) { const w = 34 + r() * 40, h = H * (0.42 + r() * 0.42); house.push({ x, w, h, k: r(), win: r() > 0.35, tank: r() > 0.7 }); x += w + r() * 5; }
  }
  const wireY = (i, x) => { const u = clamp((x - B.x0) / (B.x1 - B.x0)), k = clamp(i, 0, 4), f = Math.floor(k), a = lerp(amp[f], amp[Math.min(4, f + 1)], k - f); return B.y0 - i * B.s + Math.sin(u * Math.PI) * B.s * 0.22 + (reduced() ? 0 : Math.sin(u * Math.PI) * Math.sin(t * 46 + i) * a * B.s * 0.2); };
  const noteY = (st, x) => wireY(st / 2, x), slotX = (i) => B.l + (i + 0.7) * B.gap;
  const pluck = (st, k = 1) => { const i = Math.round(clamp(st / 2, 0, 4)); amp[i] = Math.max(amp[i], k); if (i) amp[i - 1] = Math.max(amp[i - 1], k * 0.4); if (i < 4) amp[i + 1] = Math.max(amp[i + 1], k * 0.4); };

  /* ---------- 새 ---------- */
  function perch(m, slot, { from, grey = false, no = false, delay = 0, name = '', chord = false } = {}) {
    const st = stepOf(m), W = view.w, b = { m, st, slot, grey, no, name, chord, t: -delay, T: reduced() ? 0.01 : 0.34 + Math.random() * 0.1, sing: 0, h: 0, v: 0, q: 0, blink: Math.random() * 4, from: from || { x: slot < 5 ? -40 : W + 40, y: B.hole.y + Math.random() * B.hole.h * 0.5 }, landed: false, gone: 0 };
    birds.push(b); return b;
  }
  const leave = (b, k = 0) => { if (b.gone) return; b.gone = 0.001; b.wait = k; b.vx = 120 + Math.random() * 160; b.vy = -160 - Math.random() * 120; };
  const at = (b) => { const x = slotX(b.slot), y = noteY(b.st, x); if (b.gone > 0 && b.lx != null) return [b.lx, b.ly]; const p = clamp(b.t / b.T), e = 1 - (1 - p) ** 3; return [lerp(b.from.x, x, e), lerp(b.from.y, y, e) - Math.sin(p * Math.PI) * B.s * 1.1 - b.h]; };
  function sing(b, k = 1) { b.sing = k; b.v = Math.max(b.v, B.s * 5.2 * Math.sqrt(k)); b.say = 1; pluck(b.st, 0.8 * k); if (b.t >= 0) { const [x, y] = at(b); notes(x - B.s * 0.8, y - B.s * 0.5, 2 + Math.round(k * 2), HUE[STEP[b.m % 12]][0]); } }
  const notes = (x, y, n, c) => { if (reduced()) return; for (let i = 0; i < n; i++) bits.push({ k: 0, x, y, vx: -30 - Math.random() * 70, vy: -40 - Math.random() * 70, t: 0, L: 0.7 + Math.random() * 0.5, c, a: Math.random() * 6, r: B.s * (0.13 + Math.random() * 0.08) }); };
  const feathers = (x, y, n, c, p = 1) => { if (reduced()) return; for (let i = 0; i < n && bits.length < 260; i++) { const a = Math.random() * TAU, v = (60 + Math.random() * 230) * p; bits.push({ k: 1, x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 90 * p, t: 0, L: 1.2 + Math.random() * 1.3, c: Math.random() < 0.3 ? '#fff6df' : c, a: Math.random() * 6, r: B.s * (0.26 + Math.random() * 0.2) }); } };
  const puffs = (x, y, n, dark) => { for (let i = 0; i < (reduced() ? 4 : n); i++) { const a = Math.random() * TAU, v = 40 + Math.random() * 190; bits.push({ k: 2, x: x + Math.cos(a) * B.s, y: y + Math.sin(a) * B.s * 0.6, vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.7, t: 0, L: 0.4 + Math.random() * 0.4, c: dark ? '#c9d2dc' : '#ffffff', a: 0, r: B.s * (0.45 + Math.random() * 0.55) }); } };

  function drawBird(b, x, y, r, { fly = 0, sing: sg = 0, grey = false, no = false, bow = false, look = 0, happy = false } = {}) {
    const [c0, c1] = grey ? ['#94a0ad', '#d8dee4'] : HUE[STEP[b.m % 12]], open = sg > 0.05 ? 0.35 + 0.65 * Math.abs(Math.sin(t * 17)) * Math.min(1, sg * 2) : 0;
    g.save(); g.translate(x, y); const sq = clamp(1 - b.q * 0.35, 0.6, 1.3); g.scale(r / 10 / Math.sqrt(sq), r / 10 * sq); g.rotate(fly ? -0.12 : -0.1 + Math.sin(t * 2 + b.blink) * 0.03 - sg * 0.12);
    g.lineJoin = g.lineCap = 'round'; g.strokeStyle = INK; g.lineWidth = 1.5;
    // 꼬리깃이 음표의 기둥
    g.save(); g.translate(8.6, -1.5); g.rotate(fly ? 0.9 : 0.05 + Math.sin(t * 3 + b.blink) * 0.035 + b.q * 0.3); g.lineWidth = 2.5; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -40); g.stroke(); g.fillStyle = c0; g.lineWidth = 1.3; g.beginPath(); g.moveTo(0, -46); g.quadraticCurveTo(5.4, -40, 0, -30); g.quadraticCurveTo(-5.4, -40, 0, -46); g.fill(); g.stroke(); g.restore();
    if (!fly && b.st % 2) { g.lineWidth = 1.5; for (const s of [-2.6, 2.6]) { g.beginPath(); g.moveTo(s, 7); g.lineTo(s, 10.4); g.stroke(); } }
    g.lineWidth = 1.5; g.fillStyle = c0; g.beginPath(); g.ellipse(0, 0, 10.8, 9.4, 0, 0, TAU); g.fill(); g.stroke();
    g.fillStyle = c1; g.beginPath(); g.ellipse(-3, 3.6, 6.4, 4.6, 0.2, 0, TAU); g.fill();
    // 날개
    g.fillStyle = c0; const f = fly ? Math.sin(t * 34 + b.blink) : happy ? Math.sin(t * 22) * 0.7 : 0; g.save(); g.translate(2.6, 0.4); g.rotate(fly || happy ? -0.5 - f * 0.95 : 0.35 + sg * 0.3); g.beginPath(); g.ellipse(4, 0, fly || happy ? 9 : 6.2, 3.7, 0, 0, TAU); g.fill(); g.stroke(); g.restore();
    // 부리
    g.fillStyle = '#f7a62b'; g.beginPath(); g.moveTo(-9.6, -3.4); g.lineTo(-15.6, -2.4 - open * 3.6); g.lineTo(-10, 0.4); g.closePath(); g.fill(); g.stroke(); if (open) { g.beginPath(); g.moveTo(-10, -0.2); g.lineTo(-14.6, 1.6 + open * 3); g.lineTo(-9.4, 2.6); g.closePath(); g.fill(); g.stroke(); }
    // 눈
    const ex = -5, ey = -4; if (grey) { g.beginPath(); g.arc(ex, ey - 0.6, 1.9, 0.15 * Math.PI, 0.85 * Math.PI); g.stroke(); } else if (sg > 0.25 || happy) { g.lineWidth = 1.7; g.beginPath(); g.arc(ex, ey + 1, 2, 1.12 * Math.PI, 1.88 * Math.PI); g.stroke(); } else { const bl = (t + b.blink) % 4 < 0.13 ? 0.15 : 1; g.fillStyle = '#fff'; g.beginPath(); g.ellipse(ex, ey, 3, 3 * bl, 0, 0, TAU); g.fill(); g.lineWidth = 1.1; g.stroke(); g.fillStyle = INK; g.beginPath(); g.ellipse(ex - 0.6 + look, ey + 0.2, 1.6, 1.6 * bl, 0, 0, TAU); g.fill(); }
    if (bow) { g.fillStyle = INK; g.lineWidth = 1; g.beginPath(); g.moveTo(-8, 6); g.lineTo(-13, 3.4); g.lineTo(-12.4, 9); g.closePath(); g.moveTo(-8, 6); g.lineTo(-3, 4); g.lineTo(-3.6, 9.4); g.closePath(); g.fill(); g.beginPath(); g.arc(-8, 6.2, 1.5, 0, TAU); g.fill(); }
    g.restore();
    if (no) { g.strokeStyle = '#c23a2c'; g.lineWidth = 3; g.beginPath(); const q = r * 0.5; g.moveTo(x - q, y - r * 1.9 - q); g.lineTo(x + q, y - r * 1.9 + q); g.moveTo(x + q, y - r * 1.9 - q); g.lineTo(x - q, y - r * 1.9 + q); g.stroke(); }
  }
  /** 덧줄은 줄에 매단 그네다 */
  function swing(st, x, r) {
    g.strokeStyle = INK; const put = (l, up) => { const y = noteY(l, x), y1 = noteY(up, x); g.lineWidth = 1; g.globalAlpha = 0.6; g.beginPath(); g.moveTo(x - r * 1.25, y1); g.lineTo(x - r * 1.35, y); g.moveTo(x + r * 1.25, y1); g.lineTo(x + r * 1.35, y); g.stroke(); g.globalAlpha = 1; g.lineWidth = 2.2; g.beginPath(); g.moveTo(x - r * 1.7, y); g.lineTo(x + r * 1.7, y); g.stroke(); };
    for (let l = -2; l >= st; l -= 2) put(l, l + 2); for (let l = 10; l <= st; l += 2) put(l, l - 2);
  }
  function tag(x, y, text, k, c) { const f = clamp(B.s * 0.6, 14, 22); g.globalAlpha = clamp(k * 3); g.font = `800 ${f}px "Nanum Myeongjo", serif`; const w = g.measureText(text).width + f * 0.9, h = f * 1.55, X = clamp(x, w / 2 + 4, view.w - w / 2 - 4); g.fillStyle = '#fffaf0'; g.strokeStyle = c; g.lineWidth = 2; g.beginPath(); g.roundRect(X - w / 2, y - h, w, h, h / 2); g.fill(); g.stroke(); g.fillStyle = INK; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, X, y - h / 2 + 1); g.globalAlpha = 1; }

  function drawCloud(dt) {
    const c = cloud; c.on = damp(c.on, c.to, c.to ? 9 : 16, dt); if (c.on < 0.02) return; const s = B.s, x = slotX(c.slot), y = noteY(3.6, x) + (reduced() ? 0 : Math.sin(t * 1.7) * s * 0.12), k = c.on * (1 + c.wob * 0.16 * Math.sin(t * 24)), w = s * (c.wide ? 2.1 : 1.75) * k;
    g.save(); g.translate(x, y); g.rotate(Math.sin(t * 24) * c.wob * 0.06); const L = [[-0.72, 0.12, 0.5], [0.72, 0.12, 0.5], [-0.3, -0.36, 0.56], [0.34, -0.3, 0.52], [0, 0.24, 0.62]];
    g.fillStyle = INK; for (const [a, b, r] of L) { g.beginPath(); g.arc(a * w, b * w, r * w + 2, 0, TAU); g.fill(); } g.fillStyle = '#fffdf5'; for (const [a, b, r] of L) { g.beginPath(); g.arc(a * w, b * w, r * w, 0, TAU); g.fill(); } g.fillStyle = 'rgba(120,170,200,.22)'; g.beginPath(); g.ellipse(0, w * 0.52, w * 0.95, w * 0.26, 0, 0, TAU); g.fill();
    g.fillStyle = INK; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `800 ${w * 1.02}px "Nanum Myeongjo", serif`; g.fillText('?', 0, w * 0.02); g.restore();
  }

  function draw(dt) {
    if (!B) return; t += dt; day = damp(day, dayTo, 1.6, dt); glow = Math.max(0, glow - dt * 0.35); const C = mix(day), { s, x0, x1, W, floor } = B, calm = reduced();
    let q = g.createLinearGradient(0, 0, 0, floor); q.addColorStop(0, C[0]); q.addColorStop(0.62, C[1]); q.addColorStop(1, C[2]); g.fillStyle = q; g.fillRect(0, 0, W, floor + 4);
    const sx = lerp(W * 0.86, W * 0.6, day), sy = lerp(floor * 0.33, floor * 0.74, day ** 2), sr = clamp(W * 0.07, 26, 74) * (1 + day * 0.7); q = g.createRadialGradient(sx, sy, sr * 0.5, sx, sy, sr * 5.5); q.addColorStop(0, C[3].replace(')', ',.85)').replace('rgb', 'rgba')); q.addColorStop(1, C[3].replace(')', ',0)').replace('rgb', 'rgba')); g.fillStyle = q; g.fillRect(0, 0, W, floor); g.fillStyle = C[3]; g.beginPath(); g.arc(sx, sy, sr, 0, TAU); g.fill();
    // 흐르는 구름
    g.fillStyle = '#fff'; for (let i = 0; i < 4; i++) { const cx = ((i * 0.31 * W + (calm ? 0 : t * (5 + i * 2.2))) % (W + 200)) - 100, cy = floor * (0.09 + i * 0.13), r = 15 + i * 5; g.globalAlpha = 0.4; for (const [a, b, k] of [[-1.3, 0.1, 0.7], [0, -0.2, 1], [1.2, 0.1, 0.75], [2.1, 0.25, 0.45]]) { g.beginPath(); g.ellipse(cx + a * r, cy + b * r, r * k * 1.35, r * k * 0.72, 0, 0, TAU); g.fill(); } } g.globalAlpha = 1;
    if (day > 0.9) { g.fillStyle = '#fff6d8'; const r = rng(4); for (let i = 0; i < 46; i++) { const a = r() * W, b = r() * floor * 0.5; g.globalAlpha = (day - 0.9) * 10 * (0.35 + 0.65 * Math.abs(Math.sin(t * 1.4 + i))) * 0.8; g.beginPath(); g.arc(a, b, 0.7 + r() * 1.1, 0, TAU); g.fill(); } g.globalAlpha = 1; }
    // 멀리 지나가는 무리
    for (const f of flockN) { f.t += dt; g.strokeStyle = INK; g.globalAlpha = 0.55; g.lineWidth = 2; for (let i = 0; i < f.n; i++) { const a = -60 + f.t * 150 - Math.ceil(i / 2) * 19, b = f.y + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 9 + Math.sin(f.t * 3 + i) * 3, w = Math.sin(t * 12 + i) * 4; g.beginPath(); g.moveTo(a - 7, b - w); g.quadraticCurveTo(a - 3, b - 3, a, b); g.quadraticCurveTo(a + 3, b - 3, a + 7, b - w); g.stroke(); } g.globalAlpha = 1; } flockN = flockN.filter((f) => f.t * 150 < W + 260);
    g.fillStyle = C[4]; g.globalAlpha = 0.6; g.fill(hillA); g.globalAlpha = 1; g.fillStyle = C[4]; g.fill(hillB);
    g.fillStyle = C[5]; for (const h of house) { const y = floor - h.h; g.beginPath(); if (h.k > 0.45) { g.moveTo(h.x - 4, y + 10); g.quadraticCurveTo(h.x + h.w * 0.25, y + 5, h.x + h.w / 2, y - 6); g.quadraticCurveTo(h.x + h.w * 0.75, y + 5, h.x + h.w + 4, y + 10); } else { g.moveTo(h.x, y); g.lineTo(h.x + h.w, y); } g.lineTo(h.x + h.w, floor + 4); g.lineTo(h.x, floor + 4); g.fill(); if (h.tank && h.k <= 0.45) g.fillRect(h.x + h.w * 0.6, y - 11, 13, 12); } if (day > 0.6) { g.fillStyle = '#ffd879'; g.globalAlpha = clamp((day - 0.6) * 3); for (const h of house) if (h.win) g.fillRect(h.x + h.w * 0.3, floor - h.h * 0.62, 7, 8); g.globalAlpha = 1; }

    // 전봇대와 높은음자리표
    const pole = (x, w) => { g.fillStyle = '#4a3a3c'; g.fillRect(x - w / 2, B.y0 - 5.4 * s, w, floor - B.y0 + 5.4 * s + 4); g.fillStyle = 'rgba(255,240,210,.16)'; g.fillRect(x - w / 2, B.y0 - 5.4 * s, w * 0.3, floor); for (let i = 0; i < 5; i++) { g.fillStyle = '#4a3a3c'; g.fillRect(x - w * 1.1, B.y0 - i * s - 2, w * 2.2, 4); g.fillStyle = '#f2ead8'; g.beginPath(); g.arc(x, B.y0 - i * s, Math.max(3, w * 0.36), 0, TAU); g.fill(); } }, pw = clamp(s * 0.36, 7, 15);
    pole(x0 + 2, pw); pole(x1 - 2, pw);
    for (let i = 0; i < 5; i++) { if (amp[i] > 0.004) amp[i] *= Math.exp(-3.2 * dt); g.beginPath(); for (let k = 0; k <= 26; k++) { const x = lerp(x0, x1, k / 26); k ? g.lineTo(x, wireY(i, x)) : g.moveTo(x, wireY(i, x)); } if (glow > 0.01) { g.strokeStyle = `rgba(255,226,130,${clamp(glow) * 0.75})`; g.lineWidth = 7; g.stroke(); } g.strokeStyle = INK; g.lineWidth = clamp(s * 0.075, 1.6, 3) + amp[i] * 1.2; g.stroke(); }
    { const k = s * 0.94, cx = x0 + s * 1.75, cy = wireY(1, x0 + s * 1.8), n = CLEF.length, P = (i) => CLEF[clamp(i, 0, n - 1)]; g.lineCap = 'round'; for (const [col, ex] of [['rgba(255,250,235,.5)', 4], [INK, 0]]) { g.strokeStyle = g.fillStyle = col; for (let i = 0; i < n - 1; i++) for (let j = 0; j < 6; j++) { const f = (u) => { const [a, b, c, d] = [P(i - 1), P(i), P(i + 1), P(i + 2)]; return [0, 1].map((e) => 0.5 * (2 * b[e] + (c[e] - a[e]) * u + (2 * a[e] - 5 * b[e] + 4 * c[e] - d[e]) * u * u + (3 * b[e] - a[e] - 3 * c[e] + d[e]) * u ** 3)); }, p = f(j / 6), z = f((j + 1) / 6); g.lineWidth = k * (CW[i] + (CW[i + 1] - CW[i]) * j / 6) + ex; g.beginPath(); g.moveTo(cx + p[0] * k, cy - p[1] * k); g.lineTo(cx + z[0] * k, cy - z[1] * k); g.stroke(); } g.beginPath(); g.arc(cx - k * 0.45, cy + k * 2.35, k * 0.3 + ex / 2, 0, 7); g.fill(); } }

    for (let i = rings.length - 1; i >= 0; i--) { const r = rings[i]; r.t += dt; const u = r.t / 0.9; if (u >= 1) { rings.splice(i, 1); continue; } g.globalAlpha = (1 - u) * 0.8; g.strokeStyle = r.c; g.lineWidth = 4 * (1 - u) + 1; g.beginPath(); g.arc(r.x, r.y, s * (1.2 + u * 3.6), 0, TAU); g.stroke(); g.globalAlpha = 1; }
    // 기준 새: 가온 도 그네
    const R = s * 0.5; if (ref.on) { const x = B.l - s * 0.1, b = { m: 60, st: -2, blink: 1, q: 0 }; ref.v -= 60 * s * dt; ref.h = Math.max(0, ref.h + ref.v * dt); if (!ref.h) ref.v = 0; ref.sing = Math.max(0, ref.sing - dt * 1.2); swing(-2, x, R); drawBird(b, x, noteY(-2, x) - ref.h, R * (1.06 + ref.sing * 0.3), { sing: ref.sing, bow: true }); if (ref.sing > 0.1) tag(x - s * 0.5, noteY(-2, x) - s * 0.72 - ref.h, '도', ref.sing, HUE[0][0]); }
    hop = Math.max(0, hop - dt);
    for (let i = birds.length - 1; i >= 0; i--) {
      const b = birds[i]; b.t += dt; if (b.t < 0) continue; const fly = b.t < b.T || b.gone > 0;
      if (b.gone > 0) { if ((b.wait -= dt) <= 0) { if (!b.off) { b.off = 1; feathers(b.lx, b.ly, 2, HUE[STEP[b.m % 12]][0], 0.5); } b.gone += dt; b.vy -= 260 * dt; b.lx += b.vx * dt; b.ly += b.vy * dt; if (b.ly < -80 || b.lx > W + 80 || calm) { birds.splice(i, 1); continue; } } }
      else if (!fly && !b.landed) { b.landed = true; b.q = 0.9; pluck(b.st, 0.7); if (b.onLand) b.onLand(); }
      b.v -= 60 * s * dt; b.h = b.h + b.v * dt; if (b.h <= 0) { if (b.v < -s * 3) { b.q = 0.6; pluck(b.st, 0.35); } b.h = 0; b.v = 0; } if (calm) b.h = 0; b.q = damp(b.q, 0, 11, dt); b.sing = Math.max(0, b.sing - dt * 1.25); b.say = Math.max(0, (b.say || 0) - dt * 0.8);
      const [x, y] = b.gone > 0 && b.off ? [b.lx, b.ly] : at(b); b.lx = x; b.ly = y; if (!fly) swing(b.st, slotX(b.slot), R);
      drawBird(b, x, y, R * (1.05 + b.sing * 0.42 + (b.big || 0)), { fly: fly && !(b.gone > 0 && !b.off) ? 1 : 0, sing: b.sing, grey: b.grey, no: b.no && b.say > 0, happy: glow > 0.3 || hop > 0, look: cloud.on > 0.5 && cloud.slot > b.slot ? 1.2 : 0 });
      if (isSharp(b.m) && !fly) { const a = x - s * (0.98 + (b.chord ? (b.idx % 2) * 0.62 : 0)); g.strokeStyle = INK; g.lineWidth = 1.7; g.beginPath(); g.moveTo(a - s * 0.13, y - s * 0.6); g.lineTo(a - s * 0.13, y + s * 0.68); g.moveTo(a + s * 0.13, y - s * 0.68); g.lineTo(a + s * 0.13, y + s * 0.6); g.stroke(); g.lineWidth = 3; g.beginPath(); g.moveTo(a - s * 0.32, y - s * 0.12); g.lineTo(a + s * 0.32, y - s * 0.28); g.moveTo(a - s * 0.32, y + s * 0.28); g.lineTo(a + s * 0.32, y + s * 0.12); g.stroke(); }
    }
    drawCloud(dt); cloud.wob = Math.max(0, cloud.wob - dt * 1.5);
    for (const b of birds) if (b.name && b.say > 0.05 && b.t > b.T && !b.gone) { const [x, y] = at(b); b.chord && !b.no ? tag(x + s * 2.1, y + s * 0.55, b.name, b.say, HUE[STEP[b.m % 12]][0]) : b.st < 1 ? tag(x - s * 0.5, y - s * 0.72, b.name, b.say, b.no ? '#c23a2c' : HUE[STEP[b.m % 12]][0]) : tag(x, y + s * 1.75, b.name, b.say, b.no ? '#c23a2c' : HUE[STEP[b.m % 12]][0]); }
    for (let i = bits.length - 1; i >= 0; i--) {
      const p = bits[i]; p.t += dt; const u = p.t / p.L; if (u >= 1) { bits.splice(i, 1); continue; } const f = Math.exp(-(p.k === 1 ? 2.4 : p.k ? 3.4 : 1) * dt); p.vx *= f; p.vy = p.vy * f + (p.k === 1 ? 190 : 0) * dt; if (p.k === 1) p.vx += Math.sin(p.a * 2 + t * 3) * 120 * dt; p.x += p.vx * dt; p.y += p.vy * dt; g.globalAlpha = clamp((1 - u) * 2.4); g.fillStyle = p.c;
      if (p.k === 2) { g.globalAlpha *= 0.9; g.beginPath(); g.arc(p.x, p.y, p.r * (1 - u * 0.7), 0, TAU); g.fill(); }
      else if (p.k === 1) { g.save(); g.translate(p.x, p.y); g.rotate(p.a + Math.sin(t * 4 + p.a) * 0.9); g.beginPath(); g.ellipse(0, 0, p.r * 0.34, p.r, 0, 0, TAU); g.fill(); g.strokeStyle = 'rgba(34,48,74,.55)'; g.lineWidth = 1; g.beginPath(); g.moveTo(0, -p.r); g.lineTo(0, p.r * 1.3); g.stroke(); g.restore(); }
      else { g.strokeStyle = p.c; g.lineWidth = 2; g.beginPath(); g.ellipse(p.x, p.y, p.r, p.r * 0.75, -0.4, 0, TAU); g.fill(); g.beginPath(); g.moveTo(p.x + p.r * 0.9, p.y); g.lineTo(p.x + p.r * 0.9, p.y - p.r * 3.4); g.stroke(); }
    } g.globalAlpha = 1;
  }
  return {
    layout, draw, perch, leave, sing, feathers, pluck, birds, ref, cloud, slotX, get s() { return B.s; }, get day() { return day; },
    /** 이 음의 새가 노래한다 */
    call(m, k = 1) { for (const b of birds) if (b.m === m && !b.gone && !b.grey) sing(b, k); },
    chirp() { ref.sing = 1; ref.v = B.s * 5; pluck(0, 0.6); },
    clear(keep = 0) { let n = 0; for (const b of birds) if (!keep || b.no) leave(b, n++ * 0.035); },
    mystery(slot, wide = 0) { Object.assign(cloud, { slot, to: 1, wide, wob: 0.6 }); },
    pulse() { cloud.wob = 1; rings.push({ x: slotX(cloud.slot), y: noteY(3.6, slotX(cloud.slot)), t: 0, c: '#fffaf0' }); },
    reveal(ok) { if (cloud.to) puffs(slotX(cloud.slot), noteY(3.6, slotX(cloud.slot)), ok ? 22 : 12, !ok); cloud.to = 0; if (ok) cloud.on = 0; },
    cheer(k = 1) { hop = 0.7 * k; birds.forEach((b, i) => { if (!b.gone) { b.v = B.s * (3 + k * 2.4 + (i % 3)); } }); },
    glow(k) { glow = k; }, setDay(v) { dayTo = v; }, flock(n) { if (n > 0 && !reduced()) flockN.push({ t: 0, n: Math.min(n, 13), y: B.hole.y + 14 + Math.random() * 20 }); },
    /** 누른 자리의 새 또는 가장 가까운 음 자리 */
    hit(x, y, top) { let best = null, d = B.s * 0.95; for (const b of birds) { if (b.gone || b.lx == null) continue; const k = Math.hypot(b.lx - x, b.ly - y); if (k < d) { d = k; best = b; } } const st = clamp(Math.round((B.y0 - y) / B.s * 2 + 0.3), -2, top); return { bird: best, m: pitchAt(st), slot: clamp((x - B.l) / B.gap - 0.7, 0, 10) }; }
  };
}
