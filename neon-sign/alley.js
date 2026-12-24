/* 간판을 둘러싼 골목: 하나씩 불이 들어오는 작은 네온들, 튀는 불똥, 고양이, 골목 잔치 음악 */
import { audio, clamp, lerp, rng, reduced, fitCanvas } from '../lib/kit.js';
import { ICONS, bend } from './glyph.js';
const TAU = Math.PI * 2, R = Math.random;
const NOTE = [{ p: [[.3, .82], [.3, .14], [.86, .02], [.86, .68]] }, { o: [.18, .84, .12, .1] }, { o: [.74, .7, .12, .1] }], BOLT = [{ p: [[.62, 0], [.2, .56], [.48, .56], [.36, 1], [.82, .38], [.54, .38], [.66, .06]] }], ARROW = [{ p: [[0, .5], [.9, .5]] }, { p: [[.6, .16], [.98, .5], [.6, .84]] }];
const SET = [ICONS.별, NOTE, ICONS.하트, BOLT, ICONS.초승달, ICONS.커피잔, ARROW, ICONS.우산, ICONS.별, NOTE];
/** 간판을 피해 벽의 빈자리에 작은 네온을 건다. */
export function hang(G, box, small) {
  const D = [], r = rng(31), n = small ? 7 : 10, off = (x, y, s) => { const m = small ? 7 : 16; if (x < box.x0 || x + s > box.x1 || y < box.y0 || y + s > box.y1) return false; for (const q of G) if (q.kind !== 'frame' && x + s + m > q.x0 && x - m < q.x1 && y + s + m > q.y0 && y - m < q.y1) return false; for (const f of G) if (f.kind === 'frame' && (Math.abs(x + s / 2 - f.x0) < s * .7 || Math.abs(x + s / 2 - f.x1) < s * .7 || Math.abs(y + s / 2 - f.y0) < s * .7 || Math.abs(y + s / 2 - f.y1) < s * .7)) return false; for (const d of D) if (Math.hypot(d.x0 - x, d.y0 - y) < (d.s + s) * .5 + (small ? 16 : 46)) return false; return true; };
  for (let i = 0; i < n; i++) for (let k = 0, s = (small ? 46 : 76) * (.8 + r() * .5); k < 150; k++) { if (k % 30 === 29) s *= .86; const x = lerp(box.x0, box.x1 - s, r()), y = lerp(box.y0, box.y1 - s, r()); if (!off(x, y, s)) continue; const w = clamp(s * .065, 2.2, 5), rot = SET[i] === ARROW && x > (box.x0 + box.x1) / 2; D.push({ key: 'd' + i, kind: 'deco', i, s, w, c: 0, on: false, pts: SET[i].map((q) => bend(q, rot ? -s : s, s, rot ? x + s : x, y, s * .13)), x0: x, y0: y, x1: x + s, y1: y + s, lv: 0, at: 1e9, run: 1, seed: r() * 99, t0: 0, t1: 0 }); break; }
  return D;
}

