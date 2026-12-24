/* 금고실: 빗장 열 개가 달린 둥근 문, 다이얼, 손전등, 도둑. 그림만 맡고 비밀번호는 알지 못한다. */
import * as THREE from '../lib/three.js';
import { clamp, lerp, damp, rng, reduced, fitCanvas } from '../lib/kit.js';

const TAU = Math.PI * 2, BOLTS = 10;

function tex(w, h, draw, { srgb = true, rep } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...rep); } return t;
}
/** 둥글게 깎은 쇠: 원뿔 그러데이션 + 동심원 결 */
const turned = (base, lobes, amp, seed) => tex(1024, 1024, (g, w) => {
  const r = rng(seed), m = w / 2, cg = g.createConicGradient(0.5, m, m), N = 72;
  for (let i = 0; i <= N; i++) { const a = i / N * TAU, k = Math.sin(a * lobes / 2) ** 8 * amp + Math.sin(a * 7 + 1) * 0.02; const v = base.map((c) => clamp(c * (0.74 + k), 0, 255) | 0); cg.addColorStop(i / N, `rgb(${v})`); }
  g.fillStyle = cg; g.fillRect(0, 0, w, w); g.lineWidth = 1;
  for (let R = 2; R < m * 1.42; R += 1.3) { g.strokeStyle = r() > 0.5 ? `rgba(255,255,255,${r() * 0.1})` : `rgba(0,0,0,${r() * 0.13})`; g.beginPath(); g.arc(m, m, R, 0, TAU); g.stroke(); }
  for (let i = 0; i < 70; i++) { const a = r() * TAU, d = r() * m, l = 8 + r() * 46; g.strokeStyle = `rgba(255,255,255,${r() * 0.13})`; g.beginPath(); g.moveTo(m + Math.cos(a) * d, m + Math.sin(a) * d); g.lineTo(m + Math.cos(a) * d + (r() - 0.5) * l, m + Math.sin(a) * d + (r() - 0.5) * l); g.stroke(); }
});

