/* 위에서 내려다본 부품 그림. 크기가 바뀔 때 한 번만 그려 두고 돌려 쓴다. */
export const COL = { r: [255, 58, 46], g: [66, 255, 116], b: [74, 122, 255] };
export const css = (c, a = 1) => `rgba(${Math.round(c[0])},${Math.round(c[1])},${Math.round(c[2])},${a})`;
export const mk = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
const TAU = Math.PI * 2, tint = (c, k, w) => c.map((v) => v * k + w);

/** 부드러운 빛 덩어리와 빛줄기 단면. 색마다 하나씩 */
export const GLOW = {}, BAR = {}, CAP = {}, LINE = {}; // CAP은 빛줄기 양 끝의 둥근 마감
for (const [k, c] of [...Object.entries(COL), ['w', [255, 244, 226]]]) {
  let s = (GLOW[k] = mk(96, 96)), g = s.getContext('2d'), f = g.createRadialGradient(48, 48, 0, 48, 48, 48);
  for (const [o, a] of [[0, 1], [.08, .72], [.2, .36], [.42, .12], [.7, .03], [1, 0]]) f.addColorStop(o, css(c, a)); g.fillStyle = f; g.fillRect(0, 0, 96, 96);
  for (const [box, stops] of [[BAR, [[0, 0], [.2, .03], [.34, .1], [.44, .3], [.5, .62], [.56, .3], [.66, .1], [.8, .03], [1, 0]]], [LINE, [[0, 0], [.18, .12], [.34, .7], [.42, 1], [.58, 1], [.66, .7], [.82, .12], [1, 0]]]]) {
    s = box[k] = mk(4, 64); g = s.getContext('2d'); f = g.createLinearGradient(0, 0, 0, 64); for (const [o, a] of stops) f.addColorStop(o, css(c, a)); g.fillStyle = f; g.fillRect(0, 0, 4, 64); if (box !== BAR) continue;
    s = CAP[k] = mk(64, 64); g = s.getContext('2d'); f = g.createRadialGradient(32, 32, 0, 32, 32, 32); for (const [o, a] of stops) if (o >= .5) f.addColorStop(o * 2 - 1, css(c, a)); g.fillStyle = f; g.fillRect(0, 0, 64, 64);
  }
}

