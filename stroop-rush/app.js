import { $, $$, clamp, lerp, damp, loop, fitCanvas, audio, reduced, savePNG, haptic, rng } from '../lib/kit.js';
import { fx } from '../lib/fx.js';
const WL = window.WonderLab;
const INK = [['빨강', '#c4261d'], ['파랑', '#1c4c9c'], ['노랑', '#e2a400'], ['검정', '#22211e']]; // 초록 대신 먹색: 적록 색각에서도 가려진다
const SLUG = 'stroop-rush', TASK = { ink: ['글자의 뜻은 잊고, <b>찍힌 잉크 색</b>을 고르세요.', '뜻 고르기로 바꾸기'], word: ['이번엔 거꾸로예요. 잉크 색은 잊고 <b>글자의 뜻</b>을 고르세요.', '잉크 색 고르기로 바꾸기'] };
const S = { task: 'ink', phase: 'loading', cur: null, plan: [], log: [], t: 0, wait: 0, onset: 0, period: 1 / 60, slide: 0, out: null, flights: [], res: null, resA: 0, streak: 0, hit: 0, age: 0, late: false, seed: 1 };
const kept = (() => { const e = WL?.load?.()?.[SLUG] || {}, ok = (v) => (Number.isFinite(v) && Math.abs(v) < 3000 ? v : null); return { ink: ok(e.gapInk), word: ok(e.gapWord), best: ok(e.best?.ms) }; })();

/* ---------- 시행 계획: 일치 12장(색마다 3) + 불일치 12장(짝 12가지를 한 번씩). 어느 색이든 여섯 번씩 나온다 ---------- */
function makePlan() {
  const all = []; for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { if (i === j) for (let k = 0; k < 3; k++) all.push({ w: i, c: i }); else all.push({ w: i, c: j }); }
  const rnd = () => crypto.getRandomValues(new Uint32Array(1))[0] / 2 ** 32;
  for (let tries = 0; tries < 400; tries++) {
    for (let i = all.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [all[i], all[j]] = [all[j], all[i]]; }
    if (all.every((q, i) => i < 1 || !(q.c === all[i - 1].c && q.w === all[i - 1].w)) && all.every((q, i) => i < 2 || !(q.c === all[i - 1].c && q.c === all[i - 2].c))) break;
  }
  return all.slice();
}
const med = (a) => { if (!a.length) return NaN; const s = [...a].sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
export function summary(log) {
  const ok = log.filter((q) => q.ok), same = ok.filter((q) => q.w === q.c).map((q) => q.rt), diff = ok.filter((q) => q.w !== q.c).map((q) => q.rt);
  return { n: log.length, ok: ok.length, acc: log.length ? ok.length / log.length : 0, same: med(same), diff: med(diff), gap: med(diff) - med(same), all: med(ok.map((q) => q.rt)) };
}

/* ---------- 소리: 활판이 내려찍고, 깡통 뚜껑이 튀고, 잉크가 철퍽 떨어진다 ---------- */
const wob = (v, k = .08) => v * (1 - k + Math.random() * k * 2);
let lastSquish = 0;
const sfx = {
  paper() { audio.noise({ dur: .16, gain: .045, freq: wob(3200), slideTo: 1500, q: .6 }); },
  stamp(k = 1) { audio.noise({ dur: .05, gain: .17 * k, band: 'lowpass', freq: wob(900) }); audio.tone({ freq: wob(118), slideTo: 56, dur: .12, gain: .26 * k }); audio.noise({ at: audio.now + .015, dur: .03, gain: .05 * k, freq: 2300 }); },
  lid(pan = 0, k = 1) { audio.tone({ freq: wob(430), slideTo: 900, dur: .055, gain: .11 * k, attack: .002, pan }); audio.tone({ freq: wob(2150), type: 'triangle', dur: .16, gain: .03 * k, pan, send: .2 }); },
  splat(k = 1, pan = 0, late = 0) { const at = audio.now + late; audio.noise({ at, dur: .1 + .1 * k, gain: .15 * k, band: 'lowpass', freq: wob(1300, .2), slideTo: 180, q: 1.4, pan }); audio.tone({ at, freq: wob(300, .2), slideTo: 95, dur: .09, gain: .1 * k, pan }); },
  squish(pan = 0) { const n = performance.now(); if (n - lastSquish < 75) return; lastSquish = n; audio.tone({ freq: wob(190, .25), slideTo: 420 + Math.random() * 240, dur: .06, gain: .1, attack: .008, pan }); audio.noise({ dur: .07, gain: .07, band: 'lowpass', freq: wob(1100, .3), slideTo: 260, q: 2, pan }); },
  ok(n) { const s = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24][Math.min(n, 10)]; audio.tone({ freq: 392 * 2 ** (s / 12), type: 'triangle', dur: .16, gain: .09, send: .18 }); if (n > 2) audio.tone({ at: audio.now + .05, freq: 392 * 2 ** ((s + 7) / 12), type: 'triangle', dur: .13, gain: .05, send: .2 }); },
  no() { audio.tone({ freq: wob(138), slideTo: 82, dur: .24, gain: .2 }); audio.noise({ dur: .18, gain: .1, freq: 2400, slideTo: 700, q: .5 }); },
  drop() { audio.tone({ freq: wob(620, .3), slideTo: 1150, dur: .045, gain: .03, pan: Math.random() - .5 }); }
};

/* ---------- 진행 ---------- */
const calm = () => reduced(), rand = (a, b) => a + Math.random() * (b - a);
function deal() { S.slide = 0; S.cur = { ...S.plan[S.log.length], rub: [] }; S.phase = 'blank'; S.t = 0; S.wait = S.fast ? .28 : .36 + Math.random() * .42; document.body.classList.remove('is-demo'); sfx.paper(); }
function start(task = S.task) { S.task = task; S.log = []; S.flights = []; S.res = null; S.resA = 0; S.plan = makePlan(); S.streak = S.run = 0; S.late = false; stains.splice(0, Math.max(0, stains.length - 36)); S.best = Infinity; $('#res').hidden = true; $('#tins').inert = false; $('#lead').innerHTML = TASK[task][0]; $('#b-task').textContent = TASK[task][1]; $('#cv').hidden = false;
  document.body.classList.remove('is-done'); document.body.classList.add('is-demo'); if (L.done) layout();
  S.cur = { w: 1, c: 0, demo: true, rub: [] }; S.phase = 'demo'; S.slide = 1; S.onset = performance.now(); S.hit = 1; S.age = 0; }
