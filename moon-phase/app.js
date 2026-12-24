import { $, clamp, lerp, damp, loop, fitCanvas, audio, reduced, savePNG, haptic } from '../lib/kit.js';
import { DAY, KST, RAD, moonView, nextPhase, lastNew, nextTotalEclipse, riseSet, tideAmp, elong } from './astro.js';
import { makeScene, SEAS, CRATERS } from './scene.js';

const cv = $('#scene'), over = $('#over'), c2 = over.getContext('2d'), band = $('#band'), b2 = band.getContext('2d');
const small = matchMedia('(max-width: 860px), (pointer: coarse)').matches;
let scene = null; try { scene = makeScene(cv, small); } catch (e) { console.warn(e); }
let W = 0, H = 0, BW = 0, BH = 0, dpr = 1;
fitCanvas(cv, { onResize(w, h, d) { dpr = d; } });
fitCanvas(over, { ctx: c2, onResize(w, h) { W = w; H = h; } });
fitCanvas(band, { ctx: b2, onResize(w, h) { BW = w; BH = h; } });

const now = Date.now();
const S = { ms: now, to: null, v: 0, map: 0, mapA: 0, ecl: null, zoom: 1, amp: 3, day: null, tideT: 0, level: 0, drag: false, roll: 0, rub: 0, held: false, moved: false, rock: 0 };
const fx = { full: 0, dark: 0, ring: 9, sky: [], drops: [], fish: [], crabs: [] };
const kst = (ms) => new Date(ms + KST), day0 = (ms) => Math.floor((ms + KST) / DAY) * DAY - KST;
const nine = (ms) => day0(ms) + 21 * 36e5;                       // 그날 밤 9시
const COUNT = ['', '초하루', '초이틀', '초사흘', '초나흘', '초닷새', '초엿새', '초이레', '초여드레', '초아흐레', '초열흘', '열하루', '열이틀', '열사흘', '열나흘', '보름', '열엿새', '열이레', '열여드레', '열아흐레', '스무날', '스무하루', '스무이틀', '스무사흘', '스무나흘', '스무닷새', '스무엿새', '스무이레', '스무여드레', '스무아흐레', '그믐날'];

/* ---------- 하루치 정보 ---------- */
const cache = new Map();
function info(ms) {
  const d = day0(ms); if (cache.has(d)) return cache.get(d);
  const e0 = elong(d), e1 = elong(d + DAY), has = (deg) => { const a = ((deg - e0) % 360 + 360) % 360; return a < ((e1 - e0) % 360 + 360) % 360; };
  const ln = lastNew(d + DAY - 1), lunar = Math.round((d - day0(ln)) / DAY) + 1, e = elong(d + DAY / 2);
  const ev = has(0) ? '삭' : has(90) ? '상현달' : has(180) ? '보름달' : has(270) ? '하현달' : '';
  const name = ev || (e < 90 ? '초승달' : e < 180 ? '차오르는 볼록달' : e < 270 ? '기우는 볼록달' : '그믐달');
  const r = { d, ev, name, lunar, lit: (1 - Math.cos(elong(d + 21 * 36e5) * RAD)) / 2, wax: e < 180, amp: tideAmp(d + DAY / 2) };
  if (cache.size > 900) cache.clear(); cache.set(d, r); return r;
}
const phone = () => W < 600;
const hm = (t) => { const k = kst(t); return `${String(k.getUTCHours()).padStart(2, '0')}:${String(k.getUTCMinutes()).padStart(2, '0')}`; };
let shownDay = null, detailAt = 0;
function text(t) {
  const i = info(S.ms), k = kst(S.ms), v = cur;
  if (S.ecl) {
    const s = v.shadow, r = s ? Math.hypot(s.x, s.y) : 99, stage = !s || r > s.pen + 1 ? '월식 전' : r > s.umbra + 1 ? '반그림자에 들어온 달' : r > s.umbra - 1 ? '가려지는 달' : '붉은 달';
    $('#date-t').textContent = `${k.getUTCFullYear()}년 ${k.getUTCMonth() + 1}월 ${k.getUTCDate()}일 ${hm(S.ms)}`; $('#name').textContent = stage;
    $('#facts').textContent = '달이 지구 그림자를 지나가요.\n대기에서 휘어 들어온 붉은빛만 닿아요.\n밝기와 색은 월식마다 조금씩 달라요.'; shownDay = null; return;
  }
  if (shownDay !== i.d) {
    shownDay = i.d; detailAt = t + .22;
    $('#date-t').textContent = `${k.getUTCFullYear()}년 ${k.getUTCMonth() + 1}월 ${k.getUTCDate()}일${i.d === day0(Date.now()) ? ' 오늘' : ''} · 음력 ${COUNT[i.lunar] || i.lunar + '일'}`;
    $('#name').textContent = i.name;
    band.setAttribute('aria-valuenow', i.lunar); band.setAttribute('aria-valuetext', `${$('#date-t').textContent}, ${i.name}`);
  }
  const tide = `인천 물높이 차 약 ${(i.amp * 2).toFixed(1)}m · ${i.ev === '보름달' || i.ev === '삭' ? '이틀쯤 뒤가 사리' : i.ev ? '이틀쯤 뒤가 조금' : i.amp > 3.7 ? '사리, 물이 크게 드나드는 때' : i.amp < 2.15 ? '조금, 물이 적게 움직이는 때' : '사리와 조금 사이'}`;
  const base = `밝은 면 ${Math.round(v.lit * 100)}% · 거리 ${Math.round(v.dist / 1000).toLocaleString()},000km\n${tide}`;
  if (t > detailAt && detailAt >= 0) { const rs = riseSet(i.d); S.rs = [i.d, `\n서울 ${rs.rise ? `달뜸 ${hm(rs.rise)}` : '이날은 달이 뜨지 않음'} · ${rs.set ? `달짐 ${hm(rs.set)}` : '이날은 달이 지지 않음'}`]; detailAt = -1; }
  const rs = S.rs && S.rs[0] === i.d ? S.rs[1] : '\n '; $('#facts').textContent = phone() ? `밝은 면 ${Math.round(v.lit * 100)}%${rs.trim() ? ' · ' + rs.trim().replace('서울 ', '') : ''}\n${tide.replace('사리, 물이 크게 드나드는 때', '사리(큰 물때)').replace('조금, 물이 적게 움직이는 때', '조금(작은 물때)')}` : base + rs;
}

