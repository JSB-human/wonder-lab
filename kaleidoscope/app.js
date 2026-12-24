import { $, $$, clamp, lerp, rng, fitCanvas, pointIn, shader, audio, loop, haptic, reduced, savePNG } from '../lib/kit.js';

/* ---------- 통 속 물건 ---------- */
const TAU = Math.PI * 2, hex = (h) => [1, 3, 5].map((i) => (parseInt(h.slice(i, i + 2), 16) / 255) ** 2.2);
const PAL = {
  바다: { bg: '#f2fbf8', c: ['#1d5fae', '#1f9aa8', '#7fd0c4', '#0f3f86', '#e9785c', '#b9e3ee', '#3c84d0'], k: [0, 0, 0, 1, 1, 3] },
  단청: { bg: '#fff6e2', c: ['#1f7a5c', '#d8432a', '#2349a3', '#efb01f', '#e8879a', '#2c9a83', '#c22f3a'], k: [0, 0, 1, 5, 5, 3] },
  봄: { bg: '#fffaf0', c: ['#f29bb5', '#f6c22d', '#8cc152', '#7ec3e6', '#f7bfd0', '#e4577e', '#b7d86a'], k: [0, 0, 2, 2, 5, 1] },
  석양: { bg: '#fff0dc', c: ['#ee7325', '#c22d62', '#6b2d7c', '#f6b233', '#e2536b', '#3d3a8c', '#f59a6c'], k: [0, 0, 0, 1, 3, 5] }
};
const MIR = { '여섯 갈래': 6, '여덟 갈래': 8, '열두 갈래': 12, '세 거울': 0 };
const st = { pal: '단청', n: 6, ang: 0, w: 0, auto: !reduced(), draw: false, col: 1 }; try { const s = JSON.parse(localStorage.getItem('wl_kaleido')); if (PAL[s?.pal]) st.pal = s.pal; if (Object.values(MIR).includes(s?.n)) st.n = s.n; } catch { /* 처음 */ }
const save = () => { try { localStorage.setItem('wl_kaleido', JSON.stringify({ pal: st.pal, n: st.n })); } catch { /* 저장 불가 */ } };
let P = [], threads = [], live = null;
const WALL = 1, KNOB = 5, KR = 0.17; // 통 안쪽 턱: 물건을 들어 올렸다 떨어뜨린다
function fill(seed = Date.now()) {
  const r = rng(seed), D = PAL[st.pal]; P = [];
  for (let L = 0; L < 2; L++) { let area = 0; while (area < 1.72) { const k = D.k[Math.floor(r() * D.k.length)], big = k === 1 ? 0.06 + r() * 0.055 : k === 3 ? 0.06 + r() * 0.025 : 0.095 + r() * 0.1, a = r() * TAU, d = Math.sqrt(r()) * 0.8; area += Math.PI * big * big; P.push({ L, k, r: big, x: Math.cos(a) * d, y: Math.sin(a) * d, vx: 0, vy: 0, a: r() * TAU, w: 0, c: hex(D.c[Math.floor(r() * D.c.length)]), s: Math.floor(r() * 1000) }); } }
  for (let i = 0; i < 12; i++) { const a = r() * TAU, d = Math.sqrt(r()) * 0.85; P.push({ L: 2, k: 2, r: 0.1 + r() * 0.06, x: Math.cos(a) * d, y: Math.sin(a) * d, vx: 0, vy: 0, a: r() * TAU, w: 0, c: hex(D.c[Math.floor(r() * D.c.length)]).map((v) => lerp(v, 1, 0.25)), s: Math.floor(r() * 1000) }); }
}
function step(dt) {
  const om = st.w, dr = Math.exp(-1.5 * dt);
  for (const p of P) { const g = p.L === 2 ? 0.7 : 2.6; p.vy -= g * dt; p.vx *= dr; p.vy *= dr; if (p.L === 2) { p.vx += (-om * p.y * 0.7 - p.vx) * dt * 1.5; p.vy += (om * p.x * 0.7 - p.vy) * dt * 1.5 + Math.sin(p.a * 2 + p.s) * dt * 0.3; } p.x += p.vx * dt; p.y += p.vy * dt; p.a += p.w * dt; p.w *= Math.exp(-1.2 * dt); }
  for (const t of threads) for (const q of t.p) { const vx = (q.x - q.ox) * dr, vy = (q.y - q.oy) * dr; q.ox = q.x; q.oy = q.y; q.x += vx; q.y += vy - 1.7 * dt * dt; }
  for (let i = 0; i < P.length; i++) { const a = P[i]; if (a.L === 2) continue; for (let j = i + 1; j < P.length; j++) { const b = P[j]; if (b.L !== a.L) continue; const dx = b.x - a.x, dy = b.y - a.y, R = (a.r + b.r) * 0.94, d2 = dx * dx + dy * dy; if (d2 >= R * R || d2 < 1e-9) continue; const d = Math.sqrt(d2), nx = dx / d, ny = dy / d, ma = a.r * a.r, mb = b.r * b.r, ka = mb / (ma + mb), kb = 1 - ka, o = (R - d) * 0.6; a.x -= nx * o * ka; a.y -= ny * o * ka; b.x += nx * o * kb; b.y += ny * o * kb; const rv = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny; if (rv < 0) { const J = -rv * 1.18; a.vx -= nx * J * ka; a.vy -= ny * J * ka; b.vx += nx * J * kb; b.vy += ny * J * kb; if (rv < -0.24) clink(-rv, a, b); } const tv = (b.vx - a.vx) * -ny + (b.vy - a.vy) * nx - (a.w * a.r + b.w * b.r), f = tv * 0.12; a.vx += -ny * f * ka; a.vy += nx * f * ka; b.vx -= -ny * f * kb; b.vy -= nx * f * kb; a.w += f * 0.8 / a.r * ka; b.w += f * 0.8 / b.r * kb; } }
  for (const p of P) {
    let d = Math.hypot(p.x, p.y), lim = WALL - p.r * 0.92; if (d > lim) { const nx = p.x / d, ny = p.y / d; p.x = nx * lim; p.y = ny * lim; const v = p.vx * nx + p.vy * ny; if (v > 0) { p.vx -= nx * v * 1.15; p.vy -= ny * v * 1.15; if (v > 0.4 && p.L < 2) clink(v * 0.7, p, p); } const t = -p.vx * ny + p.vy * nx, f = (om * lim - t) * 0.35; p.vx += -ny * f; p.vy += nx * f; p.w += (om - f / p.r * 0.3 - p.w) * 0.1; }
    if (p.L < 2) for (let k = 0; k < KNOB; k++) { const a = st.ang + k * TAU / KNOB, kx = Math.cos(a) * 1.03, ky = Math.sin(a) * 1.03, dx = p.x - kx, dy = p.y - ky, R = p.r + KR, q = Math.hypot(dx, dy); if (q < R && q > 1e-6) { const nx = dx / q, ny = dy / q; p.x += nx * (R - q) * 0.7; p.y += ny * (R - q) * 0.7; const v = (p.vx + om * ky) * nx + (p.vy - om * kx) * ny; if (v < 0) { p.vx -= nx * v; p.vy -= ny * v; } } }
  }
  for (const t of threads) { for (let it = 0; it < 4; it++) for (let i = 1; i < t.p.length; i++) { link(t.p[i - 1], t.p[i], t.l, 1); if (i > 1) link(t.p[i - 2], t.p[i], t.l2[i], 0.12); } for (const q of t.p) { for (const p of P) if (p.L === 1) { const dx = q.x - p.x, dy = q.y - p.y, R = p.r * 0.9, d2 = dx * dx + dy * dy; if (d2 < R * R && d2 > 1e-9) { const d = Math.sqrt(d2), o = (R - d) * 0.25; q.x += dx / d * o; q.y += dy / d * o; } } const d = Math.hypot(q.x, q.y); if (d > 0.965) { q.x *= 0.965 / d; q.y *= 0.965 / d; q.ox = lerp(q.ox, q.x + om * q.y * dt, 0.3); q.oy = lerp(q.oy, q.y - om * q.x * dt, 0.3); } } }
}
const link = (a, b, l, k) => { const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1e-6, o = (d - l) / d * 0.5 * k; a.x += dx * o; a.y += dy * o; b.x -= dx * o; b.y -= dy * o; };

