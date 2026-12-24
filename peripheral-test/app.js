import { $, $$, clamp, lerp, damp, loop, fitCanvas, audio, reduced, haptic, rng, shader } from '../lib/kit.js';
import { fx } from '../lib/fx.js';
import { drawBoat, gull, whale } from './life.js';
const WL = window.WonderLab, SLUG = 'peripheral-test', RAD = Math.PI / 180;
const FLASH = .1, LEVEL = [1, .36, .13], WAVE = ['초저녁', '한밤', '안개 낀 밤'];
const S = { phase: 'idle', plan: [], i: 0, log: [], wait: 0, t0: 0, lit: null, calm: 0, beam: .6, marks: [], blink: 0, reveal: null, speed: 1, eye: 'r', bl: null, pxcm: 0, streak: 0, dawn: 0, count: 0 };
let W = 0, H = 0, cx0 = 0, cy0 = 0, vx = 0, vy = 0, P = [], Q = [], wh = null, gulls = [], spray = [], timers = [], trail = [], aim = null, spin = 0, aimT = 0, period = 1 / 60, mob = false;
const rnd = () => crypto.getRandomValues(new Uint32Array(1))[0] / 2 ** 32, shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const DIR = ['오른쪽', '오른쪽 아래', '아래', '왼쪽 아래', '왼쪽', '왼쪽 위', '위', '오른쪽 위'];
const mm = (() => { const v = +WL?.load?.()?.[SLUG]?.pxcm; return v > 20 && v < 80 ? v : 0; })();
const pxcm = () => S.pxcm || (mob ? 58 : 37.8);                     // CSS 1인치 = 96px (휴대폰은 흔한 크기로 어림)

/* ---------- 차례: 배 열두 척이 밝기마다 한 번씩, 아무도 답하지 않는 때가 밝기마다 한 번 ---------- */
export function makePlan() { return LEVEL.flatMap((_, w) => shuffle([...Array(12).keys(), -1]).map((b) => ({ b, w }))); }
export function tally(log) { const seen = log.filter((q) => q.b >= 0 && q.a === q.b), of = (f) => [seen.filter(f).length, log.filter((q) => q.b >= 0 && f(q)).length]; return { seen: seen.length, total: log.filter((q) => q.b >= 0).length, near: of((q) => q.b >= 8), far: of((q) => q.b < 8), wave: LEVEL.map((_, w) => of((q) => q.w === w)), empty: log.filter((q) => q.b < 0 && q.a >= 0).length }; }

/* ---------- 소리 ---------- */
let sea = null, seaD = null; const later = (f, t) => timers.push({ f, t: t / S.speed });
/* 파도 소리는 화면이 뜬 뒤 미리 계산해 둔다. 첫 터치에서 만들면 느린 폰이 멈칫한다 */
const makeSea = (n) => { const d = new Float32Array(n); let l = 0; for (let i = 0; i < n; i++) { l = l * .986 + (Math.random() * 2 - 1) * .014; d[i] = l * 9 * (.65 + .35 * Math.sin(i / n * 6.283)); } return d; }; setTimeout(() => { seaD = makeSea(48000 * 4); }, 700);
function startSea() { const c = audio.ensure(); if (!c || sea) return; seaD ||= makeSea(48000 * 4); const n = c.createBufferSource(), b = c.createBuffer(1, seaD.length, 48000), f = c.createBiquadFilter(), g = c.createGain(); b.copyToChannel(seaD, 0); f.type = 'lowpass'; f.frequency.value = 460; g.gain.setValueAtTime(.001, c.currentTime); g.gain.linearRampToValueAtTime(.14, c.currentTime + 1.2); n.buffer = b; n.loop = true; n.connect(f).connect(g).connect(audio.master); n.start(); sea = g; }
/* 배마다 종소리 높이가 다르다. 등대 불빛이 훑고 가면 가락이 된다 */
const PENTA = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24, 26], note = (i) => 294 * 2 ** (PENTA[clamp(i, 0, 11)] / 12), panAt = (x) => clamp((x - W / 2) / (W / 2), -.8, .8);
const sfx = { horn() { audio.tone({ freq: 98, type: 'sawtooth', cutoff: 420, dur: 1.5, attack: .2, gain: .1, send: .6 }); audio.tone({ freq: 147, type: 'triangle', dur: 1.4, attack: .2, gain: .05, send: .6 }); }, bell() { audio.tone({ freq: 660, dur: .5, gain: .05, send: .3 }); },
  ding(i, x, g = .06, at = 0) { const f = note(i) * (.997 + Math.random() * .006); [[1, 1, .9], [2.76, .34, .42], [5.4, .12, .2]].forEach(([m, k, d]) => audio.tone({ freq: f * m, at: audio.now + at, dur: d, gain: g * k, pan: panAt(x), send: .5 })); },
  ok(p, n = 1) { const f = 392 * 2 ** (PENTA[Math.min(n, 11)] / 12); audio.tone({ freq: f, type: 'triangle', dur: .16, gain: .12, pan: p, send: .35 }); audio.tone({ freq: f * 1.5, type: 'triangle', at: audio.now + .08, dur: .34, gain: .11, pan: p, send: .45 }); audio.tone({ freq: f * 3, at: audio.now + .16, dur: .5, gain: .035, pan: p, send: .6 }); },
  splash(x, g = .1) { audio.noise({ dur: .32, gain: g, freq: 900 + Math.random() * 500, slideTo: 420, pan: panAt(x), send: .25 }); audio.tone({ freq: 240 + Math.random() * 80, slideTo: 560, dur: .09, gain: g * .8, pan: panAt(x) }); },
  gull(x) { [0, .2, .36].forEach((d, i) => audio.tone({ freq: 1250 - i * 90, slideTo: 760, type: 'triangle', at: audio.now + d, dur: .13, gain: .05, pan: panAt(x), send: .4, cutoff: 3200 })); },
  snore(x) { audio.tone({ freq: 92, slideTo: 128, type: 'sawtooth', dur: .34, gain: .07, cutoff: 480, pan: panAt(x) }); audio.tone({ freq: 640, slideTo: 420, at: audio.now + .42, dur: .32, gain: .035, pan: panAt(x) }); },
  whale() { audio.tone({ freq: 150, slideTo: 265, dur: .9, attack: .25, gain: .13, send: .9 }); audio.tone({ freq: 265, slideTo: 118, at: audio.now + 1, dur: 1.1, attack: .12, gain: .12, send: .9 }); audio.noise({ at: audio.now + .75, dur: .7, gain: .1, freq: 2600, slideTo: 900, send: .4 }); },
  chord() { [196, 294, 392, 494, 587, 784].forEach((f, i) => audio.tone({ freq: f, type: 'triangle', at: audio.now + i * .05, dur: 1.8, attack: .03, gain: .06, send: .7, cutoff: 3000 })); }, no() { audio.tone({ freq: 196, slideTo: 131, type: 'triangle', dur: .26, gain: .1, cutoff: 700 }); audio.noise({ dur: .22, gain: .06, band: 'lowpass', freq: 500 }); } };

