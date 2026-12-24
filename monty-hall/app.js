import { $, clamp, lerp, damp, loop, fitCanvas, audio, reduced, rng, haptic } from '../lib/kit.js';
import * as THREE from '../lib/three.js';
import { fx } from '../lib/fx.js';

const lab = window.WonderLab, nf = (n) => n.toLocaleString('ko-KR');

/* ═════ 놀이 규칙 ═════
 * 사회자는 답을 알고, 고르지 않은 문 가운데 염소 문만 연다. 문이 n개면 n-2개를 연다. */
const deal = (n) => ({ n, car: Math.floor(Math.random() * n), picked: -1, other: -1, opened: new Set(), phase: 'pick' });
/** 사회자의 규칙. 자동차 문을 골랐으면 남길 염소 문을 고르게 뽑고, 아니면 자동차 문을 남긴다 */
function host(g, i) { const rest = Array.from({ length: g.n }, (_, k) => k).filter((k) => k !== i && k !== g.car), other = i === g.car ? rest[Math.floor(Math.random() * rest.length)] : g.car; return { other, toOpen: rest.filter((k) => k !== other) }; }
let G = deal(3), token = 0;
const saved = lab?.load()['monty-hall']?.stats || {};
const stats = { 3: { sw: [], st: [] }, 100: { sw: [], st: [] }, ...saved };
audio.bindMute($('#mute'));

const T = { fast: false };
const sleep = (ms) => new Promise((r) => setTimeout(r, T.fast ? ms * 0.25 : ms));
function acts(list) {
  $('#acts').replaceChildren(...list.map(([label, fn, go]) => {
    const b = document.createElement('button'); b.type = 'button'; b.className = `k-btn${go ? ' k-btn--go' : ''}`; b.textContent = label;
    b.addEventListener('click', () => { audio.ensure(); fn(); }); return b;
  }));
  $('#acts').classList.toggle('is-pick', G.phase === 'pick' && G.n === 3); $('#tools').style.visibility = G.phase === 'busy' ? 'hidden' : '';
}
const say = (t) => { $('#cap').textContent = t; };
function board() {
  const s = stats[G.n];
  for (const [k, l, o] of [['sw', '#l-sw', '#o-sw'], ['st', '#l-st', '#o-st']]) {
    const a = s[k], w = a.filter(Boolean).length;
    $(l).innerHTML = a.slice(-12).map((v) => `<i class="${v ? 'w' : ''}"></i>`).join('');
    $(o).textContent = a.length ? `${a.length}판 ${w}승 ${Math.round((w / a.length) * 100)}%` : '0판';
  }
}
function newRound(n = G.n) {
  token++; const changed = n !== G.n; G = deal(n);
  stage?.reset(changed); board();
  say(n === 3 ? '문 하나 뒤에 자동차가 있습니다.\n어느 문을 고르시겠어요?' : '문 100개 중 하나에만 자동차가 있습니다.\n벽에서 문 하나를 고르세요.');
  acts(n === 3 ? [0, 1, 2].map((i) => [`${i + 1}번 문`, () => pick(i)]) : [['아무 문이나 고르기', () => pick(Math.floor(Math.random() * 100)), true]]);
  $('#b-mode').textContent = n === 3 ? '문 100개로 하기' : '문 3개로 하기';
  $('#cv').classList.add('is-pick');
}
async function pick(i) {
  if (G.phase !== 'pick') return;
  const my = ++token, g = G; g.picked = i; g.phase = 'busy'; $('#cv').classList.remove('is-pick');
  const H = host(g, i), toOpen = H.toOpen; g.other = H.other;
  sfx.pick(); stage?.focus(i); acts([]);
  say(`${i + 1}번 문을 고르셨습니다.`); await sleep(700); if (my !== token) return;
  stage?.drum(1.1); say(g.n === 3 ? '저는 답을 압니다.\n염소가 있는 문을 하나 열어 드리죠.' : '저는 답을 압니다.\n염소가 있는 문 98개를 열어 드리죠.');
  sfx.roll(1.05); await sleep(1100); if (my !== token) return;
  if (g.n === 3) { g.opened.add(toOpen[0]); stage?.open(toOpen[0]); sfx.creak(); await sleep(260); sfx.bleat(); await sleep(850); }
  else {
    const c = [i % 10, Math.floor(i / 10)], d = (k) => Math.hypot((k % 10) - c[0], Math.floor(k / 10) - c[1]);
    toOpen.sort((a, b) => d(b) - d(a));
    for (let k = 0; k < toOpen.length; k++) { g.opened.add(toOpen[k]); stage?.open(toOpen[k]); sfx.clack(k); if (k % 6 === 3) sfx.bleat(300 + k * 4, 0, 0.22, 0.1); if (k % 2) await sleep(46); if (my !== token) return; }
    sfx.bleat(); await sleep(600);
  }
  if (my !== token) return;
  g.phase = 'decide'; stage?.offer(g.other);
  say(g.n === 3 ? `${g.other + 1}번 문이 남았습니다.\n바꾸시겠어요, 지키시겠어요?` : `문 두 개가 남았습니다.\n${g.other + 1}번으로 바꾸시겠어요?`);
  acts([[`${i + 1}번 지키기`, () => decide(false)], [`${g.other + 1}번으로 바꾸기`, () => decide(true), true]]);
}
async function decide(sw) {
  if (G.phase !== 'decide') return;
  const my = ++token, g = G, last = sw ? g.other : g.picked, win = last === g.car; g.phase = 'busy'; acts([]);
  sfx.pick(); stage?.focus(last);
  say(sw ? `${last + 1}번으로 바꾸셨습니다.` : `${last + 1}번을 지키셨습니다.`); sfx.roll(1.4); stage?.drum(1.5); await sleep(1500); if (my !== token) return;
  const other = sw ? g.picked : g.other;
  stage?.open(last); sfx.creak(); await sleep(380); if (my !== token) return;
  stats[g.n][sw ? 'sw' : 'st'].push(win ? 1 : 0); for (const k of ['sw', 'st']) stats[g.n][k] = stats[g.n][k].slice(-500);
  lab?.record({ stats }); board();
  if (win) { stage?.win(last); sfx.win(); haptic(50); say('자동차입니다.'); } else { stage?.lose(last); sfx.lose(); say('염소입니다.'); }
  await sleep(win ? 1500 : 1700); if (my !== token) return;
  stage?.open(other); stage?.finale(win, last, other);
  g.phase = 'done';
  const all = stats[g.n].sw.length + stats[g.n].st.length;
  say(`${win ? '자동차를 받으셨습니다.' : `자동차는 ${g.car + 1}번에 있었습니다.`}\n${sw ? '바꾸기' : '지키기'}로 이길 확률은 ${g.n === 3 ? (sw ? '2/3' : '1/3') : sw ? '99/100' : '1/100'}입니다.`);
  acts([['다음 판', () => newRound(), true]]); void all;
}
$('#b-mode').onclick = () => { audio.ensure(); if (G.phase !== 'busy') newRound(G.n === 3 ? 100 : 3); };

/* ═════ 소리 ═════ */
const sfx = {
  pick() { audio.tone({ freq: 660, type: 'square', dur: 0.08, gain: 0.05, cutoff: 2400 }); audio.tone({ freq: 990, type: 'square', at: audio.now + 0.08, dur: 0.16, gain: 0.05, cutoff: 2400, send: 0.3 }); haptic(8); },
  roll(s) { const n = Math.round(s * 24); for (let i = 0; i < n; i++) audio.noise({ at: audio.now + (i / n) * s * (T.fast ? 0.25 : 1), dur: 0.05, freq: 260 + (i % 2) * 40, gain: 0.05 + (0.16 * i) / n, q: 0.8 }); audio.noise({ at: audio.now + s * (T.fast ? 0.25 : 1), dur: 0.9, band: 'highpass', freq: 5200, gain: 0.12, send: 0.3 }); },
  knock(p = 0) { for (const a of [0, 0.13]) { audio.tone({ freq: 190, slideTo: 120, at: audio.now + a, dur: 0.09, gain: 0.22, pan: p }); audio.noise({ at: audio.now + a, dur: 0.03, freq: 900, gain: 0.14, q: 1.2, pan: p }); } haptic(6); },
  honk() { const t = audio.now; for (const a of [0, 0.2]) for (const f of [415, 523]) audio.tone({ freq: f, type: 'square', at: t + a, dur: a ? 0.34 : 0.12, gain: 0.045, cutoff: 1700, send: 0.2 }); haptic(14); },
  creak() { audio.noise({ dur: 0.4, freq: 700, slideTo: 1500, q: 14, gain: 0.35 }); audio.tone({ freq: 90, dur: 0.25, gain: 0.25 }); },
  clack(k) { if (k % 2 === 0) audio.noise({ dur: 0.04, freq: 1100 + (k % 7) * 160, q: 5, gain: 0.2 }); },
  bleat(f0 = 340, at = 0, len = 0.8, gain = 0.3) {
    const c = audio.ctx; if (!c) return; const t = c.currentTime + 0.03 + at, o = c.createOscillator(), v = c.createOscillator(), vg = c.createGain(), am = c.createGain(), g = c.createGain(), f = c.createBiquadFilter(), f2 = c.createBiquadFilter();
    o.type = 'sawtooth'; o.frequency.setValueAtTime(f0 * 0.94, t); o.frequency.linearRampToValueAtTime(f0 * 1.08, t + Math.min(0.12, len * 0.3)); o.frequency.linearRampToValueAtTime(f0, t + len);
    v.frequency.value = 9.5 + Math.random() * 2; vg.gain.value = 0.42; am.gain.value = 0.55; v.connect(vg).connect(am.gain);
    f.type = 'bandpass'; f.frequency.setValueAtTime(700, t); f.frequency.linearRampToValueAtTime(1500, t + Math.min(0.15, len * 0.4)); f.Q.value = 2.2; f2.type = 'lowpass'; f2.frequency.value = 3200;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + 0.04); g.gain.setValueAtTime(gain * 0.92, t + len * 0.65); g.gain.linearRampToValueAtTime(0, t + len);
    o.connect(am).connect(f).connect(f2).connect(g).connect(audio.master); const s = c.createGain(); s.gain.value = 0.25; g.connect(s).connect(audio.wet); o.start(t); v.start(t); o.stop(t + len + 0.05); v.stop(t + len + 0.05);
  },
  brass(f, at, dur, gain = 0.05) { for (const d of [-7, 6]) audio.tone({ freq: f, type: 'sawtooth', at, dur, gain, attack: 0.03, cutoff: 2300, detune: d, send: 0.35 }); },
  win() {
    const t = audio.now + 0.02;
    [[0, 392], [0.13, 392], [0.26, 392], [0.4, 523]].forEach(([a, f]) => { for (const m of [1, 1.26, 1.5]) this.brass(f * m, t + a, a === 0.4 ? 1.1 : 0.1, 0.04); });
    for (let i = 0; i < 90; i++) audio.noise({ at: t + 0.3 + Math.random() * 2.4, dur: 0.035, freq: 900 + Math.random() * 1600, q: 1.4, gain: 0.05 * Math.random(), pan: Math.random() * 2 - 1, send: 0.2 });
    audio.tone({ freq: 415, type: 'square', at: t + 1.25, dur: 0.28, gain: 0.04, cutoff: 1500 }); audio.tone({ freq: 523, type: 'square', at: t + 1.25, dur: 0.28, gain: 0.04, cutoff: 1500 });
  },
  lose() { const t = audio.now + 0.02; [[0, 311], [0.3, 294], [0.6, 277]].forEach(([a, f]) => this.brass(f, t + a, 0.24, 0.05)); audio.tone({ freq: 262, type: 'sawtooth', at: t + 0.9, dur: 0.8, slideTo: 190, gain: 0.09, cutoff: 1300, attack: 0.03, send: 0.3 }); setTimeout(() => this.bleat(), 600); }
};

