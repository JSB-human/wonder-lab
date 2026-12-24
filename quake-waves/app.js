import { $, clamp, lerp, rng, fitCanvas, pointIn, audio, loop, haptic as buzz, reduced } from '../lib/kit.js';

// 브라우저는 첫 손짓이 끝나기 전의 떨림을 막는다
const haptic = (p) => { if (navigator.userActivation?.hasBeenActive !== false) buzz(p); };

/* ---------- 지도 자료 ----------
 * 남쪽 윤곽: 통계청 SGIS 행정동 경계(공공누리 1유형, 가공 vuski/admdongkor, CC BY 4.0)를 0.01° 격자로 합쳐 줄인 것.
 *   x = 124.5 + n/100, y = 32.9 + m/100
 * 주변 뭍: Natural Earth 1:110m (퍼블릭 도메인), 바탕으로만 쓴다. */
const SOUTH = [[176,30,179,30,182,34,196,34,198,32,234,41,244,56,241,58,240,63,234,64,233,66,226,67,181,57,181,55,176,54,176,51,166,44,167,37],[202,122,208,124,208,126,217,122,218,129,215,130,213,128,214,126,211,127,212,135,206,133,205,128,201,127],[238,125,243,127,240,131,235,129,235,126],[155,137,159,138,159,140,153,145,151,146,150,142],[219,139,227,139,222,149,214,149,214,145],[202,140,205,140,205,142,210,141,212,151,224,155,227,169,229,169,229,157,231,156,231,153,226,151,227,146,234,149,238,146,245,147,245,151,243,149,236,150,233,155,245,155,250,173,254,173,262,180,268,179,273,186,276,183,283,185,282,177,278,177,278,182,275,181,273,174,268,174,267,169,261,166,262,162,260,161,273,163,284,154,283,158,288,158,289,161,295,162,295,156,298,155,299,151,303,152,304,155,297,161,298,164,293,163,290,167,290,169,297,167,301,169,298,177,288,182,289,190,291,190,290,193,299,194,299,197,302,197,302,191,306,191,307,187,309,187,305,176,311,175,315,171,312,181,318,184,326,180,321,172,325,169,330,169,329,182,325,183,327,196,325,196,323,201,328,199,327,204,336,205,335,200,331,197,331,193,335,189,334,185,340,182,341,187,345,188,345,181,354,181,354,184,356,184,355,193,357,193,355,200,353,202,349,201,346,197,347,191,344,191,340,196,343,200,343,203,340,204,341,209,348,207,352,209,351,213,354,213,353,205,360,203,363,199,370,199,370,204,376,204,377,201,380,201,380,204,384,205,384,201,380,200,383,197,388,197,388,193,385,192,388,192,390,186,394,188,395,196,398,196,403,190,404,193,409,195,408,190,404,189,405,186,403,185,408,187,408,184,410,184,408,181,412,180,413,183,417,184,414,186,414,188,417,188,417,191,423,189,424,199,420,198,423,204,420,207,422,213,417,213,417,210,413,211,412,207,409,206,411,200,404,201,404,207,401,207,402,201,399,199,395,201,392,198,394,209,400,211,397,220,404,221,406,219,405,215,413,216,407,230,409,230,411,224,416,222,420,224,419,220,423,220,426,217,430,218,432,209,434,209,435,213,434,218,439,216,439,218,443,219,446,215,455,218,459,215,458,220,463,221,462,225,470,226,473,229,476,242,486,246,486,256,489,260,494,258,496,265,494,275,497,277,503,296,502,303,508,311,508,316,505,319,496,310,488,313,488,316,494,320,490,323,490,328,488,329,488,344,494,352,495,359,491,373,498,380,498,387,492,396,491,409,493,417,488,420,484,428,486,434,477,442,475,448,470,451,469,456,463,460,461,469,455,472,456,478,438,492,433,501,424,509,423,513,411,524,409,535,395,556,391,566,386,571,382,571,379,554,372,548,357,541,351,542,350,538,344,541,333,540,328,545,319,543,307,544,301,540,292,544,263,541,257,538,257,536,248,533,245,523,240,524,236,521,235,513,232,512,233,509,217,505,218,495,216,488,206,486,194,493,189,493,185,490,185,485,180,485,183,490,172,491,171,486,179,486,177,480,182,478,182,474,189,477,187,472,190,469,203,468,203,470,207,470,210,466,210,460,212,460,209,455,212,448,210,445,216,444,220,446,217,442,231,439,229,435,215,435,217,433,216,426,218,426,219,422,225,427,230,426,230,423,226,422,225,413,229,413,229,410,232,410,236,403,241,402,241,399,233,396,228,408,212,410,199,416,195,413,198,409,195,411,183,410,185,405,191,403,190,398,187,398,186,394,184,396,180,394,182,400,185,401,181,401,181,407,179,407,178,399,173,397,175,401,170,400,169,394,165,394,165,389,161,387,163,385,162,382,166,386,172,383,172,381,166,382,163,377,170,377,174,382,177,382,176,377,179,376,178,369,181,369,183,365,183,354,186,351,192,351,192,348,188,348,191,346,195,347,193,348,193,357,189,363,189,371,193,370,194,377,197,376,195,365,198,362,198,348,204,346,201,343,201,340,204,339,204,329,200,325,209,323,213,320,216,311,219,311,217,308,202,307,202,304,211,305,211,299,214,298,231,301,230,297,219,295,227,291,227,288,213,290,210,281,196,274,199,268,216,269,217,266,212,267,210,264,198,262,190,251,191,247,188,244,188,240,182,239,183,235,180,234,180,228,186,228,192,221,195,221,195,216,190,213,191,217,184,219,185,226,183,223,176,225,174,220,167,221,162,219,164,224,155,219,151,220,151,218,158,215,166,218,160,210,163,210,164,204,169,205,169,201,175,202,171,203,173,209,169,208,167,211,167,213,170,213,168,216,173,216,175,207,183,203,183,201,179,202,178,196,173,195,184,195,183,192,186,191,185,185,188,184,188,181,185,180,182,184,183,192,181,191,181,186,178,185,176,180,178,173,178,168,174,168,176,164,164,158,159,151,161,148,166,147,166,145,176,149,181,147,180,150,184,150,188,159,181,167,189,166,189,164,193,165,197,162,196,154,201,153,198,146,202,146],[234,140,240,143,234,146,228,144],[246,140,252,142,251,145,254,142,259,144,259,146,251,148,249,144,246,144],[262,153,271,153,274,157,271,160,267,158,262,159,260,157],[331,158,332,160,329,160,326,165,322,165,321,163,324,160],[153,163,158,164,161,168,158,171,159,177,157,179,156,176,149,172,152,166,154,166],[90,172,96,178,93,179,91,180,88,175],[162,172,170,173,168,176,170,183,168,184,167,192,162,190,162,194,165,194,166,197,160,198,159,203,156,204,156,202,151,201,147,196,153,196,158,193,158,191,155,191,159,190,159,188,155,185,157,185,157,181,162,179],[145,176,151,178,151,182,147,183,150,186,150,190,147,190,139,187,139,183,142,182,141,179],[372,190,376,192,371,196,368,196,367,193,370,193],[205,430,207,432,215,431,212,434,212,436,206,438],[162,431,168,431,163,435,159,436,159,433],[192,452,208,459,202,463,186,457,187,454],[637,455,642,459,642,462,641,465,636,464,630,462,630,459],[14,502,20,502,23,505,23,508,19,508,11,508]];
const AROUND = [[[127.5,39.32],[127.39,39.21],[127.78,39.05],[128.35,38.61],[128.3,38.3],[127.2,38.2],[126.7,37.85],[126.17,37.75],[125.69,37.94],[125.57,37.75],[125.28,37.67],[125.24,37.86],[124.98,37.95],[124.71,38.11],[124.99,38.55],[125.22,38.67],[125.13,38.85],[125.39,39.39],[125.3,42],[128,42],[128.63,40.19],[127.97,40.03],[127.53,39.76]],[[133.34,34.38],[132.16,33.9],[130.99,33.89],[132,33.15],[131.33,31.45],[130.69,31.03],[130.2,31.42],[130.45,32.32],[129.81,32.61],[129.41,33.3],[130.35,33.6],[130.88,34.23],[131.88,34.75],[132.62,35.43],[134,35.6]]];
const CITY = [['서울', 126.98, 37.57], ['강릉', 128.88, 37.75], ['대전', 127.38, 36.35], ['대구', 128.6, 35.87], ['부산', 129.08, 35.18], ['광주', 126.85, 35.16], ['목포', 126.39, 34.81], ['여수', 127.66, 34.76], ['제주', 126.53, 33.5], ['울진', 129.4, 36.99]];

