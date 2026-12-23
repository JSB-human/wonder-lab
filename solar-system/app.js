import * as THREE from '../lib/three.js';
import { $, $$, loop, clamp, lerp, damp, rng, reduced } from '../lib/kit.js';

/* ---------- 천문 계산 ----------
 * JPL 근사 궤도요소 (1800~2050년용): a, e, 기울기, 평균 황경, 100년당 변화, 근일점 황경, 승교점 황경 */
const DAY = 864e5, J2000 = Date.UTC(2000, 0, 1, 12), RAD = Math.PI / 180, MIN = -36524, MAX = 18627;
const P = [
  { id: 'mercury', name: '수성', el: [0.38709927, 0.20563593, 7.00497902, 252.2503235, 149472.67411175, 77.45779628, 48.33076593], r: 0.95, year: 87.97, temp: '167°C', g: 0.38, tilt: 0.03, desc: '태양에 가장 가까운 작은 암석 행성입니다. 낮과 밤의 온도 차가 600°C에 이릅니다.' },
  { id: 'venus', name: '금성', el: [0.72333566, 0.00677672, 3.39467605, 181.9790995, 58517.81538729, 131.60246718, 76.67984255], r: 1.5, year: 224.7, temp: '464°C', g: 0.9, tilt: 177.4, desc: '두꺼운 이산화탄소 대기가 열을 가둬, 태양계에서 가장 뜨거운 행성입니다.' },
  { id: 'earth', name: '지구', el: [1.00000261, 0.01671123, -0.00001531, 100.46457166, 35999.37244981, 102.93768193, 0], r: 1.6, year: 365.25, temp: '15°C', g: 1, tilt: 23.4, desc: '표면에 액체 상태의 바다가 있는, 지금까지 생명이 확인된 유일한 곳입니다.' },
  { id: 'mars', name: '화성', el: [1.52371034, 0.0933941, 1.84969142, -4.55343205, 19140.30268499, -23.94362959, 49.55953891], r: 1.2, year: 686.98, temp: '-65°C', g: 0.38, tilt: 25.2, desc: '산화철 먼지로 붉습니다. 태양계에서 가장 높은 화산인 올림푸스산이 있습니다.' },
  { id: 'jupiter', name: '목성', el: [5.202887, 0.04838624, 1.30439695, 34.39644051, 3034.74612775, 14.72847983, 100.47390909], r: 4.1, year: 4332.6, temp: '-110°C', g: 2.53, tilt: 3.1, desc: '가장 큰 행성입니다. 붉은 반점은 지구보다 큰 폭풍입니다.' },
  { id: 'saturn', name: '토성', el: [9.53667594, 0.05386179, 2.48599187, 49.95424423, 1222.49362201, 92.59887831, 113.66242448], r: 3.4, year: 10759, temp: '-140°C', g: 1.07, tilt: 26.7, desc: '고리는 대부분 얼음 조각입니다. 지구에서 보이는 기울기가 해마다 달라집니다.' },
  { id: 'uranus', name: '천왕성', el: [19.18916464, 0.04725744, 0.77263783, 313.23810451, 428.48202785, 170.9542763, 74.01692503], r: 2.4, year: 30687, temp: '-195°C', g: 0.89, tilt: 97.8, desc: '자전축이 98도 기울어, 거의 누운 채로 태양을 돕니다.' },
  { id: 'neptune', name: '해왕성', el: [30.06992276, 0.00859048, 1.77004347, -55.12002969, 218.45945325, 44.96476227, 131.78422574], r: 2.35, year: 60190, temp: '-200°C', g: 1.14, tilt: 28.3, desc: '태양에서 가장 먼 행성입니다. 시속 2,000km가 넘는 바람이 붑니다.' }
];
/** 승교점·근일점 인수·기울기로 황도 좌표(AU)를 만든다 */
function orient(r, nu, w, node, inc) {
  const u = w + nu, cu = Math.cos(u), su = Math.sin(u), cn = Math.cos(node), sn = Math.sin(node), ci = Math.cos(inc);
  return [r * (cn * cu - sn * su * ci), r * (sn * cu + cn * su * ci), r * su * Math.sin(inc)];
}
function solve(M, e) { let E = M; for (let k = 0; k < 8; k++) E -= (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E)); return E; }
function posOf(p, days) {
  const [a, e, I, L0, rate, peri, node] = p.el;
  const E = solve(((L0 + (rate * days) / 36525 - peri) % 360) * RAD, e);
  const nu = 2 * Math.atan2(Math.sqrt(1 + e) * Math.sin(E / 2), Math.sqrt(1 - e) * Math.cos(E / 2));
  return orient(a * (1 - e * Math.cos(E)), nu, (peri - node) * RAD, node * RAD, I * RAD);
}
// 핼리 혜성: 1986년 2월 9일 근일점 통과, 주기 약 75년, 행성과 반대로 돈다
const HAL = { a: 17.834, e: 0.96714, node: 58.42 * RAD, w: 111.33 * RAD, inc: 162.26 * RAD, T: (Date.UTC(1986, 1, 9) - J2000) / DAY, per: 27510 };
const halAt = (nu) => orient((HAL.a * (1 - HAL.e ** 2)) / (1 + HAL.e * Math.cos(nu)), nu, HAL.w, HAL.node, HAL.inc);
function halNow(days) {
  const turn = (days - HAL.T) / HAL.per, M = (turn - Math.round(turn)) * 2 * Math.PI;
  let lo = -Math.PI, hi = Math.PI;
  for (let k = 0; k < 40; k++) { const E = (lo + hi) / 2; if (E - HAL.e * Math.sin(E) < M) lo = E; else hi = E; }
  return halAt(2 * Math.atan(Math.sqrt((1 + HAL.e) / (1 - HAL.e)) * Math.tan((lo + hi) / 4)));
}
const hyp = (v) => Math.hypot(v[0], v[1], v[2]);

