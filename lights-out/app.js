import { loop, fitCanvas, audio, reduced, haptic, $, $$, clamp, damp, rng, lerp } from '../lib/kit.js';
import { ROOMS, room } from './rooms.js';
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
let P = null, solveFn = null, near = [], cells = [], lit = [], lum = [], moves = 0, min = 0, hinted = false, hintAt = -1, done = 0, hist = [], kinds = [], hover = -1, T = 0, dark = 0, puls = [], zz = [], shoot = null, wall = null, B = {}, sky = [], delay = [];

/* ---------- 판 ---------- */
function load(home, night, size) {
  const H = home >= 0 ? HOMES[home] : { name: `${RAND[size]} 아무 집`, wall: ['#8a7c6c', '#72808c', '#8b6f6a'][size - 4], map: Array(size).fill('o'.repeat(size)) };
  P = { home, night, size, H, id: `${home}-${night}` }; ({ cells, near } = neighbors(H.map)); solveFn = solver(near);
  const want = home >= 0 ? H.need[night] : 0, R = rng(home >= 0 ? 1000 + home * 97 + night * 13 : (Math.random() * 1e9) | 0), n = cells.length; let sol, got = null, gap = 99;
  for (let tries = 0; tries < 900; tries++) { const pick = [...Array(n).keys()], k = home >= 0 ? want : size + 3, g = Array(n).fill(0); for (let i = 0; i < k; i++) { const c = pick.splice(Math.floor(R() * pick.length), 1)[0]; near[c].forEach((j) => { g[j] ^= 1; }); } sol = solveFn(g).length; const d = home >= 0 ? Math.abs(sol - want) : sol >= size ? 0 : 9; if (d < gap && sol > 0) { gap = d; got = g; min = sol; } if (!gap) break; }
  if (home === 0 && night === 0) { got = Array(n).fill(0); near[4].forEach((j) => { got[j] = 1; }); min = 1; }
  P.first = got; const Q = rng(n * 7 + home * 5 + night + 3); let bag = []; kinds = cells.map(() => { if (!bag.length) bag = ROOMS.map((_, i) => i); return bag.splice(Math.floor(Q() * bag.length), 1)[0]; });
  lit = got.slice(); lum = lit.map(Number); reset(); layout(); buildButtons(); hud(); if (home >= 0) localStorage.setItem('wl_lo_at', JSON.stringify([home, night]));
}
function reset() { lit = P.first.slice(); moves = 0; hinted = false; hintAt = -1; hist = []; done = 0; zz = []; puls = []; $('#card').hidden = true; document.body.classList.remove('done'); }
function press(i, back = false) {
  if (done) return; audio.ensure(); hintAt = -1; const [r, c] = cells[i], pan = clamp((c / (P.H.map[0].length - 1 || 1) - .5) * 1.1, -.6, .6);
  near[i].forEach((j) => { lit[j] ^= 1; delay[j] = j === i ? 0 : .07; }); if (back) moves--; else { moves++; hist.push(i); } puls.push({ i, t: 0 }); haptic(9);
  audio.noise({ dur: .022, gain: .28, freq: 2500, q: 2, pan }); audio.noise({ at: audio.now + .03, dur: .02, gain: .15, freq: 1500, q: 2, pan });
  const up = near[i].filter((j) => lit[j]).length, s = [0, 2, 4, 7, 9, 12, 14, 16, 19], f = 330 * 2 ** (s[P.H.map.length - 1 - r] / 12); near[i].forEach((j, k) => audio.tone({ freq: f * (lit[j] ? 1.5 : .75) * (1 + k * .002), at: audio.now + .02 + k * .028, dur: lit[j] ? .16 : .34, gain: .045, send: .3, pan, type: lit[j] ? 'triangle' : 'sine' })); void up;
  hud(); if (!lit.some(Boolean)) clear();
}
function clear() {
  done = .001; wins++; localStorage.setItem('wl_lo_wins', wins); window.WonderLab?.record({ wins }, () => true);
  const s = moves <= min && !hinted ? 3 : moves <= min + 3 ? 2 : 1; if (P.home >= 0) { stars[P.id] = Math.max(stars[P.id] || 0, s); localStorage.setItem('wl_lo_stars', JSON.stringify(stars)); }
  setTimeout(() => { if (!done) return; [0, 4, 7, 11, 14, 19, 23].forEach((n, i) => audio.tone({ freq: 262 * 2 ** (n / 12), at: audio.now + i * .17, dur: 1.8, gain: .075, send: .7, pan: (i % 3 - 1) * .4 })); for (let i = 0; i < 16; i++) audio.tone({ freq: 2093 * 2 ** ([0, 4, 7, 11, 14][i % 5] / 12), at: audio.now + .5 + i * .11 + Math.random() * .08, dur: .6, gain: .018, send: .8, pan: Math.random() * 1.4 - .7 }); haptic([15, 60, 25]); }, 650);
  setTimeout(() => { if (!done) return; const last = P.home === HOMES.length - 1 && P.night === 4, star = '<svg viewBox="0 0 24 24"><path d="m12 1.800 3.100 6.700 7.300.900-5.400 5 1.400 7.200L12 18l-6.400 3.600L7 14.400l-5.400-5 7.300-.900z"/></svg>'; $('#c-stars').innerHTML = [1, 2, 3].map((k) => (k <= s ? star.replace('<svg', '<svg class="on"') : star)).join(''); $('#c-stars').setAttribute('aria-label', `별 ${s}개`); $('#c-stars').hidden = false;
    $('#c-title').textContent = '모두 잠들었어요'; $('#c-body').textContent = s === 3 ? `${moves}번, 이보다 적게는 끌 수 없어요.` : hinted && moves <= min ? `도움을 받아 ${moves}번 만에 껐어요.` : `${moves}번 만에 껐어요. 가장 적게는 ${min}번입니다.`; $('#live').textContent = `모두 껐습니다. 별 ${s}개.`;
    acts(P.home < 0 ? [['다른 집', () => load(-1, 0, P.size), 1], ['동네 지도', openSheet]] : last ? [['아무 집이나 해 보기', () => load(-1, 0, 5), 1], ['다시 풀기', again]] : [['다음 밤', nextHome, 1], ...(s < 3 ? [['다시 풀기', again]] : []), ['공유', () => window.WonderLab?.share({ title: '불 끄는 아파트', text: `불 끄는 아파트 ${P.H.name} ${NIGHTS[P.night]}, ${moves}번 만에 껐어요. 별 ${s}개.` })]]); }, reduced() ? 500 : 2100);
}
const again = () => { reset(); hud(); };
const nextHome = () => (P.night < 4 ? load(P.home, P.night + 1) : load(P.home + 1, 0));
function acts(list) { const box = $('#c-acts'); box.replaceChildren(); for (const [t, f, go] of list) { const b = document.createElement('button'); b.className = 'k-btn' + (go ? ' k-btn--go' : ''); b.textContent = t; b.onclick = f; box.append(b); } $('#card').hidden = false; box.firstChild.focus({ preventScroll: true }); }
function hint() { if (done) return; hinted = true; const s = solveFn(lit); hintAt = s[0]; audio.ensure(); audio.tone({ freq: 880, dur: .4, gain: .06, send: .4 }); $('#how').textContent = `반짝이는 창을 눌러 보세요. 여기서는 ${s.length}번이면 됩니다.`; $('#live').textContent = `${cells[hintAt][0] + 1}층 줄 ${cells[hintAt][1] + 1}번째 창을 눌러 보세요.`; }
function hud() {
  $('#where').textContent = P.home >= 0 ? `${P.H.name} · ${NIGHTS[P.night]}` : P.H.name; $('#moves').textContent = moves; $('#min').textContent = min; $('#left').textContent = lit.filter(Boolean).length;
  $('#how').textContent = P.home === 0 && P.night === 0 && !moves ? '가운데 창을 눌러 보세요. 그 집과 위아래, 양옆 집의 불이 함께 바뀝니다.' : P.home === 0 && P.night < 3 ? '같은 창을 두 번 누르면 원래대로 돌아옵니다. 누르는 순서는 상관없어요.' : innerWidth < 980 ? `${P.home >= 0 ? `${P.H.name}, ${NIGHTS[P.night]}` : P.H.name}` : '창을 누르면 위아래와 양옆 집 불도 함께 바뀝니다. 모두 끄면 별이 보여요.';
  $('#b-undo').disabled = !hist.length || !!done; $$('button', boardEl).forEach((b, i) => { b.setAttribute('aria-label', `위에서 ${cells[i][0] + 1}층, 왼쪽에서 ${cells[i][1] + 1}번째 창, ${lit[i] ? `켜짐, ${ROOMS[kinds[i]].n}` : '꺼짐'}`); });
}

