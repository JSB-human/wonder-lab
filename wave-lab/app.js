import { $, clamp, lerp, damp, fitCanvas, pointIn, audio, loop, haptic, reduced, rng } from '../lib/kit.js';

/* ---------- 배음 ---------- */
const M = 32, TAU = Math.PI * 2;
/** f(θ) = Σ amp[n]·sin((n+1)θ + ph[n]) */
const st = { amp: new Float32Array(M), ph: new Float32Array(M), n: 32, semi: 12, name: '사각파' };
const show = new Float32Array(M); // 화면에서 부드럽게 따라가는 값
export const at = (a, p, th, n = M) => { let s = 0; for (let i = 0; i < n; i++) if (a[i]) s += a[i] * Math.sin((i + 1) * th + p[i]); return s; };
/** 손으로 그린 한 주기(고른 간격의 표본)를 배음으로 나눈다 */
export function analyse(y) {
  const N = y.length, amp = new Float32Array(M), ph = new Float32Array(M);
  for (let n = 1; n <= M; n++) { let s = 0, c = 0; for (let i = 0; i < N; i++) { const w = TAU * n * i / N; s += y[i] * Math.sin(w); c += y[i] * Math.cos(w); } s *= 2 / N; c *= 2 / N; amp[n - 1] = Math.hypot(s, c); ph[n - 1] = Math.atan2(c, s); }
  return { amp, ph };
}
const F0 = () => 440 * 2 ** ((st.semi - 24) / 12); // 라2(110Hz) ~ 라4(440Hz)
const NM = ['라', '라♯', '시', '도', '도♯', '레', '레♯', '미', '파', '파♯', '솔', '솔♯'], nname = (s) => `${NM[s % 12]}${s < 3 ? 2 : s < 15 ? 3 : 4}`;
const formant = (fs) => (n) => { const f = 165 * n; let v = 0; for (const [c, b, g] of fs) v += g / Math.sqrt((1 - (f / c) ** 2) ** 2 + (f * b / c / c) ** 2); return v / n ** 1.1; };
const PRE = [
  ['사인파', (n) => (n === 1 ? 1 : 0)], ['사각파', (n) => (n % 2 ? 1 / n : 0)], ['톱니파', (n) => 1 / n], ['삼각파', (n) => (n % 2 ? 1 / (n * n) : 0), (n) => (n % 4 === 3 ? Math.PI : 0)],
  ['오르간', (n) => ({ 1: 1, 2: 0.8, 3: 0.6, 4: 0.4, 6: 0.35, 8: 0.5 }[n] || 0)], ['좁은 펄스', (n) => Math.abs(Math.sin(n * Math.PI * 0.12)) / n * 1.6, (n) => (Math.sin(n * Math.PI * 0.12) < 0 ? Math.PI : 0)],
  ['아', formant([[780, 110, 1], [1220, 130, 0.7], [2600, 200, 0.25]])], ['이', formant([[290, 70, 1], [2250, 180, 0.35], [3000, 220, 0.25]])]
];
function preset(i, quiet) {
  const [name, a, p] = PRE[i]; let mx = 0; for (let n = 1; n <= M; n++) { st.amp[n - 1] = a(n); st.ph[n - 1] = p ? p(n) : 0; mx = Math.max(mx, st.amp[n - 1]); } for (let k = 0; k < M; k++) st.amp[k] /= mx;
  st.name = name; drawn = null; build = null; changed(); if (!quiet) msg({ 사각파: '홀수 배음만 1, 1/3, 1/5로 더하면 네모가 됩니다. 원 수를 줄여 보세요.', 톱니파: '모든 배음을 1/n로 더하면 톱니가 됩니다.', 삼각파: '홀수 배음을 1/n²로, 하나 건너 뒤집어 더합니다.', 아: "성대 소리에서 '아' 할 때 울리는 배음만 키운 흉내입니다.", 이: "'이'는 아주 높은 배음이 다시 커지는 것이 특징입니다." }[name] || '');
}

