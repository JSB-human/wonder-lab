import * as THREE from '../lib/three.js';
import { $, $$, loop, clamp, lerp, damp, rng, reduced, audio, haptic } from '../lib/kit.js';
import { fx } from '../lib/fx.js';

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
const hemi = new THREE.HemisphereLight(0xdfeaff, 0xb07a45, 0.55); scene.add(sun, hemi);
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
{ const n = geo.attributes.normal, f = new Float32Array(n.count); for (let i = 0; i < n.count; i++) f[i] = n.getX(i) < -0.6 ? 1 : n.getX(i) > 0.6 ? 0.4 : 0; geo.setAttribute('face', new THREE.BufferAttribute(f, 1)); }
const glow = new THREE.InstancedBufferAttribute(new Float32Array(MAXN * 2), 2); geo.setAttribute('glow', glow); // x 빛, y 넘어지고 나면 앞면에도 색
const dm = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.62, specularIntensity: 0.45 });
dm.onBeforeCompile = (s) => {
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float face;attribute vec2 glow;varying float vFace;varying vec2 vGlow;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvFace=face;vGlow=glow;');
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vFace;varying vec2 vGlow;').replace('#include <color_fragment>', 'diffuseColor.rgb=mix(vec3(.90,.84,.72),vColor.rgb,vFace>.5?1.:vFace>.2?vGlow.y:0.);').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=(vColor.rgb*1.5+vec3(.10,.06,.02))*vGlow.x;');
};
const mesh = new THREE.InstancedMesh(geo, dm, MAXN); mesh.castShadow = mesh.receiveShadow = true; mesh.count = 0; mesh.frustumCulled = false;
mesh.setColorAt(0, new THREE.Color(1, 1, 1)); scene.add(mesh);
const ruler = new THREE.Mesh(new THREE.BoxGeometry(0.5, 1.6, 22), new THREE.MeshStandardMaterial({ color: 0x8a3b26, roughness: 0.5 })); ruler.castShadow = true; ruler.visible = false; scene.add(ruler);

/* 놋쇠 종: 줄이 끝나는 자리에 놓인다 */
const brass = new THREE.MeshStandardMaterial({ color: 0xe0a93c, metalness: 0.92, roughness: 0.22, envMapIntensity: 3.2 }), dark = new THREE.MeshStandardMaterial({ color: 0x3a1f14, roughness: 0.5 });
const dome = new THREE.LatheGeometry([[0, 0.98], [0.3, 0.95], [0.6, 0.8], [0.82, 0.52], [0.92, 0.2], [1.0, 0.08], [1.0, 0.0]].reverse().map(([x, y]) => new THREE.Vector2(x, y)), 40), foot = new THREE.CylinderGeometry(1.06, 1.14, 0.2, 40), knob = new THREE.SphereGeometry(0.17, 20, 14);
const bellBox = new THREE.Group(); scene.add(bellBox);
function putBell(d, i, s) {
  const x = d.x + Math.cos(d.a) * 2.98, z = d.z - Math.sin(d.a) * 2.98; if (doms.some((o) => Math.hypot(o.x - x, o.z - z) < s + 0.75)) return;
  const g = new THREE.Group(), top = new THREE.Group(), a = new THREE.Mesh(dome, brass), k = new THREE.Mesh(knob, brass), b = new THREE.Mesh(foot, dark); k.position.y = 1.08; top.add(a, k); top.position.y = 0.2; b.position.y = 0.1; for (const m of [a, k, b]) m.castShadow = m.receiveShadow = true;
  g.add(top, b); g.position.set(x, 0, z); g.scale.setScalar(s); bellBox.add(g); d.bell = { g, top, i, hit: 0, x, z };
}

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
    for (const [dz, spread] of [[9, 8], [9, 4.1], [8, 2.05]]) tips = tips.flatMap((t) => [-1, 1].map((s) => { const e = seg(t.x + s * 0.54, t.z - g * 0.95, t.x + s * spread, t.z - dz, t.d); e.last = out.at(-1); return e; })); tips.sort((a, b) => a.x - b.x).forEach((t, i) => { t.last.tip = i; });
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
let simT = 0, fallen = 0, quiet = 0, front = null, runStart = 0, lastFall = 0, lastSpeed = 0, riseT = 0, userCam = false, pushAt = 0, order = [], intro = null, show = null, dim = 0, tick = 0;
const m4 = new THREE.Matrix4(), qq = new THREE.Quaternion(), vv = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1), Y = new THREE.Vector3(0, 1, 0);

