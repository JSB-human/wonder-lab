import { $, $$, clamp, rng, fitCanvas, audio, haptic, reduced } from '../lib/kit.js';

/* ---------- 문제 ---------- */
const DO = ['도', '도♯', '레', '레♯', '미', '파', '파♯', '솔', '솔♯', '라', '라♯', '시', '높은 도'];
const SETS = {
  note: { name: '단음', steps: [[0, 4, 7], [2, 5], [9, 11, 12], [1, 3, 6, 8, 10]], items: DO.map((n, i) => ({ id: i, name: n, s: [i] })) },
  iv: { name: '음정', steps: [[7, 12, 4], [3, 5], [2, 1], [9, 8], [10, 11, 6]], items: [null, ['단2도', '반음 하나'], ['장2도', '반음 둘'], ['단3도', '반음 셋'], ['장3도', '반음 넷'], ['완전4도', '반음 다섯'], ['증4도', '반음 여섯'], ['완전5도', '반음 일곱'], ['단6도', '반음 여덟'], ['장6도', '반음 아홉'], ['단7도', '반음 열'], ['장7도', '반음 열하나'], ['옥타브', '반음 열둘']].map((x, i) => x && { id: i, name: x[0], sub: x[1], s: [0, i] }) },
  chord: { name: '화음', steps: [[0, 1], [2, 3], [4, 5, 6]], items: [['장3화음', '메이저', [0, 4, 7]], ['단3화음', '마이너', [0, 3, 7]], ['감3화음', '디미니시드', [0, 3, 6]], ['증3화음', '오그먼티드', [0, 4, 8]], ['속7화음', '도미넌트 7', [0, 4, 7, 10]], ['장7화음', '메이저 7', [0, 4, 7, 11]], ['단7화음', '마이너 7', [0, 3, 7, 10]]].map((x, i) => ({ id: i, name: x[0], sub: x[1], s: x[2] })) }
};
/* ---------- 간격 반복: 맞힐수록 다음에 나올 때까지 길어지고, 틀리면 금방 다시 나온다 ---------- */
const GAP = [0, 40e3, 3 * 60e3, 15 * 60e3, 20 * 36e5, 3 * 864e5];
const SAVE = 'wl_pitch_book'; let book = { note: {}, iv: {}, chord: {}, step: { note: 0, iv: 0, chord: 0 }, ref: true };
try { const s = JSON.parse(localStorage.getItem(SAVE)); if (s?.step) book = { ...book, ...s }; } catch { /* 처음 */ }
const save = () => { try { localStorage.setItem(SAVE, JSON.stringify(book)); } catch { /* 저장 불가 */ } };
const card = (m, id) => (book[m][id] ||= { box: 0, due: 0, n: 0, ok: 0 });
const open = (m) => SETS[m].steps.slice(0, book.step[m] + 1).flat();
export function choose(m, now = Date.now(), rand = Math.random, last = null) {
  const ids = open(m).filter((i) => i !== last || open(m).length < 2), w = ids.map((i) => { const c = card(m, i); return (6 - c.box) ** 1.6 * (c.due <= now ? 1 + Math.min(2, (now - c.due) / 6e5) : 0.12); }); let r = rand() * w.reduce((a, b) => a + b, 0);
  for (let k = 0; k < ids.length; k++) { r -= w[k]; if (r <= 0) return ids[k]; } return ids.at(-1);
}
function grade(m, id, ok, now = Date.now()) {
  const c = card(m, id); c.n++; if (ok) { c.ok++; c.box = Math.min(5, c.box + 1); c.due = now + GAP[c.box]; } else { c.box = Math.max(0, c.box - 2); c.due = now; }
  let up = null; const st = SETS[m].steps; if (ok && book.step[m] < st.length - 1 && open(m).every((i) => card(m, i).box >= 3)) { book.step[m]++; up = st[book.step[m]].map((i) => SETS[m].items[i].name); } save(); return up;
}

