// 먹 그리기: 한지, 붓질한 가지, 잎 도장
import { shader, rng } from '../lib/kit.js';
const N = `float h1(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}float n1(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}`;
const PAPER = N + `uniform vec2 uRes;uniform float uPx,uWin,uSpr,uGround;
float ridge(float x,float s,float a){return a*(n1(vec2(x*s,s))*.65+n1(vec2(x*s*2.7,s+3.))*.25+n1(vec2(x*s*7.,s+7.))*.10);}
void main(){vec2 p=vec2(uv.x,1.-uv.y)*uRes/uPx;vec3 c=vec3(.930,.893,.815);
 float f=0.;for(int i=0;i<4;i++){float a=float(i)*.83+.3;vec2 q=mat2(cos(a),-sin(a),sin(a),cos(a))*p;f+=smoothstep(.79,.93,n1(q*vec2(.022,.62)+float(i)*31.))*n1(p*.02+float(i)*9.);}
 c-=f*vec3(.030,.036,.050);c+=(n1(p*.85)-.5)*.016+(n1(p*.013)-.5)*.045;c-=.03*step(.9975,h1(floor(p*.7)));
 // 먼 산: 물을 많이 탄 먹
 float x=p.x/760.,gy=uGround/uPx,hh=gy;for(int i=0;i<3;i++){float k=float(i),top=gy*(.44+.13*k)-ridge(x+k*4.7,1.4+k*.5,gy*(.34-.07*k))+gy*.12;float d=(p.y-top)/gy;float m=smoothstep(0.,.012,d)*exp(-max(d,0.)*(7.5-k))*(.75+.5*n1(p*.012+k*7.));c*=1.-m*vec3(.135,.120,.098)*(.75+.45*k)*(1.+uWin*.7);}
 c*=1.-uWin*vec3(.150,.135,.105)*(.55+.6*n1(p*.0045)+.25*n1(p*.016))*smoothstep(1.15,.2,p.y/gy);
 c=mix(c,c*vec3(1.,.985,.965),uSpr);vec2 e=uv*(1.-uv);c*=.90+.10*smoothstep(0.,.07,e.x*e.y*4.);o=vec4(c,1);}`;
const SV = `#version 300 es
precision highp float;layout(location=0) in vec4 aA;layout(location=1) in vec4 aT;layout(location=2) in vec4 aR;uniform vec2 uRes;uniform vec3 uCam;uniform float uSnow;out vec2 vP;out float vR,vS,vH,vU;out vec2 vN;
void main(){float t=float(gl_VertexID>>1)/8.,s=float(gl_VertexID&1)*2.-1.;vec2 a=aA.xy,b=aA.zw;float L=length(b-a);vec2 m0=aT.xy*L,m1=aT.zw*L;float t2=t*t,t3=t2*t;vec2 p=(2.*t3-3.*t2+1.)*a+(t3-2.*t2+t)*m0+(-2.*t3+3.*t2)*b+(t3-t2)*m1;vec2 d=(6.*t2-6.*t)*(a-b)+(3.*t2-4.*t+1.)*m0+(3.*t2-2.*t)*m1;d=length(d)>.0001?normalize(d):vec2(0,1);vec2 n=vec2(-d.y,d.x);
 float r=mix(aR.x,aR.y,t),pad=1.6/uCam.z,up=max(0.,n.y*s),cap=uSnow*up*up*(2.2+r*.35);vP=vec2(s*(r+pad+cap),t*L+aR.z*57.);vR=r;vS=aR.z;vH=aR.w;vU=n.y;vN=n;p+=n*s*(r+pad+cap);
 vec2 q=vec2(uCam.x+p.x*uCam.z,uCam.y-p.y*uCam.z);gl_Position=vec4(q/uRes*2.-1.,0,1);gl_Position.y*=-1.;}`;
