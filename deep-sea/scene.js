// 창밖 바다와 잠수정 안벽을 그린다. 물은 화면 셰이더, 생물은 3D 모형, 탐조등은 둘 다에 같은 식으로 비춘다.
import * as THREE from '../lib/three.js';
import { MODELS, ground } from './models.js';

const WATER = /* glsl */`
precision highp float; precision highp int;
uniform float uTime, uDepth, uLamp, uPing, uBio, uDust; uniform vec3 uL, uD; uniform float uWide; uniform vec4 uLure; uniform vec3 uLureC;
// 채널마다 다르게 사라지는 빛. 빨강이 먼저, 파랑이 마지막 (e배 감쇠 깊이 7·34·60m, 눈의 적응을 흉내 낸 0.33제곱)
vec3 wcol(float d){ d=max(d,0.); vec3 s=vec3(46.,176.,214.)/255.; vec3 c=.006+s*pow(exp(-d/vec3(7.,34.,60.)),vec3(.33)); return pow(c,vec3(2.2)); }
float h21(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }
float fb(vec2 p){ return vn(p)*.5+vn(p*2.03+7.)*.28+vn(p*4.1+3.)*.15+vn(p*8.3)*.07; }
const vec3 EXT=vec3(.105,.045,.035);
vec3 lamp(vec3 P, float eye){ vec3 v=P-uL; float d=length(v), c=dot(v/d,uD); float s=smoothstep(.915-.075*uWide,.975-.04*uWide,c)*.85+pow(max(c,0.),3.)*.03+smoothstep(.975,.999,c)*.35; return uLamp*vec3(1.,.95,.84)*8.*s/(1.+.085*d*d)*exp(-EXT*(d+eye)); }
vec3 ping(vec3 P){ float d=length(P-vec3(0.,-1.2,0.)); float w=(d-uPing)/(.5+uPing*.05); return uPing>30.?vec3(0.):vec3(.12,.75,.66)*exp(-w*w)*1.3*exp(-uPing*.06); }
vec3 water(vec3 r){ // 시선 방향의 물빛. 위쪽은 얕은 곳의 빛이라 더 밝다
  vec3 c=wcol(max(uDepth-r.y*46.,0.)+5.)*(.62+.3*smoothstep(-.5,.7,r.y)); return c*mix(.62,1.,smoothstep(0.,30.,uDepth)); }
`;
const CVERT = WATER + /* glsl */`
attribute vec4 acol; attribute vec3 anim; varying vec4 vC; varying vec3 vN,vP,vO,vW; varying float vA;
uniform vec3 uSwim; uniform int uMode; uniform vec2 uFlap,uPulse;
void main(){ vec3 p=position; float t=uTime;
  if(uPulse.x>0.){ float k=sin(t*uPulse.y); float e=anim.z; p.xz*=1.-uPulse.x*(k*.5+.5)*e*1.6; p.y+=-uPulse.x*e*.5*(k); }
  else if(uFlap.x>0.) p.y+=anim.z*uFlap.x*sin(t*uFlap.y+anim.y);
  if(uPulse.x>0.&&uFlap.x>0.&&anim.y>8.) p.y+=anim.z*uFlap.x*sin(t*uFlap.y);
  if(uMode==0){ float w=anim.x>0.?anim.x:uSwim.x*smoothstep(.55,-1.,p.x); p.z+=w*sin(p.x*uSwim.y+t*uSwim.z+anim.y); }
  else if(uMode==1){ float w=uSwim.x*smoothstep(.4,-1.,p.x)*1.6; p.y+=w*sin(p.x*uSwim.y+t*uSwim.z); }
  else { float a=t*uSwim.z+anim.y; p+=uSwim.x*anim.x*vec3(.35*sin(a*.7+p.y*2.),sin(a-p.x*uSwim.y*.6),cos(a*.83+p.y*uSwim.y)); }
  vO=position; vC=acol; vA=anim.y; vec4 w=modelMatrix*vec4(p,1.); vP=w.xyz; vN=mat3(modelMatrix)*normal; gl_Position=projectionMatrix*viewMatrix*w; }`;