/* ---------- 등대 지키기 ---------- */
const show = (id, on) => { $(id).hidden = !on; };
function screen(name) { show('#head', name === 'idle'); show('#menu', name === 'idle'); show('#boats', name === 'test'); show('#mid', name === 'test'); show('#top', name === 'test' || name === 'blplay'); show('#res', name === 'res'); show('#blind', name === 'blind'); show('#blplay', name === 'blplay'); }
function start() { audio.ensure(); startSea(); sfx.horn(); S.plan = makePlan(); S.log = []; S.i = 0; S.marks = Array.from({ length: 12 }, () => [null, null, null]); S.phase = 'intro'; S.wait = 2.3; S.reveal = null; S.streak = 0; S.dawn = 0; timers = []; trail = []; wh = null; aim = null; Q.forEach((q) => { q.lift = 0; }); $('#say').textContent = '등대만 바라보세요'; $('#b-none').disabled = true; $('#prog').textContent = WAVE[0]; screen('test'); layout(); }
function arm() { S.phase = 'wait'; Q.forEach((q, i) => { q.x = P[i].x; q.y = P[i].y; q.lift = 0; }); wh = null; spray = []; S.wait = (.7 + rnd() * 1.1) / S.speed; $('#b-none').disabled = true; $('#say').textContent = '등대를 보세요'; $('#prog').textContent = `${WAVE[S.plan[S.i].w]} · ${S.i + 1} / ${S.plan.length}`; }
function flash(now) { S.phase = 'flash'; S.t0 = now; S.lit = S.plan[S.i]; S.blink = 1; sfx.bell(); }
function ask() { S.phase = 'ask'; S.lit = null; $('#say').textContent = '어느 배가 답했나요?'; $('#b-none').disabled = false; }
function answer(a) {
  if (S.phase !== 'ask') return; const q = S.plan[S.i], ok = a === q.b; S.log.push({ ...q, a }); if (q.b >= 0) S.marks[q.b][q.w] = ok;
  S.streak = ok ? S.streak + 1 : 0; const big = ok && S.streak % 5 === 0; if (ok) { sfx.ok(a < 0 ? 0 : clamp((P[a].x - cx0) / (W / 2), -1, 1), S.streak); haptic(9); if (a >= 0) hail(a); else pop(cx0, cy0 - 40, '맞아요'); if (big) later(leap, .35); } else { sfx.no(); fooled(a, q.b); }
  S.reveal = q.b >= 0 ? { b: q.b, ok, t: .5 } : null; $('#say').textContent = q.b < 0 ? (a < 0 ? '맞아요. 이번엔 아무도 답하지 않았어요' : '아무도 답하지 않았어요. 갈매기였어요') : ok ? (big ? `${S.streak}번 이어 맞혔어요` : '맞아요') : `${where(q.b)} 배였어요`;
  $('#b-none').disabled = true; S.i++; S.phase = 'gap'; S.wait = (big ? 2.5 : ok ? .8 : 1.35) / S.speed; const n = S.plan[S.i]; if (n && n.w !== q.w) { S.wait = 2.2 / S.speed; $('#say').textContent = n.w === 1 ? '밤이 깊어 불빛이 약해져요' : '안개가 껴서 더 흐려져요'; }
}
/* ---------- 답한 뒤에 벌어지는 일. 다음 불빛 전에는 모두 사라져 단서가 남지 않는다 ---------- */
const pop = (x, y, s, size = 24) => fx.pop(x, y, s, { color: '#ffe7b0', edge: 'rgba(5,22,30,.9)', size, font: '"Nanum Myeongjo", serif', life: .95 });
/** 맞힌 배: 등대 불빛이 배로 꺾이고, 어부가 두 팔을 흔든다 */
function hail(b) { const p = P[b]; Q[b].lift = 1; aim = Math.atan2((p.y - cy0 - 84 * scale()) * 1.35, p.x - cx0); aimT = .7; ripple(p.x, p.y, 1); fx.ring(p.x, p.y, { color: '#ffd98c', r: 70 * scale() + 14, width: 6 }); fx.burst(p.x, p.y, { kind: 'spark', colors: ['#ffd98c', '#fff3ce', '#f2b651'], n: 12 + Math.min(14, S.streak * 2), power: .8 }); pop(p.x, p.y - 22, S.streak > 1 ? `${S.streak}번째` : '여기예요', 21); sfx.ding(b, p.x, .05, .1); }
/** 헛짚은 배에서는 어부가 자고 있거나 갈매기가 날아오른다. 답했던 배는 손을 흔든다 */
function fooled(a, b) { if (a >= 0) { const p = P[a]; if (b < 0) { gulls.push({ x: p.x, y: p.y, t: 0 }, { x: p.x + 14, y: p.y + 6, t: -.12 }); sfx.gull(p.x); pop(p.x, p.y - 20, '끼룩', 21); } else { Q[a].nap = 1.1; sfx.snore(p.x); pop(p.x, p.y - 20, '쿨쿨', 21); } } if (b >= 0) later(() => { if (S.phase !== 'gap') return; Q[b].lift = 1; ripple(P[b].x, P[b].y, .8); sfx.ding(b, P[b].x, .04); }, .3); }
/** 다섯 번 이어 맞히면 고래가 떠올라 물을 뿜는다 */
function leap(at) { if (reduced()) { sfx.whale(); return; } const d = Math.random() < .5 ? 1 : -1, y = at?.y ?? cy0 + (H - 68 - cy0) * .5; wh = { d, x: at?.x ?? W / 2 - d * W * .3, y, a: d > 0 ? -.16 : Math.PI + .16, t: 0, L: Math.min(W * .62, 420), blow: 0 }; sfx.whale(); haptic([10, 60, 16]); }
function ripple(x, y, k = 1) { trail.unshift({ x, y, k, t: 0 }); trail.length = Math.min(trail.length, 8); }
const where = (b) => (b < 8 ? `${DIR[b]} 먼` : `${DIR[(b - 8) * 2]} 가까운`);
const angle = (px, cm) => Math.atan(px / pxcm() / cm) / RAD;
/** 다 지키고 나면 동이 트고, 알아챈 배들이 종을 치며 등대로 모인다 */
function finish() {
  if (reduced()) { S.dawn = 1; return results(); } S.phase = 'dawn'; S.wait = 4.2 / S.speed; S.count = 0; show('#mid', false); show('#top', false); sfx.horn(); const r = tally(S.log), k = Math.min(.09, 2.2 / Math.max(1, r.seen)); for (let i = 0; i < r.seen; i++) later(() => { S.count = i + 1; sfx.ding(i % 12, (i % 5) / 4 * W, .045 + i * .0008); }, .5 + i * k);
  Q.forEach((q, i) => { q.home = S.marks[i].some(Boolean); q.lift = 0; }); later(() => { sfx.chord(); fx.cheer({ kind: 'petal', colors: ['#ffd98c', '#ffb59a', '#fff0cc', '#f58f7a'], n: 70, sound: false }); if (r.seen >= 24) leap(); }, .7 + r.seen * k);
}
function results() {
  S.phase = 'res'; const r = tally(S.log), cm = mob ? 30 : 55, ex = angle(P[0].x - cx0, cm), ey = angle(cy0 - P[6].y, cm); WL?.record({ seen: r.seen }, (p, n) => !(p.seen >= n.seen)); S.sum = r; screen('res'); layout();
  $('#r-t').textContent = `불빛 ${r.total}번 중 ${r.seen}번을 알아챘어요`;
  const gap = r.near[0] / r.near[1] - r.far[0] / r.far[1]; $('#r-p').textContent = `가까운 배는 ${r.near[1]}번 중 ${r.near[0]}번, 먼 배는 ${r.far[1]}번 중 ${r.far[0]}번이에요. ${gap > .08 ? '가운데에서 멀수록 흐린 불빛을 놓치기 쉬워요.' : '이번엔 멀리 있는 배도 고르게 알아챘네요.'}${r.empty ? ` 아무도 답하지 않았을 때 ${r.empty}번 배를 짚었어요.` : ''}`;
  $('#r-f').textContent = `배 옆의 점 세 개는 초저녁, 한밤, 안개 낀 밤 순서예요. 화면에서 ${cm}cm쯤 떨어졌다면 맨 옆의 배는 가운데에서 약 ${Math.round(ex)}도, 맨 위의 배는 약 ${Math.round(ey)}도예요. 화면 밝기에 따라 달라지는 놀이이고 시야 검사가 아니에요.`; $('#b-again').focus({ preventScroll: true });
}
function idle() { S.phase = 'idle'; S.reveal = null; S.lit = null; timers = []; wh = null; aim = null; Q.forEach((q) => { q.home = 0; q.lift = 0; }); S.bl = null; screen('idle'); layout(); }

