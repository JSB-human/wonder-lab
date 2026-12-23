import { $, $$, clamp, damp, loop, fitCanvas, audio, reduced, rng, haptic } from '../lib/kit.js';
const ye = (w) => { const s = String(w), c = s.charCodeAt(s.length - 1), k = c - 44032; return s + ((k >= 0 && k < 11172 ? k % 28 : '013678lmnr'.includes(s.at(-1).toLowerCase())) ? '이에요' : '예요'); }; // 받침에 맞춰 이에요/예요
const lab = window.WonderLab;

/* ═════ 암호 ═════ */
const MORSE = { A: '.-', B: '-...', C: '-.-.', D: '-..', E: '.', F: '..-.', G: '--.', H: '....', I: '..', J: '.---', K: '-.-', L: '.-..', M: '--', N: '-.', O: '---', P: '.--.', Q: '--.-', R: '.-.', S: '...', T: '-', U: '..-', V: '...-', W: '.--', X: '-..-', Y: '-.--', Z: '--..', 0: '-----', 1: '.----', 2: '..---', 3: '...--', 4: '....-', 5: '.....', 6: '-....', 7: '--...', 8: '---..', 9: '----.' };
const KMORSE = { ㄱ: '.-..', ㄴ: '..-.', ㄷ: '-...', ㄹ: '...-', ㅁ: '--', ㅂ: '.--', ㅅ: '--.', ㅇ: '-.-', ㅈ: '.--.', ㅊ: '-.-.', ㅋ: '-..-', ㅌ: '--..', ㅍ: '---', ㅎ: '.---', ㅏ: '.', ㅑ: '..', ㅓ: '-', ㅕ: '...', ㅗ: '.-', ㅛ: '-.', ㅜ: '....', ㅠ: '.-.', ㅡ: '-..', ㅣ: '..-', ㅐ: '--.-', ㅔ: '-.--' };
const CHO = [...'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ'], JUNG = [...'ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ'], JONG = ['', ...'ㄱㄲㄳㄴㄵㄶㄷㄹㄺㄻㄼㄽㄾㄿㅀㅁㅂㅄㅅㅆㅇㅈㅊㅋㅌㅍㅎ'];
const SPLIT = { ㄲ: 'ㄱㄱ', ㄸ: 'ㄷㄷ', ㅃ: 'ㅂㅂ', ㅆ: 'ㅅㅅ', ㅉ: 'ㅈㅈ', ㄳ: 'ㄱㅅ', ㄵ: 'ㄴㅈ', ㄶ: 'ㄴㅎ', ㄺ: 'ㄹㄱ', ㄻ: 'ㄹㅁ', ㄼ: 'ㄹㅂ', ㄽ: 'ㄹㅅ', ㄾ: 'ㄹㅌ', ㄿ: 'ㄹㅍ', ㅀ: 'ㄹㅎ', ㅄ: 'ㅂㅅ', ㅒ: 'ㅑㅣ', ㅖ: 'ㅕㅣ', ㅘ: 'ㅗㅏ', ㅙ: 'ㅗㅐ', ㅚ: 'ㅗㅣ', ㅝ: 'ㅜㅓ', ㅞ: 'ㅜㅔ', ㅟ: 'ㅜㅣ', ㅢ: 'ㅡㅣ' };
const JOIN = Object.fromEntries(Object.entries(SPLIT).map(([a, b]) => [b, a]));
const flip = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [v, k]));
const REV = { en: flip(MORSE), ko: { ...flip(KMORSE), ...Object.fromEntries([...'0123456789'].map((d) => [MORSE[d], d])) } };
function jamo(ch) {
  const n = ch.charCodeAt(0) - 0xac00;
  const p = n >= 0 && n < 11172 ? [CHO[Math.floor(n / 588)], JUNG[Math.floor((n % 588) / 28)], JONG[n % 28]] : [ch];
  return p.filter(Boolean).flatMap((c) => [...(SPLIT[c] || c)]);
}
/** 풀어 쓴 자모를 글자로 모은다. 모음 앞 자음 하나는 다음 글자의 첫소리로 본다. */
function compose(str) {
  const isV = (c) => JUNG.includes(c), isC = (c) => CHO.includes(c), a = [...str];
  let out = '', i = 0;
  while (i < a.length) {
    if (!isV(a[i]) && !isC(a[i])) { out += a[i++]; continue; }
    let c = null;
    if (isC(a[i])) { c = a[i]; if (a[i + 1] === c && JOIN[c + c] && isV(a[i + 2])) { c = JOIN[c + c]; i++; } i++; if (!isV(a[i])) { out += c; continue; } }
    let v = a[i++]; if (isV(a[i]) && JOIN[v + a[i]]) v = JOIN[v + a[i++]];
    if (!c) { out += v; continue; }
    let n = 0; while (isC(a[i + n])) n++;
    const take = isV(a[i + n]) ? n - 1 : n; let j = '';
    if (take >= 2 && JOIN[a[i] + a[i + 1]] && JONG.includes(JOIN[a[i] + a[i + 1]])) { j = JOIN[a[i] + a[i + 1]]; i += 2; } else if (take >= 1 && JONG.includes(a[i])) j = a[i++];
    out += String.fromCharCode(0xac00 + CHO.indexOf(c) * 588 + JUNG.indexOf(v) * 28 + JONG.indexOf(j));
  }
  return out;
}
const toMorse = (t) => t.trim().toUpperCase().split(/\s+/).map((w) => [...w].flatMap(jamo).map((c) => MORSE[c] || KMORSE[c] || c).join(' ')).join(' / ');
const fromMorse = (t, l) => t.trim().split(/\s*\/\s*|\n+/).map((w) => { const s = w.trim().split(/\s+/).map((k) => (k ? REV[l][k] || '?' : '')).join(''); return l === 'ko' ? compose(s) : s; }).join(' ');
const mapAZ = (t, f) => t.replace(/[a-z]/gi, (c) => { const b = c <= 'Z' ? 65 : 97; return String.fromCharCode(b + ((f(c.charCodeAt(0) - b) % 26) + 26) % 26); });
const caesar = (t, k) => mapAZ(t, (i) => i + k), atbash = (t) => mapAZ(t, (i) => 25 - i);