/* ---------- 소리: 화면과 같은 배음 표를 그대로 진동자에 넣는다 ---------- */
let on = false, osc = null, og = null, t0 = 0, an = null, dirty = 0;
const norm = () => { let e = 0; for (let i = 0; i < st.n; i++) e += st.amp[i] ** 2; e = Math.sqrt(e / 2); let pk = 0; for (let k = 0; k < 256; k++) pk = Math.max(pk, Math.abs(at(st.amp, st.ph, k / 256 * TAU, st.n))); return { e, pk, g: e < 1e-4 ? 0 : Math.min(0.16 / e, 0.5 / pk) }; };
export function waveOf(c) { const re = new Float32Array(M + 1), im = new Float32Array(M + 1); for (let i = 0; i < st.n; i++) { re[i + 1] = st.amp[i] * Math.sin(st.ph[i]); im[i + 1] = st.amp[i] * Math.cos(st.ph[i]); } return c.createPeriodicWave(re, im, { disableNormalization: true }); }
function updateSound() {
  const c = audio.ctx; if (!c) return; const now = c.currentTime, f = F0();
  if (osc) { og.gain.cancelScheduledValues(now); og.gain.setTargetAtTime(0, now, 0.018); osc.stop(now + 0.15); osc = null; }
  if (!on) return; if (!an) { an = c.createAnalyser(); an.fftSize = 16384; }
  osc = c.createOscillator(); og = c.createGain(); osc.setPeriodicWave(waveOf(c)); osc.frequency.value = f; og.gain.setValueAtTime(0, now); og.gain.setTargetAtTime(norm().g, now, 0.022); osc.connect(og).connect(audio.master); og.connect(an); t0 = now + 0.004 + Math.ceil((now + 0.004) * f) / f - (now + 0.004); osc.start(t0); // 같은 위상에서 이어받는다
}
const changed = () => { dirty = 1; paint(); };
function setOn(v) { on = v; if (v) audio.ensure(); updateSound(); $('#b-sound').setAttribute('aria-pressed', String(on)); $('#b-sound').textContent = on ? '소리 멈추기' : '소리 듣기'; }