/* ---------- 배치와 그림 ---------- */
const view = fitCanvas(cv, { ctx, onResize: () => P && (layout(), buildButtons()) });
const wx = (c) => B.x + (c + .35) * B.u, wy = (r) => B.y + (r * .9 + .12) * B.u;
function layout() {
  const w = cv.clientWidth, h = cv.clientHeight, C = P.H.map[0].length, R = P.H.map.length, mob = w <= 980 || w / h <= 1.1, top = mob ? 74 : 26, bot = mob ? 128 : 58, availW = mob ? w - 16 : w - 640, availH = h - top - bot, hh = .62 + R * .9 + .62;
  const low = w >= 600 && w <= 1000 && h <= 500, u = low ? Math.min((w - 390) / (C + .7), (h - 26) / hh, 150) : Math.min(availW / (C + .7), availH / hh, 150), W = (C + .7) * u; B = { u, W, x: low ? 206 + (w - 382 - W) / 2 : mob ? (w - W) / 2 : 318 + (w - 536 - W) / 2, ground: low ? h - 18 : h - bot - (mob ? 8 : 0), C, R, mob }; B.y = B.ground - (R * .9 + .62) * u; paintWall(); paintSky(w, h); B.w = u * .84; B.h = u * .7;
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
  const q = Math.min(devicePixelRatio || 1, 2), c = sheet(w * q, h * q), g = c.getContext('2d'); g.scale(q, q); const gy = B.ground, u = Math.min(90, w / 8); // 먼 동네와 땅
  for (let layer = 0; layer < 2; layer++) { let x = -20; g.fillStyle = layer ? '#141d42' : '#1d2852'; while (x < w + 20) { const bw = u * (.6 + R() * .9), bh = u * (layer ? .5 : 1) * (1 + R() * 1.6); g.fillRect(x, gy - bh, bw, bh + 4); for (let k = 0; k < 7; k++) if (R() < .4) { g.save(); g.fillStyle = R() < .7 ? 'rgba(255,206,128,.55)' : 'rgba(170,200,240,.45)'; g.fillRect(x + 5 + R() * (bw - 12), gy - bh + 8 + R() * (bh - 16), 3.5, 4.5); g.restore(); } x += bw + 2 + R() * u * .3; } }
  const gg = g.createLinearGradient(0, gy, 0, h); gg.addColorStop(0, '#1c2648'); gg.addColorStop(1, '#0d1430'); g.fillStyle = gg; g.fillRect(0, gy, w, h - gy); g.fillStyle = 'rgba(180,190,230,.1)'; g.fillRect(0, gy, w, 3);
  for (let i = 0; i < w / 120; i++) { const x = (i + .3 + R() * .5) * 120; if (x > B.x - 26 && x < B.x + B.W + 26) continue; const s = 24 + R() * 22; g.fillStyle = '#0e1836'; g.fillRect(x - 2, gy - s, 4, s); for (let k = 0; k < 5; k++) { g.fillStyle = ['#17294a', '#1c3354', '#142444'][k % 3]; g.beginPath(); g.arc(x + (R() - .5) * s * .9, gy - s * (1 + R() * .7), s * (.42 + R() * .2), 0, 7); g.fill(); } }
  sky.front = c; }
