import { $, clamp, lerp, damp, rng, fitCanvas, pointIn, audio, loop, haptic, shader, reduced } from '../lib/kit.js';
import { fx } from '../lib/fx.js';

/* ---------- 물리: 단위 cm·초. 끈 두 줄이 V자로 매달려 구슬은 한 면 안에서만 흔들린다 ---------- */
const RAD = 1.25, GAP = 0.012, TOP = 19.2, REST = 4.6, LEN = TOP - REST, G = 980.7, ZW = 4.6;
const MAT = [
  { name: '강철', e: 0.985, k: 0, say: '강철끼리는 부딪혀도 힘을 거의 잃지 않아요.' },
  { name: '유리', e: 0.95, k: 1, say: '유리구슬도 잘 튀지만 강철보다 조금 빨리 잦아들어요.' },
  { name: '나무', e: 0.6, k: 2, say: '나무는 부딪힐 때마다 에너지를 많이 잃어 금세 한 덩어리로 흔들려요.' },
  { name: '찰흙', e: 0, k: 3, say: '찰흙은 튕기지 않아서 붙은 채 함께 움직여요.' }
];
let N = 5, mat = 0, th = [], om = [], hits = 0, slow = false, time = 0, held = -1, aim = 0, heat = [];
const px0 = (i) => (i - (N - 1) / 2) * (2 * RAD + GAP);
const setN = (n) => { N = n; th = Array(n).fill(0); om = Array(n).fill(0); heat = Array(n).fill(0); hits = 0; };
setN(5);
const bx = (i) => px0(i) + LEN * Math.sin(th[i]), by = (i) => TOP - LEN * Math.cos(th[i]);
const energy = () => th.reduce((s, a, i) => s + 0.5 * (LEN * om[i]) ** 2 + G * LEN * (1 - Math.cos(a)), 0);
/** 이웃한 두 구슬의 충돌 하나를 푼다. 끈에 매여 있으므로 접선 방향으로만 속도가 바뀐다. */
function pair(i, e) {
  const j = i + 1, dx = bx(j) - bx(i), dy = by(j) - by(i), d = Math.hypot(dx, dy); if (d >= 2 * RAD + 1e-5) return 0;
  const nx = dx / d, ny = dy / d, ci = Math.cos(th[i]) * nx + Math.sin(th[i]) * ny, cj = Math.cos(th[j]) * nx + Math.sin(th[j]) * ny, v = LEN * (om[i] * ci - om[j] * cj);
  const pen = 2 * RAD - d; if (pen > 0) { const s = pen / 2 / LEN; if (i !== held) th[i] -= s * Math.sign(ci); if (j !== held) th[j] += s * Math.sign(cj); }
  if (v <= 1e-3) return 0;
  const ee = v < 0.8 ? 0 : e, wi = i === held ? 0 : ci * ci, wj = j === held ? 0 : cj * cj; if (wi + wj < 1e-6) return 0; const J = (1 + ee) * v / (wi + wj);
  if (wi) om[i] -= J * ci / LEN; if (wj) om[j] += J * cj / LEN; heat[i] = Math.max(heat[i], v); heat[j] = Math.max(heat[j], v); return v;
}
const SUB = 1 / 3840;
function sub(dt) {
  for (let i = 0; i < N; i++) { if (i === held) continue; om[i] += (-G / LEN * Math.sin(th[i]) - 0.035 * om[i]) * dt; th[i] += om[i] * dt; if (Math.abs(th[i]) > 1.45) { th[i] = 1.45 * Math.sign(th[i]); om[i] *= -0.2; } }
  let top = 0, at = 0; const e = MAT[mat].e;
  for (let k = 0, any = 1; any && k < 24; k++) { any = 0; const rev = k & 1; for (let q = 0; q < N - 1; q++) { const i = rev ? N - 2 - q : q, v = pair(i, e); if (v > 0.8) { any = 1; if (v > top) { top = v; at = i; } } } }
  if (top > 1.5) { hits++; click(top, at); if (settle) settle(top); }
}
let settle = null, lastClick = 0;
const NOTE = [0, 2, 4, 7, 9, 12, 14], hz = (b, i) => b * 2 ** (NOTE[i % 7] / 12);
/** 재질마다 울림이 다르다: 강철은 쨍하고 길게, 유리는 구슬마다 다른 맑은 음, 나무는 속 빈 통소리, 찰흙은 퍽 */
function click(v, i) {
  if (quiet) return; strike(v, i); const c = audio.ctx; if (!c) return; if (c.currentTime - lastClick < 0.018) return; lastClick = c.currentTime; const g = clamp((v / 92) ** 1.15) * 0.5 + 0.004, pan = clamp(px0(i) / 9, -0.7, 0.7), k = MAT[mat].k, t = c.currentTime, go = om.reduce((s, w) => s + w, 0) > 0 ? 1 : -1, far = go > 0 ? N - 1 : 0, n = clamp(flying(v), 1, 6);
  if (k === 0) { for (const [f, a, d] of [[1660, 0.34, 0.5], [3480, 0.5, 0.34], [5230, 0.34, 0.2], [7910, 0.18, 0.09], [520, 0.3, 0.05]]) audio.tone({ freq: f * (1 + i * 0.006) * (1 - 0.03 * (n - 1)), at: t, dur: d, gain: g * a, attack: 0.0008, pan, send: 0.26 }); audio.noise({ dur: 0.014, gain: g * 0.8, freq: 5200, q: 0.7, pan }); }
  else if (k === 1) { for (let j = 0; j < n; j++) { const f = hz(1174.7, clamp(far - go * j, 0, 6)), at = t + j * 0.028; for (const [r, a, d] of [[1, 0.42, 1.3], [2.74, 0.2, 0.6], [5.3, 0.1, 0.2]]) audio.tone({ freq: f * r, at, dur: d, gain: g * a / Math.sqrt(n), attack: 0.001, pan: -pan, send: 0.55 }); } audio.noise({ dur: 0.01, gain: g * 0.3, freq: 8200, q: 1, pan }); }
  else if (k === 2) { for (let j = 0; j < n; j++) { const f = hz(392, clamp(far - go * j, 0, 6)), at = t + j * 0.022; audio.tone({ freq: f, at, dur: 0.2, gain: g * 0.95 / Math.sqrt(n), attack: 0.001, type: 'triangle', cutoff: 2400, pan, send: 0.18 }); audio.tone({ freq: f * 3.9, at, dur: 0.05, gain: g * 0.3, pan }); } audio.noise({ dur: 0.024, gain: g * 0.9, freq: 1300, q: 1.6, pan }); }
  else { audio.tone({ freq: 132, slideTo: 46, at: t, dur: 0.2, gain: g * 1.7, pan }); audio.noise({ dur: 0.13, gain: g * 1.1, band: 'lowpass', freq: 520, slideTo: 160, pan }); }
}
const flying = (v) => om.filter((w) => Math.abs(w) * LEN > v * 0.45).length;
/* 부딪힌 힘이 줄을 지나가는 모습을 빛으로 보여 준다. 재질마다 색이 다르고, 나무에서는 가다 스러지고 찰흙에서는 그 자리에서 멎는다 */
let quiet = false, bul = 0, armed = false, lastStrike = -1, auto = null, clock = 0;
const HUE = [[1, 0.24, 0.16], [1, 0.62, 0.1], [0.28, 0.92, 0.38], [0.14, 0.56, 1], [0.72, 0.32, 1], [1, 0.36, 0.6], [0.2, 0.9, 0.9]], css = (c) => `rgb(${c.map((v) => Math.round(clamp(v) * 255)).join()})`;
const flash = { on: 0, a: 0, b: 0, t: 0, d: 0.1, p: 0, w: 0, x: 0, y: REST, c: [1, 0.8, 0.5] };
function strike(v, i) {
  if (clock - lastStrike < 0.1 || v < 9) return; lastStrike = clock; const p = clamp(v / 85, 0, 1.4), k = MAT[mat].k, go = om.reduce((s, w) => s + w, 0) > 0 ? 1 : -1;
  const big = armed && v > 42; armed = false; if (big && !slow && !reduced()) bul = 0.62;
  Object.assign(flash, { on: 1, a: i + 0.5, b: k === 3 ? i + 0.5 : go > 0 ? N - 1 : 0, t: 0, d: bul > 0 ? 0.42 : 0.12, p });
  const m = project([(bx(i) + bx(i + 1)) / 2, (by(i) + by(i + 1)) / 2, RAD * 0.7]), n = Math.round(6 + p * (big ? 26 : 9)); if (!view3.on) return;
  if (k === 0) fx.burst(m.x, m.y, { kind: 'spark', colors: ['#fff4d0', '#ffc861', '#ff8a3a'], n, power: 0.45 + p * 0.5, up: 0.5 }); else if (k === 1) fx.burst(m.x, m.y, { kind: 'star', colors: [css(HUE[i]), css(HUE[i + 1]), '#ffffff'], n: n >> 1, power: 0.5 + p * 0.3 }); else fx.burst(m.x, m.y, { kind: k === 2 ? 'chip' : 'dust', colors: k === 2 ? ['#c98b4e', '#8a5426', '#e8c08a'] : ['#a8563a', '#7c3b26', '#c98767'], n: k === 2 ? n >> 1 : n, power: k === 2 ? 0.4 : 0.55 });
  if (big) { if (audio.ctx) haptic([14, 20, 26]); fx.ring(m.x, m.y, { color: k === 1 ? css(HUE[i]) : k === 3 ? '#c98767' : '#ffe0a0', r: k === 3 ? 60 : 120, width: 4 }); if (k === 3) fx.shake(cv, 7, 260); } else if (p > 0.4 && audio.ctx) haptic(5);
}
function flashStep(dt) {
  clock += dt; bul = Math.max(0, bul - dt); if (!flash.on) return; flash.t += dt; const k = clamp(flash.t / flash.d), m = MAT[mat].k, q = lerp(flash.a, flash.b, k), j = clamp(Math.round(q), 0, N - 1); flash.x = bx(j) + (q - j) * 2 * RAD; flash.y = by(j);
  flash.c = m === 1 ? HUE[j] : m === 0 ? [1, 0.78, 0.46] : m === 2 ? [1, 0.55, 0.2] : [0.8, 0.28, 0.14]; const after = Math.max(0, flash.t - flash.d); flash.w = flash.p * (m === 2 ? 1 - k * 0.8 : m === 3 ? 0.7 : 1) * Math.exp(-after * 7) * Math.min(1, flash.t * 40); if (m === 3) flash.w *= Math.exp(-flash.t * 5); if (after > 0.8) { flash.on = 0; flash.w = 0; }
}
/** 톡 누르기: 바깥에서 그 구슬까지 한꺼번에 들었다 놓는다 */
function autoLift(s, n) { const i = s < 0 ? n - 1 : N - n; w8 = null; auto = { i, s, t: 0 }; held = i; aim = 0; haptic(6); for (let k = 0; k < n; k++) if (audio.ctx) audio.tone({ freq: 480 * 2 ** (k / 6), at: audio.now + k * 0.06, dur: 0.07, gain: 0.09, type: 'triangle' }); say(n > 1 ? `${n}개를 함께 들었어요.` : '하나를 들었어요.'); }
function autoStep(dt) {
  if (!auto) return; auto.t += dt; const k = clamp(auto.t / 0.36), f = Math.exp(-dt * 16); aim = auto.s * (small ? 0.66 : 0.8) * k * k * (3 - 2 * k); for (let j = 0; j < N; j++) if ((j - auto.i) * auto.s < 0) { th[j] *= f; om[j] *= f; } if (auto.t > 0.5) { auto = null; drop(); }
}
/** 구슬 i를 각도 a로 잡는다. 바깥쪽 구슬은 밀려 올라간다. */
function lift(i, a) {
  th[i] = a; om[i] = 0; const s = Math.sign(a) || 1;
  for (let j = i + s; j >= 0 && j < N; j += s) { if ((th[j] - a) * s >= 0) break; th[j] = a; om[j] = 0; } // 매단 간격이 구슬 지름과 같아 나란히 들린다
}
let acc = 0, rate = 1;
function step(dt) {
  time += dt; autoStep(dt); flashStep(dt); const k = rate = slow ? 0.08 : damp(rate, bul > 0 ? 0.025 : 1, bul > 0 ? 60 : 9, dt);
  if (held >= 0) { th[held] = damp(th[held], aim, 26, dt); lift(held, th[held]); }
  acc += dt * k; while (acc >= SUB) { sub(SUB); acc -= SUB; }
  for (let i = 0; i < N; i++) heat[i] *= Math.exp(-dt * 5);
  view3(dt); quizStep(dt);
}

