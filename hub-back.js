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
  /* names:start (tools/names.mjs가 생성) */
  const NAMES = {
    'illusions': "착시 연감",
    'spend-100t': "100조 원 탕진기",
    'deep-sea': "심해 잠수 스크롤",
    'cosmic-zoom': "우주 스케일 무한 줌",
    'while-here': "당신이 이 페이지를 연 동안",
    'worst-ui': "지옥의 회원가입",
    'perfect-circle': "완벽한 원 그리기",
    'asteroid': "소행성 충돌 시뮬레이터",
    'life-weeks': "내 인생을 점으로 보면",
    'alchemy': "한국판 무한 연금술",
    'password-crack': "비밀번호 해킹 측정기",
    'gravity-tunnel': "지구 반대편 중력 터널",
    'sand-alchemy': "어항 속 연금술",
    'bounce-synth': "빗물받이",
    'audio-illusions': "소리 미술관",
    'chaos-pendulum': "같은 진자 300개",
    'human-benchmark': "체력장",
    'boids-flock': "가창오리 군무",
    'fluid-ink': "물결통",
    'monty-hall': "몬티 홀 확률 역설",
    'gravity-sandbox': "중력 항해도",
    'game-of-life': "생명 게임 관찰실",
    'mandelbrot': "끝없는 해안선",
    'pathfinder': "겨울 산 길찾기",
    'drum-machine': "리듬박스 16",
    'spirograph': "스파이로그래프 책상",
    'typing-rain': "비 오는 날의 타자기",
    'fireworks': "한강 불꽃 연출",
    'kalimba': "나무 칼림바",
    'lights-out': "불 끄는 아파트",
    'pixel-art': "픽셀 공작실",
    'cloth-sim': "옥상 빨래",
    'solar-system': "태양계 실시간 오러리",
    'memory-matrix': "반딧불이 연못",
    'brick-breaker': "색종이 벽돌깨기",
    'voronoi-art': "햇빛이 그리는 창",
    'wave-lab': "푸리에 파형 실험대",
    'weather-globe': "마을이 든 스노우볼",
    'color-blind': "다른 색 하나",
    'snake-neon': "막차 스네이크",
    'l-system': "먹으로 키우는 나무",
    'magnet-field': "쇳가루 종이",
    'constellations': "서울 밤하늘",
    'cipher-lab': "비밀 암호 해독기",
    '2048-neon': "도자기 2048",
    'kaleidoscope': "만화경 통",
    'domino-chain': "도미노 책상",
    'moon-phase': "달과 바다",
    'pitch-trainer': "청음 연습실",
    'rhythm-tap': "네 줄 리듬",
    'newton-cradle': "책상 위 뉴턴의 요람",
    'bubble-lab': "마당 비눗방울",
    'laser-mirrors': "광학 실험대",
    'pendulum-wave': "진자 파도",
    'pool-physics': "파란 당구대",
    'tornado-sim': "토네이도 몰기",
    'volcano-sim': "화산 단면도",
    'wind-tunnel': "소용돌이 풍동",
    'spring-mesh': "접시 위 푸딩",
    'ragdoll-play': "나무 인형 극장",
    'black-hole': "블랙홀 곁의 빛",
    'galaxy-collide': "은하 던지기",
    'quake-waves': "진앙을 찾아서",
    'aurora-wind': "오늘 밤 오로라",
    'lightning-lab': "번개와 천둥 사이",
    'mars-terraform': "화성에 물 한 컵",
    'coral-reef': "살아 있는 산호초",
    'sundial-3d': "앙부일구",
    'cloud-maker': "뭉게구름 공작소",
    'pangaea-drift': "판게아에서 지금까지",
    'hanoi-tower': "떡집 하노이의 탑",
    'minesweeper': "꽃게 갯벌",
    'sudoku-mini': "조각보 스도쿠",
    'n-back': "약방 서랍",
    'logic-gates': "스위치와 전구",
    'monte-carlo': "곡식으로 재는 파이",
    'one-line': "첫눈 제설차",
    'peripheral-test': "눈가의 불빛",
    'dynamic-vision': "지나가는 기차",
    'stroop-rush': "잉크와 활자",
    'tetris-neon': "모시 조각보",
    'flappy-cyber': "낙서장 비행",
    'space-invaders': "여름밤 개구리",
    'pong-ai': "동네 탁구장",
    'whack-mole': "두더지네 텃밭",
    'tictactoe-ai': "과자 틱택토",
    'maze-runner': "아침 정원 미로",
    'dino-jump': "백구 달린다",
    'hangman-dev': "고무 오리와 개발 낱말",
    'spin-wheel': "공정한 돌림판",
    'theremin-lab': "손대지 않는 악기, 테레민",
    'lofi-mixer': "비 오는 밤의 방",
    'piano-roll': "자동피아노 두루마리",
    'chladni-art': "클라드니 모래 무늬",
    'wireframe-3d': "철사로 엮은 도형",
    'neon-sign': "골목 네온 공방",
    'zen-garden': "모래 정원",
    'ascii-art': "타자기로 그리는 그림",
    'raycast-3d': "밤의 고택",
    'pixel-flip': "종이 플립북"
  };
  /* names:end */
  const slug = SLUGS.find((s) => window.location.pathname.includes(`/${s}`)) || null;
  const KEY = 'wonderlab:v1';
  const SELF = document.currentScript?.src;

  /* ---------- storage ---------- */
  // 쿠키를 막아 저장소를 못 쓰는 브라우저: 창을 닫을 때까지만 기억하는 대체 저장소로 실험이 멈추지 않게 한다
  for (const k of ['localStorage', 'sessionStorage']) {
    let ok = false; try { ok = !!window[k]; } catch { /* 막힘 */ }
    if (ok) continue;
    const m = new Map();
    const mem = { getItem: (i) => (m.has(String(i)) ? m.get(String(i)) : null), setItem: (i, v) => { m.set(String(i), String(v)); }, removeItem: (i) => { m.delete(String(i)); }, clear: () => m.clear(), key: (i) => [...m.keys()][i] ?? null, get length() { return m.size; } };
    try { Object.defineProperty(window, k, { value: mem, configurable: true }); } catch { /* 바꿀 수 없음 */ }
  }
  function load() {
    try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; }
  }
  function save(data) {
    try { localStorage.setItem(KEY, JSON.stringify(data)); } catch { /* private mode */ }
  }
  let first = false; // 이 실험을 처음 여는 사람
  function touchVisit() {
    if (!slug) return;
    const data = load();
    const entry = data[slug] || {};
    first = !entry.visits;
    entry.visits = (entry.visits || 0) + 1;
    entry.lastAt = Date.now();
    data[slug] = entry;
    save(data);
  }

  /* ---------- 아이콘: 기기마다 다르게 보이는 이모지 대신 같은 굵기의 선 그림 ---------- */
  const ICON = {
    back: '<path d="M19 12H5m6-6-6 6 6 6"/>', next: '<path d="M5 12h14m-6-6 6 6-6 6"/>',
    dice: '<rect x="4" y="4" width="16" height="16" rx="4"/><path d="M9 9h.01M15 15h.01M15 9h.01M9 15h.01" stroke-width="2.6"/>',
    star: '<path d="m12 3.6 2.6 5.3 5.8.8-4.2 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.2-4.1 5.8-.8z"/>',
    share: '<path d="M12 15V4m-4 3.6L12 3.6l4 4M7 11H6a2 2 0 0 0-2 2v5.4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V13a2 2 0 0 0-2-2h-1"/>',
    tune: '<path d="M4 8h9m6 0h1M4 16h1m6 0h9"/><circle cx="16" cy="8" r="2.6"/><circle cx="8" cy="16" r="2.6"/>',
    menu: '<path d="M4 7h16M4 12h16M4 17h10"/>', close: '<path d="m6 6 12 12M18 6 6 18"/>', check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>'
  };
  const icon = (k) => `<svg class="wl-i" viewBox="0 0 24 24" aria-hidden="true">${ICON[k]}</svg>`;

  /* ---------- styles ---------- */
  const css = `
  html{-webkit-text-size-adjust:100%;text-size-adjust:100%}
  body{word-break:keep-all;overflow-wrap:break-word}
  canvas{-webkit-touch-callout:none;-webkit-user-select:none;user-select:none}
  @media (pointer:coarse){select,textarea,input:not([type=range]):not([type=checkbox]):not([type=radio]):not([type=button]){font-size:max(16px,1em)!important}}
  .wl-i{width:20px;height:20px;flex:none;display:block;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
  .wl-dock{position:fixed;left:14px;bottom:calc(14px + env(safe-area-inset-bottom,0px));z-index:9999;
    display:inline-flex;align-items:center;padding:0 4px;border-radius:999px;background:rgba(22,21,20,.84);color:#fffdf9;
    -webkit-backdrop-filter:blur(14px) saturate(1.3);backdrop-filter:blur(14px) saturate(1.3);
    box-shadow:inset 0 0 0 1px rgba(255,253,249,.14),0 1px 2px rgba(0,0,0,.24),0 8px 22px rgba(0,0,0,.24);transition:transform .25s ease,opacity .25s ease}
  .wl-dock.is-hidden{transform:translateY(calc(100% + 24px));opacity:0;pointer-events:none}
  .wl-dock.is-top.is-hidden{transform:translateY(calc(-100% - 24px))}
  .wl-back{position:relative;display:inline-flex;align-items:center;justify-content:center;gap:5px;min-height:46px;padding:0 12px;border:0;border-radius:999px;background:none;color:inherit;
    font:700 14px/1 "Pretendard","Noto Sans KR",system-ui,sans-serif;text-decoration:none;white-space:nowrap;cursor:pointer;-webkit-tap-highlight-color:transparent}
  .wl-back::before{content:"";position:absolute;inset:4px 1px;border-radius:999px;background:currentColor;opacity:0;transition:opacity .16s ease}
  @media (hover:hover){.wl-back:hover::before{opacity:.13}}
  .wl-back:active::before{opacity:.22}
  .wl-back:focus-visible{outline:2px solid #fffdf9;outline-offset:-5px}
  .wl-back .wl-i{transition:translate .18s ease,rotate .3s ease,scale .18s ease}
  @media (hover:hover){.wl-back--home:hover .wl-i{translate:-2px 0}.wl-back--next:hover .wl-i{translate:2px 0}.wl-back--rand:hover .wl-i{rotate:90deg}}
  .wl-back--icon{width:40px;padding:0}.wl-back--icon>span{display:none}
  /* 폰: 아래 메뉴는 셋만 남기고, 나머지는 메뉴를 열면 나온다. 오른쪽에는 접어 둔 조작을 펴는 단추 */
  .wl-tune{left:auto;right:14px;display:none}.wl-tune .wl-back{padding:0 15px 0 12px}
  @media (max-width:760px) and (orientation:portrait){.wl-tune{display:inline-flex}}
  .wl-drawer__acts{display:grid;grid-template-columns:repeat(3,1fr);gap:6px}.wl-drawer__acts:empty{display:none}
  .wl-drawer__acts .wl-back{width:auto;min-height:46px;border-radius:12px;background:#f4f1ea;color:#141413;font-size:13px}.wl-drawer__acts .wl-back>span{display:inline}.wl-drawer__acts .wl-back::before{display:none}
  .wl-drawer__acts .wl-back--fav.is-on{color:#8a5a00}.wl-drawer__acts .wl-back:focus-visible{outline-color:#1b4dff}
  .wl-intro{position:fixed;left:0;right:0;bottom:0;z-index:10000;box-sizing:border-box;display:grid;gap:8px;padding:24px 22px calc(20px + env(safe-area-inset-bottom,0px));border-radius:26px 26px 0 0;background:#fffdf9;color:#141413;box-shadow:0 -14px 44px rgba(0,0,0,.34);text-align:left;font:500 16px/1.55 "Pretendard","Noto Sans KR",system-ui,sans-serif;animation:wl-up .42s cubic-bezier(.2,.8,.3,1) .15s backwards}
  .wl-intro[hidden]{display:none}
  .wl-intro b{font-weight:900;font-size:24px;line-height:1.28;letter-spacing:-.035em;text-wrap:balance}.wl-intro span{color:#4b4a46;text-wrap:pretty}
  .wl-intro button{all:unset;box-sizing:border-box;margin-top:10px;min-height:54px;border-radius:16px;background:#141413;color:#fffdf9;font-weight:800;font-size:17px;text-align:center;cursor:pointer;-webkit-tap-highlight-color:transparent}.wl-intro button:active{scale:.98}.wl-intro button:focus-visible{outline:3px solid #1b4dff;outline-offset:2px}
  .wl-intro.is-off{translate:0 105%;transition:translate .26s ease-in}
  .wl-back--home+.wl-back--next{margin:0 5px 0 -4px}
  .wl-back--home+.wl-back--next::after{content:"";position:absolute;right:-3px;top:14px;bottom:14px;width:1px;background:rgba(255,253,249,.2)}
  .wl-back--fav.is-on{color:#ffc94d}.wl-back--fav.is-on .wl-i{fill:currentColor;animation:wl-pop .36s cubic-bezier(.3,1.7,.5,1)}
  @keyframes wl-pop{from{scale:.55}}
  @media (max-width:360px){.wl-dock:not(.wl-tune){left:8px}.wl-tune{right:8px}.wl-tune .wl-back{padding:0 11px 0 9px}.wl-back{padding:0 9px}.wl-back--icon{width:38px;padding:0}}
  @media (max-height:500px) and (orientation:landscape){.wl-back:not(.wl-back--icon){padding:0 14px}.wl-back>span,.wl-back--rand,.wl-back--fav{display:none}}
  .wl-note{position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);z-index:10000;box-sizing:border-box;width:min(340px,calc(100vw - 32px));padding:18px;border-radius:16px;background:#fffdf9;color:#141413;border:1px solid #c2baa8;box-shadow:0 20px 50px rgba(0,0,0,.4);font:500 15px/1.55 "Pretendard","Noto Sans KR",system-ui,sans-serif;text-align:left}
  .wl-note b{display:block;margin-bottom:4px;font-size:17px;line-height:1.35}
  .wl-note div{display:flex;gap:8px;margin-top:14px}
  .wl-note button{flex:1;min-height:44px;padding:0 10px;border-radius:999px;border:1px solid #141413;background:none;color:#141413;font:700 14px/1.2 "Pretendard","Noto Sans KR",system-ui,sans-serif;cursor:pointer}
  .wl-note button:first-child{background:#141413;color:#fffdf9}
  .wl-note button:focus-visible{outline:2px solid #1b4dff;outline-offset:2px}
  .wl-drawer-bg{position:fixed;inset:0;z-index:10001;background:rgba(20,20,19,.5);display:none;align-items:flex-end;justify-content:center;padding:14px}
  .wl-drawer-bg.is-open{display:flex;animation:wl-fade .18s ease}
  .wl-drawer-bg.is-open .wl-drawer{animation:wl-up .28s cubic-bezier(.2,.8,.3,1)}
  @keyframes wl-fade{from{opacity:0}}@keyframes wl-up{from{translate:0 36px;opacity:0}}
  .wl-drawer{box-sizing:border-box;width:min(560px,100%);max-height:min(78dvh,720px);background:#fffdf9;color:#141413;border:1px solid #c2baa8;border-radius:20px;padding:16px;display:flex;flex-direction:column;gap:12px;box-shadow:0 24px 60px rgba(20,20,19,.35);font-family:"Pretendard","Noto Sans KR",system-ui,sans-serif;text-align:left}
  .wl-drawer *{box-sizing:border-box}
  .wl-drawer__head{display:flex;justify-content:space-between;align-items:center;gap:12px}
  .wl-drawer__title{font-weight:800;font-size:17px}
  .wl-drawer__close{background:none;color:#141413;border:1px solid #c2baa8;border-radius:999px;width:44px;height:44px;cursor:pointer;display:grid;place-items:center;padding:0;flex:none}
  .wl-drawer__search{width:100%;min-height:46px;padding:0 14px;border-radius:12px;border:1px solid #c2baa8;background:#f4f1ea;color:#141413;font:500 16px "Pretendard","Noto Sans KR",sans-serif}
  .wl-drawer__search::placeholder{color:#6b675f;opacity:1}
  .wl-drawer__list{overflow-y:auto;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));align-content:start;gap:6px;min-height:min(300px,40dvh);overscroll-behavior:contain}
  .wl-drawer__item{display:grid;grid-template-columns:52px minmax(0,1fr) auto;align-items:center;gap:10px;min-height:52px;padding:6px 10px 6px 6px;border-radius:12px;color:#141413;background:#f4f1ea;text-decoration:none;font-size:14px;line-height:1.3;font-weight:600;transition:background .16s ease}
  .wl-drawer__item img{display:block;width:52px;height:40px;object-fit:cover;border-radius:7px;background:#ddd6c8;transition:scale .2s ease}
  @media (hover:hover){.wl-drawer__item:not(.is-cur):hover{background:#e9e3d5}.wl-drawer__item:hover img{scale:1.06}}
  .wl-drawer__item.is-cur{background:#141413;color:#fffdf9}
  .wl-drawer__item:focus-visible,.wl-drawer__close:focus-visible,.wl-drawer__search:focus-visible{outline:2px solid #1b4dff;outline-offset:1px}
  .wl-drawer__no{display:block;font:600 12px/1.2 "IBM Plex Mono",monospace;opacity:.7}
  .wl-drawer__mark{opacity:.6}.wl-drawer__mark .wl-i{width:16px;height:16px}.wl-drawer__mark.is-fav{opacity:1;color:#b97900}.wl-drawer__mark.is-fav .wl-i{fill:currentColor}.is-cur .wl-drawer__mark.is-fav{color:#ffc94d}
  .wl-drawer__none{grid-column:1/-1;padding:24px 8px;text-align:center;font-size:14px;color:#4b4a46}
  .wl-drawer__tabs{display:flex;gap:4px;min-width:0}
  .wl-drawer__tab{min-height:44px;padding:0 12px;border:0;border-radius:999px;background:none;color:#4b4a46;font:700 15px/1.2 "Pretendard","Noto Sans KR",system-ui,sans-serif;cursor:pointer;white-space:nowrap}
  .wl-drawer__tab[aria-selected=true]{background:#141413;color:#fffdf9}
  .wl-drawer__tab:focus-visible{outline:2px solid #1b4dff;outline-offset:1px}
  .wl-drawer [hidden]{display:none!important}
  .wl-drawer .wl-story{all:unset;display:block;box-sizing:border-box;overflow-y:auto;overscroll-behavior:contain;min-height:0;padding:2px 6px 6px;font:400 16px/1.7 "Pretendard","Noto Sans KR",system-ui,sans-serif;color:#141413;word-break:keep-all;user-select:text;-webkit-user-select:text;touch-action:pan-y}
  .wl-drawer .wl-story :is(h2,p,ul,li){all:unset;display:block}
  .wl-drawer .wl-story .wl-story__kind{font-weight:800;font-size:19px;line-height:1.4;margin-bottom:6px}
  .wl-drawer .wl-story h2{font-weight:800;font-size:15px;line-height:1.4;margin:16px 0 3px}
  .wl-drawer .wl-story ul{display:flex;flex-wrap:wrap;gap:6px;margin-top:6px}
  .wl-drawer .wl-story a{all:unset;box-sizing:border-box;display:inline-flex;align-items:center;min-height:44px;padding:0 14px;border-radius:999px;border:1px solid #c2baa8;background:#f4f1ea;color:#141413;font-weight:700;font-size:14px;line-height:1.3;cursor:pointer}
  .wl-drawer .wl-story a:hover{border-color:#141413}
  .wl-drawer .wl-story:focus-visible,.wl-drawer .wl-story a:focus-visible{outline:2px solid #1b4dff;outline-offset:1px}
  @media (max-width:480px){.wl-drawer__no{display:none}.wl-drawer__item{gap:8px;padding-right:8px}}
  @media (max-width:360px){.wl-drawer__tab{padding:0 9px;font-size:14px}}
  @media (max-width:340px){.wl-drawer__list{grid-template-columns:1fr}}
  .wl-toast{position:fixed;left:50%;bottom:calc(76px + env(safe-area-inset-bottom,0px));z-index:10002;width:max-content;box-sizing:border-box;
    transform:translate(-50%,16px);opacity:0;max-width:min(92vw,420px);padding:12px 16px;border-radius:12px;
    background:#11141c;color:#f4f6fb;border:1px solid rgba(255,255,255,.18);
    font:600 14px/1.45 "Noto Sans KR",system-ui,sans-serif;text-align:center;
    box-shadow:0 12px 32px rgba(0,0,0,.4);transition:transform .25s ease,opacity .25s ease;pointer-events:none}
  .wl-toast.is-on{transform:translate(-50%,0);opacity:1}
  @media (prefers-reduced-motion: reduce){.wl-dock,.wl-toast{transition:none}.wl-drawer-bg,.wl-drawer,.wl-i{animation:none!important;transition:none!important}}
  `;
  const style = document.createElement('style');
  style.textContent = css;
  document.head.appendChild(style);

  /* ---------- back & next dock ---------- */
  function mountBack() {
    const dock = document.createElement('div');
    dock.className = 'wl-dock';

    const link = document.createElement('a');
    link.className = 'wl-back wl-back--home';
    link.href = '../';
    link.innerHTML = icon('back') + '<span>실험실</span>';
    link.setAttribute('aria-label', '이상한 실험실 전체 목록으로 돌아가기');
    dock.appendChild(link);
    // 홈이 방금 본 카드 자리로 돌아가게 알려 준다
    if (slug) link.addEventListener('click', () => { try { sessionStorage.setItem('wl-from', slug); } catch { /* 저장이 막힌 브라우저 */ } });

    if (slug) {
      const nextSlug = SLUGS[(SLUGS.indexOf(slug) + 1) % SLUGS.length];
      const next = document.createElement('a');
      next.className = 'wl-back wl-back--next';
      next.href = `../${nextSlug}/`;
      next.innerHTML = '<span>다음</span>' + icon('next');
      next.title = `다음 실험: ${NAMES[nextSlug]}`;
      next.setAttribute('aria-label', `다음 실험으로 이동: ${NAMES[nextSlug]}`);
      dock.appendChild(next);

      const rand = document.createElement('button');
      rand.type = 'button';
      rand.className = 'wl-back wl-back--icon wl-back--rand';
      rand.innerHTML = icon('dice') + '<span>아무거나</span>';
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
      fav.innerHTML = icon('star') + '<span>즐겨찾기</span>';
      fav.title = '즐겨찾기';
      fav.setAttribute('aria-label', '즐겨찾기');
      fav.setAttribute('aria-pressed', String(isFav));
      fav.onclick = () => {
        isFav = !isFav;
        record({ fav: isFav });
        fav.classList.toggle('is-on', isFav);
        fav.setAttribute('aria-pressed', String(isFav));
        toast(isFav ? '즐겨찾기에 넣었어요.' : '즐겨찾기에서 뺐어요.', 1600);
      };
      dock.appendChild(fav);

      const sh = document.createElement('button');
      sh.type = 'button';
      sh.className = 'wl-back wl-back--icon';
      sh.innerHTML = icon('share') + '<span>공유</span>';
      sh.title = '공유하기';
      sh.setAttribute('aria-label', '이 실험 공유하기');
      sh.onclick = () => {
        const best = window.WonderRecord?.(slug, load()[slug]);
        share({ title: NAMES[slug], text: best ? `${NAMES[slug]} · 내 기록: ${best}` : `${NAMES[slug]} · 이상한 실험실` });
      };
      dock.appendChild(sh);

      const menu = document.createElement('button');
      menu.type = 'button';
      menu.className = 'wl-back wl-back--icon';
      menu.innerHTML = icon('menu');
      const tale = document.getElementById('wl-story');
      menu.title = tale ? '다른 실험과 이 실험 이야기' : '다른 실험 찾기';
      menu.setAttribute('aria-label', tale ? '다른 실험 찾기와 이 실험 이야기 열기' : '다른 실험 찾기 열기');
      dock.appendChild(menu);

      // Quick Jump Drawer
      const bg = document.createElement('div');
      bg.className = 'wl-drawer-bg';
      bg.innerHTML = `<div class="wl-drawer" role="dialog" aria-modal="true" aria-label="다른 실험 찾기">
        <div class="wl-drawer__head">
          ${tale ? '<div class="wl-drawer__tabs" role="tablist"><button type="button" class="wl-drawer__tab" role="tab" id="wl-tab-list" aria-controls="wl-list" aria-selected="true">다른 실험</button><button type="button" class="wl-drawer__tab" role="tab" id="wl-tab-story" aria-controls="wl-story" aria-selected="false" tabindex="-1">이 실험 이야기</button></div>' : '<span class="wl-drawer__title">다른 실험 찾기</span>'}
          <button type="button" class="wl-drawer__close" aria-label="닫기">${icon('close')}</button>
        </div>
        <div class="wl-drawer__acts"></div>
        <input class="wl-drawer__search" type="search" placeholder="이름, 초성, 번호" aria-label="실험 이름이나 초성, 번호로 찾기" enterkeyhint="search">
        <div class="wl-drawer__list" id="wl-list"></div>
      </div>`;
      document.body.appendChild(bg);
      // 폰에서는 셋(아무거나·즐겨찾기·공유)을 메뉴 안으로 옮겨 아래 막대를 짧게 한다
      const slim = matchMedia('(max-width: 760px) and (orientation: portrait)'), place = () => { if (slim.matches) bg.querySelector('.wl-drawer__acts').append(rand, fav, sh); else menu.before(rand, fav, sh); };
      place(); slim.addEventListener('change', place);
      mountPhone(slim, dock);
      const listEl = bg.querySelector('.wl-drawer__list');
      const searchEl = bg.querySelector('.wl-drawer__search');
      const closeEl = bg.querySelector('.wl-drawer__close');
      // 이 실험 이야기: 페이지에 적힌 글을 메뉴 안으로 옮겨 온다 (글은 tools/story.json)
      const tabs = [...bg.querySelectorAll('.wl-drawer__tab')];
      const showTab = (story, focus) => {
        if (!tale) return;
        listEl.hidden = searchEl.hidden = story; tale.hidden = !story;
        tabs.forEach((t, i) => { const on = !!i === story; t.setAttribute('aria-selected', String(on)); t.tabIndex = on ? 0 : -1; if (on && focus) t.focus({ preventScroll: true }); });
        if (story) tale.scrollTop = 0; else listEl.querySelector('.is-cur')?.scrollIntoView({ block: 'center' });
      };
      if (tale) {
        tale.setAttribute('role', 'tabpanel'); tale.setAttribute('aria-labelledby', 'wl-tab-story'); tale.tabIndex = 0;
        bg.querySelector('.wl-drawer').append(tale);
        tabs.forEach((t, i) => {
          t.onclick = () => showTab(!!i);
          t.addEventListener('keydown', (e) => { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); showTab(!i, true); } });
        });
      }
      const plain = (t) => t.normalize('NFC').toLowerCase().replace(/\s+/g, '');
      // 초성만 쳐도 찾는다 (ㅂㄹㅎ → 블랙홀)
      const cho = (t) => [...t].map((c) => { const n = c.charCodeAt(0) - 44032; return n >= 0 && n < 11172 ? 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ'[Math.floor(n / 588)] : c; }).join('');
      const renderList = (q = '') => {
        const seen = load();
        const qq = plain(q);
        listEl.replaceChildren();
        SLUGS.forEach((s, idx) => {
          const no = String(idx + 1).padStart(2, '0');
          if (qq && !plain(NAMES[s]).includes(qq) && !(/^[ㄱ-ㅎ]+$/.test(qq) && cho(plain(NAMES[s])).includes(qq)) && !s.includes(qq) && !no.startsWith(qq) && String(idx + 1) !== qq) return;
          const a = document.createElement('a');
          a.className = 'wl-drawer__item' + (s === slug ? ' is-cur' : '');
          a.href = `../${s}/`;
          if (s === slug) a.setAttribute('aria-current', 'page');
          const pic = document.createElement('img'), name = document.createElement('span'), n = document.createElement('span');
          pic.loading = 'lazy'; pic.decoding = 'async'; pic.alt = ''; pic.width = 52; pic.height = 40; pic.src = `../thumb/s/${s}.webp`;
          n.className = 'wl-drawer__no'; n.textContent = no; name.append(n, NAMES[s]);
          a.append(pic, name);
          if (seen[s]?.fav || seen[s]?.visits) {
            const m = document.createElement('span'); m.className = 'wl-drawer__mark' + (seen[s].fav ? ' is-fav' : '');
            m.innerHTML = icon(seen[s].fav ? 'star' : 'check'); m.setAttribute('aria-label', seen[s].fav ? '즐겨찾기' : '해 본 실험'); m.setAttribute('role', 'img'); a.append(m);
          }
          listEl.appendChild(a);
        });
        if (!listEl.children.length) {
          const none = document.createElement('p');
          none.className = 'wl-drawer__none'; none.textContent = '맞는 실험이 없어요.';
          listEl.appendChild(none);
        }
      };
      // 시간이 흐르는 게임은 목록이 열린 동안 멈춘다: 다른 탭에 간 것과 똑같이 알린다
      const TIMED = ['tetris-neon', 'flappy-cyber', 'snake-neon', 'brick-breaker', 'space-invaders', 'whack-mole', 'dino-jump', 'pong-ai', 'rhythm-tap', 'typing-rain', 'color-blind', 'n-back', 'dynamic-vision', 'stroop-rush', 'memory-matrix', 'minesweeper', 'sudoku-mini', 'human-benchmark', 'peripheral-test', 'raycast-3d', 'maze-runner', 'lightning-lab'];
      const hold = (on) => {
        if (!TIMED.includes(slug) || document.visibilityState === 'hidden') return;
        if (on) Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); else if (!delete document.hidden) return;
        document.dispatchEvent(new Event('visibilitychange'));
      };
      const closeDrawer = () => { bg.classList.remove('is-open'); hold(false); menu.focus({ preventScroll: true }); };
      menu.onclick = () => {
        renderList(searchEl.value); bg.classList.add('is-open'); hold(true); showTab(false);
        listEl.querySelector('.is-cur')?.scrollIntoView({ block: 'center' });
        // 휴대폰에서는 키보드가 목록을 가리지 않게 검색칸을 누를 때만 띄운다
        (matchMedia('(pointer: coarse)').matches ? closeEl : searchEl).focus({ preventScroll: true });
      };
      closeEl.onclick = closeDrawer;
      bg.onclick = (e) => { if (e.target === bg) closeDrawer(); };
      searchEl.oninput = () => renderList(searchEl.value);
      // 목록이 열린 동안에는 키 입력이 게임으로 새지 않게 한다
      bg.addEventListener('keyup', (e) => e.stopPropagation());
      bg.addEventListener('keydown', (e) => {
        e.stopPropagation();
        if (e.key === 'Escape') { e.preventDefault(); closeDrawer(); }
        if (e.key !== 'Tab') return;
        const all = [...bg.querySelectorAll('button,input,a,[tabindex="0"]')].filter((el) => el.tabIndex >= 0 && !el.closest('[hidden]')), first = all[0], last = all[all.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      });
    }

    // Keep clear of fixed bars on specific pages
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
        else if (y > lastY + 4 && !document.body.hasAttribute('data-dock-stay')) dock.classList.add('is-hidden');
        lastY = y;
        ticking = false;
      });
    }, { passive: true });
    dock.addEventListener('focusin', () => dock.classList.remove('is-hidden'));
  }

  /* ---------- 폰: 첫 안내와 접어 둔 조작 (내용은 tools/phone.json) ---------- */
  function mountPhone(slim, dock) {
    if (document.getElementById('wl-fold')) {
      const box = document.createElement('div'), b = document.createElement('button');
      box.className = 'wl-dock wl-tune'; b.type = 'button'; b.className = 'wl-back';
      const set = (on, keep) => {
        document.body.classList.toggle('k-more', on); b.innerHTML = icon(on ? 'close' : 'tune') + `<span>${on ? '접기' : '조절'}</span>`;
        b.setAttribute('aria-expanded', String(on)); b.setAttribute('aria-label', on ? '조작 접기' : '조작 더 보기');
        if (keep) { record({ panel: on ? 1 : 0 }); dispatchEvent(new Event('wl-panel')); dispatchEvent(new Event('resize')); }
      };
      set(load()[slug]?.panel === 1); b.onclick = () => set(!document.body.classList.contains('k-more'), true);
      box.append(b); document.body.appendChild(box);
    }
    const intro = document.getElementById('wl-intro'); if (!intro || !first || !slim.matches) return;
    intro.hidden = false;
    // 안내가 떠 있어도 그림은 만질 수 있고, 만지면 안내가 비켜난다
    const shut = (e) => { if (e?.type === 'pointerdown' && intro.contains(e.target)) return; document.removeEventListener('pointerdown', shut, true); intro.classList.add('is-off'); setTimeout(() => { intro.hidden = true; }, 280); };
    document.addEventListener('pointerdown', shut, true); intro.querySelector('button').onclick = shut;
    for (const t of ['pointerdown', 'touchstart', 'mousedown']) intro.addEventListener(t, (e) => e.stopPropagation());
  }

  /* ---------- 단추에 올렸을 때 ----------
   * 밝은 단추는 살짝 어둡게, 어두운 단추는 밝게. 바탕이 투명하면 글자색의 반대로 본다. (kit.css --k-hover) */
  if (matchMedia('(hover: hover)').matches) document.addEventListener('pointerover', (e) => {
    const b = e.target.closest?.('button,select,a.k-btn'); if (!b || b.closest('.wl-dock,.wl-drawer-bg')) return;
    const c = getComputedStyle(b), lum = (v) => { const m = v.match(/[\d.]+/g)?.map(Number); return !m || (m.length > 3 && m[3] < .35) ? null : (m[0] * .3 + m[1] * .59 + m[2] * .11) / 255; };
    const grad = c.backgroundImage.includes('gradient') ? c.backgroundImage.match(/rgba?\([^)]+\)/)?.[0] : null;
    const l = (grad && lum(grad)) ?? lum(c.backgroundColor) ?? 1 - (lum(c.color) ?? 0);
    b.style.setProperty('--k-hover', l > .55 ? '.94' : l > .2 ? '1.12' : '1.35');
  }, { passive: true });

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

  /* ---------- 그림 장치(WebGL) 안내 ---------- */
  // 휴대폰은 메모리가 모자라면 다른 앱을 보는 사이 그림 장치를 끊는다. 까만 화면으로 두지 않고 다시 여는 길을 준다
  const NEEDS_GL = 'aurora-wind black-hole boids-flock bubble-lab cloth-sim cloud-maker coral-reef domino-chain fluid-ink maze-runner mandelbrot newton-cradle pendulum-wave pong-ai pool-physics raycast-3d solar-system spring-mesh sundial-3d tornado-sim voronoi-art weather-globe wind-tunnel wireframe-3d zen-garden'.split(' ');
  let note = null;
  function showNote(title, body, label, act) {
    note?.remove();
    note = document.createElement('div'); note.className = 'wl-note'; note.setAttribute('role', 'alertdialog'); note.setAttribute('aria-label', title);
    const b = document.createElement('b'), row = document.createElement('div'), go = document.createElement('button'), no = document.createElement('button');
    b.textContent = title; go.type = no.type = 'button'; go.textContent = label; no.textContent = '닫기';
    const shut = () => { note?.remove(); note = null; };
    go.onclick = () => { shut(); act(); }; no.onclick = shut; row.append(go, no); note.append(b, body, row);
    for (const t of ['pointerdown', 'touchstart', 'mousedown', 'keydown']) note.addEventListener(t, (e) => e.stopPropagation());
    document.body.appendChild(note);
  }
  document.addEventListener('webglcontextlost', () => showNote('그림이 끊겼어요', '기기가 그래픽을 잠시 껐어요. 다시 열면 처음 화면부터 볼 수 있고, 저장된 기록은 그대로예요.', '다시 열기', () => window.location.reload()), true);
  document.addEventListener('webglcontextrestored', () => { note?.remove(); note = null; }, true);
  function checkGL() {
    if (!NEEDS_GL.includes(slug)) return;
    let gl = null; try { gl = document.createElement('canvas').getContext('webgl2'); } catch { /* 없음 */ }
    if (gl) { gl.getExtension('WEBGL_lose_context')?.loseContext(); return; }
    showNote('이 브라우저에서는 그림이 안 보여요', '이 실험은 3D 그래픽(WebGL 2)이 필요해요. 브라우저 설정에서 하드웨어 가속을 켜거나, 다른 브라우저로 열어 주세요.', '다른 실험 찾기', () => document.querySelector('.wl-dock [aria-label="다른 실험 찾기 열기"]')?.click());
  }

  touchVisit();

  const mount = () => { mountBack(); checkGL(); if (slug && SELF) { const r = document.createElement('script'); r.src = new URL('lib/records.js', SELF).href; r.async = true; document.head.appendChild(r); } };
  if (document.body) mount();
  else document.addEventListener('DOMContentLoaded', mount);
})();
