// 유리구 안의 마을. 모양은 전부 코드로 만들고, 재질별로 하나로 합쳐 그리기 횟수를 줄인다.
import * as THREE from '../lib/three.js';
import { rng } from '../lib/kit.js';

export const groundY = (x, z) => -.40 + .17 * Math.exp(-((x + .30) ** 2 + (z + .52) ** 2) / .10) + .10 * Math.exp(-((x - .45) ** 2 + (z + .45) ** 2) / .07) - .05 * Math.max(0, (x * x + z * z - .45)) + .012 * Math.sin(x * 9) * Math.cos(z * 8);
const C = (h) => new THREE.Color(h);
const V = (x, y, z) => new THREE.Vector3(x, y, z);

export class Bucket {
  constructor() { this.p = []; this.n = []; this.c = []; }
  add(geo, color, m, tint) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone(); if (m) g.applyMatrix4(m); if (!g.attributes.normal) g.computeVertexNormals();
    const P = g.attributes.position.array, N = g.attributes.normal.array, k = color instanceof THREE.Color ? color : C(color);
    for (let i = 0; i < P.length; i += 3) { this.p.push(P[i], P[i + 1], P[i + 2]); this.n.push(N[i], N[i + 1], N[i + 2]); const t = tint ? tint(P[i], P[i + 1], P[i + 2]) : 1; this.c.push(k.r * t, k.g * t, k.b * t); }
  }
  mesh(mat) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); const m = new THREE.Mesh(g, mat); return m; }
}
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const M = (x, y, z, ry = 0, rx = 0, rz = 0, s = 1) => new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), typeof s === 'number' ? V(s, s, s) : s);

// 처마가 들린 기와지붕. 골은 실제 요철로 만든다
function roofGeo(w, d, h, tiles = 15, lift = .28, thatch = false) {
  const nu = tiles * 4, nv = 7, P = [], I = [];
  for (const s of [-1, 1]) {
    const o = P.length / 3;
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const u = i / nu * 2 - 1, v = j / nv, wide = 1 + .10 * v * v, sag = h * ((1 - v) ** 1.45), up = lift * h * Math.abs(u) ** 3.2 * v * v, rib = thatch ? 0 : Math.max(0, Math.cos(i / nu * tiles * Math.PI * 2)) * .011 * (.35 + .65 * v), ridge = lift * .5 * h * Math.abs(u) ** 2.6 * (1 - v);
      P.push(u * w / 2 * wide, sag + up + rib + ridge, s * d / 2 * v * (1 + .05 * Math.abs(u) ** 3));
    }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = o + j * (nu + 1) + i, b = a + 1, c = a + nu + 1, e = c + 1; s > 0 ? I.push(a, c, b, b, c, e) : I.push(a, b, c, b, e, c); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); return g;
}

