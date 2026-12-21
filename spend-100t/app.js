(() => {
  const START_WEALTH = 100_000_000_000_000; // 100조 원
  const INTEREST_PER_SEC = Math.round((START_WEALTH * 0.05) / (365 * 24 * 3600)); // ~158,548,960원/초

  /* Custom geometric SVG artwork per category/item */
  const ART = {
    kimbap: `<svg viewBox="0 0 64 64"><polygon points="32,8 56,52 8,52" fill="#18221e"/><polygon points="32,15 48,47 16,47" fill="#f8fafc"/><rect x="26" y="34" width="12" height="10" rx="2" fill="#dc2626"/></svg>`,
    coffee: `<svg viewBox="0 0 64 64"><path d="M18 18h28l-3 36H21z" fill="#0f766e"/><rect x="15" y="13" width="34" height="6" rx="3" fill="#18221e"/><circle cx="32" cy="36" r="8" fill="#fdf6e3"/></svg>`,
    chicken: `<svg viewBox="0 0 64 64"><circle cx="28" cy="30" r="16" fill="#d97706"/><circle cx="36" cy="24" r="10" fill="#f59e0b"/><rect x="38" y="38" width="14" height="6" rx="3" transform="rotate(35 38 38)" fill="#fef3c7" stroke="#b45309" stroke-width="2"/></svg>`,
    sushi: `<svg viewBox="0 0 64 64"><rect x="10" y="32" width="44" height="14" rx="7" fill="#f8fafc" stroke="#cbd5e1" stroke-width="2"/><path d="M12 32c4-12 36-12 40 0z" fill="#ef4444"/><rect x="28" y="21" width="8" height="26" fill="#18221e"/></svg>`,
    whisky: `<svg viewBox="0 0 64 64"><rect x="26" y="8" width="12" height="12" rx="2" fill="#18221e"/><path d="M22 20h20l4 8v26a4 4 0 0 1-4 4H22a4 4 0 0 1-4-4V28z" fill="#b45309"/><rect x="22" y="34" width="20" height="14" fill="#fef3c7"/></svg>`,
    phone: `<svg viewBox="0 0 64 64"><rect x="19" y="8" width="26" height="48" rx="5" fill="#1e293b"/><rect x="22" y="12" width="20" height="38" rx="2" fill="#38bdf8"/><circle cx="32" cy="53" r="1.8" fill="#94a3b8"/></svg>`,
    laptop: `<svg viewBox="0 0 64 64"><rect x="12" y="14" width="40" height="28" rx="3" fill="#1e293b"/><rect x="15" y="17" width="34" height="22" fill="#0f766e"/><path d="M6 44h52l-4 6H10z" fill="#94a3b8"/></svg>`,
    bag: `<svg viewBox="0 0 64 64"><path d="M22 24v-6a10 10 0 0 1 20 0v6" fill="none" stroke="#92400e" stroke-width="4"/><rect x="12" y="24" width="40" height="30" rx="4" fill="#c2410c"/><rect x="28" y="34" width="8" height="8" rx="2" fill="#facc15"/></svg>`,
    watch: `<svg viewBox="0 0 64 64"><rect x="24" y="6" width="16" height="52" rx="3" fill="#94a3b8"/><circle cx="32" cy="32" r="16" fill="#d4a644" stroke="#18221e" stroke-width="2"/><circle cx="32" cy="32" r="11" fill="#0c1f1a"/><path d="M32 32V24M32 32l6 3" stroke="#facc15" stroke-width="2.5" stroke-linecap="round"/></svg>`,
    car: `<svg viewBox="0 0 64 64"><path d="M10 38l6-12h28l10 12v10H10z" fill="#dc2626"/><path d="M20 29h18l5 7H17z" fill="#e2e8f0"/><circle cx="20" cy="48" r="6" fill="#18221e"/><circle cx="46" cy="48" r="6" fill="#18221e"/></svg>`,
    jet: `<svg viewBox="0 0 64 64"><path d="M8 36l48-16-24 22 4 12-8-10-12 4z" fill="#0f766e"/><path d="M32 42l12-10-20 4z" fill="#d4a644"/></svg>`,
    yacht: `<svg viewBox="0 0 64 64"><path d="M8 40h48l-8 12H16z" fill="#1e293b"/><path d="M18 40l6-14h22l4 14z" fill="#f8fafc" stroke="#1e293b" stroke-width="2"/><rect x="28" y="18" width="10" height="8" fill="#d4a644"/></svg>`,
    house: `<svg viewBox="0 0 64 64"><polygon points="32,10 56,30 8,30" fill="#0f766e"/><rect x="14" y="30" width="36" height="24" fill="#f8fafc" stroke="#18221e" stroke-width="2"/><rect x="27" y="38" width="10" height="16" fill="#d4a644"/></svg>`,
    building: `<svg viewBox="0 0 64 64"><rect x="16" y="10" width="32" height="44" rx="2" fill="#1e293b"/><rect x="22" y="16" width="6" height="6" fill="#facc15"/><rect x="36" y="16" width="6" height="6" fill="#facc15"/><rect x="22" y="28" width="6" height="6" fill="#38bdf8"/><rect x="36" y="28" width="6" height="6" fill="#38bdf8"/><rect x="22" y="40" width="6" height="6" fill="#facc15"/><rect x="36" y="40" width="6" height="6" fill="#38bdf8"/></svg>`,
    tower: `<svg viewBox="0 0 64 64"><polygon points="32,4 42,56 22,56" fill="#0f766e"/><line x1="32" y1="6" x2="32" y2="56" stroke="#d4a644" stroke-width="2"/><line x1="26" y1="32" x2="38" y2="32" stroke="#f8fafc" stroke-width="2"/></svg>`,
    stadium: `<svg viewBox="0 0 64 64"><ellipse cx="32" cy="36" rx="24" ry="14" fill="#16a34a" stroke="#18221e" stroke-width="3"/><ellipse cx="32" cy="36" rx="14" ry="7" fill="none" stroke="#ffffff" stroke-width="2"/><circle cx="32" cy="36" r="3" fill="#ffffff"/></svg>`,
    rocket: `<svg viewBox="0 0 64 64"><path d="M32 6c10 10 12 24 12 36H20c0-12 2-26 12-36z" fill="#f8fafc" stroke="#18221e" stroke-width="2"/><circle cx="32" cy="26" r="5" fill="#0f766e"/><polygon points="20,34 10,46 20,44" fill="#dc2626"/><polygon points="44,34 54,46 44,44" fill="#dc2626"/><polygon points="27,42 37,42 32,58" fill="#f59e0b"/></svg>`,
    planet: `<svg viewBox="0 0 64 64"><circle cx="32" cy="32" r="16" fill="#dc2626"/><ellipse cx="32" cy="32" rx="26" ry="7" fill="none" stroke="#d4a644" stroke-width="3.5" transform="rotate(-18 32 32)"/></svg>`,
    gift: `<svg viewBox="0 0 64 64"><rect x="12" y="24" width="40" height="30" rx="3" fill="#0f766e"/><rect x="10" y="18" width="44" height="9" rx="2" fill="#d4a644"/><rect x="29" y="18" width="6" height="36" fill="#fef3c7"/><circle cx="26" cy="14" r="5" fill="#d4a644"/><circle cx="38" cy="14" r="5" fill="#d4a644"/></svg>`
  };

  const ITEMS = [
    { id: 'kimbap', cat: 'daily', catKo: '일상·먹거리', name: '편의점 삼각김밥', price: 1500, desc: '전주비빔 100조 원어치면 666억 개', bg: '#eef6f3', art: ART.kimbap },
    { id: 'coffee', cat: 'daily', catKo: '일상·먹거리', name: '아이스 아메리카노', price: 4500, desc: '출근길 영혼의 연료', bg: '#ecfdf5', art: ART.coffee },
    { id: 'chicken', cat: 'daily', catKo: '일상·먹거리', name: '야식 치킨 세트', price: 25000, desc: '배달비까지 넉넉하게 포함', bg: '#fffbeb', art: ART.chicken },
    { id: 'omakase', cat: 'daily', catKo: '일상·먹거리', name: '하이엔드 오마카세', price: 380000, desc: '강남 청담동 1인 디너 코스', bg: '#fef2f2', art: ART.sushi },
    { id: 'whisky', cat: 'daily', catKo: '일상·먹거리', name: '맥캘란 50년산', price: 65000000, desc: '한 잔 마실 때마다 소형차 한 대', bg: '#fef3c7', art: ART.whisky },

    { id: 'iphone', cat: 'luxury', catKo: '테크·명품', name: '아이폰 프로 맥스 1TB', price: 2500000, desc: '가족 친척 전부 최신형으로', bg: '#eff6ff', art: ART.phone },
    { id: 'macbook', cat: 'luxury', catKo: '테크·명품', name: '맥북 프로 풀옵션', price: 8900000, desc: '램 128GB + 8TB SSD 풀스펙', bg: '#f0fdfa', art: ART.laptop },
    { id: 'birkin', cat: 'luxury', catKo: '테크·명품', name: '에르메스 버킨백', price: 48000000, desc: '대기 없이 바로 데려가는 악어가죽', bg: '#fff7ed', art: ART.bag },
    { id: 'rolex', cat: 'luxury', catKo: '테크·명품', name: '롤렉스 데이토나', price: 72000000, desc: '플래티넘 아이스 블루 다이얼', bg: '#fefce8', art: ART.watch },
    { id: 'patek', cat: 'luxury', catKo: '테크·명품', name: '파텍필립 그랜드마스터', price: 4200000000, desc: '경매장 VIP만 구경하는 시계', bg: '#fdf6e3', art: ART.watch },

    { id: 'grandeur', cat: 'vehicle', catKo: '탈것·요트', name: '현대 그랜저 풀옵션', price: 56000000, desc: '국민 성공의 상징 세단', bg: '#f1f5f9', art: ART.car },
    { id: 'porsche', cat: 'vehicle', catKo: '탈것·요트', name: '포르쉐 911 GT3 RS', price: 380000000, desc: '서킷과 공도를 넘나드는 드림카', bg: '#fef2f2', art: ART.car },
    { id: 'ferrari', cat: 'vehicle', catKo: '탈것·요트', name: '페라리 라페라리', price: 5500000000, desc: '전 세계 499대 한정판 하이퍼카', bg: '#fee2e2', art: ART.car },
    { id: 'jet', cat: 'vehicle', catKo: '탈것·요트', name: '걸프스트림 G700 전용기', price: 110000000000, desc: '인천에서 뉴욕까지 논스톱 전용기', bg: '#ecfdf5', art: ART.jet },
    { id: 'yacht', cat: 'vehicle', catKo: '탈것·요트', name: '140m 슈퍼요트', price: 680000000000, desc: '헬기 착륙장 2개 + 실내 수영장', bg: '#eff6ff', art: ART.yacht },
    { id: 'airforce', cat: 'vehicle', catKo: '탈것·요트', name: '보잉 747 VIP 개조기', price: 950000000000, desc: '하늘 위의 5성급 호텔', bg: '#f0fdfa', art: ART.jet },

    { id: 'apt', cat: 'estate', catKo: '부동산·구단', name: '서울 강남 아파트 1채', price: 2400000000, desc: '한강 뷰 34평 로열층', bg: '#f0fdf4', art: ART.house },
    { id: 'hannam', cat: 'estate', catKo: '부동산·구단', name: '한남더힐 펜트하우스', price: 16500000000, desc: '대한민국 최고가 프라이빗 단지', bg: '#fefce8', art: ART.house },
    { id: 'building', cat: 'estate', catKo: '부동산·구단', name: '테헤란로 25층 빌딩', price: 320000000000, desc: '매달 월세만 수십억 원', bg: '#f1f5f9', art: ART.building },
    { id: 'kbo', cat: 'estate', catKo: '부동산·구단', name: 'KBO 프로야구 구단', price: 260000000000, desc: '직접 구단주 되어 우승 도전', bg: '#ecfdf5', art: ART.stadium },
    { id: 'lotte', cat: 'estate', catKo: '부동산·구단', name: '롯데월드타워 통매입', price: 4200000000000, desc: '123층 대한민국 최고층 랜드마크', bg: '#e6f4f1', art: ART.tower },
    { id: 'epl', cat: 'estate', catKo: '부동산·구단', name: '프리미어리그 명문 구단', price: 6500000000000, desc: '홈구장과 슈퍼스타 선수단 일괄 인수', bg: '#f0fdf4', art: ART.stadium },

    { id: 'movie', cat: 'mega', catKo: '우주·국가급', name: '할리우드 대작 영화 제작', price: 350000000000, desc: '내 이름으로 엔딩 크레딧 장식', bg: '#fef3c7', art: ART.building },
    { id: 'rocket', cat: 'mega', catKo: '우주·국가급', name: '우주 로켓 1회 발사', price: 120000000000, desc: '내 전용 위성 궤도에 올리기', bg: '#eff6ff', art: ART.rocket },
    { id: 'mars', cat: 'mega', catKo: '우주·국가급', name: '화성 유인 기지 건설', price: 18000000000000, desc: '인류 최초 화성 리조트 1호점', bg: '#fef2f2', art: ART.planet },
    { id: 'cashgift', cat: 'mega', catKo: '우주·국가급', name: '전 국민 50만 원 용돈', price: 25800000000000, desc: '5,160만 명에게 시원하게 쏘기', bg: '#fdf6e3', art: ART.gift }
  ];

  const qty = Object.fromEntries(ITEMS.map((i) => [i.id, 0]));
  let bonusInterest = 0;
  let interestOn = false;
  let soundOn = true;
  let activeCat = 'all';
  let mult = 1; // 1 | 10 | 100 | 'max'

  /* Web Audio Crisp Cash Click / Refund Sound */
  let audioCtx = null;
  function playTone(type) {
    if (!soundOn) return;
    try {
      if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      if (audioCtx.state === 'suspended') audioCtx.resume();
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      const now = audioCtx.currentTime;
      if (type === 'buy') {
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(660, now);
        osc.frequency.exponentialRampToValueAtTime(1040, now + 0.07);
        gain.gain.setValueAtTime(0.08, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
        osc.start(now);
        osc.stop(now + 0.12);
      } else {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(420, now);
        osc.frequency.exponentialRampToValueAtTime(260, now + 0.08);
        gain.gain.setValueAtTime(0.06, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
        osc.start(now);
        osc.stop(now + 0.11);
      }
    } catch {
      // Ignore audio errors
    }
  }

  /* Format Korean currency cleanly */
  function fmtWon(n) {
    return `${Math.round(n).toLocaleString('ko-KR')}원`;
  }

  function fmtKrShort(n) {
    const abs = Math.round(Math.abs(n));
    if (abs >= 1_000_000_000_000) {
      const jo = Math.floor(abs / 1_000_000_000_000);
      const eok = Math.floor((abs % 1_000_000_000_000) / 100_000_000);
      return eok > 0 ? `${jo}조 ${eok.toLocaleString('ko-KR')}억 원` : `${jo}조 원`;
    }
    if (abs >= 100_000_000) {
      const eok = Math.floor(abs / 100_000_000);
      const man = Math.floor((abs % 100_000_000) / 10_000);
      return man > 0 ? `${eok.toLocaleString('ko-KR')}억 ${man.toLocaleString('ko-KR')}만 원` : `${eok.toLocaleString('ko-KR')}억 원`;
    }
    if (abs >= 10_000) {
      return `${Math.floor(abs / 10_000).toLocaleString('ko-KR')}만 원`;
    }
    return `${abs.toLocaleString('ko-KR')}원`;
  }

  function calcTotals() {
    let spent = 0;
    let count = 0;
    for (const item of ITEMS) {
      const q = qty[item.id];
      if (q > 0) {
        spent += q * item.price;
        count += q;
      }
    }
    const left = Math.max(0, START_WEALTH + bonusInterest - spent);
    return { spent, count, left };
  }

  function getRank(spent, left) {
    if (spent === 0) return '아직 한 푼도 안 쓴 부자';
    if (left === 0) return '완벽한 100조 탕진 마스터';
    const pct = (spent / START_WEALTH) * 100;
    if (pct < 0.01) return '소박한 편의점 VIP';
    if (pct < 1) return '강남 쇼핑 플렉서';
    if (pct < 10) return '대한민국 신흥 재벌';
    if (pct < 40) return '글로벌 슈퍼리치 구단주';
    if (pct < 80) return '우주 산업 큰손 투자자';
    return '국가 예산급 탕진의 신';
  }

  /* DOM references */
  const gridEl = document.getElementById('item-grid');
  const balanceDisplay = document.getElementById('balance-display');
  const vaultKr = document.getElementById('vault-kr');
  const spentBar = document.getElementById('spent-bar');
  const spentPct = document.getElementById('spent-pct');
  const rankBadge = document.getElementById('rank-badge');
  const receiptList = document.getElementById('receipt-list');
  const sumCount = document.getElementById('sum-count');
  const sumSpent = document.getElementById('sum-spent');
  const sumLeft = document.getElementById('sum-left');
  const receiptMsg = document.getElementById('receipt-msg');
  const mRank = document.getElementById('m-rank');
  const mSpent = document.getElementById('m-spent');

  /* Smooth rolling balance animation */
  let displayedBalance = START_WEALTH;
  function animateBalance() {
    const { left } = calcTotals();
    const diff = left - displayedBalance;
    if (Math.abs(diff) > 100) {
      displayedBalance += diff * 0.22;
    } else {
      displayedBalance = left;
    }
    balanceDisplay.textContent = fmtWon(displayedBalance);
    requestAnimationFrame(animateBalance);
  }
  requestAnimationFrame(animateBalance);

  /* Render Item Cards */
  function buildGrid() {
    gridEl.innerHTML = '';
    ITEMS.forEach((item) => {
      const card = document.createElement('article');
      card.className = 'item-card';
      card.dataset.id = item.id;
      card.dataset.cat = item.cat;
      card.innerHTML = `
        <div class="item-card__art" style="background:${item.bg}">
          <span class="item-card__cat">${item.catKo}</span>
          <span class="item-card__owned" data-owned="${item.id}" hidden>0개</span>
          ${item.art}
        </div>
        <div class="item-card__info">
          <h3 class="item-card__name">${item.name}</h3>
          <div class="item-card__price mono">${fmtKrShort(item.price)}</div>
          <p class="item-card__desc">${item.desc}</p>
        </div>
        <div class="item-card__ctrl">
          <button class="c-btn c-btn--sell" type="button" data-sell="${item.id}" disabled>판매</button>
          <input class="qty-input" type="number" min="0" inputmode="numeric" value="0" aria-label="${item.name} 수량" data-qty="${item.id}">
          <button class="c-btn c-btn--buy" type="button" data-buy="${item.id}">구매</button>
        </div>
      `;
      gridEl.appendChild(card);
    });
  }

  function updateUI() {
    const { spent, count, left } = calcTotals();
    const pct = Math.min(100, (spent / (START_WEALTH + bonusInterest)) * 100);
    const rank = getRank(spent, left);

    vaultKr.textContent = `남은 자산 ${fmtKrShort(left)}`;
    spentBar.style.transform = `scaleX(${pct / 100})`;
    spentPct.textContent = `${pct.toFixed(2)}% 소진`;

    rankBadge.textContent = rank;
    sumCount.textContent = `${count.toLocaleString('ko-KR')}개`;
    sumSpent.textContent = fmtKrShort(spent);
    sumLeft.textContent = fmtKrShort(left);

    mRank.textContent = rank;
    mSpent.textContent = `지출 ${fmtKrShort(spent)} (${count.toLocaleString('ko-KR')}개)`;

    // Update cards
    ITEMS.forEach((item) => {
      const q = qty[item.id];
      const card = gridEl.querySelector(`.item-card[data-id="${item.id}"]`);
      const owned = card.querySelector(`[data-owned="${item.id}"]`);
      const sellBtn = card.querySelector(`[data-sell="${item.id}"]`);
      const buyBtn = card.querySelector(`[data-buy="${item.id}"]`);
      const inp = card.querySelector(`[data-qty="${item.id}"]`);

      card.classList.toggle('has-qty', q > 0);
      owned.hidden = q === 0;
      owned.textContent = `${q.toLocaleString('ko-KR')}개`;
      sellBtn.disabled = q === 0;
      buyBtn.disabled = left < item.price;
      if (document.activeElement !== inp) inp.value = String(q);
    });

    // Update receipt lines
    const bought = ITEMS.filter((i) => qty[i.id] > 0);
    if (bought.length === 0) {
      receiptList.innerHTML = '<p class="receipt__empty">왼쪽에서 원하는 물건을 담아보세요.<br>100조 원은 생각보다 훨씬 큽니다.</p>';
    } else {
      receiptList.innerHTML = '';
      bought.forEach((item) => {
        const q = qty[item.id];
        const row = document.createElement('div');
        row.className = 'r-line';
        row.innerHTML = `
          <span class="r-line__name">${item.name}</span>
          <span class="r-line__qty mono">×${q.toLocaleString('ko-KR')}</span>
          <span class="r-line__sub mono">${fmtKrShort(q * item.price)}</span>
        `;
        receiptList.appendChild(row);
      });
    }
  }

  function applyDelta(id, dir) {
    const item = ITEMS.find((i) => i.id === id);
    if (!item) return;
    const { left } = calcTotals();
    if (dir > 0) {
      const maxAdd = Math.floor(left / item.price);
      if (maxAdd <= 0) return;
      const add = mult === 'max' ? maxAdd : Math.min(mult, maxAdd);
      qty[id] += add;
      playTone('buy');
    } else {
      if (qty[id] <= 0) return;
      const sub = mult === 'max' ? qty[id] : Math.min(mult, qty[id]);
      qty[id] -= sub;
      playTone('sell');
    }
    updateUI();
  }

  /* Grid Event Delegation */
  gridEl.addEventListener('click', (e) => {
    const buy = e.target.closest('[data-buy]');
    if (buy) { applyDelta(buy.dataset.buy, 1); return; }
    const sell = e.target.closest('[data-sell]');
    if (sell) { applyDelta(sell.dataset.sell, -1); }
  });

  gridEl.addEventListener('input', (e) => {
    const inp = e.target.closest('[data-qty]');
    if (!inp) return;
    const id = inp.dataset.qty;
    const item = ITEMS.find((i) => i.id === id);
    const wanted = Math.max(0, Math.floor(Number(inp.value) || 0));
    const current = qty[id];
    const { left } = calcTotals();
    const maxTotal = current + Math.floor(left / item.price);
    qty[id] = Math.min(wanted, maxTotal);
    updateUI();
  });

  /* Category Filter */
  const catTabs = document.querySelectorAll('[data-cat]');
  catTabs.forEach((tab) => {
    if (!tab.classList.contains('cat-tab')) return;
    tab.addEventListener('click', () => {
      activeCat = tab.dataset.cat;
      document.querySelectorAll('.cat-tab').forEach((t) => t.setAttribute('aria-selected', String(t === tab)));
      gridEl.querySelectorAll('.item-card').forEach((c) => {
        c.hidden = activeCat !== 'all' && c.dataset.cat !== activeCat;
      });
    });
  });

  /* Multiplier Buttons */
  document.querySelectorAll('[data-mult]').forEach((btn) => {
    btn.addEventListener('click', () => {
      mult = btn.dataset.mult === 'max' ? 'max' : Number(btn.dataset.mult);
      document.querySelectorAll('[data-mult]').forEach((b) => b.classList.toggle('is-active', b === btn));
    });
  });

  /* Interest Mode (5% APY = +1.58억/sec!) */
  const interestBtn = document.getElementById('interest-btn');
  interestBtn.addEventListener('click', () => {
    interestOn = !interestOn;
    interestBtn.setAttribute('aria-pressed', String(interestOn));
    interestBtn.textContent = interestOn ? '이자 적립 중' : '연 5% 이자';
  });
  setInterval(() => {
    if (interestOn) {
      bonusInterest += INTEREST_PER_SEC;
      updateUI();
    }
  }, 1000);

  /* Sound Toggle */
  const soundBtn = document.getElementById('sound-btn');
  soundBtn.addEventListener('click', () => {
    soundOn = !soundOn;
    soundBtn.setAttribute('aria-pressed', String(soundOn));
    soundBtn.textContent = soundOn ? '소리 켜짐' : '소리 꺼짐';
  });

  /* Receipt Actions: Copy, Reset, PNG Export */
  document.getElementById('btn-copy').addEventListener('click', async () => {
    const { spent, count, left } = calcTotals();
    const bought = ITEMS.filter((i) => qty[i.id] > 0)
      .map((i) => `- ${i.name} ×${qty[i.id].toLocaleString('ko-KR')} (${fmtKrShort(qty[i.id] * i.price)})`)
      .join('\n');
    const rank = getRank(spent, left);
    const text = `[100조 탕진 영수증]\n등급: ${rank}\n총 지출: ${fmtKrShort(spent)} (${count.toLocaleString('ko-KR')}개)\n남은 자산: ${fmtKrShort(left)}\n${bought || '(구매 내역 없음)'}`;
    window.WonderLab.record({ spent, rank }, (best, cur) => cur.spent > best.spent);
    const res = await window.WonderLab.share({ title: '100조 원 탕진기', text, url: new URL('./', window.location.href).href });
    receiptMsg.textContent = res === 'copied' ? '영수증과 링크를 복사했어요.' : '';
  });

  document.getElementById('btn-reset').addEventListener('click', () => {
    ITEMS.forEach((i) => { qty[i.id] = 0; });
    bonusInterest = 0;
    playTone('sell');
    receiptMsg.textContent = '모든 물건을 환불해 100조 원을 복구했습니다.';
    updateUI();
  });

  document.getElementById('btn-save-png').addEventListener('click', () => {
    const bought = ITEMS.filter((i) => qty[i.id] > 0);
    const { spent, count, left } = calcTotals();
    const w = 520;
    const h = Math.max(380, 260 + bought.length * 30);
    const canvas = document.createElement('canvas');
    canvas.width = w * 2;
    canvas.height = h * 2;
    const ctx = canvas.getContext('2d');
    ctx.scale(2, 2);

    ctx.fillStyle = '#fffdf8';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#0c1f1a';
    ctx.fillRect(0, 0, w, 92);

    ctx.fillStyle = '#d4a644';
    ctx.font = '700 13px "IBM Plex Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('BILLIONAIRE MART · 100조 탕진 영수증', w / 2, 34);
    ctx.fillStyle = '#f6f3ec';
    ctx.font = '700 22px "Noto Sans KR", sans-serif';
    ctx.fillText(getRank(spent, left), w / 2, 68);

    ctx.fillStyle = '#141918';
    ctx.font = '500 14px "Noto Sans KR", sans-serif';
    let y = 128;
    if (bought.length === 0) {
      ctx.textAlign = 'center';
      ctx.fillStyle = '#66736f';
      ctx.fillText('구매한 항목이 없습니다.', w / 2, y + 14);
      y += 40;
    } else {
      bought.forEach((item) => {
        ctx.textAlign = 'left';
        ctx.fillStyle = '#141918';
        ctx.fillText(`${item.name} ×${qty[item.id].toLocaleString('ko-KR')}`, 28, y);
        ctx.textAlign = 'right';
        ctx.fillStyle = '#0f766e';
        ctx.fillText(fmtKrShort(qty[item.id] * item.price), w - 28, y);
        y += 30;
      });
    }

    ctx.strokeStyle = '#d6cfc0';
    ctx.setLineDash([5, 4]);
    ctx.beginPath();
    ctx.moveTo(24, y + 6);
    ctx.lineTo(w - 24, y + 6);
    ctx.stroke();
    ctx.setLineDash([]);

    y += 36;
    ctx.textAlign = 'left';
    ctx.fillStyle = '#141918';
    ctx.font = '700 16px "Noto Sans KR", sans-serif';
    ctx.fillText(`총 지출 (${count.toLocaleString('ko-KR')}개)`, 28, y);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#0f766e';
    ctx.fillText(fmtKrShort(spent), w - 28, y);

    y += 28;
    ctx.textAlign = 'left';
    ctx.fillStyle = '#66736f';
    ctx.font = '500 13px "Noto Sans KR", sans-serif';
    ctx.fillText('남은 자산', 28, y);
    ctx.textAlign = 'right';
    ctx.fillText(fmtKrShort(left), w - 28, y);

    window.WonderLab.record({ spent, rank: getRank(spent, left) }, (best, cur) => cur.spent > best.spent);
    const fileName = '100조-탕진-영수증.png';
    canvas.toBlob(async (blob) => {
      if (!blob) { receiptMsg.textContent = '이미지를 만들지 못했어요.'; return; }
      // On phones, hand the image straight to the share sheet (KakaoTalk, Instagram, gallery)
      const file = new File([blob], fileName, { type: 'image/png' });
      const touch = window.matchMedia('(pointer: coarse)').matches;
      if (touch && navigator.canShare && navigator.canShare({ files: [file] })) {
        try {
          await navigator.share({ files: [file], title: '100조 탕진 영수증' });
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
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
      receiptMsg.textContent = '영수증 이미지(PNG)를 저장했어요.';
    }, 'image/png');
  });

  /* Mobile Receipt Modal (moves live receipt node in/out cleanly) */
  const receiptNode = document.getElementById('desktop-receipt');
  const receiptCol = document.querySelector('.receipt-col');
  const modal = document.getElementById('receipt-modal');
  const modalSlot = document.getElementById('m-receipt-slot');

  document.getElementById('m-open-receipt').addEventListener('click', () => {
    modalSlot.appendChild(receiptNode);
    modal.showModal();
  });

  const closeModal = () => {
    receiptCol.appendChild(receiptNode);
    if (modal.open) modal.close();
  };
  document.getElementById('m-close-receipt').addEventListener('click', closeModal);
  modal.addEventListener('cancel', (e) => { e.preventDefault(); closeModal(); });
  modal.addEventListener('click', (e) => { if (e.target === modal) closeModal(); });

  buildGrid();
  updateUI();
})();
