// 충돌 효과 계산과 자료 (Collins·Melosh·Marcus 2005). 식 번호는 논문 번호.
/* ==============================================================
 * PHYSICS — Collins, Melosh & Marcus (2005), Earth Impact Effects Program,
 * Meteoritics & Planetary Science 40(6) 817–840. Equation numbers in comments.
 * Pure functions; runs in node for testing.
 * ============================================================ */
export const Impact = (() => {
  const H = 8000;          // scale height (m)
  const RHO0 = 1;          // surface air density (kg/m3)
  const CD = 2;            // drag coefficient
  const G = 9.81;          // surface gravity
  const RE = 6371e3;       // Earth radius (m)
  const FP = 7;            // pancake factor
  const ETA = 3e-3;        // luminous efficiency
  const MT = 4.184e15;     // J per megaton TNT
  const KT = 4.184e12;
  const rhoAir = (z) => RHO0 * Math.exp(-z / H); // eq 5

  /** Atmospheric entry. L0 (m), rhoI (kg/m3), v0 (m/s), theta (deg). */
  function entry(L0, rhoI, v0, thetaDeg) {
    const s = Math.sin(thetaDeg * Math.PI / 180);
    const m = Math.PI / 6 * rhoI * L0 ** 3;
    const E0 = 0.5 * m * v0 * v0;                                              // eq 1
    const out = {
      m, E0, v0, L0, breakup: false, airburst: false, skipped: false,
      zStar: null, zb: null, vi: v0, Ei: E0, Eair: 0, spread: L0, crater: true,
    };
    if (L0 >= 1000) { out.skipped = true; return out; } // paper: entry model only for L0 < 1 km
    const Y = 10 ** (2.107 + 0.0624 * Math.sqrt(rhoI));                       // eq 9 (Pa)
    const If = 4.07 * CD * H * Y / (rhoI * L0 * v0 * v0 * s);                   // eq 12
    const vAt = (z) => v0 * Math.exp(-3 * rhoAir(z) * CD * H / (4 * rhoI * L0 * s)); // eq 8
    const vTerm = Math.sqrt(4 * rhoI * L0 * G / (3 * CD * RHO0));
    out.Y = Y; out.If = If;
    if (If >= 1) { // strong enough to reach the ground intact
      out.vi = Math.max(vAt(0), vTerm);
      out.Ei = 0.5 * m * out.vi ** 2;
      out.Eair = E0 - out.Ei;
      return out;
    }
    const zStar = -H * (Math.log(Y / (RHO0 * v0 * v0)) + 1.308 - 0.314 * If - 1.303 * Math.sqrt(1 - If)); // eq 11
    out.breakup = true;
    out.zStar = zStar;
    const vStar = vAt(zStar);
    const rs = rhoAir(zStar);
    const l = L0 * s * Math.sqrt(rhoI / (CD * rs));                            // eq 16
    const Lz = (z) => L0 * Math.sqrt(1 + (2 * H / l) ** 2 * (Math.exp((zStar - z) / (2 * H)) - 1) ** 2); // eq 15
    const zb = zStar - 2 * H * Math.log(1 + l / (2 * H) * Math.sqrt(FP * FP - 1)); // eq 18
    out.zb = zb;
    const zLow = Math.max(zb, 0);
    // integral in eq 17 (closed forms eq 19/20), evaluated with Simpson's rule
    const N = 400, h = (zStar - zLow) / N;
    let I = 0;
    for (let k = 0; k <= N; k++) {
      const z = zLow + k * h;
      I += Math.exp((zStar - z) / H) * Lz(z) ** 2 * (k === 0 || k === N ? 1 : (k % 2 ? 4 : 2));
    }
    I *= h / 3;
    const v = vStar * Math.exp(-0.75 * CD * rs / (rhoI * L0 ** 3 * s) * I);   // eq 17
    if (zb > 0) {
      out.airburst = true;
      out.crater = false;
      out.vi = v;
      out.Ei = 0;
      out.Eair = E0 - 0.5 * m * v * v;
    } else {
      out.vi = Math.max(v, Math.sqrt(4 * rhoI * (L0 / 2) * G / (3 * CD * RHO0)));
      out.Ei = 0.5 * m * out.vi ** 2;
      out.Eair = E0 - out.Ei;
      out.spread = Lz(0);
    }
    return out;
  }

  /** Crater dimensions (m). vi surface velocity (m/s), rhoT target density. */
  function crater(L0, rhoI, vi, thetaDeg, rhoT) {
    const s = Math.sin(thetaDeg * Math.PI / 180);
    const Dtc = 1.161 * Math.cbrt(rhoI / rhoT) * L0 ** 0.78 * vi ** 0.44 * G ** -0.22 * Math.cbrt(s); // eq 21
    const dtc = Dtc / (2 * Math.SQRT2);                                         // eq 25
    if (Dtc > 2560) {
      const Dfr = 1.17 * (Dtc / 1000) ** 1.13 / 3.2 ** 0.13 * 1000;             // eq 27
      const dfr = 0.4 * (Dfr / 1000) ** 0.3 * 1000;                             // eq 28
      return { Dtc, dtc, Dfr, dfr, complex: true };
    }
    const Dfr = 1.25 * Dtc;                                                     // eq 22
    const Vbr = 0.032 * Dfr ** 3;                                               // eq 23
    const hfr = 0.07 * Dtc ** 4 / Dfr ** 3;                                     // eq 48
    const tbr = 2.8 * Vbr * (dtc + hfr) / (dtc * Dfr * Dfr);                    // eq 24
    const dfr = dtc + hfr - tbr;                                                // eq 26
    return { Dtc, dtc, Dfr, dfr, complex: false };
  }

  const fireballRadius = (E) => 0.002 * Math.cbrt(E);                         // eq 32
  /** Thermal exposure (J/m2) at ground range r, incl. fireball-below-horizon factor. */
  function thermalExposure(E, r) {
    const Rf = fireballRadius(E);
    const h = (1 - Math.cos(r / RE)) * RE;                                      // eq 37
    if (h >= Rf) return 0;
    const d = Math.acos(h / Rf);
    const f = (2 / Math.PI) * (d - (h / Rf) * Math.sin(d));                     // eq 36
    return f * ETA * E / (2 * Math.PI * r * r);                                 // eq 34
  }
  const ignitionThreshold = (mj1Mt, E) => mj1Mt * 1e6 * (E / MT) ** (1 / 6);    // eq 39

  const magnitude = (E) => 0.67 * Math.log10(E) - 5.87;                         // eq 40
  function effMagnitude(M, rkm) {                                               // eq 41a–c
    if (rkm < 60) return M - 0.0238 * rkm;
    if (rkm < 700) return M - 0.0048 * rkm - 1.1644;
    return M - 1.66 * Math.log10(rkm / (RE / 1000)) - 6.399;
  }
  const recurrence = (E) => 109 * (E / MT) ** 0.78;                             // eq 3 (years)

  /** Peak overpressure (Pa) at ground range r (m) for energy E (J), burst altitude zb (m). */
  function overpressure(E, r, zb = 0) {
    const sc = Math.cbrt(E / KT);
    const r1 = Math.max(r, 1e-3) / sc;                                          // eq 57
    const zb1 = zb / sc;
    const px = 75000;
    const surface = (rx) => px * rx / (4 * r1) * (1 + 3 * (rx / r1) ** 1.3);     // eq 54
    if (zb1 <= 0) return surface(290);
    const rm1 = zb1 >= 550 ? Infinity : 550 * zb1 / (1.2 * (550 - zb1));        // eq 58
    if (r1 >= rm1) return surface(289 + 0.65 * zb1);
    const p0 = 3.14e11 * zb1 ** -2.6;                                           // eq 56a
    const beta = 34.87 * zb1 ** -1.73;                                          // eq 56b
    return p0 * Math.exp(-beta * r1);                                           // eq 55
  }
  function windSpeed(p) {                                                       // eq 59
    const P0 = 1e5, c0 = 330;
    return 5 * p / (7 * P0) * c0 / Math.sqrt(1 + 6 * p / (7 * P0));
  }
  /** Largest range r where fn(r) >= thr (log scan + bisection). */
  function radiusWhere(fn, thr, rMin = 1, rMax = Math.PI * RE) {
    const steps = 500, k = (rMax / rMin) ** (1 / steps);
    let last = null;
    for (let i = 0, r = rMin; i <= steps; i++, r *= k) if (fn(r) >= thr) last = r;
    if (last === null) return 0;
    let lo = last, hi = Math.min(last * k, rMax);
    for (let i = 0; i < 50; i++) {
      const mid = (lo + hi) / 2;
      if (fn(mid) >= thr) lo = mid; else hi = mid;
    }
    return lo;
  }

  /** Full scenario: returns entry, crater, and the list of effect radii (m). */
  function scenario({ L0, rho, v, angle, rhoT }) {
    const en = entry(L0, rho, v * 1000, angle);
    const res = { en, E0: en.E0, Mt: en.E0 / MT, rec: recurrence(en.E0), rings: [] };
    const add = (id, r, extra = {}) => res.rings.push({ id, r, ...extra });

    if (en.crater) {
      const cr = crater(L0, rho, en.vi, angle, rhoT);
      res.crater = cr;
      res.field = en.breakup && en.spread / Math.sin(angle * Math.PI / 180) >= cr.Dtc;
      res.M = magnitude(en.Ei);
      const E = en.Ei;
      add('crater', cr.Dfr / 2);
      if (en.vi >= 15000) {
        res.Rf = fireballRadius(E);
        add('fireball', res.Rf);
        for (const [id, mj] of [['clothes', 1.0], ['burn3', 0.42], ['burn2', 0.25]]) {
          add(id, radiusWhere((r) => thermalExposure(E, r), ignitionThreshold(mj, E)));
        }
      }
      for (const [id, pa] of [['p273', 273000], ['p42', 42600], ['p27', 26800], ['p7', 6900]]) {
        add(id, radiusWhere((r) => overpressure(E, r, 0), pa));
      }
      add('trees', radiusWhere((r) => windSpeed(overpressure(E, r, 0)), 62));
      add('quake', radiusWhere((r) => effMagnitude(res.M, r / 1000), 6));
    } else {
      const E = en.Eair, zb = en.zb;
      for (const [id, pa] of [['p273', 273000], ['p42', 42600], ['p27', 26800], ['p7', 6900]]) {
        add(id, radiusWhere((r) => overpressure(E, r, zb), pa));
      }
      add('trees', radiusWhere((r) => windSpeed(overpressure(E, r, zb)), 62));
    }
    return res;
  }

  return {
    entry, crater, fireballRadius, thermalExposure, ignitionThreshold, magnitude, effMagnitude,
    recurrence, overpressure, windSpeed, radiusWhere, scenario, MT, KT,
  };
})();

