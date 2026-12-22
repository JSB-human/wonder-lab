// 여의도 쪽 밤 풍경(하늘·건물·다리)과 앞쪽 강변의 사람들. 화면 크기에 맞춰 한 번만 그린다.
import { rng } from '../lib/kit.js';
export function paint(W, H, dpr, hor, f, deskTop) {
  const mk = () => { const c = document.createElement('canvas'); c.width = Math.round(W * dpr); c.height = Math.round(H * dpr); const g = c.getContext('2d'); g.scale(dpr, dpr); return [c, g]; };
  const [bg, g] = mk(), r = rng(63), cx = W / 2, X = (x, z = 1250) => cx + f * x / z, Y = (y, z = 1250) => hor - f * (y - 6) / z;
  // 하늘은 셰이더가 칠한다. 여기 투명한 곳이 하늘이다.
  // 관악산
  g.fillStyle = 'rgb(24,27,42)'; g.beginPath(); g.moveTo(0, hor); for (let x = 0; x <= W; x += 4) { const u = (x - cx) / f; g.lineTo(x, hor - f * (.050 * Math.exp(-(((u + .30) / .34) ** 2)) + .022 + .006 * Math.sin(u * 19) + .003 * Math.sin(u * 47))); } g.lineTo(W, hor); g.fill();
  const windows = (x, y, w, h, o = {}) => { const s = o.s || 3.1; for (let yy = y + 3; yy < y + h - 3; yy += s * 1.35) for (let xx = x + 2; xx < x + w - 2; xx += s) if (r() < (o.d ?? .34)) { g.fillStyle = r() < .72 ? `rgba(255,${196 + r() * 40 | 0},${120 + r() * 50 | 0},${.35 + r() * .55})` : `rgba(200,222,255,${.3 + r() * .5})`; g.fillRect(xx, yy, s * .55, s * .72); } };
  const tower = (x, h, w, col, o = {}) => { const px = X(x - w / 2), pw = X(x + w / 2) - px, py = Y(h); g.fillStyle = col; g.fillRect(px, py, pw, hor - py); if (o.edge) { g.fillStyle = 'rgba(255,255,255,.05)'; g.fillRect(px, py, pw * .3, hor - py); } windows(px, py, pw, hor - py, o); return [px, py, pw]; };
  const half = W / 2 / f * 1250; for (let x = -half - 40; x < half + 40;) { const w = 28 + r() * 46, d = Math.abs(x + 20) / 520, h = 24 + r() * 60 + 55 * Math.exp(-d * d); tower(x, h, w, `rgb(${16 + r() * 8 | 0},${19 + r() * 8 | 0},${32 + r() * 8 | 0})`, { d: .2 + r() * .2, s: 2.6 }); x += w + r() * 12; }
  // 63빌딩: 황금빛 유리, 아래가 살짝 벌어진 몸통
  const k = W < 860 ? .62 : 1; { const x = -205 * k, h = 250; g.beginPath(); g.moveTo(X(x - 25), Y(h)); g.lineTo(X(x + 25), Y(h)); g.quadraticCurveTo(X(x + 27), Y(80), X(x + 38), hor); g.lineTo(X(x - 38), hor); g.quadraticCurveTo(X(x - 27), Y(80), X(x - 25), Y(h)); const gl = g.createLinearGradient(X(x - 38), 0, X(x + 38), 0); gl.addColorStop(0, 'rgb(118,78,34)'); gl.addColorStop(.42, 'rgb(206,146,66)'); gl.addColorStop(.58, 'rgb(150,100,44)'); gl.addColorStop(1, 'rgb(74,48,26)'); g.fillStyle = gl; g.fill(); g.save(); g.clip(); g.fillStyle = 'rgba(30,18,10,.5)'; for (let y = 8; y < h; y += 7) g.fillRect(X(x - 40), Y(y), X(x + 40) - X(x - 40), 1); windows(X(x - 36), Y(h), X(x + 36) - X(x - 36), hor - Y(h), { d: .16, s: 3 }); g.restore(); g.fillStyle = 'rgba(255,238,200,.9)'; g.fillRect(X(x - 24), Y(h) + 2, X(x + 24) - X(x - 24), 1.6); }
  // 파크원 두 동: 모서리의 붉은 기둥, 옆에 유리 고층 셋
  for (const [x, h, w] of [[150 * k, 318, 46], [212 * k, 246, 44]]) { const [px, py, pw] = tower(x, h, w, 'rgb(20,24,38)', { d: .42 }); g.fillStyle = 'rgba(222,62,44,.95)'; g.fillRect(px, py, 2, hor - py); g.fillRect(px + pw - 2, py, 2, hor - py); g.fillRect(px + pw / 2 - .8, py, 1.6, hor - py); }
  for (const [x, h, w] of [[62 * k, 272, 38], [22 * k, 176, 34], [100 * k, 186, 34]]) { const [px, py, pw] = tower(x, h, w, 'rgb(22,30,46)', { d: .46, edge: true }); g.fillStyle = 'rgba(210,228,255,.65)'; g.fillRect(px, py, pw, 1.4); }
  // 다리(원효대교 느낌): 완만하게 이어지는 교각과 가로등
  const Z = 520, dy = Y(17, Z), dw = f * 3.4 / Z; g.fillStyle = 'rgb(38,40,52)'; g.fillRect(0, dy, W, dw); const span = 62; for (let x = -Math.ceil(W / 2 / f * Z / span) * span; X(x, Z) < W + 60; x += span) { const a = X(x, Z), b = X(x + span, Z); g.beginPath(); g.moveTo(a - 2, dy + dw); g.quadraticCurveTo((a + b) / 2, dy + dw * 1.1, a + (b - a) * .5, dy + dw); g.quadraticCurveTo(a + (b - a) * .15, dy + dw * 1.2, a + 4, hor); g.lineTo(a - 4, hor); g.quadraticCurveTo(a - (b - a) * .15, dy + dw * 1.2, a - (b - a) * .5, dy + dw); g.fill(); }
  for (let x = -W; x < W; x += 26) { const a = X(x, Z); if (a < -4 || a > W + 4) continue; const lg = g.createRadialGradient(a, dy - 4, 0, a, dy - 4, 6); lg.addColorStop(0, 'rgba(255,226,170,.95)'); lg.addColorStop(.25, 'rgba(255,190,110,.4)'); lg.addColorStop(1, 'rgba(255,170,90,0)'); g.fillStyle = lg; g.fillRect(a - 6, dy - 10, 12, 12); }
  // 불꽃 바지선
  g.fillStyle = 'rgb(14,15,22)'; for (const x of [-120 * k, 0, 120 * k]) { const a = X(x, 450), w = f * 34 / 450; g.fillRect(a - w / 2, hor - 1.5, w, 4.5); }

  const [fg, q] = mk(); const y0 = deskTop + (W < 860 ? 6 : 1), n = rng(20);
  q.fillStyle = 'rgb(9,11,17)'; q.beginPath(); q.moveTo(0, H); q.lineTo(0, y0 - 4); for (let x = 0; x <= W; x += 20) q.lineTo(x, y0 - 5 + Math.sin(x * .013) * 3); q.lineTo(W, H); q.fill();
  for (let x = -10; x < W + 20;) { // 돗자리에 앉거나 선 사람들
    const sit = n() < .55, s = (sit ? 9 : 10) * (.9 + n() * .25) * (W < 860 ? .8 : 1.1), yy = y0 + 2 + n() * 5, h = sit ? s * 1.9 : s * 4.1, kid = !sit && n() < .18 ? .62 : 1; q.fillStyle = `rgb(${10 + n() * 6 | 0},${11 + n() * 6 | 0},${17 + n() * 7 | 0})`;
    q.beginPath(); q.arc(x, yy - h * kid, s * .52 * (kid < 1 ? .85 : 1), 0, 7); q.fill(); q.beginPath(); q.ellipse(x, yy - h * kid * .42, s * (sit ? .95 : .72), h * kid * .46, 0, 0, 7); q.fill(); if (n() < .16 && !sit) { q.lineWidth = s * .3; q.strokeStyle = q.fillStyle; q.beginPath(); q.moveTo(x + s * .4, yy - h * .7); q.lineTo(x + s * .9, yy - h * 1.15); q.stroke(); q.fillStyle = 'rgb(170,196,226)'; q.fillRect(x + s * .75, yy - h * 1.27, s * .42, s * .66); }
    x += s * (1.1 + n() * n() * 5);
  }
  return { bg, fg };
}
