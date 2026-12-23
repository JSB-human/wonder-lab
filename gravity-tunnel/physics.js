// 물리와 도시 좌표, 표기. (화면과 무관한 순수 함수)
export const Tunnel = (() => {
  const R = 6371e3;
  const G = 6.6743e-11;
  // PREM layers: [top radius km, density polynomial a0..a3 in g/cm³ of x = r/R]
  const PREM = [
    [1221.5, [13.0885, 0, -8.8381, 0]],          // inner core
    [3480.0, [12.5815, -1.2638, -3.6426, -5.5281]], // outer core
    [5701.0, [7.9565, -6.4761, 5.5283, -3.0807]], // lower mantle
    [5771.0, [5.3197, -1.4836, 0, 0]],           // transition zone
    [5971.0, [11.2494, -8.0298, 0, 0]],
    [6151.0, [7.1089, -3.8045, 0, 0]],
    [6346.6, [2.6910, 0.6924, 0, 0]],            // LVZ + LID
    [6356.0, [2.900, 0, 0, 0]],                  // lower crust
    [6368.0, [2.600, 0, 0, 0]],                  // upper crust
    [6371.0, [1.020, 0, 0, 0]],                  // ocean layer
  ];
  function density(r) {
    const km = r / 1000, x = r / R;
    for (const [top, a] of PREM) {
      if (km <= top) return 1000 * (a[0] + a[1] * x + a[2] * x * x + a[3] * x * x * x);
    }
    return 0;
  }
  const N = 6371 * 4; // 250 m shells
  const dr = R / N;
  const Mtab = new Float64Array(N + 1);
  for (let i = 1; i <= N; i++) {
    const r0 = (i - 1) * dr, r1 = i * dr;
    const f = (r) => 4 * Math.PI * r * r * density(r);
    Mtab[i] = Mtab[i - 1] + dr / 6 * (f(r0 + 1e-3) + 4 * f((r0 + r1) / 2) + f(r1 - 1e-3));
  }
  const M = Mtab[N];
  const gSurf = G * M / (R * R);
  function gPREM(r) {
    if (r <= 0) return 0;
    if (r >= R) return G * M / (r * r);
    const t = r / dr, i = Math.floor(t), fr = t - i;
    const m = Mtab[i] + (Mtab[Math.min(i + 1, N)] - Mtab[i]) * fr;
    return G * m / (r * r);
  }
  const gUniform = (r) => gSurf * Math.min(r, R) / R;
  const gOf = (model) => (model === 'prem' ? gPREM : gUniform);

  /**
   * Fall along a chord whose closest approach to the centre is d (m); s is the position
   * along the chord measured from its midpoint, starting at rest at s = half.
   * gamma: optional linear damping (1/s), illustrative only.
   */
  function simulate(model, half, d, opts = {}) {
    const g = gOf(model);
    const gamma = opts.gamma || 0;
    const dt = opts.dt || 0.5;
    const tMax = opts.tMax || 3 * 3600;
    const every = opts.sampleEvery || 4;
    const acc = (s, v) => {
      const r = Math.hypot(d, s);
      return (r > 0 ? -g(r) * s / r : 0) - gamma * v;
    };
    let s = half, v = 0, t = 0, k = 0, vMax = 0;
    const T = [0], S = [s], V = [0];
    while (t < tMax) {
      const a1 = acc(s, v), b1 = v;
      const a2 = acc(s + b1 * dt / 2, v + a1 * dt / 2), b2 = v + a1 * dt / 2;
      const a3 = acc(s + b2 * dt / 2, v + a2 * dt / 2), b3 = v + a2 * dt / 2;
      const a4 = acc(s + b3 * dt, v + a3 * dt), b4 = v + a3 * dt;
      const sN = s + dt / 6 * (b1 + 2 * b2 + 2 * b3 + b4);
      const vN = v + dt / 6 * (a1 + 2 * a2 + 2 * a3 + a4);
      if (!gamma && v < 0 && vN >= 0) { // turning point = the far entrance
        const f = v / (v - vN);
        const tA = t + f * dt;
        T.push(tA); S.push(s + (sN - s) * f); V.push(0);
        return { T, S, V, tArrive: tA, vMax, half, d, model };
      }
      s = sN; v = vN; t += dt;
      vMax = Math.max(vMax, Math.abs(v));
      if (++k % every === 0) { T.push(t); S.push(s); V.push(v); }
    }
    return { T, S, V, tArrive: null, vMax, half, d, model };
  }

  function centralAngle(lat1, lon1, lat2, lon2) {
    const r = Math.PI / 180;
    const p1 = lat1 * r, p2 = lat2 * r, dl = (lon2 - lon1) * r, dp = p2 - p1;
    const a = Math.sin(dp / 2) ** 2 + Math.cos(p1) * Math.cos(p2) * Math.sin(dl / 2) ** 2;
    return 2 * Math.asin(Math.min(1, Math.sqrt(a)));
  }
  function chord(a, b) {
    const c = centralAngle(a.lat, a.lon, b.lat, b.lon);
    return {
      angle: c,
      length: 2 * R * Math.sin(c / 2),
      half: R * Math.sin(c / 2),
      d: Math.max(0, R * Math.cos(c / 2)),
      maxDepth: R * (1 - Math.cos(c / 2)),
      surface: R * c,
    };
  }
  const antipode = (lat, lon) => ({ lat: -lat, lon: lon > 0 ? lon - 180 : lon + 180 });
  const halfPeriodUniform = () => Math.PI * Math.sqrt(R / gSurf);

  return { R, G, M, gSurf, density, gPREM, gUniform, gOf, simulate, centralAngle, chord, antipode, halfPeriodUniform, PREM };
})();

