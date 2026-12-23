import { $, $$, clamp, damp, reduced, fitCanvas, pointIn, savePNG, audio, loop, haptic } from '../lib/kit.js';
import { EX, SEX_LABEL, SYNODIC, mid, addDays, daysBetween, birthdayAt, ageAt, exactAge, cellOf, cellRange, expectancy, schoolEntryYear, seollal, chuseok, countSaturdays, countYearly, countSummers, nextAfter, milestones } from './life.js';
import { INK, LAYER, cell, ring, geometry, frame, sheetGrid, desk, pencil } from './paper.js';

/* ---------- 저장: 예전 형식 { dob, sex, basis, layers, mine }에 notes, paint만 더한다 ---------- */
const KEY = 'wonderlab:life-weeks', EXAMPLE = '1990-05-01', two = (n) => String(n).padStart(2, '0');
const fmt = (n) => Math.round(n).toLocaleString('ko-KR'), iso = (d) => `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`, fmtD = (d) => `${d.getFullYear()}.${d.getMonth() + 1}.${d.getDate()}`, fmtK = (d) => `${d.getFullYear()}년 ${d.getMonth() + 1}월 ${d.getDate()}일`;
const parse = (s) => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || ''); return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null; };
let store = (() => { try { const s = JSON.parse(localStorage.getItem(KEY)); return s && typeof s === 'object' ? s : {}; } catch { return {}; } })();
const tidy = () => { store.mine = Array.isArray(store.mine) ? store.mine : []; store.notes = store.notes && typeof store.notes === 'object' ? store.notes : {}; store.paint = Array.isArray(store.paint) ? store.paint : []; }; tidy();
const layers = { school: true, avg: true, law: true, mine: true, ...(store.layers || {}) };
const save = () => { if (M?.example && !store.dob) return; try { localStorage.setItem(KEY, JSON.stringify(store)); } catch { /* 저장 불가 */ } };
const toast = (t) => window.WonderLab?.toast(t);

/* ---------- 계산 ---------- */
let M = null;
function model() {
  const today = mid(new Date()); let dob = parse(store.dob), example = false; if (!dob || dob > today || today.getFullYear() - dob.getFullYear() > 120) { dob = parse(EXAMPLE); example = true; }
  const sex = EX[store.sex] ? store.sex : 'all', basis = ['stat', '90', '100'].includes(String(store.basis)) ? String(store.basis) : 'stat', age = exactAge(dob, today), ex = expectancy(sex, age), statEnd = addDays(today, Math.round(ex * 365.2425)), statEndAge = age + ex;
  const end = basis === 'stat' ? statEnd : birthdayAt(dob, +basis), rows = Math.max(basis === 'stat' ? Math.ceil(statEndAge) : +basis, Math.floor(age) + 1), now = cellOf(dob, today), ms = milestones(dob, sex).filter((m) => m.date >= dob);
  ms.push({ date: statEnd, label: '통계상 평균에 닿는 때', note: `2025년 생명표 · 지금 만 ${Math.floor(age)}세 ${SEX_LABEL[sex]} 기대여명 ${ex.toFixed(1)}년`, layer: 'avg', end: true });
  const mine = example ? [] : store.mine.map((m, i) => ({ date: parse(m.d), label: m.label, note: '내 이정표', layer: 'mine', idx: i })).filter((m) => m.date && m.date >= dob);
  const e = schoolEntryYear(dob), spans = [['e1', '초등학교', e, e + 6], ['e2', '중학교', e + 6, e + 9], ['e3', '고등학교', e + 9, e + 12]].map(([k, n, a, b]) => ({ k, n, a: new Date(a, 2, 1), b: new Date(b, 2, 1) }));
  M = { today, dob, example, sex, basis, age, ex, statEnd, statEndAge, end, rows, now, spans, all: [...ms, ...mine].sort((a, b) => a.date - b.date), nowI: now.y * 52 + now.w };
  M.endI = (() => { const c = cellOf(dob, end > dob ? end : dob); return c.y * 52 + c.w + 1; })();
  M.stage = new Array(rows * 52).fill(null); M.paint = new Uint8Array(rows * 52); M.marks = new Map(); M.notes = new Map();
  for (const s of spans) for (let y = Math.max(0, ageAt(dob, s.a)); y <= Math.min(rows - 1, ageAt(dob, s.b)); y++) for (let w = 0; w < 52; w++) { const t = cellRange(dob, y, w).start; if (t >= s.a && t < s.b) M.stage[y * 52 + w] = s; }
  for (const [d, n, c] of store.paint) { const t = parse(d); if (!t || t < dob) continue; const q = cellOf(dob, t), i = q.y * 52 + q.w; for (let k = i; k < Math.min(i + n, rows * 52); k++) M.paint[k] = c; }
  for (const m of M.all) { if (!layers[m.layer]) continue; const c = cellOf(dob, m.date), i = c.y * 52 + c.w; if (c.y < rows) (M.marks.get(i) || M.marks.set(i, []).get(i)).push(m); }
  for (const [d, t] of Object.entries(store.notes)) { const q = parse(d); if (!q || q < dob) continue; const c = cellOf(dob, q); if (c.y < rows) M.notes.set(c.y * 52 + c.w, String(t)); }
}
const keepPaint = () => { const l = []; for (let i = 0; i < M.paint.length;) { const c = M.paint[i]; let j = i + 1; while (j < M.paint.length && M.paint[j] === c) j++; if (c) l.push([iso(cellRange(M.dob, i / 52 | 0, i % 52).start), j - i, c]); i = j; } store.paint = l; save(); };
const weeks = () => Math.floor(daysBetween(M.dob, M.today) / 7);
const status = (i) => (i === M.nowI ? '바로 이번 주' : i < M.nowI ? '지나온 주' : i >= M.endI ? (M.basis === 'stat' ? '평균 너머의 주' : '노트 너머의 주') : '앞으로의 주');

