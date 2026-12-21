(() => {
  /* 32 Scale objects across 42 orders of magnitude.
   * log = log10(size in metres). ext = horizontal footprint of the artwork relative to its radius
   * (used to space the line-up so neighbours never overlap). */
  const OBJECTS = [
    { log: -14.77, era: '양자 세계', name: '양성자', size: '약 1.7 fm (10⁻¹⁵ m)', color: '#38bdf8', kind: 'proton', ext: 1.2, fact: '원자핵을 이루는 입자. 원자를 축구장만큼 키워도 양성자는 한가운데 놓인 개미 한 마리 크기입니다.' },
    { log: -10.0, era: '원자 세계', name: '수소 원자', size: '약 0.1 nm', color: '#60a5fa', kind: 'atom', fact: '우주에서 가장 흔한 원소. 부피의 99.9999999999%가 텅 빈 공간입니다.' },
    { log: -8.7, era: '분자 세계', name: 'DNA 이중나선 폭', size: '약 2 nm', color: '#a78bfa', kind: 'dna', ext: 0.7, fact: '세포 하나에 든 DNA를 한 줄로 펴면 약 2m. 이 가느다란 실에 생명의 설계도가 적혀 있습니다.' },
    { log: -7.0, era: '미시 세계', name: '코로나바이러스', size: '약 100 nm', color: '#f472b6', kind: 'virus', fact: '광학 현미경으로는 보이지 않습니다. 빛의 파장(400~700nm)보다 작기 때문입니다.' },
    { log: -5.1, era: '세포 세계', name: '적혈구', size: '약 8 µm', color: '#ef4444', kind: 'rbc', fact: '몸속에 약 25조 개. 골수에서 1초에 약 200만 개씩 새로 만들어집니다.' },
    { log: -4.0, era: '미시 세계', name: '머리카락 굵기', size: '약 0.1 mm', color: '#d4a373', kind: 'hair', ext: 0.8, fact: '맨눈으로 겨우 구분할 수 있는 굵기. 적혈구 열 개쯤을 나란히 놓은 폭입니다.' },
    { log: -2.22, era: '일상 세계', name: '쌀알 한 톨', size: '약 6 mm', color: '#fef3c7', kind: 'rice', fact: '밥 한 공기(약 210g)에는 쌀알이 대략 7,000~9,000톨 들어 있습니다.' },
    { log: -2.0, era: '일상 세계', name: '무당벌레', size: '약 1 cm', color: '#ef4444', kind: 'bug', fact: '손가락 끝마디에 쏙 올라가는 크기. 진딧물을 하루 수십 마리씩 먹어 치웁니다.' },
    { log: -1.13, era: '일상 세계', name: '야구공', size: '지름 7.4 cm', color: '#f8fafc', kind: 'ball', fact: '시속 150km 직구가 홈플레이트까지 가는 데 걸리는 시간은 약 0.4초입니다.' },
    { log: 0.23, era: '일상 세계', name: '사람', size: '1.7 m', color: '#38bdf8', kind: 'human', ext: 0.8, fact: '여기가 기준점입니다. 아래로 당기면 원자 속으로, 위로 밀면 우주 끝까지 갑니다.' },
    { log: 1.48, era: '지구 생물', name: '대왕고래', size: '약 30 m', color: '#60a5fa', kind: 'whale', fact: '지구 역사상 가장 큰 동물. 심장 하나가 소형차만 합니다.' },
    { log: 2.02, era: '건축·공간', name: '축구장', size: '105 m', color: '#22c55e', kind: 'field', fact: '국제 규격 경기장의 길이. 대왕고래 세 마리 반이 일렬로 들어갑니다.' },
    { log: 2.74, era: '초고층', name: '롯데월드타워', size: '555 m', color: '#fbbf24', kind: 'tower', ext: 0.4, fact: '123층, 대한민국에서 가장 높은 건물. 엘리베이터로 전망대까지 약 1분입니다.' },
    { log: 3.95, era: '지형', name: '에베레스트 산', size: '해발 8,849 m', color: '#e2e8f0', kind: 'mountain', fact: '지구에서 가장 높은 산. 정상의 공기는 해수면의 3분의 1밖에 되지 않습니다.' },
    { log: 5.51, era: '국가 스케일', name: '서울–부산 직선거리', size: '약 325 km', color: '#34d399', kind: 'korea', fact: 'KTX로 약 2시간 반. 빛은 이 거리를 0.001초 만에 지나갑니다.' },
    { log: 6.54, era: '천체', name: '달', size: '지름 3,474 km', color: '#cbd5e1', kind: 'moon', fact: '지구 지름의 약 4분의 1. 인류가 직접 발을 디딘 유일한 다른 천체입니다.' },
    { log: 7.11, era: '행성', name: '지구', size: '지름 12,742 km', color: '#38bdf8', kind: 'earth', ext: 1.2, fact: '80억 명이 사는 행성. 빛은 지구 지름을 0.04초 만에 통과합니다.' },
    { log: 8.16, era: '행성', name: '목성', size: '지름 142,984 km', color: '#f59e0b', kind: 'jupiter', fact: '태양계 최대 행성. 지구가 1,300개 넘게 들어갑니다.' },
    { log: 9.14, era: '항성', name: '태양', size: '지름 139만 km', color: '#facc15', kind: 'sun', ext: 1.5, fact: '태양계 전체 질량의 99.86%. 지구 109개를 나란히 세워야 지름이 됩니다.' },
    { log: 10.38, era: '극한 천체', name: '궁수자리 A* 블랙홀', size: '사건의 지평선 약 2,400만 km', color: '#fb923c', kind: 'blackhole', ext: 1.4, fact: '우리 은하 중심의 초대질량 블랙홀. 질량은 태양의 약 400만 배입니다.' },
    { log: 11.48, era: '태양계', name: '지구 공전 궤도', size: '지름 약 3억 km (2 AU)', color: '#60a5fa', kind: 'orbit_earth', fact: '지구는 이 궤도를 초속 약 30km로 1년에 한 바퀴 돕니다.' },
    { log: 12.95, era: '태양계', name: '해왕성 공전 궤도', size: '지름 약 90억 km (60 AU)', color: '#818cf8', kind: 'orbit_neptune', fact: '태양빛이 해왕성까지 가는 데 약 4시간 걸립니다.' },
    { log: 13.4, era: '인류의 흔적', name: '보이저 1호까지 거리', size: '약 250억 km (167 AU)', color: '#e2e8f0', kind: 'probe', ext: 1.05, fact: '1977년에 떠난, 사람이 만든 가장 먼 물체. 지금 보낸 전파가 닿는 데 하루 가까이 걸립니다.' },
    { log: 15.98, era: '성간 공간', name: '1광년', size: '약 9.46조 km', color: '#c084fc', kind: 'lightyear', fact: '빛이 1년 동안 쉬지 않고 날아가는 거리입니다.' },
    { log: 16.6, era: '성간 공간', name: '가장 가까운 별까지', size: '4.24 광년 (프록시마 센타우리)', color: '#fca5a5', kind: 'span', ext: 1.05, fact: '태양 다음으로 가까운 별. 보이저 1호의 속도로 가면 7만 년 넘게 걸립니다.' },
    { log: 17.36, era: '성운', name: '오리온 대성운', size: '약 24 광년', color: '#f472b6', kind: 'nebula', fact: '별이 태어나는 가스 구름. 겨울밤 오리온자리 칼 부분에 맨눈으로도 희미하게 보입니다.' },
    { log: 18.15, era: '성단', name: '오메가 센타우리 구상성단', size: '약 150 광년', color: '#fde68a', kind: 'globular', fact: '수백만 개의 늙은 별이 공처럼 뭉친 성단. 우리 은하에서 가장 큰 구상성단입니다.' },
    { log: 20.98, era: '은하', name: '우리 은하', size: '약 10만 광년', color: '#93c5fd', kind: 'galaxy', fact: '1,000억~4,000억 개의 별이 도는 막대나선은하. 태양은 중심에서 약 2만 6천 광년 떨어져 있습니다.' },
    { log: 21.32, era: '은하', name: '안드로메다 은하', size: '약 22만 광년', color: '#c4b5fd', kind: 'andromeda', fact: '맨눈으로 보이는 가장 먼 천체. 수십억 년 뒤 우리 은하와 충돌할 가능성이 있습니다.' },
    { log: 22.98, era: '은하군', name: '국부은하군', size: '약 1,000만 광년', color: '#a5b4fc', kind: 'localgroup', fact: '우리 은하와 안드로메다를 포함해 80개 이상의 은하가 중력으로 묶인 동네입니다.' },
    { log: 24.02, era: '초은하단', name: '처녀자리 초은하단', size: '약 1.1억 광년', color: '#fbbf24', kind: 'cluster', fact: '은하군과 은하단 100여 개가 모인 거대 구조. 국부은하군은 그 변두리에 있습니다.' },
    { log: 26.94, era: '우주 끝', name: '관측 가능한 우주', size: '지름 약 930억 광년', color: '#38bdf8', kind: 'universe', fact: '빅뱅 이후 빛이 우리에게 닿을 수 있는 경계. 그 안에 수천억 개의 은하가 있습니다.' }
  ];
  const MIN_EXP = -15;
  const MAX_EXP = 27.2;

  /* Precomputed Deterministic Particle Sets for Rich Galaxy / Nebula / Cluster / Web Graphics */
  function seeded(seed) {
    let s = seed;
    return () => {
      s = (s * 1664525 + 1013904223) % 4294967296;
      return s / 4294967296;
    };
  }

  const rngG = seeded(42);
  const GALAXY_STARS = Array.from({ length: 340 }, (_, i) => {
    const arm = i % 4;
    const t = Math.pow(rngG(), 0.72) * 4.6;
    const spread = (rngG() - 0.5) * (0.28 + t * 0.08);
    const rad = t / 4.6;
    const ang = t * 1.15 + (arm * Math.PI) / 2 + spread;
    return {
      x: Math.cos(ang) * rad,
      y: Math.sin(ang) * rad * 0.56,
      r: 0.004 + rngG() * 0.012,
      hue: rngG() > 0.7 ? '#fde68a' : (rngG() > 0.4 ? '#bae6fd' : '#e0e7ff'),
      a: 0.35 + rngG() * 0.65
    };
  });

  const rngC = seeded(99);
  const CLUSTER_NODES = Array.from({ length: 42 }, () => {
    const a = rngC() * Math.PI * 2;
    const d = Math.pow(rngC(), 0.65) * 0.88;
    return { x: Math.cos(a) * d, y: Math.sin(a) * d * 0.8, r: 0.014 + rngC() * 0.025 };
  });

  const rngM = seeded(17);
  const MOON_CRATERS = Array.from({ length: 18 }, () => {
    const a = rngM() * Math.PI * 2;
    const d = Math.sqrt(rngM()) * 0.74;
    return { x: Math.cos(a) * d, y: Math.sin(a) * d, r: 0.05 + rngM() * 0.13 };
  });


  const rngGl = seeded(7);
  const GLOBULAR_STARS = Array.from({ length: 260 }, () => {
    const a = rngGl() * Math.PI * 2;
    const d = Math.pow(rngGl(), 1.8) * 0.92;
    return { x: Math.cos(a) * d, y: Math.sin(a) * d, r: 0.004 + rngGl() * 0.01, a: 0.4 + rngGl() * 0.6, hue: rngGl() > 0.6 ? '#fde68a' : '#fff7ed' };
  });

  const rngD = seeded(23);
  const DWARF_GALAXIES = Array.from({ length: 46 }, () => {
    const a = rngD() * Math.PI * 2;
    const d = 0.1 + Math.pow(rngD(), 0.8) * 0.8;
    return { x: Math.cos(a) * d, y: Math.sin(a) * d * 0.85, r: 0.004 + rngD() * 0.01, a: 0.3 + rngD() * 0.5 };
  });

  /* DOM refs */
  const canvas = document.getElementById('scale-canvas');
  const ctx = canvas.getContext('2d');
  const slider = document.getElementById('zoom-slider');
  const hudExp = document.getElementById('hud-exp');
  const infoEra = document.getElementById('info-era');
  const infoName = document.getElementById('info-name');
  const infoSize = document.getElementById('info-size');
  const infoRatio = document.getElementById('info-ratio');
  const infoFact = document.getElementById('info-fact');
  const autoBtn = document.getElementById('btn-auto');
  const jumpPills = document.querySelectorAll('.j-pill');

  let cw = 0;
  let ch = 0;
  let currentExp = 0.23;
  let targetExp = 0.23;
  let autoZoom = false;

  const stars = Array.from({ length: 160 }, () => ({
    x: Math.random() - 0.5,
    y: Math.random() - 0.5,
    z: Math.random(),
    r: 0.5 + Math.random() * 1.5,
    p: Math.random() * Math.PI * 2,
    tint: Math.random() > 0.8 ? '#fde68a' : (Math.random() > 0.5 ? '#bae6fd' : '#ffffff')
  }));

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    cw = window.innerWidth;
    ch = window.innerHeight;
    canvas.width = cw * dpr;
    canvas.height = ch * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  resize();
  window.addEventListener('resize', resize);

  const supMap = { '-': '⁻', '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴', '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹', '.': '·' };
  const toSup = (str) => str.split('').map((c) => supMap[c] || c).join('');

  function formatHumanRatio(log) {
    const diff = log - 0.23;
    if (Math.abs(diff) < 0.08) return '기준 크기 (×1)';
    const abs = Math.abs(diff);
    if (abs < 3.2) {
      const factor = Math.pow(10, abs);
      const rounded = factor >= 10 ? Math.round(factor).toLocaleString('ko-KR') : factor.toFixed(1);
      return diff > 0 ? `사람의 약 ${rounded}배` : `사람의 1/${rounded}`;
    }
    return diff > 0 ? `사람의 10${toSup(String(Math.round(abs)))}배` : `사람의 10${toSup('-' + String(Math.round(abs)))}배`;
  }

  function nearestObject(exp) {
    let best = OBJECTS[0];
    let bestD = Infinity;
    for (const o of OBJECTS) {
      const d = Math.abs(o.log - exp);
      if (d < bestD) { bestD = d; best = o; }
    }
    return best;
  }

  /* ==============================================================
   * HIGH-DETAIL PROCEDURAL ARTWORK FOR ALL OBJECTS
   * ============================================================ */
  function drawObject(obj, r, cx, cy, ts) {
    ctx.save();
    ctx.translate(cx, cy);

    switch (obj.kind) {
      case 'proton': {
        // Gluon quantum halo
        const halo = ctx.createRadialGradient(0, 0, r * 0.1, 0, 0, r * 1.15);
        halo.addColorStop(0, 'rgba(56,189,248,0.45)');
        halo.addColorStop(0.65, 'rgba(14,165,233,0.18)');
        halo.addColorStop(1, 'rgba(14,165,233,0)');
        ctx.fillStyle = halo;
        ctx.beginPath(); ctx.arc(0, 0, r * 1.15, 0, Math.PI * 2); ctx.fill();

        const qs = [0, 2.094, 4.188].map((a, i) => ({
          x: Math.cos(a + ts * 0.0016) * r * 0.42,
          y: Math.sin(a + ts * 0.0016) * r * 0.42,
          col: i < 2 ? '#38bdf8' : '#fbbf24'
        }));
        // Shimmering gluon flux tubes
        ctx.strokeStyle = 'rgba(186,230,253,0.65)';
        ctx.lineWidth = Math.max(1.5, r * 0.045);
        ctx.beginPath();
        ctx.moveTo(qs[0].x, qs[0].y); ctx.lineTo(qs[1].x, qs[1].y);
        ctx.lineTo(qs[2].x, qs[2].y); ctx.closePath();
        ctx.stroke();

        qs.forEach((q) => {
          const g = ctx.createRadialGradient(q.x - r * 0.05, q.y - r * 0.05, r * 0.02, q.x, q.y, r * 0.24);
          g.addColorStop(0, '#ffffff');
          g.addColorStop(0.5, q.col);
          g.addColorStop(1, 'rgba(15,23,42,0.1)');
          ctx.fillStyle = g;
          ctx.beginPath(); ctx.arc(q.x, q.y, r * 0.24, 0, Math.PI * 2); ctx.fill();
        });
        break;
      }

      case 'atom': {
        // Volumetric electron probability cloud
        const cloud = ctx.createRadialGradient(0, 0, r * 0.05, 0, 0, r);
        cloud.addColorStop(0, 'rgba(147,197,253,0.42)');
        cloud.addColorStop(0.45, 'rgba(56,189,248,0.14)');
        cloud.addColorStop(1, 'rgba(56,189,248,0)');
        ctx.fillStyle = cloud;
        ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();

        for (let i = 0; i < 3; i++) {
          ctx.save();
          ctx.rotate((i * Math.PI) / 3 + ts * 0.00035 * (i % 2 === 0 ? 1 : -1));
          ctx.strokeStyle = 'rgba(125,211,252,0.55)';
          ctx.lineWidth = Math.max(1, r * 0.018);
          ctx.beginPath(); ctx.ellipse(0, 0, r * 0.94, r * 0.34, 0, 0, Math.PI * 2); ctx.stroke();
          // Orbiting electron
          const ea = ts * 0.002 + i * 2.1;
          const ex = Math.cos(ea) * r * 0.94;
          const ey = Math.sin(ea) * r * 0.34;
          ctx.fillStyle = '#e0f2fe';
          ctx.beginPath(); ctx.arc(ex, ey, Math.max(2, r * 0.045), 0, Math.PI * 2); ctx.fill();
          ctx.restore();
        }
        const nuc = ctx.createRadialGradient(0, 0, 0, 0, 0, Math.max(4, r * 0.12));
        nuc.addColorStop(0, '#ffffff');
        nuc.addColorStop(0.5, '#38bdf8');
        nuc.addColorStop(1, 'rgba(56,189,248,0)');
        ctx.fillStyle = nuc;
        ctx.beginPath(); ctx.arc(0, 0, Math.max(4, r * 0.12), 0, Math.PI * 2); ctx.fill();
        break;
      }

      case 'dna': {
        // 3D depth-sorted double helix
        const steps = 22;
        const rot = ts * 0.0012;
        for (let i = 0; i < steps; i++) {
          const t = (i / (steps - 1)) * 2 - 1;
          const y = t * r * 0.95;
          const phase = t * Math.PI * 2.2 + rot;
          const x = Math.sin(phase) * r * 0.56;
          const z = Math.cos(phase);
          // Base-pair rung
          ctx.strokeStyle = i % 2 === 0 ? 'rgba(56,189,248,0.65)' : 'rgba(244,114,182,0.65)';
          ctx.lineWidth = Math.max(1.5, r * 0.035);
          ctx.beginPath(); ctx.moveTo(-x, y); ctx.lineTo(x, y); ctx.stroke();

          // Back/front backbone nodes with depth sizing
          const rA = Math.max(2, r * (0.055 + z * 0.02));
          const rB = Math.max(2, r * (0.055 - z * 0.02));
          ctx.fillStyle = '#c4b5fd';
          ctx.beginPath(); ctx.arc(x, y, rA, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#67e8f9';
          ctx.beginPath(); ctx.arc(-x, y, rB, 0, Math.PI * 2); ctx.fill();
        }
        break;
      }

      case 'virus': {
        const capR = r * 0.68;
        // Crown spike proteins
        for (let i = 0; i < 16; i++) {
          const a = (i * Math.PI * 2) / 16 + ts * 0.00015;
          const x1 = Math.cos(a) * capR * 0.92;
          const y1 = Math.sin(a) * capR * 0.92;
          const x2 = Math.cos(a) * r * 0.96;
          const y2 = Math.sin(a) * r * 0.96;
          ctx.strokeStyle = '#db2777';
          ctx.lineWidth = Math.max(1.5, r * 0.045);
          ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
          ctx.fillStyle = '#f9a8d4';
          ctx.beginPath(); ctx.arc(x2, y2, r * 0.075, 0, Math.PI * 2); ctx.fill();
        }
        // 3D shaded capsid sphere
        const g = ctx.createRadialGradient(-capR * 0.3, -capR * 0.3, capR * 0.08, 0, 0, capR);
        g.addColorStop(0, '#fbcfe8');
        g.addColorStop(0.45, '#ec4899');
        g.addColorStop(1, '#500724');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(0, 0, capR, 0, Math.PI * 2); ctx.fill();
        break;
      }

      case 'rbc': {
        // Photorealistic biconcave red blood cell
        const outer = ctx.createRadialGradient(-r * 0.25, -r * 0.25, r * 0.1, 0, 0, r);
        outer.addColorStop(0, '#fca5a5');
        outer.addColorStop(0.45, '#dc2626');
        outer.addColorStop(0.85, '#991b1b');
        outer.addColorStop(1, '#450a0a');
        ctx.fillStyle = outer;
        ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();

        // Concave dimple
        const inner = ctx.createRadialGradient(r * 0.12, r * 0.12, r * 0.04, 0, 0, r * 0.56);
        inner.addColorStop(0, '#450a0a');
        inner.addColorStop(0.65, '#7f1d1d');
        inner.addColorStop(1, 'rgba(220,38,38,0)');
        ctx.fillStyle = inner;
        ctx.beginPath(); ctx.arc(0, 0, r * 0.56, 0, Math.PI * 2); ctx.fill();
        break;
      }

      case 'hair': {
        // Glossy cylindrical keratin hair shaft with cuticle scales
        ctx.save();
        ctx.rotate(-0.35);
        const w = r * 0.65;
        const h = r * 1.9;
        const g = ctx.createLinearGradient(-w, 0, w, 0);
        g.addColorStop(0, '#2c1810');
        g.addColorStop(0.32, '#8d5524');
        g.addColorStop(0.48, '#e6be8a');
        g.addColorStop(0.75, '#5c3317');
        g.addColorStop(1, '#1a0e09');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.roundRect(-w, -h / 2, w * 2, h, w * 0.4); ctx.fill();
        // Cuticle scale arcs
        ctx.strokeStyle = 'rgba(255,235,205,0.22)';
        ctx.lineWidth = Math.max(1, r * 0.015);
        for (let y = -h * 0.4; y < h * 0.45; y += r * 0.22) {
          ctx.beginPath(); ctx.moveTo(-w * 0.9, y); ctx.quadraticCurveTo(0, y + r * 0.14, w * 0.9, y); ctx.stroke();
        }
        ctx.restore();
        break;
      }

      case 'rice': {
        ctx.save();
        ctx.rotate(-0.45);
        const g = ctx.createRadialGradient(-r * 0.25, -r * 0.18, r * 0.05, 0, 0, r);
        g.addColorStop(0, '#ffffff');
        g.addColorStop(0.55, '#fef3c7');
        g.addColorStop(1, '#d6c39c');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.ellipse(0, 0, r * 0.95, r * 0.44, 0, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
        break;
      }

      case 'bug': {
        // Glossy lacquered ladybug
        // Head
        ctx.fillStyle = '#18181b';
        ctx.beginPath(); ctx.arc(0, -r * 0.64, r * 0.32, 0, Math.PI * 2); ctx.fill();
        // Antennae
        ctx.strokeStyle = '#52525b';
        ctx.lineWidth = Math.max(1.5, r * 0.03);
        ctx.beginPath();
        ctx.moveTo(-r * 0.12, -r * 0.85); ctx.quadraticCurveTo(-r * 0.3, -r * 1.05, -r * 0.42, -r * 0.98);
        ctx.moveTo(r * 0.12, -r * 0.85); ctx.quadraticCurveTo(r * 0.3, -r * 1.05, r * 0.42, -r * 0.98);
        ctx.stroke();
        // Red shell dome
        const g = ctx.createRadialGradient(-r * 0.25, -r * 0.2, r * 0.06, 0, r * 0.05, r * 0.82);
        g.addColorStop(0, '#ff6b6b');
        g.addColorStop(0.45, '#dc2626');
        g.addColorStop(1, '#7f1d1d');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.ellipse(0, r * 0.06, r * 0.72, r * 0.78, 0, 0, Math.PI * 2); ctx.fill();
        // Center seam & spots
        ctx.strokeStyle = '#18181b';
        ctx.lineWidth = Math.max(1.5, r * 0.035);
        ctx.beginPath(); ctx.moveTo(0, -r * 0.68); ctx.lineTo(0, r * 0.84); ctx.stroke();
        ctx.fillStyle = '#18181b';
        [[-0.32, -0.22], [0.32, -0.22], [-0.42, 0.16], [0.42, 0.16], [-0.22, 0.48], [0.22, 0.48]].forEach(([sx, sy]) => {
          ctx.beginPath(); ctx.arc(sx * r, sy * r, r * 0.11, 0, Math.PI * 2); ctx.fill();
        });
        // Gloss highlight
        ctx.fillStyle = 'rgba(255,255,255,0.28)';
        ctx.beginPath(); ctx.ellipse(-r * 0.26, -r * 0.25, r * 0.18, r * 0.09, -0.5, 0, Math.PI * 2); ctx.fill();
        break;
      }

      case 'ball': {
        // Detailed stitched baseball
        const g = ctx.createRadialGradient(-r * 0.3, -r * 0.3, r * 0.08, 0, 0, r);
        g.addColorStop(0, '#ffffff');
        g.addColorStop(0.65, '#e2e8f0');
        g.addColorStop(1, '#94a3b8');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
        ctx.save();
        ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.clip();
        ctx.strokeStyle = '#dc2626';
        ctx.lineWidth = Math.max(1.5, r * 0.045);
        ctx.setLineDash([r * 0.09, r * 0.06]);
        ctx.beginPath(); ctx.arc(-r * 0.85, 0, r * 0.72, -0.9, 0.9); ctx.stroke();
        ctx.beginPath(); ctx.arc(r * 0.85, 0, r * 0.72, Math.PI - 0.9, Math.PI + 0.9); ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
        break;
      }

      case 'human': {
        // Vitruvian luminous silhouette + height caliper
        ctx.strokeStyle = 'rgba(56,189,248,0.4)';
        ctx.lineWidth = Math.max(1, r * 0.015);
        // Height gauge line on left
        ctx.beginPath();
        ctx.moveTo(-r * 0.65, -r * 0.92); ctx.lineTo(-r * 0.65, r * 0.92);
        ctx.moveTo(-r * 0.75, -r * 0.92); ctx.lineTo(-r * 0.55, -r * 0.92);
        ctx.moveTo(-r * 0.75, r * 0.92); ctx.lineTo(-r * 0.55, r * 0.92);
        ctx.stroke();

        const g = ctx.createLinearGradient(0, -r * 0.9, 0, r * 0.9);
        g.addColorStop(0, '#bae6fd');
        g.addColorStop(0.5, '#38bdf8');
        g.addColorStop(1, '#0284c7');
        ctx.fillStyle = g;
        // Head
        ctx.beginPath(); ctx.arc(0, -r * 0.74, r * 0.16, 0, Math.PI * 2); ctx.fill();
        // Torso & shoulders
        ctx.beginPath();
        ctx.roundRect(-r * 0.24, -r * 0.53, r * 0.48, r * 0.64, r * 0.14);
        ctx.fill();
        // Arms
        ctx.beginPath();
        ctx.roundRect(-r * 0.40, -r * 0.48, r * 0.13, r * 0.62, r * 0.06);
        ctx.roundRect(r * 0.27, -r * 0.48, r * 0.13, r * 0.62, r * 0.06);
        ctx.fill();
        // Legs
        ctx.beginPath();
        ctx.roundRect(-r * 0.21, r * 0.08, r * 0.17, r * 0.84, r * 0.07);
        ctx.roundRect(r * 0.04, r * 0.08, r * 0.17, r * 0.84, r * 0.07);
        ctx.fill();
        break;
      }

      case 'whale': {
        const g = ctx.createLinearGradient(0, -r * 0.35, 0, r * 0.35);
        g.addColorStop(0, '#38bdf8');
        g.addColorStop(0.55, '#1d4ed8');
        g.addColorStop(1, '#93c5fd');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.moveTo(-r * 0.92, -r * 0.04);
        ctx.quadraticCurveTo(-r * 0.45, -r * 0.38, r * 0.32, -r * 0.18);
        ctx.quadraticCurveTo(r * 0.68, -r * 0.08, r * 0.85, -r * 0.24);
        ctx.lineTo(r * 0.96, -r * 0.02);
        ctx.lineTo(r * 0.84, r * 0.20);
        ctx.quadraticCurveTo(r * 0.65, r * 0.04, r * 0.24, r * 0.18);
        ctx.quadraticCurveTo(-r * 0.45, r * 0.34, -r * 0.92, -r * 0.04);
        ctx.closePath();
        ctx.fill();
        // Eye
        ctx.fillStyle = '#0f172a';
        ctx.beginPath(); ctx.arc(-r * 0.62, -r * 0.04, Math.max(1.5, r * 0.025), 0, Math.PI * 2); ctx.fill();
        break;
      }

      case 'field': {
        const fw = r * 1.85;
        const fh = r * 1.22;
        ctx.save();
        ctx.beginPath(); ctx.roundRect(-fw / 2, -fh / 2, fw, fh, r * 0.06); ctx.clip();
        // Alternating mowed emerald grass stripes
        for (let i = 0; i < 10; i++) {
          ctx.fillStyle = i % 2 === 0 ? '#15803d' : '#16a34a';
          ctx.fillRect(-fw / 2 + (i * fw) / 10, -fh / 2, fw / 10 + 1, fh);
        }
        // White pitch markings
        ctx.strokeStyle = 'rgba(255,255,255,0.88)';
        ctx.lineWidth = Math.max(1.2, r * 0.02);
        ctx.strokeRect(-fw * 0.45, -fh * 0.43, fw * 0.9, fh * 0.86);
        ctx.beginPath(); ctx.moveTo(0, -fh * 0.43); ctx.lineTo(0, fh * 0.43); ctx.stroke();
        ctx.beginPath(); ctx.arc(0, 0, fh * 0.16, 0, Math.PI * 2); ctx.stroke();
        ctx.strokeRect(-fw * 0.45, -fh * 0.22, fw * 0.14, fh * 0.44);
        ctx.strokeRect(fw * 0.31, -fh * 0.22, fw * 0.14, fh * 0.44);
        ctx.restore();
        break;
      }

      case 'tower': {
        // Tapered glass skyscraper with diagrid reflection & spire beacon
        const g = ctx.createLinearGradient(-r * 0.22, 0, r * 0.22, 0);
        g.addColorStop(0, '#475569');
        g.addColorStop(0.45, '#e2e8f0');
        g.addColorStop(0.6, '#fbbf24');
        g.addColorStop(1, '#1e293b');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.moveTo(0, -r * 0.96);
        ctx.lineTo(r * 0.18, r * 0.94);
        ctx.lineTo(-r * 0.18, r * 0.94);
        ctx.closePath();
        ctx.fill();
        // Glass floor ribs
        ctx.strokeStyle = 'rgba(15,23,42,0.35)';
        ctx.lineWidth = Math.max(1, r * 0.012);
        for (let y = -r * 0.72; y < r * 0.88; y += r * 0.16) {
          const half = ((y + r * 0.96) / (r * 1.9)) * r * 0.18;
          ctx.beginPath(); ctx.moveTo(-half, y); ctx.lineTo(half, y); ctx.stroke();
        }
        // Spire beacon light
        const b = ctx.createRadialGradient(0, -r * 0.96, 0, 0, -r * 0.96, r * 0.14);
        b.addColorStop(0, '#fef08a');
        b.addColorStop(1, 'rgba(251,191,36,0)');
        ctx.fillStyle = b;
        ctx.beginPath(); ctx.arc(0, -r * 0.96, r * 0.14, 0, Math.PI * 2); ctx.fill();
        break;
      }

      case 'mountain': {
        // Dramatic alpine peak with sunlit & shadow faces
        ctx.fillStyle = '#334155';
        ctx.beginPath(); ctx.moveTo(0, -r * 0.88); ctx.lineTo(r * 1.05, r * 0.78); ctx.lineTo(-r * 1.05, r * 0.78); ctx.closePath(); ctx.fill();
        // Sunlit left slope
        ctx.fillStyle = '#94a3b8';
        ctx.beginPath(); ctx.moveTo(0, -r * 0.88); ctx.lineTo(-r * 0.06, r * 0.78); ctx.lineTo(-r * 1.05, r * 0.78); ctx.closePath(); ctx.fill();
        // Snow cap
        ctx.fillStyle = '#f8fafc';
        ctx.beginPath();
        ctx.moveTo(0, -r * 0.88);
        ctx.lineTo(r * 0.36, -r * 0.24);
        ctx.lineTo(r * 0.12, -r * 0.32);
        ctx.lineTo(0, -r * 0.14);
        ctx.lineTo(-r * 0.18, -r * 0.30);
        ctx.lineTo(-r * 0.40, -r * 0.22);
        ctx.closePath();
        ctx.fill();
        break;
      }

      case 'korea': {
        // Stylized luminous Korean peninsula + Jeju + Seoul/Busan glow
        const g = ctx.createLinearGradient(0, -r * 0.9, 0, r * 0.9);
        g.addColorStop(0, '#34d399');
        g.addColorStop(1, '#0d9488');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.moveTo(-r * 0.16, -r * 0.86);
        ctx.quadraticCurveTo(r * 0.28, -r * 0.65, r * 0.34, -r * 0.18);
        ctx.quadraticCurveTo(r * 0.44, r * 0.30, r * 0.22, r * 0.66);
        ctx.quadraticCurveTo(-r * 0.12, r * 0.74, -r * 0.34, r * 0.44);
        ctx.quadraticCurveTo(-r * 0.40, r * 0.02, -r * 0.28, -r * 0.38);
        ctx.closePath();
        ctx.fill();
        // Jeju Island
        ctx.beginPath(); ctx.ellipse(-r * 0.16, r * 0.88, r * 0.13, r * 0.07, -0.2, 0, Math.PI * 2); ctx.fill();
        // City lights (Seoul, Busan)
        [[-0.12, -0.34], [0.22, 0.44]].forEach(([cx0, cy0]) => {
          const glow = ctx.createRadialGradient(cx0 * r, cy0 * r, 0, cx0 * r, cy0 * r, r * 0.18);
          glow.addColorStop(0, '#fef08a');
          glow.addColorStop(1, 'rgba(254,240,138,0)');
          ctx.fillStyle = glow;
          ctx.beginPath(); ctx.arc(cx0 * r, cy0 * r, r * 0.18, 0, Math.PI * 2); ctx.fill();
        });
        break;
      }

      case 'moon': {
        ctx.save();
        ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.clip();
        const g = ctx.createRadialGradient(-r * 0.35, -r * 0.3, r * 0.1, 0, 0, r * 1.15);
        g.addColorStop(0, '#f1f5f9');
        g.addColorStop(0.6, '#94a3b8');
        g.addColorStop(1, '#1e293b');
        ctx.fillStyle = g;
        ctx.fillRect(-r, -r, r * 2, r * 2);
        // Craters
        MOON_CRATERS.forEach((c) => {
          ctx.fillStyle = 'rgba(30,41,59,0.28)';
          ctx.beginPath(); ctx.arc(c.x * r, c.y * r, c.r * r, 0, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = 'rgba(248,250,252,0.22)';
          ctx.lineWidth = Math.max(1, r * 0.012);
          ctx.stroke();
        });
        ctx.restore();
        break;
      }

      case 'earth': {
        // Outer Rayleigh atmosphere glow
        const atmo = ctx.createRadialGradient(0, 0, r * 0.92, 0, 0, r * 1.16);
        atmo.addColorStop(0, 'rgba(56,189,248,0.55)');
        atmo.addColorStop(1, 'rgba(56,189,248,0)');
        ctx.fillStyle = atmo;
        ctx.beginPath(); ctx.arc(0, 0, r * 1.16, 0, Math.PI * 2); ctx.fill();

        ctx.save();
        ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.clip();
        // Deep ocean sphere
        const og = ctx.createRadialGradient(-r * 0.3, -r * 0.3, r * 0.1, 0, 0, r * 1.1);
        og.addColorStop(0, '#38bdf8');
        og.addColorStop(0.55, '#0369a1');
        og.addColorStop(1, '#082f49');
        ctx.fillStyle = og;
        ctx.fillRect(-r, -r, r * 2, r * 2);

        // Continents (multi-lobe organic shapes)
        ctx.fillStyle = '#22c55e';
        ctx.beginPath(); ctx.ellipse(-r * 0.32, -r * 0.22, r * 0.38, r * 0.24, 0.35, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.ellipse(-r * 0.12, r * 0.28, r * 0.22, r * 0.34, -0.2, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#16a34a';
        ctx.beginPath(); ctx.ellipse(r * 0.38, -r * 0.14, r * 0.32, r * 0.26, -0.3, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#d9f99d';
        ctx.beginPath(); ctx.ellipse(r * 0.42, r * 0.36, r * 0.18, r * 0.12, 0.1, 0, Math.PI * 2); ctx.fill();

        // Swirling translucent clouds
        ctx.fillStyle = 'rgba(255,255,255,0.34)';
        ctx.beginPath(); ctx.ellipse(-r * 0.1, -r * 0.45, r * 0.48, r * 0.10, 0.2, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.ellipse(r * 0.22, r * 0.10, r * 0.52, r * 0.11, -0.15, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.ellipse(-r * 0.28, r * 0.42, r * 0.40, r * 0.08, 0.1, 0, Math.PI * 2); ctx.fill();

        // Night-side limb shadow
        const sh = ctx.createRadialGradient(-r * 0.35, -r * 0.3, r * 0.5, 0, 0, r * 1.15);
        sh.addColorStop(0, 'rgba(0,0,0,0)');
        sh.addColorStop(0.75, 'rgba(2,6,23,0.22)');
        sh.addColorStop(1, 'rgba(2,6,23,0.72)');
        ctx.fillStyle = sh;
        ctx.fillRect(-r, -r, r * 2, r * 2);
        ctx.restore();
        break;
      }

      case 'jupiter': {
        ctx.save();
        ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.clip();
        const bands = [
          [-1.0, 0.22, '#92400e'], [-0.78, 0.18, '#fef3c7'], [-0.60, 0.22, '#c2410c'],
          [-0.38, 0.20, '#fde68a'], [-0.18, 0.26, '#b45309'], [0.08, 0.22, '#fef9c3'],
          [0.30, 0.26, '#9a3412'], [0.56, 0.20, '#fde68a'], [0.76, 0.26, '#78350f']
        ];
        bands.forEach(([y0, h0, col]) => {
          ctx.fillStyle = col;
          ctx.fillRect(-r, y0 * r, r * 2, h0 * r + 1);
        });
        // Great Red Spot
        const grs = ctx.createRadialGradient(r * 0.26, r * 0.24, r * 0.02, r * 0.26, r * 0.24, r * 0.24);
        grs.addColorStop(0, '#fca5a5');
        grs.addColorStop(0.5, '#dc2626');
        grs.addColorStop(1, '#7f1d1d');
        ctx.fillStyle = grs;
        ctx.beginPath(); ctx.ellipse(r * 0.26, r * 0.24, r * 0.24, r * 0.13, -0.08, 0, Math.PI * 2); ctx.fill();
        // Spherical limb darkening
        const sh = ctx.createRadialGradient(-r * 0.28, -r * 0.28, r * 0.35, 0, 0, r * 1.05);
        sh.addColorStop(0, 'rgba(255,255,255,0.12)');
        sh.addColorStop(0.7, 'rgba(0,0,0,0)');
        sh.addColorStop(1, 'rgba(15,10,5,0.72)');
        ctx.fillStyle = sh;
        ctx.fillRect(-r, -r, r * 2, r * 2);
        ctx.restore();
        break;
      }

      case 'sun': {
        // Multi-layer solar corona
        const cor = ctx.createRadialGradient(0, 0, r * 0.85, 0, 0, r * 1.45);
        cor.addColorStop(0, 'rgba(251,146,60,0.65)');
        cor.addColorStop(0.45, 'rgba(234,88,12,0.22)');
        cor.addColorStop(1, 'rgba(234,88,12,0)');
        ctx.fillStyle = cor;
        ctx.beginPath(); ctx.arc(0, 0, r * 1.45, 0, Math.PI * 2); ctx.fill();

        const phot = ctx.createRadialGradient(-r * 0.2, -r * 0.2, r * 0.1, 0, 0, r);
        phot.addColorStop(0, '#ffffff');
        phot.addColorStop(0.45, '#fef08a');
        phot.addColorStop(0.82, '#f59e0b');
        phot.addColorStop(1, '#c2410c');
        ctx.fillStyle = phot;
        ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
        break;
      }

      case 'blackhole': {
        // Interstellar Gargantua-style gravitational lensing accretion disk!
        ctx.save();
        ctx.rotate(-0.18);
        // Outer warped halo
        const halo = ctx.createRadialGradient(0, 0, r * 0.45, 0, 0, r * 1.35);
        halo.addColorStop(0, 'rgba(0,0,0,0)');
        halo.addColorStop(0.42, 'rgba(251,146,60,0.85)');
        halo.addColorStop(0.65, 'rgba(234,88,12,0.35)');
        halo.addColorStop(1, 'rgba(234,88,12,0)');
        ctx.fillStyle = halo;
        ctx.beginPath(); ctx.arc(0, 0, r * 1.35, 0, Math.PI * 2); ctx.fill();

        // Top & bottom gravitationally bent light arcs
        ctx.strokeStyle = 'rgba(254,215,170,0.85)';
        ctx.lineWidth = Math.max(2, r * 0.08);
        ctx.beginPath(); ctx.arc(0, 0, r * 0.62, Math.PI, 0); ctx.stroke();
        ctx.strokeStyle = 'rgba(251,146,60,0.55)';
        ctx.lineWidth = Math.max(1.5, r * 0.05);
        ctx.beginPath(); ctx.arc(0, 0, r * 0.62, 0, Math.PI); ctx.stroke();

        // Event horizon shadow
        ctx.fillStyle = '#020308';
        ctx.beginPath(); ctx.arc(0, 0, r * 0.54, 0, Math.PI * 2); ctx.fill();

        // Razor-sharp horizontal accretion disk crossing in front
        const disk = ctx.createLinearGradient(-r * 1.3, 0, r * 1.3, 0);
        disk.addColorStop(0, 'rgba(234,88,12,0)');
        disk.addColorStop(0.25, '#fb923c');
        disk.addColorStop(0.5, '#fff7ed');
        disk.addColorStop(0.75, '#fb923c');
        disk.addColorStop(1, 'rgba(234,88,12,0)');
        ctx.strokeStyle = disk;
        ctx.lineWidth = Math.max(2.5, r * 0.11);
        ctx.beginPath(); ctx.ellipse(0, 0, r * 1.28, r * 0.20, 0, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
        break;
      }

      case 'orbit_earth':
      case 'orbit_neptune': {
        const isNep = obj.kind === 'orbit_neptune';
        ctx.strokeStyle = isNep ? 'rgba(129,140,248,0.55)' : 'rgba(56,189,248,0.65)';
        ctx.lineWidth = Math.max(1.5, r * 0.015);
        ctx.setLineDash([6, 6]);
        ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.stroke();
        ctx.setLineDash([]);
        // Center Sun spark
        ctx.fillStyle = '#facc15';
        ctx.beginPath(); ctx.arc(0, 0, Math.max(3, r * 0.05), 0, Math.PI * 2); ctx.fill();
        // Orbiting planet
        const a = ts * (isNep ? 0.0004 : 0.0012);
        ctx.fillStyle = isNep ? '#818cf8' : '#38bdf8';
        ctx.beginPath(); ctx.arc(Math.cos(a) * r, Math.sin(a) * r, Math.max(3.5, r * 0.045), 0, Math.PI * 2); ctx.fill();
        break;
      }

      case 'lightyear': {
        // Expanding light-wave pulse rings
        for (let k = 0; k < 3; k++) {
          const rad = r * (0.45 + k * 0.27);
          ctx.strokeStyle = `rgba(192,132,252,${0.6 - k * 0.18})`;
          ctx.lineWidth = Math.max(1.2, r * 0.016);
          ctx.beginPath(); ctx.arc(0, 0, rad, 0, Math.PI * 2); ctx.stroke();
        }
        const core = ctx.createRadialGradient(0, 0, 0, 0, 0, r * 0.28);
        core.addColorStop(0, '#ffffff');
        core.addColorStop(0.5, '#c084fc');
        core.addColorStop(1, 'rgba(192,132,252,0)');
        ctx.fillStyle = core;
        ctx.beginPath(); ctx.arc(0, 0, r * 0.28, 0, Math.PI * 2); ctx.fill();
        break;
      }

      case 'nebula': {
        // Multi-layered volumetric Orion Nebula clouds
        const puffs = [
          [-0.22, -0.15, 0.72, 'rgba(244,114,182,0.48)'],
          [0.24, 0.12, 0.68, 'rgba(56,189,248,0.42)'],
          [0.02, -0.05, 0.58, 'rgba(167,139,250,0.45)'],
          [-0.1, 0.24, 0.52, 'rgba(251,191,36,0.32)']
        ];
        puffs.forEach(([px, py, pr, col]) => {
          const g = ctx.createRadialGradient(px * r, py * r, 0, px * r, py * r, pr * r);
          g.addColorStop(0, col);
          g.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = g;
          ctx.beginPath(); ctx.arc(px * r, py * r, pr * r, 0, Math.PI * 2); ctx.fill();
        });
        // Trapezium newborn star cluster
        [[-0.08, -0.04], [0.06, -0.09], [0.1, 0.07], [-0.04, 0.1]].forEach(([sx, sy]) => {
          ctx.fillStyle = '#ffffff';
          ctx.beginPath(); ctx.arc(sx * r, sy * r, Math.max(1.8, r * 0.025), 0, Math.PI * 2); ctx.fill();
        });
        break;
      }

      case 'galaxy':
      case 'andromeda': {
        ctx.save();
        ctx.rotate(obj.kind === 'andromeda' ? -0.42 : 0.25 + ts * 0.00006);
        const core = ctx.createRadialGradient(0, 0, 0, 0, 0, r * 0.92);
        core.addColorStop(0, '#fffbeb');
        core.addColorStop(0.22, obj.kind === 'andromeda' ? 'rgba(196,181,253,0.75)' : 'rgba(147,197,253,0.75)');
        core.addColorStop(0.6, 'rgba(56,189,248,0.18)');
        core.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = core;
        ctx.beginPath(); ctx.ellipse(0, 0, r, r * 0.56, 0, 0, Math.PI * 2); ctx.fill();

        GALAXY_STARS.forEach((st) => {
          ctx.globalAlpha = st.a;
          ctx.fillStyle = st.hue;
          ctx.beginPath();
          ctx.arc(st.x * r, st.y * r, Math.max(1, st.r * r), 0, Math.PI * 2);
          ctx.fill();
        });
        ctx.restore();
        break;
      }

      case 'cluster': {
        // Cosmic supercluster filaments
        ctx.strokeStyle = 'rgba(251,191,36,0.28)';
        ctx.lineWidth = Math.max(1, r * 0.012);
        for (let i = 0; i < CLUSTER_NODES.length; i++) {
          const a = CLUSTER_NODES[i];
          for (let j = i + 1; j < CLUSTER_NODES.length; j++) {
            const b = CLUSTER_NODES[j];
            if (Math.hypot(a.x - b.x, a.y - b.y) < 0.34) {
              ctx.beginPath(); ctx.moveTo(a.x * r, a.y * r); ctx.lineTo(b.x * r, b.y * r); ctx.stroke();
            }
          }
        }
        CLUSTER_NODES.forEach((n) => {
          const g = ctx.createRadialGradient(n.x * r, n.y * r, 0, n.x * r, n.y * r, n.r * r * 2.4);
          g.addColorStop(0, '#fef08a');
          g.addColorStop(1, 'rgba(251,191,36,0)');
          ctx.fillStyle = g;
          ctx.beginPath(); ctx.arc(n.x * r, n.y * r, n.r * r * 2.4, 0, Math.PI * 2); ctx.fill();
        });
        break;
      }

      case 'probe': {
        // Sun at the left end, Voyager at the right end, the path between
        ctx.strokeStyle = 'rgba(226,232,240,0.35)';
        ctx.lineWidth = Math.max(1, r * 0.006);
        ctx.setLineDash([4, 6]);
        ctx.beginPath(); ctx.moveTo(-r, 0); ctx.quadraticCurveTo(0, -r * 0.18, r, -r * 0.08); ctx.stroke();
        ctx.setLineDash([]);
        const sg = ctx.createRadialGradient(-r, 0, 0, -r, 0, Math.max(4, r * 0.05));
        sg.addColorStop(0, '#fff7cc'); sg.addColorStop(1, 'rgba(250,204,21,0)');
        ctx.fillStyle = sg;
        ctx.beginPath(); ctx.arc(-r, 0, Math.max(4, r * 0.05), 0, Math.PI * 2); ctx.fill();
        // Probe: dish + boom
        const px = r, py = -r * 0.08, s = Math.max(5, r * 0.035);
        ctx.fillStyle = '#e2e8f0';
        ctx.beginPath(); ctx.ellipse(px, py, s, s * 0.45, -0.3, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#e2e8f0';
        ctx.lineWidth = Math.max(1, s * 0.15);
        ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px + s * 2.2, py + s * 0.6); ctx.stroke();
        // Pulse signal home
        const k = (ts * 0.0006) % 1;
        ctx.fillStyle = `rgba(125,211,252,${0.8 - k * 0.6})`;
        ctx.beginPath(); ctx.arc(px - k * r * 2, py * (1 - k), Math.max(2, s * 0.25), 0, Math.PI * 2); ctx.fill();
        break;
      }

      case 'span': {
        // Sun ↔ Proxima Centauri
        ctx.strokeStyle = 'rgba(252,165,165,0.45)';
        ctx.lineWidth = Math.max(1, r * 0.006);
        ctx.setLineDash([6, 6]);
        ctx.beginPath(); ctx.moveTo(-r, 0); ctx.lineTo(r, 0); ctx.stroke();
        ctx.setLineDash([]);
        [[-r, '#fde68a'], [r, '#fca5a5']].forEach(([x, col]) => {
          const g = ctx.createRadialGradient(x, 0, 0, x, 0, Math.max(6, r * 0.04));
          g.addColorStop(0, '#ffffff'); g.addColorStop(0.35, col); g.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = g;
          ctx.beginPath(); ctx.arc(x, 0, Math.max(6, r * 0.04), 0, Math.PI * 2); ctx.fill();
        });
        // Light-year ticks
        ctx.strokeStyle = 'rgba(252,165,165,0.55)';
        for (let i = 1; i <= 4; i++) {
          const x = -r + (2 * r) * (i / 4.24);
          ctx.beginPath(); ctx.moveTo(x, -Math.max(4, r * 0.03)); ctx.lineTo(x, Math.max(4, r * 0.03)); ctx.stroke();
        }
        break;
      }

      case 'globular': {
        const halo = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
        halo.addColorStop(0, 'rgba(254,243,199,0.85)');
        halo.addColorStop(0.35, 'rgba(253,230,138,0.35)');
        halo.addColorStop(1, 'rgba(253,230,138,0)');
        ctx.fillStyle = halo;
        ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
        GLOBULAR_STARS.forEach((st) => {
          ctx.globalAlpha = st.a;
          ctx.fillStyle = st.hue;
          ctx.beginPath(); ctx.arc(st.x * r, st.y * r, Math.max(0.8, st.r * r), 0, Math.PI * 2); ctx.fill();
        });
        ctx.globalAlpha = 1;
        break;
      }

      case 'localgroup': {
        // Milky Way & Andromeda as the two bright members, dwarfs scattered around
        const pair = [[-0.3, 0.05, 0.16, 0.4, '#93c5fd'], [0.32, -0.08, 0.22, -0.5, '#c4b5fd']];
        pair.forEach(([gx, gy, gr, rot, col]) => {
          ctx.save();
          ctx.translate(gx * r, gy * r);
          ctx.rotate(rot);
          const g = ctx.createRadialGradient(0, 0, 0, 0, 0, gr * r);
          g.addColorStop(0, '#fffbeb'); g.addColorStop(0.3, col); g.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = g;
          ctx.beginPath(); ctx.ellipse(0, 0, gr * r, gr * r * 0.45, 0, 0, Math.PI * 2); ctx.fill();
          ctx.restore();
        });
        DWARF_GALAXIES.forEach((d) => {
          ctx.fillStyle = `rgba(226,232,240,${d.a})`;
          ctx.beginPath(); ctx.arc(d.x * r, d.y * r, Math.max(1, d.r * r), 0, Math.PI * 2); ctx.fill();
        });
        ctx.strokeStyle = 'rgba(165,180,252,0.25)';
        ctx.lineWidth = Math.max(1, r * 0.006);
        ctx.setLineDash([3, 7]);
        ctx.beginPath(); ctx.arc(0, 0, r * 0.95, 0, Math.PI * 2); ctx.stroke();
        ctx.setLineDash([]);
        break;
      }

      case 'universe': {
        // Cosmic web inside CMB horizon sphere
        const uGrad = ctx.createRadialGradient(0, 0, r * 0.15, 0, 0, r);
        uGrad.addColorStop(0, 'rgba(56,189,248,0.22)');
        uGrad.addColorStop(0.65, 'rgba(99,102,241,0.24)');
        uGrad.addColorStop(0.95, 'rgba(251,191,36,0.42)');
        uGrad.addColorStop(1, 'rgba(251,191,36,0)');
        ctx.fillStyle = uGrad;
        ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();

        // Cosmic web strands
        ctx.strokeStyle = 'rgba(186,230,253,0.32)';
        ctx.lineWidth = Math.max(1, r * 0.01);
        for (let i = 0; i < CLUSTER_NODES.length; i++) {
          const a = CLUSTER_NODES[i];
          for (let j = i + 1; j < CLUSTER_NODES.length; j++) {
            const b = CLUSTER_NODES[j];
            if (Math.hypot(a.x - b.x, a.y - b.y) < 0.36) {
              ctx.beginPath(); ctx.moveTo(a.x * r * 0.9, a.y * r * 0.9); ctx.lineTo(b.x * r * 0.9, b.y * r * 0.9); ctx.stroke();
            }
          }
        }
        ctx.strokeStyle = 'rgba(251,191,36,0.85)';
        ctx.lineWidth = Math.max(2, r * 0.016);
        ctx.beginPath(); ctx.arc(0, 0, r * 0.96, 0, Math.PI * 2); ctx.stroke();
        break;
      }
    }

    ctx.restore();
  }

  /* ==============================================================
   * LINE-UP LAYOUT
   * Every object sits on one horizontal axis at its true size (in metres),
   * smallest on the left. The camera glides along the line while zooming,
   * so the thing you just looked at shrinks into a dot beside the next one.
   * ============================================================ */
  const SIZE = OBJECTS.map((o) => Math.pow(10, o.log));
  const POS = [];
  OBJECTS.forEach((o, i) => {
    const half = 0.5 * SIZE[i] * (o.ext || 1);
    if (i === 0) { POS.push(0); return; }
    const prev = OBJECTS[i - 1];
    const prevHalf = 0.5 * SIZE[i - 1] * (prev.ext || 1);
    POS.push(POS[i - 1] + prevHalf + half + SIZE[i] * 0.12);
  });

  function cameraX(exp) {
    if (exp <= OBJECTS[0].log) return POS[0];
    const last = OBJECTS.length - 1;
    if (exp >= OBJECTS[last].log) return POS[last];
    let a = 0;
    while (a < last && OBJECTS[a + 1].log <= exp) a++;
    const b = a + 1;
    const span = OBJECTS[b].log - OBJECTS[a].log;
    const t = (exp - OBJECTS[a].log) / span;
    // Exponential easing keeps the on-screen drift steady while the scale changes by 10^span
    const w = (Math.pow(10, t * span) - 1) / (Math.pow(10, span) - 1);
    return POS[a] + (POS[b] - POS[a]) * w;
  }

  /* ---------- formatting ---------- */
  const LY = 9.4607e15;
  function fmtLength(m) {
    const n = (v) => (v >= 100 ? Math.round(v).toLocaleString('ko-KR') : v >= 10 ? v.toFixed(0) : String(Math.round(v * 10) / 10));
    if (m >= 1e8 * LY) return `${n(m / (1e8 * LY))}억 광년`;
    if (m >= 1e4 * LY) return `${n(m / (1e4 * LY))}만 광년`;
    if (m >= 0.5 * LY) return `${n(m / LY)}광년`;
    if (m >= 1.496e11 * 5) return `${n(m / 1.496e11)} AU`;
    if (m >= 1e11) return `${n(m / 1e11)}억 km`;
    if (m >= 1e7) return `${n(m / 1e7)}만 km`;
    if (m >= 1e3) return `${n(m / 1e3)} km`;
    if (m >= 1) return `${n(m)} m`;
    if (m >= 1e-2) return `${n(m * 100)} cm`;
    if (m >= 1e-3) return `${n(m * 1e3)} mm`;
    if (m >= 1e-6) return `${n(m * 1e6)} µm`;
    if (m >= 1e-9) return `${n(m * 1e9)} nm`;
    if (m >= 1e-12) return `${n(m * 1e12)} pm`;
    return `${n(m * 1e15)} fm`;
  }

  /* ---------- view geometry ---------- */
  let cx = 0;
  let cy = 0;
  let viewSpan = 300; // px that 10^exp metres occupy
  const hudEl = document.querySelector('.hud');
  const dockEl = document.querySelector('.dock');
  function layoutView() {
    const top = hudEl ? hudEl.getBoundingClientRect().bottom : 0;
    const bottom = dockEl ? dockEl.getBoundingClientRect().top : ch;
    cx = cw / 2;
    cy = top + (bottom - top) * 0.5;
    viewSpan = Math.max(120, Math.min(cw * 0.62, (bottom - top) * 0.72));
  }
  layoutView();
  window.addEventListener('resize', layoutView);
  if (window.ResizeObserver && dockEl) new ResizeObserver(layoutView).observe(dockEl);

  /* ---------- background ---------- */
  const BG = [
    [-15, [7, 26, 46], [1, 5, 12]],
    [-6, [8, 30, 44], [2, 8, 14]],
    [-1, [16, 30, 52], [4, 8, 18]],
    [4, [12, 24, 48], [3, 6, 15]],
    [7, [10, 12, 30], [2, 3, 10]],
    [16, [18, 12, 38], [2, 3, 8]],
    [27.2, [10, 8, 22], [0, 0, 3]]
  ];
  function bgAt(exp) {
    let i = 0;
    while (i < BG.length - 2 && BG[i + 1][0] <= exp) i++;
    const [e0, a0, b0] = BG[i];
    const [e1, a1, b1] = BG[i + 1];
    const t = Math.max(0, Math.min(1, (exp - e0) / (e1 - e0)));
    const mix = (p, q) => p.map((v, k) => Math.round(v + (q[k] - v) * t));
    return [mix(a0, a1), mix(b0, b1)];
  }

  /* ---------- drawing helpers ---------- */
  function label(text, sub, x, y, alpha = 1) {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.textAlign = 'center';
    ctx.lineJoin = 'round';
    ctx.font = '700 13px "Noto Sans KR", sans-serif';
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(2,6,16,0.9)';
    ctx.strokeText(text, x, y);
    ctx.fillStyle = '#f8fafc';
    ctx.fillText(text, x, y);
    if (sub) {
      ctx.font = '600 11px "IBM Plex Mono", monospace';
      ctx.strokeText(sub, x, y + 15);
      ctx.fillStyle = '#9fb0cf';
      ctx.fillText(sub, x, y + 15);
    }
    ctx.restore();
  }

  function pointer(text, x, y, alpha) {
    // A small leader line from a tiny object up to its name
    const ly = y - 34;
    // Keep the text on screen; the leader line bends toward it if needed
    ctx.font = '700 13px "Noto Sans KR", sans-serif';
    const half = ctx.measureText(text).width / 2 + 8;
    const lx = Math.max(half, Math.min(cw - half, x));
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = 'rgba(203,213,225,0.55)';
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(x, y - 4); ctx.lineTo(lx, ly + 4); ctx.stroke();
    ctx.restore();
    label(text, null, lx, ly, alpha);
  }

  function scaleBar(ppm) {
    // Pick a round length (1·2·5 × 10^n) between ~70 and ~170 px
    const target = 120 / ppm;
    const p = Math.pow(10, Math.floor(Math.log10(target)));
    let len = p;
    for (const k of [1, 2, 5, 10]) if (k * p * ppm <= 170) len = k * p;
    const px = len * ppm;
    const bottom = dockEl ? dockEl.getBoundingClientRect().top : ch;
    const x = 16;
    const y = bottom - 18;
    ctx.save();
    ctx.strokeStyle = 'rgba(226,232,240,0.75)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(x, y - 5); ctx.lineTo(x, y); ctx.lineTo(x + px, y); ctx.lineTo(x + px, y - 5);
    ctx.stroke();
    ctx.font = '600 11px "IBM Plex Mono", monospace';
    ctx.fillStyle = 'rgba(226,232,240,0.85)';
    ctx.textAlign = 'left';
    ctx.fillText(fmtLength(len), x + 2, y - 8);
    ctx.restore();
  }

  /* ---------- state helpers ---------- */
  const clampExp = (v) => Math.max(MIN_EXP, Math.min(MAX_EXP, v));
  function stopAuto() {
    if (!autoZoom) return;
    autoZoom = false;
    autoBtn.setAttribute('aria-pressed', 'false');
    autoBtn.textContent = '자동 여행';
  }
  function setTarget(v, { syncSlider = true } = {}) {
    targetExp = clampExp(v);
    if (syncSlider) slider.value = String(targetExp.toFixed(2));
  }
  slider.min = String(MIN_EXP);
  slider.max = String(MAX_EXP);

  /* ---------- controls ---------- */
  slider.addEventListener('input', () => { stopAuto(); setTarget(Number(slider.value), { syncSlider: false }); });

  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    stopAuto();
    const delta = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY;
    setTarget(targetExp + delta * 0.0025);
  }, { passive: false });

  // Drag up = zoom out, drag down = zoom in. Two fingers = pinch.
  const pointers = new Map();
  let pinchStart = null;
  canvas.addEventListener('pointerdown', (e) => {
    canvas.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size === 2) {
      const [p, q] = [...pointers.values()];
      pinchStart = { d: Math.hypot(p.x - q.x, p.y - q.y), exp: targetExp };
    }
  });
  canvas.addEventListener('pointermove', (e) => {
    const prev = pointers.get(e.pointerId);
    if (!prev) return;
    const cur = { x: e.clientX, y: e.clientY };
    pointers.set(e.pointerId, cur);
    stopAuto();
    if (pointers.size === 2 && pinchStart) {
      const [p, q] = [...pointers.values()];
      const d = Math.max(10, Math.hypot(p.x - q.x, p.y - q.y));
      setTarget(pinchStart.exp - Math.log10(d / pinchStart.d) * 2);
    } else if (pointers.size === 1) {
      setTarget(targetExp + (prev.y - cur.y) * 0.012);
    }
  });
  const release = (e) => {
    pointers.delete(e.pointerId);
    if (pointers.size < 2) pinchStart = null;
  };
  canvas.addEventListener('pointerup', release);
  canvas.addEventListener('pointercancel', release);

  window.addEventListener('keydown', (e) => {
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLButtonElement) return;
    const map = { ArrowUp: 0.25, ArrowRight: 0.25, '+': 0.25, '=': 0.25, ArrowDown: -0.25, ArrowLeft: -0.25, '-': -0.25 };
    if (e.key in map) { e.preventDefault(); stopAuto(); setTarget(targetExp + map[e.key]); }
    if (e.key === 'PageUp') { e.preventDefault(); stepObject(1); }
    if (e.key === 'PageDown') { e.preventDefault(); stepObject(-1); }
  });

  jumpPills.forEach((p) => {
    p.addEventListener('click', () => { stopAuto(); setTarget(Number(p.dataset.exp)); });
  });

  function focusIndex(exp) {
    let best = 0;
    let bestD = Infinity;
    OBJECTS.forEach((o, i) => {
      const d = Math.abs(o.log - exp);
      if (d < bestD) { bestD = d; best = i; }
    });
    return best;
  }

  function stepObject(dir) {
    stopAuto();
    const idx = focusIndex(targetExp);
    let next = idx + dir;
    // If we're between objects, the first step lands on the neighbour in that direction
    if (dir > 0 && OBJECTS[idx].log > targetExp + 0.05) next = idx;
    if (dir < 0 && OBJECTS[idx].log < targetExp - 0.05) next = idx;
    next = Math.max(0, Math.min(OBJECTS.length - 1, next));
    setTarget(OBJECTS[next].log);
  }
  document.getElementById('btn-prev').addEventListener('click', () => stepObject(-1));
  document.getElementById('btn-next').addEventListener('click', () => stepObject(1));

  autoBtn.addEventListener('click', () => {
    autoZoom = !autoZoom;
    autoBtn.setAttribute('aria-pressed', String(autoZoom));
    autoBtn.textContent = autoZoom ? '여행 중지' : '자동 여행';
    if (autoZoom && targetExp >= MAX_EXP - 0.3) {
      targetExp = MIN_EXP;
      currentExp = MIN_EXP;
    }
  });

  /* Deep link: ./#10^21.0 opens at that scale */
  function expFromHash() {
    const m = decodeURIComponent(window.location.hash).match(/^#10\^(-?\d+(?:\.\d+)?)$/);
    if (!m) return null;
    const v = Number(m[1]);
    return Number.isFinite(v) ? clampExp(v) : null;
  }
  const hashExp = expFromHash();
  if (hashExp !== null) {
    currentExp = hashExp;
    setTarget(hashExp);
  } else {
    setTarget(currentExp);
  }
  window.addEventListener('hashchange', () => {
    const v = expFromHash();
    if (v !== null) { stopAuto(); setTarget(v); }
  });

  /* Personal record: explored range of scales */
  let seenMin = currentExp;
  let seenMax = currentExp;
  const saveRange = () => {
    const prev = window.WonderLab?.load()['cosmic-zoom']?.best;
    const min = Math.min(seenMin, prev?.min ?? seenMin);
    const max = Math.max(seenMax, prev?.max ?? seenMax);
    window.WonderLab?.record({ best: { min, max, span: Math.round((max - min) * 10) / 10 } });
  };
  window.addEventListener('pagehide', saveRange);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') saveRange(); });

  document.getElementById('btn-share').addEventListener('click', () => {
    const obj = OBJECTS[focusIndex(currentExp)];
    const exp = currentExp.toFixed(1);
    const url = new URL(`./#10^${exp}`, window.location.href).href;
    const text = `지금 10^${exp}m 크기, '${obj.name}'(${obj.size})를 보고 있어요. 양성자부터 우주 끝까지 줌해 보세요.`;
    window.WonderLab.share({ title: '우주 스케일 무한 줌', text, url });
  });

  /* ---------- info dock ---------- */
  let lastFocus = -1;
  let lastExpText = '';
  function updateInfo(exp) {
    const expText = `10${toSup(exp.toFixed(1))} m`;
    if (expText !== lastExpText) { hudExp.textContent = expText; lastExpText = expText; }
    const idx = focusIndex(exp);
    if (idx === lastFocus) return;
    lastFocus = idx;
    const obj = OBJECTS[idx];
    infoEra.textContent = obj.era;
    infoName.textContent = obj.name;
    infoSize.textContent = obj.size;
    infoRatio.textContent = formatHumanRatio(obj.log);
    infoFact.textContent = obj.fact;

    let bestPill = null;
    let bestDiff = Infinity;
    jumpPills.forEach((p) => {
      const d = Math.abs(Number(p.dataset.exp) - exp);
      if (d < bestDiff) { bestDiff = d; bestPill = p; }
    });
    jumpPills.forEach((p) => p.classList.toggle('is-active', p === bestPill));
  }

  /* ---------- main loop ---------- */
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let lastTs = 0;
  function render(ts) {
    if (!lastTs) lastTs = ts;
    const dt = Math.min((ts - lastTs) / 1000, 0.05);
    lastTs = ts;
    const animTs = reduceMotion ? 0 : ts;

    if (autoZoom) {
      // Slow down near each object so there's time to see it
      const near = OBJECTS.reduce((m, o) => Math.min(m, Math.abs(o.log - targetExp)), Infinity);
      const speed = near < 0.12 ? 0.35 : 1.1;
      setTarget(targetExp + dt * speed);
      if (targetExp >= MAX_EXP - 0.01) stopAuto();
    }

    currentExp += (targetExp - currentExp) * Math.min(1, dt * 7);
    if (Math.abs(targetExp - currentExp) < 0.0005) currentExp = targetExp;
    if (currentExp < seenMin) seenMin = currentExp;
    if (currentExp > seenMax) seenMax = currentExp;
    updateInfo(currentExp);

    const ppm = viewSpan / Math.pow(10, currentExp); // pixels per metre
    const camX = cameraX(currentExp);
    const diag = Math.hypot(cw, ch);

    // Backdrop
    const [inner, outer] = bgAt(currentExp);
    const bgGrad = ctx.createRadialGradient(cx, cy, 10, cx, cy, Math.max(cw, ch) * 0.8);
    bgGrad.addColorStop(0, `rgb(${inner.join(',')})`);
    bgGrad.addColorStop(1, `rgb(${outer.join(',')})`);
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, cw, ch);

    // Starfield only once we're in space; slow parallax tied to the zoom
    const starAlpha = Math.max(0, Math.min(0.9, (currentExp - 5) / 3));
    if (starAlpha > 0.01) {
      const warp = ((currentExp * 0.12) % 1 + 1) % 1;
      stars.forEach((s) => {
        const depth = ((s.z - warp) % 1 + 1) % 1;
        const scale = 0.45 + (1 - depth) * 1.1;
        const tw = reduceMotion ? 0.8 : 0.45 + 0.55 * Math.sin(ts * 0.0018 + s.p);
        ctx.fillStyle = s.tint;
        ctx.globalAlpha = starAlpha * tw * (1 - depth * 0.6);
        ctx.beginPath(); ctx.arc(cx + s.x * cw * scale, cy + s.y * ch * scale, s.r, 0, Math.PI * 2); ctx.fill();
      });
      ctx.globalAlpha = 1;
    }

    // Axis line the line-up sits on
    ctx.strokeStyle = 'rgba(148,184,255,0.08)';
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(0, cy); ctx.lineTo(cw, cy); ctx.stroke();

    // Objects, biggest first so smaller ones stay on top
    const focus = focusIndex(currentExp);
    const labels = [];
    const pointerXs = [];
    for (let i = OBJECTS.length - 1; i >= 0; i--) {
      const obj = OBJECTS[i];
      const r = 0.5 * SIZE[i] * ppm;
      if (r < 0.25 || r > diag * 2.4) continue;
      const sx = cx + (POS[i] - camX) * ppm;
      const reach = r * Math.max(1.5, obj.ext || 1);
      if (sx + reach < -20 || sx - reach > cw + 20) continue;

      // Fade out once we're well inside something
      const alpha = r > diag * 0.9 ? Math.max(0, 1 - (r / diag - 0.9) / 1.5) : 1;
      if (alpha <= 0.01) continue;

      ctx.save();
      ctx.globalAlpha = alpha;
      if (r < 3) {
        ctx.fillStyle = obj.color;
        ctx.beginPath(); ctx.arc(sx, cy, Math.max(1.2, r), 0, Math.PI * 2); ctx.fill();
      } else {
        drawObject(obj, r, sx, cy, animTs);
      }
      ctx.restore();

      const near = Math.abs(i - focus) <= 2;
      if (r >= 18 && r < Math.min(cw, ch) * 0.48) {
        labels.push(() => label(obj.name, fmtLength(SIZE[i]), sx, cy + r * 1.08 + 20, alpha));
      } else if (r < 18 && near && sx > 40 && sx < cw - 40 && !pointerXs.some((x) => Math.abs(x - sx) < 110)) {
        // Tiny neighbours get a leader label, but never two stacked on the same spot
        pointerXs.push(sx);
        labels.push(() => pointer(`${obj.name} ${fmtLength(SIZE[i])}`, sx, cy - Math.max(r, 2), 0.9));
      }
    }
    labels.forEach((fn) => fn());

    scaleBar(ppm);
    requestAnimationFrame(render);
  }

  requestAnimationFrame(render);
})();
