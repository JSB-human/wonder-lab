(() => {
  /* =========================================================
   * GLOBAL HUD, TIMER, RAGE COUNTER & STAGE NAVIGATION
   * ======================================================= */
  const stagePanels = document.querySelectorAll('.stage-panel');
  const stagePills = document.querySelectorAll('.stage-pill');
  const victoryPanel = document.getElementById('victory-panel');
  const hudStage = document.getElementById('hud-stage');
  const hudTime = document.getElementById('hud-time');
  const hudRage = document.getElementById('hud-rage');

  let currentStage = 0;
  let rageCount = 0;
  let startTime = performance.now();
  let finished = false;
  const completed = new Set();

  function addRage(n = 1) {
    rageCount += n;
    hudRage.textContent = String(rageCount);
  }

  function formatTime(ms) {
    const totalSec = ms / 1000;
    const m = Math.floor(totalSec / 60);
    const s = Math.floor(totalSec % 60);
    const tenths = Math.floor((ms % 1000) / 100);
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${tenths}`;
  }

  function updateTimer() {
    if (!finished) {
      hudTime.textContent = formatTime(performance.now() - startTime);
    }
    requestAnimationFrame(updateTimer);
  }
  requestAnimationFrame(updateTimer);

  function goToStage(idx) {
    currentStage = idx;
    victoryPanel.hidden = true;
    stagePanels.forEach((p, i) => {
      p.hidden = i !== idx;
    });
    stagePills.forEach((pill, i) => {
      pill.classList.toggle('is-active', i === idx);
      pill.classList.toggle('is-done', completed.has(i));
    });
    hudStage.textContent = `${idx + 1}/6`;
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function markDone(idx) {
    completed.add(idx);
    stagePills[idx]?.classList.add('is-done');
  }

  stagePills.forEach((pill) => {
    pill.addEventListener('click', () => {
      goToStage(Number(pill.dataset.goto));
    });
  });

  function showVictory() {
    finished = true;
    markDone(5);
    const elapsed = performance.now() - startTime;
    const timeStr = formatTime(elapsed);
    stagePanels.forEach((p) => { p.hidden = true; });
    victoryPanel.hidden = false;
    hudStage.textContent = 'CLEAR';

    let grade = 'S+';
    let label = '부처급 강철 멘탈';
    if (rageCount > 20 || elapsed > 180000) {
      grade = 'C';
      label = '스마트폰 던지기 1초 전';
    } else if (rageCount > 10 || elapsed > 110000) {
      grade = 'B';
      label = '평범한 인내심의 인간';
    } else if (rageCount > 4 || elapsed > 65000) {
      grade = 'A';
      label = '꽤 침착한 생존자';
    }

    document.getElementById('v-grade').textContent = grade;
    document.getElementById('v-grade-label').textContent = label;
    document.getElementById('v-time').textContent = timeStr;
    document.getElementById('v-rage').textContent = `${rageCount}회`;
    const prevBest = window.WonderLab?.load()['worst-ui']?.best;
    const entry = window.WonderLab?.record({ grade, label, ms: Math.round(elapsed), time: timeStr, rage: rageCount },
      (best, cur) => cur.ms < best.ms);
    const bestMsg = document.getElementById('v-copy-msg');
    if (bestMsg && entry?.best) {
      bestMsg.textContent = !prevBest || entry.best.ms !== prevBest.ms
        ? (prevBest ? `신기록! 이전 최고 ${prevBest.time}보다 빨랐어요.` : '첫 클리어 기록을 저장했어요.')
        : `내 최고 기록: ${entry.best.time} (${entry.best.grade})`;
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  /* =========================================================
   * STAGE 1: SLOT MACHINE PHONE VERIFICATION
   * ======================================================= */
  const s1TargetEl = document.getElementById('s1-target');
  const s1Taunt = document.getElementById('s1-taunt');
  const s1SlowBtn = document.getElementById('s1-slow');
  const s1NextBtn = document.getElementById('s1-next');

  const targetDigits = [4, 8, 2, 9];
  const slotVals = [0, 3, 7, 1];
  const slotStopped = [false, false, false, false];
  let slotSpeedMs = 105;

  function initStage1() {
    for (let i = 0; i < 4; i++) {
      targetDigits[i] = Math.floor(Math.random() * 10);
      slotStopped[i] = false;
      const box = document.querySelector(`.slot-box[data-idx="${i}"]`);
      box?.classList.remove('is-match');
      const btn = document.querySelector(`[data-slot-btn="${i}"]`);
      if (btn) btn.textContent = '멈춤';
    }
    s1TargetEl.textContent = `010-${targetDigits.join('')}`;
    slotSpeedMs = 105;
    s1SlowBtn.disabled = false;
    s1NextBtn.disabled = true;
    s1Taunt.classList.remove('is-ok');
    s1Taunt.textContent = '팁: 숫자가 어긋나면 \'다시\'를 눌러 재도전하세요.';
  }

  let lastSlotTick = 0;
  function tickSlots(ts) {
    if (currentStage === 0 && ts - lastSlotTick >= slotSpeedMs) {
      lastSlotTick = ts;
      for (let i = 0; i < 4; i++) {
        if (!slotStopped[i]) {
          slotVals[i] = (slotVals[i] + 1) % 10;
          document.getElementById(`slot-d${i}`).textContent = String(slotVals[i]);
        }
      }
    }
    requestAnimationFrame(tickSlots);
  }
  requestAnimationFrame(tickSlots);

  document.querySelectorAll('[data-slot-btn]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const idx = Number(btn.dataset.slotBtn);
      const box = document.querySelector(`.slot-box[data-idx="${idx}"]`);
      if (slotStopped[idx]) {
        slotStopped[idx] = false;
        btn.textContent = '멈춤';
        box.classList.remove('is-match');
        s1NextBtn.disabled = true;
        return;
      }

      slotStopped[idx] = true;
      btn.textContent = '다시';
      if (slotVals[idx] === targetDigits[idx]) {
        box.classList.add('is-match');
        s1Taunt.textContent = `${idx + 1}번째 숫자 명중! 이 기세로 가세요.`;
      } else {
        addRage(1);
        s1Taunt.textContent = `아깝네요! ${targetDigits[idx]}인데 ${slotVals[idx]}에서 멈췄습니다.`;
      }

      const allMatch = targetDigits.every((d, i) => slotStopped[i] && slotVals[i] === d);
      if (allMatch) {
        s1NextBtn.disabled = false;
        s1Taunt.classList.add('is-ok');
        s1Taunt.textContent = '인증번호 완성! 다음 단계로 넘어가세요.';
        markDone(0);
      }
    });
  });

  s1SlowBtn.addEventListener('click', () => {
    slotSpeedMs = 230;
    addRage(1);
    s1SlowBtn.disabled = true;
    s1Taunt.textContent = '속도를 낮춰드렸습니다. (자존심 1 하락)';
  });

  s1NextBtn.addEventListener('click', () => goToStage(1));
  initStage1();

  /* =========================================================
   * STAGE 2: ESCALATING PASSWORD GAME
   * ======================================================= */
  const s2Input = document.getElementById('s2-input');
  const s2Len = document.getElementById('s2-len');
  const s2Sum = document.getElementById('s2-sum');
  const s2RulesEl = document.getElementById('s2-rules');
  const s2Taunt = document.getElementById('s2-taunt');
  const s2NextBtn = document.getElementById('s2-next');

  const daysKo = ['일요일', '월요일', '화요일', '수요일', '목요일', '금요일', '토요일'];
  const todayDay = daysKo[new Date().getDay()];
  const yearShort = String(new Date().getFullYear()).slice(-2);
  const foods = ['치킨', '피자', '라면', '떡볶이', '족발', '국밥', '삼겹살'];

  const pwRules = [
    {
      id: 1,
      text: '최소 6글자 이상 입력하세요.',
      check: (v) => v.length >= 6
    },
    {
      id: 2,
      text: '숫자를 1개 이상 포함하세요.',
      check: (v) => /\d/.test(v)
    },
    {
      id: 3,
      text: '영문 대문자(A~Z)를 1개 이상 포함하세요.',
      check: (v) => /[A-Z]/.test(v)
    },
    {
      id: 4,
      text: '포함된 모든 한 자리 숫자의 합이 정확히 25여야 합니다.',
      check: (v) => digitSum(v) === 25
    },
    {
      id: 5,
      text: `오늘 요일("${todayDay}")을 포함하세요.`,
      check: (v) => v.includes(todayDay)
    },
    {
      id: 6,
      text: '야식 메뉴 하나를 포함하세요. (치킨, 피자, 라면, 떡볶이, 족발, 국밥 중 택1)',
      check: (v) => foods.some((f) => v.includes(f))
    },
    {
      id: 7,
      text: '특수문자(!, @, #, ?)를 정확히 1개만 포함하세요.',
      check: (v) => (v.match(/[!@#?]/g) || []).length === 1
    },
    {
      id: 8,
      text: `올해 연도 끝 두 자리("${yearShort}")를 포함하세요. (숫자 합 25 유지!)`,
      check: (v) => v.includes(yearShort)
    }
  ];

  let unlockedRules = 1;

  function digitSum(str) {
    const nums = str.match(/\d/g) || [];
    return nums.reduce((acc, d) => acc + Number(d), 0);
  }

  function evaluatePassword() {
    const val = s2Input.value;
    const sum = digitSum(val);
    s2Len.textContent = `${val.length}자`;
    s2Sum.textContent = `숫자 합: ${sum}`;

    // Unlock next rule as soon as all currently unlocked rules pass
    while (unlockedRules < pwRules.length) {
      const allCurrentPass = pwRules.slice(0, unlockedRules).every((r) => r.check(val));
      if (allCurrentPass) {
        unlockedRules += 1;
      } else {
        break;
      }
    }

    const active = pwRules.slice(0, unlockedRules);
    // Show failing rules first so user immediately sees what broke!
    const sorted = [...active].sort((a, b) => Number(a.check(val)) - Number(b.check(val)));
    s2RulesEl.innerHTML = '';
    sorted.forEach((r) => {
      const pass = r.check(val);
      const li = document.createElement('li');
      li.className = `rule-item${pass ? ' is-pass' : ''}`;
      li.innerHTML = `<span class="rule-badge">${pass ? '✓' : '!'}</span><span>규칙 ${r.id}. ${r.text}</span>`;
      s2RulesEl.appendChild(li);
    });

    const allPass = unlockedRules === pwRules.length && pwRules.every((r) => r.check(val));
    s2NextBtn.disabled = !allPass;
    if (allPass) {
      s2Taunt.classList.add('is-ok');
      s2Taunt.textContent = '완벽한 지옥의 비밀번호입니다! 통과!';
      markDone(1);
    } else {
      s2Taunt.classList.remove('is-ok');
      s2Taunt.textContent = unlockedRules >= 4 && sum !== 25
        ? `현재 숫자 합이 ${sum}입니다. 25에 맞추셔야 합니다!`
        : `현재 ${unlockedRules} / ${pwRules.length}개 규칙 해금됨`;
    }
  }

  s2Input.addEventListener('input', evaluatePassword);
  s2NextBtn.addEventListener('click', () => goToStage(2));
  evaluatePassword();

  /* =========================================================
   * STAGE 3: PHYSICS SEESAW VOLUME CONTROL
   * ======================================================= */
  const s3Canvas = document.getElementById('s3-canvas');
  const s3VolEl = document.getElementById('s3-vol');
  const s3HoldEl = document.getElementById('s3-hold');
  const s3Taunt = document.getElementById('s3-taunt');
  const s3NextBtn = document.getElementById('s3-next');
  const s3Left = document.getElementById('s3-left');
  const s3Right = document.getElementById('s3-right');
  const s3Flat = document.getElementById('s3-flat');

  const s3Ctx = s3Canvas.getContext('2d');
  let tilt = 0.04; // radians (-0.32 .. 0.32)
  let tiltInput = 0; // -1, 0, 1
  let ballPos = 0.42; // 0 .. 1 (0% .. 100%)
  let ballVel = 0;
  let holdSec = 0;
  let s3Cleared = false;

  const bindHold = (btn, dir) => {
    const start = () => { tiltInput = dir; };
    const end = () => { if (tiltInput === dir) tiltInput = 0; };
    btn.addEventListener('pointerdown', start);
    btn.addEventListener('pointerup', end);
    btn.addEventListener('pointerleave', end);
    btn.addEventListener('pointercancel', end);
  };
  bindHold(s3Left, -1);
  bindHold(s3Right, 1);
  s3Flat.addEventListener('click', () => { tilt = 0; });

  let lastS3 = 0;
  function tickSeesaw(ts) {
    if (!lastS3) lastS3 = ts;
    const dt = Math.min((ts - lastS3) / 1000, 0.04);
    lastS3 = ts;

    if (currentStage === 2 && !s3Cleared) {
      if (tiltInput !== 0) {
        tilt = Math.max(-0.32, Math.min(0.32, tilt + tiltInput * 0.72 * dt));
      } else {
        // Slight mischievous wobble so it never stays effortlessly dead flat
        tilt *= 0.992;
      }

      // Gravity along tilted bar
      ballVel += Math.sin(tilt) * 2.1 * dt;
      ballVel *= 0.985; // mild friction
      ballPos += ballVel * dt;

      if (ballPos <= 0) {
        ballPos = 0;
        ballVel = Math.abs(ballVel) * 0.45;
        addRage(1);
        s3Taunt.textContent = '0% 벽에 쿵! 반대쪽으로 살짝 기울이세요.';
      } else if (ballPos >= 1) {
        ballPos = 1;
        ballVel = -Math.abs(ballVel) * 0.45;
        addRage(1);
        s3Taunt.textContent = '100% 벽에 쿵! 고막 터지겠습니다.';
      }

      const pct = Math.round(ballPos * 100);
      s3VolEl.textContent = `${pct}%`;

      if (pct >= 70 && pct <= 76) {
        holdSec += dt;
        s3HoldEl.textContent = `${Math.min(1.2, holdSec).toFixed(1)} / 1.2초`;
        if (holdSec >= 1.2) {
          s3Cleared = true;
          s3NextBtn.disabled = false;
          s3Taunt.classList.add('is-ok');
          s3Taunt.textContent = '성공! 73% 부근에 완벽하게 안착했습니다.';
          markDone(2);
        }
      } else {
        holdSec = Math.max(0, holdSec - dt * 1.5);
        s3HoldEl.textContent = `${holdSec.toFixed(1)} / 1.2초`;
      }

      // Render seesaw
      const w = s3Canvas.width;
      const h = s3Canvas.height;
      s3Ctx.fillStyle = '#14171f';
      s3Ctx.fillRect(0, 0, w, h);

      const cx = w / 2;
      const cy = h * 0.56;
      const barLen = 460;

      // Fulcrum triangle
      s3Ctx.fillStyle = '#ffd23f';
      s3Ctx.beginPath();
      s3Ctx.moveTo(cx, cy + 8);
      s3Ctx.lineTo(cx - 24, cy + 56);
      s3Ctx.lineTo(cx + 24, cy + 56);
      s3Ctx.closePath();
      s3Ctx.fill();

      s3Ctx.save();
      s3Ctx.translate(cx, cy);
      s3Ctx.rotate(tilt);

      // Bar track
      s3Ctx.fillStyle = '#2d3444';
      s3Ctx.fillRect(-barLen / 2, -8, barLen, 16);

      // Target green zone (70% .. 76%)
      const zStart = -barLen / 2 + barLen * 0.70;
      const zWidth = barLen * 0.06;
      s3Ctx.fillStyle = '#16a34a';
      s3Ctx.fillRect(zStart, -10, zWidth, 20);

      // End stoppers
      s3Ctx.fillStyle = '#f6f2e8';
      s3Ctx.fillRect(-barLen / 2 - 4, -18, 6, 26);
      s3Ctx.fillRect(barLen / 2 - 2, -18, 6, 26);

      // Rolling volume ball
      const bx = -barLen / 2 + ballPos * barLen;
      s3Ctx.fillStyle = (pct >= 70 && pct <= 76) ? '#4ade80' : '#ff4d2e';
      s3Ctx.beginPath();
      s3Ctx.arc(bx, -20, 14, 0, Math.PI * 2);
      s3Ctx.fill();
      s3Ctx.strokeStyle = '#ffffff';
      s3Ctx.lineWidth = 2.5;
      s3Ctx.stroke();

      s3Ctx.restore();
    }
    requestAnimationFrame(tickSeesaw);
  }
  requestAnimationFrame(tickSeesaw);
  s3NextBtn.addEventListener('click', () => goToStage(3));

  /* =========================================================
   * STAGE 4: TERMS OF SERVICE & DODGING CHECKBOX
   * ======================================================= */
  const s4Tos = document.getElementById('s4-tos');
  const s4Arena = document.getElementById('s4-arena');
  const s4Wrap = document.getElementById('s4-check-wrap');
  const s4Checkbox = document.getElementById('s4-checkbox');
  const s4Taunt = document.getElementById('s4-taunt');
  const s4NextBtn = document.getElementById('s4-next');

  let tosScrolled = false;
  let dodgesLeft = 3;
  const dodgeMsgs = [
    '어딜 누르세요? 아직 마음의 준비가 안 됐어요.',
    '오, 빠른데요? 한 번만 더 피해볼게요!',
    '에이 알았어요, 이제 진짜 눌러도 됩니다.'
  ];

  s4Tos.addEventListener('scroll', () => {
    if (!tosScrolled && s4Tos.scrollTop + s4Tos.clientHeight >= s4Tos.scrollHeight - 10) {
      tosScrolled = true;
      s4Checkbox.disabled = false;
      s4Taunt.textContent = '약관 확인 완료! 이제 아래 체크박스를 누르세요.';
    }
  });

  function dodgeCheck(e) {
    if (!tosScrolled || dodgesLeft <= 0 || s4Checkbox.checked) return;
    e.preventDefault();
    const maxX = Math.max(12, s4Arena.clientWidth - s4Wrap.offsetWidth - 16);
    const maxY = Math.max(12, s4Arena.clientHeight - s4Wrap.offsetHeight - 16);
    const nx = Math.floor(Math.random() * maxX);
    const ny = Math.floor(Math.random() * maxY);
    s4Wrap.style.left = `${nx}px`;
    s4Wrap.style.top = `${ny}px`;
    s4Taunt.textContent = dodgeMsgs[3 - dodgesLeft];
    dodgesLeft -= 1;
    addRage(1);
  }

  s4Wrap.addEventListener('pointerenter', (e) => {
    if (e.pointerType === 'mouse') dodgeCheck(e);
  });
  s4Wrap.addEventListener('pointerdown', (e) => {
    if (dodgesLeft > 0) dodgeCheck(e);
  });

  s4Checkbox.addEventListener('change', () => {
    if (s4Checkbox.checked) {
      s4NextBtn.disabled = false;
      s4Taunt.classList.add('is-ok');
      s4Taunt.textContent = '동의 완료! 영혼의 0.01%가 안전하게 접수되었습니다.';
      markDone(3);
    }
  });

  s4NextBtn.addEventListener('click', () => goToStage(4));

  /* =========================================================
   * STAGE 5: CURSED DATE PICKER (Target: 2000-01-01)
   * ======================================================= */
  const s5DateEl = document.getElementById('s5-date');
  const s5Taunt = document.getElementById('s5-taunt');
  const s5NextBtn = document.getElementById('s5-next');
  let pickedDate = new Date(2026, 11, 21);

  function renderDate() {
    const y = pickedDate.getFullYear();
    const m = pickedDate.getMonth() + 1;
    const d = pickedDate.getDate();
    s5DateEl.textContent = `${y}년 ${m}월 ${d}일`;

    if (y === 2000 && m === 1 && d === 1) {
      s5NextBtn.disabled = false;
      s5Taunt.classList.add('is-ok');
      s5Taunt.textContent = '정확히 2000년 1월 1일! 드디어 최종 보스만 남았습니다.';
      markDone(4);
    } else {
      s5NextBtn.disabled = true;
      s5Taunt.classList.remove('is-ok');
    }
  }

  document.getElementById('s5-prev-day').addEventListener('click', () => {
    pickedDate.setDate(pickedDate.getDate() - 1);
    renderDate();
  });
  document.getElementById('s5-next-day').addEventListener('click', () => {
    pickedDate.setDate(pickedDate.getDate() + 1);
    renderDate();
  });
  document.getElementById('s5-prev-month').addEventListener('click', () => {
    pickedDate.setMonth(pickedDate.getMonth() - 1);
    renderDate();
  });
  document.getElementById('s5-next-month').addEventListener('click', () => {
    pickedDate.setMonth(pickedDate.getMonth() + 1);
    renderDate();
  });
  document.getElementById('s5-roulette').addEventListener('click', () => {
    const delta = Math.floor(Math.random() * 10) - 6; // -6 .. +3 years
    pickedDate.setFullYear(pickedDate.getFullYear() + delta);
    s5Taunt.textContent = `룰렛 결과: ${delta >= 0 ? '+' : ''}${delta}년 이동!`;
    if (delta > 0) addRage(1);
    renderDate();
  });
  document.getElementById('s5-warp').addEventListener('click', () => {
    // Jumps close to 2000-01-01 with a tiny mischievous offset (±12 days)
    const offset = (Math.random() < 0.5 ? -1 : 1) * (3 + Math.floor(Math.random() * 9));
    pickedDate = new Date(2000, 0, 1 + offset);
    s5Taunt.textContent = '2000년 근처에 내려드렸습니다. 나머지는 하루 버튼으로!';
    renderDate();
  });

  s5NextBtn.addEventListener('click', () => goToStage(5));
  renderDate();

  /* =========================================================
   * STAGE 6: FINAL BOSS — RUNAWAY SUBMIT BUTTON
   * ======================================================= */
  const s6Arena = document.getElementById('s6-arena');
  const s6RealBtn = document.getElementById('s6-real-btn');
  const s6HpFill = document.getElementById('s6-hp-fill');
  const s6HpText = document.getElementById('s6-hp-text');
  const s6Taunt = document.getElementById('s6-taunt');

  let bossHp = 5;
  const decoyLabels = ['가입 취소', '처음부터 다시', '가입 완료(가짜)', '로그아웃', '돌아가기'];
  const hitMsgs = [
    '악! 한 대 맞았습니다! (가짜 버튼 소환!)',
    '으악! 손놀림이 예사롭지 않네요!',
    '잠깐만요, 진정하고 대화로 풀어요!',
    '체력 1 남았습니다... 마지막 일격!'
  ];

  function moveBossButton() {
    const pad = 12;
    const maxX = Math.max(pad, s6Arena.clientWidth - s6RealBtn.offsetWidth - pad);
    const maxY = Math.max(pad, s6Arena.clientHeight - s6RealBtn.offsetHeight - pad);
    const x = pad + Math.random() * (maxX - pad);
    const y = pad + Math.random() * (maxY - pad);
    s6RealBtn.style.left = `${x}px`;
    s6RealBtn.style.top = `${y}px`;
    s6RealBtn.style.transform = 'none';
  }

  function spawnDecoy() {
    const d = document.createElement('button');
    d.type = 'button';
    d.className = 'decoy-btn';
    d.textContent = decoyLabels[Math.floor(Math.random() * decoyLabels.length)];
    const x = 12 + Math.random() * Math.max(20, s6Arena.clientWidth - 130);
    const y = 12 + Math.random() * Math.max(20, s6Arena.clientHeight - 52);
    d.style.left = `${x}px`;
    d.style.top = `${y}px`;
    d.addEventListener('click', () => {
      addRage(1);
      d.remove();
      s6Taunt.textContent = '속으셨습니다! 빨간색 진짜 "가입 완료" 버튼을 잡으세요!';
    });
    s6Arena.appendChild(d);
  }

  s6RealBtn.addEventListener('click', () => {
    bossHp -= 1;
    s6HpText.textContent = `${bossHp} / 5`;
    s6HpFill.style.transform = `scaleX(${bossHp / 5})`;

    if (bossHp <= 0) {
      showVictory();
      return;
    }

    s6Taunt.textContent = hitMsgs[4 - bossHp] || '계속 잡으세요!';
    moveBossButton();
    spawnDecoy();
  });

  /* =========================================================
   * VICTORY ACTIONS (Copy & Restart)
   * ======================================================= */
  document.getElementById('v-copy').addEventListener('click', async () => {
    const grade = document.getElementById('v-grade').textContent;
    const label = document.getElementById('v-grade-label').textContent;
    const time = document.getElementById('v-time').textContent;
    const txt = `[지옥의 회원가입 클리어] 등급 ${grade} (${label}) · ${time} · 빡침 ${rageCount}회\n너도 가입할 수 있나 해 봐.`;
    await window.WonderLab.share({ title: '지옥의 회원가입', text: txt, url: new URL('./', window.location.href).href });
  });

  document.getElementById('v-restart').addEventListener('click', () => {
    window.location.reload();
  });
})();