/* ---------- 거리 압축 ----------
 * 보기 좋은 모드는 로그에 가깝게 줄이고, 실제 비율 모드는 거리를 그대로 쓴다. 두 모드 모두 해왕성 궤도는 100. */
const COMP = [[0.387, 11], [0.723, 17], [1, 24], [1.524, 32], [5.203, 48], [9.537, 66], [19.19, 84], [30.07, 100]];
function squash(au) {
  if (au <= COMP[0][0]) return 6 + (au / COMP[0][0]) * 5;
  for (let i = 1; i < COMP.length; i++) if (au <= COMP[i][0]) {
    const k = Math.log(au / COMP[i - 1][0]) / Math.log(COMP[i][0] / COMP[i - 1][0]);
    return lerp(COMP[i - 1][1], COMP[i][1], k);
  }
  return 100 + Math.log(au / 30.07) * 30;
}
let real = 0; // 0 = 보기 좋게, 1 = 실제 비율
function place(v, out = new THREE.Vector3()) {
  const au = hyp(v), d = lerp(squash(au), (au * 100) / 30.07, real) / au;
  return out.set(v[0] * d, v[2] * d, -v[1] * d); // 황도 북쪽을 위(y)로
}

/* ---------- 3D ---------- */
let renderer;
try { renderer = new THREE.WebGLRenderer({ canvas: $('#cv'), antialias: true, powerPreference: 'high-performance' }); }
catch { $('#fallback').hidden = false; throw new Error('WebGL을 쓸 수 없음'); }
const mobile = matchMedia('(max-width:760px)').matches;
renderer.setPixelRatio(Math.min(devicePixelRatio, mobile ? 1.75 : 2));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(42, 1, 0.05, 4000);
const controls = new THREE.OrbitControls(camera, renderer.domElement);
Object.assign(controls, { enableDamping: true, dampingFactor: 0.06, enablePan: false, minDistance: 3, maxDistance: 420, rotateSpeed: 0.6 });
const composer = new THREE.EffectComposer(renderer);
composer.addPass(new THREE.RenderPass(scene, camera));
const bloom = new THREE.UnrealBloomPass(new THREE.Vector2(1, 1), 0.42, 0.6, 1.0);
composer.addPass(bloom); composer.addPass(new THREE.OutputPass());

const NOISE = `
float h3(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float vn(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
 return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),
 mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec3 p){float a=.5,s=0.;for(int i=0;i<6;i++){s+=a*vn(p);p=p*2.03+7.1;a*=.5;}return s;}
float crater(vec3 p){vec3 i=floor(p-.5),f=p-i;float d=9.;for(int x=0;x<=1;x++)for(int y=0;y<=1;y++)for(int z=0;z<=1;z++){vec3 g=vec3(x,y,z);
 vec3 o=.25+.5*vec3(h3(i+g),h3(i+g+31.),h3(i+g+57.));float r=.2+.24*h3(i+g+11.);d=min(d,length(g+o-f)/r);}
 return smoothstep(.0,.75,d)*.55-smoothstep(.75,1.,d)*.35+smoothstep(1.,1.5,d)*.0;}`;
