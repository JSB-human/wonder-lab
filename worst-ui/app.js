import { $, $$, clamp, audio, fitCanvas, haptic, loop, reduced } from '../lib/kit.js';
import { ink, wipe, quake, crack, gag, collapse, deliver, count } from './mess.js';

/* 지옥의 회원가입. 입력한 글자는 화면 안에만 머물고, 기록(시간·등급)만 이 브라우저에 남는다. */
const rand = (a, b) => a + Math.random() * (b - a), randi = (a, b) => Math.floor(rand(a, b + 1));
const shuffle = (arr) => { const a = [...arr]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const replay = (el, cls) => { el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); };

/* ---------- 소리: 싸구려 스피커에서 나는 삑삑 소리 ---------- */
const beep = (f, dur = 0.08, gain = 0.045, at = 0, type = 'square') => audio.tone({ freq: f, type, dur, gain, at: audio.now + at, cutoff: 3200 });
const snd = {
  click() { audio.noise({ dur: 0.018, gain: 0.09, freq: 2600 }); }, tick(k = 0) { audio.noise({ dur: 0.012, gain: 0.035, freq: 1700 + k * 500, q: 2 }); },
  good() { [660, 880].forEach((f, i) => beep(f, 0.09, 0.045, i * 0.07)); }, bad() { beep(155, 0.2, 0.09, 0, 'sawtooth'); beep(147, 0.2, 0.07, 0, 'sawtooth'); haptic(30); },
  pop() { beep(1050, 0.05, 0.035); beep(700, 0.06, 0.03, 0.045); }, clear() { [523, 659, 784, 1047].forEach((f, i) => beep(f, 0.13, 0.05, i * 0.085)); audio.noise({ dur: 0.5, gain: 0.03, freq: 6000, at: audio.now + 0.3 }); },
  modem() { beep(440, 0.16, 0.03); beep(480, 0.16, 0.03, 0.2); [1200, 2100, 1650, 2250].forEach((f, i) => beep(f, 0.09, 0.025, 0.42 + i * 0.1)); audio.noise({ dur: 0.38, gain: 0.045, freq: 1900, q: 0.8, at: audio.now + 0.85 }); },
  thunk() { audio.tone({ freq: 125, slideTo: 48, dur: 0.16, gain: 0.35 }); audio.noise({ dur: 0.07, gain: 0.18, freq: 750 }); haptic(20); }, boing() { audio.tone({ freq: 240, slideTo: 620, dur: 0.13, gain: 0.09, type: 'triangle' }); },
  ring() { for (let k = 0; k < 2; k++) for (let i = 0; i < 9; i++) beep(i % 2 ? 1250 : 1010, 0.03, 0.04, k * 0.55 + i * 0.04); }, coins() { for (let i = 0; i < 9; i++) audio.tone({ freq: 1500 + Math.random() * 1700, dur: 0.12, gain: 0.04, at: audio.now + i * 0.06 }); }
};
audio.bindMute($('#mute'));

