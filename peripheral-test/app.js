import { $, $$, clamp, lerp, damp, loop, fitCanvas, audio, reduced, haptic, rng, shader } from '../lib/kit.js';
const WL = window.WonderLab, SLUG = 'peripheral-test', RAD = Math.PI / 180;
const FLASH = .1, LEVEL = [1, .36, .13], WAVE = ['초저녁', '한밤', '안개 낀 밤'];
const S = { phase: 'idle', plan: [], i: 0, log: [], wait: 0, t0: 0, lit: null, calm: 0, beam: .6, marks: [], blink: 0, reveal: null, speed: 1, eye: 'r', bl: null, pxcm: 0 };
let W = 0, H = 0, cx0 = 0, cy0 = 0, P = [], period = 1 / 60, mob = false;
const rnd = () => crypto.getRandomValues(new Uint32Array(1))[0] / 2 ** 32, shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const DIR = ['오른쪽', '오른쪽 아래', '아래', '왼쪽 아래', '왼쪽', '왼쪽 위', '위', '오른쪽 위'];
const mm = (() => { const v = +WL?.load?.()?.[SLUG]?.pxcm; return v > 20 && v < 80 ? v : 0; })();
const pxcm = () => S.pxcm || (mob ? 58 : 37.8);                     // CSS 1인치 = 96px (휴대폰은 흔한 크기로 어림)

/* ---------- 차례: 배 열두 척이 밝기마다 한 번씩, 아무도 답하지 않는 때가 밝기마다 한 번 ---------- */
export function makePlan() { return LEVEL.flatMap((_, w) => shuffle([...Array(12).keys(), -1]).map((b) => ({ b, w }))); }
export function tally(log) { const seen = log.filter((q) => q.b >= 0 && q.a === q.b), of = (f) => [seen.filter(f).length, log.filter((q) => q.b >= 0 && f(q)).length]; return { seen: seen.length, total: log.filter((q) => q.b >= 0).length, near: of((q) => q.b >= 8), far: of((q) => q.b < 8), wave: LEVEL.map((_, w) => of((q) => q.w === w)), empty: log.filter((q) => q.b < 0 && q.a >= 0).length }; }

/* ---------- 소리 ---------- */
let sea = null; function startSea() { const c = audio.ensure(); if (!c || sea) return; const n = c.createBufferSource(), b = c.createBuffer(1, c.sampleRate * 5, c.sampleRate), d = b.getChannelData(0); let l = 0; for (let i = 0; i < d.length; i++) { l = l * .986 + (Math.random() * 2 - 1) * .014; d[i] = l * 9 * (.65 + .35 * Math.sin(i / d.length * 6.283)); } const f = c.createBiquadFilter(), g = c.createGain(); f.type = 'lowpass'; f.frequency.value = 420; g.gain.value = .11; n.buffer = b; n.loop = true; n.connect(f).connect(g).connect(audio.master); n.start(); sea = g; }
const sfx = { horn() { audio.tone({ freq: 98, type: 'sawtooth', cutoff: 420, dur: 1.5, attack: .2, gain: .1, send: .6 }); audio.tone({ freq: 147, type: 'triangle', dur: 1.4, attack: .2, gain: .05, send: .6 }); }, bell() { audio.tone({ freq: 660, dur: .5, gain: .05, send: .3 }); }, ok(p) { audio.tone({ freq: 392, type: 'triangle', dur: .12, gain: .07, pan: p, send: .3 }); audio.tone({ freq: 523, type: 'triangle', at: audio.now + .1, dur: .22, gain: .07, pan: p, send: .3 }); }, no() { audio.noise({ dur: .22, gain: .05, band: 'lowpass', freq: 500 }); } };