const SF = `#version 300 es
precision highp float;in vec2 vP,vN;in float vR,vS,vH,vU;uniform vec3 uCam;uniform float uSnow;out vec4 o;` + N + `
void main(){float d=vP.x,e=1./uCam.z,wob=(n1(vec2(vP.y*.16,vS*9.+sign(d)*3.))-.5)*min(vR*.42,2.6);float r=vR+wob;float cov=smoothstep(e,-e,abs(d)-r);float v=d/max(vR,.01),big=smoothstep(2.2,7.,vR);
 float dry=n1(vec2(v*7.+vS*5.,vP.y*.035+vS*3.))*.6+n1(vec2(v*17.,vP.y*.09))*.4;float shade=smoothstep(-.9,1.,-v*sign(vN.x+.001));
 float ed=smoothstep(.62,1.,abs(v));float bark=n1(vec2(v*2.6+n1(vec2(vP.y*.05,1.))*2.,vP.y*.11));float k=mix(.86-.18*dry,.20+.42*shade+.46*ed+.34*smoothstep(.56,.72,bark)+.20*(dry-.5),big);k*=.86+.28*n1(vec2(vP.y*.03,vS));
 float side=d*sign(vU),fl=abs(vU);float sn=uSnow*smoothstep(.42,.70,fl)*smoothstep(13.,5.,vR);float lift=(2.2+vR*.35)*sn;float s1=smoothstep(-e,e,side-vR*(.55-.55*sn))*smoothstep(e,-e,side-(vR+lift*(.55+.6*n1(vec2(vP.y*.13,2.)))))*step(.02,sn);
 float c2=max(cov,s1);k=mix(k,.03,s1);o=vec4(clamp(k,0.,1.),vH,s1,1.)*c2;}`;
const TREE = `uniform sampler2D uTex,uBlur;uniform vec2 uRes;void main(){vec4 t=texture(uTex,uv),b=texture(uBlur,uv);float a=t.a;float k=a>.001?t.r/a:0.,h=a>.001?t.g/a:0.,s=a>.001?t.b/a:0.;
 vec3 ink=mix(vec3(.93,.89,.81),vec3(.085,.078,.072),pow(k,.85));ink=mix(ink,vec3(.985,.975,.955),s);ink=mix(ink,vec3(.70,.16,.09)*(1.15-.5*k),h*.85);float bleed=clamp(b.r*.30,0.,.3)*(1.-a);o=vec4(ink*a+vec3(.16,.145,.13)*bleed,a+bleed);}`;
const BLUR = `uniform sampler2D uTex;uniform vec2 uD;void main(){vec4 c=texture(uTex,uv)*.227;c+=(texture(uTex,uv+uD*1.385)+texture(uTex,uv-uD*1.385))*.316;c+=(texture(uTex,uv+uD*3.231)+texture(uTex,uv-uD*3.231))*.0703;o=c;}`;
const POT = `uniform sampler2D uTex;uniform vec4 uRect;uniform vec2 uRes;void main(){vec2 p=(vec2(uv.x,1.-uv.y)*uRes-uRect.xy)/uRect.zw;if(p.x<0.||p.y<0.||p.x>1.||p.y>1.)discard;o=texture(uTex,p);}`;
const QV = `#version 300 es
precision highp float;layout(location=0) in vec4 aP;layout(location=1) in vec4 aQ;layout(location=2) in vec4 aC;uniform vec2 uRes;uniform vec3 uCam;out vec2 vT;out vec4 vC;
void main(){vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1);vec2 l=vec2((q.x-.5)*aQ.z,q.y-aQ.y)*aP.w;float c=cos(aP.z),s=sin(aP.z);vec2 p=aP.xy+vec2(c*l.x+s*l.y,-s*l.x+c*l.y);vec2 z=vec2(uCam.x+p.x*uCam.z,uCam.y-p.y*uCam.z);gl_Position=vec4(z/uRes*2.-1.,0,1);gl_Position.y*=-1.;float i=aQ.x;vT=(vec2(mod(i,4.),floor(i/4.))+vec2(q.x,1.-q.y)*.98+.01)/4.;vC=aC;}`;
const QF = `#version 300 es
precision highp float;in vec2 vT;in vec4 vC;uniform sampler2D uTex;out vec4 o;void main(){vec4 t=texture(uTex,vT);float a=t.a;vec3 c=a>.01?t.rgb/a:vec3(1);o=vec4(vC.rgb*c,1.)*a*vC.a;}`;

