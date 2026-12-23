import { $, clamp, lerp, damp, rng, reduced, fitCanvas, pointIn, audio, loop, haptic, shader } from '../lib/kit.js';

/* 길이 단위는 cm. 화면 높이가 VH cm 이고, z 는 화면 안쪽(멀어지는 쪽)으로 커진다. */
const EYE = 70, MAX = 44, RING = 2.3;
const MIX = [
  { name: '세제만', tau: 6, big: 7.2, note: '묽어서 금방 흘러내려요.' },
  { name: '설탕 섞기', tau: 11, big: 9.6, note: '끈끈해서 조금 더 버팁니다.' },
  { name: '글리세린 섞기', tau: 20, big: 12.5, note: '물이 천천히 말라 오래, 크게 갑니다.' }
];
const FIND = [
  ['twenty', '지름 20cm 넘는 방울', '바람을 줄이고 고리를 가만히 둔 채 오래 불어 보세요.'],
  ['crowd', '한꺼번에 스무 개', '누른 채로 옆으로 죽 쓸어 보세요.'],
  ['twin', '둘이 붙은 쌍둥이 방울', '비슷한 높이에서 두 방울이 부딪히면 가끔 붙어요. 사이 벽은 작은 쪽이 밀어 큰 쪽으로 휩니다.'],
  ['black', '검은 막', '막이 아주 얇아지면 반사된 빛이 서로 지워져 꼭대기가 비어 보입니다.'],
  ['far', '담장 너머로', '바람을 올리고 멀리 날려 보세요.'],
  ['chain', '1초 안에 다섯 개 터뜨리기', '모여 있을 때 빠르게 훑어 누르면 됩니다.']
];
const cv = $('#gl'), tv = $('#top'), g2 = tv.getContext('2d'), R = Math.random;
const S = shader(cv);
const list = []; const drops = [];
let W = 1, H = 1, px = 10, VH = 60, mix = 1, wind = 0.28, time = 0, found = new Set(), best = 0, pops = 0;
try { const o = JSON.parse(localStorage.getItem('wl_bubble')) || {}; found = new Set((Array.isArray(o.f) ? o.f : []).filter((k) => FIND.some((x) => x[0] === k))); best = Number.isFinite(o.b) ? o.b : 0; } catch { /* 처음 */ }
const save = () => { try { localStorage.setItem('wl_bubble', JSON.stringify({ f: [...found], b: best })); } catch { /* 저장 불가 */ } };

