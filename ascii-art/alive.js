/* 본보기 그림: 모두 코드로 그린다. 다 찍히면 잠에서 깨어 움직인다.
   s = { t 흐른 시간, wake 깨어난 정도 0~1, lx·ly 손끝이 있는 쪽 -1~1, poke 방금 건드린 정도 1→0, rub 쓰다듬은 정도 0~1 } */
import { audio, clamp, lerp, rng } from '../lib/kit.js';
const ease = (v) => { v = clamp(v); return v * v * (3 - 2 * v); }, back = (v) => { v = clamp(v); const u = v - 1; return 1 + 2.4 * u * u * u + 1.4 * u * u; };
const shade = (x, x0, y0, r, a, b) => { const q = x.createRadialGradient(x0, y0, r * 0.05, x0, y0, r); q.addColorStop(0, a); q.addColorStop(1, b); return q; };
export const ARTS = [
  { name: '달항아리', w: 400, h: 460, cry: ['하늘하늘', '살랑'], draw(x, w, h, s) {
    const r = rng(4), sway = Math.sin(s.t * 1.3) * 0.014 * s.wake + Math.sin(s.t * 9) * 0.05 * s.poke; let q = x.createLinearGradient(0, 0, w, h); q.addColorStop(0, '#fff'); q.addColorStop(1, '#d9d9d9'); x.fillStyle = q; x.fillRect(0, 0, w, h);
    x.fillStyle = '#9b9b9b'; x.fillRect(0, h - 74, w, 74); x.fillStyle = '#666'; x.beginPath(); x.ellipse(224, h - 50, 142, 20, 0, 0, 7); x.fill();
    // 가지는 바람에 흔들리고 꽃은 차례로 핀다
    x.save(); x.translate(206, 210); x.rotate(sway); x.translate(-206, -210);
    x.strokeStyle = '#1b1b1b'; x.lineCap = 'round'; const br = (pts, lw) => { x.lineWidth = lw; x.beginPath(); x.moveTo(...pts[0]); for (let i = 1; i < pts.length - 1; i++) x.quadraticCurveTo(...pts[i], (pts[i][0] + pts[i + 1][0]) / 2, (pts[i][1] + pts[i + 1][1]) / 2); x.lineTo(...pts.at(-1)); x.stroke(); };
    br([[206, 210], [214, 150], [250, 110], [330, 60], [372, 26]], 9); br([[202, 210], [180, 150], [126, 112], [60, 92]], 8); br([[246, 116], [240, 70], [262, 22]], 6); br([[140, 118], [120, 74], [128, 34]], 5);
    const leaf = (a, b, t, s = 1) => { x.save(); x.translate(a, b); x.rotate(t); x.scale(s, s); x.fillStyle = '#3a3a3a'; x.beginPath(); x.moveTo(0, 0); x.quadraticCurveTo(20, -17, 48, 0); x.quadraticCurveTo(20, 17, 0, 0); x.fill(); x.strokeStyle = '#d5d5d5'; x.lineWidth = 2; x.beginPath(); x.moveTo(4, 0); x.lineTo(42, 0); x.stroke(); x.restore(); };
    for (const [a, b, t, s] of [[330, 60, 0.7, 1], [300, 78, -1.5, 1], [262, 30, 0.2, 0.8], [246, 92, 2.9, 1], [80, 98, 2.5, 1], [128, 40, -0.6, 0.8], [122, 82, 0.2, 0.8], [60, 92, 3.4, 0.9], [160, 130, 1.9, 0.9], [276, 100, 0.9, 1.05]]) leaf(a, b, t, s);
    let fi = 0; const fl = (a, b, z) => { const k = 0.3 + 0.7 * back(s.wake * 2.4 - fi++ * 0.3); x.save(); x.translate(a, b); x.scale(z * k, z * k); x.rotate(sway * 5); for (let i = 0; i < 5; i++) { x.save(); x.rotate(i * 1.257 + a); x.fillStyle = shade(x, 6, -14, 34, '#ff4a30', '#8e1206'); x.beginPath(); x.ellipse(0, -19, 17, 20, 0, 0, 7); x.fill(); x.restore(); } x.fillStyle = '#fff3c8'; x.beginPath(); x.arc(0, 0, 11, 0, 7); x.fill(); x.fillStyle = '#7b5a12'; for (let i = 0; i < 9; i++) { x.beginPath(); x.arc(Math.cos(i * 0.7) * 8, Math.sin(i * 0.7) * 8, 1.6, 0, 7); x.fill(); } x.restore(); };
    fl(358, 42, 1); fl(226, 142, 1.12); fl(74, 90, 0.95); fl(254, 28, 0.72); fl(134, 32, 0.66); x.restore();
    // 항아리
    x.fillStyle = shade(x, 150, 262, 206, '#ffffff', '#2e2e2e'); x.beginPath(); x.moveTo(152, 200); x.bezierCurveTo(30, 216, 38, 392, 150, 416); x.lineTo(258, 416); x.bezierCurveTo(372, 392, 380, 216, 256, 200); x.closePath(); x.fill();
    x.fillStyle = '#f2f2f2'; x.beginPath(); x.ellipse(204, 200, 53, 11, 0, 0, 7); x.fill(); x.fillStyle = '#4d4d4d'; x.beginPath(); x.ellipse(204, 201, 44, 7, 0, 0, 7); x.fill();
    x.fillStyle = 'rgba(60,60,60,.16)'; for (let i = 0; i < 24; i++) { x.beginPath(); x.arc(90 + r() * 220, 240 + r() * 150, 2 + r() * 9, 0, 7); x.fill(); }
    if (s.wake > 0.6) for (let i = 0; i < 7 + s.poke * 16; i++) { const a = r() * w, v = 34 + r() * 30, y = (r() * h + s.t * v) % (h + 60) - 30, u = (a + Math.sin(s.t * 1.2 + i) * 22 + s.t * 9) % w; x.save(); x.translate(u, y); x.rotate(s.t * 1.6 + i); x.fillStyle = '#c4240f'; x.beginPath(); x.ellipse(0, 0, 11, 6, 0, 0, 7); x.fill(); x.restore(); }
  } },
  { name: '고양이', w: 420, h: 440, cry: ['야옹', '냐', '야오옹'], draw(x, w, h, s) {
    const hx = s.lx * 9 * s.wake, hy = s.ly * 5 * s.wake + s.poke * -7, tw = Math.max(0, Math.sin(s.t * 0.9) - 0.96) * 3 + s.poke, glad = clamp(s.rub * 2.6 - 0.5), bl = s.t % 3.7 < 0.16 || s.t % 9.1 < 0.14 ? 1 : 0, open = ease(s.wake * 1.5) * (1 - bl) * (1 - glad);
    x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); x.fillStyle = '#e4694f'; x.beginPath(); x.arc(210, 214, 206, 0, 7); x.fill();
    x.fillStyle = shade(x, 160, 330, 260, '#5c5c5c', '#121212'); x.beginPath(); x.moveTo(66, 440); x.bezierCurveTo(70, 320, 130, 300, 210, 300); x.bezierCurveTo(290, 300, 350, 320, 354, 440); x.fill();
    // 꼬리
    { const q = Math.sin(s.t * 1.7) * 26 * s.wake; x.strokeStyle = '#2b2b2b'; x.lineCap = 'round'; x.lineWidth = 26; x.beginPath(); x.moveTo(330, 424); x.bezierCurveTo(392, 420, 402 + q * 0.4, 360, 384 + q, 304 - Math.abs(q) * 0.3); x.stroke(); }
    x.save(); x.translate(hx, hy); x.translate(210, 300); x.rotate(s.lx * 0.045 * s.wake + Math.sin(s.t * 2.4) * 0.03 * glad); x.translate(-210, -300);
    const ear = (v) => { x.save(); x.translate(210, 0); x.scale(v, 1); x.translate(-80, 120); x.rotate(-tw * (v > 0 ? 0.16 : 0.09)); x.translate(80, -120); x.fillStyle = '#242424'; x.beginPath(); x.moveTo(-138, 176); x.lineTo(-134, 36); x.quadraticCurveTo(-126, 26, -112, 38); x.lineTo(-24, 100); x.fill(); x.fillStyle = '#f0d8d2'; x.beginPath(); x.moveTo(-118, 140); x.lineTo(-116, 66); x.lineTo(-62, 108); x.fill(); x.restore(); }; ear(1); ear(-1);
    x.fillStyle = shade(x, 176, 140, 230, '#6e6e6e', '#141414'); x.beginPath(); x.ellipse(210, 204, 150, 124, 0, 0, 7); x.fill();
    x.strokeStyle = '#000'; x.lineCap = 'round'; x.lineWidth = 12; for (const [a, b, c, d] of [[210, 84, 210, 130], [180, 90, 186, 128], [240, 90, 234, 128], [66, 196, 104, 204], [68, 226, 106, 226], [354, 196, 316, 204], [352, 226, 314, 226]]) { x.beginPath(); x.moveTo(a, b); x.lineTo(c, d); x.stroke(); }
    x.fillStyle = '#fbfbfb'; x.beginPath(); x.ellipse(178, 258, 44, 36, 0.2, 0, 7); x.ellipse(242, 258, 44, 36, -0.2, 0, 7); x.fill(); x.beginPath(); x.moveTo(210, 130); x.lineTo(186, 236); x.lineTo(234, 236); x.fill();
    for (const a of [146, 274]) {
      if (open < 0.2) { x.strokeStyle = '#fff'; x.lineWidth = 12; x.beginPath(); if (glad > 0.4) { x.moveTo(a - 30, 204); x.quadraticCurveTo(a, 164, a + 30, 204); } else { x.moveTo(a - 30, 192); x.quadraticCurveTo(a, 214, a + 30, 192); } x.stroke(); continue; }
      const z = 1 + s.poke * 0.16; x.save(); x.translate(a, 194); x.scale(z, z * open); x.fillStyle = '#101010'; x.beginPath(); x.ellipse(0, 0, 43, 39, 0, 0, 7); x.fill(); x.fillStyle = '#fff'; x.beginPath(); x.ellipse(0, 1, 36, 32, 0, 0, 7); x.fill();
      const px = s.lx * 14 * s.wake, py = s.ly * 9 * s.wake; x.fillStyle = '#000'; x.beginPath(); x.ellipse(px, 1 + py, lerp(12, 22, s.poke), lerp(27, 23, s.poke), 0, 0, 7); x.fill(); x.fillStyle = '#fff'; x.beginPath(); x.arc(px + 7, py - 12, 7, 0, 7); x.fill(); x.restore();
    }
    x.fillStyle = '#c94835'; x.beginPath(); x.moveTo(190, 230); x.quadraticCurveTo(210, 222, 230, 230); x.quadraticCurveTo(222, 250, 210, 252); x.quadraticCurveTo(198, 250, 190, 230); x.fill();
    x.strokeStyle = '#2a2a2a'; x.lineWidth = 5; x.beginPath(); x.moveTo(210, 252); x.lineTo(210, 266); x.quadraticCurveTo(196, 284, 176, 274); x.moveTo(210, 266); x.quadraticCurveTo(224, 284, 244, 274); x.stroke(); if (s.poke > 0.06) { x.fillStyle = '#5a0d06'; x.beginPath(); x.ellipse(210, 276, 17, 5 + 22 * s.poke, 0, 0, 7); x.fill(); x.fillStyle = '#d8452e'; x.beginPath(); x.ellipse(210, 282 + 10 * s.poke, 11, 3 + 9 * s.poke, 0, 0, 7); x.fill(); }
    x.lineWidth = 3; x.strokeStyle = '#111'; for (const s of [-1, 1]) for (const k of [-1, 0, 1]) { x.beginPath(); x.moveTo(210 + s * 60, 256 + k * 9); x.lineTo(210 + s * 196, 250 + k * 28 - tw * 10); x.stroke(); }
    x.restore();
    x.strokeStyle = '#c4240f'; x.lineWidth = 22; x.beginPath(); x.moveTo(116, 326); x.quadraticCurveTo(210, 366, 304, 326); x.stroke(); x.fillStyle = '#e9e9e9'; x.beginPath(); x.arc(210, 366, 18, 0, 7); x.fill(); x.fillStyle = '#333'; x.fillRect(200, 366, 20, 4);
  } },
  { name: '해와 솔', w: 460, h: 420, cry: ['푸드덕', '휘이'], draw(x, w, h, s) {
    let q = x.createLinearGradient(0, 0, 0, h); q.addColorStop(0, '#f4f4f4'); q.addColorStop(0.5, '#fff'); x.fillStyle = q; x.fillRect(0, 0, w, h);
    const sy = lerp(318, 124, ease(s.wake)), sr = 62 + Math.sin(s.t * 2) * 1.5 + s.poke * 10; if (s.wake > 0.5) { x.strokeStyle = '#d8452e'; x.lineCap = 'round'; for (let i = 0; i < 14; i++) { const a = i * 0.4488 + s.t * 0.12, b = sr + 14, c = b + (i % 2 ? 12 : 22) * ease(s.wake * 2 - 1) * (1 + s.poke); x.lineWidth = 5; x.beginPath(); x.moveTo(312 + Math.cos(a) * b, sy + Math.sin(a) * b); x.lineTo(312 + Math.cos(a) * c, sy + Math.sin(a) * c); x.stroke(); } }
    x.fillStyle = shade(x, 300, sy - 14, sr + 12, '#ff5a3a', '#d02a12'); x.beginPath(); x.arc(312, sy, sr, 0, 7); x.fill();
    const r = rng(9), ridge = (y, amp, f, p, a, b) => { x.beginPath(); x.moveTo(0, h); for (let i = 0; i <= w; i += 3) x.lineTo(i, y - Math.abs(Math.sin(i * f + p)) ** 1.4 * amp - Math.sin(i * f * 3.1 + p) * amp * 0.12 - Math.sin(i * f * 7.7) * amp * 0.05); x.lineTo(w, h); const g = x.createLinearGradient(0, y - amp, 0, y + 40); g.addColorStop(0, a); g.addColorStop(1, b); x.fillStyle = g; x.fill(); };
    ridge(230, 96, 0.0125, 0.6, '#a5a5a5', '#f3f3f3'); ridge(282, 92, 0.0155, 2.2, '#7a7a7a', '#ececec'); ridge(338, 74, 0.0105, 1.0, '#4c4c4c', '#c9c9c9');
    x.fillStyle = '#e4e4e4'; x.fillRect(0, 366, w, 60); x.strokeStyle = '#8d8d8d'; x.lineWidth = 3; for (let i = 0; i < 16; i++) { const a = (r() * w + s.t * (8 + i % 4 * 5) * s.wake) % (w + 40) - 20, y = 372 + r() * 44; x.beginPath(); x.moveTo(a, y); x.lineTo(a + 30 + r() * 60, y); x.stroke(); }
    x.strokeStyle = '#141414'; x.lineCap = 'round'; x.lineWidth = 22; x.beginPath(); x.moveTo(70, 420); x.bezierCurveTo(124, 330, 34, 280, 92, 196); x.stroke(); x.lineWidth = 12; x.beginPath(); x.moveTo(92, 200); x.quadraticCurveTo(110, 150, 170, 132); x.moveTo(76, 268); x.quadraticCurveTo(140, 262, 176, 226); x.moveTo(84, 220); x.quadraticCurveTo(50, 190, 28, 184); x.stroke();
    for (const [a, b, z] of [[170, 118, 58], [100, 132, 62], [30, 170, 46], [182, 214, 46], [58, 104, 44], [140, 80, 40]]) { x.fillStyle = '#0f0f0f'; for (let i = 0; i < 46; i++) { const t = r() * 6.3, d = Math.sqrt(r()) * z; x.beginPath(); x.ellipse(a + Math.cos(t) * d + Math.sin(s.t * 1.6 + b * 0.03) * 3 * s.wake + Math.sin(s.t * 26 + i) * 5 * s.poke, b + Math.sin(t) * d * 0.42, 9, 5, 0, 0, 7); x.fill(); } }
    x.strokeStyle = '#222'; x.lineCap = 'round'; x.lineWidth = 6; [[236, 70], [214, 96], [272, 44], [392, 62], [180, 58]].forEach(([a, b], i) => { const u = ((a + (s.t * 26 + (s.fly || 0) * 60) * s.wake) % (w + 60)) - 20, v = b + Math.sin(s.t * 1.5 + i * 2) * 7 * s.wake - s.poke * 26, f = Math.sin(s.t * (6 + s.poke * 12) + i * 1.7) * 13 * s.wake - 5; x.beginPath(); x.moveTo(u - 20, v + f); x.quadraticCurveTo(u - 8, v - 8, u, v); x.quadraticCurveTo(u + 8, v - 8, u + 20, v + f); x.stroke(); });
  } },
  { name: '공', w: 420, h: 400, cry: ['통', '토옹', '통통'], draw(x, w, h, s) {
    const u = Math.abs(Math.sin(s.t * 2.7)) * (34 + s.poke * 60) * ease(s.wake), sq = clamp(1 - u / 16) * 0.1 * s.wake, up = 1 - u / 190;
    x.fillStyle = '#fafafa'; x.fillRect(0, 0, w, h); x.fillStyle = '#c4c4c4'; x.fillRect(0, 290, w, 110); const q = x.createLinearGradient(170, 0, 420, 0); q.addColorStop(0, '#3a3a3a'); q.addColorStop(1, '#c4c4c4'); x.fillStyle = q; x.beginPath(); x.ellipse(252, 338, 160 * up, 26 * up, 0, 0, 7); x.fill();
    x.save(); x.translate(196, 344 - u); x.scale(1 + sq, 1 - sq); x.translate(-196, -344); x.fillStyle = shade(x, 146, 122, 236, '#ffffff', '#141414'); x.beginPath(); x.arc(196, 194, 150, 0, 7); x.fill();
    if (s.wake > 0.02) { x.save(); x.beginPath(); x.arc(196, 194, 150, 0, 7); x.clip(); x.translate(196, 194); x.rotate(-0.5 + s.t * 0.7); x.globalAlpha = 0.85 * ease(s.wake * 2); x.strokeStyle = '#c4240f'; x.lineWidth = 34; x.beginPath(); x.ellipse(0, 0, 170, 60, 0, 0, 7); x.stroke(); x.restore(); } x.restore();
  } },
  { name: '금붕어', w: 420, h: 430, cry: ['뽀글', '뻐끔'], draw(x, w, h, s) {
    const r = rng(21), f = s.fish || { x: 210, y: 220, a: 0, d: 1 }, fin = Math.sin(s.t * (5 + s.poke * 12)) * lerp(0.12, 0.5, s.wake);
    x.fillStyle = '#fff'; x.fillRect(0, 0, w, h);
    x.fillStyle = '#8d8d8d'; x.beginPath(); x.moveTo(0, h); for (let i = 0; i <= w; i += 20) x.lineTo(i, h - 34 - Math.sin(i * 0.05) * 9); x.lineTo(w, h); x.fill(); for (let i = 0; i < 22; i++) { x.fillStyle = r() < 0.5 ? '#3c3c3c' : '#d9d9d9'; x.beginPath(); x.ellipse(r() * w, h - 8 - r() * 22, 6 + r() * 8, 5, 0, 0, 7); x.fill(); }
    x.strokeStyle = '#2f2f2f'; x.lineCap = 'round'; for (const [b, n] of [[36, 5], [66, 7], [376, 6], [402, 4]]) { x.lineWidth = 13; x.beginPath(); x.moveTo(b, h - 26); for (let i = 1; i <= n; i++) x.lineTo(b + Math.sin(s.t * 1.4 * s.wake + i * 0.8 + b) * (4 + i * 2.4), h - 26 - i * 34); x.stroke(); }
    x.save(); x.translate(f.x, f.y); x.scale(f.d * 1.36, 1.36); x.rotate(f.a);
    x.fillStyle = '#d8381f'; for (const v of [-1, 1]) { x.save(); x.translate(-74, 0); x.rotate(fin + v * 0.42); x.beginPath(); x.moveTo(8, 0); x.bezierCurveTo(-40, v * -4, -86, v * 26, -104, v * 58); x.bezierCurveTo(-62, v * 62, -20, v * 40, 8, 0); x.fill(); x.restore(); }
    x.beginPath(); x.moveTo(-40, -36); x.bezierCurveTo(-30, -84 + fin * 12, 20, -88, 44, -40); x.fill();
    x.fillStyle = shade(x, 20, -26, 130, '#e2472c', '#7c1204'); x.beginPath(); x.moveTo(-86, 0); x.bezierCurveTo(-50, -62, 50, -72, 96, -8); x.quadraticCurveTo(102, 2, 94, 10); x.bezierCurveTo(50, 62, -50, 56, -86, 0); x.fill();
    x.fillStyle = '#fbfbfb'; x.beginPath(); x.moveTo(-60, 18); x.bezierCurveTo(-20, 54, 44, 52, 84, 20); x.quadraticCurveTo(10, 34, -60, 18); x.fill();
    x.fillStyle = '#8e1206'; x.save(); x.translate(6, 26); x.rotate(0.5 + fin); x.beginPath(); x.ellipse(-16, 8, 26, 10, 0.4, 0, 7); x.fill(); x.restore();
    x.fillStyle = '#fff'; x.beginPath(); x.arc(58, -14, 17, 0, 7); x.fill(); x.fillStyle = '#000'; x.beginPath(); x.arc(61, -13, 10 + s.poke * 3, 0, 7); x.fill();
    x.fillStyle = '#4a0903'; x.beginPath(); x.ellipse(95, 6, 5, 3 + Math.max(0, Math.sin(s.t * 3)) * 6 * s.wake, 0, 0, 7); x.fill(); x.restore();
    if (s.wake > 0.3) for (let i = 0; i < 5 + s.poke * 10; i++) { const v = 40 + r() * 50, y = h - (r() * h + s.t * v) % (h + 20), u = (i % 2 ? f.x + f.d * 130 : r() * w) + Math.sin(s.t * 2 + i) * 9; x.strokeStyle = '#555'; x.lineWidth = 4; x.beginPath(); x.arc(u, y, 6 + i % 3 * 5, 0, 7); x.stroke(); }
  } }
];

