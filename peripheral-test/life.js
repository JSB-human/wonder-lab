/* 밤바다에 사는 것들: 물마루의 고래, 갈매기, 배 위의 어부 */
const TAU = Math.PI * 2, C = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));

/** 위에서 본 고래. k는 떠오른 정도 0~1, t는 꼬리짓 시각 */
export function whale(g, x, y, a, L, k, t) {
  const w = Math.sin(t * 2.6) * .1; g.save(); g.translate(x, y); g.rotate(a); g.globalAlpha = k * .92; g.fillStyle = 'rgba(120,230,240,.16)'; g.beginPath(); g.ellipse(0, 0, L * .56, L * .2, 0, 0, TAU); g.fill();
  const q = g.createLinearGradient(0, -L * .14, 0, L * .14); q.addColorStop(0, '#5f8fa6'); q.addColorStop(.5, '#2f5a72'); q.addColorStop(1, '#17384b'); g.fillStyle = q;
  for (const m of [-1, 1]) { g.beginPath(); g.moveTo(L * .16, m * L * .09); g.quadraticCurveTo(L * .08, m * L * .26, -L * .1, m * L * (.27 + w * .3)); g.quadraticCurveTo(-L * .04, m * L * .15, 0, m * L * .09); g.fill(); }
  g.beginPath(); g.moveTo(L * .5, 0); g.bezierCurveTo(L * .46, -L * .13, L * .12, -L * .16, -L * .12, -L * .1); g.quadraticCurveTo(-L * .34, -L * .05, -L * .44, L * w * .3 - L * .015); g.lineTo(-L * .44, L * w * .3 + L * .015); g.quadraticCurveTo(-L * .34, L * .05, -L * .12, L * .1); g.bezierCurveTo(L * .12, L * .16, L * .46, L * .13, L * .5, 0); g.fill();
  g.save(); g.translate(-L * .43, L * w * .3); g.rotate(w * 2.2); g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(-L * .06, -L * .16, -L * .19, -L * .17); g.quadraticCurveTo(-L * .12, -L * .04, -L * .1, 0); g.quadraticCurveTo(-L * .12, L * .04, -L * .19, L * .17); g.quadraticCurveTo(-L * .06, L * .16, 0, 0); g.fill(); g.restore();
  g.strokeStyle = 'rgba(220,244,246,.3)'; g.lineWidth = L * .006; for (const m of [-1, 1]) for (let i = 1; i < 4; i++) { g.beginPath(); g.moveTo(L * .44, m * L * .025 * i); g.quadraticCurveTo(L * .3, m * L * .034 * i, L * .17, m * L * .03 * i); g.stroke(); }
  g.fillStyle = '#0d1f2a'; g.beginPath(); g.ellipse(L * .2, 0, L * .012, L * .007, 0, 0, TAU); g.fill(); for (const m of [-1, 1]) { g.fillStyle = '#f4f1de'; g.beginPath(); g.arc(L * .3, m * L * .108, L * .017, 0, TAU); g.fill(); g.fillStyle = '#0d1f2a'; g.beginPath(); g.arc(L * .303, m * L * .11, L * .009, 0, TAU); g.fill(); }
  g.globalAlpha = 1; g.restore();
}

/** 갈매기. 날갯짓하며 t초 동안 날아오른다 */
export function gull(g, x, y, s, t) {
  const f = Math.sin(t * 17) * .8; g.save(); g.translate(x, y); g.strokeStyle = '#f6f3e6'; g.lineWidth = s * .2; g.lineCap = 'round'; g.beginPath(); g.moveTo(-s, -s * f * .55); g.quadraticCurveTo(-s * .45, -s * .42 - s * f * .18, 0, 0); g.quadraticCurveTo(s * .45, -s * .42 - s * f * .18, s, -s * f * .55); g.stroke(); g.fillStyle = '#f6f3e6'; g.beginPath(); g.ellipse(0, s * .06, s * .16, s * .3, 0, 0, TAU); g.fill(); g.fillStyle = '#efa53a'; g.beginPath(); g.arc(0, -s * .26, s * .08, 0, TAU); g.fill(); g.restore();
}

/** 위에서 본 배와 밀짚모자 어부. lift 0~1이면 두 팔을 흔든다 */
export function drawBoat(g, i, t, lift = 0, sleep = 0) {
  const hull = (k) => { g.beginPath(); g.moveTo(26 * k, 0); g.quadraticCurveTo(10 * k, -11 * k, -18 * k, -9 * k); g.quadraticCurveTo(-23 * k, 0, -18 * k, 9 * k); g.quadraticCurveTo(10 * k, 11 * k, 26 * k, 0); };
  g.fillStyle = 'rgba(2,10,14,.45)'; g.beginPath(); g.ellipse(3, 6, 26, 11, 0, 0, TAU); g.fill(); g.fillStyle = ['#7d5a37', '#8a3f2c', '#3f6a6a'][i % 3]; hull(1); g.fill(); g.fillStyle = '#d2ad78'; hull(.9); g.fill(); g.fillStyle = '#4b3521'; hull(.76); g.fill(); g.fillStyle = '#a77f4e'; g.fillRect(-14, -7, 3.4, 14); g.fillRect(8, -6, 3.4, 12);
  if (sleep) { g.fillStyle = '#5d7f94'; g.beginPath(); g.ellipse(-3, 0, 8, 5, 0, 0, TAU); g.fill(); }
  if (lift > .02) { g.strokeStyle = '#e8b98e'; g.lineWidth = 3; g.lineCap = 'round'; for (const m of [-1, 1]) { const q = Math.sin(t * 13 + m) * .5; g.beginPath(); g.moveTo(-1, m * 4); g.lineTo(-1 + Math.cos(q) * 9 * lift, m * (4 + 9 * lift) + q * 3); g.stroke(); } }
  g.fillStyle = '#365a72'; g.beginPath(); g.ellipse(-2, 0, 5.4, 7, 0, 0, TAU); g.fill(); g.fillStyle = '#b98f4d'; g.beginPath(); g.arc(-1, 0, 6.6, 0, TAU); g.fill(); g.fillStyle = '#e4c27f'; g.beginPath(); g.arc(-1.4, -.6, 5.9, 0, TAU); g.fill(); g.strokeStyle = 'rgba(130,90,35,.6)'; g.lineWidth = .7; g.beginPath(); g.arc(-1.4, -.6, 4.1, 0, TAU); g.stroke(); g.fillStyle = '#f2d99c'; g.beginPath(); g.arc(-1.4, -.6, 2.4, 0, TAU); g.fill();
}