/* ---------- 마당 그림: 또렷하게 그린 뒤 렌즈처럼 흐린다 ---------- */
const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
function leaves(x, r, cx, cy, rad, n, hue, li) { for (let i = 0; i < n; i++) { const a = r() * 6.283, q = Math.sqrt(r()) * rad, X = cx + Math.cos(a) * q * 1.25, Y = cy + Math.sin(a) * q, up = clamp((cy - Y) / rad * 0.5 + 0.5), l = li * (0.45 + up * 0.95) * (0.7 + r() * 0.6); x.fillStyle = `hsl(${hue + r() * 26 - 8 + up * 8},${46 + r() * 22}%,${clamp(l, 5, 78)}%)`; x.beginPath(); x.ellipse(X, Y, 5 + r() * 9, 3 + r() * 4, r() * 3, 0, 7); x.fill(); } }
function yard(w, h) {
  const [c, x] = mk(w, h), r = rng(12), u = h / 900, hz = h * 0.56; x.save();
  let q = x.createLinearGradient(0, 0, 0, hz); q.addColorStop(0, '#5fa4dc'); q.addColorStop(0.6, '#a9d3ee'); q.addColorStop(1, '#eaf3ea'); x.fillStyle = q; x.fillRect(0, 0, w, h);
  for (let i = 0; i < 46; i++) { const cx = w * (0.62 + (i % 3 - 1) * 0.24) + (r() - 0.5) * w * 0.2, cy = h * (0.13 + (i % 3) * 0.055) + (r() - 0.5) * h * 0.05, s = (30 + r() * 55) * u; q = x.createRadialGradient(cx, cy, 0, cx, cy, s); q.addColorStop(0, 'rgba(255,255,255,.6)'); q.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = q; x.fillRect(cx - s, cy - s, s * 2, s * 2); }
  // 먼 산과 이웃집 지붕
  for (const [y, col, k] of [[0.40, '#8fb0b4', 1], [0.45, '#6f9a7c', 2]]) { x.fillStyle = col; x.beginPath(); x.moveTo(0, h); for (let i = 0; i <= w; i += 8) x.lineTo(i, h * y - (Math.sin(i / w * 5 * k + k) * 26 + Math.sin(i / w * 13 + k * 2) * 9) * u); x.lineTo(w, h); x.fill(); }
  const tile = (X, Y, L, D) => { x.fillStyle = '#4b5258'; x.beginPath(); x.moveTo(X - 34 * u, Y + D); x.quadraticCurveTo(X + 20 * u, Y + D * 0.7, X + 46 * u, Y); x.lineTo(X + L - 46 * u, Y); x.quadraticCurveTo(X + L - 20 * u, Y + D * 0.7, X + L + 34 * u, Y + D); x.fill(); x.strokeStyle = '#70797f'; x.lineWidth = 3 * u; for (let i = X; i < X + L; i += 15 * u) { x.beginPath(); x.moveTo(i, Y + 6 * u); x.lineTo(i, Y + D); x.stroke(); } x.fillStyle = '#efe2c6'; x.fillRect(X, Y + D, L, 90 * u); x.fillStyle = '#7b5334'; for (let i = 0; i < 5; i++) x.fillRect(X + i * L / 4 - 5 * u, Y + D, 10 * u, 90 * u); };
  tile(w * 0.17, h * 0.4, 300 * u, 56 * u);
  // 나무: 화면을 덮는 왼쪽 큰 그늘
  leaves(x, r, w * 0.98, h * 0.36, 170 * u, 900, 92, 42); leaves(x, r, w * 0.36, h * 0.45, 130 * u, 700, 98, 40);
  x.strokeStyle = '#3a2a1c'; x.lineWidth = 46 * u; x.lineCap = 'round'; x.beginPath(); x.moveTo(w * 0.07, h * 0.75); x.quadraticCurveTo(w * 0.1, h * 0.4, w * 0.05, 0); x.stroke(); x.lineWidth = 18 * u; x.beginPath(); x.moveTo(w * 0.09, h * 0.3); x.quadraticCurveTo(w * 0.2, h * 0.16, w * 0.4, h * 0.1); x.stroke();
  leaves(x, r, 0, h * 0.1, 330 * u, 2300, 95, 30); leaves(x, r, w * 0.22, h * 0.02, 200 * u, 1300, 88, 40); leaves(x, r, w * 0.38, h * 0.03, 110 * u, 420, 82, 50); leaves(x, r, 0, h * 0.42, 130 * u, 600, 100, 24);
  // 돌담과 기와
  const wy = h * 0.5; x.fillStyle = '#b59a74'; x.fillRect(0, wy, w, h * 0.14); for (let j = 0; j < 5; j++) for (let i = -1; i < w / (44 * u) + 1; i++) { const s = r(); x.fillStyle = `hsl(${28 + s * 14},${14 + s * 12}%,${46 + r() * 26}%)`; x.beginPath(); x.ellipse((i + (j % 2) * 0.5) * 44 * u + r() * 8, wy + (j + 0.6) * 25 * u, (17 + r() * 5) * u, (9 + r() * 3) * u, 0, 0, 7); x.fill(); }
  x.fillStyle = '#3e474c'; x.fillRect(0, wy - 20 * u, w, 26 * u); for (let i = 0; i < w; i += 17 * u) { x.fillStyle = '#66727a'; x.beginPath(); x.arc(i, wy + 4 * u, 7.5 * u, 0, 7); x.fill(); x.fillStyle = '#8a969c'; x.fillRect(i - 2 * u, wy - 22 * u, 4 * u, 22 * u); }
  // 풀밭과 나뭇잎 사이로 떨어진 빛
  const gy = h * 0.635; q = x.createLinearGradient(0, gy, 0, h); q.addColorStop(0, '#86a94e'); q.addColorStop(0.5, '#6f963f'); q.addColorStop(1, '#47702f'); x.fillStyle = q; x.fillRect(0, gy, w, h);
  for (let i = 0; i < 3600; i++) { const y = gy + r() ** 0.8 * (h - gy), k = (y - gy) / (h - gy); x.strokeStyle = `hsla(${72 + r() * 34},52%,${28 + r() * 34}%,.7)`; x.lineWidth = 1 + k * 2; const X = r() * w; x.beginPath(); x.moveTo(X, y); x.lineTo(X + (r() - 0.5) * 6, y - 5 - k * 18); x.stroke(); }
  for (let i = 0; i < 60; i++) { const y = gy + (h - gy) * r(), k = 0.4 + (y - gy) / (h - gy); x.fillStyle = `rgba(236,246,150,${0.16 + r() * 0.3})`; x.beginPath(); x.ellipse(r() * w * 0.75, y, 46 * k * u, 10 * k * u, 0, 0, 7); x.fill(); x.fillStyle = 'rgba(24,52,24,.2)'; x.beginPath(); x.ellipse(r() * w * 0.4, y, 90 * k * u, 15 * k * u, 0, 0, 7); x.fill(); }
  // 장독대
  x.fillStyle = '#a39c8e'; x.fillRect(w * 0.985 - 330 * u, h * 0.665, 460 * u, 24 * u); const jar = (X, Y, s) => { q = x.createLinearGradient(X - s, 0, X + s, 0); q.addColorStop(0, '#a5673c'); q.addColorStop(0.28, '#7a4223'); q.addColorStop(1, '#2c160c'); x.fillStyle = q; x.beginPath(); x.moveTo(X - s * 0.55, Y); x.bezierCurveTo(X - s * 1.2, Y - s * 0.8, X - s * 1.05, Y - s * 1.7, X - s * 0.6, Y - s * 1.95); x.lineTo(X + s * 0.6, Y - s * 1.95); x.bezierCurveTo(X + s * 1.05, Y - s * 1.7, X + s * 1.2, Y - s * 0.8, X + s * 0.55, Y); x.fill(); x.fillStyle = '#5b3018'; x.beginPath(); x.ellipse(X, Y - s * 2, s * 0.78, s * 0.2, 0, 0, 7); x.fill(); x.fillStyle = '#fff3d8'; x.beginPath(); x.ellipse(X - s * 0.5, Y - s * 1.45, s * 0.1, s * 0.24, 0.3, 0, 7); x.fill(); };
  jar(w * 0.985 - 270 * u, h * 0.675, 46 * u); jar(w * 0.985 - 20 * u, h * 0.675, 66 * u); jar(w * 0.985 - 150 * u, h * 0.68, 60 * u); jar(w * 0.985 - 215 * u, h * 0.7, 36 * u);
  // 빨랫줄: 햇빛이 비치는 이불 호청
  const ly = (X) => h * 0.30 + Math.sin((X / w - 0.18) * 3.3) * 26 * u; x.strokeStyle = '#eee'; x.lineWidth = 2.4 * u; x.beginPath(); for (let i = w * 0.12; i <= w; i += 10) x.lineTo(i, ly(i)); x.stroke();
  const cloth = (X, L, D, a, b) => { q = x.createLinearGradient(X, 0, X + L, 0); for (let i = 0; i <= 10; i++) q.addColorStop(i / 10, i % 2 ? a : b); x.fillStyle = q; x.beginPath(); x.moveTo(X, ly(X)); x.lineTo(X + L, ly(X + L)); for (let i = 0; i <= 10; i++) x.lineTo(X + L * (1 - i / 10), ly(X) + D + Math.sin(i * 1.7) * 7 * u); x.fill(); };
  cloth(w * 0.56, 190 * u, 205 * u, '#ffffff', '#dfe6ee'); cloth(w * 0.56 + 210 * u, 72 * u, 120 * u, '#e98d76', '#cf6a55'); cloth(w * 0.56 - 96 * u, 74 * u, 110 * u, '#7fb4c9', '#5b95ae');
  x.restore(); return c;
}
function blooms(w, h) { const [c, x] = mk(w, h), r = rng(77), u = h / 900; const N = 15; for (let i = 0; i < N; i++) { const X = (i + r()) / N * w, Y = h * (0.9 + r() * 0.12), s = (26 + r() * 26) * u; x.strokeStyle = '#3d6a2c'; x.lineWidth = 5 * u; x.beginPath(); x.moveTo(X, Y); x.quadraticCurveTo(X + 10, Y + 60, X - 10, h + 80); x.stroke(); const col = ['#f3a8c4', '#fff', '#e0688f', '#f9d0de'][i % 4]; for (let k = 0; k < 8; k++) { x.save(); x.translate(X, Y); x.scale(1, 0.72); x.rotate(k * 0.785 + i); x.fillStyle = col; x.beginPath(); x.ellipse(s * 0.62, 0, s * 0.5, s * 0.25, 0, 0, 7); x.fill(); x.restore(); } x.fillStyle = '#f2c22e'; x.beginPath(); x.ellipse(X, Y, s * 0.24, s * 0.18, 0, 0, 7); x.fill(); } return c; }
/** 방울에 비치는 사방 풍경 (가로 360°, 세로 180°) */
function around() {
  const [c, x] = mk(1024, 512), r = rng(5); let q = x.createLinearGradient(0, 0, 0, 262); q.addColorStop(0, '#6aaee6'); q.addColorStop(0.7, '#c4e2f5'); q.addColorStop(1, '#ffffff'); x.fillStyle = q; x.fillRect(0, 0, 1024, 512);
  for (let i = 0; i < 90; i++) { const cx = r() * 1024, cy = 60 + r() * 130, s = 18 + r() * 50; q = x.createRadialGradient(cx, cy, 0, cx, cy, s); q.addColorStop(0, 'rgba(255,255,255,.8)'); q.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = q; x.fillRect(cx - s, cy - s, 2 * s, 2 * s); }
  q = x.createLinearGradient(0, 256, 0, 512); q.addColorStop(0, '#7d9a4e'); q.addColorStop(0.5, '#4d6b30'); q.addColorStop(1, '#26361c'); x.fillStyle = q; x.fillRect(0, 262, 1024, 250);
  for (let i = 0; i < 1500; i++) { const X = r() * 1024, t = 0.5 + 0.5 * Math.sin(X / 1024 * 6.283 * 3 + 1) * Math.sin(X / 1024 * 6.283 * 2); x.fillStyle = `hsl(${88 + r() * 30},45%,${10 + r() * 22}%)`; x.beginPath(); x.ellipse(X, 262 - r() * (14 + t * 62), 7 + r() * 6, 4 + r() * 4, r() * 3, 0, 7); x.fill(); }
  // 등 뒤에 선 집: 기와지붕과 흰 벽, 환한 창
  x.fillStyle = '#2d3338'; x.beginPath(); x.moveTo(392, 214); x.quadraticCurveTo(440, 200, 456, 168); x.lineTo(600, 168); x.quadraticCurveTo(616, 200, 664, 214); x.fill(); x.fillStyle = '#efe6d2'; x.fillRect(412, 214, 232, 62); x.fillStyle = '#5a3a22'; for (let i = 0; i <= 5; i++) x.fillRect(410 + i * 46, 214, 6, 62); x.fillStyle = '#8a9da5'; x.fillRect(470, 224, 34, 40); x.fillRect(562, 224, 34, 40); return c;
}

