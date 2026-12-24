/* 크기마다 다른 목소리: 그림 앞에 서거나 톡 건드리면 한 번 난다. 실제 녹음이 아니라 짧게 흉내 낸 소리다. */
import { audio } from '../lib/kit.js';
const R = (a, b) => a + Math.random() * (b - a), T = (freq, at, dur, gain, o = {}) => audio.tone({ freq: freq * R(0.985, 1.015), at: audio.now + at, dur, gain: gain * R(0.85, 1.1), ...o }), N = (freq, at, dur, gain, o = {}) => audio.noise({ freq: freq * R(0.92, 1.08), at: audio.now + at, dur, gain: gain * R(0.85, 1.1), ...o });
const bells = (n, base, span, gain, dur = 1.4) => { const S = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24]; for (let i = 0; i < n; i++) T(base * 2 ** (S[Math.random() * S.length | 0] / 12), R(0, span), dur, gain, { send: 0.9, pan: R(-0.8, 0.8) }); };
const pad = (list, dur, gain, o = {}) => list.forEach((f, i) => T(f, i * 0.08, dur, gain, { attack: 0.35, send: 0.9, pan: (i % 2 ? 1 : -1) * 0.4, ...o }));
const V = {
  proton() { [1760, 2217, 2637].sort(() => Math.random() - 0.5).forEach((f, i) => T(f, i * 0.07, 0.3, 0.05, { slideTo: f * 1.25, send: 0.6, pan: i - 1 })); },
  atom() { for (let i = 0; i < 7; i++) T(1320 + (i % 2) * 220, i * 0.055, 0.12, 0.03, { send: 0.7, pan: Math.sin(i * 1.6) * 0.8 }); T(2640, 0.38, 1, 0.025, { send: 0.9 }); },
  dna() { [0, 4, 7, 11, 12, 16, 19, 23].forEach((s, i) => T(784 * 2 ** (s / 12), i * 0.06, 0.28, 0.045, { type: 'triangle', send: 0.5, pan: i % 2 ? 0.7 : -0.7 })); },
  virus() { for (let i = 0; i < 4; i++) { const f = R(260, 520); T(f, i * 0.09, 0.09, 0.1, { slideTo: f * 2.1, send: 0.3 }); } },
  rbc() { for (const o of [0, 0.86]) { T(66, o, 0.2, 0.34, { slideTo: 44 }); T(56, o + 0.24, 0.17, 0.24, { slideTo: 40 }); N(120, o, 0.08, 0.1, { band: 'lowpass' }); } },
  hair() { T(740, 0, 0.9, 0.08, { type: 'triangle', cutoff: 2400, send: 0.4 }); T(744, 0.004, 0.7, 0.05, { type: 'sawtooth', cutoff: 1400 }); N(3000, 0, 0.02, 0.09); },
  rice() { for (let i = 0; i < 14; i++) N(R(2600, 5200), i * 0.032 + R(0, 0.02), 0.018, 0.1 * (1 - i / 18), { q: 4, pan: R(-0.5, 0.5) }); },
  bug() { for (let i = 0; i < 14; i++) T(188 + Math.sin(i * 0.8) * 26, i * 0.034, 0.03, 0.09, { type: 'sawtooth', cutoff: 1100, pan: -0.6 + i * 0.09 }); },
  ball() { N(1900, 0, 0.05, 0.4, { q: 0.8, send: 0.25 }); T(920, 0, 0.07, 0.22, { slideTo: 480, type: 'triangle', send: 0.2 }); N(900, 0.1, 0.9, 0.05, { q: 0.5, send: 0.4 }); },
  human() { T(208, 0, 0.18, 0.13, { type: 'triangle', cutoff: 900, slideTo: 233, send: 0.2 }); T(262, 0.2, 0.3, 0.12, { type: 'triangle', cutoff: 900, slideTo: 220, send: 0.25 }); T(524, 0.2, 0.2, 0.02); },
  whale() { T(150, 0, 1, 0.2, { slideTo: 330, attack: 0.15, send: 0.9 }); T(330, 0.95, 1.3, 0.16, { slideTo: 118, attack: 0.1, send: 0.9 }); T(302, 0, 1, 0.03, { slideTo: 660, attack: 0.15, send: 0.9 }); N(400, 0.1, 1.6, 0.04, { band: 'lowpass' }); },
  field() { for (let i = 0; i < 9; i++) T(2300 + (i % 2) * 130, i * 0.035, 0.035, 0.04, { send: 0.3 }); N(800, 0.25, 1.6, 0.12, { q: 0.5, send: 0.6 }); N(1400, 0.4, 1.2, 0.05, { q: 0.7, send: 0.6 }); },
  tower() { T(988, 0, 0.9, 0.09, { send: 0.5 }); T(784, 0.3, 1.2, 0.09, { send: 0.5 }); T(1976, 0, 0.3, 0.015); },
  mountain() { N(380, 0, 1.9, 0.2, { slideTo: 1100, q: 2.2, send: 0.6, pan: -0.4 }); N(700, 0.7, 1.7, 0.12, { slideTo: 320, q: 3, send: 0.6, pan: 0.5 }); },
  korea() { for (let i = 0; i < 8; i++) N(i % 2 ? 480 : 340, i * 0.12, 0.05, 0.13, { pan: -0.7 + i * 0.2 }); for (const f of [370, 466]) T(f, 0.2, 0.7, 0.05, { type: 'triangle', send: 0.5, pan: 0.2 }); },
  moon() { T(196, 0, 1.6, 0.12, { send: 1 }); T(588, 0.05, 1.2, 0.03, { send: 1 }); N(160, 0, 0.12, 0.14, { band: 'lowpass' }); },
  earth() { N(420, 0, 1.8, 0.12, { band: 'lowpass', slideTo: 900, send: 0.4 }); pad([262, 330, 392, 523], 1.9, 0.055); },
  jupiter() { N(110, 0, 2.2, 0.4, { band: 'lowpass', send: 0.5 }); T(58, 0, 2, 0.26, { slideTo: 46, attack: 0.2 }); T(116, 0.3, 1.4, 0.07, { slideTo: 98, send: 0.8 }); },
  sun() { N(300, 0, 1.7, 0.26, { band: 'lowpass', slideTo: 900, send: 0.3 }); for (let i = 0; i < 9; i++) N(R(1500, 3600), R(0.05, 1.3), 0.02, 0.09, { q: 2 }); T(98, 0, 1.6, 0.14, { attack: 0.2, send: 0.6 }); },
  blackhole() { T(124, 0, 2.4, 0.3, { slideTo: 27, attack: 0.08, send: 0.7 }); T(248, 0, 1.7, 0.07, { slideTo: 41, type: 'sawtooth', cutoff: 420, send: 0.8 }); N(700, 0, 1.9, 0.12, { slideTo: 60, q: 1.6, send: 0.8 }); },
  orbit_earth() { [392, 440, 523, 587].forEach((f, i) => T(f, i * 0.17, 1, 0.07, { send: 0.8, pan: Math.sin(i * 1.57) * 0.8 })); },
  orbit_neptune() { T(147, 0, 2.6, 0.16, { send: 1, attack: 0.02 }); T(405, 0, 1.6, 0.03, { send: 1 }); T(220, 0.5, 2.2, 0.07, { send: 1 }); },
  probe() { N(2800, 0, 1.4, 0.03, { q: 0.4 }); [0, 0.2, 0.4, 0.8].forEach((o, i) => T(i === 3 ? 1180 : 1480, o, i === 3 ? 0.4 : 0.08, 0.05, { type: 'square', cutoff: 2200, send: 0.6, pan: 0.4 })); },
  lightyear() { T(360, 0, 1.6, 0.07, { slideTo: 2900, send: 0.9, pan: -0.6 }); T(540, 0.1, 1.6, 0.04, { slideTo: 4200, send: 0.9, pan: 0.6 }); },
  span() { T(294, 0, 2, 0.14, { send: 0.9, pan: -0.9 }); T(440, 0.85, 2, 0.08, { send: 1, pan: 0.9 }); },
  nebula() { pad([196, 294, 370, 440], 2.4, 0.06); bells(4, 1175, 1.2, 0.02); },
  globular() { bells(16, 1047, 0.9, 0.028, 0.9); T(131, 0, 2, 0.08, { send: 0.9, attack: 0.1 }); },
  galaxy() { pad([131, 196, 294, 330], 2.8, 0.075); [0, 1, 2, 3, 4, 5].forEach((i) => T([523, 659, 784, 988, 784, 659][i], 0.2 + i * 0.16, 1, 0.03, { send: 0.9, pan: Math.sin(i * 1.05) })); },
  andromeda() { pad([110, 165, 247, 277], 2.8, 0.08); [0, 1, 2, 3, 4].forEach((i) => T([440, 554, 659, 554, 440][i], 0.2 + i * 0.2, 1.2, 0.03, { send: 0.9, pan: -Math.sin(i * 1.2) })); },
  localgroup() { pad([98, 147, 220], 2.6, 0.085); bells(6, 440, 1.3, 0.03); }, cluster() { pad([82, 123, 185, 247], 2.8, 0.085); bells(9, 330, 1.6, 0.028); },
  universe() { pad([65, 98, 131, 196, 262, 330, 392, 523], 3.6, 0.075, { attack: 0.9 }); N(200, 0, 2.6, 0.16, { band: 'lowpass', slideTo: 900, send: 0.7 }); bells(10, 784, 2, 0.022, 1.8); }
};
export const voice = (kind) => { if (audio.ctx) V[kind]?.(); };
export const VOICES = Object.keys(V);
/** 건드렸을 때 튀는 조각: [모양, 색들, 개수] */
export const BITS = {
  proton: ['dot', ['#e0503a', '#3f9a5c', '#3f6fd0'], 18], atom: ['dot', ['#e8a33a', '#c96a2a', '#fff1c8'], 16], dna: ['dot', ['#c94a34', '#3f8f6c', '#d0a92f', '#3f62a8'], 18], virus: ['dot', ['#c0503c', '#e79a7c', '#7d8fa8'], 16], rbc: ['cell', ['#d8322c', '#b32420', '#ee6a5c'], 12], hair: ['curl', ['#4a3020', '#7a5638'], 10], rice: ['grain', ['#fffdf2', '#efe4c8'], 22], bug: ['leaf', ['#7da64a', '#4f7f3a', '#a9c46a'], 12], ball: ['dust', ['#e8d9b8', '#cdb88c'], 12], human: ['note', ['#a8321c', '#33507e', '#2b2019'], 7], whale: ['drop', ['#4f8fb8', '#8fc4de', '#d8f0f8'], 26], field: ['confetti', ['#e0503a', '#f0c23a', '#3f7fc0', '#ffffff'], 26], tower: ['bird', ['#3a3f48'], 8], mountain: ['snow', ['#ffffff', '#dfeaf2'], 30], korea: ['confetti', ['#c94a34', '#3f62a8', '#ffffff'], 16], moon: ['dust', ['#cfcabd', '#8f8a80'], 14], earth: ['dust', ['#ffffff', '#cfe6f6'], 14], jupiter: ['dust', ['#e6b98a', '#c98a5a', '#fff0d8'], 14], sun: ['spark', ['#ffd66a', '#ff9a3a', '#fff3c4'], 30], blackhole: ['spark', ['#ffb86a', '#ff7a3a', '#fff0d0'], 26], probe: ['wave', ['#f0b45e'], 3], lightyear: ['spark', ['#ffe9a8', '#ffffff'], 20], span: ['star', ['#ffe9a8', '#ffb08a'], 8]
};
export const bitsOf = (kind) => BITS[kind] || ['star', ['#ffffff', '#ffe9a8', '#bcd2ff', '#ffc0a0'], 20];
