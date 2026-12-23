import { $, clamp, lerp, damp, reduced, loop, fitCanvas, audio, haptic } from '../lib/kit.js';
import { OBJECTS, MIN_EXP, MAX_EXP, AT, SIZE, POS, cameraX, fmtLength, toSup, ratio } from './data.js';
import { PLATES, COMMON } from './plates.js';
import { WORLD, KOREA } from './geo.js';

const N = OBJECTS.length, clampExp = (v) => clamp(v, MIN_EXP, MAX_EXP);

/* ---------- 바탕 종이: 크기가 바뀌면 종이 색이 바뀌고, 지구를 벗어나면 짙은 하늘빛 성도가 된다 ---------- */
const PAPER = [[-15, 'c9bfcf'], [-11, 'c6cddb'], [-8.7, 'cbdad6'], [-7, 'e2d2cf'], [-5, 'eed9c9'], [-3.6, 'efe0c2'], [0.2, 'f2e7ce'], [2.4, 'e9e8cf'], [4, 'd8e1d9'], [5.6, 'bfd6dc'], [6.25, '1c2b49'], [7.2, '16233f'], [9.1, '2a1c30'], [10.9, '19121b'], [12, '101d38'], [16, '151c3b'], [17.4, '221735'], [18.2, '191a36'], [21, '15132f'], [24, '221431'], [27.2, '0c0e1f']].map(([e, h]) => [e, [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255)]);
function paper(e) { let i = 0; while (i < PAPER.length - 2 && PAPER[i + 1][0] <= e) i++; const [a, p] = PAPER[i], [b, q] = PAPER[i + 1], t = clamp((e - a) / (b - a)); return p.map((v, k) => lerp(v, q[k], t)); }
const night = (e) => { const t = clamp((e - 5.78) / 0.36); return t * t * (3 - 2 * t); };

/* ---------- WebGL ---------- */
const cv = $('#plate'), gl = cv.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });
const VERT = '#version 300 es\nuniform vec4 uR; uniform vec2 uE,uOff; out vec2 p; void main(){ vec2 c=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.; p=c*uE+uOff; gl_Position=vec4(uR.xy+c*uR.zw,0.,1.); }';
const PAPERF = COMMON.replace('uniform float px, t, uA, uDark;', 'uniform float px, t, uA, uDark, uZ; uniform vec3 uC; uniform vec2 uS;') + `void main(){ vec2 q=p*uS; float f=n2(q*.9)*.5+n2(q*vec2(.09,.5))*.3+n2(q*vec2(.45,.07)+9.)*.3+n2(q*2.7)*.25; float bl=fb2(q*.006+3.); vec3 c=uC*(1.+(f-.67)*mix(.055,.10,uDark)); c*=mix(.95+.09*bl,.72+.62*bl,uDark); float sp=smoothstep(.985,1.,n2(q*.23+40.)); c*=1.-.10*sp*(1.-uDark);
  if(uDark>.01) for(int k=0;k<5;k++){ float fr=fract(float(k)/5.-uZ*.21); float sc=exp2(fr*2.6-1.); float al=smoothstep(0.,.25,fr)*smoothstep(1.,.75,fr); vec2 u=(p*uS-uS*0.)/(74.*sc)+float(k)*17.3+floor(uZ*.21-float(k)/5.)*3.7,i=floor(u),h=h22(i); if(h.x+h.y<.9){ float l=length(fract(u)-.5-(h-.5)*.8)*74.*sc; float R=.55+1.3*h.x*h.y*3.; c=mix(c,mix(vec3(.97,.92,.80),vec3(.80,.88,1.),h.y),smoothstep(R+.7,R-.5,l)*al*uDark*(.35+.5*h.x)); } }
  vec2 e=(uS-abs(q))/min(uS.x,uS.y); float v=min(e.x,e.y); c*=1.-mix(.13,.34,uDark)*pow(clamp(1.-v*1.5,0.,1.),2.2); o=vec4(c,1.); }`;
