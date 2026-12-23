import { $, clamp, lerp, damp, fitCanvas, pointIn, audio, loop, haptic, reduced, rng, shader } from '../lib/kit.js';
import { TIMES, POLES, LAND } from './data.js';

/* ---------- 구면 계산 ---------- */
const D = Math.PI / 180, dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (v) => { const l = Math.hypot(...v) || 1; return v.map((x) => x / l); };
const xyz = (lo, la) => [Math.cos(la * D) * Math.cos(lo * D), Math.cos(la * D) * Math.sin(lo * D), Math.sin(la * D)], ll = (v) => [Math.atan2(v[1], v[0]) / D, Math.asin(clamp(v[2], -1, 1)) / D];
const qa = (ax, a) => { const s = Math.sin(a / 2); return [Math.cos(a / 2), ax[0] * s, ax[1] * s, ax[2] * s]; }, conj = (q) => [q[0], -q[1], -q[2], -q[3]];
const mul = (a, b) => [a[0] * b[0] - a[1] * b[1] - a[2] * b[2] - a[3] * b[3], a[0] * b[1] + a[1] * b[0] + a[2] * b[3] - a[3] * b[2], a[0] * b[2] - a[1] * b[3] + a[2] * b[0] + a[3] * b[1], a[0] * b[3] + a[1] * b[2] - a[2] * b[1] + a[3] * b[0]];
const rot = (q, v) => { const [w, x, y, z] = q, [a, b, c] = v, tx = 2 * (y * c - z * b), ty = 2 * (z * a - x * c), tz = 2 * (x * b - y * a); return [a + w * tx + y * tz - z * ty, b + w * ty + z * tx - x * tz, c + w * tz + x * ty - y * tx]; };
const slerp = (a, b, t) => { let d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3]; if (d < 0) { b = b.map((v) => -v); d = -d; } if (d > 0.9999) { const q = a.map((v, i) => lerp(v, b[i], t)), l = Math.hypot(...q); return q.map((v) => v / l); } const h = Math.acos(d), s = Math.sin(h), p = Math.sin((1 - t) * h) / s, r = Math.sin(t * h) / s; return a.map((v, i) => p * v + r * b[i]); };
/** a를 b로 옮기는 가장 짧은 회전 */
const between = (a, b) => { const c = cross(a, b), d = dot(a, b); if (d < -0.9999) return qa(unit(cross(a, Math.abs(a[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0])), Math.PI); const l = Math.hypot(1 + d, ...c); return [(1 + d) / l, c[0] / l, c[1] / l, c[2] / l]; };
const angle = (a, b) => Math.acos(clamp(dot(a, b), -1, 1)) / D;

/* ---------- 판 ---------- */
const PID = [101, 102, 201, 301, 304, 401, 501, 503, 505, 525, 601, 602, 603, 604, 606, 701, 702, 801, 802, 813], N = PID.length, IX = Object.fromEntries(PID.map((p, i) => [p, i]));
const KEY = PID.map((p) => [[1, 0, 0, 0], ...TIMES.map((_, i) => { const [lo, la, a] = POLES[p].slice(i * 3, i * 3 + 3); return qa(xyz(lo, la), a * D); })]), TT = [0, ...TIMES];
/** 지금 위치를 t백만 년 전 위치로 옮기는 회전 */
function pose(i, t) { let k = 0; while (k < TT.length - 2 && TT[k + 1] <= t) k++; return slerp(KEY[i][k], KEY[i][k + 1], clamp((t - TT[k]) / (TT[k + 1] - TT[k]))); }
const inside = (P, x, y) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if ((P[i][1] > y) !== (P[j][1] > y) && x < (P[j][0] - P[i][0]) * (y - P[i][1]) / (P[j][1] - P[i][1]) + P[i][0]) c = !c; return c; };
const GREEN = [[-42, 57], [-55, 63], [-59, 68], [-75, 75.5], [-74, 78.3], [-66, 80.4], [-61, 82], [-55, 85], [-8, 85], [-8, 70], [-26, 67.4], [-30, 63]];
const INDIA = [[66.4, 25], [67, 30], [70, 33], [73.5, 34.6], [77.5, 32], [81, 30], [85, 28.2], [89, 27.6], [92.5, 27.9], [96, 28.4], [94.4, 24], [92.4, 20.5], [90, 15], [84, 3], [74, 3], [66, 20]];
const ARABIA = [[34, 31.6], [35, 29.4], [34.6, 28], [38, 22], [41, 16], [43.2, 12.6], [51.6, 12.6], [61, 20], [59.5, 25], [56.6, 26.6], [51, 28.5], [48, 31.5], [45, 35], [42, 37.3], [36.5, 37], [35, 35]];
/** 땅 한 점이 어느 판인지. 큰 경계만 손으로 나눴다(섬 몇 곳은 이웃 판에 붙임). */
function plateAt(x, y) {
  if (y < -60) return 802; if (inside(GREEN, x, y)) return 102;
  if (x < -168 && y > 60) return 401; if (x < -30) return y < 13 && (x > -77.3 || y < 7) ? 201 : 101;
  if (x > 165 && y < -33) return 813; if (x > 111 && y < -10 || x > 130.5 && y < 0.5) return 801;
  if (x > 42.8 && x < 52 && y < -11) return 702; if (inside(ARABIA, x, y)) return 503; if (inside(INDIA, x, y)) return 501;
  const med = x < -5.5 ? 35.9 : x < 11.5 ? lerp(35.9, 38, (x + 5.5) / 17) : x < 26 ? lerp(37.5, 33.6, (x - 11.5) / 14.5) : 32.5; if (x < 52 && y < med) return 701;
  if (x < 3.2 && x > -12 && y < 43.2) return 304; if (x > 26 && x < 45 && y < 41.9 && y > 35.5) return 525; if (x >= 44 && x < 73 && y < (x < 54 ? 38.6 : 37)) return 505;
  if (x >= 74 && x < 99 && y < 36 && y > 27) return 606; if (x > 91 && (x < 99.6 && y < 28 || x < 106.2 && y < 6 && y < 104.5 - x)) return 603; if (x >= 99 && x < 111 && y < 22.4 || x < 131 && x > 95 && y < 20) return 604;
  if (x >= 98 && x < 123 && y < (x < 111 ? 33.4 : x < 117 ? 32 : 33.6)) return 602; if (x >= 74 && x < 150 && y < 42.5) return 601;
  return x > 60 || x < -168 ? 401 : 301;
}

