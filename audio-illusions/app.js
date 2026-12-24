import { $, clamp, lerp, damp, reduced, fitCanvas, pointIn, audio, loop, haptic, rng } from '../lib/kit.js';
import { fx } from '../lib/fx.js';
import { makeArt } from './art.js';

/* ---------- 소리 만들기 (모두 표본 배열을 직접 계산한다. 점검도 같은 함수를 쓴다) ---------- */
const TAU = Math.PI * 2;
const st = (sr, sec) => [new Float32Array(Math.round(sr * sec)), new Float32Array(Math.round(sr * sec))];
/** 셰퍼드-리세 글리산도. 한 옥타브 오르는 8초를 끝과 처음이 정확히 이어지게 만든다. */
export function* shepardSteps(sr, down) { // 무거워서 조각조각 만든다. 여는 동안 미리 만들고, 덜 됐을 때 누르면 남은 만큼만 마저 만든다
  const T = 8, n = Math.round(sr * T), V = 9, f0 = 27.5, out = new Float32Array(n), ph = new Float64Array(V);
  // 성부 i의 끝 위상이 성부 i+1의 시작 위상이 되면 이음매가 사라진다
  const turns = (f) => f * n / sr / Math.LN2; // 한 바퀴 동안 쌓이는 위상(회전수)
  for (let i = 1; i < V; i++) ph[i] = (ph[i - 1] + turns(f0 * 2 ** (i - 1))) % 1;
  const grow = 2 ** (1 / n);
  for (let v = 0; v < V; v++) {
    let p = ph[v], step = f0 * 2 ** v / sr;
    for (let i = 0; i < n; i++) {
      if (!(i & 8191)) yield;
      const u = i / n, x = (v + u) / V, a = Math.exp(-(((x - 0.47) / 0.17) ** 2) / 2) * Math.min(1, x * 9, (1 - x) * 9);
      out[i] += Math.sin(TAU * p) * a; p += step; step *= grow;
    }
  }
  for (let i = 0; i < n; i++) out[i] *= 0.12;
  if (down) out.reverse(); // 거꾸로 틀면 그대로 내려가는 소리가 된다
  return [out, out];
}
const finish = (it) => { let r; do r = it.next(); while (!r.done); return r.value; };
export const genShepard = (sr, down) => finish(shepardSteps(sr, down));
/** 리세 리듬: 두 배씩 빠른 층이 겹쳐, 한 바퀴 뒤 정확히 처음으로 돌아온다. */
export const RIS = { N: 16, layers: [-1, 0, 1, 2], T: 16 * Math.LN2 };
export function risBeats(k) { // 층 k의 박 시각들
  const n = RIS.N * 2 ** k, out = []; for (let b = 0; b < n; b++) out.push(RIS.T * Math.log2(1 + b / n)); return out;
}
export const risAmp = (k, t) => Math.sin(Math.PI * clamp((k + 1 + t / RIS.T) / 4)) ** 2;
export function genRisset(sr, down) {
  const n = Math.round(sr * RIS.T), out = new Float32Array(n), r = rng(5), hit = new Float32Array(Math.round(sr * 0.2));
  for (let i = 0; i < hit.length; i++) { const t = i / sr; hit[i] = Math.sin(TAU * (210 * t + 26 * (1 - Math.exp(-t * 60)) / 6)) * Math.exp(-t * 26) + (r() * 2 - 1) * 0.5 * Math.exp(-t * 170); }
  for (const k of RIS.layers) for (const t of risBeats(k)) { const s = Math.round(t * sr), a = risAmp(k, t) * 0.24; for (let i = 0; i < hit.length; i++) out[(s + i) % n] += hit[i] * a; }
  if (down) out.reverse();
  return [out, out];
}
const env = (t, d, a = 0.012, r = 0.03) => clamp(Math.min(t / a, (d - t) / r));
export const MISS = { f: 220, a: [1, 2, 3, 4, 5, 6, 7, 8], b: [3, 4, 5, 6, 7, 8], d: 0.9, gap: 0.25 };
export function genMissing(sr, which = 'ab') {
  const seq = which === 'ab' ? [MISS.a, MISS.b] : [MISS.b], step = MISS.d + MISS.gap, [o] = st(sr, step * seq.length);
  seq.forEach((hs, s) => { for (let i = 0; i < MISS.d * sr; i++) { const t = i / sr; let v = 0; for (const h of hs) v += Math.sin(TAU * MISS.f * h * t + h * h * 0.7) / (1 + h * 0.18); o[Math.round(s * step * sr) + i] = v * 0.06 * env(t, MISS.d, 0.03, 0.08); } });
  return [o, o];
}
/** 기음 없이 윗배음 네 개만으로 부르는 가락 (작은 별 첫 소절) */
export function genMissTune(sr) {
  const deg = [0, 0, 7, 7, 9, 9, 7], d = 0.42, [o] = st(sr, d * 8 + 0.4);
  deg.forEach((s, k) => { const f = 196 * 2 ** (s / 12), D = k === 6 ? d * 1.9 : d * 0.92; for (let i = 0; i < D * sr; i++) { const t = i / sr; let v = 0; for (const h of [3, 4, 5, 6]) v += Math.sin(TAU * f * h * t + h); o[Math.round(k * d * sr) + i] += v * 0.07 * env(t, D, 0.02, 0.1); } });
  return [o, o];
}
export function genBinaural(sr, diff, mono) {
  const [l, r] = st(sr, 1), n = l.length; // 1초에 220번, 220+Δ번이므로 1초 고리가 딱 맞는다
  for (let i = 0; i < n; i++) { const a = Math.sin(TAU * 220 * i / n) * 0.13, b = Math.sin(TAU * (220 + diff) * i / n) * 0.13; if (mono) l[i] = r[i] = (a + b) * 0.7; else { l[i] = a; r[i] = b; } }
  return [l, r];
}
/** 셰퍼드 화음 하나 (옥타브 6개, 음이름 pc만 있고 옥타브는 모호하다) */
export function genTritone(sr, pc) {
  const d = 0.5, [o] = st(sr, d * 2 + 0.05);
  [pc, pc + 6].forEach((p, k) => { for (let oc = 0; oc < 7; oc++) { const f = 32.703 * 2 ** (oc + (p % 12) / 12), x = Math.log2(f / 523.25), a = Math.exp(-((x / 1.25) ** 2) / 2) * 0.13; for (let i = 0; i < d * sr; i++) { const t = i / sr; o[Math.round(k * d * sr) + i] += Math.sin(TAU * f * t) * a * env(t, d, 0.01, 0.02); } } });
  return [o, o];
}
export const CONT = { on: 0.62, off: 0.22, f: 880 };
export function genContinuity(sr, noise) {
  const cyc = CONT.on + CONT.off, [o] = st(sr, cyc * 4), n = o.length, r = rng(3), N = Math.round(CONT.off * sr), nz = new Float32Array(N + 2000);
  // 음 둘레 대역의 잡음 (2차 공명 필터)
  const w = TAU * CONT.f / sr, R = 1 - 0.055, c1 = 2 * R * Math.cos(w), c2 = -R * R; let a = 0, b = 0;
  for (let i = 0; i < nz.length; i++) { const v = (r() * 2 - 1) * 0.12 + c1 * a + c2 * b; b = a; a = v; nz[i] = v; }
  let p = 0;
  for (let i = 0; i < n; i++) {
    const t = (i / sr) % cyc, on = t < CONT.on; p += CONT.f / sr;
    if (on) o[i] = Math.sin(TAU * p) * 0.07 * env(t, CONT.on, 0.004, 0.004);
    else if (noise) o[i] = nz[Math.min(N - 1, Math.round((t - CONT.on) * sr)) + 1500] * 0.148 * env(t - CONT.on, CONT.off, 0.004, 0.004);
  }
  return [o, o];
}
export function genOctave(sr) {
  const d = 0.25, [l, r] = st(sr, d * 2);
  for (let s = 0; s < 2; s++) for (let i = 0; i < d * sr; i++) { const t = i / sr, e = env(t, d, 0.006, 0.006) * 0.11, k = Math.round(s * d * sr) + i; const lo = Math.sin(TAU * 400 * t) * e * 1.25, hi = Math.sin(TAU * 800 * t) * e; l[k] = s ? hi : lo; r[k] = s ? lo : hi; }
  return [l, r];
}
export function genNoise(sr, type) {
  const n = sr * 5, fade = Math.floor(sr * 0.3), x = new Float32Array(n + fade); let a = 0, b = 0, c = 0, q = 0, e = 0;
  for (let i = 0; i < x.length; i++) {
    const w = Math.random() * 2 - 1;
    if (type === 0) x[i] = w; else if (type === 1) { a = 0.99765 * a + w * 0.099046; b = 0.963 * b + w * 0.2965164; c = 0.57 * c + w * 1.0526913; x[i] = a + b + c + w * 0.1848; } else { q = q * 0.997 + w * 0.05; x[i] = q; }
  }
  for (let i = 0; i < fade; i++) x[i] = x[i] * Math.sqrt(i / fade) + x[n + i] * Math.sqrt(1 - i / fade);
  const o = x.slice(0, n); for (const v of o) e += v * v; const k = 0.055 / Math.sqrt(e / n); for (let i = 0; i < n; i++) o[i] *= k; // 세 잡음의 평균 세기를 같게
  return [o, o];
}