/* ---------- 피아노 음 합성 ---------- */
export function pianoNote(midi, sr) {
  const f = 440 * 2 ** ((midi - 69) / 12), len = Math.floor(sr * 3.2), o = new Float32Array(len), r = rng(midi), B = 0.00035 * 2 ** ((midi - 60) / 10); // B: 강철 현이 뻣뻣해서 배음이 조금씩 높아지는 정도
  for (let n = 1; n <= 18; n++) {
    const fn = f * n * Math.sqrt(1 + B * n * n) / Math.sqrt(1 + B); if (fn > 11000) break; const a = Math.abs(Math.sin(Math.PI * n / 7.3)) / n ** 1.25 * Math.exp(-fn / 5200);
    for (const [cent, g, t60] of [[-0.35, 0.62, 5.5], [0.45, 0.38, 1.5]]) { const w = 6.283185307 * fn * 2 ** (cent / 1200) / sr, k = Math.exp(-6.9 / (sr * t60 * (261 / f) ** 0.4 / (1 + n * 0.22))), c = 2 * Math.cos(w) * k, k2 = k * k, p = r() * 0.6; let x = Math.sin(p) * a * g, y = Math.sin(w + p) * k * a * g; for (let i = 0; i < len; i++) { o[i] += x; const z = c * y - k2 * x; x = y; y = z; } }
  }
  let l = 0; for (let i = 0; i < sr * 0.03; i++) { l += (r() * 2 - 1 - l) * 0.12; o[i] += l * 0.32 * Math.exp(-i / sr * 160); }
  const at = sr * 0.002 | 0, rl = sr * 0.4 | 0; let pk = 0; for (let i = 0; i < at; i++) o[i] *= i / at; for (let i = 0; i < rl; i++) o[len - 1 - i] *= i / rl; for (const v of o) pk = Math.max(pk, Math.abs(v)); for (let i = 0; i < len; i++) o[i] /= pk; return o;
}
const bank = new Map(), live = new Set();
function bufOf(c, m) { let b = bank.get(m); if (!b) { const d = pianoNote(m, c.sampleRate); b = c.createBuffer(1, d.length, c.sampleRate); b.copyToChannel(d, 0); bank.set(m, b); } return b; }
export function strike(c, out, wet, m, t, vel = 0.8, dur = 1.6, k = 1) { const s = c.createBufferSource(), g = c.createGain(), f = c.createBiquadFilter(), p = c.createStereoPanner(), w = c.createGain(); s.buffer = bufOf(c, m); f.type = 'lowpass'; f.Q.value = 0.4; f.frequency.value = 900 + vel * 6500; g.gain.setValueAtTime(0.78 * vel * k, t); g.gain.setTargetAtTime(0, t + dur, 0.12); p.pan.value = clamp((m - 72) / 40, -0.4, 0.4); w.gain.value = 0.28; s.connect(f).connect(g).connect(p).connect(out); p.connect(w).connect(wet); s.start(t); s.stop(t + dur + 0.9); return g; }
function hush() { const t = audio.now; for (const g of live) { try { g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(0, t, 0.05); } catch { /* 끝남 */ } } live.clear(); timers.forEach(clearTimeout); timers = []; $$('.is-down').forEach((k) => k.classList.remove('is-down')); }
let timers = []; const later = (f, ms) => { timers.push(setTimeout(f, ms)); };
const played = [];
function sound(list) { // [{m, at, dur, vel, show}]
  const c = audio.ensure(); if (!c) return; const t0 = c.currentTime + 0.06; for (const n of list) { live.add(strike(c, audio.master, audio.wet, n.m, t0 + n.at, n.vel ?? 0.8, n.dur ?? 1.3, n.k ?? 1)); played.push({ m: n.m, t: t0 + n.at }); if (n.show) { later(() => press(n.m, true), (n.at + 0.06) * 1000); later(() => press(n.m, false), (n.at + 0.06 + Math.min(n.dur ?? 1.3, 0.7)) * 1000); } } if (played.length > 200) played.splice(0, 100);
}

