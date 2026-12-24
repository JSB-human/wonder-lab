// 이중 진자 나비효과: 암실의 장노출 사진. RK4로 풀고, 추 끝의 빛을 부동소수점 인화지에 쌓는다.
import { $, $$, clamp, lerp, damp, loop, fitCanvas, pointIn, audio, reduced, shader, savePNG, haptic } from '../lib/kit.js';
import { fx } from '../lib/fx.js';

const D2R = Math.PI / 180, DT = 1 / 480, SPLIT = 25;
const opt = { n: 300, diff: 1, g: 9.81, speed: 1, keep: 0 };
const pose = { a1: 0.72 * Math.PI, a2: 0.86 * Math.PI };
let N = 0, a1, a2, w1, w2, simT = 0, splitAt = 0, held = null, slow = 1, slowT = 0, flash = 0, dissolve = 0, shock = 9, touched = false, tally = {}, sayT = 0;

/* 길이와 질량이 같은 이중 진자의 가속도 (막대 1 m) */
const k = new Float64Array(16);
function deriv(A1, A2, W1, W2, g, o) {
  const d = A1 - A2, s = Math.sin(d), c = Math.cos(d), den = 4 - 2 * c * c; // 3 − cos2δ
  k[o] = W1; k[o + 1] = W2;
  k[o + 2] = (-3 * g * Math.sin(A1) - g * Math.sin(A1 - 2 * A2) - 2 * s * (W2 * W2 + W1 * W1 * c)) / den;
  k[o + 3] = 2 * s * (2 * W1 * W1 + 2 * g * Math.cos(A1) + W2 * W2 * c) / den;
}
function rk4(S, i, h, g) {
  const [A1, A2, W1, W2] = S, p = A1[i], q = A2[i], r = W1[i], s = W2[i];
  deriv(p, q, r, s, g, 0); deriv(p + k[0] * h / 2, q + k[1] * h / 2, r + k[2] * h / 2, s + k[3] * h / 2, g, 4);
  deriv(p + k[4] * h / 2, q + k[5] * h / 2, r + k[6] * h / 2, s + k[7] * h / 2, g, 8); deriv(p + k[8] * h, q + k[9] * h, r + k[10] * h, s + k[11] * h, g, 12);
  A1[i] = p + h / 6 * (k[0] + 2 * k[4] + 2 * k[8] + k[12]); A2[i] = q + h / 6 * (k[1] + 2 * k[5] + 2 * k[9] + k[13]);
  W1[i] = r + h / 6 * (k[2] + 2 * k[6] + 2 * k[10] + k[14]); W2[i] = s + h / 6 * (k[3] + 2 * k[7] + 2 * k[11] + k[15]);
}
const gap = (x, y) => { const d = Math.abs(x - y) / D2R % 360; return d > 180 ? 360 - d : d; };
const energy = (i) => { const c = Math.cos(a1[i] - a2[i]); return w1[i] ** 2 + .5 * w2[i] ** 2 + w1[i] * w2[i] * c - opt.g * (2 * Math.cos(a1[i]) + Math.cos(a2[i])); };
let e0 = 0;

function release() { // 지금 자세에서 다시 놓는다
  N = opt.n; [a1, a2, w1, w2] = [0, 0, 0, 0].map(() => new Float64Array(N));
  for (let i = 0; i < N; i++) { a1[i] = pose.a1 + (N > 1 ? i / (N - 1) : 0) * opt.diff * D2R; a2[i] = pose.a2; }
  simT = 0; splitAt = 0; slow = 1; slowT = 0; e0 = energy(0); dissolve = .4; px = null; nI = 0; expT = 0; shock = 9; sayT = 0; paintText();
}
function spread() { let m = 0; for (let i = 1; i < N; i++) { const d = gap(a2[i], a2[0]); if (d > m) m = d; } return m; }
function splitTime(A, B, diff, g, max = 60) { // 두 진자만 따로 계산
  const S = [[A, A + diff * D2R], [B, B], [0, 0], [0, 0]].map((v) => Float64Array.from(v));
  for (let t = 0; t < max; t += DT) { rk4(S, 0, DT, g); rk4(S, 1, DT, g); if (gap(S[1][0], S[1][1]) > SPLIT) return t; }
  return 0;
}
function flipTime(A, B, g, max = 40) {
  if (2 * Math.cos(A) + Math.cos(B) > 1) return -1; // 에너지가 모자란다
  const S = [[A], [B], [0], [0]].map((v) => Float64Array.from(v));
  for (let t = 0; t < max; t += DT) { rk4(S, 0, DT, g); if (Math.abs(S[0][0]) > Math.PI || Math.abs(S[1][0]) > Math.PI) return t; }
  return 0;
}

