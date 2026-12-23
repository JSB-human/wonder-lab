import { $, clamp, lerp, damp, fitCanvas, audio, loop, haptic, reduced, shader } from '../lib/kit.js';

/* ---------- 해의 위치 ----------
 * 미국 해군천문대가 공개한 간이식(1950~2050년 ±1′). 진태양시 = 시계 + 4분×(경도 − 표준 경도) + 균시차 */
const R = Math.PI / 180, DAY = 864e5, HANYANG = 37 + 39 / 60 + 15 / 3600; // 18세기 앙부일구에 새겨진 한양 북극고도 37도 39분 15초
const CITY = [['서울', 37.566, 126.978, 9], ['제주', 33.499, 126.531, 9], ['삿포로', 43.062, 141.354, 9], ['싱가포르', 1.29, 103.85, 8], ['런던', 51.507, -0.128, 0], ['시드니', -33.869, 151.209, 10]];
function sun(ms) { const d = (ms - Date.UTC(2000, 0, 1, 12)) / DAY, g = (357.529 + 0.98560028 * d) * R, q = 280.459 + 0.98564736 * d, L = (q + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * R, e = (23.439 - 3.6e-7 * d) * R, ra = Math.atan2(Math.cos(e) * Math.sin(L), Math.cos(L)) / R; let eot = (q - ra) % 360; if (eot > 180) eot -= 360; if (eot < -180) eot += 360; return { dec: Math.asin(Math.sin(e) * Math.sin(L)) / R, lam: ((L / R) % 360 + 360) % 360, eot: eot * 4 }; }
const frame = (lat) => ({ N: [0, Math.sin(lat * R), Math.cos(lat * R)], M: [0, Math.cos(lat * R), -Math.sin(lat * R)] }); // x 동, y 위, z 북
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
/** 시간각 h(도, 오후가 +)와 적위로 본 해의 방향 */
const sunDir = (lat, h, dec) => { const { N, M } = frame(lat), c = Math.cos(dec * R); return [0, 1, 2].map((i) => Math.sin(dec * R) * N[i] + c * (Math.cos(h * R) * M[i] + Math.sin(h * R) * (i === 0 ? -1 : 0))); };
/** 그 방향의 그림자를 위도 lat용 눈금에서 읽은 값 */
const readDial = (lat, s) => { const { N, M } = frame(lat); return { dec: Math.asin(clamp(dot(s, N), -1, 1)) / R, h: Math.atan2(-s[0], dot(s, M)) / R }; };

const TERM = ['동지', '소한', '대한', '입춘', '우수', '경칩', '춘분', '청명', '곡우', '입하', '소만', '망종', '하지', '소서', '대서', '입추', '처서', '백로', '추분', '한로', '상강', '입동', '소설', '대설']; // 황경 270도부터 15도씩
const LINE = Array.from({ length: 13 }, (_, i) => Math.asin(Math.sin(23.44 * R) * Math.sin((i * 15 - 90) * R)) / R), lineName = (i) => (i === 0 || i === 12 ? TERM[i] : `${TERM[i]}·${TERM[24 - i]}`);
const SI = ['자', '축', '인', '묘', '진', '사', '오', '미', '신', '유', '술', '해'], GAK = ['초각', '1각', '2각', '3각'];
/** 시헌력(1653년 시행)의 시각: 하루 12시, 한 시는 초·정으로 나누고 한 각은 15분 */
const sigak = (m) => { m = ((m % 1440) + 1440) % 1440; const k = Math.floor((m + 60) / 60) % 24; return `${SI[k >> 1]}시 ${k % 2 ? '정' : '초'} ${GAK[Math.floor((m % 60) / 15)]}`; };
const hm = (m) => { m = Math.round(((m % 1440) + 1440) % 1440) % 1440; return `${m < 720 ? '오전' : '오후'} ${Math.floor(m / 60) % 12 || 12}시 ${String(m % 60).padStart(2, '0')}분`; };

/* ---------- 상태 ---------- */
const S = { year: 2026, day: 0, min: 600, city: 0, fresh: true, play: 0, yaw: 0.32, pitch: 0.92, quiz: null, trail: 0, want: null, goal: 0 };
const nowAt = (c) => { const t = new Date(Date.now() + c[3] * 36e5); return { year: t.getUTCFullYear(), day: Math.floor((Date.UTC(t.getUTCFullYear(), t.getUTCMonth(), t.getUTCDate()) - Date.UTC(t.getUTCFullYear(), 0, 1)) / DAY), min: t.getUTCHours() * 60 + t.getUTCMinutes() }; };
function info(min = S.min) { const c = CITY[S.city], su = sun(Date.UTC(S.year, 0, 1 + S.day) + (min - c[3] * 60) * 6e4), off = 4 * (c[2] - c[3] * 15), solar = min + off + su.eot, h = solar / 4 - 180, s = sunDir(c[1], h, su.dec), lat = S.fresh ? (S.city ? c[1] : HANYANG) : HANYANG; return { c, su, off, solar, h, s, alt: Math.asin(clamp(s[1], -1, 1)) / R, lat, dial: readDial(lat, s) }; }

/** 황경으로 본 계절의 세기 [봄, 여름, 가을, 겨울]. 남반구는 뒤집고, 적도 가까이는 늘 여름 */
function season(lam, lat) { if (Math.abs(lat) < 12) return [0, 1, 0, 0]; const l = lam + (lat < 0 ? 180 : 0); return [25, 118, 218, 298].map((c) => clamp(Math.cos((l - c) * R) * 1.9 - 0.75)); }

/* ---------- 새김 텍스처 ---------- */
const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }, bowlC = mk(2048, 1024), rimC = mk(2048, 2048), FONT = '"Nanum Myeongjo", "Batang", serif';
const HX = (h) => (h + 105) / 210 * 2048, DY = (d) => (40 - d) / 80 * 1024; // x 시간각 ±105도, y 적위 ±40도
function carveBowl() {
  const g = bowlC.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, 2048, 1024); g.strokeStyle = '#fff'; g.fillStyle = '#fff'; const top = DY(LINE[12]), bot = DY(LINE[0]);
  for (let k = -28; k <= 28; k++) { const h = k * 3.75, whole = k % 4 === 0, odd = whole && Math.abs(k / 4) % 2 === 1; g.globalAlpha = whole ? 1 : 0.55; g.lineWidth = odd ? 7 : whole ? 4 : 2; g.beginPath(); g.moveTo(HX(h), top); g.lineTo(HX(h), bot); g.stroke(); }
  g.globalAlpha = 1; LINE.forEach((d, i) => { g.lineWidth = i % 6 === 0 ? 6 : 3; g.beginPath(); g.moveTo(0, DY(d)); g.lineTo(2048, DY(d)); g.stroke(); });
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `800 76px ${FONT}`; for (let k = -3; k <= 3; k++) { const x = HX(k * 30), y = DY(31); g.save(); g.translate(x, y); g.scale(1, -1); g.fillText(SI[6 + k], 0, 0); g.restore(); }
}
function carveRim(lat) {
  const g = rimC.getContext('2d'), P = (x, z) => [1024 + x * 780, 1024 - z * 780]; g.fillStyle = '#000'; g.fillRect(0, 0, 2048, 2048); g.strokeStyle = g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
  for (const [r, w] of [[1.015, 3], [1.25, 5]]) { g.lineWidth = w; g.beginPath(); g.arc(1024, 1024, r * 780, 0, 7); g.stroke(); }
  g.font = `700 38px ${FONT}`; const az = LINE.map((d) => { const c = Math.sin(d * R) / Math.cos(lat * R); return Math.abs(c) > 1 ? null : Math.PI - Math.acos(c); }), put = az.slice(); // 해 뜨는 방위의 반대편이 그림자 자리
  for (let k = 0; k < 400; k++) for (let i = 0; i < 12; i++) if (put[i] !== null && put[i + 1] !== null) { const gap = put[i + 1] - put[i], e = 0.09 - gap; if (e > 0) { put[i] -= e / 2; put[i + 1] += e / 2; } } // 글자가 겹치지 않게 벌린다
  az.forEach((a, i) => { if (a === null) return; for (const e of [-1, 1]) { const q = (t, u) => P(e * Math.sin(t) * u, Math.cos(t) * u), [x0, y0] = q(a, 1.012), [x1, y1] = q(put[i], 1.06), [tx, ty] = q(put[i], 1.15); g.lineWidth = 3; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); g.fillText(e < 0 ? TERM[i] : TERM[(24 - i) % 24], tx, ty); } });
  const arcText = (t, r, a0, st, font) => { g.font = font; [...t].forEach((ch, i) => { const a = a0 + (i - (t.length - 1) / 2) * st, [x, y] = P(Math.sin(a) * r, Math.cos(a) * r); g.save(); g.translate(x, y); g.rotate(Math.cos(a) > 0 ? a : a + Math.PI); g.fillText(ch, 0, 0); g.restore(); }); };
  arcText('앙부일구', 1.13, 0, 0.17, `800 92px ${FONT}`); const la = Math.abs(lat), dd = Math.floor(la), mm = Math.floor((la - dd) * 60 + 1e-6), t = `${lat < 0 ? '남극고' : '북극고'} ${dd}도 ${mm}분${lat === HANYANG ? ' 15초' : ''}`; arcText(t, 1.13, Math.PI, -0.062, `700 52px ${FONT}`);
}