const CFRAG = WATER + /* glsl */`
varying vec4 vC; varying vec3 vN,vP,vO; varying float vA; uniform float uSpec,uSss,uFade,uBoost; uniform vec3 uGlow; uniform int uKind; uniform float uCalm;
void main(){ vec3 V=normalize(cameraPosition-vP), n=normalize(vN); if(dot(n,V)<0.) n=-n; float eye=length(cameraPosition-vP);
  float g=vn(vO.xy*46.+vO.z*31.)+.6*vn(vO.zy*97.+vO.x*53.); vec3 al=vC.rgb*(.86+.18*g);
  if(uKind==1){ n=normalize(n+.35*(vec3(vn(vP.xz*7.),0.,vn(vP.xz*7.+9.))-.5)); }
  vec3 Lv=normalize(uL-vP); float nl=dot(n,Lv), df=max(nl,0.)*.9+.1*max(nl+.5,0.); vec3 li=lamp(vP,eye)*uBoost;
  vec3 h=normalize(Lv+V); float sp=pow(max(dot(n,h),0.),42.)*uSpec*2.2, fr=pow(1.-max(dot(n,V),0.),3.);
  vec3 am=wcol(max(uDepth-n.y*24.,0.)+3.)*(2.1+1.5*n.y);
  if(uDepth<70.){ float ca=pow(1.-abs(vn(vP.xz*2.6+vec2(uTime*.5,vP.y))-vn(vP.xz*2.6-vec2(uTime*.42,-vP.y*.6))),9.); am+=ca*max(n.y,0.)*wcol(uDepth)*2.2*exp(-uDepth/26.); }
  vec3 c=al*(am+li*df)+li*(sp+fr*(.12+uSss*.6)*vec3(1.))+al*uSss*li*.35+fr*wcol(uDepth+8.)*.35;
  { vec3 q=uLure.xyz-vP; float dd=dot(q,q); c+=al*uLureC*uLure.w*(.25+.75*max(dot(n,q/sqrt(dd+1e-4)),0.))*2.6/(.09+dd); }
  c+=al*ping(vP)*(.5+.5*max(n.z,0.));
  float gl=vC.a; if(gl>0.){ float w=1.; if(uKind==2){ float a=fract(vA/6.2832*2.-uTime*.55); w=mix(.12,1.,smoothstep(.55,1.,a))*uCalm; } c+=gl*w*mix(uGlow,al,uKind==3?1.:0.)*(uKind==2?6.:2.4); }
  float T=exp(-eye*mix(.026,.045,smoothstep(20.,300.,uDepth)))*uFade; if(uKind==1) T*=smoothstep(16.,8.,length(vP.xz-vec2(0.,-6.)));
  gl_FragColor=vec4(c*T,T); }`;
const PVERT = WATER + /* glsl */`
attribute vec3 seed; varying vec2 q; varying vec3 vP; varying float vT,vS; uniform vec3 uFrom; uniform float uK;
void main(){ float t=fract(seed.x+uTime*(uK<.5?.085:.2)); q=position.xy; vT=t; vS=seed.y;
  vec3 b=uFrom+(uK<.5?vec3(sin(t*5.+seed.y*6.)*.12*t+t*t*.7,t*4.6,seed.z*.2-.1):vec3(sin(t*9.+seed.y*20.)*.12+seed.z*.2,t*4.2,0.));
  float s=uK<.5?.2+t*1.05:.02+.05*seed.y*(1.+t); if(uK>=.5&&fract(uTime*.2-0.+seed.x)<0.) s=0.;
  vP=b; vec4 v=viewMatrix*vec4(b,1.); float a=seed.y*6.+uTime*.12; v.xy+=mat2(cos(a),sin(a),-sin(a),cos(a))*position.xy*s*(uK<.5?1.:1.); vP=b; gl_Position=projectionMatrix*v; }`;
const PFRAG = WATER + /* glsl */`
varying vec2 q; varying vec3 vP; varying float vT,vS; uniform float uK,uFade; 
void main(){ float r=length(q); if(r>1.) discard; float eye=length(cameraPosition-vP), T=exp(-eye*.05)*uFade; vec3 li=lamp(vP,eye);
  if(uK<.5){ float n=fb(q*1.6+vS*31.+uTime*.05), n2=fb(q*1.6+vS*31.+uTime*.05+vec2(.18,.2)); float a=smoothstep(1.,.15,r+(n-.5)*1.1)*smoothstep(0.,.06,vT)*(1.-vT)*.8; vec3 c=vec3(.075,.07,.066)*(li*(.7+(n-n2)*7.)+wcol(uDepth))+vec3(.05)*ping(vP); gl_FragColor=vec4(c*a*T,a*T); }
  else { float e=smoothstep(.62,.95,r)*smoothstep(1.,.95,r)+.5*smoothstep(.3,.05,length(q-vec2(-.35,.4))); float a=e*(1.-vT*.4); gl_FragColor=vec4((wcol(uDepth*.7)*3.+li*.7+.02)*a*T,a*T*.6); } }`;

