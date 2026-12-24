import { $, clamp, lerp, damp, loop, fitCanvas, audio, reduced, rng, savePNG, haptic, pointIn } from '../lib/kit.js';
import { fx } from '../lib/fx.js';
import { Flock, chalkPath, face, pigeon, worm } from './life.js';

/* ── 기록 ── 필드 이름(rx, col, clk, chp, cps)과 bests는 홈과 예전 기록이 함께 쓴다 */
const lab = window.WonderLab;
const bests = { ...(lab?.load()['human-benchmark']?.bests || {}) };
const today = {}, fresh = {};
const EV = [
  { k: 'rx', name: '출발 반응', bib: '출발', fmt: (v) => `${Math.round(v)} ms`, better: (a, b) => a < b, score: (v) => 1 - (v - 150) / 350, stage: '100미터 출발선' },
  { k: 'col', name: '색 찾기', bib: '색', fmt: (v) => `${v}단계`, better: (a, b) => a > b, score: (v) => v / 15, stage: '콩주머니' },
  { k: 'clk', name: '5초 감각', bib: '5초', fmt: (v) => `±${v.toFixed(2)}초`, better: (a, b) => a < b, score: (v) => 1 - v / 1.5, stage: '선생님의 초시계' },
  { k: 'chp', name: '숫자 기억', bib: '기억', fmt: (v) => `${v}개`, better: (a, b) => a > b, score: (v) => (v - 2) / 11, stage: '분필과 돌' },
  { k: 'cps', name: '박 터뜨리기', bib: '연타', fmt: (v) => `초당 ${v.toFixed(1)}번`, better: (a, b) => a > b, score: (v) => v / 13, stage: '박 터뜨리기' }
];
const byKey = Object.fromEntries(EV.map((e) => [e.k, e]));
const has = (o, k) => o[k] != null;
function keep(k, v) {
  const e = byKey[k];
  if (!has(today, k) || e.better(v, today[k])) today[k] = v;
  const isNew = !has(bests, k) || e.better(v, bests[k]);
  if (isNew) { bests[k] = v; fresh[k] = true; lab?.record({ bests: { ...bests } }); }
  paintBibs();
  return isNew;
}

/* ── 화면 조각 ── */
const big = $('#big'), msg = $('#msg'), acts = $('#acts'), grid = $('#grid'), sheet = $('#sheet');
function say(text, sub, buttons = []) {
  if (big.textContent !== text) { big.textContent = text; big.classList.remove('pop'); void big.offsetWidth; big.classList.add('pop'); }
  if (sub != null) msg.textContent = sub;
  acts.replaceChildren(...buttons.map(([label, fn, go]) => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = `k-btn${go ? ' k-btn--go' : ''}`; b.textContent = label;
    b.addEventListener('click', () => { audio.ensure(); fn(); });
    return b;
  }));
}
const bibs = $('#bibs');
EV.forEach((e, i) => {
  const b = document.createElement('button');
  b.type = 'button'; b.className = 'bib'; b.innerHTML = `${i + 1}<small>${e.bib}</small>`; b.setAttribute('aria-label', `${i + 1}번 ${e.name}`);
  b.addEventListener('click', () => { audio.ensure(); go(i); });
  bibs.append(b);
});
function paintBibs() {
  [...bibs.children].forEach((b, i) => { b.setAttribute('aria-current', String(i === cur)); b.classList.toggle('is-done', has(today, EV[i].k)); });
}
audio.bindMute($('#mute'));

/* ── 운동장 소리와 식구 ── */
const N = (o) => audio.noise(o), T = (o) => audio.tone(o), later2 = [];
const soon = (fn, ms) => later2.push(setTimeout(fn, ms));
const pop = (x, y, v, size = 26, color = '#fffdf5') => fx.pop(x, y, v, { color, edge: '#2c2a26', size, font: '"Do Hyeon", sans-serif' });
const snd = {
  whistle(n = 1) { for (let i = 0; i < n; i++) { const at = audio.now + i * 0.17, d = i === n - 1 ? 0.3 : 0.1; T({ freq: 2150, type: 'square', cutoff: 3600, at, dur: d, gain: 0.035 }); T({ freq: 2210, at, dur: d, gain: 0.05 }); N({ at, dur: d, freq: 2600, q: 5, gain: 0.05 }); } },
  coo(i = 0) { const f = 300 * 2 ** ([0, 2, 4, 7, 9, 12, 14, 16][i % 8] / 12); T({ freq: f, slideTo: f * 1.12, dur: 0.12, attack: 0.03, gain: 0.11, cutoff: 1500, send: 0.2 }); T({ freq: f * 1.1, slideTo: f * 0.86, at: audio.now + 0.13, dur: 0.24, attack: 0.03, gain: 0.12, cutoff: 1300, send: 0.25 }); },
  flap(n = 6) { for (let i = 0; i < n; i++) N({ at: audio.now + i * 0.055 + Math.random() * 0.02, dur: 0.05, freq: 700 + Math.random() * 500, q: 1.4, gain: 0.13 * (1 - i / n) + 0.02, pan: Math.random() - 0.5 }); },
  steps(n = 9) { for (let i = 0; i < n; i++) N({ at: audio.now + 0.05 + i * 0.085, dur: 0.045, band: 'lowpass', freq: 620, gain: 0.3 * (1 - i / n) + 0.03, pan: -0.3 + i / n }); },
  crowd(d = 1.3, g = 0.16) { N({ dur: d, attack: 0.12, freq: 1000, q: 0.7, gain: g, send: 0.3 }); for (let i = 0; i < 16; i++) N({ at: audio.now + 0.1 + Math.random() * d, dur: 0.03, freq: 1500 + Math.random() * 900, gain: 0.09, pan: Math.random() * 1.6 - 0.8 }); for (const f of [392, 494, 587]) T({ freq: f, slideTo: f * 1.12, type: 'sawtooth', cutoff: 1100, dur: d * 0.6, attack: 0.1, gain: 0.03, send: 0.4 }); },
  tada() { [[523, 0], [523, 0.11], [523, 0.22], [784, 0.33]].forEach(([f, d], i) => [1, 1.26, 1.5].forEach((k) => T({ freq: f * k, type: 'sawtooth', cutoff: 2300, at: audio.now + d, dur: i === 3 ? 0.6 : 0.1, attack: 0.012, gain: 0.05, send: 0.3 }))); },
  thud(g = 0.4) { T({ freq: 120, slideTo: 55, dur: 0.16, gain: g }); N({ dur: 0.1, band: 'lowpass', freq: 500, gain: g }); }
};
const birds = new Flock(reduced()), front = document.createElement('canvas'), fg = front.getContext('2d'); front.className = 'front'; front.setAttribute('aria-hidden', 'true'); document.body.append(front);
let bug = null, frontOn = false, trail = [], eye = [0, 0];
const centre = (el) => { const q = el.getBoundingClientRect(); return [q.left + q.width / 2, q.top + q.height / 2, el.offsetWidth || q.width]; };

/* ── 진행 ── */
let cur = 0, phase = 'idle', timer = 0;
const S = {}; // 종목별 장면 상태
const later = (fn, ms) => { clearTimeout(timer); timer = setTimeout(fn, ms); };
function go(i) {
  clearTimeout(timer); later2.splice(0).forEach(clearTimeout); bug = null; trail = []; birds.scare(view.w / 2, view.h, 1e9, 1.4, true); document.body.classList.remove('is-race');
  cur = i; phase = 'idle'; document.body.dataset.e = i; grid.hidden = true; grid.className = 'grid';
  $('#ev-name').textContent = `${i + 1}번 종목 ${EV[i].name}`;
  paintBibs();
  START[EV[i].k]();
}
function finish(v, line, { again = '다시 재기' } = {}) {
  phase = 'done';
  const e = EV[cur], isNew = v != null && keep(e.k, v);
  if (isNew) { audio.tone({ freq: 784, type: 'triangle', dur: 0.25, gain: 0.12, send: 0.4 }); audio.tone({ freq: 1047, type: 'triangle', at: audio.now + 0.12, dur: 0.4, gain: 0.12, send: 0.5 }); }
  const rest = EV.findIndex((x, i) => i > cur && !has(today, x.k));
  const next = rest >= 0 ? rest : EV.findIndex((x) => !has(today, x.k));
  const btns = [[again, () => go(cur)]];
  if (next >= 0) btns.push([`${next + 1}번 ${EV[next].name}로`.replace('반응로', '반응으로').replace('감각로', '감각으로').replace('기억로', '기억으로'), () => go(next), true]);
  else btns.push(['기록표 받기', openSheet, true]);
  say(big.textContent, `${line}${isNew ? '\n새 최고 기록이에요.' : ''}`, btns);
}

const START = {
  /* 1. 출발 반응 */
  rx() {
    Object.assign(S, { tries: [], flag: 0, run: null, x: 0, dust: [], fall: null, race: null, pace: 1 }); peckers();
    say('준비되면\n누르세요', '깃발이 올라가고 하늘이 바뀌는 순간 화면을 누르세요. 세 번 뛰어요.');
  },
  /* 2. 색 찾기 */
  col() {
    S.lvl = 1; phase = 'play';
    say('', '색이 다른 콩주머니 하나를 고르세요. 한 번 틀리면 끝나요.');
    dealBags();
  },
  /* 3. 5초 감각 */
  clk() {
    Object.assign(S, { t0: 0, sec: 0, cap: 0, capTo: 0, mood: 'look', gap: 0, sit: null });
    say('', '화면을 누르면 초시계가 가요. 곧 모자가 시계를 덮어요.\n5.00초라고 느낄 때 다시 누르세요.');
  },
  /* 4. 숫자 기억 */
  chp() {
    S.count = 4; phase = 'play'; dealStones();
  },
  /* 5. 박 터뜨리기 */
  cps() {
    Object.assign(S, { n: 0, bags: [], shake: 0, open: 0, conf: [], hits: 0, t0: 0, left: 5, beat: 0, rib: 0, last: 0 });
    say('', '5초 동안 화면을 빠르게 누르세요. 첫 번째 누름부터 시간을 재요.');
  }
};

