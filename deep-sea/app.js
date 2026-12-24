import { $, clamp, lerp, damp, reduced, loop, audio, haptic } from '../lib/kit.js';
import { MAX_D, PX, COLUMN, FIGURES, atm, lightFrac, temperature, zoneName, fmtLight } from './data.js';
import { createScene } from './scene.js';
import { MODELS } from './models.js';

const ko = (n) => Math.round(n).toLocaleString('ko-KR');
const THINGS = COLUMN.filter((c) => c.type === 'thing'), RANGE = 130;
THINGS.forEach((t, i) => { const a = THINGS[i - 1], b = THINGS[i + 1]; t.up = a ? Math.min(RANGE, (t.d - a.d) / 2) : 12; t.dn = b ? Math.min(RANGE, (b.d - t.d) / 2) : 60; });
// 위쪽에 잠깐 뜨는 말: 구역, 쪽지, 비율 표지. 가까운 것끼리는 앞의 것이 자리를 비킨다
const NOTES = [...COLUMN.filter((c) => c.type !== 'thing').map((c) => ({ d: c.d, title: c.title || '', text: c.desc || c.text })), ...FIGURES.map((f) => ({ d: f.at === 'bottom' ? f.bottom : f.top, title: '', text: f.label }))].sort((a, b) => a.d - b.d);
NOTES.forEach((n, i) => { n.end = Math.min(n.d + (n.title ? 62 : 52), (NOTES[i + 1]?.d ?? 1e9) - 9); });

/* ---------- 기록 ---------- */
const KEY = 'wl_deep-sea'; let found = new Set();
try { const s = JSON.parse(localStorage.getItem(KEY)); if (Array.isArray(s?.found)) found = new Set(s.found.filter((d) => THINGS.some((t) => t.d === d))); } catch { /* 깨진 저장 */ }
const saveFound = () => { try { localStorage.setItem(KEY, JSON.stringify({ found: [...found] })); } catch { /* 저장 불가 */ } };
let deepest = 0;
const saveDepth = () => { if (deepest > 0) window.WonderLab?.record({ depth: deepest }, (best, cur) => cur.depth > best.depth); };
addEventListener('pagehide', saveDepth); document.addEventListener('visibilitychange', () => { if (document.hidden) saveDepth(); });

/* ---------- 화면 ---------- */
const sea = $('#sea'), glass = $('#glass'); let sc = null, flat = null;
try { sc = createScene(sea); } catch (e) { console.warn('WebGL 없이 그려요.', e?.message); }
if (!sc) { document.body.classList.add('plain'); flat = sea.getContext('2d'); if (!flat) { const c = document.createElement('canvas'); c.id = 'sea'; sea.replaceWith(c); flat = c.getContext('2d'); } glass.insertAdjacentHTML('beforeend', '<p class="flat">이 브라우저에서는 창밖을 간단한 그림으로 보여 드려요.</p>'); }
const seaEl = () => $('#sea');
let W = 0, H = 0, win = [0, 0, 1, 1], quality = 1, reach = 5.5, fitW = 1;
function layout() {
  const cab = $('#cabin').getBoundingClientRect(), g = glass.getBoundingClientRect(); W = cab.width; H = cab.height; win = [g.left, g.top, g.width, g.height];
  const small = (innerWidth <= 720 || (innerWidth <= 1000 && innerHeight > innerWidth)) || innerHeight <= 520, s = small ? 0.62 : 1, wells = [...document.querySelectorAll('[data-well]')].map((el) => { const r = el.getBoundingClientRect(), k = el.classList.contains('dial') ? r.width / 2 : +el.dataset.well; return [r.left, r.top, r.width, r.height, k, 0]; });
  const kr = $('.keys').getBoundingClientRect(), pad = small ? 0 : 9; if (pad) wells.push([kr.left - pad, kr.top - pad, kr.width + pad * 2, kr.height + pad * 2, 12, 1]);
  const ratio = Math.min(devicePixelRatio || 1, 2, Math.sqrt(2.6e6 / (W * H))) * quality;
  if (sc) { sc.layout({ w: W, h: H, ratio, win, radius: parseFloat(getComputedStyle(glass).borderRadius) || 40, wells, s }); fitW = sc.tan.x; }
  else { const c = seaEl(); c.width = W; c.height = H; }
  tapeFit(); lastTape = -1;
}

/* ---------- 계기 ---------- */
const wheels = $('#wheels'); wheels.innerHTML = '<i><b></b></i>'.repeat(5); const strips = [...wheels.children].map((el) => { const b = el.firstChild; b.innerHTML = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 0].join('<br>'); return { el, b, v: -1 }; });
function count(d) { for (let i = 0; i < 5; i++) { const p = 10 ** (4 - i), x = d / p; let v = Math.floor(x) % 10; const f = i === 4 ? x % 1 : Math.max(0, ((x % 1) - (1 - 1 / p)) * p); v += f; const s = strips[i]; if (Math.abs(s.v - v) > 0.004) { s.v = v; s.b.style.transform = `translateY(${-v * 9.0909 / 1}%)`; } s.el.classList.toggle('is-0', d < p && i < 4); } }
const DIAL = [{ n: '수압', f: (d) => atm(d) / 1100, v: (d) => ko(atm(d)), u: '기압' }, { n: '수온', f: (d) => temperature(d) / 25, v: (d) => temperature(d).toFixed(1), u: '°C' }, { n: '햇빛', f: (d) => (d >= 1000 ? 0 : 1 + Math.log10(lightFrac(d)) / 10.5), v: (d) => fmtLight(d).replace('%', ''), u: '%' }];
$('#dials').innerHTML = DIAL.map((q) => { let t = ''; for (let i = 0; i <= 20; i++) { const a = (-130 + i * 13) * Math.PI / 180, r = i % 5 ? 43 : 39; t += `<line ${i % 5 ? 'class="minor"' : ''} x1="${50 + 47 * Math.sin(a)}" y1="${50 - 47 * Math.cos(a)}" x2="${50 + r * Math.sin(a)}" y2="${50 - r * Math.cos(a)}" stroke="#efe9d8" stroke-width="${i % 5 ? 0.9 : 1.8}"/>`; } return `<div class="dial" data-well="58" data-n="${q.n}" role="img" aria-label="${q.n}"><svg viewBox="0 0 100 100">${t}<text class="n" x="50" y="33">${q.n}</text><line class="needle" x1="50" y1="54" x2="50" y2="12"/><circle cx="50" cy="50" r="4.5" fill="#c9a35a"/><text class="v" x="50" y="75">0</text><text class="n" x="50" y="89" style="fill:#efe9d8">${q.u}</text></svg></div>`; }).join('');
const dials = [...document.querySelectorAll('.dial')].map((el, i) => ({ ...DIAL[i], el, needle: el.querySelector('.needle'), val: el.querySelector('.v'), x: -0.5, t: '' }));

