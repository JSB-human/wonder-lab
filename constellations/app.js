import { $, $$, clamp, lerp, damp, loop, fitCanvas, audio, reduced, savePNG, haptic, rng } from '../lib/kit.js';
import { CONS, SHOWERS } from './data.js';
import { RAD, LAT, LON, eqVec, skyMatrix, apply, norm, planets, moon } from './astro.js';
import { makeSky, skylineAlt } from './sky.js';
import { FIG, basis, drawFigure } from './figures.js';

const HOUR = 36e5, KST = 9 * HOUR;
const cv = $('#sky'), over = $('#over'), c2 = over.getContext('2d');
let sky = null;
try { sky = makeSky(cv); } catch (e) { console.warn(e); }

/* ---------- 상태 ---------- */
const view = { az: 180, alt: 34, zoom: 1, vaz: 0, valt: 0, to: null };
const S = { base: 0, live: false, shift: 0, dark: 0, darkTo: 0, fast: false, trail: false, selected: -1, lineT: 1, quiz: null, hintUntil: 0, intro: 0, ms: 0, count: 0 };
let W = 0, H = 0, dpr = 1, M = skyMatrix(Date.now()), sunV = [0, 0, -1], moonNow = null, planetNow = [], planetAt = 0;
for (const c of CONS) { c.vecs = c.stars.map((s) => eqVec(s[0], s[1])); c.fig = basis(c.vecs); c.a = 0; c.ft = 0; }
const found = new Set(); try { for (const n of JSON.parse(localStorage.getItem('wonderlab:sky-figures')) || []) { const i = CONS.findIndex((c) => c.name === n); if (i >= 0) found.add(i); } } catch { /* 저장 없음 */ }

const kst = (ms) => new Date(ms + KST);                                   // UTC 메서드로 한국 시각을 읽는다
const kstMs = (y, m, d, h, mi = 0) => Date.UTC(y, m - 1, d, h - 9, mi);
function tonight() { const n = kst(Date.now() - 6 * HOUR); return kstMs(n.getUTCFullYear(), n.getUTCMonth() + 1, n.getUTCDate(), 21); }
const timeMs = () => (S.live ? Date.now() : S.base) + S.shift * HOUR;
const altOf = (v) => Math.asin(clamp(v[2], -1, 1)) / RAD, azOf = (v) => (Math.atan2(v[0], v[1]) / RAD + 360) % 360;
const say = (t) => { $('#live').textContent = t; };

fitCanvas(cv, { onResize(w, h, d) { dpr = d; sky?.resize(cv.width, cv.height); } });
fitCanvas(over, { ctx: c2, onResize(w, h) { W = w; H = h; } });

/* ---------- 투영 (평사도법) ---------- */
const cam = { K: 1, R: [1, 0, 0], U: [0, 0, 1], F: [0, 1, 0] };
function aim() {
  const a = view.az * RAD, h = view.alt * RAD;
  cam.K = Math.max(H, W * .72) / (4 * Math.tan(27 * RAD)) * view.zoom;
  cam.F = [Math.sin(a) * Math.cos(h), Math.cos(a) * Math.cos(h), Math.sin(h)];
  cam.R = [Math.cos(a), -Math.sin(a), 0];
  cam.U = [cam.R[1] * cam.F[2], -cam.R[0] * cam.F[2], cam.R[0] * cam.F[1] - cam.R[1] * cam.F[0]];
}
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
function project(v) {
  const f = 1 + dot(v, cam.F), k = 2 * cam.K / Math.max(.02, f);
  return [W / 2 + dot(v, cam.R) * k, H / 2 - dot(v, cam.U) * k, f > .5];
}
const fromAltAz = (alt, az) => [Math.sin(az * RAD) * Math.cos(alt * RAD), Math.cos(az * RAD) * Math.cos(alt * RAD), Math.sin(alt * RAD)];
const above = (v) => { const a = altOf(v); return a > 0 && a > skylineAlt(azOf(v)); };
const mid = (i) => norm(CONS[i].vecs.reduce((s, v) => { const q = apply(M, v); return [s[0] + q[0], s[1] + q[1], s[2] + q[2]]; }, [0, 0, 0]));
const isUp = (i) => altOf(mid(i)) > 15;
function lookAt(alt, az, now, z = view.zoom) {
  const to = { az, alt: clamp(alt - (W < 860 ? (H < 740 ? 21 : 13) : 0) / Math.max(1, z), W < 860 && H < 740 ? -8 : 4, 86) };
  if (now || reduced()) { Object.assign(view, to); view.to = null; if (S.zoomTo) { view.zoom = S.zoomTo; S.zoomTo = 0; } } else view.to = to;
}
/* 작은 별자리는 다가가서, 큰 별자리는 물러나서 본다 */
function lookCons(i, now) {
  const v = mid(i), K1 = Math.max(H, W * .72) / (4 * Math.tan(27 * RAD)), card = $('#story'), tall = W < 860 && H > W, bot = tall && !card.hidden ? Math.max(200, card.getBoundingClientRect().top) : H * .6, free = tall ? bot - 78 : H * .62, z = clamp(Math.min(W * .9, free) / (CONS[i].fig.size * 1.75) / K1, .82, 3); S.zoomTo = z; S.auto = true;
  if (!tall) { lookAt(altOf(v), azOf(v), now, z); return altOf(v); }
  const to = { az: azOf(v), alt: clamp(altOf(v) - (H / 2 - (78 + bot) / 2) / (K1 * z * RAD), -24, 86) }; if (now || reduced()) { Object.assign(view, to); view.to = null; view.zoom = z; S.zoomTo = 0; } else view.to = to; return altOf(v);
}

/* ---------- 소리 ---------- */
let bed = null;
function startBed() {
  const c = audio.ensure(); if (!c || bed) return;
  const mk = (freq, q, type) => { const n = c.createBufferSource(), b = c.createBuffer(1, c.sampleRate * 3, c.sampleRate), d = b.getChannelData(0); let l = 0; for (let i = 0; i < d.length; i++) { l = l * .97 + (Math.random() * 2 - 1) * .03; d[i] = l * 6; } n.buffer = b; n.loop = true; const f = c.createBiquadFilter(), g = c.createGain(); f.type = type; f.frequency.value = freq; f.Q.value = q; g.gain.value = 0; n.connect(f).connect(g).connect(audio.master); n.start(); return { g, f }; };
  bed = { town: mk(240, .4, 'lowpass'), wind: mk(620, .8, 'bandpass'), next: 0 };
}
function tickSound() {
  if (!bed) return;
  const t = audio.now, m = kst(S.ms).getUTCMonth() + 1;
  bed.town.g.gain.setTargetAtTime(.10 * (1 - S.dark) ** 1.5, t, .3);
  bed.wind.g.gain.setTargetAtTime(.012 + .035 * S.dark * (1 + .5 * Math.sin(t * .4)), t, .5);
  if (t > bed.next && S.dark > .55 && m >= 6 && m <= 10 && sunV[2] < -.1) { // 여름·가을에만 풀벌레
    const p = Math.random() * 1.6 - .8, f = 4100 + Math.random() * 500;
    for (let k = 0; k < 4; k++) audio.tone({ freq: f, type: 'triangle', at: t + k * .055, dur: .03, gain: .008 * S.dark, pan: p });
    bed.next = t + .5 + Math.random() * .8;
  }
}
const PENTA = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.51, 1567.98];
const chime = (k, gain = .05, pan = 0, at) => { const f = PENTA[k % PENTA.length]; audio.tone({ freq: f, dur: 1.3, gain, send: .7, pan, at }); audio.tone({ freq: f * 2.76, dur: .35, gain: gain * .25, send: .5, pan, at }); };

