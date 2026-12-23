import { $, $$, clamp, lerp, fitCanvas, audio, loop, haptic, rng } from '../lib/kit.js';

/* ---------- 악기 ---------- */
const TR = [
  { id: 'kick', name: '킥', key: 'q', d: [0.45, 0.45, 0.8] }, { id: 'snare', name: '스네어', key: 'w', d: [0.5, 0.45, 0.75] },
  { id: 'clap', name: '클랩', key: 'e', d: [0.5, 0.45, 0.65] }, { id: 'chh', name: '하이햇', key: 'r', d: [0.5, 0.3, 0.6] },
  { id: 'ohh', name: '열린 햇', key: 't', d: [0.5, 0.5, 0.55] }, { id: 'tom', name: '탐', key: 'y', d: [0.45, 0.5, 0.7] },
  { id: 'bell', name: '카우벨', key: 'u', d: [0.5, 0.45, 0.5] }, { id: 'bass', name: '베이스', key: 'i', d: [0.4, 0.5, 0.75] }
];
const BN = [33, 36, 38, 40, 43, 45, 48, 50, 52, 55], BNAME = ['라', '도', '레', '미', '솔', '라', '도', '레', '미', '솔'];
const cache = new WeakMap();
/** 잡음과 금속 울림(사각파 여섯 개, 고전 아날로그 하이햇의 주파수 비)을 미리 만들어 둔다 */
function stock(c) {
  let s = cache.get(c); if (s) return s;
  const sr = c.sampleRate, n = sr * 2, noise = c.createBuffer(1, n, sr), metal = c.createBuffer(1, n, sr), a = noise.getChannelData(0), b = metal.getChannelData(0), r = rng(77);
  for (let i = 0; i < n; i++) a[i] = r() * 2 - 1;
  for (const f of [205.3, 304.4, 369.6, 522.7, 540, 800]) for (let i = 0; i < n; i++) b[i] += ((i * f / sr) % 1 < 0.5 ? 1 : -1) / 6;
  const curve = new Float32Array(1025); for (let i = 0; i < 1025; i++) { const x = i / 512 - 1; curve[i] = Math.tanh(x * 1.6) / Math.tanh(1.6); }
  s = { noise, metal, curve }; cache.set(c, s); return s;
}
const AMP = { kick: 0.95, snare: 0.36, clap: 1.35, chh: 1.45, ohh: 1.15, tom: 0.85, bell: 0.5, bass: 0.5 };
/** 한 번 치기. vel 0~1, p = [음높이, 길이, 크기] 0~1 */
export function hit(c, out, id, t, vel, p, note = 0, chokes = null) {
  const S = stock(c), g = c.createGain(), k = 2 ** ((p[0] - 0.5) * 2), A = AMP[id] * vel * (p[2] * 1.25) ** 1.6; g.connect(out);
  const dec = (peak, at, d, node = g) => { node.gain.setValueAtTime(0.0001, at); node.gain.linearRampToValueAtTime(peak, at + 0.0012); node.gain.setTargetAtTime(0, at + 0.0012, d / 4.6); };
  const osc = (type, f, end, dst) => { const o = c.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); o.connect(dst); o.start(t); o.stop(end); return o; };
  const src = (buf, end, dst, off = 0) => { const s = c.createBufferSource(); s.buffer = buf; s.loop = true; s.connect(dst); s.start(t, off); s.stop(end); return s; };
  const filt = (type, f, q, dst) => { const b = c.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; b.connect(dst); return b; };
  const sub = (dst = g) => { const x = c.createGain(); x.connect(dst); return x; };
  if (id === 'kick') {
    const d = 0.16 + p[1] * 0.75, f = 50 * k, o = osc('sine', f * 5.2, t + d * 1.7, g); o.frequency.exponentialRampToValueAtTime(f * 1.7, t + 0.022); o.frequency.exponentialRampToValueAtTime(f, t + 0.11); dec(A, t, d);
    const n = sub(); dec(A * 0.32 * vel, t, 0.012, n); src(S.noise, t + 0.03, filt('lowpass', 3800, 0.5, n));
  } else if (id === 'snare') {
    const d = 0.09 + p[1] * 0.26, b = sub(), n = sub(); dec(A * 0.95, t, 0.1, b); for (const f of [186, 331]) { const o = osc('triangle', f * k * 1.35, t + 0.2, b); o.frequency.exponentialRampToValueAtTime(f * k, t + 0.02); }
    dec(A * 1.0, t, d, n); src(S.noise, t + d * 1.6, filt('highpass', 1100 * k, 0.4, filt('peaking', 4200 * k, 0.8, n)), 0.3); g.gain.value = 1;
  } else if (id === 'clap') {
    const d = 0.09 + p[1] * 0.3, n = sub(); for (const [i, o] of [0, 0.011, 0.022].entries()) { n.gain.setValueAtTime(A * (0.8 + i * 0.1), t + o); n.gain.setTargetAtTime(A * 0.12, t + o + 0.001, 0.0035); } n.gain.setValueAtTime(A, t + 0.034); n.gain.setTargetAtTime(0, t + 0.035, d / 4.6);
    src(S.noise, t + 0.035 + d * 1.6, filt('bandpass', 1250 * k, 1.1, n), 0.7); g.gain.value = 1.5;
  } else if (id === 'chh' || id === 'ohh') {
    const d = id === 'chh' ? 0.025 + p[1] * 0.12 : 0.14 + p[1] * 0.7, hp = filt('highpass', 6800 * k ** 0.6, 0.7, g); dec(A, t, d); src(S.metal, t + d * 1.7, filt('bandpass', 9500 * k ** 0.5, 0.6, hp), 0.1); const n = sub(hp); n.gain.value = 0.28; src(S.noise, t + d * 1.7, n, 0.9);
    if (chokes) { const last = chokes.g; if (last && chokes.end > t) { last.gain.cancelScheduledValues(t); last.gain.setTargetAtTime(0, t, 0.006); } chokes.g = id === 'ohh' ? g : null; chokes.end = t + d * 1.7; }
  } else if (id === 'tom') {
    const d = 0.13 + p[1] * 0.5, f = 118 * k; dec(A, t, d); const o = osc('sine', f * 1.55, t + d * 1.6, g); o.frequency.exponentialRampToValueAtTime(f, t + 0.06); const n = sub(); dec(A * 0.16, t, 0.05, n); src(S.noise, t + 0.09, filt('lowpass', 1500, 0.5, n));
  } else if (id === 'bell') {
    const d = 0.07 + p[1] * 0.45; g.gain.setValueAtTime(A, t); g.gain.setTargetAtTime(A * 0.35, t, 0.012); g.gain.setTargetAtTime(0, t + 0.03, d / 3); const f = filt('bandpass', 1700 * k, 0.7, g); osc('square', 540 * k, t + d * 2, f); osc('square', 800 * k, t + d * 2, f);
  } else {
    const d = 0.1 + p[1] * 0.55, f = 440 * 2 ** ((BN[note] - 69) / 12), hz = 180 + p[0] ** 2 * 3200, lp = filt('lowpass', hz, 5, g); dec(A, t, d); lp.frequency.setValueAtTime(Math.min(hz * (2 + vel * 1.5), 9000), t); lp.frequency.setTargetAtTime(hz, t, 0.05); const s = sub(lp); s.gain.value = 0.55; osc('sawtooth', f, t + d * 1.7, s); osc('sine', f, t + d * 1.7, g);
  }
}
/** 전체 소리 길: 필터(왼쪽은 저역만, 오른쪽은 고역만) → 테이프 같은 찌그러짐 */
function rack(c, out) {
  const S = stock(c), inp = c.createGain(), lp = c.createBiquadFilter(), hp = c.createBiquadFilter(), pre = c.createGain(), sh = c.createWaveShaper(), post = c.createGain();
  lp.type = 'lowpass'; hp.type = 'highpass'; sh.curve = S.curve; sh.oversample = '2x'; inp.connect(lp).connect(hp).connect(pre).connect(sh).connect(post).connect(out);
  const set = (f, d, t = 0, tau = 0.015) => { const L = f < 0 ? 18000 * (150 / 18000) ** -f : 18000, H = f > 0 ? 20 * (4200 / 20) ** f : 20, q = 0.7 + Math.abs(f) * 3.2, pg = 0.55 + d * 2.6, po = 0.92 / (0.62 + d * 0.95); const go = (p, v) => (tau ? p.setTargetAtTime(v, t, tau) : (p.value = v)); go(lp.frequency, L); go(hp.frequency, H); go(lp.Q, f < 0 ? q : 0.7); go(hp.Q, f > 0 ? q : 0.7); go(pre.gain, pg); go(post.gain, po); };
  return { inp, set, post };
}

