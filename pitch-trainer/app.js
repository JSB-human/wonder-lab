import { $, $$, clamp, rng, loop, pointIn, audio, haptic, reduced } from '../lib/kit.js';
import { makeSky, colorOf, stepOf } from './birds.js';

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

/* 새들의 화음과 바람 소리 */
const soft = (m, at, gain, dur = 1.1, pan = 0) => { audio.tone({ freq: 440 * 2 ** ((m - 69) / 12), type: 'triangle', at: audio.now + at, dur, gain: gain * (0.9 + Math.random() * 0.2), attack: 0.03, cutoff: 1500, send: 0.5, pan }); audio.tone({ freq: 440 * 2 ** ((m - 69) / 12) * 2, at: audio.now + at, dur: dur * 0.6, gain: gain * 0.2, attack: 0.03, send: 0.4, pan }); };
const flap = (at = 0, gain = 0.05) => { for (let i = 0; i < 3; i++) audio.noise({ at: audio.now + at + i * 0.055, dur: 0.04, gain: gain * (0.7 + Math.random() * 0.5), freq: 900 + Math.random() * 500, q: 0.8, pan: Math.random() - 0.5 }); };
const chirps = (n = 3) => { for (let i = 0; i < n; i++) { const f = 2300 + Math.random() * 1100, at = audio.now + i * (0.07 + Math.random() * 0.05); audio.tone({ freq: f, slideTo: f * (Math.random() < 0.5 ? 1.35 : 0.8), at, dur: 0.05, gain: 0.022, send: 0.4, pan: Math.random() * 1.4 - 0.7 }); } };
const UNDER = { 0: [48, 52, 55], 2: [43, 47, 50], 4: [48, 52, 55], 5: [41, 45, 48], 7: [43, 47, 50], 9: [41, 45, 48], 11: [43, 47, 50] };

/* ---------- 하늘 ---------- */
const box = (sel) => { const r = $(sel).getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; };
const sky = makeSky($('#staff'), () => ({ hole: box('#hole'), floor: $('#piano').getBoundingClientRect().top, high: innerWidth > 760 && innerHeight > 500 }));
const TOP = () => (innerWidth > 760 && innerHeight > 500 ? 12 : 5), fromKey = (m) => { const k = keyEl[m]; if (!k) return null; const r = k.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + 4 }; };
/** 한 묶음(음, 음정, 화음)을 자리에 앉힌다 */
function seat(item, root, slot, o = {}) { return item.s.map((x, i) => { const b = sky.perch(root + x, mode === 'iv' ? slot + i * (o.wide ?? 2.4) : slot, { ...o, chord: mode === 'chord', name: o.names ? DO[(root + x) % 12] : '', delay: (o.delay || 0) + (mode === 'iv' ? i * 0.8 : i * 0.04) }); b.idx = i; if (mode === 'chord') b.big = 0.12; return b; }); }