/* ---------- 땅 지도를 텍스처로: 해안까지 거리와 판 번호 ---------- */
const TW = 1440, TH = 720, landMask = new Uint8Array(TW * TH), idMap = new Uint8Array(TW * TH), sdf = new Float32Array(TW * TH);
{
  const c = document.createElement('canvas'); c.width = TW; c.height = TH; const x = c.getContext('2d', { willReadFrequently: true }); x.fillStyle = '#fff'; x.beginPath();
  for (const p of LAND) { for (let i = 0; i < p.length; i += 2) x[i ? 'lineTo' : 'moveTo']((p[i] / 10 + 180) * TW / 360, (p[i + 1] / 10 + 90) * TH / 180); x.closePath(); } x.fill(); const px = x.getImageData(0, 0, TW, TH).data; for (let i = 0; i < TW * TH; i++) landMask[i] = px[i * 4 + 3] > 127 ? 1 : 0;
  /** 가장 가까운 표시 칸 찾기 (Felzenszwalb 거리 변환, 경도는 이어진다고 보고 좌우 여백) */
  const edt = (want) => {
    const INF = 1e9, f = new Float32Array(TW * TH), src = new Int32Array(TW * TH), n = Math.max(TW * 1.25, TH) | 0, v = new Int32Array(n + 1), z = new Float32Array(n + 2);
    const line = (len, get, put) => { let k = 0; v[0] = 0; z[0] = -INF; z[1] = INF; for (let q = 1; q < len; q++) { let s; do { const r = v[k]; s = (get(q) + q * q - get(r) - r * r) / (2 * q - 2 * r); } while (s <= z[k] && --k >= 0); k++; v[k] = q; z[k] = s; z[k + 1] = INF; } k = 0; for (let q = 0; q < len; q++) { while (z[k + 1] < q) k++; put(q, v[k], (q - v[k]) ** 2 + get(v[k])); } };
    const g0 = new Float32Array(TW * TH), s0 = new Int32Array(TW * TH); for (let i = 0; i < TW; i++) { const tmp = new Float32Array(TH); for (let j = 0; j < TH; j++) tmp[j] = landMask[j * TW + i] === want ? 0 : 1e6; line(TH, (q) => tmp[q], (q, w, d) => { g0[q * TW + i] = d; s0[q * TW + i] = w * TW + i; }); }
    const pad = TW / 8 | 0; for (let j = 0; j < TH; j++) line(TW + pad * 2, (q) => g0[j * TW + (q - pad + TW) % TW], (q, w, d) => { const i = q - pad; if (i >= 0 && i < TW) { f[j * TW + i] = d; src[j * TW + i] = s0[j * TW + (w - pad + TW) % TW]; } }); return { f, src };
  };
  const a = edt(1), b = edt(0), own = new Uint8Array(TW * TH); for (let j = 0; j < TH; j++) for (let i = 0; i < TW; i++) if (landMask[j * TW + i]) own[j * TW + i] = IX[plateAt((i + 0.5) * 360 / TW - 180, (j + 0.5) * 180 / TH - 90)];
  for (let i = 0; i < TW * TH; i++) { sdf[i] = (landMask[i] ? Math.sqrt(b.f[i]) - 0.5 : 0.5 - Math.sqrt(a.f[i])) * 0.25; idMap[i] = landMask[i] ? own[i] : own[a.src[i]]; }
}
const cell = (q) => { const [lo, la] = ll(q); return clamp(Math.floor((la + 90) * 4), 0, TH - 1) * TW + clamp(Math.floor((lo + 180) * 4), 0, TW - 1); };

/* ---------- 상태 ---------- */
const S = { t: 250, play: false, wait: 1.4, lon: 5, lat: -8, vlon: 0, free: false, fossil: false, pin: { q: xyz(126.98, 37.57), i: IX[601], name: '서울' }, puz: null }; const P = PID.map((_, i) => pose(i, 250));
const setPoses = () => { for (let i = 0; i < N; i++) P[i] = pose(i, S.t); };