/* ---------- 그리기: 해석적으로 구한 그림자 + 거리장 광선추적 ---------- */
const cv = $('#dial'), view = fitCanvas(cv, { maxDpr: 1.5 }); let gl = null, prog, tb, tr; try { gl = shader(cv); } catch { gl = null; }
const upload = (t, c) => { const g = gl.gl; g.bindTexture(g.TEXTURE_2D, t); g.pixelStorei(g.UNPACK_FLIP_Y_WEBGL, true); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA8, g.RGBA, g.UNSIGNED_BYTE, c); g.pixelStorei(g.UNPACK_FLIP_Y_WEBGL, false); g.generateMipmap(g.TEXTURE_2D); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR_MIPMAP_LINEAR); const x = g.getExtension('EXT_texture_filter_anisotropic'); if (x) g.texParameterf(g.TEXTURE_2D, x.TEXTURE_MAX_ANISOTROPY_EXT, 8); };
if (gl) {
  tb = gl.texture(4, 4); tr = gl.texture(4, 4);
  prog = gl.program(`
uniform vec2 uRes,uOff; uniform vec3 uCam,uS,uN,uM,uB; uniform float uDay,uZoom,uTrail; uniform vec4 uTr,uSea; uniform sampler2D uBowl,uRim;
float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
float fbm(vec2 p){float s=0.,a=.5;for(int i=0;i<4;i++){s+=a*vn(p);p=p*2.03+7.1;a*=.5;}return s;}
float cap(vec3 p,vec3 a,vec3 b,float r1,float r2){vec3 q=p-a,d=b-a;float h=clamp(dot(q,d)/dot(d,d),0.,1.);return length(q-d*h)-mix(r1,r2,h);}
float sm(float a,float b,float k){float h=clamp(.5+.5*(b-a)/k,0.,1.);return mix(b,a,h)-k*h*(1.-h);}
float bx(vec3 p,vec3 b){vec3 q=abs(p)-b;return length(max(q,0.))+min(max(q.x,max(q.y,q.z)),0.);}
float bowl(vec3 p){float l=length(p);float s=max(abs(l-1.035)-.035,p.y);float r=length(p.xz);vec2 q=abs(vec2(r-1.135,p.y+.03))-vec2(.135,.03);float ring=length(max(q,0.))+min(max(q.x,q.y),0.);return min(s,ring);}
vec2 map(vec3 p){vec2 r=vec2(bowl(p),1.);float g=cap(p,uB*1.0,vec3(0),.052,.004);if(g<r.x)r=vec2(g,2.);
 vec3 q=vec3(abs(p.x),p.y,abs(p.z));float s=.7071;vec3 a=vec3(s*1.12,-.1,s*1.12),b=vec3(s*1.3,-.62,s*1.3),c=vec3(s*.98,-1.12,s*.98),d=vec3(s*1.06,-1.33,s*1.06);float leg=sm(sm(cap(q,a,b,.075,.095),cap(q,b,c,.095,.07),.08),cap(q,c,d,.07,.13),.07);
 float u=(p.x+p.z)*s,v=(p.x-p.z)*s;float base=min(bx(vec3(u,p.y+1.36,v),vec3(1.1,.05,.1)),bx(vec3(u,p.y+1.36,v),vec3(.1,.05,1.1)))-.015;leg=min(leg,base);if(leg<r.x)r=vec2(leg,3.);
 float st=max(length(p.xz)-1.75,abs(p.y+1.72)-.31)-.02; float st2=max(length(p.xz)-2.05,abs(p.y+2.2)-.18)-.02; st=min(st,st2); if(st<r.x)r=vec2(st,4.); float gr=p.y+2.38; if(gr<r.x)r=vec2(gr,5.); return r;}
vec3 nor(vec3 p){vec2 e=vec2(.0015,0);return normalize(vec3(map(p+e.xyy).x-map(p-e.xyy).x,map(p+e.yxy).x-map(p-e.yxy).x,map(p+e.yyx).x-map(p-e.yyx).x));}
// 영침 그림자: 해를 향한 광선과 영침 축의 가장 가까운 거리로 정확히 판정. 해의 시반지름 0.265도만큼 가장자리가 번진다.
float gno(vec3 x,vec3 s){vec3 u=-uB,w=x-uB;float b=dot(u,s),d=dot(u,w),e=dot(s,w),D=1.-b*b;float k=D<1e-5?0.:clamp((d-b*e)/D,0.,1.);float t=max(0.,b*k-e);k=clamp(b*t+d,0.,1.);float dist=length(w+s*t-u*k);float r=mix(.052,.004,k);float pn=max(t*.00465,.0016);return smoothstep(-pn,pn,dist-r);}
// 떨어진 잎과 꽃잎: 칸마다 하나씩, 방향과 크기를 흩는다
float litter(vec2 q,float k,float dens,float asp,out float id){vec2 c=floor(q*k),f=fract(q*k)-.5;id=hash(c+3.7);if(hash(c+11.3)>dens)return 0.;vec2 o=(vec2(hash(c+1.1),hash(c+5.9))-.5)*.5;float a=id*6.283;f-=o;f=mat2(cos(a),-sin(a),sin(a),cos(a))*f;f.y*=asp;return smoothstep(.24,.17,length(f)*(1.+.35*id));}
vec3 env(vec3 d){float y=d.y;vec3 c=mix(vec3(.62,.57,.48),vec3(.36,.52,.74),smoothstep(-.1,.8,y));c=mix(vec3(.30,.25,.19),c,smoothstep(-.35,.05,y));c+=vec3(.5,.45,.35)*smoothstep(.75,.95,vn(d.xz*3.+d.y*4.))*.4;return c*mix(vec3(.05,.07,.12),vec3(1),uDay)+vec3(1.,.85,.6)*pow(max(dot(d,uS),0.),220.)*5.*uDay;}
void main(){
 vec2 p=(gl_FragCoord.xy-.5*uRes)/min(uRes.x*1.05,uRes.y)-uOff; vec3 f=normalize(vec3(0,-.34,0)-uCam),r=normalize(cross(vec3(0,1,0),f)),u=cross(f,r); vec3 rd=normalize(p.x*r+p.y*u+uZoom*f),ro=uCam;
 float t=.5;vec2 h=vec2(1.,0.);for(int i=0;i<110;i++){h=map(ro+rd*t);if(h.x<.0006*t){break;}t+=h.x*.92;if(t>40.)break;}
 vec3 x=ro+rd*t,n=nor(x),v=-rd; float day=uDay; vec3 sunC=mix(vec3(1.62,.56,.20),vec3(1.36,1.2,.98),smoothstep(.03,.5,uS.y))*day*smoothstep(-.01,.05,uS.y)*2.; vec3 sky=mix(vec3(.115,.16,.34),mix(vec3(.52,.33,.42),vec3(.42,.50,.62),smoothstep(0.,.36,uS.y)),day);
 float sh=1.; if(dot(n,uS)>0.){float k=.03;for(int i=0;i<36;i++){vec3 q=x+n*.006+uS*k;float d=map(q).x;if(h.y<1.5||h.y>2.5){ } sh=min(sh,clamp(.5+.5*d/(k*.007+.0015),0.,1.));if(sh<.01||k>7.)break;k+=clamp(d,.02,.4);}}
 float ao=1.;{float d=map(x+n*.12).x;ao*=clamp(.35+.65*d/.12,0.,1.);d=map(x+n*.4).x;ao*=clamp(.45+.55*d/.4,0.,1.);}
 vec3 c; float L=length(x); bool inside=h.y<1.5&&L<1.012&&x.y<-.0005&&dot(n,x)<0.;
 if(h.y<3.5){
  vec3 alb=vec3(.25,.155,.082); float rough=fbm(x.xz*9.+x.y*7.); alb*=.8+.35*rough; float ink=0.; vec3 nn=n;
  if(inside){ vec3 X=x/L; vec3 s=-X; float de=asin(clamp(dot(s,uN),-1.,1.))*57.29578,ha=atan(-s.x,dot(s,uM))*57.29578; vec2 uvb=vec2((ha+105.)/210.,(de+40.)/80.); vec2 dx=dFdx(uvb),dy=dFdy(uvb); if(uvb.x>0.&&uvb.x<1.&&uvb.y>0.&&uvb.y<1.) ink=textureGrad(uBowl,uvb,dx,dy).r; nn=-X;
   float t2=-X.y/max(uS.y,1e-4); vec2 q=(X+uS*t2).xz; sh=uS.y>0.?smoothstep(1.004,.992,length(q)):0.; sh*=gno(X,uS); ao=.55+.45*smoothstep(-1.2,.1,x.y); alb*=1.25;
   if(uTrail>.01){float dd=abs(de-uTr.x);float w=smoothstep(.32,.1,dd)*step(uTr.y,ha)*step(ha,uTr.z)*uTrail;alb=mix(alb,vec3(.9,.13,.04),w);ink*=1.-w;}
  } else if(h.y<1.5&&n.y>.8&&length(x.xz)>.995){ vec2 uvr=vec2(.5+x.x*780./2048.,.5+x.z*780./2048.); ink=texture(uRim,uvr).r; }
  else if(h.y<1.5&&x.y>-.07&&L>.985){nn=normalize(mix(nn,vec3(0,1,0),.8));ao=1.;sh=max(sh,.8);} // 얇은 테 옆면이 점선처럼 어둡게 깨지지 않게
  if(h.y>1.5&&h.y<2.5){alb=vec3(.62,.46,.20);}
  alb=mix(alb,vec3(.88,.86,.79),ink*.8);
  float df=max(dot(nn,uS),0.); vec3 hv=normalize(uS+v); float sp=pow(max(dot(nn,hv),0.),mix(38.,70.,ink)); vec3 rf=reflect(rd,nn); float fr=.18+.5*pow(1.-max(dot(nn,v),0.),4.); vec3 er=env(rf); if(inside) er=mix(er,vec3(.42,.28,.15)*(.2+day*.8),.7);
  vec3 bounce=inside?sunC*vec3(.30,.20,.11)*.32*smoothstep(0.,.6,uS.y):sunC*.05; c=alb*(sunC*df*sh+sky*(.5+.5*nn.y)*ao*.95+bounce)+sunC*sp*sh*alb*.4+er*alb*fr*ao;
 } else { vec2 q=h.y<4.5&&n.y<.7?vec2(atan(x.z,x.x)*2.6,x.y*1.5):x.xz; float g1=vn(q*46.),g2=vn(q*21.+5.),g=fbm(q*1.3); vec3 a=vec3(.40,.375,.335)*(.8+.28*g)+ (g1-.5)*.17+(g2-.5)*.09;
  if(h.y>4.5){ vec2 w=q*vec2(.62,.5)+vec2(fbm(q*.5)*.5); vec2 id=floor(w+vec2(.5*mod(floor(w.y),2.),0.)),fq=fract(w+vec2(.5*mod(floor(w.y),2.),0.)); float ed=min(min(fq.x,1.-fq.x),min(fq.y,1.-fq.y)); a*=.86+.26*hash(id); a=mix(vec3(.24,.27,.14)*(.7+.6*g1),a,smoothstep(.02,.055,ed+.02*g2)); a*=.93; a=mix(a,a*vec3(.80,1.06,.62),uSea.y*.7*smoothstep(.45,.62,fbm(q*.8+3.))); }
  if(h.y>4.5||n.y>.7){ float id,m; m=litter(q,3.1,uSea.x*.62,2.1,id);a=mix(a,mix(vec3(.93,.62,.68),vec3(.98,.84,.86),id),m); m=litter(q+2.3,4.3,uSea.x*.5,1.8,id);a=mix(a,mix(vec3(.90,.55,.64),vec3(.98,.82,.85),id),m);
   m=litter(q,1.9,uSea.z*.72,1.7,id);a=mix(a,mix(vec3(.74,.20,.06),vec3(.92,.62,.10),id),m); m=litter(q+4.1,2.6,uSea.z*.6,1.5,id);a=mix(a,mix(vec3(.90,.58,.08),vec3(.62,.16,.07),id),m);
   float sn=uSea.w*smoothstep(.62-.42*uSea.w,.78-.42*uSea.w,g*.8+.25*g2);a=mix(a,vec3(.86,.90,.96)*(.94+.08*g1),sn); }
  n=normalize(n+vec3(g1-.5,0,g2-.5)*.18); float df=max(dot(n,uS),0.); c=a*(sunC*df*sh+sky*(.5+.5*n.y)*ao*1.05+sunC*.06); }
 c=mix(c,mix(vec3(.02,.03,.05),vec3(.72,.67,.57),day),1.-exp(-pow(t*.045,3.))); c=c/(1.+c*.36); c=pow(c,vec3(.4545)); c*=1.-.16*dot(p,p); c+=(hash(gl_FragCoord.xy)-.5)/200.; o=vec4(c,1.);}`);
}
let carved = null; const carve = (lat) => { if (!gl || carved === lat) return; carved = lat; carveRim(lat); upload(tr, rimC); };

