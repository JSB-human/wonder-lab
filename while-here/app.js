(() => {
  const YEAR = 365 * 86400; // 연간 통계는 365일로 나눕니다
  const DAY = 86400;
  const EARTH_CIRCUMFERENCE = 40075; // km, 적도 둘레 (NASA 적도 반지름 6,378.137km로 계산)
  const MOON_DISTANCE = 384400; // km, 지구-달 평균 거리 (NASA)
  const PITCH_HA = 0.714; // 축구장 105m × 68m

  /* 서울(북위 37.57°)의 자전 속도 = 적도 속도 × cos(위도) */
  const EQ_SPEED = (2 * Math.PI * 6378.137) / (23.9345 * 3600); // km/s
  const SEOUL_SPEED = EQ_SPEED * Math.cos((37.5665 * Math.PI) / 180);

  const SOURCES = {
    vitals: {
      title: 'MedlinePlus (미국 국립의학도서관) — Vital signs',
      detail: '성인 안정 시 맥박 분당 60~100회, 호흡 분당 12~18회. 여기서는 심박 70회(직접 바꿀 수 있어요), 호흡 15회로 계산합니다.',
      url: 'https://medlineplus.gov/ency/article/002341.htm'
    },
    cells: {
      title: 'Sender & Milo (2021), Nature Medicine — 사람 몸의 세포 교체량',
      detail: '하루 약 3,300억 개(0.33×10¹²) 세포가 새로 바뀌고, 그중 약 90%가 혈액세포. 하루를 초로 나눠 초당 약 382만 개.',
      url: 'https://www.nature.com/articles/s41591-020-01182-9'
    },
    krBirth: {
      title: '국가데이터처 — 2025년 출생통계(확정, 2026-08-26 공표)',
      detail: '2025년 출생아 25만 4,341명. 평균 약 2분 4초에 1명.',
      url: 'https://www.index.go.kr/unity/potal/main/EachDtlPageDetail.do?idx_cd=1011'
    },
    krDeath: {
      title: '국가데이터처 — 2025년 사망원인통계(2026-09-22 공표)',
      detail: '2025년 사망자 36만 2,968명(하루 평균 994명). 평균 약 87초에 1명.',
      url: 'https://www.korea.kr/news/policyNewsView.do?newsId=156782877'
    },
    krMarriage: {
      title: '국가데이터처 — 2025년 혼인·이혼 통계(2026-03-19 공표)',
      detail: '2025년 혼인 24만 300건. 평균 약 2분 11초에 1쌍.',
      url: 'https://mobile.newsis.com/view/NISX20260319_0003555130'
    },
    ramen: {
      title: '세계라면협회(WINA) — 2024년 국가별 라면 수요 (2025-10 발표)',
      detail: '한국 약 40억 9,800만 개, 1인당 79.2개(세계 2위).',
      url: 'https://www.koreatimes.co.kr/southkorea/society/20251009/koreans-per-capita-ramyeon-consumption-ranks-2nd-after-vietnam'
    },
    budget: {
      title: '국회예산정책처 — 2026년도 예산 심의결과',
      detail: '2026년 본예산 총지출 727.9조 원. 1년 내내 고르게 쓴다고 가정한 평균이며, 실제 집행 시기는 고르지 않습니다.',
      url: 'https://www.nabo.go.kr/ko/notice/releasesView.do?idx=9021'
    },
    gdp: {
      title: '한국은행 — 2025년 국민계정(잠정)',
      detail: '2025년 명목 국내총생산(GDP) 2,676.7조 원을 1년 평균으로 나눈 값.',
      url: 'https://www.ddaily.co.kr/page/view/2026060914331870445'
    },
    wpp: {
      title: '유엔 세계인구전망(World Population Prospects) 2024 — 중위 추계',
      detail: '2026년 세계 출생 약 1억 3,250만 명, 사망 약 6,364만 명(추계값). Our World in Data 가공 자료 기준.',
      url: 'https://ourworldindata.org/grapher/births-and-deaths-projected-to-2100'
    },
    lightning: {
      title: 'Christian 외 (2003), Journal of Geophysical Research — 위성(OTD)으로 본 지구 번개',
      detail: '전 지구 평균 초당 44±5회(구름 속 번개 포함), 연간 약 14억 회. 흔히 말하는 "초당 100번"보다 적습니다.',
      url: 'https://ghrc.nsstc.nasa.gov/pub/doc/preservation/lis/documents/otd/instrument_description/GlobalFreqDistLightningObsfromSpacebyOTD.pdf'
    },
    co2: {
      title: 'Global Carbon Budget 2025 (2025-11 발표)',
      detail: '2025년 화석연료 이산화탄소 배출 전망 381억 톤. 아직 확정치가 아닌 전망입니다.',
      url: 'https://www.csiro.au/en/news/all/articles/2025/november/global-carbon-budget-2025'
    },
    forest: {
      title: '세계자원연구소(WRI) Global Forest Watch — 2025년 열대 원시림 손실 (2026-04 발표)',
      detail: '2025년 약 430만 ha 손실(2024년보다 36% 감소). 축구장은 105m×68m(0.714ha)로 환산.',
      url: 'https://www.wri.org/news/release-tropical-rainforest-loss-drops-36-2025-fires-threaten-global-progress'
    },
    google: {
      title: '구글 발표 (2025-03) — 연간 검색 5조 회 이상',
      detail: '"1년에 5조 회가 넘는다"는 하한값이라 실제로는 이보다 많습니다. Search Engine Land 보도.',
      url: 'https://searchengineland.com/google-5-trillion-searches-per-year-452928'
    },
    earth: {
      title: 'NASA Earth Fact Sheet',
      detail: '평균 공전 속도 29.78km/s, 적도 반지름 6,378.137km, 항성일 23.9345시간. 서울(북위 37.57°)의 자전 속도는 적도 속도(약 0.465km/s)×cos(위도)로 계산한 약 0.369km/s.',
      url: 'https://nssdc.gsfc.nasa.gov/planetary/factsheet/earthfact.html'
    },
    galaxy: {
      title: 'Reid 외 (2019), The Astrophysical Journal 885:131',
      detail: '태양 위치에서 은하 회전 속도 약 236±7km/s. 측정 방법에 따라 220~250km/s 정도로 차이가 나는 추정치입니다.',
      url: 'https://iopscience.iop.org/article/10.3847/1538-4357/ab4a11'
    },
    light: {
      title: '국제단위계(SI) — 빛의 속력 정의값 / NASA Moon Fact Sheet',
      detail: '진공에서 빛의 속력은 정확히 299,792,458m/s. 지구-달 평균 거리 384,400km.',
      url: 'https://www.bipm.org/en/measurement-units'
    },
    voyager: {
      title: 'NASA — 보이저 1호',
      detail: '태양 기준 속도 약 17.0km/s(2024년 8월 NASA 발표 값). 1977년에 떠나 지금은 성간 공간을 날고 있습니다.',
      url: 'https://science.nasa.gov/mission/voyager/voyager-1/'
    },
    sun: {
      title: '국제천문연맹(IAU) 2015 결의 B3 — 태양 광도 기준값',
      detail: '태양 광도 3.828×10²⁶W를 E=mc²로 나누면 초당 약 42.6억 kg(426만 톤)의 질량이 빛으로 바뀝니다.',
      url: 'https://www.iau.org/static/resolutions/IAU2015_English.pdf'
    }
  };

  const GROUPS = [
    { id: 'body', title: '내 몸', lead: '가만히 화면만 보고 있어도 몸은 쉬지 않아요.', accent: '#ff7a59' },
    { id: 'korea', title: '한국', lead: '평균으로 치면 지금쯤 한국에서는…', accent: '#fbbf24' },
    { id: 'earth', title: '지구', lead: '같은 시간, 지구 전체에서는…', accent: '#2dd4bf' },
    { id: 'space', title: '우주', lead: '그리고 당신을 태운 지구와 그 너머는…', accent: '#a78bfa' }
  ];

  let bpm = 70;

  /* kind: count | won | km | ton */
  const METRICS = [
    { id: 'heart', group: 'body', name: '내 심장이 뛴 횟수', unit: '번', rate: () => bpm / 60, kind: 'count', src: 'vitals', note: '분당 박동 수를 바꾸면 바로 다시 계산해요.', bpmControl: true },
    { id: 'breath', group: 'body', name: '내가 쉰 숨', unit: '번', rate: () => 15 / 60, kind: 'count', src: 'vitals', note: '어른이 편히 쉴 때 분당 12~18번, 그 가운데인 15번으로 계산했어요.' },
    { id: 'cells', group: 'body', name: '새로 만들어진 내 세포', unit: '개', rate: () => 330e9 / DAY, kind: 'count', src: 'cells', note: '그중 약 90%는 적혈구 같은 혈액세포예요.' },

    { id: 'krBirth', group: 'korea', name: '한국에서 태어난 아기', unit: '명', rate: () => 254341 / YEAR, kind: 'count', src: 'krBirth', slow: true, note: '2025년 25만 4,341명. 평균 약 2분 4초마다 한 명.' },
    { id: 'krMarriage', group: 'korea', name: '한국에서 결혼한 부부', unit: '쌍', rate: () => 240300 / YEAR, kind: 'count', src: 'krMarriage', slow: true, note: '2025년 혼인 24만 300건. 7년 만에 가장 많았어요.' },
    { id: 'krDeath', group: 'korea', name: '한국에서 세상을 떠난 사람', unit: '명', rate: () => 362968 / YEAR, kind: 'count', src: 'krDeath', slow: true, note: '2025년 36만 2,968명. 태어나는 아기보다 많아요.' },
    { id: 'ramen', group: 'korea', name: '한국에서 먹은 라면', unit: '개', rate: () => 4098e6 / YEAR, kind: 'count', src: 'ramen', note: '2024년 약 41억 개. 한 사람이 1년에 79개꼴이에요.' },
    { id: 'budget', group: 'korea', name: '나라가 쓴 돈', unit: '', rate: () => 727.9e12 / YEAR, kind: 'won', src: 'budget', note: '2026년 정부 예산 727.9조 원을 1년 평균으로 나눈 값. 초당 약 2,308만 원.' },
    { id: 'gdp', group: 'korea', name: '한국 경제가 만든 가치', unit: '', rate: () => 2676.7e12 / YEAR, kind: 'won', src: 'gdp', note: '2025년 명목 GDP 기준. 초당 약 8,488만 원.' },

    { id: 'wBirth', group: 'earth', name: '세계에서 태어난 아기', unit: '명', rate: () => 132503470 / YEAR, kind: 'count', src: 'wpp', note: '초당 약 4.2명. 유엔의 2026년 추계값이에요.' },
    { id: 'wDeath', group: 'earth', name: '세계에서 세상을 떠난 사람', unit: '명', rate: () => 63637310 / YEAR, kind: 'count', src: 'wpp', note: '초당 약 2명. 그래서 세계 인구는 아직 늘고 있어요.' },
    { id: 'lightning', group: 'earth', name: '지구에 친 번개', unit: '번', rate: () => 44, kind: 'count', src: 'lightning', note: '위성 관측 평균 초당 44번. 구름 속 번개까지 포함해요.' },
    { id: 'co2', group: 'earth', name: '화석연료로 나온 이산화탄소', unit: '톤', rate: () => 38.1e9 / YEAR, kind: 'count', src: 'co2', note: '2025년 전망 381억 톤. 초당 약 1,208톤.' },
    { id: 'forest', group: 'earth', name: '사라진 열대 원시림', unit: '축구장', rate: () => 4.3e6 / PITCH_HA / YEAR, kind: 'count', decimals: 2, src: 'forest', note: '2025년 430만 ha. 1분마다 축구장 11개 넓이.' },
    { id: 'google', group: 'earth', name: '구글 검색', unit: '회 이상', rate: () => 5e12 / YEAR, kind: 'count', src: 'google', note: '구글이 밝힌 "1년 5조 회 이상"으로 계산한 최솟값.' },

    { id: 'orbit', group: 'space', name: '지구가 태양 둘레를 달린 거리', unit: 'km', rate: () => 29.78, kind: 'km', src: 'earth', note: '초속 29.78km. 의자에 앉아 있어도 당신은 이만큼 이동했어요.', compare: 'earth' },
    { id: 'spin', group: 'space', name: '서울이 자전으로 돈 거리', unit: 'km', rate: () => SEOUL_SPEED, kind: 'km', decimals: 1, src: 'earth', note: `서울은 초속 약 ${(SEOUL_SPEED * 1000).toFixed(0)}m로 동쪽을 향해 돌고 있어요.` },
    { id: 'galaxy', group: 'space', name: '태양계가 은하를 돈 거리', unit: 'km', rate: () => 236, kind: 'km', src: 'galaxy', note: '초속 약 236km(추정). 은하를 한 바퀴 도는 데 2억 년이 넘게 걸려요.' },
    { id: 'voyager', group: 'space', name: '보이저 1호가 더 멀어진 거리', unit: 'km', rate: () => 17.0, kind: 'km', src: 'voyager', note: '1977년에 떠난 탐사선. 태양 기준 초속 약 17km로 성간 공간을 날아가요.' },
    { id: 'light', group: 'space', name: '빛이 날아간 거리', unit: 'km', rate: () => 299792.458, kind: 'km', src: 'light', note: '1초면 달까지 거리의 약 78%를 가요.', compare: 'moon' },
    { id: 'sun', group: 'space', name: '태양이 빛으로 바꾼 질량', unit: '톤', rate: () => 3.828e26 / (299792458 ** 2) / 1000, kind: 'count', src: 'sun', note: '초당 약 426만 톤. 그래도 태양은 수십억 년을 더 빛나요.' }
  ];

  /* ---------- formatting ---------- */
  const NF = {}; // 숫자 모양틀은 만드는 데 오래 걸려 자릿수마다 하나만 둔다
  const nf = (n, d = 0) => (NF[d] ||= new Intl.NumberFormat('ko-KR', { minimumFractionDigits: d, maximumFractionDigits: d })).format(n);

  /** 큰 수: 1억 미만은 그대로, 그 이상은 억/조 단위 소수 4자리로 (계속 움직이도록) */
  function fmtNum(v, decimals = 0) {
    if (v >= 1e12) return `${nf(v / 1e12, 4)}조`;
    if (v >= 1e8) return `${nf(v / 1e8, 4)}억`;
    if (decimals && v < 1000) return nf(v, decimals);
    return nf(Math.floor(v));
  }

  function fmtWon(v) {
    if (v >= 1e12) return `${nf(v / 1e12, 4)}조 원`;
    if (v >= 1e8) return `${nf(v / 1e8, 4)}억 원`;
    return `${nf(Math.floor(v))}원`;
  }

  function fmtRate(r, unit, kind) {
    const per = (x) => (Number.isInteger(x) || x >= 100 ? nf(Math.round(x)) : x >= 10 ? nf(x, 1) : nf(x, x >= 1 ? 2 : 3));
    if (kind === 'won') return `초당 ${fmtWon(r)}`;
    if (kind === 'km') return r < 1 ? `초당 약 ${nf(Math.round(r * 1000))}m` : `초당 ${per(r)}km`;
    if (unit === '번' && r < 5) return `분당 ${nf(r * 60)}번`;
    if (r < 1) {
      const every = 1 / r;
      const m = Math.floor(every / 60);
      const s = Math.round(every % 60);
      const unitWord = unit === '쌍' ? '쌍' : unit === '축구장' ? '개' : '명';
      if (unit === '축구장') return `약 ${nf(every, 1)}초마다 축구장 1개`;
      return `약 ${m ? `${m}분 ` : ''}${s}초마다 1${unitWord}`;
    }
    return `초당 ${per(r)}${unit === '회 이상' ? '회 이상' : unit}`;
  }

  function fmtDuration(sec, precise = true) {
    if (sec >= YEAR) return `${nf(sec / YEAR, 2)}년`;
    if (sec >= DAY) {
      const d = Math.floor(sec / DAY);
      const h = Math.floor((sec % DAY) / 3600);
      return `${d}일 ${h}시간`;
    }
    if (sec >= 3600) {
      const h = Math.floor(sec / 3600);
      const m = Math.floor((sec % 3600) / 60);
      const s = Math.floor(sec % 60);
      return `${h}시간 ${m}분${precise ? ` ${s}초` : ''}`;
    }
    if (sec >= 60) {
      const m = Math.floor(sec / 60);
      const s = sec % 60;
      return precise ? `${m}분 ${nf(Math.floor(s * 10) / 10, 1)}초` : `${m}분 ${Math.floor(s)}초`;
    }
    return precise ? `${nf(Math.floor(sec * 10) / 10, 1)}초` : `${Math.floor(sec)}초`;
  }

  function fmtClock(sec) {
    const h = Math.floor(sec / 3600);
    const m = Math.floor((sec % 3600) / 60);
    const s = Math.floor(sec % 60);
    const mm = String(m).padStart(2, '0');
    const ss = String(s).padStart(2, '0');
    return h ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
  }

  function valueText(m, v) {
    if (m.kind === 'won') return fmtWon(v);
    return fmtNum(v, m.decimals || 0);
  }

  function compareText(m, v) {
    if (m.compare === 'earth') return `지구 둘레 ${nf(v / EARTH_CIRCUMFERENCE, 2)}바퀴`;
    if (m.compare === 'moon') return `달까지 ${nf(v / MOON_DISTANCE, 1)}번 거리`;
    return '';
  }

  /* ---------- DOM build ---------- */
  const $ = (id) => document.getElementById(id);
  const groupsEl = $('groups');
  const heroTimer = $('hero-timer');
  const heroLead = $('hero-lead');
  const hudClock = $('hud-clock');
  const liveDot = $('live-dot');
  const pauseBtn = $('btn-pause');
  const logList = $('log-list');
  const shareMsg = $('share-msg');
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  const shortSrc = (key) => SOURCES[key].title.split(' — ')[0].replace(/\s*\(.*?\)\s*/g, ' ').trim();

  groupsEl.innerHTML = GROUPS.map((g) => `
    <section class="group" data-group="${g.id}" aria-labelledby="g-${g.id}" style="--c-accent:${g.accent}">
      <header class="group__head">
        <h2 class="group__title" id="g-${g.id}">${g.title}</h2>
        <p class="group__lead">${g.lead}</p>
      </header>
      <div class="grid">
        ${METRICS.filter((m) => m.group === g.id).map((m) => `
          <article class="m-card" data-id="${m.id}">
            <h3 class="m-card__name">${m.name}</h3>
            <p class="m-card__val mono"><span data-val>0</span><span class="m-card__unit">${m.unit}</span></p>
            <p class="m-card__rate mono" data-rate>${fmtRate(m.rate(), m.unit, m.kind)}</p>
            ${m.compare ? '<p class="m-card__cmp mono" data-cmp></p>' : ''}
            ${m.bpmControl ? `
              <div class="bpm" role="group" aria-label="내 심박수">
                <button class="bpm__btn" type="button" data-bpm="-5" aria-label="분당 5회 줄이기">−</button>
                <span class="bpm__val mono" data-bpm-val aria-live="polite">분당 ${bpm}회</span>
                <button class="bpm__btn" type="button" data-bpm="5" aria-label="분당 5회 늘리기">+</button>
              </div>` : ''}
            <p class="m-card__note">${m.note}</p>
            ${m.slow ? '<div class="m-card__bar" aria-hidden="true"><div class="m-card__bar-fill" data-bar></div></div><p class="m-card__next mono" data-next></p>' : ''}
            <a class="m-card__src" href="#src-${m.src}" data-src="${m.src}">출처: ${shortSrc(m.src)}</a>
          </article>`).join('')}
      </div>
    </section>`).join('');

  $('sources-list').innerHTML = Object.entries(SOURCES).map(([key, s]) => `
    <li id="src-${key}"><a href="${s.url}" target="_blank" rel="noopener noreferrer">${s.title}</a><span>${s.detail}</span></li>`).join('');

  const refs = {};
  METRICS.forEach((m) => {
    const card = groupsEl.querySelector(`.m-card[data-id="${m.id}"]`);
    refs[m.id] = {
      card,
      val: card.querySelector('[data-val]'),
      rate: card.querySelector('[data-rate]'),
      cmp: card.querySelector('[data-cmp]'),
      bar: card.querySelector('[data-bar]'),
      next: card.querySelector('[data-next]'),
      lastInt: 0,
      lastText: ''
    };
  });

  /* ---------- time model (timestamps, so hidden tabs keep counting) ---------- */
  const now = () => Date.now();
  let startAt = now();
  let pausedAt = 0; // timestamp when paused, 0 if running
  let pausedTotal = 0;
  let offsetSec = 0;

  function elapsed() {
    const t = pausedAt || now();
    return Math.max(0, (t - startAt - pausedTotal) / 1000);
  }

  /* ---------- render ---------- */
  function render() {
    const real = elapsed();
    const total = real + offsetSec;
    heroTimer.textContent = fmtDuration(total);
    heroLead.textContent = offsetSec ? `여기서 ${offsetSec === 3600 ? '1시간' : offsetSec === DAY ? '하루' : '1년'} 더 머문다면, 모두 합쳐` : '당신이 이 페이지에 머문 지';
    hudClock.textContent = fmtClock(real);

    for (const m of METRICS) {
      const r = m.rate();
      const v = total * r;
      const ref = refs[m.id];
      const text = valueText(m, v);
      if (text !== ref.lastText) {
        ref.val.textContent = text;
        ref.lastText = text;
      }
      if (m.slow) {
        const whole = Math.floor(v);
        const frac = v - whole;
        ref.bar.style.transform = `scaleX(${frac})`;
        const left = (1 - frac) / r;
        ref.next.textContent = `다음 ${m.unit === '쌍' ? '1쌍' : '1명'}까지 약 ${fmtDuration(left, false)}`;
        if (whole > ref.lastInt && !reduceMotion.matches) {
          ref.card.classList.remove('is-pop');
          void ref.card.offsetWidth;
          ref.card.classList.add('is-pop');
        }
        ref.lastInt = whole;
      }
      if (ref.cmp) ref.cmp.textContent = `= ${compareText(m, v)}`;
    }
  }

  /* reduced motion → 4번/초, 그 외 → 20번/초 (숫자는 이보다 빨라도 읽히지 않고 배터리만 쓴다) */
  let lastPaint = 0;
  function frame(ts) {
    if (ts - lastPaint > (reduceMotion.matches ? 250 : 48)) {
      render();
      lastPaint = ts;
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  /* ---------- moments log + toasts ---------- */
  const toast = (msg) => window.WonderLab?.toast?.(msg, 3600);
  const rate = (id) => METRICS.find((m) => m.id === id).rate();
  let shownBirths = 0;
  const timeMarks = [
    { at: 60, msg: (t) => `1분 동안 지구는 태양 둘레를 ${nf(t * rate('orbit'))}km 달렸어요.` },
    { at: 300, msg: (t) => `5분째예요. 지구에 번개가 약 ${nf(t * 44)}번 쳤어요.` },
    { at: 600, msg: (t) => `10분 동안 세계에서 아기 약 ${nf(t * rate('wBirth'))}명이 태어났어요.` },
    { at: 1800, msg: (t) => `30분 동안 당신의 심장은 약 ${nf(t * rate('heart'))}번 뛰었어요.` },
    { at: 3600, msg: (t) => `1시간! 그동안 한국 정부는 평균 약 ${nf(Math.round(t * rate('budget') / 1e8))}억 원을 썼어요.` },
    { at: 10800, msg: (t) => `3시간째 함께하고 있어요. 그동안 빛은 달까지 거리를 약 ${nf(t * rate('light') / MOON_DISTANCE)}번 오갈 만큼 날아갔어요.` }
  ];
  let markIndex = 0;
  let awaySince = 0;

  function addLog(sec, text) {
    const empty = logList.querySelector('.log__empty');
    if (empty) empty.remove();
    const li = document.createElement('li');
    li.dataset.sec = String(sec);
    li.innerHTML = `<span class="log__time mono">${fmtClock(sec)}</span><span class="log__text"></span>`;
    li.querySelector('.log__text').textContent = text;
    // newest first, kept in time order even when catching up after a hidden tab
    const after = [...logList.children].find((el) => Number(el.dataset.sec) < sec);
    logList.insertBefore(li, after || null);
    while (logList.children.length > 30) logList.lastElementChild.remove();
  }

  let quiet = false;
  function announce(sec, text) {
    addLog(sec, text);
    if (!quiet && document.visibilityState === 'visible') toast(text);
  }

  function checkMoments() {
    const t = elapsed();
    const births = Math.floor(t * rate('krBirth'));
    while (shownBirths < births) {
      shownBirths += 1;
      const at = shownBirths / rate('krBirth');
      announce(at, shownBirths === 1
        ? '평균으로 치면 방금 한국 어딘가에서 아기 한 명이 태어났어요.'
        : `지금까지 한국에서 아기 ${shownBirths}명이 태어났어요.`);
    }
    while (markIndex < timeMarks.length && t >= timeMarks[markIndex].at) {
      const mark = timeMarks[markIndex];
      announce(mark.at, mark.msg(mark.at));
      markIndex += 1;
    }
  }
  setInterval(checkMoments, 1000);

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') {
      awaySince = elapsed();
      saveStay();
    } else {
      quiet = true;
      checkMoments();
      quiet = false;
      const away = elapsed() - awaySince;
      if (!pausedAt && away >= 5) {
        toast(`자리를 비운 ${fmtDuration(away, false)} 동안에도 계속 셌어요. 그사이 지구에 번개가 약 ${nf(away * 44)}번 쳤어요.`);
      }
    }
  });

  /* ---------- controls ---------- */
  document.querySelectorAll('.c-pill').forEach((pill) => {
    pill.addEventListener('click', () => {
      const g = pill.dataset.group;
      document.querySelectorAll('.c-pill').forEach((p) => p.setAttribute('aria-pressed', String(p === pill)));
      groupsEl.querySelectorAll('.group').forEach((sec) => { sec.hidden = g !== 'all' && sec.dataset.group !== g; });
    });
  });

  document.querySelectorAll('.j-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      offsetSec = Number(btn.dataset.offset);
      document.querySelectorAll('.j-btn').forEach((b) => {
        b.classList.toggle('is-active', b === btn);
        b.setAttribute('aria-pressed', String(b === btn));
      });
      document.body.classList.toggle('is-preview', offsetSec > 0);
      render();
    });
  });

  pauseBtn.addEventListener('click', () => {
    if (pausedAt) {
      pausedTotal += now() - pausedAt;
      pausedAt = 0;
    } else {
      pausedAt = now();
    }
    const paused = Boolean(pausedAt);
    pauseBtn.setAttribute('aria-pressed', String(paused));
    pauseBtn.textContent = paused ? '다시 재기' : '멈춤';
    liveDot.classList.toggle('is-paused', paused);
  });

  $('btn-reset').addEventListener('click', () => {
    saveStay();
    startAt = now();
    pausedTotal = 0;
    if (pausedAt) pausedAt = startAt;
    shownBirths = 0;
    markIndex = 0;
    METRICS.forEach((m) => { refs[m.id].lastInt = 0; });
    logList.innerHTML = '<li class="log__empty">다시 처음부터 셉니다.</li>';
    render();
  });

  groupsEl.addEventListener('click', (e) => {
    const b = e.target.closest('[data-bpm]');
    if (b) {
      bpm = Math.max(40, Math.min(180, bpm + Number(b.dataset.bpm)));
      const card = refs.heart.card;
      card.querySelector('[data-bpm-val]').textContent = `분당 ${bpm}회`;
      refs.heart.rate.textContent = fmtRate(bpm / 60, '번', 'count');
      render();
      return;
    }
    const link = e.target.closest('[data-src]');
    if (link) {
      e.preventDefault();
      const box = $('sources');
      box.open = true;
      const li = $(`src-${link.dataset.src}`);
      li.scrollIntoView({ behavior: reduceMotion.matches ? 'auto' : 'smooth', block: 'center' });
      li.classList.remove('is-flash');
      void li.offsetWidth;
      li.classList.add('is-flash');
    }
  });

  /* ---------- share & record ---------- */
  function saveStay() {
    const sec = Math.round(elapsed());
    if (sec >= 5) window.WonderLab?.record({ sec }, (best, cur) => cur.sec > best.sec);
  }
  window.addEventListener('pagehide', saveStay);

  $('btn-share').addEventListener('click', async () => {
    const t = elapsed();
    const v = (id) => t * rate(id);
    const text = [
      `[이 페이지에 ${fmtDuration(t, false)} 머무는 동안]`,
      `내 심장: 약 ${nf(v('heart'))}번 뛰었고`,
      `한국: 아기 약 ${nf(v('krBirth'), 1)}명이 태어나고, 라면 약 ${nf(v('ramen'))}개를 먹었고`,
      `지구: 번개가 약 ${nf(v('lightning'))}번 쳤고, 세계에서 아기 약 ${nf(v('wBirth'))}명이 태어났고`,
      `우주: 지구는 태양 둘레를 ${nf(v('orbit'))}km 달렸어요.`,
      '(공식 연간 통계를 초 단위 평균으로 나눈 값)'
    ].join('\n');
    saveStay();
    const res = await window.WonderLab.share({ title: '당신이 이 페이지에 있는 동안', text, url: new URL('./', window.location.href).href });
    shareMsg.textContent = res === 'copied' ? '결과와 링크를 복사했어요.' : res === 'shared' ? '공유했어요.' : shareMsg.textContent;
  });

  render();
})();
