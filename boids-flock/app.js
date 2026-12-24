// 가창오리 군무. 수천 마리를 3차원 격자로 계산하고, 노을 하늘과 물을 WebGL2로 그린다. 단위: 1 ≈ 새 두 마리 간격, 초.
import { $, $$, clamp, lerp, damp, loop, fitCanvas, pointIn, audio, reduced, shader, haptic, rng } from '../lib/kit.js';
import { fx } from '../lib/fx.js';

const phone = Math.min(innerWidth, innerHeight) < 600, MAXN = phone ? 5000 : 11000;
let N = MAXN;
const X = new Float32Array(MAXN), Y = new Float32Array(MAXN), Z = new Float32Array(MAXN), U = new Float32Array(MAXN), V = new Float32Array(MAXN), Q = new Float32Array(MAXN);
const AX = new Float32Array(MAXN), AY = new Float32Array(MAXN), AZ = new Float32Array(MAXN), fear = new Float32Array(MAXN), sit = new Float32Array(MAXN), phase = new Float32Array(MAXN), bank = new Float32Array(MAXN);
const rule = { sep: 1, ali: 1, coh: 1 };
const c = { x: 0, y: 19, z: -62, rx: 30, ry: 8, rz: 13 };       // 무리가 머무는 하늘
let clock = 0, landing = false, liftAt = -1, lift = [0, 0], narrow = 1, near = 6, low = 0; // near: 화면이 좁을수록 무리를 가까이 데려온다
const R = rng(20260117);

function place() {
  for (let i = 0; i < MAXN; i++) {
    const a = R() * 6.283, b = Math.acos(2 * R() - 1), r = Math.cbrt(R());
    X[i] = c.x + Math.cos(a) * Math.sin(b) * r * c.rx * .8 * narrow; Y[i] = c.y + Math.cos(b) * r * c.ry * .8; Z[i] = c.z + Math.sin(a) * Math.sin(b) * r * c.rz;
    U[i] = -Math.sin(a) * 9 + R(); V[i] = R() - .5; Q[i] = Math.cos(a) * 9 + R(); phase[i] = R() * 6.283;
  }
}

/* ---------- 이웃 찾기: 계수 정렬한 3차원 격자 ---------- */
const CS = 2, GX = 96, GY = 32, GZ = 48, start = new Int32Array(GX * GY * GZ + 1), cellOf = new Int32Array(MAXN), order = new Int32Array(MAXN);
const cx = (x) => clamp((x / CS + GX / 2) | 0, 0, GX - 1), cy = (y) => clamp((y / CS) | 0, 0, GY - 1), cz = (z) => clamp(((z - c.z) / CS + GZ / 2) | 0, 0, GZ - 1);
function bin() {
  start.fill(0);
  for (let i = 0; i < N; i++) { const k = (cz(Z[i]) * GY + cy(Y[i])) * GX + cx(X[i]); cellOf[i] = k; start[k + 1]++; }
  for (let k = 0; k < start.length - 1; k++) start[k + 1] += start[k];
  for (let i = N - 1; i >= 0; i--) order[--start[cellOf[i] + 1]] = i; // start[k+1]이 k의 시작이 된다
}
const OFF = []; for (let z = -1; z <= 1; z++) for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) OFF.push([x, y, z]);
OFF.sort((a, b) => Math.hypot(...a) - Math.hypot(...b)); const DK = OFF.map(([x, y, z]) => (z * GY + y) * GX + x);