/* ---------- 얇은 막 간섭: 광학 두께(n·d)마다 가시광 전체를 더해 색을 만든다 ---------- */
const OPD = 2200;
export function filmTable(n = 512) {
  const gs = (l, m, a, b) => Math.exp(-0.5 * ((l - m) / (l < m ? a : b)) ** 2), out = new Float32Array(n * 3), white = [0, 0, 0];
  const L = []; for (let l = 390; l <= 710; l += 5) { const X = 1.056 * gs(l, 599.8, 37.9, 31) + 0.362 * gs(l, 442, 16, 26.7) - 0.065 * gs(l, 501.1, 20.4, 26.2), Y = 0.821 * gs(l, 568.8, 46.9, 40.5) + 0.286 * gs(l, 530.9, 16.3, 31.1), Z = 1.217 * gs(l, 437, 11.8, 36) + 0.681 * gs(l, 459, 26, 13.8); const c = [3.2406 * X - 1.5372 * Y - 0.4986 * Z, -0.9689 * X + 1.8758 * Y + 0.0415 * Z, 0.0557 * X - 0.204 * Y + 1.057 * Z]; L.push([l, c]); c.forEach((v, i) => (white[i] += v)); }
  for (let i = 0; i < n; i++) { const d = i / (n - 1) * OPD; for (const [l, c] of L) { const s = Math.sin(2 * Math.PI * d / l) ** 2; for (let k = 0; k < 3; k++) out[i * 3 + k] += c[k] * s / white[k]; } }
  return out;
}
const TABLE = filmTable();

