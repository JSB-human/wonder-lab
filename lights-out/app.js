import { loop, fitCanvas, audio, reduced, haptic, $, $$, clamp, damp, rng, lerp } from '../lib/kit.js';
import { ROOMS, room, guest } from './rooms.js';
import { neighbors, solver } from './solve.js';

/* o 창문, # 창 없는 벽, . 하늘. need는 다섯 밤의 최소 횟수 */
const HOMES = [
  { name: '삼층 빌라', wall: '#8f6a5c', map: ['ooo', 'ooo', 'ooo'], need: [1, 2, 3, 4, 5] },
  { name: '계단 연립', wall: '#6f7f86', map: ['..oo', '.ooo', 'oooo', 'oooo'], need: [3, 4, 5, 6, 7] },
  { name: '쌍둥이 아파트', wall: '#8a7c8c', map: ['oo.oo', 'oo.oo', 'ooooo', 'ooooo', 'oo#oo'], need: [4, 5, 6, 8, 9] },
  { name: '백일동', wall: '#a39684', map: ['ooooo', 'ooooo', 'ooooo', 'ooooo', 'ooooo'], need: [5, 7, 8, 10, 12] },
  { name: '강변 주상복합', wall: '#657a94', map: ['..oo..', '.oooo.', 'oooooo', 'oo##oo', 'oooooo', 'oooooo'], need: [6, 8, 10, 12, 14] }
];
const RAND = { 4: '네 층', 5: '다섯 층', 6: '여섯 층' }, NIGHTS = ['첫째 밤', '둘째 밤', '셋째 밤', '넷째 밤', '다섯째 밤'];
const cv = $('#cv'), ctx = cv.getContext('2d'), boardEl = $('#board'), get = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
let wins = Math.max(Number(localStorage.getItem('wl_lo_wins') || 0), window.WonderLab?.load()?.['lights-out']?.best?.wins || 0), stars = get('wl_lo_stars', {});
let P = null, solveFn = null, near = [], cells = [], lit = [], lum = [], moves = 0, min = 0, hinted = false, hintAt = -1, done = 0, hist = [], kinds = [], hover = -1, T = 0, dark = 0, puls = [], zz = [], wall = null, B = {}, sky = [], delay = [];
let cam = 0, rain = [], owed = 0, bub = [], eyes = [], wake = [], seeds = [], people = [], woke = 0; // 다 끈 뒤의 카메라, 별똥별, 말풍선, 어둠 속 눈, 옥상 이웃