function setPose(i, x, y, z, q, s = 1) { m4.compose(vv.set(x, y, z), q, one.set(s, s, s)); mesh.setMatrixAt(i, m4); one.set(1, 1, 1); }
function build() {
  if (!R) return;
  world?.free(); world = new R.World({ x: 0, y: -G, z: 0 }); world.timestep = 1 / 240; world.numSolverIterations = 6;
  world.createCollider(R.ColliderDesc.cuboid(200, 1, 200).setTranslation(0, -1, 0).setFriction(0.55).setRestitution(0.05));
  bodies = doms.map((d, i) => {
    qq.setFromAxisAngle(Y, d.a); d.fell = 0; d.x0 = d.x; d.z0 = d.z; d.bell = null; glow.setXY(i, 0, 0);
    const b = world.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(d.x, H / 2 + 0.002, d.z).setRotation({ x: qq.x, y: qq.y, z: qq.z, w: qq.w }).setSleeping(true).setCcdEnabled(false));
    world.createCollider(R.ColliderDesc.cuboid(T / 2, H / 2, W / 2).setFriction(0.32).setRestitution(0.08).setDensity(1), b);
    setPose(i, d.x, H / 2, d.z, qq); mesh.setColorAt(i, d.col || (SETS[setKey]?.color || SUNSET)(d.c ?? i / Math.max(1, doms.length - 1)));
    return b;
  });
  bellBox.clear(); if (setKey === 'tree') for (const d of doms) { if (d.tip != null) putBell(d, d.tip, 0.62); } else if (setKey === 'free') { for (const d of doms) if (d.tip != null) putBell(d, 2 + d.tip * 2, 0.8); } else if (setKey === 'spiral') putBell(doms.at(-1), 4, 0.95);
  glow.needsUpdate = true; intro = show = null; kin = null; ruler.visible = !!SETS[setKey]?.ruler;
  if (ruler.visible) {
    qq.setFromAxisAngle(Y, -0.09); kin = world.createRigidBody(R.RigidBodyDesc.kinematicPositionBased().setTranslation(-14.6, 1.5, 0).setRotation({ x: qq.x, y: qq.y, z: qq.z, w: qq.w }));
    world.createCollider(R.ColliderDesc.cuboid(0.25, 0.8, 11).setFriction(0.1), kin); ruler.position.set(-14.6, 1.5, 0); ruler.quaternion.copy(qq);
  }
  mesh.count = doms.length; mesh.instanceMatrix.needsUpdate = true; if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  simT = fallen = quiet = lastFall = 0; front = null; phase = 'ready'; order = []; paint();
}
function load(key) {
  setKey = key; strokes = []; doms = SETS[key].make(gap).slice(0, MAXN); build(); setDrawing(false); overview(); if (!reduced()) { intro = { t: 0 }; tick = 0; }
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
    if (doms.length) doms.at(-1).tip = strokes.indexOf(s) % 5;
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
  stroke.push(p); const n = doms.length; redraw(); if (doms.length > n) { click(doms.length, 0.12); if (doms.length % 4 === 0) audio.tone({ freq: freq(72 + [0, 2, 4, 7, 9][(doms.length >> 2) % 5] + 12 * Math.min(1, doms.length >> 6)), dur: 0.35, gain: 0.07, send: 0.3 }); haptic(4); }
});
addEventListener('pointerup', (e) => {
  const tap = downAt && Math.hypot(e.clientX - downAt[0], e.clientY - downAt[1]) < 6; downAt = null;
  if (stroke) { if (stroke.length < 2) strokes.pop(); stroke = null; }
  if (tap && e.target === renderer.domElement) {
    const p = table(e); if (drawing || !doms.length || phase === 'rise') return; const left = doms.some((d) => !d.fell); fx.ring(e.clientX, e.clientY, { color: '#fff3d0', r: 66, width: 4 });
    cast(e); const h = ray.intersectObject(mesh)[0]; let best = h && !doms[h.instanceId].fell ? h.instanceId : -1; const bl = p && doms.find((d) => d.bell && Math.hypot(d.bell.x - p.x, d.bell.z - p.z) < 1.5); if (best < 0 && bl) return ring(bl.bell); // 종은 언제든 울려 볼 수 있다
    if (best < 0 && phase === 'ready') best = 0; else if (best < 0 && p) { let bd = phase === 'done' ? 5 : 1e9; doms.forEach((d, i) => { const l = Math.hypot(d.x0 - p.x, d.z0 - p.z); if (!d.fell && l < bd) { bd = l; best = i; } }); }
    if (best >= 0 && !(kin && phase !== 'ready')) push(best, true); else if (phase === 'done') stand(); else if (left) click(3, 0.1);
  }
});
controls.addEventListener('start', () => { userCam = true; });