/* ================= 그리기 ================= */
const cv = $('#c'), sh = shader(cv, { preserveDrawingBuffer: false }), gl = sh?.gl, ctx = sh ? null : cv.getContext('2d');
let paper = { x: 0, y: 0, s: 1 }, soft = 0, L = 1, film = null, half = null, wipeFilm = true, expT = 0, FS = 0;
const MAXI = 9000, inst = new Float32Array(MAXI * 9); let nI = 0;
const seg = (x0, y0, x1, y1, w, r, g, b, e) => { if (nI >= MAXI) return; const o = nI++ * 9; inst[o] = x0; inst[o + 1] = y0; inst[o + 2] = x1; inst[o + 3] = y1; inst[o + 4] = w; inst[o + 5] = r * e; inst[o + 6] = g * e; inst[o + 7] = b * e; inst[o + 8] = 1; };
let segP, segVao, segBuf, segRes, segCap, P = {};
if (sh) {
  const mk = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; };
  segP = gl.createProgram();
  gl.attachShader(segP, mk(gl.VERTEX_SHADER, `#version 300 es
  layout(location=0) in vec4 s; layout(location=1) in float w; layout(location=2) in vec4 c; uniform vec2 uRes; uniform float uCap; out vec2 q; out float len; out vec4 col; out float ww;
  void main(){ vec2 d=s.zw-s.xy; len=length(d); vec2 t=len>1e-4?d/len:vec2(1,0), n=vec2(-t.y,t.x); float e=w*2.6, h=uCap>.5?len*.5+e:max(len*.5,w*.5); vec2 k=vec2(gl_VertexID&1,(gl_VertexID>>1)&1)*2.-1.;
    vec2 p=(s.xy+s.zw)*.5+t*k.x*h+n*k.y*e; q=vec2(k.x*h+len*.5,k.y*e); col=c; ww=w; p=p/uRes*2.-1.; gl_Position=vec4(p.x,-p.y,0,1); }`));
  gl.attachShader(segP, mk(gl.FRAGMENT_SHADER, `#version 300 es
  precision highp float; in vec2 q; in float len; in vec4 col; in float ww; uniform float uCap; out vec4 o;
  void main(){ float x=uCap*(q.x-clamp(q.x,0.,len)); float d=length(vec2(x,q.y))/ww; o=col*exp(-d*d*1.1); }`));
  gl.linkProgram(segP); segRes = gl.getUniformLocation(segP, 'uRes'); segCap = gl.getUniformLocation(segP, 'uCap');
  segVao = gl.createVertexArray(); gl.bindVertexArray(segVao); segBuf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, segBuf); gl.bufferData(gl.ARRAY_BUFFER, inst.byteLength, gl.DYNAMIC_DRAW);
  [[4, 0], [1, 16], [4, 20]].forEach(([n, off], i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, 36, off); gl.vertexAttribDivisor(i, 1); });
  gl.bindVertexArray(null);
  P.fade = sh.program('uniform float uK; void main(){ o=vec4(uK); }');
  P.blur = sh.program('uniform sampler2D uT; uniform vec2 uD; void main(){ vec3 s=texture(uT,uv).rgb*.18; for(int k=1;k<8;k++){ float a=.18*exp(-float(k*k)/18.); s+=(texture(uT,uv+uD*float(k)).rgb+texture(uT,uv-uD*float(k)).rgb)*a; } o=vec4(min(s/1.36,vec3(60.)),1.); }');
  P.down = sh.program('uniform sampler2D uT; uniform vec2 uD; void main(){ o=.25*(texture(uT,uv+uD*vec2(-1,-1))+texture(uT,uv+uD*vec2(1,-1))+texture(uT,uv+uD*vec2(-1,1))+texture(uT,uv+uD)); }');
  P.film = sh.program(`uniform sampler2D uFilm,uBloom; uniform vec2 uRes; uniform vec3 uPaper; uniform float uGain,uTime,uFlash,uPrint,uSoft; uniform vec2 uLp[7]; uniform vec3 uLc[7];
  float h1(vec2 p){ p=fract(p*vec2(.1031,.1030)); p+=dot(p,p.yx+33.33); return fract((p.x+p.y)*p.x); }
  float ns(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y); }
  void main(){ 
    if(uPrint>.5){ vec3 e=texture(uFilm,uv).rgb*uGain; o=vec4(1.-exp(-pow(e,vec3(.74))*1.45),1.); return; }
    vec2 p=vec2(uv.x,1.-uv.y)*uRes; vec2 q=(p-uPaper.xy)/uPaper.z; // 인화지 안 0~1
    vec2 lamp=(p-vec2(uRes.x*.86,-uRes.y*.05))/max(uRes.x,uRes.y); float sl=exp(-dot(lamp,lamp)*3.2); // 붉은 안전등
    vec3 col=vec3(.036,.008,.006)+vec3(.30,.045,.022)*sl; col*=.86+.14*ns(p*.012)+.07*ns(vec2(p.x*.008,p.y*.4));
    vec3 amb=vec3(0); for(int i=0;i<7;i++){ vec2 d=(p-uLp[i])/uPaper.z; float r=dot(d,d); amb+=uLc[i]*(.62*exp(-r*34.)+.3*exp(-r*5.)+.1*exp(-r*1.2)); } // 추마다 등불 하나씩: 흔들리며 방을 비춘다
    float fib=ns(p*.9)*.5+ns(p*vec2(.05,.9))*.5; col+=amb*(.10+.09*fib);
    vec2 sd=max(abs(q-vec2(.507,.516))-.5,0.); col*=1.-.6*(1.-uSoft)*exp(-dot(sd,sd)*900.);
    if(q.x>0.&&q.x<1.&&q.y>0.&&q.y<1.){
      vec3 e=texture(uFilm,vec2(q.x,1.-q.y)).rgb*uGain, b=texture(uBloom,vec2(q.x,1.-q.y)).rgb*uGain;
      float gr=ns(p*1.6)*.5+h1(floor(p*2.)+floor(uTime*12.))*.5;
      vec3 pap=(vec3(.088,.024,.018)+vec3(.115,.022,.013)*sl)*(.94+.1*ns(p*.7));
      vec2 ie=min(q,1.-q); pap*=.72+.28*smoothstep(0.,.05,min(ie.x,ie.y)); pap+=amb*(.17+.1*fib); pap=mix(pap,col,uSoft*(1.-smoothstep(0.,.16,min(ie.x,ie.y))));
      vec3 lit=1.-exp(-(pow(e,vec3(.78))*1.25+b*.42)); col=pap*(1.-lit*.8)+lit*(1.+.12*(gr-.5)); col+=vec3(1.,.86,.7)*uFlash*.3*exp(-dot(q-.5,q-.5)*6.)*smoothstep(0.,.14,min(ie.x,ie.y));
    }
    vec2 v=uv-.5; col*=1.-dot(v,v)*.6; col+=(h1(gl_FragCoord.xy)-.5)/255.*1.6; o=vec4(col,1.); }`);
}
const view = fitCanvas(cv, { ctx, maxDpr: 2, onResize(w, h, dpr) {
  soft = 0; const land = (w >= 600 && w <= 1000 && h <= 500), phone = w <= 900 && !land;
  if (phone) { const top = Math.max(112, $('.read').getBoundingClientRect().bottom + 6), bot = $('.desk').getBoundingClientRect().top - 12, s = Math.max(180, Math.min(w + 12, bot - top + 26)); paper = { x: (w - s) / 2, y: top + (bot - top - s) / 2, s }; soft = 1; }
  else if (land) { const s = Math.min(h - 16, w - 350); paper = { x: (w - s) / 2, y: (h - s) / 2, s }; }
  else { const s = Math.min(h - 60, w - 640); paper = { x: Math.max(300, (w - s) / 2 + 24), y: (h - s) / 2, s }; }
  L = .5 / 2.13;
  if (sh) { const f = clamp(Math.round(paper.s * dpr), 256, 1500); if (!film || f !== FS) { for (const t of [film, half?.read, half?.write]) if (t) { gl.deleteTexture(t.tex); gl.deleteFramebuffer(t.fb); } FS = f; film = sh.target(f, f); half = sh.pingpong(f >> 2, f >> 2); wipeFilm = true; } }
} });
function flushSeg(target, w, h) {
  if (!nI) return; gl.useProgram(segP); gl.bindVertexArray(segVao); gl.bindBuffer(gl.ARRAY_BUFFER, segBuf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, inst, 0, nI * 9);
  gl.bindFramebuffer(gl.FRAMEBUFFER, target?.fb || null); gl.viewport(0, 0, target ? target.w : cv.width, target ? target.h : cv.height);
  gl.uniform2f(segRes, w, h); gl.uniform1f(segCap, target ? 0 : 1); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, nI); gl.disable(gl.BLEND); gl.bindVertexArray(null); nI = 0;
}
const SPEC = [[1, .26, .1], [1, .62, .12], [.8, .86, .3], [.2, .9, .62], [.16, .62, 1], [.62, .36, 1]]; // 모두 겹치면 흰빛, 갈라지면 무지개
const hue = (t) => { const k = clamp(t) * 5, i = Math.min(4, k | 0), f = k - i; return [0, 1, 2].map((c) => lerp(SPEC[i][c], SPEC[i + 1][c], f)); };
let px, py, tint = []; const paintTint = () => { if (tint.length !== N) tint = Array.from({ length: N }, (_, i) => (N === 2 ? hue(i ? .82 : .08) : hue(N > 1 ? i / (N - 1) : 0))); };
function expose(h) { // 추 끝이 지난 길에 빛을 남긴다. 느리게 지난 곳일수록 밝다.
  const R = L, wd = 1.3 / 700, E = 46 * h / Math.pow(N, .62); paintTint();
  if (!px || px.length !== N) { px = new Float32Array(N); py = new Float32Array(N); for (let i = 0; i < N; i++) { px[i] = .5 + R * (Math.sin(a1[i]) + Math.sin(a2[i])); py[i] = .5 + R * (Math.cos(a1[i]) + Math.cos(a2[i])); } }
  for (let i = 0; i < N; i++) {
    const x = .5 + R * (Math.sin(a1[i]) + Math.sin(a2[i])), y = .5 + R * (Math.cos(a1[i]) + Math.cos(a2[i])), d = Math.hypot(x - px[i], y - py[i]), c = tint[i];
    seg(px[i], py[i], x, y, wd, c[0], c[1], c[2], E / (d * 60 + .06)); px[i] = x; py[i] = y;
  }
}
function drawRods() {
  paintTint(); const k = 1 + flash * .05, X = paper.x + paper.s / 2, Y = paper.y + paper.s / 2, R = L * paper.s * k, e = Math.min(1, 1.9 / Math.pow(N, .72)) * (1 + flash * 1.6), many = N > 60, w = many ? .8 : 1.3;
  for (let i = 0; i < N; i++) {
    const x1 = X + R * Math.sin(a1[i]), y1 = Y + R * Math.cos(a1[i]), x2 = x1 + R * Math.sin(a2[i]), y2 = y1 + R * Math.cos(a2[i]), c = tint[i];
    seg(X, Y, x1, y1, w, c[0], c[1], c[2], e * .62); seg(x1, y1, x2, y2, w, c[0], c[1], c[2], e * .8);
    seg(x1, y1, x1, y1, many ? 2.2 : 4, c[0], c[1], c[2], e); seg(x2, y2, x2, y2, many ? 3.2 : 6, c[0], c[1], c[2], e * 3);
  }
  seg(X, Y, X, Y, 3.4, 1, .8, .6, 1); if (many) { const x1 = X + R * Math.sin(a1[0]), y1 = Y + R * Math.cos(a1[0]), v = splitAt ? .12 : .9; seg(x1 + R * Math.sin(a2[0]), y1 + R * Math.cos(a2[0]), x1 + R * Math.sin(a2[0]), y1 + R * Math.cos(a2[0]), 8, 1, .85, .7, v); seg(x1, y1, x1, y1, 4.5, 1, .85, .7, v * .6); }
  if (shock < 1) for (let q = 0; q < 72; q++) { const a = q / 72 * 6.283, b = a + .092, r = paper.s * (.08 + .62 * (1 - (1 - shock) ** 3)), c = hue((q / 72 * 2) % 1), v = (1 - shock) * 1.3; seg(X + r * Math.sin(a), Y + r * Math.cos(a), X + r * Math.sin(b), Y + r * Math.cos(b), 1.5 + 5 * (1 - shock), c[0], c[1], c[2], v); }
  if (held) { const x1 = X + R * Math.sin(pose.a1), y1 = Y + R * Math.cos(pose.a1), x2 = x1 + R * Math.sin(pose.a2), y2 = y1 + R * Math.cos(pose.a2); const [hx, hy] = held === 'in' ? [x1, y1] : [x2, y2]; for (let q = 0; q < 28; q++) { const a = q / 28 * 6.283, b = a + .16; seg(hx + 27 * Math.cos(a), hy + 27 * Math.sin(a), hx + 27 * Math.cos(b), hy + 27 * Math.sin(b), 1.2, 1, .8, .6, .9); } }
}
/** 추 끝 일곱 개를 방을 비추는 등불로 넘긴다 */
const lampP = new Float32Array(14), lampC = new Float32Array(21);
function lamps() { const X = paper.x + paper.s / 2, Y = paper.y + paper.s / 2, R = L * paper.s; paintTint(); for (let i = 0; i < 7; i++) { const j = Math.round(i / 6 * (N - 1)), c = tint[j], k = .5 + flash * .7; lampP[i * 2] = X + R * (Math.sin(a1[j]) + Math.sin(a2[j])); lampP[i * 2 + 1] = Y + R * (Math.cos(a1[j]) + Math.cos(a2[j])); for (let u = 0; u < 3; u++) lampC[i * 3 + u] = c[u] * k; } }
const gain = () => opt.keep ? 1 / (1 + expT / 10) : 1;
function render(time, dt) {
  if (!sh) return render2d();
  if (wipeFilm) { gl.bindFramebuffer(gl.FRAMEBUFFER, film.fb); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); wipeFilm = false; nI = 0; px = null; }
  else {
    if (dissolve > 0 || (!opt.keep && !held)) { gl.enable(gl.BLEND); gl.blendFunc(gl.ZERO, gl.SRC_COLOR); sh.draw(P.fade, { uK: dissolve > 0 ? Math.exp(-dt * 11) : Math.exp(-dt * slowNow() / 6) }, film); gl.disable(gl.BLEND); }
    flushSeg(film, 1, 1);
  }
  sh.draw(P.down, { uT: film, uD: [1 / FS, 1 / FS] }, half.write); half.swap(); sh.draw(P.blur, { uT: half.read, uD: [1.4 / half.w, 0] }, half.write); half.swap(); sh.draw(P.blur, { uT: half.read, uD: [0, 1.4 / half.h] }, half.write); half.swap();
  lamps(); sh.draw(P.film, { uLp: lampP, uLc: lampC, uSoft: soft, uFilm: film, uBloom: half.read, uRes: [view.w, view.h], uPaper: [paper.x - paper.s * flash * .025, paper.y - paper.s * flash * .025, paper.s * (1 + flash * .05)], uGain: gain(), uTime: reduced() ? 0 : time, uFlash: flash, uPrint: 0 });
  drawRods(); flushSeg(null, view.w, view.h);
}
function render2d() { // WebGL2가 없을 때
  const X = paper.x + paper.s / 2, Y = paper.y + paper.s / 2; nI = 0;
  if (wipeFilm) { ctx.fillStyle = '#120403'; ctx.fillRect(0, 0, view.w, view.h); wipeFilm = false; }
  ctx.fillStyle = 'rgba(18,4,3,.04)'; ctx.fillRect(0, 0, view.w, view.h); const R = L * paper.s;
  for (let i = 0; i < N; i += Math.ceil(N / 60)) { const x = X + R * (Math.sin(a1[i]) + Math.sin(a2[i])), y = Y + R * (Math.cos(a1[i]) + Math.cos(a2[i])); ctx.fillStyle = '#ffcf9a'; ctx.fillRect(x - 1, y - 1, 2, 2); }
}