/* ---------- 방과 책상 그림 ---------- */
const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
function room() { // 가로 360°. 가운데가 구슬 뒤쪽 벽
  const [c, x] = mk(2048, 1024), r = rng(9); let q = x.createLinearGradient(0, 0, 0, 1024); q.addColorStop(0, '#1c1612'); q.addColorStop(0.45, '#33281d'); q.addColorStop(1, '#120d09'); x.fillStyle = q; x.fillRect(0, 0, 2048, 1024);
  // 책장
  x.fillStyle = '#241710'; x.fillRect(640, 150, 770, 520); const pal = ['#7c2f25', '#2f4b46', '#b98d4a', '#5d2130', '#26394f', '#8a6a44', '#c9b692', '#3f5136', '#a0522d', '#1f2a30'];
  for (let j = 0; j < 4; j++) { const y = 280 + j * 128; for (let X = 655; X < 1392;) { const w = 12 + r() * 20, h = 74 + r() * 36; if (r() < 0.07) { X += 26; continue; } const col = pal[r() * 10 | 0]; q = x.createLinearGradient(X, 0, X + w, 0); q.addColorStop(0, '#0d0805'); q.addColorStop(0.3, col); q.addColorStop(0.75, col); q.addColorStop(1, '#0d0805'); x.fillStyle = q; x.globalAlpha = 0.5 + 0.5 * clamp((X - 600) / 700); x.fillRect(X, y - h, w, h); x.fillStyle = '#d9b86c'; x.globalAlpha *= 0.7; x.fillRect(X + 3, y - h * 0.8, w - 6, 3); x.fillRect(X + 3, y - h * 0.72, w - 6, 2); x.globalAlpha = 1; X += w + 1; } x.fillStyle = '#4a3020'; x.fillRect(640, y, 770, 12); }
  // 왼쪽 창: 해가 막 진 하늘
  const wx = 250, wy = 170, ww = 270, wh = 330; q = x.createLinearGradient(0, wy, 0, wy + wh); q.addColorStop(0, '#4d78b8'); q.addColorStop(0.55, '#a9bfe0'); q.addColorStop(0.82, '#ffd2a0'); q.addColorStop(1, '#f08a5c'); x.fillStyle = '#1a120c'; x.fillRect(wx - 16, wy - 16, ww + 32, wh + 32); x.fillStyle = q; x.fillRect(wx, wy, ww, wh); x.fillStyle = '#2a2a3a'; for (let i = 0; i < 9; i++) x.fillRect(wx + i * 30, wy + wh - 26 - r() * 46, 30, 80); x.fillStyle = '#ffe6a8'; for (let i = 0; i < 26; i++) x.fillRect(wx + r() * ww, wy + wh - r() * 40, 4, 5); x.fillStyle = '#1a120c'; x.fillRect(wx + ww / 2 - 6, wy, 12, wh); x.fillRect(wx, wy + wh * 0.42, ww, 11); x.fillStyle = '#1a120c'; x.fillRect(wx - 16, wy + wh, ww + 32, 60);
  // 오른쪽 위 등갓과 벽의 빛
  q = x.createRadialGradient(1600, 250, 10, 1600, 250, 420); q.addColorStop(0, 'rgba(255,190,110,.62)'); q.addColorStop(1, 'rgba(255,170,90,0)'); x.fillStyle = q; x.fillRect(1100, 0, 948, 900); x.fillStyle = '#fff3d2'; x.beginPath(); x.moveTo(1540, 150); x.lineTo(1660, 150); x.lineTo(1722, 262); x.lineTo(1478, 262); x.fill(); x.fillStyle = '#ffffff'; x.beginPath(); x.ellipse(1600, 262, 104, 24, 0, 0, 7); x.fill();
  // 등 뒤 문틈 빛
  x.fillStyle = '#c98a4c'; x.fillRect(1985, 210, 26, 400); x.fillStyle = '#58402c'; x.fillRect(20, 220, 130, 380); return c;
}
function desk() { const [c, x] = mk(1024, 1024), im = x.createImageData(1024, 1024), d = im.data, r = rng(4); for (let j = 0, k = 0; j < 1024; j++) for (let i = 0; i < 1024; i++, k += 4) { const u = i / 1024 * 6.283, v = j / 1024 * 6.283, w = Math.sin(u + Math.sin(v) * 1.4) * 0.5 + Math.sin(u * 2 + v * 2) * 0.16 + Math.sin(u - v * 2) * 0.3, q = v * 11 / 6.283 * 2 + w * 1.6, f = 0.5 - 0.5 * Math.cos(q * 6.283 + Math.sin(q * 2.1)), a = f * 0.34 + (0.5 + 0.5 * Math.sin(v * 3 + w * 2)) * 0.2 + (Math.sin(v * 90 + Math.sin(u * 2) * 3 + w * 9) * 0.5 + 0.5) * 0.12 + (r() - 0.5) * 0.09 + (Math.sin(v * 200 + Math.sin(u * 5) * 2) > 0.94 ? 0.2 : 0); d[k] = lerp(140, 58, clamp(a)); d[k + 1] = lerp(84, 32, clamp(a)); d[k + 2] = lerp(52, 17, clamp(a)); d[k + 3] = 255; } x.putImageData(im, 0, 0); return c; }

