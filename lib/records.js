/* 저장된 최고 기록을 한 줄 글로 바꾼다. 홈 카드와 실험 안 공유 버튼이 함께 쓴다.
 *   WonderRecord('black-hole', entry) → '별 3개 맞힘' (보여 줄 기록이 없으면 '')
 */
(() => {
  const won = (n) => {
    if (n >= 1e12) return `${(n / 1e12).toFixed(n >= 1e13 ? 0 : 1)}조 원`;
    if (n >= 1e8) return `${Math.round(n / 1e8).toLocaleString('ko-KR')}억 원`;
    return `${Math.round(n).toLocaleString('ko-KR')}원`;
  };
  const dur = (sec) => (sec >= 3600 ? `${(sec / 3600).toFixed(1)}시간` : sec >= 60 ? `${Math.floor(sec / 60)}분 ${sec % 60}초` : `${sec}초`);
  const RECORD = {
    illusions: (b) => `착시 측정 최소 오차 ${b.pct}%`,
    'spend-100t': (b) => `최대 탕진 ${won(b.spent)} · ${b.rank}`,
    'deep-sea': (b) => `최대 수심 ${b.depth.toLocaleString('ko-KR')} m`,
    'cosmic-zoom': (b) => `탐험한 범위 ${b.span}자릿수`,
    'while-here': (b) => `최장 체류 ${dur(b.sec)}`,
    'worst-ui': (b) => `최고 기록 ${b.time} · ${b.grade}`,
    'perfect-circle': (b) => `최고 ${Number(b.score).toFixed(1)}점`,
    asteroid: (b) => `가장 큰 충돌 ${b.mt >= 1 ? Math.round(b.mt).toLocaleString('ko-KR') : b.mt.toPrecision(2)} Mt`,
    alchemy: (b) => `발견 ${b.found} / ${b.total}`,
    'typing-rain': (b) => `최고 ${b.score.toLocaleString('ko-KR')}점`,
    'lights-out': (b) => `${b.wins}판 클리어`,
    'human-benchmark': (b) => (b.rx ? `최고 반응 ${b.rx} ms` : '측정 기록 있음'),
    'memory-matrix': (b) => `최고 레벨 LV ${b.lv}`,
    'brick-breaker': (b) => `최고 점수 ${Number(b.score).toLocaleString('ko-KR')}`,
    'color-blind': (b) => `최고 색감 ${b.score}점`,
    'snake-neon': (b) => `최고 점수 ${b.score}점`,
    '2048-neon': (b) => `최고 ${Number(b.score).toLocaleString('ko-KR')}점 (${b.maxTile})`,
    'constellations': (b) => `최고 연속 ${b.streak}개 찾기`,
    'pitch-trainer': (b) => `최고 연속 ${b.streak}정답`,
    'sand-alchemy': (b) => `도감 ${b.found.length} / 26`,
    'gravity-sandbox': (b) => `항해 ${b.voyages.length} / 5`,
    'cloth-sim': (b) => `할 일 ${b.jobs.length} / 4`,
    'boids-flock': (b) => `최대 ${b.split}무리로 갈라짐`,
    'rhythm-tap': (b) => `최고 ${Number(b.score).toLocaleString('ko-KR')}점 (${b.rank || 'A'})`,
    'stroop-rush': (b) => `가장 빠른 판 ${b.ms}ms`,
    'n-back': (b) => `${b.n}번 전까지`,
    'dynamic-vision': (b) => `${b.trains}대, ${b.sec.toFixed(2)}초`,
    'peripheral-test': (b) => `불빛 ${b.seen}/36`,
    'hangman-dev': (b) => `연달아 ${b.streak}개`,
    'logic-gates': (b) => `과제 ${b.n}/11`,
    'sudoku-mini': (b) => (b.done ? `보자기 ${b.done}장` : ''),
    'minesweeper': (b) => (b.wins ? `갯벌 ${b.wins}판` : ''),
    'hanoi-tower': (b) => (b.done ? `주문 ${b.done}/12, 딱 ${b.exact}` : ''),
    'one-line': (b) => (b.done ? `마을 ${b.done}/18` : ''),
    'laser-mirrors': (b) => (b.done ? `실험 ${b.done}/20` : ''),
    'maze-runner': (b) => (b.done ? `정원 ${b.done}/10` : ''),
    'tictactoe-ai': (b) => (b.done ? `도장 ${b.done}/12` : ''),
    'bubble-lab': (b) => (b.cm ? `가장 큰 방울 ${Math.round(b.cm)}cm · ` : '') + `관찰 ${b.found || 0}/6`,
    'newton-cradle': (b) => `맞혀 보기 ${b.score}/${b.total || 5}`,
    'pendulum-wave': (b) => `순간 잡기 오차 ${Number(b.err).toFixed(2)}초`,
    'spring-mesh': (b) => `박자 찾기 ${b.found}/3`,
    'ragdoll-play': (b) => `자세 다섯 개 ${Number(b.sec).toFixed(1)}초`,
    'pool-physics': (b) => `과제 ${b.done || 0}/6${b.nine ? ` · 나인볼 ${b.nine}타` : ''}`,
    'zen-garden': (b) => `글감 ${b.done}/${b.total || 5}`,
    'quake-waves': (b) => `평균 ${b.km}km 차이`,
    'pangaea-drift': (b) => `판게아 ${b.sec}초`,
    'mars-terraform': (b) => `발견 ${b.found}/5`,
    'sundial-3d': (b) => `평균 ${b.min}분 차이`,
    'wind-tunnel': (b) => `항력 계수 ${b.cd.toFixed(2)}`,
    'monte-carlo': (b) => `눈대중 ${b.pt.toFixed(1)}%p 차이`,
    'chladni-art': (b) => `무늬 ${b.found}/24`,
    'ascii-art': (b) => `가장 긴 그림 ${b.chars.toLocaleString('ko-KR')}자`,
    'neon-sign': (b) => `주문 ${b.jobs}/${b.total}`,
    'piano-roll': (b) => `구멍 ${b.holes}개`,
    'pixel-flip': (b) => `${b.pages}장짜리 책`,
    'lofi-mixer': (b) => `소리 ${b.on}가지 섞음`,
    'theremin-lab': (b) => `노래 ${b.songs}곡 · 오차 ${b.cents}센트`,
    'wireframe-3d': (b) => `그림자 ${b.solved}/${b.total}`,
    'coral-reef': (b) => `관찰 ${b.found}/${b.total}`,
    'black-hole': (b) => (b.stars ? `별 ${b.stars}개 맞힘` : b.found ? `발견 ${b.found}/7` : ''),
    'galaxy-collide': (b) => (b.n ? `모양 ${b.n}/4` : ''),
    'aurora-wind': (b) => (b.n ? `사진 ${b.n}/6` : ''),
    'lightning-lab': (b) => (b.err != null ? `거리 오차 ${b.err}m` : b.rod != null ? `피뢰침 ${b.rod}m` : ''),
    'tornado-sim': (b) => (b.far ? `가장 멀리 ${b.far}m` : b.n ? `움직인 것 ${b.n}/8` : ''),
    'volcano-sim': (b) => (b.n ? `분화 ${b.n}/6` : ''),
    'cloud-maker': (b) => (b.n ? `구름 ${b.n}/6` : ''),
    'tetris-neon': (b) => `최고 ${b.score.toLocaleString('ko-KR')}점`,
    'space-invaders': (b) => `최고 ${b.score.toLocaleString('ko-KR')}점`,
    'dino-jump': (b) => `${Math.round(b.dist).toLocaleString('ko-KR')}m`,
    'flappy-cyber': (b) => `관문 ${b.score}개`,
    'pong-ai': (b) => `${b.rally}번 주고받음`,
    'whack-mole': (b) => `최고 ${b.score.toLocaleString('ko-KR')}점`,
    'raycast-3d': (b) => `${Math.floor(b.sec / 60)}분 ${Math.round(b.sec % 60)}초`
  };

  window.WonderRecord = (slug, entry) => {
    const best = entry?.best || entry?.bests, fmt = RECORD[slug];
    if (!best || !fmt) return '';
    try { const t = fmt(best); return t && !/undefined|NaN|null/.test(t) ? t : ''; } catch { return ''; /* 예전 형식의 기록 */ }
  };
})();
