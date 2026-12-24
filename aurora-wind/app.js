import { $, clamp, lerp, damp, fitCanvas, pointIn, audio, loop, haptic, reduced, shader, savePNG } from '../lib/kit.js';

/* ---------- 태양풍 → 지자기 → 오로라 띠 ---------- */
const RE = 6371, D = Math.PI / 180;
/** 뉴얼 등(2008)의 경험식. v km/s, n 개/cm³, 자기장 bz nT(남쪽이 −). 자기장은 남북 성분만 있다고 본다. */
export const kpRaw = (v, n, bz) => 0.05 + 2.244e-4 * v ** (4 / 3) * Math.abs(bz) ** (2 / 3) * (bz < 0 ? 1 : 0) + 2.844e-6 * Math.sqrt(n) * v * v;
/** 오로라가 내려오는 자기위도. 미국 해양대기청 Kp 표(Kp 0에서 66.5도, 9에서 48.1도)를 곧은 선으로 이었다. */
export const edge = (kp) => 66.5 - 2.04 * kp;
export const magLat = (lat, lon) => Math.asin(Math.sin(lat * D) * Math.sin(80.8 * D) + Math.cos(lat * D) * Math.cos(80.8 * D) * Math.cos((lon + 72.7) * D)) / D;
const PLACES = [['노르웨이 트롬쇠', 69.65, 18.96], ['캐나다 옐로나이프', 62.45, -114.37], ['알래스카 페어뱅크스', 64.84, -147.72], ['스코틀랜드 에든버러', 55.95, -3.19], ['강원도 화천', 38.11, 127.71]].map(([n, a, o]) => ({ n, m: magLat(a, o) }));
/** 높이 h(km)에 있는 빛이 지구 곡면을 따라 s(km) 떨어져 있을 때 올려다보는 각 */
export const elevOf = (s, h) => { const g = Math.abs(s) / RE; return Math.atan2(Math.cos(g) - RE / (RE + h), Math.sin(g)) / D; };
const st = { v: 520, n: 6, b: -10, place: 2 }; let sky = {};
function calc() { const raw = kpRaw(st.v, st.n, st.b), kp = Math.min(9, raw), ph = PLACES[st.place].m, lat = edge(Math.min(raw, 11)), y0 = (lat - ph) * 111.2, base = Math.max(y0, -110), act = clamp(raw / 9), storm = clamp((raw - 4.5) / 4.5), lift = clamp((-st.b - 1) / 9); sky = { raw, kp, lat, y0, base, act, storm, lift, red: y0 > 900, el: y0 > 0 ? elevOf(y0, y0 > 900 ? 420 : 125) : 90, bright: 0.10 + 0.55 * act + 0.26 * storm + 0.12 * lift }; return sky; }

