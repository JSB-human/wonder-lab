import { $, $$, clamp, damp, loop, fitCanvas, audio, reduced, rng, haptic, pointIn, savePNG } from '../lib/kit.js';
const lab = window.WonderLab, KEY = 'wl-spirograph', TAU = Math.PI * 2, gcd = (a, b) => (b ? gcd(b, a % b) : a);

/* ═════ 부품 ═════ 길이 단위: 톱니 1개 = 반지름 1. 틀 105의 이뿌리 반지름이 105다 */
const RINGS = [{ R: 105, n: '105 안쪽' }, { R: 96, n: '96 안쪽' }, { R: 48, out: true, n: '48 바깥' }], GEARS = [20, 24, 30, 32, 40, 45, 52, 56, 60, 63, 72, 80], EXT = 119;
const HUE = [204, 350, 42, 150, 268, 18, 190, 320, 90, 225, 5, 170];
const holesOf = (r) => { const s = Math.max(3, (r - 11) / 11), o = []; for (let d = r - 6, j = 0; d >= 4.5; d -= s, j++) o.push({ d, a: j * 0.66 }); return o; };
const INKS = [['검정', '#23242b', '#f4efe2'], ['파랑', '#1c57a8', '#6fb4ff'], ['빨강', '#c22a35', '#ff7c74'], ['초록', '#12774f', '#6fdc9f'], ['보라', '#6c2f94', '#c79bff'], ['주황', '#d8701a', '#ffc04d']];
/* 톱니 반지름 r인 바퀴가 틀 안(밖)을 미끄러지지 않고 구른 각 t에서의 바퀴 중심, 바퀴 회전, 펜 위치 */
const spin = (L, t) => (L.out ? ((L.R + L.r) / L.r) * t + Math.PI : (-(L.R - L.r) / L.r) * t);
function at(L, t) { const c = L.out ? L.R + L.r : L.R - L.r, h = L.ph || 0, s = spin(L, t) + L.a + h; return [c * Math.cos(t + h) + L.d * Math.cos(s), c * Math.sin(t + h) + L.d * Math.sin(s)]; }
const info = (R, r) => { const g = gcd(R, r); return { lcm: (R * r) / g, turns: r / g, petals: R / g, end: (TAU * r) / g }; };
const pathOf = new Map();
function gearPath(n, inner) { const k = n + (inner ? 'i' : ''); if (pathOf.has(k)) return pathOf.get(k); const p = new Path2D(), a = TAU / n, lo = n - 1.75, hi = n + 1.55; for (let i = 0; i < n; i++) { const c = i * a, q = inner ? 0.5 : 0; for (const [f, r] of [[-0.31, lo], [-0.15, hi], [0.15, hi], [0.31, lo]]) { const s = c + (f + q * 0) * a, rr = inner ? r + 0.35 : r; p[i || f !== -0.31 ? 'lineTo' : 'moveTo'](rr * Math.cos(s), rr * Math.sin(s)); } } p.closePath(); pathOf.set(k, p); return p; }

/* ═════ 상태 ═════ */
let ring = 0, gear = 7, hole = 1, col = 1, nib = 0, dark = false, phase = 0, t = 0, layers = [], L = null, undo = [], auto = false, fast = false, speed = 0, done = false; const won = new Set(lab?.load().spirograph?.cards || []);
const CARDS = [[1, 72, 1], [1, 60, 1], [0, 63, 2], [0, 45, 1], [1, 40, 3], [2, 32, 1], [2, 30, 1], [1, 52, 0]].map(([g, r, h]) => { const q = RINGS[g], o = holesOf(r)[h]; return { R: q.R, out: q.out, r, d: o.d, a: o.a, ph: 0, ...info(q.R, r) }; });
const cfg = () => { const h = holesOf(GEARS[gear])[hole]; return { R: RINGS[ring].R, out: !!RINGS[ring].out, r: GEARS[gear], d: h.d, a: h.a, ph: (phase * TAU) / RINGS[ring].R, col, nib, t0: 0, t1: 0 }; };
const store = () => { try { localStorage.setItem(KEY, JSON.stringify({ layers: all().filter((l) => l.t1 - l.t0 > 0.05), dark })); } catch { /* 저장 공간이 없어도 그리기는 계속된다 */ } }, all = () => (L ? [...layers, L] : layers);
/** 부품을 바꾸면 그리던 선을 종이에 남기고 새 선을 시작한다 */
function restart() { if (L && L.t1 - L.t0 > 0.02) layers.push(L); L = cfg(); t = 0; tt = 0; done = false; ui(); store(); }