/* ═════ 모스 소리: 오디오 시계로 예약하고 등과 테이프는 같은 시계를 읽는다 ═════ */
const sender = { marks: [], t0: 0, end: 0, nodes: [], on: false };
function playMorse(code, unit = 0.085, done) {
  stopMorse(); const c = audio.ensure(); if (!c) return;
  let t = 0; const M = [];
  for (const word of code.split(/\s*\/\s*/)) { for (const ch of word.trim().split(/\s+/)) { for (const s of ch) { if (s !== '.' && s !== '-') continue; const d = s === '.' ? unit : unit * 3; M.push([t, d]); t += d + unit; } t += unit * 2; } t += unit * 4; }
  const o = c.createOscillator(), g = c.createGain(), T = c.currentTime + 0.25; o.frequency.value = 640; g.gain.value = 0;
  for (const [a, d] of M) { g.gain.setTargetAtTime(0.16, T + a, 0.003); g.gain.setTargetAtTime(0, T + a + d, 0.004); }
  o.connect(g).connect(audio.master); o.start(); o.stop(T + t + 0.2);
  const hiss = audio.noise({ dur: 0.01, gain: 0.0001 }); void hiss;
  Object.assign(sender, { marks: M, t0: T, end: T + t, nodes: [o], on: true, done, unit });
}
function stopMorse() { sender.nodes.forEach((o) => { try { o.stop(); } catch { /* 이미 멈춤 */ } }); const d = sender.done; Object.assign(sender, { on: false, nodes: [], done: null }); d?.(); }