/* ---------- 이야기 ---------- */
const bri = (s) => 8 - clamp(Math.round((s[2] + 1.5) * 1.3), 0, 8);
function show(i, quiet) {
  if (S.selected !== i) { S.lineT = reduced() ? .99 : 0; S.risen = -1; if (!quiet) CONS[i].edges.slice(0, 14).forEach((e, k) => { setTimeout(() => { if (S.selected === i) chime(bri(CONS[i].stars[e[1]]), .04, 0); }, 40 + k * 110); flares.push({ i, k: e[1], t: -k * .11 }); }); if (!quiet) flares.push({ i, k: CONS[i].edges[0][0], t: 0 }); }
  S.selected = i;
  const c = CONS[i], a = altOf(mid(i));
  $('#story').hidden = false; $('#shape').hidden = true; $('#q-row').hidden = !S.quiz;
  $('#s-name').textContent = c.name;
  $('#s-sub').textContent = `${c.season} 별자리${a > 5 ? ` · ${dirName(azOf(mid(i)))}쪽 하늘 ${Math.round(a)}°` : ''}${found.size ? ` · 떠올린 그림 ${found.size}/${CONS.length}` : ''}`;
  $('#s-desc').textContent = a < 3 ? `지금 고른 시각에는 지평선 아래에 있어요. 시간을 옮기거나 ${c.season} 밤으로 가면 볼 수 있어요.` : c.desc;
}
function hideStory() { S.selected = -1; $('#story').hidden = true; if (S.auto) { S.zoomTo = 1; S.auto = false; } }
const dirName = (az) => ['북', '북동', '동', '남동', '남', '남서', '서', '북서'][Math.round(az / 45) % 8];
function showBody(name, v, sub, desc) {
  S.selected = -1; $('#story').hidden = false; $('#shape').hidden = true; $('#q-row').hidden = true;
  $('#s-name').textContent = name; $('#s-sub').textContent = `${sub} · ${dirName(azOf(v))}쪽 하늘 ${Math.round(altOf(v))}°`; $('#s-desc').textContent = desc;
}
const ABOUT = {
  수성: '태양에서 멀리 떨어지지 않아 해 진 직후나 해 뜨기 직전 낮은 하늘에서만 잠깐 보여요.', 금성: '달 다음으로 밝은 밤하늘의 천체. 저녁에 보이면 개밥바라기, 새벽에 보이면 샛별이라고 불렀어요.',
  화성: '붉은빛의 행성. 2년 2개월쯤마다 지구와 가까워지면 한동안 눈에 띄게 밝아져요.', 목성: '반짝이지 않고 묵직하게 빛나면 목성일 때가 많아요. 쌍안경을 잘 받치면 큰 위성 넷이 점으로 보여요.', 토성: '차분한 노란빛. 작은 천체 망원경으로도 고리가 보여요.'
};

/* ---------- 퀴즈 ---------- */
function ask() {
  const q = S.quiz, pool = CONS.map((_, i) => i).filter((i) => i !== q.target && isUp(i));
  if (!pool.length) { WonderLab.toast('이 시각에는 높이 뜬 별자리가 적어요. 시간을 옮겨 보세요.'); return; }
  q.target = pool[Math.floor(Math.random() * pool.length)]; q.done = false; q.hinted = false; S.selected = -1;
  const c = CONS[q.target];
  $('#story').hidden = false; $('#q-row').hidden = false; $('#q-hint').hidden = false;
  $('#s-name').textContent = c.name; $('#s-sub').textContent = `연속 ${q.streak}개`;
  const easy = q.streak < 4;
  $('#s-desc').textContent = easy ? '하늘을 끌어 이 모양을 찾고, 별을 눌러 보세요.' : '이제 이름만 보고 찾아보세요.';
  $('#shape').hidden = !easy; if (easy) drawShape(q.target);
  $('#q-next').textContent = '정답 보기'; say(`${c.name}를 찾아보세요`);
}
function drawShape(i) {
  // 지금 하늘에 떠 있는 방향 그대로 그린 작은 본
  const cs = $('#shape'), g = cs.getContext('2d'), m = mid(i), a = azOf(m) * RAD, h = altOf(m) * RAD;
  const F = m, R = [Math.cos(a), -Math.sin(a), 0], U = [R[1] * F[2], -R[0] * F[2], Math.cos(h)];
  const p = CONS[i].vecs.map((v) => { const q = apply(M, v); return [dot(q, R), -dot(q, U)]; });
  const xs = p.map((q) => q[0]), ys = p.map((q) => q[1]), x0 = Math.min(...xs), y0 = Math.min(...ys), w = Math.max(...xs) - x0, hh = Math.max(...ys) - y0, k = 128 / Math.max(w, hh, .01);
  const at = ([x, y]) => [80 + (x - x0 - w / 2) * k, 80 + (y - y0 - hh / 2) * k];
  g.clearRect(0, 0, 160, 160); g.strokeStyle = 'rgba(255,197,110,.5)'; g.lineWidth = 2;
  for (const [s, e] of CONS[i].edges) { g.beginPath(); g.moveTo(...at(p[s])); g.lineTo(...at(p[e])); g.stroke(); }
  g.fillStyle = '#fff6e0'; p.forEach((q, n) => { g.beginPath(); g.arc(...at(q), clamp(6.5 - CONS[i].stars[n][2] * 1.1, 2, 7), 0, 7); g.fill(); });
}
function answer(i) {
  const q = S.quiz; if (q.done) { show(i); return; }
  if (i !== q.target) {
    q.streak = 0; $('#s-sub').textContent = '연속 0개'; haptic(30);
    audio.tone({ freq: 196, dur: .25, gain: .07, slideTo: 150 });
    const n = CONS[i].name; $('#s-desc').textContent = `그건 ${n}${(n.charCodeAt(n.length - 1) - 0xac00) % 28 ? '이에요' : '예요'}. 다시 찾아보세요.`; say($('#s-desc').textContent); return;
  }
  if (!q.hinted) q.streak++;
  q.done = true; show(i); lookCons(i);
  $('#q-hint').hidden = true; $('#q-row').hidden = false;
  $('#s-sub').textContent = q.hinted ? '찾았어요 · 도움을 받아 연속 기록은 그대로예요' : `찾았어요 · 연속 ${q.streak}개`;
  $('#q-next').textContent = '다음 별자리'; haptic(20); S.burst = { i, t: 0 };
  if (q.streak) window.WonderLab?.record({ streak: q.streak }, (p, n) => n.streak > (p.streak || 0));
}
function setQuiz(on) {
  S.quiz = on ? { target: -1, done: false, streak: 0 } : null;
  document.body.classList.toggle('quiz', on); $('#b-quiz').setAttribute('aria-pressed', String(on));
  if (!on) { hideStory(); return; }
  sheet(null); setFast(false); setTrail(false);
  if (sunV[2] > -.17) setTime(tonight());
  if (S.darkTo < .3) setDark(.45);
  ask();
}
$('#q-next').onclick = () => { const q = S.quiz; if (!q) return; if (q.done) return ask(); q.streak = 0; q.done = true; show(q.target); lookCons(q.target); $('#q-hint').hidden = true; $('#q-row').hidden = false; $('#q-next').textContent = '다음 별자리'; };
$('#q-hint').onclick = () => { if (!S.quiz) return; S.quiz.hinted = true; S.hintUntil = S.clock + 4; };
$('#q-end').onclick = () => setQuiz(false);
$('#b-quiz').onclick = () => { audio.ensure(); setQuiz(!S.quiz); };
$('#story-x').onclick = () => (S.quiz ? setQuiz(false) : hideStory());