/* ---------- 화면 ---------- */
const sc = $('#scope'), g = sc.getContext('2d'); const [pc, pg] = (() => { const c = document.createElement('canvas'); return [c, c.getContext('2d')]; })();
let W = 1, H = 1, G = null, th = 0, drawing = null, drawMode = false, drawn = null, build = null, trail = [];
const view = fitCanvas(sc, { ctx: g, onResize: (w, h, d) => { W = w; H = h; pc.width = sc.width; pc.height = sc.height; pg.setTransform(d, 0, 0, d, 0, 0); const sm = w < 560, r = Math.min(h * 0.33, w * (sm ? 0.17 : 0.165)); const tall = h > w * 0.95, R = tall ? Math.min(w * 0.27, h * 0.2) : r, wx = tall ? 16 : w * 0.4; G = { sm, r: R, cx: tall ? w * 0.5 : w * 0.19, cy: tall ? h * 0.37 : h * 0.54, wy: tall ? h * 0.79 : h * 0.54, k: tall ? Math.min(1, h * 0.17 / R) : 1, wx, wr: w - 14, per: (w - 14 - wx) / 1.5 }; trail = []; } });
const beam = (x, pts, c, k = 1) => { x.globalCompositeOperation = 'lighter'; x.lineJoin = x.lineCap = 'round'; for (const [w, a] of [[9, 0.07], [4, 0.22], [1.5, 0.95]]) { x.strokeStyle = `rgba(${c},${a * k})`; x.lineWidth = w; x.beginPath(); for (let i = 0; i < pts.length; i += 2) x.lineTo(pts[i], pts[i + 1]); x.stroke(); } x.globalCompositeOperation = 'source-over'; };
let scale = 1;
function draw(_, dt) {
  if (!G) return; const calm = reduced();
  if (dirty) { dirty -= dt * 14; if (dirty <= 0) { dirty = 0; if (on) updateSound(); } }
  if (build) { build.t += dt; const k = Math.min(M, Math.floor(build.t / 0.085)); if (k !== build.k) { build.k = k; if (k > 0) { st.n = k; $('#nmax').value = k; dirty = dirty || 0.6; if (k <= 12) audio.ctx && audio.tone({ freq: F0() * k, dur: 0.12, gain: 0.03 }); } paint(); } if (k >= M) { const e = errOf(); build = null; msg(`원 32개로 그린 선에 ${Math.round((1 - e) * 100)}% 가까워졌습니다. 소리로 들어 보세요.`); } }
  for (let i = 0; i < M; i++) show[i] = damp(show[i], i < st.n ? st.amp[i] : 0, 14, dt);
  if (!drawMode && !calm) th += dt * TAU / 4;
  let pk = 0; for (let k = 0; k < 160; k++) pk = Math.max(pk, Math.abs(at(show, st.ph, k / 160 * TAU))); let sum = 0; for (const v of show) sum += v; scale = damp(scale, 1 / Math.max(pk, sum * 0.62, 0.35), 8, dt);
  const { r, cx, cy, wy, k: wk, wx, wr, per } = G, A = r * scale * 1.0;
  // 형광면: 이전 빛이 천천히 사그라든다
  pg.globalCompositeOperation = 'source-over'; pg.fillStyle = `rgba(5,26,23,${1 - Math.exp(-dt * 16)})`; pg.fillRect(0, 0, W, H);
  g.drawImage(pc, 0, 0, W, H);
  g.strokeStyle = 'rgba(140,220,190,.13)'; g.lineWidth = 1; g.beginPath(); const step = r / 2; for (let y = cy % step; y < H; y += step) { g.moveTo(0, y); g.lineTo(W, y); } for (let x = wx % (per / 4); x < W; x += per / 4) { g.moveTo(x, 0); g.lineTo(x, H); } g.stroke(); g.strokeStyle = 'rgba(140,220,190,.32)'; g.beginPath(); g.moveTo(0, wy); g.lineTo(W, wy); if (wy !== cy) { g.moveTo(cx - r * 1.5, cy); g.lineTo(cx + r * 1.5, cy); } g.stroke();
  if (drawMode) { // 한 주기를 그릴 자리
    const [a, b] = area(); g.fillStyle = 'rgba(255,190,100,.05)'; g.fillRect(a, H * 0.12, b - a, H * 0.82); g.strokeStyle = 'rgba(255,190,100,.6)'; g.setLineDash([5, 6]); g.beginPath(); g.moveTo(a, H * 0.12); g.lineTo(a, H * 0.94); g.moveTo(b, H * 0.12); g.lineTo(b, H * 0.94); g.stroke(); g.setLineDash([]);
    if (drawing) { const p = []; for (let i = 0; i < 256; i++) if (drawing.y[i] !== null) p.push(lerp(a, b, i / 255), H * 0.54 - drawing.y[i] * H * 0.36); if (p.length > 2) beam(g, p, '255,184,92'); } return;
  }
  // 도는 원들
  let x = cx, y = cy; g.lineWidth = 1; const pts = [x, y];
  for (let i = 0; i < M; i++) { const a = show[i] * A; if (a < 0.4) continue; const w = (i + 1) * th + st.ph[i]; g.strokeStyle = `rgba(120,232,190,${clamp(0.28 + a / r * 0.5)})`; g.fillStyle = 'rgba(90,220,180,.035)'; g.beginPath(); g.arc(x, y, a, 0, 7); g.fill(); g.stroke(); x += Math.cos(w) * a; y -= Math.sin(w) * a; pts.push(x, y); }
  beam(g, pts, '190,255,228', 0.7); trail.push(x, y); if (trail.length > 360) trail.splice(0, 2); beam(pg, trail.slice(-10), '120,255,200', 0.5);
  // 원 끝에서 파형으로
  const wv = [], S = Math.round((wr - wx) / 1.5); for (let k = 0; k <= S; k++) { const u = k / S * (wr - wx); wv.push(wx + u, wy - at(show, st.ph, th + u / per * TAU) * A * wk); }
  const goal = game ? { a: game.amp, p: game.ph, s: 1 } : drawn ? { y: drawn } : null;
  if (goal) { const p = []; for (let k = 0; k <= S; k += 2) { const u = k / S * (wr - wx), q = th + u / per * TAU, v = goal.a ? at(goal.a, goal.p, q) : drawn[Math.floor(((q / TAU % 1) + 1) % 1 * drawn.length) % drawn.length]; p.push(wx + u, wy - v * A * wk); } beam(g, p, '255,170,80', game ? 0.75 : 0.42); }
  beam(g, wv, '120,255,205'); g.strokeStyle = 'rgba(200,255,232,.45)'; g.setLineDash([3, 5]); g.beginPath(); g.moveTo(x, y); g.lineTo(wx, wv[1]); g.stroke(); g.setLineDash([]); g.fillStyle = '#eafff5'; g.beginPath(); g.arc(x, y, 3.4, 0, 7); g.arc(wx, wv[1], 3.4, 0, 7); g.fill();
  bars();
}
/* 직접 그리기 */
const area = () => [W * (G.sm ? 0.05 : 0.12), W * (G.sm ? 0.95 : 0.88)];
function setDraw(v) { drawMode = v; if (v) { quitGame(); drawing = null; msg('두 점선 사이에 왼쪽에서 오른쪽으로 한 번에 그어 주세요. 이 모양이 되풀이됩니다.'); } sc.parentElement.classList.toggle('is-draw', v); $('#b-draw').setAttribute('aria-pressed', String(v)); $('#b-draw').textContent = v ? '그리기 그만두기' : '파형 직접 그리기'; }
function put(p) { const [a, b] = area(), i = Math.round(clamp((p.x - a) / (b - a)) * 255), v = clamp((H * 0.54 - p.y) / (H * 0.36), -1.15, 1.15), d = drawing; if (d.last !== null) { const n = Math.abs(i - d.last) || 1; for (let k = 0; k <= n; k++) d.y[Math.round(lerp(d.last, i, k / n))] = lerp(d.lv, v, k / n); } else d.y[i] = v; d.last = i; d.lv = v; }
sc.addEventListener('pointerdown', (e) => { if (!drawMode) return; audio.ensure(); try { sc.setPointerCapture(e.pointerId); } catch { /* 끝난 포인터 */ } drawing = { y: Array(256).fill(null), last: null, lv: 0, id: e.pointerId }; put(pointIn(sc, e)); });
sc.addEventListener('pointermove', (e) => { if (drawing?.id === e.pointerId) for (const q of e.getCoalescedEvents?.() || [e]) put(pointIn(sc, q)); });
const drop = (e) => { if (drawing?.id !== e.pointerId) return; const y = drawing.y, known = y.filter((v) => v !== null).length; if (known < 60) { drawing = null; msg('조금 더 길게, 왼쪽 점선에서 오른쪽 점선까지 그어 주세요.'); return; } finishDraw(y); };
sc.addEventListener('pointerup', drop); sc.addEventListener('pointercancel', () => { drawing = null; });
function finishDraw(y) {
  let a = y.findIndex((v) => v !== null), b = 255; while (y[b] === null) b--; for (let i = 0; i < 256; i++) if (y[i] === null) { if (i < a) y[i] = y[a]; else if (i > b) y[i] = lerp(y[b], y[a], (i - b) / (255 - b + a + 1)); }
  const m = y.reduce((s, v) => s + v, 0) / 256; let q = y.map((v) => v - m), mx = Math.max(0.05, ...q.map(Math.abs)); // 평균 높이는 소리가 되지 않으므로 뺀다
  let r = analyse(q), top = Math.max(...r.amp); q = q.map((v) => v / top); r = analyse(q); st.amp.set(r.amp); st.ph.set(r.ph); st.name = '내 파형'; drawn = Float32Array.from(q); setDraw(false); st.n = 0; show.fill(0); th = 0; build = { t: 0, k: 0 }; haptic(12); msg('원을 하나씩 더해 그린 선에 다가갑니다.'); paint(); if (!on) setOn(true);
}
function errOf() { if (!drawn) return 0; let e = 0, s = 0; for (let i = 0; i < drawn.length; i++) { const d = drawn[i] - at(st.amp, st.ph, i / drawn.length * TAU, st.n); e += d * d; s += drawn[i] ** 2; } return Math.sqrt(e / s); }