/* ---------- 소리 ---------- */
const SCALE = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24, 26, 28];
export const sound = {
  /** 관에 불이 붙는 순간: 지직, 그리고 관마다 다른 음 */
  crackle(pan = 0, v = 1) { for (let i = 0; i < 4; i++) audio.noise({ dur: .018 + R() * .03, gain: (.07 + R() * .09) * v, freq: 2400 + R() * 3600, q: 2.4, pan, at: audio.now + i * .035 + R() * .03 }); },
  note(i, pan = 0, v = 1) { const f = 220 * 2 ** (SCALE[((i % 13) + 13) % 13] / 12); audio.tone({ freq: f, type: 'sawtooth', cutoff: 1500, dur: .5, gain: .085 * v, attack: .012, pan, send: .35 }); audio.tone({ freq: f * 2.004, type: 'triangle', dur: .7, gain: .07 * v, attack: .004, pan, send: .45 }); audio.tone({ freq: f * 5.01, dur: .09, gain: .02 * v, attack: .001, pan }); },
  boom() { audio.tone({ freq: 150, slideTo: 42, dur: .5, gain: .42, attack: .002 }); audio.noise({ dur: .5, gain: .13, freq: 5200, slideTo: 1200, q: .5, send: .5 }); [110, 220, 277, 330, 440].forEach((f, i) => audio.tone({ freq: f * (1 + (i % 2 ? .003 : -.003)), type: 'sawtooth', cutoff: 1300, dur: 1.5, gain: .055, attack: .03, pan: (i - 2) * .3, send: .4 })); },
  off() { audio.tone({ freq: 320, slideTo: 46, type: 'sawtooth', cutoff: 700, dur: .7, gain: .14 }); audio.noise({ dur: .3, gain: .1, freq: 1500, slideTo: 200, q: .7 }); },
  plip(pan = 0) { const f = 620 + R() * 500; audio.tone({ freq: f, slideTo: f * 1.9, dur: .08, gain: .17, attack: .002, pan, send: .4 }); audio.noise({ dur: .12, gain: .09, freq: 2600, slideTo: 900, pan }); },
  brick(pan = 0, c = 0) { audio.noise({ dur: .05, gain: .24, freq: 380 + R() * 160, q: 1.3, pan }); audio.tone({ freq: 220 * 2 ** (SCALE[c] / 12), type: 'triangle', dur: .35, gain: .07, attack: .004, pan, send: .5 }); },
  meow(pan = 0) { const k = .92 + R() * .2, t = audio.now; audio.tone({ freq: 560 * k, slideTo: 860 * k, type: 'sawtooth', cutoff: 1700, dur: .16, gain: .1, attack: .03, pan, send: .2, at: t }); audio.tone({ freq: 860 * k, slideTo: 430 * k, type: 'sawtooth', cutoff: 1400, dur: .36, gain: .12, attack: .02, pan, send: .25, at: t + .13 }); },
  /** 네 마디짜리 골목 잔치. 박자 길이를 돌려준다. */
  party(B) {
    const t0 = audio.now + .06, C = [[110, 0, 3, 7], [87.31, 0, 4, 7], [130.81, 0, 4, 7], [98, 0, 4, 7]], A = [0, 1, 2, 3, 2, 1, 3, 2], s = B / 4;
    for (let b = 0; b < 16; b++) { const [root, ...ch] = C[b >> 2], t = t0 + b * B; audio.tone({ freq: 150, slideTo: 44, dur: .2, gain: .36, attack: .001, at: t }); if (b % 2) { audio.noise({ dur: .14, gain: .17, freq: 1700, q: .6, at: t, send: .3 }); audio.noise({ dur: .05, gain: .12, freq: 2600, at: t + .012 }); } audio.noise({ dur: .035, gain: .07, freq: 8200, at: t + B / 2, pan: .3 }); for (let j = 0; j < 4; j++) audio.tone({ freq: root * (j === 3 ? 2 : 1), type: 'sawtooth', cutoff: 620, dur: s * .9, gain: .15, attack: .004, at: t + j * s });
      for (let j = 0; j < 4; j++) { const k = A[(b * 4 + j) % 8], f = root * 4 * 2 ** ((k === 3 ? 12 : ch[k]) / 12); audio.tone({ freq: f, type: 'square', cutoff: 2300, dur: .13, gain: .045, attack: .002, at: t + j * s, pan: j % 2 ? .45 : -.45, send: .4 }); } }
    [[0, 659], [1.5, 784], [2, 880], [3, 784], [4, 698], [5.5, 784], [6, 880], [7, 1047], [8, 784], [9.5, 880], [10, 1047], [11, 1319], [12, 1175], [13.5, 988], [14, 784], [15, 988]].forEach(([b, f]) => audio.tone({ freq: f, type: 'triangle', dur: .42, gain: .13, attack: .006, at: t0 + b * B, send: .45 }));
  }
};