/* ==============================================================
 * DATA
 * ============================================================ */
// tier 1 = Seoul core, 2 = capital area, 3 = Korean peninsula, 4 = East Asia
export const PLACES = [
  ['서울시청', 37.5663, 126.9779, 1], ['경복궁', 37.5796, 126.9770, 1], ['N서울타워', 37.5512, 126.9882, 1],
  ['서울역', 37.5547, 126.9707, 1], ['여의도 국회', 37.5318, 126.9142, 1], ['강남역', 37.4979, 127.0276, 1],
  ['롯데월드타워', 37.5125, 127.1025, 1], ['홍대입구', 37.5572, 126.9245, 1], ['동대문DDP', 37.5665, 127.0092, 1],
  ['서울대', 37.4600, 126.9519, 1], ['상암 월드컵경기장', 37.5683, 126.8972, 1],
  ['김포공항', 37.5583, 126.7906, 2], ['인천공항', 37.4602, 126.4407, 2], ['수원역', 37.2656, 127.0000, 2],
  ['의정부역', 37.7385, 127.0459, 2], ['판교', 37.3948, 127.1112, 2], ['인천시청', 37.4563, 126.7052, 2],
  ['킨텍스', 37.6688, 126.7453, 2], ['북한산 백운대', 37.6588, 126.9779, 2], ['부천시청', 37.5035, 126.7660, 2],
  ['안양역', 37.4016, 126.9228, 2], ['송도', 37.3925, 126.6386, 2],
  ['개성', 37.9707, 126.5544, 3], ['춘천', 37.8813, 127.7298, 3], ['천안', 36.8151, 127.1139, 3],
  ['대전', 36.3504, 127.3845, 3], ['강릉', 37.7519, 128.8761, 3], ['대구', 35.8714, 128.6014, 3],
  ['광주', 35.1595, 126.8526, 3], ['부산', 35.1796, 129.0756, 3], ['평양', 39.0392, 125.7625, 3],
  ['제주', 33.4996, 126.5312, 3],
  ['도쿄', 35.6762, 139.6503, 4], ['오사카', 34.6937, 135.5023, 4], ['베이징', 39.9042, 116.4074, 4],
  ['상하이', 31.2304, 121.4737, 4], ['블라디보스토크', 43.1155, 131.8855, 4], ['타이베이', 25.0330, 121.5654, 4],
].map(([name, lat, lon, tier]) => ({ name, lat, lon, tier }));