/* ---------- 물리 ----------
 * 남한 지각의 평균 속도: P파 6.13 km/s, S파 3.57 km/s. 지표에서 곧게 간다고 본다(깊이 0).
 * 거리 = (S−P 시간) ÷ (1/Vs − 1/Vp) */
const VP = 6.13, VS = 3.57, K = 1 / (1 / VS - 1 / VP), R = Math.PI / 180;
const km = (a, b) => { const h = Math.sin((b[1] - a[1]) * R / 2) ** 2 + Math.cos(a[1] * R) * Math.cos(b[1] * R) * Math.sin((b[0] - a[0]) * R / 2) ** 2; return 12742 * Math.asin(Math.sqrt(h)); };
const bearing = (a, b) => Math.atan2((b[0] - a[0]) * Math.cos(a[1] * R), b[1] - a[1]);
const inSouth = (x, y) => { let c = false; const px = (x - 124.5) * 100, py = (y - 32.9) * 100; for (const p of SOUTH) for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) if ((p[i + 1] > py) !== (p[j + 1] > py) && px < (p[j] - p[i]) * (py - p[i + 1]) / (p[j + 1] - p[i + 1]) + p[i]) c = !c; return c; };

const GYEONGJU = { at: [129.19, 35.76], note: '여기는 2016년 9월 12일 경주 지진(규모 5.8)의 진앙 자리예요. 기록 용지는 계산으로 만든 것이고요.' };
const NOISE = [0.012, 0.03, 0.045, 0.06, 0.04], HZ = 50;
let game = { errs: [], n: 0, seed: (Date.now() ^ (Math.random() * 1e9)) >>> 0 }, Q = null;

/** 여러 진동수를 섞은 흔들림 하나 (진폭 1 안팎) */
function shake(r, lo, hi) { const f = Array.from({ length: 9 }, () => [lerp(lo, hi, r()) * Math.PI * 2, r() * 6.28, 0.5 + r()]); return (t) => { let s = 0; for (const [w, p, a] of f) s += a * Math.sin(w * t + p); return s / 4; }; }
function trace(r, tp, ts, dur, noise, near) {
  const n = Math.ceil(dur * HZ), y = new Float32Array(n), a = shake(r, 0.4, 7), p = shake(r, 3.2, 7), s = shake(r, 1.1, 3.2), c = shake(r, 0.8, 2.2), kP = 0.2 + 0.08 * near;
  for (let i = 0; i < n; i++) { const t = i / HZ, u = t - tp, v = t - ts; let q = a(t) * noise; if (u > 0) q += p(t) * kP * Math.min(1, u / 0.12) * (0.3 + 0.7 * Math.exp(-u / 5)); if (v > 0) q += (s(t) * Math.exp(-v / 5) + c(t) * 0.45 * Math.exp(-v / 14)) * Math.min(1, v / 0.25); y[i] = q; }
  let m = 0; for (const v of y) m = Math.max(m, Math.abs(v)); for (let i = 0; i < n; i++) y[i] /= m; return y;
}
function newQuake() {
  const r = rng(game.seed + game.n * 7919); let e, note = '';
  if (game.n === 4) { e = GYEONGJU.at; note = GYEONGJU.note; } else for (let i = 0; i < 400; i++) { e = [lerp(126.2, 129.7, r()), lerp(34.4, 37.9, r())]; if (inSouth(...e) || (i > 30 && inSouth(e[0] - 0.4, e[1]))) break; }
  const near = CITY.map((c) => ({ name: c[0], at: [c[1], c[2]], d: km(e, [c[1], c[2]]), b: bearing(e, [c[1], c[2]]) })).filter((c) => c.d > 35 && c.d < 330), sets = [];
  for (let i = 0; i < near.length; i++) for (let j = i + 1; j < near.length; j++) for (let k = j + 1; k < near.length; k++) { const s = [near[i], near[j], near[k]]; let w = 1; for (const [a, b] of [[0, 1], [1, 2], [0, 2]]) w = Math.min(w, Math.abs(Math.sin(s[a].b - s[b].b))); sets.push([w * 300 - Math.max(...s.map((c) => c.d)) * 0.4, s]); }
  sets.sort((a, b) => b[0] - a[0]); const st = sets[Math.floor(r() * Math.min(4, sets.length))][1].sort((a, b) => a.d - b.d);
  const t0 = 5 + r() * 4 - st[0].d / VP, dur = Math.max(40, t0 + st[2].d / VS + 15);
  for (const s of st) { s.tp = t0 + s.d / VP; s.ts = t0 + s.d / VS; s.y = trace(r, s.tp, s.ts, dur, NOISE[game.n], clamp(1 - s.d / 300)); s.P = s.S = null; s.r = 0; s.g = s.ring = null; s.v = null; s.glow = 0; s.act = 'P'; s.hit = 0; }
  Q = { e, note, st, t0, dur, rec: reduced() ? dur : 0, pin: null, phase: 'pick', wave: 0, err: 0, again: 0, all: false, towns: CITY.filter((c) => !st.some((s) => s.name === c[0])).map((c) => ({ name: c[0], at: [c[1], c[2]], d: km(e, [c[1], c[2]]), hit: 0, seen: 0 })) }; waves.length = 0; cur = null; stamp = null;
  $('#round').textContent = `${game.n + 1} / 5번째 지진`; $('#b-go').textContent = '여기로 발표'; sizeStrips(); help(); paint();
}