const progs = new Map();
/* 그림판 준비는 뒤에서 나란히 시켜 두고, 다 된 것부터 물감이 번지듯 나타난다 */
let PAR = gl?.getExtension('KHR_parallel_shader_compile');
function program(key, wait) {
  let r = progs.get(key);
  if (!r) { const mk = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; }, p = gl.createProgram(), a = mk(gl.VERTEX_SHADER, VERT), b = mk(gl.FRAGMENT_SHADER, key === 'paper' ? PAPERF : PLATES[key].src); gl.attachShader(p, a); gl.attachShader(p, b); gl.linkProgram(p); r = { p, a, b, ok: null, born: 0, u: new Proxy({}, { get: (o, k) => (k in o ? o[k] : (o[k] = gl.getUniformLocation(p, k))) }) }; progs.set(key, r); }
  if (r.ok === null && (wait || !PAR || gl.getProgramParameter(r.p, PAR.COMPLETION_STATUS_KHR))) { r.ok = gl.getProgramParameter(r.p, gl.LINK_STATUS); r.born = performance.now(); if (!r.ok && !gl.isContextLost()) console.error(key, gl.getShaderInfoLog(r.b), gl.getProgramInfoLog(r.p)); }
  return r.ok ? r : null;
}
/* 지도 텍스처: r = 땅, g = 바닷가에서 번진 정도 */
const tex = {};
function mapTexture(kind) {
  if (tex[kind]) return tex[kind]; const w = kind === 'earth' ? 2048 : 1400, h = kind === 'earth' ? 1024 : 1680, c = document.createElement('canvas'), x = c.getContext('2d', { willReadFrequently: true }); c.width = w; c.height = h; x.fillStyle = '#000'; x.fillRect(0, 0, w, h);
  // 한반도 판: 서울과 부산의 가운데를 원점으로, 두 도시 사이가 반지름 1의 지름이 되게 편다
  const la0 = (37.5665 + 35.1796) / 2, lo0 = (126.978 + 129.0756) / 2, ck = Math.cos(la0 * Math.PI / 180), dx = (129.0756 - 126.978) * ck, dy = 35.1796 - 37.5665, D = Math.hypot(dx, dy) / 2;
  const f = kind === 'earth' ? (a, b) => [(a / 10 + 180) / 360 * w, (90 - b / 10) / 180 * h] : (a, b) => [((a / 1000 - lo0) * ck / D / 3.5 + 0.5) * w, (0.5 - (b / 1000 - la0) / D / 4.2) * h];
  const path = () => { x.beginPath(); for (const q of kind === 'earth' ? WORLD : KOREA) { for (let i = 0; i < q.length; i += 2) { const s = f(q[i], q[i + 1]); if (i) x.lineTo(...s); else x.moveTo(...s); } x.closePath(); } };
  x.fillStyle = '#f00'; path(); x.fill('evenodd'); if (kind !== 'earth') { x.fillStyle = '#f00'; path(); x.fill(); } // 섬이 겹쳐도 비지 않게
  const s = document.createElement('canvas'), y = s.getContext('2d'); s.width = w; s.height = h; if ('filter' in y) y.filter = `blur(${kind === 'earth' ? 9 : 26}px)`; y.drawImage(c, 0, 0); const A = x.getImageData(0, 0, w, h), B = y.getImageData(0, 0, w, h).data; for (let i = 0; i < A.data.length; i += 4) { A.data[i + 1] = B[i]; A.data[i + 2] = 0; A.data[i + 3] = 255; }
  const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, A); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, kind === 'earth' ? gl.REPEAT : gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); return (tex[kind] = t);
}
const setup = () => { gl.bindVertexArray(gl.createVertexArray()); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); }; if (gl) setup();
cv.addEventListener('webglcontextlost', (e) => e.preventDefault()); cv.addEventListener('webglcontextrestored', () => { progs.clear(); for (const k in tex) delete tex[k]; PAR = gl.getExtension('KHR_parallel_shader_compile'); setup(); });
/** 그림판 한 장. x, y는 화면 px(아래로 +), r은 반지름 px, W·H는 그리는 판의 CSS 크기 */
function plate(kind, x, y, r, a, t, dark, W, H, dpr) {
  const P = PLATES[kind], g = program(kind); if (!g) return; gl.useProgram(g.p);
  // 화면 밖은 그리지 않도록 사각형을 잘라 낸다
  let x0 = Math.max(x - P.ex * r, -4), x1 = Math.min(x + P.ex * r, W + 4), y0 = Math.max(y - P.ey * r, -4), y1 = Math.min(y + P.ey * r, H + 4); if (x0 >= x1 || y0 >= y1) return;
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, hw = (x1 - x0) / 2, hh = (y1 - y0) / 2;
  gl.uniform4f(g.u.uR, cx / W * 2 - 1, 1 - cy / H * 2, hw / W * 2, hh / H * 2); gl.uniform2f(g.u.uE, hw / r, hh / r); if (g.u.uOff) gl.uniform2f(g.u.uOff, (cx - x) / r, (y - cy) / r);
  if (H > 200) { if (W <= 720) gl.uniform4f(g.u.uFade, (H - fadeAt) * dpr, (H - fadeAt + 46) * dpr, 1, 0); else gl.uniform4f(g.u.uFade, (fadeAt - 6) * dpr, (fadeAt + 70) * dpr, 0, 0); } else gl.uniform4f(g.u.uFade, -2, -1, 0, 0);
  gl.uniform1f(g.u.px, 1 / (r * dpr)); gl.uniform1f(g.u.t, t); gl.uniform1f(g.u.uA, H < 200 ? a : a * Math.min(1, (performance.now() - g.born) / 350 + 0.05)); gl.uniform1f(g.u.uDark, dark);
  if (kind === 'earth' || kind === 'korea') { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, mapTexture(kind)); gl.uniform1i(g.u.uTex, 0); }
  gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
}

