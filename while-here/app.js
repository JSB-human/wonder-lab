import { $, $$, clamp, loop, audio, reduced } from '../lib/kit.js';
import { YEAR, DAY, MOON_DISTANCE, SOURCES, GROUPS, METRICS, body, nf, fmtNum, fmtRate, fmtDuration, fmtClock, valueText, compareText } from './data.js';
import { makeBoard, SPIN } from './flaps.js';
import { HUE, paintBack, paintFront, paintTrain } from './scene.js';
import { makeStage, icon, SHORT } from './stage.js';

const boardEl = $('#board'), cv = $('#flaps'), rowsEl = $('#rows'), say = $('#say'), ticket = $('#ticket'), train = $('#train'), B = makeBoard(cv);
let group = 'body', sel = 0, list = METRICS.filter((m) => m.group === group), hor = 0, roofH = 60, one = false;
const G = () => GROUPS.find((g) => g.id === group), rate = (id) => METRICS.find((m) => m.id === id).rate();

/* ---------- 시간: 시각으로 세므로 다른 탭에 가 있어도 흐른다 ---------- */
let startAt = Date.now(), pausedAt = 0, pausedTotal = 0, offsetSec = 0;
const elapsed = () => Math.max(0, ((pausedAt || Date.now()) - startAt - pausedTotal) / 1000), total = () => elapsed() + offsetSec;
const two = (n) => String(n).padStart(2, '0');
function stayText(s) { if (s >= DAY) return fmtDuration(s); const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), q = Math.floor(s % 60); return h ? `${h}시간 ${two(m)}분 ${two(q)}초` : m ? `${m}분 ${two(q)}초` : `${q}초`; }
const stayLabel = () => (offsetSec ? `${offsetSec === 3600 ? '1시간' : offsetSec === DAY ? '하루' : '1년'} 더 머문다면, 모두 합쳐` : '머문 시간');

/* ---------- 소리 ---------- */
let clickAt = 0, chatter = 0;
const flap = (g) => { const t = audio.now; if (!audio.ctx || t - clickAt < 0.022) return; clickAt = t; audio.noise({ dur: 0.022, gain: g, freq: 1900 + Math.random() * 1500, q: 1.3, send: 0.12 }); };
const chime = () => { for (const [i, f] of [587.3, 440, 493.9, 659.3].entries()) audio.tone({ freq: f, at: audio.now + i * 0.34, dur: 1.1, gain: 0.075, type: 'triangle', cutoff: 2400, send: 0.7 }); };
const rail = () => { if (!audio.ctx) return; const t = audio.now; audio.noise({ dur: 2.6, gain: 0.1, band: 'lowpass', freq: 260, slideTo: 520, send: 0.4 }); for (let i = 0; i < 6; i++) for (const o of [0, 0.09]) audio.noise({ at: t + 0.25 + i * 0.36 + o, dur: 0.05, gain: 0.09, band: 'lowpass', freq: 700, send: 0.3 }); };
audio.bindMute($('#mute'));
/* 그림 창: 고른 숫자가 오르는 만큼 그림이 움직인다. 심장을 맥박에 맞춰 두드리면 심박수가 바뀐다 */
const setBpm = (b) => { body.bpm = clamp(b, 40, 180); $('#bpm-val').textContent = `분당 ${body.bpm}회`; fillTicket(); };
const S = makeStage($('#stage'), { hue: (g) => HUE[g], onBpm: (b) => { setBpm(b); pow = ''; tell(`두드린 맥박은 분당 ${b}회예요. 숫자를 다시 셌어요.`); } });