/* ---------- 상태, 계기판, 도우미 ---------- */
const NAMES = ['슬롯 인증번호', '슬라이더 전화번호', '비밀번호', '시소 볼륨', '로봇 확인', '이중부정 약관', '생년월일', '도망가는 버튼'], N = NAMES.length;
const panels = $$('.stage'), pills = $$('[data-pill]'), intro = $('#intro-panel'), cert = $('#victory-panel'), page = $('#page'), helper = $('#helper');
let started = false, finished = false, frozen = false, startTime = 0, current = -1, rage = 0, enteredAt = 0;
const stageRage = Array(N).fill(0), splits = Array(N).fill(0), completed = new Set(), onEnter = {};
function formatTime(ms) { const s = ms / 1000; return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(Math.floor(s % 60)).padStart(2, '0')}.${Math.floor((ms % 1000) / 100)}`; }
const announce = (msg) => { $('#sr-status').textContent = ''; requestAnimationFrame(() => { $('#sr-status').textContent = msg; }); };
let moodTimer = 0, saidAt = 0;
const mid = (el) => { const r = el.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };
/* 꾹이 말소리: 글자 수만큼 웅얼거린다 */
function babble(n, mood) { if (!audio.ctx || audio.now - saidAt < 1.1) return; saidAt = audio.now; for (let i = 0; i < Math.min(6, 2 + n / 8); i++) audio.tone({ freq: (mood === 'bad' ? 170 : mood === 'ok' ? 290 : 220) * rand(0.84, 1.22), slideTo: 180, type: 'sawtooth', dur: 0.075, gain: 0.032, cutoff: 900, at: audio.now + 0.16 + i * 0.085 }); }
function say(text, mood = '') { babble(text.length, mood); $('#say').textContent = text; helper.classList.remove('is-ok', 'is-bad'); if (mood) helper.classList.add(`is-${mood}`); replay(helper, 'is-hop'); clearTimeout(moodTimer); if (mood === 'bad') moodTimer = setTimeout(() => helper.classList.remove('is-bad'), 1600); }
const needle = () => { $('#needle').style.transform = `rotate(${-84 + 168 * (1 - Math.exp(-rage / 13))}deg)`; };
let lastXY = [innerWidth / 2, innerHeight / 2]; const CRACKS = [[3, '방금 금이 갔어요. 진짜 화면은 멀쩡합니다.'], [7, '금이 하나 더 갔어요. 환불은 안 됩니다.'], [12, '보호 필름이 보호를 포기했어요.'], [20, '이제 필름이 아니라 모자이크예요.']];
function addRage(n = 1) {
  if (!started || finished || frozen) return; rage += n; if (current >= 0) stageRage[current] += n; $('#hud-rage').textContent = rage; needle(); snd.bad(); quake(0.8); document.body.style.setProperty('--heat', clamp(rage / 16).toFixed(2)); helper.classList.toggle('is-hot', rage >= 7);
  const c = CRACKS.find(([k]) => k === rage); if (c) setTimeout(() => { crack(clamp(lastXY[0], 60, innerWidth - 60), clamp(lastXY[1], 90, innerHeight - 90), 0.9 + rage / 18); setTimeout(gag, 420, '화면 보호 필름', c[1], 0.15, 2600); }, 240);
}

function goTo(idx) {
  wipe();
  const now = performance.now(); if (current >= 0 && current < N) splits[current] = now - enteredAt; current = idx; enteredAt = now; document.body.classList.remove('at-intro');
  intro.hidden = true; cert.hidden = true; panels.forEach((p, i) => { p.hidden = i !== idx; });
  pills.forEach((p, i) => { p.classList.toggle('is-active', i === idx); p.classList.toggle('is-done', completed.has(i)); if (i === idx) p.setAttribute('aria-current', 'step'); else p.removeAttribute('aria-current'); });
  $('#hud-stage').textContent = `${idx + 1}/${N}`; page.scrollTop = 0; $('h2', panels[idx]).focus({ preventScroll: true }); announce(`${idx + 1}단계: ${NAMES[idx]}`);
  say(['숫자가 어긋나면 다시를 눌러 또 돌리세요.', '더하기와 빼기 버튼은 꾹 누르면 점점 빨라져요.', '규칙 하나부터 가볍게 시작해 볼까요?', '살짝 기울였다가 수평으로 돌리는 게 요령이에요.', '천천히 읽으세요. 문제는 생각보다 정직해요.', '먼저 약관을 맨 아래까지 내리세요.', '하루씩 누르면 한참 걸려요. 휙 끌어 보세요.', '가까이 가면 도망가요. 몇 번 도망가면 지쳐서 멈춰요.'][idx]);
  onEnter[idx]?.(); snd.pop();
}
/** 단계 통과: 잠깐 숨 돌리고 다음으로 */
function complete(idx, msg) {
  if (completed.has(idx) || current !== idx) return; completed.add(idx); pills[idx].classList.add('is-done'); say(msg, 'ok'); snd.clear(); panels[idx].inert = true; const last = idx === N - 1;
  replay(pills[idx], 'is-stamp'); if (last && !reduced()) { frozen = true; const end = performance.now() + 700; $('#hud-time').textContent = formatTime(end - startTime); setTimeout(say, 900, '어어, 누리집이 버튼 하나로 버티고 있었나 봐요.', 'bad'); setTimeout(collapse, 330, () => victory(end)); return; }
  if (!last) setTimeout(() => { $('#busy p').textContent = BUSY[idx]; $('#busy').hidden = false; }, idx === 6 ? 700 : 480);
  setTimeout(() => { $('#busy').hidden = true; if (last) victory(performance.now()); else goTo(idx + 1); }, last ? 700 : 1150);
}
const BUSY = ['처리하는 중입니다', '처리한 것을 다시 처리하는 중입니다', '비밀번호를 잊는 중입니다', '이웃집에 사과하는 중입니다', '로봇에게 확인받는 중입니다', '약관을 새로 쓰는 중입니다', '생일을 까먹는 중입니다'];
/** 톡 누르면 1, 꾹 누르면 반복하며 빨라진다. 키보드로 누르면 1 */
function holdRepeat(btn, fn, accel = [[1200, 1], [2600, 5], [Infinity, 25]]) {
  let timer = 0, rep = 0, t0 = 0; const stop = () => { clearTimeout(timer); clearInterval(rep); };
  btn.addEventListener('pointerdown', (e) => { if (e.button !== 0 || btn.disabled) return; stop(); btn.setPointerCapture?.(e.pointerId); t0 = performance.now(); fn(1); timer = setTimeout(() => { rep = setInterval(() => fn(accel.find(([t]) => performance.now() - t0 < t)[1]), 60); }, 380); });
  for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) btn.addEventListener(ev, stop); btn.addEventListener('click', (e) => { if (e.detail === 0) fn(1); }); btn.addEventListener('contextmenu', (e) => e.preventDefault());
}
const best0 = window.WonderLab?.load?.()['worst-ui']?.best;
if (best0?.time) $('#intro-best').textContent = `내 최고 기록 ${best0.time}, 등급 ${best0.grade}${best0.v === 2 ? '' : ' (예전 6단계 버전 기록)'}`;
$('#start-btn').addEventListener('click', () => { audio.ensure(); snd.modem(); started = true; startTime = performance.now(); goTo(0); });

/* 성가신 알림창: 닫으면 또 뜬다. 빡침은 오르지 않는다 */
{
  const ads = ['축하합니다. 1,000,000번째 방문자가 아닙니다.', '이 알림창은 닫을 수 있습니다. 다시 열릴 뿐입니다.', '오늘의 운세: 창을 하나 닫으면 창이 하나 열립니다.', '설문: 이 설문이 필요합니까? 응답해 주셔서 감사합니다.', '알림창을 알리는 알림창입니다.', '이제 정말 마지막 알림입니다. 아마도요.']; let k = 0; const ad = $('#ad');
  $('#ad-x').addEventListener('click', () => { audio.ensure(); snd.click(); ad.style.visibility = 'hidden'; setTimeout(() => { k = (k + 1) % ads.length; $('#ad-t').textContent = ads[k]; ad.style.translate = `${randi(-26, 26)}px ${randi(-16, 34)}px`; ad.style.visibility = ''; replay(ad, 'is-pop'); snd.pop(); }, 700); });
}
document.addEventListener('pointerdown', (e) => { lastXY = [e.clientX, e.clientY]; if (e.target.closest?.('button') && audio.ctx) snd.click(); }, true);
/* 버튼이 아닌 곳을 누르면 꾹이가 그 자리에 도장을 찍는다 */
{
  const WORDS = ['반려', '보류', '꾹', '재검토', '글쎄요', '내일 오세요', '담당자 없음'], LINES = ['거기는 버튼이 아니에요. 그래도 찍어 드렸어요.', '도장은 무료예요. 효력도 없어요.', '아무 데나 누르시는군요. 벌써 적응하셨네요.', '찍을수록 느려지지는 않아요. 기분 탓이에요.', '빨간 버튼은 조금 더 아래에 있어요.']; let k = 0, l = 0, drag = null, tilt = 0;
  const thud = (soft) => { audio.ensure(); audio.tone({ freq: rand(125, 165), slideTo: 55, dur: 0.12, gain: soft ? 0.16 : 0.26 }); audio.noise({ dur: 0.05, gain: 0.12, freq: rand(600, 1000) }); };
  /* 소리 장치를 처음 켤 때 화면이 늦지 않게, 첫 도장은 그림부터 보이고 소리가 따라온다 */
  const stampHere = (x, y, word, soft, big = 1) => { ink(x, y, word, big, big > 1 ? 1700 : 2300); haptic(14); quake(soft ? 0.5 : 0.9); if (audio.ctx) thud(soft); else setTimeout(thud, 40, soft); };
  const press = (face) => { if (!reduced()) face.animate([{ transform: 'none' }, { transform: 'scale(1.35, .5)', offset: 0.22 }, { transform: 'scale(.82, 1.25) translateY(-10%)', offset: 0.5 }, { transform: 'none' }], { duration: 420 }); audio.ensure(); audio.tone({ freq: 520, slideTo: 210, dur: 0.16, gain: 0.12, type: 'triangle' }); };
  document.addEventListener('pointerdown', (e) => {
    const t = e.target; if (e.button || !t.closest?.('.desk, .tray') || t.closest('button, input, label, a, canvas, .drum, .tos')) return; drag = started ? null : [e.clientX, e.clientY]; const face = t.closest('.face');
    if (face) { press(face); if (!started) say('아야. 저는 도장이지 버튼이 아니에요.', 'bad'); else replay(helper, 'is-hop'); return; }
    if (t.closest('h1') && !reduced()) { tilt++; const h = $('h1'), a = [0, 9, 24][tilt % 3]; stampHere(e.clientX, e.clientY, tilt % 3 ? '삐걱' : '고침', false); h.getAnimations().forEach((q) => q instanceof CSSAnimation || q.cancel()); if (a) h.animate([{ transform: `rotate(${a * 1.6}deg)`, transformOrigin: '0 20%', offset: 0.35 }, { transform: `rotate(${a * 0.7}deg)`, transformOrigin: '0 20%', offset: 0.65 }, { transform: `rotate(${a}deg)`, transformOrigin: '0 20%' }], { duration: 620, fill: 'forwards' }); audio.tone({ freq: 700, slideTo: 420, dur: 0.3, gain: 0.05, type: 'sawtooth', cutoff: 1300 }); say(['제목을 다시 걸었어요. 못은 하나뿐이에요.', '제목의 못이 빠졌어요. 원래 그랬어요.', '그러다 떨어지겠어요.'][tilt % 3], tilt % 3 ? 'bad' : 'ok'); return; }
    if (t.closest('.arena')) { stampHere(e.clientX, e.clientY, '헛손질', true); return; }
    stampHere(e.clientX, e.clientY, WORDS[k++ % WORDS.length], started, started ? 1 : 2); if (started) return;
    say(LINES[l++ % LINES.length]); if (!reduced()) $('.face', intro).animate([{ transform: 'none' }, { transform: 'translateY(-46%) rotate(-12deg) scale(.92, 1.12)', offset: 0.35, easing: 'ease-in' }, { transform: 'scale(1.32, .62)', offset: 0.6 }, { transform: 'scale(.94, 1.08)', offset: 0.8 }, { transform: 'none' }], { duration: 480 });
  });
  window.addEventListener('pointermove', (e) => { if (!drag || started || Math.hypot(e.clientX - drag[0], e.clientY - drag[1]) < 58) return; drag = [e.clientX, e.clientY]; stampHere(e.clientX, e.clientY, '꾹', true); }, { passive: true });
  for (const ev of ['pointerup', 'pointercancel']) window.addEventListener(ev, () => { drag = null; });
}
/* 도우미 눈은 손끝을 따라간다 */
window.addEventListener('pointermove', (e) => { const f = $('.face', started ? helper : intro).getBoundingClientRect(), a = Math.atan2(e.clientY - f.top - f.height * 0.58, e.clientX - f.left - f.width / 2); $$('.face .pu').forEach((p) => { p.style.transform = `translate(${Math.cos(a) * 3.8}px, ${Math.sin(a) * 3.8}px)`; }); }, { passive: true });

/* ========== 1. 슬롯머신 인증번호 ========== */
const frames = [];
{
  const strips = [0, 1, 2, 3].map((i) => $(`#slot-d${i} .strip`)), btns = $$('[data-slot-btn]'), boxes = $$('.slot'), bulbs = $$('.bulbs i'), target = [0, 1, 2, 3].map(() => randi(0, 9)), vals = [0, 3, 7, 1], stopped = [false, false, false, false], shown = [];
  let speed = 110, last = 0, H = 78; $('#s1-target').textContent = target.join('');
  strips.forEach((s) => { s.innerHTML = Array.from({ length: 14 }, (_, k) => `<b>${(k + 8) % 10}</b>`).join(''); });
  onEnter[0] = () => { last = performance.now(); H = strips[0].firstChild.offsetHeight || 78; };
  frames.push((dt, now) => {
    if (current !== 0) return; const spin = !completed.has(0);
    if (spin && now - last >= speed) { last = now; let any = 0; for (let i = 0; i < 4; i++) if (!stopped[i]) { vals[i] = (vals[i] + 1) % 10; any = 1; } if (any) snd.tick(); bulbs.forEach((b, i) => b.classList.toggle('on', Math.floor(now / 350) % 3 === i % 3)); }
    if (!spin) bulbs.forEach((b) => b.classList.add('on'));
    /* 숫자는 간격의 절반쯤 또렷이 서 있다가 다음 칸으로 굴러간다 */
    strips.forEach((s, i) => { const f = stopped[i] || reduced() ? 0 : clamp((clamp((now - last) / speed) - 0.55) / 0.45), y = -((vals[i] + 2 + f) * H + H / 2); if (shown[i] !== y) { shown[i] = y; s.style.transform = `translateY(${y}px)`; } });
  });
  btns.forEach((btn, i) => btn.addEventListener('click', () => {
    if (current !== 0 || completed.has(0)) return;
    if (stopped[i]) { stopped[i] = false; btn.textContent = '멈춤'; boxes[i].classList.remove('is-match', 'is-miss'); return; }
    stopped[i] = true; btn.textContent = '다시'; snd.thunk();
    if (vals[i] === target[i]) { boxes[i].classList.add('is-match'); say(`${i + 1}번째 숫자 명중!`, 'ok'); snd.good(); snd.coins(); confetti(boxes[i], 10, GOLD, 'coin'); } else { boxes[i].classList.add('is-miss'); addRage(); ink(...mid($('.reel', boxes[i])), '꽝', 1.3, 1100); confetti($('#machine'), 9, SMOKE, 'smoke'); replay($('#machine'), 'is-cough'); audio.noise({ dur: 0.35, gain: 0.12, band: 'lowpass', freq: 700, slideTo: 160 }); say(`아깝네요. ${target[i]}인데 ${vals[i]}에서 멈췄어요.`, 'bad'); }
    announce(`${i + 1}번째 자리 ${vals[i]}`); if (target.every((d, k) => stopped[k] && vals[k] === d)) { snd.coins(); confetti($('#machine'), 90, GOLD, 'coin'); quake(1.6); ink(...mid($('.slots')), '잭팟', 2); complete(0, '인증번호 완성! 슬롯 인생 승리.'); }
  }));
  $('#s1-slow').addEventListener('click', (e) => { speed = 240; addRage(); e.currentTarget.disabled = true; say('속도를 낮춰 드렸어요. 자존심은 조금 낮아졌어요.'); });
}