/* ---------- 넘어뜨리기 ---------- */
function push(i = 0, both = false) {
  if (!doms.length || phase === 'rise') return;
  audio.ensure(); if (intro) { intro = null; doms.forEach((d, k) => setPose(k, d.x, H / 2, d.z, qq.setFromAxisAngle(Y, d.a))); mesh.instanceMatrix.needsUpdate = true; }
  const fresh = phase === 'ready'; if (phase !== 'run') { phase = 'run'; userCam = false; if (fresh) { runStart = simT; order = []; } }
  quiet = 0; pushAt = simT; haptic(12); audio.noise({ dur: 0.16, gain: 0.09, freq: 500, slideTo: 1500, q: 0.8 }); click(0, 0.2);
  if (kin) return paint();
  const shove = (k, s) => { const d = doms[k], b = bodies[k]; b.wakeUp(); b.applyImpulseAtPoint({ x: Math.cos(d.a) * b.mass() * 7 * s, y: 0, z: -Math.sin(d.a) * b.mass() * 7 * s }, { x: d.x, y: H * 0.95, z: d.z }, true); };
  shove(i, 1); const o = doms[i - 1], d = doms[i]; if (both && o && !o.fell && Math.hypot(o.x - d.x, o.z - d.z) < gap * 1.7) shove(i - 1, -1); // 가운데를 누르면 양쪽으로 번진다
  paint();
}
function stand() { phase = 'rise'; riseT = 0; tick = 0; show = null; haptic(8); doms.forEach((d, i) => { const p = bodies[i].translation(), q = bodies[i].rotation(); d.from = [new THREE.Vector3(p.x, p.y, p.z), new THREE.Quaternion(q.x, q.y, q.z, q.w)]; d.delay = (i / doms.length) * 0.5; }); paint(); }

