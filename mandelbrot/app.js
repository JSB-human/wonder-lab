import { $, $$, clamp, lerp, damp, loop, fitCanvas, audio, reduced, haptic, savePNG } from '../lib/kit.js';
import { makeGpu } from './gpu.js';
if (matchMedia('(pointer: coarse)').matches) document.querySelector('#hint').textContent = '두 손가락으로 벌려 내려가 보세요. 꾹 누르면 그곳으로 빨려 들어가요.';

/* ---------- 큰 수: 소수점 아래 160비트 정수 ---------- */
const P = 160n, K = 2 ** 160, fx = (d) => BigInt(Math.round(d * K)), num = (v) => Number(v) / K;
const parse = (s) => { const m = String(s).match(/^(-?)(\d+)(?:\.(\d{1,60}))?$/); if (!m) return null; const v = (BigInt(m[2] + (m[3] || '')) << P) / 10n ** BigInt((m[3] || '').length); return m[1] ? -v : v; };
const text = (v, d) => { const n = v < 0n; if (n) v = -v; const q = ((v * 10n ** BigInt(d) + (1n << (P - 1n))) >> P).toString().padStart(d + 1, '0'); return `${n ? '-' : ''}${q.slice(0, -d)}.${q.slice(-d)}`; };

const cv = $('#gl'), small = matchMedia('(max-width: 860px), (pointer: coarse)').matches; let gpu = null; try { gpu = makeGpu(cv); } catch (e) { console.warn(e); } if (!gpu) WonderLab.toast('이 기기에서는 32비트 WebGL2를 쓸 수 없어 그림을 그리지 못해요.', 8000);
const FULL = 3.2, MIN = 3.2e-28, JMIN = 3.2e-5; // 전체 그림의 폭, 가장 깊은 폭
const v = { cx: fx(-.62), cy: 0n, s: FULL, W: 1, H: 1, dpr: 1 }, S = { target: null, vel: 0, at: null, pan: [0, 0], fly: null, julia: null, back: null, look: 0, t: 0, still: 0, hold: null };
const LOOKS = [['자개', 'nacre'], ['심해', 'deep'], ['산호', 'coral'], ['먹', 'ink']];
// s: 도착했을 때 화면 폭. 해마·코끼리·소용돌이 끝에는 꼬마 만델브로트가 있다
const SPOTS = [
  ['해마 계곡', '-0.74364388703715887077806454349364257504760996', '0.13182590420531229282109735487476726526298859', 2.6e-15],
  ['코끼리 계곡', '0.29265675603188516943132762543645759283460206', '0.01507836462381454708011561690443197598326478', 1.3e-8],
  ['세 갈래 소용돌이', '-0.08838119296353898423207125022016524774169668', '0.65457370188804168932856869797421599817922934', 9e-11],
  ['끝없는 나선', '-0.7766105925997018565640395025529947493281703214', '0.1346089616750281660567372702330578095411874962', 3.2e-28],
  ['번개 나무', '-0.1010963638456221610257854457386225654638054428', '0.9562865108091415007710960577299774358098333365', 3.2e-28]
];
const fullS = () => FULL * Math.max(1, Math.min(1.45, .82 * v.W / v.H * 1.0)); // 화면 폭 기준

function resize() { v.W = innerWidth; v.H = innerHeight; v.dpr = Math.min(devicePixelRatio || 1, 2); cv.width = Math.round(v.W * v.dpr); cv.height = Math.round(v.H * v.dpr); S.still = 0; wake(); }
addEventListener('resize', resize); const used = () => document.body.classList.add('used'); for (const e of ['pointerdown', 'wheel', 'keydown']) cv.addEventListener(e, used, { once: true }); const gc = $('#gauge').getContext('2d'); fitCanvas($('#gauge'), { ctx: gc });

/* ---------- 기준 궤도(워커) ---------- */
let ref = null, orb = null, asked = null, rid = 0; const worker = new Worker(new URL('orbit.js', import.meta.url));
worker.onmessage = ({ data }) => { if (!asked || data.id !== asked.id) return; ref = { ...asked, len: data.len }; asked = null; orb = data.out; gpu?.orbit(data.out); for (const j of [job]) if (j) dropJob(); };
const ask = (cx, cy, n, tag) => { if (asked && asked.tag === tag && Math.abs(num(asked.cx - cx)) < v.s * 40) return; asked = { id: ++rid, cx, cy, n, tag }; worker.postMessage({ id: rid, cx, cy, n }); };
const limit = (s) => { const L = Math.max(0, Math.log10(FULL / s)); return Math.round(420 + 85 * L ** 1.55); };

