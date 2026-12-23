import * as THREE from '../lib/three.js';
import { $, clamp, lerp, damp, rng, reduced, fitCanvas, pointIn, audio, loop, haptic } from '../lib/kit.js';

/* ---------- 식: 되맞춤 시간 T 동안 n번째 진자가 (N0+n)번 흔들리게 하려면 길이는 L = g·(T / 2π(N0+n))² ---------- */
const N = 15, G = 980.7, MOON = 162.5, GAP = 3.3, BAR = 40, SPANS = [30, 60, 90];
let T = 60, N0 = 51, moon = false, t = 0, amp = 0.42, play = true, pull = NaN, time = 0, fade = 1;
export const lengths = (T, N0) => Array.from({ length: N }, (_, n) => G * (T / (2 * Math.PI * (N0 + n))) ** 2);
const pick0 = (T) => Math.round(T / 1.176); // 가장 긴 줄이 34cm 안팎이 되게
let len = lengths(T, N0), show = [...len];
const slowdown = () => Math.sqrt(G / MOON); // 같은 길이를 달에 가져가면 시간만 늘어난다
const period = () => T * (moon ? slowdown() : 1);
const DAMP = 0.0042;
const theta = (n, s = t) => (pull === pull ? pull : amp * Math.exp(-DAMP * s) * Math.cos(2 * Math.PI * (N0 + n) * s / T));

