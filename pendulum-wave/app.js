import * as THREE from '../lib/three.js';
import { $, clamp, lerp, damp, rng, reduced, fitCanvas, pointIn, audio, loop, haptic } from '../lib/kit.js';

/* ---------- 식: 되맞춤 시간 T 동안 n번째 진자가 (N0+n)번 흔들리게 하려면 길이는 L = g·(T / 2π(N0+n))² ---------- */
const N = 15, G = 980.7, MOON = 162.5, GAP = 3.3, BAR = 40, SPANS = [30, 60, 90];
let T = 60, N0 = 51, moon = false, t = 0, amp = 0.42, play = true, pull = NaN, time = 0;
/* 울린 구슬은 잠깐 빛나고(hot), 톡 친 구슬은 잠깐 따로 까딱인다(kick). 갈래가 갈리는 순간에는 방이 어두워지고 빛의 줄이 이어진다(glow) */
const hot = new Float32Array(N), kick = Array.from({ length: N }, () => ({ t: 9, a: 0 })), later = []; let glow = 0, moment = null, flash = 0, was = null;
export const lengths = (T, N0) => Array.from({ length: N }, (_, n) => G * (T / (2 * Math.PI * (N0 + n))) ** 2);
const pick0 = (T) => Math.round(T / 1.176); // 가장 긴 줄이 34cm 안팎이 되게
let len = lengths(T, N0), show = [...len];
const slowdown = () => Math.sqrt(G / MOON); // 같은 길이를 달에 가져가면 시간만 늘어난다
const period = () => T * (moon ? slowdown() : 1);
const DAMP = 0.0042;
const free = (n, s = t) => amp * Math.exp(-DAMP * s) * Math.cos(2 * Math.PI * (N0 + n) * s / T), theta = (n, s = t) => (pull === pull ? pull : free(n, s)); let grip = 1; // 잡는 순간 흩어진 구슬이 스르르 한 줄로 모인다