/* ---------- 종이에 그리기 ---------- */
const deskC = $('#desk'), inkC = $('#ink'), fx = $('#fx'), dg = deskC.getContext('2d'), ig = inkC.getContext('2d'), g = fx.getContext('2d'); let G = null, D = 1, sw = 0, sh = 0;
fitCanvas(fx, { ctx: g, adapt: true });
const colOf = (i) => (M.paint[i] ? INK[M.paint[i]] : M.stage[i] && layers.school ? INK[M.stage[i].k] : INK.g);
function paintCell(c, geo, i, force) {
  const y = i / 52 | 0, w = i % 52; if (i < M.nowI || force) cell(c, geo, y, w, colOf(i)); else if (i > M.nowI && (M.paint[i] || (M.stage[i] && layers.school))) cell(c, geo, y, w, colOf(i), 0.34);
}
function paintMarks(c, geo, i) {
  const m = M.marks.get(i), p = geo.at(i / 52 | 0, i % 52), x = p.x + geo.cw / 2, y = p.y + geo.ch / 2, s = Math.max(geo.cw, geo.ch);
  if (m) { const l = m[m.length - 1]; if (l.end) c.setLineDash([2, 3]); c.globalAlpha = 1; ring(c, x, y, s * 0.5, '#fcf8ec', s > 8 ? 4.4 : 3, i); ring(c, x, y, s * 0.72, LAYER[l.layer], s > 8 ? 2 : 1.5, i); c.setLineDash([]); }
  if (M.notes.has(i)) { const r = Math.max(2.6, s * 0.36); c.fillStyle = '#fff6b8'; c.strokeStyle = '#b83e27'; c.lineWidth = s > 8 ? 1.6 : 1.1; c.beginPath(); for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + k * Math.PI / 5, q = k % 2 ? r * 0.62 : r * 1.35; c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } c.closePath(); c.fill(); c.stroke(); }
}
const SHORT = { '초등학교 입학': '초등 입학', '중학교 입학': '중학 입학', '고등학교 입학': '고교 입학', '대학수학능력시험': '수능', '대학 입학시험': '대입 시험', '고등학교 졸업': '고교 졸업', '통계상 평균에 닿는 때': '통계 평균' };
function margin(c, geo, own = true) {
  let last = [-99, -99]; const f = geo.fs || 15; c.font = `700 ${f}px Gaegu, sans-serif`; c.textAlign = 'left'; c.textBaseline = 'middle';
  for (const i of [...M.marks.keys()].sort((a, b) => a - b)) for (const m of M.marks.get(i)) { if (m.layer === 'mine' && !own) continue; const y = i / 52 | 0, p = geo.two && y >= geo.per ? 1 : 0, x0 = geo.colX(y) + 52 * geo.cw + 5, y0 = geo.rowY(y) + geo.ch / 2, Y = Math.max(y0, last[p] + f * 0.95); last[p] = Y; let t = (SHORT[m.label] || m.label).replace(/^만 \d+세 · /, '').replace(' 받기 시작', '').replace(' 나이', '').replace(' (', '(').replace('첫아이를 맞는', '첫아이').replace('평균 첫', '첫'); const lim = geo.mr - 18; while (c.measureText(t).width > lim && t.length > 2) t = t.replace(/.…?$/, '') + '…'; c.strokeStyle = LAYER[m.layer]; c.globalAlpha = 0.6; c.lineWidth = 1; c.beginPath(); c.moveTo(x0 - 3, y0); c.lineTo(x0 + 7, Y); c.stroke(); c.globalAlpha = 1; c.fillStyle = LAYER[m.layer]; c.fillText(t, x0 + 10, Y); }
}
function drawInk(upto = Infinity) {
  ig.clearRect(0, 0, G.w, G.h); const n = M.rows * 52; for (let i = 0; i < n; i++) if (i <= upto) paintCell(ig, G, i); if (upto !== Infinity) return; for (const i of new Set([...M.marks.keys(), ...M.notes.keys()])) paintMarks(ig, G, i); if (G.labels) margin(ig, G);
}
function lay(force) {
  const w = innerWidth, h = innerHeight; if (!force && w === sw && h === sh) return; sw = w; sh = h; D = Math.min(devicePixelRatio || 1, 2); G = geometry(w, h, M.rows); for (const [c, q] of [[deskC, dg], [inkC, ig]]) { c.width = w * D; c.height = h * D; q.setTransform(D, 0, 0, D, 0, 0); }
  const s = document.documentElement.style; for (const [k, v] of [['bx', G.bx], ['by', G.by], ['bw', G.bw], ['mx', G.mx]]) s.setProperty('--' + k, v + 'px'); desk(dg, G, M.endI); drawInk(intro ? intro.i : Infinity);
}