/* ---------- 셰이더 ---------- */
const BLUR = `uniform sampler2D uT;uniform float uR,uA,uBoost;
void main(){vec4 s=vec4(0);float w=0.;float j=fract(sin(dot(gl_FragCoord.xy,vec2(12.9,78.2)))*43758.5)*6.28;for(int i=0;i<150;i++){float f=float(i)+.5,r=sqrt(f/150.),a=f*2.39996+j*.12;vec2 q=uv+vec2(cos(a)/uA,sin(a))*r*uR;vec4 c=texture(uT,vec2(q.x,1.-q.y));c.rgb=pow(c.rgb,vec3(2.2));float l=max(c.r,max(c.g,c.b));float k=1.+uBoost*smoothstep(.62,1.,l);s+=c*k;w+=k;}o=s/w;}`;
const BG = `uniform sampler2D uB,uF;uniform float uT;uniform vec2 uS;void main(){vec2 q=(uv-.5)*.965+.5+uS;vec3 c=texture(uB,q).rgb;vec4 f=texture(uF,(uv-.5)*.94+.5+uS*2.4+vec2(sin(uT*.6+uv.x*5.)*.006*(1.-uv.y),0));c=mix(c,f.rgb,f.a);float sh=smoothstep(.55,1.,1.-uv.x)*smoothstep(.2,1.,uv.y);vec2 a=uv-vec2(.02,1.06);float ray=.5+.5*sin(atan(a.y,a.x)*34.+sin(uT*.13)*1.5);c+=vec3(1.,.9,.62)*pow(max(0.,1.-length(a*vec2(1.,1.))*.85),2.)*(.16+.1*ray);o=vec4(c,1);}`;
const OUT = `uniform sampler2D uB;uniform float uG;void main(){vec3 c=texture(uB,uv).rgb;if(uG>.5){vec2 d=uv-.5;c*=1.06-.42*dot(d,d);c=c/(1.+max(vec3(0),c-.72)*.62);c=pow(clamp(c,0.,1.),vec3(1./2.2));}o=vec4(c,1);}`;
const VB = `#version 300 es
in vec2 q;in vec4 a0,a1,a2,a3;out vec2 vP;flat out vec4 b0,b1,b2,b3;uniform vec2 uRes;
void main(){vP=q*1.16;b0=a0;b1=a1;b2=a2;b3=a3;vec2 p=a0.xy+vP*a0.z*max(a1.x,a1.y);gl_Position=vec4(p/uRes*2.-1.,0,1);gl_Position.y*=-1.;}`;
// a0: x,y(px),r(px),투명도  a1: 늘어남 x,y, 기울기, 두께(nm)  a2: 씨앗, 나이, 터짐, 이웃면 거리  a3: 이웃면 방향 xyz, 벽 그리기
const FB = `#version 300 es
precision highp float;in vec2 vP;flat in vec4 b0,b1,b2,b3;out vec4 o;uniform sampler2D uEnv,uLut;uniform float uT;uniform vec2 uRes;uniform vec3 uSun;
float h3(vec3 p){p=fract(p*.3183+vec3(.1,.2,.3));p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
float thick(vec3 p){float a=uT*.22+b2.x*7.;float c=cos(a),s=sin(a);p.xz=mat2(c,-s,s,c)*p.xz;vec3 w=p*1.5+b2.x*9.;float n=n3(w+vec3(0,uT*.10,0)),m=n3(w*1.9+vec3(n*2.6,uT*.17,n*1.7)),k=n3(vec3(p.x*2.2+m*2.5,p.y*6.+n*4.-uT*.12,p.z*2.2+m*2.));
float up=p.y*.5+.5;float dr=mix(1.32,.20,pow(up,.82));return b1.w*(dr+(n-.5)*.34+(k-.5)*.42*(1.-up*.45)+(m-.5)*.18);}
vec3 env(vec3 r){vec2 e=vec2(atan(r.x,r.z)/6.28318+.5,.5-asin(clamp(r.y,-1.,1.))/3.14159);vec3 c=pow(textureLod(uEnv,e,clamp(log2(520./b0.z),.6,4.5)).rgb,vec3(2.2));return c*(.35+2.7*smoothstep(-.1,.35,r.y));}
vec3 film(vec3 n,vec3 v,float d,out float R){float c=abs(dot(n,v));float ct=sqrt(1.-(1.-c*c)/1.7689);float F=.0201+.9799*pow(1.-c,5.);vec3 I=texture(uLut,vec2(clamp(d,4.,1600.)*1.33*ct/${OPD}.,.5)).rgb;I=mix(vec3(dot(I,vec3(.33))),I,1.25);I=max(I,0.);vec3 q=4.*F*I/((1.-F)*(1.-F)+4.*F*I);R=dot(q,vec3(.333));vec3 r=reflect(v,n);float s=max(dot(r,uSun),0.);return q*(env(r)*2.1+vec3(1.,.95,.85)*(pow(s,2600.)*900.+pow(s,160.)*5.));}
void main(){float cs=cos(b1.z),sn=sin(b1.z);vec2 p=mat2(cs,-sn,sn,cs)*vP*max(b1.x,b1.y)/b1.xy;float r2=dot(p,p);float aa=2.2/b0.z;if(r2>1.+aa*2.)discard;
float edge=1.-smoothstep(1.-aa,1.+aa*.6,sqrt(r2));float z=sqrt(max(0.,1.-min(r2,.9995)));vec3 v=normalize(vec3((b0.xy-uRes*.5)/uRes.y*vec2(1.,-1.)*.8,-1.));
vec3 q=vec3(p.x,p.y,z);vec3 A=vec3(1./b1.x,1./b1.y,1.);vec3 n1=q*A,n2=vec3(q.xy,-q.z)*A;n1.xy=n1.xy*mat2(cs,-sn,sn,cs);n2.xy=n2.xy*mat2(cs,-sn,sn,cs);n1=normalize(n1);n2=normalize(n2);
float R;vec3 c=vec3(0);float al=0.;bool lk=dot(b3.xyz,b3.xyz)>.1;
float hole=2.2*b2.z;vec3 hp=normalize(vec3(sin(b2.x*40.)*.6,cos(b2.x*31.)*.6,.6));
if(!lk||dot(n1,b3.xyz)<b2.w)if(b2.z<=0.||distance(n1,hp)>hole){c+=film(n1,v,thick(n1),R);al+=R;}
if(!lk||dot(n2,b3.xyz)<b2.w)if(b2.z<=0.||distance(n2,hp)>hole){c+=film(n2,v,thick(n2),R)*.85;al+=R;}
if(lk&&b3.w>.5&&b2.z<=0.){vec3 N=b3.xyz;float nz=abs(N.z)<.08?.08:N.z;float zz=(b2.w-dot(N.xy,n1.xy))/nz;vec3 w=vec3(n1.xy,zz);if(dot(w,w)<1.){c+=film(normalize(N+w*.12),v,b1.w*(.75-w.y*.5+.35*(n3(w*3.+uT*.1)-.5)),R);al+=R;}}
c+=vec3(.95,.98,1.)*pow(1.-z,7.)*.05*(b2.z>0.?0.:1.);
edge*=b0.w;o=vec4(c*edge,clamp(al*.8,0.,.92)*edge);}`;

let P = null, FBO = null;
function initGL() {
  const g = S.gl, mkp = (vs, fs) => { const p = g.createProgram(); for (const [t, s] of [[g.VERTEX_SHADER, vs], [g.FRAGMENT_SHADER, fs]]) { const o = g.createShader(t); g.shaderSource(o, s); g.compileShader(o); if (!g.getShaderParameter(o, g.COMPILE_STATUS)) throw new Error(g.getShaderInfoLog(o)); g.attachShader(p, o); } g.linkProgram(p); return p; };
  P = { blur: S.program(BLUR), bg: S.program(BG), out: S.program(OUT), bub: mkp(VB, FB), u: {} };
  for (const k of ['uEnv', 'uLut', 'uT', 'uRes', 'uSun']) P.u[k] = g.getUniformLocation(P.bub, k);
  P.vao = g.createVertexArray(); g.bindVertexArray(P.vao); const qb = g.createBuffer(); g.bindBuffer(g.ARRAY_BUFFER, qb); g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), g.STATIC_DRAW); let l = g.getAttribLocation(P.bub, 'q'); g.enableVertexAttribArray(l); g.vertexAttribPointer(l, 2, g.FLOAT, false, 0, 0);
  P.data = new Float32Array(MAX * 16); P.buf = g.createBuffer(); g.bindBuffer(g.ARRAY_BUFFER, P.buf); g.bufferData(g.ARRAY_BUFFER, P.data.byteLength, g.DYNAMIC_DRAW); for (let i = 0; i < 4; i++) { l = g.getAttribLocation(P.bub, 'a' + i); if (l < 0) continue; g.enableVertexAttribArray(l); g.vertexAttribPointer(l, 4, g.FLOAT, false, 64, i * 16); g.vertexAttribDivisor(l, 1); } g.bindVertexArray(null);
  P.env = up(around(), g.REPEAT, true); const n = TABLE.length / 3, d = new Uint8Array(n * 4); for (let i = 0; i < n; i++) { for (let k = 0; k < 3; k++) d[i * 4 + k] = clamp(TABLE[i * 3 + k], 0, 1) * 255; d[i * 4 + 3] = 255; } P.lut = S.texture(n, 1, { data: d });
}
function up(c, wrap, mip) { const g = S.gl, t = g.createTexture(); g.bindTexture(g.TEXTURE_2D, t); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, c); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_S, wrap || g.CLAMP_TO_EDGE); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MAG_FILTER, g.LINEAR); if (mip) g.generateMipmap(g.TEXTURE_2D); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, mip ? g.LINEAR_MIPMAP_LINEAR : g.LINEAR); return t; }
const freeT = (t) => { if (t) { S.gl.deleteTexture(t.tex); S.gl.deleteFramebuffer(t.fb); } };
let bgT = null, fgT = null, painted = '';
function paint() {
  const w = Math.round(900 * clamp(W / H, 0.42, 2.4)), key = w + ''; if (key === painted) return; painted = key; const g = S.gl, A = yard(w, 900), B = blooms(w, 900), a = up(A), b = up(B); freeT(bgT); freeT(fgT);
  bgT = S.target(Math.round(w * 0.6), 540); fgT = S.target(Math.round(w * 0.3), 270); S.draw(P.blur, { uT: a, uR: 0.013, uA: w / 900, uBoost: 5 }, bgT); S.draw(P.blur, { uT: b, uR: 0.035, uA: w / 900, uBoost: 0 }, fgT); g.deleteTexture(a); g.deleteTexture(b);
}