/* ---------- 등대 지키기 ---------- */
const show = (id, on) => { $(id).hidden = !on; };
function screen(name) { show('#head', name === 'idle'); show('#menu', name === 'idle'); show('#boats', name === 'test'); show('#mid', name === 'test'); show('#top', name === 'test' || name === 'blplay'); show('#res', name === 'res'); show('#blind', name === 'blind'); show('#blplay', name === 'blplay'); }
function start() { audio.ensure(); startSea(); sfx.horn(); S.plan = makePlan(); S.log = []; S.i = 0; S.marks = Array.from({ length: 12 }, () => [null, null, null]); S.phase = 'intro'; S.wait = 2.3; S.reveal = null; $('#say').textContent = '등대만 바라보세요'; $('#b-none').disabled = true; $('#prog').textContent = WAVE[0]; screen('test'); layout(); }
function arm() { S.phase = 'wait'; S.wait = (.7 + rnd() * 1.1) / S.speed; $('#b-none').disabled = true; $('#say').textContent = '등대를 보세요'; $('#prog').textContent = `${WAVE[S.plan[S.i].w]} · ${S.i + 1} / ${S.plan.length}`; }
function flash(now) { S.phase = 'flash'; S.t0 = now; S.lit = S.plan[S.i]; S.blink = 1; sfx.bell(); }
function ask() { S.phase = 'ask'; S.lit = null; $('#say').textContent = '어느 배가 답했나요?'; $('#b-none').disabled = false; }
function answer(a) {
  if (S.phase !== 'ask') return; const q = S.plan[S.i], ok = a === q.b; S.log.push({ ...q, a }); if (q.b >= 0) S.marks[q.b][q.w] = ok;
  if (ok && a >= 0) { sfx.ok(clamp((P[a].x - cx0) / (W / 2), -1, 1)); haptic(9); } else if (!ok) sfx.no();
  S.reveal = q.b >= 0 ? { b: q.b, ok, t: .5 } : null; $('#say').textContent = q.b < 0 ? (a < 0 ? '맞아요. 이번엔 아무도 답하지 않았어요' : '이번엔 아무도 답하지 않았어요') : ok ? '맞아요' : `${where(q.b)} 배였어요`;
  $('#b-none').disabled = true; S.i++; S.phase = 'gap'; S.wait = (ok ? .45 : 1) / S.speed; const n = S.plan[S.i]; if (n && n.w !== q.w) { S.wait = 2.2 / S.speed; $('#say').textContent = n.w === 1 ? '밤이 깊어 불빛이 약해져요' : '안개가 껴서 더 흐려져요'; }
}
const where = (b) => (b < 8 ? `${DIR[b]} 먼` : `${DIR[(b - 8) * 2]} 가까운`);
const angle = (px, cm) => Math.atan(px / pxcm() / cm) / RAD;
function finish() {
  S.phase = 'res'; const r = tally(S.log), cm = mob ? 30 : 55, ex = angle(P[0].x - cx0, cm), ey = angle(cy0 - P[6].y, cm); sfx.horn(); WL?.record({ seen: r.seen }, (p, n) => !(p.seen >= n.seen)); S.sum = r; screen('res'); layout();
  $('#r-t').textContent = `불빛 ${r.total}번 중 ${r.seen}번을 알아챘어요`;
  const gap = r.near[0] / r.near[1] - r.far[0] / r.far[1]; $('#r-p').textContent = `가까운 배는 ${r.near[1]}번 중 ${r.near[0]}번, 먼 배는 ${r.far[1]}번 중 ${r.far[0]}번이에요. ${gap > .08 ? '가운데에서 멀수록 흐린 불빛을 놓치기 쉬워요.' : '이번엔 멀리 있는 배도 고르게 알아챘네요.'}${r.empty ? ` 아무도 답하지 않았을 때 ${r.empty}번 배를 짚었어요.` : ''}`;
  $('#r-f').textContent = `배 옆의 점 세 개는 초저녁, 한밤, 안개 낀 밤 순서예요. 화면에서 ${cm}cm쯤 떨어졌다면 맨 옆의 배는 가운데에서 약 ${Math.round(ex)}도, 맨 위의 배는 약 ${Math.round(ey)}도입니다. 화면 밝기에 따라 달라지는 놀이이고 시야 검사가 아니에요.`; $('#b-again').focus({ preventScroll: true });
}
function idle() { S.phase = 'idle'; S.reveal = null; S.lit = null; S.bl = null; screen('idle'); layout(); }

