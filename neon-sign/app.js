import { $, $$, clamp, lerp, rng, reduced, fitCanvas, pointIn, audio, loop, haptic, savePNG, shader } from '../lib/kit.js';
import { glyph, ICONS, bend } from './glyph.js';
import { hang, sound, front } from './alley.js';

/* ---------- 빛깔: 주홍은 네온 그대로, 나머지는 대개 아르곤·수은 빛에 형광 가루나 색유리를 더한 것 ---------- */
const GAS = [
  { n: '주홍', c: [1, 0.17, 0.035], css: '#ff5a2a', t: '네온 기체 그대로의 빛이에요.' }, { n: '분홍', c: [1, 0.16, 0.42], css: '#ff6fae', t: '형광 가루를 바른 관이에요.' }, { n: '노랑', c: [1, 0.5, 0.04], css: '#ffc53d', t: '노란 색유리로 거른 빛이에요.' },
  { n: '초록', c: [0.08, 0.95, 0.22], css: '#4be07a', t: '초록 형광 가루를 바른 관이에요.' }, { n: '하늘', c: [0.12, 0.72, 1], css: '#6fd8ff', t: '아르곤과 수은 빛에 형광 가루를 더했어요.' }, { n: '파랑', c: [0.07, 0.2, 1], css: '#5b82ff', t: '아르곤에 수은을 조금 넣은 빛이에요.' }, { n: '하양', c: [1, 0.78, 0.55], css: '#ffeed6', t: '따뜻한 흰빛 형광 가루를 바른 관이에요.' }
];
const ICN = Object.keys(ICONS);
const DEF = { t: '골목 식당', c: [0, 0, 0, 6, 6], i: 5, ic: 4, f: 0, fc: 2, bad: [], rain: 1, done: [] };
const SAVE = 'wl_neon-sign'; let S = { ...DEF };
const clean = (o) => { const n = (v, m, d) => (Number.isInteger(v) && v >= 0 && v < m ? v : d), arr = (a, m) => (Array.isArray(a) ? a.filter((v) => Number.isInteger(v) && v >= 0 && v < m).slice(0, 12) : []); return { t: typeof o.t === 'string' ? [...o.t].slice(0, 12).join('') : DEF.t, c: arr(o.c, 7), i: n(o.i, ICN.length, 0), ic: n(o.ic, 7, 4), f: n(o.f, 2, 0), fc: n(o.fc, 7, 2), bad: arr(o.bad, 14), rain: n(o.rain, 2, 1), done: arr(o.done, 20) }; };
const b64 = (s) => btoa(String.fromCharCode(...new TextEncoder().encode(s))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''), unb = (s) => new TextDecoder().decode(Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0)));
try { const s = JSON.parse(localStorage.getItem(SAVE)); if (s) S = clean(s); } catch { /* 새로 시작 */ }
if (location.hash.startsWith('#s=')) { try { S = { ...clean(JSON.parse(unb(location.hash.slice(3)))), done: S.done }; } catch { /* 깨진 링크 */ } }
const keep = () => { try { localStorage.setItem(SAVE, JSON.stringify(S)); } catch { /* 저장 불가 */ } };
const chars = () => [...S.t], colorAt = (i) => S.c[i] ?? S.c.at(-1) ?? 0;

/* ---------- 간판 짜기 ---------- */
const cv = $('#stage'); let W = 1, H = 1, view = null, L = null, G = [], tw = 8, meters = 0, sel = -1, power = true, dirty = true, D = [], F = null, party = null;
function layout() {
  const small = W <= 1000, box = $('#box').getBoundingClientRect(), gy = small ? Math.max(box.top - Math.min(76, H * 0.09), H * 0.44) : H * 0.8, tk = $('#ticket'), top = small ? (tk.hidden ? 84 : tk.offsetTop + tk.offsetHeight + 16) : 96, bottom = gy - (small ? 58 : 84), aw = small ? W * 0.86 : Math.min(W * 0.62, 860);
  if (W >= 600 && W <= 1000 && H <= 500) { const w = box.left, g2 = H * 0.8; L = { small, gy: g2, top: 78, bottom: g2 - 34, cx: w / 2, cy: (44 + g2) / 2, aw: w * 0.86, ah: g2 - 112 }; build(); paintWall(); place(); return; }
  L = { small, gy, top, bottom, cx: small ? W / 2 : W * 0.52, cy: (top + bottom) / 2, aw, ah: bottom - top }; build(); paintWall(); place();
}
function place() { if (!F) return; if (L.small) W < 600 || H > 500 ? F.catAt(W * 0.72, L.gy + 9, 0.92) : F.catAt(160, L.gy + 6, 0.6); else F.catAt(W - 226 + 100, L.gy - 104, 1); }
const gapOf = 0.2;
function build() {
  const items = chars().map((ch, i) => ({ ch, i, g: ch === ' ' ? null : glyph(ch) })).filter((o) => o.g || o.ch === ' '); if (S.i) items.unshift({ icon: true, i: -1, g: { paths: ICONS[ICN[S.i]], w: 1.05 } }, { ch: ' ', i: -2 });
  // 띄어쓴 자리에서 줄을 나눠 가장 크게 걸리는 배치를 고른다
  const words = [[]]; for (const o of items) o.ch === ' ' ? words.push([]) : words.at(-1).push(o); const ws = words.filter((w) => w.length); let best = null;
  const width = (l) => l.reduce((s, w, k) => s + w.reduce((a, o) => a + o.g.w + gapOf, -gapOf) + (k ? 0.5 : 0), 0);
  for (let m = 0; m < 1 << Math.max(0, ws.length - 1); m++) { const lines = [[]]; ws.forEach((w, k) => { if (k && (m >> (k - 1)) & 1) lines.push([]); lines.at(-1).push(w); }); const w = Math.max(0.5, ...lines.map(width)), h = lines.length * 1.32 - 0.32, pad = S.f ? 0.75 : 0, s = Math.min(L.aw / (w + pad), L.ah / (h + pad), L.small ? 150 : 210); if (!best || s > best.s * 1.02) best = { lines, s, w, h }; }
  const old = new Map(G.map((q) => [q.key, q])); G = []; if (!best || !ws.length) { paintGlass(); return; } const s = best.s; tw = L.tw = clamp(s * 0.05, 3.2, 10); let y = L.cy - best.h * s / 2;
  const add = (key, kind, i, paths, x, yy, w) => { const p = paths.map((q) => bend(q, s, s, x, yy, s * 0.13)), o = old.get(key), r = rng(key.length * 97 + i * 31 + 5); G.push({ key, kind, i, pts: p, x0: x, y0: yy, x1: x + w * s, y1: yy + s, lv: o ? o.lv : 0, at: o ? o.at : T + 0.08 + r() * 0.3, seed: r() * 99, t0: o?.t0 ?? 0, t1: o?.t1 ?? 0, run: o?.run ?? 0, amp: 0 }); };
  for (const l of best.lines) { let x = L.cx - width(l) * s / 2; for (const w of l) { for (const o of w) { add(o.icon ? 'icon' + S.i : 'c' + o.i + o.ch, o.icon ? 'icon' : 'ch', o.i, o.g.paths, x, y, o.g.w); x += (o.g.w + gapOf) * s; } x += (0.5 - gapOf) * s; } y += 1.32 * s; }
  if (S.f) { const px = best.w * s / 2 + s * 0.3, py = best.h * s / 2 + s * 0.3, q = [{ p: [[-0.04 * s / px, -1], [-1, -1], [-1, 1], [1, 1], [1, -1], [0.04 * s / px, -1]] }], b = q.map((z) => bend(z, px, py, L.cx, L.cy, s * 0.3)); const o = old.get('frame'); G.push({ key: 'frame', kind: 'frame', i: -3, pts: b, x0: L.cx - px, y0: L.cy - py, x1: L.cx + px, y1: L.cy + py, lv: o?.lv || 0, at: o ? o.at : T + 0.3, seed: 3, t0: o?.t0 ?? 0, t1: o?.t1 ?? 0, run: o?.run ?? 0, amp: 0 }); }
  meters = G.reduce((a, q) => a + q.pts.reduce((b, p) => b + p.len, 0), 0) / s * 0.3; const was = D; const [ex, ey] = L.small ? [W * 0.72, L.gy] : [W - 126, L.gy - 104]; D = hang([...G, { x0: ex - 34, x1: ex + 40, y0: ey - 74, y1: ey + 9 }], L.small ? { x0: 8, x1: (W < 600 ? W - 26 : L.cx * 2 - 8), y0: W < 600 ? 62 : 66, y1: L.gy - 44 } : { x0: 232, x1: W - 74, y0: 74, y1: L.gy - 96 }, L.small); for (const d of D) { const o = was.find((q) => q.key === d.key); if (o) Object.assign(d, { on: o.on, c: o.c, at: o.at, lv: o.lv, t0: o.t0, t1: o.t1, run: o.run }); }
  paintGlass(); dirty = true;
}
const hue = (q) => { const c = q.kind === 'deco' ? q.c : colOf(q); return party && !reduced() ? (c + party.b + (q.ord ?? q.i) * 3 + 14) % 7 : c; };
const colOf = (q) => (q.kind === 'icon' ? S.ic : q.kind === 'frame' ? S.fc : colorAt(q.i)), isBad = (q) => S.bad.includes(q.kind === 'icon' ? 12 : q.kind === 'frame' ? 13 : q.i), badId = (q) => (q.kind === 'icon' ? 12 : q.kind === 'frame' ? 13 : q.i);
const trace = (x, p, run = 1) => { const n = Math.max(2, Math.ceil(p.pts.length * run)); x.beginPath(); x.moveTo(...p.pts[0]); for (let i = 1; i < n; i++) x.lineTo(...p.pts[i]); return p.pts[n - 1]; };