/* ---------- 그림 작업: 여러 프레임에 나눠 계산하고, 다 되면 바꿔 끼운다 ---------- */
let job = null, A = null, B = null, mix = 1, CH = small ? 60 : 200, q = small ? .4 : .55, slow = 0, last = performance.now(), dirty = 1; const wake = () => { dirty = 1; S.still = 0; };
const dropJob = () => { gpu.free(job.buf); job = null; };
function start(moving) {
  const jm = !!S.julia, tag = jm ? `j${S.julia.k}` : 'm', cx = jm ? S.julia.cx : v.cx, cy = jm ? S.julia.cy : v.cy, L = limit(v.s);
  const off = ref && ref.tag === tag ? [num(cx - ref.cx), num(cy - ref.cy)] : null; if (!off || (!jm && Math.hypot(...off) > v.s * 300)) { ask(cx, cy, Math.min(90000, L * 6), tag); return; } if (!jm && (Math.hypot(...off) > v.s * 25 || ref.n < L * 2) && ref.len > ref.n - 2) ask(cx, cy, Math.min(90000, L * 6), tag);
  const grow = S.vel < -.05 || (S.fly && S.fly.up) ? 1.5 : 1.06, sc = moving ? v.s * grow : v.s, max = small ? 1.1e6 : 2.6e6; let k = moving ? q * v.dpr * (small ? .8 : 1) : v.dpr * (v.dpr > 1.5 ? 1 : 1.5); k = Math.min(k, Math.sqrt(max / (v.W * v.H * (moving ? grow * grow : 1)))); const w = Math.max(64, Math.round(v.W * k * (moving ? grow : 1) / 64) * 64), h = Math.max(64, Math.round(w * v.H / v.W)), px = sc / w;
  job = { w, h, px, cx: v.cx, cy: v.cy, off: jm ? [num(v.cx), num(v.cy)] : off, c: [num(v.cx), num(v.cy)], len: ref.len, max: L, n: 0, moving, julia: jm, tag, t: performance.now(), full: !moving }; gpu.begin(job);
}
function work(dt) {
  if (!gpu) return; const moving = S.still < .12; const now = performance.now(); if (gpu.busy()) { // 앞서 맡긴 계산이 아직이면 기다리고, 다음 몫을 줄인다
    if (!slow++) CH = Math.max(12, CH * .7); return; } if (!slow && dt < .024) CH = Math.min(1600, CH * 1.1); slow = 0;
  if (job && job.full && moving) dropJob(); if (!job && dirty) start(moving);
  if (job && !(job.done)) { const px = job.w * job.h / 1e6, ch = Math.round(clamp(CH / px, 4, 1400)); gpu.step(job, ch); job.n += ch; if (job.n >= job.max) { const ms = now - job.t; if (job.moving) { q = clamp(q * (ms > 170 ? .88 : ms < 80 ? 1.06 : 1), .25, .9); } if (B && B !== A) gpu.free(B.buf); B = A; A = job; mix = B ? 0 : 1; job = null; if (A.full && !moving) dirty = 0; } }
  else if (!job && A && A.full && !dirty && A.max < limit(v.s) * 6 && A.tag === ref?.tag) { if (A.n >= A.max) A.max = Math.min(limit(v.s) * 6, A.max * 2); gpu.step(A, Math.round(clamp(CH / (A.w * A.h / 1e6), 12, 1400))); A.n += Math.round(clamp(CH / (A.w * A.h / 1e6), 12, 1400)); } // 멈춰 있으면 경계를 네 배까지 더 파고든다
}
const place = (j) => { const k = v.s / cv.width / j.px; return [num(v.cx - j.cx) / j.px, num(v.cy - j.cy) / j.px, k]; };