/* ---------- 상태와 비트 ---------- */
const blank = () => ({ t: TR.map(() => new Uint8Array(16)), n: new Uint8Array(16) });
const st = { bpm: 92, swing: 0.3, filter: 0, drive: 0.25, p: TR.map((t) => [...t.d]), pat: [blank(), blank(), blank(), blank()], chain: [0], cur: 0, sel: 0 };
const R16 = '................';
const mkPat = (o, n) => { const p = blank(); TR.forEach((t, i) => { const s = (o[t.id] || R16).padEnd(16, '.'); for (let k = 0; k < 16; k++) p.t[i][k] = s[k] === 'X' ? 2 : s[k] === 'x' ? 1 : 0; }); if (n) for (let k = 0; k < 16; k++) if (n[k] !== '.' && n[k]) { p.n[k] = +n[k]; p.t[7][k] = p.t[7][k] || 1; } return p; };
const BEATS = [
  { name: '비 오는 골목', kind: '붐뱁', c: '#7a4b2f', bpm: 90, sw: 0.45, dr: 0.45, f: -0.06, chain: [0, 1, 0, 2], pats: [
    [{ kick: 'X......x..X.....', snare: '....X.......X..x', chh: 'x.X.x.X.x.X.x.X.' }, '0.....0..3..1...'], [{ kick: 'X..x...x..X..x..', snare: '....X.......X...', chh: 'x.X.x.X.x.X.x...', ohh: '..............x.' }, '0..0.....3....4.'], [{ kick: 'X......x..X.....', snare: '....X..x.x..XxxX', chh: 'x.X.x.X.x.......', clap: '............X...' }, '0.....0..3..1.4.']] },
  { name: '새벽 두 시 지하', kind: '하우스', c: '#2f5d62', bpm: 124, sw: 0.12, dr: 0.3, f: 0, chain: [0, 0, 1, 2], pats: [
    [{ kick: 'X...X...X...X...', clap: '....X.......X...', chh: 'x.x.x.x.x.x.x.xx', ohh: '..X...X...X...X.' }, '..0..0..3..0..1.'], [{ kick: 'X...X...X...X...', clap: '....X.......X...', chh: 'xxxxxxxxxxxxxxxx', ohh: '..X...X...X...X.', bell: 'x..x..x...x..x..' }, '..0..0..4..3..1.'], [{ kick: 'X...X...X.X.XXXX', clap: '....X.......X.x.', ohh: '..X...X...X...X.', snare: '........x.x.xxxX' }, '..0..0..5..4..3.']] },
  { name: '차창에 김 서린 밤', kind: '로파이', c: '#8a6f3c', bpm: 76, sw: 0.7, dr: 0.55, f: -0.24, chain: [0, 0, 0, 1], pats: [
    [{ kick: 'X......x..x.....', snare: '....x.......x...', chh: 'x.x.x.x.x.x.x.x.', bell: '..........x.....' }, '5.....4...3...1.'], [{ kick: 'X......x..x..x..', snare: '....x.......x..x', chh: 'x.x.x.x.x.x.x...', ohh: '..............x.', tom: '.........x......' }, '3.....4...1...0.']] },
  { name: '육중한 엘리베이터', kind: '트랩', c: '#5b2f4d', bpm: 140, sw: 0, dr: 0.4, f: 0, kd: 0.85, chain: [0, 1, 0, 2], pats: [
    [{ kick: 'X.....x...x.....', clap: '........X.......', chh: 'x.x.x.x.x.xxx.x.' }, '0.....0...3.....'], [{ kick: 'X.....x.......x.', clap: '........X.......', chh: 'x.xxx.x.xxxxx.X.', ohh: '......x.........' }, '1.....1.......3.'], [{ kick: 'X.....x...x...x.', clap: '........X..x....', snare: '............xxxX', chh: 'x.x.xxx.x.x.....' }, '0.....0...4...3.']] },
  { name: '은박지 로봇', kind: '일렉트로', c: '#9a3b25', bpm: 118, sw: 0, dr: 0.35, f: 0, chain: [0, 1, 0, 2], pats: [
    [{ kick: 'X.....X..x.x....', snare: '....X.......X...', chh: 'x.xxx.xxx.xxx.xx', bell: 'x.x..x.x..x.x...' }, '0..0..5..0..4.3.'], [{ kick: 'X.....X..x.x..x.', snare: '....X.......X..x', chh: 'x.xxx.xxx.xxx.xx', clap: '....X.......X...' }, '0..0..5..0..1.2.'], [{ kick: 'X.....X.........', snare: '....X...........', tom: '......x.xx.xX.X.', bell: 'x.x..x.x..x.x.x.' }, '0..0..5.........']] },
  { name: '토요일 롤러장', kind: '펑크', c: '#c07a2c', bpm: 106, sw: 0.18, dr: 0.3, f: 0.03, chain: [0, 0, 1, 2], pats: [
    [{ kick: 'X.x.......x..x..', snare: '....X..x.x..X..x', chh: 'X.x.X.x.X.x.X.x.' }, '0.5...4.0..3.4..'], [{ kick: 'X.x.......x..x..', snare: '....X..x.x..X...', chh: 'X.x.X.x.X.x.X...', ohh: '..............X.', bell: 'X...X...X...X...' }, '2.7...6.2..5.6..'], [{ kick: 'X.x.....X.......', snare: '....X..x..x.xxX.', tom: '..........X.x..X', clap: '....X...........' }, '0.5...4.........']] }
];
const SAVE = 'wl_drum_song';
let undo = [], recOn = false, chainOn = false, playing = false, beatIdx = 0;
/* 링크: 악기마다 16칸을 '켜짐'과 '강세' 두 묶음 비트로 */
const n36 = (v) => Math.round(v).toString(36);
function encode() {
  const pat = st.pat.map((p) => p.t.map((r) => { let a = 0, b = 0; r.forEach((v, i) => { if (v) a |= 1 << i; if (v === 2) b |= 1 << i; }); return a ? n36(a) + (b ? '.' + n36(b) : '') : ''; }).join('_') + '_' + [...p.n].join('')).join('~');
  return ['2', n36(st.bpm), n36(st.swing * 35), n36(st.filter * 17 + 17), n36(st.drive * 35), st.p.flat().map((v) => n36(v * 35)).join(''), st.chain.join(''), pat].join('~');
}
function decode(s) {
  try {
    const a = s.split('~'); if (a[0] !== '2' || a.length !== 11) return false; const v = (x) => { const k = parseInt(x, 36); if (!Number.isFinite(k)) throw 0; return k; };
    const o = { bpm: clamp(v(a[1]), 60, 180), swing: clamp(v(a[2]) / 35), filter: clamp((v(a[3]) - 17) / 17, -1, 1), drive: clamp(v(a[4]) / 35), p: TR.map((_, i) => [0, 1, 2].map((k) => clamp(v(a[5][i * 3 + k]) / 35))), chain: [...a[6]].map((x) => clamp(+x || 0, 0, 3)).slice(0, 8) };
    o.pat = a.slice(7).map((q) => { const f = q.split('_'), p = blank(); for (let i = 0; i < 8; i++) if (f[i]) { const [x, y] = f[i].split('.'), A = v(x), B = y ? v(y) : 0; for (let k = 0; k < 16; k++) p.t[i][k] = A >> k & 1 ? (B >> k & 1 ? 2 : 1) : 0; } for (let k = 0; k < 16; k++) p.n[k] = clamp(+f[8][k] || 0, 0, 9); return p; });
    if (!o.chain.length) o.chain = [0]; Object.assign(st, o); return true;
  } catch { return false; }
}
function loadBeat(i) {
  const b = BEATS[i]; beatIdx = i; Object.assign(st, { bpm: b.bpm, swing: b.sw, drive: b.dr, filter: b.f, chain: [...b.chain], cur: 0, p: TR.map((t) => [...t.d]) });
  if (b.kd) st.p[0][1] = b.kd; st.pat = [0, 1, 2, 3].map((k) => (b.pats[k] ? mkPat(...b.pats[k]) : blank())); chainOn = false; undo = []; paint(); applyFx();
}
const push = () => { undo.push(encode()); if (undo.length > 80) undo.shift(); };
const save = () => { try { localStorage.setItem(SAVE, encode()); } catch { /* 저장 불가 */ } };