/* 끝난 뒤의 한마당: 이기면 축하 연주, 지면 염소가 부르는 노래. 여덟 마디씩 두 번 돌고 잦아든다 */
const BEAT = 0.5, band = { on: 0, step: 0, next: 0 }; let beatT = 0;
const hz = (m) => 440 * 2 ** ((m - 69) / 12), SONG = { // 여덟 칸 한 마디
  win: { bass: [48, 48, 55, 48, 53, 53, 55, 55], lead: [72, 0, 76, 79, 0, 76, 79, 0, 77, 0, 81, 84, 0, 81, 79, 0, 72, 0, 76, 79, 0, 84, 83, 81, 79, 0, 77, 76, 0, 74, 72, 0], ch: [[60, 64, 67], [65, 69, 72], [60, 64, 67], [55, 62, 65]], root: [0, 5, 0, 7] },
  goat: { lead: [57, 0, 60, 62, 0, 62, 60, 62, 64, 0, 62, 60, 57, 0, 55, 0, 57, 0, 60, 62, 0, 64, 67, 64, 62, 60, 62, 0, 57, 0, 0, 0], ch: [[57, 60, 64], [55, 59, 62], [53, 57, 60], [52, 56, 59]], root: [-3, -5, -7, -8] }
};
function play(kind) { band.on = kind; band.step = 0; band.next = audio.now + 0.08; beatT = 0; }
function music() {
  if (!band.on) return; if (G.phase !== 'done' && G.phase !== 'busy') { band.on = 0; return; } if (!audio.ctx) return; if (band.next < audio.now - 0.3) band.next = audio.now + 0.02;
  while (band.next < audio.now + 0.09) {
    const S = SONG[band.on], i = band.step, k = i % 32, bar = Math.floor(k / 8), at = band.next, v = i < 96 ? 1 : 1 - (i - 96) / 32, r = S.root[bar];
    if (i >= 128) { band.on = 0; return; }
    audio.tone({ freq: hz(36 + r + 12 + (k % 2 ? 12 : 0)), type: 'triangle', at, dur: 0.2, gain: 0.11 * v, cutoff: 900 }); if (k % 2 === 0) audio.tone({ freq: 130, slideTo: 46, at, dur: 0.13, gain: 0.2 * v }); if (k % 4 === 2) audio.noise({ at, dur: 0.1, freq: 1900, q: 0.8, gain: 0.11 * v, send: 0.2 }); audio.noise({ at: at + BEAT / 4, dur: 0.03, band: 'highpass', freq: 7600, gain: 0.03 * v });
    if (k % 8 === 3 || k % 8 === 6) for (const m of S.ch[bar]) audio.tone({ freq: hz(m + 12), type: 'sawtooth', at, dur: 0.12, gain: 0.018 * v, cutoff: 2400, send: 0.3 });
    const m = S.lead[k]; if (m && band.on === 'goat') sfx.bleat(hz(m), Math.max(0, at - audio.now), S.lead[(k + 1) % 32] ? 0.24 : 0.42, 0.24 * v); else if (m) sfx.brass(hz(m), at, 0.2, 0.032 * v);
    band.step++; band.next += BEAT / 2;
  }
}

/* ═════ 무대 (three.js) ═════ */
const SP = 2.2, DW = 1.72, DH = 3.05, COL = { orange: '#e8641b', mustard: '#f2a51e', cream: '#fbe6b8', brown: '#4a1c12', teal: '#2c8b86', red: '#b3261e' };
/** 여러 도형을 정점 색을 가진 하나의 도형으로 합친다 */
function merge(parts) {
  const P = [], N = [], C = [], c = new THREE.Color(), m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  for (const [geo, col, p = [0, 0, 0], r = [0, 0, 0], s = [1, 1, 1]] of parts) {
    const g = (geo.index ? geo.toNonIndexed() : geo.clone());
    g.applyMatrix4(m.compose(new THREE.Vector3(...p), q.setFromEuler(e.set(...r)), new THREE.Vector3(...[].concat(s, s, s).slice(0, 3))));
    c.set(col); const a = g.attributes.position.array, n = g.attributes.normal.array;
    for (let i = 0; i < a.length; i++) { P.push(a[i]); N.push(n[i]); } for (let i = 0; i < a.length / 3; i++) C.push(c.r, c.g, c.b);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
  return g;
}
const redraw = []; // 글꼴이 늦게 와도 무대를 먼저 보여 주고, 도착하면 글자만 다시 그린다
const canvasTex = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; redraw.push(() => { const g = c.getContext('2d'); g.reset?.(); draw(g, w, h); t.needsUpdate = true; }); return t; };

