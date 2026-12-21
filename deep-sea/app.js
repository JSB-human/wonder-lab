(() => {
  /* ==============================================================
   * TRUE-SCALE DIVE
   * The water column is linear: every metre is PX pixels, everywhere.
   * Below ~200 m the screen darkens with real light attenuation and only
   * the submersible's searchlight (or a sonar ping) reveals what's there.
   * ============================================================ */
  const MAX_D = 10935;
  const PX = 2; // pixels per metre
  const READ_LINE = 0.4; // where the submersible sits, as a fraction of viewport height

  /* ---------- artwork ---------- */
  const ART = {
    dolphin: `<svg viewBox="0 0 96 72"><path d="M12 44c14-18 42-22 64-10 6 3 10 8 12 10-8 2-14 0-18-2-10 8-28 12-44 8l-10 6 4-10z" fill="#7dd3fc"/><path d="M44 24l8-12 4 14z" fill="#38bdf8"/><circle cx="72" cy="34" r="2.2" fill="#082f49"/></svg>`,
    diver: `<svg viewBox="0 0 96 72"><circle cx="24" cy="30" r="8" fill="#fbbf24"/><rect x="32" y="26" width="28" height="10" rx="5" fill="#38bdf8"/><rect x="34" y="19" width="20" height="6" rx="3" fill="#f8fafc"/><path d="M60 31l22-5-2 7-20 2zM60 34l20 8-3 6-18-9z" fill="#0284c7"/><circle cx="16" cy="20" r="3" fill="#e0f2fe"/><circle cx="12" cy="12" r="2" fill="#e0f2fe"/></svg>`,
    freediver: `<svg viewBox="0 0 96 72"><circle cx="48" cy="14" r="7" fill="#fcd34d"/><rect x="43" y="21" width="10" height="24" rx="5" fill="#0f172a"/><path d="M44 44l-6 20h7l4-14 4 14h7l-6-20z" fill="#0f172a"/><path d="M38 64l-4 6h14M58 64l4 6H48" stroke="#22d3ee" stroke-width="3" fill="none"/><path d="M48 0v6" stroke="#e2e8f0" stroke-width="1.5" stroke-dasharray="2 2"/></svg>`,
    shark: `<svg viewBox="0 0 96 72"><path d="M10 38c18-14 48-14 70-2-12 10-34 14-56 10l-14 8 6-12z" fill="#94a3b8"/><path d="M44 26l10-16 6 16z" fill="#64748b"/><path d="M30 44c14 4 30 3 44-2" stroke="#e2e8f0" stroke-width="2" fill="none"/><circle cx="68" cy="36" r="2" fill="#0f172a"/></svg>`,
    penguin: `<svg viewBox="0 0 96 72"><ellipse cx="48" cy="38" rx="14" ry="26" transform="rotate(70 48 38)" fill="#1e293b"/><ellipse cx="50" cy="42" rx="8" ry="20" transform="rotate(70 50 42)" fill="#f8fafc"/><circle cx="72" cy="30" r="2" fill="#f8fafc"/><path d="M78 30l8 2-8 2z" fill="#f59e0b"/><path d="M66 26c2-3 6-3 8 0" stroke="#fbbf24" stroke-width="2.5" fill="none"/></svg>`,
    whale: `<svg viewBox="0 0 96 72"><path d="M8 40c8-18 36-22 60-14 12 4 18 12 18 18-14 6-38 8-60 4l-14 10 4-14z" fill="#60a5fa"/><path d="M18 46c18 4 40 4 58-2" stroke="#bfdbfe" stroke-width="2" fill="none"/><circle cx="74" cy="38" r="2.2" fill="#0f172a"/></svg>`,
    sperm: `<svg viewBox="0 0 96 72"><path d="M6 44l10-8-6-10 14 10c10-12 34-16 54-12 8 2 12 8 12 16v8c-20 6-48 6-70 0z" fill="#64748b"/><path d="M84 52c-4 2-12 2-16 0" stroke="#cbd5e1" stroke-width="2" fill="none"/><circle cx="74" cy="38" r="2" fill="#0f172a"/></svg>`,
    beaked: `<svg viewBox="0 0 96 72"><path d="M10 40c10-12 34-16 56-10l20 6-20 4c-18 8-40 8-56 0l-6 8 2-8z" fill="#a8a29e"/><circle cx="62" cy="34" r="2" fill="#1c1917"/><path d="M20 44c12 4 26 4 40 0" stroke="#e7e5e4" stroke-width="1.5" fill="none"/></svg>`,
    squid: `<svg viewBox="0 0 96 72"><path d="M56 22c14 0 26 8 28 14-2 6-14 14-28 14H40V22z" fill="#f87171"/><path d="M40 26c-12-4-22-2-30 2M40 32c-14 0-24 2-32 0M40 38c-14 2-24 6-32 4M40 44c-12 6-22 8-28 12" stroke="#fca5a5" stroke-width="3" stroke-linecap="round" fill="none"/><circle cx="52" cy="36" r="5" fill="#fef08a"/><circle cx="52" cy="36" r="2.2" fill="#18181b"/></svg>`,
    sub: `<svg viewBox="0 0 96 72"><rect x="18" y="28" width="60" height="22" rx="11" fill="#94a3b8"/><rect x="42" y="16" width="14" height="14" rx="2" fill="#cbd5e1"/><circle cx="64" cy="39" r="5" fill="#38e8ff"/><rect x="10" y="34" width="8" height="10" rx="2" fill="#64748b"/></svg>`,
    jelly: `<svg viewBox="0 0 96 72"><path d="M28 34c0-16 40-16 40 0z" fill="#be123c" opacity="0.9"/><path d="M30 34c4 2 32 2 36 0" stroke="#fda4af" stroke-width="2" fill="none"/><path d="M34 36c-2 10 2 18-2 28M42 36c0 12 2 18 0 30M54 36c0 12-2 18 0 30M62 36c2 10-2 18 2 28" stroke="#fb7185" stroke-width="1.5" fill="none" opacity="0.8"/></svg>`,
    angler: `<svg viewBox="0 0 96 72"><ellipse cx="52" cy="40" rx="22" ry="16" fill="#334155"/><path d="M62 24c-6-16-24-16-32-2" fill="none" stroke="#94a3b8" stroke-width="2"/><circle cx="29" cy="24" r="5" fill="#38e8ff"/><path d="M32 44l6-4 4 5 5-4 4 5" stroke="#f8fafc" stroke-width="2" fill="none"/><circle cx="44" cy="34" r="2.2" fill="#fef08a"/></svg>`,
    vent: `<svg viewBox="0 0 96 72"><polygon points="28,72 42,32 54,32 68,72" fill="#475569"/><circle cx="48" cy="24" r="8" fill="#1f2937" opacity="0.9"/><circle cx="44" cy="14" r="7" fill="#334155" opacity="0.7"/><circle cx="54" cy="6" r="6" fill="#475569" opacity="0.5"/><path d="M30 70c4-6 8-6 10 0M58 70c2-6 6-6 10 0" stroke="#f8fafc" stroke-width="3" fill="none"/><path d="M34 66v-6M62 66v-6" stroke="#ef4444" stroke-width="3"/></svg>`,
    dumbo: `<svg viewBox="0 0 96 72"><path d="M34 42c0-16 28-16 28 0v12H34z" fill="#f9a8d4"/><ellipse cx="30" cy="30" rx="10" ry="6" transform="rotate(-20 30 30)" fill="#f472b6"/><ellipse cx="66" cy="30" rx="10" ry="6" transform="rotate(20 66 30)" fill="#f472b6"/><circle cx="43" cy="38" r="2.5" fill="#1e1b4b"/><circle cx="53" cy="38" r="2.5" fill="#1e1b4b"/><path d="M36 54c-2 6-6 8-8 8M44 54c0 6-2 10-4 12M52 54c0 6 2 10 4 12M60 54c2 6 6 8 8 8" stroke="#f9a8d4" stroke-width="3" fill="none" stroke-linecap="round"/></svg>`,
    ship: `<svg viewBox="0 0 96 72"><g transform="rotate(-8 48 40)"><path d="M6 44h84l-10 16H16z" fill="#57534e"/><rect x="20" y="32" width="56" height="12" fill="#78716c"/><rect x="28" y="20" width="7" height="12" fill="#b45309"/><rect x="40" y="20" width="7" height="12" fill="#b45309"/><rect x="52" y="20" width="7" height="12" fill="#b45309"/><rect x="64" y="24" width="7" height="8" fill="#92400e"/></g><path d="M0 66h96" stroke="#44403c" stroke-width="6"/></svg>`,
    seapig: `<svg viewBox="0 0 96 72"><ellipse cx="48" cy="44" rx="30" ry="14" fill="#fbcfe8" opacity="0.85"/><path d="M26 34l-4-10M34 32l-2-12M62 32l2-12M70 34l4-10" stroke="#f9a8d4" stroke-width="3" stroke-linecap="round"/><path d="M22 56v6M34 58v6M48 58v6M62 58v6M74 56v6" stroke="#f9a8d4" stroke-width="3" stroke-linecap="round"/></svg>`,
    shinkai: `<svg viewBox="0 0 96 72"><rect x="14" y="24" width="64" height="26" rx="12" fill="#f8fafc"/><rect x="14" y="40" width="64" height="10" rx="5" fill="#f97316"/><circle cx="70" cy="34" r="5" fill="#0ea5e9"/><rect x="78" y="30" width="10" height="4" fill="#cbd5e1"/><rect x="6" y="32" width="8" height="10" rx="2" fill="#94a3b8"/></svg>`,
    snailfish: `<svg viewBox="0 0 96 72"><path d="M14 38c14-14 40-14 60-4 4 2 6 4 6 6-10 8-34 12-58 4l-8 4 2-6z" fill="#fce7f3" opacity="0.75"/><path d="M30 40c10 2 24 2 36-2" stroke="#f9a8d4" stroke-width="1.5" fill="none" opacity="0.7"/><circle cx="68" cy="36" r="2" fill="#0f172a"/></svg>`,
    trieste: `<svg viewBox="0 0 96 72"><rect x="8" y="14" width="80" height="26" rx="13" fill="#9ca3af"/><rect x="40" y="4" width="16" height="12" rx="2" fill="#6b7280"/><circle cx="48" cy="52" r="12" fill="#e5e7eb" stroke="#4b5563" stroke-width="3"/><circle cx="52" cy="50" r="3" fill="#38bdf8"/><path d="M48 40v-2" stroke="#4b5563" stroke-width="4"/></svg>`,
    xeno: `<svg viewBox="0 0 96 72"><path d="M20 66c0-24 14-40 28-40s28 16 28 40z" fill="#d6d3d1" opacity="0.8"/><path d="M30 62c2-14 8-22 18-24M48 38c10 2 16 10 18 24M40 64c0-10 4-16 8-18" stroke="#a8a29e" stroke-width="2" fill="none"/></svg>`
  };

  /* ---------- what you meet on the way down ---------- */
  // type: thing | zone | note. Facts checked against public records; sizes are typical adult sizes.
  const COLUMN = [
    { type: 'thing', d: 10, kind: '생물', name: '큰돌고래', size: '몸길이 2~4m', art: 'dolphin', fact: '바다 생물 대부분은 햇빛이 닿는 이 얕은 층에 삽니다. 바다 전체 부피로 보면 아주 얇은 껍질입니다.' },
    { type: 'note', d: 25, text: '빨간색이 먼저 사라졌습니다. 이 깊이에서 빨간 물체는 거의 검게 보입니다.' },
    { type: 'thing', d: 40, kind: '인간 한계', name: '레저 스쿠버 한계', size: '수압 5기압', art: 'diver', fact: '일반 스쿠버 자격으로 내려갈 수 있는 최대 깊이. 몸에 닿는 압력은 이미 지상의 5배입니다.' },
    { type: 'thing', d: 120, kind: '생물', name: '백상아리', size: '몸길이 4~6m', art: 'shark', fact: '주로 수면 가까이에서 사냥하지만, 1,000m 넘게 잠수한 기록도 있습니다.' },
    { type: 'zone', d: 200, zone: '중층대', title: '햇빛 1% · 중층대', desc: '해수면 빛의 99%가 사라졌습니다. 광합성은 여기서 멈춥니다.' },
    { type: 'thing', d: 214, kind: '인간 기록', name: '숨 참고 내려간 최고 기록', size: '2007년 · 헤르베르트 니치', art: 'freediver', fact: '공기통 없이 숨 한 번으로 내려간 깊이(노리밋 프리다이빙). 수압은 약 22기압입니다.' },
    { type: 'thing', d: 332, kind: '인간 기록', name: '스쿠버 최고 기록', size: '2014년 · 아메드 가브르', art: 'diver', fact: '내려가는 데 약 12분, 감압하며 올라오는 데 약 14시간이 걸렸습니다.' },
    { type: 'thing', d: 564, kind: '생물', name: '황제펭귄', size: '키 약 1.1m', art: 'penguin', fact: '새 중 가장 깊이 잠수합니다. 기록된 최대 깊이는 500m를 넘습니다.' },
    { type: 'thing', d: 900, kind: '생물', name: '대왕오징어', size: '몸길이 최대 약 13m', art: 'squid', fact: '눈 지름이 약 27cm로, 동물 가운데 가장 큰 축에 듭니다. 희미한 빛을 잡기 위해서입니다.' },
    { type: 'zone', d: 1000, zone: '점심해대', title: '완전한 어둠 · 점심해대', desc: '햇빛이 0이 됩니다. 여기부터 보이는 빛은 생물이 스스로 내는 빛뿐입니다.' },
    { type: 'thing', d: 1027, kind: '기계', name: '군용 잠수함 최대 기록', size: '1984년 · 소련 K-278', art: 'sub', fact: '대부분의 군용 잠수함은 수백 m까지만 내려갑니다. 이 깊이는 지금도 깨지지 않은 기록입니다.' },
    { type: 'thing', d: 1500, kind: '생물', name: '초롱아귀', size: '몸길이 약 20cm', art: 'angler', glow: [0.3, 0.33], fact: '이마의 낚싯대 끝에 사는 발광 세균으로 먹이를 꾀어냅니다. 탐조등을 꺼 보세요.' },
    { type: 'thing', d: 1800, kind: '생물', name: '아톨라 해파리', size: '지름 약 15cm', art: 'jelly', glow: [0.5, 0.45], fact: '공격받으면 몸 둘레로 파란 빛을 빙글빙글 돌립니다. 더 큰 포식자를 불러 자기를 노리는 놈을 쫓게 하는 경보라는 설명이 있습니다.' },
    { type: 'thing', d: 2000, kind: '생물', name: '향유고래 사냥 깊이', size: '몸길이 약 16m', art: 'sperm', fact: '숨 한 번에 1시간 넘게 잠수해 이 근처에서 오징어를 사냥합니다.' },
    { type: 'thing', d: 2500, kind: '지질', name: '심해 열수구', size: '분출 온도 최고 약 400°C', art: 'vent', fact: '햇빛 대신 화학 에너지로 사는 생태계. 엄청난 수압 때문에 400°C 물도 끓지 않습니다.' },
    { type: 'thing', d: 2992, kind: '생물', name: '민부리고래 잠수 기록', size: '포유류 최고 기록', art: 'beaked', fact: '포유류가 잠수한 가장 깊은 기록(2014년 측정). 2시간 넘게 숨을 참은 기록도 있습니다.' },
    { type: 'thing', d: 3200, kind: '생물', name: '덤보문어', size: '몸길이 약 20~30cm', art: 'dumbo', fact: '귀처럼 생긴 지느러미로 헤엄칩니다. 7,000m 근처에서도 발견된 적이 있습니다.' },
    { type: 'note', d: 3688, text: '바다의 평균 깊이를 지나는 중입니다. 지구 바다 대부분은 이 정도로 깊습니다.' },
    { type: 'thing', d: 3800, kind: '역사', landmark: true, name: '타이타닉호 잔해', size: '1912년 침몰 · 길이 269m', art: 'ship', fact: '1985년에야 발견되었습니다. 수압은 약 370기압입니다.' },
    { type: 'zone', d: 4000, zone: '심해저대', title: '심해저대', desc: '수온 2~4°C의 끝없이 평평한 바닥. 지구 표면의 절반 가까이가 이런 심해 평원입니다.' },
    { type: 'thing', d: 4800, kind: '생물', name: '바다돼지(해삼의 일종)', size: '몸길이 약 15cm', art: 'seapig', fact: '심해 바닥 진흙 속 유기물을 먹으며 수백 마리씩 떼 지어 걸어 다닙니다.' },
    { type: 'note', d: 5400, text: '아무것도 없어 보이죠. 실제로 심해의 대부분은 이렇게 비어 있습니다.' },
    { type: 'zone', d: 6000, zone: '초심해대', title: '초심해대', desc: '지하세계의 신 하데스에서 이름을 딴 구간. 해구 안쪽만 이 깊이까지 떨어집니다.' },
    { type: 'thing', d: 6500, kind: '기계', name: '신카이 6500', size: '일본 유인 잠수정', art: 'shinkai', fact: '이름 그대로 6,500m까지 내려가도록 설계된 유인 잠수정입니다.' },
    { type: 'note', d: 7300, text: '아직 3,600m 남았습니다.' },
    { type: 'thing', d: 8336, kind: '생물', name: '꼼치 (가장 깊은 물고기)', size: '2022년 촬영 · 몸길이 약 30cm', art: 'snailfish', fact: '물고기가 촬영된 가장 깊은 기록. 이보다 깊은 곳에서는 물고기가 수압을 견디기 어렵다고 봅니다.' },
    { type: 'note', d: 9500, text: '이 깊이까지 내려온 사람보다 달에 다녀온 사람을 찾기가 더 쉬웠던 시절이 있었습니다.' },
    { type: 'thing', d: 10600, kind: '생물', name: '크세노피오포어', size: '지름 최대 약 20cm · 단세포', art: 'xeno', fact: '거대한 단세포 생물. 해구 바닥 가까이에서도 발견됩니다.' },
    { type: 'thing', d: 10916, kind: '역사', landmark: true, name: '트리에스테호', size: '1960년 · 최초 도달', art: 'trieste', fact: '자크 피카르와 돈 월시가 처음으로 해구 바닥에 닿았습니다. 바닥에 머문 시간은 약 20분이었습니다.' }
  ];

  // True-scale silhouettes. Towers hang upside down from the surface; Everest stands on the trench floor.
  const FIGURES = [
    { id: 'lotte', top: 0, bottom: 555, label: '롯데월드타워 555m를 거꾸로 매달면 여기까지', at: 'bottom', shape: 'tower', slot: 1 },
    { id: 'burj', top: 0, bottom: 828, label: '부르즈 할리파 828m는 여기까지', at: 'bottom', shape: 'tower', slot: 0 },
    { id: 'everest', top: MAX_D - 8849, bottom: MAX_D, label: '바닥에 에베레스트(8,849m)를 세우면 정상이 여기. 그 위로도 물이 2km 넘게 남습니다', at: 'top', shape: 'mountain', slot: 0 }
  ];

  /* ---------- physics ---------- */
  const atm = (d) => 1 + d * 0.0979; // ≈1,070 atm at the bottom (measured values ~1,071–1,086 bar)
  const lightFrac = (d) => Math.exp(-0.023 * d); // ~1% at 200 m
  function temperature(d) {
    if (d < 50) return 20;
    if (d < 1000) return 4 + 16 * Math.exp(-(d - 50) / 180);
    if (d < 4000) return 4 - ((d - 1000) / 3000) * 2.2;
    if (d < 6000) return 1.8 - ((d - 4000) / 2000) * 0.3;
    return 1.5 + ((d - 6000) / (MAX_D - 6000)) * 1.0; // slight rise in trenches from adiabatic heating
  }
  function zoneName(d) {
    if (d <= 0) return '해수면';
    if (d < 200) return '표층대';
    if (d < 1000) return '중층대';
    if (d < 4000) return '점심해대';
    if (d < 6000) return '심해저대';
    return '초심해대';
  }
  function fmtLight(d) {
    const f = lightFrac(d) * 100;
    if (d >= 1000) return '0%';
    if (f >= 1) return `${f.toFixed(f >= 10 ? 0 : 1)}%`;
    const exp = Math.floor(Math.log10(f));
    const sup = { '-': '⁻', 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹' };
    return `10${String(exp).split('').map((c) => sup[c]).join('')}%`;
  }

  /* ---------- build the column ---------- */
  const column = document.getElementById('column');
  const hero = document.getElementById('surface');
  column.style.height = `${MAX_D * PX}px`;

  const things = [];
  let side = 0;
  COLUMN.forEach((entry) => {
    if (entry.type === 'zone') {
      const el = document.createElement('div');
      el.className = 'zone';
      el.style.top = `${entry.d * PX}px`;
      el.innerHTML = `<div class="zone__body"><span class="mono thing__depth">${entry.d.toLocaleString('ko-KR')} m</span><h2 class="zone__title">${entry.title}</h2><p class="zone__desc">${entry.desc}</p></div>`;
      column.appendChild(el);
      things.push({ entry, el, flow: el.querySelector('.zone__body') });
    } else if (entry.type === 'note') {
      const el = document.createElement('p');
      el.className = 'note';
      el.style.top = `${entry.d * PX}px`;
      el.textContent = entry.text;
      column.appendChild(el);
      things.push({ entry, el, flow: el });
    } else {
      const el = document.createElement('div');
      el.className = `thing${side % 2 ? ' thing--right' : ''}${entry.landmark ? ' thing--landmark' : ''}`;
      side += 1;
      el.innerHTML = `
        <span class="thing__mark" aria-hidden="true"></span>
        <div class="thing__art" aria-hidden="true">${ART[entry.art] || ''}</div>
        <div class="thing__info">
          <div class="thing__meta"><span class="mono thing__depth">${entry.d.toLocaleString('ko-KR')} m</span><span class="thing__kind">${entry.kind}</span></div>
          <h3 class="thing__name">${entry.name}</h3>
          <p class="thing__fact">${entry.fact}</p>
          <p class="thing__size mono">${entry.size}</p>
        </div>`;
      column.appendChild(el);
      let glow = null;
      if (entry.glow) {
        glow = document.createElement('span');
        glow.className = 'glow';
        column.appendChild(glow);
      }
      things.push({ entry, el, glow, flow: el.querySelector('.thing__info'), art: el.querySelector('.thing__art'), mark: el.querySelector('.thing__mark') });
    }
  });

  FIGURES.forEach((f) => {
    const el = document.createElement('div');
    el.className = 'figure';
    el.dataset.slot = String(f.slot);
    el.style.top = `${f.top * PX}px`;
    el.style.height = `${(f.bottom - f.top) * PX}px`;
    const svg = f.shape === 'tower'
      ? `<svg viewBox="0 0 40 100" preserveAspectRatio="none"><path d="M8 0h24l-6 88-6 12-6-12z" fill="rgba(251,191,36,0.14)" stroke="#fbbf24" stroke-width="1" vector-effect="non-scaling-stroke"/></svg>`
      : `<svg viewBox="0 0 100 100" preserveAspectRatio="none"><path d="M0 100L44 6l6 6 6-12 44 100z" fill="rgba(226,232,240,0.07)" stroke="rgba(226,232,240,0.55)" stroke-width="1" vector-effect="non-scaling-stroke"/></svg>`;
    el.innerHTML = `${svg}<span class="figure__label" style="${f.at === 'bottom' ? 'top:calc(100% + 6px)' : 'bottom:calc(100% + 6px)'}">${f.label}</span>`;
    if (f.shape === 'mountain') el.style.width = 'min(240px, 30vw)';
    column.appendChild(el);
    f.el = el;
  });

  function placeFigures() {
    const narrow = window.innerWidth <= 720;
    FIGURES.forEach((f) => {
      if (f.shape !== 'tower') return;
      const w = narrow ? 18 : 34;
      f.el.style.width = `${w}px`;
      f.el.style.right = narrow ? `${2 + f.slot * (w + 6)}px` : `calc(4% + ${f.slot * (w + 14)}px)`;
    });
  }

  /* Lay out cards: each wants to sit at its true depth; if it would overlap the
   * previous one it's pushed down, and a leader line keeps pointing at the true depth. */
  function layoutColumn() {
    placeFigures();
    let lastBottom = -Infinity;
    things.forEach((t) => {
      const trueY = t.entry.d * PX;
      if (t.entry.type === 'zone') {
        const y = Math.max(trueY, lastBottom + 16);
        t.el.style.top = `${trueY}px`;
        t.flow.style.top = `${y - trueY + 10}px`;
        lastBottom = y + 10 + t.flow.offsetHeight;
        return;
      }
      if (t.entry.type === 'note') {
        // Notes only take free space; never on top of a card
        const h = t.el.offsetHeight || 40;
        const y = Math.max(trueY, lastBottom + 18 + h / 2);
        t.el.style.top = `${y}px`;
        lastBottom = y + h / 2;
        return;
      }
      const infoH = t.flow.offsetHeight || 120;
      const wantTop = trueY - 44;
      const top = Math.max(wantTop, lastBottom + 18);
      const y = top + 44; // anchor of this card
      t.el.style.top = `${y}px`;
      lastBottom = top + Math.max(infoH, 110);
      // Leader: from the true depth down to the card
      const dy = trueY - y;
      t.mark.style.top = `${dy}px`;
      t.mark.style.height = `${Math.max(0, -dy) + 1}px`;
      t.mark.style.borderLeft = dy < -2 ? '1px solid rgba(56,232,255,0.35)' : '0';
      if (t.glow) {
        const a = t.art;
        t.glow.style.left = `${a.offsetLeft + a.offsetWidth * t.entry.glow[0]}px`;
        t.glow.style.top = `${y + a.offsetTop + a.offsetHeight * t.entry.glow[1]}px`;
      }
    });
  }

  const seenObserver = new IntersectionObserver((entries) => {
    entries.forEach((e) => { if (e.isIntersecting) e.target.classList.add('is-seen'); });
  }, { rootMargin: '0px 0px -10% 0px' });
  things.forEach((t) => { if (t.entry.type === 'thing') seenObserver.observe(t.el); });

  /* ---------- depth from scroll ---------- */
  let columnTop = 0;
  let vh = window.innerHeight;
  function measure() {
    vh = window.innerHeight;
    columnTop = column.getBoundingClientRect().top + window.scrollY;
  }
  const depthAt = (scrollY) => (scrollY + vh * READ_LINE - columnTop) / PX;
  const scrollFor = (d) => columnTop + d * PX - vh * READ_LINE;

  /* ---------- HUD ---------- */
  const hudDepth = document.getElementById('hud-depth');
  const hudAtm = document.getElementById('hud-atm');
  const hudTemp = document.getElementById('hud-temp');
  const hudLight = document.getElementById('hud-light');
  const hudZone = document.getElementById('hud-zone');
  const railFill = document.getElementById('rail-fill');
  const railPct = document.getElementById('rail-pct');
  const sub = document.getElementById('sub');
  const zPills = document.querySelectorAll('.z-pill');

  let depth = 0; // clamped 0..MAX_D
  let rawDepth = 0; // may be negative (above water)
  let maxDepthReached = 0;

  function updateHud() {
    rawDepth = depthAt(window.scrollY);
    depth = Math.max(0, Math.min(MAX_D, rawDepth));
    const d = Math.round(depth);
    hudDepth.textContent = `${d.toLocaleString('ko-KR')} m`;
    hudAtm.textContent = `${Math.round(atm(depth)).toLocaleString('ko-KR')} 기압`;
    hudTemp.textContent = `${temperature(depth).toFixed(1)}°C`;
    hudLight.textContent = fmtLight(depth);
    hudZone.textContent = zoneName(depth);
    railFill.style.transform = `scaleY(${depth / MAX_D})`;
    railPct.textContent = `${Math.round((depth / MAX_D) * 100)}%`;
    sub.classList.toggle('is-on', rawDepth > 2);
    if (d > maxDepthReached) maxDepthReached = d;

    const marks = [...zPills].map((p) => Number(p.dataset.depth));
    let active = 0;
    marks.forEach((m, i) => { if (depth >= m - 5) active = i; });
    zPills.forEach((p, i) => p.classList.toggle('is-active', i === active));
  }

  /* ---------- canvases ---------- */
  const ocean = document.getElementById('ocean-canvas');
  const octx = ocean.getContext('2d');
  const dark = document.getElementById('dark-canvas');
  const dctx = dark.getContext('2d');
  let cw = 0;
  let ch = 0;
  function resizeCanvases() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    cw = window.innerWidth;
    ch = window.innerHeight;
    [ocean, dark].forEach((c) => { c.width = Math.round(cw * dpr); c.height = Math.round(ch * dpr); });
    octx.setTransform(dpr, 0, 0, dpr, 0, 0);
    dctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  // Per-channel attenuation: red goes first, blue lasts longest
  const SURFACE = [46, 176, 214];
  const ATTEN = [7, 34, 60]; // e-folding depth in metres per channel
  function waterRgb(d) {
    const dd = Math.max(0, d);
    return SURFACE.map((c, i) => Math.round(2 + c * Math.pow(Math.exp(-dd / ATTEN[i]), 0.33)));
  }
  const rgb = (a) => `rgb(${a[0]},${a[1]},${a[2]})`;

  const particles = Array.from({ length: 90 }, () => ({
    x: Math.random(),
    y: Math.random(),
    z: 0.3 + Math.random() * 0.7,
    r: 0.6 + Math.random() * 1.8,
    ph: Math.random() * Math.PI * 2
  }));

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function drawOcean(ts) {
    const waterY = columnTop - window.scrollY; // screen y of the sea surface
    // Sky above the water
    if (waterY > 0) {
      const sky = octx.createLinearGradient(0, 0, 0, waterY);
      sky.addColorStop(0, '#bfe9ff');
      sky.addColorStop(1, '#e8f7ff');
      octx.fillStyle = sky;
      octx.fillRect(0, 0, cw, Math.min(ch, waterY));
    }
    const y0 = Math.max(0, waterY);
    if (y0 < ch) {
      const dTop = Math.max(0, (window.scrollY + y0 - columnTop) / PX);
      const dBot = (window.scrollY + ch - columnTop) / PX;
      const g = octx.createLinearGradient(0, y0, 0, ch);
      for (let k = 0; k <= 4; k++) g.addColorStop(k / 4, rgb(waterRgb(dTop + ((dBot - dTop) * k) / 4)));
      octx.fillStyle = g;
      octx.fillRect(0, y0, cw, ch - y0);

      // Sun rays in the first ~150 m
      const rayA = Math.max(0, 1 - dTop / 150) * 0.14;
      if (rayA > 0.005) {
        for (let i = 0; i < 6; i++) {
          const sway = reduceMotion ? 0 : Math.sin(ts * 0.0004 + i * 1.7) * 30;
          const rx = (cw / 6) * i + cw * 0.06 + sway;
          const beam = octx.createLinearGradient(rx, y0, rx + 60, y0 + ch * 0.9);
          beam.addColorStop(0, `rgba(225,250,255,${rayA})`);
          beam.addColorStop(1, 'rgba(225,250,255,0)');
          octx.fillStyle = beam;
          octx.beginPath();
          octx.moveTo(rx - 24, y0); octx.lineTo(rx + 34, y0);
          octx.lineTo(rx + 150, y0 + ch); octx.lineTo(rx - 4, y0 + ch);
          octx.closePath(); octx.fill();
        }
      }

      // Bubbles near the top, marine snow below; parallax with scroll so descending feels like motion
      const deep = depth > 150;
      particles.forEach((p) => {
        const drift = reduceMotion ? 0 : ts * 0.00002 * (deep ? 0.4 : 1.6);
        const sy = (((p.y - window.scrollY * 0.0009 * p.z - drift) % 1) + 1) % 1;
        const py = sy * ch;
        if (py < y0) return;
        const px = p.x * cw + (reduceMotion ? 0 : Math.sin(ts * 0.0007 + p.ph) * 6);
        if (deep) {
          octx.fillStyle = `rgba(220,235,245,${0.22 * p.z})`;
          octx.beginPath(); octx.arc(px, py, p.r * p.z, 0, Math.PI * 2); octx.fill();
        } else {
          octx.strokeStyle = `rgba(235,252,255,${0.35 * p.z})`;
          octx.lineWidth = 1;
          octx.beginPath(); octx.arc(px, py, p.r + 0.8, 0, Math.PI * 2); octx.stroke();
        }
      });
    }
  }

  /* ---------- searchlight ---------- */
  let lightOn = true;
  let pointer = null; // {x,y,t}
  let touching = false;
  window.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'mouse' || touching) pointer = { x: e.clientX, y: e.clientY, t: performance.now() };
  }, { passive: true });
  window.addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'mouse') { touching = true; pointer = { x: e.clientX, y: e.clientY, t: performance.now() }; }
  }, { passive: true });
  window.addEventListener('pointerup', () => { touching = false; }, { passive: true });

  let ping = null; // {t0}
  function darkness(d) {
    // 0 at the surface → ~0.95 by 1,000 m, following the drop in light (log scale)
    const stops = -Math.log10(Math.max(1e-12, lightFrac(d)));
    return Math.min(0.95, Math.max(0, (stops - 0.6) / 7.4) * 0.95);
  }

  let beam = null;
  function drawDark(ts) {
    dctx.clearRect(0, 0, cw, ch);
    beam = null;
    const a = darkness(depth);
    const narrow = cw <= 720;
    // Beam comes from the craft's lamp (left side on desktop, top centre on phones)
    const ox = narrow ? cw * 0.5 : 150;
    const oy = narrow ? 70 : ch * READ_LINE + 8;

    if (a > 0.01) {
      dctx.fillStyle = `rgba(0,3,9,${a})`;
      dctx.fillRect(0, 0, cw, ch);
      dctx.save();
      dctx.globalCompositeOperation = 'destination-out';

      // Small halo around the craft
      if (!narrow) {
        const halo = dctx.createRadialGradient(ox - 44, oy - 8, 0, ox - 44, oy - 8, 90);
        halo.addColorStop(0, 'rgba(0,0,0,0.55)');
        halo.addColorStop(1, 'rgba(0,0,0,0)');
        dctx.fillStyle = halo;
        dctx.beginPath(); dctx.arc(ox - 44, oy - 8, 90, 0, Math.PI * 2); dctx.fill();
      }

      if (lightOn) {
        // Aim at the pointer if it moved recently, otherwise sweep slowly
        let tx;
        let ty;
        const fresh = pointer && performance.now() - pointer.t < 4000;
        if (fresh) { tx = pointer.x; ty = pointer.y; } else {
          const sw = reduceMotion ? 0 : Math.sin(ts * 0.00045);
          tx = narrow ? cw * (0.5 + sw * 0.32) : cw * (0.52 + sw * 0.26);
          ty = narrow ? ch * 0.6 : ch * (0.46 + Math.cos(ts * 0.0003) * 0.12);
        }
        const ang = Math.atan2(ty - oy, tx - ox);
        const dist = Math.max(120, Math.hypot(tx - ox, ty - oy));
        const reach = dist * 1.35;
        const spread = 0.32;
        const cone = dctx.createRadialGradient(ox, oy, 0, ox, oy, reach);
        cone.addColorStop(0, 'rgba(0,0,0,0.95)');
        cone.addColorStop(0.7, 'rgba(0,0,0,0.75)');
        cone.addColorStop(1, 'rgba(0,0,0,0)');
        dctx.fillStyle = cone;
        dctx.beginPath();
        dctx.moveTo(ox, oy);
        dctx.arc(ox, oy, reach, ang - spread, ang + spread);
        dctx.closePath();
        dctx.fill();
        beam = { ang, reach, spread, tx, ty };
        const spot = dctx.createRadialGradient(tx, ty, 0, tx, ty, 150);
        spot.addColorStop(0, 'rgba(0,0,0,1)');
        spot.addColorStop(1, 'rgba(0,0,0,0)');
        dctx.fillStyle = spot;
        dctx.beginPath(); dctx.arc(tx, ty, 150, 0, Math.PI * 2); dctx.fill();
      }

      // Sonar ping: a ring that briefly reveals whatever it passes
      if (ping) {
        const k = Math.max(0, (ts - ping.t0) / 1800);
        if (k >= 1) ping = null;
        else {
          const r = k * Math.hypot(cw, ch);
          dctx.lineWidth = 70;
          dctx.strokeStyle = `rgba(0,0,0,${0.85 * (1 - k)})`;
          dctx.beginPath(); dctx.arc(ox, oy, r, 0, Math.PI * 2); dctx.stroke();
        }
      }
      dctx.restore();

      // Make the beam itself visible: faint scattered light in the water
      if (beam) {
        const k = Math.min(1, a * 1.2);
        const glow = dctx.createRadialGradient(ox, oy, 0, ox, oy, beam.reach);
        glow.addColorStop(0, `rgba(200,240,255,${0.16 * k})`);
        glow.addColorStop(1, 'rgba(200,240,255,0)');
        dctx.fillStyle = glow;
        dctx.beginPath();
        dctx.moveTo(ox, oy);
        dctx.arc(ox, oy, beam.reach, beam.ang - beam.spread * 0.8, beam.ang + beam.spread * 0.8);
        dctx.closePath();
        dctx.fill();
      }
    }

    if (ping) {
      const k = Math.max(0, (ts - ping.t0) / 1800);
      dctx.strokeStyle = `rgba(56,232,255,${0.5 * (1 - k)})`;
      dctx.lineWidth = 1.5;
      dctx.beginPath(); dctx.arc(ox, oy, k * Math.hypot(cw, ch), 0, Math.PI * 2); dctx.stroke();
    }

    drawRuler();
  }

  function drawRuler() {
    // Depth ruler on the left edge, true scale
    const narrow = cw <= 720;
    const x = narrow ? 4 : 14;
    const top = window.scrollY - columnTop; // px into the column at screen y=0
    const dFrom = Math.max(0, Math.floor(top / PX / 50) * 50);
    const dTo = Math.min(MAX_D, (top + ch) / PX);
    dctx.save();
    dctx.font = '600 10px "IBM Plex Mono", monospace';
    dctx.textBaseline = 'middle';
    for (let d = dFrom; d <= dTo; d += 50) {
      const y = d * PX - top;
      const major = d % 500 === 0;
      const label = d % 100 === 0;
      dctx.strokeStyle = major ? 'rgba(226,240,250,0.7)' : 'rgba(226,240,250,0.32)';
      dctx.lineWidth = 1;
      dctx.beginPath(); dctx.moveTo(x, y); dctx.lineTo(x + (major ? 16 : label ? 10 : 5), y); dctx.stroke();
      if (label && !narrow) {
        dctx.fillStyle = major ? 'rgba(226,240,250,0.9)' : 'rgba(226,240,250,0.5)';
        dctx.fillText(`${d.toLocaleString('ko-KR')}`, x + 20, y);
      } else if (major && narrow) {
        dctx.fillStyle = 'rgba(226,240,250,0.8)';
        dctx.fillText(`${d / 1000}k`, x + 18, y);
      }
    }
    // Reading line marker (where the submersible is)
    if (rawDepth > 0 && rawDepth < MAX_D) {
      const y = ch * READ_LINE;
      dctx.fillStyle = '#fbbf24';
      dctx.beginPath(); dctx.moveTo(x, y); dctx.lineTo(x + 8, y - 5); dctx.lineTo(x + 8, y + 5); dctx.closePath(); dctx.fill();
    }
    dctx.restore();
  }

  /* ---------- controls ---------- */
  function jumpTo(d, smooth = true) {
    stopAuto();
    const y = d <= 0 ? 0 : d >= MAX_D ? document.documentElement.scrollHeight : scrollFor(d);
    window.scrollTo({ top: y, behavior: smooth && !reduceMotion ? 'smooth' : 'auto' });
  }
  zPills.forEach((p) => p.addEventListener('click', () => jumpTo(Number(p.dataset.depth))));
  document.getElementById('btn-start-dive').addEventListener('click', () => jumpTo(30));
  document.getElementById('btn-resurface').addEventListener('click', () => jumpTo(0));

  const autoBtn = document.getElementById('btn-auto-dive');
  let autoDive = false;
  let autoCarry = 0;
  function stopAuto() {
    if (!autoDive) return;
    autoDive = false;
    autoBtn.setAttribute('aria-pressed', 'false');
    autoBtn.textContent = '자동 잠수';
  }
  autoBtn.addEventListener('click', () => {
    autoDive = !autoDive;
    autoBtn.setAttribute('aria-pressed', String(autoDive));
    autoBtn.textContent = autoDive ? '자동 잠수 멈춤' : '자동 잠수';
    if (autoDive && rawDepth < 0) window.scrollTo({ top: scrollFor(0) });
  });
  window.addEventListener('wheel', stopAuto, { passive: true });
  window.addEventListener('touchstart', stopAuto, { passive: true });
  window.addEventListener('keydown', (e) => { if (['ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', ' ', 'Home', 'End'].includes(e.key)) stopAuto(); });

  const lightBtn = document.getElementById('btn-light');
  lightBtn.addEventListener('click', () => {
    lightOn = !lightOn;
    lightBtn.setAttribute('aria-pressed', String(lightOn));
  });

  // Sonar: a ping sound, plus a ring that reveals the surroundings for a moment
  const sonarBtn = document.getElementById('btn-sonar');
  let audioCtx = null;
  let sonarTimer = null;
  function doPing() {
    ping = { t0: performance.now() };
    if (!audioCtx) return;
    const now = audioCtx.currentTime;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(Math.max(420, 1250 - (depth / MAX_D) * 780), now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.07, now + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.0004, now + 1.5);
    osc.connect(gain).connect(audioCtx.destination);
    osc.start(now);
    osc.stop(now + 1.55);
  }
  sonarBtn.addEventListener('click', () => {
    const on = sonarBtn.getAttribute('aria-pressed') !== 'true';
    sonarBtn.setAttribute('aria-pressed', String(on));
    if (on) {
      try {
        if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        if (audioCtx.state === 'suspended') audioCtx.resume();
      } catch { audioCtx = null; }
      doPing();
      sonarTimer = setInterval(doPing, 3600);
    } else {
      clearInterval(sonarTimer);
      sonarTimer = null;
    }
  });

  /* ---------- share & record ---------- */
  function shareDepth(d) {
    const url = new URL(`./#${Math.round(d)}m`, window.location.href).href;
    const text = d < 5
      ? '해수면에서 마리아나 해구 바닥 10,935m까지, 실제 비율로 잠수해 보세요.'
      : d >= MAX_D - 5
        ? `마리아나 해구 바닥 10,935m에 닿았어요. 수압 약 1,070기압. 스크롤로 직접 내려가 보세요.`
        : `지금 수심 ${Math.round(d).toLocaleString('ko-KR')}m, ${Math.round(atm(d)).toLocaleString('ko-KR')}기압 (${zoneName(d)}). 바닥까지 ${Math.round(MAX_D - d).toLocaleString('ko-KR')}m 남았어요.`;
    window.WonderLab?.share({ title: '심해 잠수', text, url });
  }
  document.getElementById('btn-share').addEventListener('click', () => shareDepth(depth));
  document.getElementById('btn-share-floor').addEventListener('click', () => shareDepth(MAX_D));

  const saveDepth = () => {
    if (maxDepthReached > 0) window.WonderLab?.record({ depth: maxDepthReached }, (best, cur) => cur.depth > best.depth);
  };
  window.addEventListener('pagehide', saveDepth);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') saveDepth(); });

  /* ---------- main loop ---------- */
  let lastTs = 0;
  function tick(ts) {
    const dt = lastTs ? Math.min((ts - lastTs) / 1000, 0.05) : 0;
    lastTs = ts;
    if (autoDive) {
      // ~70 m/s; slows to read near each encounter
      const near = COLUMN.some((c) => c.type !== 'note' && Math.abs(c.d - depth) < 25);
      autoCarry += dt * PX * (near ? 18 : 70);
      const step = Math.floor(autoCarry);
      if (step > 0) { window.scrollBy(0, step); autoCarry -= step; }
      if (depth >= MAX_D - 1) stopAuto();
    }
    try {
      updateHud();
      drawOcean(ts);
      drawDark(ts);
    } finally {
      // Keep the dive running even if one frame fails
      requestAnimationFrame(tick);
    }
  }

  function relayout() {
    resizeCanvases();
    layoutColumn();
    measure();
  }
  relayout();
  window.addEventListener('resize', relayout);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(relayout);

  // Deep link: ./#3800m
  const m = window.location.hash.match(/^#(\d{1,5})m$/);
  if (m) requestAnimationFrame(() => jumpTo(Math.min(MAX_D, Number(m[1])), false));

  requestAnimationFrame(tick);
})();
