import { $, $$, reduced, loop, audio, haptic, shader, clamp, lerp } from '../lib/kit.js';
import { PLATES, W, H, FONT } from './plates.js';
import { TESTS, verdict } from './bench.js';
import { WHY, BENCH_WHY } from './why.js';

const N = PLATES.length, KEY = 'wl_illusions'; let ans = {}; try { const j = JSON.parse(localStorage.getItem(KEY)); if (j && typeof j.ans === 'object' && j.ans) ans = j.ans; } catch { /* 깨진 저장 */ }
const keep = () => { try { localStorage.setItem(KEY, JSON.stringify({ ans })); } catch { /* 저장 불가 */ } };
const signed = (v) => `${v > 0 ? '+' : v < 0 ? '−' : '±'}${Math.abs(v).toFixed(1)}`, round1 = (v) => Math.round(v * 10) / 10;
const S = PLATES.map((p) => ({ v: p.knob?.v ?? 0, k: 0, kt: 0, S: 1, css: 1, ...p.init }));

/* ---------- 책상: 회청색 펠트, 창으로 든 볕, 도판을 넣어 두던 천 표지 ---------- */
const desk = $('#desk'); let gl = null, prog = null; try { gl = shader(desk, { preserveDrawingBuffer: true }); prog = gl?.program(`uniform vec2 uR; uniform vec4 uB; uniform float uD;
float h(vec2 q){ q=fract(q*vec2(123.34,456.21)); q+=dot(q,q+45.32); return fract(q.x*q.y); }
float n(vec2 q){ vec2 i=floor(q),f=fract(q); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
float fb(vec2 q){ float a=0.,w=.5; for(int i=0;i<5;i++){ a+=w*n(q); q=mat2(1.6,1.2,-1.2,1.6)*q+3.; w*=.5; } return a; }
float bx(vec2 q,vec2 b,float r){ vec2 d=abs(q)-b+r; return length(max(d,0.))+min(max(d.x,d.y),0.)-r; }
void main(){ vec2 p=vec2(uv.x,1.-uv.y)*uR; 
 // 펠트: 여러 방향으로 눌린 털
 float f=0.; for(int i=0;i<5;i++){ float a=float(i)*1.31+n(p*.03+float(i)*7.)*1.6; vec2 d=vec2(cos(a),sin(a)); vec2 q=vec2(dot(p,d)*.07,dot(p,vec2(-d.y,d.x))*.75)+float(i)*13.; f+=n(q); } f/=5.; float g=fb(p*.012);
 vec3 c=mix(vec3(.185,.25,.29),vec3(.26,.335,.375),f*1.3-.15+.25*(g-.5));
 vec2 bc=(uB.xy+uB.zw)*.5,bh=(uB.zw-uB.xy)*.5; vec2 q=p-bc; float sh=bx(q-vec2(9.,16.),bh,6.); c*=1.-.6*smoothstep(34.,-18.,sh); float d=bx(q,bh,5.);
 if(d<1.){ float w=sin(p.x*2.4+n(p*.3)*2.)*sin(p.y*2.4+n(p*.3+9.)*2.); vec3 k=vec3(.55,.185,.125)*(.86+.11*w+.24*(fb(p*.03)-.5)+.12*h(floor(p))); float e=smoothstep(0.,-5.,d); k*=.72+.28*e; k+=.10*smoothstep(3.5,1.,abs(d+3.))*step(q.x+q.y,0.); float s=abs(q.x+bh.x-15.); k*=1.-.35*smoothstep(3.,0.,s); c=mix(c,k,smoothstep(1.,-.5,d)); }
 // 창 볕: 비스듬한 창살 무늬
 vec2 l=(p-uR*vec2(.5,.42)); l=vec2(l.x+l.y*.55,l.y-l.x*.12)/max(uR.x*.62,uR.y*.55); vec2 m=abs(l); float win=smoothstep(.62,.50,m.x)*smoothstep(.60,.48,m.y); win*=1.-.55*smoothstep(.034,.012,abs(l.x))-.55*smoothstep(.030,.010,abs(l.y+.05)); c*=.72+.62*clamp(win,0.,1.)*vec3(1.08,1.,.88); c*=1.-.35*pow(length((uv-.5)*1.25),2.6); c+=(h(p+.5)-.5)*.018; o=vec4(pow(clamp(c,0.,1.),vec3(.92)),1.); }`); } catch { gl = null; }
function paintDesk() { if (!gl || !prog) return; const d = Math.min(devicePixelRatio || 1, 2); desk.width = Math.round(innerWidth * d); desk.height = Math.round(innerHeight * d); const b = $('#pile').getBoundingClientRect(), m = (innerWidth <= 760 || (innerWidth <= 1000 && innerHeight > innerWidth)) ? 6 : 20; gl.draw(prog, { uR: [innerWidth, innerHeight], uB: [b.left - m, b.top - m * 0.7, b.right + m, b.bottom + m] }); }
desk.addEventListener('webglcontextlost', () => { gl = null; });

