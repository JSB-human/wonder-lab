// 어항 속 연금술: 온도가 흐르는 낙하 알갱이 세계. 계산은 CPU 격자, 빛은 WebGL2.
import { $, $$, clamp, lerp, damp, loop, fitCanvas, pointIn, audio, reduced, shader, savePNG, haptic } from '../lib/kit.js';
import { fx } from '../lib/fx.js';
import { dwell, pourSound } from './life.js';

const buzz = (ms) => { if (navigator.userActivation?.hasBeenActive) haptic(ms); };

/* ================= 원소 ================= */
const AIR = 0, SAND = 1, WATER = 2, WOOD = 3, FIRE = 4, POWDER = 5, LAVA = 6, ICE = 7, ACID = 8, STONE = 9, STEAM = 10, SMOKE = 11,
  PLANT = 12, SEED = 13, OIL = 14, GLASS = 15, BOLT = 16, IRON = 17, EMBER = 18, ASH = 19, MELT = 20, SALT = 21, BRINE = 22, HYDRO = 23,
  SOIL = 24, RUST = 25, TIP = 26, FLOWER = 27, STEMTIP = 28, N = 29;
const KIND_STATIC = 0, KIND_POWDER = 1, KIND_LIQUID = 2, KIND_GAS = 3;
const kind = new Uint8Array(N), dens = new Float32Array(N), cond = new Float32Array(N), cap = new Float32Array(N), ignite = new Float32Array(N).fill(9999);
const def = (t, k, d, c, h, ig) => { kind[t] = k; dens[t] = d; cond[t] = c; cap[t] = 1 / h; if (ig) ignite[t] = ig; };
def(AIR, KIND_GAS, 0, .02, .25); def(SAND, KIND_POWDER, 20, .05, .9); def(WATER, KIND_LIQUID, 10, .13, 1.6); def(WOOD, KIND_STATIC, 99, .05, .9, 290);
def(FIRE, KIND_GAS, -4, .16, .35); def(POWDER, KIND_POWDER, 19, .05, .8, 230); def(LAVA, KIND_LIQUID, 28, .06, 2.4); def(ICE, KIND_STATIC, 99, .1, 1.4);
def(ACID, KIND_LIQUID, 12, .12, 1.5); def(STONE, KIND_STATIC, 99, .07, 1.3); def(STEAM, KIND_GAS, -2, .008, .5); def(SMOKE, KIND_GAS, -1, .02, .3);
def(PLANT, KIND_STATIC, 99, .05, .9, 240); def(SEED, KIND_POWDER, 14, .05, .8, 260); def(OIL, KIND_LIQUID, 8, .07, 1, 220); def(GLASS, KIND_STATIC, 99, .07, 1.1);
def(BOLT, KIND_GAS, 0, .1, .3); def(IRON, KIND_STATIC, 99, .24, .6); def(EMBER, KIND_STATIC, 99, .1, .9); def(ASH, KIND_POWDER, 9, .03, .5);
def(MELT, KIND_LIQUID, 26, .06, 2); def(SALT, KIND_POWDER, 18, .06, .9); def(BRINE, KIND_LIQUID, 11, .13, 1.6); def(HYDRO, KIND_GAS, -5, .05, .2);
def(SOIL, KIND_POWDER, 17, .05, 1); def(RUST, KIND_POWDER, 21, .06, .9); def(TIP, KIND_STATIC, 99, .05, .9, 240); def(FLOWER, KIND_STATIC, 99, .05, .7, 220); def(STEMTIP, KIND_STATIC, 99, .05, .9, 240);

// 재미있는 것부터 앞에 둔다. 폰에서는 앞의 다섯 병이 먼저 보인다
const JARS = [
  [POWDER, '화약', '#3f3d42'], [WATER, '물', '#6fb4c9'], [LAVA, '용암', '#d2381a'], [BOLT, '번개', '#8f8be0'], [SEED, '씨앗', '#8f7a3a'], [ICE, '얼음', '#cfeaf4'],
  [FIRE, '불', '#ee6a22'], [SAND, '모래', '#dcb469'], [OIL, '기름', '#c9952b'], [SOIL, '흙', '#6d4a2e'], [ACID, '산', '#a5c63a'], [IRON, '쇠', '#59636b'],
  [WOOD, '나무', '#a4713f'], [SALT, '소금', '#f3f0ea'], [STONE, '돌', '#8c8980'], [GLASS, '유리', '#c8e6dd'], [ASH, '재', '#b9b2aa'], [0, '지우개', '#eee']
];

/* ================= 도감과 과제 ================= */
const BOOK = [
  ['boil', '물이 끓어 수증기로', '물을 아주 뜨겁게'], ['rain', '수증기가 식어 비로', '수증기를 높이 올려 보내기'], ['freeze', '물이 얼음으로', '얼음 곁에 물을 오래'],
  ['thaw', '얼음이 물로', '얼음에 온기를'], ['saltice', '소금이 얼음을 녹임', '겨울 도로에 뿌리는 것'], ['crust', '용암이 물에 식어 돌로', '용암과 물'],
  ['burn', '나무가 타고 재로', '나무에 불을 붙이고 기다리기'], ['boom', '화약 폭발', '화약과 불씨'], ['wire', '전선을 타고 간 불꽃', '화약에 쇠줄을 대고 번개를'],
  ['fulgur', '번개가 모래를 유리로', '모래밭에 떨어진 번개. 섬전암'], ['forest', '재를 섞은 모래가 유리로', '재는 모래가 녹는 온도를 낮춰요'], ['redhot', '쇠가 빨갛게 달아오름', '쇠를 불 속에 오래'],
  ['float', '기름이 물 위로', '물과 기름'], ['oilfire', '기름불에 물을 부으면', '부엌에서는 절대 하면 안 되는 일'], ['brine', '소금이 물에 녹음', '소금과 물'],
  ['salt', '바닷물에서 소금으로', '소금물을 끓이기'], ['sprout', '씨앗이 싹틈', '씨앗과 젖은 흙'], ['bloom', '꽃이 핌', '싹이 튼 뒤 기다리기'],
  ['wither', '소금물에 시듦', '식물에 소금물'], ['corrode', '산이 돌을 녹임', '돌에 산을'], ['jar', '유리는 산을 견딤', '산을 담을 그릇'],
  ['hydro', '쇠와 산에서 수소가', '쇠에 산을'], ['split', '물이 전기에 갈라짐', '물에 번개를'], ['pop', '수소가 타서 다시 물로', '수소를 모아 불씨를'],
  ['rust', '쇠가 녹슮', '쇠를 물에 오래. 소금물이면 빨리'], ['ashsoil', '재가 흙을 기름지게', '젖은 흙 위의 재']
];
const QUESTS = [
  { id: 'rain', text: '물을 끓여 비를 내리기', need: 500, hint: '물 아래에 불이나 용암을 두고, 수증기가 천장까지 오르게 해 보세요.' },
  { id: 'bloom', text: '꽃 세 송이 피우기', need: 3, hint: '흙을 깔고 물로 적신 다음 씨앗을 뿌리고 기다리세요.' },
  { id: 'glass', text: '모래로 유리 만들기', need: 30, hint: '모래에 번개를 여러 번 떨어뜨리거나, 재를 섞어 용암으로 달구세요.' },
  { id: 'salt', text: '소금물을 끓여 소금 되찾기', need: 40, hint: '물에 소금을 녹인 뒤 아래에서 달구세요.' },
  { id: 'wire', text: '쇠줄 끝에 번개를 쳐서 멀리 있는 화약 터뜨리기', need: 1, hint: '쇠를 길게 이어 화약에 닿게 하고 반대쪽 끝을 번개로 치세요.' },
  { id: 'pop', text: '수소를 모아 펑 터뜨리기', need: 80, hint: '쇠에 산을 붓고 유리로 지붕을 씌워 모은 뒤 불씨를 대세요.' },
  { id: 'boom', text: '화약 400알을 한 번에 터뜨리기', need: 400, hint: '한 덩어리로 이어진 화약일수록 크게 터져요.' }
];
const saved = window.WonderLab?.load?.()['sand-alchemy'] || {};
const found = new Set((saved.found || []).filter((id) => BOOK.some((b) => b[0] === id)));
let questAt = clamp(saved.quest | 0, 0, QUESTS.length), questN = 0;

/* ================= 격자 ================= */
let W = 0, H = 0, type, life, shade, vel, stamp, temp, charge, tick = 0, rnd = 0x9e3779b9;
let active = [], bolts = [], parts = [], blasts = [];
const R = () => { rnd ^= rnd << 13; rnd ^= rnd >>> 17; rnd ^= rnd << 5; return (rnd >>> 0) / 4294967296; };
const ev = { grain: 0, pour: 0, sizzle: 0, crackle: 0, bubble: 0, rain: 0 };

function allocate(w, h) {
  const old = type && { W, H, type, life, shade, temp };
  W = w; H = h; const n = W * H;
  type = new Uint8Array(n); life = new Uint8Array(n); shade = new Uint8Array(n); vel = new Uint8Array(n); stamp = new Uint8Array(n); charge = new Uint8Array(n);
  temp = new Float32Array(n).fill(20); active = []; parts = [];
  if (old) for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { // 화면 크기가 바뀌면 비율대로 옮긴다
    const j = Math.floor(y * old.H / H) * old.W + Math.floor(x * old.W / W), i = y * W + x;
    type[i] = old.type[j]; life[i] = old.life[j]; shade[i] = old.shade[j]; temp[i] = old.temp[j];
  }
}
const START_T = { [LAVA]: 1200, [FIRE]: 900, [ICE]: -18, [STEAM]: 135, [EMBER]: 700, [MELT]: 1150 };
function put(i, t, T) {
  type[i] = t; shade[i] = 1 + R() * 255; vel[i] = 0; charge[i] = 0;
  life[i] = t === FIRE ? 14 + R() * 26 : t === SMOKE ? 90 + R() * 140 : t === EMBER ? 130 + R() * 120 : 0;
  if (T !== undefined) temp[i] = T; else if (START_T[t] !== undefined) temp[i] = START_T[t]; else if (t !== AIR) temp[i] = 20;
}
const become = (i, t) => { const T = temp[i], s = shade[i]; put(i, t, T); shade[i] = s; };
function swap(a, b) {
  let v = type[a]; type[a] = type[b]; type[b] = v;
  v = life[a]; life[a] = life[b]; life[b] = v; v = shade[a]; shade[a] = shade[b]; shade[b] = v;
  v = vel[a]; vel[a] = vel[b]; vel[b] = v; v = temp[a]; temp[a] = temp[b]; temp[b] = v;
  stamp[a] = stamp[b] = tick;
}
const isWet = (t) => t === WATER || t === BRINE;
const conducts = (t) => t === IRON || t === BRINE || t === WATER || t === ACID;