/* ---------- 땅 두드리기 ----------
 * 두드린 자리에서 두 파동을 36배 빠르게 퍼뜨리고, 관측소마다 S−P 틈을 기록과 견준다 */
const FAST = 36, REAL = 10, NEAR = 9, CHORD = [262, 330, 392], waves = [], jong = (n) => (n.charCodeAt(n.length - 1) - 0xac00) % 28 > 0; let cur = null, pts = [], jolt = 0, stamp = null, dragged = 0; const vary = (a = 0.05) => 1 + (Math.random() * 2 - 1) * a;
function thump(a) { const t = audio.now, k = vary(); audio.tone({ freq: 88 * k, slideTo: 38, at: t, dur: 0.42, gain: 0.5 * a, attack: 0.002 }); audio.tone({ freq: 215 * k, slideTo: 84, type: 'triangle', at: t, dur: 0.2, gain: 0.26 * a, attack: 0.002 }); audio.noise({ at: t, dur: 0.09, gain: 0.3 * a, band: 'lowpass', freq: 900 }); audio.noise({ at: t + 0.05, dur: 1.1, gain: 0.16 * a, freq: 190, slideTo: 90, q: 0.6, send: 0.2 }); }
function drum(f, a, pan = 0) { const t = audio.now; audio.tone({ freq: f * vary(0.015), slideTo: f * 0.72, type: 'triangle', at: t, dur: 0.34, gain: 0.2 * a, attack: 0.002, cutoff: 1500, send: 0.18, pan }); audio.noise({ at: t, dur: 0.06, gain: 0.13 * a, freq: 700, q: 0.8, pan }); }
const tick = (pan) => { const t = audio.now; audio.noise({ at: t, dur: 0.04, gain: 0.12, freq: 2100 * vary(), q: 3, pan }); audio.tone({ freq: 1050 * vary(0.03), at: t, dur: 0.05, gain: 0.04, pan }); };
function bell(f, a = 1, at = 0) { const t = audio.now + at; for (const [m, g, d] of [[1, 0.11, 1.5], [2.01, 0.05, 1], [3.02, 0.025, 0.6]]) audio.tone({ freq: f * m, at: t, dur: d, gain: g * a, attack: 0.003, send: 0.45 }); }
function gong(good) { const t = audio.now, k = vary(0.02); for (const [f, g, d] of [[98, 0.2, 3.6], [151, 0.13, 3.2], [207, 0.12, 2.8], [291, 0.08, 2.2], [402, 0.05, 1.6], [563, 0.03, 1.1]]) audio.tone({ freq: f * k * 0.985, slideTo: f * k, at: t, dur: d, gain: g, attack: 0.012, send: 0.5 }); audio.noise({ at: t, dur: 0.5, gain: 0.07, freq: 1500, slideTo: 500, q: 0.6, send: 0.4 }); if (good) [392, 523, 659, 784].forEach((f, i) => bell(f, 0.8, 0.35 + i * 0.13)); }
const panOf = (at) => (M ? clamp((X(at[0]) / M.w) * 2 - 1, -1, 1) * 0.6 : 0);
/** guess면 관측소와 견주는 두드림, 아니면 끌 때 생기는 잔물결 */
function knock(e, a = 1, guess = true) {
  const w = { e: e.slice(), t: 0, a, guess, n: 0 }; waves.push(w); if (waves.length > 6) waves.shift(); jolt = Math.max(jolt, a * 0.6); if (!guess) return drum(120, 0.7, panOf(e)); cur = w; Q.all = false; for (const s of Q.st) { s.g = null; s.v = null; } thump(a); haptic(18); help();
}
function hear(s, i, d) { // 두드린 자리의 큰 흔들림이 관측소에 닿았다
  s.g = d; s.v = Math.abs(d - s.d) <= NEAR ? 0 : d < s.d ? 1 : -1; s.hit = 1; cur.n++; drum(CHORD[i] / 2, 1, panOf(s.at)); if (s.v === 0) { s.ring = d; s.glow = 1; bell(CHORD[i] * 2); haptic(14); }
  if (cur.n === 3) { Q.all = Q.st.every((q) => q.v === 0); if (Q.all) { CHORD.forEach((f, k) => bell(f * 2, 0.9, 0.12 + k * 0.09)); bell(1046, 0.8, 0.42); jolt = 0.5; waves.push({ e: Q.pin.slice(), t: 0, a: 0.9, gold: true, n: 0 }); haptic([20, 40, 20]); } } help();
}
function spread(dt) {
  for (let i = waves.length - 1; i >= 0; i--) { const w = waves[i], a = w.t; w.t += dt * FAST; if (w === cur && Q.phase === 'pick') Q.st.forEach((s, k) => { const d = km(w.e, s.at); if (d / VP > a && d / VP <= w.t) { s.hit = Math.max(s.hit, 0.35); tick(panOf(s.at)); } if (d / VS > a && d / VS <= w.t) hear(s, k, d); }); if (w.t * VS * M.km > Math.max(M.w, M.h) * 1.15 && !(w === cur && w.n < 3)) waves.splice(i, 1); }
}
/** 파동 하나가 지나는 땅. P는 밀고 당기고, S는 옆으로 흔들며 들썩인다 */
function ripple(e, t, amp, gold) {
  const ex = X(e[0]), ey = Y(e[1]), calm = reduced(), rp = VP * t * M.km, rs = VS * t * M.km, far = Math.max(M.w, M.h), fade = (q) => amp * clamp(1.15 - q / far), wp = 15, ws = 24;
  if (!calm && !gold && rs > 6) for (const [q, k] of [[rs, 1], [rs - 20, -0.7]]) { const f = fade(q); if (f <= 0 || q < 12) continue; g.save(); g.beginPath(); g.arc(ex, ey, q + 10, 0, 7); g.arc(ex, ey, q - 10, 0, 7, true); g.clip(); const z = 1 + k * f * 5 / Math.max(q, 40); g.translate(ex, ey); g.scale(z, z); g.translate(-ex, -ey); g.drawImage(base, 0, 0, M.w, M.h); g.restore(); }
  const bin = [[], [], []]; for (const [x, y] of pts) { const dx = x - ex, dy = y - ey, d = Math.hypot(dx, dy) || 1; let u = (d - rp) / wp, v = (d - rs) / ws, ox = 0, oy = 0, h = 0, c = 0; if (u > -2.4 && u < 2.4) { const p = Math.exp(-u * u) * Math.cos(u * 3) * fade(d) * 7; ox += dx / d * p; oy += dy / d * p; h += Math.abs(p) * 0.55; } if (v > -2.8 && v < 2.4) { const p = Math.exp(-v * v * 0.8) * fade(d), z = Math.sin(v * 4.2) * p * 7; ox -= dy / d * z; oy += dx / d * z; h += p * 13; c = 1; } if (h > 0.5) bin[gold ? 2 : c].push(x + ox, y + oy, h); }
  g.lineCap = 'round'; bin.forEach((b, i) => { if (!b.length) return; g.strokeStyle = ['#235a8c', '#b8321f', '#d08a12'][i]; g.lineWidth = i ? 2.6 : 2; g.beginPath(); for (let k = 0; k < b.length; k += 3) { g.moveTo(b[k], b[k + 1]); g.lineTo(b[k], b[k + 1] - b[k + 2]); } g.stroke(); g.fillStyle = ['#8fbbdd', '#f0a58f', '#ffe08a'][i]; g.beginPath(); for (let k = 0; k < b.length; k += 3) g.rect(b[k] - 1.5, b[k + 1] - b[k + 2] - 1.5, 3, 3); g.fill(); }); g.lineCap = 'butt';
  for (const [q, col, dash, lw] of gold ? [[rs, '#e8a51d', [], 3]] : [[rp, '#235a8c', [7, 5], 2], [rs, '#b8321f', [], 3]]) { const f = fade(q); if (f <= 0) continue; g.setLineDash(dash); for (let i = 0; i < 3; i++) if (q - i * 8 > 1) { g.globalAlpha = Math.min(1, f * (0.9 - i * 0.28)); g.strokeStyle = col; g.lineWidth = lw - i * 0.6; g.beginPath(); g.arc(ex, ey, q - i * 8, 0, 7); g.stroke(); } } g.setLineDash([]); g.globalAlpha = 1;
  if (!gold && t * VS * M.km < 60) { const u = clamp(t * VS * M.km / 60); g.globalAlpha = (1 - u) * 0.8 * amp; g.fillStyle = '#fff3c9'; g.beginPath(); g.arc(ex, ey, 8 + 34 * u, 0, 7); g.fill(); g.globalAlpha = 1; }
}
const gapKm = (s) => (s.P !== null && s.S !== null ? (s.S - s.P) * K : null);