/* ---------- 장면 ---------- */
const cv = $('#gl'); let R3 = null; try { R3 = new THREE.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: 'high-performance' }); } catch { $('#say').textContent = '이 브라우저에서는 3D 화면을 띄울 수 없어요.'; }
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(32, 1, 5, 600), balls = [], strings = [];
const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
function wood(a, b, seed, rings = 9, wv = 1) { const S = 512, [c, x] = mk(S, S), im = x.createImageData(S, S), d = im.data, r = rng(seed); for (let j = 0, k = 0; j < S; j++) for (let i = 0; i < S; i++, k += 4) { const u = i / S * 6.283, v = j / S * 6.283, w = Math.sin(u + Math.sin(v)) * 0.55 * wv + Math.sin(u * 2 + v) * 0.2 * wv, q = j / S * rings + w * 0.7, f = 0.5 - 0.5 * Math.cos(q * 6.283), g = clamp(f ** 3 * 0.6 + (0.5 + 0.5 * Math.sin(j / S * 6.283 * 60 + Math.sin(u * 2) * 2)) * 0.13 + (r() - 0.5) * 0.12 + (r() < 0.004 ? 0.4 : 0)); for (let z = 0; z < 3; z++) d[k + z] = lerp(a[z], b[z], g); d[k + 3] = 255; } x.putImageData(im, 0, 0); const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; tx.wrapS = tx.wrapT = THREE.RepeatWrapping; tx.anisotropy = 8; return tx; }
const COL = Array.from({ length: N }, (_, i) => { const st = [[0, '#b5432c'], [0.22, '#d98236'], [0.42, '#e0b84c'], [0.6, '#7f9f6a'], [0.8, '#2f7f83'], [1, '#2c4470']], f = i / (N - 1); let k = 0; while (f > st[k + 1][0]) k++; return new THREE.Color(st[k][1]).lerp(new THREE.Color(st[k + 1][1]), (f - st[k][0]) / (st[k + 1][0] - st[k][0])); });
const LIT = Array.from({ length: N }, (_, n) => new THREE.Color().setHSL([0.0, 0.035, 0.07, 0.105, 0.14, 0.2, 0.3, 0.4, 0.46, 0.5, 0.54, 0.58, 0.63, 0.7, 0.78][n], 1, 0.5));
const px = (n) => (n - (N - 1) / 2) * GAP; const ends = []; let plank, sun, sky, halo, pool, ribbon;
function build() {
  R3.shadowMap.enabled = true; R3.shadowMap.type = THREE.PCFShadowMap; R3.toneMapping = THREE.ACESFilmicToneMapping; R3.toneMappingExposure = 1.02;
  scene.background = new THREE.Color('#e9e3d8'); scene.fog = new THREE.Fog('#e9e3d8', 230, 560); scene.fog.color = scene.background;
  const pm = new THREE.PMREMGenerator(R3); scene.environment = pm.fromScene(new THREE.RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.42;
  sun = new THREE.DirectionalLight('#fff0d8', 3.4); sun.position.set(-46, 118, 30); sun.target.position.set(0, 0, 0); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -62, right: 62, top: 62, bottom: -62, near: 10, far: 260 }); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.05; sun.shadow.radius = 3; scene.add(sun, sun.target); sky = new THREE.HemisphereLight('#dfe9f5', '#c9a877', 0.55); scene.add(sky);
  const beech = wood([226, 188, 138], [176, 128, 80], 3), table = wood([236, 226, 206], [222, 206, 178], 8, 6, 0.35), std = (o) => new THREE.MeshStandardMaterial({ roughness: 0.62, ...o });
  const box = (w, h, d, x, y, z, m, r = 0.35) => { const o = new THREE.Mesh(new THREE.RoundedBoxGeometry(w, h, d, 3, r), m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; scene.add(o); return o; };
  table.repeat.set(1.4, 2.2); const tb = new THREE.Mesh(new THREE.PlaneGeometry(700, 700), std({ map: table, roughness: 0.75 })); table.repeat.set(5, 9); tb.rotation.x = -Math.PI / 2; tb.receiveShadow = true; scene.add(tb);
  // 그림자를 받는 모눈종이
  const [pc, x] = mk(1024, 1024); x.fillStyle = '#fbf8f0'; x.fillRect(0, 0, 1024, 1024); for (let i = 0; i <= 40; i++) { x.strokeStyle = i % 5 ? 'rgba(72,128,132,.16)' : 'rgba(72,128,132,.42)'; x.lineWidth = i % 5 ? 1 : 2; const p = 32 + i * 24; x.beginPath(); x.moveTo(p, 32); x.lineTo(p, 992); x.moveTo(32, p); x.lineTo(992, p); x.stroke(); }
  const pt = new THREE.CanvasTexture(pc); pt.colorSpace = THREE.SRGBColorSpace; pt.anisotropy = 8; const paper = new THREE.Mesh(new THREE.PlaneGeometry(56, 40), std({ map: pt, roughness: 0.95 })); paper.rotation.x = -Math.PI / 2; paper.position.set(6, 0.06, -3); paper.receiveShadow = true; scene.add(paper);
  // 나무 틀: 두 가로대에서 줄이 V자로 내려와 앞뒤로만 흔들린다
  const fw = px(N - 1) + 5, m = std({ map: beech, roughness: 0.55 }), m2 = std({ map: beech.clone(), roughness: 0.55 }); m2.map.repeat.set(1, 0.25); m.map.repeat.set(0.25, 1.4);
  const FOOT = 28, leg = Math.hypot(BAR + 1.6, FOOT), tilt = Math.atan2(FOOT, BAR + 1.6); // A자 다리라 줄 끝에서 봐도 구슬이 가려지지 않는다
  for (const s of [-1, 1]) { const a = m.clone(), c = m2.clone(); a.transparent = c.transparent = true; for (const z of [-1, 1]) { const b = box(2.4, leg + 1.4, 2.4, s * fw, (BAR + 1.6) / 2, z * FOOT / 2, a); b.rotation.x = -z * tilt; } box(1.8, 1.8, FOOT * 0.34, s * fw, BAR * 0.86, 0, c, 0.4); box(3.4, 3.4, 3.6, s * fw, BAR + 1.6, 0, c, 0.7); ends.push({ s, m: [a, c], k: 1 }); } // 줄 끝에서 볼 때는 앞쪽 다리가 비쳐 보여 구슬이 가려지지 않는다
  box(fw * 2 + 6, 2.4, 1.7, 0, BAR + 1.6, 0, m2, 0.5);
  const peg = new THREE.MeshStandardMaterial({ color: '#c39a52', metalness: 0.9, roughness: 0.3 }), sg = new THREE.CylinderGeometry(0.045, 0.045, 1, 6), sm = std({ color: '#5a5145', roughness: 0.9 }), bg = new THREE.SphereGeometry(1.58, 40, 28);
  for (let n = 0; n < N; n++) {
    const b = new THREE.Mesh(bg, new THREE.MeshPhysicalMaterial({ color: COL[n], roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.12, emissive: LIT[n], emissiveIntensity: 0 })); b.castShadow = true; b.receiveShadow = true; scene.add(b); balls.push(b);
    const k = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.5, 16), peg); k.position.set(px(n), BAR + 0.15, 0); scene.add(k); const s2 = [-1, 1].map((s) => { const o = new THREE.Mesh(sg, sm); o.castShadow = true; o.userData.s = s; scene.add(o); return o; }); strings.push(s2);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.3, 0.5, 12), peg); cap.position.y = 1.68; b.add(cap);
  }
  plank = box(fw * 2 - 4, 3.4, 0.9, 0, 8, 0, m2, 0.3); plank.visible = false;
  // 창살 그림자
  const wm = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }); const cast = (w, h, d, X, Y, Z) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wm); o.position.set(X, Y, Z); o.castShadow = true; scene.add(o); }; cast(120, 1, 3.2, -30, 78, -26); cast(120, 1, 3.2, -30, 78, 48); cast(3.2, 1, 120, -62, 78, 20); cast(3.2, 1, 120, 12, 78, 20);
  window.addEventListener('blur', () => { drag = null; });
  // 구슬 둘레의 빛무리, 책상에 번지는 빛, 갈래를 잇는 빛의 줄
  const add = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }, hg = new THREE.BufferGeometry(); hg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3)); hg.setAttribute('c', new THREE.BufferAttribute(new Float32Array(N * 3), 3)); hg.setAttribute('s', new THREE.BufferAttribute(new Float32Array(N), 1));
  halo = new THREE.Points(hg, new THREE.ShaderMaterial({ ...add, uniforms: { px: { value: 1 } }, vertexShader: 'attribute vec3 c;attribute float s;varying vec3 v;uniform float px;void main(){v=c;vec4 p=modelViewMatrix*vec4(position,1.);gl_PointSize=s*px/-p.z;gl_Position=projectionMatrix*p;gl_Position.z-=.0006*gl_Position.w;}', fragmentShader: 'varying vec3 v;void main(){float d=length(gl_PointCoord-.5)*2.;float a=max(0.,1.-d);gl_FragColor=vec4(v*(a*a*a*1.1+a*.12),1.);}' })); halo.frustumCulled = false; scene.add(halo);
  const [qc, q] = mk(128, 128), rg = q.createRadialGradient(64, 64, 0, 64, 64, 64); rg.addColorStop(0, 'rgba(255,255,255,1)'); rg.addColorStop(0.35, 'rgba(255,255,255,.36)'); rg.addColorStop(1, 'rgba(255,255,255,0)'); q.fillStyle = rg; q.fillRect(0, 0, 128, 128);
  pool = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ ...add, map: new THREE.CanvasTexture(qc) }), N + 1); pool.setColorAt(0, new THREE.Color(0)); pool.frustumCulled = false; scene.add(pool);
  const rb = new THREE.BufferGeometry(); for (const [k, d] of [['position', 3], ['c', 3], ['e', 1]]) rb.setAttribute(k, new THREE.BufferAttribute(new Float32Array(RV * d), d).setUsage(THREE.DynamicDrawUsage)); rb.setIndex(new THREE.BufferAttribute(new Uint16Array(RV * 3), 1).setUsage(THREE.DynamicDrawUsage));
  ribbon = new THREE.Mesh(rb, new THREE.ShaderMaterial({ ...add, side: THREE.DoubleSide, vertexShader: 'attribute vec3 c;attribute float e;varying vec3 v;varying float w;void main(){v=c;w=e;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec3 v;varying float w;void main(){float a=1.-abs(w);gl_FragColor=vec4(v*(a*a*.75+smoothstep(.62,1.,a)*1.5),1.);}' })); ribbon.frustumCulled = false; scene.add(ribbon);
}
/* ---------- 빛 ---------- */
const RV = 1800, pt = (n, s, o) => { const a = theta(n, s), L = show[n]; return o.set(px(n), BAR - L * Math.cos(a), L * Math.sin(a)); };
const DAY = { bg: new THREE.Color('#e9e3d8'), sun: 3.4, sky: 0.55, env: 0.42 }, DARK = { bg: new THREE.Color('#0a1020'), sun: 0.03, sky: 0.045, env: 0.022 }, mixC = new THREE.Color(), mo = new THREE.Object3D(), tan = new THREE.Vector3(), eye = new THREE.Vector3(), side = new THREE.Vector3();
/** 점들을 따라 카메라를 보는 빛 띠를 그린다. col(u)는 색, w는 반너비 */
let rv = 0, ri = 0; function strip(P, n, col, w) {
  const g = ribbon.geometry.attributes, p = g.position.array, c = g.c.array, e = g.e.array, ix = ribbon.geometry.index.array; if (rv + n * 2 > RV) return;
  for (let i = 0; i < n; i++) { const a = P[Math.max(0, i - 1)], b = P[Math.min(n - 1, i + 1)], q = P[i]; tan.subVectors(b, a); eye.subVectors(cam.position, q); side.crossVectors(tan, eye).normalize(); const k = col(i / (n - 1)); for (const s of [-1, 1]) { const o = rv * 3; p[o] = q.x + side.x * w * s; p[o + 1] = q.y + side.y * w * s; p[o + 2] = q.z + side.z * w * s; c[o] = k.r; c[o + 1] = k.g; c[o + 2] = k.b; e[rv++] = s; } if (i) { const v = rv - 4; ix[ri++] = v; ix[ri++] = v + 1; ix[ri++] = v + 2; ix[ri++] = v + 1; ix[ri++] = v + 3; ix[ri++] = v + 2; } }
}
const PP = Array.from({ length: 64 }, () => new THREE.Vector3()), CC = new THREE.Color(), KP = Array.from({ length: N }, () => new THREE.Vector3()), curve = new THREE.CatmullRomCurve3(KP.slice(), false, 'centripetal');
const LINK = ['#ffd36b', '#6fe0d2', '#ff8f7a', '#a9b4ff'].map((c) => new THREE.Color(c));
/** 지금 가까운 갈래: { q, d } d는 그 순간까지 남은 비율(-1~1) */
function near4() { const u = t / T, wide = 0.036; let best = null; for (const q of [1, 2, 3, 4]) for (let p = 1; p <= q; p++) { if (gcd(p, q) > 1) continue; for (const c of p === q ? [1, 0] : [p / q]) { const d = (u - c) / wide; if (Math.abs(d) < 1 && (!best || Math.abs(d) < Math.abs(best.d))) best = { q, d, c }; } } return best; }
function light(dt) {
  for (const e of ends) { const on = Math.sin(yaw) * e.s > 0.93 ? 0.13 : 1; e.k = damp(e.k, on, 7, dt); const k = e.k > 0.98 ? 1 : e.k; for (const m of e.m) { m.opacity = k; m.depthWrite = k > 0.5; } }
  const m = near4(), open = !game.on || (game.wait && game.last < 0.6), want = m && open && pull !== pull && !(m.c === 0 && t < 0.1) ? clamp((1 - Math.abs(m.d)) * 1.9) : 0; if (want > 0) moment = m.q; glow = damp(glow, want, want > glow ? 1.6 : 0.9, dt); flash = Math.max(0, flash - dt * 0.8); const g = clamp(glow * 1.06);
  const k = g * g * (3 - 2 * g); scene.background.lerpColors(DAY.bg, DARK.bg, k); sun.intensity = lerp(DAY.sun, DARK.sun, k); sky.intensity = lerp(DAY.sky, DARK.sky, k); scene.environmentIntensity = lerp(DAY.env, DARK.env, k); document.body.classList.toggle('is-dim', k > 0.5);
  const hp = halo.geometry.attributes, spin = 0.86 + 0.14 * Math.sin(time * 5); halo.material.uniforms.px.value = H * R3.getPixelRatio() / Math.tan(16 * Math.PI / 180) / 2;
  for (let n = 0; n < N; n++) { hot[n] = Math.max(0, hot[n] - dt * 2.4); const h = hot[n] * hot[n], b = balls[n]; b.material.emissiveIntensity = h * 0.6 + k * 0.5 + flash * 0.4; hp.position.setXYZ(n, b.position.x, b.position.y, b.position.z); const s = h * lerp(0.6, 0.34, k) + k * 0.34 * spin + flash * 0.16; hp.c.setXYZ(n, LIT[n].r * s, LIT[n].g * s, LIT[n].b * s); hp.s.setX(n, 9 + h * 6 + k * 5); mo.position.set(b.position.x, 0.2, b.position.z); mo.scale.setScalar(13 + h * 6); mo.updateMatrix(); pool.setMatrixAt(n, mo.matrix); pool.setColorAt(n, CC.copy(LIT[n]).multiplyScalar(h * 0.1 * (1 - k) + k * (0.085 + h * 0.14))); }
  // 모두 모인 순간에는 책상 위로 둥근 빛이 번진다
  const f = flash > 0 ? 1 - flash : 0; mo.position.set(0, 0.25, 0); mo.scale.setScalar(40 + f * 170); mo.updateMatrix(); pool.setMatrixAt(N, mo.matrix); pool.setColorAt(N, CC.set('#ffdf9a').multiplyScalar(flash * flash * 0.34)); for (const a of [hp.position, hp.c, hp.s, pool.instanceMatrix, pool.instanceColor]) a.needsUpdate = true;
  rv = ri = 0; if (k > 0.02) {
    const q = moment || 1; for (let r = 0; r < q; r++) { const ids = []; for (let n = r; n < N; n += q) ids.push(n); curve.points = ids.map((n) => KP[n].copy(balls[n].position)); const M = 56; for (let i = 0; i < M; i++) curve.getPoint(i / (M - 1), PP[i]); const a = k * k * 0.55; strip(PP, M, () => CC.copy(LINK[q === 1 ? 0 : r]).multiplyScalar(a), 0.62); }
    for (let n = 0; n < N; n++) { const M = 14; for (let i = 0; i < M; i++) pt(n, t - (M - 1 - i) * 0.018, PP[i]); PP[M - 1].copy(balls[n].position); strip(PP, M, (u) => CC.copy(LIT[n]).multiplyScalar(u * u * k * 0.42), 0.85); }
  }
  ribbon.visible = ri > 0; ribbon.geometry.setDrawRange(0, ri); if (ri) for (const a of [...Object.values(ribbon.geometry.attributes), ribbon.geometry.index]) a.needsUpdate = true;
}