/* 화석 산지 (대표 산출지의 대략 위치) */
const FOS = [
  ['메소사우루스', '#1d5c8f', [[-50, -25], [19, -28]], '민물 파충류. 남아메리카와 아프리카'],
  ['키노그나투스', '#c8722a', [[-68, -34.5], [26.5, -31]], '뭍에 살던 동물. 남아메리카와 아프리카'],
  ['리스트로사우루스', '#7a3b6e', [[25, -29.5], [87, 23.7], [-172, -85]], '뭍에 살던 동물. 아프리카·인도·남극'],
  ['글로소프테리스', '#3f7d3a', [[-52, -28], [29, -26], [84, 21], [160, -83], [150, -29]], '씨앗으로 퍼진 식물. 남쪽 다섯 땅']
].map(([name, col, at, note]) => ({ name, col, note, at: at.map(([a, b]) => ({ q: xyz(a, b), i: IX[plateAt(a, b)] })) }));
$('#fossil').innerHTML = FOS.map((f) => `<li><i style="background:${f.col}"></i><span><b>${f.name}</b> <em>${f.note}</em></span></li>`).join('');

/* 시대: 색은 국제층서위원회 표의 색, 경계는 백만 년 */
const ERA = [['트라이아스기', 250, 201.4, '#8f4a9a'], ['쥐라기', 201.4, 143.1, '#3aa9bd'], ['백악기', 143.1, 66, '#84b95c'], ['고제3기', 66, 23, '#e79a5c'], ['신제3기', 23, 2.58, '#ecd44e'], ['제4기', 2.58, 0, '#f6ef9a']];
const CAP = [[240, '거의 모든 대륙이 하나로 모인 판게아예요. 서울이 있는 땅은 지구 뒤편, 바다 건너 떨어진 조각이었어요.'], [215, '공룡이 처음 나타날 무렵이에요. 걸어서 남극까지 갈 수 있던 때였어요.'], [185, '북아메리카와 아프리카 사이에서 큰 화산 활동이 일어나고, 판게아가 갈라지기 시작해요.'], [150, '틈으로 바닷물이 들어와 대서양이 태어나요.'], [118, '남쪽 덩어리 곤드와나도 갈라져요. 인도가 떨어져 나옵니다.'], [88, '남아메리카와 아프리카가 헤어져 남대서양이 열려요.'], [68, '인도가 혼자 북쪽으로 빠르게 올라가요.'], [58, '큰 소행성이 떨어진 무렵(6,600만 년 전)이에요. 새를 뺀 공룡이 사라져요.'], [38, '인도가 아시아에 다가와 부딪히고, 히말라야가 솟기 시작해요.'], [12, '남극이 외따로 남아 얼음에 덮여요. 아라비아는 아프리카에서 떨어지며 홍해를 열어요.'], [0.6, '우리가 아는 지도와 거의 같아졌어요.'], [-1, '지금의 지구예요. 대륙은 오늘도 한 해에 몇 cm씩 움직여요.']];
const ago = (t) => { if (t < 0.5) return '지금'; const m = Math.round(t), u = Math.floor(m / 100), r = m % 100; return `${u ? `${u}억 ` : ''}${r ? `${(r * 100).toLocaleString('ko-KR')}만 ` : ''}년 전`; };