/* ---------- 말 ---------- */
const say = (t) => { if ($('#msg').textContent !== t) $('#msg').textContent = t; };
function help() {
  const done = Q.st.filter((s) => gapKm(s) !== null).length, half = Q.st.find((s) => s.P !== null && s.S === null);
  if (Q.phase === 'pick' && !Q.st.some((s) => s.P !== null || s.S !== null)) {
    const ok = Q.st.filter((s) => s.ring !== null), running = cur && cur.n < 3; if (!Q.pin) say(Q.rec < Q.dur ? '어딘가에서 땅이 흔들렸어요. 가까운 관측소부터 차례로 떨려요.' : '어디였을까요? 의심 가는 땅을 두드려 같은 떨림을 만들어 보세요.');
    else if (running) say('빠른 파란 물결이 먼저, 센 빨간 물결이 나중에 닿아요.'); else if (Q.all) say('세 곳의 떨림이 기록과 모두 맞아요. 여기로 발표해 보세요.');
    else if (ok.length === 3) say('세 원이 한곳에서 만나요. 그 자리를 두드려 보세요.'); else if (ok.length === 2) say('두 원이 만나는 곳 가운데 하나예요. 두드려서 가려 보세요.'); else if (ok.length) say(`${ok[0].name}${jong(ok[0].name) ? '이' : '가'} 맞았어요. 진앙은 이 원 위 어딘가예요. 원을 따라 두드려 보세요.`);
    else { const w = Q.st.reduce((a, b) => (Math.abs(a.g - a.d) > Math.abs(b.g - b.d) ? a : b)); say(`${w.name}에 닿은 두 물결의 틈이 기록보다 ${w.v > 0 ? '짧아요. 더 먼' : '길어요. 더 가까운'} 곳이에요.`); }
  } else if (Q.phase === 'pick') {
    if (Q.pin && done === 3) say('세 원이 만나는 곳에 핀이 있나요? 맞다면 발표하세요. 원이 어긋나면 파란 줄과 빨간 줄을 다시 맞춰 보세요.');
    else if (done === 3) say('세 원이 만나는 곳이 진앙이에요. 지도를 눌러 핀을 꽂으세요.');
    else if (half) say(`이제 ${half.name}에서 크게 흔들리기 시작한 곳, S파를 짚으세요.`);
    else if (done) say(`${done === 1 ? '원 위 어딘가에서 일어났어요. 남은 두 장도 짚어 보세요.' : '두 원이 만나는 곳이 둘이에요. 한 장만 더 짚으면 하나로 줄어요.'}`);
    else say('관측소 세 곳에 지진이 적히고 있어요. 용지를 눌러 처음 떨리기 시작한 곳, P파부터 짚어 보세요.');
  }
  $('#hint').textContent = Q.phase === 'pick' ? '연습용으로 만든 지진이에요. P파 초속 6.13km, S파 초속 3.57km로 곧게 간다고 봤어요.' : '파동은 실제보다 10배 빠르게 보여 드려요.';
  $('#b-go').disabled = Q.phase === 'pick' ? !Q.pin : Q.phase === 'wave'; $('#b-go').classList.toggle('is-ready', Q.phase === 'pick' && Q.all);
}

