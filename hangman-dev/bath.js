/* 앞쪽에 겹쳐 그리는 것들: 무지갯빛 비눗방울, 글자를 태운 방울, 넘치는 물 */
const TAU = Math.PI * 2, HUE = [[330, 190, 55], [180, 300, 40], [48, 170, 320]], cache = [];
/** 무지갯빛 비눗방울 그림 세 벌을 미리 만든다 */
export function soap() {
  if (cache.length) return cache;
  for (const h of HUE) {
    const n = 200, c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d'), m = n / 2, r = m - 4;
    const f = g.createRadialGradient(m * .8, m * .75, r * .1, m, m, r); f.addColorStop(0, 'rgba(255,255,255,.10)'); f.addColorStop(.62, `hsla(${h[1]},90%,82%,.16)`); f.addColorStop(.86, `hsla(${h[0]},95%,76%,.46)`); f.addColorStop(1, `hsla(${h[2]},100%,82%,.85)`); g.fillStyle = f; g.beginPath(); g.arc(m, m, r, 0, TAU); g.fill();
    g.lineWidth = 7; g.lineCap = 'round'; for (const [a, b, q, k] of [[.2, 1.5, 0, 9], [1.9, 3, 1, 8], [3.5, 4.4, 2, 12], [4.9, 6, 1, 9]]) { g.strokeStyle = `hsla(${h[q]},100%,70%,.6)`; g.beginPath(); g.arc(m, m, r - k, a, b); g.stroke(); }
    g.strokeStyle = 'rgba(255,255,255,.95)'; g.lineWidth = 3; g.beginPath(); g.arc(m, m, r, 0, TAU); g.stroke();
    g.save(); g.translate(m - r * .42, m - r * .46); g.rotate(-.75); g.fillStyle = 'rgba(255,255,255,.95)'; g.beginPath(); g.ellipse(0, 0, r * .25, r * .12, 0, 0, TAU); g.fill(); g.restore(); g.fillStyle = 'rgba(255,255,255,.8)'; g.beginPath(); g.arc(m + r * .5, m + r * .48, r * .07, 0, TAU); g.fill();
    cache.push(c);
  } return cache;
}
export const ball = (g, x, y, r, k = 0, a = 1, w = 0) => { const s = soap()[k % 3]; g.save(); g.globalAlpha = a; g.translate(x, y); g.scale(1 + w, 1 - w); g.drawImage(s, -r, -r, r * 2, r * 2); g.restore(); };
/** 글자를 태운 방울 */
export function letter(g, c, x, y, r, k) { g.fillStyle = 'rgba(255,248,241,.72)'; g.beginPath(); g.arc(x, y, r * .97, 0, TAU); g.fill(); ball(g, x, y, r, k); g.font = `400 ${r * 1.15}px "Bagel Fat One", sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = r * .22; g.strokeStyle = '#fff8f1'; g.strokeText(c, x, y + r * .06); g.fillStyle = '#8f2439'; g.fillText(c, x, y + r * .06); }
/** 위에서 아래로 떨어지는 물줄기 */
export function stream(g, x, y0, y1, w, t) { if (y1 <= y0) return; const f = g.createLinearGradient(x - w, 0, x + w, 0); f.addColorStop(0, 'rgba(60,170,180,.75)'); f.addColorStop(.3, 'rgba(225,255,252,.95)'); f.addColorStop(.6, 'rgba(120,216,216,.85)'); f.addColorStop(1, 'rgba(40,140,152,.8)'); g.fillStyle = f; g.beginPath(); const n = 10; for (let i = 0; i <= n; i++) { const k = i / n; g.lineTo(x - w * (.55 + .12 * Math.sin(k * 9 - t * 26)), y0 + (y1 - y0) * k); } for (let i = n; i >= 0; i--) { const k = i / n; g.lineTo(x + w * (.55 + .12 * Math.sin(k * 8 - t * 23 + 2)), y0 + (y1 - y0) * k); } g.fill(); g.fillStyle = 'rgba(255,255,255,.85)'; for (let i = 0; i < 5; i++) { g.beginPath(); g.ellipse(x + Math.sin(t * 19 + i * 2.1) * w * 1.3, y1 - Math.abs(Math.sin(t * 13 + i)) * w * .6, w * .42, w * .3, 0, 0, TAU); g.fill(); } }
/** 배수구로 빨려 드는 소용돌이. k: 세기 0~1 */
export function whirl(g, x, y0, y1, w, k, t) { g.save(); g.lineCap = 'round'; for (let i = 0; i < 7; i++) { const u = i / 6, y = y0 + (y1 - y0) * u * .94, r = w * (1 - u) ** 1.7 + 5, a = t * (11 + i * 2) + i; g.globalAlpha = k * (.85 - u * .35); g.strokeStyle = i % 2 ? '#e8fffb' : '#bff3ee'; g.lineWidth = 4 - u * 2; g.beginPath(); g.ellipse(x + Math.sin(t * 7 + i) * 3, y, r, r * .24 + 1.5, 0, a, a + 4.2); g.stroke(); } g.restore(); }
