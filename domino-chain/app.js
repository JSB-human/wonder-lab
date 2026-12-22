import * as THREE from '../lib/three.js';
import { $, $$, loop, clamp, lerp, damp, rng, reduced, audio, haptic } from '../lib/kit.js';

/* 단위: 1 = 24mm. 도미노 48×24×7.7mm. 중력 9.81m/s² = 409 단위/s² */
const H = 2, W = 1, T = 0.32, G = 409, MAXN = 520, EDGE = 25;

let renderer;
try { renderer = new THREE.WebGLRenderer({ canvas: $('#cv'), antialias: true, powerPreference: 'high-performance' }); }
catch { $('#fallback').hidden = false; throw new Error('WebGL을 쓸 수 없음'); }
const small = innerWidth <= 900;
renderer.setPixelRatio(Math.min(devicePixelRatio, small ? 1.75 : 2));
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.86;
const scene = new THREE.Scene(); scene.background = new THREE.Color(0xd9c3a0); scene.fog = new THREE.Fog(0xd9c3a0, 70, 170);
const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(new THREE.RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.3;
const camera = new THREE.PerspectiveCamera(36, 1, 0.5, 400);
const controls = new THREE.OrbitControls(camera, renderer.domElement);
Object.assign(controls, { enableDamping: true, dampingFactor: 0.08, maxPolarAngle: 1.42, minDistance: 8, maxDistance: 150, enablePan: false });
const sun = new THREE.DirectionalLight(0xffe2b8, 3.4); sun.position.set(-34, 46, -26); sun.castShadow = true;
sun.shadow.mapSize.set(small ? 2048 : 4096, small ? 2048 : 4096); Object.assign(sun.shadow.camera, { left: -36, right: 36, top: 36, bottom: -36, near: 5, far: 130 }); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03; sun.shadow.radius = 4;
scene.add(sun, new THREE.HemisphereLight(0xdfeaff, 0xb07a45, 0.55));
{ // 창살 그림자
  const m = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }), bar = (w, h, x, y) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.5), m); b.position.set(x, y, 0); b.castShadow = true; return b; };
  const f = new THREE.Group(); f.add(bar(1.5, 90, -15, 0), bar(1.5, 90, 15, 0), bar(90, 1.5, 0, 12), bar(90, 1.5, 0, -14)); f.position.copy(sun.position).multiplyScalar(0.72); f.lookAt(0, 0, 0); scene.add(f);
}
{ // 나무 책상
  const c = document.createElement('canvas'); c.width = c.height = 1024; const x = c.getContext('2d'), R = rng(11);
  x.fillStyle = '#c39a68'; x.fillRect(0, 0, 1024, 1024);
  for (let p = 0; p < 4; p++) {
    x.save(); x.beginPath(); x.rect(0, p * 256, 1024, 256); x.clip(); x.fillStyle = `hsla(${29 + R() * 6},45%,${50 + R() * 10}%,.45)`; x.fillRect(0, p * 256, 1024, 256);
    for (let i = 0; i < 90; i++) { const y = p * 256 + R() * 256, a = 3 + R() * 9, ph = R() * 6; x.strokeStyle = `rgba(${90 + R() * 40 | 0},${52 + R() * 20 | 0},20,${0.04 + R() * 0.13})`; x.lineWidth = 0.6 + R() * 2; x.beginPath(); for (let k = 0; k <= 1024; k += 32) x.lineTo(k, y + a * Math.sin((k / 1024) * 6.2832 + ph)); x.stroke(); }
    x.restore(); x.fillStyle = 'rgba(60,32,12,.55)'; x.fillRect(0, p * 256, 1024, 1.6);
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(9, 9); t.anisotropy = 8;
  const top = new THREE.Mesh(new THREE.PlaneGeometry(360, 360), new THREE.MeshStandardMaterial({ map: t, roughness: 0.62, metalness: 0 })); top.rotation.x = -Math.PI / 2; top.receiveShadow = true; scene.add(top);
}

/* 도미노: 앞·옆은 상아색, 뒷면만 색. 넘어지면 뒷면이 위로 와서 색이 드러난다. 진행 방향은 로컬 +x */
const geo = new THREE.RoundedBoxGeometry(T, H, W, 3, 0.05);
{ const n = geo.attributes.normal, f = new Float32Array(n.count); for (let i = 0; i < n.count; i++) f[i] = n.getX(i) < -0.6 ? 1 : 0; geo.setAttribute('face', new THREE.BufferAttribute(f, 1)); }
const dm = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.62, specularIntensity: 0.45 });
dm.onBeforeCompile = (s) => {
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float face;varying float vFace;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvFace=face;');
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vFace;').replace('#include <color_fragment>', 'diffuseColor.rgb=mix(vec3(.90,.84,.72),vColor.rgb,step(.5,vFace));');
};
const mesh = new THREE.InstancedMesh(geo, dm, MAXN); mesh.castShadow = mesh.receiveShadow = true; mesh.count = 0; mesh.frustumCulled = false;
mesh.setColorAt(0, new THREE.Color(1, 1, 1)); scene.add(mesh);
const ruler = new THREE.Mesh(new THREE.BoxGeometry(0.5, 1.6, 22), new THREE.MeshStandardMaterial({ color: 0x8a3b26, roughness: 0.5 })); ruler.castShadow = true; ruler.visible = false; scene.add(ruler);