/* 출발 */
function rxPress(at) {
  if (phase === 'idle' || phase === 'between') {
    phase = 'wait'; S.flag = 0; S.run = null; S.dust = []; S.fall = null; peckers();
    say('제자리에', `${S.tries.length + 1}번째 달리기. 깃발을 보세요.`);
    snd.whistle(); N({ dur: 0.12, band: 'lowpass', freq: 700, gain: 0.2 });
    S.goAt = performance.now() + (window.__lab.fast ? 300 : 1400 + Math.random() * 2400);
  } else if (phase === 'wait') {
    phase = 'between'; S.fall = 0; snd.whistle(3); soon(() => { snd.thud(); birds.scare(view.w * 0.3, view.h * 0.7); snd.flap(); }, 330); T({ freq: 520, slideTo: 130, type: 'triangle', dur: 0.34, gain: 0.1 });
    say('부정 출발', '깃발보다 먼저 나갔어요. 다시 누르면 제자리에 서요.');
    haptic(40);
  } else if (phase === 'go') {
    const ms = Math.round(at - S.shown);
    S.run = 0; S.runV = 0; haptic(12);
    S.pace = clamp(1.75 - ms / 420, 0.75, 1.5);
    if (ms < 100) { S.run = null; S.fall = 0; snd.whistle(3); soon(() => snd.thud(), 330); phase = 'between'; say(`${ms} ms`, '100 ms보다 빠르면 보고 누른 것이 아니라 미리 누른 것으로 봐요. 다시 뛰어요.'); return; }
    S.tries.push(ms); dash();
    if (S.tries.length < 3) { phase = 'between'; say(`${ms} ms`, `${3 - S.tries.length}번 남았어요. 누르면 다시 서요.`); }
    else {
      const best = Math.min(...S.tries);
      S.race = { t: -1, best: S.tries.indexOf(best), won: false }; say(`${ms} ms`); finish(best, `세 번 가운데 가장 빠른 기록 ${best} ms (${S.tries.join(', ')})`);
    }
  }
}

/** 앞마당에서 모이를 쪼는 비둘기 */
function peckers() { const n = view.w < 700 ? 4 : 7, H = horizon(); if (birds.b.filter((b) => b.mode !== 'fly').length) return; for (let i = 0; i < n; i++) { const m = view.w < 700, up = i % 2 === 0, x = view.w * (up ? 0.36 + (i / n) * 0.36 + Math.random() * 0.05 : view.h < 480 ? 0.06 + (i / n) * 0.24 : m ? 0.1 + (i / n) * 0.8 : 0.62 + (i / n) * 0.3), y = H + (view.h - H) * (up ? 0.07 + (i % 3) * 0.045 : m ? 0.53 : 0.5 + (i % 3) * 0.05), s = U() * 0.062; if (phase === 'idle' && !S.tries.length) birds.add({ x, y, s }); else birds.land(x, y, s, view.w, i * 0.05); } }
function dash() {
  const u = U(), x = view.w * (view.w < 700 ? 0.26 : 0.32), y = horizon() + (view.h - horizon()) * 0.42;
  N({ dur: 0.35, freq: 500, slideTo: 2200, gain: 0.3 }); snd.steps(); [0, 4, 7].forEach((k, i) => T({ freq: 392 * 2 ** ((k + S.tries.length * 2) / 12), type: 'triangle', at: audio.now + i * 0.06, dur: 0.3, gain: 0.1, send: 0.25 }));
  fx.burst(x, y, { kind: 'dust', colors: ['#f3dcae', '#e6c288'], n: 16, power: 0.9 }); fx.burst(x, y - 8, { kind: 'chip', colors: ['#b98a4e', '#8a6232', '#fff3d6'], n: 16, power: 0.9 }); fx.ring(x, y - u * 0.1, { color: '#fffdf5', r: u * 0.3, width: 8 }); soon(() => { if (birds.scare(x, y, 1e9, 1.2)) snd.flap(9); }, 90);
}

/* 색: 밝기만 OKLab에서 일정하게 달라지게 해 색상마다 난이도가 같다 */
function oklch(L, C, h) {
  const a = C * Math.cos(h), b = C * Math.sin(h);
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3, m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3, s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s];
}
const css = (rgb) => `rgb(${rgb.map((v) => Math.round(clamp(v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055) * 255)).join(' ')})`;
const inGamut = (rgb) => rgb.every((v) => v >= 0 && v <= 1);
function dealBags() {
  const n = Math.min(6, 2 + Math.floor((S.lvl + 1) / 2));
  const d = S.lvl <= 12 ? 0.135 - S.lvl * 0.009 : Math.max(0.009, 0.027 - (S.lvl - 12) * 0.003);
  const h = Math.random() * Math.PI * 2, L = 0.56;
  let C = 0.15;
  while (C > 0.02 && !(inGamut(oklch(L, C, h)) && inGamut(oklch(L + d, C, h)))) C -= 0.005;
  S.odd = Math.floor(Math.random() * n * n); S.lock = false;
  const base = css(oklch(L, C, h)), odd = css(oklch(L + d, C, h));
  grid.hidden = false; grid.className = 'grid bags'; void grid.offsetWidth; grid.classList.add('in');
  grid.style.gridTemplateColumns = `repeat(${n}, 1fr)`;
  grid.setAttribute('aria-label', `콩주머니 ${n * n}개`);
  grid.replaceChildren(...Array.from({ length: n * n }, (_, i) => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'bag'; b.style.setProperty('--c', i === S.odd ? odd : base); b.style.setProperty('--i', i);
    b.setAttribute('aria-label', `콩주머니 ${i + 1}`);
    b.addEventListener('click', () => pickBag(i));
    return b;
  }));
  msg.textContent = S.lvl === 1 ? msg.textContent : `${S.lvl}단계. 차이가 조금씩 줄어들어요.`;
}
function pickBag(i) {
  if (S.lock || phase !== 'play') return;
  audio.ensure();
  if (i === S.odd) {
    const el = grid.children[i], [x, y, q] = centre(el), c = el.style.getPropertyValue('--c'); haptic(8); fx.nice(S.lvl);
    for (let j = 0; j < 7; j++) N({ at: audio.now + j * 0.022 + Math.random() * 0.02, dur: 0.03, freq: 1500 + Math.random() * 2200, q: 3, gain: 0.16 }); N({ dur: 0.07, freq: 520, gain: 0.3 });
    fx.burst(x, y, { kind: 'chip', colors: [c, c, '#8a3f2a', '#f4e2b8', '#5b3a22'], n: 16 + Math.min(20, S.lvl * 2), power: 0.8 + Math.min(0.5, S.lvl * 0.04) }); fx.ring(x, y, { color: '#fffdf5', r: q * 1.5, width: 7 }); pop(x, y - q * 0.4, S.lvl % 5 ? `${S.lvl}` : `${S.lvl}단계`, 24 + Math.min(16, S.lvl * 1.5), '#ffe08a'); if (S.lvl % 5 === 0) { snd.crowd(0.9, 0.1); fx.cheer({ kind: 'chip', colors: [c, '#f4e2b8', '#8a3f2a', '#e9b52c'], n: 50, sound: false }); }
    keep('col', S.lvl); S.lvl++; dealBags();
  } else {
    S.lock = true; grid.classList.add('is-over'); grid.children[S.odd].classList.add('is-odd'); haptic(30);
    const got = S.lvl - 1, bag = grid.children[i], [x, y, q] = centre(bag), [ox, oy] = centre(grid.children[S.odd]), G = grid.getBoundingClientRect(); bag.classList.add('is-torn');
    N({ dur: 0.18, freq: 900, slideTo: 300, gain: 0.35 }); T({ freq: 180, type: 'triangle', dur: 0.3, gain: 0.12, slideTo: 110 }); for (let j = 0; j < 14; j++) N({ at: audio.now + 0.05 + j * 0.03, dur: 0.03, freq: 1300 + Math.random() * 2400, q: 3, gain: 0.12 });
    fx.burst(x, y, { kind: 'chip', colors: ['#8a3f2a', '#c65a3a', '#f4e2b8'], n: 34, power: 0.75 }); fx.shake(grid, 7);
    // 터진 콩에 비둘기가 찾은 단계만큼 모인다
    const n = Math.max(1, Math.min(got, 24)), s = clamp(G.width * 0.13, 34, 56); for (let j = 0; j < n; j++) { const a = j * 2.4, d = q * (0.25 + 0.5 * Math.sqrt(j)); let bx = clamp(x + Math.cos(a) * d, G.left + 14, G.right - 14), by = clamp(y + Math.sin(a) * d * 0.8 + 12, G.top + 30, G.bottom + 10); if (Math.hypot(bx - ox, by - s * 0.4 - oy) < q * 0.8) by += by > oy ? q * 0.8 : -q * 0.8; birds.land(bx, by, s, view.w, 0.35 + j * 0.13, (b) => { snd.coo(j); if (j === n - 1 && got) pop(clamp(b.x, 60, view.w - 60), b.y - s, `${got}마리`, 28, '#ffe08a'); else if (!got) pop(b.x, b.y - s, '구구', 24); }, bx < x ? 1 : -1); }
    finish(got || null, got ? `${got}단계까지 찾았어요. 표시한 콩주머니가 정답이에요.` : '표시한 콩주머니가 정답이에요. 한 번 더 해 보세요.');
  }
}

/* 5초 */
function clkPress(at) {
  if (phase === 'idle') {
    phase = 'run'; S.t0 = at; S.capTo = 0; S.cap = 0; S.mood = 'look'; S.gap = 0; S.sit = null; fx.ring(view.w / 2, view.h * 0.52, { color: '#fffdf5', r: view.w * 0.42, width: 7 }); T({ freq: 1500, dur: 0.05, gain: 0.1 });
    say('', '5.00초에 누르세요.');
    audio.noise({ dur: 0.03, freq: 3500, gain: 0.25, q: 3 }); haptic(10);
  } else if (phase === 'run' && at - S.t0 > 250) {
    S.sec = (at - S.t0) / 1000; S.capTo = 0;
    audio.noise({ dur: 0.03, freq: 2600, gain: 0.3, q: 3 }); haptic(16);
    const d = S.sec - 5; ding(d);
    say(`${S.sec.toFixed(2)}초`);
    finish(Math.abs(d), Math.abs(d) < 0.005 ? '정확히 5.00초예요.' : `${Math.abs(d).toFixed(2)}초 ${d < 0 ? '빨랐어요' : '늦었어요'}.`);
  }
}

/** 시계가 얼굴로 답한다. 5초에 가까울수록 크게 */
function ding(d) {
  const e = Math.abs(d), x = view.w / 2, y = view.h * 0.52, r = Math.min(view.w * 0.36, view.h * 0.235); S.gap = 0.001; S.mood = e < 0.35 ? 'joy' : d > 0 ? 'sleep' : 'wow'; if (S.sit) { S.sit = null; birds.burst(x, y - r * 0.8, 1, r * 0.42); snd.flap(7); }
  [0, 0.09, 0.18, 0.27].forEach((q, i) => { T({ freq: 1568, at: audio.now + q, dur: 0.32, gain: 0.07 * (1 - i * 0.15), send: 0.3 }); T({ freq: 2093 * 1.5, at: audio.now + q, dur: 0.12, gain: 0.025 }); });
  if (e < 0.35) { const k = 1 - e / 0.35; soon(() => { snd.tada(); if (e < 0.1) snd.crowd(1.4); }, 380); fx.shake(cv, 4 + k * 7); fx.ring(x, y, { color: '#ffe08a', r: r * 1.9, width: 12 }); fx.burst(x, y, { kind: 'star', colors: ['#ffe08a', '#fffdf5', '#d23f2b', '#e9b52c'], n: 24 + Math.round(k * 50), power: 1.2 + k * 0.5 }); }
  else if (d > 0) soon(() => { T({ freq: 420, slideTo: 210, type: 'triangle', dur: 0.9, attack: 0.2, gain: 0.12, cutoff: 1100 }); [0.4, 1.3, 2.2].forEach((q) => soon(() => { if (EV[cur].k === 'clk') { pop(x + r * 0.4, y - r * 0.35, '쿨', 26, '#dfe9f2'); N({ dur: 0.5, attack: 0.2, freq: 300, gain: 0.12 }); } }, q * 1000)); }, 300);
  else soon(() => { [0, 0.1, 0.2].forEach((q, i) => T({ freq: 500 + i * 160, slideTo: 820 + i * 160, type: 'triangle', at: audio.now + q, dur: 0.09, gain: 0.1 })); pop(x, y - r * 0.6, '벌써요?', 28); fx.shake(cv, 5); }, 260);
}