/* ---------- 처음 펼칠 때: 태어난 주부터 이번 주까지 칠해 온다 ---------- */
let intro = null, count = 0;
const showCount = (n) => { if (n !== count) { count = n; $('#s-weeks').textContent = fmt(n); } };
function begin() { tipOff(); if (reduced()) { intro = null; drawInk(); showCount(weeks()); return; } intro = { t: 0, T: clamp(1.4 + M.nowI / 900, 1.6, 4.2), i: -1, s: 0 }; showCount(0); ig.clearRect(0, 0, G.w, G.h); }
function endIntro() { if (!intro) return; intro = null; drawInk(); showCount(weeks()); }
const scratch = (v = 1, up = Math.random() < 0.5) => audio.noise({ dur: 0.07 + Math.random() * 0.05, gain: 0.05 * v, freq: up ? 2100 : 2900, slideTo: up ? 3300 : 1900, q: 0.9 });

/* ---------- 연필 고르기 ---------- */
const PENS = [['note', '연필: 칸을 눌러 메모하기', '#3b4148', '#e7b23c'], ['1', '빨강 색연필'], ['2', '주황 색연필'], ['3', '초록 색연필'], ['4', '파랑 색연필'], ['5', '보라 색연필'], ['rub', '지우개: 칠한 색 지우기']]; let pen = 'note';
$('#pens').append(...PENS.map(([id, name, t, c]) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'pen' + (id === 'rub' ? ' pen--rub' : ''); b.dataset.pen = id; b.setAttribute('role', 'radio'); b.setAttribute('aria-label', name); b.title = name; b.style.setProperty('--c', c || INK[id]); b.style.setProperty('--t', t || INK[id]); b.append(document.createElement('i')); b.onclick = () => pick(id, true); return b; }));
function pick(id, say) { pen = id; for (const b of $$('.pen')) { const on = b.dataset.pen === id; b.setAttribute('aria-checked', String(on)); b.tabIndex = on ? 0 : -1; } if (!say) return; audio.ensure(); audio.tone({ freq: 900 + Math.random() * 200, dur: 0.05, gain: 0.07, type: 'triangle' }); haptic(5); toast(id === 'note' ? '칸을 누르면 그 주에 메모를 적습니다.' : id === 'rub' ? '지울 만큼 끌어 주세요. 칠한 색만 지워집니다.' : '시기의 처음에서 끝까지 끌면 그만큼 칠해집니다.'); }
$('#pens').addEventListener('keydown', (e) => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (!d) return; const i = (PENS.findIndex((p) => p[0] === pen) + d + PENS.length) % PENS.length; pick(PENS[i][0], true); $$('.pen')[i].focus(); e.preventDefault(); });
pick('note');