/* ---------- 배치 ---------- */
const V = (x, z) => ({ x, z });
/** 곡선을 일정 간격으로 나눠 세운다 */
function along(fn, a, b, gap) {
  const out = []; let last = null, n = 6000;
  for (let i = 0; i <= n; i++) { const p = fn(lerp(a, b, i / n)); if (!last || Math.hypot(p.x - last.x, p.z - last.z) >= gap) { out.push(p); last = p; } }
  return out.map((p, i) => { const q = out[Math.min(i + 1, out.length - 1)], o = out[Math.max(i - 1, 0)]; return { x: p.x, z: p.z, a: Math.atan2(-(q.z - o.z), q.x - o.x) }; });
}
const ramp = (stops) => (t) => { const k = clamp(t) * (stops.length - 1), i = Math.min(stops.length - 2, k | 0); return new THREE.Color(stops[i]).lerp(new THREE.Color(stops[i + 1]), k - i); };
const SUNSET = ramp(['#1d4f73', '#1f8a8a', '#e9b13a', '#e0662f', '#b8283a']);
const SETS = {
  spiral: { name: '소용돌이', make: (g) => along((t) => V(Math.cos(t) * (1.6 + t * 0.62), Math.sin(t) * (1.6 + t * 0.62)), 26, 1.2, g), color: SUNSET },
  heart: { name: '하트', make: (g) => {
    // 아래 꼭짓점에서 두 갈래로 나뉘어 위에서 만난다
    const K = 0.92, at = (t) => V(16 * Math.sin(t) ** 3 * K, -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) * K - 3), tip = at(Math.PI), out = [];
    const feed = along((t) => V(0, tip.z + 7 - t * 6.2), 0, 1, g), end = feed.at(-1).z;
    feed.forEach((p, i) => out.push({ ...p, c: 0 }));
    for (const s of [1, -1]) { const arm = along((t) => { const q = at(Math.PI - t * 2.72), k = clamp(t * 9), e = k * k * (3 - 2 * k); return V(s * lerp(0.54, Math.max(0.54, q.x), e), lerp(end - g * 0.95 - t * 34, q.z, e)); }, 0, 1, g); arm.forEach((p, i) => out.push({ ...p, c: i / arm.length })); }
    return out;
  }, color: ramp(['#e85a6b', '#b01f36', '#f0a08c']) },
  tree: { name: '갈래길', color: ramp(['#6b4326', '#3f7d3a', '#a9c04a', '#f0b8c4']), make: (g) => {
    const out = [], order = [];
    const seg = (x0, z0, x1, z1, d0) => { // S자로 부드럽게 갈라지는 한 가지
      const pts = along((t) => { const s = t * t * (3 - 2 * t); return V(lerp(x0, x1, s), lerp(z0, z1, t)); }, 0, 1, g); pts.forEach((p, i) => { out.push(p); order.push(d0 + i); }); return { x: pts.at(-1).x, z: pts.at(-1).z, d: d0 + pts.length };
    };
    let tips = [seg(0, 18, 0, 11, 0)];
    for (const [dz, spread] of [[9, 8], [9, 4.1], [8, 2.05]]) tips = tips.flatMap((t) => [-1, 1].map((s) => seg(t.x + s * 0.54, t.z - g * 0.95, t.x + s * spread, t.z - dz, t.d)));
    const m = Math.max(...order); out.forEach((p, i) => { p.c = order[i] / m; }); return out;
  } },
  picture: { name: '숨은 그림', ruler: true, make: () => {
    const out = [], NX = 24, NZ = 17, sky = ramp(['#26456e', '#7a4a7c', '#d9644a', '#f2a541', '#f7d28a']);
    for (let r = 0; r < NZ; r++) for (let c = 0; c < NX; c++) {
      const u = (c - 11.5) / 12, v = r / (NZ - 1), hz = 0.62, d = Math.hypot((c - 13) * 1, (r - 8.2) * 1.05); let k;
      if (v < hz) k = d < 4 ? new THREE.Color('#fff0c2') : d < 5.1 ? new THREE.Color('#f9cf6b') : sky(v / hz);
      else { const glint = Math.abs(c - 13 + Math.sin(r * 2.3) * 1.2) < 4.6 - (r - 10) * 0.45 && r % 2 === 1; k = glint ? new THREE.Color('#f8c767') : new THREE.Color('#174a63').lerp(new THREE.Color('#0d2b45'), (v - hz) / (1 - hz)); }
      if (r >= 9 && r <= 10 && Math.abs(u + 0.55) < (r === 9 ? 0.17 : 0.11)) k = new THREE.Color('#2a1a1c');
      if ((c === 5 || c === 6) && r >= 5 && r < 9 && (c === 5 || r >= 6)) k = new THREE.Color('#f4eee0');
      // 화면 오른쪽이 +c가 되도록 세우고, 줄마다 한 방향으로 넘어간다
      out.push({ x: c - 11.5, z: (r - 8) * 1.14, a: 0, col: k });
    }
    return out;
  } }
};