/* ---------- 배치 ---------- */
function paint2(el, w, h, fn) { const d = Math.min(devicePixelRatio || 1, 1.5); el.width = Math.round(w * d); el.height = Math.round(h * d); const g = el.getContext('2d'); g.setTransform(d, 0, 0, d, 0, 0); fn(g); }
const back = () => paint2($('#back'), innerWidth, innerHeight, (g) => paintBack(g, innerWidth, innerHeight, group, hor));
const front = () => paint2($('#front'), innerWidth, innerHeight, (g) => paintFront(g, innerWidth, innerHeight, hor, group, births, roofH, bulb));
let births = 0, size = '', bulb = { x: 0, y: 0, w: 1 };
function place() {
  const W = innerWidth, H = innerHeight, low = H < 501 && W >= 600, phone = W <= 700, deck = $('.deck').getBoundingClientRect(); let x, y, w, h;
  if (low) { roofH = 40; x = 12; w = W - 24; y = 42; h = H - 42 - 58; hor = H - 62; }
  else if (phone) { roofH = 48; x = 8; w = W - 16; y = 52; h = deck.top - y - (H > 700 ? 48 : 7); hor = deck.top - (H > 700 ? 24 : 0); }
  else { roofH = 60; x = Math.max(24, W / 2 - 560); w = W - x * 2; y = 66; h = Math.min(560, H - 66 - (W < 1820 ? 248 : 226)); hor = Math.min(H - 146, y + h + 86); Object.assign(ticket.style, { left: `${x}px`, width: `${Math.min(620, w * 0.6)}px`, top: `${y + h + 18}px`, bottom: 'auto' }); }
  Object.assign(boardEl.style, { left: `${x}px`, top: `${y}px`, width: `${w}px`, height: `${h}px` });
  bulb = { x, y: y + h + 1, w };
  const bw = phone ? 5 : 7, iw = Math.round(w - bw * 2), ih = Math.round(h - bw * 2), dpr = Math.min(devicePixelRatio || 1, 2), solo = low || phone, key = `${iw}|${ih}|${dpr}|${W}|${H}|${list.length}`; if (key === size) return; size = key; const swap = solo !== one; one = solo;
  cv.width = Math.round(iw * dpr); cv.height = Math.round(ih * dpr); const L = B.layout(iw, ih, dpr, { n: list.length, one }), q = L.stage, box = (el, r) => Object.assign(el.style, { left: `${r.x}px`, top: `${r.y}px`, width: `${r.w}px`, height: `${r.h}px` }); box($('#stage'), q); S.size(q.w, q.h); $('#open-ticket').hidden = !one; if (one) box($('#open-ticket'), L.rows[0]); if (swap && rowsEl.children.length) { buildRows(); show(false); } Object.assign(say.style, { top: `${L.sayY + 3}px`, height: `${L.sayH - 3}px` }); redraw(); rowButtons(); back(); front();
}
function redraw() { B.setColor(...HUE[group]); B.frame({ stay: stayLabel() }); lines().forEach(([m, i]) => { if (m.slow) B.bar(i, 0); }); }
/** 글자판에 올라와 있는 숫자들: 폰에서는 고른 하나, 넓은 화면에서는 전부 */
const lines = () => (one ? [[list[sel], 0]] : list.map((m, i) => [m, i]));
function rowButtons() { $$('button', rowsEl).forEach((b, i) => { const r = one ? B.L.tiles[i] : B.L.rows[i]; if (!r) return; Object.assign(b.style, { left: `${r.x - (one ? 0 : 6)}px`, width: `${r.w + (one ? 0 : 12)}px`, top: `${r.y + 0.5}px`, height: `${r.h - 1}px` }); }); }

