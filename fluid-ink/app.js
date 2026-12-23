// 물결통: 2차원 파동 방정식을 GPU에서 풀고, 물결 렌즈가 바닥에 모으는 빛(커스틱)을 그린다.
import { $, $$, clamp, lerp, damp, loop, fitCanvas, pointIn, audio, shader } from '../lib/kit.js';

const cv = $('#c'), top = $('#top'), g2 = top.getContext('2d'), sh = shader(cv), gl = sh?.gl;
if (!sh || !sh.float) { document.body.insertAdjacentHTML('beforeend', '<p class="fail">이 브라우저에서는 물결을 계산하는 데 필요한 WebGL2 기능을 쓸 수 없습니다.</p>'); throw new Error('WebGL2 float 없음'); }

const C = .5, HZ = 360, CELL = .1, WAVE = C * HZ * CELL; // 칸/걸음, 걸음/초, cm/칸, 물결 빠르기 18 cm/s
const f32 = !!gl.getExtension('OES_texture_float_linear');
let W = 0, H = 0, sim = null, eng = null, medTex = null, med = document.createElement('canvas'), mc = med.getContext('2d', { willReadFrequently: true }), dirty = true;
let tank = { x: 0, y: 0, w: 1, h: 1 }, step = 0, drops = [];
const st = { scene: 'slit', tool: 'touch', freq: 9, gap: 4.5, speed: .6, slow: false };
let src = [];     // {x,y,line} 격자 좌표
let cork = null, screenAt = 0, slits = [], wallAt = 0, mover = null;

/* ================= 셰이더 ================= */
const STEP = sh.program(`uniform sampler2D uS,uM; uniform vec2 uN; uniform float uPhase,uSponge,uSoft; uniform vec4 uSrc[4]; uniform vec4 uDrop[6]; uniform int uPort;
  float wall(ivec2 p){ if(p.x<0||p.y<0||p.x>=int(uN.x)||p.y>=int(uN.y)) return 1.; return step(.5,texelFetch(uM,p,0).r); }
  void main(){ ivec2 p=ivec2(gl_FragCoord.xy); vec4 m=texelFetch(uM,p,0); if(m.r>.5){ o=vec4(0.); return; }
    vec2 s=texelFetch(uS,p,0).rg; float h=s.r,l=0.; 
    for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ if(x==0&&y==0) continue; ivec2 q=p+ivec2(x,y); float v=wall(q)>.5?h:texelFetch(uS,q,0).r; l+=(v-h)*((x==0||y==0)?4.:1.); } l/=6.; // 벽에서는 기울기가 0 (물결이 뒤집히지 않고 반사)
    float n=1.+.5*m.g; vec2 e2=min(vec2(p),uN-1.-vec2(p)); float e=min(e2.x,e2.y); float d=.0003+.10*pow(max(0.,1.-e/26.),2.)*uSponge;
    float nx=h+(h-s.g)*(1.-d)+${(C * C).toFixed(3)}/(n*n)*l;
    vec2 f=vec2(p);
    for(int i=0;i<4;i++){ vec4 q=uSrc[i]; if(q.w==0.) continue; if(q.z>.5){ float r=(uPort==1?f.y-q.y:f.x-q.x); nx+=q.w*exp(-r*r/1.5)*sin(uPhase); } else { vec2 r=f-q.xy; nx+=q.w*exp(-dot(r,r)/uSoft)*2.5/uSoft*sin(uPhase); } }
    float add=0.; for(int i=0;i<6;i++){ vec4 q=uDrop[i]; if(q.w==0.) continue; vec2 r=(f-q.xy)/q.z; float k=dot(r,r); add+=q.w*(1.-k)*exp(-k); }
    o=vec4(clamp(nx+add,-6.,6.),h+add,0.,1.); }`);