/* ---------- 연주: 오디오 시계로 앞서 예약한다 ---------- */
let bus = null, an = null, chokes = {}, nextAt = 0, pos = 0, slot = 0, shown = [], timer = 0, now = null;
const VEL = [0, 0.68, 1];
function ready() { const c = audio.ensure(); if (c && !bus) { bus = rack(c, audio.master); an = c.createAnalyser(); an.fftSize = 1024; bus.post.connect(an); applyFx(0); } return c; }
function applyFx(tau = 0.015) { bus?.set(st.filter, st.drive, audio.ctx.currentTime, tau); }
const s16 = () => 60 / st.bpm / 4;
/** 스윙: 짝수 칸은 제자리, 홀수 칸은 최대 0.4칸(셋잇단보다 조금 더)까지 늦춘다 */
export const stepTime = (i, bpm, swing) => (i + (i % 2 ? swing * 0.4 : 0)) * 60 / bpm / 4;
function fire(c, dst, pat, i, t, ch) { const p = st.pat[pat]; TR.forEach((tr, k) => { const v = p.t[k][i]; if (v) hit(c, dst, tr.id, t, VEL[v], st.p[k], p.n[i], ch); }); }
const logT = [];
function schedule() {
  const c = audio.ctx; if (c.state !== 'running') return;
  if (nextAt < c.currentTime - 0.1) nextAt = c.currentTime + 0.05; // 탭이 가려졌다 돌아온 경우
  while (nextAt + s16() < c.currentTime + 0.14 + s16()) {
    const pat = chainSeq() ? st.chain[slot % st.chain.length] : st.cur, t = nextAt + (pos % 2 ? st.swing * 0.4 * s16() : 0);
    fire(c, bus.inp, pat, pos, Math.max(t, c.currentTime), chokes); shown.push({ t, pos, pat, slot }); logT.push({ t, pos, pat }); if (logT.length > 200) logT.shift();
    nextAt += s16(); pos++; if (pos === 16) { pos = 0; slot++; }
  }
}
const chainSeq = () => st.chain.length > 1 && !chainOn;
function start() { const c = ready(); if (!c) return; playing = true; pos = 0; slot = 0; shown = []; chokes = {}; nextAt = c.currentTime + 0.08; timer = setInterval(schedule, 25); schedule(); paintBar(); }
function halt() { playing = false; clearInterval(timer); shown = []; now = null; $$('.key.is-now').forEach((k) => k.classList.remove('is-now')); if (chokes.g) { try { chokes.g.gain.setTargetAtTime(0, audio.ctx.currentTime, 0.02); } catch { /* 이미 끝남 */ } } paintBar(); }
/** 손으로 치기. 녹음 중이면 가장 가까운 칸에 넣는다. */
function strike(i, vel = 0.9) {
  const c = ready(); if (!c) return; const t = c.currentTime + 0.003; let note = 0;
  if (recOn && playing && now) {
    const heard = c.currentTime - (c.outputLatency || 0), near = [...history_, ...shown].reduce((a, b) => (!a || Math.abs(b.t - heard) < Math.abs(a.t - heard) ? b : a), null);
    if (near) { push(); const p = st.pat[near.pat]; if (i === 7) note = p.n[near.pos]; p.t[i][near.pos] = Math.max(p.t[i][near.pos], 1); paint(); save(); }
  }
  hit(c, bus.inp, TR[i].id, t, vel, st.p[i], note, chokes); flash(i); haptic(6);
}
const history_ = [];
const flash = (i) => { const b = $('#tracks').children[i]; b.classList.add('is-hit'); clearTimeout(b._t); b._t = setTimeout(() => b.classList.remove('is-hit'), 90); };