/* 실제 비율 수심표: 종이띠가 스크롤과 똑같은 픽셀만큼 움직인다 */
const SHORT = { 40: '스쿠버 한계', 214: '숨 참기 기록', 332: '스쿠버 기록', 1027: 'K-278', 2000: '향유고래', 2500: '열수구', 2992: '민부리고래', 3800: '타이타닉호', 4800: '바다돼지' };
const tape = $('#tape'), tx = tape.getContext('2d'); let tw = 1, th = 1, lastTape = -1;
function tapeFit() { const r = tape.getBoundingClientRect(), k = Math.min(devicePixelRatio || 1, 2); tw = r.width; th = r.height; tape.width = Math.round(tw * k); tape.height = Math.round(th * k); tx.setTransform(k, 0, 0, k, 0, 0); }
function drawTape(d) {
  if (Math.abs(d - lastTape) < 0.05) return; lastTape = d; const c = tx, y = (m) => th / 2 + (m - d) * PX, wide = tw > 90, x0 = wide ? 56 : 19;
  c.fillStyle = '#e9dfc6'; c.fillRect(0, 0, tw, th); const y0 = y(0);
  const lg = c.createLinearGradient(0, y(0), 0, y(1000)); lg.addColorStop(0, '#9fd0d6'); lg.addColorStop(0.2, '#8dafb6'); lg.addColorStop(1, '#73807f'); c.fillStyle = lg; c.fillRect(x0, Math.max(0, y0), tw - x0, th);
  const poly = (p, f, s) => { c.beginPath(); p.forEach((q) => c.lineTo(q[0], q[1])); c.closePath(); c.fillStyle = f; c.fill(); if (s) { c.strokeStyle = s; c.lineWidth = 1; c.stroke(); } };
  for (const f of FIGURES) { const a = y(f.top), b = y(f.bottom); if (b < -20 || a > th + 20) continue; const R = tw - (wide ? 8 : 3); if (f.shape === 'tower') { const w = wide ? 20 : 8, x = R - w - f.slot * (w + (wide ? 8 : 3)); poly([[x, a], [x + w, a], [x + w * 0.86, a + (b - a) * 0.6], [x + w * 0.62, a + (b - a) * 0.93], [x + w / 2, b], [x + w * 0.38, a + (b - a) * 0.93], [x + w * 0.14, a + (b - a) * 0.6]], f.slot ? '#c2562a' : '#d99a37', 'rgba(60,30,10,.6)'); } else { const L = x0 + 2, m = (L + R) / 2, n = 60, left = [], right = []; for (let i = 0; i <= n; i++) { const t = i / n, j = Math.sin(i * 7.7) * 0.05 + Math.sin(i * 2.9) * 0.05, yy = a + (b - a) * t; if (yy > -400 && yy < th + 400) { left.push([m - (m - L) * clamp(t ** 0.62 + j * t), yy]); right.unshift([m + (R - m) * clamp(t ** 0.62 - j * t), yy]); } } poly([...left, ...right], '#d8d6cb', 'rgba(50,60,66,.55)'); } }
  c.fillStyle = '#2a2f2e'; c.strokeStyle = '#2a2f2e'; c.textBaseline = 'middle'; const step = 10, from = Math.max(0, Math.floor((d - th / 2 / PX) / step) * step), to = Math.min(MAX_D, d + th / 2 / PX);
  for (let m = from; m <= to; m += step) { const Y = Math.round(y(m)) + 0.5, big = m % 100 === 0, mid = m % 50 === 0; c.globalAlpha = big ? 1 : 0.55; c.lineWidth = big ? 1.6 : 1; c.beginPath(); c.moveTo(x0, Y); c.lineTo(x0 - (big ? 11 : mid ? 7 : 4), Y); c.stroke(); if (big) { c.globalAlpha = 1; c.font = `600 ${wide ? 12.5 : 12}px "IBM Plex Sans KR", sans-serif`; c.textAlign = 'right'; if (wide) c.fillText(ko(m), x0 - 14, Y); else { c.save(); c.translate(9, Y); c.rotate(-Math.PI / 2); c.textAlign = 'center'; c.fillText(ko(m), 0, 0); c.restore(); } } }
  c.globalAlpha = 1; c.textAlign = 'left'; let last = -99;
  for (const t of THINGS) { const Y = y(t.d); if (Y < -20 || Y > th + 20) continue; c.fillStyle = found.has(t.d) ? '#a8360f' : '#2a2f2e'; c.beginPath(); c.arc(x0 + 6, Y, 3.6, 0, 7); c.fill(); if (wide) { const n = SHORT[t.d] || t.name.replace(/ \(.*/, ''), yy = Math.max(Y, last + 17); last = yy; c.font = '600 12.5px "IBM Plex Sans KR", sans-serif'; const w = Math.min(c.measureText(n).width, tw - x0 - 20); c.fillStyle = 'rgba(240,232,212,.86)'; c.fillRect(x0 + 13, yy - 8, w + 6, 16); c.fillStyle = '#22282a'; c.fillText(n, x0 + 16, yy + 0.5, tw - x0 - 20); } }
  if (y0 > -10) { c.strokeStyle = '#1d6f83'; c.lineWidth = 2; c.beginPath(); for (let x = 0; x <= tw; x += 3) c.lineTo(x, y0 + 2.2 * Math.sin(x * 0.45)); c.stroke(); }
  if (y(MAX_D) < th) { c.fillStyle = '#8c7450'; c.fillRect(x0, y(MAX_D), tw, th); }
  const sh = c.createLinearGradient(0, 0, 0, th); sh.addColorStop(0, 'rgba(12,10,4,.78)'); sh.addColorStop(0.14, 'rgba(12,10,4,.12)'); sh.addColorStop(0.5, 'rgba(255,250,235,.12)'); sh.addColorStop(0.86, 'rgba(12,10,4,.12)'); sh.addColorStop(1, 'rgba(12,10,4,.78)'); c.fillStyle = sh; c.fillRect(0, 0, tw, th);
  c.fillStyle = 'rgba(214,60,20,.55)'; c.fillRect(0, th / 2 - 1, tw, 2); poly([[0, th / 2 - 7], [9, th / 2], [0, th / 2 + 7]], '#d63c14'); poly([[tw, th / 2 - 7], [tw - 9, th / 2], [tw, th / 2 + 7]], '#d63c14');
}

/* ---------- 소리 ---------- */
let bed = null, creakAt = 9, clickAt = 0;
function wake() {
  if (bed || !audio.ensure()) return; const c = audio.ctx, len = c.sampleRate * 4, buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0); let b = 0; for (let i = 0; i < len; i++) { b = b * 0.985 + (Math.random() * 2 - 1) * 0.12; d[i] = b; } for (let i = 0; i < 8000; i++) d[i] = lerp(d[len - 8000 + i], d[i], i / 8000);
  const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = buf; s.loop = true; s.loopStart = 0; s.loopEnd = (len - 8000) / c.sampleRate; f.type = 'lowpass'; f.frequency.value = 700; g.gain.value = 0; s.connect(f).connect(g).connect(audio.master); s.start(); const hum = c.createGain(); hum.gain.value = 0.012; hum.connect(audio.master); for (const [q, a] of [[49, 1], [98.4, 0.5], [147, 0.2]]) { const o = c.createOscillator(), k = c.createGain(); o.frequency.value = q; k.gain.value = a; o.connect(k).connect(hum); o.start(); } const pad = c.createGain(), pf = c.createBiquadFilter(); pad.gain.value = 0; pf.type = 'lowpass'; pf.frequency.value = 900; pf.connect(pad).connect(audio.master); pad.connect(audio.wet); const po = [1, 1.5, 2, 2.5].map((k, i) => { const o = c.createOscillator(), a = c.createGain(); o.type = i % 2 ? 'sine' : 'triangle'; o.frequency.value = 220 * k; o.detune.value = i * 5 - 7; a.gain.value = [.5, .4, .3, .2][i]; o.connect(a).connect(pf); o.start(); return o; }); bed = { f, g, pad, pf, po };
}
const at = (t) => audio.now + t, bell = (f, t = 0, g = .06, pan = 0, dur = 1.6) => { audio.tone({ freq: f, at: at(t), dur, gain: g, send: .9, pan }); audio.tone({ freq: f * 2.76, at: at(t), dur: dur * .3, gain: g * .22, send: .8, pan }); };
function splashSound(big) { audio.noise({ dur: big ? 1.1 : .45, gain: big ? .34 : .13, band: 'lowpass', freq: big ? 5200 : 3800, slideTo: big ? 240 : 900, send: .5 }); audio.tone({ freq: big ? 150 : 260, slideTo: big ? 48 : 140, dur: big ? .5 : .16, gain: big ? .4 : .1 }); const n = big ? 26 : 7; for (let i = 0; i < n; i++) { const t = (big ? .12 : .06) + Math.random() ** 1.5 * (big ? 1.9 : .5), f = 330 + Math.random() * 900; audio.tone({ freq: f, slideTo: f * 1.9, at: at(t), dur: .05 + Math.random() * .06, gain: .05 * (1 - t / 2.4), pan: Math.random() * 1.6 - .8, send: .4 }); } }
/* 창을 두드리면 생물마다 다르게 놀란다: [움직임, 걸리는 시간] */
const REACT = { dolphin: ['spin', 1.5], shark: ['lunge', 1.5], angler: ['lunge', 1.7], squid: ['flee', 2.2], penguin: ['spin', 1.1], jelly: ['flare', 2.6], dumbo: ['flee', 2.4], sperm: ['near', 2.8], beaked: ['near', 2.4], snailfish: ['flee', 2], shinkai: ['near', 2.2], sub: ['near', 2.6], seapig: ['hop', 1], xeno: ['hop', .9], diver: ['spin', 1.8] };
function voice(art, pan) {
  if (art === 'dolphin') { for (const [t, a, b] of [[0, 1500, 3100], [.24, 2300, 1700], [.42, 1700, 3500]]) audio.tone({ freq: a, slideTo: b, at: at(t), dur: .2, gain: .07, send: .7, pan }); for (let i = 0; i < 12; i++) audio.noise({ at: at(.75 + i * .035), dur: .01, gain: .06, freq: 5200, q: 2, pan, send: .4 }); }
  else if (art === 'shark' || art === 'angler') { audio.noise({ dur: .5, gain: .22, band: 'lowpass', freq: 260, slideTo: 1900, attack: .3, send: .4 }); audio.tone({ freq: 92, slideTo: 38, at: at(.52), dur: .5, gain: .45, send: .4 }); for (const d of [0, .045]) audio.noise({ at: at(.5 + d), dur: .025, gain: .3, freq: 2900 - d * 9000, q: 1.4, send: .3 }); if (art === 'angler') bell(1568, .05, .05, pan); }
  else if (art === 'jelly') for (let i = 0; i < 20; i++) bell(784 * 2 ** ([0, 4, 7, 11, 14][i % 5] / 12), i * .085, .038 * (1 - i / 26), Math.sin(i * 1.2) * .8, .7);
  else if (art === 'sperm' || art === 'beaked') { for (let i = 0; i < 7; i++) { audio.noise({ at: at(i * .15), dur: .014, gain: .34, freq: art === 'sperm' ? 2600 : 4800, q: 1, send: .8, pan }); audio.tone({ freq: 190, slideTo: 90, at: at(i * .15), dur: .05, gain: .16, send: .7 }); } audio.tone({ freq: 74, slideTo: 58, at: at(.9), dur: 1.9, attack: .4, gain: .22, send: .8 }); audio.tone({ freq: 148, slideTo: 112, at: at(.9), dur: 1.9, attack: .4, gain: .1, send: .9 }); }
  else if (art === 'sub' || art === 'shinkai') { audio.tone({ freq: 1040, dur: 1.4, gain: .12, attack: .01, send: .9 }); audio.tone({ freq: 1030, at: at(.7), dur: 1, gain: .05, send: 1, pan: .5 }); }
  else if (art === 'ship' || art === 'trieste') { creak(2.6); creak(2); audio.tone({ freq: 58, slideTo: 41, dur: 1.8, attack: .2, gain: .3, send: .8 }); }
  else if (art === 'vent') { audio.noise({ dur: 1.8, gain: .3, band: 'lowpass', freq: 240, slideTo: 1100, attack: .2, send: .5 }); audio.tone({ freq: 52, slideTo: 70, dur: 1.6, attack: .2, gain: .3 }); }
  else if (art === 'squid' || art === 'dumbo' || art === 'snailfish') { audio.noise({ dur: .8, gain: .2, band: 'lowpass', freq: 1700, slideTo: 260, attack: .04, send: .6, pan }); audio.tone({ freq: 210, slideTo: 420, dur: .3, gain: .1, send: .6, pan }); }
  else { audio.noise({ dur: .4, gain: .12, band: 'lowpass', freq: 1500, slideTo: 400, send: .5, pan }); for (let i = 0; i < 6; i++) { const f = 420 + Math.random() * 700; audio.tone({ freq: f, slideTo: f * 1.8, at: at(i * .07), dur: .06, gain: .06, pan, send: .4 }); } }
}
for (const e of ['pointerup', 'keydown', 'touchend']) addEventListener(e, wake, { passive: true });
const click = (up) => { audio.ensure(); audio.noise({ dur: 0.03, gain: 0.16, freq: up ? 2600 : 1700, q: 2 }); audio.tone({ freq: up ? 190 : 140, type: 'square', dur: 0.03, gain: 0.05, cutoff: 900 }); haptic(8); };
const creak = (k) => { const f = 70 + Math.random() * 90, p = Math.random() * 1.4 - 0.7; audio.tone({ freq: f, slideTo: f * (0.72 + Math.random() * 0.5), type: 'sawtooth', dur: 0.7 + Math.random() * 0.9, gain: 0.035 * k, attack: 0.12, cutoff: 420, send: 0.9, pan: p }); audio.noise({ dur: 0.5, gain: 0.03 * k, freq: f * 6, q: 9, slideTo: f * 4, send: 0.7, pan: p }); };

