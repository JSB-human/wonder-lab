import { $, $$, loop, fitCanvas, clamp, lerp, rng, reduced, audio, haptic } from '../lib/kit.js';
import { fx } from '../lib/fx.js';
import { SONGS, expand, chart } from './songs.js';

/* ---------- 악기 ---------- */
const hz = (m) => 440 * 2 ** ((m - 69) / 12);
let leadBus = null;
function bus() { if (!leadBus) { leadBus = audio.ctx.createGain(); leadBus.connect(audio.master); const s = audio.ctx.createGain(); s.gain.value = 0.3; leadBus.connect(s).connect(audio.wet); } return leadBus; }
const live = new Set();
function osc(type, f, t, d, g, { cut, cutEnd, det = 0, att = 0.004, out = audio.master, slide } = {}) {
  const c = audio.ctx, o = c.createOscillator(), a = c.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + d); o.detune.value = det;
  a.gain.setValueAtTime(0.0001, t); a.gain.exponentialRampToValueAtTime(g, t + att); a.gain.exponentialRampToValueAtTime(0.0001, t + att + d);
  let n = o; if (cut) { const fl = c.createBiquadFilter(); fl.type = 'lowpass'; fl.Q.value = 2; fl.frequency.setValueAtTime(cut, t); if (cutEnd) fl.frequency.exponentialRampToValueAtTime(cutEnd, t + d); n = o.connect(fl); }
  n.connect(a).connect(out); o.start(t); o.stop(t + att + d + 0.03); live.add(o); o.onended = () => live.delete(o);
}
function play(e, t, song) {
  const N = (o) => { const s = audio.noise({ at: t, ...o }); if (s) { live.add(s); s.onended = () => live.delete(s); } };
  if (e.k === 'kick') { osc('sine', 150, t, 0.22, song.kit === 'soft' ? 0.4 : 0.55, { slide: 44, att: 0.002 }); N({ dur: 0.012, gain: 0.12, freq: 3200 }); }
  else if (e.k === 'snare') { N({ dur: song.kit === 'soft' ? 0.09 : 0.16, gain: 0.26, freq: song.kit === 'soft' ? 3400 : 2100, q: 0.7, send: 0.12 }); osc('triangle', 210, t, 0.08, 0.16, { slide: 140 }); }
  else if (e.k === 'hat') N({ dur: 0.03, gain: 0.05 * e.v, band: 'highpass', freq: 8200, pan: 0.2 });
  else if (e.k === 'crash') N({ dur: 1.1, gain: 0.07, band: 'highpass', freq: 5200, send: 0.3 });
  else if (e.k === 'tom') osc('sine', 230 - e.v * 40, t, 0.14, 0.2, { slide: 90 });
  else if (e.k === 'bass') osc(song.kit === 'soft' ? 'triangle' : 'sawtooth', hz(e.n), t, e.d, song.kit === 'soft' ? 0.3 : 0.17, { cut: 700, cutEnd: 180 });
  else if (e.k === 'chord') e.n.forEach((n, i) => osc(song.kit === 'soft' ? 'sine' : 'square', hz(n), t + i * 0.006, e.d, song.kit === 'soft' ? 0.055 : 0.022, { cut: 1500, det: i * 5 - 5 }));
  else if (e.k === 'lead') {
    const f = hz(e.n), d = Math.max(0.18, e.d * 0.95), out = bus();
    if (song.lead === 'epiano') { osc('sine', f, t, d + 0.25, 0.16, { out }); osc('sine', f * 4, t, 0.16, 0.035, { out }); osc('triangle', f, t, d, 0.05, { out, det: 6 }); }
    else if (song.lead === 'pluck') { osc('sawtooth', f, t, d * 0.8 + 0.1, 0.1, { out, cut: 5200, cutEnd: 700 }); osc('square', f, t, d * 0.6, 0.035, { out, det: 8, cut: 2600 }); }
    else { osc('square', f, t, d, 0.055, { out, cut: 2600, att: 0.012 }); osc('sawtooth', f, t, d, 0.045, { out, cut: 3200, det: -9, att: 0.012 }); osc('sine', f / 2, t, d, 0.05, { out }); }
  }
}

/* ---------- 상태 ---------- */
const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } }, write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* 저장 불가 */ } };
let songI = 0, diff = read('wl_rhythm_diff', 1), offset = read('wl_rhythm_offset', 0), bests = read('wl_rhythm_songs', {}), state = 'menu', G = null, menuT = 0;
const WIN = { p: 0.045, g: 0.09, o: 0.135 }, KEYS = { KeyD: 0, KeyF: 1, KeyJ: 2, KeyK: 3 };
const flash = [0, 0, 0, 0], held = [null, null, null, null], down = [false, false, false, false]; let parts = [], judge = null, shake = 0, beatPulse = 0;
let hot = false, wipe = 1, heat = 0, combo0 = 0, boom = 0, stamps = [], prints = [], resT = 0, road = 0, resTop = 0, prev = null; const sprites = new Map(); // hot: 서른 번 이어 치면 화면이 통째로 뒤집힌다

function show(id) { for (const s of ['menu', 'pause', 'result', 'cal']) $('#' + s).hidden = s !== id; $('#hud').hidden = !(state === 'play'); document.body.classList.toggle('playing', state === 'play'); }
function begin(i = songI, from = 0) {
  audio.ensure(); stopSound(); const song = SONGS[i], x = expand(song);
  G = { song, x, notes: chart(x, diff).map((n) => ({ ...n, st: 0 })), ei: 0, from, t0: audio.now + 1.6 - from, score: 0, combo: 0, max: 0, c: { p: 0, g: 0, o: 0, m: 0 }, err: [], units: 0, got: 0, auto: false };
  while (G.ei < x.ev.length && x.ev[G.ei].t < from) G.ei++;
  G.notes = G.notes.filter((n) => n.t >= from); G.units = G.notes.reduce((s, n) => s + (n.hold ? 2 : 1), 0);
  held.fill(null); parts = []; stamps = []; prints = []; judge = null; hot = false; wipe = 1; heat = boom = 0; prev = null; bus().gain.value = 1; state = 'play'; inks(song); show(null); $('#score').textContent = '0';
}
/** 귀에 들리는 시각 기준의 곡 위치(초) */
const songT = () => (state === 'pause' ? G.stop : audio.now) - G.t0 - (audio.ctx.outputLatency || audio.ctx.baseLatency || 0) - offset;
function stopSound() { for (const s of live) { try { s.stop(); } catch { /* 이미 끝남 */ } } live.clear(); }
function schedule() { const lim = audio.now - G.t0 + 0.18; while (G.ei < G.x.ev.length && G.x.ev[G.ei].t < lim) { const e = G.x.ev[G.ei++]; play(e, G.t0 + e.t, G.song); } }

