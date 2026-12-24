// 물결통: 2차원 파동 방정식을 GPU에서 풀고, 물결 렌즈가 바닥에 모으는 빛(커스틱)을 그린다.
import { $, $$, clamp, lerp, damp, loop, fitCanvas, pointIn, audio, shader, reduced, haptic } from '../lib/kit.js';

const cv = $('#c'), top = $('#top'), g2 = top.getContext('2d'), sh = shader(cv), gl = sh?.gl;
if (!sh || !sh.float) { document.body.insertAdjacentHTML('beforeend', '<p class="fail">이 브라우저에서는 물결을 계산하는 데 필요한 WebGL2 기능을 쓸 수 없어요.</p>'); throw new Error('WebGL2 float 없음'); }

const C = .5, HZ = 360, CELL = .1, WAVE = C * HZ * CELL; // 칸/걸음, 걸음/초, cm/칸, 물결 빠르기 18 cm/s
const f32 = !!gl.getExtension('OES_texture_float_linear');
let W = 0, H = 0, sim = null, eng = null, medTex = null, med = document.createElement('canvas'), mc = med.getContext('2d', { willReadFrequently: true }), dirty = true;
let tank = { x: 0, y: 0, w: 1, h: 1 }, step = 0, drops = [];
const st = { scene: 'rain', tool: 'touch', freq: 9, gap: 4.5, speed: .6, slow: false };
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
/* 물 위에 뜬 것과 코르크가 있는 자리의 높이와 기울기를 한 번에 잰다 */
const PROBE = sh.program('uniform sampler2D uS; uniform vec2 uN; uniform vec2 uAt[10]; void main(){ vec2 c=uAt[int(gl_FragCoord.x)]; float a=2.; float h=texture(uS,c/uN).r; o=vec4(h,(texture(uS,(c+vec2(a,0))/uN).r-texture(uS,(c-vec2(a,0))/uN).r)/(2.*a),(texture(uS,(c+vec2(0,a))/uN).r-texture(uS,(c-vec2(0,a))/uN).r)/(2.*a),1.); }');
const DRAW = sh.program(`uniform sampler2D uS,uM; uniform vec2 uN,uRes; uniform vec4 uTank; uniform float uD,uTime,uPool; uniform vec4 uFa[6],uFb[6];
  float h1(vec2 p){ p=fract(p*vec2(.1031,.1030)); p+=dot(p,p.yx+33.33); return fract((p.x+p.y)*p.x); }
  float ns(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y); }
  float S(vec2 c){ return texture(uS,c/uN).r; }
  vec3 bench(vec2 p){ vec2 l=(p-uTank.xy-uTank.zw*.5)/uTank.zw; float g=ns(p*vec2(.02,.5))*.5+ns(p*.13)*.5; return mix(vec3(.035,.215,.275),vec3(.012,.105,.155),clamp(length(l)*1.1,0.,1.))*(.92+.16*g); }
  // 바닥은 한 변이 1 cm 인 모자이크 타일
  vec3 tile(vec2 b){ vec2 q=b/10.,id=floor(q),f=fract(q); float r=h1(id+3.),r2=h1(id+17.); vec3 c=r<.40?vec3(.27,.72,.75):r<.66?vec3(.13,.52,.68):r<.92?vec3(.52,.86,.82):vec3(.93,.96,.86); c=mix(vec3(.50,.83,.83),c,mix(.30,1.,uPool))*(.93+.14*r2);
    vec2 e=min(f,1.-f)*10.; float g=min(e.x,e.y); c*=1.+.16*smoothstep(1.9,.7,min(f.x,f.y)*10.)-.14*smoothstep(1.9,.7,min(1.-f.x,1.-f.y)*10.); return mix(vec3(.72,.88,.86),c,smoothstep(.22,.75,g))*(.97+.05*ns(b*.9)); }
  // 금붕어: x는 머리 쪽 +1, 꼬리 쪽 -1
  vec4 fish(vec2 c,int i){ vec4 A=uFa[i],B=uFb[i]; vec2 d=c-A.xy; float s=B.x; if(s<=0.||dot(d,d)>s*s*1.9) return vec4(0.); vec2 q=vec2(dot(d,A.zw),dot(d,vec2(-A.w,A.z)))/s;
    float am=.04+.24*pow(clamp(.55-q.x*.5,0.,1.3),1.7); float y=q.y-B.w*am*sin(q.x*2.9+B.y); float k=.06/s*16.;
    float t=clamp((q.x+.62)/1.44,0.,1.); float w=.045+.40*pow(t,.62)*pow(1.-t,.50); float body=smoothstep(k,-k,abs(y)-w)*step(-.62,q.x)*step(q.x,.82);
    float u=clamp((-.50-q.x)/.72,0.,1.); float tw=.05+.40*pow(u,.75); float tail=smoothstep(k,-k,abs(y)-tw)*step(q.x,-.50)*smoothstep(1.,.93,u+.30*(1.-abs(y)/tw)*step(.35,u)); 
    vec2 f=vec2(q.x-.18,abs(y)-.24); f=vec2(f.x*.82+f.y*.57,f.y*.82-f.x*.57); f.y-=.08; f.x+=.12; float fin=smoothstep(.12,-.05,length(f*vec2(1.,2.3))-.20);
    float pat=smoothstep(.42,.56,ns(q*2.3+B.z*19.)); vec3 warm=mix(vec3(1.,.36,.09),vec3(1.,.62,.16),clamp(abs(y)*4.,0.,1.)),milk=vec3(1.,.96,.88); vec3 co=B.z<.34?mix(warm,milk,pat*.92):B.z<.67?warm:mix(milk,vec3(1.,.30,.10),smoothstep(.55,.62,ns(q*2.0+3.)+.25*q.x));
    co*=1.08-.55*pow(abs(y)/w,2.); co+=.16*smoothstep(.05,.0,abs(y))*smoothstep(-.6,.4,q.x); float sc=.5+.5*sin(q.x*34.)*sin(y*46.); co*=.95+.08*sc; float eye=smoothstep(.055,.035,length(vec2(q.x-.60,abs(y)-.155))); co=mix(co,vec3(.05,.07,.1),eye);
    vec3 fc=mix(warm,milk,.35)*(.9+.2*sin(y*52.+q.x*8.)); float a=max(tail*.72,fin*.55); vec4 r=vec4(fc,a); r=mix(r,vec4(co,1.),body); return r; }
  void main(){ vec2 p=vec2(uv.x,1.-uv.y)*uRes, t=p-uTank.xy; vec2 e2=max(-t,t-uTank.zw); float ed=max(e2.x,e2.y); vec3 col;
    if(ed>0.){ col=bench(p); float sd=length(max(max(-(t-vec2(5.,8.)),t-vec2(5.,8.)-uTank.zw),0.)); col*=1.-.5*exp(-sd/16.);
      if(ed<7.){ float k=ed/7.; vec2 n=vec2(t.x<0.?-1.:t.x>uTank.z?1.:0.,t.y<0.?-1.:t.y>uTank.w?1.:0.); float li=.86-.13*(n.x+n.y)*(k-.35)*1.6; col=vec3(.98,.97,.92)*li*(.97+.05*ns(t*.4)); col*=smoothstep(0.,.14,k)*.45+.55; } }
    else { vec2 c=t/uTank.zw*uN; float a=1.25;
      float h=S(c),hx=(S(c+vec2(a,0))-S(c-vec2(a,0)))/(2.*a),hy=(S(c+vec2(0,a))-S(c-vec2(0,a)))/(2.*a);
      float xx=(S(c+vec2(a,0))+S(c-vec2(a,0))-2.*h)/(a*a),yy=(S(c+vec2(0,a))+S(c-vec2(0,a))-2.*h)/(a*a),xy=(S(c+a)+S(c-a)-S(c+vec2(a,-a))-S(c+vec2(-a,a)))/(4.*a*a);
      vec3 D=uD*vec3(.90,1.,1.12); vec3 det=(1.+D*xx)*(1.+D*yy)-D*D*xy*xy; vec3 I=1./max(abs(det),vec3(.15)); I=mix(I,vec3(1.),.08); I=1.6*I/(I+.6); // 굴절된 빛의 밀도
      // 바람이 만드는 잔물결의 어른거림 (보기 좋게 옅게만)
      vec2 w0=c*.045; float cu=0.; for(int i=0;i<3;i++){ float f=float(i); w0+=vec2(cos(w0.y*1.7+uTime*.5+f*2.1),sin(w0.x*1.5-uTime*.42+f)); cu+=pow(1.-abs(sin(w0.x*.9+w0.y*.8)),6.); } I*=.95+.16*uPool*cu;
      vec2 G=vec2(hx,hy),b=c+G*uD*.62; vec3 fl=tile(b); vec2 l=t/uTank.zw-vec2(.42,.34); float lamp=1.12-.62*dot(l,l); vec4 m=texture(uM,c/uN);
      if(uPool>.5) for(int i=0;i<6;i++){ float z=fish(b-vec2(5.,7.),i).a; fl*=1.-.42*z; }
      vec3 water=vec3(.46,.84,.93); fl*=mix(water,vec3(.86,1.,.90),m.g); float g1=dot(I,vec3(.333));
      col=fl*lamp*mix(vec3(.10,.36,.52),vec3(1.),smoothstep(.15,1.05,g1))*(.24+.74*I); col+=vec3(1.,.95,.76)*pow(max(I-1.,0.),vec3(1.2))*1.15*lamp; float rel=dot(G,vec2(-.62,-.78))*mix(1.3,3.4,uPool); col*=1.+clamp(rel,-.42,.55); // 기운 수면의 밝은 쪽과 어두운 쪽
      if(uPool>.5) for(int i=0;i<6;i++){ vec4 z=fish(c+G*uD*.34,i); col=mix(col,z.rgb*(.50+.52*I)*lamp*vec3(.93,1.,.98),z.a); }
      float ge=abs(m.g-.5); col*=1.-.20*smoothstep(.42,.1,ge)*step(.02,m.g);
      vec2 n=G*3.; col+=vec3(1.,.99,.94)*(pow(max(0.,1.-length(n-vec2(-.34,-.44))),16.)*.55+pow(max(0.,1.-length(n-vec2(.55,.35))),22.)*.18); col+=vec3(.55,.80,.92)*clamp(-n.y*.35-n.x*.2,0.,.5)*.55; // 수면에 비친 해와 하늘
      float w=smoothstep(.36,.62,m.r), ws=smoothstep(.2,.7,texture(uM,(c-vec2(2.2,3.))/uN).r); col*=1.-.42*ws*(1.-w);
      if(w>0.){ float gxw=texture(uM,(c+vec2(1.2,1.2))/uN).r-texture(uM,(c-vec2(1.2,1.2))/uN).r; vec3 wc=vec3(.97,.94,.86)*(.90+gxw*-.5)+.05*ns(c*vec2(.5,3.)); col=mix(col,wc,w); }
      float in2=min(min(t.x,t.y),min(uTank.z-t.x,uTank.w-t.y)); col*=.70+.30*smoothstep(0.,10.,in2); }
    col+=(h1(gl_FragCoord.xy)-.5)/255.*1.6; o=vec4(col,1.); }`);

