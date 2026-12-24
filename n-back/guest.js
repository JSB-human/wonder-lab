/* 약장 위의 손님과 약탕기: 감기 걸린 곰, 달이는 냄비, 김, 날아다니는 약재 */
const TAU = Math.PI * 2, C = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a) * t;
const rgb = (a, b, t) => `rgb(${a.map((v, i) => Math.round(mix(v, b[i], t))).join(',')})`;
const line = (g, c, w, f) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); f(); g.stroke(); };
const blob = (g, c, x, y, rx, ry, a = 0) => { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, rx, ry, a, 0, TAU); g.fill(); };

/* 곰. (x, y)는 약장 윗면, s는 얼굴 반지름. cure 0(감기)~1(말짱), sneeze 0~1 진행, joy 0~1, eat 0~1, bitter 0~1, look -1~1 */
export function drawBear(g, x, y, s, { t = 0, cure = 0, sneeze = 0, joy = 0, eat = 0, bitter = 0, look = 0, bowl = 0, hop = 0 } = {}) {
  const inh = sneeze > 0 && sneeze < .42 ? Math.sin(sneeze / .42 * Math.PI / 2) : 0, out = sneeze >= .42 ? Math.sin(C((sneeze - .42) / .4) * Math.PI) : 0, fur = rgb([240, 226, 202], [255, 236, 204], cure), dk = '#5b3b26', cold = 1 - cure;
  g.save(); g.beginPath(); g.rect(x - s * 3, y - s * 6, s * 6, s * 6); g.clip(); g.lineCap = 'round'; g.lineJoin = 'round';
  g.translate(x + Math.sin(t * 34) * cold * (cure < .4 ? .7 : 0), y - s * (.78 + hop * .55) + s * .1 * out + Math.sin(t * 2.1) * s * .025); g.rotate(-inh * .16 + out * .12 + Math.sin(t * 5.2) * .13 * joy); const q = 1 + out * .1; g.scale(q, q * (1 - inh * .03));
  blob(g, fur, 0, s * 1.35, s * .95, s * .7); // 어깨
  g.fillStyle = '#8c2f1c'; g.beginPath(); g.ellipse(0, s * .93, s * .72, s * .24, 0, 0, TAU); g.fill(); line(g, '#d9b45c', s * .05, () => { g.ellipse(0, s * .9, s * .68, s * .2, 0, .3, 2.8); }); // 목도리
  for (const m of [-1, 1]) { blob(g, '#cbab86', m * s * .7 + s * .03, -s * .64, s * .36, s * .36); blob(g, fur, m * s * .7, -s * .66, s * .35, s * .35); blob(g, '#eab9a4', m * s * .7, -s * .63, s * .2, s * .2); }
  blob(g, 'rgba(80,50,25,.2)', s * .05, s * .06, s * 1.02, s * .92); blob(g, fur, 0, 0, s * 1.02, s * .9);
  for (const m of [-1, 1]) blob(g, `rgba(${cure > .5 ? '244,140,120' : '236,108,92'},${.32 + cold * .22 + joy * .2})`, m * s * .62, s * .2, s * .24, s * .16);
  blob(g, '#fffaf0', 0, s * .32, s * .46, s * .36);
  // 눈
  const shut = Math.max(inh, out, eat * .8, bitter) > .35, sleepy = C(cold * .75 - .1), bl = Math.max(0, Math.sin(t * .9 + 1) ** 40);
  for (const m of [-1, 1]) {
    const ex = m * s * .38 + look * s * .05, ey = -s * .06;
    if (joy > .4) line(g, dk, s * .09, () => { g.arc(ex, ey + s * .08, s * .14, Math.PI * 1.1, Math.PI * 1.9); });
    else if (shut) line(g, dk, s * .085, () => { g.moveTo(ex - m * s * .13, ey - s * .1); g.lineTo(ex + m * -s * .0, ey); g.lineTo(ex - m * s * .13, ey + s * .1); });
    else { blob(g, dk, ex, ey, s * .12, s * .14); blob(g, '#fff', ex + s * .04, ey - s * .05, s * .042, s * .042); const lid = Math.max(sleepy, bl); if (lid > .05) { g.fillStyle = fur; g.fillRect(ex - s * .16, ey - s * .17, s * .32, s * .3 * lid); line(g, dk, s * .05, () => { g.moveTo(ex - s * .13, ey - s * .17 + s * .3 * lid); g.lineTo(ex + s * .13, ey - s * .17 + s * .3 * lid); }); } }
    const br = cold * .12 + joy * .07; line(g, '#a9825c', s * .06, () => { g.moveTo(m * s * .24, -s * (.36 + br)); g.lineTo(m * s * .5, -s * (.36 - br * .7)); });
  }
  // 입
  const o = Math.max(inh * .45, out, eat > 0 ? Math.abs(Math.sin(eat * 14)) * .5 : 0, joy * .7); if (o > .12) { blob(g, '#6d2420', 0, s * .46, s * (.1 + .16 * o), s * (.05 + .17 * o)); blob(g, '#ef8f86', 0, s * (.48 + .1 * o), s * .1 * o, s * .06 * o); }
  else line(g, dk, s * .055, () => { if (bitter > .3) { g.moveTo(-s * .18, s * .48); for (let i = 1; i <= 6; i++) g.lineTo(-s * .18 + i * s * .06, s * (.48 + (i % 2 ? -.05 : .03))); } else { g.moveTo(-s * .16, s * mix(.5, .4, cure)); g.quadraticCurveTo(0, s * mix(.4, .54, cure), s * .16, s * mix(.5, .4, cure)); } });
  // 코: 감기일수록 빨갛고 크다. 콧물 한 방울
  const nr = s * (.13 + cold * .05 + out * .04); blob(g, rgb([222, 62, 48], [74, 44, 30], cure), 0, s * .18, nr * 1.25, nr); blob(g, 'rgba(255,255,255,.55)', -nr * .4, s * .18 - nr * .35, nr * .3, nr * .2); if (cure < .5 && !out) { const d = (t * .5) % 1; blob(g, 'rgba(170,214,226,.9)', s * .1, s * (.3 + d * .12), s * .05, s * (.06 + d * .06)); }
  // 이마의 물수건
  if (cure < 1) { g.save(); g.translate(0, -s * .72); g.rotate(-.07); g.fillStyle = '#dff0f4'; g.beginPath(); g.moveTo(-s * .56, -s * .06); g.quadraticCurveTo(0, -s * .34, s * .56, -s * .06); g.lineTo(s * .54, s * .16); g.quadraticCurveTo(0, -s * .1, -s * .54, s * .16); g.closePath(); g.fill(); line(g, '#79aebd', s * .035, () => { g.moveTo(-s * .5, s * .06); g.quadraticCurveTo(0, -s * .2, s * .5, s * .06); }); g.restore(); }
  if (bowl > 0) { const b = Math.sin(C(bowl) * Math.PI); g.save(); g.translate(0, s * (1.2 - .98 * Math.min(1, b * 1.6))); g.rotate(-.1 * b + Math.sin(t * 14) * .03); g.fillStyle = '#b9d3d6'; g.beginPath(); g.arc(0, 0, s * .52, .02, Math.PI - .02); g.closePath(); g.fill(); line(g, '#4f7f9c', s * .05, () => { g.arc(0, 0, s * .44, .3, Math.PI - .3); }); blob(g, '#5a2f16', 0, 0, s * .5, s * .1); g.restore(); }
  g.restore();
  // 약장 윗면을 쥔 앞발
  for (const m of [-1, 1]) { const px = x + m * s * 1.12, py = y - s * .02 - joy * s * (1.15 + Math.sin(t * 11 + m) * .22); if (joy > .05) { g.strokeStyle = fur; g.lineWidth = s * .4; g.lineCap = 'round'; g.beginPath(); g.moveTo(x + m * s * .8, y - s * .1); g.lineTo(px, py); g.stroke(); } blob(g, 'rgba(60,30,10,.25)', px + 1, py + 3, s * .29, s * .2); blob(g, fur, px, py, s * .28, s * .21); for (const d of [-.12, 0, .12]) line(g, '#b8936b', s * .035, () => { g.moveTo(px + d * s, py + s * .04); g.lineTo(px + d * s, py + s * .15); }); }
}