const tinTop = (i) => { const r = $$('.tin')[i].getBoundingClientRect(); return [r.left + r.width / 2, r.top + 6, r.width]; };
function openLid(i, c) { const b = $$('.tin')[i]; b.style.setProperty('--ink', INK[c][1]); b.classList.remove('pop'); void b.offsetWidth; b.classList.add('pop'); clearTimeout(b._lid); b._lid = setTimeout(() => b.classList.remove('pop'), 460); }
function answer(i, at) {
  if (S.phase !== 'word' && S.phase !== 'demo') { if (S.phase === 'blank' && S.log.length) WL?.toast('아직 글자가 찍히기 전이에요.', 900); return; }
  audio.ensure(); const q = S.cur, want = S.task === 'ink' ? q.c : q.w, ok = i === want, b = $$('.tin')[i], [tx, ty, tw] = tinTop(i), pan = clamp(tx / W * 2 - 1, -1, 1) * .6;
  if (!q.demo && at - S.onset < 120) return;                         // 보고 누른 것이 아니다
  b.classList.add('press'); setTimeout(() => b.classList.remove('press'), 90);
  if (!ok) { b.classList.remove('wrong'); void b.offsetWidth; b.classList.add('wrong'); const r = $$('.tin')[want]; r.classList.add('right'); setTimeout(() => r.classList.remove('right'), 420); openLid(want, want); sfx.no(); haptic([18, 30, 18]); S.streak = 0; }
  else { S.streak++; S.run = Math.max(S.run, S.streak); openLid(i, want); sfx.lid(pan); sfx.ok(S.streak - 1); sfx.splat(.6 + Math.min(S.streak, 10) * .05, pan, .1); haptic(8); jet(tx, ty, tw, INK[want][1], 1 + Math.min(S.streak, 12) * .07); }
  if (q.demo) { if (!ok) { WL?.toast(S.task === 'ink' ? '뜻은 파랑이지만 잉크는 빨강이에요.' : '잉크는 빨강이지만 뜻은 파랑이에요.', 1800); return; } S.out = { ...q, a: 0, ok, seed: S.seed++, k: want }; deal(); return; }
  const rec = { ...q, rt: at - S.onset, ok }; delete rec.rub; S.log.push(rec); S.out = { ...q, a: 0, ok, seed: S.seed++, k: ok ? want : i };
  S.flights.push({ ...rec, a: 0, n: S.log.length }); S.swing = 1;
  if (ok) { const fast = rec.rt < S.best && S.log.length > 4; S.best = Math.min(S.best, rec.rt); fx.pop(L.sx + L.sw / 2, L.sy + L.sh * .86, `${(rec.rt / 1000).toFixed(2)}초${fast ? ' 가장 빨라요' : ''}`, { size: fast ? 27 : 21, color: '#fffdf6', edge: '#23241f', life: fast ? 1 : .7 }); }
  if (S.log.length === S.plan.length) finish(); else deal();
}
function finish() {
  S.phase = 'done'; const r = S.res = summary(S.log); S.slide = 0; $('#tins').inert = true; fountain();
  const enough = r.acc >= .8 && Number.isFinite(r.gap), key = S.task === 'ink' ? 'gapInk' : 'gapWord';
  if (enough) { kept[S.task] = r.gap; WL?.record({ [key]: Math.round(r.gap) }); if (S.task === 'ink' && r.acc >= .9) { const ms = Math.round(r.all); if (kept.best === null || ms < kept.best) kept.best = ms; WL?.record({ ms, gap: Math.round(r.gap) }, (p, n) => !(p.ms <= n.ms)); } }
  const g = Math.round(r.gap), other = S.task === 'ink' ? '색' : '뜻';
  $('#r-big').textContent = !enough ? '글자에 속았어요' : g > 0 ? `${g}ms 붙잡혔어요` : '붙잡히지 않았어요';
  $('#r-txt').textContent = !enough ? `스물네 장 중 ${r.ok}장을 맞혔어요. 조금 천천히 해도 괜찮아요.` : g > 0 ? `뜻과 색이 다를 때 ${(r.gap / 1000).toFixed(2)}초쯤 더 걸렸어요. 읽지 않으려 해도 읽혔나 봐요.` : `뜻과 색이 달라도 ${other}을 고르는 데 더 걸리지 않았어요. 한 판이라 우연일 수도 있어요.`;
  $('#r-cmp').textContent = kept.ink !== null && kept.word !== null ? `가장 최근 차이: 색 고르기 ${Math.round(kept.ink)}ms, 뜻 고르기 ${Math.round(kept.word)}ms` : `24장 중 ${r.ok}장 정답. ${S.task === 'ink' ? '왼쪽 위 단추로 뜻 고르기도 해 보고' : '색 고르기도 해 보고'} 차이를 견줘 보세요.`;
  if (W < 860 && !(kept.ink !== null && kept.word !== null)) $('#r-cmp').textContent = `24장 중 ${r.ok}장 정답, ${S.run}장까지 이어 맞혔어요. 이제 ${S.task === 'ink' ? '뜻' : '색'} 고르기로 바꿔 견줘 보세요.`;
  setTimeout(() => { if (S.phase !== 'done') return; S.late = true; S.slide = calm() ? 1 : 0; document.body.classList.add('is-done'); layout(); if (L.mob) S.flights.forEach((f) => { f.a = 0; }); sfx.paper(); }, calm() ? 20 : 820);
  setTimeout(() => { if (S.phase === 'done') { sfx.stamp(1.1); S.hit = 1; $('#res').hidden = false; $('#b-again').focus({ preventScroll: true }); } }, calm() ? 50 : 1080);
}

