/* 모든 소리를 그 자리에서 합성한다. 채널마다 gain 하나, 끝에서 등불(저역 통과 필터)을 지난다. */
import { audio, clamp, lerp } from '../lib/kit.js';
export const CH = ['rain', 'music', 'cat', 'kettle', 'clock', 'fan', 'bell'];
let c = null, out = null, warm = null; export const ch = {}; export const beat = { kick: 0, chord: 0, bell: 0, tick: 0, note: 0 }; export const log = [];
/* 고리로 도는 소음 재료. 누르는 순간에 한꺼번에 만들면 폰이 1초 넘게 멈춘다. 그래서 화면을 여는 동안 한 조각씩 만들어 두고, 덜 된 것은 되는 대로 잇는다. */
const R = Math.random, SR = 48000, bufs = {}, waits = {}, jobs = [];
const fill = (d, g) => { const n = d.length, x = SR / 4, t = new Float32Array(n + x); for (let i = 0; i < n + x; i++) t[i] = g(i); for (let i = 0; i < n; i++) d[i] = i < x ? t[i] * Math.sqrt(i / x) + t[n + i] * Math.sqrt(1 - i / x) : t[i]; };
const soft = (k, v) => { let a = 0; return () => { a += (R() * 2 - 1 - a) * k; return a * v; }; };
/** 방울 소리를 뿌린다. 잦아드는 소리 하나를 회전 곱셈으로 그려서 가볍다. up은 음이 올라가는 빠르기, open은 첫머리를 여는 빠르기. 끝을 넘으면 처음으로 이어진다. */
const drops = (d, per, draw, up, open, vol) => { const n = d.length, T = Math.PI * 2; for (let k = Math.round(n * per); k--;) { const [f, a, tau] = draw(), dec = Math.exp(-1 / (tau * SR)), m = Math.ceil(5.2 * tau * SR), w = T * (f / SR + up / SR / SR), v = T * 2 * up / SR / SR, qx = Math.cos(v), qy = Math.sin(v); let at = Math.floor(R() * n), e = a * vol, x = 1, y = 0, wx = Math.cos(w), wy = Math.sin(w); for (let i = 0; i < m; i++) { d[at] += y * e * (open ? Math.min(1, i / SR * open) : 1); if (++at === n) at = 0; e *= dec; let z = x * wx - y * wy; y = x * wy + y * wx; x = z; if (up) { z = wx * qx - wy * qy; wy = wx * qy + wy * qx; wx = z; } } } };
const MAKE = {
  rain: [5, (d) => { let p0 = 0, p1 = 0, p2 = 0; fill(d, () => { const w = R() * 2 - 1; p0 = 0.997 * p0 + 0.03 * w; p1 = 0.963 * p1 + 0.1 * w; p2 = 0.57 * p2 + 0.25 * w; return (p0 * 1.6 + p1 + p2 + w * 0.14) * 0.34; }); }],
  drop: [6, (d) => drops(d, 0.0011, () => [900 + R() * 3600, 0.1 + R() ** 3 * 0.7, 0.002 + R() * 0.004], 0, 0, 0.34)],
  dust: [7, (d) => { let p = 0; fill(d, () => { if (R() < 0.00022) p = (R() < 0.5 ? -1 : 1) * (0.1 + R() ** 4 * 0.8); const v = p; p *= 0.55; return v + (R() * 2 - 1) * 0.006; }); }],
  purr: [3, (d) => fill(d, soft(0.12, 2.6))],
  boil: [6, (d) => { fill(d, soft(0.3, 0.05)); drops(d, 0.0007, () => [170 + R() * 520, 0.2 + R() * 0.5, 0.02 + R() * 0.03], 1400, 600, 0.5); }],
  wind: [4, (d) => fill(d, soft(0.2, 1.1))],
  thud: [2, (d) => fill(d, soft(0.02, 6))],
  rail: [2, (d) => fill(d, soft(0.04, 4))]
};
for (const k of Object.keys(MAKE)) for (const side of [0, 1]) jobs.push([k, side]);
const cook = () => { const [k, side] = jobs.shift(), [sec, make] = MAKE[k]; bufs[k] ??= [new Float32Array(SR * sec), new Float32Array(SR * sec)]; make(bufs[k][side]); if (side) { const go = waits[k]; waits[k] = 'ok'; go?.(); } if (jobs.length) later(); };
const later = () => (window.requestIdleCallback ? requestIdleCallback(cook, { timeout: 250 }) : setTimeout(cook, 30)); later();
/** 재료가 있으면 바로 틀고 그 재생기를 돌려준다. 아직이면 다 되는 대로 튼다. */
const loopS = (k, dst) => { if (waits[k] !== 'ok') { waits[k] = () => loopS(k, dst); return null; } const b = c.createBuffer(2, bufs[k][0].length, SR), s = c.createBufferSource(); b.copyToChannel(bufs[k][0], 0); b.copyToChannel(bufs[k][1], 1); s.buffer = b; s.loop = true; s.connect(dst); s.start(0, R() * 2); return s; };
const filt = (type, f, q = 0.7, dst) => { const n = c.createBiquadFilter(); n.type = type; n.frequency.value = f; n.Q.value = q; if (dst) n.connect(dst); return n; }, gain = (v, dst) => { const n = c.createGain(); n.gain.value = v; if (dst) n.connect(dst); return n; };
const lfo = (f, a, p, type = 'sine') => { const o = c.createOscillator(), g = gain(a, p); o.type = type; o.frequency.value = f; o.connect(g); o.start(); return o; };
let rainHi = null, fanF = null, mus = null, rev = null;
export function start() {
  if (out) return c; c = audio.ensure(); if (!c) return null; warm = filt('lowpass', 9000, 0.4, audio.master); out = gain(1.6, warm); for (const k of CH) ch[k] = gain(0, out); rev = gain(0.5, audio.wet);
  // 비: 고른 소음 + 굵은 빗방울
  rainHi = filt('lowpass', 2600, 0.3, ch.rain); loopS('rain', rainHi);
  loopS('drop', rainHi);
  // 고양이: 숨에 따라 커졌다 작아지는 25Hz 안팎의 떨림
  const purr = gain(0.5, ch.cat), pf = filt('lowpass', 420, 0.8, purr), am = gain(0, pf); loopS('purr', am); const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = 25; const og = gain(0.75, am.gain); o.connect(og); o.start(); const o2 = c.createOscillator(); o2.type = 'triangle'; o2.frequency.value = 50; const o2g = gain(0.16, pf); o2.connect(o2g); o2.start(); lfo(0.31, 0.3, purr.gain); lfo(0.31, 2.2, o.frequency);
  // 주전자: 보글보글
  const kf = filt('lowpass', 1500, 0.6, ch.kettle); loopS('boil', kf);
  // 선풍기
  fanF = filt('lowpass', 700, 0.5, ch.fan); const ft = gain(0.8, fanF); loopS('wind', ft); lfo(17, 0.1, ft.gain); const hm = c.createOscillator(); hm.frequency.value = 118; hm.connect(gain(0.045, ch.fan)); hm.start();
  // 음악: 늘어진 테이프(흔들리는 지연) → 어두운 필터 → 살짝 찌그러짐
  const sat = c.createWaveShaper(), cv = new Float32Array(1025); for (let i = 0; i < 1025; i++) { const x = i / 512 - 1; cv[i] = Math.tanh(x * 1.7) / Math.tanh(1.7); } sat.curve = cv; sat.connect(ch.music); const lp = filt('lowpass', 3600, 0.4, sat), dl = c.createDelay(0.1); dl.delayTime.value = 0.02; dl.connect(lp); lfo(0.55, 0.0016, dl.delayTime); lfo(5.3, 0.00012, dl.delayTime); mus = gain(0.85, dl);
  loopS('dust', gain(0.5, ch.music));
  return c;
}
export function set(k, v, tc = 0.12) { if (!c) return; const t = c.currentTime; if (k === 'warm') { warm.frequency.setTargetAtTime(lerp(900, 11000, v ** 1.6), t, tc); return; } const top = { rain: 0.95, music: 0.62, cat: 1.05, kettle: 0.75, clock: 1.2, fan: 0.62, bell: 0.6 }[k]; ch[k].gain.setTargetAtTime(v <= 0.001 ? 0 : top * (0.08 + 0.92 * v ** 1.5), t, tc); if (k === 'rain') rainHi.frequency.setTargetAtTime(lerp(700, 8200, v), t, 0.3); if (k === 'fan') fanF.frequency.setTargetAtTime(lerp(320, 2100, v), t, 0.5); }