/* ---------- 시간 ---------- */
function setTime(ms, live = false) {
  S.live = live; S.base = ms; S.shift = 0; $('#hour').value = 0; setFast(false); refresh(true);
  if (S.quiz && !S.quiz.done && !isUp(S.quiz.target)) ask();
}
function setFast(on) { if (S.fast === on) return; S.fast = on; if (S.live) { S.base = Date.now() + S.shift * HOUR; S.shift = 0; S.live = false; } $('#b-fast').setAttribute('aria-pressed', String(on)); $('#b-fast').textContent = on ? '멈추기' : '빨리 감기'; }
function setTrail(on) { S.trail = on; $('#b-trail').setAttribute('aria-pressed', String(on)); sky?.clearTrail(); if (on) { hideStory(); if (S.darkTo < .5) setDark(.8); setFast(true); } else setFast(false); }
$('#b-fast').onclick = () => setFast(!S.fast);
$('#b-trail').onclick = () => { audio.ensure(); if (S.quiz) setQuiz(false); setTrail(!S.trail); if (S.trail) { lookAt(LAT + 4, 0); WonderLab.toast('셔터를 열어 두었어요. 별이 북극성을 돌며 자취를 남겨요.'); } };
$('#hour').oninput = (e) => { setFast(false); S.shift = +e.target.value; sky?.clearTrail(); refresh(true); };
$('#hour').onchange = () => { if (S.quiz && !S.quiz.done && !isUp(S.quiz.target)) ask(); };
$('#date').onchange = (e) => { const m = e.target.value.match(/(\d+)-(\d+)-(\d+)T(\d+):(\d+)/); if (m) { const y = +m[1]; if (y >= 1900 && y <= 2050) setTime(kstMs(y, +m[2], +m[3], +m[4], +m[5])); } };
$$('[data-t]').forEach((b) => { b.onclick = () => { if (b.dataset.t === 'now') { setTime(Date.now(), true); if (sunV[2] > -.1) WonderLab.toast('지금 서울은 해가 떠 있거나 막 진 때라 별이 잘 안 보여요.'); } else setTime(tonight()); }; });
$$('[data-m]').forEach((b) => { b.onclick = () => { setTime(kstMs(kst(Date.now()).getUTCFullYear(), +b.dataset.m, 15, b.dataset.m === '7' ? 22 : 21)); const i = CONS.findIndex((c) => c.name === { 4: '북두칠성', 7: '전갈자리', 10: '카시오페이아자리', 1: '오리온자리' }[b.dataset.m]); if (!S.quiz) { lookCons(i); show(i); } }; });
SHOWERS.forEach((s) => {
  const b = document.createElement('button'); b.className = 'k-btn'; b.textContent = `${s.name} (${s.month}월 ${s.day}일)`;
  b.onclick = () => { setTime(kstMs(kst(Date.now()).getUTCFullYear(), s.month, s.day, s.hour)); if (S.quiz) setQuiz(false); setDark(1); const v = apply(M, eqVec(s.ra, s.dec)); lookAt(altOf(v) - 8, azOf(v)); sheet(null); hideStory(); WonderLab.toast('별똥별이 한 점에서 퍼져 나오는지 지켜보세요. 실제보다 자주 떨어지게 했어요.'); };
  $('#showers').append(b);
});
const activeShower = () => { const k = kst(S.ms - 6 * HOUR); return SHOWERS.find((s) => { const t = kst(kstMs(k.getUTCFullYear(), s.month, s.day, s.hour) - 6 * HOUR); return t.getUTCMonth() === k.getUTCMonth() && Math.abs(t.getUTCDate() - k.getUTCDate()) <= 1; }); };

/* ---------- 메뉴 ---------- */
function sheet(id) {
  for (const [s, b] of [['time-sheet', '#when'], ['find-sheet', '#b-find']]) { const open = s === id && $('#' + s).hidden; $('#' + s).hidden = !open; $(b).setAttribute('aria-expanded', String(open)); }
}
$('#when').onclick = () => sheet('time-sheet');
$('#b-find').onclick = () => { if (S.quiz) setQuiz(false); buildList(); sheet('find-sheet'); };
function buildList() {
  const box = $('#find-list'); box.textContent = '';
  CONS.map((c, i) => [i, altOf(mid(i))]).sort((a, b) => (b[1] > 5) - (a[1] > 5) || a[0] - b[0]).forEach(([i, a]) => {
    const b = document.createElement('button'), s = document.createElement('small');
    b.textContent = CONS[i].name; s.textContent = a > 5 ? `지금 ${dirName(azOf(mid(i)))}쪽` : `지금은 안 보임 · ${CONS[i].season}`; b.append(s); b.classList.toggle('low', a <= 5);
    b.onclick = () => { audio.ensure(); sheet(null); if (S.darkTo < .35) setDark(.6); if (a <= 5) setTime(kstMs(kst(Date.now()).getUTCFullYear(), CONS[i].m, 15, CONS[i].season === '여름' ? 22 : 21)); setTrail(false); show(i); lookCons(i); };
    box.append(b);
  });
}
addEventListener('keydown', (e) => {
  if (e.key === 'Escape') { sheet(null); if (!S.quiz) hideStory(); return; }
  if (/INPUT|BUTTON/.test(document.activeElement?.tagName) && document.activeElement !== over) return;
  const k = { ArrowLeft: [-8, 0], ArrowRight: [8, 0], ArrowUp: [0, 6], ArrowDown: [0, -6] }[e.key];
  if (k) { view.to = { az: (view.to?.az ?? view.az) + k[0], alt: clamp((view.to?.alt ?? view.alt) + k[1], 14, 88) }; e.preventDefault(); }
  else if (e.key === ' ') { setFast(!S.fast); e.preventDefault(); } else if (e.key === '+' || e.key === '=') zoomBy(1.15); else if (e.key === '-') zoomBy(.87);
  else if (e.key === '[') setDark(S.darkTo - .1); else if (e.key === ']') setDark(S.darkTo + .1);
});

/* ---------- 도시 불빛 ---------- */
let lastStep = 0;
function setDark(v) { S.darkTo = clamp(v); S.intro = 0; S.demo = 0; $('#dark').value = S.darkTo; $('#hint').textContent = found.size ? '밝은 별은 실제 좌표, 흐린 잔별은 분포만 맞췄어요' : '별에서 별로 선을 그으면 그림이 떠올라요'; if (S.darkTo < .5) S.bloomed = false; else if (S.darkTo > .97 && !S.bloomed && !S.quiz && !S.trail) { S.bloomed = true; bloom(); } }
/* 불을 다 끄면: 떠 있는 별자리 그림이 한꺼번에 피어올랐다 스러지고 별똥별이 쏟아진다 */
function bloom() { S.bloom = 1e-3; hideStory(); if (audio.ctx) { [0, 2, 4, 5, 7].forEach((n, k) => { chime(n, .055, k * .3 - .6, audio.now + k * .16); audio.tone({ freq: PENTA[n] / 4, dur: 4.5, attack: 1.1, gain: .035, send: .7, at: audio.now + k * .1, pan: .6 - k * .3 }); }); } haptic([10, 40, 10, 40, 30]); if (!reduced()) for (let k = 0; k < 9; k++) setTimeout(() => { if (S.bloom) shoot(null, true); }, 500 + k * 330); }
$('#dark').oninput = (e) => {
  startBed(); setDark(+e.target.value);
  const st = Math.floor(S.darkTo * 14); if (st !== lastStep) { chime(clamp(st - 3, 0, 8), .018 + .02 * S.darkTo, Math.random() - .5); lastStep = st; haptic(4); }
};
$('#dark').onchange = () => say(`지금 보이는 별 약 ${S.count}개`);

