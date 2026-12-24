import { shader } from '../lib/kit.js';
import { A, YS, C, R } from './designs.js';
const f = (x) => x.toFixed(4), N = `float h1(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}float n1(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}
float arch(vec2 p){p.x=abs(p.x);float d=p.y<${f(YS)}?p.x-.5:length(p-vec2(-${f(C)},${f(YS)}))-${f(R)};return max(d,-p.y);}`;
const BX = 1.12, BY = 1.40, OX = -.56, OY = -.06; // 창 텍스처가 덮는 범위
const T = `vec2 tuv(vec2 w){return (w-vec2(${f(OX)},${f(OY)}))/vec2(${f(BX)},${f(BY)});}`;
// 1) 유리 한 장: 색, 두께 결, 기포, 납선이 막는 빛
const WIN = N + T + `uniform sampler2D uCol,uDist;uniform float uPx;void main(){vec2 w=vec2(${f(OX)},${f(OY)})+uv*vec2(${f(BX)},${f(BY)});vec4 c=texture(uCol,uv);vec4 d=texture(uDist,uv);float id=c.a*91.;float ang=id*6.28;mat2 m=mat2(cos(ang),-sin(ang),sin(ang),cos(ang));vec2 q=m*w;
 vec3 g=c.rgb*c.rgb;float th=n1(q*vec2(6.,34.)+id)*.55+n1(q*vec2(17.,90.)+id*3.)*.25+n1(q*vec2(14.,14.)+id)*.35;g=pow(max(g,vec3(.0008)),vec3(.72+.55*th));
 vec2 bc=q*46.;vec2 bi=floor(bc);float bh=h1(bi+floor(id*7.));if(bh>.90){vec2 o2=(vec2(h1(bi+1.7),h1(bi+4.1))-.5)*.5;vec2 e=(fract(bc)-.5-o2)*vec2(1.,.62);float r=length(e),rr=.06+.13*h1(bi+8.);g*=1.-.45*smoothstep(.035,.0,abs(r-rr))+.6*smoothstep(rr*.8,0.,length(e-vec2(-.3,.3)*rr));}
 float lead=.0052,a=-arch(w);float k=smoothstep(lead-uPx*.7,lead+uPx*.7,min(d.r,a-.002))*smoothstep(.0085-uPx,.0085+uPx,d.g);g*=.72+.28*smoothstep(lead,lead+.012,min(d.r,a));
 float bar=min(min(abs(w.y-.25),abs(w.y-.50)),min(abs(w.y-.75),abs(w.y-1.0)));k*=mix(.25,1.,smoothstep(.0035,.0060,bar));o=vec4(g*k,k*step(0.,a));if(a<0.)o=vec4(0);}`;
