import { $, clamp, lerp, rng, reduced, fitCanvas, pointIn, haptic, audio, loop } from '../lib/kit.js';
import * as S from './sim.js';
import { HUE, plan, paintTown, drawWin } from './town.js';

/* ---------- 악보 ---------- */
// 배치는 tools가 아니라 손으로 적은 선율을 물리로 풀어 얻은 좌표다. 가로 화면과 세로 화면이 따로 있다.
const SONGS = [
  { name: '처마 끝', desc: '나무와 유리, 고무로 만든 한 마디 반복', wide: '1~2k~0~-y2.95.-qy.jx.1_-ol.lk.-ck.v2.0_-91.yo.3w.14d.0_11a.1y4.1ce.1lu.0_c8.1bl.s0.1jr.0_-dm.1f8.15.1b2.1_-yu.1jl.-fw.1l3.0_-1v5.1bs.-1hs.1lj.0_t8.h8.175.as.3_8l.m6.p0.k1.3_-de.gd.2x.q5.3~-tz.5k.8.1_zv.5k.8.7~',
    tall: '1~2k~0~jg.en.w8.ct.3_13.1j7.gd.1ke.3_-kh.au.-ay.f5.1_n.pu.ae.he.0_-e2.k4.-2p.mp.0_-vp.q0.-js.xk.0_-gv.pp.-68.wz.1_-a8.11l.53.12f.0_og.182.wg.wg.0~nt.5k.8.7_-d5.5k.8.1~' },
  { name: '돌림노래', desc: '프랑스 전래 「프레르 자크」의 앞 네 마디', wide: '1~34~1~-ya.97.-ob.he.0_-o1.p0.-cd.pl.0_-4l.js.5v.k8.0_dt.wo.n6.nt.0_-49.v6.88.rw.0_-qq.15i.-f3.166.0_-18t.xz.-ye.yv.0_-1qt.11e.-1hc.1a3.0_-1e7.13i.-13y.15i.2_-sq.1cd.-jo.1e3.2_-50.1fo.2z.1gc.2_1g5.2hw.1o5.2b6.2_ap.1zm.j6.23a.2_-ch.1pk.-5q.1tw.2~-ua.5k.g.1~',
    tall: '1~34~1~-jm.8y.-91.gb.0_-8c.mu.3c.nd.0_82.k0.ig.is.0_pf.pr.xl.fr.0_7i.x6.j8.rt.0_-jm.16c.-b3.1eb.0_-k.13l.9u.12n.0_lt.1bk.v8.12s.0_5a.19x.eu.15p.2_-cu.1js.-73.1r0.2_hf.1wz.on.1ti.2_rc.1tp.xy.1ll.2_5z.26k.dl.21c.2_-w4.2ts.-p5.2xq.2~-ep.5k.g.1~' },
  { name: '끝없는 고리', desc: '여덟 박마다 구슬이 고리를 타고 돌아와요', wide: '1~2c~3~-16n.bo.-tc.li.1_-im.15u.-8a.w8.1_-14s.ta.-nq.yb.0_-1w7.t1.-1m2.14j.1_-146.11v.-oy.1d8.0_-64.2jy.8f.2c1.2_-zp.1es.-ma.1qg.2_mk.be.10b.mp.2_17u.1bv.1mc.xq.3~-11c.5k.w.0_rs.5k.6.5~-1if.2qq.-11c.5k',
    tall: '1~2c~3~eh.j9.sm.dc.2_-4x.l5.at.qc.3_-i9.hk.-4w.d1.1_-xk.gv.-pp.ph.1_-jx.nk.-53.re.0_ii.1ht.tg.1b0.1_-bf.xj.4o.11f.0_-rp.160.-gt.1ey.2_-1m.1gm.bh.18m.2~nw.5k.6.5_-bj.5k.w.0~-jw.2ft.-bj.5k' }
];
const DO = ['도', '도♯', '레', '레♯', '미', '파', '파♯', '솔', '솔♯', '라', '라♯', '시'];
const RATES = [[0, '누를 때만'], [0.5, '반 박'], [1, '한 박'], [2, '두 박'], [3, '세 박'], [4, '네 박'], [8, '여덟 박'], [16, '열여섯 박']];
const SAVE = 'wl_bounce_score';

let score, songIdx = 0, tool = 0, sel = null, playing = true, magnet = true, rainOn = true, undo = [];
const cv = $('#stage'), g = cv.getContext('2d');

/* ---------- 화면 좌표 ---------- */
const cam = { x: 0, y: 500, s: 1, cx: 0, cy: 0 };
const X = (x) => cam.cx + (x - cam.x) * cam.s, Y = (y) => cam.cy + (y - cam.y) * cam.s;
const inv = (p) => ({ x: (p.x - cam.cx) / cam.s + cam.x, y: (p.y - cam.cy) / cam.s + cam.y });
let bg = null, bgClear = null, town = null, view, VF = S.FLOOR; // VF: 화면에 보이는 바닥의 높이
function fit() {
  if (!view?.w || !score) return;
  const land = view.w >= 600 && view.w <= 1000 && view.h <= 500, small = view.w <= 760, top = land ? 34 : small ? 58 : 44, bottom = land ? 70 : small ? 140 : 84, H = view.h - top - bottom;
  let ex = small ? 312 : 500;
  for (const b of score.boards) ex = Math.max(ex, Math.abs(b.x1) + 14, Math.abs(b.x2) + 14);
  for (const f of score.feeders) ex = Math.max(ex, Math.abs(f.x) + 30);
  for (const r of score.rings) ex = Math.max(ex, Math.abs(r.ax) + 34, Math.abs(r.bx) + 34);
  // 악보가 차지하는 만큼만 비춰 악기를 크게 보여 준다
  const low = Math.max(...score.boards.flatMap((b) => [b.y1, b.y2]), ...score.rings.flatMap((r) => [r.ay, r.by]), 420) + 190;
  VF = clamp(low, 640, S.FLOOR); cam.s = Math.min(H / VF, view.w / 2 / ex); VF = clamp(H / cam.s, VF, S.FLOOR);
  cam.cx = view.w / 2; cam.cy = top + H - (VF - cam.y) * cam.s; // 바닥을 늘 같은 자리에
  if (cam.s * VF < H * 0.9) cam.cy -= (H - cam.s * VF) * 0.35;
  paintBackdrop();
}

/* ---------- 배경: 비 오는 옥상 ---------- */
const ctx2 = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return [c, c.getContext('2d')]; };
let floorY = 0;
function paintBackdrop() {
  const { w, h, dpr } = view; floorY = Math.min(h - 40, Y(VF) - 6); const id = `${w}/${h}/${dpr}/${Math.round(floorY)}`; if (town?.id === id) return;
  const lit = town ? town.wins.filter((v) => v.on > 0).length / town.wins.length : 0; town = plan(w, h, floorY); town.id = id; bg = paintTown(w, h, dpr, town, 0); bgClear = paintTown(w, h, dpr, town, 1); for (let n = Math.floor(lit * town.wins.length); n > 0; n--) lightOne(Math.floor(Math.random() * 14), 0);
}
/* ---------- 동네: 소리가 날 때마다 창문이 켜지고, 다 켜지면 비가 그친다 ---------- */
let sky = 0, cleared = false, clearT = -1, thrill = 0;
const litShare = () => town.wins.reduce((a, v) => a + (v.on > 0 ? 1 : 0), 0) / town.wins.length;
function lightOne(n, b) { const L = town.list, dark = (q) => q.wins.filter((v) => !v.on); let c = b ? dark(b) : []; if (!c.length) { const rest = L.filter((q) => dark(q).length); if (!rest.length) return null; c = dark(rest[Math.floor(Math.random() * rest.length)]); } const v = c[Math.floor(Math.random() * c.length)]; v.on = 0.86 + Math.random() * 0.14; v.pop = 1; v.hue = n; return v; }
/** 음 하나: 그 음의 자리에 선 건물이 아래에서 위로 번쩍이고 창문이 켜진다 */
function sing(n, vel, x) {
  if (!town) return; const L = town.list, b = L[clamp(Math.floor((x ?? (n + 0.5) / 14 * view.w) / view.w * L.length), 0, L.length - 1)]; b.v = Math.min(1.15, 0.5 + vel * 0.7); b.hue = n; thrill = Math.min(1, thrill + 0.16 + vel * 0.2);
  if (cleared) { for (const v of b.wins) if (Math.random() < 0.3) { v.hue = n; v.pop = 1; } return; }
  for (let k = Math.ceil(town.wins.length / 150); k > 0; k--) lightOne(n, k > 1 ? null : b); if (litShare() >= 1) letClear();
}
function letClear() {
  cleared = true; clearT = 0; rainSound(); hint('비가 그쳤어요. 온 동네가 듣고 있어요.'); setTimeout(() => hint(null), 6000); haptic([12, 50, 24]);
  if (a0 === null && !audio.ctx) return; const N = S.SCALES[score.scale].notes, t = audio.now + 0.05; for (let i = 0; i < 14; i++) strike(audio.ctx, audio.master, audio.wet, { m: i % 3 === 2 ? 2 : 1, midi: N[i] + (i % 3 === 2 ? 12 : 12), vel: 0.35 + i * 0.03, at: t + i * 0.075, pan: (i - 6.5) / 9 });
  for (const [i, k] of [0, 2, 3, 5].entries()) audio.tone({ freq: 440 * 2 ** ((N[k] - 69) / 12), type: 'triangle', at: t + 0.9, attack: 0.5, dur: 4, gain: 0.035, cutoff: 1100, send: 0.7, pan: (i - 1.5) * 0.3 }); audio.noise({ at: t, dur: 1.6, gain: 0.03, freq: 700, slideTo: 5200, q: 0.8, send: 0.5 });
}
function dim() { cleared = false; clearT = -1; if (town?.wins) for (const v of town.wins) v.on = v.pop = 0; if (rainNode) rainSound(); }