/* ---------- 광선 추적 셰이더 ---------- */
const BLUR = `uniform sampler2D uT;void main(){vec4 s=vec4(0);float w=0.;for(int i=0;i<150;i++){float f=float(i)+.5,r=sqrt(f/150.)*.013,a=f*2.39996;vec2 q=uv+vec2(cos(a)*.5,sin(a))*r;vec3 c=texture(uT,vec2(q.x,1.-q.y)).rgb;c=pow(c,vec3(2.2));float k=1.+4.*smoothstep(.45,1.,max(c.r,c.b));s+=vec4(c,1)*k;w+=k;}o=s/w;}`;
const TRACE = `uniform sampler2D uRoom,uSoft,uDesk;uniform vec3 uCam,uAt;uniform vec2 uRes;uniform float uFov,uFx;uniform vec2 uB[7];uniform float uP[7],uH[7];uniform int uN,uM,uAA;uniform vec2 uShift;uniform vec4 uF;uniform vec3 uFc;uniform float uDk;
const float R=${RAD};
#define PI 3.14159265
vec2 eq(vec3 d){return vec2(atan(d.x,-d.z)/6.2831853+.5,acos(clamp(d.y,-1.,1.))/PI);}
vec3 room(vec3 d){vec2 e=eq(d);vec3 c=pow(textureLod(uRoom,e,1.).rgb,vec3(2.2));float l=max(c.r,max(c.g,c.b));return c*(1.+7.*smoothstep(.55,1.,l))*1.25;}
vec3 soft(vec3 d){vec2 e=eq(d);return textureLod(uSoft,vec2(e.x,1.-e.y),0.).rgb*1.35;}
float sph(vec3 o,vec3 d,vec3 c,float r){vec3 q=o-c;float b=dot(q,d),h=b*b-dot(q,q)+r*r;if(h<0.)return -1.;return -b-sqrt(h);}
float cap(vec3 ro,vec3 rd,vec3 pa,vec3 pb,float r){vec3 ba=pb-pa,oa=ro-pa;float baba=dot(ba,ba),bard=dot(ba,rd),baoa=dot(ba,oa),rdoa=dot(rd,oa),oaoa=dot(oa,oa);float a=baba-bard*bard,b=baba*rdoa-baoa*bard,c=baba*oaoa-baoa*baoa-r*r*baba,h=b*b-a*c;if(h>=0.){float t=(-b-sqrt(h))/a,y=baoa+t*bard;if(y>0.&&y<baba)return t;vec3 oc=y<=0.?oa:ro-pb;b=dot(rd,oc);c=dot(oc,oc)-r*r;h=b*b-c;if(h>0.)return -b-sqrt(h);}return -1.;}
vec2 box(vec3 o,vec3 d,vec3 b,out vec3 n){vec3 m=1./d,q=m*o,k=abs(m)*b,a=-q-k,z=-q+k;float t=max(max(a.x,a.y),a.z),f=min(min(z.x,z.y),z.z);if(t>f||f<0.)return vec2(-1);n=-sign(d)*step(a.yzx,a.xyz)*step(a.zxy,a.xyz);return vec2(t,f);}
float seg(vec3 o,vec3 d,vec3 a,vec3 b,out float t){vec3 u=b-a,w=o-a;float uu=dot(u,u),du=dot(d,u),dw=dot(d,w),uw=dot(u,w),D=uu-du*du;float s=clamp((uw-du*dw)/max(D,1e-5),0.,1.);t=max(dot(a+u*s-o,d),0.);return length(o+d*t-(a+u*s));}
vec3 fA,fB;
// 부드러운 그림자: 빛의 크기만큼 가장자리가 번진다
float shade(vec3 p,vec3 l,float k){float s=1.;for(int i=0;i<uN;i++){vec3 c=vec3(uB[i],0)-p;float t=dot(c,l);if(t>0.){float d=length(c-l*t),w=t*k+.02;s*=smoothstep(-w,w,d-R);}}
float t;for(int z=0;z<2;z++){float Z=z==0?-${ZW}:${ZW};float q=1e3;vec3 a=vec3(-uFx,1.,Z),b=vec3(-uFx,${TOP},Z),c=vec3(uFx,${TOP},Z),e=vec3(uFx,1.,Z);float d=seg(p,l,a,b,t);s*=mix(1.,smoothstep(-t*k,t*k+.02,d-.32),clamp(.7/(t*k*1.4+.35),0.,1.));d=seg(p,l,b,c,t);s*=mix(1.,smoothstep(-t*k,t*k+.02,d-.32),clamp(.7/(t*k*1.4+.35),0.,1.));d=seg(p,l,c,e,t);s*=mix(1.,smoothstep(-t*k,t*k+.02,d-.32),clamp(.7/(t*k*1.4+.35),0.,1.));}
return s;}
float ao(vec3 p,vec3 n){float s=1.;for(int i=0;i<uN;i++){vec3 c=vec3(uB[i],0)-p;float d=length(c);s*=1.-clamp(dot(n,c/d),0.,1.)*R*R/(d*d);}return s;}
const vec3 LP=vec3(17.,31.,13.);
vec3 hu(int i){return i==0?vec3(1.,.13,.08):i==1?vec3(1.,.5,.04):i==2?vec3(.12,.85,.25):i==3?vec3(.06,.4,1.):i==4?vec3(.6,.18,1.):i==5?vec3(1.,.2,.5):vec3(.1,.85,.85);}
vec3 spot(vec3 p,vec3 n){if(uF.w<.004)return vec3(0);vec3 Q=uF.xyz-p;float q=dot(Q,Q);return uFc*uF.w*(max(dot(n,Q)/sqrt(q),0.)*46./(q+2.5));}
vec3 light(vec3 p,vec3 n,bool sh){vec3 L=LP-p;float D=length(L);L/=D;vec3 W=normalize(vec3(-1.,.62,-.12));float a=sh?shade(p,L,.10):1.,b=sh?shade(p,W,.24):1.;float cone=smoothstep(.45,.93,dot(-L,normalize(vec3(-.5,-1.,-.42))));return vec3(1.,.74,.46)*max(dot(n,L),0.)*a*2300./(D*D)*(.18+.82*cone)+vec3(.42,.58,.95)*max(dot(n,W),0.)*b*.62+(vec3(.10,.085,.075)+vec3(.05,.055,.07)*n.y)*ao(p,n)*1.2+spot(p,n);}
float hit(vec3 o,vec3 d,out vec3 n,out int id,out int bi){float t=1e4;id=0;bi=-1;for(int i=0;i<uN;i++){vec3 c=vec3(uB[i],0);float q=sph(o,d,c,R);if(q>1e-3&&q<t){t=q;id=1;bi=i;n=(o+d*q-c)/R;}}
for(int z=0;z<2;z++){float Z=z==0?-${ZW}:${ZW};vec3 a=vec3(-uFx,1.,Z),b=vec3(-uFx,${TOP},Z),c=vec3(uFx,${TOP},Z),e=vec3(uFx,1.,Z);
for(int k=0;k<3;k++){vec3 u=k==0?a:k==1?b:e,v=k==0?b:c;float q=cap(o,d,u,v,.32);if(q>1e-3&&q<t){t=q;id=2;vec3 p=o+d*q;vec3 w=v-u;n=normalize(p-u-w*clamp(dot(p-u,w)/dot(w,w),0.,1.));}}}
vec3 m;vec2 b=box(o-vec3(0,.75,0),d,vec3(uFx+1.3,.75,${ZW}+1.4),m);if(b.x>1e-3&&b.x<t){t=b.x;id=3;n=m;}
if(d.y<0.){float q=-o.y/d.y;if(q>1e-3&&q<t&&q<190.){t=q;id=4;n=vec3(0,1,0);}}return t;}
vec3 trace(vec3 o,vec3 d){vec3 col=vec3(0),T=vec3(1);bool first=true;float str=1.;
for(int k=0;k<6;k++){vec3 n;int id,bi;float t=hit(o,d,n,id,bi);
if(k==0){// 가는 끈: 픽셀을 덮는 만큼만 섞는다
for(int i=0;i<uN;i++)for(int z=0;z<2;z++){float q;vec3 a=vec3(uP[i],${TOP}+.25,z==0?-${ZW}:${ZW}),b=vec3(uB[i]+vec2(uP[i]-uB[i].x,${TOP}-uB[i].y)/${LEN}*R,0);float s=seg(o,d,a,b,q);if(q<t){float w=q*uFov/uRes.y*2.;float cv=clamp((.035+w*.6-s)/w,0.,1.)*min(1.,.07/w+.25);col+=T*cv*vec3(.62,.52,.4)*(.25+.9*clamp(a.x*.02+.5,0.,1.));T*=1.-cv;}}}
if(uF.w>.004){vec3 w=uF.xyz-o;float b=dot(w,d);if(b>0.&&b<t+2.6){float e=dot(w,w)-b*b;col+=T*uFc*uF.w*(exp(-e*7.)*3.4+.16/(e*1.6+.3));}}
if(id==0){col+=T*(first?soft(d)*uDk:room(d));break;}
vec3 p=o+d*t;float c=max(-dot(n,d),0.),F=pow(1.-c,5.);
if(id==1){if(uM==0){T*=mix(vec3(.74,.725,.70),vec3(1),F);o=p+n*2e-3;d=reflect(d,n);first=false;continue;}
if(uM==1){float f=.04+.96*F;vec3 h=reflect(d,n);col+=T*f*room(h);T*=1.-f;vec3 r=refract(d,n,1./1.52);vec3 ce=p-n*R;float q=-2.*dot(p-ce,r);vec3 p2=p+r*q,n2=(ce-p2)/R;float sw=smoothstep(.35,.0,abs(sin(atan(p2.y-ce.y,p2.x-ce.x)*1.5+length(p2-ce)*.8+float(bi))+.25*sin(p2.z*3.)));vec3 hh=hu(bi);col+=T*hh*(.05+uH[bi]*1.3)*(.35+.65*c);T*=mix(mix(vec3(1.),hh,.5),hh,sw*.85)*1.12;vec3 r2=refract(r,n2,1.52);if(dot(r2,r2)<.1)r2=reflect(r,n2);o=p2-n2*2e-3;d=r2;first=false;continue;}
vec3 alb;vec3 q=p-vec3(uB[bi],0);if(uM==2){float g=length(q.yz*vec2(1.,1.3)+vec2(.5+sin(q.x*1.7)*.12,.3));g=fract(g*3.4+sin(q.x*2.)*.1);alb=mix(vec3(.60,.36,.17),vec3(.36,.18,.07),g*g);}else{float w=sin(q.x*6.+sin(q.y*5.)*1.6)*sin(q.y*7.+q.z*3.);n=normalize(n+.05*w*vec3(q.y,-q.x,q.z));alb=mix(vec3(.60,.27,.17),vec3(.50,.21,.13),w*.5+.5);}
col+=T*alb*light(p+n*.01,n,true);if(uM==2){float f=.03+.4*F;col*=1.;T*=f;o=p+n*2e-3;d=reflect(d,n);first=false;continue;}break;}
if(id==2){T*=mix(vec3(.80,.62,.36),vec3(1.,.95,.85),F);o=p+n*2e-3;d=reflect(d,n);first=false;continue;}
vec3 alb;float f;if(id==3){vec2 q=abs(n.y)>.5?p.xz:abs(n.x)>.5?p.zy:p.xy;alb=pow(texture(uDesk,q*vec2(.018,.05)+.3).rgb,vec3(2.2))*vec3(.32,.26,.24);f=.05+.7*F;}
else{alb=pow(textureLod(uDesk,p.xz*vec2(.0055,.019)+vec2(.1,.62),clamp(log2(t*uFov/uRes.y*2.*18./sqrt(max(-d.y,.02)))+.3+t*.012,0.,7.)).rgb,vec3(2.2))*1.15;f=.03+.55*F;}
vec3 l=light(p+n*.01,n,true);if(id==4){vec2 e=max(abs(p.xz)-vec2(uFx+1.3,${ZW}+1.4),0.);l*=1.-.62*exp(-length(e)*.85);}
if(uM==1)for(int i=0;i<uN;i++){vec3 C=vec3(uB[i],0),g=C+(C-LP)*((C.y-p.y)/(LP.y-C.y))-p;float e=dot(g,g);l+=hu(i)*(1.9*exp(-e*1.5)+.5*exp(-e*.35))*max(n.y,0.);} // 유리를 지난 빛이 색을 물들인다
col+=T*alb*l*(1.-f);T*=f*.8;o=p+n*2e-3;d=reflect(d,n);if(id==4)d=normalize(d+.012*exp(-max(t-25.,0.)*.09)*vec3(sin(p.x*9.),0,sin(p.z*7.+p.x*3.)));first=false;if(max(T.r,T.b)<.012)break;}
return col;}
void main(){vec3 w=normalize(uAt-uCam),u=normalize(cross(w,vec3(0,1,0))),v=cross(u,w);vec3 c=vec3(0);
for(int i=0;i<uAA;i++){vec2 j=uAA==1?vec2(0):vec2(i==0?-.125:i==1?.375:i==2?-.375:.125,i==0?-.375:i==1?-.125:i==2?.125:.375);vec2 p=(2.*(gl_FragCoord.xy+j)-uRes)/uRes.y+uShift;vec3 q=trace(uCam,normalize(w+uFov*(p.x*u+p.y*v)));q=q/(1.+.35*max(q.r,max(q.g,q.b)));c+=q;}
c/=float(uAA);vec2 s=uv-.5;c*=1.05-.75*dot(s,s);c=c*1.5/(1.+c*.42);o=vec4(pow(clamp(c,0.,1.),vec3(1./2.2)),1);}`;