/* ---------- 이동 ---------- */
function go(ms, snap = false) { S.ecl = null; S.v = 0; if (snap || reduced()) { S.ms = ms; S.to = null; } else { S.from = S.ms; S.to = ms; S.tt = 0; S.td = clamp(.9 + Math.log10(1 + Math.abs(ms - S.ms) / DAY) * .7, .9, 4); } }
$('#b-today').onclick = () => { audio.ensure(); go(Date.now()); };
$('#b-full').onclick = () => { audio.ensure(); const base = (S.to ?? S.ms) + DAY * .6; go(nextPhase(info(base).ev === '보름달' ? base + 2 * DAY : base, 180)); };
$('#b-birth').onclick = () => { const h = $('#birth').hidden; $('#birth').hidden = !h; $('#b-birth').setAttribute('aria-expanded', String(h)); if (h) $('#b-date').focus(); };
$('#b-go').onclick = () => {
  const m = $('#b-date').value.match(/(\d+)-(\d+)-(\d+)/), y = m && +m[1]; if (!m || y < 1900 || y > 2050) { WonderLab.toast('1900년에서 2050년 사이의 날짜를 골라 주세요.'); return; }
  audio.ensure(); $('#birth').hidden = true; $('#b-birth').setAttribute('aria-expanded', 'false'); go(Date.UTC(y, m[2] - 1, +m[3], 12)); S.gift = Date.UTC(y, m[2] - 1, +m[3], 12);
};
let eclAt = 0;
$('#b-ecl').onclick = () => {
  audio.ensure(); const t = nextTotalEclipse(S.ecl ? eclAt + 20 * DAY : Math.max(S.ms, Date.now() - DAY)); if (!t) return; eclAt = t;
  go(t - 2.4 * 36e5); S.ecl = { t, wait: true };
  WonderLab.toast(`서울에서 볼 수 있는 다음 개기월식은 ${kst(t).getUTCFullYear()}년 ${kst(t).getUTCMonth() + 1}월 ${kst(t).getUTCDate()}일 ${hm(t)} 무렵이에요.`, 4200);
};
const MAPS = ['달 무늬', '바다 이름', '방아 찧는 토끼'];
$('#b-map').onclick = () => { S.map = (S.map + 1) % 3; S.mapA = 0; $('#b-map').textContent = MAPS[S.map]; $('#b-map').setAttribute('aria-pressed', String(S.map > 0)); audio.ensure(); pluck(5 + S.map * 2); if (S.map === 1) WonderLab.toast('바다와 이름난 구덩이는 실제 자리에 그렸고, 작은 구덩이는 꾸밈이에요.'); if (S.map === 2) WonderLab.toast('달이 떠오를 때의 기울기로 돌렸어요. 옛사람들은 이 무늬에서 방아 찧는 토끼를 보았어요.', 3600); };

/* ---------- 끌기: 장면은 천천히, 아래 띠는 손가락 그대로 ---------- */
const gap = () => (W < 860 ? 46 : 58);
function drag(el, perDay) {
  let rate = 1, x = 0, sx = 0, vt = 0, id = null, pts = new Map(), pd = 0;
  el.addEventListener('pointerdown', (e) => { audio.ensure(); startSea(); el.setPointerCapture(e.pointerId); pts.set(e.pointerId, e.clientX + e.clientY); id ??= e.pointerId; x = sx = e.clientX; S.v = 0; S.to = null; S.drag = true; S.moved = false; S.held = el === over && Math.hypot(e.clientX - geo.x, e.clientY - geo.y) < geo.r * 1.08; rate = S.held ? geo.r * 2 / 14.77 : perDay(); if (S.held) { S.rub = Math.max(S.rub, .6); fx.ring = 0; knock(); } else if (el === over && e.clientY > geo.hor + 4) seaTap(e.clientX, e.clientY); S.ecl = null; vt = performance.now(); if (pts.size > 1) id = null; });
  el.addEventListener('pointermove', (e) => { if (e.pointerId !== id) return; if (Math.abs(e.clientX - sx) > 5) S.moved = true; const d = -(e.clientX - x) / rate * DAY, t = performance.now(), dt = Math.max(4, t - vt) / 1000; x = e.clientX; vt = t; S.ms += d; S.v = lerp(S.v, d / dt, .4); });
  const end = (e) => { pts.delete(e.pointerId); if (e.pointerId !== id) return; id = null; S.drag = S.held = false; if (performance.now() - vt > 70) S.v = 0; if (Math.abs(e.clientX - sx) < 6) { S.v = 0; if (el === band) { const n = Math.round((e.clientX - BW / 2) / gap()); if (n) go(nine(S.ms) + n * DAY); } else if (Math.hypot(e.clientX - geo.x, e.clientY - geo.y) < geo.r) $('#b-map').click(); else if (e.clientY < geo.hor) starTap(e.clientX, e.clientY); } };
  el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);
}
const geo = { x: 0, y: 0, r: 100, hor: 500 };
drag(over, () => gap() * 1.4); drag(band, gap);
for (const el of [over, band]) el.addEventListener('wheel', (e) => { S.to = null; S.ecl = null; S.v += clamp((Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY) * .06, -8, 8) * DAY; e.preventDefault(); }, { passive: false });
addEventListener('keydown', (e) => {
  if (/INPUT|BUTTON/.test(document.activeElement?.tagName)) return;
  const n = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: 7, ArrowDown: -7, PageUp: 30, PageDown: -30 }[e.key]; if (n) { audio.ensure(); go(nine(S.to ?? S.ms) + n * DAY); if (S.td) S.td = Math.min(S.td, .5); e.preventDefault(); } else if (e.key === 'Home') go(Date.now());
});