/* ---------- 벽·유리관·빛 그림 (2D로 그려 셰이더에 넘긴다) ---------- */
const mk = () => { const c = document.createElement('canvas'); return [c, c.getContext('2d')]; };
const [wallC, wx] = mk(), [glassC, gx] = mk(), [lineC, lx] = mk(); let up = { wall: false, glass: false };
const size = (c, x) => { const k = Math.min(view.dpr, 1.6); c.width = Math.max(2, W * k); c.height = Math.max(2, H * k); x.setTransform(c.width / W, 0, 0, c.height / H, 0, 0); };
let glow = []; // 창처럼 늘 켜진 빛
function paintWall() {
  size(wallC, wx); const x = wx, r = rng(21), gy = L.gy, bw = L.small ? 44 : 58, bh = L.small ? 15 : 19; glow = [];
  x.fillStyle = '#5b554f'; x.fillRect(0, 0, W, H);
  for (let j = 0; j * bh < gy + bh; j++) for (let i = -1; i * bw < W; i++) { const v = r(), k = 0.78 + r() * 0.4; if (v < 0.03) continue; x.fillStyle = `rgb(${(v < 0.12 ? 92 : 122 + r() * 26) * k},${(v < 0.12 ? 58 : 74 + r() * 14) * k},${(v < 0.12 ? 52 : 60 + r() * 10) * k})`; x.beginPath(); x.roundRect(i * bw + (j % 2) * bw / 2 + 1.4, gy - (j + 1) * bh + 1.4, bw - 2.8, bh - 2.8, 1.5); x.fill(); x.fillStyle = 'rgba(255,220,200,.13)'; x.fillRect(i * bw + (j % 2) * bw / 2 + 2, gy - (j + 1) * bh + 1.6, bw - 4, 1); }
  // 빗물 자국
  for (let i = 0; i < W / 26; i++) { const a = r() * W, l = 60 + r() * 260, q = x.createLinearGradient(0, 0, 0, l); q.addColorStop(0, `rgba(20,16,16,${0.1 + r() * 0.2})`); q.addColorStop(1, 'rgba(20,16,16,0)'); x.fillStyle = q; x.fillRect(a, 0, 4 + r() * 22, l); }
  // 처마
  x.fillStyle = '#2b2b2a'; x.fillRect(0, 0, W, L.small ? 12 : 16); x.fillStyle = '#514e49'; for (let i = 0; i < W; i += 14) x.fillRect(i, 0, 7, L.small ? 9 : 12);
  const pipe = (a) => { const q = x.createLinearGradient(a, 0, a + 11, 0); q.addColorStop(0, '#4d4a3a'); q.addColorStop(0.35, '#d1c17c'); q.addColorStop(1, '#4d432a'); x.fillStyle = 'rgba(0,0,0,.4)'; x.fillRect(a + 8, 12, 8, gy - 12); x.fillStyle = q; x.fillRect(a, 10, 11, gy - 10); x.fillStyle = '#77746b'; for (let y = 60; y < gy; y += 130) x.fillRect(a - 4, y, 19, 7); };
  if (L.small) pipe(W - 20);
  else {
    // 미닫이문: 젖빛 유리 너머 노란 불
    const dx = 44, dw = 168, dy = gy - 330; x.fillStyle = '#2e2019'; x.fillRect(dx - 10, dy - 12, dw + 20, 342); x.fillStyle = '#6b4a31'; x.fillRect(dx, dy, dw, 330); for (let a = 0; a < 2; a++) for (let b = 0; b < 3; b++) { const px = dx + 10 + a * 79, py = dy + 12 + b * 66; x.fillStyle = '#8c7a5c'; x.fillRect(px, py, 69, 58); glow.push([px, py, 69, 58]); } x.fillStyle = '#4c3322'; for (let a = 0; a < 2; a++) { x.fillRect(dx + 10 + a * 79, dy + 216, 69, 102); x.fillStyle = 'rgba(0,0,0,.35)'; x.fillRect(dx + 16 + a * 79, dy + 224, 57, 86); x.fillStyle = '#4c3322'; } x.fillStyle = '#22170f'; x.fillRect(dx + 82, dy, 5, 330);
    pipe(W - 60);
    // 실외기 (고양이는 alley.js)
    const ax = W - 226, ay = gy - 104; x.fillStyle = 'rgba(0,0,0,.45)'; x.fillRect(ax + 8, ay + 10, 146, 100); x.fillStyle = '#b9b5a8'; x.fillRect(ax, ay, 146, 98); x.fillStyle = '#8d897d'; x.fillRect(ax, ay + 88, 146, 10); x.fillStyle = '#3a3a38'; x.beginPath(); x.arc(ax + 50, ay + 48, 37, 0, 7); x.fill(); x.strokeStyle = '#99958a'; x.lineWidth = 2; for (let k = 8; k < 38; k += 7) { x.beginPath(); x.arc(ax + 50, ay + 48, k, 0, 7); x.stroke(); } for (let k = 0; k < 6; k++) { x.fillStyle = '#8f8b80'; x.fillRect(ax + 98, ay + 18 + k * 10, 38, 3); }
  }
  // 바닥: 젖은 콘크리트
  let q = x.createLinearGradient(0, gy, 0, H); q.addColorStop(0, '#4b4844'); q.addColorStop(1, '#2d2b2a'); x.fillStyle = q; x.fillRect(0, gy, W, H - gy); x.fillStyle = '#6d6861'; x.fillRect(0, gy - 7, W, 8); x.strokeStyle = 'rgba(0,0,0,.5)'; x.lineWidth = 1.4; for (let i = -4; i < 14; i++) { x.beginPath(); x.moveTo(W / 2 + (i - 5) * 120, gy); x.lineTo(W / 2 + (i - 5) * 330, H); x.stroke(); }
  // 화분과 빨간 고무 대야
  const pots = L.small ? [[W * 0.13, 0.7, 0], [W * 0.29, 0.6, 1]] : [[292, 1, 0], [366, 0.85, 1], [W - 268, 0.8, 1], [W - 330, 0.95, 0]];
  for (const [a, k, ty] of pots) { x.save(); x.translate(a, gy + 6); x.scale(k, k); x.fillStyle = 'rgba(0,0,0,.4)'; x.beginPath(); x.ellipse(4, 0, 36, 6, 0, 0, 7); x.fill(); x.fillStyle = ty ? '#a94a2c' : '#a3201c'; x.beginPath(); ty ? (x.moveTo(-22, -40), x.lineTo(22, -40), x.lineTo(16, 0), x.lineTo(-16, 0)) : (x.moveTo(-36, -28), x.lineTo(36, -28), x.lineTo(28, 0), x.lineTo(-28, 0)); x.fill(); x.fillStyle = 'rgba(255,190,160,.35)'; x.fillRect(ty ? -24 : -38, ty ? -42 : -30, ty ? 48 : 76, 5); const g0 = ty ? -40 : -28; for (let i = 0; i < (ty ? 13 : 24); i++) { const t = (r() - 0.5) * 2.2, l = 26 + r() * (ty ? 44 : 30), bx = (r() - 0.5) * (ty ? 30 : 58); x.strokeStyle = `rgb(${40 + r() * 40},${78 + r() * 50},${38 + r() * 26})`; x.lineWidth = 5; x.beginPath(); x.moveTo(bx, g0); x.quadraticCurveTo(bx + t * 8, g0 - l * 0.7, bx + t * l * 0.6, g0 - l + Math.abs(t) * 12); x.stroke(); } x.restore(); }
  up.wall = true;
}
/** 불 꺼진 유리관과 받침, 벽에 진 그림자 */
function tubes(x, list, tw) {
  x.save(); x.translate(tw * 0.75, tw * 0.95); x.strokeStyle = 'rgba(8,4,4,.4)'; x.lineWidth = tw * 1.15; for (const q of list) for (const p of q.pts) { trace(x, p); x.stroke(); } x.restore();
  for (const q of list) for (const p of q.pts) {
    const n = p.pts.length; for (const u of p.len > tw * 9 ? [0.22, 0.78] : [0.5]) { const a = p.pts[Math.min(n - 1, Math.round(u * (n - 1)))]; x.fillStyle = '#1a1817'; x.fillRect(a[0] - tw * 0.95, a[1] - tw * 0.95, tw * 1.9, tw * 1.9); x.fillStyle = '#5b5751'; x.fillRect(a[0] - tw * 0.95, a[1] - tw * 0.95, tw * 1.9, tw * 0.35); }
    x.strokeStyle = 'rgba(166,170,168,.92)'; x.lineWidth = tw; trace(x, p); x.stroke(); x.strokeStyle = 'rgba(222,226,222,.9)'; x.lineWidth = tw * 0.62; x.stroke(); x.save(); x.translate(-tw * 0.16, -tw * 0.2); x.strokeStyle = 'rgba(255,255,255,.95)'; x.lineWidth = tw * 0.16; x.stroke(); x.restore();
    // 양 끝 전극: 검게 칠한 자리
    for (const [a, b] of [[p.pts[0], p.pts[1]], [p.pts[n - 1], p.pts[n - 2]]]) { const d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, k = tw * 0.9 / d; x.strokeStyle = '#121010'; x.lineWidth = tw * 1.12; x.beginPath(); x.moveTo(...a); x.lineTo(a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k); x.stroke(); }
  }
}
function paintGlass() {
  size(glassC, gx); const x = gx; x.clearRect(0, 0, W, H); x.lineCap = 'round'; x.lineJoin = 'round';
  // 뒤로 늘어지는 전선, 받침, 벽에 진 그림자
  x.strokeStyle = 'rgba(12,10,10,.85)'; x.lineWidth = Math.max(1.4, tw * 0.22); const line = [...G].filter((q) => q.kind !== 'frame'); for (let i = 0; i < line.length; i++) { const a = line[i].pts.at(-1).pts.at(-1), n = line[i + 1]?.pts[0].pts[0]; x.beginPath(); x.moveTo(...a); if (n && Math.abs(n[1] - a[1]) < 160) x.quadraticCurveTo((a[0] + n[0]) / 2, Math.max(a[1], n[1]) + tw * 5, ...n); else x.quadraticCurveTo(a[0] + 10, a[1] + 40, a[0] + 6, L.gy - 6); x.stroke(); }
  for (const q of D) tubes(x, [q], q.w); tubes(x, G, tw);
  up.glass = true;
}
function paintLight() {
  const x = lx; if (lineC.width !== wallC.width || lineC.height !== wallC.height) size(lineC, lx); x.globalCompositeOperation = 'source-over'; x.fillStyle = '#000'; x.fillRect(0, 0, W, H); x.lineCap = 'butt'; x.lineJoin = 'round';
  for (const [a, b, w, h] of glow) { const q = x.createLinearGradient(0, b, 0, b + h); q.addColorStop(0, 'rgb(104,62,22)'); q.addColorStop(1, 'rgb(78,42,13)'); x.fillStyle = q; x.fillRect(a, b, w, h); }
  x.globalCompositeOperation = 'lighter';
  // 빛은 전극에서 전극으로 달려가고, 붙는 순간에는 관보다 굵게 번쩍인다
  for (const q of [...D, ...G]) { if (q.lv < 0.004) continue; const tw = q.w || L.tw, c = GAS[hue(q)].c, k = Math.min(1, q.lv), ex = clamp(q.lv - 1, 0, 1), s = (m, w) => `rgb(${c.map((v) => Math.round(clamp(lerp(v, 1, w) * k * m) * 255))})`; for (const p of q.pts) { const e = trace(x, p, q.run); if (ex > 0.02) { x.strokeStyle = s(ex * 0.55, 0.05); x.lineWidth = tw * (1.2 + ex * 1.5); x.stroke(); } x.strokeStyle = s(0.62, 0); x.lineWidth = tw; x.stroke(); x.strokeStyle = s(0.5, 0.13); x.lineWidth = tw * 0.52; x.stroke(); x.strokeStyle = s(0.34 + ex * 0.4, 0.5 + ex * 0.3); x.lineWidth = tw * (0.24 + ex * 0.3); x.stroke(); if (q.run < 0.99) { x.fillStyle = '#fff'; x.beginPath(); x.arc(e[0], e[1], tw * 0.9, 0, 7); x.fill(); } } }
}