/* 미리 그린 빛 */
const glow = (() => { const [c, x] = ctx2(128, 128), q = x.createRadialGradient(64, 64, 0, 64, 64, 64); q.addColorStop(0, 'rgba(255,214,150,1)'); q.addColorStop(0.25, 'rgba(255,190,110,.42)'); q.addColorStop(1, 'rgba(255,170,90,0)'); x.fillStyle = q; x.fillRect(0, 0, 128, 128); return c; })();
const beadSprites = ['#7fc4c9', '#e9a35c', '#c98aa6'].map((col) => {
  const [c, x] = ctx2(64, 64);
  let q = x.createRadialGradient(34, 38, 2, 32, 32, 27); q.addColorStop(0, '#fffbe8'); q.addColorStop(0.35, col); q.addColorStop(0.8, col); q.addColorStop(1, '#16242a');
  x.globalAlpha = 0.92; x.fillStyle = q; x.beginPath(); x.arc(32, 32, 27, 0, 7); x.fill(); x.globalAlpha = 1;
  x.strokeStyle = 'rgba(255,255,255,.55)'; x.lineWidth = 2; x.beginPath(); x.arc(32, 32, 25, 0.4, 1.5); x.stroke();
  x.fillStyle = 'rgba(255,255,255,.95)'; x.beginPath(); x.ellipse(23, 21, 7, 4.6, -0.7, 0, 7); x.fill();
  return c;
});

/* ---------- 발판 그리기 ---------- */
function drawBoard(x, len, m, th, lit, seed = 1, hue = null) {
  // (0,0)에서 오른쪽으로 len, 두께 th. x는 이미 옮기고 돌린 컨텍스트
  const h = th / 2, r = rng(seed * 97 + m), rad = m === 1 ? 2 : m === 0 ? 1.5 : h;
  x.lineWidth = 1;
  let q = x.createLinearGradient(0, -h, 0, h);
  if (m === 0) { q.addColorStop(0, '#d8a263'); q.addColorStop(0.3, '#a86f38'); q.addColorStop(1, '#5b3517'); }
  else if (m === 1) { q.addColorStop(0, 'rgba(226,250,244,.92)'); q.addColorStop(0.28, 'rgba(142,206,200,.50)'); q.addColorStop(0.8, 'rgba(92,160,160,.42)'); q.addColorStop(1, 'rgba(206,244,236,.8)'); }
  else if (m === 2) { q.addColorStop(0, '#6b777a'); q.addColorStop(0.22, '#f0f4f0'); q.addColorStop(0.45, '#9aa7a8'); q.addColorStop(0.8, '#465257'); q.addColorStop(1, '#8a9798'); }
  else { q.addColorStop(0, '#b2503f'); q.addColorStop(0.35, '#8a342b'); q.addColorStop(1, '#3f1513'); }
  x.fillStyle = 'rgba(4,10,12,.35)'; x.beginPath(); x.roundRect(1, -h + 3, len, th, rad); x.fill();
  x.fillStyle = q; x.beginPath(); x.roundRect(0, -h, len, th, rad); x.fill();
  if (m === 0) {
    x.strokeStyle = 'rgba(58,30,10,.45)'; x.lineWidth = 0.8;
    for (let i = 0; i < 3; i++) { const y = -h + th * (0.3 + i * 0.22), a = r() * 9; x.beginPath(); for (let k = 0; k <= len; k += 9) x.lineTo(k, y + Math.sin(k * 0.05 + a) * 0.9); x.stroke(); }
    x.fillStyle = '#2b1a0c'; for (const k of [5, len - 5]) { x.beginPath(); x.arc(k, 0, 1.5, 0, 7); x.fill(); }
  } else if (m === 1) {
    x.strokeStyle = 'rgba(240,255,250,.9)'; x.beginPath(); x.moveTo(3, -h + 1); x.lineTo(len - 3, -h + 1); x.stroke();
    x.fillStyle = 'rgba(255,255,255,.35)'; for (let k = len * 0.2; k < len; k += len * 0.4) { x.beginPath(); x.moveTo(k, -h); x.lineTo(k + 9, -h); x.lineTo(k + 3, h); x.lineTo(k - 6, h); x.fill(); }
  } else if (m === 2) {
    x.fillStyle = '#33403f'; for (const k of [0, len - 5]) { x.beginPath(); x.roundRect(k, -h - 1, 5, th + 2, 2); x.fill(); }
  } else {
    x.strokeStyle = 'rgba(255,190,170,.28)'; x.beginPath(); for (let k = 6; k < len - 4; k += 6) { x.moveTo(k, -h + 1.5); x.lineTo(k, h - 1.5); } x.stroke();
  }
  if (lit > 0.01) { x.globalAlpha = lit * 0.85; x.globalCompositeOperation = 'lighter'; x.fillStyle = hue || (m === 1 ? '#a8fff0' : '#ffd79a'); x.beginPath(); x.roundRect(0, -h, len, th, rad); x.fill(); x.globalCompositeOperation = 'source-over'; x.globalAlpha = 1; }
}

/* ---------- 소리 ----------
 * 재질마다 실제 막대·판의 진동비를 더해(모드 합성) 음 하나를 미리 만들어 둔다.
 * [비율, 세기, 60dB 줄어드는 시간(초, 도4 기준)]
 */