/* ═════ 종이와 잉크 ═════ */
const IS = Math.min(1600, Math.max(1000, Math.round(Math.min(innerWidth, innerHeight) * Math.min(devicePixelRatio || 1, 2)))), ink = Object.assign(document.createElement('canvas'), { width: IS, height: IS }), ix = ink.getContext('2d'), iu = IS / 2 / EXT;
function stroke(l, a, b, x = ix, u = iu, thin) { const n = Math.max(1, Math.ceil(Math.abs(b - a) / Math.min(0.03, 0.09 * l.r / l.R))); x.beginPath(); for (let i = 0; i <= n; i++) { const [p, q] = at(l, a + ((b - a) * i) / n); x.lineTo(p * u, q * u); } x.lineWidth = thin || (l.nib ? 1.5 : 0.62) * u; x.strokeStyle = INKS[l.col][dark && !thin ? 2 : 1]; x.lineJoin = 'round'; x.lineCap = l.nib ? 'butt' : 'round'; x.globalAlpha = thin ? 1 : l.nib ? 0.62 : 0.9; x.stroke(); x.globalAlpha = 1; }
function reink() { ix.setTransform(1, 0, 0, 1, 0, 0); ix.clearRect(0, 0, IS, IS); ix.translate(IS / 2, IS / 2); ix.globalCompositeOperation = dark ? 'screen' : 'multiply'; for (const l of all()) for (let a = l.t0; a < l.t1; a += 3) stroke(l, a, Math.min(l.t1, a + 3)); }
const cv = $('#cv'), cx = cv.getContext('2d'); let v = null, S = 1, ox = 0, oy = 0, u = 1;
v = fitCanvas(cv, { ctx: cx, onResize: (w, h) => { S = Math.min(w, h) * (Math.min(w, h) > 520 ? 0.95 : 0.985); ox = w / 2; oy = h / 2; u = S / 2 / EXT; } });
const paperC = () => (dark ? '#25262c' : '#fcf9f0');