/* ---------- 움직이기 ---------- */
const lim = () => (S.julia ? JMIN : MIN); function zoomAt(x, y, f) { const n = clamp(v.s * f, lim(), 4.6 * fullS() / FULL), k = (v.s - n) / v.W; if (n === v.s) { if (f < 1 && !S.told) { S.told = 1; WonderLab.toast(S.julia ? '줄리아 집합은 십만 배까지만 내려갈 수 있어요.' : '여기가 바닥이에요. 무늬는 더 이어지지만, 이 프로그램의 계산이 여기까지예요.', 4200); } S.target = null; S.hold = null; return; } S.told = 0; v.cx += fx((x - v.W / 2) * k); v.cy -= fx((y - v.H / 2) * k); v.s = n; wake(); }
function panBy(dx, dy) { v.cx -= fx(dx * v.s / v.W); v.cy += fx(dy * v.s / v.W); const m = fx(2.6); v.cx = v.cx > m ? m : v.cx < -m ? -m : v.cx; v.cy = v.cy > m ? m : v.cy < -m ? -m : v.cy; wake(); }
const stopAll = () => { S.fly = null; S.target = null; S.hold = null; $$('#spots .k-btn').forEach((b) => b.setAttribute('aria-pressed', 'false')); };
cv.addEventListener('wheel', (e) => { e.preventDefault(); audio.ensure(); stopFly(); S.at = [e.clientX, e.clientY]; const d = clamp(e.deltaY * (e.deltaMode ? 30 : 1), -240, 240) * .003; S.target = clamp((S.target ?? Math.log(v.s)) + d, Math.log(lim()) - .01, Math.log(4.6 * fullS() / FULL)); }, { passive: false });
const stopFly = () => { if (S.fly) stopAll(); }, ptr = new Map(); let moved = 0, downT = 0;
/* 그 자리의 셈 횟수. 안쪽이면 -1. 얕은 곳은 그대로, 깊은 곳은 기준 궤도와의 차이로 센다 */
function esc(X, Y, max) {
  const cx = num(X), cy = num(Y); if (S.julia || v.s > 1e-12 || !ref || !orb || ref.tag !== 'm') { let x = S.julia ? cx : 0, y = S.julia ? cy : 0, n = 0; const a = S.julia ? num(S.julia.cx) : cx, b = S.julia ? num(S.julia.cy) : cy; for (; n < max; n++) { const t = x * x - y * y + a; y = 2 * x * y + b; x = t; if (x * x + y * y > 1e3) return n; } return -1; }
  const a = num(X - ref.cx), b = num(Y - ref.cy); let dx = 0, dy = 0, k = 0; for (let n = 0; n < max; n++) { const rx = k ? orb[k * 2] : 0, ry = k ? orb[k * 2 + 1] : 0, px = 2 * rx + dx, py = 2 * ry + dy, t = px * dx - py * dy + a; dy = px * dy + py * dx + b; dx = t; k++; const zx = orb[k * 2] + dx, zy = orb[k * 2 + 1] + dy, r = zx * zx + zy * zy; if (r > 1e3) return n; if (k >= ref.len - 1 || r < dx * dx + dy * dy) { dx = zx; dy = zy; k = 0; } } return -1;
}
const world = (x, y) => [v.cx + fx((x - v.W / 2) * v.s / v.W), v.cy - fx((y - v.H / 2) * v.s / v.W)];
/* 누르고 있는 동안: 손끝 가까이에서 무늬가 가장 촘촘한 곳을 찾아 그리로 내려간다 */
function dive(dt) {
  const [hx, hy] = S.hold; if (!S.aim) { S.aim = world(hx, hy); S.aimT = 0; } if ((S.aimT -= dt) <= 0) { S.aimT = .13; const max = Math.round(limit(v.s) * 1.3), m = v.s < 1e-14 ? 9 : 16; const good = (n) => (n < 0 ? -1 : n > max * .5 ? max - n : n); let best = good(esc(...S.aim, max)); const wide = best < 0 || S.flat ? .5 : .15; let lo = best, hi = best; for (let i = 0; i < m; i++) { const a = Math.random() * 6.283, d = Math.sqrt(Math.random()) * v.s * wide, o = i % 4 ? S.aim : world(hx, hy), p = [o[0] + fx(Math.cos(a) * d), o[1] + fx(Math.sin(a) * d)], n = good(esc(...p, max)); lo = Math.min(lo, n); hi = Math.max(hi, n); if (n > best) { best = n; S.aim = p; } } S.flat = lo >= 0 && hi - lo < (S.flat ? 9 : 4); S.lost = best < 0 || S.flat; }
  const k = v.W / v.s, ax = v.W / 2 + num(S.aim[0] - v.cx) * k, ay = v.H / 2 - num(S.aim[1] - v.cy) * k, g = 1 - Math.exp(-dt * 1.7); S.hv = damp(S.hv || 0, S.lost ? .25 : reduced() ? 1.1 : 2.5, S.lost ? 6 : 1.6, dt); panBy((hx - ax) * g, (hy - ay) * g); zoomAt(ax + (hx - ax) * g, ay + (hy - ay) * g, Math.exp(-S.hv * dt));
}
/* ---------- 소리 ---------- */
// 셈 횟수가 음 높이다. 경계에 가까울수록 높고, 안쪽은 낮게 둥 울린다
const FIVE = [0, 2, 4, 7, 9], tone5 = (n) => 196 * 2 ** ((FIVE[((n % 5) + 5) % 5] + 12 * Math.floor(n / 5)) / 12); let noteT = 0, lastN = -9;
function touchNote(x, y, g = 1) { if (!audio.ctx) return; const n = esc(...world(x, y), Math.round(limit(v.s))), pan = clamp(x / v.W * 2 - 1, -.8, .8); if (n < 0) { audio.tone({ freq: 98, slideTo: 62, dur: .28, gain: .24 * g, pan, send: .3 }); lastN = -1; return; } const k = clamp(Math.round(Math.log2(1 + n) * 2.6 - 3), 0, 17); lastN = k; const f = tone5(k); audio.tone({ freq: f, dur: .9, gain: .13 * g, attack: .003, pan, send: .6 }); audio.tone({ freq: f * 3, dur: .16, gain: .035 * g, attack: .002, pan, send: .4 }); }
// 내려갈수록 끝없이 낮아지는 것처럼 들리는 소리: 한 옥타브씩 떨어진 여섯 음이 번갈아 사라지고 나타난다
let hum = null; function humOn() { if (hum || !audio.ctx) return; const c = audio.ctx, out = c.createGain(), lp = c.createBiquadFilter(), o = []; out.gain.value = 0; lp.type = 'lowpass'; lp.frequency.value = 900; for (let i = 0; i < 6; i++) { const s = c.createOscillator(), g = c.createGain(); s.type = 'triangle'; g.gain.value = 0; s.connect(g).connect(lp); s.start(); o.push([s, g]); } lp.connect(out).connect(audio.master); if (audio.wet) out.connect(audio.wet); audio.noise({ dur: .01, gain: .0002 }); const n = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); n.buffer = audio._noise; n.loop = true; f.type = 'bandpass'; f.Q.value = .8; g.gain.value = 0; n.connect(f).connect(g).connect(audio.master); n.start(); hum = { o, out, f, g }; }
function humTick() { if (!hum) return; const t = audio.now, k = clamp(Math.abs(S.vel) / 2.3), L = Math.log2(FULL / v.s) * .12; hum.o.forEach(([s, g], i) => { const p = ((i - L) % 6 + 6) % 6; s.frequency.setTargetAtTime(55 * 2 ** p, t, .015); g.gain.setTargetAtTime(Math.sin(Math.PI * p / 6) ** 2 * .3 / (1 + p * .5), t, .03); }); hum.out.gain.setTargetAtTime(k * .42, t, .09); hum.f.frequency.setTargetAtTime(240 + 1900 * k, t, .1); hum.g.gain.setTargetAtTime(k * k * .2, t, .1); }
const ring = [0, 0, 9, 0]; let rush = 0, flow = 0; const RC = [0, 0]; const ripple = (x, y, k = 1) => { ring[0] = x * v.dpr; ring[1] = cv.height - y * v.dpr; ring[2] = 0; ring[3] = reduced() ? k * .3 : k; };
cv.addEventListener('pointerdown', (e) => { audio.ensure(); humOn(); if (!ptr.size) { ripple(e.clientX, e.clientY); touchNote(e.clientX, e.clientY); haptic(6); } stopFly(); S.target = null; cv.setPointerCapture(e.pointerId); if (!ptr.size) { moved = 0; downT = performance.now(); } ptr.set(e.pointerId, [e.clientX, e.clientY]); S.pan = [0, 0]; if (ptr.size === 1) S.press = [e.clientX, e.clientY]; else { S.press = null; S.hold = null; moved = 99; } });
cv.addEventListener('pointermove', (e) => { const p = ptr.get(e.pointerId); if (!p) { S.cur = [e.clientX, e.clientY]; return; } const dx = e.clientX - p[0], dy = e.clientY - p[1]; moved += Math.hypot(dx, dy); if (ptr.size === 1) { if (S.hold) { S.hold = [e.clientX, e.clientY]; } else if (moved > 7) { S.press = null; panBy(dx, dy); if (performance.now() - noteT > 85) { noteT = performance.now(); touchNote(e.clientX, e.clientY, .55); } const k = 1000 / Math.max(8, performance.now() - (S.pt || 0)); S.pan = [lerp(S.pan[0], dx * k, .4), lerp(S.pan[1], dy * k, .4)]; S.pt = performance.now(); } } else { const o = [...ptr].find(([i]) => i !== e.pointerId)[1], a = Math.hypot(p[0] - o[0], p[1] - o[1]), b = Math.hypot(e.clientX - o[0], e.clientY - o[1]); panBy(dx / 2, dy / 2); if (a > 12 && b > 12) zoomAt((e.clientX + o[0]) / 2, (e.clientY + o[1]) / 2, a / b); } p[0] = e.clientX; p[1] = e.clientY; });
const up = (e) => { if (!ptr.delete(e.pointerId)) return; const h = S.hold; S.press = null; S.hold = null; if (performance.now() - (S.pt || 0) > 90) S.pan = [0, 0]; if (ptr.size || h) return; if (moved < 7 && e.type === 'pointerup') { S.at = [e.clientX, e.clientY]; S.target = Math.max(Math.log(lim()), Math.log(v.s) - 1.6); S.pan = [0, 0]; haptic(8); if (audio.ctx) audio.noise({ dur: .45, freq: 1600, slideTo: 260, q: .8, gain: .12, attack: .03, send: .3 }); } }; cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
cv.addEventListener('keydown', (e) => { const k = { ArrowLeft: [60, 0], ArrowRight: [-60, 0], ArrowUp: [0, 60], ArrowDown: [0, -60] }[e.key]; if (k) { stopFly(); panBy(...k); } else if ('+=-_'.includes(e.key)) { stopFly(); S.at = [v.W / 2, v.H / 2]; S.target = clamp((S.target ?? Math.log(v.s)) + ('+='.includes(e.key) ? -.5 : .5), Math.log(lim()), Math.log(FULL * 1.6)); } else if (e.key === 'Escape') { stopAll(); if (S.julia) toggleJulia(); } else return; e.preventDefault(); });