export function buildVillage() {
  const matte = new Bucket(), gloss = new Bucket(), glow = new Bucket(), cap = new Bucket(), r = rng(12), lamps = [], ground = new Bucket();
  // 땅: 안뜰과 골목길은 흙빛
  { const g = new THREE.CircleGeometry(.955, 72, 0, Math.PI * 2), rings = new THREE.PlaneGeometry(2, 2, 88, 88); rings.rotateX(-Math.PI / 2); const p = rings.attributes.position, keep = [];
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), q = Math.hypot(x, z) || 1e-6; if (q <= .85) { p.setY(i, groundY(x, z)); continue; } p.setXYZ(i, x / q * .85, groundY(x / q * .85, z / q * .85) - .02, z / q * .85); } rings.computeVertexNormals(); g.dispose();
    ground.add(rings, '#ffffff'); { const cap2 = new THREE.SphereGeometry(.942, 64, 14, 0, Math.PI * 2, Math.acos(-.425 / .942), 1.2); ground.add(cap2, '#ffffff'); } // 색은 셰이더에서 길·풀로 나눈다
  }
  function house(x, z, ry, w, d, o = {}) {
    const y = groundY(x, z) - .005, h = o.h || .125, base = M(x, y, z, ry), add = (b, g, c, m) => b.add(g, c, base.clone().multiply(m));
    add(matte, box(w * 1.10, .05, d * 1.16), '#8d8880', M(0, .012, 0));
    add(matte, box(w, h, d), '#efe5d0', M(0, .035 + h / 2, 0));
    const wood = '#5a3a26', n = o.bays || 3;
    for (let i = 0; i <= n; i++) for (const s of [-1, 1]) add(matte, box(.013, h, .013), wood, M(-w / 2 + w * i / n, .035 + h / 2, s * d / 2));
    for (const s of [-1, 1]) { add(matte, box(w + .02, .012, .014), wood, M(0, .035 + h - .006, s * d / 2)); add(matte, box(w, .010, .012), wood, M(0, .042, s * d / 2)); add(matte, box(.014, .012, d), wood, M(s * w / 2, .035 + h - .006, 0)); }
    for (let i = 0; i < n; i++) for (const s of (o.back ? [-1, 1] : [1])) {
      const cx = -w / 2 + w * (i + .5) / n, dw = w / n * .66, dh = h * .66;
      add(glow, box(dw, dh, .004), '#fff0cf', M(cx, .035 + dh / 2 + .01, s * (d / 2 + .003)));
      for (let k = 0; k <= 4; k++) add(matte, box(k % 2 ? .0022 : .004, dh, .003), wood, M(cx - dw / 2 + dw * k / 4, .035 + dh / 2 + .01, s * (d / 2 + .006)));
      for (let k = 0; k <= 5; k++) add(matte, box(dw, .0024, .003), wood, M(cx, .045 + dh * k / 5, s * (d / 2 + .006)));
    }
    add(matte, box(w * .8, .012, .035), '#7a5233', M(0, .045, d / 2 + .022)); // 툇마루
    const rh = o.rh || .10, rw = w * 1.24, rd = d * 1.62, ro = roofGeo(rw, rd, rh, Math.round(w * 46), .3, o.thatch), top = .035 + h - .008;
    add(matte, ro, o.thatch ? '#b08a4e' : '#4a5256', M(0, top, 0)); add(cap, ro, '#ffffff', M(0, top, 0));
    { const under = roofGeo(rw * .985, rd * .97, rh * .9, 6, .3, true); const ix = under.index.array; for (let i = 0; i < ix.length; i += 3) [ix[i], ix[i + 1]] = [ix[i + 1], ix[i]]; under.computeVertexNormals(); add(matte, under, '#6b4a31', M(0, top - .012, 0)); }
    if (!o.thatch) { // 용마루와 박공
      const N = 10; for (let i = 0; i < N; i++) { const u = (i + .5) / N * 2 - 1, yy = rh * (1 + .15 * Math.abs(u) ** 2.6) + .006; add(matte, box(rw / N * 1.04, .020, .020), '#cfc8ba', M(u * rw / 2, top + yy, 0)); add(matte, box(rw / N * 1.04, .008, .026), '#3c4347', M(u * rw / 2, top + yy + .012, 0)); add(cap, box(rw / N * 1.04, .012, .03), '#fff', M(u * rw / 2, top + yy + .013, 0)); }
      for (const s of [-1, 1]) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([s * w * .5, top - .005, -d / 2, s * w * .5, top - .005, d / 2, s * w * .5, top + rh * .92, 0], 3)); if (s > 0) g.setIndex([0, 2, 1]); else g.setIndex([0, 1, 2]); g.computeVertexNormals(); add(matte, g, '#e9dfca', M(0, 0, 0)); }
    }
    const L = V(0, .10, d / 2 + .10).applyMatrix4(base); lamps.push(L);
  }
  house(-.30, -.30, .22, .42, .20, { bays: 4, h: .135, rh: .115 });
  house(.34, -.22, -.42, .32, .18, { bays: 3 });
  house(-.55, .16, 1.10, .26, .16, { bays: 2, h: .115, rh: .09 });
  house(.10, -.62, -.06, .24, .15, { bays: 2, h: .11, rh: .085 });
  house(.60, .16, -1.05, .21, .15, { bays: 2, h: .10, rh: .10, thatch: true });

  // 돌담: 골목을 만든다
  const wall = (pts) => { const c = new THREE.CatmullRomCurve3(pts.map(([x, z]) => V(x, 0, z))), L = c.getLength(), n = Math.round(L / .034); for (let i = 0; i <= n; i++) { const p = c.getPointAt(i / n), t = c.getTangentAt(i / n), a = Math.atan2(-t.z, t.x), y = groundY(p.x, p.z); for (let k = 0; k < 3; k++) { const s = .85 + r() * .4; matte.add(box(.036 * s, .021, .03), C('#8b857a').lerp(C('#6b6257'), r()), M(p.x + (r() - .5) * .006, y + .008 + k * .019, p.z, a + (r() - .5) * .15)); } const t2 = box(.037, .010, .05), m = M(p.x, y + .066, p.z, a); matte.add(t2, '#474e52', m); cap.add(t2, '#fff', m); } };
  wall([[-.62, -.12], [-.40, -.02], [-.18, .02]]); wall([[.10, .0], [.30, .04], [.44, .12], [.47, .30]]); wall([[-.36, .36], [-.42, .52], [-.30, .66]]);

  // 장독대
  { const cx = -.10, cz = -.10, y = groundY(cx, cz); matte.add(box(.17, .022, .10), '#8f8a80', M(cx, y + .008, cz, .22));
    const jar = (s, x, z) => { const pr = [[.0, 0], [.55, 0], [.80, .25], [1, .7], [.98, 1.05], [.74, 1.42], [.66, 1.5], [.76, 1.56]].map(([a, b]) => new THREE.Vector2(a, b)), g = new THREE.LatheGeometry(pr, 18), m = M(x, y + .018, z, 0, 0, 0, s); gloss.add(g, C('#4a2415').lerp(C('#6e3b1e'), r()), m); const lid = new THREE.SphereGeometry(.84, 16, 6, 0, 7, 0, 1.35), lm = M(x, y + .018 + s * 1.42, z, 0, 0, 0, V(s, s * .38, s)); gloss.add(lid, '#5b2f1a', lm); cap.add(lid, '#fff', lm); };
    [[.021, -.06, -.025], [.024, -.012, -.028], [.022, .04, -.024], [.016, -.045, .018], [.017, -.006, .02], [.013, .03, .022], [.012, .058, .016]].forEach(([s, a, b]) => jar(s, cx + a * Math.cos(.22) + b * Math.sin(.22), cz - a * Math.sin(.22) + b * Math.cos(.22)));
  }
  // 전봇대와 전깃줄
  const poles = [[.02, .30], [.46, -.02 + .02], [-.62, -.16 + .06]].map(([x, z]) => V(x, groundY(x, z), z)), tops = [];
  poles.forEach((p, i) => { const h = .44; matte.add(new THREE.CylinderGeometry(.0065, .010, h, 8), '#9a9488', M(p.x, p.y + h / 2, p.z)); const a = .35 + i * .2; for (const k of [0, .05]) matte.add(box(.10, .006, .006), '#4b4036', M(p.x, p.y + h - .03 - k, p.z, a)); matte.add(new THREE.CylinderGeometry(.012, .012, .035, 10), '#717a7c', M(p.x + .016, p.y + h - .115, p.z)); tops.push([-.045, .045].map((s) => V(p.x + s * Math.cos(a), p.y + h - .026, p.z - s * Math.sin(a)))); });
  const wire = (a, b, sag) => { const m = a.clone().lerp(b, .5); m.y -= sag; matte.add(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(a, m, b), 14, .0013, 4), '#191512'); };
  for (const [i, j] of [[0, 1], [0, 2]]) for (const k of [0, 1]) wire(tops[i][k], tops[j][k], .09);
  // 가로등
  { const p = poles[0]; matte.add(new THREE.CylinderGeometry(.003, .003, .08, 6), '#3a3a3a', M(p.x - .035, p.y + .30, p.z + .01, 0, 0, Math.PI / 2 - .2)); matte.add(new THREE.ConeGeometry(.022, .016, 14, 1, true), '#2f4a45', M(p.x - .074, p.y + .292, p.z + .01)); glow.add(new THREE.SphereGeometry(.009, 10, 8), '#ffe3a8', M(p.x - .074, p.y + .284, p.z + .01)); lamps.unshift(V(p.x - .074, p.y + .25, p.z + .03)); }

  // 나무: 가지 끝을 기억해 두었다가 계절마다 꽃·잎을 단다
  const tips = [];
  const branch = (p, dir, len, rad, dep) => { const q = p.clone().addScaledVector(dir, len), m = new THREE.Matrix4().compose(p.clone().lerp(q, .5), new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), dir), V(1, 1, 1)); matte.add(new THREE.CylinderGeometry(rad * .66, rad, len * 1.04, 6), '#4d382b', m); if (dep <= 1) tips.push(q.clone(), p.clone().lerp(q, .55)); if (!dep) return; const n = dep > 2 ? 3 : 2 + (r() < .5); for (let i = 0; i < n; i++) { const a = i / n * 6.28 + r(), k = .55 + r() * .3, d = dir.clone().add(V(Math.cos(a) * k, .12 + r() * .15, Math.sin(a) * k)).normalize(); branch(q, d, len * (.66 + r() * .14), rad * .62, dep - 1); } };
  branch(V(-.72, groundY(-.72, -.22) - .01, -.22 + .0), V(.10, 1, .05).normalize(), .15, .018, 4);
  branch(V(.36, groundY(.36, .42) - .01, .42), V(-.12, 1, 0).normalize(), .105, .013, 4);
  // 소나무
  for (const [x, z, s] of [[-.46, -.62, 1], [-.12, -.74, .8], [.42, -.60, .95], [.62, -.38, .75], [-.68, -.44, .7]]) { const y = groundY(x, z); matte.add(new THREE.CylinderGeometry(.006 * s, .010 * s, .16 * s, 6), '#6b4430', M(x, y + .08 * s, z, 0, .06, .05)); for (let k = 0; k < 5; k++) { const a = k * 2.4, g = new THREE.IcosahedronGeometry(.058 * s, 1), m = M(x + Math.cos(a) * .035 * s, y + (.13 + k * .026) * s, z + Math.sin(a) * .035 * s, a, 0, 0, V(1.25 - k * .1, .42, 1.25 - k * .1)); matte.add(g, C('#2f4a35').lerp(C('#48653d'), r()), m); cap.add(g, '#fff', m); } }
  // 마당의 흰 개
  { const x = -.05, z = .12, y = groundY(x, z), w = '#e9dcc3'; const a = M(x, y, z, -.7); const put = (g, c, m) => matte.add(g, c, a.clone().multiply(m)); put(new THREE.SphereGeometry(.017, 12, 8), w, M(0, .026, 0, 0, 0, 0, V(1.5, .95, .9))); put(new THREE.SphereGeometry(.0125, 12, 8), w, M(.027, .043, 0)); put(new THREE.SphereGeometry(.006, 8, 6), w, M(.039, .040, 0)); put(new THREE.SphereGeometry(.0022, 6, 5), '#1b1512', M(.0445, .041, 0)); for (const s of [-1, 1]) { put(new THREE.ConeGeometry(.0045, .012, 5), w, M(.024, .056, s * .007)); for (const q of [-1, 1]) put(new THREE.CylinderGeometry(.003, .003, .022, 6), w, M(q * .016, .010, s * .008)); } put(new THREE.TorusGeometry(.008, .0032, 6, 10, 4.4), w, M(-.026, .043, 0, 0, 0, .4)); }
  // 눈사람은 눈이 가득 쌓였을 때만 나온다
  const man = new THREE.Group();
  { const b = new Bucket(), x = .20, z = .22, y = groundY(x, z); b.add(new THREE.SphereGeometry(.036, 18, 14), '#f7f9ff', M(x, y + .030, z)); b.add(new THREE.SphereGeometry(.025, 18, 14), '#f7f9ff', M(x, y + .079, z)); for (const s of [-1, 1]) b.add(new THREE.SphereGeometry(.003, 6, 5), '#1c1a19', M(x + s * .009 - .004, y + .084, z + .023)); b.add(new THREE.ConeGeometry(.0035, .016, 6), '#d9762b', M(x - .004, y + .077, z + .030, 0, Math.PI / 2)); b.add(new THREE.TorusGeometry(.021, .0045, 6, 18), '#b3382c', M(x, y + .060, z, 0, Math.PI / 2)); b.add(new THREE.CylinderGeometry(.013, .016, .018, 12), '#35404a', M(x, y + .107, z)); b.add(new THREE.CylinderGeometry(.024, .024, .003, 14), '#35404a', M(x, y + .099, z)); man.userData = { b, at: V(x, y, z) }; }
  return { ground, matte, gloss, glow, cap, lamps, tips, man };
}