/* ---------- 칸 위의 쪽지와 돋보기 ---------- */
const tip = $('#tip'); let hover = null, drag = null, cursor = null, loupe = null;
const tipOff = () => { tip.hidden = true; };
function tipOn(c, touch) {
  const i = c.y * 52 + c.w, r = cellRange(M.dob, c.y, c.w), p = G.at(c.y, c.w), el = (t, s, col) => { const e = document.createElement(t); e.textContent = s; if (col) e.style.setProperty('--c', col); return e; }, st = M.stage[i]; tip.replaceChildren(el('b', `만 ${c.y}세 · ${c.w + 1}번째 주`), el('div', `${fmtD(r.start)} ~ ${fmtD(r.end)}`), el('div', status(i) + (st && layers.school ? `, ${st.n}` : '')), ...(M.marks.get(i) || []).map((m) => el('span', m.label, LAYER[m.layer])), ...(M.notes.has(i) ? [el('em', M.notes.get(i))] : []));
  tip.hidden = false; const w = tip.offsetWidth, h = tip.offsetHeight; let x = p.x + 18, y = p.y - h - 12; if (touch) { x = loupe.x + (loupe.x < sw / 2 ? 62 : -62 - w); y = loupe.y - h / 2; if (x < 6 || x + w > sw - 6) { x = loupe.x - w / 2; y = Math.max(loupe.y + 62, p.y + 46); } } if (x + w > sw - 6) x = p.x - w - 14; tip.style.left = clamp(x, 6, sw - w - 6) + 'px'; tip.style.top = clamp(y < 6 && !touch ? p.y + 22 : y, 6, sh - h - 6) + 'px';
}
const say = (c) => { const r = cellRange(M.dob, c.y, c.w), i = c.y * 52 + c.w; $('#live').textContent = `만 ${c.y}세 ${c.w + 1}번째 주, ${fmtK(r.start)}부터 ${fmtK(r.end)}까지, ${status(i)}${(M.marks.get(i) || []).map((m) => ', ' + m.label).join('')}${M.notes.has(i) ? ', 메모: ' + M.notes.get(i) : ''}`; };
const same = (a, b) => a && b && a.y === b.y && a.w === b.w;
fx.addEventListener('pointerdown', (e) => {
  audio.ensure(); if (intro) { endIntro(); return; } if (e.button) return; const p = pointIn(fx, e), touch = e.pointerType !== 'mouse', c = G.hit(p.x, p.y, false); if (!c) { cursor = null; tipOff(); return; } fx.setPointerCapture(e.pointerId); cursor = null; drag = { a: c, b: c, id: e.pointerId, touch }; hover = c; if (touch) { lens(p); tipOn(c, true); haptic(4); } else if (pen !== 'note') tipOff();
});
const lens = (p) => { loupe = { x: clamp(p.x, 60, sw - 60), y: p.y > 150 ? p.y - 92 : p.y + 92 }; };
fx.addEventListener('pointermove', (e) => { const p = pointIn(fx, e), c = G.hit(p.x, p.y, !!drag); fx.dataset.on = c ? 1 : 0; if (drag) { if (e.pointerId !== drag.id) return; if (drag.touch) lens(p); if (c && !same(c, drag.b)) { drag.b = c; hover = c; if (pen !== 'note') scratch(0.8); if (drag.touch || pen === 'note') tipOn(c, drag.touch); } return; } if (e.pointerType !== 'mouse' || intro) return; if (!c) { hover = null; tipOff(); } else if (!same(c, hover)) { hover = c; tipOn(c); } });
const stop = (ok) => { if (!drag) return; const d = drag; drag = null; loupe = null; hover = null; tipOff(); if (!ok) return; if (pen === 'note') openMemo(d.b); else fill(d.a, d.b); };
// 손을 뗀 뒤 따라오는 click이 방금 연 메모의 바깥을 눌러 닫지 않게 한다
fx.addEventListener('touchend', (e) => { if (e.cancelable) e.preventDefault(); }, { passive: false });
fx.addEventListener('pointerup', () => stop(true)); fx.addEventListener('pointercancel', () => stop(false)); fx.addEventListener('pointerleave', () => { if (!drag) { hover = null; tipOff(); } });
function fill(a, b) { let i = a.y * 52 + a.w, j = b.y * 52 + b.w; if (i > j) [i, j] = [j, i]; const c = pen === 'rub' ? 0 : +pen; for (let k = i; k <= j; k++) M.paint[k] = c; keepPaint(); drawInk(); haptic(10); for (let k = 0; k < 4; k++) setTimeout(() => scratch(c ? 1.2 : 0.7, k % 2), k * 70); $('#live').textContent = `${j - i + 1}주를 ${c ? '칠했습니다' : '지웠습니다'}.`; }
let anchor = null;
fx.addEventListener('keydown', (e) => {
  const s = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -52, ArrowDown: 52, PageUp: -260, PageDown: 260 }[e.key]; endIntro(); if (e.key === 'Escape') { cursor = null; anchor = null; tipOff(); return; } if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); cursor ??= { ...M.now }; if (pen === 'note') openMemo(cursor); else if (!anchor) { anchor = { ...cursor }; toast('끝나는 칸에서 Enter를 한 번 더 누르면 칠해집니다.'); } else { fill(anchor, cursor); anchor = null; } return; }
  if (e.key === 'Home' || !cursor && s) cursor = { ...M.now }; else if (s) { const i = clamp(cursor.y * 52 + cursor.w + s, 0, M.rows * 52 - 1); cursor = { y: i / 52 | 0, w: i % 52 }; } else return; e.preventDefault(); tipOn(cursor); say(cursor);
});
fx.addEventListener('blur', () => { if (!memo.open) { cursor = null; anchor = null; tipOff(); } });

