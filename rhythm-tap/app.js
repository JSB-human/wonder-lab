import { $, $$, loop, fitCanvas, clamp, lerp, rng, reduced, audio, haptic } from '../lib/kit.js';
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

function show(id) { for (const s of ['menu', 'pause', 'result', 'cal']) $('#' + s).hidden = s !== id; $('#hud').hidden = !(state === 'play'); document.body.classList.toggle('playing', state === 'play'); }
function begin(i = songI, from = 0) {
  audio.ensure(); stopSound(); const song = SONGS[i], x = expand(song);
  G = { song, x, notes: chart(x, diff).map((n) => ({ ...n, st: 0 })), ei: 0, from, t0: audio.now + 1.6 - from, score: 0, combo: 0, max: 0, c: { p: 0, g: 0, o: 0, m: 0 }, err: [], units: 0, got: 0, auto: false };
  while (G.ei < x.ev.length && x.ev[G.ei].t < from) G.ei++;
  G.notes = G.notes.filter((n) => n.t >= from); G.units = G.notes.reduce((s, n) => s + (n.hold ? 2 : 1), 0);
  held.fill(null); parts = []; judge = null; bus().gain.value = 1; state = 'play'; inks(song); show(null); $('#score').textContent = '0';
}
/** 귀에 들리는 시각 기준의 곡 위치(초) */
const songT = () => audio.now - G.t0 - (audio.ctx.outputLatency || audio.ctx.baseLatency || 0) - offset;
function stopSound() { for (const s of live) { try { s.stop(); } catch { /* 이미 끝남 */ } } live.clear(); }
function schedule() { const lim = audio.now - G.t0 + 0.18; while (G.ei < G.x.ev.length && G.x.ev[G.ei].t < lim) { const e = G.x.ev[G.ei++]; play(e, G.t0 + e.t, G.song); } }

function give(kind, n, lane) {
  const w = { p: 1, g: 0.7, o: 0.4, m: 0 }[kind]; G.c[kind]++; G.got += w;
  if (kind === 'm') { if (G.combo > 9) shake = 1; G.combo = 0; bus().gain.setTargetAtTime(0.18, audio.now, 0.02); } else { G.combo++; G.max = Math.max(G.max, G.combo); bus().gain.setTargetAtTime(1, audio.now, 0.008); }
  // 100만 점 만점: 판정 90만 + 최대 콤보 10만
  G.score = Math.round((G.got / G.units) * 9e5 + (G.max / G.units) * 1e5); $('#score').textContent = G.score.toLocaleString('ko-KR');
  judge = { kind, t: 0, lane }; if (kind !== 'm') burst(lane, kind);
}
function press(lane, when = songT()) {
  down[lane] = true; flash[lane] = 1; if (state !== 'play' || !G) return;
  const n = G.notes.find((q) => q.st === 0 && q.lane === lane && Math.abs(q.t - when) <= WIN.o);
  if (!n) return; const e = when - n.t, a = Math.abs(e); n.st = 1; G.err.push(e); haptic(6);
  audio.noise({ dur: 0.02, gain: 0.07, freq: 5000, q: 0.6 }); give(a <= WIN.p ? 'p' : a <= WIN.g ? 'g' : 'o', n, lane); if (n.hold) { held[lane] = n; n.st = 2; }
}
function release(lane, when = G && state === 'play' ? songT() : 0) {
  down[lane] = false; const n = held[lane]; if (!n || state !== 'play') return; held[lane] = null; n.st = 1; give(when >= n.t + n.hold - WIN.o ? 'p' : when >= n.t + n.hold * 0.5 ? 'o' : 'm', n, lane);
}
function update() {
  const t = songT(); schedule();
  if (G.auto) for (const n of G.notes) if (n.st === 0 && t >= n.t) press(n.lane, n.t);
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
  G.res = { acc, rank, fc }; $('#r-song').textContent = `${G.song.title}, ${['쉬움', '보통', '어려움'][diff]}${isNew && old ? ' · 새 기록' : ''}`; $('#r-rank').textContent = rank; $('#r-score').textContent = `${G.score.toLocaleString('ko-KR')}점`;
  $('#r-acc').textContent = `${acc.toFixed(1)}%`; $('#r-combo').textContent = fc ? `${G.max} 전부` : G.max; $('#r-p').textContent = G.c.p; $('#r-g').textContent = G.c.g; $('#r-o').textContent = G.c.o; $('#r-m').textContent = G.c.m;
  $('#r-tip').textContent = G.err.length < 8 ? '' : Math.abs(m) < 10 ? '박자가 거의 정확했습니다.' : `평균 ${Math.abs(m).toFixed(0)}ms ${m < 0 ? '빨리' : '늦게'} 눌렀습니다.${Math.abs(m) > 35 ? ' 박자 맞추기를 하면 나아질 수 있습니다.' : ''}`;
  paintSongs(); show('result'); $('#b-again').focus({ preventScroll: true });
}
function pause() { if (state !== 'play') return; state = 'pause'; audio.ctx.suspend(); show('pause'); }
function resume() { audio.ctx.resume(); state = 'play'; show(null); }
function menu() { stopSound(); audio.ctx?.resume(); state = 'menu'; G = null; inks(SONGS[songI]); show('menu'); }
document.addEventListener('visibilitychange', () => { if (state === 'play') pause(); else if (state === 'pause') audio.ctx.suspend(); });