/* ---------- 노브 ---------- */
function knob(label, get, set, fmt, { reset = 0.5, big = false, bi = false } = {}) {
  const el = document.createElement('div'); el.className = 'knob'; el.tabIndex = 0; el.setAttribute('role', 'slider'); el.setAttribute('aria-label', label); el.setAttribute('aria-valuemin', 0); el.setAttribute('aria-valuemax', 100);
  const ticks = Array.from({ length: 11 }, (_, i) => { const a = (-135 + i * 27) * Math.PI / 180, r = i % 5 ? 45 : 43; return `<line x1="${50 + Math.sin(a) * r}" y1="${50 - Math.cos(a) * r}" x2="${50 + Math.sin(a) * 49}" y2="${50 - Math.cos(a) * 49}" stroke="#3a332a" stroke-width="${i % 5 ? 1.6 : 3}"/>`; }).join('');
  el.innerHTML = `<svg viewBox="0 0 100 100" aria-hidden="true">${ticks}<circle cx="50" cy="55" r="36" fill="rgba(40,28,14,.35)"/><g class="r"><circle cx="50" cy="50" r="36" fill="#2e2a26"/><path d="${Array.from({ length: 24 }, (_, i) => { const a = i / 24 * 6.2832, b = (i + 0.5) / 24 * 6.2832; return `${i ? 'L' : 'M'}${50 + Math.sin(a) * 37} ${50 - Math.cos(a) * 37}L${50 + Math.sin(b) * 34.4} ${50 - Math.cos(b) * 34.4}`; }).join('')}Z" fill="#35302b"/><circle cx="50" cy="50" r="26" fill="${big ? '#b9482d' : '#5b544a'}"/><path d="M24 50a26 26 0 0 1 52 0" fill="rgba(255,255,255,.14)"/><rect x="47.6" y="14" width="4.8" height="25" rx="1" fill="#f6ecd4"/></g></svg><span>${label}</span><em></em>`;
  const r = el.querySelector('.r'), em = el.querySelector('em');
  const draw = () => { const v = clamp(get()); r.setAttribute('transform', `rotate(${-135 + v * 270} 50 50)`); em.textContent = fmt(); el.setAttribute('aria-valuenow', Math.round(v * 100)); el.setAttribute('aria-valuetext', fmt()); };
  const put = (v) => { if (bi && Math.abs(v - 0.5) < 0.025) v = 0.5; set(clamp(v)); draw(); save(); };
  let y0 = 0, x0 = 0, v0 = 0;
  el.addEventListener('pointerdown', (e) => { ready(); push(); paintBar(); el.setPointerCapture(e.pointerId); y0 = e.clientY; x0 = e.clientX; v0 = get(); el.focus({ preventScroll: true }); });
  el.addEventListener('pointermove', (e) => { if (el.hasPointerCapture(e.pointerId)) put(v0 + (y0 - e.clientY + (e.clientX - x0) * 0.6) / 170); });
  el.addEventListener('dblclick', () => put(reset)); el.addEventListener('wheel', (e) => { e.preventDefault(); put(get() - Math.sign(e.deltaY) * 0.03); }, { passive: false });
  el.addEventListener('keydown', (e) => { const d = { ArrowUp: 0.02, ArrowRight: 0.02, ArrowDown: -0.02, ArrowLeft: -0.02, PageUp: 0.1, PageDown: -0.1 }[e.key]; if (d) { e.preventDefault(); e.stopPropagation(); put(get() + d); } else if (e.key === 'Home' || e.key === 'End') { e.preventDefault(); put(e.key === 'End' ? 1 : 0); } });
  el.draw = draw; draw(); return el;
}
const pct = (v) => `${Math.round(v * 100)}`;
const masterKnobs = [
  knob('빠르기', () => (st.bpm - 60) / 120, (v) => { st.bpm = Math.round(60 + v * 120); }, () => `${st.bpm}`, { reset: 0.33 }),
  knob('스윙', () => st.swing, (v) => { st.swing = v; }, () => `${Math.round(50 + st.swing * 20)}%`, { reset: 0 }),
  knob('필터', () => (st.filter + 1) / 2, (v) => { st.filter = v * 2 - 1; applyFx(); }, () => (Math.abs(st.filter) < 0.03 ? '열림' : `${st.filter < 0 ? '어둡게' : '얇게'} ${Math.round(Math.abs(st.filter) * 100)}`), { big: true, bi: true }),
  knob('거칠기', () => st.drive, (v) => { st.drive = v; applyFx(); }, () => pct(st.drive), { reset: 0.25 })
];
$('#master').append(...masterKnobs);
let toneKnobs = [];
function paintTone() {
  const i = st.sel, P = () => st.p[i]; let tm = 0; const pre = () => { clearTimeout(tm); if (!playing) tm = setTimeout(() => strike(i, 0.8), 60); };
  toneKnobs = [i === 7 ? '밝기' : '음높이', '길이', '크기'].map((n, k) => knob(n, () => P()[k], (v) => { P()[k] = v; pre(); }, () => pct(P()[k]), { reset: TR[i].d[k] }));
  $('#tone').replaceChildren(...toneKnobs);
}