/* ---------- 손 ---------- */
const pts = new Map(); let moved = 0, pinch = 0, link = null, part = null; // link: 지금 긋는 선, part: 긋다 만 별자리
const flares = [], rings = [], dust = [];
const zoomBy = (f) => { view.zoom = clamp(view.zoom * f, .8, 3); S.zoomTo = 0; S.auto = false; };
function starNear(x, y, r, only = -1) { let hit = null; CONS.forEach((c, i) => { if (only >= 0 && i !== only) return; c.vecs.forEach((q, k) => { if (only < 0 && c.stars[k][2] > lim + .4) return; const v = apply(M, q); if (!above(v)) return; const p = project(v), d = Math.hypot(p[0] - x, p[1] - y); if (p[2] && d < r) { r = d; hit = { i, k }; } }); }); return hit; }
/** 두 별 사이의 선들. 바로 이어지지 않으면 가장 짧은 길을 따라 모두 잇는다 */
function route(c, a, b) { const from = new Map([[a, null]]), q = [a]; while (q.length) { const n = q.shift(); if (n === b) break; c.edges.forEach(([s, e], k) => { const o = s === n ? e : e === n ? s : -1; if (o >= 0 && !from.has(o)) { from.set(o, [n, k]); q.push(o); } }); } const out = []; for (let n = b; from.get(n); n = from.get(n)[0]) out.unshift(from.get(n)[1]); return out; }
function reach(k) { // 다음 별에 닿았다
  const c = CONS[link.i]; for (const e of route(c, link.k, k)) if (!link.on.has(e)) { link.on.add(e); const n = link.on.size; chime(clamp(Math.round(n / c.edges.length * 8), 0, 8), .075, 0); audio.tone({ freq: PENTA[clamp(Math.round(n / c.edges.length * 8), 0, 8)] / 2, dur: .5, gain: .05, type: 'triangle', send: .4 }); }
  link.k = k; flares.push({ i: link.i, k, t: 0 }); haptic(12);
  if (link.on.size >= c.edges.length) { const i = link.i; link = part = null; S.selected = -1; show(i, true); S.lineT = .999; if (W < 860) lookCons(i); say(`${c.name}를 다 이었어요`); }
}
const skyOf = (x, y) => { const X = (x - W / 2) / (2 * cam.K), Y = -(y - H / 2) / (2 * cam.K), f = 2 / (1 + X * X + Y * Y); return norm([0, 1, 2].map((n) => cam.R[n] * X * f + cam.U[n] * Y * f + cam.F[n] * (f - 1))); };
/* 빈 하늘을 두드리면 물결이 번지며 닿는 별마다 울리고, 도시를 두드리면 불이 한 구역씩 꺼진다 */
function ping(x, y) {
  const v = skyOf(x, y);
  if (altOf(v) < skylineAlt(azOf(v)) + .6) { const back = S.darkTo > .97; setDark(back ? 0 : S.darkTo + .17); audio.noise({ dur: .03, freq: 1900, gain: .2, q: 2 }); audio.tone({ freq: back ? 520 : 300 - S.darkTo * 90, slideTo: back ? 700 : 120, dur: .16, gain: .09, type: 'triangle' }); rings.push({ x, y, t: 0, c: '255,197,110' }); haptic(12); return; }
  rings.push({ x, y, t: 0, c: '190,214,255' }); audio.tone({ freq: 392, slideTo: 262, dur: .22, gain: .04, send: .5 }); let n = 0; const near = []; CONS.forEach((c, i) => c.vecs.forEach((q, k) => { if (c.stars[k][2] > lim + .3) return; const s = project(apply(M, q)), d = Math.hypot(s[0] - x, s[1] - y); if (s[2] && d < 190 && above(apply(M, q))) near.push([d, i, k]); }));
  for (const [d, i, k] of near.sort((a, b) => a[0] - b[0])) { if (n++ > 9) break; flares.push({ i, k, t: -d / 420 }); chime(bri(CONS[i].stars[k]), .04, clamp((x - W / 2) / W), audio.now + d / 420); }
}
over.addEventListener('pointerdown', (e) => {
  startBed(); S.demo = 0; over.setPointerCapture(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]); if (pts.size === 1) moved = 0; view.vaz = view.valt = 0; view.to = null; S.zoomTo = 0; pinch = 0; link = null;
  if (pts.size > 1 || S.trail || S.quiz || !$('#time-sheet').hidden || !$('#find-sheet').hidden) return;
  const s = starNear(e.clientX, e.clientY, 24); if (!s) return;
  link = { i: s.i, k: s.k, on: part?.i === s.i ? part.on : new Set(), x: e.clientX, y: e.clientY }; flares.push({ i: s.i, k: s.k, t: 0 }); chime(bri(CONS[s.i].stars[s.k]), .07, clamp((e.clientX - W / 2) / W)); haptic(8);
});
over.addEventListener('pointermove', (e) => {
  const p = pts.get(e.pointerId); if (!p) return;
  const dx = e.clientX - p[0], dy = e.clientY - p[1]; p[0] = e.clientX; p[1] = e.clientY; moved += Math.hypot(dx, dy);
  if (link) { link.x = e.clientX; link.y = e.clientY; const s = moved > 9 && starNear(e.clientX, e.clientY, 27, link.i); if (s && s.k !== link.k) reach(s.k); return; }
  if (pts.size > 1) { const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) zoomBy(d / pinch); pinch = d; moved = 99; }
  const da = -dx / (cam.K * RAD) / Math.max(.3, Math.cos(view.alt * RAD)) / pts.size, dh = dy / (cam.K * RAD) / pts.size;
  view.az = (view.az + da + 360) % 360; view.alt = clamp(view.alt + dh, 14, 88);
  const now = performance.now(), dt = clamp((now - (over._t || now)) / 1000, .004, .1); over._t = now;
  view.vaz = lerp(view.vaz, da / dt, .35); view.valt = lerp(view.valt, dh / dt, .35);
  if (S.trail && moved > 6) sky?.clearTrail();
});
function up(e) {
  if (!pts.delete(e.pointerId)) return;
  if (performance.now() - (over._t || 0) > 60) view.vaz = view.valt = 0;
  if (link && moved >= 9) { part = link.on.size ? link : null; link = null; return; } link = null;
  if (moved < 9 && e.type === 'pointerup') tap(e.clientX, e.clientY);
}
over.addEventListener('pointerup', up); over.addEventListener('pointercancel', up);
over.addEventListener('wheel', (e) => { zoomBy(Math.exp(-e.deltaY * .0012)); e.preventDefault(); if (S.trail) sky?.clearTrail(); }, { passive: false });
function tap(x, y) {
  if (!$('#time-sheet').hidden || !$('#find-sheet').hidden) { sheet(null); return; }
  if (S.trail) return;
  let bd = 36, hit = null;
  const near = (v, f) => { if (!above(v)) return; const p = project(v), d = Math.hypot(p[0] - x, p[1] - y); if (p[2] && d < bd) { bd = d; hit = f; } };
  CONS.forEach((c, i) => c.vecs.forEach((v) => near(apply(M, v), () => { if (S.quiz) { answer(i); return; } show(i); if (W < 860) setTimeout(lookCons, 40, i); })));
  if (!S.quiz) {
    planetNow.forEach((p) => { const v = apply(M, p.v); near(v, () => { showBody(p.name, v, '행성', ABOUT[p.name]); chime(4); }); });
    if (moonNow) near(moonNow.v, () => { showBody('달', moonNow.v, `밝은 면 ${Math.round(moonNow.lit * 100)}%`, '하늘에서 실제 달은 손끝의 새끼손톱 절반만 해요. 여기서는 알아보기 쉽게 세 배쯤 크게 그렸고, 달빛에 별이 묻히는 효과는 뺐어요.'); chime(2); });
  }
  if (hit) hit(); else { if (!S.quiz) { if (S.selected >= 0 || !$('#story').hidden) hideStory(); ping(x, y); } else rings.push({ x, y, t: 0, c: '190,214,255' }); }
}
/* ---------- 떠오르는 그림 ---------- */
const VOICE = { 사자자리: () => { audio.tone({ freq: 92, slideTo: 61, dur: .9, gain: .13, type: 'sawtooth', cutoff: 420, attack: .1 }); audio.noise({ dur: .8, band: 'lowpass', freq: 420, gain: .14 }); }, 황소자리: () => audio.tone({ freq: 138, slideTo: 98, dur: 1, gain: .10, type: 'sawtooth', cutoff: 520, attack: .16 }), 까마귀자리: () => [0, .28].forEach((d) => audio.tone({ freq: 520, slideTo: 330, at: audio.now + d, dur: .2, gain: .05, type: 'sawtooth', cutoff: 1500 })), 거문고자리: () => [0, 1, 2, 3, 4, 5, 6, 7, 8].forEach((n) => audio.tone({ freq: PENTA[n], at: audio.now + n * .07, dur: 1, gain: .06, type: 'triangle', send: .5 })), 궁수자리: () => audio.noise({ dur: 1.4, freq: 3600, gain: .06, q: .5 }) };
for (const n of ['큰개자리', '작은개자리']) VOICE[n] = () => [0, .2].forEach((d) => audio.tone({ freq: n[0] === '큰' ? 300 : 480, slideTo: n[0] === '큰' ? 170 : 300, at: audio.now + d, dur: .11, gain: .09, type: 'square', cutoff: 1500 }));
for (const n of ['백조자리', '독수리자리', '가을의 대사각형']) VOICE[n] = () => [0, .3, .6].forEach((d) => audio.noise({ dur: .24, at: audio.now + d, freq: 480, slideTo: 1000, gain: .12, q: .6 }));
function rise(i) {
  const c = CONS[i]; S.risen = i; c.ft = 0; const first = !found.has(i); found.add(i); try { localStorage.setItem('wonderlab:sky-figures', JSON.stringify([...found].map((k) => CONS[k].name))); } catch { /* 저장 불가 */ }
  c.vecs.forEach((_, k) => flares.push({ i, k, t: -k * .03 })); if (!reduced()) { const P = FIG[c.name](0).filter((q) => !q.line && !q.dot).flatMap((q) => q.p); for (let n = 0; n < 60; n++) dust.push({ i, k: n % c.vecs.length, to: P[Math.floor(Math.random() * P.length)], t: -Math.random() * .3, d: .5 + Math.random() * .5 }); }
  if (audio.ctx) { const at = audio.now; [0, 2, 4, 7].forEach((n, k) => { chime(n, .06, 0, at + k * .05); audio.tone({ freq: PENTA[n] / 2, dur: 2.4, attack: .12, gain: .035, send: .6, at }); }); VOICE[c.name]?.(); } haptic([12, 30, 24]);
  if (S.selected === i && !S.quiz && $('#s-sub').textContent.includes('별자리')) { $('#s-sub').textContent = $('#s-sub').textContent.replace(/ · 떠올린.*/, '') + ` · 떠올린 그림 ${found.size}/${CONS.length}`; }
  if (first && found.size === CONS.length) { WonderLab.toast(`별자리 그림 ${CONS.length}장을 다 떠올렸어요.`); S.selected = -1; bloom(); }
}
function figures(dt, vis) {
  let low = false; const b = S.bloom; if (S.bloom && (S.bloom += dt) > 7.5) S.bloom = 0;
  CONS.forEach((c, i) => {
    let to = 0; if (S.selected === i && S.lineT >= 1 && (!S.quiz || S.quiz.done)) { to = 1; if (S.risen !== i) rise(i); } else if (b) { const d = Math.acos(clamp(dot(mid(i), cam.F), -1, 1)); to = .85 * Math.sin(Math.PI * clamp((b - d * 1.5) / 4.6)); } else if (S.demo === i + 1) to = .5; else if (found.has(i) && !S.quiz && !S.trail && !link) to = .17 * vis;
    c.a = damp(c.a, S.trail ? 0 : to, to > c.a ? 3.4 : 2.4, dt); if (c.a < .012) return; c.ft += dt;
    const f = c.fig, m = apply(M, f.m), e = apply(M, f.E), n = apply(M, f.N); if (dot(m, cam.F) < .25 || m[2] < -.1) return;
    const big = S.selected === i ? 1 + .22 * Math.max(0, 1 - c.ft * 1.7) ** 2 : 1, pt = ([X, Y]) => { const x = X * big / f.k + f.cx, y = Y * big / f.k + f.cy, v = [m[0] - x * e[0] + y * n[0], m[1] - x * e[1] + y * n[1], m[2] - x * e[2] + y * n[2]], l = Math.hypot(v[0], v[1], v[2]), s = project([v[0] / l, v[1] / l, v[2] / l]); return s[2] ? s : null; };
    c.pt = pt; drawFigure(c2, FIG[c.name](reduced() ? .5 : c.ft), pt, c.a, clamp(f.size * cam.K / 240, .55, 1.25)); if (altOf(m) - f.size / RAD * .7 < 16) low = true;
  });
  if (low) { c2.save(); c2.globalCompositeOperation = 'destination-out'; c2.beginPath(); c2.moveTo(-40, H + 40); let any = false; for (let d = -88; d <= 88; d += 1) { const az = view.az + d, s = project(fromAltAz(skylineAlt((az + 360) % 360), az)); if (s[2]) { c2.lineTo(s[0], s[1]); any = true; } } c2.lineTo(W + 40, H + 40); if (any) c2.fill(); c2.restore(); } // 건물 뒤로 숨는 부분
}
function sparks(dt) {
  const at = (i, k) => project(apply(M, CONS[i].vecs[k])); c2.lineCap = 'round';
  for (let n = dust.length - 1; n >= 0; n--) { const d = dust[n]; d.t += dt; if (d.t > d.d + .5) { dust.splice(n, 1); continue; } if (d.t < 0 || !CONS[d.i].pt) continue; const k = ease(clamp(d.t / d.d)), a = at(d.i, d.k), b = CONS[d.i].pt(d.to); if (!b) continue; c2.fillStyle = `rgba(255,234,190,${.95 * clamp((d.d + .5 - d.t) * 2)})`; c2.beginPath(); c2.arc(lerp(a[0], b[0], k), lerp(a[1], b[1], k) - Math.sin(k * 3.14) * 16, 1.7, 0, 7); c2.fill(); }
  for (let n = flares.length - 1; n >= 0; n--) { const f = flares[n]; f.t += dt; if (f.t > .8) { flares.splice(n, 1); continue; } if (f.t < 0) continue; const [x, y, ok] = at(f.i, f.k); if (!ok) continue; const k = f.t / .8, r = (1 - k) * (20 + 10 * clamp(3 - CONS[f.i].stars[f.k][2], 0, 3)); c2.strokeStyle = `rgba(255,240,206,${1 - k})`; c2.lineWidth = 2.2 * (1 - k) + .4; c2.beginPath(); c2.moveTo(x - r, y); c2.lineTo(x + r, y); c2.moveTo(x, y - r); c2.lineTo(x, y + r); c2.stroke(); c2.strokeStyle = `rgba(255,214,146,${(1 - k) * .7})`; c2.lineWidth = 1.4; c2.beginPath(); c2.arc(x, y, 5 + k * 24, 0, 7); c2.stroke(); }
  for (let n = rings.length - 1; n >= 0; n--) { const q = rings[n]; q.t += dt; const k = q.t / .75; if (k > 1) { rings.splice(n, 1); continue; } for (const o of [0, .22]) if (k > o) { c2.strokeStyle = `rgba(${q.c},${(1 - k) * .6})`; c2.lineWidth = 2 * (1 - k) + .5; c2.beginPath(); c2.arc(q.x, q.y, 8 + (1 - (1 - (k - o)) ** 2) * 190, 0, 7); c2.stroke(); } }
}
/* 손끝으로 잇는 선 */
function linking() {
  const q = link || part; if (!q || S.quiz || S.trail || S.selected >= 0) return; const c = CONS[q.i], p = c.vecs.map((v) => project(apply(M, v)));
  c.edges.forEach(([s, e], k) => { if (!p[s][2] || !p[e][2]) return; const on = q.on.has(k); c2.setLineDash(on ? [] : [2, 8]); c2.strokeStyle = on ? 'rgba(255,214,146,.95)' : `rgba(190,206,245,${link ? .55 : .22})`; c2.lineWidth = on ? 2.4 : 1.6; c2.beginPath(); c2.moveTo(p[s][0], p[s][1]); c2.lineTo(p[e][0], p[e][1]); c2.stroke(); }); c2.setLineDash([]);
  if (!link) return; c2.strokeStyle = 'rgba(255,230,180,.8)'; c2.lineWidth = 1.5; p.forEach((s) => { c2.beginPath(); c2.arc(s[0], s[1], 11 + Math.sin(S.clock * 5) * 1.6, 0, 7); c2.stroke(); }); c2.strokeStyle = 'rgba(255,240,206,.95)'; c2.lineWidth = 2.6; c2.beginPath(); c2.moveTo(p[link.k][0], p[link.k][1]); c2.lineTo(link.x, link.y); c2.stroke();
}

