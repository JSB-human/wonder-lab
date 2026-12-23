(() => {
  'use strict';

  /* ==============================================================
   * PHYSICS — Collins, Melosh & Marcus (2005), Earth Impact Effects Program,
   * Meteoritics & Planetary Science 40(6) 817–840. Equation numbers in comments.
   * Pure functions; runs in node for testing (module.exports).
   * ============================================================ */
  const Impact = (() => {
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

  if (typeof module !== 'undefined' && module.exports) module.exports = Impact;
  if (typeof document === 'undefined') return;

  /* ==============================================================
   * DATA
   * ============================================================ */
  // tier 1 = Seoul core, 2 = capital area, 3 = Korean peninsula, 4 = East Asia
  const PLACES = [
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

  // Rough trace of the Han River (bridge positions) — for orientation only
  const HAN = [
    [37.5207, 127.2792], [37.5600, 127.1900], [37.5560, 127.1350], [37.5430, 127.1170], [37.5268, 127.0922],
    [37.5370, 127.0350], [37.5270, 127.0130], [37.5150, 126.9960], [37.5100, 126.9820], [37.5170, 126.9590],
    [37.5350, 126.9360], [37.5440, 126.9020], [37.5500, 126.8920], [37.5710, 126.8620], [37.5850, 126.8300],
    [37.5990, 126.8100], [37.6350, 126.7250], [37.7000, 126.6900], [37.7735, 126.6766], [37.7600, 126.5600],
  ];

  const RINGS = {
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

  const PRESETS = [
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
  const sci = (x, d = 2) => {
    if (!isFinite(x) || x <= 0) return '0';
    const e = Math.floor(Math.log10(x));
    const m = x / 10 ** e;
    return `${m.toFixed(d - 1)}×10${String(e).split('').map((c) => SUP[c]).join('')}`;
  };
  const sig = (x, n = 3) => {
    if (x === 0) return '0';
    const p = Math.max(0, n - 1 - Math.floor(Math.log10(Math.abs(x))));
    return Number(x.toFixed(Math.min(p, 6))).toLocaleString('ko-KR', { maximumFractionDigits: Math.min(p, 6) });
  };
  function koBig(x, n = 3) { // 12345678 -> "1,235만"
    if (x >= 1e12) return `${sig(x / 1e12, n)}조`;
    if (x >= 1e8) return `${sig(x / 1e8, n)}억`;
    if (x >= 1e4) return `${sig(x / 1e4, n)}만`;
    return sig(x, n);
  }
  function fmtTNT(J) {
    const mt = J / Impact.MT;
    if (mt >= 1e4) return `${koBig(mt)} Mt`;
    if (mt >= 1) return `${sig(mt)} Mt`;
    if (mt >= 1e-3) return `${sig(mt * 1000)} kt`;
    return `${sig(mt * 1e6)} t`;
  }
  function fmtLen(m) {
    if (m >= Math.PI * 6371e3 * 0.999) return '지구 반대편까지';
    if (m >= 1e5) return `${Math.round(m / 1000).toLocaleString('ko-KR')} km`;
    if (m >= 1000) return `${sig(m / 1000)} km`;
    return `${sig(m, 2)} m`;
  }
  function fmtYears(y) {
    if (y < 1 / 12) return `약 ${Math.max(1, Math.round(y * 365))}일에 한 번`;
    if (y < 1) return `약 ${Math.round(y * 12)}개월에 한 번`;
    return `약 ${koBig(y, 2)}년에 한 번`;
  }
  const matName = (rho) => ({ 1000: '혜성 얼음', 2000: '가벼운 암석', 2700: '암석', 3000: '석질', 3300: '석질', 8000: '철' }[rho] || '암석');

  /* ==============================================================
   * GEOGRAPHY
   * ============================================================ */
  const KM_LAT = 110.574;
  const kmLon = (lat) => 111.32 * Math.cos(lat * Math.PI / 180);
  function haversineKm(a, b) {
    const r = Math.PI / 180, dp = (b.lat - a.lat) * r, dl = (b.lon - a.lon) * r;
    const h = Math.sin(dp / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dl / 2) ** 2;
    return 2 * 6371 * Math.asin(Math.min(1, Math.sqrt(h)));
  }
  const DIRS = ['북', '북동', '동', '남동', '남', '남서', '서', '북서'];
  function placeName(p) {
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

  /* ==============================================================
   * STATE
   * ============================================================ */
  const state = {
    L0: 50, rho: 3000, v: 20, angle: 45, rhoT: 2500,
    gz: { lat: 37.5663, lon: 126.9779 },
    preset: null,
  };
  const view = { lat: state.gz.lat, lon: state.gz.lon, pxPerKm: 10, auto: true };
  let res = null;
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const $ = (id) => document.getElementById(id);
  const el = {
    d: $('in-d'), v: $('in-v'), a: $('in-a'),
    outD: $('out-d'), outV: $('out-v'), outA: $('out-a'),
    segRho: $('seg-rho'), segT: $('seg-target'),
    presets: $('presets'), presetNote: $('preset-note'),
    canvas: $('map'), wrap: $('map-wrap'), hint: $('map-hint'), gzName: $('gz-name'),
    verdict: $('verdict'), rings: $('rings'), alt: $('alt'), best: $('best'),
  };

  /* ---------- URL hash (shareable state) ---------- */
  function readHash() {
    const q = new URLSearchParams(location.hash.slice(1));
    const num = (k, lo, hi) => {
      const x = parseFloat(q.get(k));
      return isFinite(x) ? Math.min(hi, Math.max(lo, x)) : null;
    };
    const L0 = num('d', 1, 20000); if (L0) state.L0 = L0;
    const rho = num('rho', 500, 8000); if (rho) state.rho = rho;
    const v = num('v', 11, 72); if (v) state.v = v;
    const a = num('a', 5, 90); if (a) state.angle = a;
    const rt = num('t', 2500, 2750); if (rt) state.rhoT = rt === 2750 ? 2750 : 2500;
    const lat = num('lat', -85, 85), lon = num('lon', -180, 180);
    if (lat !== null && lon !== null) state.gz = { lat, lon };
    const p = q.get('p');
    if (p && PRESETS.some((x) => x.id === p)) state.preset = p;
  }
  function writeHash() {
    const q = new URLSearchParams({
      d: +state.L0.toPrecision(4), rho: state.rho, v: state.v, a: state.angle, t: state.rhoT,
      lat: state.gz.lat.toFixed(4), lon: state.gz.lon.toFixed(4),
    });
    if (state.preset) q.set('p', state.preset);
    history.replaceState(null, '', `#${q}`);
  }

  /* ==============================================================
   * CONTROLS
   * ============================================================ */
  function syncControls() {
    el.d.value = Math.log10(state.L0);
    el.v.value = state.v;
    el.a.value = state.angle;
    el.outD.textContent = fmtLen(state.L0);
    el.outV.textContent = `${sig(state.v, 4)} km/s`;
    el.outA.textContent = `${sig(state.angle, 3)}°`;
    el.d.setAttribute('aria-valuetext', `지름 ${fmtLen(state.L0)}`);
    el.v.setAttribute('aria-valuetext', `초속 ${sig(state.v, 4)} km`);
    el.a.setAttribute('aria-valuetext', `${sig(state.angle, 3)}도`);
    for (const b of el.segRho.querySelectorAll('button')) b.setAttribute('aria-pressed', String(+b.dataset.rho === state.rho));
    for (const b of el.segT.querySelectorAll('button')) b.setAttribute('aria-pressed', String(+b.dataset.rt === state.rhoT));
    for (const b of el.presets.querySelectorAll('button')) b.setAttribute('aria-pressed', String(b.dataset.id === state.preset));
    const p = PRESETS.find((x) => x.id === state.preset);
    el.presetNote.textContent = p ? p.note
      : (![1000, 3000, 8000].includes(state.rho) ? `밀도 ${state.rho.toLocaleString('ko-KR')} kg/m³ 적용 중` : '');
  }

  function niceDiameter(t) { // slider exponent -> rounded diameter
    const raw = 10 ** t;
    const p = 10 ** Math.floor(Math.log10(raw));
    const steps = [1, 1.2, 1.5, 2, 2.5, 3, 3.5, 4, 5, 6, 7, 8, 9, 10];
    const m = raw / p;
    let best = steps[0];
    for (const s of steps) if (Math.abs(s - m) < Math.abs(best - m)) best = s;
    return best * p;
  }

  function onChange() {
    state.preset = null;
    update();
  }
  el.d.addEventListener('input', () => { state.L0 = niceDiameter(+el.d.value); onChange(); });
  el.v.addEventListener('input', () => { state.v = +el.v.value; onChange(); });
  el.a.addEventListener('input', () => { state.angle = +el.a.value; onChange(); });
  el.segRho.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    state.rho = +b.dataset.rho; onChange();
  });
  el.segT.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    state.rhoT = +b.dataset.rt; onChange();
  });

  el.presets.innerHTML = PRESETS.map((p) =>
    `<button type="button" class="chip" data-id="${p.id}" aria-pressed="false"><b>${p.name}</b><small>${p.sub}</small></button>`).join('');
  el.presets.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    const p = PRESETS.find((x) => x.id === b.dataset.id);
    Object.assign(state, { L0: p.L0, rho: p.rho, v: p.v, angle: p.angle, rhoT: p.rhoT, preset: p.id });
    view.auto = true;
    update();
    launch();
  });

  /* ==============================================================
   * RESULTS
   * ============================================================ */
  function update() {
    res = Impact.scenario(state);
    syncControls();
    renderResults();
    if (view.auto) fitView();
    writeHash();
    draw();
  }

  function renderResults() {
    const { en, crater: cr } = res;
    const blastE = en.crater ? en.Ei : en.Eair;

    // energy
    $('r-energy').textContent = fmtTNT(res.E0);
    const hiro = res.E0 / (15 * Impact.KT);
    $('r-energy-s').textContent = `${sci(res.E0)} J · 히로시마 원폭(약 15 kt)의 ${hiro >= 1 ? koBig(hiro) + '배' : sig(hiro * 100, 2) + '%'}`;

    // entry
    if (en.skipped) {
      $('r-entry').textContent = '거의 그대로 통과';
      $('r-entry-s').textContent = '지름 1 km 이상은 대기가 거의 막지 못합니다';
    } else if (en.airburst) {
      $('r-entry').textContent = `고도 ${sig(en.zb / 1000, 2)} km 폭발`;
      $('r-entry-s').textContent = `${sig(en.zStar / 1000, 2)} km에서 부서지기 시작 · 에너지 ${Math.round(en.Eair / en.E0 * 100)}%를 공중에서 방출`;
    } else if (en.breakup) {
      $('r-entry').textContent = `조각 무리로 충돌`;
      $('r-entry-s').textContent = `${sig(en.zStar / 1000, 2)} km에서 부서짐 · 땅에 닿는 속도 ${sig(en.vi / 1000, 2)} km/s`;
    } else {
      $('r-entry').textContent = `부서지지 않고 충돌`;
      $('r-entry-s').textContent = `땅에 닿는 속도 ${sig(en.vi / 1000, 2)} km/s (대기에서 ${Math.round(en.Eair / en.E0 * 100)}% 손실)`;
    }

    // crater
    if (cr) {
      $('r-crater').textContent = `지름 ${fmtLen(cr.Dfr)}`;
      $('r-crater-s').textContent = `${cr.complex ? '복합 분화구' : '단순 분화구'} · 깊이 ${fmtLen(cr.dfr)}${res.field ? ' · 조각이 흩어져 여러 개로 생길 수 있음' : ''}`;
      $('r-quake').textContent = `규모 ${res.M.toFixed(1)}`;
      $('r-quake-s').textContent = '지진파 효율 10⁻⁴ 가정 (Gutenberg–Richter 관계)';
    } else {
      $('r-crater').textContent = '없음';
      $('r-crater-s').textContent = '공중에서 터져 분화구가 생기지 않습니다';
      $('r-quake').textContent = '–';
      $('r-quake-s').textContent = '땅을 직접 때리지 않아 계산하지 않습니다';
    }

    $('r-rec').textContent = fmtYears(res.rec);

    if (res.Rf) {
      $('r-fire').textContent = fmtLen(res.Rf);
      $('r-fire-s').textContent = '열복사가 가장 셀 때의 크기 (식 32)';
    } else {
      $('r-fire').textContent = '–';
      $('r-fire-s').textContent = en.crater ? '충돌 속도 15 km/s 미만: 증기 불덩이가 거의 없음' : '공중폭발의 열복사는 이 모델에서 계산하지 않습니다';
    }

    renderVerdict(blastE);
    renderAltitude();
    renderRings();
  }

  function ringR(id) {
    const r = res.rings.find((x) => x.id === id);
    return r ? r.r : 0;
  }

  function renderVerdict(blastE) {
    const { en, crater: cr } = res;
    let title, text;
    const glass = ringR('p7'), wood = ringR('p27');
    if (en.airburst) {
      title = `고도 ${sig(en.zb / 1000, 2)} km 상공에서 터집니다`;
      if (glass > 0) {
        text = `${fmtTNT(blastE)}의 폭발이 하늘에서 일어나 분화구는 생기지 않지만, 유리창은 반경 ${fmtLen(glass)}까지 깨집니다.` +
          (wood > 0 ? ` 반경 ${fmtLen(wood)} 안의 목조 건물은 거의 무너집니다.` : '');
      } else if (blastE > 0.05 * Impact.MT) {
        text = `${fmtTNT(blastE)}가 높은 하늘에서 풀립니다. 이 모델로는 지상 과압이 유리창 기준(6.9 kPa)에 못 미치지만, 비슷한 규모였던 첼랴빈스크(약 500 kt, 고도 약 30 km)에서는 실제로 넓은 지역 유리창이 깨졌습니다. 이렇게 높은 폭발에서는 이 식이 피해를 작게 냅니다.`;
      } else {
        text = '하늘을 가르는 아주 밝은 불덩이(화구)로 보이고, 땅에는 큰 피해가 없습니다. 작은 운석 조각이 떨어질 수 있습니다.';
      }
    } else {
      title = `${state.L0 >= 1000 ? '대기를 뚫고 ' : ''}지름 ${fmtLen(cr.Dfr)} 분화구가 생깁니다`;
      const parts = [];
      if (res.field) parts.push('부서진 조각 무리가 넓게 흩어져 떨어져, 분화구 하나 대신 여러 개가 생길 수 있습니다.');
      const b3 = ringR('burn3');
      if (b3 > 0 && glass > 0) parts.push(`열복사만으로 반경 ${fmtLen(b3)} 안에서 3도 화상을 입고, 유리창은 반경 ${fmtLen(glass)}까지 깨집니다.`);
      else if (b3 > 0) parts.push(`열복사만으로 반경 ${fmtLen(b3)} 안에서 3도 화상을 입습니다.`);
      else if (glass > 0) parts.push(`유리창은 반경 ${fmtLen(glass)}까지 깨집니다.`);
      if (res.M >= 5) parts.push(`땅은 규모 ${res.M.toFixed(1)} 지진처럼 흔들립니다.`);
      if (!parts.length) parts.push('분화구 바로 주변을 빼면 큰 피해는 없습니다.');
      text = parts.join(' ');
      if (res.Mt >= 1e5) text += ' 먼지와 기후 변화 같은 전 지구적 영향은 이 계산에 들어 있지 않습니다.';
    }
    el.verdict.innerHTML = `<p class="verdict__title">${title}</p><p class="verdict__text">${text}</p>`;
  }

  function renderAltitude() {
    const { en } = res;
    const top = Math.max(60, Math.ceil(((en.zStar || 0) / 1000 + 8) / 20) * 20);
    const y = (km) => `${Math.max(0, Math.min(100, km / top * 100))}%`;
    let html = '';
    for (let k = 0; k <= top; k += 20) {
      html += `<div class="alt__grid" style="bottom:${y(k)}"></div><span class="alt__tick" style="bottom:${y(k)}">${k}</span>`;
    }
    // 좁은 화면에서는 폭발 설명과 겹치면 여객기 높이 글자를 뺀다
    const marks = en.breakup ? [en.zStar / 1000, en.airburst ? en.zb / 1000 : 0] : [0];
    if (el.alt.clientWidth > 520 || !marks.some((km) => Math.abs(km - 11) < top * 0.12)) html += `<span class="alt__ref" style="bottom:${y(11)}">여객기 순항 약 10–12 km</span>`;
    html += '<div class="alt__ground"></div>';
    const mark = (km, color, label) =>
      `<div class="alt__mark" style="bottom:${y(km)};--c:${color}"><span><b>${sig(km, 3)} km</b>${label}</span></div>`;
    if (en.skipped) {
      html += mark(0, '#a1a1aa', '대기가 막지 못하고 그대로 땅을 때림');
    } else if (!en.breakup) {
      html += mark(0, '#a1a1aa', `부서지지 않고 땅에 충돌 (${sig(en.vi / 1000, 2)} km/s)`);
    } else {
      html += mark(en.zStar / 1000, '#fbbf24', '공기 압력에 부서지기 시작');
      if (en.airburst) html += mark(en.zb / 1000, '#ff6a3d', `팬케이크처럼 퍼져 폭발 (${fmtTNT(en.Eair)})`);
      else html += mark(0, '#ff6a3d', `조각 무리가 땅에 충돌 (${sig(en.vi / 1000, 2)} km/s)`);
    }
    el.alt.innerHTML = html;
  }

  function renderRings() {
    const list = Object.keys(RINGS)
      .map((id) => ({ id, r: ringR(id), present: res.rings.some((x) => x.id === id) }))
      .filter((x) => x.present)
      .sort((a, b) => a.r - b.r);
    const live = list.filter((x) => x.r > 0);
    const buckets = new Map(live.map((x) => [x.id, []]));
    for (const p of PLACES) {
      const d = haversineKm(state.gz, p) * 1000;
      const hit = live.find((x) => d <= x.r);
      if (hit) buckets.get(hit.id).push(p.name);
    }
    el.rings.innerHTML = list.map((x) => {
      const R = RINGS[x.id];
      const names = buckets.get(x.id) || [];
      const places = x.r > 0 && x.r >= 1e7
        ? '<em>이 거리에서는 지구 곡률 때문에 식이 맞지 않습니다 (논문: 1만 Mt 이상은 2–5배 과대평가 가능)</em>'
        : x.r > 0
        ? (names.length ? names.join(', ') : '<em>표시한 장소 중 여기에 처음 드는 곳 없음</em>')
        : '<em>이 피해 기준에 닿는 곳 없음</em>';
      return `<li class="ring${x.r > 0 ? '' : ' ring--none'}" style="--c:${R.color}">
        <span class="ring__dot" aria-hidden="true"></span>
        <span class="ring__name">${R.name}<span class="ring__desc">${R.desc}</span></span>
        <strong class="ring__r mono">${x.r > 0 ? '반경 ' + fmtLen(x.r) : '–'}</strong>
        <span class="ring__places">${places}</span>
      </li>`;
    }).join('');
  }

  /* ==============================================================
   * MAP
   * ============================================================ */
  const ctx = el.canvas.getContext('2d');
  let W = 0, Hc = 0, DPR = 1;
  let anim = null; // {t0}

  function resize() {
    const r = el.wrap.getBoundingClientRect();
    DPR = Math.min(window.devicePixelRatio || 1, 2);
    W = Math.max(200, r.width);
    Hc = Math.max(200, r.height);
    el.canvas.width = Math.round(W * DPR);
    el.canvas.height = Math.round(Hc * DPR);
    if (view.auto) fitView();
    draw();
  }
  new ResizeObserver(resize).observe(el.wrap);

  function largestRingKm() {
    return res ? Math.max(0, ...res.rings.map((x) => x.r)) / 1000 : 0;
  }
  function fitView() {
    if (!W) return;
    const rKm = Math.max(Math.min(largestRingKm(), 6000) * 1.18, 9);
    view.pxPerKm = Math.min(W, Hc) / 2 / rKm;
    view.lat = state.gz.lat;
    view.lon = state.gz.lon;
  }
  // GZ-centred local plane (km); circles stay circles
  const toPlane = (lat, lon) => [(lon - state.gz.lon) * kmLon(state.gz.lat), (lat - state.gz.lat) * KM_LAT];
  function toScreen(lat, lon) {
    const [x, y] = toPlane(lat, lon);
    const [cx, cy] = toPlane(view.lat, view.lon);
    return [W / 2 + (x - cx) * view.pxPerKm, Hc / 2 - (y - cy) * view.pxPerKm];
  }
  function fromScreen(sx, sy) {
    const [cx, cy] = toPlane(view.lat, view.lon);
    const x = cx + (sx - W / 2) / view.pxPerKm, y = cy - (sy - Hc / 2) / view.pxPerKm;
    return { lat: state.gz.lat + y / KM_LAT, lon: state.gz.lon + x / kmLon(state.gz.lat) };
  }
  function niceStep(km) {
    const p = 10 ** Math.floor(Math.log10(km));
    for (const m of [1, 2, 5, 10]) if (m * p >= km) return m * p;
    return 10 * p;
  }

  function draw(now = performance.now()) {
    if (!W || !res) return;
    const c = ctx;
    c.setTransform(DPR, 0, 0, DPR, 0, 0);
    c.clearRect(0, 0, W, Hc);
    const bg = c.createRadialGradient(W / 2, Hc / 2, 0, W / 2, Hc / 2, Math.max(W, Hc) * 0.7);
    bg.addColorStop(0, '#111827');
    bg.addColorStop(1, '#090c14');
    c.fillStyle = bg;
    c.fillRect(0, 0, W, Hc);

    const viewKm = Math.min(W, Hc) / view.pxPerKm;
    // grid
    const step = niceStep(viewKm / 5);
    const [cx, cy] = toPlane(view.lat, view.lon);
    const [gx, gy] = toScreen(state.gz.lat, state.gz.lon);
    c.strokeStyle = 'rgba(255,255,255,0.05)';
    c.lineWidth = 1;
    c.beginPath();
    const x0 = Math.floor((cx - W / 2 / view.pxPerKm) / step) * step;
    for (let x = x0; x <= cx + W / 2 / view.pxPerKm; x += step) {
      const sx = W / 2 + (x - cx) * view.pxPerKm; c.moveTo(sx, 0); c.lineTo(sx, Hc);
    }
    const y0 = Math.floor((cy - Hc / 2 / view.pxPerKm) / step) * step;
    for (let y = y0; y <= cy + Hc / 2 / view.pxPerKm; y += step) {
      const sy = Hc / 2 - (y - cy) * view.pxPerKm; c.moveTo(0, sy); c.lineTo(W, sy);
    }
    c.stroke();

    // Han river
    c.strokeStyle = 'rgba(96,165,250,0.45)';
    c.lineWidth = Math.max(2, Math.min(10, 0.9 * view.pxPerKm));
    c.lineJoin = 'round';
    c.lineCap = 'round';
    c.beginPath();
    HAN.forEach(([la, lo], i) => { const [sx, sy] = toScreen(la, lo); if (i) c.lineTo(sx, sy); else c.moveTo(sx, sy); });
    c.stroke();
    if (viewKm < 140) {
      const [hx, hy] = toScreen(37.5170, 126.9590);
      c.fillStyle = 'rgba(147,197,253,0.6)';
      c.font = '600 11px "Noto Sans KR", sans-serif';
      c.fillText('한강(개략)', hx + 6, hy + 16);
    }

    // rings (animated growth after launch)
    let grow = 1, flash = 0, streak = null;
    if (anim) {
      const t = (now - anim.t0) / 1000;
      if (t < 0.9) { grow = 0; streak = t / 0.9; } else {
        const u = Math.min(1, (t - 0.9) / 1.6);
        grow = 1 - (1 - u) ** 3;
        flash = Math.max(0, 1 - (t - 0.9) / 0.5);
      }
      if (t > 2.6) anim = null;
    }
    const rings = res.rings.filter((x) => x.r > 0).sort((a, b) => b.r - a.r);
    for (const rg of rings) {
      const R = RINGS[rg.id];
      const rad = rg.r / 1000 * view.pxPerKm * grow;
      if (rad < 0.6) continue;
      c.beginPath();
      c.arc(gx, gy, rad, 0, Math.PI * 2);
      c.fillStyle = hexA(R.color, rg.id === 'crater' ? 0.55 : rg.id === 'fireball' ? 0.22 : 0.09);
      c.fill();
      c.lineWidth = rg.id === 'quake' ? 1.5 : 2;
      c.setLineDash(rg.id === 'quake' || rg.id === 'trees' ? [6, 5] : []);
      c.strokeStyle = hexA(R.color, 0.95);
      c.stroke();
      c.setLineDash([]);
    }

    // places
    const minTier = viewKm < 45 ? 1 : viewKm < 160 ? 2 : viewKm < 900 ? 3 : 4;
    c.font = '600 11.5px "Noto Sans KR", sans-serif';
    c.textBaseline = 'middle';
    const placed = [];
    for (const p of PLACES) {
      const [sx, sy] = toScreen(p.lat, p.lon);
      if (sx < -20 || sy < -20 || sx > W + 20 || sy > Hc + 20) continue;
      const showLabel = p.tier >= minTier || (minTier === 4 && p.tier === 3 && ['부산', '평양', '제주', '대전', '광주', '대구'].includes(p.name));
      c.beginPath();
      c.arc(sx, sy, showLabel ? 3.2 : 2, 0, Math.PI * 2);
      c.fillStyle = showLabel ? '#e5e7eb' : 'rgba(229,231,235,0.35)';
      c.fill();
      if (!showLabel) continue;
      const tw = c.measureText(p.name).width;
      const box = [sx + 6, sy - 8, tw + 8, 16];
      if (placed.some((b) => box[0] < b[0] + b[2] && box[0] + box[2] > b[0] && box[1] < b[1] + b[3] && box[1] + box[3] > b[1])) continue;
      placed.push(box);
      c.fillStyle = 'rgba(9,12,20,0.72)';
      c.fillRect(box[0], box[1], box[2], box[3]);
      c.fillStyle = '#e5e7eb';
      c.fillText(p.name, sx + 10, sy + 0.5);
    }

    // ground zero
    if (streak !== null) {
      const ang = Math.max(state.angle, 12) * Math.PI / 180;
      const len = Math.min(W, Hc) * 0.6 * (1 - streak);
      const sx = gx - Math.cos(ang) * len, sy = gy - Math.sin(ang) * len;
      const g = c.createLinearGradient(sx - Math.cos(ang) * 80, sy - Math.sin(ang) * 80, sx, sy);
      g.addColorStop(0, 'rgba(255,106,61,0)');
      g.addColorStop(1, 'rgba(255,220,180,1)');
      c.strokeStyle = g;
      c.lineWidth = 4;
      c.beginPath();
      c.moveTo(sx - Math.cos(ang) * 80, sy - Math.sin(ang) * 80);
      c.lineTo(sx, sy);
      c.stroke();
      c.beginPath();
      c.arc(sx, sy, 5, 0, Math.PI * 2);
      c.fillStyle = '#fff7ed';
      c.fill();
    }
    c.strokeStyle = '#fff';
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(gx - 9, gy); c.lineTo(gx + 9, gy); c.moveTo(gx, gy - 9); c.lineTo(gx, gy + 9);
    c.stroke();
    c.beginPath();
    c.arc(gx, gy, 4, 0, Math.PI * 2);
    c.fillStyle = '#ff6a3d';
    c.fill();
    if (flash > 0) {
      c.fillStyle = `rgba(255,244,220,${flash * 0.85})`;
      c.fillRect(0, 0, W, Hc);
    }

    // scale bar
    const sb = niceStep(viewKm / 4);
    const sbPx = sb * view.pxPerKm;
    c.fillStyle = 'rgba(9,12,20,0.75)';
    c.fillRect(10, Hc - 34, sbPx + 16, 24);
    c.strokeStyle = '#e5e7eb';
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(18, Hc - 16); c.lineTo(18, Hc - 20); c.lineTo(18 + sbPx, Hc - 20); c.lineTo(18 + sbPx, Hc - 16);
    c.stroke();
    c.fillStyle = '#e5e7eb';
    c.font = '600 11px "IBM Plex Mono", monospace';
    c.textBaseline = 'alphabetic';
    c.fillText(`${sb >= 1 ? sb.toLocaleString('ko-KR') + ' km' : sb * 1000 + ' m'}`, 22, Hc - 24);

    if (anim) requestAnimationFrame(draw);
  }
  function hexA(hex, a) {
    const n = parseInt(hex.slice(1), 16);
    return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`;
  }

  /* ---------- map interaction ---------- */
  const pointers = new Map();
  let drag = null, pinch = null;
  function setGZ(p) {
    state.gz = { lat: Math.max(-80, Math.min(80, p.lat)), lon: p.lon };
    el.gzName.textContent = placeName(state.gz);
    view.auto = true;
    update();
  }
  el.canvas.addEventListener('pointerdown', (e) => {
    el.canvas.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, [e.offsetX, e.offsetY]);
    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      pinch = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), px: view.pxPerKm };
      drag = null;
    } else {
      drag = { x: e.offsetX, y: e.offsetY, moved: false, lat: view.lat, lon: view.lon };
    }
  });
  el.canvas.addEventListener('pointermove', (e) => {
    if (!pointers.has(e.pointerId)) return;
    pointers.set(e.pointerId, [e.offsetX, e.offsetY]);
    if (pinch && pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      const d = Math.hypot(a[0] - b[0], a[1] - b[1]);
      view.pxPerKm = clampZoom(pinch.px * d / pinch.d);
      view.auto = false;
      draw();
      return;
    }
    if (!drag) return;
    const dx = e.offsetX - drag.x, dy = e.offsetY - drag.y;
    if (!drag.moved && Math.hypot(dx, dy) > 6) drag.moved = true;
    if (drag.moved) {
      view.auto = false;
      view.lat = drag.lat + dy / view.pxPerKm / KM_LAT;
      view.lon = drag.lon - dx / view.pxPerKm / kmLon(state.gz.lat);
      draw();
    }
  });
  function endPointer(e) {
    if (!pointers.has(e.pointerId)) return;
    pointers.delete(e.pointerId);
    if (pinch) { if (pointers.size < 2) pinch = null; drag = null; return; }
    if (drag && !drag.moved && e.type === 'pointerup') {
      const keepView = { lat: view.lat, lon: view.lon, px: view.pxPerKm };
      setGZ(fromScreen(e.offsetX, e.offsetY));
      // keep the camera where the user was looking, then refit only if rings overflow
      Object.assign(view, { lat: keepView.lat, lon: keepView.lon, pxPerKm: keepView.px });
      fitIfOverflow();
      el.hint.classList.add('is-off');
    }
    drag = null;
  }
  el.canvas.addEventListener('pointerup', endPointer);
  el.canvas.addEventListener('pointercancel', endPointer);
  el.canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    zoomBy(e.deltaY < 0 ? 1.25 : 0.8);
  }, { passive: false });
  el.canvas.addEventListener('keydown', (e) => {
    const stepKm = Math.min(W, Hc) / view.pxPerKm / 20;
    const mv = { ArrowUp: [stepKm, 0], ArrowDown: [-stepKm, 0], ArrowLeft: [0, -stepKm], ArrowRight: [0, stepKm] }[e.key];
    if (mv) {
      e.preventDefault();
      setGZ({ lat: state.gz.lat + mv[0] / KM_LAT, lon: state.gz.lon + mv[1] / kmLon(state.gz.lat) });
    } else if (e.key === '+' || e.key === '=') zoomBy(1.25);
    else if (e.key === '-') zoomBy(0.8);
    else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); launch(); }
  });
  function fitIfOverflow() {
    const need = largestRingKm() * view.pxPerKm;
    const [gx, gy] = toScreen(state.gz.lat, state.gz.lon);
    if (need > Math.min(W, Hc) / 2 || gx < 0 || gy < 0 || gx > W || gy > Hc) { view.auto = true; fitView(); }
    else view.auto = false;
    draw();
  }
  const clampZoom = (px) => Math.min(400, Math.max(0.01, px));
  function zoomBy(f) {
    view.pxPerKm = clampZoom(view.pxPerKm * f);
    view.auto = false;
    draw();
  }
  $('zoom-in').addEventListener('click', () => zoomBy(1.5));
  $('zoom-out').addEventListener('click', () => zoomBy(1 / 1.5));
  $('zoom-fit').addEventListener('click', () => { view.auto = true; fitView(); draw(); });

  /* ==============================================================
   * LAUNCH / SHARE / RECORD
   * ============================================================ */
  function showBest() {
    const best = window.WonderLab && WonderLab.load()[WonderLab.slug || 'asteroid']?.best;
    el.best.textContent = best && best.mt ? `내가 떨어뜨린 가장 큰 에너지: ${fmtTNT(best.mt * Impact.MT)}` : '';
  }
  function launch() {
    view.auto = true;
    fitView();
    if (window.WonderLab) WonderLab.record({ mt: res.Mt }, (b, c) => c.mt > b.mt);
    showBest();
    if (reduceMotion) { anim = null; draw(); return; }
    anim = { t0: performance.now() };
    requestAnimationFrame(draw);
  }
  $('btn-launch').addEventListener('click', launch);

  $('btn-share').addEventListener('click', () => {
    const { en, crater: cr } = res;
    const p = PRESETS.find((x) => x.id === state.preset);
    const head = `${p ? p.name + ' 조건으로 ' : ''}지름 ${fmtLen(state.L0)} ${matName(state.rho)} 소행성이 초속 ${sig(state.v, 3)} km로 ${placeName(state.gz)}에 떨어지면`;
    let body;
    if (en.airburst) {
      body = `고도 ${sig(en.zb / 1000, 2)} km에서 ${fmtTNT(en.Eair)} 폭발` + (ringR('p7') > 0 ? `, 유리창은 반경 ${fmtLen(ringR('p7'))}까지 깨져요.` : '.');
    } else {
      body = `에너지 ${fmtTNT(res.E0)}, 지름 ${fmtLen(cr.Dfr)} 분화구` + (ringR('p7') > 0 ? `, 유리창은 반경 ${fmtLen(ringR('p7'))}까지 깨져요.` : '.');
    }
    WonderLab.share({
      title: '소행성 충돌 시뮬레이터 · 이상한 실험실',
      text: `☄️ ${head} → ${body} (Collins 외 2005 모델 추정)`,
      url: location.href,
    });
  });

  /* ==============================================================
   * BOOT
   * ============================================================ */
  readHash();
  el.gzName.textContent = placeName(state.gz);
  update();
  resize();
  showBest();
  setTimeout(() => el.hint.classList.add('is-off'), 6000);
})();
