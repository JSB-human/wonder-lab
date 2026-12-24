// 달 표면(높이·밝기 지도)을 한 번 구워 두고, 하늘·달·갯벌을 한 장면으로 그린다
import { shader, rng } from '../lib/kit.js';

const NOISE = `
float h31(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
vec3 h33(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.xxy+p.yxx)*p.zyx);}
float vn(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec3 p){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*vn(p);p=p*2.03+7.1;a*=.5;}return s;}
`;
// 경도(동+), 위도, 반지름(도), 세로 비율 : 실제 달의 바다 위치
export const SEAS = [
  ['비의 바다', -17, 34, 20.5, .95], ['맑음의 바다', 18, 27.5, 12.2, 1], ['고요의 바다', 30, 9, 15.5, .85], ['위난의 바다', 59, 17, 8.2, .8], ['풍요의 바다', 51, -8, 11.5, 1.15], ['감로주의 바다', 35, -15, 5.8, 1],
  ['구름의 바다', -16, -19, 13.5, 1.05], ['습기의 바다', -39, -24, 7, 1], ['폭풍의 대양', -53, 19, 25, 1.5], ['추위의 바다', -2, 56.5, 24, .19]
];
const EXTRA = [[-45, 2, 13, 1.1], [-30, -8, 9, .9], [4, 13, 4.5, .9], [-23, -10, 6, 1], [20, 3, 7, .7], [-1, 2, 3, 1], [-40, 40, 12, .7], [30, 55, 9, .25]];
// 이름난 구덩이: 경도, 위도, 반지름(도), 깊이, 광조
export const CRATERS = [['티코', -11.4, -43.3, 1.4, 1, 1], ['코페르니쿠스', -20.1, 9.6, 1.55, 1, .55], ['케플러', -38, 8.1, .55, .9, .42], ['아리스타르코스', -47.5, 23.7, .7, .9, .4], ['플라톤', -9.4, 51.6, 1.7, .5, -1], ['클라비우스', -14.1, -58.8, 3.8, .55, 0], ['프톨레마이오스', -1.8, -9.2, 2.6, .4, 0], ['랑그레누스', 61, -8.9, 2.2, .8, .3], ['그리말디', -68.3, -5.5, 3, .3, -1], ['테오필루스', 26.4, -11.4, 1.7, .9, .1]];
const D = Math.PI / 180;
const PV = `const float PI=3.14159265;vec3 P(){float lon=(uv.x-.5)*2.*PI,lat=(uv.y-.5)*PI;return vec3(sin(lon)*cos(lat),sin(lat),cos(lon)*cos(lat));}
float bowl(float d){float a=d*d-1.;return d<1.?max(a,-.72)*.9+.28:.28*exp(-(d-1.)*3.4);}
`;
// 1) 바다와 바탕 기복  2) 크기별 구덩이를 더하기  3) 이름난 구덩이와 광조
const BASE = NOISE + PV + `uniform vec4 uSea[20];
void main(){vec3 p=P();vec2 ll=(uv-.5)*vec2(360.,180.);float n=fbm(p*7.);ll+=(vec2(vn(p*3.+9.),vn(p*3.+31.))-.5)*11.+(vec2(vn(p*8.),vn(p*8.+31.))-.5)*7.+(vec2(vn(p*19.),vn(p*19.+31.))-.5)*4.+(vec2(vn(p*47.),vn(p*47.+31.))-.5)*2.;float m=0.;
 for(int i=0;i<18;i++){vec4 s=uSea[i];vec2 d=vec2((ll.x-s.x)*cos(radians(s.y)),ll.y-s.y);float r=length(d/vec2(1.,s.w));m=max(m,(i<10?1.:.85)*smoothstep(1.22,.70,r/s.z+(n-.5)*.7));}
 float rough=1.-.84*m,f2=fbm(p*22.);
 o=vec4((vn(p*5.)-.5)*.007*rough+(f2-.5)*.0034*rough-.0035*m,0.,m,n);}`;