function give(kind, n, lane) {
  const w = { p: 1, g: 0.7, o: 0.4, m: 0 }[kind]; G.c[kind]++; G.got += w;
  if (kind === 'm') { if (G.combo > 9) { shake = 1; osc('triangle', 170, audio.now, 0.16, 0.12, { slide: 70 }); } if (hot) { hot = false; wipe = 0; } G.combo = 0; bus().gain.setTargetAtTime(0.18, audio.now, 0.02); }
  else {
    G.combo++; G.max = Math.max(G.max, G.combo); bus().gain.setTargetAtTime(1, audio.now, 0.008);
    if (G.combo % 10 === 0) { boom = 1; for (let i = 0; i < 3; i++) audio.noise({ at: audio.now + i * 0.018, dur: 0.05, gain: 0.07, freq: 1500, q: 0.8, send: 0.2 }); }
    if (G.combo === 30 && !hot) { hot = true; wipe = 0; haptic([10, 30, 18]); play({ k: 'crash' }, audio.now, G.song); osc('sine', 120, audio.now, 0.5, 0.34, { slide: 38 }); audio.noise({ dur: 0.5, gain: 0.05, freq: 500, slideTo: 5000, q: 0.7, send: 0.4 }); }
  }
  // 100만 점 만점: 판정 90만 + 최대 콤보 10만
  G.score = Math.round((G.got / G.units) * 9e5 + (G.max / G.units) * 1e5); $('#score').textContent = G.score.toLocaleString('ko-KR');
  judge = { kind, t: 0, lane }; if (kind !== 'm') { burst(lane, kind); if (n && !n.pr) { n.pr = 1; prints.push({ u: n.t / G.x.length, lane, m: pitchAt(n.t), kind }); } }
}
const pitchAt = (t) => G.x.mel.reduce((a, m) => (Math.abs(m.t - t) < Math.abs(a.t - t) ? m : a)).m;
/** 박자에 걸린 음이 없을 때도 줄마다 다른 북소리로 답한다 */
function drum(lane) { const t = audio.now, v = 0.85 + Math.random() * 0.3; if (lane === 0) osc('sine', 132 * v, t, 0.16, 0.16, { slide: 62 }); else if (lane === 1) osc('triangle', 236 * v, t, 0.1, 0.11, { slide: 150 }); else if (lane === 2) osc('triangle', 720 * v, t, 0.05, 0.07, { slide: 520 }); else audio.noise({ dur: 0.05, gain: 0.07, band: 'highpass', freq: 6200 * v }); }
function press(lane, when = songT()) {
  down[lane] = true; flash[lane] = 1; if (state !== 'play' || !G) return;
  const n = G.notes.find((q) => q.st === 0 && q.lane === lane && Math.abs(q.t - when) <= WIN.o);
  if (!n) return drum(lane); const e = when - n.t, a = Math.abs(e); n.st = 1; G.err.push(e); haptic(6);
  audio.noise({ dur: 0.02, gain: 0.07, freq: 4600 + Math.random() * 900, q: 0.6 }); osc('triangle', 1500 + lane * 90, audio.now, 0.03, 0.05, { slide: 900 }); if (a <= WIN.p) osc('sine', hz(pitchAt(n.t) + 12), audio.now, 0.4, 0.045, { out: bus() }); give(a <= WIN.p ? 'p' : a <= WIN.g ? 'g' : 'o', n, lane); if (n.hold) { held[lane] = n; n.st = 2; }
}
function release(lane, when = G && state === 'play' ? songT() : 0) {
  down[lane] = false; const n = held[lane]; if (!n || state !== 'play') return; held[lane] = null; n.st = 1; give(when >= n.t + n.hold - WIN.o ? 'p' : when >= n.t + n.hold * 0.5 ? 'o' : 'm', n, lane);
}
function update() {
  const t = songT(); schedule();
  if (G.auto) for (const n of G.notes) if (n.st === 0 && t >= n.t) { press(n.lane, n.t); down[n.lane] = false; }
  for (const n of G.notes) if (n.st === 0 && t > n.t + WIN.o) { n.st = 3; give('m', n, n.lane); if (n.hold) give('m', n, n.lane); }
  held.forEach((n, l) => { if (n && t >= n.t + n.hold) { held[l] = null; n.st = 1; give('p', n, l); } });
  if (t > G.x.length + 0.6) finish();
}
function finish() {
  state = 'result'; const acc = (G.got / G.units) * 100, rank = acc >= 95 ? 'S' : acc >= 88 ? 'A' : acc >= 75 ? 'B' : 'C', fc = G.c.m === 0, key = `${G.song.id}:${diff}`, old = bests[key]?.score || 0, isNew = G.score > old;
  if (isNew) { bests[key] = { score: G.score, rank, fc }; write('wl_rhythm_songs', bests); }
  if (G.score > (read('wl_rhythm_best', 0) || 0)) write('wl_rhythm_best', G.score);
  window.WonderLab?.record({ score: G.score, rank }, (p, n) => n.score > (p.score || 0));
  const m = G.err.length ? G.err.reduce((a, b) => a + b, 0) / G.err.length * 1000 : 0;
  G.res = { acc, rank, fc }; resT = resTop = 0; hot = false; wipe = 1; { const t = audio.now + 0.42; osc('sine', 110, t, 0.3, 0.5, { slide: 40 }); audio.noise({ at: t, dur: 0.09, gain: 0.22, freq: 900, q: 0.6, send: 0.3 }); if (rank !== 'C') G.x.ev.find((e) => e.k === 'chord').n.concat(12, 24).forEach((n, i, a) => osc('triangle', hz(n < 40 ? a[0] + n : n + 12), t + 0.12 + i * 0.08, 0.9, 0.07, { out: bus() })); if (rank === 'S') { play({ k: 'crash' }, t + 0.1, G.song); setTimeout(() => state === 'result' && fx.cheer({ kind: 'paper', colors: [A, B, INK], n: 90, sound: false }), 560); } }  $('#r-song').textContent = `${G.song.title}, ${['쉬움', '보통', '어려움'][diff]}${isNew && old ? ' · 새 기록' : ''}`; $('#r-rank').textContent = rank; $('#r-score').textContent = `${G.score.toLocaleString('ko-KR')}점`;
  $('#r-acc').textContent = `${acc.toFixed(1)}%`; $('#r-combo').textContent = fc ? `${G.max} 전부` : G.max; $('#r-p').textContent = G.c.p; $('#r-g').textContent = G.c.g; $('#r-o').textContent = G.c.o; $('#r-m').textContent = G.c.m;
  $('#r-tip').textContent = G.err.length < 8 ? '' : Math.abs(m) < 10 ? '박자가 거의 정확했어요.' : `평균 ${Math.abs(m).toFixed(0)}ms ${m < 0 ? '빨리' : '늦게'} 눌렀어요.${Math.abs(m) > 35 ? ' 박자 맞추기를 하면 나아질 수 있어요.' : ''}`;
  paintSongs(); show('result'); $('#b-again').focus({ preventScroll: true });
}
function pause() { if (state !== 'play') return; G.stop = audio.now; state = 'pause'; audio.noise({ dur: 0.01, gain: 0.0002 }); audio.ctx.suspend(); show('pause'); } // 단추 소리가 멈춘 소리 장치를 깨우지 않게 들리지 않는 소리를 먼저 낸다
function resume() { audio.ctx.resume(); G.t0 += audio.now - G.stop; state = 'play'; show(null); }
function menu() { stopSound(); audio.ctx?.resume(); state = 'menu'; G = null; stamps = []; hot = false; wipe = 1; prev = null; inks(SONGS[songI]); show('menu'); }
document.addEventListener('visibilitychange', () => { if (state === 'play') pause(); else if (state === 'pause') audio.ctx.suspend(); });

