/* 쇳가루가 그리는 그림. 모두 -1..1 칸 안에 그린다 */
const T = Math.PI * 2;
const el = (g, c, x, y, a, b, r = 0) => { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, a, b, r, 0, T); g.fill(); };
const poly = (g, c, d) => { g.fillStyle = c; g.fill(new Path2D(d)); };
const line = (g, c, w, d) => { g.strokeStyle = c; g.lineWidth = w; g.lineCap = g.lineJoin = 'round'; g.stroke(new Path2D(d)); };

export const PICS = [
  { name: '나비를', draw(g) {
    for (const s of [1, -1]) { g.save(); g.scale(s, 1);
      poly(g, '#d2461e', 'M.05,-.1C.2,-.75 .7,-1 .95,-.78C1.05,-.45 .75,.02 .05,.06Z'); poly(g, '#f29a1f', 'M.12,-.14C.3,-.6 .65,-.82 .83,-.68C.9,-.45 .62,-.12 .12,-.02Z');
      poly(g, '#7a2f8f', 'M.05,.05C.6,.02 .85,.3 .7,.62C.5,.9 .15,.6 .05,.12Z'); poly(g, '#d76bb0', 'M.13,.13C.5,.13 .68,.32 .57,.53C.42,.7 .2,.45 .13,.16Z');
      el(g, '#2456a8', .62, -.52, .12, .12); el(g, '#fff3cf', .62, -.52, .05, .05); el(g, '#2456a8', .42, .36, .1, .1); line(g, '#2b2024', .035, 'M.03,-.34C.08,-.6 .2,-.72 .3,-.74'); el(g, '#2b2024', .31, -.74, .04, .04); g.restore(); }
    el(g, '#2b2024', 0, .08, .07, .42); el(g, '#2b2024', 0, -.36, .085, .085);
  } },
  { name: '고래를', draw(g) {
    poly(g, '#1d5fae', 'M-.92,.12C-.9,-.38 -.45,-.5 0,-.42C.35,-.36 .5,-.1 .66,-.12C.72,-.22 .62,-.42 .7,-.56C.8,-.52 .84,-.4 .86,-.33C.92,-.4 1,-.44 1.06,-.44C1.05,-.24 .92,-.1 .86,-.02C.76,.4 .3,.62 -.2,.62C-.65,.62 -.92,.42 -.92,.12Z');
    poly(g, '#bfe0f0', 'M-.9,.2C-.6,.3 -.2,.32 .16,.3C.0,.52 -.3,.6 -.44,.58C-.7,.54 -.88,.4 -.9,.2Z'); for (const k of [0, .1, .2]) line(g, '#1d5fae', .018, `M${-.78 + k},${.28 + k * .9}C-.5,${.36 + k} -.2,${.38 + k * .8} ${.06 - k},${.35 + k * .7}`);
    poly(g, '#143f7c', 'M-.2,.28C-.1,.5 .02,.72 .2,.76C.24,.56 .14,.36 .06,.26Z'); el(g, '#fff', -.58, .05, .075, .075); el(g, '#141a30', -.565, .06, .045, .045);
    for (const [s, h] of [[-1, .3], [1, .26], [0, .42]]) line(g, '#22a6c8', .06, `M-.42,-.52Q${-.42 + s * .05},${-.6 - h} ${-.42 + s * .26},${-.52 - h * .75}`); for (const [x, y] of [[-.74, -.62], [-.1, -.62], [-.42, -1]]) el(g, '#22a6c8', x, y, .05, .06);
  } },
  { name: '해바라기를', draw(g) {
    line(g, '#2f8a3f', .07, 'M0,.1C.04,.5 -.02,.8 .02,1'); poly(g, '#3fa04a', 'M.02,.78C.2,.5 .5,.5 .62,.56C.55,.78 .25,.9 .02,.82Z'); poly(g, '#2f8a3f', 'M0,.88C-.2,.62 -.45,.62 -.58,.68C-.5,.88 -.25,.98 0,.92Z');
    for (const [n, r, c, o] of [[15, .48, '#e98a12', 0], [15, .42, '#f7c022', .5]]) for (let i = 0; i < n; i++) { const a = (i + o) / n * T; el(g, c, Math.cos(a) * r, -.25 + Math.sin(a) * r, .2, .075, a); }
    el(g, '#5a2f16', 0, -.25, .29, .29); for (let i = 0; i < 60; i++) { const a = i * 2.39996, r = Math.sqrt(i / 60) * .26; el(g, i % 2 ? '#c5751f' : '#8a4a1c', Math.cos(a) * r, -.25 + Math.sin(a) * r, .018, .018); }
  } },
  { name: '고양이를', draw(g) {
    poly(g, '#e07c22', 'M-.72,-.86C-.5,-.8 -.36,-.66 -.26,-.56C-.1,-.6 .1,-.6 .26,-.56C.36,-.66 .5,-.8 .72,-.86C.78,-.6 .76,-.38 .72,-.24C.86,.1 .72,.72 0,.74C-.72,.72 -.86,.1 -.72,-.24C-.76,-.38 -.78,-.6 -.72,-.86Z');
    for (const s of [1, -1]) { g.save(); g.scale(s, 1); poly(g, '#f3a7a0', 'M.64,-.72C.66,-.56 .64,-.44 .6,-.36C.52,-.46 .46,-.52 .4,-.56C.48,-.64 .56,-.7 .64,-.72Z'); el(g, '#2f9a55', .32, -.06, .15, .17); el(g, '#14201a', .32, -.05, .055, .14); el(g, '#fff', .36, -.12, .03, .03); el(g, '#fbead2', .14, .33, .2, .16); line(g, '#4a2f1c', .02, 'M.36,.3L.92,.2M.36,.36L.92,.42'); line(g, '#a94c12', .055, 'M.76,.0L.6,.04M.76,.16L.62,.17'); g.restore(); }
    line(g, '#a94c12', .06, 'M0,-.55L0,-.32M-.14,-.54L-.12,-.38M.14,-.54L.12,-.38'); poly(g, '#c0392f', 'M-.08,.2L.08,.2L0,.3Z'); line(g, '#4a2f1c', .028, 'M0,.3L0,.38C-.03,.47 -.13,.47 -.17,.41M0,.38C.03,.47 .13,.47 .17,.41');
  } },
  { name: '거북을', draw(g) {
    for (const [x, y, r] of [[-.56, -.5, .7], [.56, -.5, -.7], [-.54, .56, -.7], [.54, .56, .7]]) el(g, '#58a55a', x, y, .17, .3, -r); el(g, '#58a55a', 0, -.76, .19, .22); poly(g, '#58a55a', 'M-.08,.74L0,1L.08,.74Z'); for (const s of [-1, 1]) el(g, '#16241a', s * .09, -.82, .035, .035);
    el(g, '#8a5a1e', 0, .04, .62, .72); const hex = (x, y, r, c) => { g.fillStyle = c; g.beginPath(); for (let i = 0; i < 6; i++) g.lineTo(x + Math.cos(i / 6 * T) * r, y + Math.sin(i / 6 * T) * r); g.fill(); };
    hex(0, .04, .23, '#e0a72c'); for (let i = 0; i < 6; i++) { const a = (i + .5) / 6 * T; hex(Math.cos(a) * .43, .04 + Math.sin(a) * .46, .19, i % 2 ? '#c9761f' : '#d9b23a'); }
  } }
];