/* ---------- 소리 ---------- */
let sea = null, glass = null, wash = 0;
function startSea() {
  const c = audio.ensure(); if (!c || sea) return;
  const n = c.createBufferSource(), b = c.createBuffer(1, c.sampleRate * 4, c.sampleRate), d = b.getChannelData(0); let l = 0; for (let i = 0; i < d.length; i++) { l = l * .985 + (Math.random() * 2 - 1) * .015; d[i] = l * 9; }
  const f = c.createBiquadFilter(), g = c.createGain(); f.type = 'lowpass'; f.frequency.value = 500; g.gain.value = 0; n.buffer = b; n.loop = true; n.connect(f).connect(g).connect(audio.master); n.start(); sea = { f, g };
  const o = [1, 1.004, 2.002].map((m, i) => { const q = c.createOscillator(), a = c.createGain(); q.type = i ? 'sine' : 'triangle'; q.frequency.value = 330 * m; a.gain.value = [.5, .5, .16][i]; q.connect(a); q.start(); return [q, a, m]; }), v = c.createGain(); v.gain.value = 0; for (const q of o) q[1].connect(v); v.connect(audio.master); glass = { o, v };
}
const SCALE = [0, 2, 5, 7, 9, 12, 14, 17, 19, 21, 24];
const pluck = (k, gain = .05) => { const f = 220 * 2 ** (SCALE[clamp(Math.round(k), 0, 10)] / 12); audio.tone({ freq: f, type: 'triangle', dur: .7, gain, send: .5, cutoff: 1800 }); audio.tone({ freq: f * 2, dur: .3, gain: gain * .3, send: .4 }); };
const bell = () => [220, 330, 440.8, 659.3, 881].forEach((f, k) => audio.tone({ freq: f, dur: 4 - k * .6, gain: .1 / (1 + k * .45), attack: .006, send: .8 }));
const jit = (a) => 1 + (Math.random() * 2 - 1) * a, panX = (x) => clamp(x / W * 2 - 1, -1, 1) * .6;
const knock = () => { const f = 330 * jit(.03); [1, 2.41, 3.9].forEach((m, i) => audio.tone({ freq: f * m, dur: .9 / (1 + i), gain: .07 / (1 + i * 1.4), attack: .003, send: .5 })); };
function plop(x, a = 1) { const t = audio.now, p = panX(x), k = jit(.18); audio.tone({ freq: 340 * k, slideTo: 980 * k, at: t, dur: .09, gain: .2 * a, attack: .002, pan: p, send: .25 }); audio.tone({ freq: 260 * k, slideTo: 620 * k, at: t + .1, dur: .07, gain: .11 * a, pan: p, send: .25 }); audio.noise({ at: t, dur: .34, gain: .16 * a, freq: 1700, slideTo: 600, q: .7, pan: p, send: .2 }); }
const surge = (a) => { audio.noise({ dur: 2.6, gain: .24 * a, freq: 380, slideTo: 1500, q: .5, send: .3 }); audio.noise({ at: audio.now + 1.1, dur: 2.2, gain: .12 * a, freq: 3200, slideTo: 1400, q: .5, send: .3 }); };

/* ---------- 톡 두드렸을 때, 그리고 보름과 삭 ---------- */
const bedAt = (z) => 4.25 - 8.5 * clamp(Math.log(z / .16) / Math.log(3.8 / .16), 0, 1.2), wetAt = (y) => { const z = (6 - S.level) * geo.kz / Math.max(1, y - geo.hor); return S.level > bedAt(z); };
function drop(x, y, a = 1) { if (fx.drops.length < 14) fx.drops.push({ x, y, a, t: 0 }); }
function leap(x, z) { if (fx.fish.length < 3) { const dir = Math.random() < .5 ? -1 : 1; fx.fish.push({ x, z, dir, t: 0, s: jit(.25), h: 34 + Math.random() * 30, d: .95 }); drop(x, toY(S.level, z), .6); } }
function seaTap(x, y) {
  S.rock = Math.min(1.6, S.rock + .7); haptic(8);
  if (wetAt(y)) { drop(x, y); drop(x, y, .6); plop(x); const z = (6 - S.level) * geo.kz / Math.max(6, y - geo.hor); if (z < 3 && Math.random() < .75) setTimeout(() => leap(clamp(x + (Math.random() - .5) * 90, 40, W - 40), z), 160); }
  else { audio.noise({ dur: .07, gain: .2, band: 'lowpass', freq: 700, pan: panX(x) }); audio.tone({ freq: 150 * jit(.1), slideTo: 80, dur: .1, gain: .16, pan: panX(x) }); if (fx.crabs.length < 5) { const dir = x > W / 2 ? -1 : 1; fx.crabs.push({ x, y, dir, t: 0, d: 1.5 + Math.random() * .6 }); for (let i = 0; i < 9; i++) audio.noise({ at: audio.now + .08 + i * .085 * jit(.2), dur: .018, gain: .07, freq: 3400 * jit(.2), q: 4, pan: panX(x + dir * i * 9) }); } }
}
function starTap(x, y) { const a = .35 + Math.random() * .35, dir = x > W / 2 ? -1 : 1; if (fx.sky.length < 6) fx.sky.push({ x, y, dx: Math.cos(a) * dir, dy: Math.sin(a), t: 0, l: 150 + Math.random() * 90 }); const b = [1319, 1568, 1760, 2093][Math.floor(Math.random() * 4)], t = audio.now; [1, 1.335, 1.5, 2].forEach((m, i) => audio.tone({ freq: b * m, at: t + i * .055, dur: .7, gain: .045, send: .8, pan: panX(x + dir * i * 40) })); audio.noise({ at: t, dur: .5, gain: .05, freq: 5200, slideTo: 2400, q: 1.2, send: .5, pan: panX(x) }); }
const buzz = (p) => { if (navigator.userActivation?.hasBeenActive !== false) haptic(p); }; let evAt = -9, quad = null;
/** 보름, 삭, 반달을 지나는 순간 */
function moment(kind, t) {
  if (t - evAt < .4) return; evAt = t;
  if (kind === '보름') { fx.full = 1; S.rock = 1.4; bell(); surge(1); buzz([18, 40, 30]); if (!reduced()) for (let i = 0; i < 3; i++) setTimeout(() => leap(W * (.2 + Math.random() * .55), 1 + Math.random()), 350 + i * 330); }
  else if (kind === '삭') { fx.dark = 1; const a = audio.now; [110, 164.8, 246.9].forEach((f) => audio.tone({ freq: f, at: a, dur: 3.2, attack: .5, gain: .08, send: .7 })); for (let i = 0; i < 9; i++) audio.tone({ freq: 220 * 2 ** (SCALE[Math.floor(Math.random() * 11)] / 12 + 2), at: a + .2 + i * .13, dur: .8, gain: .028, send: .9, pan: Math.random() * 1.6 - .8 }); buzz(12); }
  else { const a = audio.now; [523, 784].forEach((f, i) => audio.tone({ freq: f, at: a + i * .09, dur: 1.4, gain: .06, attack: .004, send: .6 })); buzz(8); }
}

