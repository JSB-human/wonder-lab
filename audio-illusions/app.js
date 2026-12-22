import { $, clamp, lerp, reduced, fitCanvas, audio, loop, haptic, rng } from '../lib/kit.js';

/* ---------- 소리 만들기 (모두 표본 배열을 직접 계산한다. 점검도 같은 함수를 쓴다) ---------- */
const TAU = Math.PI * 2;
const st = (sr, sec) => [new Float32Array(Math.round(sr * sec)), new Float32Array(Math.round(sr * sec))];
/** 셰퍼드-리세 글리산도. 한 옥타브 오르는 8초를 끝과 처음이 정확히 이어지게 만든다. */
export function genShepard(sr, down) {
  const T = 8, n = Math.round(sr * T), V = 9, f0 = 27.5, out = new Float32Array(n), ph = new Float64Array(V);
  // 성부 i의 끝 위상이 성부 i+1의 시작 위상이 되면 이음매가 사라진다
  const turns = (f) => f * n / sr / Math.LN2; // 한 바퀴 동안 쌓이는 위상(회전수)
  for (let i = 1; i < V; i++) ph[i] = (ph[i - 1] + turns(f0 * 2 ** (i - 1))) % 1;
  for (let v = 0; v < V; v++) {
    let p = ph[v]; const base = f0 * 2 ** v;
    for (let i = 0; i < n; i++) {
      const u = i / n, x = (v + u) / V, a = Math.exp(-(((x - 0.47) / 0.17) ** 2) / 2) * Math.min(1, x * 9, (1 - x) * 9);
      out[i] += Math.sin(TAU * p) * a; p += base * 2 ** u / sr;
    }
  }
  for (let i = 0; i < n; i++) out[i] *= 0.12;
  if (down) out.reverse(); // 거꾸로 틀면 그대로 내려가는 소리가 된다
  return [out, out];
}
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
const player = { src: null, g: null, t0: 0, dur: 1, loop: true, data: null, anL: null, anR: null, cache: new Map(), onEnd: null };
function play(key, gen, { loop: lp = true, gain = 1, onEnd } = {}) {
  const c = audio.ensure(); if (!c) return;
  stop();
  let e = player.cache.get(key);
  if (!e) { const d = gen(c.sampleRate), b = c.createBuffer(2, d[0].length, c.sampleRate); b.copyToChannel(d[0], 0); b.copyToChannel(d[1], 1); player.cache.set(key, (e = { b, d })); }
  if (!player.anL) { player.anL = c.createAnalyser(); player.anR = c.createAnalyser(); for (const a of [player.anL, player.anR]) { a.fftSize = 8192; a.smoothingTimeConstant = 0.6; } }
  const s = c.createBufferSource(), g = c.createGain(), sp = c.createChannelSplitter(2); s.buffer = e.b; s.loop = lp;
  g.gain.setValueAtTime(0, c.currentTime); g.gain.linearRampToValueAtTime(gain, c.currentTime + (lp ? 0.35 : 0.01));
  s.connect(g).connect(audio.master); g.connect(sp); sp.connect(player.anL, 0); sp.connect(player.anR, 1);
  const at = c.currentTime + 0.02; s.start(at);
  Object.assign(player, { src: s, g, t0: at, dur: e.b.duration, loop: lp, data: e.d, key });
  s.onended = () => { if (player.src === s) { player.src = null; onEnd?.(); paintCtl(); } };
  paintCtl();
}
function stop() {
  const { src, g } = player; if (!src) return; const c = audio.ctx; player.src = null;
  g.gain.cancelScheduledValues(c.currentTime); g.gain.setValueAtTime(g.gain.value, c.currentTime); g.gain.linearRampToValueAtTime(0, c.currentTime + 0.12); src.stop(c.currentTime + 0.14);
}
const on = (k) => !!player.src && (k === undefined || player.key.startsWith(k));
const posT = () => (player.src ? Math.max(0, audio.ctx.currentTime - player.t0 - (audio.ctx.outputLatency || 0)) : 0);