/* ---------- 문제 내기 ---------- */
let mode = 'note', q = null, state = 'idle', streak = 0, best = 0, day = [], lastId = null, stave = [];
try { best = Math.max(+(localStorage.getItem('wl_pitch_best') || 0), window.WonderLab?.load()['pitch-trainer']?.best?.streak || 0); } catch { /* 없음 */ }
if (best) window.WonderLab?.record({ streak: best }, (p, n) => n.streak > (p.streak || 0)); // 예전 기록을 홈에도 이어 준다
const it = () => SETS[mode].items[q.id];
function tones(item, root, at = 0, show = false) { const s = item.s.map((x) => root + x); if (mode === 'note') return [{ m: s[0], at, show }]; if (mode === 'iv') return [{ m: s[0], at, dur: 0.75, show }, { m: s[1], at: at + 0.8, dur: 1.3, show }]; return s.map((m, i) => ({ m, at: at + i * 0.018, dur: 1.9, k: 0.68, show })); }
function hear() { if (!q) return; hush(); const ref = mode === 'note' && book.ref; if (ref) { sound([{ m: 60, at: 0, dur: 0.6, vel: 0.55 }, ...tones(it(), q.root, 1.05)]); } else sound(tones(it(), q.root)); }
function ask() {
  hush(); clearMarks(); if (mode === 'free') return; const id = choose(mode, Date.now(), Math.random, lastId); lastId = id;
  q = { id, root: mode === 'note' ? 60 : 60 + Math.floor(Math.random() * (mode === 'iv' ? (SETS.iv.items[id].s[1] > 9 ? 1 : 5) : 5)) }; state = 'ask'; stave = mode === 'note' ? [] : mode === 'iv' ? [{ m: q.root, c: '#2c211b' }] : []; draw();
  say({ note: book.ref ? '도 다음에 들리는 음은 무엇일까요?' : '무슨 음일까요? 건반을 눌러 주세요.', iv: '두 음은 얼마나 떨어져 있을까요?', chord: '어떤 화음일까요?' }[mode]); $('#b-hear').textContent = '다시 듣기'; hear();
}
function answer(id) {
  if (state !== 'ask') return; const items = SETS[mode].items, right = q.id, ok = id === right, c0 = card(mode, right).box; state = 'told'; haptic(ok ? 10 : 25); hush(); const up = grade(mode, right, ok);
  day.push(ok); const full = items[right].s.map((x) => ({ m: q.root + x, c: '#2c211b' })); stave = full; if (!ok && mode === 'note') stave = [{ m: 60 + id, c: '#b04a40' }, ...full];
  mark(right, 'is-ok'); if (!ok) mark(id, 'is-no');
  if (ok) { streak++; if (streak > best) { best = streak; try { localStorage.setItem('wl_pitch_best', best); } catch { /* 저장 불가 */ } window.WonderLab?.record({ streak: best }, (p, n) => n.streak > (p.streak || 0)); } sound(mode === 'note' ? [{ m: q.root + items[right].s[0], at: 0, show: true, vel: 0.6 }] : tones(items[right], q.root, 0, true)); say(`맞았어요. ${items[right].name}${items[right].sub ? `, ${items[right].sub}` : ''}.`); }
  else { streak = 0; const a = tones(items[id], q.root, 0.15, true), gap = mode === 'iv' ? 2.5 : 1.5; sound([...a, ...tones(items[right], q.root, gap, true)]); const d = mode === 'note' ? `${josa(items[right].name, '을', '를')} ${items[id].name}${ro(items[id].name)} 들으셨어요. 반음 ${Math.abs(items[right].s[0] - items[id].s[0])}개 차이입니다.` : `${josa(items[right].name, '이', '가')} 정답이에요. 고른 소리와 이어서 들어 보세요.`; say(d); }
  if (up) later(() => window.WonderLab?.toast(`진도가 올라갔어요. 이제 ${up.join(', ')}도 나옵니다.`), 500);
  tally(); grapes(); draw(); const b = $('#b-hear');
  if (day.length % 10 === 0) { const n = day.slice(-10).filter(Boolean).length; later(() => { say(`열 번 연습 끝. ${n}개 맞혔어요.${weak()}`); }, ok ? 1500 : 3600); b.textContent = '열 번 더 하기'; state = 'rest'; }
  else { b.textContent = '다음 문제'; if (ok) later(() => { if (state === 'told') ask(); }, mode === 'note' ? 1250 : 2300); }
}
const code = (s) => { const c = s.charCodeAt(s.replace('♯', '').length - 1); return s.endsWith('♯') ? 20 : c >= 0xac00 ? (c - 0xac00) % 28 : 0; }; // ♯은 '샤프'로 읽어 받침 없음으로 본다
const jong = (s) => !s.endsWith('♯') && code(s) > 0, josa = (s, a, b) => s + (jong(s) ? a : b), ro = (s) => (jong(s) && code(s) !== 8 ? '으로' : '로');
function weak() { const m = mode, w = open(m).map((i) => [i, card(m, i)]).filter(([, c]) => c.n > 1 && c.ok / c.n < 0.75).sort((a, b) => a[1].ok / a[1].n - b[1].ok / b[1].n).slice(0, 2).map(([i]) => SETS[m].items[i].name); return w.length ? ` ${w.join(', ')} 소리를 더 자주 낼게요.` : ''; }