/* ═════ 전건 ═════ */
const key = { down: false, at: 0, up: 0, unit: 0.12, sym: '', text: '', osc: null, marks: [], gapped: true };
$('#key-svg').innerHTML = `
<defs><linearGradient id="br" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f4d98c"/><stop offset=".45" stop-color="#c1933a"/><stop offset="1" stop-color="#7d5718"/></linearGradient><linearGradient id="wd" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#6b3f22"/><stop offset="1" stop-color="#3d2110"/></linearGradient><radialGradient id="hl"><stop offset="0" stop-color="#ffe9a0" stop-opacity=".95"/><stop offset="1" stop-color="#ffb52e" stop-opacity="0"/></radialGradient></defs>
<rect x="14" y="128" width="432" height="66" rx="9" fill="url(#wd)" stroke="#1f1008" stroke-width="3"/><path d="M22 140h416" stroke="#a06a3c" stroke-width="2" opacity=".6"/>
<rect x="46" y="116" width="330" height="15" rx="4" fill="url(#br)" stroke="#4b3208" stroke-width="2"/>
<rect x="82" y="96" width="20" height="24" fill="url(#br)" stroke="#4b3208" stroke-width="2"/>
<path d="M210 118l8-46h30l8 46z" fill="url(#br)" stroke="#4b3208" stroke-width="2"/>
<g class="lever"><rect x="52" y="80" width="312" height="15" rx="7" fill="url(#br)" stroke="#4b3208" stroke-width="2"/><rect x="336" y="66" width="12" height="52" rx="3" fill="url(#br)" stroke="#4b3208" stroke-width="2"/><rect x="90" y="54" width="9" height="28" fill="#4b3208"/><ellipse cx="94" cy="50" rx="50" ry="11" fill="#171210"/><ellipse cx="94" cy="44" rx="44" ry="9" fill="#3b312b"/><ellipse cx="86" cy="42" rx="22" ry="3.4" fill="#7b6d62"/></g>
<circle cx="233" cy="88" r="10" fill="url(#br)" stroke="#4b3208" stroke-width="2"/><path d="M227 88h12" stroke="#4b3208" stroke-width="3"/>
<circle class="halo" cx="412" cy="96" r="62" fill="url(#hl)"/><rect x="400" y="114" width="24" height="17" fill="url(#br)" stroke="#4b3208" stroke-width="2"/><path class="bulb" d="M402 114c-10-10-10-34 10-34s20 24 10 34z" stroke="#4b3208" stroke-width="2"/>`;
const keyEl = $('#key');
function keyDown() {
  if (key.down) return; const c = audio.ensure(); if (!c) return;
  stopMorse(); key.down = true; key.at = c.currentTime; keyEl.classList.add('is-down', 'is-lit'); haptic(6);
  audio.noise({ dur: 0.02, freq: 2600, gain: 0.12, q: 2 });
  const o = c.createOscillator(), g = c.createGain(); o.frequency.value = 640; g.gain.value = 0; g.gain.setTargetAtTime(0.16, c.currentTime, 0.003); o.connect(g).connect(audio.master); o.start(); key.osc = [o, g];
}
function keyUp() {
  if (!key.down) return; const t = audio.now, d = t - key.at; key.down = false; key.up = t; key.gapped = false; keyEl.classList.remove('is-down', 'is-lit');
  const [o, g] = key.osc; g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(0, t, 0.004); o.stop(t + 0.05); audio.noise({ dur: 0.015, freq: 1700, gain: 0.08, q: 2 });
  const dash = d > key.unit * 2; key.marks.push([key.at, d]); if (key.marks.length > 60) key.marks.shift();
  key.unit = clamp(key.unit * 0.75 + (dash ? d / 3 : d) * 0.25, 0.06, 0.22); key.sym += dash ? '-' : '.'; onKey();
}
keyEl.addEventListener('pointerdown', (e) => { e.preventDefault(); keyEl.setPointerCapture(e.pointerId); keyEl.focus({ preventScroll: true }); keyDown(); });
for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) keyEl.addEventListener(n, keyUp);
keyEl.addEventListener('contextmenu', (e) => e.preventDefault()); keyEl.addEventListener('blur', keyUp);
keyEl.addEventListener('keydown', (e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); if (!e.repeat) keyDown(); } });
keyEl.addEventListener('keyup', (e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); keyUp(); } });
function keyTick() {
  if (key.down || !key.sym && key.gapped) return; const gap = audio.now - key.up;
  if (key.sym && gap > key.unit * 2.4 + 0.12) { key.text += (REV[view === 'tool' ? T.lang : 'en'][key.sym] || '?'); const s = key.sym; key.sym = ''; onLetter(s); }
  else if (!key.sym && gap > key.unit * 7 + 0.35) { key.gapped = true; if (view === 'tool' && T.mode === 'morse') { inp.value = inp.value.replace(/\s*\/?\s*$/, '') + ' / '; update(); } }
}

/* 종이테이프 */
const tape = $('#tape'), tx = tape.getContext('2d'), tv = fitCanvas(tape, { ctx: tx });
function drawTape() {
  const { w, h } = tv; tx.clearRect(0, 0, w, h); const y = h * 0.16, H = h * 0.68, now = audio.now;
  const g = tx.createLinearGradient(0, y, 0, y + H); g.addColorStop(0, '#fbf0d0'); g.addColorStop(0.5, '#f3e4ba'); g.addColorStop(1, '#d8c391'); tx.fillStyle = g; tx.fillRect(0, y, w, H);
  tx.fillStyle = 'rgba(90,60,20,.18)'; for (let i = 0; i < 40; i++) { const x = (((i * 47 - (sender.on || key.down ? now * 90 : 0)) % (w + 47)) + w + 47) % (w + 47) - 10; tx.fillRect(x, y + 4, 9, 2); tx.fillRect(x, y + H - 6, 9, 2); }
  tx.fillStyle = '#17294d'; const my = y + H / 2 - 7;
  if (view !== 'tool' && CASES[view].type === 'listen' || sender.on) { // 받은 신호 전체를 한 줄에
    const code = view === 'tool' ? '' : toMorse(CASES[view].answer), M = sender.on ? sender.marks : layoutMarks(code), end = M.length ? M.at(-1)[0] + M.at(-1)[1] : 1;
    const fit = Math.min((w - 40) / end, 150), px = sender.on && end * 90 > w - 40 && view === 'tool' ? 90 : fit, head = sender.on ? now - sender.t0 : 1e9, off = px === 90 ? Math.max(0, head * px - w * 0.7) : 0, x0 = px === 90 ? 20 : (w - end * px) / 2;
    for (const [a, d] of M) { if (head < a) break; tx.beginPath(); tx.roundRect(x0 + a * px - off, my, Math.min(d, head - a) * px, 14, 3); tx.fill(); }
    if (sender.on && head > 0 && head < end) { tx.fillStyle = '#9e2a1d'; tx.fillRect(x0 + head * px - off, y - 6, 3, H + 12); }
  } else { // 전건이 지금 찍는 신호
    const px = 110, X = w * 0.8, moving = key.down || now - key.up < 1.6, ref = moving ? now : key.up + 1.6;
    for (const [a, d] of key.marks) { const x = X - (ref - a) * px; if (x + d * px > -20) { tx.beginPath(); tx.roundRect(x, my, Math.max(4, d * px), 14, 3); tx.fill(); } }
    if (key.down) { tx.beginPath(); tx.roundRect(X - (now - key.at) * px, my, Math.max(4, (now - key.at) * px), 14, 3); tx.fill(); }
    tx.fillStyle = '#6d5b3f'; tx.fillRect(X - 1, y - 8, 4, H + 16); tx.beginPath(); tx.moveTo(X - 9, y - 12); tx.lineTo(X + 11, y - 12); tx.lineTo(X + 1, my - 2); tx.fill();
  }
}
function layoutMarks(code, u = 0.085) { let t = 0; const M = []; for (const ch of code.split(/\s+/)) { for (const s of ch) { const d = s === '.' ? u : u * 3; M.push([t, d]); t += d + u; } t += u * 2; } return M; }

