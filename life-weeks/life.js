/* 날짜 계산, 생명표, 학교·제도·평균 이정표. 한 줄은 만 나이 한 해, 한 칸은 생일부터 7일씩 52칸(남는 하루 이틀은 마지막 칸). */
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

export { EX, SEX_LABEL, SYNODIC, mid, addDays, daysBetween, birthdayAt, ageAt, exactAge, cellOf, cellRange, expectancy, schoolEntryYear, pensionAge, seollal, chuseok, countSaturdays, countYearly, countSummers, nextAfter, milestones };
