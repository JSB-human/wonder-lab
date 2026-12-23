// 가격·통계·출처와 셈
/* =========================================================
 * 기준 값 — 모든 숫자는 아래 SOURCES에 출처가 있습니다.
 * ========================================================= */
export const START = 100_000_000_000_000; // 100조 원
export const FX = 1345; // 원/달러: 2026-12-17 서울 외환시장 종가 1,344.8원 반올림
export const POP = 51_117_378; // 주민등록인구 2025-12-31 (행정안전부)
export const BUDGET_2026 = 727_900_000_000_000; // 2026년 본예산 총지출 727.9조 원
export const BUDGET_2027 = 825_000_000_000_000; // 2027년 확정예산 총지출 825.0조 원
export const GDP_2025 = 2_676_700_000_000_000; // 2025년 명목 GDP 2,676.7조 원 (잠정)
export const MIN_WAGE_MONTH = 2_156_880; // 2026년 최저임금 월 환산액 (주 40시간, 월 209시간)

export const SOURCES = {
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
  note: {
    title: '한국은행 — 현용 은행권 규격',
    detail: '오만원권 154×68 mm.',
    url: 'https://bok.or.kr/portal/main/contents.do?menuNo=200017'
  },
  pack: {
    title: '한국조폐공사 화폐본부 견학 기사 — 5만 원권 포장 단위 (2019-06-19)',
    detail: '100장 묶음을 모아 1만 장으로 포장하면 5억 원, 무게는 약 10kg. 뉴데일리경제 보도. 돈의 무게는 이 값으로 셈했습니다.',
    url: 'https://biz.newdaily.co.kr/site/data/html/2019/06/19/2019061900249.html'
  },
  fx: {
    title: '원·달러 환율 (2026-12-17 서울 외환시장 종가)',
    detail: '1,344.8원. 달러 가격은 1달러 = 1,345원으로 바꿨습니다. 환율이 바뀌면 원화 가격도 달라집니다.',
    url: 'https://biz.sbs.co.kr/amp/article/20000353500'
  }
};