const MODES = [
  { len: 1.1, gain: 1.0, peak: 0.24, cut: 900, knock: 0.16, modes: [[1, 1, 0.75], [3.99, 0.34, 0.24], [9.2, 0.13, 0.09]] },      // 나무: 마림바처럼 깎은 막대
  { len: 2.6, gain: 1.0, peak: 0.15, cut: 1500, knock: 0.05, modes: [[1, 1, 2.3], [2.76, 0.34, 1.1], [5.4, 0.16, 0.5], [8.93, 0.07, 0.25]] }, // 유리: 양 끝이 자유로운 막대
  { len: 3.0, gain: 1.0, peak: 0.16, cut: 1200, knock: 0.05, modes: [[1, 1, 2.8], [1.003, 0.4, 2.8], [2, 0.22, 1.6], [4, 0.28, 1.1], [6.7, 0.1, 0.4]] }, // 쇠
  { len: 0.9, gain: 1.0, peak: 0.34, cut: 700, knock: 0.08, modes: [[1, 1, 0.55], [2, 0.28, 0.3], [3, 0.08, 0.14]] }                // 고무: 짧고 낮은 뜯는 소리
];
export function renderNote(m, midi, sr) {
  const d = MODES[m], f = 440 * 2 ** ((midi - 69) / 12), n = Math.floor(sr * d.len), out = new Float32Array(n), r = rng(m * 100 + midi), dec = clamp((261.6 / f) ** 0.5, 0.5, 1.5);
  for (const [ratio, amp, t60] of d.modes) {
    const w = 2 * Math.PI * f * ratio / sr; if (w > 2.6) continue;
    const k = Math.exp(-6.9 / (t60 * dec * sr)), c = 2 * Math.cos(w) * k, k2 = k * k; let a = 0, b = Math.sin(w) * k * amp; // 감쇠 사인을 점화식으로
    for (let i = 1; i < n; i++) { out[i] += b; const z = c * b - k2 * a; a = b; b = z; }
  }
  let lp = 0; const kn = Math.floor(sr * 0.02);
  for (let i = 0; i < kn; i++) { lp += ((r() * 2 - 1) - lp) * 0.3; out[i] += lp * d.knock * 3 * (1 - i / kn) ** 2; }
  const at = Math.floor(sr * 0.0012), rel = Math.floor(sr * 0.08); let pk = 0;
  for (let i = 0; i < at; i++) out[i] *= i / at;
  for (let i = 0; i < rel; i++) out[n - 1 - i] *= i / rel;
  for (let i = 0; i < n; i++) pk = Math.max(pk, Math.abs(out[i]));
  for (let i = 0; i < n; i++) out[i] /= pk;
  return out;
}
const bank = new Map(), raw = new Map(); // raw: 소리 장치가 열리기 전에 미리 계산해 둔 음
const rawNote = (m, midi) => { const k = m * 200 + midi; if (!raw.has(k)) raw.set(k, renderNote(m, midi, 48000)); return raw.get(k); };
function noteBuf(ctx, m, midi) {
  const k = m * 200 + midi; let b = bank.get(k);
  if (!b) { const d = rawNote(m, midi); b = ctx.createBuffer(1, d.length, 48000); b.copyToChannel(d, 0); bank.set(k, b); }
  return b;
}
function strike(ctx, out, wet, { m, midi, vel, at, pan }) {
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), v = ctx.createGain(), p = ctx.createStereoPanner(), w = ctx.createGain();
  s.buffer = noteBuf(ctx, m, midi); f.type = 'lowpass'; f.Q.value = 0.3; f.frequency.value = Math.min(MODES[m].cut + vel * 9000, 16000);
  v.gain.value = 2.1 * MODES[m].peak * (0.35 + 0.65 * vel); p.pan.value = clamp(pan, -0.8, 0.8); w.gain.value = [0.22, 0.5, 0.42, 0.12][m];
  s.connect(f).connect(v).connect(p).connect(out); p.connect(w).connect(wet); s.start(at);
}
const midiOf = (b) => S.SCALES[score.scale].notes[S.idxOf(S.boardLen(b))] + S.MATS[b.m].oct;
const label = (b) => DO[S.SCALES[score.scale].notes[S.idxOf(S.boardLen(b))] % 12];
let rainNode = null;
/* 빗소리는 첫 터치 때 멈칫하지 않게 화면이 한가할 때 조금씩 만들어 둔다 */
const RN = 48000 * 6, rainData = [0, 1].map(() => new Float32Array(RN)), rainJobs = rainData.flatMap((d) => [
  () => { let a = 0; for (let i = 0; i < RN; i++) { const u = Math.random() * 2 - 1; a += (u - a) * 0.12; d[i] += a * 0.5; } },
  ...Array.from({ length: 5 }, () => () => { for (let k = 0; k < 140; k++) { const s = Math.floor(Math.random() * (RN - 900)), f = 1800 + Math.random() * 4200, amp = 0.05 + Math.random() ** 3 * 0.4; for (let i = 0; i < 800; i++) d[s + i] += Math.sin(i * f * 6.283 / 48000) * amp * Math.exp(-i / 90); } }),
  () => { const fade = 14400; for (let i = 0; i < fade; i++) { d[i] *= i / fade; d[RN - 1 - i] *= i / fade; } } // 이음매는 두 층이 번갈아 덮는다
]);
setTimeout(function next() { rainJobs.shift()?.(); if (rainJobs.length) setTimeout(next, 45); }, 500);
function rainSound() {
  const c = audio.ctx; if (!c) return;
  if (!rainNode) {
    while (rainJobs.length) rainJobs.shift()(); const buf = c.createBuffer(2, RN, 48000); for (let ch = 0; ch < 2; ch++) buf.copyToChannel(rainData[ch], ch);
    rainNode = c.createGain(); rainNode.gain.value = 0;
    for (const off of [0, 3]) { const s = c.createBufferSource(); s.buffer = buf; s.loop = true; s.connect(rainNode); s.start(0, off); }
    rainNode.connect(audio.master);
  }
  rainNode.gain.setTargetAtTime(rainOn ? (cleared ? 0.006 : 0.05) : 0, c.currentTime, 0.5);
}

/* ---------- 시계 ----------
 * 물리를 화면보다 LOOK초 먼저 계산해 두고, 그때 찾은 충돌 시각에 소리를 예약한다.
 * 그래서 화면이 끊겨도 박자는 오디오 시계 그대로 정확하다.
 */
const LOOK = 0.1;
let simT = 0, visT = 0, a0 = null, stepNo = 0, beads = [], events = [];
let h16 = 0, nSub = 0, hStep = 0;
function setTempo() { nSub = S.stepsPer16(score.bpm); h16 = 60 / score.bpm / 4; hStep = h16 / nSub; }
const beatNow = () => visT / (h16 * 4);
function resetClock() { beads = []; events = []; stepNo = 0; simT = 0; visT = -0.02; a0 = null; flash.clear(); }
const flash = new Map(); // 발판 → 빛 세기
function runSim() {
  while (simT < visT + LOOK) {
    if (stepNo % (nSub * 2) === 0) { // 반 박마다 홈통 확인
      const half = stepNo / (nSub * 2); backing(half);
      score.feeders.forEach((f, i) => { if (f.e && (((half - f.o * 2) % (f.e * 2)) + f.e * 2) % (f.e * 2) === 0) drop(f, i); });
    }
    for (let i = beads.length - 1; i >= 0; i--) {
      const b = beads[i]; if (b.dead) { if (visT > b.dead + 0.3) beads.splice(i, 1); continue; }
      const alive = S.advance(b, score, hStep, simT, (bd, t, v) => onHit(b, bd, t, v), (r, t) => events.push({ t, k: 'warp', r }));
      if (!alive) { b.dead = simT; if (Math.abs(b.x) < 1400) events.push({ t: simT, k: 'splash', x: b.x, c: b.c }); }
      b.h.push(b.x, b.y); if (b.h.length > 120) b.h.splice(0, 40), b.hn += 20;
    }
    simT += hStep; stepNo++;
  }
}
/** 동네가 밝아질수록 베이스, 셰이커, 화음이 한 겹씩 더해진다 */
const ROOTS = [[0, -3, 5, -5], [0, 0, 0, 0], [0, -4, 3, -2], [0, -4, 0, -4], [0, 0, 0, 0]];
function backing(half) {
  if (a0 === null || !playing || !town || !score.boards.length) return; const at = a0 + simT; if (at < audio.ctx.currentTime - 0.02) return; const p = cleared ? 1 : litShare(), bar = Math.floor(half / 8), k = half % 8, base = S.SCALES[score.scale].notes[0], root = base + ROOTS[score.scale][bar % 4], hz = (m) => 440 * 2 ** ((m - 69) / 12);
  if (p > 0.12 && (k === 0 || k === 3 || k === 6)) audio.tone({ freq: hz(root - 12 + (k === 6 ? 7 : 0)), type: 'triangle', at, dur: 0.42, gain: k ? 0.05 : 0.08, cutoff: 520 });
  if (p > 0.36) audio.noise({ at, dur: 0.035, gain: (k % 2 ? 0.014 : 0.007) * (0.8 + Math.random() * 0.4), band: 'highpass', freq: 6800, pan: k % 4 < 2 ? 0.25 : -0.25 });
  if (p > 0.6 && k === 0) for (const [i, d] of [0, 7, 16].entries()) audio.tone({ freq: hz(root + (d === 16 && score.scale >= 2 ? 15 : d)), type: 'sine', at, attack: 0.25, dur: h16 * 14, gain: 0.02, cutoff: 900, send: 0.5, pan: (i - 1) * 0.4 });
}
function drop(f, i) {
  // 고리를 돌아온 구슬이 마침 그 자리에 있으면 하나로 둔다
  if (beads.some((b) => !b.dead && Math.hypot(b.x - f.x, b.y - f.y) < 6)) return;
  if (beads.length > 60) return;
  addBead(f.x, f.y, i % 3); events.push({ t: simT, k: 'drop', f });
}
function addBead(x, y, c) { const b = S.spawn(x, y); Object.assign(b, { c, h: [x, y], hn: stepNo, dead: 0, last: null, lastT: -1 }); beads.push(b); return b; }
function onHit(b, bd, t, v) {
  if (b.last === bd && t - b.lastT < 0.06) return;
  b.last = bd; b.lastT = t;
  const vel = clamp((v - 70) / 520, 0, 1), midi = midiOf(bd);
  events.push({ t, k: 'hit', bd, x: b.x, y: b.y, vel, c: b.c });
  log.push({ t, beat: t / (h16 * 4), midi, m: bd.m }); if (log.length > 400) log.shift();
  if (a0 !== null && playing) { const at = a0 + t; if (at > audio.ctx.currentTime - 0.02) strike(audio.ctx, audio.master, audio.wet, { m: bd.m, midi, vel, at: Math.max(at, audio.ctx.currentTime), pan: b.x / 700 }); }
}
const log = [];
function posAt(b, t) {
  const i = clamp(t / hStep - b.hn, 0, b.h.length / 2 - 1), k = Math.floor(i), f = i - k, h = b.h;
  if (t / hStep < b.hn) return null;
  const x0 = h[k * 2], y0 = h[k * 2 + 1], x1 = h[k * 2 + 2] ?? x0, y1 = h[k * 2 + 3] ?? y0;
  return Math.hypot(x1 - x0, y1 - y0) > 40 ? [x0, y0] : [lerp(x0, x1, f), lerp(y0, y1, f)];
}
function tickClock(dt) {
  if (!playing) return;
  const c = audio.ctx;
  if (c?.state === 'running') {
    if (a0 === null) a0 = c.currentTime - visT + 0.02;
    const target = c.currentTime - a0 - (c.outputLatency || 0);
    visT += dt; const err = target - visT; visT += Math.abs(err) > 0.2 ? err : err * Math.min(1, dt * 6);
  } else { a0 = null; visT += dt; }
  if (visT + LOOK - simT > 0.6) { simT = visT + LOOK - 0.3; beads.forEach((b) => (b.dead = b.dead || simT)); stepNo = Math.round(simT / hStep); simT = stepNo * hStep; beads = []; }
  runSim();
}