/* 약탕기. (x, y)는 놓인 면, s는 반폭. heat 0~1, hop 뚜껑이 들썩인 정도 */
export function drawPot(g, x, y, s, { t = 0, heat = .3, hop = 0, tilt = 0 } = {}) {
  g.save(); g.translate(x, y); g.lineCap = 'round'; const j = Math.sin(t * 30) * heat * .012;
  g.fillStyle = 'rgba(30,14,4,.28)'; g.beginPath(); g.ellipse(4, 0, s * 1.05, s * .12, 0, 0, TAU); g.fill();
  g.fillStyle = '#a9643b'; g.beginPath(); g.moveTo(-s * .72, -s * .5); g.lineTo(s * .72, -s * .5); g.lineTo(s * .58, 0); g.lineTo(-s * .58, 0); g.closePath(); g.fill(); g.fillStyle = 'rgba(255,220,170,.25)'; g.fillRect(-s * .72, -s * .5, s * 1.44, s * .07);
  g.fillStyle = '#30150a'; g.beginPath(); g.roundRect(-s * .34, -s * .34, s * .68, s * .26, s * .1); g.fill(); for (let i = 0; i < 5; i++) { const f = .5 + .5 * Math.sin(t * (5 + i) + i * 2); blob(g, `rgba(255,${120 + f * 90 | 0},40,${.45 + heat * .5})`, (-.24 + i * .12) * s, -s * .15 - f * s * .05 * heat, s * .07, s * (.05 + .08 * heat * f)); }
  g.translate(0, -s * .5 - hop * s * .1); g.rotate(j + tilt); const q = g.createRadialGradient(-s * .35, -s * .75, s * .1, 0, -s * .5, s * 1.1); q.addColorStop(0, '#a8643a'); q.addColorStop(.5, '#6d3a1f'); q.addColorStop(1, '#38190b');
  line(g, '#54290f', s * .2, () => { g.moveTo(s * .7, -s * .55); g.lineTo(s * 1.18, -s * .74); }); // 손잡이
  g.fillStyle = q; g.beginPath(); g.moveTo(-s * .52, -s * 1.02); g.bezierCurveTo(-s * 1.12, -s * .82, -s * .95, 0, -s * .5, 0); g.lineTo(s * .5, 0); g.bezierCurveTo(s * .95, 0, s * 1.12, -s * .82, s * .52, -s * 1.02); g.closePath(); g.fill();
  line(g, 'rgba(255,225,180,.4)', s * .05, () => { g.moveTo(-s * .66, -s * .74); g.quadraticCurveTo(-s * .8, -s * .5, -s * .66, -s * .26); });
  g.translate(0, -s * 1.02 - hop * s * .34); g.rotate(hop * .12); g.fillStyle = '#f4ead2'; g.beginPath(); g.moveTo(-s * .66, s * .1); g.quadraticCurveTo(0, -s * .34, s * .66, s * .1); g.quadraticCurveTo(0, s * .22, -s * .66, s * .1); g.fill(); line(g, '#a3301c', s * .05, () => { g.moveTo(-s * .54, s * .08); g.quadraticCurveTo(0, s * .2, s * .54, s * .08); }); blob(g, '#e3d3ae', 0, -s * .13, s * .1, s * .07);
  g.restore();
}

