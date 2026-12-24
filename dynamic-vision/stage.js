/* 간이역의 구경거리: 열차마다 다른 손님, 하루의 빛, 전깃줄의 참새, 기차 바람에 날리는 것들 */
const TAU = Math.PI * 2;
export const THEME = ['마을 열차', '고양이 열차', '수박 열차', '펭귄 열차', '곰 가족 열차', '유령 열차'];
export const TINT = [['#fff9e9', '#efdfbd', '#17606e'], ['#fff0d2', '#f3cf98', '#7a4a2a'], ['#eaf3cf', '#bcd58c', '#2f6b34'], ['#eef8fb', '#c7dfe8', '#2f4f66'], ['#fbeadb', '#dcb891', '#6d4527'], ['#efe6fb', '#c7b6e4', '#4a3a74']];

/** 창문 안의 손님. (x, y)는 창 가운데 아래, s는 창 높이 */
export function rider(g, th, i, x, y, s) {
  const dot = (c, X, Y, r) => { g.fillStyle = c; g.beginPath(); g.arc(X, Y, r, 0, TAU); g.fill(); }, tri = (c, a) => { g.fillStyle = c; g.beginPath(); a.forEach(([X, Y], k) => (k ? g.lineTo(X, Y) : g.moveTo(X, Y))); g.fill(); }, eyes = (d, r, Y, c = '#1d1a18') => { dot(c, x - d, Y, r); dot(c, x + d, Y, r); };
  if (th === 1) { const c = ['#e09a45', '#6b6560', '#f4ead8', '#3a3634'][i % 4]; tri(c, [[x - s * .32, y - s * .5], [x - s * .3, y - s * .94], [x - s * .04, y - s * .66]]); tri(c, [[x + s * .32, y - s * .5], [x + s * .3, y - s * .94], [x + s * .04, y - s * .66]]); dot(c, x, y - s * .38, s * .34); eyes(s * .14, s * .055, y - s * .42, i % 4 === 3 ? '#f1d64e' : '#1d1a18'); dot('#d98079', x, y - s * .3, s * .04); }
  else if (th === 2) { dot('#2f7a3a', x, y - s * .3, s * .46); g.strokeStyle = '#17451f'; g.lineWidth = s * .08; for (const k of [-.5, 0, .5]) { g.beginPath(); g.ellipse(x + k * s * .4, y - s * .3, s * .1, s * .42, k * .4, 0, TAU); g.stroke(); } dot('rgba(255,255,255,.35)', x - s * .16, y - s * .5, s * .08); }
  else if (th === 3) { g.fillStyle = '#23303c'; g.beginPath(); g.ellipse(x, y - s * .22, s * .32, s * .6, 0, 0, TAU); g.fill(); g.fillStyle = '#fbfdff'; g.beginPath(); g.ellipse(x, y - s * .12, s * .22, s * .5, 0, 0, TAU); g.fill(); dot('#fbfdff', x - s * .1, y - s * .52, s * .13); dot('#fbfdff', x + s * .1, y - s * .52, s * .13); eyes(s * .1, s * .05, y - s * .53); tri('#f0a030', [[x - s * .08, y - s * .44], [x + s * .08, y - s * .44], [x, y - s * .3]]); }
  else if (th === 4) { const k = i % 3 === 2 ? .72 : 1, c = ['#8a5a34', '#b58353', '#a06b3e'][i % 3]; dot(c, x - s * .26 * k, y - s * .66 * k, s * .13 * k); dot(c, x + s * .26 * k, y - s * .66 * k, s * .13 * k); dot(c, x, y - s * .38 * k, s * .38 * k); dot('#f1dcc0', x, y - s * .28 * k, s * .17 * k); eyes(s * .14 * k, s * .05, y - s * .45 * k); dot('#2a1c14', x, y - s * .33 * k, s * .06 * k); }
  else if (th === 5) { g.fillStyle = 'rgba(250,250,255,.92)'; g.beginPath(); g.moveTo(x - s * .3, y + s * .1); g.lineTo(x - s * .3, y - s * .5); g.arc(x, y - s * .5, s * .3, Math.PI, 0); g.lineTo(x + s * .3, y + s * .1); g.fill(); eyes(s * .12, s * .07, y - s * .5, '#4a3a74'); dot('#4a3a74', x, y - s * .28, s * .06); }
  else { dot(['#efd0a8', '#e6bf94'][i % 2], x, y - s * .45, s * .2); g.fillStyle = ['#2b2320', '#5a3524', '#8a8a86'][i % 3]; g.beginPath(); g.arc(x, y - s * .5, s * .22, Math.PI, TAU); g.fill(); g.fillStyle = ['#d98b2b', '#7e9b5a', '#a34a5a', '#3f5f8a'][i % 4]; g.beginPath(); g.ellipse(x, y + s * .05, s * .36, s * .34, 0, 0, TAU); g.fill(); }
}

