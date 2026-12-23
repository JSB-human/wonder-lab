import { $, clamp, lerp, damp, fitCanvas, pointIn, audio, loop, haptic, reduced, shader } from '../lib/kit.js';
import { Sim, preview, MYR, LY, KMS } from './sim.js';

const small = Math.min(innerWidth, innerHeight) < 600, sim = new Sim(small ? 18000 : 30000, small ? 11000 : 18000);
const cv = $('#gl'), gl = shader(cv), oc = $('#ov'), g = oc.getContext('2d'); let W = 1, H = 1, T = null, P = null;
const set = { m: 0.5, d1: -1, d2: -1, mode: 'throw', pos: false, play: true }; const cam = { yaw: 0, pitch: 0.5, ty: 0, tp: 0.5, z: 3.2, tz: 3.2, c: [0, 0, 0], user: false };
/* ---------- 건판 ---------- */
const TONE = `uniform sampler2D uTex,uB;uniform vec2 uRes;uniform float uPos,uT,uDpr;
float h(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
void main(){vec2 px=gl_FragCoord.xy/uDpr;vec4 s=texture(uTex,uv)+texture(uB,uv)*.35;float L=s.r,b=s.g/max(s.r,.001);vec2 q=uv-.5;float vg=dot(q,q);
// 음화: 빛이 닿은 곳이 은 알갱이로 검어진다
float gr=h(px*1.37+3.)*.55+h(floor(px*.71)+9.)*.45;float d=1.-exp(-L*1.35);d=clamp(d+(gr-.5)*(.10+.55*d*(1.-d)),0.,1.);
float st=n(px*.006)*.6+n(px*.021)*.4;vec3 pap=vec3(.925,.892,.812)-vec3(.05,.06,.075)*st-vg*vec3(.17,.19,.22);pap-=smoothstep(.986,.997,n(px*vec2(.9,.02)+7.))*.05;pap+=(gr-.5)*.035;vec3 ink=vec3(.085,.088,.135);vec3 neg=mix(pap,ink,d*.97);
// 양화: 늙은 별은 노랗게, 나선팔의 젊은 별은 푸르게
float a=asinh(L*2.2)/2.5;vec3 c=mix(vec3(1.,.72,.44),vec3(.56,.74,1.),clamp(b,0.,1.));vec3 po=vec3(.026,.026,.042)*(1.-vg)+c*a*.86+vec3(1.,.95,.86)*pow(a,2.6)*.42;po+=(gr-.5)*.022;o=vec4(mix(neg,po,uPos),1);}`;
const BLUR = 'uniform sampler2D uTex;uniform vec2 uD;void main(){vec4 c=vec4(0);float w=0.;for(int i=-5;i<=5;i++){float k=exp(-float(i*i)/9.);c+=k*min(texture(uTex,uv+uD*float(i)),vec4(5.));w+=k;}o=c/w;}';
let pr = null, buf = null, kb = null, fb = null, vao = null, fvao = null, FN = 420, posK = 0;
function init() {
  const G = gl.gl; P = { t: gl.program(TONE), b: gl.program(BLUR) };
  const sh = (t, s) => { const o = G.createShader(t); G.shaderSource(o, s); G.compileShader(o); if (!G.getShaderParameter(o, G.COMPILE_STATUS)) throw new Error(G.getShaderInfoLog(o)); return o; };
  pr = G.createProgram(); G.attachShader(pr, sh(G.VERTEX_SHADER, `#version 300 es
layout(location=0) in vec3 p;layout(location=1) in float k;uniform vec3 uR,uU,uC;uniform vec2 uS;uniform float uSz,uL,uField;out vec3 c;flat out float big;void main(){big=0.;if(uField>.5){gl_Position=vec4(p.xy,0,1);big=k;gl_PointSize=k*uSz;c=vec3(k>7.?2.6:.35+k*.32,p.z,0);return;}vec3 q=p-uC;gl_Position=vec4(dot(q,uR)*uS.x,dot(q,uU)*uS.y,0,1);gl_PointSize=uSz*(k>1.5?1.5:1.);c=vec3(uL*(k<.5?1.15:k>1.5?.95:.8),k>1.5?1.:k>.5?.42:0.,0);}`));
  G.attachShader(pr, sh(G.FRAGMENT_SHADER, `#version 300 es
precision highp float;in vec3 c;flat in float big;out vec4 o;void main(){vec2 q=gl_PointCoord*2.-1.;float r=length(q),a=big>7.?smoothstep(.34,.24,r)+.16*exp(-r*2.6)*step(r,1.)+.5*(exp(-abs(q.x)*38.)+exp(-abs(q.y)*38.))*max(0.,1.-r)*max(0.,1.-r):exp(-r*r*3.2)*step(r,1.);o=vec4(c.r*a,c.r*c.g*a,0,1);}`)); G.linkProgram(pr); if (!G.getProgramParameter(pr, G.LINK_STATUS)) throw new Error(G.getProgramInfoLog(pr));
  vao = G.createVertexArray(); G.bindVertexArray(vao); buf = G.createBuffer(); G.bindBuffer(G.ARRAY_BUFFER, buf); G.bufferData(G.ARRAY_BUFFER, sim.p.byteLength, G.DYNAMIC_DRAW); G.enableVertexAttribArray(0); G.vertexAttribPointer(0, 3, G.FLOAT, false, 0, 0); kb = G.createBuffer(); G.bindBuffer(G.ARRAY_BUFFER, kb); G.bufferData(G.ARRAY_BUFFER, sim.kind.length, G.DYNAMIC_DRAW); G.enableVertexAttribArray(1); G.vertexAttribPointer(1, 1, G.UNSIGNED_BYTE, false, 0, 0);
  const f = new Float32Array(FN * 4); let s = 77; const r = () => (s = (s * 16807) % 2147483647) / 2147483647; for (let i = 0; i < FN; i++) { f[i * 4] = r() * 2 - 1; f[i * 4 + 1] = r() * 2 - 1; f[i * 4 + 2] = r(); if (i < 5) [f[i * 4], f[i * 4 + 1]] = [[0.34, 0.62], [-0.8, -0.34], [0.72, -0.3], [-0.42, 0.36], [0.08, -0.52]][i]; f[i * 4 + 3] = i < 5 ? 24 + r() * 22 : 1.4 + r() ** 5 * 4.6; }
  fvao = G.createVertexArray(); G.bindVertexArray(fvao); fb = G.createBuffer(); G.bindBuffer(G.ARRAY_BUFFER, fb); G.bufferData(G.ARRAY_BUFFER, f, G.STATIC_DRAW); G.enableVertexAttribArray(0); G.vertexAttribPointer(0, 3, G.FLOAT, false, 16, 0); G.enableVertexAttribArray(1); G.vertexAttribPointer(1, 1, G.FLOAT, false, 16, 12); G.bindVertexArray(null);
}
const view = fitCanvas(cv, { maxDpr: 2, onResize: (w, h) => { W = w; H = h; if (!gl) return; if (!P) init(); const G = gl.gl; if (T) for (const t of Object.values(T)) { G.deleteTexture(t.tex); G.deleteFramebuffer(t.fb); } const o = { f: gl.float }; T = { s: gl.target(cv.width, cv.height, o), a: gl.target(cv.width >> 1, cv.height >> 1, o), b: gl.target(cv.width >> 1, cv.height >> 1, o) }; } }), oview = fitCanvas(oc, { ctx: g });
const axes = () => { const { yaw: a, pitch: b } = cam, ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b); return [[ca, sa, 0], [-sa * cb, ca * cb, sb]]; }; // 화면 오른쪽, 위쪽
// 세로 화면은 폭에, 가로 화면은 높이에 맞춘다. 조작부를 피해 가운데를 조금 옮긴다.
const px = () => Math.min(H * 0.9, ((W >= 600 && W <= 1000 && H <= 500) ? W - 320 : W) * 1.12) / 2 / cam.z, mid = () => ((W >= 600 && W <= 1000 && H <= 500) ? [(W - 320) / 2 + 10, H * 0.56] : W < 721 ? [W / 2, H * 0.4] : [W * 0.47, H * 0.5]);
const toScr = (p) => { const [r, u] = axes(), s = px(), [x, y] = mid(), q = p.map((v, i) => v - cam.c[i]); return [x + (q[0] * r[0] + q[1] * r[1] + q[2] * r[2]) * s, y - (q[0] * u[0] + q[1] * u[1] + q[2] * u[2]) * s]; };
const toWorld = (x, y) => { const [r, u] = axes(), s = px(), [mx, my] = mid(), a = (x - mx) / s, b = (my - y) / s; return r.map((v, i) => v * a + u[i] * b); };
function drawGL() {
  if (!gl) return; const G = gl.gl, [r, u] = axes(), s = px(), [mx, my] = mid(), d = view.dpr, S = [s * 2 / W, s * 2 / H], ox = (mx / W * 2 - 1) / S[0], oy = (1 - my / H * 2) / S[1], C = cam.c.map((v, i) => v - r[i] * ox - u[i] * oy);
  G.bindFramebuffer(G.FRAMEBUFFER, T.s.fb); G.viewport(0, 0, T.s.w, T.s.h); G.clearColor(0, 0, 0, 1); G.clear(G.COLOR_BUFFER_BIT); G.enable(G.BLEND); G.blendFunc(G.ONE, G.ONE); G.useProgram(pr); const L = (n, f, ...a) => G[f](G.getUniformLocation(pr, n), ...a);
  L('uR', 'uniform3fv', r); L('uU', 'uniform3fv', u); L('uC', 'uniform3fv', C); L('uS', 'uniform2fv', S); L('uField', 'uniform1f', 1); L('uSz', 'uniform1f', d); G.bindVertexArray(fvao); G.drawArrays(G.POINTS, 0, FN);
  const n = sim.n, area = (s * d) ** 2, sz = clamp(2.35 * d * Math.sqrt(s / 110), 1.8, 5), k = clamp(area / n * 5.2 / (sz * sz), 0.05, 1.7); L('uField', 'uniform1f', 0); L('uSz', 'uniform1f', sz); L('uL', 'uniform1f', k * (small ? 0.85 : 1)); G.bindVertexArray(vao); G.bindBuffer(G.ARRAY_BUFFER, buf); G.bufferSubData(G.ARRAY_BUFFER, 0, sim.p, 0, n * 3); G.drawArrays(G.POINTS, 0, n); G.disable(G.BLEND);
  gl.draw(P.b, { uTex: T.s, uD: [1.6 / T.a.w, 0] }, T.b); gl.draw(P.b, { uTex: T.b, uD: [0, 1.6 / T.a.h] }, T.a); gl.draw(P.t, { uTex: T.s, uB: T.a, uRes: [W, H], uPos: posK, uT: 0, uDpr: d });
}
const kinds = () => { if (gl) { const G = gl.gl; G.bindBuffer(G.ARRAY_BUFFER, kb); G.bufferSubData(G.ARRAY_BUFFER, 0, sim.kind); } };