/* 폭발: 이어진 화약을 한 번에 태우고, 둘레의 알갱이를 튕겨 낸다 */
function flood(i0, t, max) {
  const out = [i0], seen = new Set(out);
  for (let k = 0; k < out.length && out.length < max; k++) {
    const i = out[k], x = i % W;
    for (const j of [x > 0 ? i - 1 : -1, x < W - 1 ? i + 1 : -1, i - W, i + W]) if (j >= 0 && j < W * H && type[j] === t && !seen.has(j)) { seen.add(j); out.push(j); }
  }
  return out;
}
function detonate(i0, wired) {
  const list = flood(i0, POWDER, 1400); let sx = 0, sy = 0;
  for (const i of list) { sx += i % W; sy += i / W | 0; put(i, FIRE, 1300); }
  const n = list.length;
  discover('boom'); progress('boom', n, true);
  if (wired) { discover('wire'); progress('wire', 1); }
  blast(sx / n, sy / n, 3 + Math.sqrt(n) * .95, n);
  if (at.scene === 'island' && Math.abs(sx / n - vent.x) < W * .18 && sy / n < H * .74 && touched) { at.press += n; if (at.press > 130) { at.press = 0; mega(); } }
}
function blast(cx, cy, r, n) {
  r = Math.min(r, 42);
  const r2 = r * r;
  for (let y = Math.max(0, cy - r | 0); y <= Math.min(H - 1, cy + r); y++) for (let x = Math.max(0, cx - r | 0); x <= Math.min(W - 1, cx + r); x++) {
    const dx = x - cx, dy = y - cy, d2 = dx * dx + dy * dy; if (d2 > r2) continue;
    const i = y * W + x, t = type[i], d = Math.sqrt(d2) + .01, f = 1 - d / r;
    if (t === AIR || kind[t] === KIND_GAS) { if (R() < f * .5) put(i, FIRE, 1100); continue; }
    temp[i] += 380 * f;
    if (t === POWDER) continue;
    if ((t === GLASS || t === ICE || t === WOOD || t === IRON || t === STONE) && R() > f * (t === IRON ? .5 : 1.25)) continue;
    if (parts.length < 2600) {
      const s = (18 + 95 * f) * (.5 + R() * .7);
      const pt = t === STONE || t === GLASS ? (R() < .5 ? SAND : t) : t;
      parts.push({ x, y, vx: dx / d * s + (R() - .5) * 18, vy: dy / d * s - 26 * R() - 10, t: pt, s: shade[i], T: temp[i] });
      put(i, R() < .35 ? FIRE : AIR, 800);
    }
  }
  blasts.push({ x: cx, y: cy, r, age: 0 });
  shake = Math.max(shake, Math.min(1, n / 420));
  boomSound(cx / W, Math.min(1, n / 500)); buzz(Math.min(60, 10 + n / 10));
  if (n < 24) return; const [px, py] = toPx(cx, cy), k = Math.min(1, n / 420); if (n > 110) stop = reduced() ? 0 : .07 + .06 * k;
  fx.burst(px, py, { kind: 'spark', colors: ['#fff3c4', '#ffc24a', '#ff7a2a', '#ff4a1a'], n: 16 + 60 * k, power: 1.1 + 1.5 * k, up: .7 }); if (k > .2) fx.burst(px, py, { kind: 'chip', colors: ['#5a564f', '#8c857a', '#3b3632', '#c4954a'], n: 8 + 26 * k, power: 1 + 1.2 * k, up: 1 }); fx.ring(px, py, { color: '#ffe3a6', r: 60 + 190 * k, width: 5 + 9 * k, life: .5 });
  pets?.scare(cx, cy, 70 + 60 * k); if (k > .12) rattle(k);
}
/** 큰 소리가 나면 선반의 병들이 달그락거린다. */
function rattle(k) {
  if (reduced()) return; $$('#jars .jar i').forEach((el, i) => el.animate([0, 1, -1, .7, -.5, .2, 0].map((v) => ({ transform: `translateY(${-Math.abs(v) * 7 * k}px) rotate(${v * 11 * k}deg)` })), { duration: 420 + (i % 4) * 60, delay: 40 + (i % 5) * 26 }));
  for (let i = 0; i < 6; i++) audio.tone({ freq: 1900 + R() * 1700, dur: .09, gain: .03 * (.4 + k), attack: .001, send: .3, at: audio.now + .08 + i * .06 + R() * .03, pan: R() * 1.4 - .7 });
}
/* 뜨거운 용암 속에 갇힌 물이 한꺼번에 끓으면 터진다 */
const POP = 46, steamP = { n: 0, x: 0, y: 0, wait: 0 };
function steamBurst() {
  const { x, y } = steamP; steamP.n = 0; steamP.wait = 2.4; const r = 17, r2 = r * r; for (let b = Math.max(0, y - r | 0); b <= Math.min(H - 1, y + r); b++) for (let a = Math.max(0, x - r | 0); a <= Math.min(W - 1, x + r); a++) { const dx = a - x, dy = b - y, d2 = dx * dx + dy * dy; if (d2 > r2) continue; const i = b * W + a, t = type[i]; if (isWet(t) || t === LAVA || kind[t] === KIND_POWDER) { const d = Math.sqrt(d2) + 1; if (parts.length < 2400 && R() < .75) parts.push({ x: a, y: b, vx: dx / d * 55 + (R() - .5) * 40, vy: -50 - R() * 70, t, s: shade[i], T: temp[i] }); put(i, STEAM, 160); } }
  blasts.push({ x, y, r: 16, age: 0 }); shake = Math.max(shake, .42); const [px, py] = toPx(x, y); fx.burst(px, py, { kind: 'dust', colors: ['#fff', '#f3efe6'], n: 22, power: 1.2, up: 1 }); fx.burst(px, py, { kind: 'drop', colors: ['#bfe6ef', '#fff'], n: 26, power: 1.7, up: 1.1 });
  audio.noise({ dur: .9, gain: .3, freq: 700, slideTo: 3200, q: .5, send: .3, pan: x / W * 2 - 1 }); audio.tone({ freq: 90, slideTo: 38, dur: .4, gain: .34 }); buzz(24); pets?.scare(x, y, 60); rattle(.35);
}
/* 화산에 화약을 부으면 크게 분화하고, 비가 내리고, 무지개가 뜬다 */
const show = { t: -1, wait: 0 };
function mega() {
  if (show.t >= 0 || show.wait > 0) return; show.t = 0; show.sp = 0; shake = 1; stop = reduced() ? 0 : .16; buzz([30, 40, 60]);
  audio.tone({ freq: 60, slideTo: 27, type: 'sawtooth', dur: 3.4, gain: .24, cutoff: 190, attack: .04 }); audio.noise({ dur: 3.6, gain: .32, band: 'lowpass', freq: 900, slideTo: 120, send: .3 }); boomE += .8; audio.noise({ dur: 2.6, gain: .1, freq: 1800, slideTo: 500, q: .5, at: audio.now + .3 });
}
function showStep(dt) {
  show.wait = Math.max(0, show.wait - dt); if (show.t < 0) return; const t0 = show.t, t = show.t += dt, [px, py] = toPx(vent.x, Math.max(4, vent.y - 6));
  if (t < 3.2) { shake = Math.max(shake, reduced() ? 0 : .5 * (1 - t / 3.6)); if ((show.sp -= dt) < 0) { show.sp = .1; fx.burst(px + (R() - .5) * 20, py, { kind: 'spark', colors: ['#fff0b8', '#ffb53c', '#ff6a1e'], n: 14, power: 2 + R(), up: 1.7, spread: .8 }); blasts.push({ x: vent.x + (R() - .5) * 10, y: vent.y - 6 - R() * 20, r: 20 + R() * 10, age: .1 }); if (R() < .4) audio.tone({ freq: 70 + R() * 50, slideTo: 34, dur: .3, gain: .11 }); } }
  if (t0 < 3.6 && t >= 3.6) { rain = 5; audio.noise({ dur: 4.6, gain: .07, band: 'highpass', freq: 2800, q: .3 }); }
  if (t0 < 7 && t >= 7) { pets?.rainbow(7); [0, 2, 4, 7, 9, 12, 14, 16].forEach((q, i) => note(392 * 2 ** (q / 12), .07, i * .11)); }
  if (t > 9) { show.t = -1; show.wait = 8; }
}
let rain = 0, stop = 0, pets = null; const at = { scene: '', press: 0 };
const toPx = (x, y) => [tank.x + x / W * tank.w, tank.y + y / H * tank.h];

function zap(x0, y0) { // 번개: 누른 곳에서 가장 먼저 닿는 것까지 떨어진다
  x0 = clamp(x0 | 0, 1, W - 2); y0 = clamp(y0 | 0, 0, H - 2);
  let goal = -1, high = H; // 가까이 솟은 쇠가 있으면 피뢰침처럼 끌린다
  for (let gx = Math.max(1, x0 - 14); gx <= Math.min(W - 2, x0 + 14); gx++) { let gy = y0; while (gy < H - 1 && kind[type[gy * W + gx]] === KIND_GAS) gy++; if (type[gy * W + gx] === IRON && gy < high) { high = gy; goal = gx; } }
  let x = x0, y = y0; const pts = [[x, y]];
  while (y < H - 1 && kind[type[y * W + x]] === KIND_GAS) { y++; if (y % 5 === 0) { x = goal >= 0 && high - y < 12 ? goal : clamp(x + ((R() - .5) * 9 | 0) + (goal >= 0 ? Math.sign(goal - x) : 0), 1, W - 2); pts.push([x, y]); } }
  pts.push([x, y]);
  const i = y * W + x, t = type[i];
  if (bolts.length < 8) bolts.push({ pts, age: 0 });
  audio.noise({ dur: .09, gain: .16, freq: 3800, q: .6, slideTo: 900, pan: x / W * 2 - 1, send: .3 });
  audio.tone({ freq: 95, type: 'sawtooth', dur: .1, gain: .05, cutoff: 1400 });
  if (conducts(t)) { charge[i] = 9; active.push(i); }
  else if (t === SAND) { // 섬전암: 모래 속으로 가지를 치며 녹는다
    let made = 0;
    const branch = (bx, by, len) => {
      for (let k = 0; k < len; k++) {
        const j = by * W + bx; if (by >= H || bx < 1 || bx > W - 2 || (type[j] !== SAND && type[j] !== GLASS && type[j] !== MELT)) return;
        if (type[j] === SAND) { put(j, MELT, 1250); made++; }
        by += R() < .75 ? 1 : 0; bx += (R() * 3 | 0) - 1; if (R() < .12 && len > 8) branch(bx, by, len / 2 | 0);
      }
    };
    branch(x, y, 16 + R() * 12 | 0); if (made) discover('fulgur');
  } else if (y < H - 1) temp[i] += 900;
  for (let k = 0; k < 4; k++) { const j = (y - 1) * W + x + k - 2; if (y > 0 && type[j] === AIR) put(j, FIRE, 1000); else if (type[j] === HYDRO) temp[j] = 900; }
}