/* ---------- 카메라 ---------- */
const VIEWS = [{ name: '비스듬히', yaw: 0.78, pit: 0.42 }, { name: '줄 끝에서', yaw: 1.57, pit: 0.5 }, { name: '위에서', yaw: 1.5, pit: 1.35 }, { name: '앞에서', yaw: 0, pit: 0.12 }];
let vi = 0, yaw = 0.78, pit = 0.42, ty = 0.78, tp = 0.42, W = 1, H = 1, small = false, dist = 100;
const look = new THREE.Vector3();
function place(dt) { yaw = damp(yaw, ty, 5, dt); pit = damp(pit, tp, 5, dt); const a = W / H, f = Math.tan(16 * Math.PI / 180), wide = lerp(33, 20, Math.abs(Math.sin(yaw))) + (pit > 0.8 && Math.abs(Math.sin(yaw)) > 0.7 ? 4 : 0), low = W >= 600 && W <= 1000 && H <= 500, need = low ? 128 : small ? Math.max(92, 16 / f / a) : Math.max(114, wide / f / a * (a < 0.9 ? 1.36 : 1) + 6); dist = damp(dist, need, 5, dt); look.set(0, lerp(small ? 19 : 21, 13, pit / 1.4), 0); cam.position.set(Math.sin(yaw) * Math.cos(pit) * dist, look.y + Math.sin(pit) * dist, Math.cos(yaw) * Math.cos(pit) * dist); cam.lookAt(look); cam.setViewOffset(W, H, small ? 0 : W * 0.02, low ? H * 0.16 : H * 0.085, W, H); cam.updateMatrixWorld(); }
const V = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), A = new THREE.Vector3(), B = new THREE.Vector3();
function pose() {
  for (let n = 0; n < N; n++) { const K = kick[n], a = (pull === pull && grip < 1 ? lerp(free(n), pull, grip) : theta(n)) + (K.t < 3 ? K.a * Math.exp(-1.7 * K.t) * Math.sin(2 * Math.PI * (N0 + n) / T * K.t) : 0), L = show[n], x = px(n), y = BAR - L * Math.cos(a), z = L * Math.sin(a), b = balls[n]; b.position.set(x, y, z); b.rotation.x = -a; for (const o of strings[n]) { A.set(x + o.userData.s * 1.15, BAR, 0); B.set(x, y + 1.72 * Math.cos(a), z - 1.72 * Math.sin(a)); V.subVectors(A, B); const l = V.length(); o.position.addVectors(A, B).multiplyScalar(0.5); o.scale.set(1, l, 1); o.quaternion.setFromUnitVectors(UP, V.divideScalar(l)); } }
  plank.visible = pull === pull; if (pull === pull) { const L = (len[0] + len[N - 1]) / 2; plank.position.set(0, BAR - L * Math.cos(pull) - 0.2, L * Math.sin(pull) - 1.9 * Math.sign(pull || 1)); plank.rotation.set(-pull, 0, Math.atan2((len[0] - len[N - 1]) * Math.cos(pull), px(N - 1) * 2)); }
}