/* ---------- 찾을 모양 ---------- */
const GOAL = {
  tail: { n: '긴 꼬리', h: '은하가 도는 쪽과 같은 쪽으로 스쳐 가게 던지면 꼬리가 길어져요. 생쥐 은하(NGC 4676)가 이런 모양이에요.', done: (q) => q.tail >= 3 && sim.t > sim.tn + 1, ex: { pos: [-3.2, 1.9, 0], vel: [1.05, -0.05, 0], m: 1, d: -1, inc2: 0.3 } },
  bridge: { n: '별의 다리', h: '가벼운 은하를 적당히 떨어뜨려 스치게 하면 둘 사이에 다리가 놓여요. 부자 은하(M51)가 짝 은하와 이렇게 이어져 있어요.', done: (q) => q.bridge > 1 && q.near > 0.45, ex: { pos: [-3, 1.4, 0], vel: [1.1, 0, 0], m: 0.3, d: -1, inc2: 0.7 } },
  ring: { n: '고리', h: '원반 한가운데를 위에서 꿰뚫어야 해요. 돌려 보기로 원반을 옆으로 눕힌 뒤 가운데로 던져 보세요. 수레바퀴 은하가 그래요.', done: (q) => q.ring > 1 && q.near < 0.35 && sim.t > sim.tn + 0.3, ex: { pos: [0.02, 0, 3], vel: [0, 0, -0.62], m: 0.5, d: -1, inc2: 0.5, pitch: 0.95 } },
  merge: { n: '하나로', h: '너무 빠르면 도로 달아나요. 느리게, 거의 정면으로 던져 보세요. 더듬이 은하(NGC 4038, 4039)가 합쳐지는 중이에요.', done: (q) => q.merged > 1.2, ex: { pos: [-2.6, 0.9, 0], vel: [0.6, 0, 0], m: 0.8, d: -1, inc2: 0.8 } }
};
let found = new Set(), best = 0, own = false, throws = 0; try { const b = JSON.parse(localStorage.getItem('wonderlab:v1'))?.['galaxy-collide']?.best; if (Array.isArray(b?.shapes)) found = new Set(b.shapes.filter((k) => GOAL[k])); if (b?.tail > 0) best = b.tail; } catch { /* 새로 시작 */ }
const cards = {}; for (const [k, o] of Object.entries(GOAL)) { const b = document.createElement('button'); b.type = 'button'; b.className = 'card'; b.innerHTML = `<canvas aria-hidden="true"></canvas><span>${o.n}</span>`; b.setAttribute('aria-label', `${o.n}, 본보기 보기`); b.onclick = () => { audio.ensure(); example(k); }; $('#cards').append(b); const c = b.firstChild; c.width = 276; c.height = 156; cards[k] = { b, c }; }
const paintCards = () => { for (const k in cards) { cards[k].b.classList.toggle('is-on', found.has(k)); cards[k].b.setAttribute('aria-label', `${GOAL[k].n}, ${found.has(k) ? '직접 만들었음, ' : ''}본보기 보기`); } }; paintCards();
/** 카드 그림: 본보기를 미리 계산해 작은 점으로 찍는다 */
function sketch(k) {
  const o = GOAL[k].ex, s = new Sim(5200, 3200), c = cards[k].c, x = c.getContext('2d'); s.reset({ on: true, pos: o.pos, vel: o.vel, m: o.m, dir1: o.d, dir2: o.d, inc2: o.inc2 }); const T1 = { tail: 7.6, bridge: 4.8, ring: 5.1, merge: 9 }[k]; while (s.t < T1) s.step(0.02);
  const sc = { tail: 13, bridge: 24, ring: 34, merge: 17 }[k], q = k === 'ring' ? 0.85 : 0.95; x.fillStyle = '#ddd5c0'; x.fillRect(0, 0, 276, 156); x.fillStyle = 'rgba(20,21,34,.34)'; for (let i = 0; i < s.n; i++) { const X = s.p[i * 3], Y = s.p[i * 3 + 1] * q + s.p[i * 3 + 2] * Math.sqrt(1 - q * q); x.fillRect(138 + X * sc, 78 - Y * sc, 1.7, 1.7); }
}
let sk = Object.keys(GOAL);