/* ---------- 상태 ---------- */
let R = null, world = null, doms = [], bodies = [], kin = null;
let setKey = 'spiral', gap = 1, scale = 0.5, phase = 'ready' /* ready | run | done | rise */, strokes = [], drawing = false;
let simT = 0, fallen = 0, quiet = 0, front = null, runStart = 0, lastFall = 0, lastSpeed = 0, riseT = 0, userCam = false, pushAt = 0, order = [];
const m4 = new THREE.Matrix4(), qq = new THREE.Quaternion(), vv = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1), Y = new THREE.Vector3(0, 1, 0);

function setPose(i, x, y, z, q, s = 1) { m4.compose(vv.set(x, y, z), q, one.set(s, s, s)); mesh.setMatrixAt(i, m4); one.set(1, 1, 1); }
function build() {
  if (!R) return;
  world?.free(); world = new R.World({ x: 0, y: -G, z: 0 }); world.timestep = 1 / 240; world.numSolverIterations = 6;
  world.createCollider(R.ColliderDesc.cuboid(200, 1, 200).setTranslation(0, -1, 0).setFriction(0.55).setRestitution(0.05));
  bodies = doms.map((d, i) => {
    qq.setFromAxisAngle(Y, d.a); d.fell = 0; d.x0 = d.x; d.z0 = d.z;
    const b = world.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(d.x, H / 2 + 0.002, d.z).setRotation({ x: qq.x, y: qq.y, z: qq.z, w: qq.w }).setSleeping(true).setCcdEnabled(false));
    world.createCollider(R.ColliderDesc.cuboid(T / 2, H / 2, W / 2).setFriction(0.32).setRestitution(0.08).setDensity(1), b);
    setPose(i, d.x, H / 2, d.z, qq); mesh.setColorAt(i, d.col || (SETS[setKey]?.color || SUNSET)(d.c ?? i / Math.max(1, doms.length - 1)));
    return b;
  });
  kin = null; ruler.visible = !!SETS[setKey]?.ruler;
  if (ruler.visible) {
    qq.setFromAxisAngle(Y, -0.09); kin = world.createRigidBody(R.RigidBodyDesc.kinematicPositionBased().setTranslation(-14.6, 1.5, 0).setRotation({ x: qq.x, y: qq.y, z: qq.z, w: qq.w }));
    world.createCollider(R.ColliderDesc.cuboid(0.25, 0.8, 11).setFriction(0.1), kin); ruler.position.set(-14.6, 1.5, 0); ruler.quaternion.copy(qq);
  }
  mesh.count = doms.length; mesh.instanceMatrix.needsUpdate = true; if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  simT = fallen = quiet = lastFall = 0; front = null; phase = 'ready'; order = []; paint();
}
function load(key) {
  setKey = key; strokes = []; doms = SETS[key].make(gap).slice(0, MAXN); build(); overview(); setDrawing(false);
  $$('#sets button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.k === key)));
}

/* ---------- 손으로 그리기 ---------- */
function redraw() {
  setKey = 'free'; $$('#sets button').forEach((b) => b.setAttribute('aria-pressed', 'false')); doms = [];
  for (const s of strokes) {
    if (s.length < 2) continue;
    let pts = s; for (let k = 0; k < 2; k++) pts = pts.map((p, i) => (i && i < pts.length - 1 ? V((pts[i - 1].x + p.x * 2 + pts[i + 1].x) / 4, (pts[i - 1].z + p.z * 2 + pts[i + 1].z) / 4) : p));
    const len = [0]; for (let i = 1; i < pts.length; i++) len.push(len[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z));
    const at = (d) => { let i = 1; while (i < len.length - 1 && len[i] < d) i++; const k = clamp((d - len[i - 1]) / (len[i] - len[i - 1] || 1)); return V(lerp(pts[i - 1].x, pts[i].x, k), lerp(pts[i - 1].z, pts[i].z, k)); };
    for (let d = 0; d <= len.at(-1) && doms.length < MAXN; d += gap) {
      const p = at(d), a = at(Math.max(0, d - 0.5)), b = at(Math.min(len.at(-1), d + 0.5)), ang = Math.atan2(-(b.z - a.z), b.x - a.x);
      if (!doms.some((o) => Math.hypot(o.x - p.x, o.z - p.z) < 0.62)) doms.push({ ...p, a: ang });
    }
  }
  build();
}
const ray = new THREE.Raycaster(), plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), hitP = new THREE.Vector3(), ndc = new THREE.Vector2();
function cast(e) { const r = renderer.domElement.getBoundingClientRect(); ray.setFromCamera(ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2), camera); }
function table(e) { cast(e); return ray.ray.intersectPlane(plane, hitP) && Math.hypot(hitP.x, hitP.z) < EDGE + 4 ? V(clamp(hitP.x, -EDGE, EDGE), clamp(hitP.z, -EDGE, EDGE)) : null; }
let stroke = null, downAt = null;
renderer.domElement.addEventListener('pointerdown', (e) => {
  audio.ensure(); downAt = [e.clientX, e.clientY];
  if (drawing && e.isPrimary && e.button === 0) { const p = table(e); if (!p) return; if (setKey !== 'free') { strokes = []; } stroke = [p]; strokes.push(stroke); }
});
renderer.domElement.addEventListener('pointermove', (e) => {
  if (!stroke || !e.isPrimary) return; const p = table(e); if (!p) return; const l = stroke.at(-1);
  if (Math.hypot(p.x - l.x, p.z - l.z) < 0.35) return;
  stroke.push(p); const n = doms.length; redraw(); if (doms.length > n) click(doms.length, 0.05);
});
addEventListener('pointerup', (e) => {
  const tap = downAt && Math.hypot(e.clientX - downAt[0], e.clientY - downAt[1]) < 6; downAt = null;
  if (stroke) { if (stroke.length < 2) strokes.pop(); stroke = null; }
  if (tap && e.target === renderer.domElement) { cast(e); const h = ray.intersectObject(mesh)[0]; if (h && phase !== 'rise') push(h.instanceId); }
});
controls.addEventListener('start', () => { userCam = true; });