/* ========== 2. 슬라이더 전화번호 ========== */
{
  const tA = randi(1000, 9999), tB = randi(0, 9999), pad = (n) => String(n).padStart(4, '0'), sA = $('#s2p-a'), sB = $('#s2p-b'), now = $('#s2p-now'); let a = 0, b = 0, at = 0;
  $('#s2p-target').textContent = `010-${pad(tA)}-${pad(tB)}`; const fromB = (x) => Math.round(9999 * (x / 1000) ** 2), toB = (v) => Math.round(1000 * Math.sqrt(v / 9999));
  const render = () => { now.textContent = `010-${pad(a)}-${pad(b)}`; now.classList.toggle('is-match', a === tA && b === tB); sA.setAttribute('aria-valuetext', pad(a)); sB.setAttribute('aria-valuetext', pad(b)); };
  const blip = (v) => { if (audio.now - at > 0.045) { at = audio.now; beep(220 + v * 0.09, 0.03, 0.025); } };
  const setA = (v) => { a = clamp(v, 0, 9999); sA.value = String(9999 - a); render(); }, setB = (v) => { b = clamp(v, 0, 9999); sB.value = String(toB(b)); render(); }; setA(randi(0, 9999)); setB(fromB(randi(0, 1000)));
  sA.addEventListener('input', () => { a = 9999 - +sA.value; blip(a); render(); }); sB.addEventListener('input', () => { b = fromB(+sB.value); blip(b); render(); });
  $$('[data-phone]').forEach((btn) => { const A = btn.dataset.phone === 'a', dir = +btn.dataset.dir; holdRepeat(btn, (s) => { if (A) { setA(a + dir * s); blip(a); } else { setB(b + dir * s); blip(b); } }); });
  $('#s2p-submit').addEventListener('click', () => {
    if (current !== 1 || completed.has(1)) return; if (a === tA && b === tB) { replay($('#phone'), 'is-ring'); snd.ring(); gag('수화기', '여보세요? 아, 잘못 걸려 온 줄 알았어요.', 0.2, 1500); complete(1, '번호 확인 완료! 숫자판보다 백 배 느렸죠?'); return; }
    addRage(); replay($('#phone'), 'is-wrong'); for (let i = 0; i < 3; i++) for (const f of [480, 620]) audio.tone({ freq: f, dur: 0.19, gain: 0.035, at: audio.now + 0.25 + i * 0.34 }); ink(...mid($('.handset')), '없는 번호', 1.2, 1500); const hint = (c, t, n) => (c === t ? null : `${n}가 ${c < t ? '더 커야' : '더 작아야'} 해요`); say(`번호가 달라요. ${[hint(a, tA, '가운데 네 자리'), hint(b, tB, '끝 네 자리')].filter(Boolean).join(', ')}.`, 'bad');
  });
}