/* ================= 크기와 장면 ================= */
const port = () => H > W, along = () => (port() ? H : W), across = () => (port() ? W : H);
const P = (a, b) => (port() ? { x: b, y: a } : { x: a, y: b }); // a: 물결이 가는 방향, b: 옆 방향
const target = (w, h) => sh.target(w, h, { f: true });
function mk32(w, h) { const t = gl.createTexture(), fb = gl.createFramebuffer(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, w, h, 0, gl.RGBA, gl.FLOAT, null); for (const q of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, q, gl.LINEAR); for (const q of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, q, gl.CLAMP_TO_EDGE); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); return { tex: t, fb, w, h }; }
const pair = (w, h, F) => ({ a: F(w, h), b: F(w, h), swap() { [this.a, this.b] = [this.b, this.a]; }, clear() { for (const t of [this.a, this.b]) { gl.bindFramebuffer(gl.FRAMEBUFFER, t.fb); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); } }, free() { for (const t of [this.a, this.b]) { gl.deleteTexture(t.tex); gl.deleteFramebuffer(t.fb); } } });
let probe, probeBuf = new Float32Array(40), engBuf, engCurve = [], theory = [], corkH = 0, corkA = 0;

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
function reset(warm) {
  sim.clear(); eng.clear(); engCurve = []; step = 0; build(); beads.length = 0; const pool = st.scene === 'rain'; if (pool) stock(); else floats.length = 0;
  if (pool) for (let i = 0; i < 5; i++) drops.push([W * (.2 + .15 * i), H * (.3 + .4 * ((i * .62) % 1)), 5, -2]);
  if (warm === true) for (let i = 0; i < (pool ? 90 : 420); i++) { if (dirty) uploadMed(); advance(); }
}