/* ---------- 도판 두 장: 위에 있는 장과 갈아 끼울 장 ---------- */
let [top, other] = $$('.sheet').map((el) => ({ el, cv: $('.art', el), i: -1 })), cur = 0, dirty = true, paused = reduced(), gaze = 0, busy = null;
for (const s of [top, other]) s.c = s.cv.getContext('2d');
function mount(sh, i) { const p = PLATES[i], s = S[i]; sh.i = i; const css = sh.cv.clientWidth / W || 1, sc = css * Math.min(devicePixelRatio || 1, 2.5), w = Math.round(W * sc); if (sh.cv.width !== w) { sh.cv.width = w; sh.cv.height = Math.round(H * sc); } s.S = w / W; s.css = css; if (p.build && s.scene?.S !== s.S) p.build(s); $('.sheet__no', sh.el).textContent = `도판 ${i + 1}`; $('.sheet__title', sh.el).textContent = p.title; sh.cv.setAttribute('aria-label', p.aria); sh.cv.classList.toggle('can-grab', !!p.grab || !!p.bench); draw(sh); }
function draw(sh) { const p = PLATES[sh.i], s = S[sh.i], c = sh.c; c.setTransform(s.S, 0, 0, s.S, 0, 0); p.draw(c, s); c.setTransform(1, 0, 0, 1, 0, 0); if (sh === top) read(); }
let lastRead = ''; function read() { const p = PLATES[top.i], s = S[top.i], t = gaze > 0 ? `${Math.ceil(gaze)}초 남음` : p.ok != null && ans[p.id] == null ? '' : p.read(s); // 답하기 전에는 정답을 적지 않는다
  const el = $('.sheet__read', top.el); if (el.textContent !== t) el.textContent = t; lastRead = t; }
const place = (sh, x, r = 0, y = 0) => { sh.el.style.transform = x || r || y ? `translate(${x}px,${y}px) rotate(${r}deg)` : ''; };
const away = () => -(innerWidth * 0.75 + top.el.clientWidth * 0.6);
function settle() { place(top, 0); top.el.style.zIndex = 2; other.el.style.zIndex = 1; other.el.style.visibility = 'hidden'; top.el.removeAttribute('inert'); other.el.setAttribute('inert', ''); }
function swap() { [top, other] = [other, top]; cur = top.i; settle(); dirty = true; }
const slide = (from, to, ms, fn, end) => { const t0 = performance.now(); let raf; const f = (now) => { const t = clamp((now - t0) / ms), e = 1 - (1 - t) ** 3; fn(lerp(from, to, e), e); if (t < 1) raf = requestAnimationFrame(f); else done(); }, done = () => { cancelAnimationFrame(raf); if (busy === api) busy = null; end(); }, api = { finish() { fn(to, 1); done(); } }; busy = api; raf = requestAnimationFrame(f); };
const paperSound = () => { audio.noise({ dur: 0.3, gain: 0.1, freq: 2600, slideTo: 900, q: 0.7 }); audio.noise({ at: audio.now + 0.24, dur: 0.07, gain: 0.09, freq: 420, q: 0.8 }); };
/** 장을 넘긴다. from은 손으로 끌던 위치 */
function turn(i, from = null) {
  i = (i + N) % N; if (busy) busy.finish(); if (i === cur) return; stopGaze(); parkTools(); paperSound(); haptic(8);
  const fwd = i > cur ? !(cur === 0 && i === N - 1) : cur === N - 1 && i === 0; if (other.i !== i || from === null) mount(other, i); other.el.style.visibility = ''; leave(cur);
  if (reduced()) { swap(); show(); return; }
  if (fwd) { other.el.style.zIndex = 1; top.el.style.zIndex = 2; place(other, 0); const gone = top; slide(from ?? 0, away(), 420, (x) => place(gone, x, x * 0.012, Math.abs(x) * 0.05), () => { swap(); }); cur = i; show(); } else { other.el.style.zIndex = 3; const inn = other; slide(from ?? away(), 0, 420, (x) => place(inn, x, x * 0.012, Math.abs(x) * 0.05), () => { swap(); }); cur = i; show(); }
}
function leave(i) { const s = S[i], p = PLATES[i]; s.held = false; if (p.id === 'benham') { s.on = false; s.w = 0; } if (p.id === 'spiral') s.still = false; if (p.id === 'afterimage') s.blank = false; if (p.id === 'checker') s.cx = s.cy = 0; }
const at = () => (busy && top.i !== cur ? other : top);