const VERT = `varying vec3 vO,vN,vW;void main(){vO=normalize(position);vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;vN=normalize(mat3(modelMatrix)*normal);gl_Position=projectionMatrix*viewMatrix*w;}`;
const FRAG = `uniform float t;uniform sampler2D land;uniform vec3 rim;uniform float bump;uniform vec3 ringN;uniform vec3 center;uniform float rad;
varying vec3 vO,vN,vW;${NOISE}
#if KIND==3
float height(vec3 p){return fbm(p*4.)*.8+crater(p*7.)*.18;}
#else
float height(vec3 p){return fbm(p*3.)*.5+crater(p*4.)*.6+crater(p*9.+3.)*.35;}
#endif
void main(){
 vec3 p=vO,N=normalize(vN),L=normalize(-vW),V=normalize(cameraPosition-vW),c;float gloss=0.,night=0.;

#if KIND==0||KIND==8||KIND==3
 {float h=height(p);vec3 dx=dFdx(vW),dy=dFdy(vW),a=cross(dy,N),b=cross(N,dx);float D=dot(dx,a);
  vec3 q=sign(D)*(dFdx(h)*a+dFdy(h)*b)/max(abs(D),1e-9);N=normalize(N-q*bump);}
#endif
#if KIND==0
 {float n=fbm(p*5.);c=mix(vec3(.30,.27,.25),vec3(.72,.66,.60),n*.8+crater(p*4.)*.35);}

#elif KIND==8
 {float n=smoothstep(.38,.62,fbm(p*2.1+4.));c=mix(vec3(.74,.73,.70),vec3(.33,.33,.35),n)*(.85+.3*fbm(p*14.));}

#elif KIND==1
 {vec3 q=p;q.x+=.5*fbm(p*2.+t*.01);float n=fbm(vec3(q.x*1.6,q.y*5.5+abs(p.x)*.8,q.z*1.6)+t*.006);c=mix(vec3(.72,.47,.22),vec3(.98,.88,.67),smoothstep(.25,.72,n));}

#elif KIND==2
 {vec2 uv=vec2(atan(p.x,p.z)/6.2831853+.5,asin(clamp(p.y,-1.,1.))/3.14159265+.5);float w=(fbm(p*7.)-.5)*.02;float l=texture2D(land,uv+vec2(w,w*.8)).r;
  float m=smoothstep(.42,.55,l+(fbm(p*16.)-.5)*.25);float lat=abs(p.y);float dry=smoothstep(.2,.32,lat)*(1.-smoothstep(.48,.62,lat))*smoothstep(.40,.58,fbm(p*3.+2.));
  vec3 g=mix(vec3(.10,.24,.08),vec3(.55,.43,.25),dry);g=mix(g,vec3(.22,.26,.14),smoothstep(.72,.86,lat));
  vec3 sea=mix(vec3(.012,.06,.17),vec3(.03,.22,.34),smoothstep(.2,.5,l));c=mix(sea,g,m);gloss=1.-m;
  float ice=smoothstep(.90,.94,lat+(fbm(p*9.)-.5)*.10);c=mix(c,vec3(.92,.95,.98),ice);
  vec3 q=p*vec3(1.,1.7,1.);float cl=smoothstep(.50,.74,fbm(q*2.8+fbm(q*4.+t*.012)*1.3+vec3(t*.006,0,0)));c=mix(c,vec3(1.),cl*.88);gloss*=1.-cl;
  night=m*(1.-ice)*smoothstep(.60,.80,vn(p*46.))*smoothstep(.45,.6,fbm(p*6.+9.))*(1.-cl*.8);}

#elif KIND==3
 {float n=fbm(p*2.6),d=smoothstep(.44,.62,fbm(p*1.7+3.));c=mix(vec3(.78,.40,.20),vec3(.36,.18,.12),d*.8);c=mix(c,vec3(.90,.62,.40),smoothstep(.55,.75,n)*.5);
  c=mix(c,vec3(.95,.93,.90),smoothstep(.93,.955,abs(p.y)+(fbm(p*12.)-.5)*.06));}

#elif KIND==4||KIND==5
 {float j=KIND==4?1.:.35;float w=fbm(vec3(p.x*4.,p.y*14.,p.z*4.)+t*.01)*.09*j;
  float lon=atan(p.x,p.z);vec2 sp=vec2(lon-.9,(p.y+.36)*2.3);float s=KIND==4?1.-smoothstep(.0,.30,length(sp*vec2(.62,1.))):0.;w+=s*.05*sin(length(sp)*26.-t*.15);
  float y=p.y+w;float b=.5+.5*sin(y*21.+2.*sin(y*7.));float b2=fbm(vec3(0.,y*26.,2.));
  vec3 A=KIND==4?vec3(.60,.36,.22):vec3(.74,.60,.40),B=KIND==4?vec3(.95,.86,.72):vec3(.96,.87,.66);c=mix(A,B,smoothstep(.15,.85,b*.65+b2*.45));
  c=mix(c,vec3(.55,.46,.40),smoothstep(.72,.98,abs(p.y))*.55);c=mix(c,vec3(.74,.27,.15),smoothstep(.15,.7,s));}

#elif KIND==6
 {c=mix(vec3(.55,.80,.84),vec3(.78,.93,.93),smoothstep(.2,1.,abs(p.y))+.06*sin(p.y*16.));}

#else
 {float n=fbm(vec3(p.x*2.,p.y*9.,p.z*2.)+t*.01);c=mix(vec3(.13,.28,.68),vec3(.30,.52,.90),n);c=mix(c,vec3(.92),smoothstep(.66,.80,fbm(vec3(p.x*2.5,p.y*20.,p.z*2.5)+5.))*.6);}

#endif
 float nl=dot(N,L),day=smoothstep(-.06,.22,nl)*max(nl,.0)+smoothstep(-.12,.12,nl)*.05;

#if KIND==5
 {float dn=dot(L,ringN);float k=-dot(vW-center,ringN)/dn;if(k>0.){float q=length(vW+L*k-center)/rad;float a=smoothstep(1.25,1.5,q)*(1.-smoothstep(2.2,2.28,q))*(1.-.8*smoothstep(.03,.0,abs(q-1.98)));day*=1.-.7*a;}}
#endif
 vec3 col=pow(max(c,0.),vec3(2.1))*(day*1.7+.01);
 col+=vec3(1.,.93,.8)*gloss*pow(max(dot(reflect(-L,N),V),0.),38.)*.75*step(0.,nl);
 col+=vec3(1.,.72,.38)*night*smoothstep(.02,-.18,dot(normalize(vN),L))*1.1;
 float f=pow(1.-max(dot(normalize(vN),V),0.),3.);col+=rim*f*smoothstep(-.25,.5,dot(normalize(vN),L))*1.1;
 gl_FragColor=vec4(col,1.);}`;