/* ---------- 건반 ---------- */
const PC = [0, 2, 4, 5, 7, 9, 11], KB = { 60: 'a', 61: 'w', 62: 's', 63: 'e', 64: 'd', 65: 'f', 66: 't', 67: 'g', 68: 'y', 69: 'h', 70: 'u', 71: 'j', 72: 'k' }; let keyEl = {};
function buildKeys() {
  const wide = innerWidth > 760, whites = wide ? 15 : 8, box = document.createElement('div'); box.className = 'keys'; keyEl = {};
  for (let i = 0; i < whites; i++) { const m = 60 + 12 * Math.floor(i / 7) + PC[i % 7], b = document.createElement('button'); b.type = 'button'; b.className = 'w'; b.dataset.m = m; b.textContent = m === 60 || m === 72 || !wide ? DO[m % 12] : ''; b.setAttribute('aria-label', `${m >= 72 ? '높은 ' : ''}${DO[m % 12]}`); box.append(b); keyEl[m] = b; }
  for (let i = 0; i < whites - 1; i++) if (![2, 6].includes(i % 7)) { const m = 61 + 12 * Math.floor(i / 7) + PC[i % 7], b = document.createElement('button'), w = wide ? 58 : 68; b.type = 'button'; b.className = 'b'; b.dataset.m = m; b.style.left = `calc(${(i + 1) / whites * 100}% - ${w / whites / 2}%)`; b.style.width = `${w / whites}%`; b.setAttribute('aria-label', DO[m % 12]); box.append(b); keyEl[m] = b; }
  $('#piano').replaceChildren(box); locks();
}
const locks = () => { for (const [m, b] of Object.entries(keyEl)) b.classList.toggle('is-lock', mode === 'note' && !open('note').includes(m - 60)); };
const press = (m, d) => keyEl[m]?.classList.toggle('is-down', d);
const mark = (id, c) => { if (mode === 'note') keyEl[60 + id]?.classList.add(c); else $(`#ans [data-id="${id}"]`)?.classList.add(c); };
const clearMarks = () => $$('.is-ok,.is-no').forEach((e) => e.classList.remove('is-ok', 'is-no'));
const freeN = [];
function tap(m) {
  const quiz = mode === 'note' && state === 'ask' && m <= 72; if (quiz) { if (!open('note').includes(m - 60)) { say('아직 나오지 않은 음이에요. 밝은 건반 가운데서 골라 주세요.'); return; } answer(m - 60); press(m, true); later(() => press(m, false), 260); return; }
  const c = audio.ensure(); if (!c) return; strike(c, audio.master, audio.wet, m, c.currentTime + 0.004, 0.8, 1.2); played.push({ m, t: c.currentTime }); press(m, true); setTimeout(() => press(m, false), 200); haptic(4);
  if (mode === 'free') { const now = performance.now(); while (freeN.length && now - freeN[0].t > 1500) freeN.shift(); freeN.push({ m, t: now }); if (freeN.length > 5) freeN.shift(); stave = freeN.map((x) => ({ m: x.m, c: '#2c211b' })); draw(); say(nameChord() || DO[m % 12]); }
}
function nameChord() { const s = [...new Set(freeN.map((x) => x.m))].sort((a, b) => a - b); if (s.length === 2) return `${DO[s[0] % 12]}와 ${DO[s[1] % 12]}, ${SETS.iv.items[s[1] - s[0]]?.name || `반음 ${s[1] - s[0]}개`}`.replace(/^(솔|시)와/, '$1과'); if (s.length < 3) return ''; const r = s.map((x) => x - s[0]).join(), h = SETS.chord.items.find((x) => x.s.join() === r); return h ? `${DO[s[0] % 12]} ${h.name}` : ''; }
const fingers = new Map(), P = $('#piano');
P.addEventListener('pointerdown', (e) => { const k = e.target.closest('[data-m]'); if (!k) return; e.preventDefault(); k.focus({ preventScroll: true }); fingers.set(e.pointerId, +k.dataset.m); try { k.releasePointerCapture(e.pointerId); } catch { /* 잡지 않음 */ } tap(+k.dataset.m); });
addEventListener('pointermove', (e) => { if (!fingers.has(e.pointerId)) return; const k = document.elementFromPoint(e.clientX, e.clientY)?.closest?.('[data-m]'); if (k && +k.dataset.m !== fingers.get(e.pointerId) && !(mode === 'note' && state !== 'idle')) { fingers.set(e.pointerId, +k.dataset.m); tap(+k.dataset.m); } });
for (const t of ['pointerup', 'pointercancel']) addEventListener(t, (e) => fingers.delete(e.pointerId));
P.addEventListener('click', (e) => { if (e.detail === 0) { const k = e.target.closest('[data-m]'); if (k) tap(+k.dataset.m); } });
addEventListener('keydown', (e) => { if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return; const k = e.key.toLowerCase(), m = Object.keys(KB).find((x) => KB[x] === k); if (m) return tap(+m); if (/^[1-9]$/.test(k)) { $$('#ans .k-btn')[+k - 1]?.click(); } if (k === ' ' && !e.target.matches('button')) { e.preventDefault(); $('#b-hear').click(); } });