/** 그림을 쇳가루 자리로 바꾼다. 색이 바뀌는 가장자리를 따라 바늘이 눕는다 */
export function sample(k, w, h, n, gap) {
  const s = Math.min(w * .47, h * .455), c = document.createElement('canvas'); c.width = Math.ceil(w); c.height = Math.ceil(h); const g = c.getContext('2d', { willReadFrequently: true }); g.translate(w / 2, h / 2); g.scale(s, s); PICS[k].draw(g);
  const W = c.width, H = c.height, D = g.getImageData(0, 0, W, H).data, sw = Math.ceil(W / 8), sh = Math.ceil(H / 8), b = document.createElement('canvas'); b.width = sw; b.height = sh; const q = b.getContext('2d', { willReadFrequently: true }); q.imageSmoothingEnabled = true; q.drawImage(c, 0, 0, sw, sh); const E = q.getImageData(0, 0, sw, sh).data, L = (x, y) => { const i = (Math.max(0, Math.min(sh - 1, y)) * sw + Math.max(0, Math.min(sw - 1, x))) * 4; return (E[i] * .5 + E[i + 1] + E[i + 2] * .3) / 460 + E[i + 3] / 255 * .8; };
  let area = 0; for (let i = 3; i < D.length; i += 4 * 7) if (D[i] > 128) area += 7; const st = Math.max(gap, Math.sqrt(area / n)), out = [];
  for (let y = st / 2, r = 0; y < H; y += st, r++) for (let x = (r & 1 ? .75 : .25) * st; x < W; x += st) { const u = x + (Math.random() - .5) * st * .7, v = y + (Math.random() - .5) * st * .7, i = ((v | 0) * W + (u | 0)) * 4; if (!(D[i + 3] > 128)) continue; const a = u / 8 | 0, d = v / 8 | 0, gx = L(a + 1, d) - L(a - 1, d), gy = L(a, d + 1) - L(a, d - 1), m = Math.hypot(gx, gy); out.push(u, v, m > .03 ? Math.atan2(gx, -gy) : .7 + Math.sin(u * .02 + v * .013) * .9, D[i] / 255, D[i + 1] / 255, D[i + 2] / 255); }
  return out; // x, y, 각도, r, g, b
}
