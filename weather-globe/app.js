import * as THREE from '../lib/three.js';
import { $, $$, clamp, lerp, damp, loop, audio, reduced, savePNG, haptic, rng } from '../lib/kit.js';
import { buildVillage, groundY, Bucket } from './village.js';
import { buildTrain } from './train.js';

const V3 = THREE.Vector3, cv = $('#cv'), small = matchMedia('(max-width: 860px), (pointer: coarse)').matches;
const SEASONS = ['winter', 'spring', 'summer', 'autumn'], KEY = 'wonderlab:snowglobe';
const S = { season: 'winter', hour: 19, msg: '첫눈 오는 날', stir: 1.1, cover: .55, rested: 0, wind: 0, spin: 0 };
function readState() {
  try { Object.assign(S, pick(JSON.parse(localStorage.getItem(KEY)) || {})); } catch { /* 저장 없음 */ }
  const h = new URLSearchParams(location.hash.slice(1)); if (h.has('s')) Object.assign(S, pick({ season: h.get('s'), hour: +h.get('t'), msg: h.get('m') ?? '' }));
}
function pick(o) { const r = {}; if (SEASONS.includes(o.season)) r.season = o.season; if (o.hour >= 0 && o.hour <= 24) r.hour = +o.hour; if (typeof o.msg === 'string') r.msg = o.msg.slice(0, 16); return r; }
const keep = () => { try { localStorage.setItem(KEY, JSON.stringify({ season: S.season, hour: S.hour, msg: S.msg })); } catch { /* 저장 불가 */ } };
readState();

let R = null;
try { R = new THREE.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: 'high-performance' }); } catch { /* 아래에서 안내 */ }
if (!R) { $('#nogl').hidden = false; $('.panel').hidden = true; $('header').hidden = true; } else start();