/* 숫자 기억 */
function dealStones() {
  const cells = Array(20).fill(0), pos = Array.from({ length: 20 }, (_, i) => i);
  for (let i = 19; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [pos[i], pos[j]] = [pos[j], pos[i]]; }
  for (let n = 1; n <= S.count; n++) cells[pos[n]] = n;
  Object.assign(S, { next: 1, lock: false, cells, path: [], seg: 1, glow: 0 }); if (S.count === 4) S.arts = []; for (let i = 0; i < Math.min(8, S.count); i++) N({ at: audio.now + i * 0.045, dur: 0.05, freq: 3200 + Math.random() * 900, q: 2, gain: 0.07 });
  say('', `숫자 ${S.count}개. 자리를 외운 뒤 1부터 차례로 누르세요. 1을 누르면 나머지는 돌로 덮여요.`);
  grid.hidden = false; grid.className = 'grid chalk'; grid.style.gridTemplateColumns = '';
  grid.replaceChildren(...cells.map((n, i) => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = `stone${n ? '' : ' is-gone'}`; b.style.setProperty('--r', `${(i * 47) % 40 - 20}deg`); b.style.setProperty('--i', n);
    b.innerHTML = n ? `<span>${n}</span>` : ''; b.dataset.n = n;
    b.setAttribute('aria-label', n ? `${Math.floor(i / 5) + 1}행 ${(i % 5) + 1}열, 숫자 ${n}` : '빈칸');
    if (n) b.addEventListener('click', () => pickStone(n, b));
    return b;
  }));
}
function pickStone(n, b) {
  if (S.lock || phase !== 'play') return;
  audio.ensure();
  const all = [...grid.querySelectorAll('.stone:not(.is-gone)')];
  if (n === S.next) {
    if (n === 1) all.forEach((el) => { if (el !== b) { el.classList.add('is-mask'); el.setAttribute('aria-label', el.getAttribute('aria-label').split(',')[0]); } });
    const [x, y, q] = centre(b); S.path.push([x, y]); S.seg = 0; fx.burst(x, y, { kind: 'dust', colors: ['#fffef6', '#f3e6c4'], n: 6, power: 0.5 }); fx.ring(x, y, { color: '#fffef6', r: q * 0.9, width: 5 }); if (n > 1) fx.burst(x, y, { kind: 'chip', colors: ['#c4c2b8', '#8f8c82', '#67645c'], n: 7, power: 0.6 }); else N({ dur: 0.16, band: 'lowpass', freq: 480, gain: 0.35 });
    b.classList.add('is-gone'); S.next++;
    audio.noise({ dur: 0.05, freq: 1200, gain: 0.25, q: 4 }); const f = 330 * 2 ** ([0, 2, 4, 7, 9][(n - 1) % 5] / 12 + Math.floor((n - 1) / 5)); T({ freq: f, type: 'triangle', dur: 0.3, gain: 0.12, send: 0.3 }); T({ freq: f * 4, dur: 0.06, gain: 0.03 }); haptic(6);
    if (S.next > S.count) {
      S.lock = true; keep('chp', S.count);
      if (S.count === 16) { clearChalk(); fx.cheer({ kind: 'star', colors: ['#ffe08a', '#fffdf5', '#e9b52c'] }); finish(16, '준비한 숫자 16개를 모두 외웠어요.'); return; }
      msg.textContent = `${S.count}개를 모두 기억했어요.`; clearChalk();
      S.count++; later(dealStones, 650);
    }
  } else {
    S.lock = true; b.classList.add('is-miss'); all.forEach((el) => el.classList.remove('is-mask'));
    const q = centre(b); bug = { x: q[0], y: q[1], s: q[2] * 0.72, t: 0 }; [...grid.children].find((el) => +el.dataset.n === S.next)?.classList.add('is-next'); N({ dur: 0.14, band: 'lowpass', freq: 420, gain: 0.4 }); T({ freq: 260, slideTo: 760, type: 'triangle', dur: 0.2, gain: 0.12 }); T({ freq: 900, slideTo: 620, at: audio.now + 0.24, dur: 0.16, gain: 0.08 }); fx.burst(q[0], q[1], { kind: 'chip', colors: ['#b98a4e', '#8a6232', '#67645c'], n: 18, power: 0.7 }); soon(() => pop(q[0], q[1] - q[2] * 0.75, '여긴 제 방이에요', 21), 300); soon(() => birds.land(clamp(q[0] + (q[0] < view.w / 2 ? 1 : -1) * q[2] * 1.05, 40, view.w - 40), q[1] + q[2] * 0.4, q[2] * 0.75, view.w, 0, () => { snd.coo(0); if (bug) bug.hide = bug.t; }, q[0] < view.w / 2 ? -1 : 1), 1500); haptic(30);
    const got = S.count - 1;
    finish(got >= 4 ? got : null, got >= 4 ? `${S.next}번 차례였어요. ${got}개까지 기억했어요.` : `${S.next}번 차례였어요. 4개부터 다시 해 보세요.`);
  }
}

/** 다 외우면 숫자길이 빛나고 작은 그림으로 남는다 */
function clearChalk() { S.glow = 1; const P = S.path.slice(), xs = P.map((p) => p[0]), ys = P.map((p) => p[1]), x0 = Math.min(...xs), y0 = Math.min(...ys), d = Math.max(Math.max(...xs) - x0, Math.max(...ys) - y0, 1); (S.arts ||= []).push(P.map(([x, y]) => [(x - x0) / d, (y - y0) / d])); S.artT = 0; P.forEach(([x, y], i) => soon(() => { fx.ring(x, y, { color: '#ffe08a', r: 34, width: 5, life: 0.4 }); fx.burst(x, y, { kind: 'star', colors: ['#ffe08a', '#fffef6'], n: 3, power: 0.45 }); }, i * 28)); fx.nice(S.count - 3); pop(view.w / 2, view.h * 0.5, `${S.count}개`, 40 + S.count, '#ffe08a'); }

/* 박 */
function cpsPress(at, p) {
  if (phase === 'idle') { phase = 'run'; S.t0 = at; S.n = 0; msg.textContent = '계속 누르세요.'; }
  if (phase !== 'run') return;
  if (at - S.t0 >= 5000) return;
  S.n++;
  S.bags.push({ t: 0, side: S.n % 2 ? -1 : 1, off: Math.random() * 2 - 1, px: p?.x, py: p?.y, c: S.n % 2 ? '#1f4f8f' : '#fffdf5', spin: Math.random() * 9 });
  S.beat = 1; if (p) fx.ring(p.x, p.y, { color: S.n % 2 ? '#1f4f8f' : '#fffdf5', r: 34, width: 5, life: 0.28 }); N({ dur: 0.05, freq: 900 + Math.random() * 500, gain: 0.12 }); T({ freq: 220 * 2 ** (Math.min(S.n, 60) / 30), type: 'triangle', dur: 0.06, gain: 0.07 }); haptic(4); if (S.n % 10 === 0) { fx.nice(S.n / 10); pop(view.w / 2, view.h * (view.w < 760 ? 0.33 : 0.32) - U() * 0.17, `${S.n}`, 34 + S.n * 0.2, '#ffe08a'); }
}
function cpsEnd() {
  const v = S.n / 5; S.left = 0;
  phase = 'burst'; S.open = 0.0001;
  const gx = view.w / 2, gy = view.h * (view.w < 760 ? 0.33 : 0.32), k = clamp(S.n / 40); N({ dur: 0.5, freq: 900, slideTo: 200, gain: 0.5, send: 0.5 }); snd.thud(0.4); snd.flap(12); soon(() => snd.crowd(1.8, 0.2), 120); soon(() => snd.tada(), 260);
  fx.shake(cv, 8 + k * 8, 380); fx.ring(gx, gy, { color: '#ffe08a', r: U() * 0.7, width: 16, life: 0.7 }); fx.burst(gx, gy, { kind: 'petal', colors: ['#f7a9b8', '#fffdf5', '#e9b52c', '#d23f2b'], n: 30 + Math.round(k * 70), power: 1.5 }); birds.burst(gx, gy, 3 + Math.round(k * 13), U() * 0.075); S.rib = 0.001;
  [523, 659, 784, 1047].forEach((f, i) => audio.tone({ freq: f, type: 'triangle', at: audio.now + 0.15 + i * 0.09, dur: 0.5, gain: 0.1, send: 0.5 }));
  haptic(60);
  const r = Math.random;
  for (let i = 0; i < (reduced() ? 40 : 170); i++) S.conf.push({ x: r() * 0.3 - 0.15, y: 0, vx: (r() - 0.5) * 1.4, vy: -r() * 0.9, a: r() * 6, va: (r() - 0.5) * 12, c: ['#d23f2b', '#1f4f8f', '#e9b52c', '#fffdf5', '#3f8f5b'][i % 5], s: 0.6 + r() * 0.8 });
  later(() => finish(v, `5초 동안 ${S.n}번, 초당 ${v.toFixed(1)}번 눌렀어요.`), 900);
}

/* ── 입력 ── */
const PRESS = { rx: rxPress, clk: clkPress, cps: cpsPress };
function press(at, p) { audio.ensure(); if (sheet.hidden) PRESS[EV[cur].k]?.(Math.min(at || performance.now(), performance.now()), p); }
let scr = 0;
$('#cv').addEventListener('pointerdown', (e) => { e.preventDefault(); const p = pointIn($('#cv'), e); if (sheet.hidden && (phase === 'done' || phase === 'burst' || !PRESS[EV[cur].k])) stomp(p); else press(e.timeStamp, p); trail = [{ ...p, t: 0 }]; });
/** 잴 것이 없을 때 땅을 누르면 흙먼지가 나고 비둘기가 비켜난다 */
function stomp(p) { audio.ensure(); snd.thud(0.22); fx.burst(p.x, p.y, { kind: 'dust', colors: ['#f3dcae', '#e6c288'], n: 7, power: 0.5 }); fx.burst(p.x, p.y, { kind: 'chip', colors: ['#b98a4e', '#8a6232'], n: 7, power: 0.5 }); if (birds.scare(p.x, p.y, 90)) { snd.flap(); soon(() => snd.coo(2), 120); } S.hop = 1; }
window.addEventListener('pointermove', (e) => { const p = pointIn($('#cv'), e); eye = [p.x, p.y]; if (!e.buttons || !trail.length || e.target.id !== 'cv') return; const q = trail.at(-1); if (Math.hypot(p.x - q.x, p.y - q.y) < 7) return; trail.push({ ...p, t: 0 }); if (trail.length > 90) trail.shift(); if (performance.now() - scr > 85) { scr = performance.now(); N({ dur: 0.09, freq: 1500 + Math.random() * 700, q: 0.9, gain: 0.13, pan: p.x / view.w * 1.4 - 0.7 }); } });
window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !sheet.hidden) { closeSheet(); return; }
  if ((e.key !== ' ' && e.key !== 'Enter') || e.repeat || e.target.closest?.('button')) return;
  e.preventDefault(); press(e.timeStamp);
});

