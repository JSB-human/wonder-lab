// 불꽃 설계도: 터질 때 불티의 출발 속도와 수명을 한꺼번에 정한다. 이후 움직임은 GPU가 공식으로 계산한다.
import { rng } from '../lib/kit.js';

export const COLORS = [ // 불꽃색은 금속염의 이름으로 부른다
  { n: '섞어서', c: null, css: 'conic-gradient(#ff5a4d,#ffb648,#6de07a,#5aa9ff,#c07bff,#ff5a4d)' },
  { n: '붉은색', c: [1, .16, .10] }, { n: '주황색', c: [1, .42, .08] }, { n: '금색', c: [1, .70, .26] }, { n: '초록색', c: [.20, 1, .34] }, { n: '파란색', c: [.18, .42, 1] }, { n: '보라색', c: [.66, .24, 1] }, { n: '흰색', c: [1, .94, .86] }
];
export const SHELLS = [
  ['chrys', '국화'], ['peony', '모란'], ['double', '겹꽃'], ['willow', '버들'], ['palm', '야자수'], ['ring', '고리'], ['heart', '하트'], ['word', '글자'], ['crackle', '지글이'], ['comet', '은꼬리'], ['fall', '다리 폭포']
].map(([id, n]) => ({ id, n }));
const GOLD = [1, .62, .20], EMBER = [.95, .30, .06], G = 9.8;

/** emit(p0, v0, 끌림, 색, 끝색, 수명, 크기, {start, flick, grav, kind}) */
export function burst(emit, e, seed) {
  const r = rng(seed), [x, y, z] = e.at, s = e.size, hue = () => COLORS[1 + Math.floor(r() * 6)].c, c = e.color || hue(), c2 = e.color ? mix(e.color, [1, .95, .85], .55) : hue();
  const sphere = (n, f) => { for (let i = 0; i < n; i++) { const u = 1 - 2 * (i + .5) / n, a = i * 2.39996 + r() * .15, q = Math.sqrt(1 - u * u); f([q * Math.cos(a), u, q * Math.sin(a)], i); } };
  const pos = (v, k, t, g = 1) => { const q = (1 - Math.exp(-k * t)) / k; return [x + v[0] * q, y + v[1] * q - g * G / k * (t - q), z + v[2] * q]; };
  // 별 하나와, 지나간 자리에 남는 잔불
  const star = (d, R, k, col, end, life, size, tail = 0, o = {}) => {
    const sp = R * k * (o.even ? 1 : .94 + r() * .12), v = [d[0] * sp, d[1] * sp, d[2] * sp]; emit([x, y, z], v, k, col, end, life * (.9 + r() * .2), size, o);
    for (let i = 0; i < tail; i++) { const t = life * (.05 + .85 * (i + r()) / tail), p = pos(v, k, t, o.grav ?? 1); emit(p, [(r() - .5) * 3, (r() - .5) * 3, (r() - .5) * 3], 1.2, o.tail || end, EMBER, (o.hang || .8) * (.6 + r() * .8), size * .52, { start: t, flick: .7 }); }
  };
  switch (e.type) {
    case 'peony': sphere(150 * s, (d) => star(d, 78 * s, 2.0, c, c2, 1.9, 1.25, 0)); sphere(34, (d) => star(d, 30 * s, 2.0, c2, c2, 1.5, 1.1)); break;
    case 'double': sphere(110 * s, (d) => star(d, 96 * s, 1.9, c, [1, .95, .9], 2.4, 1.2, 2, { tail: GOLD })); sphere(60, (d) => star(d, 52 * s, 1.9, c2, c, 2.1, 1.15)); sphere(24, (d) => star(d, 20 * s, 1.9, [1, .95, .85], c2, 1.5, 1.2)); break;
    case 'willow': sphere(84 * s, (d) => star([d[0], d[1] * .75 + .35, d[2]], 88 * s, 1.5, GOLD, [1, .5, .14], 4.8, 1.0, 24, { hang: 1.7, tail: GOLD, grav: 2.5 })); break;
    case 'palm': for (let i = 0; i < 11; i++) { const a = i / 11 * 6.283 + r() * .3; for (let k = 0; k < 5; k++) star([Math.cos(a) * (.92 - k * .02), .42 + r() * .10, Math.sin(a) * .92], 104 * s, 1.25, [1, .82, .45], c, 3.1, 1.7 - k * .2, 24, { hang: 1.15, tail: GOLD, grav: 1.7 }); } emit([x, y - 78, z], [0, 74 * 1.4, 0], 1.4, GOLD, EMBER, 1.6, 1.4); break;
    case 'ring': { const t = r() * .9 - .45, u = .5 + r() * .5; for (let i = 0; i < 74; i++) { const a = i / 74 * 6.283, q = [Math.cos(a), Math.sin(a) * u, Math.sin(a) * Math.sqrt(1 - u * u)]; star([q[0] * Math.cos(t) - q[1] * Math.sin(t), q[0] * Math.sin(t) + q[1] * Math.cos(t), q[2]], 86 * s, 1.9, c, c2, 2.1, 1.35, 1, { even: true }); } sphere(26, (d) => star(d, 26 * s, 1.9, c2, c2, 1.5, 1.2)); break; }
    case 'heart': for (let i = 0; i < 92; i++) { const t = i / 92 * 6.283, hx = 16 * Math.sin(t) ** 3, hy = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t); star([hx / 17, (hy + 2) / 17, (r() - .5) * .08], 82 * s, 1.9, e.color ? c : [1, .16, .28], [1, .55, .6], 2.6, 1.35, 1, { even: true, grav: .5 }); } break;
    case 'word': { const pts = e.points || []; for (const [a, b] of pts) star([a, b, (r() - .5) * .04], 100 * s, 2.4, e.color ? c : [1, .74, .34], e.color ? c : [1, .86, .6], 3.4, 1.0, 0, { even: true, grav: .28 }); break; }
    case 'crackle': sphere(70 * s, (d, i) => { star(d, 84 * s, 1.7, GOLD, EMBER, 1.7, 1, 3); const t = 1.0 + r() * 1.3, k = 1.7, v = d.map((q) => q * 84 * s * k), p = pos(v, k, t); for (let j = 0; j < 7; j++) { const a = r() * 6.283, b = r() * 2 - 1, w = 26 + r() * 20, q = Math.sqrt(1 - b * b); emit(p, [Math.cos(a) * q * w, b * w, Math.sin(a) * q * w], 5, [1, .93, .75], e.color || GOLD, .32 + r() * .35, .95, { start: t, flick: 1 }); } }); break;
    case 'comet': for (let n = 0; n < 5; n++) { const a = (n - 2) * .16, H = y * (1 - Math.abs(n - 2) * .08); for (let i = 0; i < 46; i++) { const t = i / 46 * 1.7, q = 1 - (1 - t / 1.9) ** 2; emit([x + Math.sin(a) * H * q, 3 + Math.cos(a) * H * q, z], [(r() - .5) * 5, -2 - r() * 4, (r() - .5) * 5], 1.1, e.color ? c : [.92, .94, 1], EMBER, 1.0 + r() * 1.1, .9, { start: t + n * .05, flick: .8 }); } emit([x, 3, z], [Math.sin(a) * H, Math.cos(a) * H, 0], 1, [1, .96, .88], c, 1.9, 2.0, { kind: 1, start: n * .05 }); } break;
    case 'fall': { const n = 1500; for (let i = 0; i < n; i++) { const t = r() * 5.2, fx = -250 + r() * 500, late = Math.abs(fx) / 250 * .7; emit([fx, 17, -520], [(r() - .5) * 4, -1 - r() * 4, (r() - .5) * 3], .5, e.color ? c : [1, .86, .58], GOLD, 1.2 + r() * .7, 1.0, { start: t + late, flick: .55 }); } break; }
    default: sphere(150 * s, (d) => star(d, 100 * s, 1.75, c, c2, 2.5, 1.15, 5, { tail: mix(c, GOLD, .5) }));
  }
}
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);