// 넘어지는 순서대로 '환희의 송가'(베토벤, 1824) 첫 악구가 한 음씩 나온다. 숫자는 도미노 개수(음 길이).
const E4 = 64, F4 = 65, G4 = 67, D4 = 62, C4 = 60;
const ODE = [[E4, 8], [E4, 8], [F4, 8], [G4, 8], [G4, 8], [F4, 8], [E4, 8], [D4, 8], [C4, 8], [C4, 8], [D4, 8], [E4, 8], [E4, 12], [D4, 4], [D4, 16], [E4, 8], [E4, 8], [F4, 8], [G4, 8], [G4, 8], [F4, 8], [E4, 8], [D4, 8], [C4, 8], [C4, 8], [D4, 8], [E4, 8], [D4, 12], [C4, 4], [C4, 16]];
const NOTE = new Map(); { let n = 0; for (const [p, l] of ODE) { NOTE.set(n, p); n += l; } NOTE.len = n; }
const freq = (m) => 440 * 2 ** ((m - 69) / 12);
let lastClick = 0, fallT5 = 0;
function click(n, g = 0.07, pan = 0) {
  const t = audio.now; if (!audio.ctx || t - lastClick < 0.012) return; lastClick = t;
  const up = 1 + 0.9 * clamp(n / Math.max(60, doms.length)); // 줄을 따라갈수록 나무 소리가 높아진다
  audio.noise({ dur: 0.028, gain: g, freq: (1700 + (n * 37 % 500)) * up, q: 2.2, pan }); audio.tone({ freq: (560 + (n * 53 % 90)) * up, dur: 0.045, gain: g * 0.7, type: 'triangle', pan });
}
function onFall(i) {
  const n = fallen++; lastFall = simT; doms[i].hot = 1; if (n % 14 === 0) haptic(4); if (doms[i].bell) ring(doms[i].bell); if (n === 5) fallT5 = simT; order.push(i); front = front || new THREE.Vector3(doms[i].x, 0, doms[i].z);
  const pan = clamp(doms[i].x / 18, -0.8, 0.8); click(n, 0.12, pan);
  const k = kin ? undefined : NOTE.get(n % NOTE.len);
  if (k) { audio.tone({ freq: freq(k + 12), dur: 0.8, gain: 0.2, type: 'sine', send: 0.4, pan }); audio.tone({ freq: freq(k + 24) * 1.99, dur: 0.14, gain: 0.05, pan }); audio.tone({ freq: freq(k + 12) * 2, dur: 0.3, gain: 0.05, type: 'triangle', pan }); }
  if (kin ? n % 24 === 0 : n % 32 === 0) audio.tone({ freq: freq(kin ? 48 + [0, 2, 4, 7, 9][(n / 24 | 0) % 5] : [48, 43, 45, 43][(n >> 5) % 4]), dur: 1.1, gain: 0.15, type: 'triangle', cutoff: 700, send: 0.2 });
}
/** 화면 위 자리 */
const scr = (x, y, z) => { const p = new THREE.Vector3(x, y, z).project(camera); return [(p.x + 1) / 2 * innerWidth, (1 - p.y) / 2 * innerHeight]; };
function ring(b) {
  b.hit = 1; const m = 79 + [0, 2, 4, 5, 7, 9, 11, 12][b.i % 8], one1 = setKey !== 'tree', at = audio.now + 0.05, pan = clamp(b.x / 14, -0.8, 0.8); haptic(one1 ? [20, 40, 20] : 10);
  for (const [r, g, d] of [[1, 0.24, 2.6], [2.76, 0.09, 1.3], [5.4, 0.05, 0.5], [0.5, 0.07, 1.8]]) audio.tone({ freq: freq(m) * r, at, dur: d, gain: g * (one1 ? 1 : 0.6), send: 0.6, pan });
  const [x, y] = scr(b.x, 1, b.z); fx.ring(x, y, { color: '#ffe08a', r: one1 ? 150 : 70, width: one1 ? 6 : 4, life: 0.7 }); fx.burst(x, y, setKey === 'tree' ? { kind: 'petal', colors: ['#ffc9d8', '#ff9fbb', '#fff1f4'], n: 10, power: 0.8 } : { kind: 'star', colors: ['#ffe08a', '#fff6d8', '#f0a541'], n: 22, power: 1.1 });
}
/** 다 넘어진 뒤: 배치마다 다른 마무리. 도미노 하나의 높이·크기·빛을 돌려준다 */
const thump = (t) => { let v = 0; for (const s of [0.15, 0.5, 1.45, 1.8]) { const k = (t - s) / 0.34; if (k > 0 && k < 1) v = Math.max(v, Math.sin(k * Math.PI)); } return v; };
function delay(d, i) { const r = d.rank; return setKey === 'picture' ? Math.hypot(d.x0 - 1.5, d.z0 - 0.2) * 0.085 : setKey === 'tree' ? r * 1.2 : (1 - r) * 1.5; }
function finale(dt) {
  const t0 = show.t; show.t += dt; const t = show.t; if (t > 3.6 && show.end) return; if (t > 3.6) show.end = 1;
  const heart = setKey === 'heart', b = heart ? thump(t) : 0; if (heart) for (const s of [0.15, 0.5, 1.45, 1.8]) if (t0 < s && t >= s) { audio.tone({ freq: 74, slideTo: 40, dur: 0.3, gain: 0.5 }); audio.noise({ dur: 0.06, gain: 0.1, band: 'lowpass', freq: 300 }); haptic(24); const [x, y] = scr(0, 0, -2); fx.ring(x, y, { color: '#ff8d96', r: 190, width: 6, life: 0.7 }); }
  doms.forEach((d, i) => {
    const p = bodies[i].translation(), q = bodies[i].rotation(); qq.set(q.x, q.y, q.z, q.w);
    if (heart) { const s = 1 + b * 0.1; setPose(i, p.x * s, p.y + b * 0.5, (p.z + 2) * s - 2, qq); d.lit = 0.22 + b * 0.8; return; }
    const k = (t - 0.12 - delay(d, i)) / 0.5; if (k <= 0) { d.lit = 0.12; setPose(i, p.x, p.y, p.z, qq); return; } const h = k < 1 ? Math.sin(k * Math.PI) : 0; if (k < 1) qq.multiply(q2.setFromAxisAngle(Z, -6.2832 * (k * k * (3 - 2 * k)))); d.lit = Math.max(0.26, h * 1.1); setPose(i, p.x, p.y + h * 2.1, p.z, qq);
  });
  mesh.instanceMatrix.needsUpdate = true;
  if (!heart) { const n = Math.floor((t - 0.12) / 0.105); if (n !== tick && n >= 0 && n < 16) { tick = n; audio.tone({ freq: freq(67 + [0, 2, 4, 7, 9][n % 5] + 12 * (n / 5 | 0)), dur: 0.6, gain: 0.1, send: 0.5, pan: Math.sin(n) * 0.6 }); click(n * 12, 0.1); } }
}