/* ---------- 버튼들 ---------- */
TR.forEach((t, i) => {
  const b = document.createElement('button'); b.type = 'button'; b.className = 'track'; b.setAttribute('role', 'radio'); b.style.setProperty('--tilt', `${[-1.4, 0.8, -0.5, 1.2, -1, 0.6, 1.4, -0.7][i]}deg`); b.innerHTML = `<b>${t.name}</b>`; b.title = `${t.name} (${t.key.toUpperCase()})`;
  b.addEventListener('pointerdown', () => { select(i); strike(i); }); b.addEventListener('click', (e) => { if (e.detail === 0) { select(i); strike(i); } }); $('#tracks').append(b);
});
const COLS = ['#b9472d', '#d48a35', '#d9b64f', '#e8dfc8'];
for (let i = 0; i < 16; i++) { const b = document.createElement('button'); b.type = 'button'; b.className = 'key'; b.style.setProperty('--c', COLS[i >> 2]); b.innerHTML = `<u></u><i>${i + 1}</i>`; $('#keys').append(b); }
const keys = [...$('#keys').children];
let paintV = null, drag = null;
const cyc = (v) => (v + 1) % 3; // 꺼짐 → 보통 → 강하게
function setStep(tr, i, v, sound = true) { const p = st.pat[st.cur]; if (p.t[tr][i] === v) return; p.t[tr][i] = v; if (v && sound && !playing) { const c = ready(); if (c) hit(c, bus.inp, TR[tr].id, c.currentTime + 0.003, VEL[v], st.p[tr], p.n[i], chokes); flash(tr); } }
$('#keys').addEventListener('pointerdown', (e) => {
  const k = e.target.closest('.key'); if (!k) return; e.preventDefault(); ready(); push(); const i = keys.indexOf(k); k.focus({ preventScroll: true }); $('#keys').setPointerCapture(e.pointerId);
  const p = st.pat[st.cur]; paintV = cyc(p.t[st.sel][i]); drag = { i, y: e.clientY, n: p.n[i], mode: null, was: p.t[st.sel][i] }; k.classList.add('is-down'); setStep(st.sel, i, paintV); haptic(6); paint();
});
$('#keys').addEventListener('pointermove', (e) => {
  if (!drag) return; const p = st.pat[st.cur], dy = drag.y - e.clientY;
  if (st.sel === 7 && drag.mode !== 'paint' && (drag.mode === 'note' || Math.abs(dy) > 14)) { // 베이스는 위아래로 끌어 음을 고른다
    if (!drag.mode) { drag.mode = 'note'; p.t[7][drag.i] = Math.max(drag.was, 1); } const n = clamp(drag.n + Math.round(dy / 16), 0, 9); if (n !== p.n[drag.i]) { p.n[drag.i] = n; hit(audio.ctx, bus.inp, 'bass', audio.ctx.currentTime + 0.003, 0.7, st.p[7], n); } paint(); return;
  }
  const k = document.elementFromPoint(e.clientX, e.clientY)?.closest?.('.key'); if (!k) return; const i = keys.indexOf(k); if (i !== drag.i && drag.mode !== 'note') { drag.mode = 'paint'; drag.i = i; if (paintV === 2 && !p.t[st.sel][i]) setStep(st.sel, i, 1, false); else setStep(st.sel, i, paintV, false); paint(); }
});
const endDrag = () => { if (drag) { drag = null; keys.forEach((k) => k.classList.remove('is-down')); save(); } };
$('#keys').addEventListener('pointerup', endDrag); $('#keys').addEventListener('pointercancel', endDrag);
keys.forEach((k, i) => { k.addEventListener('click', (e) => { if (e.detail === 0) { ready(); push(); setStep(st.sel, i, cyc(st.pat[st.cur].t[st.sel][i])); paint(); save(); } });
  k.addEventListener('keydown', (e) => { const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (d) { e.preventDefault(); keys[(i + d + 16) % 16].focus(); } const n = { ArrowUp: 1, ArrowDown: -1 }[e.key]; if (n) { e.preventDefault(); if (st.sel === 7) { push(); const p = st.pat[st.cur]; p.n[i] = clamp(p.n[i] + n, 0, 9); p.t[7][i] = p.t[7][i] || 1; paint(); save(); } else select((st.sel - n + 8) % 8); } }); });