/* ---------- 배음 막대 ---------- */
const bc = $('#bars'), b = bc.getContext('2d'), bv = fitCanvas(bc, { ctx: b }); let pick = 0;
function bars() {
  const { w, h } = bv, c = w / M, H0 = h - 20; b.clearRect(0, 0, w, h);
  for (let i = 0; i < M; i++) {
    const x = i * c, a = st.amp[i], live = i < st.n; b.fillStyle = 'rgba(24,38,40,.28)'; b.fillRect(x + c / 2 - 1, 6, 2, H0 - 8);
    if (game) { b.fillStyle = game.cap[i] ? 'rgba(217,84,43,.16)' : 'rgba(24,38,40,.16)'; if (game.cap[i]) b.fillRect(x, 0, c, H0); }
    const y = H0 - a * (H0 - 12); b.fillStyle = live ? (i === pick && document.activeElement === bc ? '#d9542b' : '#1f5f56') : '#7b8b8a'; b.fillRect(x + c * 0.2, y, c * 0.6, H0 - y); b.fillStyle = live ? '#f4f7f2' : '#c4cecb'; b.fillRect(x + c * 0.08, y - 3.5, c * 0.84, 7); b.fillStyle = '#5b6a6b'; b.fillRect(x + c * 0.08, y - 0.5, c * 0.84, 1);
    if (i === 0 || (i + 1) % (w < 500 ? 8 : 4) === 0) { b.fillStyle = '#1b2628'; b.font = '12px "IBM Plex Mono", monospace'; b.textAlign = 'center'; b.fillText(i + 1, clamp(x + c / 2, 8, w - 8), h - 5); }
  }
}
function setBar(i, v) { if (i < 0 || i >= M) return; pick = i; st.amp[i] = v < 0.025 ? 0 : clamp(v); if (st.n <= i) { st.n = i + 1; } st.name = game ? st.name : '내 조합'; drawn = game ? null : drawn && null; build = null; changed(); judge(); }
let bd = null; const barAt = (e) => { const p = pointIn(bc, e); return [clamp(Math.floor(p.x / (bv.w / M)), 0, M - 1), clamp((bv.h - 20 - p.y) / (bv.h - 32))]; };
bc.addEventListener('pointerdown', (e) => { audio.ensure(); bc.setPointerCapture(e.pointerId); bd = barAt(e); setBar(...bd); if (!on) audio.tone({ freq: F0() * (bd[0] + 1), dur: 0.35, gain: 0.05 }); });
bc.addEventListener('pointermove', (e) => { if (!bd) return; const n = barAt(e), [i0, v0] = bd, k = Math.abs(n[0] - i0) || 1; for (let j = 1; j <= k; j++) setBar(Math.round(lerp(i0, n[0], j / k)), lerp(v0, n[1], j / k)); if (n[0] !== i0 && !on) audio.tone({ freq: F0() * (n[0] + 1), dur: 0.2, gain: 0.035 }); bd = n; });
for (const t of ['pointerup', 'pointercancel']) bc.addEventListener(t, () => { bd = null; });
bc.addEventListener('keydown', (e) => { const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key], v = { ArrowUp: 0.05, ArrowDown: -0.05 }[e.key]; if (d) { e.preventDefault(); pick = clamp(pick + d, 0, M - 1); paint(); } else if (v) { e.preventDefault(); setBar(pick, st.amp[pick] + v); } });

