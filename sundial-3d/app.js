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
const S = { year: 2026, day: 0, min: 600, city: 0, fresh: true, play: 0, yaw: 0.32, pitch: 0.92, quiz: null, trail: 0 };
const nowAt = (c) => { const t = new Date(Date.now() + c[3] * 36e5); return { year: t.getUTCFullYear(), day: Math.floor((Date.UTC(t.getUTCFullYear(), t.getUTCMonth(), t.getUTCDate()) - Date.UTC(t.getUTCFullYear(), 0, 1)) / DAY), min: t.getUTCHours() * 60 + t.getUTCMinutes() }; };
function info(min = S.min) { const c = CITY[S.city], su = sun(Date.UTC(S.year, 0, 1 + S.day) + (min - c[3] * 60) * 6e4), off = 4 * (c[2] - c[3] * 15), solar = min + off + su.eot, h = solar / 4 - 180, s = sunDir(c[1], h, su.dec), lat = S.fresh ? (S.city ? c[1] : HANYANG) : HANYANG; return { c, su, off, solar, h, s, alt: Math.asin(clamp(s[1], -1, 1)) / R, lat, dial: readDial(lat, s) }; }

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
uniform vec2 uRes,uOff; uniform vec3 uCam,uS,uN,uM,uB; uniform float uDay,uZoom,uTrail; uniform vec4 uTr; uniform sampler2D uBowl,uRim;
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
vec3 env(vec3 d){float y=d.y;vec3 c=mix(vec3(.62,.57,.48),vec3(.36,.52,.74),smoothstep(-.1,.8,y));c=mix(vec3(.30,.25,.19),c,smoothstep(-.35,.05,y));c+=vec3(.5,.45,.35)*smoothstep(.75,.95,vn(d.xz*3.+d.y*4.))*.4;return c*mix(vec3(.05,.07,.12),vec3(1),uDay)+vec3(1.,.85,.6)*pow(max(dot(d,uS),0.),220.)*5.*uDay;}
void main(){
 vec2 p=(gl_FragCoord.xy-.5*uRes)/min(uRes.x*1.05,uRes.y)-uOff; vec3 f=normalize(vec3(0,-.34,0)-uCam),r=normalize(cross(vec3(0,1,0),f)),u=cross(f,r); vec3 rd=normalize(p.x*r+p.y*u+uZoom*f),ro=uCam;
 float t=.5;vec2 h=vec2(1.,0.);for(int i=0;i<110;i++){h=map(ro+rd*t);if(h.x<.0006*t){break;}t+=h.x*.92;if(t>40.)break;}
 vec3 x=ro+rd*t,n=nor(x),v=-rd; float day=uDay; vec3 sunC=mix(vec3(1.2,.55,.23),vec3(1.32,1.18,.98),smoothstep(.02,.45,uS.y))*day*smoothstep(-.01,.05,uS.y)*2.; vec3 sky=mix(vec3(.035,.05,.09),vec3(.42,.50,.62),day);
 float sh=1.; if(dot(n,uS)>0.){float k=.03;for(int i=0;i<36;i++){vec3 q=x+n*.006+uS*k;float d=map(q).x;if(h.y<1.5||h.y>2.5){ } sh=min(sh,clamp(.5+.5*d/(k*.007+.0015),0.,1.));if(sh<.01||k>7.)break;k+=clamp(d,.02,.4);}}
 float ao=1.;{float d=map(x+n*.12).x;ao*=clamp(.35+.65*d/.12,0.,1.);d=map(x+n*.4).x;ao*=clamp(.45+.55*d/.4,0.,1.);}
 vec3 c; float L=length(x); bool inside=h.y<1.5&&L<1.012&&x.y<-.0005&&dot(n,x)<0.;
 if(h.y<3.5){
  vec3 alb=vec3(.25,.155,.082); float rough=fbm(x.xz*9.+x.y*7.); alb*=.8+.35*rough; float ink=0.; vec3 nn=n;
  if(inside){ vec3 X=x/L; vec3 s=-X; float de=asin(clamp(dot(s,uN),-1.,1.))*57.29578,ha=atan(-s.x,dot(s,uM))*57.29578; vec2 uvb=vec2((ha+105.)/210.,(de+40.)/80.); vec2 dx=dFdx(uvb),dy=dFdy(uvb); if(uvb.x>0.&&uvb.x<1.&&uvb.y>0.&&uvb.y<1.) ink=textureGrad(uBowl,uvb,dx,dy).r; nn=-X;
   float t2=-X.y/max(uS.y,1e-4); vec2 q=(X+uS*t2).xz; sh=uS.y>0.?smoothstep(1.004,.992,length(q)):0.; sh*=gno(X,uS); ao=.55+.45*smoothstep(-1.2,.1,x.y); alb*=1.25;
   if(uTrail>.01){float dd=abs(de-uTr.x);float w=smoothstep(.32,.1,dd)*step(uTr.y,ha)*step(ha,uTr.z)*uTrail;alb=mix(alb,vec3(.9,.13,.04),w);ink*=1.-w;}
  } else if(h.y<1.5&&n.y>.8&&length(x.xz)>.995){ vec2 uvr=vec2(.5+x.x*780./2048.,.5+x.z*780./2048.); ink=texture(uRim,uvr).r; }
  if(h.y>1.5&&h.y<2.5){alb=vec3(.62,.46,.20);}
  alb=mix(alb,vec3(.88,.86,.79),ink*.8);
  float df=max(dot(nn,uS),0.); vec3 hv=normalize(uS+v); float sp=pow(max(dot(nn,hv),0.),mix(38.,70.,ink)); vec3 rf=reflect(rd,nn); float fr=.18+.5*pow(1.-max(dot(nn,v),0.),4.); vec3 er=env(rf); if(inside) er=mix(er,vec3(.42,.28,.15)*(.2+day*.8),.7);
  vec3 bounce=inside?sunC*vec3(.30,.20,.11)*.32*smoothstep(0.,.6,uS.y):sunC*.05; c=alb*(sunC*df*sh+sky*(.5+.5*nn.y)*ao*.95+bounce)+sunC*sp*sh*alb*.4+er*alb*fr*ao;
 } else { vec2 q=h.y<4.5&&n.y<.7?vec2(atan(x.z,x.x)*2.6,x.y*1.5):x.xz; float g1=vn(q*46.),g2=vn(q*21.+5.),g=fbm(q*1.3); vec3 a=vec3(.40,.375,.335)*(.8+.28*g)+ (g1-.5)*.17+(g2-.5)*.09;
  if(h.y>4.5){ vec2 w=q*vec2(.62,.5)+vec2(fbm(q*.5)*.5); vec2 id=floor(w+vec2(.5*mod(floor(w.y),2.),0.)),fq=fract(w+vec2(.5*mod(floor(w.y),2.),0.)); float ed=min(min(fq.x,1.-fq.x),min(fq.y,1.-fq.y)); a*=.86+.26*hash(id); a=mix(vec3(.24,.27,.14)*(.7+.6*g1),a,smoothstep(.02,.055,ed+.02*g2)); a*=.93; }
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
let tick = -1; const clickSound = () => { const k = Math.floor((info().solar) / 15); if (k !== tick) { tick = k; audio.tone({ freq: k % 4 ? 1500 : 980, dur: 0.05, gain: k % 4 ? 0.018 : 0.05, type: 'triangle', send: 0.15 }); } };
const setMin = (m) => { S.min = clamp(m, 240, 1230); clickSound(); text(); };
$('#r-time').oninput = (e) => { audio.ensure(); stop(); setMin(+e.target.value); }; $('#r-day').oninput = (e) => { audio.ensure(); stop(); S.day = +e.target.value; audio.noise({ dur: 0.04, gain: 0.03, freq: 3000 }); text(); };
$('#s-city').onchange = (e) => { S.city = +e.target.value; if (!S.city) S.fresh = true; const c = CITY[S.city]; S.min = clamp(720 - 4 * (c[2] - c[3] * 15) - 100, 240, 1230); S.trail = 0; text(); audio.ensure(); audio.noise({ dur: 0.3, gain: 0.12, band: 'lowpass', freq: 220 }); };
$('#c-new').onchange = (e) => { S.fresh = e.target.checked; S.trail = 0; text(); audio.ensure(); audio.tone({ freq: 420, dur: 0.6, gain: 0.08, send: 0.4, type: 'triangle' }); };
function stop() { S.play = 0; $('#b-day').textContent = '하루 돌리기'; }
function edges() { let a = 240, b = 1230; while (a < 1230 && info(a).alt < 0.6) a += 3; while (b > 240 && info(b).alt < 0.6) b -= 3; return [a, b]; }
$('#b-day').onclick = () => { audio.ensure(); if (S.play) return stop(); const [a, b] = edges(); S.play = 1; S.min = a; S.end = b; S.from = info(a).dial.h; S.trail = 1; $('#b-day').textContent = '멈추기'; };
$('#b-now').onclick = () => { audio.ensure(); goNow(); }; audio.bindMute($('#b-mute'));
function goNow(quiet) { stop(); const n = nowAt(CITY[S.city]); Object.assign(S, n); S.min = clamp(S.min, 240, 1230); S.trail = 0; const night = info().alt < 6; if (night) S.min = clamp(Math.round(720 - info().off - 110), 240, 1230); text(); if (night && !quiet) window.WonderLab?.toast('지금은 해가 낮거나 없어서 오늘 오전으로 옮겼어요.'); }
let dr = null; cv.addEventListener('pointerdown', (e) => { audio.ensure(); try { cv.setPointerCapture(e.pointerId); } catch { /* 끝난 포인터 */ } dr = [e.clientX, e.clientY]; }); cv.addEventListener('pointermove', (e) => { if (!dr) return; S.yaw = clamp(S.yaw - (e.clientX - dr[0]) * 0.006, -1.3, 1.3); S.pitch = clamp(S.pitch + (e.clientY - dr[1]) * 0.005, 0.5, 1.45); dr = [e.clientX, e.clientY]; }); for (const t of ['pointerup', 'pointercancel']) cv.addEventListener(t, () => { dr = null; });
cv.addEventListener('keydown', (e) => { const k = { ArrowLeft: [-5, 0], ArrowRight: [5, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key]; if (!k || S.quiz) return; e.preventDefault(); stop(); S.day = clamp(S.day + k[1], 0, 365); setMin(S.min + k[0]); });

/* ---------- 그림자 읽기 ---------- */
function startQuiz() { stop(); S.quiz = { n: 0, err: [], keep: { ...S, quiz: null } }; S.city = 0; S.fresh = true; S.trail = 0; carve(HANYANG); $('#ctl').hidden = true; $('#quiz').hidden = false; $('#b-quiz').textContent = '그만 읽기'; $('#b-quiz').setAttribute('aria-pressed', 'true'); $('#b-now').hidden = true; ask(); }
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
let last = '', stamp = 0; const cur = { yaw: 0.6, pitch: 0.7, s: null, day: 1 };
loop({ render(_, dt) {
  if (S.play) { const v = (S.end - 240) / 13; S.min += dt * Math.max(50, v); clickSound(); if (S.min >= S.end) { S.min = S.end; stop(); } text(); }
  const I = info(), k = reduced() ? 60 : 9; cur.yaw = damp(cur.yaw, S.yaw, k, dt); cur.pitch = damp(cur.pitch, S.pitch, k, dt); if (!cur.s) cur.s = I.s.slice(); cur.s = cur.s.map((v, i) => damp(v, I.s[i], 22, dt)); const l = Math.hypot(...cur.s); cur.s = cur.s.map((v) => v / l); cur.day = damp(cur.day, clamp((I.alt + 7) / 13), 5, dt);
  if (!gl) return; const { N, M } = frame(I.lat), D = 5.4, tall = view.h > view.w * 1.02, sg = I.lat < 0 ? 1 : -1, near = readDial(I.lat, cur.s);
  const key = [cv.width, cv.height, carved, stamp, S.trail && !S.quiz, ...[cur.yaw, cur.pitch, cur.day, ...cur.s].map((v) => v.toFixed(4))].join(); if (key === last) return; last = key; // 바뀐 것이 없으면 다시 그리지 않는다
  gl.draw(prog, { uRes: [cv.width, cv.height], uOff: [0, tall ? -0.035 : 0.02], uCam: [Math.sin(-cur.yaw) * Math.cos(cur.pitch) * D, Math.sin(cur.pitch) * D - 0.3, -Math.cos(cur.yaw) * Math.cos(cur.pitch) * D], uS: cur.s, uN: N, uM: M, uB: N.map((v) => v * sg), uDay: cur.day, uZoom: view.w < 560 ? 1.62 : 1.72, uTrail: S.trail && !S.quiz && I.alt > 0 ? 1 : 0, uTr: [near.dec, S.from ?? 0, near.h, 0], uBowl: tb, uRim: tr });
} });
goNow(true); if (!gl) $('#why').textContent = '이 브라우저에서는 해시계를 그릴 수 없어요. WebGL2를 켜면 볼 수 있어요.';
const setup = () => { if (!gl) return; stamp++; carveBowl(); upload(tb, bowlC); carved = null; carve(info().lat); }; setup(); document.fonts?.load('800 70px "Nanum Myeongjo"', '앙부일구동지').then(setup);
if (!reduced()) { const m = S.min, [a] = edges(); S.min = a; S.play = 1; S.end = m; S.from = info(a).dial.h; S.trail = 1; } text();
window.__lab = { S, info, sun, sunDir, readDial, sigak, hm, LINE, HANYANG, text, edges, frame };