/* ---------- 지도 그리기 ---------- */
const mc = $('#map'), g = mc.getContext('2d'), base = document.createElement('canvas'), bg = base.getContext('2d'); let M = null;
const X = (lon) => M.ox + (lon - 127.8) * M.kx, Y = (lat) => M.oy - (lat - 35.9) * M.ky;
fitCanvas(mc, { ctx: g, onResize: (w, h, d) => {
  const s = Math.min(w / 4.95 / Math.cos(35.9 * R), h / 5.75); M = { w, h, ky: s, kx: s * Math.cos(35.9 * R), ox: w * 0.5, oy: h * 0.5 + (w < 600 ? 8 : 0), km: s / 111.19 };
  base.width = mc.width; base.height = mc.height; bg.setTransform(d, 0, 0, d, 0, 0); pts = []; const q = clamp(w / 44, 8, 12); for (let y = q, k = 0; y < h; y += q * 0.86, k++) for (let x = k % 2 ? q : q / 2; x < w; x += q) if (inSouth(127.8 + (x - M.ox) / M.kx, 35.9 + (M.oy - y) / M.ky)) pts.push([x, y]); drawBase(w, h);
} });
function drawBase(w, h) {
  const c = bg, r = rng(4); c.fillStyle = '#cfdcd3'; c.fillRect(0, 0, w, h);
  const south = new Path2D(), other = new Path2D();
  for (const p of SOUTH) { for (let i = 0; i < p.length; i += 2) south[i ? 'lineTo' : 'moveTo'](X(124.5 + p[i] / 100), Y(32.9 + p[i + 1] / 100)); south.closePath(); }
  for (const p of AROUND) { p.forEach(([x, y], i) => other[i ? 'lineTo' : 'moveTo'](X(x), Y(y))); other.closePath(); }
  c.lineJoin = 'round'; for (const [lw, col] of [[26, '#c4d4cc'], [25, '#cfdcd3'], [17, '#b9ccc5'], [16, '#cbd9d1'], [9, '#aac1ba'], [8, '#c6d5cd']]) { c.strokeStyle = col; c.lineWidth = lw; c.stroke(south); }
  c.fillStyle = '#dfe0cd'; c.fill(other); c.fillStyle = '#f4ecd4'; c.fill(south);
  c.save(); c.clip(south); for (let i = 0; i < w * h / 160; i++) { c.fillStyle = r() < 0.5 ? 'rgba(130,112,70,.10)' : 'rgba(255,255,255,.35)'; c.fillRect(r() * w, r() * h, 1.6, 1.2); } c.restore();
  c.fillStyle = 'rgba(112,92,48,.42)'; for (const [x, y] of pts) c.fillRect(x - 0.9, y - 0.9, 1.8, 1.8); c.strokeStyle = '#3d4d49'; c.lineWidth = 1.1; c.stroke(south);
  c.strokeStyle = 'rgba(61,77,73,.22)'; c.lineWidth = 1; c.font = '13px "Nanum Gothic Coding", monospace'; c.fillStyle = '#51635e'; c.beginPath();
  for (let l = 124; l < 133; l++) { c.moveTo(X(l), 0); c.lineTo(X(l), h); } for (let l = 32; l < 41; l++) { c.moveTo(0, Y(l)); c.lineTo(w, Y(l)); } c.stroke();
  c.textAlign = 'left'; for (let l = 33; l < 39; l++) if (Y(l) > (w < 600 ? 74 : 26) && Y(l) < h - 66) c.fillText(`${l}°`, 6, Y(l) - 5); c.textAlign = 'center'; for (let l = 125; l < 132; l++) if (w >= 600 && X(l) > 40 && X(l) < w - 16) c.fillText(`${l}°`, X(l) + 15, 16);
  const L = 100 * M.km, x = w - 18 - L, y = h - 20; c.strokeStyle = c.fillStyle = '#22302f'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(x, y - 5); c.lineTo(x, y); c.lineTo(x + L, y); c.lineTo(x + L, y - 5); c.stroke(); c.textAlign = 'center'; c.fillText('100km', x + L / 2, y - 8);
}
function drawMap(dt, time) {
  if (!M || !Q) return; const [ex, ey] = [X(Q.e[0]), Y(Q.e[1])], calm = reduced(); g.drawImage(base, 0, 0, M.w, M.h); jolt = Math.max(0, jolt - dt * 1.9); g.save(); if (jolt > 0 && !calm) { g.translate(Math.sin(time * 73) * jolt * jolt * 9, Math.sin(time * 61 + 1) * jolt * jolt * 9); g.drawImage(base, 0, 0, M.w, M.h); }
  for (const w of waves) ripple(w.e, w.t, w.a, w.gold);
  if (Q.phase !== 'pick') { if (VS * Q.wave * M.km < Math.max(M.w, M.h) * 1.2) ripple(Q.e, Q.wave, 1.25); for (const c of Q.towns) { const x = X(c.at[0]), y = Y(c.at[1]), j = c.hit > 0 && !calm ? Math.sin(time * 55) * c.hit * 4 : 0; g.fillStyle = c.seen ? '#b8321f' : '#5d6c66'; g.fillRect(x - 4 + j, y - 4, 8, 8); if (c.hit > 0) { g.globalAlpha = Math.min(1, c.hit * 2.5); label(c.name, x + j, y + 20, '#b8321f', true); g.globalAlpha = 1; } c.hit = Math.max(0, c.hit - dt * 0.7); } }
  for (const s of Q.st) { // 컴퍼스로 그은 원
    const d = gapKm(s), x = X(s.at[0]), y = Y(s.at[1]); const D = d ?? s.ring; s.r = D === null ? 0 : lerp(s.r, D, 1 - Math.exp(-dt * 9)); s.glow = Math.max(0, s.glow - dt * 0.8);
    if (s.r > 1) { const q = s.r * M.km; if (d === null) { g.strokeStyle = 'rgba(232,165,29,.85)'; g.lineWidth = 5 + s.glow * 9; g.beginPath(); g.arc(x, y, q, 0, 7); g.stroke(); } g.strokeStyle = 'rgba(34,48,47,.8)'; g.lineWidth = 1.6; g.beginPath(); g.arc(x, y, q, 0, 7); g.stroke(); g.fillStyle = 'rgba(34,48,47,.035)'; g.fill();
      const a = Math.atan2(M.h * 0.5 - y, M.w * 0.5 - x) + 0.5, lx = x + Math.cos(a) * Math.min(q, 90) * 0.62, ly = y + Math.sin(a) * Math.min(q, 90) * 0.62; g.setLineDash([2, 4]); g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); g.stroke(); g.setLineDash([]); if (Q.phase === 'pick' && s.v === null) label(`${Math.round(D)}km`, lx, ly, '#22302f'); }
  }
  for (const s of Q.st) { const x = X(s.at[0]), y = Y(s.at[1]), j = s.hit > 0 && !reduced() ? Math.sin(time * 60) * s.hit * 3 : 0; if (s.hit > 0) { g.globalAlpha = s.hit * 0.5; g.strokeStyle = '#b8321f'; g.lineWidth = 3; g.beginPath(); g.arc(x, y, 12 + (1 - s.hit) * 26, 0, 7); g.stroke(); g.globalAlpha = 1; } const z = 1 + (calm ? 0 : s.hit * 0.5); g.fillStyle = s.hit > 0.05 ? '#b8321f' : s.v === 0 || s.ring !== null ? '#c07c0c' : '#22302f'; g.beginPath(); g.moveTo(x + j, y - 12 * z); g.lineTo(x + 10 * z + j, y + 7 * z); g.lineTo(x - 10 * z + j, y + 7 * z); g.closePath(); g.fill(); g.strokeStyle = '#fffaf0'; g.lineWidth = 1.4; g.stroke(); label(s.name, x, y + 23, '#22302f', true); if (Q.phase === 'pick' && s.v !== null) label(s.v === 0 ? (s.r > 1 ? `${Math.round(gapKm(s) ?? s.ring)}km 맞아요` : '딱 맞아요') : s.v > 0 ? '더 멀어요' : '더 가까워요', x, y + 41, s.v === 0 ? '#9a5d00' : s.v > 0 ? '#235a8c' : '#b8321f', true); s.hit = Math.max(0, s.hit - dt * 0.8); }
  if (Q.pin) { const x = X(Q.pin[0]), y = Y(Q.pin[1]); g.strokeStyle = '#22302f'; g.lineWidth = 2; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 7, y - 20); g.stroke(); g.fillStyle = '#e8a51d'; g.beginPath(); g.arc(x + 8, y - 25, 8, 0, 7); g.fill(); g.lineWidth = 1.2; g.stroke(); g.fillStyle = '#22302f'; g.beginPath(); g.arc(x, y, 2.2, 0, 7); g.fill(); }
  if (Q.phase !== 'pick') { if (Q.pin) { g.strokeStyle = '#22302f'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(X(Q.pin[0]), Y(Q.pin[1])); g.lineTo(ex, ey); g.stroke(); } star(ex, ey, 12 + (calm ? 0 : Math.abs(Math.sin(time * 3)) * 3)); }
  g.restore(); if (stamp) seal(dt);
}
/** 몇 km 차이인지 도장처럼 찍는다 */
function seal(dt) { stamp.t += dt; const u = clamp(stamp.t / 0.22), z = reduced() ? 1 : lerp(2.6, 1, 1 - (1 - u) ** 3), x = M.w / 2, y = Y(Q.e[1]) < M.h * 0.5 ? M.h * 0.78 : M.h * 0.2; g.save(); g.globalAlpha = u; g.translate(x, y); g.rotate(-0.07); g.scale(z, z); g.fillStyle = 'rgba(248,243,226,.95)'; g.strokeStyle = '#b8321f'; g.lineWidth = 4; g.beginPath(); g.rect(-92, -36, 184, 72); g.fill(); g.stroke(); g.lineWidth = 1.5; g.strokeRect(-85, -29, 170, 58); g.fillStyle = '#b8321f'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '700 34px "Gowun Batang", serif'; g.fillText(`${Q.err < 10 ? Q.err.toFixed(1) : Math.round(Q.err)}km 차이`, 0, 2, 160); g.restore(); }
function label(t, x, y, col, bold) { g.font = `${bold ? 700 : 400} 14px "Gowun Batang", serif`; g.textAlign = 'center'; g.lineWidth = 4; g.strokeStyle = 'rgba(248,243,226,.92)'; g.lineJoin = 'round'; g.strokeText(t, x, y); g.fillStyle = col; g.fillText(t, x, y); }
function star(x, y, r) { g.fillStyle = '#b8321f'; g.strokeStyle = '#fffaf0'; g.lineWidth = 1.5; g.beginPath(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 - Math.PI / 2, q = i % 2 ? r * 0.44 : r; g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } g.closePath(); g.fill(); g.stroke(); }

