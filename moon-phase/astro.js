// 하늘 계산. 각도는 라디안, 벡터는 적도 좌표(J2000) 또는 지평 좌표(동, 북, 위).
export const RAD = Math.PI / 180;
export const LAT = 37.5665, LON = 126.978;
const OBL = 23.4393 * RAD;
export const eqVec = (raH, decD) => { const a = raH * 15 * RAD, d = decD * RAD; return [Math.cos(d) * Math.cos(a), Math.cos(d) * Math.sin(a), Math.sin(d)]; };
const eclToEq = ([x, y, z]) => [x, y * Math.cos(OBL) - z * Math.sin(OBL), y * Math.sin(OBL) + z * Math.cos(OBL)];
export const norm = (v) => { const l = Math.hypot(...v); return v.map((n) => n / l); };
export const apply = (m, v) => [m[0] * v[0] + m[3] * v[1] + m[6] * v[2], m[1] * v[0] + m[4] * v[1] + m[7] * v[2], m[2] * v[0] + m[5] * v[1] + m[8] * v[2]];

// 지방 항성시(시)
export function lst(ms) {
  const d = ms / 864e5 + 2440587.5 - 2451545;
  return (((18.697374558 + 24.06570982441908 * d + LON / 15) % 24) + 24) % 24;
}
// 그날의 적도 좌표 → 지평 좌표
function ofDateToEnu([x, y, z], ms) {
  const t = lst(ms) * 15 * RAD, p = LAT * RAD;
  const xh = x * Math.cos(t) + y * Math.sin(t);
  return [-x * Math.sin(t) + y * Math.cos(t), z * Math.cos(p) - xh * Math.sin(p), z * Math.sin(p) + xh * Math.cos(p)];
}
// 세차: J2000 → 그날
function precess(v, ms) {
  const T = (ms / 864e5 + 2440587.5 - 2451545) / 36525, s = RAD / 3600;
  const ze = 2306.2181 * T * s, th = 2004.3109 * T * s;
  const x = v[0] * Math.cos(ze) - v[1] * Math.sin(ze), y = v[0] * Math.sin(ze) + v[1] * Math.cos(ze), z = v[2];
  const x2 = x * Math.cos(th) - z * Math.sin(th), z2 = x * Math.sin(th) + z * Math.cos(th);
  return [x2 * Math.cos(ze) - y * Math.sin(ze), x2 * Math.sin(ze) + y * Math.cos(ze), z2];
}
/** J2000 적도 벡터를 지평 벡터로 바꾸는 3×3 행렬(열 우선, WebGL 순서) */
export function skyMatrix(ms) {
  return [[1, 0, 0], [0, 1, 0], [0, 0, 1]].flatMap((e) => ofDateToEnu(precess(e, ms), ms));
}

// JPL 근사 궤도요소(1800~2050): 긴반지름, 이심률, 기울기, 평균 황경, 근일점 황경, 승교점, 100년당 평균 황경 변화
const EL = {
  earth: [1.00000261, 0.01671123, 0, 100.46457166, 102.93768193, 0, 35999.37244981],
  수성: [0.38709927, 0.20563593, 7.00497902, 252.2503235, 77.45779628, 48.33076593, 149472.67411175],
  금성: [0.72333566, 0.00677672, 3.39467605, 181.9790995, 131.60246718, 76.67984255, 58517.81538729],
  화성: [1.52371034, 0.0933941, 1.84969142, -4.55343205, -23.94362959, 49.55953891, 19140.30268499],
  목성: [5.202887, 0.04838624, 1.30439695, 34.39644051, 14.72847983, 100.47390909, 3034.74612775],
  토성: [9.53667594, 0.05386179, 2.48599187, 49.95424423, 92.59887831, 113.66242448, 1222.49362201]
};
function helio(k, ms) {
  const [a, e, i, L, w, O, r] = EL[k], T = (ms / 864e5 + 2440587.5 - 2451545) / 36525;
  const M = (L + r * T - w) * RAD; let E = M;
  for (let n = 0; n < 7; n++) E -= (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E));
  const x = a * (Math.cos(E) - e), y = a * Math.sqrt(1 - e * e) * Math.sin(E), W = (w - O) * RAD, o = O * RAD, I = i * RAD;
  const u = x * Math.cos(W) - y * Math.sin(W), v = x * Math.sin(W) + y * Math.cos(W);
  return [u * Math.cos(o) - v * Math.sin(o) * Math.cos(I), u * Math.sin(o) + v * Math.cos(o) * Math.cos(I), v * Math.sin(I)];
}
// 밝기: 거리와 대략의 위상 효과 (절대등급, 위상 계수)
const MAG = { 수성: [-0.4, .035], 금성: [-4.4, .013], 화성: [-1.5, .016], 목성: [-9.4, .005], 토성: [-8.5, .04] };
export const PLANETS = Object.keys(MAG);
export function planets(ms) {
  const e = helio('earth', ms);
  return PLANETS.map((k) => {
    const p = helio(k, ms), g = p.map((n, i) => n - e[i]), r = Math.hypot(...p), d = Math.hypot(...g);
    const ph = Math.acos((r * r + d * d - 1) / (2 * r * d) || 0) / RAD;
    return { name: k, v: eclToEq(g.map((n) => n / d)), mag: MAG[k][0] + 5 * Math.log10(r * d) + MAG[k][1] * ph };
  });
}
export const sunVec = (ms) => eclToEq(norm(helio('earth', ms).map((n) => -n)));