const ENG = sh.program('uniform sampler2D uS,uE; uniform float uAt,uK; uniform int uPort; void main(){ int k=int(gl_FragCoord.x); float h=0.; for(int i=-1;i<=1;i++){ ivec2 p=uPort==1?ivec2(k,int(uAt)+i):ivec2(int(uAt)+i,k); h+=texelFetch(uS,p,0).r/3.; } float e=texelFetch(uE,ivec2(k,0),0).r; o=vec4(mix(e,h*h,uK),h,0.,1.); }');
const DRAW = sh.program(`uniform sampler2D uS,uM; uniform vec2 uN,uRes; uniform vec4 uTank; uniform float uD,uTime;
  float h1(vec2 p){ p=fract(p*vec2(.1031,.1030)); p+=dot(p,p.yx+33.33); return fract((p.x+p.y)*p.x); }
  float ns(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y); }
  float S(vec2 c){ return texture(uS,c/uN).r; }
  vec3 bench(vec2 p){ float g=ns(p*vec2(.9,1.1))*.5+ns(p*.18)*.5; vec3 c=vec3(.150,.200,.185)*(.86+.2*g); vec2 l=(p-uTank.xy-uTank.zw*.5)/uTank.zw; return c*(1.25-.5*dot(l,l)); }
  void main(){ vec2 p=vec2(uv.x,1.-uv.y)*uRes, t=p-uTank.xy; vec2 e2=max(-t,t-uTank.zw); float ed=max(e2.x,e2.y); vec3 col;
    if(ed>0.){ col=bench(p); vec2 q=max(max(-t,t-uTank.zw),0.); float sd=length(max(max(-(t-vec2(6.,9.)),t-vec2(6.,9.)-uTank.zw),0.)); col*=1.-.5*exp(-sd/16.); 
      if(ed<9.){ float k=ed/9.; vec2 n=vec2(t.x<0.?-1.:t.x>uTank.z?1.:0.,t.y<0.?-1.:t.y>uTank.w?1.:0.); float li=.62-.22*(n.x+n.y)*(k-.35)*1.6; col=vec3(.80,.81,.77)*li*(.95+.07*ns(vec2(t.x*(n.x==0.?.03:2.),t.y*(n.y==0.?.03:2.)))); col*=smoothstep(0.,.12,k)*.4+.6; } }
    else { vec2 c=t/uTank.zw*uN; float a=1.25; 
      float h=S(c),hx=(S(c+vec2(a,0))-S(c-vec2(a,0)))/(2.*a),hy=(S(c+vec2(0,a))-S(c-vec2(0,a)))/(2.*a);
      float xx=(S(c+vec2(a,0))+S(c-vec2(a,0))-2.*h)/(a*a),yy=(S(c+vec2(0,a))+S(c-vec2(0,a))-2.*h)/(a*a),xy=(S(c+a)+S(c-a)-S(c+vec2(a,-a))-S(c+vec2(-a,a)))/(4.*a*a);
      vec3 D=uD*vec3(.94,1.,1.07); vec3 det=(1.+D*xx)*(1.+D*yy)-D*D*xy*xy; vec3 I=1./max(abs(det),vec3(.17)); I=mix(I,vec3(1.),.10); I=1.55*I/(I+.55); // 굴절된 빛의 밀도
      vec2 b=c+vec2(hx,hy)*uD*.55; vec2 g=abs(fract(b/10.+.5)-.5)*10.; float gr=smoothstep(.75,.25,min(g.x,g.y)); vec2 G=abs(fract(b/50.+.5)-.5)*50.; gr+=smoothstep(.9,.35,min(G.x,G.y))*.9; // 바닥에 새긴 1 cm 눈금
      vec3 floorc=vec3(.835,.885,.83)*(.985+.03*ns(b*.6)); floorc=mix(floorc,vec3(.38,.53,.50),gr*.15); vec2 l=t/uTank.zw-vec2(.46,.42); float lamp=1.08-.55*dot(l,l);
      vec4 m=texture(uM,c/uN); col=floorc*mix(vec3(1.),vec3(.90,.95,.80),m.g)*I*lamp; float ge=abs(m.g-.5); col*=1.-.16*smoothstep(.42,.1,ge)*step(.02,m.g);
      col+=pow(max(0.,1.-length(vec2(hx,hy)*3.-vec2(-.32,-.42))),18.)*.22; // 수면에 비친 전등
      float w=smoothstep(.36,.62,m.r), ws=smoothstep(.2,.7,texture(uM,(c-vec2(2.2,3.))/uN).r); col*=1.-.42*ws*(1.-w);
      if(w>0.){ float gxw=texture(uM,(c+vec2(1.2,1.2))/uN).r-texture(uM,(c-vec2(1.2,1.2))/uN).r; vec3 wc=vec3(.20,.245,.24)*(1.+gxw*-1.1)+.05*ns(c*vec2(.5,3.)); col=mix(col,wc,w); }
      float in2=min(min(t.x,t.y),min(uTank.z-t.x,uTank.w-t.y)); col*=.74+.26*smoothstep(0.,9.,in2); }
    col+=(h1(gl_FragCoord.xy)-.5)/255.*1.6; o=vec4(col,1.); }`);