/* ---------- 오선지 ---------- */
const cv = $('#staff'), g = cv.getContext('2d'); const view = fitCanvas(cv, { ctx: g, onResize: () => queueMicrotask(draw) });
const CLEF = [[0.1, -0.55], [-0.52, -0.2], [-0.4, 0.5], [0.2, 0.82], [0.95, 0.35], [0.95, -0.55], [0.15, -1.02], [-0.9, -0.72], [-1.32, 0.2], [-0.88, 1.35], [0.05, 2.4], [0.72, 3.5], [0.6, 4.55], [0.22, 4.85], [-0.2, 4.1], [-0.1, 2.6], [0.24, 0], [0.55, -1.9], [0.32, -2.75], [-0.3, -2.85], [-0.62, -2.4]], CW = [0.1, 0.16, 0.2, 0.24, 0.34, 0.34, 0.2, 0.14, 0.2, 0.3, 0.34, 0.24, 0.16, 0.12, 0.14, 0.14, 0.14, 0.14, 0.12, 0.12, 0.16];
const STEP = [0, 0, 1, 1, 2, 3, 3, 4, 4, 5, 5, 6];
function draw() {
  const { w, h } = view; g.clearRect(0, 0, w, h); const s = Math.min(h / 9.4, 18), wd = Math.min(w - 16, 470), x0 = (w - wd) / 2, y0 = h / 2 + s * 2; // y0: 맨 아랫줄(미4)
  g.strokeStyle = '#6b594b'; g.lineWidth = 1.1; g.beginPath(); for (let i = 0; i < 5; i++) { g.moveTo(x0, y0 - i * s); g.lineTo(x0 + wd, y0 - i * s); } g.moveTo(x0 + wd, y0); g.lineTo(x0 + wd, y0 - 4 * s); g.stroke();
  const cx = x0 + s * 2.1, cy = y0 - s; g.strokeStyle = g.fillStyle = '#2c211b'; g.lineCap = 'round'; const n = CLEF.length, C = (i) => CLEF[clamp(i, 0, n - 1)];
  for (let i = 0; i < n - 1; i++) for (let k = 0; k < 8; k++) { const f = (t) => { const [a, b, c, d] = [C(i - 1), C(i), C(i + 1), C(i + 2)]; return [0, 1].map((j) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t ** 3)); }, p = f(k / 8), q = f((k + 1) / 8); g.lineWidth = s * (CW[i] + (CW[i + 1] - CW[i]) * k / 8); g.beginPath(); g.moveTo(cx + p[0] * s, cy - p[1] * s); g.lineTo(cx + q[0] * s, cy - q[1] * s); g.stroke(); }
  g.beginPath(); g.arc(cx - s * 0.45, cy + s * 2.35, s * 0.3, 0, 7); g.fill();
  const seq = mode === 'chord' ? null : stave.length; stave.forEach((o, i) => {
    const st = STEP[o.m % 12] + 7 * (Math.floor(o.m / 12) - 5) - 2, y = y0 - st * s / 2, sharp = [1, 3, 6, 8, 10].includes(o.m % 12), prev = i && !seq ? STEP[stave[i - 1].m % 12] + 7 * (Math.floor(stave[i - 1].m / 12) - 5) - 2 : -9, x = seq ? x0 + wd * (seq === 1 ? 0.55 : 0.36 + 0.5 * i / (seq - 1)) : x0 + wd * 0.55 + (st - prev === 1 ? s * 1.2 : 0);
    g.strokeStyle = '#6b594b'; g.lineWidth = 1.1; g.beginPath(); for (let l = -2; l >= st; l -= 2) { g.moveTo(x - s * 1.1, y0 - l * s / 2); g.lineTo(x + s * 1.1, y0 - l * s / 2); } for (let l = 10; l <= st; l += 2) { g.moveTo(x - s * 1.1, y0 - l * s / 2); g.lineTo(x + s * 1.1, y0 - l * s / 2); } g.stroke();
    g.fillStyle = o.c; g.save(); g.translate(x, y); g.rotate(-0.32); g.beginPath(); g.ellipse(0, 0, s * 0.66, s * 0.46, 0, 0, 7); g.fill(); g.fillStyle = '#fbf4e3'; g.beginPath(); g.ellipse(0, 0, s * 0.42, s * 0.2, 0.5, 0, 7); g.fill(); g.restore();
    if (sharp) { const a = x - s * (1.35 + (seq ? 0 : (i % 2) * 0.9)); g.strokeStyle = o.c; g.lineWidth = 1.5; g.beginPath(); g.moveTo(a - s * 0.17, y - s * 0.75); g.lineTo(a - s * 0.17, y + s * 0.85); g.moveTo(a + s * 0.17, y - s * 0.85); g.lineTo(a + s * 0.17, y + s * 0.75); g.stroke(); g.lineWidth = 2.8; g.beginPath(); g.moveTo(a - s * 0.42, y - s * 0.16); g.lineTo(a + s * 0.42, y - s * 0.36); g.moveTo(a - s * 0.42, y + s * 0.36); g.lineTo(a + s * 0.42, y + s * 0.16); g.stroke(); }
  });
  if (state === 'ask' && mode !== 'free') { g.fillStyle = 'rgba(43,63,120,.5)'; g.font = `400 ${s * 3}px "Hi Melody", cursive`; g.textAlign = 'center'; g.fillText('?', x0 + wd * (mode === 'iv' ? 0.72 : 0.55), y0 - s); }
}