/** 달의 황경·황위(도)와 거리(km). Meeus 47장의 큰 항만 쓴다. */
export function moonEcl(ms) {
  const T = (ms / 864e5 + 2440587.5 - 2451545 + 69 / 86400) / 36525;
  const L = 218.3164477 + 481267.88123421 * T, D = (297.8501921 + 445267.1114034 * T) * RAD, M = (357.5291092 + 35999.0502909 * T) * RAD, m = (134.9633964 + 477198.8675055 * T) * RAD, F = (93.272095 + 483202.0175233 * T) * RAD;
  const s = Math.sin, c = Math.cos;
  const lon = L + 6.288774 * s(m) + 1.274027 * s(2 * D - m) + .658314 * s(2 * D) + .213618 * s(2 * m) - .185116 * s(M) - .114332 * s(2 * F) + .058793 * s(2 * D - 2 * m) + .057066 * s(2 * D - M - m) + .053322 * s(2 * D + m) + .045758 * s(2 * D - M) - .040923 * s(M - m) - .03472 * s(D) - .030383 * s(M + m) + .015327 * s(2 * D - 2 * F) - .012528 * s(m + 2 * F) + .01098 * s(m - 2 * F) + .010675 * s(4 * D - m) + .010034 * s(3 * m) + .008548 * s(4 * D - 2 * m) - .007888 * s(2 * D + M - m) - .006766 * s(2 * D + M) - .005163 * s(D - m);
  const lat = 5.128122 * s(F) + .280602 * s(m + F) + .277693 * s(m - F) + .173237 * s(2 * D - F) + .055413 * s(2 * D - m + F) + .046271 * s(2 * D - m - F) + .032573 * s(2 * D + F) + .017198 * s(2 * m + F) + .009266 * s(2 * D + m - F) + .008822 * s(2 * m - F);
  const dist = 385000.56 - 20905.355 * c(m) - 3699.111 * c(2 * D - m) - 2955.968 * c(2 * D) - 569.925 * c(2 * m) + 48.888 * c(M) + 246.158 * c(2 * D - 2 * m) - 152.138 * c(2 * D - M - m) - 170.733 * c(2 * D + m) - 204.586 * c(2 * D - M) - 129.62 * c(M - m) + 108.743 * c(D) + 104.755 * c(M + m);
  return { lon: ((lon % 360) + 360) % 360, lat, dist };
}
/** 서울에서 본 달의 지평 방향(시차 포함)과 밝은 면 비율 */
export function moon(ms) {
  const { lon, lat, dist } = moonEcl(ms), l = lon * RAD, b = lat * RAD;
  const e = ofDateToEnu(eclToEq([Math.cos(b) * Math.cos(l), Math.cos(b) * Math.sin(l), Math.sin(b)]), ms);
  const k = dist / 6371, v = norm([e[0] * k, e[1] * k, e[2] * k - 1]);
  const sun = apply(skyMatrix(ms), sunVec(ms)), cosE = v[0] * sun[0] + v[1] * sun[1] + v[2] * sun[2];
  return { v, sun, lit: (1 - cosE) / 2 };
}