/* ---------- 기록 용지 ---------- */
const strips = [0, 1, 2].map((i) => {
  const c = document.createElement('canvas'); c.tabIndex = 0; c.setAttribute('role', 'slider'); c.dataset.i = i; $('#strips').append(c); const x = c.getContext('2d'), s = { c, x, w: 1, h: 1, drag: null, img: document.createElement('canvas'), d: 1 };
  const v = fitCanvas(c, { ctx: x, onResize: (w, h, d) => { Object.assign(s, { w, h, d }); if (Q) sizeStrip(i); } }); s.v = v;
  c.addEventListener('pointerdown', (e) => { if (Q.phase !== 'pick') return; audio.ensure(); try { c.setPointerCapture(e.pointerId); } catch { /* 끝난 포인터 */ } const st = Q.st[i], t = timeAt(s, pointIn(c, e).x); if (t > Q.rec) { Q.rec = Q.dur; } st.act = st.P === null ? 'P' : st.S === null ? 'S' : Math.abs(t - st.P) < Math.abs(t - st.S) ? 'P' : 'S'; s.drag = e.pointerId; put(i, t); haptic(6); });
  c.addEventListener('pointermove', (e) => { if (s.drag === e.pointerId) put(i, timeAt(s, pointIn(c, e).x)); });
  const up = (e) => { if (s.drag !== e.pointerId) return; s.drag = null; const st = Q.st[i]; if (st.P !== null && st.S !== null && st.P > st.S) [st.P, st.S] = [st.S, st.P]; audio.noise({ dur: 0.05, gain: 0.12, freq: 2600, q: 2 }); if (gapKm(st) !== null) audio.noise({ dur: 0.45, gain: 0.05, freq: 3800, q: 1.2, slideTo: 2200 }); help(); paint(); };
  c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up);
  c.addEventListener('keydown', (e) => { if (Q.phase !== 'pick') return; const st = Q.st[i], d = { ArrowLeft: -1, ArrowRight: 1, ArrowDown: -1, ArrowUp: 1 }[e.key], k = e.key.toLowerCase(); if (k === 'p' || k === 's') { st.act = k.toUpperCase(); if (st[st.act] === null) put(i, k === 'p' ? 3 : (st.P ?? 3) + 5); } else if (d) { e.preventDefault(); Q.rec = Q.dur; put(i, (st[st.act] ?? 3) + d * (e.shiftKey ? 1 : 0.1)); } help(); });
  return s;
});
const PAD = 8, timeAt = (s, x) => clamp((x - PAD) / (s.w - PAD * 2)) * Q.dur, xAt = (s, t) => PAD + t / Q.dur * (s.w - PAD * 2);
function put(i, t) { const st = Q.st[i]; st[st.act] = clamp(t, 0, Q.dur); help(); paint(); }
function paint() { Q.st.forEach((s, i) => { const d = gapKm(s), c = strips[i].c; c.setAttribute('aria-label', `${s.name} 관측소 기록. P 키로 P파 줄, S 키로 S파 줄을 고르고 화살표로 옮겨요.`); c.setAttribute('aria-valuemin', 0); c.setAttribute('aria-valuemax', Math.round(Q.dur)); c.setAttribute('aria-valuenow', (s[s.act] ?? 0).toFixed(1)); c.setAttribute('aria-valuetext', d === null ? '아직 다 짚지 않음' : `S-P ${(s.S - s.P).toFixed(1)}초, ${Math.round(d)}km`); }); }
const sizeStrips = () => strips.forEach((_, i) => sizeStrip(i));
/** 종이와 잉크 선을 미리 그려 둔다. 기록 중에는 왼쪽부터 드러낸다. */
function sizeStrip(i) {
  const s = strips[i], { img, w, h, d } = s; img.width = Math.round(w * d); img.height = Math.round(h * d); s.ink = s.ink || document.createElement('canvas'); s.ink.width = img.width; s.ink.height = img.height;
  const c = img.getContext('2d'); c.setTransform(d, 0, 0, d, 0, 0); c.fillStyle = '#f8f2de'; c.fillRect(0, 0, w, h); c.lineWidth = 1; for (let t = 0; t <= Q.dur; t++) { const x = xAt(s, t); c.strokeStyle = t % 10 ? 'rgba(120,150,120,.16)' : 'rgba(110,142,112,.55)'; if (t % 5 && w < 500) continue; c.beginPath(); c.moveTo(x, 0); c.lineTo(x, h); c.stroke(); } c.strokeStyle = 'rgba(120,150,120,.2)'; for (let k = 1; k < 8; k++) { c.beginPath(); c.moveTo(0, h * k / 8); c.lineTo(w, h * k / 8); c.stroke(); }
  c.fillStyle = '#546b58'; c.font = '13px "Nanum Gothic Coding", monospace'; c.textAlign = 'left'; for (let t = 10; t < Q.dur - 2; t += 10) c.fillText(`${t}초`, xAt(s, t) + 3, h - 5);
  const k = s.ink.getContext('2d'); k.setTransform(d, 0, 0, d, 0, 0); k.clearRect(0, 0, w, h); wave(k, i, 0, Q.dur, PAD, w - PAD, h * 0.53, h * 0.4, 1);
}
function wave(c, i, t0, t1, x0, x1, y0, a, lw) { const y = Q.st[i].y; c.strokeStyle = '#1e2f4d'; c.lineWidth = lw; c.lineJoin = 'round'; c.beginPath(); for (let k = Math.max(0, Math.floor(t0 * HZ)); k <= Math.min(y.length - 1, t1 * HZ); k++) c.lineTo(x0 + (k / HZ - t0) / (t1 - t0) * (x1 - x0), y0 - y[k] * a); c.stroke(); }
function drawStrip(i) {
  const s = strips[i], c = s.x, st = Q.st[i], { w, h, d } = s; if (!s.ink) return; c.drawImage(s.img, 0, 0, w, h);
  const hx = xAt(s, Q.rec), px = Math.max(1, Math.round(hx * d)); c.drawImage(s.ink, 0, 0, Math.min(px, s.ink.width), s.ink.height, 0, 0, Math.min(px, s.ink.width) / d, h);
  const narrow = w < 500, name = st.name; c.font = `700 ${narrow ? 15 : 18}px "Gowun Batang", serif`; c.textAlign = 'left'; c.fillStyle = 'rgba(248,242,222,.88)'; c.fillRect(6, 4, c.measureText(name).width + 8, narrow ? 20 : 25); c.fillStyle = '#22302f'; c.fillText(name, 10, narrow ? 20 : 24);
  if (Q.rec < Q.dur) { const v = st.y[Math.min(st.y.length - 1, Math.floor(Q.rec * HZ))] || 0, y = h * 0.53 - v * h * 0.4; c.strokeStyle = '#7b2a1c'; c.lineWidth = 2.5; c.beginPath(); c.moveTo(hx, y); c.lineTo(hx + 26, h * 0.53 - v * h * 0.2 - 4); c.lineTo(hx + 60, h * 0.53); c.stroke(); c.fillStyle = '#1e2f4d'; c.beginPath(); c.arc(hx, y, 3, 0, 7); c.fill(); }
  if (Q.phase === 'pick' && st.g !== null && st.P === null) { const a = xAt(s, st.tp), b = xAt(s, Math.min(Q.dur, st.tp + st.g / K)), ok = st.v === 0; c.fillStyle = ok ? 'rgba(232,165,29,.38)' : 'rgba(35,90,140,.15)'; c.fillRect(a, 0, b - a, h); c.fillStyle = '#235a8c'; c.fillRect(a - 1, 0, 2.5, h); c.fillStyle = '#b8321f'; c.fillRect(b - 1.5, 0, 3.5, h); const m = xAt(s, st.ts); if (!ok) { c.strokeStyle = '#b8321f'; c.lineWidth = 2; const k = m > b ? 1 : -1; if (Math.abs(m - b) > 12) { c.beginPath(); c.moveTo(b + k * 5, h / 2); c.lineTo(m - k * 2, h / 2); c.lineTo(m - k * 8, h / 2 - 5); c.moveTo(m - k * 2, h / 2); c.lineTo(m - k * 8, h / 2 + 5); c.stroke(); } } }
  if (Q.phase === 'pick' && Q.rec >= Q.dur && Q.again > 0 && Q.again < Q.dur) { const x = xAt(s, Q.again); c.fillStyle = 'rgba(184,50,31,.5)'; c.fillRect(x - 1, 0, 2, h); }
  const gap = gapKm(st); if (gap !== null) { const a = xAt(s, st.P), b = xAt(s, st.S); c.fillStyle = 'rgba(232,165,29,.2)'; c.fillRect(a, 0, b - a, h); const t = `${Math.abs(st.S - st.P).toFixed(1)}초 → ${Math.round(Math.abs(gap))}km`; c.font = `700 ${narrow ? 13 : 16}px "Nanum Gothic Coding", monospace`; c.textAlign = 'right'; const tw = c.measureText(t).width; const hi = Math.max(a, b), rx = hi > w - tw - 34 && hi - 18 - tw > 60 ? hi - 18 : w - 10; c.fillStyle = 'rgba(248,242,222,.92)'; c.fillRect(rx - tw - 6, 4, tw + 12, narrow ? 20 : 24); c.fillStyle = '#22302f'; c.fillText(t, rx, narrow ? 18 : 22); }
  for (const k of ['P', 'S']) if (st[k] !== null) { const x = xAt(s, st[k]), col = k === 'P' ? '#235a8c' : '#b8321f'; c.strokeStyle = col; c.lineWidth = 2; c.beginPath(); c.moveTo(x, 0); c.lineTo(x, h); c.stroke(); c.fillStyle = col; const fw = 20, fx = k === 'P' ? x - fw : x; c.fillRect(fx, h - 40, fw, 20); c.fillStyle = '#fff'; c.font = '700 14px "Nanum Gothic Coding", monospace'; c.textAlign = 'center'; c.fillText(k, fx + fw / 2, h - 25); }
  if (Q.phase !== 'pick') for (const [k, t] of [['P', st.tp], ['S', st.ts]]) { const x = xAt(s, t); c.strokeStyle = k === 'P' ? '#235a8c' : '#b8321f'; c.setLineDash([3, 4]); c.lineWidth = 1.5; c.beginPath(); c.moveTo(x, 0); c.lineTo(x, h); c.stroke(); c.setLineDash([]); }
  if (s.drag !== null || document.activeElement === s.c && st[st.act] !== null && Q.phase === 'pick' && s.c.matches(':focus-visible')) loupe(s, i, st[st.act]);
}
function loupe(s, i, t) { const { x: c, w, h } = s, rad = Math.min(h * 0.46, 62), W = Math.min(w * 0.42, 240), left = xAt(s, t) > w / 2, x0 = left ? 6 : w - W - 6, y0 = h / 2 - rad; c.save(); c.fillStyle = '#fffdf4'; c.strokeStyle = '#22302f'; c.lineWidth = 2; c.beginPath(); c.roundRect(x0, y0, W, rad * 2, 5); c.fill(); c.stroke(); c.clip(); const y = Q.st[i].y, a = Math.max(0, Math.floor((t - 1.5) * HZ)), b = Math.min(y.length, (t + 1.5) * HZ); let m = 0.05; for (let k = a; k < b; k++) m = Math.max(m, Math.abs(y[k])); wave(c, i, t - 1.5, t + 1.5, x0, x0 + W, h / 2, rad * 0.8 / m, 1.6); c.strokeStyle = Q.st[i].act === 'P' ? '#235a8c' : '#b8321f'; c.beginPath(); c.moveTo(x0 + W / 2, y0); c.lineTo(x0 + W / 2, y0 + rad * 2); c.stroke(); c.restore(); }