const PITS = NOISE + PV + `uniform float uQ,uO;uniform sampler2D uBase;
void main(){vec3 p=P();vec4 z=texture(uBase,uv);float m=z.b,h=0.,br=0.;vec3 b=floor(p*uQ);
 for(int i=0;i<27;i++){vec3 c=b+vec3(i%3,(i/3)%3,i/9)-1.;vec3 e=c+h33(c+uO*17.),k=h33(c*1.7+uO*5.+3.);float L=length(e);
  float keep=(uO<2.?.42:.72)*(1.-.90*m*step(.5,fract(k.y*7.)+.36))*step(abs(L-uQ),.5)*step(k.x,2.);
  float R=(.10+.26*k.y*k.y)/uQ,d=length(p-e/L)*(1.+(z.a-.5)*.12)/R;
  float on=step(k.x,keep)*step(.0001,keep)*smoothstep(2.6,2.,d);
  h+=on*bowl(d)*R*(uO<2.?.10:.155)*(.35+.65*k.z)*(1.-.45*m);br+=on*step(.93,k.z)*.30*exp(-d*d*.45);}
 o=vec4(h,br,0,0);}`;
const NAMED = NOISE + PV + `uniform vec4 uC[10];uniform vec2 uD[10];uniform sampler2D uBase;
void main(){vec3 p=P();vec4 z=texture(uBase,uv);float h=z.r,br=z.g,m=z.b,n=z.a,dark=0.;
 for(int i=0;i<10;i++){vec3 c=uC[i].xyz;float R=uC[i].w,ray=uD[i].y,d=length(p-c)/R;h=mix(h,h*.35,smoothstep(1.25,.8,d))+bowl(d)*smoothstep(3.,2.,d)*R*.13*uD[i].x;
  dark=max(dark,step(ray,-.5)*.8*smoothstep(.95,.75,d));
  if(ray>.2){h+=.10*R*exp(-d*d*28.);vec3 t=normalize(cross(c,vec3(0,1,0))),bt=cross(t,c);vec2 a=normalize(vec2(dot(p,t),dot(p,bt))+1e-6);
   float s=pow(vn(vec3(a*5.,float(i)*3.)),2.2)*2.2+.35*vn(vec3(a*19.,2.));br+=ray*(s*(.42+.35*n)*exp(-d/(ray>.9?13.:5.))*smoothstep(.9,1.8,d)+.55*exp(-d*d*.5));}}
 m=max(m,min(dark,1.));float alb=mix(.86+.20*(vn(p*11.)-.5)+.12*(vn(p*41.)-.5)+.16*(n-.5),.50+.22*(vn(p*4.+3.)-.5)+.14*(n-.5)+.06*(vn(p*33.)-.5),m)+br*.34*(1.-.35*m);
 o=vec4(h,clamp(alb,.2,1.15),m,1);}`;