const ROOM = N + T + `uniform sampler2D uWin,uDist,uVol,uBlur;uniform vec2 uRes;uniform vec4 uCam;uniform vec3 uL,uSun,uSky;uniform float uTime,uPx,uD,uSel;uniform vec4 uSelP;
uniform vec4 uBird;
vec3 W(vec2 w,float l){vec2 t=tuv(w);if(t.x<0.||t.y<0.||t.x>1.||t.y>1.)return vec3(0);vec3 c=textureLod(uWin,t,l).rgb;if(uBird.w>0.){vec2 b=(w-uBird.xy)/uBird.w;float a=abs(b.x);if(a<1.4&&abs(b.y)<1.4){float e=min(length(b*vec2(1.,2.6))-.42,abs(b.y-uBird.z*a*(1.15-.55*a)-.05)-.20*(1.-a/1.35));c*=1.-.86*smoothstep(.07,-.05,e);}}return c;}
float cloud(){return .80+.20*n1(vec2(uTime*.10,3.));}
vec3 stone(vec2 p,float s,out float h){vec2 q=p*s;float row=floor(q.y);q.x+=mod(row,2.)*.5+h1(vec2(row,2.))*.2;vec2 e=fract(q),id=vec2(floor(q.x),row);vec2 b=min(e,1.-e)*vec2(1.6,1.);float j=smoothstep(.0,.055,min(b.x,b.y));h=j*.8+n1(p*34.)*.25+n1(p*90.)*.14+h1(id)*.15;return mix(vec3(.10,.09,.08),vec3(.50,.455,.40)*(.80+.34*h1(id+5.))*(.80+.42*n1(p*7.+id)),j*.85+.15);}
void main(){vec2 p=vec2(uv.x,1.-uv.y)*uRes;vec2 s=(p-uCam.xy)/uCam.z;float hc=uCam.w;vec3 c;vec3 vol=texture(uVol,uv).rgb;vec3 sunc=uSun*cloud();
 vec2 w=vec2(s.x,hc-s.y);vec3 V=normalize(vec3(s.x,-s.y,-uD));
 if(w.y>0.){float a=arch(w-vec2(0,uSelP.w));vec2 g=w-vec2(0,uSelP.w);float fr=.050;
  if(a<0.){vec4 d=texture(uDist,tuv(g));vec3 e=W(g,0.);float hz=pow(max(dot(V,uL),0.),7.);float up=smoothstep(-.1,1.3,g.y);vec3 back=uSky*(.75+.5*up)*(.86+.3*n1(g*2.6+vec2(uTime*.02,0)))+uSun*(.22+1.5*hz)*cloud();
   c=e*back*1.28;float ld=min(d.r,-a-.002);if(textureLod(uWin,tuv(g),0.).a<.9){vec2 t=tuv(g);float px=.0022;float hx=min(texture(uDist,t+vec2(px,0)).r,.006)-min(texture(uDist,t-vec2(px,0)).r,.006),hy=min(texture(uDist,t+vec2(0,px)).r,.006)-min(texture(uDist,t-vec2(0,px)).r,.006);vec3 n=normalize(vec3(-hx,-hy,.0036)*vec3(-1,-1,1));float sp=pow(max(dot(n,normalize(vec3(-.4,.65,.8))),0.),14.);vec3 near=W(g,4.5);float k=1.-textureLod(uWin,tuv(g),0.).a;c+=k*(vec3(.030,.030,.033)+sp*(vec3(.09,.085,.08)+near*sunc*.25)+near*.07*sunc)*(.7+.6*n1(g*160.));}
   if(uSel>0.){float q=length(g-uSelP.xy);c+=vec3(1.,.85,.5)*.35*smoothstep(.003,.0,abs(q-.014))*uSel;}
  }else{float h,h2;vec3 st=stone(w+vec2(.13,.02),5.2,h);vec2 px=vec2(.0035,0);float hx,hy;stone(w+vec2(.13,.02)+px,5.2,hx);stone(w+vec2(.13,.02)+px.yx,5.2,hy);vec3 n=normalize(vec3(h-hx,h-hy,.34));
   float mo=0.;if(a<fr*2.2){float u=a/fr;mo=u<1.?1.:0.;float prof=u<1.?sin(u*9.42)*.5+u*.7:exp(-(u-1.)*5.);vec2 ga=vec2(arch(g+vec2(.002,0))-a,arch(g+vec2(0,.002))-a)/.002;float dp=u<1.?cos(u*9.42)*4.7*.5+.7:-2.*exp(-(u-1.)*5.);n=normalize(vec3(-ga*dp*.55,1.)+n*vec3(.4,.4,0));if(u<1.)st=vec3(.52,.475,.42)*(.8+.4*n1(w*26.));st*=mix(.55,1.,smoothstep(0.,.18,u));}
   // 유리에서 번져 나온 색이 돌을 물들인다
   vec2 cw=vec2(clamp(g.x,-.38,.38),clamp(g.y,.12,1.02));vec3 near=W(cw,6.)*1.3;vec2 gd=normalize(g-cw+.0001);float rake=.35+.9*max(0.,dot(n,normalize(vec3(-gd,.45))));float fall=1./(1.+pow(max(a,0.)*3.6,1.7)*4.);
   vec3 bounce=textureLod(uWin,vec2(.5+.25*clamp(w.x,-1.,1.),.45),8.).rgb;c=st*(near*fall*rake*sunc*.75+bounce*sunc*.20*smoothstep(1.6,0.,w.y)+(uSky*.035+vec3(.020,.017,.015))*(.55+.9*max(0.,dot(n,normalize(vec3(-.3,.8,.6))))));
   float pil=smoothstep(.0,.015,abs(w.x)-1.02);if(pil>0.){float u=fract((abs(w.x)-1.02)*5.5);float cu=sin(u*3.1416);c=mix(c,st*(near*.5*fall*sunc+bounce*sunc*.12+uSky*.03+.012)*(.25+cu),pil);}c*=smoothstep(0.,.03,w.y)*.4+.6;}
 }else{float t=hc/s.y;vec3 P=vec3(s.x*t,0.,uD-uD*t);float z=P.z;vec2 fp=P.xz;float h;vec3 st=stone(fp*vec2(1.,1.),2.6,h);st*=vec3(.95,.93,.92);float k=z/max(-uL.z,.02);vec2 hit=vec2(P.x+uL.x*k,uL.y*k)-vec2(0,uSelP.w);float lod=1.1+log2(1.+k*3.2);vec3 l=vec3(0);float rr=.004+k*.0075;for(int i=0;i<6;i++){float an=float(i)*2.4+h1(p)*.0,q=sqrt((float(i)+.5)/6.);l+=W(hit+vec2(cos(an),sin(an))*q*rr,lod);}l/=6.;float in1=smoothstep(.012,-.012,arch(hit));l*=in1;
  vec3 bounce=textureLod(uWin,vec2(.5+.2*clamp(P.x,-1.,1.),.45),8.).rgb;c=st*(l*sunc*uL.y*6.4*(.75+.45*h)+bounce*sunc*(.20+.10*exp(-z*2.))+uSky*.035+vec3(.012,.010,.009));
  // 닳은 돌바닥에 창이 흐리게 비친다
  float m=t;vec2 rf=vec2(s.x,-(hc-s.y*1.)-0.);vec2 r2=vec2(s.x,s.y-hc);float wet=.10+.16*smoothstep(.35,.8,n1(fp*3.1));vec3 re=vec3(0);for(int i=0;i<4;i++){float j=(float(i)-1.5)*.028;re+=W(r2-vec2(0,uSelP.w)+vec2((h-.5)*.012,j+(h-.5)*.03),3.6);}c+=re/4.*sunc*wet*.55;c*=mix(1.,.55,smoothstep(.9,2.4,abs(P.x)));c*=.55+.45*smoothstep(0.,.05,-w.y);}
 c+=vol;{vec2 dq=s*6.5+vec2(uTime*.05,-uTime*.07);float dh=h1(floor(dq));vec2 dc=fract(dq)-.5-.33*vec2(sin(uTime*.31+dh*40.),cos(uTime*.23+dh*70.));c+=(vol*7.+vec3(.03,.027,.02))*smoothstep(.040*(.4+dh),0.,length(dc))*step(.40,dh)*(.6+.4*sin(uTime*1.7+dh*90.));}c+=texture(uBlur,uv).rgb*.42;float vg=1.-.42*pow(length((uv-vec2(.5,.52))*vec2(1.,.95))*1.25,2.2);c*=vg;{float mx=max(c.r,max(c.g,c.b))+1e-4;vec3 a=1.-exp(-c*1.5),b=c/mx*(1.-exp(-mx*1.5));c=mix(a,b,.72);}c=pow(c,vec3(.74));c=mix(vec3(dot(c,vec3(.3,.59,.11))),c,1.06);c+=(h1(gl_FragCoord.xy+fract(uTime))-.5)/200.;o=vec4(c,1);}`;