/* ---------- 셰이더 ---------- */
const cv = $('#gl'), gl = shader(cv, { preserveDrawingBuffer: true }); let W = 1, H = 1, T = null, P = null, q = 1, first = true;
const N3 = 'float h2(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}float fb(vec2 p){return n2(p)*.5+n2(p*2.03+9.)*.25+n2(p*4.1+3.)*.125+n2(p*8.3)*.0625;}';
// 위에서 내려다본 빛의 바닥 무늬. 가로 ±900km, 세로는 띠 남쪽 끝에서 −150~+750km
const MAP = `${N3}uniform float uT,uAct,uStorm,uBr;uniform vec4 uS[8];uniform sampler2D uW;
void main(){vec4 wq=texture(uW,uv);vec2 p=vec2(uv.x*1800.-900.,uv.y*900.-150.)-wq.xy*100.;float I=0.,E=0.;float sw=clamp(length(wq.zw)*.40+length(wq.xy)*.26-.05,0.,1.4),push=0.;for(int k=0;k<8;k++){float a=uS[k].z;if(a<0.)continue;float dx=p.x-(uS[k].x-a*46.),w=60.+a*42.,g=exp(-dx*dx/(w*w))*exp(-a*.36)*smoothstep(0.,.35,a);float gy=exp(-pow((p.y-uS[k].y)/210.,2.));sw+=g*gy;push+=g*gy*(26.*sin(dx*.055-a*3.1)+18.*sin(dx*.021+a*1.7));}
float f=.35+uAct*.9;p.x+=f*(34.*sin(p.y*.021+uT*.11)+22.*sin(p.y*.043-uT*.17));p.y+=push;
for(int i=0;i<4;i++){float fi=float(i),on=i==0?1.:smoothstep(.12+.17*fi,.34+.17*fi,uAct+sw*.3);float c=28.+fi*(62.+fi*30.)+f*(62.*(n2(vec2(p.x*.0042+fi*7.,uT*.035))-.5)*2.+20.*sin(p.x*.031+4.*n2(vec2(p.x*.009+fi*3.,uT*.07))+uT*.23+fi*2.));
float d=p.y-c,w=9.+fi*2.;float sh=exp(-d*d/(w*w))+.20*exp(-abs(d)/34.)*(.4+uAct);float arc=p.x+p.y*.4;
float ray=n2(vec2(arc*.052+fi*31.,uT*.5))*.55+n2(vec2(arc*.15+fi*17.,uT*.9))*.45;ray=mix(.72,pow(ray*1.45,2.1),clamp(.25+uAct*1.1+sw,0.,1.));float env=.35+1.05*smoothstep(.25,.75,n2(vec2(p.x*.0031+fi*5.,uT*.045+fi)));
float v=sh*ray*env*on*(1.-fi*.14);I+=v*(1.+sw*3.2);E+=v*(sw*1.35+uStorm*.18);}
I+=.028*uAct*smoothstep(-60.,60.,p.y)*smoothstep(520.,200.,p.y);o=vec4(I*uBr*smoothstep(900.,650.,abs(p.x)),E/max(I,.001),0,1);}`;
// 손으로 민 커튼: 늘어난 만큼 되돌아오며 옆으로 번지는 물결. xy는 밀린 거리(100km), zw는 그 빠르기
const WAV = `uniform sampler2D uW;uniform float uDt;uniform vec4 uA;uniform vec3 uP,uK;
void main(){vec2 e=vec2(1./192.,1./96.);vec4 s=texture(uW,uv);vec2 L=texture(uW,uv+vec2(e.x,0.)).xy+texture(uW,uv-vec2(e.x,0.)).xy+texture(uW,uv+vec2(0.,e.y)).xy+texture(uW,uv-vec2(0.,e.y)).xy-4.*s.xy;s.zw+=(L*330.-s.xy*4.2)*uDt;s.zw*=exp(-1.15*uDt);s.xy+=s.zw*uDt;
vec2 p=vec2(uv.x*1800.-900.,uv.y*900.-150.);if(uP.z>0.){vec2 b=uA.zw-uA.xy;float t=clamp(dot(p-uA.xy,b)/max(dot(b,b),1.),0.,1.),d=length(p-uA.xy-b*t);float g=exp(-d*d/(uP.z*uP.z));s.xy+=uP.xy*g;s.zw+=uP.xy*g*1.6;}
if(uK.z>0.){vec2 d=p-uK.xy;float r=length(d)+1.;s.zw-=d/r*uK.z*exp(-r*r/9000.)*min(1.,r/30.);}
s.xy=clamp(s.xy,-2.4,2.4);s.zw=clamp(s.zw,-9.,9.);o=s;}`;
const CAM = `uniform vec2 uRes;uniform mat3 uCam;uniform float uF,uOff;vec3 dirOf(vec2 u){vec2 s=(u*2.-1.)*vec2(uRes.x/uRes.y,1.)-vec2(0.,uOff);return uCam*normalize(vec3(s,uF));}`;
const AUR = `${N3}${CAM}uniform sampler2D uMap,uOld;uniform float uY0,uStorm,uSeed,uMix;const float R=6371.;
float ch(float z){return exp(1.-z-exp(-z));}
void main(){vec3 d=dirOf(uv);vec3 c=vec3(0);if(d.y>-.03){float se=max(d.y,.004),ce=sqrt(1.-se*se),e=asin(se);vec2 az=normalize(d.xz+1e-5);float j=fract(h2(gl_FragCoord.xy)+uSeed*.618);const int N=72;
for(int i=0;i<N;i++){float u=(float(i)+j)/float(N),h=90.+510.*pow(u,1.9),dh=510.*1.9*pow(u,.9)/float(N);float k=R*ce/(R+h);float s=R*(acos(k)-e);vec2 g=vec2(az.x,az.y)*s;vec2 m=vec2((g.x+900.)/1800.,(g.y-uY0+150.)/900.);if(m.x<0.||m.x>1.||m.y<0.||m.y>1.)continue;vec2 t=textureLod(uMap,m,0.).rg;if(t.r<.002)continue;float ds=dh/sqrt(max(1.-k*k,.0004));float E=clamp(t.g,0.,1.6);
float zg=(h-(116.-10.*E))/(h<116.?9.:21.);vec3 em=vec3(.16,1.,.42)*ch(zg)*1.05;em+=vec3(1.,.10,.13)*ch((h-(236.))/58.)*(.10+.60*uStorm)*(1.+.3*E);em+=(vec3(.98,.22,.62)*.9+vec3(.30,.25,1.)*.5)*ch((h-(98.-6.*E))/6.)*E*1.25;em+=vec3(.34,.22,.95)*ch((h-300.)/70.)*.10*uStorm;c+=em*t.r*ds;}
c*=.0165*exp(-.11/(se+.03));}
vec3 old=texture(uOld,uv).rgb;o=vec4(mix(old,c,uMix),1);}`;
const FIN = `${N3}${CAM}uniform sampler2D uA,uB;uniform float uT,uEye,uMag,uWarm;uniform vec3 uAv;uniform vec2 uPx;
vec3 aur(vec2 u){return texture(uA,u).rgb;}
vec3 proj(vec3 d){vec3 q=transpose(uCam)*d;vec2 s=q.xy/max(q.z,.001)*uF+vec2(0.,uOff);s/=vec2(uRes.x/uRes.y,1.);return vec3(s*.5+.5,q.z);}
float ridge(float a){return .035+.052*fb(vec2(a*3.1+4.,1.))+.026*n2(vec2(a*9.+2.,4.))+.055*exp(-pow((a+.62)*2.6,2.))+.012*n2(vec2(a*31.,7.));}
float tree(float a,float e,float c,float w,float hh,float s){float y=(e+.034)/hh;if(y<0.||y>1.)return 0.;float x=abs(a-c)/w,k=(1.-y);float z=fract(y*9.+h2(vec2(s,floor(y*9.)))*.3);float b=k*(.55+.45*(1.-z))+.02;b*=.82+.3*h2(vec2(floor(y*42.),s));return smoothstep(b,b-.10,x);}
void main(){vec3 d=dirOf(uv);float e=asin(clamp(d.y,-1.,1.)),a=atan(d.x,d.z);vec3 A=texture(uA,uv).rgb+texture(uB,uv).rgb*.35;A=max(mix(vec3(dot(A,vec3(.33,.40,.27))),A,1.42),0.);float mx=max(A.r,max(A.g,A.b));A/=sqrt(1.+mx*mx/1.15);vec3 skyc=mix(vec3(.012,.034,.058),vec3(.0025,.008,.022),smoothstep(0.,1.,d.y))+vec3(.012,.020,.024)*exp(-max(d.y,0.)*9.);
// 별
vec3 sc=vec3(0);{vec3 ab=abs(d);float m=max(ab.x,max(ab.y,ab.z));vec3 qd=d/m;vec2 uvv=ab.x==m?qd.yz+vec2(3.,0.)*sign(d.x):ab.y==m?qd.xz+vec2(0.,7.):qd.xy+vec2(0.,13.)*sign(d.z);for(int l=0;l<2;l++){float s=l==0?26.:62.;vec2 g=uvv*s,id=floor(g),f=fract(g);float r=h2(id+float(l)*51.);if(r>.80){vec2 c=.25+.5*vec2(h2(id+7.),h2(id+11.));float mg=pow(h2(id+3.),11.)*2.6+.05;float px=1.5/(uRes.y*uF)*s*(.8+pow(h2(id+3.),9.)*.8);float dd=length(f-c);sc+=mg*exp(-dd*dd/(px*px))*mix(vec3(1.,.86,.7),vec3(.75,.88,1.),h2(id+19.))*(.85+.15*sin(uT*3.+r*60.));}}}
sc*=smoothstep(.02,.35,d.y);vec3 col=skyc+A+sc*(1.-clamp(dot(A,vec3(.6)),0.,.8));
float rg=ridge(a);vec3 amb=vec3(.014,.030,.050)+uAv*.42;float aa=1.5/(uRes.y*uF);
if(d.y<.30){float mt=smoothstep(rg+aa,rg-aa,e);if(mt>0.){float sl=(ridge(a+.012)-ridge(a-.012))*18.;float snow=fb(vec2(a*38.,e*150.+a*22.));vec3 mc=amb*(.62+.55*clamp(sl+.4,0.,1.5))*(.55+.75*snow);mc=mix(mc,skyc*.8+uAv*.2,.28);col=mix(col,mc,mt);}
// 숲 띠
float fh=.010+.016*n2(vec2(a*60.,2.))+.008*n2(vec2(a*170.,5.));float ft=smoothstep(fh,fh-aa*2.,e+.0)*step(-.02,e);col=mix(col,amb*.17,ft*step(e,rg));}
if(d.y<.0){float t=5./max(-d.y,.0005);vec2 p=d.xz*t;float far=exp(-t*.0022);
// 호수
float sh=length((p-vec2(-14.,64.))/vec2(82.,42.))+.12*(n2(p*.045)-.5)+.05*(n2(p*.21)-.5);float lk=smoothstep(1.,.985,sh);
float n=fb(p*.14),nn=fb(p*.14+vec2(.3,0.)),n5=n2(p*3.);vec3 snow=(vec3(.032,.060,.095)+uAv*.62)*mix(1.,.62+.75*n+(n-nn)*2.8,exp(-t*.007))*(1.+(n5-.5)*.16*exp(-t*.05));snow+=step(.985,h2(floor(p*22.)))*uAv*.7*exp(-t*.05);snow=mix(skyc*.6+uAv*.25+.008,snow,far);
vec3 rd=vec3(d.x,-d.y*2.1,d.z);float wv=(n2(vec2(p.x*.7,p.y*.14+uT*.35))-.5)*.022;rd=normalize(rd+vec3(wv*.4,wv,0.));vec3 pj=proj(rd);vec3 rf=mix(uAv*1.0,aur(clamp(pj.xy,0.,1.)),smoothstep(-.02,.04,min(min(pj.x,1.-pj.x),min(pj.y,1.-pj.y)))*step(0.,pj.z));float re=asin(rd.y);float rm=step(re,ridge(atan(rd.x,rd.z)));vec3 lake=mix(rf*.78+skyc*.8,amb*.20,rm);lake=mix(lake,snow*.8,.10+.10*smoothstep(.55,.7,fb(p*.06)));
col=mix(snow,lake,lk);
// 오두막 불빛이 눈에 번진다
vec2 cp=p-vec2(64.,88.);col+=vec3(1.,.52,.18)*uWarm*.55*exp(-dot(cp,cp)*.0022)*(.6+.8*n)*(1.-lk);}
// 오두막과 나무 (방향 좌표에서 그린다)
{float cx=.60,x=a-cx,y=e+.044;float wall=step(abs(x),.060)*step(0.,y)*step(y,.040);float rf=.040+.036*(1.-abs(x)/.078);float roof=step(abs(x),.078)*step(.036,y)*smoothstep(rf+aa,rf-aa,y);float ch2=step(abs(x-.036),.006)*step(.05,y)*step(y,.088);float logs=.7+.3*smoothstep(.1,.35,abs(fract(y*130.)-.5));
col=mix(col,vec3(.040,.026,.02)*logs+uAv*.05,max(wall,ch2));float win=step(abs(abs(x+.004)-.030),.0135)*step(abs(y-.0215),.0095);float bar=step(.0014,abs(abs(abs(x+.004)-.030)))*step(.0012,abs(y-.0215));col=mix(col,vec3(1.55,.80,.27)*uWarm*(.75+.5*y/.03)*mix(.25,1.,bar),win);col=mix(col,(vec3(.05,.09,.135)+uAv*.8)*(.75+.35*n2(vec2(x*160.,y*160.))),roof*step(.014*0.+rf-.017,y));col=mix(col,vec3(.03,.022,.02),roof*step(y,rf-.017)*(1.-wall));
for(int i=0;i<3;i++){float k=fract(uT*.045+float(i)/3.);vec2 s=vec2(x-.036-k*.045-.008*sin(k*9.+uT*.4),y-.088-k*.10);float r=.006+k*.022;col+=(uAv*.6+vec3(.10,.09,.08))*exp(-dot(s,s)/(r*r))*(1.-k)*.55;}
float tr=0.,tw=0.;for(int i=0;i<13;i++){float fi=float(i),r=h2(vec2(fi,3.)),c=i<6?-.98+fi*.105+r*.05:.74+(fi-6.)*.095+r*.05;float hh=.12+.17*h2(vec2(fi,8.));float v=tree(a,e,c,hh*.23,hh,fi);tr=max(tr,v);}
if(tr>0.){float sn=smoothstep(.46,.72,n2(vec2(a*210.,e*330.))+.22*(fract((e+.034)*60.)));vec3 tc=mix(vec3(.006,.014,.018)+uAv*.05,vec3(.03,.055,.085)+uAv*.45,sn*.75);col=mix(col,tc,tr);}}
// 맨눈: 어두운 곳에서는 색을 거의 못 느낀다
float L=dot(col,vec3(.25,.62,.13));vec3 ey=mix(vec3(L)*vec3(.80,.92,.98),col,smoothstep(.18,1.1,L)*.42+.10)*.62;col=mix(col,ey,uEye);
col=1.-exp(-col*1.6);col=pow(col,vec3(1./2.05));col=mix(col,col*col*(3.-2.*col),.72);col=max(mix(vec3(dot(col,vec3(.3,.55,.15))),col,1.14),0.)*(1.-.22*dot(uv-.5,uv-.5)*2.);col+=(h2(gl_FragCoord.xy+fract(uT)*77.)-.5)*.016;o=vec4(col,1);}`;
const BLUR = 'uniform sampler2D uTex;uniform vec2 uD;void main(){vec3 c=vec3(0);float w=0.;for(int i=-6;i<=6;i++){float k=exp(-float(i*i)/14.);c+=k*texture(uTex,uv+uD*float(i)).rgb;w+=k;}o=vec4(c/w,1);}';
const view = fitCanvas(cv, { maxDpr: 1.75, onResize: (w, h) => { W = w; H = h; mk(); } });
function mk() { if (!gl) return; P ||= { w: gl.program(WAV), m: gl.program(MAP), a: gl.program(AUR), b: gl.program(BLUR), f: gl.program(FIN) }; const G = gl.gl; if (T) for (const t of [T.o1, T.o2, T.b1, T.b2]) { G.deleteTexture(t.tex); G.deleteFramebuffer(t.fb); } const s = Math.min(0.6, Math.sqrt(420000 / (W * H))) * q, w = Math.round(W * s), h = Math.round(H * s), o = { f: gl.float }; T = { w1: T?.w1 || gl.target(192, 96, o), w2: T?.w2 || gl.target(192, 96, o), m: T?.m || gl.target(1024, 512, o), av: T?.av || gl.target(8, 4, o), o1: gl.target(w, h, o), o2: gl.target(w, h, o), b1: gl.target(w >> 2, h >> 2, o), b2: gl.target(w >> 2, h >> 2, o) }; first = true; }