/* ---------- 던지기 ---------- */
let aim = null, last = null, passed = false, tone = 0, meas = null, mt = 0, tailMax = 0;
function launch(pos, vel, o = {}) {
  sim.reset({ on: true, pos, vel, m: set.m, dir1: set.d1, dir2: set.d2, inc2: o.inc2 ?? 0.45 }); kinds(); passed = false; tailMax = 0; meas = null; last = { pos, vel }; aim = null; cam.user = false; cam.c = [...sim.M[0]]; play(true);
  audio.noise({ dur: 0.5, gain: 0.05, freq: 900, slideTo: 260, send: 0.4 }); haptic(10);
}
function example(k) { const o = GOAL[k].ex; own = false; set.m = o.m; set.d1 = set.d2 = o.d; paintCtl(); cam.ty = 0; cam.tp = o.pitch ?? 0.5; launch(o.pos, o.vel, o); msg(`본보기 · ${GOAL[k].h}`); }
function check(q) {
  if (!own) return; if (sim.t > sim.tn + 1 && q.tail < 14) tailMax = Math.max(tailMax, q.tail);
  for (const k in GOAL) if (!found.has(k) && GOAL[k].done(q)) { found.add(k); snap(k); paintCards(); haptic(25); [0, 5, 9, 12].forEach((n, i) => audio.tone({ freq: 330 * 2 ** (n / 12), at: audio.now + i * 0.13, dur: 1.1, gain: 0.05, type: 'triangle', send: 0.6 })); msg(found.size === 4 ? '네 가지 모양을 모두 직접 만들었어요. 이제 꼬리를 얼마나 길게 늘일 수 있는지 해 보세요.' : `${GOAL[k].n}, 직접 만들었어요. ${found.size}/4`); save(); }
  if (tailMax > best + 0.2 && tailMax >= 3) { best = Math.round(tailMax * 25) / 25; save(); }
}
const save = () => window.WonderLab?.record({ shapes: [...found], n: found.size, tail: best, ly: Math.round(best * LY) }, () => true);
function snap(k) { drawGL(); const x = cards[k].c.getContext('2d'), s = Math.min(W, H * 1.5) * 0.98 * view.dpr, [mx, my] = mid(), w = s, h = s * 156 / 276; x.drawImage(cv, mx * view.dpr - w / 2, my * view.dpr - h / 2, w, h, 0, 0, 276, 156); x.strokeStyle = '#b23a26'; x.lineWidth = 4; x.beginPath(); for (let i = 0; i <= 40; i++) { const a = -2 + i * 0.17; x.lineTo(138 + Math.cos(a) * (112 + i * 0.25), 78 + Math.sin(a) * (60 + i * 0.15)); } x.stroke(); }
const kms = (v) => Math.round(Math.hypot(...v) * KMS), man = (r) => { const v = r * LY; return v < 1 ? `${Math.round(v * 10)},000광년` : `${v < 10 ? +v.toFixed(1) : Math.round(v)}만 광년`; };
const years = (t) => { const m = t * MYR; return m < 100 ? `${Math.max(1, Math.round(m / 10)) * 1000}만 년` : `${+(m / 100).toFixed(1)}억 년`; };

