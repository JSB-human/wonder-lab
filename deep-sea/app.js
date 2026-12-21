(() => {
  /* Custom SVG Silhouettes & Bioluminescent Artwork */
  const ART = {
    dolphin: `<svg viewBox="0 0 96 72"><path d="M12 44c14-18 42-22 64-10 6 3 10 8 12 10-8 2-14 0-18-2-10 8-28 12-44 8l-10 6 4-10z" fill="#7dd3fc"/><path d="M44 24l8-12 4 14z" fill="#38bdf8"/><circle cx="72" cy="34" r="2.2" fill="#082f49"/></svg>`,
    diver: `<svg viewBox="0 0 96 72"><circle cx="24" cy="30" r="8" fill="#fbbf24"/><rect x="32" y="26" width="28" height="10" rx="5" fill="#38bdf8"/><rect x="34" y="19" width="20" height="6" rx="3" fill="#f8fafc"/><path d="M60 31l22-5-2 7-20 2zM60 34l20 8-3 6-18-9z" fill="#0284c7"/><circle cx="16" cy="20" r="3" fill="#e0f2fe"/><circle cx="12" cy="12" r="2" fill="#e0f2fe"/></svg>`,
    shark: `<svg viewBox="0 0 96 72"><path d="M10 38c18-14 48-14 70-2-12 10-34 14-56 10l-14 8 6-12z" fill="#94a3b8"/><path d="M44 26l10-16 6 16z" fill="#64748b"/><circle cx="68" cy="36" r="2" fill="#0f172a"/></svg>`,
    whale: `<svg viewBox="0 0 96 72"><path d="M8 40c8-18 36-22 60-14 12 4 18 12 18 18-14 6-38 8-60 4l-14 10 4-14z" fill="#60a5fa"/><path d="M18 46c18 4 40 4 58-2" stroke="#bfdbfe" stroke-width="2" fill="none"/><circle cx="74" cy="38" r="2.2" fill="#0f172a"/></svg>`,
    tower: `<svg viewBox="0 0 96 72"><polygon points="48,6 57,66 39,66" fill="#fbbf24"/><line x1="48" y1="8" x2="48" y2="66" stroke="#fffbeb" stroke-width="2"/><line x1="42" y1="36" x2="54" y2="36" stroke="#1e293b" stroke-width="2"/></svg>`,
    squid: `<svg viewBox="0 0 96 72"><path d="M56 22c14 0 26 8 28 14-2 6-14 14-28 14H40V22z" fill="#f87171"/><path d="M40 26c-12-4-22-2-30 2M40 32c-14 0-24 2-32 0M40 38c-14 2-24 6-32 4M40 44c-12 6-22 8-28 12" stroke="#fca5a5" stroke-width="3" stroke-linecap="round" fill="none"/><circle cx="52" cy="36" r="5" fill="#fef08a"/><circle cx="52" cy="36" r="2.2" fill="#18181b"/></svg>`,
    sub: `<svg viewBox="0 0 96 72"><rect x="18" y="28" width="60" height="22" rx="11" fill="#94a3b8"/><rect x="42" y="16" width="14" height="14" rx="2" fill="#cbd5e1"/><circle cx="64" cy="39" r="5" fill="#38e8ff"/><rect x="10" y="34" width="8" height="10" rx="2" fill="#64748b"/></svg>`,
    angler: `<svg viewBox="0 0 96 72"><ellipse cx="52" cy="40" rx="22" ry="16" fill="#334155"/><path d="M62 24c-6-16-24-16-32-2" fill="none" stroke="#94a3b8" stroke-width="2"/><circle cx="29" cy="24" r="5" fill="#38e8ff"/><circle cx="29" cy="24" r="9" fill="rgba(56,232,255,0.28)"/><path d="M32 44l6-4 4 5 5-4 4 5" stroke="#f8fafc" stroke-width="2" fill="none"/><circle cx="44" cy="34" r="2.2" fill="#fef08a"/></svg>`,
    dumbo: `<svg viewBox="0 0 96 72"><path d="M34 42c0-16 28-16 28 0v12H34z" fill="#f9a8d4"/><ellipse cx="30" cy="30" rx="10" ry="6" transform="rotate(-20 30 30)" fill="#f472b6"/><ellipse cx="66" cy="30" rx="10" ry="6" transform="rotate(20 66 30)" fill="#f472b6"/><circle cx="43" cy="38" r="2.5" fill="#1e1b4b"/><circle cx="53" cy="38" r="2.5" fill="#1e1b4b"/></svg>`,
    ship: `<svg viewBox="0 0 96 72"><path d="M10 44h76l-10 14H20z" fill="#78716c"/><rect x="26" y="32" width="44" height="12" fill="#a8a29e"/><rect x="34" y="20" width="7" height="12" fill="#d97706"/><rect x="46" y="20" width="7" height="12" fill="#d97706"/><rect x="58" y="20" width="7" height="12" fill="#d97706"/></svg>`,
    vent: `<svg viewBox="0 0 96 72"><polygon points="28,64 42,32 54,32 68,64" fill="#475569"/><circle cx="48" cy="24" r="8" fill="#fb923c" opacity="0.75"/><circle cx="44" cy="14" r="6" fill="#94a3b8" opacity="0.55"/><circle cx="54" cy="10" r="5" fill="#cbd5e1" opacity="0.45"/></svg>`,
    snailfish: `<svg viewBox="0 0 96 72"><path d="M18 38c14-12 34-12 52-2-10 10-30 12-52 2z" fill="#e2e8f0" opacity="0.75"/><circle cx="60" cy="36" r="2" fill="#0f172a"/></svg>`,
    mountain: `<svg viewBox="0 0 96 72"><polygon points="10,62 48,12 86,62" fill="#64748b"/><polygon points="48,12 36,28 44,26 48,32 54,26 60,28" fill="#f8fafc"/></svg>`
  };

  /* Ordered Zones & Encounters (0m -> 10,928m) */
  const TIMELINE = [
    { type: 'item', depth: 10, kind: '생물', name: '큰돌고래 & 산호초', art: ART.dolphin, fact: '햇빛이 그대로 닿는 바다의 정원입니다. 해양 생물의 약 90%가 수심 200m 이내 표층대에 모여 삽니다.' },
    { type: 'item', depth: 40, kind: '인간 한계', name: '레크리에이션 스쿠버 한계', art: ART.diver, fact: '일반 스쿠버 다이버가 안전하게 내려갈 수 있는 최대 깊이입니다. 수압은 지상의 5배(5 atm)에 달합니다.' },
    { type: 'item', depth: 100, kind: '생물', name: '백상아리 순찰 구역', art: ART.shark, fact: '수심 100m 안팎은 참치와 바다표범을 쫓는 최상위 포식자들의 사냥터입니다.' },

    { type: 'zone', depth: 200, zone: '중층대', title: '중층대 (Twilight Zone · 200m)', desc: '태양빛의 99%가 사라지고 식물의 광합성이 불가능해지는 경계입니다.' },
    { type: 'item', depth: 332, kind: '세계 기록', name: '인간 스쿠버 다이빙 최고 기록', art: ART.diver, fact: '2014년 아메드 가브르가 달성한 기록입니다. 내려가는 데 12분, 감압하며 올라오는 데 15시간이 걸렸습니다.' },
    { type: 'item', depth: 500, kind: '생물', name: '대왕고래 & 황제펭귄 잠수 한계', art: ART.whale, fact: '지구 역사상 가장 큰 동물인 대왕고래와 황제펭귄이 먹이를 찾아 내려오는 깊이입니다.' },
    { type: 'item', depth: 555, kind: '크기 비교', landmark: true, name: '롯데월드타워 높이 (555m)', art: ART.tower, fact: '대한민국 최고층 123층 롯데월드타워를 바다에 거꾸로 세웠을 때 꼭대기가 닿는 깊이입니다.' },
    { type: 'item', depth: 828, kind: '크기 비교', landmark: true, name: '부르즈 할리파 높이 (828m)', art: ART.tower, fact: '세계에서 가장 높은 건물도 바다 전체 깊이의 8%도 채 되지 않습니다.' },
    { type: 'item', depth: 900, kind: '생물', name: '대왕오징어 (Giant Squid)', art: ART.squid, fact: '몸길이 최대 13m, 눈 크기만 축구공만 한 심해의 거인입니다. 어둠 속 미세한 빛을 포착합니다.' },

    { type: 'zone', depth: 1000, zone: '점심해대', title: '점심해대 (Midnight Zone · 1,000m)', desc: '태양빛이 완전히 0%가 되는 영원한 어둠의 세계. 이제 탐조등이 켜집니다.' },
    { type: 'item', depth: 1200, kind: '기계', name: '핵잠수함 최대 작전 심도', art: ART.sub, fact: '현대 군용 잠수함들이 티타늄·고장력강 선체로 버틸 수 있는 극한의 수압 구간입니다.' },
    { type: 'item', depth: 1500, kind: '생물', name: '심해 초롱아귀 (Anglerfish)', art: ART.angler, fact: '이마에 달린 발광 박테리아 등불로 칠흑 같은 어둠 속에서 먹이를 유인합니다.' },
    { type: 'item', depth: 2250, kind: '생물', name: '향유고래 최대 잠수 기록', art: ART.whale, fact: '숨을 한 번 참고 90분 동안 버티며 대왕오징어와 사투를 벌이는 포유류 최강 잠수 기록입니다.' },
    { type: 'item', depth: 3000, kind: '생물', name: '덤보문어 (Dumbo Octopus)', art: ART.dumbo, fact: '귀처럼 생긴 지느러미를 펄럭이며 수압 300기압의 심해를 우아하게 헤엄칩니다.' },
    { type: 'item', depth: 3800, kind: '역사', landmark: true, name: '타이타닉호 침몰 지점 (3,800m)', art: ART.ship, fact: '1912년 침몰한 타이타닉호가 잠들어 있는 깊이입니다. 이곳의 수압은 381기압에 달합니다.' },

    { type: 'zone', depth: 4000, zone: '심해저대', title: '심해저대 (Abyssal Zone · 4,000m)', desc: '수온 2°C 안팎의 광활한 심해 평원. 지구 표면의 절반 가까이가 이 깊이에 있습니다.' },
    { type: 'item', depth: 4500, kind: '지질', name: '심해 열수구 (Hydrothermal Vent)', art: ART.vent, fact: '지각 틈에서 350°C의 뜨거운 광물 연기가 솟아오르며, 햇빛 없이도 독자적인 생태계를 이룹니다.' },

    { type: 'zone', depth: 6000, zone: '초심해대', title: '초심해대 (Hadal Zone · 6,000m)', desc: '그리스 신화 지하세계의 신 하데스(Hades)에서 이름을 딴 거대 해구 구간입니다.' },
    { type: 'item', depth: 8178, kind: '생물', name: '마리아나 꼼치 (Mariana Snailfish)', art: ART.snailfish, fact: '인류가 발견한 가장 깊은 곳에 사는 물고기입니다. 반투명한 몸과 유연한 뼈로 800기압을 견딥니다.' },
    { type: 'item', depth: 8849, kind: '크기 비교', landmark: true, name: '에베레스트 산 높이 (8,849m)', art: ART.mountain, fact: '세계 최고봉 에베레스트 산을 바다에 통째로 집어넣어도 정상 위로 물이 2km 넘게 남습니다.' }
  ];

  const abyssEl = document.getElementById('abyss');
  let itemIdx = 0;
  TIMELINE.forEach((entry) => {
    if (entry.type === 'zone') {
      const div = document.createElement('div');
      div.className = 'zone-divider';
      div.dataset.depth = String(entry.depth);
      div.innerHTML = `
        <span class="mono zone-divider__depth">${entry.depth.toLocaleString('ko-KR')} M</span>
        <h2 class="zone-divider__title">${entry.title}</h2>
        <p class="zone-divider__desc">${entry.desc}</p>
      `;
      abyssEl.appendChild(div);
    } else {
      const art = document.createElement('article');
      const isRight = itemIdx % 2 === 1;
      itemIdx += 1;
      art.className = `encounter${isRight ? ' encounter--right' : ''}${entry.landmark ? ' encounter--landmark' : ''}`;
      art.dataset.depth = String(entry.depth);
      art.innerHTML = `
        <div class="encounter__art">${entry.art}</div>
        <div>
          <div class="encounter__meta">
            <span class="mono encounter__depth">${entry.depth.toLocaleString('ko-KR')} m</span>
            <span class="encounter__kind">${entry.kind}</span>
          </div>
          <h3 class="encounter__name">${entry.name}</h3>
          <p class="encounter__fact">${entry.fact}</p>
        </div>
      `;
      abyssEl.appendChild(art);
    }
  });

  /* HUD & Depth Calculation */
  const hudDepth = document.getElementById('hud-depth');
  const hudAtm = document.getElementById('hud-atm');
  const hudTemp = document.getElementById('hud-temp');
  const hudZone = document.getElementById('hud-zone');
  const railFill = document.getElementById('rail-fill');
  const railPct = document.getElementById('rail-pct');
  const spotlight = document.getElementById('spotlight');
  const zPills = document.querySelectorAll('.z-pill');

  let currentDepth = 0;
  let lightEnabled = true;

  function getZoneName(d) {
    if (d < 200) return '표층대';
    if (d < 1000) return '중층대';
    if (d < 4000) return '점심해대';
    if (d < 6000) return '심해저대';
    return '초심해대';
  }

  function getTemp(d) {
    if (d < 200) return 22 - (d / 200) * 8;
    if (d < 1000) return 14 - ((d - 200) / 800) * 10;
    return Math.max(1.8, 4 - ((d - 1000) / 9928) * 2.2);
  }

  /* Build piecewise-linear depth anchors from actual DOM positions */
  let anchors = [];
  function buildAnchors() {
    const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    const list = [{ y: 0, d: 0 }];
    abyssEl.querySelectorAll('[data-depth]').forEach((el) => {
      const rect = el.getBoundingClientRect();
      const centerY = rect.top + window.scrollY - window.innerHeight * 0.45;
      const d = Number(el.dataset.depth);
      if (centerY > list[list.length - 1].y && d > list[list.length - 1].d) {
        list.push({ y: Math.min(maxScroll - 1, centerY), d });
      }
    });
    list.push({ y: maxScroll, d: 10928 });
    anchors = list;
  }

  function depthAtScroll(sy) {
    if (anchors.length < 2) buildAnchors();
    if (sy <= 0) return 0;
    const last = anchors[anchors.length - 1];
    if (sy >= last.y) return 10928;
    for (let i = 0; i < anchors.length - 1; i++) {
      const a = anchors[i];
      const b = anchors[i + 1];
      if (sy >= a.y && sy <= b.y) {
        const t = (sy - a.y) / Math.max(1, b.y - a.y);
        return Math.round(a.d + (b.d - a.d) * t);
      }
    }
    return 0;
  }

  function updateDepthFromScroll() {
    const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    const ratio = Math.max(0, Math.min(1, window.scrollY / maxScroll));
    currentDepth = depthAtScroll(window.scrollY);

    hudDepth.textContent = `${currentDepth.toLocaleString('ko-KR')} m`;
    hudAtm.textContent = `${(1 + currentDepth / 10).toFixed(1)} atm`;
    hudTemp.textContent = `${getTemp(currentDepth).toFixed(1)}°C`;
    hudZone.textContent = getZoneName(currentDepth);

    railFill.style.transform = `scaleY(${ratio})`;
    railPct.textContent = `${Math.round((currentDepth / 10928) * 100)}%`;

    // Enable submarine spotlight once entering the Midnight Zone (>= 1000m)
    spotlight.classList.toggle('is-on', lightEnabled && currentDepth >= 1000);

    // Highlight active quick-jump pill
    let activeIdx = 0;
    const marks = [0, 200, 1000, 3800, 6000, 10000];
    marks.forEach((m, i) => { if (currentDepth >= m) activeIdx = i; });
    zPills.forEach((p, i) => p.classList.toggle('is-active', i === activeIdx));
  }

  window.addEventListener('scroll', updateDepthFromScroll, { passive: true });

  /* Personal record: deepest point reached (saved on leave to avoid writing every frame) */
  let maxDepthReached = 0;
  window.addEventListener('scroll', () => { if (currentDepth > maxDepthReached) maxDepthReached = currentDepth; }, { passive: true });
  const saveDepth = () => {
    if (maxDepthReached > 0) window.WonderLab?.record({ depth: maxDepthReached }, (best, cur) => cur.depth > best.depth);
  };
  window.addEventListener('pagehide', saveDepth);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') saveDepth(); });

  document.getElementById('btn-share').addEventListener('click', () => {
    const d = currentDepth;
    const text = d < 5
      ? '해수면에서 마리아나 해구 바닥 10,928m까지 직접 잠수해 보세요.'
      : `지금 수심 ${d.toLocaleString('ko-KR')}m, 수압 ${(1 + d / 10).toFixed(0)}기압에 있어요. (${getZoneName(d)}) 마리아나 해구 바닥까지 같이 내려가 볼래요?`;
    window.WonderLab.share({ title: '심해 잠수 스크롤', text, url: new URL('./', window.location.href).href });
  });
  window.addEventListener('resize', () => { buildAnchors(); updateDepthFromScroll(); }, { passive: true });

  /* Spotlight Pointer Tracking */
  window.addEventListener('pointermove', (e) => {
    spotlight.style.setProperty('--mx', `${e.clientX}px`);
    spotlight.style.setProperty('--my', `${e.clientY}px`);
  }, { passive: true });

  /* Quick Jump & Dive Controls */
  function jumpToDepth(depth) {
    if (depth === 0) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    if (depth >= 10900) {
      document.getElementById('challenger-deep').scrollIntoView({ behavior: 'smooth' });
      return;
    }
    const target = abyssEl.querySelector(`[data-depth="${depth}"]`);
    if (target) {
      target.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }

  zPills.forEach((p) => {
    p.addEventListener('click', () => jumpToDepth(Number(p.dataset.depth)));
  });

  document.getElementById('btn-start-dive').addEventListener('click', () => {
    window.scrollBy({ top: window.innerHeight * 0.85, behavior: 'smooth' });
  });

  document.getElementById('btn-resurface').addEventListener('click', () => {
    autoDive = false;
    autoBtn.setAttribute('aria-pressed', 'false');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });

  /* Auto-Dive Cruise Mode */
  const autoBtn = document.getElementById('btn-auto-dive');
  let autoDive = false;
  autoBtn.addEventListener('click', () => {
    autoDive = !autoDive;
    autoBtn.setAttribute('aria-pressed', String(autoDive));
    autoBtn.textContent = autoDive ? '자동 잠수 중지' : '자동 잠수';
  });
  window.addEventListener('wheel', () => { if (autoDive) { autoDive = false; autoBtn.setAttribute('aria-pressed', 'false'); autoBtn.textContent = '자동 잠수'; } }, { passive: true });
  window.addEventListener('touchstart', () => { if (autoDive) { autoDive = false; autoBtn.setAttribute('aria-pressed', 'false'); autoBtn.textContent = '자동 잠수'; } }, { passive: true });

  /* Light & Sonar Audio Controls */
  const lightBtn = document.getElementById('btn-light');
  lightBtn.addEventListener('click', () => {
    lightEnabled = !lightEnabled;
    lightBtn.setAttribute('aria-pressed', String(lightEnabled));
    updateDepthFromScroll();
  });

  const sonarBtn = document.getElementById('btn-sonar');
  let sonarOn = false;
  let audioCtx = null;
  let sonarInterval = null;

  function playSonarPing() {
    if (!sonarOn || !audioCtx) return;
    const now = audioCtx.currentTime;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = 'sine';
    // Deeper water -> lower sonar resonance
    const freq = Math.max(480, 1280 - (currentDepth / 10928) * 760);
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(0.06, now + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.0005, now + 1.4);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start(now);
    osc.stop(now + 1.45);
  }

  sonarBtn.addEventListener('click', () => {
    sonarOn = !sonarOn;
    sonarBtn.setAttribute('aria-pressed', String(sonarOn));
    if (sonarOn) {
      if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      if (audioCtx.state === 'suspended') audioCtx.resume();
      playSonarPing();
      sonarInterval = setInterval(playSonarPing, 3400);
    } else if (sonarInterval) {
      clearInterval(sonarInterval);
      sonarInterval = null;
    }
  });

  /* Full-Viewport Ocean Canvas (Water gradient + Caustic rays + Bubbles / Bioluminescence) */
  const canvas = document.getElementById('ocean-canvas');
  const ctx = canvas.getContext('2d');
  let cw = 0;
  let ch = 0;

  function resizeCanvas() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    cw = window.innerWidth;
    ch = window.innerHeight;
    canvas.width = cw * dpr;
    canvas.height = ch * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  resizeCanvas();
  window.addEventListener('resize', resizeCanvas);

  const particles = Array.from({ length: 65 }, () => ({
    x: Math.random(),
    y: Math.random(),
    r: 1 + Math.random() * 2.5,
    vy: 0.015 + Math.random() * 0.04,
    phase: Math.random() * Math.PI * 2
  }));

  function lerp(a, b, t) { return a + (b - a) * t; }
  function lerpRgb(c1, c2, t) {
    return `rgb(${Math.round(lerp(c1[0], c2[0], t))}, ${Math.round(lerp(c1[1], c2[1], t))}, ${Math.round(lerp(c1[2], c2[2], t))})`;
  }

  function getOceanColors(depth) {
    const stops = [
      { d: 0, top: [14, 148, 186], bot: [9, 98, 142] },
      { d: 200, top: [10, 74, 128], bot: [7, 42, 86] },
      { d: 1000, top: [6, 24, 54], bot: [4, 14, 34] },
      { d: 4000, top: [3, 9, 22], bot: [2, 5, 13] },
      { d: 10928, top: [1, 3, 8], bot: [0, 1, 4] }
    ];
    for (let i = 0; i < stops.length - 1; i++) {
      if (depth <= stops[i + 1].d) {
        const t = (depth - stops[i].d) / (stops[i + 1].d - stops[i].d);
        return [lerpRgb(stops[i].top, stops[i + 1].top, t), lerpRgb(stops[i].bot, stops[i + 1].bot, t)];
      }
    }
    return ['rgb(1,3,8)', 'rgb(0,1,4)'];
  }

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let lastTs = 0;

  function tick(ts) {
    if (!lastTs) lastTs = ts;
    const dt = Math.min((ts - lastTs) / 1000, 0.05);
    lastTs = ts;

    if (autoDive) {
      window.scrollBy(0, 160 * dt);
      if (window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2) {
        autoDive = false;
        autoBtn.setAttribute('aria-pressed', 'false');
        autoBtn.textContent = '자동 잠수';
      }
    }

    const [cTop, cBot] = getOceanColors(currentDepth);
    const grad = ctx.createLinearGradient(0, 0, 0, ch);
    grad.addColorStop(0, cTop);
    grad.addColorStop(1, cBot);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, cw, ch);

    // Sunbeams near the surface (0m -> 260m)
    if (currentDepth < 260) {
      const sunAlpha = (1 - currentDepth / 260) * 0.16;
      ctx.save();
      for (let i = 0; i < 5; i++) {
        const sway = reducedMotion ? 0 : Math.sin(ts * 0.0005 + i) * 28;
        const rx = (cw / 5) * i + cw * 0.1 + sway;
        const beamGrad = ctx.createLinearGradient(rx, 0, rx + 70, ch * 0.85);
        beamGrad.addColorStop(0, `rgba(215, 250, 255, ${sunAlpha})`);
        beamGrad.addColorStop(1, 'rgba(215, 250, 255, 0)');
        ctx.fillStyle = beamGrad;
        ctx.beginPath();
        ctx.moveTo(rx - 30, 0);
        ctx.lineTo(rx + 40, 0);
        ctx.lineTo(rx + 140, ch * 0.9);
        ctx.lineTo(rx - 10, ch * 0.9);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }

    // Bubbles (shallow) -> Bioluminescent marine snow (deep)
    const isDeep = currentDepth >= 1000;
    particles.forEach((p) => {
      if (!reducedMotion) {
        p.y -= p.vy * dt * (isDeep ? 0.35 : 1);
        if (p.y < -0.02) {
          p.y = 1.02;
          p.x = Math.random();
        }
      }
      const px = p.x * cw + Math.sin(ts * 0.001 + p.phase) * 8;
      const py = p.y * ch;
      if (isDeep) {
        const glow = 0.25 + 0.55 * (0.5 + 0.5 * Math.sin(ts * 0.002 + p.phase));
        ctx.fillStyle = p.phase > 3.1 ? `rgba(56, 232, 255, ${glow})` : `rgba(196, 181, 253, ${glow * 0.7})`;
        ctx.beginPath();
        ctx.arc(px, py, p.r, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.strokeStyle = 'rgba(224, 249, 255, 0.32)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(px, py, p.r + 0.8, 0, Math.PI * 2);
        ctx.stroke();
      }
    });

    requestAnimationFrame(tick);
  }

  updateDepthFromScroll();
  requestAnimationFrame(tick);
})();
