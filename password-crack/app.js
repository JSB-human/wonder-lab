import { $, $$, clamp, loop, audio, haptic, reduced } from '../lib/kit.js';
import { makeScene } from './scene.js';
import { estimate, fmtDuration, fmtBig, fmtInt, scenarios, bandOf, describe, tipsFor, makePassphrase, PHRASE_WORDS, BENCH, BCRYPT10, YEAR, ANALYZE_MAX } from './estimate.js';

/* 약속: 입력한 글자는 input 칸과 계산 중인 변수에만 머문다. 저장·전송·기록·공유하지 않고, 그림(scene.js)과 점검용 창구에도 넘기지 않는다. */
const input = $('#pw'), go = $('#go'), toggle = $('#pw-toggle'), clearBtn = $('#pw-clear'), scenSel = $('#scen'), items = $$('#steps li'), sr = $('#sr');
const vK = $('#v-k'), vT = $('#v-t'), vG = $('#v-g'), stamp = $('#v-stamp');
let gpus = 1, fast = 'md5', scen = 3, visible = false, autoShown = false, est = null, phase = 'idle', run = null;
const esc = (s) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const mask = (s) => '•'.repeat([...s].length), show = (t) => (visible ? esc(t) : mask(t));
const guessText = (g) => `${fmtBig(g)}${g >= 1e4 ? ' ' : ''}번`;
const boltsOf = (e) => (e ? clamp(Math.floor(e.log10 / 2), 0, 10) : 0);
const INK = ['#b0301e', '#b0301e', '#a34e08', '#7d6100', '#1f6d3c', '#10665a'];
const bandInk = (l) => INK[[4, 8, 12, 16, 20, Infinity].findIndex((m) => l < m)];