/* ---------- 문제 내기 ---------- */
let mode = 'note', q = null, state = 'idle', streak = 0, best = 0, day = [], song = [], lastId = null, nextSlot = 0;
try { best = Math.max(+(localStorage.getItem('wl_pitch_best') || 0), window.WonderLab?.load()['pitch-trainer']?.best?.streak || 0); } catch { /* 없음 */ }
if (best) window.WonderLab?.record({ streak: best }, (p, n) => n.streak > (p.streak || 0)); // 예전 기록을 홈에도 이어 준다
const it = () => SETS[mode].items[q.id];
function tones(item, root, at = 0, show = false) { const s = item.s.map((x) => root + x); if (mode === 'note') return [{ m: s[0], at, show }]; if (mode === 'iv') return [{ m: s[0], at, dur: 0.75, show }, { m: s[1], at: at + 0.8, dur: 1.3, show }]; return s.map((m, i) => ({ m, at: at + i * 0.018, dur: 1.9, k: 0.68, show })); }
let heardAt = 0;
function hear() {
  if (!q) return; hush(); heardAt = performance.now(); const ref = mode === 'note' && book.ref, wait = ref ? 1.05 : 0;
  if (ref) { sound([{ m: 60, at: 0, dur: 0.6, vel: 0.55 }, ...tones(it(), q.root, 1.05)]); later(() => sky.chirp(), 60); } else sound(tones(it(), q.root));
  if (mode === 'iv') { later(() => sky.call(q.root), 60); later(() => sky.pulse(), 860); } else { later(() => sky.pulse(), wait * 1000 + 60); later(() => sky.pulse(), wait * 1000 + 360); }
}
const SLOT = () => (mode === 'note' ? day.length % 10 : 5);
function ask() {
  hush(); clearMarks(); if (mode === 'free') return; const id = choose(mode, Date.now(), Math.random, lastId); lastId = id;
  q = { id, root: mode === 'note' ? 60 : 60 + Math.floor(Math.random() * (mode === 'iv' ? (SETS.iv.items[id].s[1] > 9 ? 1 : 5) : 5)) }; state = 'ask';
  if (mode === 'note') { sky.clear(day.length % 10 ? 1 : 0); sky.mystery(SLOT()); } else { sky.clear(); if (mode === 'iv') sky.perch(q.root, 3, { from: fromKey(q.root) }); sky.mystery(mode === 'iv' ? 5.8 : 5, 1); }
  if (day.length % 10 === 0) { song = []; sky.setDay(0); } sky.ref.on = mode === 'note' && book.ref; $('.studio').classList.remove('is-fresh');
  say({ note: book.ref ? '도 다음에 우는 새는 무슨 음일까요?' : '구름 속 새는 무슨 음일까요?', iv: '두 음은 얼마나 떨어져 있을까요?', chord: '어떤 화음일까요?' }[mode]); $('#b-hear').textContent = '다시 듣기'; hear();
}
function answer(id) {
  if (state !== 'ask') return; const items = SETS[mode].items, right = q.id, ok = id === right, slot = SLOT(); state = 'told'; haptic(ok ? 10 : 25); hush(); const up = grade(mode, right, ok);
  day.push(ok); song.push({ m: items[right].s.map((x) => q.root + x), ok }); mark(right, 'is-ok'); if (!ok) mark(id, 'is-no'); sky.reveal(ok); sky.setDay(Math.min(0.86, ((day.length - 1) % 10 + 1) / 10 * 0.86));
  if (ok) {
    streak++; if (streak > best) { best = streak; try { localStorage.setItem('wl_pitch_best', best); } catch { /* 저장 불가 */ } window.WonderLab?.record({ streak: best }, (p, n) => n.streak > (p.streak || 0)); }
    sound(mode === 'note' ? [{ m: q.root + items[right].s[0], at: 0, show: true, vel: 0.6 }] : tones(items[right], q.root, 0, true)); say(`맞았어요. ${items[right].name}${items[right].sub ? `, ${items[right].sub}` : ''}.`);
    // 구름이 걷히고 새가 튀어나온다. 이어 맞힐수록 아래에 화음이 두꺼워지고 하늘에 무리가 는다
    const m0 = q.root + items[right].s[0], bs = mode === 'note' ? [sky.perch(m0, slot, { from: { x: sky.slotX(slot), y: box('#hole').y + box('#hole').h / 2 }, name: items[right].name })] : mode === 'iv' ? [sky.perch(q.root + right, 5.8, { from: { x: sky.slotX(5.8), y: box('#hole').y + box('#hole').h / 2 }, delay: 0 })] : seat(items[right], q.root, 5, { from: { x: sky.slotX(5), y: box('#hole').y + box('#hole').h / 2 }, names: 1 });
    for (const b of bs) b.onLand = () => { sky.sing(b, 1); sky.feathers(b.lx, b.ly, (bs.length > 2 ? 2 : 5) + Math.min(streak, bs.length > 2 ? 4 : 8), colorOf(b.m)); };
    if (audio.ctx) { flap(0, 0.07); chirps(1 + Math.min(4, streak)); if (mode === 'note') (UNDER[right % 12] || [m0 - 12]).slice(0, Math.min(3, streak)).forEach((m, i) => soft(m, 0.12 + i * 0.05, 0.075, 1.2, (i - 1) * 0.5)); else [q.root - 12, q.root - 5].slice(0, streak).forEach((m, i) => soft(m, 0.1, 0.05, 1.6, i - 0.5)); }
    later(() => sky.cheer(Math.min(1, 0.3 + streak * 0.12)), 420); sky.flock(streak >= 2 ? streak : 0); if (streak >= 3) sky.glow(0.35 + Math.min(0.6, streak * 0.06)); bump($('#s-now'), streak);
  } else {
    streak = 0; const a = tones(items[id], q.root, 0.15, true), gap = mode === 'iv' ? 2.5 : 1.5; sound([...a, ...tones(items[right], q.root, gap, true)]); const d = mode === 'note' ? `${josa(items[right].name, '을', '를')} ${items[id].name}${ro(items[id].name)} 들으셨어요. 반음 ${Math.abs(items[right].s[0] - items[id].s[0])}개 차이예요.` : `${josa(items[right].name, '이', '가')} 정답이에요. 고른 소리와 이어서 들어 보세요.`; say(d);
    audio.tone({ freq: 196, slideTo: 139, type: 'triangle', dur: 0.22, gain: 0.06, cutoff: 700 });
    if (mode === 'note') { sky.perch(60 + id, slot + (slot > 8 ? -1 : 1), { from: fromKey(60 + id), no: true, name: items[id].name }); const b = sky.perch(60 + right, slot, { grey: true, delay: 1.45, name: items[right].name }); b.onLand = () => sky.sing(b, 0.7); }
    else if (mode === 'iv') { const w = sky.perch(q.root + id, 5.8, { no: true, delay: 0.7, name: items[id].name }); later(() => { sky.leave(w); sky.call(q.root); }, gap * 1000); const b = sky.perch(q.root + right, 5.8, { delay: gap + 0.5, name: items[right].name }); b.onLand = () => sky.sing(b); }
    else { const w = seat(items[id], q.root, 3, { no: true }); later(() => w.forEach((b, i) => sky.leave(b, i * 0.05)), gap * 1000 - 100); seat(items[right], q.root, 5.6, { delay: gap - 0.2, names: 1 }); }
  }
  if (up) later(() => window.WonderLab?.toast(`진도가 올라갔어요. 이제 ${up.join(', ')}도 나와요.`), 500);
  tally(); grapes(); const b = $('#b-hear');
  if (day.length % 10 === 0) { later(concert, ok ? 1500 : 3600); b.textContent = '열 번 더 하기'; state = 'rest'; }
  else { b.textContent = '다음 문제'; if (ok) later(() => { if (state === 'told') ask(); }, mode === 'note' ? 1250 : 2300); }
}
/* 열 번이 끝나면 오늘 나온 음이 차례로 이어져 노래가 된다. 틀린 음의 새는 졸면서 작게 부른다 */
function concert() {
  const n = day.slice(-10).filter(Boolean).length, beat = mode === 'note' ? 0.36 : 0.62; sky.clear(1); sky.ref.on = false; sky.setDay(1); if (mode !== 'note') sky.clear(); say('해가 져요. 오늘 모인 소리로 노래해요.');
  const list = []; song.forEach((x, i) => { const at = 0.5 + i * beat; x.m.forEach((m, k) => { const t = at + (mode === 'iv' ? k * beat * 0.5 : k * 0.015); list.push({ m, at: t, dur: beat * 1.7, vel: x.ok ? 0.78 : 0.4, k: x.m.length > 2 ? 0.62 : 0.9 }); if (mode !== 'note') { const b = sky.perch(m, i + (mode === 'iv' ? k * 0.45 : 0), { grey: !x.ok, delay: Math.max(0, t - 0.34) }); b.idx = k; b.chord = true; b.onLand = () => sky.sing(b, 0.8); } }); if (mode === 'note') later(() => { const b = sky.birds.find((b) => !b.gone && Math.abs(b.slot - i) < 0.1); if (b) sky.sing(b, x.ok ? 1 : 0.4); }, at * 1000 + 60); });
  const end = 0.5 + song.length * beat + 0.1; sound([...list, ...[48, 55, 60, 64, 67, 72].map((m, i) => ({ m, at: end + i * 0.045, dur: 2.6, vel: 0.8, k: 0.55 }))]);
  if (mode === 'note') song.forEach((x, i) => { if (i % 2 === 0) (UNDER[x.m[0] % 12] || UNDER[0]).forEach((m, k) => soft(m, 0.5 + i * beat, 0.045, beat * 1.9, (k - 1) * 0.5)); });
  later(() => sky.glow(1), 400); later(() => { sky.glow(1.6); sky.cheer(1.6); sky.flock(13); const h = box('#hole'); for (let i = 0; i < 6; i++) sky.feathers(h.x + h.w * (0.12 + i * 0.155), h.y + h.h * 0.45, 12, colorOf([60, 62, 64, 65, 67, 69][i]), 1.5); chirps(9); flap(0, 0.09); haptic([12, 40, 22]); say(`열 번 연습 끝. ${n}개 맞혔어요.${weak()}`); }, end * 1000 + 60);
}
const code = (s) => { const c = s.charCodeAt(s.replace('♯', '').length - 1); return s.endsWith('♯') ? 20 : c >= 0xac00 ? (c - 0xac00) % 28 : 0; }; // ♯은 '샤프'로 읽어 받침 없음으로 본다
const jong = (s) => !s.endsWith('♯') && code(s) > 0, josa = (s, a, b) => s + (jong(s) ? a : b), ro = (s) => (jong(s) && code(s) !== 8 ? '으로' : '로');
function weak() { const m = mode, w = open(m).map((i) => [i, card(m, i)]).filter(([, c]) => c.n > 1 && c.ok / c.n < 0.75).sort((a, b) => a[1].ok / a[1].n - b[1].ok / b[1].n).slice(0, 2).map(([i]) => SETS[m].items[i].name); return w.length ? ` ${w.join(', ')} 소리를 더 자주 낼게요.` : ''; }
const bump = (el, k) => { if (!reduced()) el.animate([{ scale: 1 }, { scale: 1.3 + Math.min(0.5, k * 0.05), offset: 0.3 }, { scale: 1 }], { duration: 340, easing: 'ease-out' }); };

