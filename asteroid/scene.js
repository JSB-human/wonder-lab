// 책상 위 서울 지형 모형. 길이 단위는 km (x 동쪽, z 남쪽, y 위). 산 높이만 VE배로 키운다.
import * as THREE from '../lib/three.js';
import { rng, clamp, lerp } from '../lib/kit.js';
import { KM_LAT, kmLon } from './model.js';
import { LAND, SEOUL, HAN } from './geo.js';

export const C = { lat: 37.56, lon: 126.985 }, VE = 4, HX = 22, HZ = 18, TOP = 1.7, SHEET = 35, NR = 11;
const KX = kmLon(C.lat);
export const toXZ = (lat, lon) => [(lon - C.lon) * KX, -(lat - C.lat) * KM_LAT];
export const toLL = (x, z) => ({ lat: C.lat - z / KM_LAT, lon: C.lon + x / KX });

/* 봉우리 [위도, 경도, 높이 m]: 알려진 높이, 위치와 능선은 어림 */
const PEAKS = [[37.6588, 126.9779, 836], [37.629, 126.976, 714], [37.6989, 127.0154, 740], [37.699, 127.081, 637], [37.664, 127.095, 508], [37.445, 126.964, 632], [37.438, 126.938, 481], [37.418, 127.042, 618], [37.585, 126.958, 338], [37.593, 126.974, 342], [37.5512, 126.9882, 270], [37.577, 126.945, 296], [37.571, 127.1, 348], [37.471, 127.008, 293], [37.474, 127.079, 293], [37.517, 127.225, 657], [37.48, 127.187, 522], [37.611, 126.905, 235], [37.705, 126.95, 487], [37.6, 126.826, 125], [37.6, 127.112, 282], [37.464, 126.868, 200], [37.585, 126.805, 128], [37.693, 126.788, 208]];
const STREAMS = [[127.054, 37.72, 127.056, 37.68, 127.058, 37.65, 127.067, 37.62, 127.075, 37.59, 127.06, 37.565, 127.045, 37.553, 127.025, 37.5365], [126.925, 37.397, 126.898, 37.44, 126.885, 37.48, 126.872, 37.515, 126.878, 37.54, 126.872, 37.558], [127.11, 37.39, 127.125, 37.44, 127.11, 37.475, 127.085, 37.49, 127.067, 37.505, 127.065, 37.523]];
/* 도시 [경도, 위도, 퍼짐 km, 높이감] */
const TOWNS = [[126.982, 37.567, 2.6, 1], [126.926, 37.523, 1.2, 1], [127.04, 37.503, 3, .95], [127.1, 37.51, 2.2, .9], [126.967, 37.533, 1.2, .8], [126.925, 37.554, 2, .5], [126.897, 37.503, 3, .6], [126.892, 37.579, 1.2, .6], [127.056, 37.544, 2, .55], [127.045, 37.583, 2.2, .5], [127.065, 37.652, 2.2, .7], [126.875, 37.528, 1.8, .7], [126.83, 37.56, 2.4, .5], [126.92, 37.61, 1.8, .4], [127.02, 37.637, 1.7, .45], [126.775, 37.66, 3, .65], [126.78, 37.5, 3.2, .6], [126.93, 37.405, 2, .55], [126.865, 37.478, 1.7, .55], [126.99, 37.43, .9, .4], [127.115, 37.4, 2, .75], [127.13, 37.44, 1.8, .5], [127.13, 37.6, 1.3, .5], [127.19, 37.56, 1.5, .55], [127.14, 37.478, 1.2, .6], [126.83, 37.634, 1.8, .55], [126.98, 37.485, 1.6, .45], [127.13, 37.54, 2, .6], [127.15, 37.625, 1.2, .5], [127.02, 37.603, 2, .4], [127.085, 37.592, 1.8, .45], [126.85, 37.52, 2, .4], [127, 37.54, 2, .4]].map(([lo, la, r, h]) => [...toXZ(la, lo), r, h]);

/* ---------- 지형 굽기 ---------- */
const NX = 353, NZ = 289, H = new Float32Array(NX * NZ);
const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
const vn = (x, y) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g); return lerp(lerp(hash(i, j), hash(i + 1, j), u), lerp(hash(i, j + 1), hash(i + 1, j + 1), u), v); };
const ridge = (x, y) => { let s = 0, a = .55, k = 1; for (let o = 0; o < 4; o++) { s += a * (1 - Math.abs(vn(x * k + o * 9.1, y * k + 3.7) * 2 - 1)); a *= .5; k *= 2.1; } return s; };
const river = []; for (let i = 0; i < HAN.length; i += 2) river.push(toXZ(HAN[i + 1] / 1e4, HAN[i] / 1e4));
const curve = new THREE.CatmullRomCurve3(river.map(([x, z]) => new THREE.Vector3(x, 0, z)), false, 'centripetal').getPoints(420).filter((p) => Math.abs(p.x) < HX + 3 && Math.abs(p.z) < HZ + 3);
const riverD = (x, z) => { let m = 1e9; for (let i = 0; i < curve.length; i++) { const dx = x - curve[i].x, dz = z - curve[i].z, d = dx * dx + dz * dz; if (d < m) m = d; } return Math.sqrt(m); };
const riverW = (x) => .5 + .1 * Math.sin(x * .7 + 1) + .05 * Math.sin(x * 2.3);
{
  const pk = PEAKS.map(([la, lo, m]) => [...toXZ(la, lo), m / 1000, .75 + m / 520]);
  for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) {
    const x = (i / (NX - 1) * 2 - 1) * HX, z = (j / (NZ - 1) * 2 - 1) * HZ;
    const wx = x + (vn(x * .7, z * .7) - .5) * 1.5, wz = z + (vn(x * .7 + 40, z * .7) - .5) * 1.5;
    let s = 0; for (const p of pk) { const d = Math.hypot(wx - p[0], wz - p[1]) / p[3]; if (d < 4.5) s += (p[2] * Math.exp(-(d ** 1.2))) ** 3; }
    const core = Math.cbrt(s), rg = ridge(x * .55, z * .55), rd = riverD(x, z);
    let h = core * (.55 + .62 * rg) + .016 + .03 * vn(x * .35 + 7, z * .35);
    h = lerp(.008, h, clamp((rd - riverW(x)) / 1.1) ** .8);
    if (rd < riverW(x)) h = -.014;
    H[j * NX + i] = h;
  }
}
export function height(x, z) { // 땅 높이(km)
  const u = clamp((x / HX + 1) / 2) * (NX - 1), v = clamp((z / HZ + 1) / 2) * (NZ - 1), i = Math.min(NX - 2, u | 0), j = Math.min(NZ - 2, v | 0), f = u - i, g = v - j, k = j * NX + i;
  return lerp(lerp(H[k], H[k + 1], f), lerp(H[k + NX], H[k + NX + 1], f), g);
}
export const inside = (x, z) => Math.abs(x) <= HX && Math.abs(z) <= HZ;
export const surf = (x, z) => (inside(x, z) ? TOP + height(x, z) * VE : 0);