/* ── 기록표 ── */
const pt = (i, r) => { const a = -Math.PI / 2 + (i * Math.PI * 2) / 5; return [Math.cos(a) * r, Math.sin(a) * r]; };
const poly = (f) => EV.map((_, i) => pt(i, f(i)).map((v) => v.toFixed(1)).join()).join(' ');
const sc = (o, e) => (has(o, e.k) ? clamp(e.score(o[e.k]), 0.04, 1) : 0);
let lastFocus = null, carry = null;
function openSheet() {
  lastFocus = document.activeElement;
  $('#card-date').textContent = new Date().toLocaleDateString('ko-KR', { year: 'numeric', month: 'long', day: 'numeric' });
  $('#rows').innerHTML = EV.map((e) => `<tr><th scope="row">${e.name}</th><td class="${fresh[e.k] ? 'is-new' : ''}">${has(today, e.k) ? e.fmt(today[e.k]) : '-'}</td><td>${has(bests, e.k) ? e.fmt(bests[e.k]) : '-'}</td></tr>`).join('');
  $('#radar').innerHTML = `${[0.25, 0.5, 0.75, 1].map((k) => `<polygon points="${poly(() => 88 * k)}" fill="none" stroke="#2c2a26" stroke-opacity="${k === 1 ? 0.9 : 0.28}"/>`).join('')}
    ${EV.map((_, i) => { const [x, y] = pt(i, 88); return `<path d="M0 0L${x} ${y}" stroke="#2c2a26" stroke-opacity=".28"/>`; }).join('')}
    <polygon points="${poly((i) => 88 * sc(bests, EV[i]))}" fill="none" stroke="#c22f1c" stroke-width="2" stroke-dasharray="4 4"/>
    <polygon points="${poly((i) => 88 * sc(today, EV[i]))}" fill="#1f4f8f" fill-opacity=".25" stroke="#1f4f8f" stroke-width="3" stroke-linejoin="round"/>
    ${EV.map((e, i) => { const [x, y] = pt(i, 104); return `<text x="${x}" y="${y + 5}" text-anchor="middle">${e.bib}</text>`; }).join('')}`;
  const all = EV.every((e) => has(today, e.k)), st = $('#stamp'), calm = reduced(), shape = $('#radar').children[7]; birds.clear(); later2.splice(0).forEach(clearTimeout);
  st.hidden = !all; st.classList.toggle('hit', all); [...$('#rows').rows].forEach((q, i) => q.cells[1].style.setProperty('--d', `${0.12 + i * 0.16}s`)); $('#radar').classList.toggle('draw', !calm);
  document.body.classList.add('is-sheet'); sheet.hidden = false; sheet.scrollTop = 0; $('#share').focus({ preventScroll: true });
  // 오각형이 종목마다 하나씩 뻗어 나온다
  if (!calm) { const t0 = performance.now(), grow = () => { if (sheet.hidden) return; const t = (performance.now() - t0) / 1000; shape.setAttribute('points', poly((i) => { const k = clamp((t - 0.12 - i * 0.16) / 0.3), e = 1 + 2.7 * (k - 1) ** 3 + 1.7 * (k - 1) ** 2; return 88 * sc(today, EV[i]) * (k ? e : 0); })); if (t < 1.4) requestAnimationFrame(grow); }; grow(); }
  EV.forEach((e, i) => { if (!has(today, e.k)) return; const at = audio.now + (calm ? 0 : 0.14 + i * 0.16), k = sc(today, e); T({ freq: 330 * 2 ** (Math.round(k * 12) / 12), type: 'triangle', at, dur: 0.35, gain: 0.1, send: 0.3 }); N({ at, dur: 0.1, freq: 3000, q: 2, gain: 0.06 }); });
  if (all) { const hit = () => { snd.thud(0.6); fx.shake($('.card'), 6); const [x, y, q] = centre(st); if (y < view.h - 30) { fx.ring(x, y, { color: '#c22f1c', r: q * 1.1, width: 7 }); fx.burst(x, y, { kind: 'paper', colors: ['#c22f1c', '#1f4f8f', '#e9b52c', '#3f8f5b', '#fffdf5'], n: 46, power: 1.1 }); } snd.tada(); snd.crowd(1.6, 0.14); const c = $('.card').getBoundingClientRect(), s = 40; for (let i = 0; i < 5; i++) birds.land(c.left + c.width * (0.12 + i * 0.19), Math.max(s, c.top + 4), s, view.w, 0.2 + i * 0.12, (b) => { b.still = true; b.love = 1; snd.coo(i); }, i < 2 ? 1 : -1); }; if (calm) hit(); else { carry = { t: 0 }; later2.push(setTimeout(hit, 1050)); } }
}
function closeSheet() { document.body.classList.remove('is-sheet'); sheet.hidden = true; birds.scare(view.w / 2, view.h); carry = null; lastFocus?.focus?.(); }
$('#close').onclick = closeSheet;
$('#again').onclick = () => { closeSheet(); for (const k in today) { delete today[k]; delete fresh[k]; } go(0); };
$('#share').onclick = () => lab?.share({ title: '체력장 기록표', text: `[체력장 기록표]\n${EV.filter((e) => has(today, e.k)).map((e) => `${e.name}: ${e.fmt(today[e.k])}`).join('\n')}` });
$('#save').onclick = async () => {
  const c = document.createElement('canvas'), W = 1080, H = 1350; c.width = W; c.height = H;
  const x = c.getContext('2d'); await document.fonts.ready;
  x.fillStyle = '#f7efd9'; x.fillRect(0, 0, W, H); x.strokeStyle = '#2c2a26'; x.lineWidth = 4; x.strokeRect(40, 40, W - 80, H - 80);
  x.fillStyle = '#2c2a26'; x.textAlign = 'center'; x.font = '84px "Do Hyeon"'; x.fillText('체력장 기록표', W / 2, 150);
  x.fillStyle = '#1f4f8f'; x.font = '46px "Nanum Pen Script"'; x.fillText($('#card-date').textContent, W / 2, 210);
  const Y = 560, R = 250, P = (i, r) => { const p = pt(i, r); return [W / 2 + p[0], Y + p[1]]; };
  const ring = (f) => { x.beginPath(); EV.forEach((_, i) => x.lineTo(...P(i, f(i)))); x.closePath(); };
  x.strokeStyle = 'rgba(44,42,38,.4)'; x.lineWidth = 2; for (const k of [0.25, 0.5, 0.75, 1]) { ring(() => R * k); x.stroke(); }
  EV.forEach((e, i) => { x.beginPath(); x.moveTo(W / 2, Y); x.lineTo(...P(i, R)); x.stroke(); });
  ring((i) => R * sc(today, EV[i])); x.fillStyle = 'rgba(31,79,143,.28)'; x.fill(); x.strokeStyle = '#1f4f8f'; x.lineWidth = 7; x.lineJoin = 'round'; x.stroke();
  x.fillStyle = '#2c2a26'; x.font = '700 32px "Gothic A1"'; EV.forEach((e, i) => { const [a, b] = P(i, R + 44); x.fillText(e.bib, a, b + 12); });
  EV.forEach((e, i) => { const y = 880 + i * 74; x.strokeStyle = '#2c2a26'; x.lineWidth = 2; x.strokeRect(150, y, 780, 74); x.textAlign = 'left'; x.fillStyle = '#2c2a26'; x.font = '700 32px "Gothic A1"'; x.fillText(e.name, 180, y + 48); x.textAlign = 'right'; x.fillStyle = '#1f4f8f'; x.font = '54px "Nanum Pen Script"'; x.fillText(has(today, e.k) ? e.fmt(today[e.k]) : '-', 900, y + 53); });
  x.textAlign = 'center'; x.fillStyle = '#5b5346'; x.font = '500 22px "Gothic A1"'; x.fillText('오각형 눈금은 이 놀이에서 정한 것이에요 · 이상한 실험실', W / 2, 1290);
  savePNG(c, 'fitness-card');
};

/* ── 운동장 그림 ── */
const cv = $('#cv'), ctx = cv.getContext('2d');
const INK = '#2c2a26', SKIN = '#eebd92';
let bg = null, top = null;
const view = fitCanvas(cv, { ctx, onResize: () => { bg = top = null; front.width = cv.width; front.height = cv.height; fg.setTransform(cv.width / Math.max(1, cv.clientWidth), 0, 0, cv.height / Math.max(1, cv.clientHeight), 0, 0); } });
const layer = (draw) => { const c = document.createElement('canvas'); c.width = cv.width; c.height = cv.height; const x = c.getContext('2d'); x.scale(view.dpr, view.dpr); draw(x, view.w, view.h); return c; };
const horizon = () => view.h * (view.w < 700 ? 0.46 : 0.5);
const U = () => Math.min(view.w * 1.25, view.h);