/* ================= 크기와 장면 ================= */
const port = () => H > W, along = () => (port() ? H : W), across = () => (port() ? W : H);
const P = (a, b) => (port() ? { x: b, y: a } : { x: a, y: b }); // a: 물결이 가는 방향, b: 옆 방향
const target = (w, h) => sh.target(w, h, { f: true });
function mk32(w, h) { const t = gl.createTexture(), fb = gl.createFramebuffer(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, w, h, 0, gl.RGBA, gl.FLOAT, null); for (const q of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, q, gl.LINEAR); for (const q of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, q, gl.CLAMP_TO_EDGE); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); return { tex: t, fb, w, h }; }
const pair = (w, h, F) => ({ a: F(w, h), b: F(w, h), swap() { [this.a, this.b] = [this.b, this.a]; }, clear() { for (const t of [this.a, this.b]) { gl.bindFramebuffer(gl.FRAMEBUFFER, t.fb); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); } }, free() { for (const t of [this.a, this.b]) { gl.deleteTexture(t.tex); gl.deleteFramebuffer(t.fb); } } });
let engBuf, engCurve = [], theory = [], corkH = 0, corkA = 0;

function build(keepInk) {
  if (!keepInk) { mc.globalCompositeOperation = 'source-over'; mc.fillStyle = '#000'; mc.fillRect(0, 0, W, H); }
  src = []; slits = []; cork = null; mover = null; screenAt = 0; const A = along(), B = across(), mid = B / 2;
  const wallRect = (a0, b0, a1, b1) => { const p = P(a0, b0), q = P(a1, b1); mc.fillStyle = '#f00'; mc.fillRect(Math.round(p.x), Math.round(p.y), Math.round(q.x - p.x), Math.round(q.y - p.y)); };
  if (st.scene === 'slit' || st.scene === 'two') screenAt = Math.round(A - (port() ? 58 : 72));
  if (st.scene === 'slit') {
    wallAt = Math.round(A * .33); const d = Math.min(st.gap / CELL, B * .5), w = 9; slits = [mid - d / 2, mid + d / 2];
    wallRect(wallAt, 0, wallAt + 3, slits[0] - w / 2); wallRect(wallAt, slits[0] + w / 2, wallAt + 3, slits[1] - w / 2); wallRect(wallAt, slits[1] + w / 2, wallAt + 3, B);
    src = [{ ...P(30, 0), line: true }]; cork = P(lerp(wallAt, screenAt, .62), mid + B * .11);
  } else if (st.scene === 'two') { const d = Math.min(st.gap / CELL, B * .6); src = [P(A * .2, mid - d / 2), P(A * .2, mid + d / 2)]; cork = P(A * .55, mid + B * .1); }
  else if (st.scene === 'lens') {
    src = [{ ...P(30, 0), line: true }]; const c = A * .34, h = Math.min(B * .36, 84), t = h * .42, r = (h * h + t * t) / (2 * t);
    mc.globalCompositeOperation = 'lighter'; mc.fillStyle = '#0f0'; mc.beginPath(); for (let i = 0; i <= 60; i++) { const b = lerp(-h, h, i / 60), a = Math.sqrt(r * r - b * b) - (r - t), p = P(c + a, mid + b); mc[i ? 'lineTo' : 'moveTo'](p.x, p.y); } for (let i = 60; i >= 0; i--) { const b = lerp(-h, h, i / 60), a = Math.sqrt(r * r - b * b) - (r - t), p = P(c - a, mid + b); mc.lineTo(p.x, p.y); } mc.fill(); mc.globalCompositeOperation = 'source-over';
    wallRect(c - 1, 0, c + 2, mid - h + 1); wallRect(c - 1, mid + h - 1, c + 2, B);
  } else if (st.scene === 'dish') {
    const f = Math.min(A * .11, 44), a0 = A * .16, h = Math.min(B * .4, f * 3.4); mc.strokeStyle = '#f00'; mc.lineWidth = 4; mc.lineJoin = 'round'; mc.beginPath(); for (let i = 0; i <= 80; i++) { const b = lerp(-h, h, i / 80), p = P(a0 + b * b / (4 * f), mid + b); mc[i ? 'lineTo' : 'moveTo'](p.x, p.y); } mc.stroke(); src = [P(a0 + f + 2, mid)];
  } else if (st.scene === 'doppler') { mover = { a: A * .12, dir: 1 }; src = [P(mover.a, mid)]; }
  dirty = true; computeTheory(); paintUI();
}
function reset(warm) { sim.clear(); eng.clear(); engCurve = []; step = 0; build(); if (warm === true && src.length) for (let i = 0; i < 420; i++) { if (dirty) uploadMed(); advance(); } }
const over = fitCanvas(top, { ctx: g2, maxDpr: 2 });