/* ---------- 상태와 조작 ---------- */
let depth = 0, view = 0, fall = 0, vel = 0, T = 0, lamp = 1, lampOn = true, ping = 99, pinged = 99, dust = 0, landed = false, shake = 0, auto = false, carry = 0, fly = null, cur = null, held = 0, ptr = null;
const aim = { x: 0.2, y: 0 }, aimT = { x: 0.2, y: 0 }, session = new Set();
/* 손길: 물가에서 누르면 풍덩 뛰어들고, 물속에서는 생물이 놀라거나 야광 생물이 깨어난다 */
let trailN = 0, trailT = 0, bub = 0, hush = 0, hushed = false, hushLen = 1, leapN = 0, leapU = -1, bell100 = 0, tick10 = 0, lastBell = 0, lastTick = 0, beat = 0;
const trail = (x, y, w = 1) => { if (!sc) return; sc.fu.uTrail.value[trailN++ % 14].set(x, y, 0, w); };
const spray = (x, y, a) => { if (!sc) return; const s = sc.fu.uSpl.value, k = s[0].z > s[1].z ? 0 : 1; s[k].set(x, y, 0, a); };
const toGlass = (cx, cy) => [(cx - win[0]) / win[2] * 2 - 1, 1 - (cy - win[1]) / win[3] * 2];
const rub = (cx, cy) => { if (T - trailT < .05 || depth < 1) return; const [x, y] = toGlass(cx, cy); if (Math.abs(x) > 1 || Math.abs(y) > 1) return; trailT = T; trail(x, y, .8); if (depth > 200 && Math.random() < .3) bell(1175 * 2 ** ([0, 2, 4, 7, 9, 12][Math.random() * 6 | 0] / 12), 0, .02, x * .8, .7); };
function plunge() { splashSound(true); haptic([12, 30, 26]); bub = 1.25; spray(0, .22, 1.5); spray(.2, .22, 1.1); shake = reduced() ? 0 : .7; go(11); if (fly) fly.s = 1.5; }
function knock(cx, cy) {
  const [x, y] = toGlass(cx, cy); if (Math.abs(x) > 1 || Math.abs(y) > 1) return; wake(); if (depth < 1) { plunge(); return; }
  for (let i = 0; i < 5; i++) { const a = i * 1.257 + Math.random(); trail(x + Math.cos(a) * .13 * i / 3, y + Math.sin(a) * .1 * i / 3, 1.25); } haptic(10);
  audio.tone({ freq: 330, slideTo: 190, dur: .09, gain: .2, send: .35 }); audio.noise({ dur: .03, gain: .12, freq: 1500, q: 1.5, send: .3 }); if (depth > 160) [0, 4, 7, 11].forEach((k, i) => bell(880 * 2 ** ((k - Math.floor(depth / 2600) * 2) / 12), .04 + i * .07, .035, x * .7, 1)); else bub = Math.max(bub, .5);
  const a = cur?.actor; if (!a || !sc || Math.abs(cur.p) > .8 || a.kick) return; const pr = sc.project(a.g.position.clone()), g = MODELS[cur.art].ground, near = Math.hypot((pr.x - x) * fitW, (pr.y + (g ? .35 : 0) - y) * sc.tan.y) < (MODELS[cur.art].wide ? .62 : .5); if (!near) return; const r = REACT[cur.art] || ['shake', 1.2]; a.kick = { k: r[0], t: 0, d: r[1], hit: false }; voice(cur.art, clamp(pr.x, -.8, .8)); if (cur.art === 'diver' || cur.art === 'freediver') bub = .8;
}
glass.addEventListener('click', (e) => { if (!e.target.closest('button')) knock(e.clientX, e.clientY); });
addEventListener('touchmove', (e) => { const t = e.touches[0]; if (t) rub(t.clientX, t.clientY); }, { passive: true }); addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') rub(e.clientX, e.clientY); }, { passive: true });
const readDepth = () => clamp(scrollY / PX, 0, MAX_D);
const stop = () => { if (auto) { auto = false; $('#b-auto').setAttribute('aria-pressed', 'false'); } fly = null; };
function go(d, smooth = true) { stop(); d = clamp(d, 0, MAX_D); const to = d >= MAX_D ? document.documentElement.scrollHeight : d * PX; if (!smooth || reduced()) { scrollTo(0, to); return; } fly = { a: scrollY, b: Math.min(to, MAX_D * PX), t: 0, s: clamp(0.8 + Math.abs(to - scrollY) / 6000, 1, 3.4) }; }
addEventListener('wheel', stop, { passive: true }); addEventListener('touchmove', stop, { passive: true }); addEventListener('keydown', (e) => { if (['ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', ' ', 'Home', 'End'].includes(e.key)) stop(); });
const point = (e) => { const x = (e.clientX - win[0]) / win[2] * 2 - 1, y = 1 - (e.clientY - win[1]) / win[3] * 2; if (Math.abs(x) < 1.02 && Math.abs(y) < 1.02 && !e.target.closest?.('button,dialog')) ptr = { x, y, t: T }; };
addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse' || e.buttons) point(e); }, { passive: true }); addEventListener('pointerdown', point, { passive: true });
const setLamp = (v) => { lampOn = v; $('#b-lamp').setAttribute('aria-pressed', String(v)); click(v); };
$('#b-lamp').onclick = () => setLamp(!lampOn);
$('#b-sonar').onclick = () => { if (ping < 9) return; audio.ensure(); wake(); ping = pinged = 0; haptic(12); const f = Math.max(420, 1250 - (depth / MAX_D) * 780); audio.tone({ freq: f, dur: 1.5, gain: 0.16, attack: 0.02, send: 0.8 }); audio.tone({ freq: f * 0.997, dur: 1.2, gain: 0.05, attack: 0.05, at: audio.now + 0.62, send: 1, pan: 0.4 }); };
$('#b-auto').onclick = () => { const v = !auto; stop(); auto = v; $('#b-auto').setAttribute('aria-pressed', String(v)); click(v); };
addEventListener('keydown', (e) => { if ($('#book').open || e.ctrlKey || e.metaKey || e.altKey) return; if (e.key === 'l' || e.key === 'L' || e.key === 'ㅣ') setLamp(!lampOn); if (e.key === 's' || e.key === 'S' || e.key === 'ㄴ') $('#b-sonar').click(); });
audio.bindMute($('#b-mute'));
function share(d) {
  const url = new URL(`./#${Math.round(d)}m`, location.href).href;
  const text = d < 5 ? '해수면에서 마리아나 해구 바닥 10,935m까지, 실제 비율로 잠수해 보세요.' : d >= MAX_D - 5 ? '마리아나 해구 바닥 10,935m에 닿았어요. 수압 약 1,070기압. 스크롤로 직접 내려가 보세요.' : `지금 수심 ${ko(d)}m, ${ko(atm(d))}기압 (${zoneName(d)}). 바닥까지 ${ko(MAX_D - d)}m 남았어요.`;
  window.WonderLab?.share({ title: '심해 잠수', text, url });
}
$('#b-share').onclick = () => share(depth); $('#b-share2').onclick = () => share(MAX_D); $('#b-up').onclick = () => go(0);