/* ---------- 판 ---------- */
function load(home, night, size) {
  const H = home >= 0 ? HOMES[home] : { name: `${RAND[size]} 아무 집`, wall: ['#8a7c6c', '#72808c', '#8b6f6a'][size - 4], map: Array(size).fill('o'.repeat(size)) };
  P = { home, night, size, H, id: `${home}-${night}` }; ({ cells, near } = neighbors(H.map)); solveFn = solver(near);
  const want = home >= 0 ? H.need[night] : 0, R = rng(home >= 0 ? 1000 + home * 97 + night * 13 : (Math.random() * 1e9) | 0), n = cells.length; let sol, got = null, gap = 99;
  for (let tries = 0; tries < 900; tries++) { const pick = [...Array(n).keys()], k = home >= 0 ? want : size + 3, g = Array(n).fill(0); for (let i = 0; i < k; i++) { const c = pick.splice(Math.floor(R() * pick.length), 1)[0]; near[c].forEach((j) => { g[j] ^= 1; }); } sol = solveFn(g).length; const d = home >= 0 ? Math.abs(sol - want) : sol >= size ? 0 : 9; if (d < gap && sol > 0) { gap = d; got = g; min = sol; } if (!gap) break; }
  if (home === 0 && night === 0) { got = Array(n).fill(0); near[4].forEach((j) => { got[j] = 1; }); min = 1; }
  P.first = got; const Q = rng(n * 7 + home * 5 + night + 3); let bag = []; kinds = cells.map(() => { if (!bag.length) bag = ROOMS.map((_, i) => i); return bag.splice(Math.floor(Q() * bag.length), 1)[0]; });
  lit = got.slice(); lum = lit.map(Number); eyes = lit.map(() => 9); wake = lit.map(() => 9); seeds = []; cam = 0; reset(); layout(); buildButtons(); hud(); if (home >= 0) localStorage.setItem('wl_lo_at', JSON.stringify([home, night]));
}
function reset() { lit = P.first.slice(); moves = 0; hinted = false; hintAt = -1; hist = []; done = 0; zz = []; puls = []; bub = []; rain = []; woke = 0; $('#card').hidden = true; document.body.classList.remove('done'); }
function press(i, back = false) {
  if (done) return; audio.ensure(); hintAt = -1; const [r, c] = cells[i], pan = clamp((c / (P.H.map[0].length - 1 || 1) - .5) * 1.1, -.6, .6);
  near[i].forEach((j) => { lit[j] ^= 1; delay[j] = j === i ? 0 : .07; if (lit[j]) wake[j] = 0; else eyes[j] = 0; }); voice(kinds[i], lit[i], pan); if (!back) say(i, SAY[kinds[i]][lit[i] ? 0 : 1]); if (back) moves--; else { moves++; hist.push(i); } puls.push({ i, t: 0 }); haptic(9);
  audio.noise({ dur: .022, gain: .28, freq: 2500, q: 2, pan }); audio.noise({ at: audio.now + .03, dur: .02, gain: .15, freq: 1500, q: 2, pan });
  const up = near[i].filter((j) => lit[j]).length, s = [0, 2, 4, 7, 9, 12, 14, 16, 19], f = 330 * 2 ** (s[P.H.map.length - 1 - r] / 12); near[i].forEach((j, k) => audio.tone({ freq: f * (lit[j] ? 1.5 : .75) * (1 + k * .002), at: audio.now + .02 + k * .028, dur: lit[j] ? .16 : .34, gain: .045, send: .3, pan, type: lit[j] ? 'triangle' : 'sine' })); void up;
  hud(); if (!lit.some(Boolean)) clear();
}
/* ---------- 집집마다 다른 소리와 한마디 ---------- */
const SAY = [['읽던 데가 어디였죠', '여기까지만 읽고요'], ['아직 안 끝났네요', '끝나기 전인데'], ['국 다시 데울까요', '다 끓었어요'], ['시험이 내일이에요', '저는 잘래요'], ['다시 춤출까요', '마지막 춤이었어요'], ['한 젓가락만 더요', '잘 먹었어요'], ['야옹', '갸르릉'], ['한 곡만 더요', '쉿, 이웃이 자요'], ['또 뛸래요', '하나도 안 졸려요'], ['빨래가 남았네요', '내일 갤게요']];
const jit = (v, k = .06) => v * (1 + (Math.random() - .5) * 2 * k);
function voice(k, on, pan) {
  const at = audio.now + .09, T2 = (o) => audio.tone({ pan, send: .25, ...o, freq: jit(o.freq, .03), at: at + (o.at || 0) }), N = (o) => audio.noise({ pan, ...o, freq: jit(o.freq), at: at + (o.at || 0) });
  if (!on) { if (k === 6) T2({ freq: 58, type: 'sawtooth', dur: .5, gain: .07, cutoff: 260 }); else { T2({ freq: 392, slideTo: 236, dur: .42, gain: .05, attack: .09, type: 'triangle', cutoff: 900 }); N({ freq: 700, dur: .4, gain: .03, q: .6 }); } return; }
  if (k === 0) { N({ freq: 3400, dur: .09, gain: .11, q: .7 }); N({ at: .1, freq: 2300, slideTo: 4200, dur: .14, gain: .08, q: .7 }); }
  else if (k === 1) [0, .07, .16, .22].forEach((d, i) => T2({ at: d, freq: [300, 340, 260, 310][i], type: 'sawtooth', dur: .06, gain: .035, cutoff: 900 }));
  else if (k === 2) { T2({ freq: 1480, dur: .16, gain: .045 }); N({ at: .06, freq: 5200, dur: .4, gain: .05, q: .5 }); }
  else if (k === 3) [0, .08, .15, .25].forEach((d) => N({ at: d, freq: 4200, dur: .05, gain: .08, q: 1.4 }));
  else if (k === 4) [0, .16, .32].forEach((d, i) => { T2({ at: d, freq: 120, slideTo: 52, dur: .11, gain: .2 }); if (i < 2) N({ at: d + .08, freq: 7600, dur: .03, gain: .07 }); });
  else if (k === 5) N({ freq: 900, slideTo: 3600, dur: .32, gain: .11, q: 2.6 });
  else if (k === 6) { T2({ freq: 560, slideTo: 830, type: 'sawtooth', dur: .1, gain: .05, cutoff: 1900, attack: .03 }); T2({ at: .12, freq: 820, slideTo: 470, type: 'sawtooth', dur: .26, gain: .05, cutoff: 1700 }); }
  else if (k === 7) { const s = [0, 4, 7, 12, 9][Math.floor(Math.random() * 5)]; [0, 4, 7].forEach((n, i) => T2({ at: i * .08, freq: 523 * 2 ** ((n + s - 5) / 12), type: 'triangle', dur: .5, gain: .06, send: .4 })); }
  else if (k === 8) { T2({ freq: 210, slideTo: 520, dur: .13, gain: .09 }); T2({ at: .2, freq: 240, slideTo: 620, dur: .13, gain: .07 }); }
  else [0, .12].forEach((d) => N({ at: d, freq: 1300, dur: .09, gain: .12, q: .6 }));
}
function say(i, text) { const [r, c] = cells[i]; bub = bub.filter((b) => b.roof); bub.push({ x: wx(c) + B.u * .5, y: wy(r) - B.u * .02, text, t: 0 }); }
/* 창이 아닌 곳: 하늘을 누르면 별이 하나 박히고, 벽을 두드리면 누가 대답한다 */
function poke(e) {
  audio.ensure(); const x = e.clientX, y = e.clientY - cam, w = view.w, pan = x / w * 1.4 - .7;
  if (x > B.x - 6 && x < B.x + B.W + 6 && y > B.y - B.u * .14) { [0, .13].forEach((d) => { audio.tone({ freq: jit(190), slideTo: 120, at: audio.now + d, dur: .06, gain: .16, pan, cutoff: 900 }); audio.noise({ at: audio.now + d, freq: 800, dur: .03, gain: .16, pan }); }); haptic(6); if (done) return; let best = 0, D = 1e9; cells.forEach(([r, c], i) => { const d = Math.hypot(wx(c) + B.u * .5 - x, wy(r) + B.h / 2 - y); if (d < D) { D = d; best = i; } }); say(best, lit[best] ? '누구세요?' : '음냐'); if (!lit[best]) eyes[best] = 0; return; }
  if (y > B.ground) { audio.noise({ freq: 1900, dur: .09, gain: .1, q: .8, pan }); return; }
  seeds.push({ x, y: e.clientY, t: 0, c: ['#fff', '#cfe0ff', '#ffe9c8'][seeds.length % 3] }); if (seeds.length > 60) seeds.shift(); const f = 1046 * 2 ** ([0, 2, 4, 7, 9, 12, 14][Math.floor(Math.random() * 7)] / 12); audio.tone({ freq: f, dur: .8, gain: .06, send: .8, pan }); audio.tone({ freq: f * 2, dur: .4, gain: .02, send: .8, pan }); if (done > 1) meteor(x + 90, e.clientY - 40);
}
function meteor(x, y) { if (rain.length > 60) return; const v = 420 + Math.random() * 520; rain.push({ x, y, v, L: 70 + Math.random() * 150, w: 1 + Math.random() * 1.8, t: 0, life: .7 + Math.random() * .8 }); }
function clear() {
  done = .001; document.body.classList.add('done'); hud(); wins++; localStorage.setItem('wl_lo_wins', wins); window.WonderLab?.record({ wins }, () => true);
  const s = moves <= min && !hinted ? 3 : moves <= min + 3 ? 2 : 1; if (P.home >= 0) { stars[P.id] = Math.max(stars[P.id] || 0, s); localStorage.setItem('wl_lo_stars', JSON.stringify(stars)); }
  setTimeout(() => { if (!done) return; [0, 4, 7, 11, 14, 19, 23].forEach((n, i) => audio.tone({ freq: 262 * 2 ** (n / 12), at: audio.now + i * .17, dur: 1.8, gain: .075, send: .7, pan: (i % 3 - 1) * .4 })); for (let i = 0; i < 16; i++) audio.tone({ freq: 2093 * 2 ** ([0, 4, 7, 11, 14][i % 5] / 12), at: audio.now + .5 + i * .11 + Math.random() * .08, dur: .6, gain: .018, send: .8, pan: Math.random() * 1.4 - .7 }); haptic([15, 60, 25]); }, 650);
  const say1 = P.id; setTimeout(() => { if (!done || P.id !== say1 || !people.length) return; const p = people[Math.floor(people.length / 2)]; bub.push({ roof: 1, x: p.x, y: p.y - B.u * .5, text: ['우와', '별이 이렇게 많았어요?', '저기 좀 봐요'][P.night % 3], t: -.2 }); }, 2100);
  setTimeout(() => { if (!done) return; const last = P.home === HOMES.length - 1 && P.night === 4, star = '<svg viewBox="0 0 24 24"><path d="m12 1.800 3.100 6.700 7.300.900-5.400 5 1.400 7.200L12 18l-6.400 3.600L7 14.400l-5.400-5 7.300-.900z"/></svg>'; $('#c-stars').innerHTML = [1, 2, 3].map((k) => (k <= s ? star.replace('<svg', '<svg class="on"') : star)).join(''); $('#c-stars').setAttribute('aria-label', `별 ${s}개`); $('#c-stars').hidden = false;
    $('#c-title').textContent = '별이 쏟아져요'; $('#c-body').textContent = s === 3 ? `${moves}번, 이보다 적게는 끌 수 없어요.` : hinted && moves <= min ? `도움을 받아 ${moves}번 만에 껐어요.` : `${moves}번 만에 껐어요. 가장 적게는 ${min}번이에요.`; $('#live').textContent = `모두 껐어요. 별 ${s}개.`;
    acts(P.home < 0 ? [['다른 집', () => load(-1, 0, P.size), 1], ['동네 지도', openSheet]] : last ? [['아무 집이나 해 보기', () => load(-1, 0, 5), 1], ['다시 풀기', again]] : [['다음 밤', nextHome, 1], ...(s < 3 ? [['다시 풀기', again]] : []), ['공유', () => window.WonderLab?.share({ title: '불 끄는 아파트', text: `불 끄는 아파트 ${P.H.name} ${NIGHTS[P.night]}, ${moves}번 만에 껐어요. 별 ${s}개.` })]]); }, reduced() ? 500 : 2900);
}
const again = () => { reset(); hud(); };
const nextHome = () => (P.night < 4 ? load(P.home, P.night + 1) : load(P.home + 1, 0));
function acts(list) { const box = $('#c-acts'); box.replaceChildren(); for (const [t, f, go] of list) { const b = document.createElement('button'); b.className = 'k-btn' + (go ? ' k-btn--go' : ''); b.textContent = t; b.onclick = f; box.append(b); } $('#card').hidden = false; box.firstChild.focus({ preventScroll: true }); }
function hint() { if (done) return; hinted = true; const s = solveFn(lit); hintAt = s[0]; audio.ensure(); audio.tone({ freq: 880, dur: .4, gain: .06, send: .4 }); $('#how').textContent = `반짝이는 창을 눌러 보세요. 여기서는 ${s.length}번이면 돼요.`; $('#live').textContent = `${cells[hintAt][0] + 1}층 줄 ${cells[hintAt][1] + 1}번째 창을 눌러 보세요.`; }
function hud() {
  $('#where').textContent = P.home >= 0 ? `${P.H.name} · ${NIGHTS[P.night]}` : P.H.name; $('#moves').textContent = moves; $('#min').textContent = min; $('#left').textContent = lit.filter(Boolean).length;
  $('#how').textContent = P.home === 0 && P.night === 0 && !moves ? '가운데 창을 눌러 보세요. 그 집과 위아래, 양옆 집의 불이 함께 바뀌어요.' : P.home === 0 && P.night < 3 ? '같은 창을 두 번 누르면 원래대로 돌아와요. 누르는 순서는 상관없어요.' : innerWidth < 980 ? `${P.home >= 0 ? `${P.H.name}, ${NIGHTS[P.night]}` : P.H.name}` : '창을 누르면 위아래와 양옆 집 불도 함께 바뀌어요. 모두 끄면 별이 보여요.';
  $('#b-undo').disabled = !hist.length || !!done; $$('button', boardEl).forEach((b, i) => { b.setAttribute('aria-label', `위에서 ${cells[i][0] + 1}층, 왼쪽에서 ${cells[i][1] + 1}번째 창, ${lit[i] ? `켜짐, ${ROOMS[kinds[i]].n}` : '꺼짐'}`); });
}

