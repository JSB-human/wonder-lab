(() => {
  'use strict';

  const $ = (id) => document.getElementById(id);
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const rand = (a, b) => a + Math.random() * (b - a);
  const randi = (a, b) => Math.floor(rand(a, b + 1));
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const shuffle = (arr) => {
    const a = [...arr];
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };

  /* =========================================================
   * GAME STATE, HUD, TIMER
   * ======================================================= */
  const STAGE_NAMES = ['슬롯 인증번호', '슬라이더 전화번호', '비밀번호', '시소 볼륨', '로봇 확인', '이중부정 약관', '생년월일', '도망가는 버튼'];
  const N = STAGE_NAMES.length;
  const panels = [...document.querySelectorAll('.stage-panel')];
  const pills = [...document.querySelectorAll('.stage-pill')];
  const introPanel = $('intro-panel');
  const victoryPanel = $('victory-panel');
  const hudStage = $('hud-stage');
  const hudTime = $('hud-time');
  const hudRage = $('hud-rage');
  const srStatus = $('sr-status');

  let started = false;
  let finished = false;
  let startTime = 0;
  let current = -1;
  let rage = 0;
  let stageEnteredAt = 0;
  const stageRage = new Array(N).fill(0);
  const splits = new Array(N).fill(0);
  const completed = new Set();
  const onEnter = {};

  function formatTime(ms) {
    const totalSec = ms / 1000;
    const m = Math.floor(totalSec / 60);
    const s = Math.floor(totalSec % 60);
    const tenths = Math.floor((ms % 1000) / 100);
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${tenths}`;
  }

  function announce(msg) {
    srStatus.textContent = '';
    requestAnimationFrame(() => { srStatus.textContent = msg; });
  }

  function addRage(n = 1) {
    if (!started || finished) return;
    rage += n;
    if (current >= 0) stageRage[current] += n;
    hudRage.textContent = String(rage);
    if (!reduceMotion) {
      hudRage.classList.remove('is-bump');
      void hudRage.offsetWidth;
      hudRage.classList.add('is-bump');
    }
  }

  (function tick() {
    if (started && !finished) hudTime.textContent = formatTime(performance.now() - startTime);
    requestAnimationFrame(tick);
  })();

  function goToStage(idx) {
    const now = performance.now();
    if (current >= 0 && current < N) splits[current] = now - stageEnteredAt;
    current = idx;
    stageEnteredAt = now;
    introPanel.hidden = true;
    victoryPanel.hidden = true;
    panels.forEach((p, i) => { p.hidden = i !== idx; });
    pills.forEach((pill, i) => {
      pill.classList.toggle('is-active', i === idx);
      pill.classList.toggle('is-done', completed.has(i));
      if (i === idx) pill.setAttribute('aria-current', 'step');
      else pill.removeAttribute('aria-current');
    });
    pills[idx]?.scrollIntoView({ block: 'nearest', inline: 'center', behavior: reduceMotion ? 'auto' : 'smooth' });
    hudStage.textContent = `${idx + 1}/${N}`;
    window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' });
    const title = panels[idx].querySelector('.card__title');
    title?.focus({ preventScroll: true });
    announce(`${idx + 1}단계: ${STAGE_NAMES[idx]}`);
    if (onEnter[idx]) onEnter[idx]();
  }

  /** Stage cleared: mark it and move on after a short beat. */
  function complete(idx, msg) {
    if (completed.has(idx) || current !== idx) return;
    completed.add(idx);
    pills[idx]?.classList.add('is-done');
    const taunt = panels[idx].querySelector('.taunt');
    if (taunt) {
      taunt.classList.add('is-ok');
      taunt.textContent = msg;
    }
    panels[idx].classList.add('is-cleared');
    setTimeout(() => {
      if (idx === N - 1) showVictory();
      else goToStage(idx + 1);
    }, idx === N - 1 ? 250 : 900);
  }

  /** Press-and-hold helper: tap = 1 step, hold = repeats and accelerates. Keyboard click = 1 step. */
  function holdRepeat(btn, fn, accel = [[1200, 1], [2600, 5], [Infinity, 25]]) {
    let timer = 0;
    let rep = 0;
    let t0 = 0;
    const stop = () => { clearTimeout(timer); clearInterval(rep); };
    btn.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 || btn.disabled) return;
      btn.setPointerCapture?.(e.pointerId);
      t0 = performance.now();
      fn(1);
      timer = setTimeout(() => {
        rep = setInterval(() => {
          const el = performance.now() - t0;
          const step = accel.find(([t]) => el < t)[1];
          fn(step);
        }, 60);
      }, 380);
    });
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach((ev) => btn.addEventListener(ev, stop));
    btn.addEventListener('click', (e) => { if (e.detail === 0) fn(1); });
    btn.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  /* intro */
  const savedBest = window.WonderLab?.load?.()['worst-ui']?.best;
  if (savedBest && savedBest.time) {
    const ib = $('intro-best');
    ib.hidden = false;
    ib.textContent = `내 최고 기록: ${savedBest.time} · 등급 ${savedBest.grade}${savedBest.v === 2 ? '' : ' (예전 6단계 버전 기록)'}`;
  }
  $('start-btn').addEventListener('click', () => {
    started = true;
    startTime = performance.now();
    goToStage(0);
  });

  /* =========================================================
   * STAGE 1: SLOT MACHINE VERIFICATION CODE
   * ======================================================= */
  {
    const targetEl = $('s1-target');
    const taunt = $('s1-taunt');
    const slowBtn = $('s1-slow');
    const digitsEl = [0, 1, 2, 3].map((i) => $(`slot-d${i}`));
    const btns = [...document.querySelectorAll('[data-slot-btn]')];
    const boxes = [...document.querySelectorAll('.slot-box')];
    const target = [0, 1, 2, 3].map(() => randi(0, 9));
    const vals = [0, 3, 7, 1];
    const stopped = [false, false, false, false];
    let speed = 110;
    targetEl.textContent = target.join(' ');

    let last = 0;
    (function spin(ts) {
      if (current === 0 && !completed.has(0) && ts - last >= speed) {
        last = ts;
        for (let i = 0; i < 4; i++) {
          if (!stopped[i]) {
            vals[i] = (vals[i] + 1) % 10;
            digitsEl[i].textContent = String(vals[i]);
          }
        }
      }
      requestAnimationFrame(spin);
    })(0);

    btns.forEach((btn) => {
      btn.addEventListener('click', () => {
        if (current !== 0 || completed.has(0)) return;
        const i = Number(btn.dataset.slotBtn);
        if (stopped[i]) {
          stopped[i] = false;
          btn.textContent = '멈춤';
          boxes[i].classList.remove('is-match', 'is-miss');
          return;
        }
        stopped[i] = true;
        btn.textContent = '다시';
        if (vals[i] === target[i]) {
          boxes[i].classList.add('is-match');
          taunt.textContent = `${i + 1}번째 숫자 명중!`;
        } else {
          boxes[i].classList.add('is-miss');
          addRage(1);
          taunt.textContent = `아깝네요! ${target[i]}인데 ${vals[i]}에서 멈췄어요. '다시'를 누르세요.`;
        }
        announce(`${i + 1}번째 자리 ${vals[i]}`);
        if (target.every((d, k) => stopped[k] && vals[k] === d)) {
          complete(0, '인증번호 완성! 슬롯 인생 승리.');
        }
      });
    });

    slowBtn.addEventListener('click', () => {
      speed = 240;
      addRage(1);
      slowBtn.disabled = true;
      taunt.textContent = '속도를 낮춰 드렸습니다. 자존심은 조금 낮아졌습니다.';
    });
  }

  /* =========================================================
   * STAGE 2: PHONE NUMBER BY SLIDERS
   * ======================================================= */
  {
    const tA = randi(1000, 9999);
    const tB = randi(0, 9999);
    const pad = (n) => String(n).padStart(4, '0');
    $('s2p-target').textContent = `010-${pad(tA)}-${pad(tB)}`;
    const sA = $('s2p-a');
    const sB = $('s2p-b');
    const nowEl = $('s2p-now');
    const taunt = $('s2p-taunt');
    let a = 0;
    let b = 0;

    const fromB = (x) => Math.round(9999 * (x / 1000) ** 2);
    const toB = (v) => Math.round(1000 * Math.sqrt(v / 9999));

    function render() {
      nowEl.textContent = `010-${pad(a)}-${pad(b)}`;
      nowEl.classList.toggle('is-match', a === tA && b === tB);
      sA.setAttribute('aria-valuetext', pad(a));
      sB.setAttribute('aria-valuetext', pad(b));
    }
    const setA = (v) => { a = clamp(v, 0, 9999); sA.value = String(9999 - a); render(); };
    const setB = (v) => { b = clamp(v, 0, 9999); sB.value = String(toB(b)); render(); };
    setA(randi(0, 9999));
    setB(fromB(randi(0, 1000)));

    sA.addEventListener('input', () => { a = 9999 - Number(sA.value); render(); });
    sB.addEventListener('input', () => { b = fromB(Number(sB.value)); render(); });
    document.querySelectorAll('[data-phone]').forEach((btn) => {
      const which = btn.dataset.phone;
      const dir = Number(btn.dataset.dir);
      holdRepeat(btn, (step) => {
        if (which === 'a') setA(a + dir * step);
        else setB(b + dir * step);
      });
    });

    $('s2p-submit').addEventListener('click', () => {
      if (current !== 1) return;
      if (a === tA && b === tB) {
        complete(1, '번호 확인 완료! 키패드보다 백 배 느렸죠?');
        return;
      }
      addRage(1);
      const hint = (cur, t, name) => (cur === t ? null : `${name}가 ${cur < t ? '더 커야' : '더 작아야'} 해요`);
      taunt.textContent = `번호가 달라요. ${[hint(a, tA, '가운데 네 자리'), hint(b, tB, '끝 네 자리')].filter(Boolean).join(', ')}.`;
    });
  }

  /* =========================================================
   * STAGE 3: ESCALATING (AND CHANGING) PASSWORD RULES
   * ======================================================= */
  {
    const input = $('s2-input');
    const lenEl = $('s2-len');
    const sumEl = $('s2-sum');
    const rulesEl = $('s2-rules');
    const taunt = $('s2-taunt');
    const daysKo = ['일요일', '월요일', '화요일', '수요일', '목요일', '금요일', '토요일'];
    const todayDay = daysKo[new Date().getDay()];
    const yearShort = String(new Date().getFullYear()).slice(-2);
    const foods = ['치킨', '피자', '라면', '떡볶이', '족발', '국밥'];
    const digitSum = (str) => (str.match(/\d/g) || []).reduce((acc, d) => acc + Number(d), 0);
    const specials = (v) => (v.match(/[!@#?]/g) || []).length;
    let changed = false;

    const rules = [
      { id: 1, text: () => '최소 6글자 이상이어야 합니다.', check: (v) => v.length >= 6 },
      { id: 2, text: () => '숫자를 1개 이상 넣으세요.', check: (v) => /\d/.test(v) },
      { id: 3, text: () => '영문 대문자(A~Z)를 1개 이상 넣으세요.', check: (v) => /[A-Z]/.test(v) },
      { id: 4, text: () => '들어 있는 숫자를 한 자리씩 모두 더하면 정확히 25여야 합니다.', check: (v) => digitSum(v) === 25 },
      { id: 5, text: () => `오늘 요일 "${todayDay}"을 넣으세요.`, check: (v) => v.includes(todayDay) },
      { id: 6, text: () => `야식 메뉴 하나를 넣으세요. (${foods.join(', ')} 중 하나)`, check: (v) => foods.some((f) => v.includes(f)) },
      {
        id: 7,
        text: () => (changed ? '특수문자(!, @, #, ?)를 정확히 2개 넣으세요. (방금 바뀐 규칙)' : '특수문자(!, @, #, ?)를 정확히 1개만 넣으세요.'),
        check: (v) => specials(v) === (changed ? 2 : 1)
      },
      { id: 8, text: () => `올해 연도 끝 두 자리 "${yearShort}"${'2459'.includes(yearShort.slice(-1)) ? '를' : '을'} 넣으세요. (숫자 합 25는 계속 지켜야 해요)`, check: (v) => v.includes(yearShort) }
    ];
    let unlocked = 1;
    let lastFailCount = 0;

    function evaluate() {
      const v = input.value;
      const sum = digitSum(v);
      lenEl.textContent = `${v.length}자`;
      sumEl.textContent = `숫자 합: ${sum}`;
      while (unlocked < rules.length && rules.slice(0, unlocked).every((r) => r.check(v))) unlocked += 1;

      const active = rules.slice(0, unlocked);
      const sorted = [...active].sort((x, y) => Number(x.check(v)) - Number(y.check(v)));
      rulesEl.innerHTML = '';
      sorted.forEach((r) => {
        const pass = r.check(v);
        const li = document.createElement('li');
        li.className = `rule-item${pass ? ' is-pass' : ''}${r.id === 7 && changed ? ' is-changed' : ''}`;
        li.innerHTML = `<span class="rule-badge" aria-hidden="true">${pass ? '✓' : '!'}</span><span><span class="visually-hidden">${pass ? '통과' : '미통과'}: </span>규칙 ${r.id}. ${r.text()}</span>`;
        rulesEl.appendChild(li);
      });

      const failing = active.filter((r) => !r.check(v)).length;
      const allPass = unlocked === rules.length && failing === 0;
      if (allPass && !changed) {
        changed = true;
        taunt.classList.remove('is-ok');
        taunt.textContent = '📢 보안팀 공지: 방금 규칙 7이 바뀌었습니다. 불편을 드려 죄송합니다(아님).';
        announce('규칙 7이 바뀌었습니다. 특수문자를 정확히 2개 넣으세요.');
        evaluate();
        return;
      }
      if (allPass && changed) {
        complete(2, '완벽한 지옥의 비밀번호! 이제 잊어버리셔도 됩니다.');
        return;
      }
      if (unlocked >= 4 && sum !== 25 && rules[3].check(v) === false) {
        taunt.textContent = `숫자 합이 지금 ${sum}입니다. 25를 맞추세요.`;
      } else if (!changed) {
        taunt.textContent = `규칙 ${unlocked}개 공개됨 · 남은 문제 ${failing}개`;
      }
      if (failing > lastFailCount && v.length > 0 && unlocked > 1) announce(`통과하지 못한 규칙 ${failing}개`);
      lastFailCount = failing;
    }
    input.addEventListener('input', evaluate);
    onEnter[2] = () => setTimeout(() => input.focus({ preventScroll: true }), 50);
    evaluate();
  }

  /* =========================================================
   * STAGE 4: SEESAW VOLUME
   * ======================================================= */
  {
    const canvas = $('s3-canvas');
    const volEl = $('s3-vol');
    const holdEl = $('s3-hold');
    const taunt = $('s3-taunt');
    const leftBtn = $('s3-left');
    const rightBtn = $('s3-right');
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const W = 600;
    const H = 240;
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    const ctx = canvas.getContext('2d');
    ctx.scale(dpr, dpr);

    let tilt = 0.04;
    let pressInput = 0;
    let keyInput = 0;
    let pos = 0.42;
    let vel = 0;
    let hold = 0;
    let wallCooldown = 0;

    const bind = (btn, dir) => {
      const start = (e) => {
        if (e.button !== 0) return;
        btn.setPointerCapture?.(e.pointerId);
        pressInput = dir;
      };
      const end = () => { if (pressInput === dir) pressInput = 0; };
      btn.addEventListener('pointerdown', start);
      ['pointerup', 'pointercancel', 'lostpointercapture'].forEach((ev) => btn.addEventListener(ev, end));
      btn.addEventListener('contextmenu', (e) => e.preventDefault());
      // keyboard Enter/Space on the button: a short nudge
      btn.addEventListener('click', (e) => { if (e.detail === 0) tilt = clamp(tilt + dir * 0.06, -0.32, 0.32); });
    };
    bind(leftBtn, -1);
    bind(rightBtn, 1);
    $('s3-flat').addEventListener('click', () => { tilt = 0; });
    window.addEventListener('keydown', (e) => {
      if (current !== 3 || completed.has(3)) return;
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        e.preventDefault();
        keyInput = e.key === 'ArrowLeft' ? -1 : 1;
      }
    });
    window.addEventListener('keyup', (e) => {
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') keyInput = 0;
    });

    function draw(inZone) {
      ctx.fillStyle = '#14171f';
      ctx.fillRect(0, 0, W, H);
      const cx = W / 2;
      const cy = H * 0.56;
      const bar = 460;
      ctx.fillStyle = '#ffd23f';
      ctx.beginPath();
      ctx.moveTo(cx, cy + 8);
      ctx.lineTo(cx - 24, cy + 56);
      ctx.lineTo(cx + 24, cy + 56);
      ctx.closePath();
      ctx.fill();
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(tilt);
      ctx.fillStyle = '#2d3444';
      ctx.fillRect(-bar / 2, -8, bar, 16);
      ctx.fillStyle = '#16a34a';
      ctx.fillRect(-bar / 2 + bar * 0.7, -10, bar * 0.06, 20);
      ctx.fillStyle = '#9aa3b5';
      ctx.font = '600 12px "IBM Plex Mono", monospace';
      ctx.textAlign = 'center';
      [0, 25, 50, 75, 100].forEach((p) => ctx.fillText(`${p}`, -bar / 2 + (bar * p) / 100, 26));
      ctx.fillStyle = '#f6f2e8';
      ctx.fillRect(-bar / 2 - 4, -18, 6, 26);
      ctx.fillRect(bar / 2 - 2, -18, 6, 26);
      const bx = -bar / 2 + pos * bar;
      ctx.fillStyle = inZone ? '#4ade80' : '#ff4d2e';
      ctx.beginPath();
      ctx.arc(bx, -22, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.restore();
    }

    let last = 0;
    (function loop(ts) {
      const dt = last ? Math.min((ts - last) / 1000, 0.04) : 0;
      last = ts;
      if (current === 3 && !completed.has(3) && dt > 0) {
        const input = keyInput || pressInput;
        if (input) tilt = clamp(tilt + input * 0.72 * dt, -0.32, 0.32);
        else tilt *= Math.pow(0.62, dt); // drifts back toward flat
        vel += Math.sin(tilt) * 2.1 * dt;
        vel *= Math.pow(0.4, dt); // friction, frame-rate independent
        pos += vel * dt;
        wallCooldown = Math.max(0, wallCooldown - dt);
        if (pos <= 0 || pos >= 1) {
          const impact = Math.abs(vel);
          const atLeft = pos <= 0;
          pos = atLeft ? 0 : 1;
          vel = (atLeft ? 1 : -1) * impact * 0.45;
          if (impact > 0.12 && wallCooldown === 0) {
            wallCooldown = 0.8;
            addRage(1);
            taunt.textContent = atLeft ? '0% 벽에 쿵! 반대쪽으로 살짝 기울이세요.' : '100% 벽에 쿵! 고막 터지겠습니다.';
          }
        }
        const pct = Math.round(pos * 100);
        const inZone = pct >= 70 && pct <= 76;
        volEl.textContent = `${pct}%`;
        if (inZone) hold += dt;
        else hold = Math.max(0, hold - dt * 1.5);
        holdEl.textContent = `${Math.min(1.2, hold).toFixed(1)} / 1.2초`;
        if (hold >= 1.2) complete(3, `성공! ${pct}%에 안착했습니다. 이웃들도 만족합니다.`);
        draw(inZone);
      }
      requestAnimationFrame(loop);
    })(0);
    draw(false);
  }

  /* =========================================================
   * STAGE 5: ABSURD (BUT FAIR) CAPTCHA
   * ======================================================= */
  {
    const qEl = $('s5c-q');
    const optsEl = $('s5c-opts');
    const countEl = $('s5c-count');
    const taunt = $('s5c-taunt');
    const NEED = 3;
    let solved = 0;
    const POOL = [
      () => ({ q: '솜 1kg과 쇠 1kg 중 더 무거운 것을 고르세요.', opts: ['솜 1kg', '쇠 1kg', '둘이 똑같다'], a: '둘이 똑같다' }),
      () => ({ q: "로봇이라면 '예'를 누르세요.", opts: ['예', '아니오'], a: '아니오' }),
      () => ({ q: '화면 맨 위 빡침 숫자에 1을 더하면 얼마일까요?', opts: [rage + 1, rage, rage + 2].map(String), a: String(rage + 1) }),
      () => ({ q: '다음 중 가장 큰 수는?', opts: ['0.9', '0.11', '0.1999'], a: '0.9' }),
      () => ({ q: "'바나나'에 '나'는 몇 번 나올까요?", opts: ['1번', '2번', '3번'], a: '2번' }),
      () => ({ q: '고양이를 고르세요.', opts: ['🐶', '🐱', '🐯'], labels: { '🐶': '강아지', '🐱': '고양이', '🐯': '호랑이' }, a: '🐱' }),
      () => ({ q: '1월 1일의 바로 전날은 몇 월일까요?', opts: ['12월', '1월', '0월'], a: '12월' }),
      () => ({ q: '거꾸로 읽어도 똑같은 낱말은?', opts: ['토마토', '바나나', '사과'], a: '토마토' }),
      () => ({ q: '이 문제는 몇 번째 문제일까요? (위를 보세요)', opts: ['1번째', '2번째', '3번째'], a: `${solved + 1}번째` }),
      () => ({ q: '우리나라 자동차 신호등에 없는 색은?', opts: ['빨강', '초록', '보라'], a: '보라' }),
      () => ({ q: "이 문장에서 '로봇'이라는 낱말은 몇 번 나올까요? 로봇 아닌 사람만 로봇 수를 셉니다.", opts: ['1번', '2번', '3번'], a: '3번' })
    ];
    let deck = shuffle(POOL.map((_, i) => i));
    let cur = null;

    function nextQ() {
      if (!deck.length) deck = shuffle(POOL.map((_, i) => i));
      cur = POOL[deck.pop()]();
      countEl.textContent = `문제 ${solved + 1} / ${NEED}`;
      qEl.textContent = cur.q;
      optsEl.innerHTML = '';
      shuffle(cur.opts).forEach((opt) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = `btn captcha__opt${cur.labels ? ' captcha__opt--emoji' : ''}`;
        b.textContent = opt;
        if (cur.labels) b.setAttribute('aria-label', cur.labels[opt]);
        b.addEventListener('click', () => answer(opt));
        optsEl.appendChild(b);
      });
    }
    function answer(opt) {
      if (current !== 4 || completed.has(4)) return;
      if (opt === cur.a) {
        solved += 1;
        if (solved >= NEED) {
          optsEl.querySelectorAll('button').forEach((b) => { b.disabled = true; });
          complete(4, '사람 인증 완료. 로봇치고는 꽤 인간적이시네요.');
          return;
        }
        taunt.classList.remove('is-ok');
        taunt.textContent = ['정답! 꽤 사람 같군요.', '정답! 한 문제 남았어요.'][solved - 1] || '정답!';
      } else {
        addRage(1);
        taunt.textContent = '삐빅. 로봇일 가능성이 올라갔습니다. 다른 문제를 드릴게요.';
      }
      nextQ();
      optsEl.querySelector('button')?.focus({ preventScroll: true });
    }
    onEnter[4] = nextQ;
  }

  /* =========================================================
   * STAGE 6: TERMS — SCROLL, DOUBLE NEGATIVES, DODGING SUBMIT
   * ======================================================= */
  {
    const tos = $('s4-tos');
    const checks = $('s4-checks');
    const arena = $('s4-arena');
    const submit = $('s4-submit');
    const taunt = $('s4-taunt');
    const c1 = $('s4-c1');
    const c2 = $('s4-c2');
    const c3 = $('s4-c3');
    let unlocked = false;
    let dodges = 3;
    let lastDodgeAt = 0;
    const dodgeMsgs = ['어딜 누르세요? 아직 마음의 준비가 안 됐어요.', '오, 빠른데요? 한 번만 더 피할게요.', '헉헉… 알았어요, 이제 진짜 안 도망가요.'];

    function unlock() {
      if (unlocked) return;
      unlocked = true;
      checks.disabled = false;
      submit.disabled = false;
      taunt.textContent = '다 읽으셨군요. 이제 체크 항목을 문법대로 해석해 보세요.';
    }
    const atBottom = () => tos.scrollTop + tos.clientHeight >= tos.scrollHeight - 12;
    tos.addEventListener('scroll', () => { if (atBottom()) unlock(); }, { passive: true });
    onEnter[5] = () => {
      // if the box can't scroll at all (very tall screens), don't trap anyone
      requestAnimationFrame(() => { if (tos.scrollHeight <= tos.clientHeight + 4) unlock(); });
    };

    function dodge(e) {
      if (!unlocked || dodges <= 0 || current !== 5) return false;
      e?.preventDefault();
      const aw = arena.clientWidth - submit.offsetWidth - 16;
      const ah = arena.clientHeight - submit.offsetHeight - 16;
      const curX = submit.offsetLeft;
      const curY = submit.offsetTop;
      let x;
      let y;
      let tries = 0;
      do {
        x = 8 + Math.random() * Math.max(0, aw);
        y = 8 + Math.random() * Math.max(0, ah);
        tries += 1;
      } while (Math.hypot(x - curX, y - curY) < 80 && tries < 20);
      submit.style.left = `${x}px`;
      submit.style.top = `${y}px`;
      submit.style.transform = 'none';
      taunt.textContent = dodgeMsgs[3 - dodges];
      dodges -= 1;
      lastDodgeAt = performance.now();
      if (dodges === 0) submit.classList.add('is-tired');
      return true;
    }
    submit.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') dodge(e); });
    submit.addEventListener('pointerdown', (e) => { if (e.pointerType !== 'mouse') dodge(e); });

    submit.addEventListener('click', () => {
      if (!unlocked || current !== 5) return;
      // touch pointers are implicitly captured, so the tap that triggered a dodge still "clicks": ignore it
      if (performance.now() - lastDodgeAt < 600) return;
      const wrong = [c1.checked, c2.checked, !c3.checked].filter(Boolean).length;
      if (wrong === 0) {
        complete(5, '완벽한 문법 해석! 필수 동의, 광고 거부, 이해 확인 완료.');
        return;
      }
      addRage(1);
      taunt.classList.remove('is-ok');
      taunt.textContent = `틀린 항목이 ${wrong}개 있어요. 문장을 소리 내어 다시 읽어 보세요.`;
    });
  }

  /* =========================================================
   * STAGE 7: DATE DRUM — EVERY DAY SINCE 1900
   * ======================================================= */
  {
    const DAY = 86400000;
    const BASE = Date.UTC(1900, 0, 1);
    const now = new Date();
    const MAX = Math.floor((Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) - BASE) / DAY);
    const target = Math.floor((Date.UTC(randi(1975, 2005), randi(0, 11), randi(1, 28)) - BASE) / DAY);
    const drum = $('s5-drum');
    const rows = [...drum.querySelectorAll('.drum__row')];
    const taunt = $('s5-taunt');
    const wd = ['일', '월', '화', '수', '목', '금', '토'];
    let pos = 0;

    const dateOf = (i) => new Date(BASE + i * DAY);
    const fmt = (i, withDay = true) => {
      const d = dateOf(i);
      return `${d.getUTCFullYear()}년 ${d.getUTCMonth() + 1}월 ${d.getUTCDate()}일${withDay ? ` (${wd[d.getUTCDay()]})` : ''}`;
    };
    $('s5-target').textContent = fmt(target, false);
    drum.setAttribute('aria-valuemax', String(MAX));

    function render() {
      const i = Math.round(pos);
      rows.forEach((row) => {
        const k = i + Number(row.dataset.off);
        row.textContent = k < 0 || k > MAX ? '' : fmt(k);
      });
      drum.classList.toggle('is-match', i === target);
      drum.setAttribute('aria-valuenow', String(i));
      drum.setAttribute('aria-valuetext', fmt(i));
    }
    const move = (days) => {
      pos = clamp(pos + days, 0, MAX);
      render();
    };

    // drag: slow = a day per few pixels, fast flick = years
    let dragging = false;
    let lastY = 0;
    let lastT = 0;
    drum.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      dragging = true;
      lastY = e.clientY;
      lastT = e.timeStamp;
      drum.setPointerCapture?.(e.pointerId);
      drum.classList.add('is-drag');
    });
    drum.addEventListener('pointermove', (e) => {
      if (!dragging) return;
      const dy = e.clientY - lastY;
      const dt = Math.max(1, e.timeStamp - lastT);
      lastY = e.clientY;
      lastT = e.timeStamp;
      const v = Math.abs(dy) / dt;
      const perPx = Math.min(400, 0.12 + 30 * v * v);
      move(-dy * perPx);
    });
    const endDrag = () => {
      dragging = false;
      drum.classList.remove('is-drag');
      pos = Math.round(pos);
      render();
    };
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach((ev) => drum.addEventListener(ev, endDrag));
    drum.addEventListener('wheel', (e) => {
      e.preventDefault();
      const d = e.deltaY * (e.deltaMode === 1 ? 33 : 1);
      const days = Math.sign(d) * Math.min(3000, 0.05 * Math.abs(d) * (1 + Math.abs(d) / 12));
      move(days);
      pos = Math.round(pos);
    }, { passive: false });
    drum.addEventListener('keydown', (e) => {
      const map = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1, PageUp: 365, PageDown: -365 };
      if (e.key in map) {
        e.preventDefault();
        move(map[e.key]);
      } else if (e.key === 'Home') {
        e.preventDefault();
        move(-MAX);
      } else if (e.key === 'Enter') {
        e.preventDefault();
        $('s5-confirm').click();
      }
    });
    const dayAccel = [[1200, 1], [2600, 7], [4500, 30], [Infinity, 120]];
    holdRepeat($('s5-prev'), (s) => move(-s), dayAccel);
    holdRepeat($('s5-next'), (s) => move(s), dayAccel);

    $('s5-confirm').addEventListener('click', () => {
      if (current !== 6) return;
      const i = Math.round(pos);
      if (i === target) {
        complete(6, `${fmt(target)} 확인! 1900년부터 ${i.toLocaleString('ko-KR')}일을 굴러왔습니다.`);
        return;
      }
      addRage(1);
      const diff = target - i;
      const yrs = Math.abs(diff) >= 365 ? ` (약 ${Math.round(Math.abs(diff) / 365.25)}년)` : '';
      taunt.classList.remove('is-ok');
      taunt.textContent = `생일이 아니에요. ${Math.abs(diff).toLocaleString('ko-KR')}일${yrs} ${diff > 0 ? '뒤로' : '앞으로'} 가야 해요.`;
    });
    render();
  }

  /* =========================================================
   * STAGE 8: FINAL BOSS — RUNAWAY SUBMIT BUTTON
   * ======================================================= */
  {
    const arena = $('s6-arena');
    const btn = $('s6-real-btn');
    const fill = $('s6-hp-fill');
    const hpText = $('s6-hp-text');
    const hpBar = $('s6-hp-bar');
    const taunt = $('s6-taunt');
    const MAX_HP = 5;
    let hp = MAX_HP;
    let flees = 2;
    let hopTimer = 0;
    const decoyLabels = ['가입 취소', '처음부터 다시', '가입 완료(가짜)', '로그아웃', '돌아가기', '가입 안 완료', '나중에 할게요'];
    const hitMsgs = ['악! 한 대 맞았습니다! 가짜 버튼 소환!', '으악! 손놀림이 예사롭지 않네요!', '잠깐만요, 대화로 풀어요!', '체력 1 남았습니다… 마지막 일격!'];

    function place(awayX, awayY) {
      const pad = 10;
      const maxX = arena.clientWidth - btn.offsetWidth - pad;
      const maxY = arena.clientHeight - btn.offsetHeight - pad;
      let x;
      let y;
      let tries = 0;
      do {
        x = pad + Math.random() * Math.max(0, maxX - pad);
        y = pad + Math.random() * Math.max(0, maxY - pad);
        tries += 1;
      } while (awayX != null && Math.hypot(x + btn.offsetWidth / 2 - awayX, y + btn.offsetHeight / 2 - awayY) < 140 && tries < 30);
      btn.style.left = `${x}px`;
      btn.style.top = `${y}px`;
      btn.style.transform = 'none';
    }

    function spawnDecoy() {
      if (arena.querySelectorAll('.decoy-btn').length >= 5) return;
      const d = document.createElement('button');
      d.type = 'button';
      d.className = 'decoy-btn';
      d.textContent = decoyLabels[Math.floor(Math.random() * decoyLabels.length)];
      arena.appendChild(d);
      const bx = btn.offsetLeft;
      const by = btn.offsetTop;
      let x;
      let y;
      let tries = 0;
      do {
        x = 8 + Math.random() * Math.max(10, arena.clientWidth - d.offsetWidth - 16);
        y = 8 + Math.random() * Math.max(10, arena.clientHeight - d.offsetHeight - 16);
        tries += 1;
      } while (Math.abs(x - bx) < btn.offsetWidth + 10 && Math.abs(y - by) < btn.offsetHeight + 10 && tries < 30);
      d.style.left = `${x}px`;
      d.style.top = `${y}px`;
      d.addEventListener('click', () => {
        addRage(1);
        d.remove();
        taunt.textContent = '속으셨습니다! 빨간 "가입 완료" 버튼만 진짜예요.';
      });
    }

    // mouse: flees when the cursor gets close, but tires after a couple of escapes per hit
    arena.addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'mouse' || current !== 7 || flees <= 0 || hp <= 0) return;
      const r = arena.getBoundingClientRect();
      const px = e.clientX - r.left;
      const py = e.clientY - r.top;
      const cx = btn.offsetLeft + btn.offsetWidth / 2;
      const cy = btn.offsetTop + btn.offsetHeight / 2;
      if (Math.hypot(px - cx, py - cy) < 64) {
        flees -= 1;
        place(px, py);
        btn.classList.toggle('is-tired', flees === 0);
        if (flees === 0) taunt.textContent = '버튼이 지쳐서 헐떡입니다. 지금이에요!';
      }
    });

    // touch: no hover, so once it's hurt it hops around now and then
    function scheduleHop() {
      clearTimeout(hopTimer);
      if (hp >= MAX_HP || hp <= 0 || current !== 7) return;
      hopTimer = setTimeout(() => {
        if (window.matchMedia('(hover: none)').matches && current === 7 && hp > 0) place();
        scheduleHop();
      }, 1700);
    }

    btn.addEventListener('click', () => {
      if (current !== 7 || hp <= 0) return;
      hp -= 1;
      hpText.textContent = `${hp} / ${MAX_HP}`;
      hpBar.setAttribute('aria-valuenow', String(hp));
      fill.style.transform = `scaleX(${hp / MAX_HP})`;
      if (!reduceMotion) {
        btn.classList.remove('is-hit');
        void btn.offsetWidth;
        btn.classList.add('is-hit');
      }
      if (hp <= 0) {
        clearTimeout(hopTimer);
        complete(7, '쓰러뜨렸습니다! 가입 완료!');
        return;
      }
      taunt.textContent = hitMsgs[MAX_HP - 1 - hp] || '계속 누르세요!';
      announce(`남은 체력 ${hp}`);
      flees = 2;
      btn.classList.remove('is-tired');
      place();
      spawnDecoy();
      if (hp <= 2) spawnDecoy();
      scheduleHop();
    });
  }

  /* =========================================================
   * VICTORY
   * ======================================================= */
  function gradeFor(ms, r) {
    const sec = ms / 1000;
    if (r <= 3 && sec <= 120) return ['S+', '부처급 강철 멘탈'];
    if (r <= 8 && sec <= 180) return ['A', '꽤 침착한 생존자'];
    if (r <= 16 && sec <= 280) return ['B', '평범한 인내심의 인간'];
    if (r <= 30 && sec <= 420) return ['C', '기기 던지기 1초 전'];
    return ['D', '그래도 끝까지 온 집념'];
  }

  let lastShare = '';
  function showVictory() {
    finished = true;
    const end = performance.now();
    splits[N - 1] = end - stageEnteredAt;
    const elapsed = end - startTime;
    const timeStr = formatTime(elapsed);
    hudTime.textContent = timeStr;
    panels.forEach((p) => { p.hidden = true; });
    victoryPanel.hidden = false;
    hudStage.textContent = 'CLEAR';
    pills.forEach((p) => { p.classList.add('is-done'); p.classList.remove('is-active'); p.removeAttribute('aria-current'); });

    const [grade, label] = gradeFor(elapsed, rage);
    $('v-grade').textContent = grade;
    $('v-grade-label').textContent = label;
    $('v-time').textContent = timeStr;
    $('v-rage').textContent = `${rage}회`;

    const tbody = $('v-splits');
    tbody.innerHTML = '';
    let worst = 0;
    splits.forEach((ms, i) => {
      if (ms > splits[worst]) worst = i;
      const tr = document.createElement('tr');
      tr.innerHTML = `<td>${i + 1}. ${STAGE_NAMES[i]}</td><td class="r mono">${formatTime(ms)}</td><td class="r mono">${stageRage[i]}</td>`;
      tbody.appendChild(tr);
    });
    tbody.children[worst]?.classList.add('is-worst');
    $('v-worst').textContent = `가장 오래 붙잡힌 곳: ${STAGE_NAMES[worst]} (${formatTime(splits[worst])})`;

    const prevBest = window.WonderLab?.load?.()['worst-ui']?.best;
    const entry = window.WonderLab?.record(
      { grade, label, ms: Math.round(elapsed), time: timeStr, rage, splits: splits.map((v) => Math.round(v)), v: 2 },
      (best, cur) => best.v !== 2 || cur.ms < best.ms
    );
    const msg = $('v-copy-msg');
    if (entry?.best) {
      const isNew = entry.best.ms === Math.round(elapsed);
      msg.textContent = isNew
        ? (prevBest && prevBest.v === 2 ? `신기록! 이전 최고 ${prevBest.time}보다 빨랐어요.` : '첫 클리어 기록을 저장했어요.')
        : `내 최고 기록: ${entry.best.time} (${entry.best.grade})`;
    }
    const worstLine = `최대 난관: ${STAGE_NAMES[worst]} ${formatTime(splits[worst])}`;
    lastShare = `[지옥의 회원가입 클리어] 등급 ${grade} (${label})\n${timeStr} · 빡침 ${rage}회 · ${worstLine}\n너도 가입할 수 있나 해 봐.`;
    window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' });
    $('v-title').focus({ preventScroll: true });
    announce(`클리어! 등급 ${grade}, ${timeStr}`);
  }

  $('v-copy').addEventListener('click', () => {
    window.WonderLab?.share({ title: '지옥의 회원가입', text: lastShare, url: new URL('./', window.location.href).href });
  });
  $('v-restart').addEventListener('click', () => {
    window.location.reload();
  });
})();