/* ---------- 손: 그림을 만지거나, 종이를 밀어 넘긴다 ---------- */
let g = null; const pile = $('#pile');
pile.addEventListener('pointerdown', (e) => {
  if (g || (e.pointerType === 'mouse' && e.button)) return; if (busy) busy.finish(); const p = PLATES[cur], s = S[cur], r = top.cv.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * W, y = (e.clientY - r.top) / r.height * H, on = e.target === top.cv; g = { id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now(), vx: 0, dx: 0 }; pile.setPointerCapture(e.pointerId);
  if (on && gaze <= 0 && ((p.grab && (!p.grab.hit || p.grab.hit(s, x, y))) || (p.bench && B.trial && !B.shown))) { g.mode = 'art'; g.r = r; if (p.grab) p.grab.down(s, x, y); else { g.v = B.val; g.ax = x; g.ay = y; } dirty = true; } else g.mode = 'sheet';
});
pile.addEventListener('pointermove', (e) => {
  if (!g || e.pointerId !== g.id) return; const now = performance.now(), dt = (now - g.t) / 1000, p = PLATES[cur], s = S[cur];
  if (g.mode === 'art') { const x = (e.clientX - g.r.left) / g.r.width * W, y = (e.clientY - g.r.top) / g.r.height * H; if (p.grab) p.grab.move(s, x, y, dt); else B.set(g.v + TESTS[B.id].drag(B.trial, x - g.ax, y - g.ay, g.ax)); g.t = now; syncCtl(); dirty = true; return; }
  const dx = e.clientX - g.x; if (dt > 0.002) g.vx = lerp(g.vx, (dx - g.dx) / dt, 0.5); g.t = now; g.dx = dx; if (Math.abs(dx) < 6 && !g.go) return; const go = dx < 0 ? 1 : -1; if (g.go !== go) { g.go = go; mount(other, (cur + go + N) % N); other.el.style.visibility = ''; other.el.style.zIndex = go > 0 ? 1 : 3; place(top, 0); if (go > 0) place(other, 0); }
  if (go > 0) place(top, dx, dx * 0.012, Math.abs(dx) * 0.05); else { const x = away() + dx * 2.2; place(other, Math.min(0, x), Math.min(0, x) * 0.012, Math.abs(Math.min(0, x)) * 0.05); }
});
const lift = (e) => { if (!g || e.pointerId !== g.id) return; const q = g; g = null; if (q.mode === 'art') { PLATES[cur].grab?.up?.(S[cur]); haptic(5); syncCtl(); dirty = true; return; } if (!q.go) return; if (Math.abs(q.dx) > 80 || (Math.abs(q.vx) > 500 && Math.sign(q.vx) === -q.go)) { const i = (cur + q.go + N) % N; turn(i, q.go > 0 ? q.dx : Math.min(0, away() + q.dx * 2.2)); } else if (q.go > 0) slide(q.dx, 0, 220, (x) => place(top, x, x * 0.012, Math.abs(x) * 0.05), settle); else { const o = other; slide(Math.min(0, away() + q.dx * 2.2), away(), 260, (x) => place(o, x), settle); } };
pile.addEventListener('pointerup', lift); pile.addEventListener('pointercancel', lift);
$('#b-prev').onclick = () => { audio.ensure(); turn(cur - 1); }; $('#b-next').onclick = () => { audio.ensure(); turn(cur + 1); }; $('#b-measure').onclick = () => { audio.ensure(); turn(N - 1); };
addEventListener('keydown', (e) => { if (e.ctrlKey || e.metaKey || e.altKey || $('dialog[open]')) return; const t = e.target, busyKey = t.matches?.('input, .tool, [role="tab"]'); if (!busyKey && e.key === 'ArrowRight') turn(cur + 1); else if (!busyKey && e.key === 'ArrowLeft') turn(cur - 1); else if (PLATES[cur].game && /^[1-4]$/.test(e.key)) { e.preventDefault(); answer($$('#inks button')[e.key - 1].dataset.ink); } });

/* ---------- 해설지 ---------- */
const st = () => S[cur], pl = () => PLATES[cur], show_ = (id, v) => { $(id).hidden = !v; };
function show() {
  const p = pl(), s = st(), note = $('#note'); if (!p.bench) s.kt = s.k = 0; $('#nav-n').textContent = `${cur + 1} / ${N}`; show_('#n-plate', !p.game && !p.bench); show_('#n-game', !!p.game); show_('#n-bench', !!p.bench); note.scrollTop = 0; note.classList.remove('is-in'); void note.offsetWidth; note.classList.add('is-in');
  if (p.game) nextWord(); else clearTimeout(wordT); if (p.bench) { if (!B.trial) newTrial(); profile(); } else if (!p.game) sheetNote(); dirty = true; try { history.replaceState(null, '', cur ? `#${p.id}` : location.pathname); } catch { /* 파일로 연 경우 */ }
}
function sheetNote() {
  const p = pl(), s = st(), done = ans[p.id] != null, looked = !p.gaze || s.looked || done; $('#n-lead').textContent = done ? '' : (looked && p.gaze ? '' : p.lead || ''); show_('#n-gaze', p.gaze && (!looked || done)); $('#n-gaze').classList.toggle('k-btn--go', !done); $('#n-gaze').textContent = gaze > 0 ? '응시 취소' : `${p.gaze}초 응시 ${done ? '다시 ' : ''}시작`;
  show_('#n-q', looked); show_('#n-a', looked); $('#n-q').textContent = p.q || ''; $('#n-a').innerHTML = p.a.map((a, i) => `<button type="button" data-a="${i}" class="${done && ans[p.id] === i ? 'is-mine' : ''}${done && p.ok === i ? ' is-true' : ''}">${a}</button>`).join('');
  show_('#n-out', done); $('#n-mark').textContent = done && p.ok != null ? (ans[p.id] === p.ok ? '맞았습니다' : '눈이 속았습니다') : ''; $('#n-say').textContent = p.say; show_('#n-proof', done); show_('#n-alt', !!p.alt && (done || p.early)); show_('#n-knob', !!p.knob && (done || p.early)); show_('#n-ctl', done || p.early); show_('#n-why', done); if (p.knob) { const k = $('#k-in'); k.min = p.knob.min; k.max = p.knob.max; $('#k-label').textContent = p.knob.label; } syncCtl();
}
function syncCtl() { const p = pl(), s = st(); if (p.knob) { $('#k-in').value = s.v; $('#k-val').textContent = p.knob.fmt(s); } if (p.alt) $('#n-alt').textContent = p.alt[2] ? p.alt[2](s) : p.alt[0]; $('#n-proof').textContent = s.kt ? '되돌리기' : p.proof; $('#n-proof').setAttribute('aria-pressed', String(!!s.kt)); }
$('#n-a').addEventListener('click', (e) => { const b = e.target.closest('[data-a]'); if (!b) return; audio.ensure(); const p = pl(); ans[p.id] = +b.dataset.a; keep(); p.answered?.(st()); audio.noise({ dur: 0.06, gain: 0.24, freq: 300, q: 0.7 }); audio.tone({ freq: p.ok != null && +b.dataset.a !== p.ok ? 180 : 330, type: 'triangle', dur: 0.22, gain: 0.1, send: 0.2 }); haptic(12); sheetNote(); if (p.tool) offer(p.tool); if (e.detail === 0) $('#n-proof').focus({ preventScroll: true }); dirty = true; if ((innerWidth <= 760 || (innerWidth <= 1000 && innerHeight > innerWidth)) || innerHeight <= 520) $('#n-out').scrollIntoView({ block: 'start', behavior: reduced() ? 'auto' : 'smooth' }); });
$('#n-proof').onclick = () => { audio.ensure(); const s = st(); s.kt = s.kt ? 0 : 1; pl().onProof?.(s); if (reduced()) s.k = s.kt; audio.noise({ dur: 0.35, gain: 0.07, freq: s.kt ? 900 : 2200, slideTo: s.kt ? 2600 : 800, q: 1 }); syncCtl(); dirty = true; };
$('#n-alt').onclick = () => { audio.ensure(); pl().alt[1](st()); audio.noise({ dur: 0.05, gain: 0.12, freq: 1300 }); syncCtl(); dirty = true; };
$('#k-in').addEventListener('input', () => { st().v = +$('#k-in').value; syncCtl(); dirty = true; });
function stopGaze() { if (gaze > 0) { gaze = 0; } }
$('#n-gaze').onclick = () => { audio.ensure(); const p = pl(), s = st(); if (gaze > 0) { gaze = 0; sheetNote(); dirty = true; return; } s.kt = s.k = 0; p.gazeStart?.(s); gaze = p.gaze; $('#n-gaze').textContent = '응시 취소'; audio.tone({ freq: 440, dur: 0.2, gain: 0.08, send: 0.3 }); dirty = true; };
function why(t, h) { $('#w-t').textContent = t; $('#w-body').innerHTML = h; $('#d-why').showModal(); $('#d-why').scrollTop = 0; }
$('#n-why').onclick = () => why(pl().title, WHY[pl().id]); $('#s-why').onclick = () => why('스트룹 색깔 시험', WHY.stroop);
for (const d of $$('dialog')) d.addEventListener('click', (e) => { if (e.target === d || e.target.closest('[data-shut]')) d.close(); });