/* ---------- 건반 ---------- */
const PC = [0, 2, 4, 5, 7, 9, 11], KB = { 60: 'a', 61: 'w', 62: 's', 63: 'e', 64: 'd', 65: 'f', 66: 't', 67: 'g', 68: 'y', 69: 'h', 70: 'u', 71: 'j', 72: 'k' }; let keyEl = {};
function buildKeys() {
  const wide = innerWidth > 760, whites = wide ? 15 : 8, box = document.createElement('div'); box.className = 'keys'; keyEl = {};
  for (let i = 0; i < whites; i++) { const m = 60 + 12 * Math.floor(i / 7) + PC[i % 7], b = document.createElement('button'); b.type = 'button'; b.className = 'w'; b.dataset.m = m; b.style.setProperty('--c', colorOf(m)); b.innerHTML = `<i></i>${m === 60 || m === 72 || !wide ? DO[m % 12] : ''}`; b.setAttribute('aria-label', `${m >= 72 ? '높은 ' : ''}${DO[m % 12]}`); box.append(b); keyEl[m] = b; }
  for (let i = 0; i < whites - 1; i++) if (![2, 6].includes(i % 7)) { const m = 61 + 12 * Math.floor(i / 7) + PC[i % 7], b = document.createElement('button'), w = wide ? 58 : 68; b.type = 'button'; b.className = 'b'; b.dataset.m = m; b.style.setProperty('--c', colorOf(m)); b.style.left = `calc(${(i + 1) / whites * 100}% - ${w / whites / 2}%)`; b.style.width = `${w / whites}%`; b.setAttribute('aria-label', DO[m % 12]); box.append(b); keyEl[m] = b; }
  $('#piano').replaceChildren(box); locks();
}
const locks = () => { for (const [m, b] of Object.entries(keyEl)) b.classList.toggle('is-lock', mode === 'note' && !open('note').includes(m - 60)); };
const press = (m, d) => { keyEl[m]?.classList.toggle('is-down', d); if (d) sky.call(m); };
const mark = (id, c) => { if (mode === 'note') keyEl[60 + id]?.classList.add(c); else $(`#ans [data-id="${id}"]`)?.classList.add(c); };
const clearMarks = () => $$('.is-ok,.is-no').forEach((e) => e.classList.remove('is-ok', 'is-no'));
const freeN = [];
/** 놀 때: 소리를 내고, 건반에서 새가 날아올라 줄에 앉는다 */
function play(m, { slot, from, vel = 0.8, quiet = false } = {}) {
  const c = audio.ensure(); if (!c) return null; strike(c, audio.master, audio.wet, m, c.currentTime + 0.004, vel * (0.9 + Math.random() * 0.12), 1.2); played.push({ m, t: c.currentTime }); if (played.length > 200) played.splice(0, 100); haptic(4);
  keyEl[m]?.classList.add('is-down'); setTimeout(() => keyEl[m]?.classList.remove('is-down'), 200);
  if (state !== 'idle' && mode !== 'free') { sky.call(m, 0.7); return null; }
  let b = null; if (!quiet) { if (slot == null) { slot = nextSlot; nextSlot = (nextSlot + 1) % 11; } for (const x of sky.birds) if (!x.gone && Math.abs(x.slot - slot) < 0.55) sky.leave(x); const on = sky.birds.filter((x) => !x.gone); if (on.length > 11) sky.leave(on[0]); b = sky.perch(m, slot, { from: from || fromKey(m), name: DO[m % 12] }); b.T *= 0.75; b.onLand = () => sky.sing(b, 0.75); }
  if (mode === 'free') { const now = performance.now(); while (freeN.length && now - freeN[0].t > 1500) freeN.shift(); freeN.push({ m, t: now }); if (freeN.length > 5) freeN.shift(); say(nameChord() || DO[m % 12]); }
  return b;
}
function tap(m) {
  const quiz = mode === 'note' && state === 'ask' && m <= 72; if (quiz) { if (!open('note').includes(m - 60)) { audio.ensure(); audio.noise({ dur: 0.05, gain: 0.12, freq: 380, q: 0.9 }); say('아직 나오지 않은 음이에요. 밝은 건반 가운데서 골라 주세요.'); return; } answer(m - 60); keyEl[m]?.classList.add('is-down'); later(() => press(m, false), 260); return; }
  play(m);
}
function nameChord() { const s = [...new Set(freeN.map((x) => x.m))].sort((a, b) => a - b); if (s.length === 2) return `${DO[s[0] % 12]}와 ${DO[s[1] % 12]}, ${SETS.iv.items[s[1] - s[0]]?.name || `반음 ${s[1] - s[0]}개`}`.replace(/^(솔|시)와/, '$1과'); if (s.length < 3) return ''; const r = s.map((x) => x - s[0]).join(), h = SETS.chord.items.find((x) => x.s.join() === r); return h ? `${DO[s[0] % 12]} ${h.name}` : ''; }
const fingers = new Map(), P = $('#piano');
P.addEventListener('pointerdown', (e) => { const k = e.target.closest('[data-m]'); if (!k) return; e.preventDefault(); k.focus({ preventScroll: true }); fingers.set(e.pointerId, +k.dataset.m); try { k.releasePointerCapture(e.pointerId); } catch { /* 잡지 않음 */ } tap(+k.dataset.m); });
addEventListener('pointermove', (e) => { if (!fingers.has(e.pointerId)) return; const k = document.elementFromPoint(e.clientX, e.clientY)?.closest?.('[data-m]'); if (k && +k.dataset.m !== fingers.get(e.pointerId) && !(mode === 'note' && state !== 'idle')) { fingers.set(e.pointerId, +k.dataset.m); tap(+k.dataset.m); } });
for (const t of ['pointerup', 'pointercancel']) addEventListener(t, (e) => fingers.delete(e.pointerId));
P.addEventListener('click', (e) => { if (e.detail === 0) { const k = e.target.closest('[data-m]'); if (k) tap(+k.dataset.m); } });
addEventListener('keydown', (e) => { if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return; const k = e.key.toLowerCase(), m = Object.keys(KB).find((x) => KB[x] === k); if (m) return tap(+m); if (/^[1-9]$/.test(k)) { $$('#ans .k-btn')[+k - 1]?.click(); } if (k === ' ' && !e.target.matches('button')) { e.preventDefault(); $('#b-hear').click(); } });