/* ---------- 화면 배치 ---------- */
const st = $('#stage'), cx2 = st.getContext('2d'), rule = $('#rule'), rc = rule.getContext('2d'), cap = $('#cap'); let W = 1, H = 1, cx = 0, cy = 0, span = 300, fadeAt = 0;
const V = fitCanvas(st, { ctx: cx2, onResize: (w, h) => { W = w; H = h; place(); } }), G = gl ? fitCanvas(cv, { adapt: true }) : null, U = fitCanvas(rule, { ctx: rc });
function place() { const tall = W <= 720, low = H <= 520; if (tall) { const b = cap.getBoundingClientRect().top || H * 0.6, a = 66; fadeAt = b - 4; cx = W / 2; cy = (a + b) / 2; span = Math.min(W * 0.8, (b - a) * 0.84); } else { const l = low ? 300 : W < 1000 ? 320 : 400, b = low ? 80 : 118, a = low ? 58 : 84; fadeAt = cap.getBoundingClientRect().right || l; cx = (l + W) / 2; cy = (a + H - b) / 2; span = Math.min((W - l) * 0.78, (H - a - b) * 0.9); } }
place();
if (!gl) document.body.insertAdjacentHTML('beforeend', '<p class="flat">이 브라우저에서는 그림을 간단히 보여 드립니다.</p>');

/* ---------- 상태 ---------- */
let exp = 0.23, vel = 0, goal = null, held = false, auto = false, T = 0, focus = -1, dwell = 0, idle = 9, lastTick = Math.round(0.23);
const KEY = 'wl_cosmic-zoom'; let seen = new Set(); try { const s = JSON.parse(localStorage.getItem(KEY)); if (Array.isArray(s?.seen)) seen = new Set(s.seen.filter((k) => OBJECTS.some((o) => o.kind === k))); } catch { /* 깨진 저장 */ }
const nearest = (e) => { let b = 0; for (let i = 1; i < N; i++) if (Math.abs(AT[i] - e) < Math.abs(AT[b] - e)) b = i; return b; };
const setAuto = (v) => { auto = v; $('#b-auto').setAttribute('aria-pressed', String(v)); $('#b-auto').textContent = v ? '여행 멈추기' : '자동 여행'; };
const touch = () => { if (auto) setAuto(false); goal = null; idle = 0; };
function go(e) { if (auto) setAuto(false); vel = 0; goal = clampExp(e); if (reduced()) { exp = goal; goal = null; } }
function step(d) { const from = goal ?? exp, i = nearest(from); let n = i + d; if (d > 0 && AT[i] > from + 0.05) n = i; if (d < 0 && AT[i] < from - 0.05) n = i; go(AT[clamp(n, 0, N - 1)]); }