/* ---------- 넘어뜨리기 ---------- */
function push(i = 0) {
  if (!doms.length || phase === 'rise') return;
  audio.ensure();
  if (phase !== 'run') { phase = 'run'; runStart = simT; userCam = false; order = []; }
  quiet = 0; pushAt = simT; haptic(12);
  if (kin) return paint();
  const d = doms[i], b = bodies[i]; b.wakeUp();
  b.applyImpulseAtPoint({ x: Math.cos(d.a) * b.mass() * 7, y: 0, z: -Math.sin(d.a) * b.mass() * 7 }, { x: d.x, y: H * 0.95, z: d.z }, true); paint();
}
function stand() { phase = 'rise'; riseT = 0; doms.forEach((d, i) => { const p = bodies[i].translation(), q = bodies[i].rotation(); d.from = [new THREE.Vector3(p.x, p.y, p.z), new THREE.Quaternion(q.x, q.y, q.z, q.w)]; d.delay = (i / doms.length) * 0.5; }); paint(); }

// 넘어지는 순서대로 '환희의 송가'(베토벤, 1824) 첫 악구가 한 음씩 나온다. 숫자는 도미노 개수(음 길이).
const E4 = 64, F4 = 65, G4 = 67, D4 = 62, C4 = 60;
const ODE = [[E4, 8], [E4, 8], [F4, 8], [G4, 8], [G4, 8], [F4, 8], [E4, 8], [D4, 8], [C4, 8], [C4, 8], [D4, 8], [E4, 8], [E4, 12], [D4, 4], [D4, 16], [E4, 8], [E4, 8], [F4, 8], [G4, 8], [G4, 8], [F4, 8], [E4, 8], [D4, 8], [C4, 8], [C4, 8], [D4, 8], [E4, 8], [D4, 12], [C4, 4], [C4, 16]];
const NOTE = new Map(); { let n = 0; for (const [p, l] of ODE) { NOTE.set(n, p); n += l; } NOTE.len = n; }
const freq = (m) => 440 * 2 ** ((m - 69) / 12);
let lastClick = 0, fallT5 = 0;
function click(n, g = 0.07, pan = 0) {
  const t = audio.now; if (!audio.ctx || t - lastClick < 0.012) return; lastClick = t;
  audio.noise({ dur: 0.028, gain: g, freq: 2100 + (n * 37 % 900), q: 2.2, pan }); audio.tone({ freq: 640 + (n * 53 % 160), dur: 0.03, gain: g * 0.45, type: 'triangle', pan });
}
function onFall(i) {
  const n = fallen++; lastFall = simT; if (n === 5) fallT5 = simT; order.push(i); front = front || new THREE.Vector3(doms[i].x, 0, doms[i].z);
  const pan = clamp(doms[i].x / 18, -0.8, 0.8); click(n, 0.075, pan);
  const k = kin ? undefined : NOTE.get(n % NOTE.len);
  if (k) { audio.tone({ freq: freq(k + 12), dur: 0.7, gain: 0.13, type: 'sine', send: 0.35, pan }); audio.tone({ freq: freq(k + 24) * 1.99, dur: 0.12, gain: 0.03, pan }); }
}

