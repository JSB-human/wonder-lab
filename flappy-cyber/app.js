import { loop, fitCanvas, audio, reduced, haptic, rng, $, clamp, lerp, damp } from '../lib/kit.js';
import { PAGES, Pen, UP, DOWN, SETS, sprite, paper, DOODLE, plane, sticker, canvas } from './ink.js';

const cv = $('#cv'), ctx = cv.getContext('2d'), lab = window.WonderLab, T = Math.PI * 2, rnd = (a, b) => a + Math.random() * (b - a);
const V = { w: 800, h: 640, s: 1, top: 34, bot: 570, px: 200 }; let vw = 0, vh = 0, dpr = 1, sheet = null, wood = null, flip = null;
const G = { mode: 'demo', x: 0, v: 190, t: 0, n: 0, page: 0, stars: 0, got: 0, of: 0, tape: 0, shake: 0, rest: 0, newBest: false, next: 0, made: 0 };
const P = { y: 300, vy: 0, roll: 0, crumple: 0, taped: 0, safe: 0, dead: 0, spin: 0 };
let gates = [], stars = [], doodles = [], trail = [], bits = [], notes = [], stamp = null, lastGap = 300;
const saved = (() => { const b = lab?.load?.()?.['flappy-cyber']?.best || {}, n = (v) => (Number.isFinite(+v) && +v > 0 ? +v : 0); return { best: n(b.score), dist: n(b.dist) }; })();
const pg = () => PAGES[G.page % PAGES.length], PER = 10, quiet = () => G.mode === 'demo';

/* ═════ 소리 ═════ */
const SC = [0, 2, 4, 7, 9], note = (i) => 392 * 2 ** ((SC[i % 5] + 12 * Math.floor(i / 5)) / 12);
const sfx = {
  flap() { audio.noise({ dur: .11, gain: .15, freq: 900, slideTo: 2300, q: .7 }); }, pass(i) { audio.noise({ dur: .05, gain: .07, freq: 3600, q: 2 }); audio.noise({ at: audio.now + .06, dur: .08, gain: .07, freq: 2800, q: 2 }); audio.tone({ freq: note(i % 10), dur: .16, gain: .09, type: 'triangle' }); },
  star() { [4, 6, 9].forEach((n, i) => audio.tone({ freq: note(n), at: audio.now + i * .055, dur: .24, gain: .09, send: .3 })); }, crash() { for (let i = 0; i < 6; i++) audio.noise({ at: audio.now + i * .035, dur: .06, gain: .26, freq: rnd(1500, 4200), q: .8 }); audio.tone({ freq: 150, slideTo: 80, dur: .15, gain: .2 }); },
  tape() { audio.noise({ dur: .22, gain: .22, freq: 2200, slideTo: 5200, q: 1.5 }); }, page() { audio.noise({ dur: .5, gain: .28, freq: 900, slideTo: 3800, q: .6 }); }, stamp() { audio.tone({ freq: 110, slideTo: 60, dur: .12, gain: .35 }); audio.noise({ dur: .06, gain: .2, band: 'lowpass', freq: 700 }); }
};

/* ═════ 자리 ═════ */
fitCanvas(cv, { onResize(w, h, d) {
  [vw, vh, dpr] = [w, h, d]; V.s = Math.min(h / 640, w / 420); if (w / V.s > 1300) V.s = w / 1300; if (h < 460) V.s = h / 520; V.w = w / V.s; V.h = h / V.s; V.top = 34; V.bot = V.h - 66 / V.s; V.px = Math.min(V.w * .3, 260); sheet = null; wood = desk(); repaint(); P.y = clamp(P.y, V.top + 40, V.bot - 40);
} });
function repaint() { sheet = paper(pg(), V.h, Math.min(2.4, V.s * dpr)); for (const g of gates) draw(g); for (const q of doodles) q.im = null; }
function desk() { const c = canvas(vw * dpr, Math.max(2, 80 * dpr)), x = c.getContext('2d'), R = rng(4); x.scale(dpr, dpr); x.fillStyle = '#b98a56'; x.fillRect(0, 0, vw, 80); for (let i = 0; i < 90; i++) { const y = R() * 80, a = R(); x.strokeStyle = a > .5 ? 'rgba(90,50,18,.16)' : 'rgba(255,220,160,.14)'; x.lineWidth = .6 + R() * 1.6; x.beginPath(); x.moveTo(0, y); for (let X = 0; X <= vw + 60; X += 60) x.lineTo(X, y + Math.sin(X * .006 + a * 9) * 4); x.stroke(); } return c; }
/* 그림은 필요할 때 한 번 그려 둔다. 틈이 움직여도 모자라지 않게 여유 있게 */
function draw(g) { const S = Math.min(2.2, V.s * dpr), Q = PAGES[g.page % 4], m = g.amp + 6; g.up = sprite(UP[g.k[0]], V.bot - g.y + g.gap / 2 + m, g.seed, Q, S, true); g.dn = sprite(DOWN[g.k[1]], g.y - g.gap / 2 - V.top + 40 + m, g.seed + 3, Q, S, false); g.S = S; }