/* ---------- 셰이더 ---------- */
const gl = shader(cv, { preserveDrawingBuffer: false }); let prog = null;
const BLUR = 'uniform sampler2D uTex;uniform vec2 uDir;void main(){vec3 s=texture(uTex,uv).rgb*.1964;float w[4]=float[](.1748,.1210,.0656,.0404);for(int i=0;i<4;i++){vec2 d=uDir*float(i+1);s+=(texture(uTex,uv+d).rgb+texture(uTex,uv-d).rgb)*w[i];}o=vec4(s,1);}';
const SCENE = `
uniform sampler2D uWall,uGlass,uLine,uB1,uB2,uB3;uniform vec2 uRes;uniform float uT,uGy,uRain,uCalm,uSurge;uniform vec4 uW0,uW1,uW2,uW3,uD0,uD1;uniform vec3 uC0,uC1,uC2,uC3;
float h1(vec2 p){p=fract(p*vec2(123.34,345.45));p+=dot(p,p+34.345);return fract(p.x*p.y);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}
vec3 lin(vec3 c){return pow(c,vec3(2.2));}
float lum(vec3 c){return dot(c,vec3(.3,.5,.2));}
vec3 li(vec2 u){return texture(uB1,u).rgb*.55+texture(uB2,u).rgb*1.5+texture(uB3,u).rgb*2.8;}
vec3 ring(vec2 p,float t){vec2 c=floor(p),f=fract(p)-.5;float k=h1(c+3.7),a=fract(t*.55+k);vec2 q=f-(vec2(h1(c),h1(c+9.1))-.5)*.4;float r=length(q),w=sin((r-a*.45)*46.)*smoothstep(.07,0.,abs(r-a*.45))*(1.-a);return vec3(q/max(r,.01)*w,0.);}
vec3 wv(vec4 w,vec3 c,vec2 p){if(w.z<0.)return vec3(0.);float r=length(p-w.xy),d=(r-w.z*1.25)/(.05+w.z*.07);return c*w.w*(exp(-d*d)*exp(-w.z*2.4)*1.5+exp(-r*r*34.)*exp(-w.z*7.)*1.6);}
vec3 waves(vec2 p){return wv(uW0,uC0,p)+wv(uW1,uC1,p)+wv(uW2,uC2,p)+wv(uW3,uC3,p);}
vec2 drop(vec4 w,vec2 p){if(w.z<0.)return vec2(0.);vec2 q=(p-w.xy)*vec2(1.,2.4);float r=length(q),a=w.z*.42;return q/max(r,.004)*sin((r-a)*70.)*smoothstep(.09,0.,abs(r-a))*exp(-w.z*1.9)*w.w;}
void main(){
  vec2 px=1./uRes;float gy=uGy;bool ground=uv.y<gy;vec2 u=uv;
  vec4 W=texture(uWall,vec2(u.x,u.y));vec3 alb=lin(W.rgb);
  float e=lum(texture(uWall,u+vec2(px.x*1.3,0)).rgb)-lum(texture(uWall,u-vec2(px.x*1.3,0)).rgb),f=lum(texture(uWall,u+vec2(0,px.y*1.3)).rgb)-lum(texture(uWall,u-vec2(0,px.y*1.3)).rgb);
  vec3 N=normalize(vec3(-e*2.4,-f*2.4,1.));
  float asp=uRes.x/uRes.y;float d=.018;vec3 L=li(u)*uSurge+waves(vec2(u.x*asp,u.y))*uCalm;float gx=lum(texture(uB2,u+vec2(d,0)).rgb-texture(uB2,u-vec2(d,0)).rgb),gz=lum(texture(uB2,u+vec2(0,d)).rgb-texture(uB2,u-vec2(0,d)).rgb);
  vec2 g=vec2(gx,gz)/(lum(texture(uB2,u).rgb)+.01);float nl=clamp(.8+dot(N.xy,g*2.2)+ (N.z-1.)*.6,.12,2.4);
  vec2 q=(uv-vec2(.12,1.05))*vec2(uRes.x/uRes.y,1.);float lamp=exp(-dot(q,q)*1.15);
  vec3 amb=vec3(.05,.062,.092)+vec3(.62,.36,.17)*lamp*.6*(.9+N.y*.5);
  vec3 col=alb*(amb+L*nl*2.5);
  vec4 G=texture(uGlass,u);col=col*(1.-G.a)+lin(G.rgb/max(G.a,.001))*G.a*(amb*1.7+L*.55+.02);
  vec3 em=texture(uLine,u).rgb*(.7+.3*uSurge);col+=em*em*1.7+em*.42;col+=texture(uB1,u).rgb*.55+texture(uB2,u).rgb*.55+texture(uB3,u).rgb*.34;
  if(ground){
    float dep=(gy-uv.y)/gy;vec2 w=vec2(uv.x*uRes.x/uRes.y,uv.y)*vec2(1.,2.4);
    vec2 n=vec2(ns(w*24.+uT*.35*uCalm),ns(w*27.+9.))-.5;vec3 r=(ring(w*15.,uT)+ring(w*24.+5.,uT*1.13))*uRain*uCalm;r.xy+=(drop(uD0,vec2(uv.x*asp,uv.y))+drop(uD1,vec2(uv.x*asp,uv.y)))*2.6*uCalm;
    vec2 m=vec2(uv.x+n.x*.012*(.4+dep)+r.x*.012,gy+(gy-uv.y)*1.75+n.y*.05*(.3+dep)+r.y*.05);
    vec3 rf=vec3(0);for(int i=0;i<7;i++){vec2 s=m+vec2(0,(float(i)-3.)*.012*(.5+dep));rf+=texture(uLine,s).rgb*.6+texture(uB1,s).rgb*1.6+texture(uB2,s).rgb*1.2;}rf/=7.;
    rf*=uSurge;rf+=waves(vec2(m.x*asp,m.y))*.35*uCalm;vec3 wl=lin(texture(uWall,m).rgb)*(amb+(li(m)*uSurge+waves(vec2(m.x*asp,m.y))*uCalm)*1.4);float wet=.32+.68*smoothstep(.36,.62,ns(w*3.2+4.)+.14*uRain);
    col=alb*(amb*.8+li(vec2(uv.x,gy+.05))*1.1*(1.-dep*.6))*.75+(rf*1.15+wl*.7)*wet*(1.-dep*.35);
  }
  // 빗줄기
  if(uRain>0.){float s=0.;for(int i=0;i<3;i++){float z=1.+float(i)*.7;vec2 p=vec2(uv.x*uRes.x/uRes.y*46.*z+uv.y*2.2,uv.y*2.1*z+uT*(3.6+float(i))*uCalm);float c=floor(p.x),k=h1(vec2(c,float(i)));p.y+=k*19.;float a=fract(p.y),l=step(.72,h1(vec2(c,floor(p.y))));s+=l*smoothstep(.5,.0,abs(fract(p.x)-.5)*2.6)*smoothstep(0.,.07,a)*smoothstep(.2,.07,a)/z;}
    col+=s*uRain*(texture(uB3,uv).rgb*.9+amb*.12+.004);}
  vec2 v=uv-.5;col*=1.-dot(v,v)*.75;col*=1.25;
  col=(col*(2.51*col+.03))/(col*(2.43*col+.59)+.14);col=pow(clamp(col,0.,1.),vec3(1./2.2));col+=(h1(uv*uRes+fract(uT))-.5)*.012;o=vec4(col,1);
}`;
let tex = {}, T1 = null, T2 = null, T3 = null, blurP = null, scale = 1;
function initGL() { if (!gl) return; blurP = gl.program(BLUR); prog = gl.program(SCENE); for (const k of ['wall', 'glass', 'line']) tex[k] = gl.texture(2, 2); }
function put(k, c) { const g = gl.gl; g.bindTexture(g.TEXTURE_2D, tex[k]); g.pixelStorei(g.UNPACK_FLIP_Y_WEBGL, true); g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA8, g.RGBA, g.UNSIGNED_BYTE, c); g.pixelStorei(g.UNPACK_FLIP_Y_WEBGL, false); g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); }
function targets() { if (!gl) return; const g = gl.gl; for (const t of [T1, T2, T3]) if (t) for (const b of [t.read, t.write]) { g.deleteTexture(b.tex); g.deleteFramebuffer(b.fb); } const o = { f: gl.float }, s = (k) => gl.pingpong(Math.max(8, Math.round(W / k)), Math.max(8, Math.round(H / k)), o); T1 = s(3); T2 = s(8); T3 = s(20); }
function blurAll() {
  const run = (src, t, r, n) => { let s = src; for (let i = 0; i < n; i++) { gl.draw(blurP, { uTex: s, uDir: [r / t.w, 0] }, t.write); t.swap(); gl.draw(blurP, { uTex: t.read, uDir: [0, r / t.h] }, t.write); t.swap(); s = t.read; } }; run(tex.line, T1, 1, 2); run(T1.read, T2, 1.3, 2); run(T2.read, T3, 1.5, 3);
}
function draw() {
  if (!gl) return flat(); if (up.wall) { put('wall', wallC); up.wall = false; } if (up.glass) { put('glass', glassC); up.glass = false; }
  if (dirty) { paintLight(); put('line', lineC); blurAll(); dirty = false; }
  gl.draw(prog, { uWall: tex.wall, uGlass: tex.glass, uLine: tex.line, uB1: T1.read, uB2: T2.read, uB3: T3.read, uRes: [W, H], uT: T % 600, uGy: 1 - L.gy / H, uRain: rainLv, uCalm: reduced() ? 0 : 1, uSurge: surge, ...Object.fromEntries(rings.flatMap((w, i) => [['uW' + i, w.v], ['uC' + i, w.c]])), uD0: drops[0], uD1: drops[1] });
}
let fx = null; function flat() { fx ||= cv.getContext('2d'); if (!fx) return; paintLight(); fx.setTransform(1, 0, 0, 1, 0, 0); fx.globalCompositeOperation = 'source-over'; fx.drawImage(wallC, 0, 0, cv.width, cv.height); fx.fillStyle = 'rgba(8,8,14,.72)'; fx.fillRect(0, 0, cv.width, cv.height); fx.drawImage(glassC, 0, 0, cv.width, cv.height); fx.globalCompositeOperation = 'lighter'; for (const b of [26, 8, 0]) { fx.filter = b ? `blur(${b}px)` : 'none'; fx.drawImage(lineC, 0, 0, cv.width, cv.height); } fx.filter = 'none'; }