/* ---------- 덧그림: 붉은 색연필과 잉크 ---------- */
function pen(t, x, y, c, s = 22, al = 'left') { g.font = `${s}px "Nanum Pen Script","Gowun Batang",cursive`; g.textAlign = al; g.lineWidth = 5; g.lineJoin = 'round'; g.strokeStyle = set.pos ? 'rgba(10,10,16,.75)' : 'rgba(230,223,205,.85)'; g.strokeText(t, x, y); g.fillStyle = c; g.fillText(t, x, y); }
function drawOv() {
  g.clearRect(0, 0, W, H); const red = set.pos ? '#ff9c7d' : '#a33121', ink = set.pos ? '#efe4cc' : '#23263a', s = px();
  // 축척: 5만 광년 단위
  const u = [0.5, 1, 2, 4, 8].find((v) => v * s > 58) || 8, small = W < 721 && !(W >= 600 && W <= 1000 && H <= 500), bx = small ? 18 : 32, by = small ? H - 298 : H - 96; g.strokeStyle = ink; g.lineWidth = 1.4; g.beginPath(); g.moveTo(bx, by - 5); g.lineTo(bx, by); g.lineTo(bx + u * s, by); g.lineTo(bx + u * s, by - 5); g.stroke(); pen(man(u), bx + 4, by + 21, ink, 21);
  if (sim.on && !aim) { const q = meas; pen(sim.t < sim.tn + 0.05 && sim.near > 0.01 && !passed ? '다가가는 중' : `가장 가까웠던 때에서 ${years(sim.t - sim.tn)} 뒤`, bx + 4, by - (W < 721 ? 12 : 34), ink, 21); if (q && tailMax >= 1.5 && W >= 721) pen(`꼬리 ${man(tailMax)}`, bx + 4, by - 58, red, 23);
    for (const [i, n] of [[0, '큰 은하'], [1, '작은 은하']]) { const [x, y] = toScr(sim.M[i]); if (q && q.sep * s < 40 && i) continue; if (small && (y > by - 24 || y - 62 < $('#msg').getBoundingClientRect().bottom)) continue; g.strokeStyle = red; g.lineWidth = 1.3; g.beginPath(); g.moveTo(x + 15, y - 15); g.lineTo(x + 34, y - 36); g.stroke(); pen(q && q.sep * s < 40 ? '두 중심' : n, x + 37, y - 38, red, 21); } }
  if (aim) {
    const [ax, ay] = toScr(aim.pos), v = aim.vel, tip = toScr(aim.pos.map((p, i) => p + v[i] * 1.25)), pv = aim.pv; g.setLineDash([5, 6]); g.strokeStyle = red; g.lineWidth = 1.7; g.beginPath(); for (const p of pv.pts) g.lineTo(...toScr(p)); g.stroke(); g.setLineDash([]);
    const R = Math.sqrt(set.m) * 0.9 * s; g.lineWidth = 1.6; g.strokeStyle = ink; for (const k of [1, 0.6, 0.25]) { g.beginPath(); g.ellipse(ax, ay, R * k, R * k * 0.8, 0, 0, 7); g.stroke(); }
    const L = Math.hypot(tip[0] - ax, tip[1] - ay); if (L > 6) { const a = Math.atan2(tip[1] - ay, tip[0] - ax); g.strokeStyle = g.fillStyle = red; g.lineWidth = 3; g.beginPath(); g.moveTo(ax, ay); g.lineTo(...tip); g.stroke(); g.beginPath(); g.moveTo(tip[0] + Math.cos(a) * 9, tip[1] + Math.sin(a) * 9); g.lineTo(tip[0] + Math.cos(a + 2.5) * 11, tip[1] + Math.sin(a + 2.5) * 11); g.lineTo(tip[0] + Math.cos(a - 2.5) * 11, tip[1] + Math.sin(a - 2.5) * 11); g.fill(); }
    const lx = clamp(ax, 90, W - (W < 721 ? 90 : 290)), up = ay > H * 0.3 ? -R - 34 : R + 34; pen(`초속 ${kms(v)}km`, lx, ay + up, red, 25, 'center'); pen(`가장 가까울 때 ${man(pv.near)}`, lx, ay + up + 23, ink, 21, 'center');
  }
  if (!aim && !sim.on || aim) { const pt = (a) => { const w = [Math.cos(a) * 1.28, Math.sin(a) * 1.28, 0]; return toScr(w.map((q, i) => q + sim.M[0][i])); }; g.strokeStyle = red; g.lineWidth = 1.6; g.beginPath(); for (let i = 0; i <= 14; i++) g.lineTo(...pt(-0.5 + set.d1 * i * 0.07)); g.stroke(); const a = pt(-0.5 + set.d1 * 0.98), b = pt(-0.5 + set.d1 * 0.84), h = Math.atan2(a[1] - b[1], a[0] - b[0]); g.beginPath(); for (const k of [2.55, 0, -2.55]) g.lineTo(a[0] + Math.cos(h + k) * (k ? 10 : 4), a[1] + Math.sin(h + k) * (k ? 10 : 4)); g.stroke(); pen('도는 쪽', a[0] + (set.d1 > 0 ? 12 : -4), a[1] + (set.d1 > 0 ? -4 : 26), red, 21); }
}

