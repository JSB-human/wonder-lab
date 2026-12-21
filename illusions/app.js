(() => {
  const tok = (name, fallback) => getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback;

  const P = {
    sheet: tok('--color-plate-light', '#f5f1e8'),
    ink: tok('--color-plate-dark', '#11151f'),
    ink2: '#2a303d',
    rule: '#a8a296',
    accent: tok('--color-accent', '#e04f2a'),
    mortar: '#7e838c',
    darkTile: '#131720',
    lightTile: '#f7f4ec',
    bandSurface: tok('--color-plate-dark', '#11151f'),
    mibDot: tok('--color-mib-dot', '#f2da5e'),
    lilac: tok('--color-lilac', '#eb6eb4'),
    snakeHi: '#f7f4ec',
    snakeMid: '#4c7be0',
    snakeLo: '#131720',
    snakeWarm: '#f0c44c'
  };

  /* Theme toggle (Gallery Obsidian Dark <-> Warm Atelier Light) */
  const themeBtn = document.getElementById('theme-toggle');
  if (themeBtn) {
    const syncTheme = () => {
      const isLight = document.documentElement.dataset.theme === 'light';
      themeBtn.textContent = isLight ? '다크' : '라이트';
      themeBtn.setAttribute('aria-pressed', String(isLight));
      P.accent = tok('--color-accent', '#e04f2a');
    };
    themeBtn.addEventListener('click', () => {
      const isLight = document.documentElement.dataset.theme === 'light';
      if (isLight) delete document.documentElement.dataset.theme;
      else document.documentElement.dataset.theme = 'light';
      syncTheme();
    });
    syncTheme();
  }

  function setupCanvas(id) {
    const el = document.getElementById(id);
    if (!el) return null;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = el.width;
    const h = el.height;
    el.width = w * dpr;
    el.height = h * dpr;
    const ctx = el.getContext('2d');
    ctx.scale(dpr, dpr);
    return { el, ctx, w, h };
  }

  /* Global motion pause & viewport visibility registry */
  let globalPaused = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const pauseBtn = document.getElementById('global-pause');
  const syncPause = () => {
    pauseBtn.setAttribute('aria-pressed', String(globalPaused));
    pauseBtn.textContent = globalPaused ? '재생' : '멈춤';
  };
  syncPause();
  pauseBtn.addEventListener('click', () => {
    globalPaused = !globalPaused;
    syncPause();
  });

  const visibleSet = new Set();
  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (e.isIntersecting) visibleSet.add(e.target);
      else visibleSet.delete(e.target);
    });
  }, { rootMargin: '120px' });

  const animLoop = [];
  function registerAnim(canvasEl, fn) {
    io.observe(canvasEl);
    animLoop.push({ el: canvasEl, fn });
  }

  /* Category Filter */
  const filterBtns = document.querySelectorAll('[data-filter]');
  const cards = document.querySelectorAll('#gallery-grid > .card');
  filterBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const cat = btn.dataset.filter;
      filterBtns.forEach((b) => b.setAttribute('aria-selected', String(b === btn)));
      cards.forEach((card) => {
        card.hidden = (cat !== 'all' && card.dataset.cat !== cat);
      });
    });
  });

  /* Focus Modal (moves the live card temporarily into dialog so controls keep working) */
  const modal = document.getElementById('focus-modal');
  const modalBody = document.getElementById('modal-body');
  const modalTitle = document.getElementById('modal-title');
  const modalClose = document.getElementById('modal-close');
  let activeCard = null;
  let placeholder = null;

  function closeFocusModal() {
    if (activeCard && placeholder && placeholder.parentNode) {
      placeholder.parentNode.insertBefore(activeCard, placeholder);
      placeholder.remove();
    }
    activeCard = null;
    placeholder = null;
    if (modal.open) modal.close();
  }

  document.querySelectorAll('[data-focus]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const card = btn.closest('.card');
      if (!card) return;
      activeCard = card;
      placeholder = document.createComment('card-slot');
      card.parentNode.insertBefore(placeholder, card);
      modalTitle.textContent = card.querySelector('.card__title')?.textContent || '집중 보기';
      modalBody.appendChild(card);
      modal.showModal();
    });
  });

  modalClose.addEventListener('click', closeFocusModal);
  modal.addEventListener('cancel', (e) => {
    e.preventDefault();
    closeFocusModal();
  });
  modal.addEventListener('click', (e) => {
    if (e.target === modal) closeFocusModal();
  });

  /* ===========================================================
   * 01. SPIRAL MOTION AFTEREFFECT (Waterfall Illusion)
   * ========================================================= */
  const spiral = setupCanvas('c-spiral');
  if (spiral) {
    const { el, ctx, w, h } = spiral;
    const readout = document.getElementById('spiral-readout');
    const testBtn = document.getElementById('spiral-test');
    const revBtn = document.getElementById('spiral-rev');

    let angle = 0;
    let dir = 1;
    let phase = 'spin'; // 'spin' | 'countdown' | 'text'
    let timerLeft = 0;

    function drawSpiral() {
      ctx.fillStyle = P.ink;
      ctx.fillRect(0, 0, w, h);

      if (phase === 'text') {
        ctx.fillStyle = P.sheet;
        ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = P.ink;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.font = '600 32px "Hanken Grotesk", sans-serif';
        ctx.fillText('이 글자는 멈춰 있습니다.', w / 2, h / 2 - 24);
        ctx.font = '500 18px "Newsreader", serif';
        ctx.fillText('그런데 화면이 부풀어 오르거나 녹아내리는 것처럼 보이지 않나요?', w / 2, h / 2 + 24);
        return;
      }

      const cx = w / 2;
      const cy = h / 2;
      const maxR = Math.hypot(cx, cy);
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(angle);
      ctx.strokeStyle = P.lightTile;
      ctx.lineWidth = 14;
      ctx.beginPath();
      for (let t = 0; t < 44; t += 0.08) {
        const r = t * 9.5;
        if (r > maxR + 20) break;
        const x = Math.cos(t) * r;
        const y = Math.sin(t) * r;
        if (t === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
      ctx.restore();

      // Fixation dot
      ctx.fillStyle = P.accent;
      ctx.beginPath();
      ctx.arc(cx, cy, 6, 0, Math.PI * 2);
      ctx.fill();
    }

    testBtn.addEventListener('click', () => {
      if (phase === 'text') {
        phase = 'spin';
        readout.textContent = '회전 중';
        testBtn.textContent = '10초 응시 시작';
        return;
      }
      phase = 'countdown';
      timerLeft = 10.0;
      testBtn.textContent = '응시 중...';
    });

    revBtn.addEventListener('click', () => {
      dir *= -1;
    });

    drawSpiral();
    registerAnim(el, (dt) => {
      if (phase === 'text') return;
      angle += dir * dt * 0.0055;
      if (phase === 'countdown') {
        timerLeft -= dt / 1000;
        if (timerLeft <= 0) {
          phase = 'text';
          readout.textContent = '정지 화면!';
          testBtn.textContent = '다시 돌리기';
        } else {
          readout.textContent = `${timerLeft.toFixed(1)}초 남음`;
        }
      }
      drawSpiral();
    });
  }

  /* ===========================================================
   * 02. NEGATIVE COLOR AFTERIMAGE (Complementary Ghost)
   * ========================================================= */
  const after = setupCanvas('c-afterimage');
  if (after) {
    const { el, ctx, w, h } = after;
    const readout = document.getElementById('after-readout');
    const startBtn = document.getElementById('after-start');
    const blankBtn = document.getElementById('after-blank');

    let showBlank = false;
    let countdown = 0;

    function drawAfterimage() {
      if (showBlank) {
        ctx.fillStyle = '#f5f7fa';
        ctx.fillRect(0, 0, w, h);
        // Tiny fixation dot so eyes stay steady on blank sheet
        ctx.fillStyle = '#18202c';
        ctx.beginPath();
        ctx.arc(w / 2, h / 2, 4, 0, Math.PI * 2);
        ctx.fill();
        return;
      }

      // Complementary inverted Taegeuk / geometric emblem:
      // Cyan (#00e5e5) -> Red afterimage, Yellow (#ffe600) -> Blue afterimage,
      // Black (#000000) -> Bright White afterimage, White -> Dark bars!
      ctx.fillStyle = '#0e131a';
      ctx.fillRect(0, 0, w, h);

      const cx = w / 2;
      const cy = h / 2;
      const R = 105;

      // Top half CYAN (produces vivid RED afterimage)
      ctx.fillStyle = '#00e5e5';
      ctx.beginPath();
      ctx.arc(cx, cy, R, Math.PI, 0);
      ctx.closePath();
      ctx.fill();

      // Bottom half YELLOW (produces vivid BLUE afterimage)
      ctx.fillStyle = '#ffe600';
      ctx.beginPath();
      ctx.arc(cx, cy, R, 0, Math.PI);
      ctx.closePath();
      ctx.fill();

      // S-curve circles
      ctx.fillStyle = '#00e5e5';
      ctx.beginPath();
      ctx.arc(cx - R / 2, cy, R / 2, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#ffe600';
      ctx.beginPath();
      ctx.arc(cx + R / 2, cy, R / 2, 0, Math.PI * 2);
      ctx.fill();

      // Four bright white corner blocks (produce dark trigrams/frame afterimage)
      ctx.fillStyle = '#ffffff';
      const corners = [[-190, -100], [150, -100], [-190, 65], [150, 65]];
      corners.forEach(([ox, oy]) => {
        ctx.fillRect(cx + ox, cy + oy, 42, 10);
        ctx.fillRect(cx + ox, cy + oy + 16, 42, 10);
        ctx.fillRect(cx + ox, cy + oy + 32, 42, 10);
      });

      // Central fixation dot
      ctx.fillStyle = '#111111';
      ctx.beginPath();
      ctx.arc(cx, cy, 5, 0, Math.PI * 2);
      ctx.fill();
    }

    startBtn.addEventListener('click', () => {
      showBlank = false;
      blankBtn.setAttribute('aria-pressed', 'false');
      countdown = 10.0;
      drawAfterimage();
    });

    blankBtn.addEventListener('click', () => {
      countdown = 0;
      showBlank = !showBlank;
      blankBtn.setAttribute('aria-pressed', String(showBlank));
      readout.textContent = showBlank ? '흰 화면 (잔상 확인)' : '대기';
      drawAfterimage();
    });

    drawAfterimage();
    registerAnim(el, (dt) => {
      if (countdown > 0) {
        countdown -= dt / 1000;
        if (countdown <= 0) {
          countdown = 0;
          showBlank = true;
          blankBtn.setAttribute('aria-pressed', 'true');
          readout.textContent = '잔상이 보이나요?';
          drawAfterimage();
        } else {
          readout.textContent = `${countdown.toFixed(1)}초 응시`;
        }
      }
    });
  }

  /* ===========================================================
   * 03. BENHAM'S TOP (Fechner Subjective Colors)
   * ========================================================= */
  const benham = setupCanvas('c-benham');
  if (benham) {
    const { el, ctx, w, h } = benham;
    const speedInput = document.getElementById('benham-speed');
    const dirBtn = document.getElementById('benham-dir');
    const readout = document.getElementById('benham-readout');

    let angle = 0;
    let dir = 1;

    function drawBenham() {
      ctx.fillStyle = P.sheet;
      ctx.fillRect(0, 0, w, h);

      const cx = w / 2;
      const cy = h / 2;
      const R = 152;

      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(angle);

      // White disc
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(0, 0, R, 0, Math.PI * 2);
      ctx.fill();

      // Solid black semicircle
      ctx.fillStyle = '#0d1015';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, R, 0, Math.PI);
      ctx.closePath();
      ctx.fill();

      // 4 groups of 3 concentric black 45-degree arcs on the white half
      ctx.strokeStyle = '#0d1015';
      ctx.lineWidth = 4.5;
      const radii = [
        [28, 38, 48],
        [62, 72, 82],
        [96, 106, 116],
        [128, 138, 146]
      ];
      radii.forEach((group, gIdx) => {
        const startA = Math.PI + gIdx * (Math.PI / 4);
        const endA = startA + Math.PI / 4;
        group.forEach((r) => {
          ctx.beginPath();
          ctx.arc(0, 0, r, startA, endA);
          ctx.stroke();
        });
      });

      // Outer crisp ring
      ctx.strokeStyle = '#0d1015';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, R, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    dirBtn.addEventListener('click', () => {
      dir *= -1;
    });

    drawBenham();
    registerAnim(el, (dt) => {
      const v = Number(speedInput.value);
      const rps = (v / 100) * 11; // 0..11 rev/sec (sweet spot ~5-7 rps = 300-420 RPM)
      readout.textContent = `${Math.round(rps * 60)} RPM`;
      angle += dir * rps * Math.PI * 2 * (dt / 1000);
      drawBenham();
    });
  }

  /* ===========================================================
   * 04. BISTABLE 3D DOTTED SPHERE (Structure-from-Motion)
   * ========================================================= */
  const sphere = setupCanvas('c-sphere');
  if (sphere) {
    const { el, ctx, w, h } = sphere;
    const speedInput = document.getElementById('sphere-speed');
    const hintBtn = document.getElementById('sphere-hint');
    const readout = document.getElementById('sphere-readout');

    // Generate 220 uniform-ish points on unit sphere
    const pts = [];
    for (let i = 0; i < 220; i++) {
      const y = 1 - (i / 219) * 2;
      const r = Math.sqrt(Math.max(0, 1 - y * y));
      const theta = i * 2.3999632; // golden angle
      pts.push({ x: Math.cos(theta) * r, y, z: Math.sin(theta) * r });
    }

    let angle = 0;
    let showHint = false;

    function drawSphere() {
      ctx.fillStyle = P.ink;
      ctx.fillRect(0, 0, w, h);

      const cx = w / 2;
      const cy = h / 2;
      const R = 140;
      const cosA = Math.cos(angle);
      const sinA = Math.sin(angle);

      pts.forEach((p) => {
        const rx = p.x * cosA - p.z * sinA;
        const rz = p.x * sinA + p.z * cosA;
        const sx = cx + rx * R;
        const sy = cy + p.y * R;

        if (showHint) {
          ctx.fillStyle = rz > 0 ? P.mibDot : P.snakeMid;
          const rad = rz > 0 ? 4.2 : 2.2;
          ctx.beginPath();
          ctx.arc(sx, sy, rad, 0, Math.PI * 2);
          ctx.fill();
        } else {
          // Orthographic projection with identical dot size => purely bistable!
          ctx.fillStyle = P.lightTile;
          ctx.beginPath();
          ctx.arc(sx, sy, 3.2, 0, Math.PI * 2);
          ctx.fill();
        }
      });
    }

    hintBtn.addEventListener('click', () => {
      showHint = !showHint;
      hintBtn.setAttribute('aria-pressed', String(showHint));
      readout.textContent = showHint ? '앞=노랑 뒤=파랑' : '깊이 0 (모호)';
      drawSphere();
    });

    drawSphere();
    registerAnim(el, (dt) => {
      const spd = Number(speedInput.value) / 100;
      angle += (0.0004 + spd * 0.0022) * dt;
      drawSphere();
    });
  }

  /* ===========================================================
   * 05. CAFÉ WALL
   * ========================================================= */
  const cw = setupCanvas('c-cafewall');
  if (cw) {
    const { ctx, w, h } = cw;
    const offsetInput = document.getElementById('cw-offset');
    const guideBtn = document.getElementById('cw-guide');
    const readout = document.getElementById('cw-readout');
    let guide = false;

    function drawCW() {
      const pct = Number(offsetInput.value);
      const rows = 8;
      const mortarH = 2;
      const tileH = (h - mortarH * (rows + 1)) / rows;
      const tileW = 56;
      const pattern = [0, 0.36, 0.72, 0.36, 0, 0.36, 0.72, 0.36];

      ctx.fillStyle = P.mortar;
      ctx.fillRect(0, 0, w, h);

      for (let r = 0; r < rows; r++) {
        const y = mortarH + r * (tileH + mortarH);
        const shift = pattern[r % pattern.length] * tileW * (pct / 100);
        for (let col = -2; col * tileW + shift < w + tileW; col++) {
          ctx.fillStyle = col % 2 === 0 ? P.darkTile : P.lightTile;
          ctx.fillRect(col * tileW + shift, y, tileW, tileH);
        }
      }

      if (guide) {
        ctx.strokeStyle = P.accent;
        ctx.lineWidth = 2.5;
        for (let r = 1; r < rows; r++) {
          const y = r * (tileH + mortarH) + mortarH / 2;
          ctx.beginPath();
          ctx.moveTo(0, y);
          ctx.lineTo(w, y);
          ctx.stroke();
        }
        readout.textContent = '기울기 0.0° 확인';
      } else {
        readout.textContent = `어긋남 ${pct}%`;
      }
    }

    offsetInput.addEventListener('input', drawCW);
    guideBtn.addEventListener('click', () => {
      guide = !guide;
      guideBtn.setAttribute('aria-pressed', String(guide));
      drawCW();
    });
    drawCW();
  }

  /* ===========================================================
   * 06. ADELSON CHECKER SHADOW
   * ========================================================= */
  const checker = setupCanvas('c-checker');
  if (checker) {
    const { ctx, w, h } = checker;
    const slider = document.getElementById('checker-bridge');
    const toggleBtn = document.getElementById('checker-toggle');

    function drawChecker() {
      const v = Number(slider.value);
      toggleBtn.setAttribute('aria-pressed', String(v >= 95));
      const SAME_GREY = '#787c82';

      ctx.fillStyle = '#dde2e9';
      ctx.fillRect(0, 0, w, h);

      const cols = 5, rows = 5;
      const ox = 94, oy = 152;
      const ux = 78, uy = -20;
      const vx = 44, vy = 35;

      const tilePoly = (c, r) => [
        { x: ox + c * ux + r * vx, y: oy + c * uy + r * vy },
        { x: ox + (c + 1) * ux + r * vx, y: oy + (c + 1) * uy + r * vy },
        { x: ox + (c + 1) * ux + (r + 1) * vx, y: oy + (c + 1) * uy + (r + 1) * vy },
        { x: ox + c * ux + (r + 1) * vx, y: oy + c * uy + (r + 1) * vy }
      ];
      const fillPoly = (pts, fill) => {
        ctx.beginPath();
        ctx.moveTo(pts[0].x, pts[0].y);
        for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
        ctx.closePath();
        ctx.fillStyle = fill;
        ctx.fill();
      };

      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const isLight = (r + c) % 2 === 1;
          const inShadow = (c >= 2 && r >= 1 && r <= 3) || (c === 1 && r >= 2 && r <= 3);
          let fill = inShadow ? (isLight ? SAME_GREY : '#3a3e44') : (isLight ? '#d8dde3' : SAME_GREY);
          fillPoly(tilePoly(c, r), fill);
        }
      }

      const grad = ctx.createRadialGradient(330, 198, 25, 330, 198, 138);
      grad.addColorStop(0, 'rgba(18, 24, 34, 0.20)');
      grad.addColorStop(1, 'rgba(18, 24, 34, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(330, 198, 130, 65, -0.15, 0, Math.PI * 2);
      ctx.fill();

      const polyA = tilePoly(1, 0);
      const polyB = tilePoly(2, 2);
      fillPoly(polyA, SAME_GREY);
      fillPoly(polyB, SAME_GREY);

      // Cylinder
      const cx = 420, cy = 54, cw0 = 80, ch0 = 124;
      const cg = ctx.createLinearGradient(cx, 0, cx + cw0, 0);
      cg.addColorStop(0, '#446a5d');
      cg.addColorStop(0.35, '#72a392');
      cg.addColorStop(1, '#274239');
      ctx.fillStyle = cg;
      ctx.fillRect(cx, cy, cw0, ch0);
      ctx.beginPath();
      ctx.ellipse(cx + cw0 / 2, cy + ch0, cw0 / 2, 13, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#89b7a7';
      ctx.beginPath();
      ctx.ellipse(cx + cw0 / 2, cy, cw0 / 2, 13, 0, 0, Math.PI * 2);
      ctx.fill();

      const mid = (p) => ({ x: (p[0].x + p[2].x) / 2, y: (p[0].y + p[2].y) / 2 });
      const cA = mid(polyA), cB = mid(polyB);

      if (v > 0) {
        const t = v / 100;
        ctx.strokeStyle = SAME_GREY;
        ctx.lineWidth = 28;
        ctx.beginPath();
        ctx.moveTo(cA.x, cA.y);
        ctx.lineTo(cA.x + (cB.x - cA.x) * t, cA.y + (cB.y - cA.y) * t);
        ctx.stroke();
      }

      ctx.fillStyle = '#121820';
      ctx.font = '600 16px "Hanken Grotesk", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('A', cA.x, cA.y);
      ctx.fillText('B', cB.x, cB.y);
    }

    slider.addEventListener('input', drawChecker);
    toggleBtn.addEventListener('click', () => {
      slider.value = Number(slider.value) >= 95 ? '0' : '100';
      drawChecker();
    });
    drawChecker();
  }

  /* ===========================================================
   * 07. ROTATING SNAKES (Static Peripheral Drift)
   * ========================================================= */
  const snakes = setupCanvas('c-snakes');
  if (snakes) {
    const { ctx, w, h } = snakes;
    const contrastInput = document.getElementById('snakes-contrast');
    const crossBtn = document.getElementById('snakes-cross');
    let showCross = false;

    function drawSnakes() {
      ctx.fillStyle = P.bandSurface;
      ctx.fillRect(0, 0, w, h);

      const alpha = Number(contrastInput.value) / 100;
      const wheels = [
        { x: w * 0.27, y: h * 0.5, dir: 1 },
        { x: w * 0.73, y: h * 0.5, dir: -1 }
      ];
      const rings = [112, 82, 54, 28];
      const segs = 20;
      const cols = [P.snakeLo, P.snakeMid, P.snakeHi, P.snakeWarm];

      ctx.save();
      ctx.globalAlpha = 0.2 + alpha * 0.8;
      wheels.forEach((wh) => {
        rings.forEach((rOut, rIdx) => {
          const rIn = rIdx === rings.length - 1 ? 10 : rings[rIdx + 1];
          const dir = rIdx % 2 === 0 ? wh.dir : -wh.dir;
          for (let i = 0; i < segs; i++) {
            const a0 = (i * Math.PI * 2) / segs;
            const sub = (Math.PI * 2) / segs / 4;
            for (let k = 0; k < 4; k++) {
              ctx.fillStyle = cols[dir > 0 ? k : 3 - k];
              ctx.beginPath();
              ctx.arc(wh.x, wh.y, rOut, a0 + k * sub, a0 + (k + 1) * sub);
              ctx.arc(wh.x, wh.y, rIn, a0 + (k + 1) * sub, a0 + k * sub, true);
              ctx.closePath();
              ctx.fill();
            }
          }
        });
      });
      ctx.restore();

      if (showCross) {
        ctx.strokeStyle = P.accent;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(w / 2 - 12, h / 2);
        ctx.lineTo(w / 2 + 12, h / 2);
        ctx.moveTo(w / 2, h / 2 - 12);
        ctx.lineTo(w / 2, h / 2 + 12);
        ctx.stroke();
      }
    }

    contrastInput.addEventListener('input', drawSnakes);
    crossBtn.addEventListener('click', () => {
      showCross = !showCross;
      crossBtn.setAttribute('aria-pressed', String(showCross));
      drawSnakes();
    });
    drawSnakes();
  }

  /* ===========================================================
   * 08. LILAC CHASER
   * ========================================================= */
  const lilac = setupCanvas('c-lilac');
  if (lilac) {
    const { el, ctx, w, h } = lilac;
    const speedInput = document.getElementById('lilac-speed');
    const readout = document.getElementById('lilac-readout');
    let step = 0;
    let accum = 0;

    function drawLilac() {
      ctx.fillStyle = P.bandSurface;
      ctx.fillRect(0, 0, w, h);

      const cx = w / 2, cy = h / 2, ringR = 128, count = 12;
      for (let i = 0; i < count; i++) {
        if (i === step) continue;
        const a = (i * Math.PI * 2) / count - Math.PI / 2;
        const x = cx + Math.cos(a) * ringR;
        const y = cy + Math.sin(a) * ringR;
        const g = ctx.createRadialGradient(x, y, 4, x, y, 22);
        g.addColorStop(0, P.lilac);
        g.addColorStop(0.6, P.lilac);
        g.addColorStop(1, 'rgba(212, 104, 162, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(x, y, 22, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.strokeStyle = P.lightTile;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(cx - 8, cy);
      ctx.lineTo(cx + 8, cy);
      ctx.moveTo(cx, cy - 8);
      ctx.lineTo(cx, cy + 8);
      ctx.stroke();
    }

    drawLilac();
    registerAnim(el, (dt) => {
      const interval = 230 - Number(speedInput.value) * 1.75;
      readout.textContent = `${Math.round(interval)} ms`;
      accum += dt;
      if (accum >= interval) {
        accum = 0;
        step = (step + 1) % 12;
        drawLilac();
      }
    });
  }

  /* ===========================================================
   * 09. INTERACTIVE MOIRÉ INTERFERENCE
   * ========================================================= */
  const moire = setupCanvas('c-moire');
  if (moire) {
    const { el, ctx, w, h } = moire;
    const densityInput = document.getElementById('moire-density');
    const modeBtn = document.getElementById('moire-mode');
    const readout = document.getElementById('moire-readout');

    let mx = w * 0.56;
    let my = h * 0.46;
    let gridMode = false;
    let autoT = 0;
    let pointerActive = false;

    function drawMoire() {
      const gap = Number(densityInput.value);
      readout.textContent = `간격 ${gap} px`;
      ctx.fillStyle = P.sheet;
      ctx.fillRect(0, 0, w, h);

      ctx.strokeStyle = P.ink;
      ctx.lineWidth = 2.2;

      if (!gridMode) {
        // Static concentric rings
        for (let r = gap; r < 460; r += gap) {
          ctx.beginPath();
          ctx.arc(w / 2, h / 2, r, 0, Math.PI * 2);
          ctx.stroke();
        }
        // Moving concentric rings
        ctx.strokeStyle = P.ink2;
        for (let r = gap; r < 460; r += gap) {
          ctx.beginPath();
          ctx.arc(mx, my, r, 0, Math.PI * 2);
          ctx.stroke();
        }
      } else {
        // Static vertical lines + slightly rotated moving lines
        for (let x = -w; x < w * 2; x += gap) {
          ctx.beginPath();
          ctx.moveTo(x, 0);
          ctx.lineTo(x, h);
          ctx.stroke();
        }
        ctx.save();
        ctx.translate(w / 2, h / 2);
        ctx.rotate(((mx - w / 2) / w) * 0.45);
        ctx.strokeStyle = P.accent;
        for (let x = -w; x < w * 2; x += gap) {
          ctx.beginPath();
          ctx.moveTo(x - w / 2, -h);
          ctx.lineTo(x - w / 2, h);
          ctx.stroke();
        }
        ctx.restore();
      }
    }

    el.addEventListener('pointerdown', (e) => {
      el.setPointerCapture?.(e.pointerId);
      const rect = el.getBoundingClientRect();
      mx = ((e.clientX - rect.left) / rect.width) * w;
      my = ((e.clientY - rect.top) / rect.height) * h;
      pointerActive = true;
      drawMoire();
    });
    el.addEventListener('pointermove', (e) => {
      const rect = el.getBoundingClientRect();
      mx = ((e.clientX - rect.left) / rect.width) * w;
      my = ((e.clientY - rect.top) / rect.height) * h;
      pointerActive = true;
      drawMoire();
    });
    el.addEventListener('pointerup', () => {
      pointerActive = false;
    });
    el.addEventListener('pointerleave', () => {
      pointerActive = false;
    });
    densityInput.addEventListener('input', drawMoire);
    modeBtn.addEventListener('click', () => {
      gridMode = !gridMode;
      modeBtn.textContent = gridMode ? '동심원 전환' : '격자 전환';
      drawMoire();
    });

    drawMoire();
    registerAnim(el, (dt) => {
      if (pointerActive) return;
      autoT += dt * 0.0012;
      mx = w / 2 + Math.cos(autoT) * 58;
      my = h / 2 + Math.sin(autoT * 1.3) * 34;
      drawMoire();
    });
  }

  /* ===========================================================
   * 10. MOTION-INDUCED BLINDNESS
   * ========================================================= */
  const mib = setupCanvas('c-mib');
  if (mib) {
    const { el, ctx, w, h } = mib;
    const speedInput = document.getElementById('mib-speed');
    let angle = 0;

    function drawMIB() {
      ctx.fillStyle = P.ink;
      ctx.fillRect(0, 0, w, h);

      const cx = w / 2, cy = h / 2;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(angle);
      ctx.strokeStyle = P.snakeMid;
      ctx.lineWidth = 2;
      const step = 38;
      for (let gx = -220; gx <= 220; gx += step) {
        for (let gy = -220; gy <= 220; gy += step) {
          if (gx * gx + gy * gy > 190 * 190) continue;
          ctx.beginPath();
          ctx.moveTo(gx - 6, gy);
          ctx.lineTo(gx + 6, gy);
          ctx.moveTo(gx, gy - 6);
          ctx.lineTo(gx, gy + 6);
          ctx.stroke();
        }
      }
      ctx.restore();

      const targetR = 98;
      for (let i = 0; i < 3; i++) {
        const a = (i * Math.PI * 2) / 3 - Math.PI / 2;
        const tx = cx + Math.cos(a) * targetR;
        const ty = cy + Math.sin(a) * targetR;
        ctx.fillStyle = P.ink;
        ctx.beginPath();
        ctx.arc(tx, ty, 12, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = P.mibDot;
        ctx.beginPath();
        ctx.arc(tx, ty, 6, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.fillStyle = P.accent;
      ctx.beginPath();
      ctx.arc(cx, cy, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }

    drawMIB();
    registerAnim(el, (dt) => {
      const spd = Number(speedInput.value) / 100;
      angle += (0.0005 + spd * 0.0022) * dt;
      drawMIB();
    });
  }

  /* ===========================================================
   * 11. STROOP COLOR INTERFERENCE MINI-GAME
   * ========================================================= */
  const stroopWord = document.getElementById('stroop-word');
  const stroopScore = document.getElementById('stroop-score');
  const stroopFeedback = document.getElementById('stroop-feedback');
  const stroopRt = document.getElementById('stroop-rt');
  if (stroopWord) {
    const items = [
      { key: 'red', label: '빨강', color: tok('--color-stroop-red', '#c62828') },
      { key: 'blue', label: '파랑', color: tok('--color-stroop-blue', '#1e50a2') },
      { key: 'green', label: '초록', color: tok('--color-stroop-green', '#237a4b') },
      { key: 'amber', label: '노랑', color: tok('--color-stroop-amber', '#b87d14') }
    ];
    let currentInk = 'blue';
    let streak = 0;
    let shownAt = performance.now();

    function nextStroop() {
      const textItem = items[Math.floor(Math.random() * items.length)];
      let inkItem = items[Math.floor(Math.random() * items.length)];
      // Ensure mismatch 80% of the time for stronger interference
      if (inkItem.key === textItem.key && Math.random() < 0.85) {
        inkItem = items[(items.indexOf(textItem) + 1 + Math.floor(Math.random() * 3)) % items.length];
      }
      currentInk = inkItem.key;
      stroopWord.textContent = textItem.label;
      stroopWord.style.color = inkItem.color;
      shownAt = performance.now();
    }

    document.querySelectorAll('#stroop-btns [data-ink]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const ms = Math.round(performance.now() - shownAt);
        if (btn.dataset.ink === currentInk) {
          streak += 1;
          stroopScore.textContent = `연속 ${streak}회`;
          stroopRt.textContent = `${ms} ms`;
          stroopFeedback.textContent = ms < 650 ? '아주 빠릅니다! 글자 간섭을 이겨냈어요.' : '정답! 다음 잉크 색을 고르세요.';
        } else {
          streak = 0;
          stroopScore.textContent = '연속 0회';
          stroopRt.textContent = '오답';
          stroopFeedback.textContent = '글자 뜻에 속았습니다! 다시 도전해 보세요.';
        }
        nextStroop();
      });
    });

    nextStroop();
  }

  /* ===========================================================
   * 12. EBBINGHAUS
   * ========================================================= */
  const ebb = setupCanvas('c-ebbinghaus');
  if (ebb) {
    const { ctx, w, h } = ebb;
    const scaleInput = document.getElementById('ebb-scale');
    const mergeBtn = document.getElementById('ebb-merge');
    let merged = false;

    function drawEbb() {
      const scale = Number(scaleInput.value) / 100;
      ctx.fillStyle = P.sheet;
      ctx.fillRect(0, 0, w, h);

      const rC = 24;
      const lx = merged ? w / 2 - 26 : w * 0.29;
      const rx = merged ? w / 2 + 26 : w * 0.71;
      const cy = h / 2;

      if (scale > 0.02) {
        ctx.fillStyle = P.ink2;
        const bigR = 44 * scale;
        const bigD = rC + bigR + 12;
        for (let i = 0; i < 6; i++) {
          const a = (i * Math.PI * 2) / 6;
          ctx.beginPath();
          ctx.arc(w * 0.29 + Math.cos(a) * bigD, cy + Math.sin(a) * bigD, bigR, 0, Math.PI * 2);
          ctx.fill();
        }
        const smR = 10 * scale;
        const smD = rC + smR + 10;
        for (let i = 0; i < 8; i++) {
          const a = (i * Math.PI * 2) / 8;
          ctx.beginPath();
          ctx.arc(w * 0.71 + Math.cos(a) * smD, cy + Math.sin(a) * smD, smR, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      ctx.fillStyle = P.accent;
      [lx, rx].forEach((x) => {
        ctx.beginPath();
        ctx.arc(x, cy, rC, 0, Math.PI * 2);
        ctx.fill();
      });

      if (merged) {
        ctx.strokeStyle = P.ink;
        ctx.lineWidth = 1.5;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(lx - rC, cy - rC);
        ctx.lineTo(rx + rC, cy - rC);
        ctx.moveTo(lx - rC, cy + rC);
        ctx.lineTo(rx + rC, cy + rC);
        ctx.stroke();
        ctx.setLineDash([]);
      }
    }

    scaleInput.addEventListener('input', drawEbb);
    mergeBtn.addEventListener('click', () => {
      merged = !merged;
      mergeBtn.setAttribute('aria-pressed', String(merged));
      drawEbb();
    });
    drawEbb();
  }

  /* ===========================================================
   * 13. SCINTILLATING / HERMANN GRID
   * ========================================================= */
  const grid = setupCanvas('c-grid');
  if (grid) {
    const { ctx, w, h } = grid;
    const dotInput = document.getElementById('grid-dot');
    const modeBtn = document.getElementById('grid-mode');
    const readout = document.getElementById('grid-readout');
    let hermann = false;

    function drawGrid() {
      ctx.fillStyle = P.darkTile;
      ctx.fillRect(0, 0, w, h);

      const step = 62;
      const lw = 10;
      ctx.fillStyle = P.mortar;
      for (let x = step; x < w; x += step) ctx.fillRect(x - lw / 2, 0, lw, h);
      for (let y = step; y < h; y += step) ctx.fillRect(0, y - lw / 2, w, lw);

      if (!hermann) {
        const dotR = 3.5 + (Number(dotInput.value) / 100) * 5;
        ctx.fillStyle = P.lightTile;
        for (let x = step; x < w; x += step) {
          for (let y = step; y < h; y += step) {
            ctx.beginPath();
            ctx.arc(x, y, dotR, 0, Math.PI * 2);
            ctx.fill();
          }
        }
        readout.textContent = '반짝임 모드';
      } else {
        readout.textContent = '헤르만 모드';
      }
    }

    dotInput.addEventListener('input', drawGrid);
    modeBtn.addEventListener('click', () => {
      hermann = !hermann;
      modeBtn.setAttribute('aria-pressed', String(hermann));
      drawGrid();
    });
    drawGrid();
  }

  /* ===========================================================
   * 14. ZÖLLNER
   * ========================================================= */
  const zoll = setupCanvas('c-zollner');
  if (zoll) {
    const { ctx, w, h } = zoll;
    const alphaInput = document.getElementById('zoll-alpha');
    const guideBtn = document.getElementById('zoll-guide');
    let guide = false;

    function drawZoll() {
      ctx.fillStyle = P.sheet;
      ctx.fillRect(0, 0, w, h);

      const cols = 7;
      const spacing = w / (cols + 1);
      const alpha = Number(alphaInput.value) / 100;

      for (let i = 1; i <= cols; i++) {
        const x = i * spacing;
        ctx.strokeStyle = P.ink;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(x, 26);
        ctx.lineTo(x, h - 26);
        ctx.stroke();

        if (alpha > 0.01) {
          ctx.save();
          ctx.globalAlpha = alpha;
          ctx.strokeStyle = P.ink2;
          ctx.lineWidth = 2;
          const dir = i % 2 === 0 ? 1 : -1;
          for (let y = 42; y <= h - 42; y += 22) {
            ctx.beginPath();
            ctx.moveTo(x - 13, y - 10 * dir);
            ctx.lineTo(x + 13, y + 10 * dir);
            ctx.stroke();
          }
          ctx.restore();
        }

        if (guide) {
          ctx.strokeStyle = P.accent;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(x, 14);
          ctx.lineTo(x, h - 14);
          ctx.stroke();
        }
      }
    }

    alphaInput.addEventListener('input', drawZoll);
    guideBtn.addEventListener('click', () => {
      guide = !guide;
      guideBtn.setAttribute('aria-pressed', String(guide));
      drawZoll();
    });
    drawZoll();
  }

  /* ===========================================================
   * 15. PONZO
   * ========================================================= */
  const ponzo = setupCanvas('c-ponzo');
  if (ponzo) {
    const { ctx, w, h } = ponzo;
    const alphaInput = document.getElementById('ponzo-alpha');
    const cmpBtn = document.getElementById('ponzo-compare');
    let compared = false;

    function drawPonzo() {
      ctx.fillStyle = P.sheet;
      ctx.fillRect(0, 0, w, h);

      const alpha = Number(alphaInput.value) / 100;
      const vx = w / 2;

      if (alpha > 0.01) {
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.strokeStyle = P.ink2;
        ctx.lineWidth = 2.5;
        [-250, -145, 145, 250].forEach((dx) => {
          ctx.beginPath();
          ctx.moveTo(vx + dx * 0.16, 22);
          ctx.lineTo(vx + dx, h - 20);
          ctx.stroke();
        });
        ctx.strokeStyle = P.rule;
        ctx.lineWidth = 1.6;
        for (let t = 0.1; t <= 0.94; t += 0.1) {
          const y = 22 + (h - 42) * (t * t);
          const spread = 42 + 215 * (t * t);
          ctx.beginPath();
          ctx.moveTo(vx - spread, y);
          ctx.lineTo(vx + spread, y);
          ctx.stroke();
        }
        ctx.restore();
      }

      const barW = 130;
      const topY = compared ? h - 84 : 90;
      const botY = h - 60;
      ctx.fillStyle = P.accent;
      ctx.fillRect(vx - barW / 2, topY, barW, 10);
      ctx.fillRect(vx - barW / 2, botY, barW, 10);

      if (compared) {
        ctx.strokeStyle = P.ink;
        ctx.lineWidth = 1.5;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(vx - barW / 2, topY - 10);
        ctx.lineTo(vx - barW / 2, botY + 20);
        ctx.moveTo(vx + barW / 2, topY - 10);
        ctx.lineTo(vx + barW / 2, botY + 20);
        ctx.stroke();
        ctx.setLineDash([]);
      }
    }

    alphaInput.addEventListener('input', drawPonzo);
    cmpBtn.addEventListener('click', () => {
      compared = !compared;
      cmpBtn.setAttribute('aria-pressed', String(compared));
      drawPonzo();
    });
    drawPonzo();
  }

  /* ===========================================================
   * 16. KANIZSA TRIANGLE
   * ========================================================= */
  const kanizsa = setupCanvas('c-kanizsa');
  if (kanizsa) {
    const { ctx, w, h } = kanizsa;
    const rotInput = document.getElementById('kanizsa-rot');
    const guideBtn = document.getElementById('kanizsa-guide');
    const readout = document.getElementById('kanizsa-readout');
    let guide = false;

    function drawKanizsa() {
      const deg = Number(rotInput.value);
      readout.textContent = `회전 ${deg}°`;
      ctx.fillStyle = P.sheet;
      ctx.fillRect(0, 0, w, h);

      const cx = w / 2, cy = h * 0.53, R = 115, pacR = 36;
      const rot = (deg * Math.PI) / 180;
      const pts = [
        { x: cx, y: cy - R },
        { x: cx - R * Math.cos(Math.PI / 6), y: cy + R * 0.5 },
        { x: cx + R * Math.cos(Math.PI / 6), y: cy + R * 0.5 }
      ];

      ctx.strokeStyle = P.ink;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(cx, cy + R * 0.92);
      ctx.lineTo(cx - R * 0.84, cy - R * 0.48);
      ctx.lineTo(cx + R * 0.84, cy - R * 0.48);
      ctx.closePath();
      ctx.stroke();

      ctx.fillStyle = P.sheet;
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      ctx.lineTo(pts[1].x, pts[1].y);
      ctx.lineTo(pts[2].x, pts[2].y);
      ctx.closePath();
      ctx.fill();

      const baseAngles = [Math.PI / 2, -Math.PI / 6, -5 * Math.PI / 6];
      ctx.fillStyle = P.ink;
      pts.forEach((p, idx) => {
        const mid = baseAngles[idx] + rot;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.arc(p.x, p.y, pacR, mid + Math.PI / 6, mid + Math.PI * 2 - Math.PI / 6);
        ctx.closePath();
        ctx.fill();
      });

      if (guide) {
        ctx.strokeStyle = P.accent;
        ctx.lineWidth = 2;
        ctx.setLineDash([5, 5]);
        ctx.beginPath();
        ctx.moveTo(pts[0].x, pts[0].y);
        ctx.lineTo(pts[1].x, pts[1].y);
        ctx.lineTo(pts[2].x, pts[2].y);
        ctx.closePath();
        ctx.stroke();
        ctx.setLineDash([]);
      }
    }

    rotInput.addEventListener('input', drawKanizsa);
    guideBtn.addEventListener('click', () => {
      guide = !guide;
      guideBtn.setAttribute('aria-pressed', String(guide));
      drawKanizsa();
    });
    drawKanizsa();
  }

  /* ===========================================================
   * 17. MÜLLER-LYER ERROR MEASUREMENT LAB
   * ========================================================= */
  const ml = setupCanvas('ml-canvas');
  if (ml) {
    const { ctx, w, h } = ml;
    const slider = document.getElementById('ml-slider');
    const sliderVal = document.getElementById('ml-slider-val');
    const checkBtn = document.getElementById('ml-check');
    const nextBtn = document.getElementById('ml-next');
    const readout = document.getElementById('ml-readout');
    const avgEl = document.getElementById('ml-avg');
    const historyBody = document.getElementById('ml-history');

    let targetLen = 210;
    let revealed = false;
    const trials = [];

    function drawArrowLine(cx, y, len, inward) {
      const half = len / 2;
      const fin = 24;
      const dx = inward ? fin : -fin;
      ctx.strokeStyle = P.ink;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(cx - half, y);
      ctx.lineTo(cx + half, y);
      ctx.moveTo(cx - half + dx, y - fin * 0.72);
      ctx.lineTo(cx - half, y);
      ctx.lineTo(cx - half + dx, y + fin * 0.72);
      ctx.moveTo(cx + half - dx, y - fin * 0.72);
      ctx.lineTo(cx + half, y);
      ctx.lineTo(cx + half - dx, y + fin * 0.72);
      ctx.stroke();
    }

    function drawML() {
      const userLen = Number(slider.value);
      sliderVal.textContent = `${userLen} px`;
      ctx.fillStyle = P.sheet;
      ctx.fillRect(0, 0, w, h);

      const cx = w / 2;
      drawArrowLine(cx, h * 0.34, targetLen, true);
      drawArrowLine(cx, h * 0.68, userLen, false);

      if (revealed) {
        ctx.strokeStyle = P.accent;
        ctx.lineWidth = 2;
        ctx.setLineDash([5, 5]);
        [cx - targetLen / 2, cx + targetLen / 2].forEach((x) => {
          ctx.beginPath();
          ctx.moveTo(x, 36);
          ctx.lineTo(x, h - 36);
          ctx.stroke();
        });
        ctx.setLineDash([]);
      }
    }

    function renderHistory() {
      historyBody.innerHTML = '';
      let absSum = 0;
      trials.slice(0, 4).forEach((tr) => {
        absSum += Math.abs(tr.pct);
        const row = document.createElement('tr');
        const sign = tr.pct >= 0 ? '+' : '';
        row.innerHTML = `<td>${tr.round}회</td><td class="num">${tr.target} px</td><td class="num">${tr.guess} px</td><td class="num">${sign}${tr.pct.toFixed(1)}%</td>`;
        historyBody.appendChild(row);
      });
      avgEl.textContent = `평균 오차 ${(absSum / Math.min(trials.length, 4)).toFixed(1)}%`;
    }

    slider.addEventListener('input', () => {
      if (revealed) {
        revealed = false;
        readout.textContent = '조절 중';
      }
      drawML();
    });

    checkBtn.addEventListener('click', () => {
      const guess = Number(slider.value);
      const diff = guess - targetLen;
      const pct = (diff / targetLen) * 100;
      revealed = true;
      const sign = diff >= 0 ? '+' : '';
      readout.textContent = `오차 ${sign}${diff} px (${sign}${pct.toFixed(1)}%)`;
      trials.unshift({ round: trials.length + 1, target: targetLen, guess, pct });
      renderHistory();
      window.WonderLab?.record({ pct: Math.round(Math.abs(pct) * 10) / 10 }, (best, cur) => cur.pct < best.pct);
      drawML();
    });

    nextBtn.addEventListener('click', () => {
      targetLen = 160 + Math.floor(Math.random() * 100);
      slider.value = String(140 + Math.floor(Math.random() * 130));
      revealed = false;
      readout.textContent = '측정 대기';
      drawML();
    });

    drawML();
  }

  /* ===========================================================
   * MASTER ANIMATION LOOP (runs only for visible canvases)
   * ========================================================= */
  let lastTs = 0;
  function masterTick(ts) {
    if (!lastTs) lastTs = ts;
    const dt = Math.min(ts - lastTs, 50);
    lastTs = ts;
    if (!globalPaused) {
      for (const item of animLoop) {
        if (visibleSet.has(item.el) || modal.open) {
          item.fn(dt);
        }
      }
    }
    requestAnimationFrame(masterTick);
  }
  requestAnimationFrame(masterTick);
})();