// 2) 먼지 낀 공기 속 빛줄기
const VOL = N + T + `uniform sampler2D uWin;uniform vec2 uRes;uniform vec4 uCam;uniform vec3 uL,uSun;uniform float uTime,uD,uY;void main(){vec2 p=vec2(uv.x,1.-uv.y)*uRes;vec2 s=(p-uCam.xy)/uCam.z;float hc=uCam.w;float te=s.y>hc?hc/s.y:1.;vec3 end=vec3(s.x*te,hc-s.y*te,uD-uD*te),cam=vec3(0,hc,uD);vec3 a=vec3(0);float j=fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584))));float z0=min(uD*.92,2.7);
 for(int i=0;i<18;i++){float z=mix(end.z,z0,(float(i)+j)/18.);if(z<end.z)continue;float u=(uD-z)/uD;vec3 P=vec3(s.x*u,hc-s.y*u,z);float k=z/max(-uL.z,.02);vec2 h=P.xy+uL.xy*k-vec2(0,uY);vec2 t=tuv(h);if(t.x<0.||t.y<0.||t.x>1.||t.y>1.)continue;float d=.55+.9*n1(P.xy*vec2(3.,2.4)+vec2(P.z*2.-uTime*.05,-uTime*.035));a+=textureLod(uWin,t,4.6+k*.35).rgb*d*exp(-z*.55);}o=vec4(a/18.*uSun*(.62+.5*max(0.,uL.y)),1);}`;