function render(_, dt) {
  T += dt; const w = view.w, h = view.h, on = lit.filter(Boolean).length / lit.length, goal = done ? 1 : clamp(.42 - on * .5, .06, .42); if (done) done += dt; dark = damp(dark, done && done < .7 ? .4 : goal, done ? 1.5 : 3, dt);
  const g = ctx.createLinearGradient(0, 0, 0, B.ground), k = dark; g.addColorStop(0, `rgb(${lerp(20, 7, k)},${lerp(28, 10, k)},${lerp(66, 36, k)})`); g.addColorStop(.6, `rgb(${lerp(46, 20, k)},${lerp(52, 28, k)},${lerp(104, 72, k)})`); g.addColorStop(1, `rgb(${lerp(104, 44, k)},${lerp(84, 52, k)},${lerp(124, 104, k)})`); ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  if (k > .5) { ctx.save(); ctx.translate(w / 2, h * .34); ctx.rotate(-.31); const m = ctx.createLinearGradient(0, -h * .22, 0, h * .22), a = (k - .5) * .42; m.addColorStop(0, 'rgba(150,170,240,0)'); m.addColorStop(.5, `rgba(190,190,245,${a})`); m.addColorStop(1, 'rgba(150,170,240,0)'); ctx.fillStyle = m; ctx.fillRect(-w, -h * .22, w * 2, h * .44); ctx.restore(); }
  for (const s of sky) { const v = clamp((k - s.th) * 5); if (!v) continue; const tw = .75 + .25 * Math.sin(T * 2.2 + s.p), r = s.r * (.6 + .4 * v); ctx.globalAlpha = v * tw; ctx.fillStyle = s.c; if (s.r > 1.5) { ctx.fillRect(s.x - r * 3, s.y - .4, r * 6, .8); ctx.fillRect(s.x - .4, s.y - r * 3, .8, r * 6); } ctx.beginPath(); ctx.arc(s.x, s.y, r, 0, 7); ctx.fill(); } ctx.globalAlpha = 1;
  if (done > 2 && !reduced()) { if (!shoot && Math.random() < dt * .35) shoot = { x: w * (.2 + Math.random() * .7), y: h * (.05 + Math.random() * .2), t: 0 }; if (shoot) { shoot.t += dt * 1.5; const q = shoot.t, x = shoot.x - q * 260, y = shoot.y + q * 110, a = Math.sin(Math.min(1, q) * Math.PI), l = ctx.createLinearGradient(x, y, x + 110, y - 46); l.addColorStop(0, `rgba(255,255,255,${a})`); l.addColorStop(1, 'rgba(255,255,255,0)'); ctx.strokeStyle = l; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 110, y - 46); ctx.stroke(); if (q > 1) shoot = null; } }
  ctx.drawImage(sky.front, 0, 0, w, h); ctx.drawImage(wall.c, B.x - wall.M, B.y - wall.M * 1.6, B.W + wall.M * 2, B.ground - B.y + wall.M * 1.6);
  const u = B.u, sum = lum.reduce((a, v) => a + v, 0); if (sum > .01) { const r = ctx.createRadialGradient(B.x + B.W / 2, B.ground, 0, B.x + B.W / 2, B.ground, B.W); r.addColorStop(0, `rgba(255,196,110,${Math.min(.3, sum * .018)})`); r.addColorStop(1, 'rgba(255,196,110,0)'); ctx.fillStyle = r; ctx.fillRect(0, B.ground, w, h - B.ground); }
  const cross = hover >= 0 && !done ? near[hover] : [];
  for (let i = 0; i < cells.length; i++) {
    if ((delay[i] = (delay[i] || 0) - dt) <= 0) lum[i] = damp(lum[i], lit[i], lit[i] ? 16 : 9, dt); let b = lum[i]; if (lit[i] && b > .05 && b < .9 && !reduced()) b *= .72 + .28 * Math.sin(T * 70); // 형광등이 켜질 때의 깜빡임
    const [r, c] = cells[i], x = wx(c) + u * .08, y = wy(r), W = B.w, H = B.h; ctx.fillStyle = '#0c1130'; ctx.fillRect(x - u * .035, y - u * .035, W + u * .07, H + u * .07); ctx.fillStyle = '#1b2550'; ctx.fillRect(x, y, W, H);
    ctx.save(); ctx.beginPath(); ctx.rect(x, y, W, H); ctx.clip();
    if (b < .98) { ctx.fillStyle = 'rgba(130,150,215,.13)'; ctx.fillRect(x + W * .04, y, W * .3, H); ctx.fillRect(x + W * .66, y, W * .3, H); ctx.fillStyle = `rgba(190,208,255,${.05 + dark * .12})`; ctx.beginPath(); ctx.moveTo(x + W * .1, y + H); ctx.lineTo(x + W * .55, y); ctx.lineTo(x + W * .75, y); ctx.lineTo(x + W * .3, y + H); ctx.fill(); }
    if (b > .015) { ctx.globalAlpha = b; ctx.translate(x, y); ctx.scale(W / 1.2, H); room(ctx, kinds[i], T + i * 7.3); ctx.globalAlpha = 1; } ctx.restore();
    ctx.fillStyle = '#2b3564'; ctx.fillRect(x + W / 2 - u * .014, y, u * .028, H); ctx.fillStyle = 'rgba(220,228,255,.2)'; ctx.fillRect(x - u * .035, y + H + u * .02, W + u * .07, u * .032);
    if (cross.includes(i)) { ctx.strokeStyle = i === hover ? 'rgba(255,240,200,.95)' : 'rgba(255,240,200,.5)'; ctx.lineWidth = 2.5; ctx.strokeRect(x - u * .035, y - u * .035, W + u * .07, H + u * .07); }
    if (i === hintAt) { ctx.strokeStyle = `rgba(255,214,120,${.6 + .4 * Math.sin(T * 6)})`; ctx.lineWidth = 5; ctx.strokeRect(x - u * .05, y - u * .05, W + u * .1, H + u * .1); }
    if (!lit[i] && lum[i] < .05 && Math.random() < dt * .1 && zz.length < 9) zz.push({ x: x + W * (.3 + Math.random() * .4), y: y + H * .5, t: 0 });
  }
  ctx.globalCompositeOperation = 'lighter'; for (let i = 0; i < cells.length; i++) { if (lum[i] < .05) continue; const [r, c] = cells[i], x = wx(c) + u * .5, y = wy(r) + B.h / 2; ctx.globalAlpha = lum[i] * .3; ctx.drawImage(glow, x - u * .95, y - u * .85, u * 1.9, u * 1.7); } ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  for (const p of puls) { p.t += dt * 2.4; const [r, c] = cells[p.i], a = 1 - p.t, e = u * (.1 + p.t * .9); if (a <= 0) continue; ctx.strokeStyle = `rgba(255,236,190,${a * .8})`; ctx.lineWidth = 3 * a; for (const j of near[p.i]) if (j !== p.i) { const [r2, c2] = cells[j], X = wx(c) + u * .5, Y = wy(r) + B.h / 2, dx = Math.sign(c2 - c), dy = Math.sign(r2 - r); ctx.beginPath(); ctx.moveTo(X + dx * e * .5, Y + dy * e * .5); ctx.lineTo(X + dx * e, Y + dy * e); ctx.stroke(); } } puls = puls.filter((p) => p.t < 1);
  ctx.fillStyle = '#dfe6ff'; for (const z of zz) { z.t += dt * .45; ctx.globalAlpha = Math.sin(Math.min(1, z.t) * Math.PI) * .8; ctx.font = `${u * (.1 + z.t * .07)}px Hahmlet, serif`; ctx.fillText('z', z.x + Math.sin(z.t * 7) * 4, z.y - z.t * u * .34); } ctx.globalAlpha = 1; zz = zz.filter((z) => z.t < 1);
}
const glow = sheet(128, 128); { const g = glow.getContext('2d'), r = g.createRadialGradient(64, 64, 8, 64, 64, 64); r.addColorStop(0, 'rgba(255,190,100,.8)'); r.addColorStop(.5, 'rgba(255,170,90,.24)'); r.addColorStop(1, 'rgba(255,160,80,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); }

/* ---------- 목록 ---------- */
const opened = (h, n) => (h === 0 && n === 0) || stars[`${h}-${n}`] || (n ? stars[`${h}-${n - 1}`] : stars[`${h - 1}-4`] || Object.keys(stars).filter((k) => k.startsWith(`${h - 1}-`)).length >= 3);
function openSheet() { const box = $('#list'), st = '<path d="m12 1.800 3.100 6.700 7.300.900-5.400 5 1.400 7.200L12 18l-6.400 3.600L7 14.400l-5.400-5 7.300-.900z"/></svg>'; box.replaceChildren(); HOMES.forEach((H, h) => { const t = document.createElement('h3'), d = document.createElement('div'); t.textContent = H.name; d.className = 'homes'; for (let n = 0; n < 5; n++) { const b = document.createElement('button'), s = stars[`${h}-${n}`] || 0; b.disabled = !opened(h, n); if (P.home === h && P.night === n) b.className = 'now'; b.innerHTML = `${n + 1}<span>${[1, 2, 3].map((k) => `<svg viewBox="0 0 24 24" class="${k <= s ? 'on' : ''}">${st}`).join('')}</span>`; b.setAttribute('aria-label', `${H.name} ${NIGHTS[n]}, 별 ${s}개${b.disabled ? ', 아직 잠김' : ''}`); b.onclick = () => { closeSheet(); load(h, n); }; d.append(b); } box.append(t, d); });
  const r = $('#rand'); r.replaceChildren(); for (const k of [4, 5, 6]) { const b = document.createElement('button'); b.className = 'k-btn'; b.textContent = `${k}×${k}`; b.onclick = () => { closeSheet(); load(-1, 0, k); }; r.append(b); } $('#sheet').hidden = false; $('#b-close').focus({ preventScroll: true }); }
const closeSheet = () => { $('#sheet').hidden = true; };
$('#b-list').onclick = openSheet; $('#b-close').onclick = closeSheet; $('#b-hint').onclick = hint; $('#b-undo').onclick = () => { if (hist.length) press(hist.pop(), true); }; audio.bindMute($('#b-mute'));
addEventListener('keydown', (e) => { if (e.key === 'Escape') { if ($('#sheet').hidden) openSheet(); else closeSheet(); return; } const d = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] }[e.key]; if (!d || !$('#sheet').hidden) return; e.preventDefault(); const i = [...boardEl.children].indexOf(document.activeElement); if (i < 0) { boardEl.children[0].focus(); return; } let [r, c] = cells[i]; for (let k = 0; k < 7; k++) { r += d[0]; c += d[1]; const j = cells.findIndex(([a, b]) => a === r && b === c); if (j >= 0) { boardEl.children[j].focus(); break; } } });
const [h0, n0] = get('wl_lo_at', [0, 0]); load(h0, n0); document.fonts.load('800 20px Hahmlet', '동').then(paintWall); loop({ render });
window.__lab = { state: () => ({ lit: lit.slice(), moves, min, done: !!done, home: P.home, night: P.night }), solve: () => solveFn(lit), load, all: () => HOMES.flatMap((H, h) => H.need.map((q, n) => { load(h, n); return [H.name, n, q, min, solveFn(lit).length]; })) };