const cvs = (w, h, f) => { const c = Object.assign(document.createElement('canvas'), { width: w, height: h }); f(c.getContext('2d'), w, h); return c; };
const tex = (c, srgb = true) => { const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };

export function build(R, small) {
  const S = new THREE.Scene(); S.background = new THREE.Color('#1c130e');
  const U = { uGZ: { value: new THREE.Vector2() }, uR: { value: new Float32Array(NR) }, uRC: { value: Array.from({ length: NR }, () => new THREE.Color()) }, uOn: { value: new Float32Array(NR) }, uFront: { value: 0 }, uDown: { value: 0 }, uHole: { value: 0 }, uFade: { value: 0 }, uFall: { value: new THREE.Vector3() }, uRoom: { value: 1 }, uMask: { value: null }, uSheet: { value: new THREE.Vector3(0, 0, SHEET) } };
  const share = (sh) => Object.assign(sh.uniforms, U);
  const NOISE = `float h2(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}`;
  const RING = `uniform vec2 uGZ;uniform float uR[${NR}];uniform vec3 uRC[${NR}];uniform float uOn[${NR}];uniform float uFront,uHole,uFade,uDown;uniform vec3 uFall;varying vec3 vW;
  vec3 ruin(vec3 c){float d=length(vW.xz-uGZ),k=uDown*step(d,uFront);c=mix(c,c*vec3(.58,.52,.46),k*smoothstep(uFall.x*1.04+.01,uFall.x*.9,d)*step(.01,uFall.x));return mix(c,c*vec3(.55,.5,.46),k*smoothstep(uFall.y*1.05+.01,uFall.y*.8,d)*step(.01,uFall.y));}
  vec3 rings(vec3 c,float k){float d=length(vW.xz-uGZ),w=max(fwidth(d),1e-5);float near=1e9;vec3 tint=vec3(1.);
    for(int i=0;i<${NR};i++){float r=uR[i];if(r<=0.)continue;float seen=uOn[i];
      if(d<r&&r<near&&seen>.3){near=r;tint=uRC[i];}
      float l=smoothstep(2.3*k,1.1*k,abs(d-r)/w);c=mix(c,uRC[i],l*seen*.95);}
    if(near<1e8)c=mix(c,c*mix(vec3(1.),tint,.62)+tint*.05,.34);
    if(uFade>0.){float b=(uFront-d)/max(uFront*.16,1.);float on=step(0.,b);c=mix(c,vec3(.93,.88,.8),on*exp(-max(b,0.)*3.2)*.8*uFade);c+=vec3(1.,.93,.8)*exp(-abs(d-uFront)/max(w*2.2,uFront*.006))*uFade*1.1;}
    return c;}`;
  const inject = (m, key, { head = '', color = '', rough = '', norm = '', vert = '', vhead = '' }) => {
    m.onBeforeCompile = (sh) => { share(sh);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vW;${vhead}`).replace('#include <begin_vertex>', `#include <begin_vertex>\n${vert}`).replace('#include <project_vertex>', `#include <project_vertex>\n{vec4 q=vec4(transformed,1.);\n#ifdef USE_INSTANCING\nq=instanceMatrix*q;\n#endif\nvW=(modelMatrix*q).xyz;}`);
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\n${NOISE}${RING}${head}`).replace('#include <color_fragment>', `#include <color_fragment>\n${color}`).replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n${rough}`).replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${norm}`); };
    m.customProgramCacheKey = () => key; return m;
  };
  const HOLE = 'if(uHole>0.&&length(vW.xz-uGZ)<uHole*1.02)discard;';

  /* ---------- 책상과 종이 ---------- */
  const flat = new THREE.PlaneGeometry(2, 2); flat.rotateX(-Math.PI / 2);
  const desk = new THREE.Mesh(flat, inject(new THREE.MeshStandardMaterial({ roughness: .5, envMapIntensity: .5 }), 'desk', {
    head: 'uniform vec3 uSheet;', color: `${HOLE}
    vec2 q=(vW.xz-uSheet.xy)/uSheet.z;vec2 a=abs(q);float e=max(a.x*.82,a.y)-1.;float px=fwidth(e);
    float gr=n2(vec2(q.x*3.+n2(q*1.7)*2.2,q.y*52.))*.55+n2(vec2(q.x*9.,q.y*210.))*.45;float plank=step(.985,fract(q.y*.62+.31));
    vec3 wood=mix(vec3(.115,.058,.03),vec3(.27,.145,.075),gr)*(1.-.6*plank);
    vec2 s=q-vec2(.02,.03);float sd=max(abs(s.x)*.82,abs(s.y))-1.;wood*=.45+.55*smoothstep(0.,.05,sd);
    vec3 pap=vec3(.70,.80,.80)*(.97+.05*n2(vW.xz/uSheet.z*160.));
    float wave=abs(fract(q.y*46.+.25*sin(q.x*30.)+.4*n2(q*8.))-.5);pap*=1.-.10*smoothstep(.10,.03,wave);
    float mar=smoothstep(-.055+px,-.055,e);vec3 cream=vec3(.86,.80,.68);pap=mix(cream,pap,mar);float ln=smoothstep(px*1.6,px*.6,abs(e+.055))+smoothstep(px*1.6,px*.6,abs(e+.043))*.6;pap=mix(pap,vec3(.2,.16,.12),ln*.8);
    pap=rings(pap,1.);float isP=1.-step(0.,e);vec3 c=mix(rings(wood*mix(vec3(1.),vec3(1.5),0.),.8),pap,isP);
    c*=mix(.34,1.,exp(-dot(q-vec2(.05,.0),q-vec2(.05,.0))*.42));diffuseColor.rgb=c;`, rough: 'roughnessFactor=mix(.42,.93,isP);'
  })); desk.scale.set(4000, 1, 4000); desk.receiveShadow = true; desk.frustumCulled = false; S.add(desk);
  // 육지: 종이에 인쇄된 땅
  const shapes = LAND.map((l) => { const s = new THREE.Shape(); for (let i = 0; i < l.length; i += 2) { const [x, z] = toXZ(l[i + 1] / 1000, l[i] / 1000); i ? s.lineTo(x, -z) : s.moveTo(x, -z); } return s; });
  const lg = new THREE.ShapeGeometry(shapes); lg.rotateX(-Math.PI / 2);
  const CLIP = 'vec2 q=(vW.xz-uSheet.xy)/uSheet.z;if(max(abs(q.x)*.82,abs(q.y))>.945)discard;';
  const land = new THREE.Mesh(lg, inject(new THREE.MeshStandardMaterial({ roughness: .94, envMapIntensity: .5, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), 'land', { head: 'uniform vec3 uSheet;', color: `${HOLE}${CLIP}
    float g=n2(vW.xz/uSheet.z*26.)*.6+n2(vW.xz/uSheet.z*90.)*.4;vec3 c=mix(vec3(.80,.74,.58),vec3(.72,.70,.52),smoothstep(.35,.75,g));c*=.97+.05*n2(vW.xz/uSheet.z*160.);
    c=rings(c,1.);c*=mix(.34,1.,exp(-dot(q-vec2(.05,.0),q-vec2(.05,.0))*.42));diffuseColor.rgb=c;` })); land.position.y = .004; land.receiveShadow = true; land.frustumCulled = false; S.add(land);
  const lp = []; for (const l of LAND) for (let i = 0; i < l.length; i += 2) { const k = (i + 2) % l.length; const edge = (v, lo, hi) => Math.abs(v / 1000 - lo) < .01 || Math.abs(v / 1000 - hi) < .01; if ((edge(l[i], 88, 166) && l[i] === l[k]) || (edge(l[i + 1], 10, 64) && l[i + 1] === l[k + 1])) continue; for (const t of [i, k]) { const [x, z] = toXZ(l[t + 1] / 1000, l[t] / 1000); lp.push(x, 0, z); } }
  const lineMat = (col, op) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { ...U, uC: { value: new THREE.Color(col) }, uO: { value: op } }, vertexShader: 'varying vec3 vW;void main(){vW=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);}', fragmentShader: `uniform vec3 uC,uSheet;uniform vec2 uGZ;uniform float uO,uHole,uRoom;varying vec3 vW;void main(){${HOLE}${CLIP}gl_FragColor=vec4(uC*uRoom,uO);}` });
  const coast = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(lp, 3)), lineMat('#3a2c1e', .75)); coast.position.y = .02; coast.frustumCulled = false; S.add(coast);
  const rl = []; for (let i = 0; i < river.length - 1; i++) rl.push(river[i][0], 0, river[i][1], river[i + 1][0], 0, river[i + 1][1]);
  const rline = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(rl, 3)), lineMat('#2d5c6b', .9)); rline.position.y = .02; rline.frustumCulled = false; S.add(rline);

  /* ---------- 지형판 ---------- */
  const MW = 2048, MH = Math.round(MW * HZ / HX), sx = (x) => (x / HX + 1) / 2 * MW, sz = (z) => (z / HZ + 1) / 2 * MH, km = MW / HX / 2;
  U.uMask.value = tex(cvs(MW, MH, (c) => {
    c.fillStyle = '#000'; c.fillRect(0, 0, MW, MH); c.globalCompositeOperation = 'lighter';
    for (const [x, z, r] of TOWNS) { const g = c.createRadialGradient(sx(x), sz(z), 0, sx(x), sz(z), r * km * 1.7); g.addColorStop(0, 'rgba(0,0,200,1)'); g.addColorStop(.5, 'rgba(0,0,120,1)'); g.addColorStop(1, 'rgba(0,0,0,1)'); c.fillStyle = g; c.fillRect(0, 0, MW, MH); }
    c.lineCap = c.lineJoin = 'round'; c.strokeStyle = '#f00'; c.fillStyle = '#f00';
    for (const p of curve) { c.beginPath(); c.arc(sx(p.x), sz(p.z), riverW(p.x) * km, 0, 7); c.fill(); }
    for (const s of STREAMS) { const pts = []; for (let i = 0; i < s.length; i += 2) { const [x, z] = toXZ(s[i + 1], s[i]); pts.push(new THREE.Vector3(x, 0, z)); } c.lineWidth = .15 * km; c.beginPath(); new THREE.CatmullRomCurve3(pts, false, 'centripetal').getPoints(80).forEach((p, i) => (i ? c.lineTo(sx(p.x), sz(p.z)) : c.moveTo(sx(p.x), sz(p.z)))); c.stroke(); }
    c.strokeStyle = '#0f0'; c.lineWidth = 3.2; c.setLineDash([16, 9]); c.beginPath(); for (let i = 0; i < SEOUL.length; i += 2) { const [x, z] = toXZ(SEOUL[i + 1] / 1e4, SEOUL[i] / 1e4); i ? c.lineTo(sx(x), sz(z)) : c.moveTo(sx(x), sz(z)); } c.closePath(); c.stroke();
  }), false);
  const seg = small ? [220, 180] : [NX - 1, NZ - 1], tg = new THREE.PlaneGeometry(HX * 2, HZ * 2, ...seg); tg.rotateX(-Math.PI / 2);
  { const p = tg.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, height(p.getX(i), p.getZ(i)) * VE); tg.computeVertexNormals(); }
  const terrain = new THREE.Mesh(tg, inject(new THREE.MeshStandardMaterial({ roughness: .82, envMapIntensity: .7 }), 'terrain', {
    head: `uniform sampler2D uMask;vec3 mk;float wat,band,bvis;`, color: `${HOLE}
    float hm=(vW.y-${TOP.toFixed(2)})/${VE.toFixed(1)}*1000.;mk=texture2D(uMask,vec2(vW.x/${(HX * 2).toFixed(1)}+.5,.5-vW.z/${(HZ * 2).toFixed(1)})).rgb;wat=smoothstep(.35,.65,mk.r);
    float st=hm/48.,fw=fwidth(st),lay=floor(st),f=fract(st);bvis=smoothstep(.75,.25,fw);float bw=min(.16,fw*1.6);band=(1.-smoothstep(bw,bw+fw,f))*bvis*step(.5,lay);
    float gr=n2(vec2(vW.x*1.1+lay*7.3,vW.z*13.+lay*3.))*.6+n2(vec2(vW.x*3.+lay,vW.z*41.))*.4;
    vec3 ply=mix(vec3(.60,.42,.235),vec3(.80,.62,.39),gr*.75+.25*h2(vec2(lay,3.)));ply=mix(ply,vec3(.30,.17,.085),band*.72);
    vec3 moss=mix(vec3(.23,.30,.15),vec3(.36,.42,.22),gr);ply=mix(ply,mix(ply,moss,.62),smoothstep(62.,150.,hm)*(1.-band*.6));
    vec2 gs=abs(fract(vW.xz*2.+.5)-.5)/fwidth(vW.xz*2.);float street=1.-smoothstep(.4,1.3,min(gs.x,gs.y));float ci=smoothstep(.10,.5,mk.b)*smoothstep(85.,45.,hm);
    ply=mix(ply,vec3(.60,.545,.46),ci*.72);ply*=1.-.13*street*ci;
    ply=mix(ply,vec3(.56,.13,.08),smoothstep(.3,.8,mk.g)*.85);
    vec3 wc=mix(vec3(.05,.17,.20),vec3(.10,.28,.30),n2(vW.xz*1.6));diffuseColor.rgb=rings(ruin(mix(ply,wc,wat)),1.);`,
    rough: 'roughnessFactor=mix(.84,.10,wat);', norm: `{vec3 up=normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz);vec3 stp=normalize(normal-up*dot(normal,up)*.72);vec3 ter=normalize(mix(up,stp,band));normal=normalize(mix(normal,mix(normal,ter,.7),bvis));normal=normalize(mix(normal,up,wat));}`
  })); terrain.position.y = TOP; terrain.receiveShadow = true; terrain.castShadow = true; S.add(terrain);
  // 합판 옆면
  { const pos = [], idx = []; const edge = []; const n = 220; for (let i = 0; i <= n; i++) edge.push([lerp(-HX, HX, i / n), HZ]); for (let i = 0; i <= n; i++) edge.push([HX, lerp(HZ, -HZ, i / n)]); for (let i = 0; i <= n; i++) edge.push([lerp(HX, -HX, i / n), -HZ]); for (let i = 0; i <= n; i++) edge.push([-HX, lerp(-HZ, HZ, i / n)]);
    edge.forEach(([x, z], i) => { pos.push(x, TOP + height(x, z) * VE, z, x, .5, z); if (i < edge.length - 1 && (i + 1) % (n + 1)) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); });
    const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    const side = new THREE.Mesh(g, inject(new THREE.MeshStandardMaterial({ roughness: .8, side: THREE.DoubleSide }), 'side', { color: `${HOLE}float hm=(vW.y-${TOP.toFixed(2)})/${VE.toFixed(1)}*1000./48.;float l=floor(hm),f=fract(hm);float u=vW.x+vW.z;float g=n2(vec2(u*5.+l*9.,hm*6.));vec3 c=mix(vec3(.50,.32,.17),vec3(.74,.55,.33),mix(g,mod(l,2.),.55));c*=1.-.45*smoothstep(.12,.0,f);diffuseColor.rgb=c;` })); side.castShadow = true; S.add(side);
    const fr = inject(new THREE.MeshStandardMaterial({ roughness: .36, envMapIntensity: .8 }), 'frame', { color: `${HOLE}float g=n2(vec2((vW.x+vW.z)*.7,vW.y*9.+vW.z*3.))*.6+n2(vec2((vW.x+vW.z)*2.,vW.y*40.))*.4;diffuseColor.rgb=mix(vec3(.10,.045,.022),vec3(.24,.115,.055),g);` });
    const frame = new THREE.Mesh(new THREE.RoundedBoxGeometry(HX * 2 + 1.5, 1.05, HZ * 2 + 1.5, 4, .22), fr); frame.position.y = .53; frame.castShadow = frame.receiveShadow = true; S.add(frame); }
  // 황동 이름판
  const plate = new THREE.Mesh(new THREE.PlaneGeometry(11, .82), new THREE.MeshStandardMaterial({ metalness: .75, roughness: .34 })); plate.position.set(0, .54, HZ + .765); S.add(plate);
  const paintPlate = () => { plate.material.map = tex(cvs(1024, 76, (c, w, h) => { const g = c.createLinearGradient(0, 0, w, h); g.addColorStop(0, '#c49a4e'); g.addColorStop(.5, '#f0cf85'); g.addColorStop(1, '#b98a3e'); c.fillStyle = g; c.fillRect(0, 0, w, h); c.strokeStyle = '#6d4a17'; c.lineWidth = 3; c.strokeRect(5, 5, w - 10, h - 10); c.fillStyle = '#3a2408'; c.font = '600 52px Hahmlet, serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('서울 · 산 높이는 네 배', w / 2, h / 2 + 3); })); plate.material.needsUpdate = true; };
  paintPlate(); document.fonts?.load('600 46px Hahmlet', '서울').then(paintPlate).catch(() => {});

  /* ---------- 건물 토막과 나무: 충격파가 지나가면 쓰러진다 ---------- */
  const FALL = (tree) => ({ vhead: 'uniform vec2 uGZ;uniform float uFront,uDown,uHole;uniform vec3 uFall;attribute float aT;', vert: `{vec3 ip=instanceMatrix[3].xyz;vec2 rd=ip.xz-uGZ;float d=length(rd);rd=d>.001?rd/d:vec2(1.,0.);float lim=${tree ? 'uFall.z' : 'mix(uFall.x,uFall.y,step(.5,aT))'};
    float hit=uDown*step(d,lim)*clamp((uFront-d)/max(.6,uFront*.05),0.,1.);hit=hit*hit*(3.-2.*hit);float sy=length(instanceMatrix[1].xyz),sxz=length(instanceMatrix[0].xyz);
    float an=hit*${tree ? '1.42' : '(.16+.3*fract(aT*7.))'};${tree ? '' : 'transformed.y*=1.-hit*.84;'}
    vec3 w=vec3(transformed.x*sxz,transformed.y*sy,transformed.z*sxz);float c=cos(an),s=sin(an);float al=dot(w.xz,rd);vec2 pe=w.xz-rd*al;float na=al*c+w.y*s,ny=w.y*c-al*s;
    if(uHole>0.&&d<uHole)na=0.,ny=0.,pe=vec2(0.);vec2 xz=pe+rd*na;transformed=vec3(xz.x/sxz,ny/sy,xz.y/sxz);}` });
  const inst = (geo, list, mat, tree) => {
    const f = FALL(tree), key = tree ? 'tree' : 'bld'; inject(mat, key, { ...f, color: tree ? '' : 'diffuseColor.rgb=ruin(diffuseColor.rgb*(.93+.1*n2(vW.xz*9.)));' });
    const m = new THREE.InstancedMesh(geo, mat, list.length), q = new THREE.Object3D(), a = new Float32Array(list.length), c = new THREE.Color();
    list.forEach((b, i) => { q.position.set(b.x, b.y, b.z); q.scale.set(b.w, b.h, b.w); q.rotation.y = -(b.ry || 0); q.updateMatrix(); m.setMatrixAt(i, q.matrix); a[i] = b.t; m.setColorAt(i, c.set(b.c)); });
    m.geometry.setAttribute('aT', new THREE.InstancedBufferAttribute(a, 1)); m.castShadow = m.receiveShadow = true; m.frustumCulled = false;
    const dm = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }); dm.onBeforeCompile = (sh) => { share(sh); sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\n${f.vhead}`).replace('#include <begin_vertex>', `#include <begin_vertex>\n${f.vert}`); }; dm.customProgramCacheKey = () => key + 'd'; m.customDepthMaterial = dm; S.add(m); return m;
  };
  const r = rng(11), wetD = (x, z) => riverD(x, z) - riverW(x), B = [], T = [];
  const nB = small ? 3000 : 5000; for (let k = 0; k < 90000 && B.length < nB; k++) {
    const t = TOWNS[(r() * TOWNS.length) | 0], a = r() * 6.283, d = Math.sqrt(-Math.log(1 - r() * .97)) * t[2] * .95; const ta = t[0] * 1.7, ca = Math.cos(ta), sa = Math.sin(ta), G0 = .4, lu = Math.cos(a) * d, lv = Math.sin(a) * d, gu = Math.round(lu / G0) * G0, gv = Math.round(lv / G0) * G0; let x = t[0] + gu * ca - gv * sa, z = t[1] + gu * sa + gv * ca;
    if (Math.abs(x) > HX - .3 || Math.abs(z) > HZ - .3) continue; const h = height(x, z); if (h > .085 || wetD(x, z) < .22) continue; const ci = Math.round(x / G0), cj = Math.round(z / G0); let near = false; for (let q = -1; q < 2 && !near; q++) for (let w = -1; w < 2 && !near; w++) for (const p of B[`${ci + q},${cj + w}`] || []) if (Math.hypot(p[0] - x, p[1] - z) < .345) { near = true; break; } if (near) continue; (B[`${ci},${cj}`] ||= []).push([x, z]);
    const core = Math.exp(-((d / t[2]) ** 2) * 1.3) * t[3], hh = .07 + r() * .12 + (r() < .06 + core * .34 ? core * (.15 + r() ** 1.6) * 1.25 : 0);
    B.push({ x: x + (r() - .5) * .05, z: z + (r() - .5) * .05, y: TOP + h * VE - .06, w: hh > .5 ? .15 + r() * .06 : .2 + r() * .1, ry: ta, h: hh + .06, t: hh > .62 ? .6 + r() * .39 : r() * .49, c: ['#dcd0bb', '#cdbd9f', '#e6dfd0', '#c2a983', '#b9ab97'][(r() * 5) | 0] });
  }
  const box = new THREE.BoxGeometry(1, 1, 1); box.translate(0, .5, 0); inst(box, B, new THREE.MeshStandardMaterial({ roughness: .7 }), false);
  const nT = small ? 3200 : 6000; for (let k = 0; k < 160000 && T.length < nT; k++) { const x = (r() * 2 - 1) * (HX - .2), z = (r() * 2 - 1) * (HZ - .2), h = height(x, z); if (h < .07 + r() * .07 || vn(x * 1.3 + 5, z * 1.3) < .34 + r() * .25) continue; const s = .12 + r() * .14; T.push({ x, z, y: TOP + h * VE - .03, w: s, h: s * (1.5 + r() * .7), t: r(), c: ['#4d6134', '#5d7040', '#3e532d', '#71804a', '#586a36'][(r() * 5) | 0] }); }
  const cone = new THREE.ConeGeometry(.55, 1, 6); cone.translate(0, .5, 0); inst(cone, T, new THREE.MeshStandardMaterial({ roughness: .92, flatShading: true }), true);
  // 눈에 익은 탑 셋
  const mark = (la, lo, h, w, col) => { const [x, z] = toXZ(la, lo); return { x, z, y: surf(x, z) - .05, w, h, t: .9, c: col }; }, taper = new THREE.CylinderGeometry(.16, .5, 1, 4); taper.rotateY(Math.PI / 4); taper.translate(0, .5, 0);
  const pole = new THREE.CylinderGeometry(.1, .3, 1, 10); pole.translate(0, .5, 0);
  inst(taper, [mark(37.5125, 127.1025, 2.22, .42, '#e9c98a'), mark(37.5198, 126.9402, 1, .34, '#d9a650')], new THREE.MeshStandardMaterial({ metalness: .5, roughness: .35 }), false); inst(pole, [mark(37.5512, 126.9882, 1.1, .3, '#e9c98a')], new THREE.MeshStandardMaterial({ metalness: .5, roughness: .35 }), false);

  /* ---------- 분화구 ---------- */
  const cg = new THREE.RingGeometry(0, 1, 72, 40); cg.rotateX(-Math.PI / 2); const cu = { uProf: { value: new THREE.Vector4(1, .3, 0, 0) } };
  const cm = new THREE.MeshStandardMaterial({ roughness: .97, side: THREE.DoubleSide }); cm.onBeforeCompile = (sh) => { Object.assign(sh.uniforms, cu); sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform vec4 uProf;varying float vR;varying vec2 vP;').replace('#include <begin_vertex>', `#include <begin_vertex>\nvR=length(position.xz);vP=position.xz;float an=atan(position.z,position.x);float wob=1.+.05*sin(an*5.+1.)+.035*sin(an*11.);float rr=vR/.72;float dep=uProf.y;float pro=rr<1.?-dep*(1.-pow(rr,mix(2.2,5.,uProf.z)))+dep*.22*smoothstep(.6,1.,rr):dep*.22*exp(-(rr-1.)*7.)*(1.-smoothstep(1.2,1.39,rr));pro+=uProf.z*dep*.5*exp(-rr*rr*42.);transformed=vec3(position.x*wob,pro+.012,position.z*wob);`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\n${NOISE}varying float vR;varying vec2 vP;`).replace('#include <color_fragment>', `#include <color_fragment>\nfloat n=n2(vP*14.)*.6+n2(vP*42.)*.4;float ray=n2(vec2(atan(vP.y,vP.x)*7.,vR*2.));vec3 c=mix(vec3(.13,.10,.085),vec3(.36,.28,.21),n);c=mix(c,vec3(.50,.40,.30),smoothstep(.62,.74,vR)*(.5+.5*ray));diffuseColor.rgb=c;`); };
  const crater = new THREE.Mesh(cg, cm); crater.visible = false; crater.receiveShadow = true; S.add(crater);
  const setCrater = (x, z, rad, depthRatio, complex, k = 1) => { const on = rad > 0 && k > .001; crater.visible = on; U.uHole.value = on ? rad * k * 1.36 : 0; if (!on) return; crater.position.set(x, inside(x, z) && rad < 12 ? Math.max(surf(x, z), TOP) : 0, z); const s = rad / .72 * k; crater.scale.set(s, s, s); cu.uProf.value.set(1, clamp(depthRatio * VE, .1, .34) * 1.44 * .72 * (complex ? .55 : 1), complex ? 1 : 0, 0); };

  /* ---------- 책상 소품 (종이 크기에 맞춰 함께 커진다) ---------- */
  const props = new THREE.Group(); S.add(props);
  { const P = (g, m, x, y, z) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; props.add(o); return o; }, M = (c, o) => new THREE.MeshStandardMaterial({ color: c, roughness: .5, ...o });
    const pen = new THREE.Group(); const add = (g, m, x) => { const o = new THREE.Mesh(g, m); o.rotation.z = Math.PI / 2; o.position.x = x; o.castShadow = true; pen.add(o); }; add(new THREE.CylinderGeometry(.75, .75, 24, 6), M('#a8322a', { roughness: .35, flatShading: true }), 0); add(new THREE.ConeGeometry(.75, 2.6, 12), M('#d9b482'), 13.3); add(new THREE.ConeGeometry(.24, .85, 10), M('#26221f'), 14.3); add(new THREE.CylinderGeometry(.77, .77, 1.6, 16), M('#d2ab58', { metalness: .8, roughness: .3 }), -12.6); pen.children[1].rotation.z = pen.children[2].rotation.z = -Math.PI / 2; pen.position.set(-49, .75, 6); pen.rotation.y = 1.2; props.add(pen);
    const rt = tex(cvs(2048, 160, (c, w, h) => { const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#cdd0cf'); g.addColorStop(1, '#a9adad'); c.fillStyle = g; c.fillRect(0, 0, w, h); c.fillStyle = '#26282a'; for (let i = 0; i <= 150; i++) c.fillRect(24 + i * 13.33, 0, 2.4, i % 10 ? (i % 5 ? 34 : 50) : 74); c.font = '600 40px sans-serif'; c.textAlign = 'center'; for (let i = 1; i < 15; i++) c.fillText(i, 24 + i * 133.3, 116); }));
    const met = { metalness: .75, roughness: .35 }; const ru = P(new THREE.BoxGeometry(52, .32, 4.2), [M('#b5b8b8', met), M('#b5b8b8', met), new THREE.MeshStandardMaterial({ map: rt, metalness: .45, roughness: .42 }), M('#b5b8b8', met), M('#b5b8b8', met), M('#b5b8b8', met)], 12, .18, 41); ru.rotation.y = .05;
    const cup = new THREE.Group(); const cy = (rt2, rb, h, m, y) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(rt2, rb, h, 48, 1, m.o || false), m.m); o.position.y = y; o.castShadow = o.receiveShadow = true; cup.add(o); }; const cer = M('#e9e2d2', { roughness: .22, side: THREE.DoubleSide }); const sau = new THREE.Mesh(new THREE.LatheGeometry([[0, .1], [6, .1], [9.9, 1.5], [9.6, 1.6], [5, .6], [0, .6]].map(([a, b]) => new THREE.Vector2(a, b)), 56), cer); sau.castShadow = sau.receiveShadow = true; cup.add(sau);
    const cb = new THREE.Mesh(new THREE.LatheGeometry([[0, .8], [3.4, .8], [5, 2.6], [5.9, 6], [6.1, 8.4], [5.8, 8.4], [5.5, 6], [4.6, 3], [0, 2.4]].map(([a, b]) => new THREE.Vector2(a, b)), 56), cer); cb.castShadow = cb.receiveShadow = true; cup.add(cb); cy(5.75, 5.6, .1, { m: M('#2b130a', { roughness: .12 }) }, 7.3); const hd = new THREE.Mesh(new THREE.TorusGeometry(2.2, .55, 14, 32), cer); hd.position.set(7.2, 5.2, 0); hd.castShadow = true; cup.add(hd); cup.position.set(33, 0, -45); cup.rotation.y = -.5; props.add(cup); }

  /* ---------- 빛 ---------- */
  const pm = new THREE.PMREMGenerator(R); S.environment = pm.fromScene(new THREE.RoomEnvironment(), .04).texture; S.environmentIntensity = .34;
  const hemi = new THREE.HemisphereLight('#c7d6f2', '#5a3a22', .75), lamp = new THREE.DirectionalLight('#ffdcab', 4.1); lamp.position.set(-56, 66, 26); lamp.castShadow = true; lamp.shadow.mapSize.setScalar(small ? 2048 : 4096); Object.assign(lamp.shadow.camera, { left: -70, right: 62, top: 62, bottom: -52, near: 1, far: 190 }); lamp.shadow.bias = -.0004; lamp.shadow.normalBias = .035; S.add(hemi, lamp);
  const flashL = new THREE.PointLight('#fff2dc', 0, 0, 1.6); S.add(flashL); // 섬광
  R.shadowMap.autoUpdate = false;

  /* ---------- 돌과 궤적 ---------- */
  const rg = new THREE.SphereGeometry(1, 72, 48); { const p = rg.attributes.position, v = new THREE.Vector3(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const n = vn(v.x * 1.7 + 9, v.y * 1.7 + v.z * 1.3) * .5 + vn(v.y * 4 + 3, v.z * 4 + v.x * 2) * .2, pit = Math.max(0, vn(v.x * 3 + 20, v.z * 3 + v.y * 2.4) - .62) * .55; v.multiplyScalar(.72 + n - pit); p.setXYZ(i, v.x * 1.15, v.y * .9, v.z); } rg.computeVertexNormals(); }
  const rock = new THREE.Mesh(rg, new THREE.MeshStandardMaterial({ roughness: .95 })); rock.castShadow = false; S.add(rock);
  const lead = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 6), new THREE.MeshStandardMaterial({ color: '#d8ad5c', metalness: .8, roughness: .3 })); S.add(lead);
  const glowT = tex(cvs(128, 128, (c) => { const g = c.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.16, 'rgba(255,246,222,.85)'); g.addColorStop(.42, 'rgba(255,190,110,.26)'); g.addColorStop(1, 'rgba(255,140,60,0)'); c.fillStyle = g; c.fillRect(0, 0, 128, 128); }));
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowT, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false, transparent: true, opacity: 0 })); S.add(glow);
  // 불꼬리와 연기꼬리: 카메라를 보는 띠
  const trail = (add) => { const g = new THREE.PlaneGeometry(1, 2, 60, 1), m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending, uniforms: { uA: { value: new THREE.Vector3() }, uB: { value: new THREE.Vector3() }, uWd: { value: 1 }, uO: { value: 0 }, uT: { value: 0 }, uRoom: U.uRoom }, vertexShader: `uniform vec3 uA,uB;uniform float uWd,uT;varying vec2 v;void main(){float t=position.x+.5;v=vec2(t,position.y);vec3 p=mix(uA,uB,t);vec3 d=normalize(uB-uA+vec3(0.,1e-4,0.)),s=normalize(cross(d,cameraPosition-p));float w=uWd*${add ? 'mix(.12,1.,t*t)' : '(.55+.45*sin(t*17.+1.)*sin(t*7.))*(.4+t)'};p+=s*position.y*w;${add ? '' : 'p+=vec3(sin(t*9.+uT*.3),cos(t*6.),sin(t*5.))*uWd*.22;'}gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`, fragmentShader: `${NOISE}uniform float uO,uT,uRoom;varying vec2 v;void main(){float e=1.-abs(v.y);${add ? 'float a=pow(e,2.2)*pow(v.x,1.6)*uO;gl_FragColor=vec4(mix(vec3(1.,.42,.12),vec3(1.,.95,.82),pow(v.x,3.)*e)*a*1.6,a);' : 'float n=n2(vec2(v.x*22.,v.y*2.4+uT*.05))*.6+n2(vec2(v.x*60.,v.y*5.))*.4;float a=smoothstep(.05,.9,e*(.55+n))*uO*smoothstep(0.,.25,v.x);gl_FragColor=vec4(vec3(.86,.83,.79)*(.7+.35*n)*uRoom,a*.8);'}}` }); const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.visible = false; S.add(o); return o; };
  const fire = trail(true), smokeT = trail(false);
  // 퍼지는 충격파 껍질
  const shell = new THREE.Mesh(new THREE.SphereGeometry(1, 64, 40), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uO: { value: 0 } }, vertexShader: 'varying vec3 n,e;void main(){vec4 m=modelViewMatrix*vec4(position,1.);n=normalize(normalMatrix*normal);e=normalize(-m.xyz);gl_Position=projectionMatrix*m;}', fragmentShader: 'uniform float uO;varying vec3 n,e;void main(){float f=pow(1.-abs(dot(normalize(n),normalize(e))),5.);gl_FragColor=vec4(vec3(1.,.95,.86)*f*uO,f*uO);}' })); shell.visible = false; S.add(shell);
  // 연기 덩이
  const NP = small ? 70 : 130, pg = new THREE.InstancedBufferGeometry(); { const q = new THREE.PlaneGeometry(1, 1); pg.index = q.index; pg.setAttribute('position', q.attributes.position); pg.setAttribute('uv', q.attributes.uv); const a = new Float32Array(NP * 4); for (let i = 0; i < NP; i++) a.set([r() * 6.283, r(), r(), r()], i * 4); pg.setAttribute('a', new THREE.InstancedBufferAttribute(a, 4)); pg.instanceCount = NP; }
  const puff = new THREE.Mesh(pg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uAt: { value: new THREE.Vector3() }, uS: { value: 1 }, uK: { value: 0 }, uO: { value: 0 }, uHeat: { value: 0 }, uMode: { value: 0 }, uTime: { value: 0 }, uRoom: U.uRoom }, vertexShader: `attribute vec4 a;uniform vec3 uAt;uniform float uS,uK,uMode,uTime;varying vec2 v;varying vec4 vA;varying float vY;void main(){vA=a;v=uv*2.-1.;float g=1.-exp(-uK*(1.4+a.y));vec3 o;float an=a.x;
      if(uMode<.5){float rr=(.35+.9*sqrt(a.z))*g;float q=a.w*2.-1.;o=vec3(cos(an)*rr,q*.32*g+.25*g*(1.-a.z),sin(an)*rr);}
      else{float up=a.z;float rr=(.16+.95*pow(up,2.4)+.75*pow(1.-up,6.))*(.35+.65*a.w)*g;o=vec3(cos(an)*rr,up*1.75*g,sin(an)*rr);}
      vY=o.y;float s=(.28+.5*a.y)*(.35+.8*g)*(uMode<.5?1.:.8+o.y*.35);vec4 m=viewMatrix*vec4(uAt+o*uS,1.);float t=a.x+uTime*.05*(a.y-.5);vec2 c=mat2(cos(t),sin(t),-sin(t),cos(t))*position.xy;m.xy+=c*s*uS;gl_Position=projectionMatrix*m;}`, fragmentShader: `${NOISE}uniform float uO,uHeat,uRoom,uTime;varying vec2 v;varying vec4 vA;varying float vY;void main(){float d=length(v);float n=n2(v*2.2+vA.xy*20.)*.55+n2(v*5.+vA.zw*20.)*.3+n2(v*11.+vA.yx*9.)*.15;float a=smoothstep(1.,.25,d+(n-.5)*.9)*uO*.62;if(a<.004)discard;float li=.62+.42*(v.y*.5+.5)+.25*(n-.5)-.12*v.x;vec3 c=vec3(.80,.755,.69)*li*mix(.45,1.,uRoom);c=mix(c,vec3(1.,.62,.26)*1.5,clamp(uHeat*(1.25-d)*(.5+n),0.,1.));gl_FragColor=vec4(c,a);}` })); puff.frustumCulled = false; puff.visible = false; S.add(puff);

  // 달려 나가는 먼지 벽: 충격파의 앞선을 따라 바닥에서 말려 오른다
  const ND = small ? 170 : 300, dg = new THREE.BufferGeometry(), da = new Float32Array(ND * 4); for (let i = 0; i < ND; i++) da.set([i / ND * 6.283 + r() * .03, r(), r(), r()], i * 4); dg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(ND * 3), 3)); dg.setAttribute('a', new THREE.BufferAttribute(da, 4));
  const wall = new THREE.Points(dg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uGZ: U.uGZ, uFront: U.uFront, uRoom: U.uRoom, uO: { value: 0 }, uS: { value: 1 }, uPx: { value: 1000 }, uTime: { value: 0 } }, vertexShader: `attribute vec4 a;uniform vec2 uGZ;uniform float uFront,uS,uPx,uTime;varying vec4 vA;varying float vH;void main(){vA=a;float th=a.x,rr=uFront*(1.-.13*a.y*a.y)-a.y*uS*.7;vec2 p=uGZ+vec2(cos(th),sin(th))*max(rr,0.);float ins=step(abs(p.x),${HX.toFixed(1)})*step(abs(p.y),${HZ.toFixed(1)});float h=a.z*a.z;vH=h;vec4 m=viewMatrix*vec4(p.x,ins*${TOP.toFixed(2)}+uS*(.12+.95*h),p.y,1.);gl_PointSize=min(uPx*uS*(.75+.9*a.w)/-m.z,420.);gl_Position=projectionMatrix*m;}`, fragmentShader: `${NOISE}uniform float uO,uRoom,uTime;varying vec4 vA;varying float vH;void main(){vec2 q=gl_PointCoord*2.-1.;float d=length(q),n=n2(q*2.1+vA.xy*31.+uTime*.4)*.6+n2(q*5.+vA.zw*17.)*.4;float a=smoothstep(1.,.2,d+(n-.5)*.95)*uO*(1.-.45*vA.y);if(a<.01)discard;vec3 c=vec3(.93,.85,.72)*(.6+.5*(.5-q.y*.5)+.3*(n-.5))*mix(.62,1.,uRoom);gl_FragColor=vec4(c*1.12,a*.92);}` })); wall.frustumCulled = false; wall.visible = false; wall.renderOrder = 3; S.add(wall);
  // 분화구에서 튀어 오르는 조각
  const NJ = small ? 44 : 80, jr = new THREE.IcosahedronGeometry(1, 0), ej = new THREE.InstancedMesh(jr, new THREE.MeshBasicMaterial(), NJ), J = Array.from({ length: NJ }, () => ({ a: r() * 6.283, v: r(), h: r(), s: .4 + r() ** 3 * 1.4, w: r() * 9, T: 1.3 + r() * 1.5 })), jq = new THREE.Object3D(), jc = new THREE.Color(), hot = new THREE.Color('#ffc46a').multiplyScalar(3.2), cold = new THREE.Color('#5a2c14'); ej.frustumCulled = false; ej.visible = false; S.add(ej);
  const eject = (a, x, y, z, reach, k) => { const on = a >= 0 && a < 3.6; ej.visible = on; if (!on) return; J.forEach((j, i) => { const u = a / j.T, d = reach * (.25 + 1.0 * j.v) * Math.min(u, 1), hgt = reach * (.4 + .9 * j.h) * 4 * Math.max(0, u * (1 - u)); jq.position.set(x + Math.cos(j.a) * d, y + hgt * .8 + .05 * k, z + Math.sin(j.a) * d); jq.rotation.set(a * j.w, a * j.w * .7, 0); jq.scale.setScalar(j.s * .24 * k * (u < 1 ? 1 : Math.max(0, 1 - (u - 1) * 1.6)) + 1e-4); jq.updateMatrix(); ej.setMatrixAt(i, jq.matrix); ej.setColorAt(i, jc.copy(hot).lerp(cold, clamp(u * 1.1) ** .6)); }); ej.instanceMatrix.needsUpdate = true; ej.instanceColor.needsUpdate = true; };

  /* ---------- 표지: 떨어질 자리 핀과 듣는 자리 깃발 ---------- */
  const brass = new THREE.MeshStandardMaterial({ color: '#e0b661', metalness: .85, roughness: .28 }), pin = new THREE.Group(), flag = new THREE.Group();
  { const a = new THREE.Mesh(new THREE.CylinderGeometry(.045, .03, 1.5, 10), brass); a.position.y = .75; const b = new THREE.Mesh(new THREE.SphereGeometry(.26, 20, 14), new THREE.MeshStandardMaterial({ color: '#c8371f', roughness: .22 })); b.position.y = 1.6; pin.add(a, b);
    const c = new THREE.Mesh(new THREE.CylinderGeometry(.04, .04, 2.1, 10), brass); c.position.y = 1.05; const fs = new THREE.Shape(); fs.moveTo(0, 0); fs.lineTo(1.25, -.36); fs.lineTo(0, -.75); const f = new THREE.Mesh(new THREE.ShapeGeometry(fs), new THREE.MeshStandardMaterial({ color: '#2b6cb0', roughness: .7, side: THREE.DoubleSide })); f.position.y = 2.08; const base = new THREE.Mesh(new THREE.CylinderGeometry(.22, .28, .1, 20), brass); base.position.y = .05; flag.add(c, f, base); for (const g of [pin, flag]) { g.traverse((o) => { o.castShadow = true; }); S.add(g); } }
  return { S, U, lamp, hemi, flashL, rock, lead, glow, fire, smokeT, shell, puff, wall, eject, pin, flag, crater, setCrater, props, land, coast, rline, desk };
}