/* ---------- 읽은 값 보여 주기 ---------- */
const pad = (n) => (Math.abs(n) < 0.5 ? 0 : Math.round(n)), sgn = (n) => `${pad(n) < 0 ? '−' : '+'}${Math.abs(pad(n))}분`;
const termOf = (lam) => { const i = Math.floor(((lam - 270 + 360) % 360) / 15 + 1e-6); return [TERM[i], TERM[(i + 1) % 24]]; };
function text() {
  const d = new Date(Date.UTC(S.year, 0, 1 + S.day)), I = info(); $('#r-time').value = S.min; $('#r-day').value = S.day; $('#o-time').textContent = hm(S.min); $('#o-day').textContent = `${d.getUTCMonth() + 1}월 ${d.getUTCDate()}일`;
  $('#c-new').checked = S.fresh; $('#c-new').disabled = S.city === 0; if (S.quiz) return; carve(I.lat); const day = I.alt > 0, m = (I.dial.h + 180) * 4, [a] = termOf(I.su.lam);
  if (!day) { $('#sigak').textContent = '해가 없어요'; $('#more').textContent = `${I.c[0]}은 지금 밤이에요. 시각을 낮으로 옮겨 보세요.`; $('#why').textContent = '조선에서는 밤에 물시계로 시각을 쟀어요.'; return; }
  $('#sigak').textContent = sigak(m); $('#more').innerHTML = `해시계 ${hm(m)}<br>해 높이 ${Math.round(I.alt)}도, 절기는 ${a} 무렵`;
  const wrong = !S.fresh && S.city, diff = m - I.solar, e = `시계와 다른 까닭은 둘이에요. 표준시의 기준 경도와 떨어져 있어 ${sgn(I.off)}, 지구 공전 때문에 생기는 균시차 ${sgn(I.su.eot)}.`;
  $('#why').textContent = wrong ? `한양의 위도에 맞춘 해시계를 그대로 가져왔어요. 그 자리의 해 시각보다 ${Math.abs(pad(diff)) < 1 ? '거의 어긋나지 않지만 절기선이' : `${Math.abs(pad(diff))}분 어긋나고, 절기선도`} ${Math.abs(I.dial.dec - I.su.dec).toFixed(0)}°만큼 틀려요.` : `${e}${S.city > 3 ? ' 서머타임은 빼고 계산했어요.' : ''}`;
}
CITY.forEach(([n, la], i) => { const o = document.createElement('option'); o.value = i; o.textContent = `${n} ${la < 0 ? '남위' : '북위'} ${Math.abs(Math.round(la))}°`; $('#s-city').append(o); });