/* ---------- 그리기 ---------- */
const gc = $('#globe'), oc = $('#over'), o = oc.getContext('2d'); let W = 1, H = 1, G = { x: 0, y: 0, r: 1 };
fitCanvas(oc, { ctx: o, onResize: (w, h) => { W = w; H = h; const sm = w <= 860; if (sm) { const top = h < 700 ? 122 : 158, bot = h - 68 - 252, r = Math.min(w * 0.47, Math.max(70, (bot - top) / 2)); G = { x: w / 2, y: Math.max(top + r, (top + bot) / 2), r }; } else { const r = Math.min((w - 380) * 0.49, (h - 190) * 0.5); G = { x: 372 + (w - 400) / 2, y: 84 + r, r }; } if (w >= 600 && w <= 1000 && h <= 500) { const x0 = 238, x1 = w - 124, r = Math.min((x1 - x0) * 0.49, (h - 84) * 0.5); G = { x: (x0 + x1) / 2, y: 8 + r, r }; } } });
const gv = fitCanvas(gc, { maxDpr: 1.5 });
let gl = null, prog, tSdf, tId; try { gl = shader(gc); } catch { gl = null; }
const TINT = { 101: '#b9694a', 102: '#c9b48e', 201: '#8d9a4e', 301: '#d2b266', 304: '#d2b266', 401: '#ccab63', 501: '#c0637a', 503: '#d99a4a', 505: '#cbaa66', 525: '#cfae62', 601: '#d3a45c', 602: '#cda05c', 603: '#c79f62', 604: '#c4a463', 606: '#cca262', 701: '#dd9c3c', 702: '#d08a3a', 801: '#b8512f', 802: '#dfe2da', 813: '#8c9a72' };
const hex = (c) => [1, 3, 5].map((i) => (parseInt(c.slice(i, i + 2), 16) / 255) ** 2.2), tint = PID.flatMap((p) => hex(TINT[p])), hot = new Float32Array(N);
if (gl) {
  const a = new Uint8Array(TW * TH * 4), b = new Uint8Array(TW * TH * 4); for (let i = 0; i < TW * TH; i++) { a[i * 4] = clamp(128 + sdf[i] * 16, 0, 255); b[i * 4] = idMap[i]; a[i * 4 + 3] = b[i * 4 + 3] = 255; }
  tSdf = gl.texture(TW, TH, { data: a, wrap: gl.gl.REPEAT }); tId = gl.texture(TW, TH, { data: b, wrap: gl.gl.REPEAT, filter: gl.gl.NEAREST });
  prog = gl.program(`
uniform vec2 uRes; uniform vec3 uG; uniform mat3 uV; uniform mat3 uR[${N}]; uniform vec3 uTint[${N}]; uniform float uHot[${N}]; uniform sampler2D uSdf, uId;
float h(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float n(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fb(vec3 p){return n(p)*.5+n(p*2.1)*.27+n(p*4.3)*.15+n(p*9.1)*.08;}
void main(){
  vec2 px=vec2(gl_FragCoord.x,uRes.y-gl_FragCoord.y); vec2 e=(px-uG.xy)/uG.z; e.y=-e.y; float r=length(e);
  vec3 bg=vec3(.835,.765,.63)*(.96+.07*n(vec3(px*.35,1.)))*(1.03-.12*length(px/uRes-.5));
  vec2 s=(e-vec2(.07,-.12)); bg*=1.-.5*exp(-pow(max(0.,length(s*vec2(1.,1.02))-.93)*7.,1.3));
  vec3 col=bg;
  if(r<1.004){
    float z=sqrt(max(0.,1.-r*r)); vec3 P=uV*vec3(e,z);
    float best=-9.; int who=-1; vec3 Q=vec3(0);
    for(int i=0;i<${N};i++){ vec3 q=P*uR[i]; vec2 t=vec2(atan(q.y,q.x)/6.2831853+.5,asin(clamp(q.z,-1.,1.))/3.14159265+.5);
      int k=int(textureLod(uId,t,0.).r*255.+.5); if(k!=i) continue; float d=(textureLod(uSdf,t,0.).r*255.-128.)/16.+uHot[i]*.0; if(d>best){best=d;who=i;Q=q;} }
    float g=fb(P*7.), w=fb(P*22.+3.);
    vec3 sea=mix(vec3(.035,.115,.145),vec3(.055,.2,.215),g); sea=mix(sea,vec3(.16,.37,.34),smoothstep(-5.,-.1,best)*.75); sea*=.92+.16*w;
    float land=smoothstep(-.09,.09,best); col=sea; vec3 N3=vec3(e,z);
    if(who>=0){ vec3 a=normalize(uTint[who]); float f=fb(Q*9.), f2=fb(Q*9.+vec3(.05,.05,-.05)); vec3 c=uTint[who]*(.72+.6*f); c+=(f-f2)*1.5*uTint[who]; c*=.94+.12*n(Q*90.); c=mix(c*.42,c,smoothstep(.0,.55,best)); c=mix(c,vec3(1.,.93,.75),uHot[who]*.28); col=mix(sea,c,land); }
    vec2 gr=vec2(atan(P.y,P.x),asin(clamp(P.z,-1.,1.)))*57.29578; vec2 gd=abs(fract(gr/30.+.5)-.5)*30.; float fw=70./uG.z; float cl=max(.05,sqrt(1.-P.z*P.z)); float ln=max(1.-smoothstep(0.,fw,gd.y),(1.-smoothstep(0.,fw,gd.x*cl))*step(abs(gr.y),80.)); col=mix(col,vec3(.85,.86,.75),ln*(abs(gr.y)<1.?.42:.13));
    float li=dot(N3,normalize(vec3(-.45,.55,.8))); col*=.3+.95*smoothstep(-.35,1.,li); col+=vec3(1.,.95,.82)*pow(max(0.,dot(reflect(-normalize(vec3(-.45,.55,.8)),N3),vec3(0,0,1))),26.)*.13*(1.-land*.6);
    col=mix(col,col*.45,pow(1.-z,3.)); col=mix(bg,col,1.-smoothstep(1.-1.5/uG.z,1.+.5/uG.z,r));
  }
  o=vec4(pow(col,vec3(1./2.2)),1.);
}`);
} else { $('#cap').textContent = '이 브라우저에서는 지구본을 그릴 수 없어요. WebGL2를 켜면 볼 수 있어요.'; }
let drawn = '', F = [1, 0, 0], RV = [0, 1, 0], U = [0, 0, 1];
const basis = () => { F = xyz(S.lon, S.lat); RV = [-Math.sin(S.lon * D), Math.cos(S.lon * D), 0]; U = cross(F, RV); };
const scr = (v) => [G.x + dot(v, RV) * G.r, G.y - dot(v, U) * G.r, dot(v, F)];
const pick = (p, edge) => { let x = (p.x - G.x) / G.r, y = -(p.y - G.y) / G.r; const r = Math.hypot(x, y); if (r > 1) { if (!edge) return null; x /= r * 1.0001; y /= r * 1.0001; } const z = Math.sqrt(Math.max(0, 1 - x * x - y * y)); return [0, 1, 2].map((k) => x * RV[k] + y * U[k] + z * F[k]); };
/** 지구본 위 한 점에 놓인 땅 (없으면 null) */
function landAt(v) { let r = null, b = 0; for (let i = 0; i < N; i++) { const q = rot(conj(P[i]), v), c = cell(q); if (landMask[c] && idMap[c] === i && sdf[c] > b) { b = sdf[c]; r = { i, q }; } } return r; }
const m3 = (q) => [...rot(q, [1, 0, 0]), ...rot(q, [0, 1, 0]), ...rot(q, [0, 0, 1])];
function draw() {
  basis(); if (gl) { const k = gv.dpr, key = [gc.width, gc.height, S.lon.toFixed(3), S.lat.toFixed(3), S.t.toFixed(3), G.r, ...P.map((q) => (q[0] * 7 + q[1] * 3 + q[2] * 5 + q[3]).toFixed(5)), ...[...hot].map((v) => v.toFixed(2))].join(); if (key !== drawn) { drawn = key; gl.draw(prog, { uRes: [gc.width, gc.height], uG: [G.x * k, G.y * k, G.r * k], uV: [...RV, ...U, ...F], uR: P.flatMap(m3), uTint: tint, uHot: hot, uSdf: tSdf, uId: tId }); } }
  o.clearRect(0, 0, W, H);
  // 핀이 지나온 길
  if (S.pin && !S.puz) {
    o.lineCap = 'round'; for (const [lw, c] of [[5, 'rgba(43,30,18,.35)'], [2.4, '#fff3d6']]) { o.strokeStyle = c; o.lineWidth = lw; o.beginPath(); let up = false; for (let t = 250; t >= S.t; t -= 2.5) { const [x, y, z] = scr(rot(pose(S.pin.i, t), S.pin.q)); if (z < 0.02) { up = false; continue; } o[up ? 'lineTo' : 'moveTo'](x, y); up = true; } const [x, y, z] = scr(rot(P[S.pin.i], S.pin.q)); if (up && z > 0.02) o.lineTo(x, y); o.stroke(); }
    const [x, y, z] = scr(rot(P[S.pin.i], S.pin.q)); if (z > 0) { o.strokeStyle = '#2b2a24'; o.lineWidth = 2; o.beginPath(); o.moveTo(x, y); o.lineTo(x, y - 22); o.stroke(); o.fillStyle = '#c23a22'; o.beginPath(); o.arc(x, y - 27, 8, 0, 7); o.fill(); o.strokeStyle = '#fff3d6'; o.lineWidth = 1.5; o.stroke(); tag(S.pin.name, x + 14, y - 22); }
  }
  if (S.fossil || S.puz) for (const f of FOS) { const v = f.at.map((s) => rot(P[s.i], s.q)); for (let i = 1; i < v.length; i++) arc(v[i - 1], v[i], f.col); for (const p of v) { const [x, y, z] = scr(p); if (z < 0.02) continue; o.fillStyle = f.col; o.strokeStyle = '#fff8ea'; o.lineWidth = 2; o.beginPath(); o.arc(x, y, 6.5, 0, 7); o.fill(); o.stroke(); } }
  if (S.puz?.hint > 0) { o.fillStyle = `rgba(255,246,214,${clamp(S.puz.hint)})`; for (const p of S.puz.list) if (!p.ok) for (const m of p.ids) for (const q of coast[m]) { const [x, y, z] = scr(rot(p.goal[m], q)); if (z > 0.03) o.fillRect(x - 1.2, y - 1.2, 2.4, 2.4); } }
}
function arc(a, b, col) { const far = angle(a, b), near = clamp((50 - far) / 25), q = between(a, b); o.strokeStyle = col; o.globalAlpha = 0.45 + near * 0.4; o.lineWidth = 1.6 + near * 9; o.setLineDash(near > 0.15 ? [] : [3, 6]); o.beginPath(); let up = false; for (let i = 0; i <= 24; i++) { const [x, y, z] = scr(rot(slerp([1, 0, 0, 0], q, i / 24), a)); if (z < 0.02) { up = false; continue; } o[up ? 'lineTo' : 'moveTo'](x, y); up = true; } o.stroke(); o.setLineDash([]); o.globalAlpha = 1; }
function tag(t, x, y) { o.font = '600 14px "Gothic A1", sans-serif'; o.lineWidth = 4; o.lineJoin = 'round'; o.strokeStyle = 'rgba(38,28,16,.75)'; o.strokeText(t, x, y); o.fillStyle = '#fff8ea'; o.fillText(t, x, y); }