/* ---------- 하늘을 누르거나 문지르기: 그 높이의 새가 날아와 앉는다 ---------- */
const cv = $('#staff'); let drag = null;
cv.addEventListener('pointerdown', (e) => {
  audio.ensure(); const p = pointIn(cv, e), h = sky.hit(p.x, p.y, TOP());
  if (state === 'ask') { sky.cloud.wob = 1; if (performance.now() - heardAt > 900) hear(); else { flap(0, 0.06); sky.pulse(); } return; }
  cv.setPointerCapture(e.pointerId); if (h.bird) { play(h.bird.m, { quiet: true }); sky.sing(h.bird); sky.feathers(h.bird.lx, h.bird.ly, 3, colorOf(h.bird.m), 0.7); drag = { m: h.bird.m, x: p.x, b: null }; return; }
  if (state !== 'idle' && mode !== 'free') { play(h.m, { quiet: true, vel: 0.6 }); sky.pluck(h.m > 71 ? 8 : (h.m - 60) / 1.5, 1); drag = { m: h.m, x: p.x }; return; }
  flap(0, 0.05); drag = { m: h.m, x: p.x, b: play(h.m, { slot: h.slot, from: { x: p.x + 40, y: p.y - 60 } }) };
});
cv.addEventListener('pointermove', (e) => { if (!drag || !e.buttons) return; const p = pointIn(cv, e), h = sky.hit(p.x, p.y, TOP()), far = Math.abs(p.x - drag.x) > sky.s * 1.15; if (h.m === drag.m && !far) return; if (state !== 'idle' && mode !== 'free') { if (h.bird && h.bird.m !== drag.m) { play(h.bird.m, { quiet: true }); sky.sing(h.bird); } drag.m = h.m; return; } if (!far && Math.abs(p.x - drag.x) < sky.s * 0.7) { const b = drag.b; if (b && !b.gone) { drag.m = b.m = h.m; b.st = stepOf(h.m); b.name = DO[h.m % 12]; play(h.m, { quiet: true, vel: 0.6 }); sky.sing(b, 0.8); return; } } drag = { m: h.m, x: p.x, b: play(h.m, { slot: h.slot, vel: 0.65, from: { x: p.x, y: p.y - 50 } }) }; });
for (const t of ['pointerup', 'pointercancel']) cv.addEventListener(t, () => { drag = null; });