/* ---------- 조작 ---------- */
let tick = -1, tickT = 0; const partials = [[1, 1, 3], [2.01, 0.5, 2.1], [2.74, 0.34, 1.4], [4.1, 0.15, 0.8], [5.43, 0.09, 0.45]], bell = (f, g, at = 0) => partials.forEach(([m, a, d]) => audio.tone({ freq: f * m, at: audio.now + at, dur: d, gain: g * a, send: 0.5 }));
/* 한 각(15분)마다 나무 소리, 한 시의 한가운데마다 낮은 쇠북, 한낮에는 큰 종 */
const clickSound = () => { const m = info().solar, k = Math.floor(m / 15); if (k === tick) return; const up = k > tick, from = tick; tick = k; if (from < 0 || !audio.ctx) return; const now = performance.now(), on = up ? k : k + 1; if (on % 8 === 0) { const noon = on === 48; lines.push({ h: on * 3.75 - 180, t: 0, noon }); if (noon) { bell(147, 0.2); bell(220, 0.06, 0.05); burst2(view.w / 2, stripH() + (view.h - stripH()) * 0.4, 16); haptic([10, 30, 16]); } else { bell(196 + (on % 16) * 3, 0.055); haptic(6); } } else if (now - tickT > 34) { tickT = now; audio.tone({ freq: on % 4 ? 1240 : 830, dur: 0.06, gain: on % 4 ? 0.045 : 0.09, type: 'triangle', send: 0.15 }); audio.noise({ dur: 0.02, gain: 0.05, freq: 2600, q: 2 }); } };
/* 절기가 바뀔 때마다 한 음, 철이 바뀌면 그 철의 소리 */
let termNow = -1, seaNow = -1; const PENTA = [0, 2, 4, 7, 9]; function dayTone() {
  const I = info(), k = Math.floor(((I.su.lam - 270 + 360) % 360) / 15 + 1e-6), w = season(I.su.lam, I.c[1]), se = w.indexOf(Math.max(...w)); audio.noise({ dur: 0.03, gain: 0.04, freq: 2800, q: 1.5 }); if (k !== termNow) { if (termNow >= 0) { const u = k > 12 ? 24 - k : k; audio.tone({ freq: 262 * 2 ** ((PENTA[u % 5] + 12 * Math.floor(u / 5)) / 12), dur: 0.7, gain: 0.07, type: 'triangle', cutoff: 2800, send: 0.4 }); } termNow = k; }
  if (se !== seaNow) { if (seaNow >= 0) { const t = audio.now; burst2(view.w / 2, view.h * 0.55, 22); if (se === 1) for (let i = 0; i < 16; i++) audio.noise({ at: t + i * 0.055, dur: 0.05, gain: 0.03 * Math.sin((i + 1) / 17 * Math.PI), freq: 5200, q: 9, pan: 0.4 }); else if (se === 2) for (let i = 0; i < 9; i++) audio.noise({ at: t + i * 0.06 + Math.random() * 0.03, dur: 0.05, gain: 0.05, freq: 2200 + Math.random() * 2600, q: 1.4, pan: Math.random() - 0.5 }); else if (se === 3) audio.noise({ dur: 1.4, gain: 0.06, freq: 700, slideTo: 260, q: 0.6, send: 0.4 }); else [0, 7, 12, 16].forEach((q, i) => audio.tone({ freq: 1047 * 2 ** (q / 12), at: t + i * 0.09, dur: 0.25, gain: 0.025, send: 0.4 })); } seaNow = se; }
}
const setMin = (m) => { S.min = clamp(m, 240, 1230); clickSound(); text(); };
$('#r-time').oninput = (e) => { audio.ensure(); stop(); S.want = null; setMin(+e.target.value); reach(); }; $('#r-day').oninput = (e) => { audio.ensure(); stop(); S.day = +e.target.value; S.trail = 0; tipT = 0; dayTone(); text(); reach(); };
$('#s-city').onchange = (e) => { S.city = +e.target.value; if (!S.city) S.fresh = true; const c = CITY[S.city]; S.min = clamp(720 - 4 * (c[2] - c[3] * 15) - 100, 240, 1230); S.trail = 0; text(); audio.ensure(); audio.noise({ dur: 0.3, gain: 0.12, band: 'lowpass', freq: 220 }); };
$('#c-new').onchange = (e) => { S.fresh = e.target.checked; S.trail = 0; text(); audio.ensure(); audio.tone({ freq: 420, dur: 0.6, gain: 0.08, send: 0.4, type: 'triangle' }); };
function stop() { S.play = 0; S.want = null; $('#b-day').textContent = '하루 돌리기'; }
function edges() { let a = 240, b = 1230; while (a < 1230 && info(a).alt < 0.6) a += 3; while (b > 240 && info(b).alt < 0.6) b -= 3; return [a, b]; }
$('#b-day').onclick = () => { audio.ensure(); if (S.play) return stop(); const [a, b] = edges(); tip(''); S.play = 1; S.whole = true; S.min = a; S.end = b; S.from = info(a).dial.h; S.trail = 1; $('#b-day').textContent = '멈추기'; };
$('#b-now').onclick = () => { audio.ensure(); goNow(); }; audio.bindMute($('#b-mute'));
function goNow(quiet) { stop(); const n = nowAt(CITY[S.city]); Object.assign(S, n); S.min = clamp(S.min, 240, 1230); S.trail = 0; const night = info().alt < 6; if (night) S.min = clamp(Math.round(720 - info().off - 110), 240, 1230); text(); if (night && !quiet) window.WonderLab?.toast('지금은 해가 낮거나 없어서 오늘 오전으로 옮겼어요.'); }
/* 손: 하늘의 해를 끌거나, 솥 안을 문지르면 그림자 끝이 손을 따라온다. 바깥을 끌면 둘러본다 */
const D = 5.4, V3 = { sub: (a, b) => a.map((v, i) => v - b[i]), unit: (a) => { const l = Math.hypot(...a); return a.map((v) => v / l); }, cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]] };
const stripH = () => Math.round(clamp(view.h * 0.27, 76, 158)), camera = () => { const at = [Math.sin(-cur.yaw) * Math.cos(cur.pitch) * D, Math.sin(cur.pitch) * D - 0.3, -Math.cos(cur.yaw) * Math.cos(cur.pitch) * D], f = V3.unit(V3.sub([0, -0.34, 0], at)), r = V3.unit(V3.cross([0, 1, 0], f)), tall = view.h > view.w * 1.02; return { at, f, r, u: V3.cross(f, r), zoom: (view.w < 560 ? 1.62 : 1.66) * (1 - 0.12 * clamp((cur.pitch - 0.95) / 0.3)), off: tall ? -0.02 - stripH() * 0.46 / (view.w * 1.05) : 0.01 - stripH() * 0.44 / view.h, k: Math.min(view.w * 1.05, view.h) }; };
const project = (X) => { const c = camera(), v = V3.sub(X, c.at), z = dot(v, c.f); return [view.w / 2 + dot(v, c.r) / z * c.zoom * c.k, view.h / 2 - (dot(v, c.u) / z * c.zoom + c.off) * c.k]; };
/** 화면의 한 점이 닿는 곳. 솥 안이면 그 자리에 그림자를 떨구는 해의 방향을 함께 준다 */
function touch(x, y) { const c = camera(), a = (x - view.w / 2) / c.k, b = (view.h / 2 - y) / c.k - c.off, d = V3.unit([0, 1, 2].map((i) => a * c.r[i] + b * c.u[i] + c.zoom * c.f[i])), t = -c.at[1] / d[1], q = [c.at[0] + d[0] * t, c.at[2] + d[2] * t], l = Math.hypot(...q); if (l > 1) return { rim: l < 1.29 }; const e = dot(c.at, d), g = -e + Math.sqrt(Math.max(0, e * e - dot(c.at, c.at) + 1)); return { s: V3.unit([0, 1, 2].map((i) => -(c.at[i] + d[i] * g))) }; }
const sunX = (h) => view.w / 2 + h / 112 * (view.w / 2 - 24), toH = (x) => (x - view.w / 2) / (view.w / 2 - 24) * 112, sunY = (alt) => { const H = stripH(); return H - 20 - alt / 90 * (H - 20 - (view.w < 860 ? 26 : 12)); };
const seek = (h) => { const I = info(); S.want = clamp((h + 180) * 4 - I.off - I.su.eot, 240, 1230); if (S.trail) S.trail = 0; };
let dr = null; const spotOf = (e) => { const b = cv.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
cv.addEventListener('pointerdown', (e) => {
  audio.ensure(); try { cv.setPointerCapture(e.pointerId); } catch { /* 끝난 포인터 */ } const [x, y] = spotOf(e); dr = { at: [e.clientX, e.clientY], k: 'look' }; if (S.quiz) return;
  if (y < stripH()) { stop(); dr.k = 'sun'; seek(toH(x)); glints.push({ x, y, t: 0 }); audio.tone({ freq: 392, slideTo: 587, dur: 0.25, gain: 0.07, type: 'triangle', send: 0.4 }); haptic(6); return; }
  const q = touch(x, y); glints.push({ x, y, t: 0 }); if (q.s) { stop(); dr.k = 'shade'; seek(readDial(info().c[1], q.s).h); audio.noise({ dur: 0.18, gain: 0.08, freq: 900, slideTo: 1900, q: 0.8, send: 0.2 }); haptic(6); } else if (q.rim) { bell(330 + Math.random() * 40, 0.09); haptic(8); } else { audio.tone({ freq: 150 + Math.random() * 40, slideTo: 90, dur: 0.1, gain: 0.16 }); audio.noise({ dur: 0.12, gain: 0.08, freq: 1500, q: 0.8 }); burst2(x, y, 9); }
});
cv.addEventListener('pointermove', (e) => {
  if (!dr) return; const [x, y] = spotOf(e); if (dr.k === 'sun') return seek(toH(x)); if (dr.k === 'shade') { const q = touch(x, y); if (q.s) seek(readDial(info().c[1], q.s).h); return; }
  S.yaw = clamp(S.yaw - (e.clientX - dr.at[0]) * 0.006, -1.3, 1.3); S.pitch = clamp(S.pitch + (e.clientY - dr.at[1]) * 0.005, 0.5, 1.45); dr.at = [e.clientX, e.clientY];
}); for (const t of ['pointerup', 'pointercancel']) cv.addEventListener(t, () => { dr = null; });
cv.addEventListener('keydown', (e) => { const k = { ArrowLeft: [-5, 0], ArrowRight: [5, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key]; if (!k || S.quiz) return; e.preventDefault(); stop(); S.day = clamp(S.day + k[1], 0, 365); audio.ensure(); if (k[1]) dayTone(); setMin(Math.round(S.min) + k[0]); reach(); });

/* ---------- 차례로 해 볼 것 ---------- */
let tipT = 0; const tip = (t, keep = 0) => { if ($('#tip').textContent !== t) $('#tip').textContent = t; tipT = keep; };
const GOAL = ['솥 안을 문질러 그림자를 ‘오’ 줄에 맞춰 보세요.', '날짜를 밀어 하지로 가 보세요.', '이번에는 동지로 가 보세요.', '‘그림자 읽기’로 눈금을 맞혀 보세요.'];
function reach() {
  if (S.quiz || S.city || S.play) return; const I = info(), at = S.goal; if (at === 0 && Math.abs(I.solar - 720) < 5) { S.goal = 1; tip(`한낮이에요. 시계로는 ${hm(S.min)}이에요.`, 5); } else if (at === 1 && I.su.dec > 23.3) { S.goal = 2; tip('하지예요. 그림자가 맨 아래 줄에 닿아요.', 5); } else if (at === 2 && I.su.dec < -23.3) { S.goal = 3; document.body.classList.add('can-read'); tip('동지예요. 그림자가 맨 위 줄에 닿아요.', 5); } else return;
  if (at) { bell(at === 1 ? 262 : 196, 0.12); burst2(view.w / 2, view.h * 0.55, 26); } haptic([10, 30, 16]);
}
const tipNow = () => { if (tipT > 0 || S.play) return; tip(S.quiz ? '' : S.city ? '해를 끌어 이 도시의 하루를 보세요.' : GOAL[S.goal]); };

/* ---------- 그림자 읽기 ---------- */
function startQuiz() { stop(); tip(''); S.quiz = { n: 0, err: [], keep: { ...S, quiz: null } }; S.city = 0; S.fresh = true; S.trail = 0; carve(HANYANG); $('#ctl').hidden = true; $('#quiz').hidden = false; $('#b-quiz').textContent = '그만 읽기'; $('#b-quiz').setAttribute('aria-pressed', 'true'); $('#b-now').hidden = true; ask(); }
function endQuiz() { const k = S.quiz.keep; Object.assign(S, k, { quiz: null }); $('#ctl').hidden = false; $('#quiz').hidden = true; $('#b-quiz').textContent = '그림자 읽기'; $('#b-quiz').setAttribute('aria-pressed', 'false'); $('#b-now').hidden = false; $('#b-day').textContent = '하루 돌리기'; text(); }
function ask() { const q = S.quiz; for (let i = 0; i < 99; i++) { S.day = Math.floor(Math.random() * 365); S.min = 360 + Math.floor(Math.random() * 720); if (info().alt > 12) break; } q.done = false; S.yaw = 0.05; S.pitch = 1.22; $('#r-ans').disabled = $('#r-term').disabled = false; $('#sigak').textContent = `${q.n + 1}번째 그림자`; $('#more').textContent = '영침 그림자 끝이 어디에 닿았나요?'; $('#why').textContent = '‘오’ 글자의 줄이 낮 12시, 옆 글자까지 두 시간, 가는 줄은 15분이에요. 가로줄은 맨 위가 동지, 맨 아래가 하지예요.'; $('#b-day').textContent = '이렇게 읽었어요'; ans(); }
const ans = () => { $('#o-ans').textContent = hm(+$('#r-ans').value); $('#o-term').textContent = lineName(+$('#r-term').value); }; $('#r-ans').oninput = $('#r-term').oninput = ans;
function answer() {
  const q = S.quiz; if (q.done) { if (++q.n < 5) return ask(); return endQuiz(); } const I = info(), e = Math.abs(+$('#r-ans').value - I.solar); let near = 0; LINE.forEach((d, i) => { if (Math.abs(d - I.su.dec) < Math.abs(LINE[near] - I.su.dec)) near = i; }); const te = Math.abs(near - +$('#r-term').value); q.err.push(e); q.done = true; $('#r-ans').disabled = $('#r-term').disabled = true; haptic(12);
  $('#sigak').textContent = e < 8 ? `${Math.round(e)}분 차이, 정확해요` : `${Math.round(e)}분 차이`; $('#more').innerHTML = `해시계로 ${hm(I.solar)}, ${sigak(I.solar)}<br>절기선은 ${lineName(near)}${te ? '' : ', 맞았어요'}`; audio.tone({ freq: e < 15 ? 784 : 330, dur: 0.7, gain: 0.09, send: 0.4, type: 'triangle' }); if (e < 8) audio.tone({ freq: 1175, at: audio.now + 0.12, dur: 0.8, gain: 0.07, send: 0.4, type: 'triangle' });
  if (q.n === 4) { const m = Math.round(q.err.reduce((a, b) => a + b, 0) / 5); $('#why').textContent = `다섯 번 읽은 평균은 ${m}분 차이예요. 앙부일구의 가는 줄 하나가 15분이에요.`; window.WonderLab?.record({ min: m }, (a, b) => !Number.isFinite(a.min) || b.min < a.min); $('#b-day').textContent = '마치기'; } else $('#b-day').textContent = '다음 그림자';
}
$('#b-quiz').onclick = () => { audio.ensure(); if (S.quiz) endQuiz(); else startQuiz(); }; { const f = $('#b-day').onclick; $('#b-day').onclick = () => (S.quiz ? (audio.ensure(), answer()) : f()); }

/* ---------- 매 프레임 ---------- */
let last = '', stamp = 0; const cur = { yaw: 0.6, pitch: 0.7, s: null, day: 1, sea: [0, 0, 0, 0] };
/* 덧그림: 위쪽의 하늘 띠, 철마다 다른 것이 흩날리는 마당, 지나간 시각의 금빛 줄 */
const sky = $('#sky'), sx = sky.getContext('2d'), sview = fitCanvas(sky, { ctx: sx, maxDpr: 2 }), lines = [], glints = []; let bits = [], path = null;
const SKY = [[-14, '#0a1030', '#1b2450'], [-5, '#26275c', '#a4506a'], [2, '#4a5a94', '#f08a52'], [12, '#6f9cc8', '#f8cf8e'], [28, '#5aa2d8', '#d4e9ee'], [90, '#4a98d6', '#d9eef4']], hex = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)), mixc = (a, b, k) => { const p = hex(a), q = hex(b); return `rgb(${p.map((v, i) => Math.round(lerp(v, q[i], k))).join()})`; };
const skyAt = (alt) => { let i = 0; while (i < SKY.length - 2 && alt > SKY[i + 1][0]) i++; const k = clamp((alt - SKY[i][0]) / (SKY[i + 1][0] - SKY[i][0])); return [mixc(SKY[i][1], SKY[i + 1][1], k), mixc(SKY[i][2], SKY[i + 1][2], k)]; };
const star = Array.from({ length: 34 }, (_, i) => [((i * 0.6180339) % 1), ((i * 0.3247179) % 1), 0.6 + (i % 5) * 0.22]);
/** 그 철에 흩날리는 것: 0 꽃잎, 1 풀잎, 2 단풍, 3 눈 */
const pickKind = () => { const w = cur.sea, q = Math.random() * (w[0] + w[1] * 0.5 + w[2] + w[3] + 1e-6); return q < w[0] ? 0 : q < w[0] + w[1] * 0.5 ? 1 : q < w[0] + w[1] * 0.5 + w[2] ? 2 : 3; };
const bit = (x, y, vx, vy, l) => ({ x, y, vx, vy, k: pickKind(), a: Math.random() * 6.3, w: (Math.random() - 0.5) * 4, f: Math.random() * 6.3, r: 0.7 + Math.random() * 0.6, c: Math.random(), t: 0, l });
function burst2(x, y, n) { if (reduced()) return; for (let i = 0; i < n && bits.length < 130; i++) { const a = -Math.PI * Math.random(), v = 60 + Math.random() * 150; bits.push(bit(x, y, Math.cos(a) * v, Math.sin(a) * v, 2.4)); } }
function drawBit(b) {
  const g = sx, z = (view.w < 560 ? 6.5 : 9) * b.r; g.save(); g.translate(b.x, b.y); g.globalAlpha = clamp(Math.min(b.t * 4, (b.l - b.t) * 2)); if (b.k === 3) { g.fillStyle = 'rgba(255,255,255,.95)'; g.shadowColor = 'rgba(40,60,100,.35)'; g.shadowBlur = 3; g.beginPath(); g.arc(0, 0, z * 0.42, 0, 7); g.fill(); g.restore(); return; }
  g.rotate(b.a); g.scale(1, 0.4 + 0.6 * Math.abs(Math.cos(b.f))); g.fillStyle = b.k === 0 ? (b.c < 0.5 ? '#f7c6cf' : '#ffe6ea') : b.k === 1 ? (b.c < 0.5 ? '#7fae4a' : '#a6c95e') : ['#d0451c', '#e89a1e', '#b42a18', '#f0b93a'][Math.floor(b.c * 4)]; g.beginPath(); if (b.k === 2 && b.c < 0.55) { g.fillStyle = b.c < 0.28 ? '#f2b92e' : '#e39a1c'; g.moveTo(-z * 0.7, 0); g.quadraticCurveTo(z * 0.1, -z * 0.5, z * 0.35, -z * 1.1); g.quadraticCurveTo(z * 0.95, -z * 0.75, z * 0.85, -z * 0.1); g.lineTo(z * 0.6, 0); g.lineTo(z * 0.85, z * 0.1); g.quadraticCurveTo(z * 0.95, z * 0.75, z * 0.35, z * 1.1); g.quadraticCurveTo(z * 0.1, z * 0.5, -z * 0.7, 0); g.rect(-z * 1.5, -z * 0.06, z * 0.9, z * 0.12); } else { const w = b.k ? 0.42 : 0.75; g.moveTo(-z, 0); g.quadraticCurveTo(0, -z * w * 1.4, z, 0); g.quadraticCurveTo(0, z * w * 1.4, -z, 0); } g.fill(); g.restore();
}
function drawSky(I, dt, t) {
  const g = sx, { w, h } = sview, H = stripH(), d = sview.dpr; if (!w) return; g.clearRect(0, 0, w, h); const hide = !!S.quiz, alt = hide ? 30 : Math.asin(clamp(cur.s[1], -1, 1)) / R, [c0, c1] = skyAt(alt), gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, c0); gr.addColorStop(1, c1); g.save(); g.beginPath(); g.rect(0, 0, w, H); g.clip(); g.fillStyle = gr; g.fillRect(0, 0, w, H);
  const nt = clamp((-alt - 1) / 7); if (nt > 0 && !hide) for (const [a, b, q] of star) { g.globalAlpha = nt * (0.55 + 0.45 * Math.sin(t * 2 + a * 40)); g.fillStyle = '#fff'; g.beginPath(); g.arc(a * w, b * H * 0.72, q, 0, 7); g.fill(); } g.globalAlpha = 1;
  if (!hide) {
    const key = [S.day, S.city, S.year, w, H].join(); if (path?.key !== key) { path = { key, p: [] }; for (let m = 240; m <= 1230; m += 10) { const q = info(m); path.p.push([sunX(q.h), sunY(q.alt)]); } } g.strokeStyle = nt > 0.5 ? 'rgba(255,240,200,.35)' : 'rgba(120,50,20,.42)'; g.lineWidth = 2; g.setLineDash([2, 6]); g.lineCap = 'round'; g.beginPath(); for (const [x, y] of path.p) g.lineTo(x, y); g.stroke(); g.setLineDash([]);
    const sh = -Math.atan2(cur.s[0], dot(cur.s, frame(I.c[1]).M)) / R, x = sunX(sh), y = sunY(alt), rr = view.w < 560 ? 15 : 20, low = clamp(1 - alt / 30), gl2 = g.createRadialGradient(x, y, rr * 0.5, x, y, rr * 5.5); gl2.addColorStop(0, `rgba(255,${Math.round(lerp(236, 170, low))},${Math.round(lerp(170, 90, low))},.85)`); gl2.addColorStop(0.3, `rgba(255,${Math.round(lerp(230, 150, low))},130,.32)`); gl2.addColorStop(1, 'rgba(255,220,150,0)'); g.fillStyle = gl2; g.fillRect(0, 0, w, H);
    g.save(); g.translate(x, y); g.rotate(t * 0.12); g.strokeStyle = `rgba(255,248,220,${dr?.k === 'sun' ? 0.95 : 0.6})`; g.lineWidth = 2; const ry = rr * (dr?.k === 'sun' ? 1.95 : 1.6) + Math.sin(t * 3) * 1.2; for (let i = 0; i < 12; i++) { g.rotate(Math.PI / 6); g.beginPath(); g.moveTo(rr * 1.28, 0); g.lineTo(ry, 0); g.stroke(); } g.restore(); g.fillStyle = mixc('#fff3c4', '#ff5a2c', low); g.beginPath(); g.arc(x, y, rr, 0, 7); g.fill(); g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = 2; g.stroke();
  }
  // 다섯 봉우리
  const peak = [[-0.02, 0.2, 0.3], [0.22, 0.17, 0.38], [0.5, 0.2, 0.5], [0.78, 0.17, 0.38], [1.02, 0.2, 0.3]], dark = clamp((alt + 4) / 16); for (const [i, [px, pw, ph]] of [[0, peak[0]], [4, peak[4]], [1, peak[1]], [3, peak[3]], [2, peak[2]]]) { const x = px * w, W = pw * w, y = H - ph * H * 0.62; g.fillStyle = mixc('#0c1330', ['#4f8f86', '#3f7f7c', '#2f6f70', '#3f7f7c', '#4f8f86'][i], dark); g.beginPath(); g.moveTo(x - W, H + 2); g.bezierCurveTo(x - W * 0.5, H - 4, x - W * 0.38, y, x, y); g.bezierCurveTo(x + W * 0.38, y, x + W * 0.5, H - 4, x + W, H + 2); g.fill(); g.strokeStyle = mixc('#2a3560', '#cfe3c8', dark); g.lineWidth = 1.5; g.stroke(); if (cur.sea[3] > 0.2) { g.save(); g.clip(); g.globalAlpha = cur.sea[3]; g.fillStyle = mixc('#5a6690', '#ffffff', dark); g.beginPath(); g.ellipse(x, y, W * 0.36, ph * H * 0.2, 0, 0, 7); g.fill(); g.restore(); } }
  if (!hide) { const sh = -Math.atan2(cur.s[0], dot(cur.s, frame(I.c[1]).M)) / R, f = view.w < 560 ? 14 : 17; g.font = `800 ${f}px ${FONT}`; g.textAlign = 'center'; const tx = clamp(sunX(sh), 58, w - 58); g.lineWidth = 4; g.lineJoin = 'round'; g.strokeStyle = 'rgba(20,34,40,.72)'; g.fillStyle = '#fff8e6'; g.strokeText(hm(S.min), tx, H - 8); g.fillText(hm(S.min), tx, H - 8); }
  g.restore(); g.fillStyle = 'rgba(60,34,14,.85)'; g.fillRect(0, H, w, 3); g.fillStyle = 'rgba(232,190,110,.9)'; g.fillRect(0, H + 3, w, 1.5);
  // 지나간 시각의 줄
  for (const q of lines) { q.t += dt; const L = q.noon ? 2.2 : 0.9, k = 1 - q.t / L; if (k <= 0) continue; g.beginPath(); for (let i = 0; i <= 12; i++) { const s = sunDir(I.lat, q.h, lerp(LINE[0], LINE[12], i / 12)); if (s[1] < 0) continue; g.lineTo(...project(s.map((v) => -v))); } g.lineCap = 'round'; for (const [lw, a] of [[q.noon ? 16 : 9, 0.25], [q.noon ? 7 : 4, 0.5], [2, 1]]) { g.strokeStyle = `rgba(255,${lw < 3 ? 246 : 205},${lw < 3 ? 210 : 90},${a * k})`; g.lineWidth = lw; g.stroke(); } if (q.noon) { const [x, y] = project([0, -0.2, 0]), e = 1 - k; g.strokeStyle = `rgba(255,220,120,${k * 0.8})`; g.lineWidth = 5 * k + 1; g.beginPath(); g.ellipse(x, y, view.w * (0.12 + e * 0.5), view.w * (0.09 + e * 0.36), 0, 0, 7); g.stroke(); } } while (lines.length && lines[0].t > 2.3) lines.shift();
  if (!hide && cur.s[1] > 0.01) { const [x, y] = project(cur.s.map((v) => -v)), p = dr?.k === 'shade' || dr?.k === 'sun' ? 1 : 0.55; g.strokeStyle = `rgba(255,226,130,${p})`; g.lineWidth = 2.5; g.beginPath(); g.arc(x, y, 8 + Math.sin(t * 4) * 1.5, 0, 7); g.stroke(); g.fillStyle = `rgba(255,244,200,${p})`; g.beginPath(); g.arc(x, y, 2.6, 0, 7); g.fill(); }
  for (const q of glints) { q.t += dt * 2; const k = 1 - q.t; if (k <= 0) continue; const R2 = 16 + q.t * 46, f = g.createRadialGradient(q.x, q.y, 0, q.x, q.y, R2); f.addColorStop(0, `rgba(255,240,180,${k * 0.6})`); f.addColorStop(1, 'rgba(255,220,130,0)'); g.fillStyle = f; g.fillRect(q.x - R2, q.y - R2, R2 * 2, R2 * 2); g.strokeStyle = `rgba(255,240,190,${k})`; g.lineWidth = 2.5; g.beginPath(); g.arc(q.x, q.y, R2 * 0.8, 0, 7); g.stroke(); } while (glints.length && glints[0].t > 1) glints.shift();
  if (!reduced()) { const w4 = cur.sea, want = (view.w < 560 ? 1 : 1.6) * (w4[0] * 20 + w4[1] * 7 + w4[2] * 18 + w4[3] * 40); if (bits.length < want && Math.random() < dt * 14) bits.push(bit(Math.random() * w * 1.1, H + 4, 0, 0, 12)); for (const b of bits) { b.t += dt; const fall = b.k === 3 ? 42 : 34 + b.r * 16; b.vx = damp(b.vx, -10 + Math.sin(b.t * 1.7 + b.f) * 22, 2, dt); b.vy = damp(b.vy, fall, 2.2, dt); b.x += b.vx * dt; b.y += b.vy * dt; b.a += b.w * dt; b.f += (b.k === 3 ? 0.4 : 2) * dt; } for (const b of bits) if (w4[b.k] < 0.04) b.l = Math.min(b.l, b.t + 0.5); bits = bits.filter((b) => b.t < b.l && b.y < h + 12); for (const b of bits) if (b.y > H - 2) drawBit(b); }
}
loop({ render(_, dt, now) {
  if (S.play) { const v = (S.end - 240) / 13; S.min += dt * Math.max(50, v); clickSound(); if (S.min >= S.end) { S.min = S.end; const whole = S.whole; stop(); if (whole) { S.whole = false; const I = info(); bell(131, 0.16); bell(196, 0.07, 0.12); burst2(view.w / 2, view.h * 0.6, 24); let n = 0; LINE.forEach((d, i) => { if (Math.abs(d - I.su.dec) < Math.abs(LINE[n] - I.su.dec)) n = i; }); tip(`해가 졌어요. 그림자가 ${lineName(n)} 줄 곁을 지났어요.`, 7); } } text(); }
  if (S.want != null) { S.min = damp(S.min, S.want, reduced() ? 60 : 12, dt); if (Math.abs(S.min - S.want) < 0.5) { S.min = Math.round(S.want); if (!dr) S.want = null; } clickSound(); text(); reach(); } tipT -= dt; tipNow();
  const I = info(), k = reduced() ? 60 : 9; cur.yaw = damp(cur.yaw, S.yaw, k, dt); cur.pitch = damp(cur.pitch, S.pitch, k, dt); if (!cur.s) cur.s = I.s.slice(); cur.s = cur.s.map((v, i) => damp(v, I.s[i], 22, dt)); const l = Math.hypot(...cur.s); cur.s = cur.s.map((v) => v / l); cur.day = damp(cur.day, clamp((I.alt + 7) / 13), 5, dt);
  cur.sea = (S.quiz ? [0, 0, 0, 0] : season(I.su.lam, I.c[1])).map((v, i) => damp(cur.sea[i], v, reduced() ? 60 : 3.2, dt)); drawSky(I, dt, reduced() ? 0 : now);
  if (!gl) return; const { N, M } = frame(I.lat), cam = camera(), sg = I.lat < 0 ? 1 : -1, near = readDial(I.lat, cur.s);
  const key = [cv.width, cv.height, carved, stamp, S.trail && !S.quiz, ...[cur.yaw, cur.pitch, cur.day, ...cur.s, ...cur.sea].map((v) => v.toFixed(4))].join(); if (key === last) return; last = key; // 바뀐 것이 없으면 다시 그리지 않는다
  gl.draw(prog, { uRes: [cv.width, cv.height], uOff: [0, cam.off], uCam: cam.at, uS: cur.s, uN: N, uM: M, uB: N.map((v) => v * sg), uDay: cur.day, uZoom: cam.zoom, uSea: cur.sea, uTrail: S.trail && !S.quiz && I.alt > 0 ? 1 : 0, uTr: [near.dec, S.from ?? 0, near.h, 0], uBowl: tb, uRim: tr });
} });
goNow(true); if (!gl) $('#why').textContent = '이 브라우저에서는 해시계를 그릴 수 없어요. WebGL2를 켜면 볼 수 있어요.';
const setup = () => { if (!gl) return; stamp++; carveBowl(); upload(tb, bowlC); carved = null; carve(info().lat); }; setup(); document.fonts?.load('800 70px "Nanum Myeongjo"', '앙부일구동지').then(setup);
if (!reduced()) { const m = S.min, [a] = edges(); S.min = a; S.play = 1; S.end = m; S.from = info(a).dial.h; S.trail = 1; } text();
window.__lab = { project, touch, season, stripH, sunX, sunY, get tip() { return $('#tip').textContent; }, S, info, sun, sunDir, readDial, sigak, hm, LINE, HANYANG, text, edges, frame };