/* ---------- 매 ---------- */
const hawk = { on: false, held: false, x: 0, y: 0, z: 0, u: 0, v: 0, w: 0, tx: 0, ty: 0, tz: 0, age: 0, out: 0, bank: 0, hit: false, trail: [] };
/* 덮치는 순간: 시간이 느려지고(rate) 화면이 다가간다(zoom) */
let rate = 1, slowT = 0, zoom = 0, rush = 0, gulp = 4; const rip = Array.from({ length: 6 }, () => [0, 0, 9, 0]); let ripI = 0;
const ripple = (x, z, k) => { rip[ripI] = [x, z, 0, k]; ripI = (ripI + 1) % 6; };
/** 그 자리의 새들이 화들짝 놀란다. 놀람은 이웃에서 이웃으로 번진다 */
function startle(x, y, R0, kick) { for (let i = 0; i < N; i++) { const dx = X[i] - x, dy = Y[i] - y, d = Math.hypot(dx, dy); if (d > R0 || sit[i] >= 1) continue; const q = 1 - d / R0; fear[i] = Math.max(fear[i], .55 + q * .5); U[i] += dx / (d + .3) * kick * q; V[i] += dy / (d + .3) * kick * q; } }
function strike() {
  hawk.hit = true; if (!reduced()) slowT = .95; rush = 1; startle(hawk.x, hawk.y, 9, 6); for (let i = 0; i < N; i++) { const dx = X[i] - hawk.x, q = 1 - Math.abs(dx) / 13; if (q <= 0 || sit[i] >= 1) continue; U[i] += (dx > 0 ? 1 : -1) * (5 + 8 * q); fear[i] = Math.max(fear[i], .5 + .5 * q); } wings(1); haptic([14, 30, 30]);
  const q = scr(hawk.x, hawk.y, hawk.z); fx.burst(q[0], q[1], { kind: 'petal', colors: ['#f6dfc4', '#c79a78', '#7d5648', '#fff4e4'], n: phone ? 14 : 22, power: .75, up: .3 });
}
const scr = (x, y, z) => { const s = Math.sin(cam.pitch), k = Math.cos(cam.pitch), dy = y - cam.h, yy = dy * k + z * s, zz = -dy * s + z * k; return [(x / -zz / cam.f[0] + 1) / 2 * view.w, (1 - yy / -zz / cam.f[1]) / 2 * view.h]; };
const lead = { on: false, x: 0, y: 0, z: 0, n: 0 }, LAG = 64, LX = new Float32Array(LAG), LY = new Float32Array(LAG); // 손이 지나온 길. 새마다 조금씩 늦게 따라가 띠가 된다
function callHawk(p, first) {
  if (first && hawk.on && hawk.hit) hawk.hit = false; // 떠나던 매도 다시 부르면 돌아와 덮친다
  if (!hawk.on) {
    let n = 0, mx = 0, my = 0, mz = 0; for (let i = 0; i < N; i += 3) if (Math.hypot(X[i] - p.x, Y[i] - p.y) < 13) { n++; mx += X[i]; my += Y[i]; mz += Z[i]; } // 누른 곳 가까이의 무리 한가운데를 노린다
    if (n > 30) p = { x: mx / n, y: my / n, z: mz / n };
    const s = p.x > c.x ? 1 : -1; Object.assign(hawk, { on: true, x: p.x + s * 13, y: p.y + 21, z: p.z + 10, u: -s * 20, v: -30, w: -14, age: 0, hit: false, trail: [] });
    audio.tone({ freq: 2600, slideTo: 1900, dur: .22, gain: .05, send: .9, type: 'triangle' }); audio.tone({ freq: 2500, slideTo: 1750, dur: .3, gain: .05, send: .9, type: 'triangle', at: audio.now + .3 });
  }
  hawk.held = true; hawk.out = 0; Object.assign(hawk, { tx: p.x, ty: p.y, tz: p.z });
}
function flyHawk(dt) {
  if (!hawk.on) return; hawk.age += dt; if (!hawk.hit && !hawk.out && Math.hypot(hawk.tx - hawk.x, hawk.ty - hawk.y, hawk.tz - hawk.z) < 8) strike(); if (hawk.trail.push([hawk.x, hawk.y, hawk.z, hawk.u, hawk.v, hawk.w, hawk.age * 13, 0, 0, hawk.bank]) > 26) hawk.trail.shift(); let gx, gy, gz, sp = 46;
  if (hawk.out > 0) { hawk.out += dt; const h = Math.hypot(hawk.u, hawk.w) || 1; gx = hawk.u / h * 20; gy = 15; gz = hawk.w / h * 20 + 3; sp = 25; if (hawk.out > 4.5) { hawk.on = false; return; } }
  else {
    gx = hawk.tx - hawk.x; gy = hawk.ty - hawk.y; gz = hawk.tz - hawk.z; const d = Math.hypot(gx, gy, gz);
    if (d < 3.5 && !hawk.held) { hawk.out = .001; } else if (d < 3 && hawk.held) { gx += hawk.u; gz += hawk.w; }
  }
  const g = Math.hypot(gx, gy, gz) || 1, k = 1 - Math.exp(-dt * (hawk.out ? 2.2 : 4.2)), pu = hawk.u;
  hawk.u = lerp(hawk.u, gx / g * sp, k); hawk.v = lerp(hawk.v, gy / g * sp, k); hawk.w = lerp(hawk.w, gz / g * sp, k); hawk.bank = damp(hawk.bank, clamp((hawk.u - pu) / dt / 60, -1, 1), 6, dt);
  hawk.x += hawk.u * dt; hawk.y = Math.max(1.2, hawk.y + hawk.v * dt); hawk.z += hawk.w * dt;
}