export function sprites(u, dpr) {
  const W = u * 2, bag = {}, make = (key, fn) => (bag[key] ??= (() => { const c = mk(W * dpr, W * dpr), g = c.getContext('2d'); g.scale(dpr, dpr); g.translate(W / 2, W / 2); fn(g); return c; })());
  const steel = (g, a, b, hi = '#eef1f1', mid = '#9aa4a8', lo = '#4b5459') => { const f = g.createLinearGradient(0, a, 0, b); f.addColorStop(0, hi); f.addColorStop(.3, mid); f.addColorStop(1, lo); return f; };
  const disc = (g, r, stops) => { const f = g.createRadialGradient(-r * .35, -r * .4, r * .05, 0, 0, r * 1.05); stops.forEach((c, i) => f.addColorStop(i / (stops.length - 1), c)); g.fillStyle = f; g.beginPath(); g.arc(0, 0, r, 0, TAU); g.fill(); };
  const art = {
    shadow(g) { const f = g.createRadialGradient(0, 0, u * .2, 0, 0, u * .62); f.addColorStop(0, 'rgba(0,4,10,.62)'); f.addColorStop(.55, 'rgba(0,4,10,.4)'); f.addColorStop(1, 'rgba(0,4,10,0)'); g.fillStyle = f; g.fillRect(-u, -u, u * 2, u * 2); },
    // 돌리는 받침: 자리가 고정된 것은 황동, 옮길 수 있는 것은 은빛
    mount(g, brass) {
      disc(g, u * .42, brass ? ['#f6dc9b', '#c1924a', '#6b4a1c'] : ['#f2f5f5', '#a4b0b5', '#535f66']); g.strokeStyle = brass ? 'rgba(60,38,8,.55)' : 'rgba(24,32,38,.55)'; g.lineWidth = Math.max(1, u * .022);
      for (let k = 0; k < 40; k++) { const a = k * TAU / 40; g.beginPath(); g.moveTo(Math.cos(a) * u * .375, Math.sin(a) * u * .375); g.lineTo(Math.cos(a) * u * .42, Math.sin(a) * u * .42); g.stroke(); }
      disc(g, u * .345, brass ? ['#7d5a2a', '#4b3315', '#2a1b09'] : ['#6d7a82', '#3f4b53', '#222b31']); g.strokeStyle = 'rgba(255,255,255,.4)'; g.lineWidth = Math.max(1, u * .016);
      for (let k = 0; k < 16; k++) { const a = k * TAU / 16, r = k % 2 ? .3 : .265; g.beginPath(); g.moveTo(Math.cos(a) * u * r, Math.sin(a) * u * r); g.lineTo(Math.cos(a) * u * .33, Math.sin(a) * u * .33); g.stroke(); }
    },
    blade(g, kind, c) { // 유리판. 가로로 그려 두고 돌린다
      const w = u * .47, h = u * .085; g.fillStyle = 'rgba(0,0,0,.4)'; g.beginPath(); g.roundRect(-w, -h + u * .06, w * 2, h * 2, u * .03); g.fill();
      if (kind === 'mirror') { g.fillStyle = steel(g, -h, h, '#ffffff', '#cfe4ee', '#7e9cab'); g.beginPath(); g.roundRect(-w, -h, w * 2, h * 2, u * .025); g.fill(); g.fillStyle = 'rgba(255,255,255,.95)'; g.fillRect(-w * .96, -h * .8, w * 1.92, h * .42); g.fillStyle = 'rgba(38,66,84,.5)'; g.fillRect(-w * .96, h * .45, w * 1.92, h * .3); }
      else { const col = kind === 'dich' ? COL[c] : [205, 236, 248]; g.fillStyle = css(tint(col, .7, 40), kind === 'dich' ? .82 : .34); g.beginPath(); g.roundRect(-w, -h, w * 2, h * 2, u * .025); g.fill(); g.fillStyle = 'rgba(255,255,255,.5)'; g.fillRect(-w * .96, -h * .7, w * 1.92, h * .36); g.strokeStyle = css(tint(col, .5, 127), 1); g.lineWidth = Math.max(1.3, u * .03); if (kind === 'split') g.setLineDash([u * .09, u * .06]); g.strokeRect(-w, -h, w * 2, h * 2); g.setLineDash([]); }
      for (const s of [-1, 1]) { g.fillStyle = steel(g, -u * .12, u * .12); g.beginPath(); g.roundRect(s * w - u * .05, -u * .12, u * .1, u * .24, u * .025); g.fill(); g.strokeStyle = 'rgba(0,0,0,.45)'; g.lineWidth = 1; g.stroke(); }
    },
    laser(g, c) {
      const col = c.length > 1 ? [255, 246, 226] : COL[c]; g.fillStyle = steel(g, -u * .3, u * .3, '#8c99a1', '#46525a', '#1c2429'); g.beginPath(); g.roundRect(-u * .46, -u * .29, u * .78, u * .58, u * .07); g.fill(); g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 1; g.stroke();
      g.fillStyle = 'rgba(0,0,0,.42)'; for (let k = 0; k < 5; k++) g.fillRect(-u * (.39 - k * .075), -u * .29, u * .032, u * .58); g.fillStyle = css(col); g.fillRect(u * .06, -u * .29, u * .09, u * .58); g.fillStyle = 'rgba(255,255,255,.4)'; g.fillRect(u * .06, -u * .29, u * .09, u * .1);
      g.fillStyle = steel(g, -u * .13, u * .13, '#fdf0cf', '#c8a05a', '#6b4a1c'); g.beginPath(); g.roundRect(u * .3, -u * .13, u * .18, u * .26, u * .03); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(u * .47, 0, u * .06, 0, TAU); g.fill();
    },
    wall(g) { const r = u * .42; g.fillStyle = steel(g, -r, r, '#6d7b84', '#39454d', '#161d22'); g.beginPath(); g.roundRect(-r, -r, r * 2, r * 2, u * .07); g.fill(); g.strokeStyle = 'rgba(255,255,255,.28)'; g.lineWidth = 1; g.stroke(); g.fillStyle = '#0b1014'; g.beginPath(); g.roundRect(-r * .76, -r * .76, r * 1.52, r * 1.52, u * .04); g.fill(); g.fillStyle = 'rgba(150,176,190,.13)'; for (let k = -3; k < 4; k++) g.fillRect(-r * .76, k * u * .088, r * 1.52, u * .035); g.fillStyle = '#c79d58'; for (const x of [-1, 1]) for (const y of [-1, 1]) { g.beginPath(); g.arc(x * r * .87, y * r * .87, u * .032, 0, TAU); g.fill(); } },
    // 유리꽃 받침과 꽃잎. 꽃잎은 위로 향하게 하나만 그려 두고 돌려 붙인다
    cup(g) { disc(g, u * .4, ['#f6dc9b', '#b88a45', '#5f4119']); disc(g, u * .345, ['#2c3b45', '#17222a', '#0a1116']); },
    petal(g, c) {
      const col = COL[c], path = (k) => { g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(-u * .34 * k, -u * .2, -u * .33 * k, -u * .68, 0, -u * .86 * (.9 + k * .1)); g.bezierCurveTo(u * .33 * k, -u * .68, u * .34 * k, -u * .2, 0, 0); };
      const f = g.createLinearGradient(0, 0, 0, -u * .86); f.addColorStop(0, css(tint(col, .5, 120), .95)); f.addColorStop(.45, css(tint(col, .8, 30), .62)); f.addColorStop(1, css(tint(col, .7, 76), .82)); path(1); g.fillStyle = f; g.fill(); g.strokeStyle = css(tint(col, .35, 165), .95); g.lineWidth = Math.max(1, u * .024); g.stroke();
      g.strokeStyle = 'rgba(255,255,255,.4)'; g.lineWidth = Math.max(.8, u * .014); for (const k of [-.45, 0, .45]) { g.beginPath(); g.moveTo(0, -u * .12); g.quadraticCurveTo(u * .24 * k, -u * .45, u * .2 * k, -u * .7); g.stroke(); }
      g.fillStyle = 'rgba(255,255,255,.5)'; g.beginPath(); g.ellipse(-u * .11, -u * .54, u * .028, u * .13, .22, 0, TAU); g.fill();
    }
  };
  return (g, name, x, y, { a = 0, z = 1, args = [] } = {}) => { const s = make(name + args.join(), (k) => art[name](k, ...args)); g.save(); g.translate(x, y); if (a) g.rotate(a); if (z !== 1) g.scale(z, z); g.drawImage(s, -W / 2, -W / 2, W, W); g.restore(); };
}