/* ================= 물속 식구와 튀는 물방울 ================= */
const R = (a, b) => a + Math.random() * (b - a), wrapA = (a) => a - Math.PI * 2 * Math.round(a / (Math.PI * 2));
let fish = [], floats = [], beads = [], foam = [];
const froth = (x, y, r, k) => { if (foam.length < 24) foam.push({ x, y, r, k, t: 0, a: R(0, 6) }); };
/** 금붕어 다섯과 물에 뜬 꽃잎 */
function stock() {
  if (!fish.length) fish = Array.from({ length: 5 }, (_, i) => ({ x: W * R(.2, .8), y: H * R(.2, .8), a: R(-3, 3), v: 12, s: [19, 15, 22, 13, 17][i], ph: R(0, 6), hue: [.1, .5, .8, .2, .9][i], turn: 0, dart: 0, amp: 1, t: R(0, 3) }));
  else fish.forEach((f) => { f.x = clamp(f.x, 20, W - 20); f.y = clamp(f.y, 20, H - 20); });
  floats = Array.from({ length: 9 }, (_, i) => ({ x: W * R(.08, .92), y: H * R(.08, .92), vx: 0, vy: 0, a: R(0, 6), va: 0, h: 0, s: R(8, 12), kind: i % 4 === 3 ? 1 : 0 }));
}
/** 놀란 금붕어는 물결의 가운데에서 멀리 달아난다 */
function scare(x, y, k = 1) { shove(x, y, k); for (const f of fish) { const dx = f.x - x, dy = f.y - y, d = Math.hypot(dx, dy); if (d > 95 * k) continue; f.dart = 1.1 * k; f.turn = wrapA(Math.atan2(dy, dx) + R(-.5, .5) - f.a); f.t = R(.9, 1.6); } }
function swim(dt) {
  if (st.slow) dt *= .3; const E = 26;
  for (const f of fish) {
    f.t -= dt; f.dart = Math.max(0, f.dart - dt * 1.3); if (f.t < 0) { f.t = R(.8, 2.6); f.turn = R(-1.1, 1.1); if (Math.random() < .12) f.dart = .5; }
    if (f.x < E || f.x > W - E || f.y < E || f.y > H - E) { const w = wrapA(Math.atan2(H / 2 - f.y, W / 2 - f.x) - f.a); f.turn = w * 1.2; }
    const rate = f.dart > .1 ? 7 : 1.5, da = clamp(f.turn, -1, 1) * rate * dt; f.a += da; f.turn -= da; const want = (9 + f.s * .35) * (1 + f.dart * 9); f.v = damp(f.v, want, f.dart > .1 ? 9 : 2, dt); f.amp = damp(f.amp, .75 + Math.min(1.1, f.v / 70), 5, dt); f.ph += dt * (3.2 + f.v * .19);
    f.x = clamp(f.x + Math.cos(f.a) * f.v * dt, 8, W - 8); f.y = clamp(f.y + Math.sin(f.a) * f.v * dt, 8, H - 8); if (f.dart > .55 && Math.random() < dt * 26) drops.push([f.x - Math.cos(f.a) * f.s * .7, f.y - Math.sin(f.a) * f.s * .7, 3.6, -.32]);
  }
}
/** 물을 친 자리에서 퍼지는 물마루. 꽃잎은 물마루가 닿는 순간 바깥으로 밀려나며 빙글 돈다 */
let shoves = [], shoveAt = 0;
function shove(x, y, k) { const now = performance.now(); if (k < 1 && now - shoveAt < 220) return; shoveAt = now; shoves.push({ x, y, v: 30 * k ** 1.4, r: 0 }); if (shoves.length > 8) shoves.shift(); }
function pushFloats(dt) {
  for (const w of shoves) {
    const r0 = w.r; w.r += C * HZ * dt * (st.slow ? .3 : 1);
    for (const q of floats) { const dx = q.x - w.x, dy = q.y - w.y, d = Math.hypot(dx, dy) || 1; if (d < r0 || d >= w.r) continue; const v = w.v / (1 + d / 60); q.vx += dx / d * v; q.vy += dy / d * v; q.va += R(-1, 1) * v * .09; }
  }
  shoves = shoves.filter((w) => w.r < W + H);
}
/** 꽃잎은 잰 물결의 기울기를 따라 미끄러진다 */
function drift(dt) { pushFloats(dt); floats.forEach((q, i) => { const gx = probeBuf[i * 4 + 1] || 0, gy = probeBuf[i * 4 + 2] || 0, f = Math.exp(-1.5 * dt); q.vx = (q.vx - gx * 900 * dt) * f + R(-3, 3) * dt; q.vy = (q.vy - gy * 900 * dt) * f + R(-3, 3) * dt; q.va = (q.va + (gx - gy) * 26 * dt) * f; q.x += q.vx * dt; q.y += q.vy * dt; q.a += (q.va + .06) * dt; if (q.x < 6 || q.x > W - 6) q.vx *= -.6; if (q.y < 6 || q.y > H - 6) q.vy *= -.6; q.x = clamp(q.x, 6, W - 6); q.y = clamp(q.y, 6, H - 6); q.h = lerp(q.h, probeBuf[i * 4] || 0, .4); }); }
/** 튀어 오른 물방울. 떨어진 자리마다 작은 물결이 하나씩 더 인다 */
function splash(x, y, k, vx = 0, vy = 0) { const n = reduced() ? 2 : Math.round(4 + k * 9); for (let i = 0; i < n && beads.length < 90; i++) { const a = Math.PI * 2 * (i + Math.random()) / n, v = R(14, 40) * (.6 + k * .55); beads.push({ x, y, z: 2, vx: Math.cos(a) * v + vx, vy: Math.sin(a) * v + vy, vz: R(60, 130) * (.62 + k * .3), r: R(1.3, 2.7) * (.8 + k * .22) }); } }
let tinkAt = 0;
function fly(dt) { for (let i = foam.length - 1; i >= 0; i--) if ((foam[i].t += dt / (.45 + foam[i].k * .6)) >= 1) foam.splice(i, 1); for (let i = beads.length - 1; i >= 0; i--) { const b = beads[i]; b.vz -= 330 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; if (b.z > 0) continue; beads.splice(i, 1); if (b.x < 3 || b.y < 3 || b.x > W - 3 || b.y > H - 3) continue; drops.push([b.x, b.y, 3.6, -.24 * b.r]); if (audio.now - tinkAt > .045) { tinkAt = audio.now; const f = 900 + Math.random() * 1300; audio.tone({ freq: f, slideTo: f * 1.5, dur: .05, gain: .012 * b.r, pan: b.x / W * 2 - 1, send: .4 }); } } }
/** 꾹 눌렀다 놓을 때의 첨벙. k는 모은 힘 0~1 */
function plunge(x, y, k) {
  drops.push([x, y, 6 + k * 8, -(2.6 + k * 3.2)]); splash(x, y, 1.4 + k * 2); scare(x, y, 1.3 + k * 1.2); froth(x, y, 34 + k * 44, 1); froth(x, y, 18 + k * 24, .9); haptic(18 + k * 30);
  const pan = x / W * 2 - 1; audio.noise({ dur: .5 + k * .5, gain: .22 + k * .2, band: 'lowpass', freq: 2600, slideTo: 260, q: .4, pan, send: .35 }); audio.noise({ dur: .16, gain: .1 + k * .1, freq: 3600, q: .5, pan }); audio.tone({ freq: 190 - k * 60, slideTo: 62, dur: .28 + k * .2, gain: .2 + k * .12, pan, send: .2 });
  for (let i = 0; i < 6; i++) { const f = 380 + Math.random() * 700; audio.tone({ at: audio.now + .18 + i * .07 + Math.random() * .05, freq: f, slideTo: f * 1.8, dur: .07, gain: .03, pan: pan + R(-.4, .4), send: .5 }); }
}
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
    g2.fillStyle = 'rgba(6,40,56,.9)'; pt ? g2.fillRect(tank.x, s, tank.w, depth) : g2.fillRect(s, tank.y, depth, tank.h); g2.fillStyle = '#fdf6e0'; pt ? g2.fillRect(tank.x, s - 1.5, tank.w, 3) : g2.fillRect(s - 1.5, tank.y, 3, tank.h);
    const mxT = Math.max(...theory, 1e-9), B = across(); let mxE = 0, sum = 0, st2 = 0; for (let i = 30; i < B - 30; i++) { sum += engCurve[i] || 0; st2 += theory[i]; mxE = Math.max(mxE, engCurve[i] || 0); } const kE = sum > 1e-6 ? st2 / sum / mxT : 0;
    const at = (b, v) => { const q = (b + .5) / B, z = 5 + v * (depth - 30); return pt ? [tank.x + q * tank.w, s + z] : [s + z, tank.y + q * tank.h]; };
    const E = 27; // 가장자리 흡수대는 재지 않는다
    if (engCurve.length) { g2.beginPath(); g2.moveTo(...at(E, 0)); for (let i = E; i < B - E; i++) g2.lineTo(...at(i, Math.min(1.25, engCurve[i] * kE))); g2.lineTo(...at(B - E, 0)); const gr = pt ? g2.createLinearGradient(0, s, 0, s + depth) : g2.createLinearGradient(s, 0, s + depth, 0); gr.addColorStop(0, '#3fb9c9'); gr.addColorStop(1, '#d8fff4'); g2.fillStyle = gr; g2.fill(); }
    g2.beginPath(); for (let i = E; i < B - E; i++) g2[i > E ? 'lineTo' : 'moveTo'](...at(i, theory[i] / mxT)); g2.strokeStyle = '#ffc24a'; g2.lineWidth = 2.2; g2.stroke();
    g2.font = '600 13px "IBM Plex Sans KR", sans-serif'; g2.textBaseline = 'alphabetic'; g2.fillStyle = '#9df0ea'; g2.textAlign = 'left';
    if (pt) { g2.fillText('잰 세기', tank.x + 8, tank.y + tank.h - 8); g2.fillStyle = '#ffc24a'; g2.fillText('이론', tank.x + 60, tank.y + tank.h - 8); } else { g2.fillText('잰 세기', s + 10, tank.y + 20); g2.fillStyle = '#ffc24a'; g2.fillText('이론', s + 62, tank.y + 20); }
    g2.restore();
  }
  if (cork) { // 두 갈래 길의 차이를 물결 길이로 잰다
    const pts = st.scene === 'slit' ? slits.map((b) => P(wallAt + 2, b)) : src, [r1, r2] = pts.map((p) => Math.hypot(p.x - cork.x, p.y - cork.y)), dl = Math.abs(r1 - r2) / lambda(), cx = X(cork.x), cy = Y(cork.y);
    g2.setLineDash([5, 5]); g2.lineWidth = 1.6; g2.strokeStyle = 'rgba(255,255,255,.8)'; for (const p of pts) { g2.beginPath(); g2.moveTo(X(p.x), Y(p.y)); g2.lineTo(cx, cy); g2.stroke(); } g2.setLineDash([]);
    const z = clamp(corkH, -1.4, 1.4); g2.fillStyle = 'rgba(20,30,25,.28)'; g2.beginPath(); g2.ellipse(cx + 5 + z * 2, cy + 8 + z * 3, 13, 11, 0, 0, 7); g2.fill(); g2.fillStyle = '#b98952'; g2.beginPath(); g2.arc(cx, cy - z * 3, 12 + z * 2.4, 0, 7); g2.fill(); g2.fillStyle = '#d9ae78'; g2.beginPath(); g2.arc(cx - 1.5, cy - 2 - z * 3, 8.5 + z * 1.8, 0, 7); g2.fill();
    const f = dl % 1, o = f > .5 ? 1 - f : f, word = o < .13 ? '물결이 더해지는 자리' : o > .37 ? '물결이 지워지는 자리' : '그 사이', s1 = `길 차이 ${dl.toFixed(2)}파장`, wd = 154, bx = clamp(cx + 20, tank.x + 4, (port() ? tank.x + tank.w : X(screenAt)) - wd - 6), by = clamp(cy - 56, tank.y + 6, tank.y + tank.h - 60);
    g2.fillStyle = 'rgba(8,46,62,.92)'; g2.beginPath(); g2.roundRect(bx, by, wd, 46, 4); g2.fill(); g2.textAlign = 'left'; g2.fillStyle = '#f1efe2'; g2.font = '700 14px "IBM Plex Sans KR", sans-serif'; g2.fillText(s1, bx + 10, by + 19); g2.font = '400 13px "IBM Plex Sans KR", sans-serif'; g2.fillStyle = o < .13 ? '#f4cf6e' : o > .37 ? '#9fd0d6' : '#cfd8cf'; g2.fillText(word, bx + 10, by + 37);
  }
  afloat();
  for (const s of src) { if (s.line) { const p0 = port() ? [tank.x + 6, Y(s.y)] : [X(s.x), tank.y + 6], p1 = port() ? [tank.x + tank.w - 6, Y(s.y)] : [X(s.x), tank.y + tank.h - 6]; g2.lineCap = 'round'; g2.strokeStyle = 'rgba(20,30,25,.3)'; g2.lineWidth = 9; g2.beginPath(); g2.moveTo(p0[0] + 4, p0[1] + 6); g2.lineTo(p1[0] + 4, p1[1] + 6); g2.stroke(); const o = port() ? [0, bob] : [bob, 0]; g2.strokeStyle = '#8a641f'; g2.lineWidth = 9; g2.beginPath(); g2.moveTo(p0[0] + o[0], p0[1] + o[1]); g2.lineTo(p1[0] + o[0], p1[1] + o[1]); g2.stroke(); g2.strokeStyle = '#e6c269'; g2.lineWidth = 3; g2.stroke(); } else knob(X(s.x), Y(s.y), bob); }
}