/* ================= 소리: 한 음으로 울리던 목소리들이 갈라진다 ================= */
let voices = null;
function choir() {
  if (voices || !audio.ctx) return; const c = audio.ctx;
  voices = Array.from({ length: 7 }, (_, i) => { const o = c.createOscillator(), g = c.createGain(), p = c.createStereoPanner(); o.type = i % 2 ? 'triangle' : 'sine'; g.gain.value = 0; p.pan.value = (i / 6 - .5) * 1.4; o.connect(g).connect(p); p.connect(audio.master); p.connect(audio.wet); o.start(); return { o, g }; });
}
function sing() {
  if (!voices) return; const t = audio.now;
  voices.forEach((v, i) => { const j = Math.round(i / 6 * (N - 1)), c = Math.cos(a1[j] - a2[j]), sp = Math.sqrt(Math.max(0, w1[j] ** 2 + w2[j] ** 2 + 2 * w1[j] * w2[j] * c));
    v.o.frequency.setTargetAtTime(held ? 98 * Math.pow(2, 1.1 - .55 * (Math.cos(pose.a1) + Math.cos(pose.a2)) + (i - 3) * .004) : 98 * Math.pow(2, clamp(sp / 5.5, 0, 2.6)), t, .03); v.g.gain.setTargetAtTime(document.querySelector('dialog[open]') ? 0 : held ? .017 : .013 + .014 * clamp(sp / 8), t, .06); });
}