/* ---------- 사라지는 배: 맹점 ---------- */
const side = () => (mob ? 5.398 : 8.56); // 카드 크기 ISO/IEC 7810 ID-1: 85.60 × 53.98 mm
const TILT = 1.5, FAR = 20; // 맹점은 시선에서 귀 쪽으로 약 15도, 수평보다 살짝 아래
const usable = () => W - (mob ? 26 : 90) - (mob ? 14 : 60);
const dist = () => Math.min(50, Math.floor(usable() / pxcm() / Math.tan(FAR * RAD)));
function blindText() { const d = dist(); $('#bl-p').textContent = `눈 안쪽에서 시신경이 빠져나가는 자리에는 빛을 느끼는 세포가 없어요. 한쪽 눈을 감고 등대만 보고 있으면, 지나가던 배가 그 자리에서 사라집니다. 화면에서 약 ${d}cm 떨어져 주세요. 다른 눈이 메워 주고 뇌가 채워 넣어서 평소엔 모르고 지내요.${d < 20 && W < H ? ' 화면을 가로로 눕히면 더 멀리서 볼 수 있어요.' : ''}`; const c = $('#card'); c.max = Math.min(620, W - 60); c.min = Math.round(20 * side()); c.value = Math.round(pxcm() * side()); $('#cal label').textContent = mob ? '카드나 신분증을 세워서 화면에 대고, 네모의 폭을 카드의 짧은 쪽에 맞춰 주세요.' : '카드나 신분증을 화면에 대고, 네모의 폭을 카드의 긴 쪽에 맞춰 주세요.'; $('#cardbox').style.width = `${c.value}px`; }
function openBlind() { audio.ensure(); startSea(); S.phase = 'blind'; blindText(); screen('blind'); }
function sail() { S.phase = 'blplay'; S.bl = { a: 5, out: null, back: null, d: dist(), hold: 2.5 }; $('#blplay').classList.toggle('left', S.eye === 'l'); $('#prog').textContent = `${S.eye === 'r' ? '왼눈' : '오른눈'}을 감고, 화면에서 약 ${S.bl.d}cm`; $('#bl-say').textContent = '등대만 보세요. 배가 안 보이면 눌러 주세요.'; $('#bl-mark').textContent = '사라졌어요'; screen('blplay'); layout(); sfx.horn(); }
function mark() {
  const b = S.bl; if (!b) return; if (b.done) { sail(); return; }
  if (b.out === null) { b.out = b.a; $('#bl-mark').textContent = '다시 보여요'; $('#bl-say').textContent = '그대로 등대를 보세요. 다시 보이면 눌러 주세요.'; audio.tone({ freq: 330, type: 'triangle', dur: .2, gain: .07, send: .4 }); haptic(9); }
  else if (b.back === null) { b.back = b.a; endBlind(); }
}
function endBlind() { const b = S.bl; b.done = true; $('#bl-mark').textContent = '다시 띄우기'; if (b.out !== null && b.back !== null) { sfx.ok(0); $('#bl-say').textContent = `약 ${b.out.toFixed(0)}도에서 사라져 ${b.back.toFixed(0)}도에서 돌아왔어요. 흔히 15도 둘레에서 사라집니다.`; WL?.record({ blind: [+b.out.toFixed(1), +b.back.toFixed(1)] }); } else $('#bl-say').textContent = `${b.out === null ? '사라진 자리를 못 찾았어요.' : '배가 화면 끝에 닿았어요.'} 거리를 ${b.d}cm쯤으로 맞추고 등대만 바라봐 주세요.`; }

/* ---------- 자리 ---------- */
const seaCv = $('#sea'), cv = $('#cv'), c2 = cv.getContext('2d'); let gl = null, prog = null, land = null, D = 1;
const view = fitCanvas(seaCv, { maxDpr: 1.25 });
fitCanvas(cv, { ctx: c2, onResize(w, h, d) { W = w; H = h; D = d; layout(); } });
function layout() {
  mob = W <= 860; const res = S.phase === 'res'; cx0 = res && !mob ? W * .65 : W / 2; cy0 = mob ? (H - 68) / 2 + 16 : (H - 30) / 2; const rx = Math.min(W - cx0 - (mob ? 32 : 60), H * 1.05), ry = cy0 - (mob ? 82 : 62);
  if (S.phase === 'blplay') { const m = mob ? 26 : 90; cx0 = S.eye === 'r' ? m : W - m; cy0 = H * .42; }
  P = Array.from({ length: 12 }, (_, i) => { const a = (i < 8 ? i * 45 : (i - 8) * 90) * RAD, k = i < 8 ? 1 : .6; return { x: cx0 + Math.cos(a) * rx * k, y: cy0 + Math.sin(a) * ry * k, h: a + 2.1 + i * .7 }; });
  $$('#boats button').forEach((b, i) => { b.style.left = `${P[i].x}px`; b.style.top = `${P[i].y}px`; }); const st = document.documentElement.style; st.setProperty('--cx', `${cx0}px`); st.setProperty('--my0', `${cy0 + (mob ? 72 : 90)}px`); island();
}