function afloat() {
  const k = tank.w / W; for (const q of floats) { const x = X(q.x), y = Y(q.y), z = clamp(q.h, -1.5, 1.5), s = q.s * (1 + z * .1); g2.save(); g2.translate(x + 4 + z, y + 6 + z * 2); g2.rotate(q.a); g2.fillStyle = 'rgba(4,40,60,.3)'; petal(s, q.kind); g2.restore(); g2.save(); g2.translate(x, y - z * 2); g2.rotate(q.a); const g = g2.createLinearGradient(-s, 0, s, 0); if (q.kind) { g.addColorStop(0, '#fff'); g.addColorStop(1, '#ffe9c4'); } else { g.addColorStop(0, '#ff9dbb'); g.addColorStop(1, '#ffe3ec'); } g2.fillStyle = g; petal(s, q.kind); g2.strokeStyle = 'rgba(255,255,255,.6)'; g2.lineWidth = 1; g2.beginPath(); g2.moveTo(-s * .8, 0); g2.quadraticCurveTo(0, -s * .12, s * .55, 0); g2.stroke(); g2.restore(); }
  for (const f of foam) { const e = 1 - (1 - f.t) ** 2.4, x = X(f.x), y = Y(f.y), r = f.r * k * (.25 + .75 * e), n = Math.round(10 + f.r * .5); g2.strokeStyle = `rgba(240,255,252,${(1 - f.t) * .55 * f.k})`; g2.lineWidth = (1 - f.t) * f.r * k * .13 + .6; g2.beginPath(); g2.arc(x, y, r, 0, 7); g2.stroke(); g2.fillStyle = `rgba(248,255,252,${(1 - f.t) * .85 * f.k})`; g2.beginPath(); for (let i = 0; i < n; i++) { const a = f.a + i * 6.283 / n + Math.sin(i * 7.3) * .18, q = r * (1 + .13 * Math.sin(i * 4.7)), s = (1.2 + 2.2 * Math.abs(Math.sin(i * 2.9))) * (1 - f.t * .6) * (.6 + f.k * .6); g2.moveTo(x + Math.cos(a) * q + s, y + Math.sin(a) * q); g2.arc(x + Math.cos(a) * q, y + Math.sin(a) * q, s, 0, 7); } g2.fill(); }
  for (const b of beads) { const x = X(b.x), y = Y(b.y), h = b.z * k, r = b.r * k * .8 * (1 + b.z * .006); g2.fillStyle = 'rgba(4,40,60,.26)'; g2.beginPath(); g2.ellipse(x + h * .22, y + h * .3, r * 1.1, r * .8, 0, 0, 7); g2.fill(); g2.fillStyle = 'rgba(214,250,255,.92)'; g2.beginPath(); g2.arc(x, y - h * .75, r, 0, 7); g2.fill(); g2.fillStyle = 'rgba(40,150,185,.55)'; g2.beginPath(); g2.arc(x + r * .2, y - h * .75 + r * .25, r * .62, 0, 7); g2.fill(); g2.fillStyle = '#fff'; g2.beginPath(); g2.arc(x - r * .3, y - h * .75 - r * .35, r * .36, 0, 7); g2.fill(); }
  if (hand && !hand.t && st.tool === 'touch' && hand.pull > .12) { const x = X(hand.last.x), y = Y(hand.last.y), e = hand.pull; g2.strokeStyle = `rgba(255,255,255,${.35 + e * .55})`; g2.lineWidth = 2 + e * 3; g2.beginPath(); g2.arc(x, y, 74 - e * 34 + Math.sin(performance.now() / 60) * e * 2, -1.57, -1.57 + 6.283 * e); g2.stroke(); }
}
function petal(s, kind) { g2.beginPath(); g2.moveTo(-s, 0); g2.quadraticCurveTo(-s * .3, -s * (kind ? .8 : .72), s * .8, -s * .3); g2.quadraticCurveTo(s * .55, 0, s * .8, s * .3); g2.quadraticCurveTo(-s * .3, s * (kind ? .8 : .72), -s, 0); g2.fill(); }

