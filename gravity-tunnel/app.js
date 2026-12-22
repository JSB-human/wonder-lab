(() => {
  'use strict';

  /* ==============================================================
   * PHYSICS
   * Uniform Earth: g(r) = g0 r / R  → simple harmonic motion.
   * Real Earth: PREM density (Dziewonski & Anderson 1981) integrated to M(r), g(r) = G M(r) / r².
   * Motion along any straight chord is integrated with RK4 using the
   * component of g(r) along the chord. Pure functions; node-testable.
   * ============================================================ */
  const Tunnel = (() => {
    const R = 6371e3;
    const G = 6.6743e-11;
    // PREM layers: [top radius km, density polynomial a0..a3 in g/cm³ of x = r/R]
    const PREM = [
      [1221.5, [13.0885, 0, -8.8381, 0]],          // inner core
      [3480.0, [12.5815, -1.2638, -3.6426, -5.5281]], // outer core
      [5701.0, [7.9565, -6.4761, 5.5283, -3.0807]], // lower mantle
      [5771.0, [5.3197, -1.4836, 0, 0]],           // transition zone
      [5971.0, [11.2494, -8.0298, 0, 0]],
      [6151.0, [7.1089, -3.8045, 0, 0]],
      [6346.6, [2.6910, 0.6924, 0, 0]],            // LVZ + LID
      [6356.0, [2.900, 0, 0, 0]],                  // lower crust
      [6368.0, [2.600, 0, 0, 0]],                  // upper crust
      [6371.0, [1.020, 0, 0, 0]],                  // ocean layer
    ];
    function density(r) {
      const km = r / 1000, x = r / R;
      for (const [top, a] of PREM) {
        if (km <= top) return 1000 * (a[0] + a[1] * x + a[2] * x * x + a[3] * x * x * x);
      }
      return 0;
    }
    const N = 6371 * 4; // 250 m shells
    const dr = R / N;
    const Mtab = new Float64Array(N + 1);
    for (let i = 1; i <= N; i++) {
      const r0 = (i - 1) * dr, r1 = i * dr;
      const f = (r) => 4 * Math.PI * r * r * density(r);
      Mtab[i] = Mtab[i - 1] + dr / 6 * (f(r0 + 1e-3) + 4 * f((r0 + r1) / 2) + f(r1 - 1e-3));
    }
    const M = Mtab[N];
    const gSurf = G * M / (R * R);
    function gPREM(r) {
      if (r <= 0) return 0;
      if (r >= R) return G * M / (r * r);
      const t = r / dr, i = Math.floor(t), fr = t - i;
      const m = Mtab[i] + (Mtab[Math.min(i + 1, N)] - Mtab[i]) * fr;
      return G * m / (r * r);
    }
    const gUniform = (r) => gSurf * Math.min(r, R) / R;
    const gOf = (model) => (model === 'prem' ? gPREM : gUniform);

    /**
     * Fall along a chord whose closest approach to the centre is d (m); s is the position
     * along the chord measured from its midpoint, starting at rest at s = half.
     * gamma: optional linear damping (1/s), illustrative only.
     */
    function simulate(model, half, d, opts = {}) {
      const g = gOf(model);
      const gamma = opts.gamma || 0;
      const dt = opts.dt || 0.5;
      const tMax = opts.tMax || 3 * 3600;
      const every = opts.sampleEvery || 4;
      const acc = (s, v) => {
        const r = Math.hypot(d, s);
        return (r > 0 ? -g(r) * s / r : 0) - gamma * v;
      };
      let s = half, v = 0, t = 0, k = 0, vMax = 0;
      const T = [0], S = [s], V = [0];
      while (t < tMax) {
        const a1 = acc(s, v), b1 = v;
        const a2 = acc(s + b1 * dt / 2, v + a1 * dt / 2), b2 = v + a1 * dt / 2;
        const a3 = acc(s + b2 * dt / 2, v + a2 * dt / 2), b3 = v + a2 * dt / 2;
        const a4 = acc(s + b3 * dt, v + a3 * dt), b4 = v + a3 * dt;
        const sN = s + dt / 6 * (b1 + 2 * b2 + 2 * b3 + b4);
        const vN = v + dt / 6 * (a1 + 2 * a2 + 2 * a3 + a4);
        if (!gamma && v < 0 && vN >= 0) { // turning point = the far entrance
          const f = v / (v - vN);
          const tA = t + f * dt;
          T.push(tA); S.push(s + (sN - s) * f); V.push(0);
          return { T, S, V, tArrive: tA, vMax, half, d, model };
        }
        s = sN; v = vN; t += dt;
        vMax = Math.max(vMax, Math.abs(v));
        if (++k % every === 0) { T.push(t); S.push(s); V.push(v); }
      }
      return { T, S, V, tArrive: null, vMax, half, d, model };
    }

    function centralAngle(lat1, lon1, lat2, lon2) {
      const r = Math.PI / 180;
      const p1 = lat1 * r, p2 = lat2 * r, dl = (lon2 - lon1) * r, dp = p2 - p1;
      const a = Math.sin(dp / 2) ** 2 + Math.cos(p1) * Math.cos(p2) * Math.sin(dl / 2) ** 2;
      return 2 * Math.asin(Math.min(1, Math.sqrt(a)));
    }
    function chord(a, b) {
      const c = centralAngle(a.lat, a.lon, b.lat, b.lon);
      return {
        angle: c,
        length: 2 * R * Math.sin(c / 2),
        half: R * Math.sin(c / 2),
        d: Math.max(0, R * Math.cos(c / 2)),
        maxDepth: R * (1 - Math.cos(c / 2)),
        surface: R * c,
      };
    }
    const antipode = (lat, lon) => ({ lat: -lat, lon: lon > 0 ? lon - 180 : lon + 180 });
    const halfPeriodUniform = () => Math.PI * Math.sqrt(R / gSurf);

    return { R, G, M, gSurf, density, gPREM, gUniform, gOf, simulate, centralAngle, chord, antipode, halfPeriodUniform, PREM };
  })();

  if (typeof module !== 'undefined' && module.exports) module.exports = Tunnel;
  if (typeof document === 'undefined') return;

  /* ==============================================================
   * DATA
   * ============================================================ */
  const CITIES = [
    { id: 'seoul', name: '서울', lat: 37.5665, lon: 126.9780 },
    { id: 'busan', name: '부산', lat: 35.1796, lon: 129.0756 },
    { id: 'jeju', name: '제주', lat: 33.4996, lon: 126.5312 },
    { id: 'tokyo', name: '도쿄', lat: 35.6762, lon: 139.6503 },
    { id: 'beijing', name: '베이징', lat: 39.9042, lon: 116.4074 },
    { id: 'singapore', name: '싱가포르', lat: 1.3521, lon: 103.8198 },
    { id: 'sydney', name: '시드니', lat: -33.8688, lon: 151.2093 },
    { id: 'moscow', name: '모스크바', lat: 55.7558, lon: 37.6173 },
    { id: 'london', name: '런던', lat: 51.5074, lon: -0.1278 },
    { id: 'paris', name: '파리', lat: 48.8566, lon: 2.3522 },
    { id: 'capetown', name: '케이프타운', lat: -33.9249, lon: 18.4241 },
    { id: 'newyork', name: '뉴욕', lat: 40.7128, lon: -74.0060 },
    { id: 'la', name: '로스앤젤레스', lat: 34.0522, lon: -118.2437 },
    { id: 'saopaulo', name: '상파울루', lat: -23.5505, lon: -46.6333 },
    { id: 'buenosaires', name: '부에노스아이레스', lat: -34.6037, lon: -58.3816 },
  ];
  const ANTI = 'anti';
  const GAMMA = 5e-4; // illustrative damping (1/s)

  /* ==============================================================
   * FORMAT
   * ============================================================ */
  function fmtDur(sec) {
    const s = Math.round(sec);
    const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), r = s % 60;
    return h ? `${h}시간 ${m}분 ${r}초` : `${m}분 ${r}초`;
  }
  function clock(sec) {
    const s = Math.round(sec);
    const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), r = s % 60;
    const mm = String(m).padStart(h ? 2 : 1, '0'), ss = String(r).padStart(2, '0');
    return h ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
  }
  const km = (m) => `${Math.round(m / 1000).toLocaleString('ko-KR')} km`;
  const kmh = (ms) => `${Math.round(Math.abs(ms) * 3.6).toLocaleString('ko-KR')} km/h`;
  const coord = (p) => `${Math.abs(p.lat).toFixed(2)}°${p.lat >= 0 ? 'N' : 'S'} ${Math.abs(p.lon).toFixed(2)}°${p.lon >= 0 ? 'E' : 'W'}`;

  /* ==============================================================
   * STATE
   * ============================================================ */
  const $ = (id) => document.getElementById(id);
  const el = {
    from: $('sel-from'), to: $('sel-to'), swap: $('btn-swap'),
    play: $('btn-play'), reset: $('btn-reset'), scrub: $('scrub'), friction: $('chk-friction'),
    status: $('status'), earth: $('earth'), chartV: $('chart-v'), chartG: $('chart-g'),
    trip: $('trip'), cmp: document.querySelector('#cmp tbody'),
  };
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const state = {
    from: 'seoul', to: ANTI, speed: 200, friction: false,
    t: 0, playing: false, route: null, sims: null, tEnd: 0, arrivedU: false, arrivedP: false,
  };

  function cityOf(id, from) {
    if (id === ANTI) {
      const a = Tunnel.antipode(from.lat, from.lon);
      return { id: ANTI, name: `${from.name} 반대편`, lat: a.lat, lon: a.lon };
    }
    return CITIES.find((c) => c.id === id);
  }

  /* ---------- selects ---------- */
  function fillSelects() {
    el.from.innerHTML = CITIES.map((c) => `<option value="${c.id}">${c.name}</option>`).join('');
    el.from.value = state.from;
    const from = cityOf(state.from);
    const opts = [`<option value="${ANTI}">${from.name}의 정반대편 (지구 중심 통과)</option>`]
      .concat(CITIES.filter((c) => c.id !== state.from).map((c) => `<option value="${c.id}">${c.name}</option>`));
    el.to.innerHTML = opts.join('');
    if (state.to === state.from) state.to = ANTI;
    el.to.value = state.to;
  }
  el.from.addEventListener('change', () => { state.from = el.from.value; fillSelects(); buildRoute(); });
  el.to.addEventListener('change', () => { state.to = el.to.value; buildRoute(); });
  el.swap.addEventListener('click', () => {
    if (state.to === ANTI) { el.status.textContent = '정반대편은 바다 위라 출발지로 고를 수 없어요. 다른 도착지를 먼저 골라 보세요.'; return; }
    [state.from, state.to] = [state.to, state.from];
    fillSelects();
    buildRoute();
  });

  /* ---------- simulation ---------- */
  function buildRoute() {
    const from = cityOf(state.from);
    const to = cityOf(state.to, from);
    const ch = Tunnel.chord(from, to);
    const opts = state.friction ? { gamma: GAMMA, tMax: 6 * 3600, dt: 0.5, sampleEvery: 4 } : { dt: 0.5, sampleEvery: 4 };
    const u = Tunnel.simulate('uniform', ch.half, ch.d, opts);
    const p = Tunnel.simulate('prem', ch.half, ch.d, opts);
    state.route = { from, to, ch };
    state.sims = { u, p };
    state.tEnd = state.friction ? opts.tMax : Math.max(u.tArrive, p.tArrive);
    state.t = 0;
    state.arrivedU = state.arrivedP = false;
    setPlaying(false);
    el.status.textContent = state.friction
      ? '마찰을 넣었습니다(설명용). 뛰어들면 반대편에 못 미쳐 멈추고, 되돌아오기를 되풀이합니다.'
      : `${from.name}에서 ${to.name}까지, 버튼을 누르면 두 캡슐이 동시에 뛰어듭니다.`;
    renderTrip();
    markCompareRow();
    sizeCanvases();
    frame();
  }

  function sampleAt(sim, t) {
    const { T, S, V } = sim;
    if (t <= 0) return { s: S[0], v: V[0] };
    const last = T.length - 1;
    if (t >= T[last]) return { s: S[last], v: V[last], done: true };
    let lo = 0, hi = last;
    while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (T[mid] <= t) lo = mid; else hi = mid; }
    const f = (t - T[lo]) / (T[hi] - T[lo]);
    return { s: S[lo] + (S[hi] - S[lo]) * f, v: V[lo] + (V[hi] - V[lo]) * f };
  }

  /* ---------- playback ---------- */
  let raf = 0, lastTs = 0;
  function setPlaying(on) {
    state.playing = on;
    el.play.setAttribute('aria-pressed', String(on));
    el.play.textContent = on ? '일시정지' : (state.t > 0 && state.t < state.tEnd ? '이어서' : '뛰어들기');
    cancelAnimationFrame(raf);
    if (on) { lastTs = performance.now(); raf = requestAnimationFrame(tick); }
  }
  function tick(ts) {
    const dt = Math.min(0.1, (ts - lastTs) / 1000);
    lastTs = ts;
    state.t = Math.min(state.tEnd, state.t + dt * state.speed);
    frame();
    if (state.t >= state.tEnd) { setPlaying(false); el.play.textContent = '다시 뛰어들기'; return; }
    raf = requestAnimationFrame(tick);
  }
  el.play.addEventListener('click', () => {
    if (!state.playing && state.t >= state.tEnd) { state.t = 0; state.arrivedU = state.arrivedP = false; }
    setPlaying(!state.playing);
  });
  el.reset.addEventListener('click', () => {
    state.t = 0; state.arrivedU = state.arrivedP = false;
    setPlaying(false);
    frame();
  });
  el.scrub.addEventListener('input', () => {
    setPlaying(false);
    state.t = +el.scrub.value / 1000 * state.tEnd;
    frame();
  });
  document.querySelector('.speed').addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    state.speed = +b.dataset.sp;
    for (const x of document.querySelectorAll('.speed__btn')) x.setAttribute('aria-pressed', String(x === b));
  });
  el.friction.addEventListener('change', () => { state.friction = el.friction.checked; buildRoute(); });

  /* ---------- per-frame update ---------- */
  function frame() {
    if (!state.sims) return;
    const { u, p } = state.sims;
    const su = sampleAt(u, state.t), sp = sampleAt(p, state.t);
    const d = state.route.ch.d;
    const ru = Math.hypot(d, su.s), rp = Math.hypot(d, sp.s);
    const tu = u.tArrive && state.t >= u.tArrive ? u.tArrive : state.t;
    const tp = p.tArrive && state.t >= p.tArrive ? p.tArrive : state.t;
    $('lv-t-u').textContent = clock(tu);
    $('lv-t-p').textContent = clock(tp);
    $('lv-d-u').textContent = km(Tunnel.R - ru);
    $('lv-d-p').textContent = km(Tunnel.R - rp);
    $('lv-v-u').textContent = kmh(su.v);
    $('lv-v-p').textContent = kmh(sp.v);
    $('lv-g-u').textContent = `${Tunnel.gUniform(ru).toFixed(2)} m/s²`;
    $('lv-g-p').textContent = `${Tunnel.gPREM(rp).toFixed(2)} m/s²`;
    el.scrub.value = state.tEnd ? Math.round(state.t / state.tEnd * 1000) : 0;
    el.scrub.setAttribute('aria-valuetext', `${clock(state.t)} 경과`);
    updateStatus(su, sp);
    drawEarth(su.s, sp.s);
    drawChartV();
    drawChartG(ru, rp);
  }

  function updateStatus(su, sp) {
    if (state.t <= 0) return;
    const { u, p } = state.sims;
    const { to } = state.route;
    if (state.friction) {
      el.status.textContent = state.t >= state.tEnd
        ? `${clock(state.t)}: 오르내리는 폭이 점점 줄어 거의 터널 한가운데에 멈췄습니다. 마찰이 있으면 결국 가장 낮은 곳에 머뭅니다.`
        : `${clock(state.t)}: 반대편 입구에 닿기 전에 멈추고 다시 떨어지기를 되풀이합니다.`;
      return;
    }
    const doneU = state.t >= u.tArrive, doneP = state.t >= p.tArrive;
    const diff = Math.abs(u.tArrive - p.tArrive);
    if (doneU && doneP) {
      el.status.textContent = `둘 다 ${to.name} 도착. 실제 지구 ${fmtDur(p.tArrive)}, 균일한 지구 ${fmtDur(u.tArrive)}. 아무도 붙잡지 않으면 다시 떨어져 같은 시간 뒤 출발점으로 돌아옵니다.`;
      if (!state.recorded) {
        state.recorded = true;
        if (window.WonderLab) {
          const prev = (WonderLab.load()[WonderLab.slug] || {}).trips || 0;
          WonderLab.record({ trips: prev + 1 });
        }
      }
      return;
    }
    state.recorded = false;
    if (doneP) {
      el.status.textContent = `실제 지구 캡슐 먼저 도착(${fmtDur(p.tArrive)})! 균일한 지구 캡슐은 ${diff >= 60 ? Math.round(diff / 60) + '분' : Math.round(diff) + '초'} 뒤에 닿습니다.`;
      return;
    }
    if (doneU) {
      el.status.textContent = `균일한 지구 캡슐 먼저 도착(${fmtDur(u.tArrive)}).`;
      return;
    }
    el.status.textContent = sp.s > 0
      ? '내려가는 중: 중력이 터널 앞쪽으로 끌어당겨 점점 빨라집니다.'
      : '올라가는 중: 이제 중력이 뒤에서 붙잡아 점점 느려집니다.';
  }

  /* ==============================================================
   * DRAWING
   * ============================================================ */
  const DPR = () => Math.min(window.devicePixelRatio || 1, 2);
  function fitCanvas(cv) {
    const r = cv.getBoundingClientRect();
    const w = Math.max(10, r.width), h = Math.max(10, r.height);
    const k = DPR();
    if (cv.width !== Math.round(w * k) || cv.height !== Math.round(h * k)) {
      cv.width = Math.round(w * k);
      cv.height = Math.round(h * k);
    }
    const c = cv.getContext('2d');
    c.setTransform(k, 0, 0, k, 0, 0);
    return [c, w, h];
  }
  function sizeCanvases() { /* canvases size themselves on draw */ }
  const ro = new ResizeObserver(() => frame());
  ro.observe(el.earth);
  ro.observe(el.chartV);

  const LAYERS = [
    { r: 6371, name: '지각', color: '#8a5a3c' },
    { r: 6346.6, name: '상부 맨틀', color: '#b4532a' },
    { r: 5701, name: '하부 맨틀', color: '#c2410c' },
    { r: 3480, name: '외핵 (액체)', color: '#f59e0b' },
    { r: 1221.5, name: '내핵 (고체)', color: '#fde68a' },
  ];

  function drawEarth(sU, sP) {
    const [c, w, h] = fitCanvas(el.earth);
    c.clearRect(0, 0, w, h);
    const S = Math.min(w, h);
    const cx = w / 2, cy = h / 2 + S * 0.02;
    const Rpx = S * 0.4;
    const k = Rpx / Tunnel.R;
    const { ch, from, to } = state.route;

    // space glow
    const gl = c.createRadialGradient(cx, cy, Rpx * 0.95, cx, cy, Rpx * 1.25);
    gl.addColorStop(0, 'rgba(56,189,248,0.18)');
    gl.addColorStop(1, 'rgba(56,189,248,0)');
    c.fillStyle = gl;
    c.beginPath(); c.arc(cx, cy, Rpx * 1.25, 0, Math.PI * 2); c.fill();

    // layers (cut-away)
    for (const L of LAYERS) {
      const rr = L.r * 1000 * k;
      const g = c.createRadialGradient(cx - rr * 0.3, cy - rr * 0.3, rr * 0.1, cx, cy, rr);
      g.addColorStop(0, shade(L.color, 0.25));
      g.addColorStop(1, shade(L.color, -0.2));
      c.fillStyle = g;
      c.beginPath(); c.arc(cx, cy, rr, 0, Math.PI * 2); c.fill();
    }
    // crust rim (true thickness is under a pixel at this scale; draw a hairline)
    c.strokeStyle = '#d6b48c';
    c.lineWidth = 1.5;
    c.beginPath(); c.arc(cx, cy, Rpx, 0, Math.PI * 2); c.stroke();

    // layer labels down the right side
    c.font = '600 11px "Noto Sans KR", sans-serif';
    c.textBaseline = 'middle';
    const labelAt = [[5701 + (6346.6 - 5701) / 2, '상부 맨틀'], [(3480 + 5701) / 2, '하부 맨틀'], [(1221.5 + 3480) / 2, '외핵 (액체 철)'], [0, '내핵 (고체 철)']];
    for (const [rKm, name] of labelAt) {
      const y = cy + rKm * 1000 * k;
      c.fillStyle = rKm === 0 ? 'rgba(60,30,0,0.85)' : 'rgba(255,240,220,0.85)';
      c.textAlign = 'center';
      c.fillText(name, cx, rKm === 0 ? cy + 14 : y);
    }
    c.textAlign = 'left';

    // tunnel endpoints: symmetric about the vertical, chord is horizontal
    const half = ch.angle / 2;
    const ax = cx - Rpx * Math.sin(half), bx = cx + Rpx * Math.sin(half);
    const ty = cy - ch.d * k;
    c.lineCap = 'round';
    c.strokeStyle = 'rgba(3,6,13,0.9)';
    c.lineWidth = 6;
    c.beginPath(); c.moveTo(ax, ty); c.lineTo(bx, ty); c.stroke();
    c.strokeStyle = 'rgba(226,232,240,0.55)';
    c.lineWidth = 1;
    c.beginPath(); c.moveTo(ax, ty); c.lineTo(bx, ty); c.stroke();

    // radius to centre (dashed) + max depth
    c.setLineDash([3, 4]);
    c.strokeStyle = 'rgba(255,255,255,0.35)';
    c.beginPath(); c.moveTo(cx, cy); c.lineTo(cx, cy - Rpx); c.stroke();
    c.setLineDash([]);
    c.beginPath(); c.arc(cx, cy, 2.5, 0, Math.PI * 2); c.fillStyle = '#fff'; c.fill();

    // city labels
    const lab = (x, y, text, alignRight) => {
      c.font = '700 12px "Noto Sans KR", sans-serif';
      const tw = c.measureText(text).width;
      const lx = Math.max(6, Math.min(w - tw - 6, alignRight ? x - tw - 10 : x + 10));
      const ly = y - 14;
      c.fillStyle = 'rgba(3,6,13,0.8)';
      c.fillRect(lx - 5, ly - 10, tw + 10, 20);
      c.fillStyle = '#f4f7ff';
      c.fillText(text, lx, ly);
    };
    lab(ax, ty, from.name, true);
    lab(bx, ty, to.name, false);
    for (const x of [ax, bx]) { c.beginPath(); c.arc(x, ty, 3.5, 0, Math.PI * 2); c.fillStyle = '#f4f7ff'; c.fill(); }

    const capsule = (s, color, dy) => {
      const x = cx - s * k, y = ty + dy;
      c.beginPath(); c.arc(x, y, 9, 0, Math.PI * 2);
      c.fillStyle = hexA(color, 0.25); c.fill();
      c.beginPath(); c.arc(x, y, 4.5, 0, Math.PI * 2);
      c.fillStyle = color; c.fill();
      c.strokeStyle = '#03060d'; c.lineWidth = 1.5; c.stroke();
    };
    capsule(sU, '#38bdf8', -5);
    capsule(sP, '#fbbf24', 5);

    // magnified inset for shallow tunnels
    const spanPx = bx - ax;
    if (spanPx < S * 0.3) drawInset(c, w, h, S, cx, cy, Rpx, k, sU, sP);

    // scale note
    c.font = '500 10.5px "IBM Plex Mono", monospace';
    c.fillStyle = 'rgba(214,222,236,0.7)';
    c.fillText('지구 반지름 6,371 km · 층 경계 실제 비율', 10, h - 10);
  }

  function drawInset(c, w, h, S, cx, cy, Rpx, k, sU, sP) {
    const { ch } = state.route;
    const bw = Math.min(w - 20, S * 0.86), bh = S * 0.3;
    const bx0 = (w - bw) / 2, by0 = cy + Rpx * 0.12;
    const zoom = (bw * 0.7) / (2 * ch.half * k); // relative to main scale
    const K = k * zoom;
    c.save();
    c.fillStyle = 'rgba(3,6,13,0.92)';
    c.strokeStyle = 'rgba(255,255,255,0.25)';
    c.lineWidth = 1;
    roundRect(c, bx0, by0, bw, bh, 12);
    c.fill(); c.stroke();
    c.beginPath(); roundRect(c, bx0, by0, bw, bh, 12); c.clip();
    // inset frame: chord midpoint mapped to box centre, chord near the top third
    const mx = bx0 + bw / 2, my = by0 + bh * 0.36;
    const ecx = mx, ecy = my + ch.d * K; // Earth centre in inset coords (far below)
    const Rz = Tunnel.R * K;
    // ground + crust bands as huge circles
    const bands = [[6371, '#8a5a3c'], [6346.6, '#b4532a']];
    for (const [rKm, col] of bands) {
      c.fillStyle = col;
      c.beginPath(); c.arc(ecx, ecy, rKm * 1000 * K, 0, Math.PI * 2); c.fill();
    }
    c.strokeStyle = '#d6b48c'; c.lineWidth = 1.5;
    c.beginPath(); c.arc(ecx, ecy, Rz, 0, Math.PI * 2); c.stroke();
    // tunnel
    const ax = mx - ch.half * K, bx = mx + ch.half * K;
    c.strokeStyle = 'rgba(3,6,13,0.95)'; c.lineWidth = 5; c.lineCap = 'round';
    c.beginPath(); c.moveTo(ax, my); c.lineTo(bx, my); c.stroke();
    // depth marker
    const yTop = ecy - Rz;
    c.setLineDash([3, 3]); c.strokeStyle = 'rgba(255,255,255,0.6)'; c.lineWidth = 1;
    c.beginPath(); c.moveTo(mx, yTop); c.lineTo(mx, my); c.stroke(); c.setLineDash([]);
    c.font = '600 11px "Noto Sans KR", sans-serif';
    c.fillStyle = '#f4f7ff';
    c.textAlign = 'left';
    c.textBaseline = 'middle';
    c.fillText(`가장 깊은 곳 ${km(ch.maxDepth)}`, mx + 8, (yTop + my) / 2);
    for (const [s, col, dy] of [[sU, '#38bdf8', -4], [sP, '#fbbf24', 4]]) {
      c.beginPath(); c.arc(mx - s * K, my + dy, 4.5, 0, Math.PI * 2); c.fillStyle = col; c.fill();
    }
    c.restore();
    c.font = '700 10.5px "IBM Plex Mono", monospace';
    c.fillStyle = 'rgba(214,222,236,0.85)';
    c.textBaseline = 'alphabetic';
    c.fillText(`확대 ×${Math.round(zoom)} · 가로세로 같은 비율`, bx0 + 10, by0 + bh - 10);
  }

  function drawChartV() {
    const [c, w, h] = fitCanvas(el.chartV);
    c.clearRect(0, 0, w, h);
    const { u, p } = state.sims;
    const pad = { l: 34, r: 8, t: 8, b: 20 };
    const tEnd = state.tEnd || 1;
    const vMax = Math.max(u.vMax, p.vMax, 1) / 1000;
    const yMax = niceCeil(vMax);
    const X = (t) => pad.l + t / tEnd * (w - pad.l - pad.r);
    const Y = (v) => h - pad.b - v / yMax * (h - pad.t - pad.b);
    axes(c, w, h, pad, yMax, (v) => v.toFixed(yMax < 2 ? 1 : 0), tEnd);
    for (const [sim, col] of [[u, '#38bdf8'], [p, '#fbbf24']]) {
      c.strokeStyle = col; c.lineWidth = 2;
      c.beginPath();
      const step = Math.max(1, Math.floor(sim.T.length / 400));
      for (let i = 0; i < sim.T.length; i += step) {
        const x = X(sim.T[i]), y = Y(Math.abs(sim.V[i]) / 1000);
        if (i) c.lineTo(x, y); else c.moveTo(x, y);
      }
      c.stroke();
      const sm = sampleAt(sim, state.t);
      c.beginPath(); c.arc(X(Math.min(state.t, sim.T[sim.T.length - 1])), Y(Math.abs(sm.v) / 1000), 4, 0, Math.PI * 2);
      c.fillStyle = col; c.fill();
    }
    c.strokeStyle = 'rgba(255,255,255,0.35)'; c.lineWidth = 1;
    c.beginPath(); c.moveTo(X(state.t), pad.t); c.lineTo(X(state.t), h - pad.b); c.stroke();
  }

  function drawChartG(ru, rp) {
    const [c, w, h] = fitCanvas(el.chartG);
    c.clearRect(0, 0, w, h);
    const pad = { l: 34, r: 8, t: 8, b: 20 };
    const R = Tunnel.R, yMax = 12;
    const X = (r) => pad.l + r / R * (w - pad.l - pad.r);
    const Y = (g) => h - pad.b - g / yMax * (h - pad.t - pad.b);
    // layer shading
    const bands = [[0, 1221.5, 'rgba(253,230,138,0.10)'], [1221.5, 3480, 'rgba(245,158,11,0.08)'], [3480, 6371, 'rgba(194,65,12,0.06)']];
    for (const [a, b, col] of bands) { c.fillStyle = col; c.fillRect(X(a * 1000), pad.t, X(b * 1000) - X(a * 1000), h - pad.t - pad.b); }
    c.fillStyle = 'rgba(214,222,236,0.6)';
    c.font = '500 10px "Noto Sans KR", sans-serif';
    c.textBaseline = 'top';
    c.fillText('내핵', X(300e3), pad.t + 2);
    c.fillText('외핵', X(2000e3), pad.t + 2);
    c.fillText('맨틀', X(4600e3), pad.t + 2);
    axes(c, w, h, pad, yMax, (v) => String(v), null, true);
    // tunnel's deepest point
    const d = state.route.ch.d;
    c.setLineDash([3, 4]); c.strokeStyle = 'rgba(255,255,255,0.35)';
    c.beginPath(); c.moveTo(X(d), pad.t); c.lineTo(X(d), h - pad.b); c.stroke(); c.setLineDash([]);
    // curves
    c.strokeStyle = '#38bdf8'; c.lineWidth = 2;
    c.beginPath(); c.moveTo(X(0), Y(0)); c.lineTo(X(R), Y(Tunnel.gSurf)); c.stroke();
    c.strokeStyle = '#fbbf24';
    c.beginPath();
    for (let i = 0; i <= 300; i++) {
      const r = R * i / 300, x = X(r), y = Y(Tunnel.gPREM(r));
      if (i) c.lineTo(x, y); else c.moveTo(x, y);
    }
    c.stroke();
    for (const [r, g, col] of [[ru, Tunnel.gUniform(ru), '#38bdf8'], [rp, Tunnel.gPREM(rp), '#fbbf24']]) {
      c.beginPath(); c.arc(X(r), Y(g), 4.5, 0, Math.PI * 2); c.fillStyle = col; c.fill();
      c.strokeStyle = '#03060d'; c.lineWidth = 1.5; c.stroke();
    }
  }

  function axes(c, w, h, pad, yMax, fy, tEnd, isRadius) {
    c.strokeStyle = 'rgba(255,255,255,0.12)';
    c.fillStyle = 'rgba(214,222,236,0.65)';
    c.lineWidth = 1;
    c.font = '500 10px "IBM Plex Mono", monospace';
    c.textBaseline = 'middle';
    c.textAlign = 'right';
    const ticks = 4;
    for (let i = 0; i <= ticks; i++) {
      const v = yMax * i / ticks;
      const y = h - pad.b - i / ticks * (h - pad.t - pad.b);
      c.beginPath(); c.moveTo(pad.l, y); c.lineTo(w - pad.r, y); c.stroke();
      c.fillText(fy(Math.round(v * 10) / 10), pad.l - 5, y);
    }
    c.textAlign = 'center';
    c.textBaseline = 'top';
    if (isRadius) {
      for (const r of [0, 2000, 4000, 6371]) {
        c.fillText(r === 0 ? '중심' : `${r.toLocaleString('ko-KR')} km`, Math.min(w - 26, pad.l + r / 6371 * (w - pad.l - pad.r)), h - pad.b + 5);
      }
    } else {
      const stepMin = tEnd > 3 * 3600 ? 60 : tEnd > 5400 ? 30 : 10;
      for (let m = 0; m * 60 <= tEnd; m += stepMin) {
        c.fillText(`${m}분`, pad.l + m * 60 / tEnd * (w - pad.l - pad.r), h - pad.b + 5);
      }
    }
    c.textAlign = 'left';
  }

  function niceCeil(x) {
    const p = 10 ** Math.floor(Math.log10(x));
    for (const m of [1, 2, 2.5, 5, 10]) if (m * p >= x) return m * p;
    return 10 * p;
  }
  function roundRect(c, x, y, w, h, r) {
    c.beginPath();
    c.moveTo(x + r, y); c.lineTo(x + w - r, y); c.quadraticCurveTo(x + w, y, x + w, y + r);
    c.lineTo(x + w, y + h - r); c.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    c.lineTo(x + r, y + h); c.quadraticCurveTo(x, y + h, x, y + h - r);
    c.lineTo(x, y + r); c.quadraticCurveTo(x, y, x + r, y);
    c.closePath();
  }
  function hexA(hex, a) {
    const n = parseInt(hex.slice(1), 16);
    return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`;
  }
  function shade(hex, f) {
    const n = parseInt(hex.slice(1), 16);
    const ch = [n >> 16, (n >> 8) & 255, n & 255].map((v) => Math.round(f > 0 ? v + (255 - v) * f : v * (1 + f)));
    return `rgb(${ch.join(',')})`;
  }

  /* ==============================================================
   * TABLES
   * ============================================================ */
  function renderTrip() {
    const { ch, from, to } = state.route;
    const { u, p } = state.sims;
    const timeCell = (sim) => (sim.tArrive ? fmtDur(sim.tArrive) : '도착 못 함');
    el.trip.innerHTML = `
      <div class="trip__card"><span>터널 길이 (직선)</span><strong>${km(ch.length)}</strong><small>땅 위로 돌아가면 ${km(ch.surface)}</small></div>
      <div class="trip__card"><span>가장 깊은 곳</span><strong>${km(ch.maxDepth)}</strong><small>${ch.d < 1221.5e3 ? '내핵을 지납니다' : ch.d < 3480e3 ? '외핵을 지납니다' : ch.d < 6346.6e3 ? '맨틀까지 내려갑니다' : '지각 안에서 지나갑니다'}</small></div>
      <div class="trip__card"><span>걸리는 시간</span><strong class="u">${timeCell(u)}</strong><strong class="p">${timeCell(p)}</strong><small>균일 / 실제 지구${state.friction ? ' · 마찰 켜짐' : ''}</small></div>
      <div class="trip__card"><span>최고 속도</span><strong class="u">${kmh(u.vMax)}</strong><strong class="p">${kmh(p.vMax)}</strong><small>초속 ${(u.vMax / 1000).toFixed(2)} / ${(p.vMax / 1000).toFixed(2)} km</small></div>`;
    const anti = Tunnel.antipode(from.lat, from.lon);
    if (to.id === ANTI) el.trip.insertAdjacentHTML('beforeend', `<div class="trip__card" style="grid-column:1/-1"><span>${from.name}(${coord(from)})의 정반대편</span><strong>${coord(anti)}</strong></div>`);
  }

  let cmpRows = [];
  function renderCompare() {
    const seoul = CITIES[0];
    const dests = [cityOf(ANTI, seoul), ...CITIES.slice(1)];
    cmpRows = dests.map((to) => {
      const ch = Tunnel.chord(seoul, to);
      const u = Tunnel.simulate('uniform', ch.half, ch.d, { dt: 1 });
      const p = Tunnel.simulate('prem', ch.half, ch.d, { dt: 1 });
      return { id: to.id, name: to.name, ch, tu: u.tArrive, tp: p.tArrive };
    }).sort((a, b) => a.ch.length - b.ch.length);
    el.cmp.innerHTML = cmpRows.map((r) => `<tr data-id="${r.id}">
      <td>${r.name}</td><td>${km(r.ch.length)}</td><td>${km(r.ch.maxDepth)}</td>
      <td class="u">${fmtDur(r.tu)}</td><td class="p">${fmtDur(r.tp)}</td></tr>`).join('');
  }
  function markCompareRow() {
    for (const tr of el.cmp.querySelectorAll('tr')) {
      tr.classList.toggle('is-current', state.from === 'seoul' && tr.dataset.id === state.to);
    }
  }

  /* ==============================================================
   * BOOT
   * ============================================================ */
  $('hook-time').textContent = fmtDur(Tunnel.halfPeriodUniform());
  fillSelects();
  renderCompare();
  buildRoute();
  window.addEventListener('resize', () => frame());
  if (reduceMotion) state.speed = 600, document.querySelectorAll('.speed__btn').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.sp === '600')));
})();