/* ---------- 사라지는 배: 맹점 ---------- */
const side = () => (mob ? 5.398 : 8.56); // 카드 크기 ISO/IEC 7810 ID-1: 85.60 × 53.98 mm
const TILT = 1.5, FAR = 20; // 맹점은 시선에서 귀 쪽으로 약 15도, 수평보다 살짝 아래
const usable = () => W - (mob ? 26 : 90) - (mob ? 14 : 60);
const dist = () => Math.min(50, Math.floor(usable() / pxcm() / Math.tan(FAR * RAD)));
function blindText() { const d = dist(); $('#bl-p').textContent = `눈 안쪽에서 시신경이 빠져나가는 자리에는 빛을 느끼는 세포가 없어요. 한쪽 눈을 감고 등대만 보고 있으면, 지나가던 배가 그 자리에서 사라져요. 화면에서 약 ${d}cm 떨어져 주세요. 다른 눈이 메워 주고 뇌가 채워 넣어서 평소엔 모르고 지내요.${d < 20 && W < H ? ' 화면을 가로로 눕히면 더 멀리서 볼 수 있어요.' : ''}`; const c = $('#card'); c.max = Math.min(620, W - 60); c.min = Math.round(20 * side()); c.value = Math.round(pxcm() * side()); $('#cal label').textContent = mob ? '카드나 신분증을 세워서 화면에 대고, 네모의 폭을 카드의 짧은 쪽에 맞춰 주세요.' : '카드나 신분증을 화면에 대고, 네모의 폭을 카드의 긴 쪽에 맞춰 주세요.'; $('#cardbox').style.width = `${c.value}px`; }
function openBlind() { audio.ensure(); startSea(); S.phase = 'blind'; blindText(); screen('blind'); }
function sail() { S.phase = 'blplay'; S.bl = { a: 5, out: null, back: null, d: dist(), hold: 2.5 }; $('#blplay').classList.toggle('left', S.eye === 'l'); $('#prog').textContent = `${S.eye === 'r' ? '왼눈' : '오른눈'}을 감고, 화면에서 약 ${S.bl.d}cm`; $('#bl-say').textContent = '등대만 보세요. 배가 안 보이면 눌러 주세요.'; $('#bl-mark').textContent = '사라졌어요'; screen('blplay'); layout(); sfx.horn(); }
function mark() {
  const b = S.bl; if (!b) return; if (b.done) { sail(); return; }
  if (b.out === null) { b.out = b.a; $('#bl-mark').textContent = '다시 보여요'; $('#bl-say').textContent = '그대로 등대를 보세요. 다시 보이면 눌러 주세요.'; audio.tone({ freq: 330, type: 'triangle', dur: .2, gain: .07, send: .4 }); haptic(9); }
  else if (b.back === null) { b.back = b.a; endBlind(); }
}
function endBlind() { const b = S.bl; b.done = true; $('#bl-mark').textContent = '다시 띄우기'; if (b.out !== null && b.back !== null) { sfx.ok(0); $('#bl-say').textContent = `약 ${b.out.toFixed(0)}도에서 사라져 ${b.back.toFixed(0)}도에서 돌아왔어요. 흔히 15도 둘레에서 사라져요.`; WL?.record({ blind: [+b.out.toFixed(1), +b.back.toFixed(1)] }); } else $('#bl-say').textContent = `${b.out === null ? '사라진 자리를 못 찾았어요.' : '배가 화면 끝에 닿았어요.'} 거리를 ${b.d}cm쯤으로 맞추고 등대만 바라봐 주세요.`; }