/** 대륙 윤곽(경도, 위도)을 대략 찍어 지구의 바다·육지 지도를 만든다 */
function landTexture() {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 512;
  const x = c.getContext('2d'); x.fillStyle = '#000'; x.fillRect(0, 0, 1024, 512); x.fillStyle = '#fff'; x.filter = 'blur(3px)';
  const poly = (pts) => { x.beginPath(); for (let i = 0; i < pts.length; i += 2) x.lineTo(((pts[i] + 180) / 360) * 1024, ((90 - pts[i + 1]) / 180) * 512); x.fill(); };
  poly([-168, 66, -156, 71, -128, 70, -110, 68, -95, 69, -82, 68, -82, 62, -94, 59, -88, 56, -80, 52, -78, 58, -77, 62, -65, 59, -56, 52, -65, 48, -66, 44, -70, 42, -75, 38, -76, 35, -81, 31, -80, 26, -83, 29, -90, 30, -97, 27, -97, 21, -91, 18, -87, 21, -88, 16, -83, 14, -82, 9, -78, 8, -85, 10, -92, 14, -104, 19, -106, 23, -112, 30, -115, 32, -110, 24, -117, 33, -122, 37, -124, 43, -125, 49, -132, 55, -140, 60, -151, 60, -158, 56, -165, 55, -160, 59, -166, 62]);
  poly([-55, 60, -44, 60, -38, 65, -22, 70, -18, 77, -30, 83, -60, 82, -70, 77, -56, 74, -52, 68]);
  poly([-80, 73, -70, 70, -62, 66, -66, 62, -74, 65, -88, 71]); poly([-90, 77, -70, 83, -62, 82, -78, 76]); poly([-118, 73, -104, 73, -106, 69, -116, 69]);
  poly([-78, 8, -72, 12, -62, 10, -51, 4, -44, -2, -35, -6, -39, -15, -41, -22, -48, -27, -53, -34, -58, -38, -65, -42, -68, -50, -69, -55, -74, -51, -73, -40, -71, -28, -70, -18, -77, -12, -81, -5, -80, 1]);
  poly([-6, 36, 10, 37, 11, 33, 20, 31, 32, 31, 36, 24, 43, 12, 51, 12, 47, 4, 40, -4, 40, -15, 35, -21, 32, -28, 26, -34, 19, -35, 15, -27, 12, -17, 13, -8, 9, 0, 8, 5, -4, 5, -12, 8, -17, 14, -16, 22, -10, 30]);
  poly([44, -16, 50, -15, 47, -25, 44, -24]);
  poly([-9, 43, -9, 37, -2, 37, 3, 42, 9, 44, 12, 42, 16, 38, 18, 40, 13, 45, 20, 40, 23, 37, 26, 40, 36, 37, 36, 31, 43, 13, 52, 16, 59, 22, 56, 26, 48, 30, 57, 27, 67, 25, 73, 19, 77, 8, 80, 14, 88, 22, 94, 16, 98, 9, 104, 1, 100, 13, 105, 9, 109, 13, 106, 20, 113, 22, 121, 28, 121, 32, 119, 36, 122, 40, 125, 39, 126, 34, 129, 35, 128, 39, 134, 43, 140, 49, 141, 53, 137, 54, 143, 59, 156, 61, 157, 51, 163, 58, 171, 60, 180, 64, 180, 69, 160, 70, 140, 73, 113, 74, 104, 78, 80, 73, 68, 68, 55, 69, 44, 67, 40, 64, 33, 67, 41, 67, 28, 71, 14, 67, 5, 61, 7, 58, 12, 56, 17, 61, 22, 65, 24, 60, 21, 55, 11, 54, 8, 55, 2, 50, -4, 48, -1, 44]);
  poly([-5, 50, 1, 51, -2, 56, -5, 58, -4, 54]); poly([-10, 52, -6, 52, -6, 55, -9, 54]); poly([-24, 64, -14, 65, -16, 66, -22, 66]);
  poly([130, 31, 135, 34, 140, 35, 142, 39, 140, 41, 136, 37, 131, 34]); poly([140, 42, 145, 43, 142, 45]); poly([95, 5, 104, -3, 106, -6, 101, -3]); poly([109, 1, 117, 7, 119, 1, 115, -4, 110, -2]); poly([106, -6, 115, -8, 108, -8]); poly([119, 0, 124, 1, 121, -1, 123, -5, 120, -4]); poly([131, -1, 141, -3, 150, -10, 143, -9, 138, -8, 133, -4]); poly([120, 18, 122, 18, 124, 12, 126, 7, 122, 8, 121, 14]); poly([80, 9, 82, 7, 80, 6]);
  poly([114, -22, 122, -18, 130, -12, 136, -12, 136, -16, 141, -17, 143, -11, 146, -19, 153, -26, 150, -37, 145, -39, 139, -36, 135, -34, 130, -32, 118, -35, 115, -33]); poly([145, -41, 148, -41, 147, -43]); poly([173, -35, 178, -38, 175, -41, 173, -40]); poly([172, -41, 174, -42, 168, -46, 167, -45]);
  poly([-180, -78, -150, -76, -100, -73, -75, -72, -60, -64, -60, -74, -30, -77, 0, -70, 50, -67, 90, -66, 140, -66, 165, -71, 180, -77, 180, -90, -180, -90]);
  const t = new THREE.CanvasTexture(c); t.wrapS = THREE.RepeatWrapping; t.anisotropy = 4; return t;
}
const land = landTexture();
// 실제 비율에서는 행성이 보이지 않으므로 위치만 점으로 찍는다
const DOT = [0xb9a999, 0xf0d29a, 0x7fb7ff, 0xe08a5a, 0xe8c9a0, 0xf2dca4, 0xa5e4e6, 0x7d9dff];
const dots = new THREE.Points(new THREE.BufferGeometry(), new THREE.PointsMaterial({ size: 5 * renderer.getPixelRatio(), sizeAttenuation: false, vertexColors: true, transparent: true, opacity: 0, depthWrite: false }));
dots.geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(24), 3));
dots.geometry.setAttribute('color', new THREE.BufferAttribute(new Float32Array(DOT.flatMap((h) => new THREE.Color(h).toArray())), 3)); dots.frustumCulled = false; scene.add(dots);
const RIM = { mercury: [0, 0, 0], venus: [.9, .7, .4], earth: [.25, .55, 1], mars: [.6, .3, .18], jupiter: [.3, .22, .15], saturn: [.3, .25, .15], uranus: [.3, .6, .65], neptune: [.2, .4, .95] };
const ball = new THREE.SphereGeometry(1, 96, 64);
const mat = (kind, rim = [0, 0, 0]) => new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, defines: { KIND: kind }, uniforms: { t: { value: 0 }, land: { value: land }, rim: { value: new THREE.Vector3(...rim) }, ringN: { value: new THREE.Vector3(0, 1, 0) }, center: { value: new THREE.Vector3() }, rad: { value: 1 }, bump: { value: 0.12 } } });