/* ================= 글 ================= */
const fmtDeg = (d) => `${d >= .001 ? String(d) : d.toFixed(Math.max(0, Math.ceil(-Math.log10(d) - 1e-9)))}°`;
function paintText() {
  $('#t-n').textContent = opt.n; $('#t-diff').textContent = fmtDeg(opt.diff);
  $('#b-again').textContent = '다시 놓기'; $('#t-line').firstChild.textContent = opt.n === 2 ? '처음 각도 차이는 단 ' : '처음 각도 차이는 다 합쳐 '; $('#t-line').lastChild.textContent = '';
  $('#verdict').textContent = ''; $('#clock').classList.remove('is-split');
}
/** 벌어지는 동안의 차이를 그대로 읽어 준다: 처음에는 거의 그대로다가 갑자기 불어난다 */
const STEP = [1, .01, .0001, .000001], short = (d) => { if (d >= 10) return `${d.toFixed(0)}°`; const n = clamp(1 - Math.floor(Math.log10(Math.max(d, 1e-9))), 1, 9); return `${d.toFixed(n)}°`; };
function live(m) { if (simT - sayT < .09) return; sayT = simT; $('#t-line').firstChild.textContent = '지금 벌어진 차이 '; $('#t-diff').textContent = short(m); if (simT > 14 && !$('#verdict').textContent) $('#verdict').textContent = '아직도 하나예요. 더 높이 들었다 놓으면 빨리 갈라져요.'; }
const key = () => [pose.a1.toFixed(3), pose.a2.toFixed(3), opt.g, opt.n].join();
function onSplit() {
  splitAt = simT; flash = reduced() ? 0 : 1; if (!reduced()) { slowT = 1.7; shock = 0; }
  const T = splitAt.toFixed(1), i = STEP.indexOf(opt.diff), t = (tally[key()] ||= {}), was = i > 0 ? t[STEP[i - 1]] : 0; t[opt.diff] = splitAt;
  $('#clock').textContent = T; $('#clock').classList.add('is-split'); $('#t-line').firstChild.textContent = '처음 각도 차이는 다 합쳐 '; $('#t-diff').textContent = fmtDeg(opt.diff);
  $('#verdict').textContent = `${T}초 만에 갈라졌어요. ${was && splitAt > was ? `차이를 백 배 줄여도 ${(splitAt - was).toFixed(1)}초 더 버텼을 뿐이에요.` : i === 0 ? '차이를 백 배 줄이면 얼마나 더 버틸까요?' : '이제 서로 다른 진자예요.'}`;
  if (i >= 0) $('#b-again').textContent = i < 3 ? '백 배 더 똑같이' : '처음 차이로';
  if (!document.querySelector('dialog[open]')) fx.pop(paper.x + paper.s / 2, paper.y + paper.s * .5, `${T}초`, { color: '#fff6ea', edge: 'rgba(30,6,4,.8)', size: Math.min(64, paper.s * .15), font: 'Hahmlet, serif', life: 1.5 });
  if (navigator.userActivation?.hasBeenActive) haptic([18, 30, 34]);
  audio.tone({ freq: 74, slideTo: 36, dur: 1.2, gain: .34, send: .3 }); audio.noise({ dur: .9, gain: .07, freq: 700, slideTo: 5200, q: .7, send: .5 }); [0, 2, 4, 7, 9, 12, 16].forEach((s, k) => { const f = 587 * 2 ** (s / 12) * (.997 + Math.random() * .006), at = audio.now + .03 + k * .055, pan = (k / 6 - .5) * 1.8; audio.tone({ freq: f, at, dur: 1.5, gain: .055, send: .8, pan }); audio.tone({ freq: f * 2.76, at, dur: .3, gain: .018, send: .5, pan }); });
}