/* ========== 3. 늘어나고 바뀌는 비밀번호 규칙 ========== */
{
  const input = $('#s2-input'), list = $('#s2-rules'), today = ['일요일', '월요일', '화요일', '수요일', '목요일', '금요일', '토요일'][new Date().getDay()], yy = String(new Date().getFullYear()).slice(-2), foods = ['치킨', '피자', '라면', '떡볶이', '족발', '국밥'];
  const sumOf = (s) => (s.match(/\d/g) || []).reduce((n, d) => n + +d, 0), specials = (v) => (v.match(/[!@#?]/g) || []).length; let changed = false, unlocked = 1, lastFail = 0; const seen = new Map();
  const rules = [
    { id: 1, text: () => '최소 6글자 이상이어야 합니다.', check: (v) => v.length >= 6 }, { id: 2, text: () => '숫자를 1개 이상 넣으세요.', check: (v) => /\d/.test(v) }, { id: 3, text: () => '영문 대문자(A~Z)를 1개 이상 넣으세요.', check: (v) => /[A-Z]/.test(v) },
    { id: 4, text: () => '들어 있는 숫자를 한 자리씩 모두 더하면 정확히 25여야 합니다.', check: (v) => sumOf(v) === 25 }, { id: 5, text: () => `오늘 요일 "${today}"을 넣으세요.`, check: (v) => v.includes(today) }, { id: 6, text: () => `야식 메뉴 하나를 넣으세요. (${foods.join(', ')} 중 하나)`, check: (v) => foods.some((f) => v.includes(f)) },
    { id: 7, text: () => (changed ? '특수문자(!, @, #, ?)를 정확히 2개 넣으세요. (방금 바뀐 규칙)' : '특수문자(!, @, #, ?)를 정확히 1개만 넣으세요.'), check: (v) => specials(v) === (changed ? 2 : 1) },
    { id: 8, text: () => `올해 연도 끝 두 자리 "${yy}"${'2459'.includes(yy.slice(-1)) ? '를' : '을'} 넣으세요. (숫자 합 25는 계속 지켜야 해요)`, check: (v) => v.includes(yy) }
  ];
  function evaluate() {
    const v = input.value, sum = sumOf(v); $('#s2-len').textContent = `${v.length}자`; $('#s2-sum').textContent = `숫자 합 ${sum}`; while (unlocked < rules.length && rules.slice(0, unlocked).every((r) => r.check(v))) unlocked++;
    const active = rules.slice(0, unlocked), order = [...active].sort((x, y) => x.check(v) - y.check(v));
    order.forEach((r, i) => {
      const pass = r.check(v), li = seen.get(r.id) || document.createElement('li'), isNew = !seen.has(r.id), was = li.dataset.pass === '1'; seen.set(r.id, li); li.style.setProperty('--r', `${[-0.7, 0.6, 0.4, -0.5][r.id % 4]}deg`); li.className = `${pass ? 'is-pass' : ''}${r.id === 7 && changed ? ' is-changed' : ''}`;
      li.innerHTML = `<small>보안팀 규칙 ${r.id}</small><span class="k-sr">${pass ? '통과' : '미통과'}: </span>${r.text()}<i aria-hidden="true">${pass ? '통과' : '반려'}</i>`; if (isNew) { li.classList.add('is-new'); if (current === 2) snd.pop(); } if (!isNew && pass !== was) { if (pass) { snd.good(); if (current === 2) { audio.tone({ freq: 150, slideTo: 60, dur: 0.1, gain: 0.18 }); if (!reduced()) li.lastChild.animate([{ transform: 'rotate(20deg) scale(3)', opacity: 0 }, { transform: 'rotate(-14deg) scale(.85)', opacity: 1 }, { transform: 'rotate(-14deg)' }], { duration: 230 }); } } else snd.tick(); } li.dataset.pass = pass ? '1' : '0'; if (list.children[i] !== li) list.insertBefore(li, list.children[i] || null);
    });
    const failing = active.filter((r) => !r.check(v)).length, all = unlocked === rules.length && !failing;
    if (all && !changed) { changed = true; snd.bad(); quake(2); ink(mid($('#page'))[0], $('.pw').getBoundingClientRect().top - 24, '규칙 변경', 1.7, 1900); replay($('.pw'), 'is-shake'); evaluate(); say('보안팀 공지: 방금 규칙 7이 바뀌었어요. 불편을 드려 죄송합니다(아님).', 'bad'); announce('규칙 7이 바뀌었습니다. 특수문자를 정확히 2개 넣으세요.'); return; }
    if (all) { if (current === 2) { snd.thunk(); if (!reduced()) order.forEach((r, i) => seen.get(r.id).animate([{ transform: 'rotate(0deg)' }, { transform: `translate(${rand(-30, 30)}px, -26px) rotate(${rand(-20, 20)}deg)`, offset: 0.25 }, { transform: `translate(${rand(-160, 160)}px, ${innerHeight}px) rotate(${rand(-200, 200)}deg)` }], { duration: 820, delay: i * 45, fill: 'forwards', easing: 'ease-in' })); audio.noise({ dur: 0.7, gain: 0.08, freq: 2400, slideTo: 700, q: 0.6 }); complete(2, '완벽한 지옥의 비밀번호! 이제 잊어버리셔도 됩니다.'); } return; }
    if (current === 2 && v) { if (unlocked >= 4 && sum !== 25) say(`숫자 합이 지금 ${sum}이에요. 25를 맞추세요.`); else if (!changed) say(`규칙 ${unlocked}개 중 ${failing}개가 남았어요.`); }
    if (failing > lastFail && v && unlocked > 1) announce(`통과하지 못한 규칙 ${failing}개`); lastFail = failing;
  }
  input.addEventListener('input', evaluate); onEnter[2] = () => setTimeout(() => input.focus({ preventScroll: true }), 50); evaluate();
}

/* ========== 4. 시소 볼륨 ========== */
const see = { tilt: 0.04, pos: 0.42, vel: 0, hold: 0 };
{
  const cv = $('#s3-canvas'), g = cv.getContext('2d'), view = fitCanvas(cv, { ctx: g }); let press = 0, key = 0, wall = 0, tone = null, puls = 0, roll = 0;
  const bind = (btn, dir) => { btn.addEventListener('pointerdown', (e) => { if (e.button !== 0) return; btn.setPointerCapture?.(e.pointerId); press = dir; }); const end = () => { if (press === dir) press = 0; }; for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) btn.addEventListener(ev, end); btn.addEventListener('contextmenu', (e) => e.preventDefault()); btn.addEventListener('click', (e) => { if (e.detail === 0) see.tilt = clamp(see.tilt + dir * 0.06, -0.32, 0.32); }); };
  bind($('#s3-left'), -1); bind($('#s3-right'), 1); $('#s3-flat').addEventListener('click', () => { see.tilt = 0; });
  window.addEventListener('keydown', (e) => { if (current !== 3 || completed.has(3)) return; if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); key = e.key === 'ArrowLeft' ? -1 : 1; } }); window.addEventListener('keyup', (e) => { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') key = 0; });
  /* 구슬 자리만큼 커지는 시험음. 아주 작게 낸다 */
  function hum(on) { const c = audio.ctx; if (!c) return; if (on && !tone) { const o = c.createOscillator(), v = c.createGain(), f = c.createBiquadFilter(); o.type = 'triangle'; o.frequency.value = 330; f.type = 'lowpass'; f.frequency.value = 1400; v.gain.value = 0; o.connect(f).connect(v).connect(audio.master); o.start(); tone = { o, v }; } if (!on && tone) { tone.v.gain.setTargetAtTime(0, c.currentTime, 0.05); tone.o.stop(c.currentTime + 0.3); tone = null; } }
  function draw(ok) {
    const { w: W, h: H } = view, R = Math.min(34, W * 0.085, H * 0.2), bar = Math.min(W - 4 * R - 40, 620), cx = W / 2, cy = H * 0.56, r = Math.min(20, H * 0.09); g.clearRect(0, 0, W, H); g.fillStyle = '#efe6cd'; g.fillRect(0, 0, W, H); g.fillStyle = 'rgba(120,95,40,.13)'; for (let y = 14; y < H; y += 18) g.fillRect(0, y, W, 1);
    for (const s of [-1, 1]) { const x = cx + s * (W / 2 - R - 11), y = H - R - 12, k = 1 + (s > 0 ? see.pos : 0.12) * 0.09 * Math.sin(puls); g.fillStyle = '#4a4438'; g.beginPath(); g.roundRect(x - R - 5, y - R - 5, R * 2 + 10, R * 2 + 10, 6); g.fill(); g.fillStyle = '#1b1812'; g.beginPath(); g.arc(x, y, R * k, 0, 7); g.fill(); g.strokeStyle = '#8d846c'; g.lineWidth = 2; g.beginPath(); g.arc(x, y, R * 0.7 * k, 0, 7); g.stroke(); g.fillStyle = '#c9bd97'; g.beginPath(); g.arc(x, y, R * 0.28 * k, 0, 7); g.fill(); if (s > 0) { g.strokeStyle = 'rgba(200,69,43,.65)'; g.lineWidth = 3; for (let i = 0; i < Math.ceil(see.pos * 4); i++) { g.beginPath(); g.arc(x, y, R + 13 + i * 9, -2.5, -1.75); g.stroke(); } } }
    g.fillStyle = '#c8452b'; g.beginPath(); g.moveTo(cx, cy + 8); g.lineTo(cx - 34, H - 8); g.lineTo(cx + 34, H - 8); g.closePath(); g.fill(); g.fillStyle = 'rgba(255,255,255,.22)'; g.beginPath(); g.moveTo(cx, cy + 8); g.lineTo(cx - 34, H - 8); g.lineTo(cx - 14, H - 8); g.fill();
    g.save(); g.translate(cx, cy); g.rotate(see.tilt); const q = g.createLinearGradient(0, -9, 0, 14); q.addColorStop(0, '#f2cf83'); q.addColorStop(1, '#b17f35'); g.fillStyle = q; g.fillRect(-bar / 2, -9, bar, 22); g.strokeStyle = '#6b4a18'; g.lineWidth = 1.5; g.strokeRect(-bar / 2, -9, bar, 22); g.fillStyle = ok ? '#2fae63' : '#4f9a6b'; g.fillRect(-bar / 2 + bar * 0.7, -10, bar * 0.06, 24); g.fillStyle = '#4a3210'; for (let p = 0; p <= 100; p += 5) g.fillRect(-bar / 2 + bar * p / 100 - 0.7, -8, 1.4, p % 25 ? 6 : 12);
    g.font = '700 13px "IBM Plex Mono", monospace'; g.textAlign = 'center'; for (const p of [0, 25, 50, 75, 100]) g.fillText(p, -bar / 2 + bar * p / 100, 31); g.fillStyle = '#5a3e14'; g.fillRect(-bar / 2 - 7, -30, 8, 43); g.fillRect(bar / 2 - 1, -30, 8, 43);
    const x = -bar / 2 + see.pos * bar; g.translate(x, -9 - r); g.rotate(roll); const b = g.createRadialGradient(-r * 0.35, -r * 0.4, r * 0.1, 0, 0, r); b.addColorStop(0, '#fff'); b.addColorStop(0.3, ok ? '#7fe0a4' : '#ff9d80'); b.addColorStop(1, ok ? '#1d7a45' : '#a22c18'); g.fillStyle = b; g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill(); g.strokeStyle = 'rgba(255,255,255,.65)'; g.lineWidth = 2; g.beginPath(); g.moveTo(-r * 0.8, 0); g.quadraticCurveTo(0, r * 0.5, r * 0.8, 0); g.stroke(); g.restore();
    if (see.hold > 0) { g.strokeStyle = '#2fae63'; g.lineWidth = 6; g.lineCap = 'round'; g.beginPath(); g.arc(cx, 30, 17, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * clamp(see.hold / 1.2)); g.stroke(); }
  }
  const UP = ['지금 몇 시인 줄 아세요?', '천장 무너지겠어요.', '저도 그 노래 싫어해요.', '이사 갈게요. 제가 졌어요.'], DOWN = ['혹시 이사 가셨어요?', '너무 조용해서 걱정했어요.', '살아 계시면 쿵 소리 한 번만요.']; let ups = 0, downs = 0, shaken = false; const site = $('#site');
  frames.push((dt) => {
    const j = current === 3 && !completed.has(3) && !reduced() && see.pos > 0.82 ? (see.pos - 0.82) * 24 : 0; if (j || shaken) { shaken = !!j; site.style.translate = j ? `${rand(-j, j).toFixed(1)}px ${rand(-j, j).toFixed(1)}px` : ''; }
    if (current !== 3) { hum(false); return; } puls += dt * 46; if (completed.has(3)) { hum(false); draw(true); return; } hum(true); if (!dt) return; dt = Math.min(dt, 0.04);
    const inp = key || press; if (inp) see.tilt = clamp(see.tilt + inp * 0.72 * dt, -0.32, 0.32); else see.tilt *= 0.62 ** dt; see.vel += Math.sin(see.tilt) * 2.1 * dt; see.vel *= 0.4 ** dt; see.pos += see.vel * dt; roll += see.vel * dt * 26; wall = Math.max(0, wall - dt);
    if (see.pos <= 0 || see.pos >= 1) { const hit = Math.abs(see.vel), L = see.pos <= 0; see.pos = L ? 0 : 1; see.vel = (L ? 1 : -1) * hit * 0.45; if (hit > 0.12 && !wall) { wall = 0.8; addRage(); snd.thunk(); say(L ? '0% 벽에 쿵! 반대쪽으로 살짝 기울이세요.' : '100% 벽에 쿵! 고막 터지겠어요.', 'bad'); if (L) gag('아랫집', DOWN[downs++ % DOWN.length], 0.2); else { gag('윗집', UP[ups++ % UP.length], 0.2); quake(1.8); } } }
    const pct = Math.round(see.pos * 100), ok = pct >= 70 && pct <= 76; see.hold = ok ? see.hold + dt : Math.max(0, see.hold - dt * 1.5); $('#s3-vol').textContent = `${pct}%`; $('#s3-hold').textContent = `${Math.min(1.2, see.hold).toFixed(1)} / 1.2초`;
    if (tone) { tone.v.gain.setTargetAtTime(see.pos ** 1.6 * 0.055, audio.ctx.currentTime, 0.04); tone.o.frequency.setTargetAtTime(ok ? 440 : 330, audio.ctx.currentTime, 0.02); } draw(ok); if (see.hold >= 1.2) gag('윗집', '이제 자도 되겠네요. 안녕히 주무세요.', 0.2, 1700); if (see.hold >= 1.2) complete(3, `성공! ${pct}%에 내려앉았어요. 이웃들도 만족해요.`);
  });
}

/* ========== 5. 로봇이 아님을 증명 ========== */
let solved = 0;
{
  const head = (c, ear, extra) => `<svg viewBox="0 0 80 80" aria-hidden="true">${ear}<ellipse cx="40" cy="44" rx="27" ry="25" fill="${c}"/>${extra}<circle cx="30" cy="41" r="3.6" fill="#241f18"/><circle cx="50" cy="41" r="3.6" fill="#241f18"/></svg>`;
  const ART = {
    강아지: head('#d9a566', '<path d="M17 26q-13 8-7 30 12 2 14-16zM63 26q13 8 7 30-12 2-14-16z" fill="#8a5a2b"/>', '<ellipse cx="40" cy="55" rx="13" ry="10" fill="#fff3dc"/><ellipse cx="40" cy="50" rx="5" ry="3.6" fill="#241f18"/><path d="M40 53v5M40 58q-5 5-9 1M40 58q5 5 9 1" stroke="#241f18" stroke-width="2.2" fill="none"/>'),
    고양이: head('#9aa0a6', '<path d="M14 40L15 9 36 24zM66 40L65 9 44 24z" fill="#7e858c"/><path d="M19 30l1-13 10 8zM61 30l-1-13-10 8z" fill="#f2b8b0"/>', '<path d="M37 49h6l-3 4z" fill="#d9716a"/><path d="M40 53q-4 6-8 3M40 53q4 6 8 3M22 50L4 46M22 54L5 57M58 50l18-4M58 54l17 3" stroke="#3b3b3b" stroke-width="1.9" fill="none"/>'),
    호랑이: head('#f0a03c', '<circle cx="18" cy="23" r="9" fill="#f0a03c"/><circle cx="62" cy="23" r="9" fill="#f0a03c"/><circle cx="18" cy="23" r="4" fill="#fff3dc"/><circle cx="62" cy="23" r="4" fill="#fff3dc"/>', '<ellipse cx="40" cy="55" rx="15" ry="10" fill="#fff3dc"/><path d="M33 22h14M36 27h8M40 19v14M14 40l9 2M14 48l8 1M66 40l-9 2M66 48l-8 1" stroke="#241f18" stroke-width="3.4"/><path d="M36 49h8l-4 4z" fill="#c4574d"/><path d="M40 53q-4 6-8 3M40 53q4 6 8 3" stroke="#241f18" stroke-width="2" fill="none"/>')
  };
  const POOL = [
    () => ({ q: '솜 1kg과 쇠 1kg 중 더 무거운 것을 고르세요.', opts: ['솜 1kg', '쇠 1kg', '둘이 똑같다'], a: '둘이 똑같다' }), () => ({ q: "로봇이라면 '예'를 누르세요.", opts: ['예', '아니오'], a: '아니오' }), () => ({ q: '계기판의 빡침 숫자에 1을 더하면 얼마일까요?', opts: [rage + 1, rage, rage + 2].map(String), a: String(rage + 1) }), () => ({ q: '다음 중 가장 큰 수는?', opts: ['0.9', '0.11', '0.1999'], a: '0.9' }),
    () => ({ q: "'바나나'에 '나'는 몇 번 나올까요?", opts: ['1번', '2번', '3번'], a: '2번' }), () => ({ q: '고양이를 고르세요.', opts: ['강아지', '고양이', '호랑이'], art: true, a: '고양이' }), () => ({ q: '1월 1일의 바로 전날은 몇 월일까요?', opts: ['12월', '1월', '0월'], a: '12월' }), () => ({ q: '거꾸로 읽어도 똑같은 낱말은?', opts: ['토마토', '바나나', '사과'], a: '토마토' }),
    () => ({ q: '이 문제는 몇 번째 문제일까요? (위를 보세요)', opts: ['1번째', '2번째', '3번째'], a: `${solved + 1}번째` }), () => ({ q: '우리나라 자동차 신호등에 없는 색은?', opts: ['빨강', '초록', '보라'], a: '보라' }), () => ({ q: "이 문장에서 '로봇'이라는 낱말은 몇 번 나올까요? 로봇 아닌 사람만 로봇 수를 셉니다.", opts: ['1번', '2번', '3번'], a: '3번' })
  ];
  $('.face', helper).insertAdjacentHTML('beforeend', '<g class="bot"><path d="M50 8V-8M14 60H4M86 60h10" stroke="#3b382f" stroke-width="5"/><circle cx="50" cy="-11" r="6" fill="#ff5a3c"/></g>'); let robo = 0;
  const opts = $('#s5c-opts'), meter = $('#s5c-meter em'); let deck = shuffle(POOL.map((_, i) => i)), cur = null;
  function next() {
    if (!deck.length) deck = shuffle(POOL.map((_, i) => i)); cur = POOL[deck.pop()](); $('#s5c-count').textContent = `문제 ${solved + 1} / 3`; $('#s5c-q').textContent = cur.q; opts.classList.toggle('is-two', cur.opts.length === 2);
    opts.replaceChildren(...shuffle(cur.opts).map((o) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'btn'; b.dataset.o = o; if (cur.art) { b.innerHTML = ART[o]; b.setAttribute('aria-label', o); } else b.textContent = o; b.addEventListener('click', () => answer(o)); return b; }));
  }
  function answer(o) {
    if (current !== 4 || completed.has(4)) return;
    if (o === cur.a) { solved++; meter.style.width = `${solved / 3 * 100}%`; snd.good(); ink(...mid($$('button', opts).find((b) => b.dataset.o === o) || opts), ['사람', '아마 사람', '사람 맞음'][solved - 1], 1.4, solved < 3 ? 750 : 2300); helper.classList.remove('is-robot'); if (solved >= 3) { $$('button', opts).forEach((b) => { b.disabled = true; }); complete(4, '사람 인증 완료. 로봇치고는 꽤 인간적이시네요.'); return; } say(['정답! 꽤 사람 같군요.', '정답! 한 문제 남았어요.'][solved - 1], 'ok'); }
    else { addRage(); replay($('#captcha'), 'is-bad'); helper.classList.add('is-robot'); clearTimeout(robo); robo = setTimeout(() => helper.classList.remove('is-robot'), 3600); ink(mid($('#captcha'))[0], $('#captcha').getBoundingClientRect().top - 12, '삐빅 로봇', 1.5, 1700); [880, 660, 990, 440].forEach((f, i) => beep(f, 0.07, 0.04, 0.12 + i * 0.085)); say('삐빅. 로봇일 가능성이 올라갔어요. 다른 문제를 드릴게요.', 'bad'); }
    next(); $('button', opts)?.focus({ preventScroll: true });
  }
  onEnter[4] = next;
}

/* ========== 6. 이중부정 약관 ========== */
{
  const tos = $('#s4-tos'), checks = $('#s4-checks'), arena = $('#s4-arena'), btn = $('#s4-submit'), c1 = $('#s4-c1'), c2 = $('#s4-c2'), c3 = $('#s4-c3'); let open = false, dodges = 3, dodgedAt = 0, readAt = 0;
  const lines = ['어딜 누르세요? 아직 마음의 준비가 안 됐어요.', '오, 빠른데요? 한 번만 더 피할게요.', '헉헉… 알았어요, 이제 진짜 안 도망가요.'];
  const unlock = () => { if (open) return; open = true; checks.disabled = false; btn.disabled = false; snd.good(); const sec = Math.max(1, Math.round((performance.now() - readAt) / 1000)); if (sec < 20) ink(...mid(tos), '속독왕', 1.6); say(`약관을 ${sec}초 만에 다 읽으셨군요. 이제 체크 항목을 문법대로 해석해 보세요.`, 'ok'); };
  tos.addEventListener('scroll', () => { if (tos.scrollTop + tos.clientHeight >= tos.scrollHeight - 12) unlock(); }, { passive: true }); onEnter[5] = () => requestAnimationFrame(() => { readAt = performance.now(); if (tos.scrollHeight <= tos.clientHeight + 4) unlock(); });
  $$('input', checks).forEach((c) => c.addEventListener('change', () => { snd.click(); if (c === c3) arena.scrollIntoView({ block: 'nearest', behavior: reduced() ? 'auto' : 'smooth' }); }));
  function dodge(e) {
    if (!open || dodges <= 0 || current !== 5 || completed.has(5)) return; e?.preventDefault(); const aw = arena.clientWidth - btn.offsetWidth - 16, ah = arena.clientHeight - btn.offsetHeight - 30, X = btn.offsetLeft, Y = btn.offsetTop; let x, y, n = 0; do { x = 8 + Math.random() * Math.max(0, aw); y = 8 + Math.random() * Math.max(0, ah); n++; } while (Math.hypot(x - X, y - Y) < 80 && n < 20);
    Object.assign(btn.style, { left: `${x}px`, top: `${y}px`, transform: 'none' }); confetti(btn, 5, SMOKE, 'smoke'); replay(btn, 'is-run'); snd.boing(); say(lines[3 - dodges]); dodges--; dodgedAt = performance.now(); if (!dodges) btn.classList.add('is-tired');
  }
  btn.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') dodge(e); }); btn.addEventListener('pointerdown', (e) => { if (e.pointerType !== 'mouse') dodge(e); });
  btn.addEventListener('click', () => {
    if (!open || current !== 5 || completed.has(5)) return; if (performance.now() - dodgedAt < 600) return; // 방금 피하게 만든 그 터치가 눌림으로도 들어온다: 무시
    const wrong = [c1.checked, c2.checked, !c3.checked].filter(Boolean).length; if (!wrong) { snd.thunk(); quake(1.4); ink(...mid(tos), '문법 통과', 1.9); complete(5, '완벽한 문법 해석! 필수 동의, 광고 거부, 이해 확인 완료.'); return; } addRage(); ink(...mid(checks), '비문', 1.8); say(`틀린 항목이 ${wrong}개 있어요. 문장을 소리 내어 다시 읽어 보세요.`, 'bad');
  });
}

/* ========== 7. 1900년부터 굴리는 생년월일 ========== */
{
  const DAY = 86400000, BASE = Date.UTC(1900, 0, 1), now = new Date(), MAX = Math.floor((Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) - BASE) / DAY), target = Math.floor((Date.UTC(randi(1975, 2005), randi(0, 11), randi(1, 28)) - BASE) / DAY);
  const drum = $('#s5-drum'), rows = $$('[data-off]', drum), wd = ['일', '월', '화', '수', '목', '금', '토']; let pos = 0, seen = 0, lastI = -1, R = 110;
  const fmt = (i, w = true) => { const d = new Date(BASE + i * DAY); return `${d.getUTCFullYear()}년 ${d.getUTCMonth() + 1}월 ${d.getUTCDate()}일${w ? ` (${wd[d.getUTCDay()]})` : ''}`; };
  $('#s5-target').textContent = fmt(target, false); drum.setAttribute('aria-valuemax', String(MAX)); onEnter[6] = () => { R = Math.max(102, drum.clientHeight * 0.42); paint(); };
  function paint() { const i = Math.round(seen), f = seen - i; rows.forEach((row) => { const k = i + +row.dataset.off, a = (+row.dataset.off - f) * 0.42, t = k < 0 || k > MAX ? '' : fmt(k); if (row.textContent !== t) row.textContent = t; row.style.transform = `translateY(${(Math.sin(a) * R).toFixed(1)}px) scaleY(${Math.max(0, Math.cos(a)).toFixed(3)})`; row.style.opacity = clamp(1.25 - Math.abs(a) * 0.95); }); if (i !== lastI) { lastI = i; if (current === 6) snd.tick(1); } }
  function render() { const i = Math.round(pos); drum.classList.toggle('is-match', i === target); drum.setAttribute('aria-valuenow', String(i)); drum.setAttribute('aria-valuetext', fmt(i)); }
  const move = (d) => { pos = clamp(pos + d, 0, MAX); render(); };
  let side = 1, passAt = 0, puffAt = 0;
  function pass() { // 생일을 지나친 순간과, 너무 세게 돌려 연기 나는 원통
    const now = performance.now(), s = Math.sign(target - Math.round(seen)); if (s && s !== side) { side = s; if (Math.abs(target - pos) > 4 && now - passAt > 1500) { passAt = now; ink(mid(drum)[0], drum.getBoundingClientRect().top + 8, '지나쳤어요', 1.4, 1400); snd.boing(); say(`방금 생일이 지나갔어요. ${s < 0 ? '앞 날짜로 되돌아가세요' : '뒤 날짜로 다시 가세요'}.`, 'bad'); } }
    if (Math.abs(pos - seen) > 200 && now - puffAt > 130) { puffAt = now; confetti(drum, 2, SMOKE, 'smoke'); audio.noise({ dur: 0.1, gain: 0.03, freq: 2600 }); }
  }
  frames.push((dt) => { if (current !== 6 || seen === pos) return; pass(); const d = pos - seen; if (Math.abs(d) < 0.01 || reduced()) seen = pos; else { if (Math.abs(d) > 60) seen = pos - Math.sign(d) * 60; seen += (pos - seen) * (1 - Math.exp(-22 * dt)); } paint(); });
  let drag = false, y0 = 0, t0 = 0;
  drum.addEventListener('pointerdown', (e) => { if (e.button !== 0) return; drag = true; y0 = e.clientY; t0 = e.timeStamp; drum.setPointerCapture?.(e.pointerId); drum.classList.add('is-drag'); });
  drum.addEventListener('pointermove', (e) => { if (!drag) return; const dy = e.clientY - y0, dt = Math.max(1, e.timeStamp - t0); y0 = e.clientY; t0 = e.timeStamp; const v = Math.abs(dy) / dt; move(-dy * Math.min(400, 0.12 + 30 * v * v)); });
  const end = () => { drag = false; drum.classList.remove('is-drag'); pos = Math.round(pos); render(); }; for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) drum.addEventListener(ev, end);
  drum.addEventListener('wheel', (e) => { e.preventDefault(); const d = e.deltaY * (e.deltaMode === 1 ? 33 : 1); move(Math.sign(d) * Math.min(3000, 0.05 * Math.abs(d) * (1 + Math.abs(d) / 12))); pos = Math.round(pos); }, { passive: false });
  drum.addEventListener('keydown', (e) => { const map = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1, PageUp: 365, PageDown: -365 }; if (e.key in map) { e.preventDefault(); move(map[e.key]); } else if (e.key === 'Home') { e.preventDefault(); move(-MAX); } else if (e.key === 'Enter') { e.preventDefault(); $('#s5-confirm').click(); } });
  const acc = [[1200, 1], [2600, 7], [4500, 30], [Infinity, 120]]; holdRepeat($('#s5-prev'), (s) => move(-s), acc); holdRepeat($('#s5-next'), (s) => move(s), acc);
  $('#s5-confirm').addEventListener('click', () => {
    if (current !== 6 || completed.has(6)) return; const i = Math.round(pos); if (i === target) { snd.thunk(); [392, 392, 440, 392, 523, 494].forEach((f, k) => audio.tone({ freq: f * 2, type: 'triangle', dur: k > 4 ? 0.4 : 0.18, gain: 0.07, at: audio.now + 0.12 + [0, 0.14, 0.24, 0.42, 0.6, 0.78][k], send: 0.2 })); cake(); complete(6, `${fmt(target)} 확인! 1900년부터 ${i.toLocaleString('ko-KR')}일을 굴러왔어요.`); return; }
    addRage(); const d = target - i, y = Math.abs(d) >= 365 ? ` (약 ${Math.round(Math.abs(d) / 365.25)}년)` : ''; say(`생일이 아니에요. ${Math.abs(d).toLocaleString('ko-KR')}일${y} ${d > 0 ? '뒤로' : '앞으로'} 가야 해요.`, 'bad');
  }); render(); paint();
  function cake() { drum.insertAdjacentHTML('beforeend', '<svg class="cake" viewBox="0 0 200 150" aria-hidden="true"><path d="M18 78h164v56H18z" fill="#f7d9c4"/><path d="M18 78h164v20q-10 14-20 0-10 16-21 0-10 12-20 0-10 16-21 0-10 12-21 0-10 16-20 0-10 13-21 0-10 12-20 0z" fill="#fff8ec"/><path d="M8 134h184v9H8z" fill="#8f8a7a"/><g fill="#c8452b"><circle cx="40" cy="116" r="5"/><circle cx="80" cy="120" r="5"/><circle cx="120" cy="116" r="5"/><circle cx="160" cy="120" r="5"/></g><path d="M60 78V44M100 78V38M140 78V44" stroke="#3f7f9a" stroke-width="7"/><g class="fire" fill="#ffb52e"><path d="M60 40q-9-10 0-24 9 14 0 24z"/><path d="M100 34q-9-10 0-24 9 14 0 24z"/><path d="M140 40q-9-10 0-24 9 14 0 24z"/></g></svg>'); confetti(drum, 40, ['#ffd45c', '#c8452b', '#fff6e2', '#5aa7a0']); }
}