P.forEach((p, i) => {
  p.group = new THREE.Group(); p.axis = new THREE.Group(); p.axis.rotation.z = -p.tilt * RAD;
  p.mat = mat(i, RIM[p.id]); p.mesh = new THREE.Mesh(ball, p.mat); p.mesh.scale.setScalar(p.r);
  if (p.id === 'jupiter' || p.id === 'saturn') p.mesh.scale.y *= p.id === 'saturn' ? 0.9 : 0.935; // 빠른 자전으로 납작한 정도
  p.axis.add(p.mesh); p.group.add(p.axis); scene.add(p.group); p.mesh.userData.i = i;
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(361 * 3), 3));
  p.line = new THREE.Line(g, new THREE.LineBasicMaterial({ color: 0xe3b663, transparent: true, opacity: 0.26 })); p.line.frustumCulled = false; scene.add(p.line);
});
const EARTH = P[2], SAT = P[5];
const moon = new THREE.Mesh(ball, mat(8)); moon.scale.setScalar(0.43); moon.material.uniforms.bump.value = 0.035; scene.add(moon);
SAT.mat.uniforms.rad.value = SAT.r;
const ring = new THREE.Mesh(new THREE.RingGeometry(1.24, 2.3, 160, 1), new THREE.ShaderMaterial({
  side: THREE.DoubleSide, transparent: true, depthWrite: false, uniforms: { center: { value: new THREE.Vector3() }, rad: { value: SAT.r } },
  vertexShader: 'varying float q;varying vec3 vW;void main(){q=length(position.xy);vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
  fragmentShader: `varying float q;varying vec3 vW;uniform vec3 center;uniform float rad;float h(float x){return fract(sin(x*127.1)*43758.5);}float n(float x){float i=floor(x),f=fract(x);return mix(h(i),h(i+1.),f*f*(3.-2.*f));}
  void main(){float d=n(q*28.)*.4+n(q*90.)*.35+n(q*230.)*.25;float a=smoothstep(1.24,1.55,q)*.75+.08;a*=.45+.75*d;a*=1.-.93*smoothstep(.035,.02,abs(q-1.985));a*=1.-smoothstep(2.24,2.29,q);a*=1.-.25*step(2.03,q);
  vec3 L=normalize(-vW),r=vW-center;float b=dot(r,L);float s=length(r-b*L);float sh=b<0.?smoothstep(.93,1.02,s/rad):1.;
  gl_FragColor=vec4(mix(vec3(.62,.50,.36),vec3(.98,.90,.74),d)*(sh*1.05+.03),a);}` }));
ring.rotation.x = -Math.PI / 2; ring.scale.setScalar(SAT.r); SAT.axis.add(ring);

const sun = new THREE.Mesh(ball, new THREE.ShaderMaterial({ uniforms: { t: { value: 0 } }, vertexShader: VERT, fragmentShader: `uniform float t;varying vec3 vO,vN,vW;${NOISE}
 void main(){vec3 p=vO*4.;float n=fbm(p+fbm(p*1.7+t*.05)*1.5+t*.02),g=fbm(vO*26.+t*.1);float m=dot(normalize(vN),normalize(cameraPosition-vW));
 vec3 c=mix(vec3(1.,.33,.05),vec3(1.,.86,.52),smoothstep(.25,.75,n*.8+g*.25));gl_FragColor=vec4(c*(.75+1.1*pow(max(m,0.),.6)),1.);}` }));
sun.scale.setScalar(5); scene.add(sun);
const glowTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'), g = x.createRadialGradient(128, 128, 0, 128, 128, 128); g.addColorStop(0, 'rgba(255,210,140,.75)'); g.addColorStop(.2, 'rgba(255,160,70,.28)'); g.addColorStop(.5, 'rgba(255,120,40,.06)'); g.addColorStop(1, 'rgba(255,100,20,0)'); x.fillStyle = g; x.fillRect(0, 0, 256, 256); return new THREE.CanvasTexture(c); })();
const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, blending: THREE.AdditiveBlending, depthWrite: false })); glow.scale.setScalar(36); scene.add(glow);

{ // 배경 별과 은하수 띠 (실제 별자리는 아니다)
  const R = rng(7), n = 5200, pos = new Float32Array(n * 3), col = new Float32Array(n * 3), v = new THREE.Vector3(), q = new THREE.Quaternion().setFromEuler(new THREE.Euler(1.05, 0, 0.3));
  for (let i = 0; i < n; i++) {
    const band = i > 1700, a = R() * Math.PI * 2, y = band ? (R() + R() + R() - 1.5) * 0.24 : R() * 2 - 1, s = Math.sqrt(Math.max(0, 1 - y * y));
    v.set(Math.cos(a) * s, y, Math.sin(a) * s); if (band) v.applyQuaternion(q);
    v.multiplyScalar(1800).toArray(pos, i * 3);
    const b = (band ? 0.12 : 0.22) + (band ? 0.35 : 0.8) * R() ** 5, k = R();
    col.set([b * (k < .5 ? 1 : .84), b * .93, b * (k < .5 ? .84 : 1.05)], i * 3);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  scene.add(new THREE.Points(g, new THREE.PointsMaterial({ size: 2.1, sizeAttenuation: false, vertexColors: true, transparent: true, depthWrite: false })));
}
// 소행성대: 실제 장반경 범위(2.1~3.3 AU)를 케플러 속도로 돈다
const BELT = 1400, beltAu = new Float32Array(BELT), beltA = new Float32Array(BELT), beltI = new Float32Array(BELT), beltG = new THREE.BufferGeometry();
{ const R = rng(3); for (let i = 0; i < BELT; i++) { beltAu[i] = 2.1 + 1.2 * (R() + R()) / 2; beltA[i] = R() * 6.283; beltI[i] = (R() - 0.5) * 0.18; } beltG.setAttribute('position', new THREE.BufferAttribute(new Float32Array(BELT * 3), 3)); }
const belt = new THREE.Points(beltG, new THREE.PointsMaterial({ color: 0x9c8b74, size: 1.4, sizeAttenuation: false, transparent: true, opacity: 0.6 })); belt.frustumCulled = false; scene.add(belt);
// 핼리 혜성
const comet = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xaadcff, blending: THREE.AdditiveBlending, depthWrite: false })); scene.add(comet);
const TAIL = 90, tailG = new THREE.BufferGeometry(), tailR = rng(5), tailS = Array.from({ length: TAIL }, () => [tailR(), tailR() - 0.5, tailR() - 0.5]);
tailG.setAttribute('position', new THREE.BufferAttribute(new Float32Array(TAIL * 3), 3));
const tail = new THREE.Points(tailG, new THREE.PointsMaterial({ color: 0xa8d8f5, size: 1.6, sizeAttenuation: false, transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false })); tail.frustumCulled = false; scene.add(tail);
const halG = new THREE.BufferGeometry(); halG.setAttribute('position', new THREE.BufferAttribute(new Float32Array(241 * 3), 3));
const halLine = new THREE.Line(halG, new THREE.LineBasicMaterial({ color: 0x8fc4e0, transparent: true, opacity: 0.13 })); halLine.frustumCulled = false; scene.add(halLine);