/* ---------- 예상 길과 박자 자석 ---------- */
let guides = [], guideA = 0;
function refresh() { // 악보가 바뀔 때마다
  guides = score.feeders.map((f) => ({ f, ...S.trace(score, f.x, f.y, 14) }));
  $('#b-undo').disabled = !undo.length;
  try { localStorage.setItem(SAVE, S.encode(score)); } catch { /* 저장 불가 */ }
}
const offGrid = (t) => { const u = t / h16; return Math.abs(u - Math.round(u)) * h16; };
function snapToBeat(bd) {
  if (!magnet) return 0;
  let f = null, k = -1;
  for (const q of score.feeders) { k = S.trace(score, q.x, q.y, 14).hits.findIndex((z) => z.bd === bd); if (k >= 0) { f = q; break; } }
  if (!f) return 0;
  const o = { ...bd }, dx = bd.x2 - bd.x1, dy = bd.y2 - bd.y1, l = Math.hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l; let best = null;
  for (let d = 0; d <= 34; d += 1) for (const sg of d ? [1, -1] : [1]) {
    bd.x1 = o.x1 + nx * d * sg; bd.y1 = o.y1 + ny * d * sg; bd.x2 = o.x2 + nx * d * sg; bd.y2 = o.y2 + ny * d * sg;
    const hit = S.trace(score, f.x, f.y, 14).hits[k]; if (hit?.bd !== bd) continue;
    const e = offGrid(hit.t), cost = Math.max(e, 0.004) + d * 0.0001;
    if (!best || cost < best.cost) best = { cost, e, x1: bd.x1, y1: bd.y1, x2: bd.x2, y2: bd.y2 };
  }
  Object.assign(bd, best ? { x1: best.x1, y1: best.y1, x2: best.x2, y2: best.y2 } : o);
  return best?.e ?? 1;
}
function snapLen(b, end = 2) { // 끌고 있는 끝을 음높이 눈금에 붙인다
  const ax = end === 2 ? b.x1 : b.x2, ay = end === 2 ? b.y1 : b.y2, px = end === 2 ? b.x2 : b.x1, py = end === 2 ? b.y2 : b.y1;
  const l = Math.hypot(px - ax, py - ay) || 1, L = S.lenOf(S.idxOf(l)), qx = ax + (px - ax) * L / l, qy = ay + (py - ay) * L / l;
  if (end === 2) { b.x2 = qx; b.y2 = qy; } else { b.x1 = qx; b.y1 = qy; }
}
const push = () => { undo.push(S.encode(score)); if (undo.length > 60) undo.shift(); };
function tapNote(b, vel = 0.4) { if (audio.ctx) strike(audio.ctx, audio.master, audio.wet, { m: b.m, midi: midiOf(b), vel, at: audio.ctx.currentTime, pan: (b.x1 + b.x2) / 1400 }); flash.set(b, 0.8); }

/* ---------- 손 ---------- */
let act = null;
let woke = false; const unlock = () => { audio.ensure(); if (!woke && audio.ctx) { woke = true; rainSound(); warm(); } };
function warm() { // 음을 조금씩 미리 만든다
  const jobs = []; for (const b of score.boards) jobs.push([b.m, midiOf(b)]); for (const n of S.SCALES[score.scale].notes) jobs.push([1, n + 12 * (n < 72)]);
  const run = () => { const j = jobs.shift(); if (!j) return; rawNote(...j); setTimeout(run, 12); }; run();
}
function hitTest(p, touch) {
  const px = touch ? 1.35 : 1, w = inv(p), near = (x, y) => Math.hypot(X(x) - p.x, Y(y) - p.y);
  if (sel?.k === 'board') { if (near(sel.o.x1, sel.o.y1) < 18 * px) return { k: 'end', o: sel.o, end: 1 }; if (near(sel.o.x2, sel.o.y2) < 18 * px) return { k: 'end', o: sel.o, end: 2 }; }
  for (const f of score.feeders) if (near(f.x, f.y - 26) < 32 * px || near(f.x, f.y) < 24 * px) return { k: 'feeder', o: f };
  for (const r of score.rings) { if (near(r.ax, r.ay) < 26 * px) return { k: 'ring', o: r, end: 'a' }; if (near(r.bx, r.by) < 26 * px) return { k: 'ring', o: r, end: 'b' }; }
  let best = null, bd = 13 * px;
  for (const b of score.boards) { const d = S.segDist(w.x, w.y, b).d * cam.s; if (d < bd) { bd = d; best = b; } }
  if (best) { if (near(best.x1, best.y1) < 12 * px) return { k: 'end', o: best, end: 1 }; if (near(best.x2, best.y2) < 12 * px) return { k: 'end', o: best, end: 2 }; return { k: 'board', o: best }; }
  return null;
}
let firstTouch = 0;
cv.addEventListener('pointerdown', (e) => {
  if (act || e.button > 0) return;
  if (!firstTouch) { firstTouch = 1; setTimeout(() => { if (!cleared && litShare() < 1) hint('소리가 날 때마다 창문이 켜져요. 다 켜지면 비가 그쳐요.'); setTimeout(() => { if (!cleared) hint(null); }, 6500); }, 1800); }
  unlock(); closeSheet();
  try { cv.setPointerCapture(e.pointerId); } catch { /* 이미 끝난 포인터 */ }
  const p = pointIn(cv, e), w = inv(p), h = hitTest(p, e.pointerType !== 'mouse');
  act = { id: e.pointerId, p0: p, w0: w, moved: false, h, before: S.encode(score), start: h && { ...h.o } };
  if (!h) act.draw = tool === 4 ? { k: 'ring', ax: w.x, ay: w.y, bx: w.x, by: w.y } : { k: 'board', x1: w.x, y1: w.y, x2: w.x, y2: w.y, m: tool, n: -1 };
});
cv.addEventListener('pointermove', (e) => {
  const p = pointIn(cv, e), w = inv(p);
  if (!act) { if (e.pointerType === 'mouse') cv.style.cursor = hitTest(p, false) ? 'grab' : 'crosshair'; return; }
  if (act.id !== e.pointerId) return;
  if (!act.moved && Math.hypot(p.x - act.p0.x, p.y - act.p0.y) < 7) return;
  act.moved = true; hidePop();
  const dx = w.x - act.w0.x, dy = w.y - act.w0.y, h = act.h, s = act.start;
  if (act.draw) {
    if (act.draw.k === 'ring') { act.draw.bx = w.x; act.draw.by = clamp(w.y, 30, 960); }
    else { act.draw.x2 = w.x; act.draw.y2 = w.y; snapLen(act.draw); tickPitch(act.draw); }
  } else if (h.k === 'board') { Object.assign(h.o, { x1: s.x1 + dx, y1: s.y1 + dy, x2: s.x2 + dx, y2: s.y2 + dy }); sel = h; refresh(); }
  else if (h.k === 'end') { if (h.end === 1) { h.o.x1 = w.x; h.o.y1 = w.y; } else { h.o.x2 = w.x; h.o.y2 = w.y; } snapLen(h.o, h.end); tickPitch(h.o); sel = { k: 'board', o: h.o }; refresh(); }
  else if (h.k === 'feeder') { h.o.x = s.x + dx; h.o.y = clamp(s.y + dy, 50, 700); sel = h; refresh(); }
  else { h.o[h.end + 'x'] = s[h.end + 'x'] + dx; h.o[h.end + 'y'] = clamp(s[h.end + 'y'] + dy, 30, 960); sel = h; refresh(); }
});
let lastPitch = -1;
function tickPitch(b) { const i = S.idxOf(S.boardLen(b)); if (i !== lastPitch) { lastPitch = i; tapNote(b, 0.15); haptic(4); } }
const pushCode = (c) => { undo.push(c); if (undo.length > 60) undo.shift(); };
function endPointer(e, cancel) {
  if (!act || act.id !== e.pointerId) return;
  const a = act; act = null; lastPitch = -1;
  if (cancel) { score = S.decode(a.before) || score; sel = null; refresh(); return; }
  if (a.draw) {
    if (!a.moved) { // 톡 누르면 구슬 하나
      if (sel) { sel = null; hidePop(); return; }
      if (a.w0.y < VF - 6) { const b = addBead(a.w0.x, a.w0.y, Math.floor(Math.random() * 3)); b.vy = 0; plink(a.p0, a.w0); haptic(6); }
      return;
    }
    if (a.draw.k === 'ring') { if (score.rings.length >= 3) { toast('고리는 세 쌍까지 놓을 수 있어요.'); return; } const { ax, ay, bx, by } = a.draw; if (Math.hypot(ax - bx, ay - by) < 60) return; pushCode(a.before); score.rings.push({ ax, ay, bx, by }); sel = { k: 'ring', o: score.rings.at(-1) }; }
    else {
      if (score.boards.length >= 48) { toast('발판은 48개까지 놓을 수 있어요.'); return; }
      pushCode(a.before); const { x1, y1, x2, y2, m } = a.draw, b = { x1, y1, x2, y2, m };
      score.boards.push(b); sel = { k: 'board', o: b }; settle(b);
      { const q = addBead((b.x1 + b.x2) / 2, Math.max(40, Math.min(b.y1, b.y2) - 130), 1); q.vy = 0; } // 놓자마자 구슬 하나가 쳐 본다
    }
    hint(null); touchSong();
  } else if (!a.moved) { if (a.h.k === 'end') a.h = { k: 'board', o: a.h.o }; sel = a.h; if (sel.k === 'board') tapNote(sel.o); }
  else { pushCode(a.before); if (a.h.k !== 'feeder' && a.h.k !== 'ring') settle(a.h.o); touchSong(); }
  refresh(); showPop();
}
cv.addEventListener('pointerup', (e) => endPointer(e, false));
cv.addEventListener('pointercancel', (e) => endPointer(e, true));
/** 빈 곳을 톡 누른 자리: 높을수록 높은 음의 빗방울 소리가 난다 */
function plink(p, w) { const n = clamp(Math.round((1 - w.y / VF) * 13), 0, 13), midi = S.SCALES[score.scale].notes[n]; if (audio.ctx) strike(audio.ctx, audio.master, audio.wet, { m: 1, midi: midi + 12 * (midi < 72), vel: 0.45 + Math.random() * 0.2, at: audio.ctx.currentTime, pan: w.x / 700 }); fx.rings.push({ x: w.x, y: w.y, a: 1, v: 1.6, c: HUE[n] }); if (!reduced()) for (let k = 0; k < 14; k++) { const q = Math.random() * 6.3, v = 90 + Math.random() * 190; fx.drops.push({ x: w.x, y: w.y, vx: Math.cos(q) * v, vy: Math.sin(q) * v - 90, a: 1, c: HUE[n] }); } sing(n, 0.7, p.x); bulbs[n] = 1; }
function settle(b) { const e = snapToBeat(b); flash.set(b, 1); tapNote(b, 0.5); haptic(10); if (e === 0 || e < 0.012) sparks(b); }
function touchSong() { if (songIdx >= 0) { songIdx = -1; $('#now').textContent = '내 악보'; paintSheet(); } if (location.hash) history.replaceState(null, '', location.pathname); }
const toast = (t) => window.WonderLab?.toast(t);