/* ---------- 자리 ---------- */
const seaCv = $('#sea'), cv = $('#cv'), c2 = cv.getContext('2d'); let gl = null, prog = null, land = null, D = 1;
const view = fitCanvas(seaCv, { maxDpr: 1.25 });
fitCanvas(cv, { ctx: c2, onResize(w, h, d) { W = w; H = h; D = d; layout(); } });
function ring12(rx, ry) { return Array.from({ length: 12 }, (_, i) => { const a = (i < 8 ? i * 45 : (i - 8) * 90) * RAD, k = i < 8 ? 1 : .6; return { x: cx0 + Math.cos(a) * rx * k, y: cy0 + Math.sin(a) * ry * k, h: a + 2.1 + i * .7 }; }); }
function layout() {
  mob = W <= 860; const res = S.phase === 'res'; cx0 = res && !mob ? W * .65 : W / 2; cy0 = mob ? (H - 68) / 2 + 16 : (H - 30) / 2; const rx = Math.min(W - cx0 - (mob ? 32 : 60), H * 1.05), ry = cy0 - (mob ? 82 : 62);
  if (S.phase === 'idle' && mob) { const low = H <= 480 && W >= 560, top = low ? 104 : 122, bot = H - (low ? 86 : 216); cy0 = (top + bot) / 2; const y = (bot - top) / 2; P = ring12(rx, y); } else P = ring12(rx, ry);
  if (S.phase === 'blplay') { const m = mob ? 26 : 90; cx0 = S.eye === 'r' ? m : W - m; cy0 = H * .42; }
  if (S.phase === 'blplay' || S.phase === 'res' || S.phase === 'dawn') P = ring12(rx, ry); if (Q.length !== 12 || S.phase === 'blplay') { Q = P.map((p) => ({ x: p.x, y: p.y, ox: 0, oy: 0, ovx: 0, ovy: 0, rock: 0, lift: 0, nap: 0, near: 0, home: 0 })); vx = cx0; vy = cy0; }
  $$('#boats button').forEach((b, i) => { b.style.left = `${P[i].x}px`; b.style.top = `${P[i].y}px`; }); const st = document.documentElement.style; st.setProperty('--cx', `${cx0}px`); st.setProperty('--my0', `${cy0 + (mob ? 72 : 90)}px`); island();
}