/* ========== 8. 도망가는 가입 완료 버튼 ========== */
{
  const arena = $('#s6-arena'), btn = $('#s6-real-btn'), hpBar = $('#s6-hp-bar'), pips = $$('i', hpBar), MAX = 5; let hp = MAX, flees = 2, hop = 0;
  const labels = ['가입 취소', '처음부터 다시', '가입 완료(가짜)', '로그아웃', '돌아가기', '가입 안 완료', '나중에 할게요'], hits = ['악! 한 대 맞았어요! 가짜 버튼 소환!', '으악! 손놀림이 예사롭지 않네요!', '잠깐만요, 대화로 풀어요!', '체력 1 남았어요… 마지막 일격!'];
  function place(ax, ay) { const p = 10, mx = arena.clientWidth - btn.offsetWidth - p, my = arena.clientHeight - btn.offsetHeight - p - 18; let x, y, n = 0; do { x = p + Math.random() * Math.max(0, mx - p); y = p + Math.random() * Math.max(0, my - p); n++; } while (ax != null && Math.hypot(x + btn.offsetWidth / 2 - ax, y + btn.offsetHeight / 2 - ay) < 140 && n < 30); Object.assign(btn.style, { left: `${x}px`, top: `${y}px`, transform: 'none' }); replay(btn, 'is-run'); snd.boing(); }
  function decoy() {
    if ($$('.decoy', arena).length >= 5) return; const d = document.createElement('button'); d.type = 'button'; d.className = 'btn decoy'; d.textContent = labels[Math.floor(Math.random() * labels.length)]; arena.append(d); let x, y, n = 0; do { x = 8 + Math.random() * Math.max(10, arena.clientWidth - d.offsetWidth - 16); y = 8 + Math.random() * Math.max(10, arena.clientHeight - d.offsetHeight - 16); n++; } while (Math.abs(x - parseFloat(btn.style.left)) < btn.offsetWidth + 10 && Math.abs(y - parseFloat(btn.style.top)) < btn.offsetHeight + 10 && n < 30);
    d.style.left = `${x}px`; d.style.top = `${y}px`; d.addEventListener('click', () => { addRage(); ink(...mid(d), '함정', 1.2); d.style.pointerEvents = 'none'; if (reduced()) d.remove(); else d.animate([{ transform: 'none' }, { transform: 'translateY(-22px) rotate(12deg)', offset: 0.25 }, { transform: 'translateY(420px) rotate(80deg)' }], { duration: 620, easing: 'ease-in' }).onfinish = () => d.remove(); say('속으셨어요! 빨간 가입 완료 버튼만 진짜예요.', 'bad'); });
  }
  arena.addEventListener('pointermove', (e) => { if (e.pointerType !== 'mouse' || current !== 7 || flees <= 0 || hp <= 0) return; const r = arena.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top; if (Math.hypot(x - btn.offsetLeft - (btn.style.transform ? btn.offsetWidth / 2 : 0), y - btn.offsetTop - (btn.style.transform ? btn.offsetHeight / 2 : 0)) < 64) { flees--; place(x, y); btn.classList.toggle('is-tired', !flees); if (!flees) say('버튼이 지쳐서 헐떡여요. 지금이에요!', 'ok'); } });
  function plan() { clearTimeout(hop); if (hp >= MAX || hp <= 0 || current !== 7) return; hop = setTimeout(() => { if (matchMedia('(hover: none)').matches && current === 7 && hp > 0) place(); plan(); }, 1700); }
  btn.addEventListener('click', () => {
    if (current !== 7 || hp <= 0) return; hp--; $('#s6-hp-text').textContent = `${hp} / ${MAX}`; hpBar.setAttribute('aria-valuenow', String(hp)); pips.forEach((p, i) => p.classList.toggle('off', i >= hp)); snd.thunk(); if (hp) { quake(1 + (MAX - hp) * 0.35); ink(...mid(btn), ['', '항복 직전', '살살 좀', '으악', '아야'][hp], 1.25, 950); if (hp <= 2 && !reduced()) crack(...mid(btn), 0.8 + (3 - hp) * 0.35); } confetti(btn, hp ? 14 : 90, ['#c8452b', '#ff8a66', '#ffd45c', '#fff6e2']);
    if (hp <= 0) { clearTimeout(hop); btn.classList.add('is-gone'); $$('.decoy', arena).forEach((d) => d.remove()); audio.noise({ dur: 0.7, gain: 0.35, band: 'lowpass', freq: 900, slideTo: 90, send: 0.4 }); complete(7, '쓰러뜨렸어요! 가입 완료!'); return; }
    if (!reduced()) replay(btn, 'is-hit'); say(hits[MAX - 1 - hp] || '계속 누르세요!'); announce(`남은 체력 ${hp}`); flees = 2; btn.classList.remove('is-tired'); place(); decoy(); if (hp <= 2) decoy(); plan();
  });
}