/* ---------- 화면 ---------- */
const cv = $('#gl'), S = shader(cv); let W = 1, H = 1, P = null, small = false, q = 1, view = { dpr: 1 }, yaw = 0.16, tyaw = 0.16, pit = 0.2, tpit = 0.2, dist = 40, cam = [0, 0, 0], at = [0, 0, 0], shift = [0, 0];
const FOV = 0.42; // tan(시야 반각)
function view3(dt) { yaw = damp(yaw, tyaw, 8, dt); pit = damp(pit, tpit, 8, dt); const fx = px0(N - 1) + 3.4; const need = small ? Math.max((fx + 6.2) / FOV / (W / H), 48) : Math.max(40, (fx + 9) / FOV / (W / H)); dist = damp(dist, need * (bul > 0 ? 0.8 : 1), bul > 0 ? 7 : 3, dt); if (!view3.on) { dist = need; view3.on = 1; } const sway = reduced() || pid !== null ? 0 : Math.sin(time * 0.45) * 0.05; yaw += sway * dt; at = [0, 9.6, 0]; cam = [Math.sin(yaw) * Math.cos(pit) * dist, 9.6 + Math.sin(pit) * dist * 0.62, Math.cos(yaw) * Math.cos(pit) * dist]; shift = small ? [0, -0.1] : [quizOn ? -0.3 : 0, -0.02]; }
const nrm = (a) => { const l = Math.hypot(...a); return a.map((v) => v / l); }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
function basis() { const w = nrm(at.map((v, i) => v - cam[i])), u = nrm(cross(w, [0, 1, 0])); return { w, u, v: cross(u, w) }; }
function project(p) { const { w, u, v } = basis(), d = p.map((a, i) => a - cam[i]), z = dot(d, w); return { x: W / 2 + (dot(d, u) / z / FOV - shift[0]) * H / 2, y: H / 2 - (dot(d, v) / z / FOV - shift[1]) * H / 2, s: H / 2 / FOV / z }; }
/** 화면 점이 구슬이 흔들리는 면(z=0)과 만나는 곳 */
function onPlane(p) { const { w, u, v } = basis(), a = ((p.x - W / 2) / (H / 2) + shift[0]) * FOV, b = ((H / 2 - p.y) / (H / 2) + shift[1]) * FOV, d = w.map((k, i) => k + u[i] * a + v[i] * b), t = -cam[2] / d[2]; return [cam[0] + d[0] * t, cam[1] + d[1] * t]; }
let slowFrames = 0, warm = 0, dark = 1;
function render(al, dt) {
  if (!P) return; dark = damp(dark, bul > 0 ? 0.3 : 1, bul > 0 ? 14 : 3, dt); warm += dt; if (warm > 1 && dt > 0) { slowFrames = clamp(slowFrames + (dt > 0.021 ? 1 : -0.6), 0, 40); if (slowFrames > 24 && q > 0) { q--; slowFrames = 0; size(); } }
  const b = new Float32Array(14), p = new Float32Array(7); for (let i = 0; i < N; i++) { b[i * 2] = bx(i); b[i * 2 + 1] = by(i); p[i] = px0(i); }
  S.draw(P.trace, { uRoom: P.room, uSoft: P.soft, uDesk: P.desk, uCam: cam, uAt: at, uRes: [cv.width, cv.height], uFov: FOV, uFx: px0(N - 1) + 3.4, uB: b, uP: p, uH: Float32Array.from({ length: 7 }, (_, i) => clamp((heat[i] || 0) / 90, 0, 1.2)), uF: [flash.x, flash.y, 0, flash.w], uFc: flash.c, uDk: dark, uN: N, uM: MAT[mat].k, uAA: AA, uShift: shift });
  $('#read').textContent = `한 번 오가는 데 ${(2 * Math.PI * Math.sqrt(LEN / G)).toFixed(2)}초 · 부딪힘 ${hits}번`;
}
// 화면이 무거우면 표본 수와 해상도를 단계별로 낮춘다
let AA = 4; function size() { const lv = [[0.6, 1], [0.8, 1], [1, 1], [1, 2], [1, 4]], hi = view.dpr > 1.4, i = clamp(hi ? q : q + 1, 0, 4), [s, a] = lv[i]; AA = hi ? 1 : a; cv.width = Math.round(W * view.dpr * (hi ? [0.55, 0.65, 0.78, 0.9][clamp(q, 0, 3)] : s)); cv.height = Math.round(H * cv.width / W); }