/* ---------- 스트룹 ---------- */
const INK = [['red', '빨강', '#c3201f'], ['blue', '파랑', '#1d56b4'], ['green', '초록', '#1c7a41'], ['amber', '노랑', '#b97f00']], gs = S[PLATES.findIndex((p) => p.game)], avg = (a) => a.reduce((x, y) => x + y, 0) / a.length; let now_ = null, shown = 0, wordT = 0, streak = 0, bestStreak = 0, errors = 0; const rts = { con: [], inc: [] };
function nextWord() { clearTimeout(wordT); now_ = null; gs.word = '+'; gs.color = '#11151f'; dirty = true; wordT = setTimeout(() => { const w = INK[Math.floor(Math.random() * 4)], con = Math.random() < 1 / 3, o = INK.filter((x) => x !== w), k = con ? w : o[Math.floor(Math.random() * 3)]; now_ = { w: w[0], k: k[0], con }; gs.word = w[1]; gs.color = k[2]; draw(at()); shown = performance.now(); }, 350); }
function answer(k) { if (!now_) return; audio.ensure(); const ms = Math.round(performance.now() - shown), q = now_; if (k === q.k) { streak++; bestStreak = Math.max(bestStreak, streak); if (ms < 3000) (q.con ? rts.con : rts.inc).push(ms); $('#s-rt').textContent = `${ms} ms · ${q.con ? '일치' : '불일치'}`; audio.tone({ freq: 520 + Math.min(streak, 12) * 30, type: 'triangle', dur: 0.12, gain: 0.09 }); } else { streak = 0; errors++; $('#s-rt').textContent = q.k !== q.w && k === q.w ? '글자 뜻에 속았어요' : '다른 색이에요'; audio.tone({ freq: 150, type: 'triangle', dur: 0.2, gain: 0.12 }); } gs.note = `연속 ${streak}회${bestStreak > 1 ? ` · 최고 ${bestStreak}` : ''}`; ans.stroop = 1; keep();
  if (rts.con.length >= 3 && rts.inc.length >= 3) { const c = Math.round(avg(rts.con)), i = Math.round(avg(rts.inc)); $('#s-sum').textContent = `간섭 효과 ${i - c >= 0 ? '+' : ''}${i - c} ms. 뜻과 색이 다를 때 ${i} ms, 같을 때 ${c} ms, 실수 ${errors}번입니다.`; } else $('#s-sum').textContent = `간섭 효과를 계산하려면 ${Math.max(0, 3 - rts.con.length) + Math.max(0, 3 - rts.inc.length)}문제 이상 더 필요합니다.`; nextWord(); }
$('#inks').addEventListener('click', (e) => { const b = e.target.closest('[data-ink]'); if (b) answer(b.dataset.ink); });

