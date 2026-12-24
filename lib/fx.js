/* 이상한 실험실 공통 손맛: 터지고, 튀고, 울리는 것 (ES module)
 *
 *   import { fx } from '../lib/fx.js';
 *   fx.burst(x, y, { kind: 'paper', colors: ['#e65', '#fc6'], n: 24 });   // 그 자리에서 터진다 (화면 좌표 px)
 *   fx.ring(x, y, { color: '#fff', r: 90 });                             // 번지는 고리
 *   fx.pop(x, y, '+120');                                                // 떠오르는 글자
 *   fx.cheer({ kind: 'petal', colors: [...] });                          // 큰 성공: 양쪽 아래에서 솟는다
 *   fx.shake(el, 6);                                                     // 짧은 흔들림
 *   fx.nice(3);                                                          // 이어질수록 높아지는 소리 (3번째)
 *   fx.win();                                                            // 큰 성공 소리
 *
 * 작품의 재료에 맞는 kind와 색을 고른다. 작은 순간에 cheer를 쓰지 않는다.
 * 입자가 없으면 멈춰 있고, 움직임 줄이기를 켠 사람에게는 고리와 글자만 짧게 보인다.
 */
import { audio, reduced, haptic } from './kit.js';

let cv, g, W = 0, H = 0, raf = 0, last = 0;
const P = [], MAX = 420, TAU = Math.PI * 2, R = (a, b) => a + Math.random() * (b - a), pick = (a) => a[(Math.random() * a.length) | 0];
const WARM = ['#f4c84a', '#ee6a4d', '#fff4dc', '#5fb7a4', '#e98fa8'];
// 중력(px/s²), 공기 저항, 크기, 수명
const KIND = {
  paper: { g: 620, d: 2.1, s: [5, 10], t: [1.1, 2] },
  petal: { g: 150, d: 2.6, s: [6, 11], t: [1.6, 2.8] },
  leaf: { g: 210, d: 2.4, s: [7, 12], t: [1.4, 2.4] },
  spark: { g: 420, d: 1.6, s: [1.6, 3], t: [.35, .85] },
  dust: { g: -30, d: 4.2, s: [8, 20], t: [.4, .9] },
  drop: { g: 1100, d: .5, s: [2.5, 5.5], t: [.5, .95] },
  chip: { g: 1250, d: .6, s: [4, 9], t: [.6, 1.1] },
  star: { g: 260, d: 2.2, s: [6, 11], t: [.7, 1.4] }
};

