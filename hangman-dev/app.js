import { $, $$, clamp, lerp, damp, loop, fitCanvas, audio, reduced, haptic, rng } from '../lib/kit.js';
import { WORDS, CATS } from './words.js';
const WL = window.WonderLab, SLUG = 'hangman-dev', MAX = 6;
const mem = (() => { const e = WL?.load?.()?.[SLUG] || {}; return { got: new Set(Array.isArray(e.got) ? e.got.filter((w) => WORDS.some((q) => q[0] === w)) : []), best: Number.isFinite(+e.best?.streak) ? +e.best.streak : 0 }; })();
const S = { w: null, used: new Set(), water: MAX, level: 1, phase: 'play', streak: 0, cat: -1, recent: [], bubbles: [], bugs: [], drops: [], duck: { x: 0, v: 0, y: 0, a: 0, va: 0, sq: 0, blink: 2, look: 0 }, party: 0 };
const rnd = () => crypto.getRandomValues(new Uint32Array(1))[0] / 2 ** 32;

/* ---------- 소리 ---------- */
const sfx = {
  quack(p = 1) { const c = audio.ensure(); if (!c) return; for (const [d, f] of [[0, 1], [.11, 1.18]]) { audio.tone({ freq: 620 * p * f, slideTo: 940 * p * f, type: 'triangle', at: audio.now + d, dur: .09, gain: .12 }); audio.noise({ at: audio.now + d, dur: .07, gain: .03, freq: 2600, q: 3 }); } },
  plop() { audio.tone({ freq: 420, slideTo: 1150, dur: .09, gain: .13, send: .15 }); audio.tone({ freq: 760, slideTo: 1500, at: audio.now + .07, dur: .06, gain: .06, send: .15 }); },
  drain() { audio.noise({ dur: .75, gain: .1, band: 'bandpass', freq: 520, slideTo: 190, q: 3 }); for (let i = 0; i < 6; i++) audio.tone({ freq: 200 - i * 14 + Math.random() * 60, slideTo: 90, at: audio.now + i * .1, dur: .08, gain: .06 }); },
  win() { [0, 4, 7, 12, 16].forEach((k, i) => audio.tone({ freq: 392 * 2 ** (k / 12), type: 'triangle', at: audio.now + i * .085, dur: .35, gain: .09, send: .25 })); setTimeout(() => sfx.quack(1.1), 480); },
  lose() { sfx.drain(); [0, -2, -5].forEach((k, i) => audio.tone({ freq: 294 * 2 ** (k / 12), type: 'triangle', at: audio.now + .3 + i * .16, dur: .35, gain: .08 })); }
};