/* ---------- 그림: 두 색 리소 인쇄 ---------- */
const cv = $('#cv'), x = cv.getContext('2d'); let A = '#1f4fc4', B = '#ff6652', paper = null; const PAPER = '#f2ead8', INK = '#1d1b26';
const view = fitCanvas(cv, { ctx: x, onResize: () => { paper = null; sprites.clear(); road = resTop = 0; } });
function inks(s) { [A, B] = s.ink; document.documentElement.style.setProperty('--a', A); document.documentElement.style.setProperty('--b', B); tones.clear(); sprites.clear(); }
const tones = new Map();
/** 망점 무늬 */
function tone(col, size, gap, ang = 0.5) {
  const k = `${col}${size}${gap}`; if (tones.has(k)) return tones.get(k); const c = document.createElement('canvas'), d = view.dpr || 1; c.width = c.height = Math.round(gap * d); const g = c.getContext('2d'); g.fillStyle = col; g.beginPath(); g.arc(c.width / 2, c.width / 2, size * d, 0, 7); g.fill();
  const p = x.createPattern(c, 'repeat'); p.setTransform(new DOMMatrix().rotate(ang * 57).scale(1 / d)); tones.set(k, p); return p;
}
function grain() { const c = document.createElement('canvas'); c.width = Math.round(view.w); c.height = Math.round(view.h); const g = c.getContext('2d'), id = g.createImageData(c.width, c.height), r = rng(4); for (let i = 0; i < id.data.length; i += 4) { const v = r(); id.data[i] = id.data[i + 1] = id.data[i + 2] = 60; id.data[i + 3] = v > 0.86 ? (v - 0.86) * 190 : 0; } g.putImageData(id, 0, 0); return c; }
function artwork(t, w, h, pulse, kind) {
  const calm = reduced() ? 0 : 1, big = Math.min(w, h), cx = w > 760 ? w * 0.72 : w * 0.5, tall = w <= 760, cy = tall ? road * (kind === 'rain' ? 0.5 : 0.56) : h * 0.5; x.globalCompositeOperation = 'multiply';
  if (kind === 'sun') {
    const r = (tall ? Math.min(big * 0.34, road * 0.47) : big * 0.31) * (1 + pulse * 0.05); x.fillStyle = B; x.beginPath(); x.arc(cx, cy, r, 0, 7); x.fill();
    if (tall) { x.fillStyle = tone(A, 1.7, 7); x.beginPath(); x.moveTo(0, road); for (let i = 0; i <= w + 24; i += 24) x.lineTo(i, road - 34 + Math.sin(i * 0.016 + 1) * 20); x.lineTo(w, road); x.fill(); x.fillStyle = INK; x.fillRect(0, road - 5, w, 4); } else {
    x.fillStyle = tone(A, 1.7, 7); x.beginPath(); x.moveTo(0, h); for (let i = 0; i <= w + 24; i += 24) x.lineTo(i, h * 0.72 + Math.sin(i * 0.006 + 1) * h * 0.07); x.lineTo(w, h); x.fill();
    x.fillStyle = A; x.beginPath(); x.moveTo(0, h); for (let i = 0; i <= w + 24; i += 24) x.lineTo(i, h * 0.84 + Math.sin(i * 0.0045 + 4) * h * 0.05); x.lineTo(w, h); x.fill(); }
    const s = tall ? 0.62 : big * 0.0011, bx = ((t * 34 * calm + w * 0.6) % (w + 400 * s)) - 200 * s, by = (tall ? road - 40 : h * 0.84 + Math.sin(bx * 0.0045 + 4) * h * 0.05 - 62 * s) - Math.abs(Math.sin(t * 9)) * 2 * calm - Math.min(1, pulse) * 16 * calm;
    x.save(); x.translate(bx, by); x.scale(s, s); x.globalCompositeOperation = 'source-over'; x.fillStyle = PAPER; x.beginPath(); x.roundRect(-104, -58, 208, 92, 16); x.fill(); x.fillStyle = B; x.beginPath(); x.roundRect(-100, -6, 200, 36, [0, 0, 12, 12]); x.fill(); x.strokeStyle = INK; x.lineWidth = 6; x.beginPath(); x.roundRect(-104, -58, 208, 92, 16); x.stroke(); for (let i = 0; i < 4; i++) x.strokeRect(-88 + i * 44, -44, 34, 30); x.fillStyle = INK; for (const k of [-58, 58]) { x.beginPath(); x.arc(k, 36, 19, 0, 7); x.fill(); } x.restore();
  } else if (kind === 'rain') {
    const r = (tall ? Math.min(big * 0.36, road * 0.44) : big * 0.36) * (1 + pulse * 0.05); x.fillStyle = B; x.beginPath(); x.arc(cx, cy + r * 0.3, r, Math.PI, 0); for (let i = 0; i < 5; i++) x.arc(cx + r - r * 0.2 - i * r * 0.4, cy + r * 0.3, r * 0.2, 0, Math.PI, true); x.fill();
    x.fillStyle = tone(A, 2, 8); x.beginPath(); x.ellipse(cx + r * 0.42, cy + r * 0.3, r * 0.42, r * 0.98, 0, Math.PI, 0); x.fill();
    x.strokeStyle = A; x.lineWidth = r * 0.045; x.lineCap = 'round'; x.beginPath(); x.moveTo(cx, cy + r * 0.12); x.lineTo(cx, cy + r * 1.2); x.arc(cx - r * 0.13, cy + r * 1.2, r * 0.13, 0, Math.PI); x.stroke();
    const R = rng(9); x.save(); x.beginPath(); if (tall) x.rect(0, 0, w, road - 6); else x.rect(w * 0.45, 0, w, h); x.clip(); /* 글 위로는 내리지 않는다 */ x.lineWidth = 3; x.beginPath(); for (let i = 0; i < 90; i++) { const l = 24 + R() * 46, px = R() * (w + 200) - 100, sp = 380 + R() * 360, y = ((R() * h + t * sp * calm) % (h + 120)) - 60; x.moveTo(px - y * 0.18, y); x.lineTo(px - (y + l) * 0.18, y + l); } x.stroke(); x.restore();
  } else {
    const n = w > 760 ? 9 : 6, R = rng(21); for (let i = 0; i < n; i++) { const px = ((i + 0.5) / n) * w * 1.04, sag = Math.sin(((i + 0.5) / n) * Math.PI) * h * 0.1, r = big * (0.06 + R() * 0.045) * (1 + (i % 2 ? pulse : 0) * 0.1), py = (tall ? road : h) * (tall ? (i % 2 ? 0.3 : 0.7) : i % 2 ? 0.16 : 0.42) + sag * (tall ? 0.4 : 1) + Math.sin(t * 1.3 + i) * 6 * calm; x.strokeStyle = A; x.lineWidth = 2.5; x.beginPath(); x.moveTo(px, 0); x.lineTo(px, py - r); x.stroke(); x.fillStyle = i % 3 ? A : B; x.beginPath(); x.ellipse(px, py, r * 1.15, r, 0, 0, 7); x.fill(); x.fillStyle = tone(i % 3 ? B : A, 2.2, 8); x.beginPath(); x.ellipse(px + r * 0.22, py, r * 0.95, r, 0, 0, 7); x.fill(); x.fillStyle = INK; x.fillRect(px - r * 0.42, py - r * 1.12, r * 0.84, r * 0.2); x.fillRect(px - r * 0.42, py + r * 0.92, r * 0.84, r * 0.2); }
    if (tall) { x.fillStyle = A; const k = 9, q = w / k; x.beginPath(); x.moveTo(0, road - 2); for (let i = 0; i < k; i++) { x.lineTo(i * q, road - 6); x.lineTo((i + 0.5) * q, road - 20 - (i % 2) * 9); x.lineTo((i + 1) * q, road - 6); } x.lineTo(w, road - 2); x.fill(); x.globalCompositeOperation = 'source-over'; return; }
    x.fillStyle = A; x.beginPath(); x.moveTo(0, h); const k = 7; for (let i = 0; i < k; i++) { const q = w / k; x.lineTo(i * q, h * 0.88); x.lineTo((i + 0.5) * q, h * (0.8 + (i % 2) * 0.03)); x.lineTo((i + 1) * q, h * 0.88); } x.lineTo(w, h); x.fill();
  }
  x.globalCompositeOperation = 'source-over';
}
const mix = (a, b, t) => `rgb(${[1, 3, 5].map((i) => Math.round(lerp(parseInt(a.slice(i, i + 2), 16), parseInt(b.slice(i, i + 2), 16), t))).join(',')})`;
/* ---------- 내려오는 음표: 곡마다 버스, 우산, 등 ---------- */
function shapeNote(g, art, w, c, plain) {
  const k = plain ? c : PAPER, ink = plain ? c : INK, u = w / 2;
  if (art === 'sun') { g.fillStyle = c; g.beginPath(); g.roundRect(-u, -19, w, 33, [10, 10, 5, 5]); g.fill(); g.fillStyle = k; for (let i = 0; i < 4; i++) { g.beginPath(); g.roundRect(-u + 7 + i * (w - 11) / 4, -12, (w - 11) / 4 - 4, 12, 2); g.fill(); } g.fillStyle = ink; for (const q of [-0.56, 0.56]) { g.beginPath(); g.arc(q * u, 14, 6.5, 0, 7); g.fill(); } }
  else if (art === 'rain') { g.fillStyle = c; g.beginPath(); g.arc(0, 8, u, Math.PI, 0); for (let i = 0; i < 4; i++) g.arc(u * (0.75 - i * 0.5), 8, u * 0.25, 0, Math.PI, true); g.fill(); g.strokeStyle = k; g.lineWidth = 2; g.beginPath(); for (const q of [-0.5, 0.5]) { g.moveTo(0, 8 - u); g.quadraticCurveTo(q * u * 0.9, 8 - u * 0.7, q * u, 4); } g.stroke(); g.strokeStyle = ink; g.lineWidth = 3.4; g.lineCap = 'round'; g.beginPath(); g.moveTo(0, 6); g.lineTo(0, 19); g.arc(-4.5, 19, 4.5, 0, Math.PI); g.stroke(); }
  else { g.fillStyle = c; g.beginPath(); g.ellipse(0, 0, u * 0.94, 20, 0, 0, 7); g.fill(); g.strokeStyle = k; g.lineWidth = 2; for (const q of [0.34, 0.7]) { g.beginPath(); g.ellipse(0, 0, u * q, 19, 0, 0, 7); g.stroke(); } g.fillStyle = ink; g.fillRect(-u * 0.36, -23, u * 0.72, 6); g.fillRect(-u * 0.36, 17, u * 0.72, 6); }
}
/** 흰 테두리와 살짝 어긋난 두 번째 잉크까지 넣어 미리 그린다 */
function noteSprite(art, w, c, o) {
  const id = art + w + c; let q = sprites.get(id); if (q) return q; const d = view.dpr || 1, W = w + 24, H = w * 0.5 + 60, n = document.createElement('canvas'); n.width = W * d; n.height = H * d; const g = n.getContext('2d'); g.scale(d, d); g.translate(W / 2, H / 2);
  g.save(); g.shadowColor = PAPER; g.shadowBlur = 0; for (const [a, b] of [[-3, 0], [3, 0], [0, -3], [0, 3], [7, 5], [4, 8], [8, 2]]) { g.save(); g.translate(a, b); shapeNote(g, art, w, PAPER, true); g.restore(); } g.restore();
  g.save(); g.translate(5, 5); shapeNote(g, art, w, o, true); g.restore(); shapeNote(g, art, w, c); q = { c: n, w: W, h: H }; sprites.set(id, q); return q;
}
const inkOf = (lane) => (lane === 0 || lane === 3 ? A : B), otherOf = (lane) => (lane === 0 || lane === 3 ? B : A);
/** 별처럼 터지는 잉크 자국 */
function splat(r, spikes, rot, inner = 0.62) { x.beginPath(); for (let i = 0; i < spikes * 2; i++) { const a = rot + i * Math.PI / spikes, q = i % 2 ? r * inner : r * (1 + (i % 4 ? 0.16 : 0)); x.lineTo(Math.cos(a) * q, Math.sin(a) * q); } x.closePath(); }
function burst(lane, kind) {
  const L = geom(), px = L.x + (lane + 0.5) * L.lw; stamps.push({ x: px, y: L.hit, t: 0, life: kind === 'p' ? 0.36 : 0.26, r: L.lw * (kind === 'p' ? 0.78 : 0.5) * (hot ? 1.2 : 1), c: inkOf(lane), o: otherOf(lane), rot: Math.random() * 6, n: kind === 'p' ? 11 : 7 });
  if (reduced()) return; const n = kind === 'p' ? (hot ? 18 : 13) : 6; for (let i = 0; i < n; i++) { const a = -Math.PI * (0.08 + Math.random() * 0.84), v = (kind === 'p' ? 260 : 170) + Math.random() * 420; parts.push({ x: px, y: L.hit, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: 4 + Math.random() * 8, a: Math.random() * 6, va: (Math.random() - 0.5) * 16, life: 0, c: i % 3 }); }
}
/* ---------- 시작 화면: 포스터를 두드리면 고른 곡의 가락이 한 음씩 나온다 ---------- */
const pages = new Map(), score = (s) => { if (!pages.has(s)) pages.set(s, expand(s)); return pages.get(s); }; for (const s of SONGS) score(s); // 미리 펴 둔다
let jamI = 0, jamAt = -9, hop = 0;
function jam(px, py) {
  audio.ensure(); if (prev) { stopSound(); prev = null; } bus().gain.value = 1; const s = SONGS[songI], q = score(s), m = q.mel[jamI % q.mel.length], t = audio.now; play({ k: 'lead', n: m.m, d: Math.max(m.d, 0.28) }, t, s); play({ k: jamI % 2 ? 'hat' : 'kick', v: 0.8 }, t, s);
  if (m.s % 8 === 0) { const c = q.ev.filter((e) => e.k === 'chord' && e.t <= m.t + 0.02).pop(); if (c) play({ ...c, d: 0.8 }, t, s); } mark(px, py, m.m); jamI++; jamAt = performance.now(); hop = 1; haptic(6);
}
function mark(px, py, m) { stamps.push({ x: px, y: py, t: 0, life: 5, r: 26 + (m % 5) * 4, c: m % 2 ? A : B, o: m % 2 ? B : A, rot: m, n: 6 + (m % 4) * 2, menu: 1 }); if (stamps.length > 40) stamps.shift(); if (!reduced()) for (let i = 0; i < 9; i++) { const a = Math.random() * 6.3, v = 120 + Math.random() * 260; parts.push({ x: px, y: py, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 120, r: 3 + Math.random() * 6, a: 0, va: 8, life: 0, c: i % 3 }); } }
function drawParts(dt) { for (const p of parts) { p.life += dt * 1.7; p.vy += 1000 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.a += p.va * dt; const r = Math.max(0, p.r * (1 - p.life * 0.8)); x.fillStyle = p.c === 2 ? (hot ? PAPER : INK) : p.c ? A : B; x.save(); x.translate(p.x, p.y); x.rotate(p.a); x.fillRect(-r * 0.6, -r * 0.6, r * 1.2, r * 1.2); x.restore(); } parts = parts.filter((p) => p.life < 1); }
function drawStamps(dt, menu) {
  for (const p of stamps) { if (!!p.menu !== menu) continue; p.t += dt; const u = p.t / p.life, k = Math.min(1, p.t / 0.09), al = menu ? clamp((1 - u) * 3) * 0.9 : clamp((1 - u) * 1.6), r = p.r * (menu ? lerp(0.4, 1, k) : lerp(0.45, 1.25, 1 - (1 - Math.min(1, u)) ** 3)); x.save(); x.translate(p.x, p.y); x.globalAlpha = al; x.fillStyle = p.o; x.translate(4, 4); splat(r, p.n, p.rot); x.fill(); x.translate(-4, -4); x.fillStyle = p.c; splat(r, p.n, p.rot); x.fill(); x.globalCompositeOperation = 'source-over'; x.fillStyle = PAPER; x.beginPath(); x.arc(0, 0, r * (menu ? 0.22 : 0.42 * u + 0.18), 0, 7); x.fill(); x.restore(); }
  stamps = stamps.filter((p) => p.t < p.life);
}
/* ---------- 연주 중 배경: 이어 칠수록 해가 커지고, 서른 번이면 색이 뒤집힌다 ---------- */
function scene(w, h, L, bt, art, fever) {
  const cx = w / 2, cy = L.hit * 0.4, R = Math.hypot(w, h), step = Math.floor(bt) + (reduced() ? 0 : 1 - (1 - Math.min(1, (((bt % 1) + 1) % 1) * 2.2)) ** 3), k = clamp((heat - 0.12) * 1.3);
  x.fillStyle = fever ? B : mix(PAPER, B, heat * 0.16); x.fillRect(0, 0, w, h);
  if (k > 0 || fever) { x.globalAlpha = fever ? 1 : k * 0.55; x.fillStyle = fever ? mix(B, PAPER, 0.34) : mix(PAPER, B, 0.3); const n = 11; for (let i = 0; i < n; i++) { const a = (i + step * 0.25) / n * Math.PI * 2; x.beginPath(); x.moveTo(cx, cy); x.lineTo(cx + Math.cos(a) * R, cy + Math.sin(a) * R); x.lineTo(cx + Math.cos(a + 0.29) * R, cy + Math.sin(a + 0.29) * R); x.fill(); } x.globalAlpha = 1; }
  if (art === 'rain' && !reduced()) { const q = rng(9); x.strokeStyle = fever ? PAPER : A; x.globalAlpha = 0.5; x.lineWidth = 2.5; x.beginPath(); for (let i = 0; i < 46; i++) { const l = 20 + q() * 40, a = q() * (w + 200) - 60, y = ((q() * h + bt * (170 + q() * 150)) % (h + 120)) - 60; x.moveTo(a - y * 0.18, y); x.lineTo(a - (y + l) * 0.18, y + l); } x.stroke(); x.globalAlpha = 1; }
  const r = Math.min(w, L.hit) * (0.25 + heat * 0.1 + (fever ? 0.05 : 0)) * (1 + beatPulse * (0.03 + heat * 0.05) + boom * 0.14), c = fever ? PAPER : B; x.fillStyle = c;
  if (art === 'lantern') { x.beginPath(); x.ellipse(cx, cy, r * 1.12, r, 0, 0, 7); x.fill(); x.strokeStyle = fever ? B : mix(B, INK, 0.25); x.globalAlpha = 0.5; x.lineWidth = 3; for (const q of [0.38, 0.76]) { x.beginPath(); x.ellipse(cx, cy, r * 1.12 * q, r, 0, 0, 7); x.stroke(); } x.globalAlpha = 1; x.fillStyle = fever ? A : INK; x.fillRect(cx - r * 0.4, cy - r * 1.1, r * 0.8, r * 0.16); x.fillRect(cx - r * 0.4, cy + r * 0.94, r * 0.8, r * 0.16); x.fillRect(cx - 1.5, 0, 3, cy - r * 1.1); }
  else { x.beginPath(); x.arc(cx, cy, r, 0, 7); x.fill(); if (art === 'rain') { x.strokeStyle = c; x.lineWidth = 4; for (const q of [0.35, 0.8]) { const e = ((bt % 1) + 1) % 1; x.globalAlpha = (1 - e) * 0.8; x.beginPath(); x.arc(cx, cy, r * (1.08 + q * 0.5 + e * 0.35), 0, 7); x.stroke(); } x.globalAlpha = 1; } }
  x.fillStyle = tone(fever ? A : mix(A, PAPER, 0.25), 2, 8); x.beginPath(); x.moveTo(0, h); for (let i = 0; i <= w + 24; i += 24) x.lineTo(i, L.hit * 0.8 + Math.sin(i * 0.011 + 1 + step * 0.4) * L.hit * 0.05); x.lineTo(w, h); x.fill();
  if (G.combo > 4) { const f = `${r * (String(G.combo).length > 2 ? 0.86 : 1.12) * (1 + boom * 0.3)}px "Black Han Sans"`; x.save(); x.font = f; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = fever ? B : PAPER; x.fillText(G.combo, cx, cy + r * 0.07); x.restore(); }
}
/* ---------- 결과: 맞힌 음이 하나씩 찍힌 포스터 ---------- */
function poster(w, h) {
  if (!resTop) resTop = $('#result').getBoundingClientRect().top;
  const big = w > 760 && !land(), X0 = big ? Math.max(520, w / 2 - 20) : 22, X1 = w - (big ? 50 : 22), Y0 = big ? h * 0.2 : land() ? 40 : 34, Y1 = big ? h * 0.78 : land() ? h - 90 : Math.max(84, resTop - 30), n = Math.floor(resT * 70), ms = prints.map((p) => p.m), lo = Math.min(...ms, 60), hi = Math.max(...ms, 72), art = G.song.art;
  const soft = land() || (!big && resTop < 100) ? 0.2 : 1; x.globalCompositeOperation = 'multiply'; x.globalAlpha = soft; x.fillStyle = tone(A, 1.5, 9); x.fillRect(X0 - 12, Y0 - 14, X1 - X0 + 24, Y1 - Y0 + 28); x.lineWidth = 2; x.strokeStyle = A; x.globalAlpha = 0.35 * soft; for (let i = 0; i < 5; i++) { const y = lerp(Y0, Y1, i / 4); x.beginPath(); x.moveTo(X0 - 12, y); x.lineTo(X1 + 12, y); x.stroke(); }
  const u0 = prints.length ? prints[0].u : 0, span = Math.max(0.02, (prints.at(-1)?.u ?? 1) - u0), sz = clamp((X1 - X0) / Math.max(8, prints.length) * 1.9, 11, big ? 40 : 26);
  prints.forEach((p, i) => { if (i > n) return; const k = clamp((resT * 70 - i) / 9), z = reduced() ? 1 : k < 1 ? lerp(2.2, 1, k) : 1 + beatPulse * 0.12 * ((i % 4) === (Math.floor(resT * G.song.bpm / 60) % 4) ? 1 : 0), px = lerp(X0, X1, (p.u - u0) / span), py = lerp(Y1, Y0, (p.m - lo) / Math.max(1, hi - lo)); x.save(); x.translate(px, py); x.globalAlpha = Math.min(1, k * 1.5) * soft; const c = inkOf(p.lane); x.fillStyle = p.kind === 'p' ? c : tone(c, 2.4, 6); x.strokeStyle = c; x.scale(z, z); const r = sz * (p.kind === 'p' ? 0.62 : 0.5); if (art === 'rain') { x.beginPath(); x.moveTo(0, -r * 1.35); x.bezierCurveTo(r * 1.2, 0, r * 0.8, r, 0, r); x.bezierCurveTo(-r * 0.8, r, -r * 1.2, 0, 0, -r * 1.35); } else if (art === 'lantern') { x.beginPath(); x.ellipse(0, 0, r * 1.15, r, 0, 0, 7); } else splat(r, 9, i, 0.72); x.fill(); x.lineWidth = 2; if (p.kind !== 'p') x.stroke(); x.restore(); });
  x.globalCompositeOperation = 'source-over'; x.globalAlpha = 1;
}
const land = () => view.w >= 600 && view.w <= 1000 && view.h <= 500;
const geom = () => { const w = Math.min(view.w, 460), narrow = view.w <= 760 || land(); return { x: (view.w - w) / 2, w, lw: w / 4, hit: view.h - (land() ? 92 : narrow ? 150 : 120), narrow }; };
const lookahead = () => [1.5, 1.2, 0.95][diff];