/* 스크린에 닿는 세기의 이론값: 틈(또는 떨개)에서 퍼진 둥근 물결을 모두 더한다 */
const lambda = () => WAVE / st.freq / CELL; // 칸
function computeTheory() {
  if (!screenAt) { theory = []; return; } const B = across(), k = 2 * Math.PI / lambda(), pts = [];
  if (st.scene === 'slit') for (const s of slits) for (let i = 0; i < 9; i++) pts.push([wallAt + 3, s + (i - 4), true]); else for (const s of src) pts.push(port() ? [s.y, s.x] : [s.x, s.y]);
  theory = Array.from({ length: B }, (_, b) => { let re = 0, im = 0; for (const [a, c] of pts) { const r = Math.hypot(screenAt - a, b - c), m = 1 / Math.sqrt(r); re += m * Math.cos(k * r); im += m * Math.sin(k * r); } return re * re + im * im; });
}
function match() { // 잰 값과 이론값의 상관 (가장자리 흡수대는 뺀다)
  if (!engCurve.length || !theory.length) return 0; const B = across(), a = [], b = []; for (let i = 34; i < B - 34; i++) { a.push(engCurve[i]); b.push(theory[i]); }
  const m = (v) => v.reduce((s, x) => s + x, 0) / v.length, ma = m(a), mb = m(b); let ab = 0, aa = 0, bb = 0; a.forEach((x, i) => { ab += (x - ma) * (b[i] - mb); aa += (x - ma) ** 2; bb += (b[i] - mb) ** 2; }); return ab / Math.sqrt(aa * bb || 1);
}

/* ================= 계산 한 걸음 ================= */
let frame = 0, rainT = 0;
function advance() {
  step++; const w = 2 * Math.PI * st.freq / HZ, on = Math.min(1, step / 60), S = new Float32Array(16), Dp = new Float32Array(24);
  if (mover) { mover.a += st.speed * C * mover.dir; const A = along(); if (mover.a > A - 30 || mover.a < 30) { mover.a = clamp(mover.a, 30, A - 30); if (st.speed > .02) mover.dir *= -1; } Object.assign(src[0], P(mover.a, across() / 2)); }
  src.forEach((s, i) => S.set([s.x, s.y, s.line ? 1 : 0, on * (s.line ? 2 * C * w * (st.scene === 'slit' ? .62 : .42) / 2.17 : .2)], i * 4));
  drops.splice(0, 6).forEach((d, i) => Dp.set(d, i * 4));
  sh.draw(STEP, { uS: sim.a, uM: medTex, uN: [W, H], uPhase: step * w, uSponge: 1, uSoft: mover ? 7 : 2.5, uSrc: S, uDrop: Dp, uPort: port() ? 1 : 0 }, sim.b); sim.swap();
}
function uploadMed() { if (!medTex) medTex = sh.texture(W, H); gl.bindTexture(gl.TEXTURE_2D, medTex); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, med); dirty = false; }