/* ---------- 장면 ---------- */
const cv = $('#gl'); let R3 = null; try { R3 = new THREE.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: 'high-performance' }); } catch { $('#say').textContent = '이 브라우저에서는 3D 화면을 띄울 수 없어요.'; }
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(32, 1, 5, 600), balls = [], strings = [];
const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
function wood(a, b, seed, rings = 9, wv = 1) { const S = 512, [c, x] = mk(S, S), im = x.createImageData(S, S), d = im.data, r = rng(seed); for (let j = 0, k = 0; j < S; j++) for (let i = 0; i < S; i++, k += 4) { const u = i / S * 6.283, v = j / S * 6.283, w = Math.sin(u + Math.sin(v)) * 0.55 * wv + Math.sin(u * 2 + v) * 0.2 * wv, q = j / S * rings + w * 0.7, f = 0.5 - 0.5 * Math.cos(q * 6.283), g = clamp(f ** 3 * 0.6 + (0.5 + 0.5 * Math.sin(j / S * 6.283 * 60 + Math.sin(u * 2) * 2)) * 0.13 + (r() - 0.5) * 0.12 + (r() < 0.004 ? 0.4 : 0)); for (let z = 0; z < 3; z++) d[k + z] = lerp(a[z], b[z], g); d[k + 3] = 255; } x.putImageData(im, 0, 0); const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; tx.wrapS = tx.wrapT = THREE.RepeatWrapping; tx.anisotropy = 8; return tx; }
const COL = Array.from({ length: N }, (_, i) => { const st = [[0, '#b5432c'], [0.22, '#d98236'], [0.42, '#e0b84c'], [0.6, '#7f9f6a'], [0.8, '#2f7f83'], [1, '#2c4470']], f = i / (N - 1); let k = 0; while (f > st[k + 1][0]) k++; return new THREE.Color(st[k][1]).lerp(new THREE.Color(st[k + 1][1]), (f - st[k][0]) / (st[k + 1][0] - st[k][0])); });
const px = (n) => (n - (N - 1) / 2) * GAP; let plank, sun;
function build() {
  R3.shadowMap.enabled = true; R3.shadowMap.type = THREE.PCFShadowMap; R3.toneMapping = THREE.ACESFilmicToneMapping; R3.toneMappingExposure = 1.02;
  scene.background = new THREE.Color('#e9e3d8'); scene.fog = new THREE.Fog('#e9e3d8', 230, 560);
  const pm = new THREE.PMREMGenerator(R3); scene.environment = pm.fromScene(new THREE.RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.42;
  sun = new THREE.DirectionalLight('#fff0d8', 3.4); sun.position.set(-46, 118, 30); sun.target.position.set(0, 0, 0); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -62, right: 62, top: 62, bottom: -62, near: 10, far: 260 }); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.05; sun.shadow.radius = 3; scene.add(sun, sun.target); scene.add(new THREE.HemisphereLight('#dfe9f5', '#c9a877', 0.55));
  const beech = wood([226, 188, 138], [176, 128, 80], 3), table = wood([236, 226, 206], [222, 206, 178], 8, 6, 0.35), std = (o) => new THREE.MeshStandardMaterial({ roughness: 0.62, ...o });
  const box = (w, h, d, x, y, z, m, r = 0.35) => { const o = new THREE.Mesh(new THREE.RoundedBoxGeometry(w, h, d, 3, r), m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; scene.add(o); return o; };
  table.repeat.set(1.4, 2.2); const tb = new THREE.Mesh(new THREE.PlaneGeometry(700, 700), std({ map: table, roughness: 0.75 })); table.repeat.set(5, 9); tb.rotation.x = -Math.PI / 2; tb.receiveShadow = true; scene.add(tb);
  // 그림자를 받는 모눈종이
  const [pc, x] = mk(1024, 1024); x.fillStyle = '#fbf8f0'; x.fillRect(0, 0, 1024, 1024); for (let i = 0; i <= 40; i++) { x.strokeStyle = i % 5 ? 'rgba(72,128,132,.16)' : 'rgba(72,128,132,.42)'; x.lineWidth = i % 5 ? 1 : 2; const p = 32 + i * 24; x.beginPath(); x.moveTo(p, 32); x.lineTo(p, 992); x.moveTo(32, p); x.lineTo(992, p); x.stroke(); }
  const pt = new THREE.CanvasTexture(pc); pt.colorSpace = THREE.SRGBColorSpace; pt.anisotropy = 8; const paper = new THREE.Mesh(new THREE.PlaneGeometry(56, 40), std({ map: pt, roughness: 0.95 })); paper.rotation.x = -Math.PI / 2; paper.position.set(6, 0.06, -3); paper.receiveShadow = true; scene.add(paper);
  // 나무 틀: 두 가로대에서 줄이 V자로 내려와 앞뒤로만 흔들린다
  const fw = px(N - 1) + 5, m = std({ map: beech, roughness: 0.55 }), m2 = std({ map: beech.clone(), roughness: 0.55 }); m2.map.repeat.set(1, 0.25); m.map.repeat.set(0.25, 1.4);
  for (const s of [-1, 1]) { box(2.6, BAR + 1, 2.6, s * fw, BAR / 2 + 0.5, 0, m); box(3, 2, 34, s * fw, 1, 0, m2, 0.5); const b = box(2, 21, 1.6, s * fw, 9, 8, m); b.rotation.x = -0.72; const b2 = box(2, 21, 1.6, s * fw, 9, -8, m); b2.rotation.x = 0.72; }
  box(fw * 2 + 6, 2.4, 1.7, 0, BAR + 1.6, 0, m2, 0.5);
  const peg = new THREE.MeshStandardMaterial({ color: '#c39a52', metalness: 0.9, roughness: 0.3 }), sg = new THREE.CylinderGeometry(0.045, 0.045, 1, 6), sm = std({ color: '#5a5145', roughness: 0.9 }), bg = new THREE.SphereGeometry(1.36, 40, 28);
  for (let n = 0; n < N; n++) {
    const b = new THREE.Mesh(bg, new THREE.MeshPhysicalMaterial({ color: COL[n], roughness: 0.32, clearcoat: 0.8, clearcoatRoughness: 0.2 })); b.castShadow = true; b.receiveShadow = true; scene.add(b); balls.push(b);
    const k = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.5, 16), peg); k.position.set(px(n), BAR + 0.15, 0); scene.add(k); const s2 = [-1, 1].map((s) => { const o = new THREE.Mesh(sg, sm); o.castShadow = true; o.userData.s = s; scene.add(o); return o; }); strings.push(s2);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.3, 0.5, 12), peg); cap.position.y = 1.45; b.add(cap);
  }
  plank = box(fw * 2 - 4, 3.4, 0.9, 0, 8, 0, m2, 0.3); plank.visible = false;
  // 창살 그림자
  const wm = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }); const cast = (w, h, d, X, Y, Z) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wm); o.position.set(X, Y, Z); o.castShadow = true; scene.add(o); }; cast(120, 1, 3.2, -30, 78, -26); cast(120, 1, 3.2, -30, 78, 48); cast(3.2, 1, 120, -62, 78, 20); cast(3.2, 1, 120, 12, 78, 20);
  window.addEventListener('blur', () => { drag = null; });
}
/* ---------- 카메라 ---------- */
const VIEWS = [{ name: '비스듬히', yaw: 0.9, pit: 0.42 }, { name: '줄 끝에서', yaw: 1.32, pit: 0.36 }, { name: '위에서', yaw: 1.5, pit: 1.35 }, { name: '앞에서', yaw: 0, pit: 0.12 }];
let vi = 0, yaw = 0.9, pit = 0.42, ty = 0.9, tp = 0.42, W = 1, H = 1, small = false, dist = 100;
const look = new THREE.Vector3();
function place(dt) { yaw = damp(yaw, ty, 5, dt); pit = damp(pit, tp, 5, dt); const a = W / H, f = Math.tan(16 * Math.PI / 180), wide = lerp(33, 20, Math.abs(Math.sin(yaw))) + (pit > 0.8 && Math.abs(Math.sin(yaw)) > 0.7 ? 4 : 0), low = W >= 600 && W <= 1000 && H <= 500, need = low ? 142 : Math.max(small ? 112 : 128, wide / f / a * (!small && a < 0.9 ? 1.36 : 1) + (small ? 26 : 10)); dist = damp(dist, need, 5, dt); look.set(0, lerp(21, 13, pit / 1.4), 0); cam.position.set(Math.sin(yaw) * Math.cos(pit) * dist, look.y + Math.sin(pit) * dist, Math.cos(yaw) * Math.cos(pit) * dist); cam.lookAt(look); cam.setViewOffset(W, H, small ? 0 : W * 0.02, low ? H * 0.16 : H * 0.085, W, H); cam.updateMatrixWorld(); }
const V = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), A = new THREE.Vector3(), B = new THREE.Vector3();
function pose() {
  for (let n = 0; n < N; n++) { const a = theta(n), L = show[n], x = px(n), y = BAR - L * Math.cos(a), z = L * Math.sin(a), b = balls[n]; b.position.set(x, y, z); b.rotation.x = -a; for (const o of strings[n]) { A.set(x + o.userData.s * 1.15, BAR, 0); B.set(x, y + 1.5 * Math.cos(a), z - 1.5 * Math.sin(a)); V.subVectors(A, B); const l = V.length(); o.position.addVectors(A, B).multiplyScalar(0.5); o.scale.set(1, l, 1); o.quaternion.setFromUnitVectors(UP, V.divideScalar(l)); } }
  plank.visible = pull === pull; if (pull === pull) { const L = (len[0] + len[N - 1]) / 2; plank.position.set(0, BAR - L * Math.cos(pull) - 0.2, L * Math.sin(pull) - 1.9 * Math.sign(pull || 1)); plank.rotation.set(-pull, 0, Math.atan2((len[0] - len[N - 1]) * Math.cos(pull), px(N - 1) * 2)); }
}