function drawOrbits() {
  const v = new THREE.Vector3();
  for (const p of P) {
    const [a, e, I, , , peri, node] = p.el, arr = p.line.geometry.attributes.position;
    for (let k = 0; k <= 360; k++) { const nu = k * RAD; place(orient((a * (1 - e * e)) / (1 + e * Math.cos(nu)), nu, (peri - node) * RAD, node * RAD, I * RAD), v); arr.setXYZ(k, v.x, v.y, v.z); }
    arr.needsUpdate = true;
  }
  const h = halG.attributes.position;
  for (let k = 0; k <= 240; k++) { place(halAt((k / 240) * 2 * Math.PI), v); h.setXYZ(k, v.x, v.y, v.z); }
  h.needsUpdate = true;
}

/* ---------- 상태 ---------- */
const today = () => (Date.now() - J2000) / DAY;
let days = today(), speed = 1, sel = -1, realTarget = 0, fly = null, birth = null, clock = 0;
try { birth = localStorage.getItem('wl_solar_birth'); } catch { /* 저장 불가 */ }
const follow = new THREE.Vector3(), tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3();
const au = P.map(() => [1, 0, 0]);

const labels = P.map((p, i) => { const b = document.createElement('button'); b.textContent = p.name; b.onclick = () => select(i); $('#labels').append(b); return b; });
const halLabel = document.createElement('span'); halLabel.textContent = '핼리 혜성'; $('#labels').append(halLabel);

const home = () => { const portrait = innerWidth < innerHeight; return new THREE.Vector3(0, portrait ? 190 : 92, portrait ? 235 : 168); };
camera.position.copy(home()).multiplyScalar(reduced() ? 1 : 1.9);
function flyTo(offset, target, dur = 1.7) { fly = { t: 0, dur: reduced() ? 0.01 : dur, from: camera.position.clone().sub(controls.target), to: offset, a: controls.target.clone(), target }; controls.enabled = false; }

function select(i) {
  sel = i;
  labels.forEach((b, k) => b.classList.toggle('sel', k === i));
  P.forEach((p, k) => { p.line.material.opacity = k === i ? 0.75 : 0.26; });
  $('#info').hidden = i < 0;
  if (i < 0) { flyTo(home(), () => tmp2.set(0, 0, 0)); return; }
  if (realTarget) setReal(false);
  const p = P[i];
  $('#i-name').textContent = p.name; $('#i-desc').textContent = p.desc; $('#i-temp').textContent = p.temp;
  $('#i-grav').textContent = p.g === 1 ? '기준 1배' : `지구의 ${p.g}배`;
  $('#i-year').textContent = p.year < 1000 ? `${Math.round(p.year)}일` : `${(p.year / 365.25).toFixed(1)}년`;
  $('#c-earth').hidden = i === 2;
  paintInfo();
  // 햇빛 받는 면이 비스듬히 보이는 자리로 간다
  const dir = place(au[i], new THREE.Vector3()).normalize().negate().applyAxisAngle(new THREE.Vector3(0, 1, 0), -0.95);
  dir.y = i === 5 ? 0.62 : 0.3; dir.normalize();
  flyTo(dir.multiplyScalar(p.r * (i === 5 ? 9 : 5.6) * (innerWidth < innerHeight ? 1.5 : 1)), () => p.group.position);
}
function setReal(on) {
  realTarget = on ? 1 : 0;
  $('#b-real').setAttribute('aria-pressed', String(on)); $('#b-real').textContent = on ? '보기 좋게 줄이기' : '실제 비율로 보기';
  $('#real-note').hidden = !on;
  if (on) { sel = -1; $('#info').hidden = true; labels.forEach((b) => b.classList.remove('sel')); P.forEach((p) => { p.line.material.opacity = 0.26; }); flyTo(home(), () => tmp2.set(0, 0, 0)); }
}
function setSpeed(s) { speed = s; $$('.speeds button').forEach((b) => b.setAttribute('aria-pressed', String(+b.dataset.s === s))); }
function age(p) {
  if (!birth) return null;
  const y = (J2000 + days * DAY - Date.parse(birth)) / DAY / p.year;
  return y < 0 ? '태어나기 전' : `${y.toFixed(y < 10 ? 2 : 1)}살`;
}
/** 지구에서 본 이각으로 언제 보이는지 말한다. 황경 차만 쓰는 어림이다. */
function skyLine(i) {
  if (i === 2) return '지금 우리가 있는 곳입니다.';
  const e = au[2], p = au[i], g = [p[0] - e[0], p[1] - e[1], p[2] - e[2]], s = [-e[0], -e[1], -e[2]];
  const el = Math.acos(clamp((g[0] * s[0] + g[1] * s[1] + g[2] * s[2]) / hyp(g) / hyp(s), -1, 1)) / RAD, east = s[0] * g[1] - s[1] * g[0] > 0;
  const faint = i === 7 ? ' 망원경이 필요합니다.' : i === 6 ? ' 쌍안경이 필요합니다.' : '';
  if (el < 15) return '이날은 해와 가까워 보기 어렵습니다.';
  if (el > 150) return `이날은 거의 밤새 보입니다.${faint}`;
  return (east ? '이날은 해가 진 뒤 하늘에서 찾을 수 있습니다.' : '이날은 해 뜨기 전 하늘에서 찾을 수 있습니다.') + faint;
}
function paintInfo() {
  if (sel < 0) return;
  const p = P[sel], v = au[sel], e = au[2], de = Math.hypot(v[0] - e[0], v[1] - e[1], v[2] - e[2]);
  const eok = (x) => `${(x * 1.495978707).toFixed(x < 1 ? 2 : 1)}억 km`;
  $('#i-sun').textContent = eok(hyp(v));
  const min = de * 8.3168; $('#i-earth').textContent = min < 90 ? `빛으로 ${Math.round(min)}분` : `빛으로 ${(min / 60).toFixed(1)}시간`;
  $('#i-sky').textContent = skyLine(sel);
  const a = age(p); $('#c-age').hidden = !a; if (a) $('#i-age').textContent = a;
}
const fmt = new Intl.DateTimeFormat('ko-KR', { year: 'numeric', month: 'long', day: 'numeric' });