/* ═════ 그리기 ═════ */
const acr = (h, a) => `hsla(${h},70%,${dark ? 62 : 50}%,${a})`;
function plastic(x, p, h, rule) { x.fillStyle = acr(h, 0.23); x.fill(p, rule); x.strokeStyle = `hsla(${h},60%,${dark ? 72 : 27}%,.75)`; x.lineWidth = 1.3 / u; x.stroke(p); x.save(); x.clip(p, rule); x.translate(0.55, 0.65); x.strokeStyle = 'rgba(255,255,255,.75)'; x.lineWidth = 1.5 / u; x.stroke(p); x.restore(); }
const ringShape = new Map(); const ringP = (q) => { if (!ringShape.has(q.R)) { const p = new Path2D(); if (q.out) { p.addPath(gearPath(q.R)); } else { p.arc(0, 0, q.R + 11, 0, TAU); p.addPath(gearPath(q.R, true)); } ringShape.set(q.R, p); } return ringShape.get(q.R); };
function draw() {
  const { w, h } = v, x = cx, q = RINGS[ring], r = GEARS[gear], l = L; x.clearRect(0, 0, w, h);
  x.fillStyle = 'rgba(50,26,8,.16)'; for (const k of [10, 6, 3]) x.fillRect(ox - S / 2 - k * 0.3, oy - S / 2 + k * 0.4, S + k, S + k); x.fillStyle = paperC(); x.fillRect(ox - S / 2, oy - S / 2, S, S); x.drawImage(ink, ox - S / 2, oy - S / 2, S, S);
  x.save(); x.translate(ox, oy); x.scale(u, u); const sh = (p, a, rule) => { x.fillStyle = `rgba(40,24,10,${a})`; x.fill(p, rule); };
  x.save(); x.rotate(q.out ? 0 : Math.PI / q.R * 0); const rp = ringP(q); x.save(); x.translate(0.9, 1.5); sh(rp, 0.13, 'evenodd'); x.restore(); plastic(x, rp, 200, 'evenodd');
  x.fillStyle = dark ? 'rgba(220,240,250,.8)' : 'rgba(20,50,75,.75)'; x.textAlign = 'center'; x.textBaseline = 'middle'; const rad = q.out ? q.R - 7 : q.R + 6.6; for (let i = 0; i < q.R; i++) { const a = (i * TAU) / q.R, m = i % 5 === 0; x.save(); x.rotate(a); x.fillRect(q.out ? q.R - 4 : q.R + 2.6, -0.12, m ? 1.7 : 0.9, 0.24); if (i % 15 === 0 && u > 1.5) { x.translate(rad, 0); x.rotate(Math.PI / 2); x.font = '700 4.4px "Gowun Dodum"'; x.fillText(i, 0, 0); } x.restore(); }
  x.fillStyle = '#c22a35'; x.beginPath(); x.arc((q.out ? q.R - 3.4 : q.R + 3.4) * Math.cos(l.ph), (q.out ? q.R - 3.4 : q.R + 3.4) * Math.sin(l.ph), 1.25, 0, TAU); x.fill(); if (q.out) { x.beginPath(); x.arc(0, 0, 2, 0, TAU); x.fillStyle = 'rgba(30,20,10,.6)'; x.fill(); } x.restore();
  const c = q.out ? q.R + r : q.R - r, gx = c * Math.cos(t + l.ph), gy = c * Math.sin(t + l.ph), gp = gearPath(r), hs = holesOf(r), rot = spin(l, t) + l.ph; x.save(); x.translate(gx + 1.2, gy + 2); x.rotate(rot); sh(gp, 0.17); x.restore();
  x.save(); x.translate(gx, gy); x.rotate(rot); plastic(x, gp, HUE[gear]); x.fillStyle = '#c22a35'; const ma = q.out ? 0 : 0; x.beginPath(); x.arc((r - 3) * Math.cos(ma + (q.out ? 0 : 0)), 0, 1.15, 0, TAU); x.fill();
  hs.forEach((o, j) => { const a = o.d * Math.cos(o.a), b = o.d * Math.sin(o.a); x.beginPath(); x.arc(a, b, 1.15, 0, TAU); x.fillStyle = paperC(); x.fill(); x.strokeStyle = dark ? 'rgba(230,240,250,.8)' : 'rgba(40,30,30,.65)'; x.lineWidth = 0.3; x.stroke(); if (j === hole) { x.beginPath(); x.arc(a, b, 2.2, 0, TAU); x.lineWidth = 0.5; x.strokeStyle = '#c22a35'; x.stroke(); } }); x.rotate(-rot); x.fillStyle = dark ? 'rgba(240,246,250,.85)' : 'rgba(40,30,30,.72)'; x.font = `700 ${clamp(r * 0.2, 5.5, 10)}px "Gowun Dodum"`; x.save(); x.rotate(rot); x.translate(-r * 0.52, r * 0.08); x.rotate(-Math.PI / 2); x.fillText(r, 0, 0); x.restore(); x.restore();
  /* 펜 */ const [px, py] = at(l, t), k = clamp(1.3 / Math.sqrt(u / 2.4), 0.9, 2), body = INKS[l.col][1]; x.translate(px, py); x.scale(k, k); x.save(); x.rotate(0.95); x.fillStyle = 'rgba(40,22,8,.17)'; x.beginPath(); x.moveTo(0, 0); x.lineTo(-2.6, -8); x.lineTo(-2.6, -44); x.lineTo(2.6, -44); x.lineTo(2.6, -8); x.fill(); x.restore(); x.rotate(0.55);
  const gr = x.createLinearGradient(-3, 0, 3, 0); gr.addColorStop(0, '#fff'); gr.addColorStop(0.25, '#d9d2c4'); gr.addColorStop(1, '#8c8170'); x.fillStyle = gr; x.beginPath(); x.moveTo(-0.35, 0); x.lineTo(-2.2, -8); x.lineTo(2.2, -8); x.lineTo(0.35, 0); x.fill(); x.fillStyle = body; x.beginPath(); x.roundRect(-2.7, -45, 5.4, 37.5, 1); x.fill(); x.fillStyle = 'rgba(255,255,255,.36)'; x.fillRect(-1.7, -44, 1.1, 35.5); x.fillStyle = 'rgba(0,0,0,.2)'; x.fillRect(1, -44.6, 1.7, 36.6); x.fillStyle = '#efe7d6'; x.fillRect(-2.7, -47, 5.4, 2.2); x.restore();
}