/* ---------- 핀과 발표 ---------- */
let mapDrag = false, last = null; const lonlat = (p) => [127.8 + (p.x - M.ox) / M.kx, 35.9 + (M.oy - p.y) / M.ky];
mc.addEventListener('pointerdown', (e) => { if (Q.phase !== 'pick') return; audio.ensure(); mapDrag = true; try { mc.setPointerCapture(e.pointerId); } catch { /* 끝난 포인터 */ } Q.pin = lonlat(pointIn(mc, e)); dragged = 0; last = pointIn(mc, e); knock(Q.pin); });
mc.addEventListener('pointermove', (e) => { if (!mapDrag || Q.phase !== 'pick') return; const p = pointIn(mc, e); Q.pin = lonlat(p); if (Math.hypot(p.x - last.x, p.y - last.y) > 30) { last = p; dragged = 1; knock(Q.pin, 0.42, false); } });
for (const t of ['pointerup', 'pointercancel']) mc.addEventListener(t, () => { if (mapDrag && dragged && Q.phase === 'pick') knock(Q.pin); mapDrag = false; });
mc.addEventListener('keydown', (e) => { const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key]; if (!d || Q.phase !== 'pick') return; e.preventDefault(); const k = e.shiftKey ? 0.1 : 0.01; Q.pin = Q.pin || [127.8, 35.9]; Q.pin = [Q.pin[0] + d[0] * k, Q.pin[1] + d[1] * k]; clearTimeout(mc.settle); mc.settle = setTimeout(() => { if (Q.phase === 'pick') knock(Q.pin, 0.8); }, 350); help(); });
function announce() {
  Q.err = km(Q.pin, Q.e); Q.phase = 'wave'; Q.wave = 0; Q.rec = Q.dur; game.errs.push(Q.err); waves.length = 0; cur = null; jolt = 1; thump(1.2); audio.noise({ dur: 3.2, gain: 0.4, band: 'lowpass', freq: 160, slideTo: 60 }); audio.noise({ dur: 2.6, gain: 0.16, freq: 240, slideTo: 110, q: 0.7, send: 0.3 }); audio.tone({ freq: 70, slideTo: 34, dur: 1.8, gain: 0.22 }); haptic([30, 40, 60]); help(); $('#b-go').textContent = game.n === 4 ? '결과 보기' : '다음 지진';
}
function endWave() { Q.phase = 'done'; stamp = { t: 0 }; jolt = 0.7; gong(Q.err < 10); haptic(40); if (Q.err < 10) [0, 1, 2].forEach((i) => setTimeout(() => { if (Q.phase === 'done') waves.push({ e: Q.e.slice(), t: 0, a: 1, gold: true, n: 0 }); }, 350 + i * 420)); const e = Q.err < 10 ? Q.err.toFixed(1) : Math.round(Q.err); say(Q.note ? `${e}km 차이예요. ${Q.note}` : `진앙과 ${e}km 차이예요. ${Q.err < 6 ? '세 원이 거의 한 점에서 만났네요.' : Q.st.some((s) => s.P !== null) ? '점선이 실제 도착 시각이에요. 어느 줄이 어긋났는지 비교해 보세요.' : Q.err < 15 ? '원이 만나는 곳을 조금만 더 좁혀 보세요.' : '세 관측소가 모두 맞는 곳을 찾으면 훨씬 가까워져요.'}`); help(); }
$('#b-go').onclick = () => { audio.ensure(); if (Q.phase === 'pick') announce(); else if (Q.phase === 'done') { if (++game.n < 5) newQuake(); else report(); } };
function report() {
  const avg = game.errs.reduce((a, b) => a + b, 0) / 5; $('#list').innerHTML = game.errs.map((e, i) => `<li><span>${i + 1}번째 지진${i === 4 ? ' (경주)' : ''}</span><b>${e.toFixed(1)}km</b></li>`).join(''); const old = window.WonderLab?.load?.()?.['quake-waves']?.best?.km, better = !(old <= avg);
  $('#sum').textContent = `평균 ${avg.toFixed(1)}km 차이${Number.isFinite(old) ? (better ? `, 지금까지 가장 정확해요.` : `. 가장 정확했을 때는 ${old.toFixed(1)}km였어요.`) : '로 진앙을 찾았어요.'}`; gong(avg < 10); window.WonderLab?.record({ km: +avg.toFixed(1) }, (p, q) => !Number.isFinite(p.km) || q.km < p.km); $('#report').hidden = false; $('#b-again').focus();
}
$('#b-again').onclick = () => { $('#report').hidden = true; game = { errs: [], n: 0, seed: (game.seed * 31 + 17) >>> 0 }; newQuake(); };
$('#b-share').onclick = () => window.WonderLab?.share({ title: '진앙을 찾아서', text: `지진 기록만 보고 진앙을 평균 ${(game.errs.reduce((a, b) => a + b, 0) / 5).toFixed(1)}km 차이로 찾았어요.` });
audio.bindMute($('#b-mute'));