/* ---------- 조작 ---------- */
let pid = null, orb = null, last = 0, from = null; const say = (t) => { $('#say').textContent = t; };
cv.addEventListener('pointerdown', (e) => {
  if (pid !== null) return; pid = e.pointerId; if (auto) { auto = null; held = -1; } from = { x: e.clientX, y: e.clientY, t: performance.now(), m: 0 }; try { cv.setPointerCapture(pid); } catch { /* 없음 */ } audio.ensure(); const p = pointIn(cv, e); let bi = -1, bd = 1e9; for (let i = 0; i < N; i++) { const s = project([bx(i), by(i), 0]), d = Math.hypot(s.x - p.x, s.y - p.y); if (d < Math.max(RAD * s.s * 1.25, 24) && d < bd) { bd = d; bi = i; } }
  if (bi >= 0 && (!quizOn || quiz.free)) { held = bi; aim = th[bi]; settle = null; cv.classList.add('is-hold'); haptic(6); } else orb = { x: p.x, y: p.y, yaw: tyaw, pit: tpit };
});
cv.addEventListener('pointermove', (e) => { if (e.pointerId !== pid) return; from.m = Math.max(from.m, Math.hypot(e.clientX - from.x, e.clientY - from.y)); if (from.m < 5) return; const p = pointIn(cv, e); if (held >= 0) { const [x, y] = onPlane(p); aim = clamp(Math.atan2(x - px0(held), TOP - y), -1.25, 1.25); if (TOP - y < 0) aim = 1.25 * Math.sign(x - px0(held)); } else if (orb) { tyaw = clamp(orb.yaw - (p.x - orb.x) * 0.005, -0.95, 0.95); tpit = clamp(orb.pit + (p.y - orb.y) * 0.004, 0.04, 0.8); } });
const up = (e) => { if (e.pointerId !== pid) return; pid = null; orb = null; cv.classList.remove('is-hold'); const i = held;
  if (e.type === 'pointerup' && from.m < 5 && performance.now() - from.t < 450 && (!quizOn || quiz.free)) { held = -1; const p = pointIn(cv, e), left = i >= 0 ? i <= (N - 1) / 2 : p.x < W / 2; fx.ring(e.clientX, e.clientY, { color: '#ffe6b8', r: 58, width: 3 }); return autoLift(left ? -1 : 1, i < 0 ? 1 : left ? i + 1 : N - i); }
  if (held >= 0) drop(); };
cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
const count = (s) => th.filter((a) => a * s > 0.12).length;
function drop() { const s = Math.sign(th[held]) || 1, n = count(s); held = -1; hits = 0; armed = true; audio.noise({ dur: 0.2, gain: 0.05, freq: 500, slideTo: 1400, q: 0.8 }); if (n && mat < 2) { say(`${n}개를 놓았어요. 반대쪽에서 몇 개가 튀는지 보세요.`); watch(s, n); } else if (n) say(MAT[mat].say); }
let w8 = null; function watch(s, n) { w8 = { s, n, t: 0 }; }
function stop() { th.fill(0); om.fill(0); held = -1; auto = null; armed = true; hits = 0; w8 = null; }
cv.addEventListener('keydown', (e) => { const n = +e.key; audio.ensure(); if (n >= 1 && n <= 3 && n < N && (!quizOn || quiz.free)) { stop(); lift(n - 1, -0.75); held = -1; watch(-1, n); say(`${n}개를 놓았어요.`); } if (e.code === 'Space') { e.preventDefault(); if (!quizOn) stop(); } if (e.key === 'ArrowLeft') tyaw = clamp(tyaw - 0.12, -0.95, 0.95); if (e.key === 'ArrowRight') tyaw = clamp(tyaw + 0.12, -0.95, 0.95); });
const radio = (box, list, get, set) => { list.forEach((m, i) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = m.name; b.setAttribute('role', 'radio'); b.onclick = () => { audio.ensure(); set(i); paint(); }; box.append(b); }); const paint = () => [...box.children].forEach((b, i) => { b.setAttribute('aria-checked', String(i === get())); b.tabIndex = i === get() ? 0 : -1; }); box.addEventListener('keydown', (e) => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d) { e.preventDefault(); set((get() + d + list.length) % list.length); paint(); box.children[get()].focus(); } }); paint(); return paint; };
const paintMat = radio($('#mat'), MAT, () => mat, (i) => { if (quizOn) endQuiz(); mat = i; stop(); autoLift(-1, 1); say(MAT[i].say); });
const paintN = () => { $('#n-v').textContent = `구슬 ${N}개`; $('#n-dn').disabled = N <= 2; $('#n-up').disabled = N >= 7; };
$('#n-dn').onclick = () => { if (quizOn) endQuiz(); setN(N - 1); w8 = null; paintN(); }; $('#n-up').onclick = () => { if (quizOn) endQuiz(); setN(N + 1); w8 = null; paintN(); };
const setSlow = (v) => { slow = v; $('#b-slow').setAttribute('aria-pressed', String(v)); }; $('#b-slow').onclick = () => { audio.ensure(); setSlow(!slow); say(slow ? '12분의 1 속도로 보고 있어요.' : '원래 속도로 돌아왔어요.'); };
audio.bindMute($('#b-mute'));