/* ---------- 확인서 ---------- */
function gradeFor(ms, r) { const s = ms / 1000; if (r <= 3 && s <= 120) return ['S+', '부처급 강철 멘탈']; if (r <= 8 && s <= 180) return ['A', '꽤 침착한 생존자']; if (r <= 16 && s <= 280) return ['B', '평범한 인내심의 인간']; if (r <= 30 && s <= 420) return ['C', '기기 던지기 1초 전']; return ['D', '그래도 끝까지 온 집념']; }
/** 한 등급 위까지 무엇이 모자란지 */
function nextGrade(ms, r, grade) { const G = [['S+', 3, 120], ['A', 8, 180], ['B', 16, 280], ['C', 30, 420]], i = G.findIndex(([g]) => g === grade); if (i === 0) return '가장 높은 등급이에요. 이제 시간만 줄여 보세요.'; const [g, R, T] = G[i < 0 ? 3 : i - 1], s = Math.ceil(ms / 1000 - T); return `${g} 등급까지 ${[r > R ? `빡침 ${r - R}회` : '', s > 0 ? `${s >= 60 ? `${Math.floor(s / 60)}분 ` : ''}${s % 60 ? `${s % 60}초` : ''}`.trim() : ''].filter(Boolean).join('와 ')}만 줄이면 돼요.`; }
let lastShare = '';
function victory(end) {
  finished = true; splits[N - 1] = end - enteredAt; const ms = end - startTime, time = formatTime(ms), [grade, label] = gradeFor(ms, rage); current = N; document.body.classList.add('at-cert'); $('#hud-time').textContent = time; $('#hud-stage').textContent = '끝'; panels.forEach((p) => { p.hidden = true; }); cert.hidden = false; page.scrollTop = 0; pills.forEach((p) => { p.classList.add('is-done'); p.classList.remove('is-active'); p.removeAttribute('aria-current'); });
  $('#v-grade').textContent = grade; $('#v-grade-label').textContent = label; $('#v-time').textContent = time; $('#v-rage').textContent = `${rage}회`; const worst = splits.reduce((w, v, i) => (v > splits[w] ? i : w), 0);
  $('#v-splits').innerHTML = splits.map((v, i) => `<li${i === worst ? ' class="is-worst"' : ''}><span>${i + 1}. ${NAMES[i]}</span><em>${formatTime(v)}</em><em>빡침 ${stageRage[i]}</em></li>`).join(''); $('#v-worst').textContent = `가장 오래 붙잡힌 곳은 ${NAMES[worst]} (${formatTime(splits[worst])})`; $('.paper dl').insertAdjacentHTML('afterend', `<p class="next">${nextGrade(ms, rage, grade)}</p>`);
  const prev = window.WonderLab?.load?.()['worst-ui']?.best, entry = window.WonderLab?.record({ grade, label, ms: Math.round(ms), time, rage, splits: splits.map((v) => Math.round(v)), v: 2 }, (b, c) => b.v !== 2 || c.ms < b.ms);
  if (entry?.best) say(entry.best.ms === Math.round(ms) ? (prev?.v === 2 ? `신기록! 이전 최고 ${prev.time}보다 빨랐어요.` : `축하해요, ${label}. 첫 기록을 저장했어요.`) : `수고했어요, ${label}. 내 최고 기록은 ${entry.best.time} (${entry.best.grade})이에요.`, 'ok');
  lastShare = `[지옥의 회원가입 클리어] 등급 ${grade} (${label})\n${time} · 빡침 ${rage}회 · 최대 난관: ${NAMES[worst]} ${formatTime(splits[worst])}\n너도 가입할 수 있나 해 봐.`;
  for (let i = 0; i < 9; i++) audio.noise({ at: audio.now + i * 0.1, dur: 0.07, gain: 0.05, freq: 1500 + (i % 2) * 500, q: 3 }); const slam = () => { snd.thunk(); audio.tone({ freq: 90, slideTo: 36, dur: 0.35, gain: 0.35 }); [523, 659, 784, 1047, 1319].forEach((f, i) => audio.tone({ freq: f, type: 'triangle', dur: 0.5, gain: 0.05, at: audio.now + 0.12 + i * 0.09, send: 0.4 })); if (!reduced()) confetti($('#v-stamp'), 60, ['#c8452b', '#1f7a4a', '#ffd45c', '#2d6ca8']); }; if (reduced()) { $('#v-stamp').classList.add('is-in'); slam(); } else deliver($('.face', helper), $('#v-stamp'), slam);
  $('#v-title').focus({ preventScroll: true }); announce(`클리어! 등급 ${grade}, ${time}`);
}
$('#v-copy').addEventListener('click', () => window.WonderLab?.share({ title: '지옥의 회원가입', text: lastShare, url: new URL('./', location.href).href }));
$('#v-restart').addEventListener('click', () => location.reload());