/* ---------- 그림 ---------- */
const cv = $('#art'), g = cv.getContext('2d'); let W = 1, H = 1, T = 0;
const view = fitCanvas(cv, { ctx: g, onResize: (w, h) => { W = w; H = h; } });
const paper = (c) => { g.fillStyle = c; g.fillRect(0, 0, W, H); };
const line = (pts, c, w = 2) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); for (const p of pts) g.lineTo(p[0], p[1]); g.stroke(); };
const text = (t, x, y, c, s = 13, al = 'center') => { g.fillStyle = c; g.font = `${s}px "Gowun Batang", serif`; g.textAlign = al; g.fillText(t, x, y); };
const INK = '#17191c', GR = 'rgba(232,240,230,.16)', LT = '#e8efe6', HOT = '#ffb65c', COOL = '#8fd6cf';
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
  } else text('재생하면 실제 소리의 성분이 나타납니다', W / 2, H / 2, LT, 15);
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
const S = { dir: 1, diff: 10, mono: false, noise: 1, hz: 8000, ear: null, tri: null, taps: [], beat: null, colour: 0 };
const btnGo = (label, off, key, fn) => ({ label: () => (on(key) ? off : label), pressed: () => on(key), go: true, run: () => (on(key) ? (stop(), paintCtl()) : fn()) });
const ROOMS = [
  { id: 'shepard', wall: '#7c3029', title: '끝없는 계단', lead: '음이 쉬지 않고 올라갑니다. 10초쯤 들어 보세요.',
    ctl: () => [btnGo('듣기', '멈추기', 'shep', () => play('shep' + S.dir, (sr) => genShepard(sr, S.dir < 0))), { label: () => (S.dir > 0 ? '내려가게 바꾸기' : '올라가게 바꾸기'), run: () => { S.dir *= -1; if (on()) play('shep' + S.dir, (sr) => genShepard(sr, S.dir < 0)); } }],
    q: '8초 전보다 음이 얼마나 달라졌을까요?', a: ['한 옥타브쯤 달라졌다', '조금 달라졌다', '그대로다'], ok: 2,
    truth: ['8초 전과 똑같은 소리입니다', '8초짜리 녹음 하나를 이어 붙였을 뿐입니다. 한 옥타브 간격의 사인파 아홉 개가 함께 오르는데, 맨 위 음은 스르르 사라지고 맨 아래에서는 새 음이 스며듭니다. 귀는 오르는 방향만 듣고 높이를 놓칩니다. 로저 셰퍼드(1964)의 음을 장클로드 리세가 끊김 없이 이었습니다.'],
    art() { // 두 배씩 커지는 계단이 끝없이 다가온다
      const u = on() ? (posT() / 8 % 1) : (reduced() ? 0.3 : T * 0.02 % 1), k0 = S.dir > 0 ? 1 - u : u; paper('#e9dfc6'); g.save(); g.translate(W / 2, H / 2);
      const M = Math.hypot(W, H) * 0.62, cols = ['#7c3029', '#e9dfc6', '#1f3a44', '#d9a441'];
      for (let i = 0; i < 30; i++) { const z = (i + (k0 * 4)) / 4, r = M * 2 ** -z, ci = ((i % 4) + 4) % 4; if (r < 1.5) break; g.save(); g.rotate(z * Math.PI / 2 * 0.5); g.fillStyle = cols[ci]; g.fillRect(-r, -r, r * 2, r * 2); g.fillStyle = 'rgba(0,0,0,.16)'; g.fillRect(-r, r * 0.72, r * 2, r * 0.28); g.fillStyle = 'rgba(255,255,255,.12)'; g.fillRect(-r, -r, r * 0.1, r * 2); g.restore(); }
      g.restore();
    },
    xray() { paper(INK); const fx = spectrum({ lo: 27.5, hi: 14080 }); const u = posT() / 8 % 1, d = S.dir > 0 ? u : 1 - u; if (on()) for (let v = 0; v < 9; v++) { const f = 27.5 * 2 ** (v + d); g.fillStyle = COOL; g.beginPath(); g.arc(fx(Math.min(f, 14000)), H - (H < 300 ? 60 : 40), 3.4, 0, 7); g.fill(); } text('점 아홉 개가 함께 움직이고, 양 끝에서는 세기가 0입니다', W / 2, 18, LT, 13); } },
  { id: 'risset', wall: '#274a4f', title: '끝없이 빨라지는 북', lead: '북이 점점 빨라집니다. 언제까지 빨라질 수 있을까요?',
    ctl: () => [btnGo('듣기', '멈추기', 'ris', () => play('ris' + S.dir, (sr) => genRisset(sr, S.dir < 0))), { label: () => (S.dir > 0 ? '느려지게 바꾸기' : '빨라지게 바꾸기'), run: () => { S.dir *= -1; if (on()) play('ris' + S.dir, (sr) => genRisset(sr, S.dir < 0)); } }],
    q: '30초를 들으면 박자는 처음보다 얼마나 빨라질까요?', a: ['네 배쯤', '두 배쯤', '돌고 돌아 처음과 같다'], ok: 2,
    truth: ['약 11초마다 처음으로 돌아옵니다', '두 배씩 빠른 북 네 층이 함께 빨라집니다. 가장 빠른 층은 작아지다 사라지고, 그 절반 빠르기의 층이 조용히 들어옵니다. 셰퍼드 음의 원리를 박자로 옮긴 것으로, 리세의 이름을 따 리세 리듬이라고 부릅니다.'],
    art() {
      paper('#ece4d0'); const t = on() ? posT() % RIS.T : 0, tt = S.dir > 0 ? t : RIS.T - t, cx = W / 2, cy = H / 2, M = Math.min(W, H) * 0.47, cols = ['#1d2b2d', '#b8472f', '#274a4f', '#d79a3b'];
      RIS.layers.forEach((k, i) => { const pos = (k + 1 + (on() ? tt / RIS.T : 0.4)) / 4, a = Math.sin(Math.PI * clamp(pos)) ** 2, ph = RIS.N * 2 ** k * (2 ** (tt / RIS.T) - 1), R = M * (1.08 - pos), fr = ph % 1, near = S.dir > 0 ? fr : 1 - fr, pulse = on() ? Math.exp(-near * 5) : 0; g.globalAlpha = 0.12 + a * 0.88; g.lineWidth = 2 + a * 15 + pulse * 9; g.strokeStyle = cols[i]; g.beginPath(); g.arc(cx, cy, Math.max(4, R), 0, 7); g.stroke(); const an = ph * TAU - Math.PI / 2; g.fillStyle = '#ece4d0'; g.beginPath(); g.arc(cx + Math.cos(an) * R, cy + Math.sin(an) * R, 4 + a * 7 + pulse * 5, 0, 7); g.fill(); g.lineWidth = 2.5; g.stroke(); });
      g.globalAlpha = 1;
    },
    xray() { paper(INK); const y0 = 34, rh = (H - 78) / 4, t = on() ? posT() % RIS.T : -1; RIS.layers.forEach((k, i) => { const y = y0 + rh * (i + 0.5); text(['느린 층', '', '', '빠른 층'][i], 14, y - rh * 0.3, '#aab5ac', 12, 'left'); for (const b0 of risBeats(k)) { const b = S.dir > 0 ? b0 : RIS.T - b0, x = 14 + (W - 28) * b / RIS.T, h = risAmp(k, b0) * rh * 0.42 + 0.6; g.fillStyle = Math.abs(b - t) < 0.05 ? '#fff' : HOT; g.fillRect(x - 1, y - h, 2.2, h * 2); } }); if (t >= 0) line([[14 + (W - 28) * t / RIS.T, 26], [14 + (W - 28) * t / RIS.T, H - 40]], COOL, 1.5); text(`한 바퀴 ${RIS.T.toFixed(1)}초. 오른쪽 끝은 왼쪽 처음과 이어집니다`, W / 2, H - 16, LT, 13); } },
  { id: 'missing', wall: '#5c5a33', title: '빠진 파이프', lead: '소리 두 개가 번갈아 나옵니다. 두 번째 소리는 어딘가 다릅니다.',
    ctl: () => [btnGo('듣기', '멈추기', 'miss', () => play('miss', genMissing)), { label: () => '기음 없는 가락 듣기', run: () => play('mtune', genMissTune, { loop: false }) }],
    q: '두 번째 소리의 음높이는 첫 번째와 비교해 어떤가요?', a: ['더 높다', '같다, 음색만 다르다'], ok: 1,
    truth: ['바탕이 되는 음을 뺐는데도 같은 높이로 들립니다', '두 번째 소리에는 220Hz와 440Hz가 아예 없습니다. 660, 880, 1100Hz처럼 220의 배수만 남겼는데, 귀와 뇌가 그 간격에서 220Hz를 되살려 냅니다. 작은 스피커로도 낮은 목소리를 알아듣는 데 이 능력이 한몫합니다. 다르게 들렸다면 음색 변화를 높이 변화로 느낀 것이고, 그런 사람도 적지 않습니다.'],
    art() {
      paper('#e8dfc8'); const t = posT() % player.dur, tune = on('mtune'), second = on('miss') && t >= MISS.d + MISS.gap, first = on('miss') && t < MISS.d, now = tune ? posT() % 0.42 < 0.36 : on('miss') && (first || (second && t < MISS.d * 2 + MISS.gap)), gone = tune || !on() || second, n = 8, bw = Math.min(W * 0.092, 62), gap = bw * 0.26, x0 = W / 2 - (n * bw + (n - 1) * gap) / 2, base = H * 0.86;
      g.fillStyle = '#3a2c1c'; g.fillRect(x0 - 20, base, n * (bw + gap) + 20, H * 0.05);
      for (let h = 1; h <= n; h++) { const x = x0 + (h - 1) * (bw + gap), ph = H * 0.74 * (0.18 + 0.82 / h ** 0.72), off = gone && h < 3; if (off) { g.setLineDash([6, 6]); g.strokeStyle = '#8c7d5f'; g.lineWidth = 1.6; g.strokeRect(x, base - ph, bw, ph); g.setLineDash([]); continue; }
        const q = g.createLinearGradient(x, 0, x + bw, 0); q.addColorStop(0, '#6e5a2e'); q.addColorStop(0.3, '#f0dda0'); q.addColorStop(0.55, '#c7a657'); q.addColorStop(1, '#5c4820'); g.fillStyle = q; g.fillRect(x, base - ph, bw, ph); g.fillStyle = '#2a2012'; g.beginPath(); g.ellipse(x + bw / 2, base - ph, bw / 2, bw * 0.11, 0, 0, 7); g.fill(); g.beginPath(); g.moveTo(x + bw * 0.22, base - bw * 0.9); g.lineTo(x + bw * 0.78, base - bw * 0.9); g.lineTo(x + bw * 0.5, base - bw * 0.35); g.fill();
        if (now) for (let i = 0; i < 3; i++) { const k = (T * 1.3 + i / 3 + h * 0.13) % 1; g.strokeStyle = `rgba(92,90,51,${(1 - k) * 0.8})`; g.lineWidth = 2; g.beginPath(); g.ellipse(x + bw / 2, base - ph - k * H * 0.12 - 4, bw * (0.4 + k * 0.4), bw * 0.1, 0, 0, 7); g.stroke(); } }
    },
    xray() { paper(INK); const t = posT() % player.dur; spectrum({ lo: 120, hi: 3000, marks: [{ f: 220, t: '220Hz 기음' }], label: !on('miss') ? '' : t < MISS.d + MISS.gap ? '첫 번째 소리' : '두 번째 소리: 기음 없음' }); } },
  { id: 'binaural', wall: '#2c3f63', title: '머릿속의 떨림', phones: true, lead: '왼쪽 귀에 220Hz, 오른쪽 귀에 조금 높은 음을 따로 들려줍니다. 두 소리 모두 떨림이 없습니다.',
    ctl: () => [btnGo('듣기', '멈추기', 'bi', () => biPlay()), ...[4, 10, 18].map((d) => ({ label: () => `${d}Hz 차이`, pressed: () => S.diff === d, run: () => { S.diff = d; if (on()) biPlay(); } })), { label: () => '스피커처럼 섞어 듣기', pressed: () => S.mono, run: () => { S.mono = !S.mono; if (on()) biPlay(); } }],
    q: '웅웅거리는 떨림이 들렸나요?', a: ['들렸다', '들리지 않았다'], ok: -1,
    truth: ['떨림은 이어폰 안에 없었습니다', '한쪽만 끼면 떨림이 사라집니다. 두 귀의 신호가 뇌간에서 만나며 차이만큼의 떨림이 생깁니다. 섞어 듣기를 켜면 공기 중에서 생기는 진짜 맥놀이가 들리는데, 훨씬 또렷합니다. 특정 뇌파를 이끌어 집중이나 명상을 돕는다는 주장은 연구 결과가 엇갈립니다.'],
    art() {
      paper('#e6e2d4'); const n = 26, d = S.diff, ph = (on() && !reduced()) ? T * d * 0.12 : 0, half = W * 0.64;
      const grat = (x0, x1, k, c, p) => { g.fillStyle = c; const w = (x1 - x0) / k; for (let i = -1; i <= k; i++) { const x = x0 + (i + (p % 1)) * w, a = Math.max(x, x0), b = Math.min(x + w * 0.5, x1); if (b > a) g.fillRect(a, H * 0.1, b - a, H * 0.8); } };
      g.globalCompositeOperation = 'multiply'; grat(W * 0.05, W * 0.05 + half, n, '#c8553d', 0); grat(W * 0.95 - half, W * 0.95, n + d * 0.35, '#2f5f8f', ph); g.globalCompositeOperation = 'source-over';
      text('왼쪽 귀', W * 0.05, H * 0.96, '#6b4a3a', 13, 'left'); text('오른쪽 귀', W * 0.95, H * 0.96, '#33506e', 13, 'right');
    },
    xray() { paper(INK); const sr = audio.ctx?.sampleRate; if (!on('bi')) { text('재생하면 두 귀로 가는 파형이 보입니다', W / 2, H / 2, LT, 15); return; } const [l, r] = player.data; wave(l, 0.5, 1, H * 0.26, H * 0.15, '#ff9d7c', sr); wave(r, 0.5, 1, H * 0.7, H * 0.15, '#8cbcff', sr); text(S.mono ? '섞은 소리: 1초에 ' + S.diff + '번 커졌다 작아집니다' : `왼쪽 220Hz, 크기가 일정합니다`, 16, H * 0.06 + 8, '#ff9d7c', 13, 'left'); text(S.mono ? '두 귀에 같은 소리' : `오른쪽 ${220 + S.diff}Hz, 크기가 일정합니다`, 16, H * 0.5 + 6, '#8cbcff', 13, 'left'); text('1초', W - 16, H - 10, '#aab5ac', 12, 'right'); } },
  { id: 'tritone', wall: '#5a3350', title: '오르는가, 내리는가', lead: '두 음이 이어집니다. 올라갔는지 내려갔는지만 답해 주세요. 열두 번입니다.',
    ctl: () => (S.tri && !S.tri.done ? [{ label: () => '다시 듣기', run: () => triPlay() }] : [{ label: () => (S.tri?.done ? '처음부터 다시' : '시작하기'), go: true, run: triStart }]),
    extra(el) { const t = S.tri; if (!t || t.done) return; el.innerHTML = `<p class="big">${t.i + 1}<small> / 12</small></p>`; const r = document.createElement('div'); r.className = 'k-row'; r.style.marginTop = '10px'; r.append(mk('올라갔다', () => triAns(1)), mk('내려갔다', () => triAns(-1))); el.append(r); },
    truth: ['정답이 없는 문제입니다', '두 음은 정확히 반 옥타브(세온음) 떨어져 있고, 각 음은 여러 옥타브를 겹친 소리라 위아래가 정해져 있지 않습니다. 그런데도 사람마다 어떤 음이름은 늘 높게, 어떤 음이름은 늘 낮게 듣습니다. 원에서 붉은 쪽이 내 귀에 높게 들린 음이름입니다. 다이애나 도이치가 1986년에 발표했습니다. 친구와 원을 견줘 보세요.'],
    art() { triCircle(false); }, xray() { triCircle(true); } },
  { id: 'continuity', wall: '#4b5f4a', title: '기둥 뒤의 실', lead: '가느다란 음 하나가 지나가고, 중간중간 거친 잡음이 끼어듭니다. 가는 음에 집중해 보세요.',
    ctl: () => [btnGo('듣기', '멈추기', 'con', () => conPlay()), ...(done('continuity') ? [{ label: () => (S.noise ? '잡음 걷어 내기' : '잡음 다시 넣기'), run: () => { S.noise = 1 - S.noise; conPlay(); } }] : [])],
    q: '잡음이 들리는 동안 가는 음은 어땠나요?', a: ['잡음 뒤에서 계속 이어졌다', '잡음마다 끊겼다'], ok: 1,
    truth: ['음은 매번 끊겨 있었습니다', '잡음이 나는 0.22초 동안 가는 음은 완전히 꺼져 있습니다. 잡음이 그 음을 덮을 만큼 크면, 뇌는 가려졌을 뿐이라고 여기고 빈 곳을 메웁니다. 기둥 뒤로 이어진 실처럼요. 위의 잡음 걷어 내기를 누르면 빈틈이 바로 들립니다.'],
    art() {
      paper('#eee5d1'); const cyc = CONT.on + CONT.off, t = on('con') ? posT() : T * 0.25, px = W * 0.30, x = (s) => W * 0.5 + (s - t) * px, n0 = Math.floor((t - 0.5 * W / px) / cyc) - 1, y = (s) => H * 0.5 + Math.sin(s * 1.7) * H * 0.1;
      for (let k = n0; k < n0 + 8; k++) { const a = k * cyc, pts = []; for (let i = 0; i <= 20; i++) { const s = a + CONT.on * i / 20; pts.push([x(s), y(s)]); } line(pts, '#b8402c', 5); if (S.noise) { const q = g.createLinearGradient(x(a + CONT.on), 0, x(a + cyc), 0); q.addColorStop(0, '#31402f'); q.addColorStop(0.35, '#7c917a'); q.addColorStop(1, '#27331f'); g.fillStyle = q; g.fillRect(x(a + CONT.on), H * 0.08, CONT.off * px, H * 0.84); g.fillStyle = '#c9b98f'; g.fillRect(x(a + CONT.on) - 5, H * 0.08, CONT.off * px + 10, 10); g.fillRect(x(a + CONT.on) - 5, H * 0.92 - 10, CONT.off * px + 10, 10); } }
      g.fillStyle = '#211c16'; g.beginPath(); g.moveTo(W / 2 - 8, H - 4); g.lineTo(W / 2 + 8, H - 4); g.lineTo(W / 2, H - 18); g.fill();
    },
    xray() { paper(INK); if (!on('con')) { text('재생하면 실제 파형이 보입니다', W / 2, H / 2, LT, 15); return; } const span = 2.2, t = posT(), sr = audio.ctx.sampleRate; wave(player.data[0], t, span, H * 0.52, H * 0.34, LT, sr); const cyc = CONT.on + CONT.off, x = (s) => 14 + (W - 28) * ((s - t) / span + 0.5); for (let k = Math.floor((t - span) / cyc); k < t / cyc + 3; k++) { const a = clamp(x(k * cyc + CONT.on), 0, W), b = clamp(x((k + 1) * cyc), 0, W); g.fillStyle = 'rgba(255,182,92,.2)'; g.fillRect(a, 30, b - a, H - 60); } text('색칠한 곳에는 가는 음이 없습니다', W / 2, 20, HOT, 13); line([[W / 2, 30], [W / 2, H - 30]], COOL, 1.4); } },
  { id: 'octave', wall: '#7a5a25', title: '뒤바뀐 두 귀', phones: true, lead: '높은 음과 낮은 음을 두 귀에 번갈아 들려줍니다. 어느 귀에 무엇이 들리는지 살펴보세요.',
    ctl: () => [btnGo('듣기', '멈추기', 'oct', () => play('oct', genOctave))],
    q: '어떻게 들렸나요?', a: ['한쪽 귀는 높은 음, 다른 쪽은 낮은 음이 번갈아', '두 귀 모두에 높은 음과 낮은 음이 쉬지 않고', '다르게 들렸다'], ok: 1,
    truth: ['두 귀에는 늘 높은 음과 낮은 음이 함께 나갔습니다', '왼쪽이 400Hz일 때 오른쪽은 800Hz, 0.25초 뒤에는 서로 바뀝니다. 빈 순간이 없는데도 많은 사람은 한쪽에서 높은 음, 다른 쪽에서 낮은 음이 번갈아 난다고 듣습니다. 이어폰을 좌우로 바꿔 껴도 높은 음이 들리는 귀는 대개 그대로입니다. 도이치의 옥타브 착각(1974)입니다.'],
    art() { const s = on() ? Math.floor(posT() / 0.25) % 2 : 0; paper('#d9a441'); const p = Math.min(W * 0.4, H * 0.76), d = (x, big, a, b, c) => { const y = H / 2 - p / 2; g.fillStyle = a; g.fillRect(x, y, p, p); const k = big ? 0.72 : 0.4; g.fillStyle = b; g.fillRect(x + p * (1 - k) / 2, y + p * (1 - k) * 0.72, p * k, p * k); g.fillStyle = c; g.fillRect(x + p * (1 - k * 0.5) / 2, y + p * (1 - k * 0.5) * 0.8, p * k * 0.5, p * k * 0.5); }; d(W * 0.27 - p / 2, !s, '#7c3029', '#c8553d', '#f0c9a0'); d(W * 0.73 - p / 2, !!s, '#1f3a44', '#3f7f86', '#cfe3d2'); text('왼쪽', W * 0.27, H / 2 + p / 2 + 24, '#4b3410', 14); text('오른쪽', W * 0.73, H / 2 + p / 2 + 24, '#4b3410', 14); },
    xray() { paper(INK); const cols = 10, t = on() ? posT() / 0.25 : 0, cw = (W - 90) / cols, k0 = Math.max(0, Math.floor(t) - 4); [['왼쪽', 0, H * 0.3], ['오른쪽', 1, H * 0.72]].forEach(([n, e, y]) => { text(n, 14, y + 5, LT, 14, 'left'); for (let i = 0; i < cols; i++) { const s = (k0 + i) % 2, hi = e ? !s : !!s, now = on() && k0 + i === Math.floor(t); g.fillStyle = hi ? HOT : COOL; g.globalAlpha = now ? 1 : 0.42; g.fillRect(70 + i * cw + 2, y - (hi ? H * 0.12 : 0), cw - 4, H * 0.07); } g.globalAlpha = 1; }); text('위는 800Hz, 아래는 400Hz. 두 귀는 늘 서로 다른 음을 듣습니다', W / 2, H - 12, LT, 13); } },
  { id: 'ceiling', wall: '#3d4a55', title: '내 귀의 천장', lead: '음을 점점 높입니다. 들리지 않기 시작하는 곳이 내 귀와 지금 이 스피커의 천장입니다.',
    ctl: () => [{ label: () => '1,000Hz로 소리 크기 맞추기', run: () => tone(1000, 1.2) }, { label: () => (S.sweep ? '멈추기' : '천천히 올리기'), go: true, pressed: () => !!S.sweep, run: () => (S.sweep ? toneStop() : sweep()) }, ...(S.sweep ? [{ label: () => '이제 안 들려요', run: earDone }] : [])],
    extra(el) { el.innerHTML = `<p class="big" id="hz">${(Math.round(S.hz / 100) * 100).toLocaleString('ko-KR')} Hz</p><input id="hz-s" type="range" min="2000" max="20000" step="100" value="${S.hz}" aria-label="주파수"><p class="note">소리는 작게 고정해 두었습니다. 안 들린다고 기기 볼륨을 올리지 마세요. 들리지 않는 음도 크면 귀에 무리가 됩니다.</p>`; const r = el.querySelector('#hz-s'); r.oninput = () => { S.hz = +r.value; el.querySelector('#hz').textContent = `${S.hz.toLocaleString('ko-KR')} Hz`; S.sweep = null; tone(S.hz, 1.5); }; },
    truth: ['', '나이가 들수록 높은 음부터 들리지 않게 되는 것은 사실입니다. 하지만 사람마다 차이가 크고, 많은 스피커와 이어폰은 15,000Hz 위를 제대로 내지 못합니다. 그래서 귀 나이로 바꾸어 말하지 않습니다. 이어폰과 스피커로 각각 재 보면 기기 차이를 확인할 수 있습니다. 청력 검사가 아닙니다.'],
    art() { paper('#e4ded0'); const y = (f) => H * (0.96 - 0.9 * (f - 2000) / 18000); for (let f = 2000, i = 0; f <= 20000; i++) { const d = 90 + (20000 - f) * 0.045, k = (f - 2000) / 18000, act = S.toneOn && Math.abs(S.hz - f) < 300; g.fillStyle = act ? '#c8553d' : `rgba(${lerp(38, 120, k) | 0},${lerp(58, 140, k) | 0},${lerp(72, 152, k) | 0},1)`; const h = lerp(H * 0.03, 1.2, k ** 0.6), w = W * lerp(0.86, 0.3, k); g.fillRect(W / 2 - w / 2, y(f), w, act ? h + 2 : h); f += d * 5; } const yy = y(S.hz); g.fillStyle = '#c8553d'; g.beginPath(); g.arc(W / 2 + Math.sin(T * 40) * (S.toneOn && !reduced() ? 2 : 0), yy, 9, 0, 7); g.fill(); if (S.ear) { g.setLineDash([6, 5]); line([[W * 0.06, y(S.ear)], [W * 0.94, y(S.ear)]], '#7c3029', 2); g.setLineDash([]); text(`${S.ear.toLocaleString('ko-KR')}Hz`, W * 0.94, y(S.ear) - 8, '#7c3029', 14, 'right'); } },
    xray() { this.art(); } },
  { id: 'metronome', wall: '#6b2f3d', title: '몸속 메트로놈', lead: '네 번 똑딱거린 뒤 소리가 꺼집니다. 같은 빠르기로 여덟 번 이어서 눌러 주세요.',
    ctl: () => [{ label: () => (S.beat ? '듣고 있어요' : S.taps.length ? '다시 해 보기' : '시작하기'), go: true, off: () => !!S.beat, run: beatStart }],
    extra(el) { const b = S.beat; if (b) { const t = mk(b.open ? `누르기 ${S.taps.length} / 8` : '들어 주세요', null); t.id = 'tap'; t.disabled = !b.open; t.style.cssText = 'width:100%;min-height:84px;font-size:20px'; t.onpointerdown = (e) => { e.preventDefault(); beatTap(e.timeStamp); }; t.onclick = (e) => { if (e.detail === 0) beatTap(performance.now()); }; el.append(t); } if (S.taps.length) { const d = document.createElement('div'); d.className = 'dots'; S.taps.forEach((v, i) => { const p = document.createElement('i'); p.style.left = `${clamp(50 + v / 4, 2, 98)}%`; p.style.top = `${4 + i * 6}px`; d.append(p); }); el.append(d); const n = document.createElement('p'); n.className = 'note'; n.textContent = '가운데가 정확한 박, 왼쪽은 빠름, 오른쪽은 느림'; el.append(n); } },
    truth: ['', '1분에 120박, 0.5초 간격입니다. 소리가 사라지면 오차가 조금씩 쌓이며 한쪽으로 흐르는 사람이 많습니다. 화면과 스피커의 지연 때문에 전체가 몇십 밀리초쯤 밀릴 수 있어서, 고른 정도를 함께 보여 드립니다.'],
    art() { paper('#ebe1cb'); const b = S.beat, now = performance.now(), ph = b ? (now - b.t0) / 500 : reduced() ? 0.5 : T * 0.5, a = Math.cos(ph * Math.PI) * 0.62 * (b?.open ? 0 : 1), cx = W / 2, cy = H * 0.92, L = H * 0.74; g.fillStyle = '#6b2f3d'; g.beginPath(); g.moveTo(cx - H * 0.26, H * 0.96); g.lineTo(cx + H * 0.26, H * 0.96); g.lineTo(cx + H * 0.09, H * 0.1); g.lineTo(cx - H * 0.09, H * 0.1); g.fill(); g.fillStyle = '#d9a441'; g.fillRect(cx - H * 0.018, H * 0.2, H * 0.036, H * 0.62); for (let i = 0; i < 11; i++) line([[cx - H * 0.05, H * (0.22 + i * 0.055)], [cx + H * 0.05, H * (0.22 + i * 0.055)]], '#6b2f3d', 1.5); const x = cx + Math.sin(a) * L, y = cy - Math.cos(a) * L; line([[cx, cy], [x, y]], '#1d1a17', 4); g.save(); g.translate(lerp(cx, x, 0.72), lerp(cy, y, 0.72)); g.rotate(a); g.fillStyle = '#1f3a44'; g.fillRect(-H * 0.05, -H * 0.035, H * 0.1, H * 0.07); g.restore(); if (b?.open) text('소리와 추가 멈췄습니다', cx, H * 0.06, '#6b2f3d', 15); },
    xray() { this.art(); } },
  { id: 'noise', wall: '#4a4a48', title: '잡음에도 색이 있다', lead: '같은 세기의 잡음 셋입니다. 높은 소리가 얼마나 섞였는지만 다릅니다.',
    ctl: () => ['흰 잡음', '분홍 잡음', '갈색 잡음'].map((n, i) => ({ label: () => n, pressed: () => on('nz' + i), go: false, run: () => (on('nz' + i) ? (stop(), paintCtl()) : (S.colour = i, play('nz' + i, (sr) => genNoise(sr, i))))})),
    q: '비 오는 창가와 가장 닮은 것은 어느 쪽인가요?', a: ['흰 잡음', '분홍 잡음', '갈색 잡음'], ok: -1,
    truth: ['한 옥타브 오를 때마다 줄어드는 양이 다릅니다', '흰 잡음은 모든 주파수의 세기가 같고, 분홍은 옥타브마다 3데시벨, 갈색은 6데시벨씩 줄어듭니다. 귀에는 분홍 잡음이 고르게 들립니다. 갈색은 색이 아니라 브라운 운동에서 온 이름입니다.'],
    art() { const c = [['#e9e5da', '#8b877c'], ['#e7c3bb', '#a5584f'], ['#8a6647', '#3a2716']][S.colour]; paper(c[0]); const r = rng(reduced() || !on() ? 1 : Math.floor(T * 12)), cell = [4, 9, 22][S.colour]; g.fillStyle = c[1]; const n = Math.min(4200, W * H / (cell * cell) * 0.4); for (let i = 0; i < n; i++) { g.globalAlpha = r() * 0.6; const s = cell * (0.5 + r()); g.fillRect(r() * W, r() * H, s, s); } g.globalAlpha = 1; },
    xray() { paper(INK); spectrum({ lo: 60, hi: 16000, col: ['#f1eee6', '#ffa79a', '#c79566'][S.colour], label: ['평평합니다', '옥타브마다 3dB씩 내려갑니다', '옥타브마다 6dB씩 내려갑니다'][S.colour] }); } }
];

