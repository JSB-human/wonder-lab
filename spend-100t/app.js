(() => {
  /* =========================================================
   * 기준 값 — 모든 숫자는 아래 SOURCES에 출처가 있습니다.
   * ========================================================= */
  const START = 100_000_000_000_000; // 100조 원
  const FX = 1345; // 원/달러: 2026-12-17 서울 외환시장 종가 1,344.8원 반올림
  const POP = 51_117_378; // 주민등록인구 2025-12-31 (행정안전부)
  const BUDGET_2026 = 727_900_000_000_000; // 2026년 본예산 총지출 727.9조 원
  const BUDGET_2027 = 825_000_000_000_000; // 2027년 확정예산 총지출 825.0조 원
  const GDP_2025 = 2_676_700_000_000_000; // 2025년 명목 GDP 2,676.7조 원 (잠정)
  const MIN_WAGE_MONTH = 2_156_880; // 2026년 최저임금 월 환산액 (주 40시간, 월 209시간)

  const SOURCES = {
    menu26: {
      title: '한국소비자원 참가격 — 서울 외식 대표 메뉴 평균 가격 (2026년 9월)',
      detail: '김밥 3,923원, 비빔밥 약 1만 2,000원. 경북매일 2026-11-11 보도 인용.',
      url: 'https://kbmaeil.com/article/20261111500032'
    },
    menu25: {
      title: '한국소비자원 참가격 — 서울 외식 대표 메뉴 평균 가격 (2025년 11월)',
      detail: '짜장면 7,654원, 삼계탕 1만 8,000원. 한국경제 2026-01-05 보도 인용. 2026년 9월 값은 상승률만 공개돼 이 시점 값을 썼습니다.',
      url: 'https://www.hankyung.com/article/202601052599i'
    },
    subway: {
      title: '서울시 — 수도권 지하철 기본요금 인상 (2025-06-28 시행)',
      detail: '성인 교통카드 1,400원 → 1,550원. 한국경제 2025-06-19 보도.',
      url: 'https://www.hankyung.com/article/202506196359Y'
    },
    starbucks: {
      title: '스타벅스코리아 가격 조정 (2025-01-24 시행)',
      detail: '카페 아메리카노 톨 4,500원 → 4,700원. 경향신문 2025-01-20 보도. 2026년 추가 인상 보도는 찾지 못했습니다.',
      url: 'https://www.khan.co.kr/article/202501201549001'
    },
    wage: {
      title: '고용노동부 고시 — 2026년 적용 최저임금',
      detail: '시간급 10,320원, 월 환산 2,156,880원(주 40시간·월 209시간 기준).',
      url: 'https://www.bokjiro.go.kr/ssis-tbu/cms/pc/news/news/1308402_1114.html'
    },
    iphone: {
      title: '애플 아이폰 18 프로 맥스 국내 출고가 (2026년 9월 발표)',
      detail: '2TB 모델 309만 원. 디지털데일리 2026-09-10 보도.',
      url: 'https://www.ddaily.co.kr/page/view/2026091003374504524'
    },
    grandeur: {
      title: '현대자동차 더 뉴 그랜저 공식 가격표',
      detail: '가솔린 2.5 프리미엄 판매가격 42,450,000원(옵션 제외). 2026년 12월 열람.',
      url: 'https://www.hyundai.com/contents/repn-car/catalog/the-new-grandeur-price.pdf'
    },
    kb: {
      title: 'KB부동산 월간 주택가격동향 (2025년 12월)',
      detail: '서울 아파트 평균 매매가격 약 15억 810만 원, 전국 아파트 평균 약 5억 5,570만 원. 집값은 매달 바뀝니다.',
      url: 'https://kbthink.com/realestate/issue/data-260102.html'
    },
    kf21: {
      title: 'KAI–방위사업청 KF-21 최초 양산 1차 계약 (2024-06-25)',
      detail: '20대, 약 1조 9,600억 원(기술교범·교육 등 후속 군수지원 포함). 여기서는 20으로 나눈 대당 평균 980억 원을 썼습니다.',
      url: 'https://www.etoday.co.kr/news/view/2373403'
    },
    falcon: {
      title: 'SpaceX Capabilities & Services — 팰컨 9 표준 발사 가격',
      detail: '2026년 표준 가격 7,400만 달러(정지천이궤도 5.5톤 기준). Spaceflight Now 2026-02-24 보도.',
      url: 'https://spaceflightnow.com/2026/02/24/live-coverage-spacex-to-launch-29-starlink-satellites-on-falcon-9-rocket-from-cape-canaveral-8/'
    },
    nuri: {
      title: '한국형발사체(누리호) 개발사업 총사업비',
      detail: '2010~2023년 1조 9,572억 원(과학기술정보통신부 발표). 머니투데이 2022-06-12 보도.',
      url: 'https://www.mt.co.kr/tech/2022/06/12/2022060908091429658'
    },
    jwst: {
      title: 'The Planetary Society — 제임스 웹 우주망원경 비용',
      detail: 'NASA 부담 약 97억 달러(개발부터 운영 초기까지 24년). 유럽·캐나다 분담금은 빠진 추정치입니다.',
      url: 'https://www.planetary.org/articles/cost-of-the-jwst'
    },
    carrier: {
      title: '미 의회조사국(CRS) RS20643 — 포드급 항공모함 2번함(CVN-79)',
      detail: '2026 회계연도 예산 기준 조달비 131억 9,600만 달러. 2025-09-12 판.',
      url: 'https://www.everycrsreport.com/files/2025-09-12_RS20643_0a5f9554f146cd6f9b66f0ce77fed323a7894012.html'
    },
    seoul: {
      title: '서울특별시 2027년 예산 (2026-12-16 서울시의회 확정)',
      detail: '55조 8,492억 원. 헤럴드경제 2026-12-16 보도.',
      url: 'https://www.heraldk.com/article/2026121616330274322'
    },
    pop: {
      title: '행정안전부 — 2025년 주민등록 인구통계',
      detail: '2025-12-31 기준 주민등록인구 51,117,378명(외국인 제외).',
      url: 'https://www.korea.kr/briefing/policyBriefingView.do?newsId=156772432'
    },
    budget: {
      title: '국회예산정책처 — 2026년도 예산 심의결과 / 2027년도 예산 국회 통과',
      detail: '2026년 본예산 총지출 727.9조 원(2025-12-02 의결), 2027년 예산 총지출 825.0조 원(2026-12-02 의결).',
      url: 'https://www.nabo.go.kr/ko/notice/releasesView.do?idx=9021'
    },
    gdp: {
      title: '한국은행 — 2025년 국민계정(잠정)',
      detail: '2025년 명목 국내총생산 2,676.7조 원. 디지털데일리 2026-06-09 보도.',
      url: 'https://www.ddaily.co.kr/page/view/2026060914331870445'
    },
    fx: {
      title: '원·달러 환율 (2026-12-17 서울 외환시장 종가)',
      detail: '1,344.8원. 달러 가격은 1달러 = 1,345원으로 바꿨습니다. 환율이 바뀌면 원화 가격도 달라집니다.',
      url: 'https://biz.sbs.co.kr/amp/article/20000353500'
    }
  };

  /* ---------- artwork (simple geometric SVG) ---------- */
  const ART = {
    subway: '<svg viewBox="0 0 64 64"><rect x="14" y="8" width="36" height="40" rx="8" fill="#16a34a"/><rect x="19" y="14" width="26" height="14" rx="3" fill="#e0f2fe"/><circle cx="23" cy="38" r="3" fill="#fef9c3"/><circle cx="41" cy="38" r="3" fill="#fef9c3"/><path d="M20 48l-6 10M44 48l6 10" stroke="#18221e" stroke-width="3" stroke-linecap="round"/></svg>',
    kimbap: '<svg viewBox="0 0 64 64"><circle cx="32" cy="32" r="20" fill="#18221e"/><circle cx="32" cy="32" r="15" fill="#f8fafc"/><rect x="28" y="22" width="8" height="8" rx="2" fill="#f59e0b"/><rect x="22" y="32" width="8" height="7" rx="2" fill="#16a34a"/><rect x="33" y="33" width="8" height="7" rx="2" fill="#dc2626"/></svg>',
    coffee: '<svg viewBox="0 0 64 64"><path d="M18 18h28l-3 36H21z" fill="#0f766e"/><rect x="15" y="13" width="34" height="6" rx="3" fill="#18221e"/><circle cx="32" cy="36" r="8" fill="#fdf6e3"/></svg>',
    bowl: '<svg viewBox="0 0 64 64"><path d="M8 30h48a24 22 0 0 1-48 0z" fill="#b91c1c"/><path d="M12 30c4-8 36-8 40 0z" fill="#78350f"/><path d="M40 8l-8 22M48 10l-12 20" stroke="#d4a644" stroke-width="3" stroke-linecap="round"/><rect x="24" y="50" width="16" height="5" rx="2" fill="#7f1d1d"/></svg>',
    hot: '<svg viewBox="0 0 64 64"><path d="M10 30h44a22 20 0 0 1-44 0z" fill="#44403c"/><ellipse cx="32" cy="30" rx="22" ry="5" fill="#fde68a"/><ellipse cx="32" cy="29" rx="9" ry="4" fill="#fef3c7" stroke="#d97706" stroke-width="2"/><path d="M24 20c-3-4 3-6 0-10M32 20c-3-4 3-6 0-10M40 20c-3-4 3-6 0-10" stroke="#94a3b8" stroke-width="2.5" fill="none" stroke-linecap="round"/></svg>',
    clock: '<svg viewBox="0 0 64 64"><circle cx="32" cy="32" r="22" fill="#f8fafc" stroke="#0f766e" stroke-width="5"/><path d="M32 32V18M32 32l10 6" stroke="#18221e" stroke-width="4" stroke-linecap="round"/><circle cx="32" cy="32" r="3" fill="#d4a644"/></svg>',
    wallet: '<svg viewBox="0 0 64 64"><rect x="8" y="16" width="48" height="34" rx="6" fill="#0f766e"/><rect x="36" y="26" width="22" height="14" rx="4" fill="#d4a644"/><circle cx="44" cy="33" r="3" fill="#0c1f1a"/><rect x="14" y="10" width="32" height="10" rx="3" fill="#fdf6e3"/></svg>',
    phone: '<svg viewBox="0 0 64 64"><rect x="19" y="8" width="26" height="48" rx="5" fill="#1e293b"/><rect x="22" y="12" width="20" height="38" rx="2" fill="#38bdf8"/><circle cx="32" cy="53" r="1.8" fill="#94a3b8"/></svg>',
    car: '<svg viewBox="0 0 64 64"><path d="M8 38l7-12h30l11 12v10H8z" fill="#334155"/><path d="M19 29h22l6 7H15z" fill="#e2e8f0"/><circle cx="19" cy="48" r="6" fill="#18221e"/><circle cx="46" cy="48" r="6" fill="#18221e"/></svg>',
    house: '<svg viewBox="0 0 64 64"><polygon points="32,10 56,30 8,30" fill="#0f766e"/><rect x="14" y="30" width="36" height="24" fill="#f8fafc" stroke="#18221e" stroke-width="2"/><rect x="27" y="38" width="10" height="16" fill="#d4a644"/></svg>',
    apt: '<svg viewBox="0 0 64 64"><rect x="12" y="8" width="22" height="48" rx="2" fill="#1e293b"/><rect x="36" y="20" width="18" height="36" rx="2" fill="#334155"/><g fill="#facc15"><rect x="16" y="14" width="5" height="5"/><rect x="25" y="14" width="5" height="5"/><rect x="16" y="24" width="5" height="5"/><rect x="25" y="34" width="5" height="5"/><rect x="16" y="44" width="5" height="5"/><rect x="40" y="26" width="4" height="4"/><rect x="46" y="36" width="4" height="4"/><rect x="40" y="46" width="4" height="4"/></g></svg>',
    jet: '<svg viewBox="0 0 64 64"><path d="M32 4l5 18 19 14v6l-19-6-2 14 7 5v4l-10-3-10 3v-4l7-5-2-14-19 6v-6l19-14z" fill="#475569"/><path d="M32 8l3 12h-6z" fill="#38bdf8"/></svg>',
    rocket: '<svg viewBox="0 0 64 64"><path d="M32 4c10 10 12 24 12 38H20c0-14 2-28 12-38z" fill="#f8fafc" stroke="#18221e" stroke-width="2"/><circle cx="32" cy="24" r="5" fill="#0f766e"/><polygon points="20,34 10,48 20,44" fill="#dc2626"/><polygon points="44,34 54,48 44,44" fill="#dc2626"/><polygon points="26,42 38,42 32,60" fill="#f59e0b"/></svg>',
    telescope: '<svg viewBox="0 0 64 64"><g fill="#d4a644" stroke="#92400e" stroke-width="1.5"><polygon points="32,8 40,13 40,22 32,27 24,22 24,13"/><polygon points="20,22 28,27 28,36 20,41 12,36 12,27"/><polygon points="44,22 52,27 52,36 44,41 36,36 36,27"/><polygon points="32,36 40,41 40,50 32,55 24,50 24,41"/></g><path d="M4 58h56" stroke="#7c3aed" stroke-width="4" stroke-linecap="round"/></svg>',
    ship: '<svg viewBox="0 0 64 64"><path d="M4 40h56l-8 14H12z" fill="#475569"/><rect x="8" y="34" width="50" height="6" fill="#64748b"/><rect x="38" y="22" width="10" height="12" fill="#94a3b8"/><rect x="42" y="14" width="3" height="8" fill="#334155"/><path d="M12 32l10-3 10 3" stroke="#e2e8f0" stroke-width="2" fill="none"/></svg>',
    city: '<svg viewBox="0 0 64 64"><rect x="10" y="26" width="44" height="28" fill="#f8fafc" stroke="#18221e" stroke-width="2"/><polygon points="32,8 56,26 8,26" fill="#0f766e"/><g fill="#0f766e"><rect x="16" y="32" width="5" height="16"/><rect x="26" y="32" width="5" height="16"/><rect x="36" y="32" width="5" height="16"/><rect x="46" y="32" width="5" height="16"/></g><rect x="6" y="54" width="52" height="4" fill="#18221e"/></svg>',
    gift: '<svg viewBox="0 0 64 64"><rect x="12" y="24" width="40" height="30" rx="3" fill="#0f766e"/><rect x="10" y="18" width="44" height="9" rx="2" fill="#d4a644"/><rect x="29" y="18" width="6" height="36" fill="#fef3c7"/><circle cx="26" cy="14" r="5" fill="#d4a644"/><circle cx="38" cy="14" r="5" fill="#d4a644"/></svg>'
  };

  const CATS = { life: '생활', stuff: '물건·차', home: '집', nation: '국가·우주' };

  const ITEMS = [
    { id: 'subway', cat: 'life', name: '지하철 기본요금', unit: '번', price: 1550, note: '수도권 성인 교통카드 기준', src: 'subway', art: 'subway', bg: '#ecfdf5' },
    { id: 'kimbap', cat: 'life', name: '김밥 한 줄', unit: '줄', price: 3923, note: '서울 평균 가격. 100조 원이면 약 255억 줄', src: 'menu26', art: 'kimbap', bg: '#eef6f3' },
    { id: 'coffee', cat: 'life', name: '스타벅스 아메리카노 톨', unit: '잔', price: 4700, note: '출근길 한 잔', src: 'starbucks', art: 'coffee', bg: '#ecfdf5' },
    { id: 'jjajang', cat: 'life', name: '짜장면 한 그릇', unit: '그릇', price: 7654, note: '서울 평균 가격', src: 'menu25', art: 'bowl', bg: '#fef2f2' },
    { id: 'wagehour', cat: 'life', name: '최저임금 1시간', unit: '시간', price: 10320, note: '누군가의 한 시간 노동값', src: 'wage', art: 'clock', bg: '#f0fdfa' },
    { id: 'bibim', cat: 'life', name: '비빔밥 한 그릇', unit: '그릇', price: 12000, note: '서울 평균 약 1만 2천 원', src: 'menu26', art: 'hot', bg: '#fffbeb' },
    { id: 'samgye', cat: 'life', name: '삼계탕 한 그릇', unit: '그릇', price: 18000, note: '서울 평균 가격', src: 'menu25', art: 'hot', bg: '#fef3c7' },
    { id: 'wagemonth', cat: 'life', name: '최저임금 한 달 월급', unit: '달', price: MIN_WAGE_MONTH, note: '주 40시간 일한 한 달', src: 'wage', art: 'wallet', bg: '#f0fdf4' },

    { id: 'iphone', cat: 'stuff', name: '아이폰 18 프로 맥스 2TB', unit: '대', price: 3_090_000, note: '국내 출고가 기준 최고 사양', src: 'iphone', art: 'phone', bg: '#eff6ff' },
    { id: 'grandeur', cat: 'stuff', name: '그랜저 가솔린 2.5', unit: '대', price: 42_450_000, note: '기본 트림, 옵션은 빼고', src: 'grandeur', art: 'car', bg: '#f1f5f9' },

    { id: 'aptkr', cat: 'home', name: '전국 아파트 평균 한 채', unit: '채', price: 555_700_000, note: '2025년 12월 평균 매매가', src: 'kb', art: 'house', bg: '#f0fdf4' },
    { id: 'aptseoul', cat: 'home', name: '서울 아파트 평균 한 채', unit: '채', price: 1_508_100_000, note: '2025년 12월 평균 매매가', src: 'kb', art: 'apt', bg: '#fefce8' },

    { id: 'kf21', cat: 'nation', name: 'KF-21 전투기', unit: '대', price: 98_000_000_000, note: '첫 양산 계약 대당 평균(군수지원 포함)', src: 'kf21', art: 'jet', bg: '#f1f5f9' },
    { id: 'falcon', cat: 'nation', name: '팰컨 9 로켓 발사', unit: '회', price: 74_000_000 * FX, note: '7,400만 달러. 위성 하나 쏘아 올리기', src: 'falcon', art: 'rocket', bg: '#eff6ff' },
    { id: 'nuri', cat: 'nation', name: '누리호 개발 사업 전체', unit: '번', price: 1_957_200_000_000, note: '14년 동안 들어간 총사업비', src: 'nuri', art: 'rocket', bg: '#fef2f2' },
    { id: 'gift', cat: 'nation', name: '전 국민에게 10만 원씩', unit: '번', price: POP * 100_000, note: '주민등록인구 5,111만 명 모두에게', src: 'pop', art: 'gift', bg: '#fdf6e3' },
    { id: 'jwst', cat: 'nation', name: '제임스 웹 우주망원경', unit: '대', price: 9_700_000_000 * FX, note: '약 97억 달러. 우주 최초의 별빛을 보는 눈', src: 'jwst', art: 'telescope', bg: '#f5f3ff' },
    { id: 'carrier', cat: 'nation', name: '미국 포드급 항공모함', unit: '척', price: 13_196_000_000 * FX, note: '2번함 조달비 131.96억 달러', src: 'carrier', art: 'ship', bg: '#f1f5f9' },
    { id: 'seoul', cat: 'nation', name: '서울시 1년 살림', unit: '년', price: 55_849_200_000_000, note: '2027년 서울시 예산 전체', src: 'seoul', art: 'city', bg: '#e6f4f1' }
  ];
  const CHEAPEST = Math.min(...ITEMS.map((i) => i.price));
  const byId = Object.fromEntries(ITEMS.map((i) => [i.id, i]));

  /* ---------- state ---------- */
  const qty = Object.fromEntries(ITEMS.map((i) => [i.id, 0]));
  const order = []; // purchase order for receipt lines
  let mult = 1;
  let activeCat = 'all';
  let soundOn = true;
  const reachedMilestones = new Set();
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  /* ---------- formatting ---------- */
  const nf = (n) => Math.round(n).toLocaleString('ko-KR');

  /** 17748620000000 → "17조 7,486억 2,000만 원" (최대 parts 단위까지) */
  function fmtKr(n, parts = 3) {
    let v = Math.round(Math.abs(n));
    if (v < 1_000_000) return `${nf(v)}원`;
    const units = [[1e12, '조'], [1e8, '억'], [1e4, '만']];
    const out = [];
    for (const [size, label] of units) {
      if (v >= size) {
        out.push(`${nf(Math.floor(v / size))}${label}`);
        v %= size;
      }
    }
    if (v > 0) out.push(nf(v));
    const shown = out.slice(0, parts);
    const last = shown[shown.length - 1];
    const endsWithUnit = /[조억만]$/.test(last);
    return `${shown.join(' ')}${endsWithUnit ? ' 원' : '원'}`;
  }

  /** 2869462135 → "28억 6,946만" (단위 없는 큰 수) */
  function fmtCount(n) {
    let v = Math.floor(n);
    if (v < 100_000) return nf(v);
    const out = [];
    for (const [size, label] of [[1e12, '조'], [1e8, '억'], [1e4, '만']]) {
      if (v >= size) { out.push(`${nf(Math.floor(v / size))}${label}`); v %= size; }
    }
    return out.slice(0, 2).join(' ');
  }

  /** 받침에 따라 을/를 */
  function obj(word) {
    const c = word.charCodeAt(word.length - 1);
    if (c < 0xac00 || c > 0xd7a3) return `${word}을`;
    return (c - 0xac00) % 28 ? `${word}을` : `${word}를`;
  }

  function fmtDays(days) {
    if (days >= 365) return `${(days / 365).toLocaleString('ko-KR', { maximumFractionDigits: 1 })}년`;
    if (days >= 1) return `${days.toLocaleString('ko-KR', { maximumFractionDigits: 1 })}일`;
    const h = days * 24;
    if (h >= 1) return `${h.toLocaleString('ko-KR', { maximumFractionDigits: 1 })}시간`;
    const m = h * 60;
    if (m >= 1) return `${m.toLocaleString('ko-KR', { maximumFractionDigits: 1 })}분`;
    return `${(m * 60).toLocaleString('ko-KR', { maximumFractionDigits: 1 })}초`;
  }

  function fmtYears(years) {
    if (years >= 10000) return `${nf(years / 10000)}만 년`;
    if (years >= 1) return `${years.toLocaleString('ko-KR', { maximumFractionDigits: 1 })}년`;
    const months = years * 12;
    if (months >= 1) return `${months.toLocaleString('ko-KR', { maximumFractionDigits: 1 })}개월`;
    return `${(months * 30.4).toLocaleString('ko-KR', { maximumFractionDigits: 1 })}일`;
  }

  /* ---------- totals & ranks ---------- */
  function totals() {
    let spent = 0;
    let count = 0;
    for (const item of ITEMS) {
      spent += qty[item.id] * item.price;
      count += qty[item.id];
    }
    return { spent, count, left: START - spent };
  }

  function getRank(spent, left) {
    if (spent === 0) return '아직 지갑을 안 연 사람';
    if (left < CHEAPEST) return '100조 완전 탕진';
    const r = spent / START;
    if (spent < 10_000_000) return '동네 단골손님';
    if (spent < 10_000_000_000) return '아파트 쇼핑객';
    if (r < 0.01) return '로켓 쏘는 부자';
    if (r < 0.1) return '나랏돈 만지는 큰손';
    if (r < 0.5) return '항공모함 함대 사령관';
    if (r < 0.9) return '서울시 살림을 통째로 산 사람';
    return '국가 예산급 탕진러';
  }

  /* ---------- sound (opt-out, tiny blips) ---------- */
  let audioCtx = null;
  function blip(kind) {
    if (!soundOn) return;
    try {
      if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      if (audioCtx.state === 'suspended') audioCtx.resume();
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      const t = audioCtx.currentTime;
      const up = kind === 'buy';
      osc.type = up ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(up ? 660 : 420, t);
      osc.frequency.exponentialRampToValueAtTime(up ? 1040 : 260, t + 0.08);
      gain.gain.setValueAtTime(0.06, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.11);
      osc.start(t);
      osc.stop(t + 0.12);
    } catch { /* audio unavailable */ }
  }

  /* ---------- DOM ---------- */
  const $ = (id) => document.getElementById(id);
  const gridEl = $('item-grid');
  const balanceEl = $('balance-display');
  const vaultKr = $('vault-kr');
  const spentBar = $('spent-bar');
  const spentProgress = $('spent-progress');
  const spentPct = $('spent-pct');
  const rankBadge = $('rank-badge');
  const receiptList = $('receipt-list');
  const sumCount = $('sum-count');
  const sumSpent = $('sum-spent');
  const sumLeft = $('sum-left');
  const compareEl = $('receipt-compare');
  const receiptMsg = $('receipt-msg');
  const mRank = $('m-rank');
  const mSpent = $('m-spent');
  const srStatus = $('sr-status');
  const countEl = $('catalogue-count');

  const toast = (msg) => window.WonderLab?.toast?.(msg, 3200);

  /* ---------- static scale comparisons ---------- */
  function buildScale() {
    const perPerson = START / POP;
    const budgetDays = START / (BUDGET_2026 / 365);
    const gdpDays = START / (GDP_2025 / 365);
    const wageYears = START / MIN_WAGE_MONTH / 12;
    const rows = [
      { big: `${nf(Math.floor(perPerson / 10000))}만 원`, label: '국민 한 사람당', sub: `주민등록인구 ${nf(POP)}명에게 똑같이 나누면` },
      { big: `${budgetDays.toFixed(0)}일`, label: '나라 살림으로는', sub: `2026년 정부 예산 727.9조 원의 ${(START / BUDGET_2026 * 100).toFixed(1)}%. 2027년 예산(825조 원)으로는 ${(START / (BUDGET_2027 / 365)).toFixed(0)}일치` },
      { big: `${gdpDays.toFixed(1)}일`, label: '한국 경제가 버는 데', sub: '2025년 명목 GDP 2,676.7조 원을 하루 평균으로 나누면' },
      { big: fmtYears(wageYears), label: '최저임금 월급을 모으면', sub: `2026년 월 ${nf(MIN_WAGE_MONTH)}원을 한 푼도 안 쓰고 모았을 때` }
    ];
    $('scale-list').innerHTML = rows.map((r) => `
      <li class="scale__item">
        <span class="scale__label">${r.label}</span>
        <strong class="scale__big mono">${r.big}</strong>
        <span class="scale__sub">${r.sub}</span>
      </li>`).join('');
  }

  /* ---------- sources ---------- */
  function buildSources() {
    $('sources-list').innerHTML = Object.values(SOURCES).map((s) => `
      <li><a href="${s.url}" target="_blank" rel="noopener noreferrer">${s.title}</a><span>${s.detail}</span></li>`).join('');
  }

  /* ---------- catalogue ---------- */
  function buildGrid() {
    gridEl.innerHTML = ITEMS.map((item) => `
      <article class="item-card" data-id="${item.id}" data-cat="${item.cat}">
        <div class="item-card__art" style="background:${item.bg}" aria-hidden="true">
          <span class="item-card__cat">${CATS[item.cat]}</span>
          ${ART[item.art]}
        </div>
        <div class="item-card__info">
          <h3 class="item-card__name">${item.name}</h3>
          <div class="item-card__price mono">${fmtKr(item.price, 4)}</div>
          <p class="item-card__desc">${item.note}</p>
          <a class="item-card__src" href="#src-${item.src}" data-src="${item.src}">출처: ${SOURCES[item.src].title.split(' — ')[0].split(' (')[0]}</a>
          <span class="item-card__owned mono" data-owned hidden></span>
        </div>
        <div class="item-card__ctrl">
          <button class="c-btn c-btn--sell" type="button" data-act="dec" aria-label="${item.name} 빼기" disabled>−</button>
          <input class="qty-input mono" type="text" inputmode="numeric" autocomplete="off" value="0" aria-label="${item.name} 개수" data-qty>
          <button class="c-btn c-btn--buy" type="button" data-act="inc" aria-label="${item.name} 담기">+</button>
          <button class="c-btn c-btn--max" type="button" data-act="max" aria-label="${item.name} 살 수 있는 만큼 담기">최대</button>
        </div>
      </article>`).join('');
  }

  const cardRefs = {};
  function cacheCards() {
    gridEl.querySelectorAll('.item-card').forEach((card) => {
      cardRefs[card.dataset.id] = {
        card,
        owned: card.querySelector('[data-owned]'),
        dec: card.querySelector('[data-act="dec"]'),
        inc: card.querySelector('[data-act="inc"]'),
        max: card.querySelector('[data-act="max"]'),
        input: card.querySelector('[data-qty]')
      };
    });
  }

  /* ---------- balance animation ---------- */
  let shownBalance = START;
  let balanceRaf = 0;
  function animateBalance() {
    const target = totals().left;
    const diff = target - shownBalance;
    if (reduceMotion.matches || Math.abs(diff) < 1) {
      shownBalance = target;
    } else {
      shownBalance += diff * 0.2;
      if (Math.abs(target - shownBalance) < 1) shownBalance = target;
    }
    balanceEl.textContent = `${nf(shownBalance)}원`;
    balanceRaf = shownBalance === target ? 0 : requestAnimationFrame(animateBalance);
  }
  function kickBalance() {
    if (!balanceRaf) balanceRaf = requestAnimationFrame(animateBalance);
  }

  /* ---------- render ---------- */
  function compareLines(spent, left) {
    if (spent === 0) return ['담는 순간, 그 돈이 나라 살림 몇 시간치인지 알려 드려요.'];
    const lines = [
      `국민 한 사람당 <strong>${fmtKr(spent / POP, 2)}</strong>씩 나눠 줄 수 있는 돈`,
      `2026년 나라 예산으로 <strong>${fmtDays(spent / (BUDGET_2026 / 365))}</strong>치`,
      `최저임금 월급으로 모으면 <strong>${fmtYears(spent / MIN_WAGE_MONTH / 12)}</strong>`
    ];
    if (left >= CHEAPEST) {
      const kimbap = Math.floor(left / byId.kimbap.price);
      if (kimbap > 0) lines.push(`남은 돈으로 김밥 <strong>${fmtCount(kimbap)}줄</strong> 더 살 수 있어요`);
    }
    return lines;
  }

  function render() {
    const { spent, count, left } = totals();
    const pct = (spent / START) * 100;
    const rank = getRank(spent, left);
    const pctText = pct === 0 ? '0' : pct < 0.01 ? '0.01% 미만' : `${pct.toLocaleString('ko-KR', { maximumFractionDigits: 2 })}%`;

    vaultKr.textContent = `남은 돈 ${fmtKr(left, 2)}`;
    spentBar.style.transform = `scaleX(${Math.min(1, spent / START)})`;
    spentProgress.setAttribute('aria-valuenow', pct.toFixed(2));
    spentProgress.setAttribute('aria-valuetext', `${pctText} 씀, 남은 돈 ${fmtKr(left)}`);
    spentPct.textContent = `${pct === 0 ? '0%' : pctText} 씀`;

    rankBadge.textContent = rank;
    sumCount.textContent = `${nf(count)}개`;
    sumSpent.textContent = fmtKr(spent, 4);
    sumLeft.textContent = fmtKr(left, 4);
    mRank.textContent = rank;
    mSpent.textContent = `${fmtKr(spent, 2)} 씀 · ${nf(count)}개`;
    compareEl.innerHTML = compareLines(spent, left).map((l) => `<p>${l}</p>`).join('');

    for (const item of ITEMS) {
      const q = qty[item.id];
      const ref = cardRefs[item.id];
      const affordable = Math.floor(left / item.price);
      ref.card.classList.toggle('has-qty', q > 0);
      ref.card.classList.toggle('is-out', affordable === 0 && q === 0);
      ref.owned.hidden = q === 0;
      ref.owned.textContent = `${nf(q)}${item.unit} 담음`;
      ref.dec.disabled = q === 0;
      ref.inc.disabled = affordable === 0;
      ref.max.disabled = affordable === 0;
      if (document.activeElement !== ref.input) ref.input.value = nf(q);
    }

    const lines = order.filter((id) => qty[id] > 0);
    if (lines.length === 0) {
      receiptList.innerHTML = '<p class="receipt__empty">아직 담은 물건이 없어요.<br>100조 원은 생각보다 훨씬 큽니다.</p>';
    } else {
      receiptList.innerHTML = lines.map((id) => {
        const item = byId[id];
        return `<div class="r-line">
          <span class="r-line__name">${item.name}</span>
          <span class="r-line__qty mono">×${nf(qty[id])}</span>
          <span class="r-line__sub mono">${fmtKr(qty[id] * item.price, 2)}</span>
          <button class="r-line__x" type="button" data-remove="${id}" aria-label="${item.name} 전부 빼기">×</button>
        </div>`;
      }).join('');
    }

    kickBalance();
    checkMilestones(spent, left);
  }

  /* ---------- milestones ---------- */
  const MILESTONES = [
    { at: 1e12, msg: '1조 원 돌파! 그래도 아직 99%가 남았어요.' },
    { at: 10e12, msg: '10조 원 돌파. 2027년 서울시 1년 예산의 18% 정도예요.' },
    { at: 50e12, msg: '절반을 썼어요. 2026년 나라 예산으로 약 25일치예요.' },
    { at: 90e12, msg: '90조 원! 이제 진짜 끝이 보여요.' }
  ];
  function checkMilestones(spent, left) {
    for (const m of MILESTONES) {
      if (spent >= m.at && !reachedMilestones.has(m.at)) {
        reachedMilestones.add(m.at);
        if (!(left < CHEAPEST)) toast(m.msg);
      } else if (spent < m.at) {
        reachedMilestones.delete(m.at);
      }
    }
    if (spent > 0 && left < CHEAPEST && !reachedMilestones.has('done')) {
      reachedMilestones.add('done');
      toast(left > 0 ? `100조 원을 다 썼어요! 지하철도 못 탈 ${nf(left)}원이 남았어요.` : '100조 원을 1원도 남김없이 다 썼어요!');
      saveRecord();
    } else if (left >= CHEAPEST) {
      reachedMilestones.delete('done');
    }
  }

  /* ---------- actions ---------- */
  function setQty(id, next, announce = true) {
    const item = byId[id];
    const { left } = totals();
    const cap = qty[id] + Math.floor(left / item.price);
    const value = Math.max(0, Math.min(cap, Math.floor(next)));
    const prev = qty[id];
    if (value === prev) return false;
    qty[id] = value;
    if (value > 0 && !order.includes(id)) order.push(id);
    blip(value > prev ? 'buy' : 'sell');
    render();
    if (announce) srStatus.textContent = `${item.name} ${nf(value)}${item.unit}. 남은 돈 ${fmtKr(totals().left)}`;
    return true;
  }

  gridEl.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-act]');
    if (!btn || btn.disabled) return;
    const id = btn.closest('.item-card').dataset.id;
    const item = byId[id];
    const act = btn.dataset.act;
    if (act === 'inc') {
      const before = qty[id];
      setQty(id, qty[id] + mult);
      const added = qty[id] - before;
      if (added > 0 && added < mult && totals().left >= CHEAPEST) toast(`돈이 모자라 ${fmtCount(added)}${item.unit}만 담았어요.`);
    } else if (act === 'dec') {
      setQty(id, qty[id] - mult);
    } else if (act === 'max') {
      const before = qty[id];
      setQty(id, Number.MAX_SAFE_INTEGER);
      const added = qty[id] - before;
      if (added > 0 && totals().left >= CHEAPEST) toast(`${item.name} ${obj(`${fmtCount(added)}${item.unit}`)} 한 번에 담았어요.`);
    }
  });

  gridEl.addEventListener('click', (e) => {
    const link = e.target.closest('[data-src]');
    if (!link) return;
    e.preventDefault();
    openSource(link.dataset.src);
  });

  gridEl.addEventListener('input', (e) => {
    const inp = e.target.closest('[data-qty]');
    if (!inp) return;
    const id = inp.closest('.item-card').dataset.id;
    const digits = inp.value.replace(/[^\d]/g, '');
    const wanted = digits ? Number(digits.slice(0, 15)) : 0;
    setQty(id, wanted, false);
    if (qty[id] < wanted) inp.value = nf(qty[id]);
  });
  gridEl.addEventListener('focusout', (e) => {
    const inp = e.target.closest('[data-qty]');
    if (!inp) return;
    const id = inp.closest('.item-card').dataset.id;
    inp.value = nf(qty[id]);
    srStatus.textContent = `${byId[id].name} ${nf(qty[id])}${byId[id].unit}. 남은 돈 ${fmtKr(totals().left)}`;
  });
  gridEl.addEventListener('keydown', (e) => {
    const inp = e.target.closest('[data-qty]');
    if (!inp) return;
    const id = inp.closest('.item-card').dataset.id;
    if (e.key === 'ArrowUp') { e.preventDefault(); setQty(id, qty[id] + mult); inp.value = nf(qty[id]); }
    if (e.key === 'ArrowDown') { e.preventDefault(); setQty(id, qty[id] - mult); inp.value = nf(qty[id]); }
    if (e.key === 'Enter') inp.blur();
  });
  gridEl.addEventListener('focusin', (e) => {
    const inp = e.target.closest('[data-qty]');
    if (inp) requestAnimationFrame(() => inp.select());
  });

  receiptList.addEventListener('click', (e) => {
    const x = e.target.closest('[data-remove]');
    if (x) setQty(x.dataset.remove, 0);
  });

  function openSource(key) {
    const box = $('sources');
    box.open = true;
    const li = $(`src-${key}`);
    if (!li) return;
    if (modal.open) closeModal();
    li.scrollIntoView({ behavior: reduceMotion.matches ? 'auto' : 'smooth', block: 'center' });
    li.classList.remove('is-flash');
    void li.offsetWidth;
    li.classList.add('is-flash');
  }

  /* category filter */
  document.querySelectorAll('.cat-tab').forEach((tab) => {
    tab.addEventListener('click', () => {
      activeCat = tab.dataset.cat;
      document.querySelectorAll('.cat-tab').forEach((t) => t.setAttribute('aria-pressed', String(t === tab)));
      let shown = 0;
      Object.values(cardRefs).forEach(({ card }) => {
        card.hidden = activeCat !== 'all' && card.dataset.cat !== activeCat;
        if (!card.hidden) shown += 1;
      });
      countEl.textContent = `${activeCat === 'all' ? '전체' : CATS[activeCat]} ${shown}개 · 싼 것부터 비싼 것 순서`;
    });
  });

  /* multiplier */
  document.querySelectorAll('.mult-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      mult = Number(btn.dataset.mult);
      document.querySelectorAll('.mult-btn').forEach((b) => {
        b.classList.toggle('is-active', b === btn);
        b.setAttribute('aria-pressed', String(b === btn));
      });
    });
  });

  /* sound */
  const soundBtn = $('sound-btn');
  function syncSound() {
    soundBtn.setAttribute('aria-pressed', String(soundOn));
    soundBtn.textContent = soundOn ? '소리 켜짐' : '소리 꺼짐';
  }
  soundBtn.addEventListener('click', () => { soundOn = !soundOn; syncSound(); });

  /* ---------- record / share ---------- */
  function saveRecord() {
    const { spent, left } = totals();
    if (spent > 0) window.WonderLab?.record({ spent, rank: getRank(spent, left) }, (best, cur) => cur.spent > best.spent);
  }
  window.addEventListener('pagehide', saveRecord);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') saveRecord(); });

  function receiptText() {
    const { spent, count, left } = totals();
    const lines = order.filter((id) => qty[id] > 0)
      .map((id) => `- ${byId[id].name} ×${nf(qty[id])} (${fmtKr(qty[id] * byId[id].price, 2)})`);
    return [
      '[100조 원 탕진 영수증]',
      `등급: ${getRank(spent, left)}`,
      `쓴 돈: ${fmtKr(spent, 4)} (${nf(count)}개)`,
      `남은 돈: ${fmtKr(left, 4)}`,
      ...(lines.length ? lines : ['(아직 아무것도 안 샀어요)']),
      spent > 0 ? `→ 2026년 나라 예산으로 ${fmtDays(spent / (BUDGET_2026 / 365))}치` : ''
    ].filter(Boolean).join('\n');
  }

  $('btn-copy').addEventListener('click', async () => {
    saveRecord();
    const res = await window.WonderLab.share({ title: '100조 원 탕진기', text: receiptText(), url: new URL('./', window.location.href).href });
    receiptMsg.textContent = res === 'copied' ? '영수증 내용과 링크를 복사했어요.' : res === 'shared' ? '공유했어요.' : '';
  });

  $('btn-reset').addEventListener('click', () => {
    const { spent } = totals();
    if (spent === 0) { receiptMsg.textContent = '환불할 물건이 없어요.'; return; }
    saveRecord();
    ITEMS.forEach((i) => { qty[i.id] = 0; });
    order.length = 0;
    blip('sell');
    receiptMsg.textContent = '전부 환불했어요. 다시 100조 원입니다.';
    render();
  });

  $('btn-save-png').addEventListener('click', async () => {
    try { await document.fonts?.ready; } catch { /* ignore */ }
    const { spent, count, left } = totals();
    const rank = getRank(spent, left);
    const lines = order.filter((id) => qty[id] > 0);
    const compare = spent > 0 ? compareLines(spent, left).map((l) => l.replace(/<\/?strong>/g, '')) : [];
    const W = 540;
    const H = 250 + Math.max(1, lines.length) * 30 + 90 + compare.length * 24 + 56;
    const canvas = document.createElement('canvas');
    const scale = 2;
    canvas.width = W * scale;
    canvas.height = H * scale;
    const ctx = canvas.getContext('2d');
    ctx.scale(scale, scale);
    const SANS = '"Noto Sans KR", sans-serif';
    const MONO = '"IBM Plex Mono", monospace';

    ctx.fillStyle = '#fffdf8';
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#0c1f1a';
    ctx.fillRect(0, 0, W, 104);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#d4a644';
    ctx.font = `700 12px ${MONO}`;
    ctx.fillText('WONDER LAB MART · 100조 지점', W / 2, 32);
    ctx.fillStyle = '#f6f3ec';
    ctx.font = `900 24px ${SANS}`;
    ctx.fillText(rank, W / 2, 68);
    ctx.fillStyle = '#9eb7ae';
    ctx.font = `500 12px ${SANS}`;
    ctx.fillText('출처가 확인된 실제 가격 · 2026년 12월 기준', W / 2, 90);

    let y = 140;
    const row = (l, r, lc = '#141918', rc = '#0f766e', font = `500 14px ${SANS}`) => {
      ctx.font = font;
      ctx.textAlign = 'left';
      ctx.fillStyle = lc;
      ctx.fillText(l, 28, y);
      ctx.textAlign = 'right';
      ctx.fillStyle = rc;
      ctx.fillText(r, W - 28, y);
    };
    if (lines.length === 0) {
      ctx.textAlign = 'center';
      ctx.fillStyle = '#66736f';
      ctx.font = `500 14px ${SANS}`;
      ctx.fillText('아직 아무것도 안 샀어요.', W / 2, y);
      y += 30;
    } else {
      lines.forEach((id) => {
        row(`${byId[id].name} ×${nf(qty[id])}`, fmtKr(qty[id] * byId[id].price, 2));
        y += 30;
      });
    }
    ctx.strokeStyle = '#d6cfc0';
    ctx.setLineDash([5, 4]);
    ctx.beginPath();
    ctx.moveTo(24, y - 12);
    ctx.lineTo(W - 24, y - 12);
    ctx.stroke();
    ctx.setLineDash([]);
    y += 18;
    row(`쓴 돈 (${nf(count)}개)`, fmtKr(spent, 3), '#141918', '#0f766e', `700 16px ${SANS}`);
    y += 26;
    row('남은 돈', fmtKr(left, 3), '#66736f', '#66736f', `500 13px ${SANS}`);
    y += 34;
    if (compare.length) {
      ctx.textAlign = 'left';
      ctx.fillStyle = '#785510';
      ctx.font = `600 13px ${SANS}`;
      compare.forEach((c) => { ctx.fillText(`· ${c}`, 28, y); y += 24; });
    }
    ctx.textAlign = 'center';
    ctx.fillStyle = '#9aa5a1';
    ctx.font = `500 11px ${SANS}`;
    ctx.fillText('이상한 실험실 · 100조 원 탕진기', W / 2, H - 22);

    saveRecord();
    const fileName = '100조-탕진-영수증.png';
    canvas.toBlob(async (blob) => {
      if (!blob) { receiptMsg.textContent = '이미지를 만들지 못했어요.'; return; }
      const file = new File([blob], fileName, { type: 'image/png' });
      const touch = window.matchMedia('(pointer: coarse)').matches;
      if (touch && navigator.canShare && navigator.canShare({ files: [file] })) {
        try {
          await navigator.share({ files: [file], title: '100조 원 탕진 영수증' });
          receiptMsg.textContent = '영수증 이미지를 공유했어요.';
          return;
        } catch (err) {
          if (err && err.name === 'AbortError') return;
        }
      }
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.download = fileName;
      a.href = url;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
      receiptMsg.textContent = '영수증 이미지(PNG)를 저장했어요.';
    }, 'image/png');
  });

  /* ---------- mobile receipt sheet ---------- */
  const receiptNode = $('desktop-receipt');
  const receiptCol = document.querySelector('.receipt-col');
  const modal = $('receipt-modal');
  const modalSlot = $('m-receipt-slot');
  const openBtn = $('m-open-receipt');

  openBtn.addEventListener('click', () => {
    modalSlot.appendChild(receiptNode);
    modal.showModal();
  });
  function closeModal() {
    receiptCol.appendChild(receiptNode);
    if (modal.open) modal.close();
    openBtn.focus();
  }
  $('m-close-receipt').addEventListener('click', closeModal);
  modal.addEventListener('cancel', (e) => { e.preventDefault(); closeModal(); });
  modal.addEventListener('click', (e) => { if (e.target === modal) closeModal(); });
  window.matchMedia('(min-width: 981px)').addEventListener('change', (e) => { if (e.matches && modal.open) closeModal(); });

  /* ---------- init ---------- */
  buildScale();
  buildSources();
  // give each source <li> an id for "출처" links
  Object.keys(SOURCES).forEach((key, i) => {
    const li = $('sources-list').children[i];
    if (li) li.id = `src-${key}`;
  });
  buildGrid();
  cacheCards();
  syncSound();
  countEl.textContent = `전체 ${ITEMS.length}개 · 싼 것부터 비싼 것 순서`;
  render();
})();