/* ---------- 그림: 두 색 리소 인쇄 ---------- */
const cv = $('#cv'), x = cv.getContext('2d'); let A = '#1f4fc4', B = '#ff6652', paper = null; const PAPER = '#f2ead8', INK = '#1d1b26';
const view = fitCanvas(cv, { ctx: x, onResize: (w, h, d) => { paper = null; } });
function inks(s) { [A, B] = s.ink; document.documentElement.style.setProperty('--a', A); document.documentElement.style.setProperty('--b', B); tones.clear(); }
const tones = new Map();
/** 망점 무늬 */
function tone(col, size, gap, ang = 0.5) {
  const k = `${col}${size}${gap}`; if (tones.has(k)) return tones.get(k); const c = document.createElement('canvas'), d = view.dpr || 1; c.width = c.height = Math.round(gap * d); const g = c.getContext('2d'); g.fillStyle = col; g.beginPath(); g.arc(c.width / 2, c.width / 2, size * d, 0, 7); g.fill();
  const p = x.createPattern(c, 'repeat'); p.setTransform(new DOMMatrix().rotate(ang * 57).scale(1 / d)); tones.set(k, p); return p;
}
function grain() { const c = document.createElement('canvas'); c.width = Math.round(view.w); c.height = Math.round(view.h); const g = c.getContext('2d'), id = g.createImageData(c.width, c.height), r = rng(4); for (let i = 0; i < id.data.length; i += 4) { const v = r(); id.data[i] = id.data[i + 1] = id.data[i + 2] = 60; id.data[i + 3] = v > 0.86 ? (v - 0.86) * 190 : 0; } g.putImageData(id, 0, 0); return c; }
function artwork(t, w, h, pulse, kind) {
  const calm = reduced() ? 0 : 1, big = Math.min(w, h), cx = w > 760 ? w * 0.72 : w * 0.5, cy = w > 760 ? h * 0.5 : h * 0.24; x.globalCompositeOperation = 'multiply';
  if (kind === 'sun') {
    const r = big * (0.31 + pulse * 0.012); x.fillStyle = B; x.beginPath(); x.arc(cx, cy, r, 0, 7); x.fill();
    x.fillStyle = tone(A, 1.7, 7); x.beginPath(); x.moveTo(0, h); for (let i = 0; i <= w + 24; i += 24) x.lineTo(i, h * 0.72 + Math.sin(i * 0.006 + 1) * h * 0.07); x.lineTo(w, h); x.fill();
    x.fillStyle = A; x.beginPath(); x.moveTo(0, h); for (let i = 0; i <= w + 24; i += 24) x.lineTo(i, h * 0.84 + Math.sin(i * 0.0045 + 4) * h * 0.05); x.lineTo(w, h); x.fill();
    const s = big * 0.0011, bx = ((t * 34 * calm + w * 0.6) % (w + 400 * s)) - 200 * s, by = h * 0.84 + Math.sin(bx * 0.0045 + 4) * h * 0.05 - 62 * s - Math.abs(Math.sin(t * 9)) * 2 * calm;
    x.save(); x.translate(bx, by); x.scale(s, s); x.globalCompositeOperation = 'source-over'; x.fillStyle = PAPER; x.beginPath(); x.roundRect(-104, -58, 208, 92, 16); x.fill(); x.fillStyle = B; x.beginPath(); x.roundRect(-100, -6, 200, 36, [0, 0, 12, 12]); x.fill(); x.strokeStyle = INK; x.lineWidth = 6; x.beginPath(); x.roundRect(-104, -58, 208, 92, 16); x.stroke(); for (let i = 0; i < 4; i++) x.strokeRect(-88 + i * 44, -44, 34, 30); x.fillStyle = INK; for (const k of [-58, 58]) { x.beginPath(); x.arc(k, 36, 19, 0, 7); x.fill(); } x.restore();
  } else if (kind === 'rain') {
    const r = big * (0.36 + pulse * 0.012); x.fillStyle = B; x.beginPath(); x.arc(cx, cy + r * 0.3, r, Math.PI, 0); for (let i = 0; i < 5; i++) x.arc(cx + r - r * 0.2 - i * r * 0.4, cy + r * 0.3, r * 0.2, 0, Math.PI, true); x.fill();
    x.fillStyle = tone(A, 2, 8); x.beginPath(); x.ellipse(cx + r * 0.42, cy + r * 0.3, r * 0.42, r * 0.98, 0, Math.PI, 0); x.fill();
    x.strokeStyle = A; x.lineWidth = r * 0.045; x.lineCap = 'round'; x.beginPath(); x.moveTo(cx, cy + r * 0.12); x.lineTo(cx, cy + r * 1.2); x.arc(cx - r * 0.13, cy + r * 1.2, r * 0.13, 0, Math.PI); x.stroke();
    const R = rng(9); x.lineWidth = 3; x.beginPath(); for (let i = 0; i < 90; i++) { const l = 24 + R() * 46, px = R() * (w + 200) - 100, sp = 380 + R() * 360, y = ((R() * h + t * sp * calm) % (h + 120)) - 60; x.moveTo(px - y * 0.18, y); x.lineTo(px - (y + l) * 0.18, y + l); } x.stroke();
  } else {
    const n = w > 760 ? 9 : 6, R = rng(21); for (let i = 0; i < n; i++) { const px = ((i + 0.5) / n) * w * 1.04, sag = Math.sin(((i + 0.5) / n) * Math.PI) * h * 0.1, r = big * (0.06 + R() * 0.045) * (1 + (i % 2 ? pulse : 0) * 0.1), py = h * (i % 2 ? 0.16 : 0.42) + sag + Math.sin(t * 1.3 + i) * 6 * calm; x.strokeStyle = A; x.lineWidth = 2.5; x.beginPath(); x.moveTo(px, 0); x.lineTo(px, py - r); x.stroke(); x.fillStyle = i % 3 ? A : B; x.beginPath(); x.ellipse(px, py, r * 1.15, r, 0, 0, 7); x.fill(); x.fillStyle = tone(i % 3 ? B : A, 2.2, 8); x.beginPath(); x.ellipse(px + r * 0.22, py, r * 0.95, r, 0, 0, 7); x.fill(); x.fillStyle = INK; x.fillRect(px - r * 0.42, py - r * 1.12, r * 0.84, r * 0.2); x.fillRect(px - r * 0.42, py + r * 0.92, r * 0.84, r * 0.2); }
    x.fillStyle = A; x.beginPath(); x.moveTo(0, h); const k = 7; for (let i = 0; i < k; i++) { const q = w / k; x.lineTo(i * q, h * 0.88); x.lineTo((i + 0.5) * q, h * (0.8 + (i % 2) * 0.03)); x.lineTo((i + 1) * q, h * 0.88); } x.lineTo(w, h); x.fill();
  }
  x.globalCompositeOperation = 'source-over';
}
function burst(lane, kind) { if (reduced()) return; const L = geom(), n = kind === 'p' ? 12 : 6; for (let i = 0; i < n; i++) { const a = Math.random() * Math.PI - Math.PI, s = 160 + Math.random() * 340; parts.push({ x: L.x + (lane + 0.5) * L.lw, y: L.hit, vx: Math.cos(a) * s, vy: Math.sin(a) * s, r: 3 + Math.random() * 7, life: 0, c: i % 2 }); } }
const land = () => view.w >= 600 && view.w <= 1000 && view.h <= 500;
const geom = () => { const w = Math.min(view.w, 460), narrow = view.w <= 760 || land(); return { x: (view.w - w) / 2, w, lw: w / 4, hit: view.h - (land() ? 92 : narrow ? 150 : 120), narrow }; };
const lookahead = () => [1.5, 1.2, 0.95][diff];