/* ================= 반복 ================= */
const NEXT = [[.8, -1.2], [-.6, -1.2], [.9, .86], [-.72, -.86]]; let lap = 0; // 가만두면 자세를 바꿔 다시 놓는다
const slowNow = () => opt.speed * slow;
let acc = 0;
const run = loop({
  hz: 120, maxFrame: .05,
  step() {},
  render(_, dt, time) {
    slowT = Math.max(0, slowT - dt); slow = damp(slow, slowT > 0 ? .28 : 1, 7, dt); flash = Math.max(0, flash - dt * .95); shock += dt * .95;
    if (!held && !document.querySelector('dialog[open]')) {
      acc += dt * slowNow(); const S = [a1, a2, w1, w2]; let c = 0;
      while (acc >= DT) { for (let i = 0; i < N; i++) rk4(S, i, DT, opt.g); acc -= DT; simT += DT; expT += DT; if (++c % 2 === 0) { if (sh) expose(DT * 2); } }
      if (c % 2 && sh) expose(DT);
      if (!splitAt) { const m = spread(); if (m > SPLIT) onSplit(); else { $('#clock').textContent = simT.toFixed(1); live(m); } }
      else if (!touched && simT > splitAt + 15 && !reduced()) { [pose.a1, pose.a2] = NEXT[lap++ % NEXT.length].map((v) => v * Math.PI); release(); }
    }
    sing(); render(time, dt); dissolve = Math.max(0, dissolve - dt);
  }
});

/* ================= 손 ================= */
const at = (e) => { const p = pointIn(cv, e); return { x: (p.x - paper.x) / paper.s - .5, y: (p.y - paper.y) / paper.s - .5 }; };
function reach(p) { // 두 막대로 손끝까지 닿는 자세
  const d = Math.hypot(p.x, p.y);
  if (held === 'in') { pose.a1 = Math.atan2(p.x, p.y); return; }
  const r = clamp(d / L, .02, 2), th = Math.atan2(p.x, p.y), b = Math.acos(clamp(r / 2, -1, 1)), side = Math.sin(pose.a2 - pose.a1) >= 0 ? -1 : 1;
  pose.a1 = th + side * b; pose.a2 = th - side * b;
}
let tipAt = null; const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
function hold(which) { held = which; pose.a1 = wrap(a1[0]); pose.a2 = wrap(a2[0]); }
function still() { const R = L, o = tipAt; tipAt = [.5 + R * (Math.sin(pose.a1) + Math.sin(pose.a2)), .5 + R * (Math.cos(pose.a1) + Math.cos(pose.a2))]; if (o && sh) { const d = Math.hypot(tipAt[0] - o[0], tipAt[1] - o[1]); seg(...o, ...tipAt, 2.2 / 700, 1, .8, .6, Math.min(2.4, .05 / (d + .01))); } for (let i = 0; i < N; i++) { a1[i] = pose.a1; a2[i] = pose.a2; w1[i] = w2[i] = 0; } }
cv.addEventListener('pointerdown', (e) => {
  audio.ensure(); choir(); touched = true; $('#set').hidden = true; $('#b-set').setAttribute('aria-expanded', 'false');
  const p = at(e);
  cv.setPointerCapture(e.pointerId); cv.classList.add('is-held');
  const ix = L * Math.sin(a1[0]), iy = L * Math.cos(a1[0]), ox = ix + L * Math.sin(a2[0]), oy = iy + L * Math.cos(a2[0]);
  const di = Math.hypot(p.x - ix, p.y - iy), dn = Math.hypot(p.x - ox, p.y - oy); hold(di < dn && di < .07 ? 'in' : 'out'); nI = 0; tipAt = null; reach(p); still(); dissolve = .3; flash = Math.max(flash, .35); fx.ring(e.clientX, e.clientY, { color: '#ffd9b8', r: 74, width: 4 });
  paintText(); $('#verdict').textContent = '원하는 자세에서 놓으세요.'; $('#clock').textContent = '0.0'; $('#clock').classList.remove('is-split'); audio.tone({ freq: 300, slideTo: 420, dur: .08, gain: .12 }); audio.noise({ dur: .03, gain: .06, freq: 2400 });
});
cv.addEventListener('pointermove', (e) => { if (held) { reach(at(e)); still(); } });
const letGo = () => { if (!held) return; held = null; cv.classList.remove('is-held'); release(); audio.noise({ dur: .32, gain: .1, freq: 500, slideTo: 1700, q: .8, send: .2 }); audio.tone({ freq: 196, slideTo: 98, dur: .3, gain: .12, send: .2 }); haptic(8); };
cv.addEventListener('pointerup', letGo); cv.addEventListener('pointercancel', letGo);
cv.addEventListener('keydown', (e) => {
  const s = 3 * D2R, m = { ArrowLeft: [-s, 0], ArrowRight: [s, 0], ArrowUp: [0, s], ArrowDown: [0, -s] }[e.key];
  if (m) { e.preventDefault(); touched = true; if (!held) { hold('out'); dissolve = .3; tipAt = null; } pose.a1 += m[0]; pose.a2 += m[1]; still(); }
  else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); audio.ensure(); choir(); held ? letGo() : release(); }
});