/* ---------- 활판 글자: 잉크가 고르게 묻지 않고 가장자리가 눌린다 ---------- */
let W = 0, H = 0, D = 1, L = {}, sprites = {}, benchReady = false;
const FONT = '"Black Han Sans", "Noto Sans KR", sans-serif';
function press(text, color, px, seed) {
  const c = document.createElement('canvas'), w = Math.ceil(px * (text.length + .5) * D), h = Math.ceil(px * 1.35 * D), g = c.getContext('2d'), R = rng(seed); c.width = w; c.height = h;
  g.font = `400 ${px * D}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = color; g.fillText(text, w / 2, h * .53);
  g.globalCompositeOperation = 'source-atop';
  g.globalAlpha = .28; g.strokeStyle = '#1a1512'; g.lineWidth = px * D * .02; g.strokeText(text, w / 2, h * .53);
  for (let i = 0; i < 90; i++) { g.globalAlpha = .05; g.fillStyle = R() < .6 ? '#fff' : '#000'; g.beginPath(); g.ellipse(R() * w, R() * h, px * D * (.05 + R() * .22), px * D * (.03 + R() * .08), R() * 3, 0, 7); g.fill(); }
  g.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 1500; i++) { g.globalAlpha = .15 + R() * .5; const r = R() ** 5 * px * D * .012 + .4; g.fillRect(R() * w, R() * h, r * 2, r * 1.4); }
  g.globalAlpha = .1; for (let i = 0; i < 26; i++) { const y = R() * h; g.fillRect(R() * w * .5, y, w * (.2 + R() * .5), .7 * D); }
  return { c, w: w / D, h: h / D };
}
const drip = {}; // 글자마다 잉크가 흘러내릴 자리 (획의 맨 아래)
function findDrips(w) {
  const s = sprites[`${w}0`], k = s.c, d = k.getContext('2d').getImageData(0, 0, k.width, k.height).data, out = [], step = Math.max(2, Math.round(3 * D));
  for (let x = 0; x < k.width; x += step) for (let y = k.height - 1; y > 0; y -= 2) if (d[(y * k.width + x) * 4 + 3] > 200) { out.push([x / D - s.w / 2, y / D - s.h / 2]); break; }
  const R = rng(w + 41), low = out.filter(([, y], i) => out.slice(Math.max(0, i - 3), i + 4).every((o) => o[1] <= y + 1)), pick = [];
  for (let n = 0; n < 60 && pick.length < 6 && low.length; n++) { const p = low[(R() * low.length) | 0]; if (pick.every((o) => Math.abs(o[0] - p[0]) > s.w * .075)) pick.push([p[0], p[1] - 2, .5 + R() * .8, R() * .5, .7 + R() * .6]); }
  drip[w] = pick;
}
let madePx = 0;
function build() { if (madePx !== L.px || !sprites['00']) { madePx = L.px; sprites = {}; INK.forEach(([w], i) => INK.forEach(([, c], j) => { sprites[`${i}${j}`] = press(w, c, L.px, i * 4 + j + 1); })); INK.forEach((_, i) => findDrips(i)); } drawBench(); }

function layout() {
  const mob = W <= 860 || (W >= 600 && W <= 1000 && H <= 500), done = S.late;
  if (W >= 600 && W <= 1000 && H <= 500) { const x = 218, w = W - x - 14, sh = H - 8 - 64 - 84; L = { mob, done, ruler: true, x, w, sx: x, sy: 8, sw: w, sh, rx: x, rw: w, ry: 8 + sh + 42, rh: 76 }; }
  else if (mob) { // 놀 때는 종이를 크게 펴고 찍은 장을 줄에 넌다. 끝나면 깡통이 비켜나고 자가 나온다
    const top = 102, tins = (H <= 720 ? 60 : 74) * 2 + 10, end = done ? H - 68 - 34 : H - 68 - 14 - tins, rule = done ? 116 : 52, sh = Math.max(150, end - top - rule);
    L = { mob, done, ruler: done, x: 14, w: W - 28, sx: 14, sy: top, sw: W - 28, sh, rx: 14, rw: W - 28, ry: top + sh + rule * .5 + 4, rh: rule, line: top + sh + 15 };
  } else { const x = 364, w = Math.min(W - x - 48, 980), ox = x + (W - x - 48 - w) / 2, tinsTop = H - 126, rule = 168, sh = tinsTop - rule - 34 - 18; L = { mob, done, ruler: true, x: ox, w, sx: ox, sy: 34, sw: w, sh, rx: ox, rw: w, ry: 34 + sh + rule * .52 + 4, rh: rule }; }
  L.px = done && madePx ? madePx : Math.min(L.sw * (mob ? .43 : .36), L.sh * .62); const st = document.documentElement.style;
  for (const [k, v] of [['--x', L.x], ['--w', L.w], ['--sx', L.sx], ['--sy', L.sy], ['--sw', L.sw], ['--sh', L.sh]]) st.setProperty(k, `${v}px`);
  if (S.phase !== 'loading') build();
}

/* ---------- 잉크 얼룩 ---------- */
function splat(g, x, y, r, c, seed, wet = 1) {
  const R = rng(seed * 7919 + 13), n = 15 + (R() * 7 | 0), pts = [], spot = Math.min(r * .13, 3 + r * .045);
  for (let i = 0; i < n; i++) { const a = (i + R() * .5) / n * Math.PI * 2, spike = i % 2 && R() < .62, m = r * (spike ? .92 + R() * .5 : .6 + R() * .14); pts.push([x + Math.cos(a) * m, y + Math.sin(a) * m, spike ? spot * (.7 + R() * .7) : 0]); }
  g.fillStyle = c; g.beginPath(); for (let i = 0; i <= n; i++) { const p = pts[i % n], q = pts[(i + 1) % n], mx = (p[0] + q[0]) / 2 * .78 + x * .22, my = (p[1] + q[1]) / 2 * .78 + y * .22; if (!i) g.moveTo(mx, my); else g.quadraticCurveTo(p[0], p[1], mx, my); } g.fill();
  for (const [px, py, b] of pts) if (b) { g.beginPath(); g.arc(px * .94 + x * .06, py * .94 + y * .06, b, 0, 7); g.fill(); }
  for (let i = 0; i < 18; i++) { const a = R() * 6.283, d = r * (.95 + R() ** 1.6 * 1.3), s = spot * (.15 + R() ** 2 * 1.1); g.beginPath(); g.ellipse(x + Math.cos(a) * d, y + Math.sin(a) * d, s * (1 + R() * 1.2), s, a, 0, 7); g.fill(); }
  if (wet && r > 9) { g.fillStyle = 'rgba(255,255,255,.3)'; g.beginPath(); g.ellipse(x - r * .2, y - r * .24, r * .2, r * .07, -.6, 0, 7); g.fill(); }
}
const stains = [], drops = []; // stains: 작업대에 남는 얼룩(화면 비율), drops: 날아가는 잉크 방울
function stain(x, y, r, c) { if (stains.length > 110) stains.shift(); const s = { x: x / W, y: y / H, r, c, seed: S.seed++ }; stains.push(s); splat(bx, x, y, r, c, s.seed); if (L.ruler && Math.abs(y - L.ry) < r * 2.6 + 14) drawRuler(bx); }
function onPaper(x, y) { return x > L.sx && x < L.sx + L.sw && y > L.sy && y < L.sy + L.sh; }
/** 종이 밖 작업대에서 얼룩이 앉을 곳 */
function benchSpot() {
  for (let i = 0; i < 30; i++) { const x = Math.random() * W, y = L.sy + Math.random() * (H - L.sy - 8); if (!L.mob && x < 350 && y < H * .56) continue; if (!onPaper(x, y)) return [x, y]; }
  return [W - 20, H - 30];
}
function jet(x, y, w, c, k) {
  if (calm()) return; const X = L.sx + L.sw / 2, Y = L.sy + L.sh * .5, n = Math.round(20 * k);
  for (let i = 0; i < n; i++) { const T = rand(.16, .3), gx = X + rand(-.42, .42) * L.sw, gy = Y + rand(-.4, .4) * L.sh, x0 = x + rand(-.25, .25) * w; drops.push({ x: x0, y, vx: (gx - x0) / T, vy: (gy - y) / T - 700 * T, r: rand(2, 6.5) * (L.mob ? 1 : 1.5), c, t: 0, life: T, land: i < 2 }); }
}
function fountain() { // 스물네 장을 다 찍으면 깡통 넷이 한꺼번에 솟는다
  sfx.stamp(); if (calm()) { fx.win(); return; }
  INK.forEach(([, c], i) => { const [x, y] = tinTop(i); setTimeout(() => { if (S.phase !== 'done') return; openLid(i, i); sfx.lid(x / W * 1.4 - .7); sfx.splat(1.1, x / W * 1.4 - .7, .3); for (let k = 0; k < (L.mob ? 26 : 38); k++) { const vy = -rand(.75, 1.65) * Math.sqrt(H) * 40, T = rand(.5, 1.1); drops.push({ x, y, vx: rand(-1, 1) * W * .5, vy, r: rand(2.5, 9) * (L.mob ? 1 : 1.4), c, t: -rand(0, .25), life: T, land: k % 3 === 0 }); } }, i * 95); });
  setTimeout(() => { if (S.phase === 'done') fx.win(); }, 260); haptic([14, 40, 14, 40, 26]);
}
function stepDrops(g, dt) {
  for (let i = drops.length - 1; i >= 0; i--) {
    const d = drops[i]; d.t += dt; if (d.t < 0) continue; d.vy += 1400 * dt; d.x += d.vx * dt; d.y += d.vy * dt;
    if (d.t >= d.life || d.y > H + 20) { if (d.land && d.y < H) { const [x, y] = onPaper(d.x, d.y) || d.y < L.sy ? benchSpot() : [d.x, d.y]; stain(x, y, d.r * rand(2.6, 5), d.c); } drops.splice(i, 1); continue; }
    const v = Math.hypot(d.vx, d.vy) || 1, ux = d.vx / v, uy = d.vy / v, tail = Math.min(v * .035, 46) + d.r; g.fillStyle = d.c; g.beginPath(); g.moveTo(d.x - uy * d.r, d.y + ux * d.r); g.lineTo(d.x - ux * tail, d.y - uy * tail); g.lineTo(d.x + uy * d.r, d.y - ux * d.r); g.fill(); g.beginPath(); g.arc(d.x, d.y, d.r, 0, 7); g.fill();
  }
}

/* ---------- 작업대 ---------- */
const bench = $('#bench'), bx = bench.getContext('2d');
function sort(g, x, y, s, ch, a, R) { // 납 활자 하나: 글자는 거울상
  g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = 'rgba(30,32,28,.3)'; g.fillRect(-s / 2 + 3, -s / 2 + 5, s, s);
  const q = g.createLinearGradient(-s / 2, -s / 2, s / 2, s / 2); q.addColorStop(0, '#a9adac'); q.addColorStop(1, '#73787a'); g.fillStyle = q; g.fillRect(-s / 2, -s / 2, s, s);
  g.fillStyle = 'rgba(255,255,255,.45)'; g.fillRect(-s / 2, -s / 2, s, 1.6); g.fillRect(-s / 2, -s / 2, 1.6, s); g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(-s / 2, s / 2 - 1.6, s, 1.6); g.fillRect(s / 2 - 1.6, -s / 2, 1.6, s);
  g.scale(-1, 1); g.font = `400 ${s * .76}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = 'rgba(0,0,0,.45)'; g.fillText(ch, 1.4, s * .05 + 1.6); g.fillStyle = R() < .3 ? '#dfe3e2' : '#c4c9c8'; g.fillText(ch, 0, s * .05); g.restore();
}
function drawBench() {
  const g = bx, R = rng(77), w = W, h = H; g.clearRect(0, 0, w, h);
  const q = g.createLinearGradient(0, 0, w * .6, h); q.addColorStop(0, '#f0e9da'); q.addColorStop(1, '#d9ccb2'); g.fillStyle = q; g.fillRect(0, 0, w, h);
  for (let i = 0; i < w * h / 260; i++) { g.fillStyle = `rgba(${R() < .5 ? '255,255,255' : '96,72,40'},${R() * .085})`; g.fillRect(R() * w, R() * h, 1 + R() * 2, 1 + R() * 2); }
  g.strokeStyle = 'rgba(255,255,255,.22)'; for (let i = 0; i < 9; i++) { g.lineWidth = .6 + R() * 1.6; g.beginPath(); let x = R() * w, y = R() * h; g.moveTo(x, y); for (let k = 0; k < 12; k++) { x += 20 + R() * 40; y += (R() - .45) * 40; g.lineTo(x, y); } g.stroke(); }
  const chars = '가나다라마바사아자차카타파하글말꽃봄별달밤비눈길집책종이잉크색물빛손';
  const smear = (x, y, c, s) => { g.fillStyle = c; for (let i = 0; i < 26; i++) { g.globalAlpha = .1; g.beginPath(); g.ellipse(x + (R() - .5) * s, y + (R() - .5) * s * .5, s * (.2 + R() * .3), s * (.03 + R() * .08), -.25, 0, 7); g.fill(); } g.globalAlpha = 1; };
  // 먼저 찍던 사람이 남긴 마른 얼룩
  g.globalAlpha = .9; for (const [fx0, fy, r, k] of L.mob ? [[.93, .965, 34, 0], [.66, .985, 20, 2], [.02, .63, 26, 1], [.985, .655, 22, 2], [.47, .73, 13, 3], [.99, .2, 17, 1]] : [[.985, .05, 60, 1], [.235, .9, 58, 0], [.985, .77, 52, 2], [.03, .9, 40, 3], [.275, .42, 30, 2], [.6, .985, 34, 1]]) splat(g, fx0 * w, fy * h, r, INK[k][1], (fx0 * 977 + r) | 0, 0); g.globalAlpha = 1;
  if (!L.mob) {
    smear(250, H * .62, INK[0][1], 120); smear(150, H * .69, INK[1][1], 100); smear(300, H * .75, INK[2][1], 90);
    let k = 0; const s = 38, y0 = H * .565; for (let r = 0; r < 5; r++) for (let c = 0; c < 4; c++) { if (R() < .22) continue; sort(g, 58 + c * (s + 2) + (r > 3 ? R() * 14 : 0), y0 + r * (s + 2), s, chars[(k += 7) % chars.length], r > 3 ? (R() - .5) * .7 : (R() - .5) * .04, R); }
    sort(g, 262, H * .61, 46, '색', .4, R); sort(g, 318, H * .7, 40, '뜻', -.5, R);
  }
  for (const s of stains) splat(g, s.x * w, s.y * h, s.r, s.c, s.seed);
  if (L.ruler) drawRuler(g, true);
}
function drawRuler(g, first) { // 놋쇠 자 (얼룩이 덮은 뒤 다시 그릴 때는 그림자를 빼서 겹쳐 검어지지 않게)
  const { rx, rw, ry } = L, ry0 = ry - 13, m = g.createLinearGradient(0, ry0, 0, ry0 + 26); m.addColorStop(0, '#e7cf8c'); m.addColorStop(.35, '#c9a753'); m.addColorStop(.6, '#dcbf72'); m.addColorStop(1, '#a5843a');
  if (first) { g.fillStyle = 'rgba(66,48,24,.28)'; g.fillRect(rx - 2, ry0 + 6, rw + 8, 26); } g.fillStyle = m; g.fillRect(rx - 4, ry0, rw + 8, 26); g.fillStyle = 'rgba(255,255,255,.5)'; g.fillRect(rx - 4, ry0, rw + 8, 1.2);
  g.fillStyle = '#33270c'; g.font = '700 13px "Gowun Batang", serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  for (let t = T0; t <= T1; t += 50) { const x = xOf(t), big = t % 200 === 0; g.fillRect(x - .5, ry0, 1, big ? 8 : 4); g.fillRect(x - .5, ry0 + 26 - (big ? 5 : 3), 1, big ? 5 : 3); if (big && t < T1) g.fillText(t === 200 ? '0.2초' : (t / 1000).toFixed(1), x + (t === 200 ? 6 : 0), ry + 2); }
}
const T0 = 200, T1 = 1600, xOf = (t) => L.rx + 14 + (L.rw - 28) * clamp((t - T0) / (T1 - T0));