/* ---------- 입력 ---------- */
const ptr = new Map(); let pin = 0, scr = 0;
oc.addEventListener('pointerdown', (e) => {
  audio.ensure(); try { oc.setPointerCapture(e.pointerId); } catch { /* 끝난 포인터 */ } const p = pointIn(oc, e); ptr.set(e.pointerId, p); pin = 0; if (ptr.size > 1) { aim = null; return; }
  if (set.mode === 'throw') { if (cam.tz > 4.4) cam.tz = 4.4; cam.z = Math.min(cam.z, 4.4); cam.c = [0, 0, 0]; sim.reset({ m: set.m, dir1: set.d1 }); kinds(); const w = toWorld(p.x, p.y); aim = { pos: w, vel: [0, 0, 0], s: p, pv: preview(w, [0, 0, 0], set.m, 0.1) }; }
});
oc.addEventListener('pointermove', (e) => {
  const o = ptr.get(e.pointerId); if (!o) return; const p = pointIn(oc, e); ptr.set(e.pointerId, p); if (ptr.size === 2) { const [a, b] = [...ptr.values()], d = Math.hypot(a.x - b.x, a.y - b.y); if (pin) { cam.tz = clamp(cam.tz * pin / d, 1.2, 14); cam.user = true; } pin = d; return; }
  if (aim) { const a = toWorld(aim.s.x, aim.s.y), b = toWorld(p.x, p.y); let v = b.map((x, i) => (x - a[i]) * 0.8); const l = Math.hypot(...v); if (l > 2.6) v = v.map((x) => x * 2.6 / l); aim.vel = v; aim.pv = preview(aim.pos, v, set.m, 7); const now = performance.now(); if (now - scr > 70) { scr = now; audio.noise({ dur: 0.07, gain: 0.018, freq: 2600, q: 0.8 }); } }
  else if (set.mode === 'turn') { cam.ty -= (p.x - o.x) * 0.007; cam.tp = clamp(cam.tp + (p.y - o.y) * 0.007, -Math.PI, Math.PI); }
});
const up = (e) => { ptr.delete(e.pointerId); if (!aim || ptr.size) return; if (e.type === 'pointercancel') { aim = null; return; } own = true; throws++; if (Math.hypot(...aim.vel) < 0.06) msg('끄는 길이가 던지는 속도예요. 지금은 그냥 놓아서 천천히 떨어져요.'); else msg('별들은 두 은하의 중심에 끌려 움직여요.'); launch(aim.pos, aim.vel); }; oc.addEventListener('pointerup', up); oc.addEventListener('pointercancel', up);
oc.addEventListener('wheel', (e) => { e.preventDefault(); cam.user = true; cam.tz = clamp(cam.tz * Math.exp(e.deltaY * 0.001), 1.2, 14); }, { passive: false });
let kv = { p: [-3, 1.6], v: [0.9, 0] }; oc.addEventListener('keydown', (e) => {
  const m = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key]; if (m) { e.preventDefault(); if (set.mode === 'turn') { cam.ty += m[0] * 0.08; cam.tp += m[1] * 0.08; return; } if (sim.on) { sim.reset({ m: set.m, dir1: set.d1 }); kinds(); cam.c = [0, 0, 0]; cam.tz = 4; } const w = e.shiftKey ? kv.v : kv.p, k = e.shiftKey ? 0.05 : 0.15; w[0] += m[0] * k; w[1] += m[1] * k; const [r, u] = axes(), W3 = (a) => r.map((v, i) => v * a[0] + u[i] * a[1]); aim = { pos: W3(kv.p), vel: W3(kv.v), s: { x: 0, y: 0 } }; aim.pv = preview(aim.pos, aim.vel, set.m, 7); msg('화살표로 자리를, 시프트와 화살표로 속도를 정하고 엔터로 던져요.'); } else if (e.key === 'Enter' && aim) { audio.ensure(); own = true; launch(aim.pos, aim.vel); } });
