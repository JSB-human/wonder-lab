// 태엽을 감으면 받침 둘레의 철길을 도는 장난감 기차
import * as THREE from '../lib/three.js';

const box = (w, h, d) => new THREE.BoxGeometry(w, h, d), R0 = .858, Y0 = -.762;
export function buildTrain(brass, wood) {
  const g = new THREE.Group(), mat = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: .42, ...o }), red = mat('#b3392b'), green = mat('#2f6a55'), navy = mat('#2f4a78'), cream = mat('#e9d9b4'), dark = mat('#26211f'), lamp = mat('#ffdf9a', { emissive: '#ffb04a', emissiveIntensity: 1.7 });
  const deck = new THREE.Mesh(new THREE.LatheGeometry([[.79, -.80], [.915, -.80], [.915, -.776], [.79, -.776]].map(([a, b]) => new THREE.Vector2(a, b)), 96), wood); deck.castShadow = deck.receiveShadow = true; g.add(deck);
  for (const r of [R0 - .022, R0 + .022]) { const t = new THREE.Mesh(new THREE.TorusGeometry(r, .0035, 6, 120), brass); t.rotation.x = Math.PI / 2; t.position.y = Y0 - .012; g.add(t); }
  const cars = [], add = (p, geo, m, x, y, z, rx = 0, rz = 0) => { const q = new THREE.Mesh(geo, m); q.position.set(x, y, z); q.rotation.set(rx, 0, rz); q.castShadow = true; p.add(q); return q; };
  const wheels = (p, xs) => { for (const x of xs) for (const s of [-1, 1]) add(p, new THREE.CylinderGeometry(.016, .016, .008, 14), dark, x, .016, s * .024, Math.PI / 2); };
  { const p = new THREE.Group(); wheels(p, [-.045, 0, .045]); add(p, box(.15, .014, .052), dark, 0, .03, 0); add(p, new THREE.CylinderGeometry(.027, .027, .092, 18), green, .022, .062, 0, 0, Math.PI / 2); add(p, new THREE.CylinderGeometry(.0285, .0285, .008, 18), brass, .066, .062, 0, 0, Math.PI / 2); add(p, box(.05, .07, .058), red, -.048, .07, 0); add(p, box(.064, .009, .07), dark, -.048, .109, 0); add(p, box(.026, .026, .0595), lamp, -.048, .083, 0); add(p, new THREE.CylinderGeometry(.013, .008, .036, 12), brass, .046, .102, 0); add(p, new THREE.SphereGeometry(.011, 10, 8), brass, .016, .09, 0); add(p, new THREE.SphereGeometry(.0105, 10, 8), lamp, .078, .068, 0); add(p, new THREE.ConeGeometry(.022, .03, 4), brass, .083, .024, 0, 0, -Math.PI / 2); cars.push(p); }
  for (const [m, k] of [[red, 0], [navy, 1], [green, 2]]) { const p = new THREE.Group(); wheels(p, [-.04, .04]); add(p, box(.128, .012, .05), dark, 0, .03, 0); add(p, box(.12, .036, .054), m, 0, .052, 0); add(p, box(.12, .026, .052), cream, 0, .082, 0); for (let i = -1; i < 2; i++) add(p, box(.024, .018, .0555), lamp, i * .036, .081, 0); add(p, box(.134, .009, .066), dark, 0, .099, 0); if (k === 2) add(p, new THREE.SphereGeometry(.006, 8, 6), mat('#ff5a3c', { emissive: '#ff3a1c', emissiveIntensity: 1.4 }), -.066, .05, 0); cars.push(p); }
  const smokeM = new THREE.MeshStandardMaterial({ color: '#fff6ea', roughness: 1, emissive: '#5a4a44', emissiveIntensity: .5 }), puffs = Array.from({ length: 9 }, () => { const m = new THREE.Mesh(new THREE.SphereGeometry(.022, 10, 8), smokeM); m.visible = false; m.t = 9; g.add(m); return m; });
  cars.forEach((c) => g.add(c)); let a = -2.2, n = 0, out = 0, show = 0;
  /** a: 기차 머리의 각. v: 달리는 빠르기(0~1) */
  function step(dt, v) {
    show = Math.max(0, Math.min(1, show + (v > 0 ? dt * 2 : 0))); a += dt * v * .62; cars.forEach((c, i) => { const q = a - i * .216; c.position.set(Math.sin(q) * R0, Y0 + (v > 0 ? Math.abs(Math.sin(a * 26 + i * 1.7)) * .0035 : 0), Math.cos(q) * R0); c.rotation.y = q; c.scale.setScalar(show * 1.24); }); cars.forEach((c) => { c.visible = show > .02; });
    if (v > .05 && (out -= dt * v) < 0) { out = .28; const p = puffs[n++ % puffs.length], q = a + .066; p.visible = true; p.t = 0; p.position.set(Math.sin(q) * R0, Y0 + .15, Math.cos(q) * R0); }
    for (const p of puffs) if (p.visible) { p.t += dt; p.position.y += dt * .085; const k = p.t / 1.7; p.scale.setScalar(k < .25 ? .4 + k * 3 : Math.max(.001, 1.15 * (1 - (k - .25) / .75))); if (k >= 1) p.visible = false; }
  }
  step(0, 0); return { group: g, step, get a() { return a; }, set a(v) { a = v; } };
}