function goatParts() {
  const S = new THREE.SphereGeometry(1, 20, 14), cy = (a, b, h) => new THREE.CylinderGeometry(a, b, h, 10), W = '#f6efe0', D = '#8a7460', K = '#3a2c24';
  const body = [[S, W, [0, 0.74, 0], [0, 0, 0.04], [0.46, 0.3, 0.27]], [S, W, [0.27, 0.8, 0], [0, 0, 0], [0.25, 0.27, 0.23]], [S, D, [-0.17, 0.84, 0.06], [0, 0, 0], [0.26, 0.21, 0.24]], [cy(0.12, 0.17, 0.44), W, [0.42, 1.0, 0], [0, 0, -0.5]], [S, W, [-0.46, 0.96, 0], [0, 0, 0.7], [0.07, 0.14, 0.05]]];
  for (const [x, z] of [[0.28, 0.13], [0.28, -0.13], [-0.27, 0.14], [-0.27, -0.14]]) body.push([cy(0.065, 0.05, 0.5), W, [x, 0.32, z]], [cy(0.06, 0.07, 0.12), K, [x, 0.06, z]]);
  const head = [[S, W, [0.08, 0, 0], [0, 0, -0.35], [0.21, 0.145, 0.135]], [S, '#e9b9a2', [0.24, -0.07, 0], [0, 0, -0.35], [0.1, 0.085, 0.09]], [S, D, [0.06, 0.09, 0], [0, 0, -0.3], [0.14, 0.07, 0.1]], [new THREE.ConeGeometry(0.05, 0.2, 8), '#d9c8ac', [0.17, -0.22, 0], [Math.PI, 0, 0]]];
  for (const s of [1, -1]) {
    head.push([S, W, [-0.03, 0.02, s * 0.2], [s * 0.35, 0, -0.2], [0.06, 0.045, 0.15]], [S, '#fffbe8', [0.13, 0.055, s * 0.105], [0, 0, 0], 0.045], [S, '#1d1510', [0.155, 0.055, s * 0.125], [0, 0, 0], [0.026, 0.03, 0.026]], [S, '#7a4a3c', [0.32, -0.06, s * 0.035], [0, 0, 0], 0.014]);
    head.push([new THREE.TorusGeometry(0.17, 0.032, 8, 14, 2.0), '#a98f6a', [-0.12, 0.09, s * 0.075], [0, 0, 0.35]]);
  }
  // 나비넥타이와 춤출 때 쓰는 색안경
  for (const s of [1, -1]) body.push([new THREE.ConeGeometry(0.075, 0.13, 4), '#c3161c', [0.565, 0.83, s * 0.07], [s * Math.PI / 2, 0, 0]]); body.push([S, '#ffcf4a', [0.575, 0.83, 0], [0, 0, 0], 0.035]);
  const shades = []; for (const s of [1, -1]) shades.push([new THREE.BoxGeometry(0.17, 0.1, 0.02), '#0c0a10', [0.12, 0.062, s * 0.155], [0, s * 0.25, -0.2]], [new THREE.BoxGeometry(0.02, 0.1, 0.13), '#0c0a10', [0.205, 0.055, s * 0.095], [0, 0, -0.2]]); shades.push([new THREE.BoxGeometry(0.02, 0.03, 0.12), '#ffcf4a', [0.215, 0.08, 0], [0, 0, 0]]);
  return { body, head, shades };
}
function makeStage() {
  const canvas = $('#cv');
  const R = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap; R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.05;
  const scene = new THREE.Scene(); scene.background = new THREE.Color('#1d0906'); scene.fog = new THREE.Fog('#1d0906', 26, 46);
  const pm = new THREE.PMREMGenerator(R); scene.environment = pm.fromScene(new THREE.RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.28;
  const cam = new THREE.PerspectiveCamera(36, 1, 0.1, 100);
  const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.55, ...o });
  const add = (geo, mat, p = [0, 0, 0], parent = scene, sh = true) => { const m = new THREE.Mesh(geo, mat); m.position.set(...p); m.castShadow = sh; m.receiveShadow = true; parent.add(m); return m; };

  /* 빛 */
  scene.add(new THREE.HemisphereLight('#ffe0b0', '#3a1208', 0.75));
  const key = new THREE.DirectionalLight('#fff0d2', 1.7); key.position.set(4, 11, 13); key.target.position.set(0, 1.5, 0); key.castShadow = true; key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, { left: -9, right: 9, top: 11, bottom: -4, near: 1, far: 40 }); key.shadow.bias = -0.0004; key.shadow.normalBias = 0.03; scene.add(key, key.target);
  const spot = new THREE.SpotLight('#fff3cc', 0, 26, 0.19, 0.45, 1.2); spot.position.set(0, 9, 10); scene.add(spot, spot.target);

  /* 바닥 */
  const floorT = canvasTex(1024, 1024, (x, w) => {
    x.fillStyle = '#5c2014'; x.fillRect(0, 0, w, w); const cols = [COL.brown, COL.orange, COL.mustard, COL.cream, COL.teal, COL.brown];
    cols.forEach((c, i) => { x.fillStyle = c; x.beginPath(); x.arc(w / 2, w / 2, w * (0.49 - i * 0.045), 0, 7); x.fill(); });
    x.fillStyle = '#6d2917'; x.beginPath(); x.arc(w / 2, w / 2, w * 0.24, 0, 7); x.fill();
    for (let i = 0; i < 24; i++) { x.fillStyle = i % 2 ? 'rgba(242,165,30,.28)' : 'rgba(0,0,0,.12)'; x.beginPath(); x.moveTo(w / 2, w / 2); x.arc(w / 2, w / 2, w * 0.24, (i * Math.PI) / 12, ((i + 1) * Math.PI) / 12); x.fill(); }
  });
  const base = add(new THREE.PlaneGeometry(70, 50), std('#34100a', { roughness: 0.35 }), [0, -0.3, 6], scene, false); base.rotation.x = -Math.PI / 2;
  const disc = add(new THREE.CylinderGeometry(6.6, 6.8, 0.3, 80), [std('#c77a1b', { roughness: 0.3, metalness: 0.5 }), std('#fff', { map: floorT, roughness: 0.28 }), std('#000')], [0, -0.15, 1.6]);
  disc.rotation.y = Math.PI / 2;

  /* 전구 */
  const bulbs = [], bulbGeo = new THREE.SphereGeometry(0.062, 10, 8), dummy = new THREE.Object3D(), tmpC = new THREE.Color();
  function bulbRow(points, parent, phase = 0) { const m = new THREE.InstancedMesh(bulbGeo, new THREE.MeshBasicMaterial(), points.length); points.forEach((p, i) => { dummy.position.set(...p); dummy.scale.setScalar(p[3] || 1); dummy.rotation.set(0, 0, 0); dummy.updateMatrix(); m.setMatrixAt(i, dummy.matrix); m.setColorAt(i, tmpC.set('#fff')); }); parent.add(m); const o = { m, n: points.length, hot: 0, want: 0, phase }; bulbs.push(o); return o; }

  /* 세 문 무대 */
  const trio = new THREE.Group(); scene.add(trio);
  const WW = 40, WH = 20;
  const wallT = canvasTex(2048, 1024, (x, w, h) => {
    const X = (v) => (v / WW + 0.5) * w, Y = (v) => h - (v / WH) * h, k = w / WW;
    x.fillStyle = '#7d2a17'; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 40; i++) { x.fillStyle = i % 2 ? '#8f3419' : '#6c2213'; x.beginPath(); x.moveTo(X(0), Y(1.5)); x.arc(X(0), Y(1.5), w, (i * Math.PI) / 20, ((i + 1) * Math.PI) / 20); x.fill(); }
    // 무지개 아치
    [[COL.brown, 5.1], [COL.orange, 4.85], [COL.mustard, 4.5], [COL.cream, 4.15], [COL.teal, 3.85], [COL.brown, 3.5], ['#a03c1a', 3.36]].forEach(([c, r]) => { x.fillStyle = c; x.beginPath(); x.arc(X(0), Y(2.05), r * k, Math.PI, 0); x.rect(X(-r), Y(2.05), r * 2 * k, 3 * k); x.fill(); });
  });
  wallT.wrapS = wallT.wrapT = THREE.RepeatWrapping; wallT.repeat.set(1 / WW, 1 / WH); wallT.offset.set(0.5, 0);
  const wall = new THREE.Shape(); wall.moveTo(-WW / 2, 0); wall.lineTo(WW / 2, 0); wall.lineTo(WW / 2, WH); wall.lineTo(-WW / 2, WH);
  for (let i = -1; i <= 1; i++) { const p = new THREE.Path(), a = i * SP - DW / 2, b = a + DW; p.moveTo(a, 0); p.lineTo(a, DH); p.lineTo(b, DH); p.lineTo(b, 0); wall.holes.push(p); }
  add(new THREE.ShapeGeometry(wall), std('#fff', { map: wallT, roughness: 0.8 }), [0, 0, 0], trio);
  const goatG = goatParts(), goatMat = std('#fff', { vertexColors: true, roughness: 0.85 }), bodyGeo = merge(goatG.body), headGeo = merge(goatG.head);
  const shadeGeo = merge(goatG.shades), shadeMat = std('#fff', { vertexColors: true, roughness: 0.15, metalness: 0.3 });
  /** 뒷발을 축으로 일어설 수 있게 rig 안에 넣는다 */
  function makeGoat() { const g = new THREE.Group(), rig = new THREE.Group(), inn = new THREE.Group(); rig.position.x = -0.27; inn.position.x = 0.27; g.add(rig); rig.add(inn); add(bodyGeo, goatMat, [0, 0, 0], inn); const h = add(headGeo, goatMat, [0.56, 1.24, 0], inn), sh = add(shadeGeo, shadeMat, [0, 0, 0], h, false); sh.visible = false; Object.assign(g.userData, { head: h, rig, shades: sh }); return g; }

  const doorCols = [COL.orange, COL.mustard, COL.teal], doors = [];
  for (let i = 0; i < 3; i++) {
    const g = new THREE.Group(); g.position.x = (i - 1) * SP; trio.add(g);
    const fr = std('#fbe0a0', { metalness: 0.7, roughness: 0.28 });
    for (const [w, h, x, y] of [[0.14, DH + 0.14, -DW / 2 - 0.03, DH / 2 + 0.03], [0.14, DH + 0.14, DW / 2 + 0.03, DH / 2 + 0.03], [DW + 0.2, 0.14, 0, DH + 0.05]]) add(new THREE.RoundedBoxGeometry(w, h, 0.3, 3, 0.04), fr, [x, y, 0.06], g);
    const room = add(new THREE.BoxGeometry(DW + 0.6, DH + 0.5, 4), std(i === 1 ? '#8a3a6b' : '#7a3a1c', { side: THREE.BackSide, roughness: 0.9 }), [0, (DH + 0.5) / 2 - 0.02, -2.02], g, false); room.castShadow = false;
    const lamp = new THREE.PointLight('#ffd89a', 0, 7, 1.6); lamp.position.set(0, 2.7, -0.9); g.add(lamp);
    const hinge = new THREE.Group(); hinge.position.set(-DW / 2, 0, 0.04); g.add(hinge);
    const face = canvasTex(400, 710, (x, w, h) => {
      x.fillStyle = doorCols[i]; x.fillRect(0, 0, w, h); x.fillStyle = 'rgba(255,240,200,.16)'; for (let k = -10; k < 12; k++) { x.beginPath(); x.moveTo(k * 60, h); x.lineTo(k * 60 + 30, h); x.lineTo(k * 60 + 330, 0); x.lineTo(k * 60 + 300, 0); x.fill(); }
      x.strokeStyle = COL.cream; x.lineWidth = 9; x.strokeRect(24, 24, w - 48, h - 48);
      x.fillStyle = COL.cream; x.beginPath(); x.arc(w / 2, h * 0.36, 122, 0, 7); x.fill(); x.fillStyle = COL.brown; x.font = '210px "Bagel Fat One", sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(i + 1, w / 2, h * 0.36 + 10);
    });
    const plain = std(doorCols[i], { roughness: 0.4 }), panel = add(new THREE.BoxGeometry(DW, DH, 0.1), [plain, plain, plain, plain, std('#fff', { map: face, roughness: 0.4 }), plain], [DW / 2, DH / 2, 0], hinge);
    panel.userData.door = i; add(new THREE.SphereGeometry(0.085, 18, 12), fr, [DW - 0.17, 1.28, 0.12], hinge);
    const pts = []; for (let k = 0; k <= 9; k++) pts.push([-DW / 2 - 0.17, 0.15 + k * 0.34, 0.24]); for (let k = 1; k < 7; k++) pts.push([-DW / 2 - 0.17 + (k * (DW + 0.34)) / 7, DH + 0.2, 0.24]); for (let k = 9; k >= 0; k--) pts.push([DW / 2 + 0.17, 0.15 + k * 0.34, 0.24]);
    const goat = makeGoat(); goat.position.set(0.05, 0, -1.25); goat.rotation.y = -1.05; goat.scale.setScalar(1.18); trio.add(goat);
    doors.push({ g, hinge, panel, lamp, goat, row: bulbRow(pts, g, i * 5), a: 0, want: 0, v: 0, shake: 0, act: { mode: 'in', t: 0 }, hop: 0, hopT: 9, sq: 0, rear: 0, size: 1.18 });
  }

  /* 간판 */
  const signT = canvasTex(1024, 300, (x, w, h) => { x.fillStyle = '#3a120a'; x.fillRect(0, 0, w, h); x.font = '178px "Bagel Fat One", sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round'; x.lineWidth = 30; x.strokeStyle = COL.orange; x.strokeText('문 뒤에 무엇이', w / 2, h / 2 + 10, w - 90); x.fillStyle = '#fff3cf'; x.fillText('문 뒤에 무엇이', w / 2, h / 2 + 10, w - 90); });
  const sign = new THREE.Group(); scene.add(sign);
  add(new THREE.RoundedBoxGeometry(5.3, 1.7, 0.3, 4, 0.14), std('#fbe0a0', { metalness: 0.7, roughness: 0.3 }), [0, 0, 0], sign);
  add(new THREE.PlaneGeometry(4.86, 1.36), new THREE.MeshBasicMaterial({ map: signT }), [0, 0, 0.16], sign, false);
  { const p = []; for (let k = 0; k <= 20; k++) p.push([-2.54 + k * 0.254, 0.77, 0.18, 0.8], [2.54 - k * 0.254, -0.77, 0.18, 0.8]); for (let k = 1; k < 6; k++) p.push([-2.56, -0.77 + k * 0.257, 0.18, 0.8], [2.56, 0.77 - k * 0.257, 0.18, 0.8]); bulbRow(p, sign); }

  /* 자동차 */
  const car = new THREE.Group(); {
    const paint = new THREE.MeshPhysicalMaterial({ color: '#c3161c', roughness: 0.28, clearcoat: 1, clearcoatRoughness: 0.08, metalness: 0.15 }), chrome = std('#f2eee4', { metalness: 1, roughness: 0.14 }), rub = std('#15110f', { roughness: 0.9 }), glass = std('#12262b', { roughness: 0.08, metalness: 0.5 });
    const ext = (pts, w, mat, y = 0) => { const s = new THREE.Shape(); pts.forEach(([a, b], i) => (i ? s.lineTo(a, b) : s.moveTo(a, b))); const g = new THREE.ExtrudeGeometry(s, { depth: w - 0.12, bevelSize: 0.06, bevelThickness: 0.06, bevelSegments: 4, curveSegments: 8 }); g.translate(0, y, -(w - 0.12) / 2); return add(g, mat, [0, 0, 0], car); };
    ext([[-1.35, 0.3], [1.38, 0.3], [1.44, 0.52], [1.36, 0.68], [0.42, 0.76], [-0.95, 0.8], [-1.4, 0.74], [-1.45, 0.5]], 1.24, paint);
    ext([[-1.12, 0.78], [0.42, 0.74], [0.02, 1.14], [-0.6, 1.17]], 1.02, glass); ext([[-0.68, 1.15], [-0.02, 1.13], [-0.06, 1.17], [-0.6, 1.2]], 0.98, paint);
    for (const z of [0.2, -0.2]) { const s = add(new THREE.BoxGeometry(1.0, 0.012, 0.16), std('#fff4d8'), [0.9, 0.78, z], car, false); s.rotation.z = -0.083; }
    add(new THREE.RoundedBoxGeometry(0.12, 0.13, 1.36, 3, 0.05), chrome, [1.5, 0.36, 0], car); add(new THREE.RoundedBoxGeometry(0.12, 0.13, 1.36, 3, 0.05), chrome, [-1.5, 0.4, 0], car); add(new THREE.BoxGeometry(0.05, 0.16, 0.66), rub, [1.47, 0.57, 0], car);
    for (const z of [0.47, -0.47]) { const h = add(new THREE.SphereGeometry(0.105, 18, 12), new THREE.MeshBasicMaterial({ color: '#fff6cc' }), [1.45, 0.58, z], car, false); h.scale.x = 0.5; const ring = add(new THREE.TorusGeometry(0.115, 0.022, 8, 24), chrome, [1.49, 0.58, z], car); ring.rotation.y = Math.PI / 2; }
    for (const [x, z] of [[0.86, 0.6], [0.86, -0.6], [-0.88, 0.6], [-0.88, -0.6]]) { const w = add(new THREE.CylinderGeometry(0.27, 0.27, 0.2, 26), rub, [x, 0.27, z], car); w.rotation.x = Math.PI / 2; const c = add(new THREE.CylinderGeometry(0.15, 0.17, 0.215, 18), chrome, [x, 0.27, z], car); c.rotation.x = Math.PI / 2; }
  }
  scene.add(car);
  const glowT = canvasTex(64, 64, (x, w) => { const g = x.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); g.addColorStop(0, '#fff'); g.addColorStop(0.35, 'rgba(255,255,255,.5)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.clearRect(0, 0, w, w); x.fillStyle = g; x.fillRect(0, 0, w, w); });
  const lampMat = new THREE.SpriteMaterial({ map: glowT, color: '#ffe9a8', blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0 }); for (const z of [0.47, -0.47]) { const s = new THREE.Sprite(lampMat); s.position.set(1.62, 0.6, z); s.scale.setScalar(0.95); car.add(s); }
  /* 거울 공: 결과가 나오면 내려와 벽과 바닥에 색점을 뿌린다 */
  const ball = new THREE.Group(); scene.add(ball); { const g = new THREE.IcosahedronGeometry(0.5, 3); add(g, new THREE.MeshStandardMaterial({ color: '#f4f0ff', metalness: 1, roughness: 0.18, flatShading: true, envMapIntensity: 5 }), [0, 0, 0], ball); add(new THREE.CylinderGeometry(0.012, 0.012, 8, 6), std('#d8b46a', { metalness: 0.8 }), [0, 4.4, 0], ball, false); }
  const DN = 72, dots = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: glowT, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false }), DN); dots.frustumCulled = false; dots.visible = false; scene.add(dots); { const c = ['#ff4f8a', '#ffd04a', '#3fd6ff', '#7dff8a', '#c08bff', '#ff8a3d']; for (let i = 0; i < DN; i++) dots.setColorAt(i, tmpC.set(c[i % 6]).multiplyScalar(0.8)); }
  const dotDir = Array.from({ length: DN }, (_, i) => { const y = 1 - (i + 0.5) / DN * 1.75, r = Math.sqrt(Math.max(0, 1 - y * y)), a = i * 2.39996; return [Math.cos(a) * r, y - 0.1, Math.sin(a) * r]; });

  /* 백 개의 문 */
  const cent = new THREE.Group(); scene.add(cent); cent.visible = false;
  const CW = 0.66, CH = 0.74, small = [], X = (i) => ((i % 10) - 4.5) * CW, Y = (i) => (9.5 - Math.floor(i / 10)) * CH + 0.12;
  {
    add(new THREE.PlaneGeometry(WW, WH), std('#fff', { map: canvasTex(1024, 512, (x, w, h) => { for (let i = 0; i < 40; i++) { x.fillStyle = i % 2 ? '#8f3419' : '#6c2213'; x.beginPath(); x.moveTo(w / 2, h * 0.8); x.arc(w / 2, h * 0.8, w, (i * Math.PI) / 20, ((i + 1) * Math.PI) / 20); x.fill(); } }), roughness: 0.8 }), [0, WH / 2, -1.2], cent, false);
    const gold = std('#fbe0a0', { metalness: 0.7, roughness: 0.3 }), W = CW * 10, H = CH * 10;
    for (const [w, h, x, y] of [[0.3, H + 0.5, -W / 2 - 0.13, H / 2 + 0.12], [0.3, H + 0.5, W / 2 + 0.13, H / 2 + 0.12], [W + 0.56, 0.3, 0, H + 0.26]]) add(new THREE.RoundedBoxGeometry(w, h, 0.8, 4, 0.08), gold, [x, y, -0.2], cent);
    add(new THREE.PlaneGeometry(W, H), std('#4b1a30', { roughness: 1 }), [0, H / 2 + 0.12, -0.72], cent, false);
    const lat = []; for (let i = 0; i <= 10; i++) lat.push([new THREE.BoxGeometry(0.07, H, 0.72), '#d8892a', [-W / 2 + i * CW, H / 2 + 0.12, -0.36]], [new THREE.BoxGeometry(W, 0.07, 0.72), '#d8892a', [0, 0.12 + i * CH, -0.36]]);
    add(merge(lat), std('#fff', { vertexColors: true }), [0, 0, 0], cent);
    const atlas = canvasTex(1280, 1440, (x, w, h) => { for (let i = 0; i < 100; i++) { const cx = (i % 10) * 128, cy = Math.floor(i / 10) * 144, d = (Math.floor(i / 10) + (i % 10)) % 3; x.fillStyle = [COL.orange, COL.mustard, COL.teal][d]; x.fillRect(cx, cy, 128, 144); x.strokeStyle = 'rgba(255,240,205,.8)'; x.lineWidth = 4; x.strokeRect(cx + 9, cy + 9, 110, 126); x.fillStyle = d === 1 ? COL.brown : '#fff3cf'; x.font = '60px "Bagel Fat One", sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(i + 1, cx + 64, cy + 76); } });
    const mat = std('#fff', { map: atlas, roughness: 0.45 });
    for (let i = 0; i < 100; i++) {
      const g = new THREE.BoxGeometry(CW - 0.07, CH - 0.07, 0.05), uv = g.attributes.uv; for (let k = 0; k < uv.count; k++) uv.setXY(k, ((i % 10) + uv.getX(k)) / 10, 1 - (Math.floor(i / 10) + 1 - uv.getY(k)) / 10); g.translate((CW - 0.07) / 2, 0, 0);
      const m = add(g, mat, [X(i) - (CW - 0.07) / 2, Y(i), -0.03], cent); m.userData.door = i; small.push({ m, a: 0, want: 0, v: 0 });
    }
    const p = []; for (let k = 0; k <= 22; k++) p.push([-W / 2 - 0.13, 0.2 + k * 0.336, 0.24], [W / 2 + 0.13, 0.2 + k * 0.336, 0.24]); for (let k = 1; k < 20; k++) p.push([-W / 2 + (k * W) / 20, H + 0.26, 0.24]); bulbRow(p, cent);
  }
  const gi = goatG.body.concat(goatG.head.map(([g, c, p = [0, 0, 0], r, s]) => [g, c, [p[0] + 0.56, p[1] + 1.24, p[2]], r, s]));
  const herd = new THREE.InstancedMesh(merge(gi), goatMat, 100); herd.frustumCulled = false; cent.add(herd);

  /* 막 */
  const curt = (s) => { const g = new THREE.PlaneGeometry(5, 18, 90, 1), a = g.attributes.position; for (let i = 0; i < a.count; i++) a.setZ(i, Math.sin(a.getX(i) * 7.5) * 0.24 + Math.sin(a.getX(i) * 17) * 0.05); g.computeVertexNormals(); const m = add(g, std('#8c1520', { roughness: 0.75, side: THREE.DoubleSide }), [s * 7.6, 8.7, 2.2]); return m; };
  const cL = curt(-1), cR = curt(1);
  /* 방청석 */
  const headG = merge([[new THREE.SphereGeometry(0.42, 14, 12), '#180705', [0, 0.5, 0]], [new THREE.SphereGeometry(0.75, 14, 10), '#120504', [0, -0.45, 0], [0, 0, 0], [1, 0.8, 0.6]]]), ppl = new THREE.InstancedMesh(headG, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }), 34); ppl.frustumCulled = false; scene.add(ppl);
  const pr = rng(3), seats = Array.from({ length: 34 }, (_, i) => ({ x: ((i % 17) - 8) * 1.5 + (i > 16 ? 0.75 : 0) + pr() * 0.3, z: i > 16 ? 9.6 : 8.2, s: 0.8 + pr() * 0.25, p: pr() * 6 }));
  /* 색종이 */
  const CN = 260, conf = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.12, 0.17), new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.5 }), CN); conf.frustumCulled = false; conf.visible = false; scene.add(conf);
  const bits = Array.from({ length: CN }, (_, i) => { conf.setColorAt(i, tmpC.set([COL.mustard, COL.orange, COL.cream, COL.teal, '#d9455f'][i % 5])); return { p: new THREE.Vector3(), v: new THREE.Vector3(), r: Math.random() * 6, w: 2 + Math.random() * 6 }; });

  /* 후처리 */
  const comp = new THREE.EffectComposer(R, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 }));
  comp.addPass(new THREE.RenderPass(scene, cam)); const bloom = new THREE.UnrealBloomPass(new THREE.Vector2(4, 4), 0.3, 0.5, 1.15); comp.addPass(bloom); comp.addPass(new THREE.OutputPass());
  let vw = 1, vh = 1;
  const base0 = { pos: new THREE.Vector3(), at: new THREE.Vector3() }, look = new THREE.Vector3(0, 2, 0), wantP = new THREE.Vector3(), wantL = new THREE.Vector3(); let zoom = 0, zoomTo = 0, zx = 0, signY = 5;
  function frame() {
    const as = vw / vh, t = Math.tan((cam.fov * Math.PI) / 360), port = as < 0.8, big = G.n === 100;
    const halfW = big ? 3.75 : port ? 3.3 : 5.6, halfH = big ? (port ? 5 : 5.7) : port ? 4.6 : 4.3;
    const d = Math.max(halfW / (t * as), halfH / t);
    const midY = big ? (port ? 2.7 : 2.75) : port ? 1.75 : 1.75;
    base0.at.set(0, midY, 0); base0.pos.set(0, midY + (port ? 1.6 : 1.1), d);
    const low = port && as > 0.53; signY = low ? 4.5 : port ? 5.15 : 4.85; sign.position.set(0, signY, 0.3); sign.scale.setScalar(low ? 0.6 : port ? 0.92 : 0.66); sign.visible = !big;
    cL.position.x = -(port ? 5.4 : 8.2); cR.position.x = -cL.position.x; key.position.x = 4;
    scene.fog.near = d + 6; scene.fog.far = d + 26;
  }
  const view = fitCanvas(canvas, { maxDpr: 1.75, adapt: true, onResize: (w, h, dpr) => { vw = w; vh = h; R.setPixelRatio(dpr); R.setSize(w, h, false); comp.setPixelRatio(dpr); comp.setSize(w, h); cam.aspect = w / h; cam.updateProjectionMatrix(); frame(); } });
  void view;

  const carS = { z: 0, turn: 0, on: false, away: false, bounce: 0 };
  let party = 0, jump = 0, first = true, disco = 0, discoTo = 0, punch = 0, drumT = 0, drumN = 1, tease = 1.6, star = -1, poke = 0;
  const pxOf = (x, y, z) => { v3.set(x, y, z).project(cam); return [((v3.x + 1) / 2) * vw, ((1 - v3.y) / 2) * vh]; };
  /** 염소가 펄쩍 뛰어 자리를 옮긴다 */
  function leap(d, to, o = {}) { const g = d.goat; d.act = { mode: 'leap', t: 0, dur: 0.62, h: 1.3, spin: 1, then: 'idle', face: -1.05, size: 1.18, ...o, from: g.position.clone(), to, f0: g.rotation.y }; }
  const puff = (x, y, z, n = 10) => { const [a, b] = pxOf(x, y, z); fx.burst(a, b, { kind: 'dust', colors: ['#ffe2ac', '#fff4dc'], n }); };
  const api = {
    reset(changed) {
      trio.visible = G.n === 3; cent.visible = G.n === 100; party = 0; jump = 0; zoomTo = 0; carS.on = false; carS.t = 0; conf.visible = false;
      doors.forEach((d, i) => { d.want = 0; d.goat.visible = i !== G.car; d.act = { mode: 'in', t: 0 }; d.rear = 0; d.size = 1.18; d.goat.userData.shades.visible = false; d.row.want = 0; }); api.car = G.car; small.forEach((s) => { s.want = 0; });
      api.placed = false; discoTo = 0; star = -1; carS.away = false; band.on = 0; frame(); if (changed || first) { zoom = 0; cam.position.copy(base0.pos); look.copy(base0.at); } first = false;
      $('#tag-me').hidden = $('#tag-other').hidden = true;
    },
    focus(i) { zx = G.n === 3 ? (i - 1) * SP : X(i) * 0.5; zoomTo = 1; api.lit = i; punch = 0.5; doors.forEach((d, k) => { d.row.want = k === i ? 1 : 0; }); if (G.n === 3) { doors[i].shake = 1; } else small[i].v = 3; const [a, b] = G.n === 3 ? pxOf((i - 1) * SP, 1.7, 0.2) : pxOf(X(i), Y(i), 0.2); fx.ring(a, b, { color: '#ffd25e', r: 130 }); fx.burst(a, b, { kind: 'star', colors: ['#ffd25e', '#fff3cf', '#ff8a3d'], n: 16 }); },
    /** 북소리 동안 남은 문이 모두 똑같이 덜컹거린다. 답을 알려 주지 않는다 */
    drum(s) { drumT = drumN = s * (T.fast ? 0.25 : 1); },
    offer(o) { zoomTo = 0; if (G.n === 3) { doors[o].row.want = 1; doors[G.picked].row.want = 1; } api.lit = -1; },
    open(i) {
      drumT = 0; if (G.n !== 3) { small[i].want = 1.45; return; } const d = doors[i]; d.want = 1.95; d.v = 5; punch = 1; const x = (i - 1) * SP, [a, b] = pxOf(x, 1.5, 0.3); fx.ring(a, b, { color: '#fff3cf', r: 170, w: 8 });
      if (i !== G.car) setTimeout(() => { if (d.want && d.act.mode === 'in') leap(d, new THREE.Vector3(vw < vh ? clamp(x, -1.6, 1.6) : x, 0, 1.0), { size: 1.25 }); }, T.fast ? 60 : 240);
    },
    /** 두 문이 다 열린 뒤: 이기면 염소들이 자동차 곁에서 춤추고, 지면 염소가 자동차를 몰고 간다 */
    finale(win, last, other) {
      discoTo = 1; api.lit = -1; if (audio.ctx) setTimeout(() => { if (G.phase === 'done') play(win ? 'win' : 'goat'); }, win ? 200 : 100); if (G.n !== 3) { if (!win) star = last; return; }
      const gs = doors.filter((d, i) => i !== G.car); if (win) { leap(gs.find((d) => d.act.mode !== 'in') || gs[0], new THREE.Vector3(0, 1.3, 2.3), { dur: 0.85, h: 2, then: 'roof', size: 1.0 }); setTimeout(() => { const d = doors[other]; if (G.phase === 'done' && d.want) leap(d, new THREE.Vector3((other - 1) * SP * 0.75, 0, vw < vh ? 1.6 : 2.6), { then: 'dance', size: 1.25 }); }, 650); }
      else { doors[last].act.mode = 'dance'; carS.away = true; carS.t = 0; sfx.honk(); const d = gs.find((q) => q !== doors[last]); if (d) leap(d, new THREE.Vector3((G.car - 1) * SP, 1.3, 1), { dur: 0.7, h: 2, then: 'roof', size: 1.0 }); }
    },
    win(i) { party = 1; jump = 1; discoTo = 1; sfx.honk(); fx.cheer({ kind: 'paper', colors: ['#ffd25e', '#ff8a3d', '#fff3cf', '#7fd0c4', '#ff5f86'] }); carS.on = true; carS.t = 0; zoomTo = 0.4; void i; conf.visible = true; bits.forEach((b) => { b.p.set((Math.random() - 0.5) * 9, 7.5 + Math.random() * 6, Math.random() * 4 + 0.4); b.v.set((Math.random() - 0.5) * 1.4, -1 - Math.random(), (Math.random() - 0.5)); }); if (reduced()) conf.visible = false; },
    lose(i) { zoomTo = 0.45; discoTo = 1; jump = 0.6; api.lit = -1; if (G.n !== 3) { star = i; return; } const d = doors[i]; d.goat.userData.shades.visible = true; setTimeout(() => { if (d.want) leap(d, new THREE.Vector3((i - 1) * SP * 0.45, 0, vw < vh ? 1.7 : 2.6), { dur: 0.85, h: 2.1, spin: 2, then: 'dance', size: vw < vh ? 1.45 : 1.6 }); }, T.fast ? 60 : 260); }
  };
  const ray = new THREE.Raycaster(), ptr = new THREE.Vector2(); let hover = -1, starT = 0;
  function hit(e) { ptr.set((e.clientX / vw) * 2 - 1, 1 - (e.clientY / vh) * 2); ray.setFromCamera(ptr, cam); const h = ray.intersectObjects(G.n === 3 ? doors.map((d) => d.panel) : small.map((s) => s.m), false)[0]; return h ? h.object.userData.door : -1; }
  canvas.addEventListener('pointermove', (e) => { hover = e.pointerType === 'mouse' && G.phase === 'pick' ? hit(e) : -1; });
  /** 염소를 톡 치면 울며 뛰고, 자동차를 치면 경적이 울린다 */
  function prod(e) {
    if (G.n === 3) for (const d of doors) { if (!d.goat.visible || d.act.mode === 'in' || d.act.mode === 'leap') continue; const p = d.goat.position, [a, b] = pxOf(p.x, p.y + 0.85, p.z), [, c] = pxOf(p.x, p.y, p.z); if (Math.hypot(e.clientX - a, e.clientY - b) > Math.max(34, Math.abs(c - b) * 1.15)) continue; d.hopT = 0; poke++; const n = [0, 2, 4, 7, 9, 12, 14, 16][poke % 8]; sfx.bleat(hz(60 + n), 0, 0.5, 0.32); haptic(12); fx.pop(a, b - 60, '매애', { color: '#fff3cf' }); return true; }
    if (car.visible && (carS.on || carS.away)) { const [a, b] = pxOf(car.position.x, car.position.y + 0.6, car.position.z), [c] = pxOf(car.position.x + 1.4, car.position.y + 0.6, car.position.z); if (Math.hypot(e.clientX - a, e.clientY - b) < Math.max(44, Math.abs(c - a))) { carS.bounce = 1; sfx.honk(); fx.ring(a, b, { color: '#ffd25e', r: 110 }); return true; } }
    return false;
  }
  canvas.addEventListener('pointerdown', (e) => { audio.ensure(); const i = hit(e); if (G.phase !== 'pick' && prod(e)) return; if (i < 0) { const p = clamp(e.clientX / vw * 2 - 1, -1, 1); jump = Math.max(jump, 0.35); audio.noise({ dur: 0.05, freq: 1500, q: 1, gain: 0.12, pan: p, send: 0.3 }); fx.burst(e.clientX, e.clientY, { kind: 'star', colors: ['#ffd25e', '#fff3cf'], n: 7 }); return; } if (G.n === 3 && (G.phase === 'busy' || G.phase === 'done') && doors[i].want === 0) { doors[i].shake = 1; sfx.knock((i - 1) * 0.5); } if (G.phase === 'pick') pick(i); else if (G.phase === 'decide' && (i === G.picked || i === G.other)) decide(i === G.other); });

  const spring = (o, dt) => { o.v += ((o.want - o.a) * 34 - o.v * 7.5) * dt; o.a = Math.max(0, o.a + o.v * dt); };
  const v3 = new THREE.Vector3();
  const tag = (el, i, on) => { el.hidden = !on; if (!on) return; v3.set(G.n === 3 ? (i - 1) * SP : X(i), G.n === 3 ? DH + 0.42 : Y(i) + CH * 0.5, 0.4).project(cam); const w = el.offsetWidth, x = clamp(((v3.x + 1) / 2) * vw, w / 2 + 6, vw - w / 2 - 6); el.style.transform = `translate(${x}px, ${Math.max(((1 - v3.y) / 2) * vh - 10, el.offsetHeight + (vw < 760 ? 112 : 8))}px) translate(-50%, -100%)`; };
  loop({
    hz: 120,
    step(dt) { doors.forEach((d) => spring(d, dt)); small.forEach((d) => spring(d, dt)); },
    render(_, dt, t) {
      const still = reduced();
      // 문·염소
      music(); beatT += dt; const bt = band.on && audio.ctx ? (band.next - audio.now > 0 ? band.step / 2 - (band.next - audio.now) / BEAT : beatT / BEAT) : beatT / BEAT, bounce = Math.abs(Math.sin(bt * Math.PI));
      if (G.phase === 'pick' && G.n === 3 && !still) { tease -= dt; if (tease < 0) { tease = 1.5 + Math.random() * 1.6; doors[Math.floor(Math.random() * 3)].shake = 0.7; } } // 아무 문이나 덜컹. 자동차 자리와 상관없다
      drumT = Math.max(0, drumT - dt); const roll = drumT > 0 ? 1 - drumT / drumN : 0;
      doors.forEach((d, i) => {
        d.shake = Math.max(0, d.shake - dt * 2.2); const rat = still || d.want ? 0 : (d.shake + (roll ? 0.25 + roll * 0.9 : 0)) * 0.03; d.g.position.x = (i - 1) * SP + Math.sin(t * 62 + i) * rat; d.g.rotation.z = Math.sin(t * 51 + i * 2) * rat * 0.35;
        d.hinge.rotation.y = -d.a + (hover === i && G.phase === 'pick' ? -0.07 : 0) - Math.max(0, Math.sin(t * 40 + i)) * rat * 1.4; d.lamp.intensity = clamp(d.a) * 11;
        const g = d.goat, u = g.userData, A = d.act; A.t += dt; d.hopT += dt; d.sq = Math.max(0, d.sq - dt * 4); let rear = 0, y = 0, face = -1.05, size = d.size;
        if (A.mode === 'in') { g.position.set((i - 1) * SP + 0.05, 0, -1.25); g.rotation.y = -1.05; }
        else if (A.mode === 'leap') { const k = clamp(A.t / A.dur), e2 = k * k * (3 - 2 * k); if (A.then === 'roof') A.to.copy(car.position).add(v3.set(0, 1.3 * car.scale.y, 0)); g.position.lerpVectors(A.from, A.to, e2); y = Math.sin(k * Math.PI) * (still ? 0 : A.h); g.rotation.y = lerp(A.f0, A.face, e2) + (still ? 0 : A.spin * Math.PI * 2 * e2); rear = Math.sin(k * Math.PI) * 0.7; d.size = lerp(d.size, A.size, 1 - Math.exp(-6 * dt)); if (k >= 1) { d.act = { mode: A.then, t: 0, at: A.to.clone() }; g.rotation.y = A.face; d.sq = 1; if (!still) puff(g.position.x, g.position.y, g.position.z + 0.2); audio.tone({ freq: 120, slideTo: 60, dur: 0.12, gain: 0.2 }); } }
        else { if (A.mode === 'roof') { g.position.copy(car.position).add(v3.set(0, 1.3 * car.scale.y, 0)); if (A.t > 0.1) u.shades.visible = true; } if (A.mode === 'idle') { face = -1.05 + Math.sin(t * 0.8 + i) * 0.25; } else { rear = still ? 0.6 : 0.95 + Math.sin(bt * Math.PI) * 0.16; y = still ? 0 : bounce * 0.24; face = -1.3 + (still ? 0 : Math.sin(bt * Math.PI / 2) * 0.55) + (Math.floor(bt / 8) % 2 && bt % 8 < 1 && !still ? (bt % 1) * Math.PI * 2 : 0); } g.rotation.y = lerp(g.rotation.y, face, 1 - Math.exp(-14 * dt)); if (Math.abs(g.rotation.y - face) > 3) g.rotation.y = face; }
        if (d.hopT < 0.6) { const k = d.hopT / 0.6; y += Math.sin(k * Math.PI) * 1.05; u.rig.rotation.x = 0; if (!still) g.rotation.y += dt * Math.PI * 2 / 0.6; }
        d.rear = lerp(d.rear, rear, 1 - Math.exp(-13 * dt)); u.rig.rotation.z = d.rear; const sq = 1 - d.sq * 0.22 * Math.cos(d.sq * 9); g.scale.set(d.size * (2 - sq), d.size * sq, d.size * (2 - sq)); g.position.y = (A.mode === 'roof' ? car.position.y + 1.3 * car.scale.y : A.mode === 'leap' ? g.position.y : 0) + y;
        u.head.rotation.z = Math.sin(t * 2.3 + i) * 0.09 - d.rear * 1.12 + Math.max(0, Math.sin(t * 5 + i)) * 0.05; u.head.rotation.y = d.rear > 0.4 ? Math.sin(bt * Math.PI) * 0.3 : Math.sin(t * 0.9 + i * 1.7) * 0.4;
      });
      small.forEach((s, i) => { s.m.rotation.y = s.a; s.m.position.z = -0.03 + (hover === i && G.phase === 'pick' ? 0.12 : 0) + (i === G.picked && G.n === 100 ? 0.14 : 0); });
      if (star >= 0) starT = Math.min(1, starT + dt / 0.9); else starT = 0;
      if (G.n === 100) for (let i = 0; i < 100; i++) { const pop = clamp(small[i].a / 0.9), jig = disco > 0.05 && !still ? Math.max(0, Math.sin(bt * Math.PI * 2 - (i % 10) * 0.5 - Math.floor(i / 10) * 0.35)) * 0.12 * disco : 0; dummy.rotation.order = 'YZX'; dummy.position.set(X(i) - 0.02, Y(i) - 0.33 + jig, -0.36 + pop * 0.12); dummy.rotation.set(0, -1.1 + Math.sin(t + i) * 0.15, 0); dummy.scale.setScalar(i === G.car || small[i].a < 0.02 ? 0.0001 : 0.4 * (0.6 + 0.4 * pop));
        if (i === star) { const k = 1 - (1 - starT) ** 3; dummy.position.set(lerp(X(i), 0, k), lerp(Y(i) - 0.33, 0.05, k) + Math.sin(starT * Math.PI) * 1.4 + (still ? 0 : bounce * 0.35 * k), lerp(-0.36, 3.4, k)); dummy.rotation.set(0, -1.3 + (1 - k) * 9 + Math.sin(bt * Math.PI / 2) * 0.5 * k, 0.5 * k); dummy.scale.setScalar(lerp(0.4, 1.8, k)); } dummy.updateMatrix(); herd.setMatrixAt(i, dummy.matrix); dummy.rotation.order = 'XYZ'; } herd.instanceMatrix.needsUpdate = true;
      // 자동차
      const big = G.n === 100; if (carS.on || carS.away) carS.t = (carS.t || 0) + dt; const k = clamp((carS.t || 0) / 1.5), e = 1 - (1 - k) ** 3;
      if (!big) { car.scale.setScalar(1.12); car.position.set((G.car - 1) * SP * (1 - e * (vw < vh ? 0.7 : 0.25)), 0, -2 + e * 4.3); car.rotation.y = -Math.PI / 2 + e * 0.75; car.visible = doors[G.car].a > 0.03; car.rotation.z = 0; if (carS.on && k >= 1 && !still) { const b = Math.max(0, Math.sin(bt * Math.PI)) * 0.13 * disco; car.position.y = b; car.rotation.z = Math.sin(bt * Math.PI) * 0.035 * disco; car.rotation.y += Math.sin(t * 0.7) * 0.18; }
        if (carS.away) { const q = carS.t, x0 = (G.car - 1) * SP, z1 = vw < vh ? 0.9 : 1.6; if (q < 0.9) { const s = q / 0.9, m = s * s * (3 - 2 * s); car.position.set(x0, 0, -2 + m * (z1 + 2)); car.rotation.y = -Math.PI / 2; } else if (still) { car.position.set(x0, 0, z1); } else { const L = vw < vh ? 5.6 : 9.5, w = q - 0.9, sp = 3.4, tr = x0 + Math.max(0, w - 0.35) * sp * Math.min(1, w * 0.8), span = L * 2, x = tr > L ? -L + ((tr - L) % span) : tr; car.position.set(x, Math.abs(Math.sin(q * 9)) * 0.03, z1); car.rotation.y = lerp(-Math.PI / 2, 0, clamp(w * 2.2)); } } }
      else { const s = lerp(0.19, 1.15, e); car.scale.setScalar(s); car.position.set(lerp(X(G.car), 0, e), lerp(Y(G.car) - 0.33, 0.02, e) + Math.sin(k * Math.PI) * 1.2, lerp(-0.4, 3, e)); car.rotation.y = -Math.PI / 2 + 0.55; car.visible = small[G.car].a > 0.03; }
      carS.bounce = Math.max(0, carS.bounce - dt * 1.7); if (carS.bounce > 0) { car.position.y += Math.abs(Math.sin(carS.bounce * 9)) * 0.3 * carS.bounce; car.rotation.z += Math.sin(carS.bounce * 14) * 0.08 * carS.bounce; } lampMat.opacity = damp(lampMat.opacity, carS.on || carS.away ? 0.75 + (carS.bounce > 0 ? 0.25 : 0) : 0, 6, dt);
      // 거울 공
      disco = damp(disco, still ? 0 : discoTo, discoTo ? 2.2 : 5, dt); const port = vw / vh < 0.8, by = (big ? (port ? 8.6 : 7.2) : port ? 4.35 : 3.9) + (1 - disco) * 5; ball.visible = dots.visible = disco > 0.02; sign.position.y = signY + (port ? disco * 5 : 0); ball.position.set(big ? 0 : port ? 0 : 3.9, by, 1.5); ball.scale.setScalar(port ? 0.8 : 1); ball.rotation.y = t * 0.9;
      if (dots.visible) { const cs = Math.cos(t * 0.45), sn = Math.sin(t * 0.45), wz = big ? 0.35 : 0.3; for (let i = 0; i < DN; i++) { const [a, b, c] = dotDir[i], x = a * cs - c * sn, z = a * sn + c * cs; let s = 0.0001, px = 0, py = -50, pz = 0, rx = 0; if (z < -0.12) { const q = (ball.position.z - wz) / -z; px = ball.position.x + x * q; py = ball.position.y + b * q; pz = wz; s = 0.34 + q * 0.07; if (py < 0.05) { s = 0.0001; } } if (s < 0.01 && b < -0.1) { const q = ball.position.y / -b; px = ball.position.x + x * q; pz = ball.position.z + z * q; py = 0.03; rx = -Math.PI / 2; s = pz > wz && pz < 8 ? 0.5 + q * 0.05 : 0.0001; } dummy.position.set(px, py, pz); dummy.rotation.set(rx, 0, 0); dummy.scale.setScalar(s * Math.min(1, disco * 1.2)); dummy.updateMatrix(); dots.setMatrixAt(i, dummy.matrix); } dots.instanceMatrix.needsUpdate = true; }
      // 전구
      party = damp(party, 0, 0.35, dt);
      for (const b of bulbs) { b.hot = damp(b.hot, b.want, 8, dt); if (!b.m.parent.visible) continue; const sp = still ? 0 : 3 + party * 10; for (let i = 0; i < b.n; i++) { const on = ((i + b.phase - Math.floor(t * sp)) % 3 + 3) % 3 === 0 ? 1 : 0.22, v = lerp(on, 1, b.hot * 0.6) * (0.8 + b.hot * 0.35 + party * 0.25); b.m.setColorAt(i, tmpC.setRGB(1.7 * v, 1.05 * v, 0.4 * v)); } b.m.instanceColor.needsUpdate = true; }
      // 조명·카메라
      spot.intensity = damp(spot.intensity, api.lit >= 0 && G.phase !== 'pick' ? 34 : 0, 5, dt); if (api.lit >= 0) { const lx = G.n === 3 ? (api.lit - 1) * SP : X(api.lit), ly = G.n === 3 ? 1.5 : Y(api.lit); const sweep = drumT > 0 && G.n === 3 && G.opened.size === 0 ? Math.sin(t * 6) * SP * 1.2 : 0; spot.target.position.x = damp(spot.target.position.x, sweep ? sweep : lx, 9, dt); spot.target.position.y = damp(spot.target.position.y, ly, 7, dt); }
      key.intensity = damp(key.intensity, G.phase === 'busy' && !party ? 0.95 : 1.7, 4, dt);
      zoom = damp(zoom, still ? 0 : zoomTo, 1.8, dt);
      wantP.copy(base0.pos); wantL.copy(base0.at); punch = damp(punch, 0, 7, dt); wantP.z *= 1 - zoom * 0.16 - (still ? 0 : punch * 0.05 + roll * 0.05); wantP.x += zx * zoom * 0.55; wantL.x += zx * zoom * 0.5;
      if (!still) { wantP.x += Math.sin(t * 0.23) * 0.35; wantP.y += Math.sin(t * 0.31) * 0.12; }
      cam.position.lerp(wantP, 1 - Math.exp(-4 * dt)); look.lerp(wantL, 1 - Math.exp(-4 * dt)); cam.lookAt(look);
      // 방청객
      jump = damp(jump, disco > 0.5 && !still ? 0.35 : 0, 0.5, dt); seats.forEach((s, i) => { dummy.position.set(s.x, -1.15 + Math.abs(Math.sin(t * 9 + s.p)) * jump * 0.55 + Math.sin(t * 1.1 + s.p) * 0.02, base0.pos.z - (s.z > 9 ? 5.2 : 6.8)); dummy.rotation.set(0, 0, Math.sin(t * 0.8 + s.p) * 0.03); dummy.scale.setScalar(s.s * 0.8); dummy.updateMatrix(); ppl.setMatrixAt(i, dummy.matrix); }); ppl.instanceMatrix.needsUpdate = true;
      if (conf.visible) { bits.forEach((b, i) => { b.r += b.w * dt; if (b.p.y > 0.03) { b.v.y = Math.max(-1.7, b.v.y - 3 * dt); b.p.addScaledVector(b.v, dt); b.p.x += Math.sin(b.r) * dt * 0.5; dummy.rotation.set(b.r, b.r * 0.7, 0); } else { b.p.y = 0.03; dummy.rotation.set(-Math.PI / 2, 0, b.w); } dummy.position.copy(b.p); dummy.scale.setScalar(1); dummy.updateMatrix(); conf.setMatrixAt(i, dummy.matrix); }); conf.instanceMatrix.needsUpdate = true; }
      cam.updateMatrixWorld(); tag($('#tag-me'), G.picked, G.picked >= 0 && G.phase !== 'done'); tag($('#tag-other'), G.other, G.phase === 'decide');
      api.disco = disco; if ($('#sim').hidden) comp.render(dt);
    }
  });
  Object.assign(api, { doors, carS, car, pxOf }); return api;
}