/* 기록장 */
const book = $('#book');
$('#jump').innerHTML = [[0, '해수면'], [200, '햇빛 1% 200m'], [1000, '완전한 어둠 1,000m'], [3800, '타이타닉 3,800m'], [6000, '초심해 6,000m'], [MAX_D, '해구 바닥']].map(([d, n]) => `<button class="k-btn" type="button" data-d="${d}">${n}</button>`).join('');
function paintBook() { $('#b-book').textContent = `기록 ${found.size}/${THINGS.length}`; $('#items').innerHTML = THINGS.map((t) => { const y = found.has(t.d); return `<li><button type="button" data-d="${t.d}" class="${y ? '' : 'is-no'}"><em>${ko(t.d)} m</em><b>${y ? t.name : '아직 비추지 못했어요'}</b>${y ? `<span>${t.fact}</span>` : ''}</button></li>`; }).join(''); }
book.addEventListener('click', (e) => { const b = e.target.closest('[data-d]'); if (b) { book.close(); go(+b.dataset.d); } else if (e.target === book) book.close(); });
$('#b-book').onclick = () => { click(true); paintBook(); book.showModal(); book.scrollTop = 0; }; $('#b-shut').onclick = () => book.close(); paintBook();

/* ---------- 창밖 배치 ---------- */
const eased = (p) => Math.sign(p) * Math.abs(p) ** 1.8;
function place(dt) {
  let best = null, bp = 9; const tan = sc?.tan || { x: 0.8, y: 0.5 }, narrow = tan.x < 0.62;
  THINGS.forEach((t, i) => {
    const p = view < t.d ? (view - t.d) / t.up : (view - t.d) / t.dn, on = Math.abs(p) < 1; t.p = p;
    if (on && Math.abs(p) < bp) { bp = Math.abs(p); best = t; }
    if (!sc) return;
    if (!on) { if (t.actor && t.actor.owner === t) { t.actor.g.visible = false; if (t.actor.puff) t.actor.puff.visible = false; t.actor.owner = null; } t.in = 0; return; }
    const a = (t.actor = sc.build(t.art)), m = a.m; if (a.owner && a.owner !== t && Math.abs(a.owner.p) < Math.abs(p)) return; a.owner = t; a.g.visible = true; t.in = Math.min(1, (t.in || 0) + dt / 3); a.seen += dt;
    const zc = m.z || -reach, D = -zc, hw = tan.x * D, hh = tan.y * D, sp = (m.span || 2) * m.scale, fit = m.ground ? clamp(hw / 3.1, 0.62, 1) : Math.min(1, hw * (narrow ? 1.45 : 1.72) / sp), still = m.still || reduced(); let x = m.x ?? 0, y = m.y || 0, z = zc, yaw = m.yaw || 0;
    if (!m.ground) y += hh * (narrow ? 0.22 : 0.12);
    if (!still && !m.ground) { const w = m.scale > 3 ? 0.11 : 0.2, ph = a.seen * w - 0.45, th = ph - 0.39 * Math.sin(2 * ph), A = Math.min(hw * 0.42, 2.1), B = Math.min(1.25, A * 0.9), e = 1 - (1 - t.in) ** 3; x += A * Math.sin(th); z += B * Math.cos(th); y += Math.sin(a.seen * 0.5) * 0.14; const vx = A * Math.cos(th), vz = -B * Math.sin(th); yaw = Math.atan2(-vz, vx); x -= (1 - e) * (hw + sp * 0.7) * Math.sign(Math.cos(yaw) || 1); }
    else if (!m.ground) { y += reduced() ? 0 : Math.sin(a.seen * 0.8) * 0.12; x += narrow ? 0 : hw * 0.12; yaw = m.rot ? -0.6 : 0.25 * Math.sin(a.seen * 0.23); if (reduced() && !m.rot) yaw = -0.35; }
    let roll = 0, flare = 1; if (a.kick) { const K = a.kick; K.t += dt / K.d; if (K.t >= 1) a.kick = null; else { const e = Math.sin(Math.PI * Math.min(1, K.t * 1.35 > .5 ? .5 + (K.t - .37) / 1.26 : K.t * 1.35)), s = reduced() ? .35 : 1, h = Math.sign(Math.cos(yaw)) || 1; if (K.k === 'lunge') { const q = e ** 1.6 * s; let face = -Math.PI / 2 + h * .46; while (face - yaw > Math.PI) face -= Math.PI * 2; while (yaw - face > Math.PI) face += Math.PI * 2; z = lerp(z, -(m.scale * fit + .36), q); x = lerp(x, 0, q); y = lerp(y, .12, q); yaw = lerp(yaw, face, Math.min(1, e * 1.25) * s); if (!K.hit && K.t > .34) { K.hit = true; shake = Math.max(shake, .9 * s); haptic([30, 30, 14]); } } else if (K.k === 'near') { z = lerp(z, z * .56, e * s); y -= e * .15; } else if (K.k === 'flee') { x += h * hw * 1.7 * e * s; y += .5 * e * s; } else if (K.k === 'spin') { roll = Math.PI * 2 * (1 - (1 - K.t) ** 3) * s; y += .55 * e * s; z += e * 1.4 * s; } else if (K.k === 'hop') y += .5 * e; else if (K.k === 'flare') flare = 1 + 7 * e; else x += Math.sin(K.t * 40) * .05 * (1 - K.t); } }
    if (m.glow) a.u.uGlow.value.set(...m.glow).multiplyScalar(flare);
    let fade = clamp((1 - Math.abs(p)) / 0.14);
    if (t.d === 10916) { y = -hh * (narrow ? 0.14 : 0.44) - ((MAX_D - view) / 100) ** 1.3 * hh * 1.9; fade = 1; }
    else if (m.ground) { y = -hh * (narrow ? 0.36 : 0.46) + (p < 0 ? eased(p) * hh * 1.7 : 0); if (p > 0) { z -= p * 7; fade = clamp((0.95 - p) / 0.75); } }
    else y += eased(p) * (hh + sp * 0.35);
    a.g.position.set(x, y, z); a.g.rotation.set(m.tilt || 0, 0, 0); a.body.scale.setScalar(m.scale * fit); a.body.rotation.set(roll, yaw, m.rot || 0);
    if (t.art === 'dolphin' && t.d === 10 && view < 3 && !reduced()) { const w = 1 - clamp((view - .6) / 2.2), q = T - 1, per = 4.6, n = Math.floor(q / per), u = clamp((q - n * per) / 2), dir = n % 2 ? -1 : 1, Dl = 5.4, H = tan.y * Dl, wl = H * .24, lx = Math.min(tan.x * Dl, 3.2) + 1.7, top = wl + Math.min(H * .34, 1.35); if (q > 0) { const X = dir * lerp(-lx, lx, u), Y = lerp(wl - 1.5, top, 4 * u * (1 - u)), dy = (top - wl + 1.5) * 4 * (1 - 2 * u), an = Math.atan2(dy, lx * 2); a.g.position.set(lerp(x, X, w), lerp(y, Y, w), lerp(z, -Dl, w)); a.body.rotation.set(0, lerp(yaw, dir > 0 ? 0 : Math.PI, w), an * w); a.body.scale.setScalar(m.scale * lerp(fit, narrow ? .72 : 1, w)); a.g.visible = w < .9 || (u > 0 && u < 1); const out = u > .27 && u < .73, st = u <= 0 || u >= 1 ? 0 : out ? 2 : u < .5 ? 1 : 3; if (st !== leapU && w > .6) { if (st === 2 || (st === 3 && leapU === 2)) { const s = sc.project(a.g.position.clone().setY(wl)); spray(s.x * win[2] / win[3], .25, st === 3 ? .95 : .7); if (audio.ctx) splashSound(false); } leapU = st; } } } if (!m.ground) a.body.position.y = 0; else a.body.position.y = 0.02; a.u.uFade.value = fade; a.u.uBoost.value = Math.min(3.2, (1 + 0.085 * D * D) / (1 + 0.085 * reach * reach) * Math.exp(0.1 * (D - reach))) * (m.gain || 1); t.fit = fit; t.D = D;
    a.u.uCalm.value = damp(a.u.uCalm.value, lampOn && lamp > 0.5 && cur !== t ? 0.3 : 1, 1.5, dt);
    if (m.glow) { const on = t.art === 'angler' ? 1 : 0.16; a.body.updateWorldMatrix(true, false); const q = a.body.localToWorld(a.g.position.clone().set(on === 1 ? 0.835 : 0, on === 1 ? 0.5 : 0.1, 0)), S = sc.S.uLure.value, k = (0.35 + 0.65 * (1 - lamp)) * on * fade; S.set(q.x, q.y, q.z, k); { const s = sc.project(q); sc.fu.uHalo.value.set(s.x, s.y, k * (Math.abs(s.z) < 1 ? 1 : 0)); glowT = T; } }
    if (a.puff) { a.puff.visible = true; if (m.smoke) a.puff.material.uniforms.uFrom.value.set(x + 0.1 * m.scale * fit, y + 2.45 * m.scale * fit, z - 0.4 * m.scale); else { const q = a.body.localToWorld(a.g.position.clone().set(0.76, 0.06, 0)); a.puff.material.uniforms.uFrom.value.copy(q); } }
  });
  if (sc && glowT !== T) { sc.S.uLure.value.w = 0; sc.fu.uHalo.value.z = 0; }
  // 물가의 작은 물고기 떼
  if (sc) { const s = sc.build('school'), on = view < 62; s.g.visible = on; if (on) { const hw = tan.x * 7.5, t = T * 0.1, e = reduced() ? 0.3 : t; s.g.position.set(Math.sin(e) * hw * 0.75, 0.55 - 1.5 * clamp(1 - view / 5) + view * 0.075 * 1.0 + 0.3 * Math.sin(e * 2.3), -8.2 + 1.6 * Math.cos(e)); s.body.rotation.y = Math.atan2(1.6 * Math.sin(e), hw * 0.75 * Math.cos(e)); s.body.scale.setScalar(narrow ? 0.72 : 1); s.u.uFade.value = clamp((62 - view) / 12); } }
  return best;
}