/* ---------- 움직이는 것 ---------- */
const cv = $('#cv'), cx = cv.getContext('2d');
fitCanvas(bench, { ctx: bx }); fitCanvas(cv, { ctx: cx, onResize(w, h, d) { W = w; H = h; D = d; layout(); } });
const ease = (t) => 1 - (1 - t) ** 3;
function sheet(g, dx, rot, q, showWord, alpha = 1, dy = 0, z = 1) {
  const { sx, sy, sw, sh } = L; g.save(); g.globalAlpha = alpha; g.translate(sx + sw / 2 + dx, sy + sh / 2 + dy); g.rotate(rot); g.scale(z, z); g.translate(-sw / 2, -sh / 2);
  g.fillStyle = 'rgba(66,48,24,.2)'; g.fillRect(5, 9, sw, sh); g.fillStyle = 'rgba(66,48,24,.12)'; g.fillRect(10, 18, sw - 8, sh - 4); g.fillStyle = '#fffcf3'; g.fillRect(0, 0, sw, sh);
  g.strokeStyle = 'rgba(35,36,31,.55)'; g.lineWidth = 1; const c = L.mob ? 9 : 15; g.beginPath(); for (const [x, y, a, b] of [[c, c, 1, 1], [sw - c, c, -1, 1], [c, sh - c, 1, -1], [sw - c, sh - c, -1, -1]]) { g.moveTo(x, y + b * 5); g.lineTo(x, y + b * 16); g.moveTo(x + a * 5, y); g.lineTo(x + a * 16, y); } g.stroke();
  if (!L.mob) INK.forEach(([, k], i) => { g.fillStyle = k; g.fillRect(sw - 30, sh / 2 - 36 + i * 18, 13, 13); });
  if (q) for (const r of q.rub || []) { g.save(); g.beginPath(); g.rect(0, 0, sw, sh); g.clip(); splat(g, r.x, r.y, r.r, r.c, r.seed); g.restore(); }
  if (showWord) { const s = sprites[`${q.w}${q.c}`]; if (s) { drips(g, q, sw / 2, sh / 2); g.drawImage(s.c, sw / 2 - s.w / 2, sh / 2 - s.h / 2, s.w, s.h); } }
  else if (q) {
    g.beginPath(); g.arc(sw / 2, sh / 2, 9, 0, 7); g.moveTo(sw / 2 - 16, sh / 2); g.lineTo(sw / 2 + 16, sh / 2); g.moveTo(sw / 2, sh / 2 - 16); g.lineTo(sw / 2, sh / 2 + 16); g.stroke();
    const u = S.phase === 'blank' && !calm() ? clamp((S.t - S.wait + .15) / .15) : 0; // 활판이 내려오는 그림자
    if (u > 0) { const w = sw * (1.02 - u * .16), h = sh * (.98 - u * .26); g.save(); g.beginPath(); g.rect(0, 0, sw, sh); g.clip(); g.fillStyle = `rgba(52,38,20,${u * u * .34})`; g.fillRect((sw - w) / 2, (sh - h) / 2, w, h); g.restore(); }
  }
  if (q?.seed !== undefined && q.a > 0) { const u = Math.min(1, q.a * 2.6); g.save(); g.beginPath(); g.rect(-6, -6, sw + 12, sh + 12); g.clip(); splat(g, sw * .5, sh * .52, Math.min(sw, sh * 1.3) * (q.ok ? .46 : .3) * (1 - (1 - u) ** 3), INK[q.k][1], q.seed + 3); g.restore(); if (!q.ok) { g.strokeStyle = '#23241f'; g.lineWidth = L.mob ? 9 : 14; g.lineCap = 'round'; const m = Math.min(sw, sh) * .3; g.beginPath(); g.moveTo(sw / 2 - m, sh / 2 - m); g.lineTo(sw / 2 + m, sh / 2 + m); g.moveTo(sw / 2 + m, sh / 2 - m); g.lineTo(sw / 2 - m, sh / 2 + m); g.stroke(); } }
  g.restore();
}
/** 덜 마른 잉크는 오래 볼수록 흘러내린다 */
function drips(g, q, cx0, cy0) {
  const t = S.phase === 'word' || S.phase === 'demo' ? S.age - .3 : 0; if (t <= 0 || calm() || q !== S.cur) return; g.strokeStyle = g.fillStyle = INK[q.c][1]; g.lineCap = 'round'; const m = L.sh / 2 - 16;
  for (const [x, y, v, d, w] of drip[q.w] || []) { const u = t - d; if (u <= 0) continue; const len = Math.min(m - y, L.sh * .34 * v * (1 - Math.exp(-u * .5))), b = (L.mob ? 3 : 5) * w; if (len < 2) continue; g.lineWidth = b * 1.25; g.beginPath(); g.moveTo(cx0 + x, cy0 + y - 4); g.lineTo(cx0 + x, cy0 + y + len); g.stroke(); g.beginPath(); g.ellipse(cx0 + x, cy0 + y + len, b * 1.05, b * 1.5, 0, 0, 7); g.fill(); }
}
/** 폰: 찍은 장을 줄에 널어 말린다 */
function hang(g, dt, time) {
  const y0 = L.line, n = 24, gap = (W - 28) / n, sag = (x) => y0 + 7 * (1 - ((x / W) * 2 - 1) ** 2), cw = Math.min(12, gap - 2.5), ch = cw * 1.45; S.swing = Math.max(0, (S.swing || 0) - dt * 1.6);
  g.strokeStyle = 'rgba(70,52,30,.7)'; g.lineWidth = 1.4; g.beginPath(); for (let x = 0; x <= W; x += 13) g[x ? 'lineTo' : 'moveTo'](x, sag(x)); g.stroke();
  for (let i = 0; i < n; i++) {
    const x = 14 + gap * (i + .5), y = sag(x), f = S.flights[i]; if (!f) { g.fillStyle = 'rgba(70,52,30,.42)'; g.fillRect(x - 1, y - 2, 2, 5); continue; }
    f.a = Math.min(1, f.a + dt / (calm() ? .01 : .3)); const e = ease(f.a), a = calm() ? 0 : Math.sin(time * 2.1 + i * .8) * .05 + Math.sin(time * 13 + i) * .3 * S.swing * S.swing + (1 - e) * 1.6;
    g.save(); g.translate(lerp(L.sx + L.sw / 2, x, e), lerp(L.sy + L.sh * .7, y, e)); g.rotate(a); const z = lerp(4, 1, e); g.scale(z, z); g.fillStyle = 'rgba(66,48,24,.22)'; g.fillRect(-cw / 2 + 1, 2, cw, ch); g.fillStyle = f.ok ? INK[f.c][1] : '#fffcf3'; g.fillRect(-cw / 2, 0, cw, ch); if (!f.ok) { g.strokeStyle = INK[f.c][1]; g.lineWidth = 1.6; g.strokeRect(-cw / 2 + .8, .8, cw - 1.6, ch - 1.6); g.beginPath(); g.moveTo(-cw / 3.4, ch * .3); g.lineTo(cw / 3.4, ch * .7); g.moveTo(cw / 3.4, ch * .3); g.lineTo(-cw / 3.4, ch * .7); g.stroke(); } g.fillStyle = '#8b6a3a'; g.fillRect(-1.3, -3, 2.6, 6); g.restore();
  }
}
function mark(g, x, y, r, q) { g.fillStyle = INK[q.c][1]; g.beginPath(); if (q.w === q.c) g.arc(x, y, r, 0, 7); else { g.moveTo(x, y - r * 1.25); g.lineTo(x + r * 1.25, y); g.lineTo(x, y + r * 1.25); g.lineTo(x - r * 1.25, y); g.closePath(); } if (q.ok) g.fill(); else { g.strokeStyle = INK[q.c][1]; g.lineWidth = 1.6; g.stroke(); } }
function ruler(g, dt) {
  const { ry, rh, rx, rw } = L, up = ry - 24, dn = ry + 25, r = L.mob ? 5 : 7, bins = {};
  g.font = `700 ${L.mob ? 13 : 15}px "Gowun Batang", serif`; g.fillStyle = '#2b2c26'; g.textAlign = 'right'; g.textBaseline = 'alphabetic';
  const compact = rh < 100; if (S.phase !== 'done') for (const [s, y] of [['● 뜻과 색이 같은 장', ry - (compact ? 20 : 30)], ['◆ 뜻과 색이 다른 장', ry + (compact ? 30 : 41)]]) { const w = g.measureText(s).width; g.fillStyle = 'rgba(255,250,238,.9)'; g.fillRect(rx + rw - w - 7, y - 16, w + 13, 22); g.fillStyle = '#2b2c26'; g.fillText(s, rx + rw, y); }
  const count = {}, key = (f) => `${f.w === f.c}${Math.round(xOf(f.rt) / (r * 1.8))}`; for (const f of S.flights) count[key(f)] = (count[key(f)] || 0) + 1;
  for (const f of S.flights) {
    f.a = Math.min(1, f.a + dt / (reduced() ? .01 : .34)); const same = f.w === f.c, x = xOf(f.rt), k = key(f), n = (bins[k] = (bins[k] || 0) + 1) - 1, step = Math.min(r * 1.7, (rh * .5 - 26 - r) / Math.max(1, count[k] - 1)), y = same ? up - n * step : dn + n * step, e = ease(f.a);
    mark(g, lerp(L.sx + L.sw / 2, x, e), lerp(L.sy + L.sh / 2, y, e), lerp(r * (L.done && L.mob ? 1.4 : 5), r, e), f);
  }
  if (S.res && Number.isFinite(S.res.gap)) {
    S.resA = Math.min(1, S.resA + dt / 1.1); const e = ease(S.resA), a = xOf(S.res.same), b = xOf(lerp(S.res.same, S.res.diff, e)), txt = (s, x, y, al) => { g.textAlign = 'left'; const w = g.measureText(s).width, l = al === 'right' ? x - w : x; g.fillStyle = 'rgba(30,32,28,.25)'; g.fillRect(l - 4, y - 14, w + 12, 21); g.fillStyle = '#f7f2e5'; g.fillRect(l - 6, y - 16, w + 12, 21); g.fillStyle = '#23241f'; g.fillText(s, l, y); };
    g.fillStyle = 'rgba(196,38,29,.78)'; g.fillRect(Math.min(a, b), ry - 13, Math.abs(b - a), 26); g.fillStyle = '#23241f'; g.fillRect(a - 1.5, ry - rh * .36, 3, rh * .36 + 13); g.fillRect(b - 1.5, ry - 13, 3, rh * .36 + 13);
    const left = b >= a; txt(`같을 때 ${Math.round(S.res.same)}ms`, a + (left ? -7 : 7), ry - rh * .36 + 11, left && a > rx + 120 ? 'right' : 'left'); txt(`다를 때 ${Math.round(S.res.diff)}ms`, b + 7, ry + rh * .36 + 11, b > rx + rw - 130 ? 'right' : 'left');
  }
}
let lastNow = 0; const gaps = [];
requestAnimationFrame(function meter(n) { if (lastNow && n - lastNow < 60) { gaps.push(n - lastNow); if (gaps.length > 40) gaps.shift(); S.period = med(gaps); } lastNow = n; requestAnimationFrame(meter); });
let ticks = 0;
loop({ render(_, dt, time) {
  if (S.phase === 'loading') return; const g = cx, now = performance.now(); g.clearRect(0, 0, W, H); S.t += dt; S.age += dt; S.hit = Math.max(0, S.hit - dt / .2);
  S.slide = Math.min(1, S.slide + dt / (calm() ? .01 : .24));
  if (S.phase === 'blank' && S.slide >= 1 && S.t > S.wait) { S.phase = 'word'; S.onset = Math.max(now, lastNow + S.period); S.hit = 1; S.age = 0; sfx.stamp(); $('#live').textContent = ''; } // 이번에 그린 그림이 화면에 나오는 때
  if (S.phase === 'demo' && S.age > 5.2 && !calm() && !S.cur.rub.length) { S.age = 0; S.hit = 1; ticks++; if (audio.ctx) sfx.stamp(.45); } // 기다리는 동안에도 활판이 다시 찍는다
  const show = S.phase === 'word' || S.phase === 'demo', k = calm() ? 0 : S.hit * S.hit, playing = S.phase !== 'done' || S.late;
  if (playing) sheet(g, 0, 0, null, false);
  if (S.out) { S.out.a += dt / .34; if (S.out.a >= 1 || calm()) S.out = null; }
  const e = ease(S.slide); if (S.phase === 'done') { if (S.late) sheet(g, 0, k * .012, null, false, 1, (1 - e) * -H * .8, 1 + k * .03); } else sheet(g, (1 - e) * W, (1 - e) * .03 + k * .008, S.cur, show, 1, k * 5, 1 + k * .035);
  if (k > .02 && show) { const c = INK[S.cur.c][1], R = rng(S.log.length + ticks * 31 + 5); g.strokeStyle = c; g.lineCap = 'round'; for (let i = 0; i < 16; i++) { const a = R() * 6.283, d = L.px * (.75 + R() * .35 + (1 - k) * .55); g.lineWidth = (1.5 + R() * 3.5) * k; const X = L.sx + L.sw / 2 + Math.cos(a) * d * 1.25, Y = L.sy + L.sh / 2 + Math.sin(a) * d * .75; g.beginPath(); g.moveTo(X, Y); g.lineTo(X + Math.cos(a) * 9 * k, Y + Math.sin(a) * 6 * k); g.stroke(); } }
  if (S.out) { const o = S.out, a = clamp((o.a - .22) / .78) ** 2; if (o.ok) sheet(g, -a * W * 1.05, -a * .1, o, true, 1); else sheet(g, a * W * .1, a * .5, o, true, 1, a * H * .9, 1 - a * .45); }
  if (L.ruler) ruler(g, dt); else if (L.line) hang(g, dt, time);
  stepDrops(g, dt);
  if (S.phase !== 'demo' && S.phase !== 'done') {
    g.font = '700 15px "Gowun Batang", serif'; g.fillStyle = '#54564c'; g.textAlign = 'left'; g.textBaseline = 'alphabetic'; g.fillText(`${Math.min(24, S.log.length + 1)} / 24`, L.sx + (L.mob ? 20 : 34), L.sy + (L.mob ? 28 : 38));
    if (S.streak > 2) { const z = 1 + (S.phase === 'blank' && !calm() ? Math.max(0, 1 - S.t * 5) * .5 : 0), size = (L.mob ? 19 : 26) + Math.min(S.streak, 12) * .8; g.save(); g.translate(L.sx + L.sw - (L.mob ? 20 : 34), L.sy + (L.mob ? 30 : 44)); g.rotate(-.05); g.scale(z, z); g.font = `400 ${size}px ${FONT}`; g.textAlign = 'right'; g.fillStyle = '#33342d'; g.fillText(`${S.streak}장 연속`, 0, 0); g.restore(); }
  } else if (S.phase === 'demo') { g.font = `700 ${L.mob ? 15 : 17}px "Gowun Batang", serif`; g.fillStyle = '#4a4c42'; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.fillText('맞는 깡통을 누르면 바로 시작해요', L.sx + L.sw / 2, L.sy + (L.mob ? 34 : 52)); }
} });