/* ---------- 달 화면용 ---------- */
export const DAY = 864e5, KST = 324e5;
const mod = (a, n) => ((a % n) + n) % n;
export function sunLon(ms) { // 겉보기 태양 황경(그날 분점). J2000 황경에 세차를 더한다.
  const v = helio('earth', ms), T = (ms / 864e5 + 2440587.5 - 2451545) / 36525;
  return mod(Math.atan2(-v[1], -v[0]) / RAD + 1.3969713 * T - .0057, 360);
}
export const elong = (ms) => mod(moonEcl(ms).lon - sunLon(ms), 360);
/** t 근처에서 이각이 deg가 되는 때 */
export function solvePhase(t, deg) {
  for (let k = 0; k < 8; k++) { const d = mod(deg - elong(t) + 180, 360) - 180; t += d / 12.19075 * DAY; }
  return t;
}
export function nextPhase(t, deg) { let x = solvePhase(t + mod(deg - elong(t), 360) / 12.19075 * DAY, deg); if (x < t) x = solvePhase(x + 29.53 * DAY, deg); return x; }
export const lastNew = (t) => { let x = solvePhase(t - elong(t) / 12.19075 * DAY, 0); if (x > t) x = solvePhase(x - 29.53 * DAY, 0); return x; };
/** 달을 북쪽이 위가 되게 바라볼 때 쓰는 값: 햇빛 방향, 칭동, 지구 그림자 위치(달 반지름 단위) */
export function moonView(ms) {
  const { lon, lat, dist } = moonEcl(ms), s = sunLon(ms) * RAD, l = lon * RAD, b = lat * RAD, T = (ms / 864e5 + 2440587.5 - 2451545) / 36525;
  const m = [Math.cos(b) * Math.cos(l), Math.cos(b) * Math.sin(l), Math.sin(b)], S = [Math.cos(s), Math.sin(s), 0];
  const right = [Math.sin(l), -Math.cos(l), 0], up = [-Math.sin(b) * Math.cos(l), -Math.sin(b) * Math.sin(l), Math.cos(b)], d = (a, c) => a[0] * c[0] + a[1] * c[1] + a[2] * c[2];
  const sunAu = Math.hypot(...helio('earth', ms)) * 149597870.7;
  const toSun = norm([0, 1, 2].map((k) => S[k] * sunAu - m[k] * dist));      // 달에서 본 태양 방향
  const light = [d(toSun, right), d(toSun, up), -d(toSun, m)];
  // 칭동 (Meeus 53장, 광학 칭동만)
  const I = 1.54242 * RAD, Om = (125.0445479 - 1934.1362891 * T) * RAD, F = (93.272095 + 483202.0175233 * T) * RAD, W = l - Om;
  const A = Math.atan2(Math.sin(W) * Math.cos(b) * Math.cos(I) - Math.sin(b) * Math.sin(I), Math.cos(W) * Math.cos(b));
  const libL = mod((A - F) / RAD + 180, 360) - 180, libB = Math.asin(-Math.sin(W) * Math.cos(b) * Math.sin(I) - Math.sin(b) * Math.cos(I)) / RAD;
  // 지구 그림자: 해의 반대편. 본그림자·반그림자 반지름은 시차와 태양 시반경으로
  const mr = Math.asin(1737.4 / dist), par = Math.asin(6378.14 / dist), sr = Math.asin(696000 / sunAu), sp = Math.asin(6378.14 / sunAu), anti = [-S[0], -S[1], 0], f = d(anti, m);
  const shadow = f > .9 ? { x: d(anti, right) / f / mr, y: d(anti, up) / f / mr, umbra: 1.02 * (.998 * par - sr + sp) / mr, pen: 1.02 * (.998 * par + sr + sp) / mr } : null;
  return { light, lit: (1 + light[2]) / 2, libL, libB, dist, elong: mod(lon - s / RAD, 360), shadow };
}
/** 이 뒤에 오는 월식(개기만). 달이 그림자 중심에 가장 가까운 때를 찾는다. */
export function nextTotalEclipse(t, visible = true) {
  for (let k = 0; k < 120; k++) {
    let x = nextPhase(t, 180), best = x, r = 9e9;
    for (let q = -30; q <= 30; q++) { const s = moonView(x + q * 6e4 * 4).shadow, h = Math.hypot(s.x, s.y); if (h < r) { r = h; best = x + q * 24e4; } }
    const s = moonView(best).shadow;
    if (r < s.umbra - 1 && (!visible || moon(best).v[2] > .1)) return best;
    t = x + 5 * DAY;
  }
  return null;
}
/** 서울의 그날(한국 시각 자정~자정) 달 뜨고 지는 시각. 없으면 null */
export function riseSet(day0) {
  const alt = (t) => Math.asin(moon(t).v[2]) / RAD + .83, out = { rise: null, set: null }; let a = alt(day0);
  for (let i = 1; i <= 96; i++) { const t = day0 + i * 9e5, b = alt(t); if (a < 0 && b >= 0) out.rise = t - 9e5 * b / (b - a); if (a >= 0 && b < 0) out.set = t - 9e5 * b / (b - a); a = b; }
  return out;
}
/** 인천 앞바다를 본뜬 조차(m). 태음 반일주조 M2와 태양 반일주조 S2의 맥놀이, 사리는 삭망보다 약 이틀 늦다. */
export function tideAmp(ms) { const M2 = 2.87, S2 = 1.13, p = 2 * elong(ms - 2 * DAY) * RAD; return Math.sqrt(M2 * M2 + S2 * S2 + 2 * M2 * S2 * Math.cos(p)); }