/* ---------- 바다 셰이더: 위에서 내려다본 밤바다 ---------- */
const FRAG = `uniform vec2 uRes,uC;uniform float uT,uBeam,uCalm,uS,uDawn;uniform vec3 uTr[8];
float h2(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
float wave(vec2 p){float t=uT*.55;float v=0.,a=.5;mat2 m=mat2(1.6,1.2,-1.2,1.6);vec2 q=p+vec2(n2(p*.5+t*.2),n2(p*.5+7.-t*.15))*1.4;for(int i=0;i<5;i++){v+=a*(1.-abs(2.*n2(q+vec2(t*(.6+float(i)*.12),-t*.4))-1.));q=m*q;a*=.5;}return v;}
void main(){vec2 px=vec2(uv.x*uRes.x,(1.-uv.y)*uRes.y),d=px-uC;vec2 p=px/uS*vec2(1.,1.35)/86.;float e=.045,w=wave(p),wx=wave(p+vec2(e,0)),wy=wave(p+vec2(0,e));vec3 n=normalize(vec3((w-wx)/e*.5,(w-wy)/e*.5,1.));
 vec3 L=normalize(vec3(-.45,-.6,.66)),V=vec3(0,0,1);float dif=max(dot(n,L),0.),sp=pow(max(dot(reflect(-L,n),V),0.),26.);
 float day=1.-uCalm;vec3 c=mix(vec3(.012,.062,.088),vec3(.035,.17,.2),smoothstep(.25,.95,w)*(.35+.65*dif));c*=mix(.5,1.,day);
 vec2 mo=(px-vec2(uRes.x*.2,uRes.y*.05))/uRes.y;float moon=exp(-dot(mo,mo)*1.5);c+=vec3(.62,.74,.7)*sp*(.08+.5*moon)*mix(.05,1.,day);c+=vec3(.03,.06,.06)*moon*day;
 float r=length(d*vec2(1.,1.5))/uS,ang=atan(d.y*1.35,d.x);float edge=62.+9.*n2(vec2(ang*2.+4.,3.))+4.*n2(vec2(ang*7.,1.));float f=smoothstep(edge+26.+8.*sin(uT*.8+ang*3.),edge,r)*smoothstep(.42,.75,w+.22*n2(px*.1));c+=vec3(.42,.52,.5)*f*mix(.28,.75,day);
 for(int k=0;k<2;k++){float a=uBeam+float(k)*3.14159;float da=abs(mod(ang-a+3.14159,6.28318)-3.14159);float b=exp(-pow(da/.13,2.))*exp(-r/(uRes.y/uS*.62))*smoothstep(20.,110.,r);c+=vec3(1.,.8,.46)*b*day*(.16+.55*smoothstep(.45,.95,w)+1.2*sp);}
 float bl=0.;for(int k=0;k<8;k++){vec2 q=px-uTr[k].xy;float i=uTr[k].z,l=length(q),R=(1.-i)*95.*uS;bl+=i*(exp(-l*l/(900.*uS*uS))+.8*exp(-pow((l-R)/(11.*uS),2.)));}c+=vec3(.08,.72,.78)*min(bl,1.6)*(.12+.9*smoothstep(.35,.95,w)+1.1*sp);
 float up=1.-uv.y;vec3 sun=mix(vec3(1.05,.62,.42),vec3(.3,.62,.76),smoothstep(.05,.8,up));c=mix(c,sun*(.52+.78*smoothstep(.2,.95,w)*(.4+.6*dif))+vec3(1.,.9,.66)*sp*1.5*exp(-pow((uv.x-.5)/.24,2.)*1.2)+vec3(.35,.2,.06)*exp(-up*4.),uDawn*.9);
 vec2 vg=uv-.5;c*=1.-dot(vg,vg)*.75;o=vec4(pow(c,vec3(.9)),1.);}`;
try { gl = shader(seaCv); prog = gl?.program(FRAG); } catch (e) { console.warn(e); gl = null; }
if (!gl) seaCv.style.background = 'radial-gradient(circle at 25% 10%, #174552, #0a2731 55%, #061821)';