/** 잎·꽃 도장 열두 가지. 흰 바탕에 먹선, 색은 나중에 입힌다 */
function atlas() {
  const S = 128, c = document.createElement('canvas'); c.width = c.height = S * 4; const g = c.getContext('2d'), r = rng(4), cell = (i, f) => { g.save(); g.beginPath(); g.rect((i % 4) * S, (i >> 2) * S, S, S); g.clip(); g.translate((i % 4) * S + 64, (i >> 2) * S + 124); f(); g.restore(); };
  const wash = (path, lo = .72, line = .5) => { g.fillStyle = '#fff'; path(); g.fill(); g.save(); path(); g.clip(); for (let k = 0; k < 26; k++) { const x = (r() - .5) * 120, y = -r() * 120, q = 10 + r() * 26, G = g.createRadialGradient(x, y, 0, x, y, q), v = Math.round(255 * (lo + r() * .2)); G.addColorStop(0, `rgba(${v},${v},${v},.35)`); G.addColorStop(1, `rgba(${v},${v},${v},0)`); g.fillStyle = G; g.fillRect(x - q, y - q, q * 2, q * 2); } g.restore(); if (line) { g.strokeStyle = `rgba(40,34,30,${line})`; g.lineWidth = 2.6; path(); g.stroke(); } };
  const petal = (cx, cy, a, l, w) => { g.save(); g.translate(cx, cy); g.rotate(a); wash(() => { g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(-w, -l * .25, -w, -l * .95, -w * .12, -l); g.quadraticCurveTo(0, -l * .93, w * .12, -l); g.bezierCurveTo(w, -l * .95, w, -l * .25, 0, 0); }, .86, .42); g.restore(); };
  cell(0, () => { for (let i = 0; i < 5; i++) petal(0, -60, i * 1.2566 + .1, 50, 30); g.strokeStyle = 'rgba(80,40,30,.75)'; g.fillStyle = '#7a4a20'; for (let i = 0; i < 14; i++) { const a = i / 14 * 6.28, l = 16 + r() * 10; g.lineWidth = 1.4; g.beginPath(); g.moveTo(0, -60); g.lineTo(Math.cos(a) * l, -60 + Math.sin(a) * l); g.stroke(); g.beginPath(); g.arc(Math.cos(a) * l, -60 + Math.sin(a) * l, 2.6, 0, 7); g.fill(); } });
  cell(1, () => { for (const a of [-.95, .95, -.45, .45, 0]) petal(0, -26, a, 62, 25); g.fillStyle = '#5a3328'; g.beginPath(); g.ellipse(0, -22, 13, 10, 0, 0, 7); g.fill(); g.fillRect(-3, -14, 6, 14); });
  cell(2, () => { wash(() => { g.beginPath(); g.arc(0, -58, 30, 0, 7); }, .8, .5); g.fillStyle = '#5a3328'; g.beginPath(); g.ellipse(0, -30, 20, 12, 0, 0, 7); g.fill(); g.fillRect(-3, -24, 6, 24); });
  cell(3, () => petal(0, -14, 0, 96, 44));
  const leaf = (w, l, serr) => { wash(() => { g.beginPath(); g.moveTo(0, -6); g.bezierCurveTo(-w, -l * .3, -w * .8, -l * .72, 0, -l); g.bezierCurveTo(w * .8, -l * .72, w, -l * .3, 0, -6); }, .55, .3); g.strokeStyle = 'rgba(35,30,26,.55)'; g.lineWidth = 2.4; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -l * .92); g.stroke(); if (serr) for (let i = 1; i < 6; i++) for (const s of [-1, 1]) { g.lineWidth = 1.3; g.beginPath(); g.moveTo(0, -l * i / 7); g.quadraticCurveTo(s * w * .3, -l * (i + .3) / 7, s * w * .5, -l * (i + 1.1) / 7); g.stroke(); } };
  cell(4, () => leaf(46, 116, true)); cell(7, () => leaf(17, 122, false));
  cell(5, () => { const L = [[0, 104], [.72, 88], [-.72, 88], [1.45, 62], [-1.45, 62], [2.15, 34], [-2.15, 34]].sort((a, b) => a[0] - b[0]); wash(() => { g.beginPath(); L.forEach(([a, l], i) => { const x = Math.sin(a) * l, y = -26 - Math.cos(a) * l * .9, m = i ? (a + L[i - 1][0]) / 2 : 0; if (i) g.lineTo(Math.sin(m) * 26, -26 - Math.cos(m) * 24); else g.moveTo(-4, -22); const px = Math.cos(a) * 10, py = Math.sin(a) * 10, u = .52; g.lineTo(Math.sin(a) * l * u - px, -26 - Math.cos(a) * l * .9 * u - py); g.lineTo(x, y); g.lineTo(Math.sin(a) * l * u + px, -26 - Math.cos(a) * l * .9 * u + py); }); g.lineTo(4, -22); g.closePath(); }, .62, .28); g.strokeStyle = 'rgba(50,25,18,.55)'; g.lineWidth = 2; for (const [a, l] of L) { g.beginPath(); g.moveTo(0, -26); g.lineTo(Math.sin(a) * l * .85, -26 - Math.cos(a) * l * .76); g.stroke(); } g.lineWidth = 3; g.beginPath(); g.moveTo(0, -26); g.lineTo(2, 0); g.stroke(); });
  cell(6, () => { for (let i = 0; i < 46; i++) { const a = (i / 45 - .5) * 2.7 + (r() - .5) * .1, l = 92 + r() * 26; g.strokeStyle = `rgba(${200 + r() * 55 | 0},${200 + r() * 55 | 0},${200 + r() * 55 | 0},.95)`; g.lineWidth = 2.6; g.beginPath(); g.moveTo(0, -4); g.quadraticCurveTo(Math.sin(a) * l * .5, -4 - Math.cos(a) * l * .55, Math.sin(a) * l * .54, -4 - Math.cos(a) * l); g.stroke(); } });
  cell(8, () => { const G = g.createRadialGradient(0, -60, 10, 0, -60, 58); G.addColorStop(0, 'rgba(255,255,255,1)'); G.addColorStop(.6, 'rgba(255,255,255,.9)'); G.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = G; g.beginPath(); g.ellipse(0, -60, 60, 40, 0, 0, 7); g.fill(); });
  cell(9, () => { const G = g.createRadialGradient(0, -62, 0, 0, -62, 58); G.addColorStop(0, 'rgba(255,255,255,1)'); G.addColorStop(.5, 'rgba(255,255,255,.55)'); G.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = G; g.fillRect(-64, -124, 128, 128); });
  // 동박새: 앉은 모습, 날갯짓 둘
  const bird = (wing) => { const sit = wing === 0, by = sit ? -44 : -62; g.save(); g.translate(0, by); if (!sit) g.scale(.86, .86); g.lineJoin = 'round'; const O = 'rgba(38,34,28,.8)', body = () => { g.beginPath(); g.moveTo(-26, 6); g.bezierCurveTo(-20, -22, 4, -30, 14, -34); g.bezierCurveTo(20, -50, 44, -48, 45, -30); g.bezierCurveTo(46, -16, 34, -8, 30, 4); g.bezierCurveTo(22, 24, -10, 28, -26, 6); };
    if (sit) { g.strokeStyle = O; g.lineWidth = 3; g.beginPath(); g.moveTo(0, 20); g.lineTo(-2, 42); g.moveTo(10, 18); g.lineTo(10, 42); g.stroke(); } g.fillStyle = '#5f7a34'; g.beginPath(); g.moveTo(-20, -2); g.lineTo(-58, sit ? 22 : 6); g.lineTo(-52, sit ? 30 : 16); g.lineTo(-18, 12); g.fill(); g.strokeStyle = O; g.lineWidth = 2; g.stroke();
    const G = g.createLinearGradient(0, -40, 0, 24); G.addColorStop(0, '#9fbb3f'); G.addColorStop(.5, '#b3c65a'); G.addColorStop(.72, '#f3efd8'); G.addColorStop(1, '#efe6cc'); g.fillStyle = G; body(); g.fill(); g.lineWidth = 2.4; g.stroke(); g.fillStyle = '#e9d44e'; g.beginPath(); g.ellipse(36, -20, 8, 7, .4, 0, 7); g.fill();
    g.fillStyle = '#3a3a34'; g.beginPath(); g.moveTo(43, -36); g.lineTo(61, -30); g.lineTo(44, -26); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(33, -34, 7.4, 0, 7); g.fill(); g.fillStyle = '#17150f'; g.beginPath(); g.arc(34, -34, 4.4, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(35.5, -35.6, 1.5, 0, 7); g.fill();
    g.fillStyle = '#6d8a34'; g.beginPath(); if (sit) { g.moveTo(10, -18); g.quadraticCurveTo(-14, -16, -34, 14); g.quadraticCurveTo(-6, 14, 12, -4); } else if (wing > 0) { g.moveTo(14, -18); g.quadraticCurveTo(-4, -50, -38, -64); g.quadraticCurveTo(-34, -30, -14, -6); } else { g.moveTo(14, -14); g.quadraticCurveTo(-2, 18, -30, 44); g.quadraticCurveTo(-36, 14, -16, -8); } g.closePath(); g.fill(); g.strokeStyle = O; g.lineWidth = 2.2; g.stroke(); g.restore(); };
  cell(10, () => bird(0)); cell(11, () => bird(1)); cell(12, () => bird(-1));
  return c;
}
/** 청자 화분과 이끼, 받침 */
export function drawPot(w, h, ink = 5) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'), r = rng(ink), s = w / 640; g.scale(s, s); const y0 = 66;
  const line = (f, lw = 3, a = .85) => { g.strokeStyle = `rgba(38,33,28,${a})`; g.lineWidth = lw; g.lineCap = 'round'; g.beginPath(); f(); g.stroke(); };
  // 그림자와 받침
  let G = g.createRadialGradient(320, 206, 20, 320, 206, 300); G.addColorStop(0, 'rgba(50,43,34,.36)'); G.addColorStop(1, 'rgba(50,43,34,0)'); g.save(); g.translate(0, 206); g.scale(1, .1); g.translate(0, -206); g.fillStyle = G; g.fillRect(0, -100, 640, 620); g.restore();
  g.fillStyle = '#4a3527'; g.beginPath(); g.roundRect(84, 183, 472, 13, 4); g.fill(); for (const x of [104, 512]) { g.beginPath(); g.moveTo(x, 194); g.lineTo(x + 24, 194); g.lineTo(x + 20, 214); g.lineTo(x + 4, 214); g.fill(); } g.fillStyle = 'rgba(255,230,190,.22)'; g.fillRect(90, 184, 460, 2.5);
  const body = () => { g.beginPath(); g.moveTo(92, y0 + 14); g.bezierCurveTo(98, y0 + 78, 124, y0 + 108, 164, y0 + 116); g.lineTo(476, y0 + 116); g.bezierCurveTo(516, y0 + 108, 542, y0 + 78, 548, y0 + 14); g.closePath(); };
  G = g.createLinearGradient(92, 0, 548, 0); G.addColorStop(0, '#7c8f80'); G.addColorStop(.26, '#c3cdbb'); G.addColorStop(.42, '#b1bfae'); G.addColorStop(.8, '#8b9f8e'); G.addColorStop(1, '#66786a'); g.fillStyle = G; body(); g.fill(); g.save(); body(); g.clip();
  G = g.createLinearGradient(0, y0, 0, y0 + 118); G.addColorStop(0, 'rgba(30,50,40,.32)'); G.addColorStop(.25, 'rgba(255,255,255,.05)'); G.addColorStop(1, 'rgba(30,48,40,.42)'); g.fillStyle = G; g.fillRect(80, y0, 480, 120);
  g.strokeStyle = 'rgba(40,58,48,.13)'; g.lineWidth = .8; for (let i = 0; i < 120; i++) { let x = 90 + r() * 460, y = y0 + r() * 116; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 4; k++) { x += (r() - .5) * 32; y += (r() - .5) * 24; g.lineTo(x, y); } g.stroke(); }
  // 상감 구름과 학
  const cloud = (x, y, k) => { g.strokeStyle = 'rgba(246,246,234,.78)'; g.lineWidth = 2; g.beginPath(); g.arc(x, y, 7 * k, 2.6, 6.6); g.arc(x + 12 * k, y + 1, 5 * k, 3.6, 7); g.moveTo(x - 7 * k, y + 4); g.quadraticCurveTo(x - 24 * k, y + 9 * k, x - 32 * k, y + 2); g.stroke(); };
  const crane = (x, y, d) => { g.save(); g.translate(x, y); g.scale(d * 1.15, 1.15); g.fillStyle = 'rgba(250,249,240,.92)'; g.beginPath(); g.moveTo(-20, 3); g.quadraticCurveTo(-4, -4, 10, 0); g.quadraticCurveTo(-2, 7, -20, 3); g.fill(); g.beginPath(); g.moveTo(-6, 0); g.quadraticCurveTo(-16, -22, 2, -26); g.quadraticCurveTo(4, -12, 6, 0); g.fill(); g.strokeStyle = 'rgba(250,249,240,.92)'; g.lineWidth = 2.2; g.beginPath(); g.moveTo(9, 0); g.quadraticCurveTo(22, -2, 27, -9); g.stroke(); g.strokeStyle = 'rgba(35,38,34,.85)'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(27, -9); g.lineTo(35, -7); g.moveTo(-20, 3); g.lineTo(-34, 7); g.stroke(); g.restore(); };
  crane(226, y0 + 62, 1); crane(424, y0 + 68, -1); cloud(322, y0 + 54, 1.15); cloud(168, y0 + 48, .8); cloud(494, y0 + 46, .8); cloud(326, y0 + 90, .7); g.restore();
  line(() => { g.moveTo(92, y0 + 16); g.bezierCurveTo(98, y0 + 78, 124, y0 + 108, 164, y0 + 116); g.lineTo(476, y0 + 116); g.bezierCurveTo(516, y0 + 108, 542, y0 + 78, 548, y0 + 16); }, 2.4, .6);
  // 흙과 이끼
  G = g.createLinearGradient(0, 22, 0, y0 + 10); G.addColorStop(0, '#7b8055'); G.addColorStop(1, '#4d523a'); g.fillStyle = G; g.beginPath(); g.moveTo(104, y0 + 8); g.bezierCurveTo(170, y0 - 16, 250, y0 - 34, 330, y0 - 32); g.bezierCurveTo(410, y0 - 30, 480, y0 - 12, 536, y0 + 8); g.fill();
  for (let i = 0; i < 900; i++) { const x = 112 + r() * 416, u = Math.sin((x - 104) / 432 * 3.14), y = y0 + 6 - r() * 36 * u; g.fillStyle = `rgba(${r() < .5 ? '160,163,112' : '62,66,46'},${.25 + r() * .4})`; g.beginPath(); g.arc(x, y, .8 + r() * 1.8, 0, 7); g.fill(); }
  g.fillStyle = '#8b8577'; g.beginPath(); g.moveTo(432, y0 + 2); g.lineTo(440, y0 - 24); g.lineTo(458, y0 - 34); g.lineTo(478, y0 - 18); g.lineTo(490, y0 + 4); g.fill(); g.fillStyle = 'rgba(40,36,30,.4)'; g.beginPath(); g.moveTo(458, y0 - 34); g.lineTo(478, y0 - 18); g.lineTo(490, y0 + 4); g.lineTo(464, y0 + 4); g.fill(); line(() => { g.moveTo(432, y0 + 2); g.lineTo(440, y0 - 24); g.lineTo(458, y0 - 34); g.lineTo(478, y0 - 18); g.lineTo(490, y0 + 4); }, 2.2, .75);
  // 전(테두리)
  G = g.createLinearGradient(82, 0, 558, 0); G.addColorStop(0, '#7d9885'); G.addColorStop(.3, '#d3dfcb'); G.addColorStop(1, '#6b8573'); g.fillStyle = G; g.beginPath(); g.roundRect(82, y0 + 3, 476, 15, 7); g.fill(); line(() => { g.roundRect(82, y0 + 3, 476, 15, 7); }, 2, .6); return c;
}