/* ═════ 1,000판 전광판 ═════ */
const sc = $('#sc'), sx = sc.getContext('2d'), Q = { n: 3, res: [], shown: 0, bins: [[], [], [], []], fall: [], total: 0, t: 0, layer: null };
let sv = { w: 1, h: 1, dpr: 1 };
function layout() {
  const { w, h } = sv, gap = w < 600 ? 6 : 14, mid = w < 600 ? 14 : 44, bw = (w - gap * 2 - mid) / 4, top = 66, bot = h - 30;
  const need = Math.max(1000, Q.total) * (Q.n === 3 ? 0.72 : 1.0);
  Object.assign(Q, { bw, top, bot, x: [0, bw + gap, bw * 2 + gap + mid, bw * 3 + gap * 2 + mid], d: Math.max(1.6, Math.min(11, Math.sqrt((bw * (bot - top - 26)) / need))) });
  Q.per = Math.max(1, Math.floor(bw / Q.d));
  Q.layer = document.createElement('canvas'); Q.layer.width = sc.width; Q.layer.height = sc.height; Q.lx = Q.layer.getContext('2d'); Q.lx.scale(sv.dpr, sv.dpr);
  Q.bins.forEach((n, b) => { for (let k = 0; k < n.length; k++) dot(Q.lx, ...slot(b, k), b); });
}
const perms = new Map();
function perm(r) { const key = (r % 40) * 1000 + Q.per; if (!perms.has(key)) { const g = rng(key + 7), a = Array.from({ length: Q.per }, (_, i) => i); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(g() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } perms.set(key, a); } return perms.get(key); }
const slot = (b, k) => { const r = Math.floor(k / Q.per), col = perm(r)[k % Q.per]; return [Q.x[b] + (Q.bw - Q.per * Q.d) / 2 + (col + 0.5) * Q.d, Q.bot - (r + 0.5) * Q.d]; };
const BC = ['#ffc93c', '#6fa39c', '#ffc93c', '#6fa39c'];
function dot(x, px, py, b) { x.fillStyle = BC[b]; x.beginPath(); x.arc(px, py, Q.d * 0.43, 0, 7); x.fill(); }
function simStart(n, fresh) {
  if (fresh || n !== Q.n) { Q.bins = [[], [], [], []]; Q.total = 0; Q.res = []; Q.shown = 0; Q.fall = []; }
  else { while (Q.shown < Q.res.length) land(Q.res[Q.shown++], true); Q.fall = []; }
  Q.n = n; Q.total += 1000; Q.t = 0; Q.from = Q.shown;
  for (let i = 0; i < 1000; i++) Q.res.push(Math.floor(Math.random() * n) === Math.floor(Math.random() * n)); // 처음 고른 문이 맞았는가
  $('#sim-t').textContent = `문 ${n}개, ${nf(Q.total)}판`; $('#b-swap').textContent = `문 ${n === 3 ? 100 : 3}개로 돌리기`; $('#b-more').disabled = true;
  $('#sim-m').textContent = '같은 판을 한 번은 바꾸고 한 번은 지켰을 때입니다. 점 하나가 한 판입니다.'; layout();
}
function land(hit, now) { // 처음 고른 문이 맞으면 지키기가, 틀리면 바꾸기가 이긴다
  for (const b of hit ? [1, 2] : [0, 3]) { const k = Q.bins[b].push(1) - 1; if (now) continue; const [x, y] = slot(b, k); Q.fall.push({ b, x, y, t: -Math.random() * 0.4, x0: b < 2 ? (Q.x[0] + Q.x[1] + Q.bw) / 2 : (Q.x[2] + Q.x[3] + Q.bw) / 2 }); }
}
sv = fitCanvas(sc, { ctx: sx, onResize: (w, h, dpr) => { sv = { w, h, dpr }; layout(); } });
let tick = 0;
loop({
  render(_, dt) {
    if ($('#sim').hidden || !Q.total) return;
    Q.t += dt * (T.fast ? 4 : 1); const tot = Q.res.length, want = Math.min(tot, Q.from + Math.floor(reduced() ? tot : 7 * Q.t + 30 * Q.t ** 2.35)), busy = Q.shown < tot || Q.fall.length;
    let n = 0; while (Q.shown < want) { land(Q.res[Q.shown++], reduced()); n++; } if (n && reduced()) layout();
    tick -= dt; if (n && tick < 0) { tick = 0.045; const w = !Q.res[Q.shown - 1]; audio.tone({ freq: w ? 1180 : 820, type: 'triangle', dur: 0.05, gain: 0.04, pan: w ? -0.4 : 0.4 }); }
    const { w, h } = sv; sx.clearRect(0, 0, w, h);
    const nW = Q.shown || 1, cnt = Q.bins.map((b) => b.length), small = w < 600;
    ['바꾸기', '지키기'].forEach((name, s) => {
      const a = Q.x[s * 2], b = Q.x[s * 2 + 1] + Q.bw, p = (cnt[s * 2] / nW) * 100; sx.textAlign = 'center'; sx.fillStyle = '#ffd25e'; sx.font = `${small ? 22 : 30}px "Bagel Fat One"`; sx.fillText(`${name} ${p.toFixed(1)}%`, (a + b) / 2, 30);
      sx.fillStyle = '#e3c79a'; sx.font = `700 ${small ? 12 : 14}px "Gothic A1"`; sx.fillText(`자동차 ${nf(cnt[s * 2])}`, a + Q.bw / 2, h - 8); sx.fillText(`염소 ${nf(cnt[s * 2 + 1])}`, Q.x[s * 2 + 1] + Q.bw / 2, h - 8);
      sx.fillStyle = 'rgba(255,220,150,.12)'; sx.fillRect(a, Q.bot + 2, Q.bw, 3); sx.fillRect(Q.x[s * 2 + 1], Q.bot + 2, Q.bw, 3);
    });
    sx.save(); sx.setTransform(1, 0, 0, 1, 0, 0); sx.drawImage(Q.layer, 0, 0); sx.restore();
    for (const f of Q.fall) { f.t += dt / 0.62; const k = clamp(f.t), u = clamp(k * 2.2), y = lerp(44, f.y, k * k); if (k >= 1) { dot(Q.lx, f.x, f.y, f.b); dot(sx, f.x, f.y, f.b); } else if (f.t > 0) dot(sx, lerp(f.x0, f.x, 1 - (1 - u) ** 2), y, f.b); }
    Q.fall = Q.fall.filter((f) => f.t < 1);
    // 이론선
    const th = Q.n === 3 ? [2 / 3, 1 / 3] : [0.99, 0.01]; sx.strokeStyle = '#ff7a3c'; sx.lineWidth = 2; sx.setLineDash([6, 5]);
    th.forEach((q, s) => { const y = Q.bot - (q * nW * Q.d) / Q.per; sx.beginPath(); sx.moveTo(Q.x[s * 2] - 4, y); sx.lineTo(Q.x[s * 2] + Q.bw + 4, y); sx.stroke(); }); sx.setLineDash([]);
    if (busy && Q.shown >= tot && !Q.fall.length) {
      $('#b-more').disabled = Q.total >= 5000; const p = ((cnt[0] / tot) * 100).toFixed(1);
      $('#sim-m').textContent = `${nf(tot)}판 가운데 바꾸기가 ${nf(cnt[0])}판(${p}%), 지키기가 ${nf(cnt[2])}판 이겼습니다.\n주황 점선은 이론값 ${Q.n === 3 ? '2/3와 1/3' : '99/100와 1/100'}입니다.`;
      audio.tone({ freq: 784, type: 'triangle', dur: 0.4, gain: 0.08, send: 0.4 });
    }
  }
});
const modal = (id, on) => { $(id).hidden = !on; document.body.classList.toggle('is-modal', on); if (on) $(id).querySelector('.k-btn:not(:disabled)').focus({ preventScroll: true }); };
$('#b-sim').onclick = () => { audio.ensure(); modal('#sim', true); simStart(G.n, true); };
$('#b-more').onclick = () => simStart(Q.n); $('#b-swap').onclick = () => simStart(Q.n === 3 ? 100 : 3, true); $('#b-back').onclick = () => modal('#sim', false);
$('#b-why').onclick = () => modal('#why', true); $('#b-why-x').onclick = () => modal('#why', false);
window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') { modal('#sim', false); modal('#why', false); return; }
  if (document.body.classList.contains('is-modal') || e.ctrlKey || e.metaKey) return;
  const n = +e.key - 1; if (!(n >= 0 && n < 3) || G.n !== 3) return;
  audio.ensure(); if (G.phase === 'pick') pick(n); else if (G.phase === 'decide' && (n === G.picked || n === G.other)) decide(n === G.other);
});

let stage = null;
const FONT = ['40px "Bagel Fat One"', '문뒤에무엇이0123456789'], fontReady = document.fonts.check(...FONT);
try { stage = makeStage(); } catch (e) { console.warn(e); lab?.toast('3D 무대를 켤 수 없어 글과 버튼으로 진행합니다.', 5000); }
if (!fontReady) document.fonts.load(...FONT).then(() => redraw.forEach((f) => f())).catch(() => {});
window.__lab = { T, stats, pick, decide, deal, host, get stage() { return stage; }, get s() { return { n: G.n, car: G.car, picked: G.picked, other: G.other, phase: G.phase, opened: G.opened.size, sim: Q.bins.map((b) => b.length), total: Q.total, simDone: !$('#b-more').disabled }; } };
newRound(3);