function soil(x, w, y0, y1, seed) {
  const r = rng(seed), g = x.createLinearGradient(0, y0, 0, y1);
  g.addColorStop(0, '#e3c08a'); g.addColorStop(1, '#c99a5c'); x.fillStyle = g; x.fillRect(0, y0, w, y1 - y0);
  for (let i = 0, n = (w * (y1 - y0)) / 260; i < n; i++) {
    const k = r(), y = lerp(y0, y1, r()); x.fillStyle = k < 0.5 ? 'rgba(120,78,30,.22)' : 'rgba(255,240,205,.32)';
    x.fillRect(r() * w, y, 1 + r() * 2.6, 1 + r() * 1.4);
  }
}
function yard(x, w, h) {
  const H = horizon(), r = rng(9), u = U();
  let g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#6fb0b4'); g.addColorStop(1, '#dbe7cf'); x.fillStyle = g; x.fillRect(0, 0, w, H);
  // 산
  for (const [c, a, y] of [['#8fb7a4', 0.12, 0.13], ['#6d9f86', 0.09, 0.05]]) {
    x.fillStyle = c; x.beginPath(); x.moveTo(0, H);
    for (let i = 0; i <= 40; i++) x.lineTo((w * i) / 40, H - u * (y + a * (0.5 + 0.5 * Math.sin(i * 0.42 + a * 60) * Math.cos(i * 0.17))));
    x.lineTo(w, H); x.fill();
  }
  // 학교 건물
  const bw = Math.min(w * 0.86, u * 1.05), bh = u * 0.17, bx = w / 2 - bw / 2, by = H - bh;
  x.lineWidth = 2; x.strokeStyle = INK; x.fillStyle = '#f0e2bd'; x.fillRect(bx, by, bw, bh); x.strokeRect(bx, by, bw, bh);
  x.fillStyle = '#b9503a'; x.fillRect(bx - 5, by - 9, bw + 10, 10); x.strokeRect(bx - 5, by - 9, bw + 10, 10);
  const cw = u * 0.17; x.fillStyle = '#f0e2bd'; x.fillRect(w / 2 - cw / 2, by - u * 0.075, cw, bh + u * 0.075); x.strokeRect(w / 2 - cw / 2, by - u * 0.075, cw, bh + u * 0.075);
  x.fillStyle = '#b9503a'; x.beginPath(); x.moveTo(w / 2 - cw * 0.62, by - u * 0.073); x.lineTo(w / 2, by - u * 0.13); x.lineTo(w / 2 + cw * 0.62, by - u * 0.073); x.closePath(); x.fill(); x.stroke();
  x.fillStyle = '#fffdf5'; x.beginPath(); x.arc(w / 2, by - u * 0.035, u * 0.026, 0, 7); x.fill(); x.stroke();
  x.beginPath(); x.moveTo(w / 2, by - u * 0.035); x.lineTo(w / 2, by - u * 0.053); x.moveTo(w / 2, by - u * 0.035); x.lineTo(w / 2 + u * 0.012, by - u * 0.03); x.stroke();
  const n = Math.floor(bw / (u * 0.062));
  for (let f = 0; f < 2; f++) for (let i = 0; i < n; i++) {
    const wx = bx + ((i + 0.5) * bw) / n; if (Math.abs(wx - w / 2) < cw * 0.6) continue;
    const ww = u * 0.04, hh = u * 0.045, wy = by + u * (0.025 + f * 0.072);
    x.fillStyle = r() < 0.2 ? '#f7dd8c' : '#5d8f98'; x.fillRect(wx - ww / 2, wy, ww, hh); x.strokeRect(wx - ww / 2, wy, ww, hh);
    x.beginPath(); x.moveTo(wx, wy); x.lineTo(wx, wy + hh); x.stroke();
  }
  x.fillStyle = '#7a4a34'; x.fillRect(w / 2 - u * 0.03, H - u * 0.08, u * 0.06, u * 0.08); x.strokeRect(w / 2 - u * 0.03, H - u * 0.08, u * 0.06, u * 0.08);
  // 플라타너스
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) {
    const tx = w / 2 + s * (bw / 2 + u * 0.03 + i * u * 0.13), k = u * (0.075 + r() * 0.025);
    x.fillStyle = '#7a5a3a'; x.fillRect(tx - 4, H - k * 1.4, 8, k * 1.4);
    for (const [ox, oy, q, c] of [[0, -2.1, 1, '#4d7f4c'], [-0.6, -1.6, 0.8, '#447345'], [0.6, -1.6, 0.8, '#5b8f55'], [0.1, -2.4, 0.6, '#76a764']]) { x.fillStyle = c; x.beginPath(); x.arc(tx + ox * k, H + oy * k, q * k, 0, 7); x.fill(); }
  }
  soil(x, w, H, h, 4);
  x.fillStyle = 'rgba(90,60,25,.25)'; x.fillRect(0, H, w, 3);
}
const chalk = (x, w = 5) => { x.strokeStyle = 'rgba(255,253,245,.9)'; x.lineWidth = w; x.lineCap = 'round'; };