/* ═════ 원판 ═════ */
const W = { k: 0, a: 0, rev: false, f: 1 }, STEP = 360 / 26, wheel = $('#wheel');
{
  const at = (i, r) => { const a = ((i * STEP - 90) * Math.PI) / 180; return [Math.cos(a) * r, Math.sin(a) * r]; };
  const ring = (r, size, rev, fill) => Array.from({ length: 26 }, (_, j) => { const p = rev ? -j : j, [x, y] = at(p, r); return `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" transform="rotate(${p * STEP} ${x.toFixed(1)} ${y.toFixed(1)})" text-anchor="middle" dominant-baseline="central" font-size="${size}" fill="${fill}">${String.fromCharCode(65 + j)}</text>`; }).join('');
  const ticks = (a, b, c) => Array.from({ length: 26 }, (_, i) => { const [x, y] = at(i + 0.5, a), [u, v] = at(i + 0.5, b); return `<path d="M${x.toFixed(1)} ${y.toFixed(1)}L${u.toFixed(1)} ${v.toFixed(1)}" stroke="${c}" stroke-width="1.4"/>`; }).join('');
  wheel.innerHTML = `<defs><radialGradient id="g1" cx=".38" cy=".3" r=".85"><stop offset="0" stop-color="#f8e3a0"/><stop offset=".5" stop-color="#c99a40"/><stop offset="1" stop-color="#805a1c"/></radialGradient><radialGradient id="g2" cx=".4" cy=".32" r=".8"><stop offset="0" stop-color="#fdf4d8"/><stop offset="1" stop-color="#dcc592"/></radialGradient><radialGradient id="g3" cx=".4" cy=".32" r=".8"><stop offset="0" stop-color="#33502f"/><stop offset="1" stop-color="#1c2f1b"/></radialGradient></defs>
  <g font-family="Nanum Gothic Coding, monospace" font-weight="700"><circle r="206" fill="url(#g1)" stroke="#4a3208" stroke-width="3"/><circle r="190" fill="none" stroke="#5a3c0c" stroke-width="1.2" opacity=".6"/>${ticks(198, 206, '#4a3208')}${ticks(138, 190, '#8a6420')}${ring(166, 29, false, '#2b1a05')}
  <path d="M0 -209l-9 -1 9 17 9 -17z" fill="#9e2a1d" stroke="#3b0d07"/>
  <g id="inner"><g id="face"></g></g></g>`;
  const faces = (rev) => `<circle r="137" fill="url(#${rev ? 'g3' : 'g2'})" stroke="#4a3208" stroke-width="2.5"/>${ticks(96, 136, rev ? '#5d7a58' : '#c2a565')}${ring(117, 26, rev, rev ? '#f4e6b8' : '#12305c')}<circle r="93" fill="none" stroke="${rev ? '#5d7a58' : '#c2a565'}" stroke-width="1.5"/>
  <text y="-52" text-anchor="middle" font-size="15" font-family="Gothic A1, sans-serif" fill="${rev ? '#f4e6b8' : '#5f4d38'}">${rev ? '뒷면: 거꾸로 된 순서' : '앞면: 원래 글자'}</text><circle r="24" fill="url(#g1)" stroke="#4a3208" stroke-width="2"/><path d="M-13 0h26" stroke="#4a3208" stroke-width="5"/><path d="M0 -92v14" stroke="#9e2a1d" stroke-width="4"/>`;
  W.paint = () => { $('#face').innerHTML = faces(W.rev); }; W.paint();
}
const mod = (n) => ((n % 26) + 26) % 26;
function setK(k, quiet) {
  if (view === 'tool' && T.mode === 'atbash') return;
  if (mod(k) === mod(W.k) && !quiet) { W.k = k; return; } W.k = k; if (!quiet) { audio.noise({ dur: 0.025, freq: 2100, gain: 0.22, q: 3 }); haptic(4); }
  wheel.setAttribute('aria-valuenow', mod(k)); wheel.setAttribute('aria-valuetext', `암호 A는 원래 글자 ${plain(0)}`); paintStrip();
  if (view === 'tool' && T.mode === 'caesar') { sh.value = mod(k); update(true); }
}
const plain = (c) => String.fromCharCode(65 + mod(W.rev ? W.k - c : c - W.k));
let grab = null;
const angOf = (e) => { const r = wheel.getBoundingClientRect(); return (Math.atan2(e.clientY - r.top - r.height / 2, e.clientX - r.left - r.width / 2) * 180) / Math.PI; };
wheel.addEventListener('pointerdown', (e) => { audio.ensure(); wheel.setPointerCapture(e.pointerId); grab = { a: angOf(e), sum: W.k * STEP }; });
wheel.addEventListener('pointermove', (e) => { if (!grab) return; const a = angOf(e); let d = a - grab.a; if (d > 180) d -= 360; if (d < -180) d += 360; grab.a = a; grab.sum += d; setK(Math.round(grab.sum / STEP)); });
for (const n of ['pointerup', 'pointercancel']) wheel.addEventListener(n, () => { grab = null; });
wheel.addEventListener('keydown', (e) => { const d = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key]; if (d) { e.preventDefault(); audio.ensure(); setK(W.k + d); } });
$('#w-l').onclick = () => { audio.ensure(); setK(W.k - 1); }; $('#w-r').onclick = () => { audio.ensure(); setK(W.k + 1); };
$('#w-f').onclick = () => { audio.ensure(); W.f = -1; audio.noise({ dur: 0.1, freq: 900, gain: 0.25 }); W.rev = !W.rev; setTimeout(() => { W.paint(); paintStrip(); }, reduced() ? 0 : 130); };

