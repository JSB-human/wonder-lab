import { $, clamp, lerp, damp, fitCanvas, pointIn, audio, loop, haptic, reduced } from '../lib/kit.js';

/* ---------- 격자 볼츠만 (D2Q9, 두 완화 시간 TRT) ----------
 * 밀도 1에서 벗어난 양만 저장해 적은 자릿수로도 정확하다. 벽은 반칸 되튐, 왼쪽·위·아래는 고른 바람, 오른쪽은 흘려 보낸다.
 * 레이놀즈 수 Re = U·D/ν. 격자 속도 U=0.1, 물체 높이 D칸으로 점성 ν를 정한다. */
const U = 0.1, cv = $('#flow'), G = { nx: 0, ny: 0, D: 30, cell: 2, cx: 0, cy: 0 }; let gl = null, f32 = true;
const S = { re: 150, angle: 0, shape: 0, edited: false, erase: false, view: 0, step: 0, t: 0, game: null, warm: 0, cd: 0, cl: 0, st: 0, amp: 0, ext: 30, hum: true };
const HEAD = '#version 300 es\nprecision highp float;precision highp int;precision highp sampler2D;\n', VERT = '#version 300 es\nvoid main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0,1);}';
const LAT = `const ivec2 C[9]=ivec2[9](ivec2(0,0),ivec2(1,0),ivec2(0,1),ivec2(-1,0),ivec2(0,-1),ivec2(1,1),ivec2(-1,1),ivec2(-1,-1),ivec2(1,-1));const int O[9]=int[9](0,3,4,1,2,7,8,5,6);const float W[9]=float[9](4./9.,1./9.,1./9.,1./9.,1./9.,1./36.,1./36.,1./36.,1./36.);
uniform sampler2D A,B,K,M; float g(int i,ivec2 p){return i<4?texelFetch(A,p,0)[i]:i<8?texelFetch(B,p,0)[i-4]:texelFetch(K,p,0).r;} bool sol(ivec2 p){return texelFetch(M,p,0).r>.5;}
float eq(int i,float r,vec2 u){float c=dot(vec2(C[i]),u);return W[i]*(r+3.*c+4.5*c*c-1.5*dot(u,u));}`;
const FS = {
  step: `${LAT}uniform float uTau,uU,uKick;uniform ivec2 N;uniform vec4 uPush;uniform vec2 uPos;layout(location=0)out vec4 a;layout(location=1)out vec4 b;layout(location=2)out vec4 c;
void main(){ivec2 p=ivec2(gl_FragCoord.xy);float h[9];
 if(sol(p)){a=b=c=vec4(0);return;}
 if(p.x==0||p.y==0||p.y==N.y-1){vec2 u=vec2(uU,uKick*uU);for(int i=0;i<9;i++)h[i]=eq(i,0.,u);a=vec4(h[0],h[1],h[2],h[3]);b=vec4(h[4],h[5],h[6],h[7]);c=vec4(h[8],0.,u);return;}
 if(p.x==N.x-1){ivec2 q=p-ivec2(1,0);vec4 k=texelFetch(K,q,0);for(int i=0;i<9;i++)h[i]=g(i,q)-W[i]*k.g;a=vec4(h[0],h[1],h[2],h[3]);b=vec4(h[4],h[5],h[6],h[7]);c=vec4(h[8],0.,k.ba);return;}
 float r=0.;vec2 u=vec2(0);for(int i=0;i<9;i++){ivec2 q=p-C[i];h[i]=sol(q)?g(O[i],p):g(i,q);r+=h[i];u+=h[i]*vec2(C[i]);}
 float wp=1./uTau,wm=1./(.5+.25/(uTau-.5));float n[9];for(int i=0;i<9;i++){int j=O[i];float ei=eq(i,r,u),ej=eq(j,r,u),sp=.5*(h[i]+h[j]-ei-ej),sm=.5*(h[i]-h[j]-ei+ej);n[i]=h[i]-wp*sp-wm*sm;}
 if(uPush.z>0.){vec2 e=(vec2(p)-uPos)/uPush.z;vec2 F=uPush.xy*exp(-dot(e,e));if(dot(u,u)<.05)for(int i=1;i<9;i++)n[i]+=3.*W[i]*dot(vec2(C[i]),F);}
 a=vec4(n[0],n[1],n[2],n[3]);b=vec4(n[4],n[5],n[6],n[7]);c=vec4(n[8],r,u);}`,
  // 물체에 닿은 칸마다 되튐으로 주고받는 운동량
  force: `${LAT}out vec4 o;uniform ivec2 N;void main(){ivec2 p=ivec2(gl_FragCoord.xy);o=vec4(0);if(sol(p)||p.x<1||p.y<1||p.x>N.x-2||p.y>N.y-2)return;vec2 F=vec2(0);for(int i=1;i<9;i++)if(sol(p+C[i]))F+=2.*(g(i,p)+W[i])*vec2(C[i]);o=vec4(F,0,1);}`,
  sum: `out vec4 o;uniform sampler2D A;uniform ivec2 N;void main(){ivec2 p=ivec2(gl_FragCoord.xy)*4;vec4 s=vec4(0);for(int j=0;j<4;j++)for(int i=0;i<4;i++){ivec2 q=p+ivec2(i,j);if(q.x<N.x&&q.y<N.y)s+=texelFetch(A,q,0);}o=s;}`,
  // 나뭇잎이 탈 바람: 속도를 성긴 격자로 옮겨 읽는다
  wind: `out vec4 o;uniform sampler2D K;uniform vec2 R;void main(){o=vec4(texture(K,gl_FragCoord.xy/R).ba,0,1);}`,
  // 연기: 속도를 따라 거꾸로 찾아가 옮긴다 (Catmull-Rom 보간)
  dye: `out vec4 o;uniform sampler2D A,K,M;uniform vec2 R;uniform float uH,uGap,uT;
vec4 cr(vec2 uv){vec2 s=uv*R,t=floor(s-.5)+.5,f=s-t,w0=f*(-.5+f*(1.-.5*f)),w1=1.+f*f*(-2.5+1.5*f),w2=f*(.5+f*(2.-1.5*f)),w3=f*f*(-.5+.5*f),w=w1+w2,q=t+w2/w;vec2 a=(t-1.)/R,b=(t+2.)/R,c=q/R;return (texture(A,vec2(c.x,a.y))*w0.y+texture(A,vec2(c.x,b.y))*w3.y)*w.x+(texture(A,vec2(a.x,c.y))*w0.x+texture(A,c)*w.x+texture(A,vec2(b.x,c.y))*w3.x)*w.y;}
void main(){vec2 uv=gl_FragCoord.xy/R,sz=vec2(textureSize(K,0));vec2 u=texture(K,uv).ba;vec2 v=texture(K,uv-u*uH*.5/sz).ba;vec2 b=uv-v*uH/sz;float d=clamp(cr(b).r,0.,1.);if(texture(M,uv).r>.5)d=0.;float x=uv.x*sz.x,y=uv.y*sz.y;if(x<2.5)d=smoothstep(uGap*.17,uGap*.1,abs(mod(y,uGap)-uGap*.5));o=vec4(d,0,0,1);}`,
  show: `out vec4 o;uniform sampler2D A,K,M;uniform vec2 R;uniform float uD,uView,uU,uBand;uniform vec4 uMark;
float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float dots(vec2 p,float a,float v,float s){float c=cos(a),d=sin(a);vec2 q=mat2(c,-d,d,c)*p/s;q=fract(q)-.5;return smoothstep(.09,-.09,length(q)-sqrt(clamp(v,0.,1.))*.72);}
void main(){vec2 uv=gl_FragCoord.xy/R,sz=vec2(textureSize(K,0)),e=1./sz;
 vec2 l=texture(K,uv-vec2(e.x,0)).ba,r=texture(K,uv+vec2(e.x,0)).ba,d=texture(K,uv-vec2(0,e.y)).ba,t=texture(K,uv+vec2(0,e.y)).ba;float w=(r.y-l.y-t.x+d.x)*.5*uD/uU;float m=texture(M,uv).r;
 float v=uView<.5?w*.34:(texture(K,uv).g-.25*(texture(K,vec2(.02,.1)).g+texture(K,vec2(.02,.9)).g+texture(K,vec2(.5,.04)).g+texture(K,vec2(.5,.96)).g))/(uU*uU)*1.15; float s=max(3.4,R.y/150.); vec2 fc=gl_FragCoord.xy;
 float red=clamp(-v,0.,1.),blu=clamp(v,0.,1.); if(uView>.5){float x=red;red=blu;blu=x;}
 float hr=mix(dots(fc,.26,red,s),red,.55),hb=mix(dots(fc,1.31,blu,s),blu,.55);
 vec3 c=vec3(.945,.929,.882)*(1.-.035*h(fc)); c*=mix(vec3(1),vec3(.93,.30,.17),hr*.93); c*=mix(vec3(1),vec3(.17,.33,.74),hb*.93);
 float k=texture(A,uv).r; c=mix(c,vec3(.10,.15,.36),smoothstep(.1,.75,k)*(uView<.5?.62:.4));
 if(uBand>.5){vec2 g=abs(uv*sz-uMark.xy);float in1=step(g.x,uMark.z)*step(g.y,uMark.w);float ed=1.-smoothstep(0.,1.2,min(abs(g.x-uMark.z)+step(uMark.w,g.y)*99.,abs(g.y-uMark.w)+step(uMark.z,g.x)*99.));c=mix(c,vec3(.10,.15,.36),ed*step(.5,fract((fc.x+fc.y)/12.))*.9);}
 float body=smoothstep(.42,.58,m);c=mix(c,vec3(.106,.165,.388)*(1.+.12*(h(fc)-.5)),body); o=vec4(c,1);}`
};
let P = {}, vao, Q = null, mask = document.createElement('canvas'), mx = mask.getContext('2d', { willReadFrequently: true }), maskTex;
function init() {
  gl = cv.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' }); if (!gl) return false; if (!gl.getExtension('EXT_color_buffer_float')) { if (!gl.getExtension('EXT_color_buffer_half_float')) return false; f32 = false; } if (!gl.getExtension('OES_texture_float_linear')) S.nolin = true; if (S.nolin) f32 = false;
  vao = gl.createVertexArray(); const sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(x)); return x; };
  for (const k in FS) { const p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, VERT)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, HEAD + FS[k])); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p)); const u = {}; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const a = gl.getActiveUniform(p, i); u[a.name] = [gl.getUniformLocation(p, a.name), a.type]; } P[k] = { p, u }; } return true;
}
const tex = (w, h, lin, full) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); const big = full && f32; gl.texStorage2D(gl.TEXTURE_2D, 1, big ? gl.RGBA32F : gl.RGBA16F, w, h); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, lin ? gl.LINEAR : gl.NEAREST], [gl.TEXTURE_MAG_FILTER, lin ? gl.LINEAR : gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); return t; };
const fbo = (ts, w, h) => { const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); ts.forEach((t, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t, 0)); gl.drawBuffers(ts.map((_, i) => gl.COLOR_ATTACHMENT0 + i)); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); return { f, ts, w, h }; };
function draw(k, un, out) { const { p, u } = P[k]; gl.useProgram(p); gl.bindVertexArray(vao); let n = 0; for (const name in un) { const l = u[name]; if (!l) continue; const v = un[name]; if (l[1] === gl.SAMPLER_2D) { gl.activeTexture(gl.TEXTURE0 + n); gl.bindTexture(gl.TEXTURE_2D, v); gl.uniform1i(l[0], n++); } else if (l[1] === gl.FLOAT) gl.uniform1f(l[0], v); else if (l[1] === gl.FLOAT_VEC2) gl.uniform2fv(l[0], v); else if (l[1] === gl.FLOAT_VEC4) gl.uniform4fv(l[0], v); else if (l[1] === gl.INT_VEC2) gl.uniform2iv(l[0], v); } gl.bindFramebuffer(gl.FRAMEBUFFER, out ? out.f : null); gl.viewport(0, 0, out ? out.w : cv.width, out ? out.h : cv.height); gl.drawArrays(gl.TRIANGLES, 0, 3); }
function build(w, h) {
  if (!gl) return; if (Q) { for (const x of Q.all) { x.ts.forEach((t) => gl.deleteTexture(t)); gl.deleteFramebuffer(x.f); } gl.deleteTexture(maskTex); }
  const small = w < 700; G.cell = Math.min(small ? Math.max(1.25, w / 300) : Math.max(2, w / 660), Math.max(0.6, h / 236)); /* 세로 칸이 모자라면 물체가 작아져 계산이 터진다 */ G.nx = Math.round(w / G.cell); G.ny = Math.max(90, Math.round(h / G.cell)); G.D = Math.round(clamp(G.ny * 0.125, 22, 34)); G.cx = Math.round(G.nx * (small ? 0.27 : 0.24)); G.cy = Math.round(G.ny / 2) + 0.5;
  const set = () => fbo([tex(G.nx, G.ny, false, true), tex(G.nx, G.ny, false, true), tex(G.nx, G.ny, true, true)], G.nx, G.ny), a = set(), b = set(), dw = Math.min(1400, G.nx * 2), dh = Math.round(dw * G.ny / G.nx), d = [0, 1].map(() => fbo([tex(dw, dh, true)], dw, dh)), red = []; let rw = G.nx, rh = G.ny; red.push(fbo([tex(rw, rh, false, true)], rw, rh)); while (rw > 1 || rh > 1) { rw = Math.ceil(rw / 4); rh = Math.ceil(rh / 4); red.push(fbo([tex(rw, rh, false, true)], rw, rh)); } const v = fbo([tex(VN, VN, false, true)], VN, VN);
  Q = { a, b, d, red, v, all: [a, b, ...d, ...red, v] }; leaves = []; gust = null; mask.width = G.nx; mask.height = G.ny; maskTex = gl.createTexture(); S.step = 0; S.warm = 11000; burst = 150; hist = []; place();
}