/* ---------- 종잇조각 ---------- */
const GOLD = ['#ffd45c', '#f0b429', '#ffe58f'], SMOKE = ['#b9b29c', '#8f8a7a', '#d6d0bd'];
const bits = [], bc = $('#bits').getContext('2d'), bv = fitCanvas($('#bits'), { ctx: bc, maxDpr: 1.5 });
function confetti(el, n, colors, kind) { if (reduced()) return; const r = el.getBoundingClientRect(); for (let i = 0; i < n; i++) { const a = rand(0, 6.28), v = rand(120, 620); bits.push({ x: r.left + r.width * Math.random(), y: r.top + r.height * Math.random(), vx: Math.cos(a) * v, vy: Math.sin(a) * v - 260, r: rand(0, 6), w: rand(-12, 12), s: rand(5, 11), c: colors[i % colors.length], t: rand(1, 1.9) }); const b = bits.at(-1); if (kind === 'coin') Object.assign(b, { k: 1, vx: b.vx * 0.55, vy: -rand(260, 720), s: rand(9, 14), t: rand(1.8, 2.9) }); if (kind === 'smoke') Object.assign(b, { k: 2, vx: b.vx * 0.22, vy: -rand(30, 110), s: rand(10, 20), t: rand(0.5, 1) }); } }
frames.push((dt) => { if (!bits.length) return; bc.clearRect(0, 0, bv.w, bv.h); for (let i = bits.length - 1; i >= 0; i--) { const b = bits[i]; b.t -= dt; if (b.t <= 0) { bits.splice(i, 1); continue; } if (b.k !== 2) b.vy += 1100 * dt; b.vx *= 0.2 ** dt; b.x += b.vx * dt; b.y += b.vy * dt; b.r += b.w * dt;
  if (b.k === 2) { b.s += 34 * dt; bc.globalAlpha = clamp(b.t * 1.3) * 0.55; bc.fillStyle = b.c; bc.beginPath(); bc.arc(b.x, b.y, b.s, 0, 7); bc.fill(); bc.globalAlpha = 1; continue; }
  if (b.k === 1) { const f = bv.h - 6 - b.s; if (b.y > f && b.vy > 0) { b.y = f; if (b.vy > 170) audio.tone({ freq: 2100 + b.s * 90, dur: 0.05, gain: 0.012 }); b.vy *= -0.42; b.vx *= 0.7; b.w *= 0.6; } const q = Math.abs(Math.cos(b.r)) * 0.86 + 0.14; bc.save(); bc.globalAlpha = clamp(b.t * 3); bc.translate(b.x, b.y); bc.scale(q, 1); bc.fillStyle = '#8a5a08'; bc.beginPath(); bc.arc(1.5, 1, b.s, 0, 7); bc.fill(); bc.fillStyle = b.c; bc.beginPath(); bc.arc(0, 0, b.s, 0, 7); bc.fill(); bc.fillStyle = 'rgba(140,90,10,.55)'; bc.fillRect(-b.s * 0.16, -b.s * 0.5, b.s * 0.32, b.s); bc.restore(); continue; }
  bc.save(); bc.translate(b.x, b.y); bc.rotate(b.r); bc.globalAlpha = clamp(b.t * 2.5); bc.fillStyle = b.c; bc.fillRect(-b.s / 2, -b.s * 0.35, b.s, b.s * 0.7 * Math.abs(Math.cos(b.r * 1.7))); bc.restore(); } if (!bits.length) bc.clearRect(0, 0, bv.w, bv.h); });