/* ---------- 메모 ---------- */
const memo = $('#memo'), mi = $('#memo-i'); let at = null, openedAt = 0;
function openMemo(c) { at = c; tipOff(); const i = c.y * 52 + c.w, r = cellRange(M.dob, c.y, c.w); $('#memo-t').textContent = `만 ${c.y}세 · ${c.w + 1}번째 주`; $('#memo-d').textContent = `${fmtD(r.start)} ~ ${fmtD(r.end)}, ${status(i)}`; $('#memo-m').replaceChildren(...(M.marks.get(i) || []).map((m) => { const l = document.createElement('li'); l.textContent = m.label; l.style.color = LAYER[m.layer]; return l; })); $('#memo-l').textContent = i > M.nowI ? '이 주에 하고 싶은 일' : '이 주에 있었던 일'; mi.value = M.notes.get(i) || ''; $('#memo-x').hidden = !M.notes.has(i); $('#memo-p').disabled = i <= 0; $('#memo-n').disabled = i >= M.rows * 52 - 1; if (!memo.open) { openedAt = performance.now(); memo.showModal(); audio.noise({ dur: 0.14, gain: 0.06, freq: 2600, slideTo: 1400 }); } if (matchMedia('(hover: hover)').matches) mi.focus(); }
const putNote = (t) => { const r = cellRange(M.dob, at.y, at.w), i = at.y * 52 + at.w, had = M.notes.get(i) || ''; if (t === had) return false; for (const d of Object.keys(store.notes)) { const q = parse(d); if (q && q >= r.start && q <= r.end) delete store.notes[d]; } if (t) { store.notes[iso(r.start)] = t; M.notes.set(i, t); } else M.notes.delete(i); save(); drawInk(); return true; };
const hop = (d) => { putNote(mi.value.trim()); const i = clamp(at.y * 52 + at.w + d, 0, M.rows * 52 - 1); openMemo({ y: i / 52 | 0, w: i % 52 }); }; $('#memo-p').onclick = () => hop(-1); $('#memo-n').onclick = () => hop(1);
$('#memo-f').addEventListener('submit', (e) => { const v = e.submitter?.value; if (v === 'no') return; const t = v === 'del' ? '' : mi.value.trim(); if (!putNote(t)) return; if (t) { for (let k = 0; k < 5; k++) setTimeout(() => scratch(1, k % 2), k * 60); haptic(10); } if (M.example) toast('예시 노트의 메모는 저장하지 않습니다. 태어난 날을 먼저 적어 주세요.'); });
for (const d of [memo, $('#sheet')]) d.addEventListener('click', (e) => { if (e.target === d && performance.now() - openedAt > 400) { const r = d.getBoundingClientRect(); if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) d.close(); } });

/* ---------- 옆에 펼치는 종이 ---------- */
const sheet = $('#sheet'), TITLE = { miles: '이정표', count: '세어 보기', keep: '간직하기', set: '설정' };
function open(p) { audio.ensure(); endIntro(); $('#sheet-t').textContent = TITLE[p]; for (const s of $$('section', sheet)) s.hidden = s.dataset.s !== p; if (p === 'miles') renderMiles(); if (p === 'count') renderCount(); if (p === 'keep') { poster($('#poster')); renderShare(); } if (p === 'set') { $('#dob').value = M.example ? '' : store.dob; $(`input[name="sex"][value="${M.sex}"]`).checked = true; $(`input[name="basis"][value="${M.basis}"]`).checked = true; armed = false; $('#b-forget').textContent = '저장한 내용 모두 지우기'; } sheet.showModal(); sheet.scrollTop = 0; audio.noise({ dur: 0.22, gain: 0.08, freq: 1800, slideTo: 3800, q: 0.5 }); }
for (const b of $$('[data-p]')) b.onclick = () => open(b.dataset.p); $('[data-shut]').onclick = () => sheet.close();
for (const b of $$('.chip')) { b.style.setProperty('--c', LAYER[b.dataset.layer]); b.onclick = () => { layers[b.dataset.layer] = !layers[b.dataset.layer]; store.layers = { ...layers }; save(); model(); drawInk(); renderMiles(); }; }
function renderMiles() {
  for (const b of $$('.chip')) b.setAttribute('aria-pressed', String(layers[b.dataset.layer]));
  $('#spans').replaceChildren(...(layers.school ? M.spans.map((s) => { const e = document.createElement('span'); e.style.setProperty('--c', INK[s.k]); e.textContent = `${s.n} ${s.a.getFullYear()}~${s.b.getFullYear()}`; return e; }) : []));
  $('#ms').replaceChildren(...M.all.filter((m) => layers[m.layer]).map((m) => { const l = document.createElement('li'), a = document.createElement('div'), b = document.createElement('button'), n = document.createElement('small'), w = document.createElement('small'), k = Math.round(daysBetween(M.today, m.date) / 7); if (m.date <= M.today) l.className = 'is-past'; l.style.setProperty('--c', LAYER[m.layer]); b.type = 'button'; b.className = 'go'; b.textContent = m.label; b.onclick = () => { sheet.close(); const c = cellOf(M.dob, m.date); if (c.y < M.rows) { fx.focus({ preventScroll: true }); cursor = c; tipOn(c); say(c); } }; n.textContent = m.note; n.style.display = 'block'; a.append(b, n); w.className = 'when'; w.append(`${fmtD(m.date)} · 만 ${ageAt(M.dob, m.date)}세`, document.createElement('br'), k === 0 ? '이번 주' : k > 0 ? `${fmt(k)}주 뒤` : `${fmt(-k)}주 전`); l.append(a, w); if (m.layer === 'mine') { const d = document.createElement('button'); d.type = 'button'; d.className = 'k-btn del'; d.textContent = '지우기'; d.setAttribute('aria-label', `${m.label} 이정표 지우기`); d.onclick = () => { store.mine.splice(m.idx, 1); save(); model(); drawInk(); renderMiles(); }; l.append(d); } return l; }));
}
$('#add').addEventListener('submit', (e) => { e.preventDefault(); if (M.example) { toast('먼저 태어난 날을 적어 주세요.'); return; } const d = parse($('#add-d').value), label = $('#add-t').value.trim(); if (!d || !label) return; if (d < M.dob) { toast('태어난 날보다 앞선 날짜입니다.'); return; } if (store.mine.length >= 40) { toast('이정표는 40개까지 저장할 수 있습니다.'); return; } store.mine.push({ d: $('#add-d').value, label }); save(); $('#add-t').value = ''; model(); drawInk(); renderMiles(); toast('노트에 표시했습니다.'); });