/* ================= 위에 얹는 그림: 떨개, 코르크, 스크린 그래프 ================= */
const X = (x) => tank.x + (x + .5) / W * tank.w, Y = (y) => tank.y + (y + .5) / H * tank.h;
function knob(x, y, bob) {
  g2.fillStyle = 'rgba(20,30,25,.3)'; g2.beginPath(); g2.ellipse(x + 5, y + 8, 11, 10, 0, 0, 7); g2.fill();
  const g = g2.createRadialGradient(x - 4, y - 5 + bob, 1, x, y + bob, 12); g.addColorStop(0, '#fff0b8'); g.addColorStop(.45, '#d1a03c'); g.addColorStop(1, '#6d4a12'); g2.fillStyle = g; g2.beginPath(); g2.arc(x, y + bob, 10.5, 0, 7); g2.fill();
}
function overlay() {
  g2.clearRect(0, 0, over.w, over.h); const w = 2 * Math.PI * st.freq / HZ, bob = Math.sin(step * w) * 1.6;
  if (screenAt) {
    const pt = port(), s = pt ? Y(screenAt) : X(screenAt), depth = (pt ? tank.y + tank.h : tank.x + tank.w) - s; g2.save(); g2.beginPath(); g2.rect(tank.x, tank.y, tank.w, tank.h); g2.clip();
    g2.fillStyle = 'rgba(250,247,234,.95)'; pt ? g2.fillRect(tank.x, s, tank.w, depth) : g2.fillRect(s, tank.y, depth, tank.h); g2.fillStyle = '#26332f'; pt ? g2.fillRect(tank.x, s - 1.5, tank.w, 3) : g2.fillRect(s - 1.5, tank.y, 3, tank.h);
    const mxT = Math.max(...theory, 1e-9), B = across(); let mxE = 0, sum = 0, st2 = 0; for (let i = 30; i < B - 30; i++) { sum += engCurve[i] || 0; st2 += theory[i]; mxE = Math.max(mxE, engCurve[i] || 0); } const kE = sum > 1e-6 ? st2 / sum / mxT : 0;
    const at = (b, v) => { const q = (b + .5) / B, z = 5 + v * (depth - 30); return pt ? [tank.x + q * tank.w, s + z] : [s + z, tank.y + q * tank.h]; };
    const E = 27; // 가장자리 흡수대는 재지 않는다
    if (engCurve.length) { g2.beginPath(); g2.moveTo(...at(E, 0)); for (let i = E; i < B - E; i++) g2.lineTo(...at(i, Math.min(1.25, engCurve[i] * kE))); g2.lineTo(...at(B - E, 0)); g2.fillStyle = 'rgba(42,122,134,.62)'; g2.fill(); }
    g2.beginPath(); for (let i = E; i < B - E; i++) g2[i > E ? 'lineTo' : 'moveTo'](...at(i, theory[i] / mxT)); g2.strokeStyle = '#c33d1f'; g2.lineWidth = 1.8; g2.stroke();
    g2.font = '500 12px "IBM Plex Sans KR", sans-serif'; g2.textBaseline = 'alphabetic'; g2.fillStyle = '#1f5c66'; g2.textAlign = 'left';
    if (pt) { g2.fillText('잰 세기', tank.x + 8, tank.y + tank.h - 8); g2.fillStyle = '#b03317'; g2.fillText('이론', tank.x + 56, tank.y + tank.h - 8); } else { g2.fillText('잰 세기', s + 10, tank.y + 20); g2.fillStyle = '#b03317'; g2.fillText('이론', s + 58, tank.y + 20); }
    g2.restore();
  }
  if (cork) { // 두 갈래 길의 차이를 물결 길이로 잰다
    const pts = st.scene === 'slit' ? slits.map((b) => P(wallAt + 2, b)) : src, [r1, r2] = pts.map((p) => Math.hypot(p.x - cork.x, p.y - cork.y)), dl = Math.abs(r1 - r2) / lambda(), cx = X(cork.x), cy = Y(cork.y);
    g2.setLineDash([5, 5]); g2.lineWidth = 1.6; g2.strokeStyle = 'rgba(30,50,45,.75)'; for (const p of pts) { g2.beginPath(); g2.moveTo(X(p.x), Y(p.y)); g2.lineTo(cx, cy); g2.stroke(); } g2.setLineDash([]);
    const z = clamp(corkH, -1.4, 1.4); g2.fillStyle = 'rgba(20,30,25,.28)'; g2.beginPath(); g2.ellipse(cx + 5 + z * 2, cy + 8 + z * 3, 13, 11, 0, 0, 7); g2.fill(); g2.fillStyle = '#b98952'; g2.beginPath(); g2.arc(cx, cy - z * 3, 12 + z * 2.4, 0, 7); g2.fill(); g2.fillStyle = '#d9ae78'; g2.beginPath(); g2.arc(cx - 1.5, cy - 2 - z * 3, 8.5 + z * 1.8, 0, 7); g2.fill();
    const f = dl % 1, o = f > .5 ? 1 - f : f, word = o < .13 ? '물결이 더해지는 자리' : o > .37 ? '물결이 지워지는 자리' : '그 사이', s1 = `길 차이 ${dl.toFixed(2)}파장`, wd = 154, bx = clamp(cx + 20, tank.x + 4, (port() ? tank.x + tank.w : X(screenAt)) - wd - 6), by = clamp(cy - 56, tank.y + 6, tank.y + tank.h - 60);
    g2.fillStyle = 'rgba(38,51,47,.92)'; g2.beginPath(); g2.roundRect(bx, by, wd, 46, 4); g2.fill(); g2.textAlign = 'left'; g2.fillStyle = '#f1efe2'; g2.font = '700 14px "IBM Plex Sans KR", sans-serif'; g2.fillText(s1, bx + 10, by + 19); g2.font = '400 13px "IBM Plex Sans KR", sans-serif'; g2.fillStyle = o < .13 ? '#f4cf6e' : o > .37 ? '#9fd0d6' : '#cfd8cf'; g2.fillText(word, bx + 10, by + 37);
  }
  for (const s of src) { if (s.line) { const p0 = port() ? [tank.x + 6, Y(s.y)] : [X(s.x), tank.y + 6], p1 = port() ? [tank.x + tank.w - 6, Y(s.y)] : [X(s.x), tank.y + tank.h - 6]; g2.lineCap = 'round'; g2.strokeStyle = 'rgba(20,30,25,.3)'; g2.lineWidth = 9; g2.beginPath(); g2.moveTo(p0[0] + 4, p0[1] + 6); g2.lineTo(p1[0] + 4, p1[1] + 6); g2.stroke(); const o = port() ? [0, bob] : [bob, 0]; g2.strokeStyle = '#8a641f'; g2.lineWidth = 9; g2.beginPath(); g2.moveTo(p0[0] + o[0], p0[1] + o[1]); g2.lineTo(p1[0] + o[0], p1[1] + o[1]); g2.stroke(); g2.strokeStyle = '#e6c269'; g2.lineWidth = 3; g2.stroke(); } else knob(X(s.x), Y(s.y), bob); }
}