/* ---------- 덧그림 ---------- */
let cur = moonView(S.ms), rot = null, lastD = day0(S.ms), tickAt = 0;
function rotation(l, b) { // 화면 → 달 좌표 (열 우선)
  const cl = Math.cos(l), sl = Math.sin(l), cb = Math.cos(b), sb = Math.sin(b);
  return [cl, 0, -sl, -sl * sb, cb, -cl * sb, sl * cb, sb, cl * cb];
}
function onMoon(lo, la) { const p = [Math.sin(lo * RAD) * Math.cos(la * RAD), Math.sin(la * RAD), Math.cos(lo * RAD) * Math.cos(la * RAD)], v = [0, 1, 2].map((c) => rot[c * 3] * p[0] + rot[c * 3 + 1] * p[1] + rot[c * 3 + 2] * p[2]), a = Math.cos(S.roll), b = Math.sin(S.roll); return [geo.x + (v[0] * a - v[1] * b) * geo.r, geo.y - (v[0] * b + v[1] * a) * geo.r, v[2]]; }
const RABBIT = [ // 달의 바다를 따라 그린 선 [경도, 위도]
  { p: [[22, 2], [38, 0], [45, 9], [38, 18], [25, 17], [20, 9], [22, 2]] },                                   // 머리: 고요의 바다
  { p: [[37, 1], [43, -6], [49, -17], [57, -13], [57, -1], [46, 5]] },                                   // 귀: 풍요의 바다
  { p: [[27, 0], [30, -10], [33, -20], [39, -17], [38, -7], [35, 0]] },                                      // 귀: 감로주의 바다
  { p: [[24, 17], [26, 28], [16, 38], [2, 38], [-10, 48], [-28, 47], [-42, 40], [-58, 38], [-68, 22], [-66, 6], [-54, -4], [-42, -3], [-34, 3]] }, // 등
  { p: [[20, 6], [8, 6], [-4, 1], [-14, -9]] }, { p: [[17, 11], [2, 11], [-14, 3], [-20, -8]] },                                     // 앞발
  { p: [[-16, -13], [-6, -18], [-8, -30], [-18, -33], [-30, -30], [-46, -32], [-48, -20], [-36, -17], [-26, -12], [-16, -13]] }, // 절구: 구름·습기의 바다
  { p: [[34, 11], [35.5, 11.5]] }
];
function curve(pts, k) { // 부드러운 선을 k(0~1)만큼
  const q = pts.map(([a, b]) => onMoon(a, b)); c2.beginPath(); c2.moveTo(q[0][0], q[0][1]); const n = (q.length - 1) * k;
  for (let i = 0; i < q.length - 1 && i < n; i++) { const a = q[Math.max(0, i - 1)], b = q[i], c = q[i + 1], d = q[Math.min(q.length - 1, i + 2)], m = Math.min(1, n - i); for (let t = .125; t <= m + .001; t += .125) { const t2 = t * t, t3 = t2 * t; c2.lineTo(...[0, 1].map((j) => .5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t2 + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t3))); } }
  c2.stroke();
}
function names() {
  const a = clamp(S.mapA * 2); c2.textAlign = 'center';
  if (S.map === 1) {
    const put = (n, lo, la, dot) => { const [x, y, z] = onMoon(lo, la); if (z < .12) return; const fs = W < 860 ? 13 : 14; c2.font = `600 ${fs}px "Hahmlet",serif`; c2.lineWidth = 3.500; c2.strokeStyle = `rgba(10,17,25,${.82 * a})`; c2.fillStyle = `rgba(255,240,206,${a})`; if (dot) { c2.beginPath(); c2.arc(x, y, 2.5, 0, 7); c2.stroke(); c2.fill(); } c2.strokeText(n, x, y + (dot ? -7 : 4)); c2.fillText(n, x, y + (dot ? -7 : 4)); };
    const few = W < 860; SEAS.forEach(([n, lo, la, r, k], i) => (!few || (r > 12 && k > .5)) && put(n, lo, la + [0, 0, 0, 0, 3, -3, 3, -6, 0, 0][i])); CRATERS.slice(0, few ? 0 : 2).forEach(([n, lo, la]) => put(n, lo, la, true));
  } else if (S.map === 2) { c2.lineCap = c2.lineJoin = 'round'; for (const [w, col] of [[4.5, `rgba(20,24,30,.55)`], [1.8, `rgba(255,226,160,.95)`]]) { c2.lineWidth = w; c2.strokeStyle = col; RABBIT.forEach((r, i) => { const k = clamp(S.mapA * 1.1 - i * .16); if (k > 0) curve(r.p, k); }); } }
}
/** 별똥별, 물결, 뛰는 숭어, 갯벌의 게 */
function toys(dt, t) {
  c2.lineCap = 'round'; const lum = .35 + .65 * cur.lit;
  fx.sky = fx.sky.filter((q) => (q.t += dt / .8) < 1); for (const q of fx.sky) { const h = q.l * (1 - (1 - q.t) ** 2), a = Math.sin(Math.min(1, q.t * 1.15) * Math.PI), x = q.x + q.dx * h, y = q.y + q.dy * h, g = c2.createLinearGradient(x, y, x - q.dx * 90, y - q.dy * 90); g.addColorStop(0, `rgba(255,250,230,${a})`); g.addColorStop(1, 'rgba(190,215,255,0)'); c2.strokeStyle = g; c2.lineWidth = 2.6; c2.beginPath(); c2.moveTo(x, y); c2.lineTo(x - q.dx * 90, y - q.dy * 90); c2.stroke(); c2.fillStyle = `rgba(255,255,245,${a})`; c2.beginPath(); c2.arc(x, y, 2.6, 0, 7); c2.fill(); const s = 14 * (1 - q.t); c2.strokeStyle = `rgba(255,240,200,${1 - q.t})`; c2.lineWidth = 1.2; c2.beginPath(); c2.moveTo(q.x - s, q.y); c2.lineTo(q.x + s, q.y); c2.moveTo(q.x, q.y - s); c2.lineTo(q.x, q.y + s); c2.stroke(); }
  fx.drops = fx.drops.filter((q) => (q.t += dt / 1.7) < 1); for (const q of fx.drops) for (let i = 0; i < 3; i++) { const u = q.t - i * .13; if (u <= 0) continue; const R = (6 + 96 * q.a * Math.sqrt(u)) * clamp((q.y - geo.hor) / 55, .22, 1); c2.strokeStyle = `rgba(${i ? '214,226,232' : '255,238,200'},${(1 - q.t) * .75 * lum * q.a})`; c2.lineWidth = 2 - i * .4; c2.beginPath(); c2.ellipse(q.x, q.y, R, R * .24, 0, 0, 7); c2.stroke(); }
  fx.fish = fx.fish.filter((q) => { q.t += dt / q.d; if (q.t >= 1) { const x = q.x + q.dir * 60 * q.s; drop(x, toY(S.level, q.z), .8); plop(x, .6); return false; } return true; });
  for (const q of fx.fish) { const k = clamp(geo.kz / 15 / Math.sqrt(q.z), .35, 1.3) * q.s, x = q.x + q.dir * 60 * q.s * q.t, y = toY(S.level, q.z) - q.h * k * 4 * q.t * (1 - q.t), a = Math.atan2(-q.h * k * 4 * (1 - 2 * q.t), 60 * q.s); c2.save(); c2.translate(x, y); c2.scale(q.dir * k, k); c2.rotate(a); const w = Math.sin(t * 34) * 3, g = c2.createLinearGradient(0, -6, 0, 6); g.addColorStop(0, '#5b7280'); g.addColorStop(.55, '#dfe9ec'); g.addColorStop(1, '#fff6df'); c2.fillStyle = g; c2.beginPath(); c2.moveTo(17, 0); c2.quadraticCurveTo(5, -8, -11, -1 + w * .3); c2.lineTo(-19, -6 + w); c2.lineTo(-16, w * .7); c2.lineTo(-19, 6 + w); c2.lineTo(-11, 1 + w * .3); c2.quadraticCurveTo(5, 7, 17, 0); c2.fill(); c2.fillStyle = '#10191f'; c2.beginPath(); c2.arc(11.500, -1.5, 1.2, 0, 7); c2.fill(); c2.restore(); c2.fillStyle = 'rgba(235,244,246,.8)'; for (let i = 0; i < 6; i++) { const u = q.t * 1.8, dx = (i - 2.5) * 7 * u, dy = -(26 - Math.abs(i - 2.5) * 6) * k * 4 * u * (1 - u); if (u < 1) c2.fillRect(q.x + dx, toY(S.level, q.z) + dy, 2, 2); } }
  fx.crabs = fx.crabs.filter((q) => (q.t += dt / q.d) < 1); for (const q of fx.crabs) { const run = clamp((q.t - .08) / .72), x = q.x + q.dir * 95 * run, dig = clamp((q.t - .84) / .16), k = 1.15 * (1 - dig * .9) * Math.min(1, q.t * 12); c2.save(); c2.translate(x, q.y + dig * 5 + Math.abs(Math.sin(t * 30)) * -1.5); c2.scale(k, k * (1 - dig * .5)); c2.strokeStyle = '#c98a5a'; c2.lineWidth = 1.7; c2.beginPath(); for (const d of [-1, 1]) for (let i = 0; i < 3; i++) { const w = Math.sin(t * 38 + i * 2 + d) * 3; c2.moveTo(d * 6, 0); c2.lineTo(d * (11 + i * 1.5), -4 + i * 2); c2.lineTo(d * (14 + i) + w, 5); } for (const d of [-1, 1]) { c2.moveTo(d * 2.5, -4); c2.lineTo(d * 3, -9); } c2.stroke(); c2.fillStyle = '#b8683f'; c2.beginPath(); c2.ellipse(0, -1, 8.500, 5, 0, 0, 7); c2.fill(); c2.fillStyle = '#e5a878'; c2.beginPath(); c2.ellipse(0, -2.6, 5.5, 2, 0, 0, 7); c2.fill(); for (const d of [-1, 1]) { c2.fillStyle = '#e08a56'; c2.beginPath(); c2.arc(d * 9, -6 - Math.abs(Math.sin(t * 12)) * 1.5, 2.8, 0, 7); c2.fill(); c2.fillStyle = '#fff6df'; c2.beginPath(); c2.arc(d * 3, -9.5, 1.6, 0, 7); c2.fill(); } c2.restore(); }
}
const toY = (h, z = 1) => geo.hor + (6 - h) * geo.kz / z;
function pole() { // 물높이 말뚝: 붉은 눈금 하나가 1m
  const x = W < 860 ? W * .86 : W * .885, w = W < 860 ? 5 : 7, amp = S.amp;
  const pz = geo.pz, top = toY(5.2, pz), bot = toY(-4.6, pz), wl = toY(S.level, pz);
  for (let m = -4; m < 5; m++) { c2.fillStyle = m % 2 ? 'rgba(190,74,52,.95)' : 'rgba(226,218,198,.95)'; const y0 = toY(m + 1, pz), y1 = toY(m, pz); c2.fillRect(x - w / 2, y0, w, Math.min(y1, wl) - y0 > 0 ? Math.min(y1, wl) - y0 : 0); }
  c2.fillStyle = 'rgba(8,14,20,.35)'; c2.fillRect(x - w / 2, top, w * .35, wl - top);
  c2.fillStyle = 'rgba(200,190,160,.10)'; c2.fillRect(x - w / 2, wl, w, Math.max(0, bot - wl) * .5);
  c2.font = `500 13px "Gothic A1",sans-serif`; c2.textAlign = 'right';
  for (const [h, n] of [[amp, '만조'], [-amp, '간조']]) { const y = toY(h, pz); c2.fillStyle = 'rgba(241,234,216,.92)'; c2.fillRect(x - w / 2 - 12, y - .75, 10, 1.5); c2.fillText(n, x - w / 2 - 17, y + 4); }
}
function boat(t) {
  const z = geo.bz, X = W < 860 ? W * .30 : W * .47, bed = -.9, lv = S.level, afloat = clamp((lv - bed - .3) * 1.2), h = Math.max(lv, bed + .25), y = toY(h, z) + Math.sin(t * 1.3) * (1.2 + S.rock * 3) * afloat, s = geo.kz / 15 * (W < 860 ? (geo.pz > 1 ? .74 : 1) : 1.15);
  c2.save(); c2.translate(X, y); c2.rotate(lerp(-.13, Math.sin(t * .9) * .025 + Math.sin(t * 4.2) * .11 * S.rock, afloat)); c2.scale(s, s);
  c2.fillStyle = 'rgba(5,10,14,.5)'; c2.beginPath(); c2.ellipse(2, 7, 46, 4, 0, 0, 7); c2.fill();
  const g = c2.createLinearGradient(0, -14, 0, 8); g.addColorStop(0, '#2b3438'); g.addColorStop(1, '#0c1216'); c2.fillStyle = g;
  c2.beginPath(); c2.moveTo(-46, -13); c2.quadraticCurveTo(-34, 8, -14, 8); c2.lineTo(22, 8); c2.quadraticCurveTo(40, 6, 50, -17); c2.quadraticCurveTo(10, -6, -46, -13); c2.fill();
  c2.strokeStyle = `rgba(233,214,170,${.15 + .4 * cur.lit})`; c2.lineWidth = 1; c2.beginPath(); c2.moveTo(-46, -13); c2.quadraticCurveTo(10, -6, 50, -17); c2.stroke();
  c2.strokeStyle = '#0d1418'; c2.lineWidth = 2.2; c2.beginPath(); c2.moveTo(-6, -9); c2.lineTo(-4, -62); c2.moveTo(-30, -11); c2.lineTo(-30, -26); c2.stroke();
  c2.lineWidth = .8; c2.beginPath(); c2.moveTo(-4, -61); c2.lineTo(48, -17); c2.moveTo(-4, -61); c2.lineTo(-44, -13); c2.stroke();
  const L = c2.createRadialGradient(-30, -28, 0, -30, -28, 26); L.addColorStop(0, 'rgba(255,190,96,.85)'); L.addColorStop(.12, 'rgba(255,170,80,.35)'); L.addColorStop(1, 'rgba(255,150,60,0)'); c2.fillStyle = L; c2.beginPath(); c2.arc(-30, -28, 26, 0, 7); c2.fill();
  c2.restore();
}
function drawBand() {
  b2.clearRect(0, 0, BW, BH); const g = gap(), f = (S.ms - nine(S.ms)) / DAY, n = Math.ceil(BW / g / 2) + 1, y = BH < 100 ? 22 : 36, R = BH < 100 ? 12 : 14;
  b2.textAlign = 'center';
  for (let i = -n; i <= n; i++) {
    const ms = nine(S.ms) + i * DAY, x = BW / 2 + (i - f) * g, q = Math.abs(x - BW / 2), a = clamp(1.1 - q / (BW * .56)), I = info(ms), k = kst(ms), r = R * (1 + .42 * clamp(1 - q / g)), c = 1 - 2 * I.lit;
    b2.globalAlpha = a; b2.save(); b2.translate(x, y); if (!I.wax) b2.scale(-1, 1);
    b2.fillStyle = 'rgba(120,136,146,.26)'; b2.beginPath(); b2.arc(0, 0, r, 0, 7); b2.fill();
    b2.fillStyle = I.ev === '보름달' ? '#ffe3a1' : '#e9e1cd'; b2.beginPath(); b2.arc(0, 0, r, -Math.PI / 2, Math.PI / 2); b2.ellipse(0, 0, Math.abs(c) * r, r, 0, Math.PI / 2, -Math.PI / 2, c > 0); b2.fill(); b2.restore();
    const today = I.d === day0(Date.now()), d = k.getUTCDate(); b2.fillStyle = today ? '#e9c98a' : '#dcd8ca'; b2.font = `${d === 1 || today ? 700 : 500} 13px "Gothic A1",sans-serif`; b2.fillText(d === 1 ? `${k.getUTCMonth() + 1}월` : today ? '오늘' : d, x, y + R * 1.42 + 19);
    if (I.ev && I.ev !== '보름달') { b2.fillStyle = '#b8bcb4'; b2.font = '500 13px "Gothic A1",sans-serif'; b2.fillText(I.ev.replace('달', ''), x, y + R * 1.42 + 35); } else if (I.ev) { b2.fillStyle = '#e9c98a'; b2.font = '700 13px "Gothic A1",sans-serif'; b2.fillText('보름', x, y + R * 1.42 + 35); }
  }
  b2.globalAlpha = 1;
}