export const CITIES = [
  { id: 'seoul', name: '서울', lat: 37.5665, lon: 126.9780 },
  { id: 'busan', name: '부산', lat: 35.1796, lon: 129.0756 },
  { id: 'jeju', name: '제주', lat: 33.4996, lon: 126.5312 },
  { id: 'tokyo', name: '도쿄', lat: 35.6762, lon: 139.6503 },
  { id: 'beijing', name: '베이징', lat: 39.9042, lon: 116.4074 },
  { id: 'singapore', name: '싱가포르', lat: 1.3521, lon: 103.8198 },
  { id: 'sydney', name: '시드니', lat: -33.8688, lon: 151.2093 },
  { id: 'moscow', name: '모스크바', lat: 55.7558, lon: 37.6173 },
  { id: 'london', name: '런던', lat: 51.5074, lon: -0.1278 },
  { id: 'paris', name: '파리', lat: 48.8566, lon: 2.3522 },
  { id: 'capetown', name: '케이프타운', lat: -33.9249, lon: 18.4241 },
  { id: 'newyork', name: '뉴욕', lat: 40.7128, lon: -74.0060 },
  { id: 'la', name: '로스앤젤레스', lat: 34.0522, lon: -118.2437 },
  { id: 'saopaulo', name: '상파울루', lat: -23.5505, lon: -46.6333 },
  { id: 'buenosaires', name: '부에노스아이레스', lat: -34.6037, lon: -58.3816 },
];
export const ANTI = 'anti';
export const GAMMA = 5e-4; // illustrative damping (1/s)

export function fmtDur(sec) {
  const s = Math.round(sec);
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), r = s % 60;
  return h ? `${h}시간 ${m}분 ${r}초` : `${m}분 ${r}초`;
}
export function clock(sec) {
  const s = Math.round(sec);
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), r = s % 60;
  const mm = String(m).padStart(h ? 2 : 1, '0'), ss = String(r).padStart(2, '0');
  return h ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}
export const km = (m) => `${Math.round(m / 1000).toLocaleString('ko-KR')} km`;
export const kmh = (ms) => `${Math.round(Math.abs(ms) * 3.6).toLocaleString('ko-KR')} km/h`;
export const coord = (p) => `${Math.abs(p.lat).toFixed(2)}°${p.lat >= 0 ? 'N' : 'S'} ${Math.abs(p.lon).toFixed(2)}°${p.lon >= 0 ? 'E' : 'W'}`;