/* ================= 반복 ================= */
let hum = null;
function render(dt) {
  if (dirty) uploadMed(); frame++;
  if (screenAt) { sh.draw(ENG, { uS: sim.a, uE: eng.a, uAt: screenAt - 2, uK: Math.min(.5, dt * (st.slow ? .25 : 1) / 1.1), uPort: port() ? 1 : 0 }, eng.b); eng.swap(); if (frame % 8 === 0 && step > 200) { gl.bindFramebuffer(gl.FRAMEBUFFER, eng.a.fb); gl.readPixels(0, 0, across(), 1, gl.RGBA, gl.FLOAT, engBuf); engCurve = Array.from({ length: across() }, (_, i) => engBuf[i * 4]); } }
  if (cork && frame % 2 === 0) { const b = new Float32Array(4); gl.bindFramebuffer(gl.FRAMEBUFFER, sim.a.fb); gl.readPixels(clamp(cork.x | 0, 0, W - 1), clamp(cork.y | 0, 0, H - 1), 1, 1, gl.RGBA, gl.FLOAT, b); corkH = lerp(corkH, b[0], .6); corkA = Math.max(corkA * .985, Math.abs(b[0])); }
  const lam = src.length ? lambda() : 17; sh.draw(DRAW, { uS: sim.a, uM: medTex, uN: [W, H], uRes: [view.w, view.h], uTank: [tank.x, tank.y, tank.w, tank.h], uD: 13 * Math.pow(lam / 20, 1.35) });
  overlay();
}
loop({ hz: HZ, maxFrame: .05, step(dt) { if (dirty) uploadMed(); if (st.slow && (frame + step) % 4 && (slowK = (slowK + 1) % 4)) return; if (st.scene === 'rain') { rainT -= dt; if (rainT < 0) { rainT = .25 + Math.random() * .5; plop(20 + Math.random() * (W - 40), 20 + Math.random() * (H - 40), 1.9 + Math.random() * 1.2); } } advance(); }, render(_, dt) { render(dt); hummer(); } });
let slowK = 0;
function plop(x, y, a = 1.6, r = 4.5) { drops.push([x, y, r, -a]); const f = 520 + Math.random() * 500; audio.tone({ freq: f, slideTo: f * 1.9, dur: .07, gain: .035 * a, pan: x / W * 2 - 1, send: .35 }); }
function hummer() { // 떨개 모터의 낮은 울림
  if (!audio.ctx) return; const t = audio.now; if (!hum) { const o = audio.ctx.createOscillator(), g = audio.ctx.createGain(); o.type = 'triangle'; g.gain.value = 0; o.connect(g).connect(audio.master); o.start(); hum = { o, g }; } hum.o.frequency.setTargetAtTime(st.freq * 14, t, .05); hum.g.gain.setTargetAtTime(src.length ? .022 : 0, t, .15);
}