/* ---------- 매 프레임 ---------- */
function layout() {
  const ap = 384400 / cur.dist; // 가까울수록 크게 (실제 비율)
  if (W >= 600 && W <= 1000 && H <= 500) { geo.hor = Math.round(H * .52); geo.r = Math.min(H * .2, 90) * ap; geo.x = W * .68; geo.y = H * .25; geo.kz = Math.max(2, (H - 130 - geo.hor) / 9.2); geo.pz = 1; geo.bz = .82; place(''); }
  else if (W < 860) { const R = Math.min(W * .325, H * .178), top = H < 700 ? 6 : 28; geo.r = R * ap; geo.x = W / 2; geo.y = top + R * 1.08; const say = Math.round(geo.y + R * 1.08 + 6); geo.hor = Math.max(say + (phone() ? 98 : 124), Math.round(H * .54)); geo.kz = (H - 150 - geo.hor) / 9.2; geo.pz = Math.max(1.6, 10.6 * geo.kz / (H - 202 - geo.hor)); geo.bz = 1.15; place(say + 'px'); }
  else { geo.hor = Math.round(H * .625); geo.r = Math.min(H * .262, W * .22) * ap; geo.x = W * .62; geo.y = H * .318; geo.kz = (H - 172 - geo.hor) / 9.4; geo.pz = 1; geo.bz = .82; place(''); }
}
let placed = null; const place = (v) => { if (v !== placed) { placed = v; $('.say').style.top = v; } };
function render(_, dt, t) {
  if (S.to != null) {
    S.tt += dt / S.td; const k = clamp(S.tt), e = k < .5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2; S.ms = lerp(S.from, S.to, e);
    if (k >= 1) { S.ms = S.to; S.to = null; if (S.ecl) S.ecl.wait = false; if (info(S.ms).ev === '보름달' && !S.ecl) moment('보름', t); if (S.gift && Math.abs(S.gift - S.ms) < 1) { const i = info(S.ms); S.shareText = `${kst(S.ms).getUTCFullYear()}년 ${kst(S.ms).getUTCMonth() + 1}월 ${kst(S.ms).getUTCDate()}일 밤의 달은 ${i.name}`; $('#live').textContent = S.shareText; S.gift = null; } }
  } else if (S.ecl && !S.ecl.wait) { if (S.ms < S.ecl.t + 2.6 * 36e5) S.ms += dt * 36e5 * .19; }
  else if (!S.drag && S.v) { S.ms += S.v * dt; S.v *= Math.exp(-3.2 * dt); if (Math.abs(S.v) < .5 * DAY) { S.v = 0; const target = nine(S.ms); S.from = S.ms; S.to = target; S.tt = 0; S.td = .4; } }
  S.ms = clamp(S.ms, Date.UTC(1900, 0, 2), Date.UTC(2050, 11, 30));
  S.roll = damp(S.roll, S.map === 2 ? 52 * RAD : 0, 5, dt); cur = moonView(S.ms); rot = rotation(cur.libL * RAD, cur.libB * RAD); layout();
  const d = day0(S.ms);
  if (d !== lastD) { if (t > tickAt && (S.drag || S.v || S.to != null)) { tickAt = t + .07; const i = info(S.ms); pluck(cur.lit * 10, i.ev === '보름달' ? .1 : .055); if (S.drag) haptic(i.ev === '보름달' ? 18 : 4); } lastD = d; }
  const e = elong(S.ms), q = Math.floor(e / 90); if (quad !== null && q !== quad && t > 1) { const up = (q - quad + 4) % 4 === 1, edge = up ? q : quad; if ((q - quad + 4) % 4 !== 2) moment(['삭', '상현', '보름', '하현'][edge], t); } quad = q;
  const move = (S.drag && S.moved) || S.v || S.to != null; S.rub = damp(S.rub, S.held && S.moved ? 1 : 0, S.held ? 9 : 2.5, dt); S.rock *= Math.exp(-1.1 * dt); fx.full *= Math.exp(-.75 * dt); fx.dark *= Math.exp(-.6 * dt); fx.ring += dt;
  if (!reduced() && S.level > .5 && !move && Math.random() < dt * .16) leap(W * (.15 + Math.random() * .6), .9 + Math.random() * 1.2);
  if (glass) { const a = audio.now, f = 220 * 2 ** (SCALE[clamp(Math.round(cur.lit * 10), 0, 10)] / 12); for (const [o, , m] of glass.o) o.frequency.setTargetAtTime(f * m, a, .035); glass.v.gain.setTargetAtTime(S.held && S.moved ? .075 : 0, a, S.held ? .06 : .25); }
  // 물때: 12시간 25분 주기를 11초로 줄여 보여 준다. 폭은 그날의 조차
  S.amp = damp(S.amp, S.ecl ? 3.9 : info(S.ms).amp, 5, dt); if (move) { const k = Math.PI * 2, u = ((Math.PI / 2 - S.tideT) % k + k * 1.5) % k - k / 2; S.tideT += u * (1 - Math.exp(-4 * dt)); } else S.tideT += dt / 11 * Math.PI * 2; S.level = S.amp * Math.sin(S.tideT);
  if (sea) { const a = audio.now; sea.g.gain.setTargetAtTime(.12 + .06 * Math.sin(t * .8) + .035 * S.level / 4, a, .2); sea.f.frequency.setTargetAtTime(700 + 380 * Math.sin(t * .8) + S.level * 60, a, .2); if (t > wash) { wash = t + 3.6 + Math.random() * 2.6; audio.noise({ dur: 2.1, gain: .07 + .012 * S.level, freq: 700, slideTo: 2200, q: .5, send: .25, pan: Math.random() * .8 - .4 }); } }
  if (scene) {
    scene.step();
    const s = cur.shadow && Math.hypot(cur.shadow.x, cur.shadow.y) < cur.shadow.pen + 1.2 ? cur.shadow : null;
    scene.draw({ uRes: [cv.width, cv.height], uMoon: [geo.x * dpr, geo.y * dpr], uR: geo.r * dpr, uHor: geo.hor * dpr, uKz: geo.kz * dpr, uCx: W / 2 * dpr, uLevel: S.level, uTime: reduced() ? 0 : t, uLit: cur.lit, uL: cur.light, uRot: rot, uRoll: [Math.cos(S.roll), Math.sin(S.roll)], uSh: s ? [s.x, s.y, s.umbra, s.pen] : [0, 0, 0, 0], uFx: [fx.full, fx.dark, fx.ring, reduced() ? 0 : Math.max(S.rub, !S.held && t < 9 && S.to == null ? .3 + .3 * Math.sin(t * 3) : 0)] });
  }
  c2.clearRect(0, 0, W, H); if (!scene) flat();
  boat(reduced() ? 0 : t); pole(); toys(dt, t);
  if (S.map) { S.mapA += dt; names(); }
  drawBand(); text(t);
}
function flat() {
  const g = c2.createLinearGradient(0, 0, 0, geo.hor); g.addColorStop(0, '#0b1720'); g.addColorStop(1, '#22333c'); c2.fillStyle = g; c2.fillRect(0, 0, W, H);
  const L = cur.light, a = Math.atan2(-L[1], L[0]), c = 1 - 2 * cur.lit; c2.save(); c2.translate(geo.x, geo.y); c2.rotate(a); c2.fillStyle = '#26323a'; c2.beginPath(); c2.arc(0, 0, geo.r, 0, 7); c2.fill(); c2.fillStyle = '#efe6cf'; c2.beginPath(); c2.arc(0, 0, geo.r, -Math.PI / 2, Math.PI / 2); c2.ellipse(0, 0, Math.abs(c) * geo.r, geo.r, 0, Math.PI / 2, -Math.PI / 2, c > 0); c2.fill(); c2.restore();
  c2.fillStyle = '#4b473f'; c2.fillRect(0, geo.hor, W, H); c2.fillStyle = '#16303b'; c2.fillRect(0, geo.hor, W, Math.max(0, lerp(20, H * .3, (S.level + 4) / 8)));
}