/* ═════ 굴리기 ═════ */
let tt = 0, lastTooth = 0, tickAt = 0;
function roll(nt) {
  const l = L, I = info(l.R, l.r); if (nt > l.t1) { const b = Math.min(nt, l.t0 + I.end); if (b > l.t1) { stroke(l, l.t1, b); l.t1 = b; } } else if (nt < l.t0) { const b = Math.max(nt, l.t1 - I.end); if (b < l.t0) { stroke(l, b, l.t0); l.t0 = b; } }
  t = nt; const k = Math.floor((t * l.R) / TAU); if (k !== lastTooth) { lastTooth = k; if (audio.now - tickAt > 0.032) { tickAt = audio.now; audio.noise({ dur: 0.012, freq: 3400 + (k % 2) * 700, q: 4, gain: 0.07 }); audio.noise({ dur: 0.05, freq: 5200, gain: 0.012 }); } }
  if (!done && l.t1 - l.t0 >= I.end - 1e-6) { done = true; auto = false; tt = t; finish(I); } prog(I);
}
function finish(I) {
  [523, 659, 784].forEach((f, i) => audio.tone({ freq: f, type: 'triangle', at: audio.now + i * 0.09, dur: 0.5, gain: 0.08, send: 0.4 })); haptic([10, 40, 14]); const l = L;
  CARDS.forEach((c, i) => { if (!won.has(i) && !!c.out === l.out && c.petals === I.petals && c.turns === I.turns && Math.abs(c.d / c.R - l.d / l.R) < 0.012) { won.add(i); lab?.record({ cards: [...won] }); lab?.toast(`꽃잎 ${c.petals}장 도안과 같은 무늬입니다.`, 2400); cardUI(); } }); ui(); store();
}
let grab = null; const ang = (p) => Math.atan2(p.y - oy, p.x - ox), wrap = (a) => a - TAU * Math.round(a / TAU);
cv.addEventListener('pointerdown', (e) => { audio.ensure(); const p = pointIn(cv, e); cv.setPointerCapture(e.pointerId); grab = { p, a: ang(p), moved: 0 }; tt = t; auto = false; speed = 0; ui(); });
cv.addEventListener('pointermove', (e) => { if (!grab) return; const p = pointIn(cv, e); grab.moved += Math.hypot(p.x - grab.p.x, p.y - grab.p.y); if (Math.hypot(p.x - ox, p.y - oy) > 12) { const a = ang(p); tt = clamp(tt + wrap(a - grab.a), t - 5, t + 5); grab.a = a; } grab.p = p; });
for (const n of ['pointerup', 'pointercancel']) cv.addEventListener(n, () => { if (grab && grab.moved < 6 && n === 'pointerup') { tt = t; const q = RINGS[ring], r = GEARS[gear], c = q.out ? q.R + r : q.R - r, s = spin(L, t) + L.ph, m = [(grab.p.x - ox) / u - c * Math.cos(t + L.ph), (grab.p.y - oy) / u - c * Math.sin(t + L.ph)]; let b = -1, bd = 14 / u; holesOf(r).forEach((o, j) => { const d = Math.hypot(m[0] - o.d * Math.cos(o.a + s), m[1] - o.d * Math.sin(o.a + s)); if (d < bd) { bd = d; b = j; } }); if (b >= 0 && b !== hole) setHole(b); } grab = null; store(); });

