// 길이 열리면 살아나는 마을: 문 앞에 나온 아이, 눈싸움, 저녁 불빛, 눈에 파묻힌 제설차
const TAU = Math.PI * 2, mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const glow = (rgb) => { const c = mk(96, 96), g = c.getContext('2d'), r = g.createRadialGradient(48, 48, 0, 48, 48, 48); [[0, 1], [.12, .72], [.4, .2], [1, 0]].forEach(([p, a]) => r.addColorStop(p, `rgba(${rgb},${a})`)); g.fillStyle = r; g.fillRect(0, 0, 96, 96); return c; };
export const GLOW = [glow('255,172,72'), glow('255,134,58'), glow('255,232,180')];
export const HATS = ['#d2433a', '#2f6db0', '#e8a92c', '#3e8f63', '#8a4d9e', '#e0719a'];

/** 아이 하나. 발밑이 (x, y), s는 키. up은 팔을 든 정도, hop은 뛰는 높이 */
export function kid(g, x, y, s, c, hop, up, hit) {
  g.save(); g.fillStyle = 'rgba(50,76,130,.3)'; g.beginPath(); g.ellipse(x + s * .16, y + s * .03, s * .34, s * .11, 0, 0, TAU); g.fill(); g.translate(x, y - hop * s); if (hit > 0) g.rotate(Math.sin(hit * 30) * hit * .8);
  const coat = HATS[(c + 2) % 6]; g.lineCap = 'round'; g.strokeStyle = '#34405a'; g.lineWidth = s * .13; g.beginPath(); g.moveTo(-s * .1, -s * .2); g.lineTo(-s * .11, -s * .03); g.moveTo(s * .1, -s * .2); g.lineTo(s * .11, -s * .03); g.stroke();
  g.strokeStyle = coat; g.lineWidth = s * .13; for (const m of [-1, 1]) { g.beginPath(); g.moveTo(m * s * .17, -s * .46); g.lineTo(m * s * .33, -s * (.32 + up * .38)); g.stroke(); g.fillStyle = '#fff'; g.beginPath(); g.arc(m * s * .34, -s * (.31 + up * .4), s * .07, 0, TAU); g.fill(); }
  g.fillStyle = coat; g.beginPath(); g.roundRect(-s * .23, -s * .56, s * .46, s * .42, s * .15); g.fill(); g.fillStyle = '#f3c9a8'; g.beginPath(); g.arc(0, -s * .7, s * .2, 0, TAU); g.fill();
  g.fillStyle = HATS[c % 6]; g.beginPath(); g.arc(0, -s * .74, s * .215, Math.PI, 0); g.fill(); g.fillStyle = '#fff'; g.fillRect(-s * .23, -s * .78, s * .46, s * .075); g.beginPath(); g.arc(0, -s * .97, s * .08, 0, TAU); g.fill();
  g.fillStyle = '#3a2c2a'; for (const m of [-1, 1]) { g.beginPath(); g.arc(m * s * .07, -s * .67, s * .026, 0, TAU); g.fill(); } g.restore();
}
/** 막다른 길에서 눈에 파묻힌 제설차. k는 쌓인 정도 0~1 */
export function heap(g, x, y, r, k, t, still) {
  g.save(); r *= 1.28; g.translate(x, y + r * .5); const e = k < 1 ? k * (2 - k) : 1, sq = still ? 1 : 1 + Math.sin(t * 2.4) * .015; g.fillStyle = 'rgba(60,92,150,.34)'; g.beginPath(); g.ellipse(r * .3, r * .16, r * 1.7 * e, r * .5 * e, 0, 0, TAU); g.fill();
  const blob = (dx, dy, s, col) => { g.fillStyle = col; g.beginPath(); g.moveTo(-r * 1.55 * s + dx, dy); g.bezierCurveTo(-r * 1.5 * s + dx, -r * .8 * e * s + dy, -r * .85 * s + dx, -r * 1.2 * e * s + dy, -r * .35 * s + dx, -r * 1.42 * e * sq * s + dy); g.bezierCurveTo(r * .25 * s + dx, -r * 1.75 * e * sq * s + dy, r * .8 * s + dx, -r * 1.1 * e * s + dy, r * 1.1 * s + dx, -r * .72 * e * s + dy); g.quadraticCurveTo(r * 1.62 * s + dx, -r * .4 * e * s + dy, r * 1.55 * s + dx, dy); g.quadraticCurveTo(dx, r * .34 + dy, -r * 1.55 * s + dx, dy); g.fill(); };
  blob(0, 0, 1, '#cddcf0'); blob(-r * .09, -r * .05, .9, '#ffffff');
  if (k > .7) { const bl = still ? 0 : (t % 3 > 2.86 ? 1 : 0); for (const m of [-1, 1]) { g.fillStyle = '#2b3f63'; g.beginPath(); g.ellipse(m * r * .3 - r * .06, -r * .68, r * .1, bl ? r * .02 : r * .13, 0, 0, TAU); g.fill(); } g.strokeStyle = '#2b3f63'; g.lineWidth = r * .07; g.lineCap = 'round'; g.beginPath(); g.arc(-r * .06, -r * .3, r * .14, 3.5, 5.9); g.stroke(); g.fillStyle = '#e0641a'; g.beginPath(); g.roundRect(-r * .3, -r * 1.62, r * .24, r * .26, r * .06); g.fill(); const b = still ? .6 : .5 + .5 * Math.sin(t * 7); g.globalAlpha = .35 + b * .5; g.drawImage(GLOW[1], -r * 1.1, -r * 2.4, r * 1.9, r * 1.9); g.globalAlpha = 1; }
  g.restore();
}
/** 저녁에 불 켜진 창. house()와 같은 자리 */
export function windows(g, p, k) { const w = p.s * .92, h = p.s * .56; g.globalAlpha = k; g.fillStyle = '#ffe9a6'; for (const q of [-.68, .5]) g.fillRect(p.x + w * q - w * .08, p.y - h * .72, w * .34, h * .36); g.globalCompositeOperation = 'lighter'; g.globalAlpha = k * .75; g.drawImage(GLOW[0], p.x - p.s * 1.9, p.y - p.s * 2.05, p.s * 3.8, p.s * 3.4); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; }
export function bubble(g, x, y, text, a, W) { g.save(); g.globalAlpha = a; g.font = '700 14px "Gothic A1", sans-serif'; const w = g.measureText(text).width + 18, cx = Math.min(W - w / 2 - 6, Math.max(w / 2 + 6, x)); g.fillStyle = 'rgba(28,44,68,.92)'; g.beginPath(); g.roundRect(cx - w / 2, y - 27, w, 24, 8); g.moveTo(x - 5, y - 4); g.lineTo(x, y + 3); g.lineTo(x + 5, y - 4); g.fill(); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, cx, y - 14); g.restore(); }