cv.addEventListener('keydown', (e) => {
  const b = sel?.k === 'board' ? sel.o : null, k = e.key;
  if (k === ' ') { e.preventDefault(); setPlaying(!playing); return; }
  if (k === 'Tab' && score.boards.length) { const i = b ? score.boards.indexOf(b) + (e.shiftKey ? -1 : 1) : (e.shiftKey ? -1 : 0); if (i >= 0 && i < score.boards.length) { e.preventDefault(); unlock(); sel = { k: 'board', o: score.boards[i] }; tapNote(sel.o); showPop(); } return; }
  if ((e.ctrlKey || e.metaKey) && k.toLowerCase() === 'z') { e.preventDefault(); doUndo(); return; }
  if (/^[1-5]$/.test(k)) { setTool(+k - 1); return; }
  if (k.toLowerCase() === 'n') { unlock(); push(); const n = { x1: -40, y1: 480, x2: 40, y2: 500, m: Math.min(tool, 3) }; snapLen(n); score.boards.push(n); sel = { k: 'board', o: n }; tapNote(n); touchSong(); refresh(); showPop(); return; }
  if (k === 'Escape') { sel = null; hidePop(); return; }
  if (!b) return;
  if (k === 'Delete' || k === 'Backspace') { e.preventDefault(); remove(); return; }
  const d = 6, mv = { ArrowLeft: [-d, 0], ArrowRight: [d, 0], ArrowUp: [0, -d], ArrowDown: [0, d] }[k];
  if (mv || k === '[' || k === ']') {
    e.preventDefault(); push();
    const cx = (b.x1 + b.x2) / 2, cy = (b.y1 + b.y2) / 2; let a = Math.atan2(b.y2 - b.y1, b.x2 - b.x1), L = S.boardLen(b), nx = cx, ny = cy;
    if (k === '[') L = S.lenOf(clamp(S.idxOf(L) + 1, 0, 13)); else if (k === ']') L = S.lenOf(clamp(S.idxOf(L) - 1, 0, 13));
    else if (e.shiftKey) a += (mv[0] || mv[1]) > 0 ? 0.08 : -0.08; else { nx += mv[0]; ny += mv[1]; }
    Object.assign(b, { x1: nx - Math.cos(a) * L / 2, y1: ny - Math.sin(a) * L / 2, x2: nx + Math.cos(a) * L / 2, y2: ny + Math.sin(a) * L / 2 });
    if (!mv) tapNote(b); touchSong(); refresh(); showPop();
  }
});
function remove() {
  if (!sel) return; push();
  if (sel.k === 'board') score.boards.splice(score.boards.indexOf(sel.o), 1);
  else if (sel.k === 'ring') score.rings.splice(score.rings.indexOf(sel.o), 1);
  else if (score.feeders.length > 1) score.feeders.splice(score.feeders.indexOf(sel.o), 1);
  sel = null; hidePop(); touchSong(); refresh();
}
function doUndo() { const c = undo.pop(); if (!c) return; score = S.decode(c); sel = null; hidePop(); setTempo(); refresh(); paintSheet(); }

/* ---------- 고른 것 옆의 작은 메뉴 ---------- */
const pop = $('#pop');
function btn(text, fn, on) { const b = document.createElement('button'); b.type = 'button'; b.className = 'k-btn'; b.textContent = text; if (on !== undefined) b.setAttribute('aria-pressed', String(on)); b.onclick = fn; return b; }
function hidePop() { pop.hidden = true; }
function showPop() {
  if (!sel) return hidePop();
  const o = sel.o; pop.replaceChildren(); let px, py;
  const say = (t) => { const p = document.createElement('p'); p.textContent = t; pop.append(p); };
  if (sel.k === 'board') {
    S.MATS.forEach((m, i) => { if (i !== o.m) pop.append(btn(m.name, () => { push(); o.m = i; tapNote(o); touchSong(); refresh(); showPop(); })); });
    pop.append(btn('지우기', remove)); px = (o.x1 + o.x2) / 2; py = Math.max(o.y1, o.y2) + 22;
  } else if (sel.k === 'feeder') {
    say('구슬을 얼마나 자주 내보낼까요?');
    for (const [e, n] of RATES) pop.append(btn(n, () => { push(); if (!e || o.e === e) o.o = (o.o + 0.5) % (e || 1); o.e = e; if (!e) { drop(o, score.feeders.indexOf(o)); } touchSong(); refresh(); showPop(); }, o.e === e));
    if (o.e > 0.5) pop.append(btn(`첫 구슬 ${o.o % o.e ? o.o % o.e + '박 뒤' : '제자리'}`, () => { push(); o.o = (o.o + 0.5) % o.e; refresh(); showPop(); }));
    if (score.feeders.length > 1) pop.append(btn('홈통 치우기', remove)); px = o.x; py = o.y + 26;
  } else { say('위로 들어간 구슬이 짝 고리에서 나와요.'); pop.append(btn('고리 지우기', remove)); px = o.ax; py = o.ay + 32; }
  pop.hidden = false;
  const r = pop.getBoundingClientRect(), limit = $('.tools').getBoundingClientRect().top - 8; let y = Y(py);
  if (y + r.height > limit) y = Y(sel.k === 'board' ? Math.min(o.y1, o.y2) - 18 : (o.ay ?? o.y) - 60) - r.height;
  pop.style.left = `${clamp(X(px) - r.width / 2, 8, view.w - r.width - 8)}px`; pop.style.top = `${clamp(y, 60, limit - r.height)}px`;
}