/* ================= 반복 ================= */
let hum = null, clock = 0;
function render(dt) {
  if (dirty) uploadMed(); frame++;
  if (screenAt) { sh.draw(ENG, { uS: sim.a, uE: eng.a, uAt: screenAt - 2, uK: Math.min(.5, dt * (st.slow ? .25 : 1) / 1.1), uPort: port() ? 1 : 0 }, eng.b); eng.swap(); if (frame % 8 === 0 && step > 200) { gl.bindFramebuffer(gl.FRAMEBUFFER, eng.a.fb); gl.readPixels(0, 0, across(), 1, gl.RGBA, gl.FLOAT, engBuf); engCurve = Array.from({ length: across() }, (_, i) => engBuf[i * 4]); } }
  const pts = cork ? [cork] : floats; if (pts.length && frame % 2 === 0) {
    const at = new Float32Array(20); pts.forEach((q, i) => { at[i * 2] = q.x + .5; at[i * 2 + 1] = q.y + .5; }); probe ||= sh.target(10, 1, { f: true, filter: gl.NEAREST }); sh.draw(PROBE, { uS: sim.a, uN: [W, H], uAt: at }, probe); gl.bindFramebuffer(gl.FRAMEBUFFER, probe.fb); gl.readPixels(0, 0, 10, 1, gl.RGBA, gl.FLOAT, probeBuf); if (cork) { corkH = lerp(corkH, probeBuf[0], .6); corkA = Math.max(corkA * .985, Math.abs(probeBuf[0])); }
  }
  clock += dt * (st.slow ? .3 : 1); const pool = st.scene === 'rain', fa = new Float32Array(24), fb = new Float32Array(24); if (pool) { swim(dt); drift(dt); fish.forEach((f, i) => { fa.set([f.x, f.y, Math.cos(f.a), Math.sin(f.a)], i * 4); fb.set([f.s, f.ph, f.hue, f.amp], i * 4); }); } fly(dt);
  if (hand && !hand.t && st.tool === 'touch') { hand.pull = clamp((performance.now() - hand.since - 260) / 1100); if (hand.pull > 0 && frame % 5 === 0) drops.push([hand.last.x, hand.last.y, 7, -.05 - hand.pull * .16]); }
  const lam = src.length ? lambda() : 17; sh.draw(DRAW, { uS: sim.a, uM: medTex, uN: [W, H], uRes: [view.w, view.h], uTank: [tank.x, tank.y, tank.w, tank.h], uD: 13 * Math.pow(lam / 20, 1.35), uTime: clock, uPool: pool ? 1 : 0, uFa: fa, uFb: fb });
  overlay();
}
loop({ hz: HZ, maxFrame: .05, step(dt) { if (dirty) uploadMed(); if (st.slow && (frame + step) % 4 && (slowK = (slowK + 1) % 4)) return; if (st.scene === 'rain') { rainT -= dt; if (rainT < 0) { rainT = .35 + Math.random() * .8; const x = R(20, W - 20), y = R(20, H - 20), a = R(1.5, 2.8); plop(x, y, a); splash(x, y, .1); froth(x, y, 6, .35); } } advance(); }, render(_, dt) { render(dt); hummer(); washer(); } });
let slowK = 0;
const NOTE = [0, 2, 4, 7, 9, 12, 14, 16, 19]; // 방울 소리는 다섯 음 안에서 고른다
function plop(x, y, a = 1.6, r = 4.5) { drops.push([x, y, r, -a]); const f = 440 * 2 ** (NOTE[Math.random() * NOTE.length | 0] / 12) * R(.985, 1.015); audio.tone({ freq: f, slideTo: f * 1.8, dur: .075, gain: .034 * a, pan: x / W * 2 - 1, send: .45 }); }
/* 손으로 물을 가를 때의 물소리: 빠를수록 크고 높다 */
let wash = null, washV = 0;
function washer() { const c = audio.ctx; if (!c) return; if (!wash) { const n = c.sampleRate * 3, b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0); let l = 0; for (let i = 0; i < n; i++) { l = l * .86 + (Math.random() * 2 - 1) * .14; d[i] = l * 3 * (.55 + .45 * Math.sin(i / 1900) * Math.sin(i / 733)); } const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = b; s.loop = true; f.type = 'bandpass'; f.Q.value = .7; g.gain.value = 0; s.connect(f).connect(g).connect(audio.master); s.start(); wash = { f, g }; } washV *= .86; wash.g.gain.setTargetAtTime(Math.min(.34, washV * .0042), audio.now, .05); wash.f.frequency.setTargetAtTime(420 + Math.min(1500, washV * 9), audio.now, .06); }
function hummer() { // 떨개 모터의 낮은 울림
  if (!audio.ctx) return; const t = audio.now; if (!hum) { const o = audio.ctx.createOscillator(), g = audio.ctx.createGain(); o.type = 'triangle'; g.gain.value = 0; o.connect(g).connect(audio.master); o.start(); hum = { o, g }; } hum.o.frequency.setTargetAtTime(st.freq * 14, t, .05); hum.g.gain.setTargetAtTime(src.length ? .022 : 0, t, .15);
}