const wordCache = new Map();
/** 글자를 점으로: 획을 따라 고르게 뽑는다 */
export function wordPoints(text) {
  const k = text.slice(0, 5); if (wordCache.has(k)) return wordCache.get(k);
  const c = document.createElement('canvas'), n = [...k].length || 1, fs = 120; c.width = fs * n + 20; c.height = 150; const g = c.getContext('2d', { willReadFrequently: true }); g.font = `300 ${fs}px "IBM Plex Sans KR","Noto Sans KR",sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff'; g.fillText(k, c.width / 2, 78);
  const W = c.width, d = g.getImageData(0, 0, W, 150).data, on = (x, y) => d[(y * W + x) * 4 + 3] > 110, all = [], out = [], r = rng(8);
  // 획의 한가운데만 남긴다
  const run = (x, y, dx, dy) => { let a = 0, b = 0; while (a < 30 && on(x + dx * (a + 1), y + dy * (a + 1))) a++; while (b < 30 && on(x - dx * (b + 1), y - dy * (b + 1))) b++; return [a, b]; };
  for (let y = 32; y < 118 + 30; y++) for (let x = 32; x < W - 32 || x < W - 5; x++) if (on(x, y)) { const h = run(x, y, 1, 0), v = run(x, y, 0, 1), m = h[0] + h[1] < v[0] + v[1] ? h : v; if (Math.abs(m[0] - m[1]) <= 1) all.push([x, y]); }
  let gap = 5; do { out.length = 0; for (const p of all) if (!out.some((q) => (q[0] - p[0]) ** 2 + (q[1] - p[1]) ** 2 < gap * gap)) out.push(p); gap += .6; } while (out.length > 420);
  const e = Math.min(1.75, .7 + n * .32) / (W / 2), res = out.map(([x, y]) => [(x - W / 2) * e, (76 - y) * e]); wordCache.set(k, res); return res;
}