/* ---------- 소리: 가운데를 앞쪽으로 지날 때 나무 막대 음 하나 ---------- */
const SCALE = [0, 2, 4, 7, 9], hz = (n) => 196 * 2 ** ((SCALE[n % 5] + 12 * (n / 5 | 0)) / 12);
function note(n, g) { if (!audio.ctx) return; const f = hz(n), v = 0.052 * g * lerp(1.15, 0.6, n / 14), pan = (n - 7) / 9; audio.tone({ freq: f, dur: 0.75, gain: v, attack: 0.003, pan, send: 0.35 }); audio.tone({ freq: f * 3.93, dur: 0.09, gain: v * 0.3, attack: 0.002, pan }); }

/* ---------- 순간 잡기 ---------- */
const GOALS = [{ q: 2, text: '두 갈래로 갈라지는 순간' }, { q: 3, text: '세 갈래로 나뉘는 순간' }, { q: 4, text: '네 갈래로 나뉘는 순간' }, { q: 1, text: '다시 한 줄이 되는 순간' }];
const game = { on: false, i: 0, err: 0, wait: 0 }; const near = (q, s) => { let e = 1e9; for (let p = 1; p <= q; p++) if (gcd(p, q) === 1) e = Math.min(e, Math.abs(s - T * p / q)); return e; }; const gcd = (a, b) => (b ? gcd(b, a % b) : a);
const say = (s) => { $('#say').textContent = s; };
function startGame() { audio.ensure(); Object.assign(game, { on: true, i: 0, err: 0, wait: 0 }); document.body.classList.add('is-game'); $('#b-game').textContent = '그만하기'; if (moon) setMoon(false); if (T !== 60) setSpan(60); round(); }
function round() { const g = GOALS[game.i]; t = Math.max(0, T / g.q - 11 - Math.random() * 6); amp = 0.42; setPlay(true); $('#b-play').textContent = '지금!'; say(`${game.i + 1}/4 · ${g.text}에 '지금!'을 누르세요.`); }
function shot() { const g = GOALS[game.i], e = near(g.q, t); game.err += e; setPlay(false); haptic(12); say(e < 0.15 ? `딱 맞췄어요. ${e.toFixed(2)}초 차이.` : `${e.toFixed(2)}초 차이예요.`); $('#b-play').textContent = game.i < 3 ? '다음' : '결과'; game.wait = 1; if (audio.ctx) for (let k = 0; k < (e < 0.5 ? 4 : 1); k++) audio.tone({ freq: 392 * [1, 1.26, 1.5, 2][k], at: audio.now + k * 0.07, dur: 0.4, gain: 0.07, send: 0.3 }); }
function advance() { game.wait = 0; game.i++; if (game.i < 4) return round(); const e = +game.err.toFixed(2); window.WonderLab?.record({ err: e }, (p, q) => q.err < (p.err ?? 1e9)); say(`네 순간의 차이를 더하면 ${e}초예요. 가장 잘한 기록은 ${window.WonderLab?.load?.()['pendulum-wave']?.best?.err ?? e}초.`); endGame(true); }
function endGame(keep) { game.on = false; document.body.classList.remove('is-game'); $('#b-game').textContent = '순간 잡기'; setPlay(true); if (!keep) say('구슬 줄을 잡아당겼다 놓아 보세요.'); }
function setPlay(p) { play = p; if (!game.on) $('#b-play').textContent = p ? '멈추기' : '움직이기'; }