/* ---------- 글자판 ---------- */
const parts = (m, v) => (m.kind === 'won' ? [fmtNum(v), '원'] : [valueText(m, v), m.unit]);
let rowAt = [], lastSec = -1;
function show(spin) {
  const t = total(); B.setColor(...HUE[group]); redraw();
  B.text(B.L.dest, group === 'body' ? '내몸' : G().title, { spin: spin ? 3 : 0, right: true });
  for (const [m, i] of lines()) { const r = B.L.rows[i], d = i * 0.07; const [v, u] = parts(m, t * m.rate()); B.text(r.name, m.name, { spin: spin ? 3 : 0, delay: d }); B.text(r.val, v, { right: true, spin: spin ? 4 : 0, delay: d + 0.25 }); B.text(r.unit, u, { spin: spin ? 1 : 0, delay: d + 0.5 }); rowAt[i] = performance.now() + (spin ? 1500 : 0) + i * 41; }
  chatter = spin ? 1.6 : 0;
}
const buildRows = () => {
  rowsEl.classList.toggle('is-tiles', one); rowsEl.innerHTML = list.map((m, i) => `<button type="button" data-row="${i}" aria-pressed="${i === sel}" aria-label="${m.name}">${one ? `<canvas width="60" height="60"></canvas><span>${SHORT[m.id]}</span>` : ''}</button>`).join(''); rowButtons();
  $$('canvas', rowsEl).forEach((c, i) => { c.style.width = c.style.height = B.L.tiles[0].h < 50 ? '23px' : '30px'; const g = c.getContext('2d'); g.scale(2, 2); g.translate(15, 15.5); icon(g, list[i].id, 11.5); });
};
/** 숫자 하나를 골라 창에 올린다 */
let pow = '';
function choose(i) { sel = i; pow = ''; $$('button', rowsEl).forEach((x, k) => x.setAttribute('aria-pressed', String(k === i))); fillTicket(); const m = list[i]; S.set(m.id, group, total() * m.rate()); if (one) { redraw(); show(true); $(`[data-row="${i}"]`, rowsEl)?.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.16)' }, { transform: 'scale(1)' }], { duration: reduced() ? 0 : 260 }); } }
function go(id, first) {
  if (id === group && !first) return; group = id; sel = 0; document.documentElement.style.setProperty('--c1', HUE[id][0]); document.documentElement.style.setProperty('--c2', HUE[id][1]);
  $$('[data-group]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.group === id))); list = METRICS.filter((m) => m.group === id); place(); show(true); buildRows(); if (!first) shutTicket(); fillTicket(); pow = ''; S.set(list[0].id, id, total() * list[0].rate()); tell(G().lead, true); depart(!first);
}
/** 열차가 지나가는 사이 바깥 풍경이 바뀐다 */
let passing = null;
function depart(swap) {
  if (reduced()) { if (swap) back(); return; } const phone = innerWidth <= 700, h = phone ? 84 : 106, w = (phone ? 330 : 430) * 3; train.style.top = `${hor + 17 - h}px`; train.style.visibility = 'visible'; const tc = $('#train-cv'); tc.style.cssText = `display:block;width:${w}px;height:${h}px`; paint2(tc, w, h, (g) => paintTrain(g, w, h, group)); rail();
  passing?.cancel(); passing = train.animate([{ transform: `translateX(${innerWidth + 40}px)` }, { transform: `translateX(${-w - 60}px)` }], { duration: phone ? 2300 : 2700, easing: 'cubic-bezier(.3,.12,.6,.95)' }); passing.onfinish = () => { train.style.visibility = 'hidden'; };
  if (swap) { const b = $('#back'); b.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 480, fill: 'forwards' }).onfinish = () => { back(); b.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 900, fill: 'forwards' }); }; }
}

/* ---------- 승차권 ---------- */
const shortSrc = (k) => SOURCES[k].title.split(' — ')[0].replace(/\s*\(.*?\)\s*/g, ' ').trim();
let tAt = 0;
function fillTicket() { const m = list[sel]; $('#t-dest').textContent = `${G().title}행`; $('#t-name').textContent = m.name; $('#t-note').textContent = m.note; $('#t-rate').textContent = fmtRate(m.rate(), m.unit, m.kind); $('#t-src').textContent = `출처: ${shortSrc(m.src)}`; $('#t-src').dataset.src = m.src; $('#bpm').hidden = !m.bpmControl; tAt = 0; }
function tickTicket(t) {
  const m = list[sel], v = t * m.rate(), [a, u] = parts(m, v); $('#t-val').textContent = a; $('#t-unit').textContent = u; let c = '';
  if (m.compare) c = compareText(m, v); else if (m.slow) c = `다음 ${m.unit === '쌍' ? '1쌍' : '1명'}까지 약 ${fmtDuration((1 - (v % 1)) / m.rate(), false)}`; $('#t-cmp').textContent = c;
}
const setOpen = (on) => { ticket.classList.toggle('is-open', on); $$('button', rowsEl).forEach((b, i) => b.classList.toggle('is-open', on && i === sel)); }, shutTicket = () => setOpen(false);
rowsEl.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; audio.ensure(); shutTicket(); choose(+b.dataset.row); audio.tone({ freq: 523 * 2 ** ([0, 2, 4, 7, 9, 12][+b.dataset.row] / 12), dur: 0.2, gain: 0.08, type: 'triangle', send: 0.2 }); if (!one) S.poke(B.L.stage.w / 2, B.L.stage.h / 2); chatter = 1.4; for (const o of [0, 0.05]) audio.noise({ at: audio.now + o, dur: 0.03, gain: 0.12, freq: 2700 }); });
$('#open-ticket').addEventListener('click', () => { audio.ensure(); setOpen(!ticket.classList.contains('is-open')); audio.noise({ dur: 0.16, gain: 0.12, freq: 1500, slideTo: 3400, q: 0.7 }); audio.tone({ freq: 880, at: audio.now + 0.1, dur: 0.16, gain: 0.05, type: 'triangle' }); });
$('#stage').addEventListener('keydown', (e) => { if (e.key !== 'Enter' && e.key !== ' ') return; e.preventDefault(); if (e.repeat) return; audio.ensure(); S.poke(B.L.stage.w / 2, B.L.stage.h * 0.5); });
$('#t-close').addEventListener('click', shutTicket);
$('#bpm').addEventListener('click', (e) => { const b = e.target.closest('[data-bpm]'); if (!b) return; setBpm(body.bpm + +b.dataset.bpm); pow = ''; audio.ensure(); for (const [o, f] of [[0, 62], [0.17, 50]]) audio.tone({ freq: f, at: audio.now + o, dur: 0.12, gain: 0.35 }); });
$('#t-src').addEventListener('click', () => { openOffice(); const li = $(`#src-${$('#t-src').dataset.src}`); li.scrollIntoView({ block: 'center' }); li.classList.remove('is-flash'); void li.offsetWidth; li.classList.add('is-flash'); });