/* ---------- 모양 맞추기 ---------- */
const LV = [[1, 3], [1, 2], [1, 2, 3], [1, 3, 5], [1, 2, 4, 7], [1, 3, 4, 6, 9]]; let game = null, best = 0; try { best = +(localStorage.getItem('wl_wave_stage') || 0); } catch { /* 없음 */ }
function startGame(l) { setDraw(false); const r = rng(l * 77 + 5), amp = new Float32Array(M), ph = new Float32Array(M), cap = Array(M).fill(false); LV[l].forEach((n, k) => { amp[n - 1] = k ? Math.round((0.25 + r() * 0.6) * 10) / 10 : 1; cap[n - 1] = true; }); if (l < 3) for (let i = 0; i < 4 + l; i++) cap[i] = true; else for (let i = 0; i < 12; i++) cap[i] = true; game = { l, amp, ph, cap, won: false }; st.amp.fill(0); st.amp[0] = 1; st.ph.fill(0); st.n = 32; drawn = null; build = null; st.name = `${l + 1}단계`; changed(); msg(`${l + 1}단계. 색칠된 배음을 움직여 주황색 선에 겹쳐 보세요. 배음 ${LV[l].length}개로 만든 모양입니다.`); $('#b-game').setAttribute('aria-pressed', 'true'); $('#b-game').textContent = '맞추기 그만두기'; judge(); }
function quitGame() { if (!game) return; game = null; $('#b-game').setAttribute('aria-pressed', 'false'); $('#b-game').textContent = '모양 맞추기'; paint(); }
const score = () => { let e = 0, s = 0; for (let i = 0; i < M; i++) { e += (st.amp[i] - game.amp[i]) ** 2; s += game.amp[i] ** 2; } return clamp(1 - Math.sqrt(e / s)); };
function judge() { if (!game || game.won) return; const v = score(); $('#read').textContent = `겹친 정도 ${Math.round(v * 100)}%`; if (v > 0.93) { const l = game.l; game.won = true; st.amp.set(game.amp); changed(); haptic(30); [0, 4, 7, 12].forEach((s, i) => audio.tone({ freq: 440 * 2 ** (s / 12), at: audio.now + i * 0.09, dur: 0.5, gain: 0.06, send: 0.4 })); best = Math.max(best, l + 1); try { localStorage.setItem('wl_wave_stage', best); } catch { /* 저장 불가 */ } window.WonderLab?.record({ stage: best, total: LV.length }, (p, q) => q.stage > (p.stage || 0)); const cur = game; if (l + 1 < LV.length) { msg('겹쳤습니다. 다음 모양을 보여 드릴게요.'); setTimeout(() => { if (game === cur) startGame(l + 1); }, 2200); } else msg('여섯 모양을 모두 맞췄습니다. 이제 귀로도 구별해 보세요.'); } }