/* ---------- 섬과 등대, 배 ---------- */
function scale() { return mob ? .74 : 1; }
function island() { // 등댓불이 화면 한가운데(시선이 머무는 곳)에 오도록 그린다
  const s = scale(), c = document.createElement('canvas'), w = 240 * s, h = 220 * s; c.width = w * D; c.height = h * D; const g = c.getContext('2d'); g.scale(D * s, D * s); g.translate(120, 60); const R = rng(4);
  for (let k = 0; k < 7; k++) { const rx = 74 - k * 8, ry = 40 - k * 4.6, y = 96 - k * 4.6; g.beginPath(); for (let a = 0; a <= 6.3; a += .22) { const q = 1 + (R() - .5) * .24; g.lineTo(Math.cos(a) * rx * q - 3, y + Math.sin(a) * ry * q); } g.closePath(); g.fillStyle = ['#0c1c22', '#17292e', '#21363a', '#2b4345', '#354f4e', '#3f5b55', '#49665b'][k]; g.fill(); }
  for (let i = 0; i < 90; i++) { const a = R() * 6.3, r = Math.sqrt(R()); g.fillStyle = `rgba(${R() < .5 ? '190,210,200' : '4,12,16'},${.06 + R() * .16})`; g.beginPath(); g.ellipse(Math.cos(a) * r * 58 - 3, 82 + Math.sin(a) * r * 26, 2 + R() * 6, 1 + R() * 3, R() * 3, 0, 7); g.fill(); }
  g.fillStyle = 'rgba(3,10,14,.5)'; g.beginPath(); g.moveTo(8, 78); g.lineTo(84, 108); g.lineTo(70, 116); g.lineTo(-10, 86); g.fill();
  const t = g.createLinearGradient(-20, 0, 20, 0); t.addColorStop(0, '#f4ecd9'); t.addColorStop(.45, '#d8cfba'); t.addColorStop(1, '#6f7770'); g.fillStyle = t; g.beginPath(); g.moveTo(-11, 14); g.lineTo(11, 14); g.lineTo(19, 80); g.quadraticCurveTo(0, 89, -19, 80); g.fill();
  const rd = g.createLinearGradient(-18, 0, 18, 0); rd.addColorStop(0, '#cf4a33'); rd.addColorStop(.5, '#a93322'); rd.addColorStop(1, '#4f1d18'); g.fillStyle = rd; for (const [y0, y1] of [[25, 38], [52, 66]]) { const x = (y) => 11 + (y - 14) / 66 * 8; g.beginPath(); g.moveTo(-x(y0), y0); g.quadraticCurveTo(0, y0 + 5, x(y0), y0); g.lineTo(x(y1), y1); g.quadraticCurveTo(0, y1 + 6, -x(y1), y1); g.fill(); }
  g.fillStyle = '#20282a'; g.fillRect(-4, 69, 8, 13); g.fillStyle = '#28363a'; g.beginPath(); g.ellipse(0, 13, 17, 5, 0, 0, 7); g.fill(); g.strokeStyle = '#8fa09a'; g.lineWidth = 1; g.beginPath(); g.ellipse(0, 9, 17, 5, 0, 0, 7); g.stroke();
  g.fillStyle = '#e9c37a'; g.fillRect(-8, -9, 16, 19); g.strokeStyle = '#26363a'; g.lineWidth = 1.6; g.strokeRect(-8, -9, 16, 19); g.beginPath(); g.moveTo(0, -9); g.lineTo(0, 10); g.stroke(); g.fillStyle = '#a93322'; g.beginPath(); g.moveTo(-12, -8); g.quadraticCurveTo(0, -27, 12, -8); g.fill(); g.fillRect(-1, -27, 2, 9);
  // 등대지기 집
  g.fillStyle = '#d9ceb4'; g.fillRect(-52, 70, 24, 13); g.fillStyle = '#8a3426'; g.beginPath(); g.moveTo(-55, 71); g.lineTo(-48, 60); g.lineTo(-31, 60); g.lineTo(-25, 71); g.fill(); g.fillStyle = '#f0c06a'; g.fillRect(-46, 74, 5, 5); g.fillRect(-37, 74, 5, 5); land = c;
}
function glow(g, x, y, r, a, col = '255,226,164') { const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, `rgba(${col},${a})`); q.addColorStop(.18, `rgba(${col},${a * .42})`); q.addColorStop(1, `rgba(${col},0)`); g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2); }
function boat(g, x, y, a, t, i, dim, lamp) {
  const s = scale(), q = Q[i], z = s * (mob ? 1.32 : 1.2), bob = reduced() ? 0 : Math.sin(t * 1.1 + i * 1.7) * 1.6 * (dim ? .4 : 1), still = dim && S.phase !== 'gap'; g.save(); g.translate(x, y + bob); g.scale(z, z * .84); g.globalAlpha = still ? .62 : 1; g.rotate(a + (reduced() ? 0 : Math.sin(t * .5 + i) * .05 + Math.sin(t * 9) * q.rock * .3)); drawBoat(g, i, t, still ? 0 : q.lift, q.nap > 0); g.restore();
  if (lamp > 0) { glow(g, x, y + bob - 5, 40 * s, lamp * .55); g.fillStyle = `rgba(255,240,205,${lamp})`; g.beginPath(); g.arc(x, y + bob - 5, 4.6 * s, 0, 7); g.fill(); glow(g, x + 3, y + bob + 18, 26 * s, lamp * .16); }
}
const gaps = [];
loop({ render(_, dt, t) {
  const now = performance.now(), g = c2, test = ['intro', 'wait', 'flash', 'ask', 'gap', 'blplay'].includes(S.phase); if (dt > .002 && dt < .05) { gaps.push(dt); if (gaps.length > 50) gaps.shift(); period = [...gaps].sort((a, b) => a - b)[gaps.length >> 1]; }
  for (const q of timers.slice()) if ((q.t -= dt) <= 0) { timers.splice(timers.indexOf(q), 1); q.f(); }
  const idleNow = S.phase === 'idle', dawnOn = S.phase === 'dawn' || S.phase === 'res'; S.calm = damp(S.calm, test ? 1 : 0, test ? 2.6 : 1.6, dt); S.dawn = damp(S.dawn, S.phase === 'dawn' ? 1 : S.phase === 'res' ? .8 : 0, S.phase === 'dawn' ? 1.1 * S.speed : 2.4, dt); S.blink = damp(S.blink, 0, 10, dt); S.wait -= dt;
  // 등대 불빛: 손끝이나 맞힌 배를 따라가고, 가만두면 천천히 돈다
  aimT -= dt; spin = damp(spin, 0, 1, dt); if (aim !== null && aimT > 0) { const d = ((aim - S.beam + Math.PI / 2) % Math.PI + Math.PI) % Math.PI - Math.PI / 2; S.beam += d * (1 - Math.exp(-9 * dt)); } else { aim = null; if (!reduced()) S.beam += dt * (.42 + spin); }
  const go = 1 - Math.exp(-(S.phase === 'intro' ? 4 : 6) * dt); vx += (cx0 - vx) * go; vy += (cy0 - vy) * go; for (const p of trail) { p.t += dt; } trail = trail.filter((p) => p.t < 1.5);
  Q.forEach((q, i) => { let x = P[i].x, y = P[i].y; if (S.phase === 'dawn' && q.home) { const a = (i < 8 ? i * 45 : (i - 8) * 90 + 22.5) * RAD; x = cx0 + Math.cos(a) * Math.abs(P[0].x - cx0) * .64; y = cy0 + 22 + Math.sin(a) * Math.abs(P[2].y - cy0) * .52; } const e = dawnOn ? 1 - Math.exp(-1.3 * S.speed * dt) : go; q.x += (x - q.x) * e; q.y += (y - q.y) * e; q.ovx = (q.ovx - q.ox * 26 * dt) * Math.exp(-2.4 * dt); q.ovy = (q.ovy - q.oy * 26 * dt) * Math.exp(-2.4 * dt); q.ox += q.ovx * dt; q.oy += q.ovy * dt; q.rock = damp(q.rock, 0, 1.6, dt); q.lift = Math.max(0, q.lift - dt * 1.05); q.nap -= dt; });
  if (S.phase === 'intro' && S.wait <= 0) arm(); else if (S.phase === 'wait' && S.wait <= 0) flash(now); else if (S.phase === 'flash' && now - S.t0 >= FLASH * 1000 - period * 500) ask(); else if (S.phase === 'gap' && S.wait <= 0) { S.reveal = null; S.i < S.plan.length ? arm() : finish(); } else if (S.phase === 'dawn' && S.wait <= 0) results();
  if (gl) gl.draw(prog, { uRes: [view.w, view.h], uC: [vx, vy + 84 * scale()], uT: reduced() ? 3 : t, uBeam: S.beam, uCalm: S.phase === 'gap' ? S.calm * .72 : S.calm, uS: scale(), uDawn: S.dawn, uTr: Array.from({ length: 8 }, (_, i) => { const p = trail[i]; return p ? [p.x, p.y, p.k * (1 - p.t / 1.5) ** 1.5] : [0, 0, 0]; }).flat() });
  g.clearRect(0, 0, W, H); if (wh) drawWhale(g, dt, t); const dim = S.calm > .7;
  if (S.phase === 'blplay' && S.bl) drawBlind(g, dt, t); else for (let i = 0; i < 12; i++) {
    const p = { x: Q[i].x + Q[i].ox, y: Q[i].y + Q[i].oy, h: P[i].h }; if (idleNow && !mob && P[i].x < 400 && P[i].y < 300) continue;
    const beam = Math.max(...[0, Math.PI].map((k) => { const a = Math.atan2((p.y - vy - 84 * scale()) * 1.35, p.x - vx), d = Math.abs(((a - S.beam - k + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI); return Math.exp(-((d / .3) ** 2)); })); if (idleNow) { if (beam > .6 && !Q[i].near) { Q[i].near = 1; if (audio.ctx) sfx.ding(i, p.x, .026); } else if (beam < .3) Q[i].near = 0; }
    if (S.phase === 'res' && mob && p.y > resTop - 20) continue; const cheer = Q[i].lift * (S.phase === 'gap' || idleNow ? 1 : 0); boat(g, p.x, p.y, p.h, t, i, dim, S.phase === 'flash' && S.lit.b === i ? LEVEL[S.lit.w] : idleNow ? Math.max(.25 + beam * .75, cheer) : dawnOn && Q[i].home ? .8 : cheer);
    if (S.reveal?.b === i && S.phase === 'gap') { g.strokeStyle = S.reveal.ok ? 'rgba(242,182,81,.95)' : 'rgba(243,234,210,.6)'; g.lineWidth = 2; g.beginPath(); g.arc(p.x, p.y, 30 * scale(), 0, 7); g.stroke(); }
    if (S.phase === 'res') { S.marks[i].forEach((ok, w) => { const x = p.x + (w - 1) * 15, y = p.y + (p.y > H - 110 ? -30 : 28); g.beginPath(); g.arc(x, y, 5, 0, 7); if (ok) { glow(g, x, y, 17, .5); g.beginPath(); g.arc(x, y, 5, 0, 7); g.fillStyle = '#ffd98c'; g.fill(); } else { g.strokeStyle = 'rgba(243,234,210,.75)'; g.lineWidth = 1.5; g.stroke(); } }); }
  }
  const s = scale(); if (land) g.drawImage(land, vx - 120 * s, vy - 60 * s, 240 * s, 220 * s); const L = test ? .55 + S.blink * .45 : .85; glow(g, vx, vy, (test ? 34 + S.blink * 26 : 78 + Math.min(60, spin * 12)) * s, L * .8); g.fillStyle = `rgba(255,243,206,${L})`; g.beginPath(); g.arc(vx, vy, 5.4 * s, 0, 7); g.fill();
  for (const q of gulls) { q.t += dt; if (q.t > 0) gull(g, q.x + q.t * 95 + Math.sin(q.t * 6) * 6, q.y - q.t * 150 - q.t * q.t * 60, (9 + q.t * 7) * s * 1.3, q.t); } gulls = gulls.filter((q) => q.t < 1.5);
  for (const q of spray) { q.t += dt; q.vy += 300 * dt; q.x += q.vx * dt; q.y += q.vy * dt; const k = 1 - q.t / q.l; if (k > 0) { g.globalAlpha = k * .85; g.fillStyle = '#dff6f8'; g.beginPath(); g.arc(q.x, q.y, q.s * (1.5 - k * .5), 0, 7); g.fill(); } } g.globalAlpha = 1; spray = spray.filter((q) => q.t < q.l);
  if (S.phase === 'dawn') { const z = Math.min(W * .3, 150), k = S.count / Math.max(1, tally(S.log).seen); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff6dc'; g.shadowColor = 'rgba(40,20,20,.55)'; g.shadowBlur = 14; g.font = `800 ${z * (.9 + .1 * k)}px "Nanum Myeongjo", serif`; const word = (v, y, w) => { g.lineJoin = 'round'; g.strokeStyle = 'rgba(92,38,30,.85)'; g.lineWidth = w; g.strokeText(v, cx0, y); g.shadowBlur = 0; g.fillText(v, cx0, y); }; word(String(S.count), cy0 - Math.min(H * .2, 190), z * .07); g.font = `800 ${mob ? 18 : 24}px "Nanum Myeongjo", serif`; word('알아챈 불빛', cy0 - Math.min(H * .2, 190) - z * .62, 5); }
} });
function drawWhale(g, dt, t) { const q = wh; q.t += dt; const k = clamp(q.t / .7) * clamp((3.1 - q.t) / .8); q.x += q.d * dt * W * .17; if (q.t > 3.1) { wh = null; return; } whale(g, q.x, q.y, q.a, q.L, k, t); if (q.t > .75 && q.t < 1.5) for (let i = 0; i < 3 && spray.length < 120; i++) { const a = -Math.PI / 2 + (Math.random() - .5) * .7, v = 130 + Math.random() * 190; spray.push({ x: q.x + q.d * q.L * .2, y: q.y - 4, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: 0, l: .7 + Math.random() * .6, s: 1.5 + Math.random() * 3 }); } if (Math.floor(q.t * 5) !== q.r) { q.r = Math.floor(q.t * 5); ripple(q.x - q.d * q.L * .4, q.y, .7); } }
let resTop = 1e9; new ResizeObserver(() => { if (!$('#res').hidden) resTop = $('#res').getBoundingClientRect().top + 60; }).observe($('#res'));
function drawBlind(g, dt, t) {
  const b = S.bl, dir = S.eye === 'r' ? 1 : -1, X = (deg) => cx0 + dir * Math.tan(deg * RAD) * b.d * pxcm(), y = cy0 + Math.tan(TILT * RAD) * b.d * pxcm(); if (b.hold > 0) b.hold -= dt; else if (!b.done) { b.a += dt * 1.5 * S.speed; const x = X(b.a); if (x > W - 8 || x < 8) endBlind(); }
  if (b.done) { g.strokeStyle = 'rgba(243,234,210,.4)'; g.fillStyle = '#f3ead2'; g.font = '15px "Gowun Dodum", sans-serif'; g.textAlign = 'center'; g.lineWidth = 1; for (let a = 5; a <= 20; a += 5) { g.beginPath(); g.moveTo(X(a), y + 26); g.lineTo(X(a), y + 36); g.stroke(); g.fillText(`${a}도`, X(a), y + 54); } if (b.out !== null) { const e = b.back ?? b.a; g.fillStyle = 'rgba(242,182,81,.2)'; g.strokeStyle = '#f2b651'; g.beginPath(); g.ellipse((X(b.out) + X(e)) / 2, y, Math.abs(X(e) - X(b.out)) / 2 + 2, 17, 0, 0, 7); g.fill(); g.stroke(); } }
  const r = Math.min(5, Math.tan(.6 * RAD) * b.d * pxcm()); glow(g, X(b.a), y, r * 3.2, .5); g.fillStyle = '#ffe6ae'; g.beginPath(); g.arc(X(b.a), y, r, 0, 7); g.fill();
}

/* ---------- 조작 ---------- */
for (let i = 0; i < 12; i++) { const b = document.createElement('button'); b.type = 'button'; b.setAttribute('aria-label', `${where(i)} 배`); b.onpointerdown = (e) => { if (!e.button) answer(i); }; b.onclick = (e) => { if (!e.detail) answer(i); }; $('#boats').append(b); }
/* 답은 손가락이 닿는 순간 받는다 (키보드는 click) */

S.pxcm = mm; layout(); screen('idle'); audio.bindMute($('#b-mute'));
$('#b-go').onclick = $('#b-again').onclick = start; $('#b-none').onclick = () => answer(-1); $('#b-quit').onclick = $('#b-back').onclick = $('#bl-x').onclick = idle; $('#b-blind').onclick = openBlind; $('#bl-go').onclick = sail; $('#bl-mark').onclick = mark;
$('#card').oninput = (e) => { S.pxcm = +e.target.value / side(); $('#cardbox').style.width = `${e.target.value}px`; WL?.record({ pxcm: +S.pxcm.toFixed(2) }); const v = e.target.value; blindText(); e.target.value = v; };
for (const k of ['r', 'l']) $(`#eye-${k}`).onclick = () => { S.eye = k; for (const j of ['r', 'l']) $(`#eye-${j}`).setAttribute('aria-pressed', String(j === k)); };
$('#b-share').onclick = () => WL?.share({ title: '눈가의 불빛', text: `등대만 바라보면서 눈가의 불빛 ${S.sum.total}번 중 ${S.sum.seen}번을 알아챘어요.` });
/* 쉬는 동안의 바다: 문지르면 물이 푸르게 빛나고 등대 불빛이 손끝을 따라온다. 배는 흔들리며 종을 친다 */
let from = null, nextWhale = 4, plays = 0;
function stir(e, down) {
  if (S.phase !== 'idle') return; const x = e.clientX, y = e.clientY, s = scale(), far = from ? Math.hypot(x - from[0], y - from[1]) : 99; if (!down && far < 16) return; const dx = from && !down ? x - from[0] : 0, dy = from && !down ? y - from[1] : 0; from = [x, y]; startSea(); ripple(x, y, down ? 1.25 : .8);
  if (down && Math.hypot(x - vx, y - vy - 20 * s) < 52 * s) { spin = Math.min(9, spin + 6); sfx.horn(); fx.ring(vx, vy, { color: '#ffe2a0', r: 150, width: 7 }); return; }
  aim = Math.atan2((y - vy - 84 * s) * 1.35, x - vx); aimT = 1.6; if (down) { sfx.splash(x, .11); fx.burst(x, y, { kind: 'drop', colors: ['#7ff0f2', '#d8fbf6', '#38b9c6'], n: 9, power: .55 }); } else if (Math.random() < .3) audio.noise({ dur: .16, gain: .035, freq: 700 + Math.random() * 700, slideTo: 420, pan: panAt(x) });
  Q.forEach((q, i) => { const bx = q.x + q.ox, by = q.y + q.oy, d = Math.hypot(bx - x, by - y); if (d > 74) return; const k = 1 - d / 90; q.ovx += (dx * 7 + (bx - x) / (d + 8) * 70) * k; q.ovy += (dy * 7 + (by - y) / (d + 8) * 70) * k; q.rock = 1; if (d < 36 && q.lift < .3) { q.lift = 1; sfx.ding(i, bx, .07); pop(bx, by - 18, ['어이', '안녕', '반가워요', '밤이네요'][i % 4], 19); fx.ring(bx, by, { color: '#ffd98c', r: 46, width: 4 }); } });
  if (down && ++plays >= nextWhale) { plays = 0; nextWhale = 9; leap({ x: clamp(x, W * .3, W * .7), y: clamp(y, 150, H - 240) }); }
}
seaCv.addEventListener('pointerdown', (e) => stir(e, true)); addEventListener('pointermove', (e) => { if (e.buttons && e.target === seaCv) stir(e, false); });
addEventListener('keydown', (e) => { if (e.repeat) return; if (e.key === 'Escape' && S.phase !== 'idle') idle(); if (S.phase === 'ask' && (e.key === '0' || e.key.toLowerCase() === 'n')) answer(-1); if (S.phase === 'ask' && /^[1-9]$/.test(e.key)) { const m = { 9: 7, 8: 6, 7: 5, 4: 4, 1: 3, 2: 2, 3: 1, 6: 0 }[e.key]; if (m !== undefined) answer(m); } if (S.phase === 'blplay' && e.key === ' ' && document.activeElement?.tagName !== 'BUTTON') { e.preventDefault(); mark(); } });

document.addEventListener('visibilitychange', () => { if (document.hidden && ['wait', 'flash'].includes(S.phase)) { S.lit = null; arm(); } });
window.__lab = { S, makePlan, tally, LEVEL, get P() { return P; }, get c() { return [cx0, cy0]; } };