/* ---------- 별똥별 ---------- */
const meteors = []; let nextMeteor = 6;
function shoot(radiant, loud) {
  let a, b;
  if (radiant) {
    // 복사점에서 멀어지는 큰 원을 따라 간다
    const r = apply(M, eqVec(radiant.ra, radiant.dec)), t = norm([Math.random() - .5, Math.random() - .5, Math.random() - .5]), d = dot(t, r), q = norm([t[0] - r[0] * d, t[1] - r[1] * d, t[2] - r[2] * d]);
    const s = .25 + Math.random() * .9, len = .12 + s * .22 * Math.random() + .06, on = (w) => [0, 1, 2].map((k) => r[k] * Math.cos(w) + q[k] * Math.sin(w)); a = on(s); b = on(s + len);
  } else { const az = view.az + (Math.random() - .5) * 90, al = 25 + Math.random() * 45; a = fromAltAz(al, az); b = fromAltAz(al - 10 - Math.random() * 14, az + (Math.random() - .5) * 34); }
  if (!above(a)) return;
  if (audio.ctx && S.dark > .3) audio.noise({ dur: .5, freq: 5200, slideTo: 1400, gain: loud ? .035 : .018, q: 1.2, send: .5 });
  meteors.push({ a, b, t: 0, d: .35 + Math.random() * .5, p: loud ? 1 : .4 + Math.random() * .6 });
}
function drawMeteors(dt) {
  for (let i = meteors.length - 1; i >= 0; i--) {
    const m = meteors[i]; m.t += dt; const k = m.t / m.d; if (k > 1.5) { meteors.splice(i, 1); continue; }
    const at = (w) => project(norm([0, 1, 2].map((n) => lerp(m.a[n], m.b[n], w)))), h = at(Math.min(1, k)), e = at(clamp(k - .55)), f = (k > 1 ? 1 - (k - 1) * 2 : 1) * m.p * clamp(S.dark * 1.6, .15, 1);
    if (!h[2]) continue;
    const g = c2.createLinearGradient(h[0], h[1], e[0], e[1]); g.addColorStop(0, `rgba(240,255,250,${f})`); g.addColorStop(1, 'rgba(150,200,255,0)');
    c2.strokeStyle = g; c2.lineWidth = 1 + 1.6 * m.p; c2.lineCap = 'round'; c2.beginPath(); c2.moveTo(h[0], h[1]); c2.lineTo(e[0], e[1]); c2.stroke();
  }
}