function size() { const r = Math.min(window.devicePixelRatio || 1, 2); W = innerWidth; H = innerHeight; cv.width = W * r; cv.height = H * r; g.setTransform(r, 0, 0, r, 0, 0); }
function wake() {
  if (!cv) {
    cv = document.createElement('canvas'); cv.setAttribute('aria-hidden', 'true'); cv.className = 'k-fx';
    cv.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:9000';
    document.body.append(cv); g = cv.getContext('2d'); size(); addEventListener('resize', size);
  }
  // 열려 있는 dialog 위에서도 보이게 가장 위층으로 옮긴다
  const top = [...document.querySelectorAll('dialog[open]')].pop() || document.body; if (cv.parentNode !== top) top.append(cv);
  cv.style.display = ''; if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame); }
}
const SHAPE = {
  paper(p) { g.scale(1, Math.cos(p.a * 3)); g.fillRect(-p.s / 2, -p.s / 3, p.s, p.s * .66); },
  chip(p) { g.beginPath(); g.moveTo(-p.s / 2, -p.s * .3); g.lineTo(p.s * .4, -p.s / 2); g.lineTo(p.s / 2, p.s * .35); g.lineTo(-p.s * .2, p.s / 2); g.fill(); },
  petal(p) { g.scale(1, .35 + .65 * Math.abs(Math.cos(p.a * 1.7))); g.beginPath(); g.moveTo(0, -p.s / 2); g.quadraticCurveTo(p.s * .6, -p.s * .1, 0, p.s / 2); g.quadraticCurveTo(-p.s * .6, -p.s * .1, 0, -p.s / 2); g.fill(); },
  leaf(p) { g.scale(.4 + .6 * Math.abs(Math.cos(p.a * 1.4)), 1); g.beginPath(); g.ellipse(0, 0, p.s * .28, p.s / 2, 0, 0, TAU); g.fill(); },
  dust(p, k) { g.globalAlpha = k * .32; g.beginPath(); g.arc(0, 0, p.s * (1.7 - k * .9), 0, TAU); g.fill(); },
  drop(p) { g.beginPath(); g.arc(0, 0, p.s / 2, 0, TAU); g.fill(); },
  star(p) { g.beginPath(); for (let i = 0; i < 10; i++) { const r = i % 2 ? p.s * .22 : p.s / 2, a = i * Math.PI / 5; g.lineTo(Math.sin(a) * r, -Math.cos(a) * r); } g.fill(); }
};
function frame(now) {
  const dt = Math.min((now - last) / 1000, .05); last = now; g.clearRect(0, 0, W, H);
  for (let i = P.length - 1; i >= 0; i--) {
    const p = P[i]; p.t += dt; const u = p.t / p.life; if (u >= 1) { P.splice(i, 1); continue; } if (u < 0) continue;
    if (p.kind === 'ring') { const e = 1 - (1 - u) ** 3; g.globalAlpha = (1 - u) * .85; g.strokeStyle = p.c; g.lineWidth = p.w * (1 - u) + .5; g.beginPath(); g.arc(p.x, p.y, p.r * e, 0, TAU); g.stroke(); continue; }
    if (p.kind === 'text') {
      const e = Math.min(1, u * 6), z = reduced() ? 1 : e < 1 ? .6 + .55 * e : 1.15 - .15 * Math.min(1, (u - .166) * 5);
      g.globalAlpha = Math.min(1, (1 - u) * 2.6); g.save(); g.translate(p.x, p.y - (reduced() ? 0 : 46 * (1 - (1 - u) ** 2))); g.scale(z, z); g.font = p.font; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.lineJoin = 'round'; g.lineWidth = p.size * .2; g.strokeStyle = p.edge; g.strokeText(p.text, 0, 0); g.fillStyle = p.c; g.fillText(p.text, 0, 0); g.restore(); continue;
    }
    const k = KIND[p.kind], f = Math.exp(-k.d * dt); p.vx *= f; p.vy = p.vy * f + k.g * dt; if (p.kind === 'petal' || p.kind === 'leaf') p.vx += Math.sin(p.a * 2) * 90 * dt;
    p.x += p.vx * dt; p.y += p.vy * dt; p.a += p.va * dt; g.globalAlpha = Math.min(1, (1 - u) * 2.4); g.fillStyle = p.c;
    if (p.kind === 'spark') { g.strokeStyle = p.c; g.lineWidth = p.s; g.lineCap = 'round'; g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(p.x - p.vx * .035, p.y - p.vy * .035); g.stroke(); continue; }
    g.save(); g.translate(p.x, p.y); g.rotate(p.a); SHAPE[p.kind](p, 1 - u); g.restore();
  }
  g.globalAlpha = 1;
  if (P.length) raf = requestAnimationFrame(frame); else { raf = 0; cv.style.display = 'none'; }
}
const tone = (semi, i, gain, gap) => audio.tone({ freq: 523.25 * 2 ** (semi / 12), type: 'triangle', at: audio.now + i * gap, dur: .55, gain, cutoff: 4200, send: .35 });

