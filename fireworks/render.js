// 그리기: 불티(누적 잔상) → 번짐 → 하늘·연기·건물 → 물에 비친 모습
import { shader } from '../lib/kit.js';

const N = `float h1(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}float n1(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}`;
const F = 20; // 불티 하나의 값 개수
const SV = `#version 300 es
precision highp float;layout(location=0) in vec4 aP;layout(location=1) in vec4 aV;layout(location=2) in vec4 aC;layout(location=3) in vec4 aD;layout(location=4) in vec4 aE;
uniform float uT,uDt,uF,uHor,uPx;uniform vec2 uRes;out vec2 vQ;out float vL;out vec3 vC;
vec3 at(float t){if(aE.x>.5){float s=1.-pow(1.-min(t/aC.w,1.),2.);return aP.xyz+aV.xyz*s;}float k=aV.w,q=(1.-exp(-k*t))/k;return aP.xyz+aV.xyz*q+vec3(1.1*t,-9.8*aE.z/k*(t-q),0.);}
vec2 pj(vec3 p){return vec2(uRes.x*.5+uF*p.x/-p.z,uHor-uF*(p.y-6.)/-p.z);}
void main(){float t=uT-aP.w;gl_Position=vec4(9,9,9,1);vC=vec3(0);vL=0.;vQ=vec2(0);if(t<0.||t>aC.w)return;float u=t/aC.w;
 vec3 w1=at(t),w0=at(max(0.,t-uDt));if(w1.y<0.)return;vec2 a=pj(w0),b=pj(w1),d=b-a;float L=length(d);vec2 n=L>.01?d/L:vec2(1,0);float R=max(aD.w*uF/-w1.z*1.9,uPx*1.35);
 vec2 c=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;vec2 p=(c.x>0.?b:a)+n*c.x*R+vec2(-n.y,n.x)*c.y*R;vQ=vec2(c.x>0.?L+R:-R,c.y*R)/R;vL=L/R;
 float fl=1.;if(aE.y>0.){float s=fract(aP.x*7.31+aP.w*3.7+aV.x);fl=mix(1.,step(.45,fract(sin(floor(t*(17.+s*14.))+s*99.)*4375.5)),aE.y*smoothstep(.1,.5,u));}
 float br=pow(1.-u,.75)*smoothstep(0.,.02,t+.01)*fl;vec3 col=mix(aC.rgb,aD.rgb,smoothstep(.40,.62,u));col+=vec3(1.,.9,.75)*exp(-t*9.)*1.1;vC=col*br*1.7;
 gl_Position=vec4(p.x/uRes.x*2.-1.,1.-p.y/uRes.y*2.,0,1);}`;
const SF = `#version 300 es
precision highp float;in vec2 vQ;in float vL;in vec3 vC;out vec4 o;void main(){vec2 p=vQ;p.x-=clamp(p.x,0.,vL);float r=dot(p,p);if(r>1.)discard;o=vec4(vC*(exp(-r*5.5)*1.0+exp(-r*26.)*.9),1);}`;
const FADE = `uniform sampler2D uTex;uniform float uK;void main(){vec3 c=texture(uTex,uv).rgb;o=vec4(max(c*uK-.0012,0.),1);}`;
const BLUR = `uniform sampler2D uTex;uniform vec2 uD;void main(){vec3 c=texture(uTex,uv).rgb*.227;c+=(texture(uTex,uv+uD*1.385).rgb+texture(uTex,uv-uD*1.385).rgb)*.316;c+=(texture(uTex,uv+uD*3.231).rgb+texture(uTex,uv-uD*3.231).rgb)*.0703;o=vec4(c,1);}`;
const SKY = N + `uniform sampler2D uBg,uTrail,uB1,uB2;uniform vec2 uRes;uniform float uHor,uTime,uPx;uniform vec4 uL[10];uniform vec3 uLC[10];uniform vec4 uS[24];
void main(){vec2 p=vec2(uv.x,1.-uv.y)*uRes;vec4 bg=texture(uBg,vec2(uv.x,1.-uv.y));float solid=bg.a,sy=clamp(p.y/uHor,0.,1.);vec3 c=mix(vec3(.0040,.0062,.0165),vec3(.014,.017,.036),smoothstep(0.,.75,sy));c=mix(c,vec3(.075,.052,.050),pow(sy,5.));
 vec2 sc=floor(p/(uPx*2.));float sh=h1(sc+3.);c+=step(.9991,sh)*vec3(.5,.55,.65)*(.10+.35*h1(sc+9.))*(1.-sy);c=mix(c,bg.rgb*bg.rgb,solid);vec3 fl=vec3(0),hz=vec3(0);
 for(int i=0;i<10;i++){if(uL[i].z<=0.001)continue;vec2 d=(p-uL[i].xy)/uL[i].w;float r=dot(d,d);hz+=uLC[i]*uL[i].z*(exp(-r*.55)*.12+.024/(1.+r*.5));fl+=uLC[i]*uL[i].z*.10/(1.+r*.22);}
 c+=hz*(1.-solid*.5)*.8;c+=fl*solid*.55*(.35+.65*smoothstep(.0,.16,(uHor-p.y)/uRes.y));
 // 연기: 섬광이 비추면 드러난다
 float dens=0.;vec3 sl=vec3(0);for(int i=0;i<24;i++){vec4 s=uS[i];if(s.w<=.001)continue;vec2 d=(p-s.xy)/s.z;float r=dot(d,d);if(r>1.3)continue;float n=n1(d*2.6+float(i)*7.+uTime*.05)*.6+n1(d*6.+float(i)*3.-uTime*.07)*.4;float a=s.w*smoothstep(1.2,.1,r+(n-.5)*.9);dens+=a*(.5+n*.7);}
 dens=1.-exp(-dens*1.25);vec3 lit=vec3(.030,.033,.045);for(int i=0;i<10;i++){if(uL[i].z<=0.001)continue;vec2 d=(p-uL[i].xy)/uL[i].w;lit+=uLC[i]*uL[i].z*.62/(1.+dot(d,d)*1.5);}
 c=mix(c,lit*.85,dens*.72*(1.-solid*.6));
 vec3 t=texture(uTrail,uv).rgb;c+=t*(1.-dens*.18);c+=texture(uB1,uv).rgb*.85+texture(uB2,uv).rgb*1.15;o=vec4(c,1);}`;