/* ---------- artwork (simple geometric SVG) ---------- */
export const ART = {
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

export const CATS = { life: '생활', stuff: '물건·차', home: '집', nation: '국가·우주' };

export const ITEMS = [
  { id: 'subway', cat: 'life', name: '지하철 기본요금', unit: '번', price: 1550, note: '수도권 성인 교통카드 기준', src: 'subway', art: 'subway' },
  { id: 'kimbap', cat: 'life', name: '김밥 한 줄', unit: '줄', price: 3923, note: '서울 평균 가격. 100조 원이면 약 255억 줄', src: 'menu26', art: 'kimbap' },
  { id: 'coffee', cat: 'life', name: '스타벅스 아메리카노 톨', unit: '잔', price: 4700, note: '출근길 한 잔', src: 'starbucks', art: 'coffee' },
  { id: 'jjajang', cat: 'life', name: '짜장면 한 그릇', unit: '그릇', price: 7654, note: '서울 평균 가격', src: 'menu25', art: 'bowl' },
  { id: 'wagehour', cat: 'life', name: '최저임금 1시간', unit: '시간', price: 10320, note: '누군가의 한 시간 노동값', src: 'wage', art: 'clock' },
  { id: 'bibim', cat: 'life', name: '비빔밥 한 그릇', unit: '그릇', price: 12000, note: '서울 평균 약 1만 2천 원', src: 'menu26', art: 'hot' },
  { id: 'samgye', cat: 'life', name: '삼계탕 한 그릇', unit: '그릇', price: 18000, note: '서울 평균 가격', src: 'menu25', art: 'hot' },
  { id: 'wagemonth', cat: 'life', name: '최저임금 한 달 월급', unit: '달', price: MIN_WAGE_MONTH, note: '주 40시간 일한 한 달', src: 'wage', art: 'wallet' },

  { id: 'iphone', cat: 'stuff', name: '아이폰 18 프로 맥스 2TB', unit: '대', price: 3_090_000, note: '국내 출고가 기준 최고 사양', src: 'iphone', art: 'phone' },
  { id: 'grandeur', cat: 'stuff', name: '그랜저 가솔린 2.5', unit: '대', price: 42_450_000, note: '기본 트림, 옵션은 빼고', src: 'grandeur', art: 'car' },

  { id: 'aptkr', cat: 'home', name: '전국 아파트 평균 한 채', unit: '채', price: 555_700_000, note: '2025년 12월 평균 매매가', src: 'kb', art: 'house' },
  { id: 'aptseoul', cat: 'home', name: '서울 아파트 평균 한 채', unit: '채', price: 1_508_100_000, note: '2025년 12월 평균 매매가', src: 'kb', art: 'apt' },

  { id: 'kf21', cat: 'nation', name: 'KF-21 전투기', unit: '대', price: 98_000_000_000, note: '첫 양산 계약 대당 평균(군수지원 포함)', src: 'kf21', art: 'jet' },
  { id: 'falcon', cat: 'nation', name: '팰컨 9 로켓 발사', unit: '회', price: 74_000_000 * FX, note: '7,400만 달러. 위성 하나 쏘아 올리기', src: 'falcon', art: 'rocket' },
  { id: 'nuri', cat: 'nation', name: '누리호 개발 사업 전체', unit: '번', price: 1_957_200_000_000, note: '14년 동안 들어간 총사업비', src: 'nuri', art: 'rocket' },
  { id: 'gift', cat: 'nation', name: '전 국민에게 10만 원씩', unit: '번', price: POP * 100_000, note: '주민등록인구 5,111만 명 모두에게', src: 'pop', art: 'gift' },
  { id: 'jwst', cat: 'nation', name: '제임스 웹 우주망원경', unit: '대', price: 9_700_000_000 * FX, note: '약 97억 달러. 우주 최초의 별빛을 보는 눈', src: 'jwst', art: 'telescope' },
  { id: 'carrier', cat: 'nation', name: '미국 포드급 항공모함', unit: '척', price: 13_196_000_000 * FX, note: '2번함 조달비 131.96억 달러', src: 'carrier', art: 'ship' },
  { id: 'seoul', cat: 'nation', name: '서울시 1년 살림', unit: '년', price: 55_849_200_000_000, note: '2027년 서울시 예산 전체', src: 'seoul', art: 'city' }
];
export const CHEAPEST = Math.min(...ITEMS.map((i) => i.price));
export const byId = Object.fromEntries(ITEMS.map((i) => [i.id, i]));

/* ---------- formatting ---------- */
export const nf = (n) => Math.round(n).toLocaleString('ko-KR');

/** 17748620000000 → "17조 7,486억 2,000만 원" (최대 parts 단위까지) */
export function fmtKr(n, parts = 3) {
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
export function fmtCount(n) {
  let v = Math.floor(n);
  if (v < 100_000) return nf(v);
  const out = [];
  for (const [size, label] of [[1e12, '조'], [1e8, '억'], [1e4, '만']]) {
    if (v >= size) { out.push(`${nf(Math.floor(v / size))}${label}`); v %= size; }
  }
  return out.slice(0, 2).join(' ');
}

/** 받침에 따라 을/를 */
export function obj(word) {
  const c = word.charCodeAt(word.length - 1);
  if (c < 0xac00 || c > 0xd7a3) return `${word}을`;
  return (c - 0xac00) % 28 ? `${word}을` : `${word}를`;
}

export function fmtDays(days) {
  if (days >= 365) return `${(days / 365).toLocaleString('ko-KR', { maximumFractionDigits: 1 })}년`;
  if (days >= 1) return `${days.toLocaleString('ko-KR', { maximumFractionDigits: 1 })}일`;
  const h = days * 24;
  if (h >= 1) return `${h.toLocaleString('ko-KR', { maximumFractionDigits: 1 })}시간`;
  const m = h * 60;
  if (m >= 1) return `${m.toLocaleString('ko-KR', { maximumFractionDigits: 1 })}분`;
  return `${(m * 60).toLocaleString('ko-KR', { maximumFractionDigits: 1 })}초`;
}

export function fmtYears(years) {
  if (years >= 10000) return `${nf(years / 10000)}만 년`;
  if (years >= 1) return `${years.toLocaleString('ko-KR', { maximumFractionDigits: 1 })}년`;
  const months = years * 12;
  if (months >= 1) return `${months.toLocaleString('ko-KR', { maximumFractionDigits: 1 })}개월`;
  return `${(months * 30.4).toLocaleString('ko-KR', { maximumFractionDigits: 1 })}일`;
}

export function getRank(spent, left) {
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