/* ---------- 소리: 가운데를 앞쪽으로 지날 때 나무 막대 음 하나 ---------- */
const SCALE = [0, 2, 4, 7, 9], hz = (n) => 196 * 2 ** ((SCALE[n % 5] + 12 * (n / 5 | 0)) / 12);
function note(n, g, at) { hot[n] = Math.max(hot[n], 0.55 + g * 0.45); if (!audio.ctx || audio.ctx.state !== 'running') return; const f = hz(n) * 2 ** ((Math.random() - 0.5) * 0.004), v = 0.078 * g * lerp(1.2, 0.62, n / 14) * (0.85 + Math.random() * 0.3), pan = (n - 7) / 9; audio.tone({ freq: f, dur: 0.9 + glow * 0.9, gain: v, attack: 0.003, pan, send: 0.4 + glow * 0.3, at }); audio.tone({ freq: f * 3.93, dur: 0.1, gain: v * 0.32, attack: 0.002, pan, at }); if (glow > 0.4) audio.tone({ freq: f * 2.004, dur: 1.3, gain: v * 0.3, attack: 0.01, pan: -pan, send: 0.6, at }); }
/** 책상을 톡 치면 가까운 구슬부터 차례로 울린다 */
function strum(from, gap = 0.034, g = 0.75) { const o = Array.from({ length: N }, (_, n) => n).sort((a, b) => Math.abs(a - from) - Math.abs(b - from)); o.forEach((n, i) => later.push({ t: time + i * gap, n, g: g * (1 - i / N * 0.45) })); }
/* 갈래마다 다른 화음. 갈래 수만큼 소리가 겹친다 */
const PAD = { 4: [-15, -8, 0, 4], 3: [-19, -12, -3, 4], 2: [-17, -10, 2, 9], 1: [-24, -12, -5, 4, 12, 16] };
function chord(q, g = 1) { if (!audio.ctx) return; PAD[q].forEach((s, i) => { const f = 392 * 2 ** (s / 12); audio.tone({ freq: f, type: 'triangle', at: audio.now + i * 0.05, dur: q === 1 ? 4.2 : 3.1, attack: q === 1 ? 0.02 : 0.45, gain: 0.05 * g * (i ? 0.8 : 1.5), cutoff: 1500, send: 0.5, pan: (i - 1.5) * 0.3 }); audio.tone({ freq: f * 1.003, at: audio.now + i * 0.05, dur: 2.6, attack: 0.5, gain: 0.03 * g, send: 0.5, pan: (1.5 - i) * 0.3 }); }); }
const NAME = { 4: '네 갈래', 3: '세 갈래', 2: '두 갈래', 1: '한 줄' };
function shine(q) { const e = $('#big'); e.textContent = NAME[q]; e.classList.remove('on'); void e.offsetWidth; e.classList.add('on'); if (!game.on) say(q === 1 ? '모두 제자리로 돌아왔어요.' : `구슬이 ${NAME[q]}로 갈라졌어요.`); sayQ = 5; if (q === 1) { flash = 1; strum(7, 0.03, 0.95); haptic([10, 30, 20]); } else haptic(8); chord(q); }