const FINAL = N + `uniform sampler2D uSky,uFg,uB2;uniform vec2 uRes;uniform float uHor,uTime,uPx;uniform vec3 uGlow;
vec3 S(vec2 p){return texture(uSky,vec2(p.x/uRes.x,1.-p.y/uRes.y)).rgb;}
void main(){vec2 p=vec2(uv.x,1.-uv.y)*uRes;vec3 c;
 if(p.y<uHor)c=S(p);else{float d=(p.y-uHor)/uRes.y,z=1./(d*9.+.035);float x=(p.x-uRes.x*.5)/uRes.y;
  vec2 q=vec2(x*z*5.,z*5.5);float a=n1(q*vec2(1.,3.)+vec2(uTime*.35,uTime*1.3))-.5,b=n1(q*vec2(3.3,8.)-vec2(uTime*.6,-uTime*2.))-.5,e=n1(q*vec2(9.,21.)+uTime*vec2(1.3,2.6))-.5;
  float w=a*.6+b*.35+e*.2;vec3 r=vec3(0);float amp=uRes.y*(.012+d*.34);
  for(int i=0;i<7;i++){float k=(float(i)-3.)/3.;float my=uHor-(p.y-uHor)*1.34+(w+k*.42)*amp;r+=S(vec2(p.x+(b*1.1+a*.6)*uRes.y*(.006+d*.035)+e*2.*uPx,clamp(my,0.,uHor-1.)));}
  r/=7.;float fres=mix(.92,.42,smoothstep(0.,.30,d));c=r*fres*(.80+.95*w)+vec3(.004,.008,.015)+uGlow*(.012+.03*max(w,0.));c*=.35+.65*smoothstep(0.,.006,d);}
 vec4 f=texture(uFg,vec2(uv.x,1.-uv.y));c=mix(c,f.rgb*f.rgb+uGlow*.05*f.r*8.,f.a);
 c=1.-exp(-c*1.55);c=pow(c,vec3(.80));c+=(h1(gl_FragCoord.xy+fract(uTime))-.5)/170.;o=vec4(c,1);}`;