const TN = `uniform sampler2D uN;
float h31(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float vn(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);vec2 q=i.xy+vec2(37.,239.)*i.z+f.xy;vec2 r=textureLod(uN,(q+.5)/256.,0.).rg;return mix(r.x,r.y,f.z);}
float fbm(vec3 p){return .5*vn(p)+.25*vn(p*2.03+7.1)+.125*vn(p*4.12+3.)+.0625*vn(p*8.3+9.)+.03;}
`;
const SCENE = `uniform vec2 uRes,uMoon;uniform float uR,uHor,uKz,uCx,uLevel,uTime,uZoom,uLit,uMob;uniform vec3 uL;uniform mat3 uRot;uniform sampler2D uMap;uniform vec4 uSh,uFx;uniform vec2 uTexel,uRoll;
` + TN + `const float PI=3.14159265;
vec2 toUv(vec3 p){return vec2(atan(p.x,p.z)/(2.*PI)+.5,asin(clamp(p.y,-1.,1.))/PI+.5);}
float hgt(vec3 p,float l){return textureLod(uMap,toUv(p),l).r;}
vec3 moonCol(vec2 q,out float a){float r2=dot(q,q);float aa=1.6/uR;a=smoothstep(1.+aa*.5,1.-aa*.5,sqrt(r2));if(a<=0.)return vec3(0);
 vec3 v=vec3(q,sqrt(max(0.,1.-r2)));v=normalize(v);vec3 p=uRot*v,L=uRot*uL;float lod=max(0.,log2(1./(uR*uTexel.y*PI)));
 vec4 t=textureLod(uMap,toUv(p),lod);
 vec3 e=normalize(vec3(p.z,0,-p.x)+1e-5),nn=cross(p,e);float st=max(uTexel.y*PI,1.1/uR);
 float hx=hgt(normalize(p+e*st),lod)-hgt(normalize(p-e*st),lod),hy=hgt(normalize(p+nn*st),lod)-hgt(normalize(p-nn*st),lod);
 vec3 N=normalize(p-(e*hx+nn*hy)/(2.*st)*1.5*smoothstep(.0,.35,v.z));
 float m0=dot(N,L),g0=dot(p,L),mu=max(v.z,.02);
 // 명암 경계 근처의 긴 그림자
 float sh=1.;if(g0>-.05&&g0<.45){float hs=t.r;for(int i=1;i<=9;i++){float s=float(i*i)*.0016+st;vec3 c=p*(1.+hs*1.5)+L*s;float ray=length(c)-1.;sh=min(sh,1.-smoothstep(0.,.0018+s*.02,hgt(c/length(c),lod)*1.5-ray));}}
 sh=mix(1.,sh,smoothstep(.08,.4,v.z));float I=max(m0,0.)*smoothstep(-.035,.03,g0)*sh;
 float phase=acos(clamp(uL.z,-1.,1.));
 I=I*(.55/(max(m0,0.)+mu*.8+.12)+.42);                       // 가장자리가 어두워지지 않는 달 특유의 반사
 vec3 base=vec3(1.,.965,.89)*t.g;vec3 c=base*I*(1.02+.30*(1.-uLit));
 c+=base*vec3(.38,.52,.72)*.17*pow(1.-uLit,1.6)*(.55+.45*v.z);   // 지구조
 c+=base*vec3(1.,.74,.34)*uFx.w*1.5*exp(-g0*g0*90.)*smoothstep(0.,.25,v.z);   // 손으로 쥔 빛의 경계
 {float w=(sqrt(r2)-uFx.z*1.7)*9.;c+=base*vec3(1.,.86,.6)*.55*exp(-w*w)*exp(-uFx.z*2.);} c*=1.+uFx.x*.35;
 if(uSh.z>0.){float d=length(q-uSh.xy);float pen=smoothstep(uSh.w+1.*0.,uSh.z,d);float um=smoothstep(uSh.z+.10,uSh.z-.16,d);
  vec3 cu=mix(vec3(.95,.30,.11),vec3(.36,.05,.035),smoothstep(uSh.z,.2,d));cu=mix(cu,vec3(.55,.62,.72)*.55,smoothstep(uSh.z-.35,uSh.z,d)*.55);
  float all=smoothstep(uSh.z+1.,uSh.z-1.2,length(uSh.xy));
  c=mix(c*(1.-.72*pen),base*cu*mix(.10,.72,all),um);}
 return c*vec3(1.50,1.40,1.22);}
vec3 sky(vec2 px,float up){float y=clamp(up,0.,1.);vec3 c=mix(vec3(.082,.142,.215),vec3(.014,.027,.066),pow(y,.60));
 float d=length((px-uMoon)/uR);float b=pow(uLit,1.4)*(uSh.z>0.?mix(.06,1.,smoothstep(uSh.z-1.2,uSh.z+1.2,length(uSh.xy))):1.);
 c+=vec3(1.,.84,.56)*b*(.17*exp(-max(d-1.,0.)*1.9)+.06*exp(-max(d-1.,0.)*.40));
 {float w=(d-1.-2.6*(1.-uFx.x))*2.6;c+=vec3(1.,.86,.55)*uFx.x*(.42*exp(-max(d-1.,0.)*1.5)+.16*exp(-w*w));}
 float dk=pow(1.-uLit,3.);if(dk>.01){vec2 mp=px/uRes.y;float u=dot(mp-vec2(uCx/uRes.y,.24),vec2(.62,.78)),v=dot(mp,vec2(.78,-.62));float mw=exp(-u*u*52.)*(.35+1.1*vn(vec3(v*9.,u*16.,5.))*vn(vec3(v*21.,u*34.,9.))*2.);mw*=1.-.55*exp(-pow((u+.02*sin(v*14.))*34.,2.));c+=vec3(.15,.17,.27)*mw*dk*(1.+1.4*uFx.y)*smoothstep(0.,.35,y);}
 vec3 q=vec3(px/uRes.y*vec2(2.,7.)+vec2(uTime*.010,0),uTime*.012);float cl=smoothstep(.50,.80,fbm(q)+.18*(1.-y)-.10);
 c=mix(c,c*.80+vec3(.42,.42,.38)*(.03+.20*b*exp(-d*.45)),cl*.75*smoothstep(1.,.35,y));
 return c;}
float creek(float x,float z){float a=sin(z*2.6+1.)*1.7+sin(z*5.3)*.6+3.2,b=sin(z*3.1+4.)*2.2-5.5;float w=.35+.5*smoothstep(.2,3.,z);
 return max(1.-smoothstep(0.,w,abs(x-a)),1.-smoothstep(0.,w*.8,abs(x-b)));}
float bed(float x,float z){float t=clamp(log(z/.16)/log(3.8/.16),0.,1.2);return 4.25-8.5*t+(vn(vec3(x*.35,z*2.,1.))*.7+vn(vec3(x*.9,z*5.,4.))*.3-.5)*1.3-1.0*creek(x,z);}
void main(){vec2 px=vec2(gl_FragCoord.x,uRes.y-gl_FragCoord.y);vec3 c;
 if(px.y<uHor){float up=(uHor-px.y)/uHor;c=sky(px,up);
  vec2 g=floor(px/(uRes.y/420.));float s=h31(vec3(g,3.)),sd=pow(1.-uLit,2.5);if(s>.9955-.016*sd){vec2 f=fract(px/(uRes.y/420.))-.5;float tw=.72+.28*sin(uTime*(1.+3.*fract(s*7e3))+s*4e4);c+=mix(vec3(.75,.85,1.),vec3(1.,.86,.68),fract(s*5e3))*exp(-dot(f,f)*20.)*(.25+fract(s*900.))*tw*(1.15-.75*uLit)*(1.+1.6*uFx.y)*smoothstep(0.,.3,up);}
  float a;vec2 q=(px-uMoon)/uR;q.y=-q.y;q=vec2(q.x*uRoll.x+q.y*uRoll.y,-q.x*uRoll.y+q.y*uRoll.x);if(dot(q,q)<1.05){vec3 m=moonCol(q,a);c=c*(1.-a*.93)+m*a;}
  // 먼 섬
  float x=(px.x-uCx)/uRes.y;float isl=-.004+.024*exp(-pow((x+.52)*6.,2.))+.030*exp(-pow((x-.62)*4.5,2.))+.016*exp(-pow((x-.32)*8.,2.))+.014*exp(-pow((x+.18)*9.,2.))+.0016*sin(x*71.)+.001*sin(x*163.);float k=smoothstep(.0015,-.0015,(uHor-px.y)/uRes.y-isl);c=mix(c,vec3(.040,.062,.078)+.02*uLit,k*.92);
 }else{float dy=(px.y-uHor)+.5;float hc=6.;float z=.05,zw=(hc-uLevel)*uKz/dy;
  // 카메라 광선이 갯벌에 닿는 거리
  float lo=.05,hi=60.;z=lo;float hit=hi;float zz=.05;for(int i=0;i<18;i++){zz*=1.52;if(hc-dy*zz/uKz<bed((px.x-uCx)/uKz*zz,zz)){hit=zz;break;}lo=zz;}
  if(hit<hi){for(int i=0;i<6;i++){float mz=(lo+hit)*.5;if(hc-dy*mz/uKz<bed((px.x-uCx)/uKz*mz,mz))hit=mz;else lo=mz;}}
  float b=pow(uLit,1.2)*(uSh.z>0.?mix(.08,1.,smoothstep(uSh.z-1.2,uSh.z+1.2,length(uSh.xy))):1.);
  float mx=(px.x-uMoon.x)/uRes.y,yy=dy/(uRes.y-uHor);vec3 mc=uSh.z>0.?mix(vec3(1.,.34,.16),vec3(1.,.93,.76),smoothstep(uSh.z-1.,uSh.z+1.,length(uSh.xy))):vec3(1.,.93,.76);
  if(zw<hit){z=zw;float x=(px.x-uCx)/uKz*z;float dep=clamp((uLevel-bed(x,z))*.5,0.,1.);
   vec2 wv=vec2(x*.55,log(z)*13.);float n1=vn(vec3(wv*vec2(1.,1.)+vec2(uTime*.12,uTime*.75),uTime*.3)),n2=vn(vec3(wv*vec2(3.1,2.7)+vec2(-uTime*.3,uTime*1.3),uTime*.5)),n3=vn(vec3(wv*vec2(8.,5.6),uTime*1.1));
   float w=n1*.5+n2*.33+n3*.17;
   c=mix(vec3(.066,.122,.178),vec3(.012,.044,.078),pow(yy,.45))*(.75+.55*w);c+=vec3(.5,.6,.8)*pow(1.-uLit,2.5)*smoothstep(.80,.98,n3)*.22*(1.+uFx.y*2.);
   float wid=(.030+.17*yy)*(1.+1.3*uFx.x);float col=exp(-pow(mx/wid,2.));float gl=smoothstep(.56-.13*col,.72,w+.10*col);
   c+=mc*vec3(1.04,.97,.82)*b*(1.+.8*uFx.x)*(col*(.13+1.3*gl)+.10*exp(-pow(mx/(wid*3.),2.))*gl);
   c=mix(vec3(.115,.115,.105)*(.6+.5*b),c,.35+.65*smoothstep(0.,.18,dep));
   float sw=.5+.5*sin(uTime*.9+x*.5);float fo=smoothstep(.10+.05*sw,.0,dep)*smoothstep(.35,.6,n2*.6+n3*.5);c+=vec3(.40,.44,.44)*fo*(.25+.75*b)*.8;
  }else{z=hit;float x=(px.x-uCx)/uKz*z;float e=.03*z;vec3 N=normalize(vec3(bed(x-.25,z)-bed(x+.25,z),1.1,(bed(x,z-e)-bed(x,z+e))*.6));
   float rp=vn(vec3(x*3.,log(z)*46.+sin(x*1.3)*1.5,2.));float hz=bed(x,z);float wet=smoothstep(2.6,-.6,hz-uLevel);
   vec3 mud=mix(vec3(.098,.098,.092),vec3(.058,.070,.076),wet)*(.62+.75*rp)*(.75+.5*N.x+.2);
   float col=exp(-pow(mx/(.10+.25*yy),2.));
   c=mud*(.55+.75*b)+mc*b*col*wet*smoothstep(.52,.86,rp)*.55+vec3(.10,.14,.165)*wet*smoothstep(.42,.9,rp)*(.5+.5*b);
   float ck=creek(x,z);c=mix(c,vec3(.07,.10,.115)+mc*b*col*.35,ck*wet*.6);}
  float fog=exp(-dy/(uRes.y*.035));c=mix(c,vec3(.10,.145,.17)+vec3(.12,.11,.08)*b*exp(-abs(mx)*3.),fog*.72);
 }
 c=c/(1.+c*.22);c=pow(max(c,0.),vec3(.86));c+=(h31(vec3(gl_FragCoord.xy,uTime))-.5)/150.;o=vec4(c,1);}`;