/* ---------- 배치와 그림 ---------- */
const view = fitCanvas(cv, { ctx, onResize: () => P && (layout(), buildButtons()) });
const wx = (c) => B.x + (c + .35) * B.u, wy = (r) => B.y + (r * .9 + .12) * B.u;
function layout() {
  const w = cv.clientWidth, h = cv.clientHeight, C = P.H.map[0].length, R = P.H.map.length, mob = w <= 980 || w / h <= 1.1, top = mob ? 74 : 26, bot = mob ? 128 : 58, availW = mob ? w - 16 : w - 640, availH = h - top - bot, hh = .62 + R * .9 + .62;
  const low = w >= 600 && w <= 1000 && h <= 500, u = low ? Math.min((w - 390) / (C + .7), (h - 26) / hh, 150) : Math.min(availW / (C + .7), availH / hh, 150), W = (C + .7) * u; B = { u, W, x: low ? 206 + (w - 382 - W) / 2 : mob ? (w - W) / 2 : 318 + (w - 536 - W) / 2, ground: low ? h - 18 : h - bot - (mob ? 8 : 0), C, R, mob }; B.y = B.ground - (R * .9 + .62) * u; paintWall(); paintSky(w, h); B.w = u * .84; B.h = u * .7;
  // 다 끈 뒤에는 건물을 내려 하늘을 넓히고, 이웃들이 옥상으로 나온다
  B.drop = Math.max(0, h * (low ? .5 : mob ? .53 : .56) - (B.y - u * .15)); people = [];
  const cols = [...Array(C).keys()].map((q) => ({ q, r: P.H.map.findIndex((row) => row[q] && row[q] !== '.') })).filter((o) => o.r >= 0 && o.r < 3), lastTop = P.H.map[0].lastIndexOf('o'), map0 = lastTop + (lastTop ? .35 : 0), spots = cols.flatMap(({ q, r }) => (u > 46 ? [.62, 1.12] : [.85]).map((k) => [q + k, r])).filter(([q]) => q < map0 + .12 || q > map0 + .86).slice(0, 8); // 물탱크 뒤에 가리지 않게
  spots.forEach(([q, r], i) => people.push({ x: B.x + (q + (i % 2 ? .06 : -.06)) * u, y: B.y + (r * .9 - .15) * u, k: (i * 3 + P.night + Math.max(0, P.home)) % 7, dir: i < spots.length / 2 ? 1 : -1, at: 1.15 + ((i * 5) % 8) * .13 }));
}
function buildButtons() { boardEl.style.cssText = `left:${B.x}px;top:${B.y}px;width:${B.W}px;height:${B.R * .9 * B.u}px`; const old = boardEl.children.length === cells.length; if (!old) boardEl.replaceChildren(...cells.map((_, i) => { const b = document.createElement('button'); b.type = 'button'; b.onclick = () => press(i); b.onpointerenter = (e) => { if (e.pointerType === 'mouse') hover = i; }; b.onpointerleave = () => { hover = -1; }; b.onfocus = () => { if (b.matches(':focus-visible')) hover = i; }; b.onblur = () => { hover = -1; }; return b; })); [...boardEl.children].forEach((b, i) => { const [r, c] = cells[i]; b.style.cssText = `left:${(c + .35) * B.u}px;top:${(r * .9 + .04) * B.u}px;width:${B.u}px;height:${B.u * .87}px`; }); }
const sheet = (w, h) => { const c = document.createElement('canvas'); c.width = Math.ceil(w); c.height = Math.ceil(h); return c; };
const tone = (hex, m) => { const n = parseInt(hex.slice(1), 16); return `rgb(${[n >> 16, (n >> 8) & 255, n & 255].map((v) => clamp(Math.round(v * m), 0, 255))})`; };
function paintWall() { // 외벽은 한 번만 그린다
  const d = Math.min(devicePixelRatio || 1, 2), u = B.u, M = u * .9, c = sheet((B.W + M * 2) * d, (B.ground - B.y + M * 1.6) * d), g = c.getContext('2d'), map = P.H.map, col = P.H.wall, R = rng(P.home * 9 + 5); g.scale(d, d); g.translate(M, M * 1.6); g.scale(u, u);
  const X = (q) => (q === 0 ? 0 : q === B.C ? B.C + .7 : q + .35), bot = B.R * .9 + .62, solid = (r, q) => map[r]?.[q] && map[r][q] !== '.';
  g.beginPath(); for (let r = 0; r < B.R; r++) for (let q = 0; q < B.C; q++) if (solid(r, q)) g.rect(X(q), r * .9 - .012, X(q + 1) - X(q) + .012, .93); g.rect(0, B.R * .9 - .02, B.C + .7, .66); const gr = g.createLinearGradient(0, 0, B.C + .7, bot); gr.addColorStop(0, tone(col, .62)); gr.addColorStop(1, tone(col, .36)); g.fillStyle = gr; g.fill('nonzero'); g.save(); g.clip();
  for (let i = 0; i < 260; i++) { g.fillStyle = R() < .5 ? 'rgba(10,12,36,.06)' : 'rgba(210,220,255,.035)'; g.fillRect(R() * (B.C + .7), R() * bot, .02 + R() * .3, .02 + R() * .12); }
  for (let r = 0; r <= B.R; r++) { g.fillStyle = tone(col, .84); g.fillRect(0, r * .9 - .035, B.C + 1, .05); g.fillStyle = 'rgba(6,8,26,.42)'; g.fillRect(0, r * .9 + .015, B.C + 1, .05); } g.restore();
  for (let q = 0; q < B.C; q++) { let r = 0; while (r < B.R && !solid(r, q)) r++; if (r < B.R) { const e0 = !solid(r, q - 1) ? .05 : 0, e1 = !solid(r, q + 1) ? .05 : 0; g.fillStyle = tone(col, .8); g.fillRect(X(q) - e0, r * .9 - .15, X(q + 1) - X(q) + e0 + e1, .15); g.fillStyle = tone(col, 1.02); g.fillRect(X(q) - e0, r * .9 - .15, X(q + 1) - X(q) + e0 + e1, .03); } }
  const tq = map[0].lastIndexOf('o'); g.fillStyle = '#3c4672'; g.fillRect(X(tq) + .22, -.5, .42, .36); g.fillStyle = '#53608f'; g.beginPath(); g.ellipse(X(tq) + .43, -.5, .21, .06, 0, 0, 7); g.fill(); const aq = map[0].indexOf('o'); g.strokeStyle = '#4a5480'; g.lineWidth = .025; g.beginPath(); g.moveTo(X(aq) + .3, -.15); g.lineTo(X(aq) + .3, -.72); g.moveTo(X(aq) + .14, -.62); g.lineTo(X(aq) + .46, -.62); g.moveTo(X(aq) + .19, -.52); g.lineTo(X(aq) + .41, -.52); g.stroke();
  map.forEach((row, r) => [...row].forEach((ch, q) => { if (ch !== '#') return; g.fillStyle = 'rgba(8,10,30,.28)'; for (let k = 0; k < 4; k++) g.fillRect(q + .55, r * .9 + .18 + k * .15, .6, .06); }));
  const cx = (B.C + .7) / 2, gy = B.R * .9; g.fillStyle = '#1b2146'; g.fillRect(cx - .34, gy + .1, .68, .52); g.fillStyle = '#ffd998'; g.fillRect(cx - .29, gy + .16, .27, .46); g.fillRect(cx + .02, gy + .16, .27, .46); g.fillStyle = tone(col, .95); g.fillRect(cx - .48, gy + .04, .96, .08); g.fillStyle = 'rgba(250,240,220,.72)'; g.font = '800 .27px Hahmlet, serif'; g.textAlign = 'left'; g.fillText(P.home >= 0 ? `${P.home + 1}0${P.night + 1}동` : '이웃집', .16, gy + .42);
  wall = { c, M };
}
function paintSky(w, h) { const R = rng(42); sky = Array.from({ length: Math.round(w * h / 1700) }, () => { const band = R() < .45, a = R() * w * 1.2 - w * .1, y = band ? h * .34 - (a - w * .5) * .32 + (R() + R() + R() - 1.5) * h * .2 : R() ** 1.3 * h * .82; return { x: a, y, r: .45 + R() ** 7 * 2, th: R() * .95, p: R() * 6.28, c: ['#ffffff', '#cfe0ff', '#ffe9c8'][Math.floor(R() * 3)] }; }).filter((s) => s.y > 0 && s.y < h);
  const q = Math.min(devicePixelRatio || 1, 2), c = sheet(w * q, h * q), g = c.getContext('2d'), lc = sheet(w * q, h * q), l = lc.getContext('2d'); g.scale(q, q); l.scale(q, q); const gy = B.ground, u = Math.min(90, w / 8); // 먼 동네와 땅
  for (let layer = 0; layer < 2; layer++) { let x = -20; g.fillStyle = layer ? '#141d42' : '#1d2852'; while (x < w + 20) { const bw = u * (.6 + R() * .9), bh = u * (layer ? .5 : 1) * (1 + R() * 1.6); g.fillRect(x, gy - bh, bw, bh + 4); for (let k = 0; k < 7; k++) if (R() < .4) { l.fillStyle = R() < .7 ? 'rgba(255,206,128,.55)' : 'rgba(170,200,240,.45)'; l.fillRect(x + 5 + R() * (bw - 12), gy - bh + 8 + R() * (bh - 16), 3.5, 4.5); } x += bw + 2 + R() * u * .3; } }
  const gg = g.createLinearGradient(0, gy, 0, h); gg.addColorStop(0, '#1c2648'); gg.addColorStop(1, '#0d1430'); g.fillStyle = gg; g.fillRect(0, gy, w, h - gy); g.fillStyle = 'rgba(180,190,230,.1)'; g.fillRect(0, gy, w, 3);
  for (let i = 0; i < w / 120; i++) { const x = (i + .3 + R() * .5) * 120; if (x > B.x - 26 && x < B.x + B.W + 26) continue; const s = 24 + R() * 22; g.fillStyle = '#0e1836'; g.fillRect(x - 2, gy - s, 4, s); for (let k = 0; k < 5; k++) { g.fillStyle = ['#17294a', '#1c3354', '#142444'][k % 3]; g.beginPath(); g.arc(x + (R() - .5) * s * .9, gy - s * (1 + R() * .7), s * (.42 + R() * .2), 0, 7); g.fill(); } }
  sky.front = c; sky.lamps = lc;
  // 은하수: 흐린 빛 덩이를 겹쳐 한 번만 그려 둔다
  const m = sky.way = sheet(w / 2, h / 2), y = m.getContext('2d'), D = Math.hypot(w, h) / 2; y.translate(w / 4, h * .2); y.rotate(-.86); y.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 520; i++) { const a = (R() - .5) * D * 1.5, core = Math.exp(-((a / D) ** 2) * 9), b = (R() + R() + R() - 1.5) * D * (.12 + core * .05), r = D * (.05 + R() * .08); y.globalAlpha = .026 + core * .03; y.drawImage(mist[R() < core * .5 ? 0 : R() < .35 ? 1 : 2], a - r, b - r, r * 2, r * 2); } y.globalAlpha = 1;
  y.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 110; i++) { const a = (R() - .5) * D * 1.2, b = Math.sin(a / D * 7) * D * .025 + (R() - .5) * D * .03, r = D * (.012 + R() * .03), t = y.createRadialGradient(a, b, 0, a, b, r); t.addColorStop(0, 'rgba(0,0,0,.3)'); t.addColorStop(1, 'rgba(0,0,0,0)'); y.fillStyle = t; y.fillRect(a - r, b - r, r * 2, r * 2); }
  y.globalCompositeOperation = 'lighter'; for (let i = 0; i < 500; i++) { y.fillStyle = `rgba(235,240,255,${.1 + R() * .5})`; const s = .4 + R() * .5; y.fillRect((R() - .5) * D * 1.5, (R() + R() + R() - 1.5) * D * .16, s, s); } }
