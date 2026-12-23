import { $, $$, clamp, lerp, damp, loop, audio, reduced, haptic, rng } from '../lib/kit.js';
import { Tree, SPECIES } from './tree.js';
import { makeInk } from './ink.js';

const cv = $('#gl'); let ink = null; try { ink = makeInk(cv); } catch (e) { console.warn(e); }
if (!ink) WonderLab.toast('이 기기에서는 WebGL2를 쓸 수 없어 나무를 그리지 못해요.', 6000);
const S = { sp: 'plum', seed: 1 + Math.floor(Math.random() * 99999), season: .3, clock: 0, t: 0, flow: false, wind: .7, name: '', par: { ang: 1, len: 1 }, intro: 0, skip: 0, hot: null, drag: null, gust: 0 };
let tree, cam = { x: 0, y: 0, s: 1 }, W = 1, H = 1, dpr = 1; const falling = [], fallen = [], cuts = [], sparks = [];
const NUM = ['', '첫', '둘', '셋', '넷', '다섯', '여섯', '일곱', '여덟', '아홉', '열'], yearName = (y) => (y <= 0 ? '심은 해' : y <= 10 ? `${NUM[y]}째 해` : `${y}년째`), SEASON = ['봄', '여름', '가을', '겨울'];
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255), mix = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)], sm = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const COL = { plum: [hex('#93a35c'), hex('#5e7743'), [hex('#c99a3a'), hex('#b8742c')]], maple: [hex('#a3ad58'), hex('#64803f'), [hex('#c8371f'), hex('#dd7a24')]], willow: [hex('#aebb57'), hex('#7a9347'), [hex('#c9a83e'), hex('#b28a35')]], pine: [hex('#4d6646'), hex('#3a5340'), [hex('#4d5f3f'), hex('#5c6540')]] }, PETAL = [hex('#fbeceb'), hex('#eaa7ac')], ROUGE = hex('#c2475a');

/* ---------- 화면 맞춤 ---------- */
function resize() { W = cv.clientWidth; H = cv.clientHeight; dpr = Math.min(devicePixelRatio || 1, 2); cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); ink?.resize(cv.width, cv.height); fit(1); }
const potS = () => (W < 860 ? .60 : .66);
function fit(k) {
  const m = W < 860, bottom = (innerWidth >= 600 && innerWidth <= 1000 && innerHeight <= 500) ? H - 70 : $('.desk').offsetTop - (m ? 0 : 6), top = (innerWidth >= 600 && innerWidth <= 1000 && innerHeight <= 500) ? 40 : m ? 84 : 34, P = 176 * potS(); let hi = 200, lo = -140, wide = 140; for (const n of tree?.nodes || []) { hi = Math.max(hi, n.ry); wide = Math.max(wide, n.rx); lo = Math.min(lo, n.rx); }
  const s = clamp(Math.min((bottom - top) / (hi + 26 + P), (W - (m ? 16 : 220)) / (wide - lo + 40)), .35, m ? 1.1 : 1.5), ground = bottom - P * s; cam.s = lerp(cam.s, s, k); { const x = W / 2 - (wide + lo) / 2 * s; cam.x = lerp(cam.x || x, x, k); } cam.y = lerp(cam.y || ground, ground, k);
}
addEventListener('resize', resize);
const toWorld = (x, y) => [(x - cam.x) / cam.s, (cam.y - y) / cam.s];