/* ---------- 소리 ---------- */
let tickAt = 0;
const snd = {
  tick(v) { const t = audio.now; if (!audio.ctx || t - tickAt < 0.028) return; tickAt = t; audio.noise({ dur: 0.014, gain: 0.05 + Math.min(0.05, Math.abs(v) * 0.006), freq: 4200 + Math.random() * 900, q: 2.2, send: 0.06 }); audio.tone({ freq: 1750, dur: 0.012, gain: 0.018 }); },
  /* 빗장마다 음이 달라 차례로 걸리면 가락이 된다 */
  bolt(on, i) { const k = 0.97 + Math.random() * 0.06, f = 392 * 2 ** ([0, 2, 4, 7, 9, 12, 14, 16, 19, 21][i] / 12), pan = Math.cos(Math.PI / 2 - (i + 0.5) / 10 * Math.PI * 2) * 0.5; audio.tone({ freq: (on ? 118 : 96) * k, slideTo: 42, dur: 0.18, gain: 0.26, send: 0.3, pan }); audio.noise({ dur: 0.06, gain: 0.17, freq: (on ? 1500 : 900) * k, q: 1.4, send: 0.3, pan }); audio.tone({ freq: on ? f : f / 2, type: 'triangle', dur: on ? 0.5 : 0.2, gain: on ? 0.07 : 0.04, send: 0.55, pan }); audio.tone({ freq: f * 2.76, dur: 0.16, gain: 0.022, send: 0.4, pan }); haptic(12); },
  key(n) { const k = 0.92 + Math.random() * 0.16; audio.noise({ dur: 0.022, gain: 0.11, freq: 2300 * k, q: 1.6 }); audio.tone({ freq: (180 + (n % 7) * 14) * k, slideTo: 120, type: 'triangle', dur: 0.04, gain: 0.07 }); },
  thud(pan) { const k = 0.9 + Math.random() * 0.2; audio.tone({ freq: 150 * k, slideTo: 62, dur: 0.22, gain: 0.22, send: 0.5, pan }); audio.noise({ dur: 0.05, gain: 0.1, freq: 700 * k, send: 0.4, pan }); audio.tone({ freq: 1180 * k, dur: 0.22, gain: 0.012, send: 0.6, pan }); },
  /* 살금살금: 도둑이 일하는 동안 깔리는 낮은 뜯는 소리. 단계가 넘어갈 때마다 올라간다 */
  sneak(n, up) { const v = [0, null, 3, null, 7, null, 6, 5, 3, null, 0, null, -2, null, 2, null][n % 16], at = audio.now; if (v != null) { audio.tone({ freq: 98 * 2 ** ((v + up) / 12), type: 'triangle', at, dur: 0.17, gain: 0.13, cutoff: 900, send: 0.16 }); audio.tone({ freq: 196 * 2 ** ((v + up) / 12), at, dur: 0.07, gain: 0.05, send: 0.1 }); } else if (n % 4 === 3) audio.noise({ at, dur: 0.03, gain: 0.025, freq: 6800, q: 1.2 }); },
  startle() { audio.tone({ freq: 520, slideTo: 1150, type: 'triangle', dur: 0.13, gain: 0.09, send: 0.25 }); audio.tone({ freq: 1150, slideTo: 260, type: 'triangle', at: audio.now + 0.14, dur: 0.3, gain: 0.08, send: 0.25 }); },
  flee() { for (let i = 0; i < 9; i++) { const at = audio.now + i * 0.105, v = 1 - i / 10; audio.noise({ at, dur: 0.05, gain: 0.17 * v, band: 'lowpass', freq: 640, send: 0.3, pan: -0.2 - i * 0.08 }); audio.tone({ freq: i % 2 ? 150 : 128, slideTo: 70, at, dur: 0.06, gain: 0.12 * v, pan: -0.2 - i * 0.08 }); } },
  bell() { for (let i = 0; i < 22; i++) { const at = audio.now + i * 0.075, v = (i % 2 ? 0.6 : 1) * (1 - i / 26); audio.tone({ freq: 1568, at, dur: 0.09, gain: 0.035 * v, send: 0.35 }); audio.tone({ freq: 2489, at, dur: 0.06, gain: 0.014 * v, send: 0.3 }); } },
  gold() { [0, 4, 7, 11, 14, 16, 19, 23].forEach((s, i) => audio.tone({ freq: 587.3 * 2 ** (s / 12), at: audio.now + 0.35 + i * 0.075, dur: 0.9, gain: 0.05, send: 0.8, pan: (i % 3 - 1) * 0.4 })); },
  moths() { for (let i = 0; i < 26; i++) audio.noise({ at: audio.now + i * 0.062 + Math.random() * 0.02, dur: 0.035, gain: 0.05 * Math.sin((i + 1) / 27 * Math.PI) + 0.004, band: 'bandpass', freq: 900 + Math.random() * 500, q: 0.9, pan: Math.sin(i) * 0.5 }); },
  empty() { [[311, 0], [294, 0.24], [277, 0.48], [262, 0.72]].forEach(([f, o], i) => audio.tone({ freq: f, slideTo: i === 3 ? f * 0.86 : f * 0.985, at: audio.now + o, type: 'sawtooth', cutoff: 760, dur: i === 3 ? 0.75 : 0.2, gain: 0.055, send: 0.3 })); },
  full() { [0, 4, 7, 12].forEach((s, i) => audio.tone({ freq: 392 * 2 ** (s / 12), at: audio.now + 0.25 + i * 0.07, type: 'triangle', cutoff: 3200, dur: 0.9, gain: 0.06, send: 0.6 })); },
  found() { audio.tone({ freq: 1320, dur: 0.05, gain: 0.06, type: 'square', cutoff: 2600 }); audio.noise({ dur: 0.1, gain: 0.08, freq: 2600, at: audio.now + 0.05 }); },
  scratch() { for (const o of [0, 0.07]) audio.noise({ at: audio.now + o, dur: 0.06, gain: 0.035, freq: 5200, q: 0.8 }); },
  step() { for (const o of [0, 0.26, 0.52]) audio.noise({ at: audio.now + o, dur: 0.09, gain: 0.13, band: 'lowpass', freq: 420, q: 0.7, send: 0.35 }); },
  open() { audio.noise({ dur: 2, gain: 0.16, band: 'lowpass', freq: 130, slideTo: 60, send: 0.5 }); audio.tone({ freq: 196, slideTo: 131, type: 'sawtooth', cutoff: 480, dur: 1.5, gain: 0.03, send: 0.7 }); audio.tone({ freq: 55, slideTo: 38, dur: 1.4, gain: 0.25 }); for (const [i, f] of [392, 494, 587].entries()) audio.tone({ freq: f, at: audio.now + 0.75 + i * 0.09, dur: 1.1, gain: 0.045, send: 0.8 }); },
  hold() { audio.tone({ freq: 70, slideTo: 34, dur: 0.7, gain: 0.4, send: 0.6 }); for (const [i, f] of [262, 330, 392, 523].entries()) audio.tone({ freq: f, at: audio.now + 0.3 + i * 0.11, dur: 1.6, gain: 0.06, type: 'triangle', cutoff: 2200, send: 0.9 }); },
  stamp() { audio.tone({ freq: 150, slideTo: 60, dur: 0.1, gain: 0.25 }); audio.noise({ dur: 0.06, gain: 0.16, freq: 800 }); }
};
audio.bindMute($('#mute'));