/* 자동 비행: 보이는 곳까지 올라갔다가 목적지로 곧장 내려간다 */
function flyTo(i) { const d = SPOTS[i]; if (S.julia) toggleJulia(); stopAll(); $$('#spots .k-btn')[i].setAttribute('aria-pressed', 'true'); S.fly = { x: parse(d[1]), y: parse(d[2]), s: d[3] * Math.max(1, v.W / v.H * .8), name: d[0], v: 0, up: false }; $('#live').textContent = `${d[0]}으로 내려가요`; }
function flight(dt) {
  const f = S.fly, dx = num(f.x - v.cx), dy = num(f.y - v.cy), D = Math.hypot(dx, dy); f.up = D > v.s * .62 && v.s < fullS(); if (f.home) f.up = v.s < f.s * .999; const rate = reduced() ? 1.1 : f.up ? 3.2 : 2.1; let done = false; const left = Math.abs(Math.log(v.s / f.s)); f.v = damp(f.v, rate * (f.up ? 1 : -1) * clamp(left * .9, .06, 1), 2.4, dt); const s1 = f.up ? Math.min(v.s * Math.exp(f.v * dt), fullS()) : Math.max(v.s * Math.exp(f.v * dt), f.s); if (!f.up || f.home) { const k = Math.min(1, (f.home ? 1.2 : D > v.s * .02 ? 1.5 : 3) * dt + Math.max(0, 1 - s1 / v.s) * 1.0); v.cx += fx(dx * k); v.cy += fx(dy * k); } v.s = s1; wake(); if (left < .012 && D < v.s * .01) done = true;
  if (done) { if (!f.home) { v.cx = f.x; v.cy = f.y; WonderLab.toast(`${f.name}에 닿았어요.`); chime(); ripple(v.W / 2, v.H / 2, 1.8); haptic([14, 40, 14, 40, 30]); } stopAll(); }
}
SPOTS.forEach((d, i) => { const b = document.createElement('button'); b.className = 'k-btn'; b.type = 'button'; b.textContent = d[0]; b.setAttribute('aria-pressed', 'false'); b.onclick = () => { audio.ensure(); humOn(); if (S.fly && b.getAttribute('aria-pressed') === 'true') stopAll(); else flyTo(i); }; $('#spots').append(b); });
$('#b-up').onclick = () => { audio.ensure(); humOn(); if (S.julia) { v.cx = v.cy = 0n; v.s = fullS(); wake(); return; } stopAll(); S.fly = { x: fx(-.62), y: 0n, s: fullS(), home: true, v: 0 }; };
$('#b-look').onclick = () => { S.look = (S.look + 1) % 4; $('#b-look').textContent = LOOKS[S.look][0]; jk = ''; }; $('#b-save').onclick = () => { draw(); savePNG(cv, 'mandelbrot.png'); }; audio.bindMute($('#b-mute'));
function toggleJulia() { const b = $('#julia span'); document.body.classList.remove('used'); if (S.julia) { const k = S.back; S.julia = null; Object.assign(v, k); b.textContent = '줄리아'; $('#julia').setAttribute('aria-label', '지금 자리의 줄리아 집합을 크게 보기'); $('#hint').textContent = (matchMedia('(pointer: coarse)').matches ? '두 손가락으로' : '휠로') + ' 내려가 보세요. 꾹 누르면 그곳으로 빨려 들어가요.'; } else { stopAll(); S.back = { cx: v.cx, cy: v.cy, s: v.s }; S.julia = { cx: v.cx, cy: v.cy, k: ++rid }; v.cx = v.cy = 0n; v.s = fullS(); b.textContent = '돌아가기'; $('#julia').setAttribute('aria-label', '만델브로트로 돌아가기'); $('#hint').textContent = '방금 있던 자리의 수 하나로 만든 줄리아 집합이에요.'; } if (job) dropJob(); if (B) gpu?.free(B.buf); if (A) gpu?.free(A.buf); A = B = null; S.target = null; S.pan = [0, 0]; wake(); }
$('#julia').onclick = () => { audio.ensure(); toggleJulia(); };
$('#b-share').onclick = () => { const j = S.julia, d = Math.min(46, Math.ceil(-Math.log10(v.s)) + 5); history.replaceState(null, '', `#${j ? 'j' : 'm'}.${text(j ? j.cx : v.cx, j ? 20 : Math.max(6, d)).replace('.', '_')}.${text(j ? j.cy : v.cy, j ? 20 : Math.max(6, d)).replace('.', '_')}.${(j ? fullS() : v.s).toExponential(3)}.${S.look}`); WonderLab.share({ title: '끝없는 해안선', text: `${big(fullS() / v.s)}배 내려간 자리를 보내요.` }); };
function read(h) { const m = h.match(/^#([mj])\.(-?\d+_\d+)\.(-?\d+_\d+)\.(\d\.\d+e[+-]\d+)\.(\d)$/); if (!m) return false; const x = parse(m[2].replace('_', '.')), y = parse(m[3].replace('_', '.')), s = +m[4]; if (x === null || y === null || !(s > 0) || Math.abs(num(x)) > 3 || Math.abs(num(y)) > 3) return false; v.cx = x; v.cy = y; v.s = clamp(s, MIN, 5); S.look = clamp(+m[5], 0, 3); $('#b-look').textContent = LOOKS[S.look][0]; if (m[1] === 'j') toggleJulia(); return true; }

/* ---------- 깊이 표시 ---------- */
const UNIT = [[1e28, '양'], [1e24, '자'], [1e20, '해'], [1e16, '경'], [1e12, '조'], [1e8, '억'], [1e4, '만']];
const big = (z) => { for (const [u, n] of UNIT) if (z >= u) { const q = z / u; return `${q >= 100 ? Math.round(q).toLocaleString('ko-KR') : q.toFixed(q < 10 ? 1 : 0)}${n}`; } return z >= 100 ? Math.round(z).toLocaleString('ko-KR') : z.toFixed(z < 10 ? 1 : 0); };
// 처음 그림의 폭을 30cm로 놓고, 같은 배율로 펼친 전체 그림의 크기를 견준다
const LIKE = [[1.7, '사람 키'], [235, '남산서울타워'], [1947, '한라산 높이'], [4e5, '서울에서 부산까지'], [1.2742e7, '지구 지름'], [3.844e8, '지구에서 달까지'], [1.496e11, '지구에서 태양까지'], [4.5e12, '태양에서 해왕성까지'], [9.461e15, '빛이 1년 가는 거리'], [9.5e20, '우리은하 지름'], [2.4e22, '안드로메다은하까지'], [8.8e26, '관측 가능한 우주의 지름']];
let gl = '', zt = '', dec = 0; function hud() { const z = fullS() / v.s, t = big(z), gk = `${Math.log10(z).toFixed(2)}${gc.canvas.width}`; if (t !== zt) { zt = t; $('#zoom').innerHTML = `<b>${t}</b>배`; let l = ''; for (const [m, n] of LIKE) if (z * .3 >= m) l = n; $('#like').textContent = S.julia ? '' : l ? `처음 그림이 30cm라면, 지금 전체 폭은 ${l}보다 길어요` : '처음 그림의 폭을 30cm로 놓고 견줘요'; } const n = Math.floor(Math.log10(z)); if (n !== dec) { if (n > dec) { ping(n); if (n >= 4 && n < 29 && Math.floor(n / 4) > Math.floor(dec / 4) && n - dec < 3) unit(n); } dec = n; }
  if (gk === gl) return; gl = gk; const c = gc, w = $('#gauge').clientWidth, h = $('#gauge').clientHeight, y = (L) => 10 + L / 28 * (h - 20); c.clearRect(0, 0, w, h); c.font = '500 12px "Hahmlet",serif'; c.textAlign = 'right'; c.textBaseline = 'middle'; for (let L = 0; L <= 28; L += 1) { const lb = { 0: '1', 4: '만', 8: '억', 12: '조', 16: '경', 20: '해', 24: '자', 28: '양' }[L]; c.fillStyle = lb ? '#fbf3e8' : 'rgba(251,243,232,.5)'; c.fillRect(w - (lb ? 21 : 15), y(L) - .5, lb ? 14 : 8, 1.4); if (lb) c.fillText(lb, w - 39, y(L)); } const Y = y(clamp(Math.log10(z), 0, 28)); c.fillStyle = '#f0c48a'; c.beginPath(); c.moveTo(w - 24, Y); c.lineTo(w - 35, Y - 6); c.lineTo(w - 35, Y + 6); c.fill(); c.fillRect(w - 23, Y - 1, 16, 2); }
// 열 배마다 종 하나, 만·억·조처럼 이름이 바뀌는 깊이에서는 화음이 바뀌고 이름이 스쳐 지나간다
const ROOT = [0, 5, 3, 8, 7, 2, 10, 0]; function ping(n) { if (!audio.ctx) return; const f = 220 * 2 ** ((ROOT[Math.floor(n / 4) % 8] + [0, 7, 12, 16][n % 4]) / 12); audio.tone({ freq: f * 2, dur: 1.6, gain: .085, attack: .004, send: 1 }); audio.tone({ freq: f * 4.02, dur: .7, gain: .03, attack: .003, send: 1 }); audio.tone({ freq: f / 2, dur: 1.9, gain: .06, attack: .1, send: .7 }); }
function unit(n) {
  const e = $('#unit'), u = UNIT.find(([m]) => 10 ** n >= m * .99); if (!u) return; e.textContent = `${u[1]} 배`; e.classList.remove('is-on'); void e.offsetWidth; e.classList.add('is-on'); ripple(...(S.hold || [v.W / 2, v.H / 2]), 1.5); haptic([12, 30, 20]); if (!audio.ctx) return;
  const f = 110 * 2 ** (ROOT[Math.floor(n / 4) % 8] / 12); audio.tone({ freq: f, slideTo: f / 2, dur: 1.4, gain: .4, attack: .004 }); [1, 1.5, 2, 2.52, 3].forEach((k, i) => audio.tone({ freq: f * 2 * k, dur: 2.6, gain: .05, attack: .02, at: audio.now + i * .04, send: 1 })); audio.noise({ dur: .9, freq: 2600, slideTo: 300, q: .7, gain: .14, send: .5 });
} const chime = () => [0, 7, 12, 19].forEach((s, i) => audio.ctx && audio.tone({ freq: 220 * 2 ** (s / 12), dur: 2.2, gain: .05, at: audio.now + i * .13, send: 1 }));

/* ---------- 매 프레임 ---------- */
let jk = ''; const jx = $('#jc').getContext('2d');
function draw() { if (gpu && A) gpu.show({ a: A, b: B, ta: place(A), tb: B ? place(B) : null, mix, taps: A.full && !A.moving && S.still > .12 ? 4 : 1, look: S.look, time: reduced() ? 0 : S.t, flow, hue: S.julia ? 0 : Math.log10(Math.max(1, fullS() / v.s)) * -.224, rush: [RC[0], RC[1], rush, 0], ring }); }
function render(_, dt) {
  const s0 = v.s, now = performance.now(), real = Math.min(.2, (now - last) / 1000); last = now; S.t += dt; S.still += dt; if (S.press && !S.hold && now - downT > 240 && moved < 7) { S.hold = S.press; haptic(15); }
  if (S.hold) dive(dt); else { S.hv = 0; S.aim = null; } if (S.fly) flight(dt); else if (S.target !== null) { const L = Math.log(v.s), n = damp(L, S.target, 7, dt); zoomAt(...S.at, Math.exp(n - L)); if (S.target !== null && Math.abs(n - S.target) < .004) S.target = null; }
  if (!ptr.size && Math.hypot(...S.pan) > 8) { panBy(S.pan[0] * dt, S.pan[1] * dt); S.pan = S.pan.map((p) => damp(p, 0, 4.5, dt)); } S.vel = damp(S.vel, Math.log(s0 / v.s) / Math.max(dt, .001), 8, dt);
  const fc = S.hold || (S.target !== null && S.at) || [v.W / 2, v.H / 2], ck = 1 - Math.exp(-dt * 7); RC[0] += (fc[0] * v.dpr - RC[0]) * ck; RC[1] += (cv.height - fc[1] * v.dpr - RC[1]) * ck; rush = damp(rush, reduced() ? 0 : clamp(S.vel / 2.3), S.vel > rush ? 6 : 3.5, dt); if (rush < .004) rush = 0; ring[2] += dt; if (!reduced()) flow += dt * (.066 + clamp(S.vel, -3, 3) * .07); humTick();
  work(real); mix = Math.min(1, mix + dt / .14); if (mix === 1 && B && A && place(B)[2] < .02 && S.vel > 0) { gpu.free(B.buf); B = null; } draw(); hud();
  if (gpu) { const c = S.julia ? [num(S.back.cx), num(S.back.cy)] : [num(v.cx), num(v.cy)], k = `${c[0].toFixed(5)}${c[1].toFixed(5)}${S.look}${S.julia ? '' : dec}`; if (k !== jk && !S.fly && S.t - (S.jt ?? -1) > (small ? .4 : .12)) { S.jt = S.t; jk = k; gpu.juliaTo(c, S.look, 0, jx, Math.max(0, dec) * -.224); } }
}
v.W = innerWidth; v.H = innerHeight; v.s = fullS(); if (read(location.hash)) S.still = 1; else if (!reduced()) { v.s = fullS() * 1.5; S.at = [innerWidth / 2, innerHeight / 2]; S.target = Math.log(fullS()); } resize(); loop({ render });
window.__lab = { S, v, esc, world, ring, get rush() { return rush; }, get flow() { return flow; }, get note() { return lastN; }, probe: (x, y) => ({ v: gpu.probe(A, x, y), cx: String(A.cx), cy: String(A.cy), px: A.px, w: A.w, h: A.h, max: A.n }), flyTo, SPOTS, parse, num, text, limit, read, FULL, share: () => $('#b-share').click(), state: () => ({ job: job && { n: job.n, max: job.max, w: job.w }, A: A && { full: A.full, max: A.max, n: A.n, w: A.w }, CH, q, ref: ref && ref.len, dirty }), jump(i, s) { stopAll(); v.cx = parse(SPOTS[i][1]); v.cy = parse(SPOTS[i][2]); v.s = s || SPOTS[i][3] * Math.max(1, v.W / v.H * .8); wake(); } };