/* ---------- 빈 곳을 만지면 잉크가 묻는다 ---------- */
let hand = null;
function touch(x, y, big) {
  audio.ensure(); const pan = clamp(x / W * 2 - 1, -1, 1) * .6, r = (big ? rand(24, 36) : rand(8, 15)) * (L.mob ? 1 : 1.35);
  if (L.line && Math.abs(y - L.line - 8) < 18) { S.swing = 1; if (big) sfx.paper(); }
  if (onPaper(x, y)) { if (S.phase === 'done') return sfx.squish(pan); const q = S.cur, wet = S.phase === 'word' || S.phase === 'demo'; if (big && !calm()) S.hit = Math.max(S.hit, .75); if (q.rub.length > 70) q.rub.shift(); q.rub.push({ x: x - L.sx, y: y - L.sy, r, c: wet ? INK[q.c][1] : 'rgba(84,86,76,.35)', seed: S.seed++ }); }
  else if (y > L.sy - 4 && (L.mob || x > 350 || y > H * .55)) stain(x, y, r, INK[S.seed % 4][1]);
  else if (!big) return;
  sfx.squish(pan);
  if (big && !calm()) for (let i = 0; i < 7; i++) drops.push({ x, y, vx: rand(-240, 240), vy: rand(-420, -120), r: rand(1.5, 4), c: onPaper(x, y) ? INK[S.cur.c][1] : INK[(S.seed - 1) % 4][1], t: 0, life: rand(.2, .45) });
}
document.addEventListener('pointerdown', (e) => { if (e.button > 0 || e.target.closest?.('button, a, input, select, dialog, .wl-dock, .wl-drawer, .wl-intro, #res')) return; hand = { id: e.pointerId, x: e.clientX, y: e.clientY }; touch(e.clientX, e.clientY, true); });
document.addEventListener('pointermove', (e) => { if (!hand || hand.id !== e.pointerId) return; if (Math.hypot(e.clientX - hand.x, e.clientY - hand.y) < 13) return; hand.x = e.clientX; hand.y = e.clientY; touch(hand.x, hand.y, false); });
for (const n of ['pointerup', 'pointercancel']) document.addEventListener(n, () => { hand = null; });