/* ═════ 사건 ═════ */
const CASES = [
  { type: 'disc', name: '다리 위의 전문', k: 7, plain: 'MEET AT THE BRIDGE', ko: '다리에서 만나자는', story: '새벽 두 시, 요원 제비의 전문이 잡혔어요. 제비는 알파벳을 몇 칸씩 밀어 적어요.\n안쪽 원판을 돌려 아래 줄이 말이 되는 자리를 찾으세요.', hint: '세 글자짜리 낱말은 THE일 때가 많아요.' },
  { type: 'listen', name: '눈 속의 발신음', answer: '기차', story: '다리에는 아무도 없었어요. 대신 무전기가 한글 모스로 두 글자를 보내요.\n테이프의 점과 선을 부호표와 맞춰 보세요.', hint: '첫 신호는 점, 선, 점, 점. 부호표의 ㄱ이에요. 자음과 모음이 번갈아 나와요.', done: '기차. 제비는 기차를 타고 있어요.' },
  { type: 'key', name: '알아들었다는 답', send: 'OK', story: '제비가 응답을 기다려요. 전건을 눌러 OK를 보내 주세요.\n짧게 누르면 점, 길게 누르면 선이에요. 글자 사이는 잠깐 쉬어요.', hint: 'O는 선 셋, K는 선 점 선이에요. 틀려도 이어서 다시 치면 돼요.', done: '제비가 짧은 신호로 답했어요. 교신이 이어져요.' },
  { type: 'disc', name: '거울 속의 승강장', rev: true, k: 25, plain: 'SECOND PLATFORM', ko: '두 번째 승강장이라는', story: '이번에는 몇 칸을 밀어도 말이 되지 않아요. 전문 귀퉁이에 작은 거울이 그려져 있어요.\n안쪽 원판을 뒤집어 보세요.', hint: '거울 암호에서는 A와 Z, B와 Y가 서로 바뀌어요. 뒤집은 뒤 바깥 A 아래에 Z가 오게 돌리세요.' },
  { type: 'punch', name: '마지막 천공 테이프', answer: 'SNOW', story: '역무원이 천공 테이프를 건네요. 한 줄이 한 글자이고, 뚫린 자리의 수를 더하면 알파벳 순서가 돼요. A는 1, Z는 26이에요.\n제비에게 건넬 암구호를 읽어 주세요.', hint: '첫 줄은 16과 2와 1이 뚫렸으니 19, 열아홉째 글자 S예요.', done: '승강장에 눈이 내려요. 암구호를 들은 제비가 모자를 벗고 웃어요.\n다섯 사건을 모두 풀었어요.' }
];
const solved = new Set(lab?.load()['cipher-lab']?.solved || []);
let view = 0, right = false;
const tabs = $('#tabs');
CASES.forEach((c, i) => tabs.append(Object.assign(document.createElement('button'), { type: 'button', className: 'tab', textContent: `${i + 1}호`, onclick: () => { audio.ensure(); open(i); } })));
tabs.append(Object.assign(document.createElement('button'), { type: 'button', className: 'tab tab--tool', textContent: '변환 도구', onclick: () => { audio.ensure(); open('tool'); } }));
function paintTabs() { [...tabs.children].forEach((b, i) => { b.setAttribute('aria-current', String(i === view || (i === 5 && view === 'tool'))); if (i < 5) { b.classList.toggle('is-done', solved.has(i)); b.setAttribute('aria-label', `사건 ${i + 1} ${CASES[i].name}${solved.has(i) ? ' 해독함' : ''}`); } }); }
const btn = (label, fn, go) => Object.assign(document.createElement('button'), { type: 'button', className: `k-btn${go ? ' k-btn--go' : ''}`, textContent: label, onclick: fn });
function open(v) {
  stopMorse(); view = v; right = false; Object.assign(key, { sym: '', text: '', marks: [], gapped: true }); $('#heard').textContent = ''; keyEl.classList.remove('is-lit');
  const t = v === 'tool', c = CASES[v]; $('#folder').hidden = t; $('#tool').hidden = !t; $('#stamp').hidden = true;
  $('#disc').hidden = t ? !['caesar', 'atbash'].includes(T.mode) : c.type !== 'disc'; $('.desk').classList.toggle('is-solo', t && T.mode === 'binary'); $('#punch').hidden = t || c.type !== 'punch'; $('#radio').hidden = t ? T.mode !== 'morse' : !['listen', 'key'].includes(c.type);
  keyEl.hidden = !t && c.type !== 'key'; paintTabs(); paintChart();
  if (t) { $('#w-f').hidden = true; W.rev = T.mode === 'atbash'; W.k = W.rev ? 25 : +sh.value; $('#disc .k-row').hidden = W.rev; W.paint(); update(); return; }
  $('#disc .k-row').hidden = false;
  $('#file').textContent = `가상 사건 ${v + 1}호  1962년 12월`; $('#title').textContent = c.name; $('#story').textContent = c.story; $('#note').textContent = '';
  $('#answer').hidden = !c.answer; $('#ans').value = ''; $('#chart').open = c.type === 'listen';
  const acts = [btn('힌트 보기', () => { $('#note').textContent = c.hint; })];
  if (c.type === 'listen') acts.unshift(btn('신호 듣기', () => (sender.on ? stopMorse() : playMorse(toMorse(c.answer), 0.12)), true));
  $('#acts').replaceChildren(...acts); $('#acts').classList.toggle('only', acts.length === 1);
  W.rev = false; W.paint(); $('#w-f').hidden = !c.rev; $('#strip').className = 'strip'; $('#strip').innerHTML = '';
  if (c.type === 'disc') { setK(0, true); W.a = 0; } if (c.type === 'punch') drawPunch(c.answer);
}
const cipherOf = (c) => (c.rev ? atbash(c.plain) : caesar(c.plain, c.k));
let hold = 0;
function paintStrip() {
  const c = CASES[view]; if (!c || c.type !== 'disc') return; const s = $('#strip'), text = cipherOf(c);
  if (!s.children.length) s.innerHTML = text.split(' ').map((w) => `<span class="word">${[...w].map((ch) => `<span class="cell"><i>${ch}</i><b></b></span>`).join('')}</span>`).join('');
  const L = [...text.replace(/ /g, '')]; $$('.cell', s).forEach((el, i) => { const p = plain(L[i].charCodeAt(0) - 65), b = el.lastChild; if (b.textContent !== p) { b.textContent = p; el.classList.remove('flip'); void el.offsetWidth; el.classList.add('flip'); } });
  s.setAttribute('aria-label', [...text].map((ch) => (ch === ' ' ? ' ' : plain(ch.charCodeAt(0) - 65))).join('')); hold = 0;
}
const isRight = () => { const c = CASES[view]; return c?.type === 'disc' && W.rev === !!c.rev && mod(W.k) === c.k; };
function solve(msg) {
  if (right) return; right = true; solved.add(view); lab?.record({ solved: [...solved] }); paintTabs(); $('#strip').classList.add('is-right');
  $('#stamp').hidden = false; audio.noise({ dur: 0.11, freq: 230, gain: 0.8 }); audio.tone({ freq: 95, dur: 0.16, gain: 0.3 }); [523, 659, 784].forEach((f, i) => audio.tone({ freq: f, type: 'triangle', at: audio.now + 0.25 + i * 0.1, dur: 0.5, gain: 0.07, send: 0.5 })); haptic(30);
  $('#note').textContent = msg; const i = view; $('#acts').classList.remove('only');
  $('#acts').replaceChildren(i < 4 ? btn(`${i + 2}호 사건 열기`, () => open(i + 1), true) : btn('사건 결과 공유하기', () => lab?.share({ title: '비밀 암호 해독기', text: `감청실의 암호 ${solved.size}개를 풀었어요.` }), true), btn('다시 풀기', () => open(i)));
}
$('#answer').addEventListener('submit', (e) => {
  e.preventDefault(); audio.ensure(); const c = CASES[view], v = $('#ans').value.trim().toUpperCase().replace(/\s/g, ''); if (!v) return;
  if (v === c.answer) { $('#ans').blur(); solve(c.done); } else { $('#note').textContent = '아직 맞지 않아요. 부호를 하나씩 다시 짚어 보세요.'; const f = $('#answer'); f.classList.remove('shake'); void f.offsetWidth; f.classList.add('shake'); audio.tone({ freq: 160, type: 'triangle', dur: 0.2, gain: 0.12 }); }
});
function onKey() { $('#heard').textContent = view === 'tool' ? key.sym.replace(/\./g, '· ').replace(/-/g, '– ') : `${key.text}${key.sym ? ` ${key.sym.replace(/\./g, '· ').replace(/-/g, '– ')}` : ''}`; }
function onLetter(sym) {
  key.text = key.text.slice(-12);
  if (view === 'tool') { if (!T.dec) setDir(true); if (inp.dataset.key !== '1') { inp.value = ''; inp.dataset.key = '1'; } inp.value += `${inp.value && !/\s$/.test(inp.value) ? ' ' : ''}${sym}`; update(true); $('#heard').textContent = REV[T.lang][sym] || '?'; return; }
  onKey(); const c = CASES[view]; if (c.type === 'key' && !right && key.text.endsWith(c.send)) solve(c.done); else if (c.type === 'key' && !right) $('#note').textContent = key.text.endsWith('O') ? 'O를 보냈어요. 이제 K, 선 점 선이에요.' : `방금 친 글자는 ${key.text.at(-1) === '?' ? '부호표에 없어요' : `${ye(key.text.at(-1))}`}. O는 선 셋이에요.`;
}
function paintChart() {
  const ko = view === 'tool' ? T.lang === 'ko' || !T.dec : CASES[view].type === 'listen', list = view === 'tool' && !T.dec ? { ...KMORSE, ...MORSE } : ko ? KMORSE : MORSE;
  $('#chart-in').innerHTML = Object.entries(list).map(([c, m]) => `<span>${c}<em aria-label="${m.replace(/\./g, '점 ').replace(/-/g, '선 ')}">${[...m].map((s) => `<i class="${s === '-' ? 'd' : ''}"></i>`).join('')}</em></span>`).join('');
}
function drawPunch(word) {
  const X = [92, 160, 256, 324, 392], V = [16, 8, 4, 2, 1], H = 96, top = 70, h = top + word.length * H + 34, r = rng(2);
  let e1 = 'M30 9', e2 = ''; for (let x = 30; x <= 454; x += 14) e1 += `L${x} ${6 + r() * 10}`; for (let x = 454; x >= 30; x -= 14) e2 += `L${x} ${h - 6 - r() * 10}`;
  const rows = [...word].map((ch, i) => { const n = ch.charCodeAt(0) - 64, y = top + i * H + H / 2; return `<g class="row" data-i="${i}"><rect class="hl" x="36" y="${y - H / 2 + 5}" width="412" height="${H - 10}" fill="rgba(158,42,29,.16)"/><rect x="36" y="${y - H / 2}" width="412" height="${H}" fill="transparent"/>${V.map((v, k) => (n & v ? `<circle cx="${X[k]}" cy="${y}" r="20" fill="#1d0f07"/><path d="M${X[k] - 17} ${y - 10}a20 20 0 0 1 34 0" fill="none" stroke="#a88a50" stroke-width="3"/>` : '')).join('')}</g>`; }).join('');
  let feed = ''; for (let y = 34; y < h - 14; y += 24) feed += `<circle cx="208" cy="${y}" r="5.5" fill="#1d0f07"/>`;
  $('#punch').innerHTML = `<svg viewBox="0 0 484 ${h}" role="img" aria-label="천공 테이프 ${word.length}줄"><path d="${e1}${e2}Z" fill="#e7cf8e"/><path d="${e1}${e2}Z" fill="none" stroke="#b79a55" stroke-width="2"/>${V.map((v, k) => `<text x="${X[k]}" y="48" text-anchor="middle" font-size="24" font-weight="700" font-family="Nanum Gothic Coding, monospace" fill="#5b4316">${v}</text>`).join('')}${feed}${rows}</svg>`;
  $$('.row', $('#punch')).forEach((g) => g.addEventListener('click', () => { audio.ensure(); $$('.row', $('#punch')).forEach((o) => o.classList.toggle('is-on', o === g)); audio.noise({ dur: 0.03, freq: 1500, gain: 0.15 }); $('#note').textContent = `${+g.dataset.i + 1}번째 줄을 짚었어요. 뚫린 자리의 수를 더해 보세요.`; }));
}