export function makeRenderer(canvas, small) {
  const s = shader(canvas); if (!s || !s.float) return null; const g = s.gl, CAP = small ? 26000 : 52000;
  const P = { fade: s.program(FADE), blur: s.program(BLUR), sky: s.program(SKY), fin: s.program(FINAL) };
  const mk = (t, src) => { const q = g.createShader(t); g.shaderSource(q, src); g.compileShader(q); if (!g.getShaderParameter(q, g.COMPILE_STATUS)) throw new Error(g.getShaderInfoLog(q)); return q; };
  const sp = g.createProgram(); g.attachShader(sp, mk(g.VERTEX_SHADER, SV)); g.attachShader(sp, mk(g.FRAGMENT_SHADER, SF)); g.linkProgram(sp); const U = Object.fromEntries(['uT', 'uDt', 'uF', 'uHor', 'uPx', 'uRes'].map((n) => [n, g.getUniformLocation(sp, n)]));
  const data = new Float32Array(CAP * F), vao = g.createVertexArray(), buf = g.createBuffer(); let head = 0, dirty = [CAP, 0], last = 0; const ends = new Float32Array(CAP);
  g.bindVertexArray(vao); g.bindBuffer(g.ARRAY_BUFFER, buf); g.bufferData(g.ARRAY_BUFFER, data, g.DYNAMIC_DRAW);
  for (let i = 0; i < 5; i++) { g.enableVertexAttribArray(i); g.vertexAttribPointer(i, 4, g.FLOAT, false, F * 4, i * 16); g.vertexAttribDivisor(i, 1); } g.bindVertexArray(null);
  let trail, b1, b2, sky, bg, fg, W = 1, H = 1; const drop = (t) => { if (t) { g.deleteTexture(t.tex); g.deleteFramebuffer(t.fb); } };
  const upload = (cv, old) => { if (old) g.deleteTexture(old); const t = s.texture(1, 1); g.bindTexture(g.TEXTURE_2D, t); g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, cv); return t; };
  return {
    cap: CAP, get live() { let n = 0; for (let i = 0; i < CAP; i++) if (ends[i] > last) n++; return n; },
    resize(w, h, art) { W = w; H = h; for (const p of [trail, b1, b2]) if (p) { drop(p.read); drop(p.write); } drop(sky); trail = s.pingpong(w, h); b1 = s.pingpong(w >> 2, h >> 2); b2 = s.pingpong(w >> 4, h >> 4); sky = s.target(w, h); bg = upload(art.bg, bg); fg = upload(art.fg, fg); },
    emit(t0, p, v, k, c, d, life, size, o = {}) { const i = head; head = (head + 1) % CAP; data.set([p[0], p[1], p[2], t0 + (o.start || 0), v[0], v[1], v[2], k, c[0], c[1], c[2], life, d[0], d[1], d[2], size, o.kind || 0, o.flick || 0, o.grav ?? 1, 0], i * F); ends[i] = t0 + (o.start || 0) + life; dirty[0] = Math.min(dirty[0], i); dirty[1] = Math.max(dirty[1], i + 1); },
    clear() { ends.fill(0); for (let i = 0; i < CAP; i++) data[i * F + 11] = 0; dirty = [0, CAP]; },
    draw(v) {
      last = v.t; if (dirty[1] > dirty[0]) { g.bindBuffer(g.ARRAY_BUFFER, buf); g.bufferSubData(g.ARRAY_BUFFER, dirty[0] * F * 4, data, dirty[0] * F, (dirty[1] - dirty[0]) * F); dirty = [CAP, 0]; }
      g.disable(g.BLEND); s.draw(P.fade, { uTex: trail.read, uK: Math.exp(-v.dt / .17) }, trail.write);
      g.bindFramebuffer(g.FRAMEBUFFER, trail.write.fb); g.viewport(0, 0, W, H); g.useProgram(sp); g.bindVertexArray(vao); g.enable(g.BLEND); g.blendEquation(g.MAX); g.blendFunc(g.ONE, g.ONE);
      g.uniform1f(U.uT, v.t); g.uniform1f(U.uDt, Math.max(v.dt, .001)); g.uniform1f(U.uF, v.f); g.uniform1f(U.uHor, v.hor); g.uniform1f(U.uPx, v.px); g.uniform2f(U.uRes, W, H); g.drawArraysInstanced(g.TRIANGLE_STRIP, 0, 4, CAP); g.blendEquation(g.FUNC_ADD); g.disable(g.BLEND); trail.swap();
      const blur = (src, b, n) => { let q = src; for (let i = 0; i < n; i++) { s.draw(P.blur, { uTex: q, uD: [1 / b.w, 0] }, b.write); b.swap(); s.draw(P.blur, { uTex: b.read, uD: [0, 1 / b.h] }, b.write); b.swap(); q = b.read; } };
      blur(trail.read, b1, 1); blur(b1.read, b2, 2);
      s.draw(P.sky, { uBg: bg, uTrail: trail.read, uB1: b1.read, uB2: b2.read, uRes: [W, H], uHor: v.hor, uTime: v.time, uPx: v.px, uL: v.lights, uLC: v.lightC, uS: v.smoke }, sky);
      s.draw(P.fin, { uSky: sky, uFg: fg, uB2: b2.read, uRes: [W, H], uHor: v.hor, uTime: v.time, uPx: v.px, uGlow: v.glow });
    }
  };
}