/** 하루의 빛: 낮, 저녁, 밤 */
export const LIGHT = [
  { sky: ['#79c0ca', '#b9dccb', '#f3e6bb'], sun: 'rgba(255,246,214,.85)', ridge: ['#86b3a6', '#5d9486', '#3d7468'], field: ['#d9b544', '#eccb5b'], veil: null, cloud: 'rgba(255,252,238,.78)', lamp: 0 },
  { sky: ['#a9b2dc', '#f3b093', '#ffdc92'], sun: '#fff0b8', ridge: ['#c08a90', '#956a85', '#66527a'], field: ['#dc8c3c', '#f0b254'], veil: 'rgba(170,70,40,.13)', cloud: 'rgba(255,214,190,.8)', lamp: .5 },
  { sky: ['#101a3c', '#1f3668', '#456a98'], sun: '#fdf6d2', ridge: ['#27456f', '#1c345c', '#142748'], field: ['#4a5668', '#66707a'], veil: 'rgba(8,16,52,.44)', cloud: 'rgba(160,180,225,.22)', lamp: 1 }
];

/** 참새 한 마리. fly 0이면 앉아 있고 1이면 날갯짓 */
export function sparrow(g, x, y, s, fly, t, dir = 1) {
  g.save(); g.translate(x, y); g.scale(dir * s, s); g.fillStyle = '#8a5a34'; g.beginPath(); g.ellipse(0, -5, 6.4, 5, -.2, 0, TAU); g.fill(); g.beginPath(); g.moveTo(-4, -6); g.lineTo(-13, -4); g.lineTo(-12, -8); g.fill(); g.fillStyle = '#6d3f22'; g.beginPath(); g.arc(5, -10, 4.2, 0, TAU); g.fill(); g.fillStyle = '#f6ead4'; g.beginPath(); g.ellipse(1.6, -3.4, 4, 3, -.2, 0, TAU); g.fill(); g.beginPath(); g.arc(6, -9, 1.9, 0, TAU); g.fill(); g.fillStyle = '#1c1512'; g.beginPath(); g.arc(6.6, -11, .9, 0, TAU); g.fill(); g.fillStyle = '#d99a3a'; g.beginPath(); g.moveTo(8.8, -10.6); g.lineTo(12, -9.4); g.lineTo(8.8, -8.6); g.fill();
  if (fly) { const w = Math.sin(t * 42) * 8; g.fillStyle = '#a77344'; g.beginPath(); g.moveTo(2, -7); g.lineTo(-8, -7 - w - 3); g.lineTo(-4, -5); g.fill(); } else { g.strokeStyle = '#5a3a20'; g.lineWidth = .9; g.beginPath(); g.moveTo(-1, 0); g.lineTo(-1, -1.4); g.moveTo(2, 0); g.lineTo(2, -1.4); g.stroke(); } g.restore();
}