/* ---------- 유리 부딪는 소리 ---------- */
let lastC = 0, clinks = 0;
export function glass(c, out, wet, t, f, g, len) { const G = c.createGain(), p = c.createStereoPanner(); p.pan.value = Math.sin(f) * 0.5; G.connect(p).connect(out); if (wet) { const w = c.createGain(); w.gain.value = 0.5; p.connect(w).connect(wet); } [[1, 1, 1], [2.32, 0.5, 0.6], [4.25, 0.24, 0.35], [6.63, 0.1, 0.2]].forEach(([m, a, d]) => { if (f * m > 15000) return; const o = c.createOscillator(), e = c.createGain(); o.frequency.value = f * m; e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(a * g, t + 0.0012); e.gain.setTargetAtTime(0, t + 0.0012, len * d); o.connect(e).connect(G); o.start(t); o.stop(t + len * d * 7 + 0.02); }); }
/** 조각 크기마다 음이 하나씩 있다. 다섯 음만 써서 한꺼번에 굴러도 어울린다 */
const KEY = { 바다: 587.3, 단청: 523.3, 봄: 659.3, 석양: 493.9 }, FIVE = [0, 2, 4, 7, 9], tune = (n) => KEY[st.pal] * 2 ** ((FIVE[((n % 5) + 5) % 5] + 12 * Math.floor(n / 5)) / 12);
function clink(v, a, b) { const c = audio.ctx; if (!c || c.state !== 'running') return; const now = c.currentTime; if (now - lastC < 0.045 + Math.random() * 0.045) return; lastC = now; clinks++; const small = Math.min(a.r, b.r), n = Math.round(5 + clamp((0.17 - small) / 0.11) * 9) + (a.s + b.s) % 2; glass(c, audio.master, audio.wet, now + 0.003, tune(n) * (0.997 + Math.random() * 0.006), clamp(v * 0.11, 0.014, 0.12), a.k === 1 || b.k === 1 ? 0.05 : 0.11); }
/* ---------- 물결과 무늬가 피는 순간 ---------- */
const waves = [[0, 0, 9, 0], [0, 0, 9, 0], [0, 0, 9, 0], [0, 0, 9, 0]]; let wi = 0, glow = 0, bloomT = 9, turned = 0, calm = 0, notch = 0, blooms = 0;
const wave = (x, y, k) => { waves[wi] = [x, y, 0, reduced() ? k * 0.35 : k]; wi = (wi + 1) % 4; };
/** 손끝으로 톡 친 자리: 거울마다 같은 자리에서 물결이 번지고 그 둘레 조각이 튄다 */
function knock(x, y) {
  const r = Math.hypot(x, y), [a, b] = fold(x / 0.905, y / 0.905); wave(a, b, 1); let near = 9, hit = P[0]; for (const p of P) { const dx = p.x - a, dy = p.y - b, d = Math.hypot(dx, dy); if (d < near && p.L < 2) { near = d; hit = p; } if (d > 0.55) continue; const q = 1 - d / 0.55; p.vx += dx / (d + 0.05) * 1.9 * q; p.vy += dy / (d + 0.05) * 1.6 * q + 1.1 * q; p.w += (p.s % 2 ? 1 : -1) * 9 * q; }
  const c = audio.ctx; if (c) { const n = Math.round(5 + clamp((0.17 - hit.r) / 0.11) * 9), t = c.currentTime + 0.002; glass(c, audio.master, audio.wet, t, tune(n), 0.15, 0.2); glass(c, audio.master, audio.wet, t + 0.05, tune(n + 2), 0.08, 0.16); audio.tone({ freq: 210, slideTo: 120, dur: 0.07, gain: 0.14 }); audio.noise({ dur: 0.02, freq: 2600, q: 1, gain: 0.1 }); lastC = c.currentTime + 0.05; } haptic(r < 0.92 ? 8 : 4);
}
/** 실컷 굴러간 조각이 자리를 잡는 순간, 빛이 가운데부터 번져 벽까지 무늬가 비친다 */
const CHORD = [[0, 2, 4, 7], [-2, 1, 3, 5], [-1, 2, 5, 6], [-3, 0, 4, 8]];
function bloom(k = 1) {
  bloomT = 0; blooms++; turned = 0; const [a, b] = fold(0, 0); wave(a, b, 1.7 * k); haptic([10, 40, 16]); const c = audio.ctx; if (!c) return; const ch = CHORD[blooms % 4], t = c.currentTime + 0.01;
  ch.forEach((n, i) => { glass(c, audio.master, audio.wet, t + i * 0.085, tune(n + 5), 0.13 * k, 0.42); audio.tone({ freq: tune(n), at: t + i * 0.03, dur: 2.6, gain: 0.035 * k, attack: 0.25, send: 0.8 }); }); audio.tone({ freq: tune(ch[0]) / 2, at: t, dur: 2.8, gain: 0.09 * k, attack: 0.05, send: 0.5 }); for (let i = 0; i < 7; i++) glass(c, audio.master, audio.wet, t + 0.45 + i * 0.07, tune(10 + (i * 3 + blooms) % 7), 0.03, 0.2);
}
/** 놋쇠 테의 깔쭉이가 손에 걸리는 소리 */
function ratchet(d) { const n = Math.floor(st.ang / (TAU / 30)); if (n === notch) return; notch = n; if (Math.abs(st.w) < 0.35 || !audio.ctx) return; const g = clamp(Math.abs(st.w) / 5, 0.15, 1); audio.noise({ dur: 0.012, freq: 1700 + 500 * (n % 2), q: 3, gain: 0.05 * g }); if (d) haptic(3); }