/* ---------- 카메라 ---------- */
const want = { t: new THREE.Vector3(), p: new THREE.Vector3() };
const frame = () => { const portrait = innerWidth < innerHeight, pic = setKey === 'picture'; return { t: new THREE.Vector3(0, 0, portrait ? 2 : 0), p: portrait ? new THREE.Vector3(0, 100, 60).multiplyScalar(Math.max(1, 0.5 / (innerWidth / innerHeight))) : pic ? new THREE.Vector3(3, 44, 36) : new THREE.Vector3(-6, 38, 46) }; };
function overview(snap) { Object.assign(want, frame()); userCam = false; if (snap || reduced()) { controls.target.copy(want.t); camera.position.copy(want.p); } }
function resize() { renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); }
addEventListener('resize', () => { resize(); if (!userCam) overview(); }); resize(); overview(true); camera.position.multiplyScalar(1.25);

/* ---------- 화면 글자 ---------- */
const CM = 2.4; // 1단위 = 2.4cm
function paint() {
  const n = doms.length;
  $('#stat').textContent = !R ? '도미노를 꺼내는 중입니다.' : !n ? '그리기를 켜고 책상 위를 끌어 보세요.' : phase === 'run' ? `${n}개 중 ${fallen}개 넘어짐` : phase === 'done' ? (fallen === n ? `${n}개 모두 ${(lastFall - runStart).toFixed(1)}초 만에 넘어졌습니다.` : `${n}개 중 ${fallen}개에서 멈췄습니다.`) + (lastSpeed ? ` 초속 ${Math.round(lastSpeed)}cm` : '') : `${n}개`;
  $('#b-push').textContent = phase === 'done' ? '다시 세우기' : '밀기'; $('#b-push').disabled = !R || !n || phase === 'run' || phase === 'rise';
  $('#b-undo').disabled = !strokes.length; $('#b-clear').disabled = !n;
}
function setDrawing(on) { drawing = on; document.body.classList.toggle('drawing', on); $('#b-draw').setAttribute('aria-pressed', String(on)); controls.mouseButtons.LEFT = on ? null : THREE.MOUSE.ROTATE; controls.mouseButtons.RIGHT = THREE.MOUSE.ROTATE; controls.touches.ONE = on ? null : THREE.TOUCH.ROTATE; controls.touches.TWO = THREE.TOUCH.DOLLY_ROTATE; if (on && phase === 'done') build(); if (on) { userCam = false; Object.assign(want, frame()); want.p.set(0, innerWidth < innerHeight ? 104 : 62, 12); } }

