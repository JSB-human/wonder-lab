// 밤 골목 그림: 낮 색으로 한 번 그려 두고, 매 프레임 빛 지도를 곱해 밤으로 만든다.
import { rng, soften } from '../lib/kit.js';
const sheet = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
const ROOFS = ['#5f8088', '#a3604c', '#6d7192', '#8a705a', '#7f8f86'];

/** 집 한 채. (x,y,w,h)는 칸 단위. em은 스스로 빛나는 것(창문·등)을 모으는 캔버스. */
function house(g, em, lights, x, y, w, h, R, dim, wins) {
  const k = Math.min(.42, h * .3), pad = .05;
  g.fillStyle = 'rgba(12,14,34,.5)'; g.beginPath(); g.roundRect(x + .1, y + .14, w + .04, h + .06, .1); g.fill();
  const X = x + pad, Y = y + pad, W = w - pad * 2, Hh = h - pad * 2, wall = ['#d9cdb8', '#c4b3a0', '#b7bfc4', '#d4bfae'][Math.floor(R() * 4)];
  g.fillStyle = wall; g.fillRect(X, Y + Hh - k, W, k); g.fillStyle = 'rgba(0,0,0,.16)'; g.fillRect(X, Y + Hh - k, W, .06); g.fillRect(X, Y + Hh - .04, W, .04);
  const nw = Math.max(1, Math.floor(W / .52));
  for (let i = 0; i < nw; i++) { const wx = X + (i + .5) * W / nw - .11, wy = Y + Hh - k + .13, wh = Math.max(.12, k - .22), on = R() < (dim ? .22 : .1);
    if (wins) wins.push({ x: wx, y: wy, w: .22, h: wh, on, out: dim });
    g.fillStyle = '#46506b'; g.fillRect(wx, wy, .22, wh);
    if (on) { const c = R() < .75 ? '#ffd48a' : '#bfe3e6'; em.fillStyle = c; em.fillRect(wx, wy, .22, wh); em.fillStyle = 'rgba(60,40,40,.7)'; em.fillRect(wx + .1, wy, .02, wh); lights.push([wx + .11, wy + wh + .25, .85, c === '#ffd48a' ? [255, 190, 110] : [150, 200, 220], .3]); } }
  const top = Y, th = Hh - k;
  if (R() < .52) { // 기와지붕
    const c = ROOFS[Math.floor(R() * ROOFS.length)], ox = .07, m = Math.min(W, th) * .36, my = top + th * .48;
    const P = [[X - ox, top - .03], [X + W + ox, top - .03], [X + W + ox, top + th + .07], [X - ox, top + th + .07]], a = [X + m, my], b = [X + W - m, my];
    const f = (p, col) => { g.fillStyle = col; g.beginPath(); p.forEach((q, i) => (i ? g.lineTo(...q) : g.moveTo(...q))); g.closePath(); g.fill(); };
    f(P, c); f([P[0], P[1], b, a], shade(c, .8)); f([P[0], a, P[3]], shade(c, .92)); f([P[1], P[2], b], shade(c, .7)); f([P[3], P[2], b, a], shade(c, 1.12));
    g.save(); g.beginPath(); P.forEach((q, i) => (i ? g.lineTo(...q) : g.moveTo(...q))); g.closePath(); g.clip(); g.strokeStyle = 'rgba(20,20,40,.2)'; g.lineWidth = .035;
    for (let q = X; q < X + W + .1; q += .15) { g.beginPath(); g.moveTo(q, top - .1); g.lineTo(q, top + th + .1); g.stroke(); } g.restore();
    g.strokeStyle = shade(c, 1.4); g.lineWidth = .08; g.lineCap = 'round'; g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.stroke(); g.lineWidth = .045; for (const [p, q] of [[P[0], a], [P[3], a], [P[1], b], [P[2], b]]) { g.beginPath(); g.moveTo(...p); g.lineTo(...q); g.stroke(); }
  } else { // 초록 방수 옥상
    const c = R() < .65 ? '#5d9079' : '#8f8b80'; g.fillStyle = shade(c, .7); g.fillRect(X - .03, top - .03, W + .06, th + .06); g.fillStyle = c; g.fillRect(X + .07, top + .07, W - .14, th - .1);
    g.fillStyle = 'rgba(255,255,255,.12)'; g.fillRect(X + .07, top + .07, W - .14, .05);
    if (R() < .7) { const tx = X + .2 + R() * (W - .55), ty = top + .2 + R() * Math.max(.02, th - .5), r = .15; g.fillStyle = 'rgba(0,0,0,.3)'; g.beginPath(); g.arc(tx + .05, ty + .07, r, 0, 7); g.fill(); const tk = R() < .5 ? '#e0b74a' : '#5b8fc0'; g.fillStyle = tk; g.beginPath(); g.arc(tx, ty, r, 0, 7); g.fill(); g.fillStyle = shade(tk, 1.25); g.beginPath(); g.arc(tx - .03, ty - .03, r * .6, 0, 7); g.fill(); }
    if (W > 1.3 && R() < .8) { const ly = top + th * .55, l0 = X + W * .42, l1 = X + W - .16; g.strokeStyle = '#e9e4d8'; g.lineWidth = .025; g.beginPath(); g.moveTo(l0, ly); g.lineTo(l1, ly); g.stroke(); for (let q = l0 + .06; q < l1 - .14; q += .2) { g.fillStyle = ['#e98f7d', '#f3efe2', '#8fb4d6', '#ecca74'][Math.floor(R() * 4)]; g.fillRect(q, ly, .14, .16 + R() * .08); } }
    for (let q = 0; q < 3; q++) if (R() < .5) { g.fillStyle = '#7d4a34'; g.beginPath(); g.arc(X + .2 + q * .16, top + th - .16, .06, 0, 7); g.fill(); }
  }
}
export function shade(hex, m) { const n = parseInt(hex.slice(1), 16), f = (v) => Math.max(0, Math.min(255, Math.round(v * m))); return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`; }

function tree(g, x, y, r, R) { g.fillStyle = 'rgba(10,14,30,.4)'; g.beginPath(); g.arc(x + .09, y + .13, r, 0, 7); g.fill(); for (let i = 0; i < 9; i++) { const a = R() * 6.28, d = R() * r * .55; g.fillStyle = ['#5f8f5c', '#4f7d55', '#77a566'][i % 3]; g.beginPath(); g.arc(x + Math.cos(a) * d - i * .006, y + Math.sin(a) * d - i * .012, r * (.62 - i * .035), 0, 7); g.fill(); } }

/** 노선 하나의 동네를 통째로 그린다. view 전체를 덮고, 판 바깥은 어두운 이웃 동네. */
export function paintCity(L, view, B, dpr, wrap, W, H) {
  const q = Math.min(dpr, 1.75), cell = B.s / W, wins = [], base = sheet(view.w * q, view.h * q), glow = sheet(view.w * q, view.h * q);
  const g = base.getContext('2d'), em = glow.getContext('2d'), R = rng(L.seed), lights = [];
  for (const c of [g, em]) { c.scale(q, q); c.translate(B.x, B.y); c.scale(cell, cell); }
  const x0 = -Math.ceil(B.x / cell) - 1, y0 = -Math.ceil(B.y / cell) - 1, x1 = Math.ceil((view.w - B.x) / cell) + 1, y1 = Math.ceil((view.h - B.y) / cell) + 1;
  g.fillStyle = '#6e6c78'; g.fillRect(x0, y0, x1 - x0, y1 - y0);
  // 골목 바닥: 고르지 않은 포장 이음새와 물웅덩이
  g.fillStyle = L.floor || '#84808a'; g.fillRect(0, 0, W, H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const v = R(); g.fillStyle = v < .5 ? `rgba(30,28,50,${v * .13})` : `rgba(255,240,220,${(v - .5) * .13})`; g.fillRect(x, y, 1, 1);
    g.strokeStyle = 'rgba(40,36,60,.17)'; g.lineWidth = .025; g.strokeRect(x + .012, y + .012, .976, .976); g.beginPath(); g.moveTo(x + .5, y); g.lineTo(x + .5, y + .5); g.moveTo(x, y + .5); g.lineTo(x + 1, y + .5); g.moveTo(x + .25, y + .5); g.lineTo(x + .25, y + 1); g.moveTo(x + .75, y + .5); g.lineTo(x + .75, y + 1); g.stroke(); }
  for (let i = 0; i < 10; i++) { const a = R() * W, b = R() * H; g.fillStyle = 'rgba(150,175,215,.28)'; g.beginPath(); g.ellipse(a, b, .3 + R() * .5, .16 + R() * .2, R() * 3, 0, 7); g.fill(); }
  for (let i = 0; i < 5; i++) { const a = Math.floor(R() * W) + .5, b = Math.floor(R() * H) + .5; g.fillStyle = '#55535f'; g.beginPath(); g.arc(a, b, .27, 0, 7); g.fill(); g.strokeStyle = '#8d8a95'; g.lineWidth = .03; for (let j = -2; j < 3; j++) { g.beginPath(); g.moveTo(a - .18, b + j * .08); g.lineTo(a + .18, b + j * .08); g.stroke(); } }
  for (const [x, y, w, h] of L.water || []) { const gr = g.createLinearGradient(x, y, x + w * .2, y + h); gr.addColorStop(0, '#4f7fae'); gr.addColorStop(1, '#3a6490'); g.fillStyle = '#b8b2a6'; g.fillRect(x, y, w, h); g.fillStyle = gr; g.fillRect(x + (x > 0 ? .1 : 0), y + .12, w - .1, h - .24); g.strokeStyle = 'rgba(210,230,250,.35)'; g.lineWidth = .04; for (let i = 0; i < w * h * 1.6; i++) { const a = x + .2 + R() * (w - .8), b = y + .3 + R() * (h - .5); g.beginPath(); g.moveTo(a, b); g.quadraticCurveTo(a + .15, b - .07, a + .35, b); g.stroke(); } }
  for (const [x, y, w, h] of L.park || []) { g.fillStyle = '#7f9a6d'; g.beginPath(); g.roundRect(x + .06, y + .06, w - .12, h - .12, .25); g.fill(); for (let i = 0; i < w * h * 1.1; i++) tree(g, x + .42 + R() * (w - .84), y + .42 + R() * (h - .84), .3 + R() * .16, R); }
  // 판 바깥 동네
  const edgeN = 1;
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1;) { const w = 1 + Math.floor(R() * 2.4), out = x + w <= 0 || x >= W || y < 0 || y >= H; if (!out || (x < 0 && x + w > 0 && y >= 0 && y < H)) { x++; if (x < 0 && !(x + w <= 0) && y >= 0 && y < H) house(g, em, lights, x - 1, y, 1, 1, R, true, wins); continue; }
    if ((y + 1) % 4 === 0 && y !== -edgeN && y !== H) { x += w; continue; } if (R() < .92) house(g, em, lights, x, y, w, 1, R, true, wins); else tree(g, x + .5, y + .5, .34, R); x += w + (R() < .12 ? 1 : 0); }
  g.fillStyle = 'rgba(18,20,46,.5)'; g.beginPath(); g.rect(x0, y0, x1 - x0, y1 - y0); g.rect(0, 0, W, H); g.fill('evenodd');
  for (const [x, y, w, h] of L.homes || []) house(g, em, lights, x, y, w, h, R, false, wins);
  // 가로등
  for (const [x, y] of L.lamps) { g.fillStyle = 'rgba(10,12,30,.5)'; g.beginPath(); g.arc(x + .05, y + .07, .11, 0, 7); g.fill(); g.fillStyle = '#3b3f52'; g.beginPath(); g.arc(x, y, .1, 0, 7); g.fill(); em.fillStyle = '#fff0c4'; em.beginPath(); em.arc(x, y, .085, 0, 7); em.fill(); lights.push([x, y, 3.9, [255, 182, 96], 1]); }
  // 판 가장자리: 통과면 굴다리 그늘, 막힘이면 줄무늬 울타리
  if (wrap) { for (const [a, b, c, d, X, Y, w, h] of [[0, 0, .55, 0, 0, 0, .55, H], [W, 0, W - .55, 0, W - .55, 0, .55, H], [0, 0, 0, .55, 0, 0, W, .55], [0, H, 0, H - .55, 0, H - .55, W, .55]]) { const s = g.createLinearGradient(a, b, c, d); s.addColorStop(0, 'rgba(14,14,34,.8)'); s.addColorStop(1, 'rgba(14,14,34,0)'); g.fillStyle = s; g.fillRect(X, Y, w, h); } g.strokeStyle = '#a99f92'; g.lineWidth = .07; g.strokeRect(-.03, -.03, W + .06, H + .06); }
  else { g.lineWidth = .17; g.strokeStyle = '#f0e8d6'; g.strokeRect(-.08, -.08, W + .16, H + .16); g.strokeStyle = '#d8573f'; g.setLineDash([.4, .4]); g.strokeRect(-.08, -.08, W + .16, H + .16); g.setLineDash([]); }
  // 고정 빛 지도
  const LQ = .2, light = sheet(view.w * LQ, view.h * LQ), l = light.getContext('2d');
  l.fillStyle = `rgb(${L.amb})`; l.fillRect(0, 0, light.width, light.height); l.globalCompositeOperation = 'lighter';
  for (const [x, y, r, c, a] of lights) { const px = (B.x + x * cell) * LQ, py = (B.y + y * cell) * LQ, pr = r * cell * LQ, gr = l.createRadialGradient(px, py, 0, px, py, pr); gr.addColorStop(0, `rgba(${c},${a})`); gr.addColorStop(.4, `rgba(${c},${a * .45})`); gr.addColorStop(1, `rgba(${c},0)`); l.fillStyle = gr; l.fillRect(px - pr, py - pr, pr * 2, pr * 2); }
  // 창문 하나를 켠다: 창과 그 앞 골목에 빛이 번진다
  const on = (o) => { em.fillStyle = '#ffd992'; em.fillRect(o.x, o.y, o.w, o.h); em.fillStyle = 'rgba(60,40,40,.7)'; em.fillRect(o.x + .1, o.y, .02, o.h); const px = (B.x + (o.x + .11) * cell) * LQ, py = (B.y + (o.y + o.h * .5) * cell) * LQ, r = 1.7 * cell * LQ, q = l.createRadialGradient(px, py, 0, px, py, r); q.addColorStop(0, 'rgba(255,196,120,.6)'); q.addColorStop(.4, 'rgba(255,186,110,.26)'); q.addColorStop(1, 'rgba(255,180,100,0)'); l.fillStyle = q; l.fillRect(px - r, py - r, r * 2, r * 2); };
  return { base, glow, light, LQ, cell, wins, on };
}

/* ---------- 전철 ---------- */
export function carSprites(cell, dpr, line) {
  const s = cell * dpr, make = (fn, w = 1.5, h = 1) => { const c = sheet(w * s, h * s), g = c.getContext('2d'); g.scale(s, s); g.translate(w / 2, h / 2); fn(g); return { c, w, h }; };
  const W = .66, body = (g, l, r, nose) => { g.fillStyle = 'rgba(8,8,24,.42)'; g.beginPath(); g.roundRect(-l / 2 + .05, -W / 2 + .1, l, W, nose || r); g.fill(); g.fillStyle = '#f5ead2'; g.beginPath(); g.roundRect(-l / 2, -W / 2, l, W, nose || r); g.fill(); g.save(); g.clip(); g.fillStyle = line; g.fillRect(-l, -W / 2, l * 2, .1); g.fillRect(-l, W / 2 - .1, l * 2, .1); g.fillStyle = 'rgba(80,50,40,.2)'; g.fillRect(-l, W / 2 - .13, l * 2, .03); g.restore(); };
  return {
    car: make((g) => { body(g, .94, .14); g.fillStyle = '#4b4a5e'; g.beginPath(); g.roundRect(-.33, -.17, .66, .34, .08); g.fill(); g.fillStyle = '#d9ccb2'; g.fillRect(-.42, -.1, .05, .2); g.fillRect(.37, -.1, .05, .2); }),
    head: make((g) => { body(g, 1.02, 0, [.14, .36, .36, .14]); g.fillStyle = '#4b4a5e'; g.beginPath(); g.moveTo(.14, -.21); g.quadraticCurveTo(.42, -.16, .42, 0); g.quadraticCurveTo(.42, .16, .14, .21); g.quadraticCurveTo(.2, 0, .14, -.21); g.fill(); g.fillStyle = line; g.beginPath(); g.moveTo(-.38, 0); g.lineTo(-.2, -.12); g.lineTo(-.02, 0); g.lineTo(-.2, .12); g.fill(); }),
    tail: make((g) => { body(g, .94, 0, [.32, .14, .14, .32]); g.fillStyle = '#4b4a5e'; g.beginPath(); g.roundRect(-.22, -.16, .52, .32, .08); g.fill(); g.fillStyle = '#c94a3a'; g.beginPath(); g.arc(-.4, -.15, .05, 0, 7); g.arc(-.4, .15, .05, 0, 7); g.fill(); })
  };
}
export function glowSprite(rgb) { const c = sheet(64, 64), g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, `rgba(${rgb},1)`); r.addColorStop(.35, `rgba(${rgb},.42)`); r.addColorStop(1, `rgba(${rgb},0)`); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return c; }
export function coneSprite() { const c = sheet(220, 160), g = c.getContext('2d'); soften(g, 7, 'rgba(255,226,160,1)'); const r = g.createRadialGradient(10, 80, 4, 10, 80, 205); r.addColorStop(0, 'rgba(0,0,0,1)'); r.addColorStop(.5, 'rgba(0,0,0,.62)'); r.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = r; g.beginPath(); g.moveTo(8, 72); g.lineTo(215, 12); g.lineTo(215, 148); g.lineTo(8, 88); g.fill(); return c; }
/** 손님: 비스듬히 내려다본 작은 사람 */
export function person(g, coat, gold, t, wave) {
  const b = Math.abs(Math.sin(t * 4)) * .05, a = wave ? Math.sin(t * 9) * .5 : .2;
  g.fillStyle = 'rgba(8,8,24,.4)'; g.beginPath(); g.ellipse(.03, .29, .2, .08, 0, 0, 7); g.fill();
  g.save(); g.translate(0, -b); g.strokeStyle = '#33303f'; g.lineWidth = .08; g.lineCap = 'round'; g.beginPath(); g.moveTo(-.07, .15); g.lineTo(-.07, .27); g.moveTo(.07, .15); g.lineTo(.07, .27); g.stroke();
  g.fillStyle = coat; g.beginPath(); g.moveTo(-.11, -.12); g.quadraticCurveTo(0, -.18, .11, -.12); g.lineTo(.19, .18); g.quadraticCurveTo(0, .24, -.19, .18); g.fill();
  g.strokeStyle = coat; g.lineWidth = .08; g.beginPath(); g.moveTo(.11, -.07); g.lineTo(.24, -.16 - a * .22); g.stroke();
  g.fillStyle = '#f3cfae'; g.beginPath(); g.arc(0, -.25, .125, 0, 7); g.fill(); g.fillStyle = gold ? '#8a5a1c' : '#33262a'; g.beginPath(); g.arc(0, -.28, .13, Math.PI * .98, Math.PI * 2.02); g.fill();
  if (gold) { g.fillStyle = '#ffd75e'; g.beginPath(); g.moveTo(-.13, -.35); g.lineTo(-.14, -.5); g.lineTo(-.05, -.42); g.lineTo(0, -.54); g.lineTo(.05, -.42); g.lineTo(.14, -.5); g.lineTo(.13, -.35); g.fill(); }
  g.restore();
}