'ABCD'.split('').forEach((L, i) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'mini'; b.textContent = L; b.setAttribute('aria-label', `패턴 ${L}`); b.onclick = () => { if (chainOn) { push(); if (st.chain.length < 8) st.chain.push(i); else window.WonderLab?.toast('여덟 마디까지 이을 수 있어요.'); } st.cur = i; paint(); save(); }; $('#pats').append(b); });
function select(i) { if (st.sel === i) return; st.sel = i; paintTone(); paint(); }
$('#b-play').onclick = () => (playing ? halt() : start());
$('#b-rec').onclick = () => { recOn = !recOn; if (recOn && !playing) start(); paintBar(); };
$('#b-chain').onclick = () => { push(); if (!chainOn) { st.chain = []; chainOn = true; } else { chainOn = false; if (!st.chain.length) st.chain = [st.cur]; slot = 0; } paint(); save(); };
$('#b-undo').onclick = () => { const c = undo.pop(); if (c) { chainOn = false; decode(c); applyFx(); masterKnobs.forEach((k) => k.draw()); paintTone(); paint(); save(); } };
$('#b-clear').onclick = () => { push(); st.pat[st.cur] = blank(); paint(); save(); };
audio.bindMute($('#b-mute'));
const dlg = $('#beats');
$('#beat-list').append(...BEATS.map((b, i) => { const x = document.createElement('button'); x.type = 'button'; x.className = 'cass'; x.style.setProperty('--c', b.c); x.innerHTML = `<b>${b.name}</b><span>${b.kind}</span><em>${b.bpm}</em>`; x.onclick = () => { const old = encode(); loadBeat(i); undo = [old]; paint(); masterKnobs.forEach((k) => k.draw()); paintTone(); save(); dlg.close(); if (!playing) start(); }; return x; }));
$('#b-beats').onclick = () => dlg.showModal(); $('#b-shut').onclick = () => dlg.close(); dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });
$('#b-share').onclick = () => { const url = `${location.origin}${location.pathname}#b=${encode()}`; history.replaceState(null, '', url); window.WonderLab?.share({ title: '리듬박스 비트', text: `${st.bpm}박으로 만든 비트입니다. 열어서 재생을 눌러 보세요.`, url }); };
/** 이어 붙인 패턴을 두 바퀴, 오프라인으로 그려 낸다 */
async function bounce(loops = 1, tail = 0.8) {
  const seq = Array.from({ length: loops }, () => st.chain.length ? st.chain : [st.cur]).flat(), sr = 44100, len = seq.length * 16 * s16() + tail, o = new OfflineAudioContext(2, Math.ceil(len * sr), sr), comp = o.createDynamicsCompressor(), m = o.createGain(); comp.threshold.value = -14; comp.ratio.value = 5; comp.attack.value = 0.004; comp.release.value = 0.18; m.gain.value = 0.8; m.connect(comp).connect(o.destination);
  const r = rack(o, m), ch = {}; r.set(st.filter, st.drive, 0, 0); seq.forEach((p, k) => { for (let i = 0; i < 16; i++) fire(o, r.inp, p, i, k * 16 * s16() + stepTime(i, st.bpm, st.swing) + 0.002, ch); }); return o.startRendering();
}
function wav(b) { const L = b.getChannelData(0), R = b.getChannelData(1), n = L.length, d = new DataView(new ArrayBuffer(44 + n * 4)), s = (o, t) => [...t].forEach((c, i) => d.setUint8(o + i, c.charCodeAt(0))); let pk = 0.001; for (let i = 0; i < n; i++) pk = Math.max(pk, Math.abs(L[i]), Math.abs(R[i])); const g = 0.94 / pk; s(0, 'RIFF'); d.setUint32(4, 36 + n * 4, true); s(8, 'WAVEfmt '); d.setUint32(16, 16, true); d.setUint16(20, 1, true); d.setUint16(22, 2, true); d.setUint32(24, b.sampleRate, true); d.setUint32(28, b.sampleRate * 4, true); d.setUint16(32, 4, true); d.setUint16(34, 16, true); s(36, 'data'); d.setUint32(40, n * 4, true); for (let i = 0; i < n; i++) { d.setInt16(44 + i * 4, L[i] * g * 32767, true); d.setInt16(46 + i * 4, R[i] * g * 32767, true); } return new Blob([d], { type: 'audio/wav' }); }
$('#b-wav').onclick = async (e) => { const b = e.currentTarget; b.disabled = true; b.textContent = '굽는 중'; try { const f = wav(await bounce(st.chain.length > 2 ? 1 : 2)); const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = `beat-${st.bpm}.wav`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); window.WonderLab?.toast('WAV 파일로 저장했어요.'); } finally { b.disabled = false; b.innerHTML = 'WAV<i> 저장</i>'; } };
addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey) { if (e.key.toLowerCase() === 'z') { e.preventDefault(); $('#b-undo').click(); } return; }
  if (e.altKey || e.repeat || dlg.open) return; const i = TR.findIndex((t) => t.key === e.key.toLowerCase());
  if (i >= 0) { select(i); strike(i); } else if (e.key === ' ' && !e.target.matches('button')) { e.preventDefault(); $('#b-play').click(); }
});