/* ---------- 카드와 화면 ---------- */
const say = (t) => { $('#msg').textContent = t; };
const grape = (n, lock) => { const P5 = [[11, 13], [23, 13], [5.5 + 5.5, 24], [23, 24], [17, 34]]; return `<svg viewBox="0 0 34 42" aria-hidden="true"><path d="M17 8V2q6-3 9 1-4 4-9 3" fill="${lock ? 'none' : '#5f7a45'}" stroke="${lock ? '#b7a27c' : '#4b6236'}"/>${P5.map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="6" fill="${i < n ? '#5d3270' : 'none'}" stroke="${lock ? '#b7a27c' : '#5d3270'}" stroke-width="1.3" ${lock ? 'stroke-dasharray="2 2"' : ''}/>${i < n ? `<circle cx="${x - 2}" cy="${y - 2}" r="1.6" fill="#c9a3d6"/>` : ''}`).join('')}</svg>`; };
function grapes() { $('#grapes').innerHTML = ['note', 'iv', 'chord'].map((m) => { const S = SETS[m], op = open(m), all = S.steps.flat(), got = all.reduce((a, i) => a + (op.includes(i) ? card(m, i).box : 0), 0); return `<h3>${S.name}<span>포도알 ${got} / ${all.length * 5}</span></h3><div class="gr">${all.map((i) => { const l = !op.includes(i), c = l ? null : card(m, i); return `<div class="${l ? 'is-lock' : ''}" title="${c?.n ? `${c.n}번 중 ${c.ok}번 정답` : ''}">${grape(c?.box || 0, l)}${S.items[i].name.replace('높은 도', '높은도')}</div>`; }).join('')}</div>`; }).join('') + '<p class="fine">맞히면 포도알이 하나 차고, 틀리면 두 알이 빠집니다. 나온 소리가 모두 세 알을 넘기면 다음 소리가 열립니다. 알이 많을수록 한참 뒤에 다시 냅니다.</p>'; }
function tally() { const done = day.length % 10 || (day.length ? 10 : 0), cur = day.slice(day.length - done); $('#circles').innerHTML = Array.from({ length: 10 }, (_, i) => `<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9" fill="none" stroke="#8b7355" stroke-width="1.5"/>${cur[i] === undefined ? '' : cur[i] ? '<path d="M4 21 21 3" stroke="#b5342c" stroke-width="2.6" stroke-linecap="round"/>' : '<circle cx="12" cy="12" r="2" fill="#8b7355"/>'}</svg>`).join(''); $('#circles').setAttribute('aria-label', `이번 열 번 가운데 ${done}번 연습`); $('#s-now').textContent = streak; $('#s-best').textContent = best; }
function answers() { const a = $('#ans'); a.replaceChildren(); if (mode !== 'iv' && mode !== 'chord') return; open(mode).slice().sort((x, y) => x - y).forEach((i) => { const t = SETS[mode].items[i], b = document.createElement('button'); b.type = 'button'; b.className = 'k-btn'; b.dataset.id = i; b.innerHTML = `${t.name}<small>${t.sub}</small>`; b.onclick = () => { if (state === 'ask') answer(i); else if (state !== 'idle') { hush(); sound(tones(t, q?.root ?? 60, 0, true)); } else say('먼저 문제를 들어 주세요.'); }; a.append(b); }); }
function setMode(m) { hush(); mode = m; state = 'idle'; q = null; stave = []; lastId = null; clearMarks(); $$('#tabs button').forEach((b) => b.setAttribute('aria-checked', String(b.dataset.m === m))); $('.studio').classList.toggle('is-pick', m === 'iv' || m === 'chord'); $('#b-ref').hidden = m !== 'note'; $('.go').hidden = m === 'free'; $('.tally').hidden = m === 'free'; $('#b-hear').textContent = '첫 문제 듣기'; answers(); locks(); draw(); say({ note: '소리를 듣고 같은 음의 건반을 눌러 주세요.', iv: '두 음을 듣고 사이의 거리를 맞혀 주세요.', chord: '함께 울리는 소리의 종류를 맞혀 주세요.', free: '마음대로 쳐 보세요. 두세 음을 이어 치면 이름을 알려 드려요.' }[m]); }
$$('#tabs button').forEach((b) => { b.onclick = () => setMode(b.dataset.m); });
$('#b-hear').onclick = () => { if (state === 'ask') hear(); else { if (state === 'rest' && day.length % 10 === 0) { day = []; tally(); } answers(); locks(); ask(); } };
const paintRef = () => { const b = $('#b-ref'); b.setAttribute('aria-pressed', String(book.ref)); b.textContent = book.ref ? '기준음 도: 켜짐' : '기준음 도: 꺼짐'; b.title = '켜면 상대음감 연습, 끄면 절대음감에 가까운 연습입니다.'; };
$('#b-ref').onclick = () => { book.ref = !book.ref; save(); paintRef(); if (state === 'ask') hear(); };
$('#b-card').onclick = () => { $('#card').classList.add('is-open'); $('#b-card').setAttribute('aria-expanded', 'true'); $('#b-shut').focus(); }; $('#b-shut').onclick = () => { $('#card').classList.remove('is-open'); $('#b-card').setAttribute('aria-expanded', 'false'); };
audio.bindMute($('#b-mute')); let wideWas = innerWidth > 760; addEventListener('resize', () => { if ((innerWidth > 760) !== wideWas) { wideWas = innerWidth > 760; buildKeys(); } });
buildKeys(); setMode('note'); paintRef(); tally(); grapes(); document.fonts?.ready.then(draw);
addEventListener('pointerdown', function warm() { removeEventListener('pointerdown', warm); const c = audio.ensure(); let m = 60; const go = () => { if (m <= 76) { bufOf(c, m++); setTimeout(go, 12); } }; if (c) setTimeout(go, 400); });

window.__lab = { SETS, choose, card, open, book, pianoNote, strike, bank, played, setMode, get q() { return q; }, get state() { return state; }, get streak() { return streak; }, get best() { return best; }, get day() { return day; } };