function draw(dt, time) {
  const w = view.w, h = view.h; paper ||= grain(); x.globalAlpha = 1; x.globalCompositeOperation = 'source-over'; x.fillStyle = PAPER; x.fillRect(0, 0, w, h);
  const song = G?.song || SONGS[songI], t = G && state !== 'result' ? songT() : null, live0 = prev && audio.ctx ? audio.now - prev.t0 : -1, bt = t !== null ? t / G.x.beat : live0 >= 0 ? live0 * song.bpm / 60 : time * song.bpm / 60; beatPulse = bt < 0 ? 0 : (1 - (bt % 1)) ** 3; hop *= Math.exp(-dt * 6); boom *= Math.exp(-dt * 5); wipe = Math.min(1, wipe + dt / 0.42);
  x.save(); if (shake > 0.01 && !reduced()) { x.translate(Math.sin(time * 70) * 7 * shake, Math.cos(time * 57) * 3 * shake); shake *= Math.exp(-9 * dt); }
  if (t !== null) {
    const L = geom(), vis = lookahead(), Y = (nt) => L.hit - ((nt - t) / vis) * L.hit; heat += (Math.min(1, G.combo / 30) - heat) * Math.min(1, dt * 5);
    // 뒤집히는 순간에는 새 색이 해에서부터 번져 나온다
    if (wipe < 1 && !reduced()) { scene(w, h, L, bt, song.art, !hot); x.save(); x.beginPath(); x.arc(w / 2, L.hit * 0.4, Math.hypot(w, h) * (1 - (1 - wipe) ** 2), 0, 7); x.clip(); scene(w, h, L, bt, song.art, hot); x.restore(); } else scene(w, h, L, bt, song.art, hot);
    if (!L.narrow) { x.fillStyle = hot ? B : PAPER; x.globalAlpha = 0.5; x.fillRect(L.x, 0, L.w, h); x.globalAlpha = 1; }
    x.fillStyle = 'rgba(29,27,38,.13)'; for (let b = Math.ceil(t / G.x.beat); b * G.x.beat < t + vis; b++) x.fillRect(L.x, Y(b * G.x.beat) - 1, L.w, b % 4 ? 1 : 3);
    for (let i = 0; i < 4; i++) { const c = hot && inkOf(i) === B ? PAPER : inkOf(i); flash[i] = down[i] ? 1 : flash[i] * Math.exp(-9 * dt); if (flash[i] > 0.02) { const q = x.createLinearGradient(0, L.hit, 0, L.hit * 0.1); q.addColorStop(0, c); q.addColorStop(1, c === PAPER ? 'rgba(242,234,216,0)' : c + '00'); x.globalAlpha = flash[i] * 0.62; x.fillStyle = q; x.fillRect(L.x + i * L.lw, 0, L.lw, L.hit); x.globalAlpha = 1; } }
    x.fillStyle = INK; for (let i = 0; i <= 4; i++) x.fillRect(L.x + i * L.lw - 1, 0, i % 4 ? 1.5 : 3, h);
    // 판정선과 두드리는 칸
    x.fillStyle = hot ? B : PAPER; x.fillRect(L.x, L.hit + 2, L.w, h); x.fillStyle = INK; x.fillRect(L.x, L.hit - 3 - beatPulse * 1.5, L.w, 6 + beatPulse * 3); for (let i = 0; i <= 4; i++) x.fillRect(L.x + i * L.lw - 1, 0, i % 4 ? 1.5 : 3, h);
    for (let i = 0; i < 4; i++) {
      const c = inkOf(i), ph = land() ? 66 : L.narrow ? 104 : 76, z = reduced() ? 0 : flash[i], px = L.x + (i + 0.5) * L.lw, py = L.hit + 16 + ph / 2 + z * 5, pw = L.lw - 12 - z * 8, qh = ph - z * 10; x.fillStyle = INK; x.fillRect(px - pw / 2 + 4, py - qh / 2 + 6 - z * 5, pw, qh); x.fillStyle = down[i] ? c : PAPER; x.fillRect(px - pw / 2, py - qh / 2, pw, qh); x.strokeStyle = INK; x.lineWidth = 3; x.strokeRect(px - pw / 2, py - qh / 2, pw, qh);
      const r = Math.min(pw, qh) * (0.27 + z * 0.12 + beatPulse * 0.025); x.fillStyle = down[i] ? PAPER : c; x.beginPath(); x.arc(px, py, r, 0, 7); x.fill(); if (!L.narrow) { x.fillStyle = down[i] ? INK : c === A ? '#fff' : INK; x.font = '26px "Black Han Sans"'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('DFJK'[i], px, py + 2); }
    }
    const nw = L.lw - 14;
    for (let i = G.notes.length - 1; i >= 0; i--) {
      const n = G.notes[i]; if (n.st === 1 || n.t > t + vis * 1.1 || n.t + n.hold < t - 0.35) continue; const c = inkOf(n.lane), px = L.x + (n.lane + 0.5) * L.lw, y = n.st === 2 ? L.hit : Y(n.t); x.globalAlpha = n.st === 3 ? 0.28 : 1;
      if (n.hold) { const top = Y(n.t + n.hold), a = px - nw * 0.3, q = nw * 0.6; x.fillStyle = PAPER; x.fillRect(a - 3, top - 3, q + 6, y - top + 3); x.fillStyle = n.st === 2 ? c : tone(c, 3, 8); x.fillRect(a, top, q, y - top); x.strokeStyle = c; x.lineWidth = 3; x.strokeRect(a, top, q, y - top); if (n.st === 2 && !reduced() && Math.random() < dt * 26) parts.push({ x: px, y: L.hit, vx: (Math.random() - 0.5) * 360, vy: -200 - Math.random() * 260, r: 4 + Math.random() * 5, a: 0, va: 9, life: 0.2, c: Math.random() * 3 | 0 }); }
      const s = noteSprite(song.art, nw, c, otherOf(n.lane)), wob = reduced() ? 0 : Math.sin(bt * Math.PI + n.lane) * 0.05; x.save(); x.translate(px, y); x.rotate(wob); x.drawImage(s.c, -s.w / 2, -s.h / 2, s.w, s.h); x.restore(); x.globalAlpha = 1;
    }
    drawStamps(dt, false); drawParts(dt);
    if (judge) { judge.t += dt; if (judge.t < 0.5) { const k = Math.min(1, judge.t / 0.07), txt = { p: '딱!', g: '좋아요', o: '아슬', m: '놓침' }[judge.kind], z = judge.kind === 'p' ? 1 + heat * 0.25 : 0.86; x.save(); x.translate(L.x + (judge.lane + 0.5) * L.lw, L.hit - 78 - judge.t * 40); x.translate(clamp(0, 54 - (judge.lane + 0.5) * L.lw, L.w - 54 - (judge.lane + 0.5) * L.lw), 0); const s = lerp(1.7, 1, k) * z; x.scale(s, s); if (judge.kind === 'p') x.rotate(-0.08); x.globalAlpha = clamp((0.5 - judge.t) / 0.15); x.font = '42px "Black Han Sans"'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineWidth = 9; x.strokeStyle = PAPER; x.lineJoin = 'round'; x.strokeText(txt, 0, 0); x.fillStyle = judge.kind === 'p' ? (hot ? A : B) : judge.kind === 'm' ? '#6b6670' : A; x.fillText(txt, 0, 0); x.restore(); } }
    // 첫 음이 닿기 전: 어디를 언제 누르는지
    const first = G.notes[0]; if (!G.combo && !G.err.length && !G.auto && first && first.st === 0 && G.from === 0 && t < first.t + 0.1) { x.save(); x.font = '700 16px "Noto Sans KR", sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; const m = { sun: '버스가', rain: '우산이', lantern: '등이' }[song.art] + ' 줄에 닿을 때 그 칸을 눌러요', b = x.measureText(m).width + 26, y = L.hit - 40; x.fillStyle = INK; x.fillRect(w / 2 - b / 2, y - 18, b, 36); x.fillStyle = PAPER; x.fillText(m, w / 2, y + 1); x.restore(); }
    if (t < G.from) { const q = (G.from - t) / 0.55, n = Math.ceil(q); if (n <= 3) { const z = reduced() ? 1 : 1 + (q - n + 1) * 0.35; x.save(); x.translate(w / 2, h * 0.36); x.scale(z, z); x.font = '120px "Black Han Sans"'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineWidth = 14; x.lineJoin = 'round'; x.strokeStyle = PAPER; x.strokeText(n, 0, 0); x.fillStyle = INK; x.fillText(n, 0, 0); x.restore(); } }
    x.fillStyle = INK; x.fillRect(L.x, 0, L.w * clamp(t / G.x.length), 6);
  } else if (state === 'result') { resT += dt; poster(w, h); drawParts(dt); }
  else {
    if (!road) road = $('#menu').hidden ? h * 0.36 : $('#menu h1').getBoundingClientRect().top - 5;
    artwork(time, w, h, Math.max(beatPulse * (live0 >= 0 ? 1.6 : 0.7), hop * 2.4), song.art);
    if (prev) { while (prev.i < prev.mel.length && prev.mel[prev.i].t <= live0) { const m = prev.mel[prev.i++], big = w > 760; mark((big ? w * 0.52 : 30) + (prev.i * 0.137 % 1) * (big ? w * 0.42 : w - 60), lerp(big ? h * 0.7 : Math.max(60, road - 30), big ? h * 0.16 : 44, clamp((m.m - 64) / 22)), m.m); hop = 1; } if (live0 > prev.len) prev = null; }
    drawStamps(dt, true); drawParts(dt); if (land()) { x.globalAlpha = 0.86; x.fillStyle = PAPER; x.fillRect(0, 0, w, h); x.globalAlpha = 1; }
  }
  x.restore(); x.globalAlpha = 1; x.drawImage(paper, 0, 0, w, h);
}
loop({ render(_, dt, time) { if (state === 'play') update(); draw(dt, time); } });

/* ---------- 입력 ---------- */
const late = (e) => clamp((performance.now() - e.timeStamp) / 1000, 0, 0.1);
addEventListener('keydown', (e) => {
  if (state === 'cal' && e.code === 'Space' && !e.repeat) { e.preventDefault(); return calTap(e); }
  if (e.code === 'Escape') return state === 'play' ? pause() : state === 'pause' ? resume() : undefined;
  if (e.code in KEYS && !e.repeat && !e.ctrlKey && !e.metaKey) { if (state === 'play') press(KEYS[e.code], songT() - late(e)); }
});
addEventListener('keyup', (e) => { if (e.code in KEYS) release(KEYS[e.code]); });
const fingers = new Map();
$('#menu').addEventListener('pointerdown', (e) => { if (!e.target.closest('button')) jam(e.clientX, e.clientY); });
let rub = null; addEventListener('pointermove', (e) => { if (state !== 'menu' || !(e.buttons & 1) || (e.target !== cv && !e.target.closest?.('#menu'))) return; if (!rub) rub = [e.clientX, e.clientY]; if (Math.hypot(e.clientX - rub[0], e.clientY - rub[1]) > 46 && performance.now() - jamAt > 140) { rub = [e.clientX, e.clientY]; jam(...rub); } }); addEventListener('pointerup', () => { rub = null; });
cv.addEventListener('pointerdown', (e) => { if (state === 'menu') return jam(e.clientX, e.clientY); if (state !== 'play') return; const L = geom(), l = Math.floor((e.clientX - L.x) / L.lw); if (l < 0 || l > 3) return; fingers.set(e.pointerId, l); press(l, songT() - late(e)); });
for (const k of ['pointerup', 'pointercancel']) addEventListener(k, (e) => { const l = fingers.get(e.pointerId); if (l !== undefined) { fingers.delete(e.pointerId); if (![...fingers.values()].includes(l)) release(l); } });

/* ---------- 메뉴 ---------- */
function paintSongs() {
  $('#songs').replaceChildren(...SONGS.map((s, i) => { const b = document.createElement('button'), n = document.createElement('b'), r = document.createElement('span'), best = bests[`${s.id}:${diff}`]; n.textContent = s.title; r.textContent = best ? `${best.rank} · ${best.score.toLocaleString('ko-KR')}` : `${s.note}, ${s.bpm} BPM`; b.append(n, r); b.setAttribute('aria-pressed', String(i === songI)); b.onclick = () => { songI = i; inks(s); paintSongs(); preview(); }; return b; }));
  $$('#diff button').forEach((b) => b.setAttribute('aria-pressed', String(+b.dataset.d === diff)));
}
/** 고른 곡의 첫 두 마디를 들려준다 */
function preview() { audio.ensure(); stopSound(); bus().gain.value = 1; jamI = 0; const s = SONGS[songI], e = score(s), a = e.six * 32, t = audio.now + 0.06; prev = { t0: t, i: 0, len: e.six * 32, mel: e.mel.filter((m) => m.t >= a && m.t < a + e.six * 32).map((m) => ({ t: m.t - a, m: m.m })) }; for (const v of e.ev) if (v.t >= a && v.t < a + e.six * 32) play(v, t + v.t - a, s); }
$$('#diff button').forEach((b) => { b.onclick = () => { diff = +b.dataset.d; write('wl_rhythm_diff', diff); paintSongs(); }; });
$('#b-start').onclick = () => begin(); $('#b-again').onclick = () => begin(); $('#b-pause').onclick = pause; $('#b-resume').onclick = resume; $('#b-quit').onclick = menu; $('#b-menu').onclick = menu; audio.bindMute($('#b-mute'));
$('#b-share').onclick = () => window.WonderLab?.share({ title: '네 줄 리듬', text: `${G.song.title}(${['쉬움', '보통', '어려움'][diff]})에서 ${G.score.toLocaleString('ko-KR')}점, ${G.res.rank} 등급을 받았어요.` });
// 박자 맞추기: 0.5초 간격 소리에 맞춘 여덟 번의 중앙값을 기기 지연으로 저장한다
let cal = null;
$('#b-cal').onclick = () => { audio.ensure(); stopSound(); state = 'cal'; show('cal'); cal = { t0: audio.now + 0.5, i: 0, taps: [], timer: setInterval(() => { while (cal && cal.t0 + cal.i * 0.5 < audio.now + 0.3) { audio.tone({ at: cal.t0 + cal.i * 0.5, freq: cal.i % 4 ? 880 : 1320, dur: 0.05, gain: 0.25 }); cal.i++; } }, 60) }; };
function calEnd() { if (cal) clearInterval(cal.timer); cal = null; menu(); }
function calTap(e) {
  if (!cal) return; const t = audio.now - late(e) - (audio.ctx.outputLatency || 0) - cal.t0; if (t < -0.25) return; cal.taps.push(t - Math.round(t / 0.5) * 0.5); $('#cal-msg').textContent = `${cal.taps.length} / 8`;
  if (cal.taps.length >= 8) { const m = cal.taps.sort((a, b) => a - b)[4]; offset = clamp(m, -0.2, 0.2); write('wl_rhythm_offset', offset); calEnd(); window.WonderLab?.toast(`이 기기는 ${Math.round(offset * 1000)}ms로 맞췄어요.`); }
}
$('#b-tap').addEventListener('pointerdown', calTap); $('#b-cal-x').onclick = calEnd;
inks(SONGS[0]); paintSongs(); show('menu');
window.__lab = { begin, get state() { return state; }, get G() { return G; }, get hot() { return hot; }, get prints() { return prints.length; }, get jam() { return jamI; }, songT: () => (G ? songT() : 0), setDiff: (d) => { diff = d; paintSongs(); }, SONGS, expand, chart, pick: (i) => { songI = i; inks(SONGS[i]); paintSongs(); }, audio };
