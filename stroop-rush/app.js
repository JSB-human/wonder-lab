import { $, $$, clamp, lerp, damp, loop, fitCanvas, audio, reduced, savePNG, haptic, rng } from '../lib/kit.js';
const WL = window.WonderLab;
const INK = [['빨강', '#c4261d'], ['파랑', '#1c4c9c'], ['노랑', '#e2a400'], ['검정', '#22211e']]; // 초록 대신 먹색: 적록 색각에서도 가려진다
const SLUG = 'stroop-rush', TASK = { ink: ['글자의 뜻은 잊고, <b>찍힌 잉크 색</b>을 고르세요.', '뜻 고르기로 바꾸기'], word: ['이번엔 거꾸로예요. 잉크 색은 잊고 <b>글자의 뜻</b>을 고르세요.', '잉크 색 고르기로 바꾸기'] };
const S = { task: 'ink', phase: 'loading', cur: null, plan: [], log: [], t: 0, wait: 0, onset: 0, period: 1 / 60, slide: 0, out: null, flights: [], res: null, resA: 0 };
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

/* ---------- 소리 ---------- */
const sfx = {
  paper() { audio.noise({ dur: .16, gain: .05, freq: 3200, slideTo: 1500, q: .6 }); },
  stamp() { audio.noise({ dur: .05, gain: .16, band: 'lowpass', freq: 900 }); audio.tone({ freq: 120, slideTo: 62, dur: .09, gain: .22 }); },
  ok(n) { audio.tone({ freq: 392 * 2 ** ([0, 2, 4, 7, 9, 12][n % 6] / 12), type: 'triangle', dur: .13, gain: .09, send: .1 }); audio.noise({ dur: .03, gain: .09, freq: 2600 }); },
  no() { audio.tone({ freq: 138, slideTo: 92, dur: .2, gain: .2 }); },
  end() { [0, 5, 9, 12].forEach((n, i) => audio.tone({ freq: 262 * 2 ** (n / 12), at: audio.now + i * .08, dur: .5, gain: .08, send: .3, type: 'triangle' })); }
};

/* ---------- 진행 ---------- */
function deal() { S.slide = 0; S.cur = S.plan[S.log.length]; S.phase = 'blank'; S.t = 0; S.wait = S.fast ? .28 : .5 + Math.random() * .45; sfx.paper(); }
function start(task = S.task) { S.task = task; S.log = []; S.flights = []; S.res = null; S.resA = 0; S.plan = makePlan(); $('#res').hidden = true; $('#tins').inert = false; $('#lead').innerHTML = TASK[task][0]; $('#b-task').textContent = TASK[task][1]; $('#cv').hidden = false;
  S.cur = { w: 1, c: 0, demo: true }; S.phase = 'demo'; S.slide = 1; S.onset = performance.now(); }