function conductStep() {
  const cur = active; active = [];
  for (const i of cur) {
    const c = charge[i]; if (!c) continue;
    if (c === 9) {
      const t = type[i], x = i % W;
      if (t === IRON) temp[i] += 5;
      if ((t === WATER || t === BRINE) && R() < .012) { put(i, HYDRO, 25); discover('split'); }
      for (const j of [x > 0 ? i - 1 : -1, x < W - 1 ? i + 1 : -1, i - W, i + W]) {
        if (j < 0 || j >= W * H) continue; const u = type[j];
        if (conducts(u)) { if (!charge[j] && (u !== WATER || R() < .62)) { charge[j] = 10; active.push(j); } }
        else if (u === POWDER) detonate(j, t === IRON);
        else if (u === HYDRO || u === OIL) temp[j] = 700;
        else if (u === AIR && R() < .004) put(j, FIRE, 700);
      }
    }
    charge[i] = c - 1; if (c > 1) active.push(i);
  }
  for (const i of active) if (charge[i] === 10) charge[i] = 9;
}

function heatStep() {
  const n = W * H;
  for (let y = 0; y < H; y++) for (let i = y * W, e = i + W; i < e; i++) {
    const t = type[i], T = temp[i];
    if (i + 1 < e) { const d = T - temp[i + 1]; if (d > .6 || d < -.6) { const u = type[i + 1], q = Math.min(cond[t], cond[u]) * d; temp[i] -= q * cap[t]; temp[i + 1] += q * cap[u]; } }
    if (i + W < n) { const d = temp[i] - temp[i + W]; if (d > .6 || d < -.6) { const u = type[i + W], q = Math.min(cond[t], cond[u]) * d; temp[i] -= q * cap[t]; temp[i + W] += q * cap[u]; } }
    if (t === AIR) temp[i] += (20 - temp[i]) * .03; else if (t !== LAVA) temp[i] += (20 - temp[i]) * .0009;
  }
  for (let x = 0; x < W; x++) temp[x] += (12 - temp[x]) * .12; // 유리 뚜껑은 차갑다
}

/* ================= 한 칸의 하루 ================= */
const NX = [0, 0, -1, 1], NY = [1, -1, 0, 0];
function react(i, x, y, t) {
  const T = temp[i];
  switch (t) {
    case WATER: case BRINE:
      if (T > 100 && R() < (T - 98) * .012) {
        discover('boil'); ev.sizzle++;
        if (t === BRINE && R() < .45) { put(i, SALT, 100); discover('salt'); progress('salt', 1); const k = i - W; if (k >= 0 && kind[type[k]] === KIND_GAS) put(k, STEAM, 130); }
        else { temp[i] = 135; const s = shade[i]; put(i, STEAM, 135); shade[i] = s; ev.bubble++; }
        return true;
      }
      if (t === WATER && T < 0 && R() < .05) { become(i, ICE); discover('freeze'); return true; }
      break;
    case STEAM:
      if (T < 52 && R() < .05) { put(i, WATER, 30); vel[i] = 8; discover('rain'); progress('rain', 1); ev.rain++; return true; }
      temp[i] -= .1 + (y < 5 ? .7 : 0); break;
    case ICE: if (T > 0.5 && R() < T * .02) { put(i, WATER, 2); discover('thaw'); return true; } break;
    case LAVA: if (T < 760 && R() < .06 && (y === H - 1 || (kind[type[i + W]] !== KIND_GAS && !isWet(type[i + W])))) { become(i, STONE); return true; } break;
    case MELT: if (T < 620 && R() < .08) { become(i, GLASS); progress('glass', 1); return true; } break;
    case IRON: if (T > 520 && R() < .1) discover('redhot'); break;
    case GLASS: if (T > 1150 && R() < .01) { become(i, MELT); return true; } break;
    case WOOD: if (T > 290) { put(i, EMBER, Math.max(T, 640)); return true; } break;
    case PLANT: case TIP: case FLOWER: case STEMTIP: case SEED:
      if (T > ignite[t]) { put(i, R() < .75 ? FIRE : EMBER, 820); if (type[i] === EMBER) life[i] = 30; return true; } break;
    case POWDER: if (T > 230) { detonate(i, false); return true; } break;
    case HYDRO: if (T > 420) {
      const l = flood(i, HYDRO, 900); for (const j of l) { if (R() < .3) put(j, STEAM, 140); else put(j, FIRE, 900); }
      discover('pop'); progress('pop', l.length); popSound(x / W, l.length);
      if (l.length > 90) blast(l.reduce((a, j) => a + j % W, 0) / l.length, l.reduce((a, j) => a + (j / W | 0), 0) / l.length, 4 + Math.sqrt(l.length) * .5, l.length / 3);
      return true;
    } break;
    case EMBER: {
      if (T > 420) temp[i] = Math.min(900, T + 7);
      else if (R() < .1) { put(i, WOOD, T); shade[i] = 0; return true; }
      if (R() < .16) { const k = i - W + (R() * 3 | 0) - 1; if (y > 0 && k >= 0 && type[k] === AIR) { put(k, FIRE, 860); ev.crackle++; } }
      if (R() < .22 && --life[i] === 0) { if (R() < .42) { put(i, ASH, 160); discover('burn'); } else put(i, SMOKE, 200); return true; }
      break;
    }
    case FIRE: {
      if (--life[i] === 0 || T < 240) { put(i, R() < .3 ? SMOKE : AIR, 120); return true; }
      temp[i] = Math.max(T, 760 + life[i] * 6); break;
    }
    case SMOKE: if (R() < .6 && --life[i] === 0) { put(i, AIR, T); return true; } break;
  }
  // 이웃과의 반응: 매번 한 방향만 본다
  const k = R() * 4 | 0, nx = x + NX[k], ny = y + NY[k];
  if (nx < 0 || ny < 0 || nx >= W || ny >= H) return false;
  const j = ny * W + nx, u = type[j];
  switch (t) {
    case OIL:
      if (T > 220) {
        if (isWet(u)) { // 기름불에 물: 물이 순식간에 끓어 불붙은 기름을 튀긴다
          put(j, STEAM, 150); discover('oilfire'); ev.sizzle += 3;
          if (parts.length < 2200 && R() < .6) parts.push({ x, y: y - 1, vx: (R() - .5) * 50, vy: -30 - R() * 70, t: FIRE, s: 200, T: 1000 });
          return false;
        }
        if (u === AIR && R() < .22) { put(j, FIRE, 860); ev.crackle++; temp[i] = Math.min(520, T + 20); if (R() < .1) { put(i, R() < .4 ? SMOKE : FIRE, 700); return true; } }
      } else if (u === WATER && ny > y && R() < .02) discover('float');
      break;
    case LAVA:
      if (isWet(u) || u === ICE) { if (u === BRINE && R() < .4) put(j, SALT, 100); else put(j, STEAM, 170); discover('boil'); ev.sizzle++; steamP.n++; steamP.x += (x - steamP.x) * (steamP.n < 6 ? 1 : .1); steamP.y += (y - steamP.y) * (steamP.n < 6 ? 1 : .1); temp[i] -= 190; if (temp[i] < 860) { become(i, STONE); discover('crust'); return true; } }
      else if (u === SAND && R() < .02) { for (let q = 0; q < 4; q++) { const a = nx + NX[q], b = ny + NY[q]; if (a >= 0 && b >= 0 && a < W && b < H && type[b * W + a] === ASH) { put(j, MELT, 1050); put(b * W + a, MELT, 1050); discover('forest'); break; } } }
      break;
    case SAND:
      if (u === ASH && T > 480 && R() < .05) { put(i, MELT, 1050); put(j, MELT, 1050); discover('forest'); return true; } break;
    case SALT:
      if (u === WATER && R() < .3) { put(j, BRINE, temp[j]); put(i, AIR, 20); discover('brine'); return true; }
      if (u === ICE && R() < .06) { put(j, BRINE, -6); if (R() < .3) put(i, AIR, 0); discover('saltice'); return true; } break;
    case BRINE: case WATER:
      if (u === SOIL && life[j] < 60 && R() < .5) { life[j] = 240; put(i, AIR, 20); return true; }
      if (u === IRON && R() < (t === BRINE ? .0016 : .0003)) { put(j, RUST, 20); discover('rust'); }
      if (t === BRINE && (u === PLANT || u === FLOWER || u === TIP) && R() < .03) { put(j, ASH, 20); discover('wither'); }
      else if (t === WATER && u === PLANT && R() < .0016 && y > 1) { // 물을 마신 식물이 옆으로 새순을 낸다
        const a = j - W + (R() < .5 ? -1 : 1); if (a > 0 && type[a] === AIR) { put(a, TIP, 20); life[a] = 3 + R() * 6; put(i, AIR, 20); return true; }
      }
      break;
    case SOIL:
      if (u === SOIL && life[i] > life[j] + 12) { const q = (life[i] - life[j]) * .3 | 0; life[i] -= q; life[j] += q; }
      else if (u === ASH && life[i] > 40 && R() < .02) { put(j, SOIL, 20); life[j] = 90; discover('ashsoil'); }
      else if (T > 105 && life[i] > 0) { life[i]--; if (R() < .02) { const a = i - W; if (a >= 0 && type[a] === AIR) put(a, STEAM, 110); } }
      break;
    case SEED:
      if ((u === SOIL && life[j] > 40) || (u === SAND && R() < .004)) if (u === SOIL && R() < .05 && y > 12) {
        life[j] = Math.max(0, life[j] - 60); put(i, STEMTIP, 20); life[i] = 16 + R() * Math.min(38, H * .2); shade[i] = R() * 256; discover('sprout'); note(660 + R() * 200, .04); return true;
      }
      break;
    case ACID:
      if (u === GLASS) { if (R() < .02) discover('jar'); break; }
      if (u === IRON && R() < .035) { put(j, HYDRO, 40); ev.bubble++; discover('hydro'); if (R() < .3) { put(i, AIR, 20); return true; } }
      else if ((u === STONE || u === WOOD || u === PLANT || u === FLOWER || u === RUST || u === ASH || u === SOIL) && R() < .05) {
        put(j, R() < .3 ? SMOKE : AIR, 30); if (type[j] === SMOKE) life[j] = 40; ev.bubble++; if (u === STONE) discover('corrode'); if (R() < .4) { put(i, AIR, 20); return true; }
      } else if (u === WATER && R() < .002) { put(i, WATER, T); return true; }
      break;
    case FIRE:
      if (isWet(u)) { put(i, STEAM, 110); return true; }
      if (u === OIL || u === WOOD || u === PLANT || u === FLOWER || u === TIP || u === STEMTIP) temp[j] += 60; else if (u === POWDER || u === HYDRO) temp[j] += 400;
      break;
    case STEMTIP: grow(i, x, y); return true;
    case TIP: if (R() < .1) { const a = i - (R() < .6 ? W : 0) + (R() * 3 | 0) - 1; if (a >= 0 && type[a] === AIR && life[i] > 0) { const l = life[i], s = shade[i]; put(i, PLANT, 20); shade[i] = s; put(a, TIP, 20); life[a] = l - 1; shade[a] = s; } else put(i, PLANT, 20); } return true;
  }
  return false;
}
function grow(i, x, y) { // 줄기 끝: 위로 오르며 잎을 내고, 다 자라면 꽃을 피운다
  if (R() > .13) return;
  const left = life[i], s = shade[i], sway = Math.sin(left * .23 + s) * .6, dx = R() < Math.abs(sway) * .55 ? Math.sign(sway) : 0;
  const up = i - W + dx;
  if (left > 1 && y > 3 && x + dx > 1 && x + dx < W - 2 && (kind[type[up]] === KIND_GAS || type[up] === WATER)) {
    put(i, PLANT, 20); shade[i] = 40 + (s & 31);
    if (left % 5 === 0) for (const d of left % 10 ? [-1] : [1]) for (let k = 1; k < 2 + (left & 3); k++) { const j = i + d * k - (k > 1 ? W : 0); if (kind[type[j]] === KIND_GAS) { put(j, PLANT, 20); shade[j] = 150 + R() * 100; } }
    put(up, STEMTIP, 20); life[up] = left - 1; shade[up] = s;
  } else {
    put(i, FLOWER, 20); shade[i] = 255;
    if (left <= 1) {
      for (let dy = -2; dy <= 2; dy++) for (let d = -2; d <= 2; d++) { const m = Math.abs(d) + Math.abs(dy); if (!m || m > 2 || (m === 2 && (d === 0 || dy === 0) && s & 1)) continue; const j = i + d + dy * W; if (j >= 0 && kind[type[j]] === KIND_GAS) { put(j, FLOWER, 20); shade[j] = (s & 192) | (R() * 32); } }
      discover('bloom'); progress('bloom', 1); note([523, 587, 659, 784, 880][R() * 5 | 0], .07);
    }
  }
}