/* ---------- 순간 잡기 ---------- */
const GOALS = [{ q: 2, text: '두 갈래로 갈라지는 순간' }, { q: 3, text: '세 갈래로 나뉘는 순간' }, { q: 4, text: '네 갈래로 나뉘는 순간' }, { q: 1, text: '다시 한 줄이 되는 순간' }];
const game = { on: false, i: 0, err: 0, wait: 0 }; const near = (q, s) => { let e = 1e9; for (let p = 1; p <= q; p++) if (gcd(p, q) === 1) e = Math.min(e, Math.abs(s - T * p / q)); return e; }; const gcd = (a, b) => (b ? gcd(b, a % b) : a);
const say = (s) => { $('#say').textContent = s; }, HINT = '구슬을 톡 치거나, 끌었다가 놓아 보세요.';
function startGame() { audio.ensure(); Object.assign(game, { on: true, i: 0, err: 0, wait: 0 }); document.body.classList.add('is-game'); $('#b-game').textContent = '그만하기'; if (moon) setMoon(false); if (T !== 60) setSpan(60); round(); }
function round() { const g = GOALS[game.i]; t = Math.max(0, T / g.q - 11 - Math.random() * 6); amp = 0.42; setPlay(true); $('#b-play').textContent = '지금!'; say(`${game.i + 1}/4 · ${g.text}에 '지금!'을 누르세요.`); }
function shot() { const g = GOALS[game.i], e = near(g.q, t); game.err += e; game.last = e; if (e < 0.6) { moment = g.q; shine(g.q); } setPlay(false); haptic(12); say(e < 0.15 ? `딱 맞췄어요. ${e.toFixed(2)}초 차이.` : `${e.toFixed(2)}초 차이예요.`); $('#b-play').textContent = game.i < 3 ? '다음' : '결과'; game.wait = 1; if (audio.ctx) for (let k = 0; k < (e < 0.5 ? 4 : 1); k++) audio.tone({ freq: 392 * [1, 1.26, 1.5, 2][k], at: audio.now + k * 0.07, dur: 0.4, gain: 0.07, send: 0.3 }); }
function advance() { game.wait = 0; game.i++; if (game.i < 4) return round(); const e = +game.err.toFixed(2); window.WonderLab?.record({ err: e }, (p, q) => q.err < (p.err ?? 1e9)); say(`네 순간의 차이를 더하면 ${e}초예요. 가장 잘한 기록은 ${window.WonderLab?.load?.()['pendulum-wave']?.best?.err ?? e}초.`); endGame(true); }
function endGame(keep) { game.on = false; document.body.classList.remove('is-game'); $('#b-game').textContent = '순간 잡기'; setPlay(true); if (!keep) say(HINT); }
function setPlay(p) { play = p; if (!game.on) $('#b-play').textContent = p ? '멈추기' : '움직이기'; }