/* ---------- 방울 ---------- */
const scale = (z) => EYE / (EYE + z), sx = (b) => W / 2 + b.x * px * scale(b.z), sy = (b) => H / 2 - b.y * px * scale(b.z);
function add(o) { if (list.length >= MAX) { const f = list.reduce((a, b) => (b.z > a.z && b !== blow.b ? b : a)); kill(f); } const b = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, r: 3, d: 600, seed: R(), age: 0, a: 0, av: 0, ang: R() * 3, tau: MIX[mix].tau * (0.75 + R() * 0.5), pop: 0, mate: null, fade: 1, held: false, ...o }; list.push(b); return b; }
function kill(b) { const i = list.indexOf(b); if (i >= 0) list.splice(i, 1); if (b.mate) { b.mate.mate = null; b.mate = null; } }
const chain = [];
function burst(b, byHand) {
  if (b.pop) return; b.pop = 0.001; if (b.mate) { const m = b.mate; m.mate = b.mate = null; m.av += 5; } b.held = false; pops++;
  const s = scale(b.z), v = clamp(s * 1.1) * (byHand ? 1 : 0.6), X = sx(b), Y = sy(b); if (audio.ctx) { const f = clamp(5200 / b.r, 320, 3000); audio.noise({ dur: 0.035, gain: 0.16 * v, freq: f * 1.6, q: 0.8, pan: X / W * 2 - 1 }); audio.tone({ freq: f, slideTo: f * 0.45, dur: 0.06, gain: 0.12 * v, pan: X / W * 2 - 1, send: 0.12 }); }
  const n = Math.min(26, 7 + b.r * 2 | 0); for (let i = 0; i < n && drops.length < 260; i++) { const a = R() * 6.283, q = b.r * px * s; drops.push({ x: X + Math.cos(a) * q, y: Y + Math.sin(a) * q, vx: -Math.cos(a) * q * (0.4 + R()) + (R() - 0.5) * 60, vy: -Math.sin(a) * q * (0.4 + R()) + (R() - 0.5) * 60, t: 0.35 + R() * 0.4, s: (0.7 + R() * 1.3) * s, h: R() * 360 }); }
  if (byHand) { haptic(6); chain.push(time); while (chain.length && time - chain[0] > 1) chain.shift(); if (chain.length >= 5) find('chain'); }
}
function find(k) { if (found.has(k)) return; found.add(k); save(); paintFinds(); const f = FIND.find((x) => x[0] === k); say(`관찰했어요: ${f[1]}`, 4); if (audio.ctx) [0, 4, 9].forEach((s, i) => audio.tone({ freq: 660 * 2 ** (s / 12), at: audio.now + i * 0.09, dur: 0.4, gain: 0.07, send: 0.4 })); window.WonderLab?.record({ cm: best, found: found.size }, (p, q) => q.cm > (p.cm || 0) || q.found > (p.found || 0)); }
let sayT = 0; const say = (t, s = 2.5) => { $('#say').textContent = t; sayT = s; };

/* 고리와 불기 */
const wand = { x: 0, y: -14, tx: 0, ty: -14, vx: 0, sp: 0, on: false, wet: 1 }, blow = { on: false, t: 0, b: null, lim: 9, gap: 0, cut: 1.5 };
let touched = false, idle = 0, breath = null;
function startBlow() { blow.on = true; blow.t = 0; blow.gap = 0; newOne(); audio.ensure(); if (audio.ctx) { const c = audio.ctx, s = c.createBufferSource(); audio.noise({ dur: 0.01, gain: 0.0002 }); s.buffer = audio._noise; s.loop = true; const f = c.createBiquadFilter(), g = c.createGain(); f.type = 'bandpass'; f.frequency.value = 620; f.Q.value = 0.7; g.gain.value = 0; g.gain.setTargetAtTime(0.05, c.currentTime, 0.08); s.connect(f).connect(g).connect(audio.master); s.start(); breath = { s, f, g }; } }
function newOne() { blow.lim = MIX[mix].big * (0.86 + R() * 0.24); blow.b = add({ x: wand.x, y: wand.y, z: 1, r: 0.6, held: true, d: 1000 }); blow.t = 0; }
function letGo() { const b = blow.b; blow.b = null; if (!b || b.pop) return; if (b.r < 0.9) { kill(b); return; } b.held = false; b.mine = true; b.age = 0; b.vz = 26 - b.r; b.vy = 3; b.vx = clamp(wand.vx * 0.25, -30, 30); b.av = 3.2; b.ang = 0; const cm = b.r * 2; if (cm > best) { best = +cm.toFixed(1); save(); } if (cm >= 20) find('twenty'); window.WonderLab?.record({ cm: best, found: found.size }, (p, q) => q.cm > (p.cm || 0) || q.found > (p.found || 0)); if (cm > 9) { say(`지름 ${cm.toFixed(1)}cm${cm >= best ? ', 지금까지 가장 커요' : ''}`); haptic(12); } if (audio.ctx) audio.tone({ freq: 240 + 900 / b.r, slideTo: 420 + 900 / b.r, dur: 0.1, gain: 0.06, send: 0.2 }); return b; }
function endBlow() { if (!blow.on) return; blow.on = false; letGo(); if (breath) { const c = audio.ctx; breath.g.gain.setTargetAtTime(0, c.currentTime, 0.05); breath.s.stop(c.currentTime + 0.4); breath = null; } }