/* ---------- 한 걸음 ---------- */
let turn = 0; const PH = 3;
function step(dt) {
  clock += dt; flyHawk(dt);
  const t = clock, fx = narrow;
  c.x = fx * (near > 10 ? .6 : .72) * (13 * Math.sin(t * .13) + 5 * Math.sin(t * .31 + 1)); c.y = 20 - low + (4 - low * .25) * Math.sin(t * .19 + .6); c.z = -62 + near + 7 * Math.sin(t * .11);
  c.rx = fx * (21 + 7 * Math.sin(t * .23)); c.ry = 7.6 - low * .2 + 3 * Math.sin(t * .29 + 2); c.rz = 13 - low * .4 + 4 * Math.sin(t * .17 + 1);
  if (landing) { c.y = 1; c.ry = 5; }
  if (lead.on) { c.x = lead.x; c.y = Math.max(5, lead.y); c.z = lead.z; c.rx = near > 10 ? 4.2 : 6; c.ry = near > 10 ? 3.4 : 4.4; c.rz = 7; LX.copyWithin(1, 0, LAG - 1); LY.copyWithin(1, 0, LAG - 1); LX[0] = c.x; LY[0] = c.y; if (!lead.n) { LX.fill(c.x); LY.fill(c.y); } lead.n++; } else lead.n = 0;
  const ax = .25 * Math.sin(t * .21), ay = .55 + .25 * Math.sin(t * .13), az = .5 * Math.sin(t * .27 + 1); // 무리를 천천히 휘감는 축
  bin();
  // 매가 없어도 이따금 물결이 저절로 무리를 훑고 지나간다
  if ((gulp -= dt) < 0 && !landing && sat < N * .3) { gulp = 4.5 + R() * 5; const i = R() * N | 0; startle(X[i], Y[i], 3.4, 2.5); wings(.28); }
  const sep = 13 * rule.sep, ali = 3.4 * rule.ali, coh = 2.5 * rule.coh, HR = 11 * clamp(narrow * 1.6, .6, 1), h2 = HR * HR, wall = 29 * narrow, pull = Math.min(46, 27 / narrow);
  for (let i = turn; i < N; i += PH) {
    if (sit[i] >= 1) { if (hawk.on && !landing || hawk.on && (X[i] - hawk.x) ** 2 + (Z[i] - hawk.z) ** 2 + hawk.y ** 2 < 260) takeoff(X[i], Z[i]); continue; }
    const x = X[i], y = Y[i], z = Z[i]; let n = 0, su = 0, sv = 0, sw = 0, px = 0, py = 0, pz = 0, vx = 0, vy = 0, vz = 0, f = 0; const k0 = cellOf[i];
    for (let o = 0; o < 27 && n < 13; o++) {
      const k = k0 + DK[o]; if (k < 0 || k >= start.length - 1) continue;
      for (let e = start[k + 1], end = k + 2 < start.length ? start[k + 2] : N; e < end; e++) {
        const j = order[e]; if (j === i) continue; const dx = x - X[j], dy = y - Y[j], dz = z - Z[j], d2 = dx * dx + dy * dy + dz * dz;
        if (d2 > 5.3) continue; n++; px -= dx; py -= dy; pz -= dz; vx += U[j]; vy += V[j]; vz += Q[j]; if (fear[j] > f) f = fear[j];
        if (d2 < 1.5) { const q = (1.5 - d2) / (d2 + .12); su += dx * q; sv += dy * q; sw += dz * q; }
        if (n >= 13) break;
      }
    }
    let gx = su * sep, gy = sv * sep, gz = sw * sep;
    if (n) { gx += (vx / n - U[i]) * ali + px / n * coh; gy += (vy / n - V[i]) * ali + py / n * coh; gz += (vz / n - Q[i]) * ali + pz / n * coh; }
    // 머무는 하늘에서 벗어나면 되돌아온다
    const le = lead.on ? (i * 37) % LAG : -1, rx = x - (le < 0 ? c.x : LX[le]), ry = y - (le < 0 ? c.y : LY[le]), rz = z - c.z, r = Math.sqrt((rx / c.rx) ** 2 + (ry / c.ry) ** 2 + (rz / c.rz) ** 2);
    if (r > .8) { const q = Math.min(3, r - .8) * (le < 0 ? pull : 80) * (1 - .8 * Math.min(1, fear[i])) / (r + .01); gx -= rx / c.rx * q; gy -= ry / c.ry * q; gz -= rz / c.rz * q; }
    gx += (ay * rz - az * ry) * .55; gy += (az * rx - ax * rz) * .2; gz += (ax * ry - ay * rx) * .55;
    if (landing) { gy += (-6 - V[i]) * 3; } else if (y < 5) gy += (5 - y) * 8;
    if (z > -42 + near) gz -= (z + 42 - near) * 5; if (x > wall) gx -= (x - wall) * 5; else if (x < -wall) gx -= (x + wall) * 5;
    let fr = f * .8 - .02;
    if (hawk.on) { // 매가 가르는 길의 좌우로 비켜난다. 위아래·앞뒤로는 멀리 있는 새도 알아챈다
      const dx = x - hawk.x, dy = (y - hawk.y) * .42, dz = (z - hawk.z) * .38, d2 = dx * dx + dy * dy + dz * dz;
      if (d2 < h2) { const q = 1 - Math.sqrt(d2) / HR, side = dx > 0 ? 1 : -1; gx = gx * .25 + side * (40 + 170 * q) * (.62 + .38 * narrow); gy = gy * .4 + dy * 9 * q; gz = gz * .4 + dz * 9 * q; fr = 1; }
    }
    if (fr > fear[i]) fear[i] = fr;
    const lim = 42 + 70 * fear[i], m = Math.hypot(gx, gy, gz); const s = m > lim ? lim / m : 1; AX[i] = gx * s; AY[i] = gy * s; AZ[i] = gz * s;
  }
  turn = (turn + 1) % PH;
  let mf = 0;
  for (let i = 0; i < N; i++) {
    if (sit[i] >= 1) { X[i] += .25 * dt; if (liftAt >= 0 && Math.hypot(X[i] - lift[0], Z[i] - lift[1]) < (clock - liftAt) * 46) { sit[i] = 0; const a = R() * 6.283; U[i] = 5 + Math.cos(a) * 3; Q[i] = Math.sin(a) * 3; V[i] = 9 + R() * 5; Y[i] = .2; AX[i] = AZ[i] = 0; AY[i] = 14; } continue; }
    let u = U[i] + AX[i] * dt, v = V[i] + AY[i] * dt, w = Q[i] + AZ[i] * dt; const s = Math.hypot(u, v, w) || 1, want = (lead.on ? 17 : 10.5) + 9 * fear[i], ns = s + (want - s) * Math.min(1, dt * 3), g = ns / s;
    u *= g; v *= g; w *= g; if (!landing && Math.abs(v) > ns * .62) v *= .985;
    bank[i] += (clamp((AX[i] * w - AZ[i] * u) / (ns * 34), -1.3, 1.3) - bank[i]) * Math.min(1, dt * 7);
    U[i] = u; V[i] = v; Q[i] = w; X[i] += u * dt; Y[i] += v * dt; Z[i] += w * dt; fear[i] *= 1 - dt * .8; mf += fear[i]; phase[i] += dt * (30 + 16 * fear[i]);
    if (Y[i] < .15) { Y[i] = .15; if (landing) { sit[i] = 1; bank[i] = 0; fear[i] = 0; Y[i] = 0; if (R() < .02) { splash(X[i]); ripple(X[i], Z[i], .5); } } else V[i] = Math.abs(V[i]); }
  }
  dread = damp(dread, mf / N, 4, dt);
}
let dread = 0, sat = 0, lastSplash = 0;
function splash(x) { if (clock - lastSplash < .05) return; lastSplash = clock; audio.noise({ dur: .16, gain: .03, freq: 1100 + R() * 900, q: 1.4, slideTo: 500, pan: clamp(x / 30, -1, 1), send: .4 }); }
function takeoff(x, z) {
  if (liftAt >= 0 && clock - liftAt < 2) return; landing = false; liftAt = clock; lift = [x, z]; $('#b-land').textContent = '물에 앉히기';
  wings(1.25); rush = 1; for (let i = 0; i < 4; i++) ripple(x + (R() - .5) * 16, z + (R() - .5) * 10, 1); audio.noise({ dur: 2.6, gain: .1, band: 'highpass', freq: 1800, send: .3 }); if (navigator.userActivation?.hasBeenActive) haptic(40);
}