/* ---------- 장면 (WebGL이 없으면 평면 그림) ---------- */
const hole = () => { const r = $('#hole').getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: Math.max(60, r.height) }; };
let scene = makeScene($('#scene'), hole);
if (!scene) scene = flatScene();
scene.onBolt = (i, on) => snd.bolt(on, i);
scene.onTick = (v) => snd.tick(v);
function flatScene() {
  const NS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(NS, 'svg'); svg.id = 'flat'; svg.setAttribute('viewBox', '-3 -3 6 6'); document.body.insertBefore(svg, document.body.firstChild);
  const st = { aim: {}, seen: 0, spin: 0, dial: 0, open: 0, openTo: 0, thiefTo: 0, dayTo: 0, sagTo: 0, wheelTo: 0 }, bolts = Array.from({ length: 10 }, () => ({ on: 0, x: 0 })); let hit = () => {};
  svg.innerHTML = `<circle r="2.8" fill="#56676a"/><circle r="2.1" fill="#ffdc9a"/><g id="fd"><circle r="2.1" fill="#b9c4c4"/><circle r="1.05" fill="#6d7a7a" stroke="#c99a46" stroke-width=".08"/>${bolts.map((_, i) => `<g transform="rotate(${-90 + (i + 0.5) * 36})"><rect class="fb" x="1.1" y="-.13" width=".95" height=".26" rx=".05" fill="#eef4f4"/></g>`).join('')}</g><g id="fk"><circle r=".5" fill="#121514"/><path d="M0-.45V-.1" stroke="#f4efdc" stroke-width=".05"/></g>`;
  const rods = [...svg.querySelectorAll('.fb')], place = () => { const b = hole(), s = Math.min(b.w, b.h); svg.style.cssText = `width:${s}px;height:${s}px;left:${b.x + (b.w - s) / 2}px;top:${b.y + (b.h - s) / 2}px`; }; place(); addEventListener('resize', place);
  return { st, bolts, place, at: () => ({ x: 9, y: 9 }), aim() {}, jolt() {}, boltAt: () => -1, spray() {}, freeMoths() {}, setBolts(k) { bolts.forEach((b, i) => { b.on = i < k ? 1 : 0; }); }, get settled() { return bolts.every((b) => b.x === b.on); }, set onBolt(f) { hit = f; }, set onTick(f) { /* 소리 없음 */ },
    update(dt) { st.dial += st.spin * dt; st.open = st.openTo; svg.querySelector('#fk').setAttribute('transform', `rotate(${st.dial * 57.3})`); svg.querySelector('#fd').style.opacity = svg.querySelector('#fk').style.opacity = 1 - st.open * 0.85; bolts.forEach((b, i) => { if (b.x !== b.on) { b.x = b.on; rods[i].setAttribute('x', b.x ? 1.5 : 1.1); hit(i, b.on); } }); } };
}

/* ---------- 수첩 ---------- */
const sizeT = (s) => { vT.classList.toggle('is-s', s.length > 7); vT.classList.toggle('is-xs', s.length > 12); };
const verdict = (k, t, g) => { vK.textContent = k; vT.textContent = t; sizeT(t); vG.textContent = g; };
const sc = () => scenarios({ gpus, fast })[scen];
const STEP = (m) => (m.pattern === 'dictionary' ? (m.dict === 'common' ? 0 : 1) : m.pattern === 'phrase' ? 1 : m.pattern === 'brute' ? 3 : 2);
const foundText = (k) => { const g = est.sequence.filter((m) => STEP(m) === k), n = g.reduce((a, m) => a + [...m.token].length, 0); return visible && g.length === 1 && n <= 12 ? g[0].token : `${n}글자`; };
function paintScen() {
  scenSel.innerHTML = scenarios({ gpus, fast }).map((s, i) => `<option value="${i}"${i === scen ? ' selected' : ''}>${['로그인 창 · 시도 제한', '로그인 창 · 제한 없음', '유출 목록 · bcrypt', `유출 목록 · ${BENCH[fast].label}`][i]}</option>`).join('');
}
const clearSteps = () => { items.forEach((li) => { li.className = ''; li.lastChild.textContent = ''; }); stamp.hidden = true; $$('.tags .is-next').forEach((b) => b.classList.remove('is-next')); };
const pulse = (el) => { el.classList.remove('is-pop'); void el.offsetWidth; el.classList.add('is-pop'); };
function paintIdle() {
  const k = boltsOf(est); clearSteps();
  if (!est) verdict('손전등만 비추고 있어요', '빗장 0개', '빗장 하나마다 100배 더 넣어 봐야 해요.');
  else verdict('글자를 쓸 때마다 잠겨요', `빗장 ${k}개`, k >= 10 ? '모두 걸렸어요. 도둑을 불러 보세요.' : k ? '도둑을 불러 얼마나 버티는지 보세요.' : '아직 하나도 걸리지 않았어요.');
  go.textContent = '도둑 부르기';
}
function paintDone() {
  const s = sc(), secs = est.guesses / s.rate, open = secs < YEAR, b = bandOf(est.log10);
  const d = fmtDuration(secs), eg = demo ? `예시 ${demo}, ` : ''; verdict(eg + (open ? '열렸어요. 걸린 시간은' : demo ? '도둑이 포기했어요' : '도둑이 포기했어요. 다 넣어 보려면'), d.startsWith('1초도') ? '1초도 안 돼요' : d.startsWith('우주') ? '우주 나이보다 길어요' : d, `추측 ${guessText(est.guesses)} · ${s.rateText.replace(/(\d|만|억|조)회/, '$1 회')}`);
  stamp.textContent = b.label; stamp.style.setProperty('--c', bandInk(est.log10)); stamp.hidden = false; pulse(vT); if (demo) return open; go.textContent = '다시 부르기';
  sr.textContent = `${b.label}. ${open ? '금고가 열렸어요' : '금고가 버텼어요'}. 추정 추측 횟수 ${guessText(est.guesses)}, ${fmtDuration(secs)}.`;
  return open;
}