/* ---------- 손 ---------- */
st.addEventListener('wheel', (e) => { e.preventDefault(); if (e.ctrlKey) { touch(); vel += e.deltaY * 0.03; return; } touch(); const d = clamp(e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY, -240, 240); vel = clamp(vel + d * 0.0075, -16, 16); }, { passive: false });
const pts = new Map(); let pinch = null;
st.addEventListener('pointerdown', (e) => { st.setPointerCapture(e.pointerId); pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); touch(); held = true; vel = 0; if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), e: exp }; } });
let moveT = 0;
function push(de, now) { const dt = clamp((now - moveT) / 1000, 0.004, 0.2); moveT = now; const e0 = exp; exp = clampExp(exp + de); vel = lerp(vel, clamp((exp - e0) / dt, -14, 14), Math.min(1, dt * 22)); }
st.addEventListener('pointermove', (e) => { const p = pts.get(e.pointerId); if (!p) return; const n = { x: e.clientX, y: e.clientY }; pts.set(e.pointerId, n); idle = 0; if (pts.size === 2 && pinch) { const [a, b] = [...pts.values()], d = Math.max(10, Math.hypot(a.x - b.x, a.y - b.y)); push(clampExp(pinch.e - Math.log10(d / pinch.d) * 2) - exp, e.timeStamp); } else if (pts.size === 1) push((p.y - n.y) * 0.0105, e.timeStamp); });
const up = (e) => { pts.delete(e.pointerId); if (pts.size < 2) pinch = null; if (!pts.size && held) { held = false; if (e.timeStamp - moveT > 90) vel = 0; } }; st.addEventListener('pointerup', up); st.addEventListener('pointercancel', up);
/* 자: 끌면 띠가 따라오고, 누르면 그 눈금으로 간다 */
const PPD = () => (U.w < 420 ? 62 : 84); let rd = null;
rule.addEventListener('pointerdown', (e) => { rule.setPointerCapture(e.pointerId); touch(); held = true; vel = 0; rd = { x: e.clientX, x0: e.clientX, far: 0 }; });
rule.addEventListener('pointermove', (e) => { if (!rd) return; const d = rd.x - e.clientX; rd.x = e.clientX; rd.far += Math.abs(d); push(d / PPD(), e.timeStamp); });
const rup = (e) => { if (!rd) return; held = false; if (rd.far < 5) { const b = rule.getBoundingClientRect(), v = exp + (e.clientX - b.left - b.width / 2) / PPD(), i = nearest(v); go(Math.abs(AT[i] - v) < 0.3 ? AT[i] : v); } else if (e.timeStamp - moveT > 90) vel = 0; rd = null; }; rule.addEventListener('pointerup', rup); rule.addEventListener('pointercancel', () => { held = false; rd = null; });
addEventListener('keydown', (e) => { if ($('#list').open || e.ctrlKey || e.metaKey || (e.target instanceof HTMLButtonElement && !e.key.startsWith('Arrow') && !e.key.startsWith('Page'))) return; const m = { ArrowUp: 0.25, ArrowRight: 0.25, '+': 0.25, '=': 0.25, ArrowDown: -0.25, ArrowLeft: -0.25, '-': -0.25 }; if (e.key in m) { e.preventDefault(); go((goal ?? exp) + m[e.key]); } if (e.key === 'PageUp') { e.preventDefault(); step(1); } if (e.key === 'PageDown') { e.preventDefault(); step(-1); } if (e.key === 'Home') go(MIN_EXP); if (e.key === 'End') go(MAX_EXP); });
$('#b-prev').onclick = () => { audio.ensure(); step(-1); }; $('#b-next').onclick = () => { audio.ensure(); step(1); };
$('#b-auto').onclick = () => { audio.ensure(); const v = !auto; goal = null; vel = 0; setAuto(v); if (v && exp >= MAX_EXP - 0.4) exp = MIN_EXP; };
audio.bindMute($('#b-mute'));
$('#b-share').onclick = () => { const o = OBJECTS[nearest(exp)], e = exp.toFixed(1), url = new URL(`./#10^${e}`, location.href).href; window.WonderLab?.share({ title: '우주 스케일 무한 줌', text: `지금 10^${e}m 크기, '${o.name}'(${o.size})를 보고 있어요. 양성자부터 우주 끝까지 줌해 보세요.`, url }); };