function render(_, dt) {
  T += dt; const w = view.w, h = view.h, on = lit.filter(Boolean).length / lit.length, goal = done ? 1 : clamp(.42 - on * .5, .06, .42); if (done) done += dt; dark = damp(dark, done && done < .7 ? .4 : goal, done ? 1.5 : 3, dt);
  const g = ctx.createLinearGradient(0, 0, 0, B.ground), k = dark; g.addColorStop(0, `rgb(${lerp(20, 7, k)},${lerp(28, 10, k)},${lerp(66, 36, k)})`); g.addColorStop(.6, `rgb(${lerp(46, 20, k)},${lerp(52, 28, k)},${lerp(104, 72, k)})`); g.addColorStop(1, `rgb(${lerp(104, 44, k)},${lerp(84, 52, k)},${lerp(124, 104, k)})`); ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  cam = damp(cam, done > .75 ? B.drop : 0, done ? 1.9 : 7, dt); if (reduced() && done > .75) cam = B.drop;
  if (k > .5) { ctx.globalAlpha = Math.min(1, (k - .5) * 2.2); ctx.drawImage(sky.way, 0, 0, w, h); ctx.globalAlpha = 1; }
  for (const s of sky) { const v = clamp((k - s.th) * 5); if (!v) continue; const tw = .75 + .25 * Math.sin(T * 2.2 + s.p), r = s.r * (.6 + .4 * v); ctx.globalAlpha = v * tw; ctx.fillStyle = s.c; if (s.r > 1.5) { ctx.fillRect(s.x - r * 3, s.y - .4, r * 6, .8); ctx.fillRect(s.x - .4, s.y - r * 3, .8, r * 6); } ctx.beginPath(); ctx.arc(s.x, s.y, r, 0, 7); ctx.fill(); } ctx.globalAlpha = 1;
  for (const s of seeds) { s.t += dt; const f = Math.exp(-s.t * 3.2), r = 1.7 + f * 6, q = r * (2.6 + .5 * Math.sin(T * 3 + s.x)); ctx.fillStyle = s.c; ctx.globalAlpha = .55 + f * .45; ctx.fillRect(s.x - q, s.y - .6 - f, q * 2, 1.2 + f * 2); ctx.fillRect(s.x - .6 - f, s.y - q, 1.2 + f * 2, q * 2); ctx.globalAlpha = 1; ctx.beginPath(); ctx.arc(s.x, s.y, r * .7, 0, 7); ctx.fill(); }
  if (done > 1.3 && !reduced()) { owed += dt * (done < 4.6 ? 17 : 1.4); while (owed > 1) { owed--; meteor(w * (.1 + Math.random() * 1.25), -30 + Math.random() * h * .34); if (woke++ < 14 && !audio.muted) { const m = rain[rain.length - 1]; audio.tone({ freq: 1568 * 2 ** ([0, 2, 4, 7, 9, 12][woke % 6] / 12), slideTo: 1046, dur: .5, gain: .022, send: .9, pan: clamp(m.x / w * 1.6 - .8, -.8, .8) }); } } }
  for (const m of rain) { m.t += dt; m.x -= m.v * .86 * dt; m.y += m.v * .5 * dt; const a = Math.sin(Math.min(1, m.t / m.life) * Math.PI); ctx.save(); ctx.translate(m.x, m.y); ctx.rotate(-.526); ctx.globalAlpha = a; ctx.drawImage(tail, 0, -m.w * 2.5, m.L, m.w * 5); ctx.restore(); } rain = rain.filter((m) => m.t < m.life);
  ctx.save(); ctx.translate(0, cam); ctx.drawImage(sky.front, 0, 0, w, h); const lamps = done ? clamp(1.7 - done) : 1; if (lamps > 0) { ctx.globalAlpha = lamps; ctx.drawImage(sky.lamps, 0, 0, w, h); ctx.globalAlpha = 1; } if (cam > 1) { ctx.fillStyle = '#0d1430'; ctx.fillRect(0, h, w, 2); }
  if (done > 1) { let n = 0; for (const p of people) { const a = clamp((done - p.at) * 2.6), e = 1 - (1 - a) ** 3, hop = a < 1 ? Math.sin(a * Math.PI) * .16 : 0; if (a <= 0) continue; if (!p.up) { p.up = 1; audio.tone({ freq: 300 * 2 ** ([0, 4, 7, 9, 12, 14, 16, 19][n % 8] / 12), slideTo: 520 * 2 ** ([0, 4, 7, 9, 12, 14, 16, 19][n % 8] / 12), dur: .1, gain: .05, send: .2, pan: p.x / w - .5 }); } n++; ctx.save(); ctx.beginPath(); ctx.rect(p.x - B.u, p.y - B.u * 1.6, B.u * 2, B.u * 1.61); ctx.clip(); ctx.translate(p.x, p.y + (1 - e) * B.u * .55 - hop * B.u); ctx.scale(B.u * .92 * p.dir, B.u * .92); guest(ctx, p.k, T + p.at * 9, reduced()); ctx.restore(); } } else for (const p of people) p.up = 0;
  ctx.drawImage(wall.c, B.x - wall.M, B.y - wall.M * 1.6, B.W + wall.M * 2, B.ground - B.y + wall.M * 1.6);
  const u = B.u, sum = lum.reduce((a, v) => a + v, 0); if (sum > .01) { const r = ctx.createRadialGradient(B.x + B.W / 2, B.ground, 0, B.x + B.W / 2, B.ground, B.W); r.addColorStop(0, `rgba(255,196,110,${Math.min(.3, sum * .018)})`); r.addColorStop(1, 'rgba(255,196,110,0)'); ctx.fillStyle = r; ctx.fillRect(0, B.ground, w, h - B.ground); }
  const cross = hover >= 0 && !done ? near[hover] : [];
  for (let i = 0; i < cells.length; i++) {
    if ((delay[i] = (delay[i] || 0) - dt) <= 0) lum[i] = damp(lum[i], lit[i], lit[i] ? 16 : 9, dt); let b = lum[i]; if (lit[i] && b > .05 && b < .9 && !reduced()) b *= .72 + .28 * Math.sin(T * 70); // 형광등이 켜질 때의 깜빡임
    const [r, c] = cells[i], x = wx(c) + u * .08, y = wy(r), W = B.w, H = B.h; ctx.fillStyle = '#0c1130'; ctx.fillRect(x - u * .035, y - u * .035, W + u * .07, H + u * .07); ctx.fillStyle = '#1b2550'; ctx.fillRect(x, y, W, H);
    ctx.save(); ctx.beginPath(); ctx.rect(x, y, W, H); ctx.clip();
    if (b < .98) { ctx.fillStyle = 'rgba(130,150,215,.13)'; ctx.fillRect(x + W * .04, y, W * .3, H); ctx.fillRect(x + W * .66, y, W * .3, H); ctx.fillStyle = `rgba(190,208,255,${.05 + dark * .12})`; ctx.beginPath(); ctx.moveTo(x + W * .1, y + H); ctx.lineTo(x + W * .55, y); ctx.lineTo(x + W * .75, y); ctx.lineTo(x + W * .3, y + H); ctx.fill(); }
    wake[i] += dt; eyes[i] += dt;
    if (b > .015) { ctx.globalAlpha = b; ctx.translate(x, y); const z = reduced() ? 1 : 1 + Math.abs(Math.sin(wake[i] * 13)) * .2 * Math.exp(-wake[i] * 5); ctx.translate(0, H * (1 - z)); ctx.scale(W / 1.2, H * z); room(ctx, kinds[i], T + i * 7.3); ctx.globalAlpha = 1; ctx.restore(); }
    else ctx.restore();
    if (!lit[i] && b < .5 && eyes[i] < 2.6) { // 불이 꺼지면 어둠 속에서 눈만 깜빡이다 잠든다
      const q = eyes[i], cx = x + W * .5, cy = y + H * .5, d = u * .085, shut = q > 1.9 ? 1 : Math.abs(q - .75) < .07 || Math.abs(q - 1.35) < .07 ? 1 : 0, a = clamp((2.6 - q) * 3); ctx.globalAlpha = a;
      for (const m of [-1, 1]) { if (shut) { ctx.strokeStyle = '#eef2ff'; ctx.lineWidth = u * .022; ctx.lineCap = 'round'; ctx.beginPath(); ctx.arc(cx + m * d, cy - u * .02, u * .045, .4, 2.74); ctx.stroke(); } else { ctx.fillStyle = '#fbfcff'; ctx.beginPath(); ctx.ellipse(cx + m * d, cy, u * .06, u * .072, 0, 0, 7); ctx.fill(); ctx.fillStyle = '#10163a'; ctx.beginPath(); ctx.arc(cx + m * d + Math.sin(q * 5.5) * u * .022, cy + u * .008, u * .03, 0, 7); ctx.fill(); } } ctx.globalAlpha = 1; }
    ctx.fillStyle = '#2b3564'; ctx.fillRect(x + W / 2 - u * .014, y, u * .028, H); ctx.fillStyle = 'rgba(220,228,255,.2)'; ctx.fillRect(x - u * .035, y + H + u * .02, W + u * .07, u * .032);
    if (cross.includes(i)) { ctx.strokeStyle = i === hover ? 'rgba(255,240,200,.95)' : 'rgba(255,240,200,.5)'; ctx.lineWidth = 2.5; ctx.strokeRect(x - u * .035, y - u * .035, W + u * .07, H + u * .07); }
    if (i === hintAt) { ctx.strokeStyle = `rgba(255,214,120,${.6 + .4 * Math.sin(T * 6)})`; ctx.lineWidth = 5; ctx.strokeRect(x - u * .05, y - u * .05, W + u * .1, H + u * .1); }
    if (!lit[i] && lum[i] < .05 && Math.random() < dt * .1 && zz.length < 9) zz.push({ x: x + W * (.3 + Math.random() * .4), y: y + H * .5, t: 0 });
  }
  ctx.globalCompositeOperation = 'lighter'; for (let i = 0; i < cells.length; i++) { if (lum[i] < .05) continue; const [r, c] = cells[i], x = wx(c) + u * .5, y = wy(r) + B.h / 2; ctx.globalAlpha = lum[i] * .3; ctx.drawImage(glow, x - u * .95, y - u * .85, u * 1.9, u * 1.7); } ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  for (const p of puls) { p.t += dt * 2.4; const [r, c] = cells[p.i], a = 1 - p.t, e = u * (.1 + p.t * .9); if (a <= 0) continue; ctx.strokeStyle = `rgba(255,236,190,${a * .8})`; ctx.lineWidth = 3 * a; for (const j of near[p.i]) if (j !== p.i) { const [r2, c2] = cells[j], X = wx(c) + u * .5, Y = wy(r) + B.h / 2, dx = Math.sign(c2 - c), dy = Math.sign(r2 - r); ctx.beginPath(); ctx.moveTo(X + dx * e * .5, Y + dy * e * .5); ctx.lineTo(X + dx * e, Y + dy * e); ctx.stroke(); } } puls = puls.filter((p) => p.t < 1);
  ctx.fillStyle = '#dfe6ff'; for (const z of zz) { z.t += dt * .45; ctx.globalAlpha = Math.sin(Math.min(1, z.t) * Math.PI) * .8; const q = u * (.1 + z.t * .07); ctx.drawImage(zed, z.x + Math.sin(z.t * 7) * 4, z.y - z.t * u * .34 - q, q, q); } ctx.globalAlpha = 1; zz = zz.filter((z) => z.t < 1);
  for (const b of bub) { b.t += dt; if (b.t < 0) continue; const a = clamp(b.t * 9), e = reduced() ? 1 : a < 1 ? a * (1.6 - .6 * a) : 1, o = clamp(((b.roof ? 2.6 : 1.25) - b.t) * 5), f = B.mob ? 14 : 17; if (o <= 0) continue; ctx.font = `${f}px "Gowun Dodum", sans-serif`; const tw = ctx.measureText(b.text).width + f * 1.3, th = f * 1.85, cx = clamp(b.x, tw / 2 + 6, w - tw / 2 - 6); ctx.save(); ctx.globalAlpha = o; ctx.translate(b.x, b.y); ctx.scale(e, e); ctx.translate(cx - b.x, -th * .5 - f * .55); ctx.fillStyle = '#fff6e2'; ctx.beginPath(); ctx.roundRect(-tw / 2, -th / 2, tw, th, f * .6); ctx.moveTo(b.x - cx - f * .4, th / 2 - 1); ctx.lineTo(b.x - cx, th / 2 + f * .55); ctx.lineTo(b.x - cx + f * .4, th / 2 - 1); ctx.fill(); ctx.fillStyle = '#33210f'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(b.text, 0, 1); ctx.restore(); } bub = bub.filter((b) => b.t < (b.roof ? 2.6 : 1.25));
  ctx.restore();
}
const zed = sheet(40, 40), paintZ = () => { const g = zed.getContext('2d'); g.clearRect(0, 0, 40, 40); g.fillStyle = '#dfe6ff'; g.font = '40px Hahmlet, serif'; g.fillText('z', 4, 32); g.font = '14px "Gowun Dodum", sans-serif'; g.measureText('갸르릉'); }; paintZ();
const mist = [[255, 218, 214], [206, 140, 236], [120, 158, 255]].map((c) => { const s = sheet(64, 64), g = s.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32); [1, .42, .1, 0].forEach((a, i) => r.addColorStop(i / 3, `rgba(${c},${a})`)); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return s; });
const tail = sheet(128, 16); { const g = tail.getContext('2d'), r = g.createLinearGradient(0, 0, 128, 0); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.12, 'rgba(214,228,255,.8)'); r.addColorStop(1, 'rgba(160,190,255,0)'); g.fillStyle = r; g.beginPath(); g.moveTo(0, 8); g.quadraticCurveTo(6, 0, 128, 8); g.quadraticCurveTo(6, 16, 0, 8); g.fill(); }
const glow = sheet(128, 128); { const g = glow.getContext('2d'), r = g.createRadialGradient(64, 64, 8, 64, 64, 64); r.addColorStop(0, 'rgba(255,190,100,.8)'); r.addColorStop(.5, 'rgba(255,170,90,.24)'); r.addColorStop(1, 'rgba(255,160,80,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); }

/* ---------- 목록 ---------- */
const opened = (h, n) => (h === 0 && n === 0) || stars[`${h}-${n}`] || (n ? stars[`${h}-${n - 1}`] : stars[`${h - 1}-4`] || Object.keys(stars).filter((k) => k.startsWith(`${h - 1}-`)).length >= 3);
function openSheet() { const box = $('#list'), st = '<path d="m12 1.800 3.100 6.700 7.300.900-5.400 5 1.400 7.200L12 18l-6.400 3.600L7 14.400l-5.400-5 7.300-.900z"/></svg>'; box.replaceChildren(); HOMES.forEach((H, h) => { const t = document.createElement('h3'), d = document.createElement('div'); t.textContent = H.name; d.className = 'homes'; for (let n = 0; n < 5; n++) { const b = document.createElement('button'), s = stars[`${h}-${n}`] || 0; b.disabled = !opened(h, n); if (P.home === h && P.night === n) b.className = 'now'; b.innerHTML = `${n + 1}<span>${[1, 2, 3].map((k) => `<svg viewBox="0 0 24 24" class="${k <= s ? 'on' : ''}">${st}`).join('')}</span>`; b.setAttribute('aria-label', `${H.name} ${NIGHTS[n]}, 별 ${s}개${b.disabled ? ', 아직 잠김' : ''}`); b.onclick = () => { closeSheet(); load(h, n); }; d.append(b); } box.append(t, d); });
  const r = $('#rand'); r.replaceChildren(); for (const k of [4, 5, 6]) { const b = document.createElement('button'); b.className = 'k-btn'; b.textContent = `${k}×${k}`; b.onclick = () => { closeSheet(); load(-1, 0, k); }; r.append(b); } $('#sheet').hidden = false; $('#b-close').focus({ preventScroll: true }); }
const closeSheet = () => { $('#sheet').hidden = true; };
$('#b-list').onclick = openSheet; $('#b-close').onclick = closeSheet; $('#b-hint').onclick = hint; $('#b-undo').onclick = () => { if (hist.length) press(hist.pop(), true); }; audio.bindMute($('#b-mute')); cv.onpointerdown = poke; boardEl.onpointerdown = (e) => { if (e.target === boardEl) poke(e); };
addEventListener('keydown', (e) => { if (e.key === 'Escape') { if ($('#sheet').hidden) openSheet(); else closeSheet(); return; } const d = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] }[e.key]; if (!d || !$('#sheet').hidden) return; e.preventDefault(); const i = [...boardEl.children].indexOf(document.activeElement); if (i < 0) { boardEl.children[0].focus(); return; } let [r, c] = cells[i]; for (let k = 0; k < 7; k++) { r += d[0]; c += d[1]; const j = cells.findIndex(([a, b]) => a === r && b === c); if (j >= 0) { boardEl.children[j].focus(); break; } } });
const [h0, n0] = get('wl_lo_at', [0, 0]); load(h0, n0); document.fonts.load('800 20px Hahmlet', '동').then(() => { paintWall(); paintZ(); }); loop({ render });
window.__lab = { state: () => ({ lit: lit.slice(), moves, min, done: !!done, home: P.home, night: P.night }), solve: () => solveFn(lit), load, seeds: () => seeds.length, top: () => ({ people: people.filter((p) => p.up).length, cam: Math.round(cam) }), all: () => HOMES.flatMap((H, h) => H.need.map((q, n) => { load(h, n); return [H.name, n, q, min, solveFn(lit).length]; })) };