/* ---------- 카메라 ---------- */
const want = { t: new THREE.Vector3(), p: new THREE.Vector3() };
const fc = new THREE.PerspectiveCamera(36, 1, 0.5, 400), box4 = [V(-15, -12), V(15, -12), V(15, 14), V(-15, 14)];
/** 지금 배치가 글자와 단추 사이 빈 곳에 꽉 차는 자리를 찾는다 */
function frame() {
  const w = innerWidth, h = innerHeight, por = w < h, pic = setKey === 'picture', side = h <= 500 && w >= 600, dir = (por ? new THREE.Vector3(0, 100, pic ? 26 : 50) : pic ? new THREE.Vector3(3, 44, 30) : new THREE.Vector3(-6, 40, 40)).normalize();
  const r = (q) => $(q).getBoundingClientRect(), top = por || (w <= 900 && !side) ? r('#sets').bottom + 6 : side ? 60 : 84, bot = r('.bar').top - (por ? 8 : 14), m = por ? 12 : 40, pts = doms.length ? doms.map((d) => V(d.x0 ?? d.x, d.z0 ?? d.z)) : box4.slice(); for (const d of doms) { if (d.bell) pts.push(V(d.bell.x, d.bell.z)); pts.push(V((d.x0 ?? d.x) + Math.cos(d.a) * 1.9, (d.z0 ?? d.z) - Math.sin(d.a) * 1.9)); } if (pic) pts.push(V(-14.8, 0));
  const t = new THREE.Vector3(), el = Math.asin(dir.y); let D = 80; fc.aspect = w / h; fc.updateProjectionMatrix();
  for (let k = 0; k < 12; k++) {
    fc.position.copy(dir).multiplyScalar(D).add(t); fc.lookAt(t); fc.updateMatrixWorld(); let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    for (const p of pts) for (const Y1 of [0, H]) { vv.set(p.x, Y1, p.z).project(fc); const x = (vv.x + 1) / 2 * w, y = (1 - vv.y) / 2 * h; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    const ppu = h / (2 * Math.tan(Math.PI / 10) * D); t.x += ((x0 + x1) / 2 - w / 2) / ppu; t.z += ((y0 + y1) / 2 - (top + bot) / 2) / ppu / Math.sin(el); D = clamp(D * Math.max((x1 - x0 + 14) / (w - 2 * m), (y1 - y0 + 14) / Math.max(80, bot - top)), 26, 145);
  }
  return { t, p: dir.multiplyScalar(D).add(t) };
}
function overview(snap) { Object.assign(want, frame()); userCam = false; if (snap || reduced()) { controls.target.copy(want.t); camera.position.copy(want.p); } }
function resize() { renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); }
addEventListener('resize', () => { resize(); if (!userCam) overview(); }); resize(); overview(true);