export const RINGS = {
  crater:   { name: '분화구', desc: '땅이 파여 사라지는 범위 (가장자리까지)', color: '#a1a1aa' },
  fireball: { name: '불덩이 안', desc: '뜨거운 증기 구름이 덮는 범위', color: '#fff3c4' },
  clothes:  { name: '옷에 불이 붙는 열', desc: '1 Mt 기준 1.0 MJ/m², 에너지의 1/6제곱으로 늘림', color: '#fb923c' },
  burn3:    { name: '3도 화상', desc: '1 Mt 기준 0.42 MJ/m²', color: '#f97316' },
  burn2:    { name: '2도 화상', desc: '1 Mt 기준 0.25 MJ/m²', color: '#fdba74' },
  p273:     { name: '철골 고층 건물 붕괴 직전', desc: '과압 273 kPa (약 40 psi)', color: '#ef4444' },
  p42:      { name: '여러 층 내력벽 건물 붕괴', desc: '과압 42.6 kPa (약 6.2 psi)', color: '#f43f5e' },
  p27:      { name: '목조 건물 거의 완전 붕괴', desc: '과압 26.8 kPa (약 3.9 psi)', color: '#e879f9' },
  trees:    { name: '나무 90% 쓰러짐', desc: '폭풍 뒤 바람 62 m/s 이상', color: '#4ade80' },
  p7:       { name: '유리창 깨짐', desc: '과압 6.9 kPa (약 1 psi)', color: '#60a5fa' },
  quake:    { name: '강한 지진동 (수정 메르칼리 VII–VIII)', desc: '그 자리 체감 규모 6 이상 · 부실 건물 큰 피해', color: '#facc15' },
};