const propped = (i) => { let n = 0; for (const d of [-1, 1, -W, W, -W - 1, -W + 1, W - 1, W + 1]) if (kind[type[i + d]] === KIND_STATIC) n++; return n; };
function move(i, x, y, t) {
  const k = kind[t];
  if (k === KIND_STATIC) { // 받침이 없는 조각은 떨어지고, 얼음은 물에 뜬다
    if ((t === STONE || t === ICE || t === GLASS) && y > 0 && y < H - 1 && x > 0 && x < W - 1 && (kind[type[i + W]] === KIND_GAS || kind[type[i + W]] === KIND_LIQUID || t === ICE) && propped(i) < 3) {
      if (y < H - 1) { const u = type[i + W]; if (kind[u] === KIND_GAS || (kind[u] === KIND_LIQUID && t !== ICE && dens[u] < 25 && R() < .5)) { swap(i, i + W); return; } if (t !== ICE && R() < .3 && x > 0 && x < W - 1) { const d = R() < .5 ? -1 : 1; if (kind[type[i + W + d]] === KIND_GAS || kind[type[i + W + d]] === KIND_LIQUID) { swap(i, i + W + d); return; } } }
      if (t === ICE && y > 0 && isWet(type[i - W]) && R() < .4) swap(i, i - W);
    }
    return;
  }
  if (k === KIND_GAS) {
    if (t === FIRE ? R() < .35 : R() < .3) return;
    const d = (R() * 3 | 0) - 1, nx = x + d;
    if (y > 0) {
      const a = i - W, ua = type[a];
      if (ua === AIR || (kind[ua] === KIND_LIQUID && ua !== LAVA && R() < .6) || (kind[ua] === KIND_GAS && dens[ua] > dens[t] && R() < .4)) { swap(i, a); if (nx >= 0 && nx < W && type[a + d] === AIR && stamp[a + d] !== tick) swap(a, a + d); return; }
      if (nx >= 0 && nx < W && type[a + d] === AIR) { swap(i, a + d); return; }
    }
    if (nx >= 0 && nx < W && (type[i + d] === AIR || (kind[type[i + d]] === KIND_LIQUID && type[i + d] !== LAVA && R() < .05))) swap(i, i + d);
    return;
  }
  if (t === LAVA && R() < .55 || t === MELT && R() < .7) return;
  if (y + 1 < H) {
    const b = i + W, u = type[b];
    if (kind[u] === KIND_GAS) { // 떨어질수록 빨라진다
      const v = Math.min(vel[i] + 3, t === ASH ? 14 : 48); vel[i] = v; let at = i, n = 1 + (v >> 4);
      while (n-- && at + W < W * H && kind[type[at + W]] === KIND_GAS) { swap(at, at + W); at += W; }
      return;
    }
    if (vel[i] > 20) { ev.grain++; if (k === KIND_LIQUID && vel[i] > 40 && R() < .12 && y > 1 && parts.length < 900 && t !== LAVA && type[i - W] === AIR) { parts.push({ x, y: y - 1, vx: (R() - .5) * 34, vy: -14 - R() * 26, t, s: shade[i], T: temp[i] }); put(i, AIR, 20); return; } }
    vel[i] = 0;
    const sink = (j) => { const q = type[j]; return kind[q] === KIND_GAS || (kind[q] === KIND_LIQUID && dens[q] < dens[t] && R() < (k === KIND_POWDER ? .45 : .28)); };
    if (sink(b)) { swap(i, b); return; }
    const d = R() < .5 ? -1 : 1;
    if (!(t === SOIL && R() < .8)) for (const s of [d, -d]) { const a = x + s; if (a >= 0 && a < W && kind[type[i + s]] !== KIND_STATIC && sink(b + s)) { swap(i, b + s); return; } }
  }
  if (k === KIND_LIQUID) {
    let dir = life[i] & 1 ? 1 : -1, at = i, ax = x;
    const reach = t === LAVA || t === MELT ? 1 : 5;
    for (let n = 0; n < reach; n++) {
      const a = ax + dir;
      if (a < 0 || a >= W || kind[type[at + dir]] !== KIND_GAS) { if (n === 0) life[i] ^= 1; break; }
      swap(at, at + dir); at += dir; ax = a;
      if (y + 1 < H && kind[type[at + W]] === KIND_GAS) break;
    }
    if (at === i && y > 0) { const q = type[i - W]; if (kind[q] === KIND_LIQUID && dens[q] > dens[t] && R() < .2) swap(i, i - W); }
  } else if (k === KIND_POWDER && y > 0 && t !== RUST) { const q = type[i - W]; if (kind[q] === KIND_LIQUID && dens[q] > dens[t] && R() < .25) swap(i, i - W); }
}

function step() {
  tick = (tick + 1) & 255 || 1;
  heatStep(); for (let k = 0; k < 3 && active.length; k++) conductStep();
  for (let y = H - 1; y >= 0; y--) {
    const ltr = R() < .5;
    for (let n = 0; n < W; n++) {
      const x = ltr ? n : W - 1 - n, i = y * W + x, t = type[i];
      if (t === AIR || stamp[i] === tick) continue;
      if (react(i, x, y, t)) continue;
      if (type[i] === t) move(i, x, y, t);
    }
  }
  for (let k = parts.length - 1; k >= 0; k--) { // 공중으로 튄 알갱이
    const p = parts[k], n = Math.ceil(Math.max(Math.abs(p.vx), Math.abs(p.vy)) / 60) || 1; p.vy += 150 / 60;
    let dead = false;
    for (let s = 0; s < n && !dead; s++) {
      const ox = p.x, oy = p.y; p.x += p.vx / 60 / n; p.y += p.vy / 60 / n;
      if (p.x < 0 || p.x >= W) { p.vx *= -.4; p.x = clamp(p.x, 0, W - .01); }
      if (p.y < 0) { p.y = 0; p.vy = Math.abs(p.vy) * .3; }
      const i = (Math.min(H - 1, p.y) | 0) * W + (p.x | 0);
      if (p.y >= H - 1 || (kind[type[i]] !== KIND_GAS && p.vy > -5)) {
        let j = (clamp(oy, 0, H - 1) | 0) * W + (ox | 0);
        for (let u = 0; u < 30 && j >= W && kind[type[j]] !== KIND_GAS; u++) j -= W;
        if (kind[type[j]] === KIND_GAS) { put(j, p.t, p.T); shade[j] = p.s; }
        dead = true;
      }
    }
    if (dead) { parts[k] = parts[parts.length - 1]; parts.pop(); }
  }
  steamP.n *= .975; steamP.wait = Math.max(0, steamP.wait - 1 / 60); if (steamP.n > POP && !steamP.wait && !quiet && touched) steamBurst();
  if (rain > 0) { rain -= 1 / 60; for (let k = 0; k < Math.max(1, W / 90); k++) { const x = 1 + R() * (W - 2) | 0; if (type[W + x] === AIR) { put(W + x, WATER, 18); vel[W + x] = 34; ev.rain++; } } }
  if (show.t >= 0 && show.t < 3.2) for (let n = 0; n < 15 && parts.length < 2500; n++) parts.push({ x: vent.x + (R() - .5) * 9, y: vent.y, vx: (R() - .5) * 150 * (.3 + R()), vy: -70 - R() * 150, t: R() < .9 ? LAVA : FIRE, s: R() * 256, T: 1250 });
  else if (erupt > 0) { erupt -= 1 / 60; if (R() < .8) for (let n = 0; n < 3; n++) parts.push({ x: vent.x + (R() - .5) * 6, y: vent.y, vx: (R() - .5) * 52, vy: -58 - R() * 52, t: LAVA, s: R() * 256, T: 1200 }); }
}