/* ---------- 맞혀 보기: 답은 미리 적지 않고 지금 물리로 돌려 나온 결과로 채점한다 ---------- */
const QS = [
  { n: 5, m: 0, l: 1, r: 0, q: '하나를 들어 놓으면, 반대쪽에서 몇 개가 튀어 오를까요?', a: ['1개', '2개', '4개'], ok: (L, R) => `${R}개`, why: '운동량과 에너지를 함께 지키려면 같은 빠르기로 하나만 튀어야 해요.' },
  { n: 5, m: 0, l: 2, r: 0, q: '이번에는 둘을 함께 놓아요. 하나가 두 배 빠르게 튈까요?', a: ['1개, 두 배 빠르게', '2개, 같은 빠르기로'], ok: (L, R) => (R === 2 ? '2개, 같은 빠르기로' : '1개, 두 배 빠르게'), why: '하나가 두 배로 빨라지면 운동량은 맞아도 에너지가 두 배로 늘어 버려요.' },
  { n: 5, m: 0, l: 3, r: 0, q: '다섯 가운데 셋을 놓으면요?', a: ['2개만 튄다', '3개가 튄다', '1개만 튄다'], ok: (L, R) => (R === 3 ? '3개가 튄다' : R === 2 ? '2개만 튄다' : '1개만 튄다'), why: '가운데 구슬은 멈추지 않고 그대로 지나가 세 개를 채워요.' },
  { n: 5, m: 0, l: 1, r: 2, q: '왼쪽에서 하나, 오른쪽에서 둘을 동시에 놓으면 부딪힌 뒤에는요?', a: ['왼쪽 1 · 오른쪽 2', '왼쪽 2 · 오른쪽 1', '모두 멈춘다'], ok: (L, R) => (L + R === 0 ? '모두 멈춘다' : `왼쪽 ${L} · 오른쪽 ${R}`), why: '양쪽의 운동이 서로를 지나 반대편으로 건너가요.' },
  { n: 5, m: 3, l: 1, r: 0, q: '구슬을 찰흙으로 바꾸고 하나를 놓으면요?', a: ['1개가 튄다', '모두 함께 조금 움직인다', '전혀 안 움직인다'], ok: (L, R) => (R >= 4 ? '모두 함께 조금 움직인다' : R ? '1개가 튄다' : '전혀 안 움직인다'), why: '운동량은 남지만 에너지는 찰흙을 찌그러뜨리는 데 쓰여요.' }
];
const AMP = 0.68; let quizOn = false; const quiz = { i: 0, score: 0, state: '', t: 0, pick: '', free: false };
/** 화면과 같은 계산을 따로 돌려, 처음 충돌이 끝나고 가장 높이 올랐을 때 몇 개가 떠 있는지 센다 */
export function outcome(n, m, l, r, a = AMP) { const keep = [N, mat, th, om, heat, hits, held, w8, settle]; const mu = audio.ctx; audio.ctx = null; quiet = true; setN(n); mat = m; held = -1; settle = null; if (l) lift(l - 1, -a); if (r) lift(n - r, a); let t = 0; const T = 2 * Math.PI * Math.sqrt(LEN / G); while (t < T * 0.5) { sub(SUB); t += SUB; } const lim = m === 3 ? 0.03 : 0.2, out = [th.filter((x) => x < -lim).length, th.filter((x) => x > lim).length]; audio.ctx = mu; quiet = false; [N, mat, th, om, heat, hits, held, w8, settle] = keep; return out; }
function ask() { auto = null; held = -1; bul = 0; const Q = QS[quiz.i]; mat = Q.m; paintMat(); setN(Q.n); paintN(); w8 = null; if (Q.l) lift(Q.l - 1, -AMP); if (Q.r) lift(N - Q.r, AMP); quiz.state = 'ask'; quiz.free = false; $('#quiz').hidden = false; $('#q-n').textContent = `${quiz.i + 1} / ${QS.length}`; $('#q-q').textContent = Q.q; $('#q-a').replaceChildren(...Q.a.map((t) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = t; b.onclick = () => pick(t); return b; })); say('놓기 전에 먼저 골라 보세요.'); }
function pick(t) { audio.ensure(); quiz.pick = t; quiz.state = 'run'; quiz.t = 0; armed = true; for (const b of $('#q-a').children) b.disabled = true; say('놓아요.'); }
function quizStep(dt) {
  if (w8) { w8.t += dt * rate; if (w8.t > 0.5 * 2 * Math.PI * Math.sqrt(LEN / G)) { const k = count(-w8.s); if (!quizOn && k && mat < 2) { say(`${w8.n}개를 놓으니 ${k}개가 튀었어요.`); const b = w8.s > 0 ? 0 : N - 1, m = project([bx(b), by(b) + 2.4, 0]); fx.pop(clamp(m.x, 50, W - 50), m.y, `${k}개`, { size: small ? 26 : 34, color: '#ffe6b8', font: 'Hahmlet, serif' }); } w8 = null; } }
  if (!quizOn) return; const Q = QS[quiz.i];
  if (quiz.state === 'ask') { th.fill(0); om.fill(0); if (Q.l) lift(Q.l - 1, -AMP); if (Q.r) lift(N - Q.r, AMP); }
  if (quiz.state === 'run') { quiz.t += dt * rate; if (quiz.t > 2.3) { const [L, R] = outcome(Q.n, Q.m, Q.l, Q.r), ans = Q.ok(L, R), ok = ans === quiz.pick; quiz.state = 'done'; quiz.free = true; if (ok) { quiz.score++; haptic(14); } if (audio.ctx) audio.tone({ freq: ok ? 784 : 262, dur: 0.35, gain: 0.08, send: 0.3 }); for (const b of $('#q-a').children) b.className = b.textContent === ans ? 'yes' : b.textContent === quiz.pick ? 'no' : ''; say(Q.why); const b = document.createElement('button'); b.type = 'button'; b.className = 'go'; b.textContent = quiz.i + 1 < QS.length ? '다음 문제' : '결과 보기'; b.onclick = next; $('#q-a').append(b); } }
}
function next() { quiz.i++; if (quiz.i < QS.length) return ask(); window.WonderLab?.record({ score: quiz.score, total: QS.length }, (p, n) => n.score > (p.score || 0)); $('#q-n').textContent = '마침'; $('#q-q').textContent = `${QS.length}문제 가운데 ${quiz.score}개를 맞혔어요.`; const a = document.createElement('button'), b = document.createElement('button'); a.type = b.type = 'button'; a.textContent = '처음부터 다시'; a.onclick = startQuiz; b.textContent = '자유롭게 해 보기'; b.className = 'go'; b.onclick = endQuiz; $('#q-a').replaceChildren(a, b); quiz.state = 'end'; quiz.free = true; mat = 0; paintMat(); stop(); lift(0, -0.7); say('구슬은 이제 마음대로 만져도 돼요.'); }
function startQuiz() { audio.ensure(); quizOn = true; quiz.i = quiz.score = 0; $('#b-quiz').textContent = '그만 맞히기'; ask(); }
function endQuiz() { quizOn = false; quiz.state = ''; $('#quiz').hidden = true; $('#b-quiz').textContent = '맞혀 보기'; if (mat === 3) { mat = 0; paintMat(); } stop(); say('구슬을 톡 누르거나, 잡아서 들었다 놓아 보세요.'); }
$('#b-quiz').onclick = () => (quizOn ? endQuiz() : startQuiz());