/* ---------- 몇 무리로 갈라졌나 ---------- */
let groups = 1, best = window.WonderLab?.load?.()['boids-flock']?.split || 1, splitT = 0, wasSplit = 0;
function countGroups() {
  const S = 3, m = new Map(); for (let i = 0; i < N; i += 2) { const k = ((X[i] / S + 60) | 0) + ((Y[i] / S) | 0) * 200 + (((Z[i] + 160) / S) | 0) * 20000; m.set(k, (m.get(k) || 0) + 1); }
  for (const [k, n] of m) if (n < Math.max(2, N / 2600)) m.delete(k);
  const seen = new Set(); let g = 0;
  for (const k of m.keys()) { if (seen.has(k)) continue; seen.add(k); const st = [k]; let n = 0; while (st.length) { const q = st.pop(); n += m.get(q); for (let z = -1; z <= 1; z++) for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) { const j = q + x + y * 200 + z * 20000; if (m.has(j) && !seen.has(j)) { seen.add(j); st.push(j); } } } if (n * 2 > N * .035) g++; }
  return Math.max(1, g);
}
let shoutT = 0; const shout = (s) => { const h = $('#hint'); h.textContent = s; h.classList.remove('is-off'); clearTimeout(shoutT); shoutT = setTimeout(() => h.classList.add('is-off'), 2600); };
const KO = ['', '한', '두', '세', '네', '다섯', '여섯', '일곱', '여덟', '아홉', '열'];
function say() {
  sat = 0; for (let i = 0; i < N; i += 7) if (sit[i] >= 1) sat += 7;
  let s; if (sat > N * .8) s = '물 위에서 쉬고 있어요. 물을 건드리면 날아올라요.'; else if (landing) s = '하나둘 내려앉아요.';
  else {
    groups = countGroups();
    if (groups > 1 && liftAt >= 0 && clock - liftAt < 6) groups = 1;
    if (groups > 1) { splitT = clock; if (!wasSplit) wasSplit = clock; if (groups > best && touched) { best = groups; window.WonderLab?.record({ split: best }); shout(`${KO[Math.min(10, groups)]} 갈래, 여태 가장 잘게 갈라졌어요`); fx.nice(Math.min(groups, 8), .08); } s = `${KO[Math.min(10, groups)]} 갈래로 갈라졌어요.`; if (best > 1) s += ` 최고 기록은 ${KO[Math.min(10, best)]} 갈래예요.`; }
    else if (wasSplit) { s = `${(clock - wasSplit).toFixed(0)}초 만에 다시 하나가 되었어요.`; if (clock - splitT > 5) wasSplit = 0; }
    else s = `${N.toLocaleString('ko-KR')}마리가 한 무리로 나요.`;
  }
  if ($('#state').textContent !== s) $('#state').textContent = s;
}

/* ================= 그리기 ================= */
const cv = $('#c'), sh = shader(cv, { antialias: true }), gl = sh?.gl;
if (!sh) { document.body.insertAdjacentHTML('beforeend', '<p class="fail">이 브라우저에서는 WebGL2를 쓸 수 없어 새 떼를 그리지 못해요.</p>'); throw new Error('WebGL2 없음'); }
const SKY = `
uniform float uSun,uTime; 
float h1(vec2 p){ p=fract(p*vec2(.1031,.1030)); p+=dot(p,p.yx+33.33); return fract((p.x+p.y)*p.x); }
float ns(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y); }
float fb(vec2 p){ float s=0.,a=.5; for(int i=0;i<5;i++){ s+=a*ns(p); p=p*2.03+17.; a*=.5; } return s; }
vec3 sunDir(){ return normalize(vec3(.20,.085-.2*uSun,-1.)); }
vec3 sky(vec3 d){ float e=max(d.y,0.); vec3 s=sunDir(); float a=max(0.,dot(normalize(vec3(d.x,d.y*1.6,d.z)),normalize(vec3(s.x,s.y*1.6,s.z)))); float n=uSun;
  vec3 hor=mix(vec3(1.,.60,.27),vec3(.42,.20,.27),n), mid=mix(vec3(.88,.38,.32),vec3(.17,.12,.27),n), up=mix(vec3(.37,.25,.45),vec3(.055,.06,.16),n), top=mix(vec3(.16,.15,.36),vec3(.02,.025,.08),n);
  vec3 c=mix(hor,mid,smoothstep(0.,.17,e)); c=mix(c,up,smoothstep(.10,.42,e)); c=mix(c,top,smoothstep(.36,.95,e));
  c+=vec3(1.,.52,.18)*pow(a,14.)*.5*(1.-n*.8)+vec3(1.,.75,.4)*pow(a,130.)*.55*(1.-n);
  vec2 q=vec2(d.x/(e+.16),1./(e+.16)); float cl=fb(q*vec2(.55,1.5)+vec2(uTime*.006,0.)); float band=smoothstep(.49,.72,cl)*smoothstep(.03,.12,e)*smoothstep(.75,.25,e);
  vec3 lit=mix(vec3(1.,.50,.32),vec3(.30,.16,.26),n)+vec3(.5,.3,.1)*pow(a,8.)*(1.-n); c=mix(c,mix(lit,up*.75,smoothstep(.6,.86,cl)),band*.62);
  float r=length((d-s*dot(d,s)).xy); if(dot(d,s)>0.) c=mix(c,vec3(1.,.93,.74),smoothstep(.034,.030,r)*step(0.,s.y+.05)*(1.-n));
  if(n>.45&&d.y>.02){ vec2 g=vec2(atan(d.x,-d.z),d.y)*150.; float st=step(.9965,h1(floor(g)))*smoothstep(.5,.1,length(fract(g)-.5)); c+=st*smoothstep(.45,1.,n)*(1.-band)*(.6+.4*sin(uTime*2.+h1(floor(g))*90.)); }
  return c; }
vec3 land(vec3 d,vec3 c){ float az=atan(d.x,-d.z); float r1=.030+.045*ns(vec2(az*3.3+3.,1.))+.012*ns(vec2(az*13.,2.)), r2=.012+.030*ns(vec2(az*4.7+9.,4.))+.008*ns(vec2(az*21.,5.))+.003*ns(vec2(az*160.,6.));
  vec3 hz=sky(normalize(vec3(d.x,.03,d.z))); if(d.y<r1) c=mix(hz,vec3(.23,.12,.25)*(1.-.6*uSun),.55); if(d.y<r2) c=mix(hz,vec3(.13,.06,.14)*(1.-.6*uSun),.80); return c; }
`;
const P = sh.program(SKY + `uniform vec4 uRip[6]; uniform vec2 uRes; uniform vec3 uCam; uniform vec2 uF; // uCam: 높이, 위로 든 각, 가로 각
  vec3 ray(vec2 p){ vec3 d=normalize(vec3(p*uF,-1.)); float s=sin(uCam.y),c=cos(uCam.y); d=vec3(d.x,d.y*c-d.z*s*-1.*-1.,d.z*c+d.y*s); return d; }
  void main(){ vec2 p=uv*2.-1.; vec3 d0=normalize(vec3(p*uF,-1.)); float s=sin(uCam.y),cc=cos(uCam.y); vec3 d=vec3(d0.x,d0.y*cc-d0.z*s,d0.y*s+d0.z*cc); vec3 c;
    if(d.y>0.){ c=land(d,sky(d)); }
    else { float t=uCam.x/max(-d.y,1e-4); vec2 w=d.xz*t; float far=clamp(t/90.,0.,1.);
      vec2 g=vec2(ns(w*vec2(.9,2.6)+vec2(uTime*.35,uTime*.5))-.5,ns(w*vec2(.8,2.2)-vec2(uTime*.3,-uTime*.42)+40.)-.5)+.5*vec2(ns(w*vec2(3.1,8.)+uTime*.9)-.5,ns(w*vec2(2.8,7.)-uTime*.8)-.5);
      float amp=mix(.075,.022,far); vec2 rp=vec2(0.); for(int i=0;i<6;i++){ if(uRip[i].w<=0.||uRip[i].z>4.) continue; vec2 e=w-uRip[i].xy; e.y*=1.25; float r=length(e)+.01,k=r-uRip[i].z*5.5; rp+=e/r*sin(k*1.9)*exp(-k*k*.16)*uRip[i].w*exp(-uRip[i].z*.8); }
      vec3 n=normalize(vec3(g.x*amp+rp.x*.3,1.,g.y*amp*1.8+rp.y*.42)); vec3 r=reflect(d,n); r.y=abs(r.y)+.002; vec3 rc=land(r,sky(r));
      float fr=mix(.62,.95,smoothstep(.35,.0,-d.y)); vec3 deep=mix(vec3(.16,.09,.17),vec3(.02,.02,.05),uSun); c=mix(deep,rc,fr)*.93;
      vec3 sd=sunDir(); float gl=pow(max(0.,dot(normalize(vec3(r.x,r.y*.45,r.z)),normalize(vec3(sd.x,sd.y*.45,sd.z)))),320.); c+=vec3(1.,.66,.34)*gl*.9*(1.-uSun); c=mix(c,sky(vec3(d.x,.02,d.z)),smoothstep(.55,1.,far)*.35); }
    float mist=exp(-abs(d.y)*26.); c=mix(c,sky(normalize(vec3(d.x,.05,d.z)))*1.02,mist*.42);
    vec2 v=uv-.5; c*=1.-dot(v,v)*.42; c+=(h1(gl_FragCoord.xy)-.5)/255.*1.8; o=vec4(c,1.); }`);