const gust = (t) => Math.sin(t * 0.53) * 0.5 + Math.sin(t * 1.27 + 1) * 0.3 + Math.sin(t * 0.19 + 2) * 0.4;
function step(dt) {
  time += dt; const w = wind * wind * 46 + wind * 6, G = (0.75 + 0.6 * gust(time));
  const px0 = wand.x; wand.x = damp(wand.x, wand.tx, 22, dt); wand.y = damp(wand.y, wand.ty, 22, dt); wand.vx = (wand.x - px0) / dt; wand.sp = damp(wand.sp, Math.abs(wand.vx), 14, dt);
  if (blow.on) {
    blow.t += dt; blow.gap -= dt; let b = blow.b;
    if (b && b.pop) blow.b = b = null;
    if (!b && blow.gap <= 0) { newOne(); b = blow.b; }
    if (b) {
      b.r = Math.cbrt(b.r ** 3 + (18 + 320 * clamp(blow.t / 1.1) + (wand.sp > 12 ? 130 : 0)) * dt * 1.4); b.x = wand.x; b.y = wand.y - 0.05 * b.r; b.z = 1 + b.r * 0.94; const q = b.r / blow.lim; b.d = lerp(1050, 120, clamp(q * q)); b.a = Math.sin(time * 31) * 0.012 * (1 + q * 2.2) + clamp(wand.vx * 0.002, -0.1, 0.1); b.ang = 0;
      if (wand.sp > 12 && b.r > blow.cut) { const o = letGo(); if (o) { o.vx = wand.vx * 0.32 + (R() - 0.5) * 9; o.vy = (R() - 0.2) * 12; o.vz = 10 + R() * 26; o.d = 420 + R() * 500; } blow.gap = 0.03; blow.cut = 1.2 + R() * R() * 2.6; }
      else if (q > 1 || (q > 0.8 && w * Math.abs(G) > 30 && R() < dt * 2)) { burst(b, false); blow.b = null; blow.gap = 0.5; blow.t = 0; say(wind > 0.6 ? '바람이 세서 막이 버티지 못했어요.' : `${(b.r * 2).toFixed(0)}cm에서 막이 다 늘어나 터졌어요. 조금 먼저 놓아 보세요.`); }
      if (breath) { breath.f.frequency.value = 520 + 60 * Math.min(b.r, 10); breath.g.gain.setTargetAtTime(0.05 + 0.02 * Math.sin(time * 9), audio.now, 0.1); }
    }
  } else if (!touched) { idle -= dt; if (idle <= 0 && list.length < 11) { idle = 0.9 + R() * 1.6; const k = VH * W / H * 0.5; add({ x: (R() - 0.65) * k * 1.5, y: -VH * 0.52, z: 4 + R() * 50, r: 2 + R() * R() * 5, vy: 14 + R() * 8, vx: 4, vz: 3, d: 520 + R() * 420, av: 2 }); } }
  for (let i = list.length - 1; i >= 0; i--) {
    const b = list[i]; if (b.pop) { b.pop += dt * 8; if (b.pop > 1) kill(b); continue; }
    // 막 흔들림: 반지름이 클수록 느리다 (r^-1.5)
    const om = clamp(230 / b.r ** 1.5, 8, 40); if (!b.held) { b.av += (-om * om * b.a - 1.5 * b.av) * dt; b.a = clamp(b.a + b.av * dt * 0.35, -0.24, 0.24); }
    if (b.held) continue; b.age += dt; b.d *= Math.exp(-dt / b.tau);
    const hgt = clamp(b.y / VH + 0.6, 0.25, 1.4), tvx = w * G * hgt + Math.sin(time * 0.9 + b.seed * 40 + b.y * 0.06) * 2.6, tvy = -1.6 - 5 / (b.r + 2) * 0.3 + Math.sin(time * 0.6 + b.x * 0.07 + b.seed * 30) * 3.4 + (0.8 + wind) * 2.3 * Math.max(0, Math.sin(time * 0.31 + b.x * 0.04)), tvz = 2 + w * 0.3, k = 1.6 / (0.6 + b.r * 0.18);
    b.vx = damp(b.vx, tvx, k, dt); b.vy = damp(b.vy, tvy, k, dt); b.vz = damp(b.vz, tvz, k * 0.7, dt); b.x += b.vx * dt; b.y += b.vy * dt; b.z = Math.max(0.5, b.z + b.vz * dt);
    if (b.d * 0.2 < 34 && b.r > 2.4 && b.z < 90 && b.mine) find('black');
    if (b.d * 0.2 < 20 || (wind > 0.75 && R() < dt * 0.05 * b.r)) { burst(b, false); continue; }
    if (b.z > 150 && b.x * scale(b.z) * px < W / 2) { if (b.mine && b.y > -8) find('far'); }
    if (b.z > 230 || Math.abs(sx(b) - W / 2) > W / 2 + b.r * px + 60 || sy(b) > H + b.r * px + 60) { kill(b); continue; }
    if (b.y < -VH * 0.42 - b.z * 0.12 && b.vy < 0) { burst(b, false); continue; } // 풀밭에 닿음
  }
  // 부딪힘: 밀어내거나, 가끔 막 하나를 나눠 붙는다
  for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
    const a = list[i], b = list[j]; if (a.pop || b.pop) continue; const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, D = Math.hypot(dx, dy, dz) || 1e-3;
    if (a.mate === b) { const L = Math.sqrt(a.r * a.r + b.r * b.r - a.r * b.r), e = (D - L) / D, m = a.r ** 2 / (a.r ** 2 + b.r ** 2), s = 1 - Math.exp(-14 * dt); a.x += dx * e * (1 - m) * s; a.y += dy * e * (1 - m) * s; a.z += dz * e * (1 - m) * s; b.x -= dx * e * m * s; b.y -= dy * e * m * s; b.z -= dz * e * m * s; for (const v of ['vx', 'vy', 'vz']) { const c = a[v] * m + b[v] * (1 - m); a[v] = lerp(a[v], c, s); b[v] = lerp(b[v], c, s); } a.a *= 1 - 3 * dt; b.a *= 1 - 3 * dt; continue; }
    const ov = a.r + b.r - D; if (ov <= 0) continue;
    if (!a.held && !b.held && !a.mate && !b.mate && Math.min(a.r, b.r) > 1.6 && Math.max(a.r, b.r) / Math.min(a.r, b.r) < 2.4 && R() < dt * 9) { a.mate = b; b.mate = a; a.av += 3; b.av += 3; if (a.mine || b.mine) find('twin'); if (audio.ctx) audio.tone({ freq: 520, slideTo: 380, dur: 0.09, gain: 0.05, send: 0.2 }); continue; }
    if (a.held || b.held || a.mate || b.mate || R() < 1) { const f = ov * 60 * dt / D, m = a.r / (a.r + b.r); if (!a.held) { a.vx -= dx * f * (1 - m) * 2; a.vy -= dy * f * (1 - m) * 2; a.vz -= dz * f * (1 - m) * 2; } if (!b.held) { b.vx += dx * f * m * 2; b.vy += dy * f * m * 2; b.vz += dz * f * m * 2; } a.av += f * 0.8; b.av += f * 0.8; }
  }
  if (touched && list.filter((b) => !b.pop && !b.held).length >= 20) find('crowd');
  for (let i = drops.length - 1; i >= 0; i--) { const d = drops[i]; d.t -= dt; d.vy += 420 * dt; d.vx *= 1 - 3 * dt; d.x += d.vx * dt; d.y += d.vy * dt; if (d.t <= 0) drops.splice(i, 1); }
  if (sayT > 0) { sayT -= dt; if (sayT <= 0) $('#say').textContent = touched ? MIX[mix].note : $('#say').textContent; }
}