/* ---------- 진행 ---------- */
let lastS = 0, sayQ = 0;
function step(dt) {
  time += dt; for (let n = 0; n < N; n++) { show[n] = damp(show[n], len[n], 5, dt); kick[n].t += dt; } for (let i = later.length - 1; i >= 0; i--) if (later[i].t <= time) { const q = later.splice(i, 1)[0]; note(q.n, q.g); }
  if (pull === pull || !play || document.hidden) return;
  const k = moon ? 1 / slowdown() : 1, p = t; t += dt * k; if (t > T && !game.on) { t -= T; if (Math.abs(amp) * Math.exp(-DAMP * T) < 0.12) amp = 0.42; else amp *= Math.exp(-DAMP * T); }
  if (!game.on) { const u = t / T, v = p / T; for (const [q, c] of CROSS) if (v < c && (u >= c || u < v)) shine(q); }
  if (game.on && t > T / GOALS[game.i].q + 7) shot();
  const w = (n, s) => Math.sin(2 * Math.PI * (N0 + n) * s / T); for (let n = 0; n < N; n++) if (w(n, p) < 0 && w(n, t) >= 0 && t > p) note(n, Math.exp(-DAMP * t));
  if (sayQ > 0) { sayQ -= dt; if (sayQ <= 0 && !game.on) say(HINT); }
}
const CROSS = [[4, 1 / 4], [3, 1 / 3], [2, 1 / 2], [3, 2 / 3], [4, 3 / 4], [1, 1]];
const MARK = [[1 / 4, '4'], [1 / 3, '3'], [1 / 2, '2갈래'], [1, '한 줄']];
function render(al, dt) { if (pull === pull) grip = grip > 0.99 ? 1 : damp(grip, 1, 13, dt); place(dt); pose(); light(dt); R3.render(scene, cam); const s = $('#t'); if (document.activeElement !== s || play) s.value = t / T * 1000; const k = moon ? slowdown() : 1; $('#tv').textContent = game.on && !game.wait ? '?' : `${(t * k).toFixed(1)}초`; s.setAttribute('aria-valuetext', `${(t * k).toFixed(1)}초`); }
function info() { $('#info').textContent = `줄 길이 ${len[0].toFixed(1)}cm부터 ${len[N - 1].toFixed(1)}cm까지. ${Math.round(period())}초 동안 ${N0}번, ${N0 + 1}번 … ${N0 + N - 1}번 흔들려요.`; $('#ticks').replaceChildren(...[[0, '출발'], ...MARK].map(([p, n]) => { const e = document.createElement('span'); e.style.left = p * 100 + '%'; e.textContent = n; return e; })); }
function setSpan(v) { T = v; N0 = pick0(v); len = lengths(T, N0); t = 0; amp = 0.42; info(); paintSpan(); }
function setMoon(m) { moon = m; $('#b-moon').setAttribute('aria-pressed', String(m)); info(); }