/* ---------- 재생기 ---------- */
const player = { src: null, g: null, t0: 0, dur: 1, loop: true, gain: 1, data: null, anL: null, anR: null, cache: new Map() };
function play(key, gen, { loop: lp = true, gain = 1 } = {}) {
  const c = audio.ensure(); if (!c) return;
  stop();
  let e = player.cache.get(key);
  if (!e) { const d = gen(c.sampleRate), b = c.createBuffer(2, d[0].length, c.sampleRate); b.copyToChannel(d[0], 0); b.copyToChannel(d[1], 1); player.cache.set(key, (e = { b, d })); }
  if (!player.anL) { player.anL = c.createAnalyser(); player.anR = c.createAnalyser(); for (const a of [player.anL, player.anR]) { a.fftSize = 8192; a.smoothingTimeConstant = 0.6; } }
  const s = c.createBufferSource(), g = c.createGain(), sp = c.createChannelSplitter(2); s.buffer = e.b; s.loop = lp;
  g.gain.setValueAtTime(0, c.currentTime); g.gain.linearRampToValueAtTime(gain, c.currentTime + (lp ? 0.14 : 0.01));
  s.connect(g).connect(audio.master); g.connect(sp); sp.connect(player.anL, 0); sp.connect(player.anR, 1);
  const at = c.currentTime + 0.02; s.start(at);
  Object.assign(player, { src: s, g, t0: at, dur: e.b.duration, loop: lp, gain, data: e.d, key });
  s.onended = () => { if (player.src === s) { player.src = null; paintCtl(); } };
  paintCtl();
}
function stop() {
  const { src, g } = player; if (!src) return; const c = audio.ctx; player.src = null; clearTimeout(duckT);
  g.gain.cancelScheduledValues(c.currentTime); g.gain.setValueAtTime(g.gain.value, c.currentTime); g.gain.linearRampToValueAtTime(0, c.currentTime + 0.12); src.stop(c.currentTime + 0.14);
}
/** 손으로 연주하는 동안 틀어 둔 소리를 살짝 물린다 */
let duckT = 0;
function duck() {
  const { src, g, gain } = player; if (!src) return; const t = audio.ctx.currentTime; g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(gain * 0.28, t, 0.05);
  clearTimeout(duckT); duckT = setTimeout(() => { if (player.g === g && player.src) g.gain.setTargetAtTime(gain, audio.ctx.currentTime, 0.18); }, 320);
}
const on = (k) => !!player.src && (k === undefined || player.key.startsWith(k));
const posT = () => (player.src ? Math.max(0, audio.ctx.currentTime - player.t0 - (audio.ctx.outputLatency || 0)) : 0);