function mode(m) { set.mode = m; $('#b-throw').setAttribute('aria-pressed', m === 'throw'); $('#b-turn').setAttribute('aria-pressed', m === 'turn'); oc.classList.toggle('is-turn', m === 'turn'); if (m === 'turn') msg('끌어서 방향을 돌리고, ' + (matchMedia('(pointer: coarse)').matches ? '두 손가락으로' : '휠로') + ' 당겨 보세요.'); else msg('빈 곳을 눌러 끌면 작은 은하가 그쪽으로 날아가요.'); }
$('#b-throw').onclick = () => mode('throw'); $('#b-turn').onclick = () => mode('turn');
function play(v) { set.play = v; $('#b-play').textContent = v ? '멈추기' : '이어 보기'; } $('#b-play').onclick = () => { audio.ensure(); play(!set.play); };
$('#b-pos').onclick = (e) => { set.pos = !set.pos; e.currentTarget.setAttribute('aria-pressed', set.pos); document.body.classList.toggle('is-pos', set.pos); };
function paintCtl() { $('#m').value = Math.round(set.m * 10); $('#mv').textContent = set.m === 1 ? '같음' : `${Math.round(set.m * 100)}%`; $('#b-d1').innerHTML = `큰 은하 <i>${set.d1 > 0 ? '왼쪽' : '오른쪽'}으로 돎</i>`; $('#b-d2').innerHTML = `작은 은하 <i>${set.d2 > 0 ? '왼쪽' : '오른쪽'}으로 돎</i>`; }
const again = () => { if (last && sim.on && own) { launch(last.pos, last.vel); msg('도는 방향을 바꿔 같은 길로 다시 던졌어요.'); } else if (!sim.on) { sim.reset({ m: set.m, dir1: set.d1 }); kinds(); } };
$('#b-d1').onclick = () => { audio.ensure(); set.d1 *= -1; paintCtl(); again(); }; $('#b-d2').onclick = () => { audio.ensure(); set.d2 *= -1; paintCtl(); again(); }; $('#m').oninput = (e) => { set.m = +e.target.value / 10; paintCtl(); };
audio.bindMute($('#b-mute')); function msg(t) { $('#msg').textContent = t; }