/* ---------- 매 프레임 ---------- */
let lim = 3, countAt = 0;
function refresh(force) {
  S.ms = timeMs(); M = skyMatrix(S.ms);
  if (force || Math.abs(S.ms - planetAt) > 2 * 60e3) { planetAt = S.ms; planetNow = planets(S.ms); sky?.setPlanets(planetNow); moonNow = moon(S.ms); sunV = moonNow.sun; }
}
function limits() {
  // 맨눈 한계 등급(어림): 서울 도심 약 3등급 → 불빛 없는 산속 약 6.5등급. 박명이면 더 줄어든다.
  const sa = altOf(sunV), twilight = sa < -18 ? 0 : sa < -12 ? (sa + 18) / 6 * .8 : sa < -6 ? .8 + (sa + 12) / 6 * 2.4 : 3.2 + (sa + 6) * .62;
  lim = 3 + 3.5 * S.dark ** .9 - twilight;
}
function countStars() {
  let n = 0; const e = ext();
  for (const s of sky?.list || []) { const v = s.v, z = M[2] * v[0] + M[5] * v[1] + M[8] * v[2]; if (z > .03 && s.m + e * (1 / (z + .025 * Math.exp(-11 * z)) - 1) < lim) n++; }
  S.count = n < 100 ? n : Math.round(n / 10) * 10;
  $('#count').textContent = sunV[2] > 0 ? '해가 떴어요' : `약 ${S.count.toLocaleString('ko-KR')}개`;
  $('#count').style.fontSize = sunV[2] > 0 ? '20px' : '';
}
const ext = () => lerp(.36, .19, S.dark);
const ease = (t) => t * t * (3 - 2 * t);