/* ---------- 거울 접기: 셰이더와 같은 식 ---------- */
const APEX = 0.42, LEN = 1.36, TY = -0.3, RHO = 0.36, TZ = 1.75;
export function fold(x, y, n = st.n, rot = view.rot) {
  let r = Math.hypot(x, y), a = Math.atan2(y, x) - rot; if (n) { const s = Math.PI / n; a = ((a % (2 * s)) + 2 * s) % (2 * s); if (a > s) a = 2 * s - a; a -= s / 2; return [Math.sin(a) * r * LEN, APEX - Math.cos(a) * r * LEN]; }
  let px = Math.cos(a) * r * TZ, py = Math.sin(a) * r * TZ; for (let i = 0; i < 12; i++) for (let k = 0; k < 3; k++) { const t = -Math.PI / 2 + k * TAU / 3, nx = Math.cos(t), ny = Math.sin(t), d = px * nx + py * ny - RHO; if (d > 0) { px -= 2 * d * nx; py -= 2 * d * ny; } } return [px, py + TY];
}

/* ---------- 그리기(GPU) ---------- */
const cv = $('#cv'), view = { w: 1, h: 1, cx: 0, cy: 0, R: 1, rot: 0, d: 1 }; let S = null; try { S = /[?&]nogl/.test(location.search) ? null : shader(cv); } catch { S = null; }
let draw; const IN = 11;
function instances() {
  const by = [0, 2, 1].flatMap((L) => P.filter((p) => p.L === L)), glassN = by.length, segs = []; for (const t of [...threads, ...(live ? [live] : [])]) for (let i = 1; i < t.p.length; i++) { const a = t.p[i - 1], b = t.p[i], l = Math.hypot(b.x - a.x, b.y - a.y); segs.push([(a.x + b.x) / 2, (a.y + b.y) / 2, 0.02, Math.atan2(b.y - a.y, b.x - a.x), ...t.c, 4, i, l / 2 / 0.02 + 1, 0]); }
  const d = new Float32Array((glassN + segs.length) * IN); by.forEach((p, i) => d.set([p.x, p.y, p.r * 1.07, p.a, ...p.c, p.k, p.s, p.k === 3 ? 2.6 : 1.15, 0], i * IN)); segs.forEach((s, i) => d.set(s, (glassN + i) * IN)); return { d, glassN, n: glassN + segs.length };
}
function initGL() {
  const g = S.gl, N = 1024, scene = S.target(N, N, { f: S.float }); g.bindTexture(g.TEXTURE_2D, scene.tex); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR_MIPMAP_LINEAR); g.generateMipmap(g.TEXTURE_2D);
  const mk = (t, s) => { const x = g.createShader(t); g.shaderSource(x, s); g.compileShader(x); if (!g.getShaderParameter(x, g.COMPILE_STATUS)) throw new Error(g.getShaderInfoLog(x)); return x; };
  const pr = g.createProgram(); g.attachShader(pr, mk(g.VERTEX_SHADER, `#version 300 es
layout(location=0) in vec4 A;layout(location=1) in vec4 B;layout(location=2) in vec3 C;out vec2 q;flat out vec4 col;flat out vec3 mi;
void main(){vec2 v=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;float ex=C.y;q=v*vec2(ex,1.15);float c=cos(A.w),s=sin(A.w);vec2 w=A.xy+mat2(c,s,-s,c)*q*A.z;col=B;mi=vec3(C.x,C.y,A.w);gl_Position=vec4(w,0,1);}`));
  g.attachShader(pr, mk(g.FRAGMENT_SHADER, `#version 300 es
precision highp float;in vec2 q;flat in vec4 col;flat in vec3 mi;uniform int spec;out vec4 o;
float h(float n){return fract(sin(n*127.1+mi.x*3.17)*43758.5);}
vec2 rot(vec2 p,float a){float c=cos(a),s=sin(a);return vec2(c*p.x-s*p.y,s*p.x+c*p.y);}
void main(){int k=int(col.w+.5);vec3 c=col.rgb;float d=1.,th=1.,sp=0.;vec2 L=normalize(vec2(-.55,.83));vec3 T=vec3(1);
 if(k==0){int n=3+int(h(1.)*3.99);float m=-9.,m2=-9.;vec2 nn=vec2(0);for(int i=0;i<n;i++){float a=(float(i)+.55*(h(float(i)+3.)-.5))*6.28318/float(n);vec2 e=vec2(cos(a),sin(a));float x=dot(q,e)-(n==3?.56:.74)-.16*h(float(i)+9.);if(x>m){m2=m;m=x;nn=e;}else m2=max(m2,x);}
  d=m;float fac=dot(rot(nn,mi.z),L);float table=smoothstep(-.30,-.27,m);th=mix(.8,1.15,table);T=pow(c,vec3(th))*mix(1.,1.+.34*fac,table);T*=1.-.35*smoothstep(-.07,0.,m);float rid=smoothstep(.035,.0,abs(m-m2))*table;T+=rid*.25;sp=table*pow(max(fac,0.),6.)*.55+rid*.12+(1.-table)*smoothstep(.09,.0,abs(dot(rot(q,mi.z),L)-.12+.1*q.x))*.16;}
 else if(k==1){float r=length(q);d=r-1.;float z=sqrt(max(0.,1.-r*r));T=pow(c,vec3(.45+z*.95));vec2 w=rot(q,mi.z);T*=.72+.75*smoothstep(-.2,.95,dot(w,-L)*r)+.1*z;T*=1.-.45*smoothstep(.13,.07,abs(q.y))*smoothstep(1.,.7,abs(q.x));T*=1.-.5*smoothstep(.86,1.,r);sp=smoothstep(.24,.08,length(w-L*.5))*.95+smoothstep(.1,0.,abs(r-.86))*.35*max(0.,dot(w,-L));}
 else if(k==2){float x=(q.x+.95)/1.9;float wd=.62*pow(max(x,0.),.62)*pow(max(1.-x,0.),.36)*1.35;d=max(abs(q.y)-wd,abs(q.x)-.95);if(x>.9)d=max(d,.1-abs(q.y)-(1.-x)*.9);float v=smoothstep(.05,0.,abs(fract((q.y/max(wd,.05))*3.5+.5)-.5))*.12;T=mix(vec3(1),c,.5+.38*(1.-x)+v);T*=1.-.12*smoothstep(-.06,0.,d);sp=0.;}
 else if(k==3){vec2 p=q;p.x-=clamp(p.x,-1.55,1.55);d=length(p)-.55;float y=q.y/.55;float tw=smoothstep(.1,-.1,abs(fract(q.x*.75+y*.32)-.5)-.2);T=pow(mix(c,vec3(.93,.92,.88),tw),vec3(1.2-.4*y*y));T*=1.-.4*smoothstep(.7,1.,abs(y));float si=sign(dot(rot(vec2(0,1),mi.z),L));sp=smoothstep(.2,.04,abs(y-.42*si))*.6;}
 else if(k==5){float a=atan(q.y,q.x),r=length(q);float pe=abs(cos(a*3.));d=r-(.66+.3*pe);float ring=smoothstep(.04,.0,abs(r-(.5+.24*pe)));T=mix(c,vec3(1.,.93,.82),.55*smoothstep(.1,.75,r));T=mix(T,vec3(1),ring*.7);T=mix(T,vec3(.93,.62,.09),smoothstep(.27,.24,r));T*=1.-.4*smoothstep(-.07,0.,d);sp=smoothstep(.2,.05,length(rot(q,mi.z)-L*.12))*.35;}
 else{vec2 p=q;float e=mi.y-1.;p.x-=clamp(p.x,-e,e);d=length(p)-.92;T=c*(1.05-.35*p.y*p.y)+.03;}
 float aa=fwidth(d)*.8+1e-4,al=1.-smoothstep(-aa,aa,d);if(al<=0.)discard;if(spec==1)o=vec4(vec3(1.,.97,.9)*sp*al,1);else o=vec4(mix(vec3(1),max(T,0.),al),1);}`)); g.linkProgram(pr); if (!g.getProgramParameter(pr, g.LINK_STATUS)) throw new Error(g.getProgramInfoLog(pr)); const uS = g.getUniformLocation(pr, 'spec');
  const vao = g.createVertexArray(), buf = g.createBuffer(); g.bindVertexArray(vao); g.bindBuffer(g.ARRAY_BUFFER, buf); [[0, 4, 0], [1, 4, 16], [2, 3, 32]].forEach(([l, n, o]) => { g.enableVertexAttribArray(l); g.vertexAttribPointer(l, n, g.FLOAT, false, IN * 4, o); g.vertexAttribDivisor(l, 1); }); g.bindVertexArray(null);
  const seg = (a) => [[0, 4, 0], [1, 4, 16], [2, 3, 32]].forEach(([l, n, o]) => g.vertexAttribPointer(l, n, g.FLOAT, false, IN * 4, o + a * IN * 4));
  const eye = S.program(`uniform vec2 c;uniform float R,rot,ang,n,uB,uZ;uniform vec4 uW[4];uniform sampler2D T;uniform vec3 bg;
const float TAU=6.2831853;
vec3 fold(vec2 p){float r=length(p),a=atan(p.y,p.x)-rot;if(n>.5){float s=3.14159265/n;float id=floor(mod(a+1.5708+s*.5,TAU)/s);float k=min(id,2.*n-id);a=mod(a,2.*s);if(a>s)a=2.*s-a;a-=s*.5;return vec3(vec2(sin(a),-cos(a))*r*${LEN}+vec2(0,${APEX}),k);}
 vec2 q=vec2(cos(a),sin(a))*r*${TZ};float k=0.;for(int i=0;i<12;i++)for(int j=0;j<3;j++){float t=-1.5707963+float(j)*TAU/3.;vec2 e=vec2(cos(t),sin(t));float d=dot(q,e)-${RHO};if(d>0.){q-=2.*d*e;k+=1.;}}return vec3(q+vec2(0,${TY.toFixed(2)}),k);}
float edge(vec2 p){float a=atan(p.y,p.x)-rot;if(n>.5){float s=3.14159265/n;return abs(mod(a+s*.5,s)-s*.5)*length(p);}return 1.;}
vec3 look(vec2 p,float lod){vec3 f=fold(p);float br=1.;for(int i=0;i<4;i++){if(uW[i].w<=.001)continue;vec2 e=f.xy-uW[i].xy;float d=length(e),k=(d-uW[i].z*1.5)/.17,g=exp(-k*k)*uW[i].w*exp(-uW[i].z*1.7);f.xy+=e/(d+.02)*sin(k*2.2)*g*.075;br+=g*.34;}return br*textureLod(T,f.xy*.5+.5,lod).rgb*pow(n>.5?.965:.9,f.z)*mix(vec3(1),vec3(.96,1.,.975),min(1.,f.z*.18));}
float hash(vec2 p){return fract(sin(dot(p,vec2(12.98,78.23)))*43758.5);}
void main(){vec2 p=(gl_FragCoord.xy-c)/R;float r=length(p),a=atan(p.y,p.x),px=1./R;vec3 col;
 vec3 wall=vec3(.79,.70,.57)*(1.05-.16*length((uv-vec2(.2,.95))*vec2(1.,.8)));wall*=.985+.03*hash(floor(gl_FragCoord.xy));
 if(r>.99){vec2 q=p/r;vec3 g=vec3(0);for(int i=0;i<7;i++){float t=float(i)/6.;float b=(t-.5)*.22;vec2 e=vec2(cos(a+b),sin(a+b));g+=look(e*(.35+.5*t),5.5);}g/=7.;float f=exp(-(r-1.)*2.1);wall*=mix(vec3(1),g*1.35+.06,f*.8);vec3 pj=look(p*.40,2.6);float A=uB*exp(-max(r-1.,0.)*.62);wall*=mix(vec3(1),pj*1.25+.22,A*.85);wall+=pj*A*.13;wall*=1.-.5*smoothstep(1.2,.9,length(p-vec2(.03,-.06)));}
 col=wall;
 if(r<1.01){float t=(r-.905)/.095;float kn=.5+.5*sin((a-ang)*150.);float grip=smoothstep(.36,.4,t)*smoothstep(.9,.86,t);float s=.5+.5*sin(a*2.-1.2)+.3*sin(a*5.+.7);float prof=sin(clamp(t,0.,1.)*3.14159);vec3 br=mix(vec3(.17,.075,.02),vec3(.86,.56,.2),clamp(.22+.5*s*prof+.2*prof,0.,1.));br+=vec3(1.,.82,.5)*pow(max(0.,sin(a*2.-1.2)),9.)*prof*.45;br*=mix(1.,.5+.65*kn,grip*clamp(R*.004,0.,1.));br*=1.-.55*(smoothstep(.05,.0,abs(t-.36))+smoothstep(.05,0.,abs(t-.9)));float mk=smoothstep(.022,.014,abs(mod(a-ang+3.14159,TAU)-3.14159))*grip;br=mix(br,vec3(.62,.07,.04),mk);col=mix(br,col,smoothstep(1.-px*1.5,1.+px*.5,r));}
 if(r<.91){vec2 q=p/.905*uZ;vec3 v=vec3(0);for(int i=0;i<4;i++){vec2 j=(vec2(float(i&1),float(i>>1))-.5)*px*.55;v+=look(q+j,0.);}v*=.25;vec3 gl=look(q,3.2);v+=max(gl-.55,0.)*(.16+.5*uB);v*=1.+.12*uB*(1.1-r);v*=1.-.22*smoothstep(.004,.0,edge(q))*smoothstep(.02,.2,r);v*=1.-(.62-.34*uB)*smoothstep(.72,1.,r/.905);v=v*1.08/(1.+v*.1);col=mix(v,col,smoothstep(.905-px*1.5,.905,r));}
 o=vec4(pow(clamp(col,0.,1.),vec3(1./2.2)),1);}`);
  const paint = (target, w, h, cx, cy, R) => {
    const I = instances(), bg = hex(PAL[st.pal].bg); g.bindFramebuffer(g.FRAMEBUFFER, scene.fb); g.viewport(0, 0, N, N); g.clearColor(...bg, 1); g.clear(g.COLOR_BUFFER_BIT); g.useProgram(pr); g.bindVertexArray(vao); g.bindBuffer(g.ARRAY_BUFFER, buf); g.bufferData(g.ARRAY_BUFFER, I.d, g.DYNAMIC_DRAW); g.enable(g.BLEND); g.uniform1i(uS, 0); g.blendFunc(g.DST_COLOR, g.ZERO); seg(0); g.drawArraysInstanced(g.TRIANGLE_STRIP, 0, 4, I.glassN); g.uniform1i(uS, 1); g.blendFunc(g.ONE, g.ONE); g.drawArraysInstanced(g.TRIANGLE_STRIP, 0, 4, I.glassN);
    if (I.n > I.glassN) { g.uniform1i(uS, 0); g.blendEquation(g.MIN); seg(I.glassN); g.drawArraysInstanced(g.TRIANGLE_STRIP, 0, 4, I.n - I.glassN); g.blendEquation(g.FUNC_ADD); } g.disable(g.BLEND); g.bindVertexArray(null); g.bindTexture(g.TEXTURE_2D, scene.tex); g.generateMipmap(g.TEXTURE_2D);
    S.draw(eye, { c: [cx, cy], R, rot: view.rot, ang: st.ang, n: st.n, T: scene, bg, uB: glow, uZ: 1 - 0.09 * Math.sin(Math.PI * clamp(bloomT / 1.5)) * Math.exp(-bloomT * 0.8), uW: waves.flat() }, target);
  };
  return { screen: () => paint(null, cv.width, cv.height, view.cx * view.d, cv.height - view.cy * view.d, view.R * view.d), shot(N2) { const t = S.target(N2, N2, { f: false }); paint(t, N2, N2, N2 / 2, N2 / 2, N2 * 0.47); const px = new Uint8Array(N2 * N2 * 4); g.bindFramebuffer(g.FRAMEBUFFER, t.fb); g.readPixels(0, 0, N2, N2, g.RGBA, g.UNSIGNED_BYTE, px); g.bindFramebuffer(g.FRAMEBUFFER, null); g.deleteTexture(t.tex); g.deleteFramebuffer(t.fb); const c = document.createElement('canvas'); c.width = c.height = N2; const im = new ImageData(N2, N2); for (let y = 0; y < N2; y++) im.data.set(px.subarray((N2 - 1 - y) * N2 * 4, (N2 - y) * N2 * 4), y * N2 * 4); c.getContext('2d').putImageData(im, 0, 0); return c; } };
}
/* WebGL이 없을 때: 같은 통을 2D로 그려 조각마다 접어 붙인다 */
function init2D() {
  const x = cv.getContext('2d'), sc = document.createElement('canvas'), s = sc.getContext('2d'); sc.width = sc.height = 700; const css = (c, a = 1) => `rgba(${c.map((v) => Math.round(v ** (1 / 2.2) * 255))},${a})`;
  const go = (x, w, h, cx, cy, R) => {
    s.setTransform(1, 0, 0, 1, 0, 0); s.globalCompositeOperation = 'source-over'; s.fillStyle = PAL[st.pal].bg; s.fillRect(0, 0, 700, 700); s.setTransform(350, 0, 0, -350, 350, 350); s.globalCompositeOperation = 'multiply';
    for (const p of P) { s.save(); s.translate(p.x, p.y); s.rotate(p.a); s.fillStyle = css(p.c, 0.9); s.beginPath(); if (p.k === 0) { const n = 3 + p.s % 4; for (let i = 0; i < n; i++) s.lineTo(Math.cos(i * TAU / n) * p.r, Math.sin(i * TAU / n) * p.r); } else if (p.k === 2) s.ellipse(0, 0, p.r, p.r * 0.5, 0, 0, 7); else if (p.k === 3) s.rect(-p.r * 2, -p.r * 0.5, p.r * 4, p.r); else s.arc(0, 0, p.r, 0, 7); s.fill(); s.restore(); }
    s.globalCompositeOperation = 'source-over'; s.lineWidth = 0.036; s.lineCap = s.lineJoin = 'round'; for (const t of [...threads, ...(live ? [live] : [])]) { s.strokeStyle = css(t.c); s.beginPath(); for (const q of t.p) s.lineTo(q.x, q.y); s.stroke(); }
    x.setTransform(1, 0, 0, 1, 0, 0); x.fillStyle = '#e6dccb'; x.fillRect(0, 0, w, h); x.fillStyle = '#9a6a2c'; x.beginPath(); x.arc(cx, cy, R, 0, 7); x.fill(); const n = st.n || 6, a = Math.PI / n, r = R * 0.905, k = r / LEN / 350; x.save(); x.beginPath(); x.arc(cx, cy, r, 0, 7); x.clip();
    for (let i = 0; i < 2 * n; i++) { x.save(); x.translate(cx, cy); x.rotate(-view.rot - i * a); if (i % 2) x.scale(1, -1), x.rotate(a); x.beginPath(); x.moveTo(0, 0); x.arc(0, 0, r + 2, -a - 0.004, 0.004); x.clip(); x.rotate(-a / 2 - Math.PI / 2); x.scale(k, k); x.drawImage(sc, -350, -(350 - APEX * 350)); x.restore(); } x.restore();
  };
  return { screen: () => go(x, cv.width, cv.height, view.cx * view.d, view.cy * view.d, view.R * view.d), shot(N) { const c = document.createElement('canvas'); c.width = c.height = N; go(c.getContext('2d'), N, N, N / 2, N / 2, N * 0.47); return c; } };
}
let R; if (S) { try { R = initGL(); } catch (e) { console.warn(e); } } if (!R) { if (S) location.replace('?nogl'); else R = init2D(); }
cv.addEventListener('webglcontextlost', (e) => { e.preventDefault(); say('그림 장치가 잠시 끊겼어요. 새로 고치면 돌아와요.'); });
function layout(w, h, d) { const side = !matchMedia('(max-width: 760px) and (max-aspect-ratio: 3/2), (max-aspect-ratio: 1/1)').matches; if (side) { view.R = Math.min(h * 0.465, (w - 350) * 0.47); view.cx = (w - 300) / 2; view.cy = h * 0.5; } else { const top = 58, bot = $('.panel').getBoundingClientRect().top - 8; view.R = Math.min(w * 0.475, Math.max(90, (bot - top) / 2)); view.cx = w / 2; view.cy = top + Math.max(view.R, (bot - top) / 2); } Object.assign(view, { w, h, d }); }
fitCanvas(cv, { maxDpr: 2, onResize: layout });
const relayout = () => layout(view.w, view.h, view.d);