/* ---------- 그리기 ---------- */
const SUN = (() => { const v = [-0.52, 0.62, 0.59], l = Math.hypot(...v); return v.map((x) => x / l); })();
function render() {
  const g = S.gl, dp = view.dpr; if (!FBO || !bgT) return;
  const s = reduced() ? 0 : 1; S.draw(P.bg, { uB: bgT, uF: fgT, uT: time, uS: [Math.sin(time * 0.21) * 0.004 * s, Math.cos(time * 0.17) * 0.003 * s] }, FBO);
  const L = [...list].sort((a, b) => b.z - a.z), d = P.data; let n = 0;
  for (const b of L) {
    if (n >= MAX) break; const k = scale(b.z), o = n * 16, st = 1 + b.a, sq = 1 / Math.sqrt(st); d[o] = sx(b) * dp; d[o + 1] = sy(b) * dp; d[o + 2] = b.r * px * k * dp; d[o + 3] = clamp((230 - b.z) / 60) * clamp(b.age * 6 + (b.held ? 1 : 0.4));
    d[o + 4] = st; d[o + 5] = sq; d[o + 6] = b.ang; d[o + 7] = b.d; d[o + 8] = b.seed; d[o + 9] = b.age; d[o + 10] = b.pop; d[o + 11] = 2; d[o + 12] = d[o + 13] = d[o + 14] = d[o + 15] = 0;
    if (b.mate) { const m = b.mate, dx = m.x - b.x, dy = m.y - b.y, dz = -(m.z - b.z), D = Math.hypot(dx, dy, dz) || 1; d[o + 11] = clamp((D * D + b.r * b.r - m.r * m.r) / (2 * D) / b.r, -0.98, 0.98); d[o + 12] = dx / D; d[o + 13] = dy / D; d[o + 14] = dz / D; d[o + 15] = b.seed > m.seed ? 1 : 0; } n++;
  }
  if (n) { g.useProgram(P.bub); g.bindVertexArray(P.vao); g.bindBuffer(g.ARRAY_BUFFER, P.buf); g.bufferSubData(g.ARRAY_BUFFER, 0, d, 0, n * 16); g.activeTexture(g.TEXTURE0); g.bindTexture(g.TEXTURE_2D, P.env); g.activeTexture(g.TEXTURE1); g.bindTexture(g.TEXTURE_2D, P.lut); g.uniform1i(P.u.uEnv, 0); g.uniform1i(P.u.uLut, 1); g.uniform1f(P.u.uT, time); g.uniform2f(P.u.uRes, cv.width, cv.height); g.uniform3fv(P.u.uSun, SUN); g.bindFramebuffer(g.FRAMEBUFFER, FBO.fb); g.viewport(0, 0, FBO.w, FBO.h); g.enable(g.BLEND); g.blendFunc(g.ONE, g.ONE_MINUS_SRC_ALPHA); g.drawArraysInstanced(g.TRIANGLE_STRIP, 0, 4, n); g.disable(g.BLEND); g.bindVertexArray(null); }
  S.draw(P.out, { uB: FBO, uG: 1 });
  over();
}
function over() {
  const x = g2; x.clearRect(0, 0, W, H);
  for (const d of drops) { x.globalAlpha = clamp(d.t * 4); x.fillStyle = `hsl(${d.h},70%,88%)`; x.beginPath(); x.arc(d.x, d.y, d.s, 0, 7); x.fill(); } x.globalAlpha = 1;
  // 고리: 초록 플라스틱, 안쪽에 비눗물 막
  const X = W / 2 + wand.x * px, Y = H / 2 - wand.y * px, r = RING * px, tilt = clamp(wand.vx * 0.004, -0.35, 0.35); x.save(); x.translate(X, Y); x.rotate(0.22 + tilt); x.lineCap = 'round';
  const L = H; for (const [w, c] of [[9, '#1f5b35'], [7, '#3f9a55'], [2, '#a7e0a0']]) { x.strokeStyle = c; x.lineWidth = w * px / 13; x.beginPath(); x.moveTo(w === 2 ? -1.6 : 0, r * 1.06); x.lineTo(w === 2 ? -1.6 : 0, L); x.stroke(); }
  if (!blow.b) { const q = x.createLinearGradient(-r, -r, r, r), h = time * 24; q.addColorStop(0, `hsla(${h % 360},70%,80%,.12)`); q.addColorStop(0.5, `hsla(${(h + 110) % 360},75%,80%,.34)`); q.addColorStop(1, `hsla(${(h + 220) % 360},70%,75%,.12)`); x.fillStyle = q; x.beginPath(); x.ellipse(0, 0, r, r * 0.94, 0, 0, 7); x.fill(); }
  for (const [w, c, o] of [[8.5, '#1c5230', 0], [6.4, '#43a15a', 0], [2, '#c5f0b8', -1]]) { x.strokeStyle = c; x.lineWidth = w * px / 13; x.beginPath(); x.ellipse(o, o, r, r * 0.94, 0, 0, 7); x.stroke(); }
  x.strokeStyle = '#1c5230'; x.lineWidth = 1.4; for (let i = 0; i < 26; i++) { const a = i / 26 * 6.283; x.beginPath(); x.moveTo(Math.cos(a) * r * 0.97, Math.sin(a) * r * 0.91); x.lineTo(Math.cos(a) * r * 0.88, Math.sin(a) * r * 0.82); x.stroke(); }
  x.restore();
  if (blow.b && blow.b.r > 2.6) { const t = `${(blow.b.r * 2).toFixed(1)}cm`; x.font = '400 19px Jua, sans-serif'; x.textAlign = 'center'; x.lineWidth = 4; x.strokeStyle = 'rgba(20,45,24,.75)'; x.fillStyle = '#fffdf2'; const ty = Math.max(150, Y - blow.b.r * px - 14); x.strokeText(t, X, ty); x.fillText(t, X, ty); }
}