/* ═════ 글과 단추 ═════ */
let ptxt = ''; function prog(I = info(L.R, L.r)) { const s = done ? `꽃잎 ${I.petals}장` : `${Math.min(I.turns, (L.t1 - L.t0) / TAU).toFixed(1)}/${I.turns}바퀴`; if (s !== ptxt) { ptxt = s; $('#ratio').textContent = `${L.R}:${L.r} ${s}`; } }
function ui() {
  const I = info(L.R, L.r), j = (n) => (/[013678]$/.test(String(n)) ? '은' : '는'); ptxt = ''; prog(I); $('#why').textContent = done ? `${L.R}과 ${L.r}의 최소공배수${j(9)} ${I.lcm}. 톱니 ${I.lcm}개가 지나야 두 빨간 점이 다시 만납니다. ${I.lcm}÷${L.R}=${I.turns}바퀴, ${I.lcm}÷${L.r}=꽃잎 ${I.petals}장입니다.`.replace(/(\d+)과/, (m, n) => n + (/[013678]$/.test(n) ? '과' : '와')) : `빨간 점끼리 다시 만나면 무늬가 닫힙니다. 톱니바퀴를 잡고 ${L.out ? '원판 둘레를' : '틀을 따라'} 돌리세요.`;
  $('#go').textContent = auto ? '멈추기' : done ? '한 톱니 옮겨 겹치기' : '저절로 돌리기'; $('#fast').setAttribute('aria-pressed', String(fast)); $$('.gear').forEach((b, i) => { b.setAttribute('aria-pressed', String(i === gear)); b.disabled = !!RINGS[ring].out && GEARS[i] > 32; }); $$('#rings button').forEach((b, i) => b.setAttribute('aria-pressed', String(i === ring))); $$('#cols button').forEach((b, i) => { b.setAttribute('aria-pressed', String(i === col)); b.firstChild.style.background = INKS[i][dark ? 2 : 1]; });
  const n = holesOf(GEARS[gear]).length; $('#hole').max = n - 1; $('#hole').value = n - 1 - hole; $('#holet').textContent = `펜 구멍 ${n - hole}/${n}`; $('#nib').textContent = nib ? '사인펜' : '볼펜'; $('#paper').textContent = dark ? '검은 종이' : '흰 종이'; $('#undo').disabled = !layers.length && !undo.length && L.t1 - L.t0 < 0.02;
}
const click = () => { audio.ensure(); audio.noise({ dur: 0.03, freq: 1800, gain: 0.14, q: 2 }); };
function setHole(h) { if (h === hole) return; hole = h; phase = 0; restart(); click(); }
function setGear(i) { gear = i; hole = Math.min(hole, holesOf(GEARS[i]).length - 1); phase = 0; auto = false; restart(); }
$('#go').onclick = () => { click(); if (done) { phase = (phase + 1) % RINGS[ring].R; restart(); } auto = !auto; speed = 0; ui(); }; $('#fast').onclick = () => { fast = !fast; click(); ui(); };
$('#undo').onclick = () => { click(); auto = false; if (L.t1 - L.t0 > 0.02) { L = cfg(); } else if (layers.length) layers.pop(); else if (undo.length) layers = undo.pop(); t = tt = 0; done = false; L = cfg(); reink(); ui(); store(); };
$('#fresh').onclick = () => { click(); audio.noise({ dur: 0.3, freq: 1500, gain: 0.12 }); const a = all().filter((l) => l.t1 - l.t0 > 0.02); if (a.length) undo.push(a); layers = []; auto = false; phase = 0; L = cfg(); t = tt = 0; done = false; reink(); ui(); store(); };
$('#hole').oninput = (e) => setHole(holesOf(GEARS[gear]).length - 1 - +e.target.value); $('#nib').onclick = () => { nib ^= 1; click(); restart(); }; $('#paper').onclick = () => { dark = !dark; click(); reink(); ui(); store(); };
$('#rings').append(...RINGS.map((q, i) => Object.assign(document.createElement('button'), { type: 'button', className: 'k-btn', textContent: q.n, onclick: () => { click(); ring = i; if (q.out && GEARS[gear] > 32) gear = 3; setGear(gear); } })));
$('#cols').append(...INKS.map(([n], i) => { const b = document.createElement('button'); b.type = 'button'; b.setAttribute('aria-label', n); b.append(document.createElement('i')); b.onclick = () => { click(); if (i === col) return; col = i; const was = done; if (was) phase = (phase + 1) % RINGS[ring].R; restart(); }; return b; }));
$('#gears').append(...GEARS.map((r, i) => { const b = document.createElement('button'), c = document.createElement('canvas'), x = c.getContext('2d'), s = 27 + r * 0.31; c.width = c.height = 120; b.type = 'button'; b.className = 'gear'; b.setAttribute('aria-label', `톱니 ${r}개`); x.translate(60, 60); const k = s / r; x.scale(k, k); const p = gearPath(r); x.save(); x.translate(2 / k, 4 / k); x.fillStyle = 'rgba(30,12,2,.35)'; x.fill(p); x.restore(); x.fillStyle = `hsl(${HUE[i]},62%,80%)`; x.fill(p); x.strokeStyle = `hsl(${HUE[i]},55%,34%)`; x.lineWidth = 2 / k; x.stroke(p); x.fillStyle = '#33241a'; x.font = `700 ${30 / k}px "Gowun Dodum",sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(r, 0, 1.5 / k); b.append(c); b.onclick = () => { click(); if (i !== gear) setGear(i); }; return b; }));
function cardUI() { $('#got').textContent = `${won.size}/${CARDS.length}`; $('#cards').replaceChildren(...CARDS.map((q, i) => { const d = document.createElement('div'), c = document.createElement('canvas'), x = c.getContext('2d'); c.width = c.height = 150; x.translate(75, 75); const m = q.out ? q.R + q.r + q.d : q.R - q.r + q.d; stroke({ ...q, col: i % 6 }, 0, q.end, x, 70 / m, 1.8); d.className = won.has(i) ? 'card ok' : 'card'; d.append(c, `${q.petals}장`); return d; })); }
const box = (o) => { $('#box').classList.toggle('is-open', o); $('#more').setAttribute('aria-expanded', String(o)); if (o) $('#shut').focus(); }; $('#more').onclick = () => box(true); $('#shut').onclick = () => box(false);
function picture() { const c = document.createElement('canvas'); c.width = c.height = IS; const x = c.getContext('2d'); x.fillStyle = paperC(); x.fillRect(0, 0, IS, IS); x.drawImage(ink, 0, 0); return c; } $('#save').onclick = () => { savePNG(picture(), 'spirograph.png'); lab?.toast('그림만 PNG로 저장했습니다.', 1600); };
window.addEventListener('keydown', (e) => { if (e.key === 'Escape') box(false); if (e.target.tagName === 'INPUT') return; if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); audio.ensure(); auto = false; tt = clamp(tt + (e.key === 'ArrowRight' ? 0.18 : -0.18), t - 5, t + 5); ui(); } else if (e.key === ' ' && document.activeElement?.tagName !== 'BUTTON') { e.preventDefault(); $('#go').click(); } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); $('#undo').click(); } }); audio.bindMute($('#mute'));

/* 책상 결 */
function wood() { const c = $('#wood'), w = (c.width = Math.ceil(innerWidth / 1.5)), h = (c.height = Math.ceil(innerHeight / 1.5)), x = c.getContext('2d'), im = x.createImageData(w, h), d = im.data, r = rng(12), T = Float32Array.from({ length: 4096 }, () => r()), ns = (a, b) => { const i = Math.floor(a), j = Math.floor(b), f = a - i, g = b - j, s = f * f * (3 - 2 * f), q = g * g * (3 - 2 * g), H = (m, n) => T[((m * 73 + n * 151) & 4095)]; return (H(i, j) * (1 - s) + H(i + 1, j) * s) * (1 - q) + (H(i, j + 1) * (1 - s) + H(i + 1, j + 1) * s) * q; };
  for (let y = 0; y < h; y++) { const pl = Math.floor(y / 118), py = y % 118; for (let a = 0; a < w; a++) { const X = a + pl * 517, k = ns(X * 0.004, y * 0.03 + pl * 9) * 5, g = Math.abs(((y * 0.055 + k * 1.6 + pl * 3) % 1) - 0.5) * 2, f = ns(X * 0.02, y * 0.9 + pl * 31), m = 0.86 + g * 0.09 + f * 0.09 + (pl % 3) * 0.022 - (py < 1.5 ? 0.3 : py < 3 ? 0.07 : 0), i = (y * w + a) * 4, vg = 1.06 - 0.24 * Math.hypot(a / w - 0.35, y / h - 0.4); d[i] = 204 * m * vg; d[i + 1] = 157 * m * vg; d[i + 2] = 107 * m * vg; d[i + 3] = 255; } } x.putImageData(im, 0, 0); }
let wt = 0; wood(); addEventListener('resize', () => { clearTimeout(wt); wt = setTimeout(wood, 200); });

/* 시작: 지난번 종이를 펴거나 첫 무늬를 저절로 그린다 */
try { const s = JSON.parse(localStorage.getItem(KEY)); if (s) { dark = !!s.dark; layers = s.layers.filter((l) => l.R && l.r && INKS[l.col] && l.t1 - l.t0 < 700); } } catch { layers = []; }
L = cfg(); reink(); cardUI(); document.querySelectorAll('.gear')[gear].scrollIntoView({ block: 'nearest', inline: 'center' }); auto = !layers.length && !reduced(); ui(); addEventListener('pagehide', store);
loop({ render(_, dt) { if (auto) { speed = damp(speed, fast ? 26 : 3.2, 2.2, dt); tt = t + speed * dt; roll(Math.min(tt, L.t0 + info(L.R, L.r).end)); } else if (Math.abs(tt - t) > 1e-4) roll(Math.abs(tt - t) < 0.002 ? tt : t + (tt - t) * (1 - Math.exp(-18 * dt))); draw(); } });
window.__lab = { at, info, spin, CARDS, picture, set(r, g, h) { ring = r; gear = GEARS.indexOf(g); hole = h; phase = 0; restart(); }, run(f) { auto = true; fast = f; ui(); }, turn: () => { roll(L.t0 + info(L.R, L.r).end); }, get s() { return { t, done, auto, layers: layers.length, drawn: L.t1 - L.t0, won: won.size, R: L.R, r: L.r, d: L.d, hole, col, dark }; }, geo: () => ({ ox, oy, u }), dots: () => { const p = ix.getImageData(0, 0, IS, IS).data; let n = 0; for (let i = 3; i < p.length; i += 16) if (p[i]) n++; return n; } };