/* ---------- 음악: 화음 진행 위에 드럼, 베이스, 드문드문한 가락 ---------- */
const mf = (m) => 440 * 2 ** ((m - 69) / 12);
export const DISCS = [
  { name: '새벽 두 시', col: '#d9793f', bpm: 72, key: 0, sw: 0.62, prog: [[2, [5, 9, 12, 16]], [7, [5, 9, 11, 16]], [0, [4, 7, 11, 14]], [9, [4, 7, 12, 14]]], scale: [0, 2, 4, 7, 9, 12, 14], kick: 'x..x..x...x.....', snare: '....x.......x...' },
  { name: '빗길 버스', col: '#5f9a8c', bpm: 80, key: -3, sw: 0.58, prog: [[5, [4, 9, 12, 16]], [4, [2, 7, 11, 14]], [2, [5, 9, 12, 16]], [0, [4, 7, 11, 14]]], scale: [0, 4, 7, 9, 11, 12, 16], kick: 'x.....x.x.......', snare: '....x..x....x...' },
  { name: '느린 오후', col: '#d8b14a', bpm: 64, key: 2, sw: 0.64, prog: [[0, [4, 7, 11, 14]], [9, [4, 7, 12, 16]], [5, [4, 9, 12, 16]], [7, [5, 9, 11, 14]]], scale: [0, 2, 4, 7, 9, 12, 16], kick: 'x.........x.....', snare: '....x.......x..x' }
];
let disc = 0, step = 0, next = 0, mel = 4, rest = 0; export const setDisc = (d) => { disc = d; step = 0; next = 0; };
function ep(m, t, dur, v, pan = 0) { const g = c.createGain(), p = c.createStereoPanner(); p.pan.value = pan; g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + 0.012); g.gain.exponentialRampToValueAtTime(v * 0.42, t + 0.35); g.gain.setTargetAtTime(0, t + dur, 0.16); g.connect(p).connect(mus); const s = gain(0.3); p.connect(s); s.connect(rev); const f = mf(m); for (const [h, a, d] of [[1, 1, 9], [2, 0.16, 0.7], [7.02, 0.05, 0.09]]) { const o = c.createOscillator(), q = c.createGain(); o.frequency.value = f * h; q.gain.setValueAtTime(a, t); q.gain.setTargetAtTime(a * 0.25, t, d); o.connect(q).connect(g); o.start(t); o.stop(t + dur + 1.1); } }
let nz = null; function hit(t, v, type, f, d) { if (!nz) { nz = c.createBuffer(1, c.sampleRate, c.sampleRate); const q = nz.getChannelData(0); for (let i = 0; i < q.length; i++) q[i] = Math.random() * 2 - 1; } const s = c.createBufferSource(), b = filt(type, f, 0.8), g = c.createGain(); s.buffer = nz; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + d); s.connect(b).connect(g).connect(mus); s.start(t, Math.random() * 0.5); s.stop(t + d + 0.02); }
function low(t, f0, f1, v, d) { const o = c.createOscillator(), g = c.createGain(); o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + 0.09); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + d); o.connect(g).connect(mus); o.start(t); o.stop(t + d + 0.05); }
const cue = (k, t) => setTimeout(() => { beat[k] = 1; }, Math.max(0, (t - c.currentTime) * 1000));
function musicStep(t) {
  const D = DISCS[disc], s16 = 60 / D.bpm / 4, i = step % 16, bar = Math.floor(step / 16), T = t + (i % 2 ? (D.sw - 0.5) * 2 * s16 : 0), [root, up] = D.prog[bar % 4], k = 60 + D.key, h = () => (R() - 0.5) * 0.012, full = bar % 16 >= 2; log.push(T); if (log.length > 200) log.shift();
  if (i === 0 || (i === 10 && R() < 0.4)) { const len = s16 * (i ? 5 : 9.5); up.forEach((n, j) => ep(k + n - (n > 12 ? 0 : 0), Math.max(t, T + j * 0.014 + h()), len, 0.075 * (i ? 0.7 : 1), (j - 1.5) * 0.22)); cue('chord', T); }
  if (full && D.kick[i] === 'x') { low(T, 118, 46, 0.5, 0.26); cue('kick', T); } if (full && D.snare[i] === 'x') { hit(T + 0.012, 0.15, 'bandpass', 1900, 0.16); low(T + 0.012, 210, 160, 0.09, 0.1); } if (full && (i % 2 === 0 || R() < 0.16)) hit(Math.max(t, T + h()), 0.028 + R() * 0.024, 'highpass', 6800, i % 8 === 6 ? 0.13 : 0.045);
  if (i === 0 || i === 6 && R() < 0.5 || i === 10) { const n = root + (i === 10 && R() < 0.4 ? 7 : 0), f = mf(k - 24 + (n > 7 ? n - 12 : n)); low(T, f * 1.01, f, i ? 0.17 : 0.24, s16 * (i ? 3.5 : 5.5)); }
  if (bar % 8 >= 2 && rest-- <= 0) { if (R() < 0.46) { mel = clamp(mel + [-2, -1, -1, 1, 1, 2][R() * 6 | 0], 0, D.scale.length - 1); ep(k + 12 + D.scale[mel], T + 0.01, s16 * (R() < 0.3 ? 5 : 2.4), 0.05 + R() * 0.02, 0.2); cue('note', T); } rest = R() < 0.24 ? 5 : R() < 0.5 ? 1 : 0; }
  step++; return s16;
}
let tickN = 0, tickAt = 0, bellAt = 0;
/** 앞으로 ahead초 안에 날 소리를 오디오 시계에 예약한다 */
export function schedule(mix, ahead) {
  if (!out || c.state !== 'running') return; const now = c.currentTime;
  if (mix.music > 0) { if (next < now) next = now + 0.08; while (next < now + ahead) next += musicStep(next); } else { next = 0; step = 0; }
  if (mix.clock > 0) { if (tickAt < now) { const ms = 1000 - Date.now() % 1000; tickAt = now + ms / 1000; tickN = Math.round((Date.now() + ms) / 1000); } while (tickAt < now + ahead) { const t = tickAt, o = c.createOscillator(), g = c.createGain(); o.type = 'triangle'; o.frequency.setValueAtTime(tickN % 2 ? 1900 : 2350, t); g.gain.setValueAtTime(0.16, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.035); o.connect(g).connect(ch.clock); o.start(t); o.stop(t + 0.06); const w = c.createOscillator(), wg = c.createGain(); w.frequency.value = tickN % 2 ? 330 : 390; wg.gain.setValueAtTime(0.2, t); wg.gain.exponentialRampToValueAtTime(0.0001, t + 0.05); w.connect(wg).connect(ch.clock); w.start(t); w.stop(t + 0.08); tickAt += 1; tickN++; } } else tickAt = 0;
  if (mix.bell > 0) { if (bellAt < now) bellAt = now + 0.2; while (bellAt < now + ahead) { const t = bellAt, f = mf([79, 81, 84, 86, 91][R() * 5 | 0]), v = 0.1 + R() * 0.14; for (const [h, a, d] of [[1, 1, 2.8], [2.76, 0.5, 1.6], [5.4, 0.22, 0.7], [8.9, 0.08, 0.3]]) { const o = c.createOscillator(), g = c.createGain(); o.frequency.value = f * h; g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v * a, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + d); o.connect(g).connect(ch.bell); if (h < 3) g.connect(rev); o.start(t); o.stop(t + d + 0.05); } cue('bell', t); bellAt += R() < 0.3 ? 0.35 + R() * 0.5 : 1.8 + R() * (7 - mix.bell * 4); } } else bellAt = 0;
}
export function thunder(v) { if (!c || waits.thud !== 'ok') return; const t = c.currentTime + 0.9 + R() * 1.6, s = loopS('thud', filt('lowpass', 210, 0.4)), g = c.createGain(); s.disconnect(); const f = filt('lowpass', 190, 0.5, g); s.connect(f); g.connect(ch.rain); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.7 * v, t + 0.5); g.gain.setTargetAtTime(0.3 * v, t + 0.6, 0.5); g.gain.setTargetAtTime(0, t + 1.8, 1.1); s.stop(t + 7); }
export const pet = () => { if (!c) return; const t = c.currentTime + 0.02, o = c.createOscillator(), g = c.createGain(), f = filt('bandpass', 1300, 1.2, g); o.type = 'sawtooth'; o.frequency.setValueAtTime(520, t); o.frequency.linearRampToValueAtTime(690, t + 0.12); o.frequency.linearRampToValueAtTime(560, t + 0.36); f.frequency.setValueAtTime(900, t); f.frequency.linearRampToValueAtTime(1900, t + 0.16); f.frequency.linearRampToValueAtTime(1000, t + 0.36); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.13, t + 0.06); g.gain.setTargetAtTime(0, t + 0.26, 0.05); o.connect(f); g.connect(out); g.connect(rev); o.start(t); o.stop(t + 0.7); };
/** 밤기차: 멀리서 다가왔다 멀어지는 낮은 울림과 이음매를 넘는 덜컹임 */
export function train() { if (!c || waits.rail !== 'ok') return; const t = c.currentTime + 0.1, D = 8.5, g = gain(0, out), p = c.createStereoPanner(), f = filt('lowpass', 260, 0.4, g); g.disconnect(); g.connect(p).connect(out); p.pan.setValueAtTime(0.7, t); p.pan.linearRampToValueAtTime(-0.7, t + D); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.16, t + D * 0.45); g.gain.linearRampToValueAtTime(0.0001, t + D); const s = loopS('rail', f); s.stop(t + D + 0.1); for (let i = 0; i < 9; i++) for (const d of [0, 0.17]) { const a = t + 0.6 + i * 0.86 + d, o = c.createOscillator(), q = c.createGain(), v = 0.2 * Math.sin(Math.PI * (a - t) / D) ** 1.5; o.frequency.setValueAtTime(d ? 120 : 145, a); o.frequency.exponentialRampToValueAtTime(62, a + 0.08); q.gain.setValueAtTime(0.0001, a); q.gain.linearRampToValueAtTime(v, a + 0.006); q.gain.exponentialRampToValueAtTime(0.0001, a + 0.16); o.connect(q).connect(p); q.connect(rev); o.start(a); o.stop(a + 0.2); } }