/* ---------- 안내 문구와 지나간 순간들 ---------- */
let sayTimer = 0;
function tell(text, quiet) { say.textContent = text; if (!quiet) { say.classList.remove('is-new'); void say.offsetWidth; say.classList.add('is-new'); clearTimeout(sayTimer); sayTimer = setTimeout(() => { say.textContent = G().lead; }, 9000); } }
const marks = [
  { at: 60, msg: (t) => `1분 동안 지구는 태양 둘레를 ${nf(t * rate('orbit'))}km 달렸어요.` },
  { at: 300, msg: (t) => `5분째예요. 지구에 번개가 약 ${nf(t * 44)}번 쳤어요.` },
  { at: 600, msg: (t) => `10분 동안 세계에서 아기 약 ${nf(t * rate('wBirth'))}명이 태어났어요.` },
  { at: 1800, msg: (t) => `30분 동안 당신의 심장은 약 ${nf(t * rate('heart'))}번 뛰었어요.` },
  { at: 3600, msg: (t) => `1시간! 그동안 한국 정부는 평균 약 ${nf(Math.round(t * rate('budget') / 1e8))}억 원을 썼어요.` },
  { at: 10800, msg: (t) => `3시간째 함께하고 있어요. 그동안 빛은 달까지 거리를 약 ${nf(t * rate('light') / MOON_DISTANCE)}번 오갈 만큼 날아갔어요.` }
];
let markIndex = 0, awaySince = 0, quiet = false; const logList = $('#log-list');
function addLog(sec, text) {
  $('.log__empty', logList)?.remove(); const li = document.createElement('li'), a = document.createElement('time'), b = document.createElement('span'); li.dataset.sec = sec; a.textContent = fmtClock(sec); b.textContent = text; li.append(a, b);
  logList.insertBefore(li, [...logList.children].find((el) => +el.dataset.sec < sec) || null); while (logList.children.length > 30) logList.lastElementChild.remove();
}
function announce(sec, text, baby) {
  addLog(sec, text); if (quiet || document.visibilityState !== 'visible') return; tell(text); chime();
  if (baby && !reduced()) $('#glow').animate([{ opacity: 0 }, { opacity: 1, offset: 0.2 }, { opacity: 0 }], { duration: 2600 });
}
function checkMoments() {
  const t = elapsed(), n = Math.floor(t * rate('krBirth')), was = births;
  while (births < n) { births++; announce(births / rate('krBirth'), births === 1 ? '평균으로 치면 방금 한국 어딘가에서 아기 한 명이 태어났어요.' : `지금까지 한국에서 아기 ${births}명이 태어났어요.`, true); }
  if (was !== births) front();
  while (markIndex < marks.length && t >= marks[markIndex].at) { const k = marks[markIndex++]; announce(k.at, k.msg(k.at)); }
  $('#stay-sr').textContent = `머문 시간 ${fmtDuration(t, false)}`;
  $$('button', rowsEl).forEach((b, i) => { const m = list[i], [v, u] = parts(m, total() * m.rate()); b.setAttribute('aria-label', `${m.name} ${v} ${u}`); });
}
setInterval(checkMoments, 1000);
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') { awaySince = elapsed(); saveStay(); return; }
  quiet = true; checkMoments(); quiet = false; const away = elapsed() - awaySince; if (!pausedAt && away >= 5) tell(`자리를 비운 ${fmtDuration(away, false)} 동안에도 계속 셌어요. 그사이 지구에 번개가 약 ${nf(away * 44)}번 쳤어요.`);
});