export const fx = {
  /** el(또는 이벤트)의 화면 가운데 좌표 */
  at(e) { if (e?.clientX != null) return [e.clientX, e.clientY]; const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; },
  burst(x, y, { kind = 'paper', colors = WARM, n = 18, power = 1, up = .5, spread = 1 } = {}) {
    if (reduced()) return this.ring(x, y, { color: colors[0], r: 44 });
    const k = KIND[kind]; n = Math.min(n, MAX - P.length);
    for (let i = 0; i < n; i++) { const a = R(0, TAU), v = R(90, 420) * power; P.push({ kind, x: x + Math.cos(a) * 4, y: y + Math.sin(a) * 4, vx: Math.cos(a) * v * spread, vy: Math.sin(a) * v - 260 * up * power, a: R(0, TAU), va: R(-7, 7), s: R(...k.s), c: pick(colors), t: 0, life: R(...k.t) }); }
    wake();
  },
  ring(x, y, { color = '#fff', r = 80, width = 5, life = .5 } = {}) { P.push({ kind: 'ring', x, y, c: color, r, w: width, t: 0, life }); wake(); },
  pop(x, y, text, { color = '#fff', edge = 'rgba(20,16,12,.82)', size = 26, font = 'Pretendard, "Noto Sans KR", sans-serif', life = 1.05 } = {}) {
    wake(); size = Math.min(size, innerWidth / 9); g.font = `900 ${size}px ${font}`; let half = g.measureText(text).width * .5 + size * .1; const room = innerWidth / 2 - 8;
    if (half * 1.15 > room) { size *= room / (half * 1.15); half = room / 1.15; } const z = half * 1.15 + 6; x = Math.min(innerWidth - z, Math.max(z, x)); y = Math.max(size + 52, y);
    for (const p of P) if (p.kind === 'text' && Math.abs(p.x - x) < p.half + half && Math.abs(p.y - 46 * (1 - (1 - p.t / p.life) ** 2) - y) < (p.size + size) * .55) p.t = Math.max(p.t, p.life * .74); // 겹치는 앞 글자는 빨리 비킨다
    P.push({ kind: 'text', x, y, half, text, c: color, edge, size, font: `900 ${size}px ${font}`, t: 0, life });
  },
  /** 창을 열 때 떠 있던 글자를 치운다 */
  hush() { for (let i = P.length - 1; i >= 0; i--) if (P[i].kind === 'text') P.splice(i, 1); },
  cheer({ kind = 'paper', colors = WARM, n = 110, sound = true } = {}) {
    if (sound) this.win(); haptic([12, 40, 22]);
    if (reduced()) return;
    const k = KIND[kind]; n = Math.min(n, MAX - P.length);
    for (let i = 0; i < n; i++) { const l = i % 2, vx = innerWidth * R(.15, 1.05) * k.d * .62, vy = -innerHeight * R(.75, 1.7) * Math.max(1, k.d * .6); P.push({ kind, x: l ? -8 : innerWidth + 8, y: innerHeight * .86, vx: (l ? 1 : -1) * vx, vy, a: R(0, TAU), va: R(-8, 8), s: R(...k.s) * 1.15, c: pick(colors), t: -R(0, .22), life: R(...k.t) * 1.35 }); }
    wake();
  },
  shake(el, px = 6, ms = 260) { if (reduced() || !el?.animate) return; const s = [0, 1, -.8, .6, -.4, .2, 0].map((v, i) => ({ translate: `${v * px}px ${(i % 2 ? -1 : 1) * v * px * .5}px` })); el.animate(s, { duration: ms, easing: 'linear' }); },
  bump(el, z = 1.08, ms = 260) { if (reduced() || !el?.animate) return; el.animate([{ scale: 1 }, { scale: z, offset: .3 }, { scale: .985, offset: .7 }, { scale: 1 }], { duration: ms, easing: 'ease-out' }); },
  /** 이어질수록 높아지는 짧은 두 음. step은 1부터 */
  nice(step = 1, gain = .11) { if (!audio.ensure()) return; const S = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24], s = S[Math.min(Math.max(step, 1), S.length) - 1]; tone(s, 0, gain, 0); tone(s + 7, 1, gain * .7, .07); },
  win(gain = .12) { if (!audio.ensure()) return; [0, 4, 7, 12, 16].forEach((s, i) => tone(s, i, gain, .085)); [0, 7].forEach((s) => audio.tone({ freq: 130.8 * 2 ** (s / 12), type: 'triangle', at: audio.now + .34, dur: 1.1, gain: gain * .8, cutoff: 1400, send: .4 })); },
  fail(gain = .09) { if (!audio.ensure()) return; audio.tone({ freq: 220, slideTo: 150, type: 'triangle', dur: .28, gain, cutoff: 900 }); audio.noise({ dur: .08, gain: gain * .5, freq: 500 }); },
  get busy() { return P.length; }
};