if (!S) say('이 브라우저에서는 WebGL2를 쓸 수 없어 구슬을 그리지 못해요.');
else {
  const g = S.gl, tex = (c, wrapT) => { const t = g.createTexture(); g.bindTexture(g.TEXTURE_2D, t); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, c); g.generateMipmap(g.TEXTURE_2D); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR_MIPMAP_LINEAR); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MAG_FILTER, g.LINEAR); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_S, g.REPEAT); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_T, wrapT); const x = g.getExtension('EXT_texture_filter_anisotropic'); if (x) g.texParameterf(g.TEXTURE_2D, x.TEXTURE_MAX_ANISOTROPY_EXT, 8); return t; };
  P = { trace: S.program(TRACE), room: tex(room(), g.CLAMP_TO_EDGE), desk: tex(desk(), g.REPEAT) }; P.soft = S.target(1024, 512); S.draw(S.program(BLUR), { uT: P.room }, P.soft); g.bindTexture(g.TEXTURE_2D, P.soft.tex); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_S, g.REPEAT);
  q = 3; view = fitCanvas(cv, { onResize(w, h, dpr) { W = w; H = h; small = w < 860; view = { dpr }; view3.on = 0; size(); } }); size();
  paintN(); lift(0, -0.78); view3(0.01); loop({ hz: 120, step, render });
  window.__lab = { get th() { return th; }, get om() { return om; }, get N() { return N; }, get hits() { return hits; }, get held() { return held; }, get auto() { return !!auto; }, get slowmo() { return bul; }, flash, set yaw(v) { tyaw = v; }, get quality() { return [q, AA, cv.width]; }, outcome, energy, pos: (i) => project([bx(i), by(i), 0]), stop, lift, sub, SUB, LEN, G, quiz, set mat(v) { mat = v; paintMat(); }, setN };
}