function lines(alphaAll) {
  c2.lineCap = 'round';
  CONS.forEach((c, i) => {
    const sel = i === S.selected, hint = S.quiz && !S.quiz.done && S.clock < S.hintUntil;
    let a = sel ? .95 : hint ? .35 : S.quiz ? 0 : .20 * alphaAll;
    if (a <= 0) return;
    const v = c.vecs.map((q) => apply(M, q)), p = v.map(project), ok = v.map((q, k) => p[k][2] && above(q));
    c2.strokeStyle = sel ? `rgba(255,214,146,${a})` : `rgba(190,206,245,${a})`; c2.lineWidth = sel ? 1.7 : 1;
    const N = c.edges.length, prog = sel ? S.lineT * N : N;
    c.edges.forEach(([s, e], k) => {
      if (k >= prog || !ok[s] || !ok[e]) return;
      const [x0, y0] = p[s], [x1, y1] = p[e], L = Math.hypot(x1 - x0, y1 - y0) || 1, gs = Math.min(L * .3, 8), f = Math.min(1, prog - k), ux = (x1 - x0) / L, uy = (y1 - y0) / L;
      c2.beginPath(); c2.moveTo(x0 + ux * gs, y0 + uy * gs); const l = gs + (L - 2 * gs) * f; c2.lineTo(x0 + ux * l, y0 + uy * l); c2.stroke();
    });
    if (S.quiz && !sel) return;
    if (sel) c.stars.forEach((s, k) => { if (s[3] && ok[k]) label(s[3], p[k][0] + 10, p[k][1] + 4, 'rgba(255,226,175,.95)', '500 13px "Gothic A1",sans-serif', 'left'); });
    const m = project(mid(i)), low = Math.max(...p.filter((_, k) => ok[k]).map((q) => q[1]), -1);
    if (sel) S.tag = [m[0], low + 34];
    if (m[2] && low > 0 && ok.filter(Boolean).length > ok.length / 2) label(c.name, m[0], low + (sel ? 34 : 24), sel ? '#ffe2ae' : `rgba(205,214,240,${.62 * alphaAll})`, `${sel ? '700 18px' : '400 14px'} "Gowun Batang",serif`, 'center');
  });
}
// 왼쪽 위 제목과 날짜 밑에는 이름을 쓰지 않는다. 겹치면 둘 다 못 읽는다
let headBox = [0, 0], headAt = -1e9;
function label(t, x, y, color, font, align) { c2.font = font; const now = performance.now(); if (now - headAt > 1000) { const r = $('#when').getBoundingClientRect(); headBox = [r.right + 6, r.bottom + 4]; headAt = now; } if (c2.globalAlpha > .01 && y < headBox[1] && x - (align === 'center' ? c2.measureText(t).width / 2 : 0) < headBox[0]) return; c2.textAlign = align; c2.fillStyle = color; c2.fillText(t, x, y); }
function drawMoon() {
  const m = moonNow; if (!m || altOf(m.v) < -2) return;
  const [x, y, ok] = project(m.v); if (!ok) return;
  const r = Math.max(9, .26 * RAD * cam.K * 3), up = altOf(m.v);
  // 해가 있는 쪽으로 밝은 면을 돌린다
  const s2 = project(norm([0, 1, 2].map((k) => m.v[k] + (m.sun[k] - dot(m.sun, m.v) * m.v[k]) * .02))), rot = Math.atan2(s2[1] - y, s2[0] - x);
  const day = clamp((altOf(sunV) + 6) / 12);
  c2.save();
  c2.beginPath(); c2.rect(0, 0, W, H);
  c2.translate(x, y);
  const g = c2.createRadialGradient(0, 0, r * .8, 0, 0, r * 7); g.addColorStop(0, `rgba(255,244,214,${.30 * m.lit * (1 - day)})`); g.addColorStop(1, 'rgba(255,244,214,0)');
  c2.fillStyle = g; c2.beginPath(); c2.arc(0, 0, r * 7, 0, 7); c2.fill();
  c2.rotate(rot);
  c2.fillStyle = `rgba(20,24,38,${1 - day})`; c2.beginPath(); c2.arc(0, 0, r, 0, 7); c2.fill();
  const c = 1 - 2 * m.lit; c2.fillStyle = up < 12 ? '#ffdca0' : '#fff6dd';
  c2.beginPath(); c2.arc(0, 0, r, -Math.PI / 2, Math.PI / 2); c2.ellipse(0, 0, Math.abs(c) * r, r, 0, Math.PI / 2, -Math.PI / 2, c > 0); c2.fill();
  c2.clip(); c2.fillStyle = 'rgba(120,112,104,.30)'; for (const [a, b, q] of [[-.25, -.3, .3], [.2, -.35, .22], [.35, 0, .2], [-.45, .1, .28], [-.1, .35, .16]]) { c2.beginPath(); c2.arc(a * r, b * r, q * r, 0, 7); c2.fill(); }
  c2.restore();
}
function render(_, dt, t) {
  S.clock = t;
  // 첫 장면: 별이 가득한 하늘에 도시 불이 들어온다
  if (S.intro > 0) { S.intro -= dt; S.darkTo = 0; S.dark = S.intro > 1.2 ? 1 : ease(clamp(S.intro / 1.2)); }
  else S.dark = damp(S.dark, S.darkTo, 7, dt);
  document.documentElement.style.setProperty('--lit', (1 - S.dark).toFixed(3));
  const from = S.ms;
  if (S.fast) S.shift += dt * (S.trail ? .42 : .55);
  if (S.fast && !S.trail && S.shift >= 24) { S.base += 24 * HOUR; S.shift -= 24; }
  if (view.to) {
    const d = ((view.to.az - view.az + 540) % 360) - 180; view.az = (view.az + d * (1 - Math.exp(-4 * dt)) + 360) % 360; view.alt = damp(view.alt, view.to.alt, 4, dt);
    if (Math.abs(d) < .05 && Math.abs(view.alt - view.to.alt) < .05) view.to = null; if (S.trail) sky?.clearTrail();
  } else if (!pts.size && (view.vaz || view.valt)) { view.az = (view.az + view.vaz * dt + 360) % 360; view.alt = clamp(view.alt + view.valt * dt, 14, 88); const f = Math.exp(-3.5 * dt); view.vaz *= f; view.valt *= f; if (Math.hypot(view.vaz, view.valt) < .2) view.vaz = view.valt = 0; if (S.trail) sky?.clearTrail(); }
  if (S.zoomTo) { view.zoom = damp(view.zoom, S.zoomTo, 4, dt); if (Math.abs(view.zoom - S.zoomTo) < .004) S.zoomTo = 0; }
  refresh(); aim(); limits();
  if (S.trail && sunV[2] > -.2) { setFast(false); }
  const v = { half: [W / 2, H / 2], K: cam.K, R: cam.R, U: cam.U, F: cam.F, dark: S.dark, sun: sunV, time: t, dpr, lim, ext: ext(), twinkle: reduced() ? 0 : 1 };
  if (sky) { const n = S.trail && S.ms > from ? clamp(Math.ceil((S.ms - from) / 20e3), 1, 8) : 1; sky.draw(v, Array.from({ length: n }, (_, k) => k === n - 1 ? M : skyMatrix(lerp(from, S.ms, (k + 1) / n))), S.trail); }

  c2.clearRect(0, 0, W, H);
  const vis = clamp((lim - 2.6) / 1.4) * clamp(S.dark * 6 - .6);
  if (S.demo < 0 && (S.demo += dt) >= 0) S.demo = 0; if (S.show0 && t > S.show0 && S.intro <= 0) { S.show0 = 0; if (S.darkTo === 0 && S.selected < 0 && !S.quiz && !link) { S.demo = S.best + 1; CONS[S.best].vecs.forEach((_, k) => flares.push({ i: S.best, k, t: -k * .12 })); setTimeout(() => { if (S.demo === S.best + 1) S.demo = 0; }, 3600); } }
  if (sky) figures(dt, vis); else { flat(); figures(dt, vis); }
  drawMoon();
  if (!S.trail) { S.lineT = Math.min(1, S.lineT + (S.selected >= 0 ? dt / (.11 * Math.min(14, CONS[S.selected].edges.length) + .12) : dt)); lines(vis); linking(); sparks(dt); }
  if (!S.trail && !S.quiz) for (const p of planetNow) { const q = apply(M, p.v); if (above(q) && p.mag + 1 < lim) { const s = project(q); if (s[2]) label(p.name, s[0] + 11, s[1] + 5, 'rgba(255,214,170,.9)', '700 13px "Gothic A1",sans-serif', 'left'); } }
  if (S.burst) { S.burst.t += dt; const k = S.burst.t / 1.1; if (k > 1) S.burst = null; else CONS[S.burst.i].vecs.forEach((q, n) => { const s = project(apply(M, q)), kk = clamp(k * 1.6 - n * .05); if (kk <= 0) return; c2.strokeStyle = `rgba(255,214,146,${(1 - kk) * .8})`; c2.lineWidth = 1.5; c2.beginPath(); c2.arc(s[0], s[1], 5 + kk * 26, 0, 7); c2.stroke(); }); }
  if (!S.trail && sunV[2] < -.1) {
    nextMeteor -= dt; const sh = activeShower(); if (nextMeteor < 0) { shoot(sh); nextMeteor = sh ? .5 + Math.random() * 1.8 : 9 + Math.random() * 16; }
    drawMeteors(dt);
  }
  for (let i = 0; i < 8; i++) { const s = project(fromAltAz(Math.max(6.5, skylineAlt(i * 45) + 2.4), i * 45)); if (s[2] && s[1] < H - 150 && !(S.tag && S.selected >= 0 && Math.hypot(s[0] - S.tag[0], (s[1] - S.tag[1]) * 2) < 70)) label(['북', '북동', '동', '남동', '남', '남서', '서', '북서'][i], s[0], s[1], i % 2 ? 'rgba(243,239,228,.55)' : 'rgba(255,197,110,.95)', `700 ${i % 2 ? 13 : 16}px "Gothic A1",sans-serif`, 'center'); }
  if (t > countAt) {
    countAt = t + .12; countStars(); tickSound();
    const k = kst(S.ms), h = k.getUTCHours(), part = h < 6 ? '새벽' : h < 12 ? '오전' : h < 18 ? '오후' : h < 20 ? '저녁' : '밤';
    $('#clock').textContent = `${S.live && !S.shift ? '지금 · ' : ''}${k.getUTCFullYear()}년 ${k.getUTCMonth() + 1}월 ${k.getUTCDate()}일 ${part} ${h % 12 || 12}:${String(k.getUTCMinutes()).padStart(2, '0')}`;
  }
}
// WebGL을 못 쓸 때의 2D 하늘
const flatStars = (() => { const r = rng(5); return Array.from({ length: 700 }, () => ({ v: eqVec(r() * 24, Math.asin(r() * 2 - 1) / RAD), m: 6.6 - 3 * r() * r() })); })();
function flat() {
  const g = c2.createLinearGradient(0, 0, 0, H), a = 1 - S.dark; g.addColorStop(0, '#04060e'); g.addColorStop(1, `rgb(${12 + 90 * a},${16 + 52 * a},${30 + 26 * a})`); c2.fillStyle = g; c2.fillRect(0, 0, W, H);
  const put = (v, m) => { const q = apply(M, v); if (!above(q) || m > lim) return; const p = project(q); if (!p[2]) return; c2.fillStyle = `rgba(255,255,255,${clamp((lim - m) / 1.5)})`; c2.beginPath(); c2.arc(p[0], p[1], clamp(3.6 - m * .55, .6, 4), 0, 7); c2.fill(); };
  for (const s of flatStars) put(s.v, s.m); for (const c of CONS) c.vecs.forEach((v, k) => put(v, c.stars[k][2])); for (const p of planetNow) put(p.v, p.mag);
  c2.fillStyle = '#05070c'; c2.beginPath(); c2.moveTo(0, H); for (let x = -60; x <= 60; x += 2) { const az = view.az + x * 1.5, p = project(fromAltAz(skylineAlt((az + 360) % 360), az)); if (p[2]) c2.lineTo(p[0], p[1]); } c2.lineTo(W, H); c2.fill();
}