/* ---------- 심기·한 해 ---------- */
function plant(sp, seed, years) { S.sp = sp; S.seed = seed; const grown = Math.max(0, years - 3); tree = grown ? Tree.replay(sp, seed, S.par, grown, []) : new Tree(sp, seed, S.par); tree.clock = S.clock; if (!grown) tree.nodes[0].t0 = S.clock; S.intro = years - grown; S.next = S.clock + .5; S.season = .3; falling.length = fallen.length = 0; redoUI(); }
function newYear() { const b = tree.grow(S.clock); for (let i = 0; i < Math.min(4, b); i++) pluck(i * .11 + Math.random() * .05); return b; }
const SCALE = [0, 2, 4, 7, 9]; let step = 0; // 가야금처럼 뜯는 소리
function pluck(d = 0, g = .05) { if (!audio.ctx) return; step = clamp(step + Math.floor(Math.random() * 5) - 2, 0, 11); const f = 146.8 * 2 ** ((SCALE[step % 5] + 12 * Math.floor(step / 5)) / 12), at = audio.now + d; audio.tone({ freq: f * 1.015, slideTo: f, dur: 1.3, type: 'triangle', gain: g, attack: .002, at, send: .4 }); audio.tone({ freq: f * 2, dur: .5, gain: g * .3, attack: .002, at }); }
function snip() { audio.noise({ dur: .03, band: 'highpass', freq: 3800, gain: .2 }); audio.noise({ dur: .04, freq: 1800, gain: .22, at: audio.now + .045, q: 3 }); audio.tone({ freq: 210, slideTo: 120, dur: .06, gain: .12, at: audio.now + .045 }); }
function doCut(n) {
  if (!n.par) return WonderLab.toast('밑동은 자를 수 없어요. 위쪽 가지를 골라 보세요.');
  const set = tree.subtree(n), segs = [...set].map((m) => ({ a: [m.x, m.y, m.x1, m.y1], t: tan(m), r: [m.par && set.has(m.par) ? m.par.r : m.r, m.r], ph: m.ph, n: m })); falling.push({ px: n.x, py: n.y, segs, x: 0, y: 0, vx: (n.x > 0 ? 1 : -1) * 14, vy: 26, rot: 0, w: (n.x > 0 ? 1 : -1) * (.3 + Math.random() * .5), t: 0 });
  tree.ops.push({ y: tree.year, k: 'c', id: n.id }); tree.cut(n); cuts.push({ n: n.par, t: S.clock }); snip(); haptic(18); S.hot = null; hintDone('다음 봄이면 잘린 자리 아래에서 새 가지가 나와요.');
}
let hinted = false; function hintDone(msg) { if (!hinted) { hinted = true; $('#hint').textContent = msg; } }
function undo() { const o = tree.ops.pop(); if (!o) return WonderLab.toast('되돌릴 것이 없어요.'); tree = Tree.replay(S.sp, S.seed, S.par, tree.year, tree.ops); falling.length = 0; audio.noise({ dur: .15, freq: 700, gain: .05 }); }