const HULL = /* glsl */`
precision highp float; precision highp int; varying vec2 vUv; uniform vec2 uRes; uniform vec4 uWin; uniform float uWr; uniform vec4 uWell[24]; uniform vec2 uWk[24]; uniform int uN; uniform vec3 uBolt[72]; uniform int uB; uniform int uPass; uniform float uS;
float h21(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }
float fb(vec2 p){ return vn(p)*.5+vn(p*2.03+7.)*.28+vn(p*4.1+3.)*.15+vn(p*8.3)*.07; }
float rb(vec2 p,vec4 r,float k){ vec2 q=abs(p-r.xy-r.zw*.5)-r.zw*.5+k; return length(max(q,0.))+min(max(q.x,q.y),0.)-k; }
float wd(vec2 p){ return rb(p,uWin,uWr); }
float H(vec2 p){ float d=wd(p), h=0.;
  h+=6.*smoothstep(34.*uS,28.*uS,d); h+=3.5*sqrt(max(0.,1.-pow((d-5.*uS)/(6.*uS),2.))); h-=16.*smoothstep(2.,-2.,d);
  for(int i=0;i<uN;i++){ float w=rb(p,uWell[i],uWk[i].x); if(uWk[i].y<.5){ h+=3.*smoothstep(7.*uS,4.*uS,w); h-=8.*smoothstep(1.5,-1.5,w); } else { h+=2.*smoothstep(1.,-1.,w); } }
  for(int i=0;i<uB;i++){ float r=uBolt[i].z, q=length(p-uBolt[i].xy); if(q<r*1.8){ h+=4.5*smoothstep(r+1.,r-1.,q)+2.*sqrt(max(0.,1.-q*q/(r*r))); float a=h21(uBolt[i].xy)*3.14; vec2 u=mat2(cos(a),sin(a),-sin(a),cos(a))*(p-uBolt[i].xy); h-=2.6*smoothstep(1.6,.7,abs(u.x))*step(q,r*.72); } }
  h+=.5*fb(p*.055)+.16*vn(p*.75); return h; }
void main(){ vec2 p=vec2(vUv.x,1.-vUv.y)*uRes; float d=wd(p);
  float e=.7; vec3 n=normalize(vec3(H(p-vec2(e,0))-H(p+vec2(e,0)),H(p-vec2(0,e))-H(p+vec2(0,e)),e*2.6));
  // 관제실에서 쓰던 옅은 청록 도장, 손이 닿는 곳은 벗겨져 금속이 드러난다
  float wear=fb(p*.021+3.), sc=vn(vec2(p.x*.9+p.y*.32,p.y*.03))*vn(p*.02+9.); vec3 al=mix(vec3(.30,.42,.385),vec3(.36,.475,.43),fb(p*.012)); al*=.93+.12*vn(p*1.7); al=mix(al,al*.72,smoothstep(.55,.85,fb(p*.008+20.)));
  float gloss=.35; if(d<34.*uS){ al=vec3(.335,.345,.34)*(.8+.35*vn(vec2(atan(p.y-uWin.y-uWin.w*.5,p.x-uWin.x-uWin.z*.5)*240.,d*.3))); gloss=.9; } if(d>27.*uS&&d<36.*uS) al*=.8;
  if(d<11.*uS){ al=vec3(.028,.03,.031); gloss=.25; }
  for(int i=0;i<uN;i++){ float w=rb(p,uWell[i],uWk[i].x); if(uWk[i].y<.5){ if(w<7.*uS&&w>0.){ al=vec3(.5,.4,.22)*(.8+.3*vn(p*.4)); gloss=1.; } if(w<0.){ al=vec3(.03,.033,.034)*(.8+.4*vn(p*.8)); gloss=.2; } } else if(w<0.){ al=mix(al*.66,al*.6,.5); } }
  float ao=1.; for(int i=0;i<uB;i++){ float r=uBolt[i].z,q=length(p-uBolt[i].xy); if(q<r){ al=vec3(.55,.44,.25)*(.7+.4*vn(p*.6)); gloss=1.2; } else ao*=mix(.62,1.,smoothstep(r,r*1.8,q)); }
  if(gloss<.5&&d>34.*uS) { float in_=1.; for(int i=0;i<uN;i++) if(uWk[i].y<.5) in_*=step(7.*uS,rb(p,uWell[i],uWk[i].x)); float near=exp(-max(d-34.*uS,0.)/16.)*.16+step(.92,vn(p*.045+40.))*.0; float ch=smoothstep(.76,.79,wear*.86+near+.1*vn(p*.3))*in_; al=mix(al,vec3(.30,.30,.285),ch*.75); al*=1.-.12*smoothstep(.62,.75,sc*1.6)*in_; }
  for(int i=0;i<uN;i++){ float w=rb(p,uWell[i],uWk[i].x); if(w>0.) ao*=mix(.72,1.,smoothstep(0.,16.*uS,w)); else ao*=mix(.45,1.,smoothstep(0.,-14.*uS,w)); } ao*=mix(.6,1.,smoothstep(30.*uS,62.*uS,d)*1.)*1.+step(d,33.*uS)*.4;
  if(uPass==0){ gl_FragColor=vec4(sqrt(al),1.); return; }
  vec2 c=uWin.xy+uWin.zw*.5, to=clamp(p,uWin.xy+uWin.zw*.25,uWin.xy+uWin.zw*.75)-p; vec3 Lw=normalize(vec3(to/max(length(to),1.),.42)); float dist=max(d,0.);
  float wl=(max(dot(n,Lw),0.)*1.2+.18)*exp(-dist/(150.*uS+uRes.y*.1)); vec3 hv=normalize(Lw+vec3(0,0,1)); wl+=gloss*pow(max(dot(n,hv),0.),24.)*1.1*exp(-dist/170.);
  vec3 Lt=normalize(vec3(-.25,-.72,.62)); float tl=max(dot(n,Lt),0.)*.95+.07; tl+=gloss*pow(max(dot(n,normalize(Lt+vec3(0,0,1))),0.),32.)*.9; tl*=.62+.5*exp(-pow((p.x-uRes.x*.5)/(uRes.x*.62),2.))*(.6+.4*p.y/uRes.y);
  gl_FragColor=vec4(sqrt(wl*ao*.5),sqrt(tl*ao*.5),ao,1.); }`;