/* ---------- 화면 글자 ---------- */
const CM = 2.4; // 1단위 = 2.4cm
function paint() {
  const n = doms.length;
  $('#stat').textContent = !R ? '도미노를 꺼내는 중이에요.' : !n ? '책상 위를 끌어 길을 그려 보세요.' : phase === 'run' ? `${n}개 중 ${fallen}개 넘어짐` : phase === 'done' ? (fallen === n ? (innerWidth <= 900 ? `모두 ${(lastFall - runStart).toFixed(1)}초. 누르면 다시 서요.` : `${n}개 모두 ${(lastFall - runStart).toFixed(1)}초 만에 넘어졌어요.${lastSpeed ? ` 초속 ${Math.round(lastSpeed)}cm.` : ''} 누르면 다시 서요.`) : `${n - fallen}개가 남았어요. 남은 도미노를 누르세요.`) : drawing ? `${n}개. 다 그렸으면 ‘밀기’를 누르세요.` : `도미노 ${n}개. 아무 데나 톡 누르세요.`;
  $('#b-push').textContent = phase === 'done' ? '다시 세우기' : '밀기'; $('#b-push').disabled = !R || !n || phase === 'run' || phase === 'rise';
  $('#b-undo').disabled = !strokes.length; $('#b-clear').disabled = !n;
}
function setDrawing(on) { drawing = on; document.body.classList.toggle('drawing', on); $('#b-draw').setAttribute('aria-pressed', String(on)); controls.mouseButtons.LEFT = on ? null : THREE.MOUSE.ROTATE; controls.mouseButtons.RIGHT = THREE.MOUSE.ROTATE; controls.touches.ONE = on ? null : THREE.TOUCH.ROTATE; controls.touches.TWO = THREE.TOUCH.DOLLY_ROTATE; if (on && phase === 'done') build(); if (on) { userCam = false; want.t.set(0, 0, innerWidth < innerHeight ? 2 : 0); want.p.set(0, innerWidth < innerHeight ? 104 : 62, 12); } paint(); }