/* ---------- 손 ---------- */
const say = (t) => { $('#msg').textContent = t; }; let grab = null, spun = 0;
const eyeP = (e) => { const p = pointIn(cv, e); return [(p.x - view.cx) / view.R, -(p.y - view.cy) / view.R]; };
cv.addEventListener('pointerdown', (e) => { audio.ensure(); const [x, y] = eyeP(e), r = Math.hypot(x, y); if (r > 1.25 || grab) return; cv.setPointerCapture(e.pointerId); if (st.draw && r < 0.9) { live = { p: [], c: hex(PAL[st.pal].c[st.col]).map((v) => v * 0.9) }; grab = { id: e.pointerId, draw: true }; add(x, y); } else { grab = { id: e.pointerId, a: Math.atan2(y, x), t: e.timeStamp, x, y }; knock(x, y); } });
function add(x, y) { const r = Math.hypot(x, y); if (r > 0.9) { x *= 0.9 / r; y *= 0.9 / r; } const [a, b] = fold(x / 0.905, y / 0.905), l = live.p.at(-1); if (l && Math.hypot(a - l.x, b - l.y) < 0.03 || live.p.length > 70) return; live.p.push({ x: a, y: b, ox: a, oy: b }); }
cv.addEventListener('pointermove', (e) => { if (grab?.id !== e.pointerId) return; if (grab.draw) { for (const q of e.getCoalescedEvents?.() || [e]) add(...eyeP(q)); return; } const [x, y] = eyeP(e); let d; const r = Math.hypot(x, y), a = Math.atan2(y, x); if (r < 0.25) d = (x - grab.x) * 1.4; else d = ((a - grab.a + 3 * Math.PI) % TAU) - Math.PI; grab.a = a; grab.x = x; grab.y = y; const dt = Math.max(0.004, (e.timeStamp - grab.t) / 1000); grab.t = e.timeStamp; grab.w = clamp(lerp(grab.w || 0, d / dt, 0.4), -5, 5); grab.due = (grab.due || 0) + d; spun += Math.abs(d); turned += Math.abs(d); });
const drop = (e) => { if (grab?.id !== e.pointerId) return; if (grab.draw) { finish(); } else if (e.timeStamp - grab.t > 90) grab.w = 0; if (!grab.draw) st.w = grab.w || 0; grab = null; };
cv.addEventListener('pointerup', drop); cv.addEventListener('pointercancel', drop);
function finish() { const t = live; live = null; if (!t || t.p.length < 4) { say('조금 더 길게 그어 주세요.'); return; } let s = 0; for (let i = 1; i < t.p.length; i++) s += Math.hypot(t.p[i].x - t.p[i - 1].x, t.p[i].y - t.p[i - 1].y); t.l = s / (t.p.length - 1); t.l2 = t.p.map((q, i) => (i > 1 ? Math.hypot(q.x - t.p[i - 2].x, q.y - t.p[i - 2].y) : 0)); threads.push(t); if (threads.length > 8) threads.shift(); $('#b-pull').hidden = false; relayout(); haptic(8); say('색실이 통에 들어갔어요. 통을 돌리면 함께 굴러요.'); }
cv.addEventListener('wheel', (e) => { e.preventDefault(); audio.ensure(); st.w = clamp(st.w - e.deltaY * 0.004, -4, 4); turned += Math.abs(e.deltaY) * 0.004; }, { passive: false });
cv.addEventListener('keydown', (e) => { const d = { ArrowLeft: 1, ArrowRight: -1 }[e.key]; if (d) { e.preventDefault(); audio.ensure(); st.w = clamp(st.w + d * 0.7, -4, 4); turned += 0.7; } else if (e.key === ' ') { e.preventDefault(); shake(); } });
function shake() { audio.ensure(); haptic(20); turned = 9; calm = -0.75; wave(...fold(0, 0), 1); if (audio.ctx) audio.noise({ dur: 0.18, freq: 900, slideTo: 300, q: 0.8, gain: 0.12 }); for (const p of P) { p.vx += (Math.random() - 0.5) * 3.4; p.vy += Math.random() * 3; p.w += (Math.random() - 0.5) * 12; } for (const t of threads) for (const q of t.p) { q.oy -= Math.random() * 0.012; } }
function radios(box, names, cur, pick, html) { names.forEach((n, i) => { const b = document.createElement('button'); b.type = 'button'; b.setAttribute('role', 'radio'); if (html) b.innerHTML = html(n, i); else b.textContent = n; b.setAttribute('aria-label', html ? `색실 ${i + 1}` : n); b.onclick = () => { audio.ensure(); pick(n, i); sync(); }; b.onkeydown = (e) => { const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (d) { e.preventDefault(); const t = box.children[(i + d + names.length) % names.length]; t.focus(); t.click(); } }; box.append(b); }); const sync = () => [...box.children].forEach((b, i) => { const on = cur(names[i], i); b.setAttribute('aria-checked', String(on)); b.tabIndex = on ? 0 : -1; }); sync(); return sync; }
const cols = () => { $('#cols').replaceChildren(); radios($('#cols'), PAL[st.pal].c.slice(0, 6), (_, i) => i === st.col, (_, i) => { st.col = i; }, (c) => `<i style="--c:${c}"></i>`); };
radios($('#pal'), Object.keys(PAL), (n) => n === st.pal, (n) => { st.pal = n; fill(); shake(); cols(); save(); say(`${n}. 색유리를 새로 채웠어요.`); });
radios($('#mir'), Object.keys(MIR), (n) => MIR[n] === st.n, (n) => { st.n = MIR[n]; save(); wave(...fold(0, 0), 1.2); if (audio.ctx) [0, 2, 4].forEach((k, i) => glass(audio.ctx, audio.master, audio.wet, audio.now + i * 0.06, tune(k + 6), 0.09, 0.22)); say(st.n ? `거울 두 장을 ${180 / st.n}도로 세웠어요.` : '거울 세 장을 세모로 세워 무늬가 사방으로 되풀이돼요.'); });
$('#b-draw').onclick = () => { st.draw = !st.draw; document.body.classList.toggle('is-draw', st.draw); $('#b-draw').setAttribute('aria-pressed', String(st.draw)); $('#b-draw').textContent = st.draw ? '그리기 끝내기' : '색실 그려 넣기'; say(st.draw ? '무늬 위에 선을 그어 보세요. 손을 떼면 색실이 돼요.' : '통을 잡고 둥글게 돌려 보세요.'); relayout(); };
$('#b-shake').onclick = shake; const autoUI = () => $('#b-auto').setAttribute('aria-pressed', String(st.auto)); $('#b-auto').onclick = () => { st.auto = !st.auto; if (!st.auto) st.w = 0; autoUI(); }; autoUI();
$('#b-pull').onclick = () => { threads = []; $('#b-pull').hidden = true; say('색실을 모두 뺐어요.'); };
$('#b-save').onclick = async () => { say('그림을 만들고 있어요.'); const ok = await savePNG(R.shot(2048), 'kaleidoscope'); say(ok ? '2048 × 2048 그림으로 저장했어요.' : '이 브라우저에서는 저장하지 못했어요.'); };
audio.bindMute($('#b-mute')); cols(); fill();