/* ---------- 물체 ---------- */
const naca = (t) => { const p = []; for (let i = 0; i <= 40; i++) { const x = i / 40; p.push([x, 5 * t * (0.2969 * Math.sqrt(x) - 0.126 * x - 0.3516 * x * x + 0.2843 * x ** 3 - 0.1036 * x ** 4)]); } return [...p, ...p.slice().reverse().map(([x, y]) => [x, -y])]; };
const SHAPES = [['원기둥', (c, D) => c.arc(0, 0, D / 2, 0, 7)], ['네모', (c, D) => c.rect(-D / 2, -D / 2, D, D)], ['날개', (c, D) => naca(0.14).forEach(([x, y]) => c.lineTo((x - 0.35) * D * 3, -y * D * 3))], ['반달', (c, D) => { c.arc(0, 0, D / 2, Math.PI / 2, Math.PI * 1.5); c.arc(D * 0.12, 0, D * 0.42, Math.PI * 1.42, Math.PI * 0.58, true); }], ['나란히 둘', (c, D) => { c.arc(0, -D * 0.95, D * 0.4, 0, 7); c.closePath(); c.moveTo(D * 0.4, D * 0.95); c.arc(0, D * 0.95, D * 0.4, 0, 7); }], ['빈 바람', () => {}]];
function place() { mx.fillStyle = '#000'; mx.fillRect(0, 0, G.nx, G.ny); mx.fillStyle = '#fff'; if (S.game) { mx.fillRect(Math.round(G.cx) - 1, Math.round(G.cy - G.D / 2), 3, G.D); } else { mx.save(); mx.translate(G.cx, G.cy); mx.rotate(S.angle * Math.PI / 180); mx.beginPath(); SHAPES[S.shape][1](mx, G.D); mx.fill(); mx.restore(); } S.edited = false; upload(); }
function upload() {
  const im = mx.getImageData(0, 0, G.nx, G.ny).data, out = new Uint8Array(G.nx * G.ny), n = G.nx; let lo = 1e9, hi = -1; for (let j = 0; j < G.ny; j++) for (let i = 0; i < n; i++) { const on = im[(j * n + i) * 4] > 127 && i > 6 && i < n - 6 && j > 5 && j < G.ny - 6; if (on) { out[(G.ny - 1 - j) * n + i] = 255; lo = Math.min(lo, j); hi = Math.max(hi, j); } } S.ext = hi < 0 ? 0 : hi - lo + 1; S.cells = out.reduce((s, v) => s + (v ? 1 : 0), 0); S.solid = out;
  gl.bindTexture(gl.TEXTURE_2D, maskTex); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, n, G.ny, 0, gl.RED, gl.UNSIGNED_BYTE, out); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); hist = []; S.st = 0; S.settle = S.step + 1500;
}
/* ---------- 한 프레임 계산 ---------- */
const VN = 56, wind = new Float32Array(VN * VN * 4); let hist = [], burst = 150, gust = null, leaves = [];
/** 손이 바람을 민다. 칸 좌표(위가 0), f는 한 단계에 보태는 속도 */
const push = (x, y, fx, fy, r, n) => { gust = { x, y: G.ny - y, fx, fy: -fy, r, n }; S.settle = Math.max(S.settle, S.step + 1500); };
function advance(n) { const tau = 3 * U * G.D / S.re + 0.5; for (let i = 0; i < n; i++) { const kick = S.step < 1400 ? 0.22 * Math.sin(S.step / 1400 * Math.PI * 2) : 0; draw('step', { A: Q.a.ts[0], B: Q.a.ts[1], K: Q.a.ts[2], M: maskTex, uTau: tau, uU: U * clamp(S.step / 300, 0.05, 1), uKick: kick, N: [G.nx, G.ny], uPush: gust ? [gust.fx, gust.fy, gust.r, 0] : [0, 0, 0, 0], uPos: gust ? [gust.x, gust.y] : [0, 0] }, Q.b); if (gust && --gust.n <= 0) gust = null; [Q.a, Q.b] = [Q.b, Q.a]; S.step++; } }
const smoke = (n) => { draw('dye', { A: Q.d[0].ts[0], K: Q.a.ts[2], M: maskTex, R: [Q.d[0].w, Q.d[0].h], uH: n, uGap: Math.max(9, G.D * 0.42), uT: 0 }, Q.d[1]); Q.d.reverse(); };
const px = new Float32Array(4);
/* 계산이 터지면 잔잔한 공기에서 다시 시작 */
function calm() { for (const q of [Q.a, Q.b, ...Q.d]) { gl.bindFramebuffer(gl.FRAMEBUFFER, q.f); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); } S.step = 0; S.warm = 11000; burst = 150; hist = []; S.now = null; S.st = 0; S.settle = 1500; }
function measure() {
  draw('force', { A: Q.a.ts[0], B: Q.a.ts[1], K: Q.a.ts[2], M: maskTex, N: [G.nx, G.ny] }, Q.red[0]); for (let i = 1; i < Q.red.length; i++) draw('sum', { A: Q.red[i - 1].ts[0], N: [Q.red[i - 1].w, Q.red[i - 1].h] }, Q.red[i]);
  gl.bindFramebuffer(gl.FRAMEBUFFER, Q.red.at(-1).f); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.FLOAT, px); if (!S.ext) return null; const k = 2 / (U * U * S.ext); if (!Number.isFinite(px[0] + px[1])) { calm(); return null; } return [px[0] * k, px[1] * k];
}
function track(c) {
  hist.push([S.step, c[0], c[1]]); while (hist.length && S.step - hist[0][0] > 9000) hist.shift(); const w = hist.filter((h) => S.step - h[0] < 6000), n = w.length; if (n < 8) return; const m = w.reduce((s, h) => s + h[2], 0) / n, md = w.reduce((s, h) => s + h[1], 0) / n; S.cd = md; S.cl = m; S.amp = Math.sqrt(w.reduce((s, h) => s + (h[2] - m) ** 2, 0) / n) * 1.414;
  const up = []; let armed = false; for (let i = 1; i < n; i++) { const a = w[i - 1][2] - m, b = w[i][2] - m; if (b < -S.amp * 0.3) armed = true; if (armed && a <= 0 && b > 0) { up.push(w[i - 1][0] + (w[i][0] - w[i - 1][0]) * -a / (b - a)); armed = false; } } const gaps = up.slice(1).map((v, i) => v - up[i]); const T = gaps.length ? (up.at(-1) - up[0]) / gaps.length : 0, reg = gaps.length > 1 && gaps.every((g) => Math.abs(g / T - 1) < 0.22); S.st = S.amp > 0.02 && reg ? S.ext / (U * T) : 0;
}