/* ---------- 조작 ---------- */
$$('[data-group]').forEach((b) => b.addEventListener('click', () => { audio.ensure(); go(b.dataset.group); }));
$$('[data-offset]').forEach((b) => b.addEventListener('click', () => { audio.ensure(); if (offsetSec === +b.dataset.offset) return; offsetSec = +b.dataset.offset; $$('[data-offset]').forEach((x) => x.setAttribute('aria-pressed', String(x === b))); lastSec = -1; pow = ''; show(false); S.pour(offsetSec === 3600 ? 45 : offsetSec === DAY ? 90 : offsetSec ? 150 : 0); if (offsetSec) for (let i = 0; i < 6; i++) audio.tone({ freq: 392 * 2 ** ([0, 2, 4, 7, 9, 12][i] / 12), at: audio.now + i * 0.06, dur: 0.25, gain: 0.05, type: 'triangle', send: 0.3 }); const t = total(); lines().forEach(([m, i]) => { B.text(B.L.rows[i].val, parts(m, t * m.rate())[0], { right: true, spin: 5, delay: i * 0.06 }); rowAt[i] = performance.now() + 1300 + i * 41; }); chatter = 1.2; tAt = 0; }));
const pauseBtn = $('#btn-pause');
pauseBtn.addEventListener('click', () => { if (pausedAt) { pausedTotal += Date.now() - pausedAt; pausedAt = 0; } else pausedAt = Date.now(); pauseBtn.setAttribute('aria-pressed', String(!!pausedAt)); pauseBtn.textContent = pausedAt ? '다시' : '멈춤'; tell(pausedAt ? '안내판을 멈췄어요.' : '다시 재고 있어요.'); });
$('#btn-reset').addEventListener('click', () => { saveStay(); startAt = Date.now(); pausedTotal = 0; if (pausedAt) pausedAt = startAt; births = 0; markIndex = 0; logList.innerHTML = '<li class="log__empty">다시 처음부터 세요.</li>'; front(); lastSec = -1; show(true); $('#office').close(); tell('다시 처음부터 세요.'); });
const openOffice = () => { $('#office').showModal(); $('#office').scrollTop = 0; };
$('#open-office').addEventListener('click', openOffice); $('#office').addEventListener('click', (e) => { if (e.target === $('#office') || e.target.closest('[data-close]')) $('#office').close(); });
$('#sources-list').innerHTML = Object.entries(SOURCES).map(([k, s]) => `<li id="src-${k}"><a href="${s.url}" target="_blank" rel="noopener noreferrer">${s.title}</a><span>${s.detail}</span></li>`).join('');

/* ---------- 기록과 공유 ---------- */
function saveStay() { const sec = Math.round(elapsed()); if (sec >= 5) window.WonderLab?.record({ sec }, (best, cur) => cur.sec > best.sec); }
window.addEventListener('pagehide', saveStay);
$('#btn-share').addEventListener('click', async () => {
  const t = elapsed(), v = (id) => t * rate(id); saveStay();
  const text = [`[이 페이지에 ${fmtDuration(t, false)} 머무는 동안]`, `내 심장: 약 ${nf(v('heart'))}번 뛰었고`, `한국: 아기 약 ${nf(v('krBirth'), 1)}명이 태어나고, 라면 약 ${nf(v('ramen'))}개를 먹었고`, `지구: 번개가 약 ${nf(v('lightning'))}번 쳤고, 세계에서 아기 약 ${nf(v('wBirth'))}명이 태어났고`, `우주: 지구는 태양 둘레를 ${nf(v('orbit'))}km 달렸어요.`, '(공식 연간 통계를 초 단위 평균으로 나눈 값)'].join('\n');
  const res = await window.WonderLab.share({ title: '당신이 이 페이지에 있는 동안', text, url: new URL('./', location.href).href }); if (res === 'copied') $('#share-msg').textContent = '결과와 링크를 복사했어요.'; else if (res === 'shared') $('#share-msg').textContent = '공유했어요.';
});