/* ---------- 돌리기 ---------- */
function tick(dt) {
  if (grab && !grab.draw) { const d = clamp(grab.due || 0, -5 * dt, 5 * dt); grab.due = (grab.due || 0) * 0.999 - d; st.w = d / dt; } else { const goal = st.auto && !st.draw && !reduced() ? 0.16 : 0; st.w += (goal - st.w) * (1 - Math.exp(-dt * (st.draw ? 6 : 0.9))); }
  if (live) return; // 긋는 동안은 통을 멈춘다
  st.ang += st.w * dt; view.rot = st.ang * 0.22; step(dt); ratchet(!!grab);
  for (const w of waves) w[2] += dt; bloomT += dt; if (turned > 1.5) { if (Math.abs(st.w) < 0.75) calm += dt; else calm = Math.min(calm, 0); if (calm > 0.16) { calm = 0; bloom(clamp(0.75 + turned / 16, 0.8, 1)); } } const want = Math.max(0.16 + clamp(Math.abs(st.w) / 5) * 0.3, bloomT < 3.2 ? Math.min(1, bloomT * 5) * Math.exp(-Math.max(0, bloomT - 0.55) * 1.15) : 0); glow += (want - glow) * (1 - Math.exp(-dt * 9));
}
{ const w = st.w; st.w = 0.5; for (let i = 0; i < 260; i++) { st.ang += 0.5 / 120; step(1 / 120); } st.w = w; view.rot = st.ang * 0.22; notch = Math.floor(st.ang / (TAU / 30)); }
let aria = 0; loop({ hz: 120, step: tick, render: () => { R.screen(); if (++aria % 40 === 0) cv.setAttribute('aria-valuenow', Math.round(((st.ang * 360 / TAU) % 360 + 360) % 360)); } }).start(); document.fonts?.ready.then(relayout);
window.__lab = { st, view, fold, glass, shot: (n) => R.shot(n), gl: !!S, get P() { return P; }, get threads() { return threads; }, get clinks() { return clinks; }, waves, bloom, get blooms() { return blooms; }, get glow() { return glow; } };