/* ---------- 시선 ---------- */
const cam = { yaw: -0.02, pitch: 0.36, ty: -0.02, tp: 0.36 }; let tm = 12, surges = [], still = 0, eye = false, ek = 0;
const F = () => (H > W ? 1.35 : 1.28);
const OFF = () => (W < 721 ? 0.24 : 0.06);
function mat() { const { yaw: a, pitch: b } = cam, f = [Math.sin(a) * Math.cos(b), Math.sin(b), Math.cos(a) * Math.cos(b)], r = [Math.cos(a), 0, -Math.sin(a)], u = [-Math.sin(a) * Math.sin(b), Math.cos(b), -Math.cos(a) * Math.sin(b)]; return [...r, ...u, ...f]; }
function dirAt(x, y) { const m = mat(), sx = (2 * x - W) / H, sy = (H - 2 * y) / H - OFF(), l = Math.hypot(sx, sy, F()); return [0, 1, 2].map((i) => (m[i] * sx + m[3 + i] * sy + m[6 + i] * F()) / l); }
/** 누른 방향이 높이 115km에서 만나는 곳에 부풀어 오르는 빛을 놓는다 */
function surge(x, y) {
  const d = dirAt(x, y); if (d[1] < 0.02) return false; const e = Math.asin(d[1]), s = RE * (Math.acos(RE * Math.cos(e) / (RE + 115)) - e), l = Math.hypot(d[0], d[2]) || 1, gx = d[0] / l * s, gy = clamp(d[2] / l * s - sky.base, 0, 420); if (sky.raw < 1.2) { msg('태양풍이 너무 잔잔해요. 자기장을 남쪽으로 바꿔 보세요.'); return false; }
  surges.push({ x: clamp(gx, -800, 800), y: gy, t: 0 }); if (surges.length > 8) surges.shift(); kick = [clamp(gx, -800, 800), d[2] / l * s - sky.base, 5]; charge = Math.min(1, charge + 0.12); buzz(10); const p = clamp(d[0], -1, 1); [0, 7, 12, 16].forEach((n, i) => audio.tone({ freq: 196 * 2 ** ((n + (x / W * 5 | 0) * 2) / 12), at: audio.now + i * 0.11, dur: 2.6, attack: 0.5, gain: 0.05, type: 'sine', send: 0.8, pan: p })); audio.noise({ dur: 1.1, gain: 0.10, freq: 700, slideTo: 2600, q: 0.8, send: 0.6, pan: p }); return true;
}
const buzz = (m) => { if (navigator.userActivation?.hasBeenActive !== false) haptic(m); };