/* ---------- 조작부 ---------- */
const msg = (t) => { $('#msg').textContent = t; };
function paint() {
  $('#nv').textContent = st.n; $('#nmax').value = st.n; $('#fv').textContent = `${nname(st.semi)} ${Math.round(F0())}Hz`; $('#slow').textContent = `화면은 실제보다 ${Math.round(F0() * 4).toLocaleString('ko-KR')}배 느리게 돕니다.`;
  if (!game) $('#read').textContent = `${st.name} · ${pick + 1}번째 ${Math.round(F0() * (pick + 1)).toLocaleString('ko-KR')}Hz`; bc.setAttribute('aria-valuenow', Math.round(st.amp[pick] * 100)); bc.setAttribute('aria-valuetext', `${pick + 1}번째 배음, 세기 ${Math.round(st.amp[pick] * 100)}`);
  [...$('#pre').children].forEach((x) => x.setAttribute('aria-pressed', String(x.textContent === st.name)));
}
PRE.forEach(([n], i) => { const x = document.createElement('button'); x.type = 'button'; x.className = 'k-btn'; x.textContent = n; x.onclick = () => { audio.ensure(); quitGame(); setDraw(false); st.n = 32; preset(i); if (!on) setOn(true); }; $('#pre').append(x); });
$('#nmax').oninput = (e) => { build = null; st.n = +e.target.value; changed(); if (drawn) msg(`원 ${st.n}개: 그린 선과 ${Math.round((1 - errOf()) * 100)}% 가깝습니다.`); else if (st.name === '사각파' && st.n > 6) msg('모서리의 뾰족한 튐은 원을 더 넣어도 낮아지지 않고 좁아지기만 합니다. 깁스 현상입니다.'); };
$('#freq').oninput = (e) => { st.semi = +e.target.value; changed(); };
$('#b-sound').onclick = () => setOn(!on); $('#b-draw').onclick = () => { audio.ensure(); setDraw(!drawMode); if (!drawMode) msg(''); };
$('#b-game').onclick = () => { audio.ensure(); if (game) { quitGame(); preset(1); } else startGame(best >= LV.length ? 0 : best); };
audio.bindMute($('#b-mute'));
const n36 = (v) => Math.round(v).toString(36).padStart(2, '0');
const encode = () => `1${n36(st.semi)}` + [...st.amp].map((a, i) => n36(a * 1200) + n36(((st.ph[i] / TAU % 1) + 1) % 1 * 1200)).join('');
function decode(s) { if (s[0] !== '1' || s.length !== 3 + M * 4) return false; const v = (i) => parseInt(s.slice(i, i + 2), 36); st.semi = clamp(v(1) || 0, 0, 24); for (let i = 0; i < M; i++) { st.amp[i] = clamp((v(3 + i * 4) || 0) / 1200); st.ph[i] = (v(5 + i * 4) || 0) / 1200 * TAU; } st.name = '받은 파형'; return true; }
$('#b-link').onclick = () => { const url = `${location.origin}${location.pathname}#w=${encode()}`; window.WonderLab?.share({ title: '푸리에 파형 실험대', text: '배음으로 만든 파형입니다. 열어서 소리 듣기를 눌러 보세요.', url }); };
{ const m = location.hash.match(/w=([0-9a-z]+)/); if (m && decode(m[1])) { changed(); msg('받은 파형입니다. 소리 듣기를 눌러 보세요.'); } else { preset(1, true); msg('원들이 돌며 사각파를 그립니다. 아래 막대를 끌거나 파형을 직접 그려 보세요.'); } $('#freq').value = st.semi; }
loop({ render: draw }).start();
window.__lab = { st, analyse, at, waveOf, norm, preset: (i) => preset(i, true), PRE, encode, decode, finishDraw, errOf, F0, startGame, get game() { return game; }, get drawn() { return drawn; }, get building() { return !!build; }, get on() { return on; }, spec() { if (!an) return null; const d = new Float32Array(an.frequencyBinCount); an.getFloatFrequencyData(d); const hz = audio.ctx.sampleRate / an.fftSize; return Array.from({ length: 8 }, (_, i) => { const k = Math.round(F0() * (i + 1) / hz); return Math.max(d[k - 1], d[k], d[k + 1]); }); } };