/* ================= 장면 ================= */
let erupt = 0, vent = { x: 0, y: 0 };
const box = (x0, y0, x1, y1, t, p = 1) => { for (let y = Math.max(0, y0 | 0); y < Math.min(H, y1 | 0); y++) for (let x = Math.max(0, x0 | 0); x < Math.min(W, x1 | 0); x++) if (p === 1 || R() < p) put(y * W + x, t); };
const wob = (x, s) => Math.sin(x * .061 + s) * 3 + Math.sin(x * .17 + s * 2.1) * 1.6 + Math.sin(x * .41 + s) * .8;
function wipe() { type.fill(0); temp.fill(20); life.fill(0); charge.fill(0); active = []; parts = []; bolts = []; erupt = 0; }
const SCENES = {
  island() {
    const cx = W * .56, sea = H * .7, peak = H * .34;
    for (let x = 0; x < W; x++) {
      const d = Math.abs(x - cx), bed = H - 9 - wob(x, 1) - (x > W * .8 ? (x - W * .8) * .25 : 0);
      const cone = peak + Math.pow(d / (W * .3), .82) * (H * .62) + wob(x, 4);
      for (let y = 0; y < H; y++) {
        const i = y * W + x;
        if (y > cone && d > 5 + (y - peak) * .015) put(i, y < cone + 5 + wob(x, 7) && y < sea + 2 && d > W * .08 ? SOIL : STONE);
        else if (y > cone && d <= 5 + (y - peak) * .015) put(i, y > peak + 7 ? LAVA : AIR);
        else if (y > bed) put(i, SAND);
        else if (y > sea) put(i, WATER);
        if (type[i] === SOIL) life[i] = 200;
      }
    }
    for (let k = 0; k < 9; k++) { const x = (cx + (k % 2 ? 1 : -1) * W * (.1 + .1 * R())) | 0; for (let y = 1; y < H; y++) if (type[y * W + x] === SOIL) { put((y - 1) * W + x, SEED); break; } }
    box(W * .04, H * .62, W * .06, H - 8, WOOD); box(W * .13, H * .62, W * .145, H - 8, WOOD); box(W * .01, H * .6, W * .19, H * .62, WOOD);
    vent = { x: cx, y: peak + 5 }; erupt = 9;
  },
  garden() {
    for (let x = 0; x < W; x++) { const top = H * .78 + wob(x, 2) + Math.sin(x / W * 5) * H * .05; for (let y = top | 0; y < H; y++) { const i = y * W + x; put(i, y > H - 8 ? STONE : SOIL); if (type[i] === SOIL) life[i] = y < top + 22 ? 200 : 60; } }
    for (let k = 0; k < W / 9; k++) put((H * .35 | 0) * W + (4 + R() * (W - 8) | 0), SEED);
    box(W * .32, H * .84, W * .56, H * .9, AIR); box(W * .32, H * .8, W * .56, H * .9, WATER);
    box(W * .3, H * .8, W * .32, H * .93, STONE); box(W * .56, H * .8, W * .58, H * .93, STONE); box(W * .3, H * .9, W * .58, H * .93, STONE);
    box(0, H * .2, W * .2, H * .22, STONE); box(W * .185, H * .14, W * .2, H * .2, STONE); box(2, H * .1, W * .18, H * .2, WATER);
  },
  powder() {
    box(0, H - 7, W, H, STONE);
    for (const [a, b, top] of [[.56, .74, .56], [.78, .95, .7]]) {
      box(W * a, H * top, W * b, H - 7, WOOD); box(W * a + 3, H * top + 3, W * b - 3, H - 9, AIR); box(W * a + 3, H * (top + .14), W * b - 3, H - 9, POWDER);
    }
    box(W * .08, H * .42, W * .1, H - 7, WOOD); box(W * .08, H * .4, W * .665, H * .4 + 2, IRON); box(W * .65, H * .4, W * .665, H * .76, IRON);
    box(W * .03, H * .34, W * .05, H * .4, IRON); box(W * .03, H * .4, W * .1, H * .4 + 2, IRON);
    box(W * .25, H * .8, W * .27, H - 7, GLASS); box(W * .45, H * .8, W * .47, H - 7, GLASS); box(W * .27, H * .86, W * .45, H - 7, OIL);
  },
  lab() {
    box(0, H - 6, W, H, STONE);
    const jar = (a, b, top, bot, t, lv) => { const x0 = W * a, x1 = W * b, y0 = H * top, y1 = H * bot; box(x0, y0, x0 + 3, y1, GLASS); box(x1 - 3, y0, x1, y1, GLASS); box(x0, y1 - 3, x1, y1, GLASS); box(x0 + 3, lerp(y1, y0, lv), x1 - 3, y1 - 3, t); };
    box(W * .04, H * .5, W * .96, H * .5 + 3, WOOD); for (const a of [.05, .5, .94]) box(W * a, H * .5, W * a + 3, H - 6, WOOD);
    jar(.08, .3, .24, .5, ACID, .7); jar(.38, .62, .26, .5, BRINE, .65); jar(.7, .92, .3, .5, OIL, .6);
    box(W * .14, H * .28, W * .16, H * .47, IRON); box(W * .1, H * .82, W * .2, H - 6, SALT, .9); box(W * .24, H * .74, W * .32, H - 6, SAND); box(W * .33, H * .84, W * .4, H - 6, ASH);
    box(W * .6, H * .8, W * .72, H - 6, ICE); box(W * .76, H * .7, W * .9, H - 6, IRON);
  }
};

/* ================= 소리 ================= */
const note = (f, g = .08, at = 0) => audio.tone({ freq: f, dur: .7, gain: g, send: .5, at: audio.now + at, type: 'triangle' });
// 폭발이 잇따르면 소리가 겹쳐 한계를 넘는다. 방금 울린 만큼 다음 소리를 줄이고, 너무 붙은 것은 건너뛴다
let boomE = 0, boomAt = -9;
function boomSound(x, k) {
  const t = audio.now, pan = x * 2 - 1; boomE *= Math.exp(-(t - boomAt) / .55); if (t - boomAt < .09 && boomAt > 0) return; boomAt = t; const v = 1.15 / (1 + boomE * 2.2); boomE += .35 + k * .65;
  audio.tone({ freq: 120 - 50 * k, slideTo: 28, dur: .35 + k * .7, gain: (.3 + k * .3) * v, pan, send: .3 }); audio.noise({ dur: .3 + k * 1.1, gain: (.22 + k * .3) * v, band: 'lowpass', freq: 2600, slideTo: 90, pan, send: .4 });
}
function popSound(x, n) { audio.noise({ dur: .12, gain: Math.min(.3, .05 + n / 600), freq: 900, slideTo: 300, pan: x * 2 - 1, send: .4 }); audio.tone({ freq: 320, slideTo: 90, dur: .12, gain: Math.min(.25, .04 + n / 700) }); }
let sndT = 0;
function ambient(dt) {
  sndT += dt; if (sndT < .07) return; sndT = 0;
  const g = (n, k, max) => Math.min(max, n * k);
  if (pour.on && (ev.pour || pour.t === AIR) && pour.t !== BOLT) { pour.n++; if (pour.n === 1 || Math.random() < .8) pourSound(JARS.find((q) => q[0] === pour.t)[1], clamp(pour.x / W * 2 - 1, -1, 1) * .7, pour.n); }
  if (ev.sizzle > 1) audio.noise({ dur: .22, gain: g(ev.sizzle, .0025, .07), band: 'highpass', freq: 4600, send: .1 });
  if (ev.crackle > 1 && Math.random() < .6) audio.noise({ dur: .018, gain: .02 + Math.random() * g(ev.crackle, .004, .08), freq: 900 + Math.random() * 2400, q: 3 });
  if (ev.bubble > 1 && Math.random() < .5) { const f = 380 + Math.random() * 500; audio.tone({ freq: f, slideTo: f * 1.7, dur: .05, gain: .02 }); }
  if (ev.rain && Math.random() < .7) audio.tone({ freq: 1300 + Math.random() * 1600, dur: .04, gain: .012, send: .4, pan: Math.random() * 2 - 1 });
  for (const k in ev) ev[k] = 0;
}

/* ================= 도감·과제 화면 ================= */
let foundT = 0, quiet = true, touched = false; // 첫 손길 전에 저절로 일어난 일은 적지 않는다
const save = () => window.WonderLab?.record({ found: [...found], quest: questAt });
function discover(id) {
  if (quiet || !touched || found.has(id)) return;
  found.add(id); save(); paintBook();
  const b = BOOK.find((q) => q[0] === id), el = $('#found');
  el.innerHTML = `도감에 적었어요<b>${b[1]}</b>`; el.classList.add('is-on'); foundT = 2.6;
  note(784, .09); note(1175, .08, .09); note(1568, .05, .18); buzz(12); fx.bump($('#b-book'), 1.14); const fr = el.getBoundingClientRect(); fx.burst(fr.left + fr.width / 2, fr.top + fr.height / 2, { kind: 'star', colors: ['#ffd76a', '#fff3cf', '#f0924a'], n: 14, power: .9 });
}
function progress(id, n, best) {
  const q = QUESTS[questAt]; if (quiet || !touched || !q || q.id !== id || questWait) return;
  questN = best ? Math.max(questN, n) : questN + n;
  $('#q-bar').style.width = `${Math.min(100, questN / q.need * 100)}%`;
  if (questN >= q.need) {
    questWait = 2.6; questAt++; questN = 0; save();
    $('#quest').classList.add('is-done'); $('#q-text').textContent = '해냈어요';
    [523, 659, 784, 1047].forEach((f, k) => note(f, .1, k * .1)); fx.cheer({ kind: id === 'bloom' ? 'petal' : id === 'rain' ? 'drop' : 'star', colors: id === 'bloom' ? ['#f6b3c4', '#fff', '#f2c14e'] : id === 'rain' ? ['#bfe6ef', '#fff', '#7fc3d8'] : ['#ffd76a', '#fff3cf', '#f0924a'], n: 60, sound: false }); if (id === 'rain') pets?.rainbow(6);
  }
}
let questWait = 0;
function paintQuest() {
  const q = QUESTS[questAt]; $('#quest').classList.remove('is-done');
  $('#q-text').textContent = q ? q.text : '과제를 모두 마쳤어요. 이제 마음대로 섞어 보세요.'; $('#q-bar').style.width = '0';
}
function paintBook() {
  $('#n-found').textContent = `${found.size}/${BOOK.length}`;
  $('#book-list').innerHTML = BOOK.map(([id, name, hint]) => found.has(id) ? `<li><b>${name}</b><span>발견함</span></li>` : `<li class="no"><b>아직 모르는 반응</b><span>${hint}</span></li>`).join('');
}
$('#quest').onclick = () => { const q = QUESTS[questAt]; if (q) window.WonderLab?.toast(q.hint, 4200); };

/* ================= 붓 ================= */
const pour = { t: SAND, n: 0, friendly: true, on: false, x: 0, y: 0, lx: 0, ly: 0, size: 1, hover: false, zapT: 0 };
const SIZES = [2, 4, 8];
function dab(cx, cy) {
  const t = pour.t, r = SIZES[pour.size] * (W < 220 ? .8 : 1), solid = kind[t] === KIND_STATIC;
  for (let y = Math.max(0, cy - r | 0); y <= Math.min(H - 1, cy + r); y++) for (let x = Math.max(0, cx - r | 0); x <= Math.min(W - 1, cx + r); x++) {
    const dx = x - cx, dy = y - cy; if (dx * dx + dy * dy > r * r) continue;
    const i = y * W + x, u = type[i];
    if (t === AIR) { if (u) put(i, AIR, 20); continue; }
    if (t === FIRE && u !== AIR) { if (u !== FIRE) temp[i] = Math.max(temp[i], 420); continue; }
    if (kind[u] !== KIND_GAS || (u === FIRE && t !== FIRE && !solid && R() < .5)) continue;
    if (solid || R() < (t === SEED ? .02 : t === POWDER || t === ASH ? .3 : .42)) { put(i, t); ev.pour++; }
  }
}
function pourStep() {
  if (!pour.on) return;
  if (pour.t === BOLT) { pour.zapT -= 1 / 60; if (pour.zapT <= 0) { pour.zapT = .13; zap(pour.x, pour.y); } pour.lx = pour.x; pour.ly = pour.y; return; }
  const d = Math.hypot(pour.x - pour.lx, pour.y - pour.ly), n = Math.max(1, Math.ceil(d / Math.max(1, SIZES[pour.size] * .8)));
  for (let k = 1; k <= n; k++) dab(lerp(pour.lx, pour.x, k / n), lerp(pour.ly, pour.y, k / n));
  pour.lx = pour.x; pour.ly = pour.y;
}

