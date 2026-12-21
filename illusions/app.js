(() => {
  'use strict';

  const FONT = '"Noto Sans KR", "Hanken Grotesk", system-ui, sans-serif';
  const tok = (name, fallback) => getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const smooth = (e0, e1, x) => {
    const t = clamp((x - e0) / (e1 - e0), 0, 1);
    return t * t * (3 - 2 * t);
  };
  const rand = (a, b) => a + Math.random() * (b - a);
  const randi = (a, b) => Math.floor(rand(a, b + 1));
  const round1 = (v) => Math.round(v * 10) / 10;
  const signed = (v, digits = 1) => `${v > 0 ? '+' : v < 0 ? '−' : '±'}${Math.abs(v).toFixed(digits)}`;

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
    mibDot: '#f2da5e',
    snakeHi: '#f7f4ec',
    snakeMid: '#2f5fd0',
    snakeLo: '#0b0d12',
    snakeWarm: '#f0c44c'
  };

  /* ---------- plate registry (draw + 증거 보기 state) ---------- */
  const plates = new Map();
  function definePlate(id, opts = {}) {
    const st = { id, proof: false, draw: () => {}, onProof: null, proofLabel: opts.proofLabel || '증거 보기', hasProof: opts.hasProof !== false };
    plates.set(id, st);
    return st;
  }
  const redrawAll = () => plates.forEach((p) => p.draw());

  /* ---------- theme ---------- */
  const themeBtn = document.getElementById('theme-toggle');
  if (themeBtn) {
    const syncTheme = () => {
      const isLight = document.documentElement.dataset.theme === 'light';
      themeBtn.textContent = isLight ? '다크' : '라이트';
      themeBtn.setAttribute('aria-pressed', String(isLight));
      P.sheet = tok('--color-plate-light', '#f5f1e8');
      P.ink = tok('--color-plate-dark', '#11151f');
      P.bandSurface = P.ink;
      P.accent = tok('--color-accent', '#e04f2a');
    };
    themeBtn.addEventListener('click', () => {
      const isLight = document.documentElement.dataset.theme === 'light';
      if (isLight) delete document.documentElement.dataset.theme;
      else document.documentElement.dataset.theme = 'light';
      syncTheme();
      redrawAll();
      if (benchRedraw) benchRedraw();
    });
    syncTheme();
  }
  let benchRedraw = null;

  function setupCanvas(id) {
    const el = document.getElementById(id);
    if (!el) return null;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = el.width;
    const h = el.height;
    el.width = Math.round(w * dpr);
    el.height = Math.round(h * dpr);
    const ctx = el.getContext('2d');
    ctx.scale(dpr, dpr);
    return { el, ctx, w, h, dpr };
  }

  /* ---------- global motion pause & visibility ---------- */
  let globalPaused = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const pauseBtn = document.getElementById('global-pause');
  const syncPause = () => {
    pauseBtn.setAttribute('aria-pressed', String(globalPaused));
    pauseBtn.textContent = globalPaused ? '재생' : '멈춤';
    pauseBtn.setAttribute('aria-label', globalPaused ? '움직이는 도판 재생' : '움직이는 도판 모두 멈춤');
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
  /** fn(dt) runs while visible and not paused. force() lets a user-started test run even when paused. */
  function registerAnim(canvasEl, fn, force) {
    io.observe(canvasEl);
    animLoop.push({ el: canvasEl, fn, force });
  }

  /* ---------- category filter ---------- */
  const filterBtns = document.querySelectorAll('[data-filter]');
  const cards = document.querySelectorAll('#gallery-grid > .card');
  filterBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const cat = btn.dataset.filter;
      filterBtns.forEach((b) => b.setAttribute('aria-pressed', String(b === btn)));
      cards.forEach((card) => {
        card.hidden = (cat !== 'all' && card.dataset.cat !== cat);
      });
    });
  });

  /* ---------- focus modal (moves the live card into the dialog) ---------- */
  const modal = document.getElementById('focus-modal');
  const modalBody = document.getElementById('modal-body');
  const modalTitle = document.getElementById('modal-title');
  const modalClose = document.getElementById('modal-close');
  let activeCard = null;
  let placeholder = null;
  let returnFocus = null;

  function closeFocusModal() {
    if (activeCard && placeholder && placeholder.parentNode) {
      placeholder.parentNode.insertBefore(activeCard, placeholder);
      placeholder.remove();
    }
    activeCard = null;
    placeholder = null;
    if (modal.open) modal.close();
    if (returnFocus) returnFocus.focus();
    returnFocus = null;
  }

  document.querySelectorAll('[data-focus]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const card = btn.closest('.card');
      if (!card) return;
      activeCard = card;
      returnFocus = btn;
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
   * 01. SPIRAL MOTION AFTEREFFECT
   * ========================================================= */
  const spiral = setupCanvas('c-spiral');
  if (spiral) {
    const { el, ctx, w, h } = spiral;
    const st = definePlate('spiral');
    const readout = document.getElementById('spiral-readout');
    const testBtn = document.getElementById('spiral-test');
    const revBtn = document.getElementById('spiral-rev');
    const ADAPT = 15;

    let angle = 0;
    let dir = 1;
    let phase = 'spin'; // spin | adapt | still
    let left = 0;

    st.draw = () => {
      ctx.fillStyle = P.ink;
      ctx.fillRect(0, 0, w, h);
      const cx = w / 2;
      const cy = h / 2;
      const maxR = Math.hypot(cx, cy);
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(angle);
      ctx.strokeStyle = P.lightTile;
      ctx.lineWidth = 14;
      ctx.lineCap = 'round';
      ctx.beginPath();
      for (let t = 0.4; t < 48; t += 0.06) {
        const r = t * 9.5;
        if (r > maxR + 20) break;
        const x = Math.cos(t) * r;
        const y = Math.sin(t) * r;
        if (t === 0.4) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
      ctx.restore();

      if (st.proof) {
        ctx.save();
        ctx.strokeStyle = P.accent;
        ctx.lineWidth = 2;
        ctx.setLineDash([6, 6]);
        [50, 100, 150].forEach((r) => {
          ctx.beginPath();
          ctx.arc(cx, cy, r, 0, Math.PI * 2);
          ctx.stroke();
        });
        ctx.restore();
      }

      ctx.fillStyle = P.accent;
      ctx.beginPath();
      ctx.arc(cx, cy, 6, 0, Math.PI * 2);
      ctx.fill();

      if (phase === 'still') {
        ctx.fillStyle = 'rgba(10, 12, 18, 0.78)';
        ctx.fillRect(0, 0, w, 40);
        ctx.fillStyle = '#f7f4ec';
        ctx.font = `600 16px ${FONT}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('지금 소용돌이는 멈춰 있어요. 그런데 움직이죠?', w / 2, 20);
      }
    };

    const setIdle = () => {
      phase = 'spin';
      readout.textContent = '회전 중';
      testBtn.textContent = `${ADAPT}초 응시 시작`;
    };

    testBtn.addEventListener('click', () => {
      if (phase === 'spin') {
        phase = 'adapt';
        left = ADAPT;
        testBtn.textContent = '응시 취소';
      } else {
        setIdle();
      }
      st.draw();
    });
    revBtn.addEventListener('click', () => { dir *= -1; });

    st.draw();
    registerAnim(el, (dt) => {
      if (phase === 'still') return;
      angle += dir * dt * 0.0055;
      if (phase === 'adapt') {
        left -= dt / 1000;
        if (left <= 0) {
          phase = 'still';
          readout.textContent = '멈춘 화면';
          testBtn.textContent = '다시 돌리기';
        } else {
          readout.textContent = `${left.toFixed(1)}초 남음`;
        }
      }
      st.draw();
    }, () => phase === 'adapt');
  }

  /* ===========================================================
   * 02. NEGATIVE AFTERIMAGE — colour-inverted Taegukgi
   * ========================================================= */
  // Construction follows the official proportions: flag 3:2, taegeuk diameter = half the height,
  // trigram bars D/2 long, D/12 thick, D/24 apart, starting D/4 outside the circle along each diagonal.
  function drawTaegukgi(ctx, cx, cy, D, c) {
    const H = 2 * D;
    const W = 3 * D;
    const R = D / 2;
    ctx.fillStyle = c.field;
    ctx.fillRect(cx - W / 2, cy - H / 2, W, H);
    const th = Math.atan2(2, 3);
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(th);
    ctx.fillStyle = c.red;
    ctx.beginPath();
    ctx.arc(0, 0, R, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = c.blue;
    ctx.beginPath();
    ctx.arc(0, 0, R, 0, Math.PI);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = c.red;
    ctx.beginPath();
    ctx.arc(-R / 2, 0, R / 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = c.blue;
    ctx.beginPath();
    ctx.arc(R / 2, 0, R / 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    const L = D / 2;
    const t = D / 12;
    const g = D / 24;
    const inner = R + D / 4;
    const trigrams = [
      [Math.PI + th, [1, 1, 1]], // 건 (top-left)
      [th, [0, 0, 0]], // 곤 (bottom-right)
      [-th, [0, 1, 0]], // 감 (top-right)
      [Math.PI - th, [1, 0, 1]] // 리 (bottom-left)
    ];
    ctx.fillStyle = c.bar;
    trigrams.forEach(([a, bars]) => {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(a);
      bars.forEach((solid, k) => {
        const x = inner + k * (t + g);
        if (solid) ctx.fillRect(x, -L / 2, t, L);
        else {
          ctx.fillRect(x, -L / 2, t, L / 2 - g / 2);
          ctx.fillRect(x, g / 2, t, L / 2 - g / 2);
        }
      });
      ctx.restore();
    });
  }

  const after = setupCanvas('c-afterimage');
  if (after) {
    const { el, ctx, w, h } = after;
    const st = definePlate('afterimage', { proofLabel: '원래 색 보기' });
    const readout = document.getElementById('after-readout');
    const startBtn = document.getElementById('after-start');
    const blankBtn = document.getElementById('after-blank');
    const ADAPT = 20;
    const REAL = { field: '#ffffff', red: '#cd2e3a', blue: '#0047a0', bar: '#000000' };
    // exact RGB complements of REAL
    const INVERTED = { field: '#000000', red: '#32d1c5', blue: '#ffb85f', bar: '#ffffff' };

    let mode = 'idle'; // idle | adapt | blank
    let left = 0;

    st.draw = () => {
      if (mode === 'blank') {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = '#9a9a9a';
        ctx.beginPath();
        ctx.arc(w / 2, h / 2, 3, 0, Math.PI * 2);
        ctx.fill();
        return;
      }
      ctx.fillStyle = '#808080';
      ctx.fillRect(0, 0, w, h);
      drawTaegukgi(ctx, w / 2, h / 2, 158, st.proof ? REAL : INVERTED);
      ctx.fillStyle = '#808080';
      ctx.beginPath();
      ctx.arc(w / 2, h / 2, 4, 0, Math.PI * 2);
      ctx.fill();
    };

    const setBlank = (on) => {
      mode = on ? 'blank' : 'idle';
      blankBtn.setAttribute('aria-pressed', String(on));
      blankBtn.textContent = on ? '도판으로 돌아가기' : '흰 화면 전환';
    };

    startBtn.addEventListener('click', () => {
      if (mode === 'adapt') {
        mode = 'idle';
        startBtn.textContent = `${ADAPT}초 응시 시작`;
        readout.textContent = '대기';
      } else {
        setBlank(false);
        if (st.proof) st.setProof(false);
        mode = 'adapt';
        left = ADAPT;
        startBtn.textContent = '응시 취소';
      }
      st.draw();
    });

    blankBtn.addEventListener('click', () => {
      const on = mode !== 'blank';
      setBlank(on);
      startBtn.textContent = `${ADAPT}초 응시 시작`;
      readout.textContent = on ? '흰 화면' : '대기';
      st.draw();
    });

    st.onProof = () => {
      if (mode !== 'idle') {
        setBlank(false);
        startBtn.textContent = `${ADAPT}초 응시 시작`;
      }
      readout.textContent = st.proof ? '실제 태극기 색' : '대기';
    };

    st.draw();
    registerAnim(el, (dt) => {
      if (mode !== 'adapt') return;
      left -= dt / 1000;
      if (left <= 0) {
        setBlank(true);
        startBtn.textContent = `${ADAPT}초 응시 시작`;
        readout.textContent = '잔상이 보이나요?';
        st.draw();
      } else {
        readout.textContent = `${left.toFixed(1)}초 응시`;
      }
    }, () => mode === 'adapt');
  }

  /* ===========================================================
   * 03. BENHAM'S TOP
   * ========================================================= */
  const benham = setupCanvas('c-benham');
  if (benham) {
    const { el, ctx, w, h } = benham;
    const st = definePlate('benham', { proofLabel: '멈춰서 보기' });
    const speedInput = document.getElementById('benham-speed');
    const dirBtn = document.getElementById('benham-dir');
    const readout = document.getElementById('benham-readout');
    let angle = 0;
    let dir = 1;

    st.draw = () => {
      ctx.fillStyle = P.sheet;
      ctx.fillRect(0, 0, w, h);
      const R = 152;
      ctx.save();
      ctx.translate(w / 2, h / 2);
      ctx.rotate(angle);
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(0, 0, R, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#000000';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, R, 0, Math.PI);
      ctx.closePath();
      ctx.fill();
      // four 45° sectors on the white half, each with three concentric arcs at different radii
      ctx.strokeStyle = '#000000';
      ctx.lineWidth = 4.5;
      const groups = [[28, 38, 48], [62, 72, 82], [96, 106, 116], [128, 138, 146]];
      groups.forEach((group, gIdx) => {
        const a0 = Math.PI + gIdx * (Math.PI / 4);
        group.forEach((r) => {
          ctx.beginPath();
          ctx.arc(0, 0, r, a0, a0 + Math.PI / 4);
          ctx.stroke();
        });
      });
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, R, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    };

    const rps = () => (Number(speedInput.value) / 100) * 11;
    const syncReadout = () => {
      readout.textContent = st.proof ? '정지 · 흑백뿐' : `${Math.round(rps() * 60)} RPM`;
    };
    speedInput.addEventListener('input', syncReadout);
    dirBtn.addEventListener('click', () => { dir *= -1; });
    st.onProof = syncReadout;

    syncReadout();
    st.draw();
    registerAnim(el, (dt) => {
      if (st.proof) return;
      angle += dir * rps() * Math.PI * 2 * (dt / 1000);
      st.draw();
    });
  }

  /* ===========================================================
   * 04. BISTABLE DOTTED SPHERE (kinetic depth)
   * ========================================================= */
  const sphere = setupCanvas('c-sphere');
  if (sphere) {
    const { el, ctx, w, h } = sphere;
    const st = definePlate('sphere', { proofLabel: '앞뒤 표시' });
    const speedInput = document.getElementById('sphere-speed');
    const readout = document.getElementById('sphere-readout');
    const pts = [];
    for (let i = 0; i < 220; i++) {
      const y = 1 - (i / 219) * 2;
      const r = Math.sqrt(Math.max(0, 1 - y * y));
      const theta = i * 2.3999632;
      pts.push({ x: Math.cos(theta) * r, y, z: Math.sin(theta) * r });
    }
    let angle = 0;

    st.draw = () => {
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
        ctx.beginPath();
        if (st.proof) {
          ctx.fillStyle = rz > 0 ? P.mibDot : '#4c7be0';
          ctx.arc(sx, sy, rz > 0 ? 4.4 : 2.2, 0, Math.PI * 2);
        } else {
          ctx.fillStyle = P.lightTile;
          ctx.arc(sx, sy, 3.2, 0, Math.PI * 2);
        }
        ctx.fill();
      });
    };
    st.onProof = () => {
      readout.textContent = st.proof ? '앞 노랑 · 뒤 파랑' : '깊이 단서 없음';
    };

    st.draw();
    registerAnim(el, (dt) => {
      angle += (0.0004 + (Number(speedInput.value) / 100) * 0.0022) * dt;
      st.draw();
    });
  }

  /* ===========================================================
   * 05. CAFÉ WALL
   * ========================================================= */
  const cw = setupCanvas('c-cafewall');
  if (cw) {
    const { ctx, w, h } = cw;
    const st = definePlate('cafewall', { proofLabel: '수평선 대기' });
    const offsetInput = document.getElementById('cw-offset');
    const readout = document.getElementById('cw-readout');

    st.draw = () => {
      const pct = Number(offsetInput.value);
      const rows = 8;
      const mortarH = 2;
      const tileH = (h - mortarH * (rows + 1)) / rows;
      const tileW = 56;
      const pattern = [0, 0.36, 0.72, 0.36];
      ctx.fillStyle = P.mortar;
      ctx.fillRect(0, 0, w, h);
      for (let r = 0; r < rows; r++) {
        const y = mortarH + r * (tileH + mortarH);
        const shift = pattern[r % pattern.length] * tileW * (pct / 100);
        for (let col = -2; col * tileW + shift < w + tileW; col++) {
          ctx.fillStyle = ((col % 2) + 2) % 2 === 0 ? P.darkTile : P.lightTile;
          ctx.fillRect(col * tileW + shift, y, tileW, tileH);
        }
      }
      if (st.proof) {
        ctx.strokeStyle = P.accent;
        ctx.lineWidth = 2;
        for (let r = 1; r < rows; r++) {
          const y = r * (tileH + mortarH) + mortarH / 2;
          ctx.beginPath();
          ctx.moveTo(0, y);
          ctx.lineTo(w, y);
          ctx.stroke();
        }
      }
      readout.textContent = st.proof ? '모든 줄눈 0.0°' : `어긋남 ${pct}%`;
    };
    offsetInput.addEventListener('input', () => st.draw());
    st.draw();
  }

  /* ===========================================================
   * 06. ADELSON CHECKER SHADOW — rendered per pixel so A and B are the exact same grey
   * ========================================================= */
  function buildAdelson(w, h, dpr, g, L) {
    const c = document.createElement('canvas');
    c.width = Math.round(w * dpr);
    c.height = Math.round(h * dpr);
    const x = c.getContext('2d');
    x.scale(dpr, dpr);
    const O = { x: w / 2, y: 70 };
    const U = { x: 46, y: 24 };
    const V = { x: -46, y: 24 };
    const N = 5;
    const pt = (u, v) => ({ x: O.x + u * U.x + v * V.x, y: O.y + u * U.y + v * V.y });
    const poly = (pts, fill) => {
      x.beginPath();
      x.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < pts.length; i++) x.lineTo(pts[i].x, pts[i].y);
      x.closePath();
      x.fillStyle = fill;
      x.fill();
    };

    x.fillStyle = '#c4c8ce';
    x.fillRect(0, 0, w, h);
    // board thickness (two front faces)
    const T = 16;
    const pR = pt(N, 0), pB = pt(N, N), pL = pt(0, N);
    poly([pR, pB, { x: pB.x, y: pB.y + T }, { x: pR.x, y: pR.y + T }], '#55595f');
    poly([pL, pB, { x: pB.x, y: pB.y + T }, { x: pL.x, y: pL.y + T }], '#6e7279');

    // per-pixel top surface: reflectance × illumination (shadow cast along +v from the cylinder)
    const uc = 3.5, vc = 0.5;
    const shadowAt = (u, v) => {
      const mPerp = 1 - smooth(0.62, 1.12, Math.abs(u - uc));
      const along = v - vc;
      const mAlong = smooth(-0.3, 0.2, along) * (1 - smooth(3.0, 4.3, along));
      return mPerp * mAlong;
    };
    const k = 1 - g / L; // light tile fully in shadow becomes exactly g
    const x0 = Math.floor(pL.x * dpr), x1 = Math.ceil(pR.x * dpr);
    const y0 = Math.floor(O.y * dpr), y1 = Math.ceil(pB.y * dpr);
    const img = x.getImageData(x0, y0, x1 - x0, y1 - y0);
    const d = img.data;
    const iw = x1 - x0;
    for (let py = y0; py < y1; py++) {
      for (let px = x0; px < x1; px++) {
        const lx = (px + 0.5) / dpr - O.x;
        const ly = (py + 0.5) / dpr - O.y;
        const s = ly / 24;
        const df = lx / 46;
        const u = (s + df) / 2;
        const v = (s - df) / 2;
        if (u < 0 || v < 0 || u >= N || v >= N) continue;
        const light = (Math.floor(u) + Math.floor(v)) % 2 === 1;
        const val = Math.round((light ? L : g) * (1 - k * shadowAt(u, v)));
        const o = ((py - y0) * iw + (px - x0)) * 4;
        d[o] = val; d[o + 1] = val; d[o + 2] = val; d[o + 3] = 255;
      }
    }
    x.putImageData(img, x0, y0);

    // the green cylinder standing on tile (3,0)
    const base = pt(uc, vc);
    const rx = 36, ry = 19, H = 120;
    const grad = x.createLinearGradient(base.x - rx, 0, base.x + rx, 0);
    grad.addColorStop(0, '#2f5246');
    grad.addColorStop(0.62, '#79ad9a');
    grad.addColorStop(1, '#3c6457');
    x.fillStyle = grad;
    x.beginPath();
    x.moveTo(base.x - rx, base.y - H);
    x.lineTo(base.x - rx, base.y);
    x.ellipse(base.x, base.y, rx, ry, 0, Math.PI, 0, true);
    x.lineTo(base.x + rx, base.y - H);
    x.closePath();
    x.fill();
    x.fillStyle = '#8fc0ae';
    x.beginPath();
    x.ellipse(base.x, base.y - H, rx, ry, 0, 0, Math.PI * 2);
    x.fill();

    const tile = (i, j) => [pt(i, j), pt(i + 1, j), pt(i + 1, j + 1), pt(i, j + 1)];
    const center = (i, j) => pt(i + 0.5, j + 0.5);
    return { canvas: c, polyA: tile(1, 1), polyB: tile(3, 2), cA: center(1, 1), cB: center(3, 2) };
  }
  const grey = (v) => `rgb(${v},${v},${v})`;
  function fillPoly(ctx, pts, fill) {
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
  }
  function labelAB(ctx, scene, color = '#121418') {
    ctx.fillStyle = color;
    ctx.font = `700 17px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('A', scene.cA.x, scene.cA.y);
    ctx.fillText('B', scene.cB.x, scene.cB.y);
  }

  const checker = setupCanvas('c-checker');
  if (checker) {
    const { ctx, w, h, dpr } = checker;
    const st = definePlate('checker', { proofLabel: '주변 지우기' });
    const slider = document.getElementById('checker-bridge');
    const readout = document.getElementById('checker-readout');
    const G = 120;
    const scene = buildAdelson(w, h, dpr, G, 222);

    st.draw = () => {
      const v = Number(slider.value);
      if (st.proof) {
        ctx.fillStyle = '#b4b7bc';
        ctx.fillRect(0, 0, w, h);
        fillPoly(ctx, scene.polyA, grey(G));
        fillPoly(ctx, scene.polyB, grey(G));
      } else {
        ctx.drawImage(scene.canvas, 0, 0, w, h);
      }
      if (v > 0) {
        const t = v / 100;
        ctx.strokeStyle = grey(G);
        ctx.lineWidth = 22;
        ctx.lineCap = 'butt';
        ctx.beginPath();
        ctx.moveTo(scene.cA.x, scene.cA.y);
        ctx.lineTo(scene.cA.x + (scene.cB.x - scene.cA.x) * t, scene.cA.y + (scene.cB.y - scene.cA.y) * t);
        ctx.stroke();
      }
      labelAB(ctx, scene);
      readout.textContent = st.proof ? `A = B = ${G}` : 'A = B';
    };
    slider.addEventListener('input', () => st.draw());
    st.draw();
  }

  /* ===========================================================
   * 07. ROTATING SNAKES (peripheral drift)
   * ========================================================= */
  const snakes = setupCanvas('c-snakes');
  if (snakes) {
    const { ctx, w, h } = snakes;
    const st = definePlate('snakes', { proofLabel: '밝기 순서 대칭' });
    const contrastInput = document.getElementById('snakes-contrast');
    const crossBtn = document.getElementById('snakes-cross');
    let showCross = false;

    st.draw = () => {
      ctx.fillStyle = '#6f747d';
      ctx.fillRect(0, 0, w, h);
      const alpha = Number(contrastInput.value) / 100;
      const rings = [88, 66, 44, 23];
      const segsPerRing = [20, 15, 10, 6];
      const weights = [0.32, 0.18, 0.32, 0.18];
      const cols = st.proof
        ? [P.snakeLo, P.snakeMid, P.snakeHi, P.snakeMid]
        : [P.snakeLo, P.snakeMid, P.snakeHi, P.snakeWarm];
      ctx.save();
      ctx.globalAlpha = 0.2 + alpha * 0.8;
      for (let row = 0; row < 2; row++) {
        for (let col = 0; col < 3; col++) {
          const cx = 100 + col * 200;
          const cy = 100 + row * 190;
          const wheelDir = (row + col) % 2 === 0 ? 1 : -1;
          rings.forEach((rOut, rIdx) => {
            const rIn = rIdx === rings.length - 1 ? 6 : rings[rIdx + 1];
            const dir = rIdx % 2 === 0 ? wheelDir : -wheelDir;
            const segs = segsPerRing[rIdx];
            const segA = (Math.PI * 2) / segs;
            for (let i = 0; i < segs; i++) {
              let a = i * segA;
              for (let kk = 0; kk < 4; kk++) {
                const idx = dir > 0 ? kk : 3 - kk;
                const span = segA * weights[idx];
                ctx.fillStyle = cols[idx];
                ctx.beginPath();
                ctx.arc(cx, cy, rOut, a, a + span + 0.002);
                ctx.arc(cx, cy, rIn, a + span + 0.002, a, true);
                ctx.closePath();
                ctx.fill();
                a += span;
              }
            }
          });
        }
      }
      ctx.restore();
      if (showCross) {
        ctx.strokeStyle = P.accent;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(w / 2 - 12, h / 2);
        ctx.lineTo(w / 2 + 12, h / 2);
        ctx.moveTo(w / 2, h / 2 - 12);
        ctx.lineTo(w / 2, h / 2 + 12);
        ctx.stroke();
      }
    };
    contrastInput.addEventListener('input', () => st.draw());
    crossBtn.addEventListener('click', () => {
      showCross = !showCross;
      crossBtn.setAttribute('aria-pressed', String(showCross));
      st.draw();
    });
    st.draw();
  }

  /* ===========================================================
   * 08. LILAC CHASER
   * ========================================================= */
  const lilac = setupCanvas('c-lilac');
  if (lilac) {
    const { el, ctx, w, h } = lilac;
    const st = definePlate('lilac', { proofLabel: '빈자리 확인' });
    const speedInput = document.getElementById('lilac-speed');
    const readout = document.getElementById('lilac-readout');
    let step = 0;
    let accum = 0;
    const COUNT = 12;
    const ringR = 132;

    st.draw = () => {
      ctx.fillStyle = '#bebebe';
      ctx.fillRect(0, 0, w, h);
      const cx = w / 2, cy = h / 2;
      for (let i = 0; i < COUNT; i++) {
        if (i === step) continue;
        const a = (i * Math.PI * 2) / COUNT - Math.PI / 2;
        const x = cx + Math.cos(a) * ringR;
        const y = cy + Math.sin(a) * ringR;
        const g = ctx.createRadialGradient(x, y, 0, x, y, 30);
        g.addColorStop(0, 'rgba(214, 120, 205, 1)');
        g.addColorStop(0.35, 'rgba(214, 120, 205, 0.85)');
        g.addColorStop(0.7, 'rgba(214, 120, 205, 0.3)');
        g.addColorStop(1, 'rgba(214, 120, 205, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(x, y, 30, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.strokeStyle = '#111111';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(cx - 9, cy);
      ctx.lineTo(cx + 9, cy);
      ctx.moveTo(cx, cy - 9);
      ctx.lineTo(cx, cy + 9);
      ctx.stroke();

      if (st.proof) {
        const a = (step * Math.PI * 2) / COUNT - Math.PI / 2;
        const x = cx + Math.cos(a) * ringR;
        const y = cy + Math.sin(a) * ringR;
        ctx.save();
        ctx.strokeStyle = '#111111';
        ctx.setLineDash([4, 4]);
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(x, y, 30, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
        ctx.fillStyle = '#111111';
        ctx.font = `600 14px ${FONT}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const ty = y < cy ? y + 46 : y - 46;
        ctx.fillText('빈자리: 배경과 같은 회색', x, ty);
        ctx.fillText('초록은 화면에 없어요', x, ty + 18);
      }
    };
    const syncReadout = () => {
      readout.textContent = st.proof ? '정지' : `${Math.round(230 - Number(speedInput.value) * 1.75)} ms`;
    };
    speedInput.addEventListener('input', syncReadout);
    st.onProof = syncReadout;
    syncReadout();
    st.draw();
    registerAnim(el, (dt) => {
      if (st.proof) return;
      const interval = 230 - Number(speedInput.value) * 1.75;
      accum += dt;
      if (accum >= interval) {
        accum = 0;
        step = (step + 1) % COUNT;
        st.draw();
      }
    });
  }

  /* ===========================================================
   * 09. MOIRÉ INTERFERENCE
   * ========================================================= */
  const moire = setupCanvas('c-moire');
  if (moire) {
    const { el, ctx, w, h } = moire;
    const st = definePlate('moire', { proofLabel: '두 무늬 구분' });
    const densityInput = document.getElementById('moire-density');
    const modeBtn = document.getElementById('moire-mode');
    const readout = document.getElementById('moire-readout');
    let mx = w * 0.56;
    let my = h * 0.46;
    let gridMode = false;
    let autoT = 0;
    let pointerActive = false;

    st.draw = () => {
      const gap = Number(densityInput.value);
      readout.textContent = `간격 ${gap} px`;
      ctx.fillStyle = P.sheet;
      ctx.fillRect(0, 0, w, h);
      ctx.lineWidth = 2.2;
      const second = st.proof ? P.accent : P.ink;
      if (!gridMode) {
        ctx.strokeStyle = P.ink;
        for (let r = gap; r < 460; r += gap) {
          ctx.beginPath();
          ctx.arc(w / 2, h / 2, r, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.strokeStyle = second;
        for (let r = gap; r < 460; r += gap) {
          ctx.beginPath();
          ctx.arc(mx, my, r, 0, Math.PI * 2);
          ctx.stroke();
        }
      } else {
        ctx.strokeStyle = P.ink;
        for (let x = 0; x < w; x += gap) {
          ctx.beginPath();
          ctx.moveTo(x, 0);
          ctx.lineTo(x, h);
          ctx.stroke();
        }
        ctx.save();
        ctx.translate(w / 2, h / 2);
        ctx.rotate(((mx - w / 2) / w) * 0.45);
        ctx.strokeStyle = second;
        for (let x = -w; x < w; x += gap) {
          ctx.beginPath();
          ctx.moveTo(x, -h);
          ctx.lineTo(x, h);
          ctx.stroke();
        }
        ctx.restore();
      }
    };

    const setPos = (e) => {
      const rect = el.getBoundingClientRect();
      mx = ((e.clientX - rect.left) / rect.width) * w;
      my = ((e.clientY - rect.top) / rect.height) * h;
      pointerActive = true;
      st.draw();
    };
    el.addEventListener('pointerdown', (e) => {
      el.setPointerCapture?.(e.pointerId);
      setPos(e);
    });
    el.addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'mouse' && !e.buttons) return;
      setPos(e);
    });
    const release = () => { pointerActive = false; };
    el.addEventListener('pointerup', release);
    el.addEventListener('pointercancel', release);
    el.addEventListener('pointerleave', release);
    densityInput.addEventListener('input', () => st.draw());
    modeBtn.addEventListener('click', () => {
      gridMode = !gridMode;
      modeBtn.textContent = gridMode ? '동심원 전환' : '격자 전환';
      st.draw();
    });

    st.draw();
    registerAnim(el, (dt) => {
      if (pointerActive) return;
      autoT += dt * 0.0012;
      mx = w / 2 + Math.cos(autoT) * 58;
      my = h / 2 + Math.sin(autoT * 1.3) * 34;
      st.draw();
    });
  }

  /* ===========================================================
   * 10. MOTION-INDUCED BLINDNESS
   * ========================================================= */
  const mib = setupCanvas('c-mib');
  if (mib) {
    const { el, ctx, w, h } = mib;
    const st = definePlate('mib', { proofLabel: '격자 멈추기' });
    const speedInput = document.getElementById('mib-speed');
    let angle = 0;

    st.draw = () => {
      ctx.fillStyle = '#000000';
      ctx.fillRect(0, 0, w, h);
      const cx = w / 2, cy = h / 2;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(angle);
      ctx.strokeStyle = '#3d6ff0';
      ctx.lineWidth = 2;
      const step = 38;
      for (let gx = -228; gx <= 228; gx += step) {
        for (let gy = -228; gy <= 228; gy += step) {
          if (gx * gx + gy * gy > 200 * 200) continue;
          ctx.beginPath();
          ctx.moveTo(gx - 6, gy);
          ctx.lineTo(gx + 6, gy);
          ctx.moveTo(gx, gy - 6);
          ctx.lineTo(gx, gy + 6);
          ctx.stroke();
        }
      }
      ctx.restore();
      for (let i = 0; i < 3; i++) {
        const a = (i * Math.PI * 2) / 3 - Math.PI / 2;
        const tx = cx + Math.cos(a) * 110;
        const ty = cy + Math.sin(a) * 110;
        ctx.fillStyle = P.mibDot;
        ctx.beginPath();
        ctx.arc(tx, ty, 6, 0, Math.PI * 2);
        ctx.fill();
        if (st.proof) {
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 1.5;
          ctx.setLineDash([3, 4]);
          ctx.beginPath();
          ctx.arc(tx, ty, 16, 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);
        }
      }
      ctx.fillStyle = '#ff3b30';
      ctx.beginPath();
      ctx.arc(cx, cy, 4.5, 0, Math.PI * 2);
      ctx.fill();
    };

    st.draw();
    registerAnim(el, (dt) => {
      if (st.proof) return;
      angle += (0.0005 + (Number(speedInput.value) / 100) * 0.0022) * dt;
      st.draw();
    });
  }

  /* ===========================================================
   * 11. STROOP — measures the interference effect
   * ========================================================= */
  const stroopWord = document.getElementById('stroop-word');
  if (stroopWord) {
    definePlate('stroop', { hasProof: false });
    const stroopScore = document.getElementById('stroop-score');
    const stroopFeedback = document.getElementById('stroop-feedback');
    const stroopRt = document.getElementById('stroop-rt');
    const card = stroopWord.closest('.card');
    const btns = [...document.querySelectorAll('#stroop-btns [data-ink]')];
    const items = [
      { key: 'red', label: '빨강', color: () => tok('--color-stroop-red', '#c62828') },
      { key: 'blue', label: '파랑', color: () => tok('--color-stroop-blue', '#1e50a2') },
      { key: 'green', label: '초록', color: () => tok('--color-stroop-green', '#237a4b') },
      { key: 'amber', label: '노랑', color: () => tok('--color-stroop-amber', '#b87d14') }
    ];
    let current = null;
    let shownAt = 0;
    let waiting = false;
    let streak = 0;
    let bestStreak = 0;
    let errors = 0;
    const rts = { con: [], inc: [] };
    const avg = (a) => a.reduce((s, v) => s + v, 0) / a.length;

    function nextStroop() {
      waiting = true;
      stroopWord.textContent = '+';
      stroopWord.style.color = '';
      setTimeout(() => {
        const word = items[Math.floor(Math.random() * items.length)];
        const congruent = Math.random() < 1 / 3;
        let ink = word;
        if (!congruent) {
          const others = items.filter((it) => it !== word);
          ink = others[Math.floor(Math.random() * others.length)];
        }
        current = { word, ink, congruent };
        stroopWord.textContent = word.label;
        stroopWord.style.color = ink.color();
        shownAt = performance.now();
        waiting = false;
      }, 350);
    }

    function summary() {
      if (rts.con.length >= 3 && rts.inc.length >= 3) {
        const c = Math.round(avg(rts.con));
        const i = Math.round(avg(rts.inc));
        return `간섭 효과 ${i - c >= 0 ? '+' : ''}${i - c} ms · 뜻과 색이 다를 때 ${i} ms, 같을 때 ${c} ms (실수 ${errors}번)`;
      }
      const need = Math.max(0, 3 - rts.con.length) + Math.max(0, 3 - rts.inc.length);
      return `간섭 효과를 계산하려면 몇 문제 더 필요해요 (최소 ${need}문제).`;
    }

    function answer(key) {
      if (waiting || !current) return;
      const ms = Math.round(performance.now() - shownAt);
      if (key === current.ink.key) {
        streak += 1;
        bestStreak = Math.max(bestStreak, streak);
        if (ms < 3000) (current.congruent ? rts.con : rts.inc).push(ms);
        stroopRt.textContent = `${ms} ms · ${current.congruent ? '일치' : '불일치'}`;
      } else {
        streak = 0;
        errors += 1;
        stroopRt.textContent = current.ink.key !== current.word.key && key === current.word.key ? '글자 뜻에 속음' : '오답';
      }
      stroopScore.textContent = `연속 ${streak}회${bestStreak > 1 ? ` · 최고 ${bestStreak}` : ''}`;
      stroopFeedback.textContent = summary();
      nextStroop();
    }

    btns.forEach((btn) => btn.addEventListener('click', () => answer(btn.dataset.ink)));
    card.addEventListener('keydown', (e) => {
      const n = Number(e.key);
      if (n >= 1 && n <= 4 && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        answer(btns[n - 1].dataset.ink);
      }
    });
    nextStroop();
  }

  /* ===========================================================
   * 12. EBBINGHAUS
   * ========================================================= */
  const ebb = setupCanvas('c-ebbinghaus');
  if (ebb) {
    const { ctx, w, h } = ebb;
    const st = definePlate('ebbinghaus', { proofLabel: '주변 원 치우기' });
    const scaleInput = document.getElementById('ebb-scale');

    st.draw = () => {
      const scale = st.proof ? 0 : Number(scaleInput.value) / 100;
      ctx.fillStyle = P.sheet;
      ctx.fillRect(0, 0, w, h);
      const rC = 24;
      const cy = h / 2;
      const lx = st.proof ? w / 2 - 34 : w * 0.29;
      const rx = st.proof ? w / 2 + 34 : w * 0.71;
      if (scale > 0.02) {
        ctx.fillStyle = P.ink2;
        const bigR = 46 * scale;
        const bigD = rC + bigR + 12;
        for (let i = 0; i < 6; i++) {
          const a = (i * Math.PI * 2) / 6;
          ctx.beginPath();
          ctx.arc(lx + Math.cos(a) * bigD, cy + Math.sin(a) * bigD, bigR, 0, Math.PI * 2);
          ctx.fill();
        }
        const smR = 10 * scale;
        const smD = rC + smR + 9;
        for (let i = 0; i < 8; i++) {
          const a = (i * Math.PI * 2) / 8;
          ctx.beginPath();
          ctx.arc(rx + Math.cos(a) * smD, cy + Math.sin(a) * smD, smR, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.fillStyle = P.accent;
      [lx, rx].forEach((x) => {
        ctx.beginPath();
        ctx.arc(x, cy, rC, 0, Math.PI * 2);
        ctx.fill();
      });
      if (st.proof) {
        ctx.strokeStyle = P.ink;
        ctx.lineWidth = 1.5;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(lx - rC - 20, cy - rC);
        ctx.lineTo(rx + rC + 20, cy - rC);
        ctx.moveTo(lx - rC - 20, cy + rC);
        ctx.lineTo(rx + rC + 20, cy + rC);
        ctx.stroke();
        ctx.setLineDash([]);
      }
    };
    scaleInput.addEventListener('input', () => st.draw());
    st.draw();
  }

  /* ===========================================================
   * 13. HERMANN / SCINTILLATING GRID
   * ========================================================= */
  const grid = setupCanvas('c-grid');
  if (grid) {
    const { ctx, w, h } = grid;
    const st = definePlate('grid', { proofLabel: '착시 끄기' });
    const dotInput = document.getElementById('grid-dot');
    const modeBtn = document.getElementById('grid-mode');
    const readout = document.getElementById('grid-readout');
    let hermann = false;
    const step = 62;
    const lw = 10;

    st.draw = () => {
      ctx.fillStyle = '#000000';
      ctx.fillRect(0, 0, w, h);
      if (!hermann) {
        if (!st.proof) {
          ctx.fillStyle = '#808080';
          for (let x = step; x < w; x += step) ctx.fillRect(x - lw / 2, 0, lw, h);
          for (let y = step; y < h; y += step) ctx.fillRect(0, y - lw / 2, w, lw);
        }
        const dotR = 4 + (Number(dotInput.value) / 100) * 5;
        ctx.fillStyle = '#ffffff';
        for (let x = step; x < w; x += step) {
          for (let y = step; y < h; y += step) {
            ctx.beginPath();
            ctx.arc(x, y, dotR, 0, Math.PI * 2);
            ctx.fill();
          }
        }
        readout.textContent = st.proof ? '회색 선 없음' : '반짝임 격자';
      } else {
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = lw;
        const amp = st.proof ? 5 : 0;
        for (let x = step; x < w; x += step) {
          ctx.beginPath();
          for (let y = -2; y <= h + 2; y += 3) {
            const xx = x + amp * Math.sin((y / step) * Math.PI * 2);
            if (y === -2) ctx.moveTo(xx, y);
            else ctx.lineTo(xx, y);
          }
          ctx.stroke();
        }
        for (let y = step; y < h; y += step) {
          ctx.beginPath();
          for (let x = -2; x <= w + 2; x += 3) {
            const yy = y + amp * Math.sin((x / step) * Math.PI * 2);
            if (x === -2) ctx.moveTo(x, yy);
            else ctx.lineTo(x, yy);
          }
          ctx.stroke();
        }
        readout.textContent = st.proof ? '구불구불한 선' : '헤르만 격자';
      }
    };
    dotInput.addEventListener('input', () => st.draw());
    modeBtn.addEventListener('click', () => {
      hermann = !hermann;
      modeBtn.setAttribute('aria-pressed', String(hermann));
      modeBtn.textContent = hermann ? '반짝임 전환' : '헤르만 전환';
      dotInput.disabled = hermann;
      st.draw();
    });
    st.draw();
  }

  /* ===========================================================
   * 14. ZÖLLNER — parallel diagonals with alternating horizontal / vertical hatches
   * ========================================================= */
  const zoll = setupCanvas('c-zollner');
  if (zoll) {
    const { ctx, w, h } = zoll;
    const st = definePlate('zollner', { proofLabel: '빗금 지우기' });
    const alphaInput = document.getElementById('zoll-alpha');

    st.draw = () => {
      ctx.fillStyle = P.sheet;
      ctx.fillRect(0, 0, w, h);
      const alpha = st.proof ? 0 : Number(alphaInput.value) / 100;
      const d = { x: Math.SQRT1_2, y: -Math.SQRT1_2 }; // line direction (up-right)
      const n = { x: Math.SQRT1_2, y: Math.SQRT1_2 }; // spacing direction
      const spacing = 58;
      ctx.save();
      ctx.beginPath();
      ctx.rect(14, 14, w - 28, h - 28);
      ctx.clip();
      for (let k = -7; k <= 7; k++) {
        const c = { x: w / 2 + n.x * k * spacing, y: h / 2 + n.y * k * spacing };
        ctx.strokeStyle = st.proof ? P.accent : P.ink;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(c.x - d.x * 520, c.y - d.y * 520);
        ctx.lineTo(c.x + d.x * 520, c.y + d.y * 520);
        ctx.stroke();
        if (alpha > 0.01) {
          ctx.save();
          ctx.globalAlpha = alpha;
          ctx.strokeStyle = P.ink;
          ctx.lineWidth = 2.5;
          const horizontal = ((k % 2) + 2) % 2 === 0;
          for (let t = -520; t <= 520; t += 19) {
            const p = { x: c.x + d.x * t, y: c.y + d.y * t };
            ctx.beginPath();
            if (horizontal) {
              ctx.moveTo(p.x - 13, p.y);
              ctx.lineTo(p.x + 13, p.y);
            } else {
              ctx.moveTo(p.x, p.y - 13);
              ctx.lineTo(p.x, p.y + 13);
            }
            ctx.stroke();
          }
          ctx.restore();
        }
      }
      ctx.restore();
    };
    alphaInput.addEventListener('input', () => st.draw());
    st.draw();
  }

  /* ===========================================================
   * 15. PONZO
   * ========================================================= */
  function drawRails(ctx, w, h, alpha) {
    if (alpha <= 0.01) return;
    const vx = w / 2;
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

  const ponzo = setupCanvas('c-ponzo');
  if (ponzo) {
    const { ctx, w, h } = ponzo;
    const st = definePlate('ponzo', { proofLabel: '나란히 비교' });
    const alphaInput = document.getElementById('ponzo-alpha');

    st.draw = () => {
      ctx.fillStyle = P.sheet;
      ctx.fillRect(0, 0, w, h);
      drawRails(ctx, w, h, st.proof ? 0.25 : Number(alphaInput.value) / 100);
      const vx = w / 2;
      const barW = 130;
      const topY = st.proof ? h - 84 : 90;
      const botY = h - 60;
      ctx.fillStyle = P.accent;
      ctx.fillRect(vx - barW / 2, topY, barW, 10);
      ctx.fillRect(vx - barW / 2, botY, barW, 10);
      if (st.proof) {
        ctx.strokeStyle = P.ink;
        ctx.lineWidth = 1.5;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(vx - barW / 2, topY - 14);
        ctx.lineTo(vx - barW / 2, botY + 24);
        ctx.moveTo(vx + barW / 2, topY - 14);
        ctx.lineTo(vx + barW / 2, botY + 24);
        ctx.stroke();
        ctx.setLineDash([]);
      }
    };
    alphaInput.addEventListener('input', () => st.draw());
    st.draw();
  }

  /* ===========================================================
   * 16. KANIZSA TRIANGLE
   * ========================================================= */
  const kanizsa = setupCanvas('c-kanizsa');
  if (kanizsa) {
    const { ctx, w, h } = kanizsa;
    const st = definePlate('kanizsa', { proofLabel: '입 메우기' });
    const rotInput = document.getElementById('kanizsa-rot');
    const readout = document.getElementById('kanizsa-readout');

    st.draw = () => {
      const deg = Number(rotInput.value);
      readout.textContent = st.proof ? '입 메움' : `회전 ${deg}°`;
      ctx.fillStyle = P.sheet;
      ctx.fillRect(0, 0, w, h);
      const cx = w / 2, cy = h * 0.53, R = 115, pacR = 36;
      const rot = (deg * Math.PI) / 180;
      const pts = [
        { x: cx, y: cy - R },
        { x: cx - R * Math.cos(Math.PI / 6), y: cy + R * 0.5 },
        { x: cx + R * Math.cos(Math.PI / 6), y: cy + R * 0.5 }
      ];
      // outlined inverted triangle, partly hidden by the illusory one
      ctx.strokeStyle = P.ink;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(cx, cy + R * 0.92);
      ctx.lineTo(cx - R * 0.84, cy - R * 0.48);
      ctx.lineTo(cx + R * 0.84, cy - R * 0.48);
      ctx.closePath();
      ctx.stroke();
      if (!st.proof || deg === 0) {
        ctx.fillStyle = P.sheet;
        ctx.beginPath();
        ctx.moveTo(pts[0].x, pts[0].y);
        ctx.lineTo(pts[1].x, pts[1].y);
        ctx.lineTo(pts[2].x, pts[2].y);
        ctx.closePath();
        ctx.fill();
      }
      const baseAngles = [Math.PI / 2, -Math.PI / 6, -5 * Math.PI / 6];
      ctx.fillStyle = P.ink;
      pts.forEach((p, idx) => {
        ctx.beginPath();
        if (st.proof) {
          ctx.arc(p.x, p.y, pacR, 0, Math.PI * 2);
        } else {
          const mid = baseAngles[idx] + rot;
          ctx.moveTo(p.x, p.y);
          ctx.arc(p.x, p.y, pacR, mid + Math.PI / 6, mid + Math.PI * 2 - Math.PI / 6);
          ctx.closePath();
        }
        ctx.fill();
      });
    };
    rotInput.addEventListener('input', () => st.draw());
    st.draw();
  }

  /* ===========================================================
   * EXPLANATIONS + 증거 보기 buttons (injected into every card)
   * ========================================================= */
  const WHY = {
    spiral: `<p><strong>운동 잔상</strong>(motion aftereffect)입니다. 한 방향 움직임을 오래 보면 그 방향을 맡은 뇌의 운동 감지 신경세포들이 지쳐(순응) 반응이 약해집니다. 그 뒤 멈춘 장면을 보면 반대 방향 세포들의 신호가 상대적으로 커져, 멈춘 것이 거꾸로 흐르는 것처럼 느껴집니다.</p>
      <p>1834년 로버트 애덤스가 스코틀랜드의 포이어스 폭포를 바라본 뒤 옆 바위가 위로 올라가 보였다고 기록해 '폭포 착시'라고도 부릅니다. 소용돌이 원판으로 보는 방법은 19세기 중반 조제프 플라토가 소개했습니다.</p>
      <p class="why__proof">증거 보기: 움직이지 않는 기준 원을 겹쳐, 멈춘 그림이 실제로는 제자리에 있음을 보여 줍니다.</p>`,
    afterimage: `<p><strong>음성 잔상</strong>(보색 잔상)입니다. 망막의 원뿔세포와 그 뒤의 반대색 신경 경로(빨강-초록, 파랑-노랑, 밝음-어둠)는 한 색을 오래 받으면 순응해 둔해집니다. 그 상태로 흰 화면을 보면 둔해진 쪽은 덜 반응하고 반대쪽이 상대적으로 강해져 보색이 보입니다.</p>
      <p>이 도판은 태극기의 색을 RGB로 정확히 뒤집어 그렸습니다. 청록은 빨강으로, 주황빛 노랑은 파랑으로, 검은 바탕과 흰 괘는 흰 바탕과 검은 괘로 되살아납니다. 잔상은 몇 초 만에 흐려지니 흰 화면에서 눈을 움직이지 마세요.</p>`,
    benham: `<p><strong>벤햄의 팽이</strong>는 1894년 영국의 장난감 제작자 찰스 벤햄이 팽이로 팔면서 유명해졌습니다. 흑백 자극에서 보이는 이런 색을 '주관색' 또는 '페히너 색'이라 부릅니다(구스타프 페히너가 1838년에 기술).</p>
      <p>원인은 아직 완전히 밝혀지지 않았습니다. 세 종류 원뿔세포의 반응 속도와 지속 시간이 서로 달라, 깜빡이는 흑백 빛이 색 신호처럼 처리된다는 설명이 유력합니다. 사람마다 보이는 색과 세기가 다르고, 화면의 재생 빈도 때문에 실제 팽이보다 약하게 보일 수 있습니다.</p>`,
    sphere: `<p><strong>운동 깊이 효과</strong>(kinetic depth effect)를 이용한 양면 해석 그림입니다. 1953년 한스 월라크와 D. N. 오코넬이 움직이는 2차원 그림자만으로도 사람들이 입체를 본다는 것을 보고했습니다.</p>
      <p>이 도판은 앞쪽 점과 뒤쪽 점을 같은 크기·밝기로 그리고 원근 없이 투영했습니다. 화면에는 점들이 좌우로 오가는 정보뿐이라 '앞면이 오른쪽으로 도는 구'와 '왼쪽으로 도는 구'가 똑같이 맞는 해석이 되고, 뇌가 둘 사이를 오갑니다.</p>`,
    cafewall: `<p><strong>카페 벽 착시</strong>는 1979년 리처드 그레고리와 프리실라 허드가 영국 브리스톨의 한 카페 외벽 타일을 보고 발표했습니다. 검은 타일과 흰 타일이 반 칸쯤 어긋나고, 그 사이 줄눈이 얇으며 밝기가 검정과 흰색 사이일 때 가장 강합니다.</p>
      <p>줄눈을 따라 밝고 어두운 경계가 엇갈리면 시각계 초기 단계에서 작은 기울어진 경계 신호가 생기고, 이것이 줄 전체의 기울기로 합쳐진다고 설명합니다. 타일을 정렬하거나 줄눈을 아주 밝게 또는 어둡게 하면 착시가 약해집니다.</p>`,
    checker: `<p><strong>체커 그림자 착시</strong>는 1995년 MIT의 에드워드 아델슨이 발표했습니다. 이 도판도 A와 B의 픽셀 값을 정확히 같게(회색 ${120}) 계산해 그렸습니다.</p>
      <p>시각계는 눈에 들어온 빛의 양을 그대로 보고하지 않고 '조명이 이 정도니 표면은 원래 이런 색이겠다'고 추정합니다(밝기 항등성). B는 그림자 속에 있고 주변 칸들이 더 어두워서, 뇌가 그림자를 걷어 낸 '원래 밝은 칸'으로 계산합니다. 그늘 속 흰 종이를 흰색으로 알아보게 해 주는 능력이 여기서는 착시가 됩니다.</p>`,
    snakes: `<p><strong>회전하는 뱀</strong>은 2003년 기타오카 아키요시가 발표한 '주변 표류 착시'입니다. 정지 그림인데도 검정 → 파랑 → 흰색 → 노랑 순서로 밝기가 계단처럼 바뀌는 방향으로 원이 도는 것처럼 보입니다.</p>
      <p>대비가 다른 부분을 뇌가 처리하는 속도가 조금씩 달라서, 눈이 미세하게 움직이거나 깜빡일 때 그 차이가 움직임 신호로 읽힌다는 설명이 유력합니다. 그래서 응시한 원은 멈추고 곁눈의 원만 돕니다. 이런 계열의 착시는 1979년 프레이저와 윌콕스가 처음 보고했습니다.</p>
      <p class="why__proof">증거 보기: 밝기 순서를 앞뒤 대칭(검정·파랑·흰색·파랑)으로 바꾸면 도는 느낌이 사라지거나 크게 줄어듭니다.</p>`,
    lilac: `<p><strong>라일락 체이서</strong>는 2005년 무렵 제레미 힌턴이 만든 그림입니다. 세 현상이 한꺼번에 일어납니다.</p>
      <ul><li>연보라 원이 사라진 자리에 보색 잔상(초록)이 잠깐 남습니다.</li><li>빈자리가 차례로 옮겨 가니 뇌가 그것을 하나의 움직이는 물체로 봅니다(파이 현상).</li><li>한 점을 응시하면 흐릿하고 변화 없는 주변 자극이 시야에서 지워집니다(1804년 이그나츠 트록슬러가 기술한 트록슬러 효과).</li></ul>`,
    moire: `<p><strong>모아레 무늬</strong>는 엄밀히 말하면 착시라기보다 간섭 현상입니다. 간격이 비슷한 두 줄무늬가 겹치면 선이 겹치는 곳과 엇갈리는 곳이 큰 주기로 반복되며 원래보다 훨씬 큰 무늬가 생깁니다.</p>
      <p>이 큰 무늬는 화면에 실제로 생긴 밝고 어두운 영역이라 카메라로도 찍힙니다. 다만 눈이 가는 선 하나하나보다 평균 밝기를 먼저 보기 때문에 훨씬 또렷하게 느껴집니다. 휴대폰으로 모니터를 찍을 때 생기는 물결도 같은 원리입니다.</p>`,
    mib: `<p><strong>움직임 유발 실명</strong>(motion-induced blindness)은 2001년 요람 보네, 알렉산더 쿠퍼만, 도브 사기가 학술지 Nature에 보고했습니다. 노란 점은 한 번도 지워지지 않지만, 움직이는 배경 위에서 시선을 고정하면 또렷한 점이 몇 초씩 의식에서 사라집니다.</p>
      <p>원인은 아직 논쟁 중입니다. 움직이는 배경과 경쟁하는 정지 자극을 뇌가 '눈의 얼룩'처럼 지운다는 설명, 주의와 지각 경쟁의 결과라는 설명 등이 있습니다.</p>`,
    stroop: `<p><strong>스트룹 효과</strong>는 1935년 존 리들리 스트룹이 보고했습니다. 글 읽기는 거의 자동으로 일어나서, 글자 뜻과 잉크 색이 다르면 색을 고르는 데 시간이 더 걸리고 실수도 늘어납니다.</p>
      <p>이 게임은 뜻과 색이 같은 문제(일치)를 약 3분의 1 섞어 내고, 불일치 문제와의 평균 반응 시간 차이를 '간섭 효과'로 보여 줍니다. 원래 실험은 색 이름을 소리 내어 말하는 방식이라 버튼을 누르는 이 방식과 수치는 다를 수 있습니다.</p>`,
    ebbinghaus: `<p><strong>에빙하우스 착시</strong>는 기억 연구로 유명한 독일 심리학자 헤르만 에빙하우스(1850~1909)가 발견했고, 에드워드 티치너가 영어권에 소개해 '티치너 원'이라고도 부릅니다.</p>
      <p>우리는 크기를 절대값이 아니라 주변과 견주어 판단합니다. 큰 원들에 둘러싸인 원은 작게, 작은 원들에 둘러싸인 원은 크게 보입니다. 주변 원과의 거리도 착시 크기에 영향을 줍니다.</p>`,
    grid: `<p><strong>헤르만 격자</strong>는 1870년 루디마르 헤르만이 보고했고, <strong>반짝임 격자</strong>는 1994년 엘케·베른트 링엘바흐와 미하엘 슈라우프가 발견했습니다(1997년 논문).</p>
      <p>교차점에 회색·검은 점이 보이는 이유는 오랫동안 망막 신경절세포의 측억제(중심-주변 수용장)로 설명해 왔습니다. 하지만 2008년 게이어 연구진이 선을 살짝 구불구불하게만 해도 착시가 거의 사라진다는 것을 보이면서, 그 설명만으로는 부족하다는 반론이 힘을 얻었습니다.</p>
      <p class="why__proof">증거 보기: 헤르만 격자는 선을 구불구불하게, 반짝임 격자는 회색 선을 지웁니다.</p>`,
    zollner: `<p><strong>죌너 착시</strong>는 1860년 독일 천체물리학자 요한 카를 프리드리히 죌너가 천 무늬에서 발견했습니다. 긴 평행선에 짧은 빗금이 비스듬히 걸리면 평행선들이 서로 벌어지거나 모이는 것처럼 보입니다.</p>
      <p>선이 만나는 예각을 실제보다 크게 보는 경향 때문이라는 설명이 대표적입니다. 같은 해 요한 포겐도르프는 죌너의 그림을 보다가 '어긋나 보이는 직선' 착시(포겐도르프 착시)를 찾아냈습니다. 아래 측정 실험실에서 재 볼 수 있어요.</p>`,
    ponzo: `<p><strong>폰조 착시</strong>는 1911년 이탈리아 심리학자 마리오 폰조가 소개했습니다. 위로 모이는 두 선을 뇌는 멀어지는 철길처럼 원근으로 읽습니다.</p>
      <p>멀리 있는 물체가 망막에 같은 크기로 맺혔다면 실제로는 더 커야 하므로, 뇌가 위쪽 막대를 크게 보정합니다(크기 항등성). 멀리 있는 사람을 소인으로 보지 않게 해 주는 능력이 그림 위에서는 착시가 됩니다.</p>`,
    kanizsa: `<p><strong>카니자 삼각형</strong>은 1955년 이탈리아 심리학자 가에타노 카니자가 발표했습니다. 부채꼴 세 개와 꺾인 선만 있는데, 그 위에 바탕보다 더 하얀 삼각형이 덮인 것처럼 보입니다. 이런 가짜 경계를 '주관적 윤곽'이라고 합니다.</p>
      <p>뇌는 '우연히 이렇게 잘린 원 세 개'보다 '무언가가 가리고 있는 원 세 개'가 더 그럴듯하다고 판단해, 가리는 물체의 윤곽을 스스로 그려 넣습니다.</p>
      <p class="why__proof">증거 보기: 부채꼴의 입을 메워 원으로 만들면 삼각형이 사라집니다.</p>`
  };

  let whySeq = 0;
  document.querySelectorAll('#gallery-grid > .card').forEach((card) => {
    const id = card.dataset.id;
    const st = plates.get(id);
    const foot = card.querySelector('.card__foot');
    if (!foot) return;
    if (st && st.hasProof) {
      let controls = foot.querySelector('.card__controls');
      if (!controls) {
        controls = document.createElement('div');
        controls.className = 'card__controls';
        foot.appendChild(controls);
      }
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'btn btn--sm btn--proof';
      btn.setAttribute('aria-pressed', 'false');
      btn.textContent = st.proofLabel;
      controls.appendChild(btn);
      st.setProof = (on) => {
        st.proof = on;
        btn.setAttribute('aria-pressed', String(on));
        card.classList.toggle('is-proof', on);
        if (st.onProof) st.onProof();
        st.draw();
      };
      btn.addEventListener('click', () => st.setProof(!st.proof));
    }
    if (WHY[id]) {
      const details = document.createElement('details');
      details.className = 'why';
      whySeq += 1;
      details.innerHTML = `<summary>왜 그렇게 보일까</summary><div class="why__body" id="why-${whySeq}">${WHY[id]}</div>`;
      foot.appendChild(details);
    }
  });

  /* ===========================================================
   * 17. MEASUREMENT LAB — five illusions, error in %
   * ========================================================= */
  const bench = setupCanvas('bench-canvas');
  if (bench) {
    const { ctx, w, h, dpr } = bench;
    const $ = (id) => document.getElementById(id);
    const tabs = [...document.querySelectorAll('[data-bench]')];
    const titleEl = $('bench-title');
    const taskEl = $('bench-task');
    const readout = $('bench-readout');
    const slider = $('bench-slider');
    const sliderLabel = $('bench-slider-label');
    const sliderVal = $('bench-slider-val');
    const checkBtn = $('bench-check');
    const nextBtn = $('bench-next');
    const minusBtn = $('bench-minus');
    const plusBtn = $('bench-plus');
    const profileEl = $('bench-profile');
    const overallEl = $('bench-overall');
    const historyEl = $('bench-history');
    const shareBtn = $('bench-share');
    const whyBody = $('bench-why-body');
    const canvasEl = bench.el;

    const ink = () => P.ink;
    const sheet = () => P.sheet;

    function arrowLine(cx, y, len, arrowheads) {
      const half = len / 2;
      const fin = 24;
      const dx = arrowheads ? fin : -fin;
      ctx.strokeStyle = ink();
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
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
    function truthBar(x0, y, len, label) {
      ctx.strokeStyle = P.accent;
      ctx.lineWidth = 4;
      ctx.lineCap = 'butt';
      ctx.beginPath();
      ctx.moveTo(x0, y);
      ctx.lineTo(x0 + len, y);
      ctx.moveTo(x0, y - 8);
      ctx.lineTo(x0, y + 8);
      ctx.moveTo(x0 + len, y - 8);
      ctx.lineTo(x0 + len, y + 8);
      ctx.stroke();
      if (label) {
        ctx.fillStyle = P.accent;
        ctx.font = `700 13px ${FONT}`;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(label, x0 + len + 10 > w - 90 ? x0 : x0 + len + 10, x0 + len + 10 > w - 90 ? y + 18 : y);
      }
    }
    function dashedCircle(x, y, r) {
      ctx.save();
      ctx.strokeStyle = ink();
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    const startNear = (truth, min, max, lo, hi) => {
      let v;
      do {
        v = truth + (Math.random() < 0.5 ? -1 : 1) * rand(lo, hi);
      } while (v < min || v > max);
      return v;
    };

    const TESTS = {
      ml: {
        name: '뮐러-라이어',
        title: '뮐러-라이어 길이 실험',
        task: '아래 선분(날개가 바깥으로 벌어진 쪽)을 위 선분과 같은 길이로 맞추세요. 화살촉 끝을 세로로 맞대 보지 않도록 두 선의 위치를 일부러 엇갈려 놓았어요.',
        label: '아래 선분',
        min: 100, max: 330, step: 1,
        fmt: (v) => `${Math.round(v)} px`,
        make() {
          const truth = randi(170, 250);
          return { truth, start: Math.round(startNear(truth, 100, 330, 30, 70)), topX: rand(0.36, 0.64) * w, botX: rand(0.36, 0.64) * w };
        },
        pct: (t, v) => ((v - t.truth) / t.truth) * 100,
        cells: (t, v) => [`${t.truth} px`, `${Math.round(v)} px`],
        draw(t, v, reveal) {
          arrowLine(t.topX, 120, t.truth, true);
          arrowLine(t.botX, 262, v, false);
          if (reveal) truthBar(t.botX - v / 2, 306, t.truth, '정답 길이');
        }
      },
      ebb: {
        name: '에빙하우스',
        title: '에빙하우스 크기 실험',
        task: '오른쪽 가운데 원을 왼쪽 가운데 원과 같은 크기로 맞추세요.',
        label: '오른쪽 원',
        min: 10, max: 44, step: 0.5,
        fmt: (v) => `지름 ${Math.round(v * 2)} px`,
        make() {
          const truth = randi(36, 56) / 2;
          return { truth, start: Math.round(startNear(truth, 10, 44, 5, 11) * 2) / 2, ly: 195 + rand(-18, 18), ry: 195 + rand(-18, 18) };
        },
        pct: (t, v) => ((v - t.truth) / t.truth) * 100,
        cells: (t, v) => [`${Math.round(t.truth * 2)} px`, `${Math.round(v * 2)} px`],
        draw(t, v, reveal) {
          const lx = 150, rx = 450;
          ctx.fillStyle = P.ink2;
          const bigR = 42;
          for (let i = 0; i < 6; i++) {
            const a = (i * Math.PI * 2) / 6 + 0.3;
            const d = t.truth + bigR + 10;
            ctx.beginPath();
            ctx.arc(lx + Math.cos(a) * d, t.ly + Math.sin(a) * d, bigR, 0, Math.PI * 2);
            ctx.fill();
          }
          const smR = 9;
          for (let i = 0; i < 8; i++) {
            const a = (i * Math.PI * 2) / 8;
            const d = v + smR + 8;
            ctx.beginPath();
            ctx.arc(rx + Math.cos(a) * d, t.ry + Math.sin(a) * d, smR, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.fillStyle = P.accent;
          ctx.beginPath();
          ctx.arc(lx, t.ly, t.truth, 0, Math.PI * 2);
          ctx.fill();
          ctx.beginPath();
          ctx.arc(rx, t.ry, v, 0, Math.PI * 2);
          ctx.fill();
          if (reveal) dashedCircle(rx, t.ry, t.truth);
        }
      },
      ponzo: {
        name: '폰조',
        title: '폰조 원근 실험',
        task: '위쪽 막대를 아래쪽 막대와 같은 길이로 맞추세요.',
        label: '위 막대',
        min: 60, max: 220, step: 1,
        fmt: (v) => `${Math.round(v)} px`,
        make() {
          const truth = randi(100, 150);
          return { truth, start: Math.round(startNear(truth, 60, 220, 22, 50)), topX: w / 2 + rand(-28, 28), botX: w / 2 + rand(-28, 28) };
        },
        pct: (t, v) => ((v - t.truth) / t.truth) * 100,
        cells: (t, v) => [`${t.truth} px`, `${Math.round(v)} px`],
        draw(t, v, reveal) {
          drawRails(ctx, w, h, reveal ? 0.25 : 1);
          ctx.fillStyle = P.accent;
          ctx.fillRect(t.topX - v / 2, 92, v, 10);
          ctx.fillRect(t.botX - t.truth / 2, h - 64, t.truth, 10);
          if (reveal) {
            ctx.save();
            ctx.strokeStyle = ink();
            ctx.lineWidth = 2;
            ctx.setLineDash([5, 4]);
            ctx.strokeRect(t.topX - t.truth / 2, 86, t.truth, 22);
            ctx.restore();
          }
        }
      },
      checker: {
        name: '체커 그림자',
        title: '체커 그림자 밝기 실험',
        task: 'A칸의 밝기를 바꿔서 그림자 속 B칸과 같은 회색으로 보이게 맞추세요.',
        label: 'A칸 밝기',
        min: 40, max: 235, step: 1,
        fmt: (v) => `밝기 ${Math.round(v)}`,
        make() {
          const truth = randi(108, 132);
          const L = randi(208, 232);
          return { truth, L, start: Math.round(startNear(truth, 40, 235, 30, 75)), scene: buildAdelson(w, h, dpr, truth, L) };
        },
        pct: (t, v) => ((v - t.truth) / t.truth) * 100,
        cells: (t, v) => [`${t.truth}`, `${Math.round(v)}`],
        draw(t, v, reveal) {
          if (reveal) {
            ctx.fillStyle = '#b4b7bc';
            ctx.fillRect(0, 0, w, h);
          } else {
            ctx.drawImage(t.scene.canvas, 0, 0, w, h);
          }
          fillPoly(ctx, t.scene.polyA, grey(Math.round(v)));
          if (reveal) fillPoly(ctx, t.scene.polyB, grey(t.truth));
          labelAB(ctx, t.scene, Math.round(v) < 90 ? '#f2f2f2' : '#121418');
          if (reveal) {
            ctx.fillStyle = '#121418';
            ctx.font = `600 13px ${FONT}`;
            ctx.textAlign = 'center';
            ctx.fillText(`내가 고른 A: ${Math.round(v)}`, t.scene.cA.x, t.scene.cA.y - 42);
            ctx.fillText(`실제 B: ${t.truth}`, t.scene.cB.x, t.scene.cB.y + 44);
          }
        }
      },
      pogg: {
        name: '포겐도르프',
        title: '포겐도르프 정렬 실험',
        task: '막대 뒤로 지나가는 비스듬한 선이 한 직선이 되도록 오른쪽 선의 높이를 맞추세요. 오차는 막대 폭 대비 %로 계산합니다.',
        label: '오른쪽 선 높이',
        min: 0, max: 140, step: 1,
        fmt: (v) => `${Math.round(v)}`,
        make() {
          const bw = randi(70, 110);
          const bx = w / 2 - bw / 2 + rand(-30, 30);
          const m = Math.tan((rand(28, 38) * Math.PI) / 180);
          const yL = rand(222, 252);
          const truth = yL - bw * m; // y where the true continuation leaves the bar
          const top = truth - rand(40, 100); // slider 140 ↔ y = top, slider 0 ↔ y = top + 140
          const t = { bw, bx, m, yL, truthY: truth, top };
          t.truth = 140 - (truth - top);
          t.start = Math.round(startNear(t.truth, 0, 140, 18, 40));
          return t;
        },
        yOf: (t, v) => t.top + (140 - v),
        pct(t, v) { return ((this.yOf(t, v) - t.truthY) / t.bw) * 100; },
        cells(t, v) {
          const dy = Math.round(this.yOf(t, v) - t.truthY);
          return ['일직선', dy === 0 ? '일직선' : `${dy > 0 ? '아래' : '위'} ${Math.abs(dy)} px`];
        },
        draw(t, v, reveal) {
          const seg = 130;
          const yR = this.yOf(t, v);
          ctx.strokeStyle = ink();
          ctx.lineWidth = 3;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(t.bx - seg, t.yL + seg * t.m);
          ctx.lineTo(t.bx, t.yL);
          ctx.moveTo(t.bx + t.bw, yR);
          ctx.lineTo(t.bx + t.bw + seg, yR - seg * t.m);
          ctx.stroke();
          ctx.fillStyle = reveal ? 'rgba(150, 156, 165, 0.35)' : '#969ca5';
          ctx.fillRect(t.bx, 18, t.bw, h - 36);
          if (reveal) {
            ctx.save();
            ctx.strokeStyle = P.accent;
            ctx.lineWidth = 2.5;
            ctx.setLineDash([6, 5]);
            ctx.beginPath();
            ctx.moveTo(t.bx, t.yL);
            ctx.lineTo(t.bx + t.bw + seg, t.yL - (t.bw + seg) * t.m);
            ctx.stroke();
            ctx.restore();
          }
        }
      }
    };

    const BENCH_WHY = {
      ml: `<p><strong>뮐러-라이어 착시</strong>는 1889년 독일 정신과 의사 프란츠 카를 뮐러-라이어가 발표했습니다. 날개가 바깥으로 벌어진 선(&gt;—&lt;)은 길어 보이고, 화살촉이 달린 선(&lt;—&gt;)은 짧아 보입니다.</p>
        <p>날개를 방 안쪽 모서리와 바깥 모서리 같은 원근 단서로 읽는다는 설명, 선 끝 위치를 날개까지 뭉뚱그려 판단한다는 설명 등이 있지만 아직 하나로 정리되지 않았습니다. 자란 환경에 따라 착시 크기가 다르다는 비교문화 연구도 있습니다.</p>
        <p>오차 = (내가 맞춘 길이 − 정답 길이) ÷ 정답 길이. 보통 아래 선을 실제보다 짧게 맞춥니다.</p>`,
      ebb: `<p><strong>에빙하우스 착시</strong>(티치너 원): 큰 원들에 둘러싸인 원은 작아 보이고, 작은 원들에 둘러싸인 원은 커 보입니다. 그래서 오른쪽 원을 실제보다 작게 맞추기 쉽습니다.</p>
        <p>오차 = 지름 차이 ÷ 정답 지름. 두 원의 높이도 조금씩 엇갈려 놓았습니다.</p>`,
      ponzo: `<p><strong>폰조 착시</strong>(1911년 마리오 폰조): 모이는 선을 원근으로 읽어 위쪽 막대를 '멀리 있으니 실제로는 더 크다'고 보정합니다. 그래서 위 막대를 실제보다 짧게 맞추기 쉽습니다.</p>
        <p>오차 = 길이 차이 ÷ 정답 길이.</p>`,
      checker: `<p><strong>체커 그림자 착시</strong>(1995년 에드워드 아델슨): 그림자 속 B는 뇌가 그림자를 걷어 내 '원래 밝은 칸'으로 보기 때문에, A를 B와 같아 보이게 하려면 A를 실제 B보다 훨씬 밝게 올리게 됩니다.</p>
        <p>오차 = (A에 고른 밝기 − B의 실제 밝기) ÷ B의 실제 밝기. 밝기는 화면 회색 값(0~255)입니다. 화면 밝기·색 설정에 따라 결과가 조금 달라질 수 있어요.</p>`,
      pogg: `<p><strong>포겐도르프 착시</strong>는 1860년 독일 물리학자 요한 크리스티안 포겐도르프가 죌너의 그림을 보다 발견했습니다. 비스듬한 직선이 막대 뒤로 지나가면, 반대편으로 나온 선이 원래 선의 연장선과 어긋나 보입니다.</p>
        <p>선과 막대 가장자리가 만드는 예각을 과대평가한다는 설명이 많이 쓰이지만 완전히 정리되지는 않았습니다. 이 실험의 오차 = 정답 위치에서 위아래로 벗어난 거리 ÷ 막대 폭입니다.</p>`
    };

    const saved = window.WonderLab?.load?.().illusions || {};
    const bestStore = { ...(saved.benches || {}) };
    if (saved.best && typeof saved.best.pct === 'number') {
      bestStore.ml = bestStore.ml == null ? saved.best.pct : Math.min(bestStore.ml, saved.best.pct);
    }
    const session = { ml: [], ebb: [], ponzo: [], checker: [], pogg: [] };
    const history = [];
    let testId = 'ml';
    let trial = null;
    let revealed = false;

    const T = () => TESTS[testId];
    const value = () => Number(slider.value);

    function draw() {
      ctx.fillStyle = sheet();
      ctx.fillRect(0, 0, w, h);
      if (trial) T().draw(trial, value(), revealed);
    }
    benchRedraw = draw;

    function newTrial() {
      const test = T();
      trial = test.make();
      revealed = false;
      slider.min = String(test.min);
      slider.max = String(test.max);
      slider.step = String(test.step);
      slider.value = String(trial.start);
      sliderLabel.textContent = test.label;
      sliderVal.textContent = test.fmt(value());
      titleEl.textContent = test.title;
      taskEl.textContent = test.task;
      readout.textContent = '같아 보일 때 정답 확인';
      checkBtn.disabled = false;
      checkBtn.classList.add('btn--primary');
      nextBtn.classList.remove('btn--primary');
      canvasEl.setAttribute('aria-label', `${test.title} 도판. ${test.task}`);
      whyBody.innerHTML = BENCH_WHY[testId];
      draw();
    }

    function nudge(dir) {
      const test = T();
      slider.value = String(clamp(value() + dir * test.step, test.min, test.max));
      onSlide();
    }
    function onSlide() {
      sliderVal.textContent = T().fmt(value());
      if (revealed) {
        revealed = false;
        readout.textContent = '조절 중 (새 문제를 눌러 다시 재세요)';
      }
      draw();
    }
    slider.addEventListener('input', onSlide);

    // − / + : tap for one step, hold to repeat
    [[minusBtn, -1], [plusBtn, 1]].forEach(([btn, dir]) => {
      let hold = 0;
      let rep = 0;
      const stop = () => { clearTimeout(hold); clearInterval(rep); };
      btn.addEventListener('pointerdown', (e) => {
        if (e.button !== 0) return;
        nudge(dir);
        hold = setTimeout(() => { rep = setInterval(() => nudge(dir), 55); }, 380);
      });
      ['pointerup', 'pointerleave', 'pointercancel'].forEach((ev) => btn.addEventListener(ev, stop));
      btn.addEventListener('click', (e) => { if (e.detail === 0) nudge(dir); }); // keyboard
      btn.addEventListener('contextmenu', (e) => e.preventDefault());
    });

    function renderProfile() {
      profileEl.innerHTML = '';
      const avgs = [];
      Object.keys(TESTS).forEach((id) => {
        const list = session[id];
        const avg = list.length ? list.reduce((s, v) => s + Math.abs(v), 0) / list.length : null;
        if (avg != null) avgs.push(avg);
        const best = bestStore[id];
        const li = document.createElement('li');
        li.className = `profile__row${id === testId ? ' is-current' : ''}`;
        const width = avg == null ? 0 : Math.max(2, Math.min(100, (avg / 30) * 100));
        li.innerHTML = `
          <span class="profile__name">${TESTS[id].name}</span>
          <span class="profile__meter" aria-hidden="true"><span class="profile__fill" style="width:${width}%"></span></span>
          <span class="profile__val num">${avg == null ? '—' : `${avg.toFixed(1)}%`}</span>
          <span class="profile__sub">${list.length ? `${list.length}회 평균` : '아직 안 잼'}${best != null ? ` · 최고 ${best}%` : ''}</span>`;
        li.setAttribute('aria-label', `${TESTS[id].name}: ${avg == null ? '측정 전' : `이번 평균 오차 ${avg.toFixed(1)}%, ${list.length}회`}${best != null ? `, 최고 기록 ${best}%` : ''}`);
        profileEl.appendChild(li);
      });
      if (avgs.length) {
        overallEl.textContent = `평균 ${(avgs.reduce((s, v) => s + v, 0) / avgs.length).toFixed(1)}%`;
        shareBtn.disabled = false;
      } else {
        overallEl.textContent = '측정 전';
      }
    }

    function renderHistory() {
      historyEl.innerHTML = '';
      history.slice(0, 8).forEach((row) => {
        const tr = document.createElement('tr');
        tr.innerHTML = `<td>${row.name}</td><td class="num">${row.a}</td><td class="num">${row.b}</td><td class="num">${signed(row.pct)}%</td>`;
        historyEl.appendChild(tr);
      });
    }

    function verdict(abs) {
      if (abs < 2) return '거의 완벽해요';
      if (abs < 6) return '살짝 속았어요';
      if (abs < 15) return '제대로 속았어요';
      return '완전히 속았어요';
    }

    checkBtn.addEventListener('click', () => {
      if (!trial || revealed) return;
      const test = T();
      const v = value();
      const pct = test.pct(trial, v);
      const abs = round1(Math.abs(pct));
      revealed = true;
      checkBtn.disabled = true;
      checkBtn.classList.remove('btn--primary');
      nextBtn.classList.add('btn--primary');
      readout.textContent = `오차 ${signed(pct)}% · ${verdict(abs)}`;
      const [a, b] = test.cells(trial, v);
      history.unshift({ name: test.name, a, b, pct });
      session[testId].push(pct);

      const prevBest = bestStore[testId];
      const isNewBest = prevBest == null || abs < prevBest;
      if (isNewBest) bestStore[testId] = abs;
      if (testId === 'ml') {
        window.WonderLab?.record({ pct: abs }, (best, cur) => cur.pct < best.pct);
      }
      window.WonderLab?.record({ benches: { ...bestStore } });
      if (isNewBest && prevBest != null) window.WonderLab?.toast(`${test.name} 최고 기록 경신: ${abs}%`);

      renderHistory();
      renderProfile();
      draw();
      nextBtn.focus({ preventScroll: true });
    });

    nextBtn.addEventListener('click', newTrial);

    tabs.forEach((tab) => {
      tab.addEventListener('click', () => {
        testId = tab.dataset.bench;
        tabs.forEach((t) => {
          t.setAttribute('aria-selected', String(t === tab));
          t.tabIndex = t === tab ? 0 : -1;
        });
        newTrial();
        renderProfile();
      });
      tab.addEventListener('keydown', (e) => {
        const i = tabs.indexOf(tab);
        let j = -1;
        if (e.key === 'ArrowRight') j = (i + 1) % tabs.length;
        if (e.key === 'ArrowLeft') j = (i - 1 + tabs.length) % tabs.length;
        if (j >= 0) {
          e.preventDefault();
          tabs[j].focus();
          tabs[j].click();
        }
      });
    });
    tabs.forEach((t, i) => { t.tabIndex = i === 0 ? 0 : -1; });

    shareBtn.addEventListener('click', () => {
      const parts = Object.keys(TESTS)
        .filter((id) => session[id].length)
        .map((id) => {
          const list = session[id];
          const avg = list.reduce((s, v) => s + Math.abs(v), 0) / list.length;
          return `${TESTS[id].name} ${avg.toFixed(1)}%`;
        });
      const text = `[착시 연감] 내 눈의 착시 강도 (0%가 완벽)\n${parts.join(' · ')}\n당신의 눈은 몇 % 틀릴까?`;
      const url = new URL('./', window.location.href).href;
      window.WonderLab?.share({ title: '착시 연감: 당신의 눈은 얼마나 틀릴까', text, url });
    });

    newTrial();
    renderProfile();
  }

  /* ===========================================================
   * MASTER ANIMATION LOOP (visible canvases only)
   * ========================================================= */
  let lastTs = 0;
  function masterTick(ts) {
    if (!lastTs) lastTs = ts;
    const dt = Math.min(ts - lastTs, 50);
    lastTs = ts;
    for (const item of animLoop) {
      const forced = item.force && item.force();
      if ((globalPaused && !forced) || document.hidden) continue;
      if (visibleSet.has(item.el) || (modal.open && modal.contains(item.el)) || forced) item.fn(dt);
    }
    requestAnimationFrame(masterTick);
  }
  requestAnimationFrame(masterTick);
})();