/* ---------- 깨어나고 대답하는 소리 ---------- */
const P5 = [0, 2, 4, 7, 9, 12, 14, 16], hz = (n, o = 1) => 261.63 * 2 ** (n / 12) * o;
function meow(k = 1) { // 목소리처럼 높이가 휘고 입이 열렸다 닫힌다
  const c = audio.ctx; if (!c) return; const t = c.currentTime + 0.01, z = (0.94 + Math.random() * 0.14) * k, d = 0.42 + Math.random() * 0.16, o = c.createOscillator(), f = c.createBiquadFilter(), f2 = c.createBiquadFilter(), g = c.createGain(), w = c.createGain();
  o.type = 'sawtooth'; o.frequency.setValueAtTime(430 * z, t); o.frequency.linearRampToValueAtTime(690 * z, t + d * 0.3); o.frequency.linearRampToValueAtTime(610 * z, t + d * 0.6); o.frequency.linearRampToValueAtTime(390 * z, t + d);
  f.type = 'bandpass'; f.Q.value = 2.2; f.frequency.setValueAtTime(700, t); f.frequency.linearRampToValueAtTime(1500, t + d * 0.35); f.frequency.linearRampToValueAtTime(620, t + d); f2.type = 'lowpass'; f2.frequency.value = 3400;
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.2, t + 0.05); g.gain.setValueAtTime(0.2, t + d * 0.6); g.gain.exponentialRampToValueAtTime(0.0001, t + d); w.gain.value = 0.25;
  o.connect(f).connect(f2).connect(g).connect(audio.master); g.connect(w).connect(audio.wet); o.start(t); o.stop(t + d + 0.05);
}
const plop = (n, at = 0) => audio.tone({ freq: hz(P5[n % 8], 1.2), slideTo: hz(P5[n % 8], 2.6), at: audio.now + at, dur: 0.09, gain: 0.12, send: 0.25, pan: Math.random() - 0.5 });
export const VOICE = {
  0: { wake: () => P5.slice(0, 6).forEach((n, i) => audio.tone({ freq: hz(n, 2), type: 'triangle', at: audio.now + 0.1 + i * 0.13, dur: 0.7, gain: 0.07, send: 0.5 })), poke: () => { audio.noise({ dur: 0.5, freq: 900, slideTo: 2600, q: 0.8, gain: 0.07, send: 0.3 }); for (let i = 0; i < 3; i++) audio.tone({ freq: hz(P5[Math.random() * 8 | 0], 2), type: 'triangle', at: audio.now + i * 0.07, dur: 0.6, gain: 0.05, send: 0.5 }); } },
  1: { wake: () => meow(0.92), poke: () => meow(1.05) },
  2: { wake: () => [0, 7, 12, 16].forEach((n, i) => audio.tone({ freq: hz(n, 0.5), type: 'triangle', at: audio.now + i * 0.2, dur: 1.6, gain: 0.1, send: 0.5 })), poke: () => { for (let i = 0; i < 7; i++) audio.noise({ at: audio.now + i * 0.055, dur: 0.05, freq: 900 + Math.random() * 500, gain: 0.11, q: 1.2, pan: i / 7 - 0.4 }); audio.tone({ freq: 1500, slideTo: 1150, at: audio.now + 0.15, dur: 0.12, gain: 0.03, send: 0.4 }); } },
  3: { wake: () => audio.tone({ freq: 210, slideTo: 120, type: 'triangle', dur: 0.2, gain: 0.24 }), poke: () => audio.tone({ freq: 260, slideTo: 130, type: 'triangle', dur: 0.24, gain: 0.26, send: 0.15 }) },
  4: { wake: () => [0, 2, 4, 5].forEach((n, i) => plop(n, i * 0.11)), poke: () => { for (let i = 0; i < 5; i++) plop(Math.random() * 8 | 0, i * 0.06); } },
  text: { wake: () => [0, 4, 7, 12].forEach((n, i) => audio.tone({ freq: hz(n), type: 'triangle', at: audio.now + i * 0.09, dur: 0.5, gain: 0.1, send: 0.35 })), poke: () => audio.tone({ freq: hz(P5[Math.random() * 8 | 0]), type: 'triangle', dur: 0.35, gain: 0.12, send: 0.35 }) }
};
/** 쓰다듬는 동안 낮게 고르릉거린다 */
export function purr() { const c = audio.ctx; if (!c) return; const t = c.currentTime; for (let i = 0; i < 6; i++) audio.noise({ at: t + i * 0.042, dur: 0.036, freq: 150 + Math.random() * 30, q: 1.1, gain: 0.3 }); }