/* ---------- 그림판 ---------- */
const cv = $('#art'), g = cv.getContext('2d'); let W = 1, H = 1, T = 0, over = 0, fresh = true;
const view = fitCanvas(cv, { ctx: g, onResize: () => { fresh = true; } });
const paper = (c) => { g.fillStyle = c; g.fillRect(0, 0, W, H); };
const line = (pts, c, w = 2) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); for (const p of pts) g.lineTo(p[0], p[1]); g.stroke(); };
const text = (t, x, y, c, s = 13, al = 'center') => { g.fillStyle = c; g.font = `${s >= 14 ? 700 : 400} ${s}px "Gowun Batang", serif`; g.textAlign = al; g.fillText(t, x, y); };
const GR = 'rgba(232,240,230,.16)', LT = '#e8efe6', HOT = '#ffb65c', COOL = '#8fd6cf';
const dark = () => { const q = g.createLinearGradient(0, 0, 0, H); q.addColorStop(0, '#2a2119'); q.addColorStop(1, '#14100d'); g.fillStyle = q; g.fillRect(0, 0, W, H); };
/* 속 보기 공용: 실제 재생 중인 소리의 스펙트럼 (로그 눈금) */
const bins = new Float32Array(4096); let held = null;
function spectrum({ lo = 80, hi = 8000, an = player.anL, marks = [], col = HOT, x0 = 36, x1 = W - 16, y0 = 24, y1 = H - (H < 300 ? 54 : 34), label } = {}) {
  const fx = (f) => lerp(x0, x1, Math.log(f / lo) / Math.log(hi / lo));
  g.strokeStyle = GR; g.lineWidth = 1; for (const f of [50, 100, 200, 500, 1000, 2000, 5000, 10000]) if (f >= lo && f <= hi) { g.beginPath(); g.moveTo(fx(f), y0); g.lineTo(fx(f), y1); g.stroke(); text(f >= 1000 ? `${f / 1000}k` : f, fx(f), y1 + 17, '#aab5ac', 12); }
  text('Hz', x0 - 6, y1 + 17, '#aab5ac', 12, 'right');
  if (an && on()) { an.getFloatFrequencyData(bins); held = Float32Array.from(bins); }
  if (held) {
    const hz = audio.ctx.sampleRate / 8192; g.fillStyle = col; const steps = Math.floor(x1 - x0);
    for (let i = 0; i < steps; i += 2) { const f = lo * (hi / lo) ** (i / steps), f2 = lo * (hi / lo) ** ((i + 2) / steps); let m = -200; for (let b = Math.floor(f / hz); b <= Math.ceil(f2 / hz); b++) m = Math.max(m, held[b] ?? -200); const h = clamp((m + 92) / 62) * (y1 - y0); if (h > 1) g.fillRect(x0 + i, y1 - h, 1.6, h); }
  } else text('재생하면 실제 소리의 성분이 나타나요', W / 2, H / 2, LT, 15);
  for (const m of marks) { const x = fx(m.f); g.setLineDash([4, 4]); line([[x, y0], [x, y1]], m.c || COOL, 1.4); g.setLineDash([]); text(m.t, clamp(x, 60, W - 60), y0 - 7, m.c || COOL, 13); }
  if (label) text(label, x1, y0 + 14, LT, 13, 'right');
  return fx;
}
/* 속 보기 공용: 실제 표본 파형 */
function wave(d, t, span, y, h, col, sr = audio.ctx?.sampleRate || 44100, x0 = 14, x1 = W - 14) {
  if (!d) return; const n = d.length, i0 = Math.floor((t - span / 2) * sr), cols = Math.floor(x1 - x0); g.fillStyle = col;
  let pk = 0.001; for (let i = 0; i < n; i += 37) pk = Math.max(pk, Math.abs(d[i]));
  for (let x = 0; x < cols; x++) { let lo = 1e9, hi = -1e9; const a = i0 + Math.floor(x / cols * span * sr), b = i0 + Math.floor((x + 1) / cols * span * sr), q = Math.max(1, (b - a) >> 5); for (let i = a; i <= b; i += q) { const v = d[((i % n) + n) % n]; if (v < lo) lo = v; if (v > hi) hi = v; } g.fillRect(x0 + x, y - hi / pk * h, 1.2, Math.max(1.4, (hi - lo) / pk * h)); }
}