/* ---------- 바다 셰이더: 위에서 내려다본 밤바다 ---------- */
const FRAG = `uniform vec2 uRes,uC;uniform float uT,uBeam,uCalm,uS;
float h2(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
float wave(vec2 p){float t=uT*.55;float v=0.,a=.5;mat2 m=mat2(1.6,1.2,-1.2,1.6);vec2 q=p+vec2(n2(p*.5+t*.2),n2(p*.5+7.-t*.15))*1.4;for(int i=0;i<5;i++){v+=a*(1.-abs(2.*n2(q+vec2(t*(.6+float(i)*.12),-t*.4))-1.));q=m*q;a*=.5;}return v;}
void main(){vec2 px=vec2(uv.x*uRes.x,(1.-uv.y)*uRes.y),d=px-uC;vec2 p=px/uS*vec2(1.,1.35)/86.;float e=.045,w=wave(p),wx=wave(p+vec2(e,0)),wy=wave(p+vec2(0,e));vec3 n=normalize(vec3((w-wx)/e*.5,(w-wy)/e*.5,1.));
 vec3 L=normalize(vec3(-.45,-.6,.66)),V=vec3(0,0,1);float dif=max(dot(n,L),0.),sp=pow(max(dot(reflect(-L,n),V),0.),26.);
 float day=1.-uCalm;vec3 c=mix(vec3(.012,.062,.088),vec3(.035,.17,.2),smoothstep(.25,.95,w)*(.35+.65*dif));c*=mix(.5,1.,day);
 vec2 mo=(px-vec2(uRes.x*.2,uRes.y*.05))/uRes.y;float moon=exp(-dot(mo,mo)*1.5);c+=vec3(.62,.74,.7)*sp*(.08+.5*moon)*mix(.05,1.,day);c+=vec3(.03,.06,.06)*moon*day;
 float r=length(d*vec2(1.,1.5))/uS,ang=atan(d.y*1.35,d.x);float edge=62.+9.*n2(vec2(ang*2.+4.,3.))+4.*n2(vec2(ang*7.,1.));float f=smoothstep(edge+26.+8.*sin(uT*.8+ang*3.),edge,r)*smoothstep(.42,.75,w+.22*n2(px*.1));c+=vec3(.42,.52,.5)*f*mix(.28,.75,day);
 for(int k=0;k<2;k++){float a=uBeam+float(k)*3.14159;float da=abs(mod(ang-a+3.14159,6.28318)-3.14159);float b=exp(-pow(da/.13,2.))*exp(-r/(uRes.y/uS*.62))*smoothstep(20.,110.,r);c+=vec3(1.,.8,.46)*b*day*(.16+.55*smoothstep(.45,.95,w)+1.2*sp);}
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
  const s = scale(), bob = reduced() ? 0 : Math.sin(t * 1.1 + i * 1.7) * 1.6 * (dim ? .4 : 1); g.save(); g.translate(x, y + bob); g.scale(s, s * .8); g.globalAlpha = dim ? .62 : 1; g.rotate(a + (reduced() ? 0 : Math.sin(t * .5 + i) * .05));
  g.fillStyle = 'rgba(2,10,14,.45)'; g.beginPath(); g.ellipse(3, 6, 25, 10, 0, 0, 7); g.fill(); const hull = (k) => { g.beginPath(); g.moveTo(25 * k, 0); g.quadraticCurveTo(10 * k, -10 * k, -18 * k, -8 * k); g.quadraticCurveTo(-23 * k, 0, -18 * k, 8 * k); g.quadraticCurveTo(10 * k, 10 * k, 25 * k, 0); }; g.fillStyle = '#7d5a37'; hull(1); g.fill(); g.fillStyle = '#c9a26c'; hull(.9); g.fill(); g.fillStyle = '#4b3521'; hull(.76); g.fill(); g.fillStyle = '#a77f4e'; g.fillRect(-9, -6, 3.4, 12); g.fillRect(6, -5, 3.4, 10); g.fillStyle = '#e6dcc4'; g.fillRect(-6, -3.4, 9, 6.8); g.restore();
  if (lamp > 0) { glow(g, x, y + bob - 5, 40 * s, lamp * .55); g.fillStyle = `rgba(255,240,205,${lamp})`; g.beginPath(); g.arc(x, y + bob - 5, 4.6 * s, 0, 7); g.fill(); glow(g, x + 3, y + bob + 18, 26 * s, lamp * .16); }
}
const gaps = [];
loop({ render(_, dt, t) {
  const now = performance.now(), g = c2, test = ['intro', 'wait', 'flash', 'ask', 'gap', 'blplay'].includes(S.phase); if (dt > .002 && dt < .05) { gaps.push(dt); if (gaps.length > 50) gaps.shift(); period = [...gaps].sort((a, b) => a - b)[gaps.length >> 1]; }
  S.calm = damp(S.calm, test ? 1 : S.phase === 'res' ? .55 : 0, 2.6, dt); S.beam += reduced() ? 0 : dt * .42; S.blink = damp(S.blink, 0, 10, dt); S.wait -= dt;
  if (S.phase === 'intro' && S.wait <= 0) arm(); else if (S.phase === 'wait' && S.wait <= 0) flash(now); else if (S.phase === 'flash' && now - S.t0 >= FLASH * 1000 - period * 500) ask(); else if (S.phase === 'gap' && S.wait <= 0) { S.reveal = null; S.i < S.plan.length ? arm() : finish(); }
  if (gl) gl.draw(prog, { uRes: [view.w, view.h], uC: [cx0, cy0 + 84 * scale()], uT: reduced() ? 3 : t, uBeam: S.beam, uCalm: S.calm, uS: scale() });
  g.clearRect(0, 0, W, H); const dim = S.calm > .7;
  if (S.phase === 'blplay' && S.bl) drawBlind(g, dt, t); else for (let i = 0; i < 12; i++) {
    const head = !$('#head').hidden && P[i].x < (mob ? W : 400) && P[i].y < (mob ? 172 : 300), p = P[i]; if (head) continue; if (S.phase === 'idle' && mob && p.y > H - 214) continue;
    const beam = Math.max(...[0, Math.PI].map((k) => { const a = Math.atan2((p.y - cy0 - 84 * scale()) * 1.35, p.x - cx0), d = Math.abs(((a - S.beam - k + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI); return Math.exp(-((d / .3) ** 2)); }));
    if (S.phase === 'res' && mob && p.y > resTop - 20) continue; boat(g, p.x, p.y, p.h, t, i, dim, S.phase === 'flash' && S.lit.b === i ? LEVEL[S.lit.w] : S.phase === 'idle' ? .25 + beam * .75 : 0);
    if (S.reveal?.b === i && S.phase === 'gap') { g.strokeStyle = S.reveal.ok ? 'rgba(242,182,81,.95)' : 'rgba(243,234,210,.6)'; g.lineWidth = 2; g.beginPath(); g.arc(p.x, p.y, 30 * scale(), 0, 7); g.stroke(); }
    if (S.phase === 'res') { S.marks[i].forEach((ok, w) => { const x = p.x + (w - 1) * 15, y = p.y + (p.y > H - 110 ? -30 : 28); g.beginPath(); g.arc(x, y, 5, 0, 7); if (ok) { glow(g, x, y, 17, .5); g.beginPath(); g.arc(x, y, 5, 0, 7); g.fillStyle = '#ffd98c'; g.fill(); } else { g.strokeStyle = 'rgba(243,234,210,.75)'; g.lineWidth = 1.5; g.stroke(); } }); }
  }
  const s = scale(); if (land) g.drawImage(land, cx0 - 120 * s, cy0 - 60 * s, 240 * s, 220 * s); const L = test ? .55 + S.blink * .45 : .85; glow(g, cx0, cy0, (test ? 34 + S.blink * 26 : 78) * s, L * .8); g.fillStyle = `rgba(255,243,206,${L})`; g.beginPath(); g.arc(cx0, cy0, 5.4 * s, 0, 7); g.fill();
} });
let resTop = 1e9; new ResizeObserver(() => { if (!$('#res').hidden) resTop = $('#res').getBoundingClientRect().top + 60; }).observe($('#res'));
function drawBlind(g, dt, t) {
  const b = S.bl, dir = S.eye === 'r' ? 1 : -1, X = (deg) => cx0 + dir * Math.tan(deg * RAD) * b.d * pxcm(), y = cy0 + Math.tan(TILT * RAD) * b.d * pxcm(); if (b.hold > 0) b.hold -= dt; else if (!b.done) { b.a += dt * 1.5 * S.speed; const x = X(b.a); if (x > W - 8 || x < 8) endBlind(); }
  if (b.done) { g.strokeStyle = 'rgba(243,234,210,.4)'; g.fillStyle = '#f3ead2'; g.font = '15px "Gowun Dodum", sans-serif'; g.textAlign = 'center'; g.lineWidth = 1; for (let a = 5; a <= 20; a += 5) { g.beginPath(); g.moveTo(X(a), y + 26); g.lineTo(X(a), y + 36); g.stroke(); g.fillText(`${a}도`, X(a), y + 54); } if (b.out !== null) { const e = b.back ?? b.a; g.fillStyle = 'rgba(242,182,81,.2)'; g.strokeStyle = '#f2b651'; g.beginPath(); g.ellipse((X(b.out) + X(e)) / 2, y, Math.abs(X(e) - X(b.out)) / 2 + 2, 17, 0, 0, 7); g.fill(); g.stroke(); } }
  const r = Math.min(5, Math.tan(.6 * RAD) * b.d * pxcm()); glow(g, X(b.a), y, r * 3.2, .5); g.fillStyle = '#ffe6ae'; g.beginPath(); g.arc(X(b.a), y, r, 0, 7); g.fill();
}

/* ---------- 조작 ---------- */
for (let i = 0; i < 12; i++) { const b = document.createElement('button'); b.type = 'button'; b.setAttribute('aria-label', `${where(i)} 배`); b.onclick = () => answer(i); $('#boats').append(b); }
S.pxcm = mm; layout(); screen('idle'); audio.bindMute($('#b-mute'));
$('#b-go').onclick = $('#b-again').onclick = start; $('#b-none').onclick = () => answer(-1); $('#b-quit').onclick = $('#b-back').onclick = $('#bl-x').onclick = idle; $('#b-blind').onclick = openBlind; $('#bl-go').onclick = sail; $('#bl-mark').onclick = mark;
$('#card').oninput = (e) => { S.pxcm = +e.target.value / side(); $('#cardbox').style.width = `${e.target.value}px`; WL?.record({ pxcm: +S.pxcm.toFixed(2) }); const v = e.target.value; blindText(); e.target.value = v; };
for (const k of ['r', 'l']) $(`#eye-${k}`).onclick = () => { S.eye = k; for (const j of ['r', 'l']) $(`#eye-${j}`).setAttribute('aria-pressed', String(j === k)); };
$('#b-share').onclick = () => WL?.share({ title: '눈가의 불빛', text: `등대만 바라보면서 눈가의 불빛 ${S.sum.total}번 중 ${S.sum.seen}번을 알아챘어요.` });
addEventListener('keydown', (e) => { if (e.repeat) return; if (e.key === 'Escape' && S.phase !== 'idle') idle(); if (S.phase === 'ask' && (e.key === '0' || e.key.toLowerCase() === 'n')) answer(-1); if (S.phase === 'ask' && /^[1-9]$/.test(e.key)) { const m = { 9: 7, 8: 6, 7: 5, 4: 4, 1: 3, 2: 2, 3: 1, 6: 0 }[e.key]; if (m !== undefined) answer(m); } if (S.phase === 'blplay' && e.key === ' ' && document.activeElement?.tagName !== 'BUTTON') { e.preventDefault(); mark(); } });
document.addEventListener('visibilitychange', () => { if (document.hidden && ['wait', 'flash'].includes(S.phase)) { S.lit = null; arm(); } });
window.__lab = { S, makePlan, tally, LEVEL, get P() { return P; }, get c() { return [cx0, cy0]; } };