/* ---------- 화면 ---------- */
function paintBar() { const b = $('#b-play'); b.textContent = playing ? '멈추기' : '재생'; b.setAttribute('aria-pressed', String(playing)); $('#b-rec').setAttribute('aria-pressed', String(recOn)); $('#b-undo').disabled = !undo.length; const c = $('#b-chain'); c.setAttribute('aria-pressed', String(chainOn)); c.textContent = chainOn ? '다 이었어요' : '잇기'; }
function paint() {
  const p = st.pat[st.cur]; keys.forEach((k, i) => { const v = p.t[st.sel][i]; k.dataset.v = v; k.firstChild.textContent = st.sel === 7 && v ? BNAME[p.n[i]] : ''; k.setAttribute('aria-pressed', String(!!v)); k.setAttribute('aria-label', `${TR[st.sel].name} ${i + 1}칸, ${['꺼짐', '보통', '강하게'][v]}${st.sel === 7 && v ? ', ' + BNAME[p.n[i]] : ''}`); });
  [...$('#tracks').children].forEach((b, i) => b.setAttribute('aria-checked', String(i === st.sel))); [...$('#pats').children].forEach((b, i) => b.setAttribute('aria-pressed', String(i === st.cur)));
  $('#tip').textContent = chainOn ? 'A, B, C, D를 연주할 순서대로 누른 뒤 "다 이었어요"를 눌러 주세요.' : st.sel === 7 ? '베이스 칸은 위아래로 끌면 음이 바뀝니다.' : '칸을 한 번 누르면 켜지고, 또 누르면 강하게, 한 번 더 누르면 꺼집니다.'; paintBar();
}
const lcd = $('#lcd'), g = lcd.getContext('2d'); let geo = null;
const lv = fitCanvas(lcd, { ctx: g });
lcd.addEventListener('pointerdown', (e) => { if (!geo) return; const r = lcd.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, tr = Math.floor((y - geo.y) / geo.rh), i = Math.floor((x - geo.x) / geo.cw); if (tr < 0 || tr > 7) return; select(tr); if (i >= 0 && i < 16) { ready(); push(); setStep(tr, i, cyc(st.pat[st.cur].t[tr][i])); save(); } else strike(tr); paint(); });
const wavBuf = new Float32Array(1024);
loop({ render() {
  if (playing) { const c = audio.ctx, t = c.currentTime - (c.outputLatency || 0); while (shown.length && shown[0].t <= t) { now = shown.shift(); history_.push(now); if (history_.length > 3) history_.shift(); const p = st.pat[now.pat]; TR.forEach((_, k) => { if (p.t[k][now.pos]) flash(k); }); if (chainSeq() && now.pos === 0 && !drag) { st.cur = now.pat; paint(); } keys.forEach((k, i) => k.classList.toggle('is-now', i === now.pos)); } }
  const { w, h } = lv, small = w < 520, INKC = '#20301c', x0 = small ? 50 : 74, top = small ? 25 : 32, ch = (h - top - 6) / 8, cw = (w - x0 - 8) / 16; geo = { x: x0, y: top, rh: ch, cw };
  const bgc = g.createLinearGradient(0, 0, w, h); bgc.addColorStop(0, '#a9b98a'); bgc.addColorStop(0.5, '#b9c799'); bgc.addColorStop(1, '#9aab7c'); g.fillStyle = bgc; g.fillRect(0, 0, w, h);
  g.fillStyle = INKC; g.textAlign = 'left'; g.font = `600 ${small ? 13 : 16}px "IBM Plex Mono", monospace`; g.fillText(`${st.bpm}`, 8, small ? 17 : 21); g.font = `${small ? 13 : 15}px "Do Hyeon", sans-serif`; g.fillText('박', small ? 34 : 40, small ? 17 : 21);
  const seq = chainOn || st.chain.length > 1 ? st.chain : [st.cur]; let sx = x0 + 12; seq.forEach((p, i) => { const onNow = playing && chainSeq() && now && i === now.slot % st.chain.length; g.fillStyle = INKC; if (onNow) { g.fillRect(sx - 3, small ? 4 : 6, small ? 15 : 18, small ? 17 : 20); g.fillStyle = '#b9c799'; } g.fillText('ABCD'[p], sx, small ? 17 : 21); sx += small ? 18 : 23; }); if (chainOn && Math.floor(performance.now() / 400) % 2) { g.fillStyle = INKC; g.fillRect(sx, small ? 7 : 9, 8, 12); }
  // 소리 파형
  if (an) { an.getFloatTimeDomainData(wavBuf); g.strokeStyle = INKC; g.lineWidth = 1.4; g.beginPath(); const a = w - (small ? 86 : 190), b = w - 10; for (let i = 0; i <= 80; i++) g.lineTo(lerp(a, b, i / 80), top / 2 - clamp(wavBuf[i * 10] * 1.6, -1, 1) * (top / 2 - 4)); g.stroke(); }
  g.fillStyle = 'rgba(32,48,28,.55)'; g.fillRect(6, top - 3, w - 12, 1);
  const p = st.pat[st.cur], live = playing && now && now.pat === st.cur ? now.pos : -1; g.font = `${Math.min(small ? 12 : 14, Math.max(9, ch * 0.98))}px "Do Hyeon", sans-serif`;
  if (live >= 0) { g.fillStyle = 'rgba(32,48,28,.2)'; g.fillRect(x0 + live * cw, top, cw, ch * 8); }
  TR.forEach((t, k) => {
    const y = top + k * ch; if (k === st.sel) { g.fillStyle = INKC; g.fillRect(4, y + 1, x0 - 9, ch - 2); g.fillStyle = '#c3d0a4'; } else g.fillStyle = INKC; g.fillText(t.name, 8, y + ch / 2 + 5);
    for (let i = 0; i < 16; i++) { const v = p.t[k][i], x = x0 + i * cw, on = v && i === live; if (!v) { g.fillStyle = i % 4 ? 'rgba(32,48,28,.16)' : 'rgba(32,48,28,.36)'; g.fillRect(x + cw / 2 - 1.5, y + ch / 2 - 1.5, 3, 3); continue; } g.fillStyle = on ? '#0a1408' : INKC; const m = on ? 0.5 : 2.5, bw = cw - m * 2; if (v === 2) g.fillRect(x + m, y + m, bw, ch - m * 2); else { const hh = (ch - m * 2) * 0.55; g.fillRect(x + m, y + (ch - hh) / 2, bw, hh); } if (k === 7 && !small) { g.fillStyle = '#c3d0a4'; g.textAlign = 'center'; if (v === 2 || ch > 22) g.fillText(BNAME[p.n[i]], x + cw / 2, y + ch / 2 + 5); g.textAlign = 'left'; } }
  });
  g.fillStyle = 'rgba(255,255,255,.10)'; g.beginPath(); g.moveTo(w * 0.62, 0); g.lineTo(w * 0.82, 0); g.lineTo(w * 0.58, h); g.lineTo(w * 0.38, h); g.fill();
} }).start();

loadBeat(0);
{ const m = location.hash.match(/b=([^&]+)/); let ok = m && decode(decodeURIComponent(m[1])); if (!ok) { try { const s = localStorage.getItem(SAVE); ok = s && decode(s); } catch { /* 없음 */ } } masterKnobs.forEach((k) => k.draw()); paintTone(); paint(); }

window.__lab = { st, BEATS, loadBeat, encode, decode, bounce, hit, rack, TR, logT, stepTime, get playing() { return playing; }, get undo() { return undo.length; }, level() { if (!an) return 0; an.getFloatTimeDomainData(wavBuf); return Math.max(...wavBuf.map(Math.abs)); } };