/* ---------- 손: 물체를 잡아 흔들고, 빈 곳에는 새로 그린다 ---------- */
let pen = null, held = null, dirty = false; const at = (e) => { const p = pointIn(cv, e); return [p.x / cv.clientWidth * G.nx, p.y / cv.clientHeight * G.ny]; }, solid = (x, y) => { x = Math.round(x); y = Math.round(y); return x >= 0 && y >= 0 && x < G.nx && y < G.ny && S.solid?.[(G.ny - 1 - y) * G.nx + x] > 0; };
const sheet = () => { const c = document.createElement('canvas'); c.width = G.nx; c.height = G.ny; return c; };
function stroke(a, b, r = clamp(G.D * 0.13, 3, 5)) { const s = S.game; mx.save(); if (s) { mx.beginPath(); mx.rect(G.cx - G.D * 3, G.cy - G.D / 2, G.D * 6, G.D); mx.clip(); } mx.strokeStyle = S.erase ? '#000' : '#fff'; mx.lineWidth = r * 2; mx.lineCap = 'round'; mx.beginPath(); mx.moveTo(a[0], a[1]); mx.lineTo(b[0] + 0.01, b[1]); mx.stroke(); mx.restore(); if (s) { mx.fillStyle = '#fff'; mx.fillRect(Math.round(G.cx) - 1, Math.round(G.cy - G.D / 2), 3, G.D); s.run = null; } S.edited = true; dirty = true; }
/** 누른 자리에 이어진 덩어리 하나를 집는다. 손가락이 굵으니 가까운 것도 잡힌다 */
function grab(x, y) {
  let hit = null; for (let r = 0; r <= 11 && !hit; r += 2) for (let a = 0; a < 12; a++) { const X = x + Math.cos(a * 0.524) * r, Y = y + Math.sin(a * 0.524) * r; if (solid(X, Y)) { hit = [Math.round(X), Math.round(Y)]; break; } } if (!hit) return null;
  const n = G.nx, m = G.ny, im = mx.getImageData(0, 0, n, m), on = (i) => im.data[i * 4] > 90, seen = new Uint8Array(n * m), st = [hit[1] * n + hit[0]]; seen[st[0]] = 1; let sx = 0, sy = 0, k = 0; while (st.length) { const i = st.pop(), px = i % n, py = i / n | 0; sx += px; sy += py; k++; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const a = px + dx, b = py + dy, q = b * n + a; if (a < 0 || b < 0 || a >= n || b >= m || seen[q] || !on(q)) continue; seen[q] = 1; st.push(q); } }
  const piece = sheet(), rest = sheet(), A = new ImageData(n, m), B = new ImageData(n, m); for (let i = 0; i < n * m; i++) { const v = im.data[i * 4], t = seen[i] ? A : B; if (v) { t.data[i * 4] = t.data[i * 4 + 1] = t.data[i * 4 + 2] = v; } A.data[i * 4 + 3] = seen[i] ? v : 0; B.data[i * 4 + 3] = 255; } piece.getContext('2d').putImageData(A, 0, 0); rest.getContext('2d').putImageData(B, 0, 0); return { piece, rest, cx: sx / k, cy: sy / k, size: Math.sqrt(k), fx: x, fy: y, tx: 0, ty: 0, ox: 0, oy: 0, moved: false };
}
function carry(dt) { // 집은 물체는 손을 따라 매끄럽게 움직이고, 지나간 자리의 바람을 함께 민다
  const h = held; if (!h) return; const lim = 150 * dt, k = 1 - Math.exp(-22 * dt), dx = clamp((h.tx - h.ox) * k, -lim, lim), dy = clamp((h.ty - h.oy) * k, -lim, lim), v = Math.hypot(dx, dy); if (v < 0.02) return; h.ox += dx; h.oy += dy; mx.globalCompositeOperation = 'source-over'; mx.drawImage(h.rest, 0, 0); mx.drawImage(h.piece, h.ox, h.oy); S.edited = true; dirty = true;
  const q = 0.0011 / Math.max(dt, 0.008) / 60; push(h.cx + h.ox + dx * 2, h.cy + h.oy + dy * 2, clamp(dx * q, -0.004, 0.004), clamp(dy * q, -0.004, 0.004), h.size * 0.62, 14); if (v > 0.5 && every('swing', 110)) { const p = clamp(v / 2.4); whoosh(dy < 0 ? 1 : -1, 0.5 + p, (h.cx + h.ox) / G.nx); scatter(h.cx + h.ox - dx * 3, h.cy + h.oy - dy * 3, 2, dx * 40, dy * 40); }
}
cv.addEventListener('pointerdown', (e) => {
  if (!gl) return; audio.ensure(); breathe(); try { cv.setPointerCapture(e.pointerId); } catch { /* 끝난 포인터 */ } const p = at(e), pan = p[0] / G.nx * 1.4 - 0.7; haptic(6); if (!S.game && !S.erase) { held = grab(...p); if (held) { knock(pan, held.size); scatter(...p, 5); push(p[0], p[1], 0.0014, 0, held.size * 0.5, 30); return; } }
  pen = p; stroke(pen, pen, S.game || S.erase ? undefined : clamp(G.D * 0.24, 6, 9)); if (S.erase || S.game) { audio.noise({ dur: 0.06, gain: 0.06, freq: S.erase ? 900 : 1800, pan }); return; } plop(pan, p[1] / G.ny); scatter(p[0] + 4, p[1], 11); push(p[0] + 12, p[1], 0.0024, 0, 11, 44); blot(p[0], p[1]);
});
cv.addEventListener('pointermove', (e) => {
  if (held) { const p = at(e); held.tx = p[0] - held.fx; held.ty = p[1] - held.fy; if (Math.hypot(held.tx, held.ty) > 3) held.moved = true; return; } if (!pen) return; const from = pen; for (const q of e.getCoalescedEvents?.() || [e]) { const p = at(q); stroke(pen, p); pen = p; } const dx = pen[0] - from[0], dy = pen[1] - from[1], v = Math.hypot(dx, dy); if (v < 0.5) return; if (!S.erase) { if (!S.game) { push(pen[0], pen[1], clamp(dx * 0.0007, -0.004, 0.004), clamp(dy * 0.0007, -0.004, 0.004), 10, 16); if (every('leaf', 70)) scatter(pen[0], pen[1], 2, dx * 6, dy * 6); } } if (every('draw', 55)) audio.noise({ dur: 0.07, gain: 0.045 + clamp(v / 20) * 0.05, freq: (S.erase ? 900 : 1500 + (1 - pen[1] / G.ny) * 1500) * (0.9 + Math.random() * 0.2), q: 1.4, pan: pen[0] / G.nx * 1.4 - 0.7 });
});
for (const t of ['pointerup', 'pointercancel']) cv.addEventListener(t, () => { if (held) { const h = held; held = null; if (h.moved) { const X = h.cx + h.ox, Y = h.cy + h.oy; if (X < 10 || Y < 9 || X > G.nx - 9 || Y > G.ny - 9) { mx.drawImage(h.rest, 0, 0); dirty = true; plop(0, 0.9); msg('물체를 밖으로 내보냈어요. 빈 곳을 누르면 새로 생겨요.'); } } paint(true); return; } if (pen) { pen = null; if (S.game && !S.erase) msg('바람이 다시 자리 잡으면 재어 볼게요. 더 다듬어도 돼요.'); paint(true); } });
cv.addEventListener('keydown', (e) => { const d = { ArrowLeft: -3, ArrowRight: 3 }[e.key]; if (d && !S.game) { e.preventDefault(); setAngle(S.angle + d); } });

