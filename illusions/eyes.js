/* 도판 옆에서 함께 보는 두 눈. 손끝을 따라가고, 속으면 뱅글뱅글 돌고, 맞히면 별이 뜬다. */
import { clamp, damp, reduced } from '../lib/kit.js';
const TAU = Math.PI * 2, INK = '#1d2126', RED = '#b93312';

export function makeEyes(cv) {
  const g = cv.getContext('2d'); let R = 14, D = 1, x = 0, y = 0, tx = 0, ty = 0, mood = 'look', left = 0, blink = 0, next = 1.6, sq = 0, sv = 0, idle = 9, spin = 0, spot = null, age = 0;
  function size(r) { R = r; D = Math.min(devicePixelRatio || 1, 2.5); const w = Math.round(r * 4.9), h = Math.round(r * 2.9); cv.style.width = `${w}px`; cv.style.height = `${h}px`; cv.width = w * D; cv.height = h * D; return [w, h]; }
  /** 화면의 한 점을 쳐다본다 */
  function look(px, py) { const b = cv.getBoundingClientRect(), dx = px - b.left - b.width / 2, dy = py - b.top - b.height / 2, d = Math.hypot(dx, dy) || 1, k = clamp(d / 90); tx = dx / d * k; ty = dy / d * k; idle = 0; }
  const feel = (m, sec) => { mood = m; left = sec; age = 0; sv += m === 'dizzy' ? 9 : 7; }, tap = () => { blink = 1; sv += 8; };
  function pupil(cx, cy, r) {
    if (mood === 'dizzy') { g.strokeStyle = RED; g.lineWidth = Math.max(1.4, r * 0.2); g.lineCap = 'round'; g.beginPath(); for (let t = 0; t < 14; t += 0.25) g.lineTo(cx + Math.cos(t + spin) * t * r * 0.1, cy + Math.sin(t + spin) * t * r * 0.1); g.stroke(); return; }
    if (mood === 'star') { const z = r * (1.12 + Math.sin(age * 9) * 0.12); g.fillStyle = '#e0a21c'; g.strokeStyle = INK; g.lineWidth = 1; g.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? z * 0.45 : z; g.lineTo(cx + Math.cos(a) * q, cy + Math.sin(a) * q); } g.closePath(); g.fill(); g.stroke(); return; }
    const s = mood === 'stare' ? 0.8 : mood === 'wide' ? 0.62 : 1; g.fillStyle = INK; g.beginPath(); g.arc(cx, cy, r * 0.82 * s, 0, TAU); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(cx - r * 0.26 * s, cy - r * 0.3 * s, r * 0.24 * s, 0, TAU); g.fill();
  }
  function draw(dt, time) {
    const calm = reduced(); idle += dt; age += dt; if (left > 0 && (left -= dt) <= 0) mood = 'look'; spin += dt * 7;
    // 가만히 두면 그림의 두 곳을 번갈아 본다
    if (idle > 1.4 && spot && mood === 'look') { const p = spot(Math.floor(time / 1.5) % 2); if (p) { look(p[0], p[1]); idle = 2; } }
    if ((next -= dt) < 0) { next = 1.8 + Math.random() * 3; if (mood !== 'stare') blink = 1; } blink = Math.max(0, blink - dt * 6); sv += (-sq * 260 - sv * 13) * dt; sq = calm ? 0 : clamp(sq + sv * dt, -0.4, 0.4); x = calm ? tx : damp(x, tx, 16, dt); y = calm ? ty : damp(y, ty, 16, dt);
    const w = cv.width / D, h = cv.height / D, open = 1 - 0.92 * Math.sin(Math.min(1, blink) * Math.PI), wide = mood === 'wide' || mood === 'star' ? 1.08 : 1; g.setTransform(D, 0, 0, D, 0, 0); g.clearRect(0, 0, w, h);
    for (const s of [-1, 1]) { const cx = w / 2 + s * R * 1.16, cy = h / 2 + R * 0.06, rx = R * wide * (1 + sq * 0.3), ry = R * 1.14 * wide * (1 - sq * 0.4) * open; g.save(); g.fillStyle = 'rgba(29,33,38,.16)'; g.beginPath(); g.ellipse(cx + 1.5, cy + 2.5, rx, ry, 0, 0, TAU); g.fill(); g.beginPath(); g.ellipse(cx, cy, rx, Math.max(0.8, ry), 0, 0, TAU); g.fillStyle = '#fffefa'; g.fill(); g.save(); g.clip(); pupil(cx + x * R * 0.42, cy + y * R * 0.46, R * 0.56); g.restore(); g.beginPath(); g.ellipse(cx, cy, rx, Math.max(0.8, ry), 0, 0, TAU); g.strokeStyle = INK; g.lineWidth = Math.max(1.5, R * 0.11); g.stroke(); g.restore(); }
  }
  return { size, look, feel, tap, draw, set spot(f) { spot = f; }, get mood() { return mood; }, get at() { return [x, y]; } };
}