function poster() {
  const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = 1080; c.height = 1350; g.fillStyle = '#f7f2e5'; g.fillRect(0, 0, 1080, 1350); const list = [...S.log].sort((a, b) => a.rt - b.rt);
  list.forEach((q, i) => { const s = press(INK[q.w][0], INK[q.c][1], 92 / D, i + 9), x = 60 + (i % 4) * 245, y = 70 + Math.floor(i / 4) * 160; g.globalCompositeOperation = 'multiply'; g.drawImage(s.c, x, y); g.globalCompositeOperation = 'source-over'; g.fillStyle = '#54564c'; g.font = '700 22px "Gowun Batang", serif'; g.fillText(`${Math.round(q.rt)}ms${q.ok ? '' : ' 틀림'}`, x + 34, y + 142); });
  g.fillStyle = '#23241f'; g.fillRect(60, 1066, 960, 4); g.font = `62px ${FONT}`; g.fillText(Number.isFinite(S.res.gap) ? `차이 ${Math.round(S.res.gap)}ms` : '교정쇄', 60, 1160); g.font = '700 28px "Gowun Batang", serif'; g.fillText(`${S.task === 'ink' ? '잉크 색' : '글자 뜻'} 고르기 · 빨리 고른 순서 · 24장 중 ${S.res.ok}장 정답`, 60, 1220); g.fillText('lab.jsbean.art/stroop-rush', 60, 1280); return c;
}