const prog = (vs, fs) => { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const o = gl.createShader(t); gl.shaderSource(o, '#version 300 es\nprecision highp float;\n' + s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); gl.attachShader(p, o); } gl.linkProgram(p); const u = {}; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const n = gl.getActiveUniform(p, i).name; u[n] = gl.getUniformLocation(p, n); } return { p, u }; };
const CAMV = `uniform vec3 uCam; uniform vec2 uF; vec4 view(vec3 w){ w.y-=uCam.x; float s=sin(-uCam.y),c=cos(-uCam.y); vec3 v=vec3(w.x,w.y*c-w.z*s,w.y*s+w.z*c); return vec4(v.xy/uF,(-v.z)*.98-1.,-v.z); }`;
const BIRD = prog(`${CAMV}
  layout(location=0) in vec3 g; layout(location=1) in vec3 p; layout(location=2) in vec3 v; layout(location=3) in vec4 m; uniform float uMir,uScale,uTime,uFold; out vec3 nn; out float vf,vd,vm;
  void main(){ // g: x 날개 방향(±1), y 앞뒤, z 날개 여부
    vec3 f=normalize(v+vec3(1e-4,0.,0.)); vec3 r=normalize(cross(f,vec3(0.,1.,0.))); vec3 u=cross(r,f); float cb=cos(m.w),sb=sin(m.w); vec3 r2=r*cb+u*sb,u2=u*cb-r*sb;
    float s=uScale; vec3 q; float fl=sin(m.x)*mix(.75,.18,uFold); 
    if(m.z>.5){ q=vec3(g.y*1.25,0.,g.x*.5); q=p+vec3(q.x*s,(1.-abs(g.y))*.62*s*step(.01,abs(g.x))+step(.4,g.y)*.42*s,q.z*s)+vec3(0.,.03*sin(uTime*1.3+p.x),0.); u2=vec3(0.,1.,0.); fl=0.; }
    else { float a=fl*g.z; q=p+s*(r2*g.x*cos(a)*(1.-.35*uFold)+u2*abs(g.x)*sin(a)+f*(g.y-abs(g.x)*(.22+.75*uFold))); }
    nn=normalize(u2+r2*sign(g.x)*fl*-.8); vf=m.z>.5?-1.:m.y; vm=uMir;
    if(uMir>.5){ q.y=-q.y; float d=max(4.,-q.z); q.x+=.012*d*sin(q.y*3.+uTime*2.6+q.z*.9)*.55; q.y+=.05*sin(uTime*2.+q.x*2.); }
    vd=-q.z; gl_Position=view(q); }`, `in vec3 nn; in float vf,vd,vm; uniform float uSun,uHawk,uAlpha; out vec4 o;
  void main(){ vec3 s=normalize(vec3(.2,.12,-1.)); float l=pow(abs(dot(normalize(nn),s)),2.); vec3 c=mix(vec3(.115,.055,.095),vec3(.62,.30,.20),l*.55*(1.-uSun)); c=mix(c,mix(vec3(1.,.74,.42),vec3(.62,.62,.86),uSun),clamp(vf,0.,1.)*(.18+.62*l)); c=mix(c,vec3(.75,.38,.27)*(1.-.75*uSun),clamp((vd-40.)/130.,0.,.34)); if(vf<-.5) c=vec3(.10,.045,.07); c*=1.-.35*uSun; if(uHawk>.5) c*=.45;
    o=vec4(c,mix(.95,.42,vm)*uAlpha); }`);