/* ---------- 놀이 ---------- */
export const shown = (w, used) => [...w].map((c) => (used.has(c) ? c : ''));
function pickWord() { // 아직 못 맞힌 낱말을 먼저, 방금 나온 것은 피한다
  const pool = WORDS.filter((q) => (S.cat < 0 || q[2] === S.cat) && !S.recent.includes(q[0])), fresh = pool.filter((q) => !mem.got.has(q[0])), from = fresh.length && rnd() < .85 ? fresh : pool; return from[Math.floor(rnd() * from.length)];
}
function next() { S.w = pickWord(); S.recent.push(S.w[0]); if (S.recent.length > 6) S.recent.shift(); S.used = new Set(); S.water = MAX; S.phase = 'play'; S.party = 0; S.bugs = []; $('#card').hidden = true; $('#keys').hidden = false; for (const b of $$('#keys button')) { b.disabled = false; b.className = b.dataset.k ? '' : 'help'; } $('#hint').textContent = S.w[3]; draw(true); splash(.5, -5); }
function draw(fresh) {
  const box = $('#word'), w = S.w[0], up = shown(w, S.used); if (fresh) box.replaceChildren(...[...w].map(() => document.createElement('i')));
  [...box.children].forEach((e, i) => { const c = up[i]; if (c && !e.classList.contains('on')) { e.textContent = c; e.classList.add('on', 'pop'); } else if (S.phase === 'lost' && !c) { e.textContent = w[i]; e.classList.add('lost'); } });
  box.setAttribute('aria-label', `${w.length}글자. ${up.map((c) => c || '빈칸').join(' ')}. 남은 물 ${S.water}칸`); $('#b-book').textContent = `낱말장 ${mem.got.size}/${WORDS.length}`; const h = $('#keys .help'); if (h) h.disabled = S.water <= 1 || S.phase !== 'play';
}
function guess(k, help = false) {
  if (S.phase !== 'play' || S.used.has(k) || !/^[A-Z]$/.test(k)) return; audio.ensure(); S.used.add(k); const w = S.w[0], n = [...w].filter((c) => c === k).length, b = $(`#keys [data-k="${k}"]`); b.disabled = true;
  if (n) { b.classList.add('hit'); if (!help) { sfx.plop(); haptic(8); splash(.2 + Math.random() * .6, 9); for (let i = 0; i < 7 + n * 5; i++) bubble(); S.duck.va += 1.2; } if (shown(w, S.used).every(Boolean)) end(true); }
  else { b.classList.add('miss'); leak(); haptic([16, 40, 16]); $('#live').textContent = `${k}는 없어요. 남은 물 ${S.water}칸.`; if (S.water <= 0) end(false); }
  draw();
}
function leak() { S.water--; sfx.drain(); S.duck.va -= 2.4; if (S.bugs.length < MAX) S.bugs.push({ x: .1 + Math.random() * .8, t: 0, d: Math.random() < .5 ? 1 : -1 }); }
function helpMe() { if (S.phase !== 'play' || S.water <= 1) return; audio.ensure(); const left = [...new Set(S.w[0])].filter((c) => !S.used.has(c)), k = left[Math.floor(rnd() * left.length)]; S.helped = true; leak(); sfx.quack(); guess(k, true); }
function end(win) {
  S.phase = win ? 'won' : 'lost'; if (win) { S.streak++; mem.got.add(S.w[0]); S.party = 1.6; sfx.win(); haptic([12, 40, 12, 40, 30]); if (S.streak > mem.best) mem.best = S.streak; WL?.record({ got: [...mem.got] }); WL?.record({ streak: S.streak }, (p, n) => !(p.streak >= n.streak)); } else { S.lostStreak = S.streak; S.streak = 0; sfx.lose(); }
  $('#c-how').textContent = win ? (S.streak > 1 ? `연달아 ${S.streak}개째예요. 최고 ${mem.best}개` : '맞혔어요. 오리도 기뻐해요') : `물이 다 빠졌어요.${S.lostStreak > 1 ? ` 연달아 ${S.lostStreak}개에서 멈췄어요` : ' 다음엔 떠오를 거예요'}`;
  $('#c-w').textContent = `${S.w[0]} · ${S.w[1]}`; $('#c-d').textContent = S.w[4]; $('#live').textContent = `${win ? '정답' : '낱말은'} ${S.w[0]}, ${S.w[1]}. ${S.w[4]}`;
  setTimeout(() => { if (S.phase !== 'play') { $('#keys').hidden = true; $('#card').hidden = false; $('#b-next').focus({ preventScroll: true }); } }, reduced() ? 60 : win ? 700 : 1000);
}
function book() { $('#bk-t').textContent = `맞힌 낱말 ${mem.got.size}개`; $('#list').innerHTML = CATS.map((c, i) => `<h3>${c}</h3>${WORDS.filter((q) => q[2] === i).map((q) => (mem.got.has(q[0]) ? `<p><b>${q[0]}</b> ${q[1]}</p>` : `<p class="no">${'·'.repeat(q[0].length)} ${q[0].length}글자</p>`)).join('')}`).join(''); $('#book').hidden = false; $('#b-close').focus(); }