/* ---------- 문지르기: 커튼이 손끝을 따라 휜다 ---------- */
let kick = null, stroke = null, charge = 0, blow = 0, rub = 0, said = 0; const PENTA = [0, 2, 4, 7, 9];
/** 화면의 한 점을 지나는 눈길이 높이 h(km)에서 만나는 바닥 자리 */
function spot(x, y, h) { const d = dirAt(x, y), e = Math.asin(Math.max(d[1], 0.03)), s = RE * (Math.acos(RE * Math.cos(e) / (RE + h)) - e), l = Math.hypot(d[0], d[2]) || 1; return [d[0] / l * s, d[2] / l * s - sky.base]; }
const canRub = (x, y) => { const d = dirAt(x, y); return d[1] > 0.03 && sky.raw >= 1.2; };
function rubTo(p, q2) {
  const a = spot(p.x, p.y, 115), b = spot(q2.x, q2.y, 115), c = spot(q2.x, q2.y, 330); let dx = b[0] - a[0], dy = b[1] - a[1]; const m = Math.hypot(dx, dy), k = Math.min(1, 120 / (m || 1)); dx *= k; dy *= k; const px = Math.hypot(q2.x - p.x, q2.y - p.y); stroke = stroke ? { a: [...b, ...c], d: [stroke.d[0] + dx, stroke.d[1] + dy] } : { a: [...b, ...c], d: [dx, dy] };
  rub += px; charge = Math.min(1, charge + px / Math.min(2200, W * 2.6)); if (!said) { said = 1; msg('빛의 커튼이 손끝을 따라 휘어요. 화면 끝으로 끌면 그쪽 하늘이 더 보여요.'); } else if (said === 1 && charge > 0.5) { said = 2; msg('하늘이 점점 밝아져요. 계속 문질러 보세요.'); }
  if (rub > 46) { rub = 0; const u = clamp(q2.x / W), n = Math.floor(u * 10), f = 294 * 2 ** ((PENTA[n % 5] + 12 * (n / 5 | 0)) / 12), pn = u * 1.6 - 0.8, v = 1 - clamp(q2.y / H) * 0.6; audio.tone({ freq: f, type: 'sine', dur: 1.7, attack: 0.03, gain: 0.075 * v, send: 0.9, pan: pn }); audio.tone({ freq: f * 2.005, type: 'sine', dur: 0.9, attack: 0.02, gain: 0.028 * v, send: 0.9, pan: pn }); buzz(4); }
  if (charge >= 1 && blow <= 0) breakup();
}
/** 잔뜩 밝아진 띠가 한꺼번에 터지며 하늘을 덮는다 */
function breakup() { charge = 0; blow = 9; said = 3; buzz([20, 40, 60]); msg('하늘이 한꺼번에 밝아졌어요. 진짜 오로라도 조용하던 띠가 갑자기 터지듯 춤출 때가 있어요.'); for (let i = 0; i < 4; i++) surges.push({ x: -520 + i * 340 + Math.random() * 80, y: 60 + Math.random() * 260, t: -i * 0.22 }); while (surges.length > 8) surges.shift(); if (!audio.ctx) return; [73.4, 110, 146.8, 220, 293.7, 370, 440, 587.3].forEach((f, i) => audio.tone({ freq: f, type: i < 3 ? 'triangle' : 'sine', at: audio.now + i * 0.13, dur: 6.5 - i * 0.3, attack: 0.9, gain: 0.10 / (1 + i * 0.16), send: 0.8, pan: (i % 2 ? 1 : -1) * i * 0.09 })); audio.noise({ dur: 4.5, gain: 0.22, freq: 260, slideTo: 1900, q: 0.6, send: 0.7 }); }