const GEO = new Float32Array([ // 몸통 두 장, 날개 두 장씩
  0, .52, 0, .075, 0, 0, -.075, 0, 0, .075, 0, 0, 0, -.42, 0, -.075, 0, 0,
  .03, .16, 1, 1, .02, 1, .03, -.17, 1, -.03, .16, 1, -1, .02, 1, -.03, -.17, 1]);
const vao = gl.createVertexArray(), geoB = gl.createBuffer(), insB = gl.createBuffer(), ins = new Float32Array((MAXN + 1) * 10), gins = new Float32Array(40); // 끝에는 매가 지나온 자리 넷
gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, geoB); gl.bufferData(gl.ARRAY_BUFFER, GEO, gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
gl.bindBuffer(gl.ARRAY_BUFFER, insB); gl.bufferData(gl.ARRAY_BUFFER, ins.byteLength + 160, gl.DYNAMIC_DRAW); const ptr = (o) => [[1, 3, 0], [2, 3, 12], [3, 4, 24]].forEach(([l, n, f]) => { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, n, gl.FLOAT, false, 40, o + f); gl.vertexAttribDivisor(l, 1); }); ptr(0); gl.bindVertexArray(null);
// 앞쪽 갈대
const REED = prog(`layout(location=0) in vec4 a; layout(location=1) in float b; uniform float uTime,uAsp,uGust; out float vy,vt; 
  void main(){ float k=float(gl_VertexID/2)/9.; float sd=float(gl_VertexID%2)*2.-1.; float w=sin(uTime*.9+a.x*3.+b*2.)*.5+.5*sin(uTime*1.7+a.x*7.+b*5.); float bend=(a.w+.075*w+.16*uGust*sin(uTime*9.+b*20.)*.4+.10*uGust)*k*k; 
    float pl=smoothstep(.74,.80,k)*smoothstep(1.02,.86,k); float wd=a.z*(1.-k*.75)+pl*a.z*3.6*step(.45,fract(b*7.3)); float y=-1.02+a.y*k*(1.-abs(bend)*.35); gl_Position=vec4(a.x+(bend*a.y+sd*wd)/uAsp,y,0.,1.); vy=k; vt=b; }`,
  `in float vy,vt; uniform float uSun; out vec4 o; void main(){ vec3 c=mix(vec3(.07,.03,.06),vec3(.30,.13,.12),smoothstep(.55,1.,vy)*(1.-uSun)*(.4+.6*vt)); o=vec4(c*(1.-.5*uSun),1.); }`);
const RN = phone ? 90 : 230, reedA = new Float32Array(RN * 5), reedV = gl.createVertexArray();
for (let i = 0; i < RN; i++) { const x = R() * 2.2 - 1.1, side = Math.pow(Math.abs(x), 1.5); reedA.set([x, (.16 + .26 * R() + .42 * side * R()) * (phone ? .8 : 1), .0022 + .0022 * R(), (R() - .42) * .5, R()], i * 5); }
gl.bindVertexArray(reedV); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, reedA, gl.STATIC_DRAW); [[0, 4, 0], [1, 1, 16]].forEach(([l, n, f]) => { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, n, gl.FLOAT, false, 20, f); gl.vertexAttribDivisor(l, 1); }); gl.bindVertexArray(null);

const cam = { h: 2.2, pitch: .2, f: [1, 1], f0: [1, 1], p0: .2 };
const view = fitCanvas(cv, { maxDpr: 2, onResize(w, h) { const asp = w / h, fy = asp < .8 ? .56 : .44; cam.f0 = [fy * asp, fy]; cam.f = cam.f0.slice(); cam.pitch = cam.p0 = asp < .8 ? .20 : .175; near = asp < .8 ? 15 : 9; low = asp < .8 ? 6 : 5; narrow = clamp(asp * fy * (62 - near) / 34, .34, 1); } });
place();
let sun = 0, sunTo = 0, gust = 0;
function render(time) {
  const cu = [cam.h, cam.pitch, 0], tm = time;
  sh.draw(P, { uRes: [view.w, view.h], uCam: cu, uF: cam.f, uSun: sun, uTime: tm, uRip: rip.flat() });
  for (let i = 0, o = 0; i < N; i++, o += 10) { ins[o] = X[i]; ins[o + 1] = Y[i]; ins[o + 2] = Z[i]; ins[o + 3] = U[i]; ins[o + 4] = V[i]; ins[o + 5] = Q[i]; ins[o + 6] = phase[i]; ins[o + 7] = fear[i]; ins[o + 8] = sit[i]; ins[o + 9] = bank[i]; }
  if (hawk.on) ins.set([hawk.x, hawk.y, hawk.z, hawk.u, hawk.v, hawk.w, hawk.age * 13, 0, 0, hawk.bank], N * 10);
  gl.bindBuffer(gl.ARRAY_BUFFER, insB); gl.bufferSubData(gl.ARRAY_BUFFER, 0, ins, 0, (N + 1) * 10); const ghosts = hawk.on ? [5, 10, 16, 23].map((k) => hawk.trail[hawk.trail.length - 1 - k]).filter(Boolean) : []; if (ghosts.length) { ghosts.forEach((g, i) => gins.set(g, i * 10)); gl.bufferSubData(gl.ARRAY_BUFFER, (MAXN + 1) * 40, gins, 0, ghosts.length * 10); }
  gl.useProgram(BIRD.p); gl.bindVertexArray(vao); gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); const u = BIRD.u;
  gl.uniform3fv(u.uCam, cu); gl.uniform2fv(u.uF, cam.f); gl.uniform1f(u.uTime, tm); gl.uniform1f(u.uSun, sun);
  for (const mir of [1, 0]) {
    gl.uniform1f(u.uMir, mir); gl.uniform1f(u.uHawk, 0); gl.uniform1f(u.uAlpha, 1); gl.uniform1f(u.uScale, phone ? .46 : .44); gl.uniform1f(u.uFold, 0); ptr(0); gl.drawArraysInstanced(gl.TRIANGLES, 0, 12, N);
    if (hawk.on) { const sp = hawk.out ? 0 : clamp(-hawk.v / 26); gl.uniform1f(u.uHawk, 1); gl.uniform1f(u.uScale, phone ? 2.1 : 2.5); gl.uniform1f(u.uFold, sp); for (let i = ghosts.length - 1; i >= 0; i--) { gl.uniform1f(u.uAlpha, [.34, .2, .11, .05][i]); ptr((MAXN + 1 + i) * 40); gl.drawArraysInstanced(gl.TRIANGLES, 0, 12, 1); } gl.uniform1f(u.uAlpha, 1); ptr(N * 40); gl.drawArraysInstanced(gl.TRIANGLES, 0, 12, 1); }
  }
  gl.disable(gl.BLEND);
  gl.useProgram(REED.p); gl.bindVertexArray(reedV); gl.uniform1f(REED.u.uTime, tm); gl.uniform1f(REED.u.uAsp, view.w / view.h); gl.uniform1f(REED.u.uGust, gust); gl.uniform1f(REED.u.uSun, sun); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 20, RN); gl.bindVertexArray(null);
}