/* ---------- 진행 ---------- */
let lastS = 0, sayQ = 0;
function step(dt) {
  time += dt; for (let n = 0; n < N; n++) show[n] = damp(show[n], len[n], 5, dt);
  if (pull === pull || !play || document.hidden) return;
  const k = moon ? 1 / slowdown() : 1, p = t; t += dt * k; if (t > T && !game.on) { t -= T; if (Math.abs(amp) * Math.exp(-DAMP * T) < 0.12) amp = 0.42; else amp *= Math.exp(-DAMP * T); if (!drag) say('다시 한 줄이 됐어요. 처음으로 돌아가요.'); sayQ = 4; }
  if (game.on && t > T / GOALS[game.i].q + 7) shot();
  const w = (n, s) => Math.sin(2 * Math.PI * (N0 + n) * s / T); for (let n = 0; n < N; n++) if (w(n, p) < 0 && w(n, t) >= 0 && t > p) note(n, Math.exp(-DAMP * t));
  if (sayQ > 0) { sayQ -= dt; if (sayQ <= 0) say('구슬 줄을 잡아당겼다 놓아 보세요.'); }
}
const MARK = [[1 / 4, '4'], [1 / 3, '3'], [1 / 2, '2갈래'], [1, '한 줄']];
function render(al, dt) { place(dt); pose(); R3.render(scene, cam); const s = $('#t'); if (document.activeElement !== s || play) s.value = t / T * 1000; const k = moon ? slowdown() : 1; $('#tv').textContent = game.on && !game.wait ? '?' : `${(t * k).toFixed(1)}초`; s.setAttribute('aria-valuetext', `${(t * k).toFixed(1)}초`); }
function info() { $('#info').textContent = `줄 길이 ${len[0].toFixed(1)}cm부터 ${len[N - 1].toFixed(1)}cm까지. ${Math.round(period())}초 동안 ${N0}번, ${N0 + 1}번 … ${N0 + N - 1}번 흔들려요.`; $('#ticks').replaceChildren(...[[0, '출발'], ...MARK].map(([p, n]) => { const e = document.createElement('span'); e.style.left = p * 100 + '%'; e.textContent = n; return e; })); }
function setSpan(v) { T = v; N0 = pick0(v); len = lengths(T, N0); t = 0; amp = 0.42; info(); paintSpan(); }
function setMoon(m) { moon = m; $('#b-moon').setAttribute('aria-pressed', String(m)); info(); }