/* 자릿수가 하나 늘면 글자판이 한 바퀴 돌고 창에서 축하한다 */
const EUL = { 번: '번을', 개: '개를', 명: '명을', 쌍: '쌍을', km: 'km를', 톤: '톤을', '회 이상': '회를', 축구장: '개 넓이를' }, round = (p) => { const [u, k] = p >= 12 ? ['조', p - 12] : p >= 8 ? ['억', p - 8] : p >= 4 ? ['만', p - 4] : ['', p]; return nf(10 ** k) + u; };
function digits(m, v) { const p = v >= 1 ? Math.floor(Math.log10(v) + 1e-9) : 0, was = pow; pow = p; if (was === '' || p <= was || p < 1) return; const i = one ? 0 : sel; B.text(B.L.rows[i].val, parts(m, v)[0], { right: true, spin: 5 }); rowAt[i] = performance.now() + 900; chatter = 0.9; S.cheer(`${m.unit === '축구장' ? '축구장 ' : ''}${round(p)}${m.kind === 'won' ? ' 원을' : EUL[m.unit]} 넘었어요`); }

/* ---------- 그리기: 줄마다 초당 4번, 움직이는 칸만 ---------- */
place(); go('body', true); const HINT = () => (one ? '숫자를 누르면 출처가 적힌 승차권이 나와요.' : '줄을 누르면 그 숫자가 창에 나타나요.'); setTimeout(() => { if (say.textContent === G().lead) tell(HINT(), true); }, 6000); setTimeout(() => { if (say.textContent === HINT()) tell(G().lead, true); }, 13000); addEventListener('resize', place);
const glyphs = [...new Set(METRICS.map((m) => m.name + m.unit).join('') + SPIN.join('') + '0123456789시간분초일년원억조행내몸한국지구우주')].join('');
document.fonts?.load('30px "Do Hyeon"', glyphs).then(() => { B.forget(); redraw(); }).catch(() => {});
let wait = '';
loop({ render(_, dt, time) {
  const now = performance.now(), t = total(), sec = Math.floor(t);
  if (sec !== lastSec) { const first = lastSec < 0; lastSec = sec; B.text(B.L.stay, stayText(t), { right: true, spin: first ? 3 : 0 }); if (!first) flap(0.03); }
  lines().forEach(([m, i]) => { if (now < rowAt[i]) return; rowAt[i] = now + (reduced() ? 1000 : one ? 180 : 250); const v = t * m.rate(); B.text(B.L.rows[i].val, parts(m, v)[0], { right: true }); if (m.slow) B.bar(i, v % 1); });
  const cur = list[sel], cv_ = t * cur.rate(); if (now > tAt) { tAt = now + 250; tickTicket(t); wait = cur.slow ? $('#t-cmp').textContent : ''; digits(cur, cv_); }
  if (!document.querySelector('dialog[open]')) S.draw(cv_, cur.rate(), dt, time, wait);
  const n = B.tick(dt); if (chatter > 0) { chatter -= dt; if (n) flap(0.055); } else if (n) { if (one) flap(0.018); else if (Math.random() < 0.35) flap(0.008); }
} });
window.__lab = { get s() { return { group, sel, t: elapsed(), total: total(), births, bpm: body.bpm, paused: !!pausedAt, say: say.textContent, busy: B.busy, vals: list.map((m) => parts(m, total() * m.rate()).join(' ')), one, stage: { items: S.items, fill: S.fill, train: S.train, fx: S.fx }, shown: B.L.rows.map((r) => r.val.map((o) => o.cur).join('').trim()), names: B.L.rows.map((r) => r.name.map((o) => o.cur).join('').trim()), stay: B.L.stay.map((o) => o.cur).join('').trim() }; }, skip(s) { startAt -= s * 1000; }, S };