/* ---------- 도둑의 시도: 흔한 비밀번호 → 사전 → 습관 → 전수 ---------- */
function startRun() {
  if (!est) return; clearSteps(); phase = 'run'; ledgerReady = false; if (!demo) { audio.ensure(); input.blur(); go.textContent = '바로 결과 보기'; }
  const used = [0, 1, 2, 3].map((k) => est.sequence.some((m) => STEP(m) === k)), last = used.lastIndexOf(true), rate = sc().rate, secs = est.guesses / rate, calm = reduced();
  const list = []; let t = calm ? 0.1 : 0.95; for (let k = 0; k <= last; k++) { const d = calm ? 0.15 : used[k] ? (k === 3 ? 2.1 : 1.15) : 0.5; list.push({ k, a: t, b: t + d, hit: used[k], on: 0 }); t += d; }
  run = { t: 0, list, end: t + (calm ? 0 : 0.35), begin: list[0].a, stop: t, open: secs < YEAR, rate, k0: boltsOf(est), reach: Math.log10(rate * YEAR), dir: 1, sh: -1, beat: -1, up: 0, days: 0 };
  Object.assign(scene.st, REST, { thiefTo: 1, zoomTo: 1 }); scene.setBolts(run.k0); snd.step();
  verdict(demo ? `예시 ${demo}` : '도둑이 들어왔어요', '…', sc().name);
}
function tickRun(dt) {
  const r = run; r.t += dt; const p = clamp((r.t - r.begin) / (r.stop - r.begin)), g = est.log10 * p;
  for (const s of r.list) {
    if (r.t >= s.a && !s.on) { s.on = 1; items[s.k].className = 'is-now'; items[s.k].lastChild.textContent = '돌리는 중'; r.dir *= -1; r.up = s.k * 2; if (s.k) snd.scratch(); }
    if (r.t >= s.b && s.on === 1) { s.on = 2; items[s.k].className = s.hit ? 'is-hit' : 'is-no'; items[s.k].lastChild.textContent = s.hit ? foundText(s.k) : '없음'; if (s.hit) { snd.found(); r.dir *= -1; scene.st.kick = 0.35; scene.spray(14, 0.1, 0.1, 0.9, { v: 1.7, life: 0.4 }); } }
  }
  const cur = r.list.find((s) => r.t < s.b); scene.st.spin = r.t > r.begin && cur ? r.dir * (cur.k === 3 ? 15 : 8.5) * (0.65 + 0.35 * Math.sin(r.t * 9)) : 0;
  if (r.t > r.begin && r.t < r.stop && (r.t * 14 | 0) !== r.sh) { r.sh = r.t * 14 | 0; const G = 10 ** g; vK.textContent = demo ? `예시 ${demo}, 넣어 본 횟수` : '넣어 본 횟수'; r.days = G / r.rate; vT.textContent = guessText(G); sizeT(vT.textContent); vG.textContent = `지난 시간 ${fmtDuration(G / r.rate).replace('1초도 안 걸려요', '1초 미만').replace(/\(.*\)보다 김/, '보다 김')}`; }
  { const n = Math.floor(r.t / 0.13); if (n !== r.beat && r.t > r.begin - 0.3 && r.t < r.stop) { r.beat = n; snd.sneak(n, r.up); } }
  /* 도둑이 1년 안에 넣어 볼 수 있는 만큼만 빗장이 풀린다 */
  const undone = Math.floor(Math.min(g, r.reach) / 2 + 1e-6); scene.setBolts(clamp(r.k0 - undone, r.open ? 0 : 1, 10));
  if (r.t >= r.end) finish();
}
function finish() {
  const r = run; run = null; phase = 'done'; scene.st.spin = 0;
  items.forEach((li, k) => { const s = r.list.find((x) => x.k === k); li.className = s ? (s.hit ? 'is-hit' : 'is-no') : ''; li.lastChild.textContent = s ? (s.hit ? foundText(k) : '없음') : ''; });
  outcome(paintDone()); if (!demo) nudge(); setTimeout(() => { if (phase === 'done') snd.stamp(); }, 40); fillWhy();
}
const REST = { thiefTo: 0, sagTo: 0, dayTo: 0, openTo: 0, spin: 0, sideTo: 0, turnTo: 0, armsTo: 0, hopTo: 0, peekTo: 0, mouth: 0, zoomTo: 0, alarm: 0, chase: 0, beard: 0 };
let cues = [];
const hush = () => { cues.forEach(clearTimeout); cues = []; }, cue = (s, f) => cues.push(setTimeout(() => { if (phase === 'done') f(); }, s * 1000));
/* 열리면: 바퀴가 풀리고 문이 젖혀지며 금빛이 쏟아진다. 도둑은 춤추다가 텅 빈 속을 보고 어깨를 떨군다.
   버티면: 빗장이 차례로 철컥 걸리고 경보등이 돈다. 도둑은 그동안 자란 수염을 휘날리며 달아난다. */