const BR = T + `uniform sampler2D uWin;uniform vec2 uRes;uniform vec4 uCam;uniform vec3 uSun,uSky;uniform float uY;void main(){vec2 p=vec2(uv.x,1.-uv.y)*uRes;vec2 s=(p-uCam.xy)/uCam.z;vec2 t=tuv(vec2(s.x,uCam.w-s.y-uY));o=vec4(0,0,0,1);if(t.x<0.||t.y<0.||t.x>1.||t.y>1.)return;o.rgb=textureLod(uWin,t,3.).rgb*(uSky+uSun*.4);}`;
const BLUR = `uniform sampler2D uTex;uniform vec2 uD;void main(){vec3 c=texture(uTex,uv).rgb*.227;c+=(texture(uTex,uv+uD*1.385).rgb+texture(uTex,uv-uD*1.385).rgb)*.316;c+=(texture(uTex,uv+uD*3.231).rgb+texture(uTex,uv-uD*3.231).rgb)*.0703;o=vec4(c,1);}`;
const PV = `#version 300 es
precision highp float;layout(location=0) in vec2 aP;layout(location=1) in vec4 aC;out vec4 c;void main(){c=aC;gl_Position=vec4((aP-vec2(${f(OX)},${f(OY)}))/vec2(${f(BX)},${f(BY)})*2.-1.,0,1);}`;
const PF = `#version 300 es
precision highp float;in vec4 c;out vec4 o;uniform int uM;void main(){if(uM==0)o=c;else if(uM==1)o=vec4(c.r,1,1,1);else o=vec4(1,length(c.xy)*c.z,1,1);}`;