/* ---------- 글자 ---------- */
let capKey = '', noteKey = '';
function captions(best) {
  const floor = depth >= MAX_D - 3, key = floor ? 'floor' : best && session.has(best.d) && Math.abs(best.p) < 0.82 ? String(best.d) : '';
  if (key !== capKey) {
    capKey = key; const cap = $('#cap'); cap.hidden = true; cap.classList.toggle('is-floor', floor); $('#c-go').hidden = !floor;
    if (key) {
      const t = floor ? { depth: '10,935 m', kind: '챌린저 해연', name: '지구에서 가장 깊은 바닥에 닿았어요', fact: '이곳의 수압은 약 1,070기압. 손톱(1cm²) 하나 위에 1톤이 넘게 얹힌 셈이에요. 1960년 트리에스테호 이후 이곳에 직접 내려온 사람은 아직 수십 명뿐이에요.', size: '' } : { depth: `${ko(best.d)} m`, kind: best.kind, name: best.name, fact: best.fact, size: best.size };
      $('#c-depth').textContent = t.depth; $('#c-kind').textContent = t.kind; $('#c-name').textContent = t.name; $('#c-fact').textContent = t.fact; $('#c-size').textContent = t.size; void cap.offsetWidth; cap.hidden = false;
    }
    const sb = $('#scale'), m = !floor && key && sc && MODELS[best.art]; sb.hidden = true;
    if (m && m.len) { const unit = win[3] / 2 / (sc.tan.y * best.D), real = m.len / (m.span * m.scale * best.fit); let n = [0.05, 0.1, 0.2, 0.5, 1, 2, 5, 10].find((v) => v / real * unit > 46) || 10; sb.firstElementChild.style.width = `${n / real * unit}px`; $('#scale-t').textContent = n < 1 ? `약 ${n * 100}cm` : `약 ${n}m`; sb.hidden = false; }
  }
  const n = NOTES.find((q) => depth >= q.d - 6 && depth < q.end), nk = n && !floor ? String(n.d) : ''; if (nk !== noteKey) { noteKey = nk; const o = $('#over'); o.hidden = !nk; if (nk) { $('#o-title').textContent = n.title; $('#o-title').hidden = !n.title; $('#o-desc').textContent = n.text; } }
  $('#intro').classList.toggle('is-off', depth > 2);
}
function discover(t) { session.add(t.d); if (found.has(t.d)) return; found.add(t.d); saveFound(); $('#b-book').textContent = `기록 ${found.size}/${THINGS.length}`; lastTape = -1; haptic(18); const n = audio.now, r = 392 * 2 ** (-Math.floor(t.d / 2500) * 2 / 12); [1, 1.5, 2.25].forEach((k, i) => audio.tone({ freq: r * k, at: n + i * 0.09, dur: 1.4, gain: 0.06, send: 0.8, pan: i * 0.3 - 0.3 })); }