/* ================= 그리기 ================= */
const cv = $('#c'), sh = shader(cv), ctx2 = sh ? null : cv.getContext('2d');
let tank = { x: 0, y: 0, w: 1, h: 1 }, tex, texData, emit, wideA, soft, night = 0, nightTo = 0, shake = 0, paused = false, P = {};
const COL = [];
{ const c = (t, a, b) => { COL[t] = [a, b]; }; // 어두운 쪽, 밝은 쪽
  c(AIR, '000000', '000000'); c(SAND, 'c4954a', 'f0cf8b'); c(WATER, '5fa9bd', 'a5dbe2'); c(WOOD, '7a4c26', 'b5824d'); c(FIRE, 'ff7a1c', 'ffd86b'); c(POWDER, '2b2a2f', '5a565c');
  c(LAVA, 'd83a12', 'ff8a2a'); c(ICE, 'b9deec', 'eefaff'); c(ACID, '9dbf2e', 'd3e86a'); c(STONE, '77736b', 'a8a398'); c(STEAM, 'ffffff', 'ffffff'); c(SMOKE, '57504a', '7a7168');
  c(PLANT, '3f7a34', '86b84f'); c(SEED, '6e5a26', 'a98f4a'); c(OIL, 'a8741a', 'd9a838'); c(GLASS, 'bfe0d6', 'e8f8f2'); c(BOLT, 'ffffff', 'ffffff'); c(IRON, '444c54', '6d7780');
  c(EMBER, '3a1c10', '74331a'); c(ASH, 'a39b92', 'd3ccc3'); c(MELT, 'ff9c3a', 'ffcf78'); c(SALT, 'e6e1d8', 'ffffff'); c(BRINE, '5a9fa8', '9bd2cf'); c(HYDRO, 'cfe3ff', 'ffffff');
  c(SOIL, '53371f', '87603a'); c(RUST, '8a4320', 'b8693a'); c(TIP, '9ccb5a', 'c4e27e'); c(FLOWER, 'e0567a', 'f6b3c4'); c(STEMTIP, '9ccb5a', 'c4e27e'); }
const rgb = (h) => [0, 2, 4].map((k) => parseInt(h.slice(k, k + 2), 16) / 255);
const uA = COL.flatMap((c) => rgb(c[0])), uB = COL.flatMap((c) => rgb(c[1]));

const COMMON = `
uniform sampler2D uGrid; uniform vec2 uN; uniform float uTime;
vec4 cell(ivec2 p){ if(p.x<0||p.y<0||p.x>=int(uN.x)||p.y>=int(uN.y)) return vec4(0.); return texelFetch(uGrid,p,0); }
int ty(vec4 c){ return int(c.r*255.+.5); }
float hot(vec4 c){ return c.b*1500.; }
bool liq(int t){ return t==2||t==6||t==8||t==14||t==20||t==22; }
bool gas(int t){ return t==0||t==4||t==10||t==11||t==16||t==23; }
vec3 black(float T){ float k=clamp((T-480.)/820.,0.,1.); return vec3(1.,.34,.06)*k*1.1+vec3(.25,.5,.2)*k*k*k; }
`;
if (sh) {
  // 1) 빛나는 칸과 기체·덮임 정도를 절반 해상도로 뽑는다
  P.emit = sh.program(COMMON + `void main(){ ivec2 b=ivec2(gl_FragCoord.xy)*2; vec3 e=vec3(0.); float g=0.;
    for(int k=0;k<4;k++){ vec4 c=cell(b+ivec2(k&1,k>>1)); int t=ty(c); 
      if(t==6) e+=black(hot(c)); else if(t==4) e+=vec3(1.,.42,.1)*.95; else if(t==18) e+=vec3(1.,.3,.06)*.7; else if(t==20) e+=vec3(1.,.5,.15)*.8; else if(t==17||t==9||t==15) e+=black(hot(c))*.6; else if(t==8) e+=vec3(.1,.16,.0);
      if(c.a>.9&&(t==17||t==2||t==22||t==8)) e+=vec3(.5,.55,1.)*1.2;
      if(t==10) g+=.6; else if(t==11) g+=1.; }
    o=vec4(e*.25,g*.25); }`);
  P.soft = sh.program(COMMON + `void main(){ ivec2 b=ivec2(gl_FragCoord.xy)*2; float s=0.,l=0.,st=0.,sm=0.;
    for(int k=0;k<4;k++){ int t=ty(cell(b+ivec2(k&1,k>>1))); if(liq(t)) l+=1.; else if(!gas(t)&&t!=15) s+=1.; if(t==10) st+=1.; if(t==11) sm+=1.; } o=vec4(s,l,st,sm)*.25; }`);
  P.blur = sh.program(`uniform sampler2D uT; uniform vec2 uD; void main(){ vec4 s=texture(uT,uv)*.2; float w=.2; for(int k=1;k<7;k++){ float a=exp(-float(k*k)/14.)*.2; s+=(texture(uT,uv+uD*float(k))+texture(uT,uv-uD*float(k)))*a; w+=2.*a; } o=s/w; }`);
  P.main = sh.program(COMMON + `
  uniform sampler2D uEmit,uWide,uSoft; uniform vec4 uTank; uniform vec2 uRes; uniform vec3 uA[${N}],uB[${N}]; uniform float uNight,uDpr,uTable; uniform vec3 uPtr; uniform vec4 uBlast[4]; uniform vec2 uShake;
  float h1(vec2 p){ p=fract(p*vec2(.1031,.1030)); p+=dot(p,p.yx+33.33); return fract((p.x+p.y)*p.x); }
  float ns(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y); }
  float fb(vec2 p){ return ns(p)*.5+ns(p*2.03+7.)*.28+ns(p*4.1+3.)*.15+ns(p*8.3)*.07; }
  float sun(vec2 p){ // 창으로 든 햇빛 조각과 흔들리는 잎 그림자
    vec2 q=(p-vec2(uRes.x*.5,uRes.y*.42))/max(uRes.y,uRes.x*.62); q=vec2(q.x*.95+q.y*.42,q.y-q.x*.16); 
    vec2 g=q*vec2(3.1,2.6)+vec2(1.5,1.); vec2 f=abs(fract(g)-.5); float pane=smoothstep(.49,.41,max(f.x,f.y)); pane*=step(0.,g.x)*step(g.x,3.)*step(0.,g.y)*step(g.y,2.);
    vec2 w=q*7.+vec2(sin(uTime*.5+q.y*4.)*.18,cos(uTime*.4)*.1); float leaf=smoothstep(.5,.62,fb(w*vec2(1.,1.7)+4.)*smoothstep(-.9,.5,q.x+q.y*.4)+.17); return pane*(1.-leaf*.75); }
  vec3 room(vec2 p){
    float s=sun(p); vec3 wall=mix(vec3(.80,.725,.59),vec3(.69,.60,.47),clamp(p.y/uRes.y,0.,1.)); wall*=.96+.06*ns(p*.9)+.03*ns(p*.05);
    vec3 c=wall+vec3(.21,.18,.11)*s; float ty=uTable;
    if(p.y>ty){ float d=(p.y-ty)/max(1.,uRes.y-ty); vec2 q=vec2((p.x-uRes.x*.5)/(1.+d*.6),d*90.); float gr=fb(vec2(q.x*.012,q.y*.16+sin(q.x*.006)*2.)); float ln=ns(vec2(q.x*.02,q.y*1.5));
      c=mix(vec3(.42,.255,.13),vec3(.63,.415,.225),gr)*(.86+.2*ln); c+=vec3(.2,.14,.07)*sun(vec2(p.x+d*60.,ty*.72+d*70.)); c*=smoothstep(-.02,.05,d)*.35+.65; }
    vec2 tc=vec2(uTank.x+uTank.z*.5,uTank.y+uTank.w); vec2 dd=(p-tc-vec2(26.,10.))/vec2(uTank.z*.54,max(24.,(uRes.y-uTable)*.55)); c*=1.-.45*exp(-dot(dd,dd)*2.2)*step(ty-2.,p.y);
    vec3 n=c*vec3(.13,.16,.27)+vec3(.012,.014,.03); return mix(c,n,uNight); }
  void main(){
    vec2 p=vec2(uv.x,1.-uv.y)*uRes+uShake; vec2 tp=p-uTank.xy; vec2 c=tp/uTank.zw*uN; vec2 su=tp/uTank.zw; float px=uTank.z/uN.x;
    vec2 e2=max(-tp,tp-uTank.zw); float ed=max(e2.x,e2.y); float gw=7.;
    vec3 glowN=texture(uEmit,clamp(su,0.,1.)).rgb, glowW=texture(uWide,clamp(su,0.,1.)).rgb;
    vec3 col; float amb=mix(1.,.2,uNight);
    if(ed>0.){ col=room(p); float fall=exp(-ed/70.); col+=glowW*fall*mix(.35,.8,uNight)*(p.y>uTable?1.3:1.);
      if(ed<gw && tp.y>-3.){ float k=ed/gw; vec3 gl=mix(col*vec3(.86,.96,.92)+.04,vec3(.93,.99,.96)*mix(1.,.3,uNight),.22+.55*smoothstep(.65,1.,k)+.25*smoothstep(.25,0.,k)); col=gl+glowN*.5; }
    } else {
      ivec2 ic=ivec2(floor(c)); vec4 cc=cell(ic); int t=ty(cc);
      vec4 sf=texture(uSoft,su); vec2 dt=1.5/uN; float gx=texture(uSoft,su+vec2(dt.x,0.)).r-texture(uSoft,su-vec2(dt.x,0.)).r, gy=texture(uSoft,su+vec2(0.,dt.y)).r-texture(uSoft,su-vec2(0.,dt.y)).r;
      float lw=0.,aw=0.,up=0.; vec3 lc=vec3(0.); float lt=0.,lava=0.,lh=0.;
      for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ ivec2 q=ic+ivec2(x,y); vec4 v=cell(q); int u=ty(v); vec2 d=c-(vec2(q)+.5); float w=exp(-dot(d,d)*1.5); if(liq(u)){ lw+=w; lc+=mix(uA[u],uB[u],v.g)*w; if(u==6||u==20){ lava+=w; lh+=hot(v)*w; } } else if(gas(u)) aw+=w; }
      float lq=lw/(lw+aw+1e-4); lc/=max(lw,1e-4); lava/=max(lw,1e-4); lh/=max(lw*lava,1e-4);
      bool isL=liq(t)||(gas(t)&&lq>.5&&lw>.3); if(liq(t)&&lq<.42) isL=false;
      vec2 rf=vec2(0.); if(isL&&lava<.5) rf=vec2(sin(c.y*.35+uTime*1.7)+gx*20.,0.)*3.;
      vec3 bg=room(p*vec2(.94,.94)+uRes*.03+rf); bg=mix(bg,mix(vec3(.93,.93,.84),vec3(.05,.07,.12),uNight),.24)*vec3(.97,1.,.97); bg*=.9+.1*smoothstep(0.,.12,su.x)*smoothstep(1.,.88,su.x);
      vec3 gcol=mix(vec3(.93,.95,.95),vec3(.24,.27,.34),uNight);
      col=bg; 
      if(isL){
        if(lava>.5){ float f=fb(c*.22+vec2(uTime*.12,-uTime*.2)); float T=lh-280.*smoothstep(.35,.75,f); col=mix(vec3(.17,.06,.04),vec3(.93,.2,.03),smoothstep(620.,900.,T)); col=mix(col,vec3(1.,.62,.16),smoothstep(860.,1150.,T)); col=mix(col,vec3(1.,.9,.5),smoothstep(1130.,1290.,T)*.6); }
        else { float dep=sf.g; vec3 tint=lc; float ca=pow(abs(sin(c.x*.13+sin(c.y*.09+uTime*.6)*2.+uTime*.3)*sin(c.y*.16-c.x*.05+uTime*.5)),6.);
          col=mix(bg*mix(vec3(1.),tint,.75),tint*mix(1.,.24,uNight),.34+.2*dep)+vec3(.9,1.,.85)*ca*.17*amb*dep; if(cc.a>.9&&liq(t)) col+=vec3(.6,.65,1.)*.8;
          float se=smoothstep(.75,.5,lq); vec4 ab=cell(ic+ivec2(0,-1)); if(gas(ty(ab))) col+=vec3(1.)*(.3*smoothstep(1.,.1,fract(c.y))+.1)*amb; col+=se*.06; } }
      else if(!gas(t)&&!liq(t)){
        float g=cc.g; vec3 base=mix(uA[t],uB[t],g); vec2 fr=fract(c);
        if(t==3){ float r=ns(vec2(float(ic.x)*.9,float(ic.y)*.12))*.7+.3*ns(vec2(c.x*2.,c.y*.3)); base=mix(uA[3],uB[3],r)*(g<.002?.35:1.); }
        else if(t==9){ base=mix(uA[9],uB[9],fb(vec2(ic)*.16)*.75+g*.25); }
        else if(t==17){ base=mix(uA[17],uB[17],.35+.5*fr.y*0.+.4*smoothstep(.3,.9,ns(vec2(float(ic.x)*.05,float(ic.y)*.6)))+g*.12); }
        else if(t==24){ base*=mix(1.,.52,clamp(cc.a*1.1,0.,1.)); }
        else if(t==27){ int k=int(g*4.); base=g>.99?vec3(.98,.82,.25):k==0?vec3(.93,.42,.5):k==1?vec3(.98,.75,.32):k==2?vec3(.68,.55,.9):vec3(.97,.95,.9); base*=.9+.4*fract(g*4.)*.5; }
        vec2 n=vec2(gx,gy); float li=.80+clamp(dot(n,vec2(.75,1.)),-1.,1.)*.55+sun(p)*.17; li*=1.-.2*smoothstep(.75,1.,sf.r);
        li*=1.+(.5-fr.y)*.13+(.5-fr.x)*.07;
        col=base*li*vec3(1.05,1.,.93); col=mix(col,col*vec3(.15,.19,.32),uNight);
        if(t==15){ float ed2=0.; for(int k=0;k<4;k++){ ivec2 q=ic+ivec2(k==0?1:k==1?-1:0,k==2?1:k==3?-1:0); if(ty(cell(q))!=15) ed2=1.; } col=mix(bg*vec3(.86,.98,.93),vec3(.95,1.,.97)*amb,.16+.38*ed2); }
        if(t==7){ float f=fb(vec2(ic)*.3+c*.05); col=mix(bg*vec3(.85,.96,1.),mix(uA[7],uB[7],f)*amb,.62)+smoothstep(.62,.7,f)*.16*amb; }
        if(t==21) col+=step(.86,h1(vec2(ic)+floor(uTime*2.)))*.2*amb;
        if(t==18){ float fl=ns(vec2(ic)*.5+uTime*2.5); col=mix(vec3(.2,.08,.05),vec3(1.,.42,.1),fl*fl*1.4); }
        else if(t!=15||hot(cc)>700.) col+=black(hot(cc))*(t==17?1.1:.55);
        if(cc.a>.9&&t==17) col+=vec3(.55,.6,1.);
      }
      // 불과 기체
      float fw=0.; for(int y=-1;y<=2;y++)for(int x=-1;x<=1;x++){ ivec2 q=ic+ivec2(x,y); vec4 v=cell(q); if(ty(v)==4){ vec2 d=(c-vec2(q)-.5)*vec2(1.,.62); fw+=exp(-dot(d,d)*1.1)*(.5+v.a*3.); } }
      if(fw>.02&&(gas(t)||fw>1.2)){ float k=clamp(fw*.72,0.,1.); vec3 fc=mix(vec3(.93,.22,.03),vec3(1.,.72,.18),smoothstep(.25,.8,k)); fc=mix(fc,vec3(1.,.96,.72),smoothstep(.8,1.,k)); col=mix(col,fc,smoothstep(.1,.5,k)*.93); }
      if(gas(t)||isL){ float cl=fb(c*.09+vec2(uTime*.15,uTime*.5)); float st=smoothstep(.0,.3,sf.b)*(.55+.75*cl); col=mix(col,gcol*(.82+.36*cl)*vec3(.98,1.,1.03)+glowN*.6,clamp(st*.95,0.,.9)); float sm=smoothstep(.0,.35,sf.a)*(.6+.6*cl); col=mix(col,mix(vec3(.3,.27,.25),vec3(.07),uNight)+glowN*.4,clamp(sm*.8,0.,.85)); 
        if(t==23){ vec2 f=fract(c)-.5; float r=length(f); col+=smoothstep(.16,.0,abs(r-.32))*.3*amb; } }
      col+=glowN*mix(.38,.75,uNight)+glowW*mix(.5,1.15,uNight);
      for(int k=0;k<4;k++){ if(uBlast[k].z>0.){ float a=uBlast[k].w; float d=length(c-uBlast[k].xy)/uBlast[k].z; float ring=exp(-pow((d-(.4+a*2.6))*5.,2.))*(1.-a); col+=vec3(1.,.9,.7)*ring*.3+vec3(1.,.72,.35)*exp(-d*1.4)*pow(1.-a,3.)*1.1; } }
      // 앞 유리의 반사와 가장자리
      float ref=smoothstep(.0,.02,fract(su.x*.9-su.y*.33+.1)-.12)*smoothstep(.0,.03,.24-fract(su.x*.9-su.y*.33+.1)); col+=ref*.045*mix(1.,.3,uNight)*(1.-su.y); 
      float ie=min(min(tp.x,uTank.z-tp.x),uTank.w-tp.y); col=mix(col,col*.8+vec3(.1,.13,.12)*amb,smoothstep(6.,0.,ie)*.6); col+=smoothstep(1.6,0.,abs(ie-3.))*.09*amb;
      if(uPtr.z>0.){ float r=abs(length(c-uPtr.xy)-uPtr.z)*px; col=mix(col,vec3(1.),smoothstep(1.4,.4,r)*.75); col=mix(col,vec3(.2,.1,0.),smoothstep(1.2,.2,abs(r-1.6))*.3); }
    }
    vec2 vg=uv-.5; col*=1.-dot(vg,vg)*.32; col+=(h1(gl_FragCoord.xy)-.5)/255.*2.;
    o=vec4(col/(1.+max(vec3(0.),col-.92)*.6),1.); }`);
}