function resize() {
  const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); composer.setPixelRatio(renderer.getPixelRatio()); composer.setSize(w, h);
  camera.aspect = w / h; camera.updateProjectionMatrix();
}
addEventListener('resize', resize); resize();

const boxes = [], scrub = $('#scrub');
const view = { x: 0, y: 0 };
let lastReal = -1, uiAcc = 1;
P.forEach((p, i) => { au[i] = posOf(p, days); place(au[i], p.group.position); });
wire(); $('#date').textContent = fmt.format(new Date(J2000 + days * DAY));
// 행성 무늬 셰이더를 미리 준비한 뒤 시작한다 (화면이 멈추지 않게)
// 실제로 그리는 곳(composer의 버퍼)을 겨눈 채 준비해야 같은 셰이더가 만들어진다. 아니면 첫 프레임에 다시 만들며 몇 초 굳는다
renderer.setRenderTarget(composer.readBuffer); const warm = renderer.compileAsync(scene, camera); renderer.setRenderTarget(null); document.body.classList.add('warming'); await warm; document.body.classList.remove('warming');
flyTo(home(), () => tmp2.set(0, 0, 0), 2.6);
document.body.classList.add('ready');
loop({
  render(_, dt) {
    clock += dt;
    days += speed * dt; if (days > MAX) days = MIN; if (days < MIN) days = MIN;
    real = reduced() ? realTarget : Math.abs(real - realTarget) < 0.0005 ? realTarget : damp(real, realTarget, 2.6, dt);
    if (real !== lastReal) { drawOrbits(); lastReal = real; }
    const shrinkSize = lerp(1, 0.04, real);
    P.forEach((p, i) => {
      p.mat.uniforms.bump.value = 0.12 * p.r * shrinkSize;
      au[i] = posOf(p, days); place(au[i], p.group.position); p.group.position.toArray(dots.geometry.attributes.position.array, i * 3); p.group.scale.setScalar(shrinkSize);
      p.mesh.rotation.y += dt * (i === 1 ? -0.03 : i > 3 ? 0.13 : 0.07); p.mat.uniforms.t.value = clock;
    });
    dots.geometry.attributes.position.needsUpdate = true; dots.material.opacity = real; dots.visible = real > 0.02;
    SAT.mat.uniforms.center.value.copy(SAT.group.position); ring.material.uniforms.center.value.copy(SAT.group.position);
    SAT.mat.uniforms.rad.value = ring.material.uniforms.rad.value = SAT.r * shrinkSize;
    SAT.mat.uniforms.ringN.value.set(0, 1, 0).applyEuler(SAT.axis.rotation);
    // 달: 평균 황경(삭망월 29.53일)만 쓴 어림 위치
    const ml = (218.316 + 13.176396 * days) * RAD;
    moon.position.copy(EARTH.group.position).add(tmp.set(Math.cos(ml), 0.05, -Math.sin(ml)).multiplyScalar(3.7 * shrinkSize)); moon.scale.setScalar(0.43 * shrinkSize); moon.rotation.y = ml;
    sun.material.uniforms.t.value = clock; sun.scale.setScalar(lerp(5, 0.35, real)); glow.scale.setScalar(lerp(36, 9, real));

    const bp = beltG.attributes.position;
    for (let i = 0; i < BELT; i++) { const a = beltA[i] + (days / 365.25) * 6.28318 / beltAu[i] ** 1.5, r = lerp(squash(beltAu[i]), (beltAu[i] * 100) / 30.07, real); bp.setXYZ(i, Math.cos(a) * r, Math.sin(a * 3 + i) * beltI[i] * r, -Math.sin(a) * r); }
    bp.needsUpdate = true;

    const hv = halNow(days), hr = hyp(hv); place(hv, comet.position); comet.scale.setScalar(lerp(1.6, 4.5, clamp(2.5 / hr)));
    const tl = 26 * clamp(2 / hr) * lerp(1, 0.5, real), tp = tailG.attributes.position; tmp.copy(comet.position).normalize();
    for (let i = 0; i < TAIL; i++) { const [a, b, c] = tailS[i], d = a * a * tl, w = d * 0.16; tp.setXYZ(i, comet.position.x + tmp.x * d + b * w, comet.position.y + tmp.y * d + c * w, comet.position.z + tmp.z * d - b * w); }
    tp.needsUpdate = true; tail.visible = tl > 1.5;

    // 카메라: 고른 행성을 따라간다
    const goal = sel >= 0 ? P[sel].group.position : tmp2.set(0, 0, 0);
    if (fly) {
      fly.t = Math.min(1, fly.t + dt / fly.dur); const k = fly.t < 0.5 ? 4 * fly.t ** 3 : 1 - (-2 * fly.t + 2) ** 3 / 2;
      controls.target.lerpVectors(fly.a, fly.target(), k);
      const len = Math.exp(lerp(Math.log(fly.from.length()), Math.log(fly.to.length()), k));
      camera.position.copy(fly.from).normalize().lerp(tmp.copy(fly.to).normalize(), k).normalize().multiplyScalar(len).add(controls.target);
      if (fly.t >= 1) { fly = null; controls.enabled = true; }
      camera.lookAt(controls.target);
    } else { follow.subVectors(goal, controls.target); camera.position.add(follow); controls.target.copy(goal); controls.update(); }
    // 정보가 가리지 않도록 행성을 화면 빈 쪽으로 옮긴다
    const w = innerWidth, h = innerHeight, narrow = w <= 760, off = sel >= 0 ? 1 : 0;
    view.x = damp(view.x, off * ((w >= 600 && w <= 1000 && h <= 500) ? 0.2 : narrow ? 0 : 0.12), 4, dt); view.y = damp(view.y, off * (narrow && !(w >= 600 && w <= 1000 && h <= 500) ? 0.17 : 0), 4, dt);
    camera.setViewOffset(w, h, view.x * w, view.y * h, w, h);

    paintLabels(w, h);
    uiAcc += dt; if (uiAcc > 0.1) { uiAcc = 0; $('#date').textContent = fmt.format(new Date(J2000 + days * DAY)); if (document.activeElement !== scrub || speed) scrub.value = days; paintInfo(); paintReal(h); }
    composer.render();
  }
});
function paintReal(h) {
  if (!realTarget) return;
  // 화면에서 1AU가 몇 픽셀인지로 지구의 실제 지름(12,742km)을 환산한다
  const pxPerUnit = h / 2 / Math.tan((camera.fov * RAD) / 2) / camera.position.length(), px = (100 / 30.07) * pxPerUnit * (12742 / 149597870.7);
  $('#real-note').textContent = `거리를 줄이지 않은 모습입니다. 이 화면에서 지구는 지름 ${px.toFixed(4)}픽셀이라, 점은 위치만 표시합니다.`;
}
function paintLabels(w, h) {
  boxes.length = 0;
  const order = [...P.keys()].sort((a, b) => (b === sel) - (a === sel) || b - a);
  for (const i of order) {
    const p = P[i], b = labels[i]; tmp.copy(p.group.position);
    const dist = tmp.distanceTo(camera.position), pr = (p.r * p.group.scale.x * h) / 2 / Math.tan((camera.fov * RAD) / 2) / dist;
    tmp.project(camera); const x = (tmp.x * 0.5 + 0.5) * w, y = (-tmp.y * 0.5 + 0.5) * h + Math.min(pr, 200) + 2, bw = 24 + p.name.length * 8;
    const hit = boxes.some((o) => Math.abs(o[0] - x) < bw + 4 && Math.abs(o[1] - y) < 26), show = tmp.z < 1 && x > 20 && x < w - 20 && y > 90 && y < h - (w <= 760 ? 190 : 110) && !hit && i !== sel;
    b.style.visibility = show ? 'visible' : 'hidden'; if (show) { boxes.push([x, y]); b.style.transform = `translate(${x}px,${y}px) translateX(-50%)`; }
  }
  tmp.copy(comet.position).project(camera); const x = (tmp.x * 0.5 + 0.5) * w, y = (-tmp.y * 0.5 + 0.5) * h + 6;
  halLabel.style.visibility = tmp.z < 1 && x > 20 && x < w - 70 && y > 90 && y < h - 150 && sel < 0 && !boxes.some((o) => Math.abs(o[0] - x) < 60 && Math.abs(o[1] - y) < 24) ? 'visible' : 'hidden';
  halLabel.style.transform = `translate(${x + 8}px,${y}px)`;
}