export function makeScene(canvas, small) {
  const s = shader(canvas); if (!s || !s.float) return null;
  const g = s.gl, base = s.program(BASE), pits = s.program(PITS), named = s.program(NAMED), scene = s.program(SCENE);
  const tw = Math.min(small ? 2048 : 4096, g.getParameter(g.MAX_TEXTURE_SIZE)), th = tw / 2, A = s.target(tw, th, { f: true }), B = s.target(tw, th, { f: true }), map = s.target(tw, th, { f: true });
  // 3차원 잡음을 한 번에 읽는 256² 텍스처 (G는 R을 (37,239)만큼 민 것)
  const N = 256, R = new Uint8Array(N * N), px = new Uint8Array(N * N * 4), rnd = rng(77);
  for (let i = 0; i < N * N; i++) R[i] = rnd() * 256;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = y * N + x; px[i * 4] = R[i]; px[i * 4 + 1] = R[((y + 239) % N) * N + (x + 37) % N]; px[i * 4 + 3] = 255; }
  const noise = s.texture(N, N, { data: px, wrap: g.REPEAT });
  const uSea = [...SEAS.map((q) => q.slice(1)), ...EXTRA].flat(), uC = CRATERS.flatMap(([, lo, la, r]) => [Math.sin(lo * D) * Math.cos(la * D), Math.sin(la * D), Math.cos(lo * D) * Math.cos(la * D), r * D]), uD = CRATERS.flatMap((q) => [q[4], q[5]]);
  // 굽는 일을 여러 프레임에 나눠 첫 화면이 멈추지 않게 한다
  const jobs = [() => { s.draw(base, { uSea }, A); s.draw(base, { uSea }, B); },
    ...[0, 1, 2, 3, 4, 5].map((o) => () => { g.enable(g.BLEND); g.blendFunc(g.ONE, g.ONE); s.draw(pits, { uQ: 5.5 * 1.95 ** o, uO: o, uBase: A }, B); g.disable(g.BLEND); }),
    () => { s.draw(named, { uC, uD, uBase: B }, map); g.bindTexture(g.TEXTURE_2D, map.tex); g.generateMipmap(g.TEXTURE_2D); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR_MIPMAP_LINEAR); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_S, g.REPEAT); for (const t of [A, B]) { g.deleteTexture(t.tex); g.deleteFramebuffer(t.fb); } }];
  return {
    get ready() { return !jobs.length; },
    step() { jobs.shift()?.(); },
    draw(u) { s.draw(scene, { ...u, uMap: map.tex, uN: noise, uTexel: [1 / tw, 1 / th] }); }
  };
}