/* ---------- 불이 붙는 과정과 소리 ---------- */
let T = 0, rainLv = S.rain, hum = null, rainN = null;
function sounds() {
  const c = audio.ensure(); if (!c || hum) return; hum = c.createGain(); hum.gain.value = 0; const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900; for (const [f, a, ty] of [[120, 0.5, 'sawtooth'], [240, 0.22, 'sawtooth'], [60, 0.3, 'sine'], [360.6, 0.12, 'square']]) { const o = c.createOscillator(), g = c.createGain(); o.type = ty; o.frequency.value = f; g.gain.value = a; o.connect(g).connect(lp); o.start(); } lp.connect(hum).connect(audio.master);
  const b = c.createBuffer(1, c.sampleRate * 3, c.sampleRate), d = b.getChannelData(0); let l = 0; for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; l += (w - l) * 0.5; d[i] = l * 0.6 + (Math.random() < 0.0009 ? w * 1.6 : 0); } for (let i = 0; i < 4000; i++) d[i] = lerp(d[d.length - 4000 + i], d[i], i / 4000); const s = c.createBufferSource(), hp = c.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 700; s.buffer = b; s.loop = true; s.loopEnd = 3 - 4000 / c.sampleRate; rainN = c.createGain(); rainN.gain.value = 0; s.connect(hp).connect(rainN).connect(audio.master); s.start();
}
/* 벽을 타고 번지는 빛 넷과 물웅덩이 파문 둘을 돌려쓴다. 좌표는 셰이더의 것(가로는 화면비를 곱한다). */
let surge = 1, bulbs = 0, grandAt = -1, wi = 0, di = 0; const rings = Array.from({ length: 4 }, () => ({ v: [0, 0, -1, 0], c: [1, 1, 1] })), drops = [[0, 0, -1, 0], [0, 0, -1, 0]];
const uvOf = (x, y) => [x / W * (W / H), 1 - y / H], wave = (x, y, k, p = 1) => { const w = rings[wi++ % 4]; w.v = [...uvOf(x, y), 0, p]; w.c = GAS[k].c; }, ripple = (x, y, p = 1) => { drops[di++ % 2] = [...uvOf(x, y), 0, p]; }, panOf = (q) => ((q.x0 + q.x1) / 2 / W - 0.5) * 1.3, mid = (q) => [(q.x0 + q.x1) / 2, (q.y0 + q.y1) / 2];
/** head: 지직거리는 앞부분을 건너뛸 만큼 (0.28이면 바로 붙는다) */
function strike(q, t, head = 0) { q.at = t - head; q.t0 = head > 0.1 ? 1 : 0; q.t1 = 0; q.run = 0; }
const inOrder = () => [...G.filter((q) => q.kind === 'ch'), ...G.filter((q) => q.kind !== 'ch')].map((q, i) => (q.ord = i, q));
function setPower(on) {
  if (power === on) return; power = on; sounds(); audio.noise({ dur: 0.05, gain: 0.4, freq: 900, q: 0.8 }); audio.tone({ freq: on ? 130 : 95, slideTo: 60, type: 'triangle', dur: 0.12, gain: 0.34 }); buzz(18); party = null;
  if (on) { const L2 = inOrder(); L2.forEach((q, i) => strike(q, T + 0.12 + i * 0.15)); grandAt = T + 0.12 + L2.length * 0.15 + 0.55; } else { sound.off(); grandAt = -1; bulbs = 0; for (const d of D) d.on = false; } paint();
}
const buzz = (m) => { if (navigator.userActivation?.hasBeenActive !== false) haptic(m); };
/** 마지막 글자까지 붙은 순간: 골목이 한꺼번에 확 밝아진다 */
function grand(v = 1) {
  surge = 1 + 1.5 * v; for (const q of G) { q.amp = 1.1 * v; if (R() < 0.8) { const p = q.pts[0].pts[0]; F?.spark(p[0], p[1], GAS[colOf(q)].css, 7, 0.9); } } const c = G.length ? colOf(G[Math.floor(G.length / 2)]) : 0; wave(L.cx, L.cy, c, 2.2 * v); ripple(L.cx, L.gy + (H - L.gy) * 0.3, 1.4); F?.hop(1.1); if (audio.ctx) sound.boom(); if (T > 3) buzz([10, 30, 26]);
}
const R = Math.random, BEAT = 60 / 118;
function level(q) {
  if (q.zap > T) { q.run = 1; return R() < 0.55 ? 0.5 : 0.08; } if (!power || T < q.at || (q.kind === 'deco' && !q.on)) return 0; const a = T - q.at; if (reduced()) { q.run = 1; return isBad(q) ? 0.45 : clamp(a * 2); }
  if (!q.t0) { q.t0 = 1; if (audio.ctx) sound.crackle(panOf(q), 0.8); } let v;
  if (a < 0.07) { v = 0.75; q.run = 0.3; } else if (a < 0.18) v = 0.03; else if (a < 0.25) { v = 0.9; q.run = 0.6; } else if (a < 0.36) { v = 0.06; q.run = 0; } else { q.run = clamp((a - 0.36) / (q.kind === 'deco' ? 0.4 : 0.26)); v = 1 + 0.9 * Math.exp(-(a - 0.36) * 4.2); if (!q.t1) { q.t1 = 1; if (audio.ctx) { sound.crackle(panOf(q), 0.6); sound.note(q.kind === 'deco' ? q.i + 5 : q.ord ?? Math.max(0, q.i), panOf(q), q.kind === 'deco' ? 0.7 : 1); } if (T > 1.6) { const p = q.pts[0].pts[0]; F?.spark(p[0], p[1], GAS[hue(q)].css, 5, 0.6); } } }
  if (isBad(q) && a > 0.5) { const n = Math.sin(T * 3.1 + q.seed) + Math.sin(T * 7.7 + q.seed * 2.1) * 0.7 + Math.sin(T * 1.3 + q.seed * 3) * 0.8, s = n > 0.95 ? 0.08 + 0.1 * Math.max(0, Math.sin(T * 41)) : n > 0.7 ? 0.45 : 0.86; if (q.bz !== (s < 0.3)) { q.bz = s < 0.3; if (audio.ctx && Math.random() < 0.7) audio.noise({ dur: 0.045, gain: 0.05, freq: 4200, q: 3, pan: (q.x0 / W - 0.5) * 1.2 }); } v = s; }
  if (party) { const b = party.t / BEAT, f = b % 1, mine = (Math.floor(b) + (q.ord ?? q.i)) % 2 === 0; v *= mine ? 0.7 + 1.1 * Math.exp(-f * 4) : 0.42; }
  return v + (q.amp || 0);
}
/** 골목 잔치: 벽의 작은 네온까지 모두 켜지면 여덟 박 넘게 다 같이 춤춘다 */
function feast() { if (party || !power) return; inOrder(); party = { t: 0, b: 0 }; sounds(); sound.party(BEAT); grand(0.8); paint(); }
function partyStep(dt) {
  party.t += dt; const b = Math.floor(party.t / BEAT); if (b === party.b) return; party.b = b; if (b >= 16) { party = null; bulbs = 0; grand(1.2); for (const d of D) { d.amp = 1; const m = mid(d); F?.spark(...m, GAS[d.c].css, 10, 1.1); } paint(); return; }
  const q = G[b % G.length], m = q ? mid(q) : [L.cx, L.cy]; wave(...m, q ? hue(q) : 0, 1.5); if (b % 2) { surge = Math.max(surge, 1.35); ripple(W * (0.2 + R() * 0.6), L.gy + (H - L.gy) * (0.15 + R() * 0.3), 1.2); } if (q && b % 2 === 0) { const p = q.pts[0].pts[0]; F?.spark(p[0], p[1], GAS[hue(q)].css, 12, 1); } buzz(6);
}
/** 글자에서 튄 전기가 벽의 작은 네온 하나를 깨운다 */
function wake(q, k) { const d = D.filter((z) => !z.on).sort((a, b) => Math.hypot(a.x0 - q.x0, a.y0 - q.y0) - Math.hypot(b.x0 - q.x0, b.y0 - q.y0))[0]; if (!d) { if (++bulbs >= 6 && !party) { bulbs = 0; feast(); } return; } d.on = true; d.c = k; strike(d, T + 0.1, 0.18); F?.arc(mid(q), mid(d), GAS[k].css); if (D.every((z) => z.on)) feastAt = T + 1.1; }
let feastAt = -1;
function frame(_, dt) {
  T += dt; if (!L) return; if (grandAt > 0 && T > grandAt) { grandAt = -1; grand(); } if (feastAt > 0 && T > feastAt) { feastAt = -1; feast(); } if (party) partyStep(dt); surge = 1 + (surge - 1) * Math.exp(-dt * 2.8); for (const w of rings) if (w.v[2] >= 0) { w.v[2] += dt; if (w.v[2] > 2.2) w.v[2] = -1; } for (const w of drops) if (w[2] >= 0) { w[2] += dt; if (w[2] > 2.4) w[2] = -1; }
  let lit = 0, any = false; for (const d of D) { d.amp = (d.amp || 0) * Math.exp(-dt * 4); const v = level(d); if (Math.abs(v - d.lv) > 0.004 || d.run < 1 && d.on) { d.lv = lerp(d.lv, v, 1 - Math.exp(-dt * (v > d.lv ? 60 : 16))); any = true; } }
  for (const q of G) { if (q.amp > 0.004) q.amp *= Math.exp(-dt * 3.4); else q.amp = 0; const v = level(q), n = Math.abs(v - q.lv) < 0.004 ? v : lerp(q.lv, v, 1 - Math.exp(-dt * (v > q.lv ? 60 : 22))); if (n !== q.lv || q.run < 1) { q.lv = n; any = true; } lit += Math.min(1, q.lv); } if (any) dirty = true;
  rainLv = lerp(rainLv, S.rain, 1 - Math.exp(-dt * 2.5)); if (hum) { const c = audio.now; hum.gain.setTargetAtTime(Math.min(0.016, lit / Math.max(1, G.length) * 0.016), c, 0.05); rainN.gain.setTargetAtTime(rainLv * 0.1, c, 0.2); }
  draw(); if (ringEl) mark(); F?.draw(dt, { gy: L.gy, css: GAS[G[0] ? hue(G[0]) : 0].css, lit: power ? lit / Math.max(1, G.length) : 0.12, beat: party ? party.t / BEAT : -1 });
}