/* ================= 조작 ================= */
const ASK = {
  rain: '손끝으로 문지르고, 벽을 그어 물결을 가둬 보세요.', slit: '코르크를 끌어 물결이 지워지는 자리를 찾아보세요. 간격을 넓히면 무늬는 어떻게 될까요?', two: '놋쇠 떨개를 직접 끌어 보세요. 가까울수록 무늬가 넓어집니다.',
  lens: '가운데 볼록한 곳은 물이 얕아 물결이 느립니다. 그래서 한 점에 모입니다.', dish: '초점에서 나온 둥근 물결이 벽에 부딪혀 곧게 펴집니다. 떨개를 옮기면 흐트러집니다.', doppler: ''
};
function dopplerText() { const v = st.speed, l = lambda() * CELL; return v < .02 ? '떨개가 멈춰 있어 앞뒤의 물결 간격이 같습니다.' : v < .97 ? `앞쪽 물결 간격 ${(l * (1 - v)).toFixed(1)} cm, 뒤쪽 ${(l * (1 + v)).toFixed(1)} cm. 앞은 촘촘하고 뒤는 성깁니다.` : v < 1.05 ? '떨개가 제 물결을 따라잡았습니다. 앞에 물결이 겹겹이 쌓입니다.' : `물결보다 빠릅니다. 뒤로 반각 ${(Math.asin(1 / v) * 57.3).toFixed(0)}° 쐐기 모양 충격파가 남습니다.`; }
const KN = { rain: [], slit: ['freq', 'gap'], two: ['freq', 'gap'], lens: ['freq'], dish: ['freq'], doppler: ['freq', 'speed'] };
function paintUI() {
  $$('#tabs button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.scene === st.scene))); $$('[data-tool]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.tool === st.tool)));
  $$('#knobs label').forEach((l) => { l.hidden = !KN[st.scene].includes(l.dataset.k); });
  $('#s-freq').value = st.freq; $('#s-gap').value = st.gap; $('#s-speed').value = st.speed; $('#v-freq').textContent = `${st.freq.toFixed(1)} Hz`; $('#v-gap').textContent = `${st.gap.toFixed(1)} cm`; $('#v-speed').textContent = `물결의 ${Math.round(st.speed * 100)}%`;
  $('#ask').textContent = st.scene === 'doppler' ? dopplerText() : ASK[st.scene];
}
$('#tabs').onclick = (e) => { const b = e.target.closest('[data-scene]'); if (!b) return; audio.ensure(); st.scene = b.dataset.scene; if (st.scene === 'doppler') st.freq = Math.min(st.freq, 9); reset(); b.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' }); };
$('.tools').onclick = (e) => { const b = e.target.closest('[data-tool]'); if (!b) return; st.tool = b.dataset.tool; paintUI(); };
$('#s-freq').oninput = (e) => { st.freq = +e.target.value; audio.ensure(); computeTheory(); paintUI(); };
$('#s-gap').oninput = (e) => { st.gap = +e.target.value; audio.ensure(); if (st.scene === 'slit') { const k = cork; mc.fillStyle = '#000'; build(); cork = k; } else { const m = P(0, across() / 2), d = Math.min(st.gap / CELL, across() * .6) / 2; if (port()) { src[0].x = m.x - d; src[1].x = m.x + d; src[1].y = src[0].y; } else { src[0].y = m.y - d; src[1].y = m.y + d; src[1].x = src[0].x; } computeTheory(); paintUI(); } };
$('#s-speed').oninput = (e) => { st.speed = +e.target.value; audio.ensure(); paintUI(); };
$('#b-reset').onclick = () => reset(); $('#b-slow').onclick = (e) => { st.slow = !st.slow; e.currentTarget.setAttribute('aria-pressed', String(st.slow)); };
audio.bindMute($('#b-mute')); const short = () => { $('#b-mute').textContent = audio.muted ? '소리 꺼짐' : '소리'; }; short(); $('#b-mute').addEventListener('click', short);
let hand = null;
const cellAt = (e) => { const p = pointIn(top, e); return { x: (p.x - tank.x) / tank.w * W, y: (p.y - tank.y) / tank.h * H }; };
const thing = (c) => { const near = (q) => q && Math.hypot(q.x - c.x, q.y - c.y) < 26 / tank.w * W; if (near(cork)) return cork; return mover ? null : src.find((s) => !s.line && near(s)); };
function ink(c, d) {
  mc.lineCap = 'round'; mc.lineWidth = st.tool === 'wall' ? 4 : st.tool === 'shoal' ? 26 : 16; mc.globalCompositeOperation = st.tool === 'erase' ? 'source-over' : 'lighter'; mc.strokeStyle = { wall: '#f00', shoal: '#0f0', erase: '#000' }[st.tool]; mc.beginPath(); mc.moveTo(c.x, c.y); mc.lineTo(d.x + .01, d.y); mc.stroke(); mc.globalCompositeOperation = 'source-over'; dirty = true;
}
function drawAt(c) { if (st.tool === 'touch') { const d = Math.hypot(c.x - hand.last.x, c.y - hand.last.y); if (d > 5) { drops.push([c.x, c.y, 5, -.75]); hand.last = c; if (Math.random() < .2) plop(c.x, c.y, .3); } } else { ink(hand.last, c); hand.last = c; } }
top.addEventListener('pointerdown', (e) => { audio.ensure(); const c = cellAt(e); if (c.x < 0 || c.y < 0 || c.x > W || c.y > H) return; top.setPointerCapture(e.pointerId); const t = st.tool === 'touch' && thing(c); hand = { t, last: c }; if (t) return; if (st.tool === 'touch') plop(c.x, c.y, 2.1, 5); else { ink(c, c); audio.noise({ dur: .05, gain: .05, freq: 2200 }); } });
top.addEventListener('pointermove', (e) => { const c = cellAt(e); if (!hand) { top.classList.toggle('is-grab', st.tool === 'touch' && !!thing(c)); return; } if (hand.t) { hand.t.x = clamp(c.x, 14, W - 14); hand.t.y = clamp(c.y, 14, H - 14); if (hand.t === cork) { const lim = screenAt - 14; port() ? cork.y = Math.min(cork.y, lim) : cork.x = Math.min(cork.x, lim); } else { computeTheory(); if (src.length === 2) { st.gap = clamp(Math.hypot(src[0].x - src[1].x, src[0].y - src[1].y) * CELL, 1.5, 9); paintUI(); } } return; } drawAt(c); });
const lift = () => { hand = null; }; top.addEventListener('pointerup', lift); top.addEventListener('pointercancel', lift);
top.addEventListener('keydown', (e) => { const d = { ArrowLeft: [-4, 0], ArrowRight: [4, 0], ArrowUp: [0, -4], ArrowDown: [0, 4] }[e.key]; const t = cork || src.find((s) => !s.line); if (d && t) { e.preventDefault(); t.x = clamp(t.x + d[0], 14, W - 14); t.y = clamp(t.y + d[1], 14, H - 14); computeTheory(); } else if (e.key === ' ') { e.preventDefault(); audio.ensure(); plop(W * (.3 + Math.random() * .4), H * (.3 + Math.random() * .4), 2); } });
const view = fitCanvas(cv, { maxDpr: 2, onResize(w, h) {
  const phone = w <= 720, panel = $('.panel').getBoundingClientRect(); tank = (w >= 600 && w <= 1000 && h <= 500) ? { x: 14, y: 52, w: w - 28 - 254, h: h - 52 - 74 } : phone ? { x: 12, y: 100, w: w - 24, h: panel.top - 112 } : { x: 32, y: 74, w: w - 64, h: panel.top - 74 - 22 }; tank.h = Math.max(160, tank.h);
  const cell = phone ? 1.62 : Math.sqrt(tank.w * tank.h / 205000); const nw = Math.round(tank.w / cell), nh = Math.round(tank.h / cell);
  if (nw === W && nh === H) return; W = nw; H = nh; sim?.free(); eng?.free(); sim = pair(W, H, f32 ? mk32 : target); eng = pair(Math.max(W, H), 1, target); engBuf = new Float32Array(Math.max(W, H) * 4); med.width = W; med.height = H; if (medTex) gl.deleteTexture(medTex); medTex = null; reset(true);
} });
window.__lab = { st, reset, match, get state() { return { W, H, step, tank, corkA, corkH, curve: engCurve.length, cork, src }; }, peak() { const b = new Float32Array(W * H * 4); gl.bindFramebuffer(gl.FRAMEBUFFER, sim.a.fb); gl.readPixels(0, 0, W, H, gl.RGBA, gl.FLOAT, b); let m = 0; for (let i = 0; i < b.length; i += 4) m = Math.max(m, Math.abs(b[i])); return m; } };