/* ---------- 매 프레임 ---------- */
loop({ render(_, dt, time) {
  if (!Q) return;
  if (Q.rec < Q.dur) { const a = Q.rec; Q.rec = Math.min(Q.dur, a + dt * 9); Q.st.forEach((s, i) => { for (const [t, v] of [[s.tp, 0.35], [s.ts, 1]]) if (t > a && t <= Q.rec) { s.hit = v; if (v < 1) tick(panOf(s.at)); else { drum(CHORD[i] / 2, 1.1, panOf(s.at)); jolt = Math.max(jolt, 0.35); } } }); if (Q.rec >= Q.dur) help(); }
  else if (Q.phase === 'pick' && !(cur && cur.n < 3) && !Q.st.some((s) => s.P !== null) && !reduced()) { const a = Q.again; Q.again += dt * 9; if (Q.again > Q.dur + 14) Q.again = 0; for (const s of Q.st) for (const [t, v] of [[s.tp, 0.3], [s.ts, 0.8]]) if (t > a && t <= Q.again) s.hit = Math.max(s.hit, v); } else Q.again = 0;
  if (M) spread(dt);
  if (Q.phase === 'wave') {
    const a = Q.wave; Q.wave += dt * REAL; for (const c of Q.towns) { const t = c.d / VS; if (t > a && t <= Q.wave) { c.hit = 1; c.seen = 1; drum([392, 330, 294, 262, 220, 196, 165, 147][Math.min(7, Math.floor(c.d / 50))] / 2, 0.8, panOf(c.at)); } } const far = Q.st[2]; for (const s of Q.st) for (const [v, k] of [[VP, 0.4], [VS, 1]]) { const t = s.d / v; if (t > a && t <= Q.wave) { s.hit = k; if (k < 1) tick(panOf(s.at)); else { drum(CHORD[Q.st.indexOf(s)] / 2, 1.3, panOf(s.at)); jolt = Math.max(jolt, 0.45); haptic(20); } } }
    const left = far.d / VS - Q.wave, first = Q.st[0].d / VP; if (Q.wave < first) say('실제 진앙에서 파동이 퍼져요. 파란 점선이 P파, 빨간 선이 S파예요.'); else say(`${Q.st[0].name}${jong(Q.st[0].name) ? '이' : '가'} P파를 잡았어요. ${far.name}에 큰 흔들림이 닿기까지 ${Math.max(0, left).toFixed(0)}초. 지진조기경보는 이 틈을 써요.`);
    if (left < -1.5) endWave();
  }
  drawMap(dt, time); for (let i = 0; i < 3; i++) drawStrip(i);
} });
newQuake();
document.fonts?.ready.then(() => { if (M) drawBase(M.w, M.h); if (Q) sizeStrips(); });
window.__lab = { get Q() { return Q; }, get game() { return game; }, K, km, X, Y, strips, xAt, get M() { return M; }, waves, get cur() { return cur; }, knock };