export const PRESETS = [
  {
    id: 'chelyabinsk', name: '첼랴빈스크', sub: '2013 · 19.8 m',
    L0: 19.8, rho: 3300, v: 19.16, angle: 18.3, rhoT: 2500,
    note: '2013년 2월 15일 러시아 첼랴빈스크 상공. 지름 약 19.8 m, 밀도 3,300 kg/m³, 속도 19.16 km/s, 각도 18.3° (Popova 외 2013). 관측 에너지는 약 500 kt, 가장 밝았던 고도는 약 29–30 km였고 깨진 유리 등으로 약 1,500명이 다쳤습니다. 이 모델의 폭풍 식은 이렇게 높은 공중폭발의 지상 피해를 실제보다 작게 냅니다.',
  },
  {
    id: 'tunguska', name: '퉁구스카급', sub: '1908 · 75 m',
    L0: 75, rho: 2000, v: 17, angle: 45, rhoT: 2500,
    note: '1908년 시베리아 퉁구스카에서는 약 2,000 km² 숲이 쓰러졌습니다. Collins 외(2005)가 퉁구스카와 비교한 예시(지름 75 m, 밀도 2,000 kg/m³)를 썼고, 속도 17 km/s는 이 페이지의 가정입니다. 실제 크기·에너지 추정은 연구마다 다릅니다.',
  },
  {
    id: 'meteor', name: '미티어 크레이터', sub: '약 5만 년 전 · 40 m 철',
    L0: 40, rho: 8000, v: 20, angle: 45, rhoT: 2500,
    note: '미국 애리조나의 지름 약 1.2 km 분화구. Collins 외(2005)의 예시 조건(지름 40 m 철, 20 km/s, 45°, 퇴적암)입니다. 대기를 지나며 크게 느려져 불덩이 열복사가 거의 없다는 점까지 논문과 같게 나옵니다.',
  },
  {
    id: 'apophis', name: '아포피스 크기', sub: '가정 · 340 m',
    L0: 340, rho: 3000, v: 12.6, angle: 45, rhoT: 2500,
    note: '소행성 99942 아포피스는 지름 약 340 m입니다. 2029년 4월 13일 지구에서 약 3만 2천 km 거리로 안전하게 지나가며, NASA는 앞으로 최소 100년 동안 충돌 위험이 없다고 밝혔습니다. 여기서는 "만약 부딪힌다면"을 계산합니다. 속도 12.6 km/s와 밀도 3,000 kg/m³는 가정입니다.',
  },
  {
    id: 'chicxulub', name: '칙술루브', sub: '6,600만 년 전 · 10 km',
    L0: 10000, rho: 2700, v: 20, angle: 60, rhoT: 2500,
    note: '공룡 대멸종을 부른 멕시코 유카탄 충돌. 지름 약 10 km(추정 10–15 km), 각도는 45–60°로 가파르게 떨어졌다고 봅니다(Collins 외 2020). 이 모델에 10 km를 넣으면 실제 분화구(약 180 km)보다 작게 나옵니다. 크기·속도 추정의 불확실성이 그만큼 큽니다. 전 지구 기후 영향은 계산하지 않습니다.',
  },
];