/* ---------- 전시실 ---------- */
const S = { dir: 1, diff: 10, mono: false, noise: 1, hz: 8000, ear: null, tri: null, trial: -1, taps: [], beat: null, colour: 0, toneOn: false, sweep: null, listen: 0, heard: false };
const PC = ['도', '도♯', '레', '레♯', '미', '파', '파♯', '솔', '솔♯', '라', '라♯', '시'];
const btnGo = (label, off, key, fn) => ({ label: () => (on(key) ? off : label), pressed: () => on(key), go: true, run: () => (on(key) ? (stop(), paintCtl()) : fn()) });
const early = { it: null, out: null }; // 첫 방의 소리를 여는 동안 미리 만든다
function prepare() { const t = performance.now(); while (early.it && performance.now() - t < 5) { const r = early.it.next(); if (r.done) { early.out = r.value; early.it = null; } } if (early.it) window.requestIdleCallback ? requestIdleCallback(prepare, { timeout: 200 }) : setTimeout(prepare, 30); }
const shepData = (sr) => { if (S.dir > 0 && sr === 48000) { if (early.it) { early.out = finish(early.it); early.it = null; } if (early.out) return early.out; } return genShepard(sr, S.dir < 0); };
const shep = () => play('shep' + S.dir, shepData), ris = () => play('ris' + S.dir, (sr) => genRisset(sr, S.dir < 0));
const biPlay = () => play(`bi${S.diff}${S.mono ? 'm' : ''}`, (sr) => genBinaural(sr, S.diff, S.mono));
const conPlay = () => play('con' + S.noise, (sr) => genContinuity(sr, S.noise));
const nzPlay = (i) => { S.colour = i; play('nz' + i, (sr) => genNoise(sr, i)); };
// key: 이 방의 소리, ask: 이만큼 들으면 물음이 저절로 떠오른다(초)
const ROOMS = [
  { id: 'shepard', key: 'shep', ask: 9.5, wall: '#7c3029', title: '끝없는 계단', lead: '음이 쉬지 않고 올라가요. 계단을 돌려 보세요.', leadDn: '음이 쉬지 않고 내려가요. 계단을 돌려 보세요.',
    ctl: () => [btnGo('듣기', '멈추기', 'shep', shep), { label: () => (S.dir > 0 ? '내려가기' : '올라가기'), cls: 'opt', run: () => { S.dir *= -1; $('#lead').textContent = S.dir > 0 ? cur.lead : cur.leadDn; shep(); } }],
    q: '8초 전보다 음이 얼마나 달라졌을까요?', a: ['한 옥타브쯤 달라졌다', '조금 달라졌다', '그대로다'], ok: 2, fool: '달라진 것',
    truth: ['8초 전과 똑같은 소리예요', '8초짜리 녹음 하나를 이어 붙였을 뿐이에요. 한 옥타브 간격의 사인파 아홉 개가 함께 오르는데, 맨 위 음은 스르르 사라지고 맨 아래에서는 새 음이 스며들어요. 귀는 오르는 방향만 듣고 높이를 놓쳐요. 로저 셰퍼드(1964)의 음을 장클로드 리세가 끊김 없이 이었어요.'] },
  { id: 'risset', key: 'ris', ask: 13, wall: '#274a4f', title: '끝없이 빨라지는 북', lead: '북이 점점 빨라져요. 언제까지 빨라질까요?', leadDn: '북이 점점 느려져요. 언제까지 느려질까요?',
    ctl: () => [btnGo('듣기', '멈추기', 'ris', ris), { label: () => (S.dir > 0 ? '느려지기' : '빨라지기'), cls: 'opt', run: () => { S.dir *= -1; $('#lead').textContent = S.dir > 0 ? cur.lead : cur.leadDn; ris(); } }],
    q: '30초를 들으면 박자는 처음보다 얼마나 달라질까요?', a: ['네 배쯤', '두 배쯤', '돌고 돌아 처음과 같다'], ok: 2, fool: '달라진 것',
    truth: ['약 11초마다 처음으로 돌아와요', '두 배씩 빠른 북 네 층이 함께 빨라져요. 가장 빠른 층은 작아지다 사라지고, 그 절반 빠르기의 층이 조용히 들어와요. 셰퍼드 음의 원리를 박자로 옮긴 것으로, 리세의 이름을 따 리세 리듬이라고 불러요.'] },
  { id: 'missing', key: 'miss', ask: 4.6, wall: '#5c5a33', title: '빠진 파이프', lead: '소리 둘을 견줘 보세요. 두 번째는 어딘가 달라요.',
    ctl: () => [btnGo('듣기', '멈추기', 'miss', () => play('miss', genMissing)), ...(done('missing') ? [{ label: () => '가락 듣기', name: '바탕음을 뺀 가락 듣기', run: () => play('mtune', genMissTune, { loop: false }) }] : [])],
    q: '두 번째 소리의 음높이는 첫 번째와 비교해 어떤가요?', a: ['더 높다', '같다, 음색만 다르다'], ok: 1,
    truth: ['바탕이 되는 음을 뺐는데도 같은 높이로 들려요', '두 번째 소리에는 220Hz와 440Hz가 아예 없어요. 660, 880, 1100Hz처럼 220의 배수만 남겼는데, 귀와 뇌가 그 간격에서 220Hz를 되살려 내요. 작은 스피커로도 낮은 목소리를 알아듣는 데 이 능력이 한몫해요. 다르게 들렸다면 음색 변화를 높이 변화로 느낀 것이고, 그런 사람도 적지 않아요.'] },
  { id: 'binaural', key: 'bi', ask: 7, wall: '#2c3f63', title: '머릿속의 떨림', phones: true, lead: '이어폰을 껴 주세요. 두 귀에 조금 다른 음을 따로 들려줘요. 좌우로 문지르면 차이가 바뀌어요.',
    ctl: () => [btnGo('듣기', '멈추기', 'bi', biPlay), ...[4, 10, 18].map((d) => ({ label: () => `${d}Hz`, cls: 'opt hz-opt', name: `두 귀의 차이 ${d}Hz`, pressed: () => S.diff === d, run: () => { S.diff = d; biPlay(); } })), ...(done('binaural') ? [{ label: () => '섞어 듣기', name: '스피커처럼 섞어 듣기', pressed: () => S.mono, run: () => { S.mono = !S.mono; biPlay(); } }] : [])],
    q: '웅웅거리는 떨림이 들렸나요?', a: ['들렸다', '들리지 않았다'], ok: -1,
    truth: ['떨림은 이어폰 안에 없었어요', '한쪽만 끼면 떨림이 사라져요. 두 귀의 신호가 뇌간에서 만나며 차이만큼의 떨림이 생겨요. 섞어 듣기를 켜면 공기 중에서 생기는 진짜 맥놀이가 들리는데, 훨씬 또렷해요. 특정 뇌파를 이끌어 집중이나 명상을 돕는다는 주장은 연구 결과가 엇갈려요.'] },
  { id: 'tritone', key: 'tri', wall: '#5a3350', title: '오르는가, 내리는가', lead: '두 음을 듣고 올라갔으면 위로, 내려갔으면 아래로 그림을 밀어 주세요. 열두 번이에요.',
    ctl: () => (S.tri && !S.tri.done ? [{ label: () => '다시 듣기', run: triPlay }] : [{ label: () => (S.tri?.done || done('tritone') ? '처음부터 다시' : '시작하기'), go: true, run: triStart }]),
    extra(el) { const t = S.tri; if (!t || t.done) return; const r = document.createElement('div'); r.className = 'k-row two'; r.innerHTML = `<p class="big">${t.i + 1}<small> / 12</small></p>`; r.append(mk('올라갔다', () => triAns(1)), mk('내려갔다', () => triAns(-1))); el.append(r); },
    truth: ['정답이 없는 문제예요', '두 음은 정확히 반 옥타브(세온음) 떨어져 있고, 각 음은 여러 옥타브를 겹친 소리라 위아래가 정해져 있지 않아요. 그런데도 사람마다 어떤 음이름은 늘 높게, 어떤 음이름은 늘 낮게 들어요. 원에서 붉은 쪽이 내 귀에 높게 들린 음이름이에요. 다이애나 도이치가 1986년에 발표했어요. 친구와 원을 견줘 보세요.'] },
  { id: 'continuity', key: 'con', ask: 5, wall: '#4b5f4a', title: '기둥 뒤의 실', lead: '기둥마다 거친 잡음이 나요. 가느다란 음만 따라가 보세요.',
    ctl: () => [btnGo('듣기', '멈추기', 'con', conPlay), ...(done('continuity') ? [{ label: () => (S.noise ? '기둥 들기' : '기둥 세우기'), run: () => { S.noise = 1 - S.noise; pillar(); conPlay(); } }] : [])],
    q: '잡음이 들리는 동안 가는 음은 어땠나요?', a: ['잡음 뒤에서 계속 이어졌다', '잡음마다 끊겼다'], ok: 1, fool: '이어진 것', keepArt: true, onTruth() { S.noise = 0; pillar(); conPlay(); },
    truth: ['음은 매번 끊겨 있었어요', '지금은 잡음을 걷어 낸 소리예요. 잡음이 나는 0.22초 동안 가는 음은 완전히 꺼져 있어요. 잡음이 그 음을 덮을 만큼 크면, 뇌는 가려졌을 뿐이라고 여기고 빈 곳을 메워요. 기둥 뒤로 이어진 실처럼요.'] },
  { id: 'octave', key: 'oct', ask: 5, wall: '#7a5a25', title: '뒤바뀐 두 귀', phones: true, lead: '이어폰을 껴 주세요. 어느 귀에 높은 음이, 어느 귀에 낮은 음이 들리나요?',
    ctl: () => [btnGo('듣기', '멈추기', 'oct', () => play('oct', genOctave))],
    q: '어떻게 들렸나요?', a: ['한쪽은 높은 음, 다른 쪽은 낮은 음이 번갈아', '두 귀 모두에 높은 음과 낮은 음이 쉬지 않고', '다르게 들렸다'], ok: 1,
    truth: ['두 귀에는 늘 높은 음과 낮은 음이 함께 나갔어요', '왼쪽이 400Hz일 때 오른쪽은 800Hz, 0.25초 뒤에는 서로 바뀌어요. 빈 순간이 없는데도 많은 사람은 한쪽에서 높은 음, 다른 쪽에서 낮은 음이 번갈아 난다고 들어요. 이어폰을 좌우로 바꿔 껴도 높은 음이 들리는 귀는 대개 그대로예요. 도이치의 옥타브 착각(1974)이에요.'] },
  { id: 'ceiling', wall: '#3d4a55', title: '내 귀의 천장', lead: '풍선을 끌어 올리면 음도 높아져요. 안 들리는 곳이 내 귀와 이 스피커의 천장이에요.',
    ctl: () => [{ label: () => (S.sweep ? '멈추기' : '천천히 올리기'), go: true, pressed: () => !!S.sweep, run: () => (S.sweep ? toneStop() : sweep()) }, ...(S.sweep ? [{ label: () => '이제 안 들려요', run: earDone }] : [{ label: () => '소리 크기 맞추기', name: '1,000Hz로 소리 크기 맞추기', run: () => tone(1000, 1.2) }])],
    extra(el) { el.innerHTML = `<div class="hz"><p class="big" id="hz">${(Math.round(S.hz / 100) * 100).toLocaleString('ko-KR')} Hz</p><input id="hz-s" type="range" min="2000" max="20000" step="100" value="${S.hz}" aria-label="주파수"></div><p class="note">안 들려도 볼륨은 올리지 마세요. 안 들리는 음도 크면 귀에 무리가 돼요.</p>`; const r = el.querySelector('#hz-s'); r.oninput = () => { S.sweep = null; tone(+r.value, 1.5); }; },
    truth: ['', '나이가 들수록 높은 음부터 들리지 않게 되는 것은 사실이에요. 하지만 사람마다 차이가 크고, 많은 스피커와 이어폰은 15,000Hz 위를 제대로 내지 못해요. 그래서 귀 나이로 바꾸어 말하지 않아요. 이어폰과 스피커로 각각 재 보면 기기 차이를 확인할 수 있어요. 청력 검사가 아니에요.'] },
  { id: 'metronome', wall: '#6b2f3d', title: '몸속 메트로놈', lead: '네 번 똑딱인 뒤 소리가 꺼져요. 같은 빠르기로 여덟 번 이어서 두드려 주세요.',
    ctl: () => [{ label: () => (S.beat ? (S.beat.open ? '이어서 두드리세요' : '들어 주세요') : S.taps.length ? '다시 해 보기' : '시작하기'), go: true, off: () => !!S.beat, run: beatStart }],
    extra(el) { const b = S.beat; if (b?.open) { const t = mk(`두드리기 ${S.taps.length} / 8`, null); t.id = 'tap'; t.style.cssText = 'width:100%;min-height:56px;font-size:18px;justify-content:center'; t.onpointerdown = (e) => { e.preventDefault(); beatTap(e.timeStamp); }; t.onclick = (e) => { if (e.detail === 0) beatTap(performance.now()); }; el.append(t); } if (S.taps.length && !b) { const d = document.createElement('div'); d.className = 'dots'; S.taps.forEach((v, i) => { const p = document.createElement('i'); p.style.left = `${clamp(50 + v / 4, 2, 98)}%`; p.style.top = `${4 + i * 6}px`; d.append(p); }); el.append(d); const n = document.createElement('p'); n.className = 'note'; n.textContent = '가운데가 정확한 박, 왼쪽은 빠름, 오른쪽은 느림'; el.append(n); } },
    truth: ['', '1분에 120박, 0.5초 간격이에요. 소리가 사라지면 오차가 조금씩 쌓이며 한쪽으로 흐르는 사람이 많아요. 화면과 스피커의 지연 때문에 전체가 몇십 밀리초쯤 밀릴 수 있어서, 고른 정도를 함께 보여 드려요.'] },
  { id: 'noise', key: 'nz', ask: 8, wall: '#4a4a48', title: '잡음에도 색이 있다', lead: '눈, 꽃잎, 낙엽을 차례로 눌러 보세요.',
    ctl: () => ['흰색', '분홍', '갈색'].map((n, i) => ({ label: () => n, name: n + ' 잡음', pressed: () => on('nz' + i), run: () => (on('nz' + i) ? (stop(), paintCtl()) : nzPlay(i)) })),
    q: '비 오는 창가와 가장 닮은 것은 어느 쪽인가요?', a: ['흰 잡음', '분홍 잡음', '갈색 잡음'], ok: -1,
    truth: ['한 옥타브 오를 때마다 줄어드는 양이 달라요', '흰 잡음은 모든 주파수의 세기가 같고, 분홍은 옥타브마다 3데시벨, 갈색은 6데시벨씩 줄어들어요. 귀에는 분홍 잡음이 고르게 들려요. 갈색은 색이 아니라 브라운 운동에서 온 이름이에요.'] }
];