/* ---------- 사진 여섯 장 ---------- */
const deg = () => cam.pitch / D, facing = () => Math.cos(cam.yaw) > 0.35, seen = () => sky.raw > 1.2 && (sky.y0 < 0 || sky.el > 1), hot = () => surges.some((s) => s.t > 0.2 && s.t < 3.6);
const vf = () => Math.atan(1 / F()) / D, inView = (el) => el > deg() - vf() && el < deg() + vf();
const SHOT = [
  ['arc', '조용한 초록 띠', '잔잔한 밤(Kp 3 이하)이면 띠가 북쪽에 머물러요. 에든버러에서 북쪽 낮은 하늘을 보세요.', () => sky.kp <= 3 && sky.y0 > 0 && seen() && facing() && inView(sky.el) && !sky.red],
  ['pink', '분홍 아랫단', '하늘을 눌러 빛이 부푼 순간을 찍으세요. 센 입자가 더 깊이 내려와 질소가 분홍빛을 내요.', () => hot() && sky.kp >= 3.5 && deg() > 5],
  ['red', '붉은 윗자락', 'Kp 7이 넘는 폭풍에서 높은 하늘을 보세요. 고도 200km 위의 산소는 붉게 빛나요.', () => sky.kp >= 7 && !sky.red && deg() > 15 && seen()],
  ['corona', '머리 위 왕관', '오로라 띠가 머리 위로 내려온 밤에 고개를 끝까지 들어 보세요.', () => deg() > 66 && sky.y0 < 20 && sky.raw > 2],
  ['lake', '호수에 비친 빛', '밝은 밤에 시선을 낮춰 호수를 함께 담아 보세요.', () => deg() < 14 && facing() && seen() && sky.kp >= 4 && !sky.red],
  ['korea', '강원도의 붉은 하늘', '아주 센 폭풍이면 화천에서도 북쪽 지평선 위가 붉어져요. 2024년 5월에 실제로 찍혔어요.', () => st.place === 4 && sky.raw >= 9.5 && facing() && deg() < 45]
];
let got = new Set(); try { const b = JSON.parse(localStorage.getItem('wonderlab:v1'))?.['aurora-wind']?.best; if (Array.isArray(b?.shots)) got = new Set(b.shots.filter((k) => SHOT.some((s) => s[0] === k))); } catch { /* 새로 시작 */ }
const prints = {}; SHOT.forEach(([k, n, h]) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'print'; b.innerHTML = `<canvas aria-hidden="true"></canvas><span>${n}</span>`; b.onclick = () => { if (prints[k].full) { savePNG(prints[k].full, `aurora-${k}`); msg('찍은 사진을 저장했어요.'); } else msg(h); }; $('#line').append(b); const c = b.firstChild; c.width = 212; c.height = 100; prints[k] = { b, c }; blank(k); });
function blank(k) { const x = prints[k].c.getContext('2d'); x.fillStyle = got.has(k) ? '#3c6f6b' : '#9db0b4'; x.fillRect(0, 0, 212, 100); x.fillStyle = got.has(k) ? 'rgba(170,240,200,.5)' : 'rgba(255,255,255,.35)'; ({ arc: () => { x.beginPath(); x.ellipse(106, 118, 120, 72, 0, 0, 7); x.ellipse(106, 122, 120, 58, 0, 0, 7); x.fill('evenodd'); }, pink: () => { for (let i = 0; i < 26; i++) x.fillRect(8 + i * 7.6, 22 + 12 * Math.sin(i * 0.5), 5, 48); }, red: () => { for (let i = 0; i < 26; i++) x.fillRect(8 + i * 7.6, 4, 5, 34 + 10 * Math.sin(i * 0.4)); }, corona: () => { for (let i = 0; i < 24; i++) { x.save(); x.translate(106, 50); x.rotate(i * 0.262); x.fillRect(10, -2, 44, 4); x.restore(); } }, lake: () => { x.fillRect(0, 50, 212, 3); for (let i = 0; i < 26; i++) { x.fillRect(8 + i * 7.6, 18, 5, 28); x.fillRect(8 + i * 7.6, 58, 5, 20); } }, korea: () => { x.beginPath(); x.moveTo(0, 100); for (let i = 0; i <= 212; i += 6) x.lineTo(i, 72 - 14 * Math.abs(Math.sin(i * 0.03)) - 5 * Math.sin(i * 0.11)); x.lineTo(212, 100); x.fill(); } })[k]?.(); prints[k].b.classList.toggle('is-on', got.has(k)); }
function shoot() {
  audio.ensure(); document.body.classList.remove('is-flash'); void document.body.offsetWidth; document.body.classList.add('is-flash'); audio.noise({ dur: 0.05, gain: 0.25, freq: 2600 }); audio.noise({ at: audio.now + 0.11, dur: 0.06, gain: 0.2, freq: 1500 }); haptic(14);
  const hit = SHOT.filter(([k, , , ok]) => ok() && !eye).sort((a, b) => got.has(a[0]) - got.has(b[0]))[0]; if (!hit) { msg(eye ? '맨눈 보기를 끄고 찍어 보세요. 카메라는 빛을 오래 모아 색이 더 진해요.' : !seen() ? '오로라가 보이지 않는 밤이에요. 자기장을 남쪽으로 당겨 보세요.' : '찰칵. 목록의 사진을 누르면 찍는 방법을 알려 드려요.'); return null; }
  const [k, n] = hit, f = document.createElement('canvas'), nw = !got.has(k); f.width = cv.width; f.height = cv.height; f.getContext('2d').drawImage(cv, 0, 0); got.add(k); blank(k); prints[k].full = f; const s = Math.min(f.width, f.height * 2.12), x = prints[k].c.getContext('2d'), hh = s / 2.12; x.drawImage(f, (f.width - s) / 2, clamp(k === 'lake' ? f.height * 0.62 - hh / 2 : k === 'korea' ? f.height * 0.5 - hh / 2 : f.height * 0.4 - hh / 2, 0, f.height - hh), s, hh, 0, 0, 212, 100); prints[k].b.scrollIntoView?.({ block: 'nearest', inline: 'center', behavior: reduced() ? 'auto' : 'smooth' });
  msg(nw ? `'${n}'을 담았어요. ${got.size}/6${got.size === 6 ? ' 여섯 장을 모두 모았어요.' : ''}` : `'${n}'을 새로 찍었어요. 사진을 누르면 저장돼요.`); if (nw) { [0, 4, 7, 11].forEach((s2, i) => audio.tone({ freq: 392 * 2 ** (s2 / 12), at: audio.now + 0.25 + i * 0.12, dur: 1.4, gain: 0.045, send: 0.7 })); window.WonderLab?.record({ shots: [...got], n: got.size }, () => true); } return k;
}