function draw(dt, time) {
  const w = view.w, h = view.h; paper ||= grain(); x.globalAlpha = 1; x.globalCompositeOperation = 'source-over'; x.fillStyle = PAPER; x.fillRect(0, 0, w, h);
  const song = G?.song || SONGS[songI], t = G && state !== 'result' ? songT() : null, bt = t === null ? time * song.bpm / 60 : t / G.x.beat; beatPulse = bt < 0 ? 0 : (1 - (bt % 1)) ** 3;
  x.save(); if (shake > 0.01 && !reduced()) { x.translate(Math.sin(time * 70) * 5 * shake, 0); shake *= Math.exp(-9 * dt); }
  artwork(time, w, h, beatPulse, song.art);
  if (t !== null) {
    const L = geom(), vis = lookahead(), Y = (nt) => L.hit - ((nt - t) / vis) * L.hit;
    x.fillStyle = PAPER; x.globalAlpha = 0.93; x.fillRect(L.x, 0, L.w, h); x.globalAlpha = 1;
    x.fillStyle = 'rgba(29,27,38,.12)'; for (let b = Math.ceil(t / G.x.beat); b * G.x.beat < t + vis; b++) x.fillRect(L.x, Y(b * G.x.beat) - 1, L.w, b % 4 ? 1 : 3);
    if (G.combo > 4) { x.save(); x.font = `${L.w * (String(G.combo).length > 2 ? 0.4 : 0.52)}px "Black Han Sans"`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.globalAlpha = 0.17; x.fillStyle = A; const s = 1 + beatPulse * 0.03; x.translate(L.x + L.w / 2, L.hit * 0.42); x.scale(s, s); x.fillText(G.combo, 0, 0); x.restore(); }
    for (let i = 0; i < 4; i++) { const c = i === 0 || i === 3 ? A : B; flash[i] = down[i] ? 1 : flash[i] * Math.exp(-11 * dt); if (flash[i] > 0.02) { x.globalAlpha = flash[i] * 0.4; x.fillStyle = tone(c, 2.3, 8); x.fillRect(L.x + i * L.lw, 0, L.lw, L.hit); x.globalAlpha = 1; } }
    x.fillStyle = INK; for (let i = 0; i <= 4; i++) x.fillRect(L.x + i * L.lw - 1, 0, i % 4 ? 1.5 : 3, h);
    // 판정선
    x.fillRect(L.x, L.hit - 2, L.w, 4);
    for (let i = 0; i < 4; i++) { const c = i === 0 || i === 3 ? A : B; x.fillStyle = down[i] ? c : PAPER; x.strokeStyle = INK; x.lineWidth = 2.5; const py = L.hit + 18 + flash[i] * 3, ph = land() ? 66 : L.narrow ? 100 : 74; x.fillRect(L.x + i * L.lw + 7, py, L.lw - 14, ph); x.strokeRect(L.x + i * L.lw + 7, py, L.lw - 14, ph); if (!L.narrow) { x.fillStyle = down[i] && c === A ? '#fff' : INK; x.font = '30px "Black Han Sans"'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('DFJK'[i], L.x + (i + 0.5) * L.lw, py + ph / 2 + 2); } }
    for (let i = G.notes.length - 1; i >= 0; i--) {
      const n = G.notes[i]; if (n.st === 1 || n.t > t + vis * 1.1 || n.t + n.hold < t - 0.35) continue; const c = n.lane === 0 || n.lane === 3 ? A : B, o = c === A ? B : A, nx = L.x + n.lane * L.lw + 6, nw = L.lw - 12, y = n.st === 2 ? L.hit : Y(n.t); x.globalAlpha = n.st === 3 ? 0.25 : 1;
      if (n.hold) { const top = Y(n.t + n.hold); x.fillStyle = PAPER; x.fillRect(nx + 8, top, nw - 16, y - top); x.fillStyle = n.st === 2 ? c : tone(c, 3, 8); x.fillRect(nx + 8, top, nw - 16, y - top); x.strokeStyle = c; x.lineWidth = 3; x.strokeRect(nx + 8, top, nw - 16, y - top); }
      // 살짝 어긋난 두 번째 잉크
      x.globalCompositeOperation = 'multiply'; x.fillStyle = o; x.fillRect(nx + 4, y - 9, nw, 24); x.globalCompositeOperation = 'source-over'; x.fillStyle = c; x.fillRect(nx, y - 13, nw, 24); x.globalAlpha = 1;
    }
    for (const p of parts) { p.life += dt * 2.2; p.vy += 900 * dt; p.x += p.vx * dt; p.y += p.vy * dt; x.fillStyle = p.c ? A : B; x.beginPath(); x.arc(p.x, p.y, Math.max(0, p.r * (1 - p.life)), 0, 7); x.fill(); } parts = parts.filter((p) => p.life < 1);
    if (judge) { judge.t += dt; if (judge.t < 0.5) { const k = Math.min(1, judge.t / 0.07), txt = { p: '딱!', g: '좋아요', o: '아슬', m: '놓침' }[judge.kind]; x.save(); x.translate(L.x + L.w / 2, L.hit - 92); const s = lerp(1.35, 1, k); x.scale(s, s); x.globalAlpha = clamp((0.5 - judge.t) / 0.15); x.font = '44px "Black Han Sans"'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineWidth = 8; x.strokeStyle = PAPER; x.lineJoin = 'round'; x.strokeText(txt, 0, 0); x.fillStyle = judge.kind === 'p' ? B : judge.kind === 'm' ? '#6b6670' : A; x.fillText(txt, 0, 0); x.restore(); } }
    if (t < G.from) { const n = Math.ceil((G.from - t) / 0.55); if (n <= 3) { x.font = '120px "Black Han Sans"'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = INK; x.fillText(n, w / 2, h * 0.4); } }
    x.fillStyle = INK; x.fillRect(L.x, 0, L.w * clamp(t / G.x.length), 5);
  } else if (land()) { x.globalAlpha = 0.86; x.fillStyle = PAPER; x.fillRect(0, 0, w, h); x.globalAlpha = 1; }
  else if (w <= 760) { x.globalAlpha = 0.9; x.fillStyle = PAPER; x.fillRect(0, h * 0.4, w, h); x.globalAlpha = 1; if (state === 'result') { x.globalAlpha = 0.8; x.fillRect(0, 0, w, h * 0.4); x.globalAlpha = 1; } }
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
cv.addEventListener('pointerdown', (e) => { if (state !== 'play') return; const L = geom(), l = Math.floor((e.clientX - L.x) / L.lw); if (l < 0 || l > 3) return; fingers.set(e.pointerId, l); press(l, songT() - late(e)); });
for (const k of ['pointerup', 'pointercancel']) addEventListener(k, (e) => { const l = fingers.get(e.pointerId); if (l !== undefined) { fingers.delete(e.pointerId); if (![...fingers.values()].includes(l)) release(l); } });

/* ---------- 메뉴 ---------- */
function paintSongs() {
  $('#songs').replaceChildren(...SONGS.map((s, i) => { const b = document.createElement('button'), n = document.createElement('b'), r = document.createElement('span'), best = bests[`${s.id}:${diff}`]; n.textContent = s.title; r.textContent = best ? `${best.rank} · ${best.score.toLocaleString('ko-KR')}` : `${s.note}, ${s.bpm} BPM`; b.append(n, r); b.setAttribute('aria-pressed', String(i === songI)); b.onclick = () => { songI = i; inks(s); paintSongs(); preview(); }; return b; }));
  $$('#diff button').forEach((b) => b.setAttribute('aria-pressed', String(+b.dataset.d === diff)));
}
/** 고른 곡의 첫 두 마디를 들려준다 */
function preview() { audio.ensure(); stopSound(); bus().gain.value = 1; const s = SONGS[songI], e = expand(s), a = e.six * 32, t = audio.now + 0.06; for (const v of e.ev) if (v.t >= a && v.t < a + e.six * 32) play(v, t + v.t - a, s); }
$$('#diff button').forEach((b) => { b.onclick = () => { diff = +b.dataset.d; write('wl_rhythm_diff', diff); paintSongs(); }; });
$('#b-start').onclick = () => begin(); $('#b-again').onclick = () => begin(); $('#b-pause').onclick = pause; $('#b-resume').onclick = resume; $('#b-quit').onclick = menu; $('#b-menu').onclick = menu; audio.bindMute($('#b-mute'));
$('#b-share').onclick = () => window.WonderLab?.share({ title: '네 줄 리듬', text: `${G.song.title}(${['쉬움', '보통', '어려움'][diff]})에서 ${G.score.toLocaleString('ko-KR')}점, ${G.res.rank} 등급을 받았습니다.` });
// 박자 맞추기: 0.5초 간격 소리에 맞춘 여덟 번의 중앙값을 기기 지연으로 저장한다
let cal = null;
$('#b-cal').onclick = () => { audio.ensure(); stopSound(); state = 'cal'; show('cal'); cal = { t0: audio.now + 0.5, i: 0, taps: [], timer: setInterval(() => { while (cal && cal.t0 + cal.i * 0.5 < audio.now + 0.3) { audio.tone({ at: cal.t0 + cal.i * 0.5, freq: cal.i % 4 ? 880 : 1320, dur: 0.05, gain: 0.25 }); cal.i++; } }, 60) }; };
function calEnd() { if (cal) clearInterval(cal.timer); cal = null; menu(); }
function calTap(e) {
  if (!cal) return; const t = audio.now - late(e) - (audio.ctx.outputLatency || 0) - cal.t0; if (t < -0.25) return; cal.taps.push(t - Math.round(t / 0.5) * 0.5); $('#cal-msg').textContent = `${cal.taps.length} / 8`;
  if (cal.taps.length >= 8) { const m = cal.taps.sort((a, b) => a - b)[4]; offset = clamp(m, -0.2, 0.2); write('wl_rhythm_offset', offset); calEnd(); window.WonderLab?.toast(`이 기기는 ${Math.round(offset * 1000)}ms로 맞췄습니다.`); }
}
$('#b-tap').addEventListener('pointerdown', calTap); $('#b-cal-x').onclick = calEnd;
inks(SONGS[0]); paintSongs(); show('menu');
window.__lab = { begin, get state() { return state; }, get G() { return G; }, songT: () => (G ? songT() : 0), setDiff: (d) => { diff = d; paintSongs(); }, SONGS, expand, chart, pick: (i) => { songI = i; inks(SONGS[i]); paintSongs(); }, audio };