/* 세온음 */
function triStart() { const o = [...PC.keys()]; for (let i = 11; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [o[i], o[j]] = [o[j], o[i]]; } S.tri = { order: o, i: 0, res: {}, done: false, at: 0 }; setMode('rest'); triPlay(); }
const triSound = (p) => { S.trial = p; play('tri' + p, (sr) => genTritone(sr, p), { loop: false }); };
function triPlay() { triSound(S.tri.order[S.tri.i]); }
function triAns(d) {
  const t = S.tri; if (!t || t.done || performance.now() - t.at < 90) return; t.at = performance.now(); t.res[t.order[t.i]] = d; haptic(); audio.tone({ freq: d > 0 ? 660 : 495, type: 'triangle', dur: 0.09, gain: 0.05, cutoff: 1800 }); t.i++;
  if (t.i >= 12) { t.done = true; mark('tritone', 0); reveal(); } else { paint(); setTimeout(() => S.tri === t && !t.done && cur.id === 'tritone' && triPlay(), 520); }
}
/* 귀의 천장 */
let osc = null, og = null, toneTimer = 0;
const hzText = () => { const el = $('#hz'); if (el) { el.textContent = `${(Math.round(S.hz / 100) * 100).toLocaleString('ko-KR')} Hz`; const r = $('#hz-s'); if (document.activeElement !== r || S.sweep) r.value = S.hz; } };
function tone(f, sec) {
  const c = audio.ensure(); if (!c) return; stop(); S.hz = clamp(f, 1000, 20000); if (!S.sweep && $('.plate').dataset.mode === 'truth') setMode('rest');
  if (!osc) { osc = c.createOscillator(); og = c.createGain(); og.gain.value = 0; osc.frequency.value = f; osc.connect(og).connect(audio.master); osc.start(); }
  osc.frequency.setTargetAtTime(f, c.currentTime, 0.015); og.gain.cancelScheduledValues(c.currentTime); og.gain.setTargetAtTime(0.045, c.currentTime, 0.04); S.toneOn = true; hzText();
  clearTimeout(toneTimer); if (sec) toneTimer = setTimeout(toneStop, sec * 1000);
}
function toneStop() { const swept = S.sweep; clearTimeout(toneTimer); S.sweep = null; S.toneOn = false; if (osc) { const o = osc, c = audio.ctx; og.gain.setTargetAtTime(0, c.currentTime, 0.03); o.stop(c.currentTime + 0.25); osc = null; } if (swept && cur?.id === 'ceiling') paint(); }
function sweep() { S.sweep = { t: performance.now(), f: 8000 }; tone(8000); setMode('rest'); }
function earDone() { S.ear = Math.round(S.hz / 100) * 100; try { localStorage.setItem('wl_museum_ear', S.ear); } catch { /* 저장 불가 */ } mark('ceiling', 0); toneStop(); reveal(); }
/* 메트로놈 */
function beatStart() {
  const c = audio.ensure(); if (!c) return; stop(); S.taps = []; const first = c.currentTime + 0.25, lat = (c.outputLatency || c.baseLatency || 0);
  const b = (S.beat = { t0: performance.now() + (0.25 + lat) * 1000, open: false });
  for (let i = 0; i < 4; i++) { const at = first + i * 0.5; audio.tone({ freq: i ? 1180 : 1580, type: 'triangle', at, dur: 0.07, gain: 0.2, attack: 0.001, send: 0.12 }); audio.noise({ at, dur: 0.02, gain: 0.09, freq: 2600 }); }
  setTimeout(() => { if (S.beat === b) { b.open = true; paint(); $('#tap')?.focus({ preventScroll: true }); } }, 1500 + 250 + 200); setTimeout(() => { if (S.beat === b && !S.taps.length) { S.beat = null; paint(); } }, 9000); setMode('rest');
}
function beatTap(ts) {
  const b = S.beat; if (!b?.open) return; const n = S.taps.length; S.taps.push(Math.round(ts - b.t0 - (4 + n) * 500)); haptic();
  audio.noise({ dur: 0.025, gain: 0.06, freq: 900 }); audio.tone({ freq: 240, slideTo: 170, type: 'triangle', dur: 0.05, gain: 0.08, attack: 0.001 });
  if (S.taps.length >= 8) { S.beat = null; mark('metronome', 0); reveal(); } else paint();
}
function beatStats() { const t = S.taps, m = t.reduce((a, b) => a + b, 0) / t.length, gaps = t.slice(1).map((v, i) => v - t[i]), gm = gaps.reduce((a, b) => a + b, 0) / gaps.length, sd = Math.sqrt(gaps.reduce((a, b) => a + (b - gm) ** 2, 0) / gaps.length); return { mean: m, drift: gm, sd, avg: t.reduce((a, b) => a + Math.abs(b), 0) / t.length }; }
/** 돌기둥이 들리거나 내려앉는 소리 */
const pillar = () => { audio.noise({ dur: 0.9, gain: 0.16, band: 'lowpass', freq: S.noise ? 500 : 260, slideTo: S.noise ? 180 : 620, send: 0.3 }); if (S.noise) audio.tone({ freq: 90, slideTo: 58, at: audio.now + 0.55, dur: 0.4, gain: 0.3, type: 'triangle' }); };