/* ---------- 소리: 날갯짓 바람과 먼 울음 ---------- */
let wingAt = -9;
/** 수천 마리가 한꺼번에 치는 날개: 낮게 밀려오는 바람과 겹겹이 푸드덕 */
function wings(k = 1) {
  if (!audio.ctx || audio.now - wingAt < .5) return; wingAt = audio.now; const t = audio.now, pan = clamp(c.x / 26, -1, 1) * .5;
  audio.noise({ dur: 1.1 + k * 1.5, gain: .3 * k, freq: 210, q: .5, slideTo: 720 + 380 * k, send: .5, pan }); if (k > .6) { audio.noise({ dur: 1.9, gain: .22 * k, band: 'lowpass', freq: 190, slideTo: 70, send: .3 }); audio.tone({ freq: 74, slideTo: 38, dur: .7, gain: .16 * k }); }
  const n = Math.round(5 + 17 * k); for (let i = 0, at = t; i < n; i++) { at += .028 + Math.random() * .05; audio.noise({ at, dur: .045 + Math.random() * .04, gain: .085 * k ** .7 * (1 - i / n * .75) * (.5 + Math.random()), freq: 620 + Math.random() * 1300, q: .8, pan: clamp(pan + (Math.random() - .5) * 1.7, -1, 1), send: .3 }); }
}
let wind = null, callT = 0, lapT = 1;
function windOn() {
  if (wind || !audio.ctx) return; const a = audio.ctx, b = a.createBuffer(1, a.sampleRate * 3, a.sampleRate), d = b.getChannelData(0); let l = 0; for (let i = 0; i < d.length; i++) { l = l * .96 + (Math.random() * 2 - 1) * .12; d[i] = l; }
  const s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain(), p = a.createStereoPanner(); s.buffer = b; s.loop = true; f.type = 'bandpass'; f.Q.value = .5; g.gain.value = 0; s.connect(f).connect(g).connect(p).connect(audio.master); s.start(); wind = { f, g, p };
}
function hum(dt) {
  if (!wind) return; const t = audio.now, air = 1 - clamp(sat / N); wind.f.frequency.setTargetAtTime(330 + 1500 * dread, t, .1); wind.g.gain.setTargetAtTime((.10 + .8 * dread) * air + .02, t, .12); wind.p.pan.setTargetAtTime(clamp(c.x / 26, -1, 1) * .7, t, .2);
  if ((lapT -= dt) < 0) { lapT = 1.1 + Math.random() * 2.4; audio.noise({ dur: .5 + Math.random() * .5, gain: .022, band: 'lowpass', freq: 520 + Math.random() * 300, slideTo: 190, pan: Math.random() * 1.6 - .8, send: .25 }); if (Math.random() < .35) audio.tone({ freq: 480 + Math.random() * 240, slideTo: 820, dur: .06, gain: .016, pan: Math.random() - .5, send: .4 }); }
  callT -= dt; if (callT < 0) { callT = .12 + Math.random() * .9 * (1 - dread); const f = 620 + Math.random() * 420, pan = clamp(c.x / 26 + Math.random() - .5, -1, 1); for (let k = 0; k < 1 + (Math.random() * 3 | 0); k++) audio.tone({ freq: f, slideTo: f * .78, dur: .05, gain: .010 + .012 * dread, type: 'square', cutoff: 1500, pan, send: .9, at: t + k * .1 }); }
}