/* ---------- 측정 ---------- */
const bs = S[N - 1], B = { id: 'ml', trial: null, val: 0, shown: false, set(v) { const t = TESTS[B.id]; B.val = clamp(Math.round(v / t.step) * t.step, t.min, t.max); $('#t-in').value = B.val; $('#t-val').textContent = t.fmt(B.val); if (B.shown) { B.shown = false; bs.kt = 0; bs.note = '조절 중'; } dirty = true; } };
bs.paint = (c) => { if (B.trial) TESTS[B.id].draw(c, B.trial, B.val, bs.k); };
const saved = window.WonderLab?.load?.().illusions || {}, bestStore = { ...(saved.benches || {}) }; if (saved.best && typeof saved.best.pct === 'number') bestStore.ml = bestStore.ml == null ? saved.best.pct : Math.min(bestStore.ml, saved.best.pct);
const session = Object.fromEntries(Object.keys(TESTS).map((k) => [k, []])), log = [];
function newTrial() { const t = TESTS[B.id]; B.trial = t.make(bs.S); B.shown = false; bs.k = bs.kt = 0; const i = $('#t-in'); i.min = t.min; i.max = t.max; i.step = t.step; $('#t-label').textContent = t.label; $('#t-task').textContent = t.task; B.set(B.trial.start); bs.note = '같아 보일 때 확인'; $('#t-check').disabled = false; $('#t-check').classList.add('k-btn--go'); $('#t-next').classList.remove('k-btn--go'); }
function profile() { const av = []; $('#t-prof').innerHTML = Object.keys(TESTS).map((id) => { const l = session[id], a = l.length ? avg(l.map(Math.abs)) : null, b = bestStore[id]; if (a != null) av.push(a); return `<li class="${id === B.id ? 'is-current' : ''}"><span>${TESTS[id].name}</span><i><b style="width:${a == null ? 0 : clamp(a / 30 * 100, 2, 100)}%"></b></i><span class="k-num">${a == null ? '–' : `${a.toFixed(1)}%`}</span><small class="k-num">${b != null ? `최고 ${b}%` : ''}</small></li>`; }).join(''); $('#t-all').textContent = av.length ? `평균 ${avg(av).toFixed(1)}%` : '측정 전'; $('#t-share').disabled = !av.length; for (const b of $$('#tabs button')) { b.setAttribute('aria-selected', String(b.dataset.b === B.id)); b.classList.toggle('is-on', b.dataset.b === B.id); b.tabIndex = b.dataset.b === B.id ? 0 : -1; } }
$('#tabs').innerHTML = Object.keys(TESTS).map((id) => `<button class="k-btn" type="button" role="tab" data-b="${id}">${TESTS[id].name}</button>`).join(''); const pick = (id) => { B.id = id; newTrial(); profile(); }; $('#tabs').addEventListener('click', (e) => { const b = e.target.closest('[data-b]'); if (b) pick(b.dataset.b); }); $('#tabs').addEventListener('keydown', (e) => { const l = $$('#tabs button'), i = l.indexOf(e.target), d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (i >= 0 && d) { e.preventDefault(); const b = l[(i + d + l.length) % l.length]; pick(b.dataset.b); b.focus(); } });
$('#t-in').addEventListener('input', () => B.set(+$('#t-in').value));
for (const [id, d] of [['#t-minus', -1], ['#t-plus', 1]]) { const b = $(id); let h = 0, r = 0; const go = () => B.set(B.val + d * TESTS[B.id].step), stop = () => { clearTimeout(h); clearInterval(r); }; b.addEventListener('pointerdown', (e) => { if (e.button) return; go(); h = setTimeout(() => { r = setInterval(go, 55); }, 380); }); for (const v of ['pointerup', 'pointerleave', 'pointercancel']) b.addEventListener(v, stop); b.addEventListener('click', (e) => { if (e.detail === 0) go(); }); b.addEventListener('contextmenu', (e) => e.preventDefault()); }
$('#t-check').onclick = (e) => {
  if (!B.trial || B.shown) return; audio.ensure(); const t = TESTS[B.id], p = t.pct(B.trial, B.val), a = round1(Math.abs(p)); B.shown = true; bs.kt = 1; if (reduced()) bs.k = 1; $('#t-check').disabled = true; $('#t-check').classList.remove('k-btn--go'); $('#t-next').classList.add('k-btn--go'); bs.note = `오차 ${signed(p)}%`; $('#t-task').textContent = `${verdict(a)}. ${B.id === 'checker' ? '주변을 걷어 낸 두 칸을 견주어 보세요.' : B.id === 'ebb' ? '점선은 왼쪽 원을 그대로 옮긴 것입니다.' : B.id === 'ponzo' ? '점선은 아래 막대를 그대로 옮긴 것입니다.' : B.id === 'pogg' ? '점선은 왼쪽 선을 곧게 이은 것입니다.' : '붉은 선은 위 선분을 그대로 내린 것입니다.'}`; const [x, y] = t.cells(B.trial, B.val); log.unshift({ name: t.name, x, y, p }); session[B.id].push(p); ans.measure = 1; keep();
  const prev = bestStore[B.id], best = prev == null || a < prev; if (best) bestStore[B.id] = a; if (B.id === 'ml') window.WonderLab?.record({ pct: a }, (o, c) => c.pct < o.pct); window.WonderLab?.record({ benches: { ...bestStore } }); if (best && prev != null) window.WonderLab?.toast(`${t.name} 최고 기록 경신: ${a}%`);
  audio.noise({ dur: 0.05, gain: 0.2, freq: 500 }); audio.tone({ freq: a < 6 ? 440 : 220, type: 'triangle', dur: 0.4, gain: 0.12, send: 0.3 }); haptic(12); profile(); dirty = true; if (e.detail === 0) $('#t-next').focus({ preventScroll: true });
};
$('#t-next').onclick = () => { newTrial(); };
$('#t-log').onclick = () => why(TESTS[B.id].name, `${BENCH_WHY[B.id]}<table><thead><tr><th>실험</th><th>정답</th><th>선택</th><th>오차</th></tr></thead><tbody>${log.length ? log.slice(0, 8).map((r) => `<tr><td>${r.name}</td><td>${r.x}</td><td>${r.y}</td><td>${signed(r.p)}%</td></tr>`).join('') : '<tr><td colspan="4">아직 측정 기록이 없습니다.</td></tr>'}</tbody></table>`);
$('#t-share').onclick = () => { const parts = Object.keys(TESTS).filter((id) => session[id].length).map((id) => `${TESTS[id].name} ${avg(session[id].map(Math.abs)).toFixed(1)}%`); window.WonderLab?.share({ title: '착시 연감: 당신의 눈은 얼마나 틀릴까', text: `[착시 연감] 내 눈의 착시 강도 (0%가 완벽)\n${parts.join(' · ')}\n당신의 눈은 몇 % 틀릴까?`, url: new URL('./', location.href).href }); };