const num = (c, l, n, s) => { const d = document.createElement('div'), a = document.createElement('span'), b = document.createElement('b'), e = document.createElement('small'); d.style.setProperty('--c', c); a.textContent = l; b.textContent = n; e.textContent = s; d.append(a, b, e); return d; };
function renderCount() {
  const { today, end, dob, basis, sex, age, ex, statEndAge } = M, ahead = end > today, days = daysBetween(dob, today), min = days * 1440, big = (n) => (n >= 1e8 ? `약 ${(n / 1e8).toFixed(1)}억` : n >= 1e4 ? `약 ${fmt(n / 1e4)}만` : fmt(n)), left = Math.max(0, daysBetween(today, end)), bd = (y) => birthdayAt(dob, y - dob.getFullYear()), C = Object.values(INK).slice(0, 5);
  $('#past').replaceChildren(num(INK[1], '살아온 날', `${fmt(days)}일`, `${fmt(Math.floor(days / 7))}주, 그리고 ${days % 7}일`), num(INK[2], '함께한 보름달', `약 ${fmt(days / SYNODIC)}번`, '흐린 날에도 달은 차고 기울었습니다'), num(INK[3], '심장이 뛴 횟수', `${big(min * 80)}번`, '분당 80회로 가정한 어림값'), num(INK[4], '숨 쉰 횟수', `${big(min * 16)}번`, '분당 16회로 가정한 어림값'), num(INK[5], '잠으로 보낸 시간', `약 ${(days / 3 / 365.2425).toFixed(1)}년`, '하루 8시간 잤다고 가정'), num(INK.g, '해를 따라 돈 거리', `${big(days / 365.2425 * 9.4e8)} km`, '지구 공전 궤도 한 바퀴는 약 9억 4천만 km'));
  $('#left-p').textContent = ahead ? `${basis === 'stat' ? '통계상 평균' : `${basis}세`}까지 ${fmt(Math.floor(left / 7))}주, 약 ${(left / 365.2425).toFixed(1)}년입니다(${fmtD(end)} 무렵). 적다고 느껴진다면 하나하나가 그만큼 귀하다는 뜻입니다.` : '고른 기준을 이미 넘어섰습니다. 오늘부터의 모든 날이 덤입니다.';
  const s = nextAfter(today, seollal), h = nextAfter(today, chuseok); $('#left').replaceChildren(...(ahead ? [num(C[0], '주말', `${fmt(countSaturdays(today, end))}번`, '토요일로 센 수'), num(C[1], '여름', `${countSummers(today, end)}번`, '6~8월을 한 번으로, 지금 여름이면 포함'), num(C[2], '보름달', `약 ${fmt(left / SYNODIC)}번`, '29.53일마다 한 번'), num(C[3], '설날', `${countYearly(today, end, seollal)}번`, s ? `다음 설날은 ${fmtD(s)}` : ''), num(C[4], '추석', `${countYearly(today, end, chuseok)}번`, h ? `다음 추석은 ${fmtD(h)}` : ''), num(INK.g, '생일', `${countYearly(today, end, bd)}번`, `다음 생일까지 ${daysBetween(today, nextAfter(today, bd))}일`)] : []));
  $('#basis').textContent = `2025년 생명표에서 ${SEX_LABEL[sex]}의 기대수명(0세)은 ${EX[sex][0].toFixed(1)}년이지만, 이미 만 ${Math.floor(age)}세까지 온 사람은 평균 ${ex.toFixed(1)}년을 더 살아 약 ${statEndAge.toFixed(1)}세에 닿습니다. 평균일 뿐, 한 사람의 앞날을 예측하지 않습니다.${basis !== 'stat' ? ` 지금 노트는 ${basis}세까지 그렸습니다.` : ''}`;
}