/* ---------- 매 프레임 ---------- */
function step() {
  if (kin) { const k = clamp((simT - pushAt) * 9, 0, 5.2) - 14.6; kin.setNextKinematicTranslation({ x: k, y: 1.5, z: 0 }); ruler.position.x = k; }
  world.step(); simT += world.timestep;
}
let acc = 0, uiT = 0;
loop({
  render(_, dt) {
    if (phase === 'run') {
      acc += dt * scale; let n = 0; while (acc >= 1 / 240 && n < 12) { step(); acc -= 1 / 240; n++; } if (n === 12) acc = 0;
      let moving = false; const before = fallen;
      for (let i = 0; i < bodies.length; i++) {
        const b = bodies[i]; if (b.isSleeping()) continue; const p = b.translation(), q = b.rotation(); qq.set(q.x, q.y, q.z, q.w); setPose(i, p.x, p.y, p.z, qq);
        const up = 1 - 2 * (q.x * q.x + q.z * q.z); if (!doms[i].fell && up < 0.72) { doms[i].fell = 1; onFall(i); }
        const v = b.linvel(); if (v.x * v.x + v.y * v.y + v.z * v.z > 1.5) moving = true;
      }
      mesh.instanceMatrix.needsUpdate = true;
      quiet = moving || fallen !== before ? 0 : quiet + dt;
      if (quiet > 0.6 && simT - pushAt > 0.4) { finish(); }
      if (front && order.length) { const d = doms[order.at(-1)]; vv.set(d.x, 0, d.z); front.lerp(vv, 1 - Math.exp(-3 * dt)); }
      // 넘어지는 앞머리를 따라간다. 화면을 직접 돌리면 따라가기를 멈춘다.
      if (phase === 'run' && !userCam && front && !kin && !reduced() && doms.length > 40) { const f = frame(); want.t.copy(front).multiplyScalar(0.72); want.p.copy(f.p).multiplyScalar(0.46).add(want.t); }
    } else if (phase === 'rise') {
      riseT += dt; let done = true;
      doms.forEach((d, i) => { const k = clamp((riseT - d.delay) / 0.45), e = 1 - (1 - k) ** 3; if (k < 1) done = false; const q = new THREE.Quaternion().setFromAxisAngle(Y, d.a); qq.copy(d.from[1]).slerp(q, e); vv.set(d.x0, H / 2, d.z0); const p = d.from[0].clone().lerp(vv, e); p.y += Math.sin(k * Math.PI) * 0.9; setPose(i, p.x, p.y, p.z, qq); });
      mesh.instanceMatrix.needsUpdate = true; if (done) build();
    }
    if (!userCam) { const r = phase === 'run' ? 1.9 : 3.8; for (const a of ['x', 'y', 'z']) { controls.target[a] = damp(controls.target[a], want.t[a], r, dt); camera.position[a] = damp(camera.position[a], want.p[a], r, dt); } }
    controls.update(); const far = camera.position.length(); scene.fog.near = far + 30; scene.fog.far = far + 140;
    uiT += dt; if (uiT > 0.08 && phase === 'run') { uiT = 0; paint(); }
    renderer.render(scene, camera);
  }
});
function finish() {
  phase = 'done'; lastSpeed = 0;
  if (!kin && !['tree', 'heart'].includes(setKey) && order.length > 12) { let L = 0; for (let k = 6; k < order.length; k++) { const a = doms[order[k - 1]], b = doms[order[k]]; L += Math.hypot(a.x - b.x, a.z - b.z); } const t = doms.length && lastFall - fallT5; if (t > 0) lastSpeed = (L * CM) / t; }
  overview(); paint();
  if (fallen === doms.length && fallen > 20) { [0, 4, 7, 12].forEach((s, k) => audio.tone({ freq: freq(72 + s), at: audio.now + k * 0.07, dur: 1.4, gain: 0.09, send: 0.6 })); haptic(30); window.WonderLab?.record({ score: fallen }, (p, n) => n.score > (p.score || 0)); }
}