/* 바이노럴, 연속성 */
const biPlay = () => play(`bi${S.diff}${S.mono ? 'm' : ''}`, (sr) => genBinaural(sr, S.diff, S.mono));
const conPlay = () => play('con' + S.noise, (sr) => genContinuity(sr, S.noise));
/* 세온음 */
const PC = ['도', '도♯', '레', '레♯', '미', '파', '파♯', '솔', '솔♯', '라', '라♯', '시'];
function triStart() { const o = [...PC.keys()]; for (let i = 11; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [o[i], o[j]] = [o[j], o[i]]; } S.tri = { order: o, i: 0, res: {}, done: false }; flip = false; $('#truth').hidden = true; paint(); triPlay(); }
function triPlay() { const p = S.tri.order[S.tri.i]; play('tri' + p, (sr) => genTritone(sr, p), { loop: false }); }
function triAns(d) { const t = S.tri; if (!t || t.done) return; t.res[t.order[t.i]] = d; haptic(); t.i++; if (t.i >= 12) { t.done = true; mark('tritone', 0); reveal(); } else { paint(); setTimeout(() => S.tri === t && cur.id === 'tritone' && triPlay(), 450); } }
function triCircle(full) {
  paper('#e9dfca'); const cx = W / 2, cy = H / 2, R = Math.min(W, H) * 0.38, t = S.tri, now = t && !t.done ? t.order[t.i] : null, second = on('tri') && posT() > 0.5;
  // 음이름 p가 첫 음일 때 '내려갔다'면 p가 높게 들린 것
  for (let p = 0; p < 12; p++) { const a = (p / 12) * TAU - Math.PI / 2, x = cx + Math.cos(a) * R, y = cy + Math.sin(a) * R; let v = 0; if (t && (t.done || full)) { const q = (p + 6) % 12; if (t.res[p]) v -= t.res[p]; if (t.res[q]) v += t.res[q]; } const lit = on('tri') && (second ? (now + 6) % 12 : now) === p; g.fillStyle = v > 0 ? '#c8452f' : v < 0 ? '#2f5570' : '#c9b99a'; if (v && Math.abs(v) < 2) g.globalAlpha = 0.6; g.beginPath(); g.arc(x, y, R * (0.13 + (lit ? 0.06 : 0) + Math.abs(v) * 0.03), 0, 7); g.fill(); g.globalAlpha = 1; if (!t || t.done) text(PC[p], x, y + 5, v ? '#fff7e8' : '#3a2f24', 14); }
  if (on('tri') && now !== null) { const a = (now / 12) * TAU - Math.PI / 2, k = second ? 1 : clamp(posT() / 0.5) * 0.9; line([[cx + Math.cos(a) * R * 0.8, cy + Math.sin(a) * R * 0.8], [cx + Math.cos(a) * R * 0.8 * (1 - 2 * k), cy + Math.sin(a) * R * 0.8 * (1 - 2 * k)]], '#5a3350', 5); }
  if (t?.done) { text('높게 들린 쪽', cx, cy - 8, '#c8452f', 16); text('낮게 들린 쪽', cx, cy + 18, '#2f5570', 16); }
}
/* 귀의 천장 */
let osc = null, og = null, toneTimer = 0;
function tone(f, sec) {
  const c = audio.ensure(); if (!c) return; stop(); S.hz = clamp(f, 1000, 20000);
  if (!osc) { osc = c.createOscillator(); og = c.createGain(); og.gain.value = 0; osc.frequency.value = f; osc.connect(og).connect(audio.master); osc.start(); }
  osc.frequency.setTargetAtTime(f, c.currentTime, 0.015); og.gain.cancelScheduledValues(c.currentTime); og.gain.setTargetAtTime(0.045, c.currentTime, 0.04); S.toneOn = true;
  clearTimeout(toneTimer); if (sec) toneTimer = setTimeout(toneStop, sec * 1000);
}
function toneStop() { clearTimeout(toneTimer); S.sweep = null; S.toneOn = false; if (osc) { const o = osc, c = audio.ctx; og.gain.setTargetAtTime(0, c.currentTime, 0.03); o.stop(c.currentTime + 0.25); osc = null; } if (cur?.id === 'ceiling') paint(); }
function sweep() { $('#truth').hidden = true; tone(8000); S.sweep = { t: performance.now(), f: 8000 }; paint(); }
function earDone() { S.ear = Math.round(S.hz / 100) * 100; try { localStorage.setItem('wl_museum_ear', S.ear); } catch { /* 저장 불가 */ } mark('ceiling', 0); toneStop(); reveal(); }
/* 메트로놈 */
function beatStart() {
  const c = audio.ensure(); stop(); S.taps = []; $('#truth').hidden = true; const first = c.currentTime + 0.25, lat = (c.outputLatency || c.baseLatency || 0);
  const b = (S.beat = { t0: performance.now() + (0.25 + lat) * 1000, open: false });
  for (let i = 0; i < 4; i++) { audio.tone({ freq: i ? 1400 : 1900, at: first + i * 0.5, dur: 0.05, gain: 0.16, attack: 0.001 }); audio.noise({ at: first + i * 0.5, dur: 0.02, gain: 0.08, freq: 3000 }); }
  setTimeout(() => { if (S.beat === b) { b.open = true; paint(); $('#tap')?.focus({ preventScroll: true }); } }, 1500 + 250 + 200); setTimeout(() => { if (S.beat === b && !S.taps.length) { S.beat = null; paint(); } }, 9000); paint();
}
function beatTap(ts) {
  const b = S.beat; if (!b?.open) return; S.taps.push(Math.round(ts - b.t0 - (4 + S.taps.length) * 500)); haptic();
  if (S.taps.length >= 8) { S.beat = null; mark('metronome', 0); reveal(); } else paint();
}
function beatStats() { const t = S.taps, m = t.reduce((a, b) => a + b, 0) / t.length, gaps = t.slice(1).map((v, i) => v - t[i]), gm = gaps.reduce((a, b) => a + b, 0) / gaps.length, sd = Math.sqrt(gaps.reduce((a, b) => a + (b - gm) ** 2, 0) / gaps.length); return { mean: m, drift: gm, sd, avg: t.reduce((a, b) => a + Math.abs(b), 0) / t.length }; }