/* ---------- 도구와 악보 종이 ---------- */
const TOOLS = [...S.MATS.map((m) => m.name), '고리'];
function setTool(i) { tool = i; document.querySelectorAll('.tool').forEach((b, k) => { b.setAttribute('aria-checked', String(k === i)); b.tabIndex = k === i ? 0 : -1; }); if (i === 4) hint('들어갈 곳에서 나올 곳까지 끌어 주세요. 구슬이 고리를 타고 옮겨 가요.'); else { hint(null); if (audio.ctx) strike(audio.ctx, audio.master, audio.wet, { m: i, midi: 67 + S.MATS[i].oct, vel: 0.5, at: audio.ctx.currentTime, pan: 0 }); } }
TOOLS.forEach((name, i) => {
  const b = document.createElement('button'), [c, x] = ctx2(116, 44); b.type = 'button'; b.className = 'tool'; b.setAttribute('role', 'radio');
  x.scale(2, 2); if (i < 4) { x.translate(5, 11); drawBoard(x, 48, i, 11, 0, 3); } else { drawRing(x, 18, 11, 9, true); drawRing(x, 42, 11, 9, false); }
  b.append(c, name); b.onclick = () => { unlock(); setTool(i); };
  b.onkeydown = (e) => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d) { const n = (i + d + 5) % 5; setTool(n); $('#tools').children[n].focus(); } };
  $('#tools').append(b);
});
function hint(t) { const h = $('#hint'); if (t) h.textContent = t; h.classList.toggle('is-off', !t); }
function setPlaying(p) { playing = p; $('#b-play').textContent = p ? '멈추기' : '이어서 재생'; if (p) a0 = null; }
function load(i) { const s = SONGS[i], c = S.decode(view.w > view.h * 0.95 ? s.wide : s.tall); songIdx = i; use(c, s.name); undo = []; refresh(); }
function use(c, name) { dim(); score = c; sel = null; hidePop(); setTempo(); resetClock(); refresh(); fit(); $('#now').textContent = name; paintSheet(); setTimeout(warm, audio.ctx ? 0 : 700); }
function paintSheet() {
  $('#songs').replaceChildren(...SONGS.map((s, i) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'song' + (i === songIdx ? ' is-on' : ''); b.innerHTML = '<b></b><span></span>'; b.children[0].textContent = s.name; b.children[1].textContent = s.desc; b.onclick = () => { unlock(); if (songIdx < 0) { const mine = S.encode(score); load(i); undo = [mine]; $('#b-undo').disabled = false; } else load(i); if (view.w <= 760) closeSheet(); }; return b; }));
  $('#scales').replaceChildren(...S.SCALES.map((s, i) => { const b = btn(s.name, () => { unlock(); push(); score.scale = i; refresh(); paintSheet(); warm(); }); b.title = s.desc; b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', String(score.scale === i)); return b; }));
  $('#bpm').value = score.bpm; $('#bpm-v').textContent = `1분에 ${score.bpm}박`;
  $('#b-pipe').disabled = score.feeders.length >= 3;
}
function closeSheet() { $('#sheet').hidden = true; $('#b-sheet').setAttribute('aria-expanded', 'false'); }
$('#b-sheet').onclick = () => { const s = $('#sheet'); s.hidden = !s.hidden; $('#b-sheet').setAttribute('aria-expanded', String(!s.hidden)); if (!s.hidden) { hidePop(); paintSheet(); } };
$('#b-close').onclick = () => { closeSheet(); $('#b-sheet').focus(); };
$('#b-play').onclick = () => { unlock(); setPlaying(!playing); };
audio.bindMute($('#b-mute'));
$('#b-undo').onclick = doUndo;
$('#bpm').oninput = (e) => { // 구슬 길은 그대로 두고 박자만 바뀐다
  const beat = beatNow(); score.bpm = +e.target.value; setTempo(); beads = []; events = [];
  stepNo = Math.ceil(beat * 4 / 1) * nSub; simT = stepNo * hStep; visT = simT - LOOK; a0 = null; $('#bpm-v').textContent = `1분에 ${score.bpm}박`; refresh();
};
$('#magnet').onchange = (e) => { magnet = e.target.checked; };
$('#rain').onchange = (e) => { rainOn = e.target.checked; unlock(); rainSound(); };
$('#b-clear').onclick = () => { push(); score.boards = []; score.rings = []; sel = null; touchSong(); refresh(); closeSheet(); hint('빈 곳을 그으면 발판이 돼요. 길게 그을수록 낮은 음이 나요.'); };
$('#b-pipe').onclick = () => { if (score.feeders.length >= 3) return; push(); const xs = [0, 180, -180, 240, -240].find((x) => score.feeders.every((f) => Math.abs(f.x - x) > 90)) ?? 60; const f = { x: xs, y: 50, e: 4, o: 0 }; score.feeders.push(f); sel = { k: 'feeder', o: f }; touchSong(); refresh(); closeSheet(); showPop(); };
$('#b-share').onclick = async () => { const url = `${location.origin}${location.pathname}#s=${S.encode(score)}`; history.replaceState(null, '', url); await window.WonderLab?.share({ title: '빗물받이 악보', text: `발판 ${score.boards.length}개로 만든 악보예요. 열면 바로 연주돼요.`, url }); };

/* ---------- 그리기 ---------- */
const fx = { rings: [], drops: [], notes: [], splash: [] }, bulbs = new Float32Array(14);
const rainR = rng(9), drops = Array.from({ length: 110 }, () => ({ x: rainR(), y: rainR(), z: 0.4 + rainR() * 0.6 })), ripples = Array.from({ length: 12 }, () => ({ x: rainR(), y: rainR(), t: rainR() }));
function sparks(b) { for (let i = 0; i < 12; i++) { const u = i / 11; fx.drops.push({ x: lerp(b.x1, b.x2, u), y: lerp(b.y1, b.y2, u), vx: (Math.random() - 0.5) * 60, vy: -60 - Math.random() * 90, a: 1, gold: true }); } }
function drawRing(x, px, py, r, inn, lit = 0) {
  x.save(); x.translate(px, py);
  x.lineWidth = r * 0.26; let q = x.createLinearGradient(-r, 0, r, 0); q.addColorStop(0, '#6d3a1c'); q.addColorStop(0.35, inn ? '#f0b57c' : '#b9dcd2'); q.addColorStop(1, inn ? '#7c451f' : '#3f756a'); x.strokeStyle = q;
  x.fillStyle = `rgba(${inn ? '20,14,12' : '120,190,180'},${0.55 + lit * 0.4})`; x.beginPath(); x.ellipse(0, 0, r, r * 0.46, 0, 0, 7); x.fill(); x.stroke();
  x.strokeStyle = 'rgba(255,240,210,.7)'; x.lineWidth = 1; x.beginPath(); x.ellipse(0, -r * 0.05, r * 1.06, r * 0.5, 0, 3.5, 4.8); x.stroke(); x.restore();
}
function drawPipe(f, t) { // 녹청 앉은 구리 홈통
  const s = cam.s, px = X(f.x), py = Y(f.y), W = 17 * s, H = 74 * s, on = sel?.o === f;
  g.save(); g.translate(px, py - 12 * s);
  let q = g.createLinearGradient(-W, 0, W, 0); q.addColorStop(0, '#3f2413'); q.addColorStop(0.25, '#c98550'); q.addColorStop(0.42, '#f1be8b'); q.addColorStop(0.7, '#8a5228'); q.addColorStop(1, '#2f1b0f');
  g.fillStyle = q; g.fillRect(-W * 0.6, -py, W * 1.2, py - H + 12 * s); g.fillStyle = 'rgba(10,8,6,.35)'; for (let k = -H - 40 * s; k > -py; k -= 58 * s) g.fillRect(-W * 0.6, k, W * 1.2, 3 * s);
  g.fillStyle = q; g.fillRect(-W * 0.72, -H * 0.5, W * 1.44, H * 0.5); g.beginPath(); g.moveTo(-W * 1.7, -H); g.lineTo(W * 1.7, -H); g.lineTo(W * 0.72, -H * 0.42); g.lineTo(-W * 0.72, -H * 0.42); g.fill();
  g.fillStyle = 'rgba(98,168,142,.38)'; g.fillRect(-W * 0.72, -H * 0.3, W * 0.5, H * 0.12); g.fillRect(W * 0.1, -H * 0.44, W * 0.62, H * 0.07);
  g.fillStyle = '#d8995f'; g.fillRect(-W * 1.8, -H - 3 * s, W * 3.6, 6 * s); g.fillRect(-W * 0.86, -5 * s, W * 1.72, 6 * s);
  g.fillStyle = '#1a0f08'; g.beginPath(); g.ellipse(0, 1 * s, W * 0.7, 3 * s, 0, 0, 7); g.fill();
  if (f.e) { const k = ((beatNow() - f.o) / f.e % 1 + 1) % 1; g.fillStyle = '#ffdf9e'; g.globalAlpha = 0.9; g.fillRect(-W * 0.55, -H * 0.2, W * 1.1 * k, 2.4 * s); g.globalAlpha = 1; }
  if (on) { g.strokeStyle = '#ffe0a6'; g.lineWidth = 1.5; g.setLineDash([4, 4]); g.strokeRect(-W * 2, -H - 8 * s, W * 4, H + 18 * s); g.setLineDash([]); }
  g.restore();
}
function boardAt(b, lit, ghost) {
  const L = S.boardLen(b), jig = lit > 0.02 && !reduced() ? Math.sin(visT * (b.m === 3 ? 60 : 110)) * lit * 3.4 : 0;
  g.save(); g.translate(X(b.x1), Y(b.y1)); g.rotate(Math.atan2(b.y2 - b.y1, b.x2 - b.x1)); g.translate(0, jig); if (ghost) g.globalAlpha = 0.85;
  const s = cam.s; g.scale(s, s); g.translate(-S.T, 0); drawBoard(g, L + S.T * 2, b.m, S.T * (view.w <= 760 ? 2.9 : 2.3), lit, Math.round(L), HUE[S.idxOf(L)]); g.restore();
}
/** 바닥에 고인 빗물에 퐁 빠진다 */
function splash(x, c) { const col = ['#8fe0e4', '#ffc078', '#f0a4c4'][c || 0]; fx.splash.push({ x, a: 1, c: col }); if (!reduced()) for (let k = 0; k < 12; k++) fx.drops.push({ x, y: VF, vx: (Math.random() - 0.5) * 220, vy: -120 - Math.random() * 210, a: 1, c: col }); if (a0 !== null) { const v = 0.9 + Math.random() * 0.25; audio.tone({ freq: 420 * v, slideTo: 860 * v, dur: 0.09, gain: 0.022, send: 0.45, pan: clamp(x / 700, -1, 1) }); audio.noise({ freq: 1500, slideTo: 420, dur: 0.09, gain: 0.018, q: 2.5, send: 0.3, pan: clamp(x / 700, -1, 1) }); } }
const tints = new Map(); function tint(c) { let k = tints.get(c); if (k) return k; const [cc, x] = ctx2(128, 128), q = x.createRadialGradient(64, 64, 0, 64, 64, 64); q.addColorStop(0, c); q.addColorStop(0.28, c + '77'); q.addColorStop(1, c + '00'); x.fillStyle = q; x.fillRect(0, 0, 128, 128); tints.set(c, cc); return cc; }
function drawTown(w, h, dt, calm) {
  const T = town, beat = beatNow(), wave = clearT >= 0 ? clearT * 1.1 : -1;
  if (clearT >= 0) { // 구름이 걷히고 달이 뜬다
    const u = 1 - (1 - clamp(clearT / 3)) ** 3, R = T.small ? 44 : 74, mx = T.small ? w * 0.3 : w * 0.24, my = lerp(T.base - 40, T.small ? T.base - h * 0.36 : h * 0.3, u); g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.55 * u; g.drawImage(glow, mx - R * 4, my - R * 4, R * 8, R * 8); g.globalCompositeOperation = 'source-over'; g.globalAlpha = u; const q = g.createRadialGradient(mx - R * 0.3, my - R * 0.3, 0, mx, my, R); q.addColorStop(0, '#fffdf0'); q.addColorStop(1, '#ffe2a4'); g.fillStyle = q; g.beginPath(); g.arc(mx, my, R, 0, 7); g.fill(); g.fillStyle = 'rgba(190,150,100,.22)'; for (const [a, b, c] of [[0.35, -0.35, 0.2], [-0.45, 0.3, 0.17], [0.42, 0.38, 0.12], [-0.1, -0.55, 0.1]]) { g.beginPath(); g.arc(mx + a * R, my + b * R, c * R, 0, 7); g.fill(); } g.globalAlpha = 1;
  }
  for (let i = 0; i < T.list.length; i++) {
    const b = T.list[i]; b.v = Math.max(0, b.v - dt * 1.9); const cx = b.x + b.w / 2;
    if (b.v > 0.03) { g.globalCompositeOperation = 'lighter'; g.globalAlpha = Math.min(1, b.v) * 0.6; const k = tint(HUE[b.hue]), R = b.h * 0.95; g.drawImage(k, cx - R * 0.8, b.y - R * 0.35, R * 1.6, R * 1.7); g.globalAlpha = Math.min(1, b.v) * 0.7; g.drawImage(k, cx - b.w * 0.9, T.base - 6, b.w * 1.8, (h - T.base) * 1.1); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; }
    for (const v of b.wins) { v.pop = Math.max(0, v.pop - dt * 3); const meter = b.v > 0.05 && v.u < b.v ? 0.9 : 0, sweep = wave > 0 ? Math.max(0, 1 - Math.abs(wave - Math.abs(cx / w - 0.5) * 1.6 - (1 - v.u) * 0.2) * 4) : 0, a = Math.max(v.on * (0.9 + thrill * 0.1), meter, sweep); if (a < 0.03) continue; if (meter && !v.on) v.hue = b.hue; drawWin(g, v, a, beat, calm); }
  }
  // 켜진 창문이 많을수록 골목과 고인 물이 환해진다
  if (sky > 0.05) { g.globalCompositeOperation = 'lighter'; g.globalAlpha = sky * (0.34 + thrill * 0.2); g.drawImage(tint('#ffb070'), -w * 0.2, T.base - h * 0.2, w * 1.4, h * 0.42); g.globalCompositeOperation = 'source-over'; }
  g.globalAlpha = 1;
}
function render(_, dt) {
  if (!score || !bg) return;
  tickClock(dt);
  const { w, h } = view, s = cam.s, calm = reduced();
  thrill = Math.max(0, thrill - dt * 1.4); sky += ((cleared ? 1 : litShare() * 0.55) - sky) * Math.min(1, dt * (cleared ? 1.5 : 1)); if (clearT >= 0) clearT += dt;
  g.drawImage(bg, 0, 0, w, h); if (sky > 0.004) { g.globalAlpha = sky; g.drawImage(bgClear, 0, 0, w, h); g.globalAlpha = 1; }
  drawTown(w, h, dt, calm);
  // 비
  g.strokeStyle = `rgba(214,226,248,${(0.3 * (1 - Math.min(1, clearT < 0 ? 0 : clearT * 0.8))).toFixed(3)})`; g.lineWidth = 1.2; g.beginPath();
  for (const d of drops) { if (!calm) { d.y += dt * (1.1 + d.z) * 0.9; if (d.y > 1) { d.y = -0.05; d.x = Math.random(); } } const x = d.x * w + d.y * 16, y = d.y * floorY; g.moveTo(x, y); g.lineTo(x + 1.6, y + 9 + d.z * 13); } g.stroke();
  for (const r of ripples) { if (!calm) { r.t += dt * 1.4; if (r.t > 1) { r.t = 0; r.x = Math.random(); r.y = Math.random(); } } g.strokeStyle = `rgba(206,226,216,${0.28 * (1 - r.t)})`; g.beginPath(); g.ellipse(r.x * w, floorY + 6 + r.y * (h - floorY - 8), 3 + r.t * 20, 1 + r.t * 5, 0, 0, 7); g.stroke(); }
  // 전구 줄: 음 하나에 전구 하나
  const small = w <= 760, by = small ? 88 : 64, sag = small ? 14 : 26, bx0 = small ? -10 : w * 0.2, bx1 = small ? w + 10 : w * 0.8;
  const wire = (u) => [lerp(bx0, bx1, u), by - 16 + sag * 4 * u * (1 - u)];
  g.strokeStyle = '#0c1417'; g.lineWidth = 1.6; g.beginPath(); for (let i = 0; i <= 30; i++) g.lineTo(...wire(i / 30)); g.stroke();
  for (let i = 0; i < 14; i++) {
    bulbs[i] = Math.max(cleared ? 0.42 + 0.12 * Math.sin(visT * 2 + i) : 0, bulbs[i] - dt * 1.7); const [x, y] = wire((i + 0.8) / 14.6), v = bulbs[i];
    g.fillStyle = '#0c1417'; g.fillRect(x - 2, y, 4, 5); g.fillStyle = v > 0.03 ? `rgb(255,${200 + v * 50 | 0},${120 + v * 90 | 0})` : '#7a5f3a'; g.beginPath(); g.arc(x, y + 9, 4.6, 0, 7); g.fill();
    if (v > 0.03) { g.globalCompositeOperation = 'lighter'; g.globalAlpha = v * 0.8; g.drawImage(glow, x - 36, y - 27, 72, 72); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; }
  }
  // 예상 길
  const show = act?.moved || sel ? 1 : 0; guideA += (show - guideA) * Math.min(1, dt * 7);
  if (guideA > 0.02) for (const q of guides) {
    g.globalAlpha = guideA * 0.7; g.fillStyle = '#f7e2b6';
    for (let i = 0; i < q.pts.length; i += 5) { const p = q.pts[i]; if (p) g.fillRect(X(p[0]) - 1, Y(p[1]) - 1, 2, 2); }
    g.globalAlpha = guideA;
    for (const k of q.hits) { const good = offGrid(k.t) < 0.012, x = X(k.x), y = Y(k.y); g.beginPath(); g.arc(x, y, good ? 5 : 4, 0, 7); if (good) { g.fillStyle = '#ffcf70'; g.fill(); } else { g.strokeStyle = '#e6efe9'; g.lineWidth = 1.6; g.stroke(); } }
  }
  g.globalAlpha = 1;
  // 지나간 사건
  for (let i = 0; i < events.length; i++) {
    const e = events[i]; if (e.t > visT) continue; events.splice(i--, 1);
    if (e.k === 'hit') {
      flash.set(e.bd, 0.45 + e.vel * 0.55); const n = S.idxOf(S.boardLen(e.bd)); bulbs[n] = 0.55 + e.vel * 0.45; sing(n, e.vel);
      fx.rings.push({ x: e.x, y: e.y, a: 1, v: e.vel, c: HUE[n] }); fx.notes.push({ x: e.x, y: e.y - 16, t: label(e.bd), a: 1 });
      if (!calm) for (let k = 0; k < 3 + e.vel * 6; k++) fx.drops.push({ x: e.x, y: e.y - 4, vx: (Math.random() - 0.5) * 210, vy: -40 - Math.random() * 170 * (0.4 + e.vel), a: 0.9, c: HUE[n] });
    } else if (e.k === 'splash' && VF >= S.FLOOR) splash(e.x, e.c);
    else if (e.k === 'warp') { flash.set(e.r, 1); if (a0 !== null) audio.tone({ freq: 392, slideTo: 1175, dur: 0.13, gain: 0.018, send: 0.5 }); }
  }
  for (const [k, v] of flash) { const n = v - dt * 2.6; n <= 0 ? flash.delete(k) : flash.set(k, n); }
  // 불빛은 발판 뒤에
  g.globalCompositeOperation = 'lighter';
  for (const b of score.boards) { const v = flash.get(b); if (v) { const R = (120 + S.boardLen(b) * 0.5) * s, x = X((b.x1 + b.x2) / 2), y = Y((b.y1 + b.y2) / 2); g.globalAlpha = v * 0.6; g.drawImage(tint(HUE[S.idxOf(S.boardLen(b))]), x - R, y - R, R * 2, R * 2); } }
  g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
  for (const r of score.rings) { g.strokeStyle = 'rgba(243,226,190,.18)'; g.setLineDash([2, 7]); g.lineWidth = 1.2; g.beginPath(); g.moveTo(X(r.ax), Y(r.ay)); g.lineTo(X(r.bx), Y(r.by)); g.stroke(); g.setLineDash([]); drawRing(g, X(r.ax), Y(r.ay), 27 * s, true, flash.get(r) || 0); drawRing(g, X(r.bx), Y(r.by), 27 * s, false, flash.get(r) || 0); }
  for (const b of score.boards) boardAt(b, flash.get(b) || 0);
  // 구슬
  for (const b of beads) {
    if (b.wet || (b.dead && visT > b.dead)) continue; const p = posAt(b, visT); if (!p) continue; if (VF < S.FLOOR && p[1] > VF) { b.wet = 1; splash(p[0], b.c); continue; }
    const R = S.R * s * (small ? 1.55 : 1.3); g.globalCompositeOperation = 'lighter';
    if (!calm) for (let k = 5; k > 0; k--) { const q = posAt(b, visT - k * 0.016); if (q && Math.hypot(q[0] - p[0], q[1] - p[1]) < 160) { g.globalAlpha = 0.1 * (6 - k); g.drawImage(beadSprites[b.c], X(q[0]) - R * 0.8, Y(q[1]) - R * 0.8, R * 1.6, R * 1.6); } }
    g.globalAlpha = 0.55; g.drawImage(glow, X(p[0]) - R * 3.4, Y(p[1]) - R * 3.4, R * 6.8, R * 6.8); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
    g.drawImage(beadSprites[b.c], X(p[0]) - R, Y(p[1]) - R, R * 2, R * 2);
  }
  score.feeders.forEach((f) => drawPipe(f));
  for (let i = fx.rings.length - 1; i >= 0; i--) { const r = fx.rings[i]; r.a -= dt * 2.8; if (r.a <= 0) { fx.rings.splice(i, 1); continue; } g.globalAlpha = r.a * 0.9; g.strokeStyle = r.c || '#ffe2aa'; g.lineWidth = 1 + 4 * r.a; g.beginPath(); g.arc(X(r.x), Y(r.y), (8 + (1 - r.a) * (52 + r.v * 62)) * s, 0, 7); g.stroke(); } g.globalAlpha = 1;
  for (let i = fx.splash.length - 1; i >= 0; i--) { const r = fx.splash[i]; r.a -= dt * 1.4; if (r.a <= 0) { fx.splash.splice(i, 1); continue; } g.globalAlpha = r.a * 0.9; g.strokeStyle = r.c; g.lineWidth = 2.2; for (const k of [1, 0.6, 0.3]) { g.beginPath(); g.ellipse(X(r.x), floorY + 14, (1 - r.a) * 76 * k + 5, ((1 - r.a) * 76 * k + 5) * 0.24, 0, 0, 7); g.stroke(); } } g.globalAlpha = 1;
  g.fillStyle = '#d6ebe6';
  for (let i = fx.drops.length - 1; i >= 0; i--) { const d = fx.drops[i]; d.vy += 700 * dt; d.x += d.vx * dt; d.y += d.vy * dt; d.a -= dt * 1.9; if (d.a <= 0) { fx.drops.splice(i, 1); continue; } g.globalAlpha = d.a; g.fillStyle = d.gold ? '#ffd27a' : d.c || '#d6ebe6'; const z = small ? 3 : 3.6; g.fillRect(X(d.x) - z / 2, Y(d.y) - z / 2, z, z + Math.abs(d.vy) * 0.01); }
  g.font = `700 ${small ? 17 : 20}px "Gowun Dodum", sans-serif`; g.textAlign = 'center';
  for (let i = fx.notes.length - 1; i >= 0; i--) { const n = fx.notes[i]; n.a -= dt * 1.5; if (n.a <= 0) { fx.notes.splice(i, 1); continue; } g.globalAlpha = Math.min(1, n.a * 1.6); g.fillStyle = '#fff3d6'; g.fillText(n.t, X(n.x), Y(n.y) - (1 - n.a) * 22); }
  g.globalAlpha = 1;
  // 그리는 중 / 고른 것
  if (act?.draw && act.moved) { const d = act.draw; if (d.k === 'ring') { drawRing(g, X(d.ax), Y(d.ay), 27 * s, true); drawRing(g, X(d.bx), Y(d.by), 27 * s, false); } else { boardAt(d, 0.3, true); tag(d); } }
  if (sel?.k === 'board') { const b = sel.o; g.fillStyle = '#fff3d6'; g.strokeStyle = '#17242a'; g.lineWidth = 2; for (const [x, y] of [[b.x1, b.y1], [b.x2, b.y2]]) { g.beginPath(); g.arc(X(x), Y(y), 6.5, 0, 7); g.fill(); g.stroke(); } tag(b); }
}
function tag(b) {
  const x = X((b.x1 + b.x2) / 2), y = Y(Math.min(b.y1, b.y2)) - 22, midi = midiOf(b), t = `${label(b)} ${Math.floor(midi / 12) - 1}`;
  g.font = '17px "Gowun Dodum", sans-serif'; g.textAlign = 'center'; const w = g.measureText(t).width + 18;
  g.fillStyle = '#efe5cf'; g.beginPath(); g.roundRect(x - w / 2, y - 18, w, 25, 4); g.fill(); g.fillStyle = '#2c2a24'; g.fillText(t, x, y);
}

/* ---------- 시작 ---------- */
view = fitCanvas(cv, { ctx: g, onResize: () => { if (score) { fit(); showPop(); } } });
setTool(0);
{
  const m = location.hash.match(/s=([^&]+)/), shared = m && S.decode(decodeURIComponent(m[1])); let saved = null;
  try { saved = S.decode(localStorage.getItem(SAVE) || ''); } catch { /* 없음 */ }
  const same = saved && SONGS.findIndex((s) => [s.wide, s.tall].includes(S.encode(saved)));
  if (shared) { songIdx = -1; use(shared, '받은 악보'); } else if (saved && same < 0) { songIdx = -1; use(saved, '내 악보'); } else load(Math.max(0, same ?? 0));
  hint('빈 곳을 톡 누르면 구슬이, 그으면 발판이 돼요.');
}
loop({ render }).start();

/** 점검용: 실제 엔진과 같은 소리 길을 오프라인으로 그려 크기를 잰다 */
async function bounce(sec = 8) {
  const sr = 44100, o = new OfflineAudioContext(2, sr * sec, sr), out = o.createGain(), comp = o.createDynamicsCompressor(), wet = o.createGain(), conv = o.createConvolver(), ir = o.createBuffer(2, sr * 2.2, sr);
  for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 3; }
  conv.buffer = ir; wet.gain.value = 0.35; out.gain.value = 0.8; comp.threshold.value = -14; comp.ratio.value = 5; comp.attack.value = 0.004; comp.release.value = 0.18;
  wet.connect(conv).connect(out); out.connect(comp).connect(o.destination);
  for (const f of score.feeders) for (let t = f.o * h16 * 4; t < sec && f.e; t += f.e * h16 * 4) for (const k of S.trace(score, f.x, f.y, 14).hits) if (t + k.t < sec) strike(o, out, wet, { m: k.bd.m, midi: midiOf(k.bd), vel: clamp((k.v - 70) / 520, 0, 1), at: t + k.t, pan: k.x / 700 });
  const b = await o.startRendering(), d = b.getChannelData(0); let pk = 0, e = 0; for (const v of d) { pk = Math.max(pk, Math.abs(v)); e += v * v; }
  return { peak: pk, rms: Math.sqrt(e / d.length) };
}
window.__lab = { get score() { return score; }, get beads() { return beads.length; }, log, load, bounce, renderNote, X, Y, S, midiOf, get floor() { return VF; }, get lit() { return litShare(); }, get cleared() { return cleared; }, sing, get h16() { return h16; }, get audioClock() { return a0; }, get undo() { return undo.length; } };