/* ---------- 매 순간 ---------- */
let glowT = -1, hudD = -1, srD = '', slow = 0, slowT = 0, wasAbove = true;
function frame(_, dt) {
  T += dt; const tt = reduced() ? T * 0.35 : T;
  if (auto) { const near = THINGS.some((c) => Math.abs(c.d - depth) < 32); carry += dt * PX * (near ? 18 : 70); const s = Math.floor(carry); if (s > 0) { scrollBy(0, s); carry -= s; } if (depth >= MAX_D - 1) stop(); }
  if (fly) { fly.t = Math.min(1, fly.t + dt / fly.s); const k = fly.t < 0.5 ? 4 * fly.t ** 3 : 1 - (-2 * fly.t + 2) ** 3 / 2; scrollTo(0, lerp(fly.a, fly.b, k)); if (fly.t >= 1) fly = null; }
  depth = readDepth(); if (Math.round(depth) > deepest) deepest = Math.round(depth);
  const pv = view; view = Math.abs(depth - view) > 1500 ? lerp(view, depth, 0.5) : damp(view, depth, reduced() ? 30 : 7, dt); if (Math.abs(view - depth) < 0.004) view = depth;
  const v = dt ? (view - pv) / dt : 0, sv = Math.sign(v) * Math.min(9, Math.abs(v) * 0.35); vel = damp(vel, sv, 8, dt); fall = (fall + vel * dt) % 4000;
  if ((view > 0.9) !== !wasAbove && bed) { wasAbove = view <= 0.9; audio.noise({ dur: 0.9, gain: 0.2, band: 'lowpass', freq: wasAbove ? 2200 : 900, slideTo: 260, send: 0.4 }); }
  if (sc) sc.S.uWide.value = damp(sc.S.uWide.value, cur && MODELS[cur.art].wide && Math.abs(cur.p) < 0.9 ? 1 : 0, 3, dt);
  // 1,000m: 햇빛이 완전히 끝나는 곳에서 탐조등이 잠깐 꺼지고 생물의 빛이 켜진다
  if (!hushed && pv < 1000 && view >= 1000 && v < 420 && lampOn) { hushed = true; hush = hushLen = 5.2; audio.tone({ freq: 330, slideTo: 40, dur: 1.1, gain: .22, send: .5 }); audio.noise({ dur: .05, gain: .2, freq: 1400 }); haptic([20, 60, 20]); [0, 3, 7, 10, 14, 15, 19, 22, 26].forEach((k, i) => bell(294 * 2 ** (k / 12), 1 + i * .3, .05, Math.sin(i * 2.1) * .8, 2.4)); }
  if (hush > 0) { hush -= dt; if (hush <= 0 && lampOn && !landed) click(true); } const dim = hush > 0 ? clamp(Math.min((hushLen - hush) * 3, hush * 1.6)) : 0;
  lamp = damp(lamp, lampOn ? 1 - dim * (landed ? .72 : 1) : 0, lampOn ? 16 : 9, dt);
  { const f = sc?.fu; if (f) { for (const q of f.uTrail.value) if (q.z < 1.1) q.z += dt / 2.1; for (const q of f.uSpl.value) if (q.z < 1.4) q.z += dt * 1.05; bub = damp(bub, view < 60 ? clamp((Math.abs(vel) - 2) * .07, 0, .5) : 0, 1.25, dt); f.uBub.value = bub; } }
  if (bed) { // 내려갈수록 낮아지는 종: 10m마다 톱니, 100m마다 종 하나
    const c1 = Math.floor(depth / 10), c2 = Math.floor(depth / 100); if (c1 !== tick10) { if (T - lastTick > .05) { lastTick = T; audio.noise({ dur: .012, gain: .05, freq: 2300 - depth * .1, q: 3 }); } tick10 = c1; } if (c2 !== bell100) { if (T - lastBell > .17 && depth > 1) { lastBell = T; bell(740 * 2 ** (-depth / 5200) * (c2 % 5 ? 1 : 1.5), 0, c2 % 5 ? .045 : .07, 0, 1.3); } bell100 = c2; }
    if (depth > 6000 && (beat -= dt) < 0) { beat = lerp(1.35, .82, clamp((depth - 6000) / 4935)); for (const [t, g] of [[0, .2], [.17, .13]]) { audio.tone({ freq: 74, slideTo: 44, at: at(t), dur: .17, gain: g }); audio.tone({ freq: 148, slideTo: 80, at: at(t), dur: .08, gain: g * .5 }); } }
    const q = audio.ctx.currentTime, base = 220 * 2 ** (-depth / 6500), dk = depth > 1000; bed.po.forEach((o, i) => o.frequency.setTargetAtTime(base * (dk ? [1, 1.4983, 1.7818, 2.3784] : [1, 1.4983, 2, 2.5198])[i], q, 1.2)); bed.pf.frequency.setTargetAtTime(lerp(1300, 380, clamp(depth / 3000)), q, .6); bed.pad.gain.setTargetAtTime(.03 + dim * .035, q, .5);
  } if (ping < 60) ping += dt * 14; if (ping >= 40) ping = 99;
  $('#b-sonar').classList.toggle('is-hot', ping < 20);
  const best = place(dt); cur = best;
  // 비추기: 손이 가리키는 곳, 가만히 두면 가까운 것을 천천히 찾아간다
  let on = false, seenBy = false; const a = sc && best?.actor, pr = a && sc.project(a.g.position.clone());
  if (ptr && T - ptr.t < (matchMedia('(hover:hover)').matches ? 5 : 3.5)) { aimT.x = ptr.x; aimT.y = ptr.y; } else if (pr && Math.abs(best.p) < 0.75 && T > 0.6) { const g = MODELS[best.art].ground; aimT.x = clamp(pr.x + (reduced() ? 0 : 0.05 * Math.sin(T * 0.7)), -0.9, 0.9); aimT.y = clamp(pr.y + (g ? 0.35 : 0), -0.85, 0.85); } else { aimT.x = reduced() ? 0.1 : 0.5 * Math.sin(T * 0.42); aimT.y = -0.12 + (reduced() ? 0 : 0.28 * Math.sin(T * 0.29 + 1)); }
  aim.x = damp(aim.x, aimT.x, 7, dt); aim.y = damp(aim.y, aimT.y, 7, dt);
  if (best && Math.abs(best.p) < 0.75) {
    if (pr && a.u.uFade.value > 0.4 && Math.abs(pr.x) < 1.1) { const g = MODELS[best.art].ground, dx = (pr.x - aim.x) * fitW * 1, dy = (pr.y + (g ? 0.35 : 0) - aim.y) * (sc.tan.y); on = depth > 4 && lamp > 0.5 && Math.hypot(dx, dy) < 0.34; seenBy = on || (view < 150 && depth > 4) || (pinged > 5 && pinged < 16) || (!lampOn && !!MODELS[best.art].glow); } else if (!sc) seenBy = true;
    held = seenBy ? held + dt : 0; if (held > 0.35 && !session.has(best.d)) discover(best);
  } else held = 0;
  if (pinged < 60) pinged += dt * 14;
  // 바닥
  const near = clamp((depth - (MAX_D - 60)) / 60); if (depth >= MAX_D - 1 && !landed) { landed = true; hush = hushLen = 6; [0, 7, 12, 16, 19, 24].forEach((k, i) => { audio.tone({ freq: 98 * 2 ** (k / 12), type: 'triangle', at: at(.7 + i * .16), attack: .6, dur: 4.6, gain: .055, send: .9, pan: i * .28 - .7 }); bell(392 * 2 ** (k / 12), 1.1 + i * .22, .04, .7 - i * .28, 2.6); }); dust = 1.6; shake = reduced() ? 0 : 1; haptic(40); audio.tone({ freq: 62, slideTo: 34, dur: 0.7, gain: 0.5, attack: 0.005 }); audio.noise({ dur: 1.6, gain: 0.2, band: 'lowpass', freq: 420, slideTo: 90, send: 0.5 }); saveDepth(); } if (depth < MAX_D - 30) landed = false; dust = damp(dust, near * 0.35, 0.35, dt); shake = damp(shake, 0, 5, dt);
  if (bed) { const k = 1 / (1 + depth / 260), q = audio.ctx.currentTime; bed.f.frequency.setTargetAtTime(110 + 900 * k + Math.min(500, Math.abs(vel) * 60), q, 0.25); bed.g.gain.setTargetAtTime(0.05 + 0.10 * k + Math.min(0.14, Math.abs(vel) * 0.02), q, 0.25); creakAt -= dt * (1 + Math.min(3, Math.abs(vel) * 0.4)); if (creakAt < 0) { creakAt = 9 + Math.random() * 14; if (depth > 250) creak(clamp(depth / 5000, 0.35, 1)); } if (best?.art === 'sperm' && Math.abs(best.p) < 0.8 && (clickAt -= dt) < 0) { clickAt = 0.55 + Math.random() * 0.1; audio.noise({ dur: 0.012, gain: 0.12, freq: 5200, q: 1.2, send: 0.5 }); } if (depth < 60 && Math.random() < dt * 0.8) audio.tone({ freq: 380 + Math.random() * 500, slideTo: 900 + Math.random() * 700, dur: 0.07, gain: 0.02, pan: Math.random() * 1.6 - 0.8, send: 0.3 }); }
  // 계기
  if (Math.abs(depth - hudD) > 0.01) { hudD = depth; count(depth); $('#zone').textContent = zoneName(Math.round(depth)); const s = `수심 ${Math.round(depth / 100) * 100}m, ${zoneName(depth)}`; if (s !== srD) { srD = s; $('#depth-sr').textContent = s; } drawTape(depth); for (const q of dials) { const t = q.v(depth); if (t !== q.t) { q.t = t; q.val.textContent = t; } } } else if (lastTape < 0) drawTape(depth);
  for (const q of dials) { const x = damp(q.x, clamp(q.f(depth)), 6, dt); if (Math.abs(x - q.x) > 1e-4) { q.x = x; q.needle.setAttribute('transform', `rotate(${(-130 + 260 * (x + (landed ? shake * 0.03 * Math.sin(T * 50) : 0))).toFixed(2)} 50 50)`); } }
  captions(best);
  const dark = clamp(-Math.log10(Math.max(1e-12, lightFrac(view))) / 6); document.documentElement.style.setProperty('--glow', dark.toFixed(2));
  if (sc) {
    const S = sc.S, f = sc.fu; S.uTime.value = tt; S.uDepth.value = view; S.uLamp.value = lamp * clamp(0.12 + view / 90); S.uPing.value = ping; S.uBio.value = Math.max((1 - lamp) * clamp((view - 260) / 500), dim * 1.9); S.uDust.value = dust; f.uFall.value = fall; f.uVel.value = reduced() ? 0 : vel; f.uCabin.value = 0.26 + dark * 0.62;
    const c = sc.cam, sw = reduced() ? 0 : 1; c.rotation.set(aim.y * 0.035 + shake * 0.012 * Math.sin(T * 41) * sw, -aim.x * 0.05, sw * (0.006 * Math.sin(T * 0.6) + shake * 0.01 * Math.sin(T * 37))); c.position.set(aim.x * 0.05, sw * 0.03 * Math.sin(T * 0.8) + shake * 0.05 * Math.sin(T * 33), 0);
    sc.aim(sc.point(aim.x, aim.y, reach)); sc.render();
    if (dt > 0 && dt < 0.25 && T > 2.5) { slow += dt; slowT++; if (slowT >= 80) { const ms = slow / slowT; if (ms > 0.029 && quality > 0.45) { quality *= 0.75; layout(); } slow = slowT = 0; } }
  } else drawFlat();
}
function drawFlat() { const c = flat, g = c.createLinearGradient(0, win[1], 0, win[1] + win[3]), col = (d) => { const e = [46, 176, 214].map((k, i) => 2 + k * Math.exp(-Math.max(0, d) / [7, 34, 60][i]) ** 0.33); return `rgb(${e.map(Math.round)})`; }; c.fillStyle = '#5c7a70'; c.fillRect(0, 0, W, H); for (let i = 0; i <= 4; i++) g.addColorStop(i / 4, col(view + (i - 2) * 30)); c.save(); c.beginPath(); c.roundRect(win[0], win[1], win[2], win[3], 40); c.fillStyle = g; c.fill(); c.clip(); const X = win[0] + (aim.x + 1) / 2 * win[2], Y = win[1] + (1 - aim.y) / 2 * win[3]; if (lamp > 0.1 && view > 60) { const b = c.createRadialGradient(X, Y, 10, X, Y, win[3] * 0.4); b.addColorStop(0, 'rgba(190,225,235,.5)'); b.addColorStop(1, 'rgba(190,225,235,0)'); c.fillStyle = b; c.fillRect(0, 0, W, H); } c.fillStyle = 'rgba(230,240,245,.5)'; for (let i = 0; i < 60; i++) c.fillRect(win[0] + ((i * 97.3) % win[2]), win[1] + ((((i * 53.7 - fall * 40 * (0.4 + i % 5 / 5)) % win[3]) + win[3]) % win[3]), 1.6, 1.6); c.restore(); }