const FINAL = WATER + /* glsl */`
varying vec2 vUv; uniform sampler2D tS,tZ,tA,tB; uniform vec2 uRes,uTan; uniform vec4 uWin; uniform float uWr,uFall,uVel,uNear,uFar,uSafe,uCabin,uRun,uBub; uniform vec4 uTrail[14],uSpl[2]; uniform mat3 uCam; uniform vec3 uEye,uHalo;
float rb(vec2 p,vec4 r,float k){ vec2 q=abs(p-r.xy-r.zw*.5)-r.zw*.5+k; return length(max(q,0.))+min(max(q.x,q.y),0.)-k; }
float wave(float x){ float t=uTime; return .030*sin(x*3.1+t*1.35)+.016*sin(x*7.3-t*2.1+1.)+.007*sin(x*15.+t*3.3); }
vec3 sky(vec3 r){ float y=max(r.y,0.); vec3 c=mix(vec3(.86,.86,.78),vec3(.10,.36,.66),pow(y,.5)); vec3 s=normalize(vec3(-.42*clamp(uTan.x/.8,.4,1.),.34,-.85)); float k=max(dot(r,s),0.); c+=vec3(1.,.8,.5)*(pow(k,18.)*.3+pow(k,600.)*6.);
  vec2 q=r.xz/(y+.12); float f=fb(q*.55+vec2(uTime*.006,3.)); c=mix(c,vec3(1.02,.99,.95)*(.72+.4*fb(q*.55+vec2(.12,3.1))),smoothstep(.42,.66,f)*smoothstep(.01,.12,y)*.9); return c; }
vec2 slope(vec2 p,float t){ float e=.09; float a=fb(p+t*.12)+.6*fb(p*2.3-t*.2); return vec2(a-fb(p+vec2(e,0)+t*.12)-.6*fb((p+vec2(e,0))*2.3-t*.2),a-fb(p+vec2(0,e)+t*.12)-.6*fb((p+vec2(0,e))*2.3-t*.2))/e; }
vec3 snow(vec3 r,float zs){ vec3 c=vec3(0.); float amb=smoothstep(8.,260.,uDepth)*.8+.2;
  for(int i=0;i<8;i++){ float f=float(i), z=.75+f*f*.13+f*.42; if(z>zs) break; vec3 P=uEye+r*(z/max(-r.z,.2)); vec2 q=P.xy; q.y+=-uFall*1.+f*17.3; q.x+=f*9.1+.12*sin(uTime*.22+f)+uTime*.02; float cs=.34+z*.055; vec2 g=q/cs, id=floor(g), u=fract(g)-.5; float a=h21(id+f*31.7), b=h21(id.yx+f*11.3+4.); if(a>.72) continue; vec2 o=(vec2(a/.72,b)-.5)*.62; o+=.06*vec2(sin(uTime*.6+a*40.),cos(uTime*.5+b*40.)); vec2 v=(u-o)*cs; float st=1.+abs(uVel)*.55; v.y/=st;
    float rad=(.0045+.0085*b*b)*(.7+.12*z); float blur=max(0.,1.3-z)*.03; float px=z*uTan.y*2./uWin.w; float R=max(rad+blur,px*.75); float k=rad*rad/(R*R); float m=smoothstep(R,R*.25,length(v*vec2(1.+.5*a,1.)))*k/pow(st,.6);
    c+=m*(lamp(P,z)*(.7+.5*b)+wcol(uDepth)*1.6*amb+ping(P)*1.6); 
    if(uBio>0.&&a<.075){ float w=fract(uTime*(.10+.09*b)+b*7.); float fl=smoothstep(0.,.06,w)*exp(-w*6.); float l=length(v*vec2(1.,st)); c+=uBio*fl*(vec3(.05,.42,1.)*exp(-l*l/(.00028*z))*.6+vec3(.5,.9,1.)*exp(-l*l/(.00006*z))); } }
  return c; }
// 솟는 물방울
vec3 bub(vec2 p){ vec3 c=vec3(0.); for(int i=0;i<4;i++){ float f=float(i), cs=.52-f*.1; vec2 v=p; v.x+=.03*sin(uTime*3.+p.y*7.+f*2.); v.y-=uTime*(.95-f*.13)+f*3.7; vec2 g=v/cs+f*5.3, id=floor(g), u=fract(g)-.5; float a=h21(id+f*17.), b=h21(id.yx+f*9.+3.); if(a>uBub*.8) continue; float r=.05+.13*b*b; vec2 o=(vec2(h21(id+3.3),b)-.5)*.55; float l=length(u-o)/r; if(l<1.){ c+=(smoothstep(.6,.96,l)*.75+smoothstep(.34,.1,length((u-o)/r-vec2(-.34,.4)))*1.3+.07)*vec3(.75,.95,1.)*smoothstep(1.,.93,l); } } return c*min(uBub*2.,1.); }
// 손길에 깨어나는 야광 생물: 문지른 자리에 푸른 알갱이가 반짝이다 꺼진다
vec3 plankton(vec2 q){ float asp=uWin.z/uWin.w, dk=smoothstep(60.,420.,uDepth); vec3 c=vec3(0.); vec2 p=vec2(q.x*asp,q.y); float g=vn(p*5.+uTime*.3)*vn(p*9.-uTime*.2)*2.; vec2 cp=mat2(.8,.6,-.6,.8)*p*27.+vec2(vn(p*9.),vn(p*9.+5.))*1.6, id=floor(cp); float a=h21(id), dt=smoothstep(.17+.1*a,.03,length(fract(cp)-.5-(vec2(h21(id+3.),h21(id+7.))-.5)*.62));
  for(int i=0;i<14;i++){ vec4 t=uTrail[i]; if(t.z>1.) continue; vec2 v=p-vec2(t.x*asp,t.y-t.z*.05); float r=(.05+.16*sqrt(t.z))*t.w, m=exp(-dot(v,v)/(r*r)), k=(1.-t.z)*(1.-t.z); c+=m*k*(dt*step(.42,a)*(.5+.5*sin(uTime*7.+a*40.))*vec3(.45,.95,1.)*1.7+vec3(.02,.22,.62)*g*.42); }
  return c*mix(.22,1.15,dk); }
// 물 위로 튀는 물보라
vec3 splash(vec2 p){ vec3 c=vec3(0.); for(int k=0;k<2;k++){ vec4 s=uSpl[k]; if(s.z>1.3) continue; for(int i=0;i<16;i++){ float f=float(i), a=h21(vec2(f,s.x*7.+3.)), b=h21(vec2(f+9.,s.x*5.)); vec2 v=vec2((a-.5)*1.1,.55+.75*b)*s.w, o=s.xy+v*s.z-vec2(0.,.98)*s.z*s.z; float r=(.007+.013*a)*s.w; c+=vec3(.95,1.,1.)*smoothstep(r,r*.4,length((p-o)*vec2(1.,.8)))*smoothstep(1.3,.7,s.z); } float l=length((p-s.xy)*vec2(1.,3.4)); c+=vec3(.8,.95,.95)*.5*exp(-pow((l-s.z*.5*s.w)/.03,2.))*(1.-s.z/1.3); } return c; }
vec3 view(vec2 q,vec2 uv){ vec3 r=normalize(uCam*vec3(q*uTan,-1.)); vec4 s=texture2D(tS,uv); float zb=texture2D(tZ,uv).x; float z=uNear*uFar/(uFar-zb*(uFar-uNear)); if(zb>=.9999) z=99.; float along=z/max(dot(r,uCam*vec3(0,0,-1.)),.2);
  float above=-1., wx=q.x*uWin.z/uWin.w, gy=q.y*.52; float lv=uDepth+.13+wave(wx*.9+.3); vec3 c;
  if(uDepth<1.2) above=gy-lv;
  if(above>0.){ if(r.y>-.004) c=sky(r); else { float d=.55/max(-r.y,.004); vec2 p=r.xz*d; float t=uTime; vec2 sl=slope(p*.8,t)*min(1.,9./d); vec3 n=normalize(vec3(sl.x*.5,1.,sl.y*.5)); vec3 rf=reflect(r,n); rf.y=abs(rf.y); float F=.03+.97*pow(1.-max(dot(-r,n),0.),5.); c=mix(vec3(.02,.17,.2),sky(rf),min(F,.9)); c=mix(c,vec3(.75,.82,.8),smoothstep(60.,900.,d)*.7); } }
  else {
    c=water(r); vec2 sS=vec2(-.55,1.5); vec2 v=q*vec2(uWin.z/uWin.w,1.)-sS; float a=atan(v.x,-v.y), L=length(v);
    float sh=vn(vec2(a*17.+uTime*.16,1.))*vn(vec2(a*39.-uTime*.11,5.))+.5*vn(vec2(a*83.+uTime*.2,8.))*vn(vec2(a*21.,2.)); c+=wcol(uDepth*.8+3.)*sh*2.3*exp(-L*.72)*exp(-uDepth/75.);
    if(r.y>.015&&uDepth<60.){ float d=(uDepth+.18)/r.y; vec2 p=r.xz*d; vec2 sl=slope(p*.55,uTime)*min(1.,7./d+.12); float up=r.y+sl.y*.24+sl.x*.1; float win=smoothstep(.6,.76,up); float cr=sl.x*.8+sl.y*.6; vec3 rfl=mix(wcol(26.+uDepth)*.9,wcol(uDepth*.7)*1.9,smoothstep(-.9,.8,cr))+vec3(.7,.95,.95)*pow(clamp(cr*.9,0.,1.),4.)*.6*exp(-d*.12); vec3 sk=vec3(.8,1.,.98)*(1.+sl.x*.8); c=mix(c,mix(rfl,sk,win),exp(-d*.075)); }
  }
  float fl=s.a; if(above>0.) { s.rgb=s.rgb*vec3(1.75,1.35,1.12)+vec3(.02)*s.a; } c=s.rgb+c*(1.-fl);
  if(above<=0.){ // 빛기둥: 시선을 따라 산란을 더한다
    float jit=h21(gl_FragCoord.xy+fract(uTime)*17.); vec3 b=vec3(0.); float far=min(along,13.), dt=far/16.;
    if(uLamp>.01) for(int i=0;i<16;i++){ float t=(float(i)+jit)*dt; vec3 P=uEye+r*t; vec3 vv=P-uL; float dd=length(vv), cs=dot(vv/dd,uD); float sp=smoothstep(.925-.07*uWide,.985-.03*uWide,cs)*.8+smoothstep(.975,1.,cs)*.7; float n=.55+.9*vn(P.xy*.9+vec2(P.z*.7+uTime*.05,-uFall*.5+uTime*.03)); n+=uDust*4.*exp(-max(P.y+1.9,0.)*1.7)*vn(P.xz*1.3+uTime*.08); b+=sp*n*exp(-EXT*(dd+t))/(1.6+.05*dd*dd)*dt; }
    c+=b*uLamp*vec3(.72,.94,1.)*.04*mix(.18,1.,smoothstep(30.,500.,uDepth));
    c+=snow(r,along)*(1.-.35*fl);
    vec3 pp=ping(uEye+r*min(along,uPing)); c+=pp*.05*smoothstep(0.,1.,uPing);
    c+=plankton(q); if(uBub>.01) c+=bub(vec2(wx,q.y))*(wcol(uDepth*.6)*1.7+.1);
  }
  if(uDepth<3.) c+=splash(vec2(wx,q.y));
  if(uHalo.z>0.){ vec2 v=(q-uHalo.xy)*vec2(uWin.z/uWin.w,1.); float l=dot(v,v); c+=uLureC*uHalo.z*(.10/(1.+l*260.)+.05*exp(-l*9.)); }
  if(uDepth<1.2){ float m=abs(above); c=mix(c,vec3(.55,.8,.8),.55*smoothstep(.012,.0,m)); c*=1.-.45*smoothstep(.012,0.,abs(above+.018)); }
  return c; }
void main(){ vec2 p=vec2(vUv.x,1.-vUv.y)*uRes; float d=rb(p,uWin,uWr); vec3 c=vec3(0.);
  vec3 wl=wcol(uDepth+3.); wl=mix(vec3(dot(wl,vec3(.2,.6,.2))),wl,mix(.28,.6,smoothstep(0.,60.,uDepth)))*2.1*mix(1.5,1.,smoothstep(0.,6.,uDepth))+vec3(.05,.058,.06)*uLamp; if(uPing<30.) wl+=vec3(.02,.12,.1)*exp(-uPing*.12);
  if(d<1.){ vec2 q=(p-uWin.xy-uWin.zw*.5)/(uWin.zw*.5); q.y=-q.y; float ed=smoothstep(-34.*uSafe,0.,d); q*=1.-.05*ed*ed; vec2 uv=q*.5+.5; c=view(q,uv);
    float vg=smoothstep(0.,-22.*uSafe,d); c*=mix(.32,1.,vg); c*=1.-.24*pow(length(q)*.72,3.);
    // 두꺼운 아크릴 창에 비친 실내등
    vec2 g=q-vec2(.62,.7); float rf=exp(-dot(g*vec2(1.6,5.),g*vec2(1.6,5.))*2.)+.55*exp(-pow((q.x+q.y*.5+.92)*9.,2.))*.35; c+=rf*(vec3(.02,.014,.007)*uCabin+wl*.05);
    c+=ed*ed*wl*.10; }
  if(d>-1.){ vec2 uv=vUv; vec3 al=texture2D(tA,uv).rgb; al*=al; vec3 l=texture2D(tB,uv).rgb; l.rg*=l.rg*2.; vec3 h=al*(l.r*wl*2.9+l.g*vec3(1.,.72,.42)*uCabin+.006); c=mix(c,h,smoothstep(-1.,1.,d)); }
  { float mx=max(c.r,max(c.g,c.b)); c*=mx>.55?(.55+.45*(1.-exp(-(mx-.55)/.6)))/mx:1.; } c=pow(max(c,0.),vec3(1./2.2)); c+=(h21(gl_FragCoord.xy+fract(uTime))-.5)/255.; gl_FragColor=vec4(c,1.); }`;