/* ================= 손 ================= */
let tool = 'hawk', touched = false; const key = { x: .5, y: .35, down: new Set() };
function aim(px, py) { const nx = (px / view.w * 2 - 1) * cam.f[0], ny = (1 - py / view.h * 2) * cam.f[1], s = Math.sin(cam.pitch), k = Math.cos(cam.pitch), dy = ny * k + s, dz = ny * s - k, t = (c.z - 0) / dz; let y = cam.h + dy * t; if (y < 1 || dy < -.012) { const g = cam.h / Math.max(.02, -dy), q = Math.min(g, 110); return { x: nx * q, y: 0, z: dz * q, water: true }; } return { x: nx * t, y: Math.min(46, y), z: c.z, water: false }; }
let down = false;
function press(px, py, first) {
  const p = aim(px, py);
  if (first) { touched = true; audio.ensure(); windOn(); $('#hint').classList.add('is-off'); if (p.water && sat > N * .3) { takeoff(p.x, p.z); down = false; return; } }
  if (p.water) {
    if (first || Math.hypot(p.x - (rip[(ripI + 5) % 6][0]), p.z - rip[(ripI + 5) % 6][1]) > 3.5) { ripple(p.x, p.z, first ? 1.5 : .9); const k = clamp(1 - Math.abs(p.z) / 60, .2, 1); audio.tone({ freq: (first ? 330 : 420) * (.9 + Math.random() * .3), slideTo: 900, dur: .09, gain: .09 * k + .03, send: .4, pan: clamp(p.x / 14, -1, 1) }); audio.noise({ dur: .22, gain: .09 * k + .03, freq: 900, slideTo: 380, q: .8, send: .3 }); if (first) { startle(p.x, Math.min(16, c.y), 7, 5); haptic(8); } }
    if (!hawk.on || hawk.out) return; p.y = 3;
  } else if (first) { startle(p.x, p.y, 5.5, 7); audio.noise({ dur: .16, gain: .13, freq: 1500, slideTo: 500, q: .7, send: .3 }); haptic(8); }
  if (tool === 'hawk') callHawk(p, first); else Object.assign(lead, { on: true, x: p.x, y: p.y, z: c.z });
}
const letGo = () => { down = false; hawk.held = false; lead.on = false; };
cv.addEventListener('pointerdown', (e) => { cv.setPointerCapture(e.pointerId); $('#rule').hidden = true; $('#b-rule').setAttribute('aria-expanded', 'false'); down = true; const p = pointIn(cv, e); press(p.x, p.y, true); });
cv.addEventListener('pointermove', (e) => { if (down) { const p = pointIn(cv, e); press(p.x, p.y, false); } });
cv.addEventListener('pointerup', letGo); cv.addEventListener('pointercancel', letGo);
cv.addEventListener('keydown', (e) => { if (e.key.startsWith('Arrow')) { e.preventDefault(); key.x = clamp(key.x + ({ ArrowLeft: -.05, ArrowRight: .05 }[e.key] || 0)); key.y = clamp(key.y + ({ ArrowUp: -.05, ArrowDown: .05 }[e.key] || 0)); if (down) press(key.x * view.w, key.y * view.h, false); } else if (e.key === ' ' && !e.repeat) { e.preventDefault(); down = true; press(key.x * view.w, key.y * view.h, true); } });
cv.addEventListener('keyup', (e) => { if (e.key === ' ') letGo(); });
$$('[data-tool]').forEach((b) => b.onclick = () => { tool = b.dataset.tool; $$('[data-tool]').forEach((q) => q.setAttribute('aria-pressed', String(q === b))); shout(tool === 'hawk' ? '하늘을 누르면 매가 그리로 덮쳐요.' : '누르고 끌면 무리가 손끝을 따라와요.'); });
$('#b-land').onclick = (e) => { audio.ensure(); windOn(); touched = true; $('#hint').classList.add('is-off'); if (landing) takeoff(c.x - 20, c.z); else { landing = true; liftAt = -1; hawk.on = false; e.currentTarget.textContent = '날려 보내기'; } };
$('#b-rule').onclick = () => { const r = $('#rule'); r.hidden = !r.hidden; $('#b-rule').setAttribute('aria-expanded', String(!r.hidden)); }; $('#rule-x').onclick = () => $('#b-rule').click();
for (const k of ['sep', 'ali', 'coh']) $(`#s-${k}`).oninput = (e) => { rule[k] = +e.target.value; }; $('#s-sun').oninput = (e) => { mySun = true; sunTo = +e.target.value * .82; };
$('#b-def').onclick = () => { for (const k of ['sep', 'ali', 'coh']) { rule[k] = 1; $(`#s-${k}`).value = 1; } sunTo = 0; $('#s-sun').value = 0; mySun = false; };
let mySun = false; // 해를 직접 옮기지 않으면 노을이 천천히 밤으로, 다시 노을로 흐른다
audio.bindMute($('#b-mute'));

let sayT = 0, ms = 0, slow = 0; for (let i = 0; i < 90; i++) step(1 / 60);
loop({ hz: 60, maxFrame: .05, step(dt) { const t0 = performance.now(); if (slowT > 0) slowT -= dt; rate = damp(rate, slowT > 0 ? .26 : 1, slowT > 0 ? 14 : 3.2, dt); step(dt * rate); for (const q of rip) q[2] += dt; ms = lerp(ms, performance.now() - t0, .05); },
  render(_, dt, time) {
    if (!mySun) { const v = .5 - .5 * Math.cos(clock / 260 * 6.283); sunTo = v * .8; $('#s-sun').value = v; } sun = damp(sun, sunTo, 2, dt); rush = Math.max(0, rush - dt * .5); zoom = damp(zoom, slowT > 0 ? 1 : 0, slowT > 0 ? 5 : 1.6, dt); { const k = 1 - .2 * zoom; cam.f[0] = cam.f0[0] * k; cam.f[1] = cam.f0[1] * k; cam.pitch = cam.p0 + .055 * zoom; } gust = damp(gust, reduced() ? 0 : clamp(dread * 2.2 + rush * .9), 3, dt); if ((sayT += dt) > .3) { sayT = 0; say(); }
    slow = damp(slow, dt > .024 ? 1 : 0, .5, dt); if (slow > .75 && N > 2500) { N = N * .75 | 0; slow = 0; } // 버거운 기기에서는 마릿수를 줄인다
    hum(dt); render(time);
  } });
window.__lab = { rule, hawk, rip, scr, get slow() { return rate; }, get zoom() { return zoom; }, screen() { const s = Math.sin(cam.pitch), k = Math.cos(cam.pitch); let x = 0, y = 0, z = 0; for (let i = 0; i < N; i++) { x += X[i]; y += Y[i]; z += Z[i]; } x /= N; y = y / N - cam.h; z /= N; const yy = y * k + z * s, zz = -y * s + z * k; return [(x / -zz / cam.f[0] + 1) / 2 * view.w, (1 - yy / -zz / cam.f[1]) / 2 * view.h]; }, get state() { return { N, groups, best, sat, landing, ms, dread, center: { ...c }, msg: $('#state').textContent }; } };