function answer(i, at) {
  if (S.phase !== 'word' && S.phase !== 'demo') { if (S.phase === 'blank' && S.log.length) WL?.toast('아직 글자가 찍히기 전이에요.', 900); return; }
  audio.ensure(); const q = S.cur, want = S.task === 'ink' ? q.c : q.w, ok = i === want, b = $$('.tin')[i];
  if (!q.demo && at - S.onset < 120) return;                         // 보고 누른 것이 아니다
  b.classList.add('press'); setTimeout(() => b.classList.remove('press'), 90);
  if (!ok) { b.classList.remove('wrong'); void b.offsetWidth; b.classList.add('wrong'); const r = $$('.tin')[want]; r.classList.add('right'); setTimeout(() => r.classList.remove('right'), 420); sfx.no(); haptic([18, 30, 18]); }
  else { sfx.ok(S.log.length); haptic(8); }
  if (q.demo) { if (!ok) { WL?.toast(S.task === 'ink' ? '뜻은 파랑이지만 잉크는 빨강이에요.' : '잉크는 빨강이지만 뜻은 파랑이에요.', 1800); return; } S.out = { ...q, a: 0 }; deal(); return; }
  const rec = { ...q, rt: at - S.onset, ok }; S.log.push(rec); S.out = { ...q, a: 0 };
  S.flights.push({ ...rec, a: 0, n: S.log.length });
  if (S.log.length === S.plan.length) finish(); else deal();
}
function finish() {
  S.phase = 'done'; const r = S.res = summary(S.log); S.slide = 0; sfx.end(); $('#tins').inert = true;
  const enough = r.acc >= .8 && Number.isFinite(r.gap), key = S.task === 'ink' ? 'gapInk' : 'gapWord';
  if (enough) { kept[S.task] = r.gap; WL?.record({ [key]: Math.round(r.gap) }); if (S.task === 'ink' && r.acc >= .9) { const ms = Math.round(r.all); if (kept.best === null || ms < kept.best) kept.best = ms; WL?.record({ ms, gap: Math.round(r.gap) }, (p, n) => !(p.ms <= n.ms)); } }
  const g = Math.round(r.gap), other = S.task === 'ink' ? '색' : '뜻';
  $('#r-big').textContent = !enough ? '글자에 속았어요' : g > 0 ? `${g}ms 붙잡혔어요` : '붙잡히지 않았어요';
  $('#r-txt').textContent = !enough ? `스물네 장 중 ${r.ok}장을 맞혔어요. 조금 천천히 해도 괜찮아요.` : g > 0 ? `뜻과 색이 다를 때 ${(r.gap / 1000).toFixed(2)}초쯤 더 걸렸어요. 읽지 않으려 해도 읽혔나 봐요.` : `뜻과 색이 달라도 ${other}을 고르는 데 더 걸리지 않았어요. 한 판이라 우연일 수도 있어요.`;
  $('#r-cmp').textContent = kept.ink !== null && kept.word !== null ? `가장 최근 차이: 색 고르기 ${Math.round(kept.ink)}ms, 뜻 고르기 ${Math.round(kept.word)}ms` : `24장 중 ${r.ok}장 정답. ${S.task === 'ink' ? '왼쪽 위 단추로 뜻 고르기도 해 보고' : '색 고르기도 해 보고'} 차이를 견줘 보세요.`;
  if (W < 860 && !(kept.ink !== null && kept.word !== null)) $('#r-cmp').textContent = `24장 중 ${r.ok}장 정답. 뜻과 색, 두 가지로 해 보고 견줘 보세요.`;
  setTimeout(() => { if (S.phase === 'done') { $('#res').hidden = false; $('#b-again').focus({ preventScroll: true }); } }, reduced() ? 50 : 420);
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
function build() { sprites = {}; INK.forEach(([w], i) => INK.forEach(([, c], j) => { sprites[`${i}${j}`] = press(w, c, L.px, i * 4 + j + 1); })); drawBench(); }

function layout() {
  const mob = W <= 860 || (W >= 600 && W <= 1000 && H <= 500);
  if (W >= 600 && W <= 1000 && H <= 500) { const x = 218, w = W - x - 14, sh = H - 8 - 64 - 84; L = { mob, x, w, sx: x, sy: 8, sw: w, sh, rx: x, rw: w, ry: 8 + sh + 42, rh: 76 }; }
  else if (mob) {
    const top = 146, tins = (H <= 720 ? 60 : 74) * 2 + 10, bot = H - 68 - 34 - tins - 12, rule = H < 700 ? 92 : 124, sh = Math.max(150, bot - top - rule);
    L = { mob, x: 14, w: W - 28, sx: 14, sy: top, sw: W - 28, sh, rx: 14, rw: W - 28, ry: top + sh + rule * .5 + 2, rh: rule };
  } else { const x = 364, w = Math.min(W - x - 48, 980), ox = x + (W - x - 48 - w) / 2, tinsTop = H - 126, rule = 168, sh = tinsTop - rule - 34 - 18; L = { mob, x: ox, w, sx: ox, sy: 34, sw: w, sh, rx: ox, rw: w, ry: 34 + sh + rule * .52 + 4, rh: rule }; }
  L.px = Math.min(L.sw * .36, L.sh * .66); const st = document.documentElement.style;
  for (const [k, v] of [['--x', L.x], ['--w', L.w], ['--sx', L.sx], ['--sy', L.sy], ['--sw', L.sw], ['--sh', L.sh]]) st.setProperty(k, `${v}px`);
  if (S.phase !== 'loading') build();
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
  const q = g.createLinearGradient(0, 0, w * .6, h); q.addColorStop(0, '#d6dad3'); q.addColorStop(1, '#b4b9b1'); g.fillStyle = q; g.fillRect(0, 0, w, h);
  for (let i = 0; i < w * h / 260; i++) { g.fillStyle = `rgba(${R() < .5 ? '255,255,255' : '50,56,48'},${R() * .085})`; g.fillRect(R() * w, R() * h, 1 + R() * 2, 1 + R() * 2); }
  g.strokeStyle = 'rgba(255,255,255,.22)'; for (let i = 0; i < 9; i++) { g.lineWidth = .6 + R() * 1.6; g.beginPath(); let x = R() * w, y = R() * h; g.moveTo(x, y); for (let k = 0; k < 12; k++) { x += 20 + R() * 40; y += (R() - .45) * 40; g.lineTo(x, y); } g.stroke(); }
  const chars = '가나다라마바사아자차카타파하글말꽃봄별달밤비눈길집책종이잉크색물빛손';
  const smear = (x, y, c, s) => { g.fillStyle = c; for (let i = 0; i < 26; i++) { g.globalAlpha = .1; g.beginPath(); g.ellipse(x + (R() - .5) * s, y + (R() - .5) * s * .5, s * (.2 + R() * .3), s * (.03 + R() * .08), -.25, 0, 7); g.fill(); } g.globalAlpha = 1; };
  if (!L.mob) {
    smear(250, H * .62, INK[0][1], 120); smear(150, H * .69, INK[1][1], 100); smear(300, H * .75, INK[2][1], 90);
    let k = 0; const s = 38, y0 = H * .565; for (let r = 0; r < 5; r++) for (let c = 0; c < 4; c++) { if (R() < .22) continue; sort(g, 58 + c * (s + 2) + (r > 3 ? R() * 14 : 0), y0 + r * (s + 2), s, chars[(k += 7) % chars.length], r > 3 ? (R() - .5) * .7 : (R() - .5) * .04, R); }
    sort(g, 262, H * .61, 46, '색', .4, R); sort(g, 318, H * .7, 40, '뜻', -.5, R);
  } else for (let i = 0; i < Math.floor((W - 168) / 33); i++) sort(g, W - 18 - i * 33, 26 + (i % 2) * 2, 30, chars[(i * 11 + 3) % chars.length], (R() - .5) * .14, R);
  // 놋쇠 자
  const { rx, rw, ry } = L, ry0 = ry - 13, m = g.createLinearGradient(0, ry0, 0, ry0 + 26); m.addColorStop(0, '#e7cf8c'); m.addColorStop(.35, '#c9a753'); m.addColorStop(.6, '#dcbf72'); m.addColorStop(1, '#a5843a');
  g.fillStyle = 'rgba(30,32,28,.28)'; g.fillRect(rx - 2, ry0 + 6, rw + 8, 26); g.fillStyle = m; g.fillRect(rx - 4, ry0, rw + 8, 26); g.fillStyle = 'rgba(255,255,255,.5)'; g.fillRect(rx - 4, ry0, rw + 8, 1.2);
  g.fillStyle = '#33270c'; g.font = '700 13px "Gowun Batang", serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  for (let t = T0; t <= T1; t += 50) { const x = xOf(t), big = t % 200 === 0; g.fillRect(x - .5, ry0, 1, big ? 8 : 4); g.fillRect(x - .5, ry0 + 26 - (big ? 5 : 3), 1, big ? 5 : 3); if (big && t < T1) g.fillText(t === 200 ? '0.2초' : (t / 1000).toFixed(1), x + (t === 200 ? 6 : 0), ry + 2); }
}
const T0 = 200, T1 = 1600, xOf = (t) => L.rx + 14 + (L.rw - 28) * clamp((t - T0) / (T1 - T0));

/* ---------- 움직이는 것 ---------- */
const cv = $('#cv'), cx = cv.getContext('2d');
fitCanvas(bench, { ctx: bx }); fitCanvas(cv, { ctx: cx, onResize(w, h, d) { W = w; H = h; D = d; layout(); } });
const ease = (t) => 1 - (1 - t) ** 3;
function sheet(g, dx, rot, q, showWord, alpha = 1) {
  const { sx, sy, sw, sh } = L; g.save(); g.globalAlpha = alpha; g.translate(sx + sw / 2 + dx, sy + sh / 2); g.rotate(rot); g.translate(-sw / 2, -sh / 2);
  g.fillStyle = 'rgba(38,40,34,.2)'; g.fillRect(5, 9, sw, sh); g.fillStyle = 'rgba(38,40,34,.12)'; g.fillRect(10, 18, sw - 8, sh - 4); g.fillStyle = '#f7f2e5'; g.fillRect(0, 0, sw, sh);
  g.strokeStyle = 'rgba(35,36,31,.55)'; g.lineWidth = 1; const c = L.mob ? 9 : 15; g.beginPath(); for (const [x, y, a, b] of [[c, c, 1, 1], [sw - c, c, -1, 1], [c, sh - c, 1, -1], [sw - c, sh - c, -1, -1]]) { g.moveTo(x, y + b * 5); g.lineTo(x, y + b * 16); g.moveTo(x + a * 5, y); g.lineTo(x + a * 16, y); } g.stroke();
  if (!L.mob) INK.forEach(([, k], i) => { g.fillStyle = k; g.fillRect(sw - 30, sh / 2 - 36 + i * 18, 13, 13); });
  if (showWord) { const s = sprites[`${q.w}${q.c}`]; if (s) g.drawImage(s.c, sw / 2 - s.w / 2, sh / 2 - s.h / 2, s.w, s.h); }
  else if (q) { g.beginPath(); g.arc(sw / 2, sh / 2, 9, 0, 7); g.moveTo(sw / 2 - 16, sh / 2); g.lineTo(sw / 2 + 16, sh / 2); g.moveTo(sw / 2, sh / 2 - 16); g.lineTo(sw / 2, sh / 2 + 16); g.stroke(); }
  g.restore();
}
function mark(g, x, y, r, q) { g.fillStyle = INK[q.c][1]; g.beginPath(); if (q.w === q.c) g.arc(x, y, r, 0, 7); else { g.moveTo(x, y - r * 1.25); g.lineTo(x + r * 1.25, y); g.lineTo(x, y + r * 1.25); g.lineTo(x - r * 1.25, y); g.closePath(); } if (q.ok) g.fill(); else { g.strokeStyle = INK[q.c][1]; g.lineWidth = 1.6; g.stroke(); } }
function ruler(g, dt) {
  const { ry, rh, rx, rw } = L, up = ry - 24, dn = ry + 25, r = L.mob ? 5 : 7, bins = {};
  g.font = `700 ${L.mob ? 13 : 15}px "Gowun Batang", serif`; g.fillStyle = '#2b2c26'; g.textAlign = 'right'; g.textBaseline = 'alphabetic';
  const compact = rh < 100; if (S.phase !== 'done') { g.fillText('● 뜻과 색이 같은 장', rx + rw, ry - (compact ? 20 : 30)); g.fillText('◆ 뜻과 색이 다른 장', rx + rw, ry + (compact ? 30 : 41)); }
  const count = {}, key = (f) => `${f.w === f.c}${Math.round(xOf(f.rt) / (r * 1.8))}`; for (const f of S.flights) count[key(f)] = (count[key(f)] || 0) + 1;
  for (const f of S.flights) {
    f.a = Math.min(1, f.a + dt / (reduced() ? .01 : .34)); const same = f.w === f.c, x = xOf(f.rt), k = key(f), n = (bins[k] = (bins[k] || 0) + 1) - 1, step = Math.min(r * 1.7, (rh * .5 - 26 - r) / Math.max(1, count[k] - 1)), y = same ? up - n * step : dn + n * step, e = ease(f.a);
    mark(g, lerp(L.sx + L.sw / 2, x, e), lerp(L.sy + L.sh / 2, y, e), lerp(r * 5, r, e), f);
  }
  if (S.res && Number.isFinite(S.res.gap)) {
    S.resA = Math.min(1, S.resA + dt / 1.1); const e = ease(S.resA), a = xOf(S.res.same), b = xOf(lerp(S.res.same, S.res.diff, e)), txt = (s, x, y, al) => { g.textAlign = 'left'; const w = g.measureText(s).width, l = al === 'right' ? x - w : x; g.fillStyle = 'rgba(30,32,28,.25)'; g.fillRect(l - 4, y - 14, w + 12, 21); g.fillStyle = '#f7f2e5'; g.fillRect(l - 6, y - 16, w + 12, 21); g.fillStyle = '#23241f'; g.fillText(s, l, y); };
    g.fillStyle = 'rgba(196,38,29,.78)'; g.fillRect(Math.min(a, b), ry - 13, Math.abs(b - a), 26); g.fillStyle = '#23241f'; g.fillRect(a - 1.5, ry - rh * .36, 3, rh * .36 + 13); g.fillRect(b - 1.5, ry - 13, 3, rh * .36 + 13);
    const left = b >= a; txt(`같을 때 ${Math.round(S.res.same)}ms`, a + (left ? -7 : 7), ry - rh * .36 + 11, left && a > rx + 120 ? 'right' : 'left'); txt(`다를 때 ${Math.round(S.res.diff)}ms`, b + 7, ry + rh * .36 + 11, b > rx + rw - 130 ? 'right' : 'left');
  }
}
let lastNow = 0; const gaps = [];
requestAnimationFrame(function meter(n) { if (lastNow && n - lastNow < 60) { gaps.push(n - lastNow); if (gaps.length > 40) gaps.shift(); S.period = med(gaps); } lastNow = n; requestAnimationFrame(meter); });
loop({ render(_, dt) {
  if (S.phase === 'loading') return; const g = cx, now = performance.now(); g.clearRect(0, 0, W, H); S.t += dt;
  S.slide = Math.min(1, S.slide + dt / (reduced() ? .01 : .26));
  if (S.phase === 'blank' && S.slide >= 1 && S.t > S.wait) { S.phase = 'word'; S.onset = Math.max(now, lastNow + S.period); $('#live').textContent = ''; } // 이번에 그린 그림이 화면에 나오는 때
  sheet(g, 0, 0, null, false);
  if (S.out) { S.out.a += dt / .22; if (S.out.a >= 1 || reduced()) S.out = null; }
  const e = ease(S.slide); if (S.phase === 'done') sheet(g, (1 - e) * W, 0, null, false); else sheet(g, (1 - e) * W, (1 - e) * .03, S.cur, S.phase === 'word' || S.phase === 'demo');
  if (S.out) { const a = S.out.a * S.out.a; sheet(g, -a * W, -a * .06, S.out, true, 1 - a * .3); }
  ruler(g, dt);
  if (S.phase !== 'demo' && S.phase !== 'done') { g.font = '700 14px "Gowun Batang", serif'; g.fillStyle = '#54564c'; g.textAlign = 'left'; g.textBaseline = 'alphabetic'; g.fillText(`${Math.min(24, S.log.length + 1)} / 24`, L.sx + (L.mob ? 20 : 34), L.sy + (L.mob ? 26 : 38)); }
  else if (S.phase === 'demo') { g.font = `700 ${L.mob ? 14 : 16}px "Gowun Batang", serif`; g.fillStyle = '#54564c'; g.textAlign = 'center'; g.fillText('맞는 깡통을 누르면 스물네 장이 이어져 나와요', L.sx + L.sw / 2, L.sy + L.sh - (L.mob ? 12 : 22)); }
} });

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