/* ---------- 버튼 ---------- */
for (const [k, s] of Object.entries(SETS)) { const b = document.createElement('button'); b.className = 'k-btn'; b.dataset.k = k; b.textContent = s.name; b.onclick = () => { audio.ensure(); load(k); }; $('#sets').append(b); }
$('#b-push').onclick = () => (phase === 'done' ? stand() : push(0));
$('#b-draw').onclick = () => { setDrawing(!drawing); if (drawing) { if (setKey !== 'free') { strokes = []; redraw(); } } else overview(); };
$('#b-more').onclick = () => { const m = $('#more'); m.hidden = !m.hidden; $('#b-more').setAttribute('aria-expanded', String(!m.hidden)); $('#b-more').textContent = m.hidden ? '더 보기' : '닫기'; };
$('#b-undo').onclick = () => { strokes.pop(); redraw(); }; $('#b-clear').onclick = () => { strokes = []; redraw(); setDrawing(true); };
audio.bindMute($('#b-mute'));
const seg = (id, get, set) => { const p = () => $$(`${id} button`).forEach((b) => b.setAttribute('aria-pressed', String(+b.dataset.v === get()))); $$(`${id} button`).forEach((b) => { b.onclick = () => { set(+b.dataset.v); p(); }; }); p(); };
seg('#gaps', () => gap, (v) => { gap = v; if (setKey === 'free') redraw(); else load(setKey); });
seg('#times', () => scale, (v) => { scale = v; });
// 공유 주소: 획마다 1/4단위로 반올림한 좌표를 36진수 두 글자씩
const enc = (v) => Math.round((v + EDGE) * 20).toString(36).padStart(2, '0'), dec = (s) => parseInt(s, 36) / 20 - EDGE;
$('#b-link').onclick = () => {
  const h = setKey === 'free' ? 'd=' + strokes.map((s) => s.filter((p, i) => i % 3 === 0 || i === s.length - 1).map((p) => enc(p.x) + enc(p.z)).join('')).join('.') : 'p=' + setKey;
  history.replaceState(null, '', `#${h}&g=${gap}`); window.WonderLab?.share({ title: '도미노 책상', text: `도미노 ${doms.length}개를 세웠습니다. 한번 밀어 보세요.` });
};
addEventListener('keydown', (e) => { if (e.target.closest?.('button')) return; if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); $('#b-push').click(); } });

paint();
R = await import('../lib/rapier.js'); await R.init();
const q = new URLSearchParams(location.hash.slice(1)); if ([0.72, 1, 1.4].includes(+q.get('g'))) { gap = +q.get('g'); $$('#gaps button').forEach((b) => b.setAttribute('aria-pressed', String(+b.dataset.v === gap))); }
if (q.get('d') && /^[0-9a-z.]+$/.test(q.get('d'))) { strokes = q.get('d').split('.').map((s) => (s.match(/.{4}/g) || []).map((c) => V(clamp(dec(c.slice(0, 2)), -EDGE, EDGE), clamp(dec(c.slice(2)), -EDGE, EDGE)))); redraw(); overview(); } else load(SETS[q.get('p')] ? q.get('p') : 'spiral');
document.body.classList.add('ready');
window.__lab = { get n() { return doms.length; }, get fallen() { return fallen; }, get phase() { return phase; }, get speed() { return lastSpeed; }, get time() { return lastFall - runStart; }, load, push, setScale: (v) => { scale = v; }, get strokes() { return strokes.length; } };