/* ==============================================================
 * FORMATTING
 * ============================================================ */
const SUP = { '-': '⁻', 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹' };
export const sci = (x, d = 2) => {
  if (!isFinite(x) || x <= 0) return '0';
  const e = Math.floor(Math.log10(x));
  const m = x / 10 ** e;
  return `${m.toFixed(d - 1)}×10${String(e).split('').map((c) => SUP[c]).join('')}`;
};
export const sig = (x, n = 3) => {
  if (x === 0) return '0';
  const p = Math.max(0, n - 1 - Math.floor(Math.log10(Math.abs(x))));
  return Number(x.toFixed(Math.min(p, 6))).toLocaleString('ko-KR', { maximumFractionDigits: Math.min(p, 6) });
};
export function koBig(x, n = 3) { // 12345678 -> "1,235만"
  if (x >= 1e12) return `${sig(x / 1e12, n)}조`;
  if (x >= 1e8) return `${sig(x / 1e8, n)}억`;
  if (x >= 1e4) return `${sig(x / 1e4, n)}만`;
  return sig(x, n);
}
export function fmtTNT(J) {
  const mt = J / Impact.MT;
  if (mt >= 1e4) return `${koBig(mt)} Mt`;
  if (mt >= 1) return `${sig(mt)} Mt`;
  if (mt >= 1e-3) return `${sig(mt * 1000)} kt`;
  return `${sig(mt * 1e6)} t`;
}
export function fmtLen(m) {
  if (m >= Math.PI * 6371e3 * 0.999) return '지구 반대편까지';
  if (m >= 1e5) return `${Math.round(m / 1000).toLocaleString('ko-KR')} km`;
  if (m >= 1000) return `${sig(m / 1000)} km`;
  return `${sig(m, 2)} m`;
}
export function fmtYears(y) {
  if (y < 1 / 12) return `약 ${Math.max(1, Math.round(y * 365))}일에 한 번`;
  if (y < 1) return `약 ${Math.round(y * 12)}개월에 한 번`;
  return `약 ${koBig(y, 2)}년에 한 번`;
}
export const matName = (rho) => ({ 1000: '혜성 얼음', 2000: '가벼운 암석', 2700: '암석', 3000: '석질', 3300: '석질', 8000: '철' }[rho] || '암석');

/* ==============================================================
 * GEOGRAPHY
 * ============================================================ */
export const KM_LAT = 110.574;
export const kmLon = (lat) => 111.32 * Math.cos(lat * Math.PI / 180);
export function haversineKm(a, b) {
  const r = Math.PI / 180, dp = (b.lat - a.lat) * r, dl = (b.lon - a.lon) * r;
  const h = Math.sin(dp / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dl / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.min(1, Math.sqrt(h)));
}
const DIRS = ['북', '북동', '동', '남동', '남', '남서', '서', '북서'];
export function placeName(p) {
  let best = null, bd = Infinity;
  for (const q of PLACES) {
    const d = haversineKm(p, q);
    if (d < bd) { bd = d; best = q; }
  }
  if (bd < 1.2) return `${best.name} 부근`;
  const dx = (p.lon - best.lon) * kmLon(best.lat), dy = (p.lat - best.lat) * KM_LAT;
  const ang = (Math.atan2(dx, dy) * 180 / Math.PI + 360 + 22.5) % 360;
  return `${best.name}에서 ${DIRS[Math.floor(ang / 45)]}쪽 ${sig(bd, 2)} km`;
}