/* ---------- 간판 앞 한 겹: 불똥, 전기 줄기, 고양이 ---------- */
export function front(after) {
  const cv = document.createElement('canvas'); cv.className = 'k-fill veil'; cv.setAttribute('aria-hidden', 'true'); after.after(cv); const g = cv.getContext('2d'); let W = 1, H = 1; const view = fitCanvas(cv, { ctx: g, onResize(w, h) { W = w; H = h; } }), sparks = [], arcs = [], cat = { x: 0, y: 0, k: 1, hop: 0, vy: 0, look: 0, want: 0, blink: 2, t: 0, purr: 0 };
  return {
    cv, cat, sparks,
    spark(x, y, css, n = 12, p = 1) { if (reduced()) n = Math.min(n, 2); for (let i = 0; i < n && sparks.length < 260; i++) { const a = R() * TAU, v = (60 + R() * 260) * p; sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 90 * p, c: css, t: 0, life: .7 + R() * 1.1, w: 1.4 + R() * 1.8, f: R() }); } },
    /** 글자에서 벽의 작은 네온까지 튀는 전기 줄기 */
    arc(a, b, css) { arcs.push({ a, b, css, t: 0 }); },
    catAt(x, y, k) { Object.assign(cat, { x, y, k }); },
    catHit: (x, y) => Math.abs(x - cat.x) < 34 * cat.k + 6 && y > cat.y - 78 * cat.k - 8 && y < cat.y + 12,
    hop(v = 1) { if (cat.hop <= 0) { cat.vy = 330 * v * (reduced() ? .3 : 1); cat.hop = .01; } }, lookAt(x) { cat.want = clamp((x - cat.x) / 240, -1, 1); },
    draw(dt, { gy, css, lit, beat }) {
      view; g.clearRect(0, 0, W, H); const c = cat; c.t += dt; c.look = lerp(c.look, c.want, Math.min(1, dt * 5)); if (R() < dt * .25) c.want = R() * 2 - 1; c.blink -= dt; if (c.blink < -.13) c.blink = 1.6 + R() * 4; if (c.hop > 0) { c.vy -= 1100 * dt; c.hop += c.vy * dt; if (c.hop <= 0) { c.hop = 0; c.vy = 0; } }
      const b = beat >= 0 && !reduced() ? Math.abs(Math.sin(beat * Math.PI)) : 0, side = beat >= 0 ? (Math.floor(beat) % 2 ? 1 : -1) : 0, sq = c.hop > 0 ? 1.06 : 1 - b * .1 + Math.sin(c.t * 2.2) * .012, sway = Math.sin(c.t * (beat >= 0 ? 9 : 2.1));
      g.fillStyle = 'rgba(0,0,0,.4)'; g.beginPath(); g.ellipse(c.x, c.y + 1, 27 * c.k, 5 * c.k, 0, 0, TAU); g.fill();
      g.save(); g.translate(c.x, c.y - c.hop); g.scale(c.k * (2 - sq), c.k * sq); g.rotate(side * b * .09); g.lineCap = g.lineJoin = 'round'; const ink = '#14100f', rim = (w) => { g.strokeStyle = css; g.globalAlpha = .75 * lit; g.lineWidth = w; g.stroke(); g.globalAlpha = 1; };
      g.strokeStyle = ink; g.lineWidth = 7.5; g.beginPath(); g.moveTo(17, -7); g.bezierCurveTo(38, -4, 34 + sway * 9, -24, 42 + sway * 13, -36); g.stroke(); g.beginPath(); g.moveTo(41 + sway * 12, -34); g.lineTo(42 + sway * 13, -37); g.stroke();
      g.fillStyle = ink; g.beginPath(); g.moveTo(-17, 0); g.bezierCurveTo(-25, -22, -12, -44, 2, -46); g.bezierCurveTo(20, -42, 28, -18, 22, 0); g.closePath(); g.fill(); rim(1.6); g.fillRect(-18, -5, 41, 5);
      const hx = -3 + c.look * 6; g.beginPath(); g.moveTo(hx - 17, -54); g.lineTo(hx - 16, -76); g.lineTo(hx - 5, -66); g.quadraticCurveTo(hx, -67.5, hx + 5, -66); g.lineTo(hx + 16, -76); g.lineTo(hx + 17, -54); g.bezierCurveTo(hx + 17, -36, hx - 17, -36, hx - 17, -54); g.closePath(); g.fillStyle = ink; g.fill(); rim(1.6); g.fill();
      const shut = c.blink < 0 || c.purr > 0; c.purr -= dt; for (const s of [-1, 1]) { const ex = hx + s * 6.8 + c.look * 2; if (shut) { g.strokeStyle = '#f0d25e'; g.lineWidth = 1.7; g.beginPath(); g.arc(ex, -52, 3.6, Math.PI * 1.1, TAU * .95); g.stroke(); } else { g.fillStyle = '#ffe071'; g.beginPath(); g.ellipse(ex, -53, 4, 4.8, 0, 0, TAU); g.fill(); g.fillStyle = '#120e0c'; g.beginPath(); g.ellipse(ex + c.look * 1.3, -53, lerp(2.8, 1.1, clamp(lit)), 4, 0, 0, TAU); g.fill(); } } g.fillStyle = '#d98a80'; g.beginPath(); g.ellipse(hx + c.look * 2.4, -47, 1.8, 1.3, 0, 0, TAU); g.fill(); g.restore();
      g.globalCompositeOperation = 'lighter'; g.lineCap = 'round';
      for (let i = arcs.length - 1; i >= 0; i--) { const a = arcs[i]; a.t += dt; if (a.t > .3) { arcs.splice(i, 1); continue; } const k = 1 - a.t / .3, n = 11, P = Array.from({ length: n + 1 }, (_, j) => { const u = j / n, w = Math.sin(u * Math.PI) * 26; return [lerp(a.a[0], a.b[0], u) + (R() - .5) * w, lerp(a.a[1], a.b[1], u) + (R() - .5) * w]; }); for (const [w, o, col] of [[9, .22, a.css], [4, .6, a.css], [1.6, 1, '#fff']]) { g.globalAlpha = o * k; g.strokeStyle = col; g.lineWidth = w; g.beginPath(); P.forEach((p, j) => g[j ? 'lineTo' : 'moveTo'](...p)); g.stroke(); } }
      for (let i = sparks.length - 1; i >= 0; i--) { const s = sparks[i]; s.t += dt; if (s.t > s.life) { sparks.splice(i, 1); continue; } s.vy += 780 * dt; s.x += s.vx * dt; s.y += s.vy * dt; const fl = gy + 6 + s.f * (H - gy) * .5; if (s.y > fl && s.vy > 0) { s.y = fl; s.vy *= -.42; s.vx *= .6; } const o = Math.min(1, (1 - s.t / s.life) * 2); g.strokeStyle = s.c; for (const [w, a] of [[s.w * 3.4, .22], [s.w, 1]]) { g.globalAlpha = o * a; g.lineWidth = w; g.beginPath(); g.moveTo(s.x, s.y); g.lineTo(s.x - s.vx * .03, s.y - s.vy * .03); g.stroke(); } }
      g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
    }
  };
}