/* ---------- 말과 버튼 ---------- */
const msg = (t) => { if ($('#msg').textContent !== t) $('#msg').textContent = t; }, f2 = (v, s) => `${v < -0.005 ? '−' : s && v > 0.005 ? '+' : ''}${Math.abs(v).toFixed(2)}`;
SHAPES.forEach(([n], i) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'k-btn'; b.textContent = n; b.onclick = () => { audio.ensure(); if (S.game) endGame(); S.shape = i; S.angle = 0; place(); audio.noise({ dur: 0.12, gain: 0.12, freq: 500 }); haptic(8); paint(); }; $('#shapes').append(b); });
function setAngle(a) { S.angle = clamp(Math.round(a), -30, 45); if (!S.edited || S.angle) place(); paint(); }
$('#r-re').oninput = (e) => { S.re = +e.target.value; hist = []; S.st = 0; S.settle = S.step + 1200; paint(); }; $('#r-an').oninput = (e) => setAngle(+e.target.value);
$('#b-pen').onclick = () => { S.erase = !S.erase; paint(); }; $('#b-view').onclick = () => { S.view = 1 - S.view; paint(); }; audio.bindMute($('#b-mute'));
function paint(quiet) {
  $('#o-re').textContent = S.re; $('#r-re').value = S.re; $('#r-re').disabled = !!S.game; $('#o-an').textContent = `${S.angle}°`; $('#r-an').value = S.angle; $('#r-an').disabled = !!S.game || S.shape === 5; [...$('#shapes').children].forEach((b, i) => b.setAttribute('aria-pressed', String(!S.game && !S.edited && S.shape === i))); $('#b-pen').setAttribute('aria-pressed', String(S.erase)); $('#b-view').textContent = S.view ? '소용돌이 보기' : '압력 보기'; $('#b-game').textContent = S.game ? '그만하기' : '저항 줄이기'; $('#b-game').setAttribute('aria-pressed', String(!!S.game));
  if (S.game || quiet) return; if (S.view) return msg('빨강은 압력이 높은 곳, 파랑은 낮은 곳이에요. 물체는 빨강에서 파랑 쪽으로 밀려요.');
  if (S.edited) return msg('직접 그린 물체예요. 뒤가 뭉툭하면 소용돌이가 커지고, 뒤로 갈수록 가늘면 잦아들어요.');
  msg([S.re < 45 ? '바람이 약하면 소용돌이 한 쌍이 뒤에 붙어 있기만 해요. 레이놀즈 수를 올려 보세요.' : '소용돌이가 위아래로 번갈아 떨어져요. 물체를 잡아 흔들거나, 빈 곳을 눌러 보세요.', '모서리에서 흐름이 바로 떨어져 나가 원기둥보다 저항이 커요. 기울여 보세요.', S.angle > 14 ? '너무 세우면 윗면에서 흐름이 떨어져요. 비행기에서는 실속이라고 불러요.' : '기울기를 올리면 위로 뜨는 힘이 생겨요. 15도를 넘기면 어떻게 될까요?', '오목한 쪽이 바람을 등지고 있어요. 그 안에 흐름이 갇혀 맴돌아요.', '두 물체의 소용돌이가 서로 밀고 당겨요. 박자가 맞는지 보세요.', '빈 바람이에요. 화면을 눌러 끌면 그린 대로 물체가 돼요.'][S.shape]);
}
/* 저항 줄이기: 가운데 판은 그대로 두고 앞뒤에 살을 붙인다 */
let best = window.WonderLab?.load?.()?.['wind-tunnel']?.best?.cd; if (!Number.isFinite(best)) best = null;
function startGame() { S.game = { run: null, base: null, last: null }; S.re = 150; S.erase = false; S.view = 0; S.angle = 0; place(); paint(); msg('점선 안에서 판의 앞뒤에 살을 붙여 저항을 줄여 보세요. 먼저 판만 재는 중이에요.'); }
function endGame() { S.game = null; S.angle = 0; place(); paint(); }
$('#b-game').onclick = () => { if (!gl) return; audio.ensure(); if (S.game) endGame(); else startGame(); };
function judge() {
  const g = S.game; if (!g || pen || dirty || S.step < S.settle) return; if (!g.run) { g.run = { from: S.step, v: [] }; return; } g.run.v.push(S.now[0]); if (g.done === S.settle || S.step - g.run.from < 6500) return; g.done = S.settle; const v = g.run.v.slice(-g.run.v.length * 0.75 | 0), cd = v.reduce((a, b) => a + b, 0) / v.length;
  if (g.base === null) { g.base = cd; return msg(`판의 항력 계수는 ${cd.toFixed(2)}예요. 앞뒤에 살을 붙여 이보다 낮춰 보세요.`); }
  const cut = Math.round((1 - cd / g.base) * 100), rec = S.edited && (best === null || cd < best - 0.005); if (rec) { best = cd; window.WonderLab?.record({ cd: +cd.toFixed(3) }, (a, b) => !Number.isFinite(a.cd) || b.cd < a.cd); [0, 4, 9].forEach((s, i) => audio.tone({ freq: 392 * 2 ** (s / 12), at: audio.now + i * 0.09, dur: 0.9, gain: 0.085, type: 'triangle', send: 0.5 })); for (let i = 0; i < 6; i++) scatter(6, G.ny * (i + 0.5) / 6, 9); haptic([10, 30, 20]); }
  msg(cut > 0 ? `${cd.toFixed(2)}로 판보다 ${cut}% 줄었어요. ${rec ? '지금까지 가장 낮아요.' : `가장 낮았던 값은 ${best.toFixed(2)}예요.`} ${cut < 55 ? '뒤쪽을 길고 뾰족하게 만들어 보세요.' : ''}` : `${cd.toFixed(2)}예요. 판보다 줄지 않았어요. 앞은 둥글게, 뒤는 길게 다듬어 보세요.`); g.last = cd;
}
/* 바람 소리: 지름 4mm 철사에 초속 10m 바람이 불 때의 박자 f = St·U/D (에올리언 음) */
let hum = null; const stamp = {}, every = (k, ms) => { const t = performance.now(); if (t - (stamp[k] || -1e9) < ms) return false; stamp[k] = t; return true; };
function breathe() { const c = audio.ctx; if (!c || hum) return; const n = c.createBufferSource(), b = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; n.buffer = b; n.loop = true; const lp = c.createBiquadFilter(), g0 = c.createGain(), bp = c.createBiquadFilter(), g1 = c.createGain(), o = c.createOscillator(), g2 = c.createGain(); lp.type = 'lowpass'; lp.frequency.value = 420; g0.gain.value = 0; bp.type = 'bandpass'; bp.Q.value = 18; g1.gain.value = 0; g2.gain.value = 0; n.connect(lp).connect(g0).connect(audio.master); n.connect(bp).connect(g1).connect(audio.master); o.connect(g2).connect(audio.master); n.start(); o.start(); hum = { lp, g0, bp, g1, o, g2 }; }
$('#b-hum').onclick = () => { audio.ensure(); S.hum = !S.hum; $('#b-hum').setAttribute('aria-pressed', String(S.hum)); breathe(); }; $('#b-hum').setAttribute('aria-pressed', 'true');
function sing() { if (!hum) return; const t = audio.now, on = S.hum ? 1 : 0, a = on * clamp(S.amp * 1.2), f = clamp((S.st || 0.18) * 2500, 80, 1600); hum.g0.gain.setTargetAtTime(on * (0.05 + S.re / 240 * 0.05), t, 0.4); hum.lp.frequency.setTargetAtTime(260 + S.re * 1.6, t, 0.4); hum.g1.gain.setTargetAtTime(S.st ? a * 0.22 : 0, t, 0.4); hum.g2.gain.setTargetAtTime(S.st ? a * 0.014 : 0, t, 0.4); hum.bp.frequency.setTargetAtTime(f, t, 0.15); hum.o.frequency.setTargetAtTime(f, t, 0.15); }
/* 소용돌이가 떨어질 때마다 한 번씩 숨을 쉰다. 위에서 떨어지면 높게, 아래면 낮게 */
function whoosh(up, p = 1, x = 0.35) { if (!audio.ctx || !S.hum) return; const j = 0.92 + Math.random() * 0.16; audio.noise({ dur: 0.55, gain: 0.1 * p, freq: (up > 0 ? 760 : 460) * j, slideTo: (up > 0 ? 300 : 190) * j, q: 1.3, send: 0.35, pan: x * 1.4 - 0.7 }); audio.tone({ freq: (up > 0 ? 220 : 165) * j, slideTo: (up > 0 ? 196 : 147) * j, dur: 0.45, gain: 0.03 * p, type: 'sine', attack: 0.06, send: 0.3, pan: x * 1.4 - 0.7 }); }
const plop = (pan, v) => { const f = (560 - v * 260) * (0.94 + Math.random() * 0.12); audio.tone({ freq: f * 0.6, slideTo: f * 1.7, dur: 0.09, gain: 0.17, pan }); audio.noise({ dur: 0.4, gain: 0.07, freq: 1500, slideTo: 420, q: 0.9, send: 0.3, pan }); }, knock = (pan, size) => { const f = clamp(3600 / size, 90, 320) * (0.95 + Math.random() * 0.1); audio.tone({ freq: f, slideTo: f * 0.7, dur: 0.16, gain: 0.2, type: 'triangle', pan, send: 0.2 }); audio.noise({ dur: 0.05, gain: 0.08, freq: 1200, pan }); };