/* ---------- 간직하기 ---------- */
function poster(c) {
  const W = 1240, H = 1754, q = c.getContext('2d'), top = 236, av = H - top - 96, gaps = Math.floor((M.rows - 1) / 10), cw = 18.6, ch = Math.min(18.6, av / (M.rows + gaps * 0.4)), geo = frame({ two: false, bx: 72, bw: W, mx: W, per: M.rows, pw: W, ml: 48, mr: 150, cw, ch, dg: ch * 0.4, rows: M.rows, top, fs: 22, k: 1.6 });
  c.width = W; c.height = H; q.fillStyle = '#fcf8ec'; q.fillRect(0, 0, W, H); q.textBaseline = 'alphabetic'; q.textAlign = 'left'; q.fillStyle = '#2f3338'; q.font = '700 92px Gaegu, sans-serif'; q.fillText('인생 노트', 116, 136); q.font = '27px "Gowun Dodum", sans-serif'; q.fillStyle = '#55595d'; q.fillText('한 줄은 한 살, 한 칸은 한 주', 120, 184); q.textAlign = 'right'; q.fillStyle = '#b83e27'; q.font = '700 80px Gaegu, sans-serif'; q.fillText(`${fmt(weeks())}주`, 1086, 136); q.fillStyle = '#55595d'; q.font = '27px "Gowun Dodum", sans-serif'; q.fillText(`${fmtK(M.today)}까지`, 1086, 184);
  sheetGrid(q, geo, M.endI); for (let i = 0; i < M.rows * 52; i++) paintCell(q, geo, i); cell(q, geo, M.now.y, M.now.w, '#d2503a'); for (const i of new Set([...M.marks.keys(), ...M.notes.keys()])) paintMarks(q, geo, i); margin(q, geo, false); q.textAlign = 'center'; q.textBaseline = 'alphabetic'; q.fillStyle = '#5b5f63'; q.font = '24px "Gowun Dodum", sans-serif'; q.fillText('이상한 실험실 lab.jsbean.art/life-weeks', W / 2, H - 38);
}
$('#b-png').onclick = async () => { poster($('#poster')); if (await savePNG($('#poster'), 'life-weeks')) toast('그림을 저장했습니다.'); };
$('#b-print').onclick = () => { poster($('#poster')); const i = $('#print'); i.onload = () => { i.hidden = false; sheet.close(); window.print(); i.hidden = true; }; i.src = $('#poster').toDataURL('image/png'); };
function shareText() { const n = weeks(); let t = `나는 지금까지 ${fmt(n)}주를 살았어요. 이번 주는 내 인생의 ${fmt(n + 1)}번째 주.`; if ($('#share-dob').checked && !M.example) t += ` (${fmtK(M.dob)}생)`; return `${t} 한 칸에 한 주씩, 내 인생 달력을 그려 봤어요.`; }
const renderShare = () => { $('#share-p').textContent = shareText(); }; $('#share-dob').onchange = renderShare;
$('#b-share').onclick = () => { if (M.example) { toast('먼저 태어난 날을 적어 주세요. 지금은 예시입니다.'); return; } window.WonderLab?.share({ title: document.title, text: shareText(), url: location.href.split('#')[0] }); };

/* ---------- 설정 ---------- */
const today = iso(new Date()); $('#dob').max = $('#dob0').max = today; let armed = false;
const okDob = (v) => { const d = parse(v); return d && d <= new Date() && d.getFullYear() >= 1900; };
function setDob(v, anim) { if (!okDob(v)) return false; if (M.example) { store.notes = {}; store.paint = []; } store.dob = v; store.sex = M.sex; store.basis = M.basis; store.layers = { ...layers }; render(anim); save(); return true; }
$('#slip').addEventListener('submit', (e) => { e.preventDefault(); audio.ensure(); setDob($('#dob0').value, true); });
$('#dob').addEventListener('change', () => setDob($('#dob').value));
for (const r of $$('input[name="sex"], input[name="basis"]')) r.addEventListener('change', () => { store[r.name] = r.value; render(); save(); });
audio.bindMute($('#b-mute')); $('#b-again').onclick = () => { sheet.close(); begin(); };
$('#b-forget').onclick = (e) => { if (!armed) { armed = true; e.currentTarget.textContent = '한 번 더 누르면 모두 지웁니다'; return; } try { localStorage.removeItem(KEY); } catch { /* 무시 */ } store = {}; tidy(); Object.assign(layers, { school: true, avg: true, law: true, mine: true }); $('#dob0').value = ''; sheet.close(); render(true); toast('이 기기에 저장한 내용을 모두 지웠습니다.'); };

function render(anim) { model(); if (cursor && cursor.y >= M.rows) cursor = null; $('#slip').hidden = !M.example; $('#s-now').textContent = `이번 주는 만 ${M.now.y}세의 ${M.now.w + 1}번째 주입니다.`; if (!anim) { intro = null; showCount(weeks()); } lay(true); if (anim) begin(); }