/* ---------- 고르기와 버튼 ---------- */
const ringEl = document.createElement('div'); ringEl.style.cssText = 'position:fixed;pointer-events:none;border:0 solid #f3ead9;border-bottom-width:3px;display:none'; document.body.append(ringEl);
let marked = ''; function mark() { const q = G.find((z) => z.key === sel), k = q ? `${q.x0 | 0},${q.y1 | 0}` : ''; if (k === marked) return; marked = k; if (!q) { ringEl.style.display = 'none'; return; } ringEl.style.display = 'block'; ringEl.style.left = q.x0 + 'px'; ringEl.style.top = q.y1 + tw * 1.6 + 'px'; ringEl.style.width = q.x1 - q.x0 + 'px'; }
sel = null; const cur = () => G.find((q) => q.key === sel);
const nameOfQ = (q) => (q.kind === 'ch' ? `‘${chars()[q.i]}’` : q.kind === 'icon' ? ICN[S.i] : '테두리');
function say(t) { const q = cur(), rest = D.filter((d) => !d.on).length; $('#say').textContent = t || (!power ? '스위치를 올리면 글자마다 차례로 불이 붙어요.' : party ? '골목이 다 깨어났어요.' : q ? `${nameOfQ(q)}만 골랐어요. 아래에서 빛깔을 바꿀 수 있어요.` : rest && rest < D.length ? `골목에 불 ${rest}개가 더 기다려요. 글자를 톡톡 눌러 보세요.` : L?.small ? '글자를 톡톡 눌러 보세요. 골목에 불이 켜져요.' : '글자를 톡톡 눌러 보세요. 빛깔이 바뀌고 골목에 불이 하나씩 켜져요.'); }
/** 글자를 톡: 다음 빛깔로 다시 붙고, 벽으로 빛이 번진다 */
function press(q) {
  sel = q.key; const m = mid(q); F?.lookAt(m[0]); if (!power) { q.zap = T + 0.35; sound.crackle(panOf(q), 1); buzz(6); dirty = true; paint(); say('불이 꺼져 있어요. 스위치를 먼저 올려 주세요.'); return; }
  const k = (colOf(q) + 1) % 7; inOrder(); recolor(k); strike(q, T, 0.3); wave(...m, k, 0.55); surge = Math.max(surge, 1.06); F?.spark(...m, GAS[k].css, 9, 0.8); wake(q, k); buzz(10); keep(); paint(); say(`${GAS[k].n} 빛. ${GAS[k].t}`);
}
/** 쓸고 지나가면 실로폰처럼 울린다 */
function strum(q) { const m = mid(q); if (!power) { q.zap = T + 0.25; sound.crackle(panOf(q), 0.6); dirty = true; return; } inOrder(); q.amp = 1; sound.note(q.ord, panOf(q)); wave(...m, colOf(q), 1.2); F?.spark(...m, GAS[colOf(q)].css, 5, 0.6); F?.lookAt(m[0]); buzz(5); if (++strums % 3 === 0) wake(q, colOf(q)); }
let strums = 0;
function recolor(k) { const q = cur(), n = chars().length; if (!q) { S.c = Array(n).fill(k); if (S.f && 0) S.fc = k; } else if (q.kind === 'icon') S.ic = k; else if (q.kind === 'frame') S.fc = k; else { while (S.c.length < n) S.c.push(colorAt(S.c.length)); S.c[q.i] = k; } dirty = true; }
for (const [k, g] of GAS.entries()) { const b = document.createElement('button'); b.type = 'button'; b.setAttribute('role', 'radio'); b.style.setProperty('--c', g.css); b.innerHTML = `<i aria-hidden="true"></i>${g.n}`; b.onclick = () => { sounds(); recolor(k); audio.noise({ dur: 0.03, gain: 0.16, freq: 1800 }); inOrder(); (cur() ? [cur()] : G.filter((z) => z.kind === 'ch')).forEach((q, i) => { strike(q, T + i * 0.09, 0.3); if (!i && power) wave(...mid(q), k, 1.5); }); if (!power) sound.note(k, 0, 0.6); keep(); paint(); say(g.n + ' 빛. ' + g.t); }; $('#gas').append(b); }
for (const [k, n] of ICN.entries()) { const b = document.createElement('button'); b.type = 'button'; b.className = 'k-btn'; b.setAttribute('role', 'radio'); b.textContent = k ? n : '그림 없음'; b.onclick = () => { sounds(); S.i = k; S.bad = S.bad.filter((v) => v !== 12); sel = k ? 'icon' + k : null; build(); keep(); paint(); }; $('#icons').append(b); }
function paint() {
  const q = cur(), c = q ? colOf(q) : colorAt(0), same = q || chars().every((ch, i) => ch === ' ' || colorAt(i) === c); $$('#gas button').forEach((b, k) => b.setAttribute('aria-checked', String(same && k === c))); $$('#icons button').forEach((b, k) => b.setAttribute('aria-checked', String(k === S.i)));
  $('#b-power').setAttribute('aria-pressed', String(power)); $('#b-power span').textContent = power ? '켜짐' : '꺼짐'; $('#b-frame').setAttribute('aria-pressed', String(!!S.f)); $('#b-rain').setAttribute('aria-pressed', String(!!S.rain)); $('#b-bad').setAttribute('aria-pressed', String(q ? isBad(q) : false)); say(); check();
}
$('#text').value = S.t; $('#text').oninput = (e) => { S.t = [...e.target.value].slice(0, 12).join(''); S.bad = S.bad.filter((v) => v >= 12 || v < chars().length); sel = null; build(); keep(); paint(); const miss = chars().filter((c) => c !== ' ' && !glyph(c)); if (!miss.length && chars().length) say(`글자 높이가 30cm라면 유리관이 ${meters.toFixed(1)}m쯤 들어요.`); if (miss.length) say(`‘${miss[0]}’ 모양은 아직 못 구부려요. 한글, 영문, 숫자로 써 주세요.`); };
$('#box').onsubmit = (e) => { e.preventDefault(); $('#text').blur(); };
$('#b-power').onclick = () => setPower(!power); $('#b-more').onclick = (e) => { const m = $('#more'); m.hidden = !m.hidden; $('#icons').hidden = !m.hidden; e.currentTarget.setAttribute('aria-expanded', String(!m.hidden)); e.currentTarget.textContent = m.hidden ? '더 만지기' : '그림 고르기'; };
$('#b-frame').onclick = () => { S.f ^= 1; sel = S.f ? 'frame' : null; S.bad = S.bad.filter((v) => v !== 13); build(); keep(); paint(); }; $('#b-rain').onclick = () => { sounds(); S.rain ^= 1; keep(); paint(); };
$('#b-bad').onclick = () => { sounds(); const q = cur(); if (!q) { say('먼저 간판에서 글자 하나를 눌러 주세요.'); return; } const k = badId(q); S.bad = S.bad.includes(k) ? S.bad.filter((v) => v !== k) : [...S.bad, k]; keep(); paint(); };
audio.bindMute($('#b-mute')); $('#b-mute').addEventListener('click', sounds);
$('#b-png').onclick = () => { dirty = true; draw(); const c = document.createElement('canvas'); c.width = cv.width; c.height = cv.height; const x = c.getContext('2d'); x.drawImage(cv, 0, 0); x.drawImage(F.cv, 0, 0, c.width, c.height); savePNG(c, '골목-간판'); };
$('#b-link').onclick = () => { const { done, ...o } = S; window.WonderLab?.share({ title: '골목 네온 공방', text: `‘${S.t}’ 간판을 달았어요.`, url: `${location.origin}${location.pathname}#s=${b64(JSON.stringify(o))}` }); };
const hit = (p) => { let b = null, d = 1e9; for (const q of G) { if (q.kind === 'frame') { const e = Math.min(Math.abs(p.x - q.x0), Math.abs(p.x - q.x1), Math.abs(p.y - q.y0), Math.abs(p.y - q.y1)); if (e < 16 && !b && p.x > q.x0 - 16 && p.x < q.x1 + 16 && p.y > q.y0 - 16 && p.y < q.y1 + 16) b = q; continue; } if (p.x > q.x0 - 10 && p.x < q.x1 + 10 && p.y > q.y0 - 10 && p.y < q.y1 + 10) { const e = Math.hypot(p.x - (q.x0 + q.x1) / 2, p.y - (q.y0 + q.y1) / 2); if (e < d) { d = e; b = q; } } } return b; };
function pick(q) { sel = q && q.key !== sel ? q.key : null; if (q && power) { inOrder(); q.amp = 0.9; sound.note(q.ord, panOf(q), 0.8); buzz(6); } paint(); }
let slide = null, last = 4;
cv.addEventListener('pointerdown', (e) => {
  sounds(); if (e.button > 0) return; const p = pointIn(cv, e), q = hit(p), pan = (p.x / W - 0.5) * 1.3; slide = { id: e.pointerId, key: q?.key }; cv.setPointerCapture?.(e.pointerId);
  if (F.catHit(p.x, p.y)) { F.hop(); F.cat.purr = 0.7; sound.meow(pan); buzz(8); say('야옹.'); return; } if (q) { last = (colOf(q) + 1) % 7; press(q); return; } if (sel) pick(null); F.lookAt(p.x);
  const d = D.find((z) => z.on && p.x > z.x0 - 8 && p.x < z.x1 + 8 && p.y > z.y0 - 8 && p.y < z.y1 + 8); if (d && power) { d.c = (d.c + 1) % 7; strike(d, T, 0.3); wave(...mid(d), d.c, 1.2); buzz(6); return; }
  if (p.y > L.gy) { ripple(p.x, p.y, 1.5); F.spark(p.x, p.y, '#bcd8e8', 6, 0.5); sound.plip(pan); buzz(4); return; } wave(p.x, p.y, last, 1.1); sound.brick(pan, last); buzz(5);
});
cv.addEventListener('pointermove', (e) => { if (!slide || slide.id !== e.pointerId) return; const p = pointIn(cv, e), q = hit(p); if (q && q.key !== slide.key) strum(q); else if (!q && p.y > L.gy + 8 && T - (slide.t || 0) > 0.16) { slide.t = T; ripple(p.x, p.y, 0.8); sound.plip((p.x / W - 0.5) * 1.3); } slide.key = q?.key; });
for (const n of ['pointerup', 'pointercancel']) cv.addEventListener(n, () => { slide = null; });
cv.addEventListener('keydown', (e) => { if (e.key === ' ') { e.preventDefault(); setPower(!power); } else if (/^Arrow(Left|Right)$/.test(e.key) && G.length) { e.preventDefault(); sounds(); const i = G.findIndex((q) => q.key === sel), n = i < 0 ? (e.key === 'ArrowRight' ? 0 : G.length - 1) : (i + (e.key === 'ArrowRight' ? 1 : -1) + G.length) % G.length; sel = null; pick(G[n]); } else if (e.key === 'Enter' && cur()) { sounds(); press(cur()); } else if (e.key === 'Escape') pick(null); });