/* ---------- 관람 기록과 화면 ---------- */
let seen = {}; try { seen = JSON.parse(localStorage.getItem('wl_museum')) || {}; } catch { /* 없음 */ } S.ear = +(() => { try { return localStorage.getItem('wl_museum_ear'); } catch { return 0; } })() || null;
const done = (id) => id in seen, GOLD = ['#f6dfa2', '#d9a94e', '#fff6dc', '#b98432'];
function mark(id, v) {
  const n = Object.keys(seen).length; seen[id] = v; try { localStorage.setItem('wl_museum', JSON.stringify(seen)); } catch { /* 저장 불가 */ } window.WonderLab?.record({ rooms: Object.keys(seen).length, total: ROOMS.length }, (p, q) => q.rooms > (p.rooms || 0));
  if (n < ROOMS.length && Object.keys(seen).length === ROOMS.length) setTimeout(() => { fx.cheer({ kind: 'petal', colors: GOLD, n: 130 }); window.WonderLab?.toast('열 개의 방을 모두 보셨어요. 금빛 액자가 다 걸렸어요.'); }, 1300);
}
let cur = null, flip = false, flipA = 0, mode = 'rest'; const plate = $('.plate'), room = $('#room'), frame = $('.frame');
function mk(t, fn, cls = '') { const b = document.createElement('button'); b.type = 'button'; b.className = 'k-btn ' + cls; b.textContent = t; if (fn) b.onclick = fn; return b; }
const canAsk = () => !!cur.q && !done(cur.id) && mode === 'rest' && S.listen > 0.35;
function paintCtl() {
  if (!cur) return; const list = [...cur.ctl()];
  if (canAsk()) list.push({ label: () => '답하기', cls: 'answer', run: () => setMode('ask') });
  else if (mode === 'rest' && done(cur.id) && !S.beat && !(S.tri && !S.tri.done) && !S.sweep && (cur.q || (cur.id === 'ceiling' && S.ear))) list.push({ label: () => '풀이 보기', run: () => reveal() });
  if (mode === 'truth') { list.forEach((c) => { c.go = false; }); list.unshift({ label: () => '다음 방', go: true, run: () => step(1) }); }
  $('#ctl').replaceChildren(...list.map((c) => { const b = mk(c.label(), () => { c.run(); paintCtl(); }, (c.go ? 'k-btn--go ' : '') + (c.cls || '')); if (c.name) b.setAttribute('aria-label', c.name); if (c.pressed) b.setAttribute('aria-pressed', String(!!c.pressed())); if (c.off?.()) b.disabled = true; return b; }));
}
function setMode(m) { mode = m; plate.dataset.mode = m; if (m !== 'truth') { flip = false; $('#truth').hidden = true; } if (m === 'ask') audio.noise({ dur: 0.14, gain: 0.05, freq: 2600, slideTo: 4200, q: 0.5 }); paint(); plate.scrollTop = 0; }
function paint() {
  paintCtl(); const ex = $('#extra'); ex.replaceChildren(); if (mode !== 'truth' || cur.id === 'metronome') cur.extra?.(ex);
  const ask = $('#ask'); ask.replaceChildren();
  if (cur.q && mode === 'ask') { const p = document.createElement('p'); p.textContent = cur.q; ask.append(p); cur.a.forEach((t, i) => ask.append(mk(t, () => { mark(cur.id, i); reveal(true); }))); }
  $('#b-flip').hidden = mode !== 'truth' || !cur.q; $('#b-flip').textContent = flip ? '그림 보기' : '속 보기';
  document.querySelectorAll('.pl').forEach((b, i) => { b.setAttribute('aria-current', String(ROOMS[i] === cur)); b.classList.toggle('is-seen', done(ROOMS[i].id)); });
  document.querySelectorAll('#marks i').forEach((b, i) => { b.className = (ROOMS[i] === cur ? 'is-cur ' : '') + (done(ROOMS[i].id) ? 'is-seen' : ''); });
}
function reveal(just) {
  let [h, t] = cur.truth; const el = $('#truth'), mine = seen[cur.id];
  if (cur.id === 'ceiling') { if (!S.ear) return; h = `${S.ear.toLocaleString('ko-KR')}Hz까지 들었어요`; }
  if (cur.id === 'metronome') { if (S.taps.length < 8) return; const s = beatStats(); h = `박마다 평균 ${Math.round(s.avg)}ms 어긋났고, 간격의 들쭉날쭉함은 ${Math.round(s.sd)}ms예요`; t = (Math.abs(s.drift) < 5 ? '흐름은 거의 일정했어요. ' : s.drift > 0 ? '갈수록 느려졌어요. ' : '갈수록 빨라졌어요. ') + t; }
  if (cur.id === 'tritone' && !S.tri?.done) return;
  const hit = cur.ok >= 0 && mine === cur.ok; setMode('truth'); flip = !!cur.q && !cur.keepArt; paint(); cur.onTruth?.();
  el.innerHTML = '<b></b><div class="tale"><p></p></div>'; el.classList.remove('is-open'); el.children[0].textContent = (cur.ok >= 0 && hit ? '정확히 들으셨어요. ' : '') + h; el.children[1].children[0].textContent = (cur.fool && !hit ? `${cur.fool}처럼 들렸다면 귀가 속은 거예요. ` : '') + t;
  el.children[1].append(mk('더 읽기', () => { el.classList.add('is-open'); }, 'more'));
  el.append(mk('이 방 보내기', () => window.WonderLab?.share({ title: `소리 미술관: ${cur.title}`, text: `${cur.title} — ${cur.id === 'tritone' ? '같은 두 음이 오르는지 내리는지, 사람마다 다르게 들려요.' : cur.lead}`, url: `${location.origin}${location.pathname}#${cur.id}` }), 'send'));
  el.hidden = false; plate.scrollTop = 0;
  if (just !== undefined || !cur.q) { // 답한 순간: 액자에서 금박이 날리고 화음이 울린다
    const r = frame.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + Math.min(r.height, H) * 0.5; fx.burst(x, y, { kind: 'petal', colors: GOLD, n: hit || cur.ok < 0 ? 34 : 14, power: 1.35 }); fx.ring(x, y, { color: '#f6dfa2', r: Math.min(r.width, 420) * 0.55, width: 8, life: 0.7 });
    if (audio.ensure()) (hit || cur.ok < 0 ? [0, 4, 7, 12, 16] : [0, 5, 9]).forEach((s, i) => audio.tone({ freq: 392 * 2 ** (s / 12), type: 'triangle', at: audio.now + i * 0.075, dur: 1.1, gain: 0.075, cutoff: 3400, send: 0.5 })); haptic([10, 30, 16]);
  }
}
function go(i, dir = 0) {
  i = (i + ROOMS.length) % ROOMS.length; stop(); if (osc) toneStop(); S.sweep = null; S.beat = null; S.dir = 1; S.noise = 1; S.mono = false; S.listen = 0; S.heard = false; S.trial = -1; held = null; cur = ROOMS[i]; flip = false; flipA = 0; S.taps = []; S.tri = null;
  document.documentElement.style.setProperty('--wall', cur.wall); $('#no').textContent = `${i + 1}번 방${cur.phones ? ' · 이어폰이 필요해요' : ''}`; $('#title').textContent = cur.title; $('#lead').textContent = cur.lead; cv.setAttribute('aria-label', `작품: ${cur.title}. 누르면 소리가 나요`);
  history.replaceState(null, '', '#' + cur.id); setMode('rest'); fresh = true;
  const p = $('#plan').children[i]; $('#plan').scrollTo({ left: p.offsetLeft - $('#plan').offsetLeft - $('#plan').clientWidth / 2 + 22, behavior: 'smooth' });
  if (dir) { // 옆방으로 걸어간다
    if (audio.ctx) [0, 0.19].forEach((d, k) => audio.noise({ at: audio.now + d, dur: 0.07, gain: 0.1, band: 'lowpass', freq: 420 - k * 60 }));
    if (!reduced()) { const o = { duration: 420, easing: 'cubic-bezier(.2,.8,.3,1)' }; frame.animate([{ translate: `${dir * 70}px 0`, opacity: 0 }, { translate: '0 0', opacity: 1 }], o); plate.animate([{ translate: `${dir * 34}px 0`, opacity: 0 }, { translate: '0 0', opacity: 1 }], { ...o, duration: 520 }); }
  }
}
const step = (d) => go(ROOMS.indexOf(cur) + d, d);
ROOMS.forEach((r, i) => { const b = mk(String(i + 1), () => { const d = Math.sign(i - ROOMS.indexOf(cur)); go(i, d); }, 'pl'); b.setAttribute('aria-label', `${i + 1}번 방 ${r.title}`); b.title = r.title; $('#plan').append(b); $('#marks').append(document.createElement('i')); });
$('#b-prev').onclick = () => step(-1); $('#b-next').onclick = () => step(1);
$('#b-flip').onclick = () => { flip = !flip; paint(); };