/* ---------- 카드와 화면 ---------- */
const say = (t) => { $('#msg').textContent = t; };
const grape = (n, lock) => { const P5 = [[11, 13], [23, 13], [5.5 + 5.5, 24], [23, 24], [17, 34]]; return `<svg viewBox="0 0 34 42" aria-hidden="true"><path d="M17 8V2q6-3 9 1-4 4-9 3" fill="${lock ? 'none' : '#5f7a45'}" stroke="${lock ? '#b7a27c' : '#4b6236'}"/>${P5.map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="6" fill="${i < n ? '#5d3270' : 'none'}" stroke="${lock ? '#b7a27c' : '#5d3270'}" stroke-width="1.3" ${lock ? 'stroke-dasharray="2 2"' : ''}/>${i < n ? `<circle cx="${x - 2}" cy="${y - 2}" r="1.6" fill="#c9a3d6"/>` : ''}`).join('')}</svg>`; };
function grapes() { $('#grapes').innerHTML = ['note', 'iv', 'chord'].map((m) => { const S = SETS[m], op = open(m), all = S.steps.flat(), got = all.reduce((a, i) => a + (op.includes(i) ? card(m, i).box : 0), 0); return `<h3>${S.name}<span>포도알 ${got} / ${all.length * 5}</span></h3><div class="gr">${all.map((i) => { const l = !op.includes(i), c = l ? null : card(m, i); return `<div class="${l ? 'is-lock' : ''}" title="${c?.n ? `${c.n}번 중 ${c.ok}번 정답` : ''}">${grape(c?.box || 0, l)}${S.items[i].name.replace('높은 도', '높은도')}</div>`; }).join('')}</div>`; }).join('') + '<p class="fine">맞히면 포도알이 하나 차고, 틀리면 두 알이 빠져요. 나온 소리가 모두 세 알을 넘기면 다음 소리가 열려요. 알이 많을수록 한참 뒤에 다시 내요.</p>'; }
function tally() { const done = day.length % 10 || (day.length ? 10 : 0), cur = day.slice(day.length - done); $('#circles').innerHTML = Array.from({ length: 10 }, (_, i) => `<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9" fill="none" stroke="#8b7355" stroke-width="1.5"/>${cur[i] === undefined ? '' : cur[i] ? '<path d="M4 21 21 3" stroke="#b5342c" stroke-width="2.6" stroke-linecap="round"/>' : '<circle cx="12" cy="12" r="2" fill="#8b7355"/>'}</svg>`).join(''); $('#circles').setAttribute('aria-label', `이번 열 번 가운데 ${done}번 연습`); $('#s-now').textContent = streak; $('#s-best').textContent = best; }
function answers() { const a = $('#ans'); a.replaceChildren(); if (mode !== 'iv' && mode !== 'chord') return; open(mode).slice().sort((x, y) => x - y).forEach((i) => { const t = SETS[mode].items[i], b = document.createElement('button'); b.type = 'button'; b.className = 'k-btn'; b.dataset.id = i; b.innerHTML = `${t.name}<small>${t.sub}</small>`; b.onclick = () => { if (state === 'ask') answer(i); else if (state !== 'idle') { hush(); sound(tones(t, q?.root ?? 60, 0, true)); } else say('먼저 문제를 들어 주세요.'); }; a.append(b); }); }
/* 열자마자: 새들이 날아와 반짝반짝 작은 별 첫머리로 앉는다 (모차르트 이전부터 전해 오는 프랑스 선율) */
function opening() {
  sky.clear(); nextSlot = 0; sky.ref.on = false; sky.setDay(0); if (mode === 'free') return;
  const T = mode === 'note' ? [60, 60, 67, 67, 69, 69, 67] : null; let n = 0; const add = (m, slot, d, o = {}) => { const b = sky.perch(m, slot, { delay: d, from: { x: innerWidth * (0.3 + (n++ % 5) * 0.2), y: -50 }, ...o }); b.onLand = () => sky.sing(b, 0.6); return b; };
  if (T) { T.forEach((m, i) => add(m, 0.6 + i * 1.35, 0.15 + i * 0.16)); nextSlot = 0; } else if (mode === 'iv') [[60, 64], [60, 67], [60, 72]].forEach((p, i) => p.forEach((m, k) => add(m, 0.8 + i * 3.4 + k * 1.3, 0.1 + i * 0.3 + k * 0.14))); else [[60, 64, 67], [65, 69, 72], [67, 71, 74]].forEach((c, i) => c.forEach((m, k) => { add(m, 1.4 + i * 3.4, 0.1 + i * 0.25 + k * 0.07, { chord: true }).idx = k; }));
}
function setMode(m) { hush(); mode = m; state = 'idle'; q = null; song = []; day = []; lastId = null; clearMarks(); $$('#tabs button').forEach((b) => b.setAttribute('aria-checked', String(b.dataset.m === m))); $('.studio').classList.toggle('is-pick', m === 'iv' || m === 'chord'); $('.studio').classList.add('is-fresh'); $('#b-ref').hidden = m !== 'note'; $('.go').hidden = m === 'free'; $('.tally').hidden = m === 'free'; $('#b-hear').textContent = '첫 문제 듣기'; answers(); locks(); tally(); sky.cloud.to = 0; opening(); say({ note: '전깃줄을 누르면 새가 앉아 노래해요.', iv: '두 음을 듣고 사이의 거리를 맞혀 주세요.', chord: '함께 울리는 소리의 종류를 맞혀 주세요.', free: '두세 음을 이어 치면 이름을 알려 드려요.' }[m]); }
$$('#tabs button').forEach((b) => { b.onclick = () => { setMode(b.dataset.m); if (audio.ensure()) { flap(0, 0.06); chirps(3); } }; });
$('#b-hear').onclick = () => { if (state === 'ask') hear(); else { if (state === 'rest' && day.length % 10 === 0) { day = []; tally(); } answers(); locks(); ask(); } };
const paintRef = () => { const b = $('#b-ref'); b.setAttribute('aria-pressed', String(book.ref)); b.textContent = book.ref ? '기준음 도: 켜짐' : '기준음 도: 꺼짐'; b.title = '켜면 상대음감 연습, 끄면 절대음감에 가까운 연습이에요.'; };
$('#b-ref').onclick = () => { book.ref = !book.ref; save(); paintRef(); if (state === 'ask') { sky.ref.on = book.ref; hear(); } };
$('#b-card').onclick = () => { $('#card').classList.add('is-open'); $('#b-card').setAttribute('aria-expanded', 'true'); $('#b-shut').focus(); }; $('#b-shut').onclick = () => { $('#card').classList.remove('is-open'); $('#b-card').setAttribute('aria-expanded', 'false'); };
audio.bindMute($('#b-mute')); let wideWas = innerWidth > 760; const relay = () => { if ((innerWidth > 760) !== wideWas) { wideWas = innerWidth > 760; buildKeys(); } sky.layout(); };
addEventListener('resize', relay); addEventListener('wl-panel', () => requestAnimationFrame(relay)); new ResizeObserver(() => sky.layout()).observe($('#hole'));
buildKeys(); sky.layout(); setMode('note'); paintRef(); tally(); grapes();
/* 가만히 두면 한 마리씩 폴짝 뛴다 */
let idle = 2.5, wasDusk = false; loop({ render(_, dt) { sky.draw(dt); const dusk = sky.day > 0.72; if (dusk !== wasDusk) $('.studio').classList.toggle('is-dusk', (wasDusk = dusk)); if (state === 'ask' || reduced() || (idle -= dt) > 0) return; idle = 1.1 + Math.random() * 1.6; const on = sky.birds.filter((b) => !b.gone && !b.grey && b.landed), b = on[Math.random() * on.length | 0]; if (b) { b.v = sky.s * 4; sky.pluck(b.st, 0.3); } } });
addEventListener('pointerdown', function warm() { removeEventListener('pointerdown', warm); const c = audio.ensure(); let m = 60; const go = () => { if (m <= 76) { bufOf(c, m++); setTimeout(go, 12); } }; if (c) setTimeout(go, 400); });

window.__lab = { SETS, choose, card, open, book, pianoNote, strike, bank, played, setMode, answer, get q() { return q; }, get state() { return state; }, get streak() { return streak; }, get best() { return best; }, get day() { return day; }, get birds() { return sky.birds.filter((b) => !b.gone).map((b) => [b.m, +b.slot.toFixed(1), b.grey]); }, get dayLight() { return sky.day; } };