/* ---------- 관람 기록과 화면 ---------- */
let seen = {}; try { seen = JSON.parse(localStorage.getItem('wl_museum')) || {}; } catch { /* 없음 */ } S.ear = +(() => { try { return localStorage.getItem('wl_museum_ear'); } catch { return 0; } })() || null;
const done = (id) => id in seen;
function mark(id, v) { const n = Object.keys(seen).length; seen[id] = v; try { localStorage.setItem('wl_museum', JSON.stringify(seen)); } catch { /* 저장 불가 */ } window.WonderLab?.record({ rooms: Object.keys(seen).length, total: ROOMS.length }, (p, q) => q.rooms > (p.rooms || 0)); if (n < ROOMS.length && Object.keys(seen).length === ROOMS.length) setTimeout(() => window.WonderLab?.toast('열 개의 방을 모두 보셨습니다.'), 900); }
let cur = null, flip = false, flipA = 0;
function mk(t, fn, cls = '') { const b = document.createElement('button'); b.type = 'button'; b.className = 'k-btn ' + cls; b.textContent = t; if (fn) b.onclick = fn; return b; }
function paintCtl() {
  if (!cur) return;
  $('#ctl').replaceChildren(...cur.ctl().map((c) => { const b = mk(c.label(), () => { c.run(); paintCtl(); }, c.go ? 'k-btn--go' : ''); if (c.pressed) b.setAttribute('aria-pressed', String(!!c.pressed())); if (c.off?.()) b.disabled = true; return b; }));
}
function paint() {
  paintCtl(); const ex = $('#extra'); ex.replaceChildren(); cur.extra?.(ex);
  const ask = $('#ask'); ask.replaceChildren();
  if (cur.q) { const p = document.createElement('p'); p.textContent = cur.q; ask.append(p); cur.a.forEach((t, i) => { const b = mk(t, () => { mark(cur.id, i); flip = true; reveal(); }); if (done(cur.id)) { b.disabled = true; if (seen[cur.id] === i) b.classList.add('is-mine'); } ask.append(b); }); }
  $('#b-flip').hidden = !done(cur.id) || ['ceiling', 'metronome', 'tritone'].includes(cur.id); $('#b-flip').textContent = flip ? '그림 보기' : '속 보기';
  document.querySelectorAll('.pl').forEach((b, i) => { b.setAttribute('aria-current', String(ROOMS[i] === cur)); b.classList.toggle('is-seen', done(ROOMS[i].id)); });
}
function reveal(scroll = true) {
  paint(); let [h, t] = cur.truth; const el = $('#truth');
  if (cur.id === 'ceiling') { if (!S.ear) return; h = `${S.ear.toLocaleString('ko-KR')}Hz까지 들었습니다`; }
  if (cur.id === 'metronome') { if (S.taps.length < 8) return; const s = beatStats(); h = `박마다 평균 ${Math.round(s.avg)}ms 어긋났고, 간격의 들쭉날쭉함은 ${Math.round(s.sd)}ms입니다`; t = (Math.abs(s.drift) < 5 ? '흐름은 거의 일정했습니다. ' : s.drift > 0 ? '갈수록 느려졌습니다. ' : '갈수록 빨라졌습니다. ') + t; }
  if (cur.id === 'tritone' && !S.tri?.done) return;
  if (cur.ok >= 0 && cur.q) h = (seen[cur.id] === cur.ok ? '정확히 들으셨습니다. ' : '') + h;
  el.innerHTML = '<b></b><p></p>'; el.children[0].textContent = h; el.children[1].textContent = t;
  el.append(mk('친구에게 이 방 보내기', () => window.WonderLab?.share({ title: `소리 미술관: ${cur.title}`, text: `${cur.title} — ${cur.id === 'tritone' ? '같은 두 음이 오르는지 내리는지, 사람마다 다르게 들립니다.' : cur.lead}`, url: `${location.origin}${location.pathname}#${cur.id}` })));
  el.hidden = false; if (scroll) requestAnimationFrame(() => el.scrollIntoView({ block: 'nearest', behavior: reduced() ? 'auto' : 'smooth' }));
}
function go(i, focus) {
  i = (i + ROOMS.length) % ROOMS.length; stop(); if (osc) toneStop(); S.beat = null; S.dir = 1; S.noise = 1; held = null; cur = ROOMS[i]; flip = false; flipA = 0; S.taps = []; S.tri = null;
  document.documentElement.style.setProperty('--wall', cur.wall); $('#no').textContent = `${i + 1}번 방${cur.phones ? ' · 이어폰이 필요합니다' : ''}`; $('#title').textContent = cur.title; $('#lead').textContent = cur.lead; $('#truth').hidden = true; cv.setAttribute('aria-label', `작품: ${cur.title}`);
  history.replaceState(null, '', '#' + cur.id); paint(); if (cur.q && done(cur.id)) reveal(false); $('.plate').scrollTop = 0;
  const p = $('#plan').children[i]; $('#plan').scrollTo({ left: p.offsetLeft - $('#plan').offsetLeft - $('#plan').clientWidth / 2 + 22, behavior: 'smooth' }); if (focus) $('#title').focus?.();
}
ROOMS.forEach((r, i) => { const b = mk(String(i + 1), () => go(i), 'pl'); b.setAttribute('aria-label', `${i + 1}번 방 ${r.title}`); b.title = r.title; $('#plan').append(b); });
$('#b-prev').onclick = () => go(ROOMS.indexOf(cur) - 1); $('#b-next').onclick = () => go(ROOMS.indexOf(cur) + 1);
$('#b-flip').onclick = () => { flip = !flip; paint(); };
cv.addEventListener('pointerdown', () => { const b = $('#ctl .k-btn--go') || $('#ctl .k-btn'); if (!b?.disabled && !S.beat) b?.click(); });
audio.bindMute($('#b-mute'));
addEventListener('keydown', (e) => { if (e.target.matches('input,button') || e.ctrlKey || e.metaKey) return; if (e.key === 'ArrowRight') go(ROOMS.indexOf(cur) + 1); else if (e.key === 'ArrowLeft') go(ROOMS.indexOf(cur) - 1); else if (e.key === ' ') { e.preventDefault(); ($('#tap:not(:disabled)') ? beatTap(performance.now()) : $('#ctl .k-btn')?.click()); } });
addEventListener('hashchange', () => { const i = ROOMS.findIndex((r) => '#' + r.id === location.hash); if (i >= 0 && ROOMS[i] !== cur) go(i); });
go(Math.max(0, ROOMS.findIndex((r) => '#' + r.id === location.hash)));