/* ---------- 조작 ---------- */
let drag = null; const P = new THREE.Vector3(), ray = new THREE.Raycaster();
cv.addEventListener('pointerdown', (e) => {
  if (drag) return; audio.ensure(); try { cv.setPointerCapture(e.pointerId); } catch { /* 없음 */ } const p = pointIn(cv, e); let best = -1, bd = small ? 34 : 30; balls.forEach((b, n) => { P.copy(b.position).project(cam); const d = Math.hypot((P.x + 1) / 2 * W - p.x, (1 - P.y) / 2 * H - p.y); if (d < bd) { bd = d; best = n; } });
  drag = { id: e.pointerId, x: p.x, y: p.y, yaw: ty, pit: tp, n: game.on ? -1 : best };
  if (drag.n >= 0) { drag.a0 = theta(best); drag.sx = grad(best); pull = drag.a0; play = true; $('#b-play').textContent = '멈추기'; haptic(6); }
});
/** 구슬이 앞뒤로 움직일 때 화면에서 가는 방향 */
function grad(n) { const at = (a) => { P.set(px(n), BAR - len[n] * Math.cos(a), len[n] * Math.sin(a)).project(cam); return [(P.x + 1) / 2 * W, (1 - P.y) / 2 * H]; }, a = at(-0.05), b = at(0.05); return [(b[0] - a[0]) * 10, (b[1] - a[1]) * 10]; }
cv.addEventListener('pointermove', (e) => { if (!drag || e.pointerId !== drag.id) return; const p = pointIn(cv, e), dx = p.x - drag.x, dy = p.y - drag.y; if (drag.n >= 0) { let [gx, gy] = drag.sx, l2 = gx * gx + gy * gy; if (l2 < 3600) { gx = 0; gy = -240; l2 = 57600; } pull = clamp(drag.a0 + (dx * gx + dy * gy) / l2, -0.62, 0.62); say(`${Math.round(Math.abs(pull) * 57.3)}도까지 당겼어요. 놓으면 함께 출발해요.`); } else { ty = drag.yaw - dx * 0.006; tp = clamp(drag.pit + dy * 0.005, 0.02, 1.4); if (Math.abs(dx) + Math.abs(dy) > 14) { vi = -1; paintV(); } } });
const up = (e) => { if (!drag || e.pointerId !== drag.id) return; const d = drag; drag = null; if (d.n >= 0) { const a = Math.abs(pull); amp = (Math.sign(pull) || 1) * Math.max(a, 0.12); pull = NaN; t = 0; setPlay(true); say('같이 출발했지만 조금씩 어긋나요.'); sayQ = 6; if (audio.ctx) audio.noise({ dur: 0.05, gain: 0.08, freq: 900 }); } };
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
  if (small) { vi = -1; ty = yaw = 1.32; tp = pit = 0.4; } paintV(); paintSpan(); info(); t = T * 0.045; dist = 0; place(1); place(9); loop({ hz: 240, step, render });
  window.__lab = { get t() { return t; }, set t(v) { t = v; }, get T() { return T; }, get N0() { return N0; }, get len() { return len; }, get pull() { return pull; }, get amp() { return amp; }, get play() { return play; }, theta, period, game, near, lengths, pos: (n) => { P.copy(balls[n].position).project(cam); return { x: (P.x + 1) / 2 * W, y: (1 - P.y) / 2 * H }; }, grad, setPlay, info: () => R3.info.render };
}
