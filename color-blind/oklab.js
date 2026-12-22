// OKLab (Björn Ottosson, 2020). 색차는 세 축의 유클리드 거리.
const lin = (c) => (c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4), gam = (c) => (c <= .0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - .055);
export function toRGB([L, a, b]) { const l = (L + .3963377774 * a + .2158037573 * b) ** 3, m = (L - .1055613458 * a - .0638541728 * b) ** 3, s = (L - .0894841775 * a - 1.291485548 * b) ** 3; return [4.0767416621 * l - 3.3077115913 * m + .2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - .3413193965 * s, -.0041960863 * l - .7034186147 * m + 1.707614701 * s]; }
export function fromRGB8(c) { const [r, g, b] = c.map((v) => lin(v / 255)), l = Math.cbrt(.4122214708 * r + .5363325363 * g + .0514459929 * b), m = Math.cbrt(.2119034982 * r + .6806995451 * g + .1073969566 * b), s = Math.cbrt(.0883024619 * r + .2817188376 * g + .6299787005 * b); return [.2104542553 * l + .793617785 * m - .0040720468 * s, 1.9779984951 * l - 2.428592205 * m + .4505937099 * s, .0259040371 * l + .7827717662 * m - .808675766 * s]; }
export const inGamut = (lab) => toRGB(lab).every((v) => v >= 0 && v <= 1);
export const rgb8 = (lab) => toRGB(lab).map((v) => Math.round(gam(Math.min(1, Math.max(0, v))) * 255));
export const css = (c) => `rgb(${c.join(' ')})`;
export const dE = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
export const lch = (L, C, h) => [L, C * Math.cos(h), C * Math.sin(h)];
/** 색상 h 둘레에서 목표 색차만큼 떨어진 두 색. 화면에 실제로 찍히는 8비트 색으로 다시 재서 확인한다. */
export function pair(h, target, rand = Math.random) {
  for (let k = 0; k < 400; k++) {
    const L = .46 + rand() * .34, C = .05 + rand() * .1, base = lch(L, C, h); if (!inGamut(base)) continue; const kind = ['L', 'L', 'h', 'h', 'c'][Math.floor(rand() * 5)], s = rand() < .5 ? -1 : 1; let odd;
    if (kind === 'L') odd = lch(L + s * target, C, h); else if (kind === 'c') { if (C + s * target < .02) continue; odd = lch(L, C + s * target, h); } else { const q = target / (2 * C); if (q > .8) continue; odd = lch(L, C, h + s * 2 * Math.asin(q)); }
    if (!inGamut(odd)) continue; const A = rgb8(base), B = rgb8(odd), d = dE(fromRGB8(A), fromRGB8(B)); if (Math.abs(d - target) < Math.max(.0015, target * .12)) return { a: A, b: B, d, kind, h };
  } return pair(h + .2, target, rand);
}