/* ---------- 조작 ---------- */
function msg(t) { $('#msg').textContent = t; }
function paint() {
  calc(); $('#v').value = st.v; $('#n').value = st.n; $('#b').value = st.b; $('#vv').textContent = `초속 ${st.v}km`; $('#vn').textContent = `${st.n}개/cm³`; $('#vb').textContent = st.b === 0 ? '0' : `${st.b < 0 ? '남쪽' : '북쪽'} ${Math.abs(st.b)}nT`;
  const { kp, y0, el, lat } = sky, where = sky.raw < 1.2 ? '오늘은 거의 보이지 않아요' : y0 < 20 ? '머리 위까지 덮었어요' : el < 1 ? '지평선 아래에 있어요' : sky.red ? '아주 먼 북쪽, 붉은 윗부분만 보여요' : `북쪽 하늘 ${Math.round(el)}도 높이부터 보여요`; $('#read').innerHTML = `<b>Kp ${kp.toFixed(1)}</b> 자기위도 ${Math.round(lat)}도까지 내려온 오로라, 여기는 ${Math.round(PLACES[st.place].m)}도<br>${where}`;
}
for (const k of ['v', 'n', 'b']) $(`#${k}`).oninput = (e) => { st[k] = +e.target.value; paint(); if (k === 'b') msg(st.b >= 0 ? '자기장이 북쪽을 향하면 지구 자기장이 문을 닫아 오로라가 약해져요.' : st.b < -14 ? '남쪽 자기장이 세지면 띠가 남쪽으로 내려오고 붉은빛이 늘어요.' : '자기장이 남쪽을 향할수록 태양풍의 힘이 더 많이 들어와요.'); };
PLACES.forEach((p, i) => $('#place').add(new Option(p.n, i))); $('#place').value = st.place; $('#place').onchange = (e) => { st.place = +e.target.value; paint(); first = true; msg(st.place === 4 ? '화천의 자기위도는 약 29도예요. 웬만한 폭풍으로는 보이지 않아요.' : `${PLACES[st.place].n} 근처의 하늘이에요. 풍경은 상상으로 그렸어요.`); };
$('#b-eye').onclick = (e) => { eye = !eye; e.currentTarget.setAttribute('aria-pressed', eye); msg(eye ? '약한 오로라는 맨눈에 희끄무레하게 보여요. 색을 느끼는 세포가 어두운 곳에서 둔하거든요.' : '카메라가 오래 모은 빛으로 봐요.'); };
$('#b-shot').onclick = shoot; audio.bindMute($('#b-mute'));
let dr = null, wind = null; function breeze() { const c = audio.ctx; if (!c || wind) return; const b = c.createBuffer(1, c.sampleRate * 4, c.sampleRate), d = b.getChannelData(0); let l = 0; for (let i = 0; i < d.length; i++) { l = l * 0.985 + (Math.random() * 2 - 1) * 0.05; d[i] = l * 1.6; } for (let i = 0; i < 4000; i++) d[i] = lerp(d[d.length - 4000 + i], d[i], i / 4000); const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), o = c.createOscillator(), og = c.createGain(); s.buffer = b; s.loop = true; f.type = 'bandpass'; f.frequency.value = 420; f.Q.value = 0.8; g.gain.value = 0; g.gain.setTargetAtTime(0.22, c.currentTime, 2); o.frequency.value = 0.07; og.gain.value = 190; o.connect(og).connect(f.frequency); s.connect(f).connect(g).connect(audio.master); s.start(); o.start(); wind = g; }
cv.addEventListener('pointerdown', (e) => { audio.ensure(); breeze(); if (dr) return; try { cv.setPointerCapture(e.pointerId); } catch { /* 끝난 포인터 */ } const p = pointIn(cv, e); dr = { id: e.pointerId, p, m: 0, rub: canRub(p.x, p.y) }; });
const lim = () => { cam.tp = clamp(cam.tp, -0.12, 1.53); };
cv.addEventListener('pointermove', (e) => { if (dr?.id !== e.pointerId) return; const p = pointIn(cv, e), dx = p.x - dr.p.x, dy = p.y - dr.p.y; dr.m += Math.abs(dx) + Math.abs(dy); const p0 = dr.p; dr.p = p; if (dr.m > 6 && dr.rub) rubTo(p0, p); else if (dr.m > 6) { cam.ty -= dx * 2 / H / F() / Math.max(0.45, Math.cos(cam.pitch)); cam.tp += dy * 2 / H / F(); lim(); } });
cv.addEventListener('pointerup', (e) => { if (dr?.id !== e.pointerId) return; if (dr.m <= 6) surge(dr.p.x, dr.p.y); dr = null; }); cv.addEventListener('pointercancel', () => { dr = null; });
cv.addEventListener('keydown', (e) => { const m = { ArrowLeft: [-0.09, 0], ArrowRight: [0.09, 0], ArrowUp: [0, 0.07], ArrowDown: [0, -0.07] }[e.key]; if (m) { e.preventDefault(); cam.ty += m[0]; cam.tp += m[1]; lim(); } else if (e.key === 'Enter') { audio.ensure(); surge(W / 2, H * 0.4); } else if (e.key === ' ') { e.preventDefault(); shoot(); } });