function layout(w, h) {
  const land = w >= 600 && w <= 1000 && h <= 500, phone = w <= 720 || land, top = land ? 52 : phone ? 78 : 74, tall = phone && !land;
  const shelfTop = $('.shelf').getBoundingClientRect().top, brushTop = phone ? $('#jars .jar').getBoundingClientRect().top : $('#jars').getBoundingClientRect().top;
  const bottom = Math.min(shelfTop, brushTop) - (phone ? 12 : 30), qH = tall ? 0 : phone ? 44 : 50;
  tank = { x: tall ? 9 : phone ? 12 : Math.max(36, w * .05), y: top + qH, w: 0, h: 0 }; tank.w = w - tank.x * 2; tank.h = Math.max(120, bottom - tank.y + (tall ? 4 : 0));
  if (!phone && tank.w > tank.h * 2.05) { tank.w = tank.h * 2.05; tank.x = (w - tank.w) / 2; }
  if (land) { tank.w = w - 238; tank.h = Math.max(120, h - tank.y - 74); }
  const cellPx = Math.sqrt(tank.w * tank.h / (phone ? 36000 : 60000));
  const nw = Math.max(80, Math.round(tank.w / cellPx / 2) * 2), nh = Math.max(60, Math.round(tank.h / cellPx / 2) * 2);
  const mid = land ? tank.x + tank.w / 2 : w / 2; $('#quest').style.cssText = `left:${mid}px;top:${tall ? tank.y + tank.h - 45 : tank.y - qH + 1}px`; $('#found').style.cssText = `left:${mid}px;top:${tank.y + tank.h - (tall ? 112 : 82)}px`; $('#life').style.cssText = `left:${tank.x}px;top:${tank.y}px;width:${tank.w}px;height:${tank.h}px`;
  if (nw !== W || nh !== H) {
    allocate(nw, nh);
    if (sh) {
      const g = sh.gl; tex = sh.texture(W, H, { filter: g.NEAREST }); texData = new Uint8Array(W * H * 4);
      const hw = W >> 1, hh = H >> 1; emit = sh.pingpong(hw, hh); wideA = sh.pingpong(hw >> 1, hh >> 1); soft = sh.pingpong(hw, hh);
    }
  }
}
$('#jars').innerHTML = JARS.map(([t, name, c]) => `<button class="jar" type="button" data-el="${t}" style="--c:${c}" aria-pressed="false"><i></i><span>${name}</span></button>`).join('');
const view = fitCanvas(cv, { ctx: ctx2, maxDpr: 2, onResize: layout });