layout(); addEventListener('resize', layout); new ResizeObserver(layout).observe(glass); document.fonts?.ready.then(() => { lastTape = -1; });
const m = location.hash.match(/^#(\d{1,5})m$/); if (m) { history.scrollRestoration = 'manual'; const to = () => { go(Math.min(MAX_D, +m[1]), false); view = readDepth(); }; to(); if (document.readyState !== 'complete') addEventListener('load', to, { once: true }); }
addEventListener('hashchange', () => { const k = location.hash.match(/^#(\d{1,5})m$/); if (k) go(+k[1]); });
if (sc) { const ids = [...new Set(['school', ...THINGS.map((t) => t.art)])]; const idle = window.requestIdleCallback || ((f) => setTimeout(f, 60)); const next = () => { const id = ids.shift(); if (id) { sc.build(id); setTimeout(() => idle(next), 420); } }; idle(next); } // 미리 빚어 둔다
loop({ render: frame });
if (!matchMedia('(hover:hover)').matches) $('#intro p').textContent = '창을 누르면 풍덩 뛰어들어요. 화면을 밀어 올리면 더 깊이 내려가요.';
window.__lab = { knock, get T() { return T; }, get hush() { return hush; }, get kick() { return cur?.actor?.kick?.k || ''; }, go, THINGS, found, get depth() { return depth; }, get view() { return view; }, get cur() { return cur; }, get lampOn() { return lampOn; }, get quality() { return quality; }, session, sc, aim };