/* ---------- 손 ---------- */
const touch = { down: false, x: 0, y: 0, x0: 0, y0: 0, moved: false };
const E = { g, S, text, line, paper, dark, spectrum, wave, duck, on, posT, player, tone, beatTap, triAns, triAgain: () => triPlay(), triSound, biPlay, nzPlay, RIS, CONT, MISS, risAmp, PC, GR, LT, HOT, COOL, touch, beats: RIS.layers.map(risBeats), get W() { return W; }, get H() { return H; }, get T() { return T; }, dt: 0 };
const ART = makeArt(E);
cv.addEventListener('pointerdown', (e) => {
  const p = pointIn(cv, e); if (touch.down || p.y > H) return; try { cv.setPointerCapture(e.pointerId); } catch { /* 합성 입력 */ }
  audio.ensure(); Object.assign(touch, { down: true, id: e.pointerId, x: p.x, y: p.y, x0: p.x, y0: p.y, moved: false, own: false }); touch.own = !!ART[cur.id].hit?.(p.x, p.y, e);
});
cv.addEventListener('pointermove', (e) => {
  if (!touch.down || e.pointerId !== touch.id) return; const p = pointIn(cv, e), px = touch.x, py = touch.y; touch.x = p.x; touch.y = p.y;
  if (!touch.moved && Math.hypot(p.x - touch.x0, p.y - touch.y0) > 9) touch.moved = true; if (touch.moved) ART[cur.id].rub?.(p.x, p.y, px, py, touch);
});
const lift = (e) => {
  if (!touch.down || e.pointerId !== touch.id) return; touch.down = false; if (ART[cur.id].up?.(touch, touch.moved) || e.type === 'pointercancel') return;
  // 처음 만지면 이 방의 소리가 시작된다. 그다음부터 그림은 악기다
  if (!touch.own && !S.heard && !on() && !S.beat) $('#ctl .k-btn--go')?.click();
};
cv.addEventListener('pointerup', lift); cv.addEventListener('pointercancel', lift);
audio.bindMute($('#b-mute'));
addEventListener('keydown', (e) => {
  if (e.target.matches('input,button') || e.ctrlKey || e.metaKey) return;
  if (e.key === 'ArrowRight') step(1); else if (e.key === 'ArrowLeft') step(-1);
  else if (S.tri && !S.tri.done && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) { e.preventDefault(); triAns(e.key === 'ArrowUp' ? 1 : -1); }
  else if (e.key === ' ') { e.preventDefault(); (S.beat?.open ? beatTap(performance.now()) : $('#ctl .k-btn')?.click()); }
});
addEventListener('hashchange', () => { const i = ROOMS.findIndex((r) => '#' + r.id === location.hash); if (i >= 0 && ROOMS[i] !== cur) go(i); });