/* ---------- 시추한 암석 = 시간 손잡이 ---------- */
const cc = $('#core'), k = cc.getContext('2d'); let rock = null, KW = 1, KH = 1;
const kx = (t) => 8 + (1 - t / 250) * (KW - 16);
fitCanvas(cc, { ctx: k, onResize: (w, h, d) => { KW = w; KH = h; rock = document.createElement('canvas'); rock.width = w * d; rock.height = h * d; const c = rock.getContext('2d'); c.scale(d, d); paintRock(c, w, h); } });
function paintRock(c, w, h) {
  const r = rng(9), y0 = 12, hh = h - 24; for (const [name, a, b, col] of ERA) { const x0 = kx(a), x1 = kx(b); c.fillStyle = col; c.fillRect(x0, y0, x1 - x0, hh); let x = x0; while (x < x1) { const q = Math.min(1 + r() * 9, x1 - x), dark = r(); c.fillStyle = dark < 0.55 ? `rgba(50,34,20,${0.05 + r() * 0.2})` : `rgba(255,246,220,${r() * 0.22})`; c.beginPath(); const s = (r() - 0.5) * 3; c.moveTo(x, y0); c.quadraticCurveTo(x + 5 + s, y0 + hh / 2, x, y0 + hh); c.lineTo(x + q, y0 + hh); c.quadraticCurveTo(x + q + 5 + s, y0 + hh / 2, x + q, y0); c.fill(); x += q + r() * 3; } for (let i = 0; i < (x1 - x0) * 1.6; i++) { c.fillStyle = r() < 0.6 ? 'rgba(40,28,18,.28)' : 'rgba(255,248,226,.4)'; c.fillRect(x0 + r() * (x1 - x0), y0 + r() * hh, 1 + r() * 1.6, 1 + r()); } }
  const g = c.createLinearGradient(0, y0, 0, y0 + hh); g.addColorStop(0, 'rgba(30,20,10,.45)'); g.addColorStop(0.22, 'rgba(255,250,235,.38)'); g.addColorStop(0.5, 'rgba(255,250,235,0)'); g.addColorStop(1, 'rgba(30,18,8,.6)'); c.fillStyle = g; c.fillRect(8, y0, w - 16, hh);
  c.font = `600 ${w < 500 ? 13 : 15}px "Gothic A1", sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; for (const [name, a, b] of ERA) { const x = (kx(a) + kx(b)) / 2, tw = c.measureText(name).width; if (tw + 8 > kx(b) - kx(a)) continue; c.lineWidth = 4; c.lineJoin = 'round'; c.strokeStyle = 'rgba(40,28,16,.72)'; c.strokeText(name, x, h / 2 + 1); c.fillStyle = '#fff8ea'; c.fillText(name, x, h / 2 + 1); }
}
function drawCore() { k.clearRect(0, 0, KW, KH); if (rock) k.drawImage(rock, 0, 0, KW, KH); const x = kx(S.t); k.fillStyle = 'rgba(236,227,208,.0)'; const g = k.createLinearGradient(0, 4, 0, KH - 4); g.addColorStop(0, '#5a3a1c'); g.addColorStop(0.3, '#f2d08a'); g.addColorStop(0.55, '#b98238'); g.addColorStop(1, '#4e3015'); k.strokeStyle = g; k.lineWidth = 7; k.strokeRect(x - 8, 5, 16, KH - 10); k.fillStyle = '#a8452a'; k.fillRect(x - 0.8, 9, 1.6, KH - 18); }
let drag = false, lastTick = 0; const kt = (e) => { const t = clamp(1 - (pointIn(cc, e).x - 8) / (KW - 16)) * 250; return t < 1.6 ? 0 : t; };
function setT(t, sound = true) { const p = S.t; S.t = clamp(t, 0, 250); setPoses(); text(); if (!sound) return; const m = Math.abs(S.t - p), now = performance.now(); for (const [, , b] of ERA) if (b && (p - b) * (S.t - b) < 0) { audio.tone({ freq: 150, slideTo: 90, dur: 0.25, gain: 0.16 }); haptic(12); } if (m > 0.2 && now - lastTick > 55) { lastTick = now; audio.noise({ dur: 0.09, gain: clamp(m / 40, 0.02, 0.12), freq: 300 + m * 30, q: 0.8, band: 'lowpass' }); } }
cc.addEventListener('pointerdown', (e) => { audio.ensure(); quitPuzzle(); setPlay(false); cc.setPointerCapture(e.pointerId); drag = true; setT(kt(e)); }); cc.addEventListener('pointermove', (e) => { if (drag) setT(kt(e)); }); for (const t of ['pointerup', 'pointercancel']) cc.addEventListener(t, () => { drag = false; });
cc.addEventListener('keydown', (e) => { const d = { ArrowLeft: 2, ArrowDown: 2, ArrowRight: -2, ArrowUp: -2, PageDown: 20, PageUp: -20, Home: 999, End: -999 }[e.key]; if (!d) return; e.preventDefault(); quitPuzzle(); setPlay(false); setT(S.t + d); });
let shown = '';
function text() {
  if (S.puz) return; const w = ago(S.t), era = ERA.find(([, , b]) => S.t >= b) || ERA[ERA.length - 1]; if ($('#when').textContent !== w) $('#when').textContent = w;
  const c = gl ? CAP.find(([a]) => S.t >= a)[1] : $('#cap').textContent; if (shown !== c) { shown = c; $('#cap').textContent = c; }
  if (S.pin) { const f = (v, now) => { const [lo, la] = ll(v), n = now ? Math.abs(la).toFixed(1) : Math.round(Math.abs(la)); return +n ? `${la > 0 ? '북위' : '남위'} ${n}°` : '적도'; }; $('#pin').textContent = S.t < 0.5 ? `${S.pin.name}은 지금 ${f(S.pin.q, true)}에 있어요. 다른 땅을 누르면 핀을 옮겨요.` : `${S.pin.name}이 있는 땅은 이때 ${f(rot(P[S.pin.i], S.pin.q))}쯤. 지금은 ${f(S.pin.q, true)}예요.`; }
  cc.setAttribute('aria-valuenow', -Math.round(S.t)); cc.setAttribute('aria-valuetext', `${w}, ${era[0]}`);
}
function setPlay(v) { S.play = v; S.wait = 0; $('#b-play').textContent = v ? '멈춤' : S.t < 0.5 ? '처음부터' : '재생'; }

/* ---------- 지구본 손짓 ---------- */
let hold = null;
oc.addEventListener('pointerdown', (e) => { audio.ensure(); if (hold) return; try { oc.setPointerCapture(e.pointerId); } catch { /* 끝난 포인터 */ } const p = pointIn(oc, e), v = pick(p); hold = { id: e.pointerId, p, x0: p.x, y0: p.y, t: performance.now(), far: 0, v, piece: null }; if (S.puz && v) { const l = landAt(v); hold.piece = l && S.puz.list.find((q) => !q.ok && q.ids.includes(l.i)) || null; if (hold.piece) { haptic(8); audio.noise({ dur: 0.18, gain: 0.1, band: 'lowpass', freq: 380 }); S.puz.t0 ??= performance.now(); } } oc.classList.add('is-hold'); });
oc.addEventListener('pointermove', (e) => {
  const p = pointIn(oc, e); if (!hold) { oc.style.cursor = S.puz && (() => { const v = pick(p), l = v && landAt(v); return l && S.puz.list.some((q) => !q.ok && q.ids.includes(l.i)); })() ? 'pointer' : ''; return; } if (hold.id !== e.pointerId) return; hold.far = Math.max(hold.far, Math.hypot(p.x - hold.x0, p.y - hold.y0));
  if (hold.piece) { const v = pick(p, true); if (v) { hold.piece.u = unit(rot(between(hold.v, v), hold.piece.u)); hold.v = v; placePiece(hold.piece); } }
  else if (hold.far > 5) { S.free = true; const s = 57.3 / G.r; S.lon -= (p.x - hold.p.x) * s; S.lat = clamp(S.lat + (p.y - hold.p.y) * s, -85, 85); S.vlon = -(p.x - hold.p.x) * s; } hold.p = p;
});
const drop = (e) => { if (!hold || hold.id !== e.pointerId) return; const h = hold; hold = null; oc.classList.remove('is-hold'); if (h.piece) return check(h.piece); if (h.far < 6 && h.v && !S.puz) { const l = landAt(h.v); if (l) { S.pin = { ...l, name: '내 핀' }; audio.tone({ freq: 720, slideTo: 420, dur: 0.07, gain: 0.1 }); haptic(10); text(); } } };
oc.addEventListener('pointerup', drop); oc.addEventListener('pointercancel', () => { hold = null; });
oc.addEventListener('wheel', (e) => { e.preventDefault(); quitPuzzle(); setPlay(false); setT(S.t - e.deltaY * 0.03); }, { passive: false });
oc.addEventListener('keydown', (e) => { const d = { ArrowLeft: [-6, 0], ArrowRight: [6, 0], ArrowUp: [0, 6], ArrowDown: [0, -6] }[e.key]; if (S.puz && /^[1-6]$/.test(e.key)) { const p = S.puz.list[+e.key - 1]; if (!p.ok) { S.puz.key = p; S.puz.t0 ??= performance.now(); $('#cap').textContent = `${p.name} 조각을 골랐어요. 화살표로 밀고 Esc로 놓아요.`; } return; } if (e.key === 'Escape' && S.puz) { S.puz.key = null; return; } if (!d) return; e.preventDefault(); const p = S.puz?.key; if (p && !p.ok) { const ax = unit([0, 1, 2].map((i) => d[0] * U[i] - d[1] * RV[i])); p.u = unit(rot(qa(ax, 4 * D), p.u)); placePiece(p); check(p, true); } else { S.free = true; S.lon += d[0]; S.lat = clamp(S.lat + d[1], -85, 85); } });

/* ---------- 판게아 맞추기: 2억 년 전 배치, 아프리카는 고정 ---------- */
const GOAL = 200, PIECE = [['북아메리카', 101, [102], [-100, 45]], ['남아메리카', 201, [], [-60, -15]], ['유라시아', 301, [304, 401, 505, 601, 602, 603, 604, 606], [55, 55]], ['인도', 501, [], [79, 21]], ['남극', 802, [], [60, -78]], ['오스트레일리아', 801, [813], [134, -25]]], coast = PID.map(() => []);
for (const p of LAND) for (let i = 0; i < p.length; i += 2) if (p[i + 1] > -895 && Math.abs(p[i]) < 1799) { const v = xyz(p[i] / 10, p[i + 1] / 10); coast[idMap[cell(v)]].push(v); }
function startPuzzle() {
  setPlay(false); S.t = GOAL; const base = pose(IX[701], GOAL), goal = PID.map((_, i) => pose(i, GOAL)); for (let i = 0; i < N; i++) P[i] = base; for (const f of [503, 525, 702]) P[IX[f]] = goal[IX[f]];
  S.puz = { list: PIECE.map(([name, main, sub, c]) => { const m = IX[main], q = xyz(...c), g = {}; for (const s of [main, ...sub]) g[IX[s]] = goal[IX[s]]; return { name, m, ids: [m, ...sub.map((s) => IX[s])], q, r0: base, u0: rot(base, q), v: rot(goal[m], q), u: rot(base, q), goal: g, ok: false, w: 0 }; }), hint: 0, t0: null, key: null, done: false }; S.lon = 12; S.lat = -14; S.vlon = 0; S.free = false;
  $('#when').textContent = '판게아 맞추기'; $('#cap').textContent = '아프리카는 그대로 두고, 나머지 땅을 끌어 화석 띠가 이어지게 붙여 보세요. 바다를 끌면 지구본이 돌아요.'; $('#pin').hidden = true; $('#fossil').hidden = false; $('#b-hint').hidden = false; $('#b-play').hidden = true; $('#b-fossil').hidden = true; $('#b-puz').textContent = '그만 맞추기'; $('#b-puz').setAttribute('aria-pressed', 'true');
}
function quitPuzzle() { if (!S.puz) return; S.puz = null; hot.fill(0); shown = ''; setPoses(); $('#pin').hidden = S.fossil && W <= 860; $('#fossil').hidden = !S.fossil; $('#b-hint').hidden = true; $('#b-play').hidden = false; $('#b-fossil').hidden = false; $('#b-puz').textContent = '직접 맞추기'; $('#b-puz').setAttribute('aria-pressed', 'false'); text(); }
/** 조각의 자리 u만으로 방향까지 정한다: 제자리에 가까워질수록 올바른 방향으로 돌아간다 */
function placePiece(p) { const d = angle(p.u, p.v), t = clamp((70 - d) / 55), w = t * t * (3 - 2 * t), a = mul(between(p.u0, p.u), p.r0), b = mul(between(p.v, p.u), p.goal[p.m]); P[p.m] = slerp(a, b, w); for (const s of p.ids) if (s !== p.m) P[s] = mul(P[p.m], slerp([1, 0, 0, 0], mul(conj(p.goal[p.m]), p.goal[s]), w)); p.d = d; }
function check(p, key) {
  placePiece(p); if (p.d > (key ? 5 : 8)) { audio.noise({ dur: 0.12, gain: 0.08, band: 'lowpass', freq: 300 }); return; } p.ok = true; p.snap = 0; p.from = p.u; haptic([12, 30, 24]); audio.noise({ dur: 0.7, gain: 0.3, band: 'lowpass', freq: 160, slideTo: 60 }); audio.tone({ freq: 196 * 2 ** (S.puz.list.filter((q) => q.ok).length * 2 / 12), dur: 0.8, gain: 0.1, send: 0.3, type: 'triangle' });
  const left = S.puz.list.filter((q) => !q.ok); if (left.length) $('#cap').textContent = `${p.name}, 제자리예요. 남은 조각은 ${left.map((q) => q.name).join(', ')}.`;
  else { const s = Math.round((performance.now() - S.puz.t0) / 100) / 10; S.puz.done = true; $('#cap').textContent = `${s}초 만에 판게아가 됐어요. 흩어져 있던 화석 자리가 한 띠로 이어졌어요. 베게너가 대륙이 움직였다고 본 근거 가운데 하나예요.`; $('#b-hint').hidden = true; $('#b-play').hidden = false; $('#b-play').textContent = '이제 갈라 보기'; window.WonderLab?.record({ sec: s }, (a, b) => !Number.isFinite(a.sec) || b.sec < a.sec); [0, 7, 12, 16].forEach((n, i) => audio.tone({ freq: 196 * 2 ** (n / 12), at: audio.now + 0.35 + i * 0.13, dur: 1.4, gain: 0.08, send: 0.5, type: 'triangle' })); }
}

/* ---------- 버튼 ---------- */
$('#b-play').onclick = () => { audio.ensure(); if (S.puz) { quitPuzzle(); S.t = GOAL; setT(GOAL, false); return setPlay(true); } if (S.t < 0.5) setT(250, false); setPlay(!S.play); };
$('#b-fossil').onclick = () => { S.fossil = !S.fossil; $('#b-fossil').setAttribute('aria-pressed', String(S.fossil)); $('#fossil').hidden = !S.fossil; $('#pin').hidden = S.fossil && W <= 860; };
$('#b-puz').onclick = () => { audio.ensure(); if (S.puz) quitPuzzle(); else startPuzzle(); }; $('#b-hint').onclick = () => { if (S.puz) S.puz.hint = 4; };
audio.bindMute($('#b-mute'));

loop({ render(_, dt) {
  if (S.wait > 0 && !reduced()) { S.wait -= dt; if (S.wait <= 0) setPlay(true); }
  if (S.play) { setT(S.t - dt * 11); if (S.t <= 0) { setPlay(false); } }
  if (!S.free && !S.puz) S.lon = damp(S.lon, lerp(78, 8, clamp((S.t - 20) / 130)), S.play ? 3 : 5, dt); // 손대기 전에는 이야기가 있는 쪽을 비춘다
  if (!hold && Math.abs(S.vlon) > 0.01) { S.lon += S.vlon * dt * 60; S.vlon *= Math.exp(-dt * 4); if (reduced()) S.vlon = 0; }
  if (S.puz) { S.puz.hint = Math.max(0, S.puz.hint - dt); for (const p of S.puz.list) { const act = hold?.piece === p || S.puz.key === p; for (const i of p.ids) hot[i] = damp(hot[i], act ? 1 : 0, 10, dt); if (p.ok && p.snap < 1) { p.snap = Math.min(1, p.snap + dt * 3.5); p.u = rot(slerp([1, 0, 0, 0], between(p.from, p.v), 1 - (1 - p.snap) ** 3), p.from); placePiece(p); } } }
  draw(); drawCore();
} });
setPoses(); text(); setPlay(false); S.wait = reduced() ? 0 : 1.4;
document.fonts?.ready.then(() => { const d = rock.width / KW, c = rock.getContext('2d'); c.setTransform(d, 0, 0, d, 0, 0); paintRock(c, KW, KH); });
window.__lab = { S, P, PID, IX, pose, rot, xyz, ll, setT, scr, landAt, angle, get G() { return G; }, setPlay };