/* ================= 조건 ================= */
const paintSet = () => $$('#set [data-key]').forEach((r) => $$('button', r).forEach((b) => b.setAttribute('aria-pressed', String(+b.dataset.v === opt[r.dataset.key]))));
$('#set').onclick = (e) => { const b = e.target.closest('[data-v]'); if (!b) return; touched = true; const k = b.parentElement.dataset.key; opt[k] = +b.dataset.v; paintSet(); if (k !== 'speed' && k !== 'keep') release(); };
const openSet = (on) => { if (on) fx.hush(); $('#set').hidden = !on; $('#b-set').setAttribute('aria-expanded', String(on)); };
$('#b-set').onclick = () => openSet($('#set').hidden); $('#set-x').onclick = () => openSet(false);
$('#b-again').onclick = () => { audio.ensure(); choir(); touched = true; const i = STEP.indexOf(opt.diff); if (splitAt && i >= 0) { opt.diff = STEP[(i + 1) % 4]; paintSet(); } release(); };
audio.bindMute($('#b-mute'));

/* ================= 인화 ================= */
const photo = $('#photo'), pc = photo.getContext('2d'); let printT = 0, lastPrint = null;
function grab() { // 필름 내용을 색 그대로 읽는다
  const c = document.createElement('canvas'); c.width = c.height = 1000;
  if (!sh) { c.getContext('2d').drawImage(cv, paper.x * view.dpr, paper.y * view.dpr, paper.s * view.dpr, paper.s * view.dpr, 0, 0, 1000, 1000); return c; }
  const t = sh.target(1000, 1000, { f: false }), px8 = new Uint8Array(4e6);
  sh.draw(P.film, { uFilm: film, uGain: gain(), uPrint: 1, uBloom: half.read }, t); gl.bindFramebuffer(gl.FRAMEBUFFER, t.fb); gl.readPixels(0, 0, 1000, 1000, gl.RGBA, gl.UNSIGNED_BYTE, px8); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteTexture(t.tex); gl.deleteFramebuffer(t.fb);
  const im = new ImageData(1000, 1000);
  for (let y = 0; y < 1000; y++) for (let x = 0; x < 1000; x++) { const s = ((999 - y) * 1000 + x) * 4, o = (y * 1000 + x) * 4, n = (Math.random() - .5) * 8; im.data[o] = 20 + px8[s] * .92 + n; im.data[o + 1] = 15 + px8[s + 1] * .9 + n; im.data[o + 2] = 18 + px8[s + 2] * .9 + n; im.data[o + 3] = 255; }
  c.getContext('2d').putImageData(im, 0, 0); return c;
}
function compose(img, meta, dev = 1, light = 1) { // dev 현상 정도, light 0이면 붉은 안전등
  pc.globalCompositeOperation = 'source-over'; pc.globalAlpha = 1; pc.fillStyle = '#f3ebdf'; pc.fillRect(0, 0, 1200, 1500);
  pc.globalAlpha = Math.pow(dev, 1.6); pc.drawImage(img, 80, 80, 1040, 1040); pc.globalAlpha = clamp(dev * 1.4 - .4);
  pc.fillStyle = '#2b1a12'; pc.textAlign = 'left'; pc.font = '600 46px Hahmlet, serif'; pc.fillText(meta.title, 84, 1212);
  pc.font = '400 29px Hahmlet, serif'; pc.fillStyle = '#6a5143'; meta.lines.forEach((l, i) => pc.fillText(l, 84, 1270 + i * 44));
  pc.textAlign = 'right'; pc.font = '400 26px "DM Mono", monospace'; pc.fillText(meta.date, 1116, 1212); pc.globalAlpha = 1;
  if (light < 1) { pc.globalCompositeOperation = 'multiply'; pc.fillStyle = `rgb(${lerp(190, 255, light) | 0},${lerp(38, 255, light) | 0},${lerp(24, 255, light) | 0})`; pc.fillRect(0, 0, 1200, 1500); }
}
const deg = (a) => `${Math.round(wrap(a) / D2R)}°`;
$('#b-print').onclick = async () => {
  audio.ensure(); const img = grab(), d = new Date();
  const g = { 9.81: '지구', 1.62: '달', 24.8: '목성' }[opt.g];
  const meta = { title: splitAt ? `${splitAt.toFixed(1)}초 뒤, 갈라지다` : '갈라지기 전', date: `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')}`,
    lines: [`이중 진자 ${opt.n}개, 처음 차이 ${fmtDeg(opt.diff)}`, `윗막대 ${deg(pose.a1)}, 아랫막대 ${deg(pose.a2)}, ${g} 중력`, `노출 ${simT.toFixed(1)}초`] };
  lastPrint = { img, meta }; await document.fonts?.ready; $('#print').showModal(); $('#print').classList.add('is-dev'); develop();
  audio.noise({ dur: 2.6, gain: .035, band: 'lowpass', freq: 700, slideTo: 1500, send: .3 });
};
function develop() {
  const t0 = performance.now(), D = reduced() ? 1 : 3400; cancelAnimationFrame(printT);
  const f = (n) => { const t = clamp((n - t0) / D); compose(lastPrint.img, lastPrint.meta, clamp(t / .72), clamp((t - .78) / .22)); if (t < 1 && $('#print').open) printT = requestAnimationFrame(f); else { compose(lastPrint.img, lastPrint.meta); $('#print').classList.remove('is-dev'); if (!lastPrint.hung) hang(); } }; printT = requestAnimationFrame(f);
}
function hang() {
  const p = lastPrint; p.hung = true; const c = document.createElement('canvas'); c.width = 148; c.height = 184; c.getContext('2d').drawImage(photo, 0, 0, 148, 184);
  const b = document.createElement('button'); b.type = 'button'; b.setAttribute('aria-label', `사진 다시 보기: ${p.meta.title}`); b.style.cssText = `background-image:url(${c.toDataURL()});--r:${(Math.random() - .5) * 7}deg`; b.onclick = () => { lastPrint = p; compose(p.img, p.meta); $('#print').showModal(); };
  const l = $('#line'); l.append(b); while (l.children.length > 3) l.firstChild.remove();
}
$('#p-save').onclick = () => { cancelAnimationFrame(printT); compose(lastPrint.img, lastPrint.meta); savePNG(photo, '이중진자-장노출'); };
$('#p-share').onclick = () => window.WonderLab?.share({ title: '이중 진자 나비효과', text: splitAt ? `${fmtDeg(opt.diff)} 차이로 놓은 진자 ${opt.n}개가 ${splitAt.toFixed(1)}초 만에 갈라졌어요.` : `진자 ${opt.n}개를 ${fmtDeg(opt.diff)} 차이로 놓았어요.` });
$('#p-x').onclick = () => $('#print').close();