/* ---------- 매 프레임 ---------- */
function step() {
  if (kin) { const k = clamp((simT - pushAt) * 9, 0, 5.2) - 14.6; kin.setNextKinematicTranslation({ x: k, y: 1.5, z: 0 }); ruler.position.x = k; }
  world.step(); simT += world.timestep;
}
const DAY = new THREE.Color(0xd9c3a0), DUSK = new THREE.Color(0x2a1c14), Z = new THREE.Vector3(0, 0, 1), q2 = new THREE.Quaternion();
/** 도미노가 넘어지는 동안 방이 어두워지고, 넘어진 자리에 불이 들어온다 */
function mood(dt, time) {
  const on = phase === 'run' || (phase === 'done' && show && show.t < 3.4); dim = damp(dim, on ? 1 : 0, on ? 3.2 : 1.8, dt); document.body.classList.toggle('dusk', dim > 0.5);
  sun.intensity = lerp(3.4, 0.55, dim); hemi.intensity = lerp(0.55, 0.2, dim); scene.environmentIntensity = lerp(0.3, 0.1, dim); scene.background.copy(DAY).lerp(DUSK, dim); scene.fog.color.copy(scene.background);
  const f = Math.exp(-dt * 2.2 * Math.max(0.6, scale * 2)); for (let i = 0; i < doms.length; i++) { const d = doms[i]; d.hot = (d.hot || 0) * f; let g = d.hot * 2.1; if (d.fell) g = Math.max(g, 0.32 * dim, show ? (d.lit || 0) * Math.max(dim, 0.25) : 0); if (phase === 'ready' && !intro && !kin && !drawing && i < 5) g = Math.max(g, (0.5 + 0.5 * Math.sin(time * 4 - i * 0.7)) * 0.6 * (1 - i / 6)); glow.setXY(i, g, d.fell && phase !== 'rise' && !kin ? 1 : 0); }
  glow.needsUpdate = true;
  for (const g of bellBox.children) { const d = doms.find((o) => o.bell?.g === g); if (!d) continue; const b = d.bell; if (b.hit > 0.001) { b.hit *= Math.exp(-dt * 2.4); g.children[0].rotation.set(Math.sin(time * 38) * 0.13 * b.hit, 0, Math.cos(time * 34) * 0.13 * b.hit); } }
  brass.emissive.setRGB(0.5 * dim, 0.3 * dim, 0.06 * dim);
}
let acc = 0, uiT = 0;
loop({
  render(_, dt, time) {
    if (intro && phase === 'ready') {
      intro.t += dt; const n = doms.length; let live = false; for (let i = 0; i < n; i++) { const d = doms[i], k = clamp((intro.t - i / n * 0.95) / 0.34), e = 1 - (1 - k) ** 2, b = k >= 1 ? 0 : Math.abs(Math.cos(k * Math.PI * 1.5)) * (1 - k); if (k < 1) live = true; setPose(i, d.x, H / 2 + b * 6, d.z, qq.setFromAxisAngle(Y, d.a), Math.max(0.001, Math.min(1, e * 1.6))); }
      mesh.instanceMatrix.needsUpdate = true; const s = Math.floor(intro.t / 0.08); if (s !== tick && s < 13) { tick = s; click(s * 16, 0.07); } if (!live) intro = null;
    }
    if (show && phase === 'done') finale(dt);
    if (phase === 'run') {
      const last = !kin && doms.length > 40 && fallen >= doms.length - 7 && fallen < doms.length; // 마지막 몇 개는 숨죽이고 천천히
      acc += dt * scale * (last ? 0.4 : 1); let n = 0; while (acc >= 1 / 240 && n < 12) { step(); acc -= 1 / 240; n++; } if (n === 12) acc = 0;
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
      if (phase === 'run' && !userCam && front && !kin && !reduced() && doms.length > 40) { const f = frame(); want.t.copy(front).multiplyScalar(0.72); want.p.copy(f.p).sub(f.t).multiplyScalar(last && !['tree', 'heart'].includes(setKey) ? 0.3 : 0.46).add(want.t); }
    } else if (phase === 'rise') {
      riseT += dt; let done = true; const s = Math.floor(riseT / 0.07); if (s !== tick && s < 12) { tick = s; click(s * 18, 0.1); }
      doms.forEach((d, i) => { const k = clamp((riseT - d.delay) / 0.45), e = 1 - (1 - k) ** 3; if (k < 1) done = false; const q = new THREE.Quaternion().setFromAxisAngle(Y, d.a); qq.copy(d.from[1]).slerp(q, e); vv.set(d.x0, H / 2, d.z0); const p = d.from[0].clone().lerp(vv, e); p.y += Math.sin(k * Math.PI) * 0.9; setPose(i, p.x, p.y, p.z, qq); });
      mesh.instanceMatrix.needsUpdate = true; if (done) build();
    }
    if (!userCam) { const r = phase === 'run' ? 1.9 : 3.8; for (const a of ['x', 'y', 'z']) { controls.target[a] = damp(controls.target[a], want.t[a], r, dt); camera.position[a] = damp(camera.position[a], want.p[a], r, dt); } }
    mood(dt, time); controls.update(); const far = camera.position.length(); scene.fog.near = far + 30; scene.fog.far = far + 140;
    uiT += dt; if (uiT > 0.08 && phase === 'run') { uiT = 0; paint(); }
    renderer.render(scene, camera);
  }
});
function finish() {
  phase = 'done'; lastSpeed = 0;
  if (!kin && !['tree', 'heart'].includes(setKey) && order.length > 12) { let L = 0; for (let k = 6; k < order.length; k++) { const a = doms[order[k - 1]], b = doms[order[k]]; L += Math.hypot(a.x - b.x, a.z - b.z); } const t = doms.length && lastFall - fallT5; if (t > 0) lastSpeed = (L * CM) / t; }
  overview(); paint();
  if (fallen === doms.length && fallen > 8 && !reduced()) { order.forEach((i, k) => { doms[i].rank = k / Math.max(1, order.length - 1); }); show = { t: 0 }; tick = -1; if (setKey === 'tree' || setKey === 'heart') setTimeout(() => fx.cheer({ kind: 'petal', colors: setKey === 'tree' ? ['#ffc9d8', '#ff9fbb', '#fff1f4', '#cfe08a'] : ['#ff8d96', '#e8485c', '#ffd9d2'], n: 70, sound: false }), 500); }
  if (fallen === doms.length && fallen > 20) { [0, 4, 7, 12].forEach((s, k) => audio.tone({ freq: freq(72 + s), at: audio.now + k * 0.07, dur: 1.4, gain: 0.12, send: 0.6 })); haptic(30); window.WonderLab?.record({ score: fallen }, (p, n) => n.score > (p.score || 0)); }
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
  history.replaceState(null, '', `#${h}&g=${gap}`); window.WonderLab?.share({ title: '도미노 책상', text: `도미노 ${doms.length}개를 세웠어요. 한번 밀어 보세요.` });
};
addEventListener('keydown', (e) => { if (e.target.closest?.('button')) return; if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); $('#b-push').click(); } });

paint();
R = await import('../lib/rapier.js'); await R.init();
const q = new URLSearchParams(location.hash.slice(1)); if ([0.72, 1, 1.4].includes(+q.get('g'))) { gap = +q.get('g'); $$('#gaps button').forEach((b) => b.setAttribute('aria-pressed', String(+b.dataset.v === gap))); }
if (q.get('d') && /^[0-9a-z.]+$/.test(q.get('d'))) { strokes = q.get('d').split('.').map((s) => (s.match(/.{4}/g) || []).map((c) => V(clamp(dec(c.slice(0, 2)), -EDGE, EDGE), clamp(dec(c.slice(2)), -EDGE, EDGE)))); redraw(); overview(); } else load(SETS[q.get('p')] ? q.get('p') : 'spiral');
document.body.classList.add('ready');
window.__lab = { scr, doms: () => doms, get dim() { return dim; }, get show() { return show?.t || 0; }, get bells() { return bellBox.children.length; }, get n() { return doms.length; }, get fallen() { return fallen; }, get phase() { return phase; }, get speed() { return lastSpeed; }, get time() { return lastFall - runStart; }, load, push, setScale: (v) => { scale = v; }, get strokes() { return strokes.length; } };