/* ---------- 조작 ---------- */
const toWorld = (p, t) => { wand.tx = (p.x - W / 2) / px; wand.ty = (H / 2 - p.y) / px + (t ? 74 / px : 0); };
const hit = (p) => { let m = null; for (const b of list) if (!b.pop && !b.held && Math.hypot(sx(b) - p.x, sy(b) - p.y) < Math.max(20, b.r * px * scale(b.z) + 3) && (!m || b.z < m.z)) m = b; return m; };
let pid = null, popping = false;
cv.addEventListener('pointerdown', (e) => {
  if (pid !== null) return; pid = e.pointerId; try { cv.setPointerCapture(pid); } catch { /* 없음 */ } audio.ensure(); if (!touched) { touched = true; sayT = 6; } const p = pointIn(cv, e), h = hit(p), t = e.pointerType !== 'mouse';
  if (h) { burst(h, true); popping = true; if (h.r * 2 > 6 && list.length < 2) say('톡.'); return; }
  toWorld(p, t); wand.x = wand.tx; wand.y = wand.ty; startBlow();
});
cv.addEventListener('pointermove', (e) => { const p = pointIn(cv, e); if (popping && e.pointerId === pid) { const h = hit(p); if (h) burst(h, true); } if (pid === null || e.pointerId === pid) toWorld(p, e.pointerType !== 'mouse'); });
const fin = (e) => { if (e.pointerId !== pid) return; pid = null; popping = false; endBlow(); };
cv.addEventListener('pointerup', fin); cv.addEventListener('pointercancel', fin); window.addEventListener('blur', () => { pid = null; popping = false; endBlow(); });
const keys = new Set(); cv.addEventListener('keydown', (e) => { if (e.code.startsWith('Arrow')) { keys.add(e.code); e.preventDefault(); } if (e.code === 'Space') { e.preventDefault(); if (!e.repeat && !blow.on) { touched = true; startBlow(); } } if (e.key === 'x') { const b = list.filter((q) => !q.pop && !q.held).sort((a, c) => c.r - a.r)[0]; if (b) burst(b, true); } });
cv.addEventListener('keyup', (e) => { keys.delete(e.code); if (e.code === 'Space') endBlow(); });
function keyMove(dt) { const v = 55 * dt; if (keys.has('ArrowLeft')) wand.tx -= v; if (keys.has('ArrowRight')) wand.tx += v; if (keys.has('ArrowUp')) wand.ty += v; if (keys.has('ArrowDown')) wand.ty -= v; const k = W / px / 2 - 2; wand.tx = clamp(wand.tx, -k, k); wand.ty = clamp(wand.ty, -VH * 0.45, VH * 0.45); }

MIX.forEach((m, i) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = m.name; b.setAttribute('role', 'radio'); b.onclick = () => { mix = i; paintMix(); say(m.note, 4); audio.ensure(); if (audio.ctx) audio.tone({ freq: 300, slideTo: 460, dur: 0.12, gain: 0.05 }); }; $('#mix').append(b); });
$('#mix').addEventListener('keydown', (e) => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d) { e.preventDefault(); mix = (mix + d + 3) % 3; paintMix(); $('#mix').children[mix].focus(); } });
const paintMix = () => [...$('#mix').children].forEach((b, i) => { b.setAttribute('aria-checked', String(i === mix)); b.tabIndex = i === mix ? 0 : -1; });
function paintFinds() { $('#cnt').textContent = `${found.size}/${FIND.length}`; $('#finds').replaceChildren(...FIND.map(([k, t, h]) => { const li = document.createElement('li'); li.className = found.has(k) ? 'on' : ''; const b = document.createElement('b'), s = document.createElement('span'); b.textContent = t; s.textContent = h; li.append(b, s); return li; })); }
$('#wind').oninput = (e) => { wind = e.target.value / 100; };
const note = (o) => { $('#note').hidden = !o; $('#b-note').setAttribute('aria-expanded', String(o)); if (o) $('#b-shut').focus(); };
$('#b-note').onclick = () => note($('#note').hidden); $('#b-shut').onclick = () => { note(false); $('#b-note').focus(); }; document.addEventListener('keydown', (e) => { if (e.key === 'Escape') note(false); });
audio.bindMute($('#b-mute')); paintMix(); paintFinds();

let view = { dpr: 1 };
if (!S) { $('#say').textContent = '이 브라우저에서는 WebGL2를 쓸 수 없어 방울을 그리지 못합니다.'; }
else {
  initGL(); let tm = 0;
  view = fitCanvas(cv, { onResize(w, h, dpr) { W = w; H = h; VH = w < 700 ? 58 : 56; px = h / VH; freeT(FBO); FBO = S.target(Math.round(w * dpr), Math.round(h * dpr)); if (!bgT) paint(); else { clearTimeout(tm); tm = setTimeout(paint, 200); } } });
  fitCanvas(tv, { ctx: g2 });
  const k = VH * W / H / 2; wand.tx = wand.x = k * ((W >= 600 && W <= 1000 && H <= 500) ? -0.08 : 0.28); wand.ty = wand.y = -VH * 0.27; touched = false;
  const start = [[0.18, 0.12, 6, 7.6, 760], [-0.42, -0.06, 12, 4.6, 620], [0.62, -0.02, 20, 4.2, 900], [-0.12, 0.27, 38, 4.4, 480], [0.5, 0.31, 30, 3.4, 700], [-0.66, -0.22, 24, 2.7, 560], [-0.2, -0.24, 10, 2.2, 820], [0.36, -0.13, 46, 3, 380], [0.02, -0.08, 70, 3.2, 640]];
  for (const [x, y, z, r, d] of start) add({ x: x * k * (W < 700 ? 1.25 : 1) / scale(z), y: y * VH / scale(z), z, r, d, tau: 24, age: 1, a: 0.04 });
  const lp = loop({ hz: 120, step: (dt) => { keyMove(dt); step(dt); }, render });
  window.__lab = { list, blow, wand, FIND, table: TABLE, OPD, get found() { return [...found]; }, get best() { return best; }, get pops() { return pops; }, get px() { return px; }, add, burst, scr: (b) => ({ x: sx(b), y: sy(b) }), set wind(v) { wind = v; }, loop: lp };
}