function limb(x, y, a, l, b, m, w, c, c2 = c) {
  const x1 = x + Math.sin(a) * l, y1 = y + Math.cos(a) * l, x2 = x1 + Math.sin(b) * m, y2 = y1 + Math.cos(b) * m;
  ctx.lineCap = ctx.lineJoin = 'round';
  ctx.strokeStyle = INK; ctx.lineWidth = w + 4; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
  ctx.lineWidth = w; ctx.strokeStyle = c2; ctx.stroke();
  const q = c2 !== c && l > m * 0.99 && w > 0 ? 0.62 : 0.55, ex = x + Math.sin(a) * l * q, ey = y + Math.cos(a) * l * q;
  ctx.lineCap = 'butt'; for (const [col, lw] of [[INK, w * 1.5 + 4], [c, w * 1.5]]) { ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(ex + (col === INK ? Math.sin(a) * 2 : 0), ey + (col === INK ? Math.cos(a) * 2 : 0)); ctx.stroke(); }
  ctx.lineCap = 'round';
  return [x2, y2];
}
/** 아이. (x, y)는 발밑, s는 키. band는 머리띠 색 */
function kid(x, y, s, { pose = 'stand', ph = 0, band = '#1f4f8f', dir = 1, girl = false, arm = null, rot = 0, mood = '' } = {}) {
  ctx.save(); ctx.translate(x, y); ctx.scale(dir, 1);
  ctx.fillStyle = 'rgba(80,50,15,.28)'; ctx.beginPath(); ctx.ellipse(rot * s * 0.3, 2, s * (0.2 + rot * 0.16), s * 0.035, 0, 0, 7); ctx.fill(); if (rot) { ctx.translate(0, -rot * s * 0.06); ctx.rotate(rot); }
  const W = s * 0.072, leg = s * 0.22, ar = s * 0.15;
  let hip = -s * 0.43, lean = 0, L = [0.06, 0.04], R = [-0.06, -0.04], A = [0.25, 0.1], B = [-0.25, -0.1];
  if (pose === 'run') { const k = Math.sin(ph), j = Math.cos(ph); hip -= Math.abs(j) * s * 0.03; lean = 0.24; L = [k * 0.95, k * 0.95 - 0.25 - Math.max(0, j) * 0.95]; R = [-k * 0.95, -k * 0.95 - 0.25 - Math.max(0, -j) * 0.95]; A = [-k * 1.1, -k * 1.1 + 1.4]; B = [k * 1.1, k * 1.1 + 1.4]; }
  if (pose === 'ready') { hip = -s * 0.33 + Math.sin(ph) * s * 0.004; lean = 0.95; L = [1.05, -0.35]; R = [-0.25, -0.95]; A = [0.25, 0.05]; B = [0.05, -0.05]; }
  if (pose === 'cheer') { hip -= Math.abs(Math.sin(ph)) * s * 0.1; A = [2.7, 2.9]; B = [-2.7, -2.9]; }
  if (arm) A = arm;
  const nx = Math.sin(lean) * s * 0.27, ny = hip - Math.cos(lean) * s * 0.27;
  const shorts = girl ? '#b2362a' : '#26456f';
  limb(nx, ny + s * 0.03, B[0], ar, B[1], ar, W * 0.8, '#e9e2cf', SKIN);
  limb(-s * 0.03, hip, R[0], leg, R[1], leg, W, shorts, SKIN);
  limb(s * 0.03, hip, L[0], leg, L[1], leg, W, shorts, SKIN);
  ctx.strokeStyle = INK; ctx.lineCap = 'round'; ctx.lineWidth = s * 0.17 + 4; ctx.beginPath(); ctx.moveTo(0, hip - s * 0.02); ctx.lineTo(nx, ny + s * 0.04); ctx.stroke();
  ctx.strokeStyle = '#fffdf5'; ctx.lineWidth = s * 0.17; ctx.stroke();
  ctx.fillStyle = shorts; ctx.beginPath(); ctx.arc(0, hip, s * 0.088, 0, 7); ctx.fill();
  limb(nx, ny + s * 0.03, A[0], ar, A[1], ar, W * 0.8, '#fffdf5', SKIN);
  const hx = nx + Math.sin(lean) * s * 0.13 + s * 0.02, hy = ny - s * 0.12, r = s * 0.125;
  ctx.lineWidth = 2.4; ctx.strokeStyle = INK;
  ctx.fillStyle = '#26211c'; ctx.beginPath(); ctx.arc(hx - r * 0.12, hy - r * 0.12, r * 1.1, 0, 7); ctx.fill();
  if (girl) { ctx.beginPath(); ctx.arc(hx - r * 0.9, hy + r * 0.6, r * 0.45, 0, 7); ctx.fill(); }
  ctx.fillStyle = SKIN; ctx.beginPath(); ctx.arc(hx + r * 0.12, hy + r * 0.1, r * 0.92, 0, 7); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#26211c'; ctx.beginPath(); ctx.arc(hx, hy - r * 0.12, r * 1.02, Math.PI * 1.02, Math.PI * 1.98); ctx.fill();
  ctx.strokeStyle = band; ctx.lineWidth = r * 0.34; ctx.lineCap = 'butt'; ctx.beginPath(); ctx.moveTo(hx - r * 1.05, hy - r * 0.16); ctx.lineTo(hx + r * 1.05, hy - r * 0.22); ctx.stroke();
  ctx.fillStyle = INK; for (const e of [0.2, 0.72]) { const ex = hx + r * e, ey = hy + r * 0.2, q = r * 0.13; ctx.strokeStyle = INK; ctx.lineWidth = 2.2; ctx.beginPath(); if (mood === 'dizzy') { ctx.moveTo(ex - q, ey - q); ctx.lineTo(ex + q, ey + q); ctx.moveTo(ex + q, ey - q); ctx.lineTo(ex - q, ey + q); ctx.stroke(); } else if (mood === 'joy') { ctx.arc(ex, ey + q * 0.6, q * 1.1, Math.PI, 0); ctx.stroke(); } else { ctx.arc(ex, ey, r * 0.09, 0, 7); ctx.fill(); } }
  ctx.fillStyle = 'rgba(214,92,62,.45)'; ctx.beginPath(); ctx.arc(hx + r * 0.1, hy + r * 0.5, r * 0.17, 0, 7); ctx.fill();
  ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(hx + r * 0.46, hy + r * 0.45, r * 0.18, 0.2, 2.9); ctx.stroke();
  ctx.restore();
}
function bunting(t) {
  const { w } = view, cols = ['#d23f2b', '#fffdf5', '#1f4f8f', '#e9b52c', '#3f8f5b'], y0 = w < 760 ? 118 : 74;
  for (const [a, b, sag] of [[-20, w * 0.52, w < 760 ? 18 : 46], [w * 0.48, w + 20, w < 760 ? 22 : 52]]) {
    const n = Math.max(6, Math.round((b - a) / 46));
    ctx.strokeStyle = INK; ctx.lineWidth = 1.5; ctx.beginPath();
    const P = (k) => [lerp(a, b, k), y0 + sag * 4 * k * (1 - k) + Math.sin(t * 1.3 + k * 5) * 2];
    for (let i = 0; i <= 24; i++) ctx.lineTo(...P(i / 24)); ctx.stroke();
    for (let i = 0; i < n; i++) {
      const [x, y] = P((i + 0.5) / n), s = Math.sin(t * 2.6 + i * 1.1) * 0.22;
      ctx.save(); ctx.translate(x, y); ctx.transform(1, 0, s, 1, 0, 0); ctx.fillStyle = cols[i % 5]; ctx.beginPath(); ctx.moveTo(-12, 0); ctx.lineTo(12, 0); ctx.lineTo(0, 26); ctx.closePath(); ctx.fill(); ctx.lineWidth = 1.5; ctx.stroke(); ctx.restore();
    }
  }
}
function clouds(t) {
  const { w } = view, u = U();
  ctx.fillStyle = 'rgba(255,253,245,.85)';
  for (let i = 0; i < 3; i++) {
    const x = ((i * 0.41 * w + t * 6) % (w + u * 0.5)) - u * 0.25, y = horizon() * (0.36 + 0.13 * (i % 2)), k = u * 0.03;
    ctx.beginPath(); ctx.ellipse(x, y, k * 3.4, k * 0.8, 0, 0, 7); ctx.ellipse(x - k, y - k * 0.6, k * 1.3, k, 0, 0, 7); ctx.ellipse(x + k, y - k * 0.4, k * 1.1, k * 0.8, 0, 0, 7); ctx.fill();
  }
}
/* 장면: 출발선 */
function drawTrack(t, dt) {
  const { w, h } = view, H = horizon(), u = U(), y1 = H + (h - H) * 0.42, s = u * 0.27;
  const goNow = phase === 'go' || (S.run != null && S.run < 1.2);
  if (goNow) { ctx.fillStyle = 'rgba(233,120,32,.88)'; ctx.fillRect(0, 0, w, h); ctx.fillStyle = 'rgba(255,220,120,.5)'; ctx.fillRect(0, H, w, h - H); }
  chalk(ctx, 5);
  for (const k of [0.06, 0.24, 0.5]) { ctx.beginPath(); ctx.moveTo(0, H + (h - H) * k); ctx.lineTo(w, H + (h - H) * k); ctx.stroke(); }
  const sx = w * (w < 700 ? 0.26 : 0.32);
  ctx.beginPath(); ctx.moveTo(sx + s * 0.38, H + (h - H) * 0.06); ctx.lineTo(sx + s * 0.18, H + (h - H) * 0.5); ctx.stroke();
  // 깃발 든 아이
  S.flag = damp(S.flag || 0, goNow ? 1 : 0, goNow ? 60 : 8, dt);
  const fx = w * 0.79, fy = H + (h - H) * 0.16, fs = u * 0.25, sway = S.sway = damp(S.sway || 0, phase === 'idle' || phase === 'done' ? 1 : 0, 9, dt), a = lerp(0.5, 2.75, S.flag) + Math.sin(t * 3.4) * 0.3 * sway;
  S.hop = damp(S.hop || 0, 0, 3, dt); const cheer = (S.race?.won || 0) || S.hop > 0.1; kid(fx, fy - (cheer ? Math.abs(Math.sin(t * 9)) * fs * 0.08 : 0), fs, { dir: -1, band: '#fffdf5', girl: true, arm: [a, a + 0.1], mood: cheer ? 'joy' : '' });
  const hx = fx - Math.sin(a) * fs * 0.3, hy = fy - fs * 0.67 + Math.cos(a) * fs * 0.3, tx = hx - Math.sin(a) * fs * 0.55, ty = hy + Math.cos(a) * fs * 0.55;
  ctx.strokeStyle = INK; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(tx, ty); ctx.stroke();
  const wv = Math.sin(t * 9) * 5, k = fs * 0.36;
  ctx.fillStyle = '#d23f2b'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(tx, ty); ctx.quadraticCurveTo(tx + k * 0.5, ty - 6 + wv, tx + k, ty + 4); ctx.lineTo(tx + k * 0.98, ty + k * 0.68); ctx.quadraticCurveTo(tx + k * 0.5, ty + k * 0.6 + wv, tx + Math.sin(a) * k * 0.66, ty + k * 0.64); ctx.closePath(); ctx.fill(); ctx.stroke();
  // 달리는 아이
  if (S.run != null) {
    S.run += dt; S.runV = damp(S.runV, w * 1.15 * S.pace, 3.4 * S.pace, dt); S.x += S.runV * dt;
    if (S.x < w && Math.random() < dt * 50) S.dust.push({ x: sx + S.x - s * 0.15, y: y1, r: 4, a: 0.7 });
  } else S.x = 0;
  for (const d of S.dust) { d.r += dt * 34; d.a -= dt * 1.1; d.y -= dt * 14; if (d.a > 0) { ctx.fillStyle = `rgba(240,214,165,${d.a})`; ctx.beginPath(); ctx.arc(d.x, d.y, d.r, 0, 7); ctx.fill(); } }
  S.dust = S.dust.filter((d) => d.a > 0);
  if (S.race) { drawRace(t, dt, s); return; }
  if (S.run != null) { ctx.lineCap = 'round'; for (let i = 0; i < 7; i++) { const l = Math.min(S.x, w * 0.5 * S.pace) * (0.4 + (i * 0.37 % 1) * 0.6), y = y1 - s * (0.12 + i * 0.13), x = sx + S.x - s * 0.24 - (i * 0.61 % 1) * s * 0.3; ctx.strokeStyle = i % 2 ? 'rgba(255,253,245,.85)' : 'rgba(255,226,150,.8)'; ctx.lineWidth = 3 + (i % 3) * 1.5; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - l, y); ctx.stroke(); } }
  if (S.fall != null && phase === 'between') { // 먼저 나가면 앞으로 고꾸라진다
    S.fall += dt; const k = clamp(S.fall / 0.34), e = k * k, x = sx + s * 0.62 * (1 - (1 - k) ** 2); kid(x, y1, s, { pose: k < 1 ? 'run' : 'stand', ph: 1.1, rot: e * (1.5 + (k < 1 ? 0 : Math.exp(-(S.fall - 0.34) * 7) * Math.sin(S.fall * 30) * 0.12)), arm: [2.6, 2.8], mood: 'dizzy' });
    if (k >= 1) for (let i = 0; i < 4; i++) { const q = t * 4 + i * 1.57; ctx.fillStyle = '#ffe08a'; ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.beginPath(); for (let j = 0; j < 10; j++) { const z = s * (j % 2 ? 0.022 : 0.05), o = j * Math.PI / 5; ctx.lineTo(x + s * 0.8 + Math.cos(q) * s * 0.2 + Math.sin(o) * z, y1 - s * 0.3 + Math.sin(q) * s * 0.05 - Math.cos(o) * z); } ctx.closePath(); ctx.fill(); ctx.stroke(); }
    return;
  }
  if (phase === 'between' && S.run > 0.9) { const k = clamp((S.run - 0.9) / 0.6), e = 1 - (1 - k) ** 2; kid(lerp(-s * 0.4, sx, e), y1, s, k < 1 ? { pose: 'run', ph: S.run * 15 } : { pose: 'stand', arm: [0.9, 1.6 + Math.sin(t * 6) * 0.15] }); return; }
  kid(sx + S.x, y1, s, S.run != null ? { pose: 'run', ph: S.run * 21 } : { pose: phase === 'wait' || phase === 'go' ? 'ready' : 'stand', ph: t * 3, arm: phase === 'idle' ? [2.6, 2.75 + Math.sin(t * 7) * 0.35] : null });
}
/** 세 번 뛴 내가 함께 달린다. 출발 차이만 6배로 늘려 보여 준다 */
function drawRace(t, dt, s0) {
  const { w, h } = view, H = horizon(), Q = S.race, s = s0 * 0.84, min = S.tries[Q.best], end = w * (w < 700 ? 0.55 : 0.62), sx = s * 0.4; Q.t += dt;
  if (Q.t < 0) { kid(w * (w < 700 ? 0.26 : 0.32) + S.x, H + (h - H) * 0.42, s0, { pose: 'run', ph: S.run * 21 }); return; } document.body.classList.add('is-race');
  if (!Q.go && Q.t > 0.2) { Q.go = 1; snd.steps(14); if (birds.scare(0, h)) snd.flap(); } const order = [0, 1, 2], T1 = 1.15, late = (i) => Math.min(1.1, (S.tries[i] - min) * 0.006), y = (i) => H + (h - H) * (0.17 + i * 0.115), first = clamp((Q.t - 0.35) / T1);
  ctx.strokeStyle = INK; ctx.lineWidth = 6; for (const q of [y(0) - s * 0.12, y(2) + s * 0.12]) { ctx.beginPath(); ctx.moveTo(end + s * 0.1, q); ctx.lineTo(end + s * 0.1, q - s * 0.62); ctx.stroke(); }
  if (first < 1) { ctx.strokeStyle = '#d23f2b'; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(end + s * 0.1, y(0) - s * 0.5); ctx.lineTo(end + s * 0.1, y(2) - s * 0.38); ctx.stroke(); }
  else if (!Q.won) { Q.won = 1; const by = y(Q.best) - s * 0.5; if (sheet.hidden && EV[cur].k === 'rx') { snd.tada(); snd.crowd(1.4); fx.burst(end, by, { kind: 'paper', colors: ['#d23f2b', '#fffdf5', '#1f4f8f', '#e9b52c', '#3f8f5b'], n: 60, power: 1.25 }); fx.ring(end, by, { color: '#ffe08a', r: s * 1.3, width: 10 }); } }
  for (const i of order) {
    const best = i === Q.best, k = reduced() ? 1 : clamp((Q.t - 0.35 - late(i)) / T1), x = lerp(sx, end + s * (best ? 0.34 : 0.02), k), band = ['#1f4f8f', '#e9b52c', '#3f8f5b'][i], yy = y(i);
    if (k > 0 && k < 1 && Math.random() < dt * 26) S.dust.push({ x: x - s * 0.15, y: yy, r: 3, a: 0.6 });
    kid(x, yy, s, k <= 0 ? { pose: 'ready', band, ph: t * 3 } : k < 1 ? { pose: 'run', ph: Q.t * 21 + i, band } : best ? { pose: 'cheer', ph: t * 7, band, mood: 'joy' } : { pose: 'stand', band, arm: [0.5, 1.2 + Math.sin(t * 8 + i) * 0.2] });
    const fs = clamp(s * 0.17, 15, 26), lx = x + (k <= 0 ? s * 0.12 : 0), ly = yy - s * (k <= 0 ? 0.74 : best && k >= 1 ? 1.26 : 0.98); ctx.font = `${best && k >= 1 ? fs * 1.35 : fs}px "Do Hyeon"`; ctx.textAlign = 'center'; ctx.lineJoin = 'round'; ctx.lineWidth = 6; ctx.strokeStyle = INK; ctx.fillStyle = best && k >= 1 ? '#ffe08a' : '#fffdf5'; if (k >= 1 || Q.t < 0.5) { const v = k >= 1 ? `${S.tries[i]} ms` : `${i + 1}`; ctx.strokeText(v, lx, ly); ctx.fillText(v, lx, ly); }
  }
}
/* 장면: 초시계 */
function drawWatch(t, dt) {
  const { w, h } = view, R = Math.min(w * 0.36, h * 0.235), cx = w / 2, lift = S.lift = damp(S.lift || 0, phase === 'done' && w < 760 ? h * 0.045 : 0, 8, dt), cy = h * (w < 760 ? 0.52 : 0.53) - lift;
  if (phase === 'run') { S.sec = (performance.now() - S.t0) / 1000; if (S.sec > 1.5) { S.capTo = 1; if (S.sec > 1.95 && !S.sit) { S.sit = { t: 0 }; } } }
  S.cap = damp(S.cap || 0, S.capTo || 0, S.capTo ? 11 : 9, dt);
  ctx.strokeStyle = '#d23f2b'; ctx.lineWidth = 9; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(cx, cy - R * 1.36); ctx.bezierCurveTo(cx - R * 1.4, cy - R * 2.2, cx - R * 2.6, cy - R * 0.4, cx - R * 1.9, cy + R * 0.9); ctx.stroke();
  ctx.fillStyle = 'rgba(70,42,12,.38)'; ctx.beginPath(); ctx.ellipse(cx + 12, cy + 18, R * 1.13, R * 1.12, 0, 0, 7); ctx.fill();
  const g = ctx.createLinearGradient(cx - R, cy - R, cx + R, cy + R); g.addColorStop(0, '#fbfbf5'); g.addColorStop(0.45, '#a9aba8'); g.addColorStop(0.55, '#d9dbd6'); g.addColorStop(1, '#6c6f6d');
  const down = phase === 'run' && S.sec < 0.12 ? R * 0.05 : 0;
  ctx.fillStyle = g; ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.beginPath(); ctx.roundRect(cx - R * 0.12, cy - R * 1.38 + down, R * 0.24, R * 0.34, 6); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.arc(cx, cy, R * 1.12, 0, 7); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#fbf6e6'; ctx.beginPath(); ctx.arc(cx, cy, R * 0.97, 0, 7); ctx.fill(); ctx.lineWidth = 2; ctx.stroke();
  ctx.save(); ctx.translate(cx, cy); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  for (let i = 0; i < 100; i++) { const a = (i / 100) * Math.PI * 2, m = i % 10 === 0; ctx.strokeStyle = INK; ctx.lineWidth = m ? 3.4 : 1.3; ctx.beginPath(); ctx.moveTo(Math.sin(a) * R * 0.92, -Math.cos(a) * R * 0.92); ctx.lineTo(Math.sin(a) * R * (m ? 0.8 : i % 5 ? 0.88 : 0.85), -Math.cos(a) * R * (m ? 0.8 : i % 5 ? 0.88 : 0.85)); ctx.stroke(); }
  ctx.font = `${R * 0.19}px "Do Hyeon"`;
  for (let i = 1; i <= 10; i++) { const a = (i / 10) * Math.PI * 2; ctx.fillStyle = i === 5 ? '#d23f2b' : INK; ctx.fillText(i, Math.sin(a) * R * 0.67, -Math.cos(a) * R * 0.67); }
  ctx.font = `700 ${Math.max(12, R * 0.08)}px "Gothic A1"`; ctx.fillStyle = '#5b5346'; ctx.fillText('한 바퀴 10초', 0, R * 0.34);
  // 얼굴과, 5초에서 벗어난 만큼의 부채꼴
  if (S.gap) { S.gap = Math.min(1, S.gap + dt * 2.2); const a5 = Math.PI / 2, d = clamp(S.sec - 5, -5, 5) / 10 * Math.PI * 2 * (1 - (1 - S.gap) ** 3); ctx.fillStyle = Math.abs(S.sec - 5) < 0.35 ? 'rgba(233,181,44,.6)' : 'rgba(210,63,43,.34)'; ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, R * 0.79, a5, a5 + d, d < 0); ctx.closePath(); ctx.fill(); }
  const ex = eye[0] - cx, ey = eye[1] - cy + R * 0.2, el = Math.max(R, Math.hypot(ex, ey)), na = ((S.sec || 0) / 10) * Math.PI * 2, busy = phase === 'run'; face(ctx, R, busy ? 'look' : phase === 'done' ? S.mood : 'look', busy ? Math.sin(na) : ex / el, busy ? -Math.cos(na) : ey / el, t);
  const a = ((S.sec || 0) / 10) * Math.PI * 2; ctx.rotate(a);
  ctx.strokeStyle = '#d23f2b'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(0, R * 0.2); ctx.lineTo(0, -R * 0.88); ctx.stroke(); ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(0, 0, R * 0.05, 0, 7); ctx.fill(); ctx.restore();
  // 체육모
  const k = 1 - S.cap;
  if (S.cap > 0.004) {
    ctx.save(); ctx.translate(cx + k * w * 0.8, cy - k * h * 0.25); ctx.rotate(k * 2.4 - 0.18); const q = R * 1.2;
    ctx.fillStyle = 'rgba(70,42,12,.35)'; ctx.beginPath(); ctx.ellipse(8, 14, q, q, 0, 0, 7); ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.fillStyle = '#a92c1c'; ctx.beginPath(); ctx.ellipse(0, q * 0.86, q * 0.78, q * 0.5, 0, 0, 7); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#d23f2b'; ctx.beginPath(); ctx.arc(0, 0, q, 0, 7); ctx.fill(); ctx.stroke();
    ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(44,20,10,.45)'; for (let i = 0; i < 6; i++) { const b = (i * Math.PI) / 3; ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(Math.cos(b + 0.2) * q * 0.6, Math.sin(b + 0.2) * q * 0.6, Math.cos(b) * q, Math.sin(b) * q); ctx.stroke(); }
    ctx.strokeStyle = '#fffdf5'; ctx.lineWidth = q * 0.055; ctx.beginPath(); ctx.arc(0, 0, q * 0.9, 0, 7); ctx.stroke();
    ctx.fillStyle = '#fffdf5'; ctx.beginPath(); ctx.arc(0, 0, q * 0.09, 0, 7); ctx.fill(); ctx.restore();
  }
  // 모자 위에 내려앉은 비둘기
  if (S.sit && phase === 'run') { S.sit.t += dt; const u = reduced() ? 1 : clamp(S.sit.t / 0.7), e = 1 - (1 - u) ** 2, z = R * 0.42; pigeon(ctx, lerp(w + 60, cx + R * 0.16, e), lerp(cy - R * 2, cy - R * 0.62, e * e), z, { dir: -1, fly: u < 1 ? 1 : 0, peck: u < 1 ? 0 : Math.max(0, Math.sin(t * 1.7) - 0.8) * 3, t, coat: 0 }); }
}
/* 장면: 박 터뜨리기 */
function drawGourd(t, dt) {
  const { w, h } = view, H = horizon(), u = U(), cx = w / 2, R = u * 0.125, gy = h * (w < 760 ? 0.33 : 0.32), base = H + (h - H) * 0.1;
  if (phase === 'run') { S.left = Math.max(0, 5 - (performance.now() - S.t0) / 1000); if (S.left <= 0) cpsEnd(); }
  S.shake = damp(S.shake, 0, 6, dt); if (S.open) S.open = damp(S.open, 1, 5, dt);
  S.beat = damp(S.beat, 0, 14, dt); const heat = clamp(S.hits / 45), sw = Math.sin(t * 34) * S.shake * 0.16 + Math.sin(t * 1.4) * 0.03 + (phase === 'run' && S.left < 1 ? Math.sin(t * 50) * 0.05 : 0);
  // 장대
  ctx.lineCap = 'round'; for (const [c, lw] of [[INK, 13], ['#c08a4a', 8]]) { ctx.strokeStyle = c; ctx.lineWidth = lw; ctx.beginPath(); ctx.moveTo(cx + R * 2.3, base); ctx.lineTo(cx + R * 2.15, gy - R * 1.7); ctx.lineTo(cx - R * 0.1, gy - R * 1.6); ctx.stroke(); }
  ctx.save(); ctx.translate(cx, gy - R * 1.6); ctx.rotate(sw); ctx.translate(0, R * 1.6); if (!S.open) { const z = 1 + heat * 0.16 + S.shake * 0.07; ctx.scale(z, 2 - z > 0.9 ? z * (1 - S.shake * 0.08) : z); }
  ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(0, -R * 1.6); ctx.lineTo(0, -R); ctx.stroke();
  if (S.rib) { // 박에서 쏟아지는 색 띠
    S.rib = Math.min(1, S.rib + dt * 1.5); ctx.lineCap = 'round'; for (let i = 0; i < 6; i++) { const q = (i - 2.5) / 2.5, L = u * (0.3 + (i % 3) * 0.05) * S.rib; for (const [c, lw] of [[INK, 11], [['#d23f2b', '#e9b52c', '#3f8f5b', '#1f4f8f', '#f7a9b8', '#fffdf5'][i], 7]]) { ctx.strokeStyle = c; ctx.lineWidth = lw; ctx.beginPath(); for (let j = 0; j <= 14; j++) { const z = j / 14; ctx.lineTo(q * R * (0.7 + z * 1.9) + Math.sin(z * 9 + t * 3 + i) * R * 0.14 * z, -R * 0.7 + z * L * (1 - Math.abs(q) * 0.12)); } ctx.stroke(); } } }
  if (S.open) {
    // 펼쳐지는 두루마리
    const L = u * 0.36 * S.open, bw = R * 0.92; ctx.fillStyle = '#fffdf5'; ctx.strokeStyle = INK; ctx.lineWidth = 2.5; ctx.fillRect(-bw / 2, -R * 0.4, bw, L); ctx.strokeRect(-bw / 2, -R * 0.4, bw, L);
    ctx.save(); ctx.beginPath(); ctx.rect(-bw / 2, -R * 0.4, bw, L); ctx.clip(); ctx.fillStyle = '#d23f2b'; const fs = Math.min(bw * 0.74, (u * 0.36 - 14) / (`${S.n}`.length + 1) / 0.98); ctx.font = `${fs}px "Do Hyeon"`; ctx.textAlign = 'center';
    [...`${S.n}번`].forEach((c, i) => ctx.fillText(c, 0, -R * 0.4 + 6 + fs * (0.86 + i * 0.98))); ctx.restore();
  }
  for (const s of [-1, 1]) {
    ctx.save(); ctx.translate(0, -R); ctx.rotate(-s * (S.open || 0) * 1.5); ctx.translate(0, R);
    ctx.fillStyle = s < 0 ? '#2d64ab' : '#f4ecd6'; ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, R, Math.PI / 2, -Math.PI / 2, s > 0); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = 'rgba(44,42,38,.22)'; ctx.lineWidth = 2; for (const q of [0.34, 0.7]) { ctx.beginPath(); ctx.ellipse(0, 0, R * q, R, 0, s < 0 ? Math.PI / 2 : -Math.PI / 2, s < 0 ? Math.PI * 1.5 : Math.PI / 2); ctx.stroke(); }
    ctx.restore();
  }
  // 금
  const cr = clamp(S.hits / 34);
  if (cr > 0 && !S.open) { ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(0, R); for (let i = 1; i <= 9 * cr; i++) ctx.lineTo((i % 2 ? 1 : -1) * R * 0.09, R - (i * R * 2) / 10); ctx.stroke(); if (S.shake > 0.5 && Math.random() < dt * 40) S.conf.push({ x: (Math.random() - 0.5) * 0.1, y: 0.09, vx: (Math.random() - 0.5) * 0.7, vy: -0.1, a: 0, va: 9, c: ['#d23f2b', '#1f4f8f', '#e9b52c', '#fffdf5', '#3f8f5b'][S.hits % 5], s: 0.9 }); }
  ctx.restore();
  // 아이들
  const s = u * 0.2, happy = S.open > 0.1, busy = phase === 'run';
  const xs = w < 760 ? [-0.36, -0.14, 0.16, 0.38] : [-0.3, -0.2, -0.09, 0.09, 0.2, 0.3];
  xs.forEach((q, i) => {
    const up = busy ? Math.sin(t * 16 + i * 2) : 0;
    const wild = happy || (phase === 'done' && S.hop > 0.1), jump = busy ? S.beat * ((S.n + i) % 2 ? 1 : 0.35) * s * 0.16 : phase === 'idle' ? Math.max(0, Math.sin(t * 5 + i * 1.7)) * s * 0.05 : 0; kid(cx + q * w * (w > 1100 ? 0.8 : 1), base + (h - H) * (0.14 + (i % 2) * 0.12) - jump, s, { dir: q < 0 ? 1 : -1, girl: i % 2 === 1, band: i < xs.length / 2 ? '#1f4f8f' : '#fffdf5', pose: wild ? 'cheer' : 'stand', mood: wild ? 'joy' : '', ph: t * 7 + i, arm: happy ? null : busy ? [2.2 + up * 0.7, 2.6 + up * 0.8] : [2.3 + Math.sin(t * 5 + i) * 0.4, 2.7] });
  });
  for (const b of S.bags) {
    b.t += dt / 0.3; const k = b.t, y0 = b.py ?? h * 0.72, x0 = b.px ?? cx + b.side * w * 0.3 * (0.6 + Math.abs(b.off) * 0.5), x1 = cx + b.off * R * 0.6, y2 = gy + b.off * R * 0.4;
    if (k < 1) { b.x = lerp(x0, x1, k); b.y = lerp(y0, y2, k) - Math.sin(k * Math.PI) * h * 0.1; }
    else { if (!b.hit) { b.hit = true; S.hits++; S.shake = Math.min(1, S.shake + 0.35); b.vx = b.off * 260; b.vy = -120; N({ dur: 0.07, freq: 340 + heat * 260, gain: 0.25 }); if (S.hits % 3 === 0) fx.burst(b.x, b.y, { kind: 'dust', colors: ['#fffdf5'], n: 3, power: 0.4 }); } b.vy += 1700 * dt; b.x += b.vx * dt; b.y += b.vy * dt; }
    ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(b.spin + k * 6); ctx.fillStyle = b.c; ctx.strokeStyle = INK; ctx.lineWidth = 2; const q = u * 0.017; ctx.beginPath(); ctx.roundRect(-q, -q, q * 2, q * 2, q * 0.6); ctx.fill(); ctx.stroke(); ctx.restore();
  }
  S.bags = S.bags.filter((b) => b.y < h + 40);
  for (const c of S.conf) {
    c.vy = Math.min(0.32, c.vy + dt * 1.5); c.vx *= Math.exp(-1.6 * dt); c.x += c.vx * dt; c.y += c.vy * dt; c.a += c.va * dt;
    ctx.save(); ctx.translate(cx + c.x * u, gy + c.y * u); ctx.rotate(c.a); ctx.scale(1, Math.sin(c.a * 2)); ctx.fillStyle = c.c; ctx.fillRect(-5 * c.s, -4 * c.s, 10 * c.s, 8 * c.s); ctx.restore();
  }
  S.conf = S.conf.filter((c) => gy + c.y * u < h + 20);
  if (phase === 'run' || phase === 'idle') { // 남은 시간과 횟수
    ctx.textAlign = 'center'; ctx.font = `${u * 0.075 * (1 + S.beat * 0.12)}px "Do Hyeon"`; ctx.lineJoin = 'round'; ctx.lineWidth = 8; ctx.strokeStyle = INK; ctx.fillStyle = phase === 'run' && S.left < 1 ? '#ffe08a' : '#fffdf5';
    const txt = phase === 'idle' ? '5초' : `${S.left.toFixed(1)}초  ${S.n}번`, y = h * (w < 760 ? 0.7 : 0.78); ctx.strokeText(txt, cx, y); ctx.fillText(txt, cx, y);
  }
}
/* 장면: 위에서 본 흙바닥 (색 찾기, 숫자 기억) */
function drawGround() {
  top ||= layer((x, w, h) => {
    soil(x, w, 0, h, 12); chalk(x, 7);
    const r = rng(5), k = Math.min(w * 0.96, h * 0.76, 660), cx = w / 2, cy = h * 0.5;
    x.globalAlpha = 0.75;
    for (let j = 0; j < 2; j++) { x.beginPath(); for (let i = 0; i <= 40; i++) { const a = (i / 40) * Math.PI * 2; x.lineTo(cx + Math.cos(a) * w * (0.62 + j * 0.05), cy + Math.sin(a) * h * (0.62 + j * 0.07) + r() * 3); } x.stroke(); }
    x.globalAlpha = 1; void k;
    // 발자국
    for (let i = 0; i < 16; i++) { const a = r() * w, b = r() * h; x.save(); x.translate(a, b); x.rotate(r() * 6); x.fillStyle = 'rgba(110,70,28,.16)'; x.beginPath(); x.ellipse(0, 0, 9, 19, 0, 0, 7); x.ellipse(0, 25, 8, 9, 0, 0, 7); x.fill(); x.restore(); }
  });
  ctx.drawImage(top, 0, 0, view.w, view.h); drawTrail(0);
}
/** 손끝이 지나간 자리: 흙에 난 줄 */
function drawTrail(dt) { if (dt) { for (const q of trail) q.t += dt; trail = trail.filter((q) => q.t < 3.2); return; } ctx.lineCap = 'round'; for (const [dx, c] of [[2, 'rgba(255,240,205,.6)'], [0, 'rgba(110,68,24,.55)']]) for (let i = 1; i < trail.length; i++) { const a = trail[i - 1], b = trail[i]; ctx.globalAlpha = clamp(1.6 - b.t / 2); ctx.strokeStyle = c; ctx.lineWidth = 7; ctx.beginPath(); ctx.moveTo(a.x + dx, a.y + dx); ctx.lineTo(b.x + dx, b.y + dx); ctx.stroke(); } ctx.globalAlpha = 1; }
/* 분필 길과, 지금까지 그린 그림들 */
function drawPath(dt) {
  const { w, h } = view, A = S.arts || []; S.seg = Math.min(1, (S.seg ?? 1) + dt * 9); S.glow = damp(S.glow || 0, 0, S.lock ? 0.6 : 4, dt); chalkPath(ctx, S.path || [], S.seg, 4, S.glow); S.artT = (S.artT ?? 9) + dt;
  const q = Math.min(w < 760 ? 34 : 60, (Math.min(w, 760) - 30) / Math.max(1, A.length) - 12), y = w < 760 ? 128 : 96; A.forEach((a, i) => { const k = i === A.length - 1 ? clamp(S.artT * 3) : 1; chalkPath(ctx, a.map(([x, v]) => [w / 2 + (i - (A.length - 1) / 2) * (q + 14) - q / 2 + x * q, y + v * q]), 1, w < 760 ? 1.7 : 2.4, (1 - clamp(S.artT)) * k); }); void h;
}
/** 앞쪽 그림: 비둘기, 지렁이, 도장을 문 비둘기 */
function drawFront(dt, t) {
  const on = birds.size || bug || carry; if (!on && !frontOn) return; frontOn = !!on; fg.clearRect(0, 0, view.w, view.h); if (!on) return;
  if (bug) { bug.t += dt; const k = clamp((bug.t - 0.12) / 0.22), out = bug.hide ? 1 - clamp((bug.t - bug.hide) / 0.16) : 1, e = 1 + 2.7 * (k - 1) ** 3 + 1.7 * (k - 1) ** 2; worm(fg, bug.x, bug.y, bug.s, (reduced() ? 1 : e) * out, t); }
  birds.draw(fg, dt, view.w, view.h);
  if (carry) { carry.t += dt; const [x, y, q] = centre($('#stamp')), k = carry.t / 1.05, z = k < 1 ? 1 : (k - 1) * 2 + 1, px = lerp(-80, x, Math.min(k, 1) ** 0.8) + (z - 1) * view.w * 0.6, py = Math.min(y, view.h - 60) - q * 0.7 - Math.sin(Math.min(1, k) * Math.PI) * 60 - (z - 1) * view.h * 0.5; pigeon(fg, px, py, 74, { fly: 1, t, coat: 1 }); if (k < 1 && y < view.h - 30) { const f = clamp((k - 0.86) / 0.14); fg.save(); fg.translate(lerp(px + 26, x, f), lerp(py - 8, y, f * f)); fg.rotate(-0.24); fg.fillStyle = '#c22f1c'; fg.strokeStyle = INK; fg.lineWidth = 2.5; fg.beginPath(); fg.roundRect(-22, 0, 44, 16, 4); fg.fill(); fg.stroke(); fg.fillStyle = '#a5713d'; fg.beginPath(); fg.roundRect(-7, -24, 14, 24, 5); fg.fill(); fg.stroke(); fg.restore(); } if (k > 2) carry = null; }
}
loop({
  render(_, dt, t) {
    const k = EV[cur].k;
    if (k === 'rx' && phase === 'wait' && performance.now() >= S.goAt) { phase = 'go'; S.shown = performance.now(); big.textContent = '지금'; msg.textContent = '누르세요.'; }
    drawTrail(dt); drawFront(dt, t); if (k === 'col' || k === 'chp') { drawGround(); if (k === 'chp') drawPath(dt); return; }
    if (k === 'clk') { drawGround(); drawWatch(t, dt); return; }
    bg ||= layer(yard);
    ctx.drawImage(bg, 0, 0, view.w, view.h);
    clouds(t); drawTrail(0);
    if (k === 'rx') { drawTrack(t, dt); bunting(t); } else { bunting(t); drawGourd(t, dt); }
  }
});
document.fonts?.ready.then(() => { bg = top = null; });

window.__lab = { fast: false, get s() { return { ev: EV[cur].k, phase, today: { ...today }, bests: { ...bests }, odd: S.odd, lvl: S.lvl, next: S.next, count: S.count, n: S.n }; }, go };
go(0);