/* ================= 조작 ================= */
const ASK = {
  rain: '톡 치고, 문지르고, 꾹 눌렀다 놓아 보세요.', slit: '코르크를 끌어 물결이 지워지는 자리를 찾아보세요.', two: '놋쇠 떨개를 직접 끌어 보세요. 가까울수록 무늬가 넓어져요.',
  lens: '가운데 볼록한 곳은 물이 얕아 물결이 느려요. 그래서 한 점에 모여요.', dish: '초점에서 나온 둥근 물결이 벽에 부딪혀 곧게 펴져요. 떨개를 옮기면 흐트러져요.', doppler: ''
};
function dopplerText() { const v = st.speed, l = lambda() * CELL; return v < .02 ? '떨개가 멈춰 있어 앞뒤의 물결 간격이 같아요.' : v < .97 ? `앞쪽 물결 간격 ${(l * (1 - v)).toFixed(1)} cm, 뒤쪽 ${(l * (1 + v)).toFixed(1)} cm. 앞은 촘촘하고 뒤는 성겨요.` : v < 1.05 ? '떨개가 제 물결을 따라잡았어요. 앞에 물결이 겹겹이 쌓여요.' : `물결보다 빨라요. 뒤로 반각 ${(Math.asin(1 / v) * 57.3).toFixed(0)}° 쐐기 모양 충격파가 남아요.`; }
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
audio.bindMute($('#b-mute'));
let hand = null;
const cellAt = (e) => { const p = pointIn(top, e); return { x: (p.x - tank.x) / tank.w * W, y: (p.y - tank.y) / tank.h * H }; };
const thing = (c) => { const near = (q) => q && Math.hypot(q.x - c.x, q.y - c.y) < 26 / tank.w * W; if (near(cork)) return cork; return mover ? null : src.find((s) => !s.line && near(s)); };
function ink(c, d) {
  mc.lineCap = 'round'; mc.lineWidth = st.tool === 'wall' ? 4 : st.tool === 'shoal' ? 26 : 16; mc.globalCompositeOperation = st.tool === 'erase' ? 'source-over' : 'lighter'; mc.strokeStyle = { wall: '#f00', shoal: '#0f0', erase: '#000' }[st.tool]; mc.beginPath(); mc.moveTo(c.x, c.y); mc.lineTo(d.x + .01, d.y); mc.stroke(); mc.globalCompositeOperation = 'source-over'; dirty = true;
}
function drawAt(c, e) {
  if (st.tool !== 'touch') { ink(hand.last, c); hand.last = c; if (audio.now - (hand.snd || 0) > .06) { hand.snd = audio.now; audio.noise({ dur: .06, gain: .035, freq: R(1500, 2600), q: 1.5 }); } return; }
  const dx = c.x - hand.last.x, dy = c.y - hand.last.y, d = Math.hypot(dx, dy); if (d < 4) return; const now = performance.now(), v = d / Math.max(8, now - hand.at) * 1000; hand.at = now; hand.since = now; hand.pull = 0; washV = Math.max(washV, Math.min(150, v * .5));
  const n = Math.min(5, Math.ceil(d / 7)), k = clamp(v / 420, .25, 1); for (let i = 1; i <= n; i++) drops.push([hand.last.x + dx * i / n, hand.last.y + dy * i / n, 5, -(1.1 + k * 1.3)]);
  if (now - (hand.spl || 0) > 70 && v > 90) { hand.spl = now; froth(c.x, c.y, 11 + k * 9, .7); splash(c.x, c.y, k * .5 - .1, dx / d * v * .16, dy / d * v * .16); scare(c.x, c.y, .55); if (Math.random() < .55) plop(c.x, c.y, .35 + k * .5); }
  for (const q of floats) { const m = Math.hypot(q.x - c.x, q.y - c.y); if (m < 24) { q.vx += dx * 3 * (1 - m / 24); q.vy += dy * 3 * (1 - m / 24); q.va += R(-2, 2); } } hand.last = c;
}
/* 코르크가 더해지는 자리나 지워지는 자리에 들어서면 소리로 알린다 */
let spot = '';
function corkSay() { const pts = st.scene === 'slit' ? slits.map((b) => P(wallAt + 2, b)) : src, [r1, r2] = pts.map((p) => Math.hypot(p.x - cork.x, p.y - cork.y)), f = Math.abs(r1 - r2) / lambda() % 1, o = f > .5 ? 1 - f : f, n = o < .09 ? 'up' : o > .41 ? 'off' : ''; if (n && n !== spot) { if (n === 'up') { [660, 990].forEach((q, i) => audio.tone({ freq: q, type: 'triangle', at: audio.now + i * .07, dur: .4, gain: .08, send: .4 })); haptic(10); } else { audio.tone({ freq: 220, slideTo: 165, type: 'triangle', dur: .3, gain: .1, cutoff: 700 }); haptic(6); } } if (n) spot = n; }
top.addEventListener('pointerdown', (e) => {
  audio.ensure(); const c = cellAt(e); if (c.x < 0 || c.y < 0 || c.x > W || c.y > H) return; top.setPointerCapture(e.pointerId); const t = st.tool === 'touch' && thing(c), now = performance.now(); hand = { t, last: c, at: now, since: now, pull: 0 }; if (t) { audio.tone({ freq: 300, slideTo: 420, type: 'triangle', dur: .06, gain: .08 }); return; }
  if (st.tool === 'touch') { plop(c.x, c.y, 3.4, 5.5); splash(c.x, c.y, .55); froth(c.x, c.y, 15, .7); scare(c.x, c.y); const lo = R(250, 330); audio.tone({ freq: lo, slideTo: lo * 2.1, dur: .13, gain: .16, attack: .006, pan: c.x / W * 2 - 1, send: .35 }); audio.noise({ dur: .22, gain: .13, freq: R(1300, 2200), q: .7, pan: c.x / W * 2 - 1, send: .2 }); haptic(6); } else { ink(c, c); audio.noise({ dur: .05, gain: .05, freq: 2200 }); }
});
top.addEventListener('pointermove', (e) => { const c = cellAt(e); if (!hand) { top.classList.toggle('is-grab', st.tool === 'touch' && !!thing(c)); return; } if (hand.t) { hand.t.x = clamp(c.x, 14, W - 14); hand.t.y = clamp(c.y, 14, H - 14); if (hand.t === cork) { const lim = screenAt - 14; port() ? cork.y = Math.min(cork.y, lim) : cork.x = Math.min(cork.x, lim); corkSay(); } else { computeTheory(); if (src.length === 2) { st.gap = clamp(Math.hypot(src[0].x - src[1].x, src[0].y - src[1].y) * CELL, 1.5, 9); paintUI(); } } return; } drawAt(c); });
const lift = (e) => { if (hand && !hand.t && hand.pull > .12 && e.type === 'pointerup' && st.tool === 'touch') plunge(hand.last.x, hand.last.y, hand.pull); hand = null; }; top.addEventListener('pointerup', lift); top.addEventListener('pointercancel', lift);
top.addEventListener('keydown', (e) => { const d = { ArrowLeft: [-4, 0], ArrowRight: [4, 0], ArrowUp: [0, -4], ArrowDown: [0, 4] }[e.key]; const t = cork || src.find((s) => !s.line); if (d && t) { e.preventDefault(); t.x = clamp(t.x + d[0], 14, W - 14); t.y = clamp(t.y + d[1], 14, H - 14); if (t === cork) { audio.ensure(); corkSay(); } computeTheory(); } else if (e.key === ' ') { e.preventDefault(); audio.ensure(); const x = W * R(.3, .7), y = H * R(.3, .7); plop(x, y, 3, 6); splash(x, y, .6); scare(x, y); } });
const view = fitCanvas(cv, { maxDpr: 2, onResize(w, h) {
  const phone = w <= 720, panel = $('.panel').getBoundingClientRect(); tank = (w >= 600 && w <= 1000 && h <= 500) ? { x: 14, y: 52, w: w - 28 - 254, h: h - 52 - 74 } : phone ? { x: 7, y: 98, w: w - 14, h: panel.top - 107 } : { x: 32, y: 74, w: w - 64, h: panel.top - 74 - 22 }; tank.h = Math.max(160, tank.h);
  const cell = phone ? 1.62 : Math.sqrt(tank.w * tank.h / 205000); const nw = Math.round(tank.w / cell), nh = Math.round(tank.h / cell);
  if (nw === W && nh === H) return; W = nw; H = nh; sim?.free(); eng?.free(); sim = pair(W, H, f32 ? mk32 : target); eng = pair(Math.max(W, H), 1, target); engBuf = new Float32Array(Math.max(W, H) * 4); med.width = W; med.height = H; if (medTex) gl.deleteTexture(medTex); medTex = null; reset(true);
} });
window.__lab = { st, reset, plunge: (k) => plunge(W / 2, H / 2, k), get fish() { return fish; }, get floats() { return floats; }, get beads() { return beads.length; }, match, get state() { return { W, H, step, tank, corkA, corkH, curve: engCurve.length, cork, src }; }, peak() { const b = new Float32Array(W * H * 4); gl.bindFramebuffer(gl.FRAMEBUFFER, sim.a.fb); gl.readPixels(0, 0, W, H, gl.RGBA, gl.FLOAT, b); let m = 0; for (let i = 0; i < b.length; i += 4) m = Math.max(m, Math.abs(b[i])); return m; } };