/* ═════ 길 ═════ */
const level = () => G.page * PER + (G.made % PER);
function lay() {
  while (G.made < PER && G.next < G.x + V.w + 160) {
    const L = level(), e = 1 - Math.exp(-L / 26), gap = lerp(196, 138, e), span = 292 + (G.made === 0 ? 0 : rnd(-8, 34)), reach = lerp(130, 215, e), lo = V.top + gap / 2 + 62, hi = V.bot - gap / 2 - 62; let y = clamp(lastGap + rnd(-reach, reach), lo, hi); if (Math.abs(y - lastGap) < 34) y = clamp(lastGap + (y < (lo + hi) / 2 ? 80 : -80), lo, hi);
    const mv = L >= 12 && Math.random() < .2 + e * .3 ? rnd(26, 52) : 0, set = SETS[G.page % 4], g = { x: G.next, y, gap: gap + mv * .4, k: set[Math.floor(Math.random() * set.length)], seed: Math.floor(Math.random() * 9999), amp: mv, ph: Math.random() * T, w: rnd(1.2, 1.7), page: G.page, i: G.made }; g.y = clamp(y, lo + mv, hi - mv); draw(g); gates.push(g);
    if (G.made && G.made % 2 === 1) { const m = Math.random() < .5; stars.push(m ? { x: g.x - span / 2, y: clamp((lastGap + g.y) / 2 + rnd(-70, 70), V.top + 50, V.bot - 50), a: rnd(-.3, .3) } : { x: g.x, y: g.y + (Math.random() < .5 ? -1 : 1) * (g.gap / 2 - 34), g, a: rnd(-.3, .3), off: 0 }); const s = stars.at(-1); if (s.g) s.off = s.y - g.y; G.of++; }
    lastGap = g.y; G.next += span; G.made++;
  }
  while ((doodles.at(-1)?.x ?? G.x - 200) < G.x + V.w + 100) doodles.push({ x: (doodles.at(-1)?.x ?? G.x - 200) + rnd(130, 260), y: rnd(V.top + 60, V.bot - 60), k: Math.floor(Math.random() * DOODLE.length), s: rnd(.7, 1.2), a: rnd(-.25, .25), page: G.page });
}
const gy = (g) => g.y + Math.sin(G.t * g.w + g.ph) * g.amp;
function reset() { Object.assign(G, { x: 0, v: 190, n: 0, page: 0, stars: 0, got: 0, of: 0, tape: 0, shake: 0, rest: 0, newBest: false, next: V.px + 520, made: 0 }); Object.assign(P, { y: V.h * .45, vy: 0, crumple: 0, taped: 0, safe: 0, dead: 0, spin: 0 }); gates = []; stars = []; doodles = []; trail = []; notes = []; bits = []; stamp = null; flip = null; lastGap = V.h * .45; repaint(); lay(); }
function start() { audio.ensure(); reset(); G.mode = 'ready'; $('#card').hidden = true; notes.push({ x: V.px + 40, y: P.y - 92, s: '눌러서 날리기', t: 0, l: 99, id: 'go' }); if (saved.dist > 900) notes.push({ x: saved.dist, y: V.top + 74, s: `여기까지 왔었음 ↓`, t: 0, l: 1e9, red: 1, line: 1 }); }
function demo() { reset(); G.mode = 'demo'; }
function card(t, b, acts) { $('#c-title').textContent = t; $('#c-body').textContent = b; $('#c-acts').replaceChildren(...acts.map(([s, f, go]) => { const e = document.createElement('button'); e.className = 'k-btn' + (go ? ' k-btn--go' : ''); e.textContent = s; e.onclick = f; return e; })); $('#card').hidden = false; }
const intro = () => card('낙서장 비행', '한 번 누르면 한 번 떠올라요.\n낙서 사이로 비행기를 날려 보세요.', [['날리기', start, 1]]);
function pause() { if (G.mode === 'pause') { G.mode = G.was; $('#card').hidden = true; $('#b-pause').textContent = '멈춤'; return; } if (!['play', 'ready'].includes(G.mode)) return; G.was = G.mode; G.mode = 'pause'; $('#b-pause').textContent = '계속'; card('쉬는 시간', '별 스티커를 한 장에 세 개 넘게 모으면\n부딪혀도 한 번은 테이프로 붙여 줍니다.', [['계속 날기', pause, 1], ['처음부터', () => { $('#b-pause').textContent = '멈춤'; start(); }]]); }