function outcome(open) {
  hush(); const st = scene.st, calm = reduced();
  if (open) {
    scene.setBolts(0); Object.assign(st, REST, { dayTo: 0.12, thiefTo: 1, sideTo: 1, wheelTo: 5.2, zoomTo: 0.25 });
    if (calm) { st.openTo = 1; snd.open(); return; }
    cue(0.42, () => { st.openTo = 1; st.flash = 1; st.kick = 0.5; st.turnTo = 1; st.armsTo = 1; st.hopTo = 1; snd.open(); snd.gold(); haptic(40); scene.spray(90, 0, 0, -0.4, { v: 3.4, out: 1.5, g: 0.9, life: 1.9, r: 1.7, c: [1, 0.76, 0.32] }); });
    cue(1.05, () => { scene.freeMoths(); snd.moths(); });
    cue(2.5, () => { st.armsTo = 0; st.hopTo = 0; st.turnTo = 0; st.sagTo = 1; st.zoomTo = 0; snd.empty(); });
    cue(4.1, () => { st.thiefTo = 0; });
  } else {
    const k = boltsOf(est), back = Math.max(0, k - scene.bolts.filter((b) => b.on).length); Object.assign(st, REST, { thiefTo: 1, turnTo: 1, mouth: 1, zoomTo: 0.15, beard: clamp(Math.log10(Math.max(1, Math.min(est.guesses / sc().rate, YEAR) / 86400)) / Math.log10(365)) });
    scene.setBolts(k, calm ? 0 : 0.075); snd.hold(); haptic(30);
    if (calm) { st.thiefTo = 0; st.dayTo = 1; return; }
    scene.bolts.forEach((b, i) => { if (i < k - back) scene.jolt(i, 0.05 + (back + i) * 0.055); });
    st.alarm = 2.7; st.chase = 3; st.shake = 0.03; st.kick = 0.4; snd.startle(); snd.bell();
    cue(0.12, () => { st.hopTo = 1; }); cue(1.1, () => { st.hopTo = 0; st.armsTo = 1; }); cue(1.9, () => { st.thiefTo = 0; st.turnTo = 0.55; st.zoomTo = 0; snd.flee(); }); cue(2.3, () => { st.dayTo = 1; });
  }
}

/* ---------- 열자마자: 손대기 전까지 예시로 보여 준다 ---------- */
/* 다음에 해 볼 이름표가 살짝 흔들린다 */
function nudge() {
  const eg = $$('[data-example]'), i = eg.findIndex((b) => b.dataset.example === input.value), next = i < 0 ? $('#open-smith') : eg[i + 1] || $('#open-smith'); next.classList.add('is-next');
  const s = next.parentNode; if (s.scrollWidth > s.clientWidth) s.scrollTo({ left: next.offsetLeft - s.offsetLeft - 60, behavior: reduced() ? 'auto' : 'smooth' });
}
let demo = '', turnNo = 0, wait = 0.5; const SHOW = ['qwer1234', 'xK9#mQ2$vL7!', 'sarang950315'];
function tickDemo(dt) {
  if (!playing || phase === 'run' || input.value || $('dialog[open]')) return; if ((wait -= dt) > 0) return;
  if (phase === 'done') { demo = ''; wait = 1.3; hush(); est = null; phase = 'idle'; Object.assign(scene.st, REST); scene.setBolts(0); paintIdle(); return; }
  demo = SHOW[turnNo++ % SHOW.length]; est = estimate(demo); wait = 6.4; startRun();
}
let playing = true;
const endDemo = () => { playing = false; demo = ''; input.placeholder = '비슷한 모양으로 써 보세요'; };

