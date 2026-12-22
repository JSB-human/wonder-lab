(() => {
  /* ==============================================================
   * 내 인생을 주 단위로
   * 한 줄 = 만 나이 1년, 한 칸 = 그 해의 한 주(생일부터 7일씩, 52칸. 남는 1~2일은 마지막 칸에 포함)
   * ============================================================ */

  /* ---------- 통계: 국가데이터처 「2025년 생명표」 완전 생명표 기대여명 (0~100세) ---------- */
  const EX = {
    all: [84.04, 83.21, 82.23, 81.24, 80.24, 79.25, 78.25, 77.26, 76.27, 75.27, 74.28, 73.28, 72.29, 71.3, 70.3, 69.31, 68.33, 67.34, 66.36, 65.38, 64.39, 63.41, 62.43, 61.45, 60.47, 59.49, 58.51, 57.54, 56.56, 55.59, 54.62, 53.64, 52.67, 51.7, 50.73, 49.76, 48.79, 47.83, 46.86, 45.9, 44.94, 43.99, 43.03, 42.08, 41.13, 40.18, 39.23, 38.29, 37.35, 36.41, 35.47, 34.54, 33.62, 32.69, 31.78, 30.86, 29.95, 29.04, 28.14, 27.24, 26.35, 25.46, 24.57, 23.69, 22.81, 21.95, 21.08, 20.22, 19.37, 18.53, 17.69, 16.87, 16.05, 15.25, 14.46, 13.68, 12.92, 12.18, 11.44, 10.73, 10.03, 9.36, 8.72, 8.12, 7.55, 7, 6.49, 6, 5.55, 5.13, 4.74, 4.38, 4.04, 3.73, 3.45, 3.19, 2.95, 2.73, 2.53, 2.35, 2.19],
    male: [81.22, 80.39, 79.41, 78.42, 77.43, 76.43, 75.44, 74.45, 73.45, 72.46, 71.47, 70.47, 69.48, 68.48, 67.49, 66.5, 65.52, 64.53, 63.55, 62.57, 61.58, 60.6, 59.62, 58.65, 57.67, 56.7, 55.72, 54.75, 53.78, 52.81, 51.84, 50.88, 49.91, 48.94, 47.98, 47.02, 46.05, 45.1, 44.14, 43.19, 42.24, 41.29, 40.35, 39.4, 38.46, 37.52, 36.59, 35.66, 34.73, 33.8, 32.89, 31.97, 31.06, 30.16, 29.26, 28.37, 27.49, 26.61, 25.74, 24.87, 24.01, 23.16, 22.32, 21.48, 20.65, 19.83, 19.01, 18.2, 17.4, 16.6, 15.82, 15.06, 14.3, 13.56, 12.83, 12.12, 11.42, 10.74, 10.07, 9.42, 8.79, 8.19, 7.62, 7.08, 6.57, 6.09, 5.64, 5.22, 4.83, 4.47, 4.13, 3.82, 3.53, 3.27, 3.02, 2.8, 2.6, 2.41, 2.24, 2.08, 1.94],
    female: [86.86, 86.04, 85.05, 84.05, 83.06, 82.06, 81.07, 80.08, 79.08, 78.09, 77.09, 76.09, 75.1, 74.1, 73.11, 72.12, 71.14, 70.15, 69.17, 68.18, 67.2, 66.22, 65.23, 64.25, 63.27, 62.28, 61.3, 60.32, 59.34, 58.36, 57.38, 56.41, 55.43, 54.45, 53.47, 52.49, 51.52, 50.55, 49.57, 48.6, 47.63, 46.66, 45.7, 44.74, 43.77, 42.81, 41.85, 40.89, 39.94, 38.98, 38.03, 37.08, 36.13, 35.18, 34.24, 33.29, 32.35, 31.41, 30.47, 29.53, 28.59, 27.66, 26.72, 25.79, 24.86, 23.94, 23.02, 22.1, 21.19, 20.29, 19.39, 18.49, 17.61, 16.74, 15.88, 15.03, 14.19, 13.37, 12.56, 11.77, 11, 10.26, 9.55, 8.88, 8.24, 7.62, 7.04, 6.5, 5.99, 5.52, 5.08, 4.67, 4.3, 3.95, 3.64, 3.35, 3.09, 2.85, 2.63, 2.44, 2.26]
  };
  const SEX_LABEL = { all: '남녀 전체', male: '남자', female: '여자' };
  // 국가데이터처 2025년 혼인·이혼 통계 / 2025년 출생 통계
  const AVG_FIRST_MARRIAGE = { male: 33.9, female: 31.6 };
  const AVG_FIRST_CHILD = { male: 35.4, female: 33.2 };
  const SYNODIC = 29.530589;
  const DAY = 86400000;

  /* ---------- date helpers (local midnight; Korea has no DST) ---------- */
  const mid = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
  const daysBetween = (a, b) => Math.round((mid(b) - mid(a)) / DAY);
  function birthdayAt(dob, age) {
    // Feb 29 → Feb 28 in common years
    const y = dob.getFullYear() + age;
    const d = new Date(y, dob.getMonth(), dob.getDate());
    if (d.getMonth() !== dob.getMonth()) return new Date(y, dob.getMonth() + 1, 0);
    return d;
  }
  function ageAt(dob, date) {
    let a = date.getFullYear() - dob.getFullYear();
    if (birthdayAt(dob, a) > date) a--;
    return a;
  }
  /** fractional age in years */
  function exactAge(dob, date) {
    const a = ageAt(dob, date);
    const b0 = birthdayAt(dob, a);
    const b1 = birthdayAt(dob, a + 1);
    return a + daysBetween(b0, date) / daysBetween(b0, b1);
  }
  function cellOf(dob, date) {
    const y = ageAt(dob, date);
    const w = Math.min(51, Math.floor(daysBetween(birthdayAt(dob, y), date) / 7));
    return { y, w };
  }
  function cellRange(dob, y, w) {
    const b = birthdayAt(dob, y);
    const start = addDays(b, w * 7);
    const end = w === 51 ? addDays(birthdayAt(dob, y + 1), -1) : addDays(start, 6);
    return { start, end };
  }
  function expectancy(sex, age) {
    const t = EX[sex] || EX.all;
    if (age >= 100) return t[100];
    const i = Math.floor(age);
    const f = age - i;
    return t[i] * (1 - f) + t[i + 1] * f;
  }

  /* ---------- school entry (초·중등교육법 제13조, 2009학년도부터 1~2월생 같은 해 입학) ---------- */
  function schoolEntryYear(dob) {
    const y = dob.getFullYear();
    const early = dob.getMonth() <= 1; // Jan–Feb
    return early && y <= 2002 ? y + 6 : y + 7;
  }
  function pensionAge(birthYear) {
    if (birthYear <= 1952) return 60;
    if (birthYear <= 1956) return 61;
    if (birthYear <= 1960) return 62;
    if (birthYear <= 1964) return 63;
    if (birthYear <= 1968) return 64;
    return 65;
  }

  /* ---------- lunar holidays via astronomy (Meeus: new moon ch.49, solar longitude ch.25) ---------- */
  const D2R = Math.PI / 180;
  function newMoonJDE(k) {
    const T = k / 1236.85;
    let jde = 2451550.09766 + 29.530588861 * k + 0.00015437 * T * T - 0.00000015 * T ** 3 + 0.00000000073 * T ** 4;
    const E = 1 - 0.002516 * T - 0.0000074 * T * T;
    const M = (2.5534 + 29.1053567 * k - 0.0000014 * T * T) * D2R;
    const Mp = (201.5643 + 385.81693528 * k + 0.0107582 * T * T + 0.00001238 * T ** 3) * D2R;
    const F = (160.7108 + 390.67050284 * k - 0.0016118 * T * T) * D2R;
    const Om = (124.7746 - 1.56375588 * k + 0.0020672 * T * T) * D2R;
    jde += -0.4072 * Math.sin(Mp) + 0.17241 * E * Math.sin(M) + 0.01608 * Math.sin(2 * Mp) + 0.01039 * Math.sin(2 * F)
      + 0.00739 * E * Math.sin(Mp - M) - 0.00514 * E * Math.sin(Mp + M) + 0.00208 * E * E * Math.sin(2 * M)
      - 0.00111 * Math.sin(Mp - 2 * F) - 0.00057 * Math.sin(Mp + 2 * F) + 0.00056 * E * Math.sin(2 * Mp + M)
      - 0.00042 * Math.sin(3 * Mp) + 0.00042 * E * Math.sin(M + 2 * F) + 0.00038 * E * Math.sin(M - 2 * F)
      - 0.00024 * E * Math.sin(2 * Mp - M) - 0.00017 * Math.sin(Om);
    return jde;
  }
  const jdToMs = (jd) => (jd - 2440587.5) * DAY;
  const msToJd = (ms) => ms / DAY + 2440587.5;
  function sunLon(jd) {
    const T = (jd - 2451545) / 36525;
    const L0 = 280.46646 + 36000.76983 * T;
    const M = (357.52911 + 35999.05029 * T) * D2R;
    const C = (1.914602 - 0.004817 * T) * Math.sin(M) + 0.019993 * Math.sin(2 * M) + 0.000289 * Math.sin(3 * M);
    const om = (125.04 - 1934.136 * T) * D2R;
    const l = L0 + C - 0.00569 - 0.00478 * Math.sin(om);
    return ((l % 360) + 360) % 360;
  }
  function solarTerm(year, lon, month, day) {
    let jd = msToJd(Date.UTC(year, month - 1, day));
    for (let i = 0; i < 50; i++) {
      const d = ((lon - sunLon(jd) + 540) % 360) - 180;
      jd += (d / 360) * 365.2422;
      if (Math.abs(d) < 1e-6) break;
    }
    return jd;
  }
  const kstDayUTC = (jd) => { const d = new Date(jdToMs(jd) + 9 * 3600000); return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()); };
  function lunarMonthStart(termJd) {
    const tDay = kstDayUTC(termJd);
    let k = Math.floor((termJd - 2451550.09766) / 29.530588861) + 1;
    while (kstDayUTC(newMoonJDE(k)) > tDay) k--;
    return kstDayUTC(newMoonJDE(k));
  }
  const utcToLocal = (ms) => { const d = new Date(ms); return new Date(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()); };
  const holidayCache = new Map();
  function seollal(y) {
    const k = `s${y}`;
    if (!holidayCache.has(k)) holidayCache.set(k, utcToLocal(lunarMonthStart(solarTerm(y, 330, 2, 19)))); // 1월 = 우수가 든 달
    return holidayCache.get(k);
  }
  function chuseok(y) {
    const k = `c${y}`;
    if (!holidayCache.has(k)) holidayCache.set(k, utcToLocal(lunarMonthStart(solarTerm(y, 180, 9, 23)) + 14 * DAY)); // 8월 = 추분이 든 달
    return holidayCache.get(k);
  }

  /* ---------- counting ---------- */
  function countSaturdays(from, to) {
    // Saturdays strictly after `from` and up to `to`
    const days = daysBetween(from, to);
    if (days <= 0) return 0;
    const toSat = (6 - from.getDay() + 7) % 7 || 7;
    if (toSat > days) return 0;
    return 1 + Math.floor((days - toSat) / 7);
  }
  function countYearly(from, to, dateOf) {
    let n = 0;
    for (let y = from.getFullYear(); y <= to.getFullYear(); y++) {
      const d = dateOf(y);
      if (d > from && d <= to) n++;
    }
    return n;
  }
  function countSummers(from, to) {
    // whole summers (6/1–8/31) still ahead; the current one counts if it hasn't ended
    let n = 0;
    for (let y = from.getFullYear(); y <= to.getFullYear(); y++) {
      const s = new Date(y, 5, 1);
      const e = new Date(y, 7, 31);
      if (e >= from && s <= to) n++;
    }
    return n;
  }
  function nextAfter(from, dateOf) {
    for (let y = from.getFullYear(); y < from.getFullYear() + 3; y++) { const d = dateOf(y); if (d > from) return d; }
    return null;
  }

  /* ---------- milestones ---------- */
  function milestones(dob, sex) {
    const out = [];
    const by = dob.getFullYear();
    const at = (age) => birthdayAt(dob, Math.floor(age));
    const atFrac = (age) => addDays(birthdayAt(dob, Math.floor(age)), Math.round((age % 1) * 365.2425));
    const entry = schoolEntryYear(dob);
    out.push({ date: new Date(entry, 2, 2), label: '초등학교 입학', note: `${entry}년 3월, 법이 정한 기본 입학 시기`, layer: 'school' });
    out.push({ date: new Date(entry + 6, 2, 2), label: '중학교 입학', note: '초등학교 6년 뒤', layer: 'school' });
    out.push({ date: new Date(entry + 9, 2, 2), label: '고등학교 입학', note: '중학교 3년 뒤', layer: 'school' });
    const examYear = entry + 11;
    if (examYear >= 1993) {
      out.push({ date: new Date(examYear, 10, 15), label: '대학수학능력시험', note: `고3, ${examYear}년 11월 중순 무렵 (해마다 날짜가 조금씩 달라요)`, layer: 'school' });
    } else {
      out.push({ date: new Date(examYear, 11, 1), label: '대학 입학시험', note: `고3 겨울 무렵 (${examYear >= 1982 ? '학력고사' : '예비고사'} 시절, 대략적인 시기)`, layer: 'school' });
    }
    out.push({ date: new Date(entry + 12, 1, 15), label: '고등학교 졸업', note: `${entry + 12}년 2월 무렵`, layer: 'school' });
    // 그때의 법 기준으로: 선거권 20세 → 19세(2005.8.4) → 18세(2020.1.14), 성년 20세 → 19세(2013.7.1)
    const firstAge = (ages, ruleAt) => { for (const a of ages) if (a >= ruleAt(at(a))) return a; return ages[ages.length - 1]; };
    const voteAge = firstAge([18, 19, 20], (d) => (d >= new Date(2020, 0, 14) ? 18 : d >= new Date(2005, 7, 4) ? 19 : 20));
    out.push({ date: at(voteAge), label: `만 ${voteAge}세 · 선거권`, note: voteAge === 18 ? '2020년부터 만 18세에 투표할 수 있어요 (공직선거법)' : `그때 법 기준 (지금은 만 18세)`, layer: 'law' });
    const adultAge = firstAge([19, 20], (d) => (d >= new Date(2013, 6, 1) ? 19 : 20));
    out.push({ date: at(adultAge), label: `만 ${adultAge}세 · 법적 성년`, note: adultAge === 19 ? '민법 기준 (2013년 7월부터 만 19세)' : '그때 민법 기준 (2013년 7월부터는 만 19세)', layer: 'law' });
    const sexes = sex === 'all' ? ['female', 'male'] : [sex];
    for (const s of sexes) {
      const tag = sex === 'all' ? (s === 'male' ? ' (남)' : ' (여)') : '';
      out.push({ date: atFrac(AVG_FIRST_MARRIAGE[s]), label: `평균 첫 결혼 나이${tag}`, note: `2025년 평균 초혼 연령 ${AVG_FIRST_MARRIAGE[s]}세 · 통계일 뿐 정답이 아니에요`, layer: 'avg' });
      out.push({ date: atFrac(AVG_FIRST_CHILD[s]), label: `평균 첫아이를 맞는 나이${tag}`, note: `2025년 첫째아 ${s === 'male' ? '아버지' : '어머니'} 평균 ${AVG_FIRST_CHILD[s]}세`, layer: 'avg' });
    }
    out.push({ date: at(60), label: '만 60세 · 법정 정년', note: '고령자고용법: 정년은 60세 이상으로 정해야 해요', layer: 'law' });
    const pa = pensionAge(by);
    out.push({ date: at(pa), label: `만 ${pa}세 · 국민연금 받기 시작`, note: `${by}년생 노령연금 지급 개시 나이 (가입 10년 이상일 때)`, layer: 'law' });
    out.push({ date: at(65), label: '만 65세 · 경로우대', note: '노인복지법상 지하철 무임승차 등 경로우대 나이', layer: 'law' });
    return out.sort((a, b) => a.date - b.date);
  }

  const LOGIC = { EX, birthdayAt, ageAt, exactAge, cellOf, cellRange, expectancy, schoolEntryYear, pensionAge, seollal, chuseok, countSaturdays, countYearly, countSummers, milestones };
  if (typeof window === 'undefined') { module.exports = LOGIC; return; }

  /* ==============================================================
   * UI
   * ============================================================ */
  const KEY = 'wonderlab:life-weeks';
  const EXAMPLE_DOB = '1990-05-01';
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const $ = (id) => document.getElementById(id);
  const fmt = (n) => Math.round(n).toLocaleString('ko-KR');
  const fmtD = (d) => `${d.getFullYear()}.${d.getMonth() + 1}.${d.getDate()}`;
  const fmtDK = (d) => `${d.getFullYear()}년 ${d.getMonth() + 1}월 ${d.getDate()}일`;
  const css = (name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();

  function loadStore() {
    try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; }
  }
  let store = loadStore();
  store.mine = Array.isArray(store.mine) ? store.mine : [];
  function saveStore() { try { localStorage.setItem(KEY, JSON.stringify(store)); } catch { /* private mode */ } }

  const dobIn = $('dob');
  const todayStr = (() => { const t = new Date(); return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`; })();
  dobIn.max = todayStr;
  if (store.dob) dobIn.value = store.dob;
  if (store.sex) document.querySelector(`input[name="sex"][value="${store.sex}"]`)?.click();
  if (store.basis) document.querySelector(`input[name="basis"][value="${store.basis}"]`)?.click();
  const layers = { school: true, avg: true, law: true, mine: true, ...(store.layers || {}) };
  for (const b of document.querySelectorAll('.layer')) b.setAttribute('aria-pressed', String(layers[b.dataset.layer]));

  const parseDate = (s) => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || ''); return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null; };

  let M = null; // model for current render
  function buildModel() {
    const today = mid(new Date());
    let dob = parseDate(dobIn.value);
    let example = false;
    if (!dob || dob > today || today.getFullYear() - dob.getFullYear() > 120) { dob = parseDate(EXAMPLE_DOB); example = true; }
    const sex = document.querySelector('input[name="sex"]:checked').value;
    const basis = document.querySelector('input[name="basis"]:checked').value;
    const age = exactAge(dob, today);
    const ex = expectancy(sex, age);
    const statEnd = addDays(today, Math.round(ex * 365.2425));
    const statEndAge = age + ex;
    let end;
    let rows;
    if (basis === 'stat') { end = statEnd; rows = Math.ceil(statEndAge); } else { end = birthdayAt(dob, +basis); rows = +basis; }
    rows = Math.max(rows, Math.floor(age) + 1);
    const now = cellOf(dob, today);
    const ms = milestones(dob, sex).filter((m) => m.date >= dob);
    ms.push({ date: statEnd, label: '통계상 평균에 닿는 때', note: `2025년 생명표 · 지금 만 ${Math.floor(age)}세 ${SEX_LABEL[sex]} 기대여명 ${ex.toFixed(1)}년`, layer: 'avg', end: true });
    const mine = example ? [] : store.mine.map((m, i) => ({ date: parseDate(m.d), label: m.label, note: '내 이정표', layer: 'mine', idx: i })).filter((m) => m.date && m.date >= dob);
    const all = [...ms, ...mine].sort((a, b) => a.date - b.date);
    return { today, dob, example, sex, basis, age, ex, statEnd, statEndAge, end, rows, now, all };
  }

  /* ---------- summary ---------- */
  function renderSummary() {
    const { today, dob, age, ex, end, basis, sex, statEndAge, example } = M;
    $('example-banner').hidden = !example;
    const daysLived = daysBetween(dob, today);
    const weeksLived = Math.floor(daysLived / 7);
    $('s-weeks').textContent = `${fmt(weeksLived)}주`;
    $('s-now').textContent = `이번 주는 내 인생의 ${fmt(weeksLived + 1)}번째 주 · 만 ${Math.floor(age)}세의 ${M.now.w + 1}번째 주`;
    const leftDays = Math.max(0, daysBetween(today, end));
    const leftWeeks = Math.floor(leftDays / 7);
    $('s-left-label').textContent = basis === 'stat' ? '평균대로라면 앞으로' : `${basis}세까지라면 앞으로`;
    if (leftDays <= 0) {
      $('s-left').textContent = '이미 넘어섰어요';
      $('s-left-sub').textContent = '여기부터는 모두 덤으로 받은 주예요. 멋져요.';
    } else {
      $('s-left').textContent = `${fmt(leftWeeks)}주`;
      $('s-left-sub').textContent = `약 ${(leftDays / 365.2425).toFixed(1)}년 · ${fmtD(end)} 무렵까지`;
    }
    const total = daysLived + leftDays;
    $('s-bar').style.width = `${total ? (daysLived / total) * 100 : 100}%`;
    const birthEx = EX[sex][0];
    $('s-basis').innerHTML = `2025년 생명표에서 <strong>${SEX_LABEL[sex]}</strong>의 기대수명(0세)은 <strong>${birthEx.toFixed(1)}년</strong>이지만, 이미 만 ${Math.floor(age)}세까지 온 사람은 평균 <strong>${ex.toFixed(1)}년</strong>을 더 살아 약 <strong>${statEndAge.toFixed(1)}세</strong>에 닿아요. 그만큼 살아온 시간이 이미 위험 몇 가지를 지나왔다는 뜻이에요. 이 숫자는 <strong>평균일 뿐, 한 사람의 앞날을 예측하지 않아요.</strong>${basis !== 'stat' ? ` 지금 달력은 ${basis}세 기준으로 그렸어요.` : ''}`;
  }

  /* ---------- grid ---------- */
  const canvas = $('grid');
  const ctx = canvas.getContext('2d');
  const wrap = $('grid-wrap');
  const tip = $('tip');
  let G = { pad: 34, top: 18, cell: 10, box: 8, w: 0, h: 0 };
  let cursor = null; // {y,w} for keyboard / tap
  const colors = {};
  function readColors() {
    for (const k of ['lived', 'future', 'accent', 'e1', 'e2', 'e3', 'school', 'avg', 'law', 'mine', 'muted', 'ink', 'card']) colors[k] = css(`--${k}`);
  }
  function mix(hex, amt) {
    // blend toward white (amt 0..1)
    const n = parseInt(hex.slice(1), 16);
    const r = (n >> 16) & 255;
    const g = (n >> 8) & 255;
    const b = n & 255;
    const f = (c) => Math.round(c + (255 - c) * amt);
    return `rgb(${f(r)},${f(g)},${f(b)})`;
  }
  function stageOf(dob, y, w) {
    if (!layers.school) return null;
    const entry = schoolEntryYear(dob);
    const { start } = cellRange(dob, y, w);
    const t = start;
    if (t >= new Date(entry, 2, 1) && t < new Date(entry + 6, 2, 1)) return 'e1';
    if (t >= new Date(entry + 6, 2, 1) && t < new Date(entry + 9, 2, 1)) return 'e2';
    if (t >= new Date(entry + 9, 2, 1) && t < new Date(entry + 12, 2, 1)) return 'e3';
    return null;
  }
  function layout() {
    const W = wrap.clientWidth;
    const pad = W < 420 ? 28 : 38;
    const cell = Math.max(4, Math.floor(((W - pad - 4) / 52) * 100) / 100);
    const gap = cell >= 9 ? 2 : 1;
    G = { pad, top: 18, cell, box: cell - gap, w: W, h: 18 + M.rows * cell + 6 };
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(G.h * dpr);
    canvas.style.height = `${G.h}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  let msByCell = new Map();
  function indexMilestones() {
    msByCell = new Map();
    for (const m of M.all) {
      if (!layers[m.layer]) continue;
      const c = cellOf(M.dob, m.date);
      if (c.y >= M.rows) continue;
      const k = `${c.y}:${c.w}`;
      if (!msByCell.has(k)) msByCell.set(k, []);
      msByCell.get(k).push(m);
    }
  }
  function cellXY(y, w) { return { x: G.pad + w * G.cell, y: G.top + y * G.cell }; }
  function drawCell(y, w, pulse = null) {
    const { dob, now, end } = M;
    const { x, y: py } = cellXY(y, w);
    const isPast = y < now.y || (y === now.y && w < now.w);
    const isNow = y === now.y && w === now.w;
    const { start } = cellRange(dob, y, w);
    const beyond = start > end;
    const st = stageOf(dob, y, w);
    if (pulse !== null) ctx.clearRect(x, py, G.box, G.box);
    let fill;
    if (isNow) fill = colors.accent;
    else if (isPast) fill = st ? colors[st] : colors.lived;
    else if (beyond) fill = null;
    else fill = st ? mix(colors[st], 0.68) : colors.future;
    const r = Math.min(2, G.box / 4);
    if (fill) {
      ctx.fillStyle = fill;
      if (isNow && pulse) ctx.globalAlpha = 0.45 + 0.55 * pulse;
      roundRect(x, py, G.box, G.box, r);
      ctx.fill();
      ctx.globalAlpha = 1;
    } else {
      ctx.strokeStyle = colors.future;
      ctx.lineWidth = 1;
      roundRect(x + 0.5, py + 0.5, G.box - 1, G.box - 1, r);
      ctx.stroke();
    }
    const ms = msByCell.get(`${y}:${w}`);
    if (ms) {
      const m = ms[ms.length - 1];
      ctx.strokeStyle = colors[m.layer];
      ctx.lineWidth = G.cell >= 8 ? 2 : 1.5;
      if (m.end) ctx.setLineDash([2, 2]);
      ctx.beginPath();
      ctx.arc(x + G.box / 2, py + G.box / 2, G.box / 2 + 0.5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }
  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }
  function drawGrid() {
    layout();
    indexMilestones();
    ctx.clearRect(0, 0, G.w, G.h);
    ctx.font = `600 ${G.cell >= 8 ? 10 : 9}px "IBM Plex Mono", monospace`;
    ctx.fillStyle = colors.muted;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'right';
    for (let y = 0; y < M.rows; y++) {
      if (y % 5 === 0) ctx.fillText(`${y}`, G.pad - 6, G.top + y * G.cell + G.box / 2);
      for (let w = 0; w < 52; w++) drawCell(y, w);
    }
    ctx.textAlign = 'left';
    ctx.fillText('1주', G.pad, 8);
    ctx.textAlign = 'right';
    ctx.fillText('52주', G.pad + 52 * G.cell - 1, 8);
    ctx.textAlign = 'center';
    ctx.fillText('만 나이 →', G.w / 2 + G.pad / 2, 8);
    if (cursor) drawCursor();
    canvas.setAttribute('aria-label', `인생 주간 달력: ${M.rows}줄 × 52칸. 지금까지 ${fmt(daysBetween(M.dob, M.today) / 7)}주를 지나왔고, 이번 주는 만 ${M.now.y}세의 ${M.now.w + 1}번째 주예요.`);
  }
  function drawCursor() {
    const { x, y } = cellXY(cursor.y, cursor.w);
    ctx.strokeStyle = colors.ink;
    ctx.lineWidth = 2;
    ctx.strokeRect(x - 2, y - 2, G.box + 4, G.box + 4);
  }

  /* pulse only the current cell */
  let raf = 0;
  function pulseLoop(t) {
    drawCell(M.now.y, M.now.w, (Math.sin(t / 380) + 1) / 2);
    if (cursor && cursor.y === M.now.y && cursor.w === M.now.w) drawCursor();
    raf = requestAnimationFrame(pulseLoop);
  }
  function startPulse() {
    cancelAnimationFrame(raf);
    if (!reduceMotion.matches) raf = requestAnimationFrame(pulseLoop);
  }

  /* tooltip */
  function cellAtPoint(px, py) {
    const w = Math.floor((px - G.pad) / G.cell);
    const y = Math.floor((py - G.top) / G.cell);
    if (w < 0 || w > 51 || y < 0 || y >= M.rows) return null;
    return { y, w };
  }
  function describe(c) {
    const { start, end } = cellRange(M.dob, c.y, c.w);
    const isPast = c.y < M.now.y || (c.y === M.now.y && c.w < M.now.w);
    const isNow = c.y === M.now.y && c.w === M.now.w;
    const status = isNow ? '바로 이번 주' : isPast ? '지나온 주' : start > M.end ? '평균 너머의 주' : '앞으로의 주';
    const idx = c.y * 52 + c.w + 1;
    return { start, end, status, idx, ms: msByCell.get(`${c.y}:${c.w}`) || [] };
  }
  function showTip(c, anchorX, anchorY) {
    const d = describe(c);
    tip.innerHTML = '';
    const s = document.createElement('strong');
    s.textContent = `만 ${c.y}세 · ${c.w + 1}번째 주`;
    const dt = document.createElement('div');
    dt.className = 'tip__date';
    dt.textContent = `${fmtD(d.start)} – ${fmtD(d.end)}`;
    const st = document.createElement('div');
    st.textContent = d.status;
    tip.append(s, dt, st);
    if (d.ms.length) {
      const ul = document.createElement('ul');
      for (const m of d.ms) {
        const li = document.createElement('li');
        const i = document.createElement('i');
        i.style.setProperty('--c', colors[m.layer]);
        const t = document.createElement('span');
        t.textContent = m.label;
        li.append(i, t);
        ul.appendChild(li);
      }
      tip.appendChild(ul);
    }
    tip.hidden = false;
    const tw = tip.offsetWidth;
    const th = tip.offsetHeight;
    let left = anchorX + 14;
    if (left + tw > G.w) left = Math.max(0, anchorX - tw - 14);
    let top = anchorY - th - 12;
    if (top < 0) top = anchorY + 18;
    tip.style.left = `${left}px`;
    tip.style.top = `${top}px`;
    $('grid-live').textContent = `만 ${c.y}세 ${c.w + 1}번째 주, ${fmtDK(d.start)}부터 ${fmtDK(d.end)}까지, ${d.status}${d.ms.length ? `, ${d.ms.map((m) => m.label).join(', ')}` : ''}`;
  }
  function hideTip() { tip.hidden = true; }
  canvas.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    const r = canvas.getBoundingClientRect();
    const c = cellAtPoint(e.clientX - r.left, e.clientY - r.top);
    if (c) showTip(c, e.clientX - r.left, e.clientY - r.top); else hideTip();
  });
  canvas.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') hideTip(); });
  canvas.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse') return;
    const r = canvas.getBoundingClientRect();
    const c = cellAtPoint(e.clientX - r.left, e.clientY - r.top);
    if (c) { const p = cellXY(c.y, c.w); showTip(c, p.x + G.box / 2, p.y); } else hideTip();
  });
  document.addEventListener('pointerdown', (e) => { if (e.target !== canvas && !tip.hidden) hideTip(); });
  canvas.addEventListener('focus', () => {
    try { if (!canvas.matches(':focus-visible')) return; } catch { /* old browsers */ }
    if (!cursor) cursor = { ...M.now };
    drawGrid();
    const p = cellXY(cursor.y, cursor.w);
    showTip(cursor, p.x + G.box / 2, p.y);
  });
  canvas.addEventListener('blur', () => { cursor = null; hideTip(); drawGrid(); });
  canvas.addEventListener('keydown', (e) => {
    if (!cursor) return;
    const step = { ArrowLeft: [0, -1], ArrowRight: [0, 1], ArrowUp: [-1, 0], ArrowDown: [1, 0], PageUp: [-5, 0], PageDown: [5, 0] }[e.key];
    if (e.key === 'Home') { cursor = { ...M.now }; } else if (!step) return;
    else {
      cursor = { y: Math.max(0, Math.min(M.rows - 1, cursor.y + step[0])), w: Math.max(0, Math.min(51, cursor.w + step[1])) };
    }
    e.preventDefault();
    drawGrid();
    const p = cellXY(cursor.y, cursor.w);
    showTip(cursor, p.x + G.box / 2, p.y);
  });
  function focusCell(date) {
    const c = cellOf(M.dob, date);
    if (c.y >= M.rows) return;
    cursor = c;
    canvas.focus({ preventScroll: true });
    drawGrid();
    const p = cellXY(c.y, c.w);
    showTip(c, p.x + G.box / 2, p.y);
    const r = canvas.getBoundingClientRect();
    const absY = r.top + window.scrollY + p.y;
    window.scrollTo({ top: absY - window.innerHeight / 2, behavior: reduceMotion.matches ? 'auto' : 'smooth' });
  }

  /* ---------- milestone list ---------- */
  const TAG = { school: ['tag--school', '학교'], avg: ['tag--avg', '평균'], law: ['tag--law', '제도'], mine: ['tag--mine', '내 것'] };
  function renderMilestones() {
    const list = $('ms-list');
    list.innerHTML = '';
    for (const m of M.all) {
      if (!layers[m.layer]) continue;
      const li = document.createElement('li');
      const past = m.date <= M.today;
      li.className = `ms${past ? ' ms--past' : ''}`;
      li.style.setProperty('--c', colors[m.layer]);
      const dot = document.createElement('span');
      dot.className = 'ms__dot';
      const main = document.createElement('div');
      main.className = 'ms__main';
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'ms__btn';
      btn.textContent = m.label;
      btn.addEventListener('click', () => focusCell(m.date));
      const tag = document.createElement('span');
      tag.className = `tag ${TAG[m.layer][0]}`;
      tag.textContent = TAG[m.layer][1];
      const note = document.createElement('span');
      note.className = 'ms__note';
      note.textContent = m.note;
      main.append(btn, ' ', tag, note);
      const when = document.createElement('span');
      when.className = 'ms__when mono';
      const age = ageAt(M.dob, m.date);
      const diffW = Math.round(daysBetween(M.today, m.date) / 7);
      when.textContent = `${fmtD(m.date)} · 만 ${age}세`;
      const rel = document.createElement('span');
      rel.style.display = 'block';
      rel.textContent = diffW === 0 ? '이번 주' : diffW > 0 ? `${fmt(diffW)}주 뒤` : `${fmt(-diffW)}주 전`;
      when.appendChild(rel);
      if (m.layer === 'mine') {
        const del = document.createElement('button');
        del.type = 'button';
        del.className = 'ms__del';
        del.textContent = '지우기';
        del.setAttribute('aria-label', `${m.label} 이정표 지우기`);
        del.addEventListener('click', () => { store.mine.splice(m.idx, 1); saveStore(); render(); });
        when.appendChild(del);
      }
      li.append(dot, main, when);
      list.appendChild(li);
    }
  }
  $('add-form').addEventListener('submit', (e) => {
    e.preventDefault();
    if (M.example) { window.WonderLab?.toast('먼저 위에 내 생년월일을 넣어 주세요.'); dobIn.focus(); return; }
    const d = parseDate($('add-date').value);
    const label = $('add-label').value.trim();
    if (!d || !label) return;
    if (d < M.dob) { window.WonderLab?.toast('태어난 날보다 앞선 날짜예요.'); return; }
    if (store.mine.length >= 40) { window.WonderLab?.toast('이정표는 40개까지 저장할 수 있어요.'); return; }
    store.mine.push({ d: $('add-date').value, label });
    saveStore();
    $('add-label').value = '';
    render();
    window.WonderLab?.toast(`"${label}"을(를) 달력에 표시했어요.`);
  });

  /* ---------- stat cards ---------- */
  function card(icon, label, num, note) {
    const el = document.createElement('div');
    el.className = 'stat';
    el.innerHTML = '<span class="stat__icon" aria-hidden="true"></span><span class="stat__label"></span><strong class="stat__num mono"></strong><span class="stat__note"></span>';
    el.children[0].textContent = icon;
    el.children[1].textContent = label;
    el.children[2].textContent = num;
    el.children[3].textContent = note;
    return el;
  }
  function renderCards() {
    const { today, end, dob, basis } = M;
    const left = $('left-cards');
    left.innerHTML = '';
    const ahead = end > today;
    $('left-lead').textContent = ahead
      ? `${basis === 'stat' ? '통계상 평균' : `${basis}세`}까지(${fmtD(end)} 무렵) 남은 횟수예요. 적다고 느껴지면, 하나하나가 그만큼 귀하다는 뜻이에요.`
      : '선택한 기준을 이미 넘어섰어요. 오늘부터의 모든 날이 덤이에요.';
    if (ahead) {
      const sat = countSaturdays(today, end);
      const nextSeol = nextAfter(today, seollal);
      const nextChu = nextAfter(today, chuseok);
      left.append(
        card('🗓️', '남은 주말', `${fmt(sat)}번`, '토요일 기준으로 센 주말 수'),
        card('🌞', '남은 여름', `${countSummers(today, end)}번`, '6~8월을 한 번으로, 지금 여름이면 포함'),
        card('🌕', '남은 보름달', `약 ${fmt(daysBetween(today, end) / SYNODIC)}번`, '삭망월 29.53일마다 한 번'),
        card('🧧', '남은 설날', `${countYearly(today, end, seollal)}번`, nextSeol ? `다음 설날: ${fmtD(nextSeol)}` : ''),
        card('🌾', '남은 추석', `${countYearly(today, end, chuseok)}번`, nextChu ? `다음 추석: ${fmtD(nextChu)}` : ''),
        card('🎂', '남은 생일', `${countYearly(today, end, (y) => birthdayAt(dob, y - dob.getFullYear()))}번`, `다음 생일까지 ${daysBetween(today, nextAfter(today, (y) => birthdayAt(dob, y - dob.getFullYear())))}일`)
      );
    }
    const past = $('past-cards');
    past.innerHTML = '';
    const days = daysBetween(dob, today);
    const minutes = days * 1440;
    const big = (n) => {
      if (n >= 1e8) return `약 ${(n / 1e8).toFixed(1)}억`;
      if (n >= 1e4) return `약 ${fmt(n / 1e4)}만`;
      return fmt(n);
    };
    past.append(
      card('📅', '살아온 날', `${fmt(days)}일`, `${fmt(days / 7)}주, 그리고 ${days % 7}일`),
      card('🌕', '함께한 보름달', `약 ${fmt(days / SYNODIC)}번`, '흐린 날에도 달은 차고 기울었어요'),
      card('💓', '심장이 뛴 횟수', `${big(minutes * 80)}번`, '평생 평균 분당 80회로 가정한 어림값'),
      card('🌬️', '숨 쉰 횟수', `${big(minutes * 16)}번`, '분당 16회로 가정한 어림값'),
      card('😴', '잠으로 보낸 시간', `약 ${(days / 3 / 365.2425).toFixed(1)}년`, '하루 8시간 잤다고 가정'),
      card('🌍', '태양 둘레를 돈 거리', `약 ${big((days / 365.2425) * 9.4e8)} km`, '지구 공전 궤도 한 바퀴 약 9억 4천만 km')
    );
  }

  /* ---------- share ---------- */
  function shareText() {
    const weeks = Math.floor(daysBetween(M.dob, M.today) / 7);
    let t = `나는 지금까지 ${fmt(weeks)}주를 살았어요. 이번 주는 내 인생의 ${fmt(weeks + 1)}번째 주.`;
    if ($('share-dob').checked && !M.example) t += ` (${fmtDK(M.dob)}생)`;
    return `${t} 한 칸에 한 주씩, 내 인생 달력을 그려 봤어요.`;
  }
  function renderShare() { $('share-preview').textContent = shareText(); }
  $('share-dob').addEventListener('change', renderShare);
  $('btn-share').addEventListener('click', () => {
    if (M.example) { window.WonderLab?.toast('먼저 위에 내 생년월일을 넣어 주세요. 지금은 예시예요.'); dobIn.focus(); return; }
    window.WonderLab?.share({ title: document.title, text: shareText(), url: location.href.split('#')[0] });
  });

  /* ---------- wiring ---------- */
  function render() {
    readColors();
    M = buildModel();
    if (cursor && cursor.y >= M.rows) cursor = null;
    renderSummary();
    drawGrid();
    startPulse();
    renderMilestones();
    renderCards();
    renderShare();
  }
  function persistInputs() {
    const dob = parseDate(dobIn.value);
    if (dob && dob <= new Date() && dob.getFullYear() >= 1900) store.dob = dobIn.value;
    store.sex = document.querySelector('input[name="sex"]:checked').value;
    store.basis = document.querySelector('input[name="basis"]:checked').value;
    store.layers = layers;
    saveStore();
  }
  dobIn.addEventListener('change', () => { persistInputs(); render(); });
  dobIn.addEventListener('input', () => { if (parseDate(dobIn.value)) { persistInputs(); render(); } });
  for (const r of document.querySelectorAll('input[name="sex"], input[name="basis"]')) r.addEventListener('change', () => { persistInputs(); render(); });
  for (const b of document.querySelectorAll('.layer')) {
    b.addEventListener('click', () => {
      layers[b.dataset.layer] = !layers[b.dataset.layer];
      b.setAttribute('aria-pressed', String(layers[b.dataset.layer]));
      persistInputs();
      drawGrid();
      renderMilestones();
    });
  }
  $('btn-forget').addEventListener('click', () => {
    try { localStorage.removeItem(KEY); } catch { /* ignore */ }
    store = { mine: [] };
    dobIn.value = '';
    render();
    window.WonderLab?.toast('이 기기에 저장한 생년월일과 이정표를 지웠어요.');
  });
  let rt = 0;
  let lastW = wrap.clientWidth;
  new ResizeObserver(() => {
    if (wrap.clientWidth === lastW) return;
    lastW = wrap.clientWidth;
    clearTimeout(rt);
    rt = setTimeout(() => { if (M) drawGrid(); }, 80);
  }).observe(wrap);
  reduceMotion.addEventListener?.('change', () => { drawGrid(); startPulse(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) cancelAnimationFrame(raf); else startPulse(); });

  render();
})();