export function makeScene(canvas, frame) {
  let ready;
  let R; try { R = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); } catch { return null; }
  R.toneMapping = THREE.ACESFilmicToneMapping; R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFShadowMap;
  const S = new THREE.Scene(), cam = new THREE.PerspectiveCamera(26, 1, 0.5, 60);
  S.background = new THREE.Color(0x0c1513);
  const pm = new THREE.PMREMGenerator(R); S.environment = pm.fromScene(new THREE.RoomEnvironment(), 0.03).texture; S.environmentIntensity = 0.3; pm.dispose();

  const M = (o) => new THREE.MeshStandardMaterial(o), rand = rng(9);
  const steel = M({ color: 0xaab4b6, metalness: 0.95, roughness: 0.32 }), dark = M({ color: 0x3f4a4c, metalness: 0.85, roughness: 0.48 }), chrome = M({ color: 0xe6ecec, metalness: 1, roughness: 0.14 });
  const brass = M({ color: 0xc99a46, metalness: 0.95, roughness: 0.27 }), black = M({ color: 0x0c0f0e, metalness: 0.3, roughness: 0.5, envMapIntensity: 0.4 });
  const face = M({ map: turned([214, 224, 224], 4, 0.5, 3), metalness: 0.9, roughness: 0.4, color: 0xb9c6c4 });
  const mesh = (geo, mat, p, parent = S, shadow = true) => { const m = new THREE.Mesh(geo, mat); if (p) m.position.set(...p); m.castShadow = m.receiveShadow = shadow; parent.add(m); return m; };
  const disc = (r, d, mat, z, parent, seg = 96) => { const m = mesh(new THREE.CylinderGeometry(r, r, d, seg), mat, [0, 0, z], parent); m.rotation.x = Math.PI / 2; return m; };
  const lathe = (pts, mat, parent, seg = 128) => { const m = mesh(new THREE.LatheGeometry(pts.map(([r, z]) => new THREE.Vector2(r, z)), seg), mat, null, parent); m.rotation.x = Math.PI / 2; return m; };

  /* 벽: 칠한 철판과 리벳 */
  const wallMap = tex(1024, 1024, (g, w) => {
    g.fillStyle = '#3e5a50'; g.fillRect(0, 0, w, w);
    for (let i = 0; i < 9000; i++) { const v = rand(); g.fillStyle = v > 0.5 ? `rgba(190,215,190,${rand() * 0.055})` : `rgba(8,22,18,${rand() * 0.09})`; g.fillRect(rand() * w, rand() * w, 1 + rand() * 5, 1 + rand() * 3); }
    for (let i = 0; i < 26; i++) { const x = rand() * w, y = rand() * w, l = 60 + rand() * 280, gr = g.createLinearGradient(0, y, 0, y + l); gr.addColorStop(0, `rgba(20,26,18,${0.08 + rand() * 0.14})`); gr.addColorStop(1, 'rgba(20,26,18,0)'); g.fillStyle = gr; g.fillRect(x, y, 2 + rand() * 12, l); }
    g.fillStyle = 'rgba(4,14,11,.75)'; g.fillRect(0, 0, w, 7); g.fillRect(0, 0, 7, w); g.fillStyle = 'rgba(190,225,200,.2)'; g.fillRect(0, 7, w, 3); g.fillRect(7, 0, 3, w);
  }, { rep: [1, 1] });
  { const sh = new THREE.Shape([[-40, -30], [40, -30], [40, 30], [-40, 30]].map((p) => new THREE.Vector2(...p))); sh.holes.push(new THREE.Path().absarc(0, 0, 2.5, 0, TAU, true)); const g = new THREE.ShapeGeometry(sh, 64), uv = g.attributes.uv, p = g.attributes.position; for (let i = 0; i < uv.count; i++) uv.setXY(i, p.getX(i) / 3.5 + 0.5, p.getY(i) / 3.5 + 0.5); mesh(g, M({ map: wallMap, metalness: 0.25, roughness: 0.6 }), [0, 0, -0.16]).castShadow = false; }
  const riv = new THREE.InstancedMesh(new THREE.SphereGeometry(0.055, 10, 6), M({ color: 0x56756a, metalness: 0.4, roughness: 0.45 }), 700), mx = new THREE.Matrix4(); let n = 0;
  for (let gx = -3; gx <= 3; gx++) for (let k = -21; k <= 21; k++) for (const flip of [0, 1]) for (const o of [0.16]) { const a = (gx + 0.5) * 3.5 + o, b = k * 0.5 + 0.25, x = flip ? b : a, y = flip ? a : b; if (Math.hypot(x, y) < 3.02 || n >= 700) continue; mx.makeScale(1, 1, 0.6).setPosition(x, y, -0.15); riv.setMatrixAt(n++, mx); }
  riv.count = n; riv.receiveShadow = true; S.add(riv);
  mesh(new THREE.TorusGeometry(2.74, 0.07, 10, 120), brass, [0, 0, -0.1]);

  /* 문틀 */
  lathe([[2.18, -1.6], [2.18, 0.02], [2.24, 0.12], [2.62, 0.12], [2.7, 0.04], [2.72, -0.16]], M({ color: 0x6b7a7b, metalness: 0.9, roughness: 0.38, side: THREE.DoubleSide }));
  const hex = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.065, 0.075, 0.08, 6), steel, 30); for (let i = 0; i < 30; i++) { const a = (i + 0.5) / 30 * TAU; mx.makeRotationX(Math.PI / 2).setPosition(Math.cos(a) * 2.63, Math.sin(a) * 2.63, 0.12); hex.setMatrixAt(i, mx); } hex.castShadow = hex.receiveShadow = true; S.add(hex);

  /* 금고 속: 비어 있다. 저장하지 않으니까 */
  const room = new THREE.Group(); S.add(room);
  const glow = M({ color: 0xb98a4a, emissive: 0x8a5316, emissiveIntensity: 0.35, roughness: 0.9, side: THREE.DoubleSide });
  const tun = mesh(new THREE.CylinderGeometry(2.17, 1.95, 2.4, 72, 1, true), M({ color: 0x8d7a55, emissive: 0x7a4a14, emissiveIntensity: 0.5, metalness: 0.5, roughness: 0.55, side: THREE.BackSide }), [0, 0, -1.3], room); tun.rotation.x = Math.PI / 2; tun.castShadow = false;
  mesh(new THREE.CircleGeometry(2, 64), glow, [0, 0, -2.45], room).castShadow = false;
  for (const y of [-0.92, 0.42]) mesh(new THREE.BoxGeometry(3.7, 0.07, 0.8), M({ color: 0x7c5a2a, metalness: 0.3, roughness: 0.5 }), [0, y, -2.05], room);
  const drawCard = (g, w, h) => {
    g.fillStyle = '#f7ecd0'; g.fillRect(0, 0, w, h); g.strokeStyle = '#a5762c'; g.lineWidth = 8; g.strokeRect(18, 18, w - 36, h - 36); g.fillStyle = '#33291b'; g.textAlign = 'center';
    g.font = '400 92px "Song Myung", "Noto Sans KR", serif'; g.fillText('비어 있어요', w / 2, 168); g.font = '700 46px "Noto Sans KR", sans-serif'; g.fillText('입력한 값은 어디에도', w / 2, 262); g.fillText('저장하지 않았어요', w / 2, 326);
  }, cardTex = tex(760, 408, drawCard), card = mesh(new THREE.PlaneGeometry(2.5, 1.34), new THREE.MeshBasicMaterial({ map: cardTex, toneMapped: false, color: 0xf6ecd6, transparent: true }), [0, -0.2, -1.55], room, false); card.renderOrder = 3;
  document.fonts?.load('92px "Song Myung"', '비어 있어요').then(() => { drawCard(cardTex.image.getContext('2d'), 760, 408); cardTex.needsUpdate = true; }).catch(() => {});
  card.rotation.x = -0.06;
  const roomLight = new THREE.PointLight(0xffc777, 0, 9, 1.6); roomLight.position.set(0, 1.1, -0.9); S.add(roomLight); room.visible = false;

  /* 문 */
  const door = new THREE.Group(); door.position.set(-2.16, 0, 0); S.add(door); const D = new THREE.Group(); D.position.x = 2.16; door.add(D);
  lathe([[0, -0.75], [1.72, -0.75], [1.8, -0.7], [1.8, -0.45], [1.98, -0.42], [1.98, -0.12], [2.15, -0.08], [2.15, 0.1], [2.1, 0.16], [1.9, 0.16]], M({ color: 0x8c9b9c, metalness: 0.92, roughness: 0.3 }), D);
  mesh(new THREE.RingGeometry(1.0, 1.92, 128, 1), face, [0, 0, 0.165], D);
  { const uv = D.children[1].geometry.attributes.uv, p = D.children[1].geometry.attributes.position; for (let i = 0; i < uv.count; i++) uv.setXY(i, p.getX(i) / 3.9 + 0.5, p.getY(i) / 3.9 + 0.5); }
  mesh(new THREE.TorusGeometry(1.93, 0.04, 10, 128), brass, [0, 0, 0.17], D); mesh(new THREE.TorusGeometry(1.06, 0.045, 10, 96), brass, [0, 0, 0.19], D);
  disc(1.05, 0.16, M({ map: turned([120, 134, 134], 6, 0.4, 5), metalness: 0.85, roughness: 0.4 }), 0.15, D);
  /* 빗장: 문을 가로질러 문틀의 구멍에 꽂힌다 */
  const bolts = [], lamps = [];
  for (let i = 0; i < BOLTS; i++) {
    const a = Math.PI / 2 - (i + 0.5) / BOLTS * TAU, g = new THREE.Group(), fr = new THREE.Group(); g.rotation.z = fr.rotation.z = a; D.add(g); S.add(fr);
    const rod = new THREE.Group(); g.add(rod); const c = mesh(new THREE.CylinderGeometry(0.125, 0.125, 0.92, 28), chrome, [0, 0, 0.36], rod); c.rotation.z = Math.PI / 2; const tip = mesh(new THREE.CylinderGeometry(0.125, 0.095, 0.05, 28), chrome, [0.485, 0, 0.36], rod); tip.rotation.z = Math.PI / 2; tip.rotation.y = Math.PI; const nut = mesh(new THREE.CylinderGeometry(0.155, 0.155, 0.09, 6), brass, [-0.42, 0, 0.36], rod); nut.rotation.z = Math.PI / 2;
    for (const x of [1.38, 1.74]) { mesh(new THREE.BoxGeometry(0.13, 0.42, 0.2), dark, [x, 0, 0.24], g); const ring = mesh(new THREE.TorusGeometry(0.155, 0.045, 10, 28), dark, [x, 0, 0.36], g); ring.rotation.y = Math.PI / 2; }
    mesh(new THREE.BoxGeometry(0.34, 0.5, 0.34), steel, [2.42, 0, 0.25], fr); const hole = mesh(new THREE.CylinderGeometry(0.155, 0.155, 0.02, 28), black, [2.245, 0, 0.36], fr); hole.rotation.z = Math.PI / 2;
    const lamp = mesh(new THREE.SphereGeometry(0.066, 16, 10), M({ color: 0x2c1a0c, emissive: 0xff7d12, emissiveIntensity: 0, roughness: 0.25 }), [2.42, 0, 0.44], fr); lamp.castShadow = false; mesh(new THREE.TorusGeometry(0.075, 0.018, 8, 20), brass, [2.42, 0, 0.43], fr);
    bolts.push({ rod, x: 0, v: 0, on: 0, hitAt: -9 }); lamps.push(lamp.material);
  }
  /* 손잡이 바퀴 */
  const wheel = new THREE.Group(); D.add(wheel); mesh(new THREE.TorusGeometry(0.72, 0.06, 14, 72), brass, [0, 0, 0.5], wheel);
  for (let i = 0; i < 5; i++) { const g = new THREE.Group(); g.rotation.z = i / 5 * TAU + 0.3; wheel.add(g); const s = mesh(new THREE.CylinderGeometry(0.04, 0.05, 0.62, 12), brass, [0.66, 0, 0.5], g); s.rotation.z = Math.PI / 2; mesh(new THREE.SphereGeometry(0.095, 20, 14), chrome, [1.0, 0, 0.5], g); }
  /* 다이얼 */
  const dial = new THREE.Group(); D.add(dial); disc(0.5, 0.24, black, 0.42, dial, 100);
  const kn = new THREE.InstancedMesh(new THREE.BoxGeometry(0.018, 0.05, 0.22), black, 80); for (let i = 0; i < 80; i++) { const a = i / 80 * TAU; mx.makeRotationZ(a + Math.PI / 2).setPosition(Math.cos(a) * 0.51, Math.sin(a) * 0.51, 0.42); kn.setMatrixAt(i, mx); } dial.add(kn);
  mesh(new THREE.CircleGeometry(0.47, 80), M({ map: tex(512, 512, (g, w) => {
    g.fillStyle = '#121514'; g.fillRect(0, 0, w, w); g.translate(w / 2, w / 2); g.fillStyle = '#f4efdc'; g.textAlign = 'center'; g.font = '700 40px Georgia, serif';
    for (let i = 0; i < 100; i++) { g.save(); g.rotate(i / 100 * TAU); const big = i % 10 === 0, mid = i % 5 === 0; g.fillRect(big ? -3 : -1.4, -248, big ? 6 : 2.8, big ? 36 : mid ? 27 : 17); if (big) g.fillText(i, 0, -172); g.restore(); }
  }), metalness: 0, roughness: 0.85, envMapIntensity: 0.15 }), [0, 0, 0.545], dial);
  { const k = lathe([[0.27, 0.54], [0.22, 0.6], [0.2, 0.8], [0.17, 0.86], [0, 0.87]], steel, dial, 40); k.castShadow = true; mesh(new THREE.BoxGeometry(0.03, 0.17, 0.02), M({ color: 0xb5321e, roughness: 0.5 }), [0, 0.09, 0.872], dial); }
  { const p = mesh(new THREE.ConeGeometry(0.075, 0.15, 3), M({ color: 0xc33a22, roughness: 0.4 }), [0, 0.57, 0.5], D); p.rotation.z = Math.PI; }
  /* 경첩 */
  for (const y of [-0.95, 0.95]) { mesh(new THREE.BoxGeometry(0.62, 0.42, 0.16), dark, [-2.5, y, 0.12]); mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.6, 24), steel, [-2.72, y, 0.26]); }

  /* 도둑 */
  const T = new THREE.Group(); S.add(T); const cloth = M({ color: 0x23292e, roughness: 0.95 }), stripe = M({ roughness: 0.95, map: tex(8, 256, (g, w, h) => { for (let i = 0; i < 16; i++) { g.fillStyle = i % 2 ? '#d9cfb4' : '#1b2126'; g.fillRect(0, i * 16, w, 16); } }, { rep: [1, 1] }) }), knit = M({ color: 0x7d2c22, roughness: 1 }), skin = M({ color: 0xb98565, roughness: 0.8 }), glove = M({ color: 0x15181a, roughness: 0.7 });
  lathe([[0, 1.0], [0.2, 1.0], [0.3, 0.9], [0.66, 0.72], [0.84, 0.4], [0.86, -0.4], [0.86, -1.0], [0.84, -1.8], [0.82, -2.6]], stripe, T, 40).rotation.set(0, 0, 0); T.children[0].scale.z = 0.62;
  const head = new THREE.Group(); head.position.set(0, 1.28, 0); T.add(head); mesh(new THREE.SphereGeometry(0.36, 32, 24), skin, null, head).scale.set(0.92, 1.05, 1); for (const s of [-1, 1]) mesh(new THREE.SphereGeometry(0.09, 14, 10), skin, [s * 0.34, -0.03, 0.02], head).scale.set(0.5, 1, 0.8);
  const hat = mesh(new THREE.SphereGeometry(0.385, 32, 20, 0, TAU, 0, Math.PI * 0.5), knit, [0, 0.04, 0], head); hat.scale.y = 1.12; const brim = mesh(new THREE.TorusGeometry(0.365, 0.062, 12, 40), knit, [0, 0.05, 0], head); brim.rotation.x = Math.PI / 2; mesh(new THREE.SphereGeometry(0.1, 16, 12), knit, [0, 0.5, 0], head);
  const limb = (r, mat) => { const m = mesh(new THREE.CylinderGeometry(r * 0.86, r, 1, 20), mat, null, S); m.userData.r = r; return m; };
  const up = limb(0.19, cloth), lo = limb(0.15, cloth), hand = mesh(new THREE.SphereGeometry(0.17, 20, 14), glove, null, S), elbow = mesh(new THREE.SphereGeometry(0.185, 20, 14), cloth, null, S), sho = mesh(new THREE.SphereGeometry(0.23, 20, 14), cloth, null, S);
  const fingers = [0, 1, 2].map((i) => mesh(new THREE.CapsuleGeometry(0.05, 0.16, 6, 10), glove, null, S));
  const UP = new THREE.Vector3(0, 1, 0), v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), v3 = new THREE.Vector3();
  const span = (m, a, b) => { m.position.copy(a).lerp(b, 0.5); v1.copy(b).sub(a); m.scale.y = v1.length(); m.quaternion.setFromUnitVectors(UP, v1.normalize()); };
  const up2 = limb(0.19, cloth), lo2 = limb(0.15, cloth), hand2 = mesh(new THREE.SphereGeometry(0.17, 20, 14), glove, null, S), elbow2 = mesh(new THREE.SphereGeometry(0.185, 20, 14), cloth, null, S), sho2 = mesh(new THREE.SphereGeometry(0.23, 20, 14), cloth, null, S);
  const crew = [up, lo, hand, elbow, sho, ...fingers, up2, lo2, hand2, elbow2, sho2];
  /* 얼굴은 뒤돌아볼 때만 보인다 */
  const ink = M({ color: 0x101214, roughness: 0.75 }), white = M({ color: 0xfffaf0, roughness: 0.35, emissive: 0x554f44 });
  const band = mesh(new THREE.SphereGeometry(0.368, 32, 14, 0, TAU, 1.27, 0.5), ink, null, head); band.scale.set(0.92, 1.05, 1);
  const eyes = [-1, 1].map((s) => { const g = new THREE.Group(); g.position.set(s * 0.125, 0.035, 0.315); head.add(g); mesh(new THREE.SphereGeometry(0.082, 18, 12), white, null, g, false).scale.set(0.86, 1.05, 0.55); const pu = mesh(new THREE.SphereGeometry(0.036, 12, 10), ink, [0, 0, 0.05], g, false); return { g, pu }; });
  mesh(new THREE.SphereGeometry(0.066, 14, 10), M({ color: 0xc98a6c, roughness: 0.75 }), [0, -0.075, 0.37], head);
  const oh = mesh(new THREE.SphereGeometry(0.075, 16, 12), ink, [0, -0.215, 0.315], head, false), grin = mesh(new THREE.TorusGeometry(0.115, 0.02, 8, 20, Math.PI), ink, [0, -0.155, 0.335], head, false); grin.rotation.z = Math.PI;
  const beard = new THREE.Group(), hair = M({ color: 0xa9683a, roughness: 1 }); beard.position.set(0, -0.2, 0.2); head.add(beard); lathe([[0, 0.12], [0.27, 0.1], [0.3, -0.05], [0.25, -0.5], [0.13, -0.95], [0, -1.12]], hair, beard, 20).rotation.set(0, 0, 0); beard.children[0].scale.z = 0.42; for (const s of [-1, 1]) { const m = mesh(new THREE.CapsuleGeometry(0.045, 0.15, 5, 10), hair, [s * 0.1, 0.075, 0.17], beard); m.rotation.z = s * -1.15; }

  /* 문이 열리면 쏟아지는 빛, 금가루, 그리고 텅 빈 금고에 살던 나방 */
  const rays = new THREE.Mesh(new THREE.PlaneGeometry(11, 11), new THREE.MeshBasicMaterial({ transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, opacity: 0, map: tex(512, 512, (g, w) => {
    const r = rng(5), m = w / 2; g.fillStyle = '#000'; g.fillRect(0, 0, w, w); g.translate(m, m); g.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 46; i++) { const a = r() * TAU, t = 0.02 + r() * 0.085, l = m * (0.6 + r() * 0.38), q = g.createRadialGradient(0, 0, m * 0.1, 0, 0, l), v = 0.1 + r() * 0.2; q.addColorStop(0, `rgba(255,214,130,${v})`); q.addColorStop(1, 'rgba(255,170,60,0)'); g.fillStyle = q; g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, l, a - t, a + t); g.fill(); }
    const q = g.createRadialGradient(0, 0, 0, 0, 0, m * 0.72); q.addColorStop(0, 'rgba(255,206,120,.34)'); q.addColorStop(0.5, 'rgba(255,180,80,.16)'); q.addColorStop(1, 'rgba(255,160,60,0)'); g.fillStyle = q; g.fillRect(-m, -m, w, w);
  }) })); rays.position.z = 0.2; rays.visible = false; S.add(rays);
  const MAXP = 240, pts = Array.from({ length: MAXP }, () => ({ t: 9, life: 1, p: [0, 0, 0], v: [0, 0, 0], g: 0, c: [1, 1, 1] })), pPos = new Float32Array(MAXP * 3), pCol = new Float32Array(MAXP * 3), pg = new THREE.BufferGeometry(); let pn = 0, dusty = 0;
  pg.setAttribute('position', new THREE.BufferAttribute(pPos, 3)); pg.setAttribute('color', new THREE.BufferAttribute(pCol, 3));
  const dust = new THREE.Points(pg, new THREE.PointsMaterial({ size: 0.13, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, map: tex(64, 64, (g) => { const q = g.createRadialGradient(32, 32, 0, 32, 32, 32); q.addColorStop(0, '#fff'); q.addColorStop(0.35, 'rgba(255,255,255,.75)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, 64, 64); }) })); dust.frustumCulled = false; dust.visible = false; S.add(dust);
  const spray = (n, x, y, z, { v = 2, out = 0.6, g = 5, life = 0.5, c = [1, 0.72, 0.3], r = 0.05 } = {}) => { if (reduced()) return; for (let i = 0; i < n; i++) { const p = pts[pn = (pn + 1) % MAXP], a = Math.random() * TAU, s = v * (0.3 + Math.random()), d = Math.sqrt(Math.random()) * r, k = 0.6 + Math.random() * 0.5; p.t = 0; p.life = life * (0.5 + Math.random()); p.p = [x + Math.cos(a) * d, y + Math.sin(a) * d, z]; p.v = [Math.cos(a) * s, Math.sin(a) * s, s * out * Math.random()]; p.g = g; p.c = c.map((q) => q * k); } dusty = 1; };
  const wing = new THREE.Shape(); wing.moveTo(0, 0.02); wing.quadraticCurveTo(0.1, 0.26, 0.27, 0.2); wing.quadraticCurveTo(0.28, 0.06, 0.16, 0.01); wing.quadraticCurveTo(0.24, -0.08, 0.14, -0.16); wing.quadraticCurveTo(0.05, -0.12, 0, -0.03);
  const wingGeo = new THREE.ShapeGeometry(wing, 6), wingMat = M({ color: 0xf1ddb4, roughness: 0.9, side: THREE.DoubleSide, emissive: 0x5a4218 }), moths = Array.from({ length: 7 }, (_, i) => { const g = new THREE.Group(), l = mesh(wingGeo, wingMat, null, g, false), r = mesh(wingGeo, wingMat, null, g, false); mesh(new THREE.CapsuleGeometry(0.022, 0.13, 4, 8), ink, null, g, false); g.visible = false; S.add(g); return { g, l, r, i, t: 99 }; });
  const freeMoths = () => moths.forEach((m, i) => { m.t = -0.25 - i * 0.17; m.a = -0.4 + i * 0.95 + Math.random() * 0.5; m.k = 0.8 + Math.random() * 0.5; });

  /* 빛 */
  const amb = new THREE.HemisphereLight(0x9fc4b8, 0x1a1712, 0.35); S.add(amb);
  const lampL = new THREE.SpotLight(0xffc98a, 60, 18, 0.5, 1, 1.5); lampL.position.set(-0.6, 6.2, 3.2); lampL.target.position.set(0, 0.2, 0); S.add(lampL, lampL.target);
  const torch = new THREE.SpotLight(0xfff1cf, 90, 18, 0.3, 0.5, 1.35); torch.castShadow = true; torch.shadow.mapSize.set(1024, 1024); torch.shadow.camera.near = 1; torch.shadow.camera.far = 14; torch.shadow.bias = -0.0006; torch.shadow.normalBias = 0.02; torch.shadow.radius = 5; S.add(torch, torch.target);

  const siren = new THREE.SpotLight(0xff3516, 0, 22, 0.42, 0.9, 1.1); siren.position.set(0, 0.4, 6.5); S.add(siren, siren.target);

  const st = { side: 0, sideTo: 0, turn: 0, turnTo: 0, arms: 0, armsTo: 0, hopTo: 0, hop: 0, beard: 0, peek: 0, peekTo: 0, mouth: 0, zoom: 0, zoomTo: 0, kick: 0, alarm: 0, chase: 0, flash: 0, free: 0, freeV: 0, aim: { x: 0, y: 0 }, seen: 0, dialV: 0, dial: 0, wheel: 0, wheelTo: 0, thief: 0, thiefTo: 0, open: 0, openTo: 0, openV: 0, day: 0, dayTo: 0, shake: 0, sag: 0, sagTo: 0, spin: 0, t: 0 };
  let onBolt = () => {}, onTick = () => {}, lastNotch = 0, box = null, unit = 60, wasX = 0, half = 3.2, base = 60;
  fitCanvas(canvas, { adapt: true, onResize: (w, h, dpr) => { R.setPixelRatio(dpr); R.setSize(w, h, false); place(); } });
  function place() {
    if (!canvas.clientWidth) return; const w = canvas.clientWidth, h = canvas.clientHeight, b = (box = frame()); base = Math.min(b.w / 5.66, (b.h + (b.w < 500 ? 34 : 0)) / 5.7); half = b.w / 2 / base; const d = (unit = base * (1 + st.zoom * 0.2));
    cam.fov = 26; cam.aspect = w / h; const z = (h / d) / (2 * Math.tan(cam.fov * Math.PI / 360)); cam.position.set(0, 0, z); cam.userData.z = z; cam.near = Math.max(0.5, z - 9); cam.far = z + 8;
    cam.setViewOffset(w, h, w / 2 - (b.x + b.w / 2), h / 2 - (b.y + b.h / 2), w, h); cam.updateProjectionMatrix();
  }
  place();
  function update(dt) {
    st.t += dt; const calm = reduced(); dt = Math.min(dt, 0.05);
    st.thief = damp(st.thief, st.thiefTo, calm ? 30 : 4.2, dt); st.day = damp(st.day, st.dayTo, 1.6, dt); st.sag = damp(st.sag, st.sagTo, 3, dt);
    for (const [i, b] of bolts.entries()) { if (b.wait > 0) { b.wait -= dt; if (b.wait <= 0 && b.jolt) { b.jolt = 0; b.x = b.on ? 0.72 : 0.3; } else if (b.wait > 0) continue; } const to = b.on && st.open < 0.03 ? 1 : 0; if (b.x !== to) { b.v += (to - b.x) * 260 * dt; b.v *= Math.exp(-9 * dt); b.x += b.v * dt; if ((to && b.x >= 1) || (!to && b.x <= 0)) { if (Math.abs(b.v) > 1) { st.shake = Math.max(st.shake, 0.018); } const hard = Math.abs(b.v) > 1.5; b.x = to; b.v = 0; b.hitAt = st.t; onBolt(i, b.on); if (hard) { const a = Math.PI / 2 - (i + 0.5) / BOLTS * TAU, q = to ? 2.2 : 1.2; spray(to ? 9 : 4, Math.cos(a) * q, Math.sin(a) * q, 0.5, { v: 2.2 }); } } } b.rod.position.x = 1.53 + b.x * 0.34; const run = st.chase > 0 ? Math.max(0, Math.cos(i / BOLTS * TAU - st.t * 7)) ** 3 * 5 * Math.min(1, st.chase) : 0; lamps[i].emissiveIntensity = damp(lamps[i].emissiveIntensity, run + (b.x >= 0.98 ? 1.7 + Math.max(0, 1 - (st.t - b.hitAt) * 3) * 6 : Math.max(0, 1 - (st.t - b.hitAt) * 4) * 2), 16, dt); }
    st.chase = Math.max(0, st.chase - dt);
    st.dialV = damp(st.dialV, st.spin, 7, dt); st.dial += st.dialV * dt; dial.rotation.z = st.dial; const notch = Math.floor(st.dial / (TAU / 50)); if (notch !== lastNotch) { lastNotch = notch; onTick(st.dialV); }
    st.wheel = damp(st.wheel, st.wheelTo, 3.4, dt); st.freeV *= Math.exp(-1.1 * dt); st.free += st.freeV * dt; wheel.rotation.z = st.wheel + st.free;
    { const q = st.openTo ? [5, 3.8] : [42, 11]; st.openV += ((st.openTo - st.open) * q[0] - st.openV * q[1]) * dt; } if (calm) st.open = st.openTo; else st.open = clamp(st.open + st.openV * dt, 0, 1.03); door.rotation.y = -st.open * 1.92; room.visible = st.open > 0.004; roomLight.intensity = 7 * clamp(st.open * 2);
    st.shake = Math.max(0, st.shake - dt * 0.09); const s = calm ? 0 : st.shake; st.kick = Math.max(0, st.kick - dt * 1.7); const z0 = st.zoom; st.zoom = calm ? 0 : damp(st.zoom, st.zoomTo + st.kick, 4.5, dt); if (Math.abs(st.zoom - z0) > 1e-4) place(); cam.position.x = Math.sin(st.t * 91) * s; cam.position.y = Math.cos(st.t * 77) * s;
    /* 도둑 몸: 어깨에서 다이얼까지 두 마디 팔 */
    const k = st.thief; st.side = damp(st.side, st.sideTo, 7, dt); st.turn = damp(st.turn, st.turnTo, 9, dt); st.arms = damp(st.arms, st.armsTo, 9, dt); st.hop = damp(st.hop, st.hopTo, 8, dt); st.peek = damp(st.peek, st.peekTo, st.peekTo ? 5 : 11, dt); const on = k > 0.01 || st.peek > 0.02; T.visible = on; for (const c of crew) c.visible = on;
    if (on) {
      const br = calm ? 0 : Math.sin(st.t * 2.1) * 0.02, sd = st.side, edge = Math.min(3.35, half), bx = lerp(lerp(-5.6, -1.32, k), lerp(5.6, Math.min(2.05, half - 0.9), k), sd), px = lerp(bx, -edge + 0.12, st.peek * (1 - k)), run = calm ? 0 : clamp(Math.abs(px - wasX) / Math.max(dt, 0.004) * 0.06, 0, 0.3), pz = 2.0 + sd * 0.25; wasX = px;
      const py = -2.55 - st.sag * 0.35 + br + Math.abs(Math.sin(st.t * 13)) * run + (calm ? 0 : Math.abs(Math.sin(st.t * 8.5)) * 0.42 * st.hop) + st.peek * (1 - k) * 0.95; T.position.set(px, py, pz); T.rotation.set(0, 0.12, st.peek * (1 - k) * -0.16);
      const tn = Math.max(st.turn, st.peek * (1 - k) * 0.9); head.rotation.set(lerp(-0.12, 0.05, tn) + st.sag * 0.3 * (1 - tn) - st.sag * 0.15 * tn, lerp(Math.PI, sd ? -0.35 : 0.3, tn), calm ? 0 : Math.sin(st.t * 1.3) * 0.05 - 0.1 + Math.sin(st.t * 31) * 0.05 * st.mouth);
      const grow = clamp(st.beard); beard.visible = grow > 0.02; beard.scale.set(0.55 + grow * 0.45, Math.max(0.02, grow), 0.7 + grow * 0.3); oh.visible = st.mouth > 0.3; grin.visible = !oh.visible && st.arms > 0.3; oh.scale.setScalar(0.7 + st.mouth * 0.5); const wide = 1 + st.mouth * 0.35, blink = calm || st.t % 3.7 > 0.12 ? 1 : 0.12; for (const e of eyes) { e.g.scale.set(wide, wide * blink, wide); e.pu.position.x = clamp(st.peek * (1 - k), 0, 1) * 0.03 + Math.sin(st.t * 1.7) * 0.012; e.pu.position.y = -0.02 * st.sag; }
      sho.position.set(px + 0.66, py + 0.58, pz - 0.05); const reach = k * (1 - st.sag) * (1 - sd) * (1 - st.arms), hx = Math.cos(-0.9 + Math.sin(st.dial) * 0.35) * 0.36, hy = Math.sin(-0.9 + Math.sin(st.dial) * 0.35) * 0.36;
      const wv = calm ? 0 : Math.sin(st.t * 17) * 0.12 * st.arms, ar = st.arms; hand.position.set(lerp(lerp(px + 0.9, px + 1.02 + wv, ar), hx, reach), lerp(lerp(py - 0.9, py + 1.95, ar), hy, reach), lerp(pz, 0.95, reach)); elbow.position.copy(sho.position).lerp(hand.position, 0.5); elbow.position.y -= 0.42 * reach + 0.05; elbow.position.x += 0.16;
      sho2.position.set(px - 0.66, py + 0.58, pz - 0.05); hand2.position.set(px - lerp(0.9, 1.02 - wv, ar), lerp(py - 0.9, py + 1.95, ar), pz); elbow2.position.copy(sho2.position).lerp(hand2.position, 0.5); elbow2.position.x -= 0.16; span(up2, sho2.position, elbow2.position); span(lo2, elbow2.position, hand2.position); span(up, sho.position, elbow.position); span(lo, elbow.position, hand.position);
      fingers.forEach((f, i) => { f.position.copy(hand.position); f.position.x -= 0.1 - i * 0.075; f.position.y += 0.14; f.position.z -= 0.09; f.rotation.set(-0.5, 0, 0.3 - i * 0.16); });
    }
    /* 쏟아지는 빛과 가루 */
    st.flash = Math.max(0, st.flash - dt * 0.8); rays.visible = st.open > 0.02 || st.flash > 0; rays.material.opacity = clamp(st.open * 1.4) * (0.34 + st.flash * 0.95); rays.rotation.z = calm ? 0 : st.t * 0.05; rays.scale.setScalar(0.72 + st.flash * 0.35);
    if (dusty || dust.visible) { let any = 0; for (let i = 0; i < MAXP; i++) { const p = pts[i]; p.t += dt; const u = p.t / p.life, j = i * 3; if (u < 1) { any = 1; const f = Math.exp(-1.6 * dt); p.v[0] *= f; p.v[2] *= f; p.v[1] = p.v[1] * f - p.g * dt; for (let q = 0; q < 3; q++) { p.p[q] += p.v[q] * dt; pPos[j + q] = p.p[q]; pCol[j + q] = p.c[q] * (1 - u) * 1.6; } } else pCol[j] = pCol[j + 1] = pCol[j + 2] = 0; } dust.visible = !!any; dusty = any; pg.attributes.position.needsUpdate = pg.attributes.color.needsUpdate = true; }
    for (const m of moths) { m.t += dt; const u = m.t / 4.2; m.g.visible = u > 0 && u < 1; if (!m.g.visible) continue; const r = 0.3 + u * u * 5.2 * m.k + u * 1.1, w = Math.sin(st.t * 4.3 + m.i * 2) * 0.24; m.g.position.set(Math.cos(m.a + w) * r, Math.sin(m.a + w) * r * 0.8 + 0.2 + Math.sin(st.t * 9 + m.i) * 0.09, lerp(-1.3, 3.2, Math.min(1, u * 1.5))); m.g.rotation.set(0.25, 0, m.a + w * 2 - Math.PI / 2); m.g.scale.setScalar(1.25); const f = 0.2 + Math.abs(Math.sin(st.t * 21 + m.i)) * 1.15; m.l.rotation.y = -f; m.r.rotation.y = Math.PI + f; }
    st.alarm = Math.max(0, st.alarm - dt); siren.intensity = calm ? 0 : 190 * Math.min(1, st.alarm * 1.5); siren.target.position.set(Math.cos(st.t * 6.2) * 2.6, Math.sin(st.t * 6.2) * 2, 0);
    const sx = calm ? 0 : Math.sin(st.t * 0.62) * 0.9, sy = calm ? 0 : Math.sin(st.t * 0.41 + 1) * 0.6, live = clamp(1 - (st.t - st.seen - 1.6) / 1.6) * (st.seen ? 1 : 0), ax = lerp(sx, st.aim.x, live), ay = lerp(sy, st.aim.y, live);
    v2.set(lerp(ax, 0.1, k), lerp(ay, 0, k), 0.2); torch.target.position.x = damp(torch.target.position.x, v2.x, 13, dt); torch.target.position.y = damp(torch.target.position.y, v2.y, 13, dt); torch.target.position.z = 0.2;
    torch.position.set(lerp(1.4, -2.7, k), lerp(-1.7, 0.9, k), lerp(8.2, 5.6, k)); torch.angle = lerp(0.2, 0.34, k); torch.intensity = lerp(lerp(210, 120, k), 20, st.day) * (1 - st.sag * 0.5);
    lampL.intensity = lerp(lerp(30, 22, k), 95, st.day); amb.intensity = lerp(lerp(0.26, 0.26, k), 1.15, st.day); S.environmentIntensity = lerp(lerp(0.27, 0.2, k), 0.55, st.day); R.toneMappingExposure = 1.15 + st.flash * 0.4;
    if (ready === undefined) { ready = false; const go = () => { ready = true; }; R.compileAsync(S, cam).then(go, go); setTimeout(go, 3000); } // 재질 준비는 뒤에서
    if (ready) R.render(S, cam);
  }
  /** 화면 좌표 → 문 앞 평면 좌표 */
  const at = (x, y) => { const u = unit; return { x: (x - box.x - box.w / 2) / u, y: -(y - box.y - box.h / 2) / u }; };
  return {
    st, bolts, place, update, at, renderer: R,
    aim(p) { st.aim = p; st.seen = st.t || 0.01; },
    /** gap 초 간격으로 차례차례 움직인다 */
    setBolts(k, gap = 0) { let n = 0; bolts.forEach((b, i) => { const on = i < k ? 1 : 0; if (b.on !== on && gap) b.wait = ++n * gap; else if (!gap && b.wait > 0 && !b.jolt) b.wait = 0; b.on = on; }); st.wheelTo = -k * 0.45; },
    /** 빗장 하나를 툭 친다. 물러났다가 제자리로 철컥 */
    jolt(i, wait = 0) { const b = bolts[i]; if (st.open > 0.03 || b.wait > 0) return; b.jolt = 1; b.wait = Math.max(wait, 0.001); },
    /** 그 자리에 있는 빗장 번호. 없으면 -1 */
    boltAt(p) { const r = Math.hypot(p.x, p.y); if (r < 1.05 || r > 2.9) return -1; return Math.floor((((Math.PI / 2 - Math.atan2(p.y, p.x)) / TAU + 1) % 1) * BOLTS); },
    spray, freeMoths,
    get settled() { return bolts.every((b) => b.x === (b.on ? 1 : 0)); },
    set onBolt(f) { onBolt = f; }, set onTick(f) { onTick = f; }
  };
}