/* ═════ 날기 ═════ */
const GRAV = 1320, LIFT = -392;
function flap() { if (G.mode === 'ready') { G.mode = 'play'; notes = notes.filter((n) => n.id !== 'go'); } if (G.mode !== 'play' && G.mode !== 'demo') return; if (P.dead || flip) return; P.vy = LIFT; P.roll = 1; if (!quiet()) { sfx.flap(); haptic(4); } for (let i = 0; i < 3; i++) bits.push({ x: G.x + V.px - 20 + rnd(-8, 8), y: P.y + 14, vx: rnd(-30, 10), vy: rnd(40, 90), t: 0, l: .35, k: 'puff', a: rnd(0, T) }); }
function hit(flo) {
  if (P.safe > 0 || P.dead) return; G.shake = 1; for (let i = 0; i < 12; i++) bits.push({ x: G.x + V.px + 16, y: P.y, vx: rnd(-160, 160), vy: rnd(-220, 80), t: 0, l: .7, k: 'scrap', a: rnd(0, T), c: i & 1 ? '#fff' : pg().pen }); if (!quiet()) { sfx.crash(); haptic([30, 30, 20]); }
  if (G.tape > 0) { G.tape--; P.taped = 1; P.safe = 1.7; P.vy = -300; if (flo) P.y = Math.min(P.y, V.bot - 60); sfx.tape(); notes.push({ x: G.x + V.px, y: P.y - 60, s: '테이프로 붙였어요', t: 0, l: 1.4 }); return; }
  if (quiet()) return demo(); P.dead = .001; P.vy = -230; G.mode = 'over'; G.newBest = G.n > saved.best; const d = Math.round(G.x + V.px); if (G.n) lab?.record({ score: G.n, dist: d, stars: G.stars }, (p, q) => q.score > (+p.score || 0) || (q.score === +p.score && q.dist > (+p.dist || 0))); saved.best = Math.max(saved.best, G.n); if (d > saved.dist) saved.dist = d;
  setTimeout(() => { if (G.mode === 'over') card(G.n ? `${G.n}칸 지났어요` : '첫 칸에서 콩', `${G.page + 1}번째 장 ${pg().n}, 별 스티커 ${G.stars}개.\n${G.newBest ? '지금까지 가장 멀리 날았어요.' : `가장 멀리 난 기록은 ${saved.best}칸이에요.`}`, [['다시 접기', start, 1], ['공유', () => lab?.share({ title: '낙서장 비행', text: `종이비행기로 낙서 ${G.n}칸을 지나고 별 스티커 ${G.stars}개를 모았어요.` })]]); $('#live').textContent = `${G.n}칸`; }, 1000);
}
function turn() { // 다음 장으로 넘긴다
  const snap = canvas(cv.width, cv.height); drawPage(snap.getContext('2d'), true); flip = { im: snap, t: 0 }; if (!quiet()) { sfx.page(); haptic(20); } const all = G.of ? G.got / G.of : 0, tape = G.got >= 3 && G.tape < 2; if (tape) G.tape++; stamp = { t: -.75, s: all >= .99 ? ['참', '잘했어요'] : all >= .5 ? ['잘', '했어요'] : ['검사', '했음'], got: G.got, of: G.of, tape, x: 0 };
  G.page++; G.made = 0; G.got = G.of = 0; gates = []; stars = []; doodles = []; trail = []; notes = notes.filter((n) => n.line && n.x > G.x); G.next = G.x + V.px + 640; repaint(); lay(); $('#live').textContent = `${pg().n}`;
}
function step(dt) {
  if (G.mode === 'pause') return; G.t += dt; G.shake = Math.max(0, G.shake - dt * 4); P.roll = damp(P.roll, 0, 7, dt); P.safe = Math.max(0, P.safe - dt); if (stamp) { const b = stamp.t; stamp.t += dt; if (b < 0 && stamp.t >= 0 && !quiet()) { sfx.stamp(); haptic(18); } if (stamp.t > 3) stamp = null; }
  if (P.dead) { P.dead += dt; P.crumple = Math.min(1, P.dead * 4); P.vy += GRAV * dt; P.y = Math.min(V.bot - 12, P.y + P.vy * dt); if (P.y >= V.bot - 12) P.vy = 0; else P.spin += dt * 7; return; }
  if (flip) { flip.t += dt / (reduced() ? .3 : .75); P.vy = 0; P.y = damp(P.y, V.h * .45, 5, dt); if (flip.t >= 1) { flip = null; P.vy = -200; } G.x += G.v * dt * .5; return; }
  if (G.mode === 'ready') { P.y = V.h * .45 + Math.sin(G.t * 3) * 9; P.vy = Math.cos(G.t * 3) * 60; return; } if (G.mode === 'over') return;
  const L = G.page * PER + gates.filter((g) => g.done).length; G.v = damp(G.v, lerp(190, 262, 1 - Math.exp(-L / 40)), 1, dt); G.x += G.v * dt; P.vy = Math.min(560, P.vy + GRAV * dt); P.y += P.vy * dt; if (quiet()) pilot(); if (P.y < V.top + 12) { P.y = V.top + 12; P.vy = Math.max(P.vy, 0); }
  if (P.y > V.bot - 12) { hit(true); if (P.dead || quiet()) return; } const px = G.x + V.px; if (!trail.length || px - trail.at(-1)[0] > 7) { trail.push([px - 26, P.y]); if (trail.length > 70) trail.shift(); }
  for (const g of gates) { const d = px - g.x; if (!g.done && d > 34) { g.done = 1; G.n++; if (!quiet()) { sfx.pass(g.i); haptic(6); } g.pop = 1; } if (g.pop) g.pop = Math.max(0, g.pop - dt * 3); if (Math.abs(d) < 74) { const y = gy(g), U = UP[g.k[0]].b, N = DOWN[g.k[1]].b; for (const [dx, dy] of [[28, 2], [12, -7], [-14, -9], [-14, 9], [8, 8]]) { const X = Math.abs(d + dx), up = P.y + dy - (y + g.gap / 2), dn = (y - g.gap / 2) - (P.y + dy); if ((up > 3 && X < (up < U[1] ? U[0] * clamp(.35 + up / U[1]) : U[2]) - 3) || (dn > 3 && X < (dn < N[1] ? N[0] * clamp(.35 + dn / N[1]) : N[2]) - 3)) { hit(); if (P.dead || quiet()) return; } } } }
  for (const s of stars) { if (s.g) s.y = gy(s.g) + s.off; if (!s.got && Math.hypot(s.x - px, s.y - P.y) < 34) { s.got = 1; G.stars++; G.got++; if (!quiet()) { sfx.star(); haptic(10); } for (let i = 0; i < 9; i++) bits.push({ x: s.x, y: s.y, vx: Math.cos(i * .7) * 130, vy: Math.sin(i * .7) * 130, t: 0, l: .45, k: 'ray', a: i * .7 }); } }
  gates = gates.filter((g) => g.x > G.x - 90); stars = stars.filter((s) => !s.got && s.x > G.x - 40); doodles = doodles.filter((q) => q.x > G.x - 90); if (G.made >= PER && !gates.some((g) => !g.done) && (!gates.length || gates.at(-1).x < px - 130)) turn(); else lay();
}
function pilot() { const px = G.x + V.px, g = gates.find((q) => q.x > px - 46), y = g ? gy(g) : V.h * .45; if (P.y > y + (g && Math.abs(g.x - px) < 130 ? 26 : 20) && P.vy > -60) flap(); }