function wire() {
/* ---------- 조작 ---------- */
scrub.addEventListener('input', () => { days = +scrub.value; setSpeed(0); });
$('#b-today').onclick = () => { days = today(); setSpeed(1); };
$$('.speeds button').forEach((b) => { b.onclick = () => setSpeed(+b.dataset.s); });
$('#b-real').onclick = () => setReal(!realTarget);
$('#b-close').onclick = () => select(-1);
$('#b-birth').onclick = () => { if (birth) $('#birth-in').value = birth; $('#birth').returnValue = ''; $('#birth').showModal(); };
$('#birth').addEventListener('close', () => {
  const v = $('#birth-in').value; if ($('#birth').returnValue !== 'go' || !v) return;
  birth = v; try { localStorage.setItem('wl_solar_birth', v); } catch { /* 저장 불가 */ }
  days = clamp((Date.parse(v) + DAY / 8 - J2000) / DAY, MIN, MAX); setSpeed(0); setReal(false); select(-1);
  window.WonderLab?.toast('태어난 날의 행성 자리입니다.', 2600);
});
const ray = new THREE.Raycaster(); let downAt = null;
renderer.domElement.addEventListener('pointerdown', (e) => { downAt = [e.clientX, e.clientY]; });
renderer.domElement.addEventListener('pointerup', (e) => {
  if (!downAt || Math.hypot(e.clientX - downAt[0], e.clientY - downAt[1]) > 6) return;
  ray.setFromCamera(new THREE.Vector2((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2), camera);
  const hit = ray.intersectObjects(P.map((p) => p.mesh))[0]; if (hit) select(hit.object.userData.i);
});
addEventListener('keydown', (e) => {
  if (e.target.matches?.('input') || $('#birth').open) return;
  if (e.key === 'Escape') select(-1);
  else if (e.key >= '1' && e.key <= '8') select(+e.key - 1);
  else if (e.key === ' ' && e.target === document.body) { e.preventDefault(); setSpeed(speed ? 0 : 1); }
});
setSpeed(1);
}
window.__lab = { posOf: (i, d) => posOf(P[i], d), get days() { return days; }, get sel() { return sel; }, get real() { return real; }, skyLine, select };