/* ---------- 매 프레임 ---------- */
let away = 0;
function frameDraw(_, dt, time) {
  lay(); g.clearRect(0, 0, G.w, G.h); const calm = reduced(), PL = G.two ? (G.low ? 104 : 178) : 112;
  if (intro) {
    intro.t += dt; const k = clamp(intro.t / intro.T), e = k < 0.5 ? 2 * k * k : 1 - (2 - 2 * k) ** 2 / 2, to = Math.min(M.nowI - 1, Math.floor(e * M.nowI)); for (let i = intro.i + 1; i <= to; i++) { paintCell(ig, G, i); if (M.marks.has(i)) paintMarks(ig, G, i); } intro.i = Math.max(intro.i, to); showCount(Math.round(weeks() * e)); if ((intro.s -= dt) < 0) { intro.s = 0.07; if (audio.ctx) scratch(0.9, Math.sin(time * 40) > 0); }
    const i = Math.max(0, intro.i), p = G.at(i / 52 | 0, i % 52); pencil(g, p.x + G.cw, p.y + G.ch / 2 + Math.sin(time * 60) * 2, 0.86, PL, '#e7b23c', '#3b4148', 3); if (k >= 1) endIntro(); return;
  }
  // 이번 주: 오늘까지만큼 칠해지는 중
  const n = M.now, p = G.at(n.y, n.w), r = cellRange(M.dob, n.y, n.w), part = (daysBetween(r.start, M.today) + 1) / (daysBetween(r.start, r.end) + 1), cyc = calm ? 1 : (time % 5) / 3, q = Math.min(1, cyc), s = Math.max(G.cw, G.ch); cell(g, G, n.y, n.w, '#d2503a', 1, Math.max(0.12, part * q)); ring(g, p.x + G.cw / 2, p.y + G.ch / 2, s * 1.15, '#c2452d', G.cw > 8 ? 2 : 1.6, 5);
  const near = hover && Math.abs(hover.y - n.y) < 90 / G.ch && Math.abs(hover.w - n.w) < 200 / G.cw; away = damp(away, near || drag || cursor || memo.open ? 1 : 0, 9, dt);
  if (!M.example || G.two) { const f = G.low ? 14 : G.two ? 19 : 16, lx = n.w >= 41 ? -1 : 1; g.font = `700 ${f}px Gaegu, sans-serif`; g.textAlign = lx > 0 ? 'left' : 'right'; g.textBaseline = 'middle'; g.lineWidth = 5; g.strokeStyle = 'rgba(252,248,236,.92)'; const X = p.x + G.cw / 2 + lx * (s * 1.2 + 7), Y = p.y + G.ch * 0.5 + (G.two ? 0 : 1); g.lineJoin = 'round'; g.strokeText('이번 주', X, Y); g.fillStyle = '#b83e27'; g.fillText('이번 주', X, Y); }
  if (away < 0.97) { g.globalAlpha = 1 - away; const hx = p.x + G.cw * part * q, hy = p.y + G.ch * (0.5 + (cyc < 1 && !calm ? Math.sin(time * 26) * 0.38 : 0.3)), lift = cyc < 1 ? 0 : Math.min(12, (cyc - 1) * 40); pencil(g, hx + away * 30 + lift * 0.4, hy + away * 20 + lift * 0.2, 0.92, PL, '#d2503a', '#b83e27', lift + away * 24); g.globalAlpha = 1; }
  // 끌고 있는 범위, 가리킨 칸
  const a = drag && pen !== 'note' ? drag.a : anchor && cursor ? anchor : null; if (a) { const b = drag ? drag.b : cursor; let i = a.y * 52 + a.w, j = b.y * 52 + b.w; if (i > j) [i, j] = [j, i]; for (let k = i; k <= j; k++) { if (pen === 'rub') { const c = G.at(k / 52 | 0, k % 52); g.fillStyle = 'rgba(252,248,236,.72)'; g.fillRect(c.x, c.y, G.cw, G.ch); } else cell(g, G, k / 52 | 0, k % 52, INK[pen], 0.95); } }
  const c = cursor || hover; if (c) { const z = G.at(c.y, c.w); g.strokeStyle = '#1f2529'; g.lineWidth = 2; g.strokeRect(z.x - 1.5, z.y - 1.5, G.cw + 3, G.ch + 3); if (pen !== 'note' && !loupe && hover) { if (pen !== 'rub') pencil(g, z.x + G.cw / 2, z.y + G.ch / 2, 0.86, PL * 0.8, INK[pen], INK[pen], drag ? 0 : 8); } }
  if (loupe && c) { const z = G.at(c.y, c.w), R = 52, K = G.cw > 8 ? 2.4 : 4, ox = z.x + G.cw / 2, oy = z.y + G.ch / 2; g.save(); g.beginPath(); g.arc(loupe.x, loupe.y, R, 0, 7); g.shadowColor = 'rgba(30,10,0,.55)'; g.shadowBlur = 16; g.shadowOffsetY = 6; g.fillStyle = '#fcf8ec'; g.fill(); g.shadowColor = 'transparent'; g.clip(); const w = R * 2 / K; for (const im of [deskC, inkC]) g.drawImage(im, (ox - w / 2) * D, (oy - w / 2) * D, w * D, w * D, loupe.x - R, loupe.y - R, R * 2, R * 2); g.strokeStyle = '#c2452d'; g.lineWidth = 2.5; g.strokeRect(loupe.x - G.cw * K / 2, loupe.y - G.ch * K / 2, G.cw * K, G.ch * K); g.restore(); g.strokeStyle = '#4a3322'; g.lineWidth = 5; g.beginPath(); g.arc(loupe.x, loupe.y, R, 0, 7); g.stroke(); g.strokeStyle = '#d8b26d'; g.lineWidth = 1.6; g.stroke(); }
}
window.__lab = { get M() { return M; }, get G() { return G; }, get intro() { return !!intro; }, get pen() { return pen; }, get store() { return store; }, weeks, poster };
render(true); loop({ render: frameDraw });
document.fonts?.load('700 20px Gaegu', '이번 주').then(() => { lay(true); });