/* ---------- 저장 ---------- */
$('#b-photo').onclick = async () => {
  render(1, 0, S.clock);
  const o = document.createElement('canvas'); o.width = cv.width; o.height = cv.height; const g = o.getContext('2d');
  if (sky) g.drawImage(cv, 0, 0); g.drawImage(over, 0, 0, o.width, o.height);
  g.scale(dpr, dpr); g.textAlign = 'right'; g.fillStyle = 'rgba(243,239,228,.9)'; g.font = '400 15px "Gowun Batang",serif'; g.fillText(`서울 북위 37.57° · ${$('#clock').textContent}`, W - 22, H - 22);
  audio.ensure(); audio.noise({ dur: .05, freq: 3200, gain: .12 }); audio.noise({ dur: .07, freq: 1800, gain: .1, at: audio.now + .09 });
  await savePNG(o, 'seoul-night-sky');
};
audio.bindMute($('#b-mute')); $('#b-mute').addEventListener('click', startBed);

/* ---------- 시작 ---------- */
S.base = tonight(); refresh(true);
{ // 지금 하늘에서 가장 잘 보이는 별자리 쪽으로 시작
  const score = (i) => { const a = altOf(mid(i)); return a < 22 || a > 66 ? -9 : -Math.min(...CONS[i].stars.map((s) => s[2])) + CONS[i].stars.filter((s) => s[2] < 2.3).length * .5; };
  const best = CONS.map((_, i) => i).sort((a, b) => score(b) - score(a))[0], v = mid(best); lookAt(clamp(altOf(v), 30, 36) + (W < 860 ? 13 : 0), azOf(v), true); S.best = best; S.show0 = reduced() ? 0 : 3.2;
}
if (reduced()) { S.dark = 0; } else { S.dark = 1; S.intro = 2.6; }
if (!sky) WonderLab?.toast('이 브라우저에서는 간단한 하늘로 보여 드려요.');
loop({ render });
// 처음 누를 때 글꼴을 준비하느라 끊기지 않게 미리 한 번 그려 둔다
const warm = (fonts) => { const k = fonts.shift(); if (!k) return; c2.save(); c2.globalAlpha = .004; label(k[1], W / 2, 20, '#fff', k[0], 'center'); c2.restore(); setTimeout(warm, 90, fonts); };
setTimeout(() => warm([['700 18px "Gowun Batang",serif', CONS[S.best].name], ['500 13px "Gothic A1",sans-serif', CONS[S.best].stars.map((s) => s[3] || '').join('') + '별'], ['400 14px "Gowun Batang",serif', CONS.map((c) => c.name).join('')]]), 700);

window.__lab = { S, view, CONS, found, bloom, show, starNear, get link() { return link; }, get lim() { return lim; }, isUp, where: (i, k = 0) => { const v = apply(M, CONS[i].vecs[k]); const p = project(v); return { x: p[0], y: p[1], ok: p[2] && above(v) }; }, lookCons, setDark };