loop({ render(_, dt) {
  T += dt; if (!cur) return;
  if (S.sweep) { S.hz = Math.min(20000, 8000 + (performance.now() - S.sweep.t) * 0.8); osc?.frequency.setTargetAtTime(S.hz, audio.ctx.currentTime, 0.02); const el = $('#hz'); if (el) { el.textContent = `${(Math.round(S.hz / 100) * 100).toLocaleString('ko-KR')} Hz`; $('#hz-s').value = S.hz; } if (S.hz >= 20000) earDone(); }
  flipA = clamp(flipA + (flip ? dt : -dt) * (reduced() ? 99 : 2.4)); const e = flipA * flipA * (3 - 2 * flipA);
  if (e < 1) cur.art(); if (e > 0) { g.save(); g.beginPath(); g.rect(0, 0, W * e, H); g.clip(); cur.xray(); g.restore(); if (e < 1) { g.fillStyle = '#ffe9b8'; g.fillRect(W * e - 2, 0, 4, H); } }
} }).start();

window.__lab = { S, player, go, gen: { genShepard, genRisset, genMissing, genMissTune, genBinaural, genTritone, genContinuity, genOctave, genNoise }, RIS, CONT, get cur() { return cur.id; }, get seen() { return seen; }, get playing() { return on(); }, level() { const a = player.anL; if (!a) return 0; const d = new Float32Array(2048); a.getFloatTimeDomainData(d); return Math.sqrt(d.reduce((s, v) => s + v * v, 0) / d.length); } };