/* ---------- 흐름 ---------- */
let ms = 0;
function step(h) { if (!set.play || aim || !sim.on || sim.t > 40) return; sim.step(h * 1.15); if (!passed && sim.t > sim.tn + 0.02 && sim.near < 2.5) { passed = true; audio.tone({ freq: 70, slideTo: 42, dur: 2.2, gain: 0.16, send: 0.5 }); haptic(18); } }
function render(_, dt) {
  const k = reduced() ? 40 : 6; cam.yaw = damp(cam.yaw, cam.ty, 10, dt); cam.pitch = damp(cam.pitch, cam.tp, 10, dt); if (sim.on && !aim) cam.c = cam.c.map((v) => damp(v, 0, 0.8, dt)); mt += dt; if (mt > 0.25 && sim.on && !aim) { mt = 0; meas = sim.measure(); if (sim.t > sim.tn + 1 && meas.tail < 14) tailMax = Math.max(tailMax, meas.tail); if (!cam.user) cam.tz = clamp(Math.max(2.1, Math.min(meas.sep, 7) * 0.62 + 0.75, Math.min(meas.tail, 9) * 0.5 + 0.8), 2.1, 5.4); check(meas); }
  cam.z = damp(cam.z, cam.tz, aim ? 0 : Math.min(k, 1.6), dt); posK = damp(posK, set.pos ? 1 : 0, 7, dt); drawGL(); drawOv(); if (sk.length && dt < 0.05) sketch(sk.shift()); ms = lerp(ms, dt * 1000, 0.05);
}
// 첫 화면: 본보기 하나를 꼬리가 펼쳐진 때까지 미리 돌려 둔다
{ const o = GOAL.tail.ex; sim.reset({ on: true, pos: o.pos, vel: o.vel, m: o.m, dir1: -1, dir2: -1, inc2: 0.6 }); while (sim.t < 5.6) sim.step(0.02); passed = true; meas = sim.measure(); tailMax = meas.tail; cam.z = cam.tz = 2.75; kinds(); }
paintCtl(); msg('빈 곳을 눌러 끌면 작은 은하가 그쪽으로 날아가요. 별은 중심 둘의 중력만 받는다고 단순하게 계산했어요.'); if (!gl) msg('이 브라우저에서는 별을 그릴 수 없어요.');
loop({ hz: 60, step, render }).start();
window.__lab = { sim, set, cam, GOAL, toScr, get state() { return { t: sim.t, on: sim.on, own, found: [...found], best, meas, tailMax, ms, near: sim.near, n: sim.n, aim: !!aim, last }; }, skip(t) { while (sim.t < t) { sim.step(0.015); if (Math.floor(sim.t * 8) !== Math.floor((sim.t - 0.015) * 8)) { meas = sim.measure(); check(meas); } } } };