/* ---------- 욕조: 높이장 물결 ---------- */
const N = 90, hh = new Float32Array(N), hv = new Float32Array(N), cv = $('#cv'), cx = cv.getContext('2d'); let W = 0, H = 0, D = 1, T = {}, wall = null;
function splash(u, a) { const c = Math.floor(clamp(u, .02, .98) * N); for (let i = -7; i <= 7; i++) { const j = c + i; if (j >= 0 && j < N) hv[j] += a * 22 * Math.exp(-i * i / 14); } }
function bubble() { S.bubbles.push({ x: .13 + Math.random() * .74, y: 0, r: (3 + Math.random() ** 2 * 13) * clamp(T.px / 110, .5, 1), v: 60 + Math.random() * 80, p: Math.random() * 7, up: 0, life: 1.4 + Math.random() * 2.4 }); if (S.bubbles.length > 170) S.bubbles.shift(); }
fitCanvas(cv, { ctx: cx, onResize(w, h, d) { W = w; H = h; D = d; layout(); } });
function layout() {
  const land = (W >= 600 && W <= 1000 && H <= 500), mob = W <= 900 || land; if (land) { const pan = Math.min(390, W * .54), h = Math.min(H * .4, (W - pan - 60) * .62), w = Math.min(W - pan - 50, h * 2.1), floor = H - 74; T = { mob, x: 12 + (W - pan - 24 - w) / 2, y: floor - 16 - h, w, h, floor }; }
  else if (mob) { const desk = W <= 350 ? 236 : 214, top = 214, bot = H - 68 - desk - 26, h = Math.max(70, bot - top), w = Math.min(W - 64, 420, h * 2.3); T = { mob, x: (W - w) / 2 - 8, y: bot - h, w, h, floor: bot + 16 }; }
  else { const w = Math.min(W - 740, 620), h = Math.min(H * .37, w * .62); T = { mob, x: 66, y: H - 116 - h, w, h, floor: H - 84 }; }
  T.px = Math.max(56, T.w * .24); T.k = Math.min(.82, 1 - (T.px / 118 * 74) / T.h); const R = rng(8), c = document.createElement('canvas'); c.width = W * D; c.height = H * D; const g = c.getContext('2d'); g.scale(D, D); wall = c;
  const s = mob ? 34 : 54, base = '#c98f88'; g.fillStyle = base; g.fillRect(0, 0, W, H); const trim = Math.round((T.floor - (mob ? 0 : 0)) / s) * s, off = T.floor % s;
  for (let y = off - s; y < T.floor; y += s) for (let x = -((W / 2) % s); x < W; x += s) { const k = Math.round((T.floor - y) / s), dark = k === 1, l = R() * 5 - 2.5; g.fillStyle = dark ? `hsl(346 ${52 + l}% ${31 + l * .6}%)` : `hsl(${10 + l} ${66 + l * 2}% ${87 + l * .7}%)`; g.beginPath(); g.roundRect(x + 1, y + 1, s - 2, s - 2, 3); g.fill(); g.fillStyle = `rgba(255,255,255,${dark ? .16 : .42})`; g.fillRect(x + 3, y + 2.4, s - 7, 1.8); g.fillRect(x + 2.6, y + 3, 1.6, s - 8); g.fillStyle = 'rgba(110,30,40,.09)'; g.fillRect(x + 3, y + s - 4, s - 6, 2); if (!dark && R() < .1) { g.fillStyle = 'rgba(255,255,255,.3)'; g.beginPath(); g.moveTo(x + s * .55, y + 3); g.lineTo(x + s * .85, y + 3); g.lineTo(x + s * .3, y + s - 4); g.lineTo(x + 3, y + s - 4); g.fill(); } }
  const f = g.createLinearGradient(0, T.floor, 0, H); f.addColorStop(0, '#b57770'); f.addColorStop(1, '#e2b3a9'); g.fillStyle = f; g.fillRect(0, T.floor, W, H); const q = mob ? 16 : 26; for (let r = 0; r * q * .5 < H - T.floor + q; r++) for (let x = r % 2 ? q : 0; x < W + q; x += q * 2) { g.fillStyle = r % 2 ? '#8f2439' : '#fbeee4'; g.globalAlpha = .8; g.beginPath(); const y = T.floor + r * q * .5; g.moveTo(x, y); g.lineTo(x + q, y + q * .5); g.lineTo(x, y + q); g.lineTo(x - q, y + q * .5); g.fill(); } g.globalAlpha = 1; g.fillStyle = '#fff3ea'; g.fillRect(0, T.floor - 7, W, 9); g.fillStyle = 'rgba(74,29,38,.3)'; g.fillRect(0, T.floor + 2, W, 5);
  const v = g.createRadialGradient(W * .3, H * .1, 60, W * .5, H * .5, Math.max(W, H) * .8); v.addColorStop(0, 'rgba(255,250,235,.38)'); v.addColorStop(1, 'rgba(110,40,50,.2)'); g.fillStyle = v; g.fillRect(0, 0, W, H);
  // 벽 선반과 수건 (PC)
  if (!mob) { const x = T.x + T.w + 34, y = T.y - 36; for (const [i, col] of [[0, '#2f8f8b'], [1, '#fff3ea']]) { g.fillStyle = 'rgba(74,29,38,.2)'; g.fillRect(x + 4 + i * 6, y + 14, 70, 150 - i * 40); g.fillStyle = col; g.fillRect(x + i * 6, y + 8, 70 - i * 12, 148 - i * 44); g.fillStyle = 'rgba(0,0,0,.09)'; for (let k = 1; k < 4; k++) g.fillRect(x + i * 6 + k * 15, y + 8, 3, 148 - i * 44); } g.fillStyle = '#c9a24a'; g.fillRect(x - 12, y, 96, 7); g.fillStyle = '#f0d58c'; g.fillRect(x - 12, y, 96, 2); }
  S.duck.x ||= .5;
}
const surf = (u) => { const i = clamp(u, 0, 1) * (N - 1), a = Math.floor(i), b = Math.min(N - 1, a + 1); return lerp(hh[a], hh[b], i - a); };
const levelY = () => T.y + T.h * (1 - T.k * S.level) - 2;
function tubPath(g, k = 0, up = 14) { const { x, y, w, h } = T, r = Math.min(w, h) * .34; g.beginPath(); g.moveTo(x + k, y - up); g.lineTo(x + k + w * .012, y + h - r); g.quadraticCurveTo(x + w * .02 + k, y + h - k, x + r + w * .04, y + h - k); g.lineTo(x + w - r - w * .04, y + h - k); g.quadraticCurveTo(x + w - w * .02 - k, y + h - k, x + w - k - w * .012, y + h - r); g.lineTo(x + w - k, y - up); }
function duck(g, x, y, s, a, d) { // 고무 오리. (x, y)는 물에 닿는 선의 가운데
  g.save(); g.translate(x, y); g.rotate(a); g.scale(s * (1 + d.sq * .16), s * (1 - d.sq * .2)); const f = (x0, y0, r, c0, c1, c2) => { const q = g.createRadialGradient(x0 - r * .4, y0 - r * .5, r * .1, x0, y0, r * 1.25); q.addColorStop(0, c0); q.addColorStop(.55, c1); q.addColorStop(1, c2); return q; };
  g.fillStyle = f(-4, 0, 46, '#fff3a6', '#ffd23a', '#d98f0c'); g.beginPath(); g.moveTo(-50, -16); g.bezierCurveTo(-60, -30, -44, -30, -34, -16); g.bezierCurveTo(-18, -24, 4, -26, 20, -22); g.bezierCurveTo(42, -16, 48, 6, 36, 20); g.bezierCurveTo(22, 32, -24, 32, -38, 18); g.bezierCurveTo(-48, 8, -50, -4, -50, -16); g.fill();
  g.fillStyle = f(18, -46, 26, '#fff6b8', '#ffd640', '#e09a12'); g.beginPath(); g.arc(18, -45, 26, 0, 7); g.fill();
  g.fillStyle = f(-10, 0, 24, '#fff0a0', '#ffcb2e', '#c98209'); g.beginPath(); g.moveTo(12, -8); g.bezierCurveTo(10, 14, -20, 18, -34, 0); g.bezierCurveTo(-24, 0, -20, -12, -6, -13); g.quadraticCurveTo(6, -13, 12, -8); g.fill(); g.strokeStyle = 'rgba(170,100,0,.35)'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(-28, 2); g.quadraticCurveTo(-14, 10, 2, 4); g.stroke();
  const bq = g.createLinearGradient(0, -48, 0, -30); bq.addColorStop(0, '#ff9b3d'); bq.addColorStop(1, '#d95a12'); g.fillStyle = bq; g.beginPath(); g.moveTo(37, -48); g.quadraticCurveTo(56, -52, 61, -44); g.quadraticCurveTo(54, -39, 40, -38); g.fill(); g.fillStyle = '#c24d0c'; g.beginPath(); g.moveTo(39, -40); g.quadraticCurveTo(52, -40 + d.sq * 4, 57, -40 + d.sq * 6); g.quadraticCurveTo(48, -32 + d.sq * 6, 38, -35); g.fill();
  if (d.blink < .12) { g.strokeStyle = '#3a2410'; g.lineWidth = 2.6; g.beginPath(); g.arc(28, -51, 4.4, .2, 2.9); g.stroke(); } else { g.fillStyle = '#2b1a10'; g.beginPath(); g.ellipse(28 + d.look, -51, 4.6, 5.8, 0, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(29.6 + d.look, -53.4, 1.8, 0, 7); g.fill(); } g.fillStyle = 'rgba(255,255,255,.65)'; g.beginPath(); g.ellipse(6, -58, 7, 4, -.6, 0, 7); g.fill(); g.restore();
}
function bug(g, b, t) { const x = T.x + T.w * b.x, y = T.y + T.h + 2, s = T.mob ? .6 : .9; const X = x + b.d * b.t * 46, Y = T.floor + (T.mob ? 4 : 12) - Math.max(0, 1 - b.t * 3) * (T.floor - y); g.save(); g.translate(X, Y); g.scale(s * b.d, s); g.strokeStyle = '#2a1016'; g.lineWidth = 2; for (let i = -1; i < 2; i++) { const k = Math.sin(t * 22 + i * 2) * 3; g.beginPath(); g.moveTo(i * 6, -4); g.lineTo(i * 8 + k, 5); g.stroke(); } g.beginPath(); g.moveTo(10, -9); g.quadraticCurveTo(16, -17, 21, -15); g.stroke(); g.fillStyle = '#3d1a22'; g.beginPath(); g.arc(11, -6, 5, 0, 7); g.fill(); g.fillStyle = '#1f7470'; g.beginPath(); g.ellipse(0, -6, 12, 8, 0, 0, 7); g.fill(); g.strokeStyle = '#103f3d'; g.lineWidth = 1.4; g.beginPath(); g.moveTo(-12, -6); g.lineTo(11, -6); g.stroke(); g.fillStyle = 'rgba(255,255,255,.4)'; g.beginPath(); g.ellipse(-3, -10, 5, 1.8, 0, 0, 7); g.fill(); g.restore(); return X < -40 || X > W + 40; }
let drip = 1;
loop({ hz: 120, step(h) {
  for (let i = 0; i < N; i++) { const l = hh[Math.max(0, i - 1)], r = hh[Math.min(N - 1, i + 1)]; hv[i] += ((l + r - 2 * hh[i]) * 900 - hh[i] * 16) * h; hv[i] *= 1 - 1.5 * h; } for (let i = 0; i < N; i++) hh[i] = clamp(hh[i] + hv[i] * h, -26, 26);
  const d = S.duck, slope = (surf(d.x + .06) - surf(d.x - .06)) / (T.w * .12); d.v += (-(d.x - .5) * .8 - slope * .8 - d.v * .9) * h; if (S.level > .06) d.x = clamp(d.x + d.v * h, .3, .7); const tgt = S.level > .06 ? Math.atan(slope) * .8 : -.32; d.va += ((tgt - d.a) * 38 - d.va * 3.2) * h; d.a += d.va * h; d.sq = damp(d.sq, 0, 9, h);
}, render(_, dt, t) {
  const g = cx, d = S.duck, { x, y, w, h } = T; S.level = damp(S.level, S.water / MAX, 2.6, dt); g.drawImage(wall, 0, 0, W, H); d.blink -= dt; if (d.blink < 0) d.blink = 2 + Math.random() * 3; d.look = damp(d.look, S.phase === 'play' ? 2 : 0, 4, dt);
  if (!reduced()) splashIdle(dt); drip -= dt; if (drip <= 0) { drip = S.level < .98 ? .5 : 2.2; S.drops.push({ x: x + w * .9, y: y - 40, v: 0 }); }
  // 욕조 뒤쪽 그림자와 발
  g.fillStyle = 'rgba(74,29,38,.28)'; g.beginPath(); g.ellipse(x + w / 2, T.floor + 5, w * .52, T.mob ? 6 : 13, 0, 0, 7); g.fill(); for (const k of [.14, .86]) { const fx = x + w * k, fy = y + h - 4; g.fillStyle = '#b98a30'; g.beginPath(); g.moveTo(fx - 11, fy); g.lineTo(fx + 11, fy); g.quadraticCurveTo(fx + 8, T.floor - 4, fx + 13, T.floor + 3); g.lineTo(fx - 13, T.floor + 3); g.quadraticCurveTo(fx - 8, T.floor - 4, fx - 11, fy); g.fill(); g.fillStyle = 'rgba(255,235,170,.6)'; g.fillRect(fx - 6, fy + 1, 3, T.floor - fy - 2); }
  tubPath(g); g.fillStyle = 'rgba(255,255,255,.34)'; g.fill();
  // 물
  const ly = levelY(), s = T.px / 118; g.save(); tubPath(g, 3, 300); g.clip(); const wet = S.level > .012;
  const dy = wet ? Math.min(ly + surf(d.x) + 4 * s, y + h - 26 * s) : y + h - 26 * s; d.y = dy; duck(g, x + w * d.x, dy, s, d.a, d);
  if (wet) { const q = g.createLinearGradient(0, ly, 0, y + h); q.addColorStop(0, 'rgba(96,206,204,.62)'); q.addColorStop(1, 'rgba(24,122,134,.78)'); g.fillStyle = q; g.beginPath(); g.moveTo(x - 4, y + h + 5); for (let i = 0; i < N; i++) g.lineTo(x + w * i / (N - 1), ly + hh[i]); g.lineTo(x + w + 4, y + h + 5); g.fill();
    g.save(); g.clip(); g.strokeStyle = 'rgba(230,255,250,.26)'; g.lineWidth = 1.5; for (let r = 0; r < 5; r++) { g.beginPath(); const Y = ly + 16 + r * h * .16; for (let i = 0; i <= 26; i++) { const u = i / 26; g.lineTo(x + w * u, Y + Math.sin(u * 13 + t * .9 + r * 2) * 5 + Math.sin(u * 31 - t * 1.2 + r) * 2.4); } g.stroke(); } g.restore();
    g.strokeStyle = 'rgba(245,255,252,.9)'; g.lineWidth = 2.2; g.beginPath(); for (let i = 0; i < N; i++) g.lineTo(x + w * i / (N - 1), ly + hh[i]); g.stroke(); }
  g.restore();
  for (const b of S.bubbles) { const by0 = y + h - 10; b.y += b.v * dt; b.p += dt * 3; const top = ly + surf(b.x), Y = by0 - b.y, out = Y < top; if (out) { b.up += dt; b.v = 34; } const X = x + w * b.x + Math.sin(b.p) * 4, a = clamp((b.life - b.up) * 2); if (!wet) b.up = 9; g.globalAlpha = a; g.fillStyle = 'rgba(255,255,255,.2)'; g.strokeStyle = 'rgba(255,255,255,.9)'; g.lineWidth = 1.3; g.beginPath(); g.arc(X, Y, b.r, 0, 7); g.fill(); g.stroke(); g.fillStyle = 'rgba(255,255,255,.95)'; g.beginPath(); g.arc(X - b.r * .35, Y - b.r * .4, b.r * .22, 0, 7); g.fill(); } g.globalAlpha = 1; S.bubbles = S.bubbles.filter((b) => b.up < b.life); if (S.party > 0) { S.party -= dt; for (let i = 0; i < (reduced() ? 0 : 2); i++) bubble(); if (Math.random() < dt * 7) splash(Math.random(), 7); }
  // 유리와 놋쇠 테두리, 물 눈금
  tubPath(g); g.lineWidth = 5; g.strokeStyle = 'rgba(255,255,255,.62)'; g.stroke(); g.lineWidth = 1.4; g.strokeStyle = 'rgba(80,110,120,.5)'; g.stroke(); g.fillStyle = 'rgba(255,255,255,.34)'; g.beginPath(); g.moveTo(x + w * .05, y + 8); g.lineTo(x + w * .1, y + 8); g.lineTo(x + w * .115, y + h * .72); g.lineTo(x + w * .075, y + h * .66); g.fill();
  for (let i = 1; i <= MAX; i++) { const Y = y + h * (1 - T.k * i / MAX) - 2; g.fillStyle = i <= S.water ? '#8f2439' : 'rgba(143,36,57,.35)'; g.fillRect(x + w - (T.mob ? 19 : 28), Y - 1, T.mob ? 12 : 18, 2.4); }
  const rim = g.createLinearGradient(0, y - 24, 0, y - 6); rim.addColorStop(0, '#f8e3a4'); rim.addColorStop(.5, '#cf9f3c'); rim.addColorStop(1, '#8a621a'); g.fillStyle = rim; g.beginPath(); g.roundRect(x - 12, y - 22, w + 24, 14, 7); g.fill();
  const fx = x + w * .9, fs = T.mob ? .62 : 1; g.save(); g.translate(fx, y - 22); g.scale(fs, fs); g.fillStyle = rim; g.fillStyle = '#c4953a'; g.fillRect(16, -46, 13, 46); g.beginPath(); g.roundRect(-10, -56, 40, 13, 6); g.fill(); g.fillRect(-10, -50, 11, 17); g.fillStyle = '#f3d88e'; g.fillRect(18, -44, 3, 42); g.fillRect(-6, -54, 30, 2.6); g.fillStyle = '#8f2439'; g.beginPath(); g.roundRect(8, -70, 28, 11, 5); g.fill(); g.restore();
  g.fillStyle = 'rgba(110,205,206,.95)'; S.drops = S.drops.filter((q) => { q.v += 900 * dt; q.y += q.v * dt; g.beginPath(); g.ellipse(fx - 4 * fs, q.y, 2.6, 4.6, 0, 0, 7); g.fill(); if (q.y > (wet ? ly : y + h - 8)) { if (wet) splash(.89, 3); return false; } return true; });
  S.bugs = S.bugs.filter((b) => { b.t += dt; return !bug(g, b, t); });
  const bt = $('#duck'), r = T.px * .62; bt.style.cssText = `left:${x + w * d.x - r}px;top:${dy - r * 1.2}px;width:${r * 2}px;height:${r * 1.9}px`;
} });
let idleT = 0; function splashIdle(dt) { idleT -= dt; if (idleT < 0) { idleT = .5 + Math.random(); splash(Math.random(), (Math.random() - .5) * 3); } }

/* ---------- 조작 ---------- */
for (let i = 0; i < 26; i++) { const k = String.fromCharCode(65 + i), b = document.createElement('button'); b.type = 'button'; b.dataset.k = k; b.textContent = k; b.onclick = () => guess(k); $('#keys').append(b); }
{ const b = document.createElement('button'); b.type = 'button'; b.className = 'help'; b.textContent = '물 한 칸으로 귀띔'; b.onclick = helpMe; $('#keys').append(b); }
$('#cat').innerHTML = `<option value="-1">모든 갈래</option>${CATS.map((c, i) => `<option value="${i}">${c}</option>`).join('')}`; $('#cat').onchange = (e) => { S.cat = +e.target.value; S.recent = []; next(); };
$('#b-next').onclick = next; $('#b-book').onclick = book; $('#b-close').onclick = () => { $('#book').hidden = true; $('#b-book').focus(); }; audio.bindMute($('#b-mute'));
$('#duck').onclick = (e) => { if (e.detail) $('#duck').blur(); S.duck.sq = 1; S.duck.va += (Math.random() - .5) * 6; sfx.quack(.95 + Math.random() * .15); haptic(10); splash(S.duck.x, 7); };
addEventListener('keydown', (e) => { if (e.ctrlKey || e.metaKey || e.altKey || !$('#book').hidden) { if (e.key === 'Escape') $('#book').hidden = true; return; } if (document.activeElement?.tagName === 'SELECT') return; const m = /^Key([A-Z])$/.exec(e.code); if (m) { e.preventDefault(); guess(m[1]); } }); // 한글 자판 상태에서도 자리로 읽는다
next();
window.__lab = { S, WORDS, CATS, mem, shown, get T() { return T; } };