/* ---------- 연장: 투명 자와 구멍 뚫린 종이 ---------- */
const mk = (el) => ({ el, cv: $('canvas', el), x: 0, y: 0, r: 0, s: 1, w: 0, h: 0, home: null, out: false, to: null }), ruler = mk($('#ruler')), holes = mk($('#holes')); let u = 1;
const put = (t) => { t.el.style.transform = `translate(${t.x - t.w / 2}px,${t.y - t.h / 2}px) rotate(${t.r}deg) scale(${t.s})`; if (t === ruler) { let a = ((-t.r + 90) % 180 + 180) % 180 - 90; $('#r-deg').textContent = `${a > 0 ? '+' : a < -0.04 ? '−' : ''}${Math.abs(a).toFixed(1)}°`; t.el.setAttribute('aria-valuenow', t.r.toFixed(1)); } else peek(); };
function size(t, w, h, paint) { t.w = w; t.h = h; const d = Math.min(devicePixelRatio || 1, 2.5); t.el.style.width = `${w}px`; t.el.style.height = `${h}px`; t.cv.width = Math.round(w * d); t.cv.height = Math.round(h * d); const c = t.cv.getContext('2d'); c.scale(d, d); paint(c, w, h); }
function buildTools() {
  u = top.cv.clientWidth / W; const phone = (innerWidth <= 760 || (innerWidth <= 1000 && innerHeight > innerWidth)), low = innerHeight <= 520;
  size(ruler, 340 * u + 40, 50, (c, w, h) => { const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, 'rgba(226,238,214,.62)'); gr.addColorStop(0.5, 'rgba(214,230,206,.42)'); gr.addColorStop(1, 'rgba(236,244,226,.7)'); c.fillStyle = gr; c.beginPath(); c.roundRect(0.5, 0.5, w - 1, h - 1, 3); c.fill(); c.strokeStyle = 'rgba(60,84,52,.7)'; c.stroke(); c.strokeStyle = 'rgba(255,255,255,.85)'; c.beginPath(); c.moveTo(3, h - 2.5); c.lineTo(w - 3, h - 2.5); c.stroke(); c.fillStyle = c.strokeStyle = '#1b231a'; c.lineWidth = 1; c.font = '600 12px "IBM Plex Sans KR"'; c.textAlign = 'center'; c.beginPath(); for (let i = 0; i <= 340; i += 10) { const x = 14 + i * u, l = i % 50 === 0 ? 14 : 8; c.moveTo(x, 1); c.lineTo(x, l); if (i % 50 === 0 && i < (u < 0.8 ? 251 : 301)) c.fillText(i, x + (i ? 0 : 2), 25); } c.stroke(); if (u >= 0.8) { c.textAlign = 'left'; c.fillText('px', 14 + 312 * u, 25); } });
  size(holes, 172 * u, 186 * u, (c, w, h) => { c.fillStyle = '#20262a'; c.beginPath(); c.roundRect(0, 0, w, h, 4); c.fill(); c.globalAlpha = 0.05; c.fillStyle = '#fff'; for (let i = 0; i < 260; i++) c.fillRect(Math.random() * w, Math.random() * h, 5, 0.7); c.globalAlpha = 1; c.strokeStyle = 'rgba(255,255,255,.18)'; c.strokeRect(0.5, 0.5, w - 1, h - 1); c.globalCompositeOperation = 'destination-out'; for (const s of [-1, 1]) { c.beginPath(); c.arc(w / 2 + s * 23 * u, 70 * u + s * 36 * u, 14 * u, 0, 7); c.fill(); } c.globalCompositeOperation = 'source-over'; c.lineWidth = 1.5; c.strokeStyle = 'rgba(255,255,255,.35)'; for (const s of [-1, 1]) { c.beginPath(); c.arc(w / 2 + s * 23 * u, 70 * u + s * 36 * u, 14 * u + 0.7, 0, 7); c.stroke(); } });
  $('#h-val').style.fontSize = `${Math.max(12, 15 * u)}px`; const b = pile.getBoundingClientRect(), n = $('#note').getBoundingClientRect();
  if (phone) { ruler.home = { x: b.left + ruler.w * 0.5 + 4, y: b.bottom + 30, r: -1.5, s: 1 }; holes.home = { x: b.right - 44, y: b.bottom + 31, r: 90, s: 0.5 }; } else if (low) { ruler.home = { x: b.right - 90, y: innerHeight - 24, r: -2, s: 0.62 }; holes.home = { x: b.right + 60, y: innerHeight - 32, r: 90, s: 0.36 }; } else { ruler.home = { x: 372 + ruler.w / 2, y: Math.max(b.bottom + 70, innerHeight - 74), r: -2.5, s: 1 }; holes.home = { x: Math.min(n.left - 10, 372 + ruler.w + 96), y: innerHeight - 62, r: 82, s: 0.62 }; }
  for (const t of [ruler, holes]) { if (!t.out) { Object.assign(t, t.home); t.to = null; } put(t); }
}
const artPos = (x, y) => { const r = top.cv.getBoundingClientRect(); return { x: r.left + x * u, y: r.top + y * u }; };
function parkTools() { for (const t of [ruler, holes]) if (t.out) { t.out = false; t.to = { ...t.home }; t.el.classList.remove('is-up'); } }
/** 답한 뒤, 알맞은 연장을 도판 가장자리에 놓아 준다 */
function offer(k) { const t = k === 'ruler' ? ruler : holes, p = k === 'ruler' ? artPos(300, 372) : artPos(500, 300); t.out = true; t.to = { x: p.x, y: p.y, r: k === 'ruler' ? -6 : 4, s: 1 }; t.el.classList.add('is-up'); clack(); }
const clack = () => { audio.noise({ dur: 0.035, gain: 0.16, freq: 1900, q: 1.5 }); audio.tone({ freq: 820, dur: 0.05, gain: 0.035 }); };
function snap(t) {
  if (t === ruler) { for (const a of [-135, -90, -45, 0, 45, 90, 135, 180, -180]) if (Math.abs(t.r - a) < 2.2) t.r = a; } else if (pl().id === 'checker' || (pl().bench && B.id === 'checker')) { const q = (pl().bench ? B.trial : st()).scene, c = artPos((q.cA.x + q.cB.x) / 2, (q.cA.y + q.cB.y) / 2 + 23); if (Math.hypot(t.x - c.x, t.y - c.y) < 26 * Math.max(u, 0.8)) { t.x = c.x; t.y = c.y; t.r = 0; haptic(10); } }
}
const dot = Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).getContext('2d', { willReadFrequently: true });
/** 구멍 속 색을 도판 화소에서 바로 읽는다 */
function peek() { const el = $('#h-val'); if (!holes.out) { el.textContent = '구멍 종이'; return; } const r = top.cv.getBoundingClientRect(), k = top.cv.width / r.width, a = holes.r * Math.PI / 180, v = [-1, 1].map((s) => { const ox = s * 23 * u - 10 * u, oy = 70 * u + s * 36 * u - holes.h / 2, x = holes.x + ox * Math.cos(a) - oy * Math.sin(a), y = holes.y + ox * Math.sin(a) + oy * Math.cos(a); if (x < r.left || x >= r.right || y < r.top || y >= r.bottom) return '–'; dot.drawImage(top.cv, Math.floor((x - r.left) * k), Math.floor((y - r.top) * k), 1, 1, 0, 0, 1, 1); const d = dot.getImageData(0, 0, 1, 1).data; return d[0] === d[1] && d[1] === d[2] ? String(d[0]) : `#${[...d].slice(0, 3).map((q) => q.toString(16).padStart(2, '0')).join('')}`; }); el.textContent = v.every((x) => x === '–') ? '구멍 종이' : v.join(u < 0.9 && v.some((x) => x[0] === '#') ? '\n' : ' · '); }
for (const t of [ruler, holes]) {
  let d = null; t.el.addEventListener('pointerdown', (e) => { if (d || e.button) return; e.preventDefault(); t.el.focus({ preventScroll: true }); t.el.setPointerCapture(e.pointerId); t.to = null; t.out = true; t.el.classList.add('is-up'); const a = t.r * Math.PI / 180, lx = (e.clientX - t.x) * Math.cos(a) + (e.clientY - t.y) * Math.sin(a); d = { ox: t.x - e.clientX, oy: t.y - e.clientY, rot: t === ruler && t.s > 0.9 && lx > t.w * 0.34 ? { a: Math.atan2(e.clientY - t.y, e.clientX - t.x) * 180 / Math.PI - t.r } : null }; if (t.s < 0.99) t.grow = true; if (t === holes) t.r = 0; clack(); });
  t.el.addEventListener('pointermove', (e) => { if (!d) return; if (d.rot) { t.r = ((Math.atan2(e.clientY - t.y, e.clientX - t.x) * 180 / Math.PI - d.rot.a + 540) % 360) - 180; snap(t); } else { t.x = clamp(e.clientX + d.ox, 20, innerWidth - 20); t.y = clamp(e.clientY + d.oy, 20, innerHeight - 20); if (t === holes) snap(t); } put(t); });
  const end = () => { if (!d) return; d = null; if (t === ruler && Math.abs(t.r) < 3) t.r = 0; const b = pile.getBoundingClientRect(); if (t.x < b.left - 20 || t.x > b.right + 20 || t.y > b.bottom + 14) { t.out = false; t.to = { ...t.home }; t.el.classList.remove('is-up'); } clack(); put(t); }; t.el.addEventListener('pointerup', end); t.el.addEventListener('pointercancel', end);
  t.el.addEventListener('keydown', (e) => { const m = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key], q = e.shiftKey ? 12 : 3; if (m) { e.preventDefault(); if (!t.out) offer(t === ruler ? 'ruler' : 'holes'); else { t.to = null; t.x += m[0] * q; t.y += m[1] * q; put(t); } } else if (t === ruler && (e.key === '[' || e.key === ']')) { t.to = null; t.r += e.key === '[' ? -1 : 1; put(t); } else if (e.key === 'Escape' && t.out) { t.out = false; t.to = { ...t.home }; t.el.classList.remove('is-up'); } else if (e.key === 'Enter' && !t.out) offer(t === ruler ? 'ruler' : 'holes'); });
}