/* ---------- 손대지 않는 동안 도둑이 문 옆에서 엿본다. 건드리면 놀라 숨는다 ---------- */
let peekIn = 3;
function tickPeek(dt) {
  if (phase !== 'idle' || playing || reduced()) { peekIn = 2.5; return; }
  if ((peekIn -= dt) > 0) return; const st = scene.st; st.peekTo = st.peekTo ? 0 : 1; st.mouth = 0; peekIn = st.peekTo ? 3.5 : 4 + Math.random() * 3;
}
function boo() { const st = scene.st; if (st.peek < 0.3) return false; st.mouth = 1; st.peekTo = 0; peekIn = 4; snd.startle(); snd.flee(); return true; }

/* ---------- 입력 ---------- */
let ledgerReady = false, typed = 0;
function onType() {
  hush(); run = null; phase = 'idle'; ledgerReady = false; const v = input.value, was = boltsOf(est), n = v.length; if (v) endDemo(); demo = ''; est = v ? estimate(v) : null; const k = boltsOf(est), peek = scene.st.peekTo;
  clearBtn.disabled = go.disabled = !v; Object.assign(scene.st, REST, { peekTo: peek }); scene.setBolts(k, 0.05); paintIdle();
  if (n !== typed && v) { snd.key(n); scene.st.dial += n > typed ? 0.26 : -0.26; scene.st.kick = 0.06; } typed = n;
  if (k > was) { pulse(vT); if (k === 10) { scene.st.chase = 2.4; snd.full(); } }
}
function setVisible(v) {
  visible = v; input.type = v ? 'text' : 'password'; toggle.setAttribute('aria-pressed', String(v)); toggle.textContent = v ? '숨기기' : '보기'; toggle.setAttribute('aria-label', v ? '비밀번호 숨기기' : '비밀번호 보기'); ledgerReady = false;
  if (phase === 'done') items.forEach((li, k) => { if (li.className === 'is-hit') li.lastChild.textContent = foundText(k); });
}
function use(text) { audio.ensure(); endDemo(); input.value = text; typed = text.length; autoShown = true; setVisible(true); onType(); startRun(); }
input.addEventListener('focus', () => { if (playing && !input.value) { endDemo(); onType(); } });
input.addEventListener('input', () => { audio.ensure(); if (autoShown) { autoShown = false; setVisible(false); } onType(); }); // 예시로 보이게 된 칸은 직접 쓰기 시작하면 다시 가린다
toggle.addEventListener('click', () => { autoShown = false; setVisible(!visible); });
clearBtn.addEventListener('click', () => { input.value = ''; onType(); input.focus(); });
$('#form').addEventListener('submit', (e) => { e.preventDefault(); if (!est) return; if (phase === 'run') finish(); else startRun(); });
$$('[data-example]').forEach((b) => b.addEventListener('click', () => use(b.dataset.example)));
const rescen = () => { paintScen(); if (phase === 'run') startRun(); else if (phase === 'done') outcome(paintDone()); if (est) fillWhy(); paintPhraseTimes(); };
scenSel.addEventListener('change', () => { scen = +scenSel.value; rescen(); });

/* 손전등과 다이얼 */
let grab = null; const cv = $('#scene');
window.addEventListener('pointermove', (e) => {
  const p = scene.at(e.clientX, e.clientY); scene.aim({ x: clamp(p.x, -5, 5), y: clamp(p.y, -4, 4) });
  if (grab) { const a = Math.atan2(p.y, p.x); let d = a - grab.a; if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; grab.a = a; if (grab.wheel) { const t = performance.now(), dt = Math.max(0.008, (t - grab.t) / 1000); grab.t = t; scene.st.free += d; scene.st.freeV = clamp(d / dt, -16, 16) * 0.5 + scene.st.freeV * 0.5; if (Math.abs(grab.n = (grab.n || 0) + d) > 0.32) { grab.n = 0; snd.tick(d * 40); } } else scene.st.dial += d; }
  else if (e.target === cv) cv.style.cursor = Math.hypot(p.x, p.y) < 1.12 && phase !== 'run' ? 'grab' : 'crosshair';
}, { passive: true });
cv.addEventListener('pointerdown', (e) => { audio.ensure(); const p = scene.at(e.clientX, e.clientY); scene.aim(p); const r = Math.hypot(p.x, p.y), i = scene.boltAt(p); if (boo()) return;
  if (r < 0.62 && phase !== 'run') { grab = { a: Math.atan2(p.y, p.x) }; cv.setPointerCapture(e.pointerId); scene.st.dial += 0.13; scene.st.kick = 0.08; audio.tone({ freq: 880, dur: 0.09, gain: 0.03, send: 0.4 }); }
  else if (r < 1.12 && scene.st.open < 0.1) { grab = { a: Math.atan2(p.y, p.x), wheel: 1, t: performance.now() }; cv.setPointerCapture(e.pointerId); scene.st.freeV += 5; snd.thud(p.x / 4); }
  else if (i >= 0 && scene.st.open < 0.05) { scene.jolt(i); scene.st.kick = 0.06; }
  else { snd.thud(clamp(p.x / 4, -0.7, 0.7)); scene.spray(12, p.x, p.y, 0.3, { v: 1.3, g: 2, life: 0.7, c: [0.75, 0.85, 0.7] }); scene.st.shake = Math.max(scene.st.shake, 0.012); }
  sweep = i;
});
let sweep = -1; // 문지르면 지나간 빗장이 차례로 울린다
cv.addEventListener('pointermove', (e) => { if (!e.buttons || grab) return; const p = scene.at(e.clientX, e.clientY), i = scene.boltAt(p); if (i !== sweep && i >= 0 && scene.st.open < 0.05) { audio.ensure(); scene.jolt(i); } sweep = i; });
for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) cv.addEventListener(t, () => { grab = null; });