export function makeRoom(canvas) {
  const s = shader(canvas); if (!s || !s.float) return null; const g = s.gl, P = { win: s.program(WIN), room: s.program(ROOM), vol: s.program(VOL), br: s.program(BR), blur: s.program(BLUR) };
  const sh = (t, q) => { const x = g.createShader(t); g.shaderSource(x, q); g.compileShader(x); if (!g.getShaderParameter(x, g.COMPILE_STATUS)) throw new Error(g.getShaderInfoLog(x)); return x; }, pp = g.createProgram(); g.attachShader(pp, sh(g.VERTEX_SHADER, PV)); g.attachShader(pp, sh(g.FRAGMENT_SHADER, PF)); g.linkProgram(pp); const uM = g.getUniformLocation(pp, 'uM');
  const vao = g.createVertexArray(), vb = g.createBuffer(), buf = new Float32Array(6 * 90000); g.bindVertexArray(vao); g.bindBuffer(g.ARRAY_BUFFER, vb); g.bufferData(g.ARRAY_BUFFER, buf.byteLength, g.DYNAMIC_DRAW); g.enableVertexAttribArray(0); g.vertexAttribPointer(0, 2, g.FLOAT, false, 24, 0); g.enableVertexAttribArray(1); g.vertexAttribPointer(1, 4, g.FLOAT, false, 24, 8); g.bindVertexArray(null);
  let W = 1, H = 1, col, dist, win, vol, br, tw = 0; const drop = (t) => { if (t) { g.deleteTexture(t.tex); g.deleteFramebuffer(t.fb); } };
  return {
    resize(w, h, px) { W = w; H = h; const n = Math.round(Math.min(1400, Math.max(420, px * BX))); if (n !== tw) { tw = n; const th = Math.round(n * BY / BX); [col, dist, win].forEach(drop); col = s.target(n, th); dist = s.target(n, th); win = s.target(n, th); g.bindTexture(g.TEXTURE_2D, win.tex); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR_MIPMAP_LINEAR); } for (const p of [vol, br]) if (p) { drop(p.read); drop(p.write); } const q = Math.max(3, Math.round(h / 300)); vol = s.pingpong(Math.round(w / q), Math.round(h / q)); br = s.pingpong(Math.round(w / 8), Math.round(h / 8)); },
    glass(seeds) { // 조각이 바뀔 때만
      let n = 0; const v = (x, y, a, b, c, d) => { const o = n++ * 6; buf[o] = x; buf[o + 1] = y; buf[o + 2] = a; buf[o + 3] = b; buf[o + 4] = c; buf[o + 5] = d; };
      seeds.forEach((s2, i) => { const p = s2.poly, e = s2.e || 0, c = s2.c.map((q) => q * (1 + e * .8) + e * .34), a = (i * .618) % 1 * .9 + .05; for (let k = 1; k + 1 < p.length; k++) for (const q of [p[0], p[k], p[k + 1]]) v(q[0], q[1], c[0], c[1], c[2], a); }); const n0 = n;
      for (const s2 of seeds) { const p = s2.poly; for (let e = 0; e < p.length; e++) { const a = p[e], b = p[(e + 1) % p.length]; if (a[2] < 0) continue; const L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 1e-6) continue; const nx = -(b[1] - a[1]) / L, ny = (b[0] - a[0]) / L, d = p.map((q) => Math.abs((q[0] - a[0]) * nx + (q[1] - a[1]) * ny)); for (let k = 1; k + 1 < p.length; k++) for (const j of [0, k, k + 1]) v(p[j][0], p[j][1], d[j], 0, 0, 0); } } const n1 = n;
      const z = .016; for (const s2 of seeds) for (const q of s2.poly) for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) v(q[0] + a * z, q[1] + b * z, a, b, z, 0);
      g.useProgram(pp); g.bindVertexArray(vao); g.bindBuffer(g.ARRAY_BUFFER, vb); g.bufferSubData(g.ARRAY_BUFFER, 0, buf, 0, n * 6); g.viewport(0, 0, col.w, col.h); g.disable(g.BLEND); g.bindFramebuffer(g.FRAMEBUFFER, col.fb); g.uniform1i(uM, 0); g.drawArrays(g.TRIANGLES, 0, n0);
      g.bindFramebuffer(g.FRAMEBUFFER, dist.fb); g.clearColor(1, 1, 1, 1); g.clear(g.COLOR_BUFFER_BIT); g.enable(g.BLEND); g.blendEquation(g.MIN); g.uniform1i(uM, 1); g.drawArrays(g.TRIANGLES, n0, n1 - n0); g.uniform1i(uM, 2); g.drawArrays(g.TRIANGLES, n1, n - n1); g.blendEquation(g.FUNC_ADD); g.disable(g.BLEND); g.bindVertexArray(null);
      s.draw(P.win, { uCol: col, uDist: dist, uPx: BX / tw }, win); g.bindTexture(g.TEXTURE_2D, win.tex); g.generateMipmap(g.TEXTURE_2D);
    },
    draw(v) {
      const k = { uRes: [W, H], uCam: v.cam, uL: v.L, uSun: v.sun, uSky: v.sky, uTime: v.time, uD: v.D, uY: v.y, uWin: win };
      s.draw(P.vol, { ...k, uSun: v.sun.map((q) => q * v.beam) }, vol.write); vol.swap(); for (const d of [[1.3 / vol.w, 0], [0, 1.3 / vol.h]]) { s.draw(P.blur, { uTex: vol.read, uD: d }, vol.write); vol.swap(); }
      s.draw(P.br, k, br.write); br.swap(); for (let i = 0; i < 2; i++) for (const d of [[1.6 / br.w, 0], [0, 1.6 / br.h]]) { s.draw(P.blur, { uTex: br.read, uD: d }, br.write); br.swap(); }
      s.draw(P.room, { ...k, uDist: dist, uVol: vol.read, uBlur: br.read, uBird: v.bird, uSel: v.sel ? 1 : 0, uSelP: [v.sel?.x || 0, v.sel?.y || 0, 0, v.y] });
    }
  };
}