/* 김: 둥근 흰 덩어리가 부풀며 오른다 */
let puff = null;
export class Steam {
  constructor() { this.p = []; if (!puff) { puff = document.createElement('canvas'); puff.width = puff.height = 64; const g = puff.getContext('2d'), q = g.createRadialGradient(32, 32, 2, 32, 32, 32); q.addColorStop(0, 'rgba(255,255,250,.62)'); q.addColorStop(1, 'rgba(255,255,250,0)'); g.fillStyle = q; g.fillRect(0, 0, 64, 64); } }
  add(x, y, n = 1, v = 1) { for (let i = 0; i < n && this.p.length < 60; i++) this.p.push({ x: x + (Math.random() - .5) * 18, y, vx: (Math.random() - .5) * 26 * v, vy: -(26 + Math.random() * 30) * v, t: 0, l: 1.1 + Math.random() * 1.1, s: 8 + Math.random() * 9 }); }
  draw(g, dt) { for (const p of this.p) { p.t += dt; p.x += (p.vx + Math.sin(p.t * 3 + p.s) * 12) * dt; p.y += p.vy * dt; const k = p.t / p.l; if (k >= 1) continue; const r = p.s * (1 + k * 2.4); g.globalAlpha = Math.sin(k * Math.PI) * .8; g.drawImage(puff, p.x - r, p.y - r, r * 2, r * 2); } g.globalAlpha = 1; this.p = this.p.filter((p) => p.t < p.l); }
}