/* ================= 차이 실험 ================= */
$('#b-diff').onclick = () => {
  const ds = [1, .1, .01, .001, 1e-4, 1e-5, 1e-6, 1e-7, 1e-8], ts = ds.map((d) => splitTime(pose.a1, pose.a2, d, opt.g)), mx = Math.max(...ts, 1);
  $('#diff-list').innerHTML = ds.map((d, i) => `<li><span>${fmtDeg(d)}</span><i style="width:${ts[i] ? ts[i] / mx * 100 : 100}%;animation-delay:${i * 60}ms${ts[i] ? '' : ';opacity:.25'}"></i><span>${ts[i] ? ts[i].toFixed(1) + '초' : '60초+'}</span></li>`).join('');
  const ok = ts.every(Boolean), per = (ts.at(-1) - ts[0]) / (ds.length - 1);
  $('#diff-sum').textContent = ok ? `차이를 1억분의 1로 줄여도 ${(ts.at(-1) - ts[0]).toFixed(1)}초를 더 벌 뿐이에요. 열 배 정밀해질 때마다 평균 ${per.toFixed(1)}초씩이에요.` : '이 자세에서는 1분이 지나도 갈라지지 않는 경우가 있어요. 낮은 곳에서 놓으면 움직임이 규칙적이기 때문이에요.';
  $('#diff').showModal();
};
$('#d-x').onclick = () => $('#diff').close();