export function createScene(canvas) {
  const R = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  R.outputColorSpace = THREE.LinearSRGBColorSpace; R.autoClear = false; R.setPixelRatio(1);
  const V2 = (x = 0, y = 0) => new THREE.Vector2(x, y), V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), V4 = () => new THREE.Vector4();
  const S = { uTime: { value: 0 }, uDepth: { value: 0 }, uLamp: { value: 1 }, uPing: { value: 99 }, uBio: { value: 0 }, uDust: { value: 0 }, uL: { value: V3(1.7, 1.7, -0.5) }, uD: { value: V3(0, 0, -1) }, uWide: { value: 0 }, uLure: { value: new THREE.Vector4(0, 0, 0, 0) }, uLureC: { value: V3(0.25, 0.75, 1) } };
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)), fs = new THREE.Scene(), ortho = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); quad.frustumCulled = false; fs.add(quad);
  const QV = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }', mat = (f, u) => new THREE.ShaderMaterial({ vertexShader: QV, fragmentShader: f, uniforms: u, depthTest: false, depthWrite: false });
  const mk = (type) => new THREE.WebGLRenderTarget(4, 4, { type, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false });
  const tA = mk(THREE.UnsignedByteType), tB = mk(THREE.UnsignedByteType), hu = { uRes: { value: V2() }, uWin: { value: V4() }, uWr: { value: 0 }, uWell: { value: Array.from({ length: 24 }, V4) }, uWk: { value: Array.from({ length: 24 }, () => V2()) }, uN: { value: 0 }, uBolt: { value: Array.from({ length: 72 }, () => V3()) }, uB: { value: 0 }, uPass: { value: 0 }, uS: { value: 1 } }, hull = mat(HULL, hu);
  const rt = new THREE.WebGLRenderTarget(4, 4, { type: R.extensions.has('EXT_color_buffer_float') || R.extensions.has('EXT_color_buffer_half_float') ? THREE.HalfFloatType : THREE.UnsignedByteType, samples: 4, depthTexture: new THREE.DepthTexture(4, 4) });
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(50, 1, 0.1, 60);
  const fu = { ...S, tS: { value: rt.texture }, tZ: { value: rt.depthTexture }, tA: { value: tA.texture }, tB: { value: tB.texture }, uRes: hu.uRes, uWin: hu.uWin, uWr: hu.uWr, uTan: { value: V2(1, 1) }, uFall: { value: 0 }, uVel: { value: 0 }, uNear: { value: 0.1 }, uFar: { value: 60 }, uSafe: hu.uS, uCabin: { value: 0.3 }, uCam: { value: new THREE.Matrix3() }, uEye: { value: V3() }, uHalo: { value: V3() }, uBub: { value: 0 }, uTrail: { value: Array.from({ length: 14 }, () => new THREE.Vector4(0, 0, 9, 1)) }, uSpl: { value: [new THREE.Vector4(0, 0, 9, 1), new THREE.Vector4(0, 0, 9, 1)] }, uRun: { value: 1 } }, final = mat(FINAL, fu);
  let dpr = 1, ready = false, last = null;
  // 셰이더는 뒤에서 준비한다. 끝날 때까지 화면은 멈추지 않고 CSS로 칠한 바다가 보인다
  const warm = new THREE.Scene(), box = new THREE.PlaneGeometry(1, 1), like = (v, f, o) => new THREE.ShaderMaterial({ vertexShader: v, fragmentShader: f, uniforms: {}, ...o });
  for (const m of [hull, final, like(CVERT, CFRAG, { side: THREE.DoubleSide }), like(PVERT, PFRAG, { transparent: true, depthWrite: false })]) warm.add(new THREE.Mesh(box, m));
  const go = () => { if (ready) return; ready = true; if (last) layout(last); canvas.classList.add('is-on'); }; R.compileAsync(warm, ortho).then(go, go); setTimeout(go, 8000);

  function layout(o0) { last = o0; const { w, h, ratio, win, radius, wells, s } = o0;
    dpr = ratio; hu.uRes.value.set(w, h); hu.uWin.value.set(...win); hu.uWr.value = radius; hu.uS.value = s; hu.uN.value = Math.min(24, wells.length); wells.slice(0, 24).forEach((k, i) => { hu.uWell.value[i].set(k[0], k[1], k[2], k[3]); hu.uWk.value[i].set(k[4], k[5] || 0); });
    // 창틀 나사를 둥근 네모 둘레에 고르게 박는다
    const o = 21 * s, X = win[0] - o, Y = win[1] - o, W = win[2] + o * 2, H = win[3] + o * 2, r = radius + o, per = 2 * (W + H) - 8 * r + Math.PI * 2 * r, n = Math.min(56, Math.max(16, Math.round(per / (86 * Math.max(s, 0.8))))), bolts = [];
    const at = (t) => { let L = t * per; const seg = [[W - 2 * r, (q) => [X + r + q, Y]], [Math.PI / 2 * r, (q) => [X + W - r + r * Math.sin(q / r), Y + r - r * Math.cos(q / r)]], [H - 2 * r, (q) => [X + W, Y + r + q]], [Math.PI / 2 * r, (q) => [X + W - r + r * Math.cos(q / r), Y + H - r + r * Math.sin(q / r)]], [W - 2 * r, (q) => [X + W - r - q, Y + H]], [Math.PI / 2 * r, (q) => [X + r - r * Math.sin(q / r), Y + H - r + r * Math.cos(q / r)]], [H - 2 * r, (q) => [X, Y + H - r - q]], [Math.PI / 2 * r, (q) => [X + r - r * Math.cos(q / r), Y + r - r * Math.sin(q / r)]]]; for (const [l, f] of seg) { if (L <= l) return f(L); L -= l; } return [X + r, Y]; };
    for (let i = 0; i < n; i++) { const q = at((i + 0.5) / n); bolts.push([q[0], q[1], 6 * s]); }
    hu.uB.value = bolts.length; bolts.forEach((b, i) => hu.uBolt.value[i].set(...b));
    const pw = Math.round(w * ratio), ph = Math.round(h * ratio); R.setSize(pw, ph, false);
    if (ready) for (const [i, t] of [tA, tB].entries()) { t.setSize(pw, ph); hu.uPass.value = i; quad.material = hull; R.setRenderTarget(t); R.render(fs, ortho); }
    rt.setSize(Math.max(2, Math.round(win[2] * ratio)), Math.max(2, Math.round(win[3] * ratio)));
    const asp = win[2] / win[3], ty = Math.min(1.15, Math.max(0.46, 0.5 / asp)); fu.uTan.value.set(ty * asp, ty); cam.fov = 2 * Math.atan(ty) * 180 / Math.PI; cam.aspect = asp; cam.updateProjectionMatrix();
    S.uL.value.set(Math.min(1.9, ty * asp * 1.5), Math.min(1.7, ty * 2.2), -0.5);
  }

  /* ---------- 창밖에 세우는 것 ---------- */
  const actors = new Map(), dummy = new THREE.Object3D();
  function build(id) {
    if (actors.has(id)) return actors.get(id);
    const m = MODELS[id], g = new THREE.Group(), body = new THREE.Group(), kind = id === 'jelly' ? 2 : id === 'shinkai' ? 3 : 0;
    const u = { ...S, uSwim: { value: V3(...m.swim) }, uMode: { value: m.mode }, uFlap: { value: V2(...(m.flap || [0, 0])) }, uPulse: { value: V2(...(m.pulse || [0, 0])) }, uSpec: { value: m.spec ?? 0.3 }, uSss: { value: m.sss || 0 }, uGlow: { value: V3(...(m.glow || [0, 0, 0])) }, uKind: { value: kind }, uFade: { value: 1 }, uBoost: { value: 1 }, uCalm: { value: 0.25 } };
    const mt = new THREE.ShaderMaterial({ vertexShader: CVERT, fragmentShader: CFRAG, uniforms: u, side: THREE.DoubleSide }); const mesh = new THREE.Mesh(m.make().geo(), mt); mesh.frustumCulled = false; body.add(mesh); body.scale.setScalar(m.scale); g.add(body);
    if (m.ground) { const gu = { ...u, uSpec: { value: 0 }, uKind: { value: 1 }, uMode: { value: 0 }, uSwim: { value: V3(0, 1, 1) }, uFlap: { value: V2() }, uPulse: { value: V2() } }, gm = new THREE.Mesh(ground(m.ground).geo(), new THREE.ShaderMaterial({ vertexShader: CVERT, fragmentShader: CFRAG, uniforms: gu, side: THREE.DoubleSide })); gm.frustumCulled = false; g.add(gm); }
    let puff = null;
    if (m.smoke || m.bubbles) { const n = m.smoke ? 54 : 26, geo = new THREE.InstancedBufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); geo.setIndex([0, 1, 2, 0, 2, 3]); const sd = new Float32Array(n * 3); for (let i = 0; i < n; i++) sd.set([i / n + Math.random() * 0.02, Math.random(), Math.random()], i * 3); geo.setAttribute('seed', new THREE.InstancedBufferAttribute(sd, 3)); geo.instanceCount = n;
      puff = new THREE.Mesh(geo, new THREE.ShaderMaterial({ vertexShader: PVERT, fragmentShader: PFRAG, uniforms: { ...S, uFrom: { value: V3() }, uK: { value: m.smoke ? 0 : 1 }, uFade: u.uFade }, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor })); puff.frustumCulled = false; puff.renderOrder = 5; scene.add(puff); }
    g.visible = false; scene.add(g); const a = { id, m, g, body, u, puff, seen: 0 }; actors.set(id, a); return a;
  }

  const M4 = new THREE.Matrix4();
  return {
    R, cam, S, fu, layout, build, actors, get tan() { return fu.uTan.value; },
    /** 창 안 좌표(-1~1)를 거리 z의 3D 점으로 */
    point(nx, ny, z = 6) { const v = V3(nx * fu.uTan.value.x * z, ny * fu.uTan.value.y * z, -z); return v.applyMatrix3(fu.uCam.value).add(cam.position); },
    project(v) { return v.clone().project(cam); },
    aim(p) { S.uD.value.copy(p).sub(S.uL.value).normalize(); },
    render() { if (!ready) return; cam.updateMatrixWorld(); fu.uCam.value.setFromMatrix4(M4.extractRotation(cam.matrixWorld)); fu.uEye.value.copy(cam.position); R.setRenderTarget(rt); R.setClearColor(0, 0); R.clear(); R.render(scene, cam); quad.material = final; R.setRenderTarget(null); R.render(fs, ortho); }
  };
}