/* ═════ 조작 ═════ */
cv.addEventListener('pointerdown', (e) => { if (['play', 'ready'].includes(G.mode)) { e.preventDefault(); audio.ensure(); flap(); } });
addEventListener('keydown', (e) => { if (e.metaKey || e.ctrlKey || e.target.closest?.('input,.wl-drawer-bg')) return; if (e.code === 'KeyP' || e.code === 'Escape') return pause(); if (!['Space', 'ArrowUp', 'KeyW'].includes(e.code)) return; if (['play', 'ready'].includes(G.mode)) { e.preventDefault(); if (e.target.tagName === 'BUTTON') e.target.blur(); if (!e.repeat) { audio.ensure(); flap(); } } else if (!e.repeat && e.target.tagName !== 'BUTTON' && !$('#card').hidden && G.mode !== 'pause') { e.preventDefault(); start(); } });
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); }); $('#b-pause').onclick = () => (G.mode === 'demo' ? start() : pause()); audio.bindMute($('#b-mute'));

/* ═════ 그리기 ═════ */
function drawPage(x, snap) {
  const k = V.s * dpr, Q = snap ? pg() : pg(), boil = reduced() ? 0 : Math.floor(G.t * 7) % 3; x.setTransform(k, 0, 0, k, 0, 0); const off = -(G.x % 480); for (let X = off; X < V.w; X += 480) x.drawImage(sheet, X, 0, 480.5, V.h);
  if (Q.kind === 'ruled') { x.strokeStyle = 'rgba(226,110,110,.65)'; x.lineWidth = 1.5; for (let i = Math.floor(G.x / 960); i < (G.x + V.w) / 960; i++) for (const o of [90, 95]) { x.beginPath(); x.moveTo(i * 960 + o - G.x, 0); x.lineTo(i * 960 + o - G.x, V.h); x.stroke(); } }
  for (const q of doodles) { const X = q.x - G.x; if (X > V.w + 60) continue; if (!q.im) { const S = Math.min(2, V.s * dpr); q.im = [0, 1, 2].map((v) => { const c = canvas(110 * S, 110 * S), y = c.getContext('2d'); y.scale(S, S); y.translate(55, 55); DOODLE[q.k](new Pen(y, q.k * 40 + v, Q)); return c; }); } x.save(); x.globalAlpha = Q.dark ? .2 : .16; x.translate(X, q.y); x.rotate(q.a); x.drawImage(q.im[boil], -55 * q.s, -55 * q.s, 110 * q.s, 110 * q.s); x.restore(); }
  for (const g of gates) { const X = g.x - G.x - 58, y = gy(g), S = g.S, a = g.up[boil], b = g.dn[boil], j = (g.pop || 0) * 5; if (X > V.w + 10) continue; x.drawImage(a, X, y + g.gap / 2 - 8 + j, a.width / S, a.height / S); x.drawImage(b, X, y - g.gap / 2 + 8 - b.height / S - j, b.width / S, b.height / S); }
  // 지나간 자리를 점선으로
  x.strokeStyle = Q.pen; x.lineWidth = 2; x.lineCap = 'round'; x.setLineDash([7, 9]); x.lineDashOffset = -(G.x % 16); x.globalAlpha = .55; x.beginPath(); trail.forEach(([a, b], i) => (i ? x.lineTo(a - G.x, b) : x.moveTo(a - G.x, b))); x.stroke(); x.setLineDash([]); x.globalAlpha = 1;
}
function pen(s, X, y, px, col, a = 1, rot = 0) { ctx.save(); ctx.translate(X, y); ctx.rotate(rot); ctx.globalAlpha = a; ctx.font = `${px}px "Nanum Pen Script", cursive`; ctx.fillStyle = col; ctx.fillText(s, 0, 0); ctx.restore(); }
function render(_, dt) {
  if (!sheet) return; const Q = pg(), k = V.s * dpr, sh = reduced() ? 0 : Math.sin(G.t * 80) * G.shake * 5; drawPage(ctx); ctx.setTransform(k, 0, 0, k, sh * dpr, 0);
  ctx.textAlign = 'center'; if (!quiet()) pen(String(G.n), V.w / 2, V.top + 112, 112, Q.pen, .92, -.03);
  for (const s of stars) { ctx.save(); ctx.translate(s.x - G.x, s.y); ctx.rotate(s.a + Math.sin(G.t * 3 + s.x) * .1); sticker(ctx, 15); ctx.restore(); }
  for (const n of notes) { n.t += dt; const a = clamp(n.t * 6) * clamp((n.l - n.t) * 3); pen(n.s, n.x - G.x, n.y - (n.line ? 0 : n.t < 9 ? n.t * 12 * (n.id ? 0 : 1) : 0), n.line ? 26 : 32, n.red ? Q.red : Q.pen, a, -.04); if (n.line) { ctx.strokeStyle = Q.red; ctx.lineWidth = 2.4; ctx.setLineDash([9, 8]); ctx.beginPath(); ctx.moveTo(n.x - G.x + 60, n.y + 10); ctx.lineTo(n.x - G.x + 56, V.bot); ctx.stroke(); ctx.setLineDash([]); } } notes = notes.filter((n) => n.t < n.l && n.x > G.x - 200);
  if (stamp && stamp.t > 0 && !flip) { const q = clamp(stamp.t * 9), z = lerp(1.7, 1, q), a = clamp((3 - stamp.t) * 3), X = Math.min(V.w * .66, V.w - 96), y = V.h * .5; ctx.save(); ctx.translate(X, y); ctx.rotate(-.18); ctx.scale(z, z); ctx.globalAlpha = a * .88; ctx.strokeStyle = ctx.fillStyle = Q.red; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(0, 0, 60, 0, T); ctx.stroke(); ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, 52, 0, T); ctx.stroke(); ctx.font = '34px "Nanum Pen Script", cursive'; ctx.fillText(stamp.s[0], 0, -8); ctx.fillText(stamp.s[1], 0, 24); ctx.restore(); pen(`별 ${stamp.got} / ${stamp.of}`, X, y + 100, 30, Q.pen, a); if (stamp.tape) pen('테이프 하나 받았어요', X - 10, y + 132, 27, Q.red, a); }
  // 비행기: 이것만 진짜 종이라서 공책에 그림자를 떨군다
  const X = V.px, z = P.dead ? 1 : 1.14, a = P.dead ? P.spin : clamp(P.vy / 620, -.5, .95) * .8, lift = P.dead ? 5 : 15 + P.roll * 7; if (!(P.safe > 0 && Math.sin(G.t * 34) > .4)) { ctx.save(); ctx.translate(X + lift * .7, P.y + lift); ctx.rotate(a); ctx.scale(z, z); ctx.globalAlpha = Q.dark ? .5 : .2; ctx.fillStyle = Q.dark ? '#000' : '#4a3a20'; ctx.beginPath(); ctx.moveTo(34, 2); ctx.lineTo(-31, -15 - P.roll * 8); ctx.lineTo(-22, 0); ctx.lineTo(-18, 15); ctx.fill(); ctx.restore(); ctx.save(); ctx.translate(X, P.y); ctx.rotate(a); ctx.scale(z, z); plane(ctx, P.roll - clamp(P.vy / 900, 0, .5), P.crumple * .6, P.taped); ctx.restore(); }
  for (const b of bits) { b.t += dt; const q = clamp(1 - b.t / b.l); b.x += b.vx * dt; b.y += b.vy * dt; ctx.save(); ctx.translate(b.x - G.x, b.y); ctx.globalAlpha = q; if (b.k === 'scrap') { b.vy += 600 * dt; ctx.rotate(b.a + b.t * 9); ctx.fillStyle = b.c; ctx.fillRect(-4, -3, 8, 6); } else { ctx.rotate(b.a); ctx.strokeStyle = b.k === 'ray' ? '#f0a81c' : Q.pen; ctx.lineWidth = b.k === 'ray' ? 3 : 1.8; ctx.beginPath(); if (b.k === 'ray') { ctx.moveTo(0, 0); ctx.lineTo(10, 0); } else ctx.arc(0, 0, 5 + b.t * 18, 0, 2.4); ctx.stroke(); } ctx.restore(); } bits = bits.filter((b) => b.t < b.l);
  if (flip) { const q = flip.t * flip.t * (3 - 2 * flip.t), c = Math.cos(q * Math.PI / 2 * 1.02), H = V.h * Math.max(.002, c), n = 26; for (let i = 0; i < n; i++) { const u = i / n, bend = Math.sin(q * Math.PI) * 60 * Math.sin(u * Math.PI); ctx.drawImage(flip.im, 0, cv.height * u, cv.width, cv.height / n + 1, -bend * .16 * u, u * H, V.w * (1 + u * q * .07), H / n + .8); ctx.fillStyle = `rgba(40,30,20,${.32 * q * (.4 + u * .6)})`; ctx.fillRect(-bend * .16 * u, u * H, V.w * (1 + u * q * .07), H / n + .8); } const g = ctx.createLinearGradient(0, H, 0, H + 60); g.addColorStop(0, 'rgba(40,30,20,.35)'); g.addColorStop(1, 'rgba(40,30,20,0)'); ctx.fillStyle = g; ctx.fillRect(0, H, V.w, 60); }
  // 책상과 스프링
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0); const by = V.bot * V.s; ctx.drawImage(wood, 0, by, vw, 80); for (let i = 3; i > 0; i--) { ctx.fillStyle = i & 1 ? '#efe9d8' : '#cfc6b0'; ctx.fillRect(0, by + i * 2.4 - 2.4, vw, 2.4); } const g = ctx.createLinearGradient(0, by + 7, 0, by + 24); g.addColorStop(0, 'rgba(50,28,8,.45)'); g.addColorStop(1, 'rgba(50,28,8,0)'); ctx.fillStyle = g; ctx.fillRect(0, by + 7, vw, 17);
  const s = Math.max(.72, V.s * .9), gap = 30 * s; for (let x = gap * .5; x < vw; x += gap) { ctx.fillStyle = '#4e3b26'; ctx.beginPath(); ctx.arc(x, 21 * s, 5.4 * s, 0, T); ctx.fill(); ctx.strokeStyle = '#5c6068'; ctx.lineWidth = 4.6 * s; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x, 20 * s); ctx.quadraticCurveTo(x - 9 * s, 2 * s, x + 2 * s, -8 * s); ctx.stroke(); ctx.strokeStyle = '#e8ebef'; ctx.lineWidth = 1.5 * s; ctx.beginPath(); ctx.moveTo(x - 1.4 * s, 17 * s); ctx.quadraticCurveTo(x - 9 * s, 2 * s, x + s, -8 * s); ctx.stroke(); }
  if (!quiet() && (G.tape || G.stars)) { ctx.save(); ctx.translate(30, 62); sticker(ctx, 11); ctx.restore(); ctx.textAlign = 'left'; pen(String(G.stars), 50, 71, 30, Q.pen); for (let i = 0; i < G.tape; i++) { ctx.fillStyle = '#d9a93f'; ctx.beginPath(); ctx.arc(94 + i * 28, 62, 11, 0, T); ctx.arc(94 + i * 28, 62, 5, 0, T, true); ctx.fill(); } }
}
demo(); intro(); document.fonts?.load?.('30px "Nanum Pen Script"', '가');
window.__lab = { G, P, V, saved, get gates() { return gates; }, get stars() { return stars; }, get flip() { return flip; }, gy, start, flap, step, toPage(n) { G.page = n; G.made = 0; G.got = G.of = 0; gates = []; stars = []; doodles = []; G.next = G.x + V.px + 500; repaint(); lay(); }, turn() { G.got = 5; G.of = 5; turn(); }, end() { G.made = PER; gates.forEach((g) => { g.done = 1; }); gates = []; } };
loop({ hz: 120, step, render });