/* ---------- 누르기: 자르기, 끌기: 휘기 ---------- */
function pick(x, y, R) { const [wx, wy] = toWorld(x, y); let best = R / cam.s, hit = null; for (const n of tree.nodes) { if (n.g < .3) continue; const dx = n.x1 - n.x, dy = n.y1 - n.y, L = dx * dx + dy * dy || 1, u = clamp(((wx - n.x) * dx + (wy - n.y) * dy) / L), d = Math.hypot(n.x + dx * u - wx, n.y + dy * u - wy) - n.r * .8; if (d < best) { best = d; hit = n; } } return hit; }
cv.addEventListener('pointermove', (e) => {
  if (S.drag) { const d = S.drag; if (!d.on && Math.hypot(e.clientX - d.x, e.clientY - d.y) > 9) d.on = d.n.depth >= 0; if (d.on) { const [wx, wy] = toWorld(e.clientX, e.clientY), a = Math.atan2(wx - d.n.x, wy - d.n.y); let q = a - d.a0; q = Math.atan2(Math.sin(q), Math.cos(q)); d.v = clamp(q, -.8, .8); if (!d.n.par) d.v = clamp(d.v, -.4, .4); d.n.bend = clamp(d.b0 + d.v, -1.3, 1.3); if (Math.abs(d.n.bend - d.last) > .07) { d.last = d.n.bend; audio.noise({ dur: .03, freq: 500 + Math.random() * 500, q: 6, gain: .08 }); } } return; }
  if (e.pointerType === 'mouse') S.hot = pick(e.clientX, e.clientY, 16);
});
cv.addEventListener('pointerdown', (e) => { audio.ensure(); if (S.intro) return; const n = pick(e.clientX, e.clientY, e.pointerType === 'mouse' ? 16 : 28); S.hot = n; if (!n) { S.gust = 1.6; audio.noise({ dur: 1.4, freq: 420, slideTo: 900, gain: .05, q: .7, send: .3 }); return; } cv.setPointerCapture(e.pointerId); const [wx, wy] = toWorld(e.clientX, e.clientY); S.drag = { n, x: e.clientX, y: e.clientY, a0: Math.atan2(wx - n.x, wy - n.y), b0: n.bend, last: n.bend, v: 0, on: false }; });
const drop = (cancel) => { const d = S.drag; S.drag = null; if (!d) return; if (d.on) { tree.ops.push({ y: tree.year, k: 'b', id: d.n.id, v: +(d.n.bend - d.b0).toFixed(2) }); d.n.bend = d.b0 + tree.ops.at(-1).v; tree.rest(); S.hot = null; } else if (!cancel) doCut(d.n); };
cv.addEventListener('pointerup', () => drop(false)); cv.addEventListener('pointercancel', () => drop(true)); cv.addEventListener('pointerleave', () => { if (!S.drag) S.hot = null; });
cv.addEventListener('keydown', (e) => {
  const n = S.hot && tree.nodes.includes(S.hot) ? S.hot : null; if (e.key === 'Enter' || e.key === 'Delete') { if (n) { const p = n.par; doCut(n); S.hot = p; } } else if (e.key === 'ArrowUp') S.hot = n ? n.kids[0] || n : tree.nodes[0]; else if (e.key === 'ArrowDown') S.hot = n?.par || tree.nodes[0]; else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { const sib = n?.par?.kids || [tree.nodes[0]], i = sib.indexOf(n); S.hot = sib[(i + 1 + sib.length) % sib.length]; } else return; e.preventDefault();
});