/* ---------- 그리기 ---------- */
let sm = null, ms = 0, slow = 0, seed = 0, av = [0.02, 0.06, 0.04];
function render(_, dt) {
  const calm = reduced(); tm += dt * (calm ? 0.25 : 0.6 + sky.act * 1.3 + (blow > 0 ? 1.1 * clamp(blow / 5) : 0)); for (const s of surges) s.t += dt; surges = surges.filter((s) => s.t < 9); const p0 = [cam.yaw, cam.pitch]; cam.yaw = damp(cam.yaw, cam.ty, 12, dt); cam.pitch = damp(cam.pitch, cam.tp, 12, dt); const mv = Math.hypot(cam.yaw - p0[0], cam.pitch - p0[1]); still = mv > 0.0008 || stroke || blow > 0 ? 0 : still + 1;
  if (dr?.rub && dr.m > 6) { const u = dr.p.x / W, v = dr.p.y / H, e = (t) => clamp(t) ** 1.3 * 0.95 * dt; cam.ty += e((u - 0.84) / 0.16) - e((0.16 - u) / 0.16); cam.tp += e((0.20 - v) / 0.20) - e((v - (W < 721 ? 0.54 : 0.70)) / 0.12) * 0.8; lim(); }
  charge = Math.max(0, charge - dt * 0.035); blow = Math.max(0, blow - dt); const bl = blow > 0 ? clamp((9 - blow) / 0.9) * clamp(blow / 5) : 0, glow = charge * 0.45 + bl * (calm ? 0.5 : 1);
  const tg = { y0: sky.base, act: sky.act, storm: sky.storm, bright: sky.raw < 1.2 ? 0.02 : sky.bright }; sm ||= { ...tg }; for (const k in tg) sm[k] = first ? tg[k] : damp(sm[k], tg[k], 2.2, dt); ek = damp(ek, eye ? 1 : 0, 5, dt); if (!gl) return;
  for (let i = 0; i < 2; i++) { const s = i ? null : stroke, ds = s ? s.d.map((v) => v / 100) : [0, 0]; gl.draw(P.w, { uW: T.w1, uDt: Math.min(dt, 0.034) / 2 * (calm ? 0.6 : 1), uA: s ? s.a : [0, 0, 0, 0], uP: s ? [ds[0], ds[1], 105] : [0, 0, -1], uK: !i && kick ? kick : [0, 0, -1] }, T.w2); [T.w1, T.w2] = [T.w2, T.w1]; } stroke = kick = null;
  const S = new Float32Array(32).fill(-1); surges.forEach((s, i) => S.set([s.x, s.y, s.t, 0], i * 4)); gl.draw(P.m, { uW: T.w1, uT: tm, uAct: clamp(sm.act + bl * 0.3), uStorm: clamp(sm.storm + bl * 0.5), uBr: sm.bright * (1 + glow * 0.6), uS: S }, T.m);
  const c = { uRes: [W, H], uCam: mat(), uF: F(), uOff: OFF() }; seed = (seed + 1) % 64; const mix = first ? 1 : still < 2 ? clamp(0.42 + mv * 30, 0.42, 1) : 0.16; gl.draw(P.a, { ...c, uMap: T.m, uOld: T.o1, uY0: sm.y0, uStorm: clamp(sm.storm + bl * 0.55), uSeed: seed, uMix: mix }, T.o2); [T.o1, T.o2] = [T.o2, T.o1]; first = false;
  gl.draw(P.b, { uTex: T.o1, uD: [1.4 / T.b1.w, 0] }, T.b2); gl.draw(P.b, { uTex: T.b2, uD: [0, 1.4 / T.b1.h] }, T.b1);
  // 눈밭을 비추는 빛: 하늘 밝기를 어림한다
  const near = sm.y0 < 900 ? clamp(1.05 - Math.max(0, sm.y0) / 900) : 0, sg = surges.reduce((s, q2) => s + Math.exp(-q2.t * 0.4), 0), k = sm.bright * near * (1 + glow * 0.7), tv = [k * (0.05 + 0.20 * sm.storm + sg * 0.05), k * (0.26 + sg * 0.13), k * (0.13 + sg * 0.10)]; av = av.map((v, i) => damp(v, tv[i], 4, dt));
  gl.draw(P.f, { ...c, uA: T.o1, uB: T.b1, uT: calm ? 5 : tm, uEye: ek, uAv: av, uWarm: 0.95 + 0.05 * Math.sin(tm * 2.3) });
  ms = lerp(ms, dt * 1000, 0.05); if (ms > 25) { slow += dt; if (slow > 1.5 && q > 0.5) { q *= 0.8; mk(); slow = 0; } } else slow = 0;
}
paint(); surges.push({ x: -40, y: 130, t: 0.1 }, { x: 220, y: 300, t: 0.8 }); msg('오로라를 손끝으로 문질러 보세요. 빛의 커튼이 따라 휘고, 톡 누르면 부풀어요.'); if (!gl) msg('이 브라우저에서는 밤하늘을 그릴 수 없어요.'); loop({ render }).start();
window.__lab = { kpRaw, edge, magLat, elevOf, PLACES, cam, st, set(o) { Object.assign(st, o); $('#place').value = st.place; paint(); }, look(y, p) { cam.ty = y; cam.tp = p; }, get state() { return { ...sky, got: [...got], surges: surges.length, charge, blow, ms, q, pitch: deg() }; } };