/* ═════ 변환 도구 ═════ */
const T = { mode: 'morse', dec: false, lang: 'ko' }, inp = $('#inp'), out = $('#out'), sh = $('#shift');
function update(keepPlay) {
  if (!keepPlay) stopMorse(); const t = inp.value, k = +sh.value; let r = '';
  if (T.mode === 'morse') r = T.dec ? fromMorse(t, T.lang) : toMorse(t);
  else if (T.mode === 'caesar') r = caesar(t, T.dec ? -k : k);
  else if (T.mode === 'atbash') r = atbash(t);
  else r = T.dec ? new TextDecoder().decode(new Uint8Array((t.replace(/[^01]/g, '').match(/.{8}/g) || []).map((b) => parseInt(b, 2)))) : [...new TextEncoder().encode(t)].map((b) => b.toString(2).padStart(8, '0')).join(' ');
  out.textContent = r; $('#sh-v').textContent = k; $('#shift-row').hidden = T.mode !== 'caesar'; $('#b-brute').hidden = T.mode !== 'caesar'; $('#b-play').hidden = T.mode !== 'morse'; $('#lang').hidden = T.mode !== 'morse' || !T.dec;
  $$('[data-m]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.m === T.mode))); $$('[data-l]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.l === T.lang))); $('#d-enc').setAttribute('aria-pressed', String(!T.dec)); $('#d-dec').setAttribute('aria-pressed', String(T.dec));
  $('#in-l').textContent = T.dec ? (T.mode === 'morse' ? '모스 부호. 글자는 한 칸, 낱말은 / 로 나눠요' : '암호') : '원래 글'; $('#out-l').textContent = T.dec ? (T.mode === 'morse' && T.lang === 'ko' ? '원래 글. 된소리는 다르게 풀릴 수 있어요' : '원래 글') : T.mode === 'caesar' || T.mode === 'atbash' ? '암호. 영문자만 바뀌어요' : '암호';
}
function setDir(d) { T.dec = d; paintChart(); update(true); }
$$('[data-m]').forEach((b) => { b.onclick = () => { T.mode = b.dataset.m; if ((T.mode === 'caesar' || T.mode === 'atbash') && !/[a-z]/i.test(inp.value)) { inp.value = 'HELLO WONDER LAB'; T.dec = false; } open('tool'); }; });
$$('[data-l]').forEach((b) => { b.onclick = () => { T.lang = b.dataset.l; paintChart(); update(); }; });
$('#d-enc').onclick = () => setDir(false); $('#d-dec').onclick = () => setDir(true);
inp.oninput = () => { inp.dataset.key = ''; update(); }; sh.oninput = () => { audio.ensure(); setK(+sh.value); update(); };
$('#b-play').onclick = () => { if (sender.on) stopMorse(); else { $('#b-play').textContent = '멈추기'; playMorse(T.dec ? inp.value : out.textContent, 0.08, () => { $('#b-play').textContent = '소리로 듣기'; keyEl.classList.remove('is-lit'); }); } };
$('#b-brute').onclick = () => { out.textContent = Array.from({ length: 25 }, (_, i) => `${String(i + 1).padStart(2, ' ')}칸  ${caesar(inp.value, -(i + 1))}`).join('\n'); };
$('#b-swap').onclick = () => { inp.value = out.textContent; if (T.mode === 'morse' && !T.dec) T.lang = /[A-Z]/i.test(inp.dataset.src || '') ? 'en' : T.lang; setDir(!T.dec); };
$('#b-copy').onclick = async () => { const ok = await lab?.copyText(out.textContent); lab?.toast(ok ? '결과를 복사했어요.' : '복사하지 못했어요.', 1500); };

audio.bindMute($('#mute'));
loop({
  render(_, dt) {
    const target = W.k * STEP; W.a = damp(W.a, target, 22, dt); W.f = damp(W.f, 1, 11, dt);
    if (!$('#disc').hidden) $('#inner').setAttribute('transform', `rotate(${W.a.toFixed(2)}) scale(${Math.max(0.02, Math.abs(W.f)).toFixed(3)} 1)`);
    if (view !== 'tool' && !right && !grab && isRight()) { hold += dt; if (hold > 0.45) { const c = CASES[view]; solve(`${c.plain}. ${c.ko} 뜻이에요.`); } }
    if (sender.on) { const h = audio.now - sender.t0; keyEl.classList.toggle('is-lit', sender.marks.some(([a, d]) => h >= a && h < a + d)); if (audio.now > sender.end) stopMorse(); }
    keyTick(); if (!$('#radio').hidden) drawTape();
  }
});
window.__lab = { compose, toMorse, fromMorse, key, get s() { return { view, right, k: mod(W.k), rev: W.rev, solved: [...solved], text: key.text, out: out.textContent, playing: sender.on }; } };
const first = CASES.findIndex((_, i) => !solved.has(i)); open(first < 0 ? 0 : first);