/* ---------- 저장 ---------- */
$('#b-save').onclick = async () => {
  render(1, 0, performance.now() / 1000);
  const o = document.createElement('canvas'), cut = Math.round(((W >= 600 && W <= 1000 && H <= 500) ? H - 130 : W < 860 ? H - 225 : H - 130) * dpr); o.width = cv.width; o.height = cut; const g = o.getContext('2d');
  if (scene) g.drawImage(cv, 0, 0); g.drawImage(over, 0, 0); g.scale(dpr, dpr); g.fillStyle = '#f1ead8'; const x = W < 860 ? 20 : 40;
  let y = W < 860 ? cut / dpr - 74 : H * .30; if (W < 860) { const gr = g.createLinearGradient(0, y - 50, 0, cut / dpr); gr.addColorStop(0, 'rgba(8,14,20,0)'); gr.addColorStop(1, 'rgba(8,14,20,.75)'); g.fillStyle = gr; g.fillRect(0, y - 50, W, 200); g.fillStyle = '#f1ead8'; }
  g.font = '400 16px "Hahmlet",serif'; g.fillText($('#date-t').textContent.replace(' 오늘', ''), x, y); g.font = `600 ${W < 860 ? 32 : 46}px "Hahmlet",serif`; g.fillText($('#name').textContent, x, y + (W < 860 ? 40 : 56));
  await savePNG(o, `moon-${new Date(S.ms + KST).toISOString().slice(0, 10)}`);
};
audio.bindMute($('#b-mute')); $('#b-mute').addEventListener('click', startSea);
document.fonts?.load('600 14px "Hahmlet"', '달'); document.fonts?.load('600 14px "Gothic A1"', '달');

// 첫 장면: 초승달에서 오늘 달까지 차오르며 도착한다
if (!reduced()) { S.ms = now - 9 * DAY; go(now); S.td = 2.6; }
loop({ render });
window.__lab = { S, fx, get view() { return cur; }, info, go, geo, wetAt };
