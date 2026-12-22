/* 이상한 실험실 공통 키트
 * - 전체 목록으로 돌아가기 버튼 (아래로 스크롤하면 숨고, 위로 올리면 다시 보임)
 * - WonderLab.share(): 모바일은 시스템 공유 시트, 데스크톱은 클립보드 복사 + 토스트
 * - WonderLab.toast(), WonderLab.record(): 방문·최고 기록을 이 브라우저에만 저장
 */
(() => {
  const SLUGS = [
    'illusions', 'spend-100t', 'deep-sea', 'cosmic-zoom', 'while-here', 'worst-ui',
    'perfect-circle', 'asteroid', 'life-weeks', 'alchemy', 'password-crack', 'gravity-tunnel',
    'sand-alchemy', 'bounce-synth', 'audio-illusions', 'chaos-pendulum', 'human-benchmark', 'boids-flock',
    'fluid-ink', 'monty-hall', 'gravity-sandbox', 'game-of-life', 'mandelbrot', 'pathfinder',
    'drum-machine', 'spirograph', 'typing-rain', 'fireworks', 'kalimba', 'lights-out',
    'pixel-art', 'cloth-sim', 'solar-system', 'memory-matrix', 'brick-breaker',
    'voronoi-art', 'wave-lab', 'weather-globe', 'color-blind', 'snake-neon',
    'l-system', 'magnet-field', 'constellations', 'cipher-lab', '2048-neon',
    'kaleidoscope', 'domino-chain', 'moon-phase', 'pitch-trainer', 'rhythm-tap',
    'newton-cradle', 'bubble-lab', 'laser-mirrors', 'pendulum-wave', 'pool-physics',
    'tornado-sim', 'volcano-sim', 'wind-tunnel', 'spring-mesh', 'ragdoll-play',
    'black-hole', 'galaxy-collide', 'quake-waves', 'aurora-wind', 'lightning-lab',
    'mars-terraform', 'coral-reef', 'sundial-3d', 'cloud-maker', 'pangaea-drift',
    'hanoi-tower', 'minesweeper', 'sudoku-mini', 'n-back', 'logic-gates',
    'monte-carlo', 'one-line', 'peripheral-test', 'dynamic-vision', 'stroop-rush',
    'tetris-neon', 'flappy-cyber', 'space-invaders', 'pong-ai', 'whack-mole',
    'tictactoe-ai', 'maze-runner', 'dino-jump', 'hangman-dev', 'spin-wheel',
    'theremin-lab', 'lofi-mixer', 'piano-roll', 'chladni-art', 'wireframe-3d',
    'neon-sign', 'zen-garden', 'ascii-art', 'raycast-3d', 'pixel-flip'
  ];
  const slug = SLUGS.find((s) => window.location.pathname.includes(`/${s}`)) || null;
  const KEY = 'wonderlab:v1';

  /* ---------- storage ---------- */
  function load() {
    try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; }
  }
  function save(data) {
    try { localStorage.setItem(KEY, JSON.stringify(data)); } catch { /* private mode */ }
  }
  function touchVisit() {
    if (!slug) return;
    const data = load();
    const entry = data[slug] || {};
    entry.visits = (entry.visits || 0) + 1;
    entry.lastAt = Date.now();
    data[slug] = entry;
    save(data);
  }

  /* ---------- styles ---------- */
  const css = `
  .wl-dock{position:fixed;left:14px;bottom:calc(14px + env(safe-area-inset-bottom,0px));z-index:9999;
    display:inline-flex;align-items:center;gap:6px;transition:transform .25s ease,opacity .25s ease}
  .wl-dock.is-hidden{transform:translateY(calc(100% + 24px));opacity:0;pointer-events:none}
  .wl-dock.is-top.is-hidden{transform:translateY(calc(-100% - 24px))}
  .wl-back{display:inline-flex;align-items:center;gap:6px;min-height:40px;padding:0 13px;border-radius:999px;
    background:rgba(12,16,26,.88);color:#f4f6fb;border:1px solid rgba(255,255,255,.22);
    -webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px);
    font:700 13px/1 "Noto Sans KR",system-ui,sans-serif;text-decoration:none;
    box-shadow:0 6px 20px rgba(0,0,0,.35)}
  .wl-back:focus-visible{outline:2px solid #ff5a36;outline-offset:2px}
  .wl-back--next{background:rgba(255,90,54,.92);border-color:rgba(255,140,110,.5);color:#fff}
  .wl-back--icon{padding:0 11px;cursor:pointer}
  .wl-back--fav.is-on{color:#fbbf24;border-color:rgba(251,191,36,.55);background:rgba(45,35,10,.9)}
  .wl-toast{position:fixed;left:50%;bottom:calc(24px + env(safe-area-inset-bottom,0px));z-index:10000;
    transform:translate(-50%,16px);opacity:0;max-width:min(92vw,420px);padding:12px 16px;border-radius:12px;
    background:#11141c;color:#f4f6fb;border:1px solid rgba(255,255,255,.18);
    font:600 14px/1.45 "Noto Sans KR",system-ui,sans-serif;text-align:center;
    box-shadow:0 12px 32px rgba(0,0,0,.4);transition:transform .25s ease,opacity .25s ease;pointer-events:none}
  .wl-toast.is-on{transform:translate(-50%,0);opacity:1}
  @media (prefers-reduced-motion: reduce){.wl-dock,.wl-toast{transition:none}}
  `;
  const style = document.createElement('style');
  style.textContent = css;
  document.head.appendChild(style);

  /* ---------- back & next dock ---------- */
  function mountBack() {
    const dock = document.createElement('div');
    dock.className = 'wl-dock';

    const link = document.createElement('a');
    link.className = 'wl-back';
    link.href = '../';
    link.innerHTML = '<span aria-hidden="true">←</span><span>실험실</span>';
    link.setAttribute('aria-label', '이상한 실험실 전체 목록으로 돌아가기');
    dock.appendChild(link);

    if (slug) {
      const nextSlug = SLUGS[(SLUGS.indexOf(slug) + 1) % SLUGS.length];
      const next = document.createElement('a');
      next.className = 'wl-back wl-back--next';
      next.href = `../${nextSlug}/`;
      next.innerHTML = '<span>다음</span><span aria-hidden="true">→</span>';
      next.setAttribute('aria-label', '다음 실험으로 이동');
      dock.appendChild(next);

      const rand = document.createElement('button');
      rand.type = 'button';
      rand.className = 'wl-back wl-back--icon';
      rand.textContent = '🎲';
      rand.title = '랜덤 실험';
      rand.setAttribute('aria-label', '랜덤 실험으로 이동');
      rand.onclick = () => {
        const pool = SLUGS.filter((s) => s !== slug);
        window.location.href = `../${pool[Math.floor(Math.random() * pool.length)]}/`;
      };
      dock.appendChild(rand);

      const fav = document.createElement('button');
      fav.type = 'button';
      const curData = load();
      let isFav = !!(curData[slug] && curData[slug].fav);
      fav.className = 'wl-back wl-back--icon wl-back--fav' + (isFav ? ' is-on' : '');
      fav.textContent = isFav ? '★' : '☆';
      fav.title = '즐겨찾기';
      fav.setAttribute('aria-label', '즐겨찾기 토글');
      fav.onclick = () => {
        isFav = !isFav;
        record({ fav: isFav });
        fav.classList.toggle('is-on', isFav);
        fav.textContent = isFav ? '★' : '☆';
        toast(isFav ? '★ 즐겨찾기에 추가했어요.' : '즐겨찾기에서 해제했어요.', 1600);
      };
      dock.appendChild(fav);

      const sh = document.createElement('button');
      sh.type = 'button';
      sh.className = 'wl-back wl-back--icon';
      sh.textContent = '↗';
      sh.title = '공유하기';
      sh.setAttribute('aria-label', '이 실험 공유하기');
      sh.onclick = () => share({ title: document.title, text: `${document.title} — 이상한 실험실` });
      dock.appendChild(sh);
    }

    // Keep clear of fixed bars on specific pages
    if (slug === 'spend-100t') {
      dock.style.bottom = 'calc(74px + env(safe-area-inset-bottom, 0px))';
    } else if (slug === 'cosmic-zoom') {
      dock.style.bottom = 'auto';
      dock.style.top = '102px';
      dock.classList.add('is-top');
    }
    document.body.appendChild(dock);

    // Hide while scrolling down (reading), reveal when scrolling up or near the top/bottom
    let lastY = window.scrollY;
    let ticking = false;
    window.addEventListener('scroll', () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => {
        const y = window.scrollY;
        const nearEdge = y < 80 || y + window.innerHeight > document.documentElement.scrollHeight - 40;
        if (nearEdge || y < lastY - 4) dock.classList.remove('is-hidden');
        else if (y > lastY + 4) dock.classList.add('is-hidden');
        lastY = y;
        ticking = false;
      });
    }, { passive: true });
    dock.addEventListener('focusin', () => dock.classList.remove('is-hidden'));
  }

  /* ---------- toast ---------- */
  let toastEl = null;
  let toastTimer = 0;
  function toast(message, ms = 2600) {
    if (!toastEl) {
      toastEl = document.createElement('div');
      toastEl.className = 'wl-toast';
      toastEl.setAttribute('role', 'status');
      toastEl.setAttribute('aria-live', 'polite');
      document.body.appendChild(toastEl);
    }
    toastEl.textContent = message;
    requestAnimationFrame(() => toastEl.classList.add('is-on'));
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('is-on'), ms);
  }

  /* ---------- share ---------- */
  async function copyText(text) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fallback for non-secure contexts / older browsers
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.cssText = 'position:fixed;top:-1000px;opacity:0';
      document.body.appendChild(ta);
      ta.select();
      let ok = false;
      try { ok = document.execCommand('copy'); } catch { ok = false; }
      ta.remove();
      return ok;
    }
  }

  /**
   * Share a result. Uses the native share sheet on touch devices, otherwise copies text + link.
   * Resolves to 'shared' | 'copied' | 'cancelled' | 'failed'.
   */
  async function share({ title = document.title, text = '', url = window.location.href, files } = {}) {
    const isTouch = window.matchMedia('(pointer: coarse)').matches;
    if (navigator.share && isTouch) {
      const payload = { title, text, url };
      if (files && navigator.canShare && navigator.canShare({ files })) payload.files = files;
      try {
        await navigator.share(payload);
        return 'shared';
      } catch (err) {
        if (err && err.name === 'AbortError') return 'cancelled';
      }
    }
    const ok = await copyText(text ? `${text}\n${url}` : url);
    toast(ok ? '결과와 링크를 복사했어요. 붙여넣기로 공유해 보세요.' : '복사하지 못했어요. 주소창 링크를 직접 복사해 주세요.');
    return ok ? 'copied' : 'failed';
  }

  /* ---------- records ---------- */
  /**
   * record(patch, isBetter?) — merge `patch` into this page's saved entry.
   * If isBetter(prevBest, patch) is given, only stores patch as `best` when it returns true.
   */
  function record(patch, isBetter) {
    if (!slug) return null;
    const data = load();
    const entry = data[slug] || {};
    if (isBetter) {
      if (!entry.best || isBetter(entry.best, patch)) entry.best = { ...patch, at: Date.now() };
    } else {
      Object.assign(entry, patch);
    }
    data[slug] = entry;
    save(data);
    return entry;
  }

  window.WonderLab = { slug, share, toast, copyText, record, load, SLUGS };

  touchVisit();
  if (document.body) mountBack();
  else document.addEventListener('DOMContentLoaded', mountBack);
})();