/* ---------- 바람을 타는 나뭇잎 ----------
 * 계산한 속도장을 성긴 격자로 읽어 그 속도대로 옮긴다. 소용돌이에 들어가면 같이 맴돈다. */
const top = document.createElement('canvas'), tx = top.getContext('2d'); top.className = 'leaves'; top.setAttribute('aria-hidden', 'true'); $('.tun').append(top); let blots = [], came = 0;
const LEAF = [['#f2b01e', '#b87708'], ['#d93a22', '#8f1f10'], ['#f6d264', '#c08d14'], ['#1b2a63', '#8b9ad2'], ['#e8772e', '#9c4210']];
function scatter(x, y, n, vx = 0, vy = 0) { if (reduced()) n = Math.min(n, 1); for (let i = 0; i < n && leaves.length < 110; i++) { const a = Math.random() * 6.283, v = 20 + Math.random() * 60; leaves.push({ x: x + Math.cos(a) * 3, y: y + Math.sin(a) * 3, vx: Math.cos(a) * v + vx, vy: Math.sin(a) * v + vy, a: Math.random() * 6.3, w: (Math.random() - 0.5) * 9, f: Math.random() * 6.3, s: 0.75 + Math.random() * 0.6, k: Math.random() * LEAF.length | 0, t: 0 }); } }
function blot(x, y) { blots.push({ x, y, t: 0 }); }
const flowAt = (x, y) => { const i = clamp(Math.floor(x / G.nx * VN), 0, VN - 1), j = clamp(Math.floor((1 - y / G.ny) * VN), 0, VN - 1), k = (j * VN + i) * 4; return [wind[k], -wind[k + 1]]; };
function fly(dt, steps) {
  if (dt <= 0) return; const rate = steps / dt; came -= dt; if (came < 0 && leaves.length < 26 && !reduced()) { came = 0.28 + Math.random() * 0.5; leaves.push({ x: -3, y: G.ny * (0.08 + Math.random() * 0.84), vx: U * rate, vy: 0, a: Math.random() * 6.3, w: 0, f: Math.random() * 6.3, s: 0.7 + Math.random() * 0.55, k: Math.random() * LEAF.length | 0, t: 1 }); }
  for (const l of leaves) { l.t += dt; const [u, v] = flowAt(l.x, l.y), k = 1 - Math.exp(-(l.t < 0.35 ? 5 : 11) * dt); l.vx += (u * rate - l.vx) * k; l.vy += (v * rate - l.vy) * k; const e = 5, [, v1] = flowAt(l.x + e, l.y), [, v0] = flowAt(l.x - e, l.y), [u1] = flowAt(l.x, l.y + e), [u0] = flowAt(l.x, l.y - e); l.w = damp(l.w, clamp(((v1 - v0) - (u1 - u0)) / (4 * e) * rate * 2.2, -14, 14) + Math.sin(l.t * 2 + l.f) * 0.8, 6, dt); l.a += l.w * dt; l.f += (3 + Math.abs(l.w)) * dt; let x = l.x + l.vx * dt, y = l.y + l.vy * dt; if (solid(x, y)) { if (!solid(l.x, y)) { x = l.x; l.vx *= -0.2; l.vy += (l.vy < 0 ? -1 : 1) * 26; } else if (!solid(x, l.y)) { y = l.y; l.vy *= -0.3; } else { x = l.x - 1.2; y = l.y + (Math.random() - 0.5) * 3; } } l.x = x; l.y = y; }
  leaves = leaves.filter((l) => l.x < G.nx + 6 && l.x > -9 && l.y > -6 && l.y < G.ny + 6 && l.t < 40); for (const b of blots) b.t += dt; blots = blots.filter((b) => b.t < 0.5);
}
function paintLeaves() {
  const d = cv.width / Math.max(1, cv.clientWidth); if (top.width !== cv.width || top.height !== cv.height) { top.width = cv.width; top.height = cv.height; } tx.setTransform(1, 0, 0, 1, 0, 0); tx.clearRect(0, 0, top.width, top.height); const z = cv.width / G.nx, R = Math.max(5.5, Math.min(9, cv.clientHeight * 0.017)) * d;
  for (const b of blots) { const k = b.t / 0.5; tx.globalAlpha = 1 - k; tx.strokeStyle = '#1b2a63'; tx.lineWidth = 3 * d * (1 - k) + 0.5; tx.setLineDash([5 * d, 5 * d]); tx.beginPath(); tx.arc(b.x * z, b.y * z, (8 + 34 * (1 - (1 - k) ** 3)) * d, 0, 7); tx.stroke(); } tx.setLineDash([]); tx.globalAlpha = 1;
  for (const l of leaves) { const [c, v] = LEAF[l.k], r = R * l.s; tx.save(); tx.translate(l.x * z, l.y * z); tx.rotate(l.a); tx.scale(1, 0.45 + 0.55 * Math.abs(Math.cos(l.f))); tx.fillStyle = c; tx.strokeStyle = v; tx.lineWidth = Math.max(1, r * 0.13); tx.beginPath(); if (l.k % 2) { tx.moveTo(-r, 0); tx.quadraticCurveTo(-r * 0.1, -r * 0.95, r, 0); tx.quadraticCurveTo(-r * 0.1, r * 0.95, -r, 0); tx.fill(); tx.beginPath(); tx.moveTo(-r * 1.35, 0); tx.lineTo(r * 0.7, 0); tx.stroke(); } else { tx.moveTo(-r * 0.5, 0); tx.quadraticCurveTo(r * 0.1, -r * 0.5, r * 0.35, -r * 1.05); tx.quadraticCurveTo(r * 0.85, -r * 0.75, r * 0.78, -r * 0.12); tx.lineTo(r * 0.58, 0); tx.lineTo(r * 0.78, r * 0.12); tx.quadraticCurveTo(r * 0.85, r * 0.75, r * 0.35, r * 1.05); tx.quadraticCurveTo(r * 0.1, r * 0.5, -r * 0.5, 0); tx.fill(); tx.beginPath(); tx.moveTo(-r * 1.25, r * 0.1); tx.lineTo(-r * 0.4, 0); tx.stroke(); } tx.restore(); }
}
let side = 0; function beat(c) { if (S.amp < 0.03 || held) return; const d = c[1] - S.cl, s = d > S.amp * 0.35 ? 1 : d < -S.amp * 0.35 ? -1 : side; if (s !== side && side) whoosh(s, clamp(0.45 + S.amp)); side = s; }