/* ================= 뒤집힘 지도: 화소마다 진자 하나를 GPU로 푼다 ================= */
const mapc = $('#mapc'); let M = null; const mv = { cx: 0, cy: 0, span: 2 * Math.PI, u: .5 + pose.a1 / 6.2832, v: .5 + pose.a2 / 6.2832 };
function initMap() {
  if (M) return M; const m = shader(mapc); if (!m) return (M = { bad: true });
  const S = view.w <= 900 ? 400 : 600, g = m.gl, F = m.full, get = (q) => (F ? q : q.replace('uniform sampler2D uS', 'uniform usampler2D uS').replace('texelFetch(uS,ivec2(gl_FragCoord.xy),0)', 'uintBitsToFloat(texelFetch(uS,ivec2(gl_FragCoord.xy),0))')); mapc.width = mapc.height = S;
  const t32 = () => { const tex = g.createTexture(), fb = g.createFramebuffer(); g.bindTexture(g.TEXTURE_2D, tex); g.texImage2D(g.TEXTURE_2D, 0, F ? g.RGBA32F : g.RGBA32UI, S, S, 0, F ? g.RGBA : g.RGBA_INTEGER, F ? g.FLOAT : g.UNSIGNED_INT, null); for (const q of [g.TEXTURE_MIN_FILTER, g.TEXTURE_MAG_FILTER]) g.texParameteri(g.TEXTURE_2D, q, g.NEAREST); g.bindFramebuffer(g.FRAMEBUFFER, fb); g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.TEXTURE_2D, tex, 0); return { tex, fb, w: S, h: S }; };
  M = { m, S, a: t32(), b: t32(), t: 0, raf: 0,
    init: m.program('uniform vec3 uV; void main(){ vec2 a=uV.xy+(uv-.5)*uV.z; a=mod(a+3.14159265,6.2831853)-3.14159265; o=2.*cos(a.x)+cos(a.y)>1.?vec4(-1000.,0.,0.,0.):vec4(a,0.,0.); }', !F),
    step: m.program(get(`uniform sampler2D uS; uniform float uT,uG;
      vec4 f(vec4 s){ float d=s.x-s.y,sn=sin(d),c=cos(d),q=4.-2.*c*c; return vec4(s.zw,(-3.*uG*sin(s.x)-uG*sin(s.x-2.*s.y)-2.*sn*(s.w*s.w+s.z*s.z*c))/q,2.*sn*(2.*s.z*s.z+2.*uG*cos(s.x)+s.w*s.w*c)/q); }
      void main(){ vec4 s=texelFetch(uS,ivec2(gl_FragCoord.xy),0); if(abs(s.x)>50.){ o=s; return; } const float h=.01; for(int i=0;i<6;i++){ vec4 a=f(s),b=f(s+a*h*.5),c=f(s+b*h*.5),d=f(s+c*h); s+=h/6.*(a+2.*b+2.*c+d); if(abs(s.x)>3.14159265||abs(s.y)>3.14159265){ o=vec4(100.+uT+float(i+1)*h,0.,0.,0.); return; } } o=s; }`), !F),
    show: m.program(get(`uniform sampler2D uS; void main(){ vec4 s=texelFetch(uS,ivec2(gl_FragCoord.xy),0); if(s.x<-50.){ o=vec4(.03,.008,.006,1.); return; } if(s.x<50.){ o=vec4(.09,.02,.014,1.); return; }
      float t=s.x-100.; float k=clamp(log(t/.45)/log(60.),0.,1.); vec3 c=mix(vec3(1.,.95,.86),vec3(.93,.62,.38),smoothstep(0.,.32,k)); c=mix(c,vec3(.62,.17,.08),smoothstep(.28,.62,k)); c=mix(c,vec3(.17,.035,.022),smoothstep(.6,1.,k)); o=vec4(c*(.9+.1*cos(k*42.)),1.); }`)) };
  mapc.addEventListener('webglcontextlost', () => { M = { bad: true }; });
  return M;
}
function startMap() {
  const m = initMap(); if (m.bad) { $('#map-read').textContent = '이 기기에서는 지도를 계산할 수 없어요.'; return; }
  m.t = 0; m.m.draw(m.init, { uV: [mv.cx, mv.cy, mv.span] }, m.a); cancelAnimationFrame(m.raf);
  const f = () => { if (!$('#map').open || M.bad) return; for (let i = 0; i < (view.w <= 900 ? 2 : 3) && m.t < 27; i++) { m.m.draw(m.step, { uS: m.a.tex, uT: m.t, uG: opt.g }, m.b); [m.a, m.b] = [m.b, m.a]; m.t += .06; } m.m.draw(m.show, { uS: m.a.tex }); if (m.t < 27) m.raf = requestAnimationFrame(f); }; f();
}
const mapPose = () => ({ a: wrap(mv.cx + (mv.u - .5) * mv.span), b: wrap(mv.cy + (mv.v - .5) * mv.span) });
function pickMap() {
  const { a, b } = mapPose(); Object.assign($('#cross').style, { left: `${mv.u * 100}%`, top: `${(1 - mv.v) * 100}%` });
  const far = mv.u > .55 && mv.v > .55 ? 'left' : 'right'; $('#pose').style.cssText = `right:auto;left:auto;${far}:10px`;
  const x = Math.sin(a) * .5, y = Math.cos(a) * .5, X = x + Math.sin(b) * .5, Y = y + Math.cos(b) * .5;
  $('#pose-p').setAttribute('d', `M0 0L${x} ${y}L${X} ${Y}`); for (const [q, u, v] of [['#pose-a', x, y], ['#pose-b', X, Y]]) { $(q).setAttribute('cx', u); $(q).setAttribute('cy', v); }
  const t = flipTime(a, b, opt.g); $('#map-read').textContent = `윗막대 ${deg(a)}, 아랫막대 ${deg(b)}. ${t < 0 ? '영영 넘어가지 못해요.' : t ? `${t.toFixed(1)}초 뒤 처음 넘어가요.` : '40초 안에는 넘어가지 않아요.'}`;
}
const mapAt = (e) => { const r = mapc.getBoundingClientRect(); mv.u = clamp((e.clientX - r.left) / r.width); mv.v = clamp(1 - (e.clientY - r.top) / r.height); pickMap(); };
mapc.addEventListener('pointerdown', (e) => { mapc.setPointerCapture(e.pointerId); mapAt(e); }); mapc.addEventListener('pointermove', (e) => { if (e.buttons) mapAt(e); });
mapc.addEventListener('keydown', (e) => { const m = { ArrowLeft: [-.02, 0], ArrowRight: [.02, 0], ArrowUp: [0, .02], ArrowDown: [0, -.02] }[e.key]; if (m) { e.preventDefault(); mv.u = clamp(mv.u + m[0]); mv.v = clamp(mv.v + m[1]); pickMap(); } });
$('#b-map').onclick = () => { $('#map').showModal(); mv.cx = mv.cy = 0; mv.span = 2 * Math.PI; mv.u = wrap(pose.a1) / mv.span + .5; mv.v = wrap(pose.a2) / mv.span + .5; startMap(); pickMap(); };
$('#m-in').onclick = () => { if (mv.span < .004) return window.WonderLab?.toast('더 확대하면 계산 정밀도가 모자라요.'); mv.cx += (mv.u - .5) * mv.span; mv.cy += (mv.v - .5) * mv.span; mv.span /= 5; mv.u = mv.v = .5; startMap(); pickMap(); };
$('#m-out').onclick = () => { const { a, b } = mapPose(); mv.cx = mv.cy = 0; mv.span = 2 * Math.PI; mv.u = a / mv.span + .5; mv.v = b / mv.span + .5; startMap(); pickMap(); };
$('#m-x').onclick = () => $('#map').close();
$('#m-go').onclick = () => { const { a, b } = mapPose(); pose.a1 = a; pose.a2 = b; $('#map').close(); audio.ensure(); choir(); touched = true; release(); };

paintSet(); release();
if (sh && !reduced()) { // 첫 화면부터 이미 빛이 그려지고 있게, 놓고 2초쯤 지난 데서 시작한다
  gl.bindFramebuffer(gl.FRAMEBUFFER, film.fb); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); wipeFilm = false; dissolve = 0; const S = [a1, a2, w1, w2];
  for (let c = 1; simT < 1.9; c++) { for (let i = 0; i < N; i++) rk4(S, i, DT, opt.g); simT += DT; expT += DT; if (c % 2 === 0) expose(DT * 2); if (c % 8 === 0) flushSeg(film, 1, 1); }
}
window.__lab = { opt, pose, release, splitTime, flipTime, get touched() { return touched; }, get state() { return { diff: opt.diff, simT, splitAt, N, held, err: Math.abs((energy(0) - e0) / e0), paper, a1: a1[0], a2: a2[0], spread: spread() }; } };