function start() {
  R.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.12; R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap;
  const hex = (h) => new THREE.Color(h);

  /* ---------- 유리구 안 ---------- */
  const inner = new THREE.Scene(), U = { uCover: { value: 0 }, uMap: { value: null }, uCol: { value: hex('#f6f9ff') }, uWet: { value: 0 }, uGrassA: { value: hex('#6d6a44') }, uT: { value: 0 }, uLocal: { value: .5 } };
  const NOISE = `float h2(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}`;
  function seasonal(mat, kind) { // 위를 향한 면에 계절이 쌓이고, 비가 오면 젖는다
    mat.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, U);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vWP,vWN;uniform float uCover;`).replace('#include <begin_vertex>', `#include <begin_vertex>\nvWP=position;vWN=normal;${kind === 'cap' ? 'transformed+=vec3(0.,1.,0.)*(.002+.020*smoothstep(.1,1.,uCover))*smoothstep(.1,.5,normal.y);' : ''}`);
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vWP,vWN;uniform float uCover,uWet,uT,uLocal;uniform vec3 uCol,uGrassA;uniform sampler2D uMap;${NOISE}`)
        .replace('#include <color_fragment>', `#include <color_fragment>
        float nn=n2(vWP.xz*26.)*.6+n2(vWP.xz*71.+3.)*.4;
        ${kind === 'ground' ? `float path=smoothstep(.115,.07,abs(vWP.z-.20-.09*sin(vWP.x*3.4+.5)))+smoothstep(.20,.14,length(vWP.xz-vec2(-.18,-.04)))+smoothstep(.15,.10,length(vWP.xz-vec2(.28,-.02)));
        diffuseColor.rgb=mix(uGrassA*(.72+.5*nn),vec3(.40,.31,.21)*(.82+.32*nn),clamp(path*(.7+.5*nn),0.,1.));` : ''}
        vec3 wn=normalize(vWN);${kind === 'ground' ? 'float sk=smoothstep(.2,-.2,wn.y);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.20,.13,.08)*(.7+.6*nn),sk*smoothstep(-.44,-.50,vWP.y+.02*nn));wn.y=mix(wn.y,1.,sk*smoothstep(-.49,-.45,vWP.y-.03*nn));' : ''}float loc=texture2D(uMap,vWP.xz*.5+.5).r;float cv=clamp(uCover*(1.-uLocal)+min(loc,1.)*uLocal,0.,1.);
        float sn=smoothstep(.22,.62,wn.y+(nn-.5)*.35)*smoothstep(.5,.72,cv*1.05+nn*.55);
        ${kind === 'cap' ? 'if(uCover*1.1+nn*.35<.42)discard;sn=1.;' : ''}
        diffuseColor.rgb=mix(diffuseColor.rgb,uCol*(.92+.12*nn),sn);
        float wet=uWet*(1.-sn);diffuseColor.rgb*=1.-.34*wet;`)
        .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.22,wet*smoothstep(.3,.9,wn.y)*(.5+.5*nn));`);
    }; mat.customProgramCacheKey = () => kind; return mat;
  }
  /* 집집마다 따로 켜지는 창: 눈보라에 꺼졌다가 하나씩 돌아온다 */
  const LIT = new Float32Array(6).fill(1), glowM = new THREE.MeshStandardMaterial({ vertexColors: true, emissive: hex('#ffb35c'), emissiveIntensity: 1 }); glowM.onBeforeCompile = (sh) => { sh.uniforms.uLit = { value: glowM.userData.lit }; sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float lk;uniform float uLit[6];varying float vLit;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvLit=uLit[int(lk+.5)];'); sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vLit;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance*=vLit;diffuseColor.rgb*=.35+.65*min(vLit,1.);'); };
  const std = (o) => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .86, ...o });
  const vil = buildVillage(), parts = {};
  for (const [k, m] of [['ground', seasonal(std({ roughness: .95 }), 'ground')], ['matte', seasonal(std({ side: THREE.DoubleSide }), 'matte')], ['gloss', seasonal(std({ roughness: .28 }), 'gloss')], ['cap', seasonal(std({ roughness: .8, side: THREE.DoubleSide }), 'cap')], ['glow', glowM]]) { const q = vil[k].mesh(m); q.castShadow = k !== 'glow' && k !== 'ground'; q.receiveShadow = true; inner.add(q); parts[k] = q; }
  { const p = parts.glow.geometry.attributes.position, k = new Float32Array(p.count); for (let i = 0; i < p.count; i++) { let m = 9; vil.lamps.forEach((l, j) => { const d = Math.hypot(p.getX(i) - l.x, p.getY(i) - l.y, p.getZ(i) - l.z); if (d < m) { m = d; k[i] = j; } }); } parts.glow.geometry.setAttribute('lk', new THREE.BufferAttribute(k, 1)); }
  // 계절 잎
  const rf = rng(5), leaf = new Bucket(), fruit = new Bucket();
  for (const t of vil.tips) for (let i = 0; i < 4; i++) { const s = .011 + rf() * .013, g = new THREE.IcosahedronGeometry(s, 0), k = .72 + rf() * .5; leaf.add(g, new THREE.Color(k, k, k), new THREE.Matrix4().makeTranslation(t.x + (rf() - .5) * .062, t.y + (rf() - .4) * .05, t.z + (rf() - .5) * .062)); }
  vil.tips.forEach((t, i) => { if (i % 7 === 0) fruit.add(new THREE.SphereGeometry(.0085, 10, 8), '#e4661c', new THREE.Matrix4().makeTranslation(t.x, t.y - .012, t.z)); });
  const leaves = leaf.mesh(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .9, flatShading: true })), fruits = fruit.mesh(std({ roughness: .35 })); leaves.castShadow = true; inner.add(leaves, fruits);
  const man = vil.man.userData.b.mesh(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .8 })), manAt = vil.man.userData.at; man.geometry.translate(-manAt.x, -manAt.y, -manAt.z); man.position.copy(manAt); man.scale.setScalar(0); man.k0 = 0; man.castShadow = true; inner.add(man);
  const hemi = new THREE.HemisphereLight('#bcd0ff', '#5b4636', 1), sun = new THREE.DirectionalLight('#fff', 2), rimL = new THREE.DirectionalLight('#9fc0ff', .5); rimL.position.set(-1, .8, -1.6);
  sun.castShadow = true; sun.shadow.mapSize.setScalar(small ? 1024 : 2048); Object.assign(sun.shadow.camera, { left: -1, right: 1, top: 1, bottom: -1, near: .1, far: 6 }); sun.shadow.bias = -.0006; sun.shadow.normalBias = .006; inner.add(hemi, sun, rimL);
  const lights = vil.lamps.slice(0, small ? 3 : 5).map((p, i) => { const l = new THREE.PointLight('#ffb765', 0, i ? .5 : .75, 1.6); l.position.copy(p); inner.add(l); return l; });

  /* ---------- 위에서 본 높이 지도: 눈이 지붕에도 앉게 ---------- */
  const G = 96, top = new Float32Array(G * G);
  { const rt = new THREE.WebGLRenderTarget(G, G), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 3); cam.up.set(0, 0, -1); cam.position.set(0, 2, 0); cam.lookAt(0, 0, 0);
    inner.overrideMaterial = new THREE.ShaderMaterial({ side: THREE.DoubleSide, vertexShader: 'varying float y;void main(){y=(modelMatrix*vec4(position,1.)).y;gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(position,1.);}', fragmentShader: 'varying float y;void main(){float v=clamp(y*.5+.5,0.,1.)*255.;gl_FragColor=vec4(floor(v)/255.,fract(v),0.,1.);}' });
    leaves.visible = fruits.visible = false; const old = R.getClearColor(new THREE.Color()).clone(); R.setClearColor(0, 1); R.setRenderTarget(rt); R.clear(); R.render(inner, cam); const px = new Uint8Array(G * G * 4); R.readRenderTargetPixels(rt, 0, 0, G, G, px); R.setRenderTarget(null); R.setClearColor(old, 0); inner.overrideMaterial = null; rt.dispose();
    for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) { const k = ((G - 1 - j) * G + i) * 4, y = (px[k] + px[k + 1] / 255) / 255 * 2 - 1; top[j * G + i] = y < -.9 ? groundY(i / G * 2 - 1, j / G * 2 - 1) : y; } }
  const cell = (x, z) => clamp(Math.floor((z * .5 + .5) * G), 0, G - 1) * G + clamp(Math.floor((x * .5 + .5) * G), 0, G - 1);
  const depth = new Float32Array(G * G), soft = new Uint8Array(G * G), dTex = new THREE.DataTexture(soft, G, G, THREE.RedFormat); dTex.minFilter = dTex.magFilter = THREE.LinearFilter; U.uMap.value = dTex;

  /* ---------- 알갱이 ---------- */
  const N = small ? 2200 : 4200, P = new Float32Array(N * 3), Q = new Float32Array(N * 3), A = new Float32Array(N * 3), rest = new Uint8Array(N), rp = rng(99);
  const put = (i, y) => { let x, z, yy; do { x = rp() * 2 - 1; z = rp() * 2 - 1; yy = y ?? rp() * 1.7 - .8; } while (x * x + yy * yy + z * z > .8); P.set([x, yy, z], i * 3); };
  for (let i = 0; i < N; i++) { put(i); A.set([.6 + rp() * .9, rp() * 6.28, rp()], i * 3); }
  const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(P, 3).setUsage(THREE.DynamicDrawUsage)); pg.setAttribute('a', new THREE.BufferAttribute(A, 3)); pg.boundingSphere = new THREE.Sphere(new V3(), 2);
  const pm = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    uniforms: { uSize: { value: 1 }, uKind: { value: 0 }, uA: { value: hex('#fff') }, uB: { value: hex('#fff') }, uLight: { value: hex('#fff') }, uTime: { value: 0 }, uWarm: { value: 0 } },
    vertexShader: `attribute vec3 a;uniform float uSize,uTime,uKind;varying vec3 vA;varying vec3 vP;void main(){vA=vec3(a.x,a.y+uTime*(.6+a.z*1.8)*step(.5,uKind),a.z);vP=position;vec4 m=modelViewMatrix*vec4(position,1.);gl_PointSize=max(1.4,uSize*a.x/-m.z);gl_Position=projectionMatrix*m;}`,
    fragmentShader: `uniform float uKind,uWarm;uniform vec3 uA,uB,uLight;varying vec3 vA,vP;void main(){vec2 p=gl_PointCoord*2.-1.;float al;float sh=1.;
      if(uKind<.5){float r=dot(p,p);al=smoothstep(1.,.35,r);sh=.86+.14*(-p.y);}
      else if(uKind<1.5){float c=cos(vA.y),s=sin(vA.y);p=mat2(c,-s,s,c)*p;p.x/=.35+.65*abs(cos(vA.y*1.7+vA.z*9.));float r=length(p*vec2(1.25,1.));float notch=smoothstep(.0,.22,length(p-vec2(0.,.95))-.12);al=smoothstep(.98,.86,r)*notch;sh=.82+.25*(p.y*.5+.5);}
      else if(uKind<2.5){al=smoothstep(.16,.02,abs(p.x))*smoothstep(1.,.2,abs(p.y))*.8;}
      else{float c=cos(vA.y),s=sin(vA.y);p=mat2(c,-s,s,c)*p;p.x/=.3+.7*abs(cos(vA.y*1.3+vA.z*9.));float w=.62*sqrt(max(0.,1.-p.y*p.y))*(1.-.45*p.y);al=smoothstep(.03,-.03,abs(p.x)-w)*step(abs(p.y),.96);sh=.78+.3*step(.05,abs(p.x))+.1*sin(p.y*22.+abs(p.x)*20.);}
      if(al<.02)discard;vec3 c=mix(uA,uB,vA.z)*sh*uLight;c+=vec3(1.,.55,.2)*uWarm*exp(-max(0.,vP.y+.32)*9.)*.42*mix(uA,uB,vA.z);gl_FragColor=vec4(c*al,al);}` });
  const pts = new THREE.Points(pg, pm); pts.frustumCulled = false; inner.add(pts);
  const STYLE = {
    winter: { kind: 0, size: 21, fall: .115, flut: .018, a: '#ffffff', b: '#e8f0ff', cover: '#eef4ff', max: 1, local: .38, grass: '#77704e', n: 1, wet: 0 },
    spring: { kind: 1, size: 34, fall: .085, flut: .05, a: '#ffc9d8', b: '#fff0f3', cover: '#f6bccb', max: .46, local: .8, grass: '#6f8a45', n: .55, wet: 0, leaf: '#ffc4d3' },
    summer: { kind: 2, size: 74, fall: 1.9, flut: 0, a: '#cfe4ee', b: '#eef8fb', cover: '#ffffff', max: 0, local: 0, grass: '#4f7a37', n: .5, wet: 1, leaf: '#5f9440' },
    autumn: { kind: 3, size: 38, fall: .125, flut: .06, a: '#c8431f', b: '#eeb43a', cover: '#b9722a', max: .5, local: .85, grass: '#8b7c42', n: .5, wet: 0, leaf: '#d8702a', fruit: true }
  };
  let st = STYLE[S.season], alive = N;
  function setSeason(k, quiet) {
    S.season = k; st = STYLE[k]; alive = Math.round(N * st.n); pm.uniforms.uKind.value = st.kind; pm.uniforms.uA.value.set(st.a); pm.uniforms.uB.value.set(st.b); U.uCol.value.set(st.cover); U.uGrassA.value.set(st.grass); U.uLocal.value = st.local;
    leaves.visible = !!st.leaf; if (st.leaf) leaves.material.color.set(st.leaf); fruits.visible = !!st.fruit; parts.cap.visible = k === 'winter'; pg.setDrawRange(0, alive);
    rest.fill(0); depth.fill(0); S.rested = 0; S.cover = 0; for (let i = 0; i < N; i++) put(i); if (!quiet) { S.stir = Math.max(S.stir, 1.3); om.y += 1.6; }
    $$('[data-s]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.s === k))); keep();
  }
  const om = new V3(0, 1.4, 0); // 물의 회전(유리구 기준)
  function water(dt, t) {
    const T = S.stir, damped = Math.exp(-dt / 4.2); om.multiplyScalar(Math.exp(-dt / 3.4)); S.stir = Math.max(0, S.stir * damped - dt * .035);
    let n = 0; const rain = st.kind === 2, amp = T * .42;
    for (let i = 0; i < alive; i++) {
      const k = i * 3; let x = P[k], y = P[k + 1], z = P[k + 2];
      if (rest[i]) { if (T > .32 && Math.random() < dt * (T - .25) * 5) { rest[i] = 0; depth[cell(x, z)]--; Q[k + 1] = .25 + Math.random() * .5 * T; } else { n++; continue; } }
      const ph = A[k + 1], s1 = Math.sin(y * 5.1 + t * 1.7), s2 = Math.sin(z * 4.7 - t * 1.3 + 2), s3 = Math.sin(x * 5.3 + t * 1.5 + 4), c1 = Math.sin(z * 9.7 + t * 2.3 + 1), c2 = Math.sin(x * 10.3 - t * 2.1), c3 = Math.sin(y * 9.1 + t * 1.9 + 3);
      const near = 1 - .5 * (x * x + y * y + z * z);
      let vx = om.y * z - om.z * y + amp * (s1 + .55 * c1), vy = om.z * x - om.x * z + amp * (s2 + .55 * c2) - st.fall * (.7 + .5 * A[k]), vz = om.x * y - om.y * x + amp * (s3 + .55 * c3);
      if (st.flut) { vx += st.flut * Math.sin(t * 1.9 + ph * 3); vz += st.flut * Math.cos(t * 1.6 + ph * 5); }
      if (rain && T > .15) vy = lerp(vy, vy * .18, clamp(T));
      const e = 1 - Math.exp(-dt * (rain ? 14 : 5)); Q[k] += (vx * near - Q[k]) * e; Q[k + 1] += (vy - Q[k + 1]) * e; Q[k + 2] += (vz * near - Q[k + 2]) * e;
      x += Q[k] * dt; y += Q[k + 1] * dt; z += Q[k + 2] * dt;
      const r = Math.sqrt(x * x + y * y + z * z); if (r > .93) { const f = .93 / r; x *= f; y *= f; z *= f; const d = (Q[k] * x + Q[k + 1] * y + Q[k + 2] * z) / .8649; if (d > 0) { Q[k] -= d * x; Q[k + 1] -= d * y; Q[k + 2] -= d * z; } }
      const c = cell(x, z), h = top[c] + .004;
      if (y < h) {
        if (rain && T < .4) { let a, b; do { a = Math.random() * 1.8 - .9; b = Math.random() * 1.8 - .9; } while (a * a + b * b > .78); x = a; z = b; y = Math.sqrt(.86 - a * a - b * b); Q[k + 1] = -st.fall; }
        else { y = h; if (T < .55 && !rain && Math.random() < .75) { rest[i] = 1; depth[c]++; Q[k] = Q[k + 1] = Q[k + 2] = 0; } else Q[k + 1] = Math.abs(Q[k + 1]) * .4 + amp * .4; }
      }
      P[k] = x; P[k + 1] = y; P[k + 2] = z;
    }
    pg.attributes.position.needsUpdate = true; S.rested = n / alive; if (st.fall < 1) S.cover = damp(S.cover, S.rested, S.rested > S.cover ? 1.1 : 2.4, dt);
  }
  let blurAt = 0;
  function drift(t) { if (t < blurAt) return; blurAt = t + .12; for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) { const k = j * G + i, d = depth[k] * 2 + (i ? depth[k - 1] : 0) + (i < G - 1 ? depth[k + 1] : 0) + (j ? depth[k - G] : 0) + (j < G - 1 ? depth[k + G] : 0); soft[k] = Math.min(255, soft[k] * .4 + d * (small ? 46 : 26) * .6); } dTex.needsUpdate = true; }

  /* ---------- 바깥: 책상과 받침 ---------- */
  const room = new THREE.Scene(), cam = new THREE.PerspectiveCamera(28, 1, .1, 60), globe = new THREE.Group(); room.add(globe); room.fog = new THREE.Fog('#000', 7.5, 15);
  function wood(w, h, base, dark, lines) { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'), r = rng(lines); g.fillStyle = base; g.fillRect(0, 0, w, h); for (let i = 0; i < lines; i++) { const y = r() * h, a = 4 + r() * 16, f = .5 + r() * 2; g.strokeStyle = dark; g.globalAlpha = .05 + r() * .20; g.lineWidth = .6 + r() * 2.4; g.beginPath(); for (let x = 0; x <= w; x += 16) g.lineTo(x, y + Math.sin(x / w * 6.283 * Math.ceil(f) + i) * a * .4 + Math.sin(x / w * 12.566 + i * 2) * 3); g.stroke(); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t; }
  const pmrem = new THREE.PMREMGenerator(R), env = pmrem.fromScene(new THREE.RoomEnvironment(), .04).texture; room.environment = env; room.environmentIntensity = .4; inner.environment = env; inner.environmentIntensity = .25;
  const deskT = wood(1024, 1024, '#8a5a37', '#3a1f10', 420); deskT.repeat.set(3, 3);
  const desk = new THREE.Mesh(new THREE.PlaneGeometry(26, 26), new THREE.MeshStandardMaterial({ map: deskT, roughness: .55 })); desk.rotation.x = -Math.PI / 2; desk.position.y = -1.32; desk.receiveShadow = true; room.add(desk);
  const baseT = wood(1024, 256, '#5a2f1c', '#1d0c06', 150); baseT.repeat.set(2, 1);
  const prof = [[0, -1.32], [.90, -1.32], [.93, -1.29], [.93, -1.24], [.88, -1.21], [.86, -1.17], [.80, -.90], [.79, -.86], [.82, -.83], [.82, -.77], [.79, -.745], [.70, -.72], [.0, -.72]].map(([a, b]) => new THREE.Vector2(a, b));
  const base = new THREE.Mesh(new THREE.LatheGeometry(prof, 96), new THREE.MeshPhysicalMaterial({ map: baseT, roughness: .42, clearcoat: .7, clearcoatRoughness: .18 })); base.castShadow = base.receiveShadow = true; globe.add(base);
  const brass = new THREE.MeshStandardMaterial({ color: '#c79a4e', metalness: 1, roughness: .3 });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(.735, .022, 14, 90), brass); ring.rotation.x = Math.PI / 2; ring.position.y = -.722; globe.add(ring);
  const pc = document.createElement('canvas'); pc.width = 1024; pc.height = 224; const pT = new THREE.CanvasTexture(pc); pT.colorSpace = THREE.SRGBColorSpace; pT.anisotropy = 8;
  const plate = new THREE.Mesh(new THREE.CylinderGeometry(.823, .872, .205, 40, 1, true, -.60, 1.2), new THREE.MeshStandardMaterial({ map: pT, metalness: .85, roughness: .34 })); plate.position.y = -1.035; globe.add(plate);
  function engrave() {
    const g = pc.getContext('2d'), r = rng(3); const gr = g.createLinearGradient(0, 0, 0, 224); gr.addColorStop(0, '#f0cf8b'); gr.addColorStop(.5, '#d9ad60'); gr.addColorStop(1, '#b98843'); g.fillStyle = gr; g.fillRect(0, 0, 1024, 224);
    for (let i = 0; i < 700; i++) { g.fillStyle = `rgba(${r() < .5 ? '255,240,200' : '90,55,20'},${r() * .10})`; g.fillRect(r() * 1024, r() * 224, 30 + r() * 160, 1); }
    g.strokeStyle = 'rgba(80,46,14,.75)'; g.lineWidth = 3; g.strokeRect(20, 18, 984, 188); for (const x of [40, 984]) { g.fillStyle = '#8a6128'; g.beginPath(); g.arc(x, 112, 9, 0, 7); g.fill(); g.strokeStyle = '#4c300f'; g.beginPath(); g.moveTo(x - 6, 108); g.lineTo(x + 6, 116); g.stroke(); }
    g.textAlign = 'center'; g.textBaseline = 'middle'; let fs = 112; do { g.font = `400 ${fs}px "Song Myung",serif`; fs -= 4; } while (g.measureText(S.msg).width > 850 && fs > 40);
    g.fillStyle = 'rgba(255,244,214,.75)'; g.fillText(S.msg, 513, 118.5); g.fillStyle = '#4a2a0b'; g.fillText(S.msg, 512, 116); pT.needsUpdate = true;
  }
  // 태엽 열쇠
  const key = new THREE.Group(); { const stem = new THREE.Mesh(new THREE.CylinderGeometry(.018, .018, .15, 12), brass); stem.rotation.z = Math.PI / 2; stem.position.x = .05; key.add(stem); for (const s of [-1, 1]) { const w = new THREE.Mesh(new THREE.TorusGeometry(.046, .015, 10, 24), brass); w.position.set(.13, s * .052, 0); w.rotation.y = 0; key.add(w); } key.position.set(.86, -1.03, .16); } globe.add(key);
  const train = buildTrain(brass, base.material); globe.add(train.group);

  /* ---------- 유리 ---------- */
  const rtSize = small ? 900 : 1280, rt = new THREE.WebGLRenderTarget(rtSize, rtSize, { type: THREE.HalfFloatType, samples: 4 }), icam = new THREE.PerspectiveCamera(30, 1, .5, 20);
  const GU = { uTex: { value: rt.texture }, uCam: { value: new V3() }, uVP: { value: new THREE.Matrix4() }, uTop: { value: hex('#0') }, uBot: { value: hex('#0') }, uNight: { value: 0 }, uAur: { value: 0 }, uTime: { value: 0 }, uWin: { value: hex('#fff') }, uRoom: { value: hex('#fff') }, uRot: { value: new THREE.Matrix3() }, uSun: { value: new V3() }, uSunC: { value: hex('#fff') }, uHaze: { value: 0 }, uHazeC: { value: hex('#fff') }, uBow: { value: 0 }, uFlash: { value: 0 }, uTap: { value: new THREE.Vector4(0, 0, 1, 9) } };
  const glass = new THREE.Mesh(new THREE.SphereGeometry(1, 96, 64), new THREE.ShaderMaterial({ uniforms: GU, vertexShader: 'varying vec3 vL;void main(){vL=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `
    uniform sampler2D uTex;uniform vec3 uCam,uTop,uBot,uWin,uRoom,uSun,uSunC;uniform mat4 uVP;uniform mat3 uRot;uniform float uNight,uAur,uTime,uHaze,uBow,uFlash;uniform vec3 uHazeC;uniform vec4 uTap;varying vec3 vL;${NOISE}
    vec3 skyAt(vec3 d,vec2 q){float y=q.y*.5+.5;vec3 c=mix(uBot,uTop,smoothstep(.22,.95,y));
      vec2 g=q*34.;float s=h2(floor(g)+7.);vec2 f=fract(g)-.5;c+=vec3(.9,.95,1.)*step(.955,s)*exp(-dot(f,f)*60.)*uNight*(.6+.4*sin(uTime*2.+s*90.))*1.4;
      vec2 m=q-uSun.xy;c+=uSunC*(smoothstep(.088,.080,length(m))*(1.-.18*n2(m*26.)*uNight)+.20*exp(-dot(m,m)*16.));
      for(int i=0;i<3;i++){float k=float(i);float a=q.y-.34-.13*k-.10*sin(q.x*3.2+uTime*.23+k*1.9)-.05*sin(q.x*8.+uTime*.4);float r=smoothstep(0.,.02,a)*exp(-a*7.)*(.55+.45*n2(vec2(q.x*26.+k*9.,uTime*.5)));c+=mix(vec3(.10,.85,.50),vec3(.45,.30,.95),clamp(a*3.5,0.,1.))*r*uAur*.34;}
      float bw=(length(q-vec2(-.05,-.52))-.90)/.17;c+=(.5+.5*cos(6.283*(.98-bw*.82+vec3(0.,.67,.33))))*smoothstep(0.,.16,bw)*smoothstep(1.,.84,bw)*uBow*.62;c+=vec3(.75,.82,1.)*uFlash*(.35+.65*n2(q*3.));
      return c;}
    float pane(vec3 r,vec3 dir,vec2 sz){vec3 w=normalize(dir),u=normalize(cross(vec3(0,1,0),w)),v=cross(w,u);float k=dot(r,w);if(k<.1)return 0.;vec2 p=vec2(dot(r,u),dot(r,v))/k/sz;vec2 a=abs(p);float m=smoothstep(1.,.93,a.x)*smoothstep(1.,.93,a.y);return m*smoothstep(.025,.07,a.x)*smoothstep(.02,.055,a.y);}
    void main(){vec3 p=normalize(vL),d=normalize(vL-uCam);float D=length(uCam);vec3 c=-uCam/D;float ct=dot(d,c);vec3 e=d-c*ct;float sn=length(e);e/=max(sn,1e-5);float b=sn*D;float tg=acos(clamp(dot(p,uTap.xyz),-1.,1.)),tr=exp(-pow((tg-uTap.w*2.6)*13.,2.))*max(0.,1.-uTap.w*1.25);b+=tr*.10*(1.-b);
      vec3 col=vec3(0.);float al=0.;
      for(int i=0;i<3;i++){float bb=b*(.835+.115*b*b*b)*(1.+(float(i)-1.)*.006*b*b);float s2=bb/D;vec3 dd=c*sqrt(1.-s2*s2)+e*s2;vec4 h=uVP*vec4(uCam+dd,1.);vec2 q=h.xy/h.w;vec4 t=texture2D(uTex,q*.5+.5);vec3 k=skyAt(dd,q/.97)*(1.-clamp(t.a,0.,1.))+t.rgb;if(i==0){col.r=k.r;}else if(i==1){col.g=k.g;al=t.a;}else col.b=k.b;}
      if(uHaze>.003){vec2 hp=vec2(atan(p.x,p.z+.001),p.y);float hz=n2(vec2(hp.x*2.2-uTime*2.6,hp.y*5.+uTime*.7))*.55+n2(vec2(hp.x*5.-uTime*5.2+hp.y*2.,hp.y*13.))*.45;col=mix(col,uHazeC*(.72+.5*hz),clamp(uHaze*(.20+1.05*hz),0.,.86));
        for(int i=0;i<3;i++){float k=float(i),z=9.+k*6.;vec2 g=vec2(hp.x*z-uTime*(13.-k*2.),(hp.y+hp.x*.16)*z*1.15+uTime*(1.5+k)+k*3.7);g.y+=.5*sin(g.x*.35+uTime*2.);vec2 id=floor(g),f=fract(g)-.5;float r=h2(id+k*17.);f-=(vec2(h2(id+3.),h2(id+9.))-.5)*.5;float m=smoothstep(.30,.10,length(f*vec2(.62,1.9))*(1.2-.4*r))*step(.45,r);col=mix(col,uHazeC*(1.15+.35*r)+.06,m*uHaze*.92);}}
      float cosi=max(dot(-d,p),0.);
      // 가장자리: 두꺼운 유리와 물이 방 안 풍경을 뒤집어 보여 준다
      float rim=smoothstep(.86,.995,b);vec3 flip=mix(uRoom*.30,uRoom*1.25,smoothstep(-.5,.9,-p.y));col=mix(col,flip,rim*.72);col*=1.-.35*smoothstep(.90,.965,b)*(1.-smoothstep(.965,1.,b));
      vec3 r=uRot*reflect(d,p);float F=.03+.97*pow(1.-cosi,4.2);
      col+=uWin*pane(r,vec3(-1.05,.80,.92),vec2(.40,.52))*(.24+F*2.)+uWin*pane(-r*vec3(1,1,-1),vec3(1.0,.62,.95),vec2(.24,.30))*.08;
      col+=uRoom*F*(.35+.5*smoothstep(-.2,.8,r.y))*.8;col+=uWin*.06*exp(-pow((b-.965)*36.,2.));col+=(uWin*.8+.35)*tr*.55;
      gl_FragColor=vec4(col,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` })); globe.add(glass);

  // 방: 흐릿한 창과 전구
  const back = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ depthWrite: false, depthTest: false, uniforms: { uAsp: { value: 1 }, uWall: { value: hex('#fff') }, uOut: { value: hex('#fff') }, uLamp: { value: 0 }, uTime: { value: 0 }, uHor: { value: .3 } }, vertexShader: 'varying vec2 q;void main(){q=position.xy;gl_Position=vec4(position.xy,1.,1.);}', fragmentShader: `uniform float uAsp,uLamp,uTime;uniform vec3 uWall,uOut;varying vec2 q;${NOISE}
    float sb(vec2 p,vec2 b,float s){vec2 d=abs(p)-b;return smoothstep(s,-s,max(d.x,d.y));}
    void main(){vec2 p=q*vec2(uAsp,1.);vec3 c=uWall*(.42+.40*exp(-dot(p-vec2(-.6,.5),p-vec2(-.6,.5))*.55))*(1.-.18*q.y);
      vec2 w=p-vec2(-min(uAsp*.62,1.25),.42);float win=sb(w,vec2(.44,.62),.055);float bar=max(sb(w,vec2(.018,.7),.03),sb(w-vec2(0.,.08),vec2(.5,.016),.03));c=mix(c,uOut*(1.05+.35*w.y),win*(1.-bar*.8));c+=uOut*.10*exp(-dot(w,w)*1.1);
      for(int i=0;i<16;i++){float k=float(i);vec2 a=vec2(-1.9+k*.27,.80-.16*sin(k*.9)-.10*cos(k*.35))*vec2(min(uAsp,1.8)/1.6,1.);float r=length(p-a),s=.055+.022*h2(vec2(k,2.));c+=vec3(1.,.62,.26)*uLamp*(smoothstep(s,s*.82,r)*(.24+.10*smoothstep(s*.5,s,r))+.06*exp(-r*r*40.))*(.8+.2*sin(uTime*.7+k*2.));}
      gl_FragColor=vec4(c,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` })); back.frustumCulled = false; back.renderOrder = -10; room.add(back);
  const keyL = new THREE.DirectionalLight('#ffd9a8', 2.2), hemi2 = new THREE.HemisphereLight('#ffe6c8', '#4a2c1a', .5); keyL.position.set(-3.2, 4, 3.2); keyL.castShadow = true; keyL.shadow.mapSize.setScalar(1024); keyL.shadow.radius = 7; Object.assign(keyL.shadow.camera, { left: -2.5, right: 2.5, top: 2.5, bottom: -2.5, near: .5, far: 12 }); room.add(keyL, hemi2);
  const ball = new THREE.Mesh(new THREE.SphereGeometry(.97, 32, 20), new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false })); ball.castShadow = true; globe.add(ball);
  // 유리를 지나 책상에 맺힌 빛
  const cau = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 3), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uC: { value: hex('#fff') }, uTime: { value: 0 } }, vertexShader: 'varying vec2 u;void main(){u=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `uniform vec3 uC;uniform float uTime;varying vec2 u;${NOISE}void main(){vec2 p=u*vec2(1.,1.1);float r=length(p);float w=n2(p*5.+vec2(uTime*.12,0.))+.5*n2(p*13.-uTime*.1);float a=exp(-r*r*5.)*(.5+.7*pow(w/1.5,2.))*smoothstep(1.,.6,r);gl_FragColor=vec4(uC*a,1.);
      #include <colorspace_fragment>
    }` })); cau.rotation.x = -Math.PI / 2; cau.position.set(1.15, -1.312, -.55); room.add(cau);

  /* ---------- 시간 ---------- */
  const mixc = (a, b, t) => hex(a).lerp(hex(b), clamp(t)), sm = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
  function light() {
    const h = S.hour, s = Math.sin((h - 6) / 12 * Math.PI), day = sm(-.12, .35, s), dusk = Math.exp(-((s - .04) ** 2) / .035), night = 1 - sm(-.28, .06, s), cloudy = S.season === 'summer' ? 1 : 0;
    const a = (h - 6) / 12 * Math.PI; if (s > -.06) sun.position.set(-Math.cos(a) * 2.0, Math.max(.35, s * 2.2), .9); else sun.position.set(.9, 1.9, 1.0);
    sun.color.copy(mixc('#8fb0ff', '#fff0d6', day)).lerp(hex('#ff8a48'), dusk * .72); sun.intensity = lerp(1.05, 3.1 - cloudy * 1.7, day) * (1 - .15 * dusk);
    hemi.color.copy(mixc('#3a5596', '#cfe2f6', day)).lerp(hex('#d98a86'), dusk * .5); hemi.groundColor.copy(mixc('#1f1c2c', '#7a644a', day)); hemi.intensity = lerp(.85, 1.25, day); rimL.intensity = lerp(.8, .3, day);
    const lit = 1 - sm(.0, .30, s); parts.glow.material.emissiveIntensity = lit * 2.1; S.lit = lit;
    GU.uTop.value.copy(mixc('#070f26', cloudy ? '#8299a6' : '#4b8fc6', day)).lerp(hex('#4a3a78'), dusk * .62); GU.uBot.value.copy(mixc('#1d3357', cloudy ? '#b4c2c6' : '#cfe6ef', day)).lerp(hex('#ff9a5e'), dusk * .85);
    GU.uNight.value = night; GU.uAur.value = S.season === 'winter' ? sm(.75, 1, night) * (1 - sm(-.95, -.55, s)) * 1.0 + (S.season === 'winter' && s < -.55 ? 0 : 0) : 0; S.aur = GU.uAur.value;
    const sx = s > -.06 ? -Math.cos(a) * .72 : .40, sy = s > -.06 ? s * .62 + .10 : .56; GU.uSun.value.set(sx, sy, 0); GU.uSunC.value.copy(s > -.06 ? mixc('#ff9a50', '#fff3cc', s * 2) : hex('#f6edcf')).multiplyScalar((s > -.06 ? 1.5 : .95) * (1 - .85 * cloudy));
    const pl = pm.uniforms.uLight.value.copy(mixc('#8fa9dd', '#ffffff', day)).lerp(hex('#ffc6a0'), dusk * .5); pl.multiplyScalar(lerp(.62, 1.02, day)); pm.uniforms.uWarm.value = lit;
    // 방 안도 같은 시각
    const o = back.material.uniforms; o.uOut.value.copy(mixc('#1b2c52', '#dfeaf0', day)).lerp(hex('#ff9d63'), dusk * .75); o.uWall.value.copy(mixc('#53301f', '#c6a582', day)).lerp(hex('#a5593a'), dusk * .4); o.uLamp.value = 1 - sm(.05, .5, s);
    keyL.color.copy(mixc('#ffb870', '#fff1da', day)); keyL.intensity = lerp(1.35, 2.5, day); hemi2.intensity = lerp(.34, .9, day); room.environmentIntensity = lerp(.22, .5, day);
    GU.uWin.value.copy(mixc('#ffbf7a', '#f4fbff', day)).lerp(hex('#ffb27a'), dusk * .5).multiplyScalar(lerp(.42, .95, day)); GU.uRoom.value.copy(o.uWall.value).multiplyScalar(1.1); cau.material.uniforms.uC.value.copy(GU.uBot.value).lerp(hex('#ffd9a0'), .6).multiplyScalar(lerp(.07, .16, day));
    room.fog.color.copy(o.uWall.value).multiplyScalar(.52); document.body.classList.toggle('day', day > .6); U.uWet.value = st.wet; sun.shadow.needsUpdate = true;
    const hh = Math.floor(h) % 24, part = hh < 5 ? '한밤' : hh < 7 ? '새벽' : hh < 12 ? '아침' : hh < 17 ? '낮' : hh < 20 ? '저녁' : '밤'; $('#clock').textContent = `${part} ${hh % 12 || 12}시`;
  }

  /* ---------- 눈보라: 세게 흔들면 앞이 안 보이게 몰아치고, 그친 뒤 창에 불이 하나씩 돌아온다 ---------- */
  const HAZE = { winter: '#dfe9f8', spring: '#f7bccd', summer: '#5f7480', autumn: '#d98a45' }, storm = { left: 0, haze: 0, after: 0, n: 0, bolt: 0, bow: 0, aur: 0, gust: 0, count: 0 }, glint = new Float32Array(6);
  const bell = (n, at = 0, g = .07) => { const f = 698.46 * 2 ** (n / 12), t = audio.now + at; audio.tone({ freq: f, dur: 1.7, gain: g, send: .5, at: t }); audio.tone({ freq: f * 2.76, dur: .5, gain: g * .28, send: .4, at: t }); };
  /** 유리를 두드린 소리. h는 위아래 자리(-1~1): 위쪽일수록 높다 */
  function ting(h, k = 1) { const f = 1180 * 2 ** ((Math.round((h + 1) * 3.5) * 2.4 - 3) / 12), t = audio.now; for (const [m, g, d] of [[1, .075, 1.5], [2.32, .034, .9], [4.25, .02, .5], [6.63, .01, .25]]) audio.tone({ freq: f * m, dur: d, gain: g * k, send: .4, at: t }); audio.noise({ dur: .012, freq: 6200, gain: .06 * k, q: 2, at: t }); }
  function startStorm() {
    storm.left = 2.5; storm.after = 0; storm.n = 0; storm.count++; storm.bow = 0; storm.aur = 0; haptic([20, 30, 20, 30, 40]); if (!audio.ctx) return; const t = audio.now;
    audio.noise({ dur: 3.4, freq: 300, slideTo: 1250, gain: .20, q: .9, send: .3, at: t }); audio.noise({ dur: 2.9, freq: 900, slideTo: 420, gain: .10, q: 2.4, send: .3, at: t + .5 }); audio.tone({ freq: 196, slideTo: 330, dur: 2.2, gain: .035, attack: .6, send: .4, at: t + .1 }); for (let i = 0; i < 5; i++) audio.tone({ freq: 340 - i * 34, slideTo: 90, dur: .1, gain: .05, type: 'triangle', at: t + .1 + i * .11 });
  }
  function tempest(dt) {
    const on = storm.left > 0; if (S.stir > 1.72 && !on && storm.after === 0) startStorm(); else if (S.stir > 1.72 && on) storm.left = Math.max(storm.left, 1.4);
    if (on) { storm.left -= dt; S.stir = Math.max(S.stir, 1.35); om.y += dt * 5.2; om.clampLength(0, 4.6); if (!reduced()) { G0.p.x += Math.sin(T * 61) * .0035; } if ((storm.gust -= dt) < 0) { storm.gust = .5 + Math.random() * .3; if (S.season === 'summer') { storm.bolt = reduced() ? .15 : 1; if (audio.ctx) { audio.noise({ dur: 1.3, band: 'lowpass', freq: 700, slideTo: 70, gain: .42, send: .4 }); audio.noise({ dur: .09, freq: 3200, gain: .14 }); } } else if (audio.ctx) audio.noise({ dur: .4, freq: 700 + Math.random() * 900, slideTo: 400, gain: .07, q: 1.4, pan: Math.random() * 1.4 - .7 }); }
      if (storm.left <= 0) { storm.after = 1e-3; storm.next = .9; } }
    else if (storm.after > 0) { storm.after += dt; S.stir = Math.min(S.stir, lerp(1.3, .5, clamp(storm.after / 2)));
      if (storm.after > storm.next && storm.n < 6) { const i = [1, 2, 3, 5, 4, 0][storm.n]; LIT[i] = 1; glint[i] = 1; if (audio.ctx) { bell([0, 4, 7, 9, 12, 16][storm.n], 0, .085); if (storm.n === 5) for (const [k, n] of [7, 12, 16, 19, 24].entries()) bell(n, .32 + k * .09, .05); } storm.n++; storm.next += .34; haptic(6); }
      if (storm.n >= 6) { if (S.season === 'summer') storm.bow = 1; else if (S.season === 'winter' && S.lit > .4) storm.aur = 1; if (storm.after > 5) storm.after = 0; } }
    storm.haze = damp(storm.haze, on ? 1 : 0, on ? 5.5 : 1.15, dt); storm.bolt *= Math.exp(-dt * 5.5); if (storm.aur > 0 && !storm.after) storm.aur = Math.max(0, storm.aur - dt / 16); if (storm.bow > 0 && !storm.after) storm.bow = Math.max(0, storm.bow - dt / 14);
    GU.uHaze.value = storm.haze * (reduced() ? .6 : 1); GU.uHazeC.value.set(HAZE[S.season]).multiplyScalar(lerp(.52, 1.02, 1 - S.lit)); GU.uFlash.value = storm.bolt; GU.uBow.value = damp(GU.uBow.value, storm.bow * (S.lit > .7 ? .35 : 1), 1.6, dt); GU.uAur.value = damp(GU.uAur.value, Math.max(S.aur, storm.aur * 1.5 * GU.uNight.value), storm.aur ? 1.4 : 4, dt);
    for (let i = 0; i < 6; i++) { if (on && storm.haze > .35 + i * .08) LIT[i] = LIT[i] > .06 ? LIT[i] * (Math.random() < .35 ? .4 : 1) : 0; glint[i] *= Math.exp(-dt * 3.4); shown[i] = LIT[i] * (1 + glint[i] * 1.5); }
    lights.forEach((l, i) => { l.intensity = S.lit * (i ? .085 : .17) * LIT[i] * (1 + glint[i] * 2.2); }); GU.uTap.value.w += dt;
  }
  const shown = new Float32Array(6).fill(1); glowM.userData.lit = shown;

  /* ---------- 잡고 흔들기 ---------- */
  const G0 = { p: new V3(), v: new V3(), a: new V3(), tilt: new V3(), yaw: -.05, vy: 0 }, goal = new V3(); let hold = null, orbit = null, W = 1, H = 1, scale = 1, lastSwish = 0;
  function resize() { W = innerWidth; H = innerHeight; R.setSize(W, H, false); cam.aspect = W / H; const port = W / H < .8, low = port && H < 800, dist = port ? Math.min(8.6, 3.05 / (W / H) + 1.6) * (low ? 1.14 : 1) : 6.3; cam.position.set(port ? 0 : .0, port ? 1.05 : .95, dist); cam.fov = 28; const off = port ? [0, H * (low ? .125 : .085)] : [W >= 600 && W <= 1000 && H <= 500 ? W * .2 : W * .055, H * .01]; cam.lookAt(0, -.22, 0); cam.setViewOffset(W, H, off[0], off[1], W, H); cam.updateProjectionMatrix(); back.material.uniforms.uAsp.value = W / H; const a = new V3(0, 0, 0).project(cam), b = new V3(1, 0, 0).project(cam); scale = (b.x - a.x) * W / 2; }
  addEventListener('resize', resize); resize();
  const at = (e) => { const c = globe.position.clone().project(cam), x = (c.x * .5 + .5) * W, y = (-c.y * .5 + .5) * H; return Math.hypot(e.clientX - x, e.clientY - y) / scale; };
  /** 누른 자리를 유리구 안 좌표로. 유리면 유리 위의 점, 받침이면 false */
  const tv = new V3(), td = new V3(); function touchAt(e) { tv.set(e.clientX / W * 2 - 1, 1 - e.clientY / H * 2, .5).unproject(cam); td.copy(tv).sub(cam.position).normalize(); const q = cam.position.clone().sub(globe.position), b = q.dot(td), c = q.lengthSq() - 1, D = b * b - c; if (D < 0) return null; q.addScaledVector(td, -b - Math.sqrt(D)); return q.y < -.70 ? null : q; }
  function tap(e) { // 유리는 팅 하고 울리고 눈이 화르르 일어난다. 받침과 열쇠를 누르면 태엽이 감긴다
    const q = touchAt(e), x = (e.clientX / W * 2 - 1), c = globe.position.clone().project(cam), dx = (x - c.x) * W / 2 / scale, dy = (-(e.clientY / H * 2 - 1) - c.y) * H / 2 / scale;
    if (q) { globe.updateMatrixWorld(true); const l = q.clone().add(globe.position).applyMatrix4(globe.matrixWorld.clone().invert()).normalize(); GU.uTap.value.set(l.x, l.y, l.z, 0); ting(q.y); G0.v.x -= clamp(dx, -1, 1) * 2.2; G0.v.y += 1.1; stirBy(.42, -dx * 2.4, 2, .3); glint[1 + Math.floor(Math.random() * 5)] = 1; for (let i = 0; i < alive; i++) if (rest[i] && Math.random() < .45) { rest[i] = 0; depth[cell(P[i * 3], P[i * 3 + 2])]--; Q[i * 3] = (Math.random() - .5) * .8; Q[i * 3 + 1] = .5 + Math.random() * 1.1; Q[i * 3 + 2] = (Math.random() - .5) * .8; } return true; }
    if (Math.abs(dx) < 1.12 && dy < -.70 && dy > -1.38) { G0.v.y += .8; audio.tone({ freq: 190, slideTo: 120, dur: .12, gain: .14, type: 'triangle' }); windUp(); return true; }
    G0.v.y += .7; G0.vy += (dx > 0 ? 1 : -1) * 1.2; audio.tone({ freq: 128, slideTo: 82, dur: .14, gain: .16, type: 'triangle' }); audio.noise({ dur: .05, freq: 500, gain: .09 }); return false;
  }
  cv.addEventListener('pointerdown', (e) => { audio.ensure(); startBed(); motionAsk(); cv.setPointerCapture(e.pointerId); tap(e); if (at(e) < 1.12) { hold = { id: e.pointerId, x: e.clientX, y: e.clientY, px: G0.p.x, py: G0.p.y }; goal.copy(G0.p); cv.classList.add('hold'); $('#hint').classList.add('off'); audio.noise({ dur: .05, freq: 2600, gain: .03, q: 3 }); } else orbit = { id: e.pointerId, x: e.clientX }; });
  cv.addEventListener('pointermove', (e) => { if (hold?.id === e.pointerId) { goal.set(clamp(hold.px + (e.clientX - hold.x) / scale, -1.1, 1.1), clamp(hold.py - (e.clientY - hold.y) / scale, -.05, .9), 0); } else if (orbit?.id === e.pointerId) { const d = (e.clientX - orbit.x) / scale; orbit.x = e.clientX; G0.yaw += d * .9; G0.vy = lerp(G0.vy, d * 50, .4); } });
  const rel = (e) => { if (hold?.id === e.pointerId) { hold = null; cv.classList.remove('hold'); } if (orbit?.id === e.pointerId) orbit = null; }; cv.addEventListener('pointerup', rel); cv.addEventListener('pointercancel', rel);
  function kick(x, y, z = 0) { G0.v.x += x; G0.v.y += y; stirBy(Math.hypot(x, y) * .28, x, y, z); }
  function stirBy(e, x, y, z = 0) { S.stir = Math.min(2.1, S.stir + e); om.x += clamp(-y * .10 + z, -1, 1) * .9; om.z += clamp(-x * .10, -1, 1) * .8; om.y += clamp(x * .16, -1.4, 1.4); om.clampLength(0, 4.2); }
  function move(dt) {
    const pv = G0.v.clone(), k = hold ? 260 : 74, c = hold ? 24 : 7.5, tx = hold ? goal.x : 0, ty = hold ? goal.y : 0;
    G0.v.x += ((tx - G0.p.x) * k - G0.v.x * c) * dt; G0.v.y += ((ty - G0.p.y) * k - G0.v.y * c) * dt; G0.p.addScaledVector(G0.v, dt);
    if (G0.p.y < 0) { const hit = -G0.v.y; G0.p.y = 0; if (hit > .35) { audio.tone({ freq: 118, type: 'triangle', dur: .16, gain: clamp(hit * .07, .02, .16), slideTo: 74 }); audio.noise({ dur: .06, freq: 420, gain: clamp(hit * .05, .01, .1) }); haptic(14); stirBy(hit * .08, 0, hit); } G0.v.y = Math.max(0, hit * .22); }
    const ax = (G0.v.x - pv.x) / dt, ay = (G0.v.y - pv.y) / dt, m = Math.hypot(ax, ay); if (m > 12) { stirBy(Math.min(m, 160) * dt * .040, ax * dt * 1.6, ay * dt * 1.6); if (audio.ctx && performance.now() - lastSwish > 130 && m > 26) { lastSwish = performance.now(); audio.noise({ dur: .26, freq: 700 + m * 6, slideTo: 380, gain: clamp(m / 1600, .01, .07), q: .8, pan: clamp(G0.p.x), send: .15 }); } }
    G0.tilt.z = damp(G0.tilt.z, clamp(-G0.v.x * .075, -.42, .42), 12, dt); G0.tilt.x = damp(G0.tilt.x, clamp(-G0.v.y * .05, -.25, .25), 12, dt);
    if (!orbit) { G0.yaw += G0.vy * dt; G0.vy *= Math.exp(-2.2 * dt); if (Math.abs(G0.vy) > .02) om.y -= G0.vy * dt * .5; }
    if (S.wind > 0) { G0.yaw += dt * .16 * Math.min(1, S.wind / 6); }
    globe.position.copy(G0.p); globe.rotation.set(G0.tilt.x, G0.yaw, G0.tilt.z);
  }
  // 휴대폰을 직접 흔들기
  let asked = false; const onMotion = (e) => { const a = e.acceleration; if (!a || a.x == null) return; const m = Math.hypot(a.x, a.y, a.z); if (m > 4.5) { G0.v.x += -a.x * .016; G0.v.y += Math.abs(a.y) * .012; stirBy(m * .010, a.x * .25, a.y * .25); $('#hint').classList.add('off'); } };
  function motionAsk() { if (asked || !('DeviceMotionEvent' in window) || !matchMedia('(pointer: coarse)').matches) return; asked = true; const f = DeviceMotionEvent.requestPermission; if (f) f.call(DeviceMotionEvent).then((r) => r === 'granted' && addEventListener('devicemotion', onMotion)).catch(() => {}); else addEventListener('devicemotion', onMotion); }
  cv.addEventListener('keydown', (e) => { const k = { ArrowLeft: [-5, 1], ArrowRight: [5, 1], ArrowUp: [0, 5], ' ': [4, 4] }[e.key]; if (k) { audio.ensure(); kick(...k); $('#hint').classList.add('off'); e.preventDefault(); } else if (e.key === 'a' || e.key === 'd') G0.vy += e.key === 'a' ? -2 : 2; });

  /* ---------- 오르골과 바람 ---------- */
  let bed = null; function startBed() { const c = audio.ctx; if (!c || bed) return; const n = c.createBufferSource(), b = c.createBuffer(1, c.sampleRate * 3, c.sampleRate), d = b.getChannelData(0); let l = 0; for (let i = 0; i < d.length; i++) { l = l * .92 + (Math.random() * 2 - 1) * .08; d[i] = l * 3; } const f = c.createBiquadFilter(), g = c.createGain(); f.type = 'bandpass'; f.Q.value = .5; g.gain.value = 0; n.buffer = b; n.loop = true; n.connect(f).connect(g).connect(audio.master); n.start(); bed = { f, g }; }
  const s = { 5: -5, 6: -3, 1: 0, 2: 2, 3: 4, '5h': 7 }, ARI = [[5, 1.5], [6, .5], [5, .5], [6, .5], [1, 1.5], [2, .5], [1, .5], [2, .5], [3, 1], [2, .5], [1, .5], [6, 1], [5, 1.5], [6, .5], [5, .5], [6, .5], [1, 1.5], [2, .5], [1, .25], [6, .25], [5, .25], [6, .25], [1, 1.5], [2, .5], [1, 1], [1, 3], ['5h', 2], ['5h', 1], ['5h', 1], [3, 1], [2, 1], [3, 1], [2, .5], [1, .5], [6, 1], [5, 1.5], [6, .5], [5, .5], [6, .5], [1, 1.5], [2, .5], [1, .25], [6, .25], [5, .25], [6, .25], [1, 1.5], [2, .5], [1, 1], [1, 3]].map(([n, d]) => [s[n], d]);
  const NIGHT = [[0, 1.5], [2, .5], [0, 1], [-3, 3], [0, 1.5], [2, .5], [0, 1], [-3, 3], [7, 2], [7, 1], [4, 3], [5, 2], [5, 1], [0, 3], [2, 2], [2, 1], [5, 1.5], [4, .5], [2, 1], [0, 1.5], [2, .5], [0, 1], [-3, 3], [2, 2], [2, 1], [5, 1.5], [4, .5], [2, 1], [0, 1.5], [2, .5], [0, 1], [-3, 3], [7, 2], [7, 1], [10, 1.5], [7, .5], [4, 1], [5, 3], [9, 3], [5, 1.5], [0, .5], [-3, 1], [0, 1.5], [-2, .5], [-5, 1], [-7, 4]];
  const mb = { i: 0, at: 0 };
  function music() {
    if (S.wind <= 0 || !audio.ctx) return; const tune = S.season === 'winter' ? NIGHT : ARI, now = audio.now; if (mb.at < now) mb.at = now + .05;
    while (mb.at < now + .25 && S.wind > 0) { const [n, d] = tune[mb.i % tune.length], slow = 1 + 1.3 * clamp(1 - S.wind / 7) ** 2, f = 698.46 * 2 ** (n / 12) * (1 + (Math.random() - .5) * .002); audio.tone({ freq: f, dur: 1.5, gain: .055, send: .45, at: mb.at }); audio.tone({ freq: f * 3.01, dur: .22, gain: .013, send: .3, at: mb.at }); audio.tone({ freq: f / 2, dur: .9, gain: .016, send: .3, at: mb.at }); audio.noise({ at: mb.at, dur: .012, freq: 5200, gain: .012 }); const w = 1 + ((n + 12) % 5); setTimeout(() => { glint[w] = Math.max(glint[w], .75); }, (mb.at - now) * 1000); mb.at += d * .40 * slow; mb.i++; }
  }
  function windUp() { audio.ensure(); startBed(); if (S.wind <= 0) { mb.i = 0; train.a = -G0.yaw - 1.05; const t = audio.now + .55; for (const d of [0, .3]) for (const f of [659, 831]) audio.tone({ freq: f, dur: d ? .5 : .18, gain: .04, type: 'triangle', attack: .02, send: .4, at: t + d }); mb.at = t + .7; } S.wind = Math.min(60, S.wind + 26); S.crank = 1; for (let i = 0; i < 9; i++) audio.noise({ at: audio.now + i * .055, dur: .02, freq: 2400 + (i % 2) * 700, gain: .05, q: 5 }); haptic(20); }

  /* ---------- 조작 ---------- */
  $$('[data-s]').forEach((b) => { b.onclick = () => { audio.ensure(); startBed(); setSeason(b.dataset.s); light(); kick((Math.random() - .5) * 5, 3.2); }; });
  $('#hour').value = S.hour; $('#hour').oninput = (e) => { S.hour = +e.target.value; light(); }; $('#hour').onchange = keep;
  $('#b-wind').onclick = windUp;
  $('#b-text').onclick = () => { const f = $('#text-sheet'); f.hidden = !f.hidden; $('#b-text').setAttribute('aria-expanded', String(!f.hidden)); if (!f.hidden) { $('#msg').value = S.msg; $('#msg').focus(); } };
  $('#text-sheet').onsubmit = (e) => { e.preventDefault(); S.msg = $('#msg').value.trim().slice(0, 16); engrave(); keep(); $('#text-sheet').hidden = true; $('#b-text').setAttribute('aria-expanded', 'false'); audio.ensure(); for (let i = 0; i < Math.max(1, S.msg.length); i++) audio.tone({ freq: 2100 + i * 60, type: 'square', dur: .03, gain: .012, at: audio.now + i * .06, cutoff: 5000 }); G0.vy = 0; const t = G0.yaw % 6.2832; G0.yaw = t; S.face = true; };
  $('#b-share').onclick = () => { const h = new URLSearchParams({ s: S.season, t: S.hour, m: S.msg }); WonderLab.share({ title: '마을이 든 스노우볼', text: S.msg ? `스노우볼을 보내요. “${S.msg}”` : '스노우볼을 보내요.', url: `${location.origin}${location.pathname}#${h}` }); };
  $('#b-save').onclick = () => { frame(0); savePNG(cv, 'snow-globe'); };
  audio.bindMute($('#b-mute')); $('#b-mute').addEventListener('click', startBed);
  addEventListener('hashchange', () => { readState(); setSeason(S.season); $('#hour').value = S.hour; light(); engrave(); });

  /* ---------- 매 프레임 ---------- */
  const inv = new THREE.Matrix4(), cl = new V3(), up = new V3(); let T = 0;
  function frame(dt) {
    T += dt; const t = T; let left = Math.min(dt, .05); while (left > 1e-4) { const h = Math.min(left, 1 / 90); move(h); left -= h; }
    if (S.face) { G0.yaw = damp(G0.yaw, Math.round(G0.yaw / 6.2832) * 6.2832, 4, dt); }
    if (orbit) S.face = false;
    water(Math.min(dt, .05), t); drift(t);
    U.uCover.value = Math.min(st.max, S.cover * 1.12); U.uT.value = t; pm.uniforms.uTime.value = reduced() ? 0 : t; pm.uniforms.uSize.value = st.size * rtSize / 1000 * 1.05 * (1 + storm.haze * .55);
    { const want = S.season === 'winter' && S.cover > .86 ? 1 : 0; if (want && !man.up && t > 1 && audio.ctx) { audio.tone({ freq: 330, slideTo: 990, dur: .16, gain: .1, type: 'triangle' }); [12, 16, 19].forEach((n, i) => bell(n, .14 + i * .09, .045)); } man.up = want; man.vs = (man.vs || 0) + ((want - man.k0) * 170 - (man.vs || 0) * 9) * Math.min(dt, .03); man.k0 = clamp(man.k0 + man.vs * Math.min(dt, .03), 0, 1.6); man.scale.set(man.k0 * (2 - Math.min(1.3, man.k0)), man.k0, man.k0 * (2 - Math.min(1.3, man.k0))); if (!want && man.k0 < .01) man.vs = 0; }
    tempest(Math.min(dt, .05)); train.step(Math.min(dt, .05), S.wind > 0 ? (.25 + .75 * clamp(S.wind / 7)) * clamp((26 - S.wind) * 2 + 1.2) : 0);
    if (S.wind > 0) { S.wind -= dt; music(); key.rotation.x -= dt * 1.1; } if (S.crank > 0) { S.crank -= dt * 1.8; key.rotation.x += dt * 13; }
    if (bed) { const a = audio.now; bed.g.gain.setTargetAtTime(S.season === 'summer' ? .05 : .010 + .05 * Math.min(1, S.stir), a, .25); bed.f.frequency.setTargetAtTime(S.season === 'summer' ? 2600 : 420 + 260 * S.stir, a, .25); }
    // 유리구 기준 좌표에서 안쪽 카메라를 놓고 먼저 그린다
    globe.updateMatrixWorld(true); inv.copy(globe.matrixWorld).invert(); cl.copy(cam.position).applyMatrix4(inv); const D = cl.length(); icam.position.copy(cl); up.set(0, 1, 0).transformDirection(inv); icam.up.copy(up); icam.lookAt(0, 0, 0); icam.fov = 2 * Math.asin(.975 / D) * 180 / Math.PI; icam.near = D - 1.1; icam.far = D + 1.1; icam.updateProjectionMatrix(); icam.updateMatrixWorld(true);
    GU.uCam.value.copy(cl); GU.uVP.value.multiplyMatrices(icam.projectionMatrix, icam.matrixWorldInverse); GU.uRot.value.setFromMatrix4(globe.matrixWorld); GU.uTime.value = back.material.uniforms.uTime.value = cau.material.uniforms.uTime.value = reduced() ? 0 : t;
    R.setRenderTarget(rt); R.setClearColor(0, 0); R.clear(); R.render(inner, icam); R.setRenderTarget(null); R.setClearColor(0, 1); R.render(room, cam);
  }
  setSeason(S.season, true); if (st.fall < 1) { for (let i = 0; i < alive * .55; i++) { let x, z; do { x = rp() * 1.8 - .9; z = rp() * 1.8 - .9; } while (x * x + z * z > .74); const c = cell(x, z); P.set([x, top[c] + .004, z], i * 3); rest[i] = 1; depth[c]++; } S.cover = .55; } light(); engrave(); document.fonts?.load('400 60px "Song Myung"', S.msg || '가').then(engrave);
  loop({ render: (_, dt) => frame(dt) });
  window.__lab = { S, G0, storm, train, kick, windUp, LIT, man, get stir() { return S.stir; }, setSeason, light, frame, info: R.info, set hour(h) { S.hour = h; light(); } };
}