/* ---------- 장부: 자세한 설명 ---------- */
const COLOR = { dictionary: '#b8432f', phrase: '#1f7a68', spatial: '#c06a17', sequence: '#a8820a', repeat: '#a8820a', date: '#7a56a8', year: '#7a56a8', phone: '#9a4a9a', brute: '#3b6699' };
function fillWhy() {
  $('#why-result').hidden = !est; if (!est) return; const b = bandOf(est.log10);
  $('#band').textContent = b.label; $('#band').style.setProperty('--c', bandInk(est.log10)); $('#band-text').textContent = b.text;
  $('#guesses').textContent = guessText(est.guesses); $('#guesses-exp').textContent = `≈ 10^${est.log10.toFixed(1)} · 2^${(est.log10 / Math.log10(2)).toFixed(0)}`;
  const notes = []; if (est.hangul) notes.push('한글로 입력됐어요. 대부분의 사이트는 한글 비밀번호를 받지 않으니, 영문 모드에서 같은 자리를 눌렀을 때의 글자로 분석했어요.'); if (est.truncated) notes.push(`길어서 ${ANALYZE_MAX}글자씩 나눠 분석했어요. 나눈 경계에 걸친 패턴은 놓칠 수 있어요.`);
  $('#notes').innerHTML = notes.map((t) => `<p>${esc(t)}</p>`).join('');
  $('#scen-list').innerHTML = scenarios({ gpus, fast }).map((s) => { const x = est.guesses / s.rate; return `<li class="${x < YEAR ? 'bad' : x < 1000 * YEAR ? 'mid' : 'good'}"><div><span>${s.name}</span><strong>${fmtDuration(x)}</strong></div><p>${s.rateText} · ${s.note}</p></li>`; }).join('');
  $('#parts').innerHTML = est.sequence.map((m) => { const d = describe(m), ko = m.pattern === 'dictionary' && m.dict === 'korean' && visible ? `<span>= ${esc(m.word)}</span>` : ''; return `<li style="--c:${COLOR[m.pattern]}"><div><code>${show(m.token)}</code>${ko}<em>${guessText(m.guesses)}</em></div><b>${esc(d.title)}</b><p>${esc(visible ? d.text : d.text.replace(/'[^']*'/g, "'••'").replace(/\d{1,4}(?=년|월|일)/g, '••'))}</p></li>`; }).join('');
  $('#parts-math').textContent = est.sequence.length > 1 ? `조각 ${est.sequence.length}개: 각 조각의 추측 횟수를 곱하고, 조각을 어떤 순서로 붙였는지(${est.sequence.length}!)와 조각 수 자체를 맞히는 비용을 더했어요.` : '조각 하나로 읽혀요. 그 조각의 추측 횟수가 곧 전체예요.';
  $('#tips').innerHTML = tipsFor(est, est.keys).map((t) => `<li>${esc(t)}</li>`).join(''); ledgerReady = true;
}
$('#open-why').addEventListener('click', () => { if (phase === 'run') finish(); if (!ledgerReady) fillWhy(); $('#why').showModal(); $('#why').scrollTop = 0; });
$('#open-smith').addEventListener('click', () => { $('#smith').showModal(); });
$$('dialog').forEach((d) => { d.addEventListener('click', (e) => { if (e.target === d || e.target.closest('[data-close]')) d.close(); }); });
$$('[data-gpus]').forEach((b, i, all) => { b.tabIndex = i ? -1 : 0; const pick = (x) => { gpus = +x.dataset.gpus; all.forEach((y) => { y.setAttribute('aria-checked', String(y === x)); y.tabIndex = y === x ? 0 : -1; }); rescen(); }; b.addEventListener('click', () => pick(b)); b.addEventListener('keydown', (e) => { const s = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (s) { e.preventDefault(); const x = all[(i + s + all.length) % all.length]; x.focus(); pick(x); } }); });
$('#fast-hash').addEventListener('change', (e) => { fast = e.target.value; rescen(); });