/* ---------- 매 프레임 ---------- */
fitCanvas(cv, { maxDpr: 2, onResize: (w, h) => { if (!gl && !init()) { $('#msg').textContent = '이 브라우저에서는 흐름을 계산할 수 없어요. WebGL2를 켜면 볼 수 있어요.'; return; } build(w, h); } });
let acc = 0, shown = 0, odd = 0;
loop({ render(_, dt) {
  if (!gl || !Q) return; carry(dt); if (dirty) { upload(); dirty = false; } let went = 0;
  if (S.warm > 0) { if (dt > 0.05) burst = Math.max(26, burst * 0.6 | 0); const n = Math.min(S.warm, burst); for (let i = 0; i < n; i += 13) { advance(13); smoke(13); } S.warm -= n; if (S.warm < 4000) { const c = measure(); if (c) { S.now = c; track(c); } } }
  else { acc += dt * (reduced() ? 240 : 680); const n = Math.min(18, Math.floor(acc)); acc = Math.min(acc - n, 2); if (n) { went = n; advance(n); smoke(n); const c = measure(); if (c) { S.now = c; if (S.step > S.settle) track(c); beat(c); judge(); } if (odd++ % 2 === 0) { draw('wind', { K: Q.a.ts[2], R: [VN, VN] }, Q.v); gl.bindFramebuffer(gl.FRAMEBUFFER, Q.v.f); gl.readPixels(0, 0, VN, VN, gl.RGBA, gl.FLOAT, wind); } } fly(dt, went); }
  const g = S.game; draw('show', { A: Q.d[0].ts[0], K: Q.a.ts[2], M: maskTex, R: [cv.width, cv.height], uD: G.D, uView: S.view, uU: U, uBand: g ? 1 : 0, uMark: [G.cx, G.ny - G.cy, G.D * 3, G.D / 2 + 1] }, null);
  paintLeaves(); shown -= dt; if (shown < 0) { shown = 0.3; const ok = S.ext && hist.length > 20; $('#n-cd').textContent = ok ? f2(S.cd) : '–'; $('#n-cl').textContent = ok ? f2(S.cl, true) : '–'; $('#n-st').textContent = ok && S.st ? S.st.toFixed(2) : '–'; sing(); }
} });
paint();
window.__lab = { run(n) { S.settle = 0; for (let i = 0; i < n; i += 20) { advance(20); smoke(20); const c = measure(); if (c) { S.now = c; track(c); } } }, S, G, place, setAngle, advance, get hist() { return hist; }, get f32() { return f32; }, get best() { return best; }, get leaves() { return leaves.length; }, get held() { return !!held; } };