/* ---------- 차례 ---------- */
let made = false; const items = $('#items'); items.innerHTML = PLATES.map((p, i) => `<li><button type="button" data-i="${i}"><canvas width="360" height="234"></canvas>${p.title}<small></small></button></li>`).join('');
$('#b-list').onclick = () => { $$('#items button').forEach((b, i) => { const p = PLATES[i], a = ans[p.id]; b.classList.toggle('is-done', a != null); $('small', b).textContent = `도판 ${i + 1} · ${a == null ? p.tag : p.ok == null ? '보았음' : a === p.ok ? '맞았음' : '속았음'}`; }); $('#l-n').textContent = `${N}점 가운데 ${PLATES.filter((p) => ans[p.id] != null).length}점`; $('#d-list').showModal(); $('#d-list').scrollTop = 0; if (!made) { made = true; PLATES.forEach((p, i) => { const c = $$('#items canvas')[i].getContext('2d'), s = { v: p.knob?.v ?? 0, k: 0, kt: 0, S: 0.6, css: 0.6, ...p.init }; if (p.build) p.build(s); if (p.game) { s.word = '빨강'; s.color = '#1d56b4'; } if (p.bench) s.paint = (q) => { q.save(); TESTS.ml.draw(q, { truth: 220, topX: 280, botX: 320 }, 220, 0); q.restore(); }; c.scale(0.6, 0.6); p.draw(c, s); }); } };
items.addEventListener('click', (e) => { const b = e.target.closest('[data-i]'); if (b) { $('#d-list').close(); audio.ensure(); turn(+b.dataset.i); } });
const pb = $('#b-pause'), syncPause = () => { pb.textContent = paused ? '재생' : '멈춤'; pb.setAttribute('aria-pressed', String(paused)); pb.setAttribute('aria-label', paused ? '움직이는 도판 재생' : '움직이는 도판 멈춤'); }; pb.onclick = () => { paused = !paused; if (paused) { S.forEach((s) => { if (s.on) { s.on = false; s.w = 0; } }); syncCtl(); } syncPause(); }; syncPause(); audio.bindMute($('#b-mute'));