export function makeInk(canvas) {
  const s = shader(canvas); if (!s) return null; const g = s.gl, P = { paper: s.program(PAPER), tree: s.program(TREE), blur: s.program(BLUR), pot: s.program(POT) };
  const link = (v, f) => { const p = g.createProgram(); for (const [t, q] of [[g.VERTEX_SHADER, v], [g.FRAGMENT_SHADER, f]]) { const x = g.createShader(t); g.shaderSource(x, q); g.compileShader(x); if (!g.getShaderParameter(x, g.COMPILE_STATUS)) throw new Error(g.getShaderInfoLog(x)); g.attachShader(p, x); } g.linkProgram(p); return { p, u: (n) => g.getUniformLocation(p, n) }; }, seg = link(SV, SF), spr = link(QV, QF);
  const batch = (cap) => { const data = new Float32Array(cap * 12), vao = g.createVertexArray(), b = g.createBuffer(); g.bindVertexArray(vao); g.bindBuffer(g.ARRAY_BUFFER, b); g.bufferData(g.ARRAY_BUFFER, data, g.DYNAMIC_DRAW); for (let i = 0; i < 3; i++) { g.enableVertexAttribArray(i); g.vertexAttribPointer(i, 4, g.FLOAT, false, 48, i * 16); g.vertexAttribDivisor(i, 1); } g.bindVertexArray(null); return { data, vao, b, n: 0, cap, push(a, b1, c, d, e, f, h, i, j, k, l, m) { if (this.n >= cap) return; const D = data, o = this.n++ * 12; D[o] = a; D[o + 1] = b1; D[o + 2] = c; D[o + 3] = d; D[o + 4] = e; D[o + 5] = f; D[o + 6] = h; D[o + 7] = i; D[o + 8] = j; D[o + 9] = k; D[o + 10] = l; D[o + 11] = m; } }; };
  const up = (cv) => { const t = s.texture(1, 1); g.bindTexture(g.TEXTURE_2D, t); g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, cv); g.generateMipmap(g.TEXTURE_2D); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR_MIPMAP_LINEAR); g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); return t; };
  const at = up(atlas()), pot = up(drawPot(1280, 448)); let W = 1, H = 1, tree, blur, paper, key = ''; const segs = batch(1500), back = batch(5000), front = batch(6000);
  const run = (b, pr, set, verts) => { if (!b.n) return; g.useProgram(pr.p); set(); g.bindVertexArray(b.vao); g.bindBuffer(g.ARRAY_BUFFER, b.b); g.bufferSubData(g.ARRAY_BUFFER, 0, b.data, 0, b.n * 12); g.drawArraysInstanced(g.TRIANGLE_STRIP, 0, verts, b.n); g.bindVertexArray(null); };
  return {
    segs, back, front,
    resize(w, h) { W = w; H = h; for (const t of [tree, paper, blur?.read, blur?.write]) if (t) { g.deleteTexture(t.tex); g.deleteFramebuffer(t.fb); } tree = s.target(w, h); paper = s.target(w, h); blur = s.pingpong(w >> 2, h >> 2); key = ''; },
    draw(v) {
      const cam = v.cam, common = (p) => { g.uniform2f(p.u('uRes'), W, H); g.uniform3f(p.u('uCam'), cam[0], cam[1], cam[2]); }; g.disable(g.BLEND);
      const k = `${v.win.toFixed(2)}${v.spr.toFixed(2)}`; if (k !== key) { key = k; s.draw(P.paper, { uRes: [W, H], uPx: v.px, uWin: v.win, uSpr: v.spr, uGround: v.ground }, paper); } // 종이는 계절이 바뀔 때만 다시 그린다
      g.bindFramebuffer(g.FRAMEBUFFER, tree.fb); g.viewport(0, 0, W, H); g.clearColor(0, 0, 0, 0); g.clear(g.COLOR_BUFFER_BIT); g.enable(g.BLEND); g.blendFunc(g.ONE, g.ONE_MINUS_SRC_ALPHA); run(segs, seg, () => { common(seg); g.uniform1f(seg.u('uSnow'), v.snow); }, 18); g.disable(g.BLEND);
      s.draw(P.blur, { uTex: tree, uD: [1.2 / blur.w, 0] }, blur.write); blur.swap(); s.draw(P.blur, { uTex: blur.read, uD: [0, 1.2 / blur.h] }, blur.write); blur.swap();
      const sprites = (b) => run(b, spr, () => { common(spr); g.activeTexture(g.TEXTURE0); g.bindTexture(g.TEXTURE_2D, at); g.uniform1i(spr.u('uTex'), 0); }, 4);
      s.draw(P.blit ||= s.program('uniform sampler2D uTex;uniform vec2 uRes;uniform vec3 uTint,uSunC;uniform vec4 uSun;void main(){vec3 c=texture(uTex,uv).rgb;vec2 p=vec2(uv.x,1.-uv.y)*uRes;float d=length(p-uSun.xy)/uSun.z,w=(c.r-.9)*.9;float m=smoothstep(1.012,.985,d+w*.12)*(.80+.20*smoothstep(0.,1.,d));c=mix(c,min(c*uSunC,vec3(1.)),m*uSun.w);c+=c*uSunC*.10*exp(-max(0.,d-1.)*3.2)*(1.-m);o=vec4(c*uTint,1.);}'), { uTex: paper, uRes: [W, H], uTint: v.tint, uSunC: v.sunC, uSun: v.sun }); g.enable(g.BLEND); g.blendFunc(g.ONE, g.ONE_MINUS_SRC_ALPHA); sprites(back); s.draw(P.tree, { uTex: tree, uBlur: blur.read, uRes: [W, H] });
      const pw = 640 * v.potS * cam[2]; s.draw(P.pot, { uTex: pot, uRes: [W, H], uRect: [cam[0] - pw / 2, cam[1] - 40 * v.potS * cam[2], pw, pw * .35] }); sprites(front); g.disable(g.BLEND);
    }
  };
}