/* 깊은 링크 #10^21.0 */
const fromHash = () => { const m = decodeURIComponent(location.hash).match(/^#10\^(-?\d+(?:\.\d+)?)$/); return m && Number.isFinite(+m[1]) ? clampExp(+m[1]) : null; };
{ const v = fromHash(); if (v !== null) exp = v; } addEventListener('hashchange', () => { const v = fromHash(); if (v !== null) go(v); });
/* 다녀온 크기의 폭 */
let lo = exp, hi = exp; const saveRange = () => { const prev = window.WonderLab?.load()['cosmic-zoom']?.best, min = Math.min(lo, prev?.min ?? lo), max = Math.max(hi, prev?.max ?? hi); window.WonderLab?.record({ best: { min, max, span: Math.round((max - min) * 10) / 10 } }); };
addEventListener('pagehide', saveRange); document.addEventListener('visibilitychange', () => { if (document.hidden) saveRange(); });

/* ---------- 차례 ---------- */
const list = $('#list'); $('#items').innerHTML = OBJECTS.map((o, i) => `<li><button type="button" data-i="${i}"><canvas width="236" height="182"></canvas>${o.name}<small>10${toSup(o.log.toFixed(0))} m</small></button></li>`).join('');
let drawn = false;
function openList() {
  $('#list-n').textContent = `${N}장 가운데 ${seen.size}장을 보았습니다`; const bs = [...document.querySelectorAll('#items button')]; bs.forEach((b, i) => b.classList.toggle('is-seen', seen.has(OBJECTS[i].kind))); list.showModal(); list.scrollTop = 0;
  if (drawn || !gl) return; drawn = true; const left = OBJECTS.map((_, i) => i); bs.forEach((b, i) => { b.firstElementChild.style.background = `rgb(${paper(AT[i]).map((v) => v * 255)})`; }); const next = () => { if (!list.open) { drawn = false; return; } const at = left.findIndex((n) => program(OBJECTS[n].kind) || progs.get(OBJECTS[n].kind).ok === false); if (at < 0) { requestAnimationFrame(next); return; } const i = left.splice(at, 1)[0], o = OBJECTS[i], c = bs[i].firstElementChild, x = c.getContext('2d'), P = PLATES[o.kind], w = 236, h = 182; const a = paper(AT[i]), dk = night(AT[i]); gl.viewport(0, cv.height - h, w, h); gl.enable(gl.SCISSOR_TEST); gl.scissor(0, cv.height - h, w, h); gl.clearColor(a[0], a[1], a[2], 1); gl.clear(gl.COLOR_BUFFER_BIT); const big = { orbit_earth: 1.2, blackhole: 3.2, sun: 1.45, korea: 1.3, atom: 1.7 }[o.kind] || 1.12, r = Math.min(h / 2 / Math.min(P.ey, big), w / 2 / Math.min(P.ex, big)); plate(o.kind, w / 2, h / 2, r, 1, 3, dk, w, h, 1); x.drawImage(cv, 0, 0, w, h, 0, 0, w, h); gl.disable(gl.SCISSOR_TEST); if (left.length) requestAnimationFrame(next); }; requestAnimationFrame(next);
}
$('#b-list').onclick = openList; $('#b-shut').onclick = () => list.close(); list.addEventListener('click', (e) => { const b = e.target.closest('[data-i]'); if (b) { list.close(); audio.ensure(); go(AT[+b.dataset.i]); } else if (e.target === list) list.close(); });

/* ---------- 소리: 작을수록 높고 맑게, 클수록 낮고 넓게 ---------- */
let bed = null; const SCALE = [0, 2, 4, 7, 9], hz = (i) => { const d = 26 - Math.round(i * 26 / (N - 1)); return 55 * 2 ** (Math.floor(d / 5) + SCALE[d % 5] / 12); };
function wake() { if (bed || !audio.ensure()) return; const c = audio.ctx, o1 = c.createOscillator(), o2 = c.createOscillator(), o3 = c.createOscillator(), f = c.createBiquadFilter(), g = c.createGain(), n = c.createBufferSource(), nf = c.createBiquadFilter(), ng = c.createGain(), b = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; o1.type = 'triangle'; o2.type = 'sine'; o3.type = 'sine'; f.type = 'lowpass'; f.frequency.value = 700; g.gain.value = 0; for (const o of [o1, o2, o3]) { o.connect(f); o.start(); } f.connect(g); g.connect(audio.master); const s = c.createGain(); s.gain.value = 0.7; g.connect(s).connect(audio.wet); n.buffer = b; n.loop = true; nf.type = 'bandpass'; nf.Q.value = 1.4; ng.gain.value = 0; n.connect(nf).connect(ng).connect(audio.master); n.start(); bed = { o1, o2, o3, f, g, nf, ng, at: 0 }; }
for (const e of ['pointerup', 'keydown', 'touchend']) addEventListener(e, wake, { passive: true });
function chime(i) { if (!audio.ctx) return; const f = hz(i), dk = night(AT[i]), sm = AT[i] < -3.5; if (sm) { audio.tone({ freq: f * 2, dur: 1.1, gain: 0.07, send: 0.6 }); audio.tone({ freq: f * 5.4, dur: 0.35, gain: 0.018, send: 0.6 }); } else if (dk < 0.5) { audio.tone({ freq: f * 2, type: 'triangle', dur: 0.7, gain: 0.11, send: 0.3 }); audio.tone({ freq: f * 7.9, dur: 0.06, gain: 0.03 }); audio.noise({ dur: 0.03, gain: 0.05, freq: 2400 }); } else { audio.tone({ freq: f, dur: 3.2, gain: 0.13, attack: 0.02, send: 0.9 }); audio.tone({ freq: f * 2.76, dur: 1.8, gain: 0.03, send: 0.9 }); audio.tone({ freq: f * 1.5, dur: 2.6, gain: 0.05, attack: 0.3, send: 0.9 }); } }

/* ---------- 글자와 자 ---------- */
let capT = 0;
function caption(i) { const o = OBJECTS[i]; $('#c-no').textContent = `그림 ${i + 1}`; $('#c-era').textContent = o.era; $('#c-name').textContent = o.name; $('#c-size').textContent = o.size; $('#c-ratio').textContent = ratio(o.log); $('#c-fact').textContent = o.fact; cap.classList.remove('is-in'); void cap.offsetWidth; cap.classList.add('is-in'); }
const inkOf = (dk) => [43, 32, 25].map((v, k) => Math.round(lerp(v, [241, 231, 207][k], dk > 0.5 ? 1 : 0)));
function drawRule(dk) {
  const c = rc, w = U.w, h = U.h, d = PPD(), m = w / 2, X = (e) => m + (e - exp) * d, col = `rgb(${inkOf(dk)})`; c.clearRect(0, 0, w, h); c.save(); c.fillStyle = dk > 0.5 ? 'rgba(18,22,42,.86)' : 'rgba(252,245,228,.88)'; c.fillRect(0, 0, w, h); c.strokeStyle = c.fillStyle = col; c.lineWidth = 1; c.strokeRect(0.5, 0.5, w - 1, h - 1); c.beginPath(); c.rect(1, 1, w - 2, h - 2); c.clip();
  const base = h - 27; c.beginPath(); for (let k = Math.floor((exp - m / d) * 10); k <= (exp + m / d) * 10; k++) { const e = k / 10; if (e < MIN_EXP - 0.01 || e > 27.21) continue; const x = X(e), big = k % 10 === 0; c.moveTo(x, base); c.lineTo(x, base + (big ? 10 : k % 5 === 0 ? 6 : 3.5)); } c.moveTo(Math.max(0, X(MIN_EXP)), base); c.lineTo(Math.min(w, X(MAX_EXP)), base); c.stroke();
  c.textAlign = 'center'; c.font = '600 12.5px "Noto Serif KR", serif'; for (let e = Math.ceil(exp - m / d); e <= exp + m / d; e++) if (e >= MIN_EXP && e <= 27) c.fillText(`10${toSup(e)}`, X(e), h - 5);
  // 그림 이름: 가까운 것부터 자리가 남는 만큼 적는다
  const at = [], order = OBJECTS.map((_, i) => i).sort((a, b) => Math.abs(AT[a] - exp) - Math.abs(AT[b] - exp)); c.font = '400 15px "Song Myung", serif';
  for (const i of order) { const x = X(AT[i]); if (x < -90 || x > w + 90) continue; const on = i === focus; c.fillStyle = on ? (dk > 0.5 ? '#f0b45e' : '#a8321c') : col; c.beginPath(); c.arc(x, base, on ? 5 : 3, 0, 7); c.fill(); const n = OBJECTS[i].name.replace('서울–부산 ', '서울–부산 '), k = c.measureText(n).width / 2 + 6; if (at.some((q) => Math.abs(q[0] - x) < q[1] + k)) continue; at.push([x, k]); c.globalAlpha = on ? 1 : 0.86; c.fillText(n, x, base - 14); c.globalAlpha = 1; }
  c.fillStyle = dk > 0.5 ? '#f0b45e' : '#a8321c'; c.beginPath(); c.moveTo(m - 6, 1); c.lineTo(m + 6, 1); c.lineTo(m, 10); c.closePath(); c.fill(); c.fillRect(m - 0.75, base - 9, 1.5, 9); c.restore();
}
function overlay(ppm, camX, dk, spots) {
  const c = cx2; c.clearRect(0, 0, W, H); const col = inkOf(dk).join(','), red = dk > 0.5 ? '240,180,94' : '168,50,28';
  // 도감 테두리
  const m = W <= 720 ? 8 : 16; c.strokeStyle = `rgba(${col},.55)`; c.lineWidth = 1; c.strokeRect(m + 0.5, m + 0.5, W - m * 2 - 1, H - m * 2 - 1); c.strokeStyle = `rgba(${col},.3)`; c.strokeRect(m + 4.5, m + 4.5, W - m * 2 - 9, H - m * 2 - 9);
  // 열 배씩 커지는 틀: 빈 곳을 지날 때도 얼마나 빨리 멀어지는지 보인다
  c.font = '600 12.5px "Noto Serif KR", serif'; c.textAlign = 'left'; const sub = 0.5 * SIZE[focus] * ppm, off = clamp(Math.abs(AT[focus] - exp) * 3); for (let n = Math.ceil(exp - 1.2); n <= exp + 1.4; n++) { const s = 10 ** (n - exp) * span * 0.5; if (s < 26 || s > Math.max(W, H)) continue; const a = clamp((s - 26) / 60) * clamp((Math.max(W, H) - s) / 200) * 0.55 * (s < sub * 1.02 ? 0.25 + 0.75 * off : 1), L = Math.min(26, s * 0.24); c.strokeStyle = `rgba(${red},${a})`; c.lineWidth = 1.2; c.beginPath(); for (const [i, j] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) { c.moveTo(cx + i * s, cy + j * (s - L)); c.lineTo(cx + i * s, cy + j * s); c.lineTo(cx + i * (s - L), cy + j * s); } c.stroke(); const lx = cx - s + 6, ly = cy - s + 16; if (s > 60 && (s > sub * 1.02 || off > 0.6) && lx > 60 && ly > 78 && (W <= 720 || lx > 395 || H <= 520)) { c.fillStyle = `rgba(${red},${Math.min(1, a * 1.9)})`; c.fillText(`10${toSup(n)} m`, lx, ly); } }
  // 이웃의 이름표: 작아진 것에서 줄을 그어 올린다
  c.font = '400 15.5px "Song Myung", serif'; c.textAlign = 'center'; const used = []; for (const s of spots) { const text = OBJECTS[s.i].name, k = c.measureText(text).width / 2 + 10, up_ = Math.max(s.r * s.ey, 3) + 5, lx = clamp(s.x, (W > 720 ? fadeAt + 4 : 14) + k, W - 26 - k), base_ = cy - up_ - 26; let ly = base_; while (used.some((u) => Math.abs(u[0] - lx) < u[1] + k && Math.abs(u[2] - ly) < 22)) ly -= 24; if (ly < 80) continue; used.push([lx, k, ly]); c.globalAlpha = s.a; c.strokeStyle = `rgba(${col},.75)`; c.lineWidth = 1; c.beginPath(); c.moveTo(s.x, cy - up_); c.lineTo(lx, ly + 6); c.stroke(); c.lineWidth = 4; c.lineJoin = 'round'; c.strokeStyle = dk > 0.5 ? 'rgba(18,24,46,.7)' : 'rgba(246,236,214,.75)'; c.strokeText(text, lx, ly); c.fillStyle = `rgb(${col})`; c.fillText(text, lx, ly); } c.globalAlpha = 1;
  // 축척
  const u = [9.4607e15, 1.495978707e11].find((v) => v * (v > 1e15 ? 0.6 : 5) < 130 / ppm) || 1, target = 130 / ppm / u, p = 10 ** Math.floor(Math.log10(target)); let len = p * u; for (const k of [1, 2, 5]) if (k * p <= target) len = k * p * u; const px = len * ppm, sx = W <= 720 ? W - 22 - px : W - 40 - px, sy = W <= 720 ? cap.getBoundingClientRect().top - 12 : H - (H <= 520 ? 84 : 116); c.strokeStyle = c.fillStyle = `rgb(${col})`; c.lineWidth = 1.4; c.beginPath(); c.moveTo(sx, sy - 6); c.lineTo(sx, sy); c.lineTo(sx + px, sy); c.lineTo(sx + px, sy - 6); c.moveTo(sx + px / 2, sy - 4); c.lineTo(sx + px / 2, sy); c.stroke(); c.font = '600 13px "Noto Serif KR", serif'; c.textAlign = 'right'; c.fillText(fmtLength(len), sx + px, sy - 11);
}

/* ---------- 매 순간 ---------- */
let wasNight = null;
function frame(_, dt) {
  const still = reduced(); T += still ? 0 : dt; idle += dt; const e0 = exp;
  if (auto) { const near = Math.min(...AT.map((a) => Math.abs(a - exp))); vel = damp(vel, near < 0.1 ? 0.16 : near < 0.3 ? 0.5 : 1.7, 5, dt); exp = clampExp(exp + vel * dt); if (exp >= MAX_EXP - 0.3) { setAuto(false); vel = 0; } }
  else if (goal !== null) { const d = goal - exp, s = Math.sign(d) * Math.min(Math.abs(d) * 5.2, 8.5); vel = damp(vel, s, 14, dt); exp = clampExp(exp + (Math.abs(vel * dt) > Math.abs(d) ? d : vel * dt)); if (Math.abs(goal - exp) < 0.0015) { exp = goal; goal = null; vel = 0; } }
  else if (!held) { exp = clampExp(exp + vel * dt); vel *= Math.exp(-2.7 * dt); if (exp <= MIN_EXP || exp >= MAX_EXP) vel = 0; if (Math.abs(vel) < 0.5 && idle > 0.12) { const i = nearest(exp), d = AT[i] - exp; if (Math.abs(d) < 0.24) { vel = damp(vel, d * 3.4, 6, dt); if (Math.abs(d) < 0.001) { exp = AT[i]; vel = 0; } } } }
  const speed = dt ? (exp - e0) / dt : 0; lo = Math.min(lo, exp); hi = Math.max(hi, exp);
  const f = nearest(exp); if (f !== focus) { if (focus >= 0 && Math.abs(speed) < 12) { chime(f); haptic(6); } focus = f; dwell = 0; capT = 0.08; } if (capT > 0 && (capT -= dt) <= 0) caption(focus); if (Math.abs(AT[f] - exp) < 0.3) { dwell += dt; const k = OBJECTS[f].kind; if (dwell > 0.5 && !seen.has(k)) { seen.add(k); try { localStorage.setItem(KEY, JSON.stringify({ seen: [...seen] })); } catch { /* 저장 불가 */ } } }
  const tick = Math.round(exp); if (tick !== lastTick) { lastTick = tick; if (audio.ctx) audio.noise({ dur: 0.02, gain: 0.05, freq: 3200 - (exp + 15) * 55, q: 3 }); }
  if (bed) { const c = audio.ctx.currentTime, b = 55 * 2 ** ((6 - exp) / 21 * 1.6), sp = Math.min(1, Math.abs(speed) / 8); bed.o1.frequency.setTargetAtTime(b * 2, c, 0.3); bed.o2.frequency.setTargetAtTime(b * 3.003, c, 0.3); bed.o3.frequency.setTargetAtTime(b, c, 0.3); bed.f.frequency.setTargetAtTime(420 + sp * 900, c, 0.2); bed.g.gain.setTargetAtTime(0.014 + sp * 0.012, c, 0.4); bed.nf.frequency.setTargetAtTime(clamp(1500 * 2 ** (-(exp - 3) / 11), 120, 5200), c, 0.1); bed.ng.gain.setTargetAtTime(sp * 0.075, c, 0.09); }
  const dk = night(exp), pc = paper(exp), nt = dk > 0.5; if (nt !== wasNight) { wasNight = nt; document.body.classList.toggle('night', nt); }
  const ppm = span / 10 ** exp, camX = cameraX(exp), diag = Math.hypot(W, H), spots = [], w = cv.width, h = cv.height, dpr = G ? G.dpr : 1;
  if (gl) { gl.viewport(0, 0, w, h); const g = program('paper'); if (!g) { gl.clearColor(...paper(exp), 1); gl.clear(gl.COLOR_BUFFER_BIT); return; } gl.useProgram(g.p); gl.uniform4f(g.u.uR, 0, 0, 1, 1); gl.uniform2f(g.u.uE, 1, 1); gl.uniform2f(g.u.uS, W / 2, H / 2); gl.uniform3f(g.u.uC, ...pc); gl.uniform1f(g.u.uDark, dk); gl.uniform1f(g.u.uZ, exp); gl.uniform1f(g.u.px, 0.5); gl.uniform1f(g.u.t, T); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
  else { cx2.clearRect(0, 0, W, H); cv.style.background = `rgb(${pc.map((v) => v * 255)})`; }
  const flats = [];
  for (let i = N - 1; i >= 0; i--) {
    const o = OBJECTS[i], P = PLATES[o.kind], r = 0.5 * SIZE[i] * ppm, x = cx + (POS[i] - camX) * ppm; if (r < 0.35 || r > diag * 3.2 || x + P.ex * r < -10 || x - P.ex * r > W + 10) continue;
    const big = i === N - 1 ? 1 : clamp(1 - (r / span - 1.6) / 3.4), a = big * clamp(r / 1.2); if (a <= 0.01) continue;
    if (gl) plate(o.kind, x, cy, Math.max(r, 1.6), a, T, dk, W, H, dpr); else if (W <= 720 || x - r > fadeAt) flats.push([o, x, r, a]);
    if (i !== f && r > 1.2 && r < span * 0.34 && Math.abs(i - f) <= 2 && x > (W > 720 ? fadeAt + 20 : 10) && x < W - 20) spots.push({ i, x, r, a: clamp((span * 0.34 - r) / 30) * clamp(r / 0.7), ey: Math.min(P.ey, 1.2) });
  }
  overlay(ppm, camX, dk, spots); for (const [o, x, r, a] of flats) { cx2.globalAlpha = a * 0.9; cx2.fillStyle = dk > 0.5 ? '#c9b98f' : '#b2604a'; cx2.strokeStyle = `rgb(${inkOf(dk)})`; cx2.beginPath(); cx2.ellipse(x, cy, r * Math.min(1, o.ext || 1), r, 0, 0, 7); cx2.fill(); cx2.stroke(); cx2.globalAlpha = 1; } drawRule(dk); rule.setAttribute('aria-valuenow', exp.toFixed(2)); if (f !== overlay.f) { overlay.f = f; rule.setAttribute('aria-valuetext', `10의 ${exp.toFixed(1)}제곱 미터, ${OBJECTS[f].name}`); }
}
caption(nearest(exp)); loop({ render: frame });
// 나머지 그림은 쉬는 틈에 준비해 둔다
if (gl) { const q = OBJECTS.map((o) => o.kind).sort((a, b) => Math.abs(AT[OBJECTS.findIndex((o) => o.kind === a)] - exp) - Math.abs(AT[OBJECTS.findIndex((o) => o.kind === b)] - exp)), idleCb = window.requestIdleCallback || ((f) => setTimeout(f, 50)); const n = () => { const k = q.shift(); if (k) { program(k); if (k === 'earth' || k === 'korea') mapTexture(k); idleCb(n); } else if (OBJECTS.some((o) => !program(o.kind) && progs.get(o.kind).ok === null)) setTimeout(n, 150); }; idleCb(n); }
window.__lab = { go, step, OBJECTS, AT, seen, get exp() { return exp; }, set exp(v) { exp = v; goal = null; vel = 0; }, get goal() { return goal; }, get vel() { return vel; }, get focus() { return OBJECTS[focus]?.kind; }, get auto() { return auto; }, progs, freeze(t) { T = t; } };