/* 이름표가 그림을 덮는 만큼 그림이 위로 모인다 */
const cover = () => { const c = cv.getBoundingClientRect(), p = plate.getBoundingClientRect(); return p.left < c.right - 8 && p.right > c.left + 8 && p.top < c.bottom ? clamp(c.bottom - p.top, 0, c.height * 0.72) : 0; };
new ResizeObserver(() => { over = cover(); }).observe(plate); addEventListener('resize', () => { over = cover(); fresh = true; });
go(Math.max(0, ROOMS.findIndex((r) => '#' + r.id === location.hash))); over = cover(); if (cur === ROOMS[0]) { early.it = shepardSteps(48000, false); prepare(); }

const probe = new Float32Array(1024); let lit = 0, litWas = -1, slot = 0;
loop({ render(_, dt) {
  T += dt; E.dt = dt; if (!cur) return; W = view.w; const goal = view.h - over; H = fresh || reduced() ? goal : damp(H, goal, 9, dt); if (Math.abs(H - goal) < 0.4) H = goal; fresh = false;
  if (cur.key && on(cur.key)) { const was = S.listen; S.heard = true; S.listen += dt; if (was <= 0.35 && S.listen > 0.35) paintCtl(); if (cur.ask && S.listen > cur.ask && canAsk() && !touch.down) setMode('ask'); }
  if (S.sweep) { S.hz = Math.min(20000, 8000 + (performance.now() - S.sweep.t) * 0.8); osc?.frequency.setTargetAtTime(S.hz, audio.ctx.currentTime, 0.02); hzText(); if (S.hz >= 20000) earDone(); }
  flipA = clamp(flipA + (flip ? dt : -dt) * (reduced() ? 99 : 2.2)); const e = flipA * flipA * (3 - 2 * flipA), a = ART[cur.id];
  g.save(); g.beginPath(); g.rect(0, 0, W, view.h); g.clip(); if (over > 1) { g.fillStyle = '#1c1511'; g.fillRect(0, H - 1, W, view.h - H + 1); g.beginPath(); g.rect(0, 0, W, H); g.clip(); }
  if (e < 1) a.art(); if (e > 0) { g.save(); g.beginPath(); g.rect(0, 0, W * e, H); g.clip(); a.xray(); g.restore(); if (e < 1) { g.fillStyle = '#ffe9b8'; g.fillRect(W * e - 3, 0, 6, H); } } g.restore();
  // 소리 크기에 따라 벽의 조명이 숨을 쉰다
  if (++slot % 3 === 0) { let v = 0; if (player.anL && on()) { player.anL.getFloatTimeDomainData(probe); for (const s of probe) v += s * s; v = Math.sqrt(v / probe.length); } lit = damp(lit, reduced() ? 0.6 : 0.5 + Math.min(0.5, v * 5), 9, dt * 3); if (Math.abs(lit - litWas) > 0.015) { litWas = lit; room.style.setProperty('--lit', lit.toFixed(2)); } }
} }).start();

window.__lab = { S, player, go, gen: { genShepard, genRisset, genMissing, genMissTune, genBinaural, genTritone, genContinuity, genOctave, genNoise }, RIS, CONT, get cur() { return cur.id; }, get mode() { return mode; }, get H() { return H; }, get stair() { return ART.stair.p; }, draw() { ART[cur.id].art(); }, get seen() { return seen; }, get playing() { return on(); }, level() { const a = player.anL; if (!a) return 0; const d = new Float32Array(2048); a.getFloatTimeDomainData(d); return Math.sqrt(d.reduce((s, v) => s + v * v, 0) / d.length); } };