/* ---------- 매 순간 ---------- */
let tock = 0;
loop({ render(_, dt) {
  const sh = at(), p = PLATES[sh.i], s = S[sh.i]; if (!p) return; if (gaze > 0) { gaze -= dt; const n = Math.ceil(gaze); if (n !== tock && n <= 3 && n > 0) audio.tone({ freq: 660, dur: 0.07, gain: 0.05 }); tock = n; if (gaze <= 0) { gaze = 0; p.gazeEnd?.(s); s.looked = true; audio.tone({ freq: 880, dur: 0.5, gain: 0.1, send: 0.5 }); haptic(20); sheetNote(); dirty = true; } else if (sh === top) read(); }
  if (Math.abs(s.kt - s.k) > 0.001) { if (!s.held && !(g && g.mode === 'art')) { s.k += clamp(s.kt - s.k, -dt * 1.5, dt * 1.5); dirty = true; } } else if (s.k !== s.kt) { s.k = s.kt; dirty = true; }
  if (p.tick && (!paused || gaze > 0 || s.on || s.w || s.held) && p.tick(s, dt)) dirty = true;
  if (dirty) { dirty = false; draw(sh); if (holes.out && !p.game) peek(); }
  for (const t of [ruler, holes]) { if (t.to) { const e = reduced() ? 1 : 1 - Math.exp(-dt * 11); for (const k of ['x', 'y', 'r', 's']) t[k] += (t.to[k] - t[k]) * e; if (Math.hypot(t.x - t.to.x, t.y - t.to.y) < 0.4 && Math.abs(t.s - t.to.s) < 0.005) { Object.assign(t, t.to); t.to = null; } put(t); } else if (t.grow) { t.s += (1 - t.s) * (1 - Math.exp(-dt * 16)); if (t.s > 0.995) { t.s = 1; t.grow = false; } put(t); } }
} });
function relayout() { if (busy) busy.finish(); mount(top, cur); const t = PLATES[cur]; if (t.bench && B.id === 'checker' && B.trial && B.trial.scene.S !== bs.S) newTrial(); buildTools(); paintDesk(); }
new ResizeObserver(relayout).observe(top.cv); addEventListener('resize', relayout);
const fromHash = () => { const h = location.hash.slice(1), i = PLATES.findIndex((p) => p.id === h); return i < 0 ? 0 : i; }; cur = fromHash(); addEventListener('hashchange', () => { const i = fromHash(); if (i !== cur) turn(i); });
settle(); mount(top, cur); show(); buildTools(); paintDesk(); const refont = () => { buildTools(); dirty = true; }; document.fonts?.ready.then(refont); document.fonts?.addEventListener('loadingdone', refont);
window.__lab = { turn, S, PLATES, TESTS, B, ans, ruler, holes, put, snap, artPos, offer, session, bestStore, get cur() { return cur; }, get busy() { return !!busy; }, get gaze() { return gaze; }, set gaze(v) { gaze = v; }, get top() { return top; }, get word() { return now_; }, get paused() { return paused; } };