/* ---------- 조작 ---------- */
INK.forEach(([n], i) => { const b = document.createElement('button'); b.className = 'tin'; b.type = 'button'; b.innerHTML = `<span>${n}</span><small aria-hidden="true">${i + 1}</small>`; b.setAttribute('aria-label', n); b.addEventListener('pointerdown', (e) => { if (e.button === 0) { e.preventDefault(); answer(i, e.timeStamp); } }); b.addEventListener('click', (e) => { if (e.detail === 0) answer(i, e.timeStamp); }); $('#tins').append(b); });
addEventListener('keydown', (e) => { const i = '1234'.indexOf(e.key); if (i >= 0 && !e.repeat && !e.ctrlKey && !e.metaKey) answer(i, e.timeStamp); });
$('#b-task').onclick = () => { audio.ensure(); start(S.task === 'ink' ? 'word' : 'ink'); }; $('#b-new').onclick = $('#b-again').onclick = () => { audio.ensure(); start(); };
$('#b-save').onclick = () => savePNG(poster(), 'ink-and-type');
$('#b-share').onclick = () => WL?.share({ title: '잉크와 활자', text: Number.isFinite(S.res?.gap) ? `잉크 색만 고르려 했는데, 뜻이 다른 글자 앞에서 ${Math.round(S.res.gap)}ms 차이가 났어요.` : '잉크 색만 고르는 놀이, 생각보다 어려워요.' });
document.addEventListener('visibilitychange', () => { if (document.hidden && S.phase === 'word') { deal(); } }); // 자리를 비운 장은 다시 낸다
audio.bindMute($('#b-mute'));
await Promise.race([Promise.allSettled([document.fonts.load(`80px ${FONT}`, '빨강파랑노랑검정색뜻'), document.fonts.load('700 16px "Gowun Batang"', '뜻과 색이 같은 장')]), new Promise((r) => setTimeout(r, 1200))]);
S.phase = 'demo'; build(); start('ink');
document.fonts.ready.then(() => build());
window.__lab = { S, summary, makePlan, INK };