/* ---------- 시계, 휴대폰 자판 ---------- */
const tray = () => { const d = new Date(), h = d.getHours(); $('#tray-clock').textContent = `${h < 12 ? '오전' : '오후'} ${h % 12 || 12}:${String(d.getMinutes()).padStart(2, '0')}`; }; tray(); setInterval(tray, 10000);
const vv = window.visualViewport, pw = $('#s2-input'); let full = innerHeight, fw = innerWidth;
function fit() { if (!vv) return; if (vv.height > full || Math.abs(innerWidth - fw) > 40) { full = vv.height; fw = innerWidth; } const kb = document.activeElement === pw && vv.height < Math.min(full, 900) * 0.76 && matchMedia('(pointer: coarse)').matches; document.body.classList.toggle('kb', kb); document.documentElement.style.setProperty('--vh', kb ? `${vv.height}px` : '100dvh'); if (kb) scrollTo(0, 0); }
vv?.addEventListener('resize', fit); pw.addEventListener('blur', () => setTimeout(fit, 60)); pw.addEventListener('focus', () => setTimeout(fit, 300));
needle();
loop({ render(_, dt) { const now = performance.now(); if (started && !finished && !frozen) $('#hud-time').textContent = formatTime(now - startTime); for (const f of frames) f(dt, now); } });
window.__lab = { count, get s() { return { stage: current, rage, done: completed.size, finished, solved, pos: see.pos, vel: see.vel, tilt: see.tilt, hold: see.hold }; } };