/* ---------- 조작부 ---------- */
for (const [k, d] of Object.entries(SPECIES)) { const b = document.createElement('button'); b.type = 'button'; b.textContent = d.n; b.dataset.sp = k; b.onclick = () => { audio.ensure(); plant(k, S.seed, d.years); }; $('#species').append(b); }
function redoUI() { $$('[data-sp]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.sp === S.sp))); $('#rule').textContent = `${SPECIES[S.sp].n}: ${SPECIES[S.sp].rule}`; $('#p-ang').value = S.par.ang; $('#p-len').value = S.par.len; $('#p-wind').value = S.wind; }
$('#season').oninput = (e) => { S.season = +e.target.value; S.flow = false; S.skip = 0; $('#b-flow').setAttribute('aria-pressed', 'false'); };
$('#b-next').onclick = () => { audio.ensure(); if (S.intro) return; S.skip = 1; }; $('#b-flow').onclick = (e) => { audio.ensure(); S.flow = !S.flow; e.currentTarget.setAttribute('aria-pressed', String(S.flow)); };
$('#b-undo').onclick = undo; $('#b-seed').onclick = () => { audio.ensure(); plant(S.sp, 1 + Math.floor(Math.random() * 99999), SPECIES[S.sp].years); };
$('#b-trait').onclick = (e) => { const p = $('#trait'); p.hidden = !p.hidden; $('#sealer').hidden = true; e.currentTarget.setAttribute('aria-expanded', String(!p.hidden)); };
for (const [id, k] of [['#p-ang', 'ang'], ['#p-len', 'len']]) $(id).oninput = (e) => { S.par[k] = tree.par[k] = +e.target.value; tree.rest(); }; $('#p-wind').oninput = (e) => { S.wind = +e.target.value; };
$('#b-seal').onclick = () => { $('#trait').hidden = true; $('#b-trait').setAttribute('aria-expanded', 'false'); $('#sealer').hidden = !$('#sealer').hidden; if (!$('#sealer').hidden) $('#seal-in').focus(); };
$('#sealer').onsubmit = (e) => { e.preventDefault(); audio.ensure(); S.name = [...$('#seal-in').value.trim()].slice(0, 4).join(''); $('#sealer').hidden = true; stamp(); };
async function stamp() { const c = $('#seal'), q = $('#when').getBoundingClientRect(); c.style.top = `${q.bottom + 12}px`; c.classList.remove('on'); if (!S.name) return; await document.fonts.load('700 60px "Gowun Batang"', S.name); drawSeal(c.getContext('2d'), 160); void c.offsetWidth; c.classList.add('on'); audio.tone({ freq: 130, slideTo: 55, dur: .14, gain: .3 }); audio.noise({ dur: .05, freq: 500, gain: .15 }); haptic(25); }
function drawSeal(g, s) { g.clearRect(0, 0, s, s); const k = s / 160, r = rng(S.name.charCodeAt(0)), t = [...S.name], n = t.length; g.fillStyle = '#b23220'; g.beginPath(); g.roundRect(6 * k, 6 * k, 148 * k, 148 * k, 12 * k); g.fill(); g.fillStyle = '#f6eddb'; g.textAlign = 'center'; g.textBaseline = 'middle'; const fs = n === 1 ? 104 : n === 2 ? 70 : 64; g.font = `700 ${fs * k}px "Gowun Batang",serif`; const at = n === 1 ? [[80, 84]] : n === 2 ? [[80, 46], [80, 118]] : [[114, 46], [114, 118], [46, n === 3 ? 82 : 46], [46, 118]]; t.forEach((c, i) => g.fillText(c, at[i][0] * k, at[i][1] * k)); g.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 90; i++) { g.globalAlpha = r(); g.beginPath(); g.arc(r() * s, r() * s, r() * 1.9 * k, 0, 7); g.fill(); } g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; }
$('#b-save').onclick = async () => {
  if (!ink) return; S.hot = null; draw(0); const t = Math.max(0, (cam.y - (Math.max(...tree.nodes.map((n) => n.y1)) + 70) * cam.s)), b = cam.y + 640 * potS() * .33 * cam.s, w = Math.min(W, (b - t) * .86), k = dpr, c = document.createElement('canvas'); c.width = Math.round(w * k); c.height = Math.round((b - t) * k); const g = c.getContext('2d'); g.drawImage(cv, (cam.x - w / 2) * k, t * k, w * k, (b - t) * k, 0, 0, c.width, c.height);
  await document.fonts.load('40px "Nanum Brush Script"', '나무'); g.scale(k, k); g.fillStyle = '#25211c'; g.font = '30px "Nanum Brush Script"'; g.textAlign = 'center'; [...label()].forEach((ch, i) => g.fillText(ch === ',' ? '' : ch, w - 30, 44 + i * 27)); if (S.name) { const q = document.createElement('canvas'); q.width = q.height = 160; drawSeal(q.getContext('2d'), 160); g.drawImage(q, w - 50, 52 + label().length * 27, 40, 40); }
  c.toBlob((bl) => { const a = document.createElement('a'); a.href = URL.createObjectURL(bl); a.download = `ink-tree-${S.seed}.png`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); WonderLab.toast('그림을 저장했어요.'); });
};
const encode = () => `#1.${S.sp}.${S.seed.toString(36)}.${tree.year}.${Math.round(S.par.ang * 100)}.${Math.round(S.par.len * 100)}.${Math.round(S.season * 100)}.${tree.ops.map((o) => `${o.y.toString(36)}${o.k}${o.id.toString(36)}${o.k === 'b' ? `~${Math.round(o.v * 100)}` : ''}`).join('_')}.${encodeURIComponent(S.name)}`;
function decode(h) { const m = h.match(/^#1\.(\w+)\.(\w+)\.(\d+)\.(\d+)\.(\d+)\.(\d+)\.([^.]*)\.(.*)$/); if (!m || !SPECIES[m[1]]) return false; try { S.sp = m[1]; S.seed = parseInt(m[2], 36); S.par = { ang: clamp(m[4] / 100, .5, 1.5), len: clamp(m[5] / 100, .7, 1.3) }; const ops = (m[7] ? m[7].split('_') : []).slice(0, 400).map((s) => { const q = s.match(/^(\w)([cb])(\w+?)(?:~(-?\d+))?$/); return q && { y: parseInt(q[1], 36), k: q[2], id: parseInt(q[3], 36), v: (+q[4] || 0) / 100 }; }).filter(Boolean); S.name = [...decodeURIComponent(m[8])].slice(0, 4).join(''); tree = Tree.replay(S.sp, S.seed, S.par, Math.min(+m[3], 35), ops); S.season = clamp(m[6] / 100, 0, 3.99); S.intro = 0; falling.length = fallen.length = 0; redoUI(); if (S.name) stamp(); return true; } catch { return false; } }
$('#b-share').onclick = () => { if (S.intro) return; history.replaceState(null, '', encode()); WonderLab.share({ title: '먹으로 키우는 나무', text: `${yearName(tree.year)} 된 ${SPECIES[S.sp].n}를 보내요.` }); };
audio.bindMute($('#b-mute')); const label = () => `${yearName(tree.year)} ${SEASON[Math.min(3, Math.floor(S.season))]}`;

/* ---------- 그리기 ---------- */
const tan = (n) => { const p = n.par, a = p ? p.a + (n.a - p.a) * (n.ord === p.ord ? .5 : .82) : n.a, m = n.kids.find((k) => k.ord === n.ord), b = m ? n.a + (m.a - n.a) * .5 : n.a; return [Math.sin(a), Math.cos(a), Math.sin(b), Math.cos(b)]; };
const maxTip = { plum: 1, pine: 1, maple: 1, willow: 2 };
let lastS = .3;
function leavesOf(n, X, tint = 1) { // 계절에 따른 잎과 꽃. X: 좌표 바꾸기(잘린 가지용)
  if (n.tip > maxTip[S.sp] || n.g < .25) return; const s = S.season, sp = S.sp, C = COL[sp], fwd = s > lastS && s - lastS < .25, cnt = sp === 'willow' ? 6 : sp === 'pine' ? 3 : 5;
  for (let i = 0; i < cnt; i++) {
    const L = n.leaves[i], u = L.t, wx = n.x + (n.x1 - n.x) * u, wy = n.y + (n.y1 - n.y) * u, [x, y, rot] = X ? X(wx, wy) : [wx, wy, 0], fl = Math.sin(S.t * (2.2 + L.z) + L.p + wx * .02) * .16 * (S.wind + S.gust), bt = L.z < .4 ? ink.back : ink.front;
    if (sp === 'pine') { const c = mix(mix(C[0], C[1], L.c), C[2][0], sm(2, 3, s) * .5), z = (25 + L.z * 11) * n.g, a = n.a * .35 + L.s * (.25 + L.a * .7) + fl * .5 + rot; bt.push(x, y, a, z, 6, 0, 1.25, 0, c[0], c[1], c[2], .93 * tint); if (snow > .02 && L.z > .3) ink.front.push(x, y + z * .55, 0, z * .62 * Math.min(1, snow * 1.3), 8, .5, 1.25, 0, .985, .975, .955, snow * .95 * tint); continue; }
    if (sp === 'plum') { // 잎보다 먼저 피는 꽃
      const sw = s > 3.7 ? s - 4 : s, o = sm(-.25 + L.d * .25, .02 + L.d * .30, sw), end = .52 + L.c * .42; if (o > .02 && sw < end && i < 4) { const bud = o < .55, k = L.a < .28 ? 2 : L.a < .55 ? 1 : 0, z = (k === 2 ? 9 : 14.5 + L.z * 4) * (.35 + .65 * o), c = mix(PETAL[0], PETAL[1], L.c * .75), cc = bud || k === 2 ? mix(c, ROUGE, .55) : c; (L.z < .25 ? ink.back : ink.front).push(x, y, n.a + L.s * (.5 + L.a) + fl * .4 + rot, z, bud ? 2 : k, k === 0 && !bud ? .48 : 0, 1, 0, cc[0], cc[1], cc[2], .97 * tint); }
      else if (fwd && !X && sw >= end && lastS < end && i < 4) shed(x, y, 3, mix(PETAL[0], PETAL[1], .4), 7);
    }
    const st = sp === 'plum' ? .62 : .02, un = sm(st + L.d * .28, st + .28 + L.d * .30, s), out = 2.45 + L.d * .50; if (un < .02) continue; if (s >= out) { if (fwd && !X && lastS < out) shed(x, y, sp === 'maple' ? 5 : sp === 'willow' ? 7 : 4, mix(C[2][0], C[2][1], L.c), sp === 'willow' ? 15 : 14); continue; }
    const c = mix(mix(C[0], C[1], sm(.7, 1.6, s) * (.6 + .4 * L.c)), mix(C[2][0], C[2][1], L.c), sm(1.75 + L.d * .35, 2.2 + L.d * .35, s)); let a, z, id; if (sp === 'willow') { const down = Math.PI * (n.a > 0 ? 1 : -1); a = lerp(n.a, down, .55) + L.s * .42 + fl; z = 15 + L.z * 8; id = 7; } else if (sp === 'maple') { a = n.a * .6 + L.s * (.5 + L.a * 1.3) + fl; z = 14.5 + L.z * 7; id = 5; } else { a = n.a + L.s * (.6 + L.a * .6) + fl; z = 13 + L.z * 7; id = 4; }
    bt.push(x, y, a + rot, z * un * (.5 + .5 * n.g), id, 0, 1, 0, c[0], c[1], c[2], .90 * tint);
  }
}
function shed(x, y, id, c, z) { if (fallen.length < 420) fallen.push({ x, y, id, c, z, a: Math.random() * 6, w: (Math.random() - .5) * 4, p: Math.random() * 6, vy: -8, t: 0, land: null }); }
let snow = 0; const flakes = Array.from({ length: 130 }, () => ({ x: Math.random() * 2 - 1, y: Math.random(), z: .4 + Math.random() * .8, p: Math.random() * 6 }));
function draw(dt) {
  if (!ink) return; const { segs, back, front } = ink; segs.n = back.n = front.n = 0; const s = S.season, hotSet = S.hot && (!S.drag || !S.drag.on) && tree.nodes.includes(S.hot) ? tree.subtree(S.hot) : null; snow = sm(3.05, 3.4, s) * (1 - sm(3.75, 3.98, s));
  const seg = (a, t, r0, r1, ph, h) => segs.push(a[0], a[1], a[2], a[3], t[0], t[1], t[2], t[3], r0, r1, ph, h);
  for (const f of falling) { const c = Math.cos(f.rot), q = Math.sin(f.rot), X = (x, y) => { const dx = x - f.px, dy = y - f.py; return [f.px + f.x + dx * c + dy * q, f.py + f.y - dx * q + dy * c, f.rot]; }; for (const m of f.segs) { const [x0, y0] = X(m.a[0], m.a[1]), [x1, y1] = X(m.a[2], m.a[3]), t = m.t; seg([x0, y0, x1, y1], [t[0] * c + t[1] * q, -t[0] * q + t[1] * c, t[2] * c + t[3] * q, -t[2] * q + t[3] * c], m.r[0], m.r[1], m.ph, 0); leavesOf(m.n, X, clamp(2 - f.t * 1.2)); } }
  for (let i = tree.nodes.length - 1; i >= 0; i--) { const n = tree.nodes[i]; if (n.g <= .01) continue; const root = !n.par, r0 = root ? n.r * 1.75 : Math.min(n.par.r, n.r * (n.ord === n.par.ord ? 1.25 : 1.12)); seg([n.x, root ? -16 : n.y, n.x1, n.y1], tan(n), r0, n.r, n.ph, hotSet?.has(n) ? 1 : 0); }
  for (const n of tree.nodes) leavesOf(n, null);
  for (const f of fallen) front.push(f.x, f.y, f.a, f.z, f.id, .5, 1, 0, f.c[0], f.c[1], f.c[2], .92 * clamp(f.fade ?? 1));
  if (snow > .01) { const hw = W / 2 / cam.s, hh = H / cam.s, y0 = (cam.y - H) / cam.s; for (const f of flakes) { const y = y0 + hh * (((f.y - S.t * .055 * f.z) % 1 + 1) % 1), x = hw * f.x + Math.sin(S.t * .8 * f.z + f.p) * 16; front.push(x, y, 0, 6.5 * f.z / cam.s + 1, 9, .5, 1, 0, 1, .995, .98, snow * .95); } }
  ink.draw({ cam: [cam.x * dpr, cam.y * dpr, cam.s * dpr], px: dpr, win: sm(2.8, 3.3, s) * (1 - sm(3.75, 4, s)), spr: 1 - sm(.6, 1.2, s), ground: (cam.y + 60) * dpr, snow, potS: potS() });
}
let when = '';
function render(_, dt, t) {
  S.t += dt * (reduced() ? .35 : 1); S.clock += dt; const before = S.season;
  if (S.intro) { if (S.clock > S.next) { newYear(); S.intro--; S.next = S.clock + (reduced() ? .05 : .62); } } else if (S.skip) { S.season += dt * (S.season < 3 ? 1.5 : .9); if (S.season >= 4) { S.season = 0; S.skip = 2; newYear(); } if (S.skip === 2 && S.season > .42) S.skip = 0; } else if (S.flow) { S.season += dt * 4 / 44; if (S.season >= 4) { S.season = 0; newYear(); } }
  if (Math.floor(before) !== Math.floor(S.season)) pluck(0, .07); S.gust = damp(S.gust, 0, .8, dt); tree.pose(S.clock, S.wind + S.gust * 1.6, S.t, dt); fit(Math.min(1, dt * 1.4));
  for (let i = falling.length - 1; i >= 0; i--) { const f = falling[i]; f.t += dt; f.vy -= 620 * dt * Math.min(1, f.t * 3); f.x += f.vx * dt; f.y += f.vy * dt; f.rot += f.w * dt * Math.min(2, f.t * 3); if (f.py + f.y < -H / cam.s) falling.splice(i, 1); }
  const w = S.wind + S.gust * 2; for (let i = fallen.length - 1; i >= 0; i--) { const f = fallen[i]; f.t += dt; if (!f.land) { f.vy = damp(f.vy, -34 - f.z, 2, dt); f.x += (Math.sin(f.t * 2.4 + f.p) * 26 + w * 24) * dt; f.y += f.vy * dt; f.a += (Math.cos(f.t * 2.4 + f.p) * 1.6 + f.w * .3) * dt; const ps = potS(), on = Math.abs(f.x) < 205 * ps, fl = on ? (8 + 24 * Math.cos(f.x / (205 * ps) * 1.5)) * ps : -(148 + (f.p * 9 % 16)) * ps; if (f.y < fl && f.y > fl - 24) { f.land = 1; f.y = fl; f.a = (f.p % 1 > .5 ? 1 : -1) * (1.2 + f.p % .5); } else if (f.y < -300) fallen.splice(i, 1); } else if (S.season < 2 && f.t > 7 || (S.season > 3.3 && f.t > 3) || f.t > 60) { f.fade = (f.fade ?? 1) - dt * .5; if (f.fade <= 0) fallen.splice(i, 1); } }
  draw(dt); lastS = S.season; if (document.activeElement !== $('#season') || S.skip || S.flow) $('#season').value = S.season; const l = label(); if (l !== when) { when = l; $('#when').textContent = l; $('#seal').style.top = `${$('#when').getBoundingClientRect().bottom + 12}px`; } cv.style.cursor = S.hot ? 'pointer' : 'default';
}
if (!decode(location.hash)) { const k = 'plum'; plant(k, S.seed, SPECIES[k].years); } resize(); redoUI(); loop({ render });
window.__lab = { S, get tree() { return tree; }, cam, plant, encode, decode, Tree, pick, falling, fallen, screen: (n, u = .5) => [cam.x + (n.x + (n.x1 - n.x) * u) * cam.s, cam.y - (n.y + (n.y1 - n.y) * u) * cam.s] };