/* ---------- 조작 ---------- */
let drag = null, creakAt = 0; const P = new THREE.Vector3(), ray = new THREE.Raycaster();
cv.addEventListener('pointerdown', (e) => {
  if (drag) return; audio.ensure(); try { cv.setPointerCapture(e.pointerId); } catch { /* 없음 */ } const p = pointIn(cv, e); let best = -1, bd = small ? 40 : 34; balls.forEach((b, n) => { P.copy(b.position).project(cam); const d = Math.hypot((P.x + 1) / 2 * W - p.x, (1 - P.y) / 2 * H - p.y); if (d < bd) { bd = d; best = n; } });
  let nb = 0, nd = 1e9; balls.forEach((b, n) => { P.copy(b.position).project(cam); const d = Math.hypot((P.x + 1) / 2 * W - p.x, (1 - P.y) / 2 * H - p.y); if (d < nd) { nd = d; nb = n; } });
  drag = { id: e.pointerId, x: p.x, y: p.y, yaw: ty, pit: tp, n: game.on ? -1 : best, near: nb, far: 0 };
  if (best >= 0) { note(best, 1.25); if (audio.ctx) audio.noise({ dur: 0.02, gain: 0.05, freq: 2600 }); kick[best] = { t: 0, a: 0.17 * (theta(best) > 0 ? -1 : 1) }; haptic(6); for (const d of [-1, 1]) if (balls[best + d]) { hot[best + d] = Math.max(hot[best + d], 0.35); } }
  else { strum(nb); if (audio.ctx) { audio.tone({ freq: 130, slideTo: 80, dur: 0.12, gain: 0.16 }); audio.noise({ dur: 0.04, gain: 0.06, freq: 420 }); } haptic(4); }
});
/** 구슬이 앞뒤로 움직일 때 화면에서 가는 방향 */
function grad(n) { const at = (a) => { P.set(px(n), BAR - len[n] * Math.cos(a), len[n] * Math.sin(a)).project(cam); return [(P.x + 1) / 2 * W, (1 - P.y) / 2 * H]; }, a = at(-0.05), b = at(0.05); return [(b[0] - a[0]) * 10, (b[1] - a[1]) * 10]; }
cv.addEventListener('pointermove', (e) => { if (!drag || e.pointerId !== drag.id) return; const p = pointIn(cv, e), dx = p.x - drag.x, dy = p.y - drag.y; drag.far = Math.max(drag.far, Math.hypot(dx, dy)); if (drag.n >= 0 && pull !== pull) { if (drag.far < 7) return; drag.a0 = theta(drag.n); drag.sx = grad(drag.n); pull = drag.a0; grip = 0; play = true; $('#b-play').textContent = '멈추기'; creakAt = pull; } if (drag.n >= 0) { if (Math.abs(pull - creakAt) > 0.05) { creakAt = pull; if (audio.ctx) { audio.noise({ dur: 0.05, gain: 0.05, freq: 500 + Math.abs(pull) * 1200, q: 3 }); audio.tone({ freq: 160 + Math.abs(pull) * 260, dur: 0.05, gain: 0.03, type: 'triangle' }); } } let [gx, gy] = drag.sx, l2 = gx * gx + gy * gy; if (l2 < 3600) { gx = 0; gy = -240; l2 = 57600; } pull = clamp(drag.a0 + (dx * gx + dy * gy) / l2, -0.62, 0.62); if (Math.abs(pull) > .02) say(`${Math.round(Math.abs(pull) * 57.3)}도까지 당겼어요. 놓으면 함께 출발해요.`); } else { ty = drag.yaw - dx * 0.006; tp = clamp(drag.pit + dy * 0.005, 0.02, 1.4); if (Math.abs(dx) + Math.abs(dy) > 14) { vi = -1; paintV(); } } });
const up = (e) => { if (!drag || e.pointerId !== drag.id) return; const d = drag; drag = null; if (d.n >= 0 && pull === pull) { const a = Math.abs(pull); amp = (Math.sign(pull) || 1) * Math.max(a, 0.12); pull = NaN; t = 0; setPlay(true); say('같이 출발했지만 조금씩 어긋나요.'); sayQ = 6; glow = 0; if (audio.ctx) { audio.noise({ dur: 0.05, gain: 0.14, freq: 900 }); audio.tone({ freq: 220, slideTo: 130, dur: 0.12, gain: 0.16, type: 'triangle' }); audio.noise({ dur: 0.5, gain: 0.06, band: 'lowpass', freq: 900, slideTo: 200 }); } } };
cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
cv.addEventListener('keydown', (e) => { if (e.code === 'Space') { e.preventDefault(); $('#b-play').click(); } const d = { ArrowRight: 0.25, ArrowLeft: -0.25 }[e.key]; if (d && !game.on) { t = clamp(t + d, 0, T); setPlay(false); } });
$('#t').oninput = (e) => { if (game.on) return; t = e.target.value / 1000 * T; setPlay(false); };
$('#b-play').onclick = () => { audio.ensure(); if (game.on) return game.wait ? advance() : shot(); setPlay(!play); };
$('#b-moon').onclick = () => { audio.ensure(); setMoon(!moon); say(moon ? '달에서는 같은 길이라도 약 2.5배 느리게 흔들려요. 무늬 순서는 같아요.' : '지구로 돌아왔어요.'); sayQ = 6; };
$('#b-game').onclick = () => (game.on ? endGame() : startGame());
const radio = (box, items, get, set) => { items.forEach((s, i) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = s; b.setAttribute('role', 'radio'); b.onclick = () => { audio.ensure(); set(i); }; box.append(b); }); box.addEventListener('keydown', (e) => { const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (d) { e.preventDefault(); set((Math.max(get(), 0) + d + items.length) % items.length); box.children[get()].focus(); } }); return () => [...box.children].forEach((b, i) => { b.setAttribute('aria-checked', String(i === get())); b.tabIndex = i === Math.max(get(), 0) ? 0 : -1; }); };
const paintV = radio($('#views'), VIEWS.map((v) => v.name), () => vi, (i) => { vi = i; ty = VIEWS[i].yaw; tp = VIEWS[i].pit; if (reduced()) { yaw = ty; pit = tp; } paintV(); });
const paintSpan = radio($('#span'), SPANS.map((s) => `${s}초마다`), () => SPANS.indexOf(T), (i) => { setSpan(SPANS[i]); say(`${SPANS[i]}초 뒤에 다시 한 줄이 되도록 줄 길이를 바꿨어요.`); sayQ = 6; });
audio.bindMute($('#b-mute'));
if (R3) {
  build(); fitCanvas(cv, { adapt: true, onResize(w, h, dpr) { W = w; H = h; small = w < 760; R3.setPixelRatio(dpr); R3.setSize(w, h, false); cam.aspect = w / h; } });
  if (small) { vi = -1; ty = yaw = 1.57; tp = pit = 0.5; } paintV(); paintSpan(); info(); t = T * 0.185; dist = 0; place(1); place(9); loop({ hz: 240, step, render });
  window.__lab = { get t() { return t; }, set t(v) { t = v; }, get T() { return T; }, get N0() { return N0; }, get len() { return len; }, get pull() { return pull; }, get amp() { return amp; }, get play() { return play; }, theta, period, game, near, get glow() { return glow; }, get flash() { return flash; }, hot, kick, moment: () => moment, lengths, pos: (n) => { P.copy(balls[n].position).project(cam); return { x: (P.x + 1) / 2 * W, y: (1 - P.y) / 2 * H }; }, grad, setPlay, info: () => R3.info.render };
}
