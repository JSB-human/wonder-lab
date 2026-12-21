(() => {
  const METRICS = [
    // 대한민국 (Korea)
    { id: 'kr_ramen', cat: 'korea', catKo: '대한민국', accent: '#ff5a36', name: '한국에서 소비된 라면', rate: 126.8, unit: '봉지', note: '연간 약 40억 개 소비 기준, 눈 깜짝할 새 100봉지가 끓여집니다.' },
    { id: 'kr_coffee', cat: 'korea', catKo: '대한민국', accent: '#ff5a36', name: '한국에서 팔린 커피', rate: 18.5, unit: '잔', note: '성인 1인당 연간 약 405잔을 마시는 커피 강국의 속도입니다.' },
    { id: 'kr_delivery', cat: 'korea', catKo: '대한민국', accent: '#ff5a36', name: '한국 배달 주문 건수', rate: 14.2, unit: '건', note: '전국 어디선가 1초마다 14개의 배달 라이더가 출발하고 있습니다.' },
    { id: 'kr_subway', cat: 'korea', catKo: '대한민국', accent: '#ff5a36', name: '수도권 지하철 탑승객', rate: 112.0, unit: '명', note: '하루 약 960만 건의 개찰구 태그가 실시간으로 찍힙니다.' },

    // 지구·자연 (Earth & Nature)
    { id: 'births', cat: 'earth', catKo: '지구·자연', accent: '#2dd4bf', name: '지구에서 태어난 아기', rate: 4.3, unit: '명', note: '전 세계에서 매초 약 4명의 새 생명이 첫 울음을 터뜨립니다.' },
    { id: 'lightning', cat: 'earth', catKo: '지구·자연', accent: '#2dd4bf', name: '지구에 떨어진 번개', rate: 100.0, unit: '번', note: '지금 이 순간에도 지구 대기 어딘가에서 초당 100번 번개가 칩니다.' },
    { id: 'rain', cat: 'earth', catKo: '지구·자연', accent: '#2dd4bf', name: '지구에 내린 빗물', rate: 16000000, unit: '톤', note: '매초 올림픽 규격 수영장 6,400개 분량의 비가 내리고 증발합니다.' },
    { id: 'global_coffee', cat: 'earth', catKo: '지구·자연', accent: '#2dd4bf', name: '전 세계 커피 소비량', rate: 26000, unit: '잔', note: '전 세계인이 하루 약 22억 5,000만 잔의 커피를 마십니다.' },
    { id: 'forest', cat: 'earth', catKo: '지구·자연', accent: '#2dd4bf', name: '사라진 열대우림', rate: 0.38, unit: '축구장', decimals: 1, note: '약 2.6초마다 국제 축구장 1개 크기의 숲이 사라지고 있습니다.' },

    // 인체·우주 (Body & Cosmos)
    { id: 'heart', cat: 'cosmos', catKo: '인체·우주', accent: '#fbbf24', name: '당신의 심장 박동', rate: 1.2, unit: '회', note: '안정시 72 BPM 기준, 쉬지 않고 온몸으로 혈액을 보냅니다.' },
    { id: 'rbc', cat: 'cosmos', catKo: '인체·우주', accent: '#fbbf24', name: '몸속 새 적혈구 생성', rate: 2000000, unit: '개', note: '당신의 골수에서는 매초 200만 개의 새로운 적혈구가 태어납니다.' },
    { id: 'earth_orbit', cat: 'cosmos', catKo: '인체·우주', accent: '#fbbf24', name: '지구의 태양 공전 거리', rate: 29.78, unit: 'km', decimals: 1, note: '가만히 앉아 있어도 초속 29.8km로 우주를 질주 중입니다.' },
    { id: 'solar_orbit', cat: 'cosmos', catKo: '인체·우주', accent: '#fbbf24', name: '태양계의 은하 이동 거리', rate: 230.0, unit: 'km', note: '태양계 전체가 우리 은하 중심을 향해 초속 230km로 날아갑니다.' },
    { id: 'light', cat: 'cosmos', catKo: '인체·우주', accent: '#fbbf24', name: '빛이 날아간 거리', rate: 299792, unit: 'km', note: '1초면 지구 둘레를 일곱 바퀴 반 돌고도 남는 우주 최고 속도.' },

    // 디지털 (Digital World)
    { id: 'google', cat: 'digital', catKo: '디지털', accent: '#38bdf8', name: '전 세계 구글 검색', rate: 99000, unit: '회', note: '인류의 궁금증이 매초 약 10만 건씩 검색창에 입력됩니다.' },
    { id: 'youtube', cat: 'digital', catKo: '디지털', accent: '#38bdf8', name: '유튜브 신규 업로드 영상', rate: 8.33, unit: '시간', decimals: 1, note: '1분마다 500시간 분량의 새 영상이 올라와 평생 다 못 봅니다.' },
    { id: 'email', cat: 'digital', catKo: '디지털', accent: '#38bdf8', name: '전 세계 발송 이메일', rate: 3800000, unit: '통', note: '업무 메일부터 스팸까지 초당 380만 통이 서버를 오갑니다.' },
    { id: 'msg', cat: 'digital', catKo: '디지털', accent: '#38bdf8', name: '전 세계 메신저 전송', rate: 1150000, unit: '건', note: '카카오톡·왓츠앱 등으로 매초 115만 건의 대화가 오갑니다.' }
  ];

  const gridEl = document.getElementById('counter-grid');
  const heroTitle = document.getElementById('hero-title');
  const hudClock = document.getElementById('hud-clock');
  const liveDot = document.getElementById('live-dot');
  const pauseBtn = document.getElementById('btn-pause');
  const resetBtn = document.getElementById('btn-reset');
  const shareBtn = document.getElementById('btn-share');
  const shareMsg = document.getElementById('share-msg');

  let elapsedSec = 0;
  let offsetSec = 0;
  let paused = false;
  let lastTs = 0;

  /* Build 18 Cards */
  const cardRefs = {};
  METRICS.forEach((m) => {
    const el = document.createElement('article');
    el.className = 'm-card';
    el.dataset.cat = m.cat;
    el.style.setProperty('--c-accent', m.accent);
    const rateLabel = m.rate >= 10000 ? `${Math.round(m.rate).toLocaleString('ko-KR')}/초` : `${m.rate}/초`;
    el.innerHTML = `
      <div class="m-card__top">
        <span class="m-card__cat">${m.catKo}</span>
        <span class="mono m-card__rate">${rateLabel}</span>
      </div>
      <div class="m-card__val mono"><span data-val="${m.id}">0</span><span class="m-card__unit">${m.unit}</span></div>
      <h2 class="m-card__name">${m.name}</h2>
      <p class="m-card__note">${m.note}</p>
      <div class="m-card__bar"><div class="m-card__bar-fill" data-bar="${m.id}"></div></div>
    `;
    gridEl.appendChild(el);
    cardRefs[m.id] = {
      card: el,
      valEl: el.querySelector(`[data-val="${m.id}"]`),
      barEl: el.querySelector(`[data-bar="${m.id}"]`)
    };
  });

  function formatDuration(sec) {
    if (sec >= 31536000) return `${(sec / 31536000).toFixed(2)}년`;
    if (sec >= 86400) return `${(sec / 86400).toFixed(1)}일`;
    if (sec >= 3600) return `${(sec / 3600).toFixed(1)}시간`;
    if (sec >= 60) {
      const m = Math.floor(sec / 60);
      const s = (sec % 60).toFixed(1);
      return `${m}분 ${s}초`;
    }
    return `${sec.toFixed(1)}초`;
  }

  function formatHudClock(sec) {
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    const t = Math.floor((sec % 1) * 10);
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${t}`;
  }

  function formatBig(val, decimals = 0) {
    if (val >= 1_000_000_000_000) return `${(val / 1_000_000_000_000).toFixed(2)}조`;
    if (val >= 100_000_000) return `${(val / 100_000_000).toFixed(2)}억`;
    if (decimals > 0 && val < 10000) return val.toLocaleString('ko-KR', { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
    return Math.floor(val).toLocaleString('ko-KR');
  }

  /* Controls */
  document.querySelectorAll('.c-pill').forEach((pill) => {
    pill.addEventListener('click', () => {
      const cat = pill.dataset.cat;
      document.querySelectorAll('.c-pill').forEach((p) => p.setAttribute('aria-selected', String(p === pill)));
      METRICS.forEach((m) => {
        cardRefs[m.id].card.hidden = cat !== 'all' && m.cat !== cat;
      });
    });
  });

  document.querySelectorAll('.j-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      offsetSec = Number(btn.dataset.offset);
      document.querySelectorAll('.j-btn').forEach((b) => b.classList.toggle('is-active', b === btn));
    });
  });

  pauseBtn.addEventListener('click', () => {
    paused = !paused;
    pauseBtn.setAttribute('aria-pressed', String(paused));
    pauseBtn.textContent = paused ? '재개' : '일시정지';
    liveDot.classList.toggle('is-paused', paused);
  });

  resetBtn.addEventListener('click', () => {
    elapsedSec = 0;
    offsetSec = 0;
    document.querySelectorAll('.j-btn').forEach((b) => b.classList.toggle('is-active', b.dataset.offset === '0'));
  });

  shareBtn.addEventListener('click', async () => {
    const total = elapsedSec + offsetSec;
    const summary = [
      `[당신이 이 페이지를 연 ${formatDuration(total)} 동안]`,
      `- 내 심장 박동: ${formatBig(total * 1.2)}회`,
      `- 한국 라면 소비: ${formatBig(total * 126.8)}봉지`,
      `- 한국 커피 판매: ${formatBig(total * 18.5)}잔`,
      `- 지구 태양 공전: ${formatBig(total * 29.78, 1)} km`,
      `- 지구 번개: ${formatBig(total * 100)}번`
    ].join('\n');
    const res = await window.WonderLab.share({ title: '당신이 이 페이지를 연 동안', text: summary, url: new URL('./', window.location.href).href });
    shareMsg.textContent = res === 'copied' ? '리포트와 링크를 복사했어요.' : '';
  });

  /* Personal record: longest stay (saved on leave) */
  const saveStay = () => {
    if (elapsedSec >= 5) window.WonderLab?.record({ sec: Math.round(elapsedSec) }, (best, cur) => cur.sec > best.sec);
  };
  window.addEventListener('pagehide', saveStay);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') saveStay(); });

  /* 60fps Update Loop */
  function tick(ts) {
    if (!lastTs) lastTs = ts;
    const dt = Math.min((ts - lastTs) / 1000, 0.1);
    lastTs = ts;

    if (!paused) {
      elapsedSec += dt;
    }

    const total = elapsedSec + offsetSec;
    heroTitle.textContent = formatDuration(total);
    hudClock.textContent = offsetSec > 0 ? formatDuration(total) : formatHudClock(elapsedSec);

    METRICS.forEach((m) => {
      const v = total * m.rate;
      const ref = cardRefs[m.id];
      ref.valEl.textContent = formatBig(v, m.decimals || 0);
      // Fractional progress toward next unit or smooth cyclic pulse
      const frac = m.rate < 5 ? (v % 1) : ((elapsedSec * 0.8 + (m.rate % 1)) % 1);
      ref.barEl.style.transform = `scaleX(${Math.max(0.05, frac)})`;
    });

    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
})();