function upload() {
  for (let i = 0, j = 0, n = W * H; i < n; i++, j += 4) {
    const t = type[i], T = temp[i]; texData[j] = t; texData[j + 1] = shade[i]; texData[j + 2] = T <= 0 ? 0 : T >= 1500 ? 255 : T * .17;
    texData[j + 3] = charge[i] > 6 ? 255 : t === SOIL ? Math.min(220, life[i]) : t === FIRE ? life[i] : 0;
  }
  for (const p of parts) { const j = ((clamp(p.y, 0, H - 1) | 0) * W + (p.x | 0)) * 4; texData[j] = p.t; texData[j + 1] = p.s; texData[j + 2] = Math.min(255, p.T * .17); texData[j + 3] = p.t === FIRE ? 20 : 0; if (show.t >= 0 && p.t === LAVA && p.x < W - 2 && p.y < H - 2 && p.y > 0) for (const o of [4, W * 4, W * 4 + 4]) if (texData[j + o] === AIR) { texData[j + o] = LAVA; texData[j + o + 1] = p.s; texData[j + o + 2] = 210; } }
  for (const b of bolts) for (let k = 1; k < b.pts.length; k++) { const [ax, ay] = b.pts[k - 1], [bx, by] = b.pts[k], n = Math.max(1, Math.abs(by - ay), Math.abs(bx - ax)); for (let s = 0; s <= n; s++) { const j = (Math.round(lerp(ay, by, s / n)) * W + Math.round(lerp(ax, bx, s / n))) * 4; texData[j] = IRON; texData[j + 1] = 255; texData[j + 2] = 255; texData[j + 3] = 255; } }
  const g = sh.gl; g.bindTexture(g.TEXTURE_2D, tex); g.texSubImage2D(g.TEXTURE_2D, 0, 0, 0, W, H, g.RGBA, g.UNSIGNED_BYTE, texData);
}
function render(time) {
  if (!sh) return render2d();
  upload(); const u = { uGrid: tex, uN: [W, H], uTime: time };
  sh.draw(P.emit, u, emit.write); emit.swap(); sh.draw(P.soft, u, soft.write); soft.swap();
  const hw = emit.w, hh = emit.h, bl = (b, dx, dy, src) => { sh.draw(P.blur, { uT: src || b.read, uD: [dx / hw, dy / hh] }, b.write); b.swap(); };
  bl(emit, 1, 0); bl(emit, 0, 1); bl(wideA, 3.2, 0, emit.read); bl(wideA, 0, 3.2); bl(wideA, 5, 0); bl(wideA, 0, 5); bl(soft, .7, 0); bl(soft, 0, .7);
  const bb = new Float32Array(16); blasts.slice(-4).forEach((b, k) => bb.set([b.x, b.y, b.r, clamp(b.age / .55)], k * 4));
  const s = reduced() ? 0 : shake * shake * 9;
  sh.draw(P.main, { ...u, uEmit: emit.read, uWide: wideA.read, uSoft: soft.read, uTank: [tank.x, tank.y, tank.w, tank.h], uRes: [view.w, view.h], uDpr: view.dpr, uTable: tank.y + tank.h - (view.w <= 720 ? 14 : 26), uA, uB, uNight: night, uBlast: bb,
    uPtr: [pour.x, pour.y, pour.hover ? (pour.t === BOLT ? 2 : SIZES[pour.size] * (W < 220 ? .8 : 1)) : 0], uShake: [Math.sin(time * 71) * s, Math.cos(time * 57) * s] });
}
let img2; const off = document.createElement('canvas');
function render2d() { // WebGL2가 없을 때의 단순한 그림
  if (off.width !== W || off.height !== H) { off.width = W; off.height = H; img2 = off.getContext('2d').createImageData(W, H); }
  for (let i = 0; i < W * H; i++) { const t = type[i], k = shade[i] / 255; for (let c = 0; c < 3; c++) img2.data[i * 4 + c] = t ? 255 * lerp(uA[t * 3 + c], uB[t * 3 + c], k) : [232, 224, 200][c]; img2.data[i * 4 + 3] = 255; }
  off.getContext('2d').putImageData(img2, 0, 0); ctx2.fillStyle = '#d9c9a8'; ctx2.fillRect(0, 0, view.w, view.h); ctx2.imageSmoothingEnabled = false; ctx2.drawImage(off, tank.x, tank.y, tank.w, tank.h); ctx2.strokeStyle = '#fff'; ctx2.lineWidth = 5; ctx2.strokeRect(tank.x, tank.y, tank.w, tank.h);
}

/* ================= 조작 ================= */
function pick(t) { pour.t = t; $$('#jars .jar').forEach((b) => b.setAttribute('aria-pressed', String(+b.dataset.el === t))); }
$('#jars').onclick = (e) => { const b = e.target.closest('.jar'); if (!b) return; audio.ensure(); pick(+b.dataset.el); audio.tone({ freq: 1700 + b.dataset.el * 40, dur: .12, gain: .05, send: .3 }); };
const paintBrush = () => { $('#b-brush i').style.setProperty('--s', `${[8, 15, 27][pour.size]}px`); };
$('#b-brush').onclick = () => { pour.size = (pour.size + 1) % 3; paintBrush(); };
const toCell = (e) => { const p = pointIn(cv, e); return [(p.x - tank.x) / tank.w * W, (p.y - tank.y) / tank.h * H]; };
const inTank = (x, y) => x > -4 && y > -6 && x < W + 4 && y < H + 4;
cv.addEventListener('pointerdown', (e) => {
  audio.ensure(); closePops(); const [x, y] = toCell(e); if (!inTank(x, y)) return;
  cv.setPointerCapture(e.pointerId); Object.assign(pour, { on: true, n: 0, x, y, lx: x, ly: y, hover: true, zapT: 0, friendly: pour.t === WATER || pour.t === SEED || pour.t === SAND }); if (pour.t !== BOLT) for (const [a, b] of [[0, 0], [-1, -.6], [1, -.6]]) dab(x + a * SIZES[pour.size], y + b * SIZES[pour.size]); sndT = 1; tilt(e, true);
});
cv.addEventListener('pointermove', (e) => { const [x, y] = toCell(e); pour.x = x; pour.y = y; if (pour.on) tilt(e, true); pour.hover = pour.on || (e.pointerType === 'mouse' && inTank(x, y)); });
/** 손끝 위에서 기울어지는 병 */
const jar = $('#tilt'); function tilt(e, on) { jar.hidden = !on; if (!on) return; const p = pointIn(cv, e), d = p.x > innerWidth * .72 ? -1 : 1; jar.style.setProperty('--c', JARS.find((q) => q[0] === pour.t)[2]); jar.dataset.el = pour.t; jar.style.transform = `translate(${p.x + d * 24 - 20}px, ${p.y - 66}px) rotate(${-d * 118}deg)`; }
const lift = (e) => { pour.on = false; tilt(e, false); if (e.pointerType !== 'mouse') pour.hover = false; };
cv.addEventListener('pointerup', lift); cv.addEventListener('pointercancel', lift); cv.addEventListener('pointerleave', () => { if (!pour.on) pour.hover = false; });
const keys = new Set();
addEventListener('keydown', (e) => {
  if (e.target !== cv && e.target !== document.body || $('#book').open) return;
  if (e.key.startsWith('Arrow') || e.key === ' ') { e.preventDefault(); keys.add(e.key); if (!pour.hover) { pour.x = W / 2; pour.y = H * .2; pour.lx = pour.x; pour.ly = pour.y; pour.hover = true; } if (e.key === ' ' && !pour.on) { audio.ensure(); pour.on = true; pour.zapT = 0; } }
  else if (e.key === '[' || e.key === ']') { const k = JARS.findIndex((j) => j[0] === pour.t); pick(JARS[(k + (e.key === ']' ? 1 : JARS.length - 1)) % JARS.length][0]); }
});
for (const t of ['pointerdown', 'keydown']) addEventListener(t, () => { touched = true; }, { capture: true });
addEventListener('keyup', (e) => { keys.delete(e.key); if (e.key === ' ') pour.on = false; });

const pops = [['#b-scene', '#scenes'], ['#b-more', '#more']];
function closePops(except) { for (const [b, p] of pops) if (p !== except) { $(p).hidden = true; $(b).setAttribute('aria-expanded', 'false'); } }
for (const [b, p] of pops) $(b).onclick = () => { closePops(p); $(p).hidden = !$(p).hidden; $(b).setAttribute('aria-expanded', String(!$(p).hidden)); };
function scene(name) { wipe(); at.scene = name; show.t = -1; show.wait = 0; rain = 0; pets?.rainbow(0); quiet = true; SCENES[name](); quiet = false; }
$('#scenes').onclick = (e) => { const b = e.target.closest('[data-scene]'); if (b) { audio.ensure(); scene(b.dataset.scene); closePops(); } };
$('#b-clear').onclick = () => { wipe(); at.scene = ''; pets.clear(); audio.ensure(); audio.noise({ dur: .35, gain: .06, freq: 900, slideTo: 3000 }); };
$('#b-pause').onclick = (e) => { paused = !paused; e.currentTarget.textContent = paused ? '다시 움직이기' : '잠시 멈추기'; };
$('#b-night').onclick = (e) => { nightTo = 1 - nightTo; e.currentTarget.textContent = nightTo ? '낮으로 바꾸기' : '밤으로 바꾸기'; };
$('#b-photo').onclick = () => { const h = pour.hover; pour.hover = false; render(clock); savePNG(cv, '어항-속-연금술'); pour.hover = h; closePops(); };
audio.bindMute($('#b-mute'));
$('#b-book').onclick = () => { paintBook(); $('#book').showModal(); }; $('#book-x').onclick = () => $('#book').close();
$('#book').onclick = (e) => { if (e.target === $('#book')) $('#book').close(); };

/* ================= 시작 ================= */
let clock = 0, stepMs = 0, dark = false;
pets = dwell($('#life'), { grid: () => ({ W, H, type, temp }), wetAt: (i) => isWet(type[i]), gasAt: (i) => kind[type[i]] === KIND_GAS, pour, FLOWER });
pick(POWDER); paintBrush(); paintBook(); paintQuest(); scene('island');
const run = loop({
  hz: 60, maxFrame: .05,
  step(dt) {
    const kv = 70 * dt; if (keys.has('ArrowLeft')) pour.x -= kv; if (keys.has('ArrowRight')) pour.x += kv; if (keys.has('ArrowUp')) pour.y -= kv; if (keys.has('ArrowDown')) pour.y += kv;
    pourStep(); if (paused) return; if (stop > 0) { stop -= dt; return; } showStep(dt);
    const t0 = performance.now(); step(); stepMs = lerp(stepMs, performance.now() - t0, .05);
  },
  render(a, dt, time) {
    clock = time; night = damp(night, Math.max(nightTo, show.t >= 0 && show.t < 3.4 ? .86 : 0), 4, dt); shake = Math.max(0, shake - dt * 2.4);
    for (const l of [bolts, blasts]) for (let k = l.length - 1; k >= 0; k--) { l[k].age += dt; if (l[k].age > (l === bolts ? .1 : .55)) l.splice(k, 1); }
    if (foundT > 0 && (foundT -= dt) <= 0) $('#found').classList.remove('is-on');
    if (questWait > 0 && (questWait -= dt) <= 0) paintQuest();
    if (!paused) ambient(dt); render(time); pets.draw(time, paused ? 0 : dt, night); if ((night > .5) !== dark) document.body.classList.toggle('is-night', dark = night > .5);
  }
});
window.__lab = { pick, scene, wipe, box: (a, b, c, d, t) => box(a * W, b * H, c * W, d * H, t), zapAt: (x, y) => zap(x * W, y * H), EL: { SAND, WATER, WOOD, FIRE, POWDER, LAVA, ICE, ACID, STONE, STEAM, PLANT, SEED, OIL, GLASS, IRON, ASH, MELT, SALT, BRINE, HYDRO, SOIL, FLOWER },
  fast(n) { for (let k = 0; k < n; k++) step(); }, get count() { const c = {}; for (const [k, v] of Object.entries(this.EL)) c[k] = 0; const inv = Object.fromEntries(Object.entries(this.EL).map(([k, v]) => [v, k])); for (const t of type) if (inv[t]) c[inv[t]]++; return c; },
  get state() { return { W, H, found: [...found], questAt, questN, stepMs, parts: parts.length, tank, fish: pets.fish.length, flies: pets.flies.length, show: show.t, steam: steamP.n, bow: pets.bow }; } };