/* ---------- 열쇠공: 낱말 열쇠 ---------- */
let words = 6, phrase = null;
function paintPhraseTimes() { if (phrase) $('#pp-times').innerHTML = `<li><span>유출 후 · bcrypt</span><strong>${fmtDuration(phrase.space / (BCRYPT10 * gpus))}</strong></li><li><span>유출 후 · ${BENCH[fast].label}</span><strong>${fmtDuration(phrase.space / (BENCH[fast].rate * gpus))}</strong></li>`; }
function newPhrase() {
  phrase = makePassphrase(words, (buf) => window.crypto.getRandomValues(buf));
  $('#pp-words').innerHTML = phrase.words.map((w) => `<span><b>${esc(w.word)}</b><small>${esc(w.keys)}</small></span>`).join(''); $('#pp-keys').textContent = phrase.keys;
  $('#pp-bits').textContent = `${fmtInt(PHRASE_WORDS.length)}^${words} = 약 ${fmtBig(phrase.space)} 가지 ≈ ${phrase.bits.toFixed(1)}비트`; paintPhraseTimes();
}
$('#pp-count').addEventListener('input', (e) => { words = +e.target.value; $('#pp-count-out').textContent = `${words}개`; newPhrase(); });
$('#pp-new').addEventListener('click', () => { audio.ensure(); for (let i = 0; i < 4; i++) audio.tone({ freq: 2100 + Math.random() * 1700, at: audio.now + i * 0.05, dur: 0.12, gain: 0.03, send: 0.3 }); newPhrase(); });
$('#pp-copy').addEventListener('click', async () => { const ok = await window.WonderLab?.copyText(phrase.keys); $('#pp-copy').textContent = ok ? '복사했어요' : '복사하지 못했어요'; setTimeout(() => { $('#pp-copy').textContent = '복사'; }, 1800); });
$('#pp-test').addEventListener('click', () => { $('#smith').close(); use(phrase.keys); });
$('#pp-size').textContent = fmtInt(PHRASE_WORDS.length);

/* 공유: 비밀번호도 결과도 넣지 않는다 */
$('#btn-share').addEventListener('click', () => { $('#why').close(); window.WonderLab?.share({ title: '비밀번호, 얼마나 버틸까?', text: '내 비밀번호가 해킹에 얼마나 버티는지 확인해 보세요. 입력한 값은 브라우저 밖으로 나가지 않아요.' }); });
$('#bench-md5').textContent = `${(BENCH.md5.rate / 1e9).toFixed(1)} GH/s`; $('#bench-sha1').textContent = `${(BENCH.sha1.rate / 1e9).toFixed(1)} GH/s`; $('#bench-ntlm').textContent = `${(BENCH.ntlm.rate / 1e9).toFixed(1)} GH/s`;
$('#bench-bcrypt').textContent = `${(BENCH.bcrypt5 / 1e3).toFixed(1)} kH/s`; $('#bench-bcrypt10').textContent = `약 ${fmtInt(BCRYPT10)} H/s`;

/* ---------- 휴대폰 자판이 올라오면 남은 높이에 맞춘다 ---------- */
const vv = window.visualViewport; let full = innerHeight;
function fit() { if (!vv) return; if (vv.height > full || Math.abs(innerWidth - fit.w) > 40) full = vv.height; fit.w = innerWidth; const kb = document.activeElement === input && vv.height < Math.min(full, 900) * 0.76 && matchMedia('(pointer: coarse)').matches; document.body.classList.toggle('kb', kb); document.documentElement.style.setProperty('--vh', kb ? `${vv.height}px` : '100dvh'); if (kb) scrollTo(0, 0); scene.place(); }
vv?.addEventListener('resize', fit); input.addEventListener('blur', () => setTimeout(fit, 60)); input.addEventListener('focus', () => setTimeout(fit, 300)); new ResizeObserver(() => scene.place()).observe($('#hole'));

paintScen(); newPhrase(); onType(); // 뒤로 가기로 값이 남아 있어도 계산이 맞게
if (input.value) { input.value = ''; onType(); }
if (reduced()) endDemo();
loop({ render(_, dt) { if (run) tickRun(dt); tickDemo(dt); tickPeek(dt); scene.update(dt); } });
/* 점검용. 입력한 글자는 넣지 않는다 */
window.__lab = { get s() { return { phase, bolts: scene.bolts.filter((b) => b.x === 1).length, open: scene.st.open, settled: scene.settled, time: vT.textContent, steps: items.map((l) => l.className), demo: !!demo, playing, peek: scene.st.peek }; } };