/* ---------- 주문서 ---------- */
const is = (t) => () => S.t.trim() === t, col = (k, n) => () => chars().every((c, i) => c === ' ' || colorAt(i) === k) && chars().length > 0, icon = (n, k) => () => ICN[S.i] === n && (k === undefined || S.ic === k);
const JOBS = [
  { who: '국숫집', say: '따뜻해 보이면 좋겠어요. 글자는 하얗게요.', need: [['글자 ‘국수’', is('국수')], ['하양 글자', col(6)], ['국수 그릇', icon('국수 그릇')]] },
  { who: '달빛 세탁소', say: '밤늦게까지 해요. 달을 하나 달아 주세요.', need: [['글자 ‘세탁소’', is('세탁소')], ['하늘 글자', col(4)], ['노랑 초승달', icon('초승달', 2)]] },
  { who: '골목 다방', say: '예전 간판처럼 테두리가 있어야 해요.', need: [['글자 ‘다방’', is('다방')], ['분홍 글자', col(1)], ['커피잔', icon('커피잔')], ['테두리 관', () => !!S.f]] },
  { who: '낚시 가게', say: '물고기가 글자보다 먼저 눈에 띄게요.', need: [['글자 ‘낚시’', is('낚시')], ['초록 글자', col(3)], ['주홍 물고기', icon('물고기', 0)]] },
  { who: '영화 소품 팀', say: '낡은 여관 장면이에요. 뒷글자가 깜빡여야 해요.', need: [['글자 ‘여관’', is('여관')], ['주홍 글자', col(0)], ['‘관’만 접촉 불량', () => S.bad.includes(1) && !S.bad.includes(0)]] },
  { who: '우산 고치는 집', say: '글자마다 빛깔을 다 다르게 해 주세요.', need: [['글자 ‘우산 수리’', is('우산 수리')], ['네 글자 네 빛깔', () => is('우산 수리')() && new Set([0, 1, 3, 4].map(colorAt)).size === 4], ['우산', icon('우산')]] }
];
let job = -1; const doneJobs = () => new Set(S.done);
function check() { const b = $('#ticket'); if (job < 0) { b.hidden = true; return; } const J = JOBS[job], ok = J.need.map(([, f]) => f()); $('#t-need').replaceChildren(...J.need.map(([t], i) => { const l = document.createElement('li'); l.textContent = t; l.className = ok[i] ? 'ok' : ''; return l; })); if (ok.every(Boolean)) { $('#t-say').textContent = '마음에 쏙 들어요. 고마워요.'; $('#b-order').textContent = '다음 주문'; if (!doneJobs().has(job)) { S.done.push(job); keep(); window.WonderLab?.record({ jobs: S.done.length, total: JOBS.length }, (p, q) => q.jobs > (p.jobs || 0)); if (audio.ctx) [523, 659, 784, 1047].forEach((f, i) => audio.tone({ freq: f, type: 'triangle', at: audio.now + i * 0.09, dur: 0.5, gain: 0.09, send: 0.5 })); buzz([20, 40, 30]); D.forEach((d, i) => { if (!d.on) { d.on = true; d.c = i % 7; strike(d, T + 0.3 + i * 0.1, 0.18); } }); feastAt = T + 1.4; } } }
$('#b-order').onclick = () => { sounds(); const d = doneJobs(); let n = job; for (let i = 1; i <= JOBS.length; i++) { const k = (job + i + JOBS.length) % JOBS.length; if (!d.has(k) || d.size >= JOBS.length) { n = k; break; } } job = n; $('#ticket').hidden = false; $('#t-who').textContent = JOBS[job].who; $('#t-say').textContent = JOBS[job].say; $('#b-order').textContent = '다른 주문'; audio.noise({ dur: 0.12, gain: 0.08, freq: 2400, slideTo: 900 }); paint(); if (L.small) layout(); };

F = front(cv); initGL(); view = fitCanvas(cv, { onResize(w, h) { W = w; H = h; if (view) { layout(); targets(); dirty = true; } } }); layout(); targets(); paint();
{ const q = inOrder(); q.forEach((z, i) => strike(z, T + 0.35 + i * 0.16)); grandAt = T + 0.35 + q.length * 0.16 + 0.55; }
document.fonts?.ready.then(() => { layout(); dirty = true; });
loop({ render: frame });
window.__lab = { S, get S2() { return S; }, get G() { return G; }, get L() { return L; }, get power() { return power; }, get sel() { return sel; }, get D() { return D; }, get party() { return party; }, get F() { return F; }, get surge() { return surge; }, feast, press, wave, get meters() { return meters; }, GAS, ICN, JOBS, glyph };
